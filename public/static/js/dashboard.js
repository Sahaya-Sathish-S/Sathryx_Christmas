(() => {
  const notice = document.getElementById("dashboardNotice");
  const logout = document.getElementById("dashboardLogout");
  const snow = document.getElementById("dashboardSnow");

  for (let index = 0; index < 28; index += 1) {
    const flake = document.createElement("span");
    flake.className = "dashboard-snowflake";
    flake.textContent = index % 3 === 0 ? "❄" : "•";
    flake.style.left = `${Math.random() * 100}%`;
    flake.style.fontSize = `${Math.random() * 8 + 5}px`;
    flake.style.opacity = `${Math.random() * 0.42 + 0.18}`;
    flake.style.animationDuration = `${Math.random() * 12 + 12}s`;
    flake.style.animationDelay = `${Math.random() * -24}s`;
    flake.style.setProperty("--snow-drift", `${Math.random() * 90 - 45}px`);
    snow.appendChild(flake);
  }

  document.querySelectorAll("[data-coming-soon]").forEach(button => {
    button.addEventListener("click", () => {
      const section = button.dataset.comingSoon;
      notice.textContent = `${section} is getting ready for Christmas. Check back soon!`;
      notice.classList.remove("notice-pop");
      requestAnimationFrame(() => notice.classList.add("notice-pop"));
    });
  });

  logout.addEventListener("click", async () => {
    logout.disabled = true;
    logout.textContent = "Signing out…";
    try {
      await fetch("/api/logout", { method: "POST" });
    } finally {
      window.location.assign("/");
    }
  });
})();
