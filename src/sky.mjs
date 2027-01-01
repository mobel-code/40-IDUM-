// Готовит небо для сайта из HDRI (Poly Haven, CC0): node src/sky.mjs файл.hdr
// js/sky.js и js/sky-small.js: фон и карта освещения. Они подключаются как скрипты,
// чтобы сайт открывался и двойным щелчком, без сервера.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { FloatType } from 'three';

const buf = readFileSync(process.argv[2]);
const loader = new HDRLoader(); loader.setDataType(FloatType);
const { data, width: W, height: H } = loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));

// Солнце: центр самой яркой области
let max = 0;
const lum = (i) => data[i] * .21 + data[i + 1] * .72 + data[i + 2] * .07;
for (let i = 0; i < data.length; i += 4) max = Math.max(max, lum(i));
let sx = 0, sy = 0, n = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (lum((y * W + x) * 4) > max * .5) { sx += x; sy += y; n++; }
sx /= n; sy /= n;
const elev = +(90 - sy / H * 180).toFixed(1);
// Поворачиваем небо: солнце слева сзади от зрителя на первом экране
const want = Math.atan2(62, -65) / (2 * Math.PI) + .5;
const shift = Math.round(sx - want * W);
console.log({ W, H, max, elev, sunPixels: n });

const at = (x, y, c) => data[(y * W + ((x + shift) % W + W) % W) * 4 + c];
function shrink(w, h, cap) {
  const out = new Float32Array(w * h * 3), k = W / w;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
    let s = 0;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) s += Math.min(cap, at(x * k + i, y * k + j, c));
    out[(y * w + x) * 3 + c] = s / (k * k);
  }
  return out;
}
const SCALE = 1 / 2.2;   // запас на яркие облака, в сцене умножается обратно
const dir = mkdtempSync(join(tmpdir(), 'sky-'));
function jpg(w, q) {
  // Ниже горизонта всё закрыто землёй, поэтому хватает верхней половины и узкой полосы под ней
  const h = w / 2, px = shrink(w, h, 50), rows = Math.round(h * .5625), b = Buffer.alloc(w * rows * 3);
  for (let i = 0; i < b.length; i++) { const v = Math.min(1, px[i] * SCALE); b[i] = Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)); }
  const p = join(dir, `${w}.ppm`), o = join(dir, `${w}.jpg`);
  writeFileSync(p, Buffer.concat([Buffer.from(`P6\n${w} ${rows}\n255\n`), b]));
  execFileSync('python3', ['-c', `from PIL import Image;Image.open(${JSON.stringify(p)}).save(${JSON.stringify(o)},quality=${q},optimize=True,progressive=True)`]);
  return readFileSync(o).toString('base64');
}
function rgbe(w, cap) {
  const h = w / 2, px = shrink(w, h, cap), b = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3, t = Math.max(0, Math.min(1, (y / h - .5) / .03));
    // Под горизонтом отражённый от травы и плитки свет
    const v = [0, 1, 2].map((c) => px[i + c] * (1 - t) + [.30, .30, .21][c] * t), m = Math.max(...v);
    const e = m < 1e-9 ? 0 : Math.ceil(Math.log2(m) + 1e-6), f = 255 / 2 ** e;
    v.forEach((q, c) => { b[(y * w + x) * 4 + c] = Math.round(q * f); });
    b[(y * w + x) * 4 + 3] = e + 128;
  }
  return b.toString('base64');
}
for (const [file, w, q, ew] of [['sky', 4096, 82, 512], ['sky-small', 2048, 78, 256]]) {
  const o = { elev, scale: 1 / SCALE, envW: ew, jpg: jpg(w, q), env: rgbe(ew, 12) };
  writeFileSync(`js/${file}.js`, `window.SKY=${JSON.stringify(o)};\n`);
  if (file === 'sky') console.log('превью', join(dir, '4096.jpg'));
}
