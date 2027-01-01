// Коридор между корпусами: плитка с отражением, двери с филёнками, стенды, скамейки, шкафчики и свет
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { interior } from './interior.js';

export function corridor({ scene, box, plane, drawn, mat, C, small, renderer, X0, X1 }) {
  const { img, details, tex, skin, paint, pierced, many, shape, part, cube, hang, soft, spot, fade, strip } = interior({ scene, box, mat, drawn, small });
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), span = (a, b) => a + rnd() * (b - a);
  const FLOOR = .06, WALL = -10.6, EAST = X1 - .16, WEST = X0 + .16, font = (n) => `700 ${n}px Geologica, sans-serif`;
  const plaster = paint(0xf6efdf), dado = paint(0xbfdedc, { roughness: .6 }), white = mat(0xfbfaf5, { roughness: .45 }), wood = mat(C.wood, { roughness: .6 }), steel = mat(0xb9bdc0, { roughness: .3, metalness: .9 }), dark = mat(0x5b3c24, { roughness: .45 });

  /* ---------- стены ---------- */
  const entry = [-9.85, -6.85, 0, 2.95];
  box(3, X1, 0, 4, -10.8, WALL, plaster); box(3, 3.2, 0, 4, -11.9, WALL, plaster);
  pierced(EAST, X1 - .01, 0, 4, WALL, -.1, plaster, [entry]);
  box(X0 + .01, WEST, 0, 4, -11.9, -.1, plaster);
  for (const [lo, hi, d, m] of [[FLOOR, 1.2, .012, dado], [1.2, 1.25, .03, white], [FLOOR, .17, .025, wood]]) {
    let x = 3; for (const c of [5.6, 9.6, 13.6, 99]) { box(x, Math.min(c - .9, EAST), lo, hi, WALL, WALL + d, m); x = c + .9; }
    pierced(EAST - d, EAST, lo, hi, WALL, -.1, m, [entry]); box(WEST, WEST + d, lo, hi, -11.9, -.1, m);
  }
  // Обналичка проёма в класс
  for (const z of [-9.93, -6.87]) box(EAST - .03, X1 + .02, 0, 3.03, z, z + .1, white);
  box(EAST - .03, X1 + .02, 2.93, 3.03, -9.93, -6.77, white);

  /* ---------- пол: плитка, швы и отражение коридора ---------- */
  const tiles = new THREE.MeshStandardMaterial({ map: tex('tileC'), normalMap: tex('tileN', false), roughnessMap: tex('tileR', false), color: img.tileC ? new THREE.Color(.56, .54, .52) : 0xe6d3c2, roughness: img.tileR ? .42 : .3 });
  tiles.normalScale.setScalar(.6);
  const W = X1 - X0, SIZE = 2.4;
  for (const k of ['map', 'normalMap', 'roughnessMap']) if (tiles[k]) tiles[k].repeat.set(W / SIZE, 12 / SIZE);
  const floor = plane(W, 12, tiles, (X0 + X1) / 2, FLOOR, -6, 0, -Math.PI / 2);
  // Отражение снимаем один раз при загрузке. Поправка на размеры комнаты ставит лампы и двери в отражении на свои места
  const eye = new THREE.Vector3(9.5, 1.5, -5.6);
  tiles.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { roomA: { value: new THREE.Vector3(X0, 0, -12) }, roomB: { value: new THREE.Vector3(X1, 4, 0) }, roomEye: { value: eye } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 roomPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nroomPos = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 roomPos; uniform vec3 roomA, roomB, roomEye;')
      .replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );', `reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
        vec3 far3 = max((roomB - roomPos) / reflectVec, (roomA - roomPos) / reflectVec);
        reflectVec = roomPos + reflectVec * min(min(far3.x, far3.y), far3.z) - roomEye;`));
  };
  function reflect() {
    const t = new THREE.WebGLCubeRenderTarget(small ? 128 : 256, { type: THREE.HalfFloatType }), c = new THREE.CubeCamera(.1, 120, t), pm = new THREE.PMREMGenerator(renderer);
    c.position.copy(eye); floor.visible = false;
    c.update(renderer, scene);
    tiles.envMap = pm.fromCubemap(t.texture).texture; tiles.envMapIntensity = .85; tiles.needsUpdate = true;
    floor.visible = true; pm.dispose(); t.dispose();
  }

  /* ---------- потолок и лампы ---------- */
  const lamps = [];
  for (let x = -26; x < 17; x += 4) for (const z of [-3.3, -8.3]) lamps.push([x, z]);
  const glow = drawn(1024, 256, (g, w, h) => {
    g.fillStyle = '#8f8b82'; g.fillRect(0, 0, w, h);
    for (const [x, z] of lamps) {
      g.save(); g.translate((x - X0) / W * w, -z / 12 * h); g.scale(1, .95);
      const r = g.createRadialGradient(0, 0, 2, 0, 0, 64); r.addColorStop(0, 'rgba(255,246,228,.7)'); r.addColorStop(.4, 'rgba(255,246,228,.27)'); r.addColorStop(1, 'rgba(255,246,228,0)');
      g.fillStyle = r; g.fillRect(-64, -64, 128, 128); g.restore();
    }
  });
  glow.flipY = true;
  const top = plane(W, 12, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffffff, emissiveMap: glow, emissiveIntensity: 1.5 }), (X0 + X1) / 2, 3.995, -6, 0, Math.PI / 2);
  const uv = top.geometry.attributes.uv; for (let i = 0; i < 4; i++) uv.setY(i, 1 - uv.getY(i));   // верх рисунка: сторона входа
  many(cube(1.5, .07, .34), white, lamps.map(([x, z]) => [x, 3.955, z]));
  many(cube(1.42, .03, .27), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff1da).multiplyScalar(4.2) }), lamps.map(([x, z]) => [x, 3.91, z]));

  /* ---------- двери: коробка, филёнки, петли, ручка ---------- */
  const rooms = [[5.6, '1-А', '#1b8585', 0x1b8585, 101], [9.6, 'English', '#1f4e9e', C.cobalt, 102], [13.6, 'a² + b²', '#b9650f', C.apricot, 103]];
  const r = small ? 1 : 3, slab = (w, h, d, x, y, z, k = 1, e = .012) => part(new RoundedBoxGeometry(w, h, d, r, e), x, y, z, k);
  const at = rooms.map(([x]) => [x, 0, WALL]);
  many(mergeGeometries([slab(.16, 2.72, .15, -.82, 1.36, .05), slab(.16, 2.72, .15, .82, 1.36, .05), slab(1.8, .16, .15, 0, 2.64, .05), slab(1.92, .07, .2, 0, 2.75, .07), part(cube(1.5, .02, .2), 0, .07, .06, .5)]), new THREE.MeshStandardMaterial({ color: 0xfbfaf5, roughness: .45, vertexColors: true }), at, { shadow: true });
  // Полотно: тонкая основа, обвязка поверх и две выпуклые филёнки
  const leaf = [part(cube(1.48, 2.5, .03), 0, 1.31, .03, .62)];
  for (const s of [-1, 1]) leaf.push(slab(.2, 2.5, .07, s * .64, 1.31, .045));
  for (const [y, h] of [[.2, .28], [1.12, .2], [2.47, .18]]) leaf.push(slab(1.1, h, .07, 0, y, .045));
  leaf.push(slab(.2, 2.3, .07, 0, 1.3, .045));
  for (const s of [-1, 1]) for (const [y, h] of [[.68, .58], [1.8, 1.06]]) leaf.push(slab(.33, h, .05, s * .32, y, .045, 1.06, .022));
  const leafG = mergeGeometries(leaf);
  many(leafG, paint(0xffffff, { roughness: .42, vertexColors: true, normalMap: null }), at.map((a, i) => [...a, 0, 1, rooms[i][3]]), { shadow: true });
  many(mergeGeometries([slab(.055, .24, .012, .65, 1.12, .086), part(new THREE.CylinderGeometry(.011, .011, .05, 10), .65, 1.16, .11, 1, Math.PI / 2), part(new THREE.CapsuleGeometry(.012, .11, 4, 10), .59, 1.16, .135, 1, 0, 0, Math.PI / 2), part(new THREE.CylinderGeometry(.01, .01, .006, 12), .65, 1.06, .094, .2, Math.PI / 2),
    ...[.35, 1.35, 2.3].map((y) => part(new THREE.CylinderGeometry(.013, .013, .11, 10), -.745, y, .085))]), new THREE.MeshStandardMaterial({ color: 0xc9cccf, roughness: .28, metalness: .9, vertexColors: true }), at);
  const sign = (w, h, W2, H2, fn, x, y, z = WALL + .05, ry = 0) => plane(w, h, new THREE.MeshStandardMaterial({ roughness: .5, map: drawn(W2, H2, fn) }), x, y, z, ry);
  rooms.forEach(([x, t, css, , n]) => {
    box(x - .8, x + .8, 2.87, 3.63, WALL, WALL + .05, white);
    const p = plane(1.5, .66, new THREE.MeshBasicMaterial({ toneMapped: false, map: drawn(512, 226, (g, w, h) => {
      g.fillStyle = css; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 118px Geologica, Arial'; g.fillText(t, w / 2, h / 2 + 8);
    }) }), x, 3.25, WALL + .054);
    p.receiveShadow = false;
    // Табличка с номером кабинета на двери
    box(x - .17, x + .17, 1.98, 2.18, WALL + .07, WALL + .088, steel, details);
    sign(.32, .18, 256, 144, (g, w, h) => { g.fillStyle = '#fdfcf7'; g.fillRect(0, 0, w, h); g.strokeStyle = css; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#22313f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font(92); g.fillText(n, w / 2, h / 2 + 5); }, x, 2.08, WALL + .0895);
  });

  /* ---------- стенды ---------- */
  const K = small ? .5 : 1;
  // Картинка в координатах 1024 на w / h * 1024, на телефоне вдвое мельче
  const poster = (w, h, fn) => drawn(1024 * K, Math.round(1024 * h / w) * K, (g) => { g.scale(K, K); fn(g, 1024, Math.round(1024 * h / w)); });
  const head = (g, w, t, c) => { g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, w, 2000); g.fillStyle = c; g.fillRect(0, 0, w, 104); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font(58); g.fillText(t, w / 2, 56); };
  const table = poster(1.9, 1.15, (g, w, h) => {
    head(g, w, 'Расписание уроков', '#1f4e9e');
    const days = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница'], plan = [['Математика', 'Английский', 'Чтение', 'Физкультура'], ['Родной язык', 'Математика', 'Музыка', 'Английский'], ['Английский', 'Чтение', 'Математика', 'Рисование'], ['Математика', 'Родной язык', 'Труд', 'Физкультура'], ['Чтение', 'Английский', 'Математика', 'Час класса']];
    const cw = (w - 40) / 5, rh = (h - 190) / 4;
    days.forEach((d, i) => {
      const x = 20 + i * cw; g.fillStyle = ['#1b9c9c', '#d9822b', '#2f9a70', '#7a5aa8', '#d8433b'][i]; g.fillRect(x + 4, 120, cw - 8, 50); g.fillStyle = '#fff'; g.font = font(25); g.fillText(d, x + cw / 2, 147);
      plan[i].forEach((t, k) => { const y = 178 + k * rh; g.fillStyle = k % 2 ? '#f1ebdb' : '#fffdf6'; g.fillRect(x + 4, y, cw - 8, rh - 6); g.fillStyle = '#22313f'; g.font = font(25); g.fillText(t, x + cw / 2, y + rh / 2); });
    });
  });
  const clubs = poster(1.9, 1.15, (g, w, h) => {
    head(g, w, 'Кружки', '#1b8585');
    [['Математика', '#1f4e9e', '√'], ['Английский', '#d8433b', 'Aa'], ['История', '#8a5a2b', 'XV'], ['Футбол', '#2f9a70', 'ball'], ['Таэквондо', '#33363d', 'belt'], ['Баскетбол', '#d9822b', 'hoop']].forEach(([t, c, k], i) => {
      const cw = w / 3, rh = (h - 120) / 2, x = (i % 3 + .5) * cw, y = 120 + (Math.floor(i / 3) + .42) * rh;
      g.fillStyle = c; g.beginPath(); g.arc(x, y, 82, 0, 7); g.fill(); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 7; g.font = font(78);
      if (k === 'ball') { g.beginPath(); g.arc(x, y, 50, 0, 7); g.stroke(); g.beginPath(); for (let a = 0; a < 5; a++) g.lineTo(x + Math.sin(a * 1.2566) * 22, y - Math.cos(a * 1.2566) * 22); g.closePath(); g.fill(); for (let a = 0; a < 5; a++) { g.beginPath(); g.moveTo(x + Math.sin(a * 1.2566) * 22, y - Math.cos(a * 1.2566) * 22); g.lineTo(x + Math.sin(a * 1.2566) * 50, y - Math.cos(a * 1.2566) * 50); g.stroke(); } }
      else if (k === 'hoop') { g.beginPath(); g.arc(x, y, 50, 0, 7); g.moveTo(x - 50, y); g.lineTo(x + 50, y); g.moveTo(x, y - 50); g.lineTo(x, y + 50); g.stroke(); for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * 66, y, 46, s > 0 ? 2.25 : -.9, s > 0 ? 4.04 : .9); g.stroke(); } }
      else if (k === 'belt') { g.fillRect(x - 58, y - 14, 116, 22); g.save(); g.translate(x, y); for (const s of [-1, 1]) { g.save(); g.rotate(s * .45); g.fillRect(-10, 0, 20, 62); g.restore(); } g.restore(); g.fillRect(x - 17, y - 20, 34, 34); }
      else g.fillText(k, x, y + 6);
      g.fillStyle = '#22313f'; g.font = font(40); g.fillText(t, x, y + 122);
    });
  });
  hang(1.72, 1.041, table, 7.6, 2.18, WALL + .004, 0, steel);
  hang(1.9, 1.15, clubs, EAST - .004, 2.66, -5.47, -Math.PI / 2, steel);
  // Грамоты без имён
  const award = poster(.42, .58, (g, w, h) => {
    g.fillStyle = '#fdf7e3'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9973d'; g.lineWidth = 34; g.strokeRect(50, 50, w - 100, h - 100); g.lineWidth = 8; g.strokeRect(98, 98, w - 196, h - 196);
    g.textAlign = 'center'; g.fillStyle = '#a5372f'; g.font = font(150); g.fillText('ГРАМОТА', w / 2, 430);
    g.fillStyle = 'rgba(40,50,70,.5)'; for (const [y, l] of [[560, 560], [640, 640], [720, 500]]) g.fillRect(w / 2 - l / 2, y, l, 12);
    g.fillStyle = '#d8433b'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(w / 2, 980); g.lineTo(w / 2 + s * 110, 1240); g.lineTo(w / 2 + s * 20, 1200); g.fill(); }
    g.fillStyle = '#e0ac3f'; g.beginPath(); for (let i = 0; i < 40; i++) { const a = i * Math.PI / 20, q = i % 2 ? 130 : 112; g.lineTo(w / 2 + Math.cos(a) * q, 980 + Math.sin(a) * q); } g.fill(); g.fillStyle = '#fdf7e3'; g.font = font(110); g.fillText('40', w / 2, 1018);
  });
  const gold = mat(0xb08a4a, { roughness: .35, metalness: .7 });
  for (const [z, y] of [[-3, 2.58], [-2.4, 2.58], [-1.8, 2.58], [-3, 1.86], [-2.4, 1.86], [-1.8, 1.86]]) hang(.42, .58, award, EAST - .004, y, z, -Math.PI / 2, gold, undefined, .025);

  /* ---------- детские рисунки на пробковой доске ---------- */
  const art = drawn(1536 * K, 768 * K, (g) => {
    g.scale(K, K); g.lineCap = g.lineJoin = 'round';
    const CW = 384, wob = () => span(-5, 5);
    const line = (c, w, pts) => { g.strokeStyle = c; for (let p = 0; p < 2; p++) { g.lineWidth = w; g.globalAlpha = .75; g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x + wob(), y + wob())); g.stroke(); } g.globalAlpha = 1; };
    // Закраска карандашом: штрихи внутри контура
    const fill = (c, path) => { g.save(); g.beginPath(); path(); g.clip(); g.strokeStyle = c; g.lineWidth = 9; g.globalAlpha = .8; for (let t = -CW; t < CW * 2; t += 10) { g.beginPath(); g.moveTo(t + wob(), 0); g.lineTo(t + 130 + wob(), CW); g.stroke(); } g.restore(); };
    const rect = (x, y, w, h) => () => g.rect(x, y, w, h), circ = (x, y, q) => () => g.arc(x, y, q, 0, 7), ring = (x, y, q) => Array.from({ length: 19 }, (_, i) => [x + Math.cos(i / 9 * Math.PI) * q, y + Math.sin(i / 9 * Math.PI) * q]);
    const sun = (x, y) => { fill('#f6c21c', circ(x, y, 34)); line('#f0a01c', 6, ring(x, y, 34)); for (let i = 0; i < 10; i++) { const a = i * .628; line('#f0a01c', 6, [[x + Math.cos(a) * 46, y + Math.sin(a) * 46], [x + Math.cos(a) * 66, y + Math.sin(a) * 66]]); } };
    const grass = () => fill('#63b04a', rect(0, 300, CW, 84)), person = (x, y, c) => { line('#c98a5a', 6, ring(x, y, 17)); line(c, 12, [[x, y + 20], [x, y + 66]]); line(c, 7, [[x - 28, y + 32], [x, y + 36], [x + 28, y + 28]]); line('#33466b', 7, [[x - 18, y + 104], [x, y + 66], [x + 18, y + 104]]); };
    const scenes = [
      () => { grass(); sun(310, 74); fill('#e58a5a', rect(80, 170, 170, 136)); line('#8c3b2b', 7, [[80, 306], [80, 170], [250, 170], [250, 306], [80, 306]]); fill('#c5392f', () => { g.moveTo(60, 170); g.lineTo(165, 84); g.lineTo(270, 170); }); line('#8c2b23', 7, [[60, 170], [165, 84], [270, 170], [60, 170]]); line('#2d6fb5', 7, [[106, 200], [146, 200], [146, 240], [106, 240], [106, 200]]); line('#5b3c24', 8, [[184, 304], [184, 226], [224, 226], [224, 304]]); },
      () => { grass(); [0, 1, 2, 3, 4].forEach((i) => line(['#d8433b', '#f0932b', '#f6c21c', '#3ea55d', '#3b77c9'][i], 15, Array.from({ length: 13 }, (_, k) => [192 - Math.cos(k / 12 * Math.PI) * (160 - i * 17), 290 - Math.sin(k / 12 * Math.PI) * (190 - i * 17)]))); person(192, 200, '#d8433b'); },
      () => { grass(); fill('#8a5a2b', rect(174, 190, 34, 130)); for (const [x, y] of [[190, 120], [140, 160], [240, 160]]) { fill('#3f9a48', circ(x, y, 58)); line('#2b6e35', 6, ring(x, y, 58)); } for (const [x, y] of [[170, 110], [220, 140], [140, 170], [240, 180]]) fill('#d8433b', circ(x, y, 12)); sun(64, 64); },
      () => { grass(); line('#8f969c', 8, [[230, 306], [230, 160], [356, 160], [356, 306]]); person(110, 190, '#1f4e9e'); line('#22313f', 6, ring(186, 284, 20)); sun(60, 60); },
      () => { for (const [x, y, c] of [[110, 130, '#d8433b'], [200, 90, '#7a5aa8'], [290, 140, '#f0932b']]) { line('#3f9a48', 8, [[x, y], [195, 330]]); for (let i = 0; i < 6; i++) fill(c, circ(x + Math.cos(i * 1.05) * 26, y + Math.sin(i * 1.05) * 26, 17)); fill('#f6c21c', circ(x, y, 15)); } fill('#2d8fb5', rect(150, 290, 90, 74)); line('#1f5f8a', 7, [[150, 290], [240, 290], [226, 364], [164, 364], [150, 290]]); },
      () => { fill('#e9a05a', circ(192, 240, 84)); line('#9a5b25', 7, ring(192, 240, 84)); fill('#e9a05a', circ(192, 138, 58)); line('#9a5b25', 7, ring(192, 138, 58)); line('#9a5b25', 7, [[144, 106], [138, 54], [176, 84]]); line('#9a5b25', 7, [[240, 106], [246, 54], [208, 84]]); for (const s of [-1, 1]) { line('#22313f', 9, [[192 + s * 22, 128], [192 + s * 22, 136]]); line('#22313f', 4, [[192 + s * 24, 154], [192 + s * 84, 146]]); } line('#d8433b', 6, [[182, 158], [192, 166], [202, 158]]); },
      () => { fill('#9ccbe8', rect(0, 0, CW, 190)); fill('#3b77c9', rect(0, 250, CW, 134)); fill('#b0562f', () => { g.moveTo(80, 236); g.lineTo(310, 236); g.lineTo(270, 292); g.lineTo(120, 292); }); line('#5b3c24', 8, [[192, 236], [192, 70]]); fill('#fdfdfd', rect(0, 0, 1, 1)); line('#d8433b', 9, [[200, 80], [290, 212], [200, 212], [200, 80]]); sun(60, 64); },
      () => { fill('#27356b', rect(0, 0, CW, CW)); for (let i = 0; i < 16; i++) { const x = span(20, 364), y = span(20, 364); line('#ffe27a', 5, [[x - 7, y], [x + 7, y]]); line('#ffe27a', 5, [[x, y - 7], [x, y + 7]]); } fill('#eef1f4', () => { g.moveTo(192, 60); g.quadraticCurveTo(250, 140, 234, 260); g.lineTo(150, 260); g.quadraticCurveTo(134, 140, 192, 60); }); fill('#d8433b', circ(192, 160, 24)); line('#f0932b', 16, [[170, 276], [192, 340], [214, 276]]); }];
    scenes.forEach((f, i) => { g.save(); g.translate(i % 4 * CW, Math.floor(i / 4) * CW); g.beginPath(); g.rect(0, 0, CW, CW); g.clip(); g.fillStyle = '#fffefa'; g.fillRect(0, 0, CW, CW); f(); g.restore(); });
  });
  const cork = drawn(256, 128, (g, w, h) => { g.fillStyle = '#c99a63'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < .5 ? 'rgba(110,70,30,.28)' : 'rgba(245,215,165,.3)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } });
  hang(2.1, 1.2, cork, 15.82, 2.15, WALL + .004, 0, wood);
  const artM = new THREE.MeshStandardMaterial({ map: art, roughness: .9 }), pins = [];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.PlaneGeometry(.44, .44), u = g.attributes.uv, x = 15.82 + (i % 4 - 1.5) * .5 + span(-.015, .015), y = 2.15 + (i < 4 ? .28 : -.28) + span(-.01, .01), a = span(-.05, .05);
    for (let k = 0; k < 4; k++) u.setXY(k, (i % 4 + u.getX(k)) / 4, (i < 4 ? .5 : 0) + u.getY(k) / 2);
    const p = new THREE.Mesh(g, artM); p.position.set(x, y, WALL + .02); p.rotation.z = a; p.receiveShadow = true; details.add(p);
    pins.push([x - a * .2, y + .2, WALL + .028, 0, 1, [0xd8433b, 0x1f4e9e, 0x2f9a70, 0xf0a63c][i % 4]]);
  }
  many(new THREE.SphereGeometry(.012, 8, 6), mat(0xffffff, { roughness: .4 }), pins);

  /* ---------- скамейки ---------- */
  const seat = []; for (let i = 0; i < 4; i++) seat.push(part(new RoundedBoxGeometry(1.7, .035, .085, r, .012), 0, .45, (i - 1.5) * .098));
  const legs = []; for (const s of [-1, 1]) legs.push(part(cube(.04, .03, .38), s * .7, .415, 0), part(cube(.04, .42, .03), s * .7, .21, .17), part(cube(.04, .42, .03), s * .7, .21, -.17), part(cube(.04, .03, .38), s * .7, .015, 0));
  legs.push(part(cube(1.4, .03, .03), 0, .12, 0));
  const benches = [[7.6, FLOOR, WALL + .33, 0], [15.9, FLOOR, WALL + .33, 0], [EAST - .33, FLOOR, -2.4, Math.PI / 2]];
  for (const x of [-23.5, -18.5, -13.5, -8.5]) benches.push([x, FLOOR, -11.2, 0]);
  const plank = new THREE.MeshStandardMaterial({ map: tex('floorC'), color: new THREE.Color(1.45, 1.15, .8), roughness: .55, vertexColors: true });
  many(mergeGeometries(seat), plank, benches, { shadow: true }); many(mergeGeometries(legs), mat(0x3a3f45, { roughness: .4, metalness: .6 }), benches, { shadow: true });

  /* ---------- шкафчики ---------- */
  const lk = [part(cube(.35, 1.76, .4), 0, .92, 0, .5), slab(.335, 1.68, .03, 0, .93, .2, 1, .006), part(cube(.35, .06, .36), 0, .03, 0, .2)];
  for (const y of [1.5, 1.545, 1.59, .36, .405, .45]) lk.push(part(cube(.17, .014, .012), 0, y, .212, .28));
  const hub = mergeGeometries([slab(.03, .13, .012, .12, .98, .22, 1, .005), slab(.016, .09, .03, .12, .98, .235, 1, .005), slab(.09, .05, .006, 0, 1.38, .217, 1, .002)]);
  const lockers = [], tint = [0x2f9c98, 0xeef0ea, 0x3766ad, 0xeef0ea];
  for (let i = 0; i < 5; i++) lockers.push([11.6 + (i - 2) * .352, FLOOR, WALL + .23, 0, 1, tint[i % 4]]);
  for (let i = 0; i < 6; i++) lockers.push([EAST - .23, FLOOR, -6.35 + i * .352, -Math.PI / 2, 1, tint[i % 4]]);
  many(mergeGeometries(lk), new THREE.MeshStandardMaterial({ roughness: .42, metalness: .15, vertexColors: true }), lockers, { shadow: true }); many(hub, steel, lockers);
  box(11.6 - .9, 11.6 + .9, FLOOR + 1.8, FLOOR + 1.84, WALL, WALL + .44, wood); box(EAST - .44, EAST, FLOOR + 1.8, FLOOR + 1.84, -6.54, -4.4, wood);

  /* ---------- огнетушитель ---------- */
  const fx = 3.72;
  many(shape('fire'), skin('fire', { roughness: .38 }), [[fx, .72, WALL + .17, 0, .95]], { shadow: true });
  box(fx - .05, fx + .05, 1, 1.24, WALL, WALL + .05, steel, details);
  sign(.3, .3, 256, 256, (g, w, h) => {
    g.fillStyle = '#c92a22'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
    g.beginPath(); g.roundRect(78, 92, 62, 128, 16); g.fill(); g.fillRect(98, 66, 22, 30); g.fillRect(90, 54, 60, 13); g.lineWidth = 10; g.beginPath(); g.moveTo(98, 78); g.quadraticCurveTo(52, 82, 54, 150); g.stroke();
    g.beginPath(); g.moveTo(196, 210); g.bezierCurveTo(150, 190, 176, 150, 190, 104); g.bezierCurveTo(204, 140, 236, 168, 196, 210); g.fill();
  }, fx, 1.82, WALL + .012);

  /* ---------- мягкие тени ---------- */
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), low = FLOOR + .004;
  const under = many(flat, soft(spot, .5), [...benches.map(([x, , z, a]) => [x, low, z, a, [2.3, 1, .95]]), [11.6, low, WALL + .3, 0, [2.5, 1, 1.5]], [EAST - .3, low, -5.47, 0, [1.5, 1, 2.9]], ...[[2.35, -11.25], [16.65, -9.98], [16.6, -3.9], [16.55, -.75]].map(([x, z]) => [x, low + .001, z, 0, [1.1, 1, 1.1]])]);
  under.receiveShadow = false; under.renderOrder = 1;
  strip(EAST - 3.2, .7, (EAST + 3.2) / 2, low, WALL + .02, 0, Math.PI / 2); strip(EAST - 3.2, .5, (EAST + 3.2) / 2, 3.99, WALL + .02, 0, Math.PI / 2);
  strip(10.5, .5, EAST - .02, 3.99, -5.35, -Math.PI / 2, Math.PI / 2); strip(11.8, .5, WEST + .02, 3.99, -6, Math.PI / 2, Math.PI / 2);
  return { group: details, reflect };
}
