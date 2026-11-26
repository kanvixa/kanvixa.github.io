// Humbo One: a fictional portable speaker modeled entirely in code. No model files, no images.
// This file is the part to replace with your own product. The contract with the page script:
//   createProduct({ colors, anisotropy }) returns a THREE.Object3D
//   - centered on the y axis, front facing +z, about 2.7 units tall (here y runs from -1.24 to 1.48)
//   - materials are MeshStandardMaterial: the page script supplies lights and reflections
// The camera poses in CONFIG.chapters aim at parts of this model (dial on top, strap pivot on the
// side, port at the back), so a different product needs its own poses.
import * as THREE from 'three';

export const PRODUCT_COLORS = {
  fabric: '#ece4cf',   // woven grille around the body
  shell: '#232a22',    // top and bottom caps, back plate
  strap: '#b5532a',    // carrying strap
  trim: '#b5532a',     // seam rings, badge, dial mark
  dial: '#d8cfb4',     // volume dial
  metal: '#8d9285',    // buttons, strap pivots, radiator
  dark: '#10140f',     // port, rubber foot
  light: '#ffd9a8',    // status lights
};

const R = 0.8; // body radius; the body runs from y = -1.2 to y = 1.2

export function createProduct({ colors = {}, anisotropy = 1 } = {}) {
  const c = { ...PRODUCT_COLORS, ...colors };
  const product = new THREE.Group();
  const mat = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const fabric = new THREE.MeshStandardMaterial({ map: weaveTexture(c.fabric, anisotropy), roughness: 0.95 });
  const shell = mat(c.shell, 0.42, 0.1), strap = mat(c.strap, 0.7), trim = mat(c.trim, 0.5, 0.2);
  const dial = mat(c.dial, 0.35, 0.5), metal = mat(c.metal, 0.35, 0.8), dark = mat(c.dark, 0.6);
  const lamp = new THREE.MeshBasicMaterial({ color: c.light, toneMapped: false });
  const add = (geometry, material, x = 0, y = 0, z = 0, parent = product) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  // Profile turned around the y axis. Points run from the bottom center outward and up, so faces look outward.
  const lathe = points => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 96);
  // Rounded plate hand-made from a shape: spans z = 0 .. t.
  const plate = (w, h, t, r) => {
    const x = w / 2, y = h / 2, s = new THREE.Shape();
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
    s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
    s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r);
    s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
    return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 8 });
  };
  const disc = (r, h, segments = 32) => new THREE.CylinderGeometry(r, r, h, segments);
  const ring = (r, tube) => new THREE.TorusGeometry(r, tube, 10, 96).rotateX(Math.PI / 2);

  // Body: woven grille between two hard caps, with a seam ring at each joint.
  add(new THREE.CylinderGeometry(R, R, 2.08, 96, 1, true), fabric);
  add(lathe([[R + 0.006, 1.0], [R + 0.006, 1.1], [0.79, 1.155], [0.75, 1.188], [0.69, 1.2], [0.66, 1.2], [0.64, 1.185], [0, 1.185]]), shell);
  add(lathe([[0, -1.2], [0.69, -1.2], [0.75, -1.188], [0.79, -1.155], [R + 0.006, -1.1], [R + 0.006, -1.0]]), shell);
  add(ring(R + 0.006, 0.012), trim, 0, 1.0, 0);
  add(ring(R + 0.006, 0.012), trim, 0, -1.0, 0);

  // Top: volume dial with a mark, three buttons toward the front, one status light.
  add(new THREE.CylinderGeometry(0.25, 0.27, 0.08, 64), dial, 0, 1.225, 0);
  add(disc(0.025, 0.012, 16), trim, 0, 1.268, 0.17);
  for (const a of [-0.7, 0, 0.7]) add(disc(0.06, 0.03), metal, Math.sin(a) * 0.47, 1.2, Math.cos(a) * 0.47);
  add(disc(0.02, 0.02, 16), lamp, Math.sin(2.2) * 0.47, 1.19, Math.cos(2.2) * 0.47);

  // Strap: a flat band that rises from two pivots on the sides and leans back over the top.
  const path = [];
  for (const y of [0, 0.18]) path.push(new THREE.Vector3(0.9, y, 0));
  for (let k = 0; k <= 12; k++) {
    const a = k * Math.PI / 12;
    path.push(new THREE.Vector3(0.9 * Math.cos(a), 0.35 + 0.47 * Math.sin(a), 0));
  }
  for (const y of [0.18, 0]) path.push(new THREE.Vector3(-0.9, y, 0));
  const handle = new THREE.Group();
  handle.position.y = 0.75;
  handle.rotation.x = -0.56;
  product.add(handle);
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 96, 0.034, 10, false), strap, 0, 0, 0, handle).scale.z = 2.8;
  for (const side of [-1, 1]) add(disc(0.105, 0.14).rotateZ(Math.PI / 2), metal, side * 0.875, 0.75, 0);

  // Front: a small badge. Back: a plate with the charging port, a button and a light.
  add(plate(0.3, 0.07, 0.04, 0.03), trim, 0, -0.62, 0.778);
  add(plate(0.36, 0.56, 0.05, 0.08), shell, 0, -0.3, -0.825);
  add(plate(0.16, 0.06, 0.012, 0.028), dark, 0, -0.45, -0.833);
  add(disc(0.05, 0.03).rotateX(Math.PI / 2), metal, 0, -0.2, -0.83);
  add(disc(0.016, 0.02, 16).rotateX(Math.PI / 2), lamp, 0, -0.08, -0.822);

  // Underside: rubber foot ring and a passive radiator.
  add(new THREE.TorusGeometry(0.6, 0.035, 10, 72).rotateX(Math.PI / 2), dark, 0, -1.2, 0);
  add(disc(0.4, 0.02, 48), metal, 0, -1.2, 0);
  add(new THREE.TorusGeometry(0.22, 0.012, 8, 48).rotateX(Math.PI / 2), dark, 0, -1.212, 0);

  return product;
}

// Grille cloth: a staggered dot pattern on the fabric color, repeated around the body.
function weaveTexture(color, anisotropy) {
  const el = document.createElement('canvas');
  el.width = el.height = 128;
  const g = el.getContext('2d');
  g.fillStyle = color;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(20, 26, 18, 0.34)';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
    g.beginPath();
    g.arc(x * 32 + (y % 2 ? 24 : 8), y * 16 + 8, 4.5, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(28, 12);
  t.anisotropy = anisotropy;
  return t;
}
