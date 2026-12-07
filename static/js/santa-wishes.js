(() => {
  const forms = [...document.querySelectorAll('[data-wish-form]')];
  if (!forms.length) return;
  const controls = forms.map(form => ({ form, field: form.querySelector('textarea'), button: form.querySelector('[type="submit"]'), status: form.querySelector('[data-wish-status]') }));
  const setStatus = (item, message, kind = '') => {
    item.status.textContent = message;
    item.status.dataset.state = kind;
  };

  async function prepare() {
    let loggedIn = false;
    try {
      const meResponse = await fetch('/api/me', { cache: 'no-store' });
      const me = await meResponse.json();
      loggedIn = Boolean(me.logged_in || me.user_id);
    } catch (_) {}
    controls.forEach(item => {
      if (!loggedIn) {
        item.button.disabled = true;
        setStatus(item, 'Write your wish here. Log in to your SATHRYX account to send it.');
      } else {
        item.field.disabled = false;
        item.button.disabled = false;
        setStatus(item, 'Your wish will be saved privately with your account name.');
      }
    });
  }

  controls.forEach(item => item.form.addEventListener('submit', async event => {
    event.preventDefault();
    const wish = item.field.value.trim();
    if (wish.length < 3) { setStatus(item, 'Please write a little more before sending.', 'error'); return; }
    item.button.disabled = true;
    setStatus(item, 'Sending your wish through the snow…');
    try {
      const response = await fetch('/api/christmas-wish', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ wish }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Your wish could not be saved just now. Please try again.');
      item.form.reset();
      setStatus(item, result.message, 'success');
    } catch (error) {
      setStatus(item, error.message, 'error');
    } finally {
      item.button.disabled = false;
    }
  }));
  prepare();
})();
