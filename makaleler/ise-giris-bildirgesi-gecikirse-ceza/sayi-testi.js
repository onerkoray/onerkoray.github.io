#!/usr/bin/env node
/*
 * "İşe giriş bildirgesi gecikirse SGK cezası ne kadar?" yazısının sayıları.
 * Her değer aracın çekirdeğinden (sgk-idari-para-cezasi-hesaplama/hesap.js)
 * gelir. Test önce kanundaki katları ve iki indirimi çekirdekten bağımsız
 * aritmetikle sınar, sonra her rakamın sayfada göründüğünü doğrular.
 * Tablo ve grafik bloklarını tools/sgk-ceza-sayfa.js yazar; burada aynı
 * değerler bir kez daha, görünen metinde aranır.
 *
 * Kullanım: node makaleler/ise-giris-bildirgesi-gecikirse-ceza/sayi-testi.js
 */
"use strict";

var S = require("../../tools/makale-sayi.js");
var C = require("../../sgk-idari-para-cezasi-hesaplama/hesap.js");
var B = require("../../bordro/motor.js");
var t = S.yazi(__dirname);

function tl(v) { return S.tam(v) + " TL"; }
var O = { yil: 2027, ay: 1 };
function h(g) { return C.hesapla(Object.assign({}, O, g)); }
var au = C.asgari(2027, 1);

/* 1 — Kanundaki tutar: bir brüt asgari ücret. */
t.yakin("asgari ücret bordro parametresinden", au, B.donem(B.parametre(2027), 1).asgariBrut, 0);
t.gecsin("42.966 TL", tl(au));
/* Önceki yılın tutarı, fiil tarihi örneğinde (Aralık 2026). */
var au26 = C.asgari(2026, 12);
t.yakin("2026 asgari ücret", au26, B.donem(B.parametre(2026), 12).asgariBrut, 0);
t.gecsin("2026 tutarı sayfada", "2026 asgari ücretiyle (" + tl(au26) + ")");
t.gecsin("2027 tutarı sayfada", "2027 tutarı, " + tl(au) + " geçerli");
t.gecsin("m.102/1-a", "m.102/1-a");

/* 2 — Beş yol, bağımsız aritmetikle. */
var k30 = Math.floor(au / 4 * 3 / 4), k = Math.floor(au * 3 / 4);
var tespit = Math.floor(2 * au * 3 / 4), tekrar = Math.floor(5 * au * 3 / 4);
t.yakin("30 gün + 15 gün", h({ fiil: "iseGiris", sigortali: 1, kendiliginden30: true }).pesin, k30, 0);
t.yakin("30 gün geçti + 15 gün", h({ fiil: "iseGiris", sigortali: 1, kendiliginden30: false }).pesin, k, 0);
t.yakin("tespit + 15 gün", h({ fiil: "iseGiris", sigortali: 1, iseGiris: "tespit" }).pesin, tespit, 0);
t.yakin("tekrar + 15 gün", h({ fiil: "iseGiris", sigortali: 1, iseGiris: "tekrar" }).pesin, tekrar, 0);
t.dogru("tespit edilende kendiliğinden indirimi yok", h({ fiil: "iseGiris", sigortali: 1, iseGiris: "tespit", kendiliginden30: true }).pesin === tespit);
[k30, k, tespit, tekrar, au, 2 * au, 5 * au].forEach(function (v) { t.gecsin("yol tutarı " + v, tl(v)); });
var y = C.yollar(Object.assign({ fiil: "iseGiris", sigortali: 1 }, O));
t.yakin("beş yol", y.length, 5, 0);
t.yakin("en ucuz", y[0].tutar, k30, 0);
t.yakin("en pahalı", y[4].tutar, tekrar, 0);
t.yakin("kat (yuvarlak)", Math.round(tekrar / k30), 20, 0);
t.gecsin("20 kat", "Aradaki 20 katı");
t.gecsin("aralık", tl(k30) + " ile " + tl(tekrar));
t.gecsin("%18,75", "%18,75");
t.yakin("3/16 = %18,75", 3 / 16, 0.1875, 0);
t.gecsin("kuruşlu ara sonuç", S.tam(au) + " × 1/4 × 3/4 = 8.056,13");
t.yakin("8.056,13", Math.round(au * 3 / 16 * 100) / 100, 8056.13, 0.001);

/* 3 — Genelgenin 2017 örneği: 1.777 × 1/4 × 3/4 = 333. */
t.yakin("Genelge örneği", C.hesapla({ fiil: "iseGiris", yil: 2017, ay: 2, asgariUcret: 1777.50, sigortali: 1, kendiliginden30: true }).pesin, 333, 0);
t.gecsin("Genelge örneği sayfada", "1.777 × 1/4 × 3/4 = 333 TL");

/* 4 — Bir gün farkı ve tarih örneği (2 Şubat 2027 salı). */
t.yakin("bir gün", k - k30, 24168, 0);
t.gecsin("bir gün sayfada", "Bir gün, " + tl(k - k30));
t.yakin("2 Şubat 2027 salı", new Date(Date.UTC(2027, 1, 2)).getUTCDay(), 2, 0);
t.gecsin("salı", "2 Şubat 2027 salı");
/* Son gün 1 Şubat pazartesi, iş günü: tatil kaydırması yok. */
t.dogru("1 Şubat 2027 iş günü", C.tatilMi("2027-02-01") === null && C.etkinSonGun("2027-02-01").tarih === "2027-02-01");
/* 30 gün: son günü izleyen günden (2 Şubat) başlar, 30. gün 3 Mart. */
t.dogru("30. gün 3 Mart", new Date(Date.UTC(2027, 1, 2 + 29)).toISOString().slice(0, 10) === "2027-03-03");
t.dogru("araçta da 3 Mart", C.sureler({ sonGun: "2027-02-01" }).otuzSon === "2027-03-03");
t.dogru("3 Mart'ta verilen 30 gün içinde, 4 Mart'ta verilen değil", C.sureler({ sonGun: "2027-02-01", verilis: "2027-03-03" }).kendiliginden30 && !C.sureler({ sonGun: "2027-02-01", verilis: "2027-03-04" }).kendiliginden30);
t.gecsin("3 Mart", "3 Mart'ta biter");
t.gecsin("4 Mart", "4 Mart'ta verilirse");

/* 5 — Kişi sayısı: işe giriş tavansız, beyanname 10'da tavan. */
[1, 3, 10, 25].forEach(function (n) {
  var a = h({ fiil: "iseGiris", sigortali: n, kendiliginden30: true }).pesin;
  var b = h({ fiil: "iseGiris", sigortali: n, iseGiris: "tespit" }).pesin;
  var m = h({ fiil: "mphbAsil", sigortali: n }).pesin;
  t.yakin(n + " kişi işe giriş", a, Math.floor(n * au * 3 / 16), 0);
  t.yakin(n + " kişi tespit", b, Math.floor(n * 2 * au * 3 / 4), 0);
  t.yakin(n + " kişi beyanname", m, Math.floor(Math.floor(Math.min(n * au / 5, 2 * au)) * 3 / 4), 0);
  [a, b, m].forEach(function (v) { t.gecsin(n + " kişi tablosu " + v, tl(v)); });
});
t.dogru("beyanname 10 ve 25 kişide aynı", h({ fiil: "mphbAsil", sigortali: 10 }).teblig === h({ fiil: "mphbAsil", sigortali: 25 }).teblig);
t.gecsin("10 sigortalıda tavan", "10 sigortalıda tavana ulaşılır");
t.gecsin("10 kişi kendiliğinden", tl(h({ fiil: "iseGiris", sigortali: 10, kendiliginden30: true }).pesin));
t.gecsin("10 kişi tespit", tl(h({ fiil: "iseGiris", sigortali: 10, iseGiris: "tespit" }).pesin));

/* 6 — SSS ve kısa cevaptaki düz metin rakamlar. */
t.gecsin("SSS iki kat", "iki asgari ücret, " + tl(2 * au) + "; 15 gün içinde ödenirse " + tl(tespit));
t.gecsin("SSS kendiliğinden", "15 gün içinde ödenirse " + tl(k30) + " tahsil edilir");
/* Kısa cevap ve açıklamadaki aralık düz yazılı: aynı rakamlar. */
t.gecsin("meta aralık", tl(k30) + " ile " + tl(tekrar) + " arasında");

t.bitir();
