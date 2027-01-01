// Языки, галерея, новости, стеклянное меню и экран загрузки
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const root = document.documentElement;
let lang = 'ru';

/* ---------- содержимое и языки ---------- */
function drawContent() {
  const i = lang === 'ru' ? 0 : 1;
  $('#photos').innerHTML = PHOTOS.map((p, n) => `<button type="button" data-n="${n}"><img src="${p.img}" alt="" loading="lazy"><span>${p.text[i]}</span></button>`).join('');
  $('#feed').innerHTML = NEWS.map((n) => `<article class="item"><img src="${n.img}" alt="" loading="lazy"><div>
    <time${n.sample ? ' class="s"' : ''}>${n.date[i]}</time><h3>${n.title[i]}</h3><p>${n.text[i]}</p></div></article>`).join('');
}
function setLang(next) {
  lang = next;
  root.lang = next;
  $$('[data-uz]').forEach((e) => {
    e.dataset.ru ??= e.textContent;
    e.textContent = e.dataset[next];
  });
  $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === next));
  drawContent();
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
const top_ = $('#top'), nav = $('#nav'), lens = $('.lens'), links = $$('#nav a'), burger = $('#burger');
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
function menu(open) { nav.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); }
burger.addEventListener('click', () => menu(!nav.classList.contains('open')));
nav.addEventListener('click', () => menu(false));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { menu(false); burger.focus(); } });

const parts = links.map((a) => [a, $(a.getAttribute('href'))]);
function follow() {
  const under = (el, y) => { const r = el.getBoundingClientRect(); return r.top <= y && r.bottom > y; };
  top_.classList.toggle('dark', under($('#contacts'), 46));
  const now = (parts.find(([, el]) => under(el, innerHeight * .4)) || [null])[0];
  if (now !== active) {
    active = now;
    links.forEach((a) => (a === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    moveLens(active);
  }
}
addEventListener('scroll', follow, { passive: true });
follow();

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
// Держим заставку, пока не готов первый кадр: не меньше 1,7 с, чтобы самолётик долетел, и не больше 6 с
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const scene = new Promise((r) => { if (window.sceneReady) r(); else addEventListener('scene-ready', r, { once: true }); });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
Promise.race([Promise.all([scene, wait(calm ? 0 : 1700)]), wait(6000)]).then(() => {
  const l = $('#loader');
  l.classList.add('out');
  root.classList.remove('loading');
  setTimeout(() => l.remove(), 800);
});
