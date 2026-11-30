#!/usr/bin/env node
/*
 * "Mevsimlik çalışan ne zaman emekli olur?" yazısının sayıları.
 * Tarihler sitenin emeklilik motorundan, primler bordro/sgk-prim.js'ten (mevsim.js
 * üzerinden). Yıl 2026'ya çivili.
 *
 * Kullanım: node makaleler/mevsimlik-calisan-ne-zaman-emekli-olur/sayi-testi.js
 */
"use strict";

var S = require("../../tools/makale-sayi.js");
var M = require("./mevsim.js");
var t = S.yazi(__dirname);

var AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
function uzun(iso) { var p = iso.split("-"); return Number(p[2]) + " " + AY[Number(p[1]) - 1] + " " + p[0]; }

var e = M.esik("erkek"), ek = M.esik("kadin");
var aylik = M.istegeAylik();
var tam = M.hesap(360, "erkek");

t.dogru("yıl 2026", M.YIL === 2026);
t.gecsin("eşik (kısa cevap)", "Eşik yılda " + e + " gün.");
t.gecsin("eşik (standfirst)", "yılda en az " + e + " gün prim öderse");
t.gecsin("tam çalışanın tarihi", uzun(tam.tarih));
t.dogru("tam çalışan 65'te", tam.yas.yil === 65 && tam.yas.ay === 0, JSON.stringify(tam.yas));

/* Tablo */
var satir = {};
M.tablo().forEach(function (r) {
  satir[r.yillikGun] = r;
  var yol = r.yol === "tam" ? "7.200 gün" : "5.400 gün";
  var isteg = r.ekAy ? r.ekAy + " ay: " + S.tl(r.ekMaliyet) + " TL" : "gerekmiyor";
  var doldur = r.yillikGun === 360 ? "—" : S.tl(r.tamDoldurma) + " TL";
  t.gecsin("satır " + r.yillikGun, r.yillikGun + " " + uzun(r.tarih) + " " + r.yas.yil + " " + yol + " " + isteg + " " + doldur);
  t.dogru("isteğe bağlı ekle 65'e dönüyor (" + r.yillikGun + ")", r.ekliTarih === tam.tarih, r.ekliTarih);
});

/* Metindeki seçili sayılar */
t.gecsin("120 gün yaş", "Yılda 120 gün ödeyen 70, 100 gün ödeyen 79, 90 gün ödeyen 85 yaşına");
t.dogru("120/100/90 yaşları", satir[120].yas.yil === 70 && satir[100].yas.yil === 79 && satir[90].yas.yil === 85);
t.gecsin("bir ay maliyeti", "2026 rakamıyla bu " + S.tl(satir[120].ekMaliyet) + " TL; boş kalan sekiz ayın tamamını doldurmanın maliyeti " + S.tl(satir[120].tamDoldurma) + " TL");
t.dogru("120 günde bir ay ve sekiz boş ay", satir[120].ekAy === 1 && (360 - 120) / 30 === 8);
t.gecsin("eşiğin altı", "eşiğin " + (e - 120) + " gün altında");
t.gecsin("120 + 30", "120 + 30 = 150 gün");
t.dogru("150 eşiğin üstünde", 150 >= e);
t.gecsin("isteğe bağlı aylık", "brüt asgari ücretin %33'ü, ayda " + S.tl(aylik) + " TL");
t.gecsin("70'ten 65'e", "31 Aralık 2071'den 1 Aralık 2066'ya");
t.dogru("120 gün tarihi", satir[120].tarih === "2071-12-31", satir[120].tarih);
t.gecsin("45 yaşında 7200", "7.200 güne 45 yaşında ulaşır");
t.dogru("7200/360 = 20 yıl", 7200 / 360 === 20);
t.gecsin("kırk yıl", "Kırk yıl boyunca her yıl " + e + " gün ödemek");
t.dogru("40 × eşik ≥ 5400", 40 * e >= 5400 && 40 * (e - 2) < 5400);
t.gecsin("45 yıl", "5.400 gün yılda 120 günle 45 yılda doluyor");
t.dogru("5400 / 120 = 45", 5400 / 120 === 45);

/* Kadın */
t.dogru("kadın eşiği aynı tarih", M.hesap(e, "kadin").tarih === tam.tarih, M.hesap(e, "kadin").tarih);
t.gecsin("kadın 136", "yılda " + e + " gün ödeyen kadın da 1 Aralık 2066'da emekli oluyor");
var kTam = M.hesap(360, "kadin");
t.dogru("kadın tam günle 64", kTam.yas.yil === 64 && ek > 300, JSON.stringify(kTam.yas) + " " + ek);
t.gecsin("kadın 64", "64'te emekli olabiliyor");

/* Bildirim eksiği: 150 → 120 */
t.dogru("150 gün 65'te", satir[150].tarih === tam.tarih);
t.gecsin("bildirim eksiği", "1 Aralık 2066 yerine 31 Aralık 2071");
t.bitir();
