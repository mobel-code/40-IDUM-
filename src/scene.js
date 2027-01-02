// Пролёт над школой №40: вся сцена строится кодом, камера привязана к прокрутке.
// Расположение корпусов по схеме школы, размеры приблизительные, в метрах. Фасад смотрит в сторону +z.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as THREE from 'three';
import { grove, weld } from './fast.js';
import { gym } from './gym.js';
import { football, village } from './field.js';
import { corridor } from './corridor.js';
import { classroom } from './classroom.js';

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
if (LITE) document.documentElement.classList.add('lite');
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
    [n.models, n.leaves, n.bark, n.hills] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb, ''), ...['leaves', 'bark', 'hills'].map((k) => picture('data:image/webp;base64,' + n[k]))]);
  });
  // Мебель и картинки класса нужны только внутри: начинаем загрузку после всего, что видно с улицы
  const room = Promise.all([sky, paints, nature]).then(() => load('room')).then(() => window.ROOM || load('room')).then(async () => {
    const r = window.ROOM;
    if (!r) return;
    const glb = Uint8Array.from(atob(r.glb), (c) => c.charCodeAt(0)).buffer;
    r.glb = null;
    await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb, '').then((m) => { r.models = m; }, () => {}), ...Object.keys(r.img).map(async (k) => { r.img[k] = await picture('data:image/webp;base64,' + r.img[k]); })]);
  });
  Promise.all([sky, paints, nature, Promise.race([fonts, new Promise((r) => setTimeout(r, SHOT ? 4000 : 2000))]).catch(() => {})]).then(() => start(room));
}

async function start(furniture) {
  const small = LITE;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .74;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // Лампы внутри школы светят на 24 метра: дальше их не считаем, это заметно ускоряет улицу
  const chunk = 'lights_fragment_begin', lamps = THREE.ShaderChunk[chunk].indexOf('getPointLightInfo');
  if (lamps > 0) THREE.ShaderChunk[chunk] = THREE.ShaderChunk[chunk].slice(0, lamps) + THREE.ShaderChunk[chunk].slice(lamps).replace('RE_Direct( directLight', 'if ( directLight.visible ) RE_Direct( directLight');
  // Солнце, которое сейчас не светит, видеокарта пропускает
  const P = 'lights_pars_begin', F = THREE.ShaderChunk;
  F[P] = F[P].replace(/(light\.color = directionalLight\.color;[\s\S]*?light\.visible = )true;/, '$1directionalLight.color.r > 0.;');
  const dir = F[chunk].indexOf('getDirectionalLightInfo');
  if (dir > 0) F[chunk] = F[chunk].slice(0, dir) + F[chunk].slice(dir).replace('RE_Direct( directLight', 'if ( directLight.visible ) RE_Direct( directLight');
  // Дымка ложится до перевода в цвета экрана, как и весь остальной свет, иначе горизонт светится
  for (const k of ['basic', 'standard', 'physical']) {
    const l = THREE.ShaderLib[k];
    if (l && l.fragmentShader.includes('#include <tonemapping_fragment>')) l.fragmentShader = l.fragmentShader.replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', '#include <fog_fragment>\n\t#include <tonemapping_fragment>');
  }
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
    const src = { ...window.MATERIALS, ...(window.ROOM || {}).img };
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
  // Три положения одного солнца: улица, коридор и класс. Тени каждого считаются один раз при загрузке, в полёте яркость
  // плавно переходит от одного к другому. Внутри солнце ниже и повёрнуто так, чтобы свет из окон ложился через пол
  const rad = Math.PI / 180, side = Math.atan2(62, -65), day = { e: elev, a: side, c: 0xffebd0, k: 4.6, size: small ? 1536 : 4096, at: [-10, 0, -10], r: 72 };
  const suns = [day, { e: 25 * rad, a: 118 * rad, c: 0xffd6a0, k: 11, size: small ? 1024 : 3072, at: [-2, 0, -14], r: 50 }, { e: 32 * rad, a: side + .52, c: 0xffd6a0, k: 8, size: small ? 1024 : 3072, at: [14, 0, -22], r: 50 }].map(({ e, a, c, k, size, at, r }) => {
    const l = new THREE.DirectionalLight(c, 0);
    l.userData.full = k;
    l.target.position.set(...at);
    l.position.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).multiplyScalar(125).add(l.target.position);
    l.castShadow = true;
    l.shadow.autoUpdate = false;
    l.shadow.mapSize.setScalar(size);
    Object.assign(l.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 260 });
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.06;
    l.shadow.radius = (small ? 1.5 : 2.2) * (size / r) / (day.size / day.r);
    scene.add(l, l.target);
    return l;
  });
  const sun = suns[0];
  function setSun(hall, lesson) {
    const k = Math.max(hall, lesson), t = lesson / Math.max(1e-6, hall + lesson);
    [1 - k, k * (1 - t), k * t].forEach((v, i) => { suns[i].intensity = v < .004 ? 0 : v * suns[i].userData.full; });
  }
  setSun(0, 0);
  for (const [x, y, z, k] of [[1, 2.8, -6, 34], [11, 2.8, -7, 36], [23.2, 2.8, -11.4, 30], [23.2, 2.8, -18.4, 30], [-4, 5, -54, 70], [14, 5, -54, 70]]) {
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
  const redTile = mat(0xa63a2c, { roughness: .4 }), roofMat = pbr('roof', 2.7, { fallback: 0x8d969c, bump: 1.4, rough: .75 });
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
  function win(x, y, z, [ox, oz], w = 1.9, h = 2, open = false) {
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
    if (open) return;                                                 // в классе своё прозрачное стекло
    const tilt = (rnd() - .5) * .035;
    part(panes, 0, 0, .012, w, h, .03);
    panes.at(-1)[6] = tilt;                            // стёкла чуть под разным углом, блики живые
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

  /* ---------- коридор внутри перехода ---------- */
  let hall = null, sport = null, roomDetails = null;   // строятся после первого кадра, см. inside()

  /* ---------- класс на первом этаже корпуса А ---------- */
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
  for (let i = 0; i < 28; i++) rnd();   // столько чисел раньше брали окна класса и спортзала: деревья остаются на местах

  /* ---------- спортзал ---------- */
  {
    const [x0, x1] = GYM.x, [z0, z1] = GYM.z, h = GYM.h;
    box(x0 - .35, x1 + .35, h, h + .3, z0 - .35, z1 + .35, trim);
    gable(x0 - .5, x1 + .5, z0 - .5, z1 + .5, h + .3, 2.6, true);
    for (const x of [13.5, 17.4]) box(x, x + .1, 0, 3.6, z1 - .45, z1 + .08, trim);
    box(13.5, 17.5, 3.6, 3.75, z1 - .45, z1 + .08, trim);
    for (const z of [-50.9, -46.4]) box(x0 - .08, x0 + .45, 0, 3.6, z, z + .1, trim);
    box(12.9, 18.1, 3.95, 4.15, z1, z1 + 1.6, mat(C.cobalt));
  }
  // Стекло: тёмная комната со шторами внутри и отражение неба снаружи
  const room = drawn(256, 256, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, 0, h);
    k.addColorStop(0, '#39434b'); k.addColorStop(1, '#1b2126');
    g.fillStyle = k; g.fillRect(0, 0, w, h);
    for (const [x, d] of [[0, 1], [w, -1]]) for (let i = 0; i < 52; i++) { const v = 120 + Math.sin(i * .55) * 26; g.fillStyle = `rgb(${v},${v},${v - 8})`; g.fillRect(x + d * i - (d < 0 ? 1 : 0), 0, 1.5, h); }
  });
  const glass = new THREE.MeshPhysicalMaterial({ map: room, roughness: .03, ior: 2.33, envMapIntensity: 1.5 });
  many(cube, trim, frames.splice(0));
  many(cube, glass, panes);
  // Пока внутренние помещения загружаются, на их месте стоят простые стены с окнами
  const shell = new THREE.Group(); scene.add(shell);
  {
    box(17.25, 29.25, 0, 4.1, -24, -6.5, wall, shell); box(GYM.x[0], GYM.x[1], 0, GYM.h, GYM.z[0], GYM.z[1], wall, shell);
    const lit = mat(0xa9aaa4);   // сквозь стекло видна светлая комната
    for (const z of [-13, -16.5, -20]) box(17.2, 29.3, 1.1, 3.4, z - 1.2, z + 1.2, lit, shell);
    box(13.6, 17.4, 0, 3.6, GYM.z[1], GYM.z[1] + .05, lit, shell); box(GYM.x[0] - .05, GYM.x[0], 0, 3.6, -50.8, -46.4, lit, shell);
    for (let x = GYM.x[0] + 3; x < GYM.x[1]; x += 3.9) box(x - 1.3, x + 1.3, 4.85, 6.55, GYM.z[0] - .05, GYM.z[1] + .05, lit, shell);
  }

  /* ---------- футбольное поле (место условное) ---------- */
  const grass3d = football({ scene, box, drawn, mat, C, small, lawn });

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
  for (const [x, z] of [[2.35, -11.25], [16.6, -3.9], [16.55, -.75], [16.65, -9.98]]) potted(x, z, .06);

  // Деревья из GLB: один набор веток и листвы на породу, повторы через InstancedMesh
  const trees = grove(scene, small ? 26 : 48);
  const forest = () => {
    if (!window.NATURE || !window.NATURE.models) return;
    const { models, leaves, bark } = window.NATURE;
    const tex = (img, repeat) => { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
    const barkMat = new THREE.MeshStandardMaterial({ map: tex(bark, true), roughness: .95 });
    const leafMat = new THREE.MeshStandardMaterial({ map: tex(leaves), color: 0xe6e6e6, vertexColors: true, roughness: .72, side: THREE.DoubleSide, alphaTest: .42, envMapIntensity: .9 });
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
      trees.add(g, leafy ? leafMat : barkMat, leafy ? list : list.map((v) => v.slice(0, 8)), leafy);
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
  village({ scene, box, drawn, mat, small, list: homes });

  // Алайский хребет на горизонте: панорама по настоящему рельефу, дымка уже в картинке
  if (window.NATURE && window.NATURE.hills) {
    const t = new THREE.Texture(window.NATURE.hills); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
    const arc = 2.9, r = 600;
    const hills = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 112, 96, 1, true, Math.PI - arc / 2, arc), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, transparent: true, fog: false, depthWrite: false, toneMapped: true, color: new THREE.Color().setScalar(1.7) }));
    t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1;
    hills.position.set(-10, 50, 0); scene.add(hills);
  }

  /* ---------- маршрут: [доля прокрутки, камера, взгляд] ---------- */
  const END = 1.17;   // последний облёт длиннее старого маршрута, остальные доли не менялись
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
    // Вылет из спортзала: подъём над полем, разворот и вся школа сверху на фоне гор
    [.965, [-34, 12, -37], [-62, 3, -66]],
    [1.03, [-62, 25, -2], [-46, 4, -58]],
    [END, [-58, 35, 68], [-3, 4, -22]],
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
    const lesson = y < 4.5 ? smooth(15.5, 19.5, x) * smooth(-24.6, -19.5, z) * smooth(-4, -7, z) : 0;
    const walk = y < 3.9 ? smooth(1.5, -2.5, z) * smooth(-12.6, -11, z) * smooth(19.5, 15.5, x) * smooth(-31, -29, x) : 0;
    scene.environmentIntensity = .85 - .3 * smooth(-.5, 3, deep) + .17 * lesson + .17 * walk;
    setSun(walk, lesson);
    // Рисуем только то помещение, которое видно отсюда. Мелочи с улицы не разглядеть: не тратим на них время
    if (hall) hall.group.visible = Math.hypot(x - 8, z + 6) < 45 && !(x > 20.5 && z < -9) && z > -28;
    if (sport) sport.group.visible = Math.hypot(x - 9, z + 54) < 48;
    if (roomDetails) roomDetails.visible = Math.hypot(x - 23, z + 15) < 42 && z > -40;
    grass3d.visible = Math.hypot(x + 46, z + 50) < 62;
    if (grass3d.visible) grass3d.userData.near(camera.position);
    trees.look(camera);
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

  const render = () => renderer.render(scene, camera);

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
  }

  const progress = () => {
    const r = stage.getBoundingClientRect();
    return END * Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
  };

  const chapters = [...document.querySelectorAll('.chapter')];
  function showText(p) {
    for (const c of chapters) {
      const on = p >= +c.dataset.from && p <= +c.dataset.to;
      if (c.classList.contains('on') !== on) { c.classList.toggle('on', on); c.inert = !on; }
    }
  }

  /* ---------- тени и помещения ---------- */
  const spare = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), flat = new THREE.MeshBasicMaterial(), pause = () => new Promise((r) => setTimeout(r, 0));
  const fixed = new Set([...doors.map(({ p: d }) => d), shell, grass3d]);
  // Тени неподвижных предметов считаются один раз: для улицы двери закрыты, для коридора и класса открыты
  function bake(which) {
    trees.all();
    const rooms = [hall && hall.group, sport && sport.group, roomDetails].filter(Boolean), was = doors.map(({ p: d }) => d.rotation.y);
    for (const g of rooms) g.visible = true;
    for (const i of which) {
      doors.forEach(({ p: d, s }) => { d.rotation.y = i ? s * 1.75 : 0; });
      suns[i].shadow.needsUpdate = true;
      // Нужна только карта теней, поэтому сам кадр рисуется одним простым материалом
      scene.overrideMaterial = flat; renderer.setRenderTarget(spare); renderer.render(scene, camera); renderer.setRenderTarget(null); scene.overrideMaterial = null;
    }
    doors.forEach(({ p: d }, i) => { d.rotation.y = was[i]; });
  }
  // Картинки отправляем в видеокарту понемногу, чтобы полёт не запинался
  const sent = new Set();
  async function upload() {
    const all = [];
    scene.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap', 'bumpMap']) if (m[k] && m[k].image && !sent.has(m[k])) { sent.add(m[k]); all.push(m[k]); } });
    for (const t of all) { renderer.initTexture(t); await pause(); }
  }
  const compile = () => Promise.race([renderer.compileAsync(scene, camera).catch(() => {}), new Promise((r) => setTimeout(r, 8000))]);
  // Коридор, класс и спортзал: строим по одному, показываем, когда всё готово
  let inner = false;
  async function inside() {
    await furniture;
    const had = new Set(scene.children), kit = { scene, box, plane, drawn, pbr, mat, win, glass: clear, chalk, wall, trim, C, small, renderer, X0, X1, GYM };
    const hide = () => scene.children.forEach((o) => { if (!had.has(o)) o.visible = false; });
    const halls = corridor(kit); hide(); await pause();
    const lesson = classroom(kit); hide(); await pause();
    const gymnasium = gym(kit); many(cube, trim, frames.splice(0)); hide(); await pause();
    for (const g of [halls.group, lesson, gymnasium.group]) { weld(g); fixed.add(g); await pause(); }
    await upload();
    await compile();
    // Отражения снимаются без перевода в цвета экрана: этот вариант материалов тоже готовим в фоне
    renderer.setRenderTarget(spare); const second = compile(); renderer.setRenderTarget(null);
    await second;
    scene.children.forEach((o) => { if (!had.has(o)) o.visible = true; });
    shell.removeFromParent();
    hall = halls; sport = gymnasium; roomDetails = lesson;
    weld(scene, fixed);
    for (const i of [0, 1, 2]) { bake([i]); light(); await pause(); }
    // Отражения для плитки коридора и пола спортзала снимаем один раз при готовых тенях
    for (const o of [hall, sport]) { trees.all(); for (const g of [hall.group, sport.group, roomDetails]) g.visible = true; o.reflect(); light(); await pause(); }
    inner = true; drawn3d = -1;
  }

  let cur = progress(), running = false, visible = true, drawn3d = -1;
  weld(scene, fixed);
  resize();
  // Если страницу открыли сразу на середине полёта, ждём и помещения
  const whole = SHOT || (!calm && cur > .12);
  place(calm ? 0 : cur);
  // Видеокарта готовит материалы в фоне, чтобы страница не замирала на заставке
  if (!SHOT) await compile();
  await upload();
  bake([0]);
  if (whole) await inside();
  resize();
  cur = progress();
  place(calm ? 0 : cur);
  render();
  // Пробные кадры: если видеокарта слабая, сразу начинаем с меньшей чёткости
  const least = small ? .8 : 1;
  if (!SHOT) {
    const gl = renderer.getContext(), dot = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
    wait();
    const t = performance.now();
    for (let i = 0; i < 3; i++) { render(); wait(); }
    const ms = (performance.now() - t) / 3, goal = small ? 20 : 14;
    if (ms > goal) { quality = Math.max(least, quality * Math.sqrt(goal / ms)); resize(); render(); }
  }
  canvas.style.opacity = 1;
  ready();
  if (!whole && !calm) setTimeout(() => inside().catch((e) => { console.error(e); inner = true; }), 60);

  // Только для сборки кадров (npm run shots): ?cam=x,y,z,x,y,z
  if (SHOT) {
    const v = new URLSearchParams(location.search).get('cam').split(',').map(Number);
    camera.fov = 52; camera.updateProjectionMatrix();
    doors.forEach(({ p: d, s }) => { d.rotation.y = s * 1.7; });
    camera.position.set(v[0], v[1], v[2]); camera.lookAt(v[3], v[4], v[5]);
    light();
    bake([0, 1, 2]); light();
    render();
    if (scene.environment && document.fonts.check('700 40px Caveat') && document.fonts.check('900 40px Geologica')) console.log('SHOT-OK');
    fetch('/free' + location.search);
    return;
  }

  if (calm) {
    addEventListener('resize', () => { resize(); place(0); render(); });
    return;
  }

  // Если устройство не успевает, постепенно снижаем чёткость картинки, а потом густоту травы и деревьев
  let last = 0, moving = false, slow = 0, count = 0, beat = 16.7;
  function adapt(dt) {
    if (dt > 200) return;
    // beat: как часто экран обновляется сам, пока камера стоит. На экранах 30 Гц это не повод снижать качество
    if (!moving) { beat += (Math.min(40, dt) - beat) * .05; return; }
    slow += dt; count++;
    if (count < 30) return;
    const mean = slow / count; slow = count = 0;
    if (mean < beat * 1.3 || mean < 21) return;
    document.documentElement.classList.add('lean');   // стекло в меню без размытия
    if (quality > least) { quality = Math.max(least, quality * .82); resize(); }
    else if (mean > 28 && !trees.lean) { trees.lean = true; grass3d.userData.lean = true; }
    drawn3d = -1;
  }
  function tick(time) {
    if (!visible || document.hidden) { running = false; return; }
    const dt = Math.min(400, time - last || 16); last = time;
    adapt(dt);
    // Пока помещения достраиваются, камера ждёт у двери
    const goal = Math.min(progress(), inner || whole ? END : .27);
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
  canvas.addEventListener('webglcontextrestored', () => { bake([0, 1, 2]); place(cur); drawn3d = -1; wake(); });
  addEventListener('resize', () => { resize(); drawn3d = -1; });
  showText(cur);
  wake();

}
