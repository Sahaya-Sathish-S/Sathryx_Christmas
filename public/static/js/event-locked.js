(() => {
  const countdown = document.getElementById('eventOpenCountdown');
  if (!countdown) return;
  const target = new Date(countdown.dataset.openAt);
  const label = document.querySelector('[data-open-date]');
  if (label) label.textContent = new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' }).format(target);
  function update() {
    const seconds = Math.max(0, Math.floor((target.getTime() - Date.now()) / 1000));
    const parts = [['Days', Math.floor(seconds / 86400)], ['Hours', Math.floor(seconds / 3600) % 24], ['Minutes', Math.floor(seconds / 60) % 60], ['Seconds', seconds % 60]];
    countdown.replaceChildren(...parts.map(([name, value]) => {
      const node = document.createElement('span'); node.className = 'countdown-unit';
      const number = document.createElement('b'); number.textContent = String(value).padStart(2, '0');
      const caption = document.createElement('small'); caption.textContent = name;
      node.append(number, caption); return node;
    }));
    if (seconds === 0) countdown.setAttribute('aria-label', 'This event is opening now. Refresh this page to join.');
  }
  update(); window.setInterval(update, 1000);
})();
