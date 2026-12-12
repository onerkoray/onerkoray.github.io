/*!
 * "Stajyer ücretinin ne kadarını Devlet öder?" yazısının hesabı.
 *
 * KAYNAKLAR (7 Aralık 2026'da okundu)
 *   3308 sayılı Mesleki Eğitim Kanunu (mevzuat.gov.tr metni):
 *     m.25/1  — en az ücret, asgari ücretin NET tutarı üzerinden: 20 ve üzeri
 *               personelde %30, 20'den az personelde %15 (geçici 12 dışında).
 *     m.25/4  — öğrenciye ödenen ücret her türlü vergiden müstesna.
 *     m.25/5  — sigorta primleri asgari ücretin %50'si üzerinden, Bakanlık ve
 *               üniversite bütçesinden.
 *     geçici 12/1 (7346 s.K.) — uygulandığı eğitim yıllarında en az ücret
 *               herkes için net asgari ücretin %30'u; kalfalık yeterliği olan
 *               mesleki eğitim merkezi 12. sınıf öğrencisi için %50.
 *               Devlet katkısı: MEM programı dışındaki okullarda 20'den az
 *               personelde en az ücretin 2/3'ü, 20 ve üzeri personelde 1/3'ü;
 *               MEM programında tamamı. İşsizlik Sigortası Fonundan.
 *               Kamu kurumlarına ödenmez. Uzatma yetkisi "on" eğitim yılı.
 *   7599 sayılı Kanun m.2 ve m.13/a (kabul 3/12/2026; RG 10/12/2026, 33456;
 *     TBMM'de 2/4042 esas numaralı teklif): "on" → "her defasında bir
 *     eğitim ve öğretim yılı olmak üzere on beş"; usul ve esas yetkisi
 *     Bakanlık ve İŞKUR'dan Cumhurbaşkanına; 14/9/2026'dan geçerli olmak
 *     üzere yayımı tarihinde. 11 ve 12 Aralık 2026 Resmî Gazete fihristlerinde
 *     2026-2027 eğitim yılı için uzatma kararı yok (12 Aralık'ta okundu).
 *   5510 sayılı Kanun m.5/1-b (öğrencilere uygulanan sigorta kolları),
 *     m.81/1-d (%6: %1 kısa vadeli + %5 GSS).
 *   Asgari ücret ve işveren oranları: bordro/parametreler.js (tek kaynak).
 *
 * Lisans: MIT — Koray Öner, https://korayoner.dev/
 */
(function (kok, fabrika) {
  if (typeof module === "object" && module.exports) module.exports = fabrika(require("../../bordro/parametreler.js"));
  else kok.StajyerKatki = fabrika(kok.BordroParametreleri);
})(typeof globalThis !== "undefined" ? globalThis : this, function (P) {
  "use strict";

  var YIL = 2026;
  var Y = P[YIL], D = Y.donemler[0], O = Y.oranlar;

  var EN_AZ = 0.30, KALFA = 0.50, M25_KUCUK = 0.15;   // net asgari ücrete oran
  var PRIM_MATRAH = 0.50, PRIM_KISA = 0.01, PRIM_GSS = 0.05;

  var TEKLIF = {
    esasNo: "2/4042", kanun: "7599", madde: 2, eskiYetki: 10, yeniYetki: 15,
    gecerlilik: "2026-09-14", kabul: "2026-12-03", rg: "2026-12-10", uzatmaKontrol: "2026-12-12"
  };

  function kurus(n) { return Math.round(n * 100 + 1e-9) / 100; }

  /* Öğrenci türleri: en az ücretin net asgari ücrete oranı ve Devletin payı. */
  var TURLER = [
    { id: "kucuk", ad: "Meslek lisesi ya da zorunlu stajı olan yükseköğretim öğrencisi, 20'den az çalışanı olan işletme", kisa: "20'den az çalışan", oran: EN_AZ, devlet: 2 / 3 },
    { id: "buyuk", ad: "Meslek lisesi ya da zorunlu stajı olan yükseköğretim öğrencisi, 20 ve üzeri çalışanı olan işletme", kisa: "20 ve üzeri çalışan", oran: EN_AZ, devlet: 1 / 3 },
    { id: "mesem", ad: "Mesleki eğitim merkezi (MESEM) öğrencisi, aday çırak ve çırak", kisa: "MESEM öğrencisi", oran: EN_AZ, devlet: 1 },
    { id: "kalfa", ad: "Kalfalık yeterliği olan MESEM 12. sınıf öğrencisi", kisa: "MESEM 12. sınıf kalfa", oran: KALFA, devlet: 1 }
  ];

  function tablo() {
    return TURLER.map(function (t) {
      var ucret = kurus(D.asgariNet * t.oran), devlet = kurus(ucret * t.devlet);
      return { id: t.id, ad: t.ad, kisa: t.kisa, oran: t.oran, devletOran: t.devlet,
               ucret: ucret, devlet: devlet, isletme: kurus(ucret - devlet) };
    });
  }
  function satir(id) { return tablo().filter(function (r) { return r.id === id; })[0]; }

  /* Asgari ücretle çalışan bir işçinin işverene aylık maliyeti (imalat dışı,
     m.81/ı 2 puan indirimiyle): brüt + SGK işveren + işsizlik işveren. */
  function isciMaliyeti() {
    return kurus(D.asgariBrut * (1 + O.sgkIsveren - O.sgkIsverenIndirim + O.issizlikIsveren));
  }

  /* Geçici 12 uygulanmayan bir yılda 20'den az çalışanlı işletmede m.25/1 tabanı. */
  function m25Kucuk() { return kurus(D.asgariNet * M25_KUCUK); }

  /* Öğrencinin primi: matrah asgari ücretin yarısı; %1 her zaman, GSS %5
     yalnız bakmakla yükümlü olunan kişi değilse. Okul bütçesinden. */
  function prim() {
    var matrah = kurus(D.asgariBrut * PRIM_MATRAH);
    return { matrah: matrah, kisa: kurus(matrah * PRIM_KISA), gssli: kurus(matrah * (PRIM_KISA + PRIM_GSS)) };
  }

  /* Net asgari ücretteki 1.000 TL artışın en az ücrete etkisi. */
  function binTlEtkisi() { return 1000 * EN_AZ; }

  return {
    YIL: YIL, ASGARI_NET: D.asgariNet, ASGARI_BRUT: D.asgariBrut, EN_AZ: EN_AZ, KALFA: KALFA,
    M25_KUCUK: M25_KUCUK, TEKLIF: TEKLIF, TURLER: TURLER,
    tablo: tablo, satir: satir, isciMaliyeti: isciMaliyeti, m25Kucuk: m25Kucuk, prim: prim, binTlEtkisi: binTlEtkisi
  };
});
