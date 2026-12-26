(() => {
  "use strict";

  // Virtual logical resolution (9:16 portrait)
  const VW = 360;
  const VH = 640;

  // Road & Lane geometry
  const ROAD_LEFT = 54;
  const ROAD_RIGHT = 306;
  const ROAD_WIDTH = ROAD_RIGHT - ROAD_LEFT; // 252
  const LANE_WIDTH = ROAD_WIDTH / 3; // 84
  const LANE_CENTERS = [
    ROAD_LEFT + LANE_WIDTH * 0.5, // 96
    ROAD_LEFT + LANE_WIDTH * 1.5, // 180
    ROAD_LEFT + LANE_WIDTH * 2.5  // 264
  ];

  // Scooter skins
  const SKINS = [
    {
      id: "red",
      name: "Classic Red",
      desc: "Iconic city courier",
      price: 0,
      body: "#ef4444",
      bodyDark: "#b91c1c",
      accent: "#fca5a5"
    },
    {
      id: "mint",
      name: "Street Mint",
      desc: "Cool electric breeze",
      price: 30,
      body: "#10b981",
      bodyDark: "#047857",
      accent: "#a7f3d0"
    },
    {
      id: "gold",
      name: "Golden Express",
      desc: "VIP turbo shine",
      price: 75,
      body: "#f59e0b",
      bodyDark: "#b45309",
      accent: "#fde68a"
    }
  ];

  const STORAGE_KEY = "traffic_delivery_dodge_save_v1";

  // DOM Elements
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const hudScore = document.getElementById("hud-score");
  const hudCoins = document.getElementById("hud-coins");
  const hudTimer = document.getElementById("hud-timer");
  const hudTimerPill = document.getElementById("hud-timer-pill");
  const btnMute = document.getElementById("btn-mute");
  const muteIcon = document.getElementById("mute-icon");
  const btnHaptic = document.getElementById("btn-haptic");
  const hapticIcon = document.getElementById("haptic-icon");
  const btnPause = document.getElementById("btn-pause");

  const hudPowerups = document.getElementById("hud-powerups");
  const magnetBarWrap = document.getElementById("magnet-bar-wrap");
  const magnetBarFill = document.getElementById("magnet-bar-fill");
  const magnetTimeEl = document.getElementById("magnet-time");
  const shieldPill = document.getElementById("shield-pill");

  const screenStart = document.getElementById("screen-start");
  const screenPause = document.getElementById("screen-pause");
  const screenGameOver = document.getElementById("screen-gameover");
  const screenGarage = document.getElementById("screen-garage");
  const screenMissions = document.getElementById("screen-missions");

  const hudComboBadge = document.getElementById("hud-combo-badge");
  const missionsBadge = document.getElementById("missions-badge");
  const missionListEl = document.getElementById("mission-list");
  const missionToast = document.getElementById("mission-toast");
  const missionToastText = document.getElementById("mission-toast-text");

  const startHighScore = document.getElementById("start-high-score");
  const startTotalCoins = document.getElementById("start-total-coins");
  const startTotalDeliveries = document.getElementById("start-total-deliveries");

  const goHeading = document.getElementById("gameover-heading");
  const goReason = document.getElementById("gameover-reason");
  const goScore = document.getElementById("go-score");
  const goBest = document.getElementById("go-best");
  const goCoins = document.getElementById("go-coins");
  const goPizzas = document.getElementById("go-pizzas");
  const newBestBanner = document.getElementById("new-best-banner");

  const garageCoins = document.getElementById("garage-coins");
  const skinListEl = document.getElementById("skin-list");

  // Persistent Save State
  let saveData = loadSaveData();

  function loadSaveData() {
    const fallback = {
      highScore: 0,
      totalCoins: 0,
      totalDeliveries: 0,
      unlockedSkins: ["red"],
      equippedSkin: "red"
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        highScore: Number(parsed.highScore) || 0,
        totalCoins: Number(parsed.totalCoins) || 0,
        totalDeliveries: Number(parsed.totalDeliveries) || 0,
        unlockedSkins: Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length
          ? parsed.unlockedSkins
          : ["red"],
        equippedSkin: parsed.equippedSkin || "red"
      };
    } catch (_) {
      return fallback;
    }
  }

  function persistSaveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
    } catch (_) {}
  }

  function getEquippedSkin() {
    return SKINS.find((s) => s.id === saveData.equippedSkin) || SKINS[0];
  }

  // Game State
  const STATE = {
    START: "start",
    PLAYING: "playing",
    PAUSED: "paused",
    CRASHING: "crashing",
    GAMEOVER: "gameover",
    GARAGE: "garage",
    MISSIONS: "missions"
  };

  let gameState = STATE.START;
  let previousOverlayState = STATE.START;

  // Daily Mini-Missions (localStorage persisted, resets daily)
  const MISSIONS_STORAGE_KEY = "tdd_missions_v1";
  const MISSION_POOL = [
    { id: "pizzas_10", title: "Deliver 10 Pizzas", type: "pizzas", target: 10, reward: 25 },
    { id: "close_3_run", title: "3 Close Calls in 1 Run", type: "close_calls_run", target: 3, reward: 30 },
    { id: "coins_150", title: "Collect 150 Coins", type: "coins", target: 150, reward: 35 },
    { id: "pizzas_5", title: "Deliver 5 Pizzas", type: "pizzas", target: 5, reward: 15 },
    { id: "close_5_run", title: "5 Close Calls in 1 Run", type: "close_calls_run", target: 5, reward: 45 },
    { id: "coins_80", title: "Collect 80 Coins", type: "coins", target: 80, reward: 20 }
  ];

  function getTodayDateString() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function loadMissionsData() {
    const today = getTodayDateString();
    try {
      const raw = localStorage.getItem(MISSIONS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.date === today && Array.isArray(parsed.missions) && parsed.missions.length === 3) {
          return parsed;
        }
      }
    } catch (_) {}

    // Rotate 3 daily missions deterministically by date
    const daySeed = today.split("-").reduce((acc, n) => acc + Number(n), 0);
    const chosen = [];
    for (let i = 0; i < 3; i++) {
      const tmpl = MISSION_POOL[(daySeed + i) % MISSION_POOL.length];
      chosen.push({ ...tmpl, progress: 0, completed: false });
    }
    const fresh = { date: today, missions: chosen };
    saveMissionsData(fresh);
    return fresh;
  }

  function saveMissionsData(data = missionsData) {
    try {
      localStorage.setItem(MISSIONS_STORAGE_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  let missionsData = loadMissionsData();
  let missionToastTimer = null;

  function showMissionToast(text) {
    if (!missionToast) return;
    missionToastText.textContent = text;
    missionToast.classList.remove("hidden");
    if (missionToastTimer) clearTimeout(missionToastTimer);
    missionToastTimer = setTimeout(() => {
      missionToast.classList.add("hidden");
    }, 2600);
  }

  function updateMissionProgress(type, amount, isRunMax = false) {
    let changed = false;
    missionsData.missions.forEach((m) => {
      if (m.completed || m.type !== type) return;
      m.progress = isRunMax ? Math.max(m.progress, amount) : m.progress + amount;
      changed = true;
      if (m.progress >= m.target) {
        m.progress = m.target;
        m.completed = true;
        saveData.totalCoins += m.reward;
        persistSaveData();
        syncStartStats();
        SoundFX.playPowerup();
        showMissionToast(`${m.title} • +${m.reward}₹!`);
      }
    });
    if (changed) {
      saveMissionsData();
      syncMissionsBadge();
    }
  }

  function syncMissionsBadge() {
    if (!missionsBadge) return;
    const done = missionsData.missions.filter((m) => m.completed).length;
    missionsBadge.textContent = `${done}/3`;
  }

  function renderMissions() {
    if (!missionListEl) return;
    missionListEl.innerHTML = "";
    missionsData.missions.forEach((m) => {
      const item = document.createElement("div");
      item.className = "mission-item" + (m.completed ? " done" : "");

      const top = document.createElement("div");
      top.className = "mission-top";
      const title = document.createElement("span");
      title.className = "mission-title";
      title.textContent = m.completed ? `✓ ${m.title}` : m.title;
      const reward = document.createElement("span");
      reward.className = "mission-reward";
      reward.textContent = m.completed ? "CLAIMED" : `+${m.reward}₹`;
      top.appendChild(title);
      top.appendChild(reward);

      const barRow = document.createElement("div");
      barRow.className = "mission-bar-row";
      const track = document.createElement("div");
      track.className = "mission-bar-track";
      const fill = document.createElement("div");
      fill.className = "mission-bar-fill";
      const pct = Math.min(100, (m.progress / m.target) * 100);
      fill.style.width = `${pct}%`;
      track.appendChild(fill);

      const prog = document.createElement("span");
      prog.className = "mission-progress-text";
      prog.textContent = `${Math.min(m.progress, m.target)}/${m.target}`;

      barRow.appendChild(track);
      barRow.appendChild(prog);
      item.appendChild(top);
      item.appendChild(barRow);
      missionListEl.appendChild(item);
    });
  }

  // Run Variables
  const BASE_SPEED = 180;
  const MAX_SPEED = 410;
  const MAGNET_DURATION = 6.0;

  let hapticsEnabled = true;
  try {
    hapticsEnabled = localStorage.getItem("tdd_haptics") !== "false";
  } catch (_) {}

  function triggerHaptic(pattern) {
    if (!hapticsEnabled) return;
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(pattern);
      } catch (_) {}
    }
  }

  let score = 0;
  let distanceScore = 0;
  let runCoins = 0;
  let runPizzas = 0;
  let runCloseCalls = 0;
  let timeLeft = 30.0;
  let baseSpeed = BASE_SPEED;
  let currentSpeed = BASE_SPEED;
  let elapsed = 0;
  let magnetTimer = 0;
  let hasShield = false;
  let invulnTimer = 0;

  // Combo Multiplier (x1 -> x2 -> x3 -> x4 max, 6s window)
  const COMBO_WINDOW = 6.0;
  let comboCount = 0;
  let comboTimer = 0;
  let lastHonkTime = 0;

  // Dynamic Day -> Sunset -> Night & Weather state
  let sunsetWeight = 0;
  let nightWeight = 0;
  let weatherType = "clear"; // "clear" | "rain" | "fog"
  let weatherIntensity = 0;
  let rainDrops = [];
  for (let i = 0; i < 36; i++) {
    rainDrops.push({
      x: Math.random() * VW,
      y: Math.random() * VH,
      len: 12 + Math.random() * 14,
      spd: 420 + Math.random() * 140
    });
  }

  // Effects
  let hitstopTimer = 0;
  let shakeTimer = 0;
  let shakeIntensity = 0;
  let flashAlpha = 0;
  let gameOverReasonText = "Watch out for traffic!";

  // Player
  const player = {
    lane: 1,
    x: LANE_CENTERS[1],
    y: VH - 115,
    width: 36,
    height: 66,
    tilt: 0,
    exhaustTimer: 0
  };

  // World & Entities
  let roadScroll = 0;
  let parallaxScroll = 0;
  let obstacles = [];
  let pickups = [];
  let particles = [];
  let floatingTexts = [];
  let streetProps = [];
  let spawnDistanceAcc = 0;
  let lastBlockedMask = 0; // 3-bit mask of lanes blocked in previous row

  // DPR Canvas Sizing
  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(canvas.width / VW, 0, 0, canvas.height / VH, 0, 0);
  }

  window.addEventListener("resize", resizeCanvas);

  // Street Scenery Initialization
  const SHOP_PALETTES = [
    { wall: "#fde68a", awningA: "#ef4444", awningB: "#ffffff", sign: "CHAI" },
    { wall: "#fed7aa", awningA: "#0ea5e9", awningB: "#ffffff", sign: "SWEETS" },
    { wall: "#bbf7d0", awningA: "#f97316", awningB: "#fef08a", sign: "MART" },
    { wall: "#e9d5ff", awningA: "#ec4899", awningB: "#ffffff", sign: "CAFE" }
  ];

  function initStreetProps() {
    streetProps = [];
    const step = 115;
    for (let y = -100; y < VH + 140; y += step) {
      streetProps.push(createSideProp(0, y));
      streetProps.push(createSideProp(1, y + 40));
    }
  }

  function createSideProp(side, y) {
    const isTree = Math.random() < 0.36;
    const palette = SHOP_PALETTES[Math.floor(Math.random() * SHOP_PALETTES.length)];
    return {
      side, // 0 = left, 1 = right
      y,
      type: isTree ? "tree" : "shop",
      palette,
      height: isTree ? 70 : 88
    };
  }

  function resetRun() {
    score = 0;
    distanceScore = 0;
    runCoins = 0;
    runPizzas = 0;
    runCloseCalls = 0;
    timeLeft = 30.0;
    baseSpeed = BASE_SPEED;
    currentSpeed = BASE_SPEED;
    hitstopTimer = 0;
    shakeTimer = 0;
    shakeIntensity = 0;
    flashAlpha = 0;
    magnetTimer = 0;
    hasShield = false;
    invulnTimer = 0;
    comboCount = 0;
    comboTimer = 0;
    sunsetWeight = 0;
    nightWeight = 0;
    weatherType = "clear";
    weatherIntensity = 0;

    player.lane = 1;
    player.x = LANE_CENTERS[1];
    player.tilt = 0;
    player.exhaustTimer = 0;

    obstacles = [];
    pickups = [];
    particles = [];
    floatingTexts = [];
    spawnDistanceAcc = 120;
    lastBlockedMask = 0;

    updateHUD();
  }

  // UI Helpers
  function showOverlay(target) {
    [screenStart, screenPause, screenGameOver, screenGarage, screenMissions].forEach((el) => {
      if (el) el.classList.remove("active");
    });
    if (target) {
      target.classList.add("active");
    }
  }

  function syncMuteUI() {
    const muted = SoundFX.isMuted();
    muteIcon.textContent = muted ? "🔇" : "🔊";
  }

  function syncHapticUI() {
    if (!btnHaptic) return;
    hapticIcon.textContent = hapticsEnabled ? "📳" : "📴";
    btnHaptic.classList.toggle("off", !hapticsEnabled);
  }

  function syncStartStats() {
    startHighScore.textContent = saveData.highScore.toLocaleString();
    startTotalCoins.textContent = saveData.totalCoins.toLocaleString();
    startTotalDeliveries.textContent = saveData.totalDeliveries.toLocaleString();
  }

  function getComboMultiplier() {
    return Math.min(4, 1 + comboCount);
  }

  function advanceCombo() {
    comboCount = Math.min(3, comboCount + 1);
    comboTimer = COMBO_WINDOW;
  }

  function resetCombo() {
    comboCount = 0;
    comboTimer = 0;
  }

  function updateHUD() {
    hudScore.textContent = Math.floor(score).toLocaleString();
    hudCoins.textContent = runCoins.toLocaleString();
    hudTimer.textContent = Math.max(0, timeLeft).toFixed(1);

    if (hudComboBadge) {
      const mult = getComboMultiplier();
      if (mult > 1 && gameState === STATE.PLAYING) {
        hudComboBadge.textContent = `x${mult}!`;
        hudComboBadge.classList.remove("hidden");
      } else {
        hudComboBadge.classList.add("hidden");
      }
    }

    if (timeLeft <= 7.0 && gameState === STATE.PLAYING) {
      hudTimerPill.classList.add("timer-danger");
    } else {
      hudTimerPill.classList.remove("timer-danger");
    }

    if (gameState === STATE.PLAYING && (magnetTimer > 0 || hasShield)) {
      hudPowerups.classList.remove("hidden");
      if (magnetTimer > 0) {
        magnetBarWrap.classList.remove("hidden");
        const pct = Math.max(0, Math.min(100, (magnetTimer / MAGNET_DURATION) * 100));
        magnetBarFill.style.width = `${pct}%`;
        magnetTimeEl.textContent = `${magnetTimer.toFixed(1)}s`;
      } else {
        magnetBarWrap.classList.add("hidden");
      }
      shieldPill.classList.toggle("hidden", !hasShield);
    } else {
      hudPowerups.classList.add("hidden");
    }
  }

  function renderGarage() {
    garageCoins.textContent = saveData.totalCoins.toLocaleString();
    skinListEl.innerHTML = "";

    SKINS.forEach((skin) => {
      const unlocked = saveData.unlockedSkins.includes(skin.id);
      const equipped = saveData.equippedSkin === skin.id;

      const card = document.createElement("div");
      card.className = "skin-card" + (equipped ? " equipped" : "");

      const info = document.createElement("div");
      info.className = "skin-info";

      const swatch = document.createElement("div");
      swatch.className = "skin-swatch";
      swatch.style.background = `linear-gradient(135deg, ${skin.body}, ${skin.bodyDark})`;

      const textWrap = document.createElement("div");
      const nameEl = document.createElement("div");
      nameEl.className = "skin-name";
      nameEl.textContent = skin.name;
      const descEl = document.createElement("div");
      descEl.className = "skin-desc";
      descEl.textContent = skin.desc;
      textWrap.appendChild(nameEl);
      textWrap.appendChild(descEl);

      info.appendChild(swatch);
      info.appendChild(textWrap);

      const actionBtn = document.createElement("button");
      actionBtn.type = "button";
      actionBtn.className = "skin-action-btn";

      if (equipped) {
        actionBtn.classList.add("equipped-btn");
        actionBtn.textContent = "EQUIPPED";
      } else if (unlocked) {
        actionBtn.classList.add("equip");
        actionBtn.textContent = "EQUIP";
        actionBtn.addEventListener("click", () => {
          SoundFX.playClick();
          saveData.equippedSkin = skin.id;
          persistSaveData();
          renderGarage();
        });
      } else {
        actionBtn.classList.add("buy");
        actionBtn.textContent = `₹${skin.price}`;
        actionBtn.disabled = saveData.totalCoins < skin.price;
        actionBtn.addEventListener("click", () => {
          if (saveData.totalCoins < skin.price) return;
          SoundFX.playPizza();
          saveData.totalCoins -= skin.price;
          saveData.unlockedSkins.push(skin.id);
          saveData.equippedSkin = skin.id;
          persistSaveData();
          syncStartStats();
          renderGarage();
        });
      }

      card.appendChild(info);
      card.appendChild(actionBtn);
      skinListEl.appendChild(card);
    });
  }

  // Transitions
  function startGame() {
    SoundFX.unlock();
    SoundFX.playClick();
    resetRun();
    gameState = STATE.PLAYING;
    showOverlay(null);
    hud.classList.remove("hidden");
  }

  function pauseGame() {
    if (gameState !== STATE.PLAYING) return;
    SoundFX.playClick();
    gameState = STATE.PAUSED;
    showOverlay(screenPause);
  }

  function resumeGame() {
    if (gameState !== STATE.PAUSED) return;
    SoundFX.playClick();
    gameState = STATE.PLAYING;
    showOverlay(null);
  }

  function goToMainMenu() {
    SoundFX.playClick();
    resetRun();
    gameState = STATE.START;
    hud.classList.add("hidden");
    syncStartStats();
    showOverlay(screenStart);
  }

  function openGarage(fromState) {
    SoundFX.playClick();
    previousOverlayState = fromState;
    gameState = STATE.GARAGE;
    renderGarage();
    showOverlay(screenGarage);
  }

  function closeGarage() {
    SoundFX.playClick();
    if (previousOverlayState === STATE.GAMEOVER) {
      gameState = STATE.GAMEOVER;
      showOverlay(screenGameOver);
    } else {
      gameState = STATE.START;
      showOverlay(screenStart);
    }
  }

  function triggerCrash() {
    SoundFX.playCrash();
    triggerHaptic([45, 30, 55]);
    gameState = STATE.CRASHING;
    gameOverReasonText = "Crashed in traffic!";
    hitstopTimer = 0.14;
    shakeTimer = 0.36;
    shakeIntensity = 9;
    flashAlpha = 0.75;

    // Burst sparks & smoke
    for (let i = 0; i < 18; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 180;
      particles.push({
        x: player.x,
        y: player.y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        radius: 3 + Math.random() * 5,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color: i % 2 === 0 ? "#fbbf24" : "#ef4444"
      });
    }
  }

  function finishGameOver(heading = "SHIFT OVER!", reason = "Watch out for traffic!") {
    gameState = STATE.GAMEOVER;
    hud.classList.add("hidden");
    hudPowerups.classList.add("hidden");
    hudTimerPill.classList.remove("timer-danger");

    const finalScore = Math.floor(score);
    const isNewBest = finalScore > saveData.highScore;
    if (isNewBest) {
      saveData.highScore = finalScore;
    }
    saveData.totalCoins += runCoins;
    saveData.totalDeliveries += runPizzas;
    persistSaveData();
    syncStartStats();

    goHeading.textContent = heading;
    goReason.textContent = reason;
    goScore.textContent = finalScore.toLocaleString();
    goBest.textContent = saveData.highScore.toLocaleString();
    goCoins.textContent = `+${runCoins}`;
    goPizzas.textContent = runPizzas.toLocaleString();

    if (isNewBest && finalScore > 0) {
      newBestBanner.classList.remove("hidden");
    } else {
      newBestBanner.classList.add("hidden");
    }

    showOverlay(screenGameOver);
  }

  // Controls
  let lastLaneSwitchTime = 0;
  const LANE_SWITCH_COOLDOWN_MS = 150;

  function switchLane(dir) {
    if (gameState !== STATE.PLAYING) return false;
    const now = performance.now();
    if (now - lastLaneSwitchTime < LANE_SWITCH_COOLDOWN_MS) return false;

    const nextLane = dir < 0
      ? Math.max(0, player.lane - 1)
      : Math.min(2, player.lane + 1);

    lastLaneSwitchTime = now;
    if (nextLane !== player.lane) {
      const prevLane = player.lane;
      player.lane = nextLane;
      SoundFX.playSwoosh();
      checkNearMissOnLaneShift(prevLane);
      return true;
    }
    return false;
  }

  function checkNearMissOnLaneShift(fromLane) {
    const playerFrontY = player.y - player.height * 0.37;
    const playerBackY = player.y + player.height * 0.37;
    let awarded = false;

    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.lane !== fromLane || o.nearMissAwarded) continue;

      const obsBottomY = o.y + o.height * 0.39;
      const obsTopY = o.y - o.height * 0.39;

      // Obstacle is within ~120px ahead of player's front hitbox (or overlapping)
      if (obsBottomY >= playerFrontY - 120 && obsTopY <= playerBackY) {
        o.nearMissAwarded = true;
        if (!awarded) {
          awarded = true;
          advanceCombo();
          const pts = 15 * getComboMultiplier();
          score += pts;
          runCloseCalls += 1;
          updateMissionProgress("close_calls_run", runCloseCalls, true);
          triggerHaptic(20);
          addFloatingText(player.x, player.y - 34, `+${pts} CLOSE!`, "#38bdf8", 15);
          spawnBurst(player.x, player.y - 10, "#38bdf8", 6);
          if ((o.type === "auto" || o.type === "bus") && performance.now() - lastHonkTime > 700) {
            lastHonkTime = performance.now();
            SoundFX.playHonk();
          }
        }
      }
    }
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      e.preventDefault();
      if (e.repeat) return;
      switchLane(-1);
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      e.preventDefault();
      if (e.repeat) return;
      switchLane(1);
    } else if (e.key === "Escape" || e.key === "p" || e.key === "P") {
      if (e.repeat) return;
      if (gameState === STATE.PLAYING) pauseGame();
      else if (gameState === STATE.PAUSED) resumeGame();
    } else if (e.key === "Enter" || e.key === " ") {
      if (e.repeat) return;
      if (gameState === STATE.START || gameState === STATE.GAMEOVER) {
        e.preventDefault();
        startGame();
      }
    }
  });

  // Unified Pointer Controls with strict single-step gesture lock
  let activePointerId = null;
  let pointerStartX = null;
  let pointerStartY = null;
  let gestureHandled = false;

  canvas.addEventListener("pointerdown", (e) => {
    if (gameState !== STATE.PLAYING || activePointerId !== null) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    SoundFX.unlock();
    activePointerId = e.pointerId;
    pointerStartX = e.clientX;
    pointerStartY = e.clientY;
    gestureHandled = false;
  });

  canvas.addEventListener("pointermove", (e) => {
    if (gameState !== STATE.PLAYING || e.pointerId !== activePointerId || gestureHandled) return;
    const dx = e.clientX - pointerStartX;
    const dy = e.clientY - pointerStartY;
    if (Math.abs(dx) > 26 && Math.abs(dx) > Math.abs(dy)) {
      gestureHandled = true;
      switchLane(dx > 0 ? 1 : -1);
    }
  });

  canvas.addEventListener("pointerup", (e) => {
    if (e.pointerId !== activePointerId) return;
    if (gameState === STATE.PLAYING && !gestureHandled) {
      gestureHandled = true;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const isLeft = x < rect.width / 2;
      switchLane(isLeft ? -1 : 1);
    }
    activePointerId = null;
    pointerStartX = null;
    pointerStartY = null;
    gestureHandled = false;
  });

  canvas.addEventListener("pointercancel", (e) => {
    if (e.pointerId !== activePointerId) return;
    activePointerId = null;
    pointerStartX = null;
    pointerStartY = null;
    gestureHandled = false;
  });

  // Button Bindings
  document.getElementById("btn-play").addEventListener("click", startGame);
  document.getElementById("btn-play-again").addEventListener("click", startGame);
  document.getElementById("btn-resume").addEventListener("click", resumeGame);
  document.getElementById("btn-restart-pause").addEventListener("click", startGame);
  document.getElementById("btn-quit-pause").addEventListener("click", goToMainMenu);
  document.getElementById("btn-menu-go").addEventListener("click", goToMainMenu);
  document.getElementById("btn-garage").addEventListener("click", () => openGarage(STATE.START));
  document.getElementById("btn-garage-go").addEventListener("click", () => openGarage(STATE.GAMEOVER));
  document.getElementById("btn-garage-back").addEventListener("click", closeGarage);
  document.getElementById("btn-missions").addEventListener("click", () => {
    SoundFX.playClick();
    gameState = STATE.MISSIONS;
    renderMissions();
    showOverlay(screenMissions);
  });
  document.getElementById("btn-missions-back").addEventListener("click", () => {
    SoundFX.playClick();
    gameState = STATE.START;
    showOverlay(screenStart);
  });
  document.getElementById("btn-share").addEventListener("click", () => {
    SoundFX.playClick();
    const finalScore = Math.floor(score);
    const shareText = `I scored ${finalScore.toLocaleString()} and delivered ${runPizzas} pizzas in Traffic Delivery Dodge! Can you beat my run? https://traffic-delivery-dodge.vercel.app/`;
    if (navigator.share) {
      navigator.share({
        title: "Traffic Delivery Dodge",
        text: shareText,
        url: "https://traffic-delivery-dodge.vercel.app/"
      }).catch(() => {});
    } else {
      const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
      window.open(waUrl, "_blank", "noopener");
    }
  });
  btnPause.addEventListener("click", () => {
    if (gameState === STATE.PLAYING) pauseGame();
    else if (gameState === STATE.PAUSED) resumeGame();
  });
  btnMute.addEventListener("click", () => {
    SoundFX.unlock();
    SoundFX.toggleMute();
    syncMuteUI();
  });
  if (btnHaptic) {
    btnHaptic.addEventListener("click", () => {
      hapticsEnabled = !hapticsEnabled;
      try {
        localStorage.setItem("tdd_haptics", String(hapticsEnabled));
      } catch (_) {}
      syncHapticUI();
      if (hapticsEnabled) triggerHaptic(15);
    });
  }

  // Spawning System (Fair: never blocks all 3 lanes, maintains passable vertical gap)
  function spawnRow() {
    // Choose 1 or 2 obstacles, never 3
    const twoObstaclesChance = Math.min(0.52, 0.18 + (currentSpeed - BASE_SPEED) / 600);
    const count = Math.random() < twoObstaclesChance ? 2 : 1;

    const lanes = [0, 1, 2];
    shuffleArray(lanes);
    const chosenLanes = lanes.slice(0, count);

    // Ensure at least one open lane is adjacent or reachable from previous open lane
    const candidateMask = chosenLanes.reduce((m, l) => m | (1 << l), 0);
    if ((lastBlockedMask & candidateMask) === 0b111) {
      // Avoid impossible criss-cross wall; drop one obstacle
      chosenLanes.pop();
    }
    lastBlockedMask = chosenLanes.reduce((m, l) => m | (1 << l), 0);

    let maxObstacleHeight = 60;
    const occupiedLanes = new Set(chosenLanes);

    chosenLanes.forEach((lane) => {
      const obs = createObstacle(lane);
      obstacles.push(obs);
      if (obs.height > maxObstacleHeight) maxObstacleHeight = obs.height;
    });

    // Spawn a pickup in one of the free lanes
    const freeLanes = [0, 1, 2].filter((l) => !occupiedLanes.has(l));
    if (freeLanes.length > 0 && Math.random() < 0.78) {
      const pLane = freeLanes[Math.floor(Math.random() * freeLanes.length)];
      pickups.push(createPickup(pLane));
    }

    // Fair vertical gap scaled by speed + tallest obstacle in this row
    const speedFactor = (currentSpeed - BASE_SPEED) * 0.34;
    spawnDistanceAcc = maxObstacleHeight + 170 + speedFactor + Math.random() * 65;
  }

  function createObstacle(lane) {
    const r = Math.random();
    let type = "cone";
    let width = 32;
    let height = 34;
    let speedMult = 0; // relative to road (0 = stationary, >0 = moving forward slower than player)

    if (r < 0.28) {
      type = "auto";
      width = 50;
      height = 72;
      speedMult = 0.16 + Math.random() * 0.22; // Moving traffic with varying speeds
    } else if (r < 0.48) {
      type = "bus";
      width = 58;
      height = 114; // Taller hitbox
      speedMult = 0.22 + Math.random() * 0.16;
    } else if (r < 0.76) {
      type = "cone";
      width = 30;
      height = 34;
      speedMult = 0;
    } else {
      type = "pothole";
      width = 44;
      height = 28;
      speedMult = 0;
    }

    return {
      lane,
      x: LANE_CENTERS[lane],
      y: -height - 20,
      width,
      height,
      type,
      speedMult,
      colorVariant: Math.floor(Math.random() * 3)
    };
  }

  function createPickup(lane) {
    const r = Math.random();
    let type = "coin";
    if (timeLeft < 18 && r < 0.17) {
      type = "stopwatch";
    } else if (r < 0.10) {
      type = "stopwatch";
    } else if (r < 0.16 && magnetTimer <= 0) {
      type = "magnet";
    } else if (r < 0.21 && !hasShield) {
      type = "shield";
    } else if (r < 0.41) {
      type = "pizza";
    }

    return {
      lane,
      x: LANE_CENTERS[lane],
      y: -40 - Math.random() * 30,
      radius: 17,
      type,
      phase: Math.random() * Math.PI * 2
    };
  }

  function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }

  // Update Loop
  function update(dt) {
    elapsed += dt;

    if (gameState === STATE.CRASHING) {
      if (hitstopTimer > 0) {
        hitstopTimer -= dt;
        return;
      }
      if (shakeTimer > 0) {
        shakeTimer -= dt;
      }
      flashAlpha = Math.max(0, flashAlpha - dt * 2.4);
      updateParticles(dt);

      if (shakeTimer <= 0 && flashAlpha <= 0.02) {
        finishGameOver("SHIFT OVER!", gameOverReasonText);
      }
      return;
    }

    if (gameState !== STATE.PLAYING) {
      // Gentle idle road animation on Start/Garage
      if (gameState === STATE.START || gameState === STATE.GARAGE) {
        const idleSpeed = 110;
        roadScroll = (roadScroll + idleSpeed * dt) % 64;
        parallaxScroll = (parallaxScroll + idleSpeed * 0.45 * dt) % 200;
        updateStreetProps(idleSpeed, dt);
        emitExhaust(dt);
        updateParticles(dt);
      }
      return;
    }

    // Timer
    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      updateHUD();
      finishGameOver("TIME'S UP!", "Your delivery shift ended!");
      return;
    }

    // Gradual speed scaling
    currentSpeed = Math.min(MAX_SPEED, baseSpeed + distanceScore * 0.065);
    distanceScore += (currentSpeed * dt) / 14;
    score += (currentSpeed * dt) / 14;

    roadScroll = (roadScroll + currentSpeed * dt) % 64;
    parallaxScroll = (parallaxScroll + currentSpeed * 0.45 * dt) % 200;

    // Player lane interpolation & lean/tilt (frame-rate independent for 60/90/120/144Hz)
    const targetX = LANE_CENTERS[player.lane];
    const diffX = targetX - player.x;
    const lerpFactor = 1 - Math.exp(-15 * dt);
    player.x += diffX * lerpFactor;
    player.tilt = Math.max(-0.24, Math.min(0.24, diffX * 0.0045));

    emitExhaust(dt);
    updateStreetProps(currentSpeed, dt);

    // Spawning
    spawnDistanceAcc -= currentSpeed * dt;
    if (spawnDistanceAcc <= 0) {
      spawnRow();
    }

    // Power-up, combo & invulnerability timers
    if (magnetTimer > 0) magnetTimer = Math.max(0, magnetTimer - dt);
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) resetCombo();
    }

    // Dynamic Day -> Sunset -> Night cycle (smoothly based on score)
    const cyclePos = (score % 1300) / 1300; // 0..1
    let targetSunset = 0;
    let targetNight = 0;
    if (cyclePos >= 0.25 && cyclePos < 0.52) {
      targetSunset = Math.sin(((cyclePos - 0.25) / 0.27) * Math.PI);
    } else if (cyclePos >= 0.52 && cyclePos < 0.88) {
      targetNight = Math.sin(((cyclePos - 0.52) / 0.36) * Math.PI);
    }
    const todLerp = 1 - Math.exp(-1.8 * dt);
    sunsetWeight += (targetSunset - sunsetWeight) * todLerp;
    nightWeight += (targetNight - nightWeight) * todLerp;

    // Weather Variation (after 250 score, alternating clear / rain / fog segments)
    let targetWeather = "clear";
    if (score > 250) {
      const seg = Math.floor((score - 250) / 380) % 3;
      targetWeather = seg === 1 ? "rain" : seg === 2 ? "fog" : "clear";
    }
    weatherType = targetWeather;
    const targetWInt = weatherType === "clear" ? 0 : 1;
    weatherIntensity += (targetWInt - weatherIntensity) * (1 - Math.exp(-1.5 * dt));

    if (weatherIntensity > 0.05 && weatherType === "rain") {
      rainDrops.forEach((rd) => {
        rd.x -= rd.spd * 0.22 * dt;
        rd.y += rd.spd * dt;
        if (rd.y > VH + 20 || rd.x < -20) {
          rd.x = Math.random() * (VW + 60);
          rd.y = -20;
        }
      });
    }

    // Obstacles, Near-Miss Bonus & Forgiving Collision
    const pHitW = player.width * 0.72;
    const pHitH = player.height * 0.74;

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      const oSpeed = currentSpeed * (1 - o.speedMult);
      o.y += oSpeed * dt;

      if (o.y - o.height / 2 > VH + 60) {
        obstacles.splice(i, 1);
        continue;
      }

      const oHitW = o.width * 0.78;
      const oHitH = o.height * 0.78;
      const yOverlap = Math.abs(player.y - o.y) < (pHitH + oHitH) * 0.5;
      const xOverlap = Math.abs(player.x - o.x) < (pHitW + oHitW) * 0.5;

      if (xOverlap && yOverlap) {
        if (invulnTimer > 0) {
          continue;
        }
        resetCombo();
        if (hasShield) {
          hasShield = false;
          invulnTimer = 1.5;
          o.nearMissAwarded = true;
          SoundFX.playShieldBreak();
          triggerHaptic([35, 25, 45]);
          shakeTimer = 0.2;
          shakeIntensity = 5;
          addFloatingText(player.x, player.y - 36, "SHIELD SAVED!", "#38bdf8", 16);
          spawnBurst(player.x, player.y, "#38bdf8", 16);
          continue;
        }
        triggerCrash();
        return;
      }
    }

    // Pickups & Coin Magnet Pull
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      p.y += currentSpeed * dt;

      if (magnetTimer > 0 && p.type === "coin") {
        const mdx = player.x - p.x;
        const mdy = player.y - p.y;
        const dist = Math.hypot(mdx, mdy);
        if (dist > 1 && dist < 195) {
          const pull = 360 * dt;
          p.x += (mdx / dist) * pull;
          p.y += (mdy / dist) * pull;
        }
      }

      if (p.y - p.radius > VH + 40) {
        pickups.splice(i, 1);
        continue;
      }

      const dx = player.x - p.x;
      const dy = player.y - p.y;
      if (dx * dx + dy * dy < 34 * 34) {
        collectPickup(p);
        pickups.splice(i, 1);
      }
    }

    updateParticles(dt);
    updateFloatingTexts(dt);
    updateHUD();
  }

  function collectPickup(p) {
    const mult = getComboMultiplier();
    if (p.type === "coin") {
      SoundFX.playCoin();
      triggerHaptic(10);
      const pts = 10 * mult;
      score += pts;
      runCoins += 1;
      if (comboTimer > 0) comboTimer = COMBO_WINDOW; // Refresh active combo
      updateMissionProgress("coins", 1, false);
      addFloatingText(p.x, p.y - 10, `+${pts}`, "#fde047");
      spawnBurst(p.x, p.y, "#fde047", 7);
    } else if (p.type === "pizza") {
      SoundFX.playPizza();
      triggerHaptic(15);
      advanceCombo();
      const pts = 25 * getComboMultiplier();
      score += pts;
      runPizzas += 1;
      updateMissionProgress("pizzas", 1, false);
      addFloatingText(p.x, p.y - 12, `+${pts} PIZZA!`, "#fb923c");
      spawnBurst(p.x, p.y, "#fb923c", 10);
    } else if (p.type === "stopwatch") {
      SoundFX.playBoost();
      triggerHaptic(18);
      timeLeft += 10;
      addFloatingText(p.x, p.y - 14, "+10s", "#4ade80", 18);
      spawnBurst(p.x, p.y, "#4ade80", 12);
    } else if (p.type === "magnet") {
      SoundFX.playPowerup();
      triggerHaptic(20);
      magnetTimer = MAGNET_DURATION;
      addFloatingText(p.x, p.y - 14, "MAGNET 6s!", "#fb7185", 16);
      spawnBurst(p.x, p.y, "#fb7185", 14);
    } else if (p.type === "shield") {
      SoundFX.playPowerup();
      triggerHaptic(20);
      hasShield = true;
      addFloatingText(p.x, p.y - 14, "SHIELD ON!", "#38bdf8", 16);
      spawnBurst(p.x, p.y, "#38bdf8", 14);
    }
  }

  function emitExhaust(dt) {
    player.exhaustTimer -= dt;
    if (player.exhaustTimer <= 0) {
      player.exhaustTimer = 0.055;
      particles.push({
        x: player.x + (Math.random() * 6 - 3),
        y: player.y + 32,
        vx: (Math.random() - 0.5) * 20,
        vy: 60 + Math.random() * 40,
        radius: 3 + Math.random() * 3,
        life: 0.35,
        maxLife: 0.35,
        color: "rgba(255,255,255,0.75)"
      });
    }
  }

  function spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 45 + Math.random() * 85;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        radius: 2.5 + Math.random() * 2.5,
        life: 0.35,
        maxLife: 0.35,
        color
      });
    }
  }

  function addFloatingText(x, y, text, color, size = 15) {
    floatingTexts.push({
      x,
      y,
      text,
      color,
      size,
      life: 0.85,
      maxLife: 0.85
    });
  }

  function updateStreetProps(speed, dt) {
    for (let i = 0; i < streetProps.length; i++) {
      const sp = streetProps[i];
      sp.y += speed * dt;
      if (sp.y > VH + 90) {
        const fresh = createSideProp(sp.side, -90 - Math.random() * 30);
        streetProps[i] = fresh;
      }
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }
  }

  function updateFloatingTexts(dt) {
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 48 * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }
  }

  // Rendering
  function render() {
    ctx.save();

    // Screen Shake
    if (shakeTimer > 0) {
      const mag = shakeIntensity * (shakeTimer / 0.36);
      ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
    }

    drawStreetBackground();
    drawSpeedLines();
    drawStreetProps();
    drawPickups();
    drawObstacles();
    drawParticles();
    drawPlayer();
    drawAmbientAndWeather();
    drawFloatingTexts();

    // Crash Flash
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
      ctx.fillRect(0, 0, VW, VH);
    }

    ctx.restore();
  }

  function drawStreetBackground() {
    // Sidewalks
    ctx.fillStyle = "#e2ccb0";
    ctx.fillRect(0, 0, ROAD_LEFT, VH);
    ctx.fillRect(ROAD_RIGHT, 0, VW - ROAD_RIGHT, VH);

    // Subtle parallax sidewalk tile lines
    ctx.strokeStyle = "rgba(120, 90, 60, 0.18)";
    ctx.lineWidth = 1.5;
    for (let y = (roadScroll % 32) - 32; y < VH; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(ROAD_LEFT, y);
      ctx.moveTo(ROAD_RIGHT, y);
      ctx.lineTo(VW, y);
      ctx.stroke();
    }

    // Curbs (alternating red/white Indian road curbs)
    const curbH = 32;
    for (let y = (roadScroll % (curbH * 2)) - curbH * 2; y < VH; y += curbH) {
      const isAlt = Math.floor((y - roadScroll) / curbH) % 2 === 0;
      ctx.fillStyle = isAlt ? "#fbbf24" : "#334155";
      ctx.fillRect(ROAD_LEFT - 6, y, 6, curbH);
      ctx.fillRect(ROAD_RIGHT, y, 6, curbH);
    }

    // Asphalt Road (darkens slightly at night for crisp contrast)
    ctx.fillStyle = nightWeight > 0.35 ? "#262b3d" : "#3b4054";
    ctx.fillRect(ROAD_LEFT, 0, ROAD_WIDTH, VH);

    // Subtle wet road sheen during monsoon rain
    if (weatherType === "rain" && weatherIntensity > 0.05) {
      ctx.fillStyle = `rgba(125, 211, 252, ${(weatherIntensity * 0.09).toFixed(3)})`;
      ctx.fillRect(ROAD_LEFT + 8, 0, ROAD_WIDTH - 16, VH);
    }

    // Subtle road edge shading
    ctx.fillStyle = "rgba(0,0,0,0.14)";
    ctx.fillRect(ROAD_LEFT, 0, 6, VH);
    ctx.fillRect(ROAD_RIGHT - 6, 0, 6, VH);

    // Scrolling Dashed Lane Dividers
    ctx.fillStyle = "#f8fafc";
    const dashH = 30;
    const gapH = 34;
    const period = dashH + gapH;
    for (let y = (roadScroll % period) - period; y < VH; y += period) {
      ctx.fillRect(ROAD_LEFT + LANE_WIDTH - 2.5, y, 5, dashH);
      ctx.fillRect(ROAD_LEFT + LANE_WIDTH * 2 - 2.5, y, 5, dashH);
    }
  }

  function drawStreetProps() {
    streetProps.forEach((sp) => {
      const isLeft = sp.side === 0;
      if (sp.type === "tree") {
        const cx = isLeft ? 22 : VW - 22;
        const cy = sp.y;
        // Shadow
        ctx.fillStyle = "rgba(0,0,0,0.18)";
        ctx.beginPath();
        ctx.ellipse(cx + 3, cy + 8, 17, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        // Canopy
        ctx.fillStyle = "#15803d";
        ctx.beginPath();
        ctx.arc(cx, cy, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#22c55e";
        ctx.beginPath();
        ctx.arc(cx - 3, cy - 4, 12, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Colorful Indian shopfront + striped awning
        const x = isLeft ? 2 : ROAD_RIGHT + 8;
        const w = 44;
        const h = 76;
        const y = sp.y - h / 2;

        // Building roof/wall
        ctx.fillStyle = sp.palette.wall;
        roundRect(ctx, x, y, w, h, 6);
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.22)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Striped awning facing road
        const awX = isLeft ? x + w - 12 : x;
        const stripes = 5;
        const sh = h / stripes;
        for (let s = 0; s < stripes; s++) {
          ctx.fillStyle = s % 2 === 0 ? sp.palette.awningA : sp.palette.awningB;
          ctx.fillRect(awX, y + s * sh, 12, sh);
        }

        // Shop sign
        ctx.fillStyle = "#1e293b";
        ctx.font = "bold 8px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(sp.palette.sign, x + (isLeft ? 16 : 28), sp.y + 3);

        // Softly lit warm shopfront windows at night
        if (nightWeight > 0.2) {
          ctx.fillStyle = `rgba(253, 224, 71, ${(nightWeight * 0.55).toFixed(3)})`;
          const winX = isLeft ? x + 6 : x + 22;
          ctx.fillRect(winX, y + 10, 14, 12);
          ctx.fillRect(winX, y + 54, 14, 12);
        }
      }
    });
  }

  function drawObstacles() {
    obstacles.forEach((o) => {
      ctx.save();
      ctx.translate(o.x, o.y);

      if (o.type === "auto") {
        drawAutoRickshaw(o);
      } else if (o.type === "bus") {
        drawCityBus(o);
      } else if (o.type === "cone") {
        drawTrafficCone(o);
      } else {
        drawPothole(o);
      }

      ctx.restore();
    });
  }

  function drawAutoRickshaw(o) {
    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.26)";
    roundRect(ctx, -23, -32, 46, 68, 12);
    ctx.fill();

    // Rear wheels
    ctx.fillStyle = "#111827";
    ctx.fillRect(-26, 12, 6, 16);
    ctx.fillRect(20, 12, 6, 16);

    // Green lower body
    ctx.fillStyle = "#16a34a";
    roundRect(ctx, -22, -30, 44, 62, 12);
    ctx.fill();

    // Yellow canopy roof
    ctx.fillStyle = "#facc15";
    roundRect(ctx, -20, -14, 40, 40, 9);
    ctx.fill();

    // Windshield
    ctx.fillStyle = "#bae6fd";
    roundRect(ctx, -16, -24, 32, 10, 4);
    ctx.fill();

    // Headlight
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(0, -30, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Night headlight cone
    if (nightWeight > 0.2) {
      drawHeadlightCone(0, 28, 36, 86, nightWeight * 0.28, false);
    }

    // Roof rib lines
    ctx.strokeStyle = "#ca8a04";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.lineTo(14, 2);
    ctx.moveTo(-14, 14);
    ctx.lineTo(14, 14);
    ctx.stroke();
  }

  function drawCityBus(o) {
    const colors = ["#dc2626", "#2563eb", "#ea580c"];
    const mainColor = colors[o.colorVariant % colors.length];

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    roundRect(ctx, -28, -54, 56, 112, 10);
    ctx.fill();

    // Main Bus Body
    ctx.fillStyle = mainColor;
    roundRect(ctx, -27, -55, 54, 108, 10);
    ctx.fill();

    // Cream stripe
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(-27, -38, 54, 8);
    ctx.fillRect(-27, 36, 54, 8);

    // Roof AC / Luggage rack
    ctx.fillStyle = "#e2e8f0";
    roundRect(ctx, -20, -24, 40, 52, 6);
    ctx.fill();
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.5;
    for (let y = -16; y <= 20; y += 9) {
      ctx.beginPath();
      ctx.moveTo(-16, y);
      ctx.lineTo(16, y);
      ctx.stroke();
    }

    // Windshield
    ctx.fillStyle = "#7dd3fc";
    roundRect(ctx, -22, -52, 44, 11, 4);
    ctx.fill();

    // Headlights
    ctx.fillStyle = "#fef08a";
    ctx.fillRect(-22, -56, 8, 4);
    ctx.fillRect(14, -56, 8, 4);
  }

  function drawTrafficCone(o) {
    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.beginPath();
    ctx.ellipse(2, 10, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base
    ctx.fillStyle = "#1e293b";
    roundRect(ctx, -14, 4, 28, 10, 3);
    ctx.fill();

    // Orange cone body
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.moveTo(-11, 6);
    ctx.lineTo(-4, -15);
    ctx.lineTo(4, -15);
    ctx.lineTo(11, 6);
    ctx.closePath();
    ctx.fill();

    // Reflective white stripe
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(-8, -1);
    ctx.lineTo(-6, -8);
    ctx.lineTo(6, -8);
    ctx.lineTo(8, -1);
    ctx.closePath();
    ctx.fill();
  }

  function drawPothole(o) {
    // Outer rim
    ctx.fillStyle = "#64748b";
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark pit
    ctx.fillStyle = "#1e2433";
    ctx.beginPath();
    ctx.ellipse(0, 1, 17, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cracks
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.lineTo(-24, -6);
    ctx.moveTo(15, 3);
    ctx.lineTo(23, 7);
    ctx.stroke();
  }

  function drawPickups() {
    pickups.forEach((p) => {
      const bob = Math.sin(elapsed * 5.5 + p.phase) * 4;
      const glowPulse = 0.25 + 0.15 * Math.sin(elapsed * 6 + p.phase);

      ctx.save();
      ctx.translate(p.x, p.y + bob);

      // Glow aura
      const glowColor =
        p.type === "coin"
          ? `rgba(250, 204, 21, ${glowPulse})`
          : p.type === "pizza"
          ? `rgba(249, 115, 22, ${glowPulse})`
          : p.type === "magnet"
          ? `rgba(244, 63, 94, ${glowPulse + 0.12})`
          : p.type === "shield"
          ? `rgba(56, 189, 248, ${glowPulse + 0.12})`
          : `rgba(74, 222, 128, ${glowPulse + 0.1})`;
      ctx.fillStyle = glowColor;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();

      if (p.type === "coin") {
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#92400e";
        ctx.font = "bold 12px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("₹", 0, 1);
      } else if (p.type === "pizza") {
        // Tilted Pizza Box
        ctx.rotate(-0.12);
        ctx.fillStyle = "#ffffff";
        roundRect(ctx, -15, -13, 30, 26, 4);
        ctx.fill();
        ctx.strokeStyle = "#ea580c";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Italian flag / delivery stripes
        ctx.fillStyle = "#16a34a";
        ctx.fillRect(-13, -11, 26, 4);
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(-13, 7, 26, 4);

        // Mini pizza slice icon
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.lineTo(-6, 5);
        ctx.lineTo(6, 5);
        ctx.closePath();
        ctx.fill();
      } else if (p.type === "magnet") {
        // U-Shaped Coin Magnet
        ctx.strokeStyle = "#f43f5e";
        ctx.lineWidth = 6;
        ctx.lineCap = "butt";
        ctx.beginPath();
        ctx.arc(0, -1, 10, Math.PI, 0, false);
        ctx.stroke();
        ctx.fillStyle = "#f43f5e";
        ctx.fillRect(-13, -1, 6, 8);
        ctx.fillRect(7, -1, 6, 8);
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(-13, 6, 6, 5);
        ctx.fillRect(7, 6, 6, 5);
      } else if (p.type === "shield") {
        // Protective Helmet Shield
        ctx.fillStyle = "#0284c7";
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#7dd3fc";
        ctx.beginPath();
        ctx.arc(0, -1, 10, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-8, 1, 16, 4);
      } else {
        // Stopwatch "+10s"
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(-4, -18, 8, 5);
        ctx.fillStyle = "#16a34a";
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#dcfce7";
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#14532d";
        ctx.font = "900 10px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("+10s", 0, 1);
      }

      ctx.restore();
    });
  }

  function drawSpeedLines() {
    if (gameState !== STATE.PLAYING) return;
    const speedRatio = Math.max(0, (currentSpeed - (BASE_SPEED + 35)) / (MAX_SPEED - BASE_SPEED));
    if (speedRatio <= 0.02) return;

    ctx.save();
    ctx.strokeStyle = `rgba(255, 255, 255, ${(speedRatio * 0.24).toFixed(3)})`;
    ctx.lineWidth = 1.8;
    const count = 8;
    for (let i = 0; i < count; i++) {
      const x = ROAD_LEFT + 12 + ((i * 37) % (ROAD_WIDTH - 24));
      const y = ((elapsed * currentSpeed * 1.45 + i * 97) % (VH + 80)) - 60;
      const len = 24 + speedRatio * 34;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + len);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPlayer() {
    // 1.5s blink during post-shield invulnerability
    if (invulnTimer > 0 && Math.floor(elapsed * 18) % 2 === 0) {
      return;
    }

    const skin = getEquippedSkin();
    const bounce = gameState === STATE.PLAYING || gameState === STATE.START
      ? Math.sin(elapsed * 18) * 1.6
      : 0;

    ctx.save();
    ctx.translate(player.x, player.y + bounce);

    // Coin Magnet Aura Ring
    if (magnetTimer > 0 && gameState === STATE.PLAYING) {
      const ringR = 42 + Math.sin(elapsed * 10) * 5;
      ctx.strokeStyle = "rgba(244, 63, 94, 0.55)";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Helmet Shield Bubble
    if (hasShield && gameState === STATE.PLAYING) {
      ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
      ctx.strokeStyle = "rgba(125, 211, 252, 0.85)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -2, 37, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.rotate(player.tilt);

    // Ground shadow
    ctx.fillStyle = "rgba(0,0,0,0.32)";
    ctx.beginPath();
    ctx.ellipse(0, 4, 18, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rear & Front Tires
    ctx.fillStyle = "#111827";
    roundRect(ctx, -5, 18, 10, 16, 4);
    ctx.fill();
    roundRect(ctx, -4, -34, 8, 14, 4);
    ctx.fill();

    // Scooter Body
    ctx.fillStyle = skin.body;
    roundRect(ctx, -12, -26, 24, 52, 11);
    ctx.fill();

    // Scooter Center Trim
    ctx.fillStyle = skin.bodyDark;
    roundRect(ctx, -7, -18, 14, 38, 6);
    ctx.fill();

    // Front Basket (holding Shiba Inu)
    ctx.fillStyle = "#78350f";
    roundRect(ctx, -12, -31, 24, 16, 5);
    ctx.fill();
    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Cute Smiling Shiba Inu in Front Basket
    // Ears
    ctx.fillStyle = "#d97706";
    ctx.beginPath();
    ctx.moveTo(-9, -27);
    ctx.lineTo(-11, -36);
    ctx.lineTo(-4, -30);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(9, -27);
    ctx.lineTo(11, -36);
    ctx.lineTo(4, -30);
    ctx.fill();

    // Shiba Head
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(0, -24, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Cream Cheeks
    ctx.fillStyle = "#fef3c7";
    ctx.beginPath();
    ctx.ellipse(0, -21, 7.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shiba Eyes & Smile
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(-3.5, -25, 1.3, 0, Math.PI * 2);
    ctx.arc(3.5, -25, 1.3, 0, Math.PI * 2);
    ctx.fill();
    // Nose
    ctx.beginPath();
    ctx.arc(0, -22.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
    // Happy Smile
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, -21, 3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // Tiny Cap on Shiba
    ctx.fillStyle = "#2563eb";
    ctx.beginPath();
    ctx.arc(0, -30, 5.5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#60a5fa";
    ctx.fillRect(-5, -31, 10, 2.5);

    // Handlebars
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-15, -14);
    ctx.lineTo(15, -14);
    ctx.stroke();

    // Rider Helmet
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(0, -2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skin.body;
    ctx.fillRect(-4, -12, 8, 12);

    // Night headlight cone in front of scooter
    if (nightWeight > 0.2) {
      drawHeadlightCone(0, -34, 48, 125, nightWeight * 0.34, true);
    }

    // Yellow/Orange Delivery Backpack
    const grad = ctx.createLinearGradient(-13, 4, 13, 24);
    grad.addColorStop(0, "#fbbf24");
    grad.addColorStop(1, "#f97316");
    ctx.fillStyle = grad;
    roundRect(ctx, -13, 4, 26, 20, 6);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }

  function drawHeadlightCone(x, y, spread, length, alpha, pointingUp) {
    ctx.save();
    const dir = pointingUp ? -1 : 1;
    const grad = ctx.createLinearGradient(x, y, x, y + dir * length);
    grad.addColorStop(0, `rgba(254, 240, 138, ${alpha.toFixed(3)})`);
    grad.addColorStop(1, "rgba(254, 240, 138, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.lineTo(x - spread, y + dir * length);
    ctx.lineTo(x + spread, y + dir * length);
    ctx.lineTo(x + 5, y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawAmbientAndWeather() {
    // Sunset / Night ambient tint
    if (sunsetWeight > 0.02) {
      ctx.fillStyle = `rgba(255, 135, 45, ${(sunsetWeight * 0.18).toFixed(3)})`;
      ctx.fillRect(0, 0, VW, VH);
    }
    if (nightWeight > 0.02) {
      ctx.fillStyle = `rgba(12, 18, 48, ${(nightWeight * 0.38).toFixed(3)})`;
      ctx.fillRect(0, 0, VW, VH);
    }

    // Weather overlays (kept subtle for obstacle readability)
    if (weatherIntensity > 0.04) {
      if (weatherType === "rain") {
        ctx.save();
        ctx.strokeStyle = `rgba(186, 230, 253, ${(weatherIntensity * 0.42).toFixed(3)})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        rainDrops.forEach((rd) => {
          ctx.moveTo(rd.x, rd.y);
          ctx.lineTo(rd.x - rd.len * 0.25, rd.y + rd.len);
        });
        ctx.stroke();
        ctx.restore();
      } else if (weatherType === "fog") {
        const fogGrad = ctx.createLinearGradient(0, 0, 0, VH);
        fogGrad.addColorStop(0, `rgba(226, 232, 240, ${(weatherIntensity * 0.28).toFixed(3)})`);
        fogGrad.addColorStop(0.55, `rgba(226, 232, 240, ${(weatherIntensity * 0.10).toFixed(3)})`);
        fogGrad.addColorStop(1, "rgba(226, 232, 240, 0)");
        ctx.fillStyle = fogGrad;
        ctx.fillRect(0, 0, VW, VH);
      }
    }
  }

  function drawParticles() {
    particles.forEach((pt) => {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawFloatingTexts() {
    floatingTexts.forEach((ft) => {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${ft.size}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(0,0,0,0.75)";
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    });
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  // Main Animation Loop
  let lastTime = performance.now();

  function loop(now) {
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(rawDt, 0.05); // Clamped dt for smooth 60 FPS

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Boot
  resizeCanvas();
  initStreetProps();
  syncMuteUI();
  syncHapticUI();
  syncStartStats();
  syncMissionsBadge();
  requestAnimationFrame(loop);
})();
