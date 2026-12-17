/* ==========================================================================
   VendaPro — camada de nuvem (Supabase) e modo local

   Este arquivo é carregado ANTES do app.js e intercepta as chamadas
   "/api/..." feitas pelo sistema. Com isso o MESMO site funciona:

   - na nuvem  -> dados no Supabase, compartilhados entre celular/notebook;
   - modo local -> dados no próprio navegador (quando não há configuração);
   - no seu PC  -> sem interferência: o servidor PowerShell responde igual
                   sempre (este arquivo não faz nada em localhost).

   Ele reimplementa as mesmas regras do servidor local (produtos, estoque por
   sabor, vendas, pedidos automáticos, dashboard, recebimentos).
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------- constantes */

  const CHAVE_CONFIG = 'vendapro.nuvem.config';
  const CHAVE_SESSAO = 'vendapro.nuvem.sessao';
  const CHAVE_LOCAL = 'vendapro.nuvem.local.v1';
  const TABELA = 'registros';
  const TABELA_CONFIG = 'vendapro_config';

  const PAGAMENTOS = ['Dinheiro', 'Pix', 'Cartão de débito', 'Cartão de crédito', 'Boleto', 'A combinar', 'Outro'];
  const FORMAS_AUTOMATICAS = ['Dinheiro', 'Pix', 'Cartão de débito', 'Cartão de crédito'];
  const STATUS_PEDIDO = ['pendente', 'em_preparo', 'pronto'];
  const COLECOES = ['produtos', 'clientes', 'vendas', 'recebimentos', 'pedidos', 'eventos'];

  const fetchOriginal = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;
  if (!fetchOriginal) return;

  /* ----------------------------------------------------------------- erros */

  class ErroValidacao extends Error {}
  class ErroSessao extends Error {}
  class ErroNuvem extends Error {}
  class ErroRota extends Error {}

  /* ------------------------------------------------------------ utilidades */

  function clonar(valor) {
    if (valor === null || valor === undefined) return valor;
    return JSON.parse(JSON.stringify(valor));
  }

  function doisDigitos(n) {
    return String(n).padStart(2, '0');
  }

  function agora() {
    const d = new Date();
    return (
      d.getFullYear() + '-' + doisDigitos(d.getMonth() + 1) + '-' + doisDigitos(d.getDate()) +
      'T' + doisDigitos(d.getHours()) + ':' + doisDigitos(d.getMinutes()) + ':' + doisDigitos(d.getSeconds())
    );
  }

  function hoje() {
    return agora().slice(0, 10);
  }

  function aleatorio(tamanho) {
    const caracteres = '0123456789abcdefghijklmnopqrstuvwxyz';
    let saida = '';
    try {
      const bytes = new Uint8Array(tamanho);
      crypto.getRandomValues(bytes);
      for (let i = 0; i < tamanho; i++) saida += caracteres[bytes[i] % caracteres.length];
      return saida;
    } catch (_) {
      for (let i = 0; i < tamanho; i++) saida += caracteres[Math.floor(Math.random() * caracteres.length)];
      return saida;
    }
  }

  function novoId(prefixo) {
    return prefixo + '-' + agora().replace(/[-:T]/g, '') + '-' + aleatorio(6);
  }

  function arredondar(valor) {
    return Math.round((Number(valor) + Number.EPSILON) * 100) / 100;
  }

  function texto(valor, maximo) {
    const saida = String(valor === null || valor === undefined ? '' : valor).trim();
    return maximo ? saida.slice(0, maximo) : saida;
  }

  function textoObrigatorio(valor, rotulo, minimo, maximo) {
    const saida = String(valor === null || valor === undefined ? '' : valor).trim();
    if (saida.length < minimo) throw new ErroValidacao('Informe ' + rotulo + '.');
    if (maximo && saida.length > maximo) throw new ErroValidacao('O campo ' + rotulo + ' é muito longo.');
    return saida;
  }

  function numeroDe(valor) {
    if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
    let limpo = String(valor === null || valor === undefined ? '' : valor).replace(/[^\d,.-]/g, '');
    if (!limpo) return null;
    if (limpo.includes(',')) limpo = limpo.replace(/\./g, '').replace(',', '.');
    const numero = Number(limpo);
    return Number.isFinite(numero) ? numero : null;
  }

  function ehVerdade(valor) {
    return valor === true || valor === 1 || String(valor).toLowerCase() === 'true' || String(valor) === '1';
  }

  function inteiroNaoNegativo(valor, rotulo) {
    const numero = numeroDe(valor);
    if (numero === null || numero < 0 || !Number.isInteger(numero)) {
      throw new ErroValidacao(rotulo + ' deve ser um número inteiro maior ou igual a zero.');
    }
    return numero;
  }

  function campoInteiro(valor, rotulo) {
    if (valor === null || valor === undefined || String(valor).trim() === '') return null;
    return inteiroNaoNegativo(valor, rotulo);
  }

  function listaTexto(valor) {
    const saida = [];
    const bruto = String(valor === null || valor === undefined ? '' : valor);
    if (!bruto.trim()) return saida;
    for (const parte of bruto.split(/[,;\n\r]+/)) {
      const item = parte.trim();
      if (item.length >= 1 && item.length <= 60 && !saida.includes(item)) saida.push(item);
    }
    return saida;
  }

  function dataIso(valor) {
    const achado = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(valor || ''));
    if (!achado) return null;
    const data = new Date(Number(achado[1]), Number(achado[2]) - 1, Number(achado[3]));
    return Number.isNaN(data.getTime()) ? null : data;
  }

  function inicioDoDia(data) {
    return new Date(data.getFullYear(), data.getMonth(), data.getDate());
  }

  function somarDias(data, dias) {
    return new Date(data.getFullYear(), data.getMonth(), data.getDate() + dias);
  }

  function diferencaDias(de, para) {
    return Math.round((inicioDoDia(para) - inicioDoDia(de)) / 86400000);
  }

  function validarEmail(email) {
    const limpo = String(email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(limpo)) throw new ErroValidacao('Informe um e-mail válido.');
    return limpo;
  }

  function validarSenha(senha) {
    const valor = String(senha || '');
    if (valor.length < 6) throw new ErroValidacao('A senha deve ter pelo menos 6 caracteres.');
    if (valor.length > 100) throw new ErroValidacao('A senha deve ter no máximo 100 caracteres.');
    return valor;
  }

  function normalizarTelefone(valor) {
    const digitos = String(valor || '').replace(/\D/g, '');
    if (digitos.length > 0 && (digitos.length < 10 || digitos.length > 11)) {
      throw new ErroValidacao('O telefone deve ter DDD + número (10 ou 11 dígitos), ou ficar em branco.');
    }
    return digitos;
  }

  function linkMaps(texto) {
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(texto);
  }

  function ordenarDescricao(itens, campo) {
    return itens.slice().sort((a, b) => String(b[campo] || '').localeCompare(String(a[campo] || '')));
  }

  function statusPagamentoFinal(pagamento, informado) {
    let status = String(informado || '').trim().toLowerCase();
    if (status !== 'pendente') status = 'pago';
    if (FORMAS_AUTOMATICAS.includes(pagamento)) status = 'pago';
    if (pagamento === 'A combinar') status = 'pendente';
    return status;
  }

  function vencimentoFinal(corpo, status) {
    if (status !== 'pendente') return '';
    let data = dataIso(texto(corpo.vencimento, 10));
    if (!data) data = somarDias(inicioDoDia(new Date()), 10);
    const limiteInferior = new Date(new Date().getFullYear() - 5, 0, 1);
    const limiteSuperior = new Date(new Date().getFullYear() + 11, 0, 1);
    if (data < limiteInferior || data > limiteSuperior) {
      throw new ErroValidacao('Data de vencimento fora do intervalo permitido.');
    }
    return data.getFullYear() + '-' + doisDigitos(data.getMonth() + 1) + '-' + doisDigitos(data.getDate());
  }

  /* ------------------------------------------------------- regras de negócio */

  function ehComSuco(item) {
    return ehVerdade(item.comSuco) || String(item.acompanhamento || '') === 'suco';
  }

  function ehComRefrigerante(item) {
    return ehVerdade(item.comRefrigerante) || String(item.acompanhamento || '') === 'refrigerante';
  }

  function vendidaProduto(vendas, produtoId, ignorarVendaId) {
    let quantidade = 0;
    for (const venda of vendas) {
      if (ignorarVendaId && String(venda.id) === String(ignorarVendaId)) continue;
      for (const item of venda.itens || []) {
        if (String(item.produtoId) === String(produtoId)) quantidade += Number(item.quantidade) || 0;
      }
    }
    return quantidade;
  }

  function vendidaSabor(vendas, produtoId, sabor, ignorarVendaId) {
    let quantidade = 0;
    for (const venda of vendas) {
      if (ignorarVendaId && String(venda.id) === String(ignorarVendaId)) continue;
      for (const item of venda.itens || []) {
        if (String(item.produtoId) !== String(produtoId)) continue;
        if (String(item.sabor || '') === String(sabor)) quantidade += Number(item.quantidade) || 0;
      }
    }
    return quantidade;
  }

  function vendidaAcompanhamento(vendas, produtoId, tipo, ignorarVendaId) {
    let quantidade = 0;
    for (const venda of vendas) {
      if (ignorarVendaId && String(venda.id) === String(ignorarVendaId)) continue;
      for (const item of venda.itens || []) {
        if (String(item.produtoId) !== String(produtoId)) continue;
        if (tipo === 'suco' && ehComSuco(item)) quantidade += Number(item.quantidade) || 0;
        if (tipo === 'refrigerante' && ehComRefrigerante(item)) quantidade += Number(item.quantidade) || 0;
      }
    }
    return quantidade;
  }

  function disponivelFormatado(valor) {
    return Math.max(0, Number(valor) || 0);
  }

  function testarEstoque(itens, produtos, vendas, ignorarVendaId) {
    const solicitado = new Map();
    const solicitadoSabor = new Map();
    const solicitadoSuco = new Map();
    const solicitadoRefrigerante = new Map();

    for (const item of itens) {
      const produtoId = String(item.produtoId);
      const quantidade = Number(item.quantidade) || 0;
      solicitado.set(produtoId, (solicitado.get(produtoId) || 0) + quantidade);

      const sabor = String(item.sabor || '').trim();
      if (sabor) {
        const chave = produtoId + '||' + sabor;
        const atual = solicitadoSabor.get(chave) || { produtoId, sabor, quantidade: 0 };
        atual.quantidade += quantidade;
        solicitadoSabor.set(chave, atual);
      }
      if (ehComSuco(item)) solicitadoSuco.set(produtoId, (solicitadoSuco.get(produtoId) || 0) + quantidade);
      if (ehComRefrigerante(item)) {
        solicitadoRefrigerante.set(produtoId, (solicitadoRefrigerante.get(produtoId) || 0) + quantidade);
      }
    }

    for (const [produtoId, quantidade] of solicitado) {
      const produto = produtos.find((registro) => String(registro.id) === produtoId);
      if (!produto) continue;

      const mapa = produto.estoquePorSabor;
      const temMapa = !!mapa && typeof mapa === 'object' && Object.keys(mapa).length > 0;

      if (temMapa) {
        for (const item of itens) {
          if (String(item.produtoId) === produtoId && !String(item.sabor || '').trim()) {
            throw new ErroValidacao('Selecione o sabor do produto "' + produto.nome + '" para controlar o estoque por sabor.');
          }
        }

        for (const entrada of solicitadoSabor.values()) {
          if (entrada.produtoId !== produtoId) continue;
          const temSabor = Object.prototype.hasOwnProperty.call(mapa, entrada.sabor);
          const estoqueSabor = temSabor ? Number(mapa[entrada.sabor]) || 0 : 0;
          const vendida = vendidaSabor(vendas, produtoId, entrada.sabor, ignorarVendaId);
          const disponivel = estoqueSabor - vendida;
          if (entrada.quantidade > disponivel) {
            throw new ErroValidacao(
              'Estoque insuficiente para "' + produto.nome + '" (sabor ' + entrada.sabor + '). Disponível: ' +
              disponivelFormatado(disponivel) + ' unidade(s).'
            );
          }
        }

        const disponivel = (Number(produto.estoque) || 0) - vendidaProduto(vendas, produtoId, ignorarVendaId);
        if (quantidade > disponivel) {
          throw new ErroValidacao('Estoque insuficiente para "' + produto.nome + '". Disponível: ' + disponivelFormatado(disponivel) + ' unidade(s).');
        }
      } else {
        const disponivel = (Number(produto.estoque) || 0) - vendidaProduto(vendas, produtoId, ignorarVendaId);
        if (quantidade > disponivel) {
          throw new ErroValidacao('Estoque insuficiente para "' + produto.nome + '". Disponível: ' + disponivelFormatado(disponivel) + ' unidade(s).');
        }
      }

      if (solicitadoSuco.has(produtoId) && produto.estoqueSuco !== null && produto.estoqueSuco !== undefined && String(produto.estoqueSuco).trim() !== '') {
        const disponivel = (Number(produto.estoqueSuco) || 0) - vendidaAcompanhamento(vendas, produtoId, 'suco', ignorarVendaId);
        if (solicitadoSuco.get(produtoId) > disponivel) {
          throw new ErroValidacao('Estoque de suco insuficiente para "' + produto.nome + '". Disponível: ' + disponivelFormatado(disponivel) + ' unidade(s).');
        }
      }

      if (solicitadoRefrigerante.has(produtoId) && produto.estoqueRefrigerante !== null && produto.estoqueRefrigerante !== undefined && String(produto.estoqueRefrigerante).trim() !== '') {
        const disponivel = (Number(produto.estoqueRefrigerante) || 0) - vendidaAcompanhamento(vendas, produtoId, 'refrigerante', ignorarVendaId);
        if (solicitadoRefrigerante.get(produtoId) > disponivel) {
          throw new ErroValidacao('Estoque de refrigerante insuficiente para "' + produto.nome + '". Disponível: ' + disponivelFormatado(disponivel) + ' unidade(s).');
        }
      }
    }
  }

  function montarProduto(corpo, existente, usuarioId) {
    const nome = textoObrigatorio(corpo.nome, 'o nome do produto', 2, 120);
    let categoria = texto(corpo.categoria, 60);
    if (!categoria) categoria = 'Geral';

    const valorBruto = numeroDe(corpo.valor);
    if (valorBruto === null || valorBruto <= 0) throw new ErroValidacao('Informe um valor maior que zero.');
    if (valorBruto > 100000000) throw new ErroValidacao('Valor do produto muito alto.');
    const valor = arredondar(valorBruto);

    let estoque = 0;
    if (corpo.estoque !== null && corpo.estoque !== undefined && String(corpo.estoque).trim() !== '') {
      estoque = inteiroNaoNegativo(corpo.estoque, 'Estoque');
    }

    function preco(campo, rotulo) {
      const bruto = numeroDe(campo);
      if (bruto === null || bruto <= 0) return null;
      if (bruto > 100000000) throw new ErroValidacao(rotulo + ' muito alto.');
      return arredondar(bruto);
    }

    const precoComSuco = preco(corpo.precoComSuco, 'Preço com suco');
    const precoComRefrigerante = preco(corpo.precoComRefrigerante, 'Preço com refrigerante');

    let permiteSuco = ehVerdade(corpo.permiteSuco);
    let permiteRefrigerante = ehVerdade(corpo.permiteRefrigerante);
    if (precoComSuco !== null) permiteSuco = true;
    if (precoComRefrigerante !== null) permiteRefrigerante = true;

    const estoqueSuco = campoInteiro(corpo.estoqueSuco, 'Estoque de suco');
    const estoqueRefrigerante = campoInteiro(corpo.estoqueRefrigerante, 'Estoque de refrigerante');

    const sabores = listaTexto(corpo.sabores);
    const saboresSuco = listaTexto(corpo.saboresSuco);
    const saboresRefrigerante = listaTexto(corpo.saboresRefrigerante);
    if (saboresSuco.length) permiteSuco = true;
    if (saboresRefrigerante.length) permiteRefrigerante = true;

    let estoquePorSabor = null;
    let temEstoquePorSabor = false;

    if (sabores.length) {
      const mapa = {};
      for (const sabor of sabores) mapa[sabor] = 0;
      const enviado = corpo.estoquePorSabor;

      if (enviado !== null && enviado !== undefined) {
        for (const sabor of sabores) {
          const bruto = enviado[sabor];
          if (bruto !== null && bruto !== undefined && String(bruto).trim() !== '') {
            mapa[sabor] = inteiroNaoNegativo(bruto, 'Estoque do sabor "' + sabor + '"');
          }
        }
        temEstoquePorSabor = true;
      }

      if (temEstoquePorSabor) {
        estoquePorSabor = mapa;
        estoque = sabores.reduce((soma, sabor) => soma + (Number(mapa[sabor]) || 0), 0);
      } else if (existente && existente.estoquePorSabor) {
        const anterior = existente.estoquePorSabor;
        for (const sabor of sabores) {
          mapa[sabor] = Number(anterior[sabor]) || 0;
        }
        estoquePorSabor = mapa;
        estoque = sabores.reduce((soma, sabor) => soma + (Number(mapa[sabor]) || 0), 0);
        temEstoquePorSabor = true;
      } else if (existente) {
        // produto antigo, com sabores e sem estoque por sabor: mantém o total no 1º sabor
        let primeiro = true;
        for (const sabor of sabores) {
          mapa[sabor] = primeiro ? estoque : 0;
          primeiro = false;
        }
        estoquePorSabor = mapa;
      }
    }

    const fotoBruta = texto(corpo.foto, 700000);
    const foto = /^data:image\/(png|jpeg|jpg|webp);base64,/.test(fotoBruta) ? fotoBruta : '';

    const produto = {
      id: existente ? String(existente.id) : novoId('prd'),
      nome,
      categoria,
      valor,
      estoque,
      estoquePorSabor,
      precoComSuco,
      precoComRefrigerante,
      permiteSuco,
      permiteRefrigerante,
      estoqueSuco,
      estoqueRefrigerante,
      sabores,
      saboresSuco,
      saboresRefrigerante,
      foto,
      criadoEm: existente ? String(existente.criadoEm || agora()) : agora(),
      criadoPor: existente ? String(existente.criadoPor || usuarioId) : usuarioId,
    };
    if (existente) {
      produto.atualizadoEm = agora();
      produto.atualizadoPor = usuarioId;
    }
    return produto;
  }

  function montarCliente(corpo, existente, usuarioId) {
    const nome = textoObrigatorio(corpo.nome, 'o nome do cliente', 2, 100);
    const telefone = normalizarTelefone(corpo.telefone);
    const endereco = texto(corpo.endereco, 180);
    const numero = texto(corpo.numero, 20);
    const cidade = texto(corpo.cidade, 100);
    const complemento = texto(corpo.complemento, 120);

    let localizacao = texto(corpo.localizacao, 500);
    if (localizacao && !/^https?:\/\//i.test(localizacao)) localizacao = linkMaps(localizacao);

    const partes = [endereco, numero, complemento, cidade].filter((parte) => String(parte || '').trim() !== '');
    const mapsEndereco = partes.length ? linkMaps(partes.join(', ')) : '';
    const maps = localizacao || mapsEndereco;

    const cliente = {
      id: existente ? String(existente.id) : novoId('cli'),
      nome,
      telefone,
      endereco,
      numero,
      cidade,
      complemento,
      localizacao,
      mapsEndereco,
      maps,
      criadoEm: existente ? String(existente.criadoEm || agora()) : agora(),
      criadoPor: existente ? String(existente.criadoPor || usuarioId) : usuarioId,
    };
    if (existente) {
      cliente.atualizadoEm = agora();
      cliente.atualizadoPor = usuarioId;
    }
    return cliente;
  }

  function montarItensVenda(corpo, produtos) {
    const itensEntrada = corpo.itens;
    if (!Array.isArray(itensEntrada) || itensEntrada.length === 0) {
      throw new ErroValidacao('Adicione pelo menos um produto à venda.');
    }

    const itens = [];
    let total = 0;

    for (const entrada of itensEntrada) {
      const produto = produtos.find((registro) => String(registro.id) === String(entrada.produtoId));
      if (!produto) throw new ErroValidacao('Produto não encontrado. Atualize a página e tente novamente.');

      const quantidade = Math.trunc(numeroDe(entrada.quantidade) || 0);
      if (quantidade < 1 || quantidade > 100000) throw new ErroValidacao('Quantidade inválida em um dos itens.');

      const sabor = texto(entrada.sabor, 60);
      const saborSuco = texto(entrada.saborSuco, 60);
      const saborRefrigerante = texto(entrada.saborRefrigerante, 60);

      const acompanhamento = String(entrada.acompanhamento || '').trim().toLowerCase();
      let comSuco = acompanhamento === 'suco';
      let comRefrigerante = acompanhamento === 'refrigerante';

      if (entrada.comSuco !== null && entrada.comSuco !== undefined) {
        if (ehVerdade(entrada.comSuco) && !comRefrigerante) comSuco = true;
      }
      if (entrada.comRefrigerante !== null && entrada.comRefrigerante !== undefined) {
        comRefrigerante = ehVerdade(entrada.comRefrigerante);
        if (comRefrigerante) comSuco = false;
      }

      let valorUnitario = Number(produto.valor) || 0;
      if (comSuco && Number(produto.precoComSuco) > 0) valorUnitario = Number(produto.precoComSuco);
      if (comRefrigerante && Number(produto.precoComRefrigerante) > 0) valorUnitario = Number(produto.precoComRefrigerante);

      const subtotal = arredondar(valorUnitario * quantidade);
      total += subtotal;

      let nomeItem = String(produto.nome || '');
      if (sabor) nomeItem += ' (' + sabor + ')';
      if (comSuco) nomeItem += saborSuco ? ' + Suco (' + saborSuco + ')' : ' + Suco';
      if (comRefrigerante) nomeItem += saborRefrigerante ? ' + Refrigerante (' + saborRefrigerante + ')' : ' + Refrigerante';

      let acompanhamentoFinal = 'nenhum';
      if (comSuco) acompanhamentoFinal = 'suco';
      if (comRefrigerante) acompanhamentoFinal = 'refrigerante';

      itens.push({
        produtoId: String(produto.id),
        produtoNome: nomeItem,
        sabor,
        acompanhamento: acompanhamentoFinal,
        comSuco,
        saborSuco,
        comRefrigerante,
        saborRefrigerante,
        valorUnitario,
        quantidade,
        subtotal,
      });
    }

    return { itens, total: arredondar(total) };
  }

  function dadosVenda(corpo, existente, usuarioId, cliente, itens, total) {
    const evento = textoObrigatorio(corpo.evento, 'o nome do evento', 2, 120);

    let data = hoje();
    const dataInformada = texto(corpo.data, 10);
    if (dataIso(dataInformada)) data = dataInformada;

    let pagamento = String(corpo.pagamento || '');
    if (!PAGAMENTOS.includes(pagamento)) pagamento = 'Outro';
    const statusPagamento = statusPagamentoFinal(pagamento, corpo.statusPagamento);
    const vencimento = vencimentoFinal(corpo, statusPagamento);

    const venda = {
      id: existente ? String(existente.id) : novoId('vnd'),
      evento,
      data,
      clienteId: String(cliente.id),
      clienteNome: String(cliente.nome),
      clienteTelefone: String(cliente.telefone || ''),
      itens,
      total,
      pagamento,
      statusPagamento,
      vencimento,
      observacao: texto(corpo.observacao, 300),
      tipoEntrega: corpo.tipoEntrega === 'entrega' ? 'entrega' : 'retirada',
      localizacaoEntrega: texto(corpo.localizacaoEntrega, 500),
      criadoEm: existente ? String(existente.criadoEm || agora()) : agora(),
      criadoPor: existente ? String(existente.criadoPor || usuarioId) : usuarioId,
    };
    if (existente) {
      venda.atualizadoEm = agora();
      venda.atualizadoPor = usuarioId;
    }
    return venda;
  }

  function resumoPedido(itens) {
    let quantidade = 0;
    const partes = [];
    for (const item of itens || []) {
      partes.push((Number(item.quantidade) || 0) + 'x ' + String(item.produtoNome || ''));
      quantidade += Number(item.quantidade) || 0;
    }
    return { produtoNome: partes.join(', '), quantidade };
  }

  function pedidoDaVenda(venda, usuarioId, existente) {
    const resumo = resumoPedido(venda.itens);
    const pedido = {
      id: existente ? String(existente.id) : novoId('ped'),
      vendaId: String(venda.id),
      evento: String(venda.evento),
      clienteId: String(venda.clienteId),
      clienteNome: String(venda.clienteNome),
      produtoNome: resumo.produtoNome,
      quantidade: resumo.quantidade,
      valorUnitario: 0,
      total: Number(venda.total) || 0,
      status: existente ? String(existente.status || 'pendente') : 'pendente',
      observacao: String(venda.observacao || ''),
      tipoEntrega: venda.tipoEntrega === 'entrega' ? 'entrega' : 'retirada',
      localizacaoEntrega: texto(venda.localizacaoEntrega, 500),
      entregaStatus: venda.tipoEntrega === 'entrega' && existente?.entregaStatus === 'entregue' ? 'entregue' : 'pendente',
      entregador: existente ? String(existente.entregador || '') : '',
      corEntregador: existente ? String(existente.corEntregador || '#2563eb') : '#2563eb',
      itens: clonar(venda.itens),
      criadoEm: existente ? String(existente.criadoEm || agora()) : agora(),
      criadoPor: existente ? String(existente.criadoPor || usuarioId) : usuarioId,
    };
    if (existente) {
      pedido.atualizadoEm = agora();
      pedido.atualizadoPor = usuarioId;
    }
    return pedido;
  }

  function comSituacao(vendas, recebimentos) {
    const mapa = new Map();
    for (const recebimento of recebimentos || []) {
      mapa.set(String(recebimento.vendaId), recebimento);
    }
    return (vendas || []).map((venda) => {
      const recebimento = mapa.get(String(venda.id));
      let situacao = 'pago';
      if (String(venda.statusPagamento) === 'pendente') situacao = 'a_receber';
      else if (String(venda.pagamento) === 'A combinar') situacao = 'a_receber';

      let forma = String(venda.pagamento || '');
      let recebidoEm = '';
      if (recebimento) {
        situacao = 'recebido';
        forma = String(recebimento.formaPagamento || '');
        recebidoEm = String(recebimento.recebidoEm || '');
      }

      return Object.assign({}, venda, {
        situacao,
        formaPagamento: forma,
        recebidoEm,
        vencimento: String(venda.vencimento || ''),
      });
    });
  }

  function resumoItensVenda(itens) {
    return (itens || []).map((item) => (Number(item.quantidade) || 0) + 'x ' + String(item.produtoNome || '')).join('; ');
  }

  function montarDashboard(vendas, clientes, produtos) {
    const hojeData = inicioDoDia(new Date());
    const inicioSemana = somarDias(hojeData, -((hojeData.getDay() + 6) % 7));
    const fimSemana = somarDias(inicioSemana, 7);
    const inicioMes = new Date(hojeData.getFullYear(), hojeData.getMonth(), 1);
    const fimMes = new Date(hojeData.getFullYear(), hojeData.getMonth() + 1, 1);
    const inicioAno = new Date(hojeData.getFullYear(), 0, 1);
    const fimAno = new Date(hojeData.getFullYear() + 1, 0, 1);
    const fimHoje = somarDias(hojeData, 1);

    const periodos = {
      hoje: { vendas: 0, itens: 0, total: 0 },
      semana: { vendas: 0, itens: 0, total: 0 },
      mes: { vendas: 0, itens: 0, total: 0 },
      ano: { vendas: 0, itens: 0, total: 0 },
    };

    let faturamento = 0;
    let recebidoTotal = 0;
    let itensVendidos = 0;
    let vendasPagas = 0;
    let aReceberTotal = 0;
    let aReceberQuantidade = 0;
    let aReceberVencidas = 0;
    let aReceberVencendoHoje = 0;

    const agregados = new Map();
    const eventos = new Map();
    const formas = new Map();
    const contasReceber = [];

    const dias = [];
    const valoresPorDia = new Map();
    for (let i = 6; i >= 0; i--) {
      const dia = somarDias(hojeData, -i);
      const chave = dia.getFullYear() + '-' + doisDigitos(dia.getMonth() + 1) + '-' + doisDigitos(dia.getDate());
      dias.push(chave);
      valoresPorDia.set(chave, 0);
    }

    for (const venda of vendas || []) {
      const total = Number(venda.total) || 0;
      const situacao = String(venda.situacao || '');
      const estaPaga = situacao === 'pago' || situacao === 'recebido';
      const dataVenda = dataIso(venda.data);

      let quantidadeItens = 0;
      for (const item of venda.itens || []) quantidadeItens += Number(item.quantidade) || 0;

      if (estaPaga) {
        faturamento += total;
        recebidoTotal += total;
        vendasPagas += 1;
        itensVendidos += quantidadeItens;

        let nomeEvento = String(venda.evento || '');
        if (!nomeEvento) nomeEvento = '(Sem evento)';
        if (!eventos.has(nomeEvento)) eventos.set(nomeEvento, { nome: nomeEvento, vendas: 0, itens: 0, total: 0 });
        const registroEvento = eventos.get(nomeEvento);
        registroEvento.vendas += 1;
        registroEvento.itens += quantidadeItens;
        registroEvento.total += total;

        for (const item of venda.itens || []) {
          const produtoId = String(item.produtoId || '');
          if (!agregados.has(produtoId)) agregados.set(produtoId, { id: produtoId, nome: String(item.produtoNome || ''), quantidade: 0, total: 0 });
          const registro = agregados.get(produtoId);
          registro.quantidade += Number(item.quantidade) || 0;
          registro.total += Number(item.subtotal) || 0;
        }

        if (dataVenda) {
          if (dataVenda >= hojeData && dataVenda < fimHoje) {
            periodos.hoje.vendas += 1;
            periodos.hoje.itens += quantidadeItens;
            periodos.hoje.total += total;
          }
          if (dataVenda >= inicioSemana && dataVenda < fimSemana) {
            periodos.semana.vendas += 1;
            periodos.semana.itens += quantidadeItens;
            periodos.semana.total += total;
          }
          if (dataVenda >= inicioMes && dataVenda < fimMes) {
            periodos.mes.vendas += 1;
            periodos.mes.itens += quantidadeItens;
            periodos.mes.total += total;
          }
          if (dataVenda >= inicioAno && dataVenda < fimAno) {
            periodos.ano.vendas += 1;
            periodos.ano.itens += quantidadeItens;
            periodos.ano.total += total;
          }

          const chaveDia = dataVenda.getFullYear() + '-' + doisDigitos(dataVenda.getMonth() + 1) + '-' + doisDigitos(dataVenda.getDate());
          if (valoresPorDia.has(chaveDia)) valoresPorDia.set(chaveDia, valoresPorDia.get(chaveDia) + total);
        }

        let nomeForma = String(venda.formaPagamento || '');
        if (!nomeForma) nomeForma = 'Outro';
        if (!formas.has(nomeForma)) formas.set(nomeForma, { nome: nomeForma, vendas: 0, total: 0 });
        const registroForma = formas.get(nomeForma);
        registroForma.vendas += 1;
        registroForma.total += total;
      } else {
        aReceberTotal += total;
        aReceberQuantidade += 1;

        let vencimentoData = dataIso(venda.vencimento);
        if (!vencimentoData) vencimentoData = dataVenda;
        let diasRestantes = 9999;
        if (vencimentoData) diasRestantes = diferencaDias(hojeData, vencimentoData);

        let situacaoConta = 'a_vencer';
        if (diasRestantes < 0) {
          situacaoConta = 'vencida';
          aReceberVencidas += 1;
        } else if (diasRestantes === 0) {
          situacaoConta = 'vence_hoje';
          aReceberVencendoHoje += 1;
        }

        contasReceber.push({
          vendaId: String(venda.id),
          clienteNome: String(venda.clienteNome || ''),
          clienteTelefone: String(venda.clienteTelefone || ''),
          evento: String(venda.evento || ''),
          data: String(venda.data || ''),
          total: arredondar(total),
          vencimento: String(venda.vencimento || ''),
          diasRestantes,
          situacao: situacaoConta,
          formaPagamento: String(venda.pagamento || ''),
        });
      }
    }

    const porDia = dias.map((dia) => ({ data: dia, total: arredondar(valoresPorDia.get(dia) || 0) }));

    const topProdutos = Array.from(agregados.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 5)
      .map((item) => ({ id: item.id, nome: item.nome, quantidade: item.quantidade, total: arredondar(item.total) }));

    const porEvento = Array.from(eventos.values())
      .sort((a, b) => b.total - a.total)
      .map((item) => ({ nome: item.nome, vendas: item.vendas, itens: item.itens, total: arredondar(item.total) }));

    const porFormaPagamento = Array.from(formas.values())
      .sort((a, b) => b.total - a.total)
      .map((item) => ({ nome: item.nome, vendas: item.vendas, total: arredondar(item.total) }));

    contasReceber.sort((a, b) => String(a.vencimento).localeCompare(String(b.vencimento)) || String(a.clienteNome).localeCompare(String(b.clienteNome)));

    const ultimasVendas = ordenarDescricao(vendas || [], 'criadoEm')
      .slice(0, 8)
      .map((venda) => ({
        id: String(venda.id),
        data: String(venda.data || ''),
        evento: String(venda.evento || ''),
        criadoEm: String(venda.criadoEm || ''),
        clienteNome: String(venda.clienteNome || ''),
        itensResumo: resumoItensVenda(venda.itens),
        total: Number(venda.total) || 0,
        pagamento: String(venda.pagamento || ''),
        formaPagamento: String(venda.formaPagamento || ''),
        situacao: String(venda.situacao || ''),
        vencimento: String(venda.vencimento || ''),
        recebidoEm: String(venda.recebidoEm || ''),
      }));

    const quantidadeVendas = (vendas || []).length;
    const ticketMedio = vendasPagas > 0 ? arredondar(faturamento / vendasPagas) : 0;

    return {
      faturamento: arredondar(faturamento),
      recebido: arredondar(recebidoTotal),
      vendas: quantidadeVendas,
      vendasPagas,
      ticketMedio,
      itensVendidos,
      clientes: (clientes || []).length,
      produtos: (produtos || []).length,
      porDia,
      topProdutos,
      porEvento,
      porFormaPagamento,
      periodos: {
        hoje: { vendas: periodos.hoje.vendas, itens: periodos.hoje.itens, total: arredondar(periodos.hoje.total) },
        semana: { vendas: periodos.semana.vendas, itens: periodos.semana.itens, total: arredondar(periodos.semana.total) },
        mes: { vendas: periodos.mes.vendas, itens: periodos.mes.itens, total: arredondar(periodos.mes.total) },
        ano: { vendas: periodos.ano.vendas, itens: periodos.ano.itens, total: arredondar(periodos.ano.total) },
      },
      aReceber: {
        total: arredondar(aReceberTotal),
        quantidade: aReceberQuantidade,
        vencidas: aReceberVencidas,
        vencendoHoje: aReceberVencendoHoje,
      },
      contasReceber,
      ultimasVendas,
    };
  }

  /* ------------------------------------------------------------ leitura api */

  async function lerColecoes(api, nomes, usuarioId) {
    const resultados = await Promise.all(
      nomes.map((nome) => api.listar(nome, usuarioId).then((itens) => [nome, Array.isArray(itens) ? itens : []]))
    );
    const dados = {};
    for (const [nome, itens] of resultados) dados[nome] = itens;
    return dados;
  }

  /* ------------------------------------------------------------- modo local */

  async function hashSenha(senha, sal) {
    const conteudo = sal + '::' + senha;
    try {
      if (crypto && crypto.subtle && crypto.subtle.digest) {
        const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(conteudo));
        return Array.from(new Uint8Array(buffer))
          .map((byte) => byte.toString(16).padStart(2, '0'))
          .join('');
      }
    } catch (_) {
      /* segue para o fallback */
    }
    let hash = 5381;
    for (let i = 0; i < conteudo.length; i++) hash = ((hash * 33) ^ conteudo.charCodeAt(i)) >>> 0;
    return 'fb' + hash.toString(16);
  }

  function lerBancoLocal() {
    let bruto = null;
    try {
      bruto = JSON.parse(localStorage.getItem(CHAVE_LOCAL) || 'null');
    } catch (_) {
      bruto = null;
    }
    const banco = bruto && typeof bruto === 'object' ? bruto : {};
    if (!Array.isArray(banco.usuarios)) banco.usuarios = [];
    if (!banco.sessoes || typeof banco.sessoes !== 'object') banco.sessoes = {};
    if (!banco.dados || typeof banco.dados !== 'object') banco.dados = {};
    return banco;
  }

  function gravarBancoLocal(banco) {
    try {
      localStorage.setItem(CHAVE_LOCAL, JSON.stringify(banco));
      return true;
    } catch (_) {
      throw new ErroValidacao('O armazenamento deste navegador está cheio. Use o modo nuvem para guardar mais dados.');
    }
  }

  function usuarioPublico(usuario) {
    return { id: String(usuario.id), nome: String(usuario.nome || ''), email: String(usuario.email || ''), perfil: String(usuario.perfil || 'administrador'), papel: String(usuario.papel || 'administrador'), status: String(usuario.status || 'aprovado'), principal: Boolean(usuario.principal) };
  }

  function criarApiLocal() {
    function espaco(banco, usuarioId) {
      if (!banco.dados[usuarioId]) {
        banco.dados[usuarioId] = { produtos: [], clientes: [], vendas: [], recebimentos: [], pedidos: [] };
      }
      const area = banco.dados[usuarioId];
      for (const colecao of COLECOES) if (!Array.isArray(area[colecao])) area[colecao] = [];
      return area;
    }

    return {
      modo: 'local',

      async primeiroAcesso() {
        return lerBancoLocal().usuarios.length === 0;
      },

      async cadastrar(nome, email, senha) {
        const banco = lerBancoLocal();
        const nomeLimpo = textoObrigatorio(nome, 'seu nome', 2, 80);
        const emailLimpo = validarEmail(email);
        validarSenha(senha);
        if (banco.usuarios.some((usuario) => String(usuario.email) === emailLimpo)) {
          throw new ErroValidacao('Este e-mail já está cadastrado. Entre com ele.');
        }
        const sal = aleatorio(16);
        const usuario = {
          id: 'usr-' + aleatorio(12),
          nome: nomeLimpo,
          email: emailLimpo,
          perfil: 'administrador',
          papel: 'administrador',
          status: 'aprovado',
          principal: true,
          criadoEm: agora(),
          sal,
          hash: await hashSenha(senha, sal),
        };
        banco.usuarios.push(usuario);
        espaco(banco, usuario.id);
        gravarBancoLocal(banco);
        return this.entrar(emailLimpo, senha);
      },

      async entrar(email, senha) {
        const banco = lerBancoLocal();
        const emailLimpo = String(email || '').trim().toLowerCase();
        const usuario = banco.usuarios.find((registro) => String(registro.email) === emailLimpo);
        if (!usuario) throw new ErroValidacao('E-mail ou senha incorretos.');
        const hash = await hashSenha(String(senha || ''), usuario.sal);
        if (hash !== usuario.hash) throw new ErroValidacao('E-mail ou senha incorretos.');
        const token = 'local-' + aleatorio(24);
        banco.sessoes[token] = usuario.id;
        gravarBancoLocal(banco);
        return { ok: true, token, usuario: usuarioPublico(usuario) };
      },

      async sair(token) {
        const banco = lerBancoLocal();
        if (token && banco.sessoes[token]) {
          delete banco.sessoes[token];
          gravarBancoLocal(banco);
        }
        return { ok: true };
      },

      async usuario(token) {
        if (!token) return null;
        const banco = lerBancoLocal();
        const usuarioId = banco.sessoes[token];
        if (!usuarioId) return null;
        const usuario = banco.usuarios.find((registro) => String(registro.id) === String(usuarioId));
        return usuario ? usuarioPublico(usuario) : null;
      },

      async listar(colecao, usuarioId) {
        if (!COLECOES.includes(colecao)) return [];
        const banco = lerBancoLocal();
        return clonar(espaco(banco, usuarioId)[colecao] || []);
      },

      async salvar(colecao, registro, usuarioId) {
        if (!COLECOES.includes(colecao)) throw new ErroValidacao('Coleção desconhecida.');
        const banco = lerBancoLocal();
        const area = espaco(banco, usuarioId);
        const indice = area[colecao].findIndex((item) => String(item.id) === String(registro.id));
        if (indice >= 0) area[colecao][indice] = clonar(registro);
        else area[colecao].push(clonar(registro));
        gravarBancoLocal(banco);
        return clonar(registro);
      },

      async excluir(colecao, id, usuarioId) {
        if (!COLECOES.includes(colecao)) return { ok: true };
        const banco = lerBancoLocal();
        const area = espaco(banco, usuarioId);
        area[colecao] = area[colecao].filter((item) => String(item.id) !== String(id));
        gravarBancoLocal(banco);
        return { ok: true };
      },
    };
  }

  /* ------------------------------------------------------------------ nuvem */

  async function lerJson(resposta) {
    try {
      const bruto = await resposta.text();
      return bruto ? JSON.parse(bruto) : null;
    } catch (_) {
      return null;
    }
  }

  function traduzirErro(dados, status) {
    const mensagem = String((dados && (dados.msg || dados.message || dados.error_description || dados.error)) || '');
    const baixo = mensagem.toLowerCase();
    if (baixo.includes('invalid login credentials')) return 'E-mail ou senha incorretos.';
    if (baixo.includes('email not confirmed')) return 'Confirme o e-mail que o Supabase enviou antes de entrar (ou desative a confirmação de e-mail no painel).';
    if (baixo.includes('user already registered')) return 'Este e-mail já está cadastrado. Entre com ele.';
    if (baixo.includes('password should be at least')) return 'A senha deve ter pelo menos 6 caracteres.';
    if (baixo.includes('rate limit') || baixo.includes('too many')) return 'Muitas tentativas. Aguarde um minuto e tente novamente.';
    if (baixo.includes('invalid api key') || baixo.includes('no api key')) return 'A chave (anon key) do banco está incorreta. Confira a configuração.';
    if (status === 403 || baixo.includes('row-level security') || baixo.includes('permission denied')) {
      return 'Sem permissão no banco. Rode novamente o script SQL do Supabase.';
    }
    if (mensagem) return 'Banco na nuvem: ' + mensagem;
    return 'Falha ao falar com o banco na nuvem (código ' + status + ').';
  }

  function montarSessao(dados) {
    const expira = Number(dados.expires_at) || Math.floor(Date.now() / 1000) + Number(dados.expires_in || 3600);
    return {
      access_token: String(dados.access_token || ''),
      refresh_token: dados.refresh_token ? String(dados.refresh_token) : null,
      expira_em: expira,
      user: dados.user || null,
    };
  }

  function dadosUsuario(user) {
    if (!user) return null;
    const meta = user.user_metadata || {};
    const email = String(user.email || '');
    let nome = String(meta.nome || meta.name || '');
    if (!nome) nome = email ? email.split('@')[0] : 'Usuário';
    return { id: String(user.id || ''), nome, email, perfil: 'consulta', papel: 'consulta', status: 'pendente', principal: false };
  }

  function criarApiNuvem(config) {
    const base = config.url.replace(/\/+$/, '');
    const anon = config.anonKey;
    let sessao = null;

    try {
      const salva = JSON.parse(localStorage.getItem(CHAVE_SESSAO) || 'null');
      if (salva && salva.access_token) sessao = salva;
    } catch (_) {
      sessao = null;
    }

    function guardarSessao(nova) {
      sessao = nova;
      try {
        if (nova) localStorage.setItem(CHAVE_SESSAO, JSON.stringify(nova));
        else localStorage.removeItem(CHAVE_SESSAO);
      } catch (_) {
        /* armazenamento indisponível */
      }
    }

    async function enviar(caminho, opcoes) {
      let resposta;
      try {
        resposta = await fetchOriginal(base + caminho, opcoes);
      } catch (_) {
        throw new ErroNuvem('Sem conexão com o banco na nuvem. Verifique a internet e tente novamente.');
      }
      return resposta;
    }

    async function authPost(caminho, corpo, token) {
      const cabecalhos = { apikey: anon, 'Content-Type': 'application/json' };
      if (token) cabecalhos.Authorization = 'Bearer ' + token;
      const resposta = await enviar('/auth/v1' + caminho, {
        method: 'POST',
        headers: cabecalhos,
        body: JSON.stringify(corpo || {}),
      });
      const dados = await lerJson(resposta);
      if (!resposta.ok) throw new ErroNuvem(traduzirErro(dados, resposta.status));
      return dados || {};
    }

    async function acesso() {
      if (!sessao || !sessao.access_token) return null;
      const agoraSegundos = Math.floor(Date.now() / 1000);
      if (sessao.expira_em && sessao.expira_em - 60 > agoraSegundos) return sessao.access_token;
      if (!sessao.refresh_token) return sessao.access_token;
      try {
        const dados = await authPost('/token?grant_type=refresh_token', { refresh_token: sessao.refresh_token });
        guardarSessao(montarSessao(dados));
        return sessao.access_token;
      } catch (_) {
        guardarSessao(null);
        throw new ErroSessao('Sessão expirada. Entre novamente.');
      }
    }

    async function rest(metodo, caminho, corpo, opcoes) {
      const configuracoes = opcoes || {};
      const cabecalhos = { apikey: anon, 'Content-Type': 'application/json' };
      if (!configuracoes.anonimo) {
        const token = await acesso();
        if (!token) throw new ErroSessao('Sessão expirada. Entre novamente.');
        cabecalhos.Authorization = 'Bearer ' + token;
      }
      if (configuracoes.prefer) cabecalhos.Prefer = configuracoes.prefer;

      const resposta = await enviar('/rest/v1' + caminho, {
        method: metodo,
        headers: cabecalhos,
        body: corpo === null || corpo === undefined ? undefined : JSON.stringify(corpo),
      });

      const dados = await lerJson(resposta);
      if (resposta.status === 401) throw new ErroSessao('Sessão expirada. Entre novamente.');
      if (!resposta.ok) {
        if (resposta.status === 404) {
          throw new ErroNuvem('Tabelas do banco não encontradas. Rode o script SQL (supabase/registros.sql) no seu projeto Supabase.');
        }
        throw new ErroNuvem(traduzirErro(dados, resposta.status));
      }
      return dados;
    }

    function usuarioDaSessao() {
      if (!sessao || !sessao.user) return null;
      return dadosUsuario(sessao.user);
    }

    async function carregarPerfil(usuarioBase) {
      if (!usuarioBase || !usuarioBase.id) return null;
      const perfil = await rest('POST', '/rpc/meu_perfil', {});
      return Object.assign({}, usuarioBase, perfil || {});
    }

    async function marcarInstalacao() {
      try {
        await rest('PATCH', '/' + TABELA_CONFIG + '?id=eq.instalacao', { tem_conta: true, atualizado_em: new Date().toISOString() });
      } catch (_) {
        /* tabela opcional: se não existir, nada acontece */
      }
    }

    return {
      modo: 'nuvem',

      async primeiroAcesso() {
        try {
          const linhas = await rest('GET', '/' + TABELA_CONFIG + '?id=eq.instalacao&select=tem_conta', null, { anonimo: true });
          if (Array.isArray(linhas) && linhas.length) return !linhas[0].tem_conta;
          // Tabela existe mas sem linha: considera primeiro acesso.
          return true;
        } catch (erro) {
          // Se a tabela de config não existe (SQL ainda não rodou), permite criar a conta.
          const msg = String((erro && erro.message) || '').toLowerCase();
          if (msg.includes('não encontradas') || msg.includes('nao encontradas') || msg.includes('404')) return true;
          return false;
        }
      },

      async cadastrar(nome, email, senha) {
        const nomeLimpo = textoObrigatorio(nome, 'seu nome', 2, 80);
        const emailLimpo = validarEmail(email);
        validarSenha(senha);

        const dados = await authPost('/signup', { email: emailLimpo, password: senha, data: { nome: nomeLimpo } });

        if (dados.access_token) {
          guardarSessao(montarSessao(dados));
          const usuario = await carregarPerfil(usuarioDaSessao());
          await marcarInstalacao();
          return { ok: true, token: sessao.access_token, usuario };
        }

        // Confirmação de e-mail ativa: tenta entrar direto; se não der, avisa.
        try {
          return await this.entrar(emailLimpo, senha);
        } catch (_) {
          throw new ErroValidacao('Conta criada! Confirme o e-mail enviado pelo Supabase para entrar.');
        }
      },

      async entrar(email, senha) {
        const emailLimpo = String(email || '').trim().toLowerCase();
        const dados = await authPost('/token?grant_type=password', { email: emailLimpo, password: String(senha || '') });
        guardarSessao(montarSessao(dados));
        const usuarioBase = usuarioDaSessao();
        if (!usuarioBase) throw new ErroNuvem('Não foi possível identificar a conta. Tente novamente.');
        const usuario = await carregarPerfil(usuarioBase);
        return { ok: true, token: sessao.access_token, usuario };
      },

      async sair() {
        try {
          const token = await acesso();
          if (token) {
            await enviar('/auth/v1/logout', {
              method: 'POST',
              headers: { apikey: anon, Authorization: 'Bearer ' + token },
            });
          }
        } catch (_) {
          /* encerra a sessão local de qualquer forma */
        }
        guardarSessao(null);
        return { ok: true };
      },

      async usuario(tokenRecebido) {
        if (sessao) {
          try {
            const token = await acesso();
            if (token) {
              if (!sessao.user) {
                const resposta = await enviar('/auth/v1/user', {
                  headers: { apikey: anon, Authorization: 'Bearer ' + token },
                });
                const dados = await lerJson(resposta);
                if (resposta.ok && dados) {
                  sessao.user = dados;
                  guardarSessao(sessao);
                } else if (resposta.status === 401) {
                  guardarSessao(null);
                  return null;
                }
              }
              const usuario = usuarioDaSessao();
              if (usuario && usuario.id) return await carregarPerfil(usuario);
            }
          } catch (_) {
            /* tenta fallback abaixo */
          }
        }

        // Fallback: o app guardou o access_token e a sessǜo local do nuvem.js foi perdida.
        if (tokenRecebido && !String(tokenRecebido).startsWith('local-')) {
          try {
            const resposta = await enviar('/auth/v1/user', {
              headers: { apikey: anon, Authorization: 'Bearer ' + tokenRecebido },
            });
            const dados = await lerJson(resposta);
            if (resposta.ok && dados) {
              sessao = { access_token: String(tokenRecebido), refresh_token: null, expira_em: Math.floor(Date.now() / 1000) + 3600, user: dados };
              guardarSessao(sessao);
              return await carregarPerfil(dadosUsuario(dados));
            }
          } catch (_) {
            /* sem sessǜo vǭlida */
          }
        }
        return null;
      },

      async listarUsuarios() {
        return await rest('POST', '/rpc/listar_usuarios', {});
      },

      async gerenciarUsuario(id, status, papel) {
        const resultado = await rest('POST', '/rpc/gerenciar_usuario', { p_usuario_id: id, p_status: status, p_papel: papel });
        return Object.assign({ ok: true }, resultado || {});
      },
      
      async excluirUsuario(id) {
        const resultado = await rest('POST', '/rpc/excluir_usuario', { p_usuario_id: id });
        return Object.assign({ ok: true }, resultado || {});
      },

      async listar(colecao) {
        const linhas = await rest(
          'GET',
          '/' + TABELA + '?select=id,dados&colecao=eq.' + encodeURIComponent(colecao) + '&limit=5000'
        );
        if (!Array.isArray(linhas)) return [];
        return linhas.map((linha) => linha.dados).filter(Boolean);
      },

      async salvar(colecao, registro) {
        const usuario = usuarioDaSessao();
        if (!usuario || !usuario.id) throw new ErroSessao('Sessão expirada. Entre novamente.');
        await rest(
          'POST',
          '/' + TABELA + '?on_conflict=id',
          { id: String(registro.id), colecao, user_id: usuario.id, dados: registro, atualizado_em: new Date().toISOString() },
          { prefer: 'resolution=merge-duplicates,return=minimal' }
        );
        return registro;
      },

      async excluir(colecao, id) {
        await rest('DELETE', '/' + TABELA + '?colecao=eq.' + encodeURIComponent(colecao) + '&id=eq.' + encodeURIComponent(id));
        return { ok: true };
      },
    };
  }

  /* -------------------------------------------------------------- operações */

  async function listarProdutos(api, usuarioId) {
    return ordenarDescricao(await api.listar('produtos', usuarioId), 'criadoEm');
  }

  async function criarProduto(api, usuarioId, corpo) {
    if (!corpo) throw new ErroValidacao('Informe os dados do produto.');
    const produto = montarProduto(corpo, null, usuarioId);
    await api.salvar('produtos', produto, usuarioId);
    return { ok: true, produto };
  }

  async function salvarProduto(api, usuarioId, corpo) {
    if (!corpo) throw new ErroValidacao('Informe os dados do produto.');
    const id = textoObrigatorio(corpo.id, 'o produto', 2, 80);
    const produtos = await api.listar('produtos', usuarioId);
    const existente = produtos.find((registro) => String(registro.id) === id);
    if (!existente) throw new ErroValidacao('Produto não encontrado.');
    const produto = montarProduto(corpo, existente, usuarioId);
    await api.salvar('produtos', produto, usuarioId);
    return { ok: true, produto };
  }

  async function excluirProduto(api, usuarioId, corpo) {
    const id = textoObrigatorio(corpo && corpo.id, 'o produto', 2, 80);
    await api.excluir('produtos', id, usuarioId);
    return { ok: true };
  }

  async function criarCliente(api, usuarioId, corpo) {
    if (!corpo) throw new ErroValidacao('Informe os dados do cliente.');
    const cliente = montarCliente(corpo, null, usuarioId);
    await api.salvar('clientes', cliente, usuarioId);
    return { ok: true, cliente };
  }

  async function salvarCliente(api, usuarioId, corpo) {
    if (!corpo) throw new ErroValidacao('Informe os dados do cliente.');
    const id = textoObrigatorio(corpo.id, 'o cliente', 2, 80);
    const clientes = await api.listar('clientes', usuarioId);
    const existente = clientes.find((registro) => String(registro.id) === id);
    if (!existente) throw new ErroValidacao('Cliente não encontrado.');
    const cliente = montarCliente(corpo, existente, usuarioId);
    await api.salvar('clientes', cliente, usuarioId);
    return { ok: true, cliente };
  }

  async function excluirCliente(api, usuarioId, corpo) {
    const id = textoObrigatorio(corpo && corpo.id, 'o cliente', 2, 80);
    await api.excluir('clientes', id, usuarioId);
    return { ok: true };
  }

  async function criarVenda(api, usuarioId, corpo) {
    if (!corpo) throw new ErroValidacao('Informe os dados da venda.');
    const dados = await lerColecoes(api, ['clientes', 'produtos', 'vendas'], usuarioId);

    const evento = textoObrigatorio(corpo.evento, 'o nome do evento', 2, 120);
    corpo.evento = evento;

    const cliente = dados.clientes.find((registro) => String(registro.id) === String(corpo.clienteId));
    if (!cliente) throw new ErroValidacao('Selecione um cliente cadastrado.');

    const montado = montarItensVenda(corpo, dados.produtos);
    testarEstoque(montado.itens, dados.produtos, dados.vendas, '');
    const venda = dadosVenda(corpo, null, usuarioId, cliente, montado.itens, montado.total);
    const pedido = pedidoDaVenda(venda, usuarioId, null);
    // As duas gravações independentes acontecem juntas para reduzir a espera.
    await Promise.all([
      api.salvar('vendas', venda, usuarioId),
      api.salvar('pedidos', pedido, usuarioId),
    ]);
    return { ok: true, venda, pedido };
  }

  async function salvarVenda(api, usuarioId, corpo) {
    if (!corpo) throw new ErroValidacao('Informe os dados da venda.');
    const id = textoObrigatorio(corpo.id, 'a venda', 2, 80);
    const dados = await lerColecoes(api, ['clientes', 'produtos', 'vendas', 'pedidos'], usuarioId);

    const existente = dados.vendas.find((registro) => String(registro.id) === id);
    if (!existente) throw new ErroValidacao('Venda não encontrada.');

    const evento = textoObrigatorio(corpo.evento, 'o nome do evento', 2, 120);
    corpo.evento = evento;

    const cliente = dados.clientes.find((registro) => String(registro.id) === String(corpo.clienteId));
    if (!cliente) throw new ErroValidacao('Selecione um cliente cadastrado.');

    const montado = montarItensVenda(corpo, dados.produtos);
    testarEstoque(montado.itens, dados.produtos, dados.vendas, id);
    const venda = dadosVenda(corpo, existente, usuarioId, cliente, montado.itens, montado.total);
    const pedidoExistente = dados.pedidos.find((registro) => String(registro.vendaId) === id);
    const pedido = pedidoDaVenda(venda, usuarioId, pedidoExistente || null);
    // Salva venda e pedido em paralelo, mantendo as validações de estoque.
    await Promise.all([
      api.salvar('vendas', venda, usuarioId),
      api.salvar('pedidos', pedido, usuarioId),
    ]);
    return { ok: true, venda, pedido };
  }

  async function excluirVenda(api, usuarioId, corpo) {
    const id = textoObrigatorio(corpo && corpo.id, 'a venda', 2, 80);
    await api.excluir('vendas', id, usuarioId);

    const recebimentos = await api.listar('recebimentos', usuarioId);
    for (const recebimento of recebimentos) {
      if (String(recebimento.vendaId) === id) await api.excluir('recebimentos', recebimento.id, usuarioId);
    }

    const pedidos = await api.listar('pedidos', usuarioId);
    for (const pedido of pedidos) {
      if (String(pedido.vendaId) === id) await api.excluir('pedidos', pedido.id, usuarioId);
    }

    return { ok: true };
  }

  async function receberVenda(api, usuarioId, corpo) {
    if (!corpo) throw new ErroValidacao('Informe os dados do recebimento.');
    const vendaId = textoObrigatorio(corpo.vendaId, 'a venda', 3, 80);
    const dados = await lerColecoes(api, ['vendas', 'recebimentos'], usuarioId);

    const venda = dados.vendas.find((registro) => String(registro.id) === vendaId);
    if (!venda) throw new ErroValidacao('Venda não encontrada.');

    const pendente = String(venda.statusPagamento) === 'pendente' || String(venda.pagamento) === 'A combinar';
    if (!pendente) throw new ErroValidacao('Esta venda já está paga.');
    if (dados.recebimentos.some((registro) => String(registro.vendaId) === vendaId)) {
      throw new ErroValidacao('Esta venda já foi recebida.');
    }

    let forma = String(corpo.formaPagamento || '');
    if (!PAGAMENTOS.includes(forma)) forma = 'Outro';

    const recebimento = {
      id: novoId('rec'),
      vendaId: String(venda.id),
      clienteId: String(venda.clienteId),
      clienteNome: String(venda.clienteNome),
      evento: String(venda.evento),
      valor: Number(venda.total) || 0,
      formaPagamento: forma,
      recebidoEm: hoje(),
      criadoEm: agora(),
      criadoPor: usuarioId,
    };
    await api.salvar('recebimentos', recebimento, usuarioId);
    return { ok: true, recebimento };
  }

  async function listarPedidos(api, usuarioId) {
    const [pedidosOriginais, vendas] = await Promise.all([
      api.listar('pedidos', usuarioId),
      api.listar('vendas', usuarioId),
    ]);
    const pedidos = pedidosOriginais.slice();
    // Recupera/sincroniza o pedido vinculado a cada venda marcada para entrega.
    // Assim, vendas antigas ou gravações incompletas também aparecem na aba Entregas.
    for (const venda of vendas) {
      if (venda.tipoEntrega !== 'entrega' || venda.pedidoExcluido === true) continue;
      const indice = pedidos.findIndex((pedido) => String(pedido.vendaId || '') === String(venda.id));
      const existente = indice >= 0 ? pedidos[indice] : null;
      const sincronizado = pedidoDaVenda(venda, usuarioId, existente);
      if (existente) {
        sincronizado.entregaStatus = existente.entregaStatus || 'pendente';
        sincronizado.localizacaoEntrega = texto(venda.localizacaoEntrega || existente.localizacaoEntrega, 500);
        sincronizado.tipoEntrega = 'entrega';
        if (JSON.stringify(existente) !== JSON.stringify(sincronizado)) {
          await api.salvar('pedidos', sincronizado, usuarioId);
          pedidos[indice] = sincronizado;
        }
      } else {
        await api.salvar('pedidos', sincronizado, usuarioId);
        pedidos.push(sincronizado);
      }
    }
    return pedidos.sort((a, b) => {
      const chaveA = String(a.atualizadoEm || a.criadoEm || '');
      const chaveB = String(b.atualizadoEm || b.criadoEm || '');
      return chaveB.localeCompare(chaveA);
    });
  }

  async function criarPedido(api, usuarioId, corpo) {
    if (!corpo) throw new ErroValidacao('Informe os dados do pedido.');
    const clienteId = textoObrigatorio(corpo.clienteId, 'o cliente', 2, 80);
    const dados = await lerColecoes(api, ['clientes', 'produtos'], usuarioId);
    const cliente = dados.clientes.find((registro) => String(registro.id) === clienteId);
    if (!cliente) throw new ErroValidacao('Cliente não encontrado.');

    let status = String(corpo.status || '').trim().toLowerCase();
    if (!STATUS_PEDIDO.includes(status)) status = 'pendente';

    const produtoId = texto(corpo.produtoId, 80);
    let produtoNome = '';
    let valorUnitario = 0;
    if (produtoId) {
      const produto = dados.produtos.find((registro) => String(registro.id) === produtoId);
      if (!produto) throw new ErroValidacao('Produto não encontrado.');
      produtoNome = String(produto.nome);
      valorUnitario = Number(produto.valor) || 0;
    } else {
      produtoNome = texto(corpo.produtoNome, 120);
    }

    let quantidade = 1;
    const bruta = numeroDe(corpo.quantidade);
    if (bruta !== null && bruta >= 1) quantidade = Math.floor(bruta);

    const total = arredondar(valorUnitario * quantidade);
    const pedido = {
      id: novoId('ped'),
      clienteId: String(cliente.id),
      clienteNome: String(cliente.nome),
      produtoId,
      produtoNome,
      quantidade,
      valorUnitario,
      total,
      status,
      observacao: texto(corpo.observacao, 180),
      tipoEntrega: corpo.tipoEntrega === 'entrega' ? 'entrega' : 'retirada',
      localizacaoEntrega: texto(corpo.localizacaoEntrega, 500),
      entregaStatus: 'pendente',
      criadoEm: agora(),
      criadoPor: usuarioId,
    };
    if (produtoId) {
      pedido.itens = [{ produtoId, produtoNome, valorUnitario, quantidade, subtotal: total }];
    }
    await api.salvar('pedidos', pedido, usuarioId);
    return { ok: true, pedido };
  }

  async function atualizarPedido(api, usuarioId, corpo) {
    const id = textoObrigatorio(corpo && corpo.id, 'o pedido', 2, 80);
    const status = String(corpo.status || '').trim().toLowerCase();
    if (!STATUS_PEDIDO.includes(status)) throw new ErroValidacao('Status inválido.');

    const pedidos = await api.listar('pedidos', usuarioId);
    const pedido = pedidos.find((registro) => String(registro.id) === id);
    if (!pedido) throw new ErroValidacao('Pedido não encontrado.');

    pedido.status = status;
    pedido.atualizadoEm = agora();
    pedido.atualizadoPor = usuarioId;
    await api.salvar('pedidos', pedido, usuarioId);
    return { ok: true, pedido };
  }

  async function atualizarStatusEntrega(api, usuarioId, corpo) {
    const id = textoObrigatorio(corpo && corpo.id, 'o pedido', 2, 80);
    const entregaStatus = corpo.entregaStatus === undefined ? '' : String(corpo.entregaStatus || '').trim().toLowerCase();
    if (entregaStatus && !['pendente', 'entregue'].includes(entregaStatus)) throw new ErroValidacao('Situação de entrega inválida.');
    const pedidos = await api.listar('pedidos', usuarioId);
    const pedido = pedidos.find((registro) => String(registro.id) === id);
    if (!pedido) throw new ErroValidacao('Pedido não encontrado.');
    if (pedido.tipoEntrega !== 'entrega') throw new ErroValidacao('Este pedido não está marcado para entrega.');
    if (entregaStatus) pedido.entregaStatus = entregaStatus;
    if (corpo.entregador !== undefined) pedido.entregador = texto(corpo.entregador, 80);
    if (corpo.corEntregador !== undefined) {
      const cores = ['#2563eb', '#16a34a', '#dc2626', '#9333ea', '#ea580c', '#0891b2', '#be185d', '#475569'];
      const cor = String(corpo.corEntregador || '');
      if (!cores.includes(cor)) throw new ErroValidacao('Selecione uma cor válida para o entregador.');
      pedido.corEntregador = cor;
    }
    pedido.atualizadoEm = agora();
    pedido.atualizadoPor = usuarioId;
    await api.salvar('pedidos', pedido, usuarioId);
    return { ok: true, pedido };
  }

  async function salvarPedido(api, usuarioId, corpo) {
    if (!corpo) throw new ErroValidacao('Informe os dados do pedido.');
    const id = textoObrigatorio(corpo.id, 'o pedido', 2, 80);
    const dados = await lerColecoes(api, ['pedidos', 'clientes', 'produtos'], usuarioId);
    const existente = dados.pedidos.find((registro) => String(registro.id) === id);
    if (!existente) throw new ErroValidacao('Pedido não encontrado.');

    const clienteId = textoObrigatorio(corpo.clienteId, 'o cliente', 2, 80);
    const cliente = dados.clientes.find((registro) => String(registro.id) === clienteId);
    if (!cliente) throw new ErroValidacao('Cliente não encontrado.');

    let status = String(corpo.status || '').trim().toLowerCase();
    if (!STATUS_PEDIDO.includes(status)) status = 'pendente';

    const produtoId = texto(corpo.produtoId, 80);
    let produtoNome = '';
    let valorUnitario = 0;
    if (produtoId) {
      const produto = dados.produtos.find((registro) => String(registro.id) === produtoId);
      if (!produto) throw new ErroValidacao('Produto não encontrado.');
      produtoNome = String(produto.nome);
      valorUnitario = Number(produto.valor) || 0;
    } else {
      produtoNome = texto(corpo.produtoNome, 120);
    }

    let quantidade = 1;
    const bruta = numeroDe(corpo.quantidade);
    if (bruta !== null && bruta >= 1) quantidade = Math.floor(bruta);
    const total = arredondar(valorUnitario * quantidade);

    const pedido = Object.assign({}, existente, {
      clienteId: String(cliente.id),
      clienteNome: String(cliente.nome),
      produtoId,
      produtoNome,
      quantidade,
      valorUnitario,
      total,
      status,
      observacao: texto(corpo.observacao, 180),
      tipoEntrega: corpo.tipoEntrega === 'entrega' ? 'entrega' : 'retirada',
      localizacaoEntrega: texto(corpo.localizacaoEntrega, 500),
      atualizadoEm: agora(),
      atualizadoPor: usuarioId,
    });
    if (produtoId) {
      pedido.itens = [{ produtoId, produtoNome, valorUnitario, quantidade, subtotal: total }];
    }
    await api.salvar('pedidos', pedido, usuarioId);
    return { ok: true, pedido };
  }

  async function excluirPedido(api, usuarioId, corpo) {
    const id = textoObrigatorio(corpo && corpo.id, 'o pedido', 2, 80);
    const pedidos = await api.listar('pedidos', usuarioId);
    const pedido = pedidos.find((item) => String(item.id) === id);
    if (!pedido) throw new ErroValidacao('Pedido não encontrado ou já excluído.');
    // Impede que a sincronização automática recrie um pedido que o usuário excluiu.
    if (pedido.vendaId) {
      const vendas = await api.listar('vendas', usuarioId);
      const venda = vendas.find((item) => String(item.id) === String(pedido.vendaId));
      if (venda) {
        venda.pedidoExcluido = true;
        venda.atualizadoEm = agora();
        venda.atualizadoPor = usuarioId;
        await api.salvar('vendas', venda, usuarioId);
      }
    }
    await api.excluir('pedidos', id, usuarioId);
    return { ok: true };
  }

  async function listarEventosInfo(api, usuarioId) {
    const itens = await api.listar('eventos', usuarioId);
    return { ok: true, itens: ordenarDescricao(itens, 'atualizadoEm') };
  }

  async function salvarEventoInfo(api, usuarioId, corpo) {
    const nome = textoObrigatorio(corpo && corpo.nome, 'o nome do evento', 2, 120);
    const finalidade = texto(corpo && corpo.finalidade, 180);
    const existentes = await api.listar('eventos', usuarioId);
    const existente = existentes.find(
      (registro) => String(registro.nome || '').trim().toLowerCase() === nome.toLowerCase()
    );
    const registro = {
      id: existente ? String(existente.id) : novoId('evt'),
      nome,
      finalidade,
      criadoEm: existente ? String(existente.criadoEm || agora()) : agora(),
      criadoPor: existente ? String(existente.criadoPor || usuarioId) : usuarioId,
      atualizadoEm: agora(),
      atualizadoPor: usuarioId,
    };
    await api.salvar('eventos', registro, usuarioId);
    return { ok: true, evento: registro };
  }

  async function excluirEventoInfo(api, usuarioId, corpo) {
    const nome = textoObrigatorio(corpo && corpo.nome, 'o nome do evento', 2, 120);
    const chave = nome.trim().toLowerCase();
    const dados = await lerColecoes(api, ['eventos', 'vendas', 'recebimentos'], usuarioId);
    const vendasEvento = dados.vendas.filter((venda) => String(venda.evento || '').trim().toLowerCase() === chave);
    const idsVendas = new Set(vendasEvento.map((venda) => String(venda.id)));
    const recebimentosEvento = dados.recebimentos.filter((item) => idsVendas.has(String(item.vendaId)));
    for (const item of recebimentosEvento) await api.excluir('recebimentos', item.id, usuarioId);
    for (const venda of vendasEvento) await api.excluir('vendas', venda.id, usuarioId);
    const eventos = dados.eventos.filter((evento) => String(evento.nome || '').trim().toLowerCase() === chave);
    for (const evento of eventos) await api.excluir('eventos', evento.id, usuarioId);
    return { ok: true, vendasExcluidas: vendasEvento.length, recebimentosExcluidos: recebimentosEvento.length };
  }

  async function montarPainel(api, usuarioId) {
    const dados = await lerColecoes(api, ['vendas', 'recebimentos', 'clientes', 'produtos'], usuarioId);
    const vendas = comSituacao(dados.vendas, dados.recebimentos);
    return montarDashboard(vendas, dados.clientes, dados.produtos);
  }

  async function integridade(api, usuarioId) {
    const resumo = [];
    const problemas = [];
    for (const colecao of COLECOES) {
      const itens = await api.listar(colecao, usuarioId);
      const invalidos = itens.filter((item) => !item || typeof item !== 'object' || !item.id).length;
      if (invalidos > 0) problemas.push('A coleção ' + colecao + ' tem ' + invalidos + ' registro(s) inválido(s).');
      resumo.push({ colecao, registros: itens.length, status: invalidos > 0 ? 'alterado' : 'integro' });
    }
    return { ok: problemas.length === 0, problemas, colecoes: resumo, verificadoEm: agora() };
  }

  function campoCsv(valor) {
    return '"' + String(valor === null || valor === undefined ? '' : valor).replace(/"/g, '""') + '"';
  }

  function gerarPlanilhaCsv(vendas) {
    const linhas = [['Data', 'Evento', 'Cliente', 'Telefone', 'Itens', 'Total', 'Pagamento', 'Situacao', 'Vencimento', 'Recebido em']];
    for (const venda of vendas) {
      let situacao = 'Pago';
      if (String(venda.situacao) === 'a_receber') situacao = 'A receber';
      if (String(venda.situacao) === 'recebido') situacao = 'Recebido';
      linhas.push([
        venda.data,
        venda.evento,
        venda.clienteNome,
        venda.clienteTelefone,
        resumoItensVenda(venda.itens),
        Number(venda.total || 0).toFixed(2).replace('.', ','),
        venda.formaPagamento || venda.pagamento,
        situacao,
        venda.vencimento,
        venda.recebidoEm,
      ]);
    }
    return linhas.map((linha) => linha.map(campoCsv).join(';')).join('\r\n');
  }

  /* --------------------------------------------------------------- roteador */

  let banco = null;

  async function rotear(metodo, caminho, corpo, token) {
    const rota = metodo + ' ' + caminho;
    const publica = rota === 'GET /setup' || rota === 'POST /cadastro' || rota === 'POST /login';
    const usuario = await banco.usuario(token);
    if (!publica && !usuario) throw new ErroSessao('Sessão expirada. Entre novamente.');
    const usuarioId = usuario ? String(usuario.id) : '';
    if (usuario && usuario.status !== 'aprovado' && rota !== 'GET /eu') {
      throw new ErroValidacao(usuario.status === 'bloqueado'
        ? 'Seu acesso foi bloqueado. Procure um administrador da igreja.'
        : 'Sua conta foi criada e está aguardando aprovação de um administrador.');
    }
    if (usuario && usuario.status === 'aprovado' && usuario.papel === 'consulta' && metodo !== 'GET' && rota !== 'POST /logout') {
      throw new ErroValidacao('Sua conta tem permissão somente para consultar as informações.');
    }

    switch (rota) {
      case 'GET /setup':
        return { ok: true, primeiroAcesso: await banco.primeiroAcesso() };

      case 'POST /cadastro':
        return await banco.cadastrar(corpo && corpo.nome, corpo && corpo.email, corpo && corpo.senha);

      case 'POST /login':
        return await banco.entrar(corpo && corpo.email, corpo && corpo.senha);

      case 'POST /logout':
        await banco.sair(token, usuarioId);
        return { ok: true };

      case 'GET /eu':
        return { ok: true, usuario };

      case 'GET /usuarios':
        if (!usuario || usuario.papel !== 'administrador') throw new ErroValidacao('Apenas administradores podem gerenciar usuários.');
        return { ok: true, itens: await banco.listarUsuarios() };

      case 'POST /usuarios/gerenciar':
        if (!usuario || usuario.papel !== 'administrador') throw new ErroValidacao('Apenas administradores podem gerenciar usuários.');
        return await banco.gerenciarUsuario(corpo && corpo.id, corpo && corpo.status, corpo && corpo.papel);

      case 'POST /usuarios/excluir':
        if (!usuario || usuario.papel !== 'administrador' || !usuario.principal) throw new ErroValidacao('Somente o administrador principal pode excluir contas.');
        return await banco.excluirUsuario(corpo && corpo.id);

      case 'GET /produtos':
        return { ok: true, itens: await listarProdutos(banco, usuarioId) };

      case 'POST /produtos':
        return await criarProduto(banco, usuarioId, corpo);

      case 'POST /produtos/salvar':
        return await salvarProduto(banco, usuarioId, corpo);

      case 'POST /produtos/excluir':
        return await excluirProduto(banco, usuarioId, corpo);

      case 'GET /clientes':
        return { ok: true, itens: ordenarDescricao(await banco.listar('clientes', usuarioId), 'criadoEm') };

      case 'POST /clientes':
        return await criarCliente(banco, usuarioId, corpo);

      case 'POST /clientes/salvar':
        return await salvarCliente(banco, usuarioId, corpo);

      case 'POST /clientes/excluir':
        return await excluirCliente(banco, usuarioId, corpo);

      case 'GET /vendas': {
        const dados = await lerColecoes(banco, ['vendas', 'recebimentos'], usuarioId);
        return { ok: true, itens: ordenarDescricao(comSituacao(dados.vendas, dados.recebimentos), 'criadoEm') };
      }

      case 'POST /vendas':
        return await criarVenda(banco, usuarioId, corpo);

      case 'POST /vendas/salvar':
        return await salvarVenda(banco, usuarioId, corpo);

      case 'POST /vendas/excluir':
        return await excluirVenda(banco, usuarioId, corpo);

      case 'POST /receber':
        return await receberVenda(banco, usuarioId, corpo);

      case 'GET /pedidos':
        return { ok: true, itens: await listarPedidos(banco, usuarioId) };

      case 'POST /pedidos':
        return await criarPedido(banco, usuarioId, corpo);

      case 'POST /pedidos/salvar':
        return await salvarPedido(banco, usuarioId, corpo);

      case 'POST /pedidos/atualizar':
        return await atualizarPedido(banco, usuarioId, corpo);

      case 'POST /entregas/status':
        return await atualizarStatusEntrega(banco, usuarioId, corpo);

      case 'POST /pedidos/excluir':
        return await excluirPedido(banco, usuarioId, corpo);

      case 'GET /eventos':
        return await listarEventosInfo(banco, usuarioId);

      case 'POST /eventos/salvar':
        return await salvarEventoInfo(banco, usuarioId, corpo);

      case 'POST /eventos/excluir':
        if (!usuario || usuario.papel !== 'administrador') throw new ErroValidacao('Somente administradores podem excluir eventos.');
        return await excluirEventoInfo(banco, usuarioId, corpo);

      case 'GET /dashboard':
        return { ok: true, dashboard: await montarPainel(banco, usuarioId) };

      case 'GET /integridade':
        return { ok: true, integridade: await integridade(banco, usuarioId) };

      case 'GET /planilha/info': {
        const vendas = await banco.listar('vendas', usuarioId);
        return {
          ok: true,
          planilha: {
            caminho: banco.modo === 'nuvem' ? 'Banco na nuvem (Supabase)' : 'Este navegador (modo local)',
            existe: true,
            tamanho: JSON.stringify(vendas).length,
            atualizadoEm: agora(),
            modificadoEm: agora(),
            backups: 0,
            pastaBackups: 'não se aplica na nuvem',
          },
        };
      }

      case 'POST /planilha/atualizar':
        return { ok: true, atualizadoEm: agora() };

      default:
        throw new ErroRota('Recurso não encontrado.');
    }
  }

  async function atender(metodo, caminho, corpo, token) {
    try {
      if (metodo === 'GET' && caminho === '/planilha') {
        const usuario = await banco.usuario(token);
        if (!usuario) return respostaJson(401, { erro: 'Sessão expirada. Entre novamente.' });
        if (usuario.status !== 'aprovado') return respostaJson(403, { erro: 'Sua conta ainda não foi aprovada.' });
        if (usuario.papel === 'consulta') return respostaJson(403, { erro: 'Sua conta não tem permissão para exportar dados.' });
        const dados = await lerColecoes(banco, ['vendas', 'recebimentos'], String(usuario.id));
        const vendas = comSituacao(dados.vendas, dados.recebimentos);
        const csv = gerarPlanilhaCsv(vendas);
        return new Response('\uFEFF' + csv, {
          status: 200,
          headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store' },
        });
      }

      const dados = await rotear(metodo, caminho, corpo, token);
      return respostaJson(200, dados);
    } catch (erro) {
      if (erro instanceof ErroSessao) return respostaJson(401, { erro: erro.message });
      if (erro instanceof ErroValidacao) return respostaJson(400, { erro: erro.message });
      if (erro instanceof ErroRota) return respostaJson(404, { erro: erro.message });
      console.error('[nuvem]', erro);
      return respostaJson(500, { erro: erro && erro.message ? erro.message : 'Não foi possível concluir a operação.' });
    }
  }

  function respostaJson(status, dados) {
    return new Response(JSON.stringify(dados), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  function caminhoDeApi(entrada) {
    let endereco = '';
    if (typeof entrada === 'string') endereco = entrada;
    else if (entrada && typeof entrada.url === 'string') endereco = entrada.url;
    else return null;
    try {
      const alvo = new URL(endereco, location.href);
      if (alvo.origin !== location.origin) return null;
      if (alvo.pathname.indexOf('/api/') !== 0) return null;
      return alvo.pathname.slice(4);
    } catch (_) {
      return null;
    }
  }

  function tokenDe(init, entrada) {
    const cabecalhos = (init && init.headers) || (entrada && entrada.headers) || null;
    if (!cabecalhos) return '';
    if (typeof cabecalhos.get === 'function') {
      const valor = cabecalhos.get('Authorization');
      return valor ? String(valor).replace(/^Bearer\s+/i, '') : '';
    }
    if (Array.isArray(cabecalhos)) {
      for (const par of cabecalhos) {
        if (String(par[0]).toLowerCase() === 'authorization') return String(par[1]).replace(/^Bearer\s+/i, '');
      }
      return '';
    }
    if (typeof cabecalhos === 'object') {
      for (const chave of Object.keys(cabecalhos)) {
        if (chave.toLowerCase() === 'authorization') return String(cabecalhos[chave]).replace(/^Bearer\s+/i, '');
      }
    }
    return '';
  }

  /* ------------------------------------------------------------ configuração */

  function lerConfiguracao() {
    const arquivo = window.NUVEM_CONFIG || {};
    let config = arquivo;
    try {
      const salva = JSON.parse(localStorage.getItem(CHAVE_CONFIG) || 'null');
      const arquivoPronto = /^https?:\/\//i.test(String(arquivo.url || '').trim()) && String(arquivo.anonKey || '').trim().length > 20;
      // A configuração do arquivo (publicada junto com o site) tem prioridade.
      // O localStorage só é usado quando o arquivo ainda não foi configurado.
      if (!arquivoPronto && salva && salva.url && salva.anonKey) config = salva;
    } catch (_) {
      /* usa a configuração do arquivo */
    }
    const url = String(config.url || '').trim().replace(/\/+$/, '');
    const anonKey = String(config.anonKey || '').trim();
    return { url, anonKey, pronto: /^https?:\/\//i.test(url) && anonKey.length > 20 };
  }

  function salvarConfiguracao(url, anonKey) {
    const limpo = String(url || '').trim().replace(/\/+$/, '');
    const chave = String(anonKey || '').trim();
    if (!/^https?:\/\//i.test(limpo) || chave.length < 20) {
      throw new ErroValidacao('Confira a URL e a chave anon do Supabase.');
    }
    localStorage.setItem(CHAVE_CONFIG, JSON.stringify({ url: limpo, anonKey: chave }));
  }

  function abrirConfiguracao() {
    if (document.getElementById('nuvemConfiguracao')) return;
    const atual = lerConfiguracao();

    const caixa = document.createElement('div');
    caixa.id = 'nuvemConfiguracao';
    caixa.className = 'nuvem-config';
    caixa.innerHTML =
      '<form novalidate>' +
      '<h2>Conectar o banco na nuvem</h2>' +
      '<p>Cole os dois dados do seu projeto Supabase (Project Settings &gt; API). Depois rode o script <code>supabase/registros.sql</code> no SQL Editor.</p>' +
      '<div><label for="nuvemUrl">Project URL</label>' +
      '<input id="nuvemUrl" type="url" placeholder="https://xxxxxxxx.supabase.co" autocomplete="off"></div>' +
      '<div><label for="nuvemChave">anon public key</label>' +
      '<input id="nuvemChave" type="text" placeholder="eyJhbGciOi..." autocomplete="off"></div>' +
      '<p class="nuvem-config-erro" hidden></p>' +
      '<div class="nuvem-config-acoes">' +
      '<button class="botao botao-principal" type="submit">Salvar e recarregar</button>' +
      '<button class="botao botao-secundario" type="button" data-acao="fechar">Cancelar</button>' +
      '<button class="botao botao-secundario" type="button" data-acao="limpar">Remover configuração</button>' +
      '</div>' +
      '</form>';

    document.body.appendChild(caixa);
    const campoUrl = caixa.querySelector('#nuvemUrl');
    const campoChave = caixa.querySelector('#nuvemChave');
    const erro = caixa.querySelector('.nuvem-config-erro');
    campoUrl.value = atual.url;
    campoChave.value = atual.anonKey;

    caixa.addEventListener('click', (evento) => {
      if (evento.target === caixa) caixa.remove();
      const acao = evento.target && evento.target.dataset ? evento.target.dataset.acao : '';
      if (acao === 'fechar') caixa.remove();
      if (acao === 'limpar') {
        try {
          localStorage.removeItem(CHAVE_CONFIG);
        } catch (_) {
          /* nada */
        }
        location.reload();
      }
    });

    caixa.querySelector('form').addEventListener('submit', (evento) => {
      evento.preventDefault();
      try {
        salvarConfiguracao(campoUrl.value, campoChave.value);
        location.reload();
      } catch (falha) {
        erro.textContent = falha.message;
        erro.hidden = false;
      }
    });

    setTimeout(() => campoUrl.focus(), 60);
  }

  /* ---------------------------------------------------------------- avisos */

  function mostrarAviso(texto, acao) {
    if (document.getElementById('avisoNuvem')) return;
    const aviso = document.createElement('div');
    aviso.id = 'avisoNuvem';
    aviso.className = 'aviso-nuvem';
    aviso.setAttribute('role', 'status');

    const conteudo = document.createElement('span');
    conteudo.className = 'aviso-nuvem-texto';
    conteudo.textContent = texto;
    aviso.appendChild(conteudo);

    if (acao && acao.rotulo) {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'aviso-nuvem-acao';
      botao.textContent = acao.rotulo;
      botao.addEventListener('click', acao.clicar);
      aviso.appendChild(botao);
    }

    const fechar = document.createElement('button');
    fechar.type = 'button';
    fechar.className = 'aviso-nuvem-fechar';
    fechar.setAttribute('aria-label', 'Fechar aviso');
    fechar.textContent = '×';
    fechar.addEventListener('click', () => aviso.remove());
    aviso.appendChild(fechar);

    document.body.appendChild(aviso);
  }

  /* ------------------------------------------------------------------ start */

  const parametros = new URLSearchParams(location.search);
  const forcado = String(parametros.get('nuvem') || '').toLowerCase();
  const configuracao = lerConfiguracao();
  const host = location.hostname;
  const ehLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';

  let modo = null;
  if (location.protocol === 'file:') modo = null;
  else if (forcado === 'off') modo = null;
  else if (forcado === 'local') modo = 'local';
  else if (forcado === 'nuvem') modo = configuracao.pronto ? 'nuvem' : 'local';
  else if (ehLocal) modo = null;
  else if (configuracao.pronto) modo = 'nuvem';
  else modo = 'local';

  if (!modo) return;

  banco = modo === 'nuvem' ? criarApiNuvem(configuracao) : criarApiLocal();

  window.fetch = function (entrada, init) {
    const caminho = caminhoDeApi(entrada);
    if (!caminho) return fetchOriginal(entrada, init);
    const metodo = String((init && init.method) || (entrada && entrada.method) || 'GET').toUpperCase();
    let corpo = null;
    if (init && typeof init.body === 'string' && init.body) {
      try {
        corpo = JSON.parse(init.body);
      } catch (_) {
        corpo = {};
      }
    }
    const token = tokenDe(init, entrada);
    return atender(metodo, caminho, corpo, token);
  };

  window.VendaProNuvem = {
    modo,
    configuracao: lerConfiguracao,
    configurar: abrirConfiguracao,
    limparSessaoNuvem: function () {
      try {
        localStorage.removeItem(CHAVE_SESSAO);
      } catch (_) {
        /* nada */
      }
    },
  };

  if (modo === 'local' || modo === 'nuvem') {
    window.__nuvemArquivoExt = 'csv';
  }

  if (modo === 'local') {
    mostrarAviso('Modo local: os dados ficam salvos só neste aparelho. Para compartilhar entre celular e computador, conecte o banco na nuvem.', {
      rotulo: 'Conectar nuvem',
      clicar: abrirConfiguracao,
    });
  }

  if (String(parametros.get('config') || '') === '1') {
    abrirConfiguracao();
  }

  // Ajusta o texto da aba Planilha quando os dados estão na nuvem.
  if (modo === 'nuvem') {
    document.addEventListener('DOMContentLoaded', function () {
      const nota = document.querySelector('.grade-planilha .nota');
      if (nota) nota.textContent = 'No modo nuvem o arquivo é gerado no próprio navegador (CSV), com todos os dados salvos no banco online.';
    });
  }
})();
