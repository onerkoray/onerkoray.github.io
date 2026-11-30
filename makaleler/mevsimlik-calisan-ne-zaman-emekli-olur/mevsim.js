/*
 * "Mevsimlik çalışan ne zaman emekli olur?" yazısının hesabı.
 *
 * Emeklilik tarihi sitenin emeklilik motorundan (ne-zaman-emekli-olurum/hesap.js:
 * 5510 m.28/2 tam aylık 7200 gün, m.28/3 + Geçici m.6/7-b yaşa 3 yıl eklenerek
 * 5400 gün, 2036 sonrası kademeli 65 yaş), isteğe bağlı prim bordro/sgk-prim.js'ten
 * (5510 m.50-52, %33). Burada yasal sayı yok.
 *
 * Temsilî kişi: 1 Aralık 2026'da 25 yaşında, ilk kez 4/a sigortalı, prim günü yok;
 * her yıl aynı sayıda gün prim ödüyor. Yalnız yılda ödenen gün değişir.
 */
(function (kok, fabrika) {
  if (typeof module === "object" && module.exports) {
    module.exports = fabrika(require("../../ne-zaman-emekli-olurum/hesap.js"), require("../../bordro/sgk-prim.js"));
  } else kok.Mevsim = fabrika(kok.EmeklilikTarihi, kok.SgkPrim);
})(typeof globalThis !== "undefined" ? globalThis : this, function (H, SP) {
  "use strict";

  var YIL = 2026;
  var KISI = { dogum: "2001-12-01", ilkGiris: "2026-12-01", bugun: "2026-12-01", statu: "4a", primGun: 0 };
  var SENARYO = [360, 240, 180, 150, 120, 100, 90];

  function hesap(yillikGun, cinsiyet) {
    var r = H.hesapla(Object.assign({}, KISI, { cinsiyet: cinsiyet || "erkek", yillikGun: yillikGun }));
    return { yillikGun: yillikGun, tarih: r.tarih, yol: r.enErken ? r.enErken.kod : null, yas: r.yasi };
  }

  /* Yaş sınırında (tam gün ödeyenle aynı tarihte) emekli olmak için gereken en az yıllık gün. */
  function esik(cinsiyet) {
    var hedef = hesap(360, cinsiyet).tarih;
    for (var n = 1; n <= 360; n++) if (hesap(n, cinsiyet).tarih === hedef) return n;
    return null;
  }

  /* İsteğe bağlı prim, en düşük kazançtan: aylık (30 gün) ve günlük. */
  function istegeAylik(yil) {
    var asg = SP.sinirlar(yil || YIL).aylikAlt;
    return SP.istegeBagli(asg, yil || YIL).prim;
  }
  function istegeGunluk(yil) { return istegeAylik(yil) / 30; }

  function tablo() {
    /* Boş aylar isteğe bağlı sigortayla tam ay olarak doldurulur: eşiğe yetecek
       en az ay sayısı ve yılın tamamını doldurmanın maliyeti. */
    var e = esik("erkek"), aylik = istegeAylik();
    return SENARYO.map(function (n) {
      var r = hesap(n, "erkek"), ekGun = Math.max(0, e - n), ekAy = Math.ceil(ekGun / 30);
      return { yillikGun: n, tarih: r.tarih, yol: r.yol, yas: r.yas, ekGun: ekGun, ekAy: ekAy,
               ekMaliyet: Math.round(ekAy * aylik * 100) / 100,
               ekliTarih: ekAy ? hesap(n + 30 * ekAy, "erkek").tarih : r.tarih,
               tamDoldurma: Math.round((360 - n) / 30 * aylik * 100) / 100 };
    });
  }

  return { YIL: YIL, KISI: KISI, SENARYO: SENARYO, hesap: hesap, esik: esik, istegeAylik: istegeAylik, istegeGunluk: istegeGunluk, tablo: tablo };
});
