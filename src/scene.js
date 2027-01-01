// Пролёт над школой №40: вся сцена строится кодом, камера привязана к прокрутке.
// Здание условное. Размеры в метрах, фасад смотрит в сторону +z.
import * as THREE from 'three';

const C = {
  wall: 0xf4f1ea, trim: 0xffffff, cobalt: 0x1f4e9e, turq: 0x1b9c9c, apricot: 0xf2a03d,
  board: 0x1f5145, glass: 0x7fb6d6, wood: 0xc98f55, grass: 0x86b05e, pave: 0xd9d4c8,
};

const canvas = document.getElementById('flight');
const stage = document.getElementById('stage');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Сообщает экрану загрузки, что первый кадр готов
function ready() { window.sceneReady = true; dispatchEvent(new Event('scene-ready')); }
function goFlat() { document.documentElement.classList.add('flat'); }

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  canvas.remove();
  goFlat();
  ready();
}
if (renderer) {
  if (calm) goFlat();
  // Вывеска и доска рисуются шрифтами сайта, поэтому ждём их, но не дольше 2 секунд
  const fonts = Promise.all(['900 40px Geologica', '700 40px Geologica', '700 40px Caveat'].map((f) => document.fonts.load(f, 'Школа 40 English')));
  Promise.race([fonts, new Promise((r) => setTimeout(r, 2000))]).catch(() => {}).then(start);
}

function start() {
  const small = innerWidth < 760;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe4ee, 90, 420);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 900);
  scene.add(camera);

  const mats = new Map();
  const mat = (color, o = {}) => {
    const k = color + JSON.stringify(o);
    if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o }));
    return mats.get(k);
  };
  // Коробка по границам: x0..x1, y0..y1, z0..z1
  function box(x0, x1, y0, y1, z0, z1, m, parent = scene) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    const b = new THREE.Mesh(g, m);
    b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    b.castShadow = b.receiveShadow = true;
    parent.add(b);
    return b;
  }
  function plane(w, h, m, x, y, z, ry = 0, rx = 0) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(x, y, z);
    p.rotation.set(rx, ry, 0);
    p.receiveShadow = true;
    scene.add(p);
    return p;
  }
  function drawn(w, h, fn) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  let seed = 40;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  /* ---------- свет и небо ---------- */
  scene.add(new THREE.HemisphereLight(0xdcefff, 0xb9ab8c, 1.7));
  const sun = new THREE.DirectionalLight(0xffe3b8, 3);
  sun.position.set(-55, 62, 48);
  sun.target.position.set(0, 0, -24);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 230 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);
  for (const z of [-7, -20]) {
    const l = new THREE.PointLight(0xfff0d6, 26, 20, 1.7);
    l.position.set(0, 3.4, z);
    scene.add(l);
  }

  scene.add(new THREE.Mesh(
    new THREE.SphereGeometry(600, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying float h;void main(){
        vec3 low=vec3(.98,.87,.70),mid=vec3(.66,.84,.93),top=vec3(.22,.52,.80);
        vec3 c=mix(low,mid,smoothstep(-.02,.16,h));c=mix(c,top,smoothstep(.12,.75,h));
        gl_FragColor=vec4(c,1.);}`,
    })));

  /* ---------- земля ---------- */
  const ground = plane(900, 900, mat(0xa9bd7c), 0, -0.05, -40, 0, -Math.PI / 2);
  ground.castShadow = false;
  box(-30, 30, -0.04, 0.02, 0, 30, mat(C.pave));
  box(-4, 4, -0.03, 0.04, 0, 70, mat(0xc7c0b1));
  for (const s of [-1, 1]) {
    box(s * 17 - 9, s * 17 + 9, 0, 0.3, 9, 22, mat(0xffffff));
    box(s * 17 - 8.6, s * 17 + 8.6, 0.05, 0.36, 9.4, 21.6, mat(C.grass));
  }

  /* ---------- здание ---------- */
  const wall = mat(C.wall);
  const trim = mat(C.trim);
  box(-26, -3.5, 0, 12, -14, 0, wall);
  box(3.5, 26, 0, 12, -14, 0, wall);
  box(-3.5, 3.5, 4.1, 12, -14, 0, wall);
  for (const s of [-1, 1]) box(Math.min(s * 26.4, s * 5), Math.max(s * 26.4, s * 5), 12, 12.6, -14.4, 0.4, mat(C.cobalt));
  box(-26.2, -3.5, 0, 0.7, 0, 0.18, mat(0x9aa7b0));
  box(3.5, 26.2, 0, 0.7, 0, 0.18, mat(0x9aa7b0));

  // Центральный ризалит с мотивом риштанской керамики
  const tile = drawn(512, 512, (g, w) => {
    g.fillStyle = '#1f4e9e'; g.fillRect(0, 0, w, w);
    const n = 4, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      g.save(); g.translate((i + .5) * s, (j + .5) * s);
      g.fillStyle = '#ffffff';
      for (let k = 0; k < 2; k++) { g.rotate(Math.PI / 4); g.fillRect(-s * .3, -s * .3, s * .6, s * .6); }
      g.fillStyle = '#1b9c9c';
      for (let k = 0; k < 2; k++) { g.rotate(Math.PI / 4); g.fillRect(-s * .23, -s * .23, s * .46, s * .46); }
      g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, s * .13, 0, 7); g.fill();
      g.fillStyle = '#f2a03d'; g.beginPath(); g.arc(0, 0, s * .075, 0, 7); g.fill();
      g.restore();
    }
  });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.repeat.set(2, 2);
  const tileMat = new THREE.MeshStandardMaterial({ map: tile, roughness: .45 });
  for (const s of [-1, 1]) box(s < 0 ? -5 : 3.5, s < 0 ? -3.5 : 5, 0, 13.6, 0, 0.9, trim);
  box(-5, 5, 13.2, 14.2, -3, 0.9, trim);
  box(-3.5, 3.5, 12, 13.2, -3, 0.5, wall);
  plane(7, 7.1, tileMat, 0, 9.6, 0.52);
  const sign = drawn(1024, 512, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1f4e9e'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 400px Geologica, Arial'; g.fillText('40', w / 2, h / 2 + 22);
  });
  box(-2.7, 2.7, 8.2, 10.9, 0.5, 0.75, trim);
  plane(5.2, 2.5, new THREE.MeshStandardMaterial({ map: sign, roughness: .7 }), 0, 9.55, 0.77);
  const nameTex = drawn(1024, 128, (g, w, h) => {
    g.fillStyle = '#1f4e9e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 78px Geologica, Arial'; g.fillText('40-IDUM', w / 2, h / 2 + 6);
  });
  box(-5.6, 5.6, 4.1, 5, 0, 3.6, mat(C.cobalt)); // козырёк
  box(-5.5, 5.5, 4.06, 4.12, .05, 3.5, new THREE.MeshBasicMaterial({ toneMapped: false, color: 0xe4e0d6 }));
  plane(7.2, .9, new THREE.MeshStandardMaterial({ map: nameTex }), 0, 4.55, 3.62);
  for (const x of [-5, 5]) box(x - .2, x + .2, 0, 4.1, 2.9, 3.3, trim);
  box(-6.5, 6.5, 0, .1, 0, 5, mat(0xe9e5db));

  // Окна
  const glass = mat(C.glass, { roughness: .15, metalness: .35 });
  const spots = [];
  for (const s of [-1, 1]) for (let f = 0; f < 3; f++) for (let i = 0; i < 6; i++) {
    const x = s * (7.2 + i * 3.35);
    spots.push([x, 2.35 + f * 3.75, 0.03], [x, 2.35 + f * 3.75, -14.03]);
  }
  const inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  const M = new THREE.Matrix4();
  const frames = inst(new THREE.BoxGeometry(2.4, 2.3, .16), trim, spots.length);
  const panes = inst(new THREE.BoxGeometry(1.02, 2.04, .2), glass, spots.length * 2);
  spots.forEach(([x, y, z], i) => {
    frames.setMatrixAt(i, M.makeTranslation(x, y, z));
    panes.setMatrixAt(i * 2, M.makeTranslation(x - .55, y, z));
    panes.setMatrixAt(i * 2 + 1, M.makeTranslation(x + .55, y, z));
  });
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const x = s * (5.52 + i * 3.35);
    box(x - .16, x + .16, .7, 12, 0, .3, mat(i % 2 ? C.turq : 0xffffff));
  }

  /* ---------- вход ---------- */
  box(-3.5, -1.7, 0, 4.1, -.2, 0, trim);
  box(1.7, 3.5, 0, 4.1, -.2, 0, trim);
  box(-1.7, 1.7, 3.1, 4.1, -.2, 0, trim);
  for (const s of [-1, 1]) box(s * 2.6 - .6, s * 2.6 + .6, .5, 3.5, -.24, .04, glass);
  const doors = [-1, 1].map((s) => {
    const p = new THREE.Group();
    p.position.set(s * 1.7, 0, -.1);
    const a = s < 0 ? 0 : -1.7, b = s < 0 ? 1.7 : 0;
    box(a, b, .05, 3.1, -.05, .05, mat(C.turq), p);
    box(a + .25, b - .25, 1.1, 2.8, -.07, .07, glass, p);
    box(s < 0 ? 1.42 : -1.52, s < 0 ? 1.52 : -1.42, .8, 1.7, -.13, .13, mat(C.apricot), p);
    scene.add(p);
    return { p, s };
  });

  /* ---------- коридор ---------- */
  const floorTex = drawn(256, 256, (g) => {
    g.fillStyle = '#efe9dc'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#cfdedd'; g.fillRect(0, 0, 128, 128); g.fillRect(128, 128, 128, 128);
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(3.5, 7);
  plane(7, 14, new THREE.MeshStandardMaterial({ map: floorTex, roughness: .4 }), 0, .06, -7, 0, -Math.PI / 2);
  for (const s of [-1, 1]) {
    box(s * 3.45 - .05, s * 3.45 + .05, 0, 1.3, -14, -.2, mat(s < 0 ? 0xbfdedc : 0xc5d4ec));
    box(s * 3.42 - .06, s * 3.42 + .06, 1.3, 1.38, -14, -.2, trim);
  }
  const lamp = new THREE.MeshBasicMaterial({ toneMapped: false, color: 0xfff6e2 });
  for (let z = -2; z > -14; z -= 3) box(-1.1, 1.1, 4.02, 4.08, z - .25, z + .25, lamp);

  const label = (text, bg) => new THREE.MeshBasicMaterial({
    toneMapped: false, map: drawn(512, 256, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 118px Geologica, Arial'; g.fillText(text, w / 2, h / 2 + 8);
    }),
  });
  [[-1, -5.2, '1-А', '#1b8585', 0x1b8585], [1, -8, 'English', '#1f4e9e', C.cobalt], [-1, -10.8, 'a² + b²', '#b9650f', C.apricot]]
    .forEach(([s, z, t, css, col]) => {
      const x = s * 3.4;
      box(x - .1, x + .1, 0, 2.7, z - .85, z + .85, trim);
      box(x - .14, x + .14, .05, 2.55, z - .7, z + .7, mat(col));
      box(x - .17, x + .17, 1.15, 1.35, z + .4, z + .55, trim);
      const c = s * 2.72;
      box(c - .66, c + .66, 2.72, 3.4, z - .04, z + .04, trim);
      plane(1.24, .62, label(t, css), c, 3.06, z + .05);
    });

  /* ---------- класс ---------- */
  const inner = mat(0xf7f3e8);
  box(-7, -1.6, 0, 4.1, -14.2, -14, inner);
  box(1.6, 7, 0, 4.1, -14.2, -14, inner);
  box(-1.6, 1.6, 3.1, 4.1, -14.2, -14, inner);
  box(-7.2, 7.2, 4.1, 4.4, -26.2, -14, trim);
  box(-7.2, -7, 0, 4.1, -26.2, -14, inner);
  box(7, 7.2, 0, 4.1, -26.2, -14, inner);
  box(-7, 2.2, 0, 4.1, -26.2, -26, inner);
  box(5.8, 7, 0, 4.1, -26.2, -26, inner);
  box(2.2, 5.8, 3.3, 4.1, -26.2, -26, inner);
  for (const x of [2.2, 5.7]) box(x, x + .1, 0, 3.3, -26.25, -25.95, trim);
  box(-7, 7, 0, .06, -26, -14, mat(0xd3a876, { roughness: .5 }));
  const day = new THREE.MeshBasicMaterial({ toneMapped: false, color: 0xcfe9f5 });
  for (const s of [-1, 1]) for (const z of [-17, -20.2, -23.4]) {
    box(s * 6.98 - .06, s * 6.98 + .06, 1.1, 3.4, z - 1.2, z + 1.2, trim);
    for (const d of [-.56, .56]) box(s * 6.94 - .07, s * 6.94 + .07, 1.22, 3.28, z + d - .5, z + d + .5, day);
  }
  for (const z of [-17, -20, -23]) box(-3.4, 3.4, 4.03, 4.09, z - .15, z + .15, lamp);

  const chalk = drawn(2048, 768, (g, w, h) => {
    g.fillStyle = '#1f5145'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = `rgba(255,255,255,${rnd() * .02})`;
      g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 60 + rnd() * 260, 14 + rnd() * 50, -.2, 0, 7); g.fill();
    }
    g.fillStyle = g.strokeStyle = 'rgba(255,255,255,.93)';
    g.lineWidth = 7; g.lineCap = g.lineJoin = 'round';
    g.font = '700 150px Caveat, cursive';
    g.fillText('Our school is number 40', 90, 180);
    g.font = '700 128px Caveat, cursive';
    g.fillText('5 · 8 = 40', 90, 390);
    g.fillText('6² + 2² = 40', 90, 560);
    g.strokeStyle = '#ffd08a';
    g.beginPath(); g.moveTo(90, 610); g.quadraticCurveTo(330, 580, 640, 616); g.stroke();
    // Прямоугольный треугольник и его стороны
    g.strokeStyle = 'rgba(255,255,255,.93)';
    g.beginPath(); g.moveTo(1010, 640); g.lineTo(1010, 330); g.lineTo(1420, 640); g.closePath(); g.stroke();
    g.strokeRect(1010, 596, 44, 44);
    g.font = '700 92px Caveat, cursive';
    g.fillText('a', 945, 510); g.fillText('b', 1200, 725); g.fillText('c', 1250, 470);
    // Мяч
    g.beginPath(); g.arc(1750, 480, 130, 0, 7); g.stroke();
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * Math.PI * .4, x = 1750 + Math.cos(a) * 50, y = 480 + Math.sin(a) * 50;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath(); g.fill();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * Math.PI * .4;
      g.beginPath(); g.moveTo(1750 + Math.cos(a) * 50, 480 + Math.sin(a) * 50);
      g.lineTo(1750 + Math.cos(a) * 128, 480 + Math.sin(a) * 128); g.stroke();
    }
  });
  box(-6.3, 1.5, .95, 3.75, -26, -25.88, mat(C.wood));
  plane(7.5, 2.55, new THREE.MeshStandardMaterial({ map: chalk, roughness: 1 }), -2.4, 2.35, -25.86);
  box(-6.3, 1.5, .88, .96, -25.9, -25.65, mat(C.wood));

  const seats = [];
  for (const x of [-4.8, -1.9, 1.9, 4.8]) for (const z of [-17.6, -19.8, -22]) if (!(x > 0 && z < -21)) seats.push([x, z]);
  const top = inst(new THREE.BoxGeometry(1.7, .07, .75), mat(0xdca968), seats.length);
  const legs = inst(new THREE.BoxGeometry(.07, .74, .6), mat(C.turq), seats.length * 2);
  const chair = inst(new THREE.BoxGeometry(.5, .06, .45), mat(C.cobalt), seats.length * 2);
  const back = inst(new THREE.BoxGeometry(.5, .42, .05), mat(C.cobalt), seats.length * 2);
  const book = inst(new THREE.BoxGeometry(.34, .03, .44), mat(0xffffff), seats.length * 2);
  seats.forEach(([x, z], i) => {
    top.setMatrixAt(i, M.makeTranslation(x, .8, z));
    [-1, 1].forEach((s, k) => {
      const n = i * 2 + k;
      legs.setMatrixAt(n, M.makeTranslation(x + s * .75, .43, z));
      chair.setMatrixAt(n, M.makeTranslation(x + s * .42, .48, z + .62));
      back.setMatrixAt(n, M.makeTranslation(x + s * .42, .82, z + .84));
      book.setMatrixAt(n, M.makeRotationY(s * .12).setPosition(x + s * .4, .85, z));
    });
  });

  /* ---------- двор и спорт ---------- */
  box(1, 7, -.03, .05, -34, -26.2, mat(C.pave));
  box(-34, 34, -.04, .03, -40, -33, mat(C.pave));
  const pitch = drawn(1024, 768, (g, w, h) => {
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#5f9a49' : '#6da955'; g.fillRect(i * w / 12, 0, w / 12 + 1, h); }
    g.strokeStyle = '#fff'; g.lineWidth = 7;
    g.strokeRect(30, 30, w - 60, h - 60);
    g.beginPath(); g.moveTo(w / 2, 30); g.lineTo(w / 2, h - 30); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 95, 0, 7); g.stroke();
    g.strokeRect(30, h / 2 - 170, 140, 340); g.strokeRect(w - 170, h / 2 - 170, 140, 340);
  });
  plane(40, 28, new THREE.MeshStandardMaterial({ map: pitch, roughness: 1 }), -8, .04, -56, 0, -Math.PI / 2);
  for (const [x, d] of [[-27, -1], [11, 1]]) {
    for (const z of [-58.6, -53.4]) box(x - .1, x + .1, 0, 2.5, z - .1, z + .1, trim);
    box(x - .1, x + .1, 2.4, 2.6, -58.7, -53.3, trim);
    box(Math.min(x, x + d * 1.5), Math.max(x, x + d * 1.5), 0, 2.4, -58.6, -53.4,
      new THREE.MeshBasicMaterial({ toneMapped: false, color: 0xffffff, wireframe: true, transparent: true, opacity: .25 })).castShadow = false;
  }
  const court = drawn(768, 768, (g, w) => {
    g.fillStyle = '#d9743f'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(26, 26, w - 52, w - 52);
    g.fillStyle = '#1f4e9e'; g.fillRect(w / 2 - 110, 26, 220, 270); g.strokeRect(w / 2 - 110, 26, 220, 270);
    g.beginPath(); g.arc(w / 2, 296, 110, 0, Math.PI); g.stroke();
    g.beginPath(); g.arc(w / 2, 100, 310, .1, Math.PI - .1); g.stroke();
  });
  plane(15, 15, new THREE.MeshStandardMaterial({ map: court, roughness: .9 }), 24, .05, -52, 0, -Math.PI / 2);
  box(23.85, 24.15, 0, 3.6, -59.9, -59.6, mat(0x44545e));
  box(22.9, 25.1, 2.9, 4.4, -59.5, -59.4, trim);
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(.32, .035, 8, 24), mat(0xe2521d));
  hoop.position.set(24, 3.1, -59.02); hoop.rotation.x = Math.PI / 2; scene.add(hoop);
  // Татами для таэквондо
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    const edge = i % 5 === 0 || j % 5 === 0;
    box(18 + i * 1.4, 19.37 + i * 1.4, .03, .12, -39.4 + j * 1.0, -38.43 + j * 1.0, mat(edge ? 0xc8443a : 0x2d62b4));
  }
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.32, 2), mat(0xffffff));
  ball.position.set(6.2, .36, -46); ball.castShadow = true; scene.add(ball);

  /* ---------- деревья, дома, горы, облака ---------- */
  const poplars = [], rounds = [];
  for (let i = 0; i < 13; i++) {
    poplars.push([-40 - rnd() * 3, 26 - i * 8.4], [41 + rnd() * 3, 26 - i * 8.4]);
  }
  for (let i = 0; i < 10; i++) poplars.push([-32 + i * 7.2, -78 - rnd() * 3]);
  for (const s of [-1, 1]) for (const x of [11, 17, 23]) rounds.push([s * x, 15.5 + rnd() * 2]);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) rounds.push([s * (13 + i * 5), -30 - rnd() * 1.5]);
  const trunk = inst(new THREE.CylinderGeometry(.16, .24, 3, 6), mat(0x8a6a4a), poplars.length + rounds.length);
  const pop = inst(new THREE.SphereGeometry(1, 10, 8), mat(0x5d8f4a, { flatShading: true }), poplars.length);
  const crown = inst(new THREE.IcosahedronGeometry(1, 1), mat(0xffffff, { flatShading: true }), rounds.length * 3);
  const col = new THREE.Color();
  poplars.forEach(([x, z], i) => {
    const h = 5 + rnd() * 2;
    trunk.setMatrixAt(i, M.makeTranslation(x, 1.5, z));
    pop.setMatrixAt(i, M.makeScale(1.35, h, 1.35).setPosition(x, h + 1.6, z));
  });
  rounds.forEach(([x, z], i) => {
    trunk.setMatrixAt(poplars.length + i, M.makeTranslation(x, 1.5, z));
    // Часть деревьев: цветущий абрикос
    const bloom = i % 2 === 0;
    for (let k = 0; k < 3; k++) {
      const r = 1.3 + rnd() * .6, a = k * 2.1;
      crown.setMatrixAt(i * 3 + k, M.makeScale(r, r * .9, r).setPosition(x + Math.cos(a) * .85, 3.6 + rnd() * .9, z + Math.sin(a) * .85));
      crown.setColorAt(i * 3 + k, col.set(bloom ? 0xf6c9c4 : 0x76a552).offsetHSL(0, 0, (rnd() - .5) * .05));
    }
  });
  const homes = [];
  for (let i = 0; i < 90; i++) {
    const a = rnd() * 6.283, r = 85 + rnd() * 110;
    const x = Math.cos(a) * r, z = -25 + Math.sin(a) * r;
    if (Math.abs(x) < 14 && z > 0) continue;
    homes.push([x, z, 7 + rnd() * 8, 3 + rnd() * 5, 7 + rnd() * 7]);
  }
  const home = inst(new THREE.BoxGeometry(1, 1, 1), mat(0xffffff), homes.length);
  const roof = inst(new THREE.BoxGeometry(1.08, .5, 1.08), mat(0xb9826a), homes.length);
  homes.forEach(([x, z, w, h, d], i) => {
    home.setMatrixAt(i, M.makeScale(w, h, d).setPosition(x, h / 2, z));
    home.setColorAt(i, col.set([0xefe6d4, 0xe6dccb, 0xdfe7e6][i % 3]));
    roof.setMatrixAt(i, M.makeScale(w, 1, d).setPosition(x, h + .2, z));
  });

  const mg = new THREE.PlaneGeometry(1000, 95, 90, 9);
  const mp = mg.attributes.position, mc = [];
  const ridge = (x) => 44 + 22 * Math.sin(x * .021 + 1) + 13 * Math.sin(x * .057) + 7 * Math.sin(x * .13 + 2);
  for (let i = 0; i < mp.count; i++) {
    const k = (mp.getY(i) + 47.5) / 95, x = mp.getX(i);
    const y = k * ridge(x) + (rnd() - .5) * 7 * k;
    mp.setY(i, y); mp.setZ(i, -k * 70 + (rnd() - .5) * 16);
    col.set(y > 41 ? 0xffffff : y > 20 ? 0x8fa9bd : 0x9db59b);
    mc.push(col.r, col.g, col.b);
  }
  mg.setAttribute('color', new THREE.Float32BufferAttribute(mc, 3));
  mg.computeVertexNormals();
  const mountMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, side: THREE.DoubleSide });
  const m1 = new THREE.Mesh(mg, mountMat); m1.position.set(0, -2, -290); scene.add(m1);

  const cloudMat = new THREE.MeshBasicMaterial({ toneMapped: false, color: 0xffffff, fog: false, transparent: true, opacity: .9 });
  const puffs = [];
  for (const [x, y, z, s] of [[-75, 62, -110, 1.5], [60, 72, -130, 1.8], [10, 88, -170, 1.6], [120, 58, -90, 1.3], [-140, 80, -150, 2]])
    for (let k = 0; k < 6; k++) puffs.push([x + (k - 2.5) * 6 * s, y + rnd() * 3 * s, z + rnd() * 6, (4 + 3 * Math.sin((k + .6) * .55)) * s]);
  const cloud = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), cloudMat, puffs.length);
  puffs.forEach(([x, y, z, r], i) => cloud.setMatrixAt(i, M.makeScale(r * 1.2, r * .62, r).setPosition(x, y, z)));
  scene.add(cloud);

  /* ---------- бумажный самолётик ---------- */
  const paper = new THREE.Group();
  {
    const N = [0, 0, -1.05], L = [-.62, .16, .75], R = [.62, .16, .75], a = [-.07, .1, .75], b = [.07, .1, .75], K = [0, -.26, .75];
    const tri = [N, L, a, N, b, R, N, a, K, N, K, b].flat();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
    g.computeVertexNormals();
    paper.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, flatShading: true, roughness: .9, emissive: 0xaebfcc, emissiveIntensity: .55 })));
    // Клетка и красное поле, как на тетрадном листе
    const grid = [], red = [], mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t + (i === 1 ? .004 : 0));
    for (const [w, r] of [[L, a], [R, b]]) {
      for (let t = .15; t < 1; t += .14) grid.push(...mix(N, w, t), ...mix(N, r, t));
      for (let t = .2; t < 1; t += .2) grid.push(...N, ...mix(r, w, t));
      red.push(...N, ...mix(r, w, .82));
    }
    const lines = (pts, c) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return new THREE.LineSegments(q, new THREE.LineBasicMaterial({ color: c })); };
    paper.add(lines(grid, 0x9cc4e4), lines(red, 0xd8433b));
  }
  camera.add(paper);

  /* ---------- маршрут: [доля прокрутки, камера, взгляд] ---------- */
  const keys = [
    [0, [-20, 21, 70], [0, 13.5, 0]],
    [.13, [-9, 10, 42], [0, 7, 0]],
    [.24, [0, 2.7, 15], [0, 3, -4]],
    [.33, [0, 2.3, 2], [0, 2.3, -12]],
    [.47, [0, 2.3, -6.5], [0, 2.25, -20]],
    [.55, [0, 2.4, -14.1], [-1.2, 2.25, -26]],
    [.65, [-.4, 2.4, -17.6], [-1.9, 2.2, -27]],
    [.73, [3.9, 2.2, -24.2], [4, 2, -40]],
    [.81, [5, 4.6, -33], [3, 1.6, -54]],
    [.9, [4, 12, -44], [1, 9, -90]],
    [1, [0, 30, -66], [0, 40, -190]],
  ];
  const curve = (n) => new THREE.CatmullRomCurve3(keys.map((k) => new THREE.Vector3(...k[n])), false, 'centripetal');
  const posC = curve(1), lookC = curve(2);
  const toU = (p) => {
    let i = 0;
    while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
    return (i + (p - keys[i][0]) / (keys[i + 1][0] - keys[i][0])) / (keys.length - 1);
  };
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const look = new THREE.Vector3();
  let tall = false;

  function place(p, time, speed) {
    const u = Math.min(1, Math.max(0, toU(p)));
    posC.getPoint(u, camera.position);
    lookC.getPoint(u, look);
    camera.lookAt(look);
    const open = smooth(.2, .31, p) * 1.75;
    doors.forEach(({ p: d, s }) => { d.rotation.y = -s * open; });

    const away = smooth(.9, 1, p), near = smooth(.2, .3, p) * (1 - smooth(.76, .84, p));
    const bob = calm ? 0 : Math.sin(time * .0016) * .07;
    const x = tall ? .45 : 2.1 - near * 1.1;
    paper.position.set(x + (tall ? 0 : away * 5), (tall ? .35 : .3) - near * .3 + bob + away * 5, -5.2 + near * 1.3 - away * 26);
    const roll = Math.max(-.7, Math.min(.7, speed * 26));
    paper.rotation.set(.2 + away * .18, .18 - away * .3, -.22 - roll + bob * .8);
    paper.scale.setScalar(tall ? .62 : 1 - near * .42);
  }

  let quality = Math.min(devicePixelRatio, small ? 1.6 : 2);
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    tall = w / h < .9;
    camera.fov = tall ? 68 : 48;
    camera.updateProjectionMatrix();
  }

  const progress = () => {
    const r = stage.getBoundingClientRect();
    return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
  };

  const chapters = [...document.querySelectorAll('.chapter')];
  function showText(p) {
    for (const c of chapters) {
      const on = p >= +c.dataset.from && p <= +c.dataset.to;
      if (c.classList.contains('on') !== on) { c.classList.toggle('on', on); c.inert = !on; }
    }
  }

  let cur = progress(), running = false, visible = true;
  resize();
  place(calm ? 0 : cur, 0, 0);
  renderer.render(scene, camera);
  renderer.shadowMap.autoUpdate = false;
  ready();

  // Только для сборки кадров (npm run shots): ?cam=x,y,z,x,y,z
  if (SHOT) {
    const v = new URLSearchParams(location.search).get('cam').split(',').map(Number);
    paper.visible = false;
    camera.fov = 52; camera.updateProjectionMatrix();
    doors.forEach(({ p: d, s }) => { d.rotation.y = -s * 1.5; });
    camera.position.set(v[0], v[1], v[2]); camera.lookAt(v[3], v[4], v[5]);
    renderer.render(scene, camera);
    return;
  }

  if (calm) {
    addEventListener('resize', () => { resize(); place(0, 0, 0); renderer.render(scene, camera); });
    return;
  }

  // Если устройство не успевает, постепенно снижаем чёткость картинки
  let last = 0, slow = 0;
  function tick(time) {
    if (!visible || document.hidden) { running = false; return; }
    const dt = Math.min(400, time - last || 16); last = time;
    slow = dt > 45 && dt < 200 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40 && quality > 1) { quality = Math.max(1, quality * .75); slow = 0; resize(); }
    const goal = progress(), before = cur;
    cur += (goal - cur) * (1 - Math.exp(-dt / 130));
    if (Math.abs(goal - cur) < .00004) cur = goal;
    place(cur, time, cur - before);
    showText(goal);
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  const wake = () => { if (!running && visible && !document.hidden) { running = true; requestAnimationFrame(tick); } };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  addEventListener('resize', resize);
  showText(cur);
  wake();

}
