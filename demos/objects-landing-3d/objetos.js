// Estudo de efeito: cinco objetos 3D (um por sistema) flutuam, ganham a frente um por vez e se encaixam no hub.
// Sem build. Única dependência: three.js 0.185.0. A rolagem é código próprio: palco preso por position: sticky,
// progresso lido do retângulo do trilho e suavizado por quadro.
// Ordem do arquivo: 1) roteiro e medidas  2) cena e ferramentas  3) os cinco objetos e o hub  4) poses  5) modos.

// ───────────────────────── 1. ROTEIRO E MEDIDAS ─────────────────────────
// A rolagem presa tem 7 paradas: 0 = espalhados, 1 a 5 = um objeto por vez na frente, 6 = todos no hub.
// Para ajustar a composição, mexa só no LAYOUT.
//   x      = fração da meia largura visível (-1 borda esquerda, 0 centro, 1 borda direita), medida em z = 0
//   y, z   = unidades de cena; a tela tem 5,36 de altura (y de -2,68 a 2,68); z negativo = mais longe
//   s      = escala; ry, rz = radianos
const VOLTA = Math.PI * 2;
const PARADAS = 7, TRECHOS = PARADAS - 1;
const ALTURAS_DE_ROLAGEM = 6;                     // quantas alturas de janela a rolagem presa percorre
const PESO = 7;                                   // suavização da rolagem, por segundo: maior = segue mais de perto
const ENTRADA = 1.2;                              // segundos da abertura (texto e vida entram juntos)
const PALAVRA = 'HUB';                            // palavra extrudada na plataforma (só letras que existem no nome_fonte.js)
const LAYOUT = {
  desk: {
    //        x     y     z    s    ry    rz        (parada 0: espalhados, o texto fica embaixo à esquerda)
    solto: [[-.10, 1.30, -1.0, .80, .35, -.08],   // NF Autônoma
            [.80, -1.25, .2, .80, .50, .06],      // Ledgra
            [.78, 1.05, -2.0, .85, -.40, .10],    // RH
            [.30, -.30, 1.0, .80, -.50, 0],       // BI de Vendas
            [-.62, 1.45, -3.2, .90, .30, .12]],   // Velto CRM
    heroi: { x: .42, y: .05, z: 1.5, s: 1.3 },    // o objeto da vez
    //        x     y     z                         (os outros quatro, recuados e esmaecidos pela névoa)
    fundo: [[-.25, 3.0, -8], [.80, 3.5, -9], [1.48, 2.9, -8], [1.42, -2.7, -7.5]],
    sFundo: .9,
    hub: { x: .42, y: -.75, s: 1, tomba: .46 },   // plataforma: centro, escala e quanto ela tomba para a câmera
  },
  cel: {
    solto: [[-.52, 2.0, -1.0, .42, .35, -.08],
            [-.52, .10, 0, .42, .50, .06],
            [.52, .30, -.5, .44, -.40, .10],
            [.02, 1.10, .6, .42, -.50, 0],
            [.52, 1.95, -2.0, .46, .30, .12]],
    heroi: { x: 0, y: .85, z: 0, s: .85 },
    fundo: [[-1.15, 3.45, -8], [1.15, 3.3, -8], [-1.3, -.9, -8], [1.3, -1.1, -8]],
    sFundo: .5,
    hub: { x: 0, y: .6, s: .56, tomba: .5 },
  },
};
// Em que encaixe do hub cada objeto pousa (0 = esquerda ... 4 = direita, num arco atrás das letras).
const ENCAIXE = [0, 1, 3, 2, 4];
const RAIO_ENCAIXE = 1.42, ESCALA_NO_HUB = .62, ALTURA_ENCAIXE = .04, ABERTURA_ENCAIXE = 40; // graus entre encaixes

const DIST = 10, CAMPO = 30;
const rad = g => g * Math.PI / 180;
const MEIA_ALTURA = Math.tan(rad(CAMPO / 2)) * DIST;   // 2,68
const CHAO = .35;                                       // inclinação do chão imaginário onde caem as sombras de contato

const limita = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = f => (f < .5 ? 2 * f * f : 1 - 2 * (1 - f) * (1 - f)); // acelera e freia
const freia = f => 1 - (1 - f) * (1 - f);                            // só freia (quadrática de saída)
const mistura = (a, b, f) => Object.fromEntries(Object.keys(a).map(k => [k, a[k] + (b[k] - a[k]) * f]));
// Os cinco encaixes no tampo do hub: ângulo no arco e posição (x, z).
const ENCAIXES = Array.from({ length: 5 }, (_, i) => {
  const a = rad((i - 2) * ABERTURA_ENCAIXE);
  return { a, x: Math.sin(a) * RAIO_ENCAIXE, z: -Math.cos(a) * RAIO_ENCAIXE };
});

// ───────────────────────── 2. CENA E FERRAMENTAS ─────────────────────────
async function montarCena(canvas) {
  const [THREE, { FontLoader }, { TextGeometry }, { default: dadosFonte }] = await Promise.all([
    import('three'),
    import('three/addons/loaders/FontLoader.js'),
    import('three/addons/geometries/TextGeometry.js'),
    import('./nome_fonte.js'),                     // contornos da Anton (OFL 1.1), copiados para dentro da pasta do demo
  ]);
  const V2 = THREE.Vector2;

  const render = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); // fundo transparente: o degradê é CSS
  render.shadowMap.enabled = true;
  render.shadowMap.type = THREE.PCFShadowMap;
  const cena = new THREE.Scene();
  cena.fog = new THREE.Fog(0xc4c6a4, 11.5, 23);    // névoa na cor do meio do degradê: quem recua esmaece sem transparência
  const camera = new THREE.PerspectiveCamera(CAMPO, 1, 1, 60);
  camera.position.z = DIST;

  // Luz suave: céu claro e chão sálvia (hemisfério), um sol com sombra real e um preenchimento fraco pela direita.
  cena.add(new THREE.HemisphereLight(0xfffaf0, 0xb4bb9a, 2.0));
  const sol = new THREE.DirectionalLight(0xffffff, 1.55);
  sol.position.set(-3.5, 6, 8);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -6.5, right: 6.5, top: 5, bottom: -5, near: 1, far: 30 });
  sol.shadow.bias = -.0005;
  sol.shadow.normalBias = .012;
  sol.shadow.radius = 3;
  cena.add(sol);
  const preenche = new THREE.DirectionalLight(0xfff1e0, .35);
  preenche.position.set(6, 1, 4);
  cena.add(preenche);

  // Materiais foscos, um por cor da paleta.
  const fosco = cor => new THREE.MeshStandardMaterial({ color: cor, roughness: .9, metalness: 0 });
  const M = {
    creme: fosco(0xe6e0cc), papel: fosco(0xf0ebdc), grafite: fosco(0x3a3d40), verde: fosco(0x242e25),
    rosado: fosco(0xe0ccbc), salvia: fosco(0x7f8c68), tinta: fosco(0x1d231c), linha: fosco(0xb3ae98),
  };

  // ── Ferramentas de geometria
  const malha = (pai, geo, material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    pai.add(m);
    return m;
  };
  // Retângulo de cantos arredondados (contorno).
  const contorno = (l, a, r) => {
    const w = l / 2, h = a / 2, f = new THREE.Shape();
    f.moveTo(-w + r, -h); f.lineTo(w - r, -h); f.quadraticCurveTo(w, -h, w, -h + r);
    f.lineTo(w, h - r); f.quadraticCurveTo(w, h, w - r, h);
    f.lineTo(-w + r, h); f.quadraticCurveTo(-w, h, -w, h - r);
    f.lineTo(-w, -h + r); f.quadraticCurveTo(-w, -h, -w + r, -h);
    return f;
  };
  // Extrusão com quina suavizada, centrada na espessura.
  const extrusao = (forma, esp, q) => new THREE.ExtrudeGeometry(forma,
    { depth: esp - 2 * q, bevelEnabled: true, bevelThickness: q, bevelSize: q, bevelSegments: 3, curveSegments: 10 })
    .translate(0, 0, q - esp / 2);
  // Placa: retângulo arredondado no plano XY, espessura em Z, centrada. A quina se ajusta a peças finas.
  const placa = (l, a, esp, r, q = .012) => {
    q = Math.min(q, esp * .3, r * .6);
    return extrusao(contorno(l - 2 * q, a - 2 * q, r - q), esp, q);
  };
  // Bloco: a mesma placa deitada (base arredondada no chão, altura em Y).
  const bloco = (l, alt, prof, r, q) => placa(l, prof, alt, r, q).rotateX(-Math.PI / 2);
  // Disco torneado com a borda arredondada, centrado.
  const disco = (R, h, q = .03) => {
    const p = [new V2(0, -h / 2), new V2(R - q - .002, -h / 2)];
    for (let i = 0; i <= 6; i++) { const a = (i / 6 - 1) * Math.PI / 2; p.push(new V2(R - q + Math.cos(a) * q, -h / 2 + q + Math.sin(a) * q)); }
    for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; p.push(new V2(R - q + Math.cos(a) * q, h / 2 - q + Math.sin(a) * q)); }
    p.push(new V2(R - q - .002, h / 2), new V2(0, h / 2));
    return new THREE.LatheGeometry(p, 72);
  };
  // Anel de funil: parede fina e inclinada (raio de cima e de baixo), bordas arredondadas, centrado na altura.
  const anelFunil = (rCima, rBaixo, h, esp = .06) => {
    const pts = contorno(esp, h, esp * .45).getPoints(5).map(p => new V2(p.x + (rCima + rBaixo) / 2 + (rCima - rBaixo) * p.y / h, p.y));
    pts.push(pts[0].clone());
    return new THREE.LatheGeometry(pts, 72);
  };

  const fonte = new FontLoader().parse(dadosFonte);
  const UM = dadosFonte.resolution / dadosFonte.alturaMaiuscula;                  // tamanho que dá maiúscula = 1
  const avanco = t => [...t].reduce((s, ch) => s + dadosFonte.glyphs[ch].ha, 0) / dadosFonte.alturaMaiuscula;

  // ───────────────────────── 3. OS CINCO OBJETOS E O HUB ─────────────────────────
  // Cada função devolve { grupo, base, heroi, anima }: "base" é a distância do centro até o pé (para pousar no hub),
  // "heroi" são os ângulos [rx, ry] quando o objeto está na frente e "anima(t)" mexe detalhes internos (opcional).

  // 1. NF Autônoma: folha de nota levemente curvada, linhas em relevo e selo de conferido; uma segunda via atrás.
  function nota() {
    const g = new THREE.Group();
    const W = 1.1, H = 1.56, T = .03, REL = .014;
    // A folha encurva só na altura (papel não estica): o pé vem para a frente, o topo cai um pouco para trás.
    const curva = y => { const u = limita(.5 - y / H); return .17 * u ** 2.4 - .09 * (1 - u) ** 3; };
    const queda = y => (curva(y + .001) - curva(y - .001)) / .002;
    // Dobra uma geometria feita no plano para acompanhar a curva da folha.
    const curvar = geo => {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i), z = p.getZ(i), d = queda(y), n = Math.hypot(1, d);
        p.setXYZ(i, p.getX(i), y - z * d / n, curva(y) + z / n);
      }
      geo.computeVertexNormals();
      return geo;
    };
    const folha = () => curvar(new THREE.BoxGeometry(W, H, T, 1, 40, 1));
    const via = malha(g, folha(), M.rosado, .07, .05, -.07);
    via.rotation.z = -.06;
    malha(g, folha(), M.papel);
    // Peça em relevo sobre a folha: (x, y) é o centro.
    const relevo = (l, a, x, y, material, r = Math.min(l, a) / 2 - .001, alt = REL) =>
      malha(g, curvar(placa(l, a, alt, r).translate(x, y, T / 2 + alt / 2 - .002)), material);
    // Linha de texto alinhada à esquerda em x0 (ou à direita, com comprimento negativo).
    const linha = (x0, y, comp, material = M.linha, a = .028) => relevo(Math.abs(comp), a, x0 + comp / 2, y, material);

    relevo(.2, .2, -.35, .58, M.verde, .045, .02);            // marca do emitente
    linha(-.19, .63, .40, M.grafite, .045);                   // razão social
    linha(-.19, .55, .30);
    relevo(.2, .09, .35, .62, M.rosado, .03);                 // número da nota
    relevo(.9, .012, 0, .44, M.grafite, .005, .01);           // fio
    linha(-.45, .36, .36); linha(.45, .36, -.28);
    linha(-.45, .29, .28); linha(.45, .29, -.34);
    relevo(.9, .075, 0, .16, M.grafite, .02, .016);           // cabeçalho dos itens
    [.42, .50, .36, .46, .30].forEach((comp, i) => {          // itens: descrição e valor
      linha(-.45, .06 - i * .09, comp);
      linha(.45, .06 - i * .09, -.14, M.grafite);
    });
    relevo(.42, .012, .24, -.40, M.grafite, .005, .01);       // fio do total
    relevo(.36, .1, .27, -.5, M.verde, .03, .018);            // total

    // Selo de conferido: disco de borda ondulada, aro e marca de conferência em relevo, assentado na curva.
    const selo = new THREE.Group();
    const ys = -.52;
    selo.position.set(-.26, ys, curva(ys) + T / 2 + .012);
    selo.rotation.set(Math.atan(queda(ys)), 0, .2);
    g.add(selo);
    const R = .175, ondas = 16, borda = new THREE.Shape();
    for (let i = 0; i <= ondas * 8; i++) {
      const a = i / (ondas * 8) * VOLTA, r = R + .011 * Math.cos(ondas * a);
      borda[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    malha(selo, extrusao(borda, .03, .007), M.salvia);
    malha(selo, new THREE.TorusGeometry(R * .74, .007, 8, 56), M.creme, 0, 0, .016);
    const traco = (comp, graus, x, y) => {   // traço de ponta redonda saindo de (x, y)
      const m = malha(selo, placa(comp, .034, .016, .0165).translate(comp / 2 - .017, 0, 0), M.creme, x, y, .02);
      m.rotation.z = rad(graus);
    };
    traco(.095, 135, -.025, -.05);
    traco(.2, 50, -.025, -.05);
    return { grupo: g, base: H / 2, heroi: [.08, -.42] };
  }

  // 2. Ledgra: livro-razão de capa dura, lombada com nervuras, cadernos de páginas, divisórias, elástico e marcador.
  function livro() {
    const g = new THREE.Group();
    const W = 1.12, H = 1.5, D = .3, C = .045, q = .012;
    // Perfil da capa visto de cima: capa da frente, lombada e capa de trás numa peça só.
    const perfil = (xDir, folga, esp) => {
      const d = D / 2 + folga, xe = -W / 2 - folga, r = .085 + folga;
      const di = d - esp, xi = xe + esp, ri = Math.max(r - esp, .02), f = new THREE.Shape();
      f.moveTo(xDir, d); f.lineTo(xe + r, d); f.quadraticCurveTo(xe, d, xe, d - r);
      f.lineTo(xe, -d + r); f.quadraticCurveTo(xe, -d, xe + r, -d); f.lineTo(xDir, -d);
      f.lineTo(xDir, -di); f.lineTo(xi + ri, -di); f.quadraticCurveTo(xi, -di, xi, -di + ri);
      f.lineTo(xi, di - ri); f.quadraticCurveTo(xi, di, xi + ri, di); f.lineTo(xDir, di);
      return f;
    };
    const emPe = (forma, alt) => extrusao(forma, alt, q).rotateX(-Math.PI / 2);   // perfil extrudado na altura
    malha(g, emPe(perfil(W / 2, 0, C), H), M.verde);
    [.47, -.47].forEach(y => malha(g, emPe(perfil(-W / 2 + .09, .008, .02), .055), M.salvia, 0, y, 0)); // nervuras
    // Páginas em três cadernos, recuadas em relação à capa.
    const LP = W - C - .06, AP = H - .09, EP = (D - 2 * C) / 3;
    [-1, 0, 1].forEach(i => malha(g, placa(LP, AP, EP - .006, .015, .008), M.papel, C / 2 - .03, 0, i * EP));
    // Divisórias saindo pela frente das páginas.
    [[.40, .07, M.rosado], [.14, 0, M.salvia], [-.12, -.07, M.creme]].forEach(([y, z, cor]) =>
      malha(g, placa(.2, .2, .02, .045), cor, W / 2 + .01, y, z));
    // Etiqueta na capa.
    const zc = D / 2;
    malha(g, placa(.54, .32, .016, .04), M.creme, -.1, .3, zc + .006);
    malha(g, placa(.34, .045, .012, .02), M.tinta, -.16, .35, zc + .018);
    malha(g, placa(.24, .024, .012, .011), M.linha, -.21, .26, zc + .018);
    // Moldura fina em relevo na capa.
    [[.92, .012, -.02, .66], [.92, .012, -.02, -.66], [.012, 1.32, -.474, 0], [.012, 1.32, .434, 0]].forEach(([l, a, x, y]) =>
      malha(g, placa(l, a, .008, .005), M.salvia, x, y, zc + .002));
    // Elástico que fecha o livro: uma cinta saliente dando a volta.
    const xe = W / 2 - .2;
    [zc + .007, -zc - .007].forEach(z => malha(g, placa(.06, H + .03, .016, .006), M.rosado, xe, 0, z));
    [H / 2 + .007, -H / 2 - .007].forEach(y => malha(g, new THREE.BoxGeometry(.06, .016, D + .03), M.rosado, xe, y, 0));
    // Marcador de fita saindo por cima, com o corte em V.
    const fita = new THREE.Shape();
    [[-.045, 0], [.045, 0], [.045, .34], [0, .29], [-.045, .34]].forEach(([x, y], i) => fita[i ? 'lineTo' : 'moveTo'](x, y));
    const marcador = malha(g, new THREE.ExtrudeGeometry(fita, { depth: .008, bevelEnabled: false }), M.rosado, -.2, H / 2 - .13, .03);
    marcador.rotation.set(.1, 0, .07);
    return { grupo: g, base: H / 2 + .015, heroi: [.2, -.62] };
  }

  // 3. RH: crachá com foto, linhas do nome, código de barras, presilha e cordão.
  function cracha() {
    const g = new THREE.Group(), c = new THREE.Group();
    c.scale.setScalar(.82);
    c.position.y = -.5 * .82;
    g.add(c);
    const W = .92, H = 1.24, T = .045, q = .012, yFuro = H / 2 - .11;
    const forma = contorno(W - 2 * q, H - 2 * q, .09 - q);
    forma.holes.push(new THREE.Path(contorno(.2, .05, .024).getPoints(4).map(p => new V2(p.x, p.y + yFuro)))); // rasgo da presilha
    malha(c, extrusao(forma, T, q), M.creme);
    const z = T / 2, rel = (geo, cor, x, y, alt = .014) => malha(c, geo, cor, x, y, z + alt / 2 - .002);
    rel(placa(.76, .12, .014, .04), M.verde, 0, .33);                       // faixa da empresa
    rel(placa(.2, .026, .01, .012), M.creme, -.22, .33, .03);
    rel(placa(.36, .44, .014, .05), M.rosado, -.2, -.02);                   // foto
    const cabeca = malha(c, new THREE.SphereGeometry(.078, 32, 20), M.verde, -.2, .06, z + .012);
    cabeca.scale.z = .45;
    const ombros = new THREE.Shape();
    ombros.moveTo(-.13, 0); ombros.lineTo(.13, 0); ombros.lineTo(.13, .03);
    ombros.quadraticCurveTo(.13, .14, 0, .14); ombros.quadraticCurveTo(-.13, .14, -.13, .03);
    rel(extrusao(ombros, .02, .006), M.verde, -.2, -.215, .03);
    rel(placa(.3, .05, .014, .02), M.tinta, .2, .12);                       // nome
    rel(placa(.26, .026, .012, .012), M.linha, .18, .03);
    rel(placa(.2, .026, .012, .012), M.linha, .15, -.04);
    rel(placa(.15, .07, .014, .03), M.salvia, .125, -.17);                  // setor
    let x = -.34;                                                           // código de barras
    [.014, .026, .012, .034, .012, .02, .03, .012, .024, .012, .034, .016, .012, .028, .014, .022, .012, .03].forEach(l => {
      rel(new THREE.BoxGeometry(l, .11, .01), M.grafite, x + l / 2, -.44, .012);
      x += l + .016;
    });
    // Presilha, argola, conta e cordão (um laço que sobe e volta, caindo um pouco para trás).
    malha(c, placa(.15, .24, .075, .04), M.grafite, 0, yFuro + .08, 0);
    malha(c, new THREE.TorusGeometry(.055, .014, 12, 40), M.grafite, 0, H / 2 + .13, 0);
    const y0 = H / 2 + .22;
    malha(c, new THREE.CylinderGeometry(.04, .04, .09, 24), M.rosado, 0, y0, 0);
    const laco = new THREE.CatmullRomCurve3([[0, 0, 0], [-.07, .1, -.01], [-.22, .32, -.06], [-.3, .56, -.13], [-.17, .76, -.2], [0, .82, -.22],
      [.17, .76, -.2], [.3, .56, -.13], [.22, .32, -.06], [.07, .1, -.01], [0, 0, 0]].map(p => new THREE.Vector3(p[0], p[1] + y0, p[2])));
    malha(c, new THREE.TubeGeometry(laco, 120, .022, 10), M.verde);
    return { grupo: g, base: (H / 2 + .5) * .82, heroi: [.06, -.32] };
  }

  // 4. BI de Vendas: gráfico de barras em blocos empilhados, sobre uma base, na frente de um painel com linhas de grade.
  function grafico() {
    const g = new THREE.Group();
    const topo = -.67;                                                       // tampo da base
    malha(g, bloco(1.56, .1, .74, .1), M.grafite, 0, topo - .05, 0);
    malha(g, placa(1.56, 1.46, .06, .06), M.creme, 0, topo - .04 + .73, -.31);
    [-.34, -.07, .2, .47].forEach(y => malha(g, placa(1.36, .012, .01, .004), M.linha, 0, y, -.275));
    const ALT = .2, VAO = .018;
    [2, 3, 2, 4, 5].forEach((blocos, i) => {
      const x = -.54 + i * .27;
      for (let j = 0; j < blocos; j++)
        malha(g, bloco(.2, ALT, .2, .035), i === 4 ? (j === blocos - 1 ? M.rosado : M.salvia) : M.verde, x, topo + ALT / 2 + j * (ALT + VAO), .03);
      malha(g, bloco(.13, .012, .04, .018, .004), M.linha, x, topo + .005, .25); // etiqueta do eixo
    });
    return { grupo: g, base: -topo + .1, heroi: [.2, -.5] };
  }

  // 5. Velto CRM: funil em quatro anéis que afunilam, com os contatos (esferas) chegando por cima.
  function funil() {
    const g = new THREE.Group();
    [[.78, .62, .26, .43, M.creme], [.56, .43, .24, .12, M.rosado], [.38, .27, .22, -.17, M.salvia], [.2, .165, .3, -.49, M.verde]]
      .forEach(([rc, rb, h, y, cor]) => malha(g, anelFunil(rc, rb, h), cor, 0, y, 0));
    const contatos = [[-.3, .80, .08, M.grafite], [.06, .98, -.1, M.rosado], [.31, .76, .16, M.verde]]
      .map(([x, y, z, cor]) => malha(g, new THREE.SphereGeometry(.068, 28, 18), cor, x, y, z));
    const y0 = contatos.map(m => m.position.y);
    return {
      grupo: g, base: .64, heroi: [.34, -.3],
      anima: t => contatos.forEach((m, i) => { m.position.y = y0[i] + Math.sin(t * 1.1 + i * 2.1) * .03; }),
    };
  }

  // Hub: plataforma em dois andares, cinco encaixes num arco ligados ao centro e a palavra HUB extrudada na frente.
  function plataforma() {
    const g = new THREE.Group();                     // origem no tampo da plataforma
    malha(g, disco(2, .2, .05), M.verde, 0, -.1, 0);
    malha(g, disco(1.62, .14, .04), M.grafite, 0, -.27, 0);
    const aro = malha(g, new THREE.RingGeometry(1.91, 1.94, 120).rotateX(-Math.PI / 2), M.salvia, 0, .002, 0);
    aro.castShadow = false;
    malha(g, disco(.2, .04, .015), M.salvia, 0, .02, -.1);     // miolo: de onde saem os raios
    ENCAIXES.forEach(e => {
      malha(g, disco(.44, ALTURA_ENCAIXE, .015), M.salvia, e.x, ALTURA_ENCAIXE / 2, e.z);
      // Raio do miolo (0, -.1) até a borda do encaixe.
      const dx = e.x, dz = e.z + .1, d = Math.hypot(dx, dz), meio = (.2 + d - .44) / 2 / d;
      const raio = malha(g, new THREE.BoxGeometry(.03, .008, d - .64), M.creme, dx * meio, .004, -.1 + dz * meio);
      raio.rotation.y = Math.atan2(dx, dz);
    });
    // Letras: uma malha por letra, de pé na borda da frente; crescem do tampo quando o hub chega.
    const ALT = .8, larg = avanco(PALAVRA) * ALT, matLetra = [M.creme, M.linha];   // frente clara, lateral mais escura
    let x = -larg / 2;
    const letras = [...PALAVRA].map(ch => {
      const geo = new TextGeometry(ch, { font: fonte, size: UM * ALT, depth: .16, curveSegments: 8 });
      const m = malha(g, geo, matLetra, x, 0, 1.0);
      x += avanco(ch) * ALT;
      return m;
    });
    return { grupo: g, letras };
  }

  const objetos = [nota(), livro(), cracha(), grafico(), funil()];
  const hub = plataforma();
  cena.add(hub.grupo);
  // Sombra de contato: mancha redonda e difusa num chão imaginário, uma por objeto e uma para a plataforma.
  const texSombra = texturaSombra(THREE);
  const novaSombra = () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false, opacity: 0 }));
    m.rotation.x = CHAO;
    cena.add(m);
    return m;
  };
  objetos.forEach(o => { cena.add(o.grupo); o.sombra = novaSombra(); });
  hub.sombra = novaSombra();

  let T;   // tabela de poses da largura atual (ver a parte 4)

  return {
    canvas,
    tamanho(w = canvas.clientWidth, h = canvas.clientHeight, densidade = Math.min(devicePixelRatio, 2)) {
      render.setPixelRatio(densidade);
      render.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      T = montarPoses(MEIA_ALTURA * camera.aspect, objetos);
    },
    // Desenha a cena no ponto p da rolagem (0 a 1). t = segundos (flutuação; 0 e vida = 0 dão a pose parada).
    // ponteiro = { x, y } de -1 a 1; vida = 0 desliga flutuação e reação.
    desenhar(p, t = 0, ponteiro = { x: 0, y: 0 }, vida = 1) {
      const L = T.L, mx = ponteiro.x * vida, my = ponteiro.y * vida;
      const gira = mx * .16, tomba = L.hub.tomba + my * .05;
      const balanco = Math.sin(t * .5) * .035 * L.hub.s * vida;   // o conjunto do hub sobe e desce junto
      const agora = pose(p, T, gira, tomba), h = agora.hub;

      objetos.forEach((o, i) => {
        const q = agora.objetos[i];
        const livre = (1 - q.hub) * vida, fl = q.flut * vida;
        const g = o.grupo;
        g.position.set(
          q.x + mx * .05 * (q.z + 4) * livre,
          q.y + Math.sin(t * .7 + i * 1.7) * .06 * q.s * fl + balanco * q.hub,
          q.z);
        g.rotation.set(
          q.rx + my * .1 * livre + Math.sin(t * .5 + i * 2.9) * .03 * fl,
          q.ry + mx * .22 * livre + Math.sin(t * .42 + i * 2.3) * .08 * fl,
          q.rz + Math.sin(t * .36 + i) * .03 * fl);
        g.scale.setScalar(q.s);
        o.anima?.(t * vida);
        o.sombra.position.set(g.position.x, q.y - (o.base + .32) * q.s, q.z);
        o.sombra.scale.setScalar(q.s * 2);
        o.sombra.material.opacity = q.sombra * .6;
      });

      hub.grupo.visible = h.visivel;
      hub.grupo.position.set(h.x, h.y + balanco, 0);
      hub.grupo.rotation.set(h.tomba + (agora.chegando ? my * .05 : 0), h.ry + gira, 0);
      hub.grupo.scale.setScalar(h.s);
      hub.letras.forEach((m, j) => { m.scale.y = agora.letras[j]; });
      hub.sombra.position.set(h.x, h.y - .75 * h.s, 0);
      hub.sombra.scale.setScalar(h.s * 5.6);
      hub.sombra.material.opacity = h.sombra * .6;
      render.render(cena, camera);
    },
  };
}

// Mancha escura redonda de borda difusa.
function texturaSombra(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'), d = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  d.addColorStop(0, 'rgba(20,24,16,.75)'); d.addColorStop(.45, 'rgba(20,24,16,.32)'); d.addColorStop(1, 'rgba(20,24,16,0)');
  g.fillStyle = d; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

// ───────────────────────── 4. POSES E ROLAGEM (contas puras) ─────────────────────────
// Nada aqui toca em three.js nem no DOM: entra número, sai número. Dá para testar em node.

// Pose de um objeto pousado no encaixe, com a plataforma tombada "tomba" e girada "gira" (reação ao ponteiro).
function noHub(T, i, tomba, gira) {
  const e = ENCAIXES[ENCAIXE[i]], S = T.L.hub.s;
  const cg = Math.cos(gira), sg = Math.sin(gira), ct = Math.cos(tomba), st = Math.sin(tomba);
  const lx = e.x * cg + e.z * sg, lz = -e.x * sg + e.z * cg, ly = ALTURA_ENCAIXE + T.pecas[i].base * ESCALA_NO_HUB;
  return {
    x: T.L.hub.x * T.mw + S * lx, y: T.L.hub.y + S * (ly * ct - lz * st), z: S * (ly * st + lz * ct),
    s: S * ESCALA_NO_HUB, rx: tomba, ry: VOLTA + gira - e.a * .45, rz: 0, flut: 0, sombra: 0, hub: 1,
  };
}

// Monta a tabela de poses (parada x objeto) para a meia largura visível. pecas[i] = { base, heroi: [rx, ry] }.
function montarPoses(meiaLargura, pecas) {
  const L = LAYOUT[meiaLargura < MEIA_ALTURA * .8 ? 'cel' : 'desk'], mw = meiaLargura;
  const T = { L, mw, pecas };
  T.poses = Array.from({ length: PARADAS }, (_, k) => pecas.map((o, i) => {
    const [x, y, z, s, ry, rz] = L.solto[i];
    if (k === 0) return { x: x * mw, y, z, s, rx: .12, ry, rz, flut: 1, sombra: .55, hub: 0 };
    if (k === PARADAS - 1) return noHub(T, i, L.hub.tomba, 0);
    const vez = k - 1;                     // objeto que está na frente nesta parada
    // Chega dando uma volta inteira; quem já teve a sua vez guarda essa volta (não desgira ao recuar).
    if (i === vez) return { x: L.heroi.x * mw, y: L.heroi.y, z: L.heroi.z, s: L.heroi.s, rx: o.heroi[0], ry: o.heroi[1] + VOLTA, rz: 0, flut: .5, sombra: .7, hub: 0 };
    const [fx, fy, fz] = L.fundo[i < vez ? i : i - 1];
    return { x: fx * mw, y: fy, z: fz, s: L.sFundo, rx: .12, ry: ry + (i < vez ? VOLTA : 0), rz, flut: 1, sombra: 0, hub: 0 };
  }));
  T.hubNoLugar = { x: L.hub.x * mw, y: L.hub.y, s: L.hub.s, tomba: L.hub.tomba, ry: 0, sombra: .6 };
  T.hubFora = { ...T.hubNoLugar, y: -MEIA_ALTURA - 3.2 * L.hub.s, tomba: .15, ry: -1.3, sombra: 0 };
  return T;
}

// A linha do tempo inteira numa função: progresso da rolagem (0 a 1) -> valores de cada objeto, do hub e das letras.
// O progresso é cortado em TRECHOS; dentro do trecho, cada objeto vai da pose da parada k à da parada k + 1.
function pose(progresso, T, gira = 0, tomba = T.L.hub.tomba) {
  const pk = limita(progresso) * TRECHOS, k = Math.min(TRECHOS - 1, Math.floor(pk)), lin = pk - k;
  const chegando = k === TRECHOS - 1;                         // último trecho: o hub sobe e todos pousam
  const objetos = T.pecas.map((_, i) => {
    // Cada objeto parte um pouco depois do anterior: o movimento ganha peso e os pousos não são simultâneos.
    const f = suave(limita((lin - i * .045) / .82));
    const a = T.poses[k][i], b = chegando ? noHub(T, i, tomba, gira) : T.poses[k + 1][i];
    const q = mistura(a, b, f);
    if (chegando) q.y += Math.sin(Math.PI * f) * 1.3 * b.s;   // vem por cima e desce no encaixe
    return q;
  });
  const hub = chegando ? mistura(T.hubFora, T.hubNoLugar, suave(limita(lin / .85))) : { ...T.hubFora };
  hub.visivel = chegando && lin > 0;
  const letras = [...PALAVRA].map((_, j) => Math.max(.001, suave(limita(lin * 2.4 - 1.2 - j * .1))));   // crescem do tampo
  return { objetos, hub, letras, chegando };
}

// Progresso da rolagem a partir do retângulo do trilho (getBoundingClientRect) em relação à janela:
// 0 quando o topo do trilho encosta no topo da janela, 1 quando o palco preso (alturaPresa) chega ao fim do trilho.
function progressoDaRolagem(ret, alturaPresa) {
  const curso = ret.height - alturaPresa;
  return curso > 0 ? limita(-ret.top / curso) : 0;
}
const naTela = (ret, alturaJanela) => ret.bottom > 0 && ret.top < alturaJanela;

export { pose, montarPoses, progressoDaRolagem, naTela };   // só para teste; a página não importa nada daqui

// ───────────────────────── 5. MODOS ─────────────────────────
// Só para teste: "?sem3d" força o caminho sem WebGL e "?reduzido" força o de movimento reduzido.
const html = document.documentElement;
const palco = document.getElementById('palco');
const blocos = [...document.querySelectorAll('.cap')].map(s => ({ secao: s, bloco: s.querySelector('.bloco') }));
const movimentoReduzido = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]reduzido/.test(location.search);
const temGL = !/[?&]sem3d/.test(location.search) && !!document.createElement('canvas').getContext('webgl2');

let cena = null;
if (temGL) {
  try { cena = await montarCena(document.getElementById('cena')); }
  catch (erro) { console.warn('Cena 3D indisponível, seguindo só com o texto.', erro); }
}
if (cena && movimentoReduzido) fotosParadas(cena);
else if (cena) rolagemGuiada(cena);
window.__pronto = true;   // aviso para o roteiro de fotos

// Movimento reduzido: sem laço e sem rolagem guiada. Cada bloco vira uma tela com a foto da cena na pose daquela parada.
function fotosParadas(cena) {
  html.classList.add('foto-3d');
  const imagens = blocos.map(b => {
    const img = new Image();
    img.alt = '';
    b.secao.prepend(img);
    return img;
  });
  const fotografar = () => {
    cena.tamanho(innerWidth, innerHeight);
    imagens.forEach((img, k) => { cena.desenhar(k / TRECHOS, 0, undefined, 0); img.src = cena.canvas.toDataURL('image/png'); });
  };
  fotografar();
  let espera;
  addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(fotografar, 200); });
}

function rolagemGuiada(cena) {
  html.classList.add('tem-3d');
  // O palco fica preso por CSS (position: sticky) dentro do trilho, que tem 1 + ALTURAS_DE_ROLAGEM janelas de altura.
  const trilho = document.getElementById('trilho');
  trilho.style.setProperty('--alturas', ALTURAS_DE_ROLAGEM);

  const estado = { p: 0, entrada: 0 };
  const alvo = { x: 0, y: 0 }, ponteiro = { x: 0, y: 0 };
  const barra = document.getElementById('progresso');

  // Camada HTML: o texto da parada some rápido e o da seguinte entra no fim do trecho.
  function textos() {
    const tc = estado.p * TRECHOS;
    blocos.forEach((b, j) => {
      const d = tc - j, visivel = limita(1 - Math.abs(d) / .3) * estado.entrada;
      b.bloco.style.opacity = visivel.toFixed(3);
      b.bloco.style.transform = `translateY(${(-d * 60).toFixed(1)}px)`;
    });
    barra.style.transform = `scaleX(${estado.p.toFixed(4)})`;
  }

  // Laço de quadros: com o trilho na tela a cena é redesenhada sempre (a flutuação ociosa não para).
  // Fora da tela o laço se encerra; o ouvinte de rolagem o acorda de novo.
  let rodando = false, antes = 0, inicio = 0;
  function quadro(agora) {
    const ret = trilho.getBoundingClientRect();
    if (!naTela(ret, innerHeight)) { rodando = false; return; }
    const dt = Math.min(.05, Math.max(0, agora - antes) / 1000); antes = agora;
    // A rolagem dá o alvo; o valor desenhado vai atrás dele um pouco por quadro (peso), sem depender da taxa de quadros.
    const alvoP = progressoDaRolagem(ret, palco.offsetHeight);
    if (!inicio) { inicio = agora; estado.p = alvoP; }           // primeiro quadro: já nasce no ponto da rolagem
    estado.p += (alvoP - estado.p) * (1 - Math.exp(-dt * PESO));
    estado.entrada = freia(limita((agora - inicio) / 1000 / ENTRADA));   // abertura: texto e vida entram juntos
    const k = Math.min(1, dt * 3.5);                 // o ponteiro é seguido com atraso: reação leve, sem tremor
    ponteiro.x += (alvo.x - ponteiro.x) * k;
    ponteiro.y += (alvo.y - ponteiro.y) * k;
    cena.desenhar(estado.p, agora / 1000, ponteiro, estado.entrada);
    textos();
    requestAnimationFrame(quadro);
  }
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    alvo.x = e.clientX / innerWidth * 2 - 1;
    alvo.y = e.clientY / innerHeight * 2 - 1;
  });

  const acordar = () => {
    if (rodando) return;
    rodando = true; antes = performance.now();
    requestAnimationFrame(quadro);
  };
  cena.tamanho();
  addEventListener('scroll', acordar, { passive: true });
  addEventListener('resize', () => { cena.tamanho(); acordar(); });
  acordar();
}
