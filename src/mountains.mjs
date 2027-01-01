// Панорама Алайского хребта, как он виден на юг от Ферганы, по открытым данным о рельефе (Terrain Tiles, SRTM)
// node src/mountains.mjs dem.rgb dem.json выход.rgba
import { readFileSync, writeFileSync } from 'node:fs';
const [, , rgb, meta, out] = process.argv, D = readFileSync(rgb), { x0, y0, W: DW, H: DH } = JSON.parse(readFileSync(meta));
const lat = 40.38, lon = 71.78, n = 2 ** 11, R = 6371000;
const at = (x, y) => { const i = (y * DW + x) * 3; return D[i] * 256 + D[i + 1] + D[i + 2] / 256 - 32768; };
const H = (e, s) => { // метры на восток и на юг
  const la = lat - s / 111200, lo = lon + e / (111320 * Math.cos(la * Math.PI / 180));
  const x = ((lo + 180) / 360 * n - x0) * 256, y = ((1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * n - y0) * 256;
  if (x < 0 || y < 0 || x >= DW - 1 || y >= DH - 1) return 0;
  const X = x | 0, Y = y | 0, u = x - X, v = y - Y;
  return (at(X, Y) * (1 - u) + at(X + 1, Y) * u) * (1 - v) + (at(X, Y + 1) * (1 - u) + at(X + 1, Y + 1) * u) * v;
};
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(X, Y) * (1 - a) + hash(X + 1, Y) * a) * (1 - b) + (hash(X, Y + 1) * (1 - a) + hash(X + 1, Y + 1) * a) * b; };
const W = 4096, HH = 192, SS = 2, ARC = 140 * Math.PI / 180, LO = -.3, HI = 4.2, h0 = H(0, 0) + 30;
const px = new Float32Array(W * HH * 4), sun = [-.62, .55, -.56];  // солнце слева и за спиной зрителя
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
let peak = 0;
for (let c = 0; c < W * SS; c++) {
  const az = (c / (W * SS) - .5) * ARC, se = -Math.sin(az), sn = Math.cos(az);  // взгляд на юг: слева восток
  let top = -99, row = HH * SS;
  for (let d = 9000; d < 125000; d *= 1.0022) {
    const e = se * d, s = sn * d, h = H(e, s), ang = Math.atan((h - h0 - d * d / (2 * R) * .87) / d) * 57.2958;
    if (ang <= top) continue;
    top = ang; peak = Math.max(peak, ang);
    const r1 = Math.max(0, Math.round((HI - ang) / (HI - LO) * HH * SS));
    if (r1 >= row) continue;
    const q = 70, det = (noise(e / 260, s / 260) - .5) * 1.1 + (noise(e / 110, s / 110) - .5) * .8;
    const gx = (H(e + q, s) - H(e - q, s)) / (2 * q), gs = (H(e, s + q) - H(e, s - q)) / (2 * q);
    const nl = Math.hypot(gx, gs, 1), slope = 1 / nl;
    // оси зрителя: вправо запад, вперёд юг
    const nr = gx / nl + det * .16, nf = -gs / nl + det * .1, lit = Math.max(0, nr * sun[0] + slope * sun[1] + nf * sun[2]);
    const snow = step(3000, 3700, h + det * 420 + (slope - .8) * 900), green = step(2300, 1200, h + det * 300);
    let col = mix(mix([.33, .29, .25], [.3, .33, .2], green), [.93, .95, .98], snow * step(.5, .72, slope + det * .08));
    const k = .34 + 1.05 * lit; col = col.map((v, i) => v * k * [1, .99, .97][i] + [.02, .03, .05][i]);
    const haze = 1 - Math.exp(-d / 62000), fog = [.66, .745, .85];
    col = mix(col, fog, haze * .92);
    for (let r = r1; r < row; r++) { const i = ((r / SS | 0) * W + (c / SS | 0)) * 4, w = 1 / (SS * SS); for (let j = 0; j < 3; j++) px[i + j] += col[j] * w; px[i + 3] += w; }
    row = r1;
  }
}
const o = Buffer.alloc(W * HH * 4);
for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 4, a = px[i + 3]; if (!a) { o[i] = 190; o[i + 1] = 205; o[i + 2] = 224; continue; }
  const low = step(.5, 1, y / HH), side = step(0, .1, Math.min(x, W - x) / W);  // внизу дымка гуще, по краям хребет растворяется
  for (let j = 0; j < 3; j++) { const v = px[i + j] / a; o[i + j] = Math.min(255, (v + ([.66, .745, .85][j] - v) * low * .75) * 255); }
  o[i + 3] = a * side * 255;
}
writeFileSync(out, o); console.log('самая высокая точка', peak.toFixed(1), 'градуса', W, HH);
