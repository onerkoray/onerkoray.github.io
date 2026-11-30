/*
 * "TMS 29 borç oranını nasıl değiştirir?" yazısının hesabı.
 *
 * Örnek firma Öner (2026) çalışma metninden (doi:10.5281/zenodo.22972368),
 * bölüm 3.2, Tablo 1: maddi duran varlıklar fiyat endeksi 100 iken 600
 * birime alınmış, raporlama tarihinde endeks 250; 400 birim parasal varlık,
 * 500 birim parasal borç. Amortisman ve ertelenmiş vergi yok sayılır;
 * özkaynak kalıntıdır. Parasal kalemler düzeltilmez, parasal olmayanlar
 * endeks oranıyla çarpılır.
 *
 * Yazıya özgü: katsayı, alım ayından Aralık 2023'e (TMS 29'un ilk
 * uygulandığı yıl sonu) sitenin TÜFE serisiyle (finans/tufe-endeksi.js,
 * TÜİK TÜFE aylık değişimleri) hesaplanır. TÜİK geçmişi revize etmediği
 * için bu katsayılar sabittir; sayi-testi değerlerini de sabitler.
 */
(function (kok, fabrika) {
  if (typeof module === "object" && module.exports) {
    module.exports = fabrika(require("../../finans/tufe-endeksi.js"));
  } else kok.Tms29Kaldirac = fabrika(kok.TufeEndeksi);
})(typeof globalThis !== "undefined" ? globalThis : this, function (TE) {
  "use strict";

  var FIRMA = { mdv: 600, parasalVarlik: 400, borc: 500 };
  var ORNEK = { alimEndeksi: 100, raporEndeksi: 250 };
  var GECIS = "2023-12";
  var ALIM_YILLARI = [2013, 2018, 2020, 2021, 2022];

  /* Bilanço: k, parasal olmayan kalemin düzeltme katsayısı (1: tarihî maliyet). */
  function bilanco(k) {
    var mdv = FIRMA.mdv * k, toplam = mdv + FIRMA.parasalVarlik, ozk = toplam - FIRMA.borc;
    return { katsayi: k, mdv: mdv, toplam: toplam, ozkaynak: ozk,
      borcVarlik: FIRMA.borc / toplam, borcOzkaynak: FIRMA.borc / ozk };
  }

  function ornek() {
    var k = ORNEK.raporEndeksi / ORNEK.alimEndeksi;
    return { tarihi: bilanco(1), duzeltilmis: bilanco(k), birikimli: k - 1 };
  }

  /* Aralık ayında alınmış varlık için Aralık 2023 katsayısı. */
  function katsayi(yil) { return TE.carpan(yil + "-12", GECIS); }
  function yilTablosu() {
    return ALIM_YILLARI.map(function (y) { return Object.assign({ yil: y }, bilanco(katsayi(y))); });
  }

  /* Tarihî maliyetle aynı görünen iki firma: biri varlığını 2013'te, öteki
     2022'de almış. Düzeltme sonrası borç/varlık farkı. */
  function ikiFirma() { return { eski: bilanco(katsayi(2013)), yeni: bilanco(katsayi(2022)) }; }

  return { FIRMA: FIRMA, ORNEK: ORNEK, GECIS: GECIS, ALIM_YILLARI: ALIM_YILLARI,
    bilanco: bilanco, ornek: ornek, katsayi: katsayi, yilTablosu: yilTablosu, ikiFirma: ikiFirma };
});
