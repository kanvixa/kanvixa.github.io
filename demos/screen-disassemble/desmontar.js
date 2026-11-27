// Estudo de efeito: telas que se desmontam e se remontam, guiadas pela rolagem.
// Duas variantes na mesma cena:
//   A) ladrilhos: a tela vira uma grade; cada ladrilho se solta, gira 180 graus e traz no verso a tela seguinte.
//   B) blocos: a tela é cortada nas peças da própria interface (barra, cartões, linhas); as peças saem voando
//      e as peças da tela seguinte chegam de costas, viram e se encaixam.
// Tudo é função pura da rolagem (nada de estado acumulado), então rolar para trás desfaz o efeito igualzinho.
// Sem build. A única biblioteca é three.js 0.185.0 pela CDN; rolagem, amortecimento e curvas são código deste arquivo.
// Ordem do arquivo: 1) ajustes  2) texto e rolagem  3) cena 3D  4) variante A  5) variante B  6) partida.

// ───────────────────────── 1. AJUSTES ─────────────────────────
const TELAS = [1, 2, 3, 4].map(n => `tex/tela_${n}_${window.KX_LANG === 'pt' ? 'pt' : 'en'}.png`);
const LARG = 1280, ALT = 800;   // tamanho das texturas, em pixels
const U = 100;                  // 100 px da textura = 1 unidade de cena (a tela mede 12,8 x 8)
const PAUSA = .18;              // fração de cada trecho em que a tela fica parada, montada, antes e depois da troca
const SANLedgra = .3;             // cada peça avança 0,3 px sobre a vizinha, para não aparecer fresta entre elas
const AMORTECE = .16;           // inércia da rolagem: segundos para vencer 63% do que falta até a posição rolada

// Variante B: os cortes de cada tela, em pixels da textura [x, y, largura, altura].
// Os cortes passam pelos vãos entre os cartões e cobrem a tela inteira, sem sobra nem buraco.
const BARRA = [[0, 0, 640, 84], [640, 0, 640, 84]];
const BLOCOS = [
  [ // 1: painel inicial
    ...BARRA, [0, 84, 464, 200], [0, 284, 464, 516],
    [464, 84, 392, 246], [856, 84, 424, 246], [464, 330, 392, 224], [856, 330, 424, 224], [464, 554, 392, 246], [856, 554, 424, 246],
  ],
  [ // 2: nota fiscal, uma peça por etapa
    ...BARRA, [0, 84, 1280, 98],
    [0, 182, 1280, 96], [0, 278, 1280, 92], [0, 370, 1280, 92], [0, 462, 1280, 128], [0, 590, 1280, 92], [0, 682, 1280, 118],
  ],
  [ // 3: financeiro e contábil
    ...BARRA, [0, 84, 1280, 96],
    [0, 180, 780, 430], [0, 610, 297, 190], [297, 610, 222, 190], [519, 610, 261, 190],
    [780, 180, 500, 240], [780, 420, 500, 106], [780, 526, 500, 104], [780, 630, 500, 170],
  ],
  [ // 4: gestão de pessoas
    ...BARRA, [0, 84, 1280, 96],
    [0, 180, 600, 151], [0, 331, 600, 146], [0, 477, 600, 146], [0, 623, 600, 177],
    [600, 180, 680, 215], [600, 395, 680, 72], [600, 467, 680, 72], [600, 539, 680, 101], [600, 640, 680, 160],
  ],
];
// Checagem dos cortes: a soma das áreas de cada tela tem de dar a tela inteira (pega coordenada errada na hora).
BLOCOS.forEach((b, i) => console.assert(b.reduce((s, [, , w, h]) => s + w * h, 0) === LARG * ALT, `cortes da tela ${i + 1} não fecham`));

const $ = s => document.querySelector(s);
const limita = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (a, b, v) => { v = limita((v - a) / (b - a)); return v * v * (3 - 2 * v); };
// Curvas de movimento, de 0 a 1: "vai" acelera e freia (cúbica), "sai" só acelera, "pousa" passa um pouco do ponto e volta.
const curva = {
  vai: a => (a < .5 ? 4 * a * a * a : 1 - (2 - 2 * a) ** 3 / 2),
  sai: a => a * a * a,
  pousa: a => 1 + (a - 1) ** 2 * (2.5 * (a - 1) + 1.5),
};
// Amortecimento: anda de "atual" para "alvo" a fração que cabe em dt segundos (exponencial, igual em qualquer taxa de quadros).
// tau 0 = sem amortecimento. Bem perto do alvo, crava nele (é o que deixa os quadros pararem).
const aproxima = (atual, alvo, dt, tau) => {
  const v = tau > 0 ? atual + (alvo - atual) * (1 - Math.exp(-dt / tau)) : alvo;
  return Math.abs(alvo - v) < .0004 ? alvo : v;
};
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
const parametros = new URLSearchParams(location.search);
const modoFoto = parametros.has('foto'); // usado só pelo roteiro de fotos: sem amortecimento

// ───────────────────────── 2. TEXTO E ROLAGEM ─────────────────────────
const pista = $('.pista'), palco = $('.palco');
const titulos = [...document.querySelectorAll('.titulos li')], imagens = [...palco.querySelectorAll('img')];
const numero = $('.rotulo b'), barra = $('.rotulo s'), dica = $('.dica');

// Da fração rolada (0 a 1) para: k = trecho (troca da tela k para a k+1) e t = andamento da troca (0 a 1).
// As pontas de cada trecho são pausa: ali t fica cravado em 0 ou 1 e a tela está inteira e parada.
function ler(f) {
  const p = limita(f) * (TELAS.length - 1), k = Math.min(TELAS.length - 2, Math.floor(p));
  return { k, t: limita((p - k - PAUSA) / (1 - 2 * PAUSA)) };
}
let ativa = -1;
function texto(f) {
  const { k, t } = ler(f), i = t < .5 ? k : k + 1;
  barra.style.setProperty('--f', limita(f).toFixed(3));
  if (i === ativa) return;
  ativa = i;
  titulos.forEach((li, n) => { li.classList.toggle('ativo', n === i); li.setAttribute('aria-hidden', n !== i); });
  imagens.forEach((im, n) => im.classList.toggle('ativo', n === i));
  numero.textContent = '0' + (i + 1);
  dica.style.opacity = i ? 0 : '';
}
const rolado = () => limita(-pista.getBoundingClientRect().top / (pista.offsetHeight - innerHeight));

// ───────────────────────── 3. CENA 3D ─────────────────────────
async function cena3d() {
  const T = await import('three');
  const canvas = $('canvas');
  const render = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); // sem WebGL isto lança erro e a página fica no fade
  render.setPixelRatio(Math.min(devicePixelRatio, 2));
  const cena = new T.Scene(), cam = new T.PerspectiveCamera(45, 1, 1, 200);

  const carrega = new T.TextureLoader();
  const tex = await Promise.all(TELAS.map(u => carrega.loadAsync(u)));
  tex.forEach(x => { x.colorSpace = T.SRGBColorSpace; x.anisotropy = render.capabilities.getMaxAnisotropy(); });

  // Sorteio com semente fixa: a dispersão é sempre a mesma, em qualquer máquina e a cada visita.
  let semente = 20261126;
  const sorte = () => { semente = semente + 0x6D2B79F5 | 0; let x = Math.imul(semente ^ semente >>> 15, 1 | semente); x ^= x + Math.imul(x ^ x >>> 7, 61 | x); return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  const entre = (a, b) => a + (b - a) * sorte();

  // O conjunto inteiro (moldura + peças) fica num grupo, posicionado em cima da caixa .palco.
  const grupo = new T.Group(); cena.add(grupo);

  // Moldura cor de tinta atrás da tela: é o "corpo" que aparece quando as peças se soltam.
  const borda = .16, raio = .22, mw = LARG / U / 2 + borda, mh = ALT / U / 2 + borda;
  const forma = new T.Shape();
  forma.moveTo(-mw + raio, -mh); forma.lineTo(mw - raio, -mh); forma.quadraticCurveTo(mw, -mh, mw, -mh + raio);
  forma.lineTo(mw, mh - raio); forma.quadraticCurveTo(mw, mh, mw - raio, mh); forma.lineTo(-mw + raio, mh);
  forma.quadraticCurveTo(-mw, mh, -mw, mh - raio); forma.lineTo(-mw, -mh + raio); forma.quadraticCurveTo(-mw, -mh, -mw + raio, -mh);
  const moldura = new T.Mesh(new T.ShapeGeometry(forma), new T.MeshBasicMaterial({ color: 0x1D231C }));
  moldura.position.z = -.04; grupo.add(moldura);

  // Sombra macia no chão do palco (um borrão desenhado em canvas 2D).
  const cs = Object.assign(document.createElement('canvas'), { width: 256, height: 160 }), c2 = cs.getContext('2d');
  c2.shadowColor = 'rgba(29,35,28,.55)'; c2.shadowBlur = 26; c2.shadowOffsetY = 300; c2.fillRect(48, 34 - 300, 160, 92);
  const sombra = new T.Mesh(new T.PlaneGeometry(22, 13.75), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cs), transparent: true, depthWrite: false }));
  sombra.position.set(0, -.7, -.6); grupo.add(sombra);

  // Uma peça = um recorte retangular da textura. A geometria já nasce com o UV do recorte.
  // Frente e verso são dois planos colados; o verso fica virado 180 graus e só aparece quando a peça gira.
  function peca([x, y, w, h], matFrente, matVerso) {
    const s = SANLedgra, geo = new T.PlaneGeometry((w + 2 * s) / U, (h + 2 * s) / U);
    const u0 = (x - s) / LARG, u1 = (x + w + s) / LARG, v1 = 1 - (y - s) / ALT, v0 = 1 - (y + h + s) / ALT;
    geo.setAttribute('uv', new T.Float32BufferAttribute([u0, v1, u1, v1, u0, v0, u1, v0], 2));
    const g = new T.Group(), frente = new T.Mesh(geo, matFrente), verso = new T.Mesh(geo, matVerso);
    verso.rotation.y = Math.PI; g.add(frente, verso);
    const px = (x + w / 2 - LARG / 2) / U, py = (ALT / 2 - y - h / 2) / U;
    g.position.set(px, py, 0);
    return { g, frente, verso, x: px, y: py, nx: px / (LARG / U / 2), ny: py / (ALT / U / 2) }; // nx, ny: posição de -1 a 1
  }

  // ───────────────────────── 4. VARIANTE A: LADRILHOS ─────────────────────────
  // Grade de quadrados de 80 px (16 x 10); no celular a tela é pequena, então a grade é mais grossa (8 x 5).
  const colunas = innerWidth < 760 ? 8 : 16, linhas = colunas * 10 / 16, lado = LARG / colunas;
  const grupoA = new T.Group(); grupo.add(grupoA);
  const ladrilhos = [];
  for (let l = 0; l < linhas; l++) for (let c = 0; c < colunas; c++) {
    const p = peca([c * lado, l * lado, lado, lado], new T.MeshBasicMaterial({ map: tex[0] }), new T.MeshBasicMaterial({ map: tex[1] }));
    const a = c / (colunas - 1), b = l / (linhas - 1), r = sorte() * .22;
    // A onda da troca entra por um lado diferente a cada trecho: da esquerda, de cima, da direita.
    p.atraso = [limita(a * .7 + b * .3 + r - .11), limita(b * .65 + a * .35 + r - .11), limita((1 - a) * .7 + (1 - b) * .3 + r - .11)];
    p.dx = p.nx * .7 + entre(-.4, .4); p.dy = p.ny * .5 + entre(-.4, .4); p.dz = entre(1, 4.2);
    p.r1 = entre(-.5, .5); p.rz = entre(-.5, .5);
    ladrilhos.push(p); grupoA.add(p.g);
  }
  function desenhaA(k, t) {
    const noX = k === 1; // no trecho do meio os ladrilhos tombam para a frente (eixo X); nos outros, giram de lado (eixo Y)
    for (const p of ladrilhos) {
      const a = limita(t * 1.9 - p.atraso[k] * .9);                    // andamento deste ladrilho, atrasado pela onda
      const giro = Math.PI * curva.vai(a), solto = Math.sin(Math.PI * a); // solto: 0 encaixado, 1 no auge da dispersão
      p.g.position.set(p.x + p.dx * solto, p.y + p.dy * solto, p.dz * solto);
      p.g.rotation.set(noX ? giro : p.r1 * solto, noX ? p.r1 * solto : giro, p.rz * solto);
      p.verso.rotation.set(noX ? Math.PI : 0, noX ? 0 : Math.PI, 0);
      p.frente.material.map = tex[k]; p.verso.material.map = tex[k + 1];
      const luz = .45 + .55 * Math.abs(Math.cos(giro));                 // escurece de perfil: dá leitura de volume
      p.frente.material.color.setScalar(luz); p.verso.material.color.setScalar(luz);
    }
  }

  // ───────────────────────── 5. VARIANTE B: BLOCOS DA INTERFACE ─────────────────────────
  // Cada tela tem as próprias peças. Na troca, as peças da tela k saem (para a frente e para fora, sumindo)
  // e as da tela k+1 chegam de costas (verso creme), viram e pousam com um leve passar do ponto.
  const grupoB = new T.Group(); grupo.add(grupoB);
  const creme = 0xE6E0CC;
  const blocos = BLOCOS.map((cortes, s) => cortes.map((corte, i) => {
    const p = peca(corte, new T.MeshBasicMaterial({ map: tex[s], transparent: true }), new T.MeshBasicMaterial({ color: creme, transparent: true }));
    p.atraso = limita((i + sorte() * .8) / cortes.length);   // de cima para baixo, com um pouco de desordem
    p.dx = p.nx * 4.5 + entre(-1.5, 1.5); p.dy = p.ny * 3 + entre(-1.2, 1.2); p.dz = entre(3, 8);
    p.rx = entre(-.9, .9); p.ry = entre(-1.1, 1.1); p.rz = entre(-.35, .35);
    p.lado = sorte() < .5 ? -1 : 1;                           // para que lado dá a meia volta ao chegar
    grupoB.add(p.g); return p;
  }));
  function desenhaB(k, t) {
    blocos.forEach((pecas, s) => pecas.forEach(p => {
      let e, op, rx = p.rx, ry = p.ry;
      if (s === k) {            // saindo
        const a = limita((t - p.atraso * .2) / .55);
        e = curva.sai(a); op = 1 - suave(.72, 1, a); // some só no fim do voo, já longe: nada de névoa sobre a tela
      } else if (s === k + 1) { // chegando
        const b = limita((t - .4 - p.atraso * .18) / .42);
        e = 1 - curva.pousa(b); op = suave(0, .14, b);
        rx = -p.rx * .6; ry = p.lado * Math.PI; // começa de costas
      } else { p.g.visible = false; return; }
      p.g.visible = op > .002;
      p.g.position.set(p.x + p.dx * e * (s === k ? 1 : -.7), p.y + p.dy * e, Math.max(0, p.dz * e));
      p.g.rotation.set(rx * e, ry * e, p.rz * e);
      p.frente.material.opacity = p.verso.material.opacity = op;
      p.frente.material.color.setScalar(1 - .3 * Math.min(1, Math.abs(e))); // peça solta fica um pouco mais escura
    }));
  }

  // ───────────────────────── Quadro ─────────────────────────
  let variante = location.hash === '#b' ? 'b' : 'a', fracao = rolado(), repouso = { rx: 0, ry: 0 };
  function desenha(f = fracao) {
    fracao = f; texto(f);
    const { k, t } = ler(f), onda = Math.sin(Math.PI * t);
    // O conjunto balança um pouco durante a troca e volta ao repouso na parada.
    grupo.rotation.set(repouso.rx + onda * .06, repouso.ry + onda * .2 * (k % 2 ? 1 : -1), 0);
    grupoA.visible = variante === 'a'; grupoB.visible = variante === 'b';
    variante === 'a' ? desenhaA(k, t) : desenhaB(k, t);
    render.render(cena, cam);
  }
  // Enquadra: a tela 3D fica exatamente sobre a caixa .palco (a mesma que posiciona as imagens do modo simples).
  function enquadra() {
    const w = innerWidth, h = canvas.clientHeight || innerHeight, r = palco.getBoundingClientRect(), topo = canvas.getBoundingClientRect().top;
    render.setSize(w, h, false);
    const porPx = LARG / U / r.width;                       // unidades de cena por pixel de página
    cam.aspect = w / h; cam.position.z = h * porPx / 2 / Math.tan(cam.fov * Math.PI / 360); cam.updateProjectionMatrix();
    grupo.position.set((r.left + r.width / 2 - w / 2) * porPx, (h / 2 - (r.top - topo + r.height / 2)) * porPx, 0);
    repouso = w < 760 ? { rx: 0, ry: 0 } : { rx: .02, ry: -.07 }; // em tela larga a tela descansa levemente virada para o texto
    desenha();
  }
  addEventListener('resize', enquadra);
  enquadra();
  document.documentElement.classList.add('com3d');
  enquadra(); // de novo, agora com o canvas visível e medido

  // Seletor de variante
  const botoes = [...document.querySelectorAll('.seletor button')];
  const marca = () => botoes.forEach(b => b.setAttribute('aria-pressed', b.dataset.v === variante));
  botoes.forEach(b => b.addEventListener('click', () => { variante = b.dataset.v; history.replaceState(null, '', '#' + variante); marca(); desenha(); }));
  marca();

  // A rolagem dá o alvo (0 a 1); a cada quadro o número desenhado anda um pouco até ele (inércia) e, ao chegar, os quadros param.
  // Pista fora da tela = alvo parado em 0 ou 1 = nenhum quadro. Não há encaixe nas paradas: quem segura a tela inteira é a PAUSA.
  let alvo = fracao, quadro = 0, antes = 0;
  const passo = agora => {
    const dt = limita((agora - antes) / 1000, 0, .1); antes = agora;
    desenha(aproxima(fracao, alvo, dt, modoFoto ? 0 : AMORTECE));
    quadro = fracao === alvo ? 0 : requestAnimationFrame(passo);
  };
  const aoRolar = () => {
    alvo = rolado();
    if (!quadro && alvo !== fracao) { antes = performance.now() - 16; quadro = requestAnimationFrame(passo); }
  };
  addEventListener('scroll', aoRolar, { passive: true });
  addEventListener('resize', aoRolar);
}

// ───────────────────────── 6. PARTIDA ─────────────────────────
// Modo simples (movimento reduzido ou sem WebGL): só troca a imagem e o título com fade conforme a rolagem.
function modoSimples() { addEventListener('scroll', () => texto(rolado()), { passive: true }); }
texto(rolado());
if (reduz || parametros.has('simples')) modoSimples();
else cena3d().catch(erro => { console.warn('3D indisponível, fica a troca simples:', erro); document.documentElement.classList.remove('com3d'); modoSimples(); });
