// CENA 2: o hub de demonstração por dentro. Sem dependências.
// O que este arquivo faz:
//   (a) abre um sistema a partir do cartão (View Transitions API; sem a API, recorte em CSS que cresce do cartão)
//   (b) entrada em cascata dos cartões e das linhas de tabela (o tempo mora no CSS, total de até 300 ms)
//   (c) o fluxo "Ver a nota passar" da NF Autônoma, com estados, barra, pausa e repetir
//   (d) números que contam até o valor
//   (e) o interruptor "Efeitos: demonstração | trabalho", que liga e desliga tudo isso
// Todos os valores e nomes são fictícios.

const hub = document.getElementById('hub');
const conteudo = document.getElementById('conteudo');
const vistaInicio = document.getElementById('inicio');
const vistaSistema = document.getElementById('sistema');
const onde = document.getElementById('onde');
const reduz = matchMedia('(prefers-reduced-motion: reduce)');
const SEM_VT = new URLSearchParams(location.search).has('semvt') || !document.startViewTransition; // ?semvt força a alternativa em CSS

// Com efeitos: modo demonstração e a pessoa não pediu movimento reduzido.
const comEfeitos = () => hub.dataset.efeitos === 'demo' && !reduz.matches;
const pt = window.KX_LANG === 'pt'; // português só quando a loja pediu (i18n.js); os demais textos vêm do pt.js
const numero = n => Math.round(n).toLocaleString(pt ? 'pt-BR' : 'en-US');

// ───────────── dados fictícios dos sistemas ─────────────
const SISTEMAS = {
  nfa: {
    nome: 'Autonomous Invoice', linha: 'The bot posts the incoming invoice and calls a person only for the exception.', cor: '#1d4ed8',
    numeros: [[128, 'invoices posted today'], [117, 'with no human touch'], [11, 'exceptions to review'], [42, 'seconds per invoice, on average']],
    tabela: { titulo: "Today's invoices", colunas: ['Invoice', 'Supplier', 'Items', 'Status', 'Time'], linhas: [
      ['48 211', 'Aurora Metalworks', '3', 'posted', '10:42'],
      ['48 210', 'Highland Steel', '12', 'posted', '10:39'],
      ['48 209', 'Blue Ridge Packaging', '5', '!needs review', '10:31'],
      ['48 208', 'Green Valley Freight', '1', 'posted', '10:27'],
      ['48 207', 'Horizon Electric', '8', 'posted', '10:20'],
      ['48 206', 'Fairview Chemicals', '2', 'posted', '10:14'],
    ] },
  },
  gria: {
    nome: 'Ledgra', linha: 'Finance and accounting in one place, with month-end close in sight.', cor: '#0b4a8f',
    numeros: [[2314, 'entries this month'], [96, 'accounts reconciled'], [7, 'open issues'], [3, 'days to close']],
    tabela: { titulo: "Today's reconciliation", colunas: ['Account', 'Transactions', 'Status', 'Owner'], linhas: [
      ['Main bank account', '184', 'reconciled', 'Marina'],
      ['Accounts payable', '96', 'reconciled', 'Paul'],
      ['Accounts receivable', '142', '!2 mismatches', 'Marina'],
      ['Taxes payable', '31', 'reconciled', 'Sonia'],
      ['Advances', '12', 'reconciled', 'Paul'],
    ] },
  },
  rh: {
    nome: 'People Management', linha: 'Check-ins, feedback and openings, each with a due date and an owner.', cor: '#be185d',
    numeros: [[412, 'employees'], [38, 'check-ins on schedule'], [164, 'feedback sessions this half'], [9, 'open positions']],
    tabela: { titulo: 'Upcoming check-ins', colunas: ['Employee', 'Stage', 'Status', 'Date'], linhas: [
      ['Olivia Moore', '30 days', 'scheduled', 'Nov 27'],
      ['Kyle Brandon', '90 days', 'scheduled', 'Nov 28'],
      ['Renee Lopez', '30 days', '!due tomorrow', 'Nov 27'],
      ['Owen Reyes', 'half-year', 'scheduled', 'Dec 2'],
      ['Bianca Farris', '90 days', 'scheduled', 'Dec 3'],
    ] },
  },
  bi: {
    nome: 'Sales BI', linha: 'Ask in plain English and the dashboard answers with the sales data.', cor: '#1e3a8a',
    numeros: [[1284, 'orders this month'], [37, 'new customers'], [212, 'questions answered'], [18, 'saved dashboards']],
    tabela: { titulo: 'Recent questions', colunas: ['Question', 'Asked by', 'Status', 'Time'], linhas: [
      ['Orders by region this month', 'Leadership', 'answered', '10:40'],
      ['Customers who came back to buy', 'Sales', 'answered', '10:22'],
      ['Best-selling items this week', 'Sales', 'answered', '09:58'],
      ['Accounts with no order in 60 days', 'Sales ops', '!in progress', '09:41'],
      ['Orders by sales rep today', 'Sales ops', 'answered', '09:15'],
    ] },
  },
  crm: {
    nome: 'Velto CRM', linha: 'The pipeline moves itself: every contact moves the card to the next stage.', cor: '#0f766e',
    numeros: [[356, 'cards in the pipeline'], [84, 'contacts today'], [29, 'follow-ups scheduled'], [14, 'deals won this week']],
    tabela: { titulo: 'Pipeline moves', colunas: ['Customer', 'From', 'To', 'Status'], linhas: [
      ['Broadfield Agro', 'Contact', 'Proposal', 'moved up'],
      ['Two Rivers Hardware', 'Proposal', 'Negotiation', 'moved up'],
      ['Star Mercantile', 'Negotiation', 'Won', 'moved up'],
      ['Daybreak Construction', 'Contact', 'Contact', '!no reply'],
      ['Right Spot Garage', 'Proposal', 'Negotiation', 'moved up'],
    ] },
  },
};

// Os 6 passos do fluxo da NF Autônoma, com o que acontece em cada um nesta nota de exemplo.
const PASSOS = [
  ['The invoice XML arrives', 'Invoice 48 212, from Aurora Metalworks, received at 10:44.'],
  ['The bot builds the case', 'Purchase order 7 730 found. 3 items matched.'],
  ['Rules decide the entry', 'Rule 112 applied: operation and account set.'],
  ['A person confirms only the exception', 'No exception on this invoice. Nobody had to stop.'],
  ['The entry is posted to the system', 'Entry saved, with items, taxes and payables.'],
  ['The dashboard shows it', 'Invoices posted today: from 128 to 129.'],
];
const TEMPO_PASSO = 1300; // ms que cada passo fica ativo
const ROTULO_ESTADO = { fila: 'queued', ativo: 'active', feito: 'done' };

// ───────────── (d) números que contam até o valor ─────────────
function contar(raiz) {
  raiz.querySelectorAll('[data-conta]').forEach(el => {
    const alvo = +el.dataset.conta;
    cancelAnimationFrame(el._quadro);
    if (!comEfeitos()) { el.textContent = numero(alvo); return; }
    const inicio = performance.now(), dura = 650;
    const passo = agora => {
      const f = Math.min(1, (agora - inicio) / dura);
      el.textContent = numero(alvo * (1 - (1 - f) ** 3)); // desacelera no fim
      if (f < 1) el._quadro = requestAnimationFrame(passo);
    };
    el.textContent = '0';
    el._quadro = requestAnimationFrame(passo);
  });
}

// ───────────── (b) cascata: numera os filhos e religa a animação do CSS ─────────────
function cascata(raiz) {
  raiz.querySelectorAll('.cascata').forEach(grupo => {
    [...grupo.children].forEach((filho, i) => filho.style.setProperty('--i', i));
    grupo.classList.remove('entra');
    if (!comEfeitos()) return;
    void grupo.offsetWidth; // força o navegador a recomeçar a animação
    grupo.classList.add('entra');
  });
}
const animarEntrada = raiz => { cascata(raiz); contar(raiz); };

// ───────────── tela de um sistema ─────────────
let aberto = null; // código do sistema aberto, ou null no painel inicial
function montarSistema(id) {
  const s = SISTEMAS[id];
  const celula = v => (/^!/.test(v) ? `<span class="sit atencao">${v.slice(1)}</span>`
    : /^(posted|reconciled|scheduled|answered|moved up)$/.test(v) ? `<span class="sit">${v}</span>` : v);
  const fluxo = id !== 'nfa' ? '' : `
    <div class="painel" id="fluxo">
      <div class="painel-topo">
        <h3>How an invoice moves through the system</h3>
        <div class="tocador">
          <button type="button" class="tocar" id="tocar">Watch an invoice go through</button>
          <button type="button" class="repetir" id="repetir" hidden>Replay</button>
        </div>
      </div>
      <div class="andamento"><span id="contagem" aria-live="polite">Ready to start</span><div class="faixa" role="progressbar" aria-label="Flow progress" aria-valuemin="0" aria-valuemax="6" aria-valuenow="0"><i id="faixa"></i></div></div>
      <ol class="passos">${PASSOS.map(([t, d], i) => `
        <li class="passo" data-estado="fila"><span class="num">${i + 1}</span><strong>${t}</strong><p class="det">${d}</p><span class="estado">queued</span></li>`).join('')}
      </ol>
    </div>`;
  vistaSistema.innerHTML = `
    <button type="button" class="volta" data-ir="inicio"><span aria-hidden="true">←</span> Systems</button>
    <div class="cabeca">
      <i class="icone" style="--c:${s.cor}">${document.querySelector(`.cartao[data-ir="${id}"] svg`).outerHTML}</i>
      <div><h2>${s.nome}</h2><p>${s.linha}</p></div>
    </div>
    <ul class="numeros cascata">${s.numeros.map(([n, r]) => `<li><span data-conta="${n}">${numero(n)}</span><small>${r}</small></li>`).join('')}</ul>
    ${fluxo}
    <div class="painel">
      <h3>${s.tabela.titulo}</h3>
      <div class="tabela-rola"><table>
        <thead><tr>${s.tabela.colunas.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead>
        <tbody class="cascata">${s.tabela.linhas.map(l => `<tr>${l.map(v => `<td>${celula(v)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div>
    </div>`;
  if (id === 'nfa') ligarFluxo();
}

// ───────────── (a) troca de vista: painel inicial <-> sistema ─────────────
function marcarMenu() {
  hub.querySelectorAll('.lateral .item').forEach(b => b.toggleAttribute('aria-current', b.dataset.ir === (aberto ?? 'inicio')));
  hub.querySelectorAll('.lateral .item[aria-current]').forEach(b => b.setAttribute('aria-current', 'page'));
  onde.textContent = aberto ? SISTEMAS[aberto].nome : 'Home';
}
// "semAnimar" é usado na saída do hub: a textura do notebook mostra o painel inicial, então a volta é um corte.
function ir(destino, semAnimar = false) {
  const novo = destino === 'inicio' ? null : destino;
  if (novo === aberto) return;
  pararFluxo();
  // O cartão que cresce (na ida) ou para onde a tela encolhe (na volta).
  const cartao = vistaInicio.querySelector(`.cartao[data-ir="${novo ?? aberto}"]`);
  const retCartao = !vistaInicio.hidden && cartao ? cartao.getBoundingClientRect() : null;
  const trocar = () => {
    aberto = novo;
    if (novo) montarSistema(novo);
    vistaInicio.hidden = !!novo;
    vistaSistema.hidden = !novo;
    conteudo.scrollTop = 0;
    marcarMenu();
    if (!semAnimar) animarEntrada(novo ? vistaSistema : vistaInicio);
  };
  if (semAnimar || !comEfeitos()) { trocar(); return; }

  if (!SEM_VT) {
    // O mesmo nome de transição passa do cartão para a tela do sistema (e de volta): o navegador faz a forma crescer.
    (novo ? cartao : vistaSistema).style.viewTransitionName = 'sistema';
    const t = document.startViewTransition(() => {
      cartao.style.viewTransitionName = vistaSistema.style.viewTransitionName = '';
      trocar();
      (novo ? vistaSistema : cartao).style.viewTransitionName = 'sistema';
    });
    t.finished.finally(() => { cartao.style.viewTransitionName = vistaSistema.style.viewTransitionName = ''; });
    return;
  }
  // Alternativa em CSS: a tela do sistema aparece recortada no lugar do cartão e o recorte abre até o tamanho todo.
  trocar();
  if (!novo || !retCartao) return;
  // As medidas vêm em px de janela; o recorte é em px da caixa do hub (que pode estar ampliada), daí a divisão.
  const r = vistaSistema.getBoundingClientRect(), z = r.width / vistaSistema.offsetWidth || 1, n = v => Math.max(0, v) / z + 'px';
  vistaSistema.animate([
    { clipPath: `inset(${n(retCartao.top - r.top)} ${n(r.right - retCartao.right)} ${n(r.bottom - retCartao.bottom)} ${n(retCartao.left - r.left)} round 14px)`, opacity: .5 },
    { clipPath: 'inset(0 0 0 0 round 14px)', opacity: 1 },
  ], { duration: 340, easing: 'cubic-bezier(.3,.7,.1,1)' });
}
hub.addEventListener('click', ev => {
  const alvo = ev.target.closest('[data-ir]');
  if (alvo) ir(alvo.dataset.ir);
});

// ───────────── (c) o fluxo "Ver a nota passar" ─────────────
// Um relógio só: "decorrido" em ms. O passo ativo, os estados e a barra saem dele; pausar é parar o relógio.
const fluxo = { decorrido: 0, tocando: false, ultimo: 0, passo: -1, quadro: 0 };
const TOTAL = PASSOS.length * TEMPO_PASSO;
let pecas = null;
function ligarFluxo() {
  const q = s => vistaSistema.querySelector(s);
  pecas = { tocar: q('#tocar'), repetir: q('#repetir'), contagem: q('#contagem'), faixa: q('#faixa'), barra: q('.faixa'),
    passos: [...vistaSistema.querySelectorAll('.passo')], notas: vistaSistema.querySelector('.numeros li') };
  Object.assign(fluxo, { decorrido: 0, tocando: false, passo: -1 });
  pecas.tocar.addEventListener('click', () => {
    if (fluxo.decorrido >= TOTAL) return;
    fluxo.tocando ? pausar() : tocar();
  });
  pecas.repetir.addEventListener('click', () => { fluxo.decorrido = 0; fluxo.passo = -1; pintarFluxo(); tocar(); });
}
function tocar() {
  fluxo.tocando = true; fluxo.ultimo = performance.now();
  pintarFluxo();
  fluxo.quadro = requestAnimationFrame(andar);
}
function pausar() { fluxo.tocando = false; cancelAnimationFrame(fluxo.quadro); pintarFluxo(); }
function pararFluxo() { fluxo.tocando = false; cancelAnimationFrame(fluxo.quadro); pecas = null; }
function andar(agora) {
  if (!fluxo.tocando || !pecas) return;
  fluxo.decorrido = Math.min(TOTAL, fluxo.decorrido + (agora - fluxo.ultimo));
  fluxo.ultimo = agora;
  if (fluxo.decorrido >= TOTAL) fluxo.tocando = false;
  pintarFluxo();
  if (fluxo.tocando) fluxo.quadro = requestAnimationFrame(andar);
}
function pintarFluxo() {
  if (!pecas) return;
  const fim = fluxo.decorrido >= TOTAL, comecou = fluxo.decorrido > 0 || fluxo.tocando;
  const ativo = fim ? PASSOS.length : comecou ? Math.floor(fluxo.decorrido / TEMPO_PASSO) : -1;
  // A barra anda contínua; com movimento reduzido anda aos degraus, um por passo.
  const feitos = fim ? PASSOS.length : Math.max(0, ativo);
  pecas.faixa.style.transform = `scaleX(${reduz.matches ? feitos / PASSOS.length : fluxo.decorrido / TOTAL})`;
  pecas.barra.setAttribute('aria-valuenow', feitos);
  pecas.tocar.textContent = fim ? 'Invoice posted' : fluxo.tocando ? 'Pause' : comecou ? 'Resume' : 'Watch an invoice go through';
  pecas.tocar.disabled = fim;
  pecas.tocar.style.opacity = fim ? .55 : '';
  pecas.repetir.hidden = !comecou;
  if (ativo === fluxo.passo) return;       // o resto só muda quando troca o passo
  fluxo.passo = ativo;
  pecas.passos.forEach((li, i) => {
    const estado = ativo < 0 || i > ativo ? 'fila' : i === ativo ? 'ativo' : 'feito';
    li.dataset.estado = estado;
    li.querySelector('.estado').textContent = ROTULO_ESTADO[estado];
    li.querySelector('.num').textContent = estado === 'feito' ? '✓' : i + 1;
    li.toggleAttribute('aria-current', estado === 'ativo');
  });
  pecas.contagem.textContent = fim ? 'Done: 6 of 6' : ativo < 0 ? 'Ready to start' : pt ? `Passo ${ativo + 1} de 6` : `Step ${ativo + 1} of 6`;
  // No último passo o número do painel muda de verdade: 128 vira 129 (e volta a 128 ao repetir).
  const n = pecas.notas.querySelector('[data-conta]');
  const total = ativo >= PASSOS.length - 1 ? 129 : 128;
  if (+n.dataset.conta !== total) { n.dataset.conta = total; cancelAnimationFrame(n._quadro); n.textContent = numero(total); }
  pecas.notas.classList.toggle('mudou', ativo === PASSOS.length - 1);
}

// ───────────── (e) interruptor de efeitos ─────────────
hub.querySelectorAll('.chave button').forEach(b => b.addEventListener('click', () => {
  hub.dataset.efeitos = b.dataset.modo;
  hub.querySelectorAll('.chave button').forEach(o => o.setAttribute('aria-pressed', String(o === b)));
  // Ao trocar de clima, a vista atual recomeça: em "demonstração" a entrada toca de novo; em "trabalho" tudo já aparece pronto.
  if (aberto === 'nfa') { pararFluxo(); montarSistema('nfa'); }
  animarEntrada(aberto ? vistaSistema : vistaInicio);
}));

// O que o mergulho.js (e o roteiro de fotos) usa daqui.
window.hubDemo = {
  inicioSemAnimar: () => ir('inicio', true),
  ir,
  // Leva o fluxo a um instante exato, parado (para fotografar os estados).
  fluxoEm(ms) { if (!pecas) return; fluxo.tocando = false; cancelAnimationFrame(fluxo.quadro); fluxo.decorrido = Math.min(TOTAL, ms); pintarFluxo(); },
};
