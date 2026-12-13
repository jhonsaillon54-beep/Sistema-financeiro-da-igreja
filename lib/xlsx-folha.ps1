# ============================================================================
#  VendaPro - montagem do XML de cada aba da planilha
# ============================================================================

function New-XlsxFolhaXml {
    param($Folha)

    $colunas = @()
    foreach ($coluna in $Folha.Colunas) { $colunas += ,$coluna }
    $linhas = @()
    if ($Folha.Linhas -is [System.Collections.IDictionary]) {
        $linhas = @($Folha.Linhas)
    } else {
        foreach ($linha in $Folha.Linhas) { $linhas += ,$linha }
    }
    $quantidadeColunas = $colunas.Count
    $letraFinal = Get-XlsxColuna $quantidadeColunas
    $ultimaLinha = [math]::Max(1, $linhas.Count + 1)

    $xml = New-Object System.Text.StringBuilder
    [void]$xml.Append('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>')
    [void]$xml.Append('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">')
    [void]$xml.Append('<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>')
    [void]$xml.Append('<sheetFormatPr defaultRowHeight="16"/>')
    [void]$xml.Append('<cols>')
    for ($i = 0; $i -lt $quantidadeColunas; $i++) {
        $largura = 16
        if ($null -ne $colunas[$i].Largura) { $largura = [int]$colunas[$i].Largura }
        if ($largura -lt 8) { $largura = 8 }
        if ($largura -gt 70) { $largura = 70 }
        [void]$xml.Append("<col min=`"$($i + 1)`" max=`"$($i + 1)`" width=`"$largura`" customWidth=`"1`"/>")
    }
    [void]$xml.Append('</cols>')
    [void]$xml.Append('<sheetData>')

    [void]$xml.Append('<row r="1" ht="24" customHeight="1">')
    for ($i = 0; $i -lt $quantidadeColunas; $i++) {
        $referencia = (Get-XlsxColuna ($i + 1)) + '1'
        $titulo = Get-XlsxTexto ([string]$colunas[$i].Titulo)
        [void]$xml.Append("<c r=`"$referencia`" s=`"1`" t=`"inlineStr`"><is><t>$titulo</t></is></c>")
    }
    [void]$xml.Append('</row>')

    $numeroLinha = 2
    foreach ($linha in $linhas) {
        $valores = @()
        foreach ($valorCelula in $linha) { $valores += ,$valorCelula }
        [void]$xml.Append("<row r=`"$numeroLinha`">")
        for ($i = 0; $i -lt $quantidadeColunas; $i++) {
            $valor = $null
            if ($i -lt $valores.Count) { $valor = $valores[$i] }
            $tipo = 'texto'
            if ($null -ne $colunas[$i].Tipo) { $tipo = [string]$colunas[$i].Tipo }
            $referencia = (Get-XlsxColuna ($i + 1)) + $numeroLinha
            [void]$xml.Append((New-XlsxCelula -Referencia $referencia -Valor $valor -Tipo $tipo))
        }
        [void]$xml.Append('</row>')
        $numeroLinha++
    }

    [void]$xml.Append('</sheetData>')

    if ($Folha.Filtro -ne $false -and $linhas.Count -ge 1) {
        [void]$xml.Append("<autoFilter ref=`"A1:$letraFinal$ultimaLinha`"/>")
    }

    [void]$xml.Append('</worksheet>')
    return $xml.ToString()
}
