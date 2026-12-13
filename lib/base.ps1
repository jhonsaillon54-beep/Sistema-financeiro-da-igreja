# ============================================================================
#  VendaPro - utilidades, armazenamento somente-adição e auditoria
# ============================================================================

function Get-Agora {
    return [DateTime]::Now.ToString('yyyy-MM-ddTHH:mm:ss')
}

function Get-AgoraArquivo {
    return [DateTime]::Now.ToString('yyyy-MM-dd_HHmmss')
}

function Get-Hoje {
    return [DateTime]::Today.ToString('yyyy-MM-dd')
}

function Get-Sha256 {
    param([string]$Texto)
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $bytes = $script:Utf8.GetBytes($Texto)
        $hash = $sha.ComputeHash($bytes)
        return ([BitConverter]::ToString($hash) -replace '-', '').ToLowerInvariant()
    } finally {
        $sha.Dispose()
    }
}

function New-Aleatorio {
    param([int]$Quantidade = 6)
    $caracteres = '0123456789abcdefghijklmnopqrstuvwxyz'
    $saida = ''
    for ($i = 0; $i -lt $Quantidade; $i++) {
        $saida += $caracteres[(Get-Random -Maximum $caracteres.Length)]
    }
    return $saida
}

function New-Id {
    param([string]$Prefixo)
    return ('{0}-{1}-{2}' -f $Prefixo, [DateTime]::Now.ToString('yyyyMMddHHmmss'), (New-Aleatorio 6))
}

function Escrever-Log {
    param([string]$Mensagem, [string]$Cor = 'Gray')
    $linha = '[{0}] {1}' -f ([DateTime]::Now.ToString('HH:mm:ss')), $Mensagem
    Write-Host $linha -ForegroundColor $Cor
}

function Add-LinhaArquivo {
    param([string]$Caminho, [string]$Conteudo)
    [System.IO.File]::AppendAllText($Caminho, $Conteudo, $script:Utf8)
}

function Ler-LinhasArquivo {
    param([string]$Caminho)
    if (-not (Test-Path -LiteralPath $Caminho)) { return @() }
    $texto = [System.IO.File]::ReadAllText($Caminho, [System.Text.Encoding]::UTF8)
    if ([string]::IsNullOrWhiteSpace($texto)) { return @() }
    return @($texto -split "`n" | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
}

function Ler-Registros {
    param([string]$Colecao)
    $linhas = Ler-LinhasArquivo $script:Arquivos[$Colecao]
    $registros = @()
    foreach ($linha in $linhas) {
        try {
            $registros += ($linha.Trim() | ConvertFrom-Json)
        } catch {
            Escrever-Log ("Registro invalido ignorado em {0}: {1}" -f $Colecao, $linha) 'DarkYellow'
        }
    }
    return $registros
}

function Add-Registro {
    param(
        [string]$Colecao,
        $Registro,
        [string]$UsuarioId
    )
    $json = $Registro | ConvertTo-Json -Depth 12 -Compress
    Add-LinhaArquivo -Caminho $script:Arquivos[$Colecao] -Conteudo ($json + "`n")
    Add-Auditoria -Acao 'criar' -Colecao $Colecao -RegistroId ([string]$Registro.id) -HashRegistro (Get-Sha256 $json) -UsuarioId $UsuarioId
    return $Registro
}

function Save-ColecaoRegistros {
    param(
        [string]$Colecao,
        $Registros
    )
    $linhas = @()
    foreach ($registro in @($Registros)) {
        $linhas += ($registro | ConvertTo-Json -Depth 12 -Compress)
    }
    $conteudo = ''
    if ($linhas.Count -gt 0) { $conteudo = ($linhas -join "`n") + "`n" }
    [System.IO.File]::WriteAllText($script:Arquivos[$Colecao], $conteudo, $script:Utf8)
}

function Set-RegistroPorId {
    param(
        [string]$Colecao,
        [string]$Id,
        $Registro,
        [string]$UsuarioId,
        [string]$Acao = 'atualizar'
    )
    $registros = @(Ler-Registros $Colecao)
    $encontrado = $false
    $novos = @()
    foreach ($item in $registros) {
        if ([string]$item.id -eq $Id) {
            $novos += , $Registro
            $encontrado = $true
        } else {
            $novos += , $item
        }
    }
    if (-not $encontrado) { throw "VALIDACAO:Registro nao encontrado." }
    Save-ColecaoRegistros -Colecao $Colecao -Registros $novos
    $json = $Registro | ConvertTo-Json -Depth 12 -Compress
    Add-Auditoria -Acao $Acao -Colecao $Colecao -RegistroId $Id -HashRegistro (Get-Sha256 $json) -UsuarioId $UsuarioId
    return $Registro
}

function Remove-RegistroPorId {
    param(
        [string]$Colecao,
        [string]$Id,
        [string]$UsuarioId
    )
    $registros = @(Ler-Registros $Colecao)
    $novos = @()
    $encontrado = $false
    foreach ($registro in $registros) {
        if ([string]$registro.id -eq $Id) {
            $encontrado = $true
        } else {
            $novos += , $registro
        }
    }
    if (-not $encontrado) { throw "VALIDACAO:Registro nao encontrado." }
    Save-ColecaoRegistros -Colecao $Colecao -Registros $novos
    Add-Auditoria -Acao 'excluir' -Colecao $Colecao -RegistroId $Id -HashRegistro (Get-Sha256 $Id) -UsuarioId $UsuarioId
}

# ---------------------------------------------------------------------------
#  Trilha de auditoria encadeada por hash (append-only, detecta adulteracao)
# ---------------------------------------------------------------------------

function Add-Auditoria {
    param(
        [string]$Acao,
        [string]$Colecao,
        [string]$RegistroId,
        [string]$HashRegistro,
        [string]$UsuarioId
    )
    $script:AuditoriaSeq++
    $prefixo = '{0}|{1}|{2}|{3}|{4}|{5}|{6}|{7}' -f `
        $script:AuditoriaSeq, (Get-Agora), $UsuarioId, $Acao, $Colecao, $RegistroId, $HashRegistro, $script:AuditoriaUltimoHash
    $hashLinha = Get-Sha256 $prefixo
    Add-LinhaArquivo -Caminho $script:Arquivos['auditoria'] -Conteudo ("$prefixo|$hashLinha`n")
    $script:AuditoriaUltimoHash = $hashLinha
}

function Initialize-Auditoria {
    $linhas = Ler-LinhasArquivo $script:Arquivos['auditoria']
    if ($linhas.Count -eq 0) { return }
    $partes = ([string]$linhas[$linhas.Count - 1]).Split('|')
    if ($partes.Count -ge 9) {
        $script:AuditoriaSeq = [int]$partes[0]
        $script:AuditoriaUltimoHash = [string]$partes[8]
    }
}

function Test-Integridade {
    $problemas = @()
    $resumo = @()

    $hashAnterior = '0' * 64
    $seqEsperada = 1

    $linhasAuditoria = Ler-LinhasArquivo $script:Arquivos['auditoria']
    foreach ($linha in $linhasAuditoria) {
        $partes = ([string]$linha).Split('|')
        if ($partes.Count -ne 9) {
            $problemas += 'Linha da trilha de auditoria em formato invalido.'
            continue
        }
        $prefixo = ($partes[0..7] -join '|')
        if ((Get-Sha256 $prefixo) -ne $partes[8]) {
            $problemas += ('Trilha de auditoria alterada no registro {0}.' -f $partes[0])
        }
        if ([int]$partes[0] -ne $seqEsperada) {
            $problemas += ('Sequencia da auditoria quebrada no registro {0}.' -f $partes[0])
        }
        if ($partes[7] -ne $hashAnterior) {
            $problemas += ('Encadeamento da auditoria quebrado no registro {0}.' -f $partes[0])
        }
        $hashAnterior = $partes[8]
        $seqEsperada = [int]$partes[0] + 1
    }

    foreach ($colecao in @('usuarios', 'produtos', 'clientes', 'vendas', 'recebimentos')) {
        $linhas = Ler-LinhasArquivo $script:Arquivos[$colecao]
        $invalidos = 0
        foreach ($linha in $linhas) {
            try { $null = ([string]$linha | ConvertFrom-Json) } catch { $invalidos++ }
        }
        $status = 'integro'
        if ($invalidos -gt 0) {
            $status = 'alterado'
            $problemas += ('A colecao {0} tem {1} registro(s) invalido(s).' -f $colecao, $invalidos)
        }
        $resumo += [pscustomobject]@{
            colecao   = $colecao
            registros = $linhas.Count
            status    = $status
        }
    }

    return [pscustomobject]@{
        ok           = ($problemas.Count -eq 0)
        problemas    = @($problemas)
        colecoes     = @($resumo)
        verificadoEm = (Get-Agora)
    }
}
