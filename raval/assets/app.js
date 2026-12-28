(function () {
  'use strict';

  var STORAGE_KEY = 'raval_saved_guides_v1';
  var rootPrefix = (document.body && document.body.getAttribute('data-root')) || './';
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function normalizeFa(input) {
    if (!input) return '';
    var s = String(input);
    s = s
      .replace(/[\u064A\u0649\u0626\u06CC]/g, 'ی')
      .replace(/[\u0643\u06A9]/g, 'ک')
      .replace(/\u0629/g, 'ه')
      .replace(/[\u0622\u0623\u0625]/g, 'ا')
      .replace(/[\u064B-\u0652\u0654\u0670]/g, '')
      .replace(/\u200C/g, ' ');
    var faDigits = '۰۱۲۳۴۵۶۷۸۹';
    var arDigits = '٠١٢٣٤٥٦٧٨٩';
    for (var i = 0; i < 10; i++) {
      s = s.split(faDigits[i]).join(String(i));
      s = s.split(arDigits[i]).join(String(i));
    }
    return s.toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function toFaDigits(n) {
    var d = '۰۱۲۳۴۵۶۷۸۹';
    return String(n).replace(/\d/g, function (c) { return d[Number(c)]; });
  }

  window.ravalNormalize = normalizeFa;

  /* ==================== Search & Topic Filter ==================== */
  var searchInput = document.getElementById('search-input');
  var clearBtn = document.getElementById('search-clear');
  var guideCards = Array.prototype.slice.call(document.querySelectorAll('.guide-card'));
  var lifeTiles = Array.prototype.slice.call(document.querySelectorAll('.life-tile'));
  var resetBtn = document.getElementById('reset-filter');
  var filterLabel = document.getElementById('filter-label');
  var emptyState = document.getElementById('guides-empty');
  var guidesSection = document.getElementById('guides');
  var activeCategory = '';

  var letterCards = Array.prototype.slice.call(document.querySelectorAll('#letters .lt-card'));
  var lettersSection = document.getElementById('letters');

  function cardMatches(card, words, normCat) {
    var haystack = normalizeFa(
      [
        card.getAttribute('data-title') || '',
        card.getAttribute('data-tags') || '',
        card.getAttribute('data-category') || '',
        card.getAttribute('data-de') || ''
      ].join(' ')
    );
    var cats = (card.getAttribute('data-category') || '').split('|').map(normalizeFa);
    var hasWords = words.every(function (w) { return haystack.indexOf(w) !== -1; });
    return hasWords && (!normCat || cats.indexOf(normCat) !== -1);
  }

  function applyFilters() {
    if (!guideCards.length) return;
    var query = searchInput && !document.getElementById('search-results') ? normalizeFa(searchInput.value) : '';
    var words = query ? query.split(' ') : [];
    var normCat = normalizeFa(activeCategory);
    var filtering = Boolean(query || normCat);

    if (clearBtn && !document.getElementById('search-results')) {
      clearBtn.classList.toggle('visible', query.length > 0);
    }

    var visibleCount = 0;
    guideCards.forEach(function (card) {
      var show = cardMatches(card, words, normCat);
      card.hidden = !show;
      if (show) {
        visibleCount++;
        card.classList.add('is-visible');
      }
    });

    var letterCount = 0;
    letterCards.forEach(function (card) {
      var hit = cardMatches(card, words, normCat);
      if (hit) letterCount++;
      card.hidden = !(hit && (filtering || !card.hasAttribute('data-extra')));
    });
    if (lettersSection) lettersSection.hidden = letterCount === 0;

    if (emptyState) {
      emptyState.hidden = visibleCount + letterCount > 0;
    }

    if (filterLabel) {
      var parts = [];
      if (visibleCount) parts.push(toFaDigits(visibleCount) + ' راهنما');
      if (letterCount) parts.push(toFaDigits(letterCount) + ' نامه');
      var found = parts.join(' و ') || 'چیزی پیدا نشد';
      if (filtering) {
        filterLabel.textContent = (activeCategory ? activeCategory + ': ' : 'نتیجه: ') + found;
      } else {
        filterLabel.textContent = 'همه‌ی راهنماها: ' + toFaDigits(visibleCount) + ' مورد';
      }
    }

    if (resetBtn) {
      resetBtn.hidden = !filtering;
    }
  }

  if (searchInput) {
    searchInput.addEventListener('input', applyFilters);
  }

  if (clearBtn && searchInput) {
    clearBtn.addEventListener('click', function () {
      searchInput.value = '';
      applyFilters();
      searchInput.focus();
    });
  }

  lifeTiles.forEach(function (tile) {
    tile.addEventListener('click', function () {
      var cat = tile.getAttribute('data-cat') || '';
      activeCategory = activeCategory === cat ? '' : cat;
      lifeTiles.forEach(function (t) {
        var isActive = (t.getAttribute('data-cat') || '') === activeCategory && activeCategory !== '';
        t.classList.toggle('active', isActive);
        t.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
      applyFilters();
      var target = lettersSection && !lettersSection.hidden ? lettersSection : guidesSection;
      if (target && activeCategory) {
        target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
      }
    });
  });

  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      activeCategory = '';
      if (searchInput) searchInput.value = '';
      lifeTiles.forEach(function (t) {
        t.classList.remove('active');
        t.setAttribute('aria-pressed', 'false');
      });
      applyFilters();
    });
  }

  applyFilters();

  /* ==================== LocalStorage Bookmarks ==================== */
  function readSaved() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function writeSaved(items) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      // ignore storage errors
    }
  }

  function isSavedSlug(items, slug) {
    for (var i = 0; i < items.length; i++) {
      if (items[i] && items[i].slug === slug) return true;
    }
    return false;
  }

  function resolveGuideHref(slug) {
    return rootPrefix + (slug.indexOf('letters/') === 0 ? slug : 'guide/' + slug) + '/';
  }

  var savedPanel = document.getElementById('saved-panel');
  var savedToggleBtn = document.getElementById('saved-toggle');
  var savedCountBadge = document.getElementById('saved-count-badge');
  var savedCloseBtn = document.getElementById('saved-close-btn');
  var savedListEl = document.getElementById('saved-list');
  var savedEmptyEl = document.getElementById('saved-empty');
  var isHomePage = Boolean(document.body && document.body.getAttribute('data-page') === 'home');
  var panelManuallyToggled = false;
  var panelForcedOpen = false;

  function updateSavedUI(popSlug) {
    var items = readSaved();
    var count = items.length;

    if (savedCountBadge) {
      savedCountBadge.textContent = toFaDigits(count);
      savedCountBadge.hidden = count === 0;
    }
    if (savedToggleBtn) {
      savedToggleBtn.classList.toggle('has-items', count > 0);
      savedToggleBtn.setAttribute(
        'aria-label',
        count > 0 ? 'ذخیره‌شده‌ها: ' + toFaDigits(count) + ' راهنما' : 'ذخیره‌شده‌ها'
      );
    }

    var saveButtons = Array.prototype.slice.call(document.querySelectorAll('.save-btn'));
    saveButtons.forEach(function (btn) {
      var slug = btn.getAttribute('data-slug') || '';
      var active = isSavedSlug(items, slug);
      btn.classList.toggle('saved', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      var labelSpan = btn.querySelector('.save-label');
      if (labelSpan) {
        labelSpan.textContent = active ? 'ذخیره شد' : 'ذخیره';
      } else {
        btn.textContent = active ? 'ذخیره شد' : 'ذخیره';
      }
      var svg = btn.querySelector('svg path');
      if (svg) {
        svg.setAttribute('fill', active ? 'currentColor' : 'none');
      }
      if (popSlug && slug === popSlug && !reducedMotion) {
        btn.classList.remove('pop');
        void btn.offsetWidth;
        btn.classList.add('pop');
      }
    });

    if (savedListEl && savedEmptyEl) {
      while (savedListEl.firstChild) {
        savedListEl.removeChild(savedListEl.firstChild);
      }
      if (count === 0) {
        savedEmptyEl.hidden = false;
      } else {
        savedEmptyEl.hidden = true;
        items.forEach(function (item) {
          var li = document.createElement('li');
          li.className = 'saved-item';
          if (item.topic) li.setAttribute('data-topic', item.topic);

          var link = document.createElement('a');
          link.className = 'saved-item-link';
          link.href = resolveGuideHref(item.slug);

          var dot = document.createElement('span');
          dot.className = 'saved-item-dot';
          dot.setAttribute('aria-hidden', 'true');

          var text = document.createElement('span');
          text.className = 'saved-item-text';
          text.textContent = item.title || item.slug;

          link.appendChild(dot);
          link.appendChild(text);

          var rm = document.createElement('button');
          rm.className = 'saved-remove-btn';
          rm.type = 'button';
          rm.textContent = 'حذف';
          rm.setAttribute('aria-label', 'حذف از ذخیره‌شده‌ها');
          rm.addEventListener('click', function () {
            var next = readSaved().filter(function (x) { return x.slug !== item.slug; });
            writeSaved(next);
            updateSavedUI();
          });

          li.appendChild(link);
          li.appendChild(rm);
          savedListEl.appendChild(li);
        });
      }
    }

    if (savedPanel) {
      if (panelManuallyToggled) {
        savedPanel.hidden = !panelForcedOpen;
      } else if (isHomePage && count > 0) {
        savedPanel.hidden = false;
      } else {
        savedPanel.hidden = true;
      }
    }
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('.save-btn') : null;
    if (!btn) return;
    var slug = btn.getAttribute('data-slug') || '';
    if (!slug) return;
    var items = readSaved();
    if (isSavedSlug(items, slug)) {
      items = items.filter(function (x) { return x.slug !== slug; });
    } else {
      items.unshift({
        slug: slug,
        title: btn.getAttribute('data-title') || slug,
        cat: btn.getAttribute('data-cat') || '',
        topic: btn.getAttribute('data-topic') || 'fresh'
      });
    }
    writeSaved(items);
    updateSavedUI(slug);
  });

  if (savedToggleBtn && savedPanel) {
    savedToggleBtn.addEventListener('click', function () {
      panelManuallyToggled = true;
      panelForcedOpen = savedPanel.hidden;
      savedPanel.hidden = !panelForcedOpen;
      if (panelForcedOpen) {
        savedPanel.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
      }
    });
  }

  if (savedCloseBtn && savedPanel) {
    savedCloseBtn.addEventListener('click', function () {
      panelManuallyToggled = true;
      panelForcedOpen = false;
      savedPanel.hidden = true;
    });
  }

  updateSavedUI();

  /* ==================== Share Links (WhatsApp & Telegram) ==================== */
  var shareLinks = Array.prototype.slice.call(document.querySelectorAll('.share-btn'));
  if (shareLinks.length) {
    var titleEl = document.querySelector('.guide-title');
    var pageTitle = titleEl ? titleEl.textContent.trim() : document.title;
    var pageUrl = window.location.protocol.indexOf('http') === 0 ? window.location.href : '';
    var shareText = pageTitle + ' — روال آلمان';
    shareLinks.forEach(function (a) {
      var kind = a.getAttribute('data-share');
      if (kind === 'whatsapp') {
        var waMsg = pageUrl ? shareText + '\n' + pageUrl : shareText;
        a.href = 'https://wa.me/?text=' + encodeURIComponent(waMsg);
      } else if (kind === 'telegram') {
        var tgUrl = pageUrl || 'https://www.instagram.com/almanibefarsidicbot/';
        a.href = 'https://t.me/share/url?url=' + encodeURIComponent(tgUrl) + '&text=' + encodeURIComponent(shareText);
      }
    });
  }

  /* ==================== Letter Copy Button ==================== */
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (err) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  var copyButtons = Array.prototype.slice.call(document.querySelectorAll('.copy-btn'));
  copyButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var targetId = btn.getAttribute('data-copy-target');
      var targetEl = targetId ? document.getElementById(targetId) : null;
      if (!targetEl) return;
      var text = (targetEl.innerText || targetEl.textContent || '').replace('[Unterschrift]', ''); // the signature place stays an empty line
      var statusEl = btn.parentElement ? btn.parentElement.querySelector('.copy-status') : null;
      var origLabel = btn.getAttribute('data-orig-label') || btn.textContent;
      btn.setAttribute('data-orig-label', origLabel);

      function markCopied() {
        btn.classList.add('copied');
        btn.textContent = 'کپی شد';
        if (statusEl) statusEl.classList.remove('warn');
        if (statusEl) statusEl.textContent = 'متن توی حافظه کپی شد';
        setTimeout(function () {
          btn.classList.remove('copied');
          btn.textContent = origLabel;
          if (statusEl) statusEl.textContent = '';
        }, 2600);
      }

      function markFailed() {
        var range = document.createRange();
        range.selectNodeContents(targetEl);
        var sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        if (statusEl) statusEl.classList.add('warn');
        if (statusEl) statusEl.textContent = 'کپی خودکار نشد. متن انتخاب شده، انگشتت رو روش نگه دار و کپی رو بزن';
      }

      function tryFallback() {
        if (fallbackCopy(text)) markCopied();
        else markFailed();
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(markCopied, tryFallback);
      } else {
        tryFallback();
      }
    });
  });

  /* ==================== One-Shot Scroll Reveal ==================== */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  if (!revealEls.length) return;

  if (reducedMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
    return;
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -24px 0px', threshold: 0.05 });

  revealEls.forEach(function (el) { io.observe(el); });
})();
