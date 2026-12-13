#requires -version 5.1
<#
    IB Shalom Internacional - Controle de Vendas
    Servidor local em PowerShell, sem dependencias externas.
    Uso: powershell -ExecutionPolicy Bypass -File servidor.ps1
#>
[CmdletBinding()]
param(
    [int]$Porta = 8787,
    [switch]$AbrirNavegador,
    [switch]$Publico
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }

$script:Raiz        = if ($PSScriptRoot) { $PSScriptRoot } else { (Get-Location).Path }
$script:DirApp      = Join-Path $script:Raiz 'app'
$script:DirDados    = Join-Path $script:Raiz 'dados'
$script:DirPlanilha = Join-Path $script:DirDados 'planilha'
$script:DirBackups  = Join-Path $script:DirPlanilha 'backups'
$script:Utf8        = New-Object System.Text.UTF8Encoding($false)

$script:Arquivos = @{
    usuarios     = Join-Path $script:DirDados 'usuarios.jsonl'
    produtos     = Join-Path $script:DirDados 'produtos.jsonl'
    clientes     = Join-Path $script:DirDados 'clientes.jsonl'
    vendas       = Join-Path $script:DirDados 'vendas.jsonl'
    recebimentos = Join-Path $script:DirDados 'recebimentos.jsonl'
    pedidos      = Join-Path $script:DirDados 'pedidos.jsonl'
    auditoria    = Join-Path $script:DirDados 'auditoria.log'
}

$script:ArquivoSessoes = Join-Path $script:DirDados 'sessoes.json'

$script:Sessoes              = @{}
$script:Tentativas           = @{}
$script:AuditoriaSeq         = 0
$script:AuditoriaUltimoHash  = ('0' * 64)
$script:PlanilhaAtualizadaEm = $null

. (Join-Path $script:Raiz 'lib\xlsx-util.ps1')
. (Join-Path $script:Raiz 'lib\xlsx-folha.ps1')
. (Join-Path $script:Raiz 'lib\xlsx-arquivo.ps1')
. (Join-Path $script:Raiz 'lib\base.ps1')
. (Join-Path $script:Raiz 'lib\auth.ps1')
. (Join-Path $script:Raiz 'lib\negocio.ps1')
. (Join-Path $script:Raiz 'lib\negocio-planilha.ps1')
. (Join-Path $script:Raiz 'lib\api-auth.ps1')
. (Join-Path $script:Raiz 'lib\api-dados.ps1')
. (Join-Path $script:Raiz 'lib\http.ps1')

function Initialize-Sistema {
    foreach ($pasta in @($script:DirDados, $script:DirPlanilha, $script:DirBackups)) {
        if (-not (Test-Path -LiteralPath $pasta)) {
            New-Item -ItemType Directory -Path $pasta -Force | Out-Null
        }
    }

    foreach ($chave in @('usuarios', 'produtos', 'clientes', 'vendas', 'recebimentos', 'pedidos', 'auditoria')) {
        $arquivo = $script:Arquivos[$chave]
        if (-not (Test-Path -LiteralPath $arquivo)) {
            [System.IO.File]::WriteAllText($arquivo, '', $script:Utf8)
        }
    }

    $leiaMe = Join-Path $script:DirPlanilha 'LEIA-ME.txt'
    if (-not (Test-Path -LiteralPath $leiaMe)) {
        $texto = @'
IB Shalom Internacional - pasta da planilha Excel

- Controle_de_Vendas.xlsx  -> planilha principal, atualizada automaticamente a
  cada produto, cliente ou venda registrada no sistema.
- backups\                 -> copia diaria da planilha, guardada para consulta.

Importante:
- Abra o sistema sempre pelo iniciar.bat, no endereco http://localhost:8787.
  Nao abra o arquivo app\index.html direto, pois o login e o cadastro precisam
  do servidor local rodando.
- Os produtos, clientes e vendas podem ser editados ou excluídos pela tela do
  sistema. Toda edição ou exclusão tambem fica registrada na trilha de
  auditoria (dados\auditoria.log), encadeada por hash SHA-256.
- A tela "Planilha" do sistema confere se os arquivos de dados estao legiveis e
  se a trilha de auditoria esta encadeada corretamente.
- Para atualizar a planilha enquanto ela estiver aberta no Excel, feche o
  arquivo e use o botao "Atualizar planilha" na tela "Planilha".
'@
        [System.IO.File]::WriteAllText($leiaMe, $texto, $script:Utf8)
    }

    Initialize-Auditoria
    Load-Sessoes
    Update-Planilha | Out-Null
}

function Handle-Requisicao {
    param($Contexto)

    $inicio = Get-Date
    $caminho = $Contexto.Request.Url.AbsolutePath

    try {
        if ($caminho -eq '/favicon.ico') {
            $Contexto.Response.StatusCode = 204
            $Contexto.Response.Close()
            return
        }

        if ($caminho -like '/api/*') {
            Handle-Api $Contexto
        } else {
            Send-Estatico $Contexto
        }
    } catch {
        Send-ErroDeException $Contexto $_
    } finally {
        $duracao = [int]((Get-Date) - $inicio).TotalMilliseconds
        $cor = 'DarkGray'
        if ($Contexto.Response.StatusCode -ge 400) { $cor = 'DarkYellow' }
        Escrever-Log ('{0} {1} -> {2} ({3} ms)' -f $Contexto.Request.HttpMethod, $Contexto.Request.Url.PathAndQuery, $Contexto.Response.StatusCode, $duracao) $cor
    }
}

# ---------------------------------------------------------------------------
#  Inicializacao
# ---------------------------------------------------------------------------

Initialize-Sistema

$prefixo = "http://localhost:$Porta/"
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($prefixo)
if ($Publico) {
    $listener.Prefixes.Add("http://+:$Porta/")
}

try {
    $listener.Start()
} catch {
    Write-Host ''
    Write-Host 'Nao foi possivel iniciar o servidor.' -ForegroundColor Red
    if ($Publico) {
        Write-Host 'Para acesso na rede local, execute o PowerShell como Administrador uma vez e rode:' -ForegroundColor Yellow
        Write-Host ("  netsh http add urlacl url=http://+:$Porta/ user=Todos") -ForegroundColor Yellow
        Write-Host 'Depois inicie novamente com: .\servidor.ps1 -Publico' -ForegroundColor Yellow
    } else {
        Write-Host ("A porta {0} pode estar em uso. Feche o outro programa ou inicie com outra porta:" -f $Porta) -ForegroundColor Yellow
        Write-Host ("  powershell -ExecutionPolicy Bypass -File servidor.ps1 -Porta 8788" ) -ForegroundColor Yellow
    }
    Write-Host ''
    exit 1
}

Write-Host ''
Write-Host '==============================================================' -ForegroundColor Green
Write-Host '   IB Shalom Internacional  ::  Controle de Vendas' -ForegroundColor White
Write-Host '--------------------------------------------------------------' -ForegroundColor DarkGray
Write-Host ("   Endereco local .... {0}" -f $prefixo) -ForegroundColor Cyan
if ($Publico) {
    try {
        $ipLan = Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.*' } | Select-Object -First 1 -ExpandProperty IPAddress
        if ($ipLan) { Write-Host ("   Rede local ........ http://{0}:{1}/" -f $ipLan, $Porta) -ForegroundColor Green }
    } catch { }
}
Write-Host ("   Dados ............. {0}" -f $script:DirDados) -ForegroundColor DarkGray
Write-Host ("   Planilha .......... {0}" -f (Join-Path $script:DirPlanilha 'Controle_de_Vendas.xlsx')) -ForegroundColor DarkGray
Write-Host '   Encerrar .......... Ctrl + C' -ForegroundColor DarkGray
Write-Host '==============================================================' -ForegroundColor Green
Write-Host ''

if ($AbrirNavegador) {
    try {
        $chrome = @(
            (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
            (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe'),
            (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe')
        ) | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1

        if ($chrome) {
            Start-Process -FilePath $chrome -ArgumentList @('--new-window', $prefixo)
        } else {
            Start-Process $prefixo
        }
    } catch { }
}

try {
    while ($listener.IsListening) {
        $contexto = $null
        try {
            $contexto = $listener.GetContext()
        } catch {
            break
        }
        if ($null -ne $contexto) {
            Handle-Requisicao $contexto
        }
    }
} finally {
    try { $listener.Stop(); $listener.Close() } catch { }
    Write-Host ''
    Escrever-Log 'Servidor encerrado. Os dados continuam salvos na pasta "dados".' 'Yellow'
}
