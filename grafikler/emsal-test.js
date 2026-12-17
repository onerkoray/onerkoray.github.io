#!/usr/bin/env node
/*
 * Türkiye ve emsalleri sayfasının hesabı, ikinci yoldan.
 *
 * Sayfadaki sıra ve medyan grafikler/emsal.js'ten gelir. Bu test aynı
 * sayıları modülü çağırmadan, ülke değerlerini elle sıralayarak yeniden
 * kurar ve üç yolu karşılaştırır: test, modül ve veri.korayoner.dev'in
 * kendi hesabı (veri dosyasındaki "api" alanı). Biri ayrışırsa kırmızı.
 *
 * Kullanım: node grafikler/emsal-test.js
 */
"use strict";

var path = require("path");
var E = require(path.join(__dirname, "emsal.js"));
var V = require(path.join(__dirname, "emsal-verisi.js"));

var hata = 0, sinanan = 0;
function bekle(kosul, mesaj) {
  sinanan++;
  if (!kosul) { hata++; console.error("  HATA  " + mesaj); }
}
function yakin(a, b) { return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)); }

/* 1. Sıra ve medyan: elle. */
V.seriler.forEach(function (s) {
  var u = s.son.ulkeler;
  var tr = u.filter(function (x) { return x.kod === "TUR"; })[0].deger;
  var emsal = u.filter(function (x) { return x.kod !== "TUR" && x.kod !== "EUU"; })
    .map(function (x) { return x.deger; }).sort(function (a, b) { return a - b; });
  var n = emsal.length;
  var med = n % 2 ? emsal[(n - 1) / 2] : (emsal[n / 2 - 1] + emsal[n / 2]) / 2;
  var sira = 1;
  emsal.forEach(function (v) { if (v > tr) sira++; });

  var k = E.konum(s);
  bekle(k.sira === sira && k.toplam === n + 1, s.id + ": modül sırası " + k.sira + "/" + k.toplam + ", test " + sira + "/" + (n + 1));
  bekle(yakin(k.medyan, med), s.id + ": modül medyanı " + k.medyan + ", test " + med);
  bekle(k.enDusuk === emsal[0] && k.enYuksek === emsal[n - 1], s.id + ": emsal aralığı");

  var a = s.son.api;
  bekle(a.sira === sira && a.toplam === n + 1, s.id + ": API sırası " + a.sira + "/" + a.toplam + ", test " + sira + "/" + (n + 1));
  bekle(yakin(a.medyan, med), s.id + ": API medyanı " + a.medyan + ", test " + med);
  bekle(yakin(a.enDusuk, emsal[0]) && yakin(a.enYuksek, emsal[n - 1]), s.id + ": API aralığı");
  bekle(n >= 2, s.id + ": en az iki emsal");
});

/* 2. Eşitlikte Türkiye önce: sentetik. */
var es = E.konum({ son: { donem: "2025", ulkeler: [{ kod: "TUR", deger: 5 }, { kod: "BRA", deger: 5 }, { kod: "MEX", deger: 7 }] } });
bekle(es.sira === 2 && es.toplam === 3, "eşitlikte Türkiye önce (2/3), bulunan " + es.sira + "/" + es.toplam);
bekle(E.medyan([1, 2, 3, 10]) === 2.5 && E.medyan([4, 1, 9]) === 4, "medyan tek ve çift");

/* 3. Manşet: en yüksek ve en düşük sayıları satırlardan yeniden. */
var o = E.ozet(V);
var enY = 0, enD = 0, say = 0;
V.seriler.forEach(function (s) {
  if (s.son.tarihsel) return;
  say++;
  if (s.son.api.sira === 1) enY++;
  if (s.son.api.sira === s.son.api.toplam) enD++;
});
bekle(o.gosterge === say && o.enYuksek.length === enY && o.enDusuk.length === enD,
  "manşet: " + o.gosterge + " gösterge, " + o.enYuksek.length + " en yüksek, " + o.enDusuk.length + " en düşük");

/* 4. Zaman grafikleri: son satır son dönemle aynı; medyanın üstündeki dönem sayısı. */
E.PANELLER.forEach(function (p) {
  var pn = E.panel(V, p.id);
  bekle(pn && pn.satir.length >= 20, p.id + ": geçmiş var");
  if (!pn) return;
  var s = pn.seri;
  bekle(pn.son.donem === s.son.donem, p.id + ": zaman grafiğinin son dönemi " + pn.son.donem + ", özet " + s.son.donem);
  bekle(yakin(pn.son.tr, E.konum(s).tr), p.id + ": son Türkiye değeri");
  var ust = 0;
  s.seyir.forEach(function (r) { if (E.donemYil(r[0]) >= E.PANEL_BAS && r[1] > r[2]) ust++; });
  bekle(ust === pn.ustte, p.id + ": medyan üstü dönem sayısı");
  var sirali = s.seyir.every(function (r, i) { return i === 0 || r[0] > s.seyir[i - 1][0]; });
  bekle(sirali, p.id + ": dönemler sıralı");
});

/* 4b. Sayfadaki cümleler: yayımlanan sayfa aynı sayıları söylüyor mu.
   Ham değerlerden: TR'nin en yüksek olduğu göstergelerden kaçı enflasyon ölçüsü,
   zaman grafiklerinde kaç dönem medyanın üstünde. */
var fs = require("fs");
var sayfaYolu = path.join(__dirname, "emsaller", "index.html");
if (fs.existsSync(sayfaYolu)) {
  var sayfa = fs.readFileSync(sayfaYolu, "utf8");
  var yuksekler = [], enflasyon = 0;
  V.seriler.forEach(function (s) {
    var tr = null, emsal = [];
    s.son.ulkeler.forEach(function (u) { if (u.kod === "TUR") tr = u.deger; else if (u.kod !== "EUU") emsal.push(u.deger); });
    if (s.son.tarihsel || tr === null) return;
    if (emsal.every(function (v) { return tr >= v; })) { yuksekler.push(s); if (s.tema === "enflasyon") enflasyon++; }
  });
  if (enflasyon * 2 >= yuksekler.length && enflasyon >= 2) {
    bekle(sayfa.indexOf(yuksekler.length + " göstergenin " + enflasyon + "'") >= 0,
      "sayfa: en yüksek " + yuksekler.length + " göstergenin " + enflasyon + "'i enflasyon ölçüsü");
  }
  bekle(sayfa.indexOf(o.gosterge + " göstergenin <strong>" + o.enYuksek.length + "'") >= 0, "sayfa: manşet sayıları");
  E.PANELLER.forEach(function (p) {
    var s = V.seriler.filter(function (x) { return x.id === p.id; })[0];
    var n = 0, ust = 0;
    s.seyir.forEach(function (r) { if (E.donemYil(r[0]) >= E.PANEL_BAS) { n++; if (r[1] > r[2]) ust++; } });
    var aranan = " " + n + " ";
    var parca = ust === 0 ? " hiçbirinde" : ust === n ? " hepsinde" : " " + ust + "'";
    var i = sayfa.indexOf('id="ems-' + p.id + '-ad"');
    var cap = sayfa.slice(sayfa.indexOf("<figcaption>", i), sayfa.indexOf("</figcaption>", i));
    bekle(i > 0 && cap.indexOf(aranan) >= 0 && cap.indexOf(parca) >= 0, p.id + ": sayfadaki dönem sayısı " + ust + "/" + n);
  });
}

/* 5. Biçim: Türkçe ondalık ve eksi işareti. */
bekle(E.bicim(34.8812, "yuzde") === "%34,9", "yüzde biçimi");
bekle(E.bicim(18599.44, "USD") === "$18.599", "dolar biçimi");
bekle(E.bicim(-23.46, "yuzde-puan") === "−23,5 puan", "puan biçimi");
bekle(E.donemYazi("2026-11") === "Kasım 2026" && E.donemYazi("2026-Q2") === "2026 Ç2", "dönem yazısı");

if (hata) { console.error(hata + "/" + sinanan + " kontrol düştü."); process.exit(1); }
console.log("Emsal hesabı tutarlı: " + V.seriler.length + " gösterge, " + sinanan + " kontrol.");
