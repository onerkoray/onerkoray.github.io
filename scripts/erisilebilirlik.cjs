// node scripts/erisilebilirlik.cjs — scripts/publish.mjs sonrasında çalışır.
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { once } = require("node:events");
const { chromium } = require("playwright-core");
const { server, measure, within } = require("./yayin-olcum.cjs");
const ui = require("./arayuz-test.cjs");
const emsal = require("./emsal-test.cjs");
const axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
// --live yalnızca sabit üretim adresine gider. site-dist sayfa listesini sağlar.
const live = process.argv.includes("--live");
const root = path.resolve(__dirname, "../site-dist");
const routes = fs.readdirSync(root, { recursive: true })
  .map(name => name.split(path.sep).join("/"))
  .filter(name => name === "404.html" || /(^|\/)index\.html$/.test(name))
  .map(name => "/" + name.replace(/index\.html$/, "")).sort();
const articles = new Set(routes.filter(url => /^\/makaleler\/[^/]+\/$/.test(url) &&
  fs.readFileSync(path.join(root, url.slice(1), "index.html"), "utf8").includes("ed-body")));
let sections = 0;
const sizes = [[1366, 900], [390, 844]];
const themes = ["light", "dark"];
const tasks = routes.flatMap(url => sizes.flatMap(([width, height]) =>
  themes.map(colorScheme => ({ url, viewport: { width, height }, colorScheme }))));
const results = [];
let failed = 0;

async function inspect(browser, origin, { url, viewport, colorScheme }) {
  const katalog = !live && url === "/yayinlar/";
  const hasTouch = katalog && viewport.width < 600;
  const page = await browser.newPage({ hasTouch, viewport, colorScheme, serviceWorkers: "block", reducedMotion: "reduce" });
  const errors = new Set();
  try {
    page.setDefaultTimeout(15000);
    await page.route("**/*", route => {
      const req = route.request();
      return req.url().startsWith(origin + "/") && req.method() === "GET" ? route.continue() : route.abort();
    });
    page.on("pageerror", error => errors.add(error.message));
    if (live) page.on("requestfailed", req => {
      if (req.url().startsWith(origin + "/")) errors.add("Ağ hatası " + new URL(req.url()).pathname);
    });
    page.on("response", res => {
      if (res.status() >= 400) errors.add(res.status() + " " + new URL(res.url()).pathname);
    });
    const response = await page.goto(origin + url, { timeout: live ? 30000 : 15000 });
    assert.equal(response?.status(), 200, "HTTP " + response?.status());
    assert.equal(new URL(page.url()).pathname, url, "Beklenmeyen yönlendirme");
    if (url === "/bordro/") {
      await page.waitForSelector("#mevzuat-vergi-kaynak a");
      assert.ok(await page.locator("#mevzuat-tutarlar a").count() >= 5, "Bordro kaynakları eksik");
    }
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(350);
    const budget = await page.evaluate(measure);

    if (!within(budget)) errors.add(budget[0] + " istek, " + budget[1] + " bayt");
    const theme = await page.evaluate(() => {
      const pref = document.documentElement.dataset.theme;
      return pref && pref !== "auto" ? pref : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    });
    assert.equal(theme, colorScheme);
    await page.evaluate(axe);
    const findings = await page.evaluate(async () => {
      const report = await axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
        resultTypes: ["violations"]
      });
      if (!report.passes.length) throw Error("axe taraması sonuç üretmedi");
      return report.violations.map(v => v.id + " " + v.nodes.slice(0, 3).map(n => n.target.join(" ")).join(", "));
    });
    for (const finding of findings) errors.add(finding);
    if (errors.size) throw Error([...errors].join(" | "));
    if (url === "/") {
      const open = page.locator('[aria-controls="eko-view"]');
      await open.click();
      const view = page.locator("#eko-view");
      const first = view.locator("#eko-a"), second = view.locator("#eko-b");
      const range = view.locator("input");
      await second.selectOption("bis-politika-faizi-tr");
      assert.equal(await view.locator("polyline").count(), 2);
      const last = await range.getAttribute("aria-valuetext");
      await range.press("Home");
      assert.notEqual(await range.getAttribute("aria-valuetext"), last);
      await first.selectOption("bis-reel-efektif-kur-tr");
      await second.selectOption("eurostat-sanayi-uretimi-tr");
      await range.press("Home");
      assert.equal((await range.getAttribute("aria-valuetext")).match(/100,00/g)?.length, 2);
      await first.selectOption("bis-reel-konut-fiyat-tr");
      assert.ok(await second.isDisabled());
      assert.equal(await range.getAttribute("max"), "4");
      assert.ok(await view.evaluate(el => el.scrollWidth <= el.clientWidth));
      const scenario = page.locator('[aria-controls="eko-real"]');
      const real = page.locator('#eko-real');
      await scenario.click();
      assert.ok(await view.isHidden());
      const fields = real.locator('input');
      const rate = await real.locator('#real-rate').innerText();
      await fields.nth(1).fill(rate.slice(1));
      assert.equal(await real.locator('.real-number').first().innerText(), '%0,00');
      await fields.nth(2).fill('12.345,67');
      await fields.nth(3).fill('-100');
      assert.ok((await real.locator('.real-result').last().innerText()).includes('−12.345,67 TL'));
      await fields.nth(0).fill('');
      assert.equal(await fields.nth(0).getAttribute('aria-invalid'), 'true');
      const save = real.locator('[data-html]');
      assert.ok(await save.isDisabled());
      await real.locator('.real-head button').click();
      const seek = real.locator('.power-period input');
      await seek.press('Home');
      assert.equal(await real.locator('#real-period').evaluate(el=>el.selectedIndex),12);
      await fields.nth(4).fill('25');
      assert.equal(await real.locator('.power-body b').first().innerText(),'0,00 TL');
      assert.equal(await real.locator('.power-body polyline').count(),4);
      assert.ok(await save.isEnabled());
      const [file] = await Promise.all([page.waitForEvent("download"),save.click()]);
      try {
        const html = fs.readFileSync(await file.path(),"utf8");
        assert.equal((html.match(/<svg /g)||[]).length,2);
        assert.ok(html.includes('Alım gücü analizi') && !html.includes('<script'));
        assert.ok(html.includes(await real.locator('.power-body b').last().innerText()));
      } finally { await file.delete(); }
      const pdf = real.locator('[data-pdf]');
      const [report] = await Promise.all([page.waitForEvent("download"),pdf.click()]);
      try {
        assert.match(report.suggestedFilename(),/^alim-gucu-\d{4}-\d{2}\.pdf$/);
        const bytes = fs.readFileSync(await report.path()).toString("latin1");
        assert.ok(bytes.startsWith("%PDF-1.7") && bytes.endsWith("%%EOF\n"));
        assert.equal((bytes.match(/\/Type \/Page\b/g)||[]).length,2);
        assert.equal((bytes.match(/\/ToUnicode /g)||[]).length,2);
        const xref=Number(bytes.split("startxref\n").pop().split("\n")[0]);
        assert.equal(bytes.slice(xref,xref+4),"xref");
      } finally { await report.delete(); }
      assert.equal(await fields.nth(0).inputValue(), '40.000');
      assert.ok(await real.evaluate(el=>el.scrollWidth <= el.clientWidth));
      await scenario.click();
      const link = page.locator('.home-kimlik a[href$="yayin-ilkeleri/#kaynaklar"]');
      const header = page.locator(".site-header");
      const height = await header.evaluate(el => el.offsetHeight);
      // Önce bağlantıların altına in, ardından üst menüyle kesişen konuma dön.
      await page.locator(".eko summary").click();
      await page.locator(".eko").evaluate(el => el.scrollIntoView({ block: "start" }));
      await page.waitForFunction(() => {
        const h = document.querySelector(".site-header");
        return getComputedStyle(h).position === "sticky" && h.getBoundingClientRect().top === 0;
      });
      await link.evaluate((a, h) => scrollBy(0, a.getBoundingClientRect().top - h + 18), height);
      await page.waitForFunction(() => {
        const a = document.querySelector('.home-kimlik a[href$="yayin-ilkeleri/#kaynaklar"]');
        const r = a.getBoundingClientRect();
        const toggle = document.querySelector(".site-header .dizin-ac").getBoundingClientRect();
        return toggle.bottom <= 0 && r.height >= 24 && [r.top + 1, r.bottom - 1].every(y =>
          a.contains(document.elementFromPoint(r.left + r.width / 2, y)));
      });
      await link.focus();
      assert.ok(await link.evaluate(a => a === document.activeElement &&
        a.getBoundingClientRect().top >= document.querySelector(".site-header").getBoundingClientRect().bottom),
        "Kaynaklar bağlantısı üst menünün altında");
    }
    if (url === "/") {
      await ui.search(page, live);
      await ui.salary(page);
    }
    if (katalog) {
      await emsal(page, hasTouch);
      console.log("Emsal dönem, grafik ve çevrimdışı hesap geçti", viewport.width, colorScheme);
    }
    const links = articles.has(url) ? await ui.contents(page, url === ui.article) : 0;
    if (errors.size) throw Error([...errors].join(" | "));
    sections += links;
    results.push(budget);
  } finally {
    await page.context().close();
  }
}

async function main() {
  assert.ok(within([14, 199999]) && !within([15, 199999]) && !within([14, 200000]));
  for (const url of ["/", "/bordro/", "/yayinlar/", "/404.html"]) assert.ok(routes.includes(url), url + " eksik");
  assert.ok(articles.has(ui.article), "Bölüm geçişi için örnek makale eksik");
  const executablePath = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium",
    "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(p => p && fs.existsSync(p));
  assert.ok(executablePath, "CHROME ile tarayıcı yolunu belirtin");
  const host = live ? null : server(root);
  let origin = "https://korayoner.dev";
  if (host) {
    host.listen(0, "127.0.0.1");
    await once(host, "listening");
    origin = "http://127.0.0.1:" + host.address().port;
  }
  console.log(live ? origin : "Yerel yayın", routes.length, "sayfa");
  let browser;
  try {
    browser = await chromium.launch({ executablePath });
    const queue = tasks.values();
    async function worker() {
      for (const task of queue) {
        try {
          await inspect(browser, origin, task);
        }
        catch (error) {
          // Geçici ağ sorununu yalnız bir kez, yeni ve boş bir oturumda doğrula.
          if (live && /Ağ hatası|net::ERR_|Timeout|(?:HTTP |^)(?:429|5\d\d)\b/.test(error.message)) {
            await new Promise(resolve => setTimeout(resolve, 3000));
            try { await inspect(browser, origin, task); continue; }
            catch (retryError) { error = retryError; }
          }
          failed++;
          if (failed <= 30) console.error(task.url, task.viewport.width, task.colorScheme, error.message.slice(0, 400));
        }
      }
    }
    await Promise.all(Array.from({ length: live ? 2 : 4 }, worker));
    console.log(routes.length, "sayfa,", tasks.length, "tarama,", failed, "hata");
    console.log("Arama ve maaş grafiği,", articles.size, "makale,", sections, "bölüm kontrolü");
    console.log("En yüksek", Math.max(...results.map(r => r[0])), "istek,", Math.max(...results.map(r => r[1])), "bayt");
    if (failed || results.length !== tasks.length) process.exitCode = 1;
  } finally {
    host?.close();
    await browser?.close();
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
