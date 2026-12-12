/*!
 * "GSS borcu silindi mi?" yazısının hesabı.
 *
 * Soru: 60/1-(g) kapsamındaki (başka güvencesi olmayan, gelir testinde kişi
 * başı geliri asgari ücretin üçte birini aşan ya da testi yaptırmayan) kişinin
 * ödenmemiş genel sağlık sigortası primleri hangi yıllarda birikiyor ve her
 * Aralık tekrarlanan silme maddesi bunun ne kadarına dokunuyor?
 *
 * KAYNAKLAR (7 Aralık 2026'da okundu; mevzuat.gov.tr 5510 metni ve dipnotları)
 *   m.80, ikinci fıkra (6824 s.K., 1/4/2017): 60/1-g için prime esas kazanç,
 *     m.82'deki günlük alt sınırın otuz günlük tutarı = brüt asgari ücret.
 *   m.81/1-f son cümle (6824/15, 1/4/2017): 60/1-g GSS primi bunun %3'ü;
 *     %12'ye kadar artırmaya Cumhurbaşkanı yetkili.
 *   Dipnot 144: 10602 sayılı Cumhurbaşkanı Kararı (RG 21/11/2025, 33084):
 *     oran %6; yayımı izleyen ay başında (1/12/2025) yürürlükte.
 *   Geçici 73 (6824/20): 1/4/2017 öncesi ödenmemiş aylar, o tarihteki alt
 *     sınırın %3'üyle sınırlanarak yeniden hesaplandı. Bu yüzden Ocak–Mart
 *     2017 de %3 × 1.777,50 TL olarak alınır.
 *   Silme maddeleri: geçici 100 (27/12/2023, 7491/56) 1/1/2014 öncesi;
 *     geçici 105 (25/12/2024, 7537/26) 1/1/2015 öncesi; geçici 111
 *     (24/12/2025, 7571/29) 1/1/2016 öncesi; geçici 114 (3/12/2026, 7599/10;
 *     RG 10/12/2026, 33456, yayımı tarihinde yürürlükte) 1/1/2017 öncesi.
 *     Hepsinde ödenmiş prim iade ve mahsup edilmez. 7599'u 12 Aralık 2026'da
 *     Resmî Gazete metninden okudum (2/4042 teklifinin kanunlaşmış hali).
 *   Asgari ücret: 2016–2019 sgk-idari-para-cezasi-hesaplama/hesap.js
 *     (ESKI_ASGARI), 2020 ve sonrası bordro/parametreler.js.
 *
 * Gecikme cezası ve gecikme zammı HESAPLANMAZ: tutarlar prim aslıdır.
 *
 * Lisans: MIT — Koray Öner, https://korayoner.dev/
 */
(function (kok, fabrika) {
  if (typeof module === "object" && module.exports) {
    module.exports = fabrika(require("../../sgk-idari-para-cezasi-hesaplama/hesap.js"), require("../../bordro/parametreler.js"));
  } else kok.GssBorcSilme = fabrika(kok.SgkCeza, kok.BordroParametreleri);
})(typeof globalThis !== "undefined" ? globalThis : this, function (SC, P) {
  "use strict";

  var ILK = 2017, SON = 2026;
  var ORAN_6824 = 0.03;                              // m.81/1-f, 1/4/2017
  var CBK_10602 = { no: 10602, rg: "2025-11-21", yururluk: "2025-12", oran: 0.06 };

  var SILMELER = [
    { kanun: "7491", kabul: "2023-12-27", madde: "geçici 100", kesim: 2014 },
    { kanun: "7537", kabul: "2024-12-25", madde: "geçici 105", kesim: 2015 },
    { kanun: "7571", kabul: "2025-12-24", madde: "geçici 111", kesim: 2016 },
    { kanun: "7599", kabul: "2026-12-03", madde: "geçici 114", kesim: 2017, rg: "2026-12-10" }
  ];

  function kurus(n) { return Math.round(n * 100 + 1e-9) / 100; }
  function anahtar(y, a) { return y + "-" + (a < 10 ? "0" : "") + a; }

  /* Ayın GSS oranı: 6824'ten 10602 sayılı karara kadar %3, sonra parametre
     dosyasındaki yıllık oran (2026: %6). Aralık 2025 kararın ilk ayı. */
  function oran(y, a) {
    if (anahtar(y, a) >= CBK_10602.yururluk) return y === 2025 ? CBK_10602.oran : P[y].sigortalilik.gssOrani;
    return y >= 2025 ? P[y].sigortalilik.gssOrani : ORAN_6824;
  }

  function aylik(y, a) {
    var asg = SC.asgari(y, a);
    return { yil: y, ay: a, asgari: asg, oran: oran(y, a), prim: kurus(asg * oran(y, a)) };
  }

  function yillik(y) {
    var t = 0, aylar = [];
    for (var a = 1; a <= 12; a++) { var m = aylik(y, a); aylar.push(m); t += m.prim; }
    return { yil: y, toplam: kurus(t), aylar: aylar };
  }

  /* 1/1/2017'den 2026 sonuna kadar hiç ödenmemiş primlerin aslı. */
  function pencere() {
    var yillar = [], top = 0;
    for (var y = ILK; y <= SON; y++) { var r = yillik(y); yillar.push(r); top += r.toplam; }
    top = kurus(top);
    yillar.forEach(function (r) { r.pay = r.toplam / top; });
    var son3 = kurus(yillar.slice(-3).reduce(function (s, r) { return s + r.toplam; }, 0));
    return { yillar: yillar, toplam: top, son3: son3, son3Pay: son3 / top, ilkYil: yillar[0] };
  }

  /* [ilk, son] yıllarının penceredeki toplamı ve payı. */
  function aralik(ilk, son) {
    var p = pencere(), t = 0;
    p.yillar.forEach(function (r) { if (r.yil >= ilk && r.yil <= son) t += r.toplam; });
    return { toplam: kurus(t), pay: kurus(t) / p.toplam };
  }

  /* Hanede kişi başı gelir eşiği: brüt asgari ücretin üçte biri (m.60/1-c-1). */
  function esik(y) { return kurus(SC.asgari(y || SON, 1) * P[y || SON].sigortalilik.gssGelirTestiKati); }

  return {
    ILK: ILK, SON: SON, ORAN_6824: ORAN_6824, CBK_10602: CBK_10602, SILMELER: SILMELER,
    oran: oran, aylik: aylik, yillik: yillik, pencere: pencere, aralik: aralik, esik: esik
  };
});
