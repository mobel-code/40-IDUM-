// Языки, дневник и форма заявки
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
let lang = 'ru', type = 'base';

const T = {
  days: { ru: ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'], uz: ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'] },
  about: {
    base: { ru: 'Все предметы поровну. Подходит, если ребёнок ещё не выбрал любимый предмет.', uz: 'Barcha fanlar teng. Farzandingiz hali sevimli fanini tanlamagan boʻlsa, mos keladi.' },
    eng: { ru: 'Больше английского каждую неделю. Дополнительные уроки выделены синим.', uz: 'Har hafta ingliz tili koʻproq. Qoʻshimcha darslar koʻk rangda.' },
    math: { ru: 'Больше математики каждую неделю. Дополнительные уроки выделены жёлтым.', uz: 'Har hafta matematika koʻproq. Qoʻshimcha darslar sariq rangda.' },
  },
  grade: { ru: (n) => `${n} класс`, uz: (n) => `${n}-sinf` },
  bad: { ru: 'Напишите имя и телефон полностью: +998 и ещё 9 цифр.', uz: 'Ism va telefonni toʻliq yozing: +998 va yana 9 ta raqam.' },
  ok: { ru: 'Форма заполнена верно. Это демо, поэтому заявка никуда не отправлена. На готовом сайте она придёт в Telegram школы.', uz: 'Forma toʻgʻri toʻldirildi. Bu demo, shuning uchun ariza yuborilmadi. Tayyor saytda u maktab Telegramiga keladi.' },
};
const S = {
  al: ['Алгебра', 'Algebra'], ge: ['Геометрия', 'Geometriya'], en: ['Английский', 'Ingliz tili'], uz: ['Узбекский язык', 'Oʻzbek tili'],
  ru: ['Русский язык', 'Rus tili'], li: ['Литература', 'Adabiyot'], hi: ['История', 'Tarix'], ph: ['Физика', 'Fizika'], ch: ['Химия', 'Kimyo'],
  bi: ['Биология', 'Biologiya'], gg: ['География', 'Geografiya'], it: ['Информатика', 'Informatika'], pe: ['Физкультура', 'Jismoniy tarbiya'],
  te: ['Технология', 'Texnologiya'], ar: ['Рисование', 'Tasviriy sanʼat'], mu: ['Музыка', 'Musiqa'],
  EN: ['Английский', 'Ingliz tili'], ES: ['Разговорный английский', 'Ingliz tilida suhbat'],
  MA: ['Алгебра', 'Algebra'], MG: ['Геометрия', 'Geometriya'], ML: ['Логика и задачи', 'Mantiq va masalalar'],
};
const WEEK = {
  base: ['al ru hi en pe', 'uz ge bi li mu', 'al ph gg ru it', 'en uz ch ge pe', 'al li hi ph te', 'uz bi gg ar'],
  eng: ['al ru hi en EN pe', 'uz ge bi li ES mu', 'al ph gg EN ru it', 'en ES uz ch ge pe', 'al li EN hi ph te', 'uz bi gg ES'],
  math: ['al MA ru hi en pe', 'uz ge ML bi li mu', 'al MA ph gg ru it', 'en uz ch ge MG pe', 'al ML li hi ph te', 'uz MG bi gg'],
};

function drawDiary() {
  const i = lang === 'ru' ? 0 : 1;
  $('#diary').dataset.kind = type;
  $('#diary').setAttribute('aria-labelledby', 't-' + type);
  $('#about').textContent = T.about[type][lang];
  $('#days').innerHTML = WEEK[type].map((d, n) => `<div class="day"><h3>${T.days[lang][n]}</h3><ol>${d.split(' ')
    .map((k) => `<li>${k === k.toUpperCase() ? `<mark>${S[k][i]}</mark>` : `<span>${S[k][i]}</span>`}</li>`).join('')}</ol></div>`).join('');
  $$('[role=tab]').forEach((b) => {
    const on = b.dataset.type === type;
    b.setAttribute('aria-selected', on);
    b.tabIndex = on ? 0 : -1;
  });
}

function setLang(next) {
  lang = next;
  document.documentElement.lang = next;
  $$('[data-uz]').forEach((e) => {
    e.dataset.ru ??= e.textContent;
    e.textContent = e.dataset[next];
  });
  $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === next));
  const g = $('#grade'), v = g.value || '1';
  g.innerHTML = Array.from({ length: 11 }, (_, n) => `<option value="${n + 1}">${T.grade[next](n + 1)}</option>`).join('');
  g.value = v;
  $('#msg').textContent = '';
  drawDiary();
  try { localStorage.setItem('lang', next); } catch {}
}

$$('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
const tabs = $$('[role=tab]');
tabs.forEach((b, i) => {
  b.addEventListener('click', () => { type = b.dataset.type; $('#type').value = type; drawDiary(); });
  b.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; n.click(); n.focus(); }
  });
});

$('#form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target.elements, m = $('#msg');
  const digits = f.phone.value.replace(/\D/g, '');
  const okName = f.name.value.trim().length > 1;
  const okPhone = /^(998)?\d{9}$/.test(digits);
  f.name.setAttribute('aria-invalid', !okName);
  f.phone.setAttribute('aria-invalid', !okPhone);
  const ok = okName && okPhone;
  m.className = ok ? '' : 'bad';
  m.textContent = T[ok ? 'ok' : 'bad'][lang];
  if (!ok) (okName ? f.phone : f.name).focus();
});

let saved;
try { saved = localStorage.getItem('lang'); } catch {}
setLang(saved === 'uz' ? 'uz' : 'ru');
