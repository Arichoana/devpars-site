/* Search over guides, letters and all news days. Data: assets/search.json, rebuilt with every news day. */
(function () {
  'use strict';
  var input = document.getElementById('search-input'), box = document.getElementById('search-results'), clear = document.getElementById('search-clear');
  if (!input || !box || !window.fetch) return;
  document.documentElement.classList.add('has-search-panel');
  var root = document.body.getAttribute('data-root') || './', data = null, loading = null, current = [], failed = false;
  var STOP = ' ها های هایی ی ام ات اش رو را از به تو در و که با برای یه یک این اون هم می نمی من تا یا اگه اگر چه چی چطور چطوری چگونه ایا کنم کن داره دارم المان be az dar ro ra va man chetor chetori chand mikham der die das und fur ein eine im zu mit ich wie ';
  // words people type for the same thing; every group works in all directions
  var SAME = ['اجاره کرایه miete ejare ejareh keraye kerayeh', 'صاحبخونه صاحبخانه صابخونه موجر vermieter sahebkhone sabkhone', 'ودیعه رهن کاوتسیون کاوسیون kaution vadie vadiye', 'وونگلد وونگلت wohngeld', 'خونه خانه مسکن wohnung khoone khooneh khone khune khane maskan', 'خانواده فامیل پدر مادر والدین pedar madar valedein khanevade eltern familiennachzug',
    'شغل کار استخدام نیرو job arbeit arbeitsplatz kar shoghl', 'اخراج فسخ لغو کنسل cancel canceled kundigung kundigen ekhraj faskh', 'حقوق دستمزد lohn gehalt hoghoogh hoghugh hoghogh hoquq dastmozd', 'جریمه بوسگلد bussgeld strafe jarime', 'بیمه کرانکن کاسه krankenkasse versicherung bime bimeh',
    'بانک حساب اشپارکاسه konto bank sparkasse hesab banki', 'بلیت بلیط تیکت ticket deutschlandticket', 'قطار مترو اتوبوس بان bahn zug bus', 'ماشین خودرو اتومبیل auto', 'اقامت ویزا aufenthalt aufenthaltstitel visum eghamat eqamat viza', 'پاس پاسپورت گذرنامه pass reisepass pasport gozarname',
    'پناهندگی پناهنده پناهجو asyl panahande panahandegi', 'دعوتنامه دعوت einladung davatname davatnameh davat', 'برق strom', 'گاز شوفاژ گرمایش gas heizung', 'مالیات مالیاتی فینانس اشتویر steuer finanzamt steuererklarung maliat maliyat', 'دکتر پزشک بیمارستان درمان arzt doktor pezeshk', 'بچه کودک فرزند مهد kind kita kindergeld bache bacheh koodak',
    'جاب سنتر جابسنتر بورگرگلد jobcenter burgergeld grundsicherung', 'مدرسه دانشگاه تحصیل schule madrese daneshgah', 'سگ گربه حیوان haustier hund katze sag gorbe', 'گارانتی پس مرجوع widerruf ruckgabe', 'اعتراض شکایت widerspruch eteraz shekayat', 'پلیس کلاهبرداری کلاهبردار polizei betrug', 'خودکشی افسردگی روان زلزورگه',
    'دائم دایم دائمی unbefristet niederlassung niederlassungserlaubnis نیدرلاسونگ daem dayem daemi', 'تابعیت شهروندی einburgerung staatsangehorigkeit staatsburgerschaft tabeiat tabeyat shahrvandi', 'تمدید verlangerung verlangern tamdid',
    'مریض مریضی بیمار بیماری استعلاجی کرانک krank krankmeldung krankschreibung bimari mariz marizi estelaji', 'گواهینامه رانندگی fuhrerschein govahiname govahinameh ranandegi', 'پرستاری پرستار مراقبت سالمند pflege pflegegeld parastari parastar moraghebat',
    'مهلت فریست frist fristen mohlat', 'ارزشیابی ارزیابی هم‌ارزی آنابین زاب anerkennung anabin zab zeugnisbewertung gleichwertigkeit arzeshyabi arzyabi', 'آبی بلوکارت بلو blaue blue bluecard abi', 'نامه brief nameh', 'بیکاری بیکار arbeitslos arbeitslosengeld sperrzeit bikari bikar', 'طلاق جدایی جدا scheidung trennung talagh talaq jodayi', 'مهریه سکه مهر morgengabe brautgabe mehrieh mehriye mahrie', 'دانشجو دانشجویی student studium daneshjoo daneshju daneshjooyi', 'مسدود بلوکه بلاک sperrkonto geblockt masdod', 'باردار حامله بارداری زایمان schwanger bardar hamele', 'پول pool pul',
    'اورژانس اضطراری notruf notfall orjans', 'حواله صرافی havale sarrafi', 'کتک خشونت frauenhaus gewalt', 'لغت دیکشنری worterbuch loghat dictionary', 'پرواز هواپیما flug fluge parvaz havapeyma', 'جنگ حمله بمباران krieg jang hamle', 'استرس اضطراب نگرانی seelsorge telefonseelsorge'].map(function (g) { return norm(g).split(' '); }); // norm: «steuer» is stored as «steur», so the list must be too

  function norm(s) {
    s = (window.ravalNormalize ? window.ravalNormalize(s) : String(s).toLowerCase());
    s = s.replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
    return s.replace(/[^0-9a-z\u0600-\u06FF]+/g, ' ').replace(/[\u060C\u061B\u061F\u066A-\u066C]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function near(a, b) { // one wrong, missing, extra or swapped letter
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0, j = a.length, k = b.length;
    while (i < j && i < k && a[i] === b[i]) i++;
    while (j > i && k > i && a[j - 1] === b[k - 1]) { j--; k--; }
    if (j - i <= 1 && k - i <= 1) return true;
    return j - i === 2 && k - i === 2 && a[i] === b[i + 1] && a[i + 1] === b[i];
  }
  function hit(q, w, strict) { // strict: running text, only real hits, no guessing
    if (w === q) return 1;
    if (strict) return q.length >= 4 && w.indexOf(q) === 0 && w.length - q.length <= 3 ? 0.7 : 0;
    if (q.length >= 2 && w.indexOf(q) === 0) return q.length === 2 ? 0.5 : 0.85;
    if (q.indexOf(w) === 0 && ((w.length >= 4 && q.length - w.length <= 2) || (w.length >= 2 && /^[متشی]$/.test(q.slice(w.length))))) return 0.7;
    if (q.length >= 4 && w.indexOf(q) > 0) return 0.5;
    if (q.length >= 4 && w.length >= 4 && !/\d/.test(q) && near(q, w)) return 0.45;
    return 0;
  }
  function field(q, list, squashed, strict) {
    var best = 0, i, s;
    for (i = 0; i < list.length && best < 1; i++) { s = hit(q, list[i], strict); if (s > best) best = s; }
    if (best < 0.8 && q.length >= 5 && squashed.indexOf(q) !== -1) best = 0.8;
    return best;
  }
  function one(q, o) { return Math.max(5 * field(q, o.A, o.As), 3.5 * field(q, o.B, o.Bs), 1.2 * field(q, o.C, '', true)); }
  function score(q, o) {
    var s = one(q, o);
    SAME.forEach(function (g) {
      if (g.indexOf(q) === -1) return;
      g.forEach(function (w) { if (w !== q) s = Math.max(s, 0.65 * (o.A.indexOf(w) !== -1 ? 5 : o.B.indexOf(w) !== -1 ? 3.5 : o.C.indexOf(w) !== -1 ? 1.2 : 0)); });
    });
    return s;
  }
  function find(text) {
    var all = norm(text).split(' ').filter(Boolean), qs = all.filter(function (w) { return STOP.indexOf(' ' + w + ' ') === -1; });
    if (!qs.length) qs = all;
    if (!qs.length) return { items: [], loose: false };
    var full = [], part = [], joined = qs.join('');
    data.forEach(function (o, n) {
      var sum = 0, got = 0;
      qs.forEach(function (q) { var s = score(q, o); if (s > 0) { got++; sum += s; } });
      if (got < qs.length && qs.length > 1 && joined.length >= 5 && (o.As + ' ' + o.Bs).indexOf(joined) !== -1) { got = qs.length; sum += 4; }
      if (!got) return;
      var r = { o: o, s: sum / qs.length + (o.k === 'خبر' ? 0 : 0.9) - n / 1000 };
      if (got === qs.length) full.push(r); else if (sum >= 1.5) part.push(r);
    });
    var use = full.length ? full : part;
    use.sort(function (a, b) { return b.s - a.s; });
    if (use.length && use[0].s >= 3) { var top = use[0].s; use = use.filter(function (r) { return r.s >= top * 0.5; }); } // a clear hit: no far-fetched tail
    return { items: use.map(function (r) { return r.o; }), loose: !full.length && part.length > 0 };
  }
  function load() {
    if (!loading) {
      loading = fetch(root + 'assets/search.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
        d.forEach(function (o) { o.A = o.a.split(' '); o.B = o.b.split(' '); o.C = o.c ? o.c.split(' ') : []; o.As = o.a.replace(/ /g, ''); o.Bs = o.b.replace(/ /g, ''); });
        data = d; failed = false;
      }).catch(function () { failed = true; loading = null; });
    }
    return loading;
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function fa(n) { return String(n).replace(/\d/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'[+c]; }); }
  function close() { box.hidden = true; input.setAttribute('aria-expanded', 'false'); }
  function draw() {
    var q = input.value.trim();
    if (clear) clear.classList.toggle('visible', q.length > 0);
    if (!q) { close(); box.textContent = ''; current = []; return; }
    box.textContent = '';
    if (!data) { box.appendChild(el('p', 'sr-note', failed ? 'الان به فهرست وصل نشدم. اینترنتت رو ببین و دوباره بزن.' : 'یه لحظه…')); show(); return; }
    var r = find(q), LIMIT = 8; current = r.items;
    if (!r.items.length) {
      box.appendChild(el('p', 'sr-note', 'درباره «' + q + '» هنوز چیزی تو سایت نداریم. یه کلمه‌ی ساده‌تر بزن، مثلا اجاره، شغل یا دعوت‌نامه.'));
      var all = el('a', 'sr-all', 'همه‌ی راهنماها رو ببین'); all.href = root + 'guide/'; box.appendChild(all);
      show(); return;
    }
    box.appendChild(el('p', 'sr-note', r.loose ? 'دقیقا همین رو نداریم، این‌ها نزدیکن:' : fa(r.items.length) + ' نتیجه'));
    var ul = el('ul', 'sr-list');
    r.items.slice(0, LIMIT).forEach(function (o) {
      var li = el('li'), a = el('a', 'sr-item'), b = el('span', 'sr-body'), k = el('span', 'sr-kind', o.k);
      a.href = root + o.u; k.setAttribute('data-kind', o.k);
      b.appendChild(el('span', 'sr-title', o.t)); if (o.s) { var s = el('span', 'sr-sub', o.s); s.dir = 'auto'; b.appendChild(s); }
      a.appendChild(k); a.appendChild(b); li.appendChild(a); ul.appendChild(li);
    });
    box.appendChild(ul);
    if (r.items.length > LIMIT) box.appendChild(el('p', 'sr-note', fa(r.items.length - LIMIT) + ' مورد دیگه هم هست، یه کلمه بیشتر بنویس.'));
    show();
  }
  function show() { box.hidden = false; input.setAttribute('aria-expanded', 'true'); }
  function run() { if (!data) { draw(); load().then(draw); } else draw(); }
  window.ravalFind = function (q) { return load().then(function () { return find(q).items; }); };

  input.addEventListener('focus', function () { load(); if (input.value.trim()) run(); });
  input.addEventListener('input', run);
  input.addEventListener('keydown', function (e) {
    var links = box.querySelectorAll('.sr-item');
    if (e.key === 'Escape') { close(); }
    else if (e.key === 'ArrowDown' && links.length) { e.preventDefault(); links[0].focus(); }
    else if (e.key === 'Enter' && links.length) { e.preventDefault(); links[0].click(); }
  });
  box.addEventListener('keydown', function (e) {
    var links = Array.prototype.slice.call(box.querySelectorAll('.sr-item')), i = links.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' && links[i + 1]) { e.preventDefault(); links[i + 1].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); (links[i - 1] || input).focus(); }
    else if (e.key === 'Escape') { input.focus(); close(); }
  });
  if (clear) clear.addEventListener('click', function () { input.value = ''; draw(); input.focus(); });
  document.addEventListener('click', function (e) { if (!e.target.closest('.search-wrap')) close(); });
  if (input.value.trim()) run();
})();
