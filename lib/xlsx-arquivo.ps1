# ============================================================================
#  VendaPro - empacotamento do arquivo .xlsx (pastas Open XML em ZIP)
# ============================================================================

$script:XlsxEstilos = @'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;R$&quot;\ #,##0.00"/></numFmts>
<fonts count="3">
<font><sz val="11"/><color rgb="FF233029"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FF0F7A53"/><name val="Calibri"/><family val="2"/></font>
</fonts>
<fills count="3">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF0F7A53"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FFDCE6E0"/></left><right style="thin"><color rgb="FFDCE6E0"/></right><top style="thin"><color rgb="FFDCE6E0"/></top><bottom style="thin"><color rgb="FFDCE6E0"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>
'@

function Add-XlsxEntrada {
    param($Zip, [string]$Nome, [string]$Conteudo)
    $entrada = $Zip.CreateEntry($Nome, [System.IO.Compression.CompressionLevel]::Optimal)
    $fluxo = $entrada.Open()
    $bytes = $script:Utf8Xlsx.GetBytes($Conteudo)
    $fluxo.Write($bytes, 0, $bytes.Length)
    $fluxo.Dispose()
}

function New-XlsxArquivo {
    param($Folhas, [string]$Caminho)

    $lista = @()
    if ($Folhas -is [System.Collections.IDictionary]) {
        $lista = @($Folhas)
    } else {
        foreach ($folha in $Folhas) { $lista += ,$folha }
    }
    if ($lista.Count -eq 0) { throw 'Nenhuma folha informada para gerar a planilha.' }

    $pasta = [System.IO.Path]::GetDirectoryName($Caminho)
    if (-not (Test-Path -LiteralPath $pasta)) { New-Item -ItemType Directory -Path $pasta -Force | Out-Null }

    $nomes = New-Object System.Collections.Generic.List[string]
    $total = $lista.Count

    $pacote = New-Object System.Collections.Generic.List[object]

    $conteudoTipos = New-Object System.Text.StringBuilder
    [void]$conteudoTipos.Append('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>')
    [void]$conteudoTipos.Append('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">')
    [void]$conteudoTipos.Append('<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>')
    [void]$conteudoTipos.Append('<Default Extension="xml" ContentType="application/xml"/>')
    [void]$conteudoTipos.Append('<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>')
    for ($i = 1; $i -le $total; $i++) {
        [void]$conteudoTipos.Append("<Override PartName=`"/xl/worksheets/sheet$i.xml`" ContentType=`"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml`"/>")
    }
    [void]$conteudoTipos.Append('<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>')
    [void]$conteudoTipos.Append('</Types>')
    $pacote.Add(@{ Nome = '[Content_Types].xml'; Conteudo = $conteudoTipos.ToString() })

    $rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
            '</Relationships>'
    $pacote.Add(@{ Nome = '_rels/.rels'; Conteudo = $rels })

    $livro = New-Object System.Text.StringBuilder
    [void]$livro.Append('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>')
    [void]$livro.Append('<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>')

    $relsLivro = New-Object System.Text.StringBuilder
    [void]$relsLivro.Append('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>')
    [void]$relsLivro.Append('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">')

    for ($i = 0; $i -lt $total; $i++) {
        $folha = $lista[$i]
        $nome = [string]$folha.Nome
        $nome = ($nome -replace '[\[\]\:\*\?\/\\]', '').Trim()
        if ([string]::IsNullOrWhiteSpace($nome)) { $nome = 'Planilha' }
        if ($nome.Length -gt 31) { $nome = $nome.Substring(0, 31) }
        $base = $nome
        $contador = 2
        while ($nomes.Contains($nome)) {
            $sufixo = " ($contador)"
            $limite = 31 - $sufixo.Length
            if ($base.Length -gt $limite) { $nome = $base.Substring(0, $limite) + $sufixo } else { $nome = $base + $sufixo }
            $contador++
        }
        $nomes.Add($nome)

        $indice = $i + 1
        [void]$livro.Append("<sheet name=`"$(Get-XlsxTexto $nome)`" sheetId=`"$indice`" r:id=`"rId$indice`"/>")
        [void]$relsLivro.Append("<Relationship Id=`"rId$indice`" Type=`"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet`" Target=`"worksheets/sheet$indice.xml`"/>")
        $pacote.Add(@{ Nome = "xl/worksheets/sheet$indice.xml"; Conteudo = (New-XlsxFolhaXml -Folha $folha) })
    }

    [void]$livro.Append('</sheets></workbook>')
    [void]$relsLivro.Append("<Relationship Id=`"rId$($total + 1)`" Type=`"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles`" Target=`"styles.xml`"/>")
    [void]$relsLivro.Append('</Relationships>')

    $pacote.Insert(2, @{ Nome = 'xl/workbook.xml'; Conteudo = $livro.ToString() })
    $pacote.Insert(3, @{ Nome = 'xl/_rels/workbook.xml.rels'; Conteudo = $relsLivro.ToString() })
    $pacote.Insert(4, @{ Nome = 'xl/styles.xml'; Conteudo = $script:XlsxEstilos })

    $temporario = Join-Path $pasta ('.xlsx_' + [Guid]::NewGuid().ToString('N') + '.tmp')
    $zip = [System.IO.Compression.ZipFile]::Open($temporario, [System.IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($parte in $pacote) {
            Add-XlsxEntrada -Zip $zip -Nome $parte.Nome -Conteudo $parte.Conteudo
        }
    } finally {
        $zip.Dispose()
    }

    Move-Item -LiteralPath $temporario -Destination $Caminho -Force
}
