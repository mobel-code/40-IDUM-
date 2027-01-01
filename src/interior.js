// Общее для внутренних помещений: материалы, InstancedMesh, формы из GLB, рамки и мягкие тени
import * as THREE from 'three';

export function interior({ scene, box, mat, drawn, small }) {
  const R = window.ROOM || {}, img = R.img || {};
  const details = new THREE.Group();   // мелочи: издалека не рисуются
  scene.add(details);
  const tex = (k, srgb = true) => {
    if (!img[k]) return null;
    const t = new THREE.Texture(img[k]);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = small ? 4 : 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const skin = (k, o = {}) => {
    const arm = tex(k + 'M', false);
    return new THREE.MeshStandardMaterial({ map: tex(k + 'C'), normalMap: tex(k + 'N', false), roughnessMap: arm, metalnessMap: arm, metalness: arm ? 1 : 0, roughness: arm ? 1 : .75, ...o });
  };
  const paint = (color, o) => {
    const t = tex('plasterN', false), m = new THREE.MeshStandardMaterial({ color, roughness: .92, normalMap: t, ...o });
    if (t) t.repeat.setScalar(1 / 1.5);
    m.normalScale.setScalar(.45);
    m.userData.metres = true;
    return m;
  };
  // Стена вдоль z с вырезанными проёмами [z0, z1, низ, верх]
  function pierced(x0, x1, y0, y1, z0, z1, m, cut) {
    let z = z0;
    for (const [a, b, lo, hi] of [...cut].sort((p, q) => p[0] - q[0])) {
      if (a >= z1 || b <= z0) continue;
      if (a > z) box(x0, x1, y0, y1, z, a, m);
      if (lo > y0) box(x0, x1, y0, Math.min(lo, y1), a, b, m);
      if (hi < y1) box(x0, x1, Math.max(hi, y0), y1, a, b, m);
      z = b;
    }
    if (z < z1) box(x0, x1, y0, y1, z, z1, m);
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), K = new THREE.Vector3(), col = new THREE.Color();
  // list: [x, y, z, поворот, масштаб или [x, y, z], цвет, наклон x, наклон z]
  function many(g, m, list, { shadow = false, parent = details } = {}) {
    if (!g || !list.length) return null;
    const o = new THREE.InstancedMesh(g, m, list.length);
    list.forEach(([x, y, z, ry = 0, k = 1, c, rx = 0, rz = 0], i) => {
      o.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), Array.isArray(k) ? K.set(...k) : K.setScalar(k)));
      if (c !== undefined) o.setColorAt(i, col.set(c));
    });
    o.castShadow = shadow; o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  // Форма из GLB: сжатые числа переводим в метры
  function shape(name) {
    const mesh = R.models && R.models.scene.getObjectByName(name);
    if (!mesh) return null;
    mesh.updateWorldMatrix(true, false);
    const g = new THREE.BufferGeometry(), src = mesh.geometry;
    for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const a = src.attributes[k], f = new Float32Array(a.count * n);
      for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) f[i * n + j] = a.getComponent(i, j);
      g.setAttribute(k, new THREE.BufferAttribute(f, n));
    }
    g.setIndex(src.index);
    return g.applyMatrix4(mesh.matrixWorld);
  }
  const part = (g, x, y, z, tint = 1, rx = 0, ry = 0, rz = 0) => {
    const p = g.index ? g.toNonIndexed() : g;
    p.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    p.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.attributes.position.count * 3).fill(tint), 3));
    return p;
  };
  const cube = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  // Рамка со снимком. ry: куда смотрит, u: какая часть картинки [слева, снизу, ширина, высота]
  function hang(w, h, map, x, y, z, ry, frame, u = [0, 0, 1, 1], edge = .035) {
    const g = new THREE.Group(), pic = new THREE.PlaneGeometry(w, h), uv = pic.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setXY(i, u[0] + uv.getX(i) * u[2], u[1] + uv.getY(i) * u[3]);
    const p = new THREE.Mesh(pic, new THREE.MeshStandardMaterial({ map, roughness: .6 })); p.position.z = .012; p.receiveShadow = true;
    g.add(p);
    const bar = (a, b, px, py) => { const m = new THREE.Mesh(cube(a, b, .03), frame); m.position.set(px, py, .015); m.castShadow = m.receiveShadow = true; g.add(m); };
    for (const s of [-1, 1]) { bar(edge, h + edge * 2, s * (w + edge) / 2, 0); bar(w, edge, 0, s * (h + edge) / 2); }
    g.position.set(x, y, z); g.rotation.y = ry;
    details.add(g);
  }
  const soft = (map, opacity) => new THREE.MeshBasicMaterial({ color: 0x1c120a, alphaMap: map, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const spot = drawn(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.45, '#999'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const fade = drawn(8, 64, (g) => { const r = g.createLinearGradient(0, 64, 0, 0); r.addColorStop(0, '#fff'); r.addColorStop(.3, '#666'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 8, 64); });
  const edge = soft(fade, .34);
  const strip = (len, h, x, y, z, ry, rx, m = edge) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(len, h).translate(0, h / 2, 0), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0, 'YXZ'); p.renderOrder = 1; details.add(p); };
  return { img, details, tex, skin, paint, pierced, many, shape, part, cube, hang, soft, spot, fade, strip };
}
