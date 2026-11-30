#!/usr/bin/env node
/*
 * "Bağ-Kur primi düşük gelirliye ne kadar ağır?" yazısının sayıları.
 * Hepsi bagkur.js üzerinden bordro/sgk-prim.js ve parametrelerden; SGK sayıları
 * SGK kapsamı yazısının veri modülünden. Yıl 2026'ya çivili.
 *
 * Kullanım: node makaleler/bagkur-primi-dusuk-gelirde-ne-kadar-agir/sayi-testi.js
 */
"use strict";

var S = require("../../tools/makale-sayi.js");
var BK = require("./bagkur.js");
var KAP = require("../sgk-kapsami-agustos-2026/kapsam.js");
var t = S.yazi(__dirname);

var T = BK.temel();
function yz(o) { return S.yuzde(o, 1); }

t.dogru("yıl 2026", T.yil === 2026);
t.dogru("oran %35,75 = 21 + 12,5 + 2,25", Math.abs(T.oran - (0.21 + 0.125 + 0.0225)) < 1e-12, String(T.oran));
t.gecsin("oran bileşenleri", "%35,75: malullük, yaşlılık ve ölüm sigortası için %21, genel sağlık sigortası için %12,5 ve kısa vadeli sigorta kolları için %2,25");
t.gecsin("indirimli oran", "5 puan indirimle %" + S.yuzde(T.indirimliOran));
t.gecsin("en düşük prim", "alt sınırı aylık " + S.tl(T.prim) + " TL");
t.gecsin("indirimli prim", "5 puanlık indirimle " + S.tl(T.indirimli) + " TL");
t.gecsin("standfirst formül", S.tl(T.prim) + " TL: brüt asgari ücret (" + S.tam(T.asgari) + " TL) × %" + S.yuzde(T.oran));
t.gecsin("sınırlar", "2026'da alt sınır " + S.tam(T.asgari) + " TL, üst sınır bunun dokuz katı olan " + S.tam(T.tavan) + " TL");
t.dogru("tavan = 9 × asgari", Math.abs(T.tavan - 9 * T.asgari) < 0.01);

/* Tablo satırları ve metindeki seçili oranlar */
BK.tablo().forEach(function (r) {
  var bas = r.asgariMi ? S.tam(r.gelir) + " TL (asgari ücret)" : S.tam(r.gelir) + " TL";
  t.gecsin("satır " + r.gelir, bas + " %" + yz(r.yuk) + " %" + yz(r.yukIndirimli) + " " + S.tl(r.ucretliPrim) + " TL " + r.kat.toFixed(2).replace(".", ","));
});
var satir = {}; BK.tablo().forEach(function (r) { satir[r.gelir] = r; });
t.gecsin("15 bin yük", "15.000 TL kazanan esnafın primi kazancının %" + yz(satir[15000].yuk));
t.gecsin("25 bin yük", "25.000 TL kazananın %" + yz(satir[25000].yuk));
t.gecsin("15 bin ücretli", "toplamı " + S.tl(satir[15000].ucretliPrim) + " TL, yani kazancın %" + S.yuzde(T.ucretliOran));
t.gecsin("15 bin kat", "Bağ-Kur primi bunun " + satir[15000].kat.toFixed(2).replace(".", ",") + " katı");
t.gecsin("100 bin yük", "100.000 TL kazanç için %" + yz(satir[100000].yuk));
t.gecsin("asgaride ücretli", "(" + S.tl(satir[T.asgari].ucretliPrim) + " TL)");
t.dogru("asgaride ücretli primi Bağ-Kur'dan yüksek", satir[T.asgari].ucretliPrim > T.prim);
t.gecsin("yarı eşik", S.tl(T.yariEsik) + " TL'nin altına indiğinde");
t.gecsin("tam eşik", "Kazanç " + S.tl(T.tamEsik) + " TL'nin altındaysa");

/* Ücretli oranları */
t.dogru("ücretli = 15 + 21,75", Math.abs(T.calisanOran - 0.15) < 1e-12 && Math.abs(T.isverenOran - 0.2175) < 1e-12);
t.gecsin("ücretli varsayımı", "çalışan payı %" + S.yuzde(T.calisanOran, 0) + " (sigorta %14 + işsizlik %1), işveren payı imalat dışı 2 puan indirimle %" + S.yuzde(T.isverenOran));

/* GSS */
t.gecsin("GSS primi", "asgari ücretin %" + S.yuzde(T.gssOran, 0) + "'sı, aylık " + S.tl(T.gssPrim) + " TL");
t.gecsin("GSS eşiği", "üçte birinin (" + S.tam(T.gssEsik) + " TL)");
t.gecsin("GSS farkı", "fark ayda " + S.tl(T.prim - T.gssPrim) + " TL, yılda " + S.tl((T.prim - T.gssPrim) * 12) + " TL");

/* SGK 4/b sayıları (kapsam yazısının verisi) */
var a = KAP.K[KAP.ONCE], b = KAP.K[KAP.SON];
t.gecsin("4/b düşüşü", "Ağustos 2026'ya " + S.tam(-KAP.zorunluFark("4b")) + " kişi azaldı");
t.gecsin("tarım 4/b", "Bunun " + S.tam(a.tarimZorunlu4b - b.tarimZorunlu4b) + "'si tarımda");

/* SSS ve JSON-LD aynı sayıları taşır */
t.dogru("SSS JSON-LD'de", t.html.indexOf("Aylık " + S.tl(T.prim) + " TL: brüt asgari ücret") > 0);
t.bitir();
