'use strict';

/* ==========================================================================
   VendaPro — aplicacao (JavaScript sem dependencias)
   ========================================================================== */

const CHAVE_TOKEN = 'vendapro.token';
const CHAVE_EVENTO = 'vendapro.ultimoEvento';
const CHAVE_TEMA = 'vendapro.tema';

const estado = {
  token: sessionStorage.getItem(CHAVE_TOKEN) || '',
  usuario: null,
  usuarios: [],
  produtos: [],
  clientes: [],
  vendas: [],
  painel: null,
  itensVenda: [],
  visaoAtual: 'dashboard',
  filtroVendas: 'todas',
  buscaVendas: '',
  contaReceberAtual: null,
  produtoEditandoId: '',
  produtoFotoAtual: '',
  clienteEditandoId: '',
  vendaEditandoId: '',
  pedidoEditandoId: '',
  eventosInfo: [],
  fechamentoMes: '',
  buscaFechamento: '',
  eventoFechamento: '',
};

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const moedaCurta = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const numero = new Intl.NumberFormat('pt-BR');

const $ = (seletor, raiz = document) => raiz.querySelector(seletor);
const $$ = (seletor, raiz = document) => Array.from(raiz.querySelectorAll(seletor));

function criar(tag, atributos = {}, ...filhos) {
  const elemento = document.createElement(tag);
  for (const [chave, valor] of Object.entries(atributos)) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (chave === 'classe') elemento.className = valor;
    else if (chave === 'texto') elemento.textContent = valor;
    else if (chave.startsWith('on') && typeof valor === 'function') elemento.addEventListener(chave.slice(2), valor);
    else elemento.setAttribute(chave, valor === true ? '' : String(valor));
  }
  for (const filho of filhos.flat()) {
    if (filho === null || filho === undefined || filho === false) continue;
    elemento.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
  }
  return elemento;
}

function icone(nome) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icone');
  const uso = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  uso.setAttribute('href', '#i-' + nome);
  svg.append(uso);
  return svg;
}

function toast(mensagem, tipo = 'sucesso') {
  const area = $('#toasts');
  const alerta = tipo === 'erro' || tipo === 'aviso';
  const caixa = criar('div', { classe: 'toast ' + tipo, role: 'status' }, icone(alerta ? 'alerta' : 'ok'), criar('span', { texto: mensagem }));
  area.append(caixa);
  setTimeout(() => {
    caixa.classList.add('saindo');
    setTimeout(() => caixa.remove(), 220);
  }, 4200);
}

async function api(caminho, opcoes = {}) {
  const cabecalhos = { 'Content-Type': 'application/json' };
  if (estado.token) cabecalhos.Authorization = 'Bearer ' + estado.token;
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), 12000);
  let resposta;
  try {
    resposta = await fetch('/api' + caminho, {
      ...opcoes,
      cache: 'no-store',
      headers: { ...cabecalhos, ...(opcoes.headers || {}) },
      signal: controlador.signal,
    });
  } catch (_) {
    mostrarAvisoServidor();
    throw new Error(mensagemSemServidor());
  } finally {
    clearTimeout(temporizador);
  }
  let dados = {};
  try {
    dados = await resposta.json();
  } catch (_) {
    dados = {};
  }
  if (resposta.status === 401) {
    encerrarSessaoLocal();
    throw new Error(dados.erro || 'Sessão expirada. Entre novamente.');
  }
  if (!resposta.ok) throw new Error(dados.erro || 'Não foi possível concluir a operação.');
  return dados;
}

function mensagemSemServidor() {
  if (window.VendaProNuvem && window.VendaProNuvem.modo) {
    return 'Sem conexao com o banco na nuvem. Verifique sua internet e tente novamente.';
  }
  return 'Sem conexao com o servidor local. Abra o sistema pelo iniciar.bat e mantenha a janela preta aberta enquanto usa.';
}

function mostrarAvisoServidor() {
  const aviso = $('#avisoServidor');
  if (!aviso) return;
  if (window.VendaProNuvem && window.VendaProNuvem.modo === 'nuvem') {
    const titulo = aviso.querySelector('strong');
    const paragrafos = aviso.querySelectorAll('p');
    if (titulo) titulo.textContent = 'Sem conexao com o banco na nuvem';
    if (paragrafos[0]) paragrafos[0].textContent = 'Nao foi possivel conectar ao banco de dados. Verifique sua internet e tente novamente.';
    if (paragrafos[1]) paragrafos[1].innerHTML = 'Se o problema continuar, abra o link oficial: <a href="https://sistema-financeiro-da-igrejaibi-app.vercel.app/">sistema-financeiro-da-igrejaibi-app.vercel.app</a>.';
  } else if (window.VendaProNuvem && window.VendaProNuvem.modo === 'local') {
    const titulo = aviso.querySelector('strong');
    const paragrafos = aviso.querySelectorAll('p');
    if (titulo) titulo.textContent = 'Nao foi possivel iniciar o modo local';
    if (paragrafos[0]) paragrafos[0].textContent = 'O sistema nao conseguiu carregar os dados neste navegador. Tente recarregar a pagina.';
    if (paragrafos[1]) paragrafos[1].textContent = '';
  }
  aviso.hidden = false;
}
/* ------------------------------------------------------------------- tema -- */

function temaAtual() {
  return document.documentElement.getAttribute('data-tema') === 'escuro' ? 'escuro' : 'claro';
}

function aplicarTema(tema) {
  const escolhido = tema === 'escuro' ? 'escuro' : 'claro';
  document.documentElement.setAttribute('data-tema', escolhido);
  try {
    localStorage.setItem(CHAVE_TEMA, escolhido);
  } catch (_) {
    /* armazenamento indisponível: tema vale só nesta página */
  }

  const botao = $('#botaoTema');
  if (!botao) return;
  const escuro = escolhido === 'escuro';
  const rotulo = escuro ? 'Modo claro' : 'Modo escuro';
  const uso = botao.querySelector('use');
  if (uso) uso.setAttribute('href', escuro ? '#i-sol' : '#i-lua');
  botao.querySelector('.rotulo-tema').textContent = rotulo;
  botao.title = rotulo;
  botao.setAttribute('aria-label', rotulo);
  botao.setAttribute('aria-pressed', escuro ? 'true' : 'false');
}

function alternarTema() {
  aplicarTema(temaAtual() === 'escuro' ? 'claro' : 'escuro');
}

/* ------------------------------------------------------------- formatos -- */

function formatarData(dataIso) {
  if (!dataIso) return '—';
  const partes = String(dataIso).slice(0, 10).split('-');
  if (partes.length !== 3) return dataIso;
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function formatarDataHora(dataIso) {
  if (!dataIso) return '—';
  const data = new Date(dataIso);
  if (Number.isNaN(data.getTime())) return dataIso;
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function formatarTelefone(digitos) {
  const limpo = String(digitos || '').replace(/\D/g, '');
  if (limpo.length === 11) return `(${limpo.slice(0, 2)}) ${limpo.slice(2, 7)}-${limpo.slice(7)}`;
  if (limpo.length === 10) return `(${limpo.slice(0, 2)}) ${limpo.slice(2, 6)}-${limpo.slice(6)}`;
  return digitos || '—';
}

function formatarTamanho(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

function iniciais(nome) {
  const partes = String(nome || 'V').trim().split(/\s+/);
  if (partes.length === 1) return partes[0].slice(0, 1);
  return (partes[0].slice(0, 1) + partes[partes.length - 1].slice(0, 1)).toUpperCase();
}

function hojeIso() {
  const agora = new Date();
  const local = new Date(agora.getTime() - agora.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function dataParaIso(data) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function somarDias(dataIso, dias) {
  const base = dataIso ? new Date(dataIso + 'T00:00:00') : new Date();
  if (Number.isNaN(base.getTime())) return hojeIso();
  base.setDate(base.getDate() + dias);
  return dataParaIso(base);
}

function descricaoPrazo(dias) {
  const valor = Number(dias);
  if (!Number.isFinite(valor)) return '';
  if (valor < 0) return `${numero.format(-valor)} dia(s) em atraso`;
  if (valor === 0) return 'vence hoje';
  if (valor === 1) return 'vence amanhã';
  return `vence em ${numero.format(valor)} dias`;
}

function situacaoDaVenda(venda) {
  if (venda.situacao === 'recebido') return { classe: 'recebido', texto: 'Recebido' };
  if (venda.situacao === 'a_receber') return { classe: 'pendente', texto: 'Aguardando pagamento' };
  return { classe: 'pago', texto: 'Pago' };
}

function seloSituacao(venda) {
  const situacao = situacaoDaVenda(venda);
  return criar('span', { classe: 'selo-situacao ' + situacao.classe, texto: situacao.texto });
}

function nomeDia(dataIso) {
  const data = new Date(dataIso + 'T12:00:00');
  return data.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
}

/* ---------------------------------------------------------------- sessão -- */

function encerrarSessaoLocal() {
  estado.token = '';
  estado.usuario = null;
  estado.itensVenda = [];
  sessionStorage.removeItem(CHAVE_TOKEN);
  localStorage.removeItem(CHAVE_TOKEN);
  mostrarAutenticacao();
}

function mostrarAutenticacao() {
  $('#telaAguardando').hidden = true;
  $('#telaSistema').hidden = true;
  $('#telaAutenticacao').hidden = false;
  alternarFormulario('login');
  $('#loginSenha').value = '';
  $('#cadastroSenha').value = '';
  $('#cadastroConfirmar').value = '';
  $$('.olho').forEach((botao) => {
    const campo = document.getElementById(botao.dataset.alvo);
    if (campo) campo.type = 'password';
    botao.classList.remove('visivel');
    botao.setAttribute('aria-label', 'Mostrar senha');
    botao.title = 'Mostrar senha';
    const uso = botao.querySelector('use');
    if (uso) uso.setAttribute('href', '#i-olho');
  });
}

function aplicarPermissoesInterface() {
  const somenteConsulta = estado.usuario?.papel === 'consulta';
  const tela = $('#telaSistema');
  if (!tela) return;
  tela.classList.toggle('somente-consulta', somenteConsulta);
  // Mantém os controles visíveis; a tentativa de alteração é explicada ao usuário.
  tela.querySelectorAll('input, select, textarea').forEach((campo) => {
    campo.readOnly = false;
    campo.disabled = false;
    campo.setAttribute('aria-readonly', somenteConsulta ? 'true' : 'false');
  });
}

function avisarPermissaoConsulta(evento) {
  if (estado.usuario?.papel !== 'consulta') return;
  const alvo = evento.target instanceof Element ? evento.target : null;
  if (!alvo) return;
  const botao = alvo.closest('button, input[type="submit"], [role="button"]');
  if (!botao || !$('#telaSistema')?.contains(botao)) return;
  if (botao.closest('.navegacao') || botao.id === 'botaoSair' ||
      botao.id === 'botaoAtualizar' || botao.id === 'botaoTema' ||
      botao.id === 'botaoMenu' || botao.id === 'botaoSairAguardando') return;
  const rotulo = (botao.innerText || botao.value || botao.getAttribute('aria-label') || '').trim().toLocaleLowerCase('pt-BR');
  const permitido = /^(atualizar|atualizar dados|atualizar lista|ver detalhes|imprimir|imprimir dados|fechar|cancelar|voltar|modo escuro|modo claro|abrir menu)$/.test(rotulo);
  const acaoDeEscrita = botao.matches('.acao, .acao-perigo, [data-acao-escrita], [data-salvar-usuario], [data-excluir-usuario]') ||
    botao.type === 'submit' || /salvar|editar|excluir|apagar|remover|cadastrar|adicionar|registrar|nova venda|nova compra|receber|confirmar|finalizar|baixar estoque|devolver/.test(rotulo);
  if (!acaoDeEscrita || permitido) return;
  evento.preventDefault();
  evento.stopImmediatePropagation();
  toast('Você não pode alterar ou excluir dados porque sua conta tem permissão somente para consultar. Solicite a um administrador que altere sua permissão.', 'aviso');
}


function podeGerenciarUsuarios() {
  const papel = String(estado.usuario?.papel || '').trim().toLocaleLowerCase('pt-BR');
  return ['administrador', 'admin', 'administrador principal'].includes(papel) ||
    estado.usuario?.principal === true || String(estado.usuario?.principal || '').toLowerCase() === 'true';
}

function mostrarSistema() {
  $('#telaAguardando').hidden = true;
  $('#telaAutenticacao').hidden = true;
  const navUsuarios = $('#navUsuarios');
  if (navUsuarios) navUsuarios.hidden = !podeGerenciarUsuarios();
  $('#telaSistema').classList.toggle('somente-consulta', estado.usuario?.papel === 'consulta');
  aplicarPermissoesInterface();
  $('#telaSistema').hidden = false;
  const nome = estado.usuario?.nome || 'Usuário';
  $('#usuarioNome').textContent = nome;
  $('#usuarioEmail').textContent = estado.usuario?.email || '';
  $('#usuarioAvatar').textContent = iniciais(nome);
  irPara(estado.visaoAtual || 'dashboard');
}

function alternarFormulario(qual) {
  const login = $('#formLogin');
  const cadastro = $('#formCadastro');
  const paraLogin = qual === 'login';
  login.hidden = !paraLogin;
  cadastro.hidden = paraLogin;
  $('#erroLogin').hidden = true;
  $('#erroCadastro').hidden = true;
  const foco = paraLogin ? $('#loginEmail') : $('#cadastroNome');
  setTimeout(() => foco?.focus(), 60);
}

function mostrarErro(id, mensagem) {
  const elemento = $(id);
  elemento.textContent = mensagem;
  elemento.hidden = false;
}

function ocupado(botao, texto) {
  if (!botao) return;
  botao.disabled = true;
  if (!botao.dataset.textoOriginal) botao.dataset.textoOriginal = botao.textContent;
  botao.textContent = texto;
}

function liberar(botao) {
  if (!botao) return;
  botao.disabled = false;
  if (botao.dataset.textoOriginal) botao.textContent = botao.dataset.textoOriginal;
}

async function entrarNoSistema(dados) {
  estado.token = dados.token;
  estado.usuario = dados.usuario;
  sessionStorage.setItem(CHAVE_TOKEN, dados.token);
  localStorage.removeItem(CHAVE_TOKEN);
  const statusAcesso = String(dados.usuario?.status || 'pendente').trim().toLowerCase();
  if (statusAcesso !== 'aprovado') {
    // Nunca exibe o painel nem carrega dados enquanto a conta não estiver aprovada.
    $('#telaSistema').hidden = true;
    $('#telaAutenticacao').hidden = true;
    $('#telaAguardando').hidden = false;
    const bloqueado = statusAcesso === 'bloqueado';
    $('#tituloAguardando').textContent = bloqueado ? 'Acesso bloqueado' : 'Aguarde a confirmação do administrador';
    $('#textoAguardando').textContent = bloqueado
      ? 'Seu acesso ao sistema foi bloqueado. Procure um administrador da IB Shalom.'
      : 'Sua conta foi criada e seu login foi realizado. O acesso ao sistema será liberado assim que um administrador da IB Shalom aprovar seu cadastro. Enquanto isso, você não poderá visualizar o dashboard nem consultar ou alterar os dados.';
    return;
  }
  mostrarSistema();
  try {
    await carregarDados();
  } catch (erro) {
    toast(erro.message, 'erro');
  }
}

/* ------------------------------------------------------------ carregamento -- */

async function carregarDados() {
  // Busca todas as coleções ao mesmo tempo para reduzir a espera, especialmente no celular.
  const [produtos, clientes, vendas, painel, pedidos, eventos] = await Promise.all([
    api('/produtos'),
    api('/clientes'),
    api('/vendas'),
    api('/dashboard'),
    api('/pedidos'),
    api('/eventos').catch(() => ({ itens: lerFinalidadesLocais() })),
  ]);
  estado.produtos = produtos.itens || [];
  estado.clientes = clientes.itens || [];
  estado.vendas = vendas.itens || [];
  estado.painel = painel.dashboard;
  estado.pedidos = pedidos.itens || [];
  estado.eventosInfo = eventos.itens || [];
  atualizarSeletores();
  atualizarEventos();
  renderizarTudo();
}

function atualizarEventos() {
  const lista = $('#listaEventos');
  const campo = $('#vendaEvento');
  if (!lista || !campo) return;

  const nomes = [];
  for (const venda of estado.vendas) {
    const nome = String(venda.evento || '').trim();
    if (nome && !nomes.includes(nome)) nomes.push(nome);
  }

  lista.textContent = '';
  for (const nome of nomes) lista.append(criar('option', { value: nome }));

  if (!campo.value) campo.value = localStorage.getItem(CHAVE_EVENTO) || '';
}

/* --------------------------------------------------------------- navegação -- */

const titulos = {
  dashboard: ['Dashboard', 'Visão geral do faturamento da igreja.'],
  produtos: ['Produtos', 'Cadastre, edite e organize os produtos.'],
  estoque: ['Estoque', 'Acompanhe a quantidade disponível de cada produto.'],
  vendas: ['Vendas', 'Cada venda vinculada ao evento da igreja.'],
  clientes: ['Clientes', 'Contatos e localizações para atendimento.'],
  pedidos: ['Pedidos', 'Acompanhe o status dos pedidos de preparo.'],
  entregas: ['Entregas', 'Pedidos que precisam chegar até os clientes.'],
  fechamento: ['Fechamento de eventos', 'Faturamento por evento, mês, dia e semana, quem vendeu e quem ainda deve.'],
  planilha: ['Planilha', 'Excel automático, backups e verificação de integridade.'],
  usuarios: ['Usuários', 'Gerencie as contas e as permissões de acesso à IB Shalom.'],
};

function abrirMenuMobile() {
  document.body.classList.add('menu-aberto');
  const botao = $('#botaoMenu');
  if (botao) botao.setAttribute('aria-expanded', 'true');
  const overlay = $('#menuOverlay');
  if (overlay) overlay.hidden = false;
}

function fecharMenuMobile() {
  document.body.classList.remove('menu-aberto');
  const botao = $('#botaoMenu');
  if (botao) botao.setAttribute('aria-expanded', 'false');
  const overlay = $('#menuOverlay');
  if (overlay) overlay.hidden = true;
}

function alternarMenuMobile() {
  if (document.body.classList.contains('menu-aberto')) fecharMenuMobile();
  else abrirMenuMobile();
}

function irPara(visao) {
  if (!titulos[visao]) visao = 'dashboard';
  if (visao === 'usuarios' && !podeGerenciarUsuarios()) visao = 'dashboard';
  estado.visaoAtual = visao;

  $$('.nav-item').forEach((botao) => {
    botao.classList.toggle('ativo', botao.dataset.visao === visao);
  });
  $$('.visao').forEach((secao) => {
    secao.hidden = secao.dataset.visao !== visao;
  });

  const [titulo, subtitulo] = titulos[visao];
  $('#tituloPagina').textContent = titulo;
  $('#subtituloPagina').textContent = subtitulo;
  fecharMenuMobile();

  if (visao === 'planilha') {
    carregarInfoPlanilha();
    verificarIntegridade();
  }
  if (visao === 'vendas' || visao === 'pedidos') atualizarSeletores();
  if (visao === 'entregas') renderizarEntregas();
  if (visao === 'usuarios') carregarUsuarios();
}

/* ---------------------------------------------------------------- render -- */

function renderizarTudo() {
  renderizarPeriodos();
  renderizarMetricas();
  renderizarGrafico();
  renderizarTopProdutos();
  renderizarFormasPagamento();
  renderizarContasReceber();
  renderizarEventos();
  renderizarUltimasVendas();
  renderizarFechamento();
  renderizarPedidos();
  renderizarEntregas();
  renderizarProdutos();
  renderizarEstoque();
  renderizarVendas();
  renderizarClientes();
  renderizarItensVenda();
  aplicarPermissoesInterface();
}

function renderizarPeriodos() {
  const area = $('#periodos');
  if (!area) return;
  area.textContent = '';
  const painel = estado.painel;
  const periodos = painel?.periodos;
  if (!periodos) return;

  const totalPago = {
    vendas: painel.vendasPagas || 0,
    itens: painel.itensVendidos || 0,
    total: painel.faturamento || 0,
  };

  const cartoes = [
    { chave: 'total', rotulo: 'Faturamento total', icone: 'carrinho',
      cor: 'azul', destaque: true },
    { chave: 'semana', rotulo: 'Esta semana', icone: 'calendario' },
    { chave: 'mes', rotulo: 'Este mês', icone: 'calendario' },
    { chave: 'ano', rotulo: 'Este ano', icone: 'calendario' },
  ];

  for (const cartao of cartoes) {
    const dados = cartao.chave === 'total'
      ? totalPago
      : (periodos[cartao.chave] || { vendas: 0, itens: 0, total: 0 });
    area.append(
      criar('article', { classe: 'periodo' + (cartao.destaque ? ' destaque' : '') },
        criar('p', { classe: 'periodo-rotulo' }, icone(cartao.icone), cartao.rotulo),
        criar('p', { classe: 'periodo-valor', texto: moeda.format(dados.total || 0) }),
        criar('p', {
          classe: 'periodo-dica',
          texto: `${numero.format(dados.vendas || 0)} venda(s) paga(s) • ${numero.format(dados.itens || 0)} item(ns)`,
        })
      )
    );
  }
}

function renderizarFormasPagamento() {
  const area = $('#formasPagamento');
  if (!area) return;
  area.textContent = '';
  const itens = estado.painel?.porFormaPagamento || [];
  if (!itens.length) {
    area.append(criar('p', { classe: 'vazio', texto: 'Nenhuma venda paga ainda. As formas de pagamento aparecem após o recebimento.' }));
    return;
  }

  const total = itens.reduce((soma, item) => soma + Number(item.total || 0), 0);
  for (const item of itens) {
    const percentual = total > 0 ? Math.round((item.total / total) * 100) : 0;
    const barra = criar('span', { classe: 'forma-preenchimento' });
    barra.style.width = Math.max(percentual, 3) + '%';

    area.append(
      criar('div', { classe: 'forma-item' },
        criar('div', { classe: 'forma-topo' },
          criar('strong', { texto: item.nome }),
          criar('span', { texto: moeda.format(item.total) })
        ),
        criar('div', { classe: 'forma-barra' }, barra),
        criar('span', { classe: 'forma-detalhe', texto: `${numero.format(item.vendas)} venda(s) • ${percentual}% do total` })
      )
    );
  }
}

function renderizarContasReceber() {
  const tbody = $('#tabelaContasReceber');
  if (!tbody) return;
  tbody.textContent = '';

  const painel = estado.painel;
  if (!painel) return;
  const aReceber = painel.aReceber || { total: 0, quantidade: 0, vencidas: 0, vencendoHoje: 0 };
  const resumo = $('#resumoReceber');

  if (!aReceber.quantidade) {
    if (resumo) resumo.textContent = 'Nenhum pagamento pendente: tudo recebido.';
  } else {
    let texto = `${numero.format(aReceber.quantidade)} conta(s) • ${moeda.format(aReceber.total)} aguardando pagamento`;
    if (aReceber.vencidas) texto += ` • ${numero.format(aReceber.vencidas)} vencida(s)`;
    if (aReceber.vencendoHoje) texto += ` • ${numero.format(aReceber.vencendoHoje)} vencendo hoje`;
    if (resumo) resumo.textContent = texto;
  }

  const contas = painel.contasReceber || [];
  if (!contas.length) {
    tabelaVazia(tbody, 5, 'Nenhuma conta a receber. Todas as vendas estão pagas.');
    return;
  }

  const rotulos = { vencida: 'Vencida', vence_hoje: 'Vence hoje', a_vencer: 'A vencer' };
  const classes = { vencida: 'vencida', vence_hoje: 'hoje', a_vencer: 'avencer' };

  for (const conta of contas) {
    const classe = classes[conta.situacao] || 'avencer';
    const rotulo = rotulos[conta.situacao] || 'A vencer';
    tbody.append(
      criar('tr', {},
        criar('td', {}, criar('div', { classe: 'celula-principal' },
          criar('strong', { texto: conta.clienteNome || '—' }),
          criar('span', { texto: conta.evento || 'Sem evento' })
        )),
        criar('td', {}, criar('div', { classe: 'celula-principal' },
          criar('strong', { texto: formatarData(conta.vencimento) }),
          criar('span', { texto: descricaoPrazo(conta.diasRestantes) })
        )),
        criar('td', { classe: 'alinhar-direita', texto: moeda.format(conta.total) }),
        criar('td', {}, criar('span', { classe: 'selo-situacao ' + classe, texto: rotulo })),
        criar('td', { classe: 'alinhar-direita' },
          criar('button', {
            classe: 'botao botao-mini',
            type: 'button',
            onclick: () => abrirReceber(conta),
          }, 'Receber')
        )
      )
    );
  }
}

function renderizarMetricas() {
  const painel = estado.painel;
  const area = $('#metricas');
  area.textContent = '';
  if (!painel) return;

  const cartoes = [
    {
      rotulo: 'Aguardando pagamento',
      valor: moeda.format(painel.aReceber?.total || 0),
      dica: painel.aReceber?.quantidade
        ? `${numero.format(painel.aReceber.quantidade)} conta(s) • ${numero.format(painel.aReceber.vencidas || 0)} vencida(s)`
        : 'nenhum pagamento pendente',
      icone: 'relogio',
      cor: 'laranja',
    },
    {
      rotulo: 'Vendas realizadas',
      valor: numero.format(painel.vendas || 0),
      dica: `${numero.format(painel.vendasPagas || 0)} paga(s) • ${numero.format(painel.aReceber?.quantidade || 0)} a receber`,
      icone: 'carrinho',
    },
    {
      rotulo: 'Ticket médio',
      valor: moeda.format(painel.ticketMedio || 0),
      dica: 'valor médio por venda paga',
      icone: 'grade',
      cor: 'roxo',
    },
    {
      rotulo: 'Clientes',
      valor: numero.format(painel.clientes || 0),
      dica: `${numero.format(painel.produtos || 0)} produtos cadastrados`,
      icone: 'pessoas',
      cor: 'verde',
    },
  ];

  for (const cartao of cartoes) {
    area.append(
      criar('article', { classe: 'metrica metrica-' + cartao.cor + (cartao.destaque ? ' destaque' : '') },
        criar('p', { classe: 'metrica-rotulo' }, icone(cartao.icone), cartao.rotulo),
        criar('p', { classe: 'metrica-valor', texto: cartao.valor }),
        criar('p', { classe: 'metrica-dica', texto: cartao.dica })
      )
    );
  }
}

function renderizarGrafico() {
  const area = $('#grafico');
  if (!area) return;
  area.textContent = '';
  const seletorMes = $('#graficoMes');
  const hoje = hojeIso();
  if (seletorMes && !seletorMes.value) seletorMes.value = hoje.slice(0, 7);
  const mesSelecionado = seletorMes?.value || hoje.slice(0, 7);
  const [ano, mes] = mesSelecionado.split('-').map(Number);
  if (!ano || !mes) return;
  const totaisPorDia = new Map();
  for (const venda of (estado.vendas || [])) {
    if (!(venda.situacao === 'pago' || venda.situacao === 'recebido')) continue;
    const data = String(venda.data || '').slice(0, 10);
    if (!data || data.slice(0, 7) !== mesSelecionado) continue;
    totaisPorDia.set(data, (totaisPorDia.get(data) || 0) + Number(venda.total || 0));
  }
  const quantidadeDias = new Date(ano, mes, 0).getDate();
  const porDia = Array.from({ length: quantidadeDias }, (_, indice) => {
    const dia = String(indice + 1).padStart(2, '0');
    const data = mesSelecionado + '-' + dia;
    return { data, total: totaisPorDia.get(data) || 0 };
  });
  const totalMes = porDia.reduce((soma, dia) => soma + dia.total, 0);
  const maior = Math.max(...porDia.map((dia) => dia.total), 1);
  const ns = 'http://www.w3.org/2000/svg';
  const largura = 900, altura = 270;
  const margem = { topo: 24, direita: 22, baixo: 42, esquerda: 76 };
  const larguraUtil = largura - margem.esquerda - margem.direita;
  const alturaUtil = altura - margem.topo - margem.baixo;
  const x = (indice) => margem.esquerda + (quantidadeDias === 1 ? larguraUtil / 2 : indice * larguraUtil / (quantidadeDias - 1));
  const y = (valor) => margem.topo + alturaUtil - (valor / maior) * alturaUtil;
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + largura + ' ' + altura);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Faturamento diário de ' + String(mes).padStart(2, '0') + '/' + ano);
  svg.setAttribute('preserveAspectRatio', 'none');
  const criarSvg = (tag, atributos = {}) => {
    const el = document.createElementNS(ns, tag);
    for (const [chave, valor] of Object.entries(atributos)) el.setAttribute(chave, String(valor));
    return el;
  };
  for (let i = 0; i <= 4; i++) {
    const valor = maior * (4 - i) / 4;
    const yy = margem.topo + alturaUtil * i / 4;
    svg.append(criarSvg('line', { x1: margem.esquerda, y1: yy, x2: largura - margem.direita, y2: yy, class: 'linha-grade-grafico' }));
    const texto = criarSvg('text', { x: margem.esquerda - 10, y: yy + 4, 'text-anchor': 'end', class: 'texto-eixo-grafico' });
    texto.textContent = moedaCurta.format(valor);
    svg.append(texto);
  }
  const pontos = porDia.map((dia, indice) => x(indice) + ',' + y(dia.total)).join(' ');
  svg.append(criarSvg('polyline', { points: pontos, class: 'linha-faturamento-grafico' }));
  porDia.forEach((dia, indice) => {
    const cx = x(indice), cy = y(dia.total);
    const grupo = criarSvg('g', { class: 'ponto-faturamento-grafico' });
    const circulo = criarSvg('circle', { cx, cy, r: dia.total > 0 ? 5 : 3, class: dia.total > 0 ? 'ponto-com-venda' : 'ponto-sem-venda' });
    const dica = criarSvg('title');
    dica.textContent = formatarData(dia.data) + ' — ' + moeda.format(dia.total);
    circulo.append(dica); grupo.append(circulo); svg.append(grupo);
    const diaNumero = indice + 1;
    if (diaNumero === 1 || diaNumero % 5 === 0 || diaNumero === quantidadeDias || dia.data === hoje) {
      const rotulo = criarSvg('text', { x: cx, y: altura - 14, 'text-anchor': 'middle', class: 'texto-eixo-grafico' });
      rotulo.textContent = String(diaNumero); svg.append(rotulo);
    }
  });
  const guia = criarSvg('line', { x1: margem.esquerda, y1: margem.topo, x2: margem.esquerda, y2: altura - margem.baixo, class: 'guia-interacao-grafico', opacity: 0 });
  const destaque = criarSvg('circle', { cx: margem.esquerda, cy: margem.topo, r: 8, class: 'destaque-interacao-grafico', opacity: 0 });
  svg.append(guia, destaque);
  const dicaInterativa = criar('div', { classe: 'dica-interativa-grafico', role: 'status', 'aria-live': 'polite', hidden: true });
  area.append(svg, dicaInterativa);
  const mostrarDia = (evento) => {
    const retangulo = svg.getBoundingClientRect();
    if (!retangulo.width || !retangulo.height) return;
    const posicaoX = (evento.clientX - retangulo.left) / retangulo.width * largura;
    const indice = Math.max(0, Math.min(quantidadeDias - 1, Math.round((posicaoX - margem.esquerda) / larguraUtil * (quantidadeDias - 1))));
    const dia = porDia[indice];
    const cx = x(indice), cy = y(dia.total);
    guia.setAttribute('x1', cx); guia.setAttribute('x2', cx);
    guia.setAttribute('opacity', '1');
    destaque.setAttribute('cx', cx); destaque.setAttribute('cy', cy);
    destaque.setAttribute('opacity', '1');
    dicaInterativa.textContent = formatarData(dia.data) + ' · ' + moeda.format(dia.total);
    dicaInterativa.hidden = false;
    const esquerda = Math.max(8, Math.min(retangulo.width - 170, (cx / largura) * retangulo.width - 85));
    const topo = Math.max(4, Math.min(retangulo.height - 48, (cy / altura) * retangulo.height - 54));
    dicaInterativa.style.left = esquerda + 'px';
    dicaInterativa.style.top = topo + 'px';
  };
  const ocultarDia = () => {
    dicaInterativa.hidden = true;
    guia.setAttribute('opacity', '0');
    destaque.setAttribute('opacity', '0');
  };
  svg.addEventListener('pointermove', mostrarDia);
  svg.addEventListener('pointerdown', mostrarDia);
  svg.addEventListener('pointerleave', ocultarDia);
  svg.addEventListener('pointercancel', ocultarDia);
  $('#resumoPeriodo').textContent = moeda.format(totalMes) + ' em ' + String(mes).padStart(2, '0') + '/' + ano;
}
function renderizarTopProdutos() {
  const area = $('#topProdutos');
  area.textContent = '';
  const itens = estado.painel?.topProdutos || [];
  if (!itens.length) {
    area.append(criar('p', { classe: 'vazio', texto: 'Nenhuma venda paga ainda. Os produtos aparecem aqui depois do recebimento.' }));
    return;
  }
  itens.forEach((item, indice) => {
    const produto = estado.produtos.find((p) => String(p.id) === String(item.id));
    const foto = miniaturaProduto(produto || { nome: item.nome });
    foto.classList.add('ranking-foto');
    area.append(
      criar('div', { classe: 'ranking-item' },
        foto,
        criar('div', { classe: 'ranking-dados' },
          criar('strong', { texto: item.nome }),
          criar('span', { texto: `${numero.format(item.quantidade)} unidade(s) vendida(s)` })
        ),
        criar('span', { classe: 'ranking-total', texto: moeda.format(item.total) })
      )
    );
  });
}

function tabelaVazia(tbody, colspan, mensagem) {
  tbody.append(criar('tr', {}, criar('td', { classe: 'vazio', colspan: colspan }, mensagem)));
}

function renderizarEventos() {
  const tbody = $('#tabelaEventos');
  if (!tbody) return;
  tbody.textContent = '';
  const itens = estado.painel?.porEvento || [];
  if (!itens.length) {
    tabelaVazia(tbody, 4, 'Nenhuma venda paga registrada ainda. Registre uma venda e confirme o recebimento.');
    return;
  }
  for (const item of itens) {
    tbody.append(
      criar('tr', {},
        criar('td', {}, criar('strong', { texto: item.nome })),
        criar('td', { classe: 'alinhar-direita', texto: numero.format(item.vendas) }),
        criar('td', { classe: 'alinhar-direita', texto: numero.format(item.itens) }),
        criar('td', { classe: 'alinhar-direita', texto: moeda.format(item.total) })
      )
    );
  }
}

/* --------------------------------------------------- fechamento de eventos -- */

const CHAVE_FINALIDADES = 'vendapro.finalidadesEventos';

function lerFinalidadesLocais() {
  try {
    const mapa = JSON.parse(localStorage.getItem(CHAVE_FINALIDADES) || '{}');
    return Object.entries(mapa).map(([nome, finalidade]) => ({ nome, finalidade }));
  } catch (_) {
    return [];
  }
}

function salvarFinalidadeLocal(nome, finalidade) {
  try {
    const mapa = JSON.parse(localStorage.getItem(CHAVE_FINALIDADES) || '{}');
    mapa[nome] = finalidade;
    localStorage.setItem(CHAVE_FINALIDADES, JSON.stringify(mapa));
  } catch (_) {
    /* armazenamento indisponível */
  }
}

function finalidadeDoEvento(nome) {
  const alvo = String(nome || '').trim().toLowerCase();
  const achado = (estado.eventosInfo || []).find((e) => String(e.nome || '').trim().toLowerCase() === alvo);
  if (achado && String(achado.finalidade || '').trim()) return String(achado.finalidade).trim();
  const venda = (estado.vendas || []).find((v) => String(v.evento || '').trim().toLowerCase() === alvo && String(v.finalidade || '').trim());
  return venda ? String(venda.finalidade).trim() : '';
}

function competenciaDe(dataIso) {
  return dataIso ? String(dataIso).slice(0, 7) : '';
}

function rotuloMes(competencia) {
  const partes = String(competencia || '').split('-');
  if (partes.length !== 2) return competencia || '—';
  const data = new Date(Number(partes[0]), Number(partes[1]) - 1, 15, 12);
  const texto = data.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function semanaDe(dataIso) {
  const base = new Date(String(dataIso || '').slice(0, 10) + 'T12:00:00');
  if (Number.isNaN(base.getTime())) return { chave: '', texto: '—' };
  const deslocamento = (base.getDay() + 6) % 7;
  const inicio = new Date(base);
  inicio.setDate(base.getDate() - deslocamento);
  const fim = new Date(inicio);
  fim.setDate(inicio.getDate() + 6);
  const inicioIso = dataParaIso(inicio);
  return { chave: inicioIso, texto: `${formatarData(inicioIso)} a ${formatarData(dataParaIso(fim))}` };
}

function diasEntre(deIso, paraIso) {
  const de = new Date(String(deIso || '').slice(0, 10) + 'T12:00:00');
  const para = new Date(String(paraIso || '').slice(0, 10) + 'T12:00:00');
  if (Number.isNaN(de.getTime()) || Number.isNaN(para.getTime())) return 0;
  return Math.round((para - de) / 86400000);
}

function agruparFechamento(vendas) {
  const grupos = new Map();
  for (const venda of vendas || []) {
    const nome = String(venda.evento || '').trim() || '(Sem evento)';
    if (!grupos.has(nome)) {
      grupos.set(nome, {
        nome, vendas: [], datas: new Set(), meses: new Map(), semanas: new Map(),
        itens: 0, faturamento: 0, aReceber: 0, devedores: [], produtos: new Map(), finalidade: '',
      });
    }
    const grupo = grupos.get(nome);
    grupo.vendas.push(venda);
    const dataIso = String(venda.data || '').slice(0, 10);
    if (dataIso) grupo.datas.add(dataIso);
    const competencia = competenciaDe(dataIso);
    if (competencia) grupo.meses.set(competencia, true);
    const semana = semanaDe(dataIso);
    if (semana.chave) grupo.semanas.set(semana.chave, semana.texto);
    if (venda.situacao === 'pago' || venda.situacao === 'recebido') {
      grupo.faturamento += Number(venda.total || 0);
    } else {
      grupo.aReceber += Number(venda.total || 0);
      grupo.devedores.push(venda);
    }
    if (!grupo.finalidade && String(venda.finalidade || '').trim()) grupo.finalidade = String(venda.finalidade).trim();
    for (const item of venda.itens || []) {
      const quantidade = Number(item.quantidade || 0);
      grupo.itens += quantidade;
      const nomeProduto = String(item.produtoNome || 'Produto');
      if (!grupo.produtos.has(nomeProduto)) grupo.produtos.set(nomeProduto, { nome: nomeProduto, quantidade: 0, subtotal: 0 });
      const produto = grupo.produtos.get(nomeProduto);
      produto.quantidade += quantidade;
      produto.subtotal += Number(item.subtotal || 0);
    }
  }
  for (const grupo of grupos.values()) {
    grupo.datas = [...grupo.datas].sort();
    grupo.meses = [...grupo.meses.keys()].sort();
    grupo.semanas = [...grupo.semanas.values()];
    grupo.produtos = [...grupo.produtos.values()].sort((a, b) => b.subtotal - a.subtotal);
    grupo.finalidade = grupo.finalidade || finalidadeDoEvento(grupo.nome);
  }
  return [...grupos.values()];
}

function cartaoFechamento(rotulo, valor, dica) {
  return criar('article', { classe: 'periodo' },
    criar('p', { classe: 'periodo-rotulo', texto: rotulo }),
    criar('p', { classe: 'periodo-valor', texto: valor }),
    criar('p', { classe: 'periodo-dica', texto: dica })
  );
}

function renderizarFechamento() {
  const area = $('#metricasFechamento');
  const tbody = $('#tabelaFechamento');
  if (!area || !tbody) return;

  const seletorMes = $('#filtroMesFechamento');
  const competencias = [...new Set((estado.vendas || []).map((v) => competenciaDe(v.data)).filter(Boolean))].sort().reverse();
  if (seletorMes) {
    const atual = estado.fechamentoMes;
    seletorMes.textContent = '';
    seletorMes.append(criar('option', { value: '' }, 'Todos os meses'));
    for (const competencia of competencias) seletorMes.append(criar('option', { value: competencia }, rotuloMes(competencia)));
    seletorMes.value = [...competencias, ''].includes(atual) ? atual : '';
    estado.fechamentoMes = seletorMes.value;
  }

  const mes = estado.fechamentoMes || '';
  const busca = String(estado.buscaFechamento || '').trim().toLowerCase();
  const filtradas = (estado.vendas || []).filter((venda) => {
    if (mes && competenciaDe(venda.data) !== mes) return false;
    if (!busca) return true;
    const alvo = `${venda.evento || ''} ${finalidadeDoEvento(venda.evento || '')} ${venda.clienteNome || ''}`.toLowerCase();
    return alvo.includes(busca);
  });

  const grupos = agruparFechamento(filtradas).sort((a, b) => b.faturamento - a.faturamento);
  const maiorEvento = grupos[0] || null;

  const porDia = new Map();
  const porSemana = new Map();
  for (const venda of filtradas) {
    if (!(venda.situacao === 'pago' || venda.situacao === 'recebido')) continue;
    const dia = String(venda.data || '').slice(0, 10);
    if (dia) porDia.set(dia, (porDia.get(dia) || 0) + Number(venda.total || 0));
    const semana = semanaDe(dia);
    if (semana.chave) {
      if (!porSemana.has(semana.chave)) porSemana.set(semana.chave, { texto: semana.texto, total: 0 });
      porSemana.get(semana.chave).total += Number(venda.total || 0);
    }
  }
  const maiorDia = [...porDia.entries()].sort((a, b) => b[1] - a[1])[0] || null;
  const maiorSemana = [...porSemana.values()].sort((a, b) => b.total - a.total)[0] || null;
  const totalReceber = grupos.reduce((soma, g) => soma + g.aReceber, 0);
  const quantidadeDevedores = grupos.reduce((soma, g) => soma + g.devedores.length, 0);

  area.textContent = '';
  area.append(
    cartaoFechamento('Evento que mais faturou', maiorEvento ? moeda.format(maiorEvento.faturamento) : '—', maiorEvento ? `${maiorEvento.nome} • ${maiorEvento.meses.map(rotuloMes).join(', ') || 'sem data'}` : 'Nenhuma venda paga ainda'),
    cartaoFechamento('Dia que mais vendeu', maiorDia ? moeda.format(maiorDia[1]) : '—', maiorDia ? `${formatarData(maiorDia[0])} (${nomeDia(maiorDia[0])})` : 'Sem vendas pagas ainda'),
    cartaoFechamento('Semana que mais faturou', maiorSemana ? moeda.format(maiorSemana.total) : '—', maiorSemana ? maiorSemana.texto : 'Sem vendas pagas ainda'),
    cartaoFechamento('A receber nos eventos', moeda.format(totalReceber), `${numero.format(quantidadeDevedores)} pessoa(s) ainda não pagaram`)
  );

  tbody.textContent = '';
  if (!grupos.length) tabelaVazia(tbody, 10, 'Nenhum evento encontrado com este filtro.');
  for (const grupo of grupos) {
    const diasTexto = grupo.datas.length ? grupo.datas.map((d) => `${formatarData(d)} (${nomeDia(d)})`).join(', ') : '—';
    tbody.append(
      criar('tr', {},
        criar('td', {}, criar('strong', { texto: grupo.nome })),
        criar('td', { texto: grupo.finalidade || '—' }),
        criar('td', { texto: diasTexto }),
        criar('td', { texto: grupo.meses.length ? grupo.meses.map(rotuloMes).join(', ') : '—' }),
        criar('td', { texto: grupo.semanas.length ? grupo.semanas.join(' • ') : '—' }),
        criar('td', { classe: 'alinhar-direita', texto: numero.format(grupo.vendas.length) }),
        criar('td', { classe: 'alinhar-direita', texto: numero.format(grupo.itens) }),
        criar('td', { classe: 'alinhar-direita' }, criar('strong', { texto: moeda.format(grupo.faturamento) })),
        criar('td', { classe: 'alinhar-direita', texto: grupo.aReceber ? `${moeda.format(grupo.aReceber)} (${numero.format(grupo.devedores.length)})` : '—' }),
        criar('td', { classe: 'alinhar-direita' },
          criar('div', { classe: 'linha-acoes' },
            criar('button', { classe: 'botao botao-mini', type: 'button', onclick: () => selecionarEvento(grupo.nome) }, 'Ver detalhes'),
            estado.usuario?.papel === 'administrador'
              ? criar('button', { classe: 'acao acao-perigo', type: 'button', onclick: () => excluirEventoCompleto(grupo.nome) }, 'Excluir')
              : null
          )
        )
      )
    );
  }

  const resumo = $('#resumoFechamento');
  if (resumo) {
    resumo.textContent = grupos.length
      ? `${numero.format(grupos.length)} evento(s) • Faturamento ${moeda.format(grupos.reduce((soma, g) => soma + g.faturamento, 0))} • A receber ${moeda.format(totalReceber)}`
      : '-';
  }

  renderizarDetalheEvento();
}

async function excluirEventoCompleto(nome) {
  const grupo = agruparFechamento(estado.vendas || []).find((item) => item.nome === nome);
  if (!grupo) return toast('Evento não encontrado.', 'erro');
  const ok = await confirmarAcao({
    titulo: 'Excluir evento inteiro',
    mensagem: `Tem certeza que deseja excluir o evento "${nome}"? Serão excluídas permanentemente as ${grupo.vendas.length} venda(s) vinculada(s) e os respectivos registros de recebimento. Essa ação não pode ser desfeita.`,
    botao: 'Excluir evento e vendas',
  });
  if (!ok) return;
  try {
    await api('/eventos/excluir', { method: 'POST', body: JSON.stringify({ nome }) });
    estado.eventoFechamento = '';
    estado.eventosInfo = (estado.eventosInfo || []).filter((item) => String(item.nome || '').trim().toLowerCase() !== nome.trim().toLowerCase());
    await carregarDados();
    toast('Evento e registros vinculados excluídos.');
  } catch (erro) {
    toast(erro.message, 'erro');
  }
}

function baixarRelatorioEventoPDF() {
  const cartao = $('#cartaoDetalheEvento');
  if (!cartao || cartao.hidden || !estado.eventoFechamento) {
    toast('Abra os detalhes de um evento antes de gerar o PDF.', 'aviso');
    return;
  }
  const titulo = $('#tituloDetalheEvento')?.textContent || 'Detalhes do evento';
  const resumo = $('#resumoDetalheEvento')?.textContent || '';
  const finalidade = $('#finalidadeEvento')?.value || '';
  const grupoRelatorio = agruparFechamento(estado.vendas || []).find((g) => g.nome === estado.eventoFechamento);
  const faturamentoRelatorio = Number(grupoRelatorio?.faturamento || 0);
  const aReceberRelatorio = Number(grupoRelatorio?.aReceber || 0);
  const recebidoRelatorio = Math.max(0, faturamentoRelatorio - aReceberRelatorio);
  const conteudo = $('#conteudoDetalheEvento')?.innerHTML || '';
  const janela = window.open('', '_blank');
  if (!janela) {
    toast('Permita pop-ups para gerar o relatório em PDF.', 'aviso');
    return;
  }
  const nomeArquivo = 'Relatorio-IB-Shalom-' + estado.eventoFechamento
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9-]+/g, '-').replace(/^-|-$/g, '');
  janela.document.open();
  janela.document.write(`<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>${nomeArquivo}</title>
<style>
*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#18231e;margin:32px;font-size:12px}
h1{font-size:22px;margin:0 0 8px}h2{font-size:16px;margin:24px 0 10px}
p{line-height:1.5;color:#53615a}.cabecalho{border-bottom:2px solid #1b8d68;padding-bottom:14px;margin-bottom:18px}
.finalidade{padding:10px;background:#f2f6f3;border-radius:6px;margin:14px 0}
.financeiro{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:16px 0}.financeiro div{border:1px solid #dce3df;border-radius:6px;padding:12px}.financeiro span{display:block;font-size:10px;margin-bottom:6px}.financeiro strong{font-size:15px}.assinaturas{display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:42px;text-align:center;page-break-inside:avoid}.assinaturas div{line-height:1.8}
table{width:100%;border-collapse:collapse;margin:8px 0 18px;page-break-inside:auto}
thead{display:table-header-group}tr{page-break-inside:avoid;page-break-after:auto}
th,td{border:1px solid #dce3df;padding:8px;text-align:left;vertical-align:top}
th{background:#eef3f0;font-weight:700}td.alinhar-direita{text-align:right}
span{color:#53615a}.selo-situacao{border:1px solid #ddd;padding:3px 6px;border-radius:4px}
@page{size:A4 portrait;margin:14mm}
@media print{body{margin:0}}
</style></head><body>
<div class="cabecalho"><h1>IB Shalom — Relatório de evento</h1><strong>${titulo}</strong><p>${resumo}</p></div>
<div class="finalidade"><strong>Finalidade:</strong> ${finalidade || 'Não informada'}</div>
<div class="financeiro"><div><span>Faturamento total</span><strong>${moeda.format(faturamentoRelatorio)}</strong></div><div><span>Já recebido</span><strong>${moeda.format(recebidoRelatorio)}</strong></div><div><span>A receber</span><strong>${moeda.format(aReceberRelatorio)}</strong></div></div>
${conteudo}
<div class="assinaturas"><div>____________________________________<br>Responsável pelo evento</div><div>____________________________________<br>Administração da igreja</div></div>
<script>window.onload=()=>{window.focus();window.print();};<\/script>
</body></html>`);
  janela.document.close();
  toast('Relatório pronto. Na janela de impressão, selecione “Salvar como PDF” em Destino e clique em Salvar.');
}

function selecionarEvento(nome) {
  estado.eventoFechamento = nome;
  renderizarDetalheEvento();
  const cartao = $('#cartaoDetalheEvento');
  if (cartao) cartao.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function tabelaDetalhe(colunas, linhas, colspanVazio, mensagemVazia) {
  const corpo = criar('tbody');
  if (!linhas.length) tabelaVazia(corpo, colspanVazio, mensagemVazia);
  for (const linha of linhas) corpo.append(linha);
  const cabeca = criar('thead', {}, criar('tr', {},
    ...colunas.map((titulo, indice) => criar('th', { classe: indice === 0 ? '' : (indice === colunas.length - 1 && titulo === 'Situação' ? '' : 'alinhar-direita'), texto: titulo }))
  ));
  return criar('div', { classe: 'tabela-rolagem' }, criar('table', { classe: 'tabela' }, cabeca, corpo));
}

function renderizarDetalheEvento() {
  const cartao = $('#cartaoDetalheEvento');
  if (!cartao) return;
  const nome = estado.eventoFechamento;
  const grupo = nome ? agruparFechamento(estado.vendas || []).find((g) => g.nome === nome) : null;
  if (!grupo) {
    cartao.hidden = true;
    return;
  }

  cartao.hidden = false;
  $('#tituloDetalheEvento').textContent = `Evento: ${grupo.nome}`;
  $('#resumoDetalheEvento').textContent = `${grupo.datas.map((d) => `${formatarData(d)} (${nomeDia(d)})`).join(', ') || 'Sem data'} • ${grupo.meses.map(rotuloMes).join(', ') || '—'} • ${grupo.semanas.join(' • ') || '—'} • ${numero.format(grupo.vendas.length)} venda(s) • Faturamento ${moeda.format(grupo.faturamento)} • A receber ${moeda.format(grupo.aReceber)}`;

  const campoFinalidade = $('#finalidadeEvento');
  if (campoFinalidade && document.activeElement !== campoFinalidade) campoFinalidade.value = grupo.finalidade || '';

  const area = $('#conteudoDetalheEvento');
  area.textContent = '';

  area.append(criar('h3', { classe: 'fechamento-subtitulo', texto: 'O que vendeu neste evento' }));
  area.append(tabelaDetalhe(
    ['Produto', 'Quantidade', 'Total'],
    grupo.produtos.map((produto) => criar('tr', {},
      criar('td', {}, criar('strong', { texto: produto.nome })),
      criar('td', { classe: 'alinhar-direita', texto: numero.format(produto.quantidade) }),
      criar('td', { classe: 'alinhar-direita', texto: moeda.format(produto.subtotal) })
    )),
    3,
    'Nada vendido neste evento ainda.'
  ));

  const devedores = [...grupo.devedores].sort((a, b) => String(a.vencimento || '9999-99-99').localeCompare(String(b.vencimento || '9999-99-99')));
  area.append(criar('h3', { classe: 'fechamento-subtitulo', texto: 'Quem deixou de pagar neste evento' }));
  area.append(tabelaDetalhe(
    ['Cliente', 'Valor', 'Vencimento', 'Situação'],
    devedores.map((venda) => {
      const vencimento = String(venda.vencimento || '').slice(0, 10);
      const dias = vencimento ? diasEntre(hojeIso(), vencimento) : 0;
      const selo = vencimento && dias < 0
        ? criar('span', { classe: 'selo-situacao vencida', texto: `Vencida • ${descricaoPrazo(dias)}` })
        : seloSituacao(venda);
      return criar('tr', {},
        criar('td', {}, criar('div', { classe: 'celula-principal' },
          criar('strong', { texto: venda.clienteNome || '—' }),
          criar('span', { texto: venda.clienteTelefone ? formatarTelefone(venda.clienteTelefone) : 'sem telefone' })
        )),
        criar('td', { classe: 'alinhar-direita', texto: moeda.format(Number(venda.total || 0)) }),
        criar('td', {}, criar('div', { classe: 'celula-principal' },
          criar('strong', { texto: formatarData(vencimento) }),
          criar('span', { texto: vencimento ? descricaoPrazo(dias) : 'sem vencimento' })
        )),
        criar('td', {}, selo)
      );
    }),
    4,
    'Ninguém deixou de pagar neste evento. Tudo recebido.'
  ));

  const vendasEvento = [...grupo.vendas].sort((a, b) => String(b.criadoEm || b.data || '').localeCompare(String(a.criadoEm || a.data || '')));
  area.append(criar('h3', { classe: 'fechamento-subtitulo', texto: 'Vendas do evento' }));
  area.append(tabelaDetalhe(
    ['Data', 'Cliente', 'Itens', 'Pagamento', 'Total', 'Situação'],
    vendasEvento.map((venda) => criar('tr', {},
      criar('td', {}, criar('div', { classe: 'celula-principal' },
        criar('strong', { texto: formatarData(venda.data) }),
        criar('span', { texto: venda.data ? nomeDia(String(venda.data).slice(0, 10)) : '' })
      )),
      criar('td', { texto: venda.clienteNome || '—' }),
      criar('td', { texto: (venda.itens || []).map((item) => `${numero.format(Number(item.quantidade || 0))}x ${item.produtoNome || ''}`).join(', ') || '—' }),
      criar('td', { texto: venda.formaPagamento || venda.pagamento || '—' }),
      criar('td', { classe: 'alinhar-direita', texto: moeda.format(Number(venda.total || 0)) }),
      criar('td', {}, seloSituacao(venda))
    )),
    6,
    'Nenhuma venda neste evento.'
  ));
}

async function salvarFinalidadeEvento(evento) {
  evento.preventDefault();
  const nome = estado.eventoFechamento;
  if (!nome) return;
  const finalidade = $('#finalidadeEvento').value.trim().slice(0, 180);
  const indice = (estado.eventosInfo || []).findIndex((e) => String(e.nome || '').trim().toLowerCase() === nome.trim().toLowerCase());
  if (indice >= 0) estado.eventosInfo[indice] = { ...estado.eventosInfo[indice], nome, finalidade };
  else estado.eventosInfo.push({ nome, finalidade });
  try {
    await api('/eventos/salvar', { method: 'POST', body: JSON.stringify({ nome, finalidade }) });
  } catch (_) {
    salvarFinalidadeLocal(nome, finalidade);
  }
  toast('Finalidade do evento salva.');
  renderizarFechamento();
}

function renderizarUltimasVendas() {
  const tbody = $('#tabelaUltimasVendas');
  tbody.textContent = '';
  const vendas = estado.painel?.ultimasVendas || [];
  if (!vendas.length) {
    tabelaVazia(tbody, 7, 'Nenhuma venda registrada até agora. Vá em "Vendas" para começar.');
    return;
  }
  for (const venda of vendas) {
    tbody.append(
      criar('tr', {},
        criar('td', { texto: formatarData(venda.data) }),
        criar('td', {}, criar('div', { classe: 'celula-principal' },
          criar('strong', { texto: venda.clienteNome }),
          criar('span', { texto: formatarDataHora(venda.criadoEm) })
        )),
        criar('td', { texto: venda.evento || '—' }),
        criar('td', { texto: venda.itensResumo || '—' }),
        criar('td', { classe: 'alinhar-direita', texto: moeda.format(venda.total) }),
        criar('td', { texto: venda.formaPagamento || venda.pagamento || '—' }),
        criar('td', {}, seloSituacao(venda))
      )
    );
  }
}

/* ---------------------------------------------------------------- produtos -- */

function miniaturaProduto(produto) {
  const inicial = (produto.nome || 'P').slice(0, 1).toUpperCase();
  if (produto.foto) {
    const img = criar('img', { classe: 'foto-produto', src: produto.foto, alt: produto.nome || 'Produto', loading: 'lazy' });
    img.addEventListener('error', () => {
      img.replaceWith(criar('span', { classe: 'foto-produto foto-vazia', texto: inicial }));
    }, { once: true });
    return img;
  }
  return criar('span', { classe: 'foto-produto foto-vazia', texto: inicial });
}

function quantidadeVendidaPorProduto(produtoId) {
  let total = 0;
  for (const venda of estado.vendas) {
    for (const item of (venda.itens || [])) {
      if (item.produtoId === produtoId) total += Number(item.quantidade || 0);
    }
  }
  return total;
}

function quantidadeVendidaAcompanhamento(produtoId, tipo, ignorarVendaId = '') {
  let total = 0;
  for (const venda of estado.vendas) {
    if (ignorarVendaId && venda.id === ignorarVendaId) continue;
    for (const item of (venda.itens || [])) {
      if (item.produtoId !== produtoId) continue;
      const qtd = Number(item.quantidade || 0);
      if (tipo === 'suco' && (item.comSuco || item.acompanhamento === 'suco')) total += qtd;
      if (tipo === 'refrigerante' && (item.comRefrigerante || item.acompanhamento === 'refrigerante')) total += qtd;
    }
  }
  return total;
}

function mapaEstoqueSabores(produto) {
  if (produto && produto.estoquePorSabor && typeof produto.estoquePorSabor === 'object' && Object.keys(produto.estoquePorSabor).length > 0) {
    return produto.estoquePorSabor;
  }
  const sabores = Array.isArray(produto?.sabores) ? produto.sabores : [];
  if (sabores.length > 0) {
    // legado: preserva total no primeiro sabor
    const mapa = {};
    sabores.forEach((s, i) => { mapa[s] = i === 0 ? Math.max(0, parseInt(produto.estoque || 0, 10) || 0) : 0; });
    return mapa;
  }
  return null;
}

function temEstoquePorSabor(produto) {
  return !!mapaEstoqueSabores(produto);
}

function obterEstoquePorSabor(produto, sabor) {
  const mapa = mapaEstoqueSabores(produto);
  if (!mapa) return null;
  if (!Object.prototype.hasOwnProperty.call(mapa, sabor)) return 0;
  return Math.max(0, parseInt(mapa[sabor], 10) || 0);
}

function quantidadeVendidaPorProdutoSabor(produtoId, sabor, ignorarVendaId = '') {
  let total = 0;
  for (const venda of estado.vendas) {
    if (ignorarVendaId && venda.id === ignorarVendaId) continue;
    for (const item of (venda.itens || [])) {
      if (item.produtoId === produtoId && String(item.sabor || '') === String(sabor || '')) {
        total += Number(item.quantidade || 0);
      }
    }
  }
  return total;
}

function quantidadeSaborNaVendaAtual(produtoId, sabor) {
  return estado.itensVenda
    .filter((item) => item.produtoId === produtoId && String(item.sabor || '') === String(sabor || ''))
    .reduce((soma, item) => soma + Number(item.quantidade || 0), 0);
}

function quantidadeSaborDaVendaEditada(produtoId, sabor) {
  const venda = estado.vendas.find((registro) => registro.id === estado.vendaEditandoId);
  if (!venda) return 0;
  return (venda.itens || [])
    .filter((item) => item.produtoId === produtoId && String(item.sabor || '') === String(sabor || ''))
    .reduce((soma, item) => soma + Number(item.quantidade || 0), 0);
}

function estoqueSaborDisponivelParaVenda(produto, sabor) {
  if (!temEstoquePorSabor(produto)) return null;
  const base = obterEstoquePorSabor(produto, sabor);
  return base
    - quantidadeVendidaPorProdutoSabor(produto.id, sabor)
    + quantidadeSaborDaVendaEditada(produto.id, sabor)
    - quantidadeSaborNaVendaAtual(produto.id, sabor);
}

function estoqueControlado(valor) {
  return valor !== null && valor !== undefined && String(valor).trim() !== '';
}

function estoqueDisponivel(produto) {
  return Number(produto.estoque || 0) - quantidadeVendidaPorProduto(produto.id);
}

function quantidadeNaVendaAtual(produtoId) {
  return estado.itensVenda
    .filter((item) => item.produtoId === produtoId)
    .reduce((soma, item) => soma + Number(item.quantidade || 0), 0);
}

function quantidadeAcompNaVendaAtual(produtoId, tipo) {
  return estado.itensVenda
    .filter((item) => item.produtoId === produtoId && ((tipo === 'suco' && item.comSuco) || (tipo === 'refrigerante' && item.comRefrigerante)))
    .reduce((soma, item) => soma + Number(item.quantidade || 0), 0);
}

function quantidadeDaVendaEditada(produtoId) {
  const venda = estado.vendas.find((registro) => registro.id === estado.vendaEditandoId);
  if (!venda) return 0;
  return (venda.itens || [])
    .filter((item) => item.produtoId === produtoId)
    .reduce((soma, item) => soma + Number(item.quantidade || 0), 0);
}

function quantidadeAcompDaVendaEditada(produtoId, tipo) {
  const venda = estado.vendas.find((registro) => registro.id === estado.vendaEditandoId);
  if (!venda) return 0;
  return (venda.itens || [])
    .filter((item) => item.produtoId === produtoId && ((tipo === 'suco' && (item.comSuco || item.acompanhamento === 'suco')) || (tipo === 'refrigerante' && (item.comRefrigerante || item.acompanhamento === 'refrigerante'))))
    .reduce((soma, item) => soma + Number(item.quantidade || 0), 0);
}

function estoqueMaximoVenda(produto) {
  return Number(produto.estoque || 0)
    - quantidadeVendidaPorProduto(produto.id)
    + quantidadeDaVendaEditada(produto.id);
}

function estoqueDisponivelParaVenda(produto) {
  return estoqueMaximoVenda(produto) - quantidadeNaVendaAtual(produto.id);
}

function estoqueAcompDisponivelParaVenda(produto, tipo) {
  const campo = tipo === 'suco' ? 'estoqueSuco' : 'estoqueRefrigerante';
  if (!estoqueControlado(produto?.[campo])) return Infinity;
  const base = Number(produto[campo] || 0);
  return base
    - quantidadeVendidaAcompanhamento(produto.id, tipo)
    + quantidadeAcompDaVendaEditada(produto.id, tipo)
    - quantidadeAcompNaVendaAtual(produto.id, tipo);
}

function avisarEstoqueBaixo(produtoIds) {
  const avisos = [];
  for (const id of new Set(produtoIds)) {
    const produto = estado.produtos.find((item) => item.id === id);
    if (!produto) continue;
    const disponivel = Math.max(0, estoqueDisponivel(produto));
    if (disponivel <= 0) {
      avisos.push(`"${produto.nome}" esgotou.`);
    } else if (disponivel <= 5) {
      avisos.push(`"${produto.nome}" com estoque baixo: ${numero.format(disponivel)} unidade(s).`);
    }
  }
  if (!avisos.length) return;
  toast(`Atenção: ${avisos.join(' ')}`, 'aviso');
}

function renderizarProdutos() {
  const tbody = $('#tabelaProdutos');
  tbody.textContent = '';
  $('#contagemProdutos').textContent = `${numero.format(estado.produtos.length)} produto(s) cadastrado(s)`;

  if (!estado.produtos.length) {
    tabelaVazia(tbody, 6, 'Nenhum produto cadastrado. Use o formulário acima para começar.');
    return;
  }

  for (const produto of estado.produtos) {
    const disponivel = estoqueDisponivel(produto);
    const vendidos = quantidadeVendidaPorProduto(produto.id);
    const acoes = criar('div', { classe: 'linha-acoes' },
      criar('button', { classe: 'acao', type: 'button', onclick: () => editarProduto(produto.id) }, 'Editar'),
      criar('button', { classe: 'acao acao-perigo', type: 'button', onclick: () => excluirProduto(produto.id) }, 'Excluir')
    );
    const detalhes = [`${produto.categoria || 'Geral'} • ${numero.format(vendidos)} vendido(s)`];
    if (produto.permiteSuco || Number(produto.precoComSuco) > 0) {
      const ps = Number(produto.precoComSuco) > 0 ? moeda.format(produto.precoComSuco) : 'sem preço definido';
      const es = estoqueControlado(produto.estoqueSuco) ? ` • estoque suco: ${numero.format(Math.max(0, Number(produto.estoqueSuco || 0) - quantidadeVendidaAcompanhamento(produto.id, 'suco')))}` : '';
      detalhes.push(`Suco: ${ps}${es}`);
    }
    if (produto.permiteRefrigerante || Number(produto.precoComRefrigerante) > 0) {
      const pr = Number(produto.precoComRefrigerante) > 0 ? moeda.format(produto.precoComRefrigerante) : 'sem preço definido';
      const er = estoqueControlado(produto.estoqueRefrigerante) ? ` • estoque refri: ${numero.format(Math.max(0, Number(produto.estoqueRefrigerante || 0) - quantidadeVendidaAcompanhamento(produto.id, 'refrigerante')))}` : '';
      detalhes.push(`Refrigerante: ${pr}${er}`);
    }
    tbody.append(
      criar('tr', {},
        criar('td', {}, criar('div', { classe: 'celula-produto' },
          miniaturaProduto(produto),
          criar('div', { classe: 'celula-principal' },
            criar('strong', { texto: produto.nome }),
            ...detalhes.map((t) => criar('span', { texto: t }))
          )
        )),
        criar('td', { texto: produto.categoria || 'Geral' }),
        criar('td', { classe: 'alinhar-direita', texto: moeda.format(produto.valor) }),
        criar('td', {
          classe: 'alinhar-direita',
          title: `Estoque inicial: ${numero.format(produto.estoque || 0)} • Vendidos: ${numero.format(vendidos)}`,
          texto: numero.format(Math.max(0, disponivel)),
        }),
        criar('td', { texto: formatarDataHora(produto.atualizadoEm || produto.criadoEm) }),
        criar('td', { classe: 'alinhar-direita' }, acoes)
      )
    );
  }
}

function renderizarEstoque() {
  const tbody = $('#tabelaEstoque');
  const area = $('#metricasEstoque');
  if (!tbody || !area) return;
  tbody.textContent = '';
  area.textContent = '';

  const alerta = $('#alertaEstoque');
  const semEstoqueNomes = [];
  const baixosNomes = [];

  let totalItens = 0;
  let totalValor = 0;
  let baixos = 0;
  let semEstoque = 0;
  let saboresSemEstoque = 0;
  let saboresBaixo = 0;

  for (const p of estado.produtos) {
    const disponivel = Math.max(0, estoqueDisponivel(p));
    totalItens += disponivel;
    totalValor += disponivel * Number(p.valor || 0);
    if (disponivel <= 0) { semEstoque++; semEstoqueNomes.push(p.nome); }
    else if (disponivel <= 5) { baixos++; baixosNomes.push(`${p.nome} (${numero.format(disponivel)})`); }

    if (temEstoquePorSabor(p)) {
      for (const sabor of Object.keys(p.estoquePorSabor)) {
        const dispS = Math.max(0, Number((mapaEstoqueSabores(p) || {})[sabor] || 0) - quantidadeVendidaPorProdutoSabor(p.id, sabor));
        if (dispS <= 0) { saboresSemEstoque++; semEstoqueNomes.push(`${p.nome} (${sabor})`); }
        else if (dispS <= 5) { saboresBaixo++; baixosNomes.push(`${p.nome} - ${sabor} (${numero.format(dispS)})`); }
      }
    }

    if (estoqueControlado(p.estoqueSuco)) {
      const ds = Math.max(0, Number(p.estoqueSuco || 0) - quantidadeVendidaAcompanhamento(p.id, 'suco'));
      if (ds <= 0) semEstoqueNomes.push(`${p.nome} (suco)`);
      else if (ds <= 5) baixosNomes.push(`${p.nome} suco (${numero.format(ds)})`);
    }
    if (estoqueControlado(p.estoqueRefrigerante)) {
      const dr = Math.max(0, Number(p.estoqueRefrigerante || 0) - quantidadeVendidaAcompanhamento(p.id, 'refrigerante'));
      if (dr <= 0) semEstoqueNomes.push(`${p.nome} (refrigerante)`);
      else if (dr <= 5) baixosNomes.push(`${p.nome} refri (${numero.format(dr)})`);
    }
  }

  if (alerta) {
    alerta.textContent = '';
    if (semEstoqueNomes.length || baixosNomes.length) {
      const partes = [];
      if (semEstoqueNomes.length) partes.push(`Sem estoque: ${semEstoqueNomes.join(', ')}.`);
      if (baixosNomes.length) partes.push(`Estoque baixo (5 ou menos): ${baixosNomes.join(', ')}.`);
      alerta.append(icone('alerta'), criar('span', { texto: partes.join(' ') }));
      alerta.classList.toggle('critico', semEstoqueNomes.length > 0);
      alerta.hidden = false;
    } else {
      alerta.hidden = true;
    }
  }

  const cartoes = [
    { rotulo: 'Produtos cadastrados', valor: numero.format(estado.produtos.length), dica: 'itens no catálogo', icone: 'caixa' },
    { rotulo: 'Unidades em estoque', valor: numero.format(totalItens), dica: 'soma das quantidades', icone: 'caixa' },
    { rotulo: 'Valor em estoque', valor: moeda.format(totalValor), dica: 'quantidade x valor', icone: 'grade' },
    { rotulo: 'Sabores sem estoque', valor: numero.format(saboresSemEstoque), dica: `${numero.format(saboresBaixo)} com estoque baixo`, icone: 'alerta' },
  ];
  for (const c of cartoes) {
    area.append(criar('article', { classe: 'metrica' },
      criar('p', { classe: 'metrica-rotulo' }, icone(c.icone), c.rotulo),
      criar('p', { classe: 'metrica-valor', texto: c.valor }),
      criar('p', { classe: 'metrica-dica', texto: c.dica })
    ));
  }

  if (!estado.produtos.length) {
    tabelaVazia(tbody, 6, 'Nenhum produto cadastrado. Cadastre produtos para controlar o estoque.');
    return;
  }

  for (const produto of estado.produtos) {
    const disponivel = estoqueDisponivel(produto);
    const vendidos = quantidadeVendidaPorProduto(produto.id);
    const q = Math.max(0, disponivel);
    const total = q * Number(produto.valor || 0);
    let situacao = { classe: 'pago', texto: 'Em estoque' };
    if (disponivel <= 0) situacao = { classe: 'vencida', texto: 'Sem estoque' };
    else if (disponivel <= 5) situacao = { classe: 'pendente', texto: 'Estoque baixo' };

    const temSabores = temEstoquePorSabor(produto);
    const linhasNome = [
      criar('strong', { texto: produto.nome }),
      criar('span', { texto: `${numero.format(vendidos)} vendido(s) • inicial ${numero.format(produto.estoque || 0)}` })
    ];
    if (estoqueControlado(produto.estoqueSuco)) {
      const vs = quantidadeVendidaAcompanhamento(produto.id, 'suco');
      const ds = Math.max(0, Number(produto.estoqueSuco || 0) - vs);
      linhasNome.push(criar('span', { texto: `Suco: ${numero.format(ds)} disp. (${numero.format(vs)} vendido(s))` }));
    }
    if (estoqueControlado(produto.estoqueRefrigerante)) {
      const vr = quantidadeVendidaAcompanhamento(produto.id, 'refrigerante');
      const dr = Math.max(0, Number(produto.estoqueRefrigerante || 0) - vr);
      linhasNome.push(criar('span', { texto: `Refrigerante: ${numero.format(dr)} disp. (${numero.format(vr)} vendido(s))` }));
    }

    let botaoExpandir = null;
    let linhaDetalhe = null;
    if (temSabores) {
      botaoExpandir = criar('button', { classe: 'acao', type: 'button', texto: 'Ver sabores' });
      const tdDetalhe = criar('td', { colspan: 6 });
      const wrap = criar('div', { classe: 'detalhe-sabores-estoque' });
      const tabela = criar('table', { classe: 'tabela tabela-sabores' });
      tabela.append(criar('thead', {}, criar('tr', {},
        criar('th', { texto: 'Sabor' }),
        criar('th', { classe: 'alinhar-direita', texto: 'Quantidade' }),
        criar('th', { classe: 'alinhar-direita', texto: 'Vendidos' }),
        criar('th', { texto: 'Situação' })
      )));
      const corpoSab = criar('tbody');
      for (const sabor of Object.keys(mapaEstoqueSabores(produto) || {})) {
        const base = Math.max(0, parseInt((mapaEstoqueSabores(produto) || {})[sabor], 10) || 0);
        const vend = quantidadeVendidaPorProdutoSabor(produto.id, sabor);
        const dispS = Math.max(0, base - vend);
        let sit = { classe: 'pago', texto: 'Em estoque' };
        if (dispS <= 0) sit = { classe: 'vencida', texto: 'Sem estoque' };
        else if (dispS <= 5) sit = { classe: 'pendente', texto: 'Estoque baixo' };
        corpoSab.append(criar('tr', {},
          criar('td', { texto: sabor }),
          criar('td', { classe: 'alinhar-direita', texto: numero.format(dispS) }),
          criar('td', { classe: 'alinhar-direita', texto: numero.format(vend) }),
          criar('td', {}, criar('span', { classe: 'selo-situacao ' + sit.classe, texto: sit.texto }))
        ));
      }
      tabela.append(corpoSab);
      wrap.append(tabela);
      tdDetalhe.append(wrap);
      linhaDetalhe = criar('tr', { classe: 'linha-detalhe-sabores' }, tdDetalhe);
      linhaDetalhe.hidden = true;
      botaoExpandir.addEventListener('click', () => {
        linhaDetalhe.hidden = !linhaDetalhe.hidden;
        botaoExpandir.textContent = linhaDetalhe.hidden ? 'Ver sabores' : 'Ocultar sabores';
      });
    }

    const celulaNome = criar('td', {}, criar('div', { classe: 'celula-produto' }, miniaturaProduto(produto),
      criar('div', { classe: 'celula-principal' }, ...linhasNome, temSabores ? criar('span', { texto: 'Estoque controlado por sabor (clique em "Ver sabores")' }) : null)
    ));

    const linhaPrincipal = criar('tr', {},
      celulaNome,
      criar('td', { texto: produto.categoria || 'Geral' }),
      criar('td', { classe: 'alinhar-direita', texto: numero.format(q) }),
      criar('td', { classe: 'alinhar-direita', texto: moeda.format(produto.valor || 0) }),
      criar('td', { classe: 'alinhar-direita', texto: moeda.format(total) }),
      criar('td', {}, criar('div', { classe: 'linha-acoes' },
        criar('span', { classe: 'selo-situacao ' + situacao.classe, texto: situacao.texto }),
        botaoExpandir
      ))
    );

    tbody.append(linhaPrincipal);
    if (linhaDetalhe) tbody.append(linhaDetalhe);
  }

}
function definirFotoProduto(src) {
  estado.produtoFotoAtual = src || '';
  const preview = $('#produtoFotoPreview');
  const img = $('#produtoFotoImg');
  if (!preview || !img) return;
  if (src) {
    img.src = src;
    preview.hidden = false;
  } else {
    img.removeAttribute('src');
    preview.hidden = true;
    const input = $('#produtoFoto');
    if (input) input.value = '';
  }
}

async function lerFotoProduto(arquivo) {
  if (!arquivo) return '';
  if (!arquivo.type.startsWith('image/')) throw new Error('Escolha uma foto ou imagem de cartaz.');
  if (arquivo.size > 8 * 1024 * 1024) throw new Error('A imagem deve ter no máximo 8 MB.');
  const dataUrl = await new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    leitor.onload = () => resolve(String(leitor.result || ''));
    leitor.readAsDataURL(arquivo);
  });
  const img = await new Promise((resolve, reject) => {
    const imagem = new Image();
    imagem.onerror = () => reject(new Error('Imagem inválida ou formato não suportado.'));
    imagem.onload = () => resolve(imagem);
    imagem.src = dataUrl;
  });
  const limite = 640;
  let { width, height } = img;
  if (width > limite || height > limite) {
    const escala = Math.min(limite / width, limite / height);
    width = Math.max(1, Math.round(width * escala));
    height = Math.max(1, Math.round(height * escala));
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', 0.76);
}

function obterSaboresProdutoForm() {
  return ($('#produtoSabores')?.value || '')
    .split(/[,;\n\r]+/)
    .map((s) => s.trim())
    .filter((s, i, a) => s && a.indexOf(s) === i);
}

function renderizarCamposEstoqueSabores(valoresExistentes) {
  const sabores = obterSaboresProdutoForm();
  const wrap = $('#blocoEstoqueSabores');
  const lista = $('#listaEstoqueSabores');
  const inputTotal = $('#produtoEstoque');
  if (!wrap || !lista || !inputTotal) return;
  const valores = valoresExistentes || {};
  lista.textContent = '';
  if (!sabores.length) {
    wrap.hidden = true;
    inputTotal.readOnly = false;
    inputTotal.classList.remove('campo-calculado');
    return;
  }
  wrap.hidden = false;
  inputTotal.readOnly = true;
  inputTotal.classList.add('campo-calculado');
  for (const sabor of sabores) {
    const existente = Object.prototype.hasOwnProperty.call(valores, sabor) ? valores[sabor] : (valores && valores[sabor] !== undefined ? valores[sabor] : 0);
    const valor = Number.isFinite(Number(existente)) ? Number(existente) : 0;
    const input = criar('input', { type: 'number', min: '0', step: '1', value: String(Math.max(0, parseInt(valor, 10) || 0)) });
    input.dataset.saborEstoque = sabor;
    input.addEventListener('input', atualizarTotalEstoqueSabores);
    const linha = criar('div', { classe: 'linha-sabor-estoque' },
      criar('label', { texto: sabor }),
      input
    );
    lista.append(linha);
  }
  atualizarTotalEstoqueSabores();
}

function atualizarTotalEstoqueSabores() {
  const lista = $('#listaEstoqueSabores');
  const inputTotal = $('#produtoEstoque');
  if (!lista || !inputTotal) return;
  if ($('#blocoEstoqueSabores')?.hidden) return;
  let soma = 0;
  lista.querySelectorAll('input[data-sabor-estoque]').forEach((inp) => {
    soma += Math.max(0, parseInt(inp.value || '0', 10) || 0);
  });
  inputTotal.value = String(soma);
}

function coletarEstoquePorSabor() {
  const sabores = obterSaboresProdutoForm();
  if (!sabores.length) return null;
  const mapa = {};
  const lista = $('#listaEstoqueSabores');
  for (const sabor of sabores) {
    const inp = lista ? lista.querySelector(`input[data-sabor-estoque="${CSS.escape(sabor)}"]`) : null;
    mapa[sabor] = Math.max(0, parseInt(inp?.value || '0', 10) || 0);
  }
  return mapa;
}

function atualizarCamposAcompanhamentoProduto() {
  const permiteSuco = !!$('#produtoPermiteSuco')?.checked;
  const permiteRefri = !!$('#produtoPermiteRefrigerante')?.checked;
  const pares = [
    ['blocoPrecoSuco', permiteSuco],
    ['blocoSaboresSuco', permiteSuco],
    ['blocoEstoqueSuco', permiteSuco],
    ['blocoPrecoRefri', permiteRefri],
    ['blocoSaboresRefri', permiteRefri],
    ['blocoEstoqueRefri', permiteRefri],
  ];
  for (const [id, mostrar] of pares) {
    const el = document.getElementById(id);
    if (el) el.hidden = !mostrar;
  }
}

function editarProduto(id) {
  const produto = estado.produtos.find((p) => p.id === id);
  if (!produto) return;
  estado.produtoEditandoId = id;
  $('#produtoNome').value = produto.nome || '';
  $('#produtoCategoria').value = produto.categoria || '';
  $('#produtoValor').value = String(produto.valor ?? '').replace('.', ',');
  $('#produtoPrecoComSuco').value = produto.precoComSuco ? String(produto.precoComSuco).replace('.', ',') : '';
  $('#produtoPrecoComRefrigerante').value = produto.precoComRefrigerante ? String(produto.precoComRefrigerante).replace('.', ',') : '';
  $('#produtoEstoque').value = String(produto.estoque ?? 0);
  const ps = $('#produtoPermiteSuco'); if (ps) ps.checked = !!produto.permiteSuco || Number(produto.precoComSuco) > 0 || (Array.isArray(produto.saboresSuco) && produto.saboresSuco.length > 0);
  const pr = $('#produtoPermiteRefrigerante'); if (pr) pr.checked = !!produto.permiteRefrigerante || Number(produto.precoComRefrigerante) > 0 || (Array.isArray(produto.saboresRefrigerante) && produto.saboresRefrigerante.length > 0);
  const es = $('#produtoEstoqueSuco'); if (es) es.value = (produto.estoqueSuco === null || produto.estoqueSuco === undefined || produto.estoqueSuco === '') ? '' : String(produto.estoqueSuco);
  const er = $('#produtoEstoqueRefrigerante'); if (er) er.value = (produto.estoqueRefrigerante === null || produto.estoqueRefrigerante === undefined || produto.estoqueRefrigerante === '') ? '' : String(produto.estoqueRefrigerante);
  $('#produtoSabores').value = Array.isArray(produto.sabores) ? produto.sabores.join(', ') : (produto.sabores || '');
  $('#produtoSaboresSuco').value = Array.isArray(produto.saboresSuco) ? produto.saboresSuco.join(', ') : (produto.saboresSuco || '');
  $('#produtoSaboresRefrigerante').value = Array.isArray(produto.saboresRefrigerante) ? produto.saboresRefrigerante.join(', ') : (produto.saboresRefrigerante || '');
  const saboresArr = obterSaboresProdutoForm();
  let estoquePorSabor = produto.estoquePorSabor || null;
  if (!estoquePorSabor && saboresArr.length > 0) {
    estoquePorSabor = {};
    saboresArr.forEach((s, i) => { estoquePorSabor[s] = i === 0 ? Math.max(0, parseInt(produto.estoque || 0, 10) || 0) : 0; });
  }
  renderizarCamposEstoqueSabores(estoquePorSabor || {});
  atualizarCamposAcompanhamentoProduto();
  definirFotoProduto(produto.foto || '');
  $('#botaoSalvarProduto').textContent = 'Salvar alterações';
  $('#botaoCancelarProduto').hidden = false;
  $('#formProduto').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cancelarEdicaoProduto() {
  estado.produtoEditandoId = '';
  $('#formProduto').reset();
  $('#produtoEstoque').value = '0';
  const pcs = $('#produtoPrecoComSuco'); if (pcs) pcs.value = '';
  const pcr = $('#produtoPrecoComRefrigerante'); if (pcr) pcr.value = '';
  const sb = $('#produtoSabores'); if (sb) sb.value = '';
  const ss = $('#produtoSaboresSuco'); if (ss) ss.value = '';
  const sr = $('#produtoSaboresRefrigerante'); if (sr) sr.value = '';
  const ps = $('#produtoPermiteSuco'); if (ps) ps.checked = false;
  const pr = $('#produtoPermiteRefrigerante'); if (pr) pr.checked = false;
  const es = $('#produtoEstoqueSuco'); if (es) es.value = '';
  const er = $('#produtoEstoqueRefrigerante'); if (er) er.value = '';
  const listaSab = $('#listaEstoqueSabores'); if (listaSab) listaSab.textContent = '';
  const wrapSab = $('#blocoEstoqueSabores'); if (wrapSab) wrapSab.hidden = true;
  const est = $('#produtoEstoque'); if (est) { est.readOnly = false; est.classList.remove('campo-calculado'); }
  atualizarCamposAcompanhamentoProduto();
  definirFotoProduto('');
  $('#botaoSalvarProduto').textContent = 'Cadastrar produto';
  $('#botaoCancelarProduto').hidden = true;
}

function editarVenda(id) {
  const venda = estado.vendas.find((v) => v.id === id);
  if (!venda) return;
  estado.vendaEditandoId = id;
  $('#vendaEvento').value = venda.evento || '';
  const cliVenda = estado.clientes.find((c) => c.id === venda.clienteId);
  $('#vendaCliente').value = cliVenda ? cliVenda.nome : (venda.clienteNome || '');
  $('#vendaData').value = String(venda.data || '').slice(0, 10) || hojeIso();
  $('#vendaPagamento').value = venda.pagamento || 'Dinheiro';
  $('#vendaStatus').value = venda.statusPagamento === 'pendente' ? 'pendente' : 'pago';
  $('#vendaObservacao').value = venda.observacao || '';
  if ($('#vendaTipoEntrega')) $('#vendaTipoEntrega').value = venda.tipoEntrega || 'retirada';
  if ($('#vendaLocalizacao')) $('#vendaLocalizacao').value = venda.localizacaoEntrega || '';
  const campoLocalizacaoVenda = $('#campoLocalizacaoVenda');
  if (campoLocalizacaoVenda) campoLocalizacaoVenda.hidden = (venda.tipoEntrega || 'retirada') !== 'entrega';
  estado.itensVenda = (venda.itens || []).map((item) => {
    const sabor = item.sabor || '';
    const comSuco = !!item.comSuco;
    const saborSuco = item.saborSuco || '';
    const comRefrigerante = !!item.comRefrigerante;
    const saborRefrigerante = item.saborRefrigerante || '';
    const acompanhamento = item.acompanhamento || (comRefrigerante ? 'refrigerante' : (comSuco ? 'suco' : 'nenhum'));
    return {
      produtoId: item.produtoId,
      nome: item.produtoNome,
      valorUnitario: Number(item.valorUnitario || 0),
      quantidade: Number(item.quantidade || 1),
      sabor,
      acompanhamento,
      comSuco,
      saborSuco,
      comRefrigerante,
      saborRefrigerante,
      _chave: JSON.stringify({ produtoId: item.produtoId, sabor, comSuco, saborSuco, comRefrigerante, saborRefrigerante }),
    };
  });
  if (venda.vencimento) {
    const vencStr = String(venda.vencimento).slice(0, 10);
    const base = new Date((venda.data || hojeIso()) + 'T00:00:00');
    const venc = new Date(vencStr + 'T00:00:00');
    const diff = Math.round((venc - base) / 86400000);
    $('#vendaDias').value = String(Number.isFinite(diff) ? Math.max(0, diff) : 10);
    const inpV = $('#vendaVencimento'); if (inpV) inpV.value = vencStr;
  } else {
    $('#vendaDias').value = '10';
    const inpV = $('#vendaVencimento'); if (inpV) inpV.value = '';
  }
  renderizarItensVenda();
  sincronizarStatusComPagamento();
  $('#botaoRegistrarVenda').textContent = 'Salvar alterações da venda';
  $('#botaoCancelarVenda').hidden = false;
  irPara('vendas');
  $('#formVenda').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cancelarEdicaoVenda() {
  estado.vendaEditandoId = '';
  estado.itensVenda = [];
  $('#formVenda').reset();
  if ($('#campoLocalizacaoVenda')) $('#campoLocalizacaoVenda').hidden = true;
  if ($('#vendaTipoEntrega')) $('#vendaTipoEntrega').value = 'retirada';
  if ($('#vendaLocalizacao')) $('#vendaLocalizacao').value = '';
  $('#vendaData').value = hojeIso();
  $('#vendaStatus').value = 'pendente';
  $('#vendaDias').value = '10';
  const inpV = $('#vendaVencimento'); if (inpV) inpV.value = '';
  $('#vendaQuantidade').value = '1';
  const s1 = $('#vendaSabor'); if (s1) s1.value = '';
  const s2 = $('#vendaSaborSuco'); if (s2) s2.value = '';
  const s3 = $('#vendaSaborRefrigerante'); if (s3) s3.value = '';
  const cs = $('#vendaComSuco'); if (cs) cs.value = 'nao';
  atualizarOpcoesProdutoVenda();
  $('#botaoRegistrarVenda').textContent = 'Salvar venda';
  $('#botaoCancelarVenda').hidden = true;
  renderizarItensVenda();
  sincronizarStatusComPagamento();
}

async function excluirVenda(id) {
  const venda = estado.vendas.find((v) => v.id === id);
  if (!venda) return;
  const ok = await confirmarAcao({
    titulo: 'Excluir venda',
    mensagem: `Excluir a venda de ${moeda.format(venda.total || 0)} (${venda.clienteNome || 'cliente'})? Essa ação remove a venda do sistema.`,
    botao: 'Excluir venda',
  });
  if (!ok) return;
  try {
    await api('/vendas/excluir', { method: 'POST', body: JSON.stringify({ id }) });
    if (estado.vendaEditandoId === id) cancelarEdicaoVenda();
    await carregarDados();
    toast('Venda excluída.');
  } catch (erro) { toast(erro.message, 'erro'); }
}

async function excluirProduto(id) {
  const produto = estado.produtos.find((p) => p.id === id);
  if (!produto) return;
  const ok = await confirmarAcao({
    titulo: 'Excluir produto',
    mensagem: `Excluir o produto "${produto.nome}"? Essa ação remove o produto da lista.`,
    botao: 'Excluir produto',
  });
  if (!ok) return;
  try {
    await api('/produtos/excluir', { method: 'POST', body: JSON.stringify({ id }) });
    if (estado.produtoEditandoId === id) cancelarEdicaoProduto();
    await carregarDados();
    toast('Produto excluído.');
  } catch (erro) {
    toast(erro.message, 'erro');
  }
}

/* ------------------------------------------------------------------ vendas -- */

function vendaEstaNoFiltro(venda, filtro) {
  if (filtro === 'todas') return true;
  const data = String(venda.data || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const hoje = hojeIso();
  if (filtro === 'hoje') return data === hoje;
  const atual = new Date(hoje + 'T00:00:00');
  const alvo = new Date(data + 'T00:00:00');
  if (filtro === 'semana') {
    const inicio = new Date(atual);
    inicio.setDate(inicio.getDate() - ((inicio.getDay() + 6) % 7));
    const fim = new Date(inicio);
    fim.setDate(fim.getDate() + 7);
    return alvo >= inicio && alvo < fim;
  }
  if (filtro === 'mes') {
    return alvo.getFullYear() === atual.getFullYear() && alvo.getMonth() === atual.getMonth();
  }
  if (filtro === 'ano') {
    return alvo.getFullYear() === atual.getFullYear();
  }
  return true;
}

function renderizarVendas() {
  const tbody = $('#tabelaVendas');
  tbody.textContent = '';
  const filtro = estado.filtroVendas || 'todas';
  const busca = String(estado.buscaVendas || '').trim().toLowerCase();
  const vendas = estado.vendas.filter((venda) => {
    if (!vendaEstaNoFiltro(venda, filtro)) return false;
    if (!busca) return true;
    const itens = (venda.itens || []).map((i) => i.produtoNome).join(' ');
    const alvo = `${venda.clienteNome || ''} ${venda.evento || ''} ${itens} ${venda.pagamento || ''} ${venda.formaPagamento || ''}`.toLowerCase();
    return alvo.includes(busca);
  });

  const rotulos = { todas: 'total', hoje: 'hoje', semana: 'nesta semana', mes: 'neste mês', ano: 'neste ano' };
  const sufixo = filtro === 'todas' ? '' : ` (${rotulos[filtro]})`;
  const sufixoBusca = busca ? ' (filtradas)' : sufixo;
  $('#contagemVendas').textContent = `${numero.format(vendas.length)} venda(s)${sufixoBusca}`;

  $$('.filtro[data-filtro]').forEach((botao) => {
    botao.classList.toggle('ativo', botao.dataset.filtro === filtro);
  });

  if (!vendas.length) {
    tabelaVazia(tbody, 8, filtro === 'todas'
      ? 'Nenhuma venda registrada. Preencha o formulário acima para lançar a primeira.'
      : 'Nenhuma venda encontrada neste período.');
    return;
  }

  const gruposPorEvento = new Map();
  for (const venda of vendas) {
    const nomeEvento = String(venda.evento || '').trim() || 'Sem evento';
    const chaveEvento = nomeEvento.toLocaleLowerCase('pt-BR');
    if (!gruposPorEvento.has(chaveEvento)) gruposPorEvento.set(chaveEvento, { nome: nomeEvento, vendas: [] });
    gruposPorEvento.get(chaveEvento).vendas.push(venda);
  }

  for (const grupo of gruposPorEvento.values()) {
    tbody.append(criar('tr', { classe: 'linha-separadora-evento' },
      criar('td', { colspan: 8 },
        criar('strong', { texto: grupo.nome }),
        criar('span', { texto: `${numero.format(grupo.vendas.length)} venda(s)` })
      )
    ));

    for (const venda of grupo.vendas) {
    const acoes = criar('div', { classe: 'linha-acoes' },
      criar('button', { classe: 'acao', type: 'button', onclick: () => editarVenda(venda.id) }, 'Editar'),
      criar('button', { classe: 'acao acao-perigo', type: 'button', onclick: () => excluirVenda(venda.id) }, 'Excluir')
    );
    const celulaItens = criar('div', { classe: 'celula-principal' });
    const itensVenda = venda.itens || [];
    if (!itensVenda.length) {
      celulaItens.append(criar('span', { texto: '—' }));
    } else {
      for (const item of itensVenda) {
        const produtoBase = item.produtoNomeBase || (item.produtoNome || '').split(' (')[0].split(' + ')[0] || item.produtoNome || 'Produto';
        const sabor = item.sabor ? ` • Sabor: ${item.sabor}` : '';
        const acomp = item.comRefrigerante ? 'Refrigerante' : (item.comSuco ? 'Suco' : 'Sem acompanhamento');
        const saborAcomp = item.comRefrigerante ? (item.saborRefrigerante ? ` (${item.saborRefrigerante})` : '') : (item.comSuco ? (item.saborSuco ? ` (${item.saborSuco})` : '') : '');
        const detalhe = `${item.quantidade}x ${produtoBase}${sabor} • ${acomp}${saborAcomp} — ${moeda.format(item.valorUnitario)} (=${moeda.format(Number(item.subtotal || (item.valorUnitario * item.quantidade) || 0))})`;
        celulaItens.append(criar('span', { texto: detalhe }));
      }
    }
    tbody.append(
      criar('tr', {},
        criar('td', {}, criar('div', { classe: 'celula-principal' },
          criar('strong', { texto: formatarData(venda.data) }),
          criar('span', { texto: formatarDataHora(venda.criadoEm) })
        )),
        criar('td', { texto: venda.clienteNome || '—' }),
        criar('td', { texto: venda.evento || '—' }),
        criar('td', {}, celulaItens),
        criar('td', { classe: 'alinhar-direita', texto: moeda.format(venda.total) }),
        criar('td', { texto: venda.formaPagamento || venda.pagamento || '—' }),
        criar('td', {}, seloSituacao(venda)),
        criar('td', { classe: 'alinhar-direita' }, acoes)
      )
    );
    }
  }
}

/* ---------------------------------------------------------------- clientes -- */

function renderizarClientes() {
  const tbody = $('#tabelaClientes');
  tbody.textContent = '';
  $('#contagemClientes').textContent = `${numero.format(estado.clientes.length)} cliente(s) cadastrado(s)`;

  if (!estado.clientes.length) {
    tabelaVazia(tbody, 4, 'Nenhum cliente cadastrado. Use o formulário acima para começar.');
    return;
  }

  for (const cliente of estado.clientes) {
    const enderecoLinha = [cliente.endereco, cliente.numero].filter(Boolean).join(', ');
    const acoes = criar('div', { classe: 'linha-acoes' });
    const linkMapa = cliente.localizacao || cliente.maps || '';

    if (linkMapa) {
      acoes.append(criar('a', {
        classe: 'acao acao-mapa',
        href: linkMapa,
        target: '_blank',
        rel: 'noopener noreferrer',
        title: 'Abrir localização no Google Maps',
      }, icone('mapa'), cliente.localizacao ? 'Abrir localização' : 'Abrir no Maps'));
    }
    if (cliente.telefone) {
      acoes.append(criar('a', {
        classe: 'acao',
        href: 'https://wa.me/55' + String(cliente.telefone).replace(/\D/g, ''),
        target: '_blank',
        rel: 'noopener noreferrer',
        title: 'Conversar no WhatsApp',
      }, icone('telefone'), 'WhatsApp'));
    }
    acoes.append(criar('button', { classe: 'acao', type: 'button', onclick: () => editarCliente(cliente.id) }, 'Editar'));
    acoes.append(criar('button', { classe: 'acao acao-perigo', type: 'button', onclick: () => excluirCliente(cliente.id) }, 'Excluir'));

    const detalheEndereco = [cliente.complemento, cliente.cidade].filter(Boolean).join(' — ');
    tbody.append(
      criar('tr', {},
        criar('td', {}, criar('div', { classe: 'celula-principal' },
          criar('strong', { texto: cliente.nome }),
          criar('span', { texto: cliente.localizacao ? 'Localização do cliente salva' : (cliente.complemento || cliente.cidade || '') })
        )),
        criar('td', { texto: formatarTelefone(cliente.telefone) }),
        criar('td', {}, criar('div', { classe: 'celula-principal' },
          criar('span', { texto: enderecoLinha || '—' }),
          criar('span', { texto: detalheEndereco || '—' })
        )),
        criar('td', {}, acoes)
      )
    );
  }
}

function editarCliente(id) {
  const c = estado.clientes.find((x) => x.id === id);
  if (!c) return;
  estado.clienteEditandoId = id;
  $('#clienteNome').value = c.nome || '';
  $('#clienteTelefone').value = formatarTelefone(c.telefone || '');
  $('#clienteEndereco').value = c.endereco || '';
  $('#clienteNumero').value = c.numero || '';
  $('#clienteCidade').value = c.cidade || '';
  $('#clienteComplemento').value = c.complemento || '';
  $('#clienteLocalizacao').value = c.localizacao || '';
  $('#botaoSalvarCliente').textContent = 'Salvar alterações';
  $('#botaoCancelarCliente').hidden = false;
  $('#formCliente').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cancelarEdicaoCliente() {
  estado.clienteEditandoId = '';
  $('#formCliente').reset();
  $('#botaoSalvarCliente').textContent = 'Cadastrar cliente';
  $('#botaoCancelarCliente').hidden = true;
}

async function excluirCliente(id) {
  const c = estado.clientes.find((x) => x.id === id);
  if (!c) return;
  const ok = await confirmarAcao({
    titulo: 'Excluir cliente',
    mensagem: `Excluir o cliente "${c.nome}"? Essa ação remove o cliente da lista.`,
    botao: 'Excluir cliente',
  });
  if (!ok) return;
  try {
    await api('/clientes/excluir', { method: 'POST', body: JSON.stringify({ id }) });
    if (estado.clienteEditandoId === id) cancelarEdicaoCliente();
    await carregarDados();
    toast('Cliente excluído.');
  } catch (erro) { toast(erro.message, 'erro'); }
}

function situacaoDoPedido(status) {
  const s = (status || '').trim().toLowerCase();
  if (s === 'pronto') return { classe: 'pronto', texto: 'Pronto' };
  if (s === 'em_preparo') return { classe: 'preparo', texto: 'Em preparo' };
  return { classe: 'pendente', texto: 'Ainda não começou' };
}

async function carregarUsuarios() {
  if (estado.usuario?.papel !== 'administrador') return;
  const corpo = $('#tabelaUsuarios');
  if (corpo) corpo.innerHTML = '<tr><td class="vazio" colspan="5">Carregando usuários...</td></tr>';
  try {
    const resposta = await api('/usuarios');
    estado.usuarios = resposta.itens || [];
    renderizarUsuarios();
  } catch (erro) {
    if (corpo) corpo.innerHTML = '<tr><td class="vazio" colspan="5"></td></tr>';
    toast(erro.message, 'erro');
  }
}

function renderizarUsuarios() {
  const corpo = $('#tabelaUsuarios');
  if (!corpo) return;
  corpo.textContent = '';
  if (!estado.usuarios.length) {
    corpo.append(criar('tr', {}, criar('td', { classe: 'vazio', colspan: 5 }, 'Nenhum usuário cadastrado.')));
    return;
  }
  const rotulosStatus = { pendente: 'Aguardando aprovação', aprovado: 'Aprovado', bloqueado: 'Bloqueado' };
  const rotulosPapel = { administrador: 'Administrador', operador: 'Operador', consulta: 'Somente consulta' };
  for (const usuario of estado.usuarios) {
    const status = criar('select', { 'data-status-usuario': usuario.id, disabled: usuario.principal });
    for (const valor of ['pendente', 'aprovado', 'bloqueado']) {
      const opcao = criar('option', { value: valor }, rotulosStatus[valor]);
      opcao.selected = usuario.status === valor;
      status.append(opcao);
    }
    const papel = criar('select', { 'data-papel-usuario': usuario.id, disabled: usuario.principal });
    for (const valor of ['administrador', 'operador', 'consulta']) {
      const opcao = criar('option', { value: valor }, rotulosPapel[valor]);
      opcao.selected = usuario.papel === valor;
      papel.append(opcao);
    }
    const acoes = criar('div', { classe: 'linha-acoes' });
    if (usuario.principal) {
      acoes.append(criar('span', { classe: 'texto-suave' }, 'Administrador principal'));
    } else {
      acoes.append(criar('button', { classe: 'acao', type: 'button', 'data-salvar-usuario': usuario.id }, 'Salvar'));
      if (estado.usuario?.principal) {
        acoes.append(criar('button', {
          classe: 'acao acao-perigo', type: 'button',
          onclick: () => excluirUsuario(usuario.id),
        }, 'Excluir'));
      }
    }
    corpo.append(criar('tr', {},
      criar('td', {}, criar('strong', { texto: usuario.nome || 'Usuário' }), usuario.principal ? criar('span', { classe: 'nota' }, 'Conta principal') : null),
      criar('td', { texto: usuario.email || '—' }),
      criar('td', {}, status),
      criar('td', {}, papel),
      criar('td', {}, acoes)
    ));
  }
}

async function excluirUsuario(id) {
  const usuario = (estado.usuarios || []).find((item) => String(item.id) === String(id));
  if (!usuario || usuario.principal) return;
  const ok = await confirmarAcao({
    titulo: 'Excluir usuário',
    mensagem: `Excluir permanentemente a conta de "${usuario.nome || usuario.email}"? O usuário perderá o acesso e os dados vinculados à conta também serão apagados. Esta ação não pode ser desfeita.`,
    botao: 'Excluir conta',
  });
  if (!ok) return;
  try {
    await api('/usuarios/excluir', { method: 'POST', body: JSON.stringify({ id }) });
    toast('Conta excluída.');
    await carregarUsuarios();
  } catch (erro) { toast(erro.message, 'erro'); }
}

async function salvarPermissaoUsuario(id, botao) {
  const status = $('[data-status-usuario="' + id + '"]')?.value;
  const papel = $('[data-papel-usuario="' + id + '"]')?.value;
  if (!status || !papel) return;
  ocupado(botao, 'Salvando...');
  try {
    await api('/usuarios/gerenciar', { method: 'POST', body: JSON.stringify({ id, status, papel }) });
    toast('Permissões atualizadas.');
    await carregarUsuarios();
  } catch (erro) {
    toast(erro.message, 'erro');
  } finally {
    liberar(botao);
  }
}

function renderizarPedidos() {
  const tbody = $('#tabelaPedidos');
  if (!tbody) return;
  tbody.textContent = '';
  const pedidos = estado.pedidos || [];
  if (!pedidos.length) {
    tbody.append(criar('tr', {}, criar('td', { classe: 'vazio', colspan: 6 }, 'Nenhum pedido registrado. Use o formulário acima para começar.')));
    return;
  }
  const grupos = new Map();
  for (const pedido of pedidos) {
    const evento = String(pedido.evento || '').trim() || 'Pedidos sem evento';
    if (!grupos.has(evento)) grupos.set(evento, []);
    grupos.get(evento).push(pedido);
  }
  for (const [evento, itensDoEvento] of grupos) {
    tbody.append(criar('tr', { classe: 'linha-grupo-pedidos' },
      criar('td', { colspan: 6 },
        criar('div', { classe: 'titulo-grupo-pedidos' },
          criar('strong', { texto: evento }),
          criar('span', { texto: itensDoEvento.length + (itensDoEvento.length === 1 ? ' pedido' : ' pedidos') })
        )
      )
    ));
    for (const pedido of itensDoEvento) {
      const cliente = estado.clientes.find((c) => c.id === pedido.clienteId) || { nome: pedido.clienteNome || '—' };
      const situacao = situacaoDoPedido(pedido.status);
      const totalItens = Number(pedido.quantidade || 0) || (pedido.itens || []).reduce((s, i) => s + Number(i.quantidade || 0), 0);
      const total = Number(pedido.total || 0) || (pedido.itens || []).reduce((s, i) => s + Number(i.valorUnitario || 0) * Number(i.quantidade || 0), 0);
      const nomeProduto = pedido.produtoNome || (pedido.itens && pedido.itens[0] && pedido.itens[0].produtoNome) || '—';
      tbody.append(criar('tr', { classe: 'linha-pedido-item' },
        criar('td', {}, criar('strong', { texto: cliente.nome || '—' })),
        criar('td', {}, criar('div', { classe: 'celula-principal' },
          criar('strong', { texto: nomeProduto }),
          pedido.observacao ? criar('span', { texto: 'Obs.: ' + pedido.observacao }) : null
        )),
        criar('td', { classe: 'alinhar-direita', texto: numero.format(totalItens) }),
        criar('td', { classe: 'alinhar-direita', texto: moeda.format(total) }),
        criar('td', {}, criar('span', { classe: 'selo-situacao ' + situacao.classe, texto: situacao.texto })),
        criar('td', { classe: 'acoes-tabela' }, criar('div', { classe: 'linha-acoes' },
          criar('button', { classe: 'acao', type: 'button', 'data-pedido-id': pedido.id, onclick: () => atualizarStatusPedido(pedido.id) }, 'Status'),
          criar('button', { classe: 'acao', type: 'button', onclick: () => editarPedido(pedido.id) }, 'Editar'),
          criar('button', { classe: 'acao acao-perigo', type: 'button', onclick: () => excluirPedido(pedido.id) }, 'Excluir')
        ))
      ));
    }
  }
}

async function renderizarEntregas() {
  const area = $('#listaEntregas');
  if (!area) return;
  area.textContent = '';
  const pedidos = (estado.pedidos || []).filter((p) => p.tipoEntrega === 'entrega');
  if (!pedidos.length) {
    area.append(criar('p', { classe: 'vazio-entregas', texto: 'Nenhuma venda marcada para entrega. Na aba Vendas, selecione “Entrega ao cliente” ao registrar a venda.' }));
    return;
  }
  for (const pedido of pedidos) {
    const cliente = estado.clientes.find((c) => String(c.id) === String(pedido.clienteId)) || {};
    const nome = pedido.clienteNome || cliente.nome || 'Cliente';
    const telefone = pedido.telefoneEntrega || cliente.telefone || '';
    const endereco = pedido.enderecoEntrega || [cliente.endereco, cliente.numero, cliente.complemento, cliente.cidade].filter(Boolean).join(', ');
    const mapa = pedido.localizacaoEntrega || cliente.localizacao || cliente.maps || '';
    const itens = (pedido.itens || []).map((i) => `${i.quantidade || 1}x ${i.produtoNome || 'Produto'}`).join(', ') || `${pedido.quantidade || 1}x ${pedido.produtoNome || 'Pedido'}`;
    const entregue = pedido.entregaStatus === 'entregue';
    const card = criar('article', { classe: 'cartao-entrega' });
    const topo = criar('div', { classe: 'topo-entrega' },
      criar('div', {}, criar('strong', { texto: nome }), criar('span', { classe: 'selo-situacao ' + (entregue ? 'recebido' : 'pendente'), texto: entregue ? 'Entregue' : 'Aguardando entrega' })),
      criar('strong', { texto: itens })
    );
    const contato = criar('div', { classe: 'dados-entrega' },
      criar('p', {}, criar('strong', { texto: 'WhatsApp: ' }), telefone ? formatarTelefone(telefone) : 'Não informado'),
      criar('p', {}, criar('strong', { texto: 'Endereço: ' }), endereco || 'Endereço não cadastrado'),
      criar('p', {}, criar('strong', { texto: 'Observação: ' }), pedido.observacao || '—')
    );
    const entregador = criar('div', { classe: 'dados-entregador' });
    const tituloEntregador = criar('label', { texto: 'Entregador responsável' });
    const campoEntregador = criar('input', { type: 'text', maxlength: '80', placeholder: 'Nome do entregador', value: pedido.entregador || '' });
    const corEntregador = criar('select', { 'aria-label': 'Cor do entregador' });
    const coresEntregador = [
      ['#2563eb', 'Azul'], ['#16a34a', 'Verde'], ['#dc2626', 'Vermelho'],
      ['#9333ea', 'Roxo'], ['#ea580c', 'Laranja'], ['#0891b2', 'Turquesa'],
      ['#be185d', 'Rosa'], ['#475569', 'Cinza']
    ];
    for (const [valor, rotulo] of coresEntregador) corEntregador.append(criar('option', { value: valor }, rotulo));
    corEntregador.value = pedido.corEntregador || '#2563eb';
    const salvarEntregador = criar('button', { classe: 'botao botao-secundario', type: 'button', onclick: () => salvarResponsavelEntrega(pedido.id, campoEntregador, corEntregador) }, 'Salvar entregador');
    entregador.append(tituloEntregador, campoEntregador, corEntregador, salvarEntregador);
    if (pedido.entregador) {
      const etiqueta = criar('span', { classe: 'etiqueta-entregador', texto: pedido.entregador });
      etiqueta.style.backgroundColor = pedido.corEntregador || '#2563eb';
      etiqueta.style.color = '#ffffff';
      topo.append(etiqueta);
    }
    const acoes = criar('div', { classe: 'acoes-entrega' });
    if (telefone) acoes.append(criar('a', { classe: 'botao botao-secundario', href: 'https://wa.me/55' + String(telefone).replace(/\\D/g, ''), target: '_blank', rel: 'noopener noreferrer' }, 'WhatsApp'));
    if (mapa) acoes.append(criar('a', { classe: 'botao botao-secundario', href: mapa, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir localização'));
    else if (endereco) acoes.append(criar('a', { classe: 'botao botao-secundario', href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(endereco), target: '_blank', rel: 'noopener noreferrer' }, 'Buscar endereço no Maps'));
    acoes.append(criar('button', { classe: 'botao botao-secundario', type: 'button', onclick: () => editarPedido(pedido.id) }, 'Editar dados'));
    if (!entregue) acoes.append(criar('button', { classe: 'botao botao-principal', type: 'button', onclick: () => marcarEntregaConcluida(pedido.id) }, 'Marcar como entregue'));
    else acoes.append(criar('button', { classe: 'botao botao-secundario', type: 'button', onclick: () => atualizarStatusEntrega(pedido.id, 'pendente') }, 'Reabrir entrega'));
    card.append(topo, contato, entregador, acoes);
    area.append(card);
  }
}

async function salvarResponsavelEntrega(id, campo, seletorCor) {
  const entregador = String(campo.value || '').trim();
  if (!entregador) return toast('Informe o nome do entregador.', 'aviso');
  try {
    const dados = await api('/entregas/status', {
      method: 'POST',
      body: JSON.stringify({ id, entregador, corEntregador: seletorCor.value }),
    });
    const indice = estado.pedidos.findIndex((p) => String(p.id) === String(id));
    if (indice >= 0) estado.pedidos[indice] = dados.pedido || { ...estado.pedidos[indice], entregador, corEntregador: seletorCor.value };
    renderizarEntregas();
    toast('Entregador salvo com sucesso.');
  } catch (erro) { toast(erro.message, 'erro'); }
}

async function atualizarStatusEntrega(id, entregaStatus) {
  try {
    await api('/entregas/status', { method: 'POST', body: JSON.stringify({ id, entregaStatus }) });
    const pedido = estado.pedidos.find((p) => String(p.id) === String(id));
    if (pedido) pedido.entregaStatus = entregaStatus;
    renderizarEntregas();
    toast(entregaStatus === 'entregue' ? 'Entrega concluída.' : 'Entrega reaberta.');
  } catch (erro) { toast(erro.message, 'erro'); }
}

function marcarEntregaConcluida(id) {
  atualizarStatusEntrega(id, 'entregue');
}

async function atualizarStatusPedido(pedidoId) {
  const novosStatus = ['pendente', 'em_preparo', 'pronto'];
  const pedido = estado.pedidos.find((p) => p.id === pedidoId);
  if (!pedido) return toast('Pedido nao encontrado.', 'erro');

  const indiceAtual = novosStatus.indexOf((pedido.status || 'pendente').trim().toLowerCase());
  const proximoIndice = (indiceAtual + 1) % novosStatus.length;
  const proximoStatus = novosStatus[proximoIndice];
  const botao = [...$('#tabelaPedidos').querySelectorAll('[data-pedido-id]')].find((item) => item.dataset.pedidoId === String(pedidoId));
  if (botao) ocupado(botao, 'Salvando...');

  try {
    const dados = await api('/pedidos/atualizar', {
      method: 'POST',
      body: JSON.stringify({ id: pedido.id, status: proximoStatus }),
    });
    const atualizado = dados.pedido || { ...pedido, status: proximoStatus };
    const indice = estado.pedidos.findIndex((item) => item.id === pedidoId);
    if (indice >= 0) estado.pedidos[indice] = atualizado;
    renderizarPedidos();
    toast('Status atualizado para: ' + proximoStatus.replace('_', ' '));
  } catch (erro) {
    toast(erro.message, 'erro');
  } finally {
    if (botao) liberar(botao);
  }
}

function editarPedido(id) {
  const pedido = estado.pedidos.find((p) => p.id === id);
  if (!pedido) return;
  estado.pedidoEditandoId = id;
  const cartao = $('#cartaoEditarPedido');
  if (cartao) cartao.hidden = false;
  const cliente = $('#pedidoCliente'); if (cliente) cliente.value = pedido.clienteId || '';
  const produto = $('#pedidoProduto'); if (produto) produto.value = pedido.produtoId || (pedido.itens && pedido.itens[0] && pedido.itens[0].produtoId) || '';
  const qtd = $('#pedidoQuantidade'); if (qtd) qtd.value = pedido.quantidade || 1;
  const st = $('#pedidoStatus'); if (st) st.value = pedido.status || 'pendente';
  const obs = $('#pedidoObservacao'); if (obs) obs.value = pedido.observacao || '';
  const tipo = $('#pedidoTipoEntrega'); if (tipo) tipo.value = pedido.tipoEntrega || 'retirada';
  const localizacao = $('#pedidoLocalizacao'); if (localizacao) localizacao.value = pedido.localizacaoEntrega || '';
  const err = $('#erroPedido'); if (err) err.hidden = true;
  if (cartao) cartao.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function cancelarEdicaoPedido() {
  estado.pedidoEditandoId = '';
  const form = $('#formPedido');
  if (form) form.reset();
  const qtd = $('#pedidoQuantidade');
  if (qtd) qtd.value = '1';
  const cartao = $('#cartaoEditarPedido');
  if (cartao) cartao.hidden = true;
  const err = $('#erroPedido'); if (err) err.hidden = true;
}

async function excluirPedido(id) {
  const pedido = estado.pedidos.find((p) => p.id === id);
  if (!pedido) return;
  const ok = await confirmarAcao({
    titulo: 'Excluir pedido',
    mensagem: `Excluir o pedido de "${pedido.clienteNome || 'cliente'}" (${pedido.produtoNome || 'pedido'})?`,
    botao: 'Excluir pedido',
  });
  if (!ok) return;
  try {
    await api('/pedidos/excluir', { method: 'POST', body: JSON.stringify({ id }) });
    if (estado.pedidoEditandoId === id) cancelarEdicaoPedido();
    await carregarDados();
    toast('Pedido excluído.');
  } catch (erro) { toast(erro.message, 'erro'); }
}

/* ------------------------------------------------------- seletores e itens -- */

function atualizarSeletores() {
  const clienteInput = $('#vendaCliente');
  const listaClientes = $('#listaClientesVenda');
  const produtoSelect = $('#vendaProduto');
  if (clienteInput) {
    const atual = clienteInput.value;
    if (listaClientes) {
      listaClientes.textContent = '';
      for (const cliente of estado.clientes) {
        const tel = cliente.telefone ? ` — ${formatarTelefone(cliente.telefone)}` : '';
        listaClientes.append(criar('option', { value: cliente.nome }, `${cliente.nome}${tel}`));
      }
    }
    // preserve typed value (name)
    if (atual && !estado.clientes.some((c) => c.nome === atual || c.id === atual)) {
      // keep as typed
    }
  }

  if (produtoSelect) {
    const produtoAtual = produtoSelect.value;
    produtoSelect.textContent = '';
    produtoSelect.append(criar('option', { value: '' }, 'Selecione um produto...'));
    for (const produto of estado.produtos) {
      const disponivel = Math.max(0, estoqueDisponivel(produto));
      const rotulo = `${produto.nome} — ${moeda.format(produto.valor)} (${numero.format(disponivel)} em estoque)`;
      const opcao = criar('option', { value: produto.id }, rotulo);
      if (disponivel <= 0) opcao.disabled = true;
      produtoSelect.append(opcao);
    }
    if (estado.produtos.some((produto) => produto.id === produtoAtual)) produtoSelect.value = produtoAtual;
  }

  const pedidoCliente = $('#pedidoCliente');
  if (pedidoCliente) {
    const atual = pedidoCliente.value;
    pedidoCliente.textContent = '';
    pedidoCliente.append(criar('option', { value: '' }, 'Selecione um cliente...'));
    for (const cliente of estado.clientes) {
      pedidoCliente.append(criar('option', { value: cliente.id }, cliente.nome));
    }
    if (estado.clientes.some((c) => c.id === atual)) pedidoCliente.value = atual;
  }

  const pedidoProduto = $('#pedidoProduto');
  if (pedidoProduto) {
    const atual = pedidoProduto.value;
    pedidoProduto.textContent = '';
    pedidoProduto.append(criar('option', { value: '' }, 'Selecione um produto...'));
    for (const produto of estado.produtos) {
      pedidoProduto.append(criar('option', { value: produto.id }, `${produto.nome} — ${moeda.format(produto.valor)}`));
    }
    if (estado.produtos.some((p) => p.id === atual)) pedidoProduto.value = atual;
  }

  atualizarOpcoesProdutoVenda();
}

function atualizarOpcoesProdutoVenda() {
  const produtoId = $('#vendaProduto')?.value || '';
  const produto = estado.produtos.find((p) => p.id === produtoId);
  const wrap = $('#opcoesProdutoVenda');
  const campoSabor = $('#campoSaborProduto');
  const campoComSuco = $('#campoComSuco');
  const campoSaborSuco = $('#campoSaborSuco');
  const campoSaborRefri = $('#campoSaborRefrigerante');
  const selSabor = $('#vendaSabor');
  const selAcomp = $('#vendaComSuco');
  const selSaborSuco = $('#vendaSaborSuco');
  const selRefri = $('#vendaSaborRefrigerante');
  if (!wrap) return;

  const sabores = Array.isArray(produto?.sabores) ? produto.sabores : [];
  const saboresSuco = Array.isArray(produto?.saboresSuco) ? produto.saboresSuco : [];
  const saboresRefri = Array.isArray(produto?.saboresRefrigerante) ? produto.saboresRefrigerante : [];
  const temSuco = !!produto?.permiteSuco || Number(produto?.precoComSuco) > 0 || saboresSuco.length > 0;
  const temRefri = !!produto?.permiteRefrigerante || Number(produto?.precoComRefrigerante) > 0 || saboresRefri.length > 0;
  const temAcomp = temSuco || temRefri;

  if (selSabor) {
    selSabor.textContent = '';
    selSabor.append(criar('option', { value: '' }, 'Selecione o sabor...'));
    for (const s of sabores) {
      let rotulo = s;
      if (temEstoquePorSabor(produto)) {
        const disp = estoqueSaborDisponivelParaVenda(produto, s);
        rotulo = `${s} (${Math.max(0, Number(disp || 0))} disp.)`;
        const opt = criar('option', { value: s }, rotulo);
        if (Number(disp || 0) <= 0) opt.disabled = true;
        selSabor.append(opt);
      } else {
        selSabor.append(criar('option', { value: s }, s));
      }
    }
  }
  if (selSaborSuco) {
    selSaborSuco.textContent = '';
    selSaborSuco.append(criar('option', { value: '' }, 'Selecione o suco...'));
    for (const s of saboresSuco) selSaborSuco.append(criar('option', { value: s }, s));
  }
  if (selRefri) {
    selRefri.textContent = '';
    selRefri.append(criar('option', { value: '' }, 'Selecione o refrigerante...'));
    for (const s of saboresRefri) selRefri.append(criar('option', { value: s }, s));
  }
  if (selAcomp) {
    Array.from(selAcomp.options).forEach((o) => {
      if (o.value === 'suco') o.hidden = !temSuco;
      if (o.value === 'refrigerante') o.hidden = !temRefri;
    });
    if (selAcomp.value === 'suco' && !temSuco) selAcomp.value = 'nao';
    if (selAcomp.value === 'refrigerante' && !temRefri) selAcomp.value = 'nao';
  }

  if (campoSabor) campoSabor.hidden = sabores.length === 0;
  if (campoComSuco) campoComSuco.hidden = !temAcomp;
  const acomp = selAcomp?.value || 'nao';
  if (campoSaborSuco) campoSaborSuco.hidden = !(acomp === 'suco' && saboresSuco.length > 0);
  if (campoSaborRefri) campoSaborRefri.hidden = !(acomp === 'refrigerante' && saboresRefri.length > 0);
  wrap.hidden = !(sabores.length > 0 || temAcomp);
}

function precoVendaProduto(produto, comSuco, comRefrigerante) {
  if (comRefrigerante && Number(produto?.precoComRefrigerante) > 0) return Number(produto.precoComRefrigerante);
  if (comSuco && Number(produto?.precoComSuco) > 0) return Number(produto.precoComSuco);
  return Number(produto?.valor || 0);
}

function nomeItemVenda(produto, sabor, comSuco, saborSuco, comRefrigerante, saborRefrigerante) {
  let nome = produto?.nome || 'Produto';
  if (sabor) nome += ` (${sabor})`;
  if (comSuco) nome += saborSuco ? ` + Suco (${saborSuco})` : ' + Suco';
  if (comRefrigerante) nome += saborRefrigerante ? ` + Refrigerante (${saborRefrigerante})` : ' + Refrigerante';
  return nome;
}

function totalItensVenda() {
  return estado.itensVenda.reduce((soma, item) => soma + item.valorUnitario * item.quantidade, 0);
}

function renderizarItensVenda() {
  const area = $('#itensVenda');
  if (!area) return;
  area.textContent = '';

  if (!estado.itensVenda.length) {
    area.append(criar('p', { classe: 'itens-vazio', texto: 'Nenhum item adicionado. Escolha um produto acima e clique em "Adicionar item".' }));
  } else {
    estado.itensVenda.forEach((item, indice) => {
      const subtotal = item.valorUnitario * item.quantidade;
      area.append(
        criar('div', { classe: 'item-venda' },
          miniaturaProduto(estado.produtos.find((produto) => String(produto.id) === String(item.produtoId)) || { nome: item.nome }),
          criar('div', { classe: 'item-venda-dados' },
            criar('strong', { texto: item.nome }),
            criar('span', { texto: `${item.quantidade} x ${moeda.format(item.valorUnitario)}` })
          ),
          criar('span', { classe: 'item-venda-subtotal', texto: moeda.format(subtotal) }),
          criar('button', {
            classe: 'item-venda-remover',
            type: 'button',
            title: 'Remover item (antes de salvar a venda)',
            onclick: () => {
              estado.itensVenda.splice(indice, 1);
              renderizarItensVenda();
            },
          }, icone('x'))
        )
      );
    });
  }

  $('#totalVenda').textContent = moeda.format(totalItensVenda());
}

function adicionarItemVenda() {
  const produtoId = $('#vendaProduto').value;
  const quantidade = parseInt($('#vendaQuantidade').value, 10);

  if (!produtoId) return toast('Selecione um produto para adicionar.', 'erro');
  if (!Number.isInteger(quantidade) || quantidade < 1) return toast('Informe uma quantidade válida.', 'erro');

  const produto = estado.produtos.find((item) => item.id === produtoId);
  if (!produto) return toast('Produto não encontrado. Atualize a página.', 'erro');

  const sabores = Array.isArray(produto.sabores) ? produto.sabores : [];
  const saboresSuco = Array.isArray(produto.saboresSuco) ? produto.saboresSuco : [];
  const saboresRefri = Array.isArray(produto.saboresRefrigerante) ? produto.saboresRefrigerante : [];
  const sabor = ($('#vendaSabor')?.value || '').trim();
  const acomp = ($('#vendaComSuco')?.value || 'nao');
  const comSuco = acomp === 'suco';
  const comRefrigerante = acomp === 'refrigerante';
  const saborSuco = comSuco ? ($('#vendaSaborSuco')?.value || '').trim() : '';
  const saborRefrigerante = comRefrigerante ? ($('#vendaSaborRefrigerante')?.value || '').trim() : '';

  if (sabores.length > 0 && !sabor) return toast('Selecione o sabor do produto.', 'erro');
  if (comSuco && saboresSuco.length > 0 && !saborSuco) return toast('Selecione o sabor do suco.', 'erro');
  if (comRefrigerante && saboresRefri.length > 0 && !saborRefrigerante) return toast('Selecione o refrigerante.', 'erro');

  if (temEstoquePorSabor(produto)) {
    const dispSabor = estoqueSaborDisponivelParaVenda(produto, sabor);
    if (dispSabor !== null && dispSabor <= 0) {
      return toast(`"${produto.nome}" (${sabor}) está sem estoque disponível para esta venda.`, 'erro');
    }
    if (dispSabor !== null && quantidade > dispSabor) {
      return toast(`Estoque insuficiente para "${produto.nome}" (${sabor}). Disponível: ${numero.format(dispSabor)} unidade(s).`, 'erro');
    }
  } else {
    const disponivel = estoqueDisponivelParaVenda(produto);
    if (disponivel <= 0) {
      return toast(`"${produto.nome}" está sem estoque disponível para esta venda.`, 'erro');
    }
    if (quantidade > disponivel) {
      return toast(`Estoque insuficiente para "${produto.nome}". Disponível: ${numero.format(disponivel)} unidade(s).`, 'erro');
    }
  }
  if (comSuco) {
    const dispSuco = estoqueAcompDisponivelParaVenda(produto, 'suco');
    if (dispSuco !== Infinity && quantidade > dispSuco) {
      return toast(`Estoque de suco insuficiente para "${produto.nome}". Disponível: ${numero.format(Math.max(0, dispSuco))} unidade(s).`, 'erro');
    }
  }
  if (comRefrigerante) {
    const dispRefri = estoqueAcompDisponivelParaVenda(produto, 'refrigerante');
    if (dispRefri !== Infinity && quantidade > dispRefri) {
      return toast(`Estoque de refrigerante insuficiente para "${produto.nome}". Disponível: ${numero.format(Math.max(0, dispRefri))} unidade(s).`, 'erro');
    }
  }

  const nome = nomeItemVenda(produto, sabor, comSuco, saborSuco, comRefrigerante, saborRefrigerante);
  const valorUnitario = precoVendaProduto(produto, comSuco, comRefrigerante);
  const acompanhamento = comRefrigerante ? 'refrigerante' : (comSuco ? 'suco' : 'nenhum');
  const chave = JSON.stringify({ produtoId, sabor, comSuco, saborSuco, comRefrigerante, saborRefrigerante });
  const existente = estado.itensVenda.find((item) => item._chave === chave);
  if (existente) existente.quantidade += quantidade;
  else estado.itensVenda.push({ produtoId, nome, valorUnitario, quantidade, sabor, acompanhamento, comSuco, saborSuco, comRefrigerante, saborRefrigerante, _chave: chave });

  $('#vendaQuantidade').value = '1';
  const selSabor = $('#vendaSabor'); if (selSabor) selSabor.value = '';
  const selSaborSuco = $('#vendaSaborSuco'); if (selSaborSuco) selSaborSuco.value = '';
  const selRefri = $('#vendaSaborRefrigerante'); if (selRefri) selRefri.value = '';
  const selAcomp = $('#vendaComSuco'); if (selAcomp) selAcomp.value = 'nao';
  atualizarOpcoesProdutoVenda();
  renderizarItensVenda();
}

/* ---------------------------------------------------------------- planilha -- */

const rotulosColecao = { usuarios: 'Usuários', produtos: 'Produtos', clientes: 'Clientes', vendas: 'Vendas' };

async function carregarInfoPlanilha() {
  const lista = $('#detalhesPlanilha');
  try {
    const dados = await api('/planilha/info');
    const info = dados.planilha;
    lista.textContent = '';
    const linhas = [
      ['Arquivo', info.caminho],
      ['Tamanho', formatarTamanho(info.tamanho)],
      ['áltima geração', info.atualizadoEm ? formatarDataHora(info.atualizadoEm) : '—'],
      ['Backups diários', `${numero.format(info.backups || 0)} arquivo(s)`],
      ['Cópias em', info.pastaBackups],
    ];
    for (const [rotulo, valor] of linhas) {
      lista.append(criar('dt', { texto: rotulo }), criar('dd', { texto: valor }));
    }
  } catch (erro) {
    toast(erro.message, 'erro');
  }
}

async function verificarIntegridade() {
  const area = $('#resultadoIntegridade');
  area.textContent = '';
  area.append(criar('p', { classe: 'texto-suave', texto: 'Verificando registros...' }));
  try {
    const dados = await api('/integridade');
    const integridade = dados.integridade;
    area.textContent = '';

    area.append(criar('div', { classe: 'integridade-topo ' + (integridade.ok ? 'ok' : 'falha') },
      icone(integridade.ok ? 'escudo' : 'alerta'),
      integridade.ok ? 'Todos os registros conferem com a trilha de auditoria.' : 'Foram encontradas divergências nos dados.'
    ));

    for (const colecao of integridade.colecoes || []) {
      area.append(criar('div', { classe: 'linha-colecao' },
        criar('span', { texto: rotulosColecao[colecao.colecao] || colecao.colecao }),
        criar('span', { texto: `${numero.format(colecao.registros)} registro(s)` }),
        criar('span', { classe: 'selo ' + (colecao.status === 'integro' ? 'ok' : 'falha') },
          icone(colecao.status === 'integro' ? 'ok' : 'alerta'),
          colecao.status === 'integro' ? 'íntegro' : 'alterado'
        )
      ));
    }

    for (const problema of integridade.problemas || []) {
      area.append(criar('p', { classe: 'mensagem-erro', texto: problema }));
    }

    area.append(criar('p', { classe: 'texto-suave', texto: 'Verificado em ' + formatarDataHora(integridade.verificadoEm) }));
  } catch (erro) {
    area.textContent = '';
    area.append(criar('p', { classe: 'mensagem-erro', texto: erro.message }));
  }
}

async function baixarPlanilha() {
  const botao = $('#botaoBaixarPlanilha');
  ocupado(botao, 'Gerando...');
  try {
    const resposta = await fetch('/api/planilha', { headers: { Authorization: 'Bearer ' + estado.token } });
    if (!resposta.ok) throw new Error('Não foi possível gerar a planilha.');
    const blob = await resposta.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Controle_de_Vendas_${hojeIso()}.${window.__nuvemArquivoExt || 'xlsx'}`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast('Download da planilha iniciado.');
  } catch (erro) {
    if (erro instanceof TypeError) {
      mostrarAvisoServidor();
      toast(mensagemSemServidor(), 'erro');
      return;
    }
    toast(erro.message, 'erro');
  } finally {
    liberar(botao);
  }
}

async function atualizarPlanilha() {
  const botao = $('#botaoAtualizarPlanilha');
  ocupado(botao, 'Atualizando...');
  try {
    await api('/planilha/atualizar', { method: 'POST' });
    toast('Planilha atualizada com os dados mais recentes.');
    await carregarInfoPlanilha();
    await verificarIntegridade();
  } catch (erro) {
    toast(erro.message, 'erro');
  } finally {
    liberar(botao);
  }
}

/* ---------------------------------------------------------------- conversão -- */

function converterNumero(texto) {
  let limpo = String(texto || '').replace(/[^\d,.-]/g, '');
  if (limpo.includes(',')) limpo = limpo.replace(/\./g, '').replace(',', '.');
  const valor = Number(limpo);
  return Number.isFinite(valor) ? valor : NaN;
}

/* ---------------------------------------------------------------- eventos -- */

function ligarEventos() {
  aplicarTema(temaAtual());

  const botaoMenu = $('#botaoMenu');
  if (botaoMenu) botaoMenu.addEventListener('click', alternarMenuMobile);
  const menuOverlay = $('#menuOverlay');
  if (menuOverlay) menuOverlay.addEventListener('click', fecharMenuMobile);
  window.addEventListener('resize', () => {
    if (window.innerWidth > 640) fecharMenuMobile();
  });
  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape') fecharMenuMobile();
  });

  $$('.nav-item').forEach((botao) => {
    botao.addEventListener('click', () => irPara(botao.dataset.visao));
  });
  $$('[data-ir]').forEach((botao) => {
    botao.addEventListener('click', () => irPara(botao.dataset.ir));
  });

  $('#irParaCadastro').addEventListener('click', () => alternarFormulario('cadastro'));
  $('#irParaLogin').addEventListener('click', () => alternarFormulario('login'));

  $('#botaoTema').addEventListener('click', alternarTema);

  $('#botaoAtualizarUsuarios')?.addEventListener('click', carregarUsuarios);
  $('#tabelaUsuarios')?.addEventListener('click', (evento) => {
    const botao = evento.target.closest('[data-salvar-usuario]');
    if (botao) salvarPermissaoUsuario(botao.dataset.salvarUsuario, botao);
  });
  $('#botaoSairAguardando')?.addEventListener('click', async () => {
    try { await api('/logout', { method: 'POST' }); } catch (_) {}
    encerrarSessaoLocal();
    alternarFormulario('login');
  });

  $$('.filtro[data-filtro]').forEach((botao) => {
    botao.addEventListener('click', () => {
      estado.filtroVendas = botao.dataset.filtro || 'todas';
      renderizarVendas();
    });
  });
  const buscaVendas = $('#buscaVendas');
  if (buscaVendas) {
    buscaVendas.addEventListener('input', (evento) => {
      estado.buscaVendas = evento.target.value || '';
      renderizarVendas();
    });
  }

  $$('.olho').forEach((botao) => {
    botao.addEventListener('click', () => {
      const campo = document.getElementById(botao.dataset.alvo);
      if (!campo) return;
      const mostrar = campo.type === 'password';
      campo.type = mostrar ? 'text' : 'password';
      botao.classList.toggle('visivel', mostrar);
      const rotulo = mostrar ? 'Ocultar senha' : 'Mostrar senha';
      botao.setAttribute('aria-label', rotulo);
      botao.title = rotulo;
      const uso = botao.querySelector('use');
      if (uso) uso.setAttribute('href', mostrar ? '#i-olho-fechado' : '#i-olho');
      campo.focus({ preventScroll: true });
    });
  });

  $('#filtroMesFechamento')?.addEventListener('change', (evento) => {
    estado.fechamentoMes = evento.target.value || '';
    renderizarFechamento();
  });
  $('#buscaFechamento')?.addEventListener('input', (evento) => {
    estado.buscaFechamento = evento.target.value || '';
    renderizarFechamento();
  });
  $('#formFinalidadeEvento')?.addEventListener('submit', salvarFinalidadeEvento);

  $('#formLogin').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    $('#erroLogin').hidden = true;
    const email = $('#loginEmail').value.trim();
    const senha = $('#loginSenha').value;
    if (!email || !senha) return mostrarErro('#erroLogin', 'Preencha o e-mail e a senha.');

    const botao = $('#botaoLogin');
    ocupado(botao, 'Entrando...');
    try {
      const dados = await api('/login', { method: 'POST', body: JSON.stringify({ email, senha }) });
      await entrarNoSistema(dados);
      $('#formLogin').reset();
      if (String(dados.usuario?.status || '').trim().toLowerCase() === 'aprovado') toast('Bem-vindo de volta!');
    } catch (erro) {
      mostrarErro('#erroLogin', erro.message);
    } finally {
      liberar(botao);
    }
  });

  $('#formCadastro').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    $('#erroCadastro').hidden = true;

    const nome = $('#cadastroNome').value.trim();
    const email = $('#cadastroEmail').value.trim();
    const senha = $('#cadastroSenha').value;
    const confirmar = $('#cadastroConfirmar').value;

    if (nome.length < 2) return mostrarErro('#erroCadastro', 'Informe seu nome completo.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return mostrarErro('#erroCadastro', 'Informe um e-mail válido.');
    if (senha.length < 6) return mostrarErro('#erroCadastro', 'A senha deve ter pelo menos 6 caracteres.');
    if (senha !== confirmar) return mostrarErro('#erroCadastro', 'As senhas não conferem.');

    const botao = $('#botaoCadastro');
    ocupado(botao, 'Criando conta...');
    try {
      const dados = await api('/cadastro', { method: 'POST', body: JSON.stringify({ nome, email, senha }) });
      await entrarNoSistema(dados);
      $('#formCadastro').reset();
      if (String(dados.usuario?.status || '').trim().toLowerCase() === 'aprovado') toast('Conta criada com sucesso!');
    } catch (erro) {
      const mensagem = String(erro.message || '');
      const contaCriada = /conta criada|confirme o e-mail/i.test(mensagem);
      mostrarErro('#erroCadastro', contaCriada
        ? 'Sua conta foi criada e está aguardando aprovação de um administrador. Se o Supabase solicitar, confirme primeiro o e-mail enviado e depois entre novamente para acompanhar a aprovação.'
        : mensagem);
    } finally {
      liberar(botao);
    }
  });

  $('#botaoSair').addEventListener('click', async () => {
    try {
      await api('/logout', { method: 'POST' });
    } catch (_) {
      /* sessão já encerrada */
    }
    encerrarSessaoLocal();
    toast('Você saiu da conta.');
  });

  $('#botaoAtualizar').addEventListener('click', async () => {
    const botao = $('#botaoAtualizar');
    ocupado(botao, 'Atualizando...');
    try {
      await carregarDados();
      if (estado.visaoAtual === 'planilha') {
        await carregarInfoPlanilha();
        await verificarIntegridade();
      }
      toast('Dados atualizados.');
    } catch (erro) {
      toast(erro.message, 'erro');
    } finally {
      liberar(botao);
    }
  });

  $('#produtoFoto').addEventListener('change', async (evento) => {
    const arquivo = evento.target.files && evento.target.files[0];
    if (!arquivo) return;
    try {
      const foto = await lerFotoProduto(arquivo);
      definirFotoProduto(foto);
      toast('Imagem carregada. Salve o produto para guardar a foto.');
    } catch (erro) {
      toast(erro.message, 'erro');
      $('#produtoFoto').value = '';
    }
  });
  $('#produtoFotoRemover').addEventListener('click', () => definirFotoProduto(''));
  $('#botaoCancelarProduto').addEventListener('click', cancelarEdicaoProduto);
  $('#produtoPermiteSuco')?.addEventListener('change', atualizarCamposAcompanhamentoProduto);
  $('#produtoPermiteRefrigerante')?.addEventListener('change', atualizarCamposAcompanhamentoProduto);
  atualizarCamposAcompanhamentoProduto();
  $('#produtoSabores')?.addEventListener('input', () => {
    const atuais = coletarEstoquePorSabor() || {};
    // também tenta preservar valores digitados no DOM atual
    const lista = $('#listaEstoqueSabores');
    if (lista) {
      lista.querySelectorAll('input[data-sabor-estoque]').forEach((inp) => { atuais[inp.dataset.saborEstoque] = Math.max(0, parseInt(inp.value || '0', 10) || 0); });
    }
    renderizarCamposEstoqueSabores(atuais);
  });

  $('#formProduto').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const nome = $('#produtoNome').value.trim();
    const categoria = $('#produtoCategoria').value.trim();
    const valor = converterNumero($('#produtoValor').value);
    const permiteSuco = !!$('#produtoPermiteSuco')?.checked;
    const permiteRefrigerante = !!$('#produtoPermiteRefrigerante')?.checked;
    const precoComSuco = converterNumero($('#produtoPrecoComSuco').value);
    const precoComRefrigerante = converterNumero($('#produtoPrecoComRefrigerante').value);
    const estoque = $('#produtoEstoque').value;
    const estoqueSuco = ($('#produtoEstoqueSuco')?.value ?? '').trim();
    const estoqueRefrigerante = ($('#produtoEstoqueRefrigerante')?.value ?? '').trim();
    const sabores = $('#produtoSabores').value.trim();
    const saboresSuco = permiteSuco ? ($('#produtoSaboresSuco').value.trim()) : '';
    const saboresRefrigerante = permiteRefrigerante ? ($('#produtoSaboresRefrigerante').value.trim()) : '';

    if (nome.length < 2) return toast('Informe o nome do produto.', 'erro');
    if (!Number.isFinite(valor) || valor <= 0) return toast('Informe um valor maior que zero.', 'erro');

    const botao = $('#botaoSalvarProduto');
    ocupado(botao, 'Salvando...');
    try {
      const editando = !!estado.produtoEditandoId;
      const url = editando ? '/produtos/salvar' : '/produtos';
      const payload = { nome, categoria, valor, estoque, foto: estado.produtoFotoAtual || '', sabores, saboresSuco, saboresRefrigerante, permiteSuco, permiteRefrigerante };
      const estoquePorSabor = coletarEstoquePorSabor();
      if (estoquePorSabor) payload.estoquePorSabor = estoquePorSabor;
      if (permiteSuco && Number.isFinite(precoComSuco) && precoComSuco > 0) payload.precoComSuco = precoComSuco;
      if (permiteRefrigerante && Number.isFinite(precoComRefrigerante) && precoComRefrigerante > 0) payload.precoComRefrigerante = precoComRefrigerante;
      if (permiteSuco && estoqueSuco !== '') payload.estoqueSuco = estoqueSuco;
      if (permiteRefrigerante && estoqueRefrigerante !== '') payload.estoqueRefrigerante = estoqueRefrigerante;
      if (editando) payload.id = estado.produtoEditandoId;
      const dados = await api(url, { method: 'POST', body: JSON.stringify(payload) });
      toast(editando ? `Produto "${dados.produto.nome}" atualizado.` : `Produto "${dados.produto.nome}" cadastrado.`);
      cancelarEdicaoProduto();
      await carregarDados();
    } catch (erro) {
      toast(erro.message, 'erro');
    } finally {
      liberar(botao);
    }
  });

  $('#clienteTelefone').addEventListener('input', (evento) => {
    const digitos = evento.target.value.replace(/\D/g, '').slice(0, 11);
    let formatado = digitos;
    if (digitos.length > 2) formatado = `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
    if (digitos.length > 6) {
      const corte = digitos.length > 10 ? 7 : 6;
      formatado = `(${digitos.slice(0, 2)}) ${digitos.slice(2, corte)}-${digitos.slice(corte)}`;
    }
    evento.target.value = formatado;
  });

  $('#botaoCancelarCliente').addEventListener('click', cancelarEdicaoCliente);
  $('#formCliente').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const nome = $('#clienteNome').value.trim();
    const telefone = $('#clienteTelefone').value;
    const endereco = $('#clienteEndereco').value.trim();
    const numero = $('#clienteNumero').value.trim();
    const cidade = $('#clienteCidade').value.trim();
    const complemento = $('#clienteComplemento').value.trim();
    const localizacao = $('#clienteLocalizacao').value.trim();

    if (nome.length < 2) return toast('Informe o nome do cliente.', 'erro');
    const telDigitos = telefone.replace(/\D/g, '');
    if (telDigitos.length > 0 && telDigitos.length < 10) return toast('Informe o telefone com DDD ou deixe em branco.', 'erro');

    const botao = $('#botaoSalvarCliente');
    ocupado(botao, 'Salvando...');
    try {
      const editando = !!estado.clienteEditandoId;
      const url = editando ? '/clientes/salvar' : '/clientes';
      const payload = { nome, telefone, endereco, numero, cidade, complemento, localizacao };
      if (editando) payload.id = estado.clienteEditandoId;
      const dados = await api(url, { method: 'POST', body: JSON.stringify(payload) });
      toast(editando ? `Cliente "${dados.cliente.nome}" atualizado.` : `Cliente "${dados.cliente.nome}" cadastrado.`);
      cancelarEdicaoCliente();
      await carregarDados();
    } catch (erro) {
      toast(erro.message, 'erro');
    } finally {
      liberar(botao);
    }
  });

  $('#botaoAdicionarItem').addEventListener('click', adicionarItemVenda);

  $('#vendaProduto').addEventListener('change', atualizarOpcoesProdutoVenda);
  $('#vendaComSuco').addEventListener('change', atualizarOpcoesProdutoVenda);

  $('#vendaQuantidade').addEventListener('keydown', (evento) => {
    if (evento.key === 'Enter') {
      evento.preventDefault();
      adicionarItemVenda();
    }
  });

  $('#vendaStatus').addEventListener('change', () => atualizarVencimentoVenda('status'));
  $('#vendaDias').addEventListener('input', () => atualizarVencimentoVenda('dias'));
  $('#vendaData').addEventListener('change', () => atualizarVencimentoVenda('dias'));
  $('#vendaVencimento')?.addEventListener('change', () => atualizarVencimentoVenda('data'));
  $('#vendaPagamento').addEventListener('change', sincronizarStatusComPagamento);
  sincronizarStatusComPagamento();

  $('#botaoCancelarVenda').addEventListener('click', cancelarEdicaoVenda);
  async function resolverClienteVenda(nomeDigitado) {
    const nome = String(nomeDigitado || '').trim();
    if (!nome) throw new Error('Informe o cliente da venda.');
    const existente = estado.clientes.find((c) => (c.nome || '').toLowerCase() === nome.toLowerCase());
    if (existente) return existente;
    const dados = await api('/clientes', { method: 'POST', body: JSON.stringify({ nome, telefone: '' }) });
    if (dados && dados.cliente) {
      if (!estado.clientes.some((c) => c.id === dados.cliente.id)) estado.clientes.unshift(dados.cliente);
      atualizarSeletores();
      $('#vendaCliente').value = dados.cliente.nome;
      return dados.cliente;
    }
    throw new Error('Não foi possível cadastrar o cliente automaticamente.');
  }

  $('#vendaTipoEntrega')?.addEventListener('change', () => {
    const campo = $('#campoLocalizacaoVenda');
    const entrega = $('#vendaTipoEntrega').value === 'entrega';
    if (campo) campo.hidden = !entrega;
    if (!entrega && $('#vendaLocalizacao')) $('#vendaLocalizacao').value = '';
  });

  $('#formVenda').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const clienteNomeDigitado = $('#vendaCliente').value.trim();
    const nomeEvento = $('#vendaEvento').value.trim();
    if (nomeEvento.length < 2) {
      $('#vendaEvento').focus();
      return toast('Informe o nome do evento da venda.', 'erro');
    }
    if (!clienteNomeDigitado) return toast('Informe ou selecione o cliente da venda.', 'erro');
    if (!estado.itensVenda.length) return toast('Adicione pelo menos um produto à venda.', 'erro');

    for (const item of estado.itensVenda) {
      const produto = estado.produtos.find((registro) => registro.id === item.produtoId);
      if (!produto) return toast('Produto não encontrado. Atualize a página.', 'erro');
      const maximo = Math.max(0, estoqueMaximoVenda(produto));
      if (item.quantidade > maximo) {
        return toast(`Estoque insuficiente para "${produto.nome}". Disponível: ${numero.format(maximo)} unidade(s).`, 'erro');
      }
    }

    const formaPagamento = $('#vendaPagamento').value;
    let statusPagamento = $('#vendaStatus').value === 'pendente' ? 'pendente' : 'pago';
    if (['Pix', 'Cartão de débito', 'Cartão de crédito'].includes(formaPagamento)) statusPagamento = 'pago';
    if (formaPagamento === 'A combinar') statusPagamento = 'pendente';
    const vencimentoInput = ($('#vendaVencimento')?.value || '').trim();
    const dias = parseInt($('#vendaDias').value || '10', 10);
    const vencimento = statusPagamento === 'pendente'
      ? (vencimentoInput || somarDias($('#vendaData').value || hojeIso(), Number.isFinite(dias) ? Math.max(0, dias) : 10))
      : '';

    const botao = $('#botaoRegistrarVenda');
    ocupado(botao, 'Salvando...');
    try {
      const clienteResolvido = await resolverClienteVenda(clienteNomeDigitado);
      const clienteId = clienteResolvido.id;
      const editando = !!estado.vendaEditandoId;
      const url = editando ? '/vendas/salvar' : '/vendas';
      const payload = {
        evento: nomeEvento,
        clienteId,
        data: $('#vendaData').value || hojeIso(),
        pagamento: $('#vendaPagamento').value,
        statusPagamento,
        vencimento,
        observacao: $('#vendaObservacao').value.trim(),
        tipoEntrega: $('#vendaTipoEntrega')?.value === 'entrega' ? 'entrega' : 'retirada',
        localizacaoEntrega: $('#vendaLocalizacao')?.value.trim() || '',
        itens: estado.itensVenda.map((item) => ({ produtoId: item.produtoId, quantidade: item.quantidade, sabor: item.sabor || '', comSuco: !!item.comSuco, saborSuco: item.saborSuco || '', comRefrigerante: !!item.comRefrigerante, saborRefrigerante: item.saborRefrigerante || '', acompanhamento: item.comRefrigerante ? 'refrigerante' : (item.comSuco ? 'suco' : 'nenhum') })),
      };
      if (editando) payload.id = estado.vendaEditandoId;
      const dados = await api(url, { method: 'POST', body: JSON.stringify(payload) });
      localStorage.setItem(CHAVE_EVENTO, nomeEvento);
      const produtosVendidos = estado.itensVenda.map((item) => item.produtoId);
      const msg = editando
        ? `Venda atualizada (${moeda.format(dados.venda.total)}).`
        : (statusPagamento === 'pendente'
          ? `Venda de ${moeda.format(dados.venda.total)} registrada como "a receber" para ${formatarData(vencimento)}.`
          : `Venda de ${moeda.format(dados.venda.total)} registrada em "${nomeEvento}".`);
      const vendaAtualizada = dados.venda;
      estado.vendas = Array.isArray(estado.vendas) ? estado.vendas.slice() : [];
      const indiceVenda = estado.vendas.findIndex((item) => String(item.id) === String(vendaAtualizada.id));
      if (indiceVenda >= 0) estado.vendas[indiceVenda] = vendaAtualizada;
      else estado.vendas.unshift(vendaAtualizada);
      if (dados.pedido) {
        estado.pedidos = Array.isArray(estado.pedidos) ? estado.pedidos.slice() : [];
        const indicePedido = estado.pedidos.findIndex((item) => String(item.vendaId) === String(vendaAtualizada.id));
        if (indicePedido >= 0) estado.pedidos[indicePedido] = dados.pedido;
        else estado.pedidos.unshift(dados.pedido);
      }
      cancelarEdicaoVenda();
      atualizarSeletores();
      atualizarEventos();
      renderizarTudo();
      toast(msg);
      // Atualiza o dashboard e os totais em segundo plano, sem prender o formulário.
      carregarDados().catch((erro) => console.warn('Atualização em segundo plano:', erro.message));
      avisarEstoqueBaixo(produtosVendidos);
    } catch (erro) {
      toast(erro.message, 'erro');
    } finally {
      liberar(botao);
    }
  });

  $('#botaoBaixarPlanilha').addEventListener('click', baixarPlanilha);
  $('#botaoAtualizarPlanilha').addEventListener('click', atualizarPlanilha);
  $('#botaoVerificarIntegridade').addEventListener('click', verificarIntegridade);

  $('#fecharReceber').addEventListener('click', fecharReceber);
  $('#cancelarReceber').addEventListener('click', fecharReceber);
  $('#dialogoReceber').addEventListener('click', (evento) => {
    if (evento.target === evento.currentTarget) fecharReceber();
  });
  $('#formReceber').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const conta = estado.contaReceberAtual;
    if (!conta) return;
    const botao = $('#confirmarReceber');
    ocupado(botao, 'Confirmando...');
    $('#erroReceber').hidden = true;
    try {
      await api('/receber', {
        method: 'POST',
        body: JSON.stringify({ vendaId: conta.vendaId, formaPagamento: $('#receberForma').value }),
      });
      fecharReceber();
      await carregarDados();
      toast(`Recebimento de ${moeda.format(conta.total)} confirmado.`);
    } catch (erro) {
      mostrarErro('#erroReceber', erro.message);
    } finally {
      liberar(botao);
    }
  });

  const formPedido = $('#formPedido');
  if (formPedido) {
    formPedido.addEventListener('submit', async (evento) => {
      evento.preventDefault();
      const clienteId = $('#pedidoCliente').value;
      const produtoId = $('#pedidoProduto').value;
      const quantidade = Number($('#pedidoQuantidade').value || 1);
      const status = $('#pedidoStatus').value || 'pendente';
      const observacao = ($('#pedidoObservacao').value || '').trim();
      const tipoEntrega = $('#pedidoTipoEntrega')?.value || 'retirada';
      const localizacaoEntrega = ($('#pedidoLocalizacao')?.value || '').trim();

      if (!clienteId) return mostrarErro('#erroPedido', 'Selecione o cliente.');
      if (!produtoId) return mostrarErro('#erroPedido', 'Selecione o produto.');
      if (!Number.isInteger(quantidade) || quantidade < 1) return mostrarErro('#erroPedido', 'Informe uma quantidade válida.');

      const botao = $('#botaoSalvarPedido');
      ocupado(botao, 'Salvando...');
      $('#erroPedido').hidden = true;
      try {
        const editando = !!estado.pedidoEditandoId;
        const url = editando ? '/pedidos/salvar' : '/pedidos';
        const payload = { clienteId, produtoId, quantidade, status, observacao, tipoEntrega, localizacaoEntrega };
        if (editando) payload.id = estado.pedidoEditandoId;
        await api(url, { method: 'POST', body: JSON.stringify(payload) });
        formPedido.reset();
        $('#pedidoQuantidade').value = '1';
        cancelarEdicaoPedido();
        await carregarDados();
        toast(editando ? 'Pedido atualizado.' : 'Pedido registrado.');
      } catch (erro) {
        mostrarErro('#erroPedido', erro.message);
      } finally {
        liberar(botao);
      }
    });
  }

  const btnCancelarPedido = $('#botaoCancelarPedido');
  if (btnCancelarPedido) btnCancelarPedido.addEventListener('click', cancelarEdicaoPedido);
}

function sincronizarStatusComPagamento() {
  const select = $('#vendaStatus');
  if (!select) return;
  const forma = $('#vendaPagamento')?.value || '';
  const jaPago = ['Dinheiro', 'Pix', 'Cartão de débito', 'Cartão de crédito'].includes(forma);
  const aguardando = forma === 'A combinar';
  if (jaPago) select.value = 'pago';
  else if (aguardando) select.value = 'pendente';
  select.disabled = jaPago || aguardando;
  const dica = $('#dicaStatusVenda');
  if (dica) {
    dica.textContent = jaPago
      ? 'Forma de pagamento considerada paga automaticamente.'
      : aguardando
        ? 'A combinar: a venda fica aguardando pagamento até a confirmação.'
        : 'Escolha manualmente entre aguardando pagamento e recebido.';
  }
  atualizarVencimentoVenda();
}

function atualizarVencimentoVenda(origem = '') {
  const campo = $('#campoDias');
  const campoNum = $('#campoDiasNumero');
  const dica = $('#dicaVencimento');
  const status = $('#vendaStatus')?.value || 'pago';
  const pendente = status === 'pendente';
  if (campo) campo.hidden = !pendente;
  if (campoNum) campoNum.hidden = !pendente;
  const dataVenda = $('#vendaData')?.value || hojeIso();
  if (!pendente) {
    if (dica) dica.textContent = 'Selecione no calendário a data que a pessoa vai pagar.';
    return;
  }
  const inpData = $('#vendaVencimento');
  const inpDias = $('#vendaDias');
  let venc = (inpData?.value || '').trim();
  if (origem === 'dias' || !venc) {
    const dias = parseInt(inpDias?.value || '10', 10);
    const quantidade = Number.isFinite(dias) ? Math.max(0, dias) : 10;
    venc = somarDias(dataVenda, quantidade);
    if (inpData) inpData.value = venc;
  } else if (origem === 'data') {
    const base = new Date(dataVenda + 'T00:00:00');
    const alvo = new Date(venc + 'T00:00:00');
    const diff = Math.round((alvo - base) / 86400000);
    if (inpDias && Number.isFinite(diff)) inpDias.value = String(Math.max(0, diff));
  }
  if (dica) {
    const base = new Date(dataVenda + 'T00:00:00');
    const alvo = new Date(venc + 'T00:00:00');
    const diff = Math.round((alvo - base) / 86400000);
    dica.textContent = `Vencimento: ${formatarData(venc)} (${Number.isFinite(diff) ? diff : 0} dia(s))`;
  }
}

function abrirReceber(conta) {
  estado.contaReceberAtual = conta;
  $('#receberDescricao').textContent = `${conta.clienteNome || 'Cliente'} — ${moeda.format(conta.total)}${conta.evento ? ` • ${conta.evento}` : ''}. Vencimento: ${formatarData(conta.vencimento)}.`;
  $('#receberForma').value = 'Pix';
  $('#erroReceber').hidden = true;
  $('#erroReceber').textContent = '';
  const dialogo = $('#dialogoReceber');
  if (dialogo && typeof dialogo.showModal === 'function') dialogo.showModal();
}

function fecharReceber() {
  estado.contaReceberAtual = null;
  const dialogo = $('#dialogoReceber');
  if (dialogo && dialogo.open) dialogo.close();
}

function confirmarAcao({ titulo = 'Confirmar', mensagem = '', botao = 'Excluir' }) {
  return new Promise((resolve) => {
    const dialogo = $('#dialogoConfirmar');
    $('#confirmarTitulo').textContent = titulo;
    $('#confirmarMensagem').textContent = mensagem;
    const ok = $('#okConfirmar');
    ok.textContent = botao;
    const limpar = (resultado) => {
      ok.removeEventListener('click', onOk);
      $('#cancelarConfirmar').removeEventListener('click', onCancel);
      $('#fecharConfirmar').removeEventListener('click', onCancel);
      dialogo.removeEventListener('cancel', onCancel);
      dialogo.removeEventListener('click', onFundo);
      resolve(resultado);
    };
    const onOk = () => { if (dialogo.open) dialogo.close(); limpar(true); };
    const onCancel = () => { if (dialogo.open) dialogo.close(); limpar(false); };
    const onFundo = (e) => { if (e.target === dialogo) onCancel(); };
    ok.addEventListener('click', onOk);
    $('#cancelarConfirmar').addEventListener('click', onCancel);
    $('#fecharConfirmar').addEventListener('click', onCancel);
    dialogo.addEventListener('cancel', onCancel);
    dialogo.addEventListener('click', onFundo);
    if (typeof dialogo.showModal === 'function') dialogo.showModal();
    else resolve(window.confirm(mensagem));
  });
}

/* ----------------------------------------------------------------- início -- */

function mostrarCarregamento() {
  const tela = document.getElementById('telaCarregando');
  if (tela) tela.hidden = false;
}

function ocultarCarregamento() {
  const tela = document.getElementById('telaCarregando');
  if (tela) tela.hidden = true;
}

async function iniciar() {
  mostrarCarregamento();
  document.addEventListener('click', avisarPermissaoConsulta, true);
  document.addEventListener('submit', (evento) => {
    if (estado.usuario?.papel !== 'consulta' || !$('#telaSistema')?.contains(evento.target)) return;
    evento.preventDefault();
    evento.stopImmediatePropagation();
    toast('Você não pode cadastrar ou alterar dados porque sua conta tem permissão somente para consultar. Solicite a um administrador que altere sua permissão.', 'aviso');
  }, true);
  ligarEventos();
  $('#vendaData').value = hojeIso();
  atualizarVencimentoVenda();

  if (location.protocol === 'file:') {
    mostrarAutenticacao();
    mostrarAvisoServidor();
    ocultarCarregamento();
    return;
  }

  if (estado.token) {
    try {
      const dados = await api('/eu');
      estado.usuario = dados.usuario;
      if (dados.usuario?.status !== 'aprovado') {
        const token = estado.token;
        await entrarNoSistema({ token, usuario: dados.usuario });
        ocultarCarregamento();
        return;
      }
      mostrarSistema();
      await carregarDados();
      ocultarCarregamento();
      return;
    } catch (_) {
      encerrarSessaoLocal();
    }
  }

  mostrarAutenticacao();

  try {
    const resposta = await fetch('/api/setup');
    const setup = await resposta.json();
    if (setup.primeiroAcesso) {
      alternarFormulario('cadastro');
      toast('Bem-vindo! Crie a primeira conta para começar a usar o sistema.');
    }
  } catch (_) {
    mostrarAvisoServidor();
  } finally {
    ocultarCarregamento();
  }
}

iniciar();





