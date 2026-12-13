# ============================================================================
#  VendaPro - funcoes HTTP (respostas, arquivos, validacao e roteamento)
# ============================================================================

function Send-Json {
    param($Contexto, $Objeto, [int]$Status = 200)
    $json = if ($null -eq $Objeto) { '{}' } else { $Objeto | ConvertTo-Json -Depth 12 -Compress }
    Send-Bytes -Contexto $Contexto -Bytes ($script:Utf8.GetBytes($json)) -Tipo 'application/json; charset=utf-8' -Status $Status
}

function Send-Erro {
    param($Contexto, [int]$Status, [string]$Mensagem)
    Send-Json -Contexto $Contexto -Objeto @{ erro = $Mensagem } -Status $Status
}

function Send-Bytes {
    param($Contexto, [byte[]]$Bytes, [string]$Tipo, [int]$Status = 200, [string]$Disposicao)
    $resposta = $Contexto.Response
    $resposta.StatusCode = $Status
    $resposta.ContentType = $Tipo
    $resposta.Headers['Cache-Control'] = 'no-store'
    $resposta.Headers['X-Content-Type-Options'] = 'nosniff'
    if ($Disposicao) { $resposta.Headers['Content-Disposition'] = $Disposicao }
    $resposta.ContentLength64 = $Bytes.Length
    $resposta.OutputStream.Write($Bytes, 0, $Bytes.Length)
    $resposta.OutputStream.Close()
}

function Send-Estatico {
    param($Contexto)

    $caminhoUrl = [System.Uri]::UnescapeDataString($Contexto.Request.Url.AbsolutePath)
    if ([string]::IsNullOrEmpty($caminhoUrl) -or $caminhoUrl -eq '/') { $caminhoUrl = '/index.html' }

    $relativo = $caminhoUrl.TrimStart('/').Replace('/', [System.IO.Path]::DirectorySeparatorChar)
    $raizApp = [System.IO.Path]::GetFullPath($script:DirApp) + [System.IO.Path]::DirectorySeparatorChar
    $completo = [System.IO.Path]::GetFullPath((Join-Path $script:DirApp $relativo))

    if (-not $completo.StartsWith($raizApp, [System.StringComparison]::OrdinalIgnoreCase)) {
        Send-Erro $Contexto 403 'Acesso negado.'
        return
    }
    if (-not (Test-Path -LiteralPath $completo -PathType Leaf)) {
        Send-Erro $Contexto 404 'Arquivo nao encontrado.'
        return
    }

    $extensao = [System.IO.Path]::GetExtension($completo).ToLowerInvariant()
    $tipos = @{
        '.html' = 'text/html; charset=utf-8'
        '.css'  = 'text/css; charset=utf-8'
        '.js'   = 'application/javascript; charset=utf-8'
        '.svg'  = 'image/svg+xml'
        '.png'  = 'image/png'
        '.jpg'  = 'image/jpeg'
        '.ico'  = 'image/x-icon'
        '.json' = 'application/json; charset=utf-8'
    }
    $tipo = 'application/octet-stream'
    if ($tipos.ContainsKey($extensao)) { $tipo = $tipos[$extensao] }

    if ($extensao -eq '.html') {
        $Contexto.Response.Headers['Content-Security-Policy'] = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://*.supabase.co; base-uri 'none'; form-action 'self'"
    }

    Send-Bytes -Contexto $Contexto -Bytes ([System.IO.File]::ReadAllBytes($completo)) -Tipo $tipo
}

function Get-TokenRequisicao {
    param($Contexto)
    $cabecalho = [string]$Contexto.Request.Headers['Authorization']
    if ($cabecalho -match '^Bearer\s+([A-Za-z0-9\-_]+)$') { return $Matches[1] }
    return $null
}

function Get-SessaoRequisicao {
    param($Contexto)
    return (Get-Sessao (Get-TokenRequisicao $Contexto))
}

function Read-CorpoJson {
    param($Contexto)
    $requisicao = $Contexto.Request
    if (-not $requisicao.HasEntityBody) { return $null }
    if ($requisicao.ContentLength64 -gt 1048576) { throw 'VALIDACAO:Conteudo enviado e muito grande.' }
    $leitor = New-Object System.IO.StreamReader($requisicao.InputStream, $script:Utf8)
    $texto = $leitor.ReadToEnd()
    $leitor.Dispose()
    if ([string]::IsNullOrWhiteSpace($texto)) { return $null }
    try {
        return ($texto | ConvertFrom-Json)
    } catch {
        throw 'VALIDACAO:Dados enviados em formato invalido.'
    }
}

function Get-TextoObrigatorio {
    param($Valor, [string]$Campo, [int]$Minimo = 1, [int]$Maximo = 200)
    $texto = ([string]$Valor).Trim()
    if ($texto.Length -lt $Minimo) { throw "VALIDACAO:$Campo e obrigatorio." }
    if ($texto.Length -gt $Maximo) { throw "VALIDACAO:$Campo deve ter no maximo $Maximo caracteres." }
    return $texto
}

function Get-TextoOpcional {
    param($Valor, [int]$Maximo = 200)
    if ($null -eq $Valor) { return '' }
    $texto = ([string]$Valor).Trim()
    if ($texto.Length -gt $Maximo) { $texto = $texto.Substring(0, $Maximo) }
    return $texto
}

function Get-Numero {
    param($Valor)
    if ($null -eq $Valor -or ([string]$Valor).Trim() -eq '') { return $null }
    $texto = ([string]$Valor).Replace('R$', '').Trim()
    if ($texto -match ',') { $texto = $texto.Replace('.', '').Replace(',', '.') }
    $numero = 0.0
    if ([double]::TryParse($texto, [System.Globalization.NumberStyles]::Any, [System.Globalization.CultureInfo]::InvariantCulture, [ref]$numero)) {
        return $numero
    }
    return $null
}

function Test-Email {
    param([string]$Email)
    return ($Email -match '^[^@\s]+@[^@\s]+\.[^@\s]+$')
}

function Send-ErroDeException {
    param($Contexto, $Erro)
    $mensagem = [string]$Erro.Exception.Message
    if ($mensagem.StartsWith('VALIDACAO:')) {
        Send-Erro $Contexto 400 ($mensagem.Substring(10).Trim())
    } else {
        Escrever-Log ('Erro interno: ' + $mensagem) 'Red'
        if ($Erro.ScriptStackTrace) { Escrever-Log ([string]$Erro.ScriptStackTrace) 'DarkRed' }
        try { Send-Erro $Contexto 500 'Erro interno no servidor. Tente novamente.' } catch { }
    }
}

function Send-PlanilhaExcel {
    param($Contexto)
    $temporario = Join-Path $env:TEMP ('vendapro_' + [Guid]::NewGuid().ToString('N') + '.xlsx')
    try {
        New-PlanilhaArquivo -Caminho $temporario | Out-Null
        $nome = 'Controle_de_Vendas_' + (Get-Hoje) + '.xlsx'
        Send-Bytes -Contexto $Contexto -Bytes ([System.IO.File]::ReadAllBytes($temporario)) `
            -Tipo 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' `
            -Disposicao ("attachment; filename=`"$nome`"")
    } finally {
        if (Test-Path -LiteralPath $temporario) { Remove-Item -LiteralPath $temporario -Force -ErrorAction SilentlyContinue }
    }
}

function Handle-Api {
    param($Contexto)

    $caminho = $Contexto.Request.Url.AbsolutePath
    $metodo = $Contexto.Request.HttpMethod.ToUpperInvariant()
    $rota = "$metodo $caminho"

    $rotasPublicas = @('GET /api/setup', 'POST /api/cadastro', 'POST /api/login')
    $sessao = Get-SessaoRequisicao $Contexto

    if (($rotasPublicas -notcontains $rota) -and ($null -eq $sessao)) {
        Send-Erro $Contexto 401 'Sessao expirada. Entre novamente.'
        return
    }

    try {
        switch ($rota) {
            'GET /api/setup' { Invoke-Setup $Contexto; break }
            'POST /api/cadastro' { Invoke-Cadastro $Contexto; break }
            'POST /api/login' { Invoke-Login $Contexto; break }
            'POST /api/logout' { Invoke-Logout $Contexto $sessao; break }
            'GET /api/eu' { Invoke-Eu $Contexto $sessao; break }

            'GET /api/produtos' { Invoke-ListarProdutos $Contexto; break }
            'POST /api/produtos' { Invoke-CriarProduto $Contexto $sessao; break }
            'POST /api/produtos/salvar' { Invoke-SalvarProduto $Contexto $sessao; break }
            'POST /api/produtos/excluir' { Invoke-ExcluirProduto $Contexto $sessao; break }
            'GET /api/clientes' { Invoke-ListarClientes $Contexto; break }
            'POST /api/clientes' { Invoke-CriarCliente $Contexto $sessao; break }
            'POST /api/clientes/salvar' { Invoke-SalvarCliente $Contexto $sessao; break }
            'POST /api/clientes/excluir' { Invoke-ExcluirCliente $Contexto $sessao; break }
            'GET /api/vendas' { Invoke-ListarVendas $Contexto; break }
            'POST /api/vendas' { Invoke-CriarVenda $Contexto $sessao; break }
            'POST /api/vendas/salvar' { Invoke-SalvarVenda $Contexto $sessao; break }
            'POST /api/vendas/excluir' { Invoke-ExcluirVenda $Contexto $sessao; break }
            'POST /api/receber' { Invoke-ReceberVenda $Contexto $sessao; break }
            'GET /api/pedidos' { Invoke-ListarPedidos $Contexto; break }
            'POST /api/pedidos' { Invoke-CriarPedido $Contexto $sessao; break }
            'POST /api/pedidos/salvar' { Invoke-SalvarPedido $Contexto $sessao; break }
            'POST /api/pedidos/atualizar' { Invoke-AtualizarPedido $Contexto $sessao; break }
            'POST /api/pedidos/excluir' { Invoke-ExcluirPedido $Contexto $sessao; break }

            'GET /api/dashboard' { Send-Json $Contexto @{ ok = $true; dashboard = (Get-Dashboard) }; break }
            'GET /api/integridade' { Send-Json $Contexto @{ ok = $true; integridade = (Test-Integridade) }; break }
            'GET /api/planilha' { Send-PlanilhaExcel $Contexto; break }
            'GET /api/planilha/info' { Invoke-PlanilhaInfo $Contexto; break }
            'POST /api/planilha/atualizar' { Invoke-AtualizarPlanilha $Contexto; break }

            default {
                if ($caminho -like '/api/*') {
                    Send-Erro $Contexto 404 'Recurso nao encontrado.'
                } else {
                    Send-Estatico $Contexto
                }
            }
        }
    } catch {
        Send-ErroDeException $Contexto $_
    }
}
