'use strict';

/* =========================================================
   Hub da Equipe — lógica do aplicativo
   ========================================================= */

const STORAGE_KEY = 'hubEquipe.v1';
const THEME_KEY = 'hubEquipe.theme';

/* ---------------- ícones (SVG inline) ---------------- */

const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  tasks: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  type: '<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  pencil: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  lightbulb: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V16h8v-1.3A7 7 0 0 0 12 2z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 12h18"/>',
  shield: '<path d="M12 2l8 4v6c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6z"/><path d="M9 12l2 2 4-4"/>',
};

/* ---------------- metadados ---------------- */

const STATUSES = [
  { key: 'todo', label: 'A fazer', dot: '#94a3b8' },
  { key: 'doing', label: 'Em andamento', dot: '#6366f1' },
  { key: 'review', label: 'Em revisão', dot: '#f59e0b' },
  { key: 'done', label: 'Concluído', dot: '#22c55e' },
];

const PRIORITIES = {
  alta: { label: 'Alta', cls: 'p-high' },
  media: { label: 'Média', cls: 'p-med' },
  baixa: { label: 'Baixa', cls: 'p-low' },
};

const ONBOARDING_GROUPS = [
  { key: 'dia1', title: 'Primeiro dia', desc: 'O básico para se sentir em casa.', icon: 'sun' },
  { key: 'semana1', title: 'Primeira semana', desc: 'Entendendo a rotina e as pessoas.', icon: 'calendar' },
  { key: 'mes1', title: 'Primeiro mês', desc: 'Ganhando autonomia com segurança.', icon: 'target' },
];

const VIEW_META = {
  dashboard: {
    label: 'Visão geral', icon: 'dashboard',
    title: 'Visão geral', subtitle: 'Um panorama rápido do trabalho e da equipe',
    primary: { label: 'Nova tarefa', action: 'new-task', icon: 'plus' },
  },
  tasks: {
    label: 'Tarefas', icon: 'tasks',
    title: 'Tarefas', subtitle: 'Organize, priorize e acompanhe o que precisa ser feito',
    primary: { label: 'Nova tarefa', action: 'new-task', icon: 'plus' },
  },
  onboarding: {
    label: 'Guia de integração', icon: 'compass',
    title: 'Guia de integração', subtitle: 'Um caminho tranquilo para quem está chegando',
    primary: { label: 'Adicionar item', action: 'add-check', icon: 'plus' },
  },
  processes: {
    label: 'Processos', icon: 'book',
    title: 'Processos', subtitle: 'Passo a passo para ninguém precisar adivinhar',
    primary: { label: 'Novo processo', action: 'new-process', icon: 'plus' },
  },
  people: {
    label: 'Pessoas', icon: 'users',
    title: 'Pessoas', subtitle: 'Quem pode ajudar com o quê, sem rodeios',
    primary: { label: 'Novo contato', action: 'new-contact', icon: 'plus' },
  },
  glossary: {
    label: 'Glossário', icon: 'type',
    title: 'Glossário', subtitle: 'As palavras e siglas do dia a dia, explicadas',
    primary: { label: 'Novo termo', action: 'new-term', icon: 'plus' },
  },
};

/* ---------------- utilidades ---------------- */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);

const esc = (value = '') =>
  String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

function icon(name, cls = '') {
  const path = ICONS[name] || ICONS.info;
  return `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

function toISO(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function isoIn(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toISO(d);
}

function parseISO(iso) {
  return new Date(`${iso}T00:00:00`);
}

function daysUntil(iso) {
  if (!iso) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parseISO(iso) - today) / 86400000);
}

const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function fmtShort(iso) {
  if (!iso) return '';
  const d = parseISO(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

function dueInfo(iso) {
  const diff = daysUntil(iso);
  if (diff === null) return { label: '', cls: '' };
  if (diff < 0) return { label: `${Math.abs(diff)}d de atraso`, cls: 'is-overdue' };
  if (diff === 0) return { label: 'Hoje', cls: 'is-today' };
  if (diff === 1) return { label: 'Amanhã', cls: '' };
  return { label: fmtShort(iso), cls: '' };
}

const AVATAR_COLORS = [
  ['#6366f1', '#8b5cf6'],
  ['#0ea5e9', '#6366f1'],
  ['#10b981', '#0ea5e9'],
  ['#f59e0b', '#ef4444'],
  ['#ec4899', '#8b5cf6'],
  ['#14b8a6', '#22c55e'],
];

function initialsOf(name = '?') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return parts.slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

function avatar(name, size = 'md') {
  let hash = 0;
  for (const ch of String(name)) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = AVATAR_COLORS[hash % AVATAR_COLORS.length];
  return `<span class="avatar avatar-${size}" style="--av1:${a};--av2:${b}" title="${esc(name)}">${esc(initialsOf(name))}</span>`;
}

function ring(pct, size = 128) {
  const r = size / 2 - 8;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, pct)) / 100) * c;
  return `<div class="ring" style="width:${size}px;height:${size}px">
    <svg viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}"></circle>
      <circle class="ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"></circle>
    </svg>
    <span class="ring-label"><strong>${pct}%</strong><small>concluído</small></span>
  </div>`;
}

/* ---------------- dados iniciais ---------------- */

function seedState() {
  return {
    version: 1,
    settings: {
      teamName: 'Minha Equipe',
      userName: '',
    },
    tasks: [
      {
        id: uid(),
        title: 'Revisar o relatório mensal de vendas',
        description: 'Conferir os números de novembro, comparar com a meta e enviar para a diretoria. Os dados estão na pasta "Relatórios".',
        status: 'doing', priority: 'alta', category: 'Relatórios',
        assignee: 'Marina Alves', due: isoIn(2),
      },
      {
        id: uid(),
        title: 'Responder e-mails pendentes do suporte',
        description: 'Priorizar quem está esperando retorno há mais de dois dias. Usar os modelos prontos no processo de Atendimento.',
        status: 'review', priority: 'alta', category: 'Atendimento',
        assignee: 'Rafael Souza', due: isoIn(0),
      },
      {
        id: uid(),
        title: 'Atualizar a planilha de contatos de clientes',
        description: 'Incluir os contatos novos da última semana e corrigir os e-mails que voltaram. O link está no drive da equipe.',
        status: 'todo', priority: 'media', category: 'CRM',
        assignee: 'Ana Lima', due: isoIn(4),
      },
      {
        id: uid(),
        title: 'Preparar a pauta da reunião semanal',
        description: 'Juntar os principais avanços, pendências e dúvidas. Enviar a pauta na véspera para todos lerem com calma.',
        status: 'todo', priority: 'media', category: 'Reuniões',
        assignee: 'Você', due: isoIn(3),
      },
      {
        id: uid(),
        title: 'Organizar as notas fiscais do mês',
        description: 'Separar por fornecedor, conferir os valores e arquivar na pasta do financeiro. Qualquer dúvida, falar com a Ana.',
        status: 'todo', priority: 'baixa', category: 'Financeiro',
        assignee: 'Ana Lima', due: isoIn(9),
      },
      {
        id: uid(),
        title: 'Revisar os acessos da pessoa nova',
        description: 'Garantir que e-mail, sistemas e pastas compartilhadas já estejam liberados antes do primeiro dia.',
        status: 'todo', priority: 'alta', category: 'Pessoas',
        assignee: 'Bruno Castro', due: isoIn(1),
      },
      {
        id: uid(),
        title: 'Atualizar o guia de integração',
        description: 'Incluir as perguntas mais comuns que surgiram com a última pessoa que chegou. Manter o tom simples e acolhedor.',
        status: 'done', priority: 'media', category: 'Pessoas',
        assignee: 'Marina Alves', due: isoIn(-2),
      },
      {
        id: uid(),
        title: 'Conferir o estoque de materiais de escritório',
        description: 'Checar papel, café e material de limpeza. Pedir o que estiver acabando com antecedência.',
        status: 'done', priority: 'baixa', category: 'Compras',
        assignee: 'Bruno Castro', due: isoIn(-5),
      },
    ],
    onboarding: [
      { id: uid(), group: 'dia1', text: 'Receber crachá, chaves e acessos do prédio', done: true },
      { id: uid(), group: 'dia1', text: 'Configurar e-mail corporativo e assinatura', done: true },
      { id: uid(), group: 'dia1', text: 'Conhecer o espaço: cozinha, banheiros e salas', done: false },
      { id: uid(), group: 'dia1', text: 'Ter uma conversa de boas-vindas com a liderança', done: false },
      { id: uid(), group: 'semana1', text: 'Conhecer cada pessoa da equipe e o que cada uma faz', done: false },
      { id: uid(), group: 'semana1', text: 'Ler os processos principais do time', done: false },
      { id: uid(), group: 'semana1', text: 'Participar das reuniões da semana (só observando, sem pressão)', done: false },
      { id: uid(), group: 'semana1', text: 'Acompanhar um atendimento ou tarefa com alguém experiente', done: false },
      { id: uid(), group: 'mes1', text: 'Conduzir uma tarefa simples de ponta a ponta', done: false },
      { id: uid(), group: 'mes1', text: 'Fazer perguntas e registrar as dúvidas mais comuns', done: false },
      { id: uid(), group: 'mes1', text: 'Sugerir uma melhoria em algum processo', done: false },
    ],
    processes: [
      {
        id: uid(),
        title: 'Abertura da rotina diária',
        category: 'Rotina diária',
        description: 'O que fazer nos primeiros minutos do dia para começar bem e não esquecer nada importante.',
        time: '15 min',
        owner: 'Toda a equipe',
        steps: [
          'Ligue o computador e abra o e-mail e o sistema interno.',
          'Confira a agenda do dia e as tarefas prioritárias no painel.',
          'Verifique recados e pendências deixadas no fim do dia anterior.',
          'Alinhe com a equipe os pontos importantes no chat.',
          'Registre no painel as tarefas que serão feitas hoje.',
        ],
      },
      {
        id: uid(),
        title: 'Atendimento ao cliente',
        category: 'Atendimento',
        description: 'Como responder, registrar e encaminhar solicitações sem deixar ninguém sem retorno.',
        time: '20 min por atendimento',
        owner: 'Rafael Souza',
        steps: [
          'Ouça ou leia o pedido com calma e confirme que entendeu.',
          'Registre o atendimento no sistema com nome, data e assunto.',
          'Classifique a urgência: imediata, do dia ou da semana.',
          'Resolva se estiver ao seu alcance; senão, encaminhe com todo o contexto.',
          'Avise o cliente sobre o prazo e quem vai cuidar do caso.',
          'Quando resolver, registre a solução e confirme o retorno.',
        ],
      },
      {
        id: uid(),
        title: 'Fechamento do mês',
        category: 'Financeiro',
        description: 'Checklist do fim do mês para os números fecharem sem correria de última hora.',
        time: '1 dia',
        owner: 'Ana Lima',
        steps: [
          'Reúna todas as notas fiscais e comprovantes do mês.',
          'Confira as despesas e receitas na planilha de controle.',
          'Marque os lançamentos que precisam de correção.',
          'Revise os números com a liderança.',
          'Envie os documentos para a contabilidade.',
          'Arquive tudo na pasta do mês e registre a data do envio.',
        ],
      },
      {
        id: uid(),
        title: 'Solicitação de férias',
        category: 'Pessoas',
        description: 'Passo a passo para tirar férias sem deixar a equipe na mão.',
        time: '10 min',
        owner: 'Marina Alves',
        steps: [
          'Consulte o calendário da equipe e escolha um período sem sobreposição.',
          'Alinhe as datas com a liderança antes de abrir o pedido.',
          'Abra a solicitação no sistema de RH.',
          'Combine quem cobre suas tarefas durante o período.',
          'Avise a equipe com pelo menos 15 dias de antecedência.',
          'Salve o comprovante da aprovação.',
        ],
      },
    ],
    contacts: [
      {
        id: uid(), name: 'Marina Alves', role: 'Coordenadora da equipe',
        helps: 'Prioridades, aprovações, dúvidas gerais e conversas sobre carreira.',
        email: 'marina@empresa.com', schedule: '9h às 12h',
      },
      {
        id: uid(), name: 'Rafael Souza', role: 'Analista de dados',
        helps: 'Planilhas, relatórios, números e qualquer dúvida sobre indicadores.',
        email: 'rafael@empresa.com', schedule: '14h às 17h',
      },
      {
        id: uid(), name: 'Ana Lima', role: 'Assistente administrativa',
        helps: 'Notas fiscais, compras, documentos e rotinas do financeiro.',
        email: 'ana@empresa.com', schedule: '8h às 11h',
      },
      {
        id: uid(), name: 'Bruno Castro', role: 'Suporte técnico',
        helps: 'Acessos, senhas, computador e sistemas internos.',
        email: 'bruno@empresa.com', schedule: '10h às 16h',
      },
    ],
    glossary: [
      { id: uid(), term: 'SLA', definition: 'Prazo combinado para responder ou resolver uma solicitação. Ficou claro para todos.' },
      { id: uid(), term: 'Backlog', definition: 'Lista de tarefas e ideias que ainda não foram iniciadas. Não é urgência, é organização.' },
      { id: uid(), term: 'Handoff', definition: 'Passagem de uma tarefa de uma pessoa para outra, com contexto suficiente para continuar.' },
      { id: uid(), term: 'Onboarding', definition: 'Processo de integração de uma pessoa nova à equipe. É o que este espaço ajuda a cuidar.' },
      { id: uid(), term: 'KPI', definition: 'Indicador-chave usado para medir resultados. Serve para orientar, não para pressionar.' },
      { id: uid(), term: 'Playbook', definition: 'Passo a passo de como executar uma atividade. Também chamamos de processo por aqui.' },
    ],
  };
}

/* ---------------- estado ---------------- */

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedState();
    const parsed = JSON.parse(raw);
    const base = seedState();
    return {
      ...base,
      ...parsed,
      settings: { ...base.settings, ...(parsed.settings || {}) },
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : base.tasks,
      onboarding: Array.isArray(parsed.onboarding) ? parsed.onboarding : base.onboarding,
      processes: Array.isArray(parsed.processes) ? parsed.processes : base.processes,
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : base.contacts,
      glossary: Array.isArray(parsed.glossary) ? parsed.glossary : base.glossary,
    };
  } catch (err) {
    console.warn('Não foi possível carregar os dados salvos.', err);
    return seedState();
  }
}

function readTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch (err) {
    /* segue para a preferência do sistema */
  }
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

let state = loadState();

const ui = {
  view: 'dashboard',
  theme: readTheme(),
  taskSearch: '',
  taskPriority: 'todas',
  processSearch: '',
  glossarySearch: '',
  expanded: new Set(),
};

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Não foi possível salvar os dados.', err);
    toast('Não foi possível salvar. Verifique o espaço do navegador.', 'error');
  }
}

/* ---------------- componentes ---------------- */

function statusMeta(key) {
  return STATUSES.find((s) => s.key === key) || STATUSES[0];
}

function statCard(iconName, tone, value, label, sub) {
  return `<div class="stat-card">
    <div class="stat-ic tone-${tone}">${icon(iconName)}</div>
    <div>
      <div class="stat-value">${value}</div>
      <div class="stat-label">${label}</div>
      <div class="stat-sub">${sub}</div>
    </div>
  </div>`;
}

function quickCard(view, ic, title, text, tone = 'indigo') {
  return `<button class="quick-card" data-nav="${view}">
    <span class="quick-icon tone-${tone}">${icon(ic)}</span>
    <span class="quick-body"><strong>${title}</strong><span class="quick-desc">${text}</span></span>
  </button>`;
}

function emptyState(iconName, title, text, actionHTML = '') {
  return `<div class="empty">
    <div class="empty-icon">${icon(iconName)}</div>
    <h3>${title}</h3>
    <p>${text}</p>
    ${actionHTML}
  </div>`;
}

function previewNote() {
  return `<div class="preview-note">
    ${icon('info')}
    <div>
      <strong>Modo de prévia</strong>
      <span>Este endereço muda quando a página é atualizada, então o navegador pode esquecer o tema e os dados. Para salvar tudo de verdade, abra pelo <strong>Abrir Hub da Equipe.bat</strong> ou por <strong>http://127.0.0.1:8137</strong>.</span>
    </div>
  </div>`;
}

function getFilteredTasks() {
  const q = ui.taskSearch.trim().toLowerCase();
  return state.tasks.filter((t) => {
    const haystack = [t.title, t.description, t.category, t.assignee].join(' ').toLowerCase();
    const matchesQuery = !q || haystack.includes(q);
    const matchesPriority = ui.taskPriority === 'todas' || t.priority === ui.taskPriority;
    return matchesQuery && matchesPriority;
  });
}

function sortTasks(list) {
  const weight = { alta: 0, media: 1, baixa: 2 };
  return [...list].sort((a, b) => {
    const p = (weight[a.priority] ?? 1) - (weight[b.priority] ?? 1);
    if (p !== 0) return p;
    if (a.due && b.due) return a.due.localeCompare(b.due);
    if (a.due) return -1;
    if (b.due) return 1;
    return String(a.title || '').localeCompare(String(b.title || ''));
  });
}

function taskCard(t) {
  const p = PRIORITIES[t.priority] || PRIORITIES.media;
  const due = t.due ? dueInfo(t.due) : null;
  return `<article class="task-card ${t.status === 'done' ? 'is-done' : ''}" draggable="true" data-id="${t.id}">
    <div class="task-top">
      <span class="badge ${p.cls}"><span class="dot"></span>${p.label}</span>
      <div class="task-actions">
        <button class="icon-btn xs" data-action="edit-task" data-id="${t.id}" title="Editar tarefa" aria-label="Editar tarefa">${icon('pencil')}</button>
        <button class="icon-btn xs danger" data-action="delete-task" data-id="${t.id}" title="Excluir tarefa" aria-label="Excluir tarefa">${icon('trash')}</button>
      </div>
    </div>
    <h4 class="task-title">${esc(t.title)}</h4>
    ${t.description ? `<p class="task-desc">${esc(t.description)}</p>` : ''}
    <div class="task-meta">
      ${t.category ? `<span class="chip">${esc(t.category)}</span>` : ''}
      <span class="spacer"></span>
      ${t.assignee ? avatar(t.assignee, 'sm') : ''}
      ${due ? `<span class="due-chip ${due.cls}" title="Prazo: ${fmtShort(t.due)}">${icon('calendar')}${due.label}</span>` : ''}
    </div>
  </article>`;
}

function kanbanHTML(tasks) {
  return STATUSES.map((s) => {
    const list = sortTasks(tasks.filter((t) => t.status === s.key));
    return `<section class="kanban-col" data-status="${s.key}">
      <header class="col-head">
        <span class="col-dot" style="--dot:${s.dot}"></span>
        <h3>${s.label}</h3>
        <span class="col-count">${list.length}</span>
        <button class="icon-btn col-add" data-action="new-task" data-status="${s.key}" title="Adicionar em ${s.label}" aria-label="Adicionar tarefa em ${s.label}">${icon('plus')}</button>
      </header>
      <div class="col-body">
        ${list.map(taskCard).join('')}
        ${list.length === 0 ? `<button class="col-empty" data-action="new-task" data-status="${s.key}">${icon('plus')}<span>Adicionar tarefa</span></button>` : ''}
      </div>
    </section>`;
  }).join('');
}

function deadlineItem(t) {
  const d = t.due ? parseISO(t.due) : null;
  const diff = daysUntil(t.due);
  const st = statusMeta(t.status);
  let badge = '';
  let badgeCls = '';
  if (diff !== null) {
    if (diff < 0) { badge = 'Atrasada'; badgeCls = 'is-overdue'; }
    else if (diff === 0) { badge = 'Hoje'; badgeCls = 'is-today'; }
    else if (diff === 1) { badge = 'Amanhã'; }
    else { badge = `em ${diff} dias`; }
  }
  return `<div class="dl-item">
    <div class="dl-date">
      <strong>${d ? d.getDate() : '—'}</strong>
      <span>${d ? MONTHS_SHORT[d.getMonth()] : ''}</span>
    </div>
    <div class="dl-info">
      <div class="dl-title">${esc(t.title)}</div>
      <div class="dl-meta"><span class="status-dot" style="--dot:${st.dot}"></span>${st.label}${t.assignee ? ` · ${esc(t.assignee)}` : ''}</div>
    </div>
    ${badge ? `<span class="dl-days ${badgeCls}">${badge}</span>` : ''}
  </div>`;
}

function termBadge(term) {
  const letter = (String(term || '?').trim()[0] || '?').toUpperCase();
  return `<span class="term-badge">${esc(letter)}</span>`;
}

/* ---------------- visão: painel ---------------- */

function viewDashboard() {
  const tasks = state.tasks;
  const openTasks = tasks.filter((t) => t.status !== 'done');
  const doing = tasks.filter((t) => t.status === 'doing').length;
  const done = tasks.filter((t) => t.status === 'done').length;
  const completion = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  const onboarding = state.onboarding;
  const obDone = onboarding.filter((i) => i.done).length;
  const obPct = onboarding.length ? Math.round((obDone / onboarding.length) * 100) : 0;
  const nextItems = onboarding.filter((i) => !i.done).slice(0, 3);
  const groupName = (key) => (ONBOARDING_GROUPS.find((g) => g.key === key) || {}).title || '';

  const upcoming = sortTasks(openTasks.filter((t) => t.due)).slice(0, 5);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const name = state.settings.userName ? `, ${state.settings.userName}` : '';

  return `
  <section class="hero">
    <div class="hero-text">
      <span class="hero-eyebrow">${icon('sparkles')} Hub da equipe</span>
      <h2>${greeting}${esc(name)} 👋</h2>
      <p>Um lugar só seu para organizar tarefas, guardar processos e receber bem quem chega. Menos correria, mais clareza — para você e para quem vem depois.</p>
      <div class="hero-actions">
        <button class="btn btn-light" data-nav="tasks">${icon('tasks')} Ver tarefas</button>
        <button class="btn btn-glass" data-nav="onboarding">${icon('compass')} Guia de integração</button>
      </div>
    </div>
    <div class="hero-steps">
      <p class="steps-title">Novo por aqui? Comece assim</p>
      <ol>
        <li><span>1</span><div><strong>Leia o guia de integração</strong><small>Um caminho sem pressão, passo a passo.</small></div></li>
        <li><span>2</span><div><strong>Explore os processos</strong><small>Veja como cada rotina funciona.</small></div></li>
        <li><span>3</span><div><strong>Pegue uma tarefa simples</strong><small>Pergunte sempre que precisar.</small></div></li>
      </ol>
    </div>
  </section>

  <section class="stat-grid">
    ${statCard('tasks', 'indigo', openTasks.length, 'Tarefas abertas', `${doing} em andamento agora`)}
    ${statCard('target', 'green', done, 'Tarefas concluídas', `${completion}% do total concluído`)}
    ${statCard('book', 'violet', state.processes.length, 'Processos documentados', 'passo a passo prontos')}
    ${statCard('users', 'amber', state.contacts.length, 'Pessoas na equipe', 'com quem contar')}
  </section>

  <div class="dash-grid">
    <section class="card">
      <div class="card-head">
        <h3>${icon('calendar')} Próximos prazos</h3>
        <button class="btn btn-ghost btn-sm" data-nav="tasks">Ver todas ${icon('arrowRight')}</button>
      </div>
      <div class="deadline-list">
        ${upcoming.length ? upcoming.map(deadlineItem).join('') : `<div class="check-empty">Nenhum prazo cadastrado. Aproveite o respiro. 😊</div>`}
      </div>
    </section>

    <section class="card">
      <div class="card-head">
        <h3>${icon('compass')} Progresso da integração</h3>
        <button class="btn btn-ghost btn-sm" data-nav="onboarding">Abrir guia ${icon('arrowRight')}</button>
      </div>
      <div class="onboard-body">
        ${ring(obPct, 108)}
        <div class="onboard-copy">
          <h4>${obPct === 100 ? 'Integração concluída! 🎉' : 'A integração está andando'}</h4>
          <p>${obPct === 100 ? 'Tudo pronto. Agora é manter o conhecimento vivo e atualizado.' : 'Cada item marcado é uma preocupação a menos para quem está chegando.'}</p>
          <div class="onboard-mini">
            <div><strong>${obDone}</strong><span>concluídos</span></div>
            <div><strong>${onboarding.length - obDone}</strong><span>pela frente</span></div>
          </div>
        </div>
      </div>
      <div class="next-list">
        ${nextItems.length ? nextItems.map((i) => `<div class="next-item">${icon('check')}<div><span class="next-group">${esc(groupName(i.group))}</span>${esc(i.text)}</div></div>`).join('') : `<div class="check-empty">Tudo em dia por aqui. Que tal revisar o conteúdo com a equipe?</div>`}
      </div>
    </section>
  </div>

  <div class="quick-grid">
    ${quickCard('processes', 'book', 'Processos do time', 'O passo a passo de cada rotina, sem mistério.', 'violet')}
    ${quickCard('people', 'users', 'Com quem falar', 'Cada pessoa e o que ela pode ajudar a resolver.', 'sky')}
    ${quickCard('glossary', 'type', 'Glossário da equipe', 'As siglas e palavras do dia a dia explicadas.', 'amber')}
  </div>

  <div class="tip">
    ${icon('lightbulb')}
    <div>
      <strong>Dica para deixar o trabalho mais leve</strong>
      <p>Tarefas com contexto claro evitam dúvidas. Sempre que puder, escreva o porquê, onde encontrar os arquivos e qual é o próximo passo. Quem chega agradece.</p>
    </div>
  </div>`;
}

/* ---------------- visão: tarefas ---------------- */

function viewTasks() {
  const filtered = getFilteredTasks();
  return `
  <div class="toolbar">
    <div class="search-box">
      ${icon('search')}
      <input id="taskSearch" value="${esc(ui.taskSearch)}" placeholder="Buscar por título, categoria ou pessoa..." aria-label="Buscar tarefas" autocomplete="off" />
    </div>
    <select id="taskPriority" class="select" aria-label="Filtrar por prioridade">
      <option value="todas" ${ui.taskPriority === 'todas' ? 'selected' : ''}>Todas as prioridades</option>
      <option value="alta" ${ui.taskPriority === 'alta' ? 'selected' : ''}>Prioridade alta</option>
      <option value="media" ${ui.taskPriority === 'media' ? 'selected' : ''}>Prioridade média</option>
      <option value="baixa" ${ui.taskPriority === 'baixa' ? 'selected' : ''}>Prioridade baixa</option>
    </select>
    <span class="toolbar-count" id="taskCount">${filtered.length} ${filtered.length === 1 ? 'tarefa' : 'tarefas'}</span>
  </div>
  <div class="kanban" id="taskBoard">${kanbanHTML(filtered)}</div>`;
}

/* ---------------- visão: integração ---------------- */

function viewOnboarding() {
  const total = state.onboarding.length;
  const done = state.onboarding.filter((i) => i.done).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const startedGroups = ONBOARDING_GROUPS.filter((g) =>
    state.onboarding.some((i) => i.group === g.key && i.done)
  ).length;

  const groups = ONBOARDING_GROUPS.map((g) => {
    const items = state.onboarding.filter((i) => i.group === g.key);
    const gDone = items.filter((i) => i.done).length;
    const gPct = items.length ? Math.round((gDone / items.length) * 100) : 0;
    return `<section class="card group-card">
      <header class="group-head">
        <span class="group-icon">${icon(g.icon)}</span>
        <div><h3>${g.title}</h3><p>${g.desc}</p></div>
        <span class="group-count">${gDone}/${items.length}</span>
      </header>
      <div class="bar"><span style="width:${gPct}%"></span></div>
      <ul class="checklist">
        ${items.length ? items.map((i) => `<li class="check-item ${i.done ? 'is-done' : ''}">
          <label>
            <input type="checkbox" data-check-id="${i.id}" ${i.done ? 'checked' : ''} />
            <span class="check-text">${esc(i.text)}</span>
          </label>
          <button class="icon-btn xs danger check-del" data-action="delete-check" data-id="${i.id}" title="Remover item" aria-label="Remover item">${icon('x')}</button>
        </li>`).join('') : `<li class="check-empty">Nenhum item ainda. Clique em “Adicionar item” para começar.</li>`}
      </ul>
      <button class="btn btn-ghost btn-sm add-check" data-action="add-check" data-group="${g.key}">${icon('plus')} Adicionar item</button>
    </section>`;
  }).join('');

  return `
  <section class="card onboard-hero">
    ${ring(pct, 128)}
    <div class="onboard-hero-text">
      <h2>Integração tranquila, um passo de cada vez</h2>
      <p>Ninguém precisa aprender tudo no primeiro dia. Este guia existe para dar segurança, não cobrança: siga no seu ritmo, pergunte sem medo e marque cada item quando fizer sentido.</p>
      <div class="mini-stats">
        <div><strong>${done}</strong><span>itens concluídos</span></div>
        <div><strong>${total - done}</strong><span>pela frente</span></div>
        <div><strong>${startedGroups}/${ONBOARDING_GROUPS.length}</strong><span>etapas iniciadas</span></div>
      </div>
    </div>
    <div class="onboard-tip">
      ${icon('lightbulb')}
      <p><strong>Sem pressa</strong>Se algo parecer confuso, anote a dúvida e pergunte. Perguntar cedo economiza tempo de todo mundo.</p>
    </div>
  </section>
  <div class="group-grid">${groups}</div>`;
}

/* ---------------- visão: processos ---------------- */

function viewProcesses() {
  const q = ui.processSearch.trim().toLowerCase();
  const list = state.processes.filter((p) => {
    if (!q) return true;
    return [p.title, p.category, p.description, p.owner, ...(p.steps || [])].join(' ').toLowerCase().includes(q);
  });

  const cards = list.map((p) => {
    const isOpen = ui.expanded.has(p.id);
    return `<article class="card process-card ${isOpen ? 'open' : ''}" data-process="${p.id}">
      <button class="process-head" data-action="toggle-process" data-id="${p.id}" aria-expanded="${isOpen}">
        <span class="process-title">
          <span class="cat-badge">${esc(p.category || 'Geral')}</span>
          <span class="process-name">${esc(p.title)}</span>
        </span>
        <span class="chev">${icon('chevron')}</span>
      </button>
      <p class="process-desc">${esc(p.description || 'Sem descrição.')}</p>
      <div class="process-meta">
        ${p.time ? `<span>${icon('clock')} ${esc(p.time)}</span>` : ''}
        ${p.owner ? `<span>${icon('user')} ${esc(p.owner)}</span>` : ''}
        <span class="spacer"></span>
        <div class="task-actions">
          <button class="icon-btn xs" data-action="edit-process" data-id="${p.id}" title="Editar processo" aria-label="Editar processo">${icon('pencil')}</button>
          <button class="icon-btn xs danger" data-action="delete-process" data-id="${p.id}" title="Excluir processo" aria-label="Excluir processo">${icon('trash')}</button>
        </div>
      </div>
      <div class="process-body">
        <ol class="steps">
          ${(p.steps || []).map((step, idx) => `<li><span class="step-n">${idx + 1}</span><span>${esc(step)}</span></li>`).join('')}
        </ol>
      </div>
    </article>`;
  }).join('');

  return `
  <div class="toolbar">
    <div class="search-box">
      ${icon('search')}
      <input id="processSearch" value="${esc(ui.processSearch)}" placeholder="Buscar processo, categoria ou passo..." aria-label="Buscar processos" autocomplete="off" />
    </div>
    <span class="toolbar-count" id="processCount">${list.length} ${list.length === 1 ? 'processo' : 'processos'}</span>
  </div>
  <div class="process-grid" id="processList">
    ${cards || emptyState('book', 'Nenhum processo encontrado', 'Tente outra busca ou crie um processo novo para documentar uma rotina.', `<button class="btn btn-primary btn-sm" data-action="new-process">${icon('plus')} Novo processo</button>`)}
  </div>`;
}

/* ---------------- visão: pessoas ---------------- */

function viewPeople() {
  const cards = state.contacts.map((c) => `<article class="card contact-card">
    <div class="contact-top">
      ${avatar(c.name, 'lg')}
      <div class="contact-names">
        <h3>${esc(c.name)}</h3>
        <p class="contact-role">${esc(c.role || 'Equipe')}</p>
      </div>
      <div class="contact-actions">
        <button class="icon-btn xs" data-action="edit-contact" data-id="${c.id}" title="Editar contato" aria-label="Editar contato">${icon('pencil')}</button>
        <button class="icon-btn xs danger" data-action="delete-contact" data-id="${c.id}" title="Excluir contato" aria-label="Excluir contato">${icon('trash')}</button>
      </div>
    </div>
    ${c.helps ? `<div class="contact-help"><span>${icon('target')} Pode ajudar com</span><p>${esc(c.helps)}</p></div>` : ''}
    <div class="contact-foot">
      ${c.email ? `<a class="chip link" href="mailto:${esc(c.email)}">${icon('mail')} ${esc(c.email)}</a>` : ''}
      ${c.schedule ? `<span class="chip">${icon('clock')} ${esc(c.schedule)}</span>` : ''}
    </div>
  </article>`).join('');

  return `<div class="contact-grid">
    ${cards || emptyState('users', 'Ninguém cadastrado ainda', 'Adicione as pessoas da equipe e o que cada uma pode ajudar a resolver.', `<button class="btn btn-primary btn-sm" data-action="new-contact">${icon('plus')} Novo contato</button>`)}
  </div>`;
}

/* ---------------- visão: glossário ---------------- */

function viewGlossary() {
  const q = ui.glossarySearch.trim().toLowerCase();
  const list = state.glossary.filter((item) => {
    if (!q) return true;
    return `${item.term} ${item.definition}`.toLowerCase().includes(q);
  });

  const cards = list.map((item) => `<article class="card glossary-item">
    ${termBadge(item.term)}
    <div class="glossary-text">
      <h3>${esc(item.term)}</h3>
      <p>${esc(item.definition)}</p>
    </div>
    <div class="glossary-actions">
      <button class="icon-btn xs" data-action="edit-term" data-id="${item.id}" title="Editar termo" aria-label="Editar termo">${icon('pencil')}</button>
      <button class="icon-btn xs danger" data-action="delete-term" data-id="${item.id}" title="Excluir termo" aria-label="Excluir termo">${icon('trash')}</button>
    </div>
  </article>`).join('');

  return `
  <div class="toolbar">
    <div class="search-box">
      ${icon('search')}
      <input id="glossarySearch" value="${esc(ui.glossarySearch)}" placeholder="Buscar termo ou significado..." aria-label="Buscar no glossário" autocomplete="off" />
    </div>
    <span class="toolbar-count" id="glossaryCount">${list.length} ${list.length === 1 ? 'termo' : 'termos'}</span>
  </div>
  <div class="glossary-grid" id="glossaryList">
    ${cards || emptyState('type', 'Nada encontrado', 'Tente outra palavra ou adicione um termo novo ao glossário.', `<button class="btn btn-primary btn-sm" data-action="new-term">${icon('plus')} Novo termo</button>`)}
  </div>`;
}

const VIEWS = {
  dashboard: viewDashboard,
  tasks: viewTasks,
  onboarding: viewOnboarding,
  processes: viewProcesses,
  people: viewPeople,
  glossary: viewGlossary,
};

/* ---------------- renderização ---------------- */

function buildNav() {
  $('#navMain').innerHTML = Object.entries(VIEW_META)
    .map(([key, v]) => `<button class="nav-item" data-nav="${key}">${icon(v.icon)}<span>${v.label}</span></button>`)
    .join('');
}

function renderNav() {
  $$('#navMain .nav-item').forEach((btn) => {
    const active = btn.dataset.nav === ui.view;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
}

function render() {
  document.documentElement.dataset.theme = ui.theme;
  const meta = VIEW_META[ui.view];
  document.title = `${meta.label} · ${state.settings.teamName}`;
  $('#brandName').textContent = state.settings.teamName;
  $('#pageTitle').textContent = meta.title;
  $('#pageSubtitle').textContent = meta.subtitle;
  $('#themeBtn').innerHTML = icon(ui.theme === 'dark' ? 'sun' : 'moon');
  $('#themeBtn').setAttribute('aria-label', ui.theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro');

  const pb = $('#primaryBtn');
  pb.dataset.action = meta.primary.action;
  pb.innerHTML = `${icon(meta.primary.icon)}<span>${meta.primary.label}</span>`;
  pb.setAttribute('aria-label', meta.primary.label);

  renderNav();

  const root = $('#viewRoot');
  const content = VIEWS[ui.view]();
  root.innerHTML = (location.protocol === 'oc-preview:' ? previewNote() : '') + content;
  root.classList.remove('animate');
  void root.offsetWidth;
  root.classList.add('animate');

  closeSidebar();
}

/* ---------------- modal ---------------- */

let confirmResolve = null;

function openModal(title, body, opts = {}) {
  const root = $('#modalRoot');
  root.innerHTML = `<div class="modal-overlay" id="modalOverlay">
    <div class="modal ${opts.wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <header class="modal-head">
        <h2>${esc(title)}</h2>
        <button class="icon-btn" data-action="close-modal" aria-label="Fechar">${icon('x')}</button>
      </header>
      <div class="modal-body">${body}</div>
    </div>
  </div>`;
  document.body.classList.add('modal-open');
  setTimeout(() => {
    const first = root.querySelector('.modal input, .modal textarea, .modal select');
    if (first) first.focus();
  }, 70);
}

function closeModal() {
  const pending = confirmResolve;
  confirmResolve = null;
  $('#modalRoot').innerHTML = '';
  document.body.classList.remove('modal-open');
  if (pending) pending(false);
}

function askConfirm({ title, message, confirmLabel = 'Excluir' }) {
  return new Promise((resolve) => {
    confirmResolve = resolve;
    openModal(title, `
      <p class="confirm-msg">${message}</p>
      <div class="modal-actions standalone">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button>
        <button type="button" class="btn btn-danger" id="confirmBtn">${confirmLabel}</button>
      </div>`);
    $('#confirmBtn').addEventListener('click', () => {
      const done = confirmResolve;
      confirmResolve = null;
      closeModal();
      if (done) done(true);
    });
  });
}

/* ---------------- toasts ---------------- */

function toast(message, type = 'success') {
  const root = $('#toastRoot');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `${icon(type === 'success' ? 'check' : type === 'error' ? 'x' : 'info')}<span>${esc(message)}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 260);
  }, 3200);
}

/* ---------------- formulários ---------------- */

function openTaskModal(id = null, presetStatus = 'todo') {
  const task = id ? state.tasks.find((t) => t.id === id) : null;
  const categories = [...new Set(state.tasks.map((t) => t.category).filter(Boolean))];
  const status = task ? task.status : (STATUSES.some((s) => s.key === presetStatus) ? presetStatus : 'todo');
  const priority = task ? task.priority : 'media';

  openModal(task ? 'Editar tarefa' : 'Nova tarefa', `
    <form id="taskForm" class="form">
      <div class="field full">
        <label for="tTitle">Título da tarefa *</label>
        <input id="tTitle" name="title" required maxlength="120" value="${esc(task ? task.title : '')}" placeholder="Ex.: Revisar o relatório mensal" />
      </div>
      <div class="field full">
        <label for="tDesc">Descrição e contexto</label>
        <textarea id="tDesc" name="description" rows="3" placeholder="O que precisa ser feito, onde estão os arquivos e qual é o próximo passo...">${esc(task ? task.description : '')}</textarea>
      </div>
      <div class="field">
        <label for="tStatus">Status</label>
        <select id="tStatus" name="status">
          ${STATUSES.map((s) => `<option value="${s.key}" ${s.key === status ? 'selected' : ''}>${s.label}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="tPriority">Prioridade</label>
        <select id="tPriority" name="priority">
          ${Object.entries(PRIORITIES).map(([key, p]) => `<option value="${key}" ${key === priority ? 'selected' : ''}>${p.label}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="tCategory">Categoria</label>
        <input id="tCategory" name="category" list="taskCategories" value="${esc(task ? task.category : '')}" placeholder="Ex.: Atendimento" />
        <datalist id="taskCategories">${categories.map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist>
      </div>
      <div class="field">
        <label for="tAssignee">Responsável</label>
        <input id="tAssignee" name="assignee" value="${esc(task ? task.assignee : '')}" placeholder="Quem cuida disso?" />
      </div>
      <div class="field">
        <label for="tDue">Prazo</label>
        <input id="tDue" type="date" name="due" value="${task ? task.due || '' : ''}" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button>
        <button type="submit" class="btn btn-primary">${task ? 'Salvar alterações' : 'Criar tarefa'}</button>
      </div>
    </form>
  `);

  $('#taskForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = {
      title: String(fd.get('title') || '').trim(),
      description: String(fd.get('description') || '').trim(),
      status: String(fd.get('status') || 'todo'),
      priority: String(fd.get('priority') || 'media'),
      category: String(fd.get('category') || '').trim(),
      assignee: String(fd.get('assignee') || '').trim(),
      due: String(fd.get('due') || ''),
    };
    if (!data.title) return;
    if (task) {
      Object.assign(task, data);
      toast('Tarefa atualizada.');
    } else {
      state.tasks.unshift({ id: uid(), createdAt: Date.now(), ...data });
      toast('Tarefa criada. Bom trabalho!');
    }
    save();
    closeModal();
    render();
  });
}

function openCheckModal(group = 'dia1') {
  const valid = ONBOARDING_GROUPS.some((g) => g.key === group) ? group : 'dia1';
  openModal('Adicionar ao guia', `
    <form id="checkForm" class="form form-single">
      <div class="field">
        <label for="cGroup">Etapa</label>
        <select id="cGroup" name="group">
          ${ONBOARDING_GROUPS.map((g) => `<option value="${g.key}" ${g.key === valid ? 'selected' : ''}>${g.title}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="cText">O que precisa ser feito?</label>
        <input id="cText" name="text" required maxlength="140" placeholder="Ex.: Configurar o acesso ao e-mail" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button>
        <button type="submit" class="btn btn-primary">Adicionar item</button>
      </div>
    </form>
  `);

  $('#checkForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const text = String(fd.get('text') || '').trim();
    if (!text) return;
    state.onboarding.push({ id: uid(), group: String(fd.get('group') || 'dia1'), text, done: false });
    save();
    closeModal();
    render();
    toast('Item adicionado ao guia.');
  });
}

function openProcessModal(id = null) {
  const p = id ? state.processes.find((x) => x.id === id) : null;
  const categories = [...new Set(state.processes.map((x) => x.category).filter(Boolean))];

  openModal(p ? 'Editar processo' : 'Novo processo', `
    <form id="processForm" class="form">
      <div class="field full">
        <label for="pTitle">Título do processo *</label>
        <input id="pTitle" name="title" required maxlength="100" value="${esc(p ? p.title : '')}" placeholder="Ex.: Abertura da rotina diária" />
      </div>
      <div class="field">
        <label for="pCategory">Categoria</label>
        <input id="pCategory" name="category" list="processCategories" value="${esc(p ? p.category : '')}" placeholder="Ex.: Atendimento" />
        <datalist id="processCategories">${categories.map((c) => `<option value="${esc(c)}"></option>`).join('')}</datalist>
      </div>
      <div class="field">
        <label for="pTime">Tempo estimado</label>
        <input id="pTime" name="time" value="${esc(p ? p.time : '')}" placeholder="Ex.: 15 min" maxlength="40" />
      </div>
      <div class="field full">
        <label for="pDesc">Para que serve</label>
        <textarea id="pDesc" name="description" rows="2" placeholder="Explique em uma frase o objetivo deste processo...">${esc(p ? p.description : '')}</textarea>
      </div>
      <div class="field full">
        <label for="pOwner">Responsável / referência</label>
        <input id="pOwner" name="owner" value="${esc(p ? p.owner : '')}" placeholder="Quem pode tirar dúvidas sobre isso?" maxlength="60" />
      </div>
      <div class="field full">
        <label for="pSteps">Passo a passo *</label>
        <textarea id="pSteps" name="steps" rows="6" required placeholder="Um passo por linha. Ex.:&#10;Abrir o sistema&#10;Conferir os pedidos do dia&#10;Registrar as pendências">${esc(p ? (p.steps || []).join('\n') : '')}</textarea>
        <span class="hint">Um passo por linha. Simples e direto é melhor para quem está aprendendo.</span>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button>
        <button type="submit" class="btn btn-primary">${p ? 'Salvar alterações' : 'Criar processo'}</button>
      </div>
    </form>
  `);

  $('#processForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const steps = String(fd.get('steps') || '').split('\n').map((s) => s.trim()).filter(Boolean);
    const data = {
      title: String(fd.get('title') || '').trim(),
      category: String(fd.get('category') || '').trim(),
      time: String(fd.get('time') || '').trim(),
      description: String(fd.get('description') || '').trim(),
      owner: String(fd.get('owner') || '').trim(),
      steps,
    };
    if (!data.title || !steps.length) return;
    if (p) {
      Object.assign(p, data);
      toast('Processo atualizado.');
    } else {
      state.processes.unshift({ id: uid(), updatedAt: Date.now(), ...data });
      ui.expanded.add(state.processes[0].id);
      toast('Processo criado. Conhecimento guardado!');
    }
    save();
    closeModal();
    render();
  });
}

function openContactModal(id = null) {
  const c = id ? state.contacts.find((x) => x.id === id) : null;

  openModal(c ? 'Editar contato' : 'Novo contato', `
    <form id="contactForm" class="form">
      <div class="field">
        <label for="ctName">Nome *</label>
        <input id="ctName" name="name" required maxlength="70" value="${esc(c ? c.name : '')}" placeholder="Nome da pessoa" />
      </div>
      <div class="field">
        <label for="ctRole">Função / cargo</label>
        <input id="ctRole" name="role" maxlength="70" value="${esc(c ? c.role : '')}" placeholder="Ex.: Analista de dados" />
      </div>
      <div class="field full">
        <label for="ctHelps">Pode ajudar com</label>
        <textarea id="ctHelps" name="helps" rows="2" placeholder="Ex.: Planilhas, relatórios e dúvidas sobre indicadores.">${esc(c ? c.helps : '')}</textarea>
      </div>
      <div class="field">
        <label for="ctEmail">E-mail</label>
        <input id="ctEmail" type="email" name="email" maxlength="90" value="${esc(c ? c.email : '')}" placeholder="nome@empresa.com" />
      </div>
      <div class="field">
        <label for="ctSchedule">Melhor horário</label>
        <input id="ctSchedule" name="schedule" maxlength="50" value="${esc(c ? c.schedule : '')}" placeholder="Ex.: 9h às 12h" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button>
        <button type="submit" class="btn btn-primary">${c ? 'Salvar alterações' : 'Adicionar contato'}</button>
      </div>
    </form>
  `);

  $('#contactForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = {
      name: String(fd.get('name') || '').trim(),
      role: String(fd.get('role') || '').trim(),
      helps: String(fd.get('helps') || '').trim(),
      email: String(fd.get('email') || '').trim(),
      schedule: String(fd.get('schedule') || '').trim(),
    };
    if (!data.name) return;
    if (c) {
      Object.assign(c, data);
      toast('Contato atualizado.');
    } else {
      state.contacts.push({ id: uid(), ...data });
      toast('Contato adicionado.');
    }
    save();
    closeModal();
    render();
  });
}

function openTermModal(id = null) {
  const item = id ? state.glossary.find((x) => x.id === id) : null;

  openModal(item ? 'Editar termo' : 'Novo termo', `
    <form id="termForm" class="form form-single">
      <div class="field">
        <label for="gTerm">Termo ou sigla *</label>
        <input id="gTerm" name="term" required maxlength="60" value="${esc(item ? item.term : '')}" placeholder="Ex.: SLA" />
      </div>
      <div class="field">
        <label for="gDefinition">Explicação simples *</label>
        <textarea id="gDefinition" name="definition" rows="4" required placeholder="Explique como se estivesse contando para alguém no primeiro dia...">${esc(item ? item.definition : '')}</textarea>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button>
        <button type="submit" class="btn btn-primary">${item ? 'Salvar alterações' : 'Adicionar termo'}</button>
      </div>
    </form>
  `);

  $('#termForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = {
      term: String(fd.get('term') || '').trim(),
      definition: String(fd.get('definition') || '').trim(),
    };
    if (!data.term || !data.definition) return;
    if (item) {
      Object.assign(item, data);
      toast('Termo atualizado.');
    } else {
      state.glossary.unshift({ id: uid(), ...data });
      toast('Termo adicionado ao glossário.');
    }
    save();
    closeModal();
    render();
  });
}

function openSettingsModal() {
  const s = state.settings;

  openModal('Ajustes e backup', `
    <form id="settingsForm" class="form form-single">
      <div class="field">
        <label for="sTeam">Nome da equipe</label>
        <input id="sTeam" name="teamName" maxlength="40" value="${esc(s.teamName)}" placeholder="Ex.: Equipe Aurora" />
      </div>
      <div class="field">
        <label for="sUser">Seu nome (opcional)</label>
        <input id="sUser" name="userName" maxlength="40" value="${esc(s.userName)}" placeholder="Aparece na saudação do painel" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-action="close-modal">Cancelar</button>
        <button type="submit" class="btn btn-primary">Salvar ajustes</button>
      </div>
    </form>

    <div class="settings-block">
      <h3>Backup dos dados</h3>
      <p>Os dados ficam salvos neste navegador. Exporte um arquivo para guardar uma cópia ou levar para outro computador.</p>
      <div class="settings-actions">
        <button class="btn btn-outline btn-sm" data-action="export">${icon('download')} Exportar</button>
        <button class="btn btn-outline btn-sm" data-action="import">${icon('upload')} Importar</button>
      </div>
    </div>

    <div class="settings-block danger-zone">
      <h3>Recomeçar do zero</h3>
      <p>Apaga tarefas, itens do guia, processos, contatos e termos deste navegador. Use com cuidado.</p>
      <div class="settings-actions">
        <button class="btn btn-danger btn-sm" data-action="reset-data">${icon('reset')} Apagar tudo</button>
      </div>
    </div>
  `);

  $('#settingsForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    state.settings.teamName = String(fd.get('teamName') || '').trim() || 'Minha Equipe';
    state.settings.userName = String(fd.get('userName') || '').trim();
    save();
    closeModal();
    render();
    toast('Ajustes salvos.');
  });
}

/* ---------------- ações ---------------- */

function toggleTheme() {
  ui.theme = ui.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem(THEME_KEY, ui.theme);
  document.documentElement.dataset.theme = ui.theme;
  const btn = $('#themeBtn');
  btn.innerHTML = icon(ui.theme === 'dark' ? 'sun' : 'moon');
  btn.setAttribute('aria-label', ui.theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro');
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hub-equipe-${toISO(new Date())}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Backup exportado. Guarde o arquivo em um lugar seguro.');
}

function emptyStateData() {
  return {
    version: 1,
    settings: { teamName: 'Minha Equipe', userName: '' },
    tasks: [],
    onboarding: [],
    processes: [],
    contacts: [],
    glossary: [],
  };
}

function refreshProcessList() {
  const tmp = document.createElement('div');
  tmp.innerHTML = viewProcesses();
  const newList = tmp.querySelector('#processList');
  const list = $('#processList');
  if (newList && list) list.innerHTML = newList.innerHTML;
  const newCount = tmp.querySelector('#processCount');
  const count = $('#processCount');
  if (newCount && count) count.textContent = newCount.textContent;
}

function refreshGlossaryList() {
  const tmp = document.createElement('div');
  tmp.innerHTML = viewGlossary();
  const newList = tmp.querySelector('#glossaryList');
  const list = $('#glossaryList');
  if (newList && list) list.innerHTML = newList.innerHTML;
  const newCount = tmp.querySelector('#glossaryCount');
  const count = $('#glossaryCount');
  if (newCount && count) count.textContent = newCount.textContent;
}

async function handleAction(action, el) {
  const id = el.dataset.id;

  switch (action) {
    case 'close-modal':
      closeModal();
      break;

    case 'toggle-theme':
      toggleTheme();
      break;

    case 'open-settings':
      closeSidebar();
      openSettingsModal();
      break;

    case 'export':
      exportData();
      break;

    case 'import':
      $('#importFile').click();
      break;

    case 'reset-data': {
      const ok = await askConfirm({
        title: 'Apagar todos os dados?',
        message: 'Tarefas, guia, processos, contatos e glossário serão apagados deste navegador. Se quiser, exporte um backup antes. Essa ação não pode ser desfeita.',
        confirmLabel: 'Apagar tudo',
      });
      if (!ok) return;
      state = emptyStateData();
      ui.expanded.clear();
      ui.view = 'dashboard';
      save();
      render();
      toast('Dados apagados. Você pode recomeçar quando quiser.');
      break;
    }

    case 'new-task':
      openTaskModal(null, el.dataset.status || 'todo');
      break;

    case 'edit-task':
      openTaskModal(id);
      break;

    case 'delete-task': {
      const task = state.tasks.find((t) => t.id === id);
      if (!task) return;
      const ok = await askConfirm({
        title: 'Excluir tarefa?',
        message: `A tarefa <strong>${esc(task.title)}</strong> será removida deste painel. Essa ação não pode ser desfeita.`,
      });
      if (!ok) return;
      state.tasks = state.tasks.filter((t) => t.id !== id);
      save();
      render();
      toast('Tarefa excluída.');
      break;
    }

    case 'add-check':
      openCheckModal(el.dataset.group || 'dia1');
      break;

    case 'delete-check': {
      const item = state.onboarding.find((i) => i.id === id);
      if (!item) return;
      state.onboarding = state.onboarding.filter((i) => i.id !== id);
      save();
      render();
      toast('Item removido do guia.');
      break;
    }

    case 'toggle-process': {
      const procId = el.dataset.id;
      if (ui.expanded.has(procId)) ui.expanded.delete(procId);
      else ui.expanded.add(procId);
      const card = el.closest('.process-card');
      if (card) card.classList.toggle('open', ui.expanded.has(procId));
      el.setAttribute('aria-expanded', String(ui.expanded.has(procId)));
      break;
    }

    case 'new-process':
      openProcessModal();
      break;

    case 'edit-process':
      openProcessModal(id);
      break;

    case 'delete-process': {
      const proc = state.processes.find((p) => p.id === id);
      if (!proc) return;
      const ok = await askConfirm({
        title: 'Excluir processo?',
        message: `O processo <strong>${esc(proc.title)}</strong> e todo o seu passo a passo serão removidos.`,
      });
      if (!ok) return;
      state.processes = state.processes.filter((p) => p.id !== id);
      ui.expanded.delete(id);
      save();
      render();
      toast('Processo excluído.');
      break;
    }

    case 'new-contact':
      openContactModal();
      break;

    case 'edit-contact':
      openContactModal(id);
      break;

    case 'delete-contact': {
      const contact = state.contacts.find((c) => c.id === id);
      if (!contact) return;
      const ok = await askConfirm({
        title: 'Excluir contato?',
        message: `O contato de <strong>${esc(contact.name)}</strong> será removido.`,
      });
      if (!ok) return;
      state.contacts = state.contacts.filter((c) => c.id !== id);
      save();
      render();
      toast('Contato excluído.');
      break;
    }

    case 'new-term':
      openTermModal();
      break;

    case 'edit-term':
      openTermModal(id);
      break;

    case 'delete-term': {
      const term = state.glossary.find((g) => g.id === id);
      if (!term) return;
      const ok = await askConfirm({
        title: 'Excluir termo?',
        message: `O termo <strong>${esc(term.term)}</strong> será removido do glossário.`,
      });
      if (!ok) return;
      state.glossary = state.glossary.filter((g) => g.id !== id);
      save();
      render();
      toast('Termo excluído.');
      break;
    }

    default:
      break;
  }
}

/* ---------------- sidebar ---------------- */

function openSidebar() {
  $('#sidebar').classList.add('open');
  $('#sidebarOverlay').classList.add('show');
  $('#menuBtn').setAttribute('aria-expanded', 'true');
}

function closeSidebar() {
  $('#sidebar').classList.remove('open');
  $('#sidebarOverlay').classList.remove('show');
  $('#menuBtn').setAttribute('aria-expanded', 'false');
}

/* ---------------- eventos ---------------- */

document.addEventListener('click', (e) => {
  if (e.target && e.target.id === 'modalOverlay') {
    closeModal();
    return;
  }

  const navEl = e.target.closest('[data-nav]');
  if (navEl) {
    ui.view = navEl.dataset.nav;
    closeSidebar();
    render();
    return;
  }

  const actionEl = e.target.closest('[data-action]');
  if (!actionEl) return;
  handleAction(actionEl.dataset.action, actionEl);
});

document.addEventListener('change', (e) => {
  const checkbox = e.target.closest('input[data-check-id]');
  if (checkbox) {
    const item = state.onboarding.find((i) => i.id === checkbox.dataset.checkId);
    if (!item) return;
    item.done = checkbox.checked;
    save();
    render();
    return;
  }

  if (e.target.id === 'taskPriority') {
    ui.taskPriority = e.target.value;
    const filtered = getFilteredTasks();
    const board = $('#taskBoard');
    if (board) board.innerHTML = kanbanHTML(filtered);
    const count = $('#taskCount');
    if (count) count.textContent = `${filtered.length} ${filtered.length === 1 ? 'tarefa' : 'tarefas'}`;
  }
});

document.addEventListener('input', (e) => {
  const el = e.target;

  if (el.id === 'taskSearch') {
    ui.taskSearch = el.value;
    const filtered = getFilteredTasks();
    const board = $('#taskBoard');
    if (board) board.innerHTML = kanbanHTML(filtered);
    const count = $('#taskCount');
    if (count) count.textContent = `${filtered.length} ${filtered.length === 1 ? 'tarefa' : 'tarefas'}`;
  }

  if (el.id === 'processSearch') {
    ui.processSearch = el.value;
    refreshProcessList();
  }

  if (el.id === 'glossarySearch') {
    ui.glossarySearch = el.value;
    refreshGlossaryList();
  }
});

let draggedTaskId = null;

document.addEventListener('dragstart', (e) => {
  const card = e.target.closest('.task-card');
  if (!card) return;
  draggedTaskId = card.dataset.id;
  e.dataTransfer.effectAllowed = 'move';
  try { e.dataTransfer.setData('text/plain', draggedTaskId); } catch (err) { /* alguns navegadores bloqueiam */ }
  setTimeout(() => card.classList.add('dragging'), 0);
});

document.addEventListener('dragend', (e) => {
  const card = e.target.closest('.task-card');
  if (card) card.classList.remove('dragging');
  $$('.kanban-col.drag-over').forEach((col) => col.classList.remove('drag-over'));
  draggedTaskId = null;
});

document.addEventListener('dragover', (e) => {
  const col = e.target.closest('.kanban-col');
  if (!col) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  $$('.kanban-col.drag-over').forEach((other) => {
    if (other !== col) other.classList.remove('drag-over');
  });
  col.classList.add('drag-over');
});

document.addEventListener('dragleave', (e) => {
  const col = e.target.closest('.kanban-col');
  if (col && !col.contains(e.relatedTarget)) col.classList.remove('drag-over');
});

document.addEventListener('drop', (e) => {
  const col = e.target.closest('.kanban-col');
  if (!col) return;
  e.preventDefault();
  const id = draggedTaskId || e.dataTransfer.getData('text/plain');
  col.classList.remove('drag-over');
  const task = state.tasks.find((t) => t.id === id);
  if (!task || task.status === col.dataset.status) return;
  task.status = col.dataset.status;
  save();
  render();
  toast(`Tarefa movida para "${statusMeta(col.dataset.status).label}".`, 'info');
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if ($('#modalOverlay')) closeModal();
  else closeSidebar();
});

$('#importFile').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.tasks)) {
      throw new Error('Formato inválido');
    }
    const ok = await askConfirm({
      title: 'Importar backup?',
      message: 'Os dados atuais serão substituídos pelos dados do arquivo. Deseja continuar?',
      confirmLabel: 'Importar',
    });
    if (!ok) return;
    const base = seedState();
    state = {
      ...base,
      ...parsed,
      settings: { ...base.settings, ...(parsed.settings || {}) },
    };
    ui.expanded.clear();
    save();
    render();
    toast('Backup importado com sucesso.');
  } catch (err) {
    toast('Não foi possível ler esse arquivo. Verifique se é um backup do Hub da Equipe.', 'error');
  } finally {
    e.target.value = '';
  }
});

/* ---------------- início ---------------- */

function init() {
  $('#brandMark').innerHTML = icon('sparkles');
  $('#sidebarCardIcon').innerHTML = icon('shield');
  $('#settingsNavIcon').innerHTML = icon('settings');
  $('#menuBtn').innerHTML = icon('menu');
  $('#brandName').textContent = state.settings.teamName;

  buildNav();
  render();

  $('#menuBtn').addEventListener('click', () => {
    if ($('#sidebar').classList.contains('open')) closeSidebar();
    else openSidebar();
  });
  $('#sidebarOverlay').addEventListener('click', closeSidebar);

  if (!localStorage.getItem(STORAGE_KEY)) save();
}

init();



