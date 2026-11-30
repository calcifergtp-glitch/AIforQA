(() => {
  const form = document.querySelector('#change-review');
  const output = document.querySelector('#change-output');
  const brief = document.querySelector('#change-brief');
  const status = document.querySelector('#change-status');
  form.querySelector('button[type=submit]').disabled = false;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const fields = [...new FormData(form)];
    if (!fields.some(([, value]) => value.trim())) {
      status.textContent = 'Fill in at least one review field to generate a brief.';
      form.querySelector('textarea').focus();
      return;
    }
    brief.value = [
      'GMP Change Control Review Brief',
      ...fields.map(([label, value]) => label + '\n' + (value.trim() || 'To be confirmed')),
    ].join('\n\n');
    output.hidden = false;
    status.textContent = 'Review brief generated.';
    brief.focus();
  });

  form.addEventListener('input', clearBrief);
  form.addEventListener('reset', clearBrief);

  function clearBrief() {
    brief.value = '';
    output.hidden = true;
    status.textContent = '';
  }

  document.querySelector('#download-review').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([brief.value], { type: 'text/plain;charset=utf-8' }));
    const download = document.createElement('a');
    download.href = url;
    download.download = 'gmp-change-control-review.txt';
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
})();
