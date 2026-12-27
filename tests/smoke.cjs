// 启动 README 中的本地服务器后运行。独立的浏览器上下文不会读写日常浏览数据。
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");

const origin = "http://127.0.0.1:8080";
const fixture = [
  { id: "first", name: "工具", sites: [
    { name: "Zulu", url: "https://z.example.org/", desc: "搜索" },
    { name: "Alpha", url: "https://a.example.org/", desc: "笔记" }
  ] }
];

async function run(browser) {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const errors = [];
  const requests = [];
  const commits = [];
  ctx.on("page", page => page.on("pageerror", error => errors.push(error)));
  await ctx.route("**/*", route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin === origin) return route.continue();
    if (url.origin !== "https://api.github.com") return route.abort();
    requests.push(req.method());
    if (req.method() === "PUT") {
      commits.push(Buffer.from(req.postDataJSON().content, "base64").toString());
    }
    return route.fulfill({ json: { sha: "test-sha" } });
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  const click = selector => page.locator(selector).first().click();
  const titles = () => page.locator(".card:visible .card-title").allTextContents();
  await page.addInitScript(() => { window.open = url => { window.lastOpened = url; }; });
  await page.goto(origin);
  const published = await page.evaluate(() => window.CATEGORIES.flatMap(c => c.sites).length);
  assert.equal(await page.locator(".card").count(), published);
  const dataJs = await page.evaluate(async () => (await fetch("assets/data.js")).text());
  await page.evaluate(cats => localStorage.setItem("azusa.categories", JSON.stringify(cats)), fixture);
  await page.reload();

  for (const width of [320, 390, 768, 900, 1440]) {
    await page.setViewportSize({ width, height: 810 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
  // 验证个性化操作和快捷键。
  await click(".more");
  await click('[data-act="pin"]');
  await click(".fold");
  assert.equal(await page.locator(".card:visible").count(), 0);
  await page.reload();
  assert.equal(await page.textContent("#pins a"), "Zulu");
  assert.equal(await page.locator(".card:visible").count(), 0);
  await page.keyboard.press("Control+k");
  await page.keyboard.type("example");
  assert.equal(await page.locator("#suggestions [role=option]").count(), 2);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => window.lastOpened), fixture[0].sites[1].url);
  await page.keyboard.press("Escape");
  await click(".fold");
  await click('[data-go="recent"]');
  assert.equal(await page.textContent("#visited a"), "Alpha");
  await click("#forget");
  await click("#historyDialog [data-close]");
  await page.setViewportSize({width: 390, height: 844});
  await click('.dock [data-go="nav"]');
  await click(".nav-item");
  await click('.dock [data-go="settings"]');
  await page.selectOption('[name="density"]', "compact");
  await page.selectOption('[name="theme"]', "dark");
  await page.selectOption('[name="wallpaper"]', "off");
  await page.uncheck('[name="history"]');
  await Promise.all([page.waitForEvent("load"), click("#options .active")]);
  assert.equal(await page.getAttribute("html", "data-theme"), "dark");
  assert.equal(await page.getAttribute("html", "data-density"), "compact");
  assert.equal(await page.getAttribute("html", "data-has-wp"), "off");
  await click('.dock [data-go="home"]');
  await page.setViewportSize({width: 1440, height: 810});

  const original = await page.locator(".card").first().elementHandle();
  await page.keyboard.press("/");
  await page.keyboard.type("a.example.org");
  assert.deepEqual(await titles(), ["Alpha"]);
  await page.fill("#searchInput", "工具 搜索");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => window.lastOpened), fixture[0].sites[0].url);
  await page.keyboard.press("Escape");
  assert(await original.evaluate(el => el === document.querySelector(".card")));
  await click(".star");
  await click('[data-sort="name"]');
  await page.reload();
  assert.deepEqual(await titles(), ["Alpha", "Zulu"]);
  await click("#favoritesOnly");
  assert.deepEqual(await titles(), ["Zulu"]);

  await page.locator(".card-link:visible").click({ button: "right" });
  await click('[data-act="edit"]');
  await page.fill("#loginPwd", "temporary-test-value");
  await click("#loginBtn");
  await page.waitForSelector("#modal:not([hidden])");
  assert.equal(await page.inputValue("#m-name"), "Zulu");
  await page.fill("#m-name", "Edited");
  await click("#modalOk");
  await click("#undoBtn");
  assert.equal(await page.locator(".mini-name").first().textContent(), "Zulu");
  await click("#redoBtn");
  await click('[data-tab="data"]');
  const exported = await page.inputValue("#exportPreview");
  assert(exported.includes("Edited"));
  const html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
    <DL><p><DT><H3>开发</H3><DL><p><DT><H3>文档</H3><DL><p>
    <DT><A HREF="https://docs.example.org/?x=1&amp;y=2">Docs &amp; Tools</A>
    <DT><A HREF="https://docs.example.org/?x=1&amp;y=2">Duplicate</A>
    <DT><A HREF="file:///local">Local</A></DL></DL></DL>`;
  await page.setInputFiles("#bookmarkFile", { name: "test.html", mimeType: "text/html", buffer: Buffer.from(html) });
  await click("#mergeBookmarks");
  await page.waitForFunction(() => document.querySelector("#bookmarkStatus").textContent);
  assert.match(await page.textContent("#bookmarkStatus"), /添加 1 .*跳过 2/);
  assert((await page.inputValue("#exportPreview")).includes("开发 / 文档"));
  const [download] = await Promise.all([page.waitForEvent("download"), click("#exportBookmarks")]);
  const bookmarkText = require("node:fs").readFileSync(await download.path(), "utf8");
  assert(bookmarkText.includes("Docs &amp; Tools"));
  assert(!bookmarkText.includes("Duplicate"));
  await click("#undoBtn");
  assert.equal(await page.inputValue("#exportPreview"), exported);

  const importText = async text => {
    await page.fill("#importInput", text);
    await click("#importBtn");
    return page.textContent("#toast");
  };
  assert.match(await importText(dataJs), /成功/);
  assert.match(await importText(exported + "\nwindow.extraCodeRan = true;"), /成功/);
  assert.equal(await page.evaluate(() => window.extraCodeRan), undefined);
  assert.match(await importText(JSON.stringify([...fixture, ...fixture])), /失败/);

  await click('[data-tab="settings"]');
  await page.fill("#ghOwner", "test");
  await page.fill("#ghRepo", "example");
  await page.fill("#ghToken", "mock-token");
  await page.check("#ghAutoPush");
  await click("#ghSaveCfgBtn");
  assert(!await page.evaluate(() => localStorage.getItem("azusa.gh").includes("mock-token")));
  await page.keyboard.press("Control+s");
  await page.waitForFunction(() => document.querySelector("#toast").textContent.includes("已提交"));
  await click('[data-tab="data"]');
  await click("#ghPushBtn");
  await page.waitForFunction(() => !document.querySelector("#ghPushBtn").disabled);
  assert.deepEqual(requests, ["GET", "PUT", "GET", "PUT"]);
  assert.deepEqual(commits, [exported, exported]);
  // 即使已开启自动推送，合并私人书签也只应写入本机。
  await click("#mergeBookmarks");
  await page.waitForFunction(() => document.querySelector("#exportPreview").value.includes("Docs & Tools"));
  await click("#saveBtn");
  await page.waitForFunction(() => document.querySelector("#toast").textContent.includes("手动推送"));
  await page.reload();
  await click('[data-tab="data"]');
  await click("#saveBtn");
  await page.waitForFunction(() => document.querySelector("#toast").textContent.includes("手动推送"));
  assert.deepEqual(requests, ["GET", "PUT", "GET", "PUT"]);
  assert.deepEqual(errors, []);
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await run(browser);
    console.log("AzusaWebList 浏览器回归测试通过");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
