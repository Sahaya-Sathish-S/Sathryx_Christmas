(() => {
  if (window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let lastDrop = 0;
  window.addEventListener("pointermove", event => {
    const now = performance.now();
    if (now - lastDrop < 42) return;
    lastDrop = now;
    const flake = document.createElement("span");
    flake.className = "winter-cursor-flake";
    flake.textContent = Math.random() > .76 ? "❄" : "✦";
    flake.style.left = `${event.clientX + (Math.random() * 18 - 9)}px`;
    flake.style.top = `${event.clientY + (Math.random() * 14 - 7)}px`;
    flake.style.setProperty("--flake-drift", `${Math.random() * 34 - 17}px`);
    document.body.appendChild(flake);
    window.setTimeout(() => flake.remove(), 720);
  }, { passive: true });
})();
