// Карта и форма связи. Сообщения уходят в Telegram через общий сервис portfolio-sms.
// Адрес сервиса и sitekey открытые, секретов здесь нет.
(() => {
  const FORM = { endpoint: 'https://portfolio-sms.jjuraev84.workers.dev/send', sitekey: '0x4AAAAAAHADX-vaGK1ytxrP', portfolio: '40idum' };
  const TEXT = {
    sending: ['Отправка…', 'Yuborilmoqda…'],
    ok: ['Спасибо! Сообщение отправлено.', 'Rahmat! Xabar yuborildi.'],
    need: ['Напишите имя и сообщение.', 'Ism va xabarni yozing.'],
    reach: ['Укажите телефон или Telegram, чтобы мы могли ответить.', 'Javob berishimiz uchun telefon yoki Telegram yozing.'],
    bad: ['Телефон или Telegram указан с ошибкой.', 'Telefon yoki Telegram notoʻgʻri yozilgan.'],
    captcha: ['Сначала пройдите проверку.', 'Avval tekshiruvdan oʻting.'],
    limit: ['Слишком много сообщений. Попробуйте позже.', 'Xabarlar juda koʻp. Keyinroq urinib koʻring.'],
    error: ['Не удалось отправить. Попробуйте позже.', 'Yuborib boʻlmadi. Keyinroq urinib koʻring.'],
  };
  const near = (el, run) => new IntersectionObserver((es, io) => {
    if (es.some((e) => e.isIntersecting)) { io.disconnect(); run(); }
  }, { rootMargin: '800px' }).observe(el);

  // Карта загружается, только когда человек подходит к контактам
  const map = $('#map');
  const drawMap = () => { map.src = `https://maps.google.com/maps?q=${map.dataset.at}&z=16&hl=${lang}&output=embed`; };
  near(map, () => { drawMap(); addEventListener('langchange', drawMap); });

  const f = $('#cform'), btn = f.querySelector('button'), stat = f.querySelector('.fstat'), el = f.elements;
  let widget = null, token = '', last = null;
  f.hidden = false;
  const draw = () => {
    stat.className = 'fstat ' + (last?.[1] || '');
    stat.textContent = last ? TEXT[last[0]][lang === 'ru' ? 0 : 1] : '';
  };
  const say = (...m) => { last = m; draw(); };
  const mount = () => {
    if (!window.turnstile) return;
    if (widget != null) turnstile.remove(widget);
    token = '';
    widget = turnstile.render('#fcap', {
      sitekey: FORM.sitekey, theme: 'light', language: lang === 'ru' ? 'ru' : 'en', size: $('#fcap').clientWidth < 300 ? 'compact' : 'flexible',
      callback: (t) => { token = t; if (last?.[0] === 'captcha') { last = null; draw(); } },
      'expired-callback': () => { token = ''; }, 'error-callback': () => { token = ''; },
    });
  };
  near(f, () => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true; s.onload = mount; s.onerror = () => say('error', 'err');
    document.head.append(s);
  });
  addEventListener('langchange', () => { draw(); if (widget != null) mount(); });

  const bad = (key, ...names) => {
    names.forEach((n) => el[n].setAttribute('aria-invalid', 'true'));
    el[names[0]].focus(); say(key, 'err');
  };
  f.addEventListener('input', (e) => e.target.removeAttribute('aria-invalid'));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (btn.disabled) return;
    [...el].forEach((i) => i.removeAttribute('aria-invalid'));
    const d = Object.fromEntries(new FormData(f));
    for (const k in d) d[k] = d[k].trim();
    delete d['cf-turnstile-response'];
    if (!d.first || !d.message) return bad('need', ...['first', 'message'].filter((k) => !d[k]));
    if (!d.phone && !d.telegram) return bad('reach', 'phone', 'telegram');
    if (d.phone && (!/^\+?[\d\s().-]+$/.test(d.phone) || !/^\d{7,15}$/.test(d.phone.replace(/\D/g, '')))) return bad('bad', 'phone');
    if (d.telegram && !/^((https?:\/\/)?t\.me\/)?@?\w{4,32}$/i.test(d.telegram)) return bad('bad', 'telegram');
    if (!token) return say('captcha', 'err');
    btn.disabled = true; say('sending');
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch(FORM.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...d, portfolio: FORM.portfolio, captcha: token }), signal: ctl.signal });
      const j = await r.json().catch(() => ({}));
      if (j.ok) { say('ok', 'ok'); f.reset(); }
      else say({ invalid: 'bad', captcha: 'captcha', limit: 'limit' }[j.error] || 'error', 'err');
    } catch { say('error', 'err'); }
    clearTimeout(timer); btn.disabled = false;
    token = ''; if (widget != null) turnstile.reset(widget); // ответ проверки действует один раз
  });
})();
