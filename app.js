(() => {
  const STORAGE_KEY = "lunch_roulette_menus_v1";
  const LANG_KEY = "lunch_roulette_lang_v1";
  const SPIN_DURATION_MS = 2000;

  const SLICE_PALETTE = [
    "#E05336",
    "#F0A52B",
    "#3B8B6F",
    "#3E7CB1",
    "#8E5B9A",
    "#D97941",
    "#2F9C95",
    "#C84B61",
  ];

  const I18N = {
    ko: {
      title: "오늘 점심 뭐 먹지?",
      subtitle: "메뉴를 추가하고 룰렛을 돌려 점심을 골라보세요",
      emptyWheel: "메뉴를 추가하면\n룰렛이 채워집니다",
      spinBtn: "돌리기",
      spinningBtn: "돌아가는 중...",
      spinHintNeedMenu: "메뉴를 1개 이상 추가해 주세요",
      spinHintReady: "버튼을 누르면 2초 동안 회전합니다",
      resultLabel: "오늘의 점심 메뉴",
      menuPanelTitle: "메뉴 목록",
      placeholder: "예: 김치찌개, 돈까스, 초밥...",
      addBtn: "추가",
      deleteBtn: "삭제",
      emptyList: "아직 등록된 메뉴가 없습니다.",
      sampleBtn: "추천 메뉴 4개 넣기",
      storageNote: "브라우저에 자동 저장됩니다",
      clearBtn: "전체 삭제",
      errEmpty: "메뉴 이름을 입력해 주세요.",
      errDuplicate: "이미 목록에 있는 메뉴입니다.",
      samples: ["김치찌개", "돈까스", "초밥", "쌀국수"],
    },
    zh: {
      title: "今天午餐吃什么？",
      subtitle: "添加菜品后点击旋转，让轮盘帮你选午餐",
      emptyWheel: "添加菜品后\n轮盘将自动生成",
      spinBtn: "旋转",
      spinningBtn: "旋转中...",
      spinHintNeedMenu: "请至少添加 1 道菜品",
      spinHintReady: "点击后轮盘将旋转 2 秒",
      resultLabel: "今日推荐午餐",
      menuPanelTitle: "菜品列表",
      placeholder: "例如：番茄炒蛋、拉面、寿司...",
      addBtn: "添加",
      deleteBtn: "删除",
      emptyList: "还没有添加任何菜品。",
      sampleBtn: "填入 4 道推荐菜",
      storageNote: "菜品已自动保存在本地浏览器",
      clearBtn: "清空列表",
      errEmpty: "请输入菜品名称。",
      errDuplicate: "该菜品已在列表中。",
      samples: ["宫保鸡丁", "牛肉拉面", "寿司", "麻辣烫"],
    },
  };

  const els = {
    appTitle: document.getElementById("app-title"),
    appSubtitle: document.getElementById("app-subtitle"),
    langBtns: document.querySelectorAll(".lang-btn"),
    canvas: document.getElementById("roulette-canvas"),
    emptyWheelOverlay: document.getElementById("wheel-empty-overlay"),
    emptyWheelText: document.getElementById("empty-wheel-text"),
    spinBtn: document.getElementById("spin-btn"),
    spinBtnText: document.getElementById("spin-btn-text"),
    spinHint: document.getElementById("spin-hint"),
    resultSpotlight: document.getElementById("result-spotlight"),
    resultLabel: document.getElementById("result-label"),
    resultColorDot: document.getElementById("result-color-dot"),
    resultDishName: document.getElementById("result-dish-name"),
    menuPanelTitle: document.getElementById("menu-panel-title"),
    menuCount: document.getElementById("menu-count"),
    menuForm: document.getElementById("menu-form"),
    menuInput: document.getElementById("menu-input"),
    addBtn: document.getElementById("add-btn"),
    formFeedback: document.getElementById("form-feedback"),
    menuList: document.getElementById("menu-list"),
    menuEmptyState: document.getElementById("menu-empty-state"),
    menuEmptyText: document.getElementById("menu-empty-text"),
    sampleBtn: document.getElementById("sample-btn"),
    storageNote: document.getElementById("storage-note"),
    clearBtn: document.getElementById("clear-btn"),
  };

  const ctx = els.canvas.getContext("2d");

  let menus = loadMenus();
  let lang = loadLang();
  let currentRotation = 0;
  let isSpinning = false;
  let lastWinnerIndex = null;
  let animFrameId = null;

  function loadMenus() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean);
    } catch {
      return [];
    }
  }

  function saveMenus() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(menus));
    } catch {
      // Ignore storage quota / privacy mode errors gracefully.
    }
  }

  function loadLang() {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === "ko" || saved === "zh") return saved;
    } catch {
      // Ignore storage read error.
    }
    return "ko";
  }

  function saveLang(nextLang) {
    try {
      localStorage.setItem(LANG_KEY, nextLang);
    } catch {
      // Ignore storage write error.
    }
  }

  function getSliceColor(index) {
    return SLICE_PALETTE[index % SLICE_PALETTE.length];
  }

  function getStrings() {
    return I18N[lang] || I18N.ko;
  }

  function applyLanguage() {
    const t = getStrings();
    document.documentElement.lang = lang;
    els.appTitle.textContent = t.title;
    els.appSubtitle.textContent = t.subtitle;
    els.emptyWheelText.innerHTML = t.emptyWheel.replace("\n", "<br>");
    els.spinBtnText.textContent = isSpinning ? t.spinningBtn : t.spinBtn;
    els.spinHint.textContent = menus.length > 0 ? t.spinHintReady : t.spinHintNeedMenu;
    els.resultLabel.textContent = t.resultLabel;
    els.menuPanelTitle.textContent = t.menuPanelTitle;
    els.menuInput.placeholder = t.placeholder;
    els.addBtn.textContent = t.addBtn;
    els.menuEmptyText.textContent = t.emptyList;
    els.sampleBtn.textContent = t.sampleBtn;
    els.storageNote.textContent = t.storageNote;
    els.clearBtn.textContent = t.clearBtn;

    els.langBtns.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.lang === lang);
    });
  }

  function resizeCanvasIfNeeded() {
    const rect = els.canvas.getBoundingClientRect();
    const cssSize = Math.max(240, Math.round(rect.width || 400));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetPx = Math.round(cssSize * dpr);

    if (els.canvas.width !== targetPx || els.canvas.height !== targetPx) {
      els.canvas.width = targetPx;
      els.canvas.height = targetPx;
    }
    return { size: targetPx, dpr };
  }

  function truncateLabel(text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let trimmed = text;
    while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
      trimmed = trimmed.slice(0, -1);
    }
    return `${trimmed}…`;
  }

  function drawWheel() {
    const { size, dpr } = resizeCanvasIfNeeded();
    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 6 * dpr;

    ctx.clearRect(0, 0, size, size);

    if (menus.length === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = "#f2ece1";
      ctx.fill();
      return;
    }

    const sliceAngle = (Math.PI * 2) / menus.length;
    const fontSize = Math.max(12, Math.min(20, Math.round(24 - menus.length * 0.9))) * dpr;
    ctx.font = `700 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", "Malgun Gothic", "Microsoft YaHei", sans-serif`;
    ctx.textBaseline = "middle";

    for (let i = 0; i < menus.length; i += 1) {
      const startAngle = currentRotation + i * sliceAngle;
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = getSliceColor(i);
      ctx.fill();

      ctx.lineWidth = 2 * dpr;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.stroke();

      // Draw dish label radially along the slice bisector.
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(startAngle + sliceAngle / 2);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "right";
      ctx.shadowColor = "rgba(0, 0, 0, 0.28)";
      ctx.shadowBlur = 4 * dpr;

      const textRadius = menus.length === 1 ? radius * 0.56 : radius * 0.84;
      const maxLabelWidth = menus.length === 1 ? radius * 0.7 : radius * 0.54;
      const label = truncateLabel(menus[i], maxLabelWidth);
      ctx.fillText(label, textRadius, 0);
      ctx.restore();
    }
  }

  function renderMenuList() {
    const t = getStrings();
    els.menuList.innerHTML = "";
    els.menuCount.textContent = String(menus.length);

    menus.forEach((name, index) => {
      const li = document.createElement("li");
      li.className = "menu-item";
      if (lastWinnerIndex === index) {
        li.classList.add("is-winner");
      }

      const main = document.createElement("div");
      main.className = "menu-item-main";

      const swatch = document.createElement("span");
      swatch.className = "menu-swatch";
      swatch.style.backgroundColor = getSliceColor(index);
      swatch.setAttribute("aria-hidden", "true");

      const label = document.createElement("span");
      label.className = "menu-name";
      label.textContent = name;
      label.title = name;

      main.append(swatch, label);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "delete-btn";
      delBtn.textContent = t.deleteBtn;
      delBtn.disabled = isSpinning;
      delBtn.setAttribute("aria-label", `${name} ${t.deleteBtn}`);
      delBtn.addEventListener("click", () => removeMenu(index));

      li.append(main, delBtn);
      els.menuList.appendChild(li);
    });

    const isEmpty = menus.length === 0;
    els.menuEmptyState.classList.toggle("is-hidden", !isEmpty);
    els.emptyWheelOverlay.classList.toggle("is-hidden", !isEmpty);
    els.clearBtn.hidden = isEmpty;
    els.clearBtn.disabled = isSpinning;
    els.spinBtn.disabled = isEmpty || isSpinning;
    els.addBtn.disabled = isSpinning;
    els.menuInput.disabled = isSpinning;
    els.spinHint.textContent = isEmpty ? t.spinHintNeedMenu : t.spinHintReady;
  }

  function hideResult() {
    lastWinnerIndex = null;
    els.resultSpotlight.classList.add("is-hidden");
    els.resultSpotlight.classList.remove("is-pop");
  }

  function showResult(index) {
    lastWinnerIndex = index;
    els.resultDishName.textContent = menus[index];
    els.resultColorDot.style.backgroundColor = getSliceColor(index);
    els.resultSpotlight.classList.remove("is-hidden", "is-pop");
    // Force reflow so the pop animation replays on consecutive spins.
    void els.resultSpotlight.offsetWidth;
    els.resultSpotlight.classList.add("is-pop");
  }

  function addMenu(rawName) {
    if (isSpinning) return;
    const t = getStrings();
    const name = rawName.trim();

    if (!name) {
      els.formFeedback.textContent = t.errEmpty;
      els.menuInput.focus();
      return;
    }

    if (menus.some((item) => item.toLowerCase() === name.toLowerCase())) {
      els.formFeedback.textContent = t.errDuplicate;
      els.menuInput.select();
      return;
    }

    els.formFeedback.textContent = "";
    menus.push(name);
    hideResult();
    saveMenus();
    renderAll();
    els.menuInput.value = "";
    els.menuInput.focus();
  }

  function removeMenu(index) {
    if (isSpinning) return;
    menus.splice(index, 1);
    els.formFeedback.textContent = "";
    hideResult();
    saveMenus();
    renderAll();
  }

  function clearMenus() {
    if (isSpinning) return;
    menus = [];
    els.formFeedback.textContent = "";
    hideResult();
    saveMenus();
    renderAll();
  }

  function fillSamples() {
    if (isSpinning) return;
    menus = [...getStrings().samples];
    els.formFeedback.textContent = "";
    hideResult();
    saveMenus();
    renderAll();
  }

  function easeOutQuart(t) {
    return 1 - Math.pow(1 - t, 4);
  }

  function spinWheel() {
    if (isSpinning || menus.length === 0) return;

    isSpinning = true;
    els.formFeedback.textContent = "";
    hideResult();
    renderAll();

    const count = menus.length;
    const sliceAngle = (Math.PI * 2) / count;
    const targetIndex = Math.floor(Math.random() * count);

    // Land inside the middle 70% of the chosen slice so the pointer never rests on a border.
    const margin = 0.15;
    const offsetInSlice = (margin + Math.random() * (1 - 2 * margin)) * sliceAngle;
    const wheelLocalAngle = targetIndex * sliceAngle + offsetInSlice;

    // 12 o'clock on canvas is 3 * PI / 2 radians.
    const pointerAngle = (Math.PI * 3) / 2;
    const twoPi = Math.PI * 2;
    const desiredMod = (((pointerAngle - wheelLocalAngle) % twoPi) + twoPi) % twoPi;
    const startMod = ((currentRotation % twoPi) + twoPi) % twoPi;
    const deltaToDesired = (desiredMod - startMod + twoPi) % twoPi;

    const fullRotations = 5 * twoPi;
    const startRotation = currentRotation;
    const targetRotation = startRotation + fullRotations + deltaToDesired;
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / SPIN_DURATION_MS, 1);
      const eased = easeOutQuart(progress);

      currentRotation = startRotation + (targetRotation - startRotation) * eased;
      drawWheel();

      if (progress < 1) {
        animFrameId = requestAnimationFrame(step);
        return;
      }

      currentRotation = targetRotation % twoPi;
      isSpinning = false;
      animFrameId = null;
      showResult(targetIndex);
      renderAll();
    }

    animFrameId = requestAnimationFrame(step);
  }

  function renderAll() {
    applyLanguage();
    renderMenuList();
    drawWheel();
  }

  els.menuForm.addEventListener("submit", (event) => {
    event.preventDefault();
    addMenu(els.menuInput.value);
  });

  els.menuInput.addEventListener("input", () => {
    if (els.formFeedback.textContent) {
      els.formFeedback.textContent = "";
    }
  });

  els.spinBtn.addEventListener("click", spinWheel);
  els.clearBtn.addEventListener("click", clearMenus);
  els.sampleBtn.addEventListener("click", fillSamples);

  els.langBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextLang = btn.dataset.lang;
      if (nextLang !== "ko" && nextLang !== "zh") return;
      lang = nextLang;
      saveLang(lang);
      renderAll();
    });
  });

  window.addEventListener("resize", () => {
    if (!animFrameId) drawWheel();
  });

  renderAll();
})();

