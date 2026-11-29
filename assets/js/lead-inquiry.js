'use strict';

// Written inquiries are sent directly to the DevPars inquiry Worker.
// Cloudflare Turnstile loads only after a visitor starts using a form.
let turnstileScript = null;
function loadTurnstile() {
  turnstileScript ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => window.turnstile ? resolve(window.turnstile) : reject(Error('captcha'));
    script.onerror = () => { turnstileScript = null; reject(Error('captcha')); };
    document.head.append(script);
  });
  return turnstileScript;
}

for (const form of document.querySelectorAll('[data-lead-form]')) {
  const submit = form.querySelector('button[type="submit"]');
  const result = form.querySelector('.lead-result');
  const status = form.querySelector('[data-lead-status]');
  const retry = form.querySelector('.lead-retry');
  const brief = form.elements.namedItem('brief');
  const box = form.querySelector('[data-lead-captcha]');
  let captcha = null;
  let widgetId = null;
  let token = '';

  const value = name => (form.elements.namedItem(name)?.value || '').trim();

  function mailto() {
    const lines = [...form.querySelectorAll('textarea, input:not([name="company"])')]
      .filter(field => field.value.trim())
      .map(field => `${field.labels[0].firstChild.textContent.trim()}: ${field.value.trim()}`);
    return 'mailto:' + form.dataset.recipient
      + '?subject=' + encodeURIComponent(form.dataset.subject)
      + '&body=' + encodeURIComponent(lines.join('\r\n'));
  }

  function show(key, offerMail) {
    result.hidden = false;
    status.textContent = status.dataset[key] || status.dataset.error;
    retry.hidden = !offerMail;
    if (offerMail) retry.href = mailto();
    else retry.removeAttribute('href');
  }

  function prepareCaptcha() {
    captcha ??= loadTurnstile()
      .then(turnstile => {
        widgetId = turnstile.render(box, {
          sitekey: form.dataset.sitekey,
          size: 'flexible',
          language: 'auto',
          callback: response => { token = response; },
          'expired-callback': () => { token = ''; },
          'error-callback': () => { token = ''; }
        });
        return widgetId;
      })
      .catch(() => { captcha = null; return null; });
    return captcha;
  }

  async function waitForToken() {
    for (let i = 0; i < 20 && !token; i++) await new Promise(done => setTimeout(done, 250));
    return token;
  }

  form.addEventListener('focusin', prepareCaptcha);
  form.addEventListener('input', () => {
    if (brief) brief.setCustomValidity('');
    if (!form.dataset.sent) {
      result.hidden = true;
      status.textContent = '';
    }
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (form.dataset.busy || form.dataset.sent) return;
    if (brief && !brief.value.trim()) {
      brief.setCustomValidity(brief.labels[0].textContent);
      brief.reportValidity();
      return;
    }
    form.dataset.busy = '1';
    submit.disabled = true;
    show('sending', false);
    let tokenUsed = false;
    try {
      if ((await prepareCaptcha()) === null) return show('error', true);
      if (!(await waitForToken())) return show('captcha', false);
      tokenUsed = true;
      const response = await fetch(form.dataset.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: form.dataset.kind, lang: form.dataset.formLang, website: value('website'), email: value('email'),
          phone: value('phone'), brief: value('brief'), company: value('company'), captcha: token
        })
      });
      if (response.status === 202) {
        form.dataset.sent = '1';
        show('message', false);
        form.querySelectorAll('input, textarea, button').forEach(element => { element.disabled = true; });
        return;
      }
      const { error } = await response.json().catch(() => ({}));
      const key = { duplicate: 'duplicate', daily_limit: 'limit', slow_down: 'limit', captcha: 'captcha', invalid: 'invalid' }[error] || 'error';
      show(key, key === 'limit' || key === 'error');
    } catch {
      show('error', true);
    } finally {
      delete form.dataset.busy;
      if (!form.dataset.sent) {
        submit.disabled = false;
        if (tokenUsed) {
          token = '';
          if (widgetId !== null) window.turnstile?.reset(widgetId);
        }
      }
    }
  });
  submit.disabled = false;
}

const questionnaire = document.querySelector('[data-lead-questionnaire]');
questionnaire?.addEventListener('click', () => {
  const brief = document.getElementById('lead-project-brief');
  if (brief.value.trim()) return;
  brief.value = JSON.parse(questionnaire.dataset.leadQuestionnaire)
    .map((question, index) => (index + 1) + '. ' + question)
    .join('\n\n') + '\n';
  brief.dispatchEvent(new Event('input', { bubbles: true }));
});
