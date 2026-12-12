#!/usr/bin/env node
/*
 * "Stajyer ve çırak ücretinin ne kadarını Devlet öder?" yazısının sayıları.
 * Oranlar 3308 m.25 ve geçici 12'den elle; asgari ücret parametre dosyasından
 * (tek kaynak). katki.js ve sayfadaki metinle karşılaştırılır. Yıl 2026'ya çivili.
 *
 * Kullanım: node makaleler/stajyer-ucreti-devlet-katkisi/sayi-testi.js
 */
"use strict";

var S = require("../../tools/makale-sayi.js");
var K = require("./katki.js");
var P = require("../../bordro/parametreler.js")[2026];
var t = S.yazi(__dirname);

function k(x) { return Math.round(x * 100 + 1e-9) / 100; }
var NET = P.donemler[0].asgariNet, BRUT = P.donemler[0].asgariBrut;

/* 1 — Parametre ve kural */
t.dogru("yıl 2026, yıl başı dönemi", K.YIL === 2026 && P.donemler[0].ay === 1);
t.dogru("net asgari modülle aynı", K.ASGARI_NET === NET && K.ASGARI_BRUT === BRUT);
t.dogru("oranlar %30 / %50 / %15", K.EN_AZ === 0.30 && K.KALFA === 0.50 && K.M25_KUCUK === 0.15);
t.dogru("teklif 10 → 15, 14 Eylül 2026", K.TEKLIF.eskiYetki === 10 && K.TEKLIF.yeniYetki === 15 && K.TEKLIF.gecerlilik === "2026-09-14" && K.TEKLIF.kabul === "2026-12-03");

/* 2 — Tablo: elle kurulan beklenti */
var enAz = k(NET * 0.30), kalfa = k(NET * 0.50);
var bek = {
  kucuk: [enAz, k(enAz * 2 / 3)], buyuk: [enAz, k(enAz / 3)],
  mesem: [enAz, enAz], kalfa: [kalfa, kalfa]
};
K.tablo().forEach(function (r) {
  var b = bek[r.id];
  t.dogru("satır " + r.id + " modül", r.ucret === b[0] && r.devlet === b[1] && r.isletme === k(b[0] - b[1]), JSON.stringify(r));
  t.gecsin("satır " + r.id + " sayfa", r.ad + " " + S.tl(r.ucret) + " TL " + S.tl(r.devlet) + " TL " + S.tl(r.isletme) + " TL");
});
t.dogru("dört satır", K.tablo().length === 4);

/* 3 — Karşılaştırma ve taban */
var isci = k(BRUT * (1 + 0.2175 - 0.02 + 0.02));
t.dogru("işçi maliyeti", K.isciMaliyeti() === isci, K.isciMaliyeti());
t.dogru("işveren oranları 2026", P.oranlar.sgkIsveren === 0.2175 && P.oranlar.sgkIsverenIndirim === 0.02 && P.oranlar.issizlikIsveren === 0.02);
var kc = K.satir("kucuk"), by = K.satir("buyuk");
var pk = Math.round(kc.isletme / isci * 100), pb = Math.round(by.isletme / isci * 100);
t.dogru("pay yuvarlaması 7 ve 14", pk === 7 && pb === 14, pk + " " + pb);
t.gecsin("kısa cevap küçük", "Küçük işletmede " + S.tl(kc.isletme) + " TL: asgari ücretli bir işçinin işverene maliyetinin (" + S.tl(isci) + " TL) %" + pk + "'si");
t.gecsin("kısa cevap büyük", "Büyük işletmede " + S.tl(by.isletme) + " TL, yani %" + pb + "'ü");
t.gecsin("karşılaştırma paragrafı", "imalat dışında 2 puanlık prim indirimiyle " + S.tl(isci) + " TL");
var m25 = k(NET * 0.15);
t.dogru("m.25 küçük taban", K.m25Kucuk() === m25);
t.gecsin("m.25 taban sayfada", "2026 rakamıyla " + S.tl(m25) + " TL");
t.dogru("katkılı işletme payı m.25 tabanının altında", kc.isletme < m25);
t.dogru("öğrencinin eline geçen tabanın iki katı", Math.abs(enAz / m25 - 2) < 0.001);

/* 4 — Standfirst, kısa cevap, SSS */
t.gecsin("standfirst", "en az ücret aylık " + S.tl(enAz) + " TL: net asgari ücretin (" + S.tl(NET) + " TL) %30'u");
t.gecsin("standfirst devlet", "üçte ikisini, " + S.tl(kc.devlet) + " TL'sini");
t.gecsin("standfirst işletme", "işletmeye " + S.tl(kc.isletme) + " TL kalıyor");
t.gecsin("kısa cevap kalfa", "%50, yani " + S.tl(kalfa) + " TL");
t.gecsin("SSS formül", S.tl(NET) + " TL × %30 = " + S.tl(enAz) + " TL");
t.dogru("SSS JSON-LD'de", t.html.indexOf('"text": "Net asgari ücretin %30\'u: ' + S.tl(NET) + " TL × %30 = " + S.tl(enAz) + " TL.") > 0);

/* 5 — Prim */
var mat = k(BRUT * 0.5);
t.dogru("prim modül", K.prim().matrah === mat && K.prim().kisa === k(mat * 0.01) && K.prim().gssli === k(mat * 0.06), JSON.stringify(K.prim()));
t.gecsin("prim sayfa", "2026'da matrah " + S.tam(mat) + " TL; %1 kısa vadeli sigorta primi aylık " + S.tl(k(mat * 0.01)) + " TL, genel sağlık sigortası da uygulanıyorsa (%5 daha) " + S.tl(k(mat * 0.06)) + " TL");

/* 6 — 2027 duyarlılığı */
t.dogru("1.000 TL → 300 TL", K.binTlEtkisi() === 300);
t.gecsin("duyarlılık sayfada", "her 1.000 TL artış en az ücreti 300 TL artırır");

/* 7 — Meta */
var meta = /<meta name="description" content="([^"]*)"/.exec(t.html)[1];
t.dogru("meta en az ve devlet", meta.indexOf(S.tl(enAz) + " TL") >= 0 && meta.indexOf(S.tl(kc.devlet) + " TL") >= 0, meta);
var og = /<meta property="og:description" content="([^"]*)"/.exec(t.html)[1];
t.dogru("og işletme ve pay", og.indexOf(S.tl(kc.isletme) + " TL") >= 0 && og.indexOf("%" + pk + "'si") >= 0, og);

/* 8 — Sitenin kuralı: kişi ve parti adı yok; uzatma kararı yayımlanmadan "ödeniyor" denmez. */
t.dogru("7599, RG 10 Aralık 2026", K.TEKLIF.kanun === "7599" && K.TEKLIF.rg === "2026-12-10");
t.dogru("kişi/parti adı yok", !/AK Parti|\bMHP\b|\bCHP\b|\bDEM\b|İYİ Parti|Milletvekili [A-ZÇĞİÖŞÜ]/.test(t.html));
t.gecsin("yayım durumu", "Madde 10 Aralık 2026'da, 14 Eylül 2026'dan geçerli olmak üzere yürürlüğe girdi");
t.gecsin("uzatma kararı durumu", "12 Aralık 2026'ya kadar Resmî Gazete'de 2026-2027 eğitim yılı için böyle bir karar yayımlanmadı");
t.dogru("eski bekleme dili kalmadı", !/yayımlanmadı\. Yayımlanınca|kanunun yayımına|Genel Kurul'da kabul edilen/.test(t.html));
t.bitir();
