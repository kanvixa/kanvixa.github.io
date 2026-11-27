/* Sales BI screen (id bi_vendas): dashboard list, open dashboard, exploring, targets, per-person access, export
   and a dashboard builder with a simulated AI draft. Sample data only, no network calls. */
(() => {
  'use strict';
  if (!window.Hub) return;

  const P = (pt, en) => ({ pt, en });
  const S = (tipo, titulo, ms, o) => ({ tipo, titulo, ms, ...o });
  const EU = P('Visitante (demonstração)', 'Visitor (demo)');
  const DIA = 864e5;
  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const r2 = v => Math.round(v * 100) / 100;
  const copia = o => JSON.parse(JSON.stringify(o));
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  /* traços que o conjunto do núcleo não tem (grade 24x24, só traço) */
  const IC = {
    table: '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    barsH: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M7 16h8"/><path d="M7 11h12"/><path d="M7 6h3"/>',
    combo: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M7 16v-3"/><path d="M12 16v-6"/><path d="M17 16V9"/><path d="m6 9 5-3 6 2"/>',
    card: '<rect width="20" height="14" x="2" y="5" rx="2"/><path d="M6 10h5"/><path d="M6 14h9"/>',
    columns: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="M15 3v18"/>',
    dim: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h10"/>',
    med: '<path d="M18 7V5a1 1 0 0 0-1-1H6.5a.5.5 0 0 0-.4.8l4.5 6a2 2 0 0 1 0 2.4l-4.5 6a.5.5 0 0 0 .4.8H17a1 1 0 0 0 1-1v-2"/>',
  };

  /* um bloco de estilo (#biv-css): todo seletor preso à raiz .biv, só tokens --ph-*, nenhuma regra por tema */
  const ROT = 'font:700 11px/1.4 var(--ph-font-mono);text-transform:var(--ph-rotulo-case);letter-spacing:max(.06em,var(--ph-rotulo-tracking));font-stretch:var(--ph-rotulo-stretch)';
  const CSS = [
    '.biv{min-width:0}.biv p{margin:0}.biv [hidden]{display:none!important}',
    '.biv.bv-raiz{display:flex;flex-direction:column;gap:12px;color:var(--ph-text);font-size:13.5px;line-height:1.5}',
    '.biv .bv-nota{font-size:12px;color:var(--ph-text-dim)}.biv .bv-mono{font-family:var(--ph-font-mono);font-variant-numeric:tabular-nums}.biv .bv-esp{flex:1 1 auto}',
    '.biv .bv-carga{display:inline-flex;align-items:center;flex-wrap:wrap;gap:4px 8px;font-size:12px;color:var(--ph-text-muted)}.biv .bv-carga b{font-family:var(--ph-font-mono);font-weight:600;color:var(--ph-text)}',
    '.biv .bv-ponto{width:8px;height:8px;flex:none;border-radius:50%;background:var(--ph-ok);box-shadow:0 0 0 3px var(--ph-border-soft)}',
    /* a situação dos dados nas ações das abas: em tela estreita desce para a linha de baixo e quebra, sem rolagem lateral */
    '.biv .ph-abas{flex-wrap:wrap}.biv .ph-abas-acoes{flex:0 1 auto;min-width:0}',
    '.biv .bv-barra-lista{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-bottom:12px}.biv .bv-barra-lista .ph-busca{flex:1 1 220px;max-width:420px}.biv .bv-barra-lista .ph-input{width:auto}',
    '.biv .bv-dnome{display:grid;gap:2px;min-width:0;white-space:normal}.biv .bv-dnome b{display:inline-flex;align-items:center;flex-wrap:wrap;gap:6px;font-weight:650;color:var(--ph-text)}.biv .bv-dnome small{max-width:60ch;font-size:12px;color:var(--ph-text-dim)}.biv .bv-cad{display:inline-flex;color:var(--ph-alerta)}',
    '.biv .bv-uso{display:inline-flex;align-items:center;gap:6px;font-family:var(--ph-font-mono);white-space:nowrap}.biv .bv-acoes{display:flex;justify-content:flex-end;gap:2px}',
    '.biv .bv-barra{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--ph-border);border-radius:var(--ph-raio-lg);background:var(--ph-surface)}',
    '.biv .bv-titulo{margin:0;font:700 16px/1.25 var(--ph-font-display);color:var(--ph-text);overflow-wrap:anywhere}',
    '.biv .bv-grade-w{container-type:inline-size;margin-top:12px}.biv .bv-grade{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:12px;align-items:start}.biv .bv-vis{grid-column:span var(--span,12);min-width:0}',
    '@container (max-width:760px){.biv .bv-grade .bv-vis{grid-column:1/-1}}',
    '.biv .bv-vis.ph-card{gap:10px}.biv .bv-vis .ph-card-topo{flex-wrap:wrap;gap:6px}.biv .bv-vis .ph-card-titulo{font-size:14px}.biv .bv-vis .ph-card-topo .ph-linha{flex-wrap:wrap;gap:2px}',
    '.biv .bv-piv-w{max-height:440px;overflow:auto;border:1px solid var(--ph-border);border-radius:var(--ph-raio);background:var(--ph-card)}',
    '.biv .bv-piv{width:100%;border-collapse:separate;border-spacing:0;font-size:12.5px;font-variant-numeric:tabular-nums;color:var(--ph-text-2)}',
    '.biv .bv-piv th,.biv .bv-piv td{padding:6px 10px;border-bottom:1px solid var(--ph-border-soft);text-align:left;white-space:nowrap}.biv .bv-piv .n{text-align:right;font-family:var(--ph-font-mono)}',
    '.biv .bv-piv thead th{position:sticky;top:0;z-index:2;background:var(--ph-surface);color:var(--ph-text-muted);font-weight:650;border-bottom:2px solid var(--ph-accent)}.biv .bv-piv thead tr+tr th{top:31px}',
    '.biv .bv-piv tbody tr:nth-child(even) td{background:var(--ph-card-2)}.biv .bv-piv tbody td:first-child{color:var(--ph-text)}',
    '.biv .bv-piv tfoot th,.biv .bv-piv tfoot td{position:sticky;bottom:0;z-index:1;background:var(--ph-surface);font-weight:700;color:var(--ph-text);border-top:2px solid var(--ph-border);border-bottom:0}',
    '.biv .bv-piv .ok{color:var(--ph-ok);font-weight:650}.biv .bv-piv .al{color:var(--ph-alerta);font-weight:650}.biv .bv-piv .er{color:var(--ph-erro);font-weight:650}',
    '.biv .bv-piv td.bv-cb{position:relative}.biv .bv-cbar{position:absolute;left:0;top:4px;bottom:4px;width:var(--p,0);border-radius:0 3px 3px 0;background:var(--ph-accent-soft);pointer-events:none}.biv .bv-cv{position:relative}',
    '.biv .bv-ord{display:inline-flex;align-items:center;gap:4px;padding:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer}.biv .bv-ord:hover{color:var(--ph-accent-light)}.biv .bv-ord .ph-ico{width:12px;height:12px}',
    '.biv .bv-ord:focus-visible,.biv .bv-campo:focus-visible,.biv .bv-mi:focus-visible{outline:var(--ph-foco-largura) solid var(--ph-focus);outline-offset:2px}',
    '.biv .bv-graf{margin:0}.biv .bv-svg svg{display:block;width:100%;height:auto;overflow:visible}.biv .bv-svg text{font:500 10px var(--ph-font-mono);fill:var(--ph-text-dim)}.biv .bv-svg .gd{stroke:var(--ph-border-soft);stroke-dasharray:3 3}.biv .bv-svg .ex{stroke:var(--ph-border)}',
    '.biv .bv-svg .s0{fill:var(--ph-vivo-azul)}.biv .bv-svg .s1{fill:var(--ph-vivo-verde)}.biv .bv-svg .s2{fill:var(--ph-vivo-ambar)}.biv .bv-svg .s3{fill:var(--ph-cor-violeta)}',
    '.biv .bv-svg .l0,.biv .bv-svg .l1,.biv .bv-svg .l2,.biv .bv-svg .l3{fill:none;stroke-width:2.5;stroke-linejoin:round}.biv .bv-svg .l0{stroke:var(--ph-vivo-azul)}.biv .bv-svg .l1{stroke:var(--ph-vivo-verde)}.biv .bv-svg .l2{stroke:var(--ph-vivo-ambar)}.biv .bv-svg .l3{stroke:var(--ph-cor-violeta)}',
    '.biv .bv-leg{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:6px;font-size:12px;color:var(--ph-text-muted)}.biv .bv-leg span{display:inline-flex;align-items:center;gap:6px}.biv .bv-leg i{width:10px;height:10px;border-radius:2px;background:var(--c)}.biv .bv-leg i.ln{height:3px}',
    '.biv .bv-kpis.ph-kpis{grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr))}.biv .bv-spark{display:block;width:100%;height:24px;margin-top:4px;color:var(--tom,var(--ph-accent))}.biv .bv-spark svg{display:block;width:100%;height:100%}.biv .bv-spark polyline{fill:none;stroke:currentColor;stroke-width:2;vector-effect:non-scaling-stroke}',
    '.biv .bv-meta{display:grid;gap:8px}.biv .bv-meta .v{font:700 26px/1.15 var(--ph-font-mono);color:var(--ph-text);overflow-wrap:anywhere}.biv .bv-meta .r{font-size:12.5px;color:var(--ph-text-muted)}.biv .bv-meta .r b{color:var(--ph-text)}',
    '.biv .bv-ia{display:grid;gap:10px;padding:12px 14px;border:1px solid var(--ph-border);border-left:3px solid var(--ph-cor-violeta);border-radius:var(--ph-raio-lg);background:var(--ph-card)}',
    '.biv .bv-ia-cab{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.biv .bv-ia-cab b{font-weight:700;color:var(--ph-text)}.biv .bv-ia-cab .ph-ico{color:var(--ph-cor-violeta)}',
    '.biv .bv-ia-acoes{display:flex;flex-wrap:wrap;align-items:center;gap:6px}.biv .bv-ia-acoes .r,.biv .bv-gal .r{' + ROT + ';color:var(--ph-text-dim)}',
    '.biv .bv-ia-caixa{display:grid;gap:8px;padding:10px 12px;border:1px dashed var(--ph-border);border-radius:var(--ph-raio);background:var(--ph-surface)}.biv .bv-ia-caixa ul{display:grid;gap:2px;margin:0;padding-left:18px;color:var(--ph-text-muted)}.biv .bv-ia-caixa b{color:var(--ph-text)}',
    '.biv .bv-mcab{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:12px;align-items:start;margin-top:12px}',
    '.biv .bv-pfs{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:12px}.biv .bv-pf{display:inline-flex;align-items:center;flex-wrap:wrap;gap:6px;padding:4px 6px 4px 10px;border:1px solid var(--ph-border);border-radius:var(--ph-raio);background:var(--ph-card);font-size:12.5px}',
    '.biv .bv-gal{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:12px}',
    '.biv .bv-rodape{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid var(--ph-border)}.biv .bv-sujo{margin-right:auto;font-size:12px;font-weight:650;color:var(--ph-alerta)}',
    '.biv .bv-mtd-w{container-type:inline-size;margin-top:12px}.biv .bv-mtd{display:grid;grid-template-columns:minmax(170px,210px) minmax(200px,250px) minmax(0,1fr);gap:12px;align-items:start}',
    '.biv .bv-exp{display:grid;grid-template-columns:minmax(220px,260px) minmax(0,1fr);gap:12px;align-items:start}.biv .bv-exp .bv-vis{grid-column:auto}',
    '@container (max-width:860px){.biv .bv-mtd,.biv .bv-exp{grid-template-columns:minmax(0,1fr)}}',
    '.biv .bv-campos{display:grid;align-content:start;gap:6px;min-height:0;max-height:560px;overflow:auto;padding:10px;border:1px solid var(--ph-border);border-radius:var(--ph-raio-lg);background:var(--ph-surface)}',
    '.biv .bv-grupo{margin:6px 0 0;' + ROT + ';color:var(--ph-text-dim)}',
    '.biv .bv-campo{display:flex;align-items:center;gap:6px;width:100%;padding:5px 8px;border:1px solid var(--ph-border);border-radius:var(--ph-raio);background:var(--ph-card);color:var(--ph-text);font:inherit;font-size:12.5px;text-align:left;cursor:grab}.biv .bv-campo:hover{border-color:var(--ph-accent)}.biv .bv-campo[aria-expanded="true"]{border-color:var(--ph-accent);background:var(--ph-accent-soft)}.biv .bv-campo span{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.biv .bv-campo .bv-usado{color:var(--ph-ok)}',
    '.biv .bv-destino{display:flex;flex-wrap:wrap;gap:4px;padding:6px;border:1px solid var(--ph-accent);border-radius:var(--ph-raio);background:var(--ph-card)}',
    '.biv .bv-zonas{display:grid;align-content:start;gap:8px}.biv .bv-zona{display:grid;gap:6px;min-height:56px;padding:8px;border:1px dashed var(--ph-borda-campo);border-radius:var(--ph-raio);background:var(--ph-card)}.biv .bv-zona.is-alvo{border-style:solid;border-color:var(--ph-accent);background:var(--ph-accent-soft)}.biv .bv-zona.is-off{opacity:.6}',
    '.biv .bv-zona h4{display:flex;align-items:baseline;justify-content:space-between;gap:6px;margin:0;' + ROT + ';color:var(--ph-text-muted)}.biv .bv-zona h4 small{font:400 11px/1.4 var(--ph-font);letter-spacing:0;text-transform:none;color:var(--ph-text-dim)}.biv .bv-zona .vazia{font-size:12px;color:var(--ph-text-dim)}',
    '.biv .bv-zchip{display:flex;align-items:center;gap:2px;padding:2px 2px 2px 8px;border:1px solid var(--ph-border);border-radius:var(--ph-raio);background:var(--ph-surface);font-size:12.5px;cursor:grab}.biv .bv-zchip .t{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.biv .bv-zchip .t small{color:var(--ph-text-dim)}',
    '.biv .bv-mopc{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px 16px;margin-top:12px}.biv .bv-mopc .ph-campo{min-width:160px}.biv .bv-previa{display:grid;gap:8px;min-width:0}',
    '.biv .bv-secoes{display:grid;gap:14px}.biv .bv-secao{display:grid;gap:4px}.biv .bv-secao h3{margin:0;font:650 13px/1.3 var(--ph-font);color:var(--ph-text)}.biv .bv-secao p,.biv .bv-secao li{color:var(--ph-text-muted)}.biv .bv-secao ul{display:grid;gap:2px;margin:0;padding-left:18px}',
    '.biv .bv-dl{display:grid;gap:8px;margin:0}.biv .bv-dl dt{display:flex;align-items:center;flex-wrap:wrap;gap:8px;font-weight:650;color:var(--ph-text)}.biv .bv-dl dd{margin:0;color:var(--ph-text-muted)}',
    '.biv .bv-vals{display:grid;gap:2px;max-height:300px;overflow:auto;padding:4px 0}.biv .bv-form{display:grid;gap:12px}.biv .bv-linha{display:flex;flex-wrap:wrap;align-items:flex-end;gap:8px}',
    '.biv .bv-mg-w{max-height:52vh;overflow:auto;border:1px solid var(--ph-border);border-radius:var(--ph-raio)}.biv .bv-mg{border-collapse:separate;border-spacing:0;font-size:12px}.biv .bv-mg th,.biv .bv-mg td{padding:4px 6px;border-bottom:1px solid var(--ph-border-soft);text-align:left;white-space:nowrap}',
    '.biv .bv-mg thead th{position:sticky;top:0;z-index:2;background:var(--ph-surface);color:var(--ph-text-muted)}.biv .bv-mg tbody th{position:sticky;left:0;z-index:1;background:var(--ph-card);color:var(--ph-text)}',
    '.biv .bv-mi{width:96px;padding:4px 6px;border:1px solid var(--ph-borda-campo);border-radius:var(--ph-raio);background:var(--ph-campo-bg);color:var(--ph-text);font:500 12px/1.2 var(--ph-font-mono);text-align:right}.biv .bv-mi[aria-invalid="true"]{border-color:var(--ph-erro);color:var(--ph-erro)}',
    '.biv .bv-erro{font-size:12.5px;font-weight:600;color:var(--ph-erro)}.biv .bv-erro:empty{display:none}.biv .bv-hist{display:grid;gap:6px}.biv .bv-hist .ph-lista-item{gap:2px;font-size:12.5px}',
    '@media (max-width:640px){.biv .bv-barra{padding:8px}.biv .bv-meta .v{font-size:22px}.biv .bv-barra-lista .ph-busca{max-width:none}}',
  ].join('\n');
  function injetarCss() {
    if (document.getElementById('biv-css')) return;
    const st = document.createElement('style');
    st.setAttribute('id', 'biv-css');
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------- catálogo do cubo de vendas (fictício) ---------- */
  const DIM = {
    mes: P('Mês', 'Month'), ano: P('Ano', 'Year'), cliente: P('Cliente', 'Customer'), vendedor: P('Vendedor', 'Sales rep'),
    linha: P('Linha de produto', 'Product line'), produto: P('Produto', 'Product'), uf: P('UF', 'State'), segmento: P('Segmento do cliente', 'Customer segment'),
  };
  const SOMA = P('Soma', 'Sum'), RAZAO = P('Razão entre totais', 'Ratio of totals'), DISTINTA = P('Contagem distinta', 'Distinct count');
  const MED = {
    fat: { r: P('Faturamento', 'Revenue'), u: 'moeda', tipo: SOMA, tx: P('Soma do valor faturado dos itens de nota fiscal do recorte. Devoluções entram com valor negativo.', 'Sum of the invoiced amount of the invoice items in the slice. Returns count as negative amounts.') },
    qtd: { r: P('Quantidade', 'Quantity'), u: 'num', tipo: SOMA, tx: P('Soma da quantidade dos itens de nota do recorte, na unidade de cada produto; devoluções entram negativas.', 'Sum of the quantity of the invoice items in the slice, in each product unit; returns count as negative.') },
    custo: { r: P('Custo', 'Cost'), u: 'moeda', tipo: SOMA, tx: P('Soma do custo dos itens de nota do recorte, pelo valor total de cada item.', 'Sum of the cost of the invoice items in the slice, by the total amount of each item.') },
    mc: { r: P('% MC', '% CM'), u: 'pct', tipo: RAZAO, tx: P('Margem de contribuição: faturamento menos custo, dividido pelo faturamento. É calculada sobre os totais de cada linha e de cada total, nunca pela média das linhas.', 'Contribution margin: revenue minus cost, divided by revenue. It is calculated on the totals of each row and of each total, never as the average of the rows.') },
    pz: { r: P('Prazo médio', 'Average term'), u: 'dias', tipo: P('Média ponderada', 'Weighted average'), tx: P('Soma do faturamento vezes o prazo de pagamento de cada item, dividida pelo faturamento do recorte: o prazo de uma venda grande pesa mais.', 'Sum of revenue times the payment term of each item, divided by the revenue of the slice: the term of a large sale weighs more.') },
    clientes: { r: P('Clientes com compra', 'Buying customers'), u: 'num', tipo: DISTINTA, tx: P('Quantidade de clientes diferentes com nota no recorte. O total é recontado, e não somado das linhas.', 'Number of different customers with an invoice in the slice. The total is recounted, not summed from the rows.') },
    notas: { r: P('Notas', 'Invoices'), u: 'num', tipo: DISTINTA, tx: P('Quantidade de notas fiscais diferentes no recorte. O total é recontado.', 'Number of different invoices in the slice. The total is recounted.') },
    meta: { r: P('Meta de faturamento', 'Revenue target'), u: 'moeda', tipo: P('Soma das metas', 'Sum of targets'), tx: P('Soma das metas mensais de faturamento dos vendedores no período. A meta da equipe é a soma das pessoas, e a medida só existe em recortes por mês, ano e vendedor.', 'Sum of the monthly revenue targets of the sales reps in the period. The team target is the sum of the people, and the measure only exists in slices by month, year and sales rep.') },
    ating: { r: P('% da meta', '% of target'), u: 'pct', tipo: RAZAO, tx: P('Faturamento dividido pela meta de faturamento, em percentual, sobre os totais de cada linha.', 'Revenue divided by the revenue target, as a percentage, on the totals of each row.') },
  };
  const ZONAS = { filtros: P('Filtros', 'Filters'), colunas: P('Colunas', 'Columns'), linhas: P('Linhas', 'Rows'), valores: P('Valores', 'Values') };
  const TIPOS = {
    tabela: { r: P('Tabela dinâmica', 'Pivot table'), ic: 'table', z: { linhas: [0, 3], colunas: [0, 1], valores: [1, 6] }, larg: 12 },
    colunas: { r: P('Colunas', 'Columns'), ic: 'chart-column', z: { linhas: [1, 1], colunas: [0, 1], valores: [1, 2] }, larg: 6, graf: true },
    combo: { r: P('Colunas e linha', 'Columns and line'), ic: 'combo', z: { linhas: [1, 1], colunas: [0, 0], valores: [2, 2] }, larg: 12, graf: true },
    linha: { r: P('Linha', 'Line'), ic: 'chart-line', z: { linhas: [1, 1], colunas: [0, 1], valores: [1, 2] }, larg: 6, graf: true },
    barras: { r: P('Barras horizontais', 'Horizontal bars'), ic: 'barsH', z: { linhas: [1, 1], colunas: [0, 0], valores: [1, 1] }, larg: 6 },
    cartao: { r: P('Cartão de indicador', 'KPI card'), ic: 'card', z: { linhas: [0, 0], colunas: [0, 0], valores: [1, 4] }, larg: 12 },
    meta: { r: P('Cartão de meta', 'Target card'), ic: 'target', z: { linhas: [0, 0], colunas: [0, 0], valores: [2, 2] }, larg: 4 },
  };
  const PADRAO = { tabela: { linhas: ['linha'], valores: ['fat'] }, colunas: { linhas: ['mes'], valores: ['fat'] }, combo: { linhas: ['mes'], valores: ['fat', 'mc'], eixo2: true },
    linha: { linhas: ['mes'], valores: ['fat'] }, barras: { linhas: ['cliente'], valores: ['fat'], ordem: 'valor_desc', topN: 10 }, cartao: { valores: ['fat', 'mc'] }, meta: { valores: ['fat', 'meta'] } };
  const PERIODOS = [['ano_atual', P('Ano atual', 'Current year')], ['ultimos_12', P('Últimos 12 meses', 'Last 12 months')], ['mes_atual', P('Mês atual', 'Current month')],
    ['ano_anterior', P('Ano anterior', 'Previous year')], ['dois_anos', P('Ano atual e anterior', 'Current and previous year')]];
  const META_DIMS = ['mes', 'ano', 'abs', 'vendedor'], NUMDIM = ['mes', 'ano', 'abs'];

  const SEG = { agro: P('Agronegócio', 'Agribusiness'), varejo: P('Varejo', 'Retail'), distrib: P('Distribuição', 'Distribution'), transp: P('Transporte', 'Transportation'),
    constr: P('Construção', 'Construction'), servicos: P('Serviços', 'Services'), industria: P('Indústria', 'Industry') };
  const LINHAS = { eq: [P('Equipamentos', 'Equipment'), 0.66], pc: [P('Peças de reposição', 'Spare parts'), 0.54], ac: [P('Acessórios', 'Accessories'), 0.6], fe: [P('Ferramentas', 'Tools'), 0.7] };
  const VENDEDORES = [['v1', 'Renato Alves'], ['v2', 'Lucas Andrade'], ['v3', 'Juliana Rocha'], ['v4', 'Marcos Vidal']].map(([id, nome]) => ({ id, nome }));
  const PRODUTOS = [
    ['eq', P('Bomba hidráulica BH-20', 'Hydraulic pump BH-20'), 9800, [1, 3]], ['eq', P('Compressor CP-50', 'Compressor CP-50'), 14500, [1, 2]],
    ['pc', P('Kit de vedação KV-08', 'Seal kit KV-08'), 320, [8, 40]], ['pc', P('Rolamento RL-30', 'Bearing RL-30'), 145, [10, 60]],
    ['ac', P('Engate rápido ER-12', 'Quick coupler ER-12'), 210, [5, 30]], ['ac', P('Mangueira MG-25', 'Hose MG-25'), 95, [10, 50]],
    ['fe', P('Chave de impacto CI-10', 'Impact wrench CI-10'), 1850, [1, 6]], ['fe', P('Torquímetro TQ-40', 'Torque wrench TQ-40'), 960, [1, 5]],
  ].map(([linha, nome, preco, q], i) => ({ id: 'm' + (i + 1), linha, nome, preco, q }));
  /* [nome, UF, segmento, vendedor da carteira, prazo em dias, chance de compra no mês, custo a mais por desconto] */
  const CLIENTES = [
    ['Agropecuária Modelo Ltda', 'GO', 'agro', 'v1', 56, 0.9, 0], ['Comercial Exemplo S.A.', 'SP', 'varejo', 'v2', 28, 0.95, 0],
    ['Distribuidora Amostra Ltda', 'MG', 'distrib', 'v2', 42, 0.85, 0.02], ['Transportes Fictícios S.A.', 'PR', 'transp', 'v3', 35, 0.8, 0],
    ['Construtora Demo Ltda', 'SP', 'constr', 'v1', 63, 0.7, 0.04], ['Cooperativa Modelo do Oeste', 'PR', 'agro', 'v3', 90, 0.75, 0],
    ['Mecânica Exemplo ME', 'RS', 'servicos', 'v4', 28, 0.9, 0.01], ['Indústria Amostra S.A.', 'SC', 'industria', 'v4', 56, 0.8, 0],
    ['Usinagem Modelo Ltda', 'MG', 'industria', 'v2', 42, 0.7, 0.03], ['Logística Demo S.A.', 'BA', 'transp', 'v1', 35, 0.65, 0.16],
    ['Varejo Exemplo Ltda', 'RS', 'varejo', 'v4', 28, 0.85, 0.02], ['Fazenda Modelo Ltda', 'MT', 'agro', 'v3', 90, 0.6, 0],
  ].map(([nome, uf, seg, vend, pz, freq, extra], i) => ({ id: 'c' + (i + 1), nome, uf, seg, vend, pz, freq, extra }));
  const CLI = {}, PROD = {}, VEND = {};
  CLIENTES.forEach(c => { CLI[c.id] = c; }); PRODUTOS.forEach(p => { PROD[p.id] = p; }); VENDEDORES.forEach(v => { VEND[v.id] = v; });
  const PERSONAS = {
    super: { id: 'u1', nome: 'Carla Menezes', papel: P('Super admin', 'Super admin'), monta: true, super: true },
  };
  const MEMBROS = [['u3', 'Sofia Martins', P('Comercial', 'Sales')], ['u4', 'Bruno Teixeira', P('Diretoria', 'Board')], ['u5', 'Patrícia Gomes', P('Financeiro', 'Finance')],
    ['u6', 'Felipe Moura', P('Logística', 'Logistics')]].map(([id, nome, setor]) => ({ id, nome, setor }));

  const AB = d => d.getFullYear() * 12 + d.getMonth();
  const chaveDim = (f, d) => (d === 'mes' ? f.ab % 12 : d === 'ano' ? Math.floor(f.ab / 12) : d === 'abs' ? f.ab : d === 'cliente' ? f.cli : d === 'vendedor' ? CLI[f.cli].vend
    : d === 'linha' ? PROD[f.prod].linha : d === 'produto' ? f.prod : d === 'uf' ? CLI[f.cli].uf : CLI[f.cli].seg);
  const V = (id, tipo, titulo, o) => ({ id, tipo, titulo, largura: TIPOS[tipo].larg, linhas: [], colunas: [], valores: [], filtros: [], ordem: 'rotulo', topN: 0, ...o });

  /* agenda fictícia da atualização automática: de hora em hora das 7h às 19h em dia útil e a revisão completa toda noite, às 23h30 */
  function agenda(agora) {
    const Q = 15 * 6e4;
    const noite = ms => { const d = new Date(ms); return d.getHours() === 23 && d.getMinutes() === 30; };
    const slot = ms => { const d = new Date(ms), hh = d.getHours(); return noite(ms) || (d.getMinutes() === 0 && hh >= 7 && hh <= 19 && d.getDay() > 0 && d.getDay() < 6); };
    const t0 = Math.floor(agora.getTime() / Q) * Q;
    const achar = (fn, de, passo) => { let x = de; for (let i = 0; i < 1200 && !fn(x); i++) x += passo; return x; };
    return { ult: achar(slot, t0, -Q), prox: achar(slot, t0 + Q, Q), ultN: achar(noite, t0, -Q), proxN: achar(noite, t0 + Q, Q), noite };
  }

  /* números pseudoaleatórios com semente fixa: os mesmos dados a cada visita */
  function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  let db = null;   // estado no escopo do módulo: sobrevive à remontagem e à troca de idioma
  let arrasto = null;   // campo sendo arrastado: { campo, de }
  function semear() {
    const rnd = rng(20261126);
    const hoje = new Date(), A = hoje.getFullYear(), hAb = AB(hoje), agora = Date.now();
    const frac = hoje.getDate() / new Date(A, hoje.getMonth() + 1, 0).getDate();
    const saz = ab => 1 + 0.15 * Math.sin((ab % 12 - 2) / 12 * 2 * Math.PI);
    const fatos = [];
    let nota = 4100;
    for (let ab = (A - 1) * 12; ab <= hAb; ab++) {
      for (const c of CLIENTES) {
        if (rnd() > c.freq || (ab === hAb && rnd() > frac)) continue;
        nota++;
        const n = 1 + Math.floor(rnd() * 3);
        for (let k = 0; k < n; k++) {
          const pr = PRODUTOS[Math.floor(rnd() * PRODUTOS.length)];
          const qtd = pr.q[0] + Math.floor(rnd() * (pr.q[1] - pr.q[0] + 1));
          const fat = r2(qtd * pr.preco * (0.9 + rnd() * 0.2) * saz(ab) * (ab >= A * 12 ? 1.08 : 1));
          fatos.push({ ab, cli: c.id, prod: pr.id, qtd, fat, custo: r2(fat * (LINHAS[pr.linha][1] + c.extra + (rnd() - 0.5) * 0.08)), pz: c.pz, nota });
        }
      }
    }
    [7, 41, 95].forEach(i => { const f = fatos[i]; if (f && f.ab < hAb) fatos.push({ ...f, ab: f.ab + 1, qtd: -f.qtd, fat: -f.fat, custo: -f.custo, nota: ++nota, dev: true }); });   // devoluções
    const metas = {};
    for (const v of VENDEDORES) {
      const media = fatos.filter(f => CLI[f.cli].vend === v.id && f.ab < A * 12).reduce((s, f) => s + f.fat, 0) / 12;
      metas[v.id] = {};
      for (let ab = (A - 1) * 12; ab <= A * 12 + 11; ab++) metas[v.id][ab] = Math.round(media * saz(ab) * (ab >= A * 12 ? 1.12 : 0.98) / 1000) * 1000;
    }
    const dash = [
      { id: 'd1', nome: P('Visão geral de vendas', 'Sales overview'), descricao: P('Faturamento, margem e clientes do ano, com a meta do período, a evolução mensal e os maiores clientes.', 'Revenue, margin and customers for the year, with the period target, the monthly trend and the largest customers.'),
        periodo: 'ano_atual', periodoLib: true, filtros: [{ campo: 'vendedor', valores: [], lib: true, modo: 'incluir' }, { campo: 'uf', valores: [], lib: true, modo: 'incluir' }],
        acesso: 'todos', pessoas: {}, aberturas: 148, pessoas90: 9, ultima: agora - DIA, atualizadoEm: agora - 6 * DIA, atualizadoPor: 'Eduarda Lins', versao: 4,
        visuais: [
          V('v1', 'meta', P('Faturamento x meta do período', 'Revenue vs period target'), { valores: ['fat', 'meta'] }),
          V('v2', 'cartao', P('Indicadores do período', 'Period indicators'), { valores: ['mc', 'clientes', 'pz'], largura: 8 }),
          V('v3', 'combo', P('Faturamento por mês, com a % MC no segundo eixo', 'Revenue by month, with % CM on the second axis'), { linhas: ['mes'], valores: ['fat', 'mc'], eixo2: true, largura: 8 }),
          V('v4', 'barras', P('10 maiores clientes', 'Top 10 customers'), { linhas: ['cliente'], valores: ['fat'], ordem: 'valor_desc', topN: 10, largura: 4 }),
          V('v5', 'tabela', P('Faturamento por linha de produto', 'Revenue by product line'), { linhas: ['linha'], valores: ['fat', 'qtd', 'mc'], ordem: 'valor_desc', pct: true, explora: true }),
        ] },
      { id: 'd2', nome: P('Meta x realizado por vendedor', 'Target vs actual by sales rep'), descricao: P('Realizado do ano contra a meta de cada vendedor, com o acompanhamento mês a mês.', 'Year actuals against each sales rep target, with the month by month follow-up.'),
        periodo: 'ano_atual', periodoLib: true, filtros: [{ campo: 'vendedor', valores: [], lib: true, modo: 'incluir' }],
        acesso: 'restrito', pessoas: { u3: { ver: true, metas: true }, u4: { ver: true, metas: false } }, aberturas: 63, pessoas90: 4, ultima: agora - 2 * DIA, atualizadoEm: agora - 12 * DIA, atualizadoPor: 'Carla Menezes', versao: 2,
        visuais: [
          V('v1', 'meta', P('Faturamento x meta do ano', 'Revenue vs year target'), { valores: ['fat', 'meta'] }),
          V('v2', 'tabela', P('Meta x realizado por vendedor', 'Target vs actual by sales rep'), { linhas: ['vendedor'], valores: ['fat', 'meta', 'ating'], ordem: 'valor_desc', largura: 8 }),
          V('v3', 'combo', P('Faturamento por mês, com a meta em linha', 'Revenue by month, with the target as a line'), { linhas: ['mes'], valores: ['fat', 'meta'], eixo2: false }),
        ] },
      { id: 'd3', nome: P('Mix de produtos', 'Product mix'), descricao: P('Quantidade, faturamento e margem por linha e produto nos últimos 12 meses.', 'Quantity, revenue and margin by line and product over the last 12 months.'),
        periodo: 'ultimos_12', periodoLib: true, filtros: [{ campo: 'linha', valores: [], lib: true, modo: 'incluir' }],
        acesso: 'todos', pessoas: {}, aberturas: 37, pessoas90: 5, ultima: agora - 5 * DIA, atualizadoEm: agora - 20 * DIA, atualizadoPor: 'Eduarda Lins', versao: 3,
        visuais: [
          V('v1', 'tabela', P('Linha e produto', 'Line and product'), { linhas: ['linha', 'produto'], valores: ['qtd', 'fat', 'custo', 'mc'], ordem: 'valor_desc', explora: true }),
          V('v2', 'barras', P('8 produtos com maior quantidade', 'Top 8 products by quantity'), { linhas: ['produto'], valores: ['qtd'], ordem: 'valor_desc', topN: 8 }),
          V('v3', 'colunas', P('Quantidade por mês', 'Quantity by month'), { linhas: ['mes'], valores: ['qtd'] }),
        ] },
      { id: 'd4', nome: P('Comparativo anual por UF', 'Year comparison by state'), descricao: P('Faturamento do ano atual e do anterior, mês a mês e por UF.', 'Revenue for the current and the previous year, month by month and by state.'),
        periodo: 'dois_anos', periodoLib: false, filtros: [], acesso: 'restrito', pessoas: {}, aberturas: 0, pessoas90: 0, ultima: agora - 130 * DIA, atualizadoEm: agora - 140 * DIA, atualizadoPor: 'Carla Menezes', versao: 1,
        visuais: [
          V('v1', 'colunas', P('Faturamento por mês, ano a ano', 'Revenue by month, year over year'), { linhas: ['mes'], colunas: ['ano'], valores: ['fat'], largura: 12 }),
          V('v2', 'tabela', P('Faturamento por UF e ano', 'Revenue by state and year'), { linhas: ['uf'], colunas: ['ano'], valores: ['fat'], ordem: 'valor_desc' }),
        ] },
    ];
    const abMar = A * 12 + 2;
    return {
      fatos, metas, hAb, dash, seq: 4, relogio: 0, metasEm: agora - 9 * DIA,
      metasHist: [{ dt: agora - 9 * DIA, quem: 'Eduarda Lins', vend: 'v2', ab: abMar, de: metas.v2[abMar] - 7000, para: metas.v2[abMar], motivo: P('Campanha de fim de safra', 'End-of-harvest campaign') }],
      saber: [
        { termo: P('Faturamento', 'Revenue'), def: P('Valor faturado das notas fiscais de saída; devoluções entram negativas.', 'Invoiced amount of outbound invoices; returns count as negative.') },
        { termo: P('Margem (% MC)', 'Margin (% CM)'), def: P('Faturamento menos custo, dividido pelo faturamento.', 'Revenue minus cost, divided by revenue.') },
        { termo: P('Carteira', 'Portfolio'), def: P('O vendedor de cada venda é o da carteira atual do cliente.', 'The sales rep of each sale is the current portfolio owner of the customer.') },
        { termo: P('Grandes contas', 'Key accounts'), def: P('Clientes do segmento Indústria.', 'Customers in the Industry segment.'), quem: 'Eduarda Lins', dt: agora - 6 * DIA },
      ],
      exportacoes: [
        { dt: agora - 2 * DIA, quem: 'Eduarda Lins', dash: dash[0].nome, visual: dash[0].visuais[4].titulo, formato: 'CSV', filtros: [{ campo: 'uf', valores: ['SP'], modo: 'incluir' }] },
        { dt: agora - 5 * DIA, quem: 'Carla Menezes', dash: dash[2].nome, visual: dash[2].visuais[0].titulo, formato: 'XML', filtros: [] },
      ],
    };
  }

  /* valor digitado no formato do idioma da tela: pt "1.234,56", en "1,234.56"; vazio = 0; inválido = null */
  function parseValor(s, lang) {
    let tx = String(s == null ? '' : s).trim().replace(/^R\$/, '').replace(/\s+/g, '');
    const neg = tx.startsWith('-');
    if (neg) tx = tx.slice(1);
    if (!tx) return neg ? null : 0;
    const [mil, dec] = lang === 'en' ? [',', '.'] : ['.', ','];
    if (!new RegExp('^(\\d{1,3}(\\' + mil + '\\d{3})+|\\d+)(\\' + dec + '\\d{1,2})?$').test(tx)) return null;
    const v = Number(tx.split(mil).join('').replace(dec, '.'));
    return neg ? -v : v;
  }

  /* modelos que a IA simulada devolve: o que um pedido pronto (ou um pedido escrito reconhecido) vira no rascunho */
  const PF = campo => ({ campo, valores: [], lib: true, modo: 'incluir' });
  const MODELOS = {
    visao: () => ({ nome: P('Visão geral do ano', 'Year overview'), descricao: P('Montado pela IA: indicadores do ano, faturamento por mês com a % MC no segundo eixo, os 10 maiores clientes e o faturamento por linha de produto.', 'Built by the AI: year indicators, revenue by month with % CM on the second axis, the top 10 customers and revenue by product line.'),
      periodo: 'ano_atual', filtros: [PF('vendedor'), PF('uf')], visuais: [
        V('v1', 'cartao', P('Indicadores do ano', 'Year indicators'), { valores: ['fat', 'mc', 'clientes'] }),
        V('v2', 'combo', P('Faturamento por mês, com a % MC', 'Revenue by month, with % CM'), { linhas: ['mes'], valores: ['fat', 'mc'], eixo2: true, largura: 8 }),
        V('v3', 'barras', P('10 maiores clientes', 'Top 10 customers'), { linhas: ['cliente'], valores: ['fat'], ordem: 'valor_desc', topN: 10, largura: 4 }),
        V('v4', 'tabela', P('Faturamento por linha de produto', 'Revenue by product line'), { linhas: ['linha'], valores: ['fat', 'qtd', 'mc'], ordem: 'valor_desc', pct: true, explora: true })] }),
    ranking: () => ({ nome: P('Ranking de clientes', 'Customer ranking'), descricao: P('Montado pela IA: os 10 maiores clientes do ano e a tabela por cliente com faturamento, margem, notas e prazo médio.', 'Built by the AI: the top 10 customers of the year and the table by customer with revenue, margin, invoices and average term.'),
      periodo: 'ano_atual', filtros: [PF('uf')], visuais: [
        V('v1', 'barras', P('10 maiores clientes', 'Top 10 customers'), { linhas: ['cliente'], valores: ['fat'], ordem: 'valor_desc', topN: 10 }),
        V('v2', 'tabela', P('Clientes do ano', 'Customers of the year'), { linhas: ['cliente'], valores: ['fat', 'mc', 'notas', 'pz'], ordem: 'valor_desc', largura: 6, explora: true })] }),
    vendedores: () => ({ nome: P('Meta x realizado dos vendedores', 'Sales reps target vs actual'), descricao: P('Montado pela IA: cartão de meta, tabela por vendedor com meta e percentual atingido e o faturamento por mês com a meta em linha.', 'Built by the AI: target card, table by sales rep with target and percentage achieved and revenue by month with the target as a line.'),
      periodo: 'ano_atual', filtros: [PF('vendedor')], visuais: [
        V('v1', 'meta', P('Faturamento x meta do ano', 'Revenue vs year target'), { valores: ['fat', 'meta'] }),
        V('v2', 'tabela', P('Meta x realizado por vendedor', 'Target vs actual by sales rep'), { linhas: ['vendedor'], valores: ['fat', 'meta', 'ating'], ordem: 'valor_desc', largura: 8 }),
        V('v3', 'combo', P('Faturamento por mês, com a meta', 'Revenue by month, with the target'), { linhas: ['mes'], valores: ['fat', 'meta'], eixo2: false })] }),
    mix: () => ({ nome: P('Mix de produtos', 'Product mix'), descricao: P('Montado pela IA: tabela por linha e produto, os produtos com maior quantidade e a quantidade por mês nos últimos 12 meses.', 'Built by the AI: table by line and product, the products with the largest quantity and the quantity by month over the last 12 months.'),
      periodo: 'ultimos_12', filtros: [PF('linha')], visuais: [
        V('v1', 'tabela', P('Linha e produto', 'Line and product'), { linhas: ['linha', 'produto'], valores: ['qtd', 'fat', 'custo', 'mc'], ordem: 'valor_desc', explora: true }),
        V('v2', 'barras', P('8 produtos com maior quantidade', 'Top 8 products by quantity'), { linhas: ['produto'], valores: ['qtd'], ordem: 'valor_desc', topN: 8 }),
        V('v3', 'colunas', P('Quantidade por mês', 'Quantity by month'), { linhas: ['mes'], valores: ['qtd'] })] }),
    sul: () => ({ nome: P('Vendas da região Sul', 'South region sales'), descricao: P('Montado pela IA: faturamento por mês e os maiores clientes da região Sul no ano atual.', 'Built by the AI: revenue by month and the largest customers of the South region in the current year.'),
      periodo: 'ano_atual', filtros: [], visuais: [
        V('v1', 'colunas', P('Faturamento por mês', 'Revenue by month'), { linhas: ['mes'], valores: ['fat'] }),
        V('v2', 'barras', P('Maiores clientes', 'Largest customers'), { linhas: ['cliente'], valores: ['fat'], ordem: 'valor_desc', topN: 10 })] }),
  };
  const PRONTOS = [
    { id: 'visao', r: P('Visão geral do ano', 'Year overview'), tx: P('Monte uma visão geral das vendas do ano atual: cartões com faturamento, % MC e clientes com compra; o faturamento por mês em colunas com a % MC em linha no segundo eixo; o ranking dos 10 maiores clientes; e uma tabela por linha de produto. Inclua filtros da página por vendedor e por UF, liberados para o leitor.', 'Build an overview of sales for the current year: cards with revenue, % CM and buying customers; revenue by month as columns with % CM as a line on the second axis; the ranking of the top 10 customers; and a table by product line. Include page filters by sales rep and by state, open to the reader.') },
    { id: 'ranking', r: P('Ranking de clientes', 'Customer ranking'), tx: P('Monte um ranking dos 10 maiores clientes do ano atual em barras horizontais e, ao lado, uma tabela por cliente com faturamento, % MC, notas e prazo médio, ordenada pelo faturamento. Inclua um filtro da página por UF, liberado para o leitor.', 'Build a ranking of the top 10 customers of the current year in horizontal bars and, beside it, a table by customer with revenue, % CM, invoices and average term, sorted by revenue. Include a page filter by state, open to the reader.') },
    { id: 'vendedores', r: P('Meta x realizado dos vendedores', 'Sales reps target vs actual'), tx: P('Mostre a meta e o realizado do ano atual: um cartão de meta; uma tabela por vendedor com faturamento, meta de faturamento e % da meta; e o faturamento por mês em colunas com a meta em linha. Inclua um filtro da página por vendedor, liberado para o leitor.', 'Show the target and the actuals for the current year: a target card; a table by sales rep with revenue, revenue target and % of target; and revenue by month as columns with the target as a line. Include a page filter by sales rep, open to the reader.') },
    { id: 'mix', r: P('Mix de produtos', 'Product mix'), tx: P('Mostre o mix de produtos dos últimos 12 meses: uma tabela por linha e produto com quantidade, faturamento, custo e % MC; os 8 produtos com maior quantidade em barras horizontais; e a quantidade por mês em colunas. Inclua um filtro da página por linha de produto, liberado para o leitor.', 'Show the product mix for the last 12 months: a table by line and product with quantity, revenue, cost and % CM; the 8 products with the largest quantity in horizontal bars; and quantity by month as columns. Include a page filter by product line, open to the reader.') },
    { id: 'sul', r: P('Vendas da região Sul', 'South region sales'), tx: P('Mostre as vendas da região Sul no ano atual: o faturamento por mês em colunas e os maiores clientes em barras horizontais.', 'Show the sales of the South region in the current year: revenue by month as columns and the largest customers in horizontal bars.') },
  ];
  const AJUSTES = [
    { id: 'aj-ranking', r: P('Acrescente o ranking dos 10 maiores clientes em barras horizontais.', 'Add the ranking of the top 10 customers in horizontal bars.') },
    { id: 'aj-12', r: P('Mude o período para os últimos 12 meses.', 'Change the period to the last 12 months.') },
    { id: 'aj-uf', r: P('Acrescente um filtro da página por UF, liberado para o leitor.', 'Add a page filter by state, open to the reader.') },
  ];
  const DADO_PESSOAL = /\d{3}\.?\d{3}\.?\d{3}-\d{2}|\d{2}\.?\d{3}\.?\d{3}\/\d{4}-?\d{2}|[\w.+-]+@[\w-]+\.[\w.]+|\(?\d{2}\)?\s?9?\d{4}-\d{4}/;

  const MANUAL = {
    pt: {
      destaque: 'O BI de Vendas é o motor de análise de vendas do hub, construído sobre os dados do ERP. Cada departamento monta os próprios dashboards arrastando campos para linhas, colunas, valores e filtros, ou escreve o pedido e a IA monta um rascunho, que só é gravado depois da conferência. Quem lê explora sem alterar o original, as metas são ajustadas dentro do próprio dashboard e cada número traz a explicação de como é calculado.',
      oque: 'O desafio. Responder perguntas simples de vendas sem baixar planilha: quem são os maiores clientes, como está a margem por linha, quanto falta para a meta do mês.\n\nO que o sistema faz. Vendas, pedidos e cadastros são copiados do ERP para o hub por uma agenda automática, sem botão de atualizar, e a tela mostra quando cada dado foi atualizado e quando será a próxima atualização. Quem monta dashboards escolhe os visuais (tabela dinâmica, colunas, barras, linha, colunas e linha com segundo eixo, cartão de indicador e cartão de meta, entre outros), arrasta os campos para Linhas, Colunas, Valores e Filtros e define o período e os filtros da página que o leitor pode trocar. A montagem pela IA recebe o pedido escrito e o catálogo de campos, nunca os dados de venda, e devolve um rascunho; quando o pedido é ambíguo, faz uma pergunta curta com opções e guarda a escolha como definição do departamento. O leitor troca o período e os filtros liberados, explora os campos de uma tabela, ordena pelo título da coluna e volta ao padrão, sem alterar o dashboard. As metas ficam no hub e são ajustadas no próprio dashboard, com histórico de quem mudou, quando e por quê. Cada visual explica como é calculado (soma, razão entre totais, média ponderada ou contagem distinta), com o período, os filtros e a origem dos dados. O acesso é liberado por dashboard e por pessoa, e toda exportação em CSV ou planilha fica registrada na auditoria.\n\n' + 'Nesta demonstração, a aba Dashboards funciona com dados fictícios: a lista, o dashboard aberto, a exploração, as metas, o acesso, a exportação e a montagem, inclusive pela IA simulada. Configuração e Ajuda ficam fora da demonstração.',
      finalidade: 'Dar a cada departamento os números de vendas no próprio hub, explicados e conferíveis, sem depender de quem domina a ferramenta de BI e sem planilha paralela.',
      alcance: [
        'Dashboards montados pelo próprio departamento, arrastando campos para linhas, colunas, valores e filtros',
        'Tabela dinâmica com totais, faixas de cor da margem e % sobre o total, gráficos de colunas, barras e linha, segundo eixo e cartões com meta',
        'Montagem pela IA a partir de um pedido escrito ou de um pedido pronto, com rascunho gravado só na conferência e pergunta curta quando o pedido é ambíguo',
        'Leitor que troca período e filtros liberados, explora campos e ordena sem alterar o original, com volta ao padrão',
        'Metas ajustadas dentro do dashboard, por vendedor e mês, com histórico e motivo',
        'Explicação de cada visual: o que mostra, como cada medida é calculada, período, filtros e origem dos dados',
        'Acesso por dashboard e por pessoa e exportação em CSV ou planilha registrada na auditoria',
        'Atualização automática por agenda, sem botão, com a data de cada dado na tela',
      ],
      tecnologias: ['JavaScript', 'HTML', 'CSS', 'SVG'],
    },
    en: {
      destaque: 'Sales BI is the hub\'s sales analytics engine, built on top of the ERP data. Each department builds its own dashboards by dragging fields to rows, columns, values and filters, or writes the request and the AI builds a draft, which is saved only after it is checked. Readers explore without changing the original, targets are adjusted inside the dashboard itself and every number comes with an explanation of how it is calculated.',
      oque: 'The challenge. Answering simple sales questions without downloading spreadsheets: who the largest customers are, how the margin looks by line, how far the month is from the target.\n\nWhat the system does. Sales, orders and master data are copied from the ERP into the hub by an automatic schedule, with no refresh button, and the screen shows when each data set was refreshed and when the next refresh will run. Dashboard builders choose the visuals (pivot table, columns, bars, line, columns and line with a second axis, KPI card and target card, among others), drag the fields to Rows, Columns, Values and Filters and set the period and the page filters the reader can change. AI-assisted building receives the written request and the field catalog, never the sales data, and returns a draft; when the request is ambiguous, it asks a short question with options and keeps the choice as a department definition. Readers change the open period and filters, explore the fields of a table, sort by the column header and go back to default, without changing the dashboard. Targets live in the hub and are adjusted inside the dashboard, with a history of who changed what, when and why. Every visual explains how it is calculated (sum, ratio of totals, weighted average or distinct count), with the period, the filters and the data source. Access is granted per dashboard and per person, and every CSV or spreadsheet export is logged in the audit trail.\n\n' + 'In this demo, the Dashboards tab works on fictitious data: the list, the open dashboard, exploring, targets, access, export and building, including with the simulated AI. Settings and Help are outside the demo.',
      finalidade: 'Give every department its sales numbers inside the hub, explained and verifiable, without depending on whoever masters the BI tool and without side spreadsheets.',
      alcance: [
        'Dashboards built by the department itself, dragging fields to rows, columns, values and filters',
        'Pivot table with totals, margin color bands and % of total, column, bar and line charts, a second axis and target cards',
        'AI-assisted building from a written or a ready request, with a draft saved only after it is checked and a short question when the request is ambiguous',
        'A reader that changes the open period and filters, explores fields and sorts without changing the original, with a way back to default',
        'Targets adjusted inside the dashboard, by sales rep and month, with history and reason',
        'An explanation for every visual: what it shows, how each measure is calculated, period, filters and data source',
        'Access per dashboard and per person and CSV or spreadsheet export logged in the audit trail',
        'Automatic refresh by schedule, with no button, and the date of each data set on screen',
      ],
      tecnologias: ['JavaScript', 'HTML', 'CSS', 'SVG'],
    },
  };

  Hub.registrar({
    id: 'bi_vendas',
    ordem: 9,
    grupo: P('Comercial', 'Sales'),
    icone: 'chart-column',
    nome: P('BI de Vendas', 'Sales BI'),
    resumo: P('Motor próprio de análise de vendas sobre o ERP: cada departamento monta os próprios dashboards, uma IA transforma um pedido escrito em painel, as metas são ajustadas no próprio dashboard e cada número vem explicado.', 'An in-house sales analytics engine on top of the ERP: each department builds its own dashboards, an AI turns a written request into a dashboard, targets are adjusted inside the dashboard and every number comes explained.'),
    manual: MANUAL,
    /* mini tour: só ganchos do módulo (.biv, data-aba-id, data-f, .bv-*), nada que dependa do idioma. O 1o passo volta à lista. */
    tour: [
      { alvo: '.biv [data-aba-id="dashboards"]', acao: 'clicar', titulo: P('Os dashboards do departamento', 'The department dashboards'),
        texto: P('Cada departamento monta os próprios dashboards sobre as vendas do ERP. A lista mostra quantas vezes cada um foi aberto e quais estão sem uso.', 'Each department builds its own dashboards on top of ERP sales. The list shows how often each one was opened and which ones are unused.') },
      { alvo: '.biv [data-f="abrir-d1"]', acao: 'clicar', titulo: P('Abrir é ler, sem mudar o original', 'Opening is reading, without changing the original'),
        texto: P('O leitor troca o período e os filtros liberados, explora os campos de uma tabela, ordena pelo título e volta ao padrão. Cada visual explica como é calculado.', 'The reader changes the open period and filters, explores the fields of a table, sorts by the header and goes back to default. Every visual explains how it is calculated.') },
      { alvo: '.biv [data-f="editar"]', acao: 'clicar', titulo: P('Montado por quem usa', 'Built by the people who use it'),
        texto: P('Na montagem, os campos vão para Linhas, Colunas, Valores e Filtros, arrastados ou escolhidos, com larguras, segundo eixo e cartões com meta.', 'In the builder, fields go to Rows, Columns, Values and Filters, dragged or picked, with widths, a second axis and target cards.') },
      { alvo: '.biv .bv-ia', titulo: P('A IA monta, a pessoa confere', 'The AI builds, the person checks'),
        texto: P('Um pedido escrito vira um rascunho de dashboard, gravado só no Salvar dashboard. Quando o pedido é ambíguo, a IA faz uma pergunta curta antes de montar.', 'A written request becomes a dashboard draft, saved only on Save dashboard. When the request is ambiguous, the AI asks a short question before building.') },
      { alvo: '.biv [data-aba-id="config"]', acao: 'clicar', titulo: P('Dados que se atualizam sozinhos', 'Data that refreshes on its own'),
        texto: P('Não há botão de atualizar: a agenda copia os dados do ERP, e o sistema mostra a última e a próxima atualização de cada dado.', 'There is no refresh button: the schedule copies the ERP data, and the system shows the last and the next refresh of each data set.') },
      { alvo: '.biv .ph-fora', titulo: P('O resto fica fora da demonstração', 'The rest is outside the demo'),
        texto: P('A demonstração cobre a tela principal. As outras áreas continuam na navegação e abrem este cartão.',
          'The demo covers the main screen. The other areas stay in the navigation and open this card.') },
    ],

    montar(el, api) {
      if (!db) db = semear();
      injetarCss();
      const { t, h, ui, fmt } = api;
      const E = api.estado, L = api.lang;
      if (!E.ok) Object.assign(E, { ok: true, vista: 'lista', persona: 'super', lv: {}, ordemLista: 'nome', busca: '', buscaCampo: '' });
      const MESES = Array.from({ length: 12 }, (_, i) => fmt.mes(new Date(2001, i, 1)));
      const ic = (n, cls) => api.icone(IC[n] || n, cls);
      const btn = (texto, aoClicar, o = {}) => {
        const b = ui.botao({ texto, aoClicar, icone: o.ic ? IC[o.ic] || o.ic : null, tom: o.tom || 'secundario', tamanho: 'p', titulo: o.titulo, desabilitado: !!o.des, classe: o.classe });
        if (o.f) b.setAttribute('data-f', o.f);
        return b;
      };
      const btnIc = (icone, titulo, aoClicar, f, o = {}) => btn(null, aoClicar, { ic: icone, titulo, f, tom: o.tom || 'fantasma', des: o.des });
      const comF = (campo, f) => { campo.input.setAttribute('data-f', f); return campo; };
      const secao = (tit, ...k) => h('section', { class: 'bv-secao' }, h('h3', null, tit), ...k);
      const perfil = () => PERSONAS.super;
      const quem = () => t(EU);
      const monta = () => perfil().monta, ehSuper = () => perfil().super;
      const podeVer = d => monta() || d.acesso === 'todos' || !!(d.pessoas[perfil().id] && d.pessoas[perfil().id].ver);
      const podeMetas = d => monta() || !!(d.pessoas[perfil().id] && d.pessoas[perfil().id].metas);
      const sit = () => agenda(new Date(Math.max(Date.now(), db.relogio || 0)));
      const yy = ab => String(Math.floor(ab / 12)).slice(2);
      const mesAno = ab => MESES[ab % 12] + '/' + yy(ab);

      /* ---------- rótulos e formatos ---------- */
      const rotDim = (d, k) => {
        k = String(k);
        return d === 'mes' ? MESES[+k] : d === 'abs' ? mesAno(+k) : d === 'ano' ? k : d === 'cliente' ? CLI[k].nome : d === 'vendedor' ? VEND[k].nome
          : d === 'linha' ? t(LINHAS[k][0]) : d === 'produto' ? t(PROD[k].nome) : d === 'uf' ? k : t(SEG[k]);
      };
      const fv = (m, v) => (v == null || !isFinite(v) ? '-' : MED[m].u === 'moeda' ? 'R$ ' + fmt.num(v) : MED[m].u === 'pct' ? fmt.num(v, 1) + '%'
        : MED[m].u === 'dias' ? fmt.num(v) + ' ' + t(P('dias', 'days')) : fmt.num(v));
      const curto = (u, v) => {
        if (u === 'pct') return fmt.num(v) + '%';
        const a = Math.abs(v), s = a >= 1e6 ? fmt.num(v / 1e6, 1) + t(P(' mi', 'M')) : a >= 1e3 ? fmt.num(v / 1e3) + t(P(' mil', 'k')) : fmt.num(v);
        return (u === 'moeda' ? 'R$ ' : '') + s;
      };
      const listaTx = xs => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + t(P(' e ', ' and ')) + xs[xs.length - 1]);
      const nomePer = per => t((PERIODOS.find(p => p[0] === per) || PERIODOS[0])[1]);
      const faixaDe = per => {
        const h0 = db.hAb, a = Math.floor(h0 / 12) * 12;
        return per === 'ultimos_12' ? [h0 - 11, h0] : per === 'mes_atual' ? [h0, h0] : per === 'ano_anterior' ? [a - 12, a - 1] : per === 'dois_anos' ? [a - 12, h0] : [a, h0];
      };
      const datasDe = fx => {
        const ini = new Date(Math.floor(fx[0] / 12), fx[0] % 12, 1);
        const fim = fx[1] === db.hAb ? new Date() : new Date(Math.floor(fx[1] / 12), fx[1] % 12 + 1, 0);
        return fmt.data(ini) + t(P(' a ', ' to ')) + fmt.data(fim);
      };
      const resumoValores = (campo, f) => (!f.valores.length ? t(P('Todos', 'All'))
        : (f.modo === 'excluir' ? t(P('exceto ', 'except ')) : '') + listaTx(f.valores.slice(0, 3).map(k => rotDim(campo, k))) + (f.valores.length > 3 ? ' +' + (f.valores.length - 3) : ''));
      const valoresDim = d => [...new Set(db.fatos.map(f => String(chaveDim(f, d))))]
        .sort((a, b) => (NUMDIM.includes(d) ? a - b : rotDim(d, a).localeCompare(rotDim(d, b), L === 'en' ? 'en' : 'pt-BR')));
      const tituloAuto = cfg => (cfg.tipo === 'meta' ? t(P('Faturamento x meta', 'Revenue vs target'))
        : listaTx(cfg.valores.map(m => t(MED[m].r))) + (cfg.linhas.length ? t(P(' por ', ' by ')) + listaTx(cfg.linhas.map(d => t(DIM[d]))) : ''));
      const semUso = d => !d.ultima || Date.now() - d.ultima > 90 * DIA;
      const visao = id => E.lv[id] || (E.lv[id] = { periodo: null, filtros: {}, explor: {}, ordem: {}, tab: {} });
      const contexto = (d, lv) => ({
        faixa: faixaDe((lv && lv.periodo) || d.periodo),
        filtros: d.filtros.map(f => (f.lib && lv && lv.filtros[f.campo] ? { campo: f.campo, valores: lv.filtros[f.campo], modo: 'incluir', leitor: true } : { campo: f.campo, valores: f.valores, modo: f.modo || 'incluir' })),
      });

      /* ---------- motor do cubo: soma, razão entre totais, média ponderada e contagem distinta ---------- */
      function consultar(cfg, ctx) {
        const dl = cfg.linhas || [], dc = cfg.colunas || [], ms = cfg.valores || [];
        const fl = ctx.filtros.concat(cfg.filtros || []).filter(f => f.valores && f.valores.length);
        const [a0, a1] = ctx.faixa;
        const passa = fn => fl.every(f => { const k = String(fn(f.campo)); return f.modo === 'excluir' ? !f.valores.includes(k) : f.valores.includes(k); });
        const novo = () => ({ fat: 0, qtd: 0, custo: 0, pzn: 0, cli: new Set(), notas: new Set(), meta: 0 });
        const cel = new Map(), lin = new Map(), col = new Map(), tot = novo();
        const pega = (mp, k) => { let a = mp.get(k); if (!a) mp.set(k, a = novo()); return a; };
        const chave = (fn, ds) => ds.map(d => String(fn(d))).join('|');
        for (const f of db.fatos) {
          if (f.ab < a0 || f.ab > a1) continue;
          const fn = d => chaveDim(f, d);
          if (!passa(fn)) continue;
          const kl = chave(fn, dl), kc = chave(fn, dc);
          for (const a of [pega(cel, kl + '\n' + kc), pega(lin, kl), pega(col, kc), tot]) { a.fat += f.fat; a.qtd += f.qtd; a.custo += f.custo; a.pzn += f.fat * f.pz; a.cli.add(f.cli); a.notas.add(f.nota); }
        }
        const metaOk = dl.concat(dc).every(d => META_DIMS.includes(d)) && fl.every(f => META_DIMS.includes(f.campo));
        if (metaOk && ms.some(m => m === 'meta' || m === 'ating')) {
          for (const v of Object.keys(db.metas)) {
            for (let ab = a0; ab <= a1; ab++) {
              const val = db.metas[v][ab];
              if (val == null) continue;
              const fn = d => (d === 'mes' ? ab % 12 : d === 'ano' ? Math.floor(ab / 12) : d === 'abs' ? ab : v);
              if (!passa(fn)) continue;
              const kl = chave(fn, dl), kc = chave(fn, dc);
              for (const a of [pega(cel, kl + '\n' + kc), pega(lin, kl), pega(col, kc), tot]) a.meta += val;
            }
          }
        }
        const medir = (a, m) => {
          if (!a) return null;
          if (m === 'mc') return a.fat ? (a.fat - a.custo) / a.fat * 100 : null;
          if (m === 'pz') return a.fat ? a.pzn / a.fat : null;
          if (m === 'clientes') return a.cli.size;
          if (m === 'notas') return a.notas.size;
          if (m === 'meta') return metaOk ? a.meta : null;
          if (m === 'ating') return metaOk && a.meta ? a.fat / a.meta * 100 : null;
          return a[m];
        };
        const ordena = (ks, ds) => ks.sort((x, y) => {
          const px = x.split('|'), py = y.split('|');
          for (let i = 0; i < ds.length; i++) {
            const c = NUMDIM.includes(ds[i]) ? px[i] - py[i] : rotDim(ds[i], px[i]).localeCompare(rotDim(ds[i], py[i]), L === 'en' ? 'en' : 'pt-BR', { numeric: true });
            if (c) return c;
          }
          return 0;
        });
        return {
          dl, dc, ms, metaOk, vazio: !lin.size,
          linhas: dl.length ? ordena([...lin.keys()], dl) : [], colunas: dc.length ? ordena([...col.keys()], dc) : [],
          v: (kl, kc, m) => medir(kc == null ? lin.get(kl) : cel.get(kl + '\n' + kc), m),
          vc: (kc, m) => medir(col.get(kc), m), total: m => medir(tot, m),
          rot: (k, ds) => k.split('|').map((x, i) => rotDim(ds[i], x)).join(' · '),
        };
      }
      function ordenar(cfg, res, ol) {
        const ls = res.linhas.slice();
        let ord = ol && res.ms.includes(ol.m) ? ol : null;
        if (!ord && cfg.ordem && cfg.ordem !== 'rotulo' && res.ms.length) ord = { m: res.ms[0], dir: cfg.ordem === 'valor_asc' ? 'asc' : 'desc' };
        if (ord) {
          const k = ord.dir === 'asc' ? 1 : -1;
          ls.sort((a, b) => { const x = res.v(a, null, ord.m), y = res.v(b, null, ord.m); return ((x == null ? -Infinity : x) - (y == null ? -Infinity : y)) * k || 0; });
        }
        return { ls, ord };
      }
      function faltaNoVisual(cfg) {
        const z = TIPOS[cfg.tipo].z;
        if (cfg.linhas.length < z.linhas[0]) return P('Inclua um campo em Linhas: nos gráficos, ele é a categoria.', 'Add a field to Rows: in charts, it is the category.');
        if (cfg.tipo === 'combo' && cfg.valores.length !== 2) return P('Inclua duas medidas em Valores: a primeira vira colunas e a segunda, a linha.', 'Add two measures to Values: the first becomes columns and the second, the line.');
        if (cfg.valores.length < z.valores[0]) return P('Inclua ao menos um campo em Valores.', 'Add at least one field to Values.');
        return null;
      }

      /* ---------- visuais ---------- */
      function desenhar(v, ctx, o = {}) {
        const falta = faltaNoVisual(v);
        if (falta) return ui.aviso(falta, 'alerta');
        if (v.tipo === 'cartao') return cartoes(v, ctx);
        if (v.tipo === 'meta') return cartaoMeta(v, ctx);
        const res = consultar(v, ctx);
        if (res.vazio) return ui.vazio({ icone: 'info', titulo: P('Sem dados no período e nos filtros escolhidos.', 'No data for the chosen period and filters.') });
        if (v.tipo === 'tabela') return pivo(v, res, o);
        if (v.tipo === 'barras') return barrasH(v, res);
        return o.tabela ? pivo({ ...v, pct: false }, res, {}) : grafico(v, res);
      }
      function pivo(v, res, o) {
        const { dl, dc, ms } = res;
        const { ls, ord } = ordenar(v, res, o.ordem);
        const vis = v.topN ? ls.slice(0, v.topN) : ls;
        const pct = !!v.pct && !dc.length && MED[ms[0]].u !== 'pct', tot0 = res.total(ms[0]);
        const barra = !dc.length && MED[ms[0]].u === 'moeda';
        const maxB = barra ? Math.max(1, ...vis.map(k => res.v(k, null, ms[0]) || 0)) : 1;
        const faixa = (m, x) => (x == null ? '' : m === 'mc' ? (x >= 30 ? ' ok' : x >= 20 ? ' al' : ' er') : m === 'ating' ? (x >= 100 ? ' ok' : x >= 85 ? ' al' : ' er') : '');
        const td = (m, x) => h('td', { class: 'n' + faixa(m, x) }, fv(m, x));
        const tdPct = x => h('td', { class: 'n' }, tot0 ? fmt.num((x || 0) / tot0 * 100, 1) + '%' : '-');
        const thMed = (m, sort) => {
          const ativo = sort && ord && ord.m === m;
          const tx = sort && o.aoOrdenar
            ? h('button', { type: 'button', class: 'bv-ord', 'data-f': 'ord-' + v.id + '-' + m, title: P('Ordenar por esta coluna, só nesta visualização', 'Sort by this column, in this view only'), onclick: () => o.aoOrdenar(m) },
              h('span', null, MED[m].r), ativo && ic(ord.dir === 'asc' ? 'seta-cima' : 'seta-baixo'))
            : MED[m].r;
          return h('th', { scope: 'col', class: 'n', 'aria-sort': ativo ? (ord.dir === 'asc' ? 'ascending' : 'descending') : null }, tx);
        };
        const rotulos = dl.length ? dl.map(d => h('th', { scope: 'col', rowspan: dc.length ? '2' : null }, DIM[d])) : h('th', { scope: 'col', rowspan: dc.length ? '2' : null }, P('Recorte', 'Slice'));
        const thead = !dc.length
          ? h('thead', null, h('tr', null, rotulos, ms.map((m, i) => [thMed(m, true), i === 0 && pct && h('th', { scope: 'col', class: 'n' }, P('% do total', '% of total'))])))
          : h('thead', null,
            h('tr', null, rotulos, res.colunas.map(kc => h('th', { scope: 'colgroup', colspan: String(ms.length) }, res.rot(kc, dc))), h('th', { scope: 'colgroup', colspan: String(ms.length) }, P('Total', 'Total'))),
            h('tr', null, res.colunas.map(() => ms.map(m => thMed(m, false))), ms.map(m => thMed(m, true))));
        const linha = kl => h('tr', null,
          kl.split('|').map((x, i) => h('td', null, rotDim(dl[i], x))),
          dc.length > 0 && res.colunas.map(kc => ms.map(m => td(m, res.v(kl, kc, m)))),
          ms.map((m, i) => {
            const x = res.v(kl, null, m);
            if (i > 0 || !barra) return [td(m, x), i === 0 && pct && tdPct(x)];
            const p = Math.max(0, Math.min(100, (x || 0) / maxB * 100));
            return [h('td', { class: 'n bv-cb', style: { '--p': p.toFixed(1) + '%' } }, h('span', { class: 'bv-cbar', 'aria-hidden': 'true' }), h('span', { class: 'bv-cv' }, fv(m, x))), pct && tdPct(x)];
          }));
        const pe = h('tr', null, h('th', { scope: 'row', colspan: String(Math.max(1, dl.length)) }, P('Total geral', 'Grand total')),
          dc.length > 0 && res.colunas.map(kc => ms.map(m => td(m, res.vc(kc, m)))),
          ms.map((m, i) => [td(m, res.total(m)), i === 0 && pct && h('td', { class: 'n' }, tot0 ? '100%' : '-')]));
        return h('div', { class: 'bv-pivo' },
          h('div', { class: 'bv-piv-w', tabindex: '0', role: 'region', 'aria-label': t(v.titulo) || t(TIPOS.tabela.r) },
            h('table', { class: 'bv-piv' }, h('caption', { class: 'vh' }, t(v.titulo)), thead, h('tbody', null, dl.length ? vis.map(linha) : null), h('tfoot', null, pe))),
          ls.length > vis.length && h('p', { class: 'bv-nota' }, P('Exibe ' + vis.length + ' de ' + ls.length + ' linhas. O total geral considera todas as linhas.', 'Shows ' + vis.length + ' of ' + ls.length + ' rows. The grand total includes every row.')));
      }
      function barrasH(v, res) {
        const m = res.ms[0];
        const { ls } = ordenar({ ...v, ordem: v.ordem || 'valor_desc' }, res, null);
        const vis = v.topN ? ls.slice(0, v.topN) : ls;
        const b = ui.barras({ dados: vis.map(k => ({ rotulo: res.rot(k, res.dl), valor: res.v(k, null, m) || 0 })), formato: x => fv(m, x) });
        b.classList.add('bv-barras');
        return h('div', null, b, ls.length > vis.length && h('p', { class: 'bv-nota' }, P('Exibe ' + vis.length + ' de ' + ls.length + ' itens.', 'Shows ' + vis.length + ' of ' + ls.length + ' items.')));
      }
      function grafico(v, res) {
        const { dl, dc, ms } = res;
        const { ls } = ordenar(v, res, null);
        const cats = v.topN ? ls.slice(0, v.topN) : ls;
        let series;
        if (v.tipo === 'combo') series = [{ m: ms[0], kc: null, b: true, eixo: 0 }, { m: ms[1], kc: null, b: false, eixo: v.eixo2 || MED[ms[1]].u !== MED[ms[0]].u ? 1 : 0 }];
        else if (dc.length) series = res.colunas.slice(0, 4).map(kc => ({ m: ms[0], kc, b: v.tipo === 'colunas', eixo: 0, nome: res.rot(kc, dc) }));
        else series = ms.slice(0, 2).map((m, i) => ({ m, kc: null, b: v.tipo === 'colunas', eixo: i && MED[m].u !== MED[ms[0]].u ? 1 : 0 }));
        series.forEach((s, i) => { s.i = i; s.nome = s.nome || t(MED[s.m].r); s.vals = cats.map(k => { const x = res.v(k, s.kc, s.m); return x == null || !isFinite(x) ? null : x; }); });
        const W = 640, H = 236, tem1 = series.some(s => s.eixo === 1), pl = 64, pr = tem1 ? 60 : 14, pt = 10, pb = 30, iw = W - pl - pr, ih = H - pt - pb;
        const mx = [0, 1].map(e => (Math.max(0, ...series.filter(s => s.eixo === e).flatMap(s => s.vals.map(x => x || 0))) || 1) * 1.08);
        const uDe = e => MED[(series.find(s => s.eixo === e) || series[0]).m].u;
        const y = (e, x) => pt + ih - Math.max(0, x) / mx[e] * ih;
        const band = iw / Math.max(1, cats.length), bs = series.filter(s => s.b), bw = Math.min(36, band * 0.74 / Math.max(1, bs.length));
        const tit = (k, s, x) => '<title>' + esc(res.rot(k, dl) + ' · ' + s.nome + ': ' + fv(s.m, x)) + '</title>';
        let svg = '';
        [0, 0.5, 1].forEach(f => {
          const yy = (pt + ih - f * ih).toFixed(1);
          svg += '<line class="gd" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + yy + '" y2="' + yy + '"/><text x="' + (pl - 6) + '" y="' + (+yy + 3) + '" text-anchor="end">' + esc(curto(uDe(0), mx[0] * f)) + '</text>';
          if (tem1) svg += '<text x="' + (W - pr + 6) + '" y="' + (+yy + 3) + '">' + esc(curto(uDe(1), mx[1] * f)) + '</text>';
        });
        const passo = Math.ceil(cats.length / 12);
        cats.forEach((k, ci) => { if (ci % passo === 0) { const r = res.rot(k, dl); svg += '<text x="' + (pl + band * ci + band / 2).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle">' + esc(r.length > 11 ? r.slice(0, 10) + '.' : r) + '</text>'; } });
        bs.forEach((s, bi) => cats.forEach((k, ci) => {
          const x0 = pl + band * ci + band / 2 - bw * bs.length / 2 + bw * bi, yy = y(s.eixo, s.vals[ci] || 0);
          svg += '<rect class="s' + s.i + '" x="' + x0.toFixed(1) + '" y="' + yy.toFixed(1) + '" width="' + Math.max(1, bw - 2).toFixed(1) + '" height="' + Math.max(0, pt + ih - yy).toFixed(1) + '" rx="2">' + tit(k, s, s.vals[ci]) + '</rect>';
        }));
        series.filter(s => !s.b).forEach(s => {
          const pts = cats.map((k, ci) => (s.vals[ci] == null ? null : [pl + band * ci + band / 2, y(s.eixo, s.vals[ci])]));
          const ok = pts.filter(Boolean);
          if (ok.length > 1) svg += '<polyline class="l' + s.i + '" points="' + ok.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '"/>';
          pts.forEach((p, ci) => { if (p) svg += '<circle class="l' + s.i + '" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3">' + tit(cats[ci], s, s.vals[ci]) + '</circle>'; });
        });
        svg += '<line class="ex" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + (pt + ih) + '" y2="' + (pt + ih) + '"/>';
        const COR = ['--ph-vivo-azul', '--ph-vivo-verde', '--ph-vivo-ambar', '--ph-cor-violeta'];
        return h('figure', { class: 'bv-graf' },
          h('div', { class: 'bv-svg', role: 'img', 'aria-label': (t(v.titulo) || t(TIPOS[v.tipo].r)) + ': ' + series.map(s => s.nome).join(', ') + t(P(' por ', ' by ')) + t(DIM[dl[0]]), html: '<svg viewBox="0 0 ' + W + ' ' + H + '" focusable="false" aria-hidden="true">' + svg + '</svg>' }),
          h('figcaption', { class: 'bv-leg' }, series.map(s => h('span', null, h('i', { class: s.b ? null : 'ln', style: { '--c': 'var(' + COR[s.i] + ')' } }), s.nome + (s.eixo === 1 ? t(P(' (eixo direito)', ' (right axis)')) : '')))));
      }
      function spark(res, m) {
        const vals = res.linhas.map(k => res.v(k, null, m)).filter(x => x != null && isFinite(x));
        if (vals.length < 2) return null;
        const mn = Math.min(...vals), sp = Math.max(...vals) - mn || 1;
        const pts = vals.map((x, i) => (i / (vals.length - 1) * 100).toFixed(1) + ',' + (22 - (x - mn) / sp * 20).toFixed(1)).join(' ');
        return h('span', { class: 'bv-spark', 'aria-hidden': 'true', html: '<svg viewBox="0 0 100 24" preserveAspectRatio="none" focusable="false"><polyline points="' + pts + '"/></svg>' });
      }
      function cartoes(v, ctx) {
        const res = consultar({ valores: v.valores, filtros: v.filtros }, ctx), mens = consultar({ linhas: ['abs'], valores: v.valores, filtros: v.filtros }, ctx);
        const COR = ['var(--ph-cor-azul)', 'var(--ph-cor-verde)', 'var(--ph-cor-violeta)', 'var(--ph-cor-ambar)'];
        const k = ui.kpis(v.valores.map(m => ({ rotulo: MED[m].r, valor: fv(m, res.total(m)), detalhe: spark(mens, m) })));
        k.classList.add('bv-kpis');
        [...k.children].forEach((c, i) => c.style.setProperty('--tom', COR[i % 4]));
        return k;
      }
      function cartaoMeta(v, ctx) {
        const res = consultar({ valores: ['fat', 'meta', 'ating'], filtros: v.filtros }, ctx);
        const fat = res.total('fat'), meta = res.total('meta'), pct = res.total('ating');
        const cab = [h('span', { class: 'r' }, MED.fat.r), h('span', { class: 'v' }, fv('fat', fat))];
        if (!res.metaOk) return h('div', { class: 'bv-meta' }, cab, ui.aviso(P('Meta indisponível neste recorte: as metas são por vendedor e mês, e o filtro de outro campo não tem meta correspondente.', 'Target unavailable for this slice: targets are by sales rep and month, and a filter on another field has no matching target.'), 'neutro'));
        if (!meta) return h('div', { class: 'bv-meta' }, cab, ui.aviso(P('Nenhuma meta cadastrada para o período.', 'No target registered for the period.'), 'neutro'));
        const tom = pct >= 100 ? 'ok' : pct >= 85 ? 'alerta' : 'erro';
        return h('div', { class: 'bv-meta' }, cab,
          ui.progresso({ valor: Math.min(100, Math.max(0, pct)), max: 100, rotulo: P('Atingido da meta', 'Target achieved'), texto: fmt.num(pct, 1) + '%', tom }),
          h('span', { class: 'r' }, P('Meta do período: ', 'Period target: '), h('b', null, fv('meta', meta)), ' ',
            ui.badge({ ok: P('meta atingida', 'target reached'), alerta: P('perto da meta', 'close to target'), erro: P('abaixo da meta', 'below target') }[tom], tom)));
      }

      /* ---------- campos arrastados para Linhas, Colunas, Valores e Filtros (montador e exploração) ---------- */
      const recusa = msg => { ui.toast(msg, 'alerta'); return false; };
      function mover(cfg, c, de, para) {
        const z = TIPOS[cfg.tipo].z, med = !!MED[c], ZP = ZONAS[para];
        if (cfg.tipo === 'meta' && para === 'valores') return recusa(P('O cartão de meta usa sempre Faturamento e Meta de faturamento.', 'The target card always uses Revenue and Revenue target.'));
        if (med !== (para === 'valores')) return recusa(med ? P('Medidas vão para Valores.', 'Measures go to Values.') : P('Campos de dimensão vão para Linhas, Colunas ou Filtros.', 'Dimension fields go to Rows, Columns or Filters.'));
        if (para === 'filtros') {
          if (cfg.filtros.some(f => f.campo === c)) return recusa(P('Este campo já está em Filtros.', 'This field is already in Filters.'));
          if (de && de !== 'filtros') cfg[de] = cfg[de].filter(x => x !== c);
          cfg.filtros.push({ campo: c, valores: [], modo: 'incluir' });
          return true;
        }
        if (de === para) return false;
        const max = z[para][1];
        if (!max) return recusa(P(ZP.pt + ' não se aplica a este tipo de visual.', ZP.en + ' is not used by this visual type.'));
        if (!cfg[para].includes(c) && cfg[para].length >= max) return recusa(P(ZP.pt + ' aceita no máximo ' + max + (max === 1 ? ' campo' : ' campos') + ' neste tipo de visual.', ZP.en + ' accepts at most ' + max + (max === 1 ? ' field' : ' fields') + ' in this visual type.'));
        ['linhas', 'colunas'].forEach(k => { if (k !== para) cfg[k] = cfg[k].filter(x => x !== c); });
        if (de === 'filtros') cfg.filtros = cfg.filtros.filter(f => f.campo !== c);
        if (!cfg[para].includes(c)) cfg[para].push(c);
        return true;
      }
      const dados = (ev, c) => { try { ev.dataTransfer.setData('text/plain', c); ev.dataTransfer.effectAllowed = 'move'; } catch (er) { /* navegador sem dataTransfer */ } };
      function painelCampos(cfg, mudou) {
        const z = TIPOS[cfg.tipo].z;
        const usado = c => ['linhas', 'colunas', 'valores'].some(k => cfg[k].includes(c)) || cfg.filtros.some(f => f.campo === c);
        const q = norm(E.buscaCampo);
        const valoresFiltro = f => escolherValores(f.campo, f.valores, { modo: f.modo || 'incluir', aoAplicar: (vals, modo) => { f.valores = vals; f.modo = modo; mudou('valores-' + f.campo); } });
        const depois = k => { mudou('zona-' + k); if (k === 'filtros') valoresFiltro(cfg.filtros[cfg.filtros.length - 1]); };
        const busca = ui.busca({ placeholder: P('Localizar campo', 'Find a field'), valor: E.buscaCampo, aoDigitar: v => { E.buscaCampo = v; repintar('busca-campo'); } });
        busca.input.setAttribute('data-f', 'busca-campo');
        const item = (c, med) => {
          const rot = t(med ? MED[c].r : DIM[c]);
          if (q && !norm(rot).includes(q)) return null;
          const aberto = E.destinoDe === c;
          const b = h('button', { type: 'button', class: 'bv-campo', draggable: 'true', 'data-campo': c, 'data-f': 'campo-' + c, 'aria-expanded': med ? null : String(aberto),
            title: med ? P('Arraste para Valores ou selecione para incluir em Valores.', 'Drag to Values or select to add it to Values.') : P('Arraste para uma área ou selecione para escolher o destino.', 'Drag to an area or select to choose the destination.'),
            ondragstart: ev => { arrasto = { campo: c, de: null }; dados(ev, c); }, ondragend: () => { arrasto = null; },
            onclick: () => { if (med) { if (mover(cfg, c, null, 'valores')) mudou('campo-' + c); } else { E.destinoDe = aberto ? null : c; repintar('campo-' + c); } } },
          ic(med ? 'med' : 'dim'), h('span', null, rot), usado(c) && ic('check', 'bv-usado'));
          const menu = aberto && h('div', { class: 'bv-destino', role: 'group', 'aria-label': t(P('Incluir ', 'Add ')) + rot + t(P(' em', ' to')) },
            ['linhas', 'colunas', 'filtros'].map(k => btn(ZONAS[k], () => { E.destinoDe = null; if (mover(cfg, c, null, k)) depois(k); else repintar('campo-' + c); }, { f: 'destino-' + k, des: k !== 'filtros' && !z[k][1] })));
          return [b, menu];
        };
        const lista = h('aside', { class: 'bv-campos', 'aria-label': t(P('Campos do cubo de vendas', 'Sales cube fields')) },
          busca, h('p', { class: 'bv-grupo' }, P('Dimensões', 'Dimensions')), Object.keys(DIM).map(c => item(c, false)),
          h('p', { class: 'bv-grupo' }, P('Medidas', 'Measures')), Object.keys(MED).map(c => item(c, true)));
        const chip = (k, c) => {
          const med = !!MED[c], rot = t(med ? MED[c].r : DIM[c]);
          const f = k === 'filtros' ? cfg.filtros.find(x => x.campo === c) : null;
          const fixo = cfg.tipo === 'meta' && k === 'valores';
          return h('div', { class: 'bv-zchip', draggable: fixo ? null : 'true', 'data-campo': c, title: fixo ? null : P('Arraste para mover a outra área.', 'Drag to move it to another area.'),
            ondragstart: ev => { arrasto = { campo: c, de: k }; dados(ev, c); }, ondragend: () => { arrasto = null; } },
          h('span', { class: 't' }, rot, f && h('small', null, ': ' + resumoValores(c, f))),
          f && btnIc('filtro', t(P('Escolher os valores de ', 'Choose the values of ')) + rot, () => valoresFiltro(f), 'valores-' + c),
          !fixo && btnIc('fechar', t(P('Remover ', 'Remove ')) + rot, () => { if (k === 'filtros') cfg.filtros = cfg.filtros.filter(x => x !== f); else cfg[k] = cfg[k].filter(x => x !== c); mudou('zona-' + k); }, 'tirar-' + k + '-' + c));
        };
        const zona = k => {
          const itens = k === 'filtros' ? cfg.filtros.map(f => f.campo) : cfg[k];
          const max = k === 'filtros' ? 6 : z[k][1], fixo = cfg.tipo === 'meta' && k === 'valores', off = !max || fixo;
          const sec = h('section', { class: 'bv-zona' + (off ? ' is-off' : ''), 'data-zona': k, 'data-f': 'zona-' + k, 'aria-label': t(ZONAS[k]),
            ondragover: ev => { if (!arrasto || off) return; ev.preventDefault(); sec.classList.add('is-alvo'); },
            ondragleave: () => sec.classList.remove('is-alvo'),
            ondrop: ev => { ev.preventDefault(); sec.classList.remove('is-alvo'); const a = arrasto; arrasto = null; if (a && !off && mover(cfg, a.campo, a.de, k)) depois(k); } },
          h('h4', null, h('span', null, ZONAS[k]), h('small', null, !max ? P('não se aplica', 'not used') : fixo ? P('fixo', 'fixed') : k === 'filtros' ? P('opcional', 'optional') : z[k][0] ? P('obrigatório', 'required') : P('opcional', 'optional'))),
          itens.length ? itens.map(c => chip(k, c)) : h('p', { class: 'vazia' }, off ? '' : P('Arraste um campo para cá', 'Drag a field here')));
          return sec;
        };
        const zonas = h('div', { class: 'bv-zonas' }, ['filtros', 'colunas', 'linhas', 'valores'].map(zona),
          h('p', { class: 'bv-nota' }, P('Nos gráficos, Linhas é a categoria e Colunas é a série.', 'In charts, Rows is the category and Columns is the series.')));
        return { lista, zonas };
      }
      function escolherValores(campo, atuais, o) {
        const todos = valoresDim(campo), sel = new Set(atuais.map(String));
        let modo = o.modo || 'incluir';
        const caixas = todos.map(k => {
          const m = ui.marcar({ rotulo: rotDim(campo, k), marcado: sel.has(k), aoMudar: x => { if (x) sel.add(k); else sel.delete(k); } });
          m.input.setAttribute('data-k', k);
          return m;
        });
        const busca = ui.busca({ placeholder: P('Localizar valor', 'Find a value'), aoDigitar: x => { const q = norm(x); caixas.forEach((m, i) => { m.hidden = !!q && !norm(rotDim(campo, todos[i])).includes(q); }); } });
        const todosV = x => caixas.forEach((m, i) => { if (m.hidden) return; m.input.checked = x; if (x) sel.add(todos[i]); else sel.delete(todos[i]); });
        let modoEl = null;
        if (o.modo) {
          modoEl = ui.chips({ rotulo: P('Modo do filtro', 'Filter mode'), valor: modo, opcoes: [{ valor: 'incluir', texto: P('Incluir os selecionados', 'Include the selected') }, { valor: 'excluir', texto: P('Excluir os selecionados', 'Exclude the selected') }], aoMudar: x => { modo = x; } });
          [...modoEl.children].forEach((b, i) => b.setAttribute('data-f', 'modo-' + ['incluir', 'excluir'][i]));
        }
        ui.modal({ titulo: [P('Filtro: ', 'Filter: '), DIM[campo]], largura: 460, classe: 'biv',
          corpo: h('div', { class: 'bv-form' }, busca,
            h('div', { class: 'bv-linha' }, btn(P('Marcar todos', 'Select all'), () => todosV(true), { tom: 'fantasma', f: 'marcar-todos' }), btn(P('Desmarcar todos', 'Clear all'), () => todosV(false), { tom: 'fantasma', f: 'desmarcar-todos' })),
            h('div', { class: 'bv-vals' }, caixas), modoEl, h('p', { class: 'bv-nota' }, o.nota || P('Sem nenhum valor marcado, o filtro considera todos.', 'With no value selected, the filter takes every value.'))),
          acoes: ctl => [btn(P('Cancelar', 'Cancel'), () => ctl.fechar(), { tom: 'fantasma' }), btn(P('Aplicar', 'Apply'), () => {
            const vals = todos.filter(k => sel.has(k));
            ctl.fechar();
            o.aoAplicar(vals.length === todos.length && modo === 'incluir' ? [] : vals, modo);
          }, { tom: 'primario', f: 'aplicar-valores' })] });
      }

      /* ---------- lista de dashboards ---------- */
      function telaLista(p) {
        const q = norm(E.busca), vistos = db.dash.filter(podeVer);
        const ls = vistos.filter(d => !q || norm(t(d.nome) + ' ' + t(d.descricao)).includes(q));
        ls.sort(E.ordemLista === 'mais' ? (a, b) => b.aberturas - a.aberturas : E.ordemLista === 'menos' ? (a, b) => a.aberturas - b.aberturas : (a, b) => t(a.nome).localeCompare(t(b.nome), L === 'en' ? 'en' : 'pt-BR'));
        const busca = ui.busca({ placeholder: P('Localizar dashboard', 'Find a dashboard'), rotulo: P('Localizar dashboard', 'Find a dashboard'), valor: E.busca, aoDigitar: v => { E.busca = v; repintar('busca'); } });
        busca.input.setAttribute('data-f', 'busca');
        const ordem = ui.select({ ariaLabel: P('Ordem da lista de dashboards', 'Dashboard list order'), valor: E.ordemLista,
          opcoes: [{ valor: 'nome', texto: P('Ordem: nome', 'Order: name') }, { valor: 'mais', texto: P('Ordem: mais abertos', 'Order: most opened') }, { valor: 'menos', texto: P('Ordem: menos abertos', 'Order: least opened') }],
          aoMudar: v => { E.ordemLista = v; repintar('ordem'); } });
        ordem.setAttribute('data-f', 'ordem');
        p.append(h('div', { class: 'bv-barra-lista' }, busca, ordem,
          monta() ? btn(P('Novo dashboard', 'New dashboard'), novoDash, { tom: 'primario', ic: 'mais', f: 'novo' })
            : h('p', { class: 'bv-nota' }, P('Perfil de visualização: os dashboards são montados pelos administradores do departamento.', 'Viewer profile: dashboards are built by the department administrators.'))));
        if (!ls.length) {
          p.append(ui.vazio({ icone: 'layout-dashboard', titulo: vistos.length ? P('Nenhum dashboard corresponde à busca.', 'No dashboard matches the search.') : P('Nenhum dashboard está liberado para este usuário. A liberação é feita pelo super admin.', 'No dashboard is granted to this user. The super admin grants access.') }));
          return;
        }
        const rest = P('Acesso restrito às pessoas liberadas', 'Access restricted to the people granted');
        const tab = ui.tabela({ busca: false, rotulo: P('Dashboards', 'Dashboards'), linhas: ls, colunas: [
          { id: 'nome', rotulo: P('Dashboard', 'Dashboard'), ordenavel: false, render: d => h('div', { class: 'bv-dnome' },
            h('b', null, d.nome, d.acesso === 'restrito' && h('span', { class: 'bv-cad', role: 'img', title: rest, 'aria-label': rest }, ic('lock')), semUso(d) && ui.badge(P('Sem uso em 90 dias', 'Unused for 90 days'), 'alerta')),
            d.descricao && h('small', null, d.descricao)) },
          { id: 'vis', rotulo: P('Visuais', 'Visuals'), tipo: 'numero', ordenavel: false, valor: d => d.visuais.length },
          { id: 'atu', rotulo: P('Atualizado', 'Updated'), ordenavel: false, render: d => h('span', { title: t(P('Atualizado por ', 'Updated by ')) + d.atualizadoPor }, fmt.data(d.atualizadoEm)) },
          { id: 'uso', rotulo: P('Aberturas e pessoas em 90 dias', 'Opens and people in 90 days'), ordenavel: false, render: d => h('span', { class: 'bv-uso' }, ic('eye'), String(d.aberturas), ic('pessoas'), String(d.pessoas90)) },
          { id: 'ult', rotulo: P('Última abertura', 'Last opened'), ordenavel: false, render: d => (d.ultima ? fmt.data(d.ultima) : '-') },
          { id: 'ac', rotulo: P('Ações', 'Actions'), ordenavel: false, render: d => h('div', { class: 'bv-acoes' },
            btnIc('eye', t(P('Abrir o dashboard ', 'Open the dashboard ')) + t(d.nome), () => abrirDash(d), 'abrir-' + d.id),
            monta() && btnIc('pencil', t(P('Editar o dashboard ', 'Edit the dashboard ')) + t(d.nome), () => editarDash(d), 'editar-' + d.id),
            monta() && btnIc(IC.copy, t(P('Duplicar o dashboard ', 'Duplicate the dashboard ')) + t(d.nome), () => duplicarDash(d), 'duplicar-' + d.id),
            monta() && btnIc('trash-2', t(P('Excluir o dashboard ', 'Delete the dashboard ')) + t(d.nome), () => excluirDash(d), 'excluir-' + d.id, { tom: 'perigo' })) },
        ] });
        tab.classList.add('bv-lista');
        p.append(tab);
      }
      function abrirDash(d) { d.aberturas++; d.ultima = Date.now(); E.dashId = d.id; E.vista = 'ver'; E.explorando = null; repintar('voltar'); }
      const passosGravar = () => [
        S('api', P('Recebe o pedido', 'Receives the request'), 30),
        S('regra', P('Confere quem monta dashboards neste departamento', 'Checks who builds dashboards in this department'), 15),
      ];
      function excluirDash(d) {
        ui.modal({ titulo: P('Excluir dashboard', 'Delete dashboard'), largura: 'p', classe: 'biv',
          corpo: h('p', null, t(P('Excluir o dashboard "', 'Delete the dashboard "')) + t(d.nome) + t(P('"? Os visuais e o acesso saem para todos os leitores. A exclusão não pode ser desfeita.', '"? The visuals and the access go away for every reader. The deletion cannot be undone.'))),
          acoes: ctl => [btn(P('Cancelar', 'Cancel'), () => ctl.fechar(), { tom: 'fantasma' }), btn(P('Excluir', 'Delete'), () => {
            ctl.fechar();
            ui.backend({ titulo: P('Excluir o dashboard', 'Delete the dashboard'), subtitulo: t(d.nome), escrita: 'delete',
              passos: [...passosGravar(), S('sql', P('Remove o dashboard, os visuais e o acesso', 'Removes the dashboard, the visuals and the access'), 40), S('sql', P('Registra a exclusão na auditoria', 'Logs the deletion in the audit trail'), 20)],
              resumo: P('Dashboard excluído.', 'Dashboard deleted.'),
              aoConcluir: r => { if (!r.ok) return; db.dash = db.dash.filter(x => x !== d); delete E.lv[d.id]; repintar('novo'); ui.toast(P('Dashboard excluído.', 'Dashboard deleted.')); } });
          }, { tom: 'perigo', ic: 'trash-2', f: 'confirmar-excluir' })] });
      }
      function duplicarDash(d) {
        ui.backend({ titulo: P('Duplicar o dashboard', 'Duplicate the dashboard'), subtitulo: t(d.nome), escrita: 'create',
          passos: [...passosGravar(), S('sql', P('Grava a cópia com os mesmos visuais e o mesmo acesso', 'Writes the copy with the same visuals and the same access'), 45)],
          resumo: P('Cópia criada com o mesmo acesso do original.', 'Copy created with the same access as the original.'),
          aoConcluir: r => {
            if (!r.ok) return;
            const c = copia(d);
            c.id = 'd' + (++db.seq);
            c.nome = typeof d.nome === 'object' ? P(d.nome.pt + ' (cópia)', d.nome.en + ' (copy)') : d.nome + t(P(' (cópia)', ' (copy)'));
            Object.assign(c, { aberturas: 0, pessoas90: 0, ultima: null, atualizadoEm: Date.now(), atualizadoPor: quem(), versao: 1 });
            db.dash.push(c);
            repintar('abrir-' + c.id);
            ui.toast(P('Dashboard duplicado, com o mesmo acesso.', 'Dashboard duplicated, with the same access.'));
          } });
      }

      /* ---------- dashboard aberto (leitor) ---------- */
      function telaLeitor(p) {
        const d = db.dash.find(x => x.id === E.dashId);
        if (!d || !podeVer(d)) { E.vista = 'lista'; telaLista(p); return; }
        const lv = visao(d.id), ctx = contexto(d, lv);
        const usados = Object.keys(lv.filtros).length + (lv.periodo ? 1 : 0);
        const temMeta = d.visuais.some(v => v.tipo === 'meta' || v.valores.includes('meta'));
        const filtroPag = f => {
          const ef = ctx.filtros.find(x => x.campo === f.campo);
          if (f.lib) return btn([ic('filtro'), h('span', null, t(DIM[f.campo]) + ': ' + resumoValores(f.campo, ef))], () => filtroLeitor(d, lv, f), { f: 'filtro-' + f.campo, titulo: P('Filtro da página liberado ao leitor', 'Page filter open to the reader') });
          return f.valores.length ? ui.badge([ic('lock'), t(DIM[f.campo]) + ': ' + resumoValores(f.campo, f)], 'neutro') : null;
        };
        p.append(h('div', { class: 'bv-barra', role: 'toolbar', 'aria-label': t(P('Barra do dashboard', 'Dashboard bar')) },
          btnIc('seta-esq', P('Voltar aos dashboards', 'Back to dashboards'), () => { E.vista = 'lista'; E.explorando = null; repintar('abrir-' + d.id); }, 'voltar'),
          h('h2', { class: 'bv-titulo' }, d.nome),
          d.acesso === 'restrito' && h('span', { class: 'bv-cad', role: 'img', title: t(P('Acesso restrito às pessoas liberadas', 'Access restricted to the people granted')), 'aria-label': t(P('Acesso restrito', 'Restricted access')) }, ic('lock')),
          d.periodoLib ? btn([ic('calendario'), h('span', null, nomePer(lv.periodo || d.periodo))], () => escolherPeriodo(d, lv), { f: 'periodo', titulo: P('Período da página. A alteração vale somente nesta visualização.', 'Page period. The change applies only to this view.') })
            : ui.badge([ic('lock'), nomePer(d.periodo)], 'neutro'),
          d.filtros.map(filtroPag),
          usados > 0 && btn(P('Remover filtros (' + usados + ')', 'Clear filters (' + usados + ')'), () => { lv.periodo = null; lv.filtros = {}; repintar('periodo'); }, { f: 'remover-filtros', tom: 'fantasma', ic: 'fechar' }),
          h('span', { class: 'bv-esp' }),
          temMeta && podeMetas(d) && btn(P('Metas', 'Targets'), () => painelMetas(d), { f: 'metas', ic: 'target', titulo: P('Regular as metas usadas neste dashboard', 'Adjust the targets used in this dashboard') }),
          monta() && btn(P('Editar', 'Edit'), () => editarDash(d), { f: 'editar', ic: 'pencil' }),
          ehSuper() && btn(P('Acesso', 'Access'), () => acessoDash(d), { f: 'acesso', ic: 'pessoas', titulo: P('Pessoas liberadas para ver este dashboard', 'People granted to view this dashboard') }),
          btn(P('Sobre', 'About'), () => sobre(d, ctx, lv), { f: 'sobre', ic: 'info', titulo: P('Descrição, período, filtros em uso, origem e atualização dos dados', 'Description, period, filters in use, data source and refresh') })));
        const vx = E.explorando && d.visuais.find(v => v.id === E.explorando);
        if (vx) { p.append(h('div', { class: 'bv-grade-w' }, h('div', { class: 'bv-exp' }, ladoExplorar(d, vx, lv), cartaoLeitor(d, vx, ctx, lv, true)))); return; }
        p.append(h('div', { class: 'bv-grade-w' }, h('div', { class: 'bv-grade' }, d.visuais.map(v => cartaoLeitor(d, v, ctx, lv, false)))));
      }
      function cartaoLeitor(d, v, ctx, lv, explorando) {
        const cfg = lv.explor[v.id] ? { ...v, ...lv.explor[v.id] } : v;
        const ordem = lv.ordem[v.id], mexido = !!(lv.explor[v.id] || ordem), verTab = !!lv.tab[v.id];
        let tb = null;
        if (TIPOS[v.tipo].graf) {
          tb = btnIc(IC.table, verTab ? P('Mostrar o gráfico', 'Show the chart') : P('Mostrar tabela', 'Show table'), () => { lv.tab[v.id] = !verTab; repintar('tabela-' + v.id); }, 'tabela-' + v.id);
          tb.setAttribute('aria-pressed', String(verTab));
        }
        const acoes = [
          mexido && ui.badge(P('Explorado', 'Explored'), 'info'),
          btnIc('info', P('Como é calculado', 'How it is calculated'), () => explicar(d, v, cfg, ctx, lv), 'calc-' + v.id),
          v.tipo === 'meta' && podeMetas(d) && btnIc('pencil', P('Ajustar a meta', 'Adjust the target'), () => editarMeta(d, ctx), 'lapis-' + v.id),
          tb,
          v.tipo === 'tabela' && v.explora && !explorando && btn(P('Explorar', 'Explore'), () => { E.explorando = v.id; E.destinoDe = null; E.buscaCampo = ''; repintar('fechar-explorar'); },
            { f: 'explorar-' + v.id, ic: 'columns', titulo: P('Escolher linhas, colunas, valores e filtros desta tabela, sem gravar no dashboard', 'Choose rows, columns, values and filters for this table, without saving to the dashboard') }),
          mexido && btn(P('Voltar ao padrão', 'Back to default'), () => { delete lv.explor[v.id]; delete lv.ordem[v.id]; repintar(explorando ? 'fechar-explorar' : 'calc-' + v.id); }, { f: 'padrao-' + v.id, ic: 'rotate-ccw', tom: 'fantasma' }),
          monta() && lv.explor[v.id] && btn(P('Gravar no dashboard', 'Save to dashboard'), () => gravarExploracao(d, v, lv), { f: 'gravar-' + v.id, ic: 'check', titulo: P('Grava esta visão no visual do dashboard, para todos os leitores', 'Saves this view to the dashboard visual, for every reader') }),
          monta() && btnIc('download', P('Exportar CSV ou planilha', 'Export CSV or spreadsheet'), () => exportar(d, v, cfg, ctx, lv), 'exportar-' + v.id),
        ];
        const aoOrdenar = m => { const o0 = lv.ordem[v.id]; lv.ordem[v.id] = { m, dir: o0 && o0.m === m && o0.dir === 'desc' ? 'asc' : 'desc' }; repintar('ord-' + v.id + '-' + m); };
        const c = ui.cartao({ titulo: v.titulo, icone: IC[TIPOS[v.tipo].ic] || TIPOS[v.tipo].ic, acoes, conteudo: desenhar(cfg, ctx, { ordem, aoOrdenar, tabela: verTab }), classe: 'bv-vis' });
        c.setAttribute('data-v', v.id);
        if (!explorando) c.style.setProperty('--span', String(v.largura || 12));
        return c;
      }
      function ladoExplorar(d, v, lv) {
        const cfg = lv.explor[v.id] ? copia(lv.explor[v.id]) : { linhas: v.linhas.slice(), colunas: v.colunas.slice(), valores: v.valores.slice(), filtros: copia(v.filtros || []) };
        cfg.tipo = 'tabela';
        const mudou = foco => { lv.explor[v.id] = { linhas: cfg.linhas, colunas: cfg.colunas, valores: cfg.valores, filtros: cfg.filtros }; repintar(foco); };
        const pc = painelCampos(cfg, mudou);
        return h('div', { class: 'bv-zonas' },
          h('div', { class: 'bv-linha' }, h('b', null, P('Campos', 'Fields')), h('span', { class: 'bv-esp' }),
            btn(P('Fechar o painel', 'Close the panel'), () => { E.explorando = null; E.destinoDe = null; repintar('explorar-' + v.id); }, { f: 'fechar-explorar', ic: 'fechar', tom: 'fantasma', titulo: P('Fechar o painel e exibir todos os visuais', 'Close the panel and show every visual') })),
          h('p', { class: 'bv-nota' }, P('A exploração vale só nesta visualização: o dashboard não muda.', 'Exploring applies only to this view: the dashboard does not change.')),
          pc.lista, pc.zonas);
      }
      function escolherPeriodo(d, lv) {
        let sel = lv.periodo || d.periodo;
        const chips = ui.chips({ rotulo: P('Período da página', 'Page period'), valor: sel, opcoes: PERIODOS.map(([v, r]) => ({ valor: v, texto: r })), aoMudar: v => { sel = v; } });
        [...chips.children].forEach((b, i) => b.setAttribute('data-f', 'per-' + PERIODOS[i][0]));
        ui.modal({ titulo: P('Período da página', 'Page period'), largura: 'p', classe: 'biv',
          corpo: h('div', { class: 'bv-form' }, chips, h('p', { class: 'bv-nota' }, P('A alteração vale somente nesta visualização e não é gravada no dashboard.', 'The change applies only to this view and is not saved to the dashboard.'))),
          acoes: ctl => [btn(P('Cancelar', 'Cancel'), () => ctl.fechar(), { tom: 'fantasma' }), btn(P('Aplicar período', 'Apply period'), () => { ctl.fechar(); lv.periodo = sel === d.periodo ? null : sel; repintar('periodo'); }, { tom: 'primario', f: 'aplicar-periodo' })] });
      }
      function filtroLeitor(d, lv, f) {
        escolherValores(f.campo, lv.filtros[f.campo] || f.valores, { nota: P('A escolha vale somente nesta visualização e não é gravada no dashboard.', 'The choice applies only to this view and is not saved to the dashboard.'),
          aoAplicar: vals => { if (vals.join('|') === f.valores.join('|')) delete lv.filtros[f.campo]; else lv.filtros[f.campo] = vals; repintar('filtro-' + f.campo); } });
      }
      function linhasFiltro(d, v, ctx, lv) {
        const pag = ctx.filtros.filter(f => f.valores.length).map(f => t(DIM[f.campo]) + ' = ' + resumoValores(f.campo, f) + (f.leitor ? t(P(', escolhido nesta visualização', ', chosen in this view')) : ''));
        const doV = (v.filtros || []).filter(f => f.valores.length).map(f => t(DIM[f.campo]) + ' = ' + resumoValores(f.campo, f));
        return [pag.length && t(P('Da página: ', 'Page: ')) + pag.join('; '), doV.length && t(P('Do visual: ', 'Visual: ')) + doV.join('; ')].filter(Boolean);
      }
      function explicar(d, v, cfg, ctx, lv) {
        const meds = cfg.tipo === 'meta' ? ['fat', 'meta', 'ating'] : cfg.valores;
        const por = cfg.linhas.length ? t(P(' por ', ' by ')) + listaTx(cfg.linhas.map(x => t(DIM[x]))) : '';
        const cols = cfg.colunas.length ? t(P(', separado por ', ', split by ')) + listaTx(cfg.colunas.map(x => t(DIM[x]))) : '';
        const oque = cfg.tipo === 'meta'
          ? t(P('O faturamento do período comparado com a soma das metas dos vendedores, com o percentual atingido e a faixa: verde a partir de 100%, âmbar de 85% a 99,9% e vermelho abaixo de 85%.', 'Revenue for the period compared with the sum of the sales rep targets, with the percentage achieved and the band: green from 100%, amber from 85% to 99.9% and red below 85%.'))
          : t(TIPOS[cfg.tipo].r) + ': ' + listaTx(meds.map(m => t(MED[m].r))) + por + cols + '.' + (meds.includes('mc') && cfg.tipo === 'tabela' ? t(P(' Faixas da % MC: verde a partir de 30%, âmbar de 20% a 29,9% e vermelho abaixo de 20%.', ' % CM bands: green from 30%, amber from 20% to 29.9% and red below 20%.')) : '');
        const ord = lv.ordem[v.id];
        const ordTx = ord ? t(P('Pela coluna ', 'By the column ')) + t(MED[ord.m].r) + (ord.dir === 'asc' ? t(P(', do menor para o maior, escolhida nesta visualização', ', smallest first, chosen in this view')) : t(P(', do maior para o menor, escolhida nesta visualização', ', largest first, chosen in this view')))
          : cfg.ordem === 'valor_desc' ? t(P('Do maior para o menor valor de ', 'Largest first by ')) + t(MED[meds[0]].r) : cfg.ordem === 'valor_asc' ? t(P('Do menor para o maior valor de ', 'Smallest first by ')) + t(MED[meds[0]].r) : t(P('Pelo rótulo das linhas', 'By the row labels'));
        const fl = linhasFiltro(d, cfg, ctx, lv);
        ui.modal({ titulo: P('Como é calculado', 'How it is calculated'), icone: 'info', largura: 600, classe: 'biv',
          corpo: h('div', { class: 'bv-secoes' },
            h('p', { class: 'bv-nota' }, t(v.titulo)),
            secao(P('O que mostra', 'What it shows'), h('p', null, oque)),
            secao(P('Como cada medida é calculada', 'How each measure is calculated'), h('dl', { class: 'bv-dl' }, meds.map(m => h('div', null, h('dt', null, MED[m].r, ui.badge(MED[m].tipo, 'neutro')), h('dd', null, MED[m].tx))))),
            secao(P('Período', 'Period'), h('p', null, nomePer(lv.periodo || d.periodo) + ': ' + datasDe(ctx.faixa) + (lv.periodo ? t(P(', escolhido nesta visualização', ', chosen in this view')) : ''))),
            secao(P('Filtros', 'Filters'), fl.length ? h('ul', null, fl.map(x => h('li', null, x))) : h('p', null, P('Nenhum filtro: todos os registros do período.', 'No filter: every record in the period.'))),
            lv.explor[v.id] && secao(P('Exploração', 'Exploration'), h('p', null, P('Visual explorado nesta visualização; o dashboard não foi alterado.', 'Visual explored in this view; the dashboard was not changed.'))),
            cfg.linhas.length > 0 && secao(P('Ordenação e linhas exibidas', 'Sort and rows shown'), h('p', null, ordTx + (cfg.topN ? t(P('; exibe as ' + cfg.topN + ' primeiras linhas', '; shows the first ' + cfg.topN + ' rows')) : '') + '.')),
            secao(P('Registros considerados', 'Records considered'), h('p', null, P('Itens de nota fiscal de saída. Devoluções entram com valor negativo, e o vendedor é o da carteira atual do cliente.', 'Outbound invoice items. Returns count as negative amounts, and the sales rep is the current portfolio owner of the customer.'))),
            secao(P('Origem e atualização', 'Source and refresh'), h('p', null, t(P('Notas fiscais do ERP, copiadas para o hub pela atualização automática. Última atualização em ', 'ERP invoices, copied into the hub by the automatic refresh. Last refresh on ')) + fmt.dataHora(sit().ult) + '.'))),
          acoes: ctl => [btn(P('Fechar', 'Close'), () => ctl.fechar(), { tom: 'primario' })] });
      }
      function sobre(d, ctx, lv) {
        const fl = linhasFiltro(d, { filtros: [] }, ctx, lv);
        ui.modal({ titulo: [P('Sobre: ', 'About: '), d.nome], icone: 'info', largura: 560, classe: 'biv',
          corpo: h('div', { class: 'bv-secoes' },
            secao(P('Descrição', 'Description'), h('p', null, t(d.descricao) || t(P('Sem descrição.', 'No description.')))),
            secao(P('Período e filtros em uso', 'Period and filters in use'), h('ul', null, h('li', null, nomePer(lv.periodo || d.periodo) + ': ' + datasDe(ctx.faixa)), fl.map(x => h('li', null, x)))),
            secao(P('Visuais', 'Visuals'), h('ul', null, d.visuais.map(v => h('li', null, t(v.titulo) + ' · ' + t(TIPOS[v.tipo].r))))),
            secao(P('Origem e atualização dos dados', 'Data source and refresh'), h('p', null, t(P('Vendas do ERP no cubo do hub. Os dashboards leem somente o hub. Última atualização automática em ', 'ERP sales in the hub cube. Dashboards read only the hub. Last automatic refresh on ')) + fmt.dataHora(sit().ult) + t(P('; próxima em ', '; next on ')) + fmt.dataHora(sit().prox) + '.')),
            secao(P('Última alteração', 'Last change'), h('p', null, fmt.dataHora(d.atualizadoEm) + t(P(' por ', ' by ')) + d.atualizadoPor + t(P(', versão ', ', version ')) + d.versao)),
            d.acesso === 'restrito' && secao(P('Acesso', 'Access'), h('p', null, P('Restrito às pessoas liberadas pelo super admin.', 'Restricted to the people granted by the super admin.')))),
          acoes: ctl => [btn(P('Fechar', 'Close'), () => ctl.fechar(), { tom: 'primario' })] });
      }
      function gravarExploracao(d, v, lv) {
        const ex = lv.explor[v.id];
        ui.modal({ titulo: P('Gravar no dashboard', 'Save to dashboard'), largura: 'p', classe: 'biv',
          corpo: h('p', null, P('Gravar esta visão no visual do dashboard? Todos os leitores passam a ver a tabela assim.', 'Save this view to the dashboard visual? Every reader will see the table this way.')),
          acoes: ctl => [btn(P('Cancelar', 'Cancel'), () => ctl.fechar(), { tom: 'fantasma' }), btn(P('Confirmar gravação', 'Confirm save'), () => {
            ctl.fechar();
            ui.backend({ titulo: P('Gravar a exploração no visual', 'Save the exploration to the visual'), subtitulo: t(d.nome) + ' · ' + t(v.titulo), escrita: 'update',
              passos: [...passosGravar(), S('regra', P('Valida os campos no catálogo do cubo', 'Validates the fields against the cube catalog'), 15), S('sql', P('Grava o visual e a nova versão do dashboard', 'Writes the visual and the new dashboard version'), 40)],
              resumo: P('Visão gravada no dashboard.', 'View saved to the dashboard.'),
              aoConcluir: r => { if (!r.ok) return; Object.assign(v, copia(ex)); d.versao++; d.atualizadoEm = Date.now(); d.atualizadoPor = quem(); delete lv.explor[v.id]; repintar('calc-' + v.id); ui.toast(P('Visão gravada no dashboard.', 'View saved to the dashboard.')); } });
          }, { tom: 'primario', ic: 'check', f: 'confirmar-gravar' })] });
      }

      /* ---------- exportação registrada (CSV com ; e BOM, planilha em XML) ---------- */
      function matriz(cfg, ctx, ordem) {
        const meds = cfg.tipo === 'meta' ? ['fat', 'meta', 'ating'] : cfg.valores;
        const res = consultar({ ...cfg, valores: meds }, ctx), { ls } = ordenar(cfg, res, ordem);
        const cab = [...res.dl.map(x => t(DIM[x])), ...(res.dc.length ? res.colunas.flatMap(kc => meds.map(m => res.rot(kc, res.dc) + ' · ' + t(MED[m].r))) : []), ...meds.map(m => (res.dc.length ? 'Total · ' : '') + t(MED[m].r))];
        const linha = kl => [...kl.split('|').map((x, i) => rotDim(res.dl[i], x)), ...(res.dc.length ? res.colunas.flatMap(kc => meds.map(m => res.v(kl, kc, m))) : []), ...meds.map(m => res.v(kl, null, m))];
        const total = [...(res.dl.length ? [t(P('Total geral', 'Grand total'))].concat(Array(res.dl.length - 1).fill('')) : []), ...(res.dc.length ? res.colunas.flatMap(kc => meds.map(m => res.vc(kc, m))) : []), ...meds.map(m => res.total(m))];
        return [cab, ...(res.dl.length ? ls.map(linha) : []), total];
      }
      function arquivoDe(cfg, ctx, ordem, formato) {
        const ls = matriz(cfg, ctx, ordem);
        if (formato === 'csv') {
          const cel = c => (c == null ? '' : typeof c === 'number' ? String(r2(c)).replace('.', L === 'en' ? '.' : ',') : /[;"\r\n]/.test(c) ? '"' + String(c).replace(/"/g, '""') + '"' : String(c));
          return '﻿' + ls.map(l => l.map(cel).join(';')).join('\r\n');
        }
        const cel = c => (typeof c === 'number' ? '<Cell><Data ss:Type="Number">' + r2(c) + '</Data></Cell>' : '<Cell><Data ss:Type="String">' + esc(c == null ? '' : c) + '</Data></Cell>');
        return '<?xml version="1.0" encoding="UTF-8"?>\n<?mso-application progid="Excel.Sheet"?>\n<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="BI"><Table>'
          + ls.map(l => '<Row>' + l.map(cel).join('') + '</Row>').join('') + '</Table></Worksheet></Workbook>';
      }
      function baixar(nome, conteudo, tipo) {
        try {
          const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
          const a = h('a', { href: url, download: nome });
          document.body.append(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1500);
        } catch (er) { /* navegador sem Blob: a exportação já foi registrada */ }
      }
      function exportar(d, v, cfg, ctx, lv) {
        let formato = 'csv';
        const chips = ui.chips({ rotulo: P('Formato', 'Format'), valor: formato, opcoes: [{ valor: 'csv', texto: 'CSV' }, { valor: 'xls', texto: P('Planilha (XML)', 'Spreadsheet (XML)') }], aoMudar: x => { formato = x; } });
        [...chips.children].forEach((b, i) => b.setAttribute('data-f', 'fmt-' + ['csv', 'xls'][i]));
        const slug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
        ui.modal({ titulo: P('Exportar o visual', 'Export the visual'), icone: 'download', largura: 'p', classe: 'biv',
          corpo: h('div', { class: 'bv-form' }, h('p', null, h('b', null, t(v.titulo))), chips,
            h('p', { class: 'bv-nota' }, P('O arquivo sai com o período, os filtros, a exploração e a ordenação da tela. A exportação fica registrada na auditoria com a pessoa, o dashboard e os filtros, antes de o arquivo ser gerado.', 'The file carries the period, the filters, the exploration and the sorting on screen. The export is logged in the audit trail with the person, the dashboard and the filters before the file is generated.'))),
          acoes: ctl => [btn(P('Cancelar', 'Cancel'), () => ctl.fechar(), { tom: 'fantasma' }), btn(P('Exportar', 'Export'), () => {
            ctl.fechar();
            const csv = formato === 'csv', nome = slug(t(d.nome)) + '-' + slug(t(v.titulo)) + (csv ? '.csv' : '.xml');
            ui.backend({ titulo: csv ? P('Exportar visual em CSV', 'Export visual as CSV') : P('Exportar visual em planilha', 'Export visual as a spreadsheet'), subtitulo: t(d.nome) + ' · ' + t(v.titulo), escrita: 'create',
              passos: [S('api', P('Recebe o pedido com o período, os filtros, a exploração e a ordenação da tela', 'Receives the request with the period, filters, exploration and sorting on screen'), 30),
                S('regra', P('Confere quem pode exportar: quem monta dashboards', 'Checks who can export: dashboard builders'), 15),
                S('sql', P('Registra a exportação na auditoria antes de gerar o arquivo', 'Logs the export in the audit trail before generating the file'), 25),
                S('arquivo', csv ? P('Gera o arquivo CSV', 'Generates the CSV file') : P('Gera a planilha', 'Generates the spreadsheet'), 60)],
              resumo: P('Exportação registrada na auditoria. Arquivo gerado: ' + nome, 'Export logged in the audit trail. File generated: ' + nome),
              aoConcluir: r => {
                if (!r.ok) return;
                db.exportacoes.unshift({ dt: Date.now(), quem: quem(), dash: d.nome, visual: v.titulo, formato: csv ? 'CSV' : 'XML', filtros: copia(ctx.filtros.filter(f => f.valores.length)) });
                baixar(nome, arquivoDe(cfg, ctx, lv.ordem[v.id], formato), csv ? 'text/csv;charset=utf-8' : 'application/vnd.ms-excel');
                ui.toast(P('Arquivo gerado: ' + nome, 'File generated: ' + nome));
              } });
          }, { tom: 'primario', ic: 'download', f: 'exp-ok' })] });
      }

      /* ---------- metas no próprio dashboard: lápis do cartão e painel de metas ---------- */
      function gravarMetas(muds, motivo, aoOk) {
        const um = muds.length === 1;
        ui.backend({ titulo: P('Salvar metas', 'Save targets'), subtitulo: um ? VEND[muds[0].vend].nome + ' · ' + mesAno(muds[0].ab) : t(P(muds.length + ' metas alteradas', muds.length + ' targets changed')), escrita: 'update',
          passos: [S('api', P('Recebe as metas alteradas', 'Receives the changed targets'), 30),
            S('regra', P('Confere quem ajusta as metas deste dashboard', 'Checks who adjusts the targets of this dashboard'), 15),
            S('sql', P('Grava as metas e o histórico: antes, depois, quem e o motivo', 'Writes the targets and the history: before, after, who and the reason'), 45),
            S('regra', P('Os dashboards que usam estas metas passam a mostrar o novo valor', 'Dashboards that use these targets now show the new amount'), 10)],
          resumo: P('Metas salvas. Os dashboards que utilizam estas metas passam a exibir os novos valores.', 'Targets saved. Dashboards that use these targets now show the new amounts.'),
          aoConcluir: r => {
            if (!r.ok) return;
            muds.forEach(x => { db.metas[x.vend][x.ab] = x.para; db.metasHist.unshift({ dt: Date.now(), quem: quem(), vend: x.vend, ab: x.ab, de: x.de, para: x.para, motivo }); });
            db.metasEm = Date.now();
            if (aoOk) aoOk();
            repintar('metas');
            ui.toast(P('Metas salvas.', 'Targets saved.'));
          } });
      }
      function editarMeta(d, ctx) {
        const A = Math.floor(db.hAb / 12);
        const fv0 = ctx.filtros.find(f => f.campo === 'vendedor' && f.valores.length && f.modo !== 'excluir');
        let vend = fv0 ? fv0.valores[0] : VENDEDORES[0].id, mes = db.hAb % 12;
        const abDe = m => A * 12 + m;
        const realizado = (vd, ab) => db.fatos.filter(f => f.ab === ab && CLI[f.cli].vend === vd).reduce((s, f) => s + f.fat, 0);
        const erro = h('p', { class: 'bv-erro', role: 'alert' }), prev = h('p', { class: 'bv-nota', role: 'status' });
        const valor = comF(ui.campo({ rotulo: P('Meta do mês (R$)', 'Monthly target (R$)'), valor: fmt.num(db.metas[vend][abDe(mes)] || 0, 2), aoMudar: () => previa() }), 'meta-valor');
        const previa = () => { const x = parseValor(valor.input.value, L), real = realizado(vend, abDe(mes)); prev.textContent = t(P('Realizado do mês: ', 'Month actual: ')) + fv('fat', real) + (x ? t(P('; com esta meta, ', '; with this target, ')) + fmt.num(real / x * 100, 1) + t(P('% atingido', '% achieved')) : ''); };
        const recarregar = () => { valor.input.value = fmt.num(db.metas[vend][abDe(mes)] || 0, 2); erro.textContent = ''; previa(); };
        const selV = comF(ui.select({ rotulo: P('Vendedor', 'Sales rep'), valor: vend, opcoes: VENDEDORES.map(x => ({ valor: x.id, texto: x.nome })), aoMudar: x => { vend = x; recarregar(); } }), 'meta-vendedor');
        const selM = comF(ui.select({ rotulo: P('Mês', 'Month'), valor: String(mes), opcoes: MESES.map((x, i) => ({ valor: String(i), texto: x + '/' + String(A).slice(2) })), aoMudar: x => { mes = +x; recarregar(); } }), 'meta-mes');
        const cresc = comF(ui.campo({ rotulo: P('Crescimento sobre o mesmo mês do ano anterior (%)', 'Growth over the same month last year (%)'), valor: '10' }), 'meta-pct');
        const motivo = comF(ui.campo({ rotulo: P('Motivo da alteração (opcional)', 'Reason for the change (optional)') }), 'meta-motivo');
        previa();
        ui.modal({ titulo: P('Ajustar a meta', 'Adjust the target'), icone: IC.target, largura: 540, classe: 'biv',
          corpo: h('div', { class: 'bv-form' }, h('div', { class: 'bv-linha' }, selV, selM), valor,
            h('div', { class: 'bv-linha' }, btn(P('Copiar do mês anterior', 'Copy from the previous month'), () => {
              if (!mes) { erro.textContent = t(P('Janeiro não tem mês anterior no mesmo ano.', 'January has no previous month in the same year.')); return; }
              valor.input.value = fmt.num(db.metas[vend][abDe(mes - 1)] || 0, 2); erro.textContent = ''; previa();
            }, { f: 'meta-copiar', tom: 'fantasma', ic: 'copy' })),
            h('div', { class: 'bv-linha' }, cresc, btn(P('Aplicar crescimento', 'Apply growth'), () => {
              const g = parseValor(cresc.input.value, L);
              if (g == null || g < -100 || g > 1000) { erro.textContent = t(P('Informe o percentual de crescimento entre -100 e 1.000.', 'Enter a growth percentage between -100 and 1,000.')); return; }
              valor.input.value = fmt.num(r2(realizado(vend, abDe(mes) - 12) * (1 + g / 100)), 2); erro.textContent = ''; previa();
            }, { f: 'meta-crescer', tom: 'fantasma' })),
            prev, motivo, erro,
            h('p', { class: 'bv-nota' }, P('A meta é a mesma em todos os dashboards que a utilizam. A meta da equipe é a soma das pessoas.', 'The target is the same in every dashboard that uses it. The team target is the sum of the people.'))),
          acoes: ctl => [btn(P('Painel de metas', 'Targets panel'), () => { ctl.fechar(); painelMetas(d); }, { tom: 'fantasma', ic: 'table', f: 'abrir-painel-metas' }), btn(P('Cancelar', 'Cancel'), () => ctl.fechar(), { tom: 'fantasma' }), btn(P('Salvar meta', 'Save target'), () => {
            const x = parseValor(valor.input.value, L);
            if (x == null || x < 0 || x > 999999999.99) { erro.textContent = t(P('O valor digitado não é válido: informe um número entre 0 e 999.999.999,99.', 'The amount entered is not valid: enter a number between 0 and 999,999,999.99.')); valor.input.setAttribute('aria-invalid', 'true'); valor.input.focus(); return; }
            const ab = abDe(mes), de = db.metas[vend][ab] || 0;
            if (r2(x) === de) { ui.toast(P('Nenhuma alteração pendente.', 'No pending change.'), 'info'); return; }
            gravarMetas([{ vend, ab, de, para: r2(x) }], motivo.input.value.trim(), () => ctl.fechar());
          }, { tom: 'primario', ic: 'check', f: 'meta-salvar' })] });
      }
      function painelMetas(d) {
        const A = Math.floor(db.hAb / 12), ins = [];
        const erro = h('p', { class: 'bv-erro', role: 'alert' });
        const linha = vd => h('tr', null, h('th', { scope: 'row' }, vd.nome), MESES.map((x, m) => {
          const ab = A * 12 + m;
          const i = h('input', { class: 'bv-mi', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'data-f': 'mi-' + vd.id + '-' + m, 'aria-label': vd.nome + ' · ' + x + '/' + String(A).slice(2), value: fmt.num(db.metas[vd.id][ab] || 0, 2),
            oninput: ev => ev.currentTarget.removeAttribute('aria-invalid') });
          ins.push({ vend: vd.id, ab, i });
          return h('td', null, i);
        }), h('td', { class: 'bv-mono' }, fv('meta', MESES.reduce((s, _, m) => s + (db.metas[vd.id][A * 12 + m] || 0), 0))));
        const reaj = comF(ui.campo({ rotulo: P('% de reajuste', '% adjustment') }), 'metas-reajuste');
        const motivo = comF(ui.campo({ rotulo: P('Motivo da alteração (opcional)', 'Reason for the change (optional)') }), 'metas-motivo');
        const hist = db.metasHist.slice(0, 30);
        ui.painel({ titulo: P('Painel de metas ' + A, 'Targets panel ' + A),
          conteudo: h('div', { class: 'biv bv-form' },
            h('p', { class: 'bv-nota' }, P('Meta de faturamento por vendedor e mês. A meta da equipe é a soma das pessoas, e a alteração vale para todos os dashboards que usam esta meta.', 'Revenue target by sales rep and month. The team target is the sum of the people, and the change applies to every dashboard that uses this target.')),
            h('div', { class: 'bv-mg-w', tabindex: '0', role: 'region', 'aria-label': t(P('Grade de metas', 'Targets grid')) }, h('table', { class: 'bv-mg' },
              h('thead', null, h('tr', null, h('th', { scope: 'col' }, P('Vendedor', 'Sales rep')), MESES.map(x => h('th', { scope: 'col' }, x + '/' + String(A).slice(2))), h('th', { scope: 'col' }, P('Total do ano', 'Year total')))),
              h('tbody', null, VENDEDORES.map(linha)))),
            h('div', { class: 'bv-linha' }, reaj, btn(P('Aplicar % de reajuste a todas', 'Apply % adjustment to all'), () => {
              const g = parseValor(reaj.input.value, L);
              if (g == null || g < -100 || g > 1000) { erro.textContent = t(P('Informe o percentual de reajuste entre -100 e 1.000.', 'Enter an adjustment percentage between -100 and 1,000.')); return; }
              erro.textContent = '';
              ins.forEach(x => { const v0 = parseValor(x.i.value, L); if (v0 != null) x.i.value = fmt.num(r2(v0 * (1 + g / 100)), 2); });
            }, { f: 'metas-aplicar-reajuste', tom: 'fantasma' })),
            motivo, erro,
            h('h3', { class: 'ph-h3' }, P('Histórico', 'History')),
            hist.length ? h('div', { class: 'bv-hist' }, hist.map(x => h('div', { class: 'ph-lista-item' },
              h('div', { class: 'bv-linha' }, h('span', { class: 'bv-mono' }, fmt.dataHora(x.dt)), ui.badge(x.quem, 'neutro')),
              h('div', null, VEND[x.vend].nome + ' · ' + mesAno(x.ab) + ': ' + fv('meta', x.de) + t(P(' para ', ' to ')) + fv('meta', x.para)),
              x.motivo && h('div', { class: 'bv-nota' }, x.motivo)))) : h('p', { class: 'bv-nota' }, P('Nenhuma alteração registrada.', 'No change recorded.'))),
          acoes: ctl => [btn(P('Cancelar', 'Cancel'), () => ctl.fechar(), { tom: 'fantasma' }), btn(P('Salvar metas', 'Save targets'), () => {
            const muds = [];
            for (const x of ins) {
              const v0 = parseValor(x.i.value, L);
              if (v0 == null || v0 < 0 || v0 > 999999999.99) { x.i.setAttribute('aria-invalid', 'true'); erro.textContent = t(P('O valor digitado não é válido: informe um número entre 0 e 999.999.999,99.', 'The amount entered is not valid: enter a number between 0 and 999,999,999.99.')); x.i.focus(); return; }
              const de = db.metas[x.vend][x.ab] || 0;
              if (r2(v0) !== de) muds.push({ vend: x.vend, ab: x.ab, de, para: r2(v0) });
            }
            if (!muds.length) { ui.toast(P('Nenhuma alteração pendente.', 'No pending change.'), 'info'); return; }
            gravarMetas(muds, motivo.input.value.trim(), () => ctl.fechar());
          }, { tom: 'primario', ic: 'check', f: 'metas-salvar' })] });
      }

      /* ---------- acesso por dashboard e por pessoa (super admin) ---------- */
      function acessoDash(d) {
        let modo = d.acesso;
        const pes = copia(d.pessoas || {});
        const chips = ui.chips({ rotulo: P('Quem vê este dashboard', 'Who sees this dashboard'), valor: modo, opcoes: [{ valor: 'todos', texto: P('Todos do projeto', 'Everyone in the project') }, { valor: 'restrito', texto: P('Somente as pessoas liberadas', 'Only the people granted') }], aoMudar: v => { modo = v; } });
        [...chips.children].forEach((b, i) => b.setAttribute('data-f', 'acesso-' + ['todos', 'restrito'][i]));
        const tab = ui.tabela({ busca: false, rotulo: P('Pessoas do projeto', 'Project people'), linhas: MEMBROS, colunas: [
          { id: 'nome', rotulo: P('Pessoa', 'Person'), ordenavel: false, render: m => h('div', { class: 'bv-dnome' }, h('b', null, m.nome), h('small', null, m.setor)) },
          { id: 'ver', rotulo: P('Pode ver', 'Can view'), ordenavel: false, render: m => {
            const cur = pes[m.id] || (pes[m.id] = { ver: false, metas: false });
            const x = ui.marcar({ rotulo: P('Pode ver', 'Can view'), marcado: cur.ver, aoMudar: v => { cur.ver = v; } });
            x.input.setAttribute('data-f', 'ver-' + m.id); x.input.setAttribute('aria-label', t(P('Pode ver: ', 'Can view: ')) + m.nome);
            return x;
          } },
          { id: 'metas', rotulo: P('Ajusta metas', 'Adjusts targets'), ordenavel: false, render: m => {
            const cur = pes[m.id] || (pes[m.id] = { ver: false, metas: false });
            const x = ui.marcar({ rotulo: P('Ajusta metas', 'Adjusts targets'), marcado: cur.metas, aoMudar: v => { cur.metas = v; } });
            x.input.setAttribute('data-f', 'metas-' + m.id); x.input.setAttribute('aria-label', t(P('Ajusta metas: ', 'Adjusts targets: ')) + m.nome);
            return x;
          } },
        ] });
        ui.modal({ titulo: [P('Acesso ao dashboard: ', 'Dashboard access: '), d.nome], largura: 620, classe: 'biv',
          corpo: h('div', { class: 'bv-form' }, chips, tab, h('p', { class: 'bv-nota' }, P('Quem monta dashboards e o super admin veem todos. Ajustar metas vale só para as metas usadas neste dashboard e inclui a visualização.', 'Dashboard builders and the super admin see all of them. Adjusting targets applies only to the targets used in this dashboard and includes viewing.'))),
          acoes: ctl => [btn(P('Cancelar', 'Cancel'), () => ctl.fechar(), { tom: 'fantasma' }), btn(P('Salvar acesso', 'Save access'), () => {
            Object.values(pes).forEach(x => { if (x.metas) x.ver = true; });
            ui.backend({ titulo: P('Salvar o acesso ao dashboard', 'Save dashboard access'), subtitulo: t(d.nome), escrita: 'update',
              passos: [S('api', P('Recebe o acesso escolhido', 'Receives the chosen access'), 30),
                S('regra', P('Somente o super admin libera o acesso', 'Only the super admin grants access'), 10),
                S('sql', P('Grava as pessoas liberadas e quem ajusta as metas', 'Writes the people granted and who adjusts the targets'), 35),
                S('sql', P('Registra a alteração na auditoria', 'Logs the change in the audit trail'), 20)],
              resumo: P('Acesso salvo. Quem não foi liberado não encontra o dashboard.', 'Access saved. People not granted do not find the dashboard.'),
              aoConcluir: r => { if (!r.ok) return; d.acesso = modo; d.pessoas = pes; ctl.fechar(); repintar('acesso'); ui.toast(P('Acesso salvo.', 'Access saved.')); } });
          }, { tom: 'primario', ic: 'check', f: 'acesso-salvar' })] });
      }

      /* ---------- montagem do dashboard ---------- */
      const sujo = () => !!E.rasc && JSON.stringify(E.rasc) !== E.rascOrig;
      let sujoEl = null, campoNome = null, campoIa = null;
      const avisoSujo = () => { if (sujoEl) sujoEl.hidden = !sujo(); };
      function novoDash() { E.rasc = { id: null, nome: '', descricao: '', periodo: 'ano_atual', periodoLib: true, filtros: [], visuais: [], acesso: 'restrito', pessoas: {} }; iniciarMontagem(); }
      function editarDash(d) { E.rasc = copia(d); iniciarMontagem(); }
      function iniciarMontagem() { E.rascOrig = JSON.stringify(E.rasc); E.ia = { texto: '', fase: 'livre' }; E.mtd = null; E.vista = 'montar'; repintar('nome'); }
      function sairDaMontagem() { const id = E.rasc && E.rasc.id; E.rasc = null; E.ia = null; E.mtd = null; E.vista = id ? 'ver' : 'lista'; repintar(id ? 'editar' : 'novo'); }
      function cancelarMontagem() {
        if (!sujo()) { sairDaMontagem(); return; }
        ui.modal({ titulo: P('Descartar as alterações?', 'Discard the changes?'), largura: 'p', classe: 'biv', corpo: h('p', null, P('Há alterações não salvas nesta montagem. Elas serão descartadas.', 'This draft has unsaved changes. They will be discarded.')),
          acoes: ctl => [btn(P('Continuar montando', 'Keep building'), () => ctl.fechar(), { tom: 'fantasma' }), btn(P('Descartar', 'Discard'), () => { ctl.fechar(); sairDaMontagem(); }, { tom: 'perigo', f: 'descartar' })] });
      }
      function salvarDash() {
        const r = E.rasc;
        if (!String(t(r.nome) || '').trim()) { campoNome.erro(P('Informe o nome do dashboard.', 'Enter the dashboard name.')); campoNome.input.focus(); return; }
        if (!r.visuais.length) { ui.toast(P('Inclua ao menos um visual antes de salvar.', 'Add at least one visual before saving.'), 'erro'); return; }
        const novo = !r.id;
        ui.backend({ titulo: novo ? P('Criar o dashboard', 'Create the dashboard') : P('Salvar o dashboard', 'Save the dashboard'), subtitulo: t(r.nome), escrita: novo ? 'create' : 'update',
          passos: [...passosGravar(),
            S('regra', P('Valida cada visual: campos do catálogo, áreas, larguras e filtros', 'Validates each visual: catalog fields, areas, widths and filters'), 20),
            S('sql', P('Grava o dashboard e a nova versão', 'Writes the dashboard and the new version'), 45),
            novo ? S('sql', P('Nasce com acesso restrito: só quem monta vê até a liberação', 'Starts with restricted access: only builders see it until access is granted'), 15) : S('sql', P('Registra a alteração no histórico', 'Logs the change in the history'), 20)],
          resumo: novo ? P('Dashboard criado.', 'Dashboard created.') : P('Dashboard salvo.', 'Dashboard saved.'),
          aoConcluir: res => {
            if (!res.ok) return;
            const d = copia(r);
            if (novo) Object.assign(d, { id: 'd' + (++db.seq), aberturas: 0, pessoas90: 0, ultima: null, versao: 1 }); else d.versao = (d.versao || 1) + 1;
            Object.assign(d, { atualizadoEm: Date.now(), atualizadoPor: quem() });
            const i = db.dash.findIndex(x => x.id === d.id);
            if (i >= 0) db.dash[i] = d; else db.dash.push(d);
            delete E.lv[d.id];
            E.rasc = null; E.ia = null; E.mtd = null; E.dashId = d.id; E.vista = 'ver';
            repintar('editar');
            ui.toast(novo ? P('Dashboard criado.', 'Dashboard created.') : P('Dashboard salvo.', 'Dashboard saved.'));
          } });
      }
      function telaMontar(p) {
        const r = E.rasc, ctx = contexto(r, null);
        campoNome = comF(ui.campo({ rotulo: P('Nome do dashboard', 'Dashboard name'), valor: t(r.nome), obrigatorio: true, aoMudar: v => { r.nome = v; avisoSujo(); } }), 'nome');
        const desc = comF(ui.campo({ tipo: 'area', linhas: 2, rotulo: P('Descrição', 'Description'), valor: t(r.descricao), aoMudar: v => { r.descricao = v; avisoSujo(); } }), 'descricao');
        const per = comF(ui.select({ rotulo: P('Período da página', 'Page period'), valor: r.periodo, opcoes: PERIODOS.map(([v, x]) => ({ valor: v, texto: x })), aoMudar: v => { r.periodo = v; repintar('periodo-pag'); } }), 'periodo-pag');
        const lib = comF(ui.marcar({ rotulo: P('Período liberado ao leitor', 'Period open to the reader'), marcado: r.periodoLib, alternar: true, aoMudar: v => { r.periodoLib = v; avisoSujo(); } }), 'periodo-lib');
        const livres = Object.keys(DIM).filter(k => !r.filtros.some(f => f.campo === k));
        const addF = ui.select({ ariaLabel: P('Incluir filtro da página', 'Add a page filter'), vazio: P('Incluir filtro da página', 'Add a page filter'), opcoes: livres.map(k => ({ valor: k, texto: DIM[k] })),
          aoMudar: v => { if (!v) return; const f = { campo: v, valores: [], lib: true, modo: 'incluir' }; r.filtros.push(f); repintar('pf-valores-' + v); } });
        addF.setAttribute('data-f', 'add-filtro');
        const pf = f => h('div', { class: 'bv-pf' }, h('b', null, DIM[f.campo]), h('span', null, ': ' + resumoValores(f.campo, f)),
          btnIc('filtro', t(P('Escolher os valores de ', 'Choose the values of ')) + t(DIM[f.campo]), () => escolherValores(f.campo, f.valores, { modo: f.modo || 'incluir', aoAplicar: (vals, modo) => { f.valores = vals; f.modo = modo; repintar('pf-valores-' + f.campo); } }), 'pf-valores-' + f.campo),
          comF(ui.marcar({ rotulo: P('Liberado ao leitor', 'Open to the reader'), marcado: f.lib, alternar: true, aoMudar: v => { f.lib = v; avisoSujo(); } }), 'pf-lib-' + f.campo),
          btnIc('fechar', t(P('Remover o filtro ', 'Remove the filter ')) + t(DIM[f.campo]), () => { r.filtros = r.filtros.filter(x => x !== f); repintar('add-filtro'); }, 'pf-tirar-' + f.campo));
        sujoEl = h('span', { class: 'bv-sujo', role: 'status', hidden: !sujo() }, P('Alterações não salvas', 'Unsaved changes'));
        p.append(
          h('div', { class: 'bv-linha' }, h('h2', { class: 'bv-titulo' }, r.id ? P('Editar dashboard', 'Edit dashboard') : P('Novo dashboard', 'New dashboard')), h('span', { class: 'bv-nota' }, P('Rascunho: nada é gravado até o Salvar dashboard.', 'Draft: nothing is saved until Save dashboard.'))),
          barraIa(),
          h('div', { class: 'bv-mcab' }, campoNome, desc, h('div', { class: 'bv-form' }, per, lib)),
          h('div', { class: 'bv-pfs', role: 'group', 'aria-label': t(P('Filtros da página', 'Page filters')) }, h('span', { class: 'bv-grupo' }, P('Filtros da página', 'Page filters')), r.filtros.map(pf), addF),
          h('div', { class: 'bv-gal', role: 'group', 'aria-label': t(P('Incluir visual', 'Add a visual')) }, h('span', { class: 'r' }, P('Incluir visual', 'Add a visual')),
            Object.keys(TIPOS).map(k => btn(TIPOS[k].r, () => incluirVisual(k), { ic: TIPOS[k].ic, f: 'add-' + k }))),
          r.visuais.length ? h('div', { class: 'bv-grade-w' }, h('div', { class: 'bv-grade' }, r.visuais.map((v, i) => cartaoMontagem(v, i, ctx))))
            : ui.vazio({ icone: 'layout-dashboard', titulo: P('Nenhum visual ainda.', 'No visual yet.'), texto: P('Escolha um tipo em Incluir visual ou escreva o pedido para a IA montar o rascunho.', 'Pick a type in Add a visual or write the request for the AI to build the draft.') }),
          h('div', { class: 'bv-rodape' }, sujoEl, btn(P('Cancelar', 'Cancel'), cancelarMontagem, { f: 'cancelar', tom: 'fantasma' }), btn(P('Salvar dashboard', 'Save dashboard'), salvarDash, { tom: 'primario', ic: 'check', f: 'salvar' })));
      }
      function cartaoMontagem(v, i, ctx) {
        const n = E.rasc.visuais.length;
        const larg = ui.select({ ariaLabel: P('Largura do visual', 'Visual width'), valor: String(v.largura),
          opcoes: [['4', P('Um terço da linha', 'One third of the row')], ['6', P('Metade da linha', 'Half of the row')], ['8', P('Dois terços da linha', 'Two thirds of the row')], ['12', P('Linha inteira', 'Full row')]].map(([x, tx]) => ({ valor: x, texto: tx })),
          aoMudar: x => { v.largura = +x; repintar('largura-' + v.id); } });
        larg.setAttribute('data-f', 'largura-' + v.id);
        const troca = dx => { const vs = E.rasc.visuais, j = i + dx; [vs[i], vs[j]] = [vs[j], vs[i]]; repintar((dx < 0 ? 'antes-' : 'depois-') + v.id); };
        const c = ui.cartao({ titulo: t(v.titulo) || t(TIPOS[v.tipo].r), icone: IC[TIPOS[v.tipo].ic] || TIPOS[v.tipo].ic, classe: 'bv-vis',
          acoes: [btn(P('Editar no montador', 'Edit in the builder'), () => abrirMontador(v), { f: 'montador-' + v.id, ic: 'pencil' }), larg,
            btnIc('seta-esq', P('Mover antes', 'Move earlier'), () => troca(-1), 'antes-' + v.id, { des: i === 0 }),
            btnIc('seta-dir', P('Mover depois', 'Move later'), () => troca(1), 'depois-' + v.id, { des: i === n - 1 }),
            btnIc('trash-2', P('Remover o visual', 'Remove the visual'), () => { E.rasc.visuais = E.rasc.visuais.filter(x => x !== v); repintar('add-tabela'); }, 'remover-' + v.id, { tom: 'perigo' })],
          conteudo: desenhar(v, ctx, {}) });
        c.setAttribute('data-v', v.id);
        c.style.setProperty('--span', String(v.largura || 12));
        return c;
      }
      function incluirVisual(tipo) {
        const id = 'v' + (Math.max(0, ...E.rasc.visuais.map(v => +String(v.id).slice(1) || 0)) + 1);
        E.mtd = { vid: id, cfg: V(id, tipo, '', copia(PADRAO[tipo])) };
        E.destinoDe = null; E.buscaCampo = ''; E.vista = 'montador';
        repintar('v-titulo');
      }
      function abrirMontador(v) { E.mtd = { vid: v.id, cfg: copia(v) }; E.destinoDe = null; E.buscaCampo = ''; E.vista = 'montador'; repintar('v-titulo'); }
      function ajustarTipo(cfg, tipo) {
        const de = cfg.tipo, z = TIPOS[tipo].z;
        cfg.tipo = tipo;
        if (tipo === 'meta') { cfg.linhas = []; cfg.colunas = []; cfg.valores = ['fat', 'meta']; return; }
        if (de === 'meta') cfg.valores = ['fat'];
        cfg.linhas = cfg.linhas.slice(0, z.linhas[1]); cfg.colunas = cfg.colunas.slice(0, z.colunas[1]); cfg.valores = cfg.valores.slice(0, z.valores[1]);
        if (z.linhas[0] && !cfg.linhas.length) cfg.linhas = ['mes'];
        if (tipo === 'combo' && cfg.valores.length < 2) { cfg.valores = cfg.valores.concat(['fat', 'mc'].filter(m => !cfg.valores.includes(m))).slice(0, 2); cfg.eixo2 = true; }
        if (!cfg.valores.length) cfg.valores = ['fat'];
        if (tipo === 'barras' && (!cfg.ordem || cfg.ordem === 'rotulo')) { cfg.ordem = 'valor_desc'; cfg.topN = cfg.topN || 10; }
      }
      function telaMontador(p) {
        const m = E.mtd, cfg = m.cfg, z = TIPOS[cfg.tipo].z, ctx = contexto(E.rasc, null);
        const marcarF = (rotulo, val, aoMudar, f) => comF(ui.marcar({ rotulo, marcado: !!val, aoMudar }), f);
        const opc = [
          comF(ui.campo({ rotulo: P('Título do visual', 'Visual title'), valor: t(cfg.titulo), placeholder: tituloAuto(cfg), aoMudar: v => { cfg.titulo = v; } }), 'v-titulo'),
          comF(ui.select({ rotulo: P('Tipo de visual', 'Visual type'), valor: cfg.tipo, opcoes: Object.keys(TIPOS).map(k => ({ valor: k, texto: TIPOS[k].r })), aoMudar: v => { ajustarTipo(cfg, v); repintar('v-tipo'); } }), 'v-tipo'),
        ];
        if (z.linhas[1] > 0) opc.push(
          comF(ui.select({ rotulo: P('Ordenação', 'Sort'), valor: cfg.ordem || 'rotulo', opcoes: [['rotulo', P('Pelo rótulo', 'By label')], ['valor_desc', P('Do maior para o menor', 'Largest first')], ['valor_asc', P('Do menor para o maior', 'Smallest first')]].map(([v, x]) => ({ valor: v, texto: x })), aoMudar: v => { cfg.ordem = v; repintar('v-ordem'); } }), 'v-ordem'),
          comF(ui.select({ rotulo: P('Linhas exibidas', 'Rows shown'), valor: String(cfg.topN || 0), opcoes: [['0', P('Todas', 'All')], ['5', '5'], ['8', '8'], ['10', '10'], ['20', '20']].map(([v, x]) => ({ valor: v, texto: x })), aoMudar: v => { cfg.topN = +v; repintar('v-topn'); } }), 'v-topn'));
        if (cfg.tipo === 'combo') opc.push(marcarF(P('Linha no segundo eixo', 'Line on the second axis'), cfg.eixo2, v => { cfg.eixo2 = v; repintar('v-eixo2'); }, 'v-eixo2'));
        if (cfg.tipo === 'tabela') opc.push(marcarF(P('% sobre o total', '% of total'), cfg.pct, v => { cfg.pct = v; repintar('v-pct'); }, 'v-pct'), marcarF(P('Permitir exploração pelo leitor', 'Let the reader explore'), cfg.explora, v => { cfg.explora = v; }, 'v-explora'));
        const pc = painelCampos(cfg, foco => repintar(foco)), falta = faltaNoVisual(cfg);
        const erroEl = h('p', { class: 'bv-erro', role: 'alert' });
        p.append(
          h('div', { class: 'bv-linha' }, h('h2', { class: 'bv-titulo' }, P('Montador do visual', 'Visual builder')), h('span', { class: 'bv-nota' }, t(P('Dashboard: ', 'Dashboard: ')) + (t(E.rasc.nome) || t(P('novo dashboard', 'new dashboard'))))),
          h('div', { class: 'bv-mopc' }, opc),
          h('div', { class: 'bv-mtd-w' }, h('div', { class: 'bv-mtd' }, pc.lista, pc.zonas,
            h('div', { class: 'bv-previa' }, h('span', { class: 'bv-grupo' }, P('Prévia com o período e os filtros da página', 'Preview with the page period and filters')), falta ? ui.aviso(falta, 'alerta') : desenhar(cfg, ctx, {}), erroEl))),
          h('div', { class: 'bv-rodape' }, btn(P('Cancelar', 'Cancel'), () => { E.mtd = null; E.vista = 'montar'; repintar('montador-' + m.vid); }, { f: 'mtd-cancelar', tom: 'fantasma', titulo: P('Volta à montagem do dashboard sem alterar o visual', 'Goes back to the dashboard draft without changing the visual') }),
            btn(P('Aplicar ao visual', 'Apply to the visual'), () => {
              const f = faltaNoVisual(cfg);
              if (f) { erroEl.textContent = t(f); return; }
              if (!String(t(cfg.titulo) || '').trim()) cfg.titulo = tituloAuto(cfg);
              const vs = E.rasc.visuais, i = vs.findIndex(x => x.id === m.vid);
              if (i >= 0) vs[i] = cfg; else vs.push(cfg);
              E.mtd = null; E.vista = 'montar';
              repintar('montador-' + cfg.id);
              ui.toast(P('Visual aplicado à montagem. Salve o dashboard para gravar.', 'Visual applied to the draft. Save the dashboard to keep it.'), 'info');
            }, { tom: 'primario', ic: 'check', f: 'mtd-aplicar', titulo: P('Aplica a montagem ao visual e volta à montagem do dashboard', 'Applies the setup to the visual and goes back to the dashboard draft') })));
      }

      /* ---------- montagem pela IA (simulada: pedidos reconhecidos, sem rede) ---------- */
      function interpretar(tx, ajuste) {
        const n = norm(tx), tem = (...ps) => ps.some(x => n.includes(x));
        const recorte = tem('regiao sul', 'south region', ' sul ', ' sul.', ' sul:') ? 'sul' : tem('grandes contas', 'key accounts') ? 'grandes' : null;
        if (ajuste) {
          const mud = [];
          if (tem('12 meses', '12 months')) mud.push('periodo');
          if (tem('ranking', 'maiores clientes', 'top 10', 'largest customers')) mud.push('ranking');
          if (tem('filtro', 'filter')) { if (tem(' uf', 'estado', 'state')) mud.push('f-uf'); if (tem('vendedor', 'sales rep')) mud.push('f-vendedor'); if (tem('linha', 'product line')) mud.push('f-linha'); }
          if (recorte) mud.push('r-' + recorte);
          if (recorte === 'sul' && !db.saber.some(x => x.chave === 'sul')) return { tipo: 'pergunta', modelo: 'ajuste', recorte, mud };
          return mud.length ? { tipo: 'ajuste', mud } : { tipo: 'nada' };
        }
        const modelo = recorte === 'sul' ? 'sul' : tem('visao geral', 'overview') ? 'visao' : tem(' meta', 'target', 'vendedores', 'sales reps') ? 'vendedores'
          : tem('mix', 'produto', 'product') ? 'mix' : tem('ranking', 'cliente', 'customer') ? 'ranking' : tem('faturamento', 'revenue', 'vendas', 'sales', ' ano', 'year') ? 'visao' : null;
        if (!modelo) return { tipo: 'pergunta', modelo: null };
        if (recorte === 'sul' && !db.saber.some(x => x.chave === 'sul')) return { tipo: 'pergunta', modelo, recorte };
        return { tipo: 'montagem', modelo, recorte };
      }
      function aplicarRecorte(r, recorte, res) {
        if (recorte === 'grandes') { r.filtros = r.filtros.filter(f => f.campo !== 'segmento').concat([{ campo: 'segmento', valores: ['industria'], lib: true, modo: 'incluir' }]); res.definicao = P('Usou a definição do departamento: grandes contas são os clientes do segmento Indústria.', 'Used the department definition: key accounts are the customers in the Industry segment.'); }
        if (recorte === 'sul') {
          if (res.semRecorte) { res.naoAtendidas.push(P('O recorte "região Sul" não foi aplicado: o dashboard considera todas as UFs.', 'The "South region" slice was not applied: the dashboard takes every state.')); return; }
          r.filtros = r.filtros.filter(f => f.campo !== 'uf').concat([{ campo: 'uf', valores: ['PR', 'RS', 'SC'], lib: true, modo: 'incluir' }]);
          if (!res.aprendeu) res.definicao = P('Usou a definição do departamento: região Sul são as UFs PR, SC e RS.', 'Used the department definition: the South region is the states PR, SC and RS.');
        }
      }
      function aplicarPlano(plano) {
        const ia = E.ia, r = E.rasc;
        if (plano.tipo === 'pergunta') { ia.fase = 'pergunta'; ia.plano = plano; repintar('ia-op-0'); return; }
        ia.antes = JSON.stringify(r);
        const res = { naoAtendidas: [], ajustes: [], aprendeu: !!plano.aprendeu, semRecorte: !!plano.semRecorte };
        if (plano.tipo === 'nada') res.nada = true;
        else if (plano.tipo === 'ajuste') {
          const prox = () => 'v' + (Math.max(0, ...r.visuais.map(v => +String(v.id).slice(1) || 0)) + 1);
          plano.mud.forEach(x => {
            if (x === 'periodo') { r.periodo = 'ultimos_12'; res.ajustes.push(P('Período da página: últimos 12 meses.', 'Page period: last 12 months.')); }
            if (x === 'ranking') { r.visuais.push(V(prox(), 'barras', P('10 maiores clientes', 'Top 10 customers'), { linhas: ['cliente'], valores: ['fat'], ordem: 'valor_desc', topN: 10 })); res.ajustes.push(P('Visual incluído: 10 maiores clientes, em barras horizontais.', 'Visual added: top 10 customers, in horizontal bars.')); }
            if (x.startsWith('f-')) { const c = x.slice(2); if (!r.filtros.some(f => f.campo === c)) r.filtros.push(PF(c)); res.ajustes.push(P('Filtro da página: ' + DIM[c].pt + ', liberado ao leitor.', 'Page filter: ' + DIM[c].en + ', open to the reader.')); }
            if (x.startsWith('r-')) { aplicarRecorte(r, x.slice(2), res); if (!res.semRecorte) res.ajustes.push(x === 'r-sul' ? P('Filtro da página: UF = PR, RS e SC (região Sul).', 'Page filter: state = PR, RS and SC (South region).') : P('Filtro da página: segmento Indústria (grandes contas).', 'Page filter: Industry segment (key accounts).')); }
          });
        } else {
          const md = MODELOS[plano.modelo]();
          Object.assign(r, { visuais: md.visuais, periodo: md.periodo, periodoLib: true, filtros: md.filtros });
          if (!String(t(r.nome) || '').trim()) r.nome = md.nome;
          if (!String(t(r.descricao) || '').trim()) r.descricao = md.descricao;
          res.modelo = plano.modelo;
          if (plano.recorte) aplicarRecorte(r, plano.recorte, res);
        }
        ia.res = res; ia.fase = 'resultado';
        repintar('ia-res');
      }
      function pedirIa(texto) {
        const ia = E.ia;
        if (texto != null) ia.texto = texto;
        const tx = String(ia.texto || '').trim();
        if (!tx) { campoIa.erro(P('Escreva o pedido ou escolha um pedido pronto.', 'Write the request or pick a ready request.')); campoIa.input.focus(); return; }
        if (DADO_PESSOAL.test(tx)) { campoIa.erro(P('O pedido não deve conter CPF, CNPJ, e-mail, telefone ou endereço.', 'The request must not contain tax IDs, emails, phone numbers or addresses.')); campoIa.input.focus(); return; }
        const ajuste = E.rasc.visuais.length > 0, plano = interpretar(tx, ajuste);
        ui.backend({ titulo: ajuste ? P('Ajustar o dashboard com a IA', 'Adjust the dashboard with the AI') : P('Montar o dashboard com a IA', 'Build the dashboard with the AI'), subtitulo: tx.length > 90 ? tx.slice(0, 88) + '...' : tx, velocidade: 1.4,
          passos: [
            S('api', P('Recebe o pedido escrito', 'Receives the written request'), 30),
            S('regra', P('Confere quem pode montar e o limite de uso da IA', 'Checks who can build and the AI usage limit'), 15),
            S('ia', P('Envia o pedido com o catálogo de campos, as regras e o conhecimento do departamento; nenhum dado de venda sai do hub', 'Sends the request with the field catalog, the rules and the department knowledge; no sales data leaves the hub'), 2400),
            S('regra', P('Converte o rascunho e confere cada campo, filtro e período no catálogo', 'Converts the draft and checks every field, filter and period against the catalog'), 40),
            plano.tipo === 'pergunta' && S('regra', P('Falta uma definição: prepara uma pergunta curta com opções', 'A definition is missing: prepares a short question with options'), 10),
          ],
          resumo: plano.tipo === 'pergunta' ? P('A IA precisa de uma definição antes de montar. Responda à pergunta na barra da IA.', 'The AI needs a definition before building. Answer the question in the AI bar.') : P('Rascunho pronto. Confira e clique em Salvar dashboard para gravar.', 'Draft ready. Check it and click Save dashboard to keep it.'),
          aoConcluir: res => { if (res.ok) aplicarPlano(plano); } });
      }
      function responder(i) {
        const pl = E.ia.plano;
        if (!pl.modelo) { aplicarPlano({ tipo: 'montagem', modelo: ['visao', 'ranking', 'vendedores', 'mix'][i], recorte: pl.recorte }); return; }
        const aprendeu = i === 0;
        if (aprendeu) {
          db.saber.unshift({ chave: 'sul', termo: P('Região Sul', 'South region'), def: P('UFs PR, SC e RS.', 'States PR, SC and RS.'), quem: quem(), dt: Date.now() });
          ui.toast(P('Definição guardada para o departamento.', 'Definition kept for the department.'));
        }
        aplicarPlano(pl.modelo === 'ajuste' ? { tipo: 'ajuste', mud: pl.mud, aprendeu, semRecorte: !aprendeu } : { tipo: 'montagem', modelo: pl.modelo, recorte: 'sul', aprendeu, semRecorte: !aprendeu });
      }
      function desfazerIa() {
        const ia = E.ia;
        E.rasc = JSON.parse(ia.antes);
        Object.assign(ia, { antes: null, fase: 'livre', res: null });
        repintar('ia-texto');
        ui.toast(P('A montagem da IA foi desfeita.', 'The AI build was undone.'), 'info');
      }
      function barraIa() {
        const ia = E.ia || (E.ia = { texto: '', fase: 'livre' }), r = E.rasc, ajuste = r.visuais.length > 0;
        campoIa = comF(ui.campo({ tipo: 'area', linhas: 2, rotulo: P('Pedido', 'Request'), valor: ia.texto,
          placeholder: P('Descreva o dashboard: visuais, medidas, filtros e período. Exemplo: faturamento por mês em colunas e ranking dos 10 maiores clientes no ano atual.', 'Describe the dashboard: visuals, measures, filters and period. Example: revenue by month as columns and a ranking of the top 10 customers in the current year.'),
          aoMudar: v => { ia.texto = v; } }), 'ia-texto');
        const prontos = (ajuste ? AJUSTES : PRONTOS).map(x => btn(x.r, () => pedirIa(t(x.tx || x.r)), { f: 'ia-pronto-' + x.id, tom: 'fantasma' }));
        let caixa = null;
        if (ia.fase === 'pergunta') {
          const pl = ia.plano;
          const ops = pl.modelo ? [P('UFs PR, SC e RS', 'States PR, SC and RS'), P('Montar sem o recorte', 'Build without the slice')] : PRONTOS.slice(0, 4).map(x => x.r);
          caixa = h('div', { class: 'bv-ia-caixa', role: 'group', 'aria-label': t(P('Pergunta da IA', 'Question from the AI')) },
            h('b', null, pl.modelo ? P('O pedido cita "região Sul", e o catálogo não tem um campo de região. Como o departamento define a região Sul?', 'The request mentions "South region", and the catalog has no region field. How does the department define the South region?')
              : P('Não ficou claro o que medir neste pedido. Qual é o ponto de partida?', 'It is not clear what to measure in this request. What is the starting point?')),
            h('div', { class: 'bv-ia-acoes' }, ops.map((o, i) => btn(o, () => responder(i), { f: 'ia-op-' + i, tom: i ? 'fantasma' : 'primario' }))),
            pl.modelo && h('p', { class: 'bv-nota' }, P('A escolha fica guardada como definição do departamento, e a IA não pergunta de novo.', 'The choice is kept as a department definition, and the AI does not ask again.')));
        } else if (ia.fase === 'resultado' && ia.res) {
          const res = ia.res;
          const itens = res.nada ? [] : res.ajustes.length ? res.ajustes.map(x => t(x)) : [
            ...r.visuais.map(v => t(TIPOS[v.tipo].r) + ': ' + t(v.titulo)),
            t(P('Período: ', 'Period: ')) + nomePer(r.periodo) + (r.periodoLib ? t(P(', liberado ao leitor', ', open to the reader')) : ''),
            r.filtros.length && t(P('Filtros da página: ', 'Page filters: ')) + r.filtros.map(f => t(DIM[f.campo]) + (f.valores.length ? ' = ' + resumoValores(f.campo, f) : '') + (f.lib ? t(P(', liberado ao leitor', ', open to the reader')) : '')).join('; '),
          ].filter(Boolean);
          caixa = h('div', { class: 'bv-ia-caixa', 'data-f': 'ia-res', tabindex: '-1' },
            h('b', null, res.nada ? P('Nenhuma alteração identificada no pedido. Reescreva com o visual, a medida, o filtro ou o período.', 'No change identified in the request. Rewrite it with the visual, the measure, the filter or the period.') : P('Rascunho montado pela IA', 'Draft built by the AI')),
            itens.length > 0 && h('ul', null, itens.map(x => h('li', null, x))),
            res.aprendeu && ui.aviso(P('Definição guardada para o departamento: região Sul são as UFs PR, SC e RS. Nos próximos pedidos, a IA usa esta definição sem perguntar.', 'Definition kept for the department: the South region is the states PR, SC and RS. In the next requests, the AI uses this definition without asking.'), 'ok'),
            res.definicao && ui.aviso(res.definicao, 'info'),
            res.naoAtendidas.length > 0 && ui.aviso([h('b', null, P('Partes não atendidas. ', 'Parts not met. ')), res.naoAtendidas.map(x => t(x)).join(' ')], 'alerta'),
            !res.nada && h('p', { class: 'bv-nota' }, P('Confira os campos, os filtros e o período e clique em Salvar dashboard para gravar.', 'Check the fields, the filters and the period and click Save dashboard to keep it.')));
        }
        return h('section', { class: 'bv-ia', 'aria-label': t(P('Montagem pela IA', 'AI-assisted building')) },
          h('div', { class: 'bv-ia-cab' }, ic('ia'), h('b', null, P('Montagem pela IA', 'AI-assisted building')), ui.badge(P('Rascunho', 'Draft'), 'info'), h('span', { class: 'bv-nota' }, P('Nada é salvo até o clique em Salvar dashboard.', 'Nothing is saved until Save dashboard is clicked.'))),
          campoIa,
          h('div', { class: 'bv-ia-acoes' }, btn(ajuste ? P('Ajustar com IA', 'Adjust with AI') : P('Montar com IA', 'Build with AI'), () => pedirIa(), { tom: 'primario', ic: 'ia', f: 'ia-montar' }),
            ia.antes && btn(P('Desfazer a montagem da IA', 'Undo the AI build'), desfazerIa, { f: 'ia-desfazer', ic: 'rotate-ccw', tom: 'fantasma' })),
          h('div', { class: 'bv-ia-acoes', role: 'group', 'aria-label': t(ajuste ? P('Ajustes prontos', 'Ready adjustments') : P('Pedidos prontos', 'Ready requests')) }, h('span', { class: 'r' }, ajuste ? P('Ajustes prontos', 'Ready adjustments') : P('Pedidos prontos', 'Ready requests')), prontos),
          caixa,
          h('p', { class: 'bv-nota' }, P('A IA recebe o catálogo de campos, as regras, o conhecimento do departamento e o texto do pedido. Nenhum dado de venda sai do hub. Não informe CPF, CNPJ, e-mail, telefone ou endereço.', 'The AI receives the field catalog, the rules, the department knowledge and the request text. No sales data leaves the hub. Do not enter tax IDs, emails, phone numbers or addresses.')));
      }


      /* ---------- casca: as três abas do sistema ---------- */
      function telaDashboards(pn) {
        if (E.vista === 'ver') return telaLeitor(pn);
        if (E.vista === 'montar' && E.rasc) return telaMontar(pn);
        if (E.vista === 'montador' && E.rasc && E.mtd) return telaMontador(pn);
        E.vista = 'lista';
        return telaLista(pn);
      }
      const raiz = h('div', { class: 'biv bv-raiz' });
      el.append(raiz);
      let abas = null, statusEl = null;
      const rotuloSituacao = () => {
        const s = sit(), mesmoDia = new Date(s.prox).toDateString() === new Date(s.ult).toDateString();
        return [h('span', { class: 'bv-ponto', 'aria-hidden': 'true' }), h('span', null, P('Dados atualizados em ', 'Data refreshed on ')), h('b', null, fmt.dataHora(s.ult)),
          h('span', null, t(P('· próxima atualização automática ', '· next automatic refresh ')) + (mesmoDia ? t(P('às ', 'at ')) + fmt.hora(s.prox) : t(P('em ', 'on ')) + fmt.dataHora(s.prox)))];
      };
      /* devolve o foco ao controle redesenhado; num campo de busca refeito a cada tecla, o cursor fica no fim do texto */
      function focar(foco) {
        const a = foco && raiz.querySelector('[data-f="' + foco + '"]');
        if (!a) return;
        a.focus();
        if (typeof a.setSelectionRange === 'function' && /^(text|search)$/.test(a.type || '')) { try { const n = String(a.value).length; a.setSelectionRange(n, n); } catch (er) { /* campo sem seleção de texto */ } }
      }
      function repintar(foco) { if (abas) abas.recarregar(); focar(foco); }
      function pintar(foco) {
        statusEl = h('span', { class: 'bv-carga', role: 'status', 'data-f': 'situacao' }, rotuloSituacao());
        const telas = [['dashboards', P('Dashboards', 'Dashboards'), 'layout-dashboard'], ehSuper() && ['config', P('Configuração', 'Settings'), 'settings'], ['ajuda', P('Ajuda', 'Help'), 'book-open']].filter(Boolean);
        abas = ui.abas({ chave: 'aba', rotulo: P('Seções do BI de Vendas', 'Sales BI sections'), acoes: statusEl,
          abas: telas.map(([id, rotulo, icn]) => ({ id, rotulo, icone: icn, montar: pn => {
            if (id === 'dashboards') telaDashboards(pn);
            else pn.append(ui.foraDaDemo({ titulo: rotulo }));
          } })) });
        abas.querySelector('[role="tablist"]').classList.add('bv-nav');
        /* clicar em Dashboards volta à lista (a montagem com alteração não salva continua aberta) */
        abas.querySelector('[data-aba-id="dashboards"]').addEventListener('click', () => {
          if (E.vista === 'lista' || ((E.vista === 'montar' || E.vista === 'montador') && sujo())) return;
          Object.assign(E, { vista: 'lista', explorando: null, rasc: null, mtd: null, ia: null });
          abas.recarregar();
        });
        raiz.replaceChildren(abas);
        focar(foco);
      }
      pintar();
      /* a situação dos dados se refaz sozinha no horário da próxima atualização automática */
      const agendar = () => api.depois(() => { if (statusEl && statusEl.isConnected) statusEl.replaceChildren(...rotuloSituacao()); agendar(); }, Math.max(1000, sit().prox - Date.now() + 1500));
      agendar();
    },
  });
})();
