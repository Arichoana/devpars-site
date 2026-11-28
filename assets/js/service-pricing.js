/* Shared by the static generator and by the browser. All calendar times are Berlin civil minutes. */
(function () {
  'use strict';
  const keys = ['fix', 'landing', 'website'];
  function amount(value, lang) {
    if (lang === 'fa') return new Intl.NumberFormat('fa-IR').format(value) + ' یورو';
    return lang === 'en' ? '€' + value : value + ' €';
  }
  function localMinute(instant, zone) {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).formatToParts(instant);
    const p = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute;
  }
  function activeEvent(calendar, instant) {
    if (!Number.isFinite(instant)) return null;
    const minute = localMinute(instant, calendar.timeZone);
    return calendar.events.find(event => event.start <= minute && minute <= event.end) || null;
  }
  function regularLabel(event, lang) {
    // The end is a Berlin wall-clock minute. Advance that calendar value by one minute.
    const next = new Date(Date.parse(event.end + ':00Z') + 60000).toISOString();
    const date = next.slice(8,10) + '.' + next.slice(5,7) + '.' + next.slice(0,4);
    const when = next.slice(11,16) === '00:00' ? date : date + ' · ' + next.slice(11,16);
    if (lang === 'de') return 'Regulär ab ' + when;
    if (lang === 'en') return 'Regular from ' + when;
    return 'قیمت عادی از ' + when.replace(/\d/g, n => '۰۱۲۳۴۵۶۷۸۹'[Number(n)]);
  }
  function badge(event, lang) {
    if (!event) return '';
    const [year, month, day] = event.end.slice(0, 10).split('-');
    const date = day + '.' + month + '.' + year;
    if (lang === 'de') return 'Aktionspreis bis ' + date;
    if (lang === 'en') return 'Offer valid through ' + date;
    return 'قیمت ویژه تا ' + date.replace(/\d/g, n => '۰۱۲۳۴۵۶۷۸۹'[Number(n)]);
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { keys, amount, activeEvent, badge }; return; }
  const el = document.getElementById('service-calendar');
  if (!el) return;
  const calendar = JSON.parse(el.textContent);
  const lang = document.documentElement.lang;
  let serverTime, monotonicStart, wallStart, timer, generation = 0, painted;
  function now() {
    if (!Number.isFinite(serverTime)) return NaN;
    return serverTime + Math.max(0, performance.now() - monotonicStart, Date.now() - wallStart);
  }
  function quote(key) {
    if (!keys.includes(key)) return '';
    const event = activeEvent(calendar, now());
    return [amount((event || { prices:calendar.regular }).prices[key], lang), badge(event, lang)].filter(Boolean).join(' · ');
  }
  function paint() {
    clearTimeout(timer);
    const time = now();
    const event = activeEvent(calendar, time);
    if (event !== painted) {
      painted = event;
      document.querySelectorAll('[data-service-price]').forEach(node => {
        const key = node.dataset.servicePrice;
        node.querySelector('[data-payable]').textContent = amount((event ? event.prices : calendar.regular)[key], lang);
        const reference = node.querySelector('.service-reference');
        const compare = event && calendar.regular[key] > event.prices[key];
        reference.hidden = !compare;
        reference.querySelector('[data-regular-label]').textContent = compare ? regularLabel(event, lang) : '';
        reference.querySelector('s').textContent = compare ? amount(calendar.regular[key], lang) : '';
        const tag = node.querySelector('small');
        tag.textContent = badge(event, lang);
        tag.hidden = !event;
      });
      document.querySelectorAll('[data-service-banner]').forEach(node => {
        const ticket = node.querySelector('.sale-ticket');
        ticket.hidden = !event?.mark;
        ticket.textContent = event?.mark || '';
        node.querySelector('[data-event-name]').textContent = event ? event.name[lang] : '';
        node.querySelector('[data-event-copy]').textContent = event ? event.banner[lang] : '';
        node.hidden = !event;
      });
      window.dispatchEvent(new Event('devpars:prices'));
    }
    if (Number.isFinite(time)) timer = setTimeout(paint, 60000 - (Math.floor(time) % 60000));
  }
  async function sync() {
    const id = ++generation;
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set('_pricing_clock', String(Date.now()));
    try {
      const res = await fetch(url, { method:'HEAD', cache:'no-store', credentials:'same-origin' });
      const base = Date.parse(res.headers.get('Date'));
      const age = Number(res.headers.get('Age') || 0);
      if (!res.ok || !Number.isFinite(base) || !Number.isFinite(age) || age < 0) throw Error('No server clock');
      if (id !== generation) return;
      serverTime = base + 1000 * age;
      monotonicStart = performance.now();
      wallStart = Date.now();
    } catch {
      if (id !== generation) return;
      serverTime = undefined;
    }
    paint();
  }
  window.DevParsPricing = { quote };
  window.addEventListener('pagehide', () => { generation++; serverTime = undefined; paint(); });
  window.addEventListener('pageshow', e => { if (e.persisted) sync(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { paint(); sync(); } });
  paint();
  sync();
})();
