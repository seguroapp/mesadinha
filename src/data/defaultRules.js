export const INITIAL_SETTINGS = {
  monthLabel: 'Marco / Abril',
  baseAmount: '15.00',
  paymentDay: '20',
  setupCompleted: false,
  children: [
    { id: 'child-1', name: '' },
    { id: 'child-2', name: '' },
  ],
};

export const CHILDREN = [
  { id: 'child-1', name: 'Pessoa 1' },
  { id: 'child-2', name: 'Pessoa 2' },
];

export const RULES = [
  { id: 'no-homework', title: 'Nao fazer tarefas de casa', amount: -0.5, category: 'desconto' },
  { id: 'no-room', title: 'Nao arrumar o quarto', amount: -0.25, category: 'desconto' },
  { id: 'no-toys', title: 'Nao guardar brinquedos', amount: -0.25, category: 'desconto' },
  { id: 'no-shoes', title: 'Nao arrumar os sapatos', amount: -0.1, category: 'desconto' },
  { id: 'no-teeth', title: 'Nao escovar os dentes', amount: -0.4, category: 'desconto' },
  { id: 'bath-complaints', title: 'Reclamar de tomar banho', amount: -0.25, category: 'desconto' },
  { id: 'school-complaints', title: 'Reclamar para ir para a escola', amount: -0.25, category: 'desconto' },
  { id: 'bad-behavior', title: 'Mau comportamento', amount: -0.5, category: 'desconto' },
  { id: 'mess', title: 'Deixar bagunca', amount: -0.2, category: 'desconto' },
  { id: 'light-on', title: 'Deixar a luz acesa a toa', amount: -0.1, category: 'desconto' },
  { id: 'tableware', title: 'Nao tirar prato ou copo da mesa', amount: -0.1, category: 'desconto' },
  { id: 'arguing', title: 'Brigar com a irma', amount: -0.25, category: 'desconto' },
  { id: 'set-table', title: 'Ajudar a por a mesa', amount: 0.1, category: 'acrescimo' },
  { id: 'fold-clothes', title: 'Ajudar a dobrar roupa limpa', amount: 0.1, category: 'acrescimo' },
  { id: 'clear-table', title: 'Ajudar a tirar a mesa', amount: 0.1, category: 'acrescimo' },
  { id: 'kind', title: 'Ser gentil', amount: 0.1, category: 'acrescimo' },
  { id: 'good-week', title: 'Boa semana', amount: 0.5, category: 'acrescimo' },
  { id: 'shopping', title: 'Ajudar com as compras', amount: 0.1, category: 'acrescimo' },
  { id: 'patience', title: 'Ajudar a irma com paciencia', amount: 0.1, category: 'acrescimo' },
  { id: 'glasses', title: 'Usar oculos direitinho', amount: 0.1, category: 'acrescimo' },
  { id: 'school-bag', title: 'Arrumar a mochila da escola', amount: 0.1, category: 'acrescimo' },
];

export const STORAGE_KEY = 'mesada-app-state';
