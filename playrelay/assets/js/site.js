(function () {
  'use strict';

  // 1) Interactive Screenshot Gallery Tabs
  var tabButtons = Array.prototype.slice.call(document.querySelectorAll('[data-gallery-tab]'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('[data-gallery-panel]'));

  tabButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.getAttribute('data-gallery-tab');
      tabButtons.forEach(function (b) {
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      });
      panels.forEach(function (p) {
        if (p.getAttribute('data-gallery-panel') === target) {
          p.classList.add('active');
        } else {
          p.classList.remove('active');
        }
      });
    });
  });

  // 2) Screenshot Lightbox Modal
  var lightbox = document.getElementById('screenshot-lightbox');
  var lightboxImg = document.getElementById('lightbox-img');
  var lightboxClose = document.getElementById('lightbox-close');

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
    if (lightboxImg) lightboxImg.src = '';
  }

  document.querySelectorAll('[data-zoomable]').forEach(function (img) {
    img.addEventListener('click', function () {
      if (!lightbox || !lightboxImg) return;
      lightboxImg.src = img.currentSrc || img.src;
      lightboxImg.alt = img.alt || '';
      lightbox.classList.add('open');
      lightbox.setAttribute('aria-hidden', 'false');
    });
  });

  if (lightboxClose) {
    lightboxClose.addEventListener('click', closeLightbox);
  }
  if (lightbox) {
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeLightbox();
  });

  // 3) Waitlist & Early Access Form (UI validation + Cloudflare Worker hook)
  var form = document.getElementById('waitlist-form');
  if (!form) return;

  var statusEl = document.getElementById('waitlist-status');
  var submitBtn = form.querySelector('button[type="submit"]');
  var lang = document.documentElement.lang === 'fa' ? 'fa' : 'en';

  var MESSAGES = {
    en: {
      invalidEmail: 'Please enter a valid email address.',
      consentRequired: 'Please confirm the privacy consent checkbox before joining.',
      submitting: 'Submitting...',
      success: 'You are on the PlayRelay early-access list. We will only contact you about PlayRelay.',
      duplicate: 'This email is already on the PlayRelay waitlist.',
      rateLimited: 'Too many requests right now. Please try again in a minute.',
      serverError: 'Could not save your request right now. Please try again shortly.',
      previewReady:
        'Preview mode (local UI only — Worker endpoint not connected yet). Your input validated cleanly and is ready to wire to Cloudflare Worker + D1.',
    },
    fa: {
      invalidEmail: 'لطفاً یک نشانی ایمیل معتبر وارد کنید.',
      consentRequired: 'لطفاً پیش از ثبت، تیک رضایت و حریم خصوصی را بزنید.',
      submitting: 'در حال ثبت...',
      success: 'ایمیل شما در لیست انتظار دسترسی زودهنگام PlayRelay ثبت شد. فقط درباره PlayRelay با شما تماس می‌گیریم.',
      duplicate: 'این ایمیل قبلاً در لیست انتظار ثبت شده است.',
      rateLimited: 'تعداد درخواست‌ها زیاد بوده است؛ لطفاً یک دقیقه دیگر دوباره تلاش کنید.',
      serverError: 'در حال حاضر ثبت درخواست انجام نشد. لطفاً کمی بعد دوباره امتحان کنید.',
      previewReady:
        'حالت پیش‌نمایش محلی (فرم هنوز به Cloudflare Worker وصل نشده است). ورودی‌های شما با موفقیت اعتبارسنجی شدند و برای اتصال بک‌اند آماده هستند.',
    },
  };

  function showStatus(kind, text) {
    if (!statusEl) return;
    statusEl.className = 'form-status show ' + kind;
    statusEl.textContent = text;
  }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    var msg = MESSAGES[lang];

    var emailInput = form.querySelector('[name="email"]');
    var roleInput = form.querySelector('[name="role"]');
    var appCountInput = form.querySelector('[name="app_count"]');
    var prefLangInput = form.querySelector('[name="preferred_lang"]');
    var consentInput = form.querySelector('[name="consent"]');
    var honeypotInput = form.querySelector('[name="website"]');

    var email = emailInput ? emailInput.value.trim() : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showStatus('error', msg.invalidEmail);
      if (emailInput) emailInput.focus();
      return;
    }

    if (!consentInput || !consentInput.checked) {
      showStatus('error', msg.consentRequired);
      if (consentInput) consentInput.focus();
      return;
    }

    // Silent honeypot sink for bots
    if (honeypotInput && honeypotInput.value.trim() !== '') {
      showStatus('success', msg.success);
      form.reset();
      return;
    }

    var local = ['localhost', '127.0.0.1'].includes(location.hostname);
    var endpoint = local ? '/api/playrelay/waitlist' : (location.origin === 'https://devpars.de' ? form.getAttribute('data-endpoint') : '');
    var payload = {
      email: email,
      role: roleInput ? roleInput.value : 'developer',
      app_count: appCountInput ? appCountInput.value : '1',
      preferred_lang: prefLangInput ? prefLangInput.value : lang,
      page_lang: lang,
      consent: true,
      website: '',
      source: 'devpars.de/playrelay/',
    };

    if (!endpoint) {
      showStatus('preview', msg.previewReady);
      return;
    }

    var originalText = submitBtn ? submitBtn.textContent : '';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = msg.submitting;
    }

    try {
      var res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'omit',
        signal: AbortSignal.timeout(12000),
      });

      if (res.status === 202 && (await res.json()).accepted === true) {
        showStatus('success', msg.success);
        form.reset();
      } else if (res.status === 409) {
        showStatus('success', msg.duplicate);
      } else if (res.status === 429) {
        showStatus('error', msg.rateLimited);
      } else {
        showStatus('error', msg.serverError);
      }
    } catch (_err) {
      showStatus('error', msg.serverError);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    }
  });
})();
