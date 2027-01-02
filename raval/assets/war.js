/* War page and the card on the start page: gets assets/data/war_live.json every two minutes and draws it. No cookie, no third party.
   entry() must give the same result as item() in build_war.py. Only text nodes, never HTML from the data. */
(function () {
  'use strict';
  var root = document.body.getAttribute('data-root') || './', list = document.getElementById('wl-list'), home = document.getElementById('wl-home-list');
  var checked = document.getElementById('wl-checked'), old = document.getElementById('wl-old');
  if (!checked || !window.fetch) return;
  var EVERY = 110000, OLD = 3 * 3600 * 1000, last = '', filter = '', busy = false, asked = 0;
  var DAYS = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
  var MONTHS = ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'];
  var MARK = { confirmed: 'تایید شده', open: 'هنوز تایید نشده', 'false': 'شایعه بود' };
  function num(s) { return String(s).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }); }
  function hour(t) { return num(t.slice(11, 16)); }
  function day(t, short) { var y = +t.slice(0, 4), m = +t.slice(5, 7), d = +t.slice(8, 10); return num(DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ' ' + d + ' ' + MONTHS[m - 1] + (short ? '' : ' ' + y)); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) put(e, text); return e; }
  function put(e, s) { s.split(/(\{\{.+?\}\})/).forEach(function (x) { if (!x) return; if (x.slice(0, 2) === '{{') { var b = document.createElement('bdi'); b.lang = 'de'; b.textContent = x.slice(2, -2); e.appendChild(b); } else e.appendChild(document.createTextNode(x)); }); }
  function time(t) { var e = el('time', '', hour(t)); e.setAttribute('datetime', t); return e; }
  function entry(x) {
    var a = el('article', 'wl-item'), top = el('div', 'wl-top'), links = el('div', 'wl-links');
    a.id = 'e-' + x.id; a.setAttribute('data-tags', (x.tags || []).join(' '));
    top.appendChild(time(x.time)); top.appendChild(el('span', 'wl-mark wl-' + x.status, MARK[x.status]));
    if (x.fixed) top.appendChild(el('span', 'wl-fix', 'اصلاح شد، ' + (x.fixed.slice(0, 10) !== x.time.slice(0, 10) ? day(x.fixed, true) + '، ' : '') + 'ساعت ' + hour(x.fixed)));
    a.appendChild(top); a.appendChild(el('h3', '', x.title)); a.appendChild(el('p', '', x.text));
    if (x.more && (x.more.path || /^https:\/\//.test(x.more.url))) { var m = el('a', '', x.more.text); m.setAttribute('href', x.more.path ? root + x.more.path : x.more.url); if (!x.more.path) { m.target = '_blank'; m.rel = 'noopener noreferrer'; } links.appendChild(m); a.appendChild(links); }
    if (x.sources) { var r = el('div', 'wl-src'); r.appendChild(el('span', '', 'منبع:')); x.sources.forEach(function (s) { if (!/^https:\/\//.test(s.url)) return; var l = el('a', '', s.name); l.href = s.url; l.target = '_blank'; l.rel = 'noopener noreferrer'; r.appendChild(l); }); a.appendChild(r); }
    return a;
  }
  function age() { if (old) old.hidden = !(Date.now() - new Date(checked.getAttribute('datetime')).getTime() > OLD); }
  function show() {
    if (!list) return; var n = 0, head = null, used = false;
    [].forEach.call(list.children, function (c) {
      if (c.className === 'wl-day') { if (head) head.hidden = !used; head = c; used = false; return; }
      var on = !filter || (' ' + c.getAttribute('data-tags') + ' ').indexOf(' ' + filter + ' ') !== -1; c.hidden = !on; if (on) { n++; used = true; }
    });
    if (head) head.hidden = !used; document.getElementById('wl-none').hidden = n > 0;
  }
  function draw(d) {
    checked.setAttribute('datetime', d.checked); checked.textContent = day(d.checked, !list) + '، ساعت ' + hour(d.checked); age();
    var now = JSON.stringify(d.entries); if (now === last) return; var first = !last; last = now;
    if (home) { home.textContent = ''; d.entries.filter(function (x) { return !x.service; }).slice(0, 2).forEach(function (x) { var li = el('li'), s = el('span', '', x.title); if (x.status !== 'confirmed') s.appendChild(el('small', '', MARK[x.status])); li.appendChild(time(x.time)); li.appendChild(s); home.appendChild(li); }); }
    if (!list) return;
    var had = {}, marked = {}, fresh = 0, keep = null, y = 0, f = document.createDocumentFragment(), dd = '';
    [].forEach.call(list.querySelectorAll('.wl-item'), function (c) { had[c.id] = 1; if (/wl-new/.test(c.className)) marked[c.id] = 1; var r = c.getBoundingClientRect(); if (!keep && !c.hidden && r.bottom > 90) { keep = c.id; y = r.top; } });
    d.entries.forEach(function (x) {
      if (x.time.slice(0, 10) !== dd) { dd = x.time.slice(0, 10); f.appendChild(el('h2', 'wl-day', day(x.time))); }
      var a = entry(x); if (!had[a.id]) fresh++; if (!had[a.id] || marked[a.id]) a.className += ' wl-new'; f.appendChild(a);
    });
    var focus = document.activeElement && list.contains(document.activeElement) ? document.activeElement.getAttribute('href') : null, down = list.getBoundingClientRect().top < 60;
    list.textContent = ''; list.appendChild(f); show();
    if (focus) [].some.call(list.querySelectorAll('a'), function (l) { if (l.getAttribute('href') !== focus) return false; l.focus({ preventScroll: true }); return true; });
    var k = down && keep && document.getElementById(keep); if (k && !k.hidden) window.scrollBy(0, k.getBoundingClientRect().top - y);  // the reader stays where he is
    if (fresh) {
      var t = fresh === 1 ? 'یه خبر تازه اومد' : num(fresh) + ' خبر تازه اومد', j = document.getElementById('wl-jump');
      document.getElementById('wl-say').textContent = t; if (down && !first) { j.textContent = t + '، ببین'; j.hidden = false; }
    }
  }
  function ask() {
    if (busy || document.hidden) return; busy = true; asked = Date.now();
    fetch(root + 'assets/data/war_live.json?t=' + asked, { cache: 'no-store', credentials: 'omit' }).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) { if (d && d.checked && d.entries && new Date(d.checked) >= new Date(checked.getAttribute('datetime'))) draw(d); }).catch(function () {}).then(function () { busy = false; age(); });
  }
  if (list) {
    [].forEach.call(document.querySelectorAll('.wl-filter button'), function (b) { b.addEventListener('click', function () { filter = b.getAttribute('data-f'); [].forEach.call(document.querySelectorAll('.wl-filter button'), function (o) { o.setAttribute('aria-pressed', String(o === b)); }); show(); }); });
    var j = document.getElementById('wl-jump'); j.addEventListener('click', function () { j.hidden = true; window.scrollTo({ top: Math.max(0, list.getBoundingClientRect().top + window.pageYOffset - 120), behavior: 'auto' }); });
  }
  age(); ask(); setInterval(ask, EVERY); setInterval(age, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - asked > 20000) ask(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) ask(); });
})();
