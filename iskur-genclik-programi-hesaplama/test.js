#!/usr/bin/env node
/*!
 * İŞKUR GÜÇ programları — doğrulama. Çalıştırma:
 *   node iskur-genclik-programi-hesaplama/test.js
 *
 * Beklenenler İŞKUR'un kendi metinlerinden ve elle sayılan takvimden:
 *   - 1.375 TL/gün, 140 fiili gün, 10 ay, haftada 3 gün (İUP'de ilk dört
 *     hafta 5 gün), hane geliri net asgari ücretin 3 (Gençlik) ve 2 (İUP) katı;
 *   - İŞKUR'un "aylık 6.875–19.250 TL" aralığı = 5 ve 14 katılım günü;
 *   - takvim, motorun dışında gün gün yeniden sayılır.
 */
"use strict";
var I = require("./hesap.js");
var B = require("../bordro/motor.js");

var gecen = 0, kalan = 0;
function ok(ad, kosul, ek) {
  if (kosul) { gecen++; console.log("  ✓ " + ad); }
  else { kalan++; console.log("  ✗ " + ad + (ek !== undefined ? "  → " + ek : "")); }
}
function yakin(a, b, t) { return isFinite(a) && isFinite(b) && Math.abs(a - b) <= (t == null ? 0.01 : t); }
function baslik(s) { console.log("\n" + s); }
function hata(f, desen) { try { f(); return false; } catch (e) { return desen.test(e.message); } }

baslik("İŞKUR'un açıkladığı sabitler");
ok("günlük cep harçlığı 2026: 1.375 TL", I.gunluk(2026) === 1375);
ok("toplam en çok 140 fiili gün, program en çok 10 ay", I.AZAMI_FIILI_GUN === 140 && I.AZAMI_AY === 10);
ok("prim oranı %5,5 (5510 m.5/1-e)", I.PRIM_ORANI === 0.055);
ok("İŞKUR'un aylık 6.875 TL'si = 5 gün", 5 * I.gunluk(2026) === 6875);
ok("İŞKUR'un aylık 19.250 TL'si = 14 gün", 14 * I.gunluk(2026) === 19250);
ok("kişi başı tavan: 140 × 1.375 = 192.500 TL = 19.250 × 10", 140 * 1375 === 192500 && 19250 * 10 === 192500);
ok("açıklanmamış yılın tutarı yok", I.gunluk(2027) === null);

baslik("Hane geliri sınırı");
var net = B.donem(B.parametre(2026), 10).asgariNet;
/* Net asgari ücret bordro parametresinden; burada kopyası tutulmaz. */
ok("net asgari ücret motordan geliyor", net > 0 && I.netAsgari(2026, 10) === net);
ok("Gençlik: 3 × net", yakin(I.haneSiniri("genclik", 2026, 10), 3 * net));
ok("İUP: 2 × net", yakin(I.haneSiniri("iup", 2026, 10), 2 * net));
ok("İUP sınırında uygun, 1 TL üstünde değil", I.haneUygun("iup", 2 * net, 2026, 10).uygun === true && I.haneUygun("iup", 2 * net + 1, 2026, 10).uygun === false);
ok("yurtta kalan için sınır aranmaz", I.haneUygun("genclik", 999999, 2026, 10, true).uygun === true);


/* Gerçek form girdileri: boş veya bozuk gelir sıfır değildir. */
["", " ", null, undefined, -1, "-1", "45.000x", "abc", "1e3", "4.5.000",
  "84.226,501", 84226.501, NaN, Infinity, "90071992547409,92"].forEach(function (girdi) {
  var h = I.haneUygun("genclik", girdi, 2026, 11, false);
  ok("belirsiz/geçersiz gelir: " + String(girdi), h.uygun === null && h.neden === "gelir");
});
[0, "0", "45.000", "45 000", "45000", "84226.50", "84.226,50", 84226.50].forEach(function (girdi) {
  ok("geçerli gelir: " + String(girdi), I.haneUygun("genclik", girdi, 2026, 11, false).uygun === true);
});
ok("Gençlik tam sınır, bir kuruş üstü", I.haneUygun("genclik", "84.226,50", 2026, 11).fark === 0 &&
  I.haneUygun("genclik", "84.226,51", 2026, 11).uygun === false &&
  I.haneUygun("genclik", "84.226,51", 2026, 11).fark === -0.01);
ok("İUP tam sınır, bir kuruş üstü", I.haneUygun("iup", "56.151,00", 2026, 11).uygun === true &&
  I.haneUygun("iup", "56.151,01", 2026, 11).uygun === false);
ok("Yurt muafiyeti gelir bilinmese de korunur", I.haneUygun("genclik", "", 2026, 11, true).uygun === true &&
  I.haneUygun("genclik", "", 2026, 11, true).toplu === true);
ok("Bilinmeyen sınır kesin uygunluk değil", I.haneUygun("genclik", 0, 2099, 1, false).uygun === null &&
  I.haneUygun("genclik", 0, 2099, 1, false).neden === "sinir");
/* Kuruş eşitliği regresyonu: yalnız test için 2027 net ücretini taklit et,
   yayımlanmamış günlük ödeme/tam bordro yılı ekleme. */
(function () {
  var vm = require("node:vm"), source = require("node:fs").readFileSync(require("node:path").join(__dirname, "hesap.js"), "utf8");
  var moduleStub = { exports: {} };
  vm.runInNewContext(source, { module: moduleStub, require: function () {
    return { parametre: function (y) { return y; }, donem: function () { return { asgariNet: 36521.10 }; } };
  } });
  var T = moduleStub.exports;
  ok("2027 örnek net ücret: kuruş eşitliği", T.haneSiniri("genclik", 2027, 1) === 109563.30 &&
    T.haneUygun("genclik", "109.563,30", 2027, 1).uygun === true &&
    T.haneUygun("genclik", "109.563,31", 2027, 1).uygun === false &&
    T.gunluk(2027) === null);
})();

/* Bağımsız sayım: başlangıçtan 10 ay boyunca, haftanın ilk k iş günü. */
function elle(bas, haftaGunuSayisi, ilkHafta, ilkGun, hak) {
  var p = bas.split("-").map(Number), t0 = Date.UTC(p[0], p[1] - 1, p[2]);
  var son = new Date(Date.UTC(p[0], p[1] - 1 + 10, p[2] - 1)).getTime();
  var pzt = t0 - ((new Date(t0).getUTCDay() + 6) % 7) * 864e5;
  var sayac = 0, aylar = {};
  for (var h = 0; sayac < hak && pzt + h * 7 * 864e5 <= son; h++) {
    var k = h < ilkHafta ? ilkGun : haftaGunuSayisi, n = 0;
    for (var d = 0; d < 5 && n < k && sayac < hak; d++) {
      var t = pzt + (h * 7 + d) * 864e5;
      if (t < t0 || t > son) continue;
      n++; sayac++;
      var ay = new Date(t).toISOString().slice(0, 7);
      aylar[ay] = (aylar[ay] || 0) + 1;
    }
  }
  return { gun: sayac, aylar: aylar };
}

baslik("Takvim: Gençlik Programı, haftada 3 gün, 2 Kasım 2026");
var g = I.takvim({ program: "genclik", baslangic: "2026-11-02", haftalikGun: 3 });
var ge = elle("2026-11-02", 3, 0, 3, 140);
ok("gün sayısı elle sayımla aynı", g.toplamGun === ge.gun, g.toplamGun + " / " + ge.gun);
ok("on ayda 140 güne ulaşmıyor", g.toplamGun < 140 && g.sinirDoldu === null);
ok("ay ay gün dağılımı elle sayımla aynı", g.aylar.every(function (a) { return ge.aylar[a.ay] === a.gun; }));
ok("beş haftalı ayda 15 gün: 20.625 TL (19.250 aylık tavan değil)", g.aylar.some(function (a) { return a.gun === 15 && a.tutar === 20625; }));
ok("2027 günleri 2026 tutarıyla ve işaretli", g.tutarVarsayimi === true && g.aylar.filter(function (a) { return a.ay >= "2027"; }).every(function (a) { return a.varsayim; }));
ok("toplam = gün × 1.375", g.toplam === g.toplamGun * 1375);
ok("emeklilik prim gününe eklenen: 0", g.primGunEmeklilik === 0);

baslik("Takvim: İşgücü Uyum Programı (NEET), 2 Kasım 2026");
var u = I.takvim({ program: "iup", baslangic: "2026-11-02" });
var ue = elle("2026-11-02", 3, 4, 5, 140);
ok("ilk dört hafta 5 gün: kasımda 21 gün, 28.875 TL", u.aylar[0].ay === "2026-11" && u.aylar[0].gun === 21 && u.aylar[0].tutar === 28875);
ok("gün sayısı elle sayımla aynı", u.toplamGun === ue.gun);
ok("140 güne ulaşır: 192.500 TL", u.toplamGun === 140 && u.toplam === 192500 && u.sinirDoldu !== null);
var u2 = I.takvim({ program: "iup", baslangic: "2026-11-02", oncekiGun: 100 });
ok("daha önce 100 gün yararlanan için kalan 40 gün", u2.toplamGun === 40 && u2.toplam === 55000);

baslik("Hatalar");
ok("Gençlik'te haftada 4 gün olmaz", hata(function () { I.takvim({ program: "genclik", baslangic: "2026-11-02", haftalikGun: 4 }); }, /1 ile 3/));
ok("140 günü dolduran yeniden yararlanamaz", hata(function () { I.takvim({ program: "iup", baslangic: "2026-11-02", oncekiGun: 140 }); }, /140/));
ok("tarih yoksa hata", hata(function () { I.takvim({ program: "iup", baslangic: "" }); }, /tarih/));

baslik("Net asgari ücretle karşılaştırma");
var k = I.asgariKarsilastirma(2026, 10);
ok("aylık 19.250, net asgarinin %68,6'sı", yakin(k.oran, 19250 / net, 1e-9) && k.oran.toFixed(3) === "0.686");
ok("saat başına 183,33 TL; net asgari 124,78 TL", yakin(k.saatlik, 1375 / 7.5) && yakin(k.asgariSaatlik, net / 225));

baslik("Fiili gün hesabı");
[0, 3, 12, 14, I.AZAMI_FIILI_GUN].forEach(function (n) {
  ok(n + " günlük ödeme", I.katilimTutari(2026, n) === I.gunluk(2026) * n);
});
[-1, 1.5, NaN, I.AZAMI_FIILI_GUN + 1].forEach(function (n) {
  ok("Geçersiz gün " + n, I.katilimTutari(2026, n) === null);
});
ok("Açıklanmamış tutarı sıfır gösterme", I.katilimTutari(2099, 1) === null);
baslik("Sayfa başlığındaki tutar motordan");
(function () {
  var html = require("fs").readFileSync(require("path").join(__dirname, "index.html"), "utf8");
  var tt = (/<title>([^<]*)<\/title>/.exec(html) || ["", ""])[1];
  [3, 12].forEach(function (gun) {
    var tutar = I.katilimTutari(2026, gun).toLocaleString("tr-TR") + " TL";
    ok(gun + " günlük katılım örneği", html.includes(gun + " gün katılırsanız " + tutar), tutar);
  });
  ok("<title> günlük tutarı GUNLUK'tan", tt.indexOf("Günde " + I.gunluk(2026).toLocaleString("tr-TR") + " TL") >= 0, tt);
})();

baslik("Form katmanı: gerçek sayfa kodunda hane şartı");
(function () {
  var vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");
  var nodes = {};
  function node(id) {
    if (!nodes[id]) {
      nodes[id] = { value: "", textContent: "", className: "", hidden: false, listeners: {}, attrs: {},
        classList: { add: function () {}, remove: function () {} },
        setAttribute: function (a, v) { this.attrs[a] = v; },
        addEventListener: function (a, f) { this.listeners[a] = f; } };
    }
    return nodes[id];
  }
  node("ig-fiili").valueAsNumber = 12;
  node("i-bas").value = "2026-11-02"; node("i-gun").value = "3";
  node("i-once").value = "0"; node("i-hane").value = "45.000"; node("i-yurt").value = "hayir";
  var engine = Object.assign({}, I), doc = {
    getElementById: node, querySelector: function () { return { textContent: "2026" }; },
    querySelectorAll: function () { return []; }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "script.js"), "utf8"), {
    window: { IskurGuc: engine, addEventListener: function () {} }, document: doc, Intl: Intl,
    setTimeout: function (fn) { fn(); return 1; }, clearTimeout: function () {}
  });
  function gir(gelir, yurt) {
    node("i-hane").value = gelir; node("i-yurt").value = yurt || "hayir";
    node("ig-form").listeners.change();
    return node("o-rozet");
  }
  var belirsiz = ["", " ", "-1", "45.000x", "abc"].every(function (g) {
    var r = gir(g);
    return r.textContent === "Geçerli hane geliri girin" && r.className === "ig-rozet ig-belirsiz" &&
      node("i-hane").attrs["aria-invalid"] === "true" && node("o-toplam").textContent === "181.500 TL" &&
      node("o-not").textContent.indexOf("2027 günleri") >= 0;
  });
  ok("Boş/geçersiz form, nötr sonuç ve ayrı ödeme tahmini", belirsiz);
  ok("Açık 0 geçerli; alan hata durumu kalkar", gir("0").className === "ig-rozet ig-iyi" &&
    node("i-hane").attrs["aria-invalid"] === "false");
  ok("Formda bir kuruş aşımı gerçek ret", gir("84.226,50").className === "ig-rozet ig-iyi" &&
    gir("84.226,51").className === "ig-rozet ig-kotu");
  ok("Yurt muafiyeti boş gelirle bağımsız", gir("", "evet").textContent === "Hane şartı aranmaz" &&
    node("i-hane").attrs["aria-invalid"] === "false");
  engine.haneUygun = function () { return { uygun: null, sinir: null, neden: "sinir" }; };
  var r = gir("0");
  ok("Bilinmeyen tarife formda yeşil değil", r.className === "ig-rozet ig-belirsiz" &&
    r.textContent === "Hane geliri sınırı bilinmiyor" && node("i-hane").attrs["aria-invalid"] === "false");
})();

console.log("\n" + gecen + " geçti, " + kalan + " kaldı.");
process.exit(kalan ? 1 : 0);
