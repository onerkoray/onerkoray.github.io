/*
 * "Bağ-Kur primi düşük gelirliye ne kadar ağır?" yazısının hesabı.
 *
 * Bütün oranlar ve sınırlar bordro/sgk-prim.js üzerinden bordro/parametreler.js'ten
 * gelir; burada yasal sayı yok. Yazı, görsel ve sayi-testi aynı fonksiyonları
 * çağırır.
 *
 * Kurgu: Bağ-Kur (5510 m.4/1-b) priminin matrahı kişinin beyan ettiği kazançtır
 * ve alt sınırı brüt asgari ücrettir (m.82). Gerçek kazancı bunun altında kalan
 * esnaf yine asgari ücret üzerinden öder. "Yük" = aylık prim ÷ aylık kazanç
 * (prim ve vergi öncesi). Ücretlide (4/a) prim gerçek ücret üzerinden alınır;
 * kısmi süreli çalışan da çalıştığı gün kadar öder (m.80), oran sabit kalır.
 */
(function (kok, fabrika) {
  if (typeof module === "object" && module.exports) {
    module.exports = fabrika(require("../../bordro/sgk-prim.js"), require("../../bordro/parametreler.js"));
  } else kok.BagkurYuk = fabrika(kok.SgkPrim, kok.BordroParametreleri);
})(typeof globalThis !== "undefined" ? globalThis : this, function (SP, P) {
  "use strict";

  var YIL = 2026;
  var GELIRLER = [10000, 15000, 20000, 25000, null, 50000, 100000];   // null: brüt asgari ücret

  function temel(yil) {
    yil = yil || YIL;
    var s = SP.sinirlar(yil), asg = s.aylikAlt, bk = SP.bagkur(asg, yil);
    var o = P[yil].oranlar;
    var calisan = o.sgkIsci + o.issizlikIsci;
    var isveren = o.sgkIsveren - o.sgkIsverenIndirim + o.issizlikIsveren;
    var gss = SP.gss(s.aylikAlt, yil);
    return {
      yil: yil, asgari: asg, tavan: s.aylikUst,
      prim: bk.prim, indirimli: bk.indirimli, oran: bk.oran, indirimliOran: bk.indirimliOran,
      ucretliOran: calisan + isveren, calisanOran: calisan, isverenOran: isveren,
      gssPrim: gss.prim, gssEsik: gss.esik, gssOran: gss.oran,
      /* Primin kazancın yarısına ve tamamına eşit olduğu kazanç. */
      yariEsik: bk.prim / 0.5, tamEsik: bk.prim,
      tavanPrim: SP.bagkur(s.aylikUst, yil).prim
    };
  }

  /* Kazanç basamaklarında Bağ-Kur yükü ve aynı kazancın ücretli karşılığı. */
  function tablo(yil) {
    var t = temel(yil);
    return GELIRLER.map(function (g) {
      var gelir = g == null ? t.asgari : g;
      return {
        gelir: gelir, asgariMi: g == null,
        yuk: t.prim / gelir, yukIndirimli: t.indirimli / gelir,
        ucretliPrim: Math.round(gelir * t.ucretliOran * 100) / 100,
        kat: t.prim / (gelir * t.ucretliOran)
      };
    });
  }

  return { YIL: YIL, temel: temel, tablo: tablo };
});
