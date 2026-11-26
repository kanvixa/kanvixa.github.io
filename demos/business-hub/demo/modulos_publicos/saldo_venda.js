/* Available-to-sell stock: crosses stock, open orders and expected receipts and shows, order by order, what can be met on time.
   Sample data with precomputed results; no network calls. */
(() => {
  'use strict';
  if (!window.Hub) return;

  const P = (pt, en) => ({ pt, en });
  const S = (tipo, titulo, ms) => ({ tipo, titulo, ms });

  /* um bloco de estilo (#svd-css), todo seletor preso à raiz .svd, só com tokens --ph-* e nenhuma regra por tema */
  const ROT = 'font:700 11px/1.4 var(--ph-font-mono);text-transform:var(--ph-rotulo-case);letter-spacing:max(.06em,var(--ph-rotulo-tracking));font-stretch:var(--ph-rotulo-stretch)';
  const CSS = [
    '.svd{min-width:0;color:var(--ph-text);font-size:13.5px;line-height:1.5}.svd [hidden]{display:none!important}.svd p{margin:0}',
    '.svd .mono{font-family:var(--ph-font-mono);font-variant-numeric:tabular-nums}.svd .muted{color:var(--ph-text-muted)}.svd .nota{font-size:12px;color:var(--ph-text-dim)}',
    '.svd .tela{display:flex;flex-direction:column;gap:16px;min-width:0}',
    '.svd .ctxbar{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;margin:-6px 0 14px;padding-bottom:12px;border-bottom:1px dashed var(--ph-border)}',
    '.svd .ctxbar .rot{' + ROT + ';color:var(--ph-text-dim)}.svd .ctxbar .desc{flex:1 1 14rem;min-width:0;font-size:12px;color:var(--ph-text-dim)}.svd .ctxbar .leitura{font:500 12px/1.4 var(--ph-font-mono);color:var(--ph-text-dim)}',
    '.svd .head{display:flex;justify-content:space-between;align-items:flex-end;gap:12px 16px;flex-wrap:wrap}.svd .head>div:first-child{flex:1 1 22rem;min-width:0}',
    '.svd .filtros{display:flex;gap:8px 12px;flex-wrap:wrap;align-items:center}.svd .filtros .ph-busca{flex:1 1 260px;min-width:0;max-width:520px}',
    '.svd .status{font-size:12.5px;color:var(--ph-text-muted)}.svd .status b{color:var(--ph-text)}',
    '.svd .cod{font-family:var(--ph-font-mono);font-weight:650;color:var(--ph-accent-light)}',
    '.svd .ph-tabela td.neg{color:var(--ph-erro);font-weight:650}.svd .ph-tabela td.sit{white-space:normal;min-width:200px}.svd .sit .ph-badge{white-space:normal;text-align:left}',
    '.svd .ph-tabela tr.marca td{background:color-mix(in srgb,var(--ph-info) 12%,var(--ph-card))}',
    '.svd .venc{display:block;font-size:11px;color:var(--ph-alerta)}.svd .sob{display:block;font-size:11px;color:var(--ph-text-dim)}.svd .ent{display:block;white-space:nowrap}.svd .ent small{color:var(--ph-text-dim)}.svd .ent.is-venc small{color:var(--ph-alerta)}',
    '.svd .lnk{padding:0;border:0;background:none;font:inherit;color:var(--ph-accent-light);font-weight:650;text-align:left;cursor:pointer}.svd .lnk:hover{text-decoration:underline}',
    '.svd .lnk:focus-visible,.svd .aid:focus-visible{outline:var(--ph-foco-largura) solid var(--ph-focus);outline-offset:2px}.svd .pos{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px}',
    '.svd .aids{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px}.svd .aids .leg{font-size:11.5px;color:var(--ph-text-dim)}',
    '.svd .aid{display:inline-flex;align-items:center;gap:4px;padding:1px 7px;border:1px dashed currentColor;border-radius:var(--ph-raio);background:none;color:var(--ph-accent-light);font:inherit;font-size:11.5px;font-weight:600;line-height:1.6;cursor:pointer}.svd .aid:hover{background:var(--ph-accent-soft)}.svd .aid .ph-ico{width:12px;height:12px}',
    '.svd.dlg{display:grid;gap:12px}',
    '@media (max-width:640px){.svd .filtros .ph-busca{flex-basis:100%;max-width:none}}',
  ].join('\n');
  function injetarCss() {
    if (document.getElementById('svd-css')) return;
    const st = document.createElement('style');
    st.setAttribute('id', 'svd-css');
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------- dados de exemplo, fictícios (DEMO CO.), com os resultados prontos; datas em dias a partir de hoje ---------- */
  const AREAS = [['varejo', P('Varejo', 'Retail')], ['industria', P('Indústria', 'Industry')], ['reposicao', P('Reposição', 'Spare parts')]];
  const DEP = { EXP: P('Expedição', 'Shipping'), FAB: P('Fábrica', 'Plant') };
  const ETAPA = { ap: P('Aprovado', 'Approved'), se: P('Aprovado sem estoque', 'Approved, no stock'), fp: P('Faturado em parte', 'Partly invoiced') };
  const CLIENTES = [['C-1001', 'Cliente Alfa Comércio Ltda'], ['C-1002', 'Cliente Beta Transportes Ltda'], ['C-1003', 'Cliente Gama Distribuidora Ltda'],
    ['C-1004', 'Cliente Delta Serviços Ltda'], ['C-1005', 'Cliente Zeta Logística Ltda'], ['C-1006', 'Cliente Eta Implementos Ltda'], ['C-1007', 'Cliente Teta Atacado S.A.'],
    ['C-1008', 'Cliente Iota Indústria Ltda'], ['C-1009', 'Cliente Capa Montagens Ltda'], ['C-1010', 'Cliente Lambda Ferragens Ltda'], ['C-1011', 'Cliente Sigma Cargas Ltda'],
    ['C-1012', 'Cliente Ômega Equipamentos S.A.']];
  const REPS = { 101: 'Bruno Lima', 102: 'Carla Mendes', 103: 'Diego Farias', 104: 'Elisa Prado', 105: 'Felipe Costa', 106: 'Gabriela Nunes' };
  /* produtos na ordem da lista (os mais críticos primeiro): [código, descrição, área, depósito, estoque, demanda, saldo projetado,
     pedidos não atendidos, entradas em aberto [quantidade, data, vencida], fila]. A fila já vem pronta, uma linha por pedido:
     [posição, pedido, a faturar, prazo de entrega, acumulado na fila, disponível até o prazo, situação, o que atende (parte) ou
     o que falta (não atende) NAQUELE pedido, próxima entrada]. */
  const PRODUTOS = [
    ['KD-1001', P('Kit de fixação 2 t, 6 m', '2 t fastening kit, 6 m'), 'varejo', 'EXP', 120, 260, -140, 1, [[200, 6, 0]], [[1, 48101, 40, -1, 40, 120, 'atende', 0, null], [2, 48103, 50, 2, 90, 120, 'atende', 0, null], [3, 48105, 60, 5, 150, 120, 'parte', 30, 6], [4, 48107, 80, 12, 230, 320, 'atende', 0, null], [5, 48109, 30, 28, 260, 320, 'atende', 0, null]]],
    ['CM-210', P('Trava de aço 50 mm', '50 mm steel ratchet'), 'reposicao', 'EXP', 900, 1000, -100, 1, [], [[1, 48116, 400, 0, 400, 900, 'atende', 0, null], [2, 48117, 350, 5, 750, 900, 'atende', 0, null], [3, 48119, 250, 8, 1000, 900, 'parte', 150, null]]],
    ['CM-410', P('Elo de conexão 2 t', '2 t connecting link'), 'reposicao', 'EXP', 50, 120, -70, 1, [[100, 4, 0]], [[1, 48118, 40, 2, 40, 50, 'atende', 0, null], [2, 48121, 30, 3, 70, 50, 'parte', 10, 4], [3, 48119, 50, 8, 120, 150, 'atende', 0, null]]],
    ['KD-1002', P('Kit de fixação 5 t, 9 m', '5 t fastening kit, 9 m'), 'varejo', 'EXP', 40, 105, -65, 3, [[60, 20, 0]], [[1, 48101, 30, -2, 30, 40, 'atende', 0, null], [2, 48102, 25, 3, 55, 40, 'parte', 10, 20], [3, 48104, 40, 10, 95, 40, 'nao', 40, 20], [4, 48106, 10, 15, 105, 40, 'nao', 10, 20]]],
    ['EL-3001', P('Talha manual 1 t', '1 t manual hoist'), 'industria', 'FAB', 6, 12, -6, 1, [[10, 9, 0]], [[1, 48110, 4, -4, 4, 6, 'atende', 0, null], [2, 48112, 5, 7, 9, 6, 'parte', 2, 9], [3, 48113, 3, 14, 12, 16, 'atende', 0, null]]],
    ['EL-3005', P('Talha de alavanca 1,5 t', '1.5 t lever hoist'), 'industria', 'FAB', 0, 5, -5, 2, [[8, -3, 1]], [[1, 48110, 2, -4, 2, 0, 'nao', 2, null], [2, 48114, 3, 6, 5, 0, 'nao', 3, null]]],
    ['CM-520', P('Mola de retorno da trava', 'Ratchet return spring'), 'reposicao', 'EXP', 0, 0, 0, 0, [[500, 12, 0]], []],
    ['RD-4001', P('Rede de carga 3 x 3 m', '3 x 3 m cargo net'), 'varejo', 'EXP', 75, 70, 5, 0, [], [[1, 48103, 20, 2, 20, 75, 'atende', 0, null], [2, 48104, 15, 10, 35, 75, 'atende', 0, null], [3, 48109, 10, 28, 45, 75, 'atende', 0, null], [4, 48108, 25, 30, 70, 75, 'atende', 0, null]]],
    ['CM-110', P('Fita técnica 50 mm, rolo de 100 m', '50 mm technical webbing, 100 m roll'), 'reposicao', 'EXP', 30, 25, 5, 0, [], [[1, 48118, 25, 2, 25, 30, 'atende', 0, null]]],
    ['CM-310', P('Gancho forjado 3 t', '3 t forged hook'), 'reposicao', 'EXP', 400, 350, 50, 0, [], [[1, 48116, 150, 0, 150, 400, 'atende', 0, null], [2, 48120, 200, 18, 350, 400, 'atende', 0, null]]],
    ['EL-3002', P('Cinta de elevação 2 t, 3 m', '2 t lifting sling, 3 m'), 'industria', 'FAB', 300, 220, 80, 0, [[60, 3, 0]], [[1, 48111, 120, 1, 120, 300, 'atende', 0, null], [2, 48112, 40, 7, 160, 360, 'atende', 0, null], [3, 48115, 60, 21, 220, 360, 'atende', 0, null]]],
  ].map(([cod, desc, area, dep, estoque, demanda, saldo, nao, entradas, fila]) => ({ cod, desc, area, dep, estoque, demanda, saldo, nao,
    entradas: entradas.map(([qtd, data, venc]) => ({ qtd, data, venc: !!venc })),
    fila: fila.map(([posicao, num, qtd, prazo, acumulado, disponivel, sit, n, prox]) => ({ posicao, total: fila.length, num: String(num), qtd, prazo, acumulado, disponivel, sit, n, prox })) }));
  /* pedidos em carteira: número: [data do pedido, cliente, representante, etapa, área, produtos do pedido] */
  const PEDIDOS = {
    48101: [-20, 0, '101', 'ap', 'varejo', ['KD-1002', 'KD-1001']],
    48102: [-15, 1, '102', 'se', 'varejo', ['KD-1002']],
    48103: [-12, 2, '101', 'ap', 'varejo', ['KD-1001', 'RD-4001']],
    48104: [-10, 3, '105', 'ap', 'varejo', ['KD-1002', 'RD-4001']],
    48105: [-8, 4, '102', 'fp', 'varejo', ['KD-1001']],
    48106: [-6, 0, '105', 'ap', 'varejo', ['KD-1002']],
    48107: [-5, 6, '101', 'ap', 'varejo', ['KD-1001']],
    48108: [-3, 8, '102', 'ap', 'varejo', ['RD-4001']],
    48109: [-2, 9, '105', 'ap', 'varejo', ['KD-1001', 'RD-4001']],
    48110: [-18, 5, '103', 'se', 'industria', ['EL-3001', 'EL-3005']],
    48111: [-14, 7, '104', 'ap', 'industria', ['EL-3002']],
    48112: [-9, 10, '103', 'ap', 'industria', ['EL-3001', 'EL-3002']],
    48113: [-7, 11, '106', 'ap', 'industria', ['EL-3001']],
    48114: [-4, 5, '104', 'se', 'industria', ['EL-3005']],
    48115: [-1, 7, '106', 'ap', 'industria', ['EL-3002']],
    48116: [-16, 9, '104', 'ap', 'reposicao', ['CM-210', 'CM-310']],
    48117: [-11, 8, '103', 'fp', 'reposicao', ['CM-210']],
    48118: [-9, 10, '106', 'ap', 'reposicao', ['CM-410', 'CM-110']],
    48119: [-6, 2, '103', 'ap', 'reposicao', ['CM-410', 'CM-210']],
    48120: [-3, 3, '106', 'ap', 'reposicao', ['CM-310']],
    48121: [-2, 6, '104', 'se', 'reposicao', ['CM-410']],
  };
  /* números prontos por área: [pedidos não atendidos, pedidos em carteira, produtos com pedido não atendido, itens acompanhados,
     produtos com entrada prevista, entradas em aberto, entradas com data vencida] */
  const NUMEROS = { varejo: [4, 9, 2, 3, 2, 2, 0], industria: [3, 6, 2, 3, 3, 3, 1], reposicao: [2, 6, 2, 5, 2, 2, 0], todas: [9, 21, 6, 11, 7, 7, 1] };
  const pedido = num => { const x = PEDIDOS[num]; return x ? { num: String(num), data: x[0], cli: CLIENTES[x[1]], rep: x[2], etapa: x[3], area: x[4], produtos: x[5] } : null; };
  let leitura = null;   // hora da leitura do estoque mostrada na tela: sobrevive à troca de idioma

  Hub.registrar({
    id: 'saldo_venda',
    ordem: 17,
    grupo: P('Comercial', 'Sales'),
    icone: 'chart-line',
    nome: P('Saldo para venda', 'Available to sell'),
    resumo: P(
      'Cruza estoque, carteira e entradas previstas e mostra, pedido a pedido, o que pode ser atendido no prazo, o que atende em parte e o que já pode faturar hoje.',
      'Crosses stock, order book and expected receipts and shows, order by order, what can be delivered on time, what can be partly delivered and what can be invoiced today.'
    ),
    manual: {
      pt: {
        destaque: 'O Saldo para venda cruza o estoque, a carteira de pedidos e as entradas previstas e mostra, pedido a pedido, o que o estoque atende no prazo, o que atende em parte e o que não atende, com quanto falta em cada pedido e o que já pode faturar hoje.',
        oque: 'O desafio. Saber se um pedido sai no prazo exige olhar o estoque, todos os pedidos do mesmo produto com prazo antes dele e o que ainda vai entrar.\n\nO que o sistema faz. Cada produto atende os pedidos em carteira na ordem do prazo de entrega. Cada pedido fica Atende, Atende parte ou Não atende, com a posição na fila e quanto falta naquele pedido; só quem está atrás renegocia com o cliente. Ordens de produção e compras a caminho entram como entradas previstas, cada uma contando a partir da própria data, e a entrada real no ERP baixa a previsão sozinha. A Antecipação mostra o que já pode faturar hoje só com o estoque atual. Há ainda as visões por área, por representante e por equipe, o relatório do dia pronto para copiar e o informativo diário por e-mail, que nasce desligado. O ERP é só lido.\n\nNesta demonstração pública, o Resumo funciona com dados fictícios; as outras telas ficam fora da demonstração.',
        finalidade: 'Dar ao Comercial uma resposta única, pedido a pedido, para a pergunta "o estoque atende este pedido no prazo?", com a mesma regra na tela, no relatório e no e-mail.',
        alcance: [
          'Fila por prazo de entrega para cada produto, pedido a pedido',
          'Atende, Atende parte ou Não atende, com quanto falta naquele pedido',
          'Entradas previstas por produção ou compra, cada uma contando a partir da própria data',
          'Antecipação: o que pode faturar hoje só com o estoque atual',
          'Visão por área, por representante e por equipe, com relatório do dia',
          'ERP somente leitura e histórico com motivo em toda edição',
        ],
        tecnologias: ['C# / .NET', 'SQL Server', 'Next.js / React', 'TypeScript'],
      },
      en: {
        destaque: 'Available to sell crosses stock, the order book and expected receipts and shows, order by order, what stock meets on time, what it partly meets and what it does not meet, with how much each order is short and what can be invoiced today.',
        oque: 'The challenge. Knowing whether an order ships on time means looking at stock, every order for the same product due before it and what is still coming in.\n\nWhat the system does. Each product serves the open orders in due-date order. Each order is Met, Partly met or Not met, with its queue position and how much that order is short; only those further back renegotiate with the customer. Production orders and purchases on the way are entered as expected receipts, each counting from its own date, and the actual receipt in the ERP writes off the forecast by itself. Early invoicing shows what can be invoiced today with current stock only. There are also views by area, by sales rep and by team, the daily report ready to copy and the daily email digest, which starts switched off. The ERP is only read.\n\nIn this public demo, the Summary works on fictitious data; the other screens are outside the demo.',
        finalidade: 'Give Sales a single answer, order by order, to the question "does stock meet this order on time?", with the same rule on the screen, in the report and in the email.',
        alcance: [
          'Queue by due date for each product, order by order',
          'Met, Partly met or Not met, with how much that order is short',
          'Expected receipts from production or purchasing, each counting from its own date',
          'Early invoicing: what can be invoiced today with current stock only',
          'View by area, by sales rep and by team, with a daily report',
          'Read-only ERP and a history with a reason for every edit',
        ],
        tecnologias: ['C# / .NET', 'SQL Server', 'Next.js / React', 'TypeScript'],
      },
    },
    /* mini tour: só ganchos do módulo (.svd, classes próprias, data-aba-id), nada que dependa do idioma; termina no cartão fora da demonstração */
    tour: [
      { alvo: '.svd [data-aba-id="resumo"]', acao: 'clicar', titulo: P('O estoque atende este pedido no prazo?', 'Does stock meet this order on time?'),
        texto: P('O Saldo para venda responde pedido a pedido, cruzando estoque, carteira e entradas previstas.', 'Available to sell answers order by order, crossing stock, order book and expected receipts.') },
      { alvo: '.svd .svd-areas', titulo: P('Uma área ou todas', 'One area or all'),
        texto: P('As áreas agrupam as linhas de produto. Com todas juntas, a tela traz também o resumo por área.', 'Areas group the product lines. With all of them together, the screen also shows the summary by area.') },
      { alvo: '.svd .kpis-resumo', titulo: P('Quatro números', 'Four numbers'),
        texto: P('Pedidos não atendidos, produtos com pedido não atendido, itens acompanhados e entradas previstas.', 'Orders not met, products with orders not met, items tracked and expected receipts.') },
      { alvo: '.svd .lista-resumo', titulo: P('Produto a produto', 'Product by product'),
        texto: P('Os mais críticos primeiro. A coluna Pedidos abre a fila do produto pelo prazo de entrega; o número de um pedido na busca mostra a posição dele em cada fila.', 'The most critical first. The Orders column opens the product queue by due date; an order number in the search shows its position in each queue.') },
      { alvo: '.svd [data-aba-id="antecipacao"]', acao: 'clicar', titulo: P('O que já pode faturar hoje', 'What can be invoiced today'),
        texto: P('A Antecipação olha só o estoque de hoje, pedido a pedido, sem tirar estoque de quem tem prazo antes.', 'Early invoicing looks at today\'s stock only, order by order, without taking stock from earlier due dates.') },
      { alvo: '.svd .ph-fora', titulo: P('Fora desta demonstração', 'Outside this demo'),
        texto: P('A demonstração pública mostra o Resumo.', 'The public demo shows the Summary.') },
    ],

    montar(el, api) {
      if (leitura == null) leitura = Date.now() - 25 * 60000;
      injetarCss();
      const { t, h, ui, fmt } = api;
      const E = api.estado, L = api.lang;
      if (!E.area) E.area = 'todas';
      const tx = (pt, en) => (L === 'en' ? en : pt);
      const filhos = (...f) => f.flat(Infinity).filter(x => x != null && x !== false && x !== '');
      const e = (tag, cls, ...k) => h(tag, cls ? { class: cls } : null, ...k);
      const TAB = ui.tabela({ colunas: [], busca: false }).querySelector('table').className;
      const nq = v => fmt.num(v || 0);
      const dataTx = d => fmt.data(api.data(d));
      const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
      const areaNome = a => (a === 'todas' ? P('Todas as áreas', 'All areas') : AREAS.find(x => x[0] === a)[1]);
      const noArea = a => E.area === 'todas' || a === E.area;
      const posTx = l => (L === 'en' ? '#' + l.posicao + ' of ' + l.total : l.posicao + 'º de ' + l.total);
      const TOM = { atende: 'ok', parte: 'alerta', nao: 'erro' };
      /* rótulo do item na fila: todo número é DESTE pedido (o que ele recebe ou o que falta nele, nunca o acumulado da fila) */
      const sitTx = l => {
        const prox = l.prox != null ? tx(' · próxima entrada em ', ' · next receipt on ') + dataTx(l.prox) : tx(' · sem entrada prevista após o prazo', ' · no expected receipt after the due date');
        return l.sit === 'atende' ? tx('Atende', 'Met') : l.sit === 'parte' ? tx('Atende parte · ', 'Partly met · ') + nq(l.n) + tx(' de ', ' of ') + nq(l.qtd) + prox : tx('Não atende · falta ', 'Not met · short ') + nq(l.n) + prox;
      };
      const badgeSit = l => ui.badge(sitTx(l), TOM[l.sit]);
      const btn = (texto, aoClicar, o = {}) => {
        const b = ui.botao({ texto, aoClicar, icone: o.ic, tom: o.tom || 'secundario', tamanho: o.g ? null : 'p' });
        if (o.foco) b.setAttribute('data-f', o.foco);
        return b;
      };
      const tab = (rotulo, cab, linhas, o = {}) => h('div', { class: 'ph-tabela-wrap', tabindex: '0', role: 'region', 'aria-label': rotulo, style: { '--ph-tabela-max': o.max || '60vh' } },
        h('table', { class: TAB }, h('caption', { class: 'vh' }, rotulo),
          h('thead', null, h('tr', null, cab.filter(c => c != null && c !== false).map(c => (Array.isArray(c) ? h('th', { scope: 'col', class: 'is-num' }, h('span', null, c[0])) : h('th', { scope: 'col' }, h('span', null, c)))))),
          h('tbody', null, linhas)));
      const td = (x, cls) => h('td', cls ? { class: cls } : null, x);
      const tdn = (x, cls) => h('td', { class: 'is-num' + (cls ? ' ' + cls : '') }, x);
      const cartao = (titulo, icone, conteudo, o = {}) => ui.cartao({ titulo, icone, classe: o.classe, conteudo: filhos(conteudo) });
      const chips = (opcoes, valor, rotulo, aoMudar, prefixo) => {
        const c = ui.chips({ opcoes, valor, rotulo, aoMudar });
        c.querySelectorAll('button').forEach((b, i) => b.setAttribute('data-f', prefixo + '-' + opcoes[i].valor));
        return c;
      };
      const entradasCel = ents => (ents.length ? ents.map(en => h('span', { class: 'ent' + (en.venc ? ' is-venc' : '') }, nq(en.qtd), h('small', null, ' · ' + (en.venc ? tx('vencida ', 'past due ') : '') + dataTx(en.data)))) : '-');
      const raiz = h('div', { class: 'svd' });
      el.append(raiz);
      let abas = null;
      const repintar = foco => { if (!abas) return; abas.recarregar(); const b = foco && raiz.querySelector('[data-f="' + foco + '"]'); if (b) b.focus(); };

      const contexto = () => {
        const c = chips([...AREAS.map(([id, nome]) => ({ valor: id, texto: nome, icone: 'building-2' })), { valor: 'todas', texto: P('Todas', 'All'), icone: 'list' }],
          E.area, P('Área', 'Area'), v => { E.area = v; repintar('area-' + v); }, 'area');
        c.classList.add('svd-areas');
        return h('div', { class: 'ctxbar' }, e('span', 'rot', P('Área', 'Area')), c,
          e('span', 'desc', E.area === 'todas' ? P('Visão consolidada de todas as áreas.', 'Consolidated view of all areas.') : tx('Consulta · ', 'View · ') + t(areaNome(E.area))),
          e('span', 'leitura', tx('Estoque do ERP lido às ', 'ERP stock read at ') + fmt.hora(leitura)));
      };
      const rastro = atualizar => ui.backend({ titulo: P('Montar o saldo para venda', 'Build the available-to-sell view'), subtitulo: areaNome(E.area),
        passos: [S('api', P('Recebe o pedido da tela', 'Receives the screen request'), 30), S('regra', P('Confere o acesso ao projeto', 'Checks access to the project'), 20),
          S('sql', P('Lê o retrato do estoque do ERP', 'Reads the ERP stock snapshot'), 60), S('sql', P('Lê a carteira em aberto', 'Reads the open order book'), 55),
          S('sql', P('Lê as entradas previstas em aberto', 'Reads the open expected receipts'), 25), S('regra', P('Monta a fila de cada produto pelo prazo de entrega', 'Builds each product queue by due date'), 40),
          S('api', P('Devolve os dados da tela', 'Returns the screen data'), 15)],
        resumo: P('A tela, o relatório do representante e o e-mail saem da mesma fila.', 'The screen, the sales rep report and the email come from the same queue.'),
        aoConcluir: atualizar ? () => { leitura = Date.now(); repintar('atualizar'); ui.toast(P('Saldo recalculado com o estoque mais recente.', 'Balance recalculated with the latest stock.'), 'info'); } : null });

      /* ---------- fila pronta de um produto ---------- */
      function abrirFila(cod, destaque) {
        const p = PRODUTOS.find(x => x.cod === cod), ents = p.entradas;
        const alvo = destaque && p.fila.find(l => l.num === destaque);
        ui.modal({ titulo: p.cod + ' · ' + t(DEP[p.dep]), icone: 'list', largura: 1120,
          conteudo: h('div', { class: 'svd dlg' },
            e('p', 'muted', t(p.desc) + ' · ' + t(areaNome(p.area))),
            e('p', null, tx('Estoque de ', 'Stock of '), h('b', { class: 'mono' }, nq(p.estoque)), tx(' un. atende os primeiros da fila, na ordem do prazo de entrega. Só quem está atrás renegocia com o cliente. A próxima entrada é a primeira entrada prevista depois do prazo do pedido: serve para renegociar a data, não é promessa.', ' pcs serves the front of the queue, in due-date order. Only those further back renegotiate with the customer. The next receipt is the first expected receipt after the order due date: it helps renegotiate the date, it is not a promise.')),
            ents.length ? e('p', 'nota', tx('Entradas previstas: ', 'Expected receipts: ') + ents.map(en => nq(en.qtd) + tx(' un. em ', ' pcs on ') + dataTx(en.data) + (en.venc ? tx(' (vencida, não conta)', ' (past due, does not count)') : '')).join('; ') + tx('. Cada uma conta só para os pedidos com prazo a partir da data dela (coluna Disponível até o prazo).', '. Each one counts only for orders due on or after its date (Available by due date column).')) : null,
            alvo ? h('p', { class: 'status', role: 'status' }, tx('Pedido ', 'Order '), h('b', null, alvo.num), ': ' + posTx(alvo) + ' · ', badgeSit(alvo)) : null,
            tab(P('Fila de pedidos do item', 'Item order queue'), [[P('Posição', 'Position')], P('Pedido · data', 'Order · date'), P('Cliente', 'Customer'), P('Representante', 'Sales rep'), P('Prazo de entrega', 'Due date'),
              [P('A faturar', 'To invoice')], [P('Acumulado na fila', 'Queue running total')], [P('Disponível até o prazo', 'Available by due date')], P('Situação', 'Status'), P('Etapa', 'Stage')],
            p.fila.map(l => { const pe = pedido(l.num); return h('tr', { class: l.num === destaque ? 'marca' : null, 'data-pedido': l.num },
              tdn(l.posicao + (L === 'en' ? '' : 'º')), td([h('b', { class: 'mono' }, l.num), e('span', 'sob', dataTx(pe.data))]), td(pe.cli[1], 'is-quebra'), td(REPS[pe.rep]),
              td([dataTx(l.prazo), l.prazo < 0 && e('span', 'venc', P('vencido', 'overdue'))]), tdn(nq(l.qtd)), tdn(nq(l.acumulado)), tdn(nq(l.disponivel)), td(badgeSit(l), 'sit'), td(t(ETAPA[pe.etapa]))); }), { max: '55vh' })),
          acoes: ctl => [btn(P('Fechar', 'Close'), () => ctl.fechar(), { g: true })] });
      }

      /* ---------- Resumo: a tela principal ---------- */
      function telaResumo(painel) {
        const prods = PRODUTOS.filter(p => noArea(p.area)), nums = NUMEROS[E.area];
        const k = ui.kpis([
          { rotulo: P('Pedidos não atendidos', 'Orders not met'), valor: nums[0], tom: 'erro', detalhe: tx('de ', 'of ') + nq(nums[1]) + tx(' em carteira · com as entradas previstas até o prazo', ' in the order book · with expected receipts up to the due date') },
          { rotulo: P('Produtos com pedido não atendido', 'Products with orders not met'), valor: nums[2], tom: 'alerta', detalhe: P('estoque e entradas previstas não cobrem todos os pedidos', 'stock and expected receipts do not cover every order') },
          { rotulo: P('Itens acompanhados', 'Items tracked'), valor: nums[3], tom: 'neutro', detalhe: P('produto e depósito com pedido ou entrada prevista', 'product and warehouse with an order or expected receipt') },
          { rotulo: P('Com entrada prevista', 'With expected receipt'), valor: nums[4], tom: 'info', detalhe: nums[6] ? nq(nums[6]) + tx(' com data vencida', ' past due') : P('nenhuma vencida', 'none past due') }]);
        k.classList.add('kpis-resumo');
        const busca = ui.busca({ placeholder: P('Localizar por código, descrição ou nº do pedido', 'Find by code, description or order number'), rotulo: P('Localizar por código, descrição ou número do pedido', 'Find by code, description or order number'),
          valor: E.q || '', aoDigitar: v => { E.q = v; pintarLista(); } });
        busca.input.setAttribute('data-f', 'busca-resumo');
        const fsit = chips([{ valor: 'sem', texto: P('Com pedido não atendido', 'With orders not met') }, { valor: 'ok', texto: P('Atende todos', 'Meets every order') }, { valor: 'todos', texto: P('Todos', 'All') }],
          E.fsit || 'sem', P('Situação', 'Status'), v => { E.fsit = v; pintarLista(); }, 'fsit');
        const status = h('p', { class: 'status', role: 'status' }), caixa = h('div');
        function pintarLista() {
          const q = norm((E.q || '').trim()), f = E.fsit || 'sem', todas = E.area === 'todas';
          const pe = /^\d{5}$/.test(q) ? pedido(q) : null, achado = pe && noArea(pe.area) ? pe : null;
          fsit.querySelectorAll('button').forEach(b => (q ? b.setAttribute('disabled', '') : b.removeAttribute('disabled')));
          const lista = achado ? prods.filter(p => achado.produtos.includes(p.cod))
            : q ? prods.filter(p => norm(p.cod + ' ' + t(p.desc)).includes(q)) : prods.filter(p => f === 'todos' || (f === 'sem' ? p.nao > 0 : p.nao === 0));
          status.replaceChildren(...filhos(achado ? [tx('Pedido ', 'Order '), h('b', null, achado.num), ' · ' + achado.cli[1] + ' · ' + t(ETAPA[achado.etapa]) + ' · ' + achado.produtos.length + tx(achado.produtos.length === 1 ? ' produto. ' : ' produtos. ', achado.produtos.length === 1 ? ' product. ' : ' products. '),
            tx('A lista mostra só os produtos deste pedido; a fila continua sendo a de toda a carteira.', 'The list shows only the products of this order; the queue is still the whole order book.')]
            : /^\d{5}$/.test(q) ? tx('Nenhum pedido nº ' + q + ' em carteira ' + (todas ? 'nas áreas' : 'nesta área') + ' (faturado e cancelado não entram). Buscando como código de produto.', 'No order no. ' + q + ' in the order book ' + (todas ? 'in the areas' : 'in this area') + ' (invoiced and canceled orders are not included). Searching as a product code.')
              : q ? tx('A busca considera todos os itens acompanhados, inclusive os que atendem.', 'The search covers every tracked item, including those that meet every order.') : ''));
          status.hidden = !status.textContent;
          const pedidosCel = p => {
            if (!p.fila.length) return '-';
            const l = achado && p.fila.find(x => x.num === achado.num);
            const b = h('button', { type: 'button', class: 'lnk', 'data-f': 'fila-' + p.cod, 'aria-label': tx('Fila de pedidos do ', 'Order queue of ') + p.cod, onclick: () => abrirFila(p.cod, achado && achado.num) },
              l ? posTx(l) : nq(p.fila.length) + tx(p.fila.length === 1 ? ' pedido' : ' pedidos', p.fila.length === 1 ? ' order' : ' orders'));
            return l ? h('div', { class: 'pos' }, b, badgeSit(l)) : b;
          };
          const sitProduto = p => (p.nao ? ui.badge(nq(p.nao) + tx(p.nao === 1 ? ' pedido não atendido' : ' pedidos não atendidos', p.nao === 1 ? ' order not met' : ' orders not met'), 'erro')
            : p.fila.length ? ui.badge(P('Atende todos', 'Meets every order'), 'ok') : ui.badge(P('Sem pedido em carteira', 'No open order'), 'neutro'));
          caixa.replaceChildren(...filhos(lista.length ? tab(P('Produtos acompanhados', 'Tracked products'), [P('Código', 'Code'), todas && P('Área', 'Area'), P('Produto', 'Product'), P('Situação', 'Status'), [P('Saldo projetado', 'Projected balance')],
            [P('Estoque', 'Stock')], [P('Demanda', 'Demand')], [P('Entrada prevista', 'Expected receipt')], P('Depósito', 'Warehouse'), P('Pedidos', 'Orders')],
          lista.map(p => h('tr', { 'data-produto': p.cod }, td(e('span', 'cod', p.cod)), todas && td(ui.badge(areaNome(p.area), 'neutro')), td(t(p.desc), 'is-quebra'), td(sitProduto(p)),
            tdn(nq(p.saldo), p.nao ? 'neg' : null), tdn(nq(p.estoque)), tdn(nq(p.demanda)), tdn(entradasCel(p.entradas)), td(t(DEP[p.dep])), td(pedidosCel(p), achado ? 'sit' : null))))
            : ui.vazio({ icone: 'circle-check', titulo: q ? P('Nenhum item acompanhado corresponde à busca.', 'No tracked item matches the search.') : f === 'sem' ? P('Nenhum item com pedido não atendido no momento.', 'No item with orders not met right now.') : P('Nenhum item.', 'No items.') }),
          e('p', 'nota', nq(lista.length) + tx(lista.length === 1 ? ' item. ' : ' itens. ', lista.length === 1 ? ' item. ' : ' items. ') + tx('A situação é pedido a pedido, na ordem do prazo de entrega: cada pedido conta com o estoque de hoje mais as entradas previstas com data até o prazo dele. Saldo projetado = estoque menos a demanda em carteira, sem as entradas.', 'The status is order by order, in due-date order: each order counts on today\'s stock plus the expected receipts dated up to its due date. Projected balance = stock minus open demand, without receipts.'))));
        }
        pintarLista();
        const porArea = E.area === 'todas' && cartao(P('Por área', 'By area'), 'building-2', tab(P('Situação por área', 'Status by area'),
          [P('Área', 'Area'), [P('Pedidos não atendidos', 'Orders not met')], [P('Em carteira', 'In the order book')], [P('Produtos com pedido não atendido', 'Products with orders not met')], [P('Entradas em aberto', 'Open receipts')], [P('Com data vencida', 'Past due')]],
          AREAS.map(([a, nome]) => { const n = NUMEROS[a]; return h('tr', null, td(h('b', null, nome)), tdn(nq(n[0]), n[0] ? 'neg' : null), tdn(nq(n[1])), tdn(nq(n[2])), tdn(nq(n[5])), tdn(nq(n[6]))); }), { max: '40vh' }), { classe: 'por-area' });
        painel.append(h('div', { class: 'tela' },
          h('div', { class: 'head' }, h('div', null, e('p', 'ph-kicker', tx('Resumo por produto · ', 'Summary by product · ') + t(areaNome(E.area))), h('h2', { class: 'ph-h1', tabindex: '-1' }, P('Resumo', 'Summary')),
            e('p', 'ph-sub', P('Produto a produto: o estoque atende os pedidos de cada produto e depósito na ordem do prazo de entrega, e cada pedido conta também com as entradas previstas com data até o prazo dele. Só os pedidos não atendidos renegociam com o cliente.', 'Product by product: stock serves the orders of each product and warehouse in due-date order, and each order also counts on the expected receipts dated up to its due date. Only orders not met renegotiate with the customer.'))),
            h('div', { class: 'ph-linha' }, btn(P('Atualizar', 'Refresh'), () => rastro(true), { ic: 'refresh-cw', foco: 'atualizar' }))),
          k, porArea, h('div', { class: 'filtros' }, busca, fsit), status,
          cartao(P('Produtos acompanhados', 'Tracked products'), 'caixa', caixa, { classe: 'lista-resumo' }),
          h('div', { class: 'aids' }, e('span', 'leg', P('Recurso da demonstração:', 'Demo aid:')),
            h('button', { type: 'button', class: 'aid', 'data-f': 'rastro', title: P('Recurso da demonstração: mostra, passo a passo, o que o servidor faz', 'Demo aid: shows, step by step, what the server does'), onclick: () => rastro(false) }, api.icone('servidor'), P('O que o servidor faz ao abrir', 'What the server does on open')))));
      }

      /* ---------- as quatro telas nas abas do kit; só o Resumo é navegável ---------- */
      const TELAS = [['resumo', P('Resumo', 'Summary'), 'layout-dashboard'], ['antecipacao', P('Antecipação', 'Early invoicing'), 'zap'],
        ['previsoes', P('Entradas previstas', 'Expected receipts'), 'clipboard-list'], ['representantes', P('Representantes', 'Sales reps'), 'users']];
      abas = ui.abas({ rotulo: P('Telas do Saldo para venda', 'Available to sell screens'), chave: 'aba',
        abas: TELAS.map(([id, rotulo, icone]) => ({ id, rotulo, icone, montar: painel => { if (id === 'resumo') { painel.append(contexto()); telaResumo(painel); } else painel.append(ui.foraDaDemo({ titulo: rotulo })); } })) });
      abas.querySelector('.ph-abas-lista').classList.add('svd-nav');
      raiz.append(abas);
    },
  });
})();
