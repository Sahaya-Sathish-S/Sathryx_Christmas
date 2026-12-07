(() => {
  const target = document.querySelector('[data-sathryx-typing]');
  if (!target) return;
  const phrases = ['digital ideas to life', 'creative skills into impact', 'learning into opportunity'];
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let phraseIndex = 0;
  let letter = phrases[0].length;
  let deleting = true;
  function type() {
    const phrase = phrases[phraseIndex];
    letter += deleting ? -1 : 1;
    target.textContent = phrase.slice(0, letter);
    if (deleting && letter <= 0) { deleting = false; phraseIndex = (phraseIndex + 1) % phrases.length; }
    else if (!deleting && letter >= phrases[phraseIndex].length) deleting = true;
    window.setTimeout(type, deleting ? 65 : 90);
  }
  window.setTimeout(type, 2200);
})();
