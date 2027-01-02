// Мебель и мелочи класса из моделей Poly Haven (CC0) в один лёгкий GLB: node room.mjs папка_моделей выход.glb [lite]
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mergeDocuments, unpartition, simplify, weld, prune, dedup, flatten, join, quantize } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
await MeshoptSimplifier.ready;
const [src, out, lite] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
// имя: [модель, какие части, доля треугольников]
const take = {
  chair: ['SchoolChair_01', /./, .3], desk: ['SchoolDesk_01', /./, .3], clock: ['wall_clock', /./, .22], plant: ['potted_plant_04', /./, .3],
  pen: ['stationery_supplies', /pen_blue/, .5], pencil: ['stationery_supplies', /pencil_new_a/, .6], cup: ['stationery_supplies', /pencilcup/, .6],
  fire: ['korean_fire_extinguisher_01', /./, .3], office: ['metal_office_desk', /./, .4], lamp: ['hanging_industrial_lamp', /./, .25], medball: ['dirty_football', /./, .07], shelf: ['wooden_display_shelves_01', /./, .8],
};
// У огнетушителя убираем подставку с корейской надписью: это отдельный низкий кусок сетки
function dropStand(d) {
  for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const a = p.getAttribute('POSITION'), ix = p.getIndices(), up = new Map(), id = [], e = [];
    const find = (i) => { while (up.get(i) !== i) { up.set(i, up.get(up.get(i))); i = up.get(i); } return i; };
    for (let i = 0; i < a.getCount(); i++) { const k = a.getElement(i, e).map((v) => v.toFixed(5)).join(); if (!up.has(k)) up.set(k, k); id.push(k); }
    const I = [...ix.getArray()];
    for (let i = 0; i < I.length; i += 3) for (const j of [1, 2]) up.set(find(id[I[i + j]]), find(id[I[i]]));
    const box = new Map();
    for (let i = 0; i < a.getCount(); i++) { const r = find(id[i]), b = box.get(r) || [9, -9, 9, -9]; a.getElement(i, e); box.set(r, [Math.min(b[0], e[0]), Math.max(b[1], e[0]), Math.min(b[2], e[1]), Math.max(b[3], e[1])]); }
    const keep = I.filter((_, n) => { const b = box.get(find(id[I[n - n % 3]])); return b[3] > .22; });
    console.log('подставка: убрано треугольников', (I.length - keep.length) / 3, 'из', I.length / 3, 'низ', Math.min(...[...box.values()].filter((b) => b[3] > .22).map((b) => b[2])).toFixed(3));
    ix.setArray(new Uint32Array(keep));
  }
}
const all = new Document(); const scene = all.createScene();
for (const [name, [model, part, ratio]] of Object.entries(take)) {
  const d = await io.read(`${src}/${model}/${model}.gltf`);
  for (const n of d.getRoot().listNodes()) { if (!n.getMesh()) continue; if (!part.test(n.getName())) n.dispose(); else if (model === 'stationery_supplies') n.setTranslation([0, 0, 0]); }
  for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) if (/glass|_paper/.test(p.getMaterial().getName())) p.dispose();
  if (name === 'fire') dropStand(d);
  for (const a of d.getRoot().listAnimations()) a.dispose();
  // Картинки хранятся отдельно, в GLB остаётся только форма
  for (const t of d.getRoot().listTextures()) t.dispose();
  // Мячу хватит круглой формы: швы нарисованы на картинке, а свои нормали мешают упрощению
  if (name === 'medball') for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) for (const k of ['NORMAL', 'TANGENT']) p.setAttribute(k, null);
  await d.transform(prune({ keepAttributes: true }), flatten(), join({ keepNamed: false }), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: ratio * (lite ? .5 : 1), error: name === 'medball' ? .08 : lite ? .02 : .006, lockBorder: false }), prune({ keepAttributes: true }));
  const map = mergeDocuments(all, d);
  const mesh = map.get(d.getRoot().listMeshes()[0]); mesh.setName(name);
  for (const s of all.getRoot().listScenes()) if (s !== scene) { s.listChildren().forEach((c) => c.dispose()); s.dispose(); }
  scene.addChild(all.createNode(name).setMesh(mesh));
  let t = 0; for (const p of mesh.listPrimitives()) { p.setMaterial(null); const g = p.getAttribute('TANGENT'); if (g) p.setAttribute('TANGENT', null); t += p.getIndices().getCount() / 3; }
  console.log(name, mesh.listPrimitives().length, 'частей', t, 'треуг.');
}
await all.transform(prune({ keepAttributes: true }), dedup(), unpartition(), quantize({ quantizePosition: 14, quantizeTexcoord: 12 }));
await io.write(out, all);
