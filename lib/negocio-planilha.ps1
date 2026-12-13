# ============================================================================
#  VendaPro - geracao da planilha Excel com todos os registros
# ============================================================================

function New-PlanilhaArquivo {
    param([string]$Caminho)

    $usuarios = @(Ler-Registros 'usuarios')
        $produtos = @(Ler-Registros 'produtos')
        $clientes = @(Ler-Registros 'clientes')
        $vendas = @(Get-VendasComSituacao | Sort-Object { [string]$_.criadoEm })
        $painel = Get-Dashboard

        $folhas = New-Object System.Collections.ArrayList

        # ---- Resumo ----
        $linhasResumo = @()
        $linhasResumo += , @('Igreja', 'IB Shalom Internacional')
        $linhasResumo += , @('Gerado em', (Get-DataHoraBr (Get-Agora)))
        $linhasResumo += , @('Faturamento total', (Format-MoedaTexto $painel.faturamento))
        $linhasResumo += , @('Valor recebido', (Format-MoedaTexto $painel.recebido))
        $linhasResumo += , @('Total a receber', (Format-MoedaTexto $painel.aReceber.total))
        $linhasResumo += , @('Contas a receber', [string]$painel.aReceber.quantidade)
        $linhasResumo += , @('Contas vencidas', [string]$painel.aReceber.vencidas)
        $linhasResumo += , @('Faturamento de hoje', (Format-MoedaTexto $painel.periodos.hoje.total))
        $linhasResumo += , @('Faturamento da semana', (Format-MoedaTexto $painel.periodos.semana.total))
        $linhasResumo += , @('Faturamento do mes', (Format-MoedaTexto $painel.periodos.mes.total))
        $linhasResumo += , @('Faturamento do ano', (Format-MoedaTexto $painel.periodos.ano.total))
        $linhasResumo += , @('Vendas registradas', [string]$painel.vendas)
        $linhasResumo += , @('Eventos com vendas', [string]$painel.porEvento.Count)
        $linhasResumo += , @('Ticket medio', (Format-MoedaTexto $painel.ticketMedio))
        $linhasResumo += , @('Itens vendidos', [string]$painel.itensVendidos)
        $linhasResumo += , @('Clientes cadastrados', [string]$painel.clientes)
        $linhasResumo += , @('Produtos cadastrados', [string]$painel.produtos)
        $linhasResumo += , @('Usuarios do sistema', [string]$usuarios.Count)
        $linhasResumo += , @('Armazenamento', 'Registros somente-adição: nao existe exclusao ou edicao de historico.')
        $linhasResumo += , @('Auditoria', 'Trilha encadeada por SHA-256 em dados\auditoria.log.')
        $linhasResumo += , @('Observacao', 'Este arquivo e gerado automaticamente pelo sistema a cada novo registro.')
        [void]$folhas.Add(@{
                Nome    = 'Resumo'
                Filtro  = $false
                Colunas = @(
                    @{ Titulo = 'Indicador'; Largura = 28; Tipo = 'texto' },
                    @{ Titulo = 'Valor'; Largura = 70; Tipo = 'texto' }
                )
                Linhas  = $linhasResumo
            })

        # ---- Vendas ----
        $linhasVendas = @()
        foreach ($venda in $vendas) {
            $situacaoTexto = 'Pago'
            if ([string]$venda.situacao -eq 'a_receber') { $situacaoTexto = 'A receber' }
            if ([string]$venda.situacao -eq 'recebido') { $situacaoTexto = 'Recebido' }

            $linhasVendas += , @(
                (Get-DataBr ([string]$venda.data)),
                [string]$venda.evento,
                [string]$venda.clienteNome,
                (Format-TelefoneBr ([string]$venda.clienteTelefone)),
                (Get-ResumoItens $venda.itens),
                [double]$venda.total,
                [string]$venda.formaPagamento,
                $situacaoTexto,
                (Get-DataBr ([string]$venda.vencimento)),
                (Get-DataBr ([string]$venda.recebidoEm)),
                (Get-DataHoraBr ([string]$venda.criadoEm)),
                [string]$venda.id
            )
        }
        [void]$folhas.Add(@{
                Nome    = 'Vendas'
                Colunas = @(
                    @{ Titulo = 'Data'; Largura = 12; Tipo = 'texto' },
                    @{ Titulo = 'Evento'; Largura = 28; Tipo = 'texto' },
                    @{ Titulo = 'Cliente'; Largura = 30; Tipo = 'texto' },
                    @{ Titulo = 'Telefone'; Largura = 18; Tipo = 'texto' },
                    @{ Titulo = 'Produtos'; Largura = 42; Tipo = 'texto' },
                    @{ Titulo = 'Total'; Largura = 15; Tipo = 'moeda' },
                    @{ Titulo = 'Pagamento'; Largura = 18; Tipo = 'texto' },
                    @{ Titulo = 'Situacao'; Largura = 12; Tipo = 'texto' },
                    @{ Titulo = 'Vencimento'; Largura = 13; Tipo = 'texto' },
                    @{ Titulo = 'Recebido em'; Largura = 13; Tipo = 'texto' },
                    @{ Titulo = 'Registrado em'; Largura = 18; Tipo = 'texto' },
                    @{ Titulo = 'Codigo'; Largura = 26; Tipo = 'texto' }
                )
                Linhas  = $linhasVendas
            })

        # ---- Itens das vendas (detalhado) ----
        $linhasItensVenda = @()
        foreach ($venda in $vendas) {
            foreach ($item in @($venda.itens)) {
                $produtoBase = [string]$item.produtoNome
                # tenta extrair nome base se vier no formato "Nome (sabor) + ..."
                if ($produtoBase -match '^(.+?)(\s+\(|\s+\+\s+)') { $produtoBase = $Matches[1] }
                $sabor = [string]$item.sabor
                $acomp = 'Sem acompanhamento'
                $saborAcomp = ''
                $isSuco = ($item.comSuco -eq $true -or [string]$item.comSuco -eq 'true' -or [string]$item.comSuco -eq '1' -or [string]$item.acompanhamento -eq 'suco')
                $isRefri = ($item.comRefrigerante -eq $true -or [string]$item.comRefrigerante -eq 'true' -or [string]$item.comRefrigerante -eq '1' -or [string]$item.acompanhamento -eq 'refrigerante')
                if ($isSuco) { $acomp = 'Com suco'; $saborAcomp = [string]$item.saborSuco }
                if ($isRefri) { $acomp = 'Com refrigerante'; $saborAcomp = [string]$item.saborRefrigerante }
                $qtd = [int]$item.quantidade
                $unit = [double]$item.valorUnitario
                $subtotal = [double]$item.subtotal
                if ($subtotal -le 0) { $subtotal = [math]::Round($unit * $qtd, 2) }
                $linhasItensVenda += , @(
                    (Get-DataBr ([string]$venda.data)),
                    [string]$venda.clienteNome,
                    [string]$venda.evento,
                    $produtoBase,
                    $sabor,
                    $acomp,
                    $saborAcomp,
                    $qtd,
                    $unit,
                    $subtotal,
                    [string]$venda.id
                )
            }
        }
        [void]$folhas.Add(@{
                Nome    = 'Itens das Vendas'
                Colunas = @(
                    @{ Titulo = 'Data'; Largura = 12; Tipo = 'texto' },
                    @{ Titulo = 'Cliente'; Largura = 28; Tipo = 'texto' },
                    @{ Titulo = 'Evento'; Largura = 24; Tipo = 'texto' },
                    @{ Titulo = 'Produto'; Largura = 24; Tipo = 'texto' },
                    @{ Titulo = 'Sabor'; Largura = 18; Tipo = 'texto' },
                    @{ Titulo = 'Acompanhamento'; Largura = 18; Tipo = 'texto' },
                    @{ Titulo = 'Sabor do acompanhamento'; Largura = 22; Tipo = 'texto' },
                    @{ Titulo = 'Quantidade'; Largura = 10; Tipo = 'numero' },
                    @{ Titulo = 'Preco unitario'; Largura = 14; Tipo = 'moeda' },
                    @{ Titulo = 'Valor total'; Largura = 14; Tipo = 'moeda' },
                    @{ Titulo = 'Codigo da venda'; Largura = 26; Tipo = 'texto' }
                )
                Linhas  = $linhasItensVenda
            })

        # ---- Eventos ----
        $linhasEventos = @()
        foreach ($registroEvento in $painel.porEvento) {
            $linhasEventos += , @(
                [string]$registroEvento.nome,
                [int]$registroEvento.vendas,
                [int]$registroEvento.itens,
                [double]$registroEvento.total
            )
        }
        [void]$folhas.Add(@{
                Nome    = 'Eventos'
                Colunas = @(
                    @{ Titulo = 'Evento'; Largura = 42; Tipo = 'texto' },
                    @{ Titulo = 'Vendas'; Largura = 10; Tipo = 'numero' },
                    @{ Titulo = 'Itens'; Largura = 10; Tipo = 'numero' },
                    @{ Titulo = 'Faturamento'; Largura = 16; Tipo = 'moeda' }
                )
                Linhas  = $linhasEventos
            })

        # ---- Contas a receber ----
        $linhasContas = @()
        foreach ($conta in $painel.contasReceber) {
            $dias = [int]$conta.diasRestantes
            $atraso = 0
            if ($dias -lt 0) { $atraso = -$dias }
            $linhasContas += , @(
                [string]$conta.clienteNome,
                (Format-TelefoneBr ([string]$conta.clienteTelefone)),
                [string]$conta.evento,
                (Get-DataBr ([string]$conta.data)),
                (Get-DataBr ([string]$conta.vencimento)),
                [double]$conta.total,
                (Get-SituacaoContaTexto ([string]$conta.situacao)),
                $atraso,
                [string]$conta.vendaId
            )
        }
        [void]$folhas.Add(@{
                Nome    = 'Contas a Receber'
                Colunas = @(
                    @{ Titulo = 'Cliente'; Largura = 28; Tipo = 'texto' },
                    @{ Titulo = 'Telefone'; Largura = 18; Tipo = 'texto' },
                    @{ Titulo = 'Evento'; Largura = 28; Tipo = 'texto' },
                    @{ Titulo = 'Data da venda'; Largura = 13; Tipo = 'texto' },
                    @{ Titulo = 'Vencimento'; Largura = 13; Tipo = 'texto' },
                    @{ Titulo = 'Valor'; Largura = 15; Tipo = 'moeda' },
                    @{ Titulo = 'Situacao'; Largura = 13; Tipo = 'texto' },
                    @{ Titulo = 'Dias em atraso'; Largura = 14; Tipo = 'numero' },
                    @{ Titulo = 'Codigo da venda'; Largura = 26; Tipo = 'texto' }
                )
                Linhas  = $linhasContas
            })

        # ---- Recebimentos ----
        $linhasRecebimentos = @()
        foreach ($venda in $vendas) {
            if ([string]$venda.situacao -ne 'recebido') { continue }
            $linhasRecebimentos += , @(
                [string]$venda.clienteNome,
                [string]$venda.evento,
                [double]$venda.total,
                [string]$venda.formaPagamento,
                (Get-DataBr ([string]$venda.recebidoEm)),
                (Get-DataHoraBr ([string]$venda.criadoEm)),
                [string]$venda.id
            )
        }
        [void]$folhas.Add(@{
                Nome    = 'Recebimentos'
                Colunas = @(
                    @{ Titulo = 'Cliente'; Largura = 28; Tipo = 'texto' },
                    @{ Titulo = 'Evento'; Largura = 28; Tipo = 'texto' },
                    @{ Titulo = 'Valor'; Largura = 15; Tipo = 'moeda' },
                    @{ Titulo = 'Forma'; Largura = 18; Tipo = 'texto' },
                    @{ Titulo = 'Recebido em'; Largura = 13; Tipo = 'texto' },
                    @{ Titulo = 'Registrado em'; Largura = 18; Tipo = 'texto' },
                    @{ Titulo = 'Codigo da venda'; Largura = 26; Tipo = 'texto' }
                )
                Linhas  = $linhasRecebimentos
            })

        # ---- Itens da venda ----
        $linhasItens = @()
        foreach ($venda in $vendas) {
            $situacaoTexto = 'Pago'
            if ([string]$venda.situacao -eq 'a_receber') { $situacaoTexto = 'A receber' }
            if ([string]$venda.situacao -eq 'recebido') { $situacaoTexto = 'Recebido' }

            foreach ($item in $venda.itens) {
                $linhasItens += , @(
                    (Get-DataBr ([string]$venda.data)),
                    [string]$venda.evento,
                    [string]$venda.clienteNome,
                    [string]$item.produtoNome,
                    [int]$item.quantidade,
                    [double]$item.valorUnitario,
                    [double]$item.subtotal,
                    $situacaoTexto,
                    [string]$venda.id
                )
            }
        }
        [void]$folhas.Add(@{
                Nome    = 'Itens da Venda'
                Colunas = @(
                    @{ Titulo = 'Data'; Largura = 12; Tipo = 'texto' },
                    @{ Titulo = 'Evento'; Largura = 28; Tipo = 'texto' },
                    @{ Titulo = 'Cliente'; Largura = 28; Tipo = 'texto' },
                    @{ Titulo = 'Produto'; Largura = 30; Tipo = 'texto' },
                    @{ Titulo = 'Qtd'; Largura = 8; Tipo = 'numero' },
                    @{ Titulo = 'Valor unitario'; Largura = 16; Tipo = 'moeda' },
                    @{ Titulo = 'Subtotal'; Largura = 16; Tipo = 'moeda' },
                    @{ Titulo = 'Situacao'; Largura = 13; Tipo = 'texto' },
                    @{ Titulo = 'Codigo da venda'; Largura = 26; Tipo = 'texto' }
                )
                Linhas  = $linhasItens
            })

        # ---- Clientes ----
        $linhasClientes = @()
        foreach ($cliente in @($clientes | Sort-Object { [string]$_.criadoEm })) {
            $localizacao = [string]$cliente.localizacao
            $mapa = [string]$cliente.maps
            if (-not $localizacao) { $localizacao = $mapa }
            $linhasClientes += , @(
                [string]$cliente.nome,
                (Format-TelefoneBr ([string]$cliente.telefone)),
                [string]$cliente.endereco,
                [string]$cliente.numero,
                [string]$cliente.cidade,
                [string]$cliente.complemento,
                $localizacao,
                $mapa,
                (Get-DataHoraBr ([string]$cliente.criadoEm)),
                [string]$cliente.id
            )
        }
        [void]$folhas.Add(@{
                Nome    = 'Clientes'
                Colunas = @(
                    @{ Titulo = 'Nome'; Largura = 28; Tipo = 'texto' },
                    @{ Titulo = 'Telefone'; Largura = 18; Tipo = 'texto' },
                    @{ Titulo = 'Endereco'; Largura = 34; Tipo = 'texto' },
                    @{ Titulo = 'Numero'; Largura = 10; Tipo = 'texto' },
                    @{ Titulo = 'Cidade'; Largura = 22; Tipo = 'texto' },
                    @{ Titulo = 'Complemento'; Largura = 22; Tipo = 'texto' },
                    @{ Titulo = 'Localizacao (cliente)'; Largura = 52; Tipo = 'texto' },
                    @{ Titulo = 'Google Maps (endereco)'; Largura = 52; Tipo = 'texto' },
                    @{ Titulo = 'Cadastrado em'; Largura = 18; Tipo = 'texto' },
                    @{ Titulo = 'Codigo'; Largura = 26; Tipo = 'texto' }
                )
                Linhas  = $linhasClientes
            })

        # ---- Produtos ----
        $linhasProdutos = @()
        foreach ($produto in @($produtos | Sort-Object { [string]$_.criadoEm })) {
            $linhasProdutos += , @(
                [string]$produto.nome,
                [string]$produto.categoria,
                [double]$produto.valor,
                [int]$produto.estoque,
                (Get-DataHoraBr ([string]$produto.criadoEm)),
                [string]$produto.id
            )
        }
        [void]$folhas.Add(@{
                Nome    = 'Produtos'
                Colunas = @(
                    @{ Titulo = 'Produto'; Largura = 32; Tipo = 'texto' },
                    @{ Titulo = 'Categoria'; Largura = 20; Tipo = 'texto' },
                    @{ Titulo = 'Valor'; Largura = 15; Tipo = 'moeda' },
                    @{ Titulo = 'Estoque'; Largura = 10; Tipo = 'numero' },
                    @{ Titulo = 'Cadastrado em'; Largura = 18; Tipo = 'texto' },
                    @{ Titulo = 'Codigo'; Largura = 26; Tipo = 'texto' }
                )
                Linhas  = $linhasProdutos
            })

        # ---- Usuarios ----
        $linhasUsuarios = @()
        foreach ($usuario in @($usuarios | Sort-Object { [string]$_.criadoEm })) {
            $linhasUsuarios += , @(
                [string]$usuario.nome,
                [string]$usuario.email,
                [string]$usuario.perfil,
                (Get-DataHoraBr ([string]$usuario.criadoEm)),
                [string]$usuario.id
            )
        }
        [void]$folhas.Add(@{
                Nome    = 'Usuarios'
                Colunas = @(
                    @{ Titulo = 'Nome'; Largura = 28; Tipo = 'texto' },
                    @{ Titulo = 'E-mail'; Largura = 34; Tipo = 'texto' },
                    @{ Titulo = 'Perfil'; Largura = 16; Tipo = 'texto' },
                    @{ Titulo = 'Cadastrado em'; Largura = 18; Tipo = 'texto' },
                    @{ Titulo = 'Codigo'; Largura = 26; Tipo = 'texto' }
                )
                Linhas  = $linhasUsuarios
            })

    New-XlsxArquivo -Folhas $folhas -Caminho $Caminho
    return $Caminho
}

function Update-Planilha {
    try {
        $destino = Join-Path $script:DirPlanilha 'Controle_de_Vendas.xlsx'
        New-PlanilhaArquivo -Caminho $destino | Out-Null
        $script:PlanilhaAtualizadaEm = Get-Agora

        $backup = Join-Path $script:DirBackups ('Controle_de_Vendas_' + (Get-Hoje) + '.xlsx')
        if (-not (Test-Path -LiteralPath $backup)) {
            Copy-Item -LiteralPath $destino -Destination $backup -Force
        }

        return $true
    } catch {
        Escrever-Log ('Aviso: nao foi possivel atualizar a planilha. Feche o arquivo no Excel e tente novamente. Detalhe: ' + $_.Exception.Message) 'Yellow'
        return $false
    }
}
