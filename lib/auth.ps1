# ============================================================================
#  VendaPro - senhas (PBKDF2), sessoes e limite de tentativas de login
# ============================================================================

function New-SenhaProtegida {
    param([string]$Senha)

    $salt = New-Object byte[] 16
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($salt)
    $rng.Dispose()

    $iteracoes = 60000
    $algoritmo = 'pbkdf2-sha256'
    try {
        $kdf = New-Object System.Security.Cryptography.Rfc2898DeriveBytes($Senha, $salt, $iteracoes, [System.Security.Cryptography.HashAlgorithmName]::SHA256)
    } catch {
        $algoritmo = 'pbkdf2-sha1'
        $kdf = New-Object System.Security.Cryptography.Rfc2898DeriveBytes($Senha, $salt, $iteracoes)
    }
    $chave = $kdf.GetBytes(32)
    $kdf.Dispose()

    return @{
        senhaAlgoritmo = $algoritmo
        senhaIteracoes = $iteracoes
        senhaSalt      = [Convert]::ToBase64String($salt)
        senhaHash      = [Convert]::ToBase64String($chave)
    }
}

function Test-SenhaProtegida {
    param([string]$Senha, $Usuario)

    try {
        $salt = [Convert]::FromBase64String([string]$Usuario.senhaSalt)
        $iteracoes = [int]$Usuario.senhaIteracoes
        $esperado = [Convert]::FromBase64String([string]$Usuario.senhaHash)
        if ([string]$Usuario.senhaAlgoritmo -eq 'pbkdf2-sha1') {
            $kdf = New-Object System.Security.Cryptography.Rfc2898DeriveBytes($Senha, $salt, $iteracoes)
        } else {
            $kdf = New-Object System.Security.Cryptography.Rfc2898DeriveBytes($Senha, $salt, $iteracoes, [System.Security.Cryptography.HashAlgorithmName]::SHA256)
        }
        $calculado = $kdf.GetBytes(32)
        $kdf.Dispose()
    } catch {
        return $false
    }

    if ($calculado.Length -ne $esperado.Length) { return $false }
    $diferenca = 0
    for ($i = 0; $i -lt $esperado.Length; $i++) {
        $diferenca = $diferenca -bor ($calculado[$i] -bxor $esperado[$i])
    }
    return ($diferenca -eq 0)
}

function New-TokenSessao {
    $bytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $rng.Dispose()
    return [Convert]::ToBase64String($bytes).Replace('+', '-').Replace('/', '_').Replace('=', '')
}

function Get-HashTokenSessao {
    param([string]$Token)
    return (Get-Sha256 ([string]$Token))
}

function Save-Sessoes {
    try {
        if ([string]::IsNullOrWhiteSpace([string]$script:ArquivoSessoes)) { return }
        $itens = @()
        foreach ($chave in @($script:Sessoes.Keys)) {
            $sessao = $script:Sessoes[$chave]
            $itens += [pscustomobject]@{
                tokenHash = [string]$chave
                usuarioId = [string]$sessao.usuarioId
                nome      = [string]$sessao.nome
                email     = [string]$sessao.email
                expira    = $sessao.expira.ToString('o')
            }
        }
        if ($itens.Count -eq 0) {
            $json = '[]'
        } else {
            $json = ConvertTo-Json -InputObject $itens -Depth 4 -Compress
        }
        $temporario = [string]$script:ArquivoSessoes + '.tmp'
        [System.IO.File]::WriteAllText($temporario, $json, $script:Utf8)
        Move-Item -LiteralPath $temporario -Destination ([string]$script:ArquivoSessoes) -Force
    } catch { }
}

function Load-Sessoes {
    $script:Sessoes = @{}
    if ([string]::IsNullOrWhiteSpace([string]$script:ArquivoSessoes)) { return }
    if (-not (Test-Path -LiteralPath $script:ArquivoSessoes)) { return }
    try {
        $texto = [System.IO.File]::ReadAllText([string]$script:ArquivoSessoes, $script:Utf8)
        if ([string]::IsNullOrWhiteSpace($texto)) { return }
        foreach ($item in ($texto | ConvertFrom-Json)) {
            $chave = [string]$item.tokenHash
            if ([string]::IsNullOrWhiteSpace($chave)) { continue }
            $expira = [DateTime]::MinValue
            if (-not [DateTime]::TryParse([string]$item.expira, [ref]$expira)) { continue }
            if ($expira -le [DateTime]::Now) { continue }
            $script:Sessoes[$chave] = @{
                usuarioId = [string]$item.usuarioId
                nome      = [string]$item.nome
                email     = [string]$item.email
                expira    = $expira
            }
        }
    } catch { }
}

function New-Sessao {
    param($Usuario)
    $token = New-TokenSessao
    $script:Sessoes[(Get-HashTokenSessao $token)] = @{
        usuarioId = [string]$Usuario.id
        nome      = [string]$Usuario.nome
        email     = [string]$Usuario.email
        expira    = [DateTime]::Now.AddDays(7)
    }
    Save-Sessoes
    return $token
}

function Get-Sessao {
    param([string]$Token)
    if ([string]::IsNullOrWhiteSpace($Token)) { return $null }
    $chave = Get-HashTokenSessao $Token
    $sessao = $script:Sessoes[$chave]
    if ($null -eq $sessao) { return $null }
    if ([DateTime]::Now -gt $sessao.expira) {
        $script:Sessoes.Remove($chave)
        Save-Sessoes
        return $null
    }
    return $sessao
}

function Remove-Sessao {
    param([string]$Token)
    if ([string]::IsNullOrWhiteSpace($Token)) { return }
    $chave = Get-HashTokenSessao $Token
    if ($script:Sessoes.ContainsKey($chave)) {
        $script:Sessoes.Remove($chave)
        Save-Sessoes
    }
}

function Limpar-SessoesExpiradas {
    $removeu = $false
    foreach ($chave in @($script:Sessoes.Keys)) {
        if ([DateTime]::Now -gt $script:Sessoes[$chave].expira) {
            $script:Sessoes.Remove($chave)
            $removeu = $true
        }
    }
    if ($removeu) { Save-Sessoes }
}

function Test-BloqueioLogin {
    param([string]$Email)
    $registro = $script:Tentativas[$Email]
    if ($null -eq $registro) { return $null }
    if ($registro.bloqueadoAte -and [DateTime]::Now -lt $registro.bloqueadoAte) {
        $segundos = [int](($registro.bloqueadoAte - [DateTime]::Now).TotalSeconds)
        if ($segundos -lt 1) { $segundos = 1 }
        return "Muitas tentativas. Aguarde $segundos segundo(s) para tentar de novo."
    }
    return $null
}

function Registrar-FalhaLogin {
    param([string]$Email)
    $registro = $script:Tentativas[$Email]
    if ($null -eq $registro) {
        $registro = @{ contagem = 0; bloqueadoAte = $null }
    }
    if ($registro.bloqueadoAte -and [DateTime]::Now -ge $registro.bloqueadoAte) {
        $registro.contagem = 0
        $registro.bloqueadoAte = $null
    }
    $registro.contagem++
    if ($registro.contagem -ge 5) {
        $registro.bloqueadoAte = [DateTime]::Now.AddMinutes(5)
        $registro.contagem = 0
    }
    $script:Tentativas[$Email] = $registro
}

function Limpar-FalhasLogin {
    param([string]$Email)
    if ($script:Tentativas.ContainsKey($Email)) { $script:Tentativas.Remove($Email) }
}
