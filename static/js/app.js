(() => {
  const intro = document.getElementById("intro");
  const video = document.getElementById("introVideo");
  const source = document.getElementById("introSource");
  const home = document.getElementById("homePage");
  const modal = document.getElementById("authModal");
  const loginOpen = document.getElementById("loginOpen");
  const logoutButton = document.getElementById("logoutButton");
  const greeting = document.getElementById("userGreeting");
  const avatar = document.getElementById("userAvatar");
  const welcome = document.getElementById("userWelcome");
  const form = document.getElementById("authForm");
  const nameLabel = document.getElementById("nameLabel");
  const nameInput = document.getElementById("nameInput");
  const emailInput = document.getElementById("emailInput");
  const passwordInput = document.getElementById("passwordInput");
  const submit = document.getElementById("authSubmit");
  const message = document.getElementById("authMessage");
  const tabs = [...document.querySelectorAll(".auth-tab")];
  let mode = "login";
  let homeShown = false;
  let introFallback;

  // Use the landscape video on desktop and the portrait cut on phones.
  function chooseVideo() {
    const mobile = window.matchMedia("(max-width: 700px)").matches;
    const next = mobile ? "/static/videos/intro-mobile.mp4" : "/static/videos/intro-desktop.mp4";
    const current = new URL(source.src, window.location.origin).pathname;
    if (current !== next) {
      source.src = next;
      video.load();
    }
  }
  chooseVideo();
  window.addEventListener("resize", () => {
    if (!homeShown) chooseVideo();
  });

  function showHome() {
    if (homeShown) return;
    homeShown = true;
    clearTimeout(introFallback);
    intro.hidden = true;
    home.hidden = false;
    document.body.style.overflow = "";
    refreshUser().then(user => {
      if (!user.logged_in) openModal();
    });
  }
  video.addEventListener("ended", showHome);
  video.addEventListener("error", () => {
    // A graceful fallback only if the intro asset cannot load.
    showHome();
  });
  video.addEventListener("canplay", () => {
    video.play().catch(() => showHome());
  }, { once: true });
  introFallback = setTimeout(showHome, 22000);

  async function refreshUser() {
    try {
      const response = await fetch("/api/me");
      const user = await response.json();
      if (user.logged_in) {
        const displayName = user.name || user.email || "Guest";
        avatar.textContent = displayName.trim().charAt(0).toLocaleUpperCase();
        welcome.textContent = `Welcome, ${displayName}`;
        greeting.hidden = false;
        loginOpen.hidden = true;
        logoutButton.hidden = false;
      } else {
        greeting.hidden = true;
        loginOpen.hidden = false;
        logoutButton.hidden = true;
      }
      return user;
    } catch {
      return { logged_in: false };
    }
  }

  function openModal() {
    modal.classList.add("is-open");
    modal.style.display = "grid";
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    setTimeout(() => emailInput.focus(), 100);
  }
  function closeModal() {
    modal.classList.remove("is-open");
    modal.style.display = "none";
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    message.textContent = "";
  }
  modal.style.display = "none";
  loginOpen.addEventListener("click", openModal);
  document.getElementById("homeGiftLogin")?.addEventListener("click", () => {
    refreshUser().then(user => { if (user.logged_in) window.location.assign("/dashboard"); else openModal(); });
  });
  modal.querySelectorAll("[data-close-modal]").forEach(el => el.addEventListener("click", closeModal));

  function setMode(nextMode) {
    mode = nextMode;
    tabs.forEach(tab => tab.classList.toggle("active", tab.dataset.mode === mode));
    nameLabel.hidden = mode !== "register";
    nameInput.required = mode === "register";
    passwordInput.autocomplete = mode === "register" ? "new-password" : "current-password";
    submit.textContent = mode === "register" ? "Create my account" : "Login to continue";
    message.textContent = "";
    message.classList.remove("success");
  }
  tabs.forEach(tab => tab.addEventListener("click", () => setMode(tab.dataset.mode)));

  form.addEventListener("submit", async event => {
    event.preventDefault();
    submit.disabled = true;
    submit.textContent = "Please wait…";
    message.textContent = "";
    message.classList.remove("success");
    const payload = { email: emailInput.value.trim(), password: passwordInput.value };
    if (mode === "register") payload.name = nameInput.value.trim();
    try {
      const response = await fetch(mode === "register" ? "/api/register" : "/api/login", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Something went wrong.");
      if (result.requires_confirmation) {
        message.textContent = result.message;
        message.classList.add("success");
        return;
      }
      const signedInUser = await refreshUser();
      if (!signedInUser.logged_in) throw new Error("Your account was accepted, but the site could not start your session. Please log in again.");
      message.textContent = `Welcome, ${signedInUser.name}!`;
      message.classList.add("success");
      form.reset();
      setTimeout(() => window.location.assign("/dashboard"), 700);
    } catch (error) {
      message.textContent = error.message;
    } finally {
      submit.disabled = false;
      submit.textContent = mode === "register" ? "Create my account" : "Login to continue";
    }
  });

  logoutButton.addEventListener("click", async () => {
    await fetch("/api/logout", { method: "POST" });
    window.location.assign("/");
  });
})();
