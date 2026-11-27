// CENA 1: o mergulho na tela. Notebook 3D (copiado do protótipo, sem as letras de cenário) e a câmera que entra nele.
// Dependência em tempo de execução: só three.js 0.185.0 (importmap). O tempo e a rolagem são código deste arquivo.
//
// Como a emenda some:
//   1) a textura da tela (tex_hub.png) é uma foto do próprio hub HTML em repouso, tirada pelo roteiro de fotos;
//   2) a câmera termina exatamente de frente para a tela, na distância em que ela cobre a janela inteira;
//   3) no fim do caminho o hub HTML é desenhado por cima da tela 3D com a MESMA perspectiva (matrix3d calculada
//      dos quatro cantos da tela projetados) e a opacidade sobe; quando chega a 1, sobra só a escala;
//   4) para o desenho do HTML ser o mesmo da foto em qualquer janela, o hub é montado numa "caixa" de largura
//      fixa (1440 px em tela larga, 390 px no celular) e a caixa é ampliada ou reduzida até a janela.
//      No celular a tela do notebook mostra o desenho de celular numa faixa central, com a barra continuada dos lados.
// Um número só comanda tudo: "prog", de 0 (portfólio) a 1 (dentro do hub). O clique anima esse número;
// a rolagem da segunda demonstração escreve nele direto (scrub).

const rad = g => g * Math.PI / 180;
const limita = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const cubica = f => (f < .5 ? 4 * f * f * f : 1 - 4 * (1 - f) ** 3); // acelera e freia, bem plana nas pontas
// Amortecimento: anda de "atual" para "alvo" a fração que cabe em dt segundos (exponencial, igual em qualquer taxa de quadros).
// tau = tempo, em segundos, para vencer 63% do que falta; tau 0 = sem amortecimento. Bem perto do alvo, crava nele.
const aproxima = (atual, alvo, dt, tau) => {
  const v = tau > 0 ? atual + (alvo - atual) * (1 - Math.exp(-dt / tau)) : alvo;
  return Math.abs(alvo - v) < .0004 ? alvo : v;
};
const DURA_CLIQUE = 1.7;   // segundos do mergulho pelo botão (linear; a curva é a cúbica de mergulho())
const TAU_ROLAGEM = .08;   // amortecimento da rolagem; com movimento reduzido vale 0 (segue a rolagem na hora)

const canvas = document.getElementById('cena');
const portfolio = document.getElementById('portfolio');
const hub = document.getElementById('hub');
const secaoRolagem = document.querySelector('.demo.rolagem');
const trilho = document.querySelector('.trilho');
const reduz = matchMedia('(prefers-reduced-motion: reduce)');

// Medidas do notebook em unidades de cena (as mesmas do protótipo).
const L = 3.2, D = 2.15, ESP_BASE = .085, A = 2.1, ESP_TAMPA = .05, RAIO = .14;
const LT = L - .16, AT = LT / 1.6;                    // tela, proporção 16:10
const DIST = 10, CAMPO = 30;                          // câmera no portfólio
const MEIA_ALTURA = Math.tan(rad(CAMPO / 2)) * DIST;  // 2,68

// Pose do notebook no portfólio: x é fração da meia largura visível; y em unidades de cena; s = escala.
const POSE = {
  desk: { x: .40, y: -1.1, rx: .38, ry: -.28, s: 1, aberto: 108 },
  cel: { x: .05, y: -.75, rx: .38, ry: -.28, s: .52, aberto: 108 },
};
// Trecho final do caminho em que o HTML aparece por cima da textura (em "prog").
const EMENDA_DE = .86, EMENDA_ATE = .98;

// ───────────────────────── cena 3D ─────────────────────────
async function montarCena() {
  const [THREE, { RoomEnvironment }] = await Promise.all([
    import('three'),
    import('three/addons/environments/RoomEnvironment.js'),
  ]);
  const render = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); // fundo transparente: o degradê é CSS
  const cena = new THREE.Scene();
  // Plano próximo curto: no fim do mergulho a câmera fica a menos de 2 unidades da tela (no celular).
  const camera = new THREE.PerspectiveCamera(CAMPO, 1, .3, 60);

  const pmrem = new THREE.PMREMGenerator(render);
  const estudio = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  pmrem.dispose();
  cena.add(new THREE.AmbientLight(0xffffff, 2.0));
  const sol = new THREE.DirectionalLight(0xffffff, 1.4);
  sol.position.set(-3, 5, 8);
  cena.add(sol);

  // Retângulo de cantos arredondados (contorno) e placa com espessura e quina suavizada.
  const contorno = (l, a, r) => {
    const w = l / 2, h = a / 2, f = new THREE.Shape();
    f.moveTo(-w + r, -h); f.lineTo(w - r, -h); f.quadraticCurveTo(w, -h, w, -h + r);
    f.lineTo(w, h - r); f.quadraticCurveTo(w, h, w - r, h);
    f.lineTo(-w + r, h); f.quadraticCurveTo(-w, h, -w, h - r);
    f.lineTo(-w, -h + r); f.quadraticCurveTo(-w, -h, -w + r, -h);
    return f;
  };
  const placa = (l, a, esp, r) => { // face da frente em z = 0, espessura para trás
    const q = .012;
    const g = new THREE.ExtrudeGeometry(contorno(l - 2 * q, a - 2 * q, r - q),
      { depth: esp - 2 * q, bevelEnabled: true, bevelThickness: q, bevelSize: q, bevelSegments: 3, curveSegments: 10 });
    return g.translate(0, 0, q - esp);
  };

  const brilho = { envMap: estudio, envMapIntensity: .55 };
  const grafite = new THREE.MeshStandardMaterial({ color: 0x3a3d42, metalness: .6, roughness: .48, ...brilho });
  const preto = new THREE.MeshStandardMaterial({ color: 0x08090a, metalness: .2, roughness: .35, ...brilho });

  // Notebook: a origem fica no centro da base.
  const notebook = new THREE.Group();
  cena.add(notebook);
  notebook.add(new THREE.Mesh(placa(L, D, ESP_BASE, RAIO).rotateX(-Math.PI / 2), grafite)); // tampo em y = 0
  const tampo = new THREE.Mesh(new THREE.PlaneGeometry(L, D).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: texturaTeclado(THREE), transparent: true, depthWrite: false, metalness: .3, roughness: .6, ...brilho }));
  tampo.position.y = .002;
  notebook.add(tampo);
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(L * 2, D * 2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: texturaSombra(THREE), transparent: true, depthWrite: false, opacity: .62 }));
  sombra.position.set(.06, -ESP_BASE - .03, .1);
  notebook.add(sombra);

  // Dobradiça: o grupo "tampa" gira no eixo x, na borda de trás da base.
  const tampa = new THREE.Group();
  tampa.position.set(0, .014, -D / 2 + .03);
  notebook.add(tampa);
  const eixo = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, L * .72, 16).rotateZ(Math.PI / 2), preto);
  eixo.position.copy(tampa.position);
  notebook.add(eixo);
  tampa.add(new THREE.Mesh(placa(L, A, ESP_TAMPA, RAIO).translate(0, A / 2, 0), grafite));
  const moldura = new THREE.Mesh(new THREE.ShapeGeometry(contorno(L - .04, A - .04, RAIO - .02), 10), preto);
  moldura.position.set(0, A / 2, .0015);
  tampa.add(moldura);

  // Tela: sem luz nem mapa de tons, para as cores saírem iguais às do HTML.
  const matTela = new THREE.MeshBasicMaterial({ color: 0x101214, toneMapped: false });
  const tela = new THREE.Mesh(new THREE.PlaneGeometry(LT, AT), matTela);
  tela.position.set(0, A - .08 - AT / 2, .003);
  tampa.add(tela);

  // Texturas: a foto do hub HTML em tela larga e a foto no celular. Se a foto larga ainda não existir,
  // entra a tela 1 do protótipo (aí a emenda fica só no esmaecer).
  const carregador = new THREE.TextureLoader();
  const afinar = t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = render.capabilities.getMaxAnisotropy(); return t; };
  let texLarga = null, fotoCel = null, texCel = null;
  const pronta = Promise.all([
    carregador.loadAsync(window.KX_LANG === 'pt' ? 'tex_hub_pt.png' : 'tex_hub.png').catch(() => carregador.loadAsync('tex/tela_1_en.png')).then(t => { texLarga = afinar(t); }).catch(() => {}),
    new THREE.ImageLoader().loadAsync(window.KX_LANG === 'pt' ? 'tex_hub_cel_pt.png' : 'tex_hub_cel.png').then(i => { fotoCel = i; }).catch(() => {}),
  ]);

  // Câmera: do ponto de vista do portfólio até ficar de frente para a tela, com ela cobrindo a janela.
  // A câmera sempre olha para um alvo: no começo o centro da cena, no fim o centro do trecho da tela.
  const ini = { pos: new THREE.Vector3(0, 0, DIST), alvo: new THREE.Vector3(), cima: new THREE.Vector3(0, 1, 0) };
  const fim = { pos: new THREE.Vector3(), alvo: new THREE.Vector3(), cima: new THREE.Vector3(), quat: new THREE.Quaternion() };
  const alvo = new THREE.Vector3();
  const cantos = [0, 1, 2, 3].map(() => new THREE.Vector3());   // do trecho da tela que cobre a janela
  let larg = 1, alt = 1;

  return {
    pronta,
    // Ajusta o quadro e recalcula o fim do caminho para o tamanho atual da janela.
    // Escolhe o que a tela mostra. No celular monta, num canvas 16:10, a foto de celular na faixa central
    // (a parte da tela que vai cobrir a janela) e continua a barra branca e o fundo do hub para os lados.
    textura(cel, aspecto, altCaixa, altBarra) {
      texCel?.dispose(); texCel = null;
      if (cel && fotoCel) {
        const c = document.createElement('canvas');
        c.width = 2880; c.height = 1800;
        const g = c.getContext('2d'), k = c.height / altCaixa, faixa = c.height * aspecto;
        g.fillStyle = '#eef2f7'; g.fillRect(0, 0, c.width, c.height);
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, (altBarra - 3) * k);
        g.fillStyle = '#1d4ed8'; g.fillRect(0, (altBarra - 3) * k, c.width, 3 * k);
        const cheia = fotoCel.width / aspecto, usa = Math.min(fotoCel.height, cheia);   // altura da foto que cabe na janela
        g.drawImage(fotoCel, 0, 0, fotoCel.width, usa, (c.width - faixa) / 2, 0, faixa, c.height * usa / cheia);
        texCel = afinar(new THREE.CanvasTexture(c));
      }
      const t = texCel ?? texLarga;
      if (t) { matTela.map = t; matTela.color.setScalar(1); matTela.needsUpdate = true; }
    },
    tamanho(w, h, pose) {
      larg = w; alt = h;
      render.setPixelRatio(Math.min(devicePixelRatio, 2));
      render.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      notebook.position.set(pose.x * MEIA_ALTURA * camera.aspect, pose.y, 0);
      notebook.rotation.set(pose.rx, pose.ry, 0);
      notebook.scale.setScalar(pose.s);
      tampa.rotation.x = Math.PI / 2 - rad(pose.aberto);
      notebook.updateMatrixWorld(true);
      // Trecho da tela (16:10) com a proporção da janela: a tela "cobre" a janela, cortando o que sobra.
      // Janela mais larga que 16:10: usa a largura toda e a parte de CIMA da tela (a barra do hub nunca é cortada).
      // Janela mais estreita: usa a altura toda e a faixa central.
      const sw = Math.min(LT, AT * camera.aspect), sh = Math.min(AT, LT / camera.aspect), cy = (AT - sh) / 2;
      [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([x, y], i) => cantos[i].set(x * sw / 2, cy + y * sh / 2, 0).applyMatrix4(tela.matrixWorld));
      const escala = new THREE.Vector3();
      fim.alvo.set(0, cy, 0).applyMatrix4(tela.matrixWorld);
      tela.matrixWorld.decompose(new THREE.Vector3(), fim.quat, escala);
      fim.cima.set(0, 1, 0).applyQuaternion(fim.quat);
      const recuo = (sh * escala.y / 2) / Math.tan(rad(CAMPO / 2));   // distância em que "sh" ocupa a altura toda
      fim.pos.copy(fim.alvo).add(new THREE.Vector3(0, 0, recuo).applyQuaternion(fim.quat));
    },
    // Põe a câmera no ponto "prog" do caminho. O olhar chega à tela antes do corpo: primeiro enquadra, depois entra.
    // No fim a câmera está na frente do trecho da tela, olhando para o centro dele, com o "para cima" da tela.
    mergulho(prog) {
      const olhar = cubica(limita(prog / .6));
      camera.position.lerpVectors(ini.pos, fim.pos, cubica(prog));
      camera.up.lerpVectors(ini.cima, fim.cima, olhar).normalize();
      camera.lookAt(alvo.lerpVectors(ini.alvo, fim.alvo, olhar));
      camera.updateMatrixWorld(true);
    },
    // Onde os quatro cantos da tela caem na janela, em px (ordem: cima esquerda, cima direita, baixo direita, baixo esquerda).
    cantosNaJanela() {
      return cantos.map(c => { const p = c.clone().project(camera); return [(p.x + 1) / 2 * larg, (1 - p.y) / 2 * alt]; });
    },
    desenhar() { render.render(cena, camera); },
  };
}

// Teclado e trackpad sugeridos, em canvas transparente (o grafite da base aparece em volta).
function texturaTeclado(THREE) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 688;
  const g = c.getContext('2d');
  const caixa = (x, y, w, h, r, cor) => { g.fillStyle = cor; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  caixa(70, 78, 884, 318, 10, '#0d0e10');                       // poço do teclado
  const col = 14, lin = 5, folga = 8, tw = (884 - 20 - (col - 1) * folga) / col, th = (318 - 20 - (lin - 1) * folga) / lin;
  for (let l = 0; l < lin; l++) for (let k = 0; k < col; k++) {
    const barra = l === lin - 1 && k >= 4 && k <= 8;            // barra de espaço ocupa 5 colunas
    if (barra && k > 4) continue;
    const x = 80 + k * (tw + folga), y = 88 + l * (th + folga), w = barra ? tw * 5 + folga * 4 : tw;
    caixa(x, y, w, th, 6, '#1e2023');
    caixa(x + 3, y + 1, w - 6, 2, 1, 'rgba(255,255,255,.10)'); // brilho na borda de cima da tecla
  }
  caixa(352, 438, 320, 206, 14, 'rgba(255,255,255,.055)');      // trackpad
  g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 2; g.beginPath(); g.roundRect(352, 438, 320, 206, 14); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Mancha escura de borda difusa (a sombra de um retângulo desenhado fora do canvas).
function texturaSombra(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.shadowColor = 'rgba(14,16,12,1)'; g.shadowBlur = 34; g.shadowOffsetX = 1000;
  g.fillRect(-1000 + 68, 68, 120, 120);
  return new THREE.CanvasTexture(c);
}

// ───────────────────────── perspectiva do HTML ─────────────────────────
// matrix3d que leva o retângulo (0,0)-(w,h) aos quatro pontos dados (homografia): sistema 8x8 resolvido por eliminação.
function matrizParaCantos(w, h, pts) {
  const de = [[0, 0], [w, 0], [w, h], [0, h]], m = [];
  de.forEach(([x, y], i) => {
    const [u, v] = pts[i];
    m.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const f = m[r][c] / m[c][c]; for (let k = c; k < 9; k++) m[r][k] -= f * m[c][k]; }
  }
  const [a, b, c, d, e, f, g, i] = m.map((l, k) => l[8] / l[k]);
  return `matrix3d(${a},${d},0,${g},${b},${e},0,${i},0,0,1,0,${c},${f},0,1)`;
}

// ───────────────────────── estado e aplicação ─────────────────────────
let cena = null;
let pClique = 0, pRolagem = 0;   // as duas fontes de "prog"; vale a maior
let dentro = false;
const corteSeco = () => reduz.matches || !cena;   // sem movimento (ou sem 3D): entrar e sair são cortes simples

// A caixa do hub: largura fixa de desenho e escala até a janela. "exato" = o HTML coincide com a textura.
// Fora das faixas abaixo o hub usa o tamanho real da janela e a emenda vira um esmaecer com desfoque.
const LARG_LARGA = 1440, LARG_CEL = 390;
let caixa = { w: 1, h: 1, z: 1, exato: false, cel: false };
function medirCaixa(w, h) {
  const aspecto = w / h, cel = w < 760;
  let z = 1, exato = false;
  if (cel) { z = w / LARG_CEL; exato = true; }
  else if (aspecto >= 1.6 && w >= 1150 && w <= 2160) { z = w / LARG_LARGA; exato = true; }   // letra entre 0,8 e 1,5 do tamanho
  caixa = { w: w / z, h: h / z, z, exato, cel };
  hub.style.width = caixa.w + 'px';
  hub.style.height = caixa.h + 'px';
}
// Veste o hub: sem argumentos, repouso (só a escala da caixa; visível ou não conforme a classe "dentro").
function vestirHub(opacidade = '', transformacao = `scale(${caixa.z})`, desfoque = '') {
  hub.style.opacity = opacidade;
  hub.style.visibility = opacidade === '' ? '' : 'visible';
  hub.style.transform = transformacao;
  hub.style.filter = canvas.style.filter = desfoque;
}

function aplicar() {
  let prog = Math.max(pClique, pRolagem);
  if (corteSeco()) prog = prog >= .5 ? 1 : 0;
  portfolio.style.setProperty('--vis', limita(1 - prog * 4));
  portfolio.style.setProperty('--vis-v', prog >= .25 ? 'hidden' : 'visible');
  trilho.style.setProperty('--p', pRolagem);

  const agoraDentro = prog >= .999;
  if (agoraDentro !== dentro) {
    dentro = agoraDentro;
    hub.classList.toggle('dentro', dentro);
    hub.inert = !dentro; portfolio.inert = dentro;
    canvas.style.visibility = dentro ? 'hidden' : '';   // dentro do hub o 3D não é desenhado
    if (!dentro) window.hubDemo?.inicioSemAnimar();     // a textura mostra o painel inicial: a saída parte dele
  }
  if (dentro || !cena) { vestirHub(); return; }

  cena.mergulho(prog);
  cena.desenhar();
  // Emenda: o HTML sobe por cima da textura, deformado para coincidir com a tela 3D.
  const a = limita((prog - EMENDA_DE) / (EMENDA_ATE - EMENDA_DE));
  if (a <= 0) { vestirHub(); return; }
  vestirHub(a, matrizParaCantos(caixa.w, caixa.h, cena.cantosNaJanela()),
    caixa.exato ? '' : `blur(${(Math.sin(a * Math.PI) * 6).toFixed(2)}px)`);
}

function ajustar() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  medirCaixa(w, h);
  if (cena) {
    cena.textura(caixa.cel, w / h, caixa.h, hub.querySelector('.barra').offsetHeight);
    cena.tamanho(w, h, caixa.cel ? POSE.cel : POSE.desk);
  }
  aplicar();
}

// ───────────────────────── clique: abrir e voltar ─────────────────────────
// Leva pClique do valor atual até "destino" em DURA_CLIQUE segundos. Um clique no meio cancela o anterior e parte de onde está.
let quadroClique = 0;
function animarClique(destino, depois) {
  cancelAnimationFrame(quadroClique);
  if (corteSeco()) { pClique = destino; aplicar(); depois?.(); return; }
  const de = pClique, inicio = performance.now();
  const passo = agora => {
    const t = limita((agora - inicio) / (DURA_CLIQUE * 1000));
    pClique = de + (destino - de) * t;
    aplicar();
    if (t < 1) quadroClique = requestAnimationFrame(passo); else depois?.();
  };
  quadroClique = requestAnimationFrame(passo);
}

// A página de trás não é travada (a barra de rolagem fica onde está, e a largura não muda no meio do mergulho);
// se ela rolar enquanto o hub está aberto, a volta começa repondo a rolagem de onde se saiu.
let rolagemNaIda = 0;
document.getElementById('abrir').addEventListener('click', () => {
  rolagemNaIda = scrollY;
  animarClique(1, () => hub.querySelector('.sair').focus({ preventScroll: true }));
});
document.getElementById('voltar').addEventListener('click', () => {
  window.hubDemo?.inicioSemAnimar();
  if (pClique > 0) {
    scrollTo({ top: rolagemNaIda, behavior: 'instant' });
    animarClique(0, () => document.getElementById('abrir').focus({ preventScroll: true }));
  } else {
    // Entrou pela rolagem: voltar é rolar até o começo da segunda demonstração; o scrub desfaz o caminho.
    scrollTo({ top: secaoRolagem.offsetTop, behavior: reduz.matches ? 'instant' : 'smooth' });
  }
});

// ───────────────────────── rolagem com scrub ─────────────────────────
// A câmera percorre o caminho entre 5 e 75 centésimos da rolagem da seção; o resto é folga dentro do hub.
const daRolagem = f => limita((f - .05) / .7);
// Fração rolada da seção: 0 quando o topo dela encosta no topo da janela, 1 quando o fim encosta no fim.
// O quadro .preso fica parado nesse trecho por position: sticky (CSS), não por JavaScript.
function fracaoRolada() {
  const r = secaoRolagem.getBoundingClientRect(), curso = r.height - innerHeight;
  return curso > 0 ? limita(-r.top / curso) : 0;
}
// O ouvinte de rolagem só anota o alvo; os quadros andam até ele e param (seção fora da tela = alvo parado = nenhum quadro).
function ligarRolagem() {
  let alvo = fracaoRolada(), f = alvo, quadro = 0, antes = 0;
  const mostrar = () => { pRolagem = daRolagem(f); aplicar(); };
  const passo = agora => {
    const dt = limita((agora - antes) / 1000, 0, .1); antes = agora;
    f = aproxima(f, alvo, dt, reduz.matches ? 0 : TAU_ROLAGEM);
    mostrar();
    quadro = f === alvo ? 0 : requestAnimationFrame(passo);
  };
  const ler = () => {
    alvo = fracaoRolada();
    if (!quadro && alvo !== f) { antes = performance.now() - 16; quadro = requestAnimationFrame(passo); }
  };
  addEventListener('scroll', ler, { passive: true });
  addEventListener('resize', ler);
  mostrar();   // página aberta já rolada: começa no ponto certo, sem animar até lá
}

// ───────────────────────── partida ─────────────────────────
const direto = new URLSearchParams(location.search).has('hub');   // ?hub abre já dentro (cena 2 e foto da textura)
medirCaixa(innerWidth, innerHeight);
if (direto) { pClique = 1; aplicar(); }

try {
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('sem WebGL');
  const c = await montarCena();
  cena = c;
  await c.pronta;
} catch {
  cena = null;
  canvas.hidden = true;
  document.querySelector('.sem3d').hidden = false;
}
ajustar();
addEventListener('resize', ajustar);
document.fonts.ready.then(ajustar);   // a altura da barra do hub (usada na textura do celular) depende da fonte
ligarRolagem();
window.estudo = { pronto: true, ir(p) { pClique = p; aplicar(); } };   // usado pelo roteiro de fotos
