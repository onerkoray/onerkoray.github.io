#!/usr/bin/env node
/*
 * "GSS borcu silindi mi?" yazısının sayıları.
 * Aylık prim, asgari ücretten ve 5510 m.81/1-f ile 10602 sayılı CBK'dan
 * elle yeniden kurulur; gss.js ve sayfadaki tabloyla karşılaştırılır.
 * Pencere 2017–2026'ya çivili.
 *
 * Kullanım: node makaleler/gss-borcu-silindi-mi/sayi-testi.js
 */
"use strict";

var S = require("../../tools/makale-sayi.js");
var G = require("./gss.js");
var SC = require("../../sgk-idari-para-cezasi-hesaplama/hesap.js");
var P = require("../../bordro/parametreler.js");
var t = S.yazi(__dirname);

function k(x) { return Math.round(x * 100 + 1e-9) / 100; }
function yz(o) { return S.yuzde(o, 1); }

/* 1 — Oranlar: 2025 parametresi yıl geneli %3; Aralık 2025'i CBK 10602 %6 yapar. */
t.dogru("pencere 2017–2026", G.ILK === 2017 && G.SON === 2026);
t.dogru("parametre 2025 %3, 2026 %6", P[2025].sigortalilik.gssOrani === 0.03 && P[2026].sigortalilik.gssOrani === 0.06);
t.dogru("CBK 10602", G.CBK_10602.no === 10602 && G.CBK_10602.rg === "2025-11-21" && G.CBK_10602.yururluk === "2025-12" && G.CBK_10602.oran === 0.06);
t.dogru("oran geçişi Kasım→Aralık 2025", G.oran(2025, 11) === 0.03 && G.oran(2025, 12) === 0.06 && G.oran(2017, 1) === 0.03 && G.oran(2026, 6) === 0.06);

/* 2 — Aylık primler: elle */
function elle(y, a) {
  var asg = SC.asgari(y, a), o = (y < 2025 || (y === 2025 && a < 12)) ? 0.03 : 0.06;
  return k(asg * o);
}
var top = 0, yillar = {};
for (var y = 2017; y <= 2026; y++) {
  var yt = 0;
  for (var a = 1; a <= 12; a++) {
    var p = elle(y, a);
    if (G.aylik(y, a).prim !== p) t.dogru("aylık " + y + "-" + a, false, G.aylik(y, a).prim + " ≠ " + p);
    yt += p;
  }
  yt = k(yt); yillar[y] = yt; top += yt;
}
top = k(top);
var PN = G.pencere();
t.dogru("toplam modülle aynı", PN.toplam === top, PN.toplam + " ≠ " + top);
t.dogru("bilinen tutarlar 2024 600,08 / 2025 780,17 / 2026 1.981,80", elle(2024, 1) === 600.08 && elle(2025, 1) === 780.17 && elle(2026, 1) === 1981.8);

/* 3 — Tablo satırları */
PN.yillar.forEach(function (r) {
  t.dogru("yıl " + r.yil + " modül", r.toplam === yillar[r.yil]);
  t.gecsin("satır " + r.yil, r.yil + " " + S.tl(elle(r.yil, 1)) + " TL " + S.tl(elle(r.yil, 12)) + " TL " + S.tl(r.toplam) + " TL %" + yz(r.toplam / top));
});
t.gecsin("toplam satırı", "Toplam " + S.tl(top) + " TL %100");

/* 4 — Metindeki seçili sayılar */
var son3 = k(yillar[2024] + yillar[2025] + yillar[2026]), son3p = Math.round(son3 / top * 100);
t.dogru("son üç yıl %79", son3p === 79 && PN.son3 === son3, son3p);
t.dogru("standfirst toplam", t.html.indexOf("2017–2026 prim aslı <strong>" + S.tl(top) + " TL</strong>, bunun <strong>%" + son3p + "'u</strong> son üç yıla ait") > 0);
t.gecsin("standfirst 2017", "Sıradaki yıl olan 2017'nin payı %" + yz(yillar[2017] / top));
t.gecsin("kısa cevap son üç", "bunun " + S.tl(son3) + " TL'si (%" + son3p + ") 2024, 2025 ve 2026'ya ait");
t.gecsin("kısa cevap 2026 payı", "Yalnız 2026'nın payı %" + yz(yillar[2026] / top));
var kat = elle(2026, 1) / elle(2017, 1);
t.gecsin("kat", "2017'de " + S.tl(elle(2017, 1)) + " TL, 2026'da " + S.tl(elle(2026, 1)) + " TL: " + kat.toFixed(1).replace(".", ",") + " katı");
var ilkYedi = G.aralik(2017, 2023), iy = k(yillar[2017] + yillar[2018] + yillar[2019] + yillar[2020] + yillar[2021] + yillar[2022] + yillar[2023]);
t.dogru("2017–2023 toplamı", ilkYedi.toplam === iy);
t.gecsin("2017–2023 payı", "toplamın yalnız %" + Math.round(iy / top * 100) + "'ine dokunur");
t.gecsin("2017 payı paragraf", "2017 toplamın %" + yz(yillar[2017] / top) + "'sini götürür");
t.gecsin("Kasım/Aralık 2025", "Kasım 2025 primi " + S.tl(elle(2025, 11)) + " TL iken Aralık 2025 primi " + S.tl(elle(2025, 12)) + " TL");

/* 5 — Eşik ve 2026 primi */
var esik = k(P[2026].donemler[0].asgariBrut / 3);
t.dogru("eşik", G.esik() === esik, G.esik());
t.gecsin("eşik sayfada", "2026'da " + S.tam(esik) + " TL");
t.gecsin("SSS 2026 primi", "Aylık " + S.tl(elle(2026, 1)) + " TL: brüt asgari ücret " + S.tam(P[2026].donemler[0].asgariBrut) + " TL × %6");
t.dogru("SSS JSON-LD'de", t.html.indexOf('"text": "Aylık ' + S.tl(elle(2026, 1)) + " TL: brüt asgari ücret") > 0);

/* 6 — Silme takvimi */
var kes = G.SILMELER.map(function (s) { return s.kesim; }).join(",");
t.dogru("kesimler 2014–2017, her yıl bir", kes === "2014,2015,2016,2017", kes);
t.dogru("kanunlar", G.SILMELER.map(function (s) { return s.kanun.split(" ")[0]; }).join(",") === "7491,7537,7571,7599");
t.gecsin("tablo 7491", "27 Aralık 2023 7491 geçici 100 1 Ocak 2014 öncesi");
t.gecsin("tablo 7537", "25 Aralık 2024 7537 geçici 105 1 Ocak 2015 öncesi");
t.gecsin("tablo 7571", "24 Aralık 2025 7571 geçici 111 1 Ocak 2016 öncesi");
t.gecsin("tablo 7599", "3 Aralık 2026 7599 geçici 114 1 Ocak 2017 öncesi");
t.dogru("7599 Resmî Gazete tarihi modülde", G.SILMELER[3].rg === "2026-12-10", G.SILMELER[3].rg);

/* 7 — Meta */
var meta = /<meta name="description" content="([^"]*)"/.exec(t.html)[1];
t.dogru("meta pay ve prim", meta.indexOf("%" + son3p + "'u") >= 0 && meta.indexOf(S.tl(elle(2026, 1)) + " TL") >= 0, meta);
var og = /<meta property="og:description" content="([^"]*)"/.exec(t.html)[1];
t.dogru("og toplam", og.indexOf(S.tl(top) + " TL") >= 0 && og.indexOf("%" + son3p + "'u") >= 0, og);

/* 8 — Kural: kişi/parti adı yok; yayım durumu açık. */
t.dogru("kişi/parti adı yok", !/AK Parti|\bMHP\b|\bCHP\b|\bDEM\b|İYİ Parti|Milletvekili [A-ZÇĞİÖŞÜ]/.test(t.html));
t.gecsin("yayım durumu", "7599 sayılı Kanun 10 Aralık 2026'da Resmî Gazete'de yayımlandı ve aynı gün yürürlüğe girdi");
t.dogru("eski bekleme dili kalmadı", !/yayım bekleniyor|yayımlanmadı|yayımlandığı gün yürürlüğe girer/.test(t.html));
t.bitir();
