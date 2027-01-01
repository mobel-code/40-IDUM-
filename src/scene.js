// Пролёт над школой №40: вся сцена строится кодом, камера привязана к прокрутке.
// Расположение корпусов по схеме школы, размеры приблизительные, в метрах. Фасад смотрит в сторону +z.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { N8AOPass } from 'n8ao';

const C = {
  wall: 0xe39f78, trim: 0xffffff, cobalt: 0x1f4e9e, turq: 0x1b9c9c, apricot: 0xf2a03d, red: 0xd8433b,
  board: 0x1f5145, glass: 0x7fb6d6, wood: 0xc98f55, grass: 0x86b05e, pave: 0xd9d4c8,
};

const canvas = document.getElementById('flight');
const stage = document.getElementById('stage');
// Телефоны, планшеты и слабые компьютеры получают упрощённую графику: лёгкие файлы, меньше листвы, без ambient occlusion
const LITE = !SHOT && (innerWidth < 760 || matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4);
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
  // Небо и текстуры лежат отдельными скриптами; на телефоне берём лёгкие версии
  const lite = LITE ? '-small' : '';
  const load = (name) => new Promise((r) => {
    const s = document.createElement('script');
    s.src = `js/${name}${lite}.js`;
    s.onload = s.onerror = r;
    document.head.append(s);
  });
  const picture = (src) => {
    const i = new Image();
    i.src = src;
    return i.decode().then(() => i, () => null);
  };
  const sky = load('sky').then(() => window.SKY || load('sky')).then(async () => {
    if (window.SKY) window.SKY.image = await picture('data:image/jpeg;base64,' + window.SKY.jpg);
  });
  const paints = load('materials').then(() => window.MATERIALS || load('materials')).then(async () => {
    const m = window.MATERIALS;
    if (m) await Promise.all(Object.keys(m).map(async (k) => { m[k] = await picture('data:image/webp;base64,' + m[k]); }));
  });
  const nature = load('nature').then(() => window.NATURE || load('nature')).then(async () => {
    const n = window.NATURE;
    if (!n) return;
    const glb = Uint8Array.from(atob(n.trees), (c) => c.charCodeAt(0)).buffer;
    [n.models, n.leaves, n.bark, n.hills] = await Promise.all([new GLTFLoader().parseAsync(glb, ''), ...['leaves', 'bark', 'hills'].map((k) => picture('data:image/webp;base64,' + n[k]))]);
  });
  Promise.all([sky, paints, nature, Promise.race([fonts, new Promise((r) => setTimeout(r, SHOT ? 4000 : 2000))]).catch(() => {})]).then(start);
}

async function start() {
  const small = LITE;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .74;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // Лампы внутри школы светят на 24 метра: дальше их не считаем, это заметно ускоряет улицу
  const chunk = 'lights_fragment_begin', lamps = THREE.ShaderChunk[chunk].indexOf('getPointLightInfo');
  if (lamps > 0) THREE.ShaderChunk[chunk] = THREE.ShaderChunk[chunk].slice(0, lamps) + THREE.ShaderChunk[chunk].slice(lamps).replace('RE_Direct( directLight', 'if ( directLight.visible ) RE_Direct( directLight');
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(new THREE.Color(.66, .87, 1.16), 130, 560);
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
    if (m.userData.metres) {
      // Развёртка в метрах, чтобы кирпич на соседних стенах был одного размера и совпадал
      const P = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
      for (let i = 0; i < P.count; i++) {
        const X = P.getX(i) + (x0 + x1) / 2, Y = P.getY(i) + (y0 + y1) / 2, Z = P.getZ(i) + (z0 + z1) / 2;
        if (Math.abs(n.getX(i)) > .5) uv.setXY(i, Z, Y); else if (Math.abs(n.getY(i)) > .5) uv.setXY(i, X, Z); else uv.setXY(i, X, Y);
      }
    }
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
  // Материал из фотографий: цвет, рельеф, шероховатость. size: сколько метров занимает один квадрат текстуры
  function pbr(name, size, { color = name, bump = 1, rough = 1, fallback = 0xcccccc, vary = 0 } = {}) {
    const src = window.MATERIALS || {};
    const tex = (key, srgb) => {
      if (!src[key]) return null;
      const t = new THREE.Texture(src[key]);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.setScalar(1 / size);
      t.anisotropy = small ? 4 : 8;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      return t;
    };
    const map = tex(color + 'C', true), normalMap = tex(name + 'N'), roughnessMap = tex(name + 'R');
    const m = new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, roughness: rough, color: map ? 0xffffff : fallback });
    m.normalScale.setScalar(bump);
    m.userData.metres = true;
    // Крупные пятна светлее и темнее, чтобы повтор текстуры не бросался в глаза
    if (map && vary) {
      m.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          float big = dot(texture2D(map, vMapUv * .061).rgb + texture2D(map, vMapUv * .23 + .37).rgb, vec3(.333));
          diffuseColor.rgb *= mix(1., clamp(big * ${(1 / vary).toFixed(2)}, .45, 1.7), .75);`);
      };
    }
    return m;
  }
  let seed = 40;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  /* ---------- свет и небо ---------- */
  // Солнце стоит там же, где на снимке неба, поэтому тени совпадают с облаками и бликами
  const SKY = window.SKY, elev = (SKY ? SKY.elev : 48) * Math.PI / 180;
  const sun = new THREE.DirectionalLight(0xffebd0, 4.6);
  sun.target.position.set(-10, 0, -10);
  sun.position.set(-65 / 89.8 * Math.cos(elev), Math.sin(elev), 62 / 89.8 * Math.cos(elev)).multiplyScalar(125).add(sun.target.position);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1536 : 4096);
  Object.assign(sun.shadow.camera, { left: -72, right: 72, top: 72, bottom: -72, near: 1, far: 260 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.06;
  sun.shadow.radius = small ? 1.5 : 2.2;
  scene.add(sun, sun.target);
  for (const [x, y, z, k] of [[1, 3.4, -5, 26], [11, 3.4, -5.5, 26], [23, 3.4, -15, 30], [-4, 6, -54, 70], [14, 6, -54, 70]]) {
    const l = new THREE.PointLight(0xfff0d6, k, 24, 1.7);
    l.position.set(x, y, z);
    scene.add(l);
  }

  if (SKY && SKY.image) {
    // Освещение и отражения: яркость неба хранится в формате RGBE
    const ew = SKY.envW, k = small ? 1 : 2, w = ew * k, h = w / 2, px = new Uint16Array(w * h * 4);
    const raw = Uint8Array.from(atob(SKY.env), (c) => c.charCodeAt(0));
    // Для чётких отражений в окнах берём рисунок облаков из фотографии, а яркое солнце из RGBE
    let photo = null;
    const rows = Math.round(h * .5);
    if (!small) {
      const c = document.createElement('canvas'); c.width = w; c.height = Math.round(h * .5625);
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(SKY.image, 0, 0, c.width, c.height);
      photo = g.getImageData(0, 0, w, rows).data;
    }
    const lin = Array.from({ length: 256 }, (_, v) => ((v / 255) <= .04045 ? v / 255 / 12.92 : ((v / 255 + .055) / 1.055) ** 2.4) * SKY.scale);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (Math.floor(y / k) * ew + Math.floor(x / k)) * 4, o = ((h - 1 - y) * w + x) * 4, f = 2 ** (raw[i + 3] - 128) / 255, q = (y * w + x) * 4;
      const sharp = photo && y < rows && Math.max(photo[q], photo[q + 1], photo[q + 2]) < 250;
      for (let c = 0; c < 3; c++) px[o + c] = THREE.DataUtils.toHalfFloat(sharp ? lin[photo[q + c]] : raw[i + c] * f);
      px[o + 3] = 15360;
    }
    const env = new THREE.DataTexture(px, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
    env.mapping = THREE.EquirectangularReflectionMapping;
    env.minFilter = env.magFilter = THREE.LinearFilter;
    env.needsUpdate = true;
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromEquirectangular(env).texture;
    pm.dispose(); env.dispose();

    // Само небо: фотография на куполе
    const t = new THREE.Texture(SKY.image);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1;
    t.anisotropy = 4; t.needsUpdate = true;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(700, 64, 32, 0, Math.PI * 2, 0, Math.PI * .5625),
      new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false }));
    dome.material.color.setScalar(SKY.scale * 1.7);
    dome.renderOrder = -1;
    scene.add(dome);
    SKY.jpg = SKY.env = null;
  } else {
    scene.background = new THREE.Color(0x9cc3e0);
    scene.add(new THREE.HemisphereLight(0xdcefff, 0xb9ab8c, 1.7));
  }

  /* ---------- план школы ----------
     По схеме: корпуса А и Б соединены одноэтажным переходом, сзади спортзал.
     x = 0 проходит по дорожке к главному входу, z = 0 у стеклянного фасада перехода. */
  const A = [17.25, 29.25], B = [-42, -30], ENDS = [-24, 16.5];      // корпуса
  const GYM = { x: [-13.5, 31.5], z: [-63, -45], h: 7.6 };
  const wall = pbr('brick', 1.4, { fallback: C.wall, bump: .9 }), trim = mat(C.trim), beige = mat(0xf0cfa6), bronze = mat(0x6e4c2c, { roughness: .5 });
  const redTile = mat(0xa63a2c, { roughness: .4 }), roofMat = pbr('roof', 2.7, { fallback: 0x8d969c, bump: 1.4, rough: .75 }), inner = mat(0xf7f3e8);
  const lawn = pbr('grass', 2.2, { fallback: C.grass, vary: .36 }), paving = pbr('pave', 2.6, { fallback: 0xb98577 }), stripe = pbr('pave', 2.6, { color: 'gray', fallback: 0xa9aaa2 });
  const clear = new THREE.MeshStandardMaterial({ color: 0xcfe6ee, transparent: true, opacity: .22, roughness: .1, depthWrite: false });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), W = new THREE.Vector3(), col = new THREE.Color();
  const inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  // Много одинаковых предметов разом: [x, y, z, sx, sy, sz, ry, rz, цвет]
  function many(g, m, list) {
    if (!list.length) return;
    const o = inst(g, m, list.length);
    list.forEach(([x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, rz = 0, c], i) => {
      o.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, ry, rz, 'YXZ')), W.set(sx, sy, sz)));
      if (c !== undefined) o.setColorAt(i, col.set(c));
    });
  }
  const cube = new THREE.BoxGeometry(1, 1, 1);

  /* ---------- земля и дорожки ---------- */
  const metric = (g, w, l) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * l); return g; };
  const field = new THREE.Mesh(metric(new THREE.PlaneGeometry(1500, 1500), 1500, 1500), lawn);
  field.rotation.x = -Math.PI / 2; field.position.set(0, -.05, -40); field.receiveShadow = true; scene.add(field);
  // Дорожка от точки до точки
  function road(x0, z0, x1, z1, w, y, m, shift = 0) {
    const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0);
    const g = metric(new THREE.PlaneGeometry(w, len), w, len); g.rotateX(-Math.PI / 2);
    const r = new THREE.Mesh(g, m);
    r.position.set((x0 + x1) / 2 + shift * Math.cos(a), y, (z0 + z1) / 2 - shift * Math.sin(a));
    r.rotation.y = a;
    r.receiveShadow = true; scene.add(r);
  }
  // Две серые полосы вдоль главной дорожки
  for (const s of [-1, 1]) { road(0, 47, 0, 0, .65, .045, stripe, s * 2.1); road(0, -12, 0, -25, .65, .045, stripe, s * 2.1); }
  road(0, 47, 0, 0, 7, .03, paving);
  road(0, -12, 0, -25, 7, .03, paving);
  road(-1.5, -22.5, 15.5, -45, 6.5, .04, paving);
  road(1.5, -24, -27, -33, 6.5, .035, paving);
  road(27, -24, 13, -37, 3.4, .05, paving);
  box(-16, 16, -.04, .02, 47, 60, paving);
  for (const s of [-1, 1]) box(s * 3.62 - .12, s * 3.62 + .12, 0, .14, 1, 47, mat(0xe3ded2));

  /* ---------- корпуса А и Б ---------- */
  function gable(x0, x1, z0, z1, y, h, alongX) {
    const w = alongX ? z1 - z0 : x1 - x0, len = alongX ? x1 - x0 : z1 - z0;
    const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
    g.translate(0, 0, -len / 2);
    const P = g.attributes.position, uv = g.attributes.uv, side = g.groups[1];
    for (let i = side.start; i < side.start + side.count; i++) uv.setXY(i, P.getZ(i), Math.hypot(P.getX(i), P.getY(i) - h));
    const r = new THREE.Mesh(g, [trim, roofMat]);
    if (alongX) r.rotation.y = Math.PI / 2;
    r.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    r.castShadow = r.receiveShadow = true; scene.add(r);
  }
  const H = 7.8, frames = [], panes = [];
  // Окно с объёмом: наличник, рама, переплёт, стекло в глубине и подоконник.
  // (x, y, z): точка на стене, out: куда смотрит, например [1, 0] вдоль x
  function win(x, y, z, [ox, oz], w = 1.9, h = 2) {
    // t вдоль стены, d от стены наружу
    const part = (list, t, dy, d, sw, sh, sd) => list.push([x + ox * d + oz * t, y + dy, z + oz * d + ox * t, ox ? sd : sw, sh, ox ? sw : sd]);
    for (const s of [-1, 1]) {
      part(frames, s * (w / 2 + .06), 0, .06, .13, h + .26, .2);      // наличник по бокам
      part(frames, 0, s * (h / 2 + .06), .06, w, .13, .2);            // сверху и снизу
      part(frames, s * (w / 2 - .04), 0, .04, .08, h, .1);            // рама
      part(frames, 0, s * (h / 2 - .04), .04, w, .08, .1);
    }
    part(frames, 0, 0, .045, .09, h, .11);                            // середина
    part(frames, w * .25, h * .22, .04, w * .5, .07, .1);             // форточка
    part(frames, 0, -h / 2 - .15, .15, w + .44, .06, .4);             // подоконник
    part(panes, 0, 0, .012, w, h, .03);
    panes.at(-1)[6] = (rnd() - .5) * .035;                            // стёкла чуть под разным углом, блики живые
  }
  for (const [x0, x1] of [A, B]) {
    const a = x0 === A[0], solid = a ? -6.5 : ENDS[0];
    box(x0, x1, 0, H, solid, ENDS[1], wall);
    if (a) box(x0, x1, 4.1, H, ENDS[0], solid, wall);
    box(x0 - .35, x1 + .35, H, H + .3, ENDS[0] - .35, ENDS[1] + .35, trim);
    gable(x0 - .5, x1 + .5, ENDS[0] - .5, ENDS[1] + .5, H + .3, 2.5);
    box(x0 - .08, x1 + .08, 0, .6, solid, ENDS[1] + .08, mat(0x9c5a3c));
    box(x0 - .06, x1 + .06, 4, 4.2, solid + .1, ENDS[1] + .06, mat(0xe9b48e));
    for (let i = 0; i < 12; i++) {
      const z = ENDS[1] - 2 - i * 3.3;
      for (const [x, o] of [[x0, -1], [x1, 1]]) for (const y of [2.25, 6]) {
        const inHall = (a ? x === x0 : x === x1) && z > -12.5 && z < .8;
        if (y < 4 && (inHall || (a && z < -5))) continue;
        win(x, y, z, [o, 0]);
      }
    }
    for (const x of [x0 + 3, x0 + 6, x0 + 9]) for (const y of [2.25, 6]) {
      win(x, y, ENDS[1], [0, 1]);
      if (!(a && y < 4)) win(x, y, ENDS[0], [0, -1]);
    }
  }

  /* ---------- переход между корпусами ---------- */
  const X0 = B[1], X1 = A[0];
  box(X0, X1, 4, 4.25, -12.2, .2, trim);
  for (const [z0, z1] of [[.05, .45], [-12.45, -12.05]]) box(X0, X1, 3.55, 5, z0, z1, beige);
  box(X0, X1, 4.9, 5.08, -12.5, .5, mat(0xfbe6cb));
  for (let x = X0 + 4; x < X1; x += 4) box(x - .02, x + .02, 3.6, 4.9, .44, .47, mat(0xd9b287));
  const curtain = new THREE.MeshStandardMaterial({
    roughness: .9, emissive: 0xffffff, emissiveIntensity: .12, map: drawn(256, 128, (g, w, h) => {
      for (let x = 0; x < w; x++) { const v = 222 + Math.sin(x * .35) * 14 + Math.sin(x * .9) * 8; g.fillStyle = `rgb(${v},${v},${v - 8})`; g.fillRect(x, 0, 1, h); }
    }),
  });
  const bars = [];
  function glazing(z, curtains) {
    const s = z > -6 ? 1 : -1;
    for (const [a, b] of [[X0, -1.25], [1.25, X1]]) {
      box(a, b, 0, .75, z - .12, z + .12, redTile);
      for (const y of [.8, 2.62, 3.5]) bars.push([(a + b) / 2, y, z, b - a, .1, .16]);
      const n = Math.round((b - a) / 1.55);
      for (let i = 0; i <= n; i++) bars.push([a + (b - a) * i / n, 2.15, z, .1, 2.8, .17]);
      for (let i = 0; i < n; i++) {
        const w = (b - a) / n, x = a + w * (i + .5);
        if (curtains) plane(w, 2.8, curtain, x, 2.15, z - .05, 0).material.side = THREE.DoubleSide;
        else plane(w, 2.8, clear, x, 2.15, z, 0).receiveShadow = false;
      }
    }
    for (const x of [-1.25, 1.25]) bars.push([x, 1.8, z, .14, 3.5, .2]);
    bars.push([0, 2.62, z, 2.5, .12, .2], [0, 3.5, z, 2.5, .1, .16], [0, 3.06, z, .08, .8, .14]);
    plane(2.4, .8, curtains ? curtain : clear, 0, 3.06, z - .03 * s);
  }
  glazing(0, true);
  const shine = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .03, transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const [a, b] of [[X0, -1.25], [1.25, X1]]) plane(b - a, 2.8, shine, (a + b) / 2, 2.15, .02).receiveShadow = false;
  glazing(-12, false);
  many(cube, bronze, bars);

  const banner = drawn(1536, 384, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, w, 0);
    k.addColorStop(0, '#a9dcec'); k.addColorStop(.5, '#e6f4f0'); k.addColorStop(1, '#bfe0ef');
    g.fillStyle = k; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3d8fc4'; g.beginPath(); g.arc(130, 200, 80, 0, 7); g.fill();
    g.fillStyle = '#7fb765'; g.beginPath(); g.ellipse(110, 185, 34, 46, .5, 0, 7); g.ellipse(165, 225, 24, 32, -.4, 0, 7); g.fill();
    g.fillStyle = '#26324d'; g.beginPath(); g.moveTo(40, 92); g.lineTo(140, 48); g.lineTo(240, 92); g.lineTo(140, 134); g.fill();
    g.fillStyle = '#d8433b'; g.fillRect(1352, 120, 130, 180); g.fillStyle = '#f2a03d'; g.fillRect(1330, 150, 130, 180); g.fillStyle = '#fff'; g.fillRect(1350, 175, 90, 20);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.strokeStyle = '#fff'; g.lineWidth = 18; g.fillStyle = '#2b4aa0'; g.font = '900 118px Geologica, Arial';
    for (const [t, y] of [['XUSH KELIBSIZ!', 112], ['ДОБРО ПОЖАЛОВАТЬ!', 276]]) { g.strokeText(t, w / 2, y, 1060); g.fillText(t, w / 2, y, 1060); }
  });
  box(-2.9, 2.9, 3.56, 5.02, .44, .5, trim);
  plane(5.8, 1.46, new THREE.MeshStandardMaterial({ map: banner, roughness: .6 }), 0, 4.29, .52);

  /* ---------- двери главного входа ---------- */
  const doors = [];
  for (const [z, back] of [[.05, false], [-12.05, true]]) for (const s of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(s * 1.18, 0, z);
    const a = s < 0 ? 0 : -1.16, b = s < 0 ? 1.16 : 0;
    box(a, b, .05, .85, -.04, .04, bronze, p);
    box(a, b, 2.42, 2.56, -.04, .04, bronze, p);
    for (const x of [a, b - .12]) box(x, x + .12, .05, 2.56, -.04, .04, bronze, p);
    box(a + .12, b - .12, .85, 2.42, -.02, .02, clear, p).castShadow = false;
    scene.add(p);
    if (back) p.rotation.y = -s * 1.7; else doors.push({ p, s });
  }

  /* ---------- аллея внутри перехода ---------- */
  const floorTex = drawn(256, 256, (g) => {
    g.fillStyle = '#efe2d2'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#dcb7a2'; g.fillRect(0, 0, 128, 128); g.fillRect(128, 128, 128, 128);
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(20, 5);
  plane(X1 - X0, 12, new THREE.MeshStandardMaterial({ map: floorTex, roughness: .4 }), (X0 + X1) / 2, .06, -6, 0, -Math.PI / 2);
  const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2dc).multiplyScalar(5) });
  for (let x = -26; x < 17; x += 4) box(x - .9, x + .9, 3.93, 3.99, -5.4, -5, lamp);
  // Стена с тремя дверями
  box(3, X1, 0, 4, -10.8, -10.6, inner);
  box(3, 3.2, 0, 4, -11.9, -10.6, inner);
  box(3, X1, 0, 1.2, -10.6, -10.55, mat(0xbfdedc));
  box(X1 - .16, X1 - .01, 2.95, 4, -10.6, -.1, inner); box(X1 - .16, X1 - .01, 0, 2.95, -10.6, -9.85, inner); box(X1 - .16, X1 - .01, 0, 2.95, -6.85, -.1, inner);
  box(X0 + .01, X0 + .16, 0, 4, -11.9, -.1, inner);
  box(3, X1, 1.2, 1.28, -10.6, -10.52, trim);
  const label = (text, bg) => new THREE.MeshBasicMaterial({
    toneMapped: false, map: drawn(512, 256, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 118px Geologica, Arial'; g.fillText(text, w / 2, h / 2 + 8);
    }),
  });
  [[5.6, '1-А', '#1b8585', 0x1b8585], [9.6, 'English', '#1f4e9e', C.cobalt], [13.6, 'a² + b²', '#b9650f', C.apricot]].forEach(([x, t, css, c]) => {
    box(x - .9, x + .9, 0, 2.7, -10.6, -10.45, trim);
    box(x - .75, x + .75, .05, 2.55, -10.5, -10.4, mat(c));
    box(x + .45, x + .6, 1.05, 1.25, -10.4, -10.33, trim);
    box(x - .8, x + .8, 2.85, 3.65, -10.6, -10.5, trim);
    plane(1.5, .7, label(t, css), x, 3.25, -10.48);
  });

  /* ---------- класс на первом этаже корпуса А ---------- */
  const cx = (A[0] + A[1]) / 2;
  for (const [x0, x1, m0, m1] of [[A[0], A[0] + .3, wall, 1], [A[1] - .3, A[1], wall, 0]]) {
    if (m1) { box(x0, x1, 0, 4.1, -24, -9.8, m0); box(x0, x1, 2.9, 4.1, -9.8, -6.9, m0); box(x0, x1, 0, 4.1, -6.9, -6.5, m0); }
    else box(x0, x1, 0, 4.1, -24, -6.5, m0);
  }
  box(A[0], 25.4, 0, 4.1, -24, -23.8, wall); box(28.4, A[1], 0, 4.1, -24, -23.8, wall); box(25.4, 28.4, 3.2, 4.1, -24, -23.8, wall);
  for (const x of [25.4, 28.3]) box(x, x + .1, 0, 3.2, -24.05, -23.7, trim);
  // Внутренняя отделка
  box(17.55, 17.62, 0, 4, -23.8, -9.8, inner); box(28.88, 28.95, 0, 4, -23.8, -6.5, inner);
  box(17.55, 17.62, 2.9, 4, -9.8, -6.9, inner); box(17.55, 28.95, 0, 4, -6.6, -6.45, inner);
  box(17.55, 25.4, 0, 4, -23.8, -23.72, inner); box(28.4, 28.95, 0, 4, -23.8, -23.72, inner); box(25.4, 28.4, 3.2, 4, -23.8, -23.72, inner);
  for (const z of [-9.85, -6.95]) box(17.2, 17.68, 0, 2.95, z, z + .1, trim);
  box(17.55, 28.95, 4, 4.12, -23.8, -6.5, trim);
  box(17.25, 28.95, 0, .07, -23.8, -6.5, mat(0xd3a876, { roughness: .5 }));
  const day = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xcfe4f5).multiplyScalar(2.2) });
  for (const z of [-13, -16.5, -20]) for (const s of [-1, 1]) {
    const x = cx + s * 5.63;
    box(x - .05, x + .05, 1.1, 3.4, z - 1.2, z + 1.2, trim);
    for (const d of [-.56, .56]) box(x - .08, x + .08, 1.22, 3.28, z + d - .5, z + d + .5, day);
    win(s < 0 ? A[0] : A[1], 2.25, z, [s, 0], 2.4, 2.3);
  }
  for (const z of [-12, -15.5, -19]) box(cx - 3, cx + 3, 3.93, 3.99, z - .15, z + .15, lamp);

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
  const bz = -23.7;
  box(cx - 5.5, cx + 1.8, .95, 3.65, bz, bz + .1, mat(C.wood));
  plane(7, 2.45, new THREE.MeshStandardMaterial({ map: chalk, roughness: 1 }), cx - 1.85, 2.3, bz + .12);
  box(cx - 5.5, cx + 1.8, .88, .96, bz + .08, bz + .33, mat(C.wood));

  const seats = [];
  for (const x of [-4.1, -1.5, 1.5, 4.1]) for (const z of [-13.4, -16, -18.6]) if (!(x > 2 && z < -18)) seats.push([cx + x, z]);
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

  /* ---------- спортзал ---------- */
  {
    const [x0, x1] = GYM.x, [z0, z1] = GYM.z, h = GYM.h;
    // Широкие двери: спереди у дорожки и сбоку
    for (const [d, m] of [[0, wall], [.3, inner]]) {
      const f = z1 - d, w = x0 + d, t = d ? .06 : .3;
      box(x0, 13.6, 0, h, f - t, f, m); box(17.4, x1, 0, h, f - t, f, m); box(13.6, 17.4, 3.6, h, f - t, f, m);
      box(w, w + t, 0, h, z0, -50.8, m); box(w, w + t, 0, h, -46.4, z1, m); box(w, w + t, 3.6, h, -50.8, -46.4, m);
      box(x0, x1, 0, h, z0 + d, z0 + d + t, m); box(x1 - d - t, x1 - d, 0, h, z0, z1, m);
    }
    box(x0 - .35, x1 + .35, h, h + .3, z0 - .35, z1 + .35, trim);
    gable(x0 - .5, x1 + .5, z0 - .5, z1 + .5, h + .3, 2.6, true);
    for (const x of [13.5, 17.4]) box(x, x + .1, 0, 3.6, z1 - .45, z1 + .08, trim);
    box(13.5, 17.5, 3.6, 3.75, z1 - .45, z1 + .08, trim);
    for (const z of [-50.9, -46.4]) box(x0 - .08, x0 + .45, 0, 3.6, z, z + .1, trim);
    box(12.9, 18.1, 3.95, 4.15, z1, z1 + 1.6, mat(C.cobalt));
    for (let x = x0 + 3; x < x1; x += 3.9) for (const z of [z0, z1]) {
      win(x, 5.7, z, [0, z === z0 ? -1 : 1], 2.6, 1.7);
      box(x - 1.2, x + 1.2, 4.95, 6.45, z === z0 ? z0 + .34 : z1 - .42, z === z0 ? z0 + .42 : z1 - .34, day);
    }
    const planks = drawn(512, 512, (g, w) => { for (let i = 0; i < 16; i++) { g.fillStyle = ['#d9a663', '#d29d59', '#deae6e'][i % 3]; g.fillRect(0, i * 32, w, 31); } });
    planks.wrapS = planks.wrapT = THREE.RepeatWrapping; planks.repeat.set(9, 4);
    plane(x1 - x0 - .6, z1 - z0 - .6, new THREE.MeshStandardMaterial({ map: planks, roughness: .35 }), (x0 + x1) / 2, .05, (z0 + z1) / 2, 0, -Math.PI / 2);
    for (let x = x0 + 5; x < x1; x += 7) for (const z of [-58, -50]) box(x - 1.4, x + 1.4, h - .12, h - .05, z - .2, z + .2, lamp);
    // Баскетбольная половина поля, кольцо у торцевой стены
    const court = drawn(768, 768, (g, w) => {
      g.fillStyle = '#d9743f'; g.fillRect(0, 0, w, w);
      g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(26, 26, w - 52, w - 52);
      g.fillStyle = '#1f4e9e'; g.fillRect(w / 2 - 110, 26, 220, 270); g.strokeRect(w / 2 - 110, 26, 220, 270);
      g.beginPath(); g.arc(w / 2, 296, 110, 0, Math.PI); g.stroke();
      g.beginPath(); g.arc(w / 2, 100, 310, .1, Math.PI - .1); g.stroke();
    });
    const cg = new THREE.PlaneGeometry(15, 15); cg.rotateX(-Math.PI / 2); cg.rotateY(Math.PI / 2);
    const cm = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ map: court, roughness: .5 }));
    cm.position.set(x0 + 8.4, .08, -54); cm.receiveShadow = true; scene.add(cm);
    box(x0 + .36, x0 + 1.5, 3.5, 3.65, -54.08, -53.92, mat(0x44545e));
    box(x0 + 1.5, x0 + 1.6, 2.9, 4.1, -55, -53, trim);
    box(x0 + 1.58, x0 + 1.63, 3.05, 3.5, -54.3, -53.7, mat(C.red));
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(.3, .035, 8, 24), mat(0xe2521d));
    hoop.position.set(x0 + 1.95, 3.1, -54); hoop.rotation.x = Math.PI / 2; scene.add(hoop);
    const bb = new THREE.Mesh(new THREE.IcosahedronGeometry(.25, 2), mat(0xd9662b));
    bb.position.set(-3.4, .33, -51.6); bb.castShadow = true; scene.add(bb);
    // Татами для таэквондо
    const mats8 = [];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) mats8.push([5.2 + i, .12, -61.6 + j, .98, .1, .98, 0, 0, i % 7 === 0 || j % 7 === 0 ? 0xc8443a : 0x2d62b4]);
    many(cube, mat(0xffffff), mats8);
  }
  // Стекло: тёмная комната со шторами внутри и отражение неба снаружи
  const room = drawn(256, 256, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, 0, h);
    k.addColorStop(0, '#39434b'); k.addColorStop(1, '#1b2126');
    g.fillStyle = k; g.fillRect(0, 0, w, h);
    for (const [x, d] of [[0, 1], [w, -1]]) for (let i = 0; i < 52; i++) { const v = 120 + Math.sin(i * .55) * 26; g.fillStyle = `rgb(${v},${v},${v - 8})`; g.fillRect(x + d * i - (d < 0 ? 1 : 0), 0, 1.5, h); }
  });
  const glass = new THREE.MeshPhysicalMaterial({ map: room, roughness: .03, ior: 2.33, envMapIntensity: 1.5 });
  many(cube, trim, frames);
  many(cube, glass, panes);

  /* ---------- футбольное поле (место условное) ---------- */
  const pitch = drawn(1024, 768, (g, w, h) => {
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#5f9a49' : '#6da955'; g.fillRect(i * w / 12, 0, w / 12 + 1, h); }
    g.strokeStyle = '#fff'; g.lineWidth = 7;
    g.strokeRect(30, 30, w - 60, h - 60);
    g.beginPath(); g.moveTo(w / 2, 30); g.lineTo(w / 2, h - 30); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, 95, 0, 7); g.stroke();
    g.strokeRect(30, h / 2 - 170, 140, 340); g.strokeRect(w - 170, h / 2 - 170, 140, 340);
  });
  const px = -46, pz = -50, turf = lawn.normalMap && lawn.normalMap.clone();
  if (turf) turf.repeat.set(38 / 2.2, 27 / 2.2);
  plane(38, 27, new THREE.MeshStandardMaterial({ map: pitch, roughness: 1, normalMap: turf }), px, .04, pz, 0, -Math.PI / 2);
  for (const d of [-1, 1]) {
    const x = px + d * 18;
    for (const z of [pz - 2.6, pz + 2.6]) box(x - .1, x + .1, 0, 2.5, z - .1, z + .1, trim);
    box(x - .1, x + .1, 2.4, 2.6, pz - 2.7, pz + 2.7, trim);
    box(Math.min(x, x + d * 1.5), Math.max(x, x + d * 1.5), 0, 2.4, pz - 2.6, pz + 2.6,
      new THREE.MeshBasicMaterial({ toneMapped: false, color: 0xffffff, wireframe: true, transparent: true, opacity: .25 })).castShadow = false;
  }
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.32, 2), mat(0xffffff));
  ball.position.set(-36, .36, -45); ball.castShadow = true; scene.add(ball);

  /* ---------- зелень, горшки, скамейки, стенд ---------- */
  const G = { poplar: [], thuja: [], spruce: [], tree: [], bloom: [], oleander: [], oleanderFlowers: [], box: [], pot: [], vase: [], leaf: [], slat: [], iron: [] };
  // Каждое дерево повёрнуто и чуть другого размера и оттенка, чтобы ряд не выглядел копиями
  const GLOW = { poplar: 1.45, thuja: 1.25, spruce: 1.6, tree: 1.6, bloom: 2.3, oleander: 1.5, box: 1.5 };
  const plant = (kind, x, z, k, tall = 1, y = 0) => { const w = k * (.92 + rnd() * .16), g = (.9 + rnd() * .2) * GLOW[kind]; G[kind].push([x, y, z, w, k * tall, w, rnd() * 6.28, 0, new THREE.Color(g * (.96 + rnd() * .08), g, g * .96)]); };
  const poplar = (x, z) => plant('poplar', x, z, .88 + rnd() * .28, 1.02);
  const thuja = (x, z, h) => plant('thuja', x, z, h / 4);
  const pine = (x, z, k = 1) => plant('spruce', x, z, k);
  const tree = (x, z, c) => plant(c ? 'bloom' : 'tree', x, z, .92 + rnd() * .16);
  const oleander = (x, z, k = 1) => { plant('oleander', x, z, k); const o = G.oleander.at(-1).slice(); o[8] = new THREE.Color(1.7, .62, .85); G.oleanderFlowers.push(o); };
  // Пальма в терракотовом горшке
  const potted = (x, z, y = 0) => {
    G.pot.push([x, y + .3, z]);
    for (let i = 0; i < 20; i++) { const a = i * 2.4 + rnd() * .4, t = .04 + i * .034, k = .8 + rnd() * .4; G.leaf.push([x, y + .56, z, k, k, 1, a, -t, [0xffffff, 0xe2ecd0, 0xcfdcb8][i % 3]]); }
  };
  const bench = (x, z, s) => {   // s: куда смотрит, 1 вправо, -1 влево
    for (let i = 0; i < 4; i++) G.slat.push([x + s * (i * .14 - .2), .48, z, .11, .05, 1.9]);
    for (let i = 0; i < 4; i++) G.slat.push([x - s * (.3 + i * .05), .62 + i * .14, z, .05, .11, 1.9]);
    for (const d of [-.75, .75]) { G.iron.push([x, .23, z + d, .5, .46, .07], [x - s * .36, .75, z + d, .07, .75, .07]); }
  };
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) thuja(s * 5.6, 8 + i * 4.6, 3.4 + rnd() * 1.4);
    for (const z of [3, 10.3, 19.5, 28.6]) oleander(s * (z < 5 ? 4.9 : 4.7), z, z < 5 ? 1.25 : .8);
    for (const z of [14, 23, 32, 40]) bench(s * 2.95, z, -s);
    for (const z of [12.4, 15.6, 21.4, 24.6, 30.4, 33.6, 38.4, 41.6]) potted(s * 3, z);
    pine(s * 11, 30, 1.1); pine(s * 14, 40, 1.2); tree(s * 12, 21); tree(s * 17, 33, 0xf6c9c4); tree(s * 21, 42);
    G.vase.push([s * 1.95, .45, .95]); plant('box', s * 1.95, .95, 1, 1, .88);
    tree(s * 7, -17, s < 0 ? 0xf6c9c4 : 0x76a552);
  }
  pine(-10, 7, .9); pine(-22, 9, 1); tree(-16, 11, 0xf6c9c4); tree(-25, 3); tree(12, 9, 0xf6c9c4); thuja(8, 4, 4.4); thuja(-8.5, 3.5, 4.6); thuja(-13, 3.5, 4);
  for (const [x, z, c] of [[-13, -19], [-20, -18, 0xf6c9c4], [-25, -24], [2, -36, 0xf6c9c4], [-6, -40], [5, -41], [34, -37, 0xf6c9c4], [34, -29], [24, -42], [-20, -42]]) tree(x, z, c);
  for (let i = 0; i < 13; i++) { poplar(-71 - rnd() * 3, 30 - i * 8.4); poplar(39 + rnd() * 3, 40 - i * 8.8); }
  for (let i = 0; i < 14; i++) poplar(-62 + i * 7.2, -78 - rnd() * 3);
  // Зелень внутри перехода
  for (const x of [-26, -21, -16, -11, -6, -3]) { potted(x, -1.2, .06); potted(x, -10.8, .06); }
  for (const x of [5.6, 9.6, 13.6]) potted(x, -1.2, .06);
  for (const x of [3.6, 7.6, 11.6, 15.6]) potted(x, -10, .06);

  // Деревья из GLB: один набор веток и листвы на породу, повторы через InstancedMesh
  const forest = () => {
    if (!window.NATURE || !window.NATURE.models) return;
    const { models, leaves, bark } = window.NATURE;
    const tex = (img, repeat) => { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
    const barkMat = new THREE.MeshStandardMaterial({ map: tex(bark, true), roughness: .95 });
    const leafMat = new THREE.MeshStandardMaterial({ map: tex(leaves), vertexColors: true, roughness: .72, side: THREE.DoubleSide, alphaTest: .42, envMapIntensity: .9 });
    leafMat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader
        // вдали листья не редеют
        .replace('#include <alphatest_fragment>', `vec2 lt = vMapUv * vec2(textureSize(map, 0)); float lod = max(0., .5 * log2(max(dot(dFdx(lt), dFdx(lt)), dot(dFdy(lt), dFdy(lt)))));
          diffuseColor.a *= 1. + lod * .32;
          #include <alphatest_fragment>`)
        // нормаль смотрит наружу кроны с обеих сторон листа
        .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
        // солнце немного просвечивает сквозь листву
        .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * vec3(.20, .22, .10);
          #include <opaque_fragment>`);
    };
    models.scene.traverse((o) => {
      if (!o.isMesh) return;
      const kind = o.parent && G[o.parent.name] ? o.parent.name : o.name, list = G[kind], g = o.geometry, P = g.attributes.position, k = o.getWorldScale(new THREE.Vector3()).x;
      if (!list || !list.length) return;
      const a = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i++) { a[i * 3] = P.getX(i) * k; a[i * 3 + 1] = P.getY(i) * k; a[i * 3 + 2] = P.getZ(i) * k; }
      g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.boundingSphere = g.boundingBox = null;
      const leafy = o.material.name === 'leaves';
      many(g, leafy ? leafMat : barkMat, leafy ? list : list.map((v) => v.slice(0, 8)));
    });
  };
  many(new THREE.CylinderGeometry(.36, .25, .6, 24), mat(0xc4623a), G.pot);
  many(new THREE.CylinderGeometry(.48, .22, .9, 24), mat(0x3d8a6c), G.vase);
  const blade = new THREE.BufferGeometry(), bp = [], bi = [];
  for (let i = 0; i <= 7; i++) {
    const t = i / 7, x = .62 * t ** 1.9, y = 1.05 * t - .42 * t ** 3, w = .052 * Math.sin(Math.PI * Math.min(1, t * .82 + .18)) ** .7;
    bp.push(x, y + w * .5, -w, x, y, 0, x, y + w * .5, w);
    if (i) for (const j of [0, 1]) { const k = i * 3 + j; bi.push(k - 3, k, k - 2, k - 2, k, k + 1); }
  }
  blade.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); blade.setIndex(bi); blade.computeVertexNormals();
  many(blade, new THREE.MeshStandardMaterial({ color: 0x5f8a45, roughness: .55, side: THREE.DoubleSide }), G.leaf);
  many(cube, mat(0xb07a45), G.slat);
  many(cube, mat(0x2c2f33), G.iron);

  // Стенд с объявлениями под синим навесом, слева от входа
  {
    const g = new THREE.Group(), teal = mat(0x6f958c);
    const sheet = new THREE.MeshStandardMaterial({ roughness: .5, map: drawn(512, 384, (c, w, h) => {
      c.fillStyle = '#54786d'; c.fillRect(0, 0, w, h); c.fillStyle = '#d5e3dc'; c.fillRect(0, 0, w, 84);
      c.fillStyle = '#2c6b57'; c.textAlign = 'center'; c.font = '700 40px Geologica, Arial'; c.fillText('EʼLONLAR', w / 2, 56);
      c.fillStyle = '#f5f7f4'; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) c.fillRect(36 + i * 116, 112 + j * 134, 92, 112);
    }) });
    for (let i = 0; i < 3; i++) {
      const z = 3.4 + i * 2.1;
      box(-.12, 0, .8, 2.5, z - .95, z + .95, trim, g);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.5), sheet);
      p.position.set(.02, 1.65, z); p.rotation.y = Math.PI / 2; g.add(p);
    }
    for (let i = 0; i < 4; i++) box(-.2, .06, 0, 2.7, 2.35 + i * 2.1 - .1, 2.35 + i * 2.1 + .1, teal, g);
    const roof = box(-.5, 1, 2.75, 2.82, 2, 9, mat(0x1f5fb0, { roughness: .25 }), g);
    roof.rotation.z = .22;
    g.position.x = -4.15; scene.add(g);
  }

  /* ---------- дома и горы ---------- */
  const homes = [];
  for (let i = 0; i < 100; i++) {
    const a = rnd() * 6.283, r = 100 + rnd() * 110;
    const x = -12 + Math.cos(a) * r, z = -20 + Math.sin(a) * r;
    if (x > -40 && x < 26 && z > 0) continue;
    homes.push([x, z, 7 + rnd() * 8, 3 + rnd() * 5, 7 + rnd() * 7]);
  }
  // Сады между домами
  for (const [x, z, w, , d] of homes) {
    if (G.poplar.length > (small ? 50 : 110)) break;
    const a = rnd() * 6.28, X = x + Math.cos(a) * (w + 4), Z = z + Math.sin(a) * (d + 4);
    if (Math.hypot(X + 10, Z + 20) < 92 || homes.some(([hx, hz, hw, , hd]) => Math.abs(X - hx) < hw / 2 + 2 && Math.abs(Z - hz) < hd / 2 + 2)) continue;
    poplar(X, Z); tree(X + 5, Z + 3, rnd() > .7);
  }
  forest();
  const home = inst(new THREE.BoxGeometry(1, 1, 1), mat(0xffffff), homes.length);
  const roof = inst(new THREE.BoxGeometry(1.08, .5, 1.08), mat(0xb9826a), homes.length);
  homes.forEach(([x, z, w, h, d], i) => {
    home.setMatrixAt(i, M.makeScale(w, h, d).setPosition(x, h / 2, z));
    home.setColorAt(i, col.set([0xefe6d4, 0xe6dccb, 0xdfe7e6][i % 3]));
    roof.setMatrixAt(i, M.makeScale(w, 1, d).setPosition(x, h + .2, z));
  });

  // Алайский хребет на горизонте: панорама по настоящему рельефу, дымка уже в картинке
  if (window.NATURE && window.NATURE.hills) {
    const t = new THREE.Texture(window.NATURE.hills); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
    const arc = 2.9, r = 600;
    const hills = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 112, 96, 1, true, Math.PI - arc / 2, arc), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, transparent: true, fog: false, depthWrite: false, toneMapped: true, color: new THREE.Color().setScalar(1.7) }));
    t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1;
    hills.position.set(-10, 50, 0); scene.add(hills);
  }

  /* ---------- маршрут: [доля прокрутки, камера, взгляд] ---------- */
  const keys = [
    [0, [-13, 21, 74], [-5, 16.5, 0]],
    [.11, [-5, 12, 53], [-1, 5, 6]],
    [.2, [0, 2.6, 30], [0, 2.6, 0]],
    [.3, [0, 2.2, 6], [0, 2.3, -12]],
    [.37, [.2, 2.2, -2.6], [5, 2.2, -10]],
    [.46, [4.2, 2.2, -4.6], [11, 2.1, -10.6]],
    [.53, [14, 2.2, -8.35], [22, 2.2, -8.6]],
    [.565, [18.4, 2.25, -8.35], [24.5, 2.2, -12]],
    [.6, [21, 2.3, -9.4], [22.6, 2.2, -20]],
    [.66, [22.7, 2.3, -12.2], [22, 2.2, -24]],
    [.72, [26.9, 2.1, -21.8], [25, 2.2, -36]],
    [.77, [23, 3.4, -32], [14.5, 2.6, -48]],
    [.82, [15.4, 2.3, -44.5], [8, 2, -58]],
    [.87, [7, 2.8, -51.5], [-12, 2.2, -54]],
    [.92, [-11.5, 2.5, -48.7], [-40, 3, -54]],
    [1, [-26, 28, -62], [-22, 38, -190]],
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

  function light() {
    // В помещении небо освещает слабее, чем на улице
    const { x, y, z } = camera.position, room = (x0, x1, z0, z1, h) => (y > h ? 0 : Math.min(x - x0, x1 - x, z - z0, z1 - z));
    const deep = Math.max(room(X0, A[0], -12, 0, 4), room(A[0] - 2, A[1], -24, -6.5, 4), room(...GYM.x, ...GYM.z, GYM.h));
    scene.environmentIntensity = .85 - .3 * smooth(-.5, 3, deep);
  }

  function place(p) {
    const u = Math.min(1, Math.max(0, toU(p)));
    posC.getPoint(u, camera.position);
    lookC.getPoint(u, look);
    camera.lookAt(look);
    const open = smooth(.2, .31, p) * 1.75;
    doors.forEach(({ p: d, s }) => { d.rotation.y = s * open; });

    light();
  }

  // Мягкое затенение в углах и под предметами (ambient occlusion). На телефоне выключено.
  let composer = null, ao = null;
  if (!small) {
    composer = new EffectComposer(renderer);
    ao = new N8AOPass(scene, camera, 2, 2);
    ao.beautyRenderTarget.samples = 4;
    Object.assign(ao.configuration, { gammaCorrection: false, aoRadius: 2.2, distanceFalloff: 1, intensity: 2.6, halfRes: true, aoSamples: 10, denoiseSamples: 6 });
    composer.addPass(ao);
    composer.addPass(new OutputPass());
  }
  const render = () => (composer ? composer.render() : renderer.render(scene, camera));

  let quality = Math.min(devicePixelRatio, 1.5);
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    tall = w / h < .9;
    camera.fov = tall ? 68 : 48;
    camera.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(quality); composer.setSize(w, h); }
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
  place(calm ? 0 : cur);
  // Видеокарта готовит материалы в фоне, чтобы страница не замирала на заставке
  if (!SHOT) {
    if (ao) renderer.setRenderTarget(ao.beautyRenderTarget);
    const compiled = renderer.compileAsync(scene, camera).catch(() => {});
    renderer.setRenderTarget(null);
    await Promise.race([compiled, new Promise((r) => setTimeout(r, 8000))]);
    resize();
    cur = progress();
    place(calm ? 0 : cur);
  }
  render();
  renderer.shadowMap.autoUpdate = false;
  canvas.style.opacity = 1;
  ready();

  // Только для сборки кадров (npm run shots): ?cam=x,y,z,x,y,z
  if (SHOT) {
    const v = new URLSearchParams(location.search).get('cam').split(',').map(Number);
    camera.fov = 52; camera.updateProjectionMatrix();
    doors.forEach(({ p: d, s }) => { d.rotation.y = s * 1.7; });
    camera.position.set(v[0], v[1], v[2]); camera.lookAt(v[3], v[4], v[5]);
    light();
    renderer.shadowMap.needsUpdate = true;
    render();
    if (scene.environment && document.fonts.check('700 40px Caveat') && document.fonts.check('900 40px Geologica')) console.log('SHOT-OK');
    fetch('/free' + location.search);
    return;
  }

  if (calm) {
    addEventListener('resize', () => { resize(); place(0); render(); });
    return;
  }

  // Если устройство не успевает, постепенно снижаем чёткость картинки
  const least = small ? .8 : 1;
  let last = 0, slow = 0, drawn3d = -1, moving = false;
  function tick(time) {
    if (!visible || document.hidden) { running = false; return; }
    const dt = Math.min(400, time - last || 16); last = time;
    if (moving) slow = dt > 36 && dt < 200 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 25 && quality > least) { quality = Math.max(least, quality * .75); slow = 0; resize(); drawn3d = -1; }
    else if (slow > 25 && composer) { composer = null; slow = 0; drawn3d = -1; }
    const goal = progress();
    cur += (goal - cur) * (1 - Math.exp(-dt / 130));
    if (Math.abs(goal - cur) < .00004) cur = goal;
    showText(goal);
    // Пока камера стоит, картинка не меняется: не перерисовываем её и бережём батарею
    moving = cur !== drawn3d;
    if (moving) { place(cur); render(); drawn3d = cur; }
    requestAnimationFrame(tick);
  }
  const wake = () => { if (!running && visible && !document.hidden) { running = true; requestAnimationFrame(tick); } };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(stage);
  // После возврата на страницу рисуем кадр заново: телефон мог выгрузить графику из памяти
  document.addEventListener('visibilitychange', () => { drawn3d = -1; wake(); });
  canvas.addEventListener('webglcontextrestored', () => { renderer.shadowMap.needsUpdate = true; drawn3d = -1; wake(); });
  addEventListener('resize', () => { resize(); drawn3d = -1; });
  showText(cur);
  wake();

}
