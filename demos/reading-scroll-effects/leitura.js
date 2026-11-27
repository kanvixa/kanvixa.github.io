/* Estudo de efeitos da parte de leitura. Sem biblioteca: só o navegador.
   Princípios:
   - o HTML já nasce visível; é este script que esconde para animar. Sem script, nada some;
   - a rolagem é a do navegador (nenhuma biblioteca de rolagem suave);
   - o que acompanha a rolagem é medido com getBoundingClientRect() e alcançado aos poucos, quadro a quadro;
   - o que fica "preso" é position: sticky no CSS; o que entra uma vez é disparado por IntersectionObserver;
   - com "movimento reduzido" só ficam a barra de progresso e o contador, sem transição. */
(function () {
  'use strict';

  /* ================= Contas puras (não tocam na página) ================= */
  const limita = v => Math.min(1, Math.max(0, v));
  /* Curvas de 0 a 1 */
  const curva = {
    reta: t => t,
    entra2: t => t * t,
    sai2: t => 1 - (1 - t) * (1 - t),
    sai3: t => 1 - Math.pow(1 - t, 3)
  };
  /* Quanto do caminho já foi andado (0 a 1). Começa quando o topo do elemento chega em vh*ini
     e termina quando o topo (ou a base, com pelaBase) chega em vh*fim. */
  function progresso(topo, altura, vh, ini, fim, pelaBase) {
    const total = vh * (ini - fim) + (pelaBase ? altura : 0);
    return total > 0 ? limita((vh * ini - topo) / total) : 0;
  }
  /* Aproximação exponencial: em "tempo" segundos o valor atual cobre 98% da distância até o alvo */
  function suaviza(atual, alvo, dt, tempo) {
    return alvo + (atual - alvo) * Math.exp(-4 * dt / tempo);
  }
  /* Mistura duas cores "rgb(r, g, b)" */
  function misturaCor(a, b, t) {
    const na = a.match(/[\d.]+/g).map(Number), nb = b.match(/[\d.]+/g).map(Number);
    return 'rgb(' + [0, 1, 2].map(i => Math.round(na[i] + (nb[i] - na[i]) * t)).join(', ') + ')';
  }
  /* Valor de cada propriedade num instante da linha do tempo.
     Cada trecho: { ini, dur, de, ate, curva }. Sem "de", parte do neutro (0; escala e opacidade 1).
     Antes do primeiro trecho de uma propriedade vale o "de" dele; depois do último, o "ate". */
  const NEUTRO = { s: 1, o: 1 };
  function valorEm(trechos, tempo) {
    const v = {};
    trechos.forEach(t => {
      const p = t.curva(limita((tempo - t.ini) / t.dur));
      for (const k in t.ate) {
        if (k in v && tempo < t.ini) continue;
        const de = t.de && k in t.de ? t.de[k] : (k in NEUTRO ? NEUTRO[k] : 0);
        v[k] = de + (t.ate[k] - de) * p;
      }
    });
    return v;
  }
  /* x, y, z em px; xp, yp em % do próprio elemento; rx, ry em graus; s = escala */
  function transformDe(v) {
    const n = k => +(v[k] || 0).toFixed(3);
    return 'translate(' + n('xp') + '%,' + n('yp') + '%) translate3d(' + n('x') + 'px,' + n('y') + 'px,' + n('z') + 'px) rotateY(' + n('ry') + 'deg) rotateX(' + n('rx') + 'deg) scale(' + ('s' in v ? +v.s.toFixed(4) : 1) + ')';
  }
  const trecho = (ini, dur, de, ate, c) => ({ ini, dur, de, ate, curva: c || curva.reta });

  if (typeof document === 'undefined') {   // fora do navegador (teste em node): só as contas
    module.exports = { limita, curva, progresso, suaviza, misturaCor, valorEm, transformDe };
    return;
  }
  if (!window.IntersectionObserver || !document.body.animate) return;   // navegador antigo: a página fica parada e legível

  /* ================= Página ================= */
  const raiz = document.documentElement;
  const um = (s, c) => (c || document).querySelector(s);
  const todosDe = (s, c) => Array.from((c || document).querySelectorAll(s));
  const dois = n => String(n).padStart(2, '0');

  /* Cores de fundo das seções claras, lidas ANTES de a classe .anima deixá-las transparentes */
  const claras = todosDe('.chamada,.faixa,.todos');
  const cores = claras.map(s => getComputedStyle(s).backgroundColor);

  const secoes = todosDe('[data-secao]');   // a chamada é a 00; depois 01 a 08
  const quem = um('.quem');
  const barra = um('.progresso i');
  const contNum = um('.contador b');
  const contNome = um('.contador span');
  const todos = um('.todos'), trilho = um('.trilho'), gigante = um('.gigante');
  const passos = todosDe('.passos li', quem);
  const rodape = um('footer');
  raiz.classList.add('js');

  /* Rodapé: separa o nome em letras uma vez só (o leitor de tela continua lendo o nome inteiro) */
  const diz = t => (window.kxT ? window.kxT(t) : t);   // texto no idioma da loja (i18n.js); sem ela, fica como está
  const nome = um('#t-fim');
  todosDe('.pal', nome).forEach(p => {
    p.innerHTML = Array.from(diz(p.textContent)).map(c => '<span class="l" aria-hidden="true">' + c + '</span>').join('');
  });
  nome.setAttribute('aria-label', nome.textContent.trim());
  const letras = todosDe('.l', nome);

  let animando = false;   // movimento permitido
  let ativa = -1, ultimoY = -1, ultimoH = -1;

  /* ---------- 6. Progresso, contador e cor de fundo: uma leitura por quadro, só quando a rolagem muda ---------- */
  function quadro(forcar) {
    const y = window.scrollY, vh = window.innerHeight;
    if (!forcar && y === ultimoY && vh === ultimoH) return;
    ultimoY = y; ultimoH = vh;

    const max = raiz.scrollHeight - vh;
    barra.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';

    // seção atual: a última cujo topo já passou do meio da tela
    let i = 0;
    secoes.forEach((s, k) => { if (s.getBoundingClientRect().top <= vh * 0.5) i = k; });
    if (i !== ativa) {
      ativa = i;
      contNum.textContent = dois(i) + ' / ' + dois(secoes.length - 1);
      contNome.textContent = diz(secoes[i].dataset.secao);
      if (animando) [contNum, contNome].forEach((el, k) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: k * 80, fill: 'backwards' }));
    }

    // sobre a seção escura, barra e contador ficam claros
    const q = quem.getBoundingClientRect();
    raiz.classList.toggle('escuro-topo', q.top <= 2 && q.bottom > 2);
    raiz.classList.toggle('escuro-baixo', q.top < vh - 130 && q.bottom > vh - 130);

    // 1d. fundo contínuo: a cor vai da faixa anterior para a próxima enquanto a divisa cruza a tela (de 80% a 20% da altura)
    if (animando) {
      let cor = cores[0];
      for (let k = 1; k < claras.length; k++) {
        const t = (vh * 0.8 - claras[k].getBoundingClientRect().top) / (vh * 0.6);
        if (t <= 0) break;
        cor = t >= 1 ? cores[k] : misturaCor(cores[k - 1], cores[k], t);
      }
      document.body.style.backgroundColor = cor;
    }
  }

  /* ---------- Motor: o que segue a rolagem ---------- */
  let seguidores = [];        // { alvo(): 0..1, tempo, pinta(p), atual }
  let animacoes = [];         // entradas (Web Animations), para desfazer
  let observadores = [];
  const mexidos = new Set();  // elementos com transform/opacity escritos aqui
  let mede = null, soltaPonteiro = null;
  let pedido = 0, antes = 0;

  const pede = () => { if (!pedido) pedido = requestAnimationFrame(laco); };
  function laco(agora) {
    pedido = 0;
    const dt = antes ? Math.min(0.1, (agora - antes) / 1000) : 1 / 60;
    quadro(false);
    const alvos = seguidores.map(s => s.alvo());   // lê tudo antes de escrever
    let vivo = false;
    seguidores.forEach((s, i) => {
      let p = suaviza(s.atual, alvos[i], dt, s.tempo);
      if (Math.abs(alvos[i] - p) < 0.0005) p = alvos[i]; else vivo = true;
      if (p !== s.atual) { s.atual = p; s.pinta(p); }
    });
    antes = vivo ? agora : 0;
    if (vivo) pede();   // segue rodando só enquanto algum valor ainda não alcançou a rolagem
  }
  function segue(alvo, tempo, pinta) {
    const s = { alvo, tempo, pinta, atual: alvo() };
    pinta(s.atual);
    seguidores.push(s);
  }
  function poe(el, v) {
    el.style.transform = transformDe(v);
    if ('o' in v) el.style.opacity = +v.o.toFixed(3);
    mexidos.add(el);
  }
  /* Tudo que muda medida ou altura da página: mede de novo e repinta no mesmo ponto */
  function reve() {
    if (mede) mede();
    seguidores.forEach(s => s.pinta(s.atual));
    quadro(true);
    pede();
  }

  /* ---------- Motor: o que entra uma vez (Web Animations, paradas no primeiro quadro até o gatilho) ---------- */
  const SAI_EXPO = 'cubic-bezier(.16,1,.3,1)', SAI3 = 'cubic-bezier(.22,.61,.36,1)', SAI2 = 'cubic-bezier(.25,.46,.45,.94)';
  const grupoNovo = () => ({ ligado: false, anims: [] });
  /* de: quadro inicial (o final é o estado natural do elemento, ou opc.ate); dur, atraso e passo em segundos */
  function entra(grupo, els, de, dur, opc) {
    opc = opc || {};
    const ate = Object.assign({}, opc.ate);
    for (const k in de) if (!(k in ate)) ate[k] = k === 'opacity' ? 1 : 'none';
    const passo = opc.passo || 0, fila = els.filter(Boolean);
    fila.forEach((el, i) => {
      const a = el.animate([de, ate], {
        duration: dur * 1000, delay: ((opc.atraso || 0) + i * passo) * 1000,
        endDelay: (fila.length - 1 - i) * passo * 1000,   // na volta, o último a entrar é o primeiro a sair
        easing: opc.ease || SAI3, fill: 'backwards'
      });
      a.pause();
      grupo.anims.push(a); animacoes.push(a);
    });
    return grupo;
  }
  function toca(grupo, sim) {
    if (grupo.ligado === sim) return;
    grupo.ligado = sim;
    grupo.anims.forEach(a => { a.playbackRate = sim ? 1 : -1; a.play(); });
  }
  /* Dispara quando o topo do elemento sobe acima de "altura" (fração da tela). Com volta, desfaz ao descer de novo. */
  function quando(el, altura, grupo, volta) {
    const visto = es => {
      const e = es[es.length - 1];
      const passou = e.isIntersecting || e.boundingClientRect.top < 0;
      toca(grupo, passou || (grupo.ligado && !volta));
    };
    const margem = '0px 0px -' + Math.round((1 - altura) * 100) + '% 0px';
    let io;
    try { io = new IntersectionObserver(visto, { root: document, rootMargin: margem }); }   // dentro de <iframe> a margem só vale com a raiz declarada
    catch (e) { io = new IntersectionObserver(visto, { rootMargin: margem }); }
    io.observe(el);
    observadores.push(io);
  }

  /* Camadas da mini-tela, da mais funda para a mais próxima de quem olha */
  function camadasDe(tela) {
    return [
      todosDe('.barra', tela),
      todosDe('h4,.menu,.pedido,.funil strong', tela),
      todosDe('.linha:not(.vez),.barras,.funil li:not([style])', tela),
      todosDe('.linha.vez', tela)
    ].filter(c => c.length);
  }

  /* ---------- Tamanho de tela e preferências: a cada troca, desfaz tudo e monta de novo ---------- */
  const consultas = {
    larga: matchMedia('(min-width: 1180px)'),
    alta: matchMedia('(min-height: 620px)'),
    move: matchMedia('(prefers-reduced-motion: no-preference)'),
    ponteiro: matchMedia('(hover: hover) and (pointer: fine)')
  };

  function desfaz() {
    animacoes.forEach(a => a.cancel());
    observadores.forEach(o => o.disconnect());
    mexidos.forEach(el => { el.style.transform = ''; el.style.opacity = ''; });
    mexidos.clear();
    animacoes = []; observadores = []; seguidores = []; mede = null;
    if (soltaPonteiro) { soltaPonteiro(); soltaPonteiro = null; }
    passos.forEach(li => li.classList.remove('aceso'));
    todos.style.removeProperty('--sobra');
  }

  function monta() {
    const larga = consultas.larga.matches, alta = consultas.alta.matches;
    const move = consultas.move.matches, ponteiro = consultas.ponteiro.matches;

    /* Movimento reduzido: nada é escondido, nada acompanha a rolagem */
    if (!move) {
      animando = false;
      raiz.classList.remove('anima', 'trilho-preso');
      document.body.style.backgroundColor = '';
      quadro(true);
      return;
    }
    animando = true;
    raiz.classList.add('anima');
    const preso = larga && alta;
    raiz.classList.toggle('trilho-preso', preso);

    /* ---------- Chamada: título por máscara assim que a página abre ---------- */
    const abre = grupoNovo();
    entra(abre, todosDe('.chamada .mascara>span'), { transform: 'translateY(115%)' }, 1.1, { passo: 0.12, ease: SAI_EXPO, atraso: 0.1 });
    entra(abre, todosDe('.chamada .caixa,.chamada .serifa'), { transform: 'translateY(24px)', opacity: 0 }, 0.8, { passo: 0.15, atraso: 0.35 });
    toca(abre, true);

    /* ---------- 1 e 2. Faixas dos 5 principais ---------- */
    todosDe('.faixa').forEach(faixa => {
      const lado = faixa.classList.contains('inv') ? -1 : 1;   // 1 = palco à direita
      const palco = um('.palco', faixa), num = um('.num', faixa), disco = um('.disco', faixa), tela = um('.tela', faixa);
      const texto = um(':scope > div:not(.palco)', faixa);

      // texto: o título abre por máscara e as linhas sobem uma depois da outra (toca uma vez, não segue a rolagem)
      const gTexto = grupoNovo();
      entra(gTexto, [um('.cab', texto)], { opacity: 0, transform: 'translateX(-20px)' }, 0.5, { ease: SAI2 });
      entra(gTexto, [um('h3', texto)], { clipPath: 'inset(0% 0% 100% 0%)', transform: 'translateY(30%)' }, 0.9,
        { ease: SAI_EXPO, atraso: 0.05, ate: { clipPath: 'inset(-25% 0% -25% 0%)' } });
      entra(gTexto, todosDe(':scope > .serifa, .sabe div, .acoes', texto), { transform: 'translateY(30px)', opacity: 0 }, 0.7, { passo: 0.07, atraso: 0.25 });
      quando(texto, 0.8, gTexto);

      // linha do tempo ligada à rolagem. Na tela larga cobre a faixa inteira (o palco fica preso no meio pelo CSS);
      // no celular cobre só a passagem do palco e os números são menores.
      const f = larga ? 1 : 0.45;   // intensidade
      const pecas = [];             // [elemento, trechos]
      // tempos (de 0 a 10): entrada até 4, parada no meio, saída a partir de 6.3
      // 1a. número gigante entra deslizando de fora e depois sobe devagar (paralaxe)
      pecas.push([num, [
        trecho(0, 3.6, { xp: 70 * lado, o: 0 }, { xp: 0, o: 1 }, curva.sai3),
        trecho(3.6, 6.4, null, { yp: -14 * f, xp: -6 * lado })]]);
      // 1c. disco cresce e muda de posição: nasce pequeno embaixo, do lado do texto, e termina grande em cima
      pecas.push([disco, [
        trecho(0, 4, { s: 0.28, x: -330 * lado * f, y: 300 * f }, { s: 1, x: 0, y: 0 }, curva.sai2),
        trecho(4, 6, null, { s: 1.3, x: 70 * lado * f, y: -150 * f })]]);
      // 1b. mini-tela chega inclinada em perspectiva e endireita ao centralizar; na saída inclina para o outro lado
      pecas.push([tela, [
        trecho(0, 4, { ry: -44 * lado * f, rx: 18, z: -280 * f, y: 110 * f }, { ry: 0, rx: 0, z: 0, y: 0 }, curva.sai2),
        trecho(6.3, 3.7, null, { ry: 38 * lado * f, rx: -15, z: -160 * f }, curva.entra2)]]);
      // 2. montagem em pedaços: cada camada vem de uma profundidade e se junta; na saída elas se separam de novo
      camadasDe(tela).forEach((els, i) => els.forEach((el, j) => pecas.push([el, [
        trecho(0.7 + i * 0.36 + j * 0.09, 2.1, { z: (170 + i * 150) * f, x: 46 * lado * (i + 1) * f, y: (i % 2 ? 50 : -36) * f, o: 0 }, { z: 0, x: 0, y: 0, o: 1 }, curva.sai3),
        trecho(6.5 + j * 0.04, 3.2, null, { z: (90 + i * 125) * f, x: -22 * lado * i * f }, curva.entra2)]])));

      const alvo = larga
        ? () => { const r = faixa.getBoundingClientRect(); return progresso(r.top, r.height, window.innerHeight, 0.85, 0.15, true); }
        : () => { const r = palco.getBoundingClientRect(); return progresso(r.top, r.height, window.innerHeight, 0.95, 0.05, true); };
      segue(alvo, larga ? 0.5 : 0.4, p => pecas.forEach(([el, trechos]) => poe(el, valorEm(trechos, p * 10))));
    });

    /* ---------- 3. Todos os sistemas ---------- */
    const grupos = todosDe('.grupo', trilho);
    quando(todos, 0.6, entra(grupoNovo(), todosDe('.abre .mascara>span', trilho), { transform: 'translateY(115%)' }, 1, { passo: 0.12, ease: SAI_EXPO }));
    let larguraGigante = 0;
    if (preso) {
      // a seção ganha a altura da tela mais o que o trilho passa dela; o palco de dentro (.fixo) fica preso pelo CSS
      // e a rolagem vertical empurra o trilho para o lado, na mesma medida
      let sobra = 0;
      const nomes = grupos.map(g => ({ el: g, esq: 0, grupo: entra(grupoNovo(), todosDe('h3, li', g), { transform: 'translateY(44px)', opacity: 0 }, 0.7, { passo: 0.06 }) }));
      mede = () => {
        sobra = Math.max(0, trilho.offsetWidth - window.innerWidth);   // quanto o trilho passa da tela
        todos.style.setProperty('--sobra', sobra + 'px');
        nomes.forEach(n => { n.esq = n.el.offsetLeft; });
        larguraGigante = gigante.offsetWidth;
      };
      mede();
      // os nomes de cada coluna sobem quando a coluna aparece (as que já nascem na tela seguem a entrada da seção)
      const tardios = nomes.filter(n => n.esq >= window.innerWidth * 0.85);
      nomes.filter(n => !tardios.includes(n)).forEach(n => quando(todos, 0.45, n.grupo));
      segue(() => (sobra > 0 ? limita(-todos.getBoundingClientRect().top / sobra) : 0), 0.4, p => {
        const x = -sobra * p;
        trilho.style.transform = 'translateX(' + x.toFixed(1) + 'px)';
        mexidos.add(trilho);
        tardios.forEach(n => toca(n.grupo, n.esq + x < window.innerWidth * 0.9));
      });
      // letras gigantes: atravessam a seção inteira mais rápido que as colunas (da entrada até a saída da seção)
      segue(() => { const vh = window.innerHeight; return limita((vh - todos.getBoundingClientRect().top) / (sobra + vh * 2)); }, 0.6, p => {
        const vw = window.innerWidth, de = vw * 0.45, ate = -(larguraGigante - vw * 0.6);
        gigante.style.transform = 'translateX(' + (de + (ate - de) * p).toFixed(1) + 'px)';
        mexidos.add(gigante);
      });
    } else {
      // celular e telas baixas: colunas empilhadas; só as letras gigantes andam de lado e os nomes sobem ao entrar
      mede = () => { larguraGigante = gigante.offsetWidth; };
      mede();
      segue(() => { const r = todos.getBoundingClientRect(); return progresso(r.top, r.height, window.innerHeight, 1, 0, true); }, 0.5, p => {
        const vw = window.innerWidth, de = vw * 0.5, ate = -(larguraGigante - vw * 0.5);
        gigante.style.transform = 'translateX(' + (de + (ate - de) * p).toFixed(1) + 'px)';
        mexidos.add(gigante);
      });
      grupos.forEach(g => quando(g, 0.85, entra(grupoNovo(), todosDe('li', g), { transform: 'translateY(26px)', opacity: 0 }, 0.6, { passo: 0.06 })));
    }

    /* ---------- 4. Quem sou ---------- */
    const gQuem = grupoNovo();
    entra(gQuem, [um('.cima .caixa', quem)], { opacity: 0 }, 0.5, { ease: 'ease-out' });
    entra(gQuem, todosDe('.mascara>span', quem), { transform: 'translateY(115%)' }, 1.1, { passo: 0.16, ease: SAI_EXPO });   // título, linha a linha
    entra(gQuem, todosDe('.texto p', quem), { transform: 'translateY(30px)', opacity: 0 }, 0.8, { passo: 0.14, atraso: 0.3 });
    quando(quem, 0.62, gQuem, true);
    // a linha da trajetória se desenha com a rolagem e cada passo acende quando ela chega nele
    const fio = um('.fio', quem), trajeto = um('.trajeto', quem);
    segue(() => {
      const r = trajeto.getBoundingClientRect();
      return larga ? progresso(r.top, r.height, window.innerHeight, 0.82, 0.4, false) : progresso(r.top, r.height, window.innerHeight, 0.82, 0.62, true);
    }, 0.4, p => {
      fio.style.transform = (larga ? 'scaleX(' : 'scaleY(') + p.toFixed(4) + ')';
      mexidos.add(fio);
      passos.forEach((li, i) => li.classList.toggle('aceso', p >= (i + 0.1) / passos.length));
    });

    /* ---------- 5. Rodapé ---------- */
    const gFim = grupoNovo();
    entra(gFim, letras, { transform: 'translateY(118%)' }, 1.1, { passo: 0.05, ease: SAI_EXPO });   // cada letra sobe de baixo, com atraso
    entra(gFim, todosDe('footer .fim > *'), { transform: 'translateY(24px)', opacity: 0 }, 0.7, { passo: 0.1, atraso: 0.5 });
    quando(rodape, 0.72, gFim, true);

    // reação ao ponteiro: as letras perto do cursor levantam e esticam um pouco (a transição é do CSS)
    if (larga && ponteiro) {
      const mexe = e => {
        const corpo = parseFloat(getComputedStyle(nome).fontSize);
        const perto = letras.map(l => {
          const r = l.getBoundingClientRect();
          const d = (e.clientX - (r.left + r.width / 2)) / (corpo * 0.75);
          return Math.exp(-d * d);   // 1 em cima da letra, cai a zero dos lados
        });
        letras.forEach((l, i) => { l.style.transform = 'translateY(' + (-corpo * 0.055 * perto[i]).toFixed(2) + 'px) scaleY(' + (1 + 0.11 * perto[i]).toFixed(4) + ')'; });
      };
      const solta = () => letras.forEach(l => { l.style.transform = ''; });
      rodape.addEventListener('pointermove', mexe);
      rodape.addEventListener('pointerleave', solta);
      soltaPonteiro = () => { rodape.removeEventListener('pointermove', mexe); rodape.removeEventListener('pointerleave', solta); solta(); };
    }

    quadro(true);
    pede();
  }

  Object.keys(consultas).forEach(k => consultas[k].addEventListener('change', () => { desfaz(); monta(); }));
  monta();

  window.addEventListener('scroll', pede, { passive: true });
  /* Tudo que muda a altura da página pede nova medição */
  window.addEventListener('resize', reve);
  todosDe('details').forEach(d => d.addEventListener('toggle', reve));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(reve);
  window.addEventListener('load', reve);
})();
