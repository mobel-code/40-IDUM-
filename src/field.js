// Футбольное поле с воротами, забором и трибунами и дома на фоне. Повторы рисуются через InstancedMesh
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { interior } from './interior.js';
import { patches } from './fast.js';

const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// Чёрно-белый мяч: 12 пятиугольников и 20 шестиугольников, швы тёмные и вдавленные
function ballMaps(small) {
  const f = (1 + Math.sqrt(5)) / 2, V = [], F = [];
  for (const a of [-1, 1]) for (const b of [-f, f]) V.push([0, a, b], [a, b, 0], [b, 0, a]);
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) {
    const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 2.1;
    if (d(V[i], V[j]) && d(V[j], V[k]) && d(V[i], V[k])) F.push([0, 1, 2].map((n) => V[i][n] + V[j][n] + V[k][n]));
  }
  // Плоскости граней усечённого икосаэдра: какая грань ближе, та и видна
  const unit = (v, h, pent) => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l, h, pent]; };
  const P = [...V.map((v) => unit(v, 1.0265, 1)), ...F.map((v) => unit(v, 1, 0))];
  const w = small ? 256 : 512, h = w / 2, paint = document.createElement('canvas'), bump = document.createElement('canvas');
  paint.width = bump.width = w; paint.height = bump.height = h;
  const A = paint.getContext('2d'), B = bump.getContext('2d'), a = A.createImageData(w, h), b = B.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = (y + .5) / h * Math.PI, u = (x + .5) / w * Math.PI * 2, X = -Math.cos(u) * Math.sin(t), Y = Math.cos(t), Z = Math.sin(u) * Math.sin(t);
    let m = -9, n = -9, pent = 0;
    for (const p of P) { const d = (X * p[0] + Y * p[1] + Z * p[2]) / p[3]; if (d > m) { n = m; m = d; pent = p[4]; } else if (d > n) n = d; }
    const seam = Math.min(1, (m - n) / .016), c = (pent ? 24 : 240) * (.45 + .55 * seam), o = (y * w + x) * 4;
    a.data.set([c, c, c, 255], o); const e = 90 + 165 * Math.sqrt(seam); b.data.set([e, e, e, 255], o);
  }
  A.putImageData(a, 0, 0); B.putImageData(b, 0, 0);
  const map = new THREE.CanvasTexture(paint), bumpMap = new THREE.CanvasTexture(bump); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return { map, bumpMap };
}

export function football({ scene, box, drawn, mat, C, small, lawn }) {
  const { details, many, part, cube, soft, spot, pipes } = interior({ scene, box, mat, drawn, small });
  const rnd = random(23), span = (a, b) => a + rnd() * (b - a);
  const px = -46, pz = -50, HX = 18, HZ = 12.5, GROUND = -.05;   // центр и полуразмеры разметки
  const white = mat(0xffffff, { roughness: .35, emissive: 0xffffff, emissiveIntensity: .16 }), metal = mat(0x8f999e, { roughness: .4, metalness: .7 }), green = mat(0x2f6b4f, { roughness: .5, metalness: .3 });

  /* ---------- трава поля: полосы, разметка, вытоптанные места, мягкий край ---------- */
  const PW = 46, PH = 35, K = small ? 1024 : 2048, k = K / PW, KH = Math.round(PH * k);
  const X = (x) => (x - px + PW / 2) * k, Z = (z) => (z - pz + PH / 2) * k;
  // Цвет полосы стрижки
  const band = (x) => (Math.floor((x - px + HX) / 3) % 2 ? 1 : 0);
  const tint = document.createElement('canvas'); tint.width = K; tint.height = KH;
  {
    const g = tint.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#56803a'; g.fillRect(0, 0, K, KH);
    for (let x = -HX - 3; x < HX + 3; x += 3) { const c = g.createLinearGradient(X(px + x), 0, X(px + x + 3), 0), d = band(px + x + .1); c.addColorStop(0, d ? '#4f7c35' : '#659446'); c.addColorStop(.08, d ? '#4b7832' : '#6b9a4a'); c.addColorStop(.92, d ? '#4b7832' : '#6b9a4a'); c.addColorStop(1, d ? '#4f7c35' : '#659446'); g.fillStyle = c; g.fillRect(X(px + x), 0, 3 * k + 1, KH); }
    const blob = (x, z, r, c, a, s = 1) => { g.save(); g.translate(X(x), Z(z)); g.scale(s, 1); const q = g.createRadialGradient(0, 0, 0, 0, 0, r * k); q.addColorStop(0, c + a + ')'); q.addColorStop(1, c + '0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r * k, 0, 7); g.fill(); g.restore(); };
    for (let i = 0; i < 260; i++) blob(px + span(-22, 22), pz + span(-16, 16), span(.5, 2.4), rnd() < .5 ? 'rgba(128,140,58,' : 'rgba(40,82,34,', span(.1, .26), span(.6, 1.6));
    // Вытоптано у ворот, в центре и вдоль края
    const SOIL = 'rgba(138,108,72,';
    for (const s of [-1, 1]) for (let i = 0; i < 26; i++) blob(px + s * (HX - Math.abs(span(0, 1.6)) + .3), pz + span(-2.3, 2.3), span(.3, .9), SOIL, span(.16, .42), .8);
    for (let i = 0; i < 16; i++) blob(px + span(-.9, .9), pz + span(-.9, .9), span(.2, .6), SOIL, span(.12, .3));
    for (let i = 0; i < 620; i++) { const e = rnd() * 4 | 0, a = span(-1, 1), o = span(1.1, 3.2); blob(e < 2 ? px + a * (HX + 2) : px + (e === 2 ? -1 : 1) * (HX + o), e < 2 ? pz + (e ? 1 : -1) * (HZ + o) : pz + a * (HZ + 2), span(.3, 1.1), SOIL, span(.1, .34), span(.7, 1.5)); }
    // Разметка мелом: чуть неровная
    g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = .12 * k;
    g.strokeRect(X(px - HX), Z(pz - HZ), HX * 2 * k, HZ * 2 * k);
    g.beginPath(); g.moveTo(X(px), Z(pz - HZ)); g.lineTo(X(px), Z(pz + HZ)); g.stroke();
    g.beginPath(); g.arc(X(px), Z(pz), 3.6 * k, 0, 7); g.stroke(); g.beginPath(); g.arc(X(px), Z(pz), .16 * k, 0, 7); g.fill();
    for (const s of [-1, 1]) {
      const e = px + s * HX, r = (d, w) => g.strokeRect(Math.min(X(e), X(e - s * d)), Z(pz - w), d * k, w * 2 * k);
      r(5.6, 6.6); r(2.2, 3.9);
      g.beginPath(); g.arc(X(e - s * 4), Z(pz), .13 * k, 0, 7); g.fill();
      g.save(); g.beginPath(); g.rect(s > 0 ? X(e - 12) : X(e + 5.6), 0, 6.4 * k, KH); g.clip(); g.beginPath(); g.arc(X(e - s * 4), Z(pz), 3 * k, 0, 7); g.stroke(); g.restore();
      for (const t of [-1, 1]) { g.save(); g.beginPath(); g.rect(X(px - HX), Z(pz - HZ), HX * 2 * k, HZ * 2 * k); g.clip(); g.beginPath(); g.arc(X(e), Z(pz + t * HZ), .8 * k, 0, 7); g.stroke(); g.restore(); }
    }
    // Край растворяется в земле неровно
    const px4 = g.getImageData(0, 0, K, KH), d = px4.data, wave = (a) => Math.sin(a * .9) * .5 + Math.sin(a * 2.3 + 1) * .3 + Math.sin(a * 5.1 + 2) * .16;
    for (let y = 0; y < KH; y++) for (let x = 0; x < K; x++) {
      const wx = (x + .5) / k, wz = (y + .5) / k, ex = Math.min(wx, PW - wx) + wave(wz) * .5, ez = Math.min(wz, PH - wz) + wave(wx + 7) * .5, e = Math.min(ex, ez);
      if (e < 3.6) { const t = Math.max(0, Math.min(1, (e - .5) / 2.8)); d[(y * K + x) * 4 + 3] = Math.max(1, 255 * t * t * (3 - 2 * t)); }
    }
    g.putImageData(px4, 0, 0);
  }
  const marks = new THREE.CanvasTexture(tint); marks.colorSpace = THREE.SRGBColorSpace; marks.anisotropy = small ? 4 : 8;
  // Рисунок травинок берём с фотографии газона, цвет и разметку с холста
  const turf = new THREE.MeshStandardMaterial({ map: lawn.map, normalMap: lawn.normalMap, roughnessMap: lawn.roughnessMap, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  turf.normalScale.setScalar(1.3);
  turf.onBeforeCompile = (sh) => {
    sh.uniforms.marks = { value: marks };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMark;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMark = uv / vec2(${PW}., ${PH}.);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMark; uniform sampler2D marks;').replace('#include <map_fragment>', `
      vec4 mk = texture2D(marks, vMark);
      ${lawn.map ? 'float blades = dot(mix(texture2D(map, vMapUv).rgb, texture2D(map, vMapUv * .37 + .2).rgb, .35), vec3(.333)) / .16;' : 'float blades = 1.;'}
      float chalk = smoothstep(.45, .85, min(mk.r, min(mk.g, mk.b)));
      diffuseColor = vec4(mk.rgb * mix(clamp(blades, .35, 1.9), 1., chalk * .6) * mix(1.25, .9, chalk), mk.a);`);
  };
  const pg = new THREE.PlaneGeometry(PW, PH), uv = pg.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * PW, uv.getY(i) * PH);
  const pitch = new THREE.Mesh(pg, turf); pitch.rotation.x = -Math.PI / 2; pitch.position.set(px, GROUND + .012, pz); pitch.receiveShadow = true; scene.add(pitch);

  /* ---------- объёмная трава ---------- */
  const px1 = tint.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, K, KH).data, c = new THREE.Color();
  function tuft(n, r, w) {
    const v = [], ix = [];
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, d = r * (.3 + .7 * ((i * 7 % n) / n)), x = Math.cos(a) * d, z = Math.sin(a) * d, lean = .55 + .5 * ((i * 3 % n) / n), tx = Math.cos(a + 1.5) * w, tz = Math.sin(a + 1.5) * w, h = .7 + .3 * ((i * 5 % n) / n), j = v.length / 3;
      v.push(x - tx, 0, z - tz, x + tx, 0, z + tz, x + Math.cos(a) * r * lean * .5 + tx * .6, h * .6, z + Math.sin(a) * r * lean * .5 + tz * .6, x + Math.cos(a) * r * lean * 1.3, h, z + Math.sin(a) * r * lean * 1.3);
      ix.push(j, j + 1, j + 2, j, j + 2, j + 3);
    }
    const g = new THREE.BufferGeometry(), N = new Float32Array(v.length), co = new Float32Array(v.length);
    for (let i = 0; i < v.length; i += 3) { N[i + 1] = 1; const s = .6 + .6 * v[i + 1]; co[i] = co[i + 1] = co[i + 2] = s; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(co, 3)); g.setIndex(ix);
    return g;
  }
  const blade = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide, envMapIntensity: .8 });
  // Нормаль вверх с обеих сторон травинки: трава освещена как газон, без чёрных изнанок
  blade.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
  const near = [], wild = [], full = small ? 3500 : 17000;
  while (near.length < full) {
    // Гуще там, где ближе камера
    const x = px + HX + 2 - (rnd() ** 1.35) * (HX * 2 + 4), z = pz + span(-HZ - 2, HZ + 2), o = ((Z(z) | 0) * K + (X(x) | 0)) * 4;
    if (px1[o + 3] < 120 || px1[o] > 200 || (px1[o] > px1[o + 1] && rnd() < .8)) { near.skip = (near.skip || 0) + 1; if (near.skip > full * 3) break; continue; }
    c.setRGB(px1[o] / 255, px1[o + 1] / 255, px1[o + 2] / 255, THREE.SRGBColorSpace).multiplyScalar(span(1.05, 1.5));
    near.push([x, GROUND, z, rnd() * 6.28, [1, span(.035, .06), 1], c.getHex(THREE.SRGBColorSpace)]);
  }
  const lawns = [patches(many(tuft(small ? 4 : 6, .055, .009), blade, near))];
  for (let i = 0; i < (small ? 1200 : 11000); i++) {
    // Нестриженая трава вдоль забора и за воротами у спортзала
    const side = rnd(); let x, z;
    if (side < .45) { x = span(-23.8, -14.5); z = span(-60, -40); } else if (side < .75) { x = span(-69, -25); z = rnd() < .5 ? span(-70, -66) : span(-35.4, -33.4); } else { x = rnd() < .5 ? span(-69, -67) : span(-25.4, -23.2); z = span(-69, -33.5); }
    if (Math.hypot(x + 20, z + 42) < .6 || (z > -36 && x > -29.5)) continue;
    wild.push([x, GROUND, z, rnd() * 6.28, [1, rnd() < .06 ? span(.14, .2) : span(.05, .11), 1], [0x7d9a48, 0x6f9040, 0x8c9a4e, 0x65873c][i % 4], span(-.1, .1)]);
  }
  lawns.push(patches(many(tuft(small ? 5 : 7, .085, .008), blade, wild)));
  details.userData.near = (p) => lawns.forEach((f) => f(p, details.userData.lean ? .4 : 1));

  /* ---------- ворота: круглые штанги и сетка ---------- */
  const mesh = drawn(256, 256, (g, w) => {
    g.clearRect(0, 0, w, w); g.strokeStyle = '#fff'; g.lineWidth = 7;
    for (let i = 0; i < 4; i++) { const p = i * 64 + 32; for (const s of [0, 1]) { g.beginPath(); for (let t = 0; t <= w; t += 16) { const o = Math.sin(t / 64 * Math.PI * 2) * 2; s ? g.lineTo(p + o, t) : g.lineTo(t, p + o); } g.stroke(); } for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(p, j * 64 + 32, 6, 0, 7); g.fillStyle = '#fff'; g.fill(); } }
  });
  mesh.wrapS = mesh.wrapT = THREE.RepeatWrapping;
  const net = new THREE.MeshStandardMaterial({ map: mesh, color: 0xffffff, transparent: true, opacity: .92, side: THREE.DoubleSide, depthWrite: false, roughness: .9, emissive: 0xffffff, emissiveMap: mesh, emissiveIntensity: .12 });
  const GW = 2.6, GH = 2.44, posts = [], thin = [];
  // Полотно сетки по четырём углам, чуть провисает. 1 клетка: 12 см
  function sheet(a, b, cc, d, sag) {
    const nx = 10, ny = 8, v = [], u = [], ix = [], w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const s = i / nx, t = j / ny, f = Math.sin(s * Math.PI) * Math.sin(t * Math.PI);
      for (let n = 0; n < 3; n++) v.push((a[n] * (1 - s) + b[n] * s) * (1 - t) + (d[n] * (1 - s) + cc[n] * s) * t + sag[n] * f);
      u.push(s * w / .48, t * h / .48); if (i < nx && j < ny) { const o = j * (nx + 1) + i; ix.push(o, o + 1, o + nx + 2, o, o + nx + 2, o + nx + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  const nets = [];
  for (const s of [-1, 1]) {
    const x = px + s * HX, t = x + s * .75, b = x + s * 1.75, lo = GROUND;
    for (const z of [pz - GW, pz + GW]) {
      posts.push([x, lo, z, x, GH, z]);
      thin.push([x, GH, z, t, GH, z], [t, GH, z, b, lo + .03, z], [x, lo + .03, z, b, lo + .03, z]);
    }
    posts.push([x, GH, pz - GW - .06, x, GH, pz + GW + .06]);
    thin.push([b, lo + .03, pz - GW, b, lo + .03, pz + GW], [t, GH, pz - GW, t, GH, pz + GW]);
    const P = (X, Y, z) => [X, Y, pz + z];
    nets.push(sheet(P(b, lo, -GW), P(b, lo, GW), P(t, GH, GW), P(t, GH, -GW), [s * .22, -.05, 0]), sheet(P(x, GH, -GW), P(x, GH, GW), P(t, GH, GW), P(t, GH, -GW), [0, -.12, 0]));
    for (const e of [-GW, GW]) nets.push(sheet(P(x, lo, e), P(b, lo, e), P(t, GH, e), P(x, GH, e), [0, 0, Math.sign(e) * .1]));
  }
  pipes(posts, .06, white); pipes(thin, .022, white);
  const netting = new THREE.Mesh(mergeGeometries(nets), net); netting.renderOrder = 2; netting.receiveShadow = true; scene.add(netting);

  /* ---------- мяч ---------- */
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.14, 32, 20), new THREE.MeshStandardMaterial({ ...ballMaps(small), bumpScale: 1.2, roughness: .38 }));
  ball.position.set(-32.6, GROUND + .155, -45.4); ball.rotation.set(.5, .8, .3); ball.castShadow = true; scene.add(ball);

  /* ---------- угловые флажки ---------- */
  const poles = [], cloth = new THREE.PlaneGeometry(.46, .32, 8, 3), cp = cloth.attributes.position;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i) + .23; cp.setXYZ(i, x, cp.getY(i) * (1 - x * 1.25), Math.sin(x * 15) * .03); }
  cloth.computeVertexNormals();
  const corners = [-1, 1].flatMap((a) => [-1, 1].map((b) => [px + a * HX, pz + b * HZ]));
  for (const [x, z] of corners) poles.push([x, GROUND, z, x, 1.5, z]);
  pipes(poles, .018, white);
  many(cloth, new THREE.MeshStandardMaterial({ color: 0xf0812a, roughness: .8, side: THREE.DoubleSide }), corners.map(([x, z], i) => [x, 1.32, z, .5 + i * .12]), { shadow: true, parent: scene });

  /* ---------- забор из сетки-рабицы ---------- */
  const FX = [-69, -23.6], FZ = [-70, -33.4], FH = 2.3, fp = [], rail = [], link = [];
  const wire = drawn(128, 128, (g, w) => { g.clearRect(0, 0, w, w); g.strokeStyle = '#dfe6e4'; g.lineWidth = 5; for (let i = -2; i < 4; i++) for (const s of [1, -1]) { g.beginPath(); g.moveTo(i * 64, s > 0 ? 0 : w); g.lineTo(i * 64 + w, s > 0 ? w : 0); g.stroke(); } });
  wire.wrapS = wire.wrapT = THREE.RepeatWrapping;
  // Сторона забора с проходом [от, до]
  function run(along, fixed, a, b, gap) {
    for (const [p, q2] of gap ? [[a, gap[0]], [gap[1], b]] : [[a, b]]) {
      const n = Math.max(1, Math.round((q2 - p) / 3)), at = (t, y) => (along === 'x' ? [t, y, fixed] : [fixed, y, t]);
      for (let i = 0; i <= n; i++) fp.push([...at(p + (q2 - p) * i / n, GROUND), ...at(p + (q2 - p) * i / n, FH + .08)]);
      for (const y of [.08, FH]) rail.push([...at(p, y), ...at(q2, y)]);
      const g = new THREE.PlaneGeometry(q2 - p, FH - .08), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * (q2 - p) / .24, u.getY(i) * FH / .24);
      if (along === 'z') g.rotateY(Math.PI / 2); g.translate(...at((p + q2) / 2, FH / 2 + .04)); link.push(g);
    }
  }
  run('x', FZ[0], ...FX); run('x', FZ[1], ...FX, [-29.4, -25]); run('z', FX[0], ...FZ); run('z', FX[1], ...FZ, [-53.4, -44.6]);
  pipes(fp, .038, green); pipes(rail, .024, green);
  const fence = new THREE.Mesh(mergeGeometries(link), new THREE.MeshStandardMaterial({ map: wire, color: 0x8fa79a, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false, roughness: .6 })); fence.renderOrder = 3; scene.add(fence);

  /* ---------- трибуны ---------- */
  const r = small ? 1 : 2, seats = [], steps = [], frame = [], backs = [];
  const SEAT = mergeGeometries([part(new RoundedBoxGeometry(.43, .05, .4, r, .02), 0, .4, 0), part(new RoundedBoxGeometry(.43, .34, .045, r, .02), 0, .58, -.2, .92, -.14), part(cube(.06, .38, .06), 0, .2, -.05, .35)]);
  for (const cx of [-55, -46, -37]) {
    for (let row = 0; row < 3; row++) {
      const y = .34 + row * .38, z = -65.7 - row * .82;
      steps.push([cx, y - .03, z, 0, [7.4, .06, .8]], [cx, y / 2 - .03, z + .39, 0, [7.4, y - .04, .03]]);
      for (let i = 0; i < 13; i++) { const at = (i - 6) * .55; if (Math.abs(at) < .3) continue; seats.push([cx + at, y, z - .08, 0, 1, [0x1f4e9e, 0xf1f3f2, 0x1b8585][(row + (Math.abs(i - 6) > 3 ? 1 : 0)) % 3]]); }
    }
    for (const s of [-3.68, 3.68]) { frame.push([cx + s, GROUND, -67.72, cx + s, 2.1, -67.72], [cx + s, GROUND, -65.3, cx + s, 1.25, -65.3], [cx + s, 2.1, -67.72, cx + s, 1.25, -65.3], [cx + s, 1.15, -67.72, cx + s, .35, -65.3]); }
    for (const y of [1.6, 2.1]) frame.push([cx - 3.68, y, -67.72, cx + 3.68, y, -67.72]);
    backs.push([cx, .55, -67.7, 0, [7.36, 1.05, .03]]);
  }
  many(SEAT, new THREE.MeshStandardMaterial({ roughness: .42, vertexColors: true }), seats, { shadow: true, parent: scene });
  many(cube(1, 1, 1), mat(0x9aa3a6, { roughness: .6, metalness: .3 }), [...steps, ...backs], { shadow: true, parent: scene });
  pipes(frame, .026, metal);

  /* ---------- скамейки ---------- */
  const slats = [], legs = [];
  for (let i = 0; i < 3; i++) slats.push(part(new RoundedBoxGeometry(2.2, .04, .12, r, .014), 0, .46, (i - 1) * .135));
  for (let i = 0; i < 2; i++) slats.push(part(new RoundedBoxGeometry(2.2, .12, .035, r, .014), 0, .66 + i * .17, -.235 - i * .03, .95, -.16));
  for (const s of [-.85, .85]) legs.push(part(cube(.05, .46, .05), s, .22, .15), part(cube(.05, .95, .05), s, .46, -.2, 1, -.12), part(cube(.05, .04, .4), s, .43, -.02));
  const benches = [[-52, GROUND, -35.6, Math.PI], [-46, GROUND, -35.6, Math.PI], [-40, GROUND, -35.6, Math.PI], [-25.2, GROUND, -58, -Math.PI / 2], [-25.2, GROUND, -40.5, -Math.PI / 2]];
  many(mergeGeometries(slats), mat(0xb9793f, { roughness: .6 }), benches, { shadow: true, parent: scene }); many(mergeGeometries(legs), mat(0x2f3a40, { roughness: .45, metalness: .6 }), benches, { shadow: true, parent: scene });

  /* ---------- мягкие тени у земли ---------- */
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), low = GROUND + .03;
  const under = many(flat, soft(spot, .55), [[ball.position.x, low, ball.position.z, 0, [.5, 1, .5]], [ball.position.x, low + .004, ball.position.z, 0, [.3, 1, .3]], ...benches.map(([x, , z, a]) => [x, low, z, a, [2.9, 1, 1]]), ...[-55, -46, -37].map((x) => [x, low, -66.6, 0, [9, 1, 3.6]]), ...posts.filter((p) => p[1] < 0).map((p) => [p[0], low, p[2], 0, [.5, 1, .5]])]);
  under.receiveShadow = false; under.renderOrder = 1;
  return details;
}

// Дома посёлка: штукатурка разных цветов, скатные крыши, окна, двери и заборы. list: [x, z, ширина, высота, глубина]
export function village({ scene, box, drawn, mat, small, list }) {
  const { many } = interior({ scene, box, mat, drawn, small });
  const rnd = random(77), span = (a, b) => a + rnd() * (b - a), pick = (l) => l[Math.floor(rnd() * l.length)];
  const cube = new THREE.BoxGeometry(1, 1, 1), ON = { parent: scene }, hit = (a, b, m) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + m;
  // Дома, которые стояли друг в друге, оставляем по одному
  const homes = [];
  for (const [x, z, w, h, d] of list) { const o = { x, z, w, d, h: h > 5.4 ? 6 : 3.3, two: h > 5.4 }; if (!homes.some((b) => hit(o, b, 1.6))) homes.push(o); }
  const WALLS = [0xf2e3c6, 0xe9c9a0, 0xdfe6dc, 0xf3ede2, 0xe8b894, 0xcfdde4, 0xf0d79a, 0xd9c7b4], ROOFS = [0x9c4a34, 0x7a3b30, 0x3f6b52, 0x5b6670, 0x8a5a3c, 0x2f5877], FENCE = [0xd8c3a0, 0xb7a58a, 0x3f7a5c, 0x8c4a38, 0x4a6a86, 0xe6ddcc];
  const body = [], plinth = [], slope = [], gable = [], panes = [], doors = [], canopy = [], chimney = [], fence = [], gates = [], posts = [];
  for (const o of homes) {
    const { x, z, w, h, d } = o, c = pick(WALLS), rc = pick(ROOFS), along = w >= d, L = along ? w : d, W = along ? d : w, rise = W * span(.26, .36), a = Math.atan2(rise, W / 2), run = Math.hypot(rise, W / 2) + .55;
    body.push([x, h / 2, z, 0, [w, h, d], c]); plinth.push([x, .2, z, 0, [w + .12, .5, d + .12], 0x8d8478]);
    gable.push([x, h, z, along ? Math.PI / 2 : 0, [W, rise, L], c]);
    for (const s of [-1, 1]) { const t = run / 2, cy = h + rise - Math.sin(a) * t + .07, off = s * Math.cos(a) * t; slope.push(along ? [x, cy, z + off, 0, [L + .9, .12, run], rc, s * a] : [x + off, cy, z, 0, [run, .12, L + .9], rc, 0, -s * a]); }
    chimney.push([along ? x + L * .28 : x + W * .16, h + rise * .8, along ? z + W * .16 : z + L * .28, 0, [.5, rise * .9 + .7, .5], 0xa35f48]);
    // Лицом к школе
    const face = Math.abs(x + 12) / w > Math.abs(z + 20) / d ? (x > -12 ? 2 : 3) : (z > -20 ? 0 : 1);
    for (let f = 0; f < 4; f++) {
      const side = f < 2 ? w : d, n = Math.max(1, Math.floor(side / 2.9)), s = f % 2 ? 1 : -1, mid = f === face ? Math.floor(n / 2) : -1;
      for (let i = 0; i < n; i++) {
        const t = ((i + .5) / n - .5) * side, at = (e) => (f < 2 ? [x + t, z + s * (d / 2 + e)] : [x + s * (w / 2 + e), z + t]), ry = f < 2 ? (s > 0 ? 0 : Math.PI) : s * Math.PI / 2, [X, Z] = at(.03);
        if (i === mid) { doors.push([X, 1.12, Z, ry, [1.15, 2.25, .1], pick([0x6b4226, 0x2f5877, 0x3f6b52, 0x8c3b2d])]); const [u, v] = at(.5); canopy.push([u, 2.55, v, ry, [2, .1, 1.1], rc]); } else panes.push([X, 1.75, Z, ry, [1.25, 1.35, .1]]);
        if (o.two) panes.push([X, 4.6, Z, ry, [1.25, 1.35, .1]]);
      }
    }
    // Двор: забор, если не мешает соседям
    const m = [5, 3.5, 2.4].find((k) => { const y = { x, z, w: w + k * 2, d: d + k * 2 }; return !homes.some((b) => b !== o && hit(y, { ...b, w: (b.yard || b).w, d: (b.yard || b).d }, .5)); });
    if (!m) continue;
    o.yard = { w: w + m * 2, d: d + m * 2 };
    const fc = pick(FENCE);
    for (let f = 0; f < 4; f++) {
      const s = f % 2 ? 1 : -1, len = f < 2 ? o.yard.w : o.yard.d, e = (f < 2 ? o.yard.d : o.yard.w) / 2, put = (t, l, y, hh, th, cc, to) => to.push(f < 2 ? [x + t, y, z + s * e, 0, [l, hh, th], cc] : [x + s * e, y, z + t, 0, [th, hh, l], cc]);
      if (f === face) { const g = 3.4, l = (len - g) / 2; for (const k of [-1, 1]) { put(k * (g + l) / 2, l, .9, 1.8, .14, fc, fence); put(k * g / 2, .4, 1.1, 2.3, .4, 0xe9e1d2, posts); put(k * g / 4, g / 2 - .2, 1, 1.9, .08, rc, gates); } } else put(0, len, .9, 1.8, .14, fc, fence);
    }
  }
  const tri = new THREE.BufferGeometry();   // фронтон: единичная призма вдоль z
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, .5, .5, 0, .5, 0, 1, .5, .5, 0, -.5, -.5, 0, -.5, 0, 1, -.5], 3)); tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3));
  const plaster = mat(0xffffff, { roughness: .92 });
  const ribs = drawn(256, 256, (g, w) => { for (let x = 0; x < w; x += 16) { const k = g.createLinearGradient(x, 0, x + 16, 0); k.addColorStop(0, '#9c9c9c'); k.addColorStop(.35, '#fff'); k.addColorStop(.7, '#e2e2e2'); k.addColorStop(1, '#9c9c9c'); g.fillStyle = k; g.fillRect(x, 0, 16, w); } g.fillStyle = 'rgba(0,0,0,.14)'; for (let y = 0; y < w; y += 64) g.fillRect(0, y, w, 4); });
  const roofG = (turn) => { const g = new THREE.BoxGeometry(1, 1, 1), u = g.attributes.uv; if (turn) for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i), u.getX(i)); return g; };
  ribs.wrapS = ribs.wrapT = THREE.RepeatWrapping; ribs.repeat.set(2, 1);
  const tin = new THREE.MeshStandardMaterial({ map: ribs, roughness: .55, metalness: .1 });
  const pane = new THREE.MeshStandardMaterial({ roughness: .2, map: drawn(128, 128, (g, w) => {
    const k = g.createLinearGradient(0, 0, w, w); k.addColorStop(0, '#6d8798'); k.addColorStop(.5, '#3a4a56'); k.addColorStop(1, '#56707f'); g.fillStyle = k; g.fillRect(0, 0, w, w);
    g.fillStyle = 'rgba(240,236,224,.55)'; g.fillRect(0, 0, 26, w); g.fillRect(w - 26, 0, 26, w);
    g.strokeStyle = '#f7f6f1'; g.lineWidth = 16; g.strokeRect(4, 4, w - 8, w - 8); g.lineWidth = 9; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, w); g.moveTo(w / 2, 40); g.lineTo(w, 40); g.stroke();
  }) });
  const wood = new THREE.MeshStandardMaterial({ roughness: .6, map: drawn(64, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 3; for (const [y, l] of [[10, 46], [66, 50]]) { g.strokeRect(9, y, 19, l); g.strokeRect(36, y, 19, l); } g.fillStyle = '#d9c27a'; g.fillRect(56, 62, 4, 10); }) });
  many(cube, plaster, body, { ...ON, shadow: true }); many(cube, plaster, plinth, ON); many(tri, plaster, gable, ON);
  many(roofG(0), tin, slope.filter((v) => v[6]), { ...ON, shadow: true }); many(roofG(1), tin, slope.filter((v) => !v[6]), { ...ON, shadow: true });
  many(cube, pane, panes, ON); many(cube, wood, doors, ON); many(cube, tin, canopy, ON); many(cube, plaster, chimney, ON);
  many(cube, plaster, [...fence, ...posts], { ...ON, shadow: true }); many(cube, tin, gates, ON);
  return homes.length;
}
