#!/usr/bin/env node
/*!
 * Yayınlanan formlar gerçek tarayıcıda doğru sonuca varıyor mu?
 *
 * Motor testleri hesabı sınar, formu sınamaz. Bir alan ID'si değişirse ya da
 * "1.234,56" yanlış okunursa araç hata vermez, makul görünen yanlış bir rakam
 * gösterir. Burada değer kutuya yazılır, ekrandaki sonuç okunur ve Node'daki
 * motorun ikinci yoldan verdiği rakamla karşılaştırılır.
 *
 * Kullanım: node tools/form-test.js   (CHROME ortam değişkeni yolu değiştirir)
 */
"use strict";

var fs = require("fs");
var os = require("os");
var path = require("path");
var http = require("http");
var cp = require("child_process");
var KOK = path.dirname(__dirname);

var B = require("../bordro/motor.js");
var KR = require("../kredi-hesaplama/hesap.js");
var EM = require("../ne-zaman-emekli-olurum/hesap.js");
var BY = require("../bordro/beyanname-motoru.js");
var C = require("../bordro/cikis.js");
var T = require("../finans/tufe-serisi.js");
var V = require("../finans/veri-durumu.js");

var CHROME = process.env.CHROME || [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome", "/usr/bin/chromium-browser", "/usr/bin/chromium"
].filter(function (p) { return fs.existsSync(p); })[0];

var TUR = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png" };
var nf = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function fmt(n) { return nf.format(Math.round(n * 100) / 100); }
function bekle(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

var gecen = 0, kalan = 0;
function ok(ad, kosul, ek) {
  if (kosul) { gecen++; console.log("  ✓ " + ad); }
  else { kalan++; console.log("  ✗ " + ad + (ek !== undefined ? "  → " + String(ek).slice(0, 220) : "")); }
}

/* Sayfaya verilen yardımcılar: alanı yaz ve olayları tetikle, metin oku. */
var YARDIM = "window.__y=function(id,v){var e=document.getElementById(id);e.value=v;" +
  "e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));};" +
  "window.__m=function(id){var e=document.getElementById(id);return e?e.textContent.replace(/\\s+/g,' ').trim():null;};";

async function main() {
  if (!CHROME) { console.error("Chrome bulunamadı. CHROME ortam değişkenine yolunu yazın."); return 1; }
  var sunucu = http.createServer(function (q, s) {
    var yol = decodeURIComponent(q.url.split(/[?#]/)[0]);
    var p = path.join(KOK, yol);
    if (!p.startsWith(KOK)) { s.writeHead(403); return s.end(); }
    if (yol.endsWith("/")) p = path.join(p, "index.html");
    fs.readFile(p, function (h, d) {
      if (h) { s.writeHead(404); return s.end(); }
      s.writeHead(200, { "Content-Type": TUR[path.extname(p)] || "application/octet-stream" });
      s.end(d);
    });
  });
  await new Promise(function (r) { sunucu.listen(0, "127.0.0.1", r); });
  var kok = "http://127.0.0.1:" + sunucu.address().port;

  var port = 9800 + Math.floor(Math.random() * 150);
  var profil = fs.mkdtempSync(path.join(os.tmpdir(), "form-"));
  var ch = cp.spawn(CHROME, ["--headless=new", "--no-sandbox", "--disable-gpu", "--remote-debugging-port=" + port,
    "--user-data-dir=" + profil, "--window-size=1280,900", "about:blank"], { stdio: "ignore" });
  var hedef;
  for (var i = 0; i < 150 && !hedef; i++) {
    try { hedef = (await (await fetch("http://127.0.0.1:" + port + "/json")).json()).find(function (t) { return t.type === "page"; }); }
    catch (e) { await bekle(200); }
  }
  if (!hedef) { console.error("Chrome açılmadı."); ch.kill(); sunucu.close(); return 1; }
  var ws = new WebSocket(hedef.webSocketDebuggerUrl);
  await new Promise(function (r) { ws.addEventListener("open", r); });
  var no = 0, bekleyen = {}, yuklendi = null, hatalar = [];
  ws.addEventListener("message", function (m) {
    var x = JSON.parse(m.data);
    if (x.id && bekleyen[x.id]) { bekleyen[x.id](x.result); delete bekleyen[x.id]; }
    if (x.method === "Page.loadEventFired" && yuklendi) { yuklendi(); yuklendi = null; }
    /* Sayfa geçişi test gezinmesiyle yarıda kesilince tarayıcı bunu söz reddi olarak bildirir; sayfa hatası değildir. */
    if (x.method === "Runtime.exceptionThrown" && /ViewTransition|Transition was (aborted|skipped)/.test(JSON.stringify(x.params.exceptionDetails))) return;
    if (x.method === "Runtime.exceptionThrown") hatalar.push(x.params.exceptionDetails.text + " " + ((x.params.exceptionDetails.exception || {}).description || ""));
  });
  function gonder(yontem, p) {
    return new Promise(function (r) { var k = ++no; bekleyen[k] = r; ws.send(JSON.stringify({ id: k, method: yontem, params: p || {} })); });
  }
  await gonder("Page.enable");
  await gonder("Runtime.enable");

  async function ac(yol) {
    var y = new Promise(function (r) { yuklendi = r; });
    await gonder("Page.navigate", { url: kok + "/" + yol });
    await Promise.race([y, bekle(20000).then(function () { throw new Error("Sayfa yüklenmedi: " + yol); })]);
    await bekle(250);
    await gonder("Runtime.evaluate", { expression: YARDIM });
  }
  async function js(ifade) {
    var r = await gonder("Runtime.evaluate", { expression: ifade, returnByValue: true });
    if (r.exceptionDetails) throw new Error(ifade.slice(0, 80) + " :: " + r.exceptionDetails.text);
    return r.result.value;
  }

  try {
    console.log("Brüt–Net Maaş");
    await ac("maas-hesaplama/");
    var yil = await js("+document.getElementById('in-year').value");
    var beklenen = B.hesaplaYil(100000, yil);
    var ozet = {};
    for (var yazim of ["100.000", "100000", "100.000,00", "100000,00"]) {
      await js("__y('in-gross'," + JSON.stringify(yazim) + ")");
      ozet[yazim] = await js("__m('summary')");
      ok(yazim + " yıllık neti verir", ozet[yazim].indexOf(fmt(beklenen.toplam.net)) >= 0, ozet[yazim]);
    }
    await js("__y('in-gross','')");
    ok("boş alanda sonuç gizlenir", await js("document.getElementById('results').hidden") === true);
    await js("__y('in-gross','0')");
    ok("sıfırda sonuç gizlenir", await js("document.getElementById('results').hidden") === true);
    await js("__y('in-gross','20.000')");
    ok("asgarinin altı bildirilir", /asgari/i.test(await js("__m('rs-status')")));
    await js("document.getElementById('tab-2').click();__y('in-net','50.000')");
    var brutMetin = await js("__m('net-out')");
    var brut = Number((/Gereken brüt maaş: ([\d.,]+)/.exec(brutMetin) || [])[1].replace(/\./g, "").replace(",", "."));
    ok("netten brüt ileri hesapla Ocak netini verir", Math.abs(B.hesaplaYil(brut, yil).aylar[0].net - 50000) < 0.02, brutMetin);

    console.log("Ne Zaman Emekli Olurum?");
    await ac("ne-zaman-emekli-olurum/");
    var bugun = new Date().toISOString().slice(0, 10);
    var eg = { bugun: bugun, dogum: "1985-03-10", cinsiyet: "erkek", statu: "4a", ilkGiris: "2005-06-01", primGun: 5000, yillikGun: 360,
      askerlikGun: 0, askerlikOnce: false, dogumGun: 0, dogumOnce: false };
    await js("__y('e-dogum','1985-03-10');__y('e-ilk','2005-06-01');__y('e-gun','5.000');__y('e-yillik','360');__y('e-asker','0');" +
      "document.getElementById('em-form').dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}))");
    var er = EM.hesapla(eg), p = er.tarih.split("-");
    var ekran = await js("__m('r-tarih')");
    ok("tarih motorla aynı", ekran.indexOf(p[0]) >= 0 && ekran.indexOf(String(+p[2])) >= 0, ekran + " / " + er.tarih);
    ok("grup 1999–2008", /1999–2008/.test(await js("__m('r-grup')")));
    await js("__y('e-dogum','2040-01-01');document.getElementById('em-form').dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}))");
    ok("gelecekteki doğum tarihi sessiz geçmez", (await js("__m('e-hata')")).length > 0 || await js("document.getElementById('em-sonuc').classList.contains('em-bayat')") === true);

    console.log("Beyanname");
    await ac("beyanname-hesaplama/");
    var by = await js("document.getElementById('results').textContent.length");
    await js("__y('in-konut','500.000,00');__y('in-ucret1','100.000')");
    var yilB = BY.hesapla({ ucretler: [{ aylikBrut: 100000 }], konutKira: 500000 });
    var ekranB = await js("__m('results')");
    ok("sonuç üretildi", ekranB.length > by, ekranB);
    ok("motor hata vermiyor", !yilB.hata, yilB.hata);
    ok("kira 500.000 olarak okundu", ekranB.indexOf("500.000") >= 0, ekranB);

    // 2026 karma kira eşiği: gerçek iki formda aynı karar, ayrı m.21 testi.
    // Gelir yılı seçimi eklendiğinde bu örnekler 2026 seçilerek çalıştırılmalı.
    await js("__y('in-ucret1','0');__y('in-konut','120000');__y('in-isyeri','350000')");
    const byKarma = await js("__m('results')");
    const byIsyeri = () => js("Array.from(document.querySelectorAll('#results tr')).find(r=>r.textContent.includes('İşyeri kirası (brüt)'))?.textContent || ''");
    ok("karma beyan: 350.000 tamamı girer", (await byIsyeri()).includes("beyana girer"));
    ok("karma beyan: 412.000 had ve 70.000 mahsup", byKarma.includes("412.000,00 TL") && byKarma.includes("70.000,00 TL"));
    await js("__y('in-konut','108000')");
    ok("karma beyan: tam hatte girmez", (await byIsyeri()).includes("girmez") && (await js("__m('results')")).includes("400.000,00 TL"));
    await js("__y('in-konut','108000,01')");
    ok("karma beyan: bir kuruş üstünde girer", (await byIsyeri()).includes("beyana girer") && (await js("__m('results')")).includes("400.000,01 TL"));

    console.log("Kira geliri");
    await ac("kira-geliri-vergisi-hesaplama/");
    await js("__y('in-konut','120000');__y('in-isyeri','350000')");
    const kgKarma = await js("__m('results')");
    ok("karma kira: 412.000 had, tam beyan, 70.000 mahsup", kgKarma.includes("412.000,00 TL") && kgKarma.includes("işyeri kirasının tamamı beyana girer") && kgKarma.includes("70.000,00 TL"));
    ok("karma kira: 60.540 tarife, 350.200 matrah", kgKarma.includes("60.540,00 TL") && kgKarma.includes("350.200,00 TL"));
    await js("__y('in-konut','108000')");
    ok("karma kira: tam hadde işyeri hariç", (await js("__m('results')")).includes("400.000,00 TL beyan sınırını aşmıyor"));
    await js("__y('in-konut','108000,01')");
    ok("karma kira: bir kuruş üstünde işyeri dahil", (await js("__m('results')")).includes("400.000,01 TL") && (await js("__m('results')")).includes("işyeri kirasının tamamı beyana girer"));

    console.log("Kredi ve Gerçek Maliyet");
    await ac("kredi-hesaplama/");
    await js("__y('in-anapara','1.000.000');__y('in-faiz','3,5');__y('in-vade','24')");
    var g = await js("({k:document.getElementById('in-kkdf').value,b:document.getElementById('in-bsmv').value,t:document.getElementById('in-tahsis').value,sp:document.getElementById('in-sigorta-pesin').value,sa:document.getElementById('in-sigorta-aylik').value,d:document.getElementById('in-diger').value})");
    function n(s) { return Number(String(s).replace(/\./g, "").replace(",", ".")) || 0; }
    var kp = KR.plan({ anapara: 1000000, aylikFaiz: 3.5, vade: 24, kkdf: n(g.k), bsmv: n(g.b), tahsisOran: n(g.t), sigortaPesin: n(g.sp), sigortaAylik: n(g.sa), digerMasraf: n(g.d) });
    var ekranK = await js("__m('sonuc')");
    ok("aylık taksit motorla aynı", ekranK.indexOf(fmt(kp.aylikOdeme)) >= 0, ekranK + " / " + fmt(kp.aylikOdeme));
    ok("toplam geri ödeme motorla aynı", ekranK.indexOf(fmt(kp.toplamGeriOdeme)) >= 0, ekranK);
    var plan = await js("document.querySelectorAll('#plan-tablo tbody tr').length");
    ok("plan 24 satırı içeriyor", plan >= 24, plan);
    await js("__y('in-anapara','')");
    ok("geçersiz kredi eski senaryoyu gizler", await js("document.querySelector('.sk-kiyas').hidden"));
    ok("boş tutarda uyarı", /Kredi tutarı/.test(await js("__m('sonuc')")));

    console.log("Senaryo karşılaştırmaları");
    const sk = require("../senaryo.js");
    const barlar = sk.grafik([-20, 0, 40]);
    ok("negatif kâr sıfırın solunda ve ölçek ortak", barlar[0][0] < barlar[0][2] &&
      barlar[1][1] === 0 && barlar[2][0] === barlar[2][2] && Math.abs(barlar[0][1] * 2 - barlar[2][1]) < 1e-9);
    ok("sıfır seri sonlu", sk.grafik([0,0,0]).flat().every(Number.isFinite));
    const sinir = sk.senaryolar(100, 10, x => x < 100 ? null : [x, x * 2]);
    ok("alt sınırda hesaplanamayan satır sıfır sayılmaz", !sinir[0].veri && sinir[2].veri[1] === 220);
    /* Alt hesaplar (modlar) modul/<kimlik>/ altında; ana aracın sekmesinde açılır. */
    for (const yol of ["maas-hesaplama","modul/maliyet","modul/mesai","kidem-tazminati-hesaplama","modul/sgdp","kredi-hesaplama","modul/limit","modul/vade","modul/yatirimci"]) {
      await ac(yol + "/");
      if (yol === "kidem-tazminati-hesaplama") {
        /* Yıl değişince eksik parametreyi sessizce önceki yılla doldurma.
           Ardından karşılaştırmayı aynı üç yıllık örnekle sına. */
        ok("kıdem · desteklenmeyen yıl sonuç üretmez", await js(`(() => {
          const yil = document.getElementById("end-year").value;
          if (window.Bordro.parametreler[yil]) return !document.getElementById("results").hidden;
          const mesaj = document.getElementById("msg");
          return document.getElementById("results").hidden && !mesaj.hidden &&
            mesaj.textContent.includes(yil + " yılı için bordro parametreleri tanımlı değil");
        })()`));
        await js("__y('start-year','2023');__y('end-year','2026');__y('start-month','6');__y('end-month','6');__y('start-day','15');__y('end-day','15')");
      }
      ok(yol + " · iki ölçüt, üç oran ve üç senaryo", await js(`(() => {
        const k = document.querySelector(".sk-kiyas");
        if (!k || k.hidden) return false;
        const d = k.querySelectorAll("button");
        const mevcut = () => k.querySelector("tbody tr:nth-child(2)").textContent;
        const once = mevcut();
        return d.length === 5 && [...d].every(b => {
          b.click();
          return b.getAttribute("aria-pressed") === "true" && mevcut() === once &&
            k.querySelectorAll("tbody tr").length === 3 && k.querySelectorAll("svg rect").length === 3 &&
            !/NaN|Infinity|undefined/.test(k.textContent);
        });
      })()`));
    }
    console.log("Çıkış aktarımı");
    await ac("isten-ayrilma-hesaplama/");
    await js("__y('in-brut','70.000');__y('in-ekler','8.000');__y('in-izin','9');__y('in-prim','900')");
    /* Dayanma testi aynı sayfanın "Gelir kesintisi" sekmesi: tıklama çapaya
       gider, alt hesap çerçevede açılır ve aktarılan kaydı okur. */
    await js("document.getElementById('btn-dayanma').click()");
    await bekle(1500);
    await js("window.__c=function(){return document.querySelector('.mod-cerceve').contentDocument};window.__cm=function(id){var e=__c().getElementById(id);return e?e.textContent.replace(/\\s+/g,' ').trim():null}");
    ok("adrese veri yazılmıyor", (await js("location.pathname+location.search+location.hash")) === "/isten-ayrilma-hesaplama/#mod-dayanma");
    ok("kayıt okununca silindi", await js("sessionStorage.getItem('cikis-aktarim')") === null);
    ok("şerit görünüyor", /aktarıldı/.test(await js("__cm('ay-alan')")));
    ok("form doldu", (await js("__c().getElementById('d-brut').value")) === "70.000,00" || (await js("__c().getElementById('d-brut').value")) === "70.000");
    var cp2 = C.hesapla({ iseGiris: "2019-03-15", cikis: "2026-09-30", ciplakBrut: 70000, giydirmeEkleri: 8000, fesihTuru: "isveren", ihbarSuresiCalisildi: false,
      kullanilmayanIzinGunu: 9, son4AyBrutOrtalama: 65000, son3YilPrimGunu: 900, sigortaBaslangici: null });
    var kalemMetin = await js("__cm('r-kalemler')");
    ok("kıdem aynı", kalemMetin.indexOf(new Intl.NumberFormat("tr-TR").format(Math.round(cp2.kidem.net))) >= 0, kalemMetin);

    console.log("Veri durumu");
    var dm = V.metin(V.durum(T.sonAy, bugun));
    for (var s of ["enflasyon-hesaplama/", "modul/reel/", "modul/artis/", "memur-zammi-hesaplama/"]) {
      await ac(s);
      ok(s + " son ayı gösteriyor", (await js("(document.querySelector('[data-veri-durumu]')||{}).textContent")) === dm, await js("(document.querySelector('[data-veri-durumu]')||{}).textContent"));
    }
    await ac("modul/kira/");
    ok("kira sayfası son ayı gösteriyor", /Veri: TÜİK TÜFE/.test(await js("(document.querySelector('[data-veri-durumu]')||{}).textContent")));

    console.log("Senaryo ve takvim");
    await ac("modul/asgari/");
    ok("koruyan zam kartı görünüyor", /Alım gücünü koruyan/.test(await js("__m('as-sonuc')")));
    ok("enflasyon alanı TÜFE ile açılıyor", (await js("document.getElementById('as-enf').value")) === String(T.aylar[T.sonAy].yillik).replace(".", ","));
    await ac("mali-takvim/");
    ok("tam bir sıradaki satır var", await js("document.querySelectorAll('.mt-sirada').length") === 1);
    ok("geçmiş satır ekranda yok", await js("Array.prototype.filter.call(document.querySelectorAll('.mt-olay'),function(l){return l.offsetParent!==null&&l.getAttribute('data-tarih')<new Date().toISOString().slice(0,10)}).length") === 0);
    ok("sayaç doldu", /^(\d+|Bugün|Yarın)$/.test(await js("__m('mt-sayac')")), await js("__m('mt-sayac')"));
    ok("son veri kartı TÜFE'yle aynı", (await js("__m('mt-son-deger')")) === "%" + T.aylar[T.sonAy].yillik.toFixed(2).replace(".", ","));
    ok("14 aylık şerit", await js("document.querySelectorAll('.mt-serit-ay').length") === 14);
    var hepsi = await js("document.querySelectorAll('.mt-olay:not([hidden])').length");
    await js("document.querySelector('#mt-suzgec [data-kim=emekli]').click()");
    var emekli = await js("document.querySelectorAll('.mt-olay:not([hidden])').length");
    ok("süzgeç satırları azaltır", emekli > 0 && emekli < hepsi, emekli + " / " + hepsi);
    ok("süzgeç adreste yalnız #", (await js("location.search + location.hash")) === "#emekli");
    ok("sıradaki süzgece uyar", /zam/i.test(await js("document.querySelector('.mt-sirada').textContent")));
    ok("dosya düğmesi sayıyı söyler", (await js("__m('mt-indir')")) === "Takvime ekle (" + emekli + " tarih)", await js("__m('mt-indir')"));
    ok("Aralık satırı canlı birikim taşıyor", /birikti|Açıklandı/.test(await js("(document.querySelector('.mt-sirada .mt-canli')||{}).textContent||''")));
    /* Yalnız # değişirse yükleme olayı gelmez; önce başka sayfaya gidilir. */
    await ac("enflasyon-hesaplama/");
    await ac("mali-takvim/#arac");
    ok("adresteki süzgeç açılışta uygulanır", await js("document.querySelector('#mt-suzgec [data-kim=arac]').getAttribute('aria-pressed')") === "true");

    console.log("Ana sayfa");
    await ac("");
    var ny = B.hesaplaYil(100000, B.sonYil());
    await js("__y('na-brut','100.000')");
    ok("net maaş aleti Ocak netini motorla aynı verir", (await js("__m('na-net')")) === new Intl.NumberFormat("tr-TR").format(Math.round(ny.aylar[0].net)), await js("__m('na-net')"));
    ok("alet yıllık neti motorla aynı verir", (await js("__m('na-yillik')")) === new Intl.NumberFormat("tr-TR").format(Math.round(ny.toplam.net)) + " TL");
    ok("kaydırıcı girdiyle eşleşir", (await js("document.getElementById('na-kaydirac').value")) === "100000");
    await js("(function(){var k=document.getElementById('na-kaydirac');k.value='200000';k.dispatchEvent(new Event('input',{bubbles:true}))})()");
    ok("kaydırıcı hesabı günceller", (await js("__m('na-net')")) === new Intl.NumberFormat("tr-TR").format(Math.round(B.hesaplaYil(200000, B.sonYil()).aylar[0].net)));
    ok("çizgide 12 ay ve okuma var", await js("document.querySelectorAll('#na-cizim .na-nokta-ay').length") === 12 && /Aralık/.test(await js("__m('na-okuma')")));
    await js("document.querySelectorAll('#na-cizim .na-bolge')[6].dispatchEvent(new PointerEvent('pointerenter'))");
    ok("aya gelince o ay okunur", /^Temmuz:/.test(await js("__m('na-okuma')")), await js("__m('na-okuma')"));
    await js("document.querySelectorAll('#gn-cizim .gn-bolge')[23].dispatchEvent(new PointerEvent('pointerenter'))");
    ok("gündem grafiği son ayı okur", (await js("__m('gn-okuma')")).indexOf("%" + T.aylar[T.sonAy].yillik.toFixed(2).replace(".", ",")) >= 0, await js("__m('gn-okuma')"));
    /* 19 Aralık 2026'dan beri araç kartları yerine dört analiz paneli. */
    for (var tur = 0; tur < 30 && await js("[...document.querySelectorAll('[data-paneller] .panel-grid output')].some(o=>o.textContent.trim()==='—')"); tur++) await new Promise(r => setTimeout(r, 100));
    ok("dört panel değerini yazar", await js("[...document.querySelectorAll('[data-paneller] .panel-grid output')].filter(o=>o.textContent.trim()&&o.textContent.trim()!=='—').length") === 4);
    ok("her panel laboratuvar sayfasına bağlı", await js("[...document.querySelectorAll('[data-paneller] .lab-open')].map(a=>a.pathname).join()") === "/araclar/ucret/,/araclar/sgk/,/araclar/vergi/,/araclar/birikim/");
    ok("gündem panellerden önce", await js("document.getElementById('makaleler').compareDocumentPosition(document.getElementById('projects')) & 4") === 4);
    const takvim = await js("(function(){var today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});var rows=[...document.querySelectorAll('#gn-tarih li[data-tarih]')];return {expected: rows.filter(l=>l.dataset.tarih>=today).slice(0,5).map(l=>l.dataset.tarih),shown: rows.filter(l=>!l.hidden).map(l=>l.dataset.tarih)};})()");
    ok("İstanbul tarihine göre sıradaki en çok beş olay görünüyor", JSON.stringify(takvim.expected) === JSON.stringify(takvim.shown));
    ok("son veri TÜFE'yle aynı", (await js("document.querySelector('.gn-sayi').firstChild.textContent.trim()")) === "%" + T.aylar[T.sonAy].yillik.toFixed(2).replace(".", ","));

    await gonder("Emulation.setDeviceMetricsOverride", { width: 390, height: 800, deviceScaleFactor: 1, mobile: true });
    await ac("");
    ok("telefonda yatay taşma yok", await js("document.documentElement.scrollWidth") <= 390, await js("document.documentElement.scrollWidth"));
    ok("telefonda alet ekrana sığıyor", await js("document.getElementById('net-alet').getBoundingClientRect().right") <= 390);
    await gonder("Emulation.clearDeviceMetricsOverride");

    console.log("Koyu tema");
    await gonder("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
    await ac("mali-takvim/");
    var renk = await js("(function(){var c=getComputedStyle(document.getElementById('mt-indir'));return [c.color,c.backgroundColor]})()");
    function lum(r) {
      var c = r.match(/[\d.]+/g).slice(0, 3).map(function (x) { x = x / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    }
    var la = lum(renk[0]), lb = lum(renk[1]), kr = (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    ok("birincil düğme kontrastı ≥ 4,5", kr >= 4.5, kr.toFixed(2) + " " + renk.join(" / "));
    await gonder("Emulation.setEmulatedMedia", { features: [] });

    ok("sayfalarda yakalanmamış hata yok", hatalar.length === 0, hatalar.join(" | "));
  } catch (e) {
    kalan++;
    console.log("  ✗ test yarıda kaldı → " + e.message);
  }
  ws.close();
  ch.kill();
  sunucu.close();
  console.log("\n" + gecen + " geçti, " + kalan + " kaldı. (formlar)");
  return kalan ? 1 : 0;
}

main().then(function (k) { process.exit(k); });
