// Спортзал: окна с решётками, щит, мячи, шведские стенки, канаты, табло и угол тхэквондо. Повторы через InstancedMesh
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { interior } from './interior.js';

// Баскетбольный мяч: оранжевая кожа с пупырышками и тёмными швами
function ballMaps(small) {
  const w = small ? 256 : 512, h = w / 2, paint = document.createElement('canvas'), bump = document.createElement('canvas');
  paint.width = bump.width = w; paint.height = bump.height = h;
  const A = paint.getContext('2d'), B = bump.getContext('2d'), a = A.createImageData(w, h), b = B.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = (y + .5) / h * Math.PI, u = (x + .5) / w * Math.PI * 2, X = -Math.cos(u) * Math.sin(t), Y = Math.cos(t), Z = Math.sin(u) * Math.sin(t);
    const seam = Math.min(1, Math.min(Math.abs(X), Math.abs(Y), Math.abs(Math.abs(X) - .62) * 1.25) / .03) ** 3, o = (y * w + x) * 4;
    const dot = .5 + .5 * Math.sin(x * 1.9 + (y % 2) * 1.5) * Math.sin(y * 1.9), k = (.1 + .9 * seam) * (.88 + .12 * dot);
    a.data.set([236 * k, 132 * k, 58 * k, 255], o); const e = 60 + 140 * seam + 55 * dot * seam; b.data.set([e, e, e, 255], o);
  }
  A.putImageData(a, 0, 0); B.putImageData(b, 0, 0);
  const map = new THREE.CanvasTexture(paint); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return { map, bumpMap: new THREE.CanvasTexture(bump) };
}

export function gym({ scene, box, plane, drawn, mat, win, glass, wall, trim, C, small, renderer, GYM }) {
  const { img, details, tex, skin, paint, pierced, many, shape, part, cube, soft, spot, strip, corners, pipes, mirror } = interior({ scene, box, mat, drawn, small });
  const [x0, x1] = GYM.x, [z0, z1] = GYM.z, h = GYM.h, FLOOR = .05, W = x0 + .36, E = x1 - .36, N = z0 + .36, S = z1 - .36, r = small ? 1 : 2;
  const font = (n, k = 700) => `${k} ${n}px Geologica, sans-serif`, IN = { shadow: true };
  const plaster = paint(0xf3ecdd), dado = paint(0x6fb0c0, { roughness: .5 }), white = mat(0xfbfaf5, { roughness: .45 }), steel = mat(0xb4babd, { roughness: .35, metalness: .85 }), dark = mat(0x2b3136, { roughness: .5, metalness: .4 });
  const beech = mat(0xd9a566, { roughness: .45 }), orange = mat(0xe8561c, { roughness: .4, metalness: .3 }), one = new THREE.BoxGeometry(1, 1, 1);

  /* ---------- стены с настоящими проёмами ---------- */
  const DOOR = [13.6, 17.4], SIDE = [-50.8, -46.4, 0, 3.6], LOW = 2.1, wins = [], lo = 4.85, hi = 6.55;
  for (let x = x0 + 3; x < x1; x += 3.9) wins.push(x);
  const rowX = (a, b, y0, y1, za, zb, m, cut) => { let x = a; for (const [p, q] of cut) { if (p > x) box(x, p, y0, y1, za, zb, m); x = q; } if (x < b) box(x, b, y0, y1, za, zb, m); };
  const holes = wins.map((x) => [x - 1.3, x + 1.3]);
  for (const [za, zb, m, a, b, door] of [[z1 - .3, z1, wall, x0, x1, 1], [S, z1 - .3, plaster, x0 + .3, x1 - .3, 1], [z0, z0 + .3, wall, x0, x1], [z0 + .3, N, plaster, x0 + .3, x1 - .3]]) {
    rowX(a, b, 0, 3.6, za, zb, m, door ? [DOOR] : []); box(a, b, 3.6, lo, za, zb, m); rowX(a, b, lo, hi, za, zb, m, holes); box(a, b, hi, h, za, zb, m);
  }
  pierced(x0, x0 + .3, 0, h, z0 + .3, z1 - .3, wall, [SIDE]); pierced(x0 + .3, W, 0, h, N, S, plaster, [SIDE]);
  box(x1 - .3, x1, 0, h, z0 + .3, z1 - .3, wall); box(E, x1 - .3, 0, h, N, S, plaster);
  // Низ стен выкрашен масляной краской, сверху белая полоса, у пола плинтус
  for (const [a, b, d, m] of [[FLOOR, LOW, .012, dado], [LOW, LOW + .07, .02, white], [FLOOR, .2, .03, beech]]) {
    rowX(W, E, a, b, S - d, S, m, [[DOOR[0] - .1, DOOR[1] + .1]]); box(W, E, a, b, N, N + d, m);
    pierced(W, W + d, a, b, N, S, m, [[SIDE[0] - .1, SIDE[1] + .1, 0, 3.7]]); box(E - d, E, a, b, N, S, m);
  }

  /* ---------- окна: рамы, стекло, откосы и решётки ---------- */
  const sills = [], bars = [], frames = [];
  for (const x of wins) for (const s of [1, -1]) {
    win(x, 5.7, s > 0 ? z1 : z0, [0, s], 2.6, 1.7, true);
    const face = s > 0 ? S : N, pane = plane(2.6, 1.7, glass, x, 5.7, (s > 0 ? z1 : z0) - s * .04, s > 0 ? Math.PI : 0); pane.receiveShadow = false;
    sills.push([x, lo - .03, face - s * .03, 0, [2.84, .05, .2]]);
    for (const e of [-1, 1]) { frames.push([x + e * 1.34, 5.7, face - s * .012, 0, [.09, 1.86, .03]]); frames.push([x, 5.7 + e * .9, face - s * .012, 0, [2.77, .09, .03]]); }
    // Откосы закрывают кирпич в проёме
    const mid = (face + (s > 0 ? z1 : z0) - s * .06) / 2, deep = .3;
    for (const e of [-1, 1]) { sills.push([x + e * 1.295, 5.7, mid, 0, [.02, 1.7, deep]], [x, 5.7 + e * .845, mid, 0, [2.6, .02, deep]]); }
    // Решётка от мяча стоит перед окном на отступе
    const z = face - s * .09;
    for (let i = 0; i <= 8; i++) { const X = x - 1.3 + i * .325; bars.push([X, lo - .02, z, X, hi + .02, z]); }
    for (let i = 0; i <= 5; i++) { const y = lo + i * .34; bars.push([x - 1.3, y, z, x + 1.3, y, z]); }
    for (const e of [-1, 1]) for (const y of [lo, hi]) bars.push([x + e * 1.3, y, z, x + e * 1.3, y, face]);
  }
  many(one, white, [...sills, ...frames]); pipes(bars, .011, white, { shadow: false, parent: details });

  /* ---------- пол: лакированные доски, разметка краской, отражение зала ---------- */
  const PX = [-13.1, 2.9], PZ = [-62, -46], K = small ? 1024 : 2048, cz = -54, base = -12.75;
  const court = drawn(K, K, (g) => {
    const k = K / 16, X = (x) => (x - PX[0]) * k, Z = (z) => (z - PZ[0]) * k;
    g.fillStyle = 'rgba(255,255,255,.012)'; g.fillRect(0, 0, K, K);
    g.fillStyle = '#1f5b9c'; g.fillRect(X(base), Z(cz - 2.45), 5.8 * k, 4.9 * k);
    g.strokeStyle = '#fff'; g.lineWidth = .06 * k;
    g.strokeRect(X(base), Z(cz - 7.4), 15.4 * k, 14.8 * k); g.strokeRect(X(base), Z(cz - 2.45), 5.8 * k, 4.9 * k);
    const rim = base + 1.3, arc = (x, R, a, b) => { g.beginPath(); g.arc(X(x), Z(cz), R * k, a, b); g.stroke(); };
    arc(base + 5.8, 1.8, -Math.PI / 2, Math.PI / 2); g.setLineDash([.35 * k, .35 * k]); arc(base + 5.8, 1.8, Math.PI / 2, Math.PI * 1.5); g.setLineDash([]);
    const a3 = Math.acos(1.5 / 6.75); arc(rim, 6.75, -a3, a3); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(base), Z(cz + s * 6.58)); g.lineTo(X(rim + 1.5), Z(cz + s * 6.58)); g.stroke(); }
    arc(rim, 1.25, -Math.PI / 2, Math.PI / 2); arc(base + 15.4, 1.8, Math.PI / 2, Math.PI * 1.5);
    for (const s of [-1, 1]) for (const d of [1.75, 2.9, 3.75, 4.6]) { g.fillStyle = '#fff'; g.fillRect(X(base + d), Z(cz + s * 2.55) - .09 * k, .07 * k, .18 * k); }
  });
  court.anisotropy = small ? 4 : 16;
  const lacquer = new THREE.MeshStandardMaterial({ map: tex('floorC'), normalMap: tex('floorN', false), roughnessMap: tex('floorR', false), color: img.floorC ? new THREE.Color(1.12, .98, .8) : 0xd9a663, roughness: img.floorR ? .42 : .3 });
  lacquer.normalScale.setScalar(.35);
  const FW = x1 - x0 - .6, FD = z1 - z0 - .6;
  for (const k of ['map', 'normalMap', 'roughnessMap']) if (lacquer[k]) lacquer[k].repeat.set(FW / 2.6, FD / 2.6);
  const floor = plane(FW, FD, lacquer, (x0 + x1) / 2, FLOOR, (z0 + z1) / 2, 0, -Math.PI / 2);
  const reflect = mirror(renderer, floor, [x0 + .3, 0, z0 + .3], [x1 - .3, h, z1 - .3], [2, 1.8, -54], .8, (sh) => {
    sh.uniforms.court = { value: court };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D court;').replace('#include <map_fragment>', `#include <map_fragment>
      vec2 cu = (roomPos.xz - vec2(${PX[0].toFixed(2)}, ${PZ[0].toFixed(2)})) / 16.; vec4 cm = texture2D(court, vec2(cu.x, 1. - cu.y));
      if (cu.x > 0. && cu.x < 1. && cu.y > 0. && cu.y < 1.) diffuseColor.rgb = mix(diffuseColor.rgb, cm.rgb * (.62 + .9 * dot(diffuseColor.rgb, vec3(.333))), cm.a * .9);`);
  });
  const edge = soft(strip.map, .42);
  for (const [len, x, z, ry] of [[FW, (x0 + x1) / 2, N, 0], [DOOR[0] - W, (DOOR[0] + W) / 2, S, Math.PI], [E - DOOR[1], (DOOR[1] + E) / 2, S, Math.PI], [FD, E, (N + S) / 2, -Math.PI / 2], [SIDE[0] - N, W, (SIDE[0] + N) / 2, Math.PI / 2], [S - SIDE[1], W, (SIDE[1] + S) / 2, Math.PI / 2]]) strip(len, .8, x, FLOOR + .008, z, ry, Math.PI / 2, edge);

  /* ---------- потолок, балки и лампы ---------- */
  const beams = []; for (let x = x0 + 4.95; x < x1 - 2; x += 3.9) beams.push(x);
  const lamps = []; for (let i = 0; i < 6; i++) for (const z of [-58.2, -49.8]) lamps.push([-10.5 + i * 7.8, z]);
  const glow = drawn(1024, 512, (g, w, k) => {
    g.fillStyle = '#77736b'; g.fillRect(0, 0, w, k);
    for (const [x, z] of lamps) { g.save(); g.translate((x - x0) / (x1 - x0) * w, (z - z0) / (z1 - z0) * k); const q = g.createRadialGradient(0, 0, 4, 0, 0, 130); q.addColorStop(0, 'rgba(255,240,214,.5)'); q.addColorStop(1, 'rgba(255,240,214,0)'); g.fillStyle = q; g.fillRect(-130, -130, 260, 260); g.restore(); }
  });
  plane(FW, FD, new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 1, emissive: 0xffffff, emissiveMap: glow, emissiveIntensity: .9 }), (x0 + x1) / 2, h - .01, (z0 + z1) / 2, 0, Math.PI / 2);
  const girder = mergeGeometries([part(cube(.26, .04, 1), 0, .2, 0), part(cube(.26, .04, 1), 0, -.2, 0, .8), part(cube(.05, .38, 1), 0, 0, 0, .9)]);
  many(girder, new THREE.MeshStandardMaterial({ color: 0xdfe5e4, roughness: .6, vertexColors: true, emissive: 0xffffff, emissiveIntensity: .1 }), beams.map((x) => [x, h - .23, (N + S) / 2, 0, [1, 1, S - N]]));
  many(one, white, [-56, -52].map((z) => [(W + E) / 2, h - .05, z, 0, [E - W, .08, .1]]));
  const L = 1.25, lampG = shape('lamp');
  if (lampG) many(lampG, skin('lamp', { side: THREE.DoubleSide }), lamps.map(([x, z]) => [x, h - .03, z, 0, L]));
  else pipes(lamps.map(([x, z]) => [x, h, z, x, h - 1.3, z]), .02, dark, { parent: details });
  many(new THREE.SphereGeometry(.13, 16, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff0d4).multiplyScalar(5) }), lamps.map(([x, z]) => [x, h - .03 - 1.22 * L, z, 0, [1, .8, 1]]));

  /* ---------- двери ---------- */
  const leaf = (w, H) => {
    const g = [part(cube(w, H, .06), w / 2, H / 2, 0)];
    for (const s of [-1, 1]) g.push(part(new RoundedBoxGeometry(w - .5, H * .36, .03, r, .012), w / 2, H * .26, s * .032, .82), part(new RoundedBoxGeometry(w - .5, H * .32, .03, r, .012), w / 2, H * .7, s * .032, 1.1));
    return mergeGeometries(g);
  };
  const doorPaint = new THREE.MeshStandardMaterial({ color: 0x2f6f8a, roughness: .5, vertexColors: true }), push = [];
  // Створка: петля, ширина и куда она открыта. Камера пролетает между ними
  const leaves = [[DOOR[0] - .03, z1 + .09, 1.88, Math.PI - .04], [DOOR[1] + .03, z1 + .09, 1.88, .04], [x0 - .08, SIDE[0], 2.18, Math.PI - .3], [x0 - .08, SIDE[1], 2.18, Math.PI + .3]];
  for (const [x, z, w, a] of leaves) {
    const g = new THREE.Group(), d = new THREE.Mesh(leaf(w, 3.5), doorPaint); d.castShadow = d.receiveShadow = true; g.add(d);
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new RoundedBoxGeometry(w - .3, .07, .05, r, .02), steel); b.position.set(w / 2, 1.08, s * .09); g.add(b); }
    g.position.set(x, .06, z); g.rotation.y = a; scene.add(g);
  }

  /* ---------- щит, кольцо и сетка ---------- */
  const bx = base + .87, by = 3.42, rimX = bx + .4, rimY = 3.05;
  const face = drawn(768, 448, (g, w, k) => {
    g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, w, k); g.strokeStyle = '#d4402a'; g.lineWidth = 26; g.strokeRect(13, 13, w - 26, k - 26);
    g.lineWidth = 20; g.strokeRect(w / 2 - 122, k - 262, 244, 186);
  });
  const edgeM = mat(0xdfe3e2, { roughness: .4 }), board = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.05, 1.8), [new THREE.MeshStandardMaterial({ map: face, roughness: .22 }), edgeM, edgeM, edgeM, edgeM, edgeM]);
  board.position.set(bx - .025, by, cz); board.castShadow = board.receiveShadow = true; scene.add(board);
  const arms = [], plates = [];
  for (const s of [-1, 1]) {
    const z = cz + s * .55;
    arms.push([W, by + .35, z, bx - .05, by + .35, z], [W, by - .35, z, bx - .05, by - .35, z], [W, by + 1.15, z, bx - .06, by + .35, z], [W, by - .35, z, bx - .05, by + .35, z], [bx - .07, by - .5, z, bx - .07, by + .5, z]);
    for (const y of [by + 1.15, by + .35, by - .35]) plates.push([W + .015, y, z, 0, [.03, .22, .18]]);
  }
  for (const y of [by - .35, by + .35]) arms.push([bx - .07, y, cz - .8, bx - .07, y, cz + .8]);
  arms.push([W + .1, by - .35, cz - .55, bx - .08, by - .35, cz + .55], [W + .1, by - .35, cz + .55, bx - .08, by - .35, cz - .55]);
  pipes(arms, .03, steel, { parent: details }); many(one, steel, plates, IN);
  const RR = .23, hoop = new THREE.Mesh(new THREE.TorusGeometry(RR, .013, 10, 40), orange); hoop.rotation.x = Math.PI / 2; hoop.position.set(rimX, rimY, cz); hoop.castShadow = true; details.add(hoop);
  many(one, orange, [[bx + .01, rimY - .04, cz, 0, [.02, .16, .2]], [bx + .09, rimY - .012, cz, 0, [.17, .016, .15]]], IN);
  const knots = drawn(256, 256, (g, w) => {
    g.clearRect(0, 0, w, w); g.strokeStyle = '#fff'; g.lineWidth = 13; g.lineCap = 'round';
    for (let i = -1; i < 3; i++) for (const s of [1, -1]) { g.beginPath(); g.moveTo(i * 128 + 64, s > 0 ? 0 : w); g.lineTo(i * 128 + 64 + w, s > 0 ? w : 0); g.stroke(); g.beginPath(); g.moveTo(i * 128 + 64 - w, s > 0 ? 0 : w); g.lineTo(i * 128 + 64, s > 0 ? w : 0); g.stroke(); }
  });
  knots.wrapS = knots.wrapT = THREE.RepeatWrapping; knots.repeat.set(6, 2);
  const net = new THREE.LatheGeometry([0, .12, .3, .5, .75, 1].map((t) => new THREE.Vector2(RR - .008 - .1 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2) + (t > .8 ? .012 : 0), -t * .44)), 24);
  const netting = new THREE.Mesh(net, new THREE.MeshStandardMaterial({ map: knots, transparent: true, alphaTest: .25, side: THREE.DoubleSide, roughness: .9, emissive: 0xffffff, emissiveMap: knots, emissiveIntensity: .15 })); netting.position.set(rimX, rimY - .008, cz); details.add(netting);
  // Мягкая защита на стене под щитом
  const pads = []; for (let i = 0; i < 6; i++) pads.push([W + .05, 1.08, cz - 2.55 + i * 1.02, 0, 1]);
  many(new RoundedBoxGeometry(.1, 1.9, 1, r + 1, .04), mat(0x3a72b8, { roughness: .55 }), pads, IN);

  /* ---------- мячи и стойка ---------- */
  const B = .122, ballM = new THREE.MeshStandardMaterial({ ...ballMaps(small), bumpScale: .9, roughness: .55 }), balls = [[-3.4, FLOOR + B, -51.6, .6, 1, undefined, .5, .3], [-9.3, FLOOR + B, -57.4, 2, 1, undefined, 1, .2], [1.1, FLOOR + B, -59.8, 4, 1, undefined, .2, 1]];
  const RX = .9, RZ = N + .42, rack = [], heavy = [];
  for (const s of [-1, 1]) for (const d of [-.2, .2]) rack.push([RX + s * .95, FLOOR + .04, RZ + d, RX + s * .95, 1.42, RZ + d]);
  for (const s of [-1, 1]) rack.push([RX + s * .95, 1.4, RZ - .2, RX + s * .95, 1.4, RZ + .2], [RX + s * .95, .18, RZ - .2, RX + s * .95, .18, RZ + .2]);
  for (const [n, y] of [.3, .76, 1.22].entries()) {
    for (const d of [-.085, .085]) rack.push([RX - .95, y, RZ + d, RX + .95, y, RZ + d]);
    for (let i = 0; i < (n ? 7 : 6); i++) n ? balls.push([RX - .78 + i * .26, y + .1, RZ, i * 2.1 + n, 1, undefined, i * 1.3, n]) : heavy.push([RX - .75 + i * .3, y + .118, RZ, i * 1.7, 1.25, undefined, i, 0]);
  }
  pipes(rack, .018, dark, { parent: details });
  many(new THREE.SphereGeometry(B, small ? 20 : 32, small ? 12 : 20), ballM, balls, IN);
  const med = shape('medball'); if (med) many(med.center(), skin('med', { roughness: .7 }), heavy, IN); else many(new THREE.SphereGeometry(.137, 20, 12), mat(0x9a6a44), heavy, IN);

  /* ---------- шведские стенки и гимнастические скамейки ---------- */
  const posts = [], rungs = [], units = [[14.2, 1], [15.2, 1], [16.2, 1], [17.2, 1], [18.2, 1], [19.2, 1], [20.2, 1], [-.5, -1], [-1.5, -1], [-2.5, -1], [-3.5, -1], [-4.5, -1]];
  for (const [x, s] of units) {
    const at = s > 0 ? N : S;
    for (const e of [-.47, .47]) posts.push([x + e, FLOOR + 1.35, at + s * .1, 0, [.05, 2.7, .14]]);
    posts.push([x, FLOOR + 2.68, at + s * .1, 0, [.99, .05, .15]]);
    for (let i = 0; i < 14; i++) { const y = .3 + i * .175 + (i === 13 ? .02 : 0), z = at + s * (i === 13 ? .19 : .12); rungs.push([x - .46, y, z, x + .46, y, z]); }
  }
  many(one, beech, posts, IN); pipes(rungs, .019, mat(0xe6bb80, { roughness: .4 }), { parent: details });
  const bench = [part(new RoundedBoxGeometry(3.4, .045, .25, r, .015), 0, .33, 0), part(cube(3.2, .1, .05), 0, .09, 0, .85)];
  for (const s of [-1.35, 0, 1.35]) bench.push(part(cube(.06, .25, .2), s, .18, 0, .8), part(cube(.07, .05, .34), s, .03, 0, .7));
  const seats = [[-4.6, FLOOR, N + .5, 0], [-8.6, FLOOR, N + .5, 0], [17.4, FLOOR, N + 1.15, 0], [7.4, FLOOR, S - .5, 0], [22.5, FLOOR, S - .5, 0]];
  many(mergeGeometries(bench), new THREE.MeshStandardMaterial({ color: 0xd9a566, roughness: .4, vertexColors: true }), seats, IN);

  /* ---------- канаты с матом ---------- */
  const twist = drawn(64, 64, (g, w) => { g.fillStyle = '#c9a56b'; g.fillRect(0, 0, w, w); g.strokeStyle = '#7a5a30'; g.lineWidth = 7; for (let i = -1; i < 3; i++) { g.beginPath(); g.moveTo(i * 32, w); g.lineTo(i * 32 + 32, 0); g.stroke(); } g.strokeStyle = 'rgba(255,238,200,.5)'; g.lineWidth = 4; for (let i = -1; i < 3; i++) { g.beginPath(); g.moveTo(i * 32 + 14, w); g.lineTo(i * 32 + 46, 0); g.stroke(); } });
  twist.wrapS = twist.wrapT = THREE.RepeatWrapping; twist.repeat.set(70, 2);
  const rx = beams.find((x) => x > 14), rope = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, h - .45, 0], [.01, 5, .01], [-.015, 2.6, 0], [.02, .75, -.01]].map((v) => new THREE.Vector3(...v))), 30, .027, 8), ropes = [-60.6, -58.6];
  many(rope, new THREE.MeshStandardMaterial({ map: twist, bumpMap: twist, roughness: .95 }), ropes.map((z, i) => [rx, 0, z, i * 2]), IN);
  many(new THREE.SphereGeometry(.055, 12, 8), mat(0x8a6a3c, { roughness: .95 }), ropes.map((z) => [rx, .74, z, 0, [1, 1.5, 1]]), IN);
  many(new THREE.CylinderGeometry(.05, .05, .16, 12), steel, ropes.map((z) => [rx, h - .48, z]));
  many(new RoundedBoxGeometry(1.9, .2, 3.9, r + 1, .05), mat(0x2b5f9e, { roughness: .6 }), [[rx, FLOOR + .1, -59.6]], IN);

  /* ---------- табло и часы ---------- */
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
  const digits = drawn(1024, 448, (g, w, k) => {
    g.fillStyle = '#14181b'; g.fillRect(0, 0, w, k);
    const digit = (n, x, y, s, c) => { const a = s * .5, t = s * .09, q = { a: [0, 0, a, 0], b: [a, 0, a, a], c: [a, a, a, s], d: [0, s, a, s], e: [0, a, 0, s], f: [0, 0, 0, a], g: [0, a, a, a] }; g.lineWidth = t; g.lineCap = 'round'; for (const [id, [p, o, u, v]] of Object.entries(q)) { g.strokeStyle = SEG[n].includes(id) ? c : '#23292d'; const dx = Math.sign(u - p) * t * .75, dy = Math.sign(v - o) * t * .75; g.beginPath(); g.moveTo(x + p + dx, y + o + dy); g.lineTo(x + u - dx, y + v - dy); g.stroke(); } };
    [1, 0, 0, 0].forEach((n, i) => digit(n, 322 + i * 92 + (i > 1 ? 44 : 0), 52, 128, '#ffb02e'));
    g.fillStyle = '#ffb02e'; for (const y of [94, 138]) { g.beginPath(); g.arc(514, y, 9, 0, 7); g.fill(); }
    for (const [x, c] of [[70, '#ff4630'], [774, '#ff4630']]) [0, 0].forEach((n, i) => digit(n, x + i * 124, 232, 170, c));
    digit(1, 480, 262, 110, '#47e07a'); g.strokeStyle = '#3a4247'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, k - 8);
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.18), new THREE.MeshStandardMaterial({ map: digits, roughness: .35, emissive: 0xffffff, emissiveMap: digits, emissiveIntensity: 1.5 }));
  screen.position.set(W + .125, 6.05, cz); screen.rotation.y = Math.PI / 2; details.add(screen);
  many(new RoundedBoxGeometry(.12, 1.28, 2.8, r, .03), dark, [[W + .06, 6.05, cz]], IN);
  many(shape('clock'), skin('clock', { roughness: .35 }), [[W + .002, 4.55, -60.9, Math.PI / 2, 1.7]]);

  /* ---------- баннеры и грамоты ---------- */
  const star = (g, x, y, s, a, b) => { g.save(); g.translate(x, y); g.fillStyle = a; for (let i = 0; i < 2; i++) { g.rotate(Math.PI / 4); g.fillRect(-s, -s, s * 2, s * 2); } g.fillStyle = b; g.beginPath(); g.arc(0, 0, s * .82, 0, 7); g.fill(); g.restore(); };
  const fit = (g, t, x, y, n, max, k = 900) => { g.font = font(n, k); const w = g.measureText(t).width; if (w > max) g.font = font(n * max / w, k); g.fillText(t, x, y); };
  const wide = (word, a, b) => drawn(1024, 224, (g, w, k) => {
    g.fillStyle = a; g.fillRect(0, 0, w, k); g.fillStyle = b; g.beginPath(); g.moveTo(0, 0); g.lineTo(270, 0); g.lineTo(190, k); g.lineTo(0, k); g.fill(); g.fillStyle = 'rgba(255,255,255,.14)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(w - 40 - i * 60, 0); g.lineTo(w - 20 - i * 60, 0); g.lineTo(w - 100 - i * 60, k); g.lineTo(w - 120 - i * 60, k); g.fill(); }
    star(g, 108, k / 2, 50, '#fff', a); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, '40', 108, k / 2 + 3, 50, 70); g.textAlign = 'left'; fit(g, word, 300, k / 2 + 6, 118, 660);
  });
  const tall = (word, a, b) => drawn(320, 704, (g, w, k) => {
    g.fillStyle = a; g.fillRect(0, 0, w, k); g.fillStyle = b; g.beginPath(); g.moveTo(0, k); g.lineTo(0, k - 190); g.lineTo(w, k - 300); g.lineTo(w, k); g.fill();
    star(g, w / 2, 140, 62, '#fff', a); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, '40', w / 2, 144, 62, 88); fit(g, '40-IDUM', w / 2, 284, 60, 262); g.save(); g.translate(w / 2, k - 96); fit(g, word, 0, 0, 54, 270); g.restore();
  });
  // Ткань чуть волнистая, висит на рейке
  const cloth = (w, H, map, x, y, z, ry) => {
    const g = new THREE.PlaneGeometry(w, H, 24, 4), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, .03 + Math.sin(P.getX(i) * 4.2 + x) * .012 * (1 - P.getY(i) / H)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, roughness: .85 })); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; details.add(m);
    const o = ry ? [0, 0, w / 2] : [w / 2, 0, 0], d = ry ? [.03, 0, 0] : [0, 0, .03]; rails.push(...[-1, 1].map((s) => [x + d[0] - o[0], y + s * H / 2, z + d[2] - o[2], x + d[0] + o[0], y + s * H / 2, z + d[2] + o[2]]));
  };
  const rails = [];
  cloth(4.6, 1, wide('TAEKVONDO', '#1d4f91', '#c43a33'), 8.7, 3.95, N, 0); cloth(4.6, 1, wide('BASKETBOL', '#d9622b', '#1d4f91'), -6.6, 3.5, N, 0);
  cloth(3.7, .81, wide('40-IDUM', '#1b7f80', '#1d4f91'), W, 4.55, -48.6, Math.PI / 2);
  cloth(1, 2.2, tall('FUTBOL', '#1b7f80', '#e8892f'), W, 3.75, -57.2, Math.PI / 2); cloth(1, 2.2, tall('BASKETBOL', '#d9622b', '#1d4f91'), W, 3.75, -58.9, Math.PI / 2);
  pipes(rails, .014, steel, { parent: details });
  const award = drawn(256, 352, (g, w, k) => {
    g.fillStyle = '#fbf5e3'; g.fillRect(0, 0, w, k); g.strokeStyle = '#c79a3b'; g.lineWidth = 9; g.strokeRect(13, 13, w - 26, k - 26); g.lineWidth = 2; g.strokeRect(25, 25, w - 50, k - 50);
    g.fillStyle = '#a3282c'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, 'FAXRIY YORLIQ', w / 2, 110, 34, 186); star(g, w / 2, 66, 15, '#c79a3b', '#fbf5e3');
    g.fillStyle = '#9c9484'; for (let i = 0; i < 6; i++) g.fillRect(50 + (i === 5 ? 34 : 0), 152 + i * 20, w - 100 - (i === 5 ? 68 : 0), 4); g.fillStyle = '#c43a33'; g.beginPath(); g.arc(188, 298, 19, 0, 7); g.fill(); g.fillStyle = '#4a4f58'; g.fillRect(52, 302, 74, 3);
  });
  const notes = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) notes.push([-.5 + i * .68, 2.75 + j * .82, N + .034]);
  many(one, mat(0x8a5a2e, { roughness: .45 }), notes.map(([x, y, z]) => [x, y, z - .018, 0, [.54, .72, .03]]), IN);
  many(new THREE.PlaneGeometry(.46, .64), new THREE.MeshStandardMaterial({ map: award, roughness: .3 }), notes.map(([x, y, z]) => [x, y, z, 0]));

  /* ---------- тхэквондо: мягкий мат и груши ---------- */
  const weave = drawn(256, 256, (g, w) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, w); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { g.fillStyle = (x + y) % 2 ? '#c4c4c4' : '#4c4c4c'; (x + y) % 2 ? g.fillRect(x * 8 + 1, y * 8 + 3, 6, 2) : g.fillRect(x * 8 + 3, y * 8 + 1, 2, 6); }
    g.strokeStyle = '#101010'; g.lineWidth = 5; g.strokeRect(0, 0, w, w);
  });
  const tone = drawn(256, 256, (g, w) => { g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, w, w); for (let i = 0; i < 900; i++) { const v = 205 + (i * 53 % 50); g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(i * 97 % w, i * 61 % w, 7, 2); } g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 3; g.strokeRect(0, 0, w, w); });
  // Края плит сцеплены зубцами, как у настоящего татами
  const T = (() => { const s = new THREE.Shape(), n = 8, d = .035, at = []; for (let f = 0; f < 4; f++) for (let i = 0; i < n; i++) { const a = [-.5 + i / n, -.5 + (i % 2 ? d : -d) / 2], b = [-.5 + (i + 1) / n, a[1]]; for (const [x, y] of [a, b]) { const c = [1, 0, -1, 0][f], q = [0, 1, 0, -1][f]; at.push([x * c - y * q, x * q + y * c]); } } at.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); const g = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) + .5, u.getY(i) + .5); return g.rotateX(-Math.PI / 2); })();
  const mats = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) mats.push([5.2 + i, FLOOR, -61.6 + j, 0, 1, i % 7 === 0 || j % 7 === 0 ? 0xd2473e : 0x3a74c4]);
  many(new THREE.BoxGeometry(7.95, .044, 7.95), mat(0x1a2a44), [[8.7, FLOOR + .022, -58.1]]);
  many(T, new THREE.MeshStandardMaterial({ map: tone, bumpMap: weave, bumpScale: 2.2, roughness: .82 }), mats, IN);
  const hide = drawn(256, 512, (g, w, k) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, k); for (let i = 0; i < 1400; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.5)'; g.fillRect(i * 89 % w, i * 151 % k, 9, 2); }
    g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, w, 34); g.fillRect(0, k - 34, w, 34); g.fillStyle = 'rgba(0,0,0,.28)'; for (const y of [170, 340]) g.fillRect(0, y, w, 5); g.fillRect(w / 2 - 2, 0, 4, k);
    g.fillStyle = '#f4f4f0'; g.fillRect(0, 230, w, 56);
  });
  const bagG = new THREE.LatheGeometry([[0, -.66], [.12, -.66], [.165, -.64], [.182, -.58], [.19, -.3], [.184, .1], [.18, .58], [.165, .64], [.12, .66], [0, .66]].map(([x, y]) => new THREE.Vector2(x, y)), small ? 18 : 32), bu = bagG.attributes.uv, bp = bagG.attributes.position; for (let i = 0; i < bu.count; i++) bu.setY(i, (bp.getY(i) + .66) / 1.32);
  const bags = [[5.7, 0xc4302b], [8.7, 0x2d3338], [11.7, 0x244f9a]], bz = N + .78, hooks = [], chains = [];
  for (const [x] of bags) { hooks.push([x, 2.62, N, x, 2.62, bz + .05], [x, 2.05, N, x, 2.62, bz - .2], [x, 1.95, N + .03, x, 2.75, N + .03]); chains.push([x, 2.6, bz, x, 2.36, bz]); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; chains.push([x, 2.36, bz, x + Math.cos(a) * .15, 2.06, bz + Math.sin(a) * .15]); } }
  many(bagG, new THREE.MeshStandardMaterial({ map: hide, roughness: .42 }), bags.map(([x, c], i) => [x, 1.4, bz, i * 1.1, 1, c]), IN); pipes(hooks, .028, dark, { parent: details }); pipes(chains, .008, steel, { parent: details });

  /* ---------- огнетушитель у входа и мягкие тени ---------- */
  many(shape('fire'), skin('fire', { roughness: .38 }), [[12.9, .72, S - .17, Math.PI, .95]], IN);
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), y = FLOOR + .01;
  const under = many(flat, soft(spot, .6), [...balls.slice(0, 3).map(([x, , z]) => [x, y, z, 0, [.42, 1, .42]]), ...balls.slice(0, 3).map(([x, , z]) => [x, y + .002, z, 0, [.22, 1, .22]]), [RX, y, RZ, 0, [2.5, 1, .9]], ...seats.map(([x, , z]) => [x, y, z, 0, [4.1, 1, .75]]), [8.7, y, -58.1, 0, [10.4, 1, 10.4]], [rx, y, -59.6, 0, [3, 1, 5.4]], ...bags.map(([x]) => [x, FLOOR + .058, bz, 0, [.9, 1, .9]])]);
  under.receiveShadow = false; under.renderOrder = 1;
  corners(W, E, N, S, FLOOR, h - .02, 1.5, 1.0);
  return { group: details, reflect };
}
