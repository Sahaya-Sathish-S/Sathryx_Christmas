(() => {
  const editor = document.getElementById("cribEditor");
  const stage = document.getElementById("cribStage");
  const sceneLayer = document.getElementById("cribSceneLayer");
  const palette = document.getElementById("cribPalette");
  const notice = document.getElementById("cribNotice");
  const selectedName = document.getElementById("selectedName");
  const sizeInput = document.getElementById("itemSize");
  const sizeValue = document.getElementById("itemSizeValue");
  const saveButton = document.getElementById("saveCrib");
  const downloadButton = document.getElementById("downloadCrib");
  const shareButton = document.getElementById("shareCrib");
  const whatsappButton = document.getElementById("whatsappShare");
  const integrationStatus = document.getElementById("integrationStatus");
  const resultDialog = document.getElementById("cribResult");
  let submissionLocked = false;
  const assetRoot = "/static/images/crib";
  const backgrounds = [
    { name: "Aurora Forest", src: `${assetRoot}/backgrounds/aurora-forest.jpg` },
    { name: "Starry Beach", src: `${assetRoot}/backgrounds/starry-beach.jpg` },
    { name: "Woodland Crib", src: `${assetRoot}/backgrounds/woodland-crib.jpg` },
    { name: "Desert Night", src: `${assetRoot}/backgrounds/desert-night.jpg` },
    { name: "Snowy Village", src: `${assetRoot}/backgrounds/snowy-village.jpg` },
  ];
  const characters = [
    { name: "Holy Infant", file: "infant-jesus.png", size: 20 },
    { name: "Virgin Mary", file: "virgin-mary.png", size: 22 },
    { name: "Saint Joseph", file: "saint-joseph.png", size: 23 },
    { name: "Angel", file: "angel.png", size: 22 },
    { name: "Good Shepherd", file: "good-shepherd.png", size: 23 },
    { name: "Lambs", file: "lamb-pair.png", size: 27 },
    { name: "Magi · Gold Gift", file: "magi-gold.png", size: 22 },
    { name: "Magi · Emerald Gift", file: "magi-emerald.png", size: 22 },
    { name: "Magi · Jewel Gift", file: "magi-jewel.png", size: 22 },
    { name: "Christmas Tree", file: "christmas-tree.png", size: 26 },
    { name: "Santa", file: "santa.png", size: 23 },
    { name: "Dove with Olive Branch", file: "dove.png", size: 16 },
    { name: "Festive Camel", file: "camel.png", size: 23 },
  ].map(item => ({ ...item, src: `${assetRoot}/characters/${item.file}` }));
  const userId = editor.dataset.userId || "guest";
  const storageKey = `sathryx-christmas-crib-v1:${userId}`;
  const defaults = { background: backgrounds[0].src, lights: true, disco: false, snow: true, sound: false };
  const createDefaultState = () => ({ ...defaults, items: [] });
  let state = createDefaultState();
  let selectedId = null;
  let activeDrag = null;
  let currentTab = "backgrounds";
  let audioContext;
  let noticeTimer;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (saved && backgrounds.some(item => item.src === saved.background) && Array.isArray(saved.items)) {
      state = { ...defaults, ...saved, items: saved.items.filter(item => item && typeof item.id === "string" && characters.some(character => character.src === item.src)) };
    }
  } catch { /* Start with a fresh scene when saved data is unavailable. */ }

  function showNotice(text, error = false) {
    notice.textContent = text;
    notice.classList.toggle("notice-error", error);
    notice.classList.remove("crib-notice-pop");
    requestAnimationFrame(() => notice.classList.add("crib-notice-pop"));
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { notice.textContent = ""; }, 3000);
  }

  function saveDraft(showMessage = false) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      if (showMessage) showNotice("Your Christmas Crib design is saved on this device. ✨");
    } catch {
      if (showMessage) showNotice("This browser could not save the design. Try freeing some storage space.", true);
    }
  }

  function playBell() {
    if (!state.sound) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    audioContext ||= new AudioContextClass();
    if (audioContext.state === "suspended") audioContext.resume();
    const now = audioContext.currentTime;
    [880, 1320].forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(.0001, now);
      gain.gain.exponentialRampToValueAtTime(index ? .035 : .055, now + .015);
      gain.gain.exponentialRampToValueAtTime(.0001, now + .48);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + .5);
    });
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("A scene image could not be loaded."));
      image.src = src;
    });
  }

  async function renderCribImage() {
    const width = 1600;
    const height = 900;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    const background = await loadImage(state.background);
    const coverScale = Math.max(width / background.naturalWidth, height / background.naturalHeight);
    const backgroundWidth = background.naturalWidth * coverScale;
    const backgroundHeight = background.naturalHeight * coverScale;
    context.drawImage(background, (width - backgroundWidth) / 2, (height - backgroundHeight) / 2, backgroundWidth, backgroundHeight);
    if (state.lights) {
      const glow = context.createRadialGradient(width / 2, 70, 10, width / 2, 70, 620);
      glow.addColorStop(0, "rgba(255,220,133,.22)");
      glow.addColorStop(1, "rgba(255,220,133,0)");
      context.fillStyle = glow;
      context.fillRect(0, 0, width, height);
    }
    if (state.disco) {
      context.save();
      context.globalCompositeOperation = "screen";
      const beam = context.createLinearGradient(0, 0, width, height);
      beam.addColorStop(0, "rgba(255,58,185,.22)");
      beam.addColorStop(.48, "rgba(64,205,255,.16)");
      beam.addColorStop(1, "rgba(255,218,79,.2)");
      context.fillStyle = beam;
      context.fillRect(0, 0, width, height);
      context.restore();
    }
    const renderedItems = await Promise.all(state.items.map(async item => ({ item, image: await loadImage(item.src) })));
    for (const { item, image } of renderedItems) {
      let itemWidth = width * item.size / 100;
      let itemHeight = itemWidth * image.naturalHeight / image.naturalWidth;
      if (itemHeight > height * .88) {
        const ratio = height * .88 / itemHeight;
        itemWidth *= ratio;
        itemHeight *= ratio;
      }
      const centerX = width * item.x / 100;
      const centerY = height * item.y / 100;
      context.save();
      context.shadowColor = "rgba(11,20,51,.34)";
      context.shadowBlur = 22;
      context.shadowOffsetY = 9;
      context.drawImage(image, centerX - itemWidth / 2, centerY - itemHeight / 2, itemWidth, itemHeight);
      context.restore();
    }
    if (state.lights) {
      context.beginPath();
      context.moveTo(width * .05, height * .055);
      context.quadraticCurveTo(width * .5, height * .13, width * .95, height * .055);
      context.strokeStyle = "rgba(255,231,159,.9)";
      context.lineWidth = 3;
      context.stroke();
      for (let index = 0; index < 18; index += 1) {
        const x = width * (.05 + index * .9 / 17);
        const y = height * (.055 + Math.sin(index / 17 * Math.PI) * .075);
        context.beginPath();
        context.ellipse(x, y + 12, 8, 13, 0, 0, Math.PI * 2);
        context.fillStyle = `hsl(${(index * 20 + 35) % 360} 100% 70%)`;
        context.shadowColor = context.fillStyle;
        context.shadowBlur = 20;
        context.fill();
      }
      context.shadowBlur = 0;
    }
    if (state.snow) {
      for (let index = 0; index < 55; index += 1) {
        const x = Math.random() * width;
        const y = Math.random() * height;
        const radius = 1.5 + Math.random() * 4;
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fillStyle = `rgba(255,255,255,${.42 + Math.random() * .48})`;
        context.shadowColor = "rgba(255,255,255,.9)";
        context.shadowBlur = 8;
        context.fill();
      }
      context.shadowBlur = 0;
    }
    return canvas.toDataURL("image/jpeg", .92);
  }

  function downloadDataUrl(dataUrl) {
    const anchor = document.createElement("a");
    anchor.href = dataUrl;
    anchor.download = `sathryx-christmas-crib-${new Date().toISOString().slice(0, 10)}.jpg`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
  }

  function fillList(element, values, emptyText) {
    element.replaceChildren();
    (values?.length ? values : [emptyText]).forEach(value => {
      const li = document.createElement("li"); li.textContent = value; element.append(li);
    });
  }
  function showCribResult(submission = {}) {
    const scores = submission.scores || {};
    document.getElementById("cribResultTitle").textContent = Number.isInteger(submission.total_score) ? "Your scene is a little masterpiece" : "Your scene is safely saved";
    document.getElementById("cribResultScore").textContent = Number.isInteger(submission.total_score) ? submission.total_score : "—";
    document.getElementById("cribResultFeedback").textContent = submission.feedback || "Your design is saved. Add the scoring service configuration to receive a personalized review.";
    const categories = [["Originality", "originality"], ["Nativity knowledge", "nativity_knowledge"], ["Devotional theme", "devotional_theme"], ["Composition", "visual_composition"], ["Craft & detail", "craft_and_detail"]];
    const categoryRoot = document.getElementById("cribScoreCategories"); categoryRoot.replaceChildren();
    categories.forEach(([label, key]) => {
      const card = document.createElement("div"); card.className = "crib-score-chip";
      const name = document.createElement("span"); name.textContent = label;
      const value = document.createElement("b"); value.textContent = Number.isInteger(scores[key]) ? `${scores[key]}/20` : "—";
      card.append(name, value); categoryRoot.append(card);
    });
    fillList(document.getElementById("cribStrengths"), scores.strengths || submission.strengths, "Your scene brings the Nativity story to life.");
    fillList(document.getElementById("cribImprovements"), scores.improvements || submission.improvements, "Try adjusting spacing and scale to make the story focal point stand out.");
    document.getElementById("cribResultStatus").textContent = submission.drive_url ? "Your picture is saved and ready to download or share." : "Your score is saved to your account.";
    resultDialog.showModal();
  }
  async function loadCribStatus() {
    saveButton.disabled = true;
    saveButton.textContent = "Checking saved status…";
    integrationStatus.textContent = "Checking Supabase for a Crib already saved to this account…";
    try {
      const response = await fetch("/api/crib/status", { cache: "no-store" }); const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.message || "Could not check your saved Crib status.");
      if (data.submitted) {
        submissionLocked = true;
        saveButton.disabled = true; saveButton.textContent = "Design already submitted";
        const savedLocation = data.submission?.stored_in === "leaderboard_entries"
          ? "The account leaderboard has the saved Crib result, though its detailed submission row is missing."
          : "Your detailed Crib submission is saved.";
        integrationStatus.textContent = `${savedLocation} Supabase project: ${data.database_project || "configured for this site"}.`;
        if (data.submission) {
          lastSubmission = data.submission;
          shareButton.hidden = false; whatsappButton.hidden = false;
          whatsappButton.href = `https://wa.me/?text=${encodeURIComponent(`My Christmas Crib design ✨ ${lastSubmission.drive_url}`)}`;
          document.getElementById("reviewCribResult").hidden = false;
        }
      } else if (data.in_progress) {
        submissionLocked = true;
        saveButton.disabled = true;
        saveButton.textContent = "Crib save in progress…";
        integrationStatus.textContent = "A save is already running for this account. Wait a few minutes and refresh to check the result.";
      } else {
        submissionLocked = false;
        saveButton.disabled = false;
        saveButton.textContent = "Save design & reveal score";
        integrationStatus.textContent = `No Crib submission was found for this account in Supabase project ${data.database_project || "configured for this site"}. You can save your design.`;
      }
    } catch (error) {
      submissionLocked = true;
      saveButton.disabled = true;
      saveButton.textContent = "Could not verify saved status";
      integrationStatus.textContent = `${error.message || "Could not check Supabase."} Refresh this page to try again.`;
    }
  }

  function renderPalette(tab = currentTab) {
    currentTab = tab;
    palette.replaceChildren();
    document.querySelectorAll("[data-asset-tab]").forEach(button => {
      const active = button.dataset.assetTab === tab;
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", String(active));
    });
    document.getElementById("addAllCharacters").hidden = tab !== "characters";
    const list = tab === "backgrounds" ? backgrounds : characters;
    list.forEach(asset => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = tab === "backgrounds" ? "background-choice" : "character-choice";
      button.setAttribute("aria-label", tab === "backgrounds" ? `Use ${asset.name} background` : `Add ${asset.name} to the scene`);
      if (tab === "backgrounds") {
        button.classList.toggle("active", state.background === asset.src);
        const preview = document.createElement("span");
        preview.className = "background-preview";
        preview.style.backgroundImage = `url("${asset.src}")`;
        button.append(preview);
        const caption = document.createElement("span");
        caption.className = "background-name";
        caption.textContent = asset.name;
        button.append(caption);
        button.addEventListener("click", () => {
          state.background = asset.src;
          renderPalette("backgrounds");
          renderScene();
          saveDraft();
          playBell();
          showNotice(`${asset.name} is now your crib background.`);
        });
      } else {
        const preview = document.createElement("span");
        preview.className = "character-preview";
        const image = document.createElement("img");
        image.src = asset.src;
        image.alt = "";
        image.loading = "lazy";
        preview.append(image);
        button.append(preview);
        const caption = document.createElement("span");
        caption.className = "character-name";
        caption.textContent = asset.name;
        button.append(caption);
        button.addEventListener("click", () => addCharacter(asset));
      }
      palette.append(button);
    });
  }

  function addCharacter(character) {
    const count = state.items.length;
    const item = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      name: character.name,
      src: character.src,
      x: 12 + (count % 5) * 18,
      y: 25 + (Math.floor(count / 5) % 3) * 25,
      size: character.size,
    };
    state.items.push(item);
    selectedId = item.id;
    renderScene();
    updateControls();
    saveDraft();
    playBell();
    showNotice(`${character.name} added — drag to arrange or use the quick size buttons.`);
  }

  document.getElementById("addAllCharacters").addEventListener("click", () => {
    const existing = new Set(state.items.map(item => item.src));
    const missing = characters.filter(character => !existing.has(character.src));
    missing.forEach(character => {
      const count = state.items.length;
      state.items.push({
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        name: character.name,
        src: character.src,
        x: 10 + (count % 6) * 16,
        y: 22 + (Math.floor(count / 6) % 4) * 19,
        size: character.size,
      });
    });
    if (missing.length) {
      selectedId = state.items[state.items.length - 1].id;
      renderScene(); updateControls(); saveDraft(); playBell();
      showNotice(`${missing.length} characters added to your scene. Drag, resize, or layer them to arrange.`);
    } else {
      showNotice("All characters are already in your scene.");
    }
  });

  function renderScene() {
    stage.style.backgroundImage = `url("${state.background}")`;
    stage.classList.toggle("lights-on", state.lights);
    stage.classList.toggle("disco-on", state.disco);
    stage.classList.toggle("snow-on", state.snow);
    const name = backgrounds.find(item => item.src === state.background)?.name || "Christmas scene";
    document.getElementById("canvasModeLabel").textContent = `${name} · ${state.items.length} ${state.items.length === 1 ? "character" : "characters"}`;
    sceneLayer.replaceChildren();
    state.items.forEach((item, index) => {
      const object = document.createElement("div");
      object.className = `crib-object${item.id === selectedId ? " selected" : ""}`;
      object.dataset.itemId = item.id;
      object.tabIndex = 0;
      object.setAttribute("role", "button");
      object.setAttribute("aria-label", `${item.name}, selected. Drag to move.`);
      object.style.left = `${item.x}%`;
      object.style.top = `${item.y}%`;
      object.style.width = `${item.size}%`;
      object.style.zIndex = String(index + 1);
      const image = document.createElement("img");
      image.src = item.src;
      image.alt = item.name;
      image.draggable = false;
      image.decoding = "async";
      object.append(image);
      sceneLayer.append(object);
    });
  }

  function updateControls() {
    const item = state.items.find(entry => entry.id === selectedId);
    selectedName.textContent = item ? item.name : "Choose a character to begin";
    sizeInput.disabled = !item;
    sizeInput.value = item ? item.size : 22;
    sizeValue.textContent = item ? `${item.size}%` : "—";
    ["sendBackward", "bringForward", "removeCharacter", "duplicateCharacter"].forEach(id => {
      const button = document.getElementById(id);
      if (button) button.disabled = !item;
    });
    document.querySelectorAll("[data-nudge]").forEach(button => { button.disabled = !item; });
    document.querySelectorAll("[data-size-step]").forEach(button => { button.disabled = !item; });
    const toggles = { lights: state.lights, disco: state.disco, snow: state.snow, sound: state.sound };
    document.querySelectorAll("[data-effect]").forEach(button => {
      const enabled = toggles[button.dataset.effect];
      button.classList.toggle("is-on", enabled);
      button.setAttribute("aria-pressed", String(enabled));
    });
  }

  document.querySelectorAll("[data-asset-tab]").forEach(button => button.addEventListener("click", () => renderPalette(button.dataset.assetTab)));

  stage.addEventListener("pointerdown", event => {
    const object = event.target.closest(".crib-object");
    if (!object) {
      if (event.target === stage) {
        selectedId = null;
        renderScene();
        updateControls();
      }
      return;
    }
    const item = state.items.find(entry => entry.id === object.dataset.itemId);
    if (!item) return;
    selectedId = item.id;
    document.querySelectorAll(".crib-object").forEach(element => element.classList.toggle("selected", element === object));
    updateControls();
    playBell();
    activeDrag = { item, pointerId: event.pointerId, object };
    object.setPointerCapture(event.pointerId);
    event.preventDefault();
  });

  stage.addEventListener("pointermove", event => {
    if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
    const rect = stage.getBoundingClientRect();
    activeDrag.item.x = Math.max(3, Math.min(97, ((event.clientX - rect.left) / rect.width) * 100));
    activeDrag.item.y = Math.max(4, Math.min(96, ((event.clientY - rect.top) / rect.height) * 100));
    activeDrag.object.style.left = `${activeDrag.item.x}%`;
    activeDrag.object.style.top = `${activeDrag.item.y}%`;
  });

  function endDrag(event) {
    if (!activeDrag || (event && event.pointerId !== activeDrag.pointerId)) return;
    activeDrag = null;
    saveDraft();
  }
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);
  stage.addEventListener("keydown", event => {
    if ((event.key === "Enter" || event.key === " ") && event.target.closest(".crib-object")) {
      selectedId = event.target.closest(".crib-object").dataset.itemId;
      document.querySelectorAll(".crib-object").forEach(element => element.classList.toggle("selected", element.dataset.itemId === selectedId));
      updateControls();
      event.preventDefault();
    }
  });

  sizeInput.addEventListener("input", () => {
    const item = state.items.find(entry => entry.id === selectedId);
    if (!item) return;
    item.size = Number(sizeInput.value);
    sizeValue.textContent = `${item.size}%`;
    const object = sceneLayer.querySelector(`[data-item-id="${item.id}"]`);
    if (object) object.style.width = `${item.size}%`;
    saveDraft();
  });

  document.querySelectorAll("[data-size-step]").forEach(button => button.addEventListener("click", () => {
    const item = state.items.find(entry => entry.id === selectedId);
    if (!item) return;
    item.size = Math.max(4, Math.min(48, item.size + Number(button.dataset.sizeStep)));
    sizeInput.value = item.size;
    sizeValue.textContent = `${item.size}%`;
    const object = sceneLayer.querySelector(`[data-item-id="${item.id}"]`);
    if (object) object.style.width = `${item.size}%`;
    saveDraft();
  }));

  document.querySelectorAll("[data-nudge]").forEach(button => button.addEventListener("click", () => {
    const item = state.items.find(entry => entry.id === selectedId);
    if (!item) return;
    const step = 2.5;
    if (button.dataset.nudge === "left") item.x -= step;
    if (button.dataset.nudge === "right") item.x += step;
    if (button.dataset.nudge === "up") item.y -= step;
    if (button.dataset.nudge === "down") item.y += step;
    item.x = Math.max(3, Math.min(97, item.x));
    item.y = Math.max(4, Math.min(96, item.y));
    const object = sceneLayer.querySelector(`[data-item-id="${item.id}"]`);
    if (object) { object.style.left = `${item.x}%`; object.style.top = `${item.y}%`; }
    saveDraft();
  }));

  document.getElementById("bringForward").addEventListener("click", () => moveLayer(1));
  document.getElementById("sendBackward").addEventListener("click", () => moveLayer(-1));
  function moveLayer(direction) {
    const index = state.items.findIndex(item => item.id === selectedId);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= state.items.length) return;
    [state.items[index], state.items[next]] = [state.items[next], state.items[index]];
    renderScene(); saveDraft();
  }

  document.getElementById("removeCharacter").addEventListener("click", () => {
    state.items = state.items.filter(item => item.id !== selectedId);
    selectedId = null;
    renderScene(); updateControls(); saveDraft();
    showNotice("Character removed from your scene.");
  });

  document.getElementById("duplicateCharacter").addEventListener("click", () => {
    const item = state.items.find(entry => entry.id === selectedId);
    if (!item) return;
    const copy = { ...item, id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, x: Math.min(94, item.x + 7), y: Math.min(94, item.y + 7) };
    state.items.push(copy); selectedId = copy.id;
    renderScene(); updateControls(); saveDraft(); playBell();
    showNotice(`${item.name} duplicated. Drag it to a new place.`);
  });

  document.querySelectorAll("[data-effect]").forEach(button => button.addEventListener("click", () => {
    const setting = button.dataset.effect;
    state[setting] = !state[setting];
    renderScene(); updateControls(); saveDraft();
    if (setting === "sound" && state.sound) playBell();
  }));

  let lastSubmission = null;
  downloadButton.addEventListener("click", async () => {
    downloadButton.disabled = true;
    try {
      const imageData = await renderCribImage();
      downloadDataUrl(imageData);
      showNotice("Your Christmas Crib image has been downloaded. ✨");
    } catch (error) {
      showNotice(error.message || "The image could not be prepared for download.", true);
    } finally {
      downloadButton.disabled = false;
    }
  });

  document.getElementById("saveCrib").addEventListener("click", async () => {
    saveButton.disabled = true;
    downloadButton.disabled = true;
    saveButton.textContent = "Saving + scoring…";
    integrationStatus.textContent = "Preparing your scene image…";
    try {
      saveDraft();
      const imageData = await renderCribImage();
      const response = await fetch("/api/crib/save", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify({ image_data: imageData }),
      });
      const responseText = await response.text();
      let data;
      try {
        data = JSON.parse(responseText);
      } catch (_) {
        throw new Error(`The server returned an unexpected page (HTTP ${response.status}). Check the Vercel Function logs for /api/crib/save, then try again.`);
      }
      if (!response.ok || !data.ok) {
        if (data.in_progress) {
          submissionLocked = true;
          saveButton.disabled = true;
          saveButton.textContent = "Crib save in progress…";
          integrationStatus.textContent = data.message || "A Crib save is already in progress. Refresh in a few minutes to check.";
        }
        if (data.submitted) {
          submissionLocked = true;
          saveButton.disabled = true; saveButton.textContent = "Design already submitted";
          if (data.submission) {
            lastSubmission = data.submission;
            document.getElementById("reviewCribResult").hidden = false;
            shareButton.hidden = false; whatsappButton.hidden = false;
            if (lastSubmission.drive_url) whatsappButton.href = `https://wa.me/?text=${encodeURIComponent(`My Christmas Crib design ✨ ${lastSubmission.drive_url}`)}`;
          }
        }
        throw new Error(data.message || "The design could not be saved.");
      }
      lastSubmission = data.submission;
      submissionLocked = true;
      shareButton.hidden = false;
      whatsappButton.hidden = false;
      whatsappButton.href = `https://wa.me/?text=${encodeURIComponent(`My Christmas Crib design ✨ ${lastSubmission.drive_url}`)}`;
      saveButton.textContent = "Design submitted";
      saveButton.disabled = true;
      document.getElementById("reviewCribResult").hidden = false;
      integrationStatus.textContent = "Your result is ready. View your feedback or see the combined leaderboard.";
      showCribResult(data.submission);
      showNotice(data.message);
    } catch (error) {
      integrationStatus.textContent = error.message || "The design could not be saved. Your local draft is still here.";
      showNotice(error.message || "The design could not be saved. Your local draft is still here.", true);
    } finally {
      downloadButton.disabled = false;
      if (!lastSubmission && !submissionLocked) {
        saveButton.disabled = false;
        saveButton.textContent = "Save design & reveal score";
      }
    }
  });

  document.getElementById("reviewCribResult").addEventListener("click", () => showCribResult(lastSubmission || {}));
  document.getElementById("closeCribResult").addEventListener("click", () => resultDialog.close());
  resultDialog.addEventListener("click", event => { if (event.target === resultDialog) resultDialog.close(); });

  shareButton.addEventListener("click", async () => {
    if (!lastSubmission?.drive_url) return;
    const shareData = { title: "My SATHRYX Christmas Crib", text: "Visit my Christmas Crib ✨", url: lastSubmission.drive_url };
    if (navigator.share) {
      try { await navigator.share(shareData); return; }
      catch (error) { if (error.name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(lastSubmission.drive_url);
      integrationStatus.textContent = "Share link copied. Paste it into Instagram, WhatsApp, or another app.";
    } catch {
      window.prompt("Copy your Christmas Crib link:", lastSubmission.drive_url);
    }
  });

  loadCribStatus();
  document.getElementById("clearCrib").addEventListener("click", () => {
    state = createDefaultState();
    selectedId = null;
    renderPalette("backgrounds"); renderScene(); updateControls(); saveDraft();
    showNotice("Your scene is reset. Choose a background to start again.");
  });

  document.addEventListener("keydown", event => {
    if ((event.key === "Delete" || event.key === "Backspace") && selectedId && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
      document.getElementById("removeCharacter").click();
    }
  });

  for (let index = 0; index < 24; index += 1) {
    const flake = document.createElement("span");
    flake.className = "crib-flake";
    flake.textContent = index % 4 === 0 ? "❄" : "•";
    flake.style.left = `${Math.random() * 100}%`;
    flake.style.animationDelay = `${Math.random() * -18}s`;
    flake.style.animationDuration = `${12 + Math.random() * 12}s`;
    document.getElementById("cribSnow").append(flake);
  }
  const bulbs = document.getElementById("cribStringLights");
  for (let index = 0; index < 18; index += 1) {
    const bulb = document.createElement("i");
    bulb.style.setProperty("--bulb-index", index);
    bulbs.append(bulb);
  }

  renderPalette();
  renderScene();
  updateControls();
})();
