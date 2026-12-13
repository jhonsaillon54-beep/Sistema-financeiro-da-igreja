# ============================================================================
#  VendaPro - utilitarios do gerador de planilhas .xlsx
# ============================================================================

Add-Type -AssemblyName System.IO.Compression | Out-Null
Add-Type -AssemblyName System.IO.Compression.FileSystem | Out-Null

$script:Utf8Xlsx = New-Object System.Text.UTF8Encoding($false)

function Get-XlsxColuna {
    param([int]$Indice)
    $letras = ''
    while ($Indice -gt 0) {
        $resto = ($Indice - 1) % 26
        $letras = [string][char](65 + $resto) + $letras
        $Indice = [int][math]::Floor(($Indice - 1) / 26)
    }
    if ([string]::IsNullOrEmpty($letras)) { $letras = 'A' }
    return $letras
}

function Get-XlsxTexto {
    param([string]$Texto)
    if ($null -eq $Texto) { return '' }
    $sb = New-Object System.Text.StringBuilder
    foreach ($caractere in $Texto.ToCharArray()) {
        $codigo = [int]$caractere
        if ($codigo -lt 32 -and $codigo -ne 9 -and $codigo -ne 10 -and $codigo -ne 13) { continue }
        switch ($caractere) {
            '&'  { [void]$sb.Append('&amp;') }
            '<'  { [void]$sb.Append('&lt;') }
            '>'  { [void]$sb.Append('&gt;') }
            '"'  { [void]$sb.Append('&quot;') }
            "'"  { [void]$sb.Append('&apos;') }
            default { [void]$sb.Append($caractere) }
        }
    }
    return $sb.ToString()
}

function New-XlsxCelula {
    param(
        [string]$Referencia,
        $Valor,
        [string]$Tipo = 'texto'
    )

    if ($null -eq $Valor) { return "<c r=`"$Referencia`" s=`"3`"/>" }
    $texto = [string]$Valor
    if ($texto.Length -eq 0) { return "<c r=`"$Referencia`" s=`"3`"/>" }

    if ($Tipo -eq 'moeda' -or $Tipo -eq 'numero') {
        $numero = 0.0
        $cultura = [System.Globalization.CultureInfo]::InvariantCulture
        if ([double]::TryParse($texto, [System.Globalization.NumberStyles]::Any, $cultura, [ref]$numero)) {
            $formatado = $numero.ToString('0.##########', $cultura)
            $estilo = if ($Tipo -eq 'moeda') { '2' } else { '4' }
            return "<c r=`"$Referencia`" s=`"$estilo`"><v>$formatado</v></c>"
        }
    }

    $seguro = Get-XlsxTexto $texto
    return "<c r=`"$Referencia`" s=`"3`" t=`"inlineStr`"><is><t xml:space=`"preserve`">$seguro</t></is></c>"
}
