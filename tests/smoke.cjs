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
