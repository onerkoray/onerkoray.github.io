#!/usr/bin/env node
/*
 * "Ocak 2027 kira artış oranı ne olacak?" yazısının sayıları.
 * Her değer yazının modülünden (kira.js) gelir; modül TCMB'nin TÜFE
 * serisinden endeksi zincirler, geçmiş yenilemeleri kira motoruyla hesaplar.
 * Test önce zinciri TÜİK'in açıkladığı oranlarla ve bağımsız aritmetikle
 * sınar, sonra her rakamın sayfada göründüğünü doğrular.
 *
 * Aralık 2026 TÜFE'si seriye girdiği gün bu test bilerek kırılır: yazı
 * pencereden kesin orana çekilmelidir.
 *
 * Kullanım: node makaleler/ocak-2027-kira-artis-orani/sayi-testi.js
 */
"use strict";

var S = require("../../tools/makale-sayi.js");
var K = require("./kira.js");
var KT = require("../../finans/kira-tufe.js");
var T = require("../../finans/tufe-serisi.js");
var t = S.yazi(__dirname);

function v2(x) { return S.tl(x); }               // 2 ondalık, virgül
function yz(x) { return "%" + v2(x); }

/* 0 — Yazının dayandığı durum: Aralık henüz açıklanmadı. */
var d = K.durum();
t.dogru("Aralık 2026 açıklanmadı", !d.aralikAciklandi,
  "Aralık 2026 TÜFE'si seriye girdi: yazıyı kesin orana çek (kira.js SON_VERI/HEDEF, metin, bu test).");
t.dogru("veri penceresi Kasım 2026", d.sonVeri === "2026-11" && d.hedef === "2026-12");

/* 1 — Zincir, TÜİK'in açıkladığı oranları yeniden üretiyor. */
var dg = K.dogrulama();
t.dogru("zincir son 24 ayda 0,02 puandan yakın", dg.enBuyukFark < 0.02, String(dg.enBuyukFark));
t.yakin("Kasım 2026 oranı zincirle", K.oran12("2026-11", K.endeks), KT.oranlar["2026-11"], 0.02);
t.gecsin("zincir farkı", "en fazla " + v2(dg.enBuyukFark) + " puan ayrışıyor");

/* 2 — Pencere: bağımsız aritmetik. Aralık endeksi = Kasım × (1 + m). */
function bagimsiz(m) {
  var e = K.endeks, son = 0, once = 0;
  for (var i = 1; i <= 11; i++) son += e["2026-" + (i < 10 ? "0" : "") + i];
  son += e["2026-11"] * (1 + m / 100);
  for (var j = 1; j <= 12; j++) once += e["2025-" + (j < 10 ? "0" : "") + j];
  return (son / once - 1) * 100;
}
var pn = K.pencere();
t.yakin("alt uç bağımsız", pn.altOran, bagimsiz(pn.altAylik), 1e-9);
t.yakin("üst uç bağımsız", pn.ustOran, bagimsiz(pn.ustAylik), 1e-9);
t.dogru("pencere son 24 ay: Aralık 2024 – Kasım 2026", pn.ilk === "2024-12" && pn.son === "2026-11");
var son24 = Object.keys(T.aylar).sort().filter(function (a) { return a >= pn.ilk && a <= pn.son; }).map(function (a) { return T.aylar[a].aylik; });
t.yakin("alt uç = 24 ayın en düşüğü", pn.altAylik, Math.min.apply(null, son24), 0);
t.yakin("üst uç = 24 ayın en yükseği", pn.ustAylik, Math.max.apply(null, son24), 0);
var aralik = yz(pn.altOran) + " ile " + yz(pn.ustOran);
t.gecsin("pencere standfirst", "Ocak 2027 kira artış oranı " + aralik + " arasında olacak");
t.gecsin("pencere kısa cevap", v2(pn.altOran).replace(/^/, "%") + " ile " + yz(pn.ustOran) + " arası.");
t.gecsin("pencere SSS", "bu oran " + aralik + " arasında olur");
t.gecsin("pencere tablo", v2(pn.altOran) + "–" + v2(pn.ustOran) + " (beklenen)");
t.dogru("meta description", t.html.indexOf("en yüksek artış " + aralik + " arasında olacak") !== -1);

/* 3 — Duyarlılık: 1 puan Aralık ≈ Kasım endeksi / 12 / 2025 ortalaması. */
var du = K.duyarlilik();
var ort25 = 0; for (var a = 1; a <= 12; a++) ort25 += K.endeks["2025-" + (a < 10 ? "0" : "") + a] / 12;
t.yakin("duyarlılık bağımsız", du, K.endeks["2026-11"] * 0.01 / 12 / ort25 * 100, 1e-9);
t.gecsin("duyarlılık metin", "kira artış oranı yalnız " + v2(du) + " puan yükseliyor");
t.gecsin("duyarlılık diyagram", "aylık enflasyonda 1 puan, oranda " + v2(du) + " puan");

/* 4 — 2005'ten beri en yüksek Aralık. */
var ey = K.enYuksekAralik();
t.dogru("en yüksek Aralık 2021", ey.yil === 2021);
t.gecsin("2021 Aralık", "Aralık 2021'deki " + yz(ey.aylik) + " tekrarlansa bile oran " + yz(K.senaryo(ey.aylik)) + "'te kalıyor");

/* 5 — Senaryo tablosu ve örnek kiralar. */
var st = K.senaryoTablosu();
t.dogru("senaryo artan", st.every(function (r, i) { return !i || r.oran > st[i - 1].oran; }));
st.forEach(function (r) {
  t.gecsin("senaryo " + r.aylik, yz(r.aylik) + " " + r.etiket + " " + yz(r.oran));
  r.kiralar.forEach(function (k, i) {
    t.yakin("kira " + r.aylik + "/" + K.ORNEK_KIRALAR[i], k, S.kurus(K.ORNEK_KIRALAR[i] * (1 + r.oran / 100)), 0.005);
  });
});
var k20a = st[0].kiralar[1], k20u = st.filter(function (r) { return r.aylik === pn.ustAylik; })[0].kiralar[1];
t.gecsin("20.000 TL aralığı", "20.000 TL kira azami artışla " + v2(k20a) + " TL ile " + v2(k20u) + " TL arasına çıkıyor");
t.gecsin("SSS 20.000", "Azami artışla " + v2(k20a) + " TL ile " + v2(k20u) + " TL arasında");
t.gecsin("uçlar arası fark", "20.000 TL kirada ayda " + v2(S.kurus(k20u - k20a)) + " TL");
var uc = st.filter(function (r) { return /^Aralık 202[345] kadar$/.test(r.etiket); }).map(function (r) { return r.oran; });
t.dogru("son üç Aralık satırı", uc.length === 3);
t.gecsin("son üç Aralık", "oran " + yz(Math.min.apply(null, uc)) + " ile " + yz(Math.max.apply(null, uc)) + " arasında kalıyor");

/* 6 — Kasım 2026 ve geçmiş Ocaklar. */
t.gecsin("Kasım oranı", "Kasım 2026 verisiyle açıklanan oran " + yz(d.kasimOrani) + "'tü");
t.gecsin("Kasım yıllık", "Kasım 2026'da yıllık enflasyon " + yz(d.kasimYillik) + ", kira artış oranı " + yz(d.kasimOrani));
t.dogru("kira oranı yıllık enflasyondan yüksek (başlık)", d.kasimOrani > d.kasimYillik);
var oc = K.ocakTarihcesi();
t.gecsin("Ocak 2026 oranı", "Ocak 2026'da uygulanan oran " + yz(oc[4].konut) + "'di");
t.dogru("2023 ve 2024 konutta sınır", oc[1].sinir25 && oc[2].sinir25 && oc[1].konut === 25 && oc[2].konut === 25);
t.yakin("zincir konut bağımsız", K.zincir2022("konut"), S.kurus(S.kurus(S.kurus(S.kurus(10000 * 1.25) * 1.25) * (1 + oc[3].konut / 100)) * (1 + oc[4].konut / 100)), 0.01);
t.gecsin("zincir konut", "Ocak 2026'da " + v2(K.zincir2022("konut")) + " TL'ye çıktı");
t.gecsin("zincir iş yeri", "iş yeri olsaydı " + v2(K.zincir2022("isyeri")) + " TL olurdu");
var tk = K.tepe("kira", "2022-01", "2023-12"), ty = K.tepe("yillik", "2022-01", "2023-12");
t.dogru("kira tepesi üç ay sonra", (+tk.ay.slice(0, 4) * 12 + +tk.ay.slice(5)) - (+ty.ay.slice(0, 4) * 12 + +ty.ay.slice(5)) === 3);
t.gecsin("2022 tepeleri", "yıllık enflasyon Ekim 2022'de " + yz(ty.yillik) + " ile tepe yaptı, kira artış oranı ise üç ay sonra, Ocak 2023'te " + yz(tk.kira));

/* 7 — SSS yapısal verisi görünen SSS ile aynı. */
(function () {
  var ld = JSON.parse(t.html.match(/<script type="application\/ld\+json">\s*(\{[\s\S]*?\})\s*<\/script>/)[1]);
  var faq = ld["@graph"].filter(function (n) { return n["@type"] === "FAQPage"; })[0].mainEntity;
  var gorunen = []; var re = /<details><summary>([^<]+)<\/summary><p>([\s\S]*?)<\/p><\/details>/g, m;
  while ((m = re.exec(t.html))) gorunen.push([m[1], m[2].replace(/<[^>]+>/g, "")]);
  t.dogru("SSS sayısı", faq.length === gorunen.length, faq.length + " ≠ " + gorunen.length);
  faq.forEach(function (q, i) {
    t.dogru("SSS " + (i + 1) + " aynı", gorunen[i] && q.name === gorunen[i][0] && q.acceptedAnswer.text === gorunen[i][1], q.name);
  });
})();

t.bitir("Pencere " + aralik + ".");
