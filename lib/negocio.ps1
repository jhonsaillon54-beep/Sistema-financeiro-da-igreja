# ============================================================================
#  VendaPro - dashboard e geracao da planilha Excel
# ============================================================================

function Format-MoedaTexto {
    param([double]$Valor)
    $pt = [System.Globalization.CultureInfo]::GetCultureInfo('pt-BR')
    return 'R$ ' + $Valor.ToString('N2', $pt)
}

function Get-DataBr {
    param([string]$Data)
    $convertida = [DateTime]::MinValue
    if ([DateTime]::TryParseExact($Data, 'yyyy-MM-dd', [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::None, [ref]$convertida)) {
        return $convertida.ToString('dd/MM/yyyy')
    }
    return $Data
}

function Get-DataHoraBr {
    param([string]$DataIso)
    $convertida = [DateTime]::MinValue
    if ([DateTime]::TryParseExact($DataIso, 'yyyy-MM-ddTHH:mm:ss', [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::None, [ref]$convertida)) {
        return $convertida.ToString('dd/MM/yyyy HH:mm')
    }
    return $DataIso
}

function Format-TelefoneBr {
    param([string]$Telefone)
    $digitos = ($Telefone -replace '\D', '')
    if ($digitos.Length -eq 11) {
        return ('({0}) {1}-{2}' -f $digitos.Substring(0, 2), $digitos.Substring(2, 5), $digitos.Substring(7))
    }
    if ($digitos.Length -eq 10) {
        return ('({0}) {1}-{2}' -f $digitos.Substring(0, 2), $digitos.Substring(2, 4), $digitos.Substring(6))
    }
    return $Telefone
}

function Get-ResumoItens {
    param($Itens)
    $partes = @()
    foreach ($item in $Itens) {
        $partes += ('{0}x {1}' -f $item.quantidade, $item.produtoNome)
    }
    return ($partes -join '; ')
}

function Convert-DataIso {
    param([string]$Texto)
    $convertida = [DateTime]::MinValue
    if ([DateTime]::TryParseExact($Texto, 'yyyy-MM-dd', [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::None, [ref]$convertida)) {
        return $convertida
    }
    return $null
}

function Get-QuantidadeVendidaProduto {
    param([string]$ProdutoId, [string]$IgnorarVendaId = '')
    $quantidade = 0
    foreach ($venda in @(Ler-Registros 'vendas')) {
        if ($IgnorarVendaId -and ([string]$venda.id -eq $IgnorarVendaId)) { continue }
        foreach ($item in $venda.itens) {
            if ([string]$item.produtoId -eq $ProdutoId) {
                $quantidade += [int]$item.quantidade
            }
        }
    }
    return $quantidade
}

function Get-EstoquePorSaborMap {
    param($Produto)
    $map = @{}
    if ($null -eq $Produto) { return $map }
    $raw = $Produto.estoquePorSabor
    if ($null -eq $raw) { return $map }
    # PSObject properties
    try {
        foreach ($p in $raw.PSObject.Properties) {
            $nome = [string]$p.Name
            if ([string]::IsNullOrWhiteSpace($nome)) { continue }
            $val = 0
            try { $val = [int]$p.Value } catch { $val = 0 }
            $map[$nome] = $val
        }
    } catch { }
    # IDictionary fallback
    if ($map.Count -eq 0) {
        try {
            if ($raw -is [System.Collections.IDictionary]) {
                foreach ($k in $raw.Keys) { $map[[string]$k] = [int]$raw[$k] }
            }
        } catch { }
    }
    return $map
}

function Get-QuantidadeVendidaProdutoSabor {
    param([string]$ProdutoId, [string]$Sabor, [string]$IgnorarVendaId = '')
    $quantidade = 0
    foreach ($venda in @(Ler-Registros 'vendas')) {
        if ($IgnorarVendaId -and ([string]$venda.id -eq $IgnorarVendaId)) { continue }
        foreach ($item in $venda.itens) {
            if ([string]$item.produtoId -ne $ProdutoId) { continue }
            if ([string]$item.sabor -eq [string]$Sabor) {
                $quantidade += [int]$item.quantidade
            }
        }
    }
    return $quantidade
}

function Get-QuantidadeVendidaProdutoSabor {
    param([string]$ProdutoId, [string]$Sabor, [string]$IgnorarVendaId = '')
    $quantidade = 0
    foreach ($venda in @(Ler-Registros 'vendas')) {
        if ($IgnorarVendaId -and ([string]$venda.id -eq $IgnorarVendaId)) { continue }
        foreach ($item in $venda.itens) {
            if ([string]$item.produtoId -ne $ProdutoId) { continue }
            if (([string]$item.sabor) -eq $Sabor) {
                $quantidade += [int]$item.quantidade
            }
        }
    }
    return $quantidade
}

function Get-EstoqueSaborProduto {
    param($Produto, [string]$Sabor)
    if ($null -eq $Produto -or [string]::IsNullOrWhiteSpace($Sabor)) { return $null }
    $map = $Produto.estoquePorSabor
    if ($null -eq $map) { return $null }
    # se existe mapa, o sabor deve estar nele
    if ($map -is [System.Collections.IDictionary]) {
        if ($map.Contains($Sabor)) { return [int]$map[$Sabor] }
        return $null
    }
    try {
        $prop = $map.PSObject.Properties[$Sabor]
        if ($null -ne $prop) { return [int]$prop.Value }
    } catch { }
    # mapa existe mas sabor nao encontrado - se produto tem controle por sabor, trata como 0
    $tem = $false
    try { $tem = @($map.PSObject.Properties).Count -gt 0 } catch { $tem = $false }
    if ($tem) { return 0 }
    return $null
}

function Get-QuantidadeVendidaAcompanhamento {
    param([string]$ProdutoId, [string]$Tipo, [string]$IgnorarVendaId = '')
    $quantidade = 0
    foreach ($venda in @(Ler-Registros 'vendas')) {
        if ($IgnorarVendaId -and ([string]$venda.id -eq $IgnorarVendaId)) { continue }
        foreach ($item in $venda.itens) {
            if ([string]$item.produtoId -ne $ProdutoId) { continue }
            $q = [int]$item.quantidade
            if ($Tipo -eq 'suco') {
                $isSuco = ($item.comSuco -eq $true -or [string]$item.comSuco -eq 'true' -or [string]$item.comSuco -eq '1' -or ([string]$item.acompanhamento) -eq 'suco')
                if ($isSuco) { $quantidade += $q }
            } elseif ($Tipo -eq 'refrigerante') {
                $isRefri = ($item.comRefrigerante -eq $true -or [string]$item.comRefrigerante -eq 'true' -or [string]$item.comRefrigerante -eq '1' -or ([string]$item.acompanhamento) -eq 'refrigerante')
                if ($isRefri) { $quantidade += $q }
            }
        }
    }
    return $quantidade
}

function Test-EstoqueVenda {
    param($Itens, $Produtos, [string]$IgnorarVendaId = '')
    $solicitado = @{}
    $solicitadoSabor = @{} # chave: produtoId||sabor
    $solicitadoSuco = @{}
    $solicitadoRefri = @{}
    foreach ($item in $Itens) {
        $produtoId = [string]$item.produtoId
        $q = [int]$item.quantidade
        if (-not $solicitado.ContainsKey($produtoId)) { $solicitado[$produtoId] = 0 }
        $solicitado[$produtoId] = $solicitado[$produtoId] + $q

        $sabor = [string]$item.sabor
        if (-not [string]::IsNullOrWhiteSpace($sabor)) {
            $ch = "$produtoId||$sabor"
            if (-not $solicitadoSabor.ContainsKey($ch)) { $solicitadoSabor[$ch] = @{ produtoId = $produtoId; sabor = $sabor; qtd = 0 } }
            $solicitadoSabor[$ch].qtd = [int]$solicitadoSabor[$ch].qtd + $q
        }

        $isSuco = ($item.comSuco -eq $true -or [string]$item.comSuco -eq 'true' -or [string]$item.comSuco -eq '1' -or ([string]$item.acompanhamento) -eq 'suco')
        $isRefri = ($item.comRefrigerante -eq $true -or [string]$item.comRefrigerante -eq 'true' -or [string]$item.comRefrigerante -eq '1' -or ([string]$item.acompanhamento) -eq 'refrigerante')
        if ($isSuco) {
            if (-not $solicitadoSuco.ContainsKey($produtoId)) { $solicitadoSuco[$produtoId] = 0 }
            $solicitadoSuco[$produtoId] = $solicitadoSuco[$produtoId] + $q
        }
        if ($isRefri) {
            if (-not $solicitadoRefri.ContainsKey($produtoId)) { $solicitadoRefri[$produtoId] = 0 }
            $solicitadoRefri[$produtoId] = $solicitadoRefri[$produtoId] + $q
        }
    }
    foreach ($produtoId in $solicitado.Keys) {
        $produto = $null
        foreach ($registro in $Produtos) {
            if ([string]$registro.id -eq $produtoId) { $produto = $registro; break }
        }
        if ($null -eq $produto) { continue }

        $temMapaSabor = $false
        try { $temMapaSabor = ($null -ne $produto.estoquePorSabor -and @($produto.estoquePorSabor.PSObject.Properties).Count -gt 0) } catch { $temMapaSabor = $false }

        if ($temMapaSabor) {
            # exige sabor quando ha controle por sabor
            foreach ($item in $Itens) {
                if ([string]$item.produtoId -eq $produtoId -and [string]::IsNullOrWhiteSpace([string]$item.sabor)) {
                    throw ('VALIDACAO:Selecione o sabor do produto "{0}" para controlar o estoque por sabor.' -f [string]$produto.nome)
                }
            }
            # valida por sabor (estoque individual)
            foreach ($ch in @($solicitadoSabor.Keys)) {
                $entry = $solicitadoSabor[$ch]
                if ([string]$entry.produtoId -ne $produtoId) { continue }
                $sabor = [string]$entry.sabor
                $estoqueSabor = Get-EstoqueSaborProduto -Produto $produto -Sabor $sabor
                if ($null -eq $estoqueSabor) { $estoqueSabor = 0 }
                $vendidaSabor = Get-QuantidadeVendidaProdutoSabor -ProdutoId $produtoId -Sabor $sabor -IgnorarVendaId $IgnorarVendaId
                $dispSabor = [int]$estoqueSabor - $vendidaSabor
                if ([int]$entry.qtd -gt $dispSabor) {
                    $mostrar = $dispSabor; if ($mostrar -lt 0) { $mostrar = 0 }
                    throw ('VALIDACAO:Estoque insuficiente para "{0}" (sabor {1}). Disponivel: {2} unidade(s).' -f [string]$produto.nome, $sabor, $mostrar)
                }
            }
            # tambem valida total como garantia
            $vendida = Get-QuantidadeVendidaProduto -ProdutoId $produtoId -IgnorarVendaId $IgnorarVendaId
            $disponivel = [int]$produto.estoque - $vendida
            if ($solicitado[$produtoId] -gt $disponivel) {
                $mostrar = $disponivel; if ($mostrar -lt 0) { $mostrar = 0 }
                throw ('VALIDACAO:Estoque insuficiente para "{0}". Disponivel: {1} unidade(s).' -f [string]$produto.nome, $mostrar)
            }
        } else {
            $vendida = Get-QuantidadeVendidaProduto -ProdutoId $produtoId -IgnorarVendaId $IgnorarVendaId
            $disponivel = [int]$produto.estoque - $vendida
            if ($solicitado[$produtoId] -gt $disponivel) {
                $mostrar = $disponivel
                if ($mostrar -lt 0) { $mostrar = 0 }
                throw ('VALIDACAO:Estoque insuficiente para "{0}". Disponivel: {1} unidade(s).' -f [string]$produto.nome, $mostrar)
            }
        }

        if ($solicitadoSuco.ContainsKey($produtoId) -and $null -ne $produto.estoqueSuco -and ([string]$produto.estoqueSuco).Trim() -ne '') {
            $vendidaSuco = Get-QuantidadeVendidaAcompanhamento -ProdutoId $produtoId -Tipo 'suco' -IgnorarVendaId $IgnorarVendaId
            $dispSuco = [int]$produto.estoqueSuco - $vendidaSuco
            if ($solicitadoSuco[$produtoId] -gt $dispSuco) {
                $mostrar = $dispSuco; if ($mostrar -lt 0) { $mostrar = 0 }
                throw ('VALIDACAO:Estoque de suco insuficiente para "{0}". Disponivel: {1} unidade(s).' -f [string]$produto.nome, $mostrar)
            }
        }
        if ($solicitadoRefri.ContainsKey($produtoId) -and $null -ne $produto.estoqueRefrigerante -and ([string]$produto.estoqueRefrigerante).Trim() -ne '') {
            $vendidaRefri = Get-QuantidadeVendidaAcompanhamento -ProdutoId $produtoId -Tipo 'refrigerante' -IgnorarVendaId $IgnorarVendaId
            $dispRefri = [int]$produto.estoqueRefrigerante - $vendidaRefri
            if ($solicitadoRefri[$produtoId] -gt $dispRefri) {
                $mostrar = $dispRefri; if ($mostrar -lt 0) { $mostrar = 0 }
                throw ('VALIDACAO:Estoque de refrigerante insuficiente para "{0}". Disponivel: {1} unidade(s).' -f [string]$produto.nome, $mostrar)
            }
        }
    }
}

function Get-MapaRecebimentos {
    $mapa = @{}
    foreach ($recebimento in @(Ler-Registros 'recebimentos')) {
        $mapa[[string]$recebimento.vendaId] = $recebimento
    }
    return $mapa
}

function Get-VendasComSituacao {
    $mapa = Get-MapaRecebimentos
    $vendas = @(Ler-Registros 'vendas')

    foreach ($venda in $vendas) {
        $chave = [string]$venda.id
        $recebimento = $null
        if ($mapa.ContainsKey($chave)) { $recebimento = $mapa[$chave] }

        $situacao = 'pago'
        if ([string]$venda.statusPagamento -eq 'pendente') { $situacao = 'a_receber' }
        elseif ([string]$venda.pagamento -eq 'A combinar') { $situacao = 'a_receber' }

        $forma = [string]$venda.pagamento
        $recebidoEm = ''
        if ($null -ne $recebimento) {
            $situacao = 'recebido'
            $forma = [string]$recebimento.formaPagamento
            $recebidoEm = [string]$recebimento.recebidoEm
        }

        $venda | Add-Member -NotePropertyName situacao -NotePropertyValue $situacao -Force
        $venda | Add-Member -NotePropertyName formaPagamento -NotePropertyValue $forma -Force
        $venda | Add-Member -NotePropertyName recebidoEm -NotePropertyValue $recebidoEm -Force
        $venda | Add-Member -NotePropertyName vencimento -NotePropertyValue ([string]$venda.vencimento) -Force
    }

    return $vendas
}

function Get-SituacaoContaTexto {
    param([string]$Situacao)
    switch ($Situacao) {
        'vencida' { return 'Vencida' }
        'vence_hoje' { return 'Vence hoje' }
        'a_vencer' { return 'A vencer' }
        default { return $Situacao }
    }
}

function Get-Dashboard {
    $vendas = @(Get-VendasComSituacao)
    $clientes = @(Ler-Registros 'clientes')
    $produtos = @(Ler-Registros 'produtos')

    $hojeData = [DateTime]::Today
    $inicioSemana = $hojeData.AddDays(-(([int]$hojeData.DayOfWeek + 6) % 7))
    $fimSemana = $inicioSemana.AddDays(7)
    $inicioMes = $hojeData.AddDays(1 - $hojeData.Day)
    $fimMes = $inicioMes.AddMonths(1)
    $inicioAno = $hojeData.AddDays(1 - $hojeData.DayOfYear)
    $fimAno = $inicioAno.AddYears(1)
    $fimHoje = $hojeData.AddDays(1)

    $periodos = [pscustomobject]@{
        hoje   = [pscustomobject]@{ vendas = 0; itens = 0; total = 0.0 }
        semana = [pscustomobject]@{ vendas = 0; itens = 0; total = 0.0 }
        mes    = [pscustomobject]@{ vendas = 0; itens = 0; total = 0.0 }
        ano    = [pscustomobject]@{ vendas = 0; itens = 0; total = 0.0 }
    }

    $faturamento = 0.0
    $recebidoTotal = 0.0
    $itensVendidos = 0
    $vendasPagas = 0
    $agregados = @{}
    $eventos = @{}
    $formas = @{}
    $contasReceber = @()
    $aReceberTotal = 0.0
    $aReceberQuantidade = 0
    $aReceberVencidas = 0
    $aReceberVencendoHoje = 0

    $dias = @()
    $valoresPorDia = @{}
    for ($i = 6; $i -ge 0; $i--) {
        $dia = [DateTime]::Today.AddDays(-$i).ToString('yyyy-MM-dd')
        $dias += $dia
        $valoresPorDia[$dia] = 0.0
    }

    foreach ($venda in $vendas) {
        $total = [double]$venda.total
        $situacao = [string]$venda.situacao
        $estaPaga = ($situacao -eq 'pago' -or $situacao -eq 'recebido')
        $dataVenda = Convert-DataIso ([string]$venda.data)

        $qtdItensVenda = 0
        foreach ($item in $venda.itens) {
            $qtdItensVenda += [int]$item.quantidade
        }

        if ($estaPaga) {
            # Somente vendas pagas/recebidas entram no faturamento.
            $faturamento += $total
            $recebidoTotal += $total
            $vendasPagas += 1
            $itensVendidos += $qtdItensVenda

            $nomeEvento = [string]$venda.evento
            if ([string]::IsNullOrWhiteSpace($nomeEvento)) { $nomeEvento = '(Sem evento)' }
            if (-not $eventos.ContainsKey($nomeEvento)) {
                $eventos[$nomeEvento] = @{ nome = $nomeEvento; vendas = 0; itens = 0; total = 0.0 }
            }
            $eventos[$nomeEvento].vendas += 1
            $eventos[$nomeEvento].itens += $qtdItensVenda
            $eventos[$nomeEvento].total += $total

            foreach ($item in $venda.itens) {
                $quantidade = [int]$item.quantidade
                $produtoId = [string]$item.produtoId
                if (-not $agregados.ContainsKey($produtoId)) {
                    $agregados[$produtoId] = @{ nome = [string]$item.produtoNome; quantidade = 0; total = 0.0 }
                }
                $agregados[$produtoId].quantidade += $quantidade
                $agregados[$produtoId].total += [double]$item.subtotal
            }

            if ($null -ne $dataVenda) {
                if ($dataVenda -ge $hojeData -and $dataVenda -lt $fimHoje) {
                    $periodos.hoje.vendas += 1
                    $periodos.hoje.itens += $qtdItensVenda
                    $periodos.hoje.total += $total
                }
                if ($dataVenda -ge $inicioSemana -and $dataVenda -lt $fimSemana) {
                    $periodos.semana.vendas += 1
                    $periodos.semana.itens += $qtdItensVenda
                    $periodos.semana.total += $total
                }
                if ($dataVenda -ge $inicioMes -and $dataVenda -lt $fimMes) {
                    $periodos.mes.vendas += 1
                    $periodos.mes.itens += $qtdItensVenda
                    $periodos.mes.total += $total
                }
                if ($dataVenda -ge $inicioAno -and $dataVenda -lt $fimAno) {
                    $periodos.ano.vendas += 1
                    $periodos.ano.itens += $qtdItensVenda
                    $periodos.ano.total += $total
                }

                $diaVenda = $dataVenda.ToString('yyyy-MM-dd')
                if ($valoresPorDia.ContainsKey($diaVenda)) {
                    $valoresPorDia[$diaVenda] = $valoresPorDia[$diaVenda] + $total
                }
            }

            $nomeForma = [string]$venda.formaPagamento
            if ([string]::IsNullOrWhiteSpace($nomeForma)) { $nomeForma = 'Outro' }
            if (-not $formas.ContainsKey($nomeForma)) {
                $formas[$nomeForma] = @{ nome = $nomeForma; vendas = 0; total = 0.0 }
            }
            $formas[$nomeForma].vendas += 1
            $formas[$nomeForma].total += $total
        } else {
            # Vendas a receber aparecem apenas no cartao "A receber".
            $aReceberTotal += $total
            $aReceberQuantidade += 1

            $vencimentoData = Convert-DataIso ([string]$venda.vencimento)
            if ($null -eq $vencimentoData) { $vencimentoData = $dataVenda }
            $diasRestantes = 9999
            if ($null -ne $vencimentoData) { $diasRestantes = [int]($vencimentoData - $hojeData).Days }

            $situacaoConta = 'a_vencer'
            if ($diasRestantes -lt 0) {
                $situacaoConta = 'vencida'
                $aReceberVencidas += 1
            } elseif ($diasRestantes -eq 0) {
                $situacaoConta = 'vence_hoje'
                $aReceberVencendoHoje += 1
            }

            $contasReceber += , [pscustomobject]@{
                vendaId         = [string]$venda.id
                clienteNome     = [string]$venda.clienteNome
                clienteTelefone = [string]$venda.clienteTelefone
                evento          = [string]$venda.evento
                data            = [string]$venda.data
                total           = [math]::Round($total, 2)
                vencimento      = [string]$venda.vencimento
                diasRestantes   = $diasRestantes
                situacao        = $situacaoConta
                formaPagamento  = [string]$venda.pagamento
            }
        }
    }

    $porDia = @()
    foreach ($dia in $dias) {
        $porDia += [pscustomobject]@{
            data  = $dia
            total = [math]::Round([double]$valoresPorDia[$dia], 2)
        }
    }

    $topProdutos = @()
    $ordenados = $agregados.Values | Sort-Object { $_.total } -Descending | Select-Object -First 5
    foreach ($item in $ordenados) {
        $topProdutos += [pscustomobject]@{
            nome       = $item.nome
            quantidade = $item.quantidade
            total      = [math]::Round([double]$item.total, 2)
        }
    }

    $porEvento = @()
    foreach ($registroEvento in ($eventos.Values | Sort-Object { $_.total } -Descending)) {
        $porEvento += [pscustomobject]@{
            nome   = $registroEvento.nome
            vendas = $registroEvento.vendas
            itens  = $registroEvento.itens
            total  = [math]::Round([double]$registroEvento.total, 2)
        }
    }

    $porFormaPagamento = @()
    foreach ($registroForma in ($formas.Values | Sort-Object { $_.total } -Descending)) {
        $porFormaPagamento += [pscustomobject]@{
            nome   = $registroForma.nome
            vendas = $registroForma.vendas
            total  = [math]::Round([double]$registroForma.total, 2)
        }
    }

    $contasReceber = @($contasReceber | Sort-Object { [string]$_.vencimento }, { [string]$_.clienteNome })

    $ultimas = @($vendas | Sort-Object { [string]$_.criadoEm } -Descending | Select-Object -First 8)
    $ultimasVendas = @()
    foreach ($venda in $ultimas) {
        $ultimasVendas += [pscustomobject]@{
            id             = [string]$venda.id
            data           = [string]$venda.data
            evento         = [string]$venda.evento
            criadoEm       = [string]$venda.criadoEm
            clienteNome    = [string]$venda.clienteNome
            itensResumo    = (Get-ResumoItens $venda.itens)
            total          = [double]$venda.total
            pagamento      = [string]$venda.pagamento
            formaPagamento = [string]$venda.formaPagamento
            situacao       = [string]$venda.situacao
            vencimento     = [string]$venda.vencimento
            recebidoEm     = [string]$venda.recebidoEm
        }
    }

    $quantidadeVendas = $vendas.Count
    $ticketMedio = 0.0
    if ($vendasPagas -gt 0) { $ticketMedio = [math]::Round($faturamento / $vendasPagas, 2) }

    return [pscustomobject]@{
        faturamento       = [math]::Round($faturamento, 2)
        recebido          = [math]::Round($recebidoTotal, 2)
        vendas            = $quantidadeVendas
        vendasPagas       = $vendasPagas
        ticketMedio       = $ticketMedio
        itensVendidos     = $itensVendidos
        clientes          = $clientes.Count
        produtos          = $produtos.Count
        porDia            = @($porDia)
        topProdutos       = @($topProdutos)
        porEvento         = @($porEvento)
        porFormaPagamento = @($porFormaPagamento)
        periodos          = [pscustomobject]@{
            hoje   = [pscustomobject]@{ vendas = $periodos.hoje.vendas; itens = $periodos.hoje.itens; total = [math]::Round([double]$periodos.hoje.total, 2) }
            semana = [pscustomobject]@{ vendas = $periodos.semana.vendas; itens = $periodos.semana.itens; total = [math]::Round([double]$periodos.semana.total, 2) }
            mes    = [pscustomobject]@{ vendas = $periodos.mes.vendas; itens = $periodos.mes.itens; total = [math]::Round([double]$periodos.mes.total, 2) }
            ano    = [pscustomobject]@{ vendas = $periodos.ano.vendas; itens = $periodos.ano.itens; total = [math]::Round([double]$periodos.ano.total, 2) }
        }
        aReceber          = [pscustomobject]@{
            total        = [math]::Round($aReceberTotal, 2)
            quantidade   = $aReceberQuantidade
            vencidas     = $aReceberVencidas
            vencendoHoje = $aReceberVencendoHoje
        }
        contasReceber     = @($contasReceber)
        ultimasVendas     = @($ultimasVendas)
    }
}
