// Класс на первом этаже корпуса А: стены с настоящими окнами, мебель из GLB, вещи на партах, стены и свет.
// Повторяющееся рисуется через InstancedMesh. kit: общие помощники из scene.js
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { interior } from './interior.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function classroom({ scene, box, plane, drawn, pbr, mat, win, glass, chalk, wall, trim, C, small }) {
  const X0 = 17.62, X1 = 28.88, Z0 = -23.72, Z1 = -6.6, FLOOR = .07, TOP = 4, cx = 23.25;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), span = (a, b) => a + rnd() * (b - a), pick = (l) => l[Math.floor(rnd() * l.length)];
  const { img, details, tex, skin, paint, pierced, many, shape, part, cube, hang, soft, spot, fade, strip, corners } = interior({ scene, box, mat, drawn, small });

  /* ---------- материалы ---------- */
  const plaster = paint(0xf6efdf), dado = paint(0xc3d6c8, { roughness: .6 }), white = mat(0xfbfaf5, { roughness: .45 }), wood = mat(C.wood, { roughness: .6 });

  /* ---------- стены с проёмами ---------- */
  const windows = [-13, -16.5, -20], holes = windows.map((z) => [z - 1.2, z + 1.2, 1.1, 3.4]);
  const entry = [-9.8, -6.9, 0, 2.9];
  pierced(17.25, 17.55, 0, 4.1, -24, -6.5, wall, [...holes, entry]);
  pierced(28.95, 29.25, 0, 4.1, -24, -6.5, wall, holes);
  box(17.55, 25.4, 0, 4.1, -24, -23.8, wall); box(28.4, 28.95, 0, 4.1, -24, -23.8, wall); box(25.4, 28.4, 3.2, 4.1, -24, -23.8, wall);
  pierced(17.55, X0, 0, TOP, -23.8, Z1, plaster, [...holes, entry]);
  pierced(X1, 28.95, 0, TOP, -23.8, Z1, plaster, holes);
  box(X0, 25.4, 0, TOP, -23.8, Z0, plaster); box(28.4, X1, 0, TOP, -23.8, Z0, plaster); box(25.4, 28.4, 3.2, TOP, -23.8, Z0, plaster);
  box(17.55, 28.95, 0, TOP, Z1, -6.45, plaster);
  // Крашеная панель понизу и плинтус
  for (const [h, d, m] of [[1.02, .008, dado], [1.05, .014, null], [.17, .025, wood]]) {
    const lo = m ? FLOOR : 1.02, k = m || white;
    pierced(X0, X0 + d, lo, h, Z0, Z1, k, [entry]); box(X1 - d, X1, lo, h, Z0, Z1, k);
    box(X0, 25.4, lo, h, Z0, Z0 + d, k); box(28.4, X1, lo, h, Z0, Z0 + d, k); box(X0, X1, lo, h, Z1 - d, Z1, k);
  }
  for (const x of [25.4, 28.3]) box(x, x + .1, 0, 3.2, -24.05, -23.66, white);
  box(25.4, 28.4, 3.12, 3.24, -24.05, -23.66, white);
  for (const z of [-9.85, -6.95]) box(17.2, 17.68, 0, 2.95, z, z + .1, white);
  box(17.2, 17.68, 2.85, 2.97, -9.85, -6.85, white);
  box(17.55, 28.95, 4, 4.12, -23.8, -6.5, trim);
  const boards = img.floorC ? pbr('floor', 2, { bump: .5, rough: .7 }) : mat(0xd3a876, { roughness: .5 });
  if (img.floorC) boards.color.setRGB(1.55, 1.42, 1.22);
  box(17.25, 28.95, 0, FLOOR, -23.8, -6.5, boards);

  /* ---------- окна: откосы, рама, подоконник, прозрачное стекло ---------- */
  for (const z of windows) for (const s of [-1, 1]) {
    const face = s < 0 ? 17.25 : 29.25, room = s < 0 ? X0 : X1, a = Math.min(face, room), b = Math.max(face, room);
    win(face, 2.25, z, [s, 0], 2.4, 2.3, true);
    const g = plane(2.4, 2.3, glass, face - s * .03, 2.25, z, Math.PI / 2);
    g.receiveShadow = false;
    for (const e of [-1, 1]) box(a, b, 1.1, 3.4, z + e * 1.2 - (e > 0 ? .03 : 0), z + e * 1.2 + (e < 0 ? .03 : 0), white);
    box(a, b, 3.37, 3.4, z - 1.2, z + 1.2, white);
    box(Math.min(face, room - s * .2), Math.max(face, room - s * .2), 1.08, 1.13, z - 1.3, z + 1.3, white);
    // Внутренняя рама с серединой и форточкой
    const f = (z0, z1, y0, y1) => box(face - s * .1 - .035, face - s * .1 + .035, y0, y1, z + z0, z + z1, white);
    f(-1.17, -1.09, 1.13, 3.37); f(1.09, 1.17, 1.13, 3.37); f(-1.1, 1.1, 1.13, 1.21); f(-1.1, 1.1, 3.29, 3.37); f(-.05, .05, 1.2, 3.3); f(.05, 1.1, 2.72, 2.78);
    const h = box(face - s * .18, face - s * .14, 1.95, 2.08, z - .015, z + .015, mat(0xb9bdc0, { roughness: .3, metalness: .9 }), details); h.castShadow = false;
  }

  /* ---------- потолок и лампы ---------- */
  const lampsAt = [];
  for (const z of [-9.5, -13.2, -16.9, -20.6]) for (const x of [-3.6, 0, 3.6]) lampsAt.push([cx + x, z]);
  // Свет ламп на потолке: мягкие ореолы, нарисованные по месту светильников
  const glow = drawn(256, 384, (g, w, h) => {
    g.fillStyle = '#8f8b82'; g.fillRect(0, 0, w, h);
    for (const [x, z] of lampsAt) {
      const u = (x - X0) / (X1 - X0) * w, v = (Z1 - z) / (Z1 - Z0) * h, r = g.createRadialGradient(u, v, 2, u, v, 62);
      r.addColorStop(0, 'rgba(255,246,228,.75)'); r.addColorStop(.35, 'rgba(255,246,228,.3)'); r.addColorStop(1, 'rgba(255,246,228,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    }
  });
  plane(X1 - X0, Z1 - Z0, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffffff, emissiveMap: glow, emissiveIntensity: 1.5 }), cx, 3.995, (Z0 + Z1) / 2, 0, Math.PI / 2);

  /* ---------- повторяющиеся предметы ---------- */
  /* ---------- светильники ---------- */
  many(cube(1.5, .07, .34), white, lampsAt.map(([x, z]) => [x, 3.955, z]));
  many(cube(1.42, .03, .27), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff1da).multiplyScalar(4.2) }), lampsAt.map(([x, z]) => [x, 3.91, z]));

  /* ---------- парты и стулья ---------- */
  const DESK = .92, TOPY = FLOOR + .882 * DESK + .002, pupils = [], tables = [];
  for (const x of [-4.1, -1.5, 1.5, 4.1]) for (const z of [-13.4, -16, -18.6]) if (!(x > 2 && z < -18)) {
    tables.push([cx + x, z]);
    for (const s of [-1, 1]) pupils.push([cx + x + s * .335, z]);
  }
  many(shape('desk'), skin('desk', { color: new THREE.Color(1.35, 1.3, 1.22) }), pupils.map(([x, z]) => [x, FLOOR, z, 0, DESK]), { shadow: true, parent: scene });
  const chairs = pupils.map(([x, z]) => [x + span(-.03, .03), FLOOR, z + .56 + span(-.04, .1), Math.PI + span(-.12, .12), .92]);
  const teacher = [20.4, -21.55];
  chairs.push([teacher[0] - .1, FLOOR, teacher[1] - .72, .15, .98]);
  many(shape('chair'), skin('chair', { color: new THREE.Color(1.6, 1.5, 1.35) }), chairs, { shadow: true, parent: scene });

  /* ---------- книги, тетради, ручки ---------- */
  const cover = new THREE.MeshStandardMaterial({ roughness: .55, vertexColors: true });
  // Книга лежит: корешок слева, толщина 1, дальше её задаёт масштаб
  const bookG = mergeGeometries([part(cube(.17, .1, .24), 0, .45, 0), part(cube(.17, .1, .24), 0, -.45, 0), part(cube(.012, .9, .24), -.079, 0, 0)]);
  const pagesG = cube(.155, .8, .228), books = [], exercise = [], open = [], pens = [], pencils = [], bags = [];
  const lay = (x, y, z, ry, t, c, k = 1) => books.push([x, y + t / 2, z, ry, [k, t, k], c]);
  const TEXT = [0x2f6db5, 0xd8433b, 0x2f9a70, 0xf0a63c, 0x7a5aa8, 0x1f8f9c], NOTE = [0x8fc7a0, 0x9dc4e2, 0xf2c3b4, 0xf3dc8f, 0xc6b4de];
  pupils.forEach(([x, z], i) => {
    const t = span(-.16, .16);
    open.push([x + .04, TOPY + .004, z + .07, t]);
    pens.push([x + .24, TOPY + .006, z + .06 + span(-.04, .05), 1.35 + span(-.5, .5)]);
    if (i % 3 !== 1) { lay(x - .2, TOPY, z - .12, span(-.3, .3), span(.016, .026), pick(TEXT), .95); if (i % 2) lay(x - .19, TOPY + .024, z - .12, span(-.5, .5), .014, pick(TEXT), .86); }
    if (i % 3) exercise.push([x + .17, TOPY + .004, z - .15, span(-.35, .35), 1, pick(NOTE)]);
    if (i % 2) pencils.push([x - .02, TOPY + .005, z - .1, span(-.4, .4)]);
  });
  const paper = drawn(512, 320, (g, w, h) => {
    g.fillStyle = '#fdfcf6'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(95,140,200,.55)'; g.lineWidth = 1.4;
    for (let y = 26; y < h; y += 17) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(216,67,59,.6)'; for (const x of [34, w - 34]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    const f = g.createLinearGradient(w / 2 - 30, 0, w / 2 + 30, 0); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(.5, 'rgba(60,50,40,.34)'); f.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = f; g.fillRect(w / 2 - 30, 0, 60, h);
    g.strokeStyle = '#23408f'; g.lineWidth = 2.2; g.lineCap = 'round';
    for (const [x0, n] of [[44, 15], [w / 2 + 24, 6]]) for (let r = 0; r < n; r++) {
      let x = x0; const y = 40 + r * 17, end = x0 + (r % 5 === 4 ? 90 : 180);
      g.beginPath(); g.moveTo(x, y); while (x < end) { x += 5; rnd() < .16 ? g.moveTo(x += 6, y) : g.lineTo(x, y - rnd() * 8); } g.stroke();
    }
  });
  const sheet = new THREE.MeshStandardMaterial({ map: paper, roughness: .9 }), blank = mat(0xf7f4ea, { roughness: .9 });
  many(cube(.36, .006, .23), [blank, blank, sheet, blank, blank, blank], open);
  const label = drawn(128, 180, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(24, 30, 80, 46); g.fillStyle = '#fff'; g.fillRect(26, 32, 76, 42); g.fillStyle = 'rgba(20,30,60,.55)'; for (const y of [44, 54, 64]) g.fillRect(34, y, 60, 2); });
  many(cube(.165, .006, .21), new THREE.MeshStandardMaterial({ map: label, roughness: .7 }), exercise);
  const stuff = skin('stuff');
  many(shape('pen'), stuff, pens); many(shape('pencil'), stuff, pencils);

  /* ---------- рюкзаки ---------- */
  const q = small ? 2 : 4, strap = (x) => part(new THREE.TorusGeometry(.14, .016, 5, 12, Math.PI).rotateZ(Math.PI / 2).rotateY(-Math.PI / 2).scale(1.5, 1, .4), x, .235, -.075, .35);
  const bagG = mergeGeometries([
    part(new RoundedBoxGeometry(.32, .43, .17, q, .075), 0, .215, 0), part(new RoundedBoxGeometry(.25, .19, .08, q, .035), 0, .135, .1, .78),
    part(new RoundedBoxGeometry(.27, .1, .09, q, .035), 0, .33, .065, .88), part(new THREE.TorusGeometry(.13, .007, 4, 18, Math.PI), 0, .27, .088, .2),
    part(new THREE.TorusGeometry(.04, .009, 5, 10, Math.PI), 0, .425, -.03, .3), strap(-.08), strap(.08)]);
  tables.forEach(([x, z], i) => {
    if (i % 4 === 3) return;
    const s = i % 2 ? 1 : -1;
    bags.push([x + s * .86, FLOOR, z + .12 + span(-.08, .1), s * 1.2 + span(-.3, .3), span(.95, 1.08), [0x2b4c8c, 0xc0453c, 0x2b7f6d, 0x3c3f4a, 0xd98a2e, 0x6b4c93][i % 6], -.1]);
  });
  many(bagG, new THREE.MeshStandardMaterial({ roughness: .85, vertexColors: true }), bags, { shadow: true });

  /* ---------- учительский стол ---------- */
  const [tx, tz] = teacher, ty = FLOOR + .787 * .98 + .002;
  many(shape('office'), skin('office'), [[tx, FLOOR, tz, 0, .98]], { shadow: true, parent: scene });
  many(shape('cup'), stuff, [[tx + .72, ty + .037, tz - .2]]);
  many(shape('pen'), stuff, [[tx + .715, ty + .09, tz - .2, .4, 1, undefined, 0, 1.35], [tx + .73, ty + .09, tz - .19, 2, 1, undefined, 0, 1.3], [tx - .1, ty + .006, tz - .12, .5]]);
  many(shape('pencil'), stuff, [[tx + .72, ty + .1, tz - .21, 3.6, 1, undefined, 0, 1.4]]);
  let y0 = ty; for (const [t, c] of [[.034, 0x2f6db5], [.028, 0xa5372f], [.03, 0x2f7d5f], [.022, 0xf0a63c]]) { lay(tx - .72, y0, tz + .02, span(-.2, .2), t, c, 1.1); y0 += t; }
  const extra = many(cube(.36, .006, .23), [blank, blank, sheet, blank, blank, blank], [[tx - .05, ty + .004, tz - .12, Math.PI + .08, 1.15]]); extra.castShadow = false;
  // Глобус
  const earth = tex('world');
  if (earth) {
    earth.flipY = true;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.15, 32, 20), new THREE.MeshStandardMaterial({ map: earth, roughness: .35 }));
    ball.position.set(tx + .42, ty + .25, tz - .05); ball.rotation.set(0, 2.5, -.41); ball.castShadow = true;
    const brass = mat(0xb08a4a, { roughness: .35, metalness: .8 });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(.17, .007, 6, 28, Math.PI), brass); arc.position.copy(ball.position); arc.rotation.z = -Math.PI / 2 - .41;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(.03, .1, .03, 24), brass); foot.position.set(tx + .42, ty + .015, tz - .05);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .07, 8), brass); leg.position.set(tx + .42, ty + .06, tz - .05);
    details.add(ball, arc, foot, leg);
  }

  /* ---------- доска, мел и тряпка ---------- */
  const bz = -23.7;
  box(cx - 5.5, cx + 1.8, .95, 3.65, bz, bz + .1, wood);
  plane(7, 2.45, new THREE.MeshStandardMaterial({ map: chalk, roughness: 1 }), cx - 1.85, 2.3, bz + .12);
  box(cx - 5.5, cx + 1.8, .88, .92, bz + .08, bz + .33, wood); box(cx - 5.5, cx + 1.8, .88, .96, bz + .31, bz + .33, wood);
  many(new THREE.CylinderGeometry(.011, .011, .085, 8), mat(0xffffff, { roughness: 1 }), [0, 1, 2, 3, 4, 5].map((i) => [22.1 + i * .16 + span(-.03, .03), .931, bz + .2 + span(-.03, .03), span(-.8, .8), [1, span(.5, 1), 1], [0xffffff, 0xffffff, 0xffd86b, 0xffffff, 0xf3a6b5, 0xffffff][i], 0, Math.PI / 2]));
  many(new RoundedBoxGeometry(.17, .05, .08, 2, .012), mat(0xffffff), [[23.4, .945, bz + .2, .2, 1, 0x7a5a3c]]);
  // Тряпка свисает с полочки
  const rag = new THREE.PlaneGeometry(.3, .36, 14, 18), rp = rag.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i), v = .18 - rp.getY(i), lie = .16, wave = Math.sin(x * 38 + v * 9) * .009 + Math.sin(x * 17 - v * 24) * .008;
    if (v < lie) rp.setXYZ(i, x, .982 + wave, bz + .17 + v); else rp.setXYZ(i, x * (1 - (v - lie) * .5), .98 - (v - lie), bz + .362 + wave * 1.4);
  }
  rag.computeVertexNormals();
  const cloth = new THREE.Mesh(rag, new THREE.MeshStandardMaterial({ color: 0x8fb0cf, roughness: 1, side: THREE.DoubleSide })); cloth.position.x = 24.4; cloth.castShadow = true; details.add(cloth);

  /* ---------- картинки на стенах ---------- */
  const dark = mat(0x5b3c24, { roughness: .45 });
  const LEFT = [X0 + .004, Math.PI / 2], RIGHT = [X1 - .004, -Math.PI / 2];
  if (img.world) {
    const map = drawn(small ? 1024 : 2048, small ? 560 : 1120, (g, w, h) => {
      g.drawImage(img.world, 0, img.world.height * .035, img.world.width, img.world.height * .87, 0, h * .11, w, h * .89);
      g.fillStyle = '#1f4e9e'; g.fillRect(0, 0, w, h * .11);
      g.fillStyle = '#fff'; g.font = `700 ${h * .075}px Geologica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Карта мира', w / 2, h * .058);
    });
    hang(2.2, 1.2, map, RIGHT[0], 2.3, -22.42, RIGHT[1], dark);
  }
  if (img.people) {
    const names = ['Аль-Хорезми', 'Беруни', 'Ибн Сина', 'Исаак Ньютон', 'Дмитрий Менделеев', 'Мария Кюри'];
    const cards = drawn(small ? 960 : 1920, small ? 212 : 424, (g, w, h) => {
      const k = w / 1920; g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, w, h);
      const sw = img.people.width / 6;
      names.forEach((n, i) => {
        g.drawImage(img.people, i * sw + 1, 0, sw - 2, img.people.height, (i * 320 + 26) * k, 22 * k, 268 * k, 340 * k);
        g.fillStyle = '#33291f'; g.textAlign = 'center'; g.font = `700 ${(n.length > 14 ? 25 : 30) * k}px Geologica, sans-serif`; g.fillText(n, (i * 320 + 160) * k, 402 * k);
      });
    });
    // Трое видны от входа, трое над шкафом
    names.forEach((n, i) => (i < 3
      ? hang(.54, .7155, cards, LEFT[0], 2.72, -23.2 + i * .78, LEFT[1], dark, [i / 6, 0, 1 / 6, 1])
      : hang(.54, .7155, cards, RIGHT[0], 2.35, -11.1 + (i - 3) * .95, RIGHT[1], dark, [i / 6, 0, 1 / 6, 1])));
  }
  const abc = drawn(small ? 1024 : 2048, small ? 40 : 80, (g, w, h) => {
    const s = w / 26; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${h * .47}px Geologica, sans-serif`;
    for (let i = 0; i < 26; i++) {
      g.fillStyle = ['#1f4e9e', '#1b9c9c', '#d9822b', '#d8433b'][i % 4]; g.fillRect(i * s, 0, s, h);
      g.fillStyle = '#fffdf6'; g.fillRect(i * s + w / 512, h * .06, s - w / 256, h * .78);
      g.fillStyle = '#22313f'; g.fillText(String.fromCharCode(65 + i) + String.fromCharCode(97 + i), (i + .5) * s, h * .47);
    }
  });
  plane(7, .273, new THREE.MeshStandardMaterial({ map: abc, roughness: .6 }), cx - 1.85, 3.82, Z0 + .006);

  /* ---------- часы ---------- */
  many(shape('clock'), skin('clock', { roughness: .35 }), [[26.9, 3.6, Z0 + .002, 0, 1.55]]);

  /* ---------- книжные шкафы ---------- */
  const SH = 1.08, sx = X0 + .03 + .186 * SH, shelves = [-22.98, -21.8].map((z) => [sx, FLOOR, z, 0, SH]);
  many(shape('shelf'), skin('shelf'), shelves, { shadow: true, parent: scene });
  const SPINE = [0x8c2f2b, 0x2d4f86, 0x2f6b4f, 0xc9973d, 0x5b4377, 0xe2d6bd, 0x3b3b40, 0xb5573a, 0x3f8a94];
  for (const [, , z] of shelves) for (const row of [.415, .79, 1.165]) for (const c of [-.35, 0, .35]) {
    let p = z + (c - .15) * SH; const end = z + (c + .14) * SH - (rnd() < .5 ? .1 : 0), k0 = rnd();
    while (p < end - .02) {
      const t = span(.018, .042), k = .9 + ((k0 * 7 + p * 31) % 1 + 1) % 1 * .25;
      // Книга стоит корешком в комнату
      books.push([X0 + .3, FLOOR + row * SH + .12 * k + .006, p + t / 2, -Math.PI / 2, [k, t, k], pick(SPINE), Math.PI / 2]);
      p += t + .002;
    }
  }
  many(bookG, cover, books); many(pagesG, blank, books.map((b) => [...b.slice(0, 5), undefined, b[6]]));

  /* ---------- цветы на подоконниках ---------- */
  const pots = [];
  windows.forEach((z, i) => { for (const [x, l] of [[17.56, [[-.85, 1.35], [.3, 1.1], [.9, 1.5]]], [28.94, [[-.8, 1.45], [.75, 1.25]]]]) for (const [d, k] of l) if ((i + (d > 0)) % 3 || x > 20) pots.push([x, 1.13, z + d + span(-.08, .08), rnd() * 6.28, k]); });
  pots.push([sx, FLOOR + 1.557 * SH, -22.6, 1, 1.5], [sx, FLOOR + 1.557 * SH, -21.6, 2.4, 1.2]);
  many(shape('plant'), skin('plant', { roughness: .8 }), pots, { shadow: true });

  /* ---------- мягкие тени под мебелью и в углах: видны и там, где ambient occlusion выключен ---------- */
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), low = FLOOR + .004;
  const under = many(flat, soft(spot, .5), [...pupils.map(([x, z]) => [x, low, z, 0, [1.05, 1, .95]]), ...chairs.map(([x, , z]) => [x, low + .001, z, 0, [.8, 1, .8]]), [tx, low, tz, 0, [2.7, 1, 1.6]], ...bags.map(([x, , z]) => [x, low + .002, z, 0, [.6, 1, .5]])]);
  under.receiveShadow = false; under.renderOrder = 1;
  const L = Z1 - Z0, W = X1 - X0, zc = (Z0 + Z1) / 2;
  for (const [len, x, z, ry] of [[W, cx, Z0 + .02, 0], [W, cx, Z1 - .02, Math.PI], [L, X0 + .02, zc, Math.PI / 2], [L, X1 - .02, zc, -Math.PI / 2]]) {
    if (ry !== 0) strip(len, .7, x, low, z, ry + Math.PI, -Math.PI / 2 * -1 + Math.PI);      // пол у стены
    strip(len, .5, x, 3.99, z, ry, Math.PI / 2);                                               // потолок у стены
  }
  corners(X0, X1, Z0, Z1, FLOOR, 3.994, .8, .55, [['', X0, Z0, 1, 1], ['', X1, Z0, -1, 1, .46], ['', X0, Z1, 1, -1, .8, .28], ['', X1, Z1, -1, -1]]);
  return details;
}
