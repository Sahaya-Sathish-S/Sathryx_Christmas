(() => {
  const countdowns = [...document.querySelectorAll('[data-countdown]')];
  const greetings = [...document.querySelectorAll('[data-timeline-greeting]')];
  const milestones = [...document.querySelectorAll('[data-event]')];
  const kst = '+05:30';

  function christmasTarget() {
    const now = Date.now();
    let year = new Date().getFullYear();
    let target = new Date(`${year}-12-25T00:00:00${kst}`);
    if (target.getTime() <= now) target = new Date(`${year + 1}-12-25T00:00:00${kst}`);
    return target;
  }

  function renderCountdown(element, target) {
    const remaining = Math.max(0, target.getTime() - Date.now());
    const totalSeconds = Math.floor(remaining / 1000);
    const values = [
      ['Days', Math.floor(totalSeconds / 86400)],
      ['Hours', Math.floor(totalSeconds / 3600) % 24],
      ['Minutes', Math.floor(totalSeconds / 60) % 60],
      ['Seconds', totalSeconds % 60],
    ];
    element.classList.add('countdown-units');
    element.replaceChildren(...values.map(([label, value]) => {
      const unit = document.createElement('span');
      unit.className = 'countdown-unit';
      const number = document.createElement('b');
      number.textContent = String(value).padStart(2, '0');
      const caption = document.createElement('small');
      caption.textContent = label;
      unit.append(number, caption);
      return unit;
    }));
    element.setAttribute('aria-label', values.map(([label, value]) => `${value} ${label.toLowerCase()}`).join(', ') + ' until Christmas');
  }

  function updateCountdowns() {
    const target = christmasTarget();
    countdowns.forEach(element => renderCountdown(element, target));
  }

  async function updateTimeline() {
    if (!milestones.length) return;
    try {
      const response = await fetch('/api/events/status', { cache: 'no-store' });
      const state = await response.json();
      const now = Date.now();
      const upcomingMilestones = [];
      milestones.forEach(item => {
        const event = item.dataset.event;
        const timestamp = ({ crib: state.crib_opens_at, quiz: state.quiz_opens_at, close: state.closes_at, verification: state.verification_at, results: state.results_at })[event];
        const eventTime = timestamp ? new Date(timestamp).getTime() : Infinity;
        const opened = event === 'crib' ? state.crib_open : event === 'quiz' ? state.quiz_open : now >= eventTime;
        const upcoming = now < eventTime;
        item.classList.toggle('is-complete', Boolean(opened));
        item.classList.remove('is-next');
        if (upcoming) upcomingMilestones.push(item);
        item.classList.toggle('is-live', event === 'close' && state.challenge_open);
        item.classList.toggle('is-closed', Boolean(state.closed));
      });
      if (upcomingMilestones[0]) upcomingMilestones[0].classList.add('is-next');
      const nextMilestone = milestones.find(item => item.classList.contains('is-next'));
      let message = 'Christmas is on its way — make time for a little wonder.';
      if (now < new Date(state.crib_opens_at).getTime()) message = 'The Christmas Crib opens December 8, 2026. Your festive adventure is almost here!';
      else if (now < new Date(state.quiz_opens_at).getTime()) message = 'The Crib is open now. The Wonder Quiz unlocks December 13, 2026.';
      else if (now < new Date(state.closes_at).getTime()) message = 'Both experiences are open. Finish your challenge by December 23, 2026!';
      else if (now < new Date(state.results_at).getTime()) message = 'The challenge is closed. Scores are being verified for the December 25 results.';
      else message = 'Results are published. Thank you for celebrating Christmas with SATHRYX!';
      else message = 'The Christmas challenge has wrapped up. Thank you for celebrating with SATHRYX!';
      greetings.forEach(element => { element.textContent = message; });
    } catch (_) {
      greetings.forEach(element => { element.textContent = 'See the challenge dates: Crib opens Dec 8, Quiz opens Dec 13, and the final day is Dec 23.'; });
    }
  }

  updateCountdowns();
  updateTimeline();
  window.setInterval(updateCountdowns, 1000);
  if (milestones.length) window.setInterval(updateTimeline, 60000);
})();
