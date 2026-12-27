/* ====================================================================
 *  AzusaWebList — 渲染 & 交互
 * ==================================================================== */
(function () {
  const navEl       = document.getElementById("nav");
  const contentEl   = document.getElementById("content");
  const searchInput = document.getElementById("searchInput");
  const searchClear = document.getElementById("searchClear");
  const enginesEl   = document.getElementById("engines");
  const resultInfo  = document.getElementById("resultInfo");
  const heroTitle   = document.getElementById("heroTitle");
  const heroSubtitle= document.getElementById("heroSubtitle");
  const pageBg      = document.getElementById("pageBg");
  const heroTags    = document.getElementById("heroTags");
  const greetingEl  = document.getElementById("greeting");
  const clockEl     = document.getElementById("clock");
  const heroMeta    = document.getElementById("heroMeta");
  const wpShuffle   = document.getElementById("wpShuffle");
  const uptimeEl    = document.getElementById("uptime");
  const sidebar     = document.getElementById("sidebar");
  const sidebarMask = document.getElementById("sidebarMask");
  const toggleBtn   = document.getElementById("sidebarToggle");
  const backTop     = document.getElementById("backToTop");
  const ctxMenu     = document.getElementById("ctxMenu");
  const helpModal   = document.getElementById("helpModal");
  const helpClose   = document.getElementById("helpClose");

  const cfg = window.SITE_CONFIG || {};
  const state = { onlyFavorites: false, activeCat: null, engine: "local" };
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const favoritesOnly = document.getElementById("favoritesOnly");
  const savedStars = catalog.read("azusa.favorites", []);
  const favorites = new Set(Array.isArray(savedStars) ? savedStars : []);
  let matches = [];

  // 点击次数统计
  const HITS_KEY = "azusa.hits";
  function getHits() {
    const hits = catalog.read(HITS_KEY, {});
    return hits && typeof hits === "object" && !Array.isArray(hits) ? hits : {};
  }
  function bumpHit(url) {
    const h = getHits();
    h[url] = (h[url] || 0) + 1;
    try { localStorage.setItem(HITS_KEY, JSON.stringify(h)); }
    catch { /* 不影响跳转 */ }
  }

  // ====================================================================
  //  外观
  // ====================================================================
  function applyVisualConfig() {
    const root = document.documentElement;
    if (cfg.themeColor) {
      root.style.setProperty("--primary", cfg.themeColor);
      root.style.setProperty("--primary-2", lighten(cfg.themeColor, 0.15));
      root.style.setProperty("--primary-rgb", hexToRgb(cfg.themeColor));
    }
    root.setAttribute("data-density", cfg.density || "normal");
    root.setAttribute("data-anim",    cfg.enableAnimations === false ? "off" : "on");
    root.setAttribute("data-glass",   cfg.glassmorphism === false ? "off" : "on");

    if (cfg.showClock === false && cfg.showGreeting === false) {
      heroMeta.style.display = "none";
    }
  }

  // ====================================================================
  //  壁纸
  // ====================================================================
  function initWallpaper() {
    const list = Array.isArray(cfg.wallpapers) ? cfg.wallpapers : [];
    const mode = cfg.wallpaperMode || "rotate";

    if (mode === "off" || list.length === 0) {
      document.documentElement.setAttribute("data-has-wp", "off");
      pageBg.classList.add("fallback");
      wpShuffle.style.display = "none";
      return;
    }
    document.documentElement.setAttribute("data-has-wp", "on");

    let idx = mode === "static" ? 0 : Math.floor(Math.random() * list.length);
    let pending;
    function load() {
      const img = new Image();
      pending = img;
      img.decoding = "async";
      img.onload = () => {
        if (pending !== img) return;
        pageBg.classList.remove("fallback");
        pageBg.style.backgroundImage = `url("${img.src}")`;
      };
      // 失败时保留渐变或上一张已成功加载的壁纸。
      img.src = wallpaperUrl(list[idx]);
    }
    function next() {
      idx = (idx + 1) % list.length;
      load();
    }
    wpShuffle.hidden = list.length < 2;
    wpShuffle.addEventListener("click", next);
    if (!navigator.connection?.saveData) load();
    if (list.length > 1 && mode === "rotate" && cfg.wallpaperInterval > 0 && cfg.enableAnimations !== false) {
      setInterval(() => {
        if (!document.hidden && !reduceMotion.matches && !navigator.connection?.saveData) next();
      }, Math.max(5, cfg.wallpaperInterval) * 1000);
    }
  }

  function wallpaperUrl(src) {
    if (!/^https?:\/\//i.test(src)) return src;
    const url = new URL(src);
    if (url.hostname !== "images.unsplash.com" || url.searchParams.has("s")) return src;
    const params = url.searchParams;
    const maxWidth = Number(params.get("w")) || 1920;
    const size = innerWidth <= 600 ? [800, 1440] : innerWidth <= 1200 ? [1280, 960] : [1920, 1200];
    if (!params.has("h") && !params.has("fit")) {
      params.set("w", Math.min(maxWidth, size[0]));
      params.set("h", Math.round(size[1] * Math.min(1, maxWidth / size[0])));
      params.set("fit", "crop");
    }
    if (!params.has("fm")) params.set("auto", "format");
    params.set("q", Math.min(Number(params.get("q")) || 70, 70));
    return url.href;
  }

  // ====================================================================
  //  时钟 + 问候语
  // ====================================================================
  function initClockGreeting() {
    if (cfg.showClock !== false) {
      const tick = () => {
        const d = new Date();
        const hh = String(d.getHours()).padStart(2, "0");
        const mm = String(d.getMinutes()).padStart(2, "0");
        clockEl.textContent = `🕐 ${hh}:${mm}`;
      };
      tick(); setInterval(tick, 30000);
    } else {
      clockEl.style.display = "none";
    }
    if (cfg.showGreeting !== false) {
      const h = new Date().getHours();
      let g = "晚上好";
      if (h < 6)        g = "凌晨好";
      else if (h < 11)  g = "早上好";
      else if (h < 13)  g = "中午好";
      else if (h < 18)  g = "下午好";
      greetingEl.textContent = "👋 " + g;
    } else {
      greetingEl.style.display = "none";
    }
  }

  // ====================================================================
  //  顶部按钮
  // ====================================================================
  function renderHeroButtons() {
    const btns = Array.isArray(cfg.heroButtons) ? cfg.heroButtons : [];
    heroTags.innerHTML = btns.map((b, i) => {
      const label = `${b.icon || ""} ${b.label || ""}`.trim();
      const href = b.action === "url" ? (b.url || "#") : "#";
      const target = b.action === "url" && /^https?:\/\//.test(b.url || "") ? "_blank" : "";
      return `<a class="tag" href="${escapeAttr(href)}" data-i="${i}" ${target ? `target="${target}" rel="noopener"` : ""}>${escapeHtml(label)}</a>`;
    }).join("");
    heroTags.querySelectorAll(".tag").forEach(a => {
      a.addEventListener("click", e => {
        const i = +a.dataset.i;
        const b = btns[i];
        if (!b) return;
        if (b.action === "url") return;
        e.preventDefault();
        runAction(b.action);
      });
    });
  }

  function runAction(action) {
    switch (action) {
      case "random": openRandom(); break;
      case "theme": toggleTheme(); break;
      case "shuffle-wp": wpShuffle?.click(); break;
      case "scroll-top": window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "instant" : "smooth" }); break;
      case "search-focus": searchInput?.focus(); break;
      case "petals-burst": petalBurst(); break;
    }
  }
  function openRandom() {
    if (!matches.length) return toast("当前没有可打开的网站");
    const pick = matches[Math.floor(Math.random() * matches.length)];
    if (pick?.url) {
      bumpHit(pick.url);
      window.open(pick.url, "_blank", "noopener");
      toast(`随机打开：${pick.name}`);
    }
  }

  // ====================================================================
  //  分类与收藏
  // 卡片与搜索索引只创建一次。筛选时只切换可见性，排序时移动原节点。
  function buildCatalog() {
    const fragment = document.createDocumentFragment();
    const categories = window.CATEGORIES.map(cat => {
      const icon = escapeHtml(cat.icon || "📁");
      const name = escapeHtml(cat.name);
      const nav = document.createElement("button");
      nav.className = "nav-item";
      nav.dataset.cat = cat.id;
      nav.innerHTML = `<span class="nav-icon">${icon}</span><span>${name}</span><span class="nav-count"></span>`;
      nav.addEventListener("click", () => jumpTo(cat.id));
      navEl.append(nav);

      const section = document.createElement("section");
      section.className = "category";
      section.id = "cat-" + cat.id;
      section.innerHTML = `
        <h2 class="category-title">
          <span class="icon-bubble">${icon}</span>
          <span>${name}</span>
          <span class="category-count"></span>
        </h2>
        <div class="grid"></div>`;
      const grid = section.querySelector(".grid");
      const entries = cat.sites.map((site, index) => {
        const card = createCard(site, cat.id);
        grid.append(card);
        const text = [site.name, site.desc, site.url, cat.name].join(" ").toLowerCase();
        return { site, card, text, index };
      });
      fragment.append(section);
      return { section, grid, entries, nav, count: section.querySelector(".category-count"),
        badge: nav.querySelector(".nav-count") };
    });
    contentEl.append(fragment);
    return categories;
  }

  function createCard(site, cat) {
    const card = document.createElement("div");
    card.className = "card";
    const link = document.createElement("a");
    link.className = "card-link";
    link.href = site.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.title = [site.name, site.desc, site.url].filter(Boolean).join("\n");
    Object.assign(link.dataset, { url: site.url, name: site.name, cat });
    link.innerHTML = `<span class="card-icon"></span>
      <span class="card-body">
        <span class="card-title">${escapeHtml(site.name)}</span>
        <span class="card-desc">${escapeHtml(site.desc || hostOf(site.url))}</span>
      </span>`;
    const icon = link.firstElementChild;
    icon.setAttribute("aria-hidden", "true");
    if (site.color) icon.style.backgroundColor = site.color;
    if (catalog.isWebUrl(site.icon)) {
      const img = new Image();
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.onerror = () => { icon.textContent = faviconFallback(site.url); };
      img.src = site.icon;
      icon.append(img);
    } else {
      icon.textContent = site.icon || faviconFallback(site.url);
    }
    const star = document.createElement("button");
    star.className = "star";
    star.dataset.url = site.url;
    star.setAttribute("aria-label", "收藏 " + site.name);
    updateStar(star);
    card.append(link, star);
    return card;
  }

  function updateStar(btn) {
    const saved = favorites.has(btn.dataset.url);
    btn.setAttribute("aria-pressed", String(saved));
    btn.title = saved ? "取消收藏" : "加入收藏";
    btn.textContent = saved ? "★" : "☆";
  }

  contentEl.addEventListener("click", e => {
    const link = e.target.closest(".card-link");
    if (link) return bumpHit(link.dataset.url);
    const btn = e.target.closest(".star");
    if (!btn) return;
    const url = btn.dataset.url;
    if (favorites.has(url)) favorites.delete(url);
    else favorites.add(url);
    try {
      localStorage.setItem("azusa.favorites", JSON.stringify([...favorites]));
    } catch { toast("无法保存收藏，仅在当前页面有效"); }
    contentEl.querySelectorAll(".star").forEach(star => {
      if (star.dataset.url === url) updateStar(star);
    });
    renderContent();
  });
  contentEl.addEventListener("contextmenu", e => {
    const link = e.target.closest(".card-link");
    if (!link) return;
    e.preventDefault();
    showContextMenu(e.clientX, e.clientY, link.dataset);
  });

  function renderContent() {
    const query = state.engine === "local" ? searchInput.value.trim() : "";
    const terms = query.toLowerCase().split(/\s+/);
    searchClear.hidden = !searchInput.value;
    matches = [];
    for (const group of groups) {
      let count = 0;
      for (const { site, card, text } of group.entries) {
        const show = (!state.onlyFavorites || favorites.has(site.url)) &&
          (!query || terms.every(term => text.includes(term)));
        if (card.hidden !== !show) card.hidden = !show;
        if (show) {
          matches.push(site);
          count++;
        }
      }
      if (group.visibleCount === count) continue;
      group.visibleCount = count;
      group.section.hidden = !count;
      group.nav.hidden = !count;
      group.count.textContent = "· " + count;
      group.badge.textContent = count;
    }
    const total = matches.length;
    resultInfo.textContent = query ? `共找到 ${total} 个匹配结果` :
      state.onlyFavorites ? `已收藏 ${total} 个网站` : `共收录 ${groups.length} 个分类 · ${total} 个网站`;
    document.getElementById("empty").hidden = total > 0;
    if (!total) {
      document.getElementById("emptyMessage").textContent = query
        ? `没有找到与「${query}」相关的网站` : state.onlyFavorites
          ? "点击网站旁的 ☆ 加入收藏" : "暂无网站";
      document.getElementById("emptySearchExt").hidden = !query;
    }
    favoritesOnly.setAttribute("aria-pressed", String(state.onlyFavorites));
    favoritesOnly.classList.toggle("active", state.onlyFavorites);
    scheduleNavUpdate();
  }

  function jumpTo(id, smooth = true) {
    const target = document.getElementById("cat-" + id);
    if (!target || target.hidden) return;
    target.scrollIntoView({ behavior: smooth && !reduceMotion.matches ? "smooth" : "instant" });
    if (smooth) history.replaceState(null, "", "#" + encodeURIComponent(id));
    closeSidebar();
  }

  function restoreFromHash() {
    try { jumpTo(decodeURIComponent(location.hash.slice(1)), false); }
    catch { /* 忽略不完整的 URL 编码 */ }
  }

  let navFrame;
  function scheduleNavUpdate() {
    if (navFrame) return;
    navFrame = requestAnimationFrame(() => {
      navFrame = null;
      const visible = groups.filter(g => !g.section.hidden);
      const atBottom = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
      let active = visible[0];
      for (const group of visible) {
        if (!atBottom && group.section.getBoundingClientRect().top > 80) break;
        active = group;
      }
      backTop.classList.toggle("show", scrollY > 300);
      if (state.activeCat === active) return;
      state.activeCat?.nav.classList.remove("active");
      state.activeCat?.nav.removeAttribute("aria-current");
      active?.nav.classList.add("active");
      active?.nav.setAttribute("aria-current", "location");
      state.activeCat = active;
    });
  }

  function faviconFallback(url) {
    // 没有 emoji 图标时回退到一个字母气泡
    try {
      const h = new URL(url).hostname.replace(/^www\./, "");
      return h[0]?.toUpperCase() || "🌐";
    } catch { return "🌐"; }
  }
  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ""); }
    catch { return ""; }
  }

  // ====================================================================
  //  搜索
  // ====================================================================
  searchInput.addEventListener("input", e => {
    searchClear.hidden = !searchInput.value;
    if (!e.isComposing && state.engine === "local") renderContent();
  });
  searchInput.addEventListener("compositionend", renderContent);

  function clearSearch() {
    searchInput.value = "";
    renderContent();
    searchInput.focus();
  }
  searchClear.addEventListener("click", clearSearch);
  favoritesOnly.addEventListener("click", () => {
    state.onlyFavorites = !state.onlyFavorites;
    renderContent();
  });
  document.getElementById("resetFilters").addEventListener("click", () => {
    state.onlyFavorites = false;
    clearSearch();
  });
  document.getElementById("emptySearchExt").addEventListener("click", () => {
    window.open(engineUrl("google", searchInput.value.trim()), "_blank", "noopener");
  });
  searchInput.addEventListener("keydown", e => {
    if (e.key !== "Enter" || e.isComposing || e.keyCode === 229) return;
    const q = searchInput.value.trim();
    if (!q) return;
    if (state.engine === "local") {
      if (!matches.length) return;
      bumpHit(matches[0].url);
      window.open(matches[0].url, "_blank", "noopener");
    } else {
      window.open(engineUrl(state.engine, q), "_blank", "noopener");
    }
  });

  const tip = document.getElementById("searchTip");
  const localTip = [...tip.childNodes];
  const localPlaceholder = searchInput.placeholder;
  enginesEl.addEventListener("click", e => {
    const btn = e.target.closest(".engine-btn");
    if (!btn) return;
    enginesEl.querySelectorAll(".engine-btn").forEach(b => {
      b.classList.toggle("active", b === btn);
      b.setAttribute("aria-pressed", String(b === btn));
    });
    state.engine = btn.dataset.engine;
    const local = state.engine === "local";
    searchInput.placeholder = local ? localPlaceholder : "使用 " + btn.title + " 搜索…";
    if (local) tip.replaceChildren(...localTip);
    else tip.textContent = "按回车使用 " + btn.title + " 搜索";
    renderContent();
    searchInput.focus();
  });

  function engineUrl(engine, q) {
    const e = encodeURIComponent(q);
    return {
      local:  null,
      google: `https://www.google.com/search?q=${e}`,
      bing:   `https://www.bing.com/search?q=${e}`,
      baidu:  `https://www.baidu.com/s?wd=${e}`,
      ddg:    `https://duckduckgo.com/?q=${e}`,
    }[engine] || null;
  }

  // ====================================================================
  //  排序 chip
  // ====================================================================
  let collator;
  const sortButtons = document.querySelectorAll("[data-sort]");
  function sortCards(sort) {
    if (sort === "name") collator ??= new Intl.Collator("zh", { numeric: true });
    sortButtons.forEach(btn => {
      btn.classList.toggle("active", btn.dataset.sort === sort);
      btn.setAttribute("aria-pressed", String(btn.dataset.sort === sort));
    });
    const hits = sort === "popular" ? getHits() : {};
    for (const { entries, grid } of groups) {
      entries.sort((a, b) => {
        if (sort === "name") return collator.compare(a.site.name, b.site.name) || a.index - b.index;
        if (sort === "popular") return (hits[b.site.url] || 0) - (hits[a.site.url] || 0) || a.index - b.index;
        return a.index - b.index;
      });
      grid.replaceChildren(...entries.map(e => e.card));
    }
    renderContent();
  }
  sortButtons.forEach(btn => btn.addEventListener("click", () => {
    sortCards(btn.dataset.sort);
    try { localStorage.setItem("azusa.sort", JSON.stringify(btn.dataset.sort)); }
    catch { /* 本页排序仍有效 */ }
  }));

  toggleBtn.addEventListener("click", () => {
    if (sidebar.classList.contains("open")) closeSidebar();
    else {
      sidebar.classList.add("open");
      sidebarMask.classList.add("show");
      toggleBtn.setAttribute("aria-expanded", "true");
    }
  });
  sidebarMask.addEventListener("click", closeSidebar);
  sidebar.querySelector(".corner-about").addEventListener("click", closeSidebar);
  function closeSidebar() {
    sidebar.classList.remove("open");
    sidebarMask.classList.remove("show");
    toggleBtn.setAttribute("aria-expanded", "false");
  }
  window.addEventListener("scroll", scheduleNavUpdate, { passive: true });
  window.addEventListener("resize", scheduleNavUpdate);
  window.addEventListener("hashchange", restoreFromHash);
  backTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "instant" : "smooth" }));

  // ====================================================================
  //  右键菜单
  // ====================================================================
  let ctxTarget = null;

  function initContextMenu() {
    document.addEventListener("click", () => hideContextMenu());
    window.addEventListener("scroll", () => hideContextMenu(), { passive: true });
    document.addEventListener("keydown", e => { if (e.key === "Escape") hideContextMenu(); });
    ctxMenu.addEventListener("click", e => {
      const btn = e.target.closest("button[data-act]");
      if (!btn || !ctxTarget) return;
      const act = btn.dataset.act;
      const t = ctxTarget;
      if (act === "open" || act === "open-self") bumpHit(t.url);
      if (act === "open")        window.open(t.url, "_blank", "noopener");
      else if (act === "open-self") location.href = t.url;
      else if (act === "copy")   copyText(t.url, "已复制链接");
      else if (act === "copy-name") copyText(t.name, "已复制名称");
      else if (act === "edit")   location.href = "admin.html#edit-" + encodeURIComponent(t.cat) + "/" + encodeURIComponent(t.url);
      hideContextMenu();
    });
  }

  function showContextMenu(x, y, data) {
    ctxTarget = data;
    ctxMenu.hidden = false;
    // 防止超出视口
    const rect = ctxMenu.getBoundingClientRect();
    const W = window.innerWidth, H = window.innerHeight;
    if (x + rect.width  > W) x = W - rect.width  - 8;
    if (y + rect.height > H) y = H - rect.height - 8;
    ctxMenu.style.left = x + "px";
    ctxMenu.style.top  = y + "px";
  }
  function hideContextMenu() {
    ctxMenu.hidden = true;
    ctxTarget = null;
  }

  // ====================================================================
  //  快捷键
  // ====================================================================
  let gPressed = 0;
  function initShortcuts() {
    document.addEventListener("keydown", e => {
      if (e.isComposing) return;
      if (e.key === "Escape" && sidebar.classList.contains("open")) {
        closeSidebar();
        toggleBtn.focus();
        return;
      }
      if (!helpModal.hidden && e.key !== "Escape" && e.key !== "?") return;
      // 输入框中只处理少量
      const inInput = ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName);
      if (inInput) {
        if (e.key === "Escape" && document.activeElement === searchInput) {
          clearSearch();
          searchInput.blur();
        }
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // Help: ? (即 shift+/)
      if (e.key === "?" || (e.shiftKey && e.key === "/")) {
        e.preventDefault();
        helpModal.hidden = !helpModal.hidden;
        return;
      }
      if (e.key === "Escape") {
        helpModal.hidden = true;
        hideContextMenu();
        return;
      }

      // 单字符
      switch (e.key) {
        case "/":
          e.preventDefault();
          searchInput.focus();
          break;
        case "r": openRandom(); break;
        case "w": wpShuffle?.click(); break;
        case "d": toggleTheme(); break;
        case "s": petalBurst(); break;
        case "g":
          gPressed = Date.now();
          break;
        case "t":
          if (Date.now() - gPressed < 800) {
            window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "instant" : "smooth" });
            gPressed = 0;
          }
          break;
        case "a":
          if (Date.now() - gPressed < 800) {
            location.href = "admin.html";
            gPressed = 0;
          }
          break;
      }
    });

    helpClose?.addEventListener("click", () => helpModal.hidden = true);
    helpModal?.addEventListener("click", e => {
      if (e.target === helpModal) helpModal.hidden = true;
    });
  }

  // ====================================================================
  //  主题
  // ====================================================================
  function initTheme() {
    let saved;
    try { saved = localStorage.getItem("theme"); } catch {}
    const prefer = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", saved || prefer);
  }
  function toggleTheme() {
    const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", cur);
    try { localStorage.setItem("theme", cur); } catch {}
    toast(cur === "dark" ? "🌙 已切换到深色模式" : "☀️ 已切换到浅色模式");
  }

  // ====================================================================
  //  运行天数
  // ====================================================================
  function renderUptime() {
    const start = cfg.startDate;
    if (!start || !uptimeEl) return;
    const update = () => {
      const diff = Date.now() - new Date(start).getTime();
      if (diff < 0) return;
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      uptimeEl.textContent = `已稳定运行 ${d} 天 ${h} 时 ${m} 分`;
    };
    update();
    setInterval(update, 60000);
  }

  // ====================================================================
  //  Toast
  // ====================================================================
  let toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "app-toast";
      toastEl.setAttribute("role", "status");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  function copyText(text, msg) {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(
        () => toast(msg || "已复制"),
        () => fallbackCopy(text, msg)
      );
    } else {
      fallbackCopy(text, msg);
    }
  }
  function fallbackCopy(text, msg) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { toast(document.execCommand("copy") ? (msg || "已复制") : "复制失败"); }
    catch { toast("复制失败"); }
    document.body.removeChild(ta);
  }

  // ====================================================================
  //  工具
  // ====================================================================
  function escapeHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, m => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[m]));
  }
  function escapeAttr(s) { return escapeHtml(s); }

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return "255, 111, 163";
    const n = parseInt(m[1], 16);
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  }
  function lighten(hex, amount) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return hex;
    let n = parseInt(m[1], 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.round(r + (255 - r) * amount);
    g = Math.round(g + (255 - g) * amount);
    b = Math.round(b + (255 - b) * amount);
    return "#" + [r, g, b].map(x => x.toString(16).padStart(2, "0")).join("");
  }

  // ====================================================================
  //  🌸 樱花特效
  // ====================================================================
  let petalsRuntime = null;

  function initPetals(manual = false) {
    if (cfg.enableAnimations === false || (!manual && cfg.petals === false)) return;
    const canvas = document.getElementById("petalsCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let W = 0, H = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    function resize() {
      W = canvas.width  = innerWidth  * dpr;
      H = canvas.height = innerHeight * dpr;
      canvas.style.width  = innerWidth + "px";
      canvas.style.height = innerHeight + "px";
    }
    resize();
    window.addEventListener("resize", resize);

    const COLORS = [
      "rgba(255,182,193,0.85)",
      "rgba(255,192,203,0.80)",
      "rgba(255,210,220,0.78)",
      "rgba(255,160,190,0.85)",
      "rgba(255,255,255,0.82)",
    ];

    class Petal {
      constructor(burst = false) { this.burst = burst; this.reset(burst); }
      reset(burst) {
        this.x = Math.random() * W;
        this.y = burst
          ? (innerHeight * 0.35 + Math.random() * 80) * dpr
          : -20 * dpr - Math.random() * H * 0.5;
        this.size = (8 + Math.random() * 10) * dpr;
        this.speedY = (0.6 + Math.random() * 0.9) * dpr;
        this.speedX = (Math.random() - 0.5) * 0.7 * dpr;
        this.swayPhase = Math.random() * Math.PI * 2;
        this.swaySpeed = 0.01 + Math.random() * 0.02;
        this.swayAmp   = 0.6 + Math.random() * 0.8;
        this.angle = Math.random() * Math.PI * 2;
        this.rotSpeed = (Math.random() - 0.5) * 0.04;
        this.color = COLORS[Math.floor(Math.random() * COLORS.length)];
      }
      update(step) {
        this.swayPhase += this.swaySpeed * step;
        this.x += (this.speedX + Math.sin(this.swayPhase) * this.swayAmp) * step;
        this.y += this.speedY * step;
        this.angle += this.rotSpeed * step;
        if (this.y > H + 30 * dpr) {
          if (this.burst) return false;
          this.reset(false);
        }
        if (this.x < -40 * dpr)  this.x = W + 20 * dpr;
        if (this.x > W + 40 * dpr) this.x = -20 * dpr;
        return true;
      }
      draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.fillStyle = this.color;
        const s = this.size;
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.5);
        ctx.bezierCurveTo(s * 0.55, -s * 0.5, s * 0.55, s * 0.4, 0, s * 0.55);
        ctx.bezierCurveTo(-s * 0.55, s * 0.4, -s * 0.55, -s * 0.5, 0, -s * 0.5);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.5);
        ctx.bezierCurveTo(s * 0.15, -s * 0.55, s * 0.12, -s * 0.3, 0, -s * 0.32);
        ctx.bezierCurveTo(-s * 0.12, -s * 0.3, -s * 0.15, -s * 0.55, 0, -s * 0.5);
        ctx.fill();
        ctx.restore();
      }
    }

    const base = cfg.petals === false ? 0 : Math.min(30, Math.floor(innerWidth * innerHeight / 38000));
    const petals = Array.from({ length: base }, () => new Petal());
    let raf, last = 0;
    function loop(now) {
      const elapsed = now - last;
      if (elapsed >= 1000 / 30 - 1) {
        last = now;
        ctx.clearRect(0, 0, W, H);
        for (let i = petals.length - 1; i >= 0; i--) {
          const p = petals[i];
          if (!p.update(Math.min(elapsed, 100) * 0.06)) petals.splice(i, 1);
          else if (p.y >= -p.size) p.draw();
        }
      }
      if (petals.length) raf = requestAnimationFrame(loop);
    }
    function resume() {
      cancelAnimationFrame(raf);
      if (reduceMotion.matches) ctx.clearRect(0, 0, W, H);
      else if (!document.hidden && petals.length) raf = requestAnimationFrame(loop);
    }
    document.addEventListener("visibilitychange", resume);
    reduceMotion.addEventListener("change", resume);
    resume();
    petalsRuntime = {
      addBurst() {
        const count = Math.min(40, 80 - petals.length);
        for (let i = 0; i < count; i++) petals.push(new Petal(true));
        resume();
      }
    };
  }

  function petalBurst() {
    if (reduceMotion.matches || cfg.enableAnimations === false) return toast("当前已关闭动画");
    if (!petalsRuntime) initPetals(true);
    petalsRuntime?.addBurst();
  }

  // ---------- 初始化（所有状态和事件引用都已就绪） ----------
  applyVisualConfig();
  if (cfg.title) {
    heroTitle.textContent = cfg.title;
    document.title = cfg.title + " — 网址导航";
  }
  if (heroSubtitle && cfg.subtitle) heroSubtitle.textContent = cfg.subtitle;
  initTheme();
  const groups = buildCatalog();
  const sort = catalog.read("azusa.sort", "default");
  if (sort === "popular" || sort === "name") sortCards(sort);
  else renderContent();
  renderUptime();
  renderHeroButtons();
  initWallpaper();
  initClockGreeting();
  initPetals();
  initContextMenu();
  initShortcuts();
  restoreFromHash();

})();
