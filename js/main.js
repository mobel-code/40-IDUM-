// Языки, галерея, новости, стеклянное меню и экран загрузки
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const root = document.documentElement;
let lang = 'ru';

/* ---------- содержимое и языки ---------- */
function drawContent() {
  const i = lang === 'ru' ? 0 : 1;
  // Три колонки: фото раскладываются по очереди, в каждой одно высокое
  const card = (p, n) => `<button type="button" data-n="${n}"${n % 6 === 0 || n % 6 === 4 || n % 6 === 2 ? ' class="tall"' : ''}><img src="${p.img}" alt="" loading="lazy"><span>${p.text[i]}</span></button>`;
  $('#photos').innerHTML = [0, 1, 2].map((k) => `<div class="col">${PHOTOS.map((p, n) => (n % 3 === k ? card(p, n) : '')).join('')}</div>`).join('');
  $('#feed').innerHTML = NEWS.map((n) => `<article class="card item"><img src="${n.img}" alt="" loading="lazy"><div>
    <time${n.sample ? ' class="s"' : ''}>${n.date[i]}</time><h3>${n.title[i]}</h3><p>${n.text[i]}</p></div></article>`).join('');
}
function setLang(next) {
  lang = next;
  root.lang = next;
  $$('[data-uz]').forEach((e) => {
    e.dataset.ru ??= e.innerHTML;
    e.innerHTML = e.dataset[next];
  });
  $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === next));
  drawContent();
  // Буквы логотипа по отдельности, чтобы перелистывались волной
  $$('.roll').forEach((e) => { e.innerHTML = [...e.textContent].map((c, n) => `<i style="--i:${n}">${c}</i>`).join(''); });
  try { localStorage.setItem('lang', next); } catch {}
}
$$('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
let saved;
try { saved = localStorage.getItem('lang'); } catch {}
setLang(saved === 'uz' ? 'uz' : 'ru');

$('#photos').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const p = PHOTOS[b.dataset.n];
  $('#big').src = p.img;
  $('#big').alt = $('#cap').textContent = p.text[lang === 'ru' ? 0 : 1];
  $('#viewer').showModal();
});
$('#viewer').addEventListener('click', (e) => { if (e.target.id === 'viewer') e.target.close(); });

/* ---------- меню ---------- */
const top_ = $('#top'), nav = $('#nav'), lens = $('.lens'), links = $$('#nav a'), burger = $('#burger'), menu_ = $('#menu');
let active = null;
function moveLens(a) {
  lens.style.opacity = a ? 1 : 0;
  if (a) { lens.style.width = a.offsetWidth + 'px'; lens.style.transform = `translateX(${a.offsetLeft}px)`; }
}
links.forEach((a) => {
  a.addEventListener('pointerenter', () => moveLens(a));
  a.addEventListener('focus', () => moveLens(a));
});
nav.addEventListener('pointerleave', () => moveLens(active));
function menu(open) { menu_.classList.toggle('open', open); menu_.inert = !open; burger.setAttribute('aria-expanded', open); follow(); }
burger.addEventListener('click', () => menu(!menu_.classList.contains('open')));
menu_.addEventListener('click', (e) => { if (e.target.closest('a')) menu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu_.classList.contains('open')) { menu(false); burger.focus(); } });

// Облёт самолётика вокруг логотипа: при наведении, с клавиатуры, по касанию и один раз после загрузки
const logo = $('#logo');
function fly() { logo.classList.add('fly'); }
logo.addEventListener('pointerenter', fly);
logo.addEventListener('focus', fly);
$('.plane').addEventListener('animationend', () => logo.classList.remove('fly'));

const parts = links.map((a) => [a, $(a.getAttribute('href')).closest('section')]);
const darks = $$('[data-dark]');
function follow() {
  const under = (el, y) => { const r = el.getBoundingClientRect(); return r.top <= y && r.bottom > y; };
  top_.classList.toggle('dark', menu_.classList.contains('open') || darks.some((d) => under(d, 46) && !d.classList.contains('light')));
  const now = (parts.find(([, el]) => under(el, innerHeight * .4)) || [null])[0];
  if (now !== active) {
    active = now;
    links.forEach((a) => (a === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    moveLens(active);
  }
}

// Лестница классов, её переход в фото и колонки фото: всё считается от прокрутки
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
root.classList.toggle('calm', calm);
if (calm) $('#story').classList.remove('light');
const story = $('#story'), pic = $('#pic'), nums = [...$('#nums').children], places = $('#places');
const part = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
const ease = (t) => t * t * (3 - 2 * t);
// Фото лежит на весь экран, а видно его через одиннадцать окон-ступеней.
// run: ступени вырастают по одной, grow: окна смыкаются и открывают фото целиком
function climb(run, grow) {
  const pin = pic.parentNode, W = pin.clientWidth, H = pin.clientHeight, line = $('.line');
  const pad = line.offsetLeft, phone = W <= 760, gap = phone ? 3 : 6, foot = H - Math.min(pad, H * .06);
  const cap = nums[10].offsetHeight + 8;
  const top = (phone ? line.offsetTop + line.offsetHeight + 8 : Math.max(100, H * .13)) + cap;
  const low = (foot - top) * .12, w = (W - 2 * pad - gap * 10) / 11, mix = (a, b, t) => a + (b - a) * t;
  let d = '';
  nums.forEach((n, i) => {
    const up = 1 - (1 - part(run * 12.5 - i, 0, 1.5)) ** 3, t = ease(part(grow, (10 - i) * .025, .75 + (10 - i) * .025));
    const h = mix(low, foot - top, i / 10) * up, x0 = pad + i * (w + gap);
    const x = mix(x0, i * W / 11, t), r = mix(x0 + w, (i + 1) * W / 11 + .6, t), y = mix(foot - h, 0, t), b = mix(foot, H, t);
    const c = Math.min(mix(Math.min(14, w * .22), 0, t), h / 2);
    if (h > 1) d += `M${x} ${b}V${y + c}Q${x} ${y} ${x + c} ${y}H${r - c}Q${r} ${y} ${r} ${y + c}V${b}Z`;
    n.style.transform = `translate(${x0 + w / 2}px,${foot - h - 8}px) translate(-50%,-100%)`;
    n.style.opacity = up * (1 - part(grow, 0, .25));
  });
  // Пока видны ступени, фото опущено, чтобы в них попало здание
  pic.firstElementChild.style.transform = `translateY(${top * (phone ? .92 : .6) * (1 - ease(part(grow, 0, .75)))}px)`;
  pic.style.clipPath = grow >= 1 ? 'none' : `path('${d || 'M0 0Z'}')`;
}
function tell() {
  if (calm) return;
  const r = story.getBoundingClientRect();
  if (r.top < innerHeight && r.bottom > 0) {
    const way = r.height - innerHeight, p = part(-r.top, 0, way), grow = part(p, .44, .76);
    climb(part(-r.top, -innerHeight * .55, way * .38), grow);
    story.classList.toggle('light', grow < .94);
    story.style.setProperty('--hide', ease(part(grow, 0, .3)));
    story.style.setProperty('--show', ease(part(p, .74, .88)));
  }
  const q = places.getBoundingClientRect();
  if (q.top < innerHeight && q.bottom > 0) {
    const t = part(innerHeight - q.top, 0, innerHeight + q.height) - .5, k = innerWidth < 760 ? 0 : 1;
    $$('.col').forEach((c, i) => c.style.setProperty('--y', `${t * [-40, 130, -90][i] * k}px`));
  }
}
addEventListener('scroll', () => { tell(); follow(); }, { passive: true });
addEventListener('resize', tell);
follow();
tell();

// «Войти в школу»: прокрутка до открытых дверей
$('#go').addEventListener('click', (e) => {
  e.preventDefault();
  const s = $('#stage');
  if (root.classList.contains('flat')) $('.sheet').scrollIntoView();
  else scrollTo({ top: s.offsetTop + .26 * (s.offsetHeight - innerHeight) });
});

// Преломление у кромки стекла. Работает в браузерах на Chromium, в остальных остаётся размытие.
// Карта смещений: красный канал сдвигает по x, зелёный по y, середина (128) без сдвига.
function bendGlass() {
  const w = top_.offsetWidth, h = top_.offsetHeight, rad = h / 2, edge = h * .36;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d'), d = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cx = Math.min(Math.max(x + .5, rad), w - rad), dx = x + .5 - cx, dy = y + .5 - rad;
    const len = Math.hypot(dx, dy) || 1, t = Math.max(0, 1 - (rad - len) / edge);
    const k = Math.min(1, t) ** 2, o = (y * w + x) * 4;
    d.data[o] = 128 - (dx / len) * k * 127;
    d.data[o + 1] = 128 - (dy / len) * k * 127;
    d.data[o + 2] = 128;
    d.data[o + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  const m = $('#lensmap');
  m.setAttribute('href', c.toDataURL());
  m.setAttribute('width', w);
  m.setAttribute('height', h);
}
if (navigator.userAgentData) {
  bendGlass();
  root.classList.add('refract');
  addEventListener('resize', bendGlass);
}

/* ---------- загрузка ---------- */
// Держим заставку, пока не готов первый кадр: не меньше 1,7 с, чтобы самолётик долетел, и не больше 10 с
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const scene = new Promise((r) => { if (window.sceneReady) r(); else addEventListener('scene-ready', r, { once: true }); });
Promise.race([Promise.all([scene, wait(calm ? 0 : 1700)]), wait(10000)]).then(() => {
  const l = $('#loader');
  l.classList.add('out');
  root.classList.remove('loading');
  setTimeout(() => { l.remove(); fly(); }, 800);
});
