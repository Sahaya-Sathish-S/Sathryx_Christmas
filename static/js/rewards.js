(() => {
  const progress = document.getElementById('rewardsProgress');
  const button = document.getElementById('openNextGift');
  const cards = [...document.querySelectorAll('[data-gift-card]')];
  let nextIndex = 0;
  const labels = ['Open your certificate + download', 'Reveal your SATHRYX symbol + download', 'Get your free AI tool kit + download', 'Open your Christmas photo + download', 'Unwrap your bonus greeting pack + download'];
  if (document.body.dataset.rewardsOpen !== 'true') {
    const opensAt = new Date(document.body.dataset.rewardsOpenAt);
    const tick = () => {
      const remaining = Math.max(0, opensAt.getTime() - Date.now());
      if (!remaining) { window.location.reload(); return; }
      const days = Math.floor(remaining / 86400000);
      const hours = Math.floor((remaining % 86400000) / 3600000);
      const minutes = Math.floor((remaining % 3600000) / 60000);
      const seconds = Math.floor((remaining % 60000) / 1000);
      progress.textContent = `${days} days · ${hours} hours · ${minutes} minutes · ${seconds} seconds`;
    };
    tick(); window.setInterval(tick, 1000);
    return;
  }
  async function load() {
    try {
      const response = await fetch('/api/rewards/status'); const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.message || 'Could not check your reward progress.');
      const result = data.result || {};
      if (!data.eligible) {
        const crib = result.crib_score == null ? 'Crib still to complete' : `Crib ${result.crib_score}/100 complete`;
        const quiz = result.quiz_score == null ? 'Quiz still to complete' : `Quiz ${result.quiz_score}/30 complete`;
        progress.replaceChildren();
        const title = document.createElement('strong'); title.textContent = 'Almost there!';
        const scores = document.createElement('span'); scores.textContent = `${crib} · ${quiz}`;
        const cribLink = document.createElement('a'); cribLink.href = '/crib'; cribLink.textContent = 'Continue your Crib';
        const quizLink = document.createElement('a'); quizLink.href = '/quiz'; quizLink.textContent = 'Continue the Quiz';
        progress.append(title, scores, cribLink, quizLink);
        button.textContent = 'Complete both adventures to open gifts';
        return;
      }
      progress.replaceChildren();
      const title = document.createElement('strong'); title.textContent = `Adventure complete · ${result.total_score}/100`;
      const welcome = document.createElement('span'); welcome.textContent = `Four free gifts are ready for you, ${document.body.dataset.displayName || 'Christmas creator'} ✨`;
      progress.append(title, welcome);
      button.disabled = false; button.textContent = labels[0];
      document.body.classList.add('rewards-ready');
    } catch (error) { progress.textContent = error.message || 'Could not check your reward progress.'; button.textContent = 'Rewards unavailable'; }
  }
  button.addEventListener('click', () => {
    if (button.disabled || nextIndex >= cards.length) return;
    const card = cards[nextIndex];
    card.classList.add('is-opened');
    const link = card.querySelector('a');
    link.hidden = false;
    const download = document.createElement('a');
    download.href = link.href; download.download = ''; download.hidden = true;
    document.body.append(download); download.click(); download.remove();
    nextIndex += 1;
    if (nextIndex >= cards.length) {
      button.disabled = true; button.innerHTML = 'All your gifts are open <span>🎉</span>';
      progress.querySelector('span').textContent = 'All four downloads are ready. Have a joyful Christmas!';
    } else button.textContent = labels[nextIndex];
  });
  load();
})();
