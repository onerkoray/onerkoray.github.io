#!/usr/bin/env node
/*
 * "Kademeli emeklilik tablosu hangi teklifte var?" yazısının sayıları.
 * Teklif satırları TBMM metinlerinden elle (metinler.js); bugünkü kuralın
 * tarihi ve gün şartları emeklilik tarihi motorundan. Sayfadaki her tablo
 * satırı modülden yeniden kurulur ve sayfada aranır. Sorgu günü 8 Aralık
 * 2026'ya çivili: "şart bugün dolmuş" sayıları o güne göre.
 *
 * Kullanım: node makaleler/kademeli-emeklilik-tablosu-teklifler/sayi-testi.js
 */
"use strict";

var S = require("../../tools/makale-sayi.js");
var M = require("./metinler.js");
var E = require("../../ne-zaman-emekli-olurum/hesap.js");
var t = S.yazi(__dirname);

var AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
function ay(d) { return AY[+d.slice(5, 7) - 1] + " " + d.slice(0, 4); }
var AY3 = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
function ayKisa(d) { return AY3[+d.slice(5, 7) - 1] + " " + d.slice(0, 4); }
/* Tablo hücresi: kalın yaş, kısa ay; şart sorgu gününde dolmuşsa işaret ve gizli yazı. */
function hucre(s, k) { return s[k + "Yasi"] + " " + ayKisa(s[k]) + (k !== "yurur" && s[k] <= M.SORGU ? " ✓ , şart dolmuş" : ""); }
function n(x) { return x.toLocaleString("tr-TR"); }
var T = M.METINLER;

/* 1 — Kayıt: sorgu günü, durumlar ve tarihler */
t.dogru("sorgu 8 Aralık 2026", M.SORGU === "2026-12-08");
t.dogru("2/2755 komisyonda", T.t2755.durum === "KOMİSYONDA" && T.t2755.gelis === "2024-12-05" && T.t2755.komisyon === "2024-12-06");
t.dogru("2/3988 komisyonda", T.t3988.durum === "KOMİSYONDA" && T.t3988.gelis === "2026-10-26" && T.t3988.komisyon === "2026-10-28");
t.dogru("2/4068 geri alındı", T.t4068.durum === "GERİ ALINDI" && T.t4068.gelis === "2026-11-16" && T.t4068.iade === "2026-11-24");
t.gecsin("tablo 2/2755", "2/2755 5 Aralık 2024");
t.gecsin("tablo 2/2755 durum", "Komisyonda, 6 Aralık 2024'ten beri");
t.gecsin("tablo 2/3988", "2/3988 26 Ekim 2026");
t.gecsin("tablo 2/3988 durum", "Komisyonda, 28 Ekim 2026'dan beri");
t.gecsin("tablo 2/4068", "2/4068 16 Kasım 2026");
t.gecsin("tablo 2/4068 durum", "komisyonlardan 24 Kasım 2026'da iade");

/* 2 — Teklif satırlarının uçları sayfadaki özetle aynı */
var a55 = T.t2755.satirlar, a68 = T.t4068.satirlar, ab = T.basin.satirlar;
t.dogru("on satır", a55.length === 10 && a68.length === 10 && ab.length === 10);
t.gecsin("2/2755 özeti", "kadın " + a55[0][1] + "→" + a55[9][1] + ", erkek " + a55[0][2] + "→" + a55[9][2] + ") ve prim günü (" + n(a55[0][3]) + "→" + n(a55[9][3]) + ")");
t.gecsin("2/4068 özeti", "kadın " + a68[0][1] + "→" + a68[9][1] + ", erkek " + a68[0][2] + "→" + a68[9][2] + ")");
t.gecsin("SSS basın uçları", "Kadında " + ab[0][1] + ", erkekte " + ab[0][2] + " yaş ve " + n(ab[0][3]) + " günle başlayıp " + ab[9][1] + " ve " + ab[9][2] + " yaş, " + n(ab[9][3]) + " günle biten tablo");
t.gecsin("standfirst basın", "kadında " + ab[0][1] + ", erkekte " + ab[0][2] + " yaşla başlayan kademe tablosu");

/* 3 — Basın tablosu: hiçbir satırı bir metinle aynı değil, farkların biçimi */
var es = M.basinEslesme();
t.dogru("basın 0/10 eşleşme", es.t2755 === 0 && es.t4068 === 0, JSON.stringify(es));
t.gecsin("on satırın hiçbiri", "On satırının hiçbiri Meclis'teki metinlerden birinin satırıyla aynı değil");
var f = M.YILLAR.map(function (y, i) { return { y: y, yas: ab[i][1] - a55[i][1], gun: ab[i][3] - a55[i][3], yas68: a68[i][1] - ab[i][1] }; });
t.dogru("1999-2000 yaş aynı, gün farklı", f[0].yas === 0 && f[1].yas === 0 && ab[0][3] === 6400 && a55[0][3] === 6250 && a55[1][3] === 6325);
t.gecsin("1999-2000 cümlesi", "yaş aynı (" + a55[0][1] + "/" + a55[0][2] + "), gün farklı: tablo " + n(ab[0][3]) + ", teklif " + n(a55[0][3]) + " ve " + n(a55[1][3]));
t.dogru("2001 bir yaş 75 gün", f[2].yas === 1 && f[2].gun === 75);
t.dogru("2002-2008 iki yaş 75 gün", f.slice(3).every(function (x) { return x.yas === 2 && x.gun === 75; }), JSON.stringify(f));
t.gecsin("2002-2008 cümlesi", "2002'den 2008'e her satırda iki yaş ve 75 gün fazla");
t.gecsin("kısa cevap fark", "2002'den 2008'e her satırda 2/2755'in o yılı için yazdığından iki yaş ve 75 gün fazla");
t.gecsin("2008 karşılaştırma", "2008'de teklif " + a55[9][1] + "/" + a55[9][2] + " yaş ve " + n(a55[9][3]) + " gün diyor, tablo " + ab[9][1] + "/" + ab[9][2] + " yaş ve " + n(ab[9][3]) + " gün");
var f68 = f.map(function (x) { return x.yas68; });
t.dogru("2/4068 ile 6-7 yaş", Math.min.apply(null, f68) === 6 && Math.max.apply(null, f68) === 7, f68.join(","));
t.gecsin("2/4068 cümlesi", "her satırda 6 ilâ 7 yaş aşağıda");

/* 4 — Kadın ve erkek tabloları, satır satır */
["kadin", "erkek"].forEach(function (c) {
  M.tablo(c).forEach(function (s) {
    var satir = ay(s.giris) + " " + ["yurur", "t2755", "t3988", "basin", "t4068"].map(function (k) { return hucre(s, k); }).join(" ");
    t.gecsin(c + " " + s.yil, satir);
    var bugun = c === "kadin" ? 58 : 60;
    t.dogru(c + " " + s.yil + " bugünkü yaş", s.yururYasi === bugun && s.yururYol === "tam");
  });
});
var k03 = M.kisi("kadin", 2003);
t.gecsin("kısa cevap 2003", "bugünkü kurala göre " + ay(k03.yurur) + "'de, " + k03.yururYasi + " yaşında emekli oluyor");
t.gecsin("kısa cevap teklifler", "2/2755 " + ay(k03.t2755) + "'yi (" + k03.t2755Yasi + "), 2/3988 yaş aramadığı için " + ay(k03.t3988) + "'ü (" + k03.t3988Yasi + ") veriyor; basındaki tablo " + ay(k03.basin) + "'u (" + k03.basinYasi + ")");

/* 5 — 2/2755: lehine yol hiçbir satırda sonucu değiştirmiyor; 2/4068 en geç girişe kazandırmıyor */
["kadin", "erkek"].forEach(function (c) {
  M.tablo(c).forEach(function (s) {
    var d = c === "kadin" ? 1 : 2, sat = M.satir(T.t2755, s.yil);
    var ham = E.yardimci.ekle(s.dogum, sat[d], 0, 0), g = E.yardimci.gunTarihi(0, sat[3], M.YILLIK_GUN, s.giris).tarih;
    if (g > ham) ham = g;
    t.dogru(c + " " + s.yil + " 2/2755 bugünkünden erken", ham < s.yurur && ham === s.t2755);
  });
  var son = M.tablo(c)[9];
  t.dogru(c + " 2008 2/4068 = bugünkü", son.t4068 === son.yurur);
});
t.gecsin("lehine cümle", "Bu kişide hiçbir satırda sonucu değiştirmiyor");
t.gecsin("2/4068 en geç giriş", "Mart 2008 girişlinin tarihi bugünkü kuralla aynı");

/* 6 — "Şart bugün dolmuş" sayıları */
var d55k = M.dolmusSayisi("kadin", "t2755"), d55e = M.dolmusSayisi("erkek", "t2755");
var d88k = M.dolmusSayisi("kadin", "t3988"), d88e = M.dolmusSayisi("erkek", "t3988");
t.dogru("2/2755 dolmuş 4 ve 3", d55k === 4 && d55e === 3, d55k + " " + d55e);
t.gecsin("2/2755 dolmuş cümlesi", "2/2755'e göre kadında dört, erkekte üç giriş yılında şart bugün dolmuş");
t.dogru("2/3988 dolmuş 8", d88k === 8 && d88e === 8);
var ilk8 = M.tablo("kadin").filter(function (s) { return s.t3988 <= M.SORGU; });
t.dogru("dolmuşlar 1999-2006", ilk8[0].yil === 1999 && ilk8[7].yil === 2006);
t.gecsin("2/3988 dolmuş cümlesi", "1999-2006 arasındaki sekiz giriş yılının hepsinde şart bugün dolmuş");
t.dogru("2/3988 kesintisizde 39", M.tablo("kadin").concat(M.tablo("erkek")).every(function (s) { return s.t3988Yasi === 39 && s.t3988 === s.gun7000; }));

/* 7 — Çalışma yoğunluğu (2/3988), 2003 kadın */
var yg = M.yogunluk("kadin", 2003);
t.dogru("üç yoğunluk", yg.length === 3 && yg[0].yillik === 360 && yg[2].yillik === 180);
var bag = ["7.000 gün", "25 yıl ve 4.500 gün", "25 yıl ve 4.500 gün"];
yg.forEach(function (r, i) {
  t.gecsin("yoğunluk " + r.yillik, r.yillik + " " + ay(r.yurur) + " (" + r.yururYasi + ") " + ay(r.t3988) + " (" + r.t3988Yasi + ") " + bag[i]);
});
/* 270 ve 180 günde bağlayıcı olan 25 yıl yolu: 4500 gün 25 yıldan önce ya da 25 yılın ayında dolar */
var giris03 = M.girisTarihi(2003), yil25 = E.yardimci.ekle(giris03, 25, 0, 0);
[270, 180].forEach(function (g) {
  var g4500 = E.yardimci.gunTarihi(0, 4500, g, giris03).tarih, g7000 = E.yardimci.gunTarihi(0, 7000, g, giris03).tarih;
  t.dogru("yoğunluk " + g + " bağlayıcı 25 yıl", g7000 > yil25 && g4500.slice(0, 7) <= yil25.slice(0, 7));
});

/* 8 — Meta, başlık uzunluğu, SSS JSON-LD ile görünür metin aynı */
var title = (t.html.match(/<title>([^<]*)<\/title>/) || [])[1] || "";
var desc = (t.html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "";
t.dogru("title ≤60", title.length <= 60, title.length);
t.dogru("description ≤165", desc.length <= 165, desc.length);
var jl = JSON.parse(t.html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/)[1]);
var sss = jl["@graph"].filter(function (g) { return g["@type"] === "FAQPage"; })[0].mainEntity;
t.dogru("beş SSS", sss.length === 5);
sss.forEach(function (q) {
  t.gecsin("SSS soru " + q.name, q.name);
  t.gecsin("SSS cevap " + q.name, q.acceptedAnswer.text);
});
/* 9 — Giriş yılına göre 2/2755 yaşı (SSS), grafik başlıkları */
var EK = { 2003: "'te", 2004: "'te", 2005: "'te", 2006: "'da", 2007: "'de", 2008: "'de" };
t.dogru("1999-2002 kadın 43", a55.slice(0, 4).every(function (r) { return r[1] === 43; }) && a55[4][1] !== 43);
t.gecsin("SSS 1999-2002", "kadında 1999-2002 girişlerinde " + a55[0][1]);
a55.slice(4).forEach(function (r) { t.gecsin("SSS " + r[0], r[0] + EK[r[0]] + " " + r[1]); });
t.dogru("erkek her yıl iki yaş fazla", a55.every(function (r) { return r[2] - r[1] === 2; }));
t.gecsin("SSS erkek uçları", "iki yaş fazlası (" + a55[0][2] + "'ten " + a55[9][2] + "'e)");
t.gecsin("SSS gün uçları", "Prim günü " + n(a55[0][3]) + "'den " + n(a55[9][3]) + "'e");
var bek = Math.round((Date.parse(M.SORGU) - Date.parse(T.t2755.komisyon)) / 864e5);
t.gecsin("süreç: 2/2755 bekleme", "komisyonda, " + n(bek) + " gündür");
t.gecsin("süreç başlığı", "Üç teklifin hiçbiri komisyon görüşmesine ulaşmadı");
t.gecsin("basın grafiği başlığı", "Basındaki tablo, 2002'den sonra her satırda 2/2755'ten iki yaş ve 75 gün fazla istiyor");
t.gecsin("yoğunluk grafiği başlığı", "2023 ile 2028 arası; bugünkü kuralda " + yg[0].yurur.slice(0, 4));
t.dogru("basın grafiği gün farkı 1999", ab[0][3] - a55[0][3] === 150);

/* 10 — Basın tablosunun kaynağı: dernek sunumu (s.5), sayfa görüntüsüyle okundu */
t.dogru("basın kaynağı dernek, 9 Ağustos 2026", T.basin.kaynak === "Emeklilikte Adalet Derneği" && T.basin.kaynakTarihi === "2026-08-09");
t.gecsin("kaynak cümlesi", "sunumun 5. sayfası \"Önerilen kademeli yaş ile geçiş tablosu\" başlığını taşıyor");
t.gecsin("2009 sonrası önerisi", "kadında " + T.basin.sonrasi2009[0] + ", erkekte " + T.basin.sonrasi2009[1] + " yaş ve " + n(T.basin.sonrasi2009[2]) + " gün öneriyor");
t.gecsin("kaynaklarda sunum", "Emeklilikte Adalet Derneği sunumu");
t.gecsin("süreç: dernek önerisi", "TBMM kaydı yok · dernek önerisi, Ağustos 2026");

t.gecmesin("tablo uydurmaz: basın satırı teklif diye anılmaz", "taslağa göre");

t.bitir();
