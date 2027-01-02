// Ускорение сцены: склейка неподвижных деталей, деревья двух подробностей, участки травы
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Склеивает неподвижные детали с одним материалом, чтобы видеокарта рисовала их одной командой.
// Детали с разных концов участка остаются порознь: то, что за кадром, не рисуется
export function weld(holder, skip = new Set()) {
  const lots = new Map(), box = new THREE.Box3(), c = new THREE.Vector3(), back = new THREE.Matrix4();
  holder.updateWorldMatrix(true, true);
  back.copy(holder.matrixWorld).invert();
  const walk = (o) => {
    if (skip.has(o) || o.userData.keep) return;
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && !o.children.length) {
      const { position: p, normal: n } = o.geometry.attributes;
      if (!p || !n || p.count > 3000) return;
      box.setFromObject(o).getCenter(c);
      const spot = [c.x < -30 ? 0 : c.x < 17 ? 1 : 2, c.z < -44 ? 0 : c.z < -6.3 ? 1 : c.z < 1.5 ? 2 : 3].join();
      const key = [spot, o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder].join();
      if (!lots.has(key)) lots.set(key, []);
      lots.get(key).push(o);
    } else o.children.slice().forEach(walk);
  };
  holder.children.slice().forEach(walk);
  for (const list of lots.values()) {
    if (list.length < 2) continue;
    const tint = list[0].material.vertexColors, parts = list.map((o) => {
      const g = new THREE.BufferGeometry(), a = o.geometry.attributes, count = a.position.count;
      g.setAttribute('position', a.position.clone()); g.setAttribute('normal', a.normal.clone());
      g.setAttribute('uv', a.uv ? a.uv.clone() : new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      if (tint) g.setAttribute('color', a.color ? a.color.clone() : new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
      g.setIndex(o.geometry.index ? [...o.geometry.index.array] : [...Array(count).keys()]);
      return g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, o.matrixWorld));
    });
    const whole = mergeGeometries(parts);
    if (!whole) continue;
    const first = list[0], m = new THREE.Mesh(whole, first.material);
    m.castShadow = first.castShadow; m.receiveShadow = first.receiveShadow; m.renderOrder = first.renderOrder;
    for (const o of list) { o.removeFromParent(); o.geometry.dispose(); }
    holder.add(m);
  }
}

// Упрощённая крона для дальних деревьев: часть листьев убрана, оставшиеся крупнее. У веток остаются самые толстые
function thin(g, leafy) {
  const ix = g.index.array, P = g.attributes.position, up = new Uint32Array(P.count).map((_, i) => i);
  const top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < ix.length; i += 3) { up[top(ix[i + 1])] = top(ix[i]); up[top(ix[i + 2])] = top(ix[i]); }
  const parts = new Map();
  for (let i = 0; i < P.count; i++) { const r = top(i); if (!parts.has(r)) parts.set(r, []); parts.get(r).push(i); }
  const mid = new Map(), v = new THREE.Vector3();
  for (const [r, l] of parts) { const b = new THREE.Box3(); l.forEach((i) => b.expandByPoint(v.fromBufferAttribute(P, i))); mid.set(r, { c: b.getCenter(new THREE.Vector3()), d: b.getSize(v).length() }); }
  const order = [...parts.keys()], keep = new Set(), pos = new Float32Array(P.array);
  if (leafy) {
    order.forEach((r, n) => { if (n % 5 < 2) keep.add(r); });
    const k = Math.sqrt(2.5) * .93;
    for (const r of keep) for (const i of parts.get(r)) { const c = mid.get(r).c; v.fromBufferAttribute(P, i).sub(c).multiplyScalar(k).add(c).toArray(pos, i * 3); }
  } else order.sort((a, b) => mid.get(b).d - mid.get(a).d).slice(0, Math.ceil(order.length / 4)).forEach((r) => keep.add(r));
  const out = [];
  for (let i = 0; i < ix.length; i += 3) if (keep.has(top(ix[i]))) out.push(ix[i], ix[i + 1], ix[i + 2]);
  const far = new THREE.BufferGeometry();
  for (const k in g.attributes) far.setAttribute(k, g.attributes[k]);
  far.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  far.setIndex(out);
  return far;
}

// Деревья: рядом подробные, вдали упрощённые, за кадром никаких
export function grove(scene, FAR) {
  const kinds = [], frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), W = new THREE.Vector3(), col = new THREE.Color();
  const use = (o, src, ids) => {
    const from = src.m, to = o.instanceMatrix.array;
    ids.forEach((id, n) => { for (let j = 0; j < 16; j++) to[n * 16 + j] = from[id * 16 + j]; if (src.c) for (let j = 0; j < 3; j++) o.instanceColor.array[n * 3 + j] = src.c[id * 3 + j]; });
    o.count = ids.length; o.visible = ids.length > 0;
    o.instanceMatrix.needsUpdate = true; if (src.c) o.instanceColor.needsUpdate = true;
  };
  const api = {
    lean: false,   // слабое устройство: упрощённые деревья ближе
    add(g, material, list, leafy) {
      const n = list.length, m = new Float32Array(n * 16), c = list[0][8] === undefined ? null : new Float32Array(n * 3);
      // Просветы внутри кроны темнее: раньше это делал SSAO
      const tone = leafy && g.attributes.color;
      if (tone) {
        const k = new Float32Array(tone.count * 3); let mean = 0;
        for (let i = 0; i < tone.count; i++) mean += tone.getY(i) / tone.count;
        for (let i = 0; i < tone.count; i++) { const s = Math.min(1.12, Math.max(.3, (tone.getY(i) / mean) ** .9)); k.set([tone.getX(i) * s, tone.getY(i) * s, tone.getZ(i) * s], i * 3); }
        g.setAttribute('color', new THREE.BufferAttribute(k, 3));
      }
      g.computeBoundingSphere();
      const at = list.map(([x, y, z, sx, sy, sz, ry = 0, rz = 0, tint], i) => {
        M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, ry, rz, 'YXZ')), W.set(sx, sy, sz)).toArray(m, i * 16);
        if (c) col.set(tint).toArray(c, i * 3);
        return ball.copy(g.boundingSphere).applyMatrix4(M).clone();
      });
      const make = (geo) => {
        const o = new THREE.InstancedMesh(geo, material, n);
        if (c) o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
        o.castShadow = o.receiveShadow = true; o.frustumCulled = false; scene.add(o);
        return o;
      };
      kinds.push({ src: { m, c }, at, near: make(g), far: make(thin(g, leafy)), was: '' });
    },
    // Для теней и отражений нужны все деревья сразу
    all() { for (const k of kinds) { use(k.near, k.src, k.at.map((_, i) => i)); k.far.visible = false; k.was = 'all'; } },
    look(camera) {
      const R = (api.lean ? .4 : 1) * FAR;
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const p = camera.position;
      for (const k of kinds) {
        const a = [], b = [];
        k.at.forEach((s, i) => { if (frustum.intersectsSphere(s)) (p.distanceToSquared(s.center) < R * R ? a : b).push(i); });
        const now = a.join() + '|' + b.join();
        if (now === k.was) continue;
        k.was = now; use(k.near, k.src, a); use(k.far, k.src, b);
      }
    },
  };
  return api;
}

// Трава участками: за кадром не рисуется, вдали травинок меньше
export function patches(mesh, size = 7) {
  const cells = new Map(), M = new THREE.Matrix4(), c = new THREE.Color(), list = [];
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, M);
    const k = Math.floor(M.elements[12] / size) + ',' + Math.floor(M.elements[14] / size);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(i);
  }
  for (const ids of cells.values()) {
    const o = new THREE.InstancedMesh(mesh.geometry, mesh.material, ids.length);
    ids.forEach((id, n) => { mesh.getMatrixAt(id, M); o.setMatrixAt(n, M); if (mesh.instanceColor) { mesh.getColorAt(id, c); o.setColorAt(n, c); } });
    o.receiveShadow = mesh.receiveShadow; o.castShadow = false;
    o.computeBoundingSphere(); mesh.parent.add(o); list.push(o);
  }
  mesh.removeFromParent(); mesh.dispose();
  return (p, k = 1) => { for (const o of list) { const d = p.distanceTo(o.boundingSphere.center) - size; o.count = Math.ceil(o.instanceMatrix.count * k * (d < 9 ? 1 : d < 20 ? .6 : .35)); } };
}
