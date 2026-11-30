/*
 * "Konut pahalanınca kimin sepeti ağırlaşır?" yazısının hesabı.
 *
 * VERİ (birincil kaynak, 30 Kasım 2026'da TÜİK veri portalında okundu)
 * --------------------------------------------------------------------
 * Paylar: TÜİK Hanehalkı Tüketim Harcaması bültenleri, gelire göre sıralı
 * %20'lik gruplarda tüketim harcamasının türlerine göre dağılımı (%).
 *   2024: bülten 53957 (2 Haziran 2025)   2025: bülten 58010 (2 Haziran 2026)
 * Fiyatlar: TÜİK Tüketici Fiyat Endeksi bültenleri, ana harcama gruplarının
 * bir önceki yılın aynı ayına göre değişimi (%).
 *   Aralık 2025: bülten 58294 (5 Ocak 2026, 2003=100)
 *   Ekim 2026:   bülten 58291 (3 Kasım 2026, 2025=100, COICOP 2018)
 *
 * Bu dosyada yasal parametre yok; yalnız yayımlanmış istatistik var. Yazı,
 * kapak ve sayi-testi aynı fonksiyonları çağırır. Hesap, Öner (2026)
 * çalışma metninin (doi:10.5281/zenodo.23771234) eşitlik (1)'i: tüketilen
 * miktarlar sabitken seçili kalemlerdeki fiyat artışının toplam sepet
 * maliyetine etkisi = Σ pay × artış. Ekim 2026 hesabı yazıya özgüdür.
 */
(function (kok, fabrika) {
  if (typeof module === "object" && module.exports) module.exports = fabrika();
  else kok.KonutSepet = fabrika();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var KALEMLER = ["gida", "konut", "ulastirma"];
  var AD = { gida: "Gıda", konut: "Konut", ulastirma: "Ulaştırma" };

  /* Yüzde, bültende yazdığı gibi bir ondalık. alt: birinci %20, ust: beşinci %20. */
  var PAY = {
    2024: { bulten: 53957, tarih: "2 Haziran 2025",
      alt: { gida: 30.4, konut: 33.2, ulastirma: 10.1 },
      ust: { gida: 12.8, konut: 22.1, ulastirma: 26.6 },
      turkiye: { gida: 18.1, konut: 26.0, ulastirma: 21.6 } },
    2025: { bulten: 58010, tarih: "2 Haziran 2026",
      alt: { gida: 29.2, konut: 38.7, ulastirma: 8.6 },
      ust: { gida: 12.4, konut: 25.7, ulastirma: 25.0 },
      turkiye: { gida: 17.3, konut: 29.3, ulastirma: 20.5 } }
  };

  /* Yıllık değişim, %. */
  var FIYAT = {
    "2025-12": { ad: "Aralık 2025", bulten: 58294, tarih: "5 Ocak 2026",
      gida: 28.31, konut: 49.45, ulastirma: 28.44, genel: 30.89 },
    "2026-10": { ad: "Ekim 2026", bulten: 58291, tarih: "3 Kasım 2026",
      gida: 27.73, konut: 40.24, ulastirma: 36.39, genel: 29.77 }
  };

  var SOK = 0.10;   // senaryo: seçili kalem(ler)de %10

  function pay(yil, grup, kalem) { return PAY[yil][grup][kalem]; }

  /* Sepet maliyeti artışı (%) — oranlar ondalık: { konut: 0.10 }. */
  function etki(yil, grup, oranlar) {
    return Object.keys(oranlar).reduce(function (t, k) { return t + pay(yil, grup, k) * oranlar[k]; }, 0);
  }

  function senaryo(yil, kalemler) {
    var o = {};
    kalemler.forEach(function (k) { o[k] = SOK; });
    var a = etki(yil, "alt", o), u = etki(yil, "ust", o);
    return { alt: a, ust: u, fark: a - u };
  }

  var SENARYOLAR = [
    { ad: "Gıda", kalemler: ["gida"] },
    { ad: "Konut", kalemler: ["konut"] },
    { ad: "Ulaştırma", kalemler: ["ulastirma"] },
    { ad: "Gıda ve konut", kalemler: ["gida", "konut"] },
    { ad: "Üç kalem birlikte", kalemler: KALEMLER }
  ];

  function sokTablosu() {
    return SENARYOLAR.map(function (s) {
      return { ad: s.ad, kalemler: s.kalemler, y2024: senaryo(2024, s.kalemler), y2025: senaryo(2025, s.kalemler) };
    });
  }

  /* Pay farkı (alt − üst), yüzde puan. */
  function payFarki(yil, kalem) { return pay(yil, "alt", kalem) - pay(yil, "ust", kalem); }

  function bilesim(yil) {
    var r = { yil: yil };
    ["alt", "ust"].forEach(function (g) {
      r[g] = {
        gidaKonut: pay(yil, g, "gida") + pay(yil, g, "konut"),
        diger: 100 - KALEMLER.reduce(function (t, k) { return t + pay(yil, g, k); }, 0)
      };
    });
    r.farkGida = payFarki(yil, "gida");
    r.farkKonut = payFarki(yil, "konut");
    r.farkUlastirma = payFarki(yil, "ulastirma");
    r.farkGidaKonut = r.alt.gidaKonut - r.ust.gidaKonut;
    return r;
  }

  /* Gıda ve konut %10 artarken alt grubun aleyhine işleyen farkı sıfırlayan
     ulaştırma artışı (ondalık). */
  function ulastirmaEsigi(yil) {
    return (payFarki(yil, "gida") + payFarki(yil, "konut")) * SOK / -payFarki(yil, "ulastirma");
  }

  /* Gerçek yıllık fiyat değişimleriyle kısmi katkı (yüzde puan). Diğer
     kalemler kapsam dışı; toplam gelir grubu enflasyonu değildir. */
  function katki(payYili, donem) {
    var f = FIYAT[donem], r = { payYili: payYili, donem: donem, ad: f.ad, satirlar: [], alt: 0, ust: 0 };
    KALEMLER.forEach(function (k) {
      var a = pay(payYili, "alt", k) * f[k] / 100, u = pay(payYili, "ust", k) * f[k] / 100;
      r.satirlar.push({ kalem: k, ad: AD[k], artis: f[k], alt: a, ust: u, fark: a - u });
      r.alt += a; r.ust += u;
    });
    r.fark = r.alt - r.ust;
    return r;
  }

  /* Yazının iki karşılaştırması: çalışmadaki (2024 payı × Aralık 2025) ve
     yazıya özgü güncel olan (2025 payı × Ekim 2026). */
  function katkilar() { return { onceki: katki(2024, "2025-12"), guncel: katki(2025, "2026-10") }; }

  /* İzafi kira örneği: konut hizmeti değeri 10.000 TL, %10 artış. */
  var IZAFI = { deger: 10000 };
  function izafiOrnek() { return { deger: IZAFI.deger, artis: IZAFI.deger * SOK }; }

  return {
    KALEMLER: KALEMLER, AD: AD, PAY: PAY, FIYAT: FIYAT, SOK: SOK,
    pay: pay, etki: etki, senaryo: senaryo, sokTablosu: sokTablosu,
    bilesim: bilesim, payFarki: payFarki, ulastirmaEsigi: ulastirmaEsigi,
    katki: katki, katkilar: katkilar, izafiOrnek: izafiOrnek
  };
});
