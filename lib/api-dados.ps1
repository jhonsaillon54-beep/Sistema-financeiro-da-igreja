# ============================================================================
#  VendaPro - API de produtos, clientes e vendas
# ============================================================================

function Invoke-ListarProdutos {
    param($Contexto)
    $produtos = @(Ler-Registros 'produtos' | Sort-Object { [string]$_.criadoEm } -Descending)
    Send-Json $Contexto @{ ok = $true; itens = @($produtos) }
}

function Invoke-CriarProduto {
    param($Contexto, $Sessao)
    $corpo = Read-CorpoJson $Contexto
    if ($null -eq $corpo) { throw 'VALIDACAO:Informe os dados do produto.' }

    $nome = Get-TextoObrigatorio $corpo.nome 'O nome do produto' 2 120
    $categoria = Get-TextoOpcional $corpo.categoria 60
    if ($categoria -eq '') { $categoria = 'Geral' }

    $valor = Get-Numero $corpo.valor
    if ($null -eq $valor -or $valor -le 0) { throw 'VALIDACAO:Informe um valor maior que zero.' }
    if ($valor -gt 100000000) { throw 'VALIDACAO:Valor do produto muito alto.' }
    $valor = [math]::Round([double]$valor, 2)

    $estoque = 0
    if ($null -ne $corpo.estoque -and ([string]$corpo.estoque).Trim() -ne '') {
        $convertido = 0
        if (-not [int]::TryParse([string]$corpo.estoque, [ref]$convertido) -or $convertido -lt 0) {
            throw 'VALIDACAO:Estoque deve ser um numero inteiro maior ou igual a zero.'
        }
        $estoque = $convertido
    }

    $precoComSuco = $null
    $precoComSucoBruto = Get-Numero $corpo.precoComSuco
    if ($null -ne $precoComSucoBruto -and $precoComSucoBruto -gt 0) {
        if ($precoComSucoBruto -gt 100000000) { throw 'VALIDACAO:Preco com suco muito alto.' }
        $precoComSuco = [math]::Round([double]$precoComSucoBruto, 2)
    }

    $precoComRefrigerante = $null
    $precoComRefriBruto = Get-Numero $corpo.precoComRefrigerante
    if ($null -ne $precoComRefriBruto -and $precoComRefriBruto -gt 0) {
        if ($precoComRefriBruto -gt 100000000) { throw 'VALIDACAO:Preco com refrigerante muito alto.' }
        $precoComRefrigerante = [math]::Round([double]$precoComRefriBruto, 2)
    }

    $permiteSuco = ([string]$corpo.permiteSuco -eq 'true' -or $corpo.permiteSuco -eq $true -or $corpo.permiteSuco -eq 1 -or [string]$corpo.permiteSuco -eq '1')
    $permiteRefrigerante = ([string]$corpo.permiteRefrigerante -eq 'true' -or $corpo.permiteRefrigerante -eq $true -or $corpo.permiteRefrigerante -eq 1 -or [string]$corpo.permiteRefrigerante -eq '1')
    if ($null -ne $precoComSuco) { $permiteSuco = $true }
    if ($null -ne $precoComRefrigerante) { $permiteRefrigerante = $true }

    $estoqueSuco = $null
    if ($null -ne $corpo.estoqueSuco -and ([string]$corpo.estoqueSuco).Trim() -ne '') {
        $convEs = 0
        if (-not [int]::TryParse([string]$corpo.estoqueSuco, [ref]$convEs) -or $convEs -lt 0) {
            throw 'VALIDACAO:Estoque de suco deve ser um numero inteiro maior ou igual a zero.'
        }
        $estoqueSuco = $convEs
    }
    $estoqueRefrigerante = $null
    if ($null -ne $corpo.estoqueRefrigerante -and ([string]$corpo.estoqueRefrigerante).Trim() -ne '') {
        $convEr = 0
        if (-not [int]::TryParse([string]$corpo.estoqueRefrigerante, [ref]$convEr) -or $convEr -lt 0) {
            throw 'VALIDACAO:Estoque de refrigerante deve ser um numero inteiro maior ou igual a zero.'
        }
        $estoqueRefrigerante = $convEr
    }

    $sabores = @()
    $saboresBruto = [string]$corpo.sabores
    if (-not [string]::IsNullOrWhiteSpace($saboresBruto)) {
        foreach ($s in ($saboresBruto -split '[,;\n\r]+')) {
            $v = ([string]$s).Trim()
            if ($v.Length -ge 1 -and $v.Length -le 60 -and $sabores -notcontains $v) { $sabores += $v }
        }
    }

    $saboresSuco = @()
    $saboresSucoBruto = [string]$corpo.saboresSuco
    if (-not [string]::IsNullOrWhiteSpace($saboresSucoBruto)) {
        foreach ($s in ($saboresSucoBruto -split '[,;\n\r]+')) {
            $v = ([string]$s).Trim()
            if ($v.Length -ge 1 -and $v.Length -le 60 -and $saboresSuco -notcontains $v) { $saboresSuco += $v }
        }
    }

    $saboresRefrigerante = @()
    $saboresRefriBruto = [string]$corpo.saboresRefrigerante
    if (-not [string]::IsNullOrWhiteSpace($saboresRefriBruto)) {
        foreach ($s in ($saboresRefriBruto -split '[,;\n\r]+')) {
            $v = ([string]$s).Trim()
            if ($v.Length -ge 1 -and $v.Length -le 60 -and $saboresRefrigerante -notcontains $v) { $saboresRefrigerante += $v }
        }
    }
    if ($saboresSuco.Count -gt 0) { $permiteSuco = $true }
    if ($saboresRefrigerante.Count -gt 0) { $permiteRefrigerante = $true }

    $estoquePorSabor = $null
    $temEstoquePorSabor = $false
    if ($sabores.Count -gt 0) {
        $map = [ordered]@{}
        foreach ($s in $sabores) { $map[$s] = 0 }
        $raw = $corpo.estoquePorSabor
        $rawEnviado = $null -ne $raw
        if ($rawEnviado) {
            foreach ($s in $sabores) {
                $v = $null
                if ($raw -is [System.Collections.IDictionary]) { if ($raw.Contains($s)) { $v = $raw[$s] } }
                else {
                    try { $prop = $raw.PSObject.Properties[$s]; if ($null -ne $prop) { $v = $prop.Value } } catch { $v = $null }
                }
                if ($null -ne $v -and ([string]$v).Trim() -ne '') {
                    $n = 0
                    if (-not [int]::TryParse([string]$v, [ref]$n) -or $n -lt 0) { throw "VALIDACAO:Estoque do sabor '$s' deve ser um numero inteiro maior ou igual a zero." }
                    $map[$s] = $n
                }
            }
            $temEstoquePorSabor = $true
        }
        if ($temEstoquePorSabor) {
            $estoquePorSabor = [pscustomobject]$map
            $somaEst = 0; foreach ($s in $sabores) { $somaEst += [int]$map[$s] }
            $estoque = $somaEst
        }
    }

    $produto = [ordered]@{
        id         = (New-Id 'prd')
        nome       = $nome
        categoria  = $categoria
        valor      = $valor
        estoque    = $estoque
        estoquePorSabor = $estoquePorSabor
        precoComSuco = $precoComSuco
        precoComRefrigerante = $precoComRefrigerante
        permiteSuco = $permiteSuco
        permiteRefrigerante = $permiteRefrigerante
        estoqueSuco = $estoqueSuco
        estoqueRefrigerante = $estoqueRefrigerante
        sabores    = @($sabores)
        saboresSuco = @($saboresSuco)
        saboresRefrigerante = @($saboresRefrigerante)
        criadoEm   = (Get-Agora)
        criadoPor  = [string]$Sessao.usuarioId
    }
    Add-Registro -Colecao 'produtos' -Registro $produto -UsuarioId $Sessao.usuarioId | Out-Null
    Update-Planilha | Out-Null

    Send-Json $Contexto @{ ok = $true; produto = $produto }
}

function Invoke-ListarClientes {
    param($Contexto)
    $clientes = @(Ler-Registros 'clientes' | Sort-Object { [string]$_.criadoEm } -Descending)
    Send-Json $Contexto @{ ok = $true; itens = @($clientes) }
}

function Invoke-CriarCliente {
    param($Contexto, $Sessao)
    $corpo = Read-CorpoJson $Contexto
    if ($null -eq $corpo) { throw 'VALIDACAO:Informe os dados do cliente.' }

    $nome = Get-TextoObrigatorio $corpo.nome 'O nome do cliente' 2 100
    $telefoneBruto = Get-TextoOpcional $corpo.telefone 30
    $telefone = ($telefoneBruto -replace '\D', '')
    if ($telefone.Length -gt 0 -and ($telefone.Length -lt 10 -or $telefone.Length -gt 11)) {
        throw 'VALIDACAO:O telefone deve ter DDD + numero (10 ou 11 digitos), ou fique em branco.'
    }

    $endereco = Get-TextoOpcional $corpo.endereco 180
    $numero = Get-TextoOpcional $corpo.numero 20
    $cidade = Get-TextoOpcional $corpo.cidade 100
    $complemento = Get-TextoOpcional $corpo.complemento 120

    $localizacao = Get-TextoOpcional $corpo.localizacao 500
    if ($localizacao -and $localizacao -notmatch '^https?://') {
        # aceita coordenadas "lat, lng" ou texto; transforma em busca no Maps
        $localizacao = 'https://www.google.com/maps/search/?api=1&query=' + [System.Uri]::EscapeDataString($localizacao)
    }

    $partes = @($endereco, $numero, $complemento, $cidade) | Where-Object { -not [string]::IsNullOrWhiteSpace([string]$_) }
    $consulta = ($partes -join ', ')
    $mapsEndereco = ''
    if ($consulta) {
        $mapsEndereco = 'https://www.google.com/maps/search/?api=1&query=' + [System.Uri]::EscapeDataString($consulta)
    }
    $maps = $mapsEndereco
    if ($localizacao) { $maps = $localizacao }

    $cliente = [ordered]@{
        id            = (New-Id 'cli')
        nome          = $nome
        telefone      = $telefone
        endereco      = $endereco
        numero        = $numero
        cidade        = $cidade
        complemento   = $complemento
        localizacao   = $localizacao
        mapsEndereco  = $mapsEndereco
        maps          = $maps
        criadoEm      = (Get-Agora)
        criadoPor     = [string]$Sessao.usuarioId
    }
    Add-Registro -Colecao 'clientes' -Registro $cliente -UsuarioId $Sessao.usuarioId | Out-Null
    Update-Planilha | Out-Null

    Send-Json $Contexto @{ ok = $true; cliente = $cliente }
}

function Invoke-ListarVendas {
    param($Contexto)
    $vendas = @(Get-VendasComSituacao | Sort-Object { [string]$_.criadoEm } -Descending)
    Send-Json $Contexto @{ ok = $true; itens = @($vendas) }
}

function Invoke-CriarVenda {
    param($Contexto, $Sessao)
    $corpo = Read-CorpoJson $Contexto
    if ($null -eq $corpo) { throw 'VALIDACAO:Informe os dados da venda.' }

    $evento = Get-TextoObrigatorio $corpo.evento 'O nome do evento' 2 120

    $cliente = $null
    foreach ($registro in @(Ler-Registros 'clientes')) {
        if ([string]$registro.id -eq [string]$corpo.clienteId) { $cliente = $registro; break }
    }
    if ($null -eq $cliente) { throw 'VALIDACAO:Selecione um cliente cadastrado.' }

    $data = Get-Hoje
    if ($null -ne $corpo.data -and ([string]$corpo.data) -match '^\d{4}-\d{2}-\d{2}$') {
        $testeData = [DateTime]::MinValue
        if ([DateTime]::TryParseExact([string]$corpo.data, 'yyyy-MM-dd', [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::None, [ref]$testeData)) {
            $data = [string]$corpo.data
        }
    }

    $pagamentos = @('Dinheiro', 'Pix', 'Cartão de débito', 'Cartão de crédito', 'Boleto', 'A combinar', 'Outro')
    $pagamento = [string]$corpo.pagamento
    if ($pagamentos -notcontains $pagamento) { $pagamento = 'Outro' }

    $statusPagamento = ([string]$corpo.statusPagamento).Trim().ToLowerInvariant()
    if ($statusPagamento -ne 'pendente') { $statusPagamento = 'pago' }
    if (@('Dinheiro', 'Pix', 'Cartão de débito', 'Cartão de crédito') -contains $pagamento) {
        # Dinheiro, Pix e cartoes entram como pagos automaticamente.
        $statusPagamento = 'pago'
    }
    if ($pagamento -eq 'A combinar') {
        # "A combinar" fica aguardando pagamento ate a confirmacao.
        $statusPagamento = 'pendente'
    }

    $vencimento = ''
    if ($statusPagamento -eq 'pendente') {
        $vencimento = ([string]$corpo.vencimento).Trim()
        $vencimentoData = [DateTime]::MinValue
        $valido = $false
        if ($vencimento -match '^\d{4}-\d{2}-\d{2}$') {
            $valido = [DateTime]::TryParseExact($vencimento, 'yyyy-MM-dd', [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::None, [ref]$vencimentoData)
        }
        if (-not $valido) { $vencimentoData = [DateTime]::Today.AddDays(10) }
        if ($vencimentoData -lt [DateTime]::Today.AddYears(-5) -or $vencimentoData -gt [DateTime]::Today.AddYears(10)) {
            throw 'VALIDACAO:Data de vencimento fora do intervalo permitido.'
        }
        $vencimento = $vencimentoData.ToString('yyyy-MM-dd')
    }

    $itensEntrada = $corpo.itens
    if ($null -eq $itensEntrada) { throw 'VALIDACAO:Adicione pelo menos um produto a venda.' }

    $produtos = @(Ler-Registros 'produtos')
    $itens = @()
    $total = 0.0

    foreach ($itemEntrada in $itensEntrada) {
        $produto = $null
        foreach ($registro in $produtos) {
            if ([string]$registro.id -eq [string]$itemEntrada.produtoId) { $produto = $registro; break }
        }
        if ($null -eq $produto) { throw 'VALIDACAO:Produto nao encontrado. Atualize a pagina e tente novamente.' }

        $quantidade = 0
        if (-not [int]::TryParse([string]$itemEntrada.quantidade, [ref]$quantidade) -or $quantidade -lt 1 -or $quantidade -gt 100000) {
            throw 'VALIDACAO:Quantidade invalida em um dos itens.'
        }

        $sabor = Get-TextoOpcional $itemEntrada.sabor 60
        $saborSuco = Get-TextoOpcional $itemEntrada.saborSuco 60
        $saborRefrigerante = Get-TextoOpcional $itemEntrada.saborRefrigerante 60
        $comSuco = $false
        $comRefrigerante = $false
        $acompanhamento = ([string]$itemEntrada.acompanhamento).Trim().ToLowerInvariant()
        if ($acompanhamento -eq 'suco') { $comSuco = $true }
        elseif ($acompanhamento -eq 'refrigerante') { $comRefrigerante = $true }
        if ($null -ne $itemEntrada.comSuco) {
            $tmpComSuco = ([string]$itemEntrada.comSuco -eq 'true' -or [string]$itemEntrada.comSuco -eq '1' -or $itemEntrada.comSuco -eq $true)
            if ($tmpComSuco -and -not $comRefrigerante) { $comSuco = $true }
        }
        if ($null -ne $itemEntrada.comRefrigerante) {
            $comRefrigerante = ([string]$itemEntrada.comRefrigerante -eq 'true' -or [string]$itemEntrada.comRefrigerante -eq '1' -or $itemEntrada.comRefrigerante -eq $true)
            if ($comRefrigerante) { $comSuco = $false }
        }
        $valorUnitario = [double]$produto.valor
        if ($comSuco -and $null -ne $produto.precoComSuco -and [double]$produto.precoComSuco -gt 0) {
            $valorUnitario = [double]$produto.precoComSuco
        }
        if ($comRefrigerante -and $null -ne $produto.precoComRefrigerante -and [double]$produto.precoComRefrigerante -gt 0) {
            $valorUnitario = [double]$produto.precoComRefrigerante
        }
        $subtotal = [math]::Round($valorUnitario * $quantidade, 2)
        $total += $subtotal

        $nomeItem = [string]$produto.nome
        if (-not [string]::IsNullOrWhiteSpace($sabor)) { $nomeItem = "$nomeItem ($sabor)" }
        if ($comSuco) {
            if (-not [string]::IsNullOrWhiteSpace($saborSuco)) { $nomeItem = "$nomeItem + Suco ($saborSuco)" }
            else { $nomeItem = "$nomeItem + Suco" }
        }
        if ($comRefrigerante) {
            if (-not [string]::IsNullOrWhiteSpace($saborRefrigerante)) { $nomeItem = "$nomeItem + Refrigerante ($saborRefrigerante)" }
            else { $nomeItem = "$nomeItem + Refrigerante" }
        }

        $acompanhamentoFinal = 'nenhum'
        if ($comSuco) { $acompanhamentoFinal = 'suco' }
        if ($comRefrigerante) { $acompanhamentoFinal = 'refrigerante' }
        $itens += , [ordered]@{
            produtoId     = [string]$produto.id
            produtoNome   = $nomeItem
            sabor         = $sabor
            acompanhamento = $acompanhamentoFinal
            comSuco       = $comSuco
            saborSuco     = $saborSuco
            comRefrigerante = $comRefrigerante
            saborRefrigerante = $saborRefrigerante
            valorUnitario = $valorUnitario
            quantidade    = $quantidade
            subtotal      = $subtotal
        }
    }

    if ($itens.Count -eq 0) { throw 'VALIDACAO:Adicione pelo menos um produto a venda.' }
    Test-EstoqueVenda -Itens $itens -Produtos $produtos
    $total = [math]::Round($total, 2)

    $venda = [ordered]@{
        id              = (New-Id 'vnd')
        evento          = $evento
        data            = $data
        clienteId       = [string]$cliente.id
        clienteNome     = [string]$cliente.nome
        clienteTelefone = [string]$cliente.telefone
        itens           = @($itens)
        total           = $total
        pagamento       = $pagamento
        statusPagamento = $statusPagamento
        vencimento      = $vencimento
        observacao      = (Get-TextoOpcional $corpo.observacao 300)
        criadoEm        = (Get-Agora)
        criadoPor       = [string]$Sessao.usuarioId
    }

    Add-Registro -Colecao 'vendas' -Registro $venda -UsuarioId $Sessao.usuarioId | Out-Null

    # Cria pedido automatico para a equipe de preparo acompanhar
    $itensResumo = @()
    foreach ($it in @($itens)) { $itensResumo += ('{0}x {1}' -f $it.quantidade, $it.produtoNome) }
    $produtoNomeResumo = ($itensResumo -join ', ')
    $quantidadeTotal = 0
    foreach ($it in @($itens)) { $quantidadeTotal += [int]$it.quantidade }
    $pedidoAuto = [ordered]@{
        id            = (New-Id 'ped')
        vendaId       = [string]$venda.id
        evento        = [string]$venda.evento
        clienteId     = [string]$cliente.id
        clienteNome   = [string]$cliente.nome
        produtoNome   = [string]$produtoNomeResumo
        quantidade    = $quantidadeTotal
        valorUnitario = 0
        total         = $total
        status        = 'pendente'
        observacao    = [string]$venda.observacao
        itens         = @($itens)
        criadoEm      = (Get-Agora)
        criadoPor     = [string]$Sessao.usuarioId
    }
    Add-Registro -Colecao 'pedidos' -Registro $pedidoAuto -UsuarioId $Sessao.usuarioId | Out-Null

    Update-Planilha | Out-Null

    Send-Json $Contexto @{ ok = $true; venda = $venda }
}

function Invoke-ReceberVenda {
    param($Contexto, $Sessao)
    $corpo = Read-CorpoJson $Contexto
    if ($null -eq $corpo) { throw 'VALIDACAO:Informe os dados do recebimento.' }

    $vendaId = Get-TextoObrigatorio $corpo.vendaId 'A venda' 3 80
    $venda = $null
    foreach ($registro in @(Ler-Registros 'vendas')) {
        if ([string]$registro.id -eq $vendaId) { $venda = $registro; break }
    }
    if ($null -eq $venda) { throw 'VALIDACAO:Venda nao encontrada.' }
    $ehPendente = ([string]$venda.statusPagamento -eq 'pendente') -or ([string]$venda.pagamento -eq 'A combinar')
    if (-not $ehPendente) { throw 'VALIDACAO:Esta venda ja esta paga.' }

    foreach ($recebimento in @(Ler-Registros 'recebimentos')) {
        if ([string]$recebimento.vendaId -eq $vendaId) { throw 'VALIDACAO:Esta venda ja foi recebida.' }
    }

    $pagamentos = @('Dinheiro', 'Pix', 'Cartão de débito', 'Cartão de crédito', 'Boleto', 'A combinar', 'Outro')
    $forma = [string]$corpo.formaPagamento
    if ($pagamentos -notcontains $forma) { $forma = 'Outro' }

    $recebimento = [ordered]@{
        id             = (New-Id 'rec')
        vendaId        = [string]$venda.id
        clienteId      = [string]$venda.clienteId
        clienteNome    = [string]$venda.clienteNome
        evento         = [string]$venda.evento
        valor          = [double]$venda.total
        formaPagamento = $forma
        recebidoEm     = (Get-Hoje)
        criadoEm       = (Get-Agora)
        criadoPor      = [string]$Sessao.usuarioId
    }
    Add-Registro -Colecao 'recebimentos' -Registro $recebimento -UsuarioId $Sessao.usuarioId | Out-Null
    Update-Planilha | Out-Null

    Send-Json $Contexto @{ ok = $true; recebimento = $recebimento }
}

function Invoke-SalvarProduto {
    param($Contexto, $Sessao)
    $corpo = Read-CorpoJson $Contexto
    if ($null -eq $corpo) { throw 'VALIDACAO:Informe os dados do produto.' }
    $id = Get-TextoObrigatorio $corpo.id 'O produto' 2 80
    $existente = $null
    foreach ($r in @(Ler-Registros 'produtos')) { if ([string]$r.id -eq $id) { $existente = $r; break } }
    if ($null -eq $existente) { throw 'VALIDACAO:Produto nao encontrado.' }

    $nome = Get-TextoObrigatorio $corpo.nome 'O nome do produto' 2 120
    $categoria = Get-TextoOpcional $corpo.categoria 60
    if ($categoria -eq '') { $categoria = 'Geral' }
    $valor = Get-Numero $corpo.valor
    if ($null -eq $valor -or $valor -le 0) { throw 'VALIDACAO:Informe um valor maior que zero.' }
    $valor = [math]::Round([double]$valor, 2)
    $estoque = 0
    if ($null -ne $corpo.estoque -and ([string]$corpo.estoque).Trim() -ne '') {
        $convertido = 0
        if (-not [int]::TryParse([string]$corpo.estoque, [ref]$convertido) -or $convertido -lt 0) {
            throw 'VALIDACAO:Estoque deve ser um numero inteiro maior ou igual a zero.'
        }
        $estoque = $convertido
    }

    $precoComSuco = $null
    $precoComSucoBruto = Get-Numero $corpo.precoComSuco
    if ($null -ne $precoComSucoBruto -and $precoComSucoBruto -gt 0) {
        if ($precoComSucoBruto -gt 100000000) { throw 'VALIDACAO:Preco com suco muito alto.' }
        $precoComSuco = [math]::Round([double]$precoComSucoBruto, 2)
    }

    $precoComRefrigerante = $null
    $precoComRefriBruto = Get-Numero $corpo.precoComRefrigerante
    if ($null -ne $precoComRefriBruto -and $precoComRefriBruto -gt 0) {
        if ($precoComRefriBruto -gt 100000000) { throw 'VALIDACAO:Preco com refrigerante muito alto.' }
        $precoComRefrigerante = [math]::Round([double]$precoComRefriBruto, 2)
    }

    $permiteSuco = ([string]$corpo.permiteSuco -eq 'true' -or $corpo.permiteSuco -eq $true -or $corpo.permiteSuco -eq 1 -or [string]$corpo.permiteSuco -eq '1')
    $permiteRefrigerante = ([string]$corpo.permiteRefrigerante -eq 'true' -or $corpo.permiteRefrigerante -eq $true -or $corpo.permiteRefrigerante -eq 1 -or [string]$corpo.permiteRefrigerante -eq '1')
    if ($null -ne $precoComSuco) { $permiteSuco = $true }
    if ($null -ne $precoComRefrigerante) { $permiteRefrigerante = $true }

    $estoqueSuco = $null
    if ($null -ne $corpo.estoqueSuco -and ([string]$corpo.estoqueSuco).Trim() -ne '') {
        $convEs = 0
        if (-not [int]::TryParse([string]$corpo.estoqueSuco, [ref]$convEs) -or $convEs -lt 0) {
            throw 'VALIDACAO:Estoque de suco deve ser um numero inteiro maior ou igual a zero.'
        }
        $estoqueSuco = $convEs
    }
    $estoqueRefrigerante = $null
    if ($null -ne $corpo.estoqueRefrigerante -and ([string]$corpo.estoqueRefrigerante).Trim() -ne '') {
        $convEr = 0
        if (-not [int]::TryParse([string]$corpo.estoqueRefrigerante, [ref]$convEr) -or $convEr -lt 0) {
            throw 'VALIDACAO:Estoque de refrigerante deve ser um numero inteiro maior ou igual a zero.'
        }
        $estoqueRefrigerante = $convEr
    }

    $sabores = @()
    $saboresBruto = [string]$corpo.sabores
    if (-not [string]::IsNullOrWhiteSpace($saboresBruto)) {
        foreach ($s in ($saboresBruto -split '[,;\n\r]+')) {
            $v = ([string]$s).Trim()
            if ($v.Length -ge 1 -and $v.Length -le 60 -and $sabores -notcontains $v) { $sabores += $v }
        }
    }

    $saboresSuco = @()
    $saboresSucoBruto = [string]$corpo.saboresSuco
    if (-not [string]::IsNullOrWhiteSpace($saboresSucoBruto)) {
        foreach ($s in ($saboresSucoBruto -split '[,;\n\r]+')) {
            $v = ([string]$s).Trim()
            if ($v.Length -ge 1 -and $v.Length -le 60 -and $saboresSuco -notcontains $v) { $saboresSuco += $v }
        }
    }

    $saboresRefrigerante = @()
    $saboresRefriBruto = [string]$corpo.saboresRefrigerante
    if (-not [string]::IsNullOrWhiteSpace($saboresRefriBruto)) {
        foreach ($s in ($saboresRefriBruto -split '[,;\n\r]+')) {
            $v = ([string]$s).Trim()
            if ($v.Length -ge 1 -and $v.Length -le 60 -and $saboresRefrigerante -notcontains $v) { $saboresRefrigerante += $v }
        }
    }
    if ($saboresSuco.Count -gt 0) { $permiteSuco = $true }
    if ($saboresRefrigerante.Count -gt 0) { $permiteRefrigerante = $true }

    $estoquePorSabor = $null
    $temEstoquePorSabor = $false
    if ($sabores.Count -gt 0) {
        $map = [ordered]@{}
        foreach ($s in $sabores) { $map[$s] = 0 }
        $raw = $corpo.estoquePorSabor
        $rawEnviado = $null -ne $raw
        if ($rawEnviado) {
            foreach ($s in $sabores) {
                $v = $null
                if ($raw -is [System.Collections.IDictionary]) { if ($raw.Contains($s)) { $v = $raw[$s] } }
                else {
                    try { $prop = $raw.PSObject.Properties[$s]; if ($null -ne $prop) { $v = $prop.Value } } catch { $v = $null }
                }
                if ($null -ne $v -and ([string]$v).Trim() -ne '') {
                    $n = 0
                    if (-not [int]::TryParse([string]$v, [ref]$n) -or $n -lt 0) { throw "VALIDACAO:Estoque do sabor '$s' deve ser um numero inteiro maior ou igual a zero." }
                    $map[$s] = $n
                }
            }
            $temEstoquePorSabor = $true
        }
        if ($temEstoquePorSabor) {
            $estoquePorSabor = [pscustomobject]$map
            $somaEst = 0; foreach ($s in $sabores) { $somaEst += [int]$map[$s] }
            $estoque = $somaEst
        }
    }
    # preserva estoque por sabor existente quando nao enviado (edicao parcial/legado)
    if (-not $temEstoquePorSabor -and $sabores.Count -gt 0 -and $null -ne $existente.estoquePorSabor) {
        $mapExist = [ordered]@{}
        foreach ($s in $sabores) {
            $v = 0
            $rawExist = $existente.estoquePorSabor
            if ($rawExist -is [System.Collections.IDictionary]) { if ($rawExist.Contains($s)) { $v = [int]$rawExist[$s] } }
            else { try { $prop = $rawExist.PSObject.Properties[$s]; if ($null -ne $prop) { $v = [int]$prop.Value } } catch { $v = 0 } }
            $mapExist[$s] = $v
        }
        $estoquePorSabor = [pscustomobject]$mapExist
        $temEstoquePorSabor = $true
        $somaEst = 0; foreach ($s in $sabores) { $somaEst += [int]$mapExist[$s] }
        $estoque = $somaEst
    }
    # migracao automatica legado: produto com sabores mas sem estoquePorSabor -> preserva total no primeiro sabor
    if (-not $temEstoquePorSabor -and $sabores.Count -gt 0 -and $null -eq $existente.estoquePorSabor) {
        $mapMig = [ordered]@{}
        $iS = 0
        foreach ($s in $sabores) {
            $mapMig[$s] = $(if ($iS -eq 0) { [int]$estoque } else { 0 })
            $iS++
        }
        $estoquePorSabor = [pscustomobject]$mapMig
        $temEstoquePorSabor = $true
    }

    $foto = Get-TextoOpcional $corpo.foto 350000
    if ($foto -and $foto -notmatch '^data:image\/(png|jpeg|jpg|webp);base64,') { $foto = '' }

    $produto = [ordered]@{
        id         = $id
        nome       = $nome
        categoria  = $categoria
        valor      = $valor
        estoque    = $estoque
        estoquePorSabor = $estoquePorSabor
        precoComSuco = $precoComSuco
        precoComRefrigerante = $precoComRefrigerante
        permiteSuco = $permiteSuco
        permiteRefrigerante = $permiteRefrigerante
        estoqueSuco = $estoqueSuco
        estoqueRefrigerante = $estoqueRefrigerante
        sabores    = @($sabores)
        saboresSuco = @($saboresSuco)
        saboresRefrigerante = @($saboresRefrigerante)
        foto       = $foto
        criadoEm   = [string]$existente.criadoEm
        criadoPor  = [string]$existente.criadoPor
        atualizadoEm = (Get-Agora)
        atualizadoPor = [string]$Sessao.usuarioId
    }
    Set-RegistroPorId -Colecao 'produtos' -Id $id -Registro $produto -UsuarioId $Sessao.usuarioId | Out-Null
    Update-Planilha | Out-Null
    Send-Json $Contexto @{ ok = $true; produto = $produto }
}

function Invoke-ExcluirProduto {
    param($Contexto, $Sessao)
    $corpo = Read-CorpoJson $Contexto
    $id = Get-TextoObrigatorio $corpo.id 'O produto' 2 80
    Remove-RegistroPorId -Colecao 'produtos' -Id $id -UsuarioId $Sessao.usuarioId
    Update-Planilha | Out-Null
    Send-Json $Contexto @{ ok = $true }
}

function Invoke-SalvarCliente {
    param($Contexto, $Sessao)
    $corpo = Read-CorpoJson $Contexto
    if ($null -eq $corpo) { throw 'VALIDACAO:Informe os dados do cliente.' }
    $id = Get-TextoObrigatorio $corpo.id 'O cliente' 2 80
    $existente = $null
    foreach ($r in @(Ler-Registros 'clientes')) { if ([string]$r.id -eq $id) { $existente = $r; break } }
    if ($null -eq $existente) { throw 'VALIDACAO:Cliente nao encontrado.' }

    $nome = Get-TextoObrigatorio $corpo.nome 'O nome do cliente' 2 100
    $telefoneBruto = Get-TextoOpcional $corpo.telefone 30
    $telefone = ($telefoneBruto -replace '\D', '')
    if ($telefone.Length -gt 0 -and ($telefone.Length -lt 10 -or $telefone.Length -gt 11)) { throw 'VALIDACAO:O telefone deve ter DDD + numero (10 ou 11 digitos), ou fique em branco.' }
    $endereco = Get-TextoOpcional $corpo.endereco 180
    $numero = Get-TextoOpcional $corpo.numero 20
    $cidade = Get-TextoOpcional $corpo.cidade 100
    $complemento = Get-TextoOpcional $corpo.complemento 120
    $localizacao = Get-TextoOpcional $corpo.localizacao 500
    if ($localizacao -and $localizacao -notmatch '^https?://') {
        $localizacao = 'https://www.google.com/maps/search/?api=1&query=' + [System.Uri]::EscapeDataString($localizacao)
    }
    $partes = @($endereco, $numero, $complemento, $cidade) | Where-Object { -not [string]::IsNullOrWhiteSpace([string]$_) }
    $consulta = ($partes -join ', ')
    $mapsEndereco = ''
    if ($consulta) { $mapsEndereco = 'https://www.google.com/maps/search/?api=1&query=' + [System.Uri]::EscapeDataString($consulta) }
    $maps = $mapsEndereco
    if ($localizacao) { $maps = $localizacao }

    $cliente = [ordered]@{
        id            = $id
        nome          = $nome
        telefone      = $telefone
        endereco      = $endereco
        numero        = $numero
        cidade        = $cidade
        complemento   = $complemento
        localizacao   = $localizacao
        mapsEndereco  = $mapsEndereco
        maps          = $maps
        criadoEm      = [string]$existente.criadoEm
        criadoPor     = [string]$existente.criadoPor
        atualizadoEm  = (Get-Agora)
        atualizadoPor = [string]$Sessao.usuarioId
    }
    Set-RegistroPorId -Colecao 'clientes' -Id $id -Registro $cliente -UsuarioId $Sessao.usuarioId | Out-Null
    Update-Planilha | Out-Null
    Send-Json $Contexto @{ ok = $true; cliente = $cliente }
}

function Invoke-ExcluirCliente {
    param($Contexto, $Sessao)
    $corpo = Read-CorpoJson $Contexto
    $id = Get-TextoObrigatorio $corpo.id 'O cliente' 2 80
    Remove-RegistroPorId -Colecao 'clientes' -Id $id -UsuarioId $Sessao.usuarioId
    Update-Planilha | Out-Null
    Send-Json $Contexto @{ ok = $true }
}

function Invoke-SalvarVenda {
    param($Contexto, $Sessao)
    $corpo = Read-CorpoJson $Contexto
    if ($null -eq $corpo) { throw 'VALIDACAO:Informe os dados da venda.' }
    $id = Get-TextoObrigatorio $corpo.id 'A venda' 2 80
    $existente = $null
    foreach ($r in @(Ler-Registros 'vendas')) { if ([string]$r.id -eq $id) { $existente = $r; break } }
    if ($null -eq $existente) { throw 'VALIDACAO:Venda nao encontrada.' }

    $evento = Get-TextoObrigatorio $corpo.evento 'O nome do evento' 2 120
    $cliente = $null
    foreach ($registro in @(Ler-Registros 'clientes')) {
        if ([string]$registro.id -eq [string]$corpo.clienteId) { $cliente = $registro; break }
    }
    if ($null -eq $cliente) { throw 'VALIDACAO:Selecione um cliente cadastrado.' }

    $data = Get-Hoje
    if ($null -ne $corpo.data -and ([string]$corpo.data) -match '^\d{4}-\d{2}-\d{2}$') { $data = [string]$corpo.data }

    $pagamentos = @('Dinheiro', 'Pix', 'Cartão de débito', 'Cartão de crédito', 'Boleto', 'A combinar', 'Outro')
    $pagamento = [string]$corpo.pagamento
    if ($pagamentos -notcontains $pagamento) { $pagamento = 'Outro' }
    $statusPagamento = ([string]$corpo.statusPagamento).Trim().ToLowerInvariant()
    if ($statusPagamento -ne 'pendente') { $statusPagamento = 'pago' }
    if (@('Dinheiro', 'Pix', 'Cartão de débito', 'Cartão de crédito') -contains $pagamento) { $statusPagamento = 'pago' }
    if ($pagamento -eq 'A combinar') { $statusPagamento = 'pendente' }

    $vencimento = ''
    if ($statusPagamento -eq 'pendente') {
        $vencimento = ([string]$corpo.vencimento).Trim()
        $vencimentoData = [DateTime]::MinValue
        $valido = $false
        if ($vencimento -match '^\d{4}-\d{2}-\d{2}$') {
            $valido = [DateTime]::TryParseExact($vencimento, 'yyyy-MM-dd', [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::None, [ref]$vencimentoData)
        }
        if (-not $valido) { $vencimentoData = [DateTime]::Today.AddDays(10) }
        $vencimento = $vencimentoData.ToString('yyyy-MM-dd')
    }

    $produtos = @(Ler-Registros 'produtos')
    $itens = @()
    $total = 0.0
    foreach ($itemEntrada in @($corpo.itens)) {
        $produto = $null
        foreach ($registro in $produtos) { if ([string]$registro.id -eq [string]$itemEntrada.produtoId) { $produto = $registro; break } }
        if ($null -eq $produto) { throw 'VALIDACAO:Produto nao encontrado. Atualize a pagina e tente novamente.' }
        $quantidade = 0
        if (-not [int]::TryParse([string]$itemEntrada.quantidade, [ref]$quantidade) -or $quantidade -lt 1 -or $quantidade -gt 100000) {
            throw 'VALIDACAO:Quantidade invalida em um dos itens.'
        }
        $sabor = Get-TextoOpcional $itemEntrada.sabor 60
        $saborSuco = Get-TextoOpcional $itemEntrada.saborSuco 60
        $saborRefrigerante = Get-TextoOpcional $itemEntrada.saborRefrigerante 60
        $comSuco = $false
        $comRefrigerante = $false
        $acompanhamento = ([string]$itemEntrada.acompanhamento).Trim().ToLowerInvariant()
        if ($acompanhamento -eq 'suco') { $comSuco = $true }
        elseif ($acompanhamento -eq 'refrigerante') { $comRefrigerante = $true }
        if ($null -ne $itemEntrada.comSuco) {
            $tmpComSuco = ([string]$itemEntrada.comSuco -eq 'true' -or [string]$itemEntrada.comSuco -eq '1' -or $itemEntrada.comSuco -eq $true)
            if ($tmpComSuco -and -not $comRefrigerante) { $comSuco = $true }
        }
        if ($null -ne $itemEntrada.comRefrigerante) {
            $comRefrigerante = ([string]$itemEntrada.comRefrigerante -eq 'true' -or [string]$itemEntrada.comRefrigerante -eq '1' -or $itemEntrada.comRefrigerante -eq $true)
            if ($comRefrigerante) { $comSuco = $false }
        }
        $valorUnitario = [double]$produto.valor
        if ($comSuco -and $null -ne $produto.precoComSuco -and [double]$produto.precoComSuco -gt 0) {
            $valorUnitario = [double]$produto.precoComSuco
        }
        if ($comRefrigerante -and $null -ne $produto.precoComRefrigerante -and [double]$produto.precoComRefrigerante -gt 0) {
            $valorUnitario = [double]$produto.precoComRefrigerante
        }
        $subtotal = [math]::Round($valorUnitario * $quantidade, 2)
        $total += $subtotal
        $nomeItem = [string]$produto.nome
        if (-not [string]::IsNullOrWhiteSpace($sabor)) { $nomeItem = "$nomeItem ($sabor)" }
        if ($comSuco) {
            if (-not [string]::IsNullOrWhiteSpace($saborSuco)) { $nomeItem = "$nomeItem + Suco ($saborSuco)" }
            else { $nomeItem = "$nomeItem + Suco" }
        }
        if ($comRefrigerante) {
            if (-not [string]::IsNullOrWhiteSpace($saborRefrigerante)) { $nomeItem = "$nomeItem + Refrigerante ($saborRefrigerante)" }
            else { $nomeItem = "$nomeItem + Refrigerante" }
        }
        $acompanhamentoFinal = 'nenhum'
        if ($comSuco) { $acompanhamentoFinal = 'suco' }
        if ($comRefrigerante) { $acompanhamentoFinal = 'refrigerante' }
        $itens += , [ordered]@{
            produtoId     = [string]$produto.id
            produtoNome   = $nomeItem
            sabor         = $sabor
            acompanhamento = $acompanhamentoFinal
            comSuco       = $comSuco
            saborSuco     = $saborSuco
            comRefrigerante = $comRefrigerante
            saborRefrigerante = $saborRefrigerante
            valorUnitario = $valorUnitario
            quantidade    = $quantidade
            subtotal      = $subtotal
        }
    }
    if ($itens.Count -eq 0) { throw 'VALIDACAO:Adicione pelo menos um produto a venda.' }
    Test-EstoqueVenda -Itens $itens -Produtos $produtos -IgnorarVendaId $id
    $total = [math]::Round($total, 2)

    $venda = [ordered]@{
        id              = $id
        evento          = $evento
        data            = $data
        clienteId       = [string]$cliente.id
        clienteNome     = [string]$cliente.nome
        clienteTelefone = [string]$cliente.telefone
        itens           = @($itens)
        total           = $total
        pagamento       = $pagamento
        statusPagamento = $statusPagamento
        vencimento      = $vencimento
        observacao      = (Get-TextoOpcional $corpo.observacao 300)
        criadoEm        = [string]$existente.criadoEm
        criadoPor       = [string]$existente.criadoPor
        atualizadoEm    = (Get-Agora)
        atualizadoPor   = [string]$Sessao.usuarioId
    }
    Set-RegistroPorId -Colecao 'vendas' -Id $id -Registro $venda -UsuarioId $Sessao.usuarioId | Out-Null

    # sincroniza pedido da venda para a aba Pedidos
    $itensResumo = @()
    foreach ($it in @($itens)) { $itensResumo += ('{0}x {1}' -f $it.quantidade, $it.produtoNome) }
    $produtoNomeResumo = ($itensResumo -join ', ')
    $quantidadeTotal = 0
    foreach ($it in @($itens)) { $quantidadeTotal += [int]$it.quantidade }
    $pedidoExistente = $null
    foreach ($p in @(Ler-Registros 'pedidos')) { if ([string]$p.vendaId -eq $id) { $pedidoExistente = $p; break } }
    if ($null -ne $pedidoExistente) {
        $pedidoExistente.clienteId = [string]$cliente.id
        $pedidoExistente.clienteNome = [string]$cliente.nome
        $pedidoExistente.produtoNome = [string]$produtoNomeResumo
        $pedidoExistente.quantidade = $quantidadeTotal
        $pedidoExistente.total = $total
        $pedidoExistente.observacao = [string]$venda.observacao
        $pedidoExistente.itens = @($itens)
        if ($pedidoExistente.PSObject.Properties['evento']) { $pedidoExistente.evento = [string]$evento }
        else { $pedidoExistente | Add-Member -NotePropertyName 'evento' -NotePropertyValue ([string]$evento) -Force }
        if ($pedidoExistente.PSObject.Properties['atualizadoEm']) { $pedidoExistente.atualizadoEm = (Get-Agora) }
        else { $pedidoExistente | Add-Member -NotePropertyName 'atualizadoEm' -NotePropertyValue (Get-Agora) -Force }
        Set-RegistroPorId -Colecao 'pedidos' -Id ([string]$pedidoExistente.id) -Registro $pedidoExistente -UsuarioId $Sessao.usuarioId | Out-Null
    } else {
        $pedidoAuto = [ordered]@{
            id            = (New-Id 'ped')
            vendaId       = $id
            evento        = [string]$evento
            clienteId     = [string]$cliente.id
            clienteNome   = [string]$cliente.nome
            produtoNome   = [string]$produtoNomeResumo
            quantidade    = $quantidadeTotal
            valorUnitario = 0
            total         = $total
            status        = 'pendente'
            observacao    = [string]$venda.observacao
            itens         = @($itens)
            criadoEm      = (Get-Agora)
            criadoPor     = [string]$Sessao.usuarioId
        }
        Add-Registro -Colecao 'pedidos' -Registro $pedidoAuto -UsuarioId $Sessao.usuarioId | Out-Null
    }

    Update-Planilha | Out-Null
    Send-Json $Contexto @{ ok = $true; venda = $venda }
}

function Invoke-ExcluirVenda {
    param($Contexto, $Sessao)
    $corpo = Read-CorpoJson $Contexto
    $id = Get-TextoObrigatorio $corpo.id 'A venda' 2 80
    Remove-RegistroPorId -Colecao 'vendas' -Id $id -UsuarioId $Sessao.usuarioId
    # remove recebimentos vinculados para nao deixar lixo
    $recebimentos = @(Ler-Registros 'recebimentos')
    $restantes = @()
    $mudou = $false
    foreach ($r in $recebimentos) {
        if ([string]$r.vendaId -eq $id) { $mudou = $true } else { $restantes += , $r }
    }
    if ($mudou) { Save-ColecaoRegistros -Colecao 'recebimentos' -Registros $restantes }

    # remove pedidos vinculados a venda excluida
    $pedidos = @(Ler-Registros 'pedidos')
    $pedidosRestantes = @()
    $mudouPedido = $false
    foreach ($p in $pedidos) {
        if ([string]$p.vendaId -eq $id) { $mudouPedido = $true } else { $pedidosRestantes += , $p }
    }
    if ($mudouPedido) { Save-ColecaoRegistros -Colecao 'pedidos' -Registros $pedidosRestantes }

    Update-Planilha | Out-Null
    Send-Json $Contexto @{ ok = $true }
}

function Invoke-ListarPedidos {
    param($Contexto)
    $pedidos = @(Ler-Registros 'pedidos' | Sort-Object { [string]$_.atualizadoEm } -Descending)
    Send-Json $Contexto @{ ok = $true; itens = @($pedidos) }
}

function Invoke-CriarPedido {
    param($Contexto, $Sessao)
    $corpo = Read-CorpoJson $Contexto
    if ($null -eq $corpo) { throw 'VALIDACAO:Informe os dados do pedido.' }

    $clienteId = Get-TextoObrigatorio $corpo.clienteId 'O cliente' 2 80
    $status = ([string]$corpo.status).Trim().ToLowerInvariant()
    if ($status -ne 'pendente' -and $status -ne 'em_preparo' -and $status -ne 'pronto') { $status = 'pendente' }

    $cliente = $null
    foreach ($registro in @(Ler-Registros 'clientes')) {
        if ([string]$registro.id -eq $clienteId) { $cliente = $registro; break }
    }
    if ($null -eq $cliente) { throw 'VALIDACAO:Cliente nao encontrado.' }

    $produtoId = Get-TextoOpcional $corpo.produtoId 80
    $produtoNome = ''
    $valorUnitario = 0.0
    if (-not [string]::IsNullOrWhiteSpace($produtoId)) {
        foreach ($registro in @(Ler-Registros 'produtos')) {
            if ([string]$registro.id -eq $produtoId) {
                $produtoNome = [string]$registro.nome
                $valorUnitario = [double]$registro.valor
                break
            }
        }
        if ([string]::IsNullOrWhiteSpace($produtoNome)) { throw 'VALIDACAO:Produto nao encontrado.' }
    } else {
        $produtoNome = Get-TextoOpcional $corpo.produtoNome 120
    }

    $quantidade = 1
    $q = Get-Numero $corpo.quantidade
    if ($null -ne $q -and $q -ge 1) { $quantidade = [int][Math]::Floor([double]$q) }
    if ($quantidade -lt 1) { $quantidade = 1 }
    $observacao = Get-TextoOpcional $corpo.observacao 180
    $total = [Math]::Round($valorUnitario * $quantidade, 2)

    $pedido = [ordered]@{
        id            = (New-Id 'ped')
        clienteId     = [string]$clienteId
        clienteNome   = [string]$cliente.nome
        produtoId     = [string]$produtoId
        produtoNome   = [string]$produtoNome
        quantidade    = $quantidade
        valorUnitario = $valorUnitario
        total         = $total
        status        = $status
        observacao    = $observacao
        criadoEm      = (Get-Agora)
        criadoPor     = [string]$Sessao.usuarioId
    }
    Add-Registro -Colecao 'pedidos' -Registro $pedido -UsuarioId $Sessao.usuarioId | Out-Null
    Update-Planilha | Out-Null

    Send-Json $Contexto @{ ok = $true; pedido = $pedido }
}

function Invoke-AtualizarPedido {
    param($Contexto, $Sessao)
    $corpo = Read-CorpoJson $Contexto
    if ($null -eq $corpo) { throw 'VALIDACAO:Informe os dados do pedido.' }

    $pedidoId = Get-TextoObrigatorio $corpo.id 'O pedido' 2 80
    $status = ([string]$corpo.status).Trim().ToLowerInvariant()
    if ($status -ne 'pendente' -and $status -ne 'em_preparo' -and $status -ne 'pronto') { throw 'VALIDACAO:Status invalido.' }

    $pedido = $null
    foreach ($registro in @(Ler-Registros 'pedidos')) {
        if ([string]$registro.id -eq $pedidoId) { $pedido = $registro; break }
    }
    if ($null -eq $pedido) { throw 'VALIDACAO:Pedido nao encontrado.' }

    $pedido.status = $status
    if ($pedido.PSObject.Properties['atualizadoEm']) {
        $pedido.atualizadoEm = (Get-Agora)
    } else {
        $pedido | Add-Member -NotePropertyName 'atualizadoEm' -NotePropertyValue (Get-Agora) -Force
    }
    if ($pedido.PSObject.Properties['atualizadoPor']) {
        $pedido.atualizadoPor = [string]$Sessao.usuarioId
    } else {
        $pedido | Add-Member -NotePropertyName 'atualizadoPor' -NotePropertyValue ([string]$Sessao.usuarioId) -Force
    }
    Set-RegistroPorId -Colecao 'pedidos' -Id $pedidoId -Registro $pedido -UsuarioId $Sessao.usuarioId | Out-Null
    Update-Planilha | Out-Null

    Send-Json $Contexto @{ ok = $true; pedido = $pedido }
}

function Invoke-SalvarPedido {
    param($Contexto, $Sessao)
    $corpo = Read-CorpoJson $Contexto
    if ($null -eq $corpo) { throw 'VALIDACAO:Informe os dados do pedido.' }

    $id = Get-TextoObrigatorio $corpo.id 'O pedido' 2 80
    $existente = $null
    foreach ($r in @(Ler-Registros 'pedidos')) { if ([string]$r.id -eq $id) { $existente = $r; break } }
    if ($null -eq $existente) { throw 'VALIDACAO:Pedido nao encontrado.' }

    $clienteId = Get-TextoObrigatorio $corpo.clienteId 'O cliente' 2 80
    $status = ([string]$corpo.status).Trim().ToLowerInvariant()
    if ($status -ne 'pendente' -and $status -ne 'em_preparo' -and $status -ne 'pronto') { $status = 'pendente' }

    $cliente = $null
    foreach ($registro in @(Ler-Registros 'clientes')) {
        if ([string]$registro.id -eq $clienteId) { $cliente = $registro; break }
    }
    if ($null -eq $cliente) { throw 'VALIDACAO:Cliente nao encontrado.' }

    $produtoId = Get-TextoOpcional $corpo.produtoId 80
    $produtoNome = ''
    $valorUnitario = 0.0
    if (-not [string]::IsNullOrWhiteSpace($produtoId)) {
        foreach ($registro in @(Ler-Registros 'produtos')) {
            if ([string]$registro.id -eq $produtoId) {
                $produtoNome = [string]$registro.nome
                $valorUnitario = [double]$registro.valor
                break
            }
        }
        if ([string]::IsNullOrWhiteSpace($produtoNome)) { throw 'VALIDACAO:Produto nao encontrado.' }
    } else {
        $produtoNome = Get-TextoOpcional $corpo.produtoNome 120
    }

    $quantidade = 1
    $q = Get-Numero $corpo.quantidade
    if ($null -ne $q -and $q -ge 1) { $quantidade = [int][Math]::Floor([double]$q) }
    if ($quantidade -lt 1) { $quantidade = 1 }
    $observacao = Get-TextoOpcional $corpo.observacao 180
    $total = [Math]::Round($valorUnitario * $quantidade, 2)

    $pedido = [ordered]@{
        id            = $id
        vendaId       = [string]$existente.vendaId
        evento        = [string]$existente.evento
        clienteId     = [string]$clienteId
        clienteNome   = [string]$cliente.nome
        produtoId     = [string]$produtoId
        produtoNome   = [string]$produtoNome
        quantidade    = $quantidade
        valorUnitario = $valorUnitario
        total         = $total
        status        = $status
        observacao    = $observacao
        itens         = @($existente.itens)
        criadoEm      = [string]$existente.criadoEm
        criadoPor     = [string]$existente.criadoPor
        atualizadoEm  = (Get-Agora)
        atualizadoPor = [string]$Sessao.usuarioId
    }
    if (-not [string]::IsNullOrWhiteSpace($produtoId)) {
        $pedido.itens = @([ordered]@{ produtoId = [string]$produtoId; produtoNome = [string]$produtoNome; valorUnitario = $valorUnitario; quantidade = $quantidade; subtotal = $total })
        $pedido.total = $total
    }
    Set-RegistroPorId -Colecao 'pedidos' -Id $id -Registro $pedido -UsuarioId $Sessao.usuarioId | Out-Null
    Update-Planilha | Out-Null
    Send-Json $Contexto @{ ok = $true; pedido = $pedido }
}

function Invoke-ExcluirPedido {
    param($Contexto, $Sessao)
    $corpo = Read-CorpoJson $Contexto
    $id = Get-TextoObrigatorio $corpo.id 'O pedido' 2 80
    Remove-RegistroPorId -Colecao 'pedidos' -Id $id -UsuarioId $Sessao.usuarioId
    Update-Planilha | Out-Null
    Send-Json $Contexto @{ ok = $true }
}
