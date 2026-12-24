/* Fill-in form for the letter pages. Everything stays in this browser tab: no request, no storage. */
(function () {
  'use strict';
  var src = document.getElementById('letter-data');
  var pre = document.getElementById('sample-letter');
  if (!src || !pre) return;
  var L = JSON.parse(src.textContent);
  var F = L.fields;
  var values = {};
  var picked = []; // numbers of the chosen ready sentences
  if (L.extra) F.own = ['', '', 'text'];
  var sigImg = null; // {url, jpg, w, h}
  var $ = function (id) { return document.getElementById(id); };
  var form = $('lf-form');
  var statusEl = $('lf-status');
  var MISSING = '____________';
  var IN_APP = /Instagram|FBAN|FBAV|FB_IAB/i.test(navigator.userAgent);
  var IN_APP_HINT = 'اگه چیزی باز نشد، از منوی سه‌نقطه‌ی بالا سایت رو تو مرورگر گوشیت باز کن و دوباره امتحان کن. متن نامه رو همین‌جا هم می‌تونی کپی کنی';
  // Android only: a link that hands this page to the phone's own browser. iPhones have nothing like it, there the text stays.
  var ANDROID_APP = IN_APP && /Android/i.test(navigator.userAgent);
  function outLink() {
    var a = document.createElement('a'), scheme = location.protocol.slice(0, -1), page = location.host + location.pathname;
    a.className = 'lf-out';
    a.href = 'intent://' + page + '#Intent;scheme=' + scheme + ';action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url=' + encodeURIComponent(scheme + '://' + page) + ';end';
    a.textContent = 'باز کردن تو مرورگر گوشی';
    return a;
  }
  function inAppNote(what) {
    if (!ANDROID_APP) { say(IN_APP_HINT, true); return; }
    say(what + ' با دکمه‌ی پایین برو تو مرورگر گوشیت. اونجا فرم خالیه، پس اگه این‌جا چیزی نوشتی، اول متن نامه رو کپی کن. اگه اینستاگرام پرسید، Continue یا همون «ادامه» رو بزن', true);
    if (!statusEl.nextElementSibling || statusEl.nextElementSibling.className !== 'lf-out') statusEl.insertAdjacentElement('afterend', outLink());
  }

  function latinDigits(s) {
    return s.replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; });
  }
  function clean(s) {
    return latinDigits(s).replace(/\r/g, '').split('\n').map(function (l) { return l.replace(/[ \t]+/g, ' ').trim(); }).filter(Boolean).join('\n');
  }
  function deDate(iso) {
    var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || '');
    return m ? m[3] + '.' + m[2] + '.' + m[1] : '';
  }
  function get(k) {
    var type = F[k][2];
    if (k === 'ort') return clean(values.plzort || '').replace(/^[A-Za-z]{0,2}-?\d{4,5}\s*/, '').split(',')[0];
    if (k === 'days') {
      if (!values.from || !values.to) return '';
      var n = Math.round((Date.parse(values.to) - Date.parse(values.from)) / 864e5) + 1;
      return n > 0 ? String(n) : '';
    }
    if (type === 'date' || type === 'today') return deDate(values[k]);
    if (type === 'num') return clean(values[k] || '').replace(/\s*(€|euro|یورو)$/i, '');
    var s = clean(values[k] || '');
    return k === 'own' && s && !/[.!?:]$/.test(s) ? s + '.' : s;
  }
  // The letter with the chosen sentences and the person's own one as an extra paragraph
  function blocks() {
    var own = L.extra ? get('own') : '';
    if (!picked.length && !own) return L.blocks;
    var s = L.extra.lines.filter(function (_, i) { return picked.indexOf(i) >= 0; });
    if (own) s.push('[[own]]');
    var b = L.blocks.slice();
    b.splice(L.extra.after + 1, 0, s.join(' '));
    return b;
  }
  // One block of the letter -> [{t: text} | {k: key, t: value}]
  function parts(block) {
    var out = [];
    var re = /\[\[(\?)?(\w+)(?:\|([^|\]]*)\|([^\]]*))?\]\]/g;
    var last = 0;
    var m;
    while ((m = re.exec(block))) {
      if (m.index > last) out.push({ t: block.slice(last, m.index) });
      if (m[1]) out.push({ t: values[m[2]] === '1' ? m[4] : m[3] });
      else out.push({ k: m[2], t: m[2] === 'sig' ? '' : get(m[2]) });
      last = re.lastIndex;
    }
    if (last < block.length) out.push({ t: block.slice(last) });
    return out;
  }
  function missing() {
    var seen = {};
    blocks().forEach(function (b) {
      parts(b).forEach(function (p) { if (p.k && p.k !== 'sig' && !p.t) seen[p.k === 'ort' ? 'plzort' : p.k === 'days' ? 'to' : p.k] = 1; });
    });
    return Object.keys(seen);
  }

  function render() {
    pre.textContent = '';
    var skip = L.sig === 'optional' && !sigImg; // no signature needed: no empty line either
    var all = blocks(), more = all.length > L.blocks.length ? L.extra.after + 1 : -1;
    all.forEach(function (b, i) {
      if (skip) b = b.replace('[[sig]]\n', '');
      if (i) pre.appendChild(document.createTextNode('\n\n'));
      parts(b).forEach(function (p) {
        if (!p.k && i !== more) { pre.appendChild(document.createTextNode(p.t)); return; }
        var s = document.createElement('span');
        if (p.k === 'sig' && sigImg) {
          var im = document.createElement('img');
          im.src = sigImg.url; im.alt = 'Unterschrift'; im.className = 'lf-sig-in';
          s.appendChild(im);
        } else {
          s.className = p.t ? 'lf-on' : p.k === 'sig' ? 'lf-off lf-sigph' : 'lf-off';
          s.textContent = p.t || '[' + (F[p.k][1]) + ']';
        }
        pre.appendChild(s);
      });
    });
    if (L.extra) Array.prototype.forEach.call(form.querySelectorAll('[data-x]'), function (r) { // «ich» or «wir», as chosen above
      r.querySelector('.lf-line-de').textContent = parts(L.extra.lines[+r.getAttribute('data-x')]).map(function (p) { return p.t; }).join('');
    });
    var n = missing().length;
    var c = $('lf-count');
    if (c) c.textContent = n ? String(n).replace(/\d/g, function (x) { return '۰۱۲۳۴۵۶۷۸۹'[x]; }) + ' جا هنوز خالیه' : 'همه‌ی جاها پر شد';
    if (c) c.classList.toggle('done', !n);
  }

  /* ---------- form ---------- */
  form.addEventListener('input', function (e) {
    var k = e.target.getAttribute('data-k');
    if (!k) return;
    values[k] = e.target.value;
    var w = e.target.parentElement.querySelector('.lf-warn');
    if (w) w.hidden = !/[\u0600-\u06EF\u06FA-\u06FF]/.test(e.target.value);
    render();
  });
  form.addEventListener('click', function (e) {
    var r = e.target.closest ? e.target.closest('[data-x]') : null;
    if (r) {
      var x = +r.getAttribute('data-x'), at = picked.indexOf(x);
      if (at < 0) picked.push(x); else picked.splice(at, 1);
      r.setAttribute('aria-pressed', at < 0 ? 'true' : 'false');
      render();
      return;
    }
    var b = e.target.closest ? e.target.closest('[data-set]') : null;
    if (!b) return;
    var k = b.getAttribute('data-for');
    values[k] = b.getAttribute('data-set');
    var input = form.querySelector('[data-k="' + k + '"]');
    if (input) { input.value = values[k]; var w = input.parentElement.querySelector('.lf-warn'); if (w) w.hidden = true; }
    Array.prototype.forEach.call(form.querySelectorAll('[data-for="' + k + '"]'), function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
    render();
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  var openBtn = $('lf-open');
  openBtn.addEventListener('click', function () {
    var show = form.hidden;
    form.hidden = !show;
    openBtn.setAttribute('aria-expanded', show ? 'true' : 'false');
    openBtn.querySelector('span').textContent = show ? 'بستن فرم' : 'نامه رو برام پر کن';
  });
  $('lf-show').addEventListener('click', function () { pre.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  Array.prototype.forEach.call(form.querySelectorAll('[data-type="today"]'), function (i) {
    var d = new Date();
    i.value = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    values[i.getAttribute('data-k')] = i.value;
  });
  if (IN_APP) {
    var hint = $('lf-inapp');
    if (ANDROID_APP) {
      hint.textContent = 'الان داخل اینستاگرامی و پی‌دی‌اف این‌جا دانلود نمی‌شه. قبل از پر کردن فرم، با این دکمه برو تو مرورگر گوشیت:';
      hint.appendChild(outLink());
      hint.appendChild(document.createTextNode('اگه اینستاگرام پرسید، Continue یا همون «ادامه» رو بزن. اگه باز نشد، از منوی سه‌نقطه‌ی بالا همین کار رو بکن.'));
    }
    hint.hidden = false;
  }

  /* ---------- signature ---------- */
  function setSig(canvas) { // black ink on transparent canvas -> trimmed picture
    var c = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height, px = c.getImageData(0, 0, W, H).data;
    var x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0 || x1 - x0 < 8) { sigImg = null; $('lf-sig-prev').hidden = true; render(); return false; }
    var w = x1 - x0 + 9, h = y1 - y0 + 9;
    var o = document.createElement('canvas'); o.width = w; o.height = h;
    o.getContext('2d').drawImage(canvas, 4 - x0, 4 - y0);
    var j = document.createElement('canvas'); j.width = w; j.height = h;
    var jc = j.getContext('2d'); jc.fillStyle = '#fff'; jc.fillRect(0, 0, w, h); jc.drawImage(o, 0, 0);
    sigImg = { url: o.toDataURL('image/png'), jpg: j.toDataURL('image/jpeg', 0.92), w: w, h: h };
    var im = document.createElement('img'); im.src = sigImg.url; im.alt = 'امضای تو';
    $('lf-sig-img').textContent = ''; $('lf-sig-img').appendChild(im); $('lf-sig-prev').hidden = false;
    render();
    return true;
  }
  var pad = $('lf-pad');
  if (pad) {
    var pc = pad.getContext('2d'), drawing = false, lx = 0, ly = 0;
    var at = function (e) { var r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * pad.width / r.width, (e.clientY - r.top) * pad.height / r.height]; };
    pad.addEventListener('pointerdown', function (e) { drawing = true; var p = at(e); lx = p[0]; ly = p[1]; if (pad.setPointerCapture) try { pad.setPointerCapture(e.pointerId); } catch (x) { /* no active pointer */ } e.preventDefault(); });
    pad.addEventListener('pointermove', function (e) {
      if (!drawing) return;
      var p = at(e); pc.strokeStyle = '#14213d'; pc.lineWidth = 5; pc.lineCap = 'round'; pc.lineJoin = 'round';
      pc.beginPath(); pc.moveTo(lx, ly); pc.lineTo(p[0], p[1]); pc.stroke(); lx = p[0]; ly = p[1]; e.preventDefault();
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { pad.addEventListener(n, function () { if (drawing) { drawing = false; setSig(pad); } }); });
    $('lf-file').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      var u = URL.createObjectURL(f), im = new Image();
      im.onerror = function () { URL.revokeObjectURL(u); say('این فایل عکس نبود، یه عکس دیگه انتخاب کن', true); };
      im.onload = function () {
        URL.revokeObjectURL(u);
        var k = Math.min(1, 900 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        var x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height);
        // Paper out, ink stays: compare every pixel with the brightness of the paper around it
        var d = x.getImageData(0, 0, c.width, c.height), a = d.data, n = c.width * c.height, B = 24, gw = Math.ceil(c.width / B), gh = Math.ceil(c.height / B), top = new Float32Array(gw * gh), i, g;
        var lum = new Float32Array(n);
        for (i = 0; i < n; i++) { lum[i] = a[i * 4 + 3] < 30 ? 255 : 0.3 * a[i * 4] + 0.59 * a[i * 4 + 1] + 0.11 * a[i * 4 + 2]; g = Math.floor(Math.floor(i / c.width) / B) * gw + Math.floor((i % c.width) / B); if (lum[i] > top[g]) top[g] = lum[i]; }
        for (i = 0; i < n; i++) {
          g = Math.floor(Math.floor(i / c.width) / B) * gw + Math.floor((i % c.width) / B);
          var al = Math.max(0, Math.min(1, (top[g] - lum[i] - 38) / 50));
          a[i * 4] = 20; a[i * 4 + 1] = 33; a[i * 4 + 2] = 61; a[i * 4 + 3] = Math.round(al * 255);
        }
        x.putImageData(d, 0, 0);
        if (!setSig(c)) say('امضا تو عکس پیدا نشد. رو کاغذ سفید با خودکار پررنگ امضا کن و از نزدیک عکس بگیر', true);
      };
      im.src = u;
    });
    $('lf-sig-clear').addEventListener('click', function () { pc.clearRect(0, 0, pad.width, pad.height); sigImg = null; $('lf-sig-prev').hidden = true; render(); });
  }
  function say(t, warn) { statusEl.textContent = t; statusEl.classList.toggle('warn', !!warn); }

  /* ---------- one page layout for PDF and print, A4 in points ---------- */
  var HW = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  function width(s, bold) {
    var w = 0;
    for (var i = 0; i < s.length; i++) {
      var ch = s[i] === 'ß' ? 'b' : '„“”'.indexOf(s[i]) >= 0 ? '(' : (s[i].normalize ? s[i].normalize('NFD')[0] : s[i]);
      w += HW[ch.charCodeAt(0) - 32] || 556;
    }
    return w * 11 / 1000 * (bold ? 1.08 : 1);
  }
  function wrap(line, max, bold) {
    var out = [], cur = '';
    line.split(' ').forEach(function (w) {
      while (width(w, bold) > max) { var n = w.length; while (width(w.slice(0, n), bold) > max) n--; if (cur) { out.push(cur); cur = ''; } out.push(w.slice(0, n)); w = w.slice(n); }
      var t = cur ? cur + ' ' + w : w;
      if (width(t, bold) > max) { out.push(cur); cur = w; } else cur = t;
    });
    out.push(cur);
    return out;
  }
  function layout() {
    var X = 71, MAX = 595 - 71 - 57, LH = 15, pages = [[]], y = 62;
    var put = function (t, bold, right) {
      if (y > 785) { pages.push([]); y = 72; }
      pages[pages.length - 1].push({ x: right ? X + MAX - width(t, bold) : X, y: y, t: t, b: bold }); y += LH;
    };
    blocks().forEach(function (b, i) {
      var ps = parts(b);
      var text = ps.map(function (p) { return p.k === 'sig' ? '\u0001' : (p.k && !p.t ? MISSING : p.t); }).join('');
      if (i === 1 && y < 156) y = 156; // address stands in the window of a DIN long envelope
      if (i === 2) y = Math.max(y, 262);
      text.split('\n').forEach(function (line) {
        if (line === '\u0001') {
          if (y > 730) { pages.push([]); y = 72; }
          if (sigImg) {
            var k = Math.min(150 / sigImg.w, 48 / sigImg.h);
            pages[pages.length - 1].push({ img: 1, x: X, y: y - 12, w: sigImg.w * k, h: sigImg.h * k }); y += sigImg.h * k + 6;
          } else y += L.sig === 'optional' ? 0 : 40;
          return;
        }
        wrap(line, MAX, i === 3).forEach(function (l) { put(l, i === 3, i === 2); });
      });
      y += i === 2 || i === 3 ? 20 : LH - 3;
    });
    return pages;
  }

  /* ---------- PDF without any library ---------- */
  var CP = { '€': 128, '‚': 130, '„': 132, '…': 133, 'Š': 138, 'Œ': 140, 'Ž': 142, '‘': 145, '’': 146, '“': 147, '”': 148, '–': 150, '—': 151, 'š': 154, 'œ': 156, 'ž': 158, 'Ÿ': 159 };
  function ansi(s) {
    var o = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i), v = CP[s[i]] || ((c >= 32 && c < 127) || (c >= 160 && c < 256) ? c : 0);
      if (!v) return null;
      o += v === 40 || v === 41 || v === 92 ? '\\' + s[i] : String.fromCharCode(v);
    }
    return o;
  }
  function jpgBytes(url) { return atob(url.split(',')[1]); }
  function makePdf() {
    var pages = layout();
    var plain = pages.every(function (p) { return p.every(function (o) { return o.img || ansi(o.t) !== null; }); });
    var objs = [], add = function (s) { objs.push(s); return objs.length; };
    var image = function (url, w, h) { var b = jpgBytes(url); return add('<< /Type /XObject /Subtype /Image /Width ' + w + ' /Height ' + h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + b.length + ' >>\nstream\n' + b + '\nendstream'); };
    add(''); add('');
    var f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    var f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    var sig = plain && sigImg ? image(sigImg.jpg, sigImg.w, sigImg.h) : 0;
    return Promise.all(pages.map(function (p) { return plain ? null : drawPage(p); })).then(function (pics) {
      var kids = pages.map(function (p, n) {
        var s = '', x = '';
        if (plain) {
          p.forEach(function (o) {
            s += o.img ? 'q ' + o.w.toFixed(2) + ' 0 0 ' + o.h.toFixed(2) + ' ' + o.x + ' ' + (842 - o.y - o.h).toFixed(2) + ' cm /S Do Q\n'
              : 'BT /' + (o.b ? 'F2' : 'F1') + ' 11 Tf ' + o.x.toFixed(2) + ' ' + (842 - o.y).toFixed(2) + ' Td (' + ansi(o.t) + ') Tj ET\n';
          });
          x = sig ? '/XObject << /S ' + sig + ' 0 R >>' : '';
        } else {
          x = '/XObject << /P ' + image(pics[n].url, pics[n].w, pics[n].h) + ' 0 R >>';
          s = 'q 595 0 0 842 0 0 cm /P Do Q\n';
        }
        var c = add('<< /Length ' + s.length + ' >>\nstream\n' + s + 'endstream');
        return add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ' + f1 + ' 0 R /F2 ' + f2 + ' 0 R >> ' + x + ' >> /Contents ' + c + ' 0 R >>');
      });
      objs[0] = '<< /Type /Catalog /Pages 2 0 R /Lang (de-DE) >>';
      objs[1] = '<< /Type /Pages /Count ' + kids.length + ' /Kids [' + kids.map(function (k) { return k + ' 0 R'; }).join(' ') + '] >>';
      var out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', off = [];
      objs.forEach(function (o, i) { off.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
      var at = out.length;
      out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + off.map(function (o) { return ('000000000' + o).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + at + '\n%%EOF';
      var u = new Uint8Array(out.length);
      for (var i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255;
      return new Blob([u], { type: 'application/pdf' });
    });
  }
  // Names with letters outside the PDF standard font, for example Turkish or Persian: the page becomes a sharp picture
  function drawPage(items) {
    var k = 200 / 72, c = document.createElement('canvas'); c.width = Math.round(595 * k); c.height = Math.round(842 * k);
    var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; x.textBaseline = 'alphabetic'; x.direction = 'ltr';
    var img = items.filter(function (o) { return o.img; })[0];
    items.forEach(function (o) { if (!o.img) { x.font = (o.b ? 'bold ' : '') + 11 * k + 'px Helvetica, Arial, sans-serif'; x.fillText(o.t, o.x * k, o.y * k); } });
    var done = function () { return { url: c.toDataURL('image/jpeg', 0.92), w: c.width, h: c.height }; };
    if (!img) return Promise.resolve(done());
    return new Promise(function (r) { var im = new Image(); im.onload = function () { x.drawImage(im, img.x * k, img.y * k, img.w * k, img.h * k); r(done()); }; im.src = sigImg.url; });
  }
  function note(okText) {
    var n = missing().length;
    if (n) say((okText + ' چند جا هنوز خالیه و با خط نشون داده شده، قبل از فرستادن پرشون کن').trim(), true); else say(okText);
  }
  $('lf-pdf').addEventListener('click', function () {
    makePdf().then(function (blob) {
      var a = document.createElement('a'), u = URL.createObjectURL(blob);
      a.href = u; a.download = L.slug + '.pdf';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
      if (IN_APP) inAppNote('پی‌دی‌اف داخل اینستاگرام دانلود نمی‌شه.'); else note('پی‌دی‌اف آماده شد.');
    }).catch(function () { say('پی‌دی‌اف ساخته نشد. دکمه‌ی چاپ رو بزن یا متن رو کپی کن', true); });
  });
  // The print rules exist only while this letter is being printed, so every other page prints normally
  var PRINT_CSS = '@page{size:A4;margin:0}@media screen{#print-sheet{display:none}}@media print{html,body{margin:0!important;padding:0!important;background:#fff!important}body>*:not(#print-sheet){display:none!important}' +
    '.ps-page{position:relative;width:595pt;height:841pt;overflow:hidden;break-after:page;background:#fff}.ps-page:last-child{break-after:auto}' +
    '.ps-page span,.ps-page img{position:absolute;white-space:pre;color:#000;font:11pt/13pt Helvetica,Arial,sans-serif}}';
  function clearPrint() {
    ['print-sheet', 'print-css'].forEach(function (id) { var e = $(id); if (e) e.remove(); });
  }
  // Some phones report "afterprint" while the preview is still open: clean up at the next touch of the page instead
  ['pointerdown', 'keydown'].forEach(function (n) { document.addEventListener(n, clearPrint, true); });
  $('lf-print').addEventListener('click', function () {
    clearPrint();
    var css = document.createElement('style'); css.id = 'print-css'; css.textContent = PRINT_CSS; document.head.appendChild(css);
    var box = document.createElement('div'); box.id = 'print-sheet'; box.lang = 'de'; box.dir = 'ltr';
    layout().forEach(function (p) {
      var pg = document.createElement('div'); pg.className = 'ps-page';
      p.forEach(function (o) {
        var e = document.createElement(o.img ? 'img' : 'span');
        if (o.img) { e.src = sigImg.url; e.alt = ''; e.style.width = o.w + 'pt'; e.style.height = o.h + 'pt'; e.style.top = o.y + 'pt'; }
        else { e.textContent = o.t; e.style.top = (o.y - 10.5) + 'pt'; if (o.b) e.style.fontWeight = '700'; }
        e.style.left = o.x + 'pt'; pg.appendChild(e);
      });
      box.appendChild(pg);
    });
    document.body.appendChild(box);
    if (IN_APP) inAppNote('چاپ داخل اینستاگرام ممکنه کار نکنه.'); else note('');
    setTimeout(function () { window.print(); }, 60);
  });
  // A browser may put old entries back into the fields after «back» or a reload: the letter follows them
  window.addEventListener('pageshow', function () {
    Array.prototype.forEach.call(form.querySelectorAll('[data-k]'), function (i) { if (i.value) values[i.getAttribute('data-k')] = i.value; });
    render();
  });
  render();
  window.__letterPdf = makePdf; // used by the site test
})();
