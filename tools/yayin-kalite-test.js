#!/usr/bin/env node
/*
 * Yayın ağacında (site-dist) görünür kusur kapısı.
 *
 * NEDEN VAR (19 Aralık 2026): Ölçülen beş kusur, hiçbir kontrol onlara
 * bakmadığı için sessizce yayına çıkmıştı:
 *   1. Ana sayfadaki "Son eklenenler" başlığının altı boştu: listedeki üç öğe
 *      yayından kaldırılan araçlardı, yayın betiği onları silince başlık
 *      tek başına kaldı.
 *   2. Alt hesap (mod) menüsü başlığın ve gezinti izinin ÜSTÜNDE, biçimsiz
 *      altı çizili bağlantılar olarak duruyordu.
 *   3. Maaş aracında masaüstü CLS 0,17, ana sayfada 0,19 idi (iyi eşik 0,1):
 *      başlık betikle sonradan kuruluyor, sonuç alanı yazıyı aşağı itiyordu.
 *   4. 28 sayfanın meta açıklaması 160 karakteri aşıyordu (arama sonucunda
 *      kesilir).
 *   5. Telefonda açılır başlıkların ve bordro ay düğmelerinin dokunma alanı
 *      24 px'in altındaydı (WCAG 2.5.8).
 *
 * İlk üçü ve dördüncüsü statik; CLS ve dokunma alanı başsız Chrome'da ölçülür.
 * CLS ilk boyamanın zamanlamasına bağlı olduğu için her sayfa en çok iki kez
 * ölçülür ve iyi olan sonuç alınır: gerçek bir gerileme iki ölçümde de görünür.
 *
 * Önce yayın ağacı kurulmalı:  node scripts/publish.mjs --quick
 * Kullanım:  node tools/yayin-kalite-test.js   (CHROME ortam değişkeni yolu değiştirir)
 */
"use strict";
var fs = require("fs");
var os = require("os");
var path = require("path");
var http = require("http");
var cp = require("child_process");

var KOK = path.resolve(__dirname, "..");
var DIST = path.join(KOK, "site-dist");
var PLAN = require("../scripts/emekli-araclar.json");
var ACIKLAMA_SINIRI = 160;
var CLS_SINIRI = 0.1;
var DOKUNMA_SINIRI = 24;

var gecen = 0, kalan = 0;
function ok(ad, kosul, ek) {
  if (kosul) { gecen++; console.log("  ✓ " + ad); }
  else { kalan++; console.log("  ✗ " + ad + (ek !== undefined ? "  → " + String(ek).slice(0, 300) : "")); }
}
function bekle(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function oku(f) { return fs.readFileSync(path.join(DIST, f), "utf8"); }
function sayfalar(dizin) {
  var out = [];
  (function gez(d) {
    fs.readdirSync(path.join(DIST, d), { withFileTypes: true }).forEach(function (e) {
      var f = d ? d + "/" + e.name : e.name;
      if (e.isDirectory()) { if (!/^(pagefind|modul)$/.test(f)) gez(f); }
      else if (e.name.endsWith(".html")) out.push(f);
    });
  })(dizin || "");
  return out;
}
function cozHtml(s) {
  return s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

function statik() {
  var yayinDisi = new Set(PLAN.kaldirilan.concat(Object.keys(PLAN.modlar)));

  console.log("Ana sayfada boş bölüm yok");
  var ana = oku("index.html");
  var blok = (ana.match(/<nav class="hero-latest"[\s\S]*?<\/nav>/) || [""])[0];
  var ogeler = blok.match(/<li>[\s\S]*?<\/li>/g) || [];
  ok("\"Son eklenenler\" listesinde 3 öğe var", ogeler.length === 3, ogeler.length + " öğe");
  var olu = ogeler.filter(function (li) {
    var h = (li.match(/href="([^"]*)"/) || [])[1] || "";
    return yayinDisi.has(h.replace(/^\.?\//, "").split("/")[0]);
  });
  ok("listede yayından kalkan araç yok", olu.length === 0, olu.join(" "));

  console.log("Mod sekmeleri başlığın altında");
  var evler = {};
  Object.keys(PLAN.modlar).forEach(function (k) { (evler[PLAN.modlar[k].ev] = evler[PLAN.modlar[k].ev] || []).push(PLAN.modlar[k].kimlik); });
  Object.keys(evler).forEach(function (ev) {
    var s = oku(ev + "/index.html");
    var main = s.indexOf("<main"), h1 = s.indexOf("</h1>", main), nav = s.indexOf('class="wrap mod-sekmeler"'), calc = s.indexOf('id="hesapla"');
    ok(ev + ": sekmeler başlıktan sonra, hesaptan önce", main > 0 && h1 > main && nav > h1 && (calc < 0 || nav < calc),
      JSON.stringify({ main: main, h1: h1, nav: nav, hesapla: calc }));
    var eksik = evler[ev].filter(function (id) { return s.indexOf('class="mod-sekme" href="#mod-' + id + '"') < 0; });
    ok(ev + ": her alt hesap için sekme var", !eksik.length, eksik.join(", "));
  });

  console.log("Meta açıklamalar en çok " + ACIKLAMA_SINIRI + " karakter");
  var uzun = [];
  sayfalar().forEach(function (f) {
    var m = oku(f).match(/<meta name="description" content="([^"]*)"/);
    if (m && Array.from(cozHtml(m[1])).length > ACIKLAMA_SINIRI) uzun.push(f + " (" + Array.from(cozHtml(m[1])).length + ")");
  });
  ok("hiçbir açıklama sınırı aşmıyor", !uzun.length, uzun.slice(0, 8).join(", "));
}

/* Ölçülen sayfalar: bütün ana araçlar, mod evleri ve her sayfa türünden örnek. */
function olculecek() {
  var m = JSON.parse(oku("content.json"));
  var araclar = m.sayfalar.filter(function (p) { return p.type === "arac" && !p.noindex && p.dosya.split("/").length === 2; })
    .map(function (p) { return p.dosya.replace(/index\.html$/, ""); });
  var makaleler = m.sayfalar.filter(function (p) { return p.type === "makale"; }).slice(0, 4)
    .map(function (p) { return p.dosya.replace(/index\.html$/, ""); });
  return ["", "araclar/", "makaleler/", "grafikler/", "bordro/"].concat(araclar, makaleler)
    .filter(function (v, i, a) { return a.indexOf(v) === i; });
}

/* Her kayma: değer, zaman, o andaki yazı tipi durumu ve en çok üç kaynak
   (öğe, önceki → sonraki dikey konum ve yükseklik). GitHub'daki makine
   yereldekinden yavaş; kırmızıda ne kaydığını loga yazmak için. */
var GOZLEM = "window.__cls=[];new PerformanceObserver(function(l){l.getEntries().forEach(function(e){if(e.hadRecentInput)return;" +
  "var ad=function(n){if(n&&n.nodeType!==1)n=n.parentElement;return n?(n.tagName.toLowerCase()+(n.id?'#'+n.id:'')+(typeof n.className==='string'&&n.className?'.'+n.className.split(' ')[0]:'')):'?'};" +
  "var k=(e.sources||[]).slice(0,3).map(function(x){var p=x.previousRect,c=x.currentRect;return ad(x.node)+' y'+Math.round(p.y)+'>'+Math.round(c.y)+' h'+Math.round(p.height)+'>'+Math.round(c.height)}).join(', ');" +
  "window.__cls.push([e.value,k+' @'+Math.round(e.startTime)+'ms yazı:'+(document.fonts?document.fonts.status:'?')]);});})" +
  ".observe({type:'layout-shift',buffered:true});";
var KUCUK = "(function(){return [].slice.call(document.querySelectorAll('summary,select,button,[role=tab],.mod-sekme')).filter(function(n){" +
  "var s=getComputedStyle(n);return s.display!=='none'&&s.visibility!=='hidden'&&n.getClientRects().length&&!n.closest('[hidden],template,.site-nav');})" +
  ".map(function(n){var r=n.getBoundingClientRect();return {h:Math.round(r.height),w:Math.round(r.width),ad:n.tagName.toLowerCase()+'.'+String(n.className).split(' ')[0]+' '+(n.textContent||'').trim().slice(0,24)};})" +
  ".filter(function(o){return o.h<" + DOKUNMA_SINIRI + "||o.w<" + DOKUNMA_SINIRI + ";});})()";

async function tarayici() {
  var CHROME = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser",
    "C:/Program Files/Google/Chrome/Application/chrome.exe"].filter(function (p) { return p && fs.existsSync(p); })[0];
  if (!CHROME) { ok("Chrome bulundu (CHROME ortam değişkeni)", false); return; }
  var TUR = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
    ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".xml": "application/xml" };
  var sunucu = http.createServer(function (q, s) {
    var yol = decodeURIComponent(q.url.split(/[?#]/)[0]);
    var p = path.join(DIST, yol);
    if (!p.startsWith(DIST)) { s.writeHead(403); return s.end(); }
    if (yol.endsWith("/")) p = path.join(p, "index.html");
    fs.readFile(p, function (h, d) {
      if (h) { s.writeHead(404); return s.end(); }
      var headers = { "Content-Type": TUR[path.extname(p)] || "application/octet-stream" };
      if (/\.(html|css|js|svg|json)$/.test(p)) {
        headers["Content-Encoding"] = "gzip";
        d = require("node:zlib").gzipSync(d);
      }
      s.writeHead(200, headers);
      s.end(d);
    });
  });
  await new Promise(function (r) { sunucu.listen(0, "127.0.0.1", r); });
  var kok = "http://127.0.0.1:" + sunucu.address().port + "/";
  var port = 9600 + Math.floor(Math.random() * 150);
  var profil = fs.mkdtempSync(path.join(os.tmpdir(), "kalite-"));
  /* Dış kaynaklar (ölçüm betiği vb.) kapalı: sonuç ağdan bağımsız olsun. */
  var ch = cp.spawn(CHROME, ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--no-proxy-server", "--remote-debugging-port=" + port,
    "--user-data-dir=" + profil, "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1", "about:blank"], { stdio: "ignore" });
  var hedef;
  for (var i = 0; i < 150 && !hedef; i++) {
    try { hedef = (await (await fetch("http://127.0.0.1:" + port + "/json")).json()).find(function (t) { return t.type === "page"; }); }
    catch (e) { await bekle(200); }
  }
  if (!hedef) { ok("Chrome açıldı", false); ch.kill(); sunucu.close(); return; }
  var ws = new WebSocket(hedef.webSocketDebuggerUrl);
  await new Promise(function (r) { ws.addEventListener("open", r); });
  var no = 0, bekleyen = {}, yuklendi = null;
  ws.addEventListener("message", function (m) {
    var x = JSON.parse(m.data);
    if (x.id && bekleyen[x.id]) { bekleyen[x.id](x.result || {}); delete bekleyen[x.id]; }
    if (x.method === "Page.loadEventFired" && yuklendi) { yuklendi(); yuklendi = null; }
  });
  function gonder(y, p) {
    return new Promise(function (r) { var k = ++no; bekleyen[k] = r; ws.send(JSON.stringify({ id: k, method: y, params: p || {} })); });
  }
  async function js(ifade) {
    var r = await gonder("Runtime.evaluate", { expression: ifade, returnByValue: true });
    return r.result ? r.result.value : undefined;
  }
  await gonder("Page.enable");
  await gonder("Runtime.enable");
  await gonder("Network.enable");
  await gonder("Network.setCacheDisabled", { cacheDisabled: true });
  await gonder("Page.addScriptToEvaluateOnNewDocument", { source: GOZLEM });
  async function ac(yol) {
    var y = new Promise(function (r) { yuklendi = r; });
    await gonder("Page.navigate", { url: kok + yol });
    await Promise.race([y, bekle(20000)]);
    await bekle(2500);
  }

  var liste = olculecek();
  var cihazlar = [["masaüstü", 1366, 900, false], ["telefon", 390, 844, true]];
  for (var c = 0; c < cihazlar.length; c++) {
    var ad = cihazlar[c][0];
    await gonder("Emulation.setDeviceMetricsOverride", { width: cihazlar[c][1], height: cihazlar[c][2], deviceScaleFactor: 1, mobile: false });
    await gonder("Emulation.setTouchEmulationEnabled", { enabled: cihazlar[c][3] });
    console.log("CLS < " + CLS_SINIRI + " (" + ad + ", " + liste.length + " sayfa)" + (cihazlar[c][3] ? " ve dokunma alanı ≥ " + DOKUNMA_SINIRI + " px" : ""));
    for (var s = 0; s < liste.length; s++) {
      var en = null;
      for (var deneme = 0; deneme < 2; deneme++) {
        await ac(liste[s]);
        var kayit = (await js("window.__cls")) || [];
        var top = kayit.reduce(function (a, x) { return a + x[0]; }, 0);
        var buyuk = kayit.slice().sort(function (a, b) { return b[0] - a[0]; })[0];
        if (!en || top < en.top) en = { top: top, kaynak: buyuk ? buyuk[1] + " " + buyuk[0].toFixed(3) : "" };
        if (top < CLS_SINIRI) break;
      }
      ok("/" + liste[s] + " CLS " + en.top.toFixed(3), en.top < CLS_SINIRI, en.kaynak);
      // Önbelleksiz ilk görünüm, etkileşim öncesi aynı kökenden gelen sıkıştırılmış gövdeler.
      var butce = await js(`(function () {
        var dosyalar = performance.getEntriesByType("navigation").concat(performance.getEntriesByType("resource"))
          .filter(function (e) { return e.name.startsWith(location.origin + "/"); });
        return [dosyalar.length, dosyalar.reduce(function (n, e) { return n + e.encodedBodySize; }, 0)];
      })()`);
      ok("/" + liste[s] + " ilk yükleme " + JSON.stringify(butce),
        butce && butce[0] > 1 && butce[0] < 15 && butce[1] > 0 && butce[1] < 200000,
        "15 istek ve 200.000 bayt altında kalmalı");
      if (liste[s] === "") {
        var dizin = await js(`(function () {
          var btn = document.querySelector(".dizin-ac");
          var box = document.getElementById("dizin-menu");
          if (!btn || !box || !box.hidden) return false;
          btn.click();
          var rect = box.getBoundingClientRect();
          var acik = btn.getAttribute("aria-expanded") === "true" &&
            rect.width > 0 && rect.left >= 0 && rect.right <= innerWidth + 1 &&
            rect.top >= 0 && rect.bottom <= innerHeight + 1;
          box.querySelector("a").focus();
          document.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape"}));
          return acik && box.hidden && btn.getAttribute("aria-expanded") === "false" &&
            document.activeElement === btn;
        })()`);
        ok(ad + " konu menüsü görünür, Escape odağı geri verir", dizin === true);
      }
      if (cihazlar[c][3]) {
        var kucuk = (await js(KUCUK)) || [];
        if (kucuk.length) ok("/" + liste[s] + " dokunma alanları", false, kucuk.slice(0, 4).map(function (o) { return o.ad + " " + o.w + "×" + o.h; }).join(" | "));
      }
    }
  }
  ws.close(); ch.kill(); sunucu.close();
  try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) { /* Windows'ta Chrome dosyayı tutabilir */ }
}

(async function () {
  if (!fs.existsSync(path.join(DIST, "index.html"))) {
    console.error("site-dist yok. Önce: node scripts/publish.mjs --quick");
    process.exit(1);
  }
  statik();
  await tarayici();
  console.log("\n" + gecen + " geçti, " + kalan + " kaldı.");
  process.exit(kalan ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });
