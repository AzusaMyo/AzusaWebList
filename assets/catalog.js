// data.js 只存公开数据。首页与后台共用校验、默认值和本地覆盖逻辑。
(function () {
  function isWebUrl(value, relative = false) {
    if (typeof value !== "string" || !value.trim()) return false;
    try {
      const url = new URL(value, relative ? "https://example.org/" : undefined);
      return ["https:", "http:"].includes(url.protocol);
    } catch { return false; }
  }

  function validateCategories(cats) {
    if (!Array.isArray(cats) || !cats.length) throw Error("请至少保留一个分类");
    const ids = new Set();
    for (const cat of cats) {
      if (typeof cat?.id !== "string" || !cat.id.trim() || ids.has(cat.id)) {
        throw Error("分类 ID 不能为空或重复");
      }
      ids.add(cat.id);
      if (typeof cat.name !== "string" || !cat.name.trim() || !Array.isArray(cat.sites)) {
        throw Error("分类需要名称和网站列表");
      }
      for (const site of cat.sites) {
        if (typeof site?.name !== "string" || !site.name.trim()) throw Error("网站名称不能为空");
        if (!site.url) site.url = "https://www.google.com/search?q=" + encodeURIComponent(site.name);
        if (!isWebUrl(site.url)) throw Error(site.name + " 需要完整的 HTTP 或 HTTPS 网址");
      }
    }
    return cats;
  }

  function validateConfig(config) {
    if (!config || typeof config !== "object" || Array.isArray(config)) throw Error("配置格式错误");
    if (config.wallpapers !== undefined && (!Array.isArray(config.wallpapers) ||
        !config.wallpapers.every(url => isWebUrl(url, true)))) throw Error("壁纸地址无效");
    if (config.heroButtons !== undefined && (!Array.isArray(config.heroButtons) ||
        !config.heroButtons.every(b => b && typeof b.action === "string" &&
          (b.action !== "url" || isWebUrl(b.url, true))))) throw Error("请检查顶部按钮及其链接");
    if (config.themeColor && !/^#[0-9a-f]{6}$/i.test(config.themeColor)) throw Error("主题色格式错误");
    return config;
  }

  function read(key, fallback, validate = value => value) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : validate(JSON.parse(raw));
    } catch {
      // 禁用存储或单项损坏时保留原始数据，其他设置仍然可用。
      return fallback;
    }
  }

  window.catalog = { isWebUrl, validateCategories, validateConfig, read };
  window.DEFAULT_CATEGORIES = validateCategories(window.CATEGORIES);
  window.DEFAULT_SITE_CONFIG = window.SITE_CONFIG;
  window.CATEGORIES = read("azusa.categories", window.DEFAULT_CATEGORIES, validateCategories);
  window.SITE_CONFIG = {
    ...window.DEFAULT_SITE_CONFIG,
    ...read("azusa.config", {}, validateConfig)
  };
})();
