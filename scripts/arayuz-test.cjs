"use strict";

const assert = require("node:assert/strict");
const article = "/makaleler/isten-ayrilinca-sgk-saglik-hakki/";

async function search(page, live) {
  const trigger = page.locator(".site-header .ara-dugme");
  await trigger.click();
  const dialog = page.locator('.ara-kutu[role="dialog"]');
  const field = dialog.locator("#ara-q");
  const options = dialog.getByRole("option");
  await options.nth(1).waitFor();
  assert.ok(await field.evaluate(el => el === document.activeElement), "Arama odağı");
  assert.equal(await options.first().getAttribute("aria-selected"), "true");
  await field.press("ArrowDown");
  assert.equal(await options.nth(1).getAttribute("aria-selected"), "true");
  assert.equal(await field.getAttribute("aria-activedescendant"), await options.nth(1).getAttribute("id"));
  // Hızlı derlemede Pagefind dizini yok. Haftalık denetimde gerçek sorgu da çalışır.
  if (live) {
    await field.fill("kıdem");
    await dialog.locator(".ara-grup").waitFor({ state: "detached" });
    await options.filter({ hasText: /kıdem/i }).first().waitFor();
  }
  await field.press("Escape");
  assert.ok(await dialog.isHidden() && await trigger.evaluate(el => el === document.activeElement),
    "Arama kapanınca odak düğmeye dönmedi");
}

async function salary(page) {
  const months = page.locator("#na-cizim .na-bolge");
  const reading = page.locator("#na-okuma");
  assert.equal(await months.count(), 12);
  await months.first().focus();
  assert.match(await reading.innerText(), /Ocak/);
  await page.keyboard.press("ArrowRight");
  assert.match(await reading.innerText(), /Şubat/);
  await months.last().focus();
  assert.match(await reading.innerText(), /Aralık/);

  const slider = page.locator("#na-kaydirac");
  async function snapshot() {
    const gross = Number(await slider.inputValue());
    const net = Number((await page.locator("#na-yillik").innerText()).replace(/\D/g, ""));
    const ratio = (await page.locator("#na-pay").innerText()).match(/%([\d,]+)/);
    assert.ok(net > 0 && ratio && Math.abs(Number(ratio[1].replace(",", ".")) - 100 * net / (12 * gross)) < 0.06,
      "Yıllık net / brüt oranı tutarsız");
    return { net, line: await page.locator("#na-cizim .na-cizgi").getAttribute("d") };
  }
  const before = await snapshot();
  await slider.press("End");
  const after = await snapshot();
  assert.ok(after.net > before.net && after.line && after.line !== before.line, "Maaş grafiği yenilenmedi");
}

async function contents(page, interactive) {
  const count = await page.evaluate(() => {
    const headings = [...document.querySelectorAll(".ed-body h2")].filter(h =>
      h.textContent.trim() && !h.closest("details,[hidden],nav,aside"));
    const links = [...document.querySelectorAll(".ed-dizin a")];
    if (headings.length < 3 || links.length !== headings.length) throw Error("Bölüm sayısı uyuşmuyor");
    links.forEach((link, i) => {
      const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
      if (target !== headings[i] || link.textContent.trim() !== target.textContent.trim())
        throw Error("Bölüm bağlantısı hatalı " + link.hash);
    });
    return links.length;
  });
  const box = page.locator(".ed-dizin details");
  const wide = page.viewportSize().width >= 1240;
  assert.equal(await box.evaluate(el => el.open), wide, "Dizin başlangıç durumu");
  if (interactive) {
    if (!wide) await box.locator("summary").click();
    const link = box.locator("a").nth(2);
    const hash = await link.getAttribute("href");
    await link.click();
    await page.waitForFunction(hash => {
      if (location.hash !== hash) return false;
      const heading = document.getElementById(decodeURIComponent(hash.slice(1)));
      const gap = heading.getBoundingClientRect().top - document.querySelector(".site-header").getBoundingClientRect().bottom;
      return gap >= 0 && gap < 72;
    }, hash);
    if (!wide) assert.ok(!await box.evaluate(el => el.open), "Mobil dizin kapanmadı");
  }
  return count;
}

module.exports = { article, search, salary, contents };
