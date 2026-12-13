# ============================================================================
#  VendaPro - API de autenticacao (cadastro, login, sessao)
# ============================================================================

function Invoke-Setup {
    param($Contexto)
    $usuarios = @(Ler-Registros 'usuarios')
    Send-Json $Contexto @{ ok = $true; primeiroAcesso = ($usuarios.Count -eq 0) }
}

function Invoke-Cadastro {
    param($Contexto)
    $corpo = Read-CorpoJson $Contexto
    if ($null -eq $corpo) { throw 'VALIDACAO:Informe os dados da conta.' }

    $nome = Get-TextoObrigatorio $corpo.nome 'O nome' 2 80
    $email = Get-TextoObrigatorio $corpo.email 'O e-mail' 5 120
    if (-not (Test-Email $email)) { throw 'VALIDACAO:Informe um e-mail valido.' }
    $email = $email.ToLowerInvariant()

    $senha = [string]$corpo.senha
    if ($senha.Length -lt 6) { throw 'VALIDACAO:A senha deve ter no minimo 6 caracteres.' }
    if ($senha.Length -gt 100) { throw 'VALIDACAO:A senha deve ter no maximo 100 caracteres.' }

    $usuarios = @(Ler-Registros 'usuarios')
    foreach ($existente in $usuarios) {
        if ([string]$existente.email -eq $email) {
            throw 'VALIDACAO:Ja existe uma conta cadastrada com este e-mail.'
        }
    }

    $protegida = New-SenhaProtegida $senha
    $usuario = [ordered]@{
        id             = (New-Id 'usr')
        nome           = $nome
        email          = $email
        perfil         = 'administrador'
        senhaAlgoritmo = $protegida.senhaAlgoritmo
        senhaIteracoes = $protegida.senhaIteracoes
        senhaSalt      = $protegida.senhaSalt
        senhaHash      = $protegida.senhaHash
        criadoEm       = (Get-Agora)
    }
    Add-Registro -Colecao 'usuarios' -Registro $usuario -UsuarioId $usuario.id | Out-Null
    Update-Planilha | Out-Null

    $token = New-Sessao $usuario
    Send-Json $Contexto @{
        ok      = $true
        token   = $token
        usuario = @{ id = $usuario.id; nome = $usuario.nome; email = $usuario.email; perfil = $usuario.perfil }
    }
}

function Invoke-Login {
    param($Contexto)
    $corpo = Read-CorpoJson $Contexto
    if ($null -eq $corpo) { throw 'VALIDACAO:Informe e-mail e senha.' }

    $email = Get-TextoObrigatorio $corpo.email 'O e-mail' 5 120
    $email = $email.ToLowerInvariant()
    $senha = [string]$corpo.senha
    if ($senha.Length -eq 0) { throw 'VALIDACAO:Informe a senha.' }

    $bloqueio = Test-BloqueioLogin $email
    if ($bloqueio) { throw "VALIDACAO:$bloqueio" }

    $encontrado = $null
    foreach ($usuario in @(Ler-Registros 'usuarios')) {
        if ([string]$usuario.email -eq $email) { $encontrado = $usuario; break }
    }

    if ($null -eq $encontrado -or -not (Test-SenhaProtegida $senha $encontrado)) {
        Registrar-FalhaLogin $email
        throw 'VALIDACAO:E-mail ou senha incorretos.'
    }

    Limpar-FalhasLogin $email
    $token = New-Sessao $encontrado
    Send-Json $Contexto @{
        ok      = $true
        token   = $token
        usuario = @{ id = $encontrado.id; nome = $encontrado.nome; email = $encontrado.email; perfil = $encontrado.perfil }
    }
}

function Invoke-Logout {
    param($Contexto, $Sessao)
    Remove-Sessao (Get-TokenRequisicao $Contexto)
    Send-Json $Contexto @{ ok = $true }
}

function Invoke-Eu {
    param($Contexto, $Sessao)
    $dados = @{ id = $Sessao.usuarioId; nome = $Sessao.nome; email = $Sessao.email; perfil = 'administrador' }
    foreach ($usuario in @(Ler-Registros 'usuarios')) {
        if ([string]$usuario.id -eq [string]$Sessao.usuarioId) {
            $dados.nome = [string]$usuario.nome
            $dados.email = [string]$usuario.email
            $dados.perfil = [string]$usuario.perfil
            break
        }
    }
    Send-Json $Contexto @{ ok = $true; usuario = $dados }
}

function Invoke-PlanilhaInfo {
    param($Contexto)
    $arquivo = Join-Path $script:DirPlanilha 'Controle_de_Vendas.xlsx'
    $info = [ordered]@{
        caminho       = 'dados\planilha\Controle_de_Vendas.xlsx'
        existe        = $false
        tamanho       = 0
        atualizadoEm  = $script:PlanilhaAtualizadaEm
        modificadoEm  = $null
        backups       = 0
        pastaBackups  = 'dados\planilha\backups'
    }
    if (Test-Path -LiteralPath $arquivo) {
        $item = Get-Item -LiteralPath $arquivo
        $info.existe = $true
        $info.tamanho = $item.Length
        $info.modificadoEm = $item.LastWriteTime.ToString('yyyy-MM-ddTHH:mm:ss')
    }
    $info.backups = @(Get-ChildItem -LiteralPath $script:DirBackups -Filter '*.xlsx' -ErrorAction SilentlyContinue).Count
    Send-Json $Contexto @{ ok = $true; planilha = $info }
}

function Invoke-AtualizarPlanilha {
    param($Contexto)
    $atualizou = Update-Planilha
    if (-not $atualizou) {
        throw 'VALIDACAO:Nao foi possivel atualizar. Feche a planilha no Excel e tente novamente.'
    }
    Send-Json $Contexto @{ ok = $true; atualizadoEm = $script:PlanilhaAtualizadaEm }
}
