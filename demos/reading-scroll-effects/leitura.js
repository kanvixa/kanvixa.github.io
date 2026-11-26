/* Estudo de efeitos da parte de leitura (GSAP 3 + ScrollTrigger).
   Princípios:
   - o HTML já nasce visível; é este script que esconde para animar. Sem script ou sem GSAP, nada some;
   - a rolagem é a do navegador (nenhuma biblioteca de rolagem suave);
   - com "movimento reduzido" só ficam a barra de progresso e o contador, sem transição. */
(function () {
  'use strict';
  if (!window.gsap || !window.ScrollTrigger) return; // CDN fora do ar: a página fica parada e legível
  gsap.registerPlugin(ScrollTrigger);

  const raiz = document.documentElement;
  const um = (s, c) => (c || document).querySelector(s);
  const todosDe = (s, c) => Array.from((c || document).querySelectorAll(s));
  const dois = n => String(n).padStart(2, '0');

  /* Cores de fundo das seções claras, lidas ANTES de a classe .anima deixá-las transparentes */
  const claras = todosDe('.chamada,.faixa,.todos');
  const cores = claras.map(s => getComputedStyle(s).backgroundColor);
  const mistura = cores.map((c, i) => (i ? gsap.utils.interpolate(cores[i - 1], c) : null));

  const secoes = todosDe('[data-secao]');   // a chamada é a 00; depois 01 a 08
  const quem = um('.quem');
  const barra = um('.progresso i');
  const contNum = um('.contador b');
  const contNome = um('.contador span');
  raiz.classList.add('js');

  /* Rodapé: separa o nome em letras uma vez só (o leitor de tela continua lendo o nome inteiro) */
  const nome = um('#t-fim');
  nome.setAttribute('aria-label', nome.textContent.trim());
  todosDe('.pal', nome).forEach(p => {
    p.innerHTML = Array.from(p.textContent).map(c => '<span class="l" aria-hidden="true">' + c + '</span>').join('');
  });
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
      contNome.textContent = secoes[i].dataset.secao;
      if (animando) gsap.fromTo([contNum, contNome], { opacity: 0 }, { opacity: 1, duration: 0.4, stagger: 0.08, overwrite: true });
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
        cor = t >= 1 ? cores[k] : mistura[k](t);
      }
      document.body.style.backgroundColor = cor;
    }
  }
  gsap.ticker.add(() => quadro(false));

  /* Camadas da mini-tela, da mais funda para a mais próxima de quem olha */
  function camadasDe(tela) {
    return [
      todosDe('.barra', tela),
      todosDe('h4,.menu,.pedido,.funil strong', tela),
      todosDe('.linha:not(.vez),.barras,.funil li:not([style])', tela),
      todosDe('.linha.vez', tela)
    ].filter(c => c.length);
  }

  const mm = gsap.matchMedia();
  mm.add({
    larga: '(min-width: 1180px)',
    alta: '(min-height: 620px)',
    move: '(prefers-reduced-motion: no-preference)',
    ponteiro: '(hover: hover) and (pointer: fine)'
  }, ctx => {
    const { larga, alta, move, ponteiro } = ctx.conditions;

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
    gsap.from(todosDe('.chamada .mascara>span'), { yPercent: 115, duration: 1.1, stagger: 0.12, ease: 'expo.out', delay: 0.1 });
    gsap.from(todosDe('.chamada .caixa,.chamada .serifa'), { y: 24, opacity: 0, duration: 0.8, stagger: 0.15, ease: 'power3.out', delay: 0.35 });

    /* ---------- 1 e 2. Faixas dos 5 principais ---------- */
    todosDe('.faixa').forEach(faixa => {
      const lado = faixa.classList.contains('inv') ? -1 : 1;   // 1 = palco à direita
      const palco = um('.palco', faixa), num = um('.num', faixa), disco = um('.disco', faixa), tela = um('.tela', faixa);
      const texto = um(':scope > div:not(.palco)', faixa);
      const camadas = camadasDe(tela);

      // texto: o título abre por máscara e as linhas sobem uma depois da outra (toca uma vez, não segue a rolagem)
      const tlTexto = gsap.timeline({ scrollTrigger: { trigger: texto, start: 'top 80%' } });
      tlTexto.from(um('.cab', texto), { opacity: 0, x: -20, duration: 0.5, ease: 'power2.out' })
        .fromTo(um('h3', texto), { clipPath: 'inset(0% 0% 100% 0%)', yPercent: 30 }, { clipPath: 'inset(-25% 0% -25% 0%)', yPercent: 0, duration: 0.9, ease: 'expo.out' }, 0.05)
        .from(todosDe(':scope > .serifa, .sabe div, .acoes', texto), { y: 30, opacity: 0, duration: 0.7, stagger: 0.07, ease: 'power3.out' }, 0.25);

      // linha do tempo ligada à rolagem. Na tela larga cobre a faixa inteira (o palco fica preso no meio pelo CSS);
      // no celular cobre só a passagem do palco e os números são menores.
      const f = larga ? 1 : 0.45;   // intensidade
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: larga
          ? { trigger: faixa, start: 'top 85%', end: 'bottom 15%', scrub: 0.5 }
          : { trigger: palco, start: 'top 95%', end: 'bottom 5%', scrub: 0.4 }
      });
      // tempos (de 0 a 10): entrada até 4, parada no meio, saída a partir de 6.3
      // 1a. número gigante entra deslizando de fora e depois sobe devagar (paralaxe)
      tl.fromTo(num, { xPercent: 70 * lado, opacity: 0 }, { xPercent: 0, opacity: 1, duration: 3.6, ease: 'power3.out' }, 0)
        .to(num, { yPercent: -14 * f, xPercent: -6 * lado, duration: 6.4 }, 3.6);
      // 1c. disco cresce e muda de posição: nasce pequeno embaixo, do lado do texto, e termina grande em cima
      tl.fromTo(disco, { scale: 0.28, x: -330 * lado * f, y: 300 * f }, { scale: 1, x: 0, y: 0, duration: 4, ease: 'power2.out' }, 0)
        .to(disco, { scale: 1.3, x: 70 * lado * f, y: -150 * f, duration: 6 }, 4);
      // 1b. mini-tela chega inclinada em perspectiva e endireita ao centralizar; na saída inclina para o outro lado
      tl.fromTo(tela, { rotationY: -44 * lado * f, rotationX: 18, z: -280 * f, y: 110 * f },
        { rotationY: 0, rotationX: 0, z: 0, y: 0, duration: 4, ease: 'power2.out' }, 0)
        .to(tela, { rotationY: 38 * lado * f, rotationX: -15, z: -160 * f, duration: 3.7, ease: 'power2.in' }, 6.3);
      // 2. montagem em pedaços: cada camada vem de uma profundidade e se junta; na saída elas se separam de novo
      camadas.forEach((els, i) => {
        tl.fromTo(els, { z: (170 + i * 150) * f, x: 46 * lado * (i + 1) * f, y: (i % 2 ? 50 : -36) * f, opacity: 0 },
          { z: 0, x: 0, y: 0, opacity: 1, duration: 2.1, stagger: 0.09, ease: 'power3.out' }, 0.7 + i * 0.36);
        tl.to(els, { z: (90 + i * 125) * f, x: -22 * lado * i * f, duration: 3.2, stagger: 0.04, ease: 'power2.in' }, 6.5);
      });
    });

    /* ---------- 3. Todos os sistemas ---------- */
    const todos = um('.todos'), trilho = um('.trilho'), gigante = um('.gigante');
    const grupos = todosDe('.grupo', trilho);
    gsap.from(todosDe('.abre .mascara>span', trilho), { yPercent: 115, duration: 1, stagger: 0.12, ease: 'expo.out', scrollTrigger: { trigger: todos, start: 'top 60%' } });
    if (preso) {
      const sobra = () => Math.max(0, trilho.offsetWidth - window.innerWidth);   // quanto o trilho passa da tela
      // letras gigantes: atravessam a seção inteira mais rápido que as colunas (da entrada até a saída da seção)
      gsap.fromTo(gigante, { x: () => window.innerWidth * 0.45 }, {
        x: () => -(gigante.offsetWidth - window.innerWidth * 0.6), ease: 'none',
        scrollTrigger: { trigger: todos, start: 'top bottom', end: () => '+=' + (sobra() + window.innerHeight * 2), scrub: 0.6, invalidateOnRefresh: true }
      });
      // a seção fica presa e a rolagem vertical empurra o trilho para o lado, na mesma medida
      const anda = gsap.to(trilho, {
        x: () => -sobra(), ease: 'none',
        scrollTrigger: { trigger: todos, start: 'top top', end: () => '+=' + sobra(), pin: true, scrub: 0.4, invalidateOnRefresh: true, anticipatePin: 1 }
      });
      // os nomes de cada coluna sobem quando a coluna aparece (as que já nascem na tela seguem a entrada da seção)
      grupos.forEach(g => {
        const jaNaTela = g.offsetLeft < window.innerWidth * 0.85;
        gsap.from(todosDe('h3, li', g), {
          y: 44, opacity: 0, duration: 0.7, stagger: 0.06, ease: 'power3.out',
          scrollTrigger: jaNaTela
            ? { trigger: todos, start: 'top 45%' }
            : { trigger: g, containerAnimation: anda, start: 'left 90%', toggleActions: 'play none none reverse' }
        });
      });
    } else {
      // celular e telas baixas: colunas empilhadas; só as letras gigantes andam de lado e os nomes sobem ao entrar
      gsap.fromTo(gigante, { x: () => window.innerWidth * 0.5 }, {
        x: () => -(gigante.offsetWidth - window.innerWidth * 0.5), ease: 'none',
        scrollTrigger: { trigger: todos, start: 'top bottom', end: 'bottom top', scrub: 0.5, invalidateOnRefresh: true }
      });
      grupos.forEach(g => gsap.from(todosDe('li', g), { y: 26, opacity: 0, duration: 0.6, stagger: 0.06, ease: 'power3.out', scrollTrigger: { trigger: g, start: 'top 85%' } }));
    }

    /* ---------- 4. Quem sou ---------- */
    gsap.timeline({ scrollTrigger: { trigger: quem, start: 'top 62%', toggleActions: 'play none none reverse' } })
      .from(um('.cima .caixa', quem), { opacity: 0, duration: 0.5 })
      .from(todosDe('.mascara>span', quem), { yPercent: 115, duration: 1.1, stagger: 0.16, ease: 'expo.out' }, 0)   // título, linha a linha
      .from(todosDe('.texto p', quem), { y: 30, opacity: 0, duration: 0.8, stagger: 0.14, ease: 'power3.out' }, 0.3);
    // a linha da trajetória se desenha com a rolagem e cada passo acende quando ela chega nele
    const passos = todosDe('.passos li', quem);
    const acende = p => passos.forEach((li, i) => li.classList.toggle('aceso', p >= (i + 0.1) / passos.length));
    gsap.fromTo(um('.fio', quem), larga ? { scaleX: 0 } : { scaleY: 0 }, {
      scaleX: 1, scaleY: 1, ease: 'none',
      scrollTrigger: {
        trigger: um('.trajeto', quem), start: 'top 82%', end: larga ? 'top 40%' : 'bottom 62%', scrub: 0.4,
        onUpdate: s => acende(s.progress), onRefresh: s => acende(s.progress)
      }
    });

    /* ---------- 5. Rodapé ---------- */
    gsap.timeline({ scrollTrigger: { trigger: 'footer', start: 'top 72%', toggleActions: 'play none none reverse' } })
      .from(letras, { yPercent: 118, duration: 1.1, stagger: 0.05, ease: 'expo.out' })   // cada letra sobe de baixo, com atraso
      .from(todosDe('footer .fim > *'), { y: 24, opacity: 0, duration: 0.7, stagger: 0.1, ease: 'power3.out' }, 0.5);

    // reação ao ponteiro: as letras perto do cursor levantam e esticam um pouco
    const rodape = um('footer');
    let mexe, solta;
    if (larga && ponteiro) {
      const sobeY = letras.map(l => gsap.quickTo(l, 'y', { duration: 0.5, ease: 'power3.out' }));
      const estica = letras.map(l => gsap.quickTo(l, 'scaleY', { duration: 0.5, ease: 'power3.out' }));
      mexe = e => {
        const corpo = parseFloat(getComputedStyle(nome).fontSize);
        letras.forEach((l, i) => {
          const r = l.getBoundingClientRect();
          const d = (e.clientX - (r.left + r.width / 2)) / (corpo * 0.75);
          const perto = Math.exp(-d * d);   // 1 em cima da letra, cai a zero dos lados
          sobeY[i](-corpo * 0.055 * perto);
          estica[i](1 + 0.11 * perto);
        });
      };
      solta = () => letras.forEach((l, i) => { sobeY[i](0); estica[i](1); });
      rodape.addEventListener('pointermove', mexe);
      rodape.addEventListener('pointerleave', solta);
    }

    quadro(true);
    return () => {   // ao trocar de tamanho de tela ou de preferência, o GSAP desfaz as animações; aqui sai o resto
      if (mexe) { rodape.removeEventListener('pointermove', mexe); rodape.removeEventListener('pointerleave', solta); }
      passos.forEach(li => li.classList.remove('aceso'));
    };
  });

  /* Tudo que muda a altura da página pede nova medição */
  todosDe('details').forEach(d => d.addEventListener('toggle', () => ScrollTrigger.refresh()));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
  window.addEventListener('load', () => { ScrollTrigger.refresh(); quadro(true); });
})();
