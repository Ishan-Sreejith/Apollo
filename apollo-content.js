(() => {
  const ROOT_ID = "apollo-sidebar";
  const SELECTED_CLASS = "apollo-selected-element";
  const HOVER_CLASS = "apollo-hover-element";
  const PRESET_KEY = "apolloPreset";
  const THEME_KEY = "apolloTheme";
  const CUSTOM_THEME_KEY = "apolloCustomTheme";
  const SITE_PRESET_PREFIX = "apolloSitePreset:";
  const SCRIPT_SITE_PREFIX = "apolloScript:";
  const SCRIPT_AUTO_PREFIX = "apolloScriptAuto:";

  const THEME_OPTIONS = {
    mario: {
      bg: "#5c94fc",
      header: "#e52521",
      panel: "#2f58b0",
      accent: "#ffd500",
      alt: "#00a8ff",
      good: "#00c853",
      title: "#fff6d5",
      text: "#ffffff",
      darkText: "#101010",
      border: "#000000"
    },
    space: {
      bg: "#101a3a",
      header: "#1c2f68",
      panel: "#0a1228",
      accent: "#79f7ff",
      alt: "#4488ff",
      good: "#7dff95",
      title: "#e6f6ff",
      text: "#d6deff",
      darkText: "#0d1532",
      border: "#8cc2ff"
    },
    retro: {
      bg: "#2f3a1f",
      header: "#1d260f",
      panel: "#1f2a13",
      accent: "#b9cf53",
      alt: "#95a93f",
      good: "#d6ef7d",
      title: "#f1ffd0",
      text: "#d8ef8e",
      darkText: "#12180a",
      border: "#0b0f06"
    },
    calm: {
      bg: "#b5d6d1",
      header: "#5b7f79",
      panel: "#88b5ad",
      accent: "#fef3c0",
      alt: "#8fa8e2",
      good: "#7dcf9a",
      title: "#f4fffd",
      text: "#f6fffd",
      darkText: "#243a36",
      border: "#2d4742"
    }
  };

  const extensionStorage = globalThis.chrome?.storage?.local || null;
  const safeGetUrl = (path) => {
    const fn = globalThis.chrome?.runtime?.getURL;
    return typeof fn === "function" ? fn(path) : path;
  };

  const state = {
    open: false,
    selectMode: false,
    selectedElement: null,
    cpuLoad: 0,
    memoryMB: 0,
    scriptAutoRun: false,
    theme: "mario",
    customTheme: { ...THEME_OPTIONS.mario },
    coins: 0,
    score: 0,
    level: 1,
    lives: 3
  };

  const refs = {
    root: null,
    loading: null,
    loadingFill: null,
    loadingText: null,
    openCloseBtn: null,
    selectBtn: null,
    hudCoins: null,
    hudScore: null,
    hudLevel: null,
    hudLives: null,
    selectedText: null,
    cpuText: null,
    ramText: null,
    cpuBar: null,
    ramBar: null,
    statusText: null,
    htmlEditor: null,
    cssEditor: null,
    scriptEditor: null,
    autoRunToggle: null,
    themeFab: null,
    themeMenu: null,
    themeSelect: null,
    themeCustomWrap: null,
    themeCustomInputs: {},
    controls: {}
  };

  let keySound = null;

  function createElement(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (typeof text === "string") el.textContent = text;
    return el;
  }

  function sitePresetKey() {
    return `${SITE_PRESET_PREFIX}${location.hostname}`;
  }

  function siteScriptKey() {
    return `${SCRIPT_SITE_PREFIX}${location.hostname}`;
  }

  function siteScriptAutoKey() {
    return `${SCRIPT_AUTO_PREFIX}${location.hostname}`;
  }

  function toCssProp(prop) {
    return prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
  }

  function cssVarName(key) {
    return `--apollo-${toCssProp(key)}`;
  }

  function parseNum(value) {
    const n = parseFloat(value);
    return Number.isNaN(n) ? 0 : n;
  }

  function rgbToHex(rgb) {
    const match = rgb && rgb.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (!match) return "#000000";
    const [r, g, b] = [match[1], match[2], match[3]].map((n) => Number(n).toString(16).padStart(2, "0"));
    return `#${r}${g}${b}`;
  }

  function setStatus(text, isWarn) {
    if (!refs.statusText) return;
    refs.statusText.textContent = text.toUpperCase();
    refs.statusText.dataset.warn = isWarn ? "true" : "false";
  }

  function addGameProgress(points, coins) {
    state.score += points;
    state.coins += coins;
    state.level = 1 + Math.floor(state.score / 250);
    if (refs.hudCoins) refs.hudCoins.textContent = `COINS: ${state.coins}`;
    if (refs.hudScore) refs.hudScore.textContent = `SCORE: ${state.score}`;
    if (refs.hudLevel) refs.hudLevel.textContent = `WORLD: 1-${state.level}`;
    if (refs.hudLives) refs.hudLives.textContent = `LIVES: ${state.lives}`;
  }

  function ensureKeySound() {
    if (!keySound) {
      keySound = new Audio(safeGetUrl("sound.mp3"));
      keySound.preload = "auto";
      keySound.volume = 0.2;
    }
    return keySound;
  }

  function playKeySound() {
    if (!state.open || !refs.root) return;
    const active = document.activeElement;
    if (!active || !refs.root.contains(active)) return;
    const sound = ensureKeySound();
    sound.pause();
    sound.currentTime = 0;
    sound.play().catch(() => {
      // Ignore autoplay restrictions.
    });
  }

  function saveData(key, value, done) {
    if (extensionStorage) {
      extensionStorage.set({ [key]: value }, () => {
        if (done) done();
      });
      return;
    }
    localStorage.setItem(key, JSON.stringify(value));
    if (done) done();
  }

  function loadData(key, callback) {
    if (extensionStorage) {
      extensionStorage.get([key], (res) => callback(res[key] ?? null));
      return;
    }
    try {
      callback(JSON.parse(localStorage.getItem(key) || "null"));
    } catch {
      callback(null);
    }
  }

  function getElementLabel(el) {
    if (!el) return "NONE";
    const tag = el.tagName.toLowerCase();
    const id = el.id ? `#${el.id}` : "";
    return `${tag}${id}`;
  }

  function getActiveThemeData() {
    if (state.theme === "custom") {
      return state.customTheme;
    }
    return THEME_OPTIONS[state.theme] || THEME_OPTIONS.mario;
  }

  function saveThemeSettings() {
    saveData(THEME_KEY, state.theme);
    if (state.theme === "custom") {
      saveData(CUSTOM_THEME_KEY, state.customTheme);
    }
  }

  function applyTheme(themeName, shouldPersist) {
    const nextTheme = THEME_OPTIONS[themeName] || themeName === "custom" ? themeName : "mario";
    state.theme = nextTheme;
    if (!refs.root) return;

    const themeData = getActiveThemeData();
    Object.entries(themeData).forEach(([key, value]) => {
      refs.root.style.setProperty(cssVarName(key), value);
    });

    if (refs.themeSelect) {
      refs.themeSelect.value = state.theme;
    }

    const showCustom = state.theme === "custom";
    if (refs.themeCustomWrap) {
      refs.themeCustomWrap.hidden = !showCustom;
    }

    if (showCustom) {
      Object.entries(refs.themeCustomInputs).forEach(([key, input]) => {
        if (input) input.value = themeData[key] || "#000000";
      });
    }

    if (shouldPersist) {
      saveThemeSettings();
      setStatus(`THEME ${state.theme.toUpperCase()}`);
      addGameProgress(12, 1);
    }
  }

  function updateCustomThemeColor(key, value) {
    state.customTheme[key] = value;
    if (state.theme === "custom") {
      applyTheme("custom", true);
    }
  }

  function createThemeSettingsUI() {
    const fab = createElement("button", "apollo-theme-fab", "SET");
    fab.type = "button";
    fab.hidden = true;

    const menu = createElement("div", "apollo-theme-menu");
    menu.hidden = true;

    const title = createElement("div", "apollo-theme-title", "THEME");
    const themeSelect = createElement("select", "apollo-input");
    ["mario", "space", "retro", "calm", "custom"].forEach((name) => {
      const opt = createElement("option");
      opt.value = name;
      opt.textContent = name.toUpperCase();
      themeSelect.appendChild(opt);
    });
    themeSelect.addEventListener("change", () => applyTheme(themeSelect.value, true));

    const customWrap = createElement("div", "apollo-theme-custom");
    customWrap.hidden = true;

    const customFields = [
      ["bg", "PANEL BG"],
      ["header", "HEADER"],
      ["accent", "ACCENT"],
      ["alt", "ALT"],
      ["good", "GOOD"],
      ["text", "TEXT"]
    ];

    const customInputs = {};
    customFields.forEach(([key, label]) => {
      const input = createElement("input", "apollo-input");
      input.type = "color";
      input.value = state.customTheme[key] || "#000000";
      input.addEventListener("input", () => updateCustomThemeColor(key, input.value));
      customInputs[key] = input;
      customWrap.appendChild(buildControl(label, input));
    });

    const closeMenu = createElement("button", "apollo-mini-btn", "HIDE");
    closeMenu.type = "button";
    closeMenu.addEventListener("click", () => {
      menu.hidden = true;
    });

    menu.appendChild(title);
    menu.appendChild(buildControl("MODE", themeSelect));
    menu.appendChild(customWrap);
    menu.appendChild(closeMenu);

    fab.addEventListener("click", () => {
      menu.hidden = !menu.hidden;
    });

    (document.body || document.documentElement).appendChild(fab);
    (document.body || document.documentElement).appendChild(menu);

    refs.themeFab = fab;
    refs.themeMenu = menu;
    refs.themeSelect = themeSelect;
    refs.themeCustomWrap = customWrap;
    refs.themeCustomInputs = customInputs;
  }

  function isInsideModifierUi(target) {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(
      (refs.root && refs.root.contains(target)) ||
      (refs.themeFab && refs.themeFab.contains(target)) ||
      (refs.themeMenu && refs.themeMenu.contains(target))
    );
  }

  function applyStyle(prop, value) {
    if (!state.selectedElement) {
      setStatus("NO TARGET", true);
      return;
    }
    state.selectedElement.style.setProperty(toCssProp(prop), value, "important");
    refs.cssEditor.value = state.selectedElement.style.cssText;
    setStatus(`APPLIED ${prop}`);
    addGameProgress(8, 1);
  }

  function setSelectedElement(el) {
    if (state.selectedElement) {
      state.selectedElement.classList.remove(SELECTED_CLASS);
    }
    state.selectedElement = el;
    if (el) {
      el.classList.add(SELECTED_CLASS);
    }
    refs.selectedText.textContent = `SELECTED: ${getElementLabel(el)}`.toUpperCase();
    syncControlsFromSelection();
    setStatus("TARGET LOCKED");
    addGameProgress(20, 2);
  }

  function syncControlsFromSelection() {
    if (!state.selectedElement) return;
    const computed = getComputedStyle(state.selectedElement);
    refs.controls.color.value = rgbToHex(computed.color);
    refs.controls.backgroundColor.value = rgbToHex(computed.backgroundColor);
    refs.controls.fontSize.value = String(Math.round(parseNum(computed.fontSize)));
    refs.controls.fontFamily.value = computed.fontFamily.split(",")[0].replace(/"/g, "").trim();
    refs.controls.fontStyle.value = computed.fontStyle;
    refs.controls.padding.value = String(Math.round(parseNum(computed.paddingTop)));
    refs.controls.display.value = computed.display;
    refs.htmlEditor.value = state.selectedElement.innerHTML;
    refs.cssEditor.value = state.selectedElement.style.cssText;
  }

  function serializePreset() {
    return {
      color: refs.controls.color.value,
      backgroundColor: refs.controls.backgroundColor.value,
      fontSize: `${refs.controls.fontSize.value}px`,
      fontFamily: refs.controls.fontFamily.value,
      fontStyle: refs.controls.fontStyle.value,
      padding: `${refs.controls.padding.value}px`,
      display: refs.controls.display.value
    };
  }

  function applyPreset(preset) {
    if (!state.selectedElement || !preset) {
      setStatus("PRESET FAILED", true);
      return;
    }
    Object.entries(preset).forEach(([prop, value]) => {
      state.selectedElement.style.setProperty(toCssProp(prop), value, "important");
    });
    syncControlsFromSelection();
    setStatus("PRESET LOADED");
    addGameProgress(40, 4);
  }

  function toggleSelectMode() {
    state.selectMode = !state.selectMode;
    refs.selectBtn.textContent = state.selectMode ? "EXIT SELECT" : "SELECT ELEMENT";
    document.body.style.cursor = state.selectMode ? "crosshair" : "";
    setStatus(state.selectMode ? "SCAN MODE ON" : "SCAN MODE OFF");
  }

  function buildScriptApi() {
    return {
      selectedElement: state.selectedElement,
      query: (selector) => document.querySelector(selector),
      queryAll: (selector) => Array.from(document.querySelectorAll(selector)),
      setStyle: (selector, prop, value) => {
        document.querySelectorAll(selector).forEach((el) => {
          el.style.setProperty(toCssProp(prop), value, "important");
        });
      },
      log: (...args) => console.log("[Apollo Script]", ...args)
    };
  }

  function runCustomScript(code, sourceLabel) {
    const script = (code || "").trim();
    if (!script) {
      setStatus("SCRIPT EMPTY", true);
      return;
    }
    try {
      const fn = new Function("api", script);
      fn(buildScriptApi());
      setStatus(`SCRIPT OK ${sourceLabel || ""}`.trim());
      addGameProgress(60, 5);
    } catch (error) {
      console.error("Apollo script error:", error);
      setStatus("SCRIPT ERROR", true);
    }
  }

  function loadScriptSettings() {
    loadData(siteScriptKey(), (scriptCode) => {
      refs.scriptEditor.value = typeof scriptCode === "string" ? scriptCode : "";
    });

    loadData(siteScriptAutoKey(), (auto) => {
      state.scriptAutoRun = Boolean(auto);
      refs.autoRunToggle.checked = state.scriptAutoRun;
      if (state.scriptAutoRun) {
        loadData(siteScriptKey(), (scriptCode) => {
          if (typeof scriptCode === "string" && scriptCode.trim()) {
            runCustomScript(scriptCode, "AUTO");
          }
        });
      }
    });
  }

  function updateStats() {
    let lastTick = performance.now();
    setInterval(() => {
      const now = performance.now();
      const drift = Math.max(0, now - lastTick - 1000);
      state.cpuLoad = Math.min(100, Math.round((drift / 1000) * 100));
      lastTick = now;

      if (performance.memory && performance.memory.usedJSHeapSize) {
        state.memoryMB = Math.round(performance.memory.usedJSHeapSize / 1024 / 1024);
      }

      refs.cpuText.textContent = `CPU ${state.cpuLoad}%`;
      refs.ramText.textContent = `RAM ${state.memoryMB || 0}MB`;
      refs.cpuBar.style.width = `${state.cpuLoad}%`;
      refs.ramBar.style.width = `${Math.min(100, Math.round(((state.memoryMB || 0) / 1024) * 100))}%`;
    }, 1000);
  }

  function playLoadingSequence(done) {
    refs.loading.hidden = false;
    refs.loadingFill.style.width = "0%";
    refs.loadingText.textContent = "LOADING WORLD 1-1";
    let progress = 0;
    const timer = setInterval(() => {
      progress += 10;
      refs.loadingFill.style.width = `${Math.min(progress, 100)}%`;
      if (progress >= 50) {
        refs.loadingText.textContent = "SPAWNING POWER-UPS";
      }
      if (progress >= 90) {
        refs.loadingText.textContent = "READY!";
      }
      if (progress >= 100) {
        clearInterval(timer);
        refs.loading.hidden = true;
        done();
      }
    }, 70);
  }

  function toggleOpen(forceValue) {
    const nextOpen = typeof forceValue === "boolean" ? forceValue : !state.open;
    if (nextOpen === state.open) return;

    if (nextOpen) {
      state.open = true;
      refs.root.hidden = false;
      if (refs.themeFab) refs.themeFab.hidden = false;
      refs.openCloseBtn.textContent = "CLOSE";
      playLoadingSequence(() => setStatus("SYSTEM ONLINE"));
      return;
    }

    state.open = false;
    refs.root.hidden = true;
    if (refs.themeFab) refs.themeFab.hidden = true;
    if (refs.themeMenu) refs.themeMenu.hidden = true;
    refs.openCloseBtn.textContent = "OPEN";
    state.selectMode = false;
    document.body.style.cursor = "";
  }

  function buildControl(label, input) {
    const wrap = createElement("div", "apollo-control");
    wrap.appendChild(createElement("label", "apollo-label", label));
    wrap.appendChild(input);
    return wrap;
  }

  function buildUI() {
    if (document.getElementById(ROOT_ID)) return;

    const root = createElement("aside", "apollo-sidebar");
    root.id = ROOT_ID;
    root.hidden = true;

    const header = createElement("div", "apollo-header");
    const title = createElement("div", "apollo-title", "APOLLO QUEST");
    const closeBtn = createElement("button", "apollo-mini-btn", "CLOSE");
    closeBtn.type = "button";
    closeBtn.addEventListener("click", () => toggleOpen(false));
    header.appendChild(title);
    header.appendChild(closeBtn);

    const content = createElement("div", "apollo-content");

    const hud = createElement("div", "apollo-hud");
    const hudWorld = createElement("div", "apollo-hud-item", "WORLD: 1-1");
    const hudCoins = createElement("div", "apollo-hud-item", "COINS: 0");
    const hudLives = createElement("div", "apollo-hud-item", "LIVES: 3");
    const hudScore = createElement("div", "apollo-hud-item", "SCORE: 0");
    hud.appendChild(hudWorld);
    hud.appendChild(hudCoins);
    hud.appendChild(hudLives);
    hud.appendChild(hudScore);

    const selectBtn = createElement("button", "apollo-btn", "SELECT ELEMENT");
    selectBtn.type = "button";
    selectBtn.addEventListener("click", () => toggleSelectMode());

    const bodyBtn = createElement("button", "apollo-btn apollo-btn-alt", "TARGET BODY");
    bodyBtn.type = "button";
    bodyBtn.addEventListener("click", () => setSelectedElement(document.body));

    const colorInput = createElement("input", "apollo-input");
    colorInput.type = "color";
    colorInput.value = "#ffbf00";
    colorInput.addEventListener("input", () => applyStyle("color", colorInput.value));

    const bgInput = createElement("input", "apollo-input");
    bgInput.type = "color";
    bgInput.value = "#000000";
    bgInput.addEventListener("input", () => applyStyle("backgroundColor", bgInput.value));

    const sizeInput = createElement("input", "apollo-input");
    sizeInput.type = "range";
    sizeInput.min = "8";
    sizeInput.max = "80";
    sizeInput.value = "14";
    sizeInput.addEventListener("input", () => applyStyle("fontSize", `${sizeInput.value}px`));

    const familySelect = createElement("select", "apollo-input");
    ["Courier New", "IBM Plex Mono", "Lucida Console", "monospace", "Arial", "Times New Roman", "Verdana"].forEach((f) => {
      const opt = createElement("option");
      opt.value = f;
      opt.textContent = f.toUpperCase();
      familySelect.appendChild(opt);
    });
    familySelect.addEventListener("change", () => applyStyle("fontFamily", familySelect.value));

    const styleSelect = createElement("select", "apollo-input");
    ["normal", "italic", "oblique"].forEach((f) => {
      const opt = createElement("option");
      opt.value = f;
      opt.textContent = f.toUpperCase();
      styleSelect.appendChild(opt);
    });
    styleSelect.addEventListener("change", () => applyStyle("fontStyle", styleSelect.value));

    const displaySelect = createElement("select", "apollo-input");
    ["block", "inline", "inline-block", "flex", "grid", "none"].forEach((f) => {
      const opt = createElement("option");
      opt.value = f;
      opt.textContent = f.toUpperCase();
      displaySelect.appendChild(opt);
    });
    displaySelect.addEventListener("change", () => applyStyle("display", displaySelect.value));

    const saveGlobal = createElement("button", "apollo-btn", "SAVE GLOBAL");
    saveGlobal.addEventListener("click", () => saveData(PRESET_KEY, serializePreset(), () => {
      setStatus("GLOBAL SAVED");
      addGameProgress(25, 2);
    }));

    const loadGlobal = createElement("button", "apollo-btn", "LOAD GLOBAL");
    loadGlobal.addEventListener("click", () => loadData(PRESET_KEY, (preset) => applyPreset(preset)));

    const saveSite = createElement("button", "apollo-btn", "SAVE SITE");
    saveSite.addEventListener("click", () => saveData(sitePresetKey(), serializePreset(), () => {
      setStatus("SITE SAVED");
      addGameProgress(25, 2);
    }));

    const loadSite = createElement("button", "apollo-btn", "LOAD SITE");
    loadSite.addEventListener("click", () => loadData(sitePresetKey(), (preset) => applyPreset(preset)));

    const selectedText = createElement("div", "apollo-selected-text", "SELECTED: NONE");

    const htmlEditor = createElement("textarea", "apollo-source");
    htmlEditor.placeholder = "EDIT TARGET HTML";

    const cssEditor = createElement("textarea", "apollo-source");
    cssEditor.placeholder = "EDIT INLINE CSS";

    const applyHtml = createElement("button", "apollo-btn apollo-btn-alt", "APPLY HTML");
    applyHtml.addEventListener("click", () => {
      if (!state.selectedElement) return setStatus("NO TARGET", true);
      state.selectedElement.innerHTML = htmlEditor.value;
      setStatus("HTML UPDATED");
      addGameProgress(35, 3);
    });

    const applyCss = createElement("button", "apollo-btn apollo-btn-alt", "APPLY CSS");
    applyCss.addEventListener("click", () => {
      if (!state.selectedElement) return setStatus("NO TARGET", true);
      state.selectedElement.style.cssText = cssEditor.value;
      syncControlsFromSelection();
      setStatus("CSS UPDATED");
      addGameProgress(35, 3);
    });

    const scriptTitle = createElement("div", "apollo-section-title", "CUSTOM SCRIPT");
    const scriptEditor = createElement("textarea", "apollo-source apollo-script");
    scriptEditor.placeholder = "// WRITE CUSTOM JS\n// api.query('h1').style.color = '#ff00ff'";

    const runScriptBtn = createElement("button", "apollo-btn apollo-btn-run", "RUN SCRIPT");
    runScriptBtn.addEventListener("click", () => runCustomScript(scriptEditor.value, "MANUAL"));

    const saveScriptBtn = createElement("button", "apollo-btn", "SAVE SCRIPT (SITE)");
    saveScriptBtn.addEventListener("click", () => {
      saveData(siteScriptKey(), scriptEditor.value, () => setStatus("SCRIPT SAVED"));
    });

    const loadScriptBtn = createElement("button", "apollo-btn", "LOAD SCRIPT (SITE)");
    loadScriptBtn.addEventListener("click", () => {
      loadData(siteScriptKey(), (code) => {
        scriptEditor.value = typeof code === "string" ? code : "";
        setStatus("SCRIPT LOADED");
      });
    });

    const autoRunLabel = createElement("label", "apollo-toggle-row");
    const autoRunToggle = createElement("input", "apollo-checkbox");
    autoRunToggle.type = "checkbox";
    autoRunToggle.addEventListener("change", () => {
      state.scriptAutoRun = autoRunToggle.checked;
      saveData(siteScriptAutoKey(), state.scriptAutoRun, () => {
        setStatus(state.scriptAutoRun ? "AUTORUN ON" : "AUTORUN OFF");
      });
    });
    autoRunLabel.appendChild(autoRunToggle);
    autoRunLabel.appendChild(createElement("span", "", "AUTO RUN ON LOAD"));

    const cpuText = createElement("div", "apollo-stats-text", "CPU 0%");
    const cpuTrack = createElement("div", "apollo-track");
    const cpuBar = createElement("div", "apollo-fill");
    cpuTrack.appendChild(cpuBar);

    const ramText = createElement("div", "apollo-stats-text", "RAM 0MB");
    const ramTrack = createElement("div", "apollo-track");
    const ramBar = createElement("div", "apollo-fill");
    ramTrack.appendChild(ramBar);

    const statusText = createElement("div", "apollo-status", "STATUS: READY");

    const loading = createElement("div", "apollo-loading");
    const loadingText = createElement("div", "apollo-loading-text", "LOADING WORLD 1-1");
    const loadingTrack = createElement("div", "apollo-loading-track");
    const loadingFill = createElement("div", "apollo-loading-fill");
    loadingTrack.appendChild(loadingFill);
    loading.appendChild(loadingText);
    loading.appendChild(loadingTrack);
    loading.hidden = true;

    content.appendChild(hud);
    content.appendChild(selectBtn);
    content.appendChild(bodyBtn);
    content.appendChild(selectedText);
    content.appendChild(buildControl("TEXT COLOR", colorInput));
    content.appendChild(buildControl("BACKGROUND", bgInput));
    content.appendChild(buildControl("FONT SIZE", sizeInput));
    content.appendChild(buildControl("FONT FAMILY", familySelect));
    content.appendChild(buildControl("FONT STYLE", styleSelect));
    content.appendChild(buildControl("DISPLAY", displaySelect));
    content.appendChild(saveGlobal);
    content.appendChild(loadGlobal);
    content.appendChild(saveSite);
    content.appendChild(loadSite);
    content.appendChild(htmlEditor);
    content.appendChild(cssEditor);
    content.appendChild(applyHtml);
    content.appendChild(applyCss);
    content.appendChild(scriptTitle);
    content.appendChild(scriptEditor);
    content.appendChild(runScriptBtn);
    content.appendChild(saveScriptBtn);
    content.appendChild(loadScriptBtn);
    content.appendChild(autoRunLabel);
    content.appendChild(cpuText);
    content.appendChild(cpuTrack);
    content.appendChild(ramText);
    content.appendChild(ramTrack);
    content.appendChild(statusText);

    root.appendChild(header);
    root.appendChild(content);
    root.appendChild(loading);

    (document.body || document.documentElement).appendChild(root);

    refs.root = root;
    refs.loading = loading;
    refs.loadingFill = loadingFill;
    refs.loadingText = loadingText;
    refs.openCloseBtn = closeBtn;
    refs.selectBtn = selectBtn;
    refs.hudCoins = hudCoins;
    refs.hudScore = hudScore;
    refs.hudLevel = hudWorld;
    refs.hudLives = hudLives;
    refs.selectedText = selectedText;
    refs.cpuText = cpuText;
    refs.ramText = ramText;
    refs.cpuBar = cpuBar;
    refs.ramBar = ramBar;
    refs.statusText = statusText;
    refs.htmlEditor = htmlEditor;
    refs.cssEditor = cssEditor;
    refs.scriptEditor = scriptEditor;
    refs.autoRunToggle = autoRunToggle;
    refs.controls = {
      color: colorInput,
      backgroundColor: bgInput,
      fontSize: sizeInput,
      fontFamily: familySelect,
      fontStyle: styleSelect,
      padding: sizeInput,
      display: displaySelect
    };

    addGameProgress(0, 0);
  }

  function loadThemeSettings() {
    loadData(CUSTOM_THEME_KEY, (savedCustom) => {
      if (savedCustom && typeof savedCustom === "object") {
        state.customTheme = { ...THEME_OPTIONS.mario, ...savedCustom };
      }

      loadData(THEME_KEY, (savedTheme) => {
        const validTheme = typeof savedTheme === "string" && (savedTheme === "custom" || THEME_OPTIONS[savedTheme]);
        applyTheme(validTheme ? savedTheme : "mario", false);
      });
    });
  }

  function setupSelectionEvents() {
    document.addEventListener("mousemove", (event) => {
      if (!state.selectMode) return;
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      document.querySelectorAll(`.${HOVER_CLASS}`).forEach((node) => node.classList.remove(HOVER_CLASS));
      if (isInsideModifierUi(target)) return;
      target.classList.add(HOVER_CLASS);
    }, true);

    document.addEventListener("click", (event) => {
      if (!state.selectMode) return;
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      if (isInsideModifierUi(target)) return;
      event.preventDefault();
      event.stopPropagation();
      document.querySelectorAll(`.${HOVER_CLASS}`).forEach((node) => node.classList.remove(HOVER_CLASS));
      setSelectedElement(target);
      toggleSelectMode();
    }, true);
  }

  function setupKeyboardEvents() {
    document.addEventListener("keydown", (event) => {
      const isMacToggle = event.metaKey && event.shiftKey && event.code === "KeyY";
      const isWinToggle = event.ctrlKey && event.shiftKey && event.code === "KeyY";
      if (isMacToggle || isWinToggle) {
        event.preventDefault();
        toggleOpen();
        return;
      }
      playKeySound();
    }, true);
  }

  function initialize() {
    buildUI();
    createThemeSettingsUI();
    loadThemeSettings();
    setupSelectionEvents();
    setupKeyboardEvents();
    updateStats();
    loadScriptSettings();
    setStatus("READY");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
