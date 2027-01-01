// Собирает деревья в один GLB: node src/trees.mjs выход.glb
// Ствол и ветки ели, дуба и цветущего дерева растит ez-tree (MIT), кроны тополя, туи и кустов расставляем сами.
// Запуск через esbuild, см. src/trees.sh
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { Tree } from 'ez-tree-src';

// node trees.mjs выход.glb lite: вдвое меньше листьев, но крупнее, для телефонов
const LITE = process.argv[3] === 'lite';
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
// Ячейки атласа 3 на 2: тополь, дуб, цветы / хвоя, ясень, туя
const CELL = { poplar: [0, 0], oak: [1, 0], bloom: [2, 0], pine: [0, 1], ash: [1, 1], thuja: [2, 1] };
const blank = () => ({ p: [], n: [], u: [], c: [], i: [] });
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Лист-карточка: основание, куда растёт, размер, нормаль наружу, яркость
function card(m, cell, at, dir, size, out, light, wide = 1) {
  const side = V(rnd() - .5, rnd() - .5, rnd() - .5).cross(dir).normalize().multiplyScalar(size * wide / 2), tip = dir.clone().normalize().multiplyScalar(size);
  const k = m.p.length / 3, [cx, cy] = CELL[cell];
  for (const [s, t] of [[-1, 1], [-1, 0], [1, 0], [1, 1]]) {
    const v = at.clone().addScaledVector(side, s).addScaledVector(tip, t);
    m.p.push(v.x, v.y, v.z); m.n.push(out.x, out.y, out.z); m.c.push(light, light, light);
    m.u.push((cx + .5 + s * .495) / 3, (cy + 1 - (.005 + t * .99)) / 2);
  }
  m.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
}
function stem(m, a, b, r0, r1, seg = 7) {
  const d = b.clone().sub(a), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), k = m.p.length / 3;
  for (const [o, r, v] of [[a, r0, 0], [b, r1, d.length() / 1.2]]) for (let j = 0; j <= seg; j++) {
    const n = V(Math.cos(j / seg * 6.2832), 0, Math.sin(j / seg * 6.2832)).applyQuaternion(q);
    m.p.push(o.x + n.x * r, o.y + n.y * r, o.z + n.z * r); m.n.push(n.x, n.y, n.z); m.u.push(j / seg, v); m.c.push(1, 1, 1);
  }
  for (let j = 0; j < seg; j++) m.i.push(k + j, k + j + seg + 1, k + j + 1, k + j + 1, k + j + seg + 1, k + j + seg + 2);
}
// Крона по силуэту: profile(t) даёт радиус на высоте t (0..1)
function crown(m, { cell, count, h, base, profile, size, lean, inner = .45, wide, cx = 0, cz = 0, up = 1 }) {
  if (LITE) { count = Math.round(count * .5); size *= 1.32; }
  let max = 0; for (let t = 0; t <= 1; t += .05) max = Math.max(max, profile(t));
  for (let i = 0; i < count;) {
    const t = rnd(), R = profile(t);
    if (rnd() * max > R + max * .12) continue;
    i++;
    const a = rnd() * 6.2832, q = inner + (1 - inner) * Math.sqrt(rnd()), o = V(Math.cos(a), 0, Math.sin(a));
    const s = size * (.75 + rnd() * .5), at = V(cx + o.x * R * q, base + t * h, cz + o.z * R * q);
    const dir = V(o.x * lean + (rnd() - .5) * .5, up, o.z * lean + (rnd() - .5) * .5);
    at.addScaledVector(dir.clone().normalize(), -s * .45);
    const out = V(o.x, .25 + (t - .4) * .9, o.z).normalize();
    card(m, cell, at, dir, s, out, (.42 + .58 * ((q - inner) / (1 - inner))) * (.78 + .22 * t), wide);
  }
}
// Дерево из ez-tree: масштаб до высоты h, нормали листвы от центра кроны
function grown(preset, cell, h, change) {
  const t = new Tree();
  t.loadPreset(preset); change(t.options); t.options.bark.textured = false;
  if (LITE) { const o = t.options; o.leaves.count = Math.round(o.leaves.count * .5); o.leaves.size *= 1.34; o.branch.segments[0] = 5; o.branch.segments[1] = 3; o.branch.sections[1] = Math.min(3, o.branch.sections[1]); }
  t.generate();
  const bark = blank(), leaf = blank(), { branches: b, leaves: l } = t;
  let top = 0; for (let i = 1; i < l.verts.length; i += 3) top = Math.max(top, l.verts[i]);
  const k = h / top;
  for (let i = 0; i < b.verts.length; i += 3) { bark.p.push(b.verts[i] * k, b.verts[i + 1] * k, b.verts[i + 2] * k); bark.c.push(1, 1, 1); }
  bark.n.push(...b.normals); bark.i.push(...b.indices);
  for (let i = 0; i < b.uvs.length; i += 2) bark.u.push(b.uvs[i], b.verts[i / 2 * 3 + 1] * k / 1.2);
  const box = new THREE.Box3().setFromArray(l.verts.map((v) => v * k)), c = box.getCenter(V()), s = box.getSize(V()).multiplyScalar(.5);
  const spruce = cell === 'pine', [cx, cy] = CELL[cell];
  for (let i = 0; i < l.verts.length; i += 12) {
    const q = [0, 3, 6, 9].map((j) => V(l.verts[i + j] * k, l.verts[i + j + 1] * k, l.verts[i + j + 2] * k));
    const mid = q[0].clone().add(q[2]).multiplyScalar(.5), d = mid.clone().sub(c).divide(s), n0 = leaf.p.length / 3;
    const R = spruce ? Math.max(.25, s.x * (1 - mid.y / h)) : 1, far = spruce ? Math.hypot(mid.x, mid.z) / R : d.length();
    const light = Math.min(1, .38 + .62 * Math.min(1, far) ** 1.5) * (.82 + .18 * Math.min(1, mid.y / h));
    const out = spruce ? V(mid.x, R * .55, mid.z).normalize() : d.clone().add(V(0, .25, 0)).normalize();
    q.forEach((v, j) => { leaf.p.push(v.x, v.y, v.z); leaf.n.push(out.x, out.y, out.z); leaf.c.push(light, light, light); leaf.u.push((cx + .005 + l.uvs[(i / 12 * 4 + j) * 2] * .99) / 3, (cy + .995 - l.uvs[(i / 12 * 4 + j) * 2 + 1] * .99) / 2); });
    leaf.i.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3);
  }
  return [bark, leaf];
}

const out = {};
{ // пирамидальный тополь, 14 м
  const bark = blank(), leaf = blank();
  stem(bark, V(0, 0, 0), V(0, 5, 0), .24, .17); stem(bark, V(0, 5, 0), V(0, 12.5, 0), .17, .03);
  for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 1.3 + i * .55; stem(bark, V(0, y, 0), V(Math.cos(a) * .8, y + 2.6, Math.sin(a) * .8), .05, .012, 4); }
  crown(leaf, { cell: 'poplar', count: 620, h: 12.4, base: 1.5, size: 1.55, lean: .28, inner: .3, profile: (t) => 1.25 * Math.min(1, (t / .28 + .25)) * (1 - t ** 2.6) ** .7 + .06 });
  out.poplar = [bark, leaf];
}
out.spruce = grown('Pine Medium', 'pine', 9, (o) => {
  Object.assign(o.branch.children, { 0: 64 }); Object.assign(o.branch.start, { 1: .07 }); Object.assign(o.branch.angle, { 1: 102 });
  o.branch.length[1] = 17; o.branch.sections[1] = 4; o.branch.segments[1] = 3; o.branch.sections[0] = 8; o.leaves.count = 13; o.leaves.size = 4.6; o.leaves.start = .05; o.leaves.angle = 42; o.leaves.billboard = 'single';
});
const broad = (s, leaves, size) => (o) => {
  o.seed = s; o.branch.levels = 2;
  Object.assign(o.branch.sections, { 0: 7, 1: 5, 2: 3 }); Object.assign(o.branch.segments, { 0: 7, 1: 5, 2: 3 });
  Object.assign(o.branch.children, { 0: 9, 1: 6 }); o.leaves.count = leaves; o.leaves.size = size; o.leaves.billboard = 'single'; o.leaves.angle = 45; o.leaves.start = .1;
};
out.tree = grown('Oak Medium', 'oak', 6, broad(11, 13, 7));
out.bloom = grown('Oak Medium', 'bloom', 5.2, broad(29, 14, 6.4));
{ // туя, 4 м
  const bark = blank(), leaf = blank();
  stem(bark, V(0, 0, 0), V(0, 3, 0), .09, .02, 5);
  crown(leaf, { cell: 'thuja', count: 560, h: 3.85, base: .22, size: .62, lean: .32, inner: .5, profile: (t) => .78 * Math.min(1, t / .16 + .55) * (1 - t ** 1.7) ** .85 + .03 });
  out.thuja = [bark, leaf];
}
{ // олеандр, 2.2 м: листья и грозди цветов
  const bark = blank(), leaf = blank();
  for (let i = 0; i < 9; i++) { const a = i * .7; stem(bark, V(Math.cos(a) * .12, 0, Math.sin(a) * .12), V(Math.cos(a) * .7, 1.2 + (i % 3) * .25, Math.sin(a) * .7), .025, .01, 4); }
  crown(leaf, { cell: 'ash', count: 420, h: 1.85, base: .22, size: .68, lean: .7, inner: .35, profile: (t) => 1.1 * Math.sin(Math.PI * Math.min(1, t * .78 + .2)) ** .7 });
  out.oleander = [bark, leaf];
  const f = blank();
  crown(f, { cell: 'bloom', count: 46, h: 1.6, base: .55, size: .34, lean: .8, inner: .96, profile: (t) => 1.12 * Math.sin(Math.PI * Math.min(1, t * .72 + .28)) ** .7 });
  out.oleanderFlowers = [null, f];
}
{ // самшит в вазе
  const leaf = blank();
  crown(leaf, { cell: 'ash', count: 150, h: .72, base: .04, size: .3, lean: .9, inner: .5, up: .7, profile: (t) => .42 * Math.sin(Math.PI * Math.min(1, t * .86 + .1)) ** .6 });
  out.box = [null, leaf];
}

// ---- запись GLB: координаты 16 бит, нормали 8 бит (KHR_mesh_quantization)
const chunks = [], views = [], acc = [], meshes = [], nodes = [];
let size = 0;
function put(typed, target, a) {
  const b = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength), pad = (4 - b.length % 4) % 4;
  views.push({ buffer: 0, byteOffset: size, byteLength: b.length, target, ...(a.stride && { byteStride: a.stride }) });
  const { stride, ...rest } = a; acc.push({ bufferView: views.length - 1, ...rest });
  chunks.push(b, Buffer.alloc(pad)); size += b.length + pad;
  return acc.length - 1;
}
for (const [name, parts] of Object.entries(out)) {
  const all = parts.filter(Boolean), m = Math.max(...all.map((g) => g.p.reduce((a, v) => Math.max(a, Math.abs(v)), 0)));
  const primitives = []; let tri = 0;
  parts.forEach((g, part) => {
    if (!g) return;
    const n = g.p.length / 3, pos = new Int16Array(n * 4), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), uv = part ? new Uint16Array(n * 2) : new Float32Array(n * 2);
    const min = [9, 9, 9], max = [-9, -9, -9];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 3; j++) { const v = Math.round(g.p[i * 3 + j] / m * 32767); pos[i * 4 + j] = v; min[j] = Math.min(min[j], v / 32767); max[j] = Math.max(max[j], v / 32767); nor[i * 4 + j] = Math.round(g.n[i * 3 + j] * 127); col[i * 4 + j] = Math.round(g.c[i * 3 + j] * 255); }
      col[i * 4 + 3] = 255;
      for (let j = 0; j < 2; j++) uv[i * 2 + j] = part ? Math.round(g.u[i * 2 + j] * 65535) : g.u[i * 2 + j];
    }
    if (n > 65535) throw Error(name + ': слишком много вершин');
    tri += g.i.length / 3;
    primitives.push({ material: part, indices: put(new Uint16Array(g.i), 34963, { componentType: 5123, count: g.i.length, type: 'SCALAR' }), attributes: {
      POSITION: put(pos, 34962, { componentType: 5122, normalized: true, count: n, type: 'VEC3', stride: 8, min, max }),
      NORMAL: put(nor, 34962, { componentType: 5120, normalized: true, count: n, type: 'VEC3', stride: 4 }),
      COLOR_0: put(col, 34962, { componentType: 5121, normalized: true, count: n, type: 'VEC4' }),
      TEXCOORD_0: part ? put(uv, 34962, { componentType: 5123, normalized: true, count: n, type: 'VEC2' }) : put(uv, 34962, { componentType: 5126, count: n, type: 'VEC2' }) } });
  });
  meshes.push({ name, primitives }); nodes.push({ name, mesh: meshes.length - 1, scale: [m, m, m] });
  console.log(name, tri, 'треугольников');
}
const json = { asset: { version: '2.0', generator: 'school40 trees.mjs, ez-tree' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials: [{ name: 'bark' }, { name: 'leaves', alphaMode: 'MASK', alphaCutoff: .4, doubleSided: true }], accessors: acc, bufferViews: views, buffers: [{ byteLength: size }] };
let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]);
const head = Buffer.alloc(20), bin = Buffer.alloc(8);
head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + js.length + size, 8); head.writeUInt32LE(js.length, 12); head.write('JSON', 16);
bin.writeUInt32LE(size, 0); bin.write('BIN\0', 4);
writeFileSync(process.argv[2], Buffer.concat([head, js, bin, ...chunks]));
console.log('GLB', Math.round((28 + js.length + size) / 1024), 'КБ');
