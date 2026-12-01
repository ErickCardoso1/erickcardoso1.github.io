/* Erick Cardoso · Portfólio — cena 3D com física
   Cubos de tecnologia + objetos (console retrô, mascote do Claude Code, café, joystick, disquete)
   que flutuam ao redor do retrato e caem com gravidade conforme a rolagem.
   Three.js (render) + cannon-es (física). Clique em um objeto para ver o que é. */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as CANNON from 'cannon-es';

const PIXEL_FONT = '"Press Start 2P"';
const CAM_Z = 26;
const FOV = 30;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const Z_FRONT = 1.25;
const Z_BACK = -1.25;
const STEP = 1 / 60;
const GRAVITY = 32;
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const Z_VEC = new CANNON.Vec3(0, 0, 1);
const qTmp = new CANNON.Quaternion();

/* ---------- Conteúdo ---------- */
const TECHS = [
  // bg: cor da tecla · icon: SVG "plain" oficial (pintado de branco) · text: legenda em texto
  { id: 'js', text: 'JS', label: 'JS', name: 'JavaScript', desc: 'A linguagem da web: interatividade no navegador e no servidor.', bg: '#f2a516' },
  { id: 'py', icon: 'python-plain', label: 'Py', name: 'Python', desc: 'Automações, scripts e APIs com Flask.', bg: '#3776ab' },
  { id: 'ts', text: 'TS', label: 'TS', name: 'TypeScript', desc: 'JavaScript com tipos: meu padrão em projetos web.', bg: '#2f74c0' },
  { id: 'react', icon: 'react', label: 'Re', name: 'React', desc: 'Interfaces componentizadas e reativas.', bg: '#1fb6d6', scale: 0.68 },
  { id: 'next', icon: 'nextjs-plain', label: 'N', name: 'Next.js', desc: 'Apps full-stack, como o Painel da Seção.', bg: '#2b2c31', scale: 0.6 },
  { id: 'html', icon: 'html5-plain', label: '5', name: 'HTML5', desc: 'Estrutura semântica e acessível.', bg: '#e8542b' },
  { id: 'node', icon: 'nodejs-plain', label: 'node', name: 'Node.js', desc: 'APIs e ferramentas no back-end.', bg: '#3f9a3c' },
  { id: 'css', icon: 'css3-plain', label: '3', name: 'CSS3', desc: 'Layouts responsivos, temas e animações.', bg: '#6c3fa3' },
  { id: 'sql', icon: 'postgresql-plain', label: 'SQL', name: 'PostgreSQL · SQL', desc: 'Bancos relacionais com PostgreSQL e SQLite, via Drizzle ORM.', bg: '#336791' },
  { id: 'git', icon: 'git-plain', label: 'git', name: 'Git', desc: 'Versionamento e colaboração no GitHub.', bg: '#e84e31' },
  { id: 'docker', icon: 'docker-plain', label: 'dkr', xl: true, name: 'Docker', desc: 'Ambientes em contêiner, do dev ao deploy.', bg: '#1d91e6', scale: 0.7 },
  { id: 'tw', icon: 'tailwindcss', label: 'tw', xl: true, name: 'Tailwind CSS', desc: 'Estilização rápida e consistente com utilitários.', bg: '#13b4c4', scale: 0.7 },
];

const OBJECTS = [
  { id: 'console', name: 'Console retrô', desc: 'Nostalgia em pixels. É daqui que vem a fonte deste site.', build: buildConsole },
  { id: 'claude', name: 'Claude Code', desc: 'O agente de programação da Anthropic, que uso no terminal no dia a dia.', build: buildClaude },
  { id: 'coffee', name: 'Café', desc: 'O combustível oficial de cada linha de código.', build: buildMug },
  { id: 'joystick', name: 'Joystick', desc: 'Games, desafios e muitas horas de diversão.', build: buildJoystick },
  { id: 'floppy', xl: true, name: 'Disquete', desc: 'O eterno ícone de salvar. Ctrl+S sempre.', build: buildFloppy },
];

/* ---------- Utilitários ---------- */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function physical(color, extra = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.3, ...extra });
}
function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

/* ---------- Texturas ---------- */
let maxAniso = 4;
function canvasTexture(c, pixelated = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  if (pixelated) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  return t;
}

const ICON_BASE = new URL('../icons/', import.meta.url);

/** Carrega um SVG como imagem (com tamanho explícito, para desenhar no canvas em qualquer navegador). */
async function loadSvgImage(name) {
  const res = await fetch(new URL(name + '.svg', ICON_BASE));
  if (!res.ok) throw new Error('ícone ' + name);
  let text = await res.text();
  if (!/<svg[^>]*\swidth=/.test(text)) text = text.replace('<svg', '<svg width="512" height="512"');
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

let FACE_TEX = 512; // 256 no celular (menos memória e criação mais rápida)

function faceTexture(t) {
  const S = FACE_TEX;
  const k = S / 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = t.bg;
  g.fillRect(0, 0, S, S);
  // "concha" da tecla: centro levemente mais claro, bordas mais escuras
  const dish = g.createRadialGradient(S * 0.42, S * 0.36, S * 0.05, S * 0.5, S * 0.5, S * 0.72);
  dish.addColorStop(0, 'rgba(255,255,255,0.20)');
  dish.addColorStop(0.55, 'rgba(255,255,255,0.04)');
  dish.addColorStop(1, 'rgba(0,0,0,0.20)');
  g.fillStyle = dish;
  g.fillRect(0, 0, S, S);

  // legenda branca
  const off = document.createElement('canvas');
  off.width = off.height = S;
  const o = off.getContext('2d');
  if (t.text) {
    o.fillStyle = '#ffffff';
    o.textAlign = 'center';
    o.textBaseline = 'middle';
    o.font = `700 ${Math.round(270 * k)}px Geist, "Segoe UI", system-ui, sans-serif`;
    if ('letterSpacing' in o) o.letterSpacing = `${-8 * k}px`;
    o.fillText(t.text, S / 2, S / 2 + 10 * k);
  } else if (t.img) {
    const d = S * (t.scale || 0.64);
    o.drawImage(t.img, (S - d) / 2, (S - d) / 2, d, d);
    o.globalCompositeOperation = 'source-in';
    o.fillStyle = '#ffffff';
    o.fillRect(0, 0, S, S);
  } else {
    o.fillStyle = '#ffffff';
    o.textAlign = 'center';
    o.textBaseline = 'middle';
    o.font = `${Math.round((t.label.length <= 2 ? 136 : 96) * k)}px ${PIXEL_FONT}`;
    o.fillText(t.label, S / 2, S / 2 + 8 * k);
  }
  // sombra leve sob a legenda, para dar relevo
  g.save();
  g.globalAlpha = 0.22;
  g.filter = `blur(${6 * k}px)`;
  g.drawImage(off, 0, 6 * k);
  g.restore();
  g.drawImage(off, 0, 0);
  return canvasTexture(c);
}

function screenTexture() {
  // LCD verde de 4 tons com uma batalha de monstrinhos (personagens originais):
  // um BUG selvagem contra o mascote do Claude Code
  const W = 160, H = 144;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const L0 = '#9bbc0f', L1 = '#8bac0f', L2 = '#306230', L3 = '#0f380f';
  g.fillStyle = L0;
  g.fillRect(0, 0, W, H);
  const sprite = (rows, x0, y0, sc, map) => rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const col = map[ch];
    if (col) { g.fillStyle = col; g.fillRect(x0 + x * sc, y0 + y * sc, sc, sc); }
  }));
  const text = (t, x, y) => {
    g.fillStyle = L3;
    g.font = `8px ${PIXEL_FONT}`;
    g.textBaseline = 'top';
    g.fillText(t, x, y);
  };
  const hpBar = (x, y, w, pct) => {
    g.fillStyle = L3; g.fillRect(x, y, w, 5);
    g.fillStyle = L0; g.fillRect(x + 1, y + 1, w - 2, 3);
    g.fillStyle = L2; g.fillRect(x + 1, y + 1, Math.round((w - 2) * pct), 3);
  };

  // inimigo
  text('BUG', 8, 4);
  text(':L5', 48, 13);
  text('HP:', 12, 22);
  hpBar(38, 23, 62, 0.34);
  g.fillStyle = L3; g.fillRect(8, 31, 96, 1); g.fillRect(103, 22, 1, 10);
  g.fillStyle = L1; g.fillRect(104, 41, 52, 3);
  const BUG = [
    '...1........1...',
    '....1......1....',
    '....11111111....',
    '...1111111111...',
    '..110011110011..',
    '..111111111111..',
    '1.122222222221.1',
    '.11222211222211.',
    '1.122221122221.1',
    '..122221122221..',
    '.1.1111111111.1.',
    '1...11....11...1',
  ];
  sprite(BUG, 106, 4, 3, { 1: L3, 2: L2, 0: L0 });

  // jogador: mascote do Claude Code de costas
  g.fillStyle = L1; g.fillRect(8, 95, 60, 3);
  const CRIT = [
    '.1111111111.',
    '.1222222221.',
    '.1222222221.',
    '112222222211',
    '.1222222221.',
    '.1111111111.',
    '..1.1..1.1..',
    '..1.1..1.1..',
  ];
  sprite(CRIT, 14, 63, 4, { 1: L3, 2: L2 });
  text('CLAUDE', 80, 58);
  text(':L99', 112, 67);
  text('HP:', 80, 77);
  hpBar(104, 78, 48, 1);
  text('99/ 99', 104, 87);
  g.fillStyle = L3; g.fillRect(78, 97, 77, 1); g.fillRect(154, 76, 1, 22);

  // caixa de diálogo
  g.fillStyle = L3; g.fillRect(2, 104, 156, 38);
  g.fillStyle = L0; g.fillRect(4, 106, 152, 34);
  g.fillStyle = L2; g.fillRect(6, 108, 148, 30);
  g.fillStyle = L0; g.fillRect(7, 109, 146, 28);
  text('Um BUG apareceu', 12, 113);
  text('no código!', 12, 125);
  g.fillStyle = L3; g.fillRect(144, 129, 6, 2); g.fillRect(145, 131, 4, 1); g.fillRect(146, 132, 2, 1);

  // amplia com pixels nítidos e desenha a grade do LCD
  const S = 4;
  const big = document.createElement('canvas');
  big.width = W * S; big.height = H * S;
  const b = big.getContext('2d');
  b.imageSmoothingEnabled = false;
  b.drawImage(c, 0, 0, W * S, H * S);
  b.fillStyle = 'rgba(15, 56, 15, 0.07)';
  for (let x = 0; x < W * S; x += S) b.fillRect(x, 0, 1, H * S);
  for (let y = 0; y < H * S; y += S) b.fillRect(0, y, W * S, 1);
  const vign = b.createRadialGradient(W * S / 2, H * S / 2, W * S * 0.2, W * S / 2, H * S / 2, W * S * 0.75);
  vign.addColorStop(0, 'rgba(0,0,0,0)');
  vign.addColorStop(1, 'rgba(15,56,15,0.18)');
  b.fillStyle = vign;
  b.fillRect(0, 0, W * S, H * S);
  return canvasTexture(big);
}

function labelTexture() {
  const W = 256, H = 144;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#f3efe6';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#e5484d';
  g.fillRect(0, 0, W, 14);
  g.fillStyle = '#c9c3b6';
  for (let y = 58; y < H - 10; y += 22) g.fillRect(16, y, W - 32, 3);
  g.fillStyle = '#1c2340';
  g.font = `16px ${PIXEL_FONT}`;
  g.textBaseline = 'top';
  g.fillText('SAVE.EXE', 16, 28);
  return canvasTexture(c);
}

/* ---------- Modelos (escala: 1 = um cubo) ---------- */
/** Junta as malhas de um objeto que usam o mesmo material: bem menos chamadas de desenho. */
function mergeByMaterial(group) {
  group.updateMatrixWorld(true);
  const buckets = new Map();
  group.children.slice().forEach((m) => {
    if (!m.isMesh || Array.isArray(m.material)) return;
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    geo.applyMatrix4(m.matrix);
    Object.keys(geo.attributes).forEach((name) => { if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name); });
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.clearGroups();
    if (!buckets.has(m.material)) buckets.set(m.material, []);
    buckets.get(m.material).push(geo);
    group.remove(m);
  });
  buckets.forEach((geos, mat) => {
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (merged) group.add(new THREE.Mesh(merged, mat));
  });
}

let sharedCubeGeo;
/** Caixa arredondada afunilada para a frente (+Z), como uma tecla de teclado mecânico. */
function keycapGeometry() {
  const depth = 0.86;
  const geo = new RoundedBoxGeometry(1, 1, depth, 5, 0.15);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const t = (z + depth / 2) / depth; // 0 = base (fundo), 1 = topo (frente)
    const k = 1 - 0.2 * t * t;
    pos.setX(i, pos.getX(i) * k);
    pos.setY(i, pos.getY(i) * k);
  }
  pos.needsUpdate = true;
  // grupos da BoxGeometry: +x, -x, +y, -y, +z (face), -z → junta as laterais num material só
  const [, , , , gFace, gBack] = geo.groups.map((gr) => ({ ...gr }));
  geo.clearGroups();
  geo.addGroup(0, gFace.start, 0);
  geo.addGroup(gFace.start, gFace.count, 1);
  geo.addGroup(gBack.start, gBack.count, 0);
  geo.computeBoundingSphere();
  return geo;
}

function buildCube(t) {
  const group = new THREE.Group();
  // só a face da frente (+Z) leva o logo; as demais ficam na cor da linguagem
  const face = new THREE.MeshPhysicalMaterial({ map: faceTexture(t), roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.3 });
  const side = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(t.bg).multiplyScalar(0.78), roughness: 0.45, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.32 });
  // ordem dos grupos da BoxGeometry: +x, -x, +y, -y, +z, -z
  group.add(new THREE.Mesh(sharedCubeGeo, [side, face]));
  return { group, shapes: [{ h: [0.5, 0.5, 0.43], o: [0, 0, 0] }], mass: 1, tilt: [0.16, 0.34, 0] };
}

/** Contorno retangular com raio diferente em cada canto. */
function roundedShape(w, h, rTL, rTR, rBR, rBL) {
  const sh = new THREE.Shape();
  const x0 = -w / 2, y0 = -h / 2, x1 = w / 2, y1 = h / 2;
  sh.moveTo(x0 + rBL, y0);
  sh.lineTo(x1 - rBR, y0);
  sh.absarc(x1 - rBR, y0 + rBR, rBR, -Math.PI / 2, 0, false);
  sh.lineTo(x1, y1 - rTR);
  sh.absarc(x1 - rTR, y1 - rTR, rTR, 0, Math.PI / 2, false);
  sh.lineTo(x0 + rTL, y1);
  sh.absarc(x0 + rTL, y1 - rTL, rTL, Math.PI / 2, Math.PI, false);
  sh.lineTo(x0, y0 + rBL);
  sh.absarc(x0 + rBL, y0 + rBL, rBL, Math.PI, Math.PI * 1.5, false);
  return sh;
}
/** Placa extrudada com bordas chanfradas, centralizada em Z (de -depth/2 a +depth/2). */
function slab(shape, depth, bevel, curve = 20) {
  const core = Math.max(0.001, depth - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: core, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: curve });
  geo.translate(0, 0, -core / 2);
  return geo;
}

// cor do corpo do console (troque aqui para outra cor)
const CONSOLE_COLOR = '#3f6fe0';

function buildConsole() {
  const g = new THREE.Group();
  const W = 1.0, H = 1.64, D = 0.34, bv = 0.035;
  const FRONT = D / 2;
  const plastic = physical(CONSOLE_COLOR, { roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const plasticDark = physical(new THREE.Color(CONSOLE_COLOR).multiplyScalar(0.86), { roughness: 0.7 });

  // corpo com o canto inferior direito bem arredondado
  g.add(new THREE.Mesh(slab(roundedShape(W - bv * 2, H - bv * 2, 0.04, 0.04, 0.2, 0.045), D, bv), plastic));
  // chave liga/desliga no topo
  g.add(mesh(new RoundedBoxGeometry(0.14, 0.04, 0.12, 2, 0.015), plasticDark, -0.3, H / 2 + 0.005, 0));

  // moldura da tela
  const bezelY = 0.41;
  const bezel = mesh(slab(roundedShape(0.82, 0.68, 0.03, 0.03, 0.13, 0.03), 0.02, 0.006), physical('#55565f', { roughness: 0.5, clearcoat: 0.3 }), 0, bezelY, FRONT + 0.004);
  g.add(bezel);
  const bezelFront = FRONT + 0.014;
  const stripe = (color, y) => {
    const m = mesh(new THREE.PlaneGeometry(0.56, 0.008), new THREE.MeshStandardMaterial({ color, roughness: 0.6 }), -0.1, y, bezelFront + 0.001);
    g.add(m);
  };
  stripe('#8c1f4d', bezelY + 0.3);
  stripe('#2e3b80', bezelY + 0.285);
  // LED de energia
  g.add(mesh(new THREE.SphereGeometry(0.018, 14, 10), new THREE.MeshStandardMaterial({ color: '#ff3b3b', emissive: '#ff2020', emissiveIntensity: 1.4 }), -0.34, bezelY + 0.05, bezelFront + 0.004));
  // LCD com rebaixo escuro em volta
  g.add(mesh(new THREE.PlaneGeometry(0.55, 0.5), new THREE.MeshStandardMaterial({ color: '#2a2b31', roughness: 0.7 }), 0.04, bezelY - 0.02, bezelFront + 0.001));
  const lcdMat = new THREE.MeshStandardMaterial({ map: screenTexture(), roughness: 0.55, emissive: '#ffffff', emissiveIntensity: 0.18 });
  lcdMat.emissiveMap = lcdMat.map;
  g.add(mesh(new THREE.PlaneGeometry(0.5, 0.45), lcdMat, 0.04, bezelY - 0.02, bezelFront + 0.002));
  // vidro com reflexo
  g.add(mesh(new THREE.PlaneGeometry(0.78, 0.64), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.06, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false }), 0, bezelY, bezelFront + 0.006));

  // cruz direcional num rebaixo circular
  const well = physical(new THREE.Color(CONSOLE_COLOR).multiplyScalar(0.9), { roughness: 0.75 });
  g.add(mesh(new THREE.CircleGeometry(0.15, 40), well, -0.25, -0.25, FRONT + 0.001));
  const a = 0.046, L = 0.135;
  const cross = new THREE.Shape();
  [[-a, L], [a, L], [a, a], [L, a], [L, -a], [a, -a], [a, -L], [-a, -L], [-a, -a], [-L, -a], [-L, a], [-a, a]]
    .forEach(([x, y], i) => (i ? cross.lineTo(x, y) : cross.moveTo(x, y)));
  cross.closePath();
  g.add(mesh(slab(cross, 0.05, 0.012, 4), physical('#24252b', { roughness: 0.45, clearcoat: 0.3 }), -0.25, -0.25, FRONT + 0.022));

  // botões A e B abaulados, em diagonal
  const btnProfile = [[0, 0], [0.068, 0], [0.068, 0.018], [0.062, 0.032], [0.045, 0.042], [0, 0.046]].map(([x, y]) => new THREE.Vector2(x, y));
  const btnGeo = new THREE.LatheGeometry(btnProfile, 36).rotateX(Math.PI / 2);
  const magenta = physical('#9b1b4a', { roughness: 0.3, clearcoat: 0.85, clearcoatRoughness: 0.15 });
  [[0.33, -0.17], [0.16, -0.27]].forEach(([x, y]) => {
    g.add(mesh(new THREE.CircleGeometry(0.08, 36), well, x, y, FRONT + 0.001));
    g.add(mesh(btnGeo, magenta, x, y, FRONT + 0.002));
  });

  // Start e Select de borracha
  const rubber = physical('#8e8d94', { roughness: 0.85 });
  [-0.13, 0.04].forEach((x) => {
    const w = mesh(new RoundedBoxGeometry(0.175, 0.062, 0.006, 2, 0.003), well, x, -0.56, FRONT + 0.001);
    w.rotation.z = 0.45;
    g.add(w);
    const pill = mesh(new RoundedBoxGeometry(0.15, 0.042, 0.03, 3, 0.02), rubber, x, -0.56, FRONT + 0.008);
    pill.rotation.z = 0.45;
    g.add(pill);
  });

  // grade do alto-falante em diagonal
  const slot = new RoundedBoxGeometry(0.026, 0.19, 0.012, 2, 0.012);
  const hole = physical(new THREE.Color(CONSOLE_COLOR).multiplyScalar(0.45), { roughness: 0.9 });
  for (let i = 0; i < 5; i++) {
    const m = mesh(slot, hole, 0.235 + i * 0.045, -0.64, FRONT + 0.001);
    m.rotation.z = 0.45;
    g.add(m);
  }

  return { group: g, shapes: [{ h: [0.5, 0.82, 0.17], o: [0, 0, 0] }], mass: 1.4, tilt: [0.06, 0.26, 0] };
}

/** Mascote do Claude Code em voxels: corpo, olhos verticais, bracinhos e quatro pernas. */
function buildClaude() {
  const g = new THREE.Group();
  const u = 1.15 / 12; // um "pixel" do mascote (12 de largura no total)
  const depth = u * 4;
  const clay = physical('#d97757', { roughness: 0.62, clearcoat: 0.15, clearcoatRoughness: 0.5 });
  const eye = physical('#1d1310', { roughness: 0.4, clearcoat: 0.3 });
  const block = (w, h, d, x, y, z, mat) => {
    const r = Math.min(w, h, d) * 0.12;
    g.add(mesh(new RoundedBoxGeometry(w * u, h * u, d, 2, r * u), mat, x * u, y * u, z));
  };
  // grade: colunas 0–11 e linhas 0–7 (de cima para baixo); centro da célula x = c − 5,5 · y = 3,5 − linha
  block(10, 6, depth, 0, 1, 0, clay); // corpo (colunas 1–10, linhas 0–5)
  block(1.1, 1.3, depth * 0.8, -5.45, -0.1, 0, clay); // braço esquerdo (parte de baixo do corpo)
  block(1.1, 1.3, depth * 0.8, 5.45, -0.1, 0, clay); // braço direito
  [-3.5, -1.5, 1.5, 3.5].forEach((x) => block(1, 2.1, depth * 0.8, x, -2.95, 0, clay)); // pernas (linhas 6–7)
  // olhos: fendas escuras levemente salientes na frente
  [-2, 2].forEach((x) => block(0.8, 1.8, u * 0.6, x, 1.5, depth / 2 + u * 0.12, eye));
  return {
    group: g,
    shapes: [
      { h: [5 * u, 3 * u, depth / 2], o: [0, 1 * u, 0] },
      { h: [6 * u, 0.65 * u, depth * 0.4], o: [0, -0.1 * u, 0] },
      { h: [4 * u, 1.05 * u, depth * 0.4], o: [0, -2.95 * u, 0] },
    ],
    mass: 0.9,
    tilt: [0.16, 0.34, 0],
  };
}

function coffeeTexture() {
  // café visto de cima: centro escuro, crema clara na borda e um coração de latte art
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  r.addColorStop(0, '#3a1d0c');
  r.addColorStop(0.62, '#4b2713');
  r.addColorStop(0.86, '#8f5f36');
  r.addColorStop(0.95, '#b98a5c');
  r.addColorStop(1, '#6e4524');
  g.fillStyle = r;
  g.fillRect(0, 0, S, S);
  g.save();
  g.translate(S / 2, S / 2 + 6);
  g.scale(1.25, 1.25);
  g.beginPath();
  g.moveTo(0, 26);
  g.bezierCurveTo(-46, -4, -30, -44, 0, -20);
  g.bezierCurveTo(30, -44, 46, -4, 0, 26);
  g.closePath();
  g.fillStyle = 'rgba(233, 205, 165, 0.92)';
  g.shadowColor = 'rgba(233, 205, 165, 0.6)';
  g.shadowBlur = 10;
  g.fill();
  g.restore();
  return canvasTexture(c);
}

function mugDecalTexture() {
  // estampa na frente da caneca (fundo transparente)
  const W = 512, H = 400;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#1d1e23';
  g.font = `128px ${PIXEL_FONT}`;
  g.fillText('</>', W / 2, H / 2 - 36);
  g.fillStyle = '#3d7bf0';
  g.font = `38px ${PIXEL_FONT}`;
  g.fillText('CAFÉ.JS', W / 2, H / 2 + 78);
  return canvasTexture(c);
}

function buildMug() {
  const g = new THREE.Group();
  const glaze = { roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 };
  const ceramic = physical('#f4f0e8', glaze);
  const ceramicTwoSided = physical('#f4f0e8', { ...glaze, side: THREE.DoubleSide });

  // corpo torneado: parede externa, borda arredondada, parede interna e fundo
  const profile = [
    [0, -0.35], [0.28, -0.35], [0.315, -0.345], [0.33, -0.33], [0.334, -0.3],
    [0.35, 0.1], [0.358, 0.3], [0.36, 0.335], [0.355, 0.348], [0.345, 0.352],
    [0.335, 0.348], [0.33, 0.335], [0.325, 0.3], [0.31, -0.25], [0.29, -0.28], [0, -0.285],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 64), ceramicTwoSided));

  // café abaixo da borda, com brilho de líquido
  const coffee = mesh(
    new THREE.CircleGeometry(0.322, 48),
    new THREE.MeshPhysicalMaterial({ map: coffeeTexture(), roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04 }),
    0, 0.24, 0,
  );
  coffee.rotation.x = -Math.PI / 2;
  g.add(coffee);

  // estampa "</>" acompanhando a curvatura da parede
  const decal = mesh(
    new THREE.CylinderGeometry(0.3555, 0.3435, 0.3, 32, 1, true, -0.55, 1.1),
    new THREE.MeshPhysicalMaterial({ map: mugDecalTexture(), transparent: true, roughness: 0.25, clearcoat: 1, polygonOffset: true, polygonOffsetFactor: -2 }),
    0, 0.03, 0,
  );
  g.add(decal);

  // alça em "D" que entra na parede
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.32, 0.2, 0),
    new THREE.Vector3(0.47, 0.245, 0),
    new THREE.Vector3(0.57, 0.12, 0),
    new THREE.Vector3(0.575, -0.04, 0),
    new THREE.Vector3(0.47, -0.165, 0),
    new THREE.Vector3(0.315, -0.15, 0),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.048, 16, false), ceramic));

  return {
    group: g,
    shapes: [{ h: [0.36, 0.35, 0.36], o: [0, 0, 0] }, { h: [0.13, 0.2, 0.05], o: [0.47, 0.04, 0] }],
    mass: 0.9,
    tilt: [0.4, -0.5, 0],
  };
}

function buildJoystick() {
  const g = new THREE.Group();
  const base = physical('#26272d', { roughness: 0.55, clearcoat: 0.3 });
  const red = physical('#e5484d', { roughness: 0.25, clearcoat: 0.9 });
  g.add(mesh(new RoundedBoxGeometry(1.0, 0.3, 0.75, 3, 0.08), base));
  g.add(mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.04, 24), physical('#3a3b42'), -0.18, 0.17, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.44, 12), physical('#9aa0aa', { metalness: 0.6, roughness: 0.3 }), -0.18, 0.38, 0));
  g.add(mesh(new THREE.SphereGeometry(0.14, 24, 18), red, -0.18, 0.62, 0));
  const btn = new THREE.CylinderGeometry(0.08, 0.08, 0.06, 24);
  g.add(mesh(btn, red, 0.16, 0.17, 0.12));
  g.add(mesh(btn, physical('#5e9bff', { roughness: 0.3, clearcoat: 0.8 }), 0.34, 0.17, -0.06));
  return {
    group: g,
    shapes: [{ h: [0.5, 0.15, 0.375], o: [0, 0, 0] }, { h: [0.13, 0.3, 0.13], o: [-0.18, 0.45, 0] }],
    mass: 1.2,
    tilt: [0.5, 0.3, 0],
  };
}

function buildFloppy() {
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(0.95, 0.95, 0.07, 2, 0.025), physical('#1f3b73', { roughness: 0.45, clearcoat: 0.5 })));
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.3, 0.078), physical('#c4c8d0', { metalness: 0.7, roughness: 0.3 }), 0.06, 0.31, 0));
  g.add(mesh(new THREE.BoxGeometry(0.12, 0.2, 0.082), physical('#111318'), 0.16, 0.32, 0));
  const label = new THREE.MeshStandardMaterial({ map: labelTexture(), roughness: 0.8 });
  g.add(mesh(new THREE.PlaneGeometry(0.72, 0.42), label, 0, -0.19, 0.0365));
  g.add(mesh(new THREE.BoxGeometry(0.06, 0.06, 0.08), physical('#111318'), -0.4, -0.4, 0));
  return { group: g, shapes: [{ h: [0.475, 0.475, 0.06], o: [0, 0, 0] }], mass: 0.6, tilt: [0.05, -0.28, 0] };
}

/* =========================================================
   Cena
   ========================================================= */
export async function initScene({ stage, canvas, portrait, avoid, tip, getProgress, reduced }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    return null;
  }

  // a fonte pixel precisa estar pronta antes de desenhar as texturas
  try {
    await Promise.race([
      Promise.all([document.fonts.load(`24px ${PIXEL_FONT}`), document.fonts.load('700 120px Geist')]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch (e) { /* segue com fallback */ }

  // logos originais (SVG) das teclas
  await Promise.all(
    TECHS.filter((t) => t.icon).map((t) => loadSvgImage(t.icon).then((img) => { t.img = img; }).catch(() => {})),
  );

  const isSmall = () => stage.clientWidth < 760;
  const small = isSmall();
  // celular: resolução um pouco menor e sem sombras (bem mais leve na GPU)
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const lowPower = small || coarse;
  // até 2× (telas retina ficam nítidas); a qualidade adaptativa reduz só se o aparelho realmente pesar
  let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  FACE_TEX = lowPower ? 384 : 512;
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = !lowPower;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  maxAniso = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.set(0, 0, CAM_Z);

  const key = new THREE.DirectionalLight('#fff1dc', 2.1);
  key.position.set(6, 12, 10);
  key.castShadow = !lowPower;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 60;
  key.shadow.radius = 6;
  key.shadow.bias = -0.0008;
  scene.add(key);
  scene.add(key.target);
  const rim = new THREE.DirectionalLight('#9db4ff', 0.7);
  rim.position.set(-10, 4, 6);
  scene.add(rim);

  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(200, 8), new THREE.ShadowMaterial({ opacity: 0.32 }));
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  /* ---------- Itens ---------- */
  sharedCubeGeo = keycapGeometry();
  // todos os itens são criados; no celular só um subconjunto pequeno fica ativo
  const MOBILE_TECHS = 4;
  const MOBILE_OBJECTS = 2;
  const defs = [];
  const per = Math.ceil(TECHS.length / OBJECTS.length);
  TECHS.forEach((t, i) => {
    defs.push({ kind: 'tech', data: t, mobile: i < MOBILE_TECHS });
    const oi = (i + 1) / per - 1;
    if ((i + 1) % per === 0 && OBJECTS[oi]) defs.push({ kind: 'obj', data: OBJECTS[oi], mobile: oi < MOBILE_OBJECTS });
  });
  OBJECTS.forEach((o, oi) => {
    if (!defs.some((d) => d.data === o)) defs.push({ kind: 'obj', data: o, mobile: oi < MOBILE_OBJECTS });
  });

  const rand = rng(20261129);
  const items = [];
  for (const [i, d] of defs.entries()) {
    const built = d.kind === 'tech' ? buildCube(d.data) : d.data.build();
    if (d.kind === 'obj') mergeByMaterial(built.group);
    built.group.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.userData.idx = i; } });
    built.group.userData.idx = i;
    scene.add(built.group);
    // inclinação fixa (de frente para a câmera, com um toque de 3D)
    const t = built.tilt || [0, 0, 0];
    const yaw = t[1] * (d.kind === 'tech' && rand() < 0.5 ? -1 : 1);
    const q0 = new CANNON.Quaternion();
    q0.setFromEuler(t[0], yaw, 0, 'YXZ');
    items.push({
      ...built,
      info: d.data,
      mobile: d.mobile,
      xl: !!d.data.xl,
      active: true,
      pending: false,
      lastNudge: -9,
      anchor: new CANNON.Vec3(),
      q0,
      q0inv: q0.inverse(),
      tiltEuler: new THREE.Euler(t[0], yaw, 0, 'YXZ'),
      phase: rand() * Math.PI * 2,
      freq: 0.6 + rand() * 0.5,
      delay: 0.15 + i * 0.055,
      body: null,
      radius: 0.8,
      zRest: (rand() - 0.5) * 0.35,
    });
    if (i % 3 === 2) await new Promise((r) => setTimeout(r, 0)); // cede a vez à página
  }

  /* ---------- Física ---------- */
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, 0, 0) });
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.allowSleep = true;
  world.solver.iterations = 12;
  world.defaultContactMaterial.friction = 0.4;
  world.defaultContactMaterial.restitution = 0.22;

  const walls = {};
  const wallDefs = {
    floor: [-Math.PI / 2, 0, 0],
    ceil: [Math.PI / 2, 0, 0],
    left: [0, Math.PI / 2, 0],
    right: [0, -Math.PI / 2, 0],
    back: [0, 0, 0],
    front: [0, Math.PI, 0],
  };
  Object.entries(wallDefs).forEach(([k, e]) => {
    const b = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane() });
    b.quaternion.setFromEuler(e[0], e[1], e[2]);
    world.addBody(b);
    walls[k] = b;
  });

  let size = 1;
  let sw = 1, sh = 1, aspect = 1;
  const halfHAt = (z) => (CAM_Z - z) * TAN;

  function addShapes(item) {
    const b = item.body;
    while (b.shapes.length) b.removeShape(b.shapes[0]);
    item.shapes.forEach((s) => {
      b.addShape(
        new CANNON.Box(new CANNON.Vec3(s.h[0] * size, s.h[1] * size, s.h[2] * size)),
        new CANNON.Vec3(s.o[0] * size, s.o[1] * size, s.o[2] * size),
      );
    });
    item.group.scale.setScalar(size);
    item.radius = b.boundingRadius;
  }

  if (!reduced) {
    items.forEach((item) => {
      item.body = new CANNON.Body({
        mass: item.mass || 1,
        linearDamping: 0.05,
        angularDamping: 0.15,
        allowSleep: true,
        sleepSpeedLimit: 0.25,
        sleepTimeLimit: 0.5,
      });
      // só gira no plano da tela: a frente fica sempre voltada para a câmera
      item.body.angularFactor.set(0, 0, 1);
      world.addBody(item.body);
    });
  }

  /* ---------- Layout / âncoras ---------- */
  function layoutRect(el) {
    let x = 0, y = 0, n = el;
    while (n && n !== stage) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  }
  function toWorld(px, py, z) {
    const hh = halfHAt(z), hw = hh * aspect;
    return new CANNON.Vec3((px / sw - 0.5) * 2 * hw, (0.5 - py / sh) * 2 * hh, z);
  }

  // silhueta da foto (transparência do recorte) para nenhum objeto ficar sobre a pessoa
  let mask = null;
  const MW = 64;
  let MH = 89;
  function buildMask() {
    try {
      const w = portrait.naturalWidth, h = portrait.naturalHeight;
      if (!w || !h) return false;
      MH = Math.round(MW * h / w);
      const c = document.createElement('canvas');
      c.width = MW; c.height = MH;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(portrait, 0, 0, MW, MH);
      const d = g.getImageData(0, 0, MW, MH).data;
      mask = new Uint8Array(MW * MH);
      for (let i = 0; i < MW * MH; i++) mask[i] = d[i * 4 + 3];
      return true;
    } catch (e) {
      mask = null;
      return false;
    }
  }
  /** true se um objeto de raio r (px) centrado em (x, y) encostaria na pessoa da foto */
  function hitsPortrait(P, x, y, r) {
    if (x < P.x - r || x > P.x + P.w + r || y < P.y - r || y > P.y + P.h + r) return false;
    if (!mask) return true; // sem a silhueta: evita a foto inteira
    const sx = MW / P.w, sy = MH / P.h;
    const i0 = Math.max(0, Math.floor((x - r - P.x) * sx)), i1 = Math.min(MW - 1, Math.ceil((x + r - P.x) * sx));
    const j0 = Math.max(0, Math.floor((y - r - P.y) * sy)), j1 = Math.min(MH - 1, Math.ceil((y + r - P.y) * sy));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const cx = P.x + (i + 0.5) / sx, cy = P.y + (j + 0.5) / sy;
        if ((cx - x) * (cx - x) + (cy - y) * (cy - y) > r * r) continue;
        if (mask[j * MW + i] > 24) return true;
      }
    }
    return false;
  }

  function computeAnchors() {
    const act = activeItems();
    const n = act.length;
    const P = layoutRect(portrait);
    const A = layoutRect(avoid);
    const pxPerUnit = sh / (2 * halfHAt(0));
    const sPx = size * pxPerUnit;
    const m = sPx * 0.8;
    const top = 86 + m * 0.5;
    const bottom = sh - m * 1.2;
    // folga: meio objeto + o balanço da flutuação + a perspectiva dos que ficam mais à frente
    const clear = sPx * 0.85 + 0.25 * pxPerUnit;
    const copy = { x: A.x, y: A.y, w: A.w, h: A.h };
    const inside = (rc, x, y, pad) => x > rc.x - pad && x < rc.x + rc.w + pad && y > rc.y - pad && y < rc.y + rc.h + pad;
    const center = { x: P.x + P.w * 0.5, y: P.y + P.h * 0.35 };
    // o botão da seta ("Stack") fica por cima de tudo: nenhum objeto atrás dele
    const dropEl = document.querySelector('[data-drop]');
    let drop = null;
    if (dropEl && dropEl.offsetWidth) {
      const r0 = stage.getBoundingClientRect(), r1 = dropEl.getBoundingClientRect();
      drop = { x: r1.left - r0.left, y: r1.top - r0.top, w: r1.width, h: r1.height };
    }
    const free = (x, y) => !inside(copy, x, y, m * 0.7) && !hitsPortrait(P, x, y, clear) && !(drop && inside(drop, x, y, m * 0.75));

    // pontos candidatos em grade, fora do texto e fora da pessoa da foto
    let pts = [];
    let cell = sPx * 2.2;
    const build = () => {
      const out = [];
      for (let y = top; y <= bottom; y += cell) {
        for (let x = m; x <= sw - m; x += cell) if (free(x, y)) out.push({ x, y });
      }
      return out;
    };
    for (let i = 0; i < 9 && pts.length < n * 1.5; i++) { pts = build(); if (pts.length < n * 1.5) cell *= 0.86; }

    // amostragem do ponto mais distante: espalha por igual, com leve preferência pelo entorno do retrato
    const diag = Math.hypot(sw, sh);
    const chosen = [];
    const pins = new Map();
    if (sw < 760 && pts.length) {
      const pyIdx = act.findIndex((it) => it.info.id === 'py');
      if (pyIdx >= 0) {
        const tgt = { x: sw - m * 1.15, y: P.y + P.h * 0.3 };
        let best = pts[0], bd = Infinity;
        pts.forEach((q) => { const dd = (q.x - tgt.x) ** 2 + (q.y - tgt.y) ** 2; if (dd < bd) { bd = dd; best = q; } });
        pins.set(pyIdx, best);
        chosen.push(best);
      }
    }
    if (pts.length && !chosen.length) {
      let first = pts[0], fd = Infinity;
      pts.forEach((q) => { const d = Math.hypot(q.x - (P.x + P.w * 0.2), q.y - (P.y + P.h * 0.2)); if (d < fd) { fd = d; first = q; } });
      chosen.push(first);
    }
    if (pts.length) {
      while (chosen.length < n && chosen.length < pts.length) {
        let best = null, bestScore = -Infinity;
        pts.forEach((q) => {
          let md = Infinity;
          chosen.forEach((c) => { md = Math.min(md, Math.hypot(c.x - q.x, c.y - q.y)); });
          if (md < 1) return;
          const near = Math.hypot(q.x - center.x, q.y - center.y) / diag;
          const score = md * (1 - 0.45 * near);
          if (score > bestScore) { bestScore = score; best = q; }
        });
        if (!best) break;
        chosen.push(best);
      }
    }
    const r = rng(42);
    let minD = Infinity;
    chosen.forEach((a, i) => chosen.forEach((b, j) => { if (j > i) minD = Math.min(minD, Math.hypot(a.x - b.x, a.y - b.y)); }));
    const rest = chosen.filter((c) => ![...pins.values()].includes(c));
    let k = 0;
    act.forEach((item, i) => {
      // pouquíssimo espaço: reaproveita pontos livres (nunca sobre a foto)
      const q = pins.get(i) || rest[k++] || rest[k % Math.max(1, rest.length)] || chosen[0] || { x: m, y: bottom };
      const jit = sw < 760 ? 0.12 : 0.25;
      let x = q.x + (r() - 0.5) * cell * jit;
      let y = q.y + (r() - 0.5) * cell * jit;
      if (!free(x, y)) { x = q.x; y = q.y; }
      const z = Z_BACK * 0.6 + r() * (Z_FRONT - Z_BACK) * 0.6;
      item.anchor.copy(toWorld(clamp(x, m, sw - m), clamp(y, top, bottom), z));
    });
    return chosen.length >= n ? minD / sPx : 0;
  }

  const activeItems = () => items.filter((i) => i.active);
  // celular: poucos itens · desktop: mais · telas grandes (≥1600px): todos
  function setActive(smallNow) {
    const xlNow = stage.clientWidth >= 1600;
    items.forEach((item) => {
      const on = smallNow ? item.mobile : (xlNow || !item.xl);
      if (on === item.active) return;
      item.active = on;
      item.group.visible = on;
      if (item.body) {
        if (on) { world.addBody(item.body); item.pending = true; }
        else world.removeBody(item.body);
      }
      if (!on && tipItem === item) hideTip();
    });
  }

  let fit = 1;
  let refit = false;
  function layout() {
    sw = stage.clientWidth || 1;
    sh = stage.clientHeight || 1;
    setActive(isSmall());
    aspect = sw / sh;
    renderer.setSize(sw, sh, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();

    const hh0 = halfHAt(0);
    const baseSize = clamp(Math.min(hh0 * 2 * 0.076, hh0 * 2 * aspect * 0.125), 0.66, 1.2);
    const newSize = baseSize * fit;
    const sizeChanged = Math.abs(newSize - size) / size > 0.08 || !items[0].group.scale.x || items[0].group.scale.x === 1;
    size = newSize;

    const hhF = halfHAt(Z_FRONT), hwF = hhF * aspect;
    const floorY = -hhF + size * 0.45;
    walls.floor.position.set(0, floorY, 0);
    walls.ceil.position.set(0, hhF + 14, 0);
    walls.left.position.set(-hwF, 0, 0);
    walls.right.position.set(hwF, 0, 0);
    walls.back.position.set(0, 0, Z_BACK);
    walls.front.position.set(0, 0, Z_FRONT);
    shadowPlane.position.set(0, floorY + 0.002, 0);

    const sc = key.shadow.camera;
    sc.left = -hwF - 3; sc.right = hwF + 3; sc.top = 8; sc.bottom = -8;
    sc.updateProjectionMatrix();
    key.position.set(hwF * 0.35, floorY + 14, 10);
    key.target.position.set(0, floorY, 0);

    items.forEach((item) => {
      if (item.body) {
        if (sizeChanged) addShapes(item);
        const b = item.body.position;
        b.x = clamp(b.x, -hwF + item.radius * 0.6, hwF - item.radius * 0.6);
        item.body.wakeUp();
      } else {
        item.group.scale.setScalar(size);
        item.radius = size * 0.8;
      }
    });
    // espaço entre os objetos: se as âncoras ficarem perto demais, encolhe um pouco e recalcula
    const spread = computeAnchors();
    const want = 1.75;
    if (sw < 760 && spread < want && fit > 0.72 && !refit) {
      fit = Math.max(0.72, fit * (spread > 0 ? Math.min(0.9, Math.max(0.8, spread / want)) : 0.85));
      refit = true;
      layout();
      refit = false;
      return;
    }
    if (spread > want * 1.35 && fit < 1 && !refit) fit = Math.min(1, fit / 0.9);
    if (reduced) placeStatic();
    else {
      items.forEach((item, i) => {
        if (!item.pending) return;
        item.pending = false;
        respawn(item, i);
      });
    }
    needsRender = true;
  }

  function placeStatic() {
    activeItems().forEach((item) => {
      item.group.position.set(item.anchor.x, item.anchor.y, item.anchor.z);
      item.group.rotation.copy(item.tiltEuler);
      item.group.rotateOnWorldAxis(Z_AXIS, item.zRest);
    });
  }

  /* ---------- Estado de simulação ---------- */
  let needsRender = true;
  let simTime = 0;
  let prevF = 1;
  let gravitySign = 1;
  let gravityTimer = 0;

  function respawn(item, i) {
    const b = item.body;
    b.position.set(item.anchor.x, halfHAt(Z_FRONT) + 2.5 + (i % 8) * 0.45, item.anchor.z);
    b.velocity.setZero();
    b.angularVelocity.set(0, 0, (Math.random() - 0.5) * 1.5);
    qTmp.setFromAxisAngle(Z_VEC, item.zRest);
    qTmp.mult(item.q0, b.quaternion);
    b.wakeUp();
    item.snap = true;
  }
  function spawn() {
    activeItems().forEach((item, i) => respawn(item, i));
  }
  function zAngle(item) {
    item.body.quaternion.mult(item.q0inv, qTmp);
    let a = 2 * Math.atan2(qTmp.z, qTmp.w);
    if (a > Math.PI) a -= Math.PI * 2;
    if (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  // só enquanto flutuam: mantém um espaço entre os objetos (na queda eles se empilham à vontade)
  function separate(act, f) {
    if (f < 0.5) return;
    const gap = size * 0.4;
    for (let i = 0; i < act.length; i++) {
      const a = act[i].body;
      for (let j = i + 1; j < act.length; j++) {
        const b = act[j].body;
        const dx = b.position.x - a.position.x, dy = b.position.y - a.position.y;
        const want = (act[i].radius + act[j].radius) * 0.7 + gap;
        const d = Math.hypot(dx, dy);
        if (d >= want) continue;
        const nx = d > 1e-4 ? dx / d : (i % 2 ? 1 : -1), ny = d > 1e-4 ? dy / d : 0;
        const push = (want - d) * 26 * f;
        a.force.x -= nx * push * a.mass; a.force.y -= ny * push * a.mass;
        b.force.x += nx * push * b.mass; b.force.y += ny * push * b.mass;
      }
    }
  }

  function applyForces(f) {
    world.gravity.set(0, -GRAVITY * (1 - f) * gravitySign, 0);
    const k = 20 * f;
    const c = 4.9 * f;
    separate(activeItems(), f);
    activeItems().forEach((item) => {
      const b = item.body;
      // caindo ou no chão, os objetos se endireitam devagar: rótulo sempre legível
      if (f < 0.999) {
        const a = zAngle(item);
        if (Math.abs(a) > 0.25 && b.sleepState === CANNON.Body.SLEEPING) b.wakeUp();
        if (b.sleepState !== CANNON.Body.SLEEPING) {
          b.angularVelocity.z += ((0 - a) * 18 - b.angularVelocity.z * 3) * STEP * (1 - f);
        }
      }
      if (f <= 0.001 || simTime < item.delay) return;
      const tx = item.anchor.x + Math.sin(simTime * item.freq + item.phase) * 0.12;
      const ty = item.anchor.y + Math.cos(simTime * item.freq * 0.8 + item.phase) * 0.2;
      const tz = item.anchor.z;
      const mass = b.mass;
      b.force.x += ((tx - b.position.x) * k - b.velocity.x * c) * mass;
      b.force.y += ((ty - b.position.y) * k - b.velocity.y * c) * mass;
      b.force.z += ((tz - b.position.z) * k - b.velocity.z * c) * mass;
      // balanço suave no plano da tela, voltando para "em pé"
      const ang = zAngle(item);
      const target = item.zRest + Math.sin(simTime * item.freq * 0.7 + item.phase) * 0.16;
      b.angularVelocity.z += ((target - ang) * 14 - b.angularVelocity.z * 5) * STEP * f;
      const sp = b.velocity.length();
      if (sp > 22) b.velocity.scale(22 / sp, b.velocity);
      b.wakeUp();
    });
  }

  function kick(strength = 1) {
    activeItems().forEach((item) => {
      const b = item.body;
      if (!b) return;
      b.wakeUp();
      b.velocity.x += (Math.random() - 0.5) * 2.2 * strength;
      b.angularVelocity.set(0, 0, (Math.random() - 0.5) * 1.6 * strength);
    });
  }

  /* ---------- Interação: hover mostra o que é (toque no celular) ---------- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const tipName = tip && tip.querySelector('.tip__name');
  const tipDesc = tip && tip.querySelector('.tip__desc');
  let tipItem = null;
  let tipTimer = 0;
  const tmpV = new THREE.Vector3();

  function pick(clientX, clientY) {
    const r = stage.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(activeItems().map((i) => i.group), true)[0];
    return hit ? items[hit.object.userData.idx] : null;
  }

  function showTip(item, duration = 3.2) {
    if (!tip) return;
    tipItem = item;
    tipTimer = duration;
    tipName.textContent = item.info.name;
    tipDesc.textContent = item.info.desc;
    tip.classList.add('is-on');
    positionTip();
    needsRender = true;
  }
  function hideTip() {
    tipItem = null;
    if (tip) tip.classList.remove('is-on');
  }
  function positionTip() {
    if (!tipItem) return;
    const p = tipItem.group.position;
    tmpV.set(p.x, p.y + tipItem.radius * 0.9, p.z).project(camera);
    const tw = tip.offsetWidth || 220, th = tip.offsetHeight || 70;
    let x = (tmpV.x + 1) / 2 * sw;
    let y = (1 - tmpV.y) / 2 * sh;
    x = clamp(x, tw / 2 + 12, sw - tw / 2 - 12);
    y = clamp(y, th + 96, sh - 8);
    tip.style.setProperty('--tx', x.toFixed(1) + 'px');
    tip.style.setProperty('--ty', y.toFixed(1) + 'px');
  }

  const isInteractive = (el) => el && el.closest && el.closest('a, button, input, textarea, select, label, [data-tip]');

  // "mexidinha": um pequeno salto e um balanço no plano da tela
  function nudge(item, strength = 1) {
    const b = item.body;
    if (!b) return;
    b.wakeUp();
    b.velocity.y += (2.2 + (1 - currentF) * 1.6) * strength;
    b.velocity.x += (Math.random() - 0.5) * 1.2 * strength;
    b.angularVelocity.z += (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random()) * strength;
  }

  let hoverPos = null;
  let hoverItem = null;
  let lastPointerType = 'mouse';
  stage.addEventListener('pointerdown', (e) => { lastPointerType = e.pointerType || 'mouse'; });
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    hoverPos = isInteractive(e.target) ? null : { x: e.clientX, y: e.clientY };
  });
  stage.addEventListener('pointerleave', () => { hoverPos = null; });
  // no toque não existe hover: um toque mostra o que é
  stage.addEventListener('click', (e) => {
    if (lastPointerType === 'mouse' || isInteractive(e.target)) return;
    const item = pick(e.clientX, e.clientY);
    if (!item) { hideTip(); return; }
    showTip(item, 3.2);
    nudge(item, 1.3);
  });

  /* ---------- Loop ---------- */
  let currentF = 1;
  let running = false;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let firstFrame = true;

  // qualidade adaptativa pelo TEMPO DE TRABALHO de cada quadro (física + desenho), não pelo intervalo:
  // assim o limite de 30 fps do modo economia do iPhone não é confundido com lentidão
  let qWork = 0;
  let qCount = 0;
  let qLevel = 0;
  let halfRate = false;
  let frameNo = 0;
  function adaptQuality(workMs) {
    if (qLevel >= 3) return;
    qWork += workMs;
    qCount++;
    if (qCount < 60) return;
    const avg = qWork / qCount;
    qWork = 0; qCount = 0;
    if (avg < 12) return;
    qLevel++;
    if (renderer.shadowMap.enabled) {
      renderer.shadowMap.enabled = false;
      key.castShadow = false;
      return;
    }
    if (pixelRatio > 1.25) {
      pixelRatio = Math.max(1.25, pixelRatio * 0.8);
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(sw, sh, false);
      return;
    }
    if (avg > 20) { halfRate = true; qLevel = 3; }
  }

  const tmpQ = new THREE.Quaternion();
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const t0 = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000 || STEP);
    last = now;

    if (!reduced) {
      const p = getProgress();
      let f = 1 - smoothstep(0.08, 0.2, p);
      if (prevF >= 0.5 && f < 0.5) kick(1);
      prevF = f;

      if (gravityTimer > 0) {
        gravityTimer -= dt;
        f = 0; // durante a inversão, nada de molas: tudo "cai para cima"
        if (gravityTimer <= 0) {
          gravitySign = 1;
          walls.ceil.position.y = halfHAt(Z_FRONT) + 14;
          activeItems().forEach((i) => i.body.wakeUp());
        }
      }
      currentF = f;

      const act = activeItems();
      acc += dt;
      let steps = 0;
      while (acc >= STEP && steps < 4) {
        // guarda o estado anterior para interpolar (movimento liso em 60 e 120 Hz)
        act.forEach((item) => {
          const b = item.body;
          if (!item.prevP) { item.prevP = new THREE.Vector3(); item.prevQ = new THREE.Quaternion(); }
          item.prevP.set(b.position.x, b.position.y, b.position.z);
          item.prevQ.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
        });
        applyForces(f);
        world.step(STEP);
        simTime += STEP;
        acc -= STEP;
        steps++;
      }
      if (steps === 4) acc = 0;
      const alpha = Math.min(1, acc / STEP);

      let awake = false;
      act.forEach((item) => {
        const b = item.body;
        if (b.sleepState !== CANNON.Body.SLEEPING) awake = true;
        if (item.prevP && !item.snap) {
          item.group.position.set(b.position.x, b.position.y, b.position.z).sub(item.prevP).multiplyScalar(alpha).add(item.prevP);
          tmpQ.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
          item.group.quaternion.slerpQuaternions(item.prevQ, tmpQ, alpha);
        } else {
          item.snap = false;
          item.group.position.set(b.position.x, b.position.y, b.position.z);
          item.group.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
        }
      });
      if (awake) needsRender = true;
    }

    if (hoverPos || hoverItem) {
      const it = hoverPos ? pick(hoverPos.x, hoverPos.y) : null;
      if (it !== hoverItem) {
        if (it) {
          showTip(it, Infinity);
          if (now / 1000 - it.lastNudge > 0.7) { nudge(it, 1); it.lastNudge = now / 1000; }
        } else if (tipItem === hoverItem) {
          tipTimer = 0.45;
        }
        hoverItem = it;
      }
    }

    if (tipItem) {
      tipTimer -= dt;
      if (tipTimer <= 0) hideTip();
      else { positionTip(); needsRender = true; }
    }

    if (needsRender && !(halfRate && (frameNo++ & 1))) {
      renderer.render(scene, camera);
      needsRender = false;
      if (firstFrame) { firstFrame = false; canvas.classList.add('is-ready'); }
      adaptQuality(performance.now() - t0);
    }
  }

  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  if (!buildMask() && portrait.decode) {
    portrait.decode().then(() => { if (buildMask()) layout(); }).catch(() => {});
  }
  layout();
  if (!reduced) spawn();
  else placeStatic();

  // compila os shaders sem travar a página (evita o "soluço" do primeiro quadro)
  try {
    if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
  } catch (e) { /* compila no primeiro quadro */ }

  new ResizeObserver(() => layout()).observe(stage);

  let visible = true;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !document.hidden) start(); else stop();
  }).observe(stage.parentElement || stage);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop(); else if (visible) start();
  });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); });

  start();

  return {
    /** Faz todos os objetos pularem (easter egg). */
    jump() {
      if (reduced) return;
      activeItems().forEach((item) => {
        const b = item.body;
        b.wakeUp();
        b.velocity.y += 7 + Math.random() * 4;
      });
      kick(0.8);
    },
    /** Inverte a gravidade por alguns segundos (easter egg). */
    flipGravity(seconds = 4) {
      if (reduced) return;
      gravitySign = -1;
      gravityTimer = seconds;
      // teto temporário no topo da tela para os objetos se empilharem lá
      walls.ceil.position.y = halfHAt(Z_FRONT) - size * 0.2;
      activeItems().forEach((item) => {
        const b = item.body;
        if (b.position.y > walls.ceil.position.y - item.radius) b.position.y = walls.ceil.position.y - item.radius;
      });
      kick(0.6);
    },
  };
}
