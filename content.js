(() => {
  const BUILD_TAG = "APOLLO_BUILD_3_3";
  const ROOT_ID = "apollo-terminal";
  const LAUNCHER_ID = "apollo-launcher";
  const SELECTED_CLASS = "apollo-target";
  const HOVER_CLASS = "apollo-hover-target";
  const PRESET_KEY = "apolloPreset";
  const SITE_PRESET_PREFIX = "apolloSitePreset:";
  const extensionStorage = globalThis.chrome && globalThis.chrome.storage && globalThis.chrome.storage.local
    ? globalThis.chrome.storage.local
    : null;

  const state = {
    panelVisible: false,
    selectMode: false,
    selectedElement: null,
    cpuLoad: 0,
    memoryMB: 0
  };

  const refs = {
    root: null,
    launcher: null,
    targetLine: null,
    cpuLine: null,
    ramLine: null,
    statusLine: null,
    controls: {},
    htmlEditor: null,
    cssEditor: null
  };

  function createElement(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (typeof text === "string") el.textContent = text;
    return el;
  }

  function getElementLabel(el) {
    if (!el || !el.tagName) return "[NONE]";
    const tag = el.tagName.toLowerCase();
    const id = el.id ? `#${el.id}` : "";
    const cls = el.className && typeof el.className === "string"
      ? `.${el.className.trim().split(/\s+/).slice(0, 2).join(".")}`
      : "";
    return `${tag}${id}${cls}`;
  }

  function parseNum(val) {
    const n = parseFloat(val);
    return Number.isNaN(n) ? 0 : n;
  }

  function rgbToHex(rgb) {
    const match = rgb && rgb.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (!match) return "#000000";
    const [r, g, b] = [match[1], match[2], match[3]].map((n) => Number(n).toString(16).padStart(2, "0"));
    return `#${r}${g}${b}`;
  }

  function setStatus(msg) {
    if (refs.statusLine) {
      refs.statusLine.textContent = `> ${msg}`;
    }
  }

  function applyStyle(prop, value) {
    if (!state.selectedElement) {
      setStatus("NO TARGET");
      return;
    }
    state.selectedElement.style[prop] = value;
    setStatus(`APPLIED ${prop.toUpperCase()}`);
    if (refs.cssEditor) {
      refs.cssEditor.value = state.selectedElement.style.cssText;
    }
  }

  function syncControlsFromSelection() {
    if (!state.selectedElement) return;
    const computed = window.getComputedStyle(state.selectedElement);
    refs.controls.color.value = rgbToHex(computed.color);
    refs.controls.backgroundColor.value = rgbToHex(computed.backgroundColor);
    refs.controls.fontSize.value = String(Math.round(parseNum(computed.fontSize)));
    refs.controls.fontFamily.value = computed.fontFamily.split(",")[0].replace(/"/g, "").trim();
    refs.controls.fontStyle.value = computed.fontStyle;
    refs.controls.fontWeight.value = String(parseNum(computed.fontWeight) || 400);
    refs.controls.padding.value = String(Math.round(parseNum(computed.paddingTop)));
    refs.controls.display.value = computed.display;
    refs.htmlEditor.value = state.selectedElement.innerHTML;
    refs.cssEditor.value = state.selectedElement.style.cssText;
  }

  function setSelectedElement(el) {
    if (state.selectedElement) {
      state.selectedElement.classList.remove(SELECTED_CLASS);
    }
    state.selectedElement = el;
    if (state.selectedElement) {
      state.selectedElement.classList.add(SELECTED_CLASS);
    }
    refs.targetLine.textContent = `TARGET: ${getElementLabel(el)}`;
    syncControlsFromSelection();
    setStatus("TARGET LOCKED");
  }

  function toggleSelectMode() {
    state.selectMode = !state.selectMode;
    document.body.style.cursor = state.selectMode ? "crosshair" : "";
    setStatus(state.selectMode ? "SCAN MODE ON" : "SCAN MODE OFF");
  }

  function serializePreset() {
    return {
      color: refs.controls.color.value,
      backgroundColor: refs.controls.backgroundColor.value,
      fontSize: `${refs.controls.fontSize.value}px`,
      fontFamily: refs.controls.fontFamily.value,
      fontStyle: refs.controls.fontStyle.value,
      fontWeight: refs.controls.fontWeight.value,
      padding: `${refs.controls.padding.value}px`,
      display: refs.controls.display.value
    };
  }

  function applyPreset(preset) {
    if (!state.selectedElement || !preset) {
      setStatus("PRESET FAILED");
      return;
    }
    Object.entries(preset).forEach(([prop, value]) => {
      state.selectedElement.style[prop] = value;
    });
    syncControlsFromSelection();
    setStatus("PRESET LOADED");
  }

  function savePreset(key, preset) {
    if (extensionStorage) {
      extensionStorage.set({ [key]: preset });
    } else {
      localStorage.setItem(key, JSON.stringify(preset));
    }
    setStatus("PRESET SAVED");
  }

  function loadPreset(key, callback) {
    if (extensionStorage) {
      extensionStorage.get([key], (res) => callback(res[key] || null));
      return;
    }
    try {
      callback(JSON.parse(localStorage.getItem(key) || "null"));
    } catch {
      callback(null);
    }
  }

  function getSitePresetKey() {
    return `${SITE_PRESET_PREFIX}${location.hostname}`;
  }

  function setupMonitoring() {
    let lastTick = performance.now();
    setInterval(() => {
      const now = performance.now();
      const drift = Math.max(0, now - lastTick - 1000);
      state.cpuLoad = Math.min(100, Math.round((drift / 1000) * 100));
      refs.cpuLine.textContent = `CPU: ${state.cpuLoad}%`;
      lastTick = now;
      if (performance.memory && performance.memory.usedJSHeapSize) {
        state.memoryMB = Math.round(performance.memory.usedJSHeapSize / 1024 / 1024);
        refs.ramLine.textContent = `RAM: ${state.memoryMB}MB`;
      } else {
        refs.ramLine.textContent = "RAM: N/A";
      }
    }, 1000);
  }

  function buildControlRow(label, input) {
    const row = createElement("div", "apollo-row");
    row.appendChild(createElement("label", "apollo-label", label));
    row.appendChild(input);
    return row;
  }

  function buildUI() {
    if (document.getElementById(ROOT_ID)) return;

    const root = createElement("div", "apollo-root");
    root.id = ROOT_ID;

    const shell = createElement("div", "apollo-gb-shell");
    const speaker = createElement("div", "apollo-gb-speaker", "\\\\\\\\\\");
    const badge = createElement("div", "apollo-gb-badge", "APOLLO GAME LAB");
    const screenFrame = createElement("div", "apollo-gb-screen-frame");
    const panel = createElement("div", "apollo-panel");

    const topLine = createElement("div", "apollo-text", `SYSTEM: ONLINE ${BUILD_TAG}`);
    const targetLine = createElement("div", "apollo-text", "TARGET: [NONE]");
    const cpuLine = createElement("div", "apollo-text", "CPU: 0%");
    const ramLine = createElement("div", "apollo-text", "RAM: 0MB");
    panel.appendChild(topLine);
    panel.appendChild(targetLine);
    panel.appendChild(cpuLine);
    panel.appendChild(ramLine);
    panel.appendChild(createElement("div", "apollo-sep"));

    const scanBtn = createElement("button", "apollo-btn", "SELECT TARGET");
    scanBtn.type = "button";
    scanBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleSelectMode();
    });

    const colorInput = createElement("input", "apollo-input");
    colorInput.type = "color";
    colorInput.value = "#ffbf00";
    colorInput.addEventListener("input", () => applyStyle("color", colorInput.value));

    const bgInput = createElement("input", "apollo-input");
    bgInput.type = "color";
    bgInput.value = "#000000";
    bgInput.addEventListener("input", () => applyStyle("backgroundColor", bgInput.value));

    const fontSizeInput = createElement("input", "apollo-input");
    fontSizeInput.type = "range";
    fontSizeInput.min = "8";
    fontSizeInput.max = "96";
    fontSizeInput.value = "16";
    fontSizeInput.addEventListener("input", () => applyStyle("fontSize", `${fontSizeInput.value}px`));

    const fontFamilySelect = createElement("select", "apollo-input");
    ["Courier New", "IBM Plex Mono", "Lucida Console", "monospace", "Arial", "Times New Roman"].forEach((name) => {
      const opt = createElement("option");
      opt.value = name;
      opt.textContent = name.toUpperCase();
      fontFamilySelect.appendChild(opt);
    });
    fontFamilySelect.addEventListener("change", () => applyStyle("fontFamily", fontFamilySelect.value));

    const fontStyleSelect = createElement("select", "apollo-input");
    ["normal", "italic", "oblique"].forEach((style) => {
      const opt = createElement("option");
      opt.value = style;
      opt.textContent = style.toUpperCase();
      fontStyleSelect.appendChild(opt);
    });
    fontStyleSelect.addEventListener("change", () => applyStyle("fontStyle", fontStyleSelect.value));

    const fontWeightInput = createElement("input", "apollo-input");
    fontWeightInput.type = "range";
    fontWeightInput.min = "100";
    fontWeightInput.max = "900";
    fontWeightInput.step = "100";
    fontWeightInput.value = "400";
    fontWeightInput.addEventListener("input", () => applyStyle("fontWeight", fontWeightInput.value));

    const paddingInput = createElement("input", "apollo-input");
    paddingInput.type = "range";
    paddingInput.min = "0";
    paddingInput.max = "120";
    paddingInput.value = "0";
    paddingInput.addEventListener("input", () => applyStyle("padding", `${paddingInput.value}px`));

    const displaySelect = createElement("select", "apollo-input");
    ["block", "inline", "inline-block", "flex", "grid", "none"].forEach((value) => {
      const opt = createElement("option");
      opt.value = value;
      opt.textContent = value.toUpperCase();
      displaySelect.appendChild(opt);
    });
    displaySelect.addEventListener("change", () => applyStyle("display", displaySelect.value));

    const controlsGrid = createElement("div", "apollo-grid");
    controlsGrid.appendChild(buildControlRow("TEXT COLOR", colorInput));
    controlsGrid.appendChild(buildControlRow("BACKGROUND", bgInput));
    controlsGrid.appendChild(buildControlRow("FONT SIZE", fontSizeInput));
    controlsGrid.appendChild(buildControlRow("FONT FAMILY", fontFamilySelect));
    controlsGrid.appendChild(buildControlRow("FONT STYLE", fontStyleSelect));
    controlsGrid.appendChild(buildControlRow("FONT WEIGHT", fontWeightInput));
    controlsGrid.appendChild(buildControlRow("PADDING", paddingInput));
    controlsGrid.appendChild(buildControlRow("DISPLAY", displaySelect));

    const actionBox = createElement("div", "apollo-actions");
    const saveGlobalBtn = createElement("button", "apollo-btn", "SAVE GLOBAL");
    saveGlobalBtn.type = "button";
    saveGlobalBtn.addEventListener("click", () => savePreset(PRESET_KEY, serializePreset()));

    const loadGlobalBtn = createElement("button", "apollo-btn", "LOAD GLOBAL");
    loadGlobalBtn.type = "button";
    loadGlobalBtn.addEventListener("click", () => loadPreset(PRESET_KEY, (preset) => applyPreset(preset)));

    const saveSiteBtn = createElement("button", "apollo-btn", "SAVE SITE");
    saveSiteBtn.type = "button";
    saveSiteBtn.addEventListener("click", () => savePreset(getSitePresetKey(), serializePreset()));

    const loadSiteBtn = createElement("button", "apollo-btn", "LOAD SITE");
    loadSiteBtn.type = "button";
    loadSiteBtn.addEventListener("click", () => loadPreset(getSitePresetKey(), (preset) => applyPreset(preset)));

    actionBox.appendChild(saveGlobalBtn);
    actionBox.appendChild(loadGlobalBtn);
    actionBox.appendChild(saveSiteBtn);
    actionBox.appendChild(loadSiteBtn);

    const sourceTitle = createElement("div", "apollo-label apollo-source-title", "SOURCE EDIT");
    const htmlEditor = createElement("textarea", "apollo-source");
    htmlEditor.placeholder = "EDIT TARGET HTML";

    const cssEditor = createElement("textarea", "apollo-source");
    cssEditor.placeholder = "EDIT INLINE CSS";

    const applyHtmlBtn = createElement("button", "apollo-btn", "APPLY HTML");
    applyHtmlBtn.type = "button";
    applyHtmlBtn.addEventListener("click", () => {
      if (!state.selectedElement) {
        setStatus("NO TARGET");
        return;
      }
      state.selectedElement.innerHTML = htmlEditor.value;
      setStatus("HTML UPDATED");
    });

    const applyCssBtn = createElement("button", "apollo-btn", "APPLY CSS");
    applyCssBtn.type = "button";
    applyCssBtn.addEventListener("click", () => {
      if (!state.selectedElement) {
        setStatus("NO TARGET");
        return;
      }
      state.selectedElement.style.cssText = cssEditor.value;
      syncControlsFromSelection();
      setStatus("CSS UPDATED");
    });

    const statusLine = createElement("div", "apollo-status", "> READY");

    panel.appendChild(scanBtn);
    panel.appendChild(controlsGrid);
    panel.appendChild(actionBox);
    panel.appendChild(sourceTitle);
    panel.appendChild(htmlEditor);
    panel.appendChild(cssEditor);
    panel.appendChild(applyHtmlBtn);
    panel.appendChild(applyCssBtn);
    panel.appendChild(statusLine);

    screenFrame.appendChild(panel);
    shell.appendChild(screenFrame);
    shell.appendChild(badge);
    shell.appendChild(speaker);
    root.appendChild(shell);

    (document.body || document.documentElement).appendChild(root);

    let launcher = document.getElementById(LAUNCHER_ID);
    if (!launcher) {
      launcher = createElement("button", "apollo-launcher", "AP");
      launcher.id = LAUNCHER_ID;
      launcher.type = "button";
      launcher.title = "Open Apollo UI";
      launcher.addEventListener("click", () => togglePanel());
      (document.body || document.documentElement).appendChild(launcher);
    }

    refs.root = root;
    refs.launcher = launcher;
    refs.targetLine = targetLine;
    refs.cpuLine = cpuLine;
    refs.ramLine = ramLine;
    refs.statusLine = statusLine;
    refs.htmlEditor = htmlEditor;
    refs.cssEditor = cssEditor;
    refs.controls = {
      color: colorInput,
      backgroundColor: bgInput,
      fontSize: fontSizeInput,
      fontFamily: fontFamilySelect,
      fontStyle: fontStyleSelect,
      fontWeight: fontWeightInput,
      padding: paddingInput,
      display: displaySelect
    };
  }

  function togglePanel() {
    state.panelVisible = !state.panelVisible;
    refs.root.hidden = !state.panelVisible;
    refs.launcher.hidden = state.panelVisible;
    setStatus(state.panelVisible ? "CONSOLE OPEN" : "CONSOLE CLOSED");
  }

  function setupSelectionHandler() {
    document.addEventListener("mousemove", (event) => {
      if (!state.selectMode) {
        return;
      }
      const target = event.target;
      if (!(target instanceof HTMLElement)) {
        return;
      }
      document.querySelectorAll(`.${HOVER_CLASS}`).forEach((node) => node.classList.remove(HOVER_CLASS));
      if (refs.root.contains(target) || refs.launcher.contains(target)) {
        return;
      }
      target.classList.add(HOVER_CLASS);
    }, true);

    document.addEventListener("click", (event) => {
      if (!state.selectMode) {
        return;
      }
      const target = event.target;
      if (!(target instanceof HTMLElement)) {
        return;
      }
      if (refs.root.contains(target) || refs.launcher.contains(target)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      document.querySelectorAll(`.${HOVER_CLASS}`).forEach((node) => node.classList.remove(HOVER_CLASS));
      setSelectedElement(target);
      state.selectMode = false;
      document.body.style.cursor = "";
      setStatus("SCAN MODE OFF");
    }, true);
  }

  function setupKeyboardShortcuts() {
    document.addEventListener("keydown", (event) => {
      const isMacToggle = event.metaKey && event.shiftKey && event.code === "KeyY";
      const isWinToggle = event.ctrlKey && event.shiftKey && event.code === "KeyY";
      if (isMacToggle || isWinToggle) {
        event.preventDefault();
        togglePanel();
      }
    }, true);
  }

  function initialize() {
    console.info("Apollo UI loaded", BUILD_TAG, extensionStorage ? "ext-storage" : "local-storage");
    buildUI();
    refs.root.hidden = true;
    refs.launcher.hidden = false;
    setupSelectionHandler();
    setupKeyboardShortcuts();
    setupMonitoring();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
