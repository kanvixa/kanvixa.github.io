/* Coil inventory by photo: a simulated phone app measures the wire on each coil and sends the readings to the hub.
   Sample data and ready-made measurements only; no camera, network or AI calls. */
(() => {
  'use strict';
  if (!window.Hub) return;

  const P = (pt, en) => ({ pt, en });
  const EU = P('Visitante (demonstração)', 'Visitor (demo)');

  /* desenhos Lucide (ISC), traço único */
  const IC = {
    celular: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    regua: '<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/>',
    sinal: '<path d="M12 20h.01"/><path d="M2 8.82a15 15 0 0 1 20 0"/><path d="M5 12.859a10 10 0 0 1 14 0"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/>',
    semSinal: '<path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/>',
    bateria: '<rect width="16" height="10" x="2" y="7" rx="2" ry="2"/><line x1="22" x2="22" y1="11" y2="13"/><line x1="6" x2="6" y1="11" y2="13"/><line x1="10" x2="10" y1="11" y2="13"/>',
    bobina: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="2"/>',
    setores: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
    balanca: '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
    imagem: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    nuvem: '<path d="M12 13v8"/><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="m8 17 4-4 4 4"/>',
    ajustes: '<path d="M21 4h-7"/><path d="M10 4H3"/><path d="M21 12h-9"/><path d="M8 12H3"/><path d="M21 20h-5"/><path d="M12 20H3"/><path d="M14 2v4"/><path d="M8 10v4"/><path d="M16 18v4"/>',
    abaixo: '<path d="m6 9 6 6 6-6"/>',
  };

  /* ---------- dados fictícios, com as medidas prontas ---------- */
  const TIPOS = { 1: { nome: P('Poliéster 840', 'Polyester 840'), tubo: 60, cheia: 66 }, 3: { nome: P('Poliéster 1680', 'Polyester 1680'), tubo: 76, cheia: 82 } };
  const SETORES = [
    { id: 1, nome: P('Gaiola Norte 01', 'North creel 01'), aberto: true },
    { id: 2, nome: P('Gaiola Norte 02', 'North creel 02'), aberto: true },
    { id: 3, nome: P('Palete de entrada', 'Inbound pallet'), aberto: true },
    { id: 4, nome: P('Prateleira da expedição', 'Shipping shelf'), aberto: false },
  ];
  /* fotos de exemplo desenhadas (viewBox 300 x 360): [x, y, raio do tubo, raio da borda do fio, marca, fio (mm), peso (kg),
     comprimento (m), Ø total (mm)]; marca 's' = fios soltos cobrem o tubo (medida estimada), 'f' = sem marcação até o toque */
  const FOTOS = {
    gaiola: { tipo: 1, nome: P('Face da gaiola', 'Creel face'), ferro: true,
      bob: [[55, 70, 14, 44, 0, 66.9, 5.7, 67850, 194], [150, 70, 13.6, 40, 0, 60.6, 4.91, 58416, 181], [245, 70, 14.4, 45, 0, 66.3, 5.63, 66990, 193],
        [55, 180, 14, 33, 0, 42.3, 2.91, 34668, 145], [150, 180, 14, 46, 's', 71.3, 6.29, 74917, 203], [245, 180, 13.8, 21, 0, 16.3, 0.83, 9933, 93],
        [55, 290, 14.2, 42, 0, 61.1, 4.97, 59167, 182], [150, 290, 14, 38, 0, 53.5, 4.08, 48559, 167], [245, 290, 13.6, 43, 'f', 67.4, 5.78, 68767, 195]] },
    palete: { tipo: 3, nome: P('Palete de bobinas cheias', 'Pallet of full coils'), palete: true,
      bob: [[80, 65, 18, 55, 0, 75.8, 9.75, 58043, 228], [220, 65, 18, 56, 0, 77.8, 10.15, 60416, 232], [80, 180, 18.4, 54, 0, 71.3, 8.91, 53030, 219],
        [220, 180, 17.6, 55, 0, 78.3, 10.25, 61016, 233], [80, 295, 18, 53, 0, 71.7, 8.98, 53424, 219], [220, 295, 18.2, 56, 0, 76.6, 9.9, 58951, 229]] },
    tremida: { base: 'gaiola', tipo: 1, nome: P('Foto tremida', 'Blurry photo') },
  };
  /* leituras da régua já no hub e a sequência de exemplo do modo rápido (Poliéster 840): [fio (mm), peso (kg), comprimento (m), Ø total (mm)] */
  const REGUA = [[52, 3.91, 46592, 164], [47.5, 3.43, 40850, 155], [18, 0.94, 11232, 96], [61, 4.96, 59048, 182]];
  const RAPIDO = [[44, 3.08, 36608, 148], [57.5, 4.54, 54050, 175], [23, 1.28, 15272, 106], [63, 5.21, 61992, 186], [38.5, 2.55, 30338, 137], [50, 3.7, 44000, 160]];
  const desenhoDe = chave => (FOTOS[chave].base ? FOTOS[FOTOS[chave].base] : FOTOS[chave]);
  /* as marcações prontas da foto, na ordem do desenho */
  function marcasDe(chave) {
    let k = 0;
    return desenhoDe(chave).bob.map(([, , rT, rF, marca, esp, kg, m, D], i) => ({ i, num: marca === 'f' ? null : ++k, rT, rF, est: marca === 's', fora: marca === 'f', desc: false, toque: false, esp, kg, m, D }));
  }
  /* chegada ao banco do hub: a foto ganha número e cada leitura aponta para ela */
  function entregar(d, leituras, foto) {
    if (foto && !foto.id) { foto.id = ++d.seqF; d.fotos.push(foto); }
    leituras.forEach(l => { l.id = ++d.seqB; l.foto = foto ? foto.id : null; d.bobinas.push(l); });
  }
  function semear() {
    const agora = Date.now(), ha = min => new Date(agora - min * 60000);
    const d = { setores: SETORES.map(x => ({ ...x })), bobinas: [], fotos: [], pend: [], seqB: 0, seqF: 100 };
    const deFoto = (setor, chave, tipo, quem, quando) => {
      const marcas = marcasDe(chave);
      marcas.forEach(m => { if (m.fora) Object.assign(m, { fora: false, toque: true, num: marcas.length }); });   // a bobina sem marcação entrou pelo toque
      let n = 1 + d.bobinas.filter(b => b.setor === setor).length;
      entregar(d, marcas.map(m => ({ setor, n: n++, tipo, esp: m.esp, D: m.D, kg: m.kg, m: m.m, metodo: m.est ? 'est' : m.toque ? 'toque' : 'ia', quem, quando, fotoNum: m.num })),
        { setor, chave, tipo, quem, quando, marcas });
    };
    deFoto(4, 'palete', 3, 'Tiago Moura', ha(60 * 26));
    deFoto(1, 'gaiola', 1, 'Sônia Vidal', ha(125));
    REGUA.forEach(([esp, kg, m, D], i) => entregar(d, [{ setor: 2, n: i + 1, tipo: 1, metodo: 'regua', quem: 'Tiago Moura', quando: ha(48 - i * 6), fotoNum: null, esp, kg, m, D }], null));
    return d;
  }
  let db = null;   // sobrevive à troca de idioma

  /* ---------- desenho da foto (SVG com classes; as cores saem dos tokens no bloco de estilo) ---------- */
  const r1 = v => Math.round(v * 10) / 10;
  function svgFoto(chave, marcas, rotulo) {
    const F = desenhoDe(chave);
    const c = (x, y, r, cl) => '<circle class="' + cl + '" cx="' + x + '" cy="' + y + '" r="' + r1(r) + '"/>';
    let s = '<svg class="ib-svg" viewBox="0 0 300 360" role="img" aria-label="' + rotulo + '" focusable="false"><rect class="f-fundo" width="300" height="360"/><g class="f-cena">';
    if (F.palete) s += [122, 238].map(y => '<rect class="f-madeira" x="0" y="' + y + '" width="300" height="9" rx="2"/>').join('');
    if (F.ferro) s += ['M102 0V360', 'M198 0V360', 'M0 125H300', 'M0 235H300'].map(p => '<path class="f-ferro" d="' + p + '"/>').join('');
    F.bob.forEach(([x, y, rT, rF, marca], i) => {
      s += '<g class="f-bob' + (marcas && marcas[i].desc ? ' is-desc' : '') + '">' + c(x, y, rF, 'f-fio') + [1, 2, 3].map(k => c(x, y, rT + (rF - rT) * k / 4, 'f-anel')).join('') + c(x, y, rT, 'f-tubo') + c(x, y, rT * 0.55, 'f-furo');
      if (marca === 's') s += [[-30, -10, 0, 16, 28, -6], [-24, 12, 4, -16, 26, 10], [-12, -24, 10, 0, -4, 26]].map(([a, b, q1, q2, e, f]) => '<path class="f-solto" d="M' + (x + a) + ' ' + (y + b) + 'Q' + (x + q1) + ' ' + (y + q2) + ' ' + (x + e) + ' ' + (y + f) + '"/>').join('');
      s += '</g>';
    });
    s += '</g>';
    if (marcas) marcas.forEach((m, i) => {
      if (m.fora) return;
      const [x, y] = F.bob[i];
      s += c(x, y, m.rT, 'm-tubo' + (m.est ? ' m-est' : '') + (m.desc ? ' m-desc' : '')) + c(x, y, m.rF, 'm-fio' + (m.desc ? ' m-desc' : ''));
    });
    return s + '</svg>';
  }
  const posPino = (x, y) => ({ left: (x / 3).toFixed(2) + '%', top: (y / 3.6).toFixed(2) + '%' });

  const ROT = 'font:700 11px/1.4 var(--ph-font-mono);text-transform:var(--ph-rotulo-case);letter-spacing:max(.06em,var(--ph-rotulo-tracking));font-stretch:var(--ph-rotulo-stretch)';
  const CSS = [
    '.ib-real{min-width:0;color:var(--ph-text)}.ib-real p{margin:0}.ib-real.ib-raiz{container-type:inline-size}',
    '.ib-real .mono{font-family:var(--ph-font-mono);font-variant-numeric:tabular-nums}.ib-real .ib-mudo{font-size:13px;color:var(--ph-text-muted)}.ib-real .ib-nota{font-size:12px;line-height:1.5;color:var(--ph-text-dim)}',
    '.ib-real .ib-rot{' + ROT + ';color:var(--ph-text-dim);margin-top:4px}.ib-real .ib-sub{display:block;font-size:11.5px;color:var(--ph-text-dim)}',
    /* faixa "Controles da demonstração" */
    '.ib-real .ib-demo{border-bottom:1px dashed var(--ph-border-soft);background:var(--ph-surface);font-size:13px;color:var(--ph-text-muted)}',
    '.ib-real .ib-demo summary{cursor:pointer;padding:8px 16px;display:flex;align-items:center;flex-wrap:wrap;gap:4px 8px;list-style:none;' + ROT + ';color:var(--ph-text-dim)}.ib-real .ib-demo summary::-webkit-details-marker{display:none}.ib-real .ib-demo summary:focus-visible{outline:var(--ph-foco-largura) solid var(--ph-focus);outline-offset:-2px}',
    '.ib-real .ib-demo summary .nota{font:400 12px/1.5 var(--ph-font);letter-spacing:0;text-transform:none;font-stretch:100%}.ib-real .ib-demo summary .ph-ico{width:13px;height:13px}.ib-real .ib-demo[open] summary .ph-ico:last-child{transform:rotate(180deg)}',
    '.ib-real .ib-demo .corpo{display:flex;flex-wrap:wrap;align-items:center;gap:10px 22px;padding:2px 16px 12px}.ib-real .ib-demo .ln{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;min-width:0}.ib-real .ib-demo .rt{' + ROT + ';color:var(--ph-text-dim)}.ib-real .ib-demo .ph-input{width:auto;max-width:100%;height:2rem;min-height:2rem;font-size:13px}',
    /* título, celular e hub lado a lado; empilham quando a moldura estreita */
    '.ib-real .ib-sec{margin-bottom:16px}.ib-real .ib-kpis{margin:12px 0}.ib-real .ib-hub{min-width:0}',
    '.ib-real .ib-app{display:grid;grid-template-columns:minmax(0,360px) minmax(0,1fr);gap:20px 28px;align-items:start}',
    '@container (max-width:780px){.ib-real .ib-app{grid-template-columns:minmax(0,1fr)}.ib-real .ib-cel{margin-inline:auto}}',
    '@container (max-width:420px){.ib-real .ib-cel{border-width:6px;border-radius:28px;height:620px}}',
    /* o celular simulado */
    '.ib-real .ib-cel{box-sizing:border-box;width:100%;max-width:360px;height:680px;display:flex;flex-direction:column;background:var(--ph-bg);border:10px solid var(--ph-card-2);outline:1px solid var(--ph-border);border-radius:38px;box-shadow:var(--ph-sombra-alta);overflow:hidden}',
    '.ib-real .ib-cel-barra{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 18px 4px;font:600 11.5px/1.4 var(--ph-font-mono);color:var(--ph-text-2);background:var(--ph-surface)}.ib-real .ib-cel-barra>span{display:inline-flex;align-items:center;gap:4px}.ib-real .ib-cel-barra .ph-ico{width:14px;height:14px}.ib-real .ib-cel-barra .off{color:var(--ph-alerta)}',
    '.ib-real .ib-cel-topo{display:flex;align-items:center;gap:6px;min-height:52px;padding:6px 12px 8px;background:var(--ph-surface);border-bottom:1px solid var(--ph-border)}.ib-real .ib-cel-topo .tt{flex:1;min-width:0}',
    '.ib-real .ib-cel-topo h3{margin:0;font-size:15px;font-weight:700;line-height:1.25;color:var(--ph-text)}.ib-real .ib-cel-topo small{display:block;font-size:11.5px;color:var(--ph-text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.ib-real .ib-cel-corpo{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:12px;display:flex;flex-direction:column;gap:10px;font-size:13px}.ib-real .ib-cel-corpo>.ph-btn{width:100%;justify-content:center;white-space:normal;height:auto;min-height:2.5rem;text-align:center}',
    '.ib-real .ib-marca{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:18px 6px 6px}.ib-real .ib-marca .ph-ico{width:48px;height:48px;color:var(--ph-accent-light)}.ib-real .ib-marca b{font-size:15px}.ib-real .ib-marca span{font-size:12.5px;color:var(--ph-text-muted)}',
    '.ib-real .ib-tot{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.ib-real .ib-tot>div{min-width:0;padding:8px 4px;text-align:center;background:var(--ph-card);border:1px solid var(--ph-border);border-radius:var(--ph-raio-lg)}',
    '.ib-real .ib-tot b{display:block;font:700 16px/1.2 var(--ph-font-mono);color:var(--ph-text)}.ib-real .ib-tot span{font-size:11px;color:var(--ph-text-muted)}',
    '.ib-real .ib-item{display:flex;align-items:center;gap:10px;width:100%;padding:10px;text-align:left;font:inherit;color:var(--ph-text);background:var(--ph-card);border:1px solid var(--ph-border);border-radius:var(--ph-raio-lg);cursor:pointer}',
    '.ib-real .ib-item:hover{border-color:var(--ph-accent)}.ib-real .ib-item:focus-visible{outline:var(--ph-foco-largura) solid var(--ph-focus);outline-offset:2px}.ib-real .ib-item>.ph-ico{width:20px;height:20px;color:var(--ph-accent-light)}',
    '.ib-real .ib-item .tx{flex:1;min-width:0}.ib-real .ib-item .tx b{display:block;font-size:13.5px}.ib-real .ib-item .tx small{display:block;font-size:11.5px;color:var(--ph-text-muted)}',
    '.ib-real .ib-lista{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}.ib-real .ib-lista li{display:flex;align-items:center;gap:10px;padding:7px 10px;background:var(--ph-card);border:1px solid var(--ph-border);border-radius:var(--ph-raio)}',
    '.ib-real .ib-lista .tx{flex:1;min-width:0}.ib-real .ib-lista .n{min-width:26px;text-align:center;font-weight:700;color:var(--ph-text-2)}.ib-real .ib-lista b{display:block;font-size:13.5px}.ib-real .ib-lista small{display:block;font-size:11.5px;color:var(--ph-text-muted)}.ib-real .ib-lista li.is-desc{opacity:.6}',
    '.ib-real .ib-pend{display:flex;gap:8px;align-items:flex-start;padding:9px 10px;border:1px solid var(--ph-alerta);border-radius:var(--ph-raio-lg);background:var(--ph-card);font-size:12.5px;color:var(--ph-text-2)}',
    '.ib-real .ib-pend>.ph-ico{width:18px;height:18px;color:var(--ph-alerta);margin-top:1px}.ib-real .ib-pend>div{display:flex;flex-direction:column;gap:6px;align-items:flex-start;min-width:0}',
    /* a foto: desenho, guia do enquadramento e marcações */
    '.ib-real .ib-foto{position:relative;overflow:hidden;border:1px solid var(--ph-border);border-radius:var(--ph-raio-lg);background:var(--ph-surface)}.ib-real .ib-svgbox{line-height:0}.ib-real .ib-svg{display:block;width:100%;height:auto}',
    '.ib-real .ib-svg .f-fundo{fill:var(--ph-surface)}.ib-real .ib-svg .f-ferro{stroke:var(--ph-text-dim);stroke-width:5;stroke-linecap:round;opacity:.5}.ib-real .ib-svg .f-madeira{fill:var(--ph-card-2);stroke:var(--ph-border)}',
    '.ib-real .ib-svg .f-fio{fill:var(--ph-cor-ambar);fill-opacity:.85}.ib-real .ib-svg .f-anel{fill:none;stroke:var(--ph-bg);stroke-opacity:.3}.ib-real .ib-svg .f-tubo{fill:var(--ph-card-2);stroke:var(--ph-text-dim);stroke-width:1.5}.ib-real .ib-svg .f-furo{fill:var(--ph-bg)}',
    '.ib-real .ib-svg .f-solto{fill:none;stroke:var(--ph-cor-ambar);stroke-width:2.4;stroke-linecap:round}.ib-real .ib-svg .f-cena{transform-origin:150px 180px;transition:transform .6s ease}',
    '.ib-real .ib-visor.is-ajustando .f-cena{transform:scale(1.18) translate(12px,10px)}.ib-real .ib-foto.is-tremida .f-cena{filter:blur(2.4px)}.ib-real .ib-visor.is-ok .f-tubo{stroke:var(--ph-ok);stroke-width:2.5}',
    '.ib-real .ib-svg .m-tubo{fill:none;stroke:var(--ph-info);stroke-width:2}.ib-real .ib-svg .m-fio{fill:none;stroke:var(--ph-ok);stroke-width:2.5}.ib-real .ib-svg .m-est{stroke-dasharray:4 3}.ib-real .ib-svg .m-desc{stroke:var(--ph-text-dim);stroke-dasharray:3 3;opacity:.6}.ib-real .ib-svg .f-bob.is-desc{opacity:.35}',
    '.ib-real .ib-guia{position:absolute;inset:5%;border:2px dashed var(--ph-alerta);border-radius:16px;pointer-events:none;transition:border-color .3s ease}.ib-real .ib-guia.is-ok{border-style:solid;border-color:var(--ph-ok)}',
    '.ib-real .ib-dica{font-size:12.5px;line-height:1.45;color:var(--ph-alerta)}.ib-real .ib-dica.is-ok{color:var(--ph-ok)}.ib-real .ib-est{min-height:1.4em;font:600 13px/1.4 var(--ph-font-mono);text-align:center;color:var(--ph-text-2)}',
    '.ib-real .ib-pino{position:absolute;transform:translate(-50%,-50%);min-width:26px;height:26px;padding:0 6px;border-radius:13px;border:2px solid var(--ph-ok);background:var(--ph-card);color:var(--ph-text);font:700 12px/1 var(--ph-font-mono);display:inline-flex;align-items:center;justify-content:center;cursor:pointer}',
    '.ib-real .ib-pino:focus-visible{outline:var(--ph-foco-largura) solid var(--ph-focus);outline-offset:2px}.ib-real .ib-pino.is-est{border-color:var(--ph-alerta)}.ib-real .ib-pino.is-desc{border-style:dashed;border-color:var(--ph-text-dim);color:var(--ph-text-dim);text-decoration:line-through}',
    '.ib-real .ib-pino.is-add{border-style:dashed;border-color:var(--ph-accent);color:var(--ph-accent-light);font-size:16px}.ib-real .ib-pino.is-ro{cursor:default}.ib-real .ib-pino.is-sel{border-color:var(--ph-accent);box-shadow:0 0 0 3px var(--ph-accent-soft)}',
    '.ib-real .ib-grande .ph-input{height:64px;font:700 32px/1.2 var(--ph-font-mono);text-align:center}',
    /* diálogo da foto guardada */
    '.ib-real .ph-tabela td .ph-btn{white-space:nowrap}.ib-real .ib-dlg{display:grid;gap:12px;min-width:0}.ib-real .ib-fotom{display:grid;gap:12px 18px;grid-template-columns:minmax(0,240px) minmax(0,1fr);align-items:start}',
    '@media (max-width:640px){.ib-real .ib-demo .corpo{padding-inline:12px}.ib-real .ib-fotom{grid-template-columns:minmax(0,1fr)}}',
    '@media (prefers-reduced-motion:reduce){.ib-real .ib-svg .f-cena,.ib-real .ib-guia{transition:none}}',
  ].join('\n');
  function injetarCss() {
    if (document.getElementById('ib-real-css')) return;
    const st = document.createElement('style');
    st.setAttribute('id', 'ib-real-css');
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  Hub.registrar({
    id: 'inventario_bobinas',
    ordem: 11.5,   // depois do Almoxarifado (11) e antes do Controle de veículos (12), como no catálogo
    grupo: P('Operação', 'Operations'),
    icone: 'circle-dashed',
    nome: P('Inventário de bobinas', 'Coil inventory'),
    resumo: P('Aplicativo de celular que mede pela foto o fio de cada bobina: a IA de visão localiza e mede, a calibração por tipo de fio converte em peso e comprimento, e a contagem segue mesmo sem sinal.',
      'A mobile app that measures the wire on each coil from a photo: vision AI finds and measures it, calibration per wire type converts it into weight and length, and counting keeps going even offline.'),
    manual: {
      pt: {
        destaque: 'O Inventário de bobinas é um aplicativo de celular que mede pela foto o fio de cada bobina, para inventários rápidos no chão de fábrica. O tubo, de diâmetro conhecido, é a régua; a IA de visão localiza e mede cada bobina e a calibração por tipo de fio converte a medida em peso e comprimento.',
        oque: 'O que é. Um aplicativo instalável no celular, ligado ao Quorvik Hub e com o mesmo login do hub. A contagem é dividida em setores, e cada bobina medida chega ao hub com o tipo de fio, a medida, o peso e o comprimento estimados, quem mediu e a foto da medição.\n\nO desafio. Contar e pesar muitas bobinas em gaiolas e paletes, no meio da produção, sem tirar cada uma do lugar e sem anotar em papel.\n\nO que muda para quem usa. A câmera ao vivo orienta o enquadramento e o aplicativo recusa foto tremida ou escura. Uma foto da face da gaiola basta: a IA de visão localiza cada bobina e mede do tubo até a borda do fio, e a calibração do tipo de fio converte a medida em peso e comprimento. Antes de salvar, quem conta confere as marcações e corrige com um toque. O modo rápido grava a medida da régua em sequência. Sem sinal no galpão, o celular guarda cada leitura e envia sozinho quando a conexão volta, sem perder nenhuma.\n\nNesta demonstração pública. A tela Aplicativo funciona com dados fictícios e medidas prontas: a câmera é um desenho, sem câmera, rede ou IA de verdade. Setores e leituras e Tipos de fio ficam fora da demonstração pública.',
        finalidade: 'Trocar a contagem no olho e a anotação em papel por uma leitura medida, rastreável e conferível: cada bobina com a medida, o peso estimado, quem mediu e a foto guardada, mesmo onde o sinal não chega.',
        alcance: [
          'Medição pela foto com IA de visão, com o tubo como régua',
          'Câmera ao vivo que orienta o enquadramento e recusa foto tremida ou escura',
          'Calibração por tipo de fio: a medida pelo paquímetro e o peso pela bobina cheia',
          'Contagem por setores, com o login do hub e a foto guardada para conferência',
          'Conferência pelo toque: descartar o que não é bobina e incluir a que ficou sem marcação',
          'Funciona sem sinal e envia sozinho quando a conexão volta, sem perder leitura',
          'Modo rápido para gravar a medida da régua em sequência',
        ],
        tecnologias: ['PWA / JavaScript', 'C# / .NET', 'SQL Server', 'API de IA de visão', 'Service Worker (uso sem sinal)'],
      },
      en: {
        destaque: 'Coil inventory is a mobile app that measures the wire on each coil from a photo, for fast inventories on the factory floor. The tube, of known diameter, is the ruler; vision AI finds and measures each coil, and calibration per wire type converts the measure into weight and length.',
        oque: 'What it is. An app installed on the phone, connected to Quorvik Hub and using the same hub login. The count is split into sectors, and every measured coil reaches the hub with the wire type, the measure, the estimated weight and length, who measured it and the measuring photo.\n\nThe challenge. Counting and weighing many coils in creels and on pallets, in the middle of production, without moving each one and without writing on paper.\n\nWhat changes for users. The live camera guides the framing and the app rejects a blurry or dark photo. One photo of the creel face is enough: vision AI finds each coil and measures from the tube to the wire edge, and the wire type calibration converts the measure into weight and length. Before saving, the counter reviews the marks and fixes them with a tap. Quick mode saves the ruler measure in sequence. With no signal in the warehouse, the phone keeps every reading and sends it on its own when the connection comes back, never losing one.\n\nIn this public demo. The App screen works on fictitious data and ready-made measures: the camera is a drawing, with no real camera, network or AI. Sectors and readings and Wire types are outside the public demo.',
        finalidade: 'Replace counting by eye and writing on paper with a measured, traceable reading that can be checked: every coil with its measure, the estimated weight, who measured it and the photo kept, even where the signal does not reach.',
        alcance: [
          'Measuring from the photo with vision AI, with the tube as the ruler',
          'Live camera that guides the framing and rejects a blurry or dark photo',
          'Calibration per wire type: the measure by the caliper and the weight by a full coil',
          'Counting by sectors, with the hub login and the photo kept for checking',
          'Review by tap: discard what is not a coil and include the one left unmarked',
          'Works offline and sends on its own when the connection comes back, never losing a reading',
          'Quick mode to save the ruler measure in sequence',
        ],
        tecnologias: ['PWA / JavaScript', 'C# / .NET', 'SQL Server', 'Vision AI API', 'Service Worker (offline use)'],
      },
    },
    /* mini tour: só ganchos do módulo (.ib-raiz, data-f, data-aba-id), nada que dependa do idioma */
    tour: [
      { alvo: '.ib-raiz [data-f="demo-camera"]', acao: 'clicar', titulo: P('Um aplicativo para o chão de fábrica', 'An app for the factory floor'),
        texto: P('Quem conta entra com a conta do hub, escolhe o setor e aponta o celular para a face da gaiola. O atalho da demonstração leva direto para a câmera.',
          'The counter signs in with the hub account, picks the sector and points the phone at the creel face. The demo shortcut goes straight to the camera.') },
      { alvo: '.ib-raiz .ib-foto', titulo: P('O tubo é a régua', 'The tube is the ruler'),
        texto: P('Cada tipo de fio tem o diâmetro do tubo conhecido, e é ele que transforma a foto em milímetros. A câmera ao vivo avisa quando o enquadramento está bom.',
          'Each wire type has a known tube diameter, and that is what turns the photo into millimeters. The live camera tells you when the framing is good.') },
      { alvo: '.ib-raiz [data-f="cel-disparo"]', acao: 'clicar', titulo: P('Uma foto, todas as bobinas', 'One photo, every coil'),
        texto: P('A IA de visão localiza cada bobina e mede do tubo até a borda do fio. A calibração do tipo converte em peso e comprimento.',
          'Vision AI finds each coil and measures from the tube to the wire edge. The type calibration converts it into weight and length.') },
      { alvo: '.ib-raiz .ib-rev', antes: 'fechar-dialogos', titulo: P('Conferir antes de salvar', 'Review before saving'),
        texto: P('Cada marcação traz o número da bobina: um toque descarta, outro inclui a que ficou sem marcação. Sem sinal, o celular guarda tudo e envia sozinho depois.',
          'Each mark carries the coil number: one tap discards, another includes the one left unmarked. Without signal, the phone keeps everything and sends it later on its own.') },
      { alvo: '.ib-raiz [data-aba-id="tipos"]', acao: 'clicar', titulo: P('Calibração por tipo de fio', 'Calibration per wire type'),
        texto: P('No escritório, cada tipo de fio é calibrado com o paquímetro e com uma bobina cheia de peso conhecido, e cada setor mostra as leituras com a foto guardada.',
          'In the office, each wire type is calibrated with the caliper and with a full coil of known weight, and each sector shows the readings with the photo kept.') },
      { alvo: '.ib-raiz .ph-fora', titulo: P('Fora desta demonstração', 'Outside this demo'),
        texto: P('Setores e leituras e Tipos de fio não fazem parte desta demonstração.', 'Sectors and readings and Wire types are not part of this demo.') },
    ],

    montar(el, api) {
      if (!db) db = semear();
      injetarCss();
      const { t, h, ui, fmt } = api;
      const E = api.estado;
      if (E.cel === undefined) Object.assign(E, { cel: 'setores', logado: false, setor: 2, foto: 'gaiola', online: true, enq: 'ajustando', erroFoto: null, analise: null, rapSeq: [], rapI: 0 });
      const raiz = h('div', { class: 'ib-real ib-raiz' });
      el.append(raiz);
      let cel = null, hub = null, selFoto = null;

      /* ---------- apoio ---------- */
      const setorDe = id => db.setores.find(x => x.id === id);
      const mm = v => fmt.num(v, 1) + ' mm';
      const kg = v => fmt.num(v, 2) + ' kg';
      const mt = v => fmt.num(Math.round(v)) + ' m';
      const plural = (n, um, varios) => fmt.num(n) + ' ' + t(n === 1 ? um : varios);
      const BOB = [P('bobina', 'coil'), P('bobinas', 'coils')];
      const soma = (l, k) => l.reduce((a, x) => a + x[k], 0);
      const focar = f => { const x = f && raiz.querySelector('[data-f="' + f + '"]'); if (x) x.focus(); };
      const bt = (o, f) => { const b = ui.botao(o); if (f) b.setAttribute('data-f', f); return b; };
      const estreito = () => { try { return matchMedia('(max-width: 639.98px)').matches; } catch (e) { return false; } };
      const fora = titulo => (ui.foraDaDemo ? ui.foraDaDemo({ titulo }) : ui.vazio({ icone: 'info', titulo, texto: P('Esta tela fica fora da demonstração pública.', 'This screen is outside the public demo.') }));
      const doHub = id => db.bobinas.filter(b => id == null || b.setor === id);
      const pendDe = id => db.pend.filter(p => id == null || p.setor === id);
      const nPend = id => pendDe(id).reduce((a, p) => a + p.leituras.length, 0);
      const doCelular = id => doHub(id).concat(...pendDe(id).map(p => p.leituras));   // o que o celular sabe: no hub e guardado nele
      const proxN = id => 1 + doHub(id).length + nPend(id);
      const METODO = { ia: [P('IA pela foto', 'AI from photo'), 'info'], est: [P('Estimada', 'Estimated'), 'alerta'], toque: [P('Toque na foto', 'Photo tap'), 'info'], regua: [P('Régua', 'Ruler'), 'neutro'] };
      const ENCERRADO = P('Setor encerrado: não aceita novas bobinas. Reabrir é restrito aos administradores.', 'Sector closed: it takes no new coils. Reopening is restricted to administrators.');
      /* o rastro do kit, em visão resumida; ao fechar, o foco vai ao controle redesenhado (data-f) e não ao painel da aba */
      const rastro = o => ui.backend({ ...o, aoFechar: () => { if (o.foco) api.depois(() => focar(o.foco)); } });

      /* ---------- faixa "Controles da demonstração" ---------- */
      function faixa() {
        selFoto = ui.select({ ariaLabel: P('Foto de exemplo', 'Sample photo'), valor: E.foto,
          opcoes: [['gaiola', P('Face da gaiola, nove bobinas', 'Creel face, nine coils')], ['palete', P('Palete de entrada, seis bobinas', 'Inbound pallet, six coils')], ['tremida', P('Foto tremida', 'Blurry photo')]].map(([valor, texto]) => ({ valor, texto })),
          aoMudar: v => { E.foto = v; E.erroFoto = null; E.enq = 'ajustando'; atualizar(); } });
        selFoto.setAttribute('data-f', 'demo-foto');
        const sinal = ui.marcar({ rotulo: P('Celular sem sinal', 'Phone without signal'), alternar: true, marcado: !E.online, aoMudar: v => trocarSinal(!v) });
        sinal.input.setAttribute('data-f', 'demo-sinal');
        return h('details', { class: 'ib-demo', open: E.demoAberto != null ? E.demoAberto : !estreito(), ontoggle: ev => { E.demoAberto = !!ev.target.open; } },
          h('summary', null, api.icone(IC.ajustes), h('span', null, P('Controles da demonstração', 'Demo controls')), h('span', { class: 'nota' }, P('ajudas da demonstração, fora do aplicativo', 'demo aids, not part of the app')), api.icone(IC.abaixo)),
          h('div', { class: 'corpo' },
            h('div', { class: 'ln' }, h('span', { class: 'rt' }, P('Foto de exemplo', 'Sample photo')), selFoto),
            h('div', { class: 'ln' }, sinal),
            h('div', { class: 'ln' }, bt({ texto: P('Abrir a câmera do setor', 'Open the sector camera'), icone: IC.camera, tamanho: 'p', aoClicar: atalhoCamera }, 'demo-camera'))));
      }
      function atalhoCamera() {
        Object.assign(E, { logado: true, setor: 2, cel: 'camera', foto: 'gaiola', enq: 'ajustando', erroFoto: null, analise: null });
        selFoto.value = 'gaiola';
        abas.ir('app');
      }
      function trocarSinal(on) {
        E.online = on;
        atualizar();
        if (on && db.pend.length) enviar(false);
      }
      function atualizar(foco) {
        if (cel && cel.isConnected) { pintarCel(); pintarHub(); } else abas.recarregar();
        focar(foco);
      }

      /* ---------- aba Aplicativo: o celular e o hub ao lado ---------- */
      function telaApp(pn) {
        cel = h('div', { class: 'ib-cel', role: 'region', 'aria-label': P('Celular simulado com o aplicativo', 'Simulated phone with the app') });
        hub = h('div', { class: 'ib-hub' });
        pn.append(
          h('div', { class: 'ib-sec' },
            h('p', { class: 'ph-kicker' }, P('aplicativo de celular · chão de fábrica', 'mobile app · factory floor')),
            h('h2', { class: 'ph-h1' }, P('Contagem pela foto', 'Counting from the photo')),
            h('p', { class: 'ph-sub' }, P('À esquerda, o aplicativo no celular de quem conta. À direita, o hub recebendo cada leitura do setor.', 'On the left, the app on the counter\'s phone. On the right, the hub receiving each reading of the sector.'))),
          h('div', { class: 'ib-app' }, cel, hub));
        pintarCel();
        pintarHub();
      }
      const ir = (tela, foco) => {
        E.cel = tela;
        if (tela === 'camera') { E.enq = 'ajustando'; E.erroFoto = null; }
        pintarCel(); pintarHub(); focar(foco);
      };
      function pintarCel() {
        if (!cel) return;
        const tela = (E.logado ? TELAS[E.cel] : celLogin)();
        cel.replaceChildren(
          h('div', { class: 'ib-cel-barra' }, h('span', null, fmt.hora(new Date())),
            h('span', { class: E.online ? 'on' : 'off' }, api.icone(E.online ? IC.sinal : IC.semSinal), E.online ? '4G' : P('Sem sinal', 'No signal')),
            h('span', null, api.icone(IC.bateria), '82%')),
          h('div', { class: 'ib-cel-topo' },
            tela.voltar && bt({ icone: 'voltar', titulo: P('Voltar', 'Back'), tom: 'fantasma', tamanho: 'p', aoClicar: tela.voltar }, 'cel-voltar'),
            h('div', { class: 'tt' }, h('h3', null, tela.titulo), tela.sub && h('small', null, tela.sub))),
          h('div', { class: 'ib-cel-corpo' }, E.logado && faixaPend(), tela.corpo));   // a fila do celular aparece em toda tela, como no aplicativo
      }
      const totais = l => h('div', { class: 'ib-tot' },
        [[fmt.num(l.length), P('bobinas', 'coils')], [fmt.num(soma(l, 'esp'), 0), P('mm de fio', 'mm of wire')], [fmt.num(soma(l, 'kg'), 1), P('kg estimados', 'est. kg')]]
          .map(([v, r]) => h('div', null, h('b', null, v), h('span', null, r))));
      const linhaCel = b => h('li', null, h('span', { class: 'n mono' }, b.n), h('span', { class: 'tx' }, h('b', { class: 'mono' }, mm(b.esp)), h('small', null, kg(b.kg) + ' · ' + t(METODO[b.metodo][0]))),
        b.id ? null : ui.badge(P('No celular', 'On the phone'), 'alerta'));
      function faixaPend() {
        const n = nPend();
        if (!n) return null;
        return h('div', { class: 'ib-pend', role: 'status' }, api.icone(IC.nuvem),
          h('div', null,
            h('p', null, plural(n, P('bobina guardada no celular, aguardando conexão para envio ao banco.', 'coil stored on the phone, waiting for a connection to go to the database.'), P('bobinas guardadas no celular, aguardando conexão para envio ao banco.', 'coils stored on the phone, waiting for a connection to go to the database.'))),
            bt({ texto: P('Enviar agora', 'Send now'), icone: IC.nuvem, tamanho: 'p', aoClicar: () => enviar(true) }, 'cel-enviar')));
      }

      function celLogin() {
        return { titulo: P('Inventário de Bobinas', 'Coil Inventory'), sub: P('Medição pela foto', 'Measuring from the photo'),
          corpo: [
            h('div', { class: 'ib-marca' }, api.icone(IC.bobina), h('b', null, P('Acesso com a conta do hub', 'Sign in with the hub account')), h('span', null, P('O mesmo e-mail e a mesma senha do Quorvik Hub.', 'The same email and password as Quorvik Hub.'))),
            ui.campo({ rotulo: P('E-mail', 'Email'), valor: 'counting@demo-company.example', desabilitado: true }),
            bt({ texto: P('Entrar', 'Sign in'), icone: 'chave', tom: 'primario', aoClicar: () => { E.logado = true; ir('setores', 'cel-setor-' + E.setor); ui.toast(P('Sessão iniciada com a conta do hub.', 'Signed in with the hub account.')); } }, 'cel-entrar'),
            h('p', { class: 'ib-nota' }, P('Na demonstração o acesso já vem preenchido e nada sai do navegador.', 'In the demo the sign-in comes pre-filled and nothing leaves the browser.'))] };
      }
      function celSetores() {
        return { titulo: P('Inventário de fechamento', 'Closing inventory'), sub: P('Contagem aberta · DEMO CO.', 'Open count · DEMO CO.'),
          corpo: [totais(doCelular()), h('p', { class: 'ib-rot' }, P('Setores', 'Sectors')),
            db.setores.map(s => {
              const l = doCelular(s.id);
              return h('button', { type: 'button', class: 'ib-item', 'data-f': 'cel-setor-' + s.id, onclick: () => { E.setor = s.id; ir('setor', 'cel-foto'); } },
                api.icone(IC.setores), h('span', { class: 'tx' }, h('b', null, s.nome), h('small', null, plural(l.length, ...BOB) + ' · ' + kg(soma(l, 'kg')))),
                ui.badge(s.aberto ? P('Aberto', 'Open') : P('Encerrado', 'Closed'), s.aberto ? 'ok' : 'neutro'));
            }),
            h('p', { class: 'ib-nota' }, P('Bobina só entra em setor aberto. Encerrar e reabrir ficam com o escritório.', 'Coils only go into an open sector. Closing and reopening belong to the office.'))] };
      }
      function celSetor() {
        const s = setorDe(E.setor), l = doCelular(s.id), ult = l.slice().sort((a, b) => b.n - a.n).slice(0, 6);
        return { titulo: s.nome, sub: P('Inventário de fechamento', 'Closing inventory'), voltar: () => ir('setores', 'cel-setor-' + s.id),
          corpo: [totais(l),
            !s.aberto && ui.aviso(ENCERRADO, 'alerta'),
            bt({ texto: P('Medir pela foto (IA)', 'Measure from the photo (AI)'), icone: IC.camera, tom: 'primario', desabilitado: !s.aberto, aoClicar: () => ir('camera', 'cel-disparo') }, 'cel-foto'),
            bt({ texto: P('Modo rápido: digitar a régua', 'Quick mode: type the ruler reading'), icone: IC.regua, desabilitado: !s.aberto, aoClicar: () => { E.rapSeq = []; ir('rapido', 'rap-gravar'); } }, 'cel-rapido'),
            h('p', { class: 'ib-rot' }, P('Bobinas do setor', 'Coils in this sector')),
            ult.length ? h('ul', { class: 'ib-lista' }, ult.map(linhaCel)) : h('p', { class: 'ib-nota' }, P('Nenhuma bobina medida neste setor ainda.', 'No coil measured in this sector yet.'))] };
      }
      const DICA_AJ = P('Afaste um pouco: há bobinas cortadas na borda da foto.', 'Step back a little: some coils are cut off at the edge of the photo.');
      const DICA_OK = P('Enquadramento bom: bobinas inteiras e celular paralelo à face. Segure firme.', 'Good framing: whole coils and the phone parallel to the face. Hold steady.');
      const rotuloFoto = (chave, marcas) => t(P('Foto de exemplo: ', 'Sample photo: ')) + t(FOTOS[chave].nome).toLowerCase() + (marcas ? ', ' + plural(marcas.filter(m => !m.fora && !m.desc).length, P('bobina marcada', 'coil marked'), P('bobinas marcadas', 'coils marked')) : '') + '.';
      function celCamera() {
        const s = setorDe(E.setor), tipo = TIPOS[FOTOS[E.foto].tipo], ok = E.enq === 'ok';
        const guia = h('div', { class: 'ib-guia' + (ok ? ' is-ok' : ''), 'aria-hidden': 'true' });
        const visor = h('div', { class: 'ib-foto ib-visor ' + (ok ? 'is-ok' : 'is-ajustando') + (E.foto === 'tremida' ? ' is-tremida' : '') }, h('div', { class: 'ib-svgbox', html: svgFoto(E.foto, null, rotuloFoto(E.foto)) }), guia);
        const dica = h('p', { class: 'ib-dica' + (ok ? ' is-ok' : ''), role: 'status' }, ok ? DICA_OK : DICA_AJ);
        if (!ok) api.depois(() => {          // a câmera ao vivo: o enquadramento assenta e o guia fica verde
          if (E.cel !== 'camera' || !visor.isConnected) return;
          E.enq = 'ok';
          visor.classList.remove('is-ajustando'); visor.classList.add('is-ok'); guia.classList.add('is-ok'); dica.classList.add('is-ok');
          dica.textContent = t(DICA_OK);
        }, 900);
        return { titulo: P('Medir pela foto', 'Measure from the photo'), sub: s.nome, voltar: () => ir('setor', 'cel-foto'),
          corpo: [h('p', { class: 'ib-nota' }, P('Tipo de fio: ', 'Wire type: '), h('b', null, tipo.nome), P(' · tubo Ø ' + tipo.tubo + ' mm, a régua da foto.', ' · tube Ø ' + tipo.tubo + ' mm, the ruler of the photo.')),
            visor, dica, E.erroFoto && ui.aviso(E.erroFoto, 'erro'), !s.aberto && ui.aviso(ENCERRADO, 'alerta'),
            bt({ texto: P('Fotografar', 'Take photo'), icone: IC.camera, tom: 'primario', desabilitado: !s.aberto, aoClicar: fotografar }, 'cel-disparo')] };
      }
      function fotografar() {
        if (E.foto === 'tremida') {       // conferência da foto no próprio celular: funciona até sem sinal
          E.erroFoto = P('A foto ficou tremida. Mantenha o celular parado e tire novamente.', 'The photo came out blurry. Hold the phone still and take it again.');
          E.enq = 'ajustando'; pintarCel(); focar('cel-disparo'); return;
        }
        if (!E.online) {
          E.erroFoto = P('Sem conexão com o servidor: a medição pela IA precisa de sinal. O modo rápido grava no celular e envia sozinho quando a conexão voltar.', 'No connection to the server: AI measuring needs signal. Quick mode saves on the phone and sends on its own when the connection comes back.');
          pintarCel(); focar('cel-disparo'); return;
        }
        const tipo = TIPOS[FOTOS[E.foto].tipo], s = setorDe(E.setor), marcas = marcasDe(E.foto);
        const nIa = marcas.filter(m => !m.fora).length, nFora = marcas.length - nIa;
        rastro({
          titulo: P('Medir pela foto', 'Measure from the photo'), subtitulo: [t(s.nome), t(FOTOS[E.foto].nome), t(tipo.nome)].join(' · '),
          passos: [
            { tipo: 'arquivo', ms: 60, titulo: P('O celular confere a nitidez e a luz da foto e reduz o tamanho', 'The phone checks the sharpness and light of the photo and reduces its size') },
            { tipo: 'api', ms: 140, titulo: P('A foto vai para a API do hub, com o login de quem conta', 'The photo goes to the hub API, with the counter\'s login') },
            { tipo: 'ia', ms: 1400, titulo: P('A IA de visão localiza cada bobina e marca o tubo e a borda do fio', 'Vision AI finds each coil and marks the tube and the wire edge') },
            { tipo: 'regra', ms: 30, titulo: P('O tubo é a régua: a borda do fio vira milímetros', 'The tube is the ruler: the wire edge turns into millimeters') },
            marcas.some(m => m.est) && { tipo: 'regra', ms: 20, estado: 'alerta', titulo: P('Bobina sem tubo visível recebe medida estimada', 'A coil with no visible tube gets an estimated measure') },
            { tipo: 'regra', ms: 20, titulo: P('Peso e comprimento pela calibração do tipo de fio', 'Weight and length from the wire type calibration') },
          ],
          resumo: P(plural(nIa, ...BOB) + ' medidas na foto' + (nFora ? ', uma sem marcação para incluir pelo toque' : '') + '. Nada foi gravado ainda: quem conta confere e salva.', plural(nIa, ...BOB) + ' measured in the photo' + (nFora ? ', one unmarked to include by tap' : '') + '. Nothing is saved yet: the counter reviews and saves.'),
          aoConcluir: () => { E.analise = { foto: E.foto, tipo: FOTOS[E.foto].tipo, setor: s.id, marcas }; E.erroFoto = null; E.cel = 'revisao'; pintarCel(); },
          foco: 'cel-salvar',
        });
      }
      function celRevisao() {
        const A = E.analise, tipo = TIPOS[A.tipo], F = desenhoDe(A.foto), s = setorDe(A.setor);
        const vivas = A.marcas.filter(m => !m.fora), incl = vivas.filter(m => !m.desc);
        const pinos = A.marcas.map(m => {
          const [x, y] = F.bob[m.i];
          if (m.fora) {
            const rot = t(P('Bobina sem marcação: tocar para a IA medir', 'Unmarked coil: tap for the AI to measure'));
            return h('button', { type: 'button', class: 'ib-pino is-add', style: posPino(x, y), 'data-f': 'pino-' + m.i, title: rot, 'aria-label': rot, onclick: () => incluirToque(m) }, '+');
          }
          const rot = t(m.desc ? P('Bobina ' + m.num + ' descartada: tocar para incluir de novo', 'Coil ' + m.num + ' discarded: tap to include it again') : P('Bobina ' + m.num + ', ' + mm(m.esp) + ': tocar para descartar', 'Coil ' + m.num + ', ' + mm(m.esp) + ': tap to discard'));
          return h('button', { type: 'button', class: 'ib-pino' + (m.est ? ' is-est' : '') + (m.desc ? ' is-desc' : ''), style: posPino(x, y), 'data-f': 'pino-' + m.i, title: rot, 'aria-label': rot,
            onclick: () => { m.desc = !m.desc; pintarCel(); focar('pino-' + m.i); } }, String(m.num));
        });
        const nToque = vivas.filter(m => m.toque).length;
        return { titulo: P('Conferir a foto', 'Review the photo'), sub: [s.nome, ' · ', tipo.nome], voltar: () => { E.analise = null; ir('camera', 'cel-disparo'); },
          corpo: [
            h('div', { class: 'ib-rev' },
              h('div', { class: 'ib-foto' }, h('div', { class: 'ib-svgbox', html: svgFoto(A.foto, A.marcas, rotuloFoto(A.foto, A.marcas)) }), pinos),
              h('p', { class: 'ib-dica is-ok', role: 'status' }, plural(vivas.length - nToque, P('bobina localizada pela IA', 'coil found by the AI'), P('bobinas localizadas pela IA', 'coils found by the AI')), nToque ? [' + ', plural(nToque, P('pelo toque', 'by tap'), P('pelo toque', 'by tap'))] : '', '. ',
                P('Toque numa marcação para descartar ou incluir de novo.', 'Tap a mark to discard it or include it again.'), A.marcas.some(m => m.fora) ? [' ', P('O + marca uma bobina que ficou sem marcação.', 'The + flags a coil left unmarked.')] : ''),
              vivas.some(m => m.est && !m.desc) && h('p', { class: 'ib-nota' }, P('Tracejada: o tubo está encoberto por fios soltos e a medida usa os tubos vizinhos.', 'Dashed: the tube is hidden by loose wire and the measure uses the neighboring tubes.')),
              totais(incl),
              h('ul', { class: 'ib-lista' }, vivas.map(m => h('li', { class: m.desc ? 'is-desc' : null }, h('span', { class: 'n mono' }, m.num),
                h('span', { class: 'tx' }, h('b', { class: 'mono' }, mm(m.esp)), h('small', null, kg(m.kg) + ' · ' + mt(m.m))),
                m.desc ? ui.badge(P('Descartada', 'Discarded'), 'neutro') : m.est ? ui.badge(P('Estimada', 'Estimated'), 'alerta') : m.toque ? ui.badge(P('Toque', 'Tap'), 'info') : null)))),
            bt({ texto: t(P('Salvar ', 'Save ')) + plural(incl.length, ...BOB), icone: 'check', tom: 'primario', desabilitado: !incl.length, aoClicar: salvarFoto }, 'cel-salvar'),
            bt({ texto: P('Descartar foto', 'Discard photo'), tom: 'fantasma', aoClicar: () => { E.analise = null; ir('setor', 'cel-foto'); } }, 'cel-descartar')] };
      }
      function incluirToque(m) {
        const A = E.analise;
        rastro({
          titulo: P('Incluir pelo toque', 'Include by tap'), subtitulo: t(setorDe(A.setor).nome) + ' · ' + t(FOTOS[A.foto].nome),
          passos: [
            { tipo: 'arquivo', ms: 40, titulo: P('O celular recorta a foto em volta do toque', 'The phone crops the photo around the tap') },
            { tipo: 'ia', ms: 900, titulo: P('A IA de visão mede a bobina do recorte', 'Vision AI measures the coil in the crop') },
            { tipo: 'regra', ms: 20, titulo: P('Converte pela régua do tubo e pela calibração do tipo', 'Converts by the tube ruler and the type calibration') },
          ],
          resumo: P('Bobina incluída com ' + mm(m.esp) + ' de fio.', 'Coil included with ' + mm(m.esp) + ' of wire.'),
          aoConcluir: () => {
            Object.assign(m, { fora: false, toque: true, num: 1 + Math.max(0, ...A.marcas.map(x => x.num || 0)) });
            pintarCel();
            ui.toast(P('Bobina ' + m.num + ' incluída pelo toque: ' + mm(m.esp) + '.', 'Coil ' + m.num + ' included by tap: ' + mm(m.esp) + '.'));
          },
          foco: 'pino-' + m.i,
        });
      }
      function salvarFoto() {
        const A = E.analise, s = setorDe(A.setor), agora = new Date();
        const incl = A.marcas.filter(m => !m.fora && !m.desc);
        if (!s.aberto) { ui.toast(ENCERRADO, 'alerta'); return; }
        let n = proxN(s.id);
        const foto = { setor: s.id, chave: A.foto, tipo: A.tipo, quem: EU, quando: agora, marcas: A.marcas.map(m => ({ ...m })) };
        const leituras = incl.map(m => ({ setor: s.id, n: n++, tipo: A.tipo, esp: m.esp, D: m.D, kg: m.kg, m: m.m, metodo: m.est ? 'est' : m.toque ? 'toque' : 'ia', quem: EU, quando: agora, fotoNum: m.num }));
        const qtd = plural(leituras.length, ...BOB);
        const fim = () => { E.analise = null; E.cel = 'setor'; };
        if (!E.online) {
          db.pend.push({ setor: s.id, leituras, foto });
          fim(); atualizar('cel-foto');
          ui.toast(P('Sem conexão. ' + qtd + ' guardadas neste celular, com a foto; o envio é automático quando o sinal voltar.', 'No connection. ' + qtd + ' stored on this phone, with the photo; sending is automatic when the signal comes back.'), 'alerta');
          return;
        }
        rastro({
          titulo: P('Salvar as bobinas da foto', 'Save the coils from the photo'), subtitulo: t(s.nome) + ' · ' + qtd, escrita: 'create',
          passos: [
            { tipo: 'api', ms: 160, titulo: P('O celular envia as bobinas da foto, uma a uma', 'The phone sends the coils from the photo, one by one') },
            { tipo: 'regra', ms: 26, titulo: P('O servidor confere o acesso e se o setor está aberto', 'The server checks access and whether the sector is open') },
            { tipo: 'sql', ms: 80, titulo: P('Grava cada bobina com tipo, medida, peso, comprimento e quem mediu', 'Saves each coil with type, measure, weight, length and who measured it') },
            { tipo: 'arquivo', ms: 120, titulo: P('Guarda a foto inteira com as marcações, para conferência', 'Keeps the whole photo with the marks, for checking') },
          ],
          resumo: P(qtd + ' gravadas no setor ' + t(s.nome) + ', com a foto guardada.', qtd + ' saved in sector ' + t(s.nome) + ', with the photo kept.'),
          aoConcluir: () => { entregar(db, leituras, foto); fim(); atualizar(); ui.toast(P(qtd + ' gravadas no banco do hub.', qtd + ' saved in the hub database.')); },
          foco: 'cel-foto',
        });
      }
      /* modo rápido com a sequência de exemplo: a medida da régua vem pronta, com o peso estimado ao lado */
      function celRapido() {
        const s = setorDe(E.setor), tipo = TIPOS[1], n = proxN(s.id), [esp, kgv, mv, D] = RAPIDO[E.rapI % RAPIDO.length];
        const campo = ui.campo({ rotulo: P('Fio da bobina nº ' + n + ', do tubo até a borda (mm)', 'Wire on coil no. ' + n + ', from the tube to the edge (mm)'), tipo: 'numero', valor: esp });
        campo.classList.add('ib-grande');
        campo.input.setAttribute('readonly', '');
        campo.input.setAttribute('data-f', 'rap-mm');
        campo.input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); gravarRapida(s); } });
        return { titulo: P('Modo rápido', 'Quick mode'), sub: [s.nome, ' · ', P('régua', 'ruler')], voltar: () => ir('setor', 'cel-rapido'),
          corpo: [h('p', { class: 'ib-nota' }, P('Tipo de fio: ', 'Wire type: '), h('b', null, tipo.nome), P(' · tubo Ø ' + tipo.tubo + ' mm · bobina cheia ≈ ' + tipo.cheia + ' mm de fio', ' · tube Ø ' + tipo.tubo + ' mm · full coil ≈ ' + tipo.cheia + ' mm of wire')),
            campo, h('p', { class: 'ib-est', role: 'status' }, '≈ ' + kg(kgv) + ' · ' + mt(mv) + ' · Ø ' + fmt.num(D, 0) + ' mm'),
            h('p', { class: 'ib-nota' }, P('Exemplo já preenchido. Em uso, quem conta digita a medida da régua e vê o peso estimado na hora.', 'Pre-filled example. In production, the counter types the ruler measure and sees the estimated weight right away.')),
            !s.aberto && ui.aviso(ENCERRADO, 'alerta'),
            bt({ texto: P('Gravar e próxima', 'Save and next'), icone: 'check', tom: 'primario', desabilitado: !s.aberto, aoClicar: () => gravarRapida(s) }, 'rap-gravar'),
            bt({ texto: P('Concluir', 'Done'), aoClicar: () => ir('setor', 'cel-rapido') }, 'rap-concluir'),
            h('p', { class: 'ib-rot' }, P('Últimas gravadas', 'Last saved')),
            E.rapSeq.length ? h('ul', { class: 'ib-lista' }, E.rapSeq.slice(0, 8).map(linhaCel)) : h('p', { class: 'ib-nota' }, P('Nenhuma bobina gravada nesta sequência.', 'No coil saved in this sequence.'))] };
      }
      function gravarRapida(s) {
        if (!s.aberto) return;
        const [esp, kgv, mv, D] = RAPIDO[E.rapI % RAPIDO.length];
        const l = { setor: s.id, n: proxN(s.id), tipo: 1, metodo: 'regua', quem: EU, quando: new Date(), fotoNum: null, esp, kg: kgv, m: mv, D };
        const msg = mm(esp) + ' · ' + kg(kgv);
        const proxima = () => { E.rapI++; E.rapSeq.unshift(l); };
        if (!E.online) {
          db.pend.push({ setor: s.id, leituras: [l], foto: null });
          proxima(); atualizar('rap-gravar');
          ui.toast(P('Sem conexão. Bobina ' + l.n + ' guardada no celular para envio automático.', 'No connection. Coil ' + l.n + ' stored on the phone for automatic sending.'), 'alerta');
          return;
        }
        rastro({
          titulo: P('Gravar a bobina da régua', 'Save the ruler coil'), subtitulo: t(s.nome) + ' · ' + t(P('bobina ', 'coil ')) + l.n + ' · ' + msg, escrita: 'create', velocidade: 2,
          passos: [
            { tipo: 'api', ms: 90, titulo: P('O celular envia a bobina assim que ela é gravada', 'The phone sends the coil as soon as it is saved') },
            { tipo: 'regra', ms: 18, titulo: P('O servidor confere o setor aberto e a faixa da medida', 'The server checks the open sector and the measure range') },
            { tipo: 'sql', ms: 40, titulo: P('Grava a bobina com o método régua', 'Saves the coil with the ruler method') },
          ],
          resumo: P('Bobina ' + l.n + ' gravada: ' + msg + '.', 'Coil ' + l.n + ' saved: ' + msg + '.'),
          aoConcluir: () => { entregar(db, [l], null); proxima(); atualizar(); ui.toast(P('Bobina ' + l.n + ' gravada: ' + msg + '.', 'Coil ' + l.n + ' saved: ' + msg + '.')); },
          foco: 'rap-gravar',
        });
      }
      /* a fila do celular: com sinal de volta, segue sozinha, na ordem em que as bobinas foram medidas */
      function enviar(manual) {
        if (!E.online) { ui.toast(P('Sem conexão com o servidor. As bobinas permanecem guardadas neste celular.', 'No connection to the server. The coils stay stored on this phone.'), 'alerta'); return; }
        const lote = db.pend.slice(), n = nPend();
        if (!n) return;
        const enviadas = plural(n, P('bobina enviada', 'coil sent'), P('bobinas enviadas', 'coils sent'));
        rastro({
          titulo: manual ? P('Enviar as bobinas guardadas', 'Send the stored coils') : P('Envio automático das bobinas guardadas', 'Automatic sending of the stored coils'),
          subtitulo: plural(n, P('bobina guardada no celular', 'coil stored on the phone'), P('bobinas guardadas no celular', 'coils stored on the phone')), escrita: 'create',
          passos: [
            { tipo: 'job', ms: 60, titulo: manual ? P('Quem conta toca em Enviar agora', 'The counter taps Send now') : P('O celular percebe que o sinal voltou e envia a fila', 'The phone notices the signal is back and sends the queue') },
            { tipo: 'api', ms: 160, titulo: P('Envia uma bobina por vez, na ordem em que foram medidas', 'Sends one coil at a time, in the order they were measured') },
            { tipo: 'regra', ms: 24, titulo: P('O servidor confere o acesso e se o setor continua aberto', 'The server checks access and whether the sector is still open') },
            { tipo: 'sql', ms: 70, titulo: P('Grava cada bobina com a foto e quem mediu', 'Saves each coil with the photo and who measured it') },
          ],
          resumo: P(enviadas + ' ao banco do hub. Nenhuma leitura se perdeu sem sinal.', enviadas + ' to the hub database. No reading was lost without signal.'),
          aoConcluir: () => {
            lote.forEach(p => entregar(db, p.leituras, p.foto));
            db.pend = db.pend.filter(p => !lote.includes(p));
            atualizar();
            ui.toast(P(enviadas + ' ao banco.', enviadas + ' to the database.'));
          },
          foco: manual ? 'cel-foto' : 'demo-sinal',
        });
      }
      const TELAS = { setores: celSetores, setor: celSetor, camera: celCamera, revisao: celRevisao, rapido: celRapido };

      /* ---------- leituras no hub, ao lado do celular ---------- */
      function pintarHub() {
        if (!hub) return;
        const s = setorDe(E.setor), lidas = doHub(s.id).sort((a, b) => b.n - a.n), np = nPend(s.id);
        const k = ui.kpis([
          { rotulo: P('Bobinas no hub', 'Coils in the hub'), valor: fmt.num(lidas.length), icone: IC.bobina, tom: 'info' },
          { rotulo: P('Fio medido', 'Wire measured'), valor: fmt.num(soma(lidas, 'esp'), 0) + ' mm', icone: IC.regua, tom: 'neutro' },
          { rotulo: P('Peso estimado', 'Estimated weight'), valor: fmt.num(soma(lidas, 'kg'), 1) + ' kg', icone: IC.balanca, tom: 'ok' },
        ]);
        k.classList.add('ib-kpis');
        const aguarda = plural(np, P('bobina medida no celular ainda aguarda sinal', 'coil measured on the phone is still waiting for signal'), P('bobinas medidas no celular ainda aguardam sinal', 'coils measured on the phone are still waiting for signal'));
        hub.replaceChildren(ui.cartao({ titulo: P('No hub, ao mesmo tempo', 'In the hub, at the same time'), icone: IC.setores, classe: 'ib-hub-c', conteudo: [
          h('p', { class: 'ib-mudo' }, P('Setor ', 'Sector '), h('b', null, s.nome), ' · ', s.aberto ? P('aberto', 'open') : P('encerrado', 'closed'), '. ',
            P('Cada bobina chega com o tipo de fio, a medida, o peso e o comprimento estimados, quem mediu e a foto da medição.', 'Each coil arrives with the wire type, the measure, the estimated weight and length, who measured it and the measuring photo.')),
          k,
          np > 0 && ui.aviso(P(aguarda + '. O hub recebe quando a conexão voltar.', aguarda + '. The hub receives them when the connection comes back.'), 'alerta'),
          ui.tabela({ busca: false, rotulo: P('Leituras recebidas', 'Readings received'), linhas: lidas, alturaMax: '380px', vazio: P('Nenhuma bobina recebida neste setor ainda.', 'No coil received in this sector yet.'), colunas: [
            { id: 'n', rotulo: P('Nº', 'No.'), tipo: 'numero', valor: b => b.n },
            { id: 'esp', rotulo: P('Fio (mm)', 'Wire (mm)'), tipo: 'numero', valor: b => b.esp, render: b => fmt.num(b.esp, 1) },
            { id: 'kg', rotulo: P('Peso (kg)', 'Weight (kg)'), tipo: 'numero', valor: b => b.kg, render: b => fmt.num(b.kg, 2) },
            { id: 'met', rotulo: P('Método', 'Method'), valor: b => t(METODO[b.metodo][0]), render: b => ui.badge(METODO[b.metodo][0], METODO[b.metodo][1]) },
            { id: 'quem', rotulo: P('Mediu', 'Measured by'), valor: b => t(b.quem), render: b => h('span', null, b.quem, h('small', { class: 'ib-sub' }, fmt.dataHora(b.quando))) },
            { id: 'foto', rotulo: P('Foto', 'Photo'), ordenavel: false, valor: b => (b.foto ? 'F-' + b.foto : ''),
              render: b => (b.foto ? bt({ texto: 'F-' + b.foto + ' · ' + b.fotoNum, icone: IC.imagem, tamanho: 'p', tom: 'fantasma', titulo: P('Ver a foto da medição', 'View the measuring photo'), aoClicar: () => verFoto(b) }) : '-') },
          ] }),
        ] }));
      }
      function verFoto(b) {
        const f = db.fotos.find(x => x.id === b.foto), F = desenhoDe(f.chave);
        const pinos = f.marcas.filter(m => !m.fora).map(m => { const [x, y] = F.bob[m.i]; return h('span', { class: 'ib-pino is-ro' + (m.est ? ' is-est' : '') + (m.desc ? ' is-desc' : '') + (m.num === b.fotoNum ? ' is-sel' : ''), style: posPino(x, y), 'aria-hidden': 'true' }, String(m.num)); });
        const dado = (dt, dd) => h('div', null, h('dt', null, dt), h('dd', null, dd));
        ui.modal({ titulo: P('Foto F-' + f.id + ' · bobina ' + b.fotoNum, 'Photo F-' + f.id + ' · coil ' + b.fotoNum), icone: IC.imagem, largura: 'g', classe: 'ib-real ib-fotom-m',
          corpo: h('div', { class: 'ib-fotom' },
            h('div', { class: 'ib-foto' }, h('div', { class: 'ib-svgbox', html: svgFoto(f.chave, f.marcas, rotuloFoto(f.chave, f.marcas)) }), pinos),
            h('div', { class: 'ib-dlg' },
              h('dl', { class: 'ph-dados' }, dado(P('Setor', 'Sector'), setorDe(f.setor).nome), dado(P('Tipo de fio', 'Wire type'), TIPOS[f.tipo].nome), dado(P('Mediu', 'Measured by'), f.quem), dado(P('Quando', 'When'), fmt.dataHora(f.quando)),
                dado(P('Esta bobina', 'This coil'), mm(b.esp) + ' · ' + kg(b.kg)), dado(P('Bobinas na foto', 'Coils in the photo'), fmt.num(f.marcas.filter(m => !m.fora && !m.desc).length))),
              h('p', { class: 'ib-nota' }, P('A foto inteira fica guardada com as marcações da IA e as correções de quem contou, para conferência. A bobina desta leitura aparece destacada.', 'The whole photo is kept with the AI marks and the counter\'s corrections, for checking. The coil of this reading is highlighted.')))),
          acoes: ctl => [ui.botao({ texto: P('Fechar', 'Close'), aoClicar: () => ctl.fechar() })] });
      }

      const ABAS = [['app', P('Aplicativo', 'App'), IC.celular], ['setores', P('Setores e leituras', 'Sectors and readings'), IC.setores], ['tipos', P('Tipos de fio', 'Wire types'), IC.balanca]];
      const abas = ui.abas({ chave: 'aba', rotulo: P('Telas do Inventário de bobinas', 'Coil inventory screens'),
        abas: ABAS.map(([id, rotulo, icone]) => ({ id, rotulo, icone, montar: pn => (id === 'app' ? telaApp(pn) : pn.append(fora(rotulo))) })) });
      abas.querySelector('.ph-abas-lista').classList.add('ib-nav');
      raiz.append(faixa(), abas);
    },
  });
})();
