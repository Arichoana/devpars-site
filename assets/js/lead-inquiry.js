'use strict';

for (const form of document.querySelectorAll('[data-lead-form]')) {
  const submit = form.querySelector('button[type="submit"]');
  const result = form.querySelector('.lead-result');
  const status = form.querySelector('[data-lead-status]');
  const retry = form.querySelector('.lead-retry');
  const brief = form.elements.namedItem('brief');

  form.addEventListener('input', () => {
    if (brief) brief.setCustomValidity('');
    result.hidden = true;
    status.textContent = '';
    retry.removeAttribute('href');
  });
  form.addEventListener('submit', event => {
    event.preventDefault();

    if (brief && !brief.value.trim()) {
      brief.setCustomValidity(brief.labels[0].textContent);
      brief.reportValidity();
      return;
    }

    const lines = [...form.querySelectorAll('textarea, input')]
      .filter(field => field.value.trim())
      .map(field => `${field.labels[0].firstChild.textContent.trim()}: ${field.value.trim()}`);
    retry.href = 'mailto:' + form.dataset.recipient
      + '?subject=' + encodeURIComponent(form.dataset.subject)
      + '&body=' + encodeURIComponent(lines.join('\r\n'));
    result.hidden = false;
    status.textContent = status.dataset.message;
    retry.click();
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
