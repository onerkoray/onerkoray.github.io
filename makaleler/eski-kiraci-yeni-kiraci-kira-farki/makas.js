/*!
 * "Eski kiracıyla yeni kiracı arasındaki kira farkı" yazısının hesabı.
 *
 * Soru: bir evi s ayında piyasa kirasıyla kiralayan kiracının kirası her
 * yıldönümünde yasal azami oranla arttıysa, bugün aynı evi yeni bir kiracıya
 * vermenin kirasının yüzde kaçında?
 *
 *   yasal(t)  = Y(s) × Π (1 + yasal oran)     [kira motoru: TBK m.344/1,
 *                                              Haziran 2022–Haziran 2024 konutta %25]
 *   piyasa(t) = Y(t)                           [TCMB Yeni Kiracı Kira Endeksi]
 *   oran      = yasal(t) / piyasa(t)
 *
 * Y, kalite etkisi ayrılmış yeni kiracı kirası endeksidir; aynı nitelikteki
 * evin yeni kiracıya kaç liraya verileceğini izler. Başlangıçta kira piyasa
 * düzeyinde varsayılır. Ülke ortalamasıdır, tek bir evin değeri değildir.
 *
 * Lisans: MIT — Koray Öner, https://korayoner.dev/
 */
(function (root, factory) {
  "use strict";
  var Y = root.Ykke, KM = root.KiraMotoru;
  if (typeof require === "function") {
    Y = Y || require("./ykke.js");
    KM = KM || require("../../finans/kira-motoru.js");
  }
  var v = factory(Y, KM);
  if (typeof module === "object" && module.exports) module.exports = v;
  else root.KiraMakas = v;
})(typeof globalThis !== "undefined" ? globalThis : this, function (Y, KM) {
  "use strict";

  var SON = Y.sonAy;                         // değerlendirme ayı (YKKE'nin son ayı)
  var ORNEK = "2022-01";                     // tek ev örneği: Ocak 2022 başlangıç
  var ORNEK_KIRA = 10000;

  /* Ayın 1'inde başlayan sözleşme; değerlendirme SON ayının son günü. */
  function ayinSonGunu(ay) {
    var p = ay.split("-"), g = new Date(Date.UTC(+p[0], +p[1], 0)).getUTCDate();
    return ay + "-" + (g < 10 ? "0" : "") + g;
  }
  var BUGUN = ayinSonGunu(SON);

  /* s ayında başlayan kiracı: SON ayındaki yasal kira / yeni kiracı kirası. */
  function kohort(s, tur) {
    var g = KM.gecmis({ baslangic: s + "-01", kira: Y.aylar[s], tur: tur || "konut", sozlesme: null, bugun: BUGUN });
    var piyasa = Y.aylar[SON];
    return {
      baslangic: s, yenileme: g.yenilemeler.length,
      yasalKat: g.guncelKira / g.ilkKira, piyasaKat: piyasa / Y.aylar[s],
      oran: g.guncelKira / piyasa,
      besYil: g.besYil, besYilDoldu: g.besYil <= BUGUN,
      uzamaSonu: g.uzamaSonu, enErkenFesih: g.enErkenFesih
    };
  }

  /* Bütün başlangıç ayları: 2020-01'den SON'dan on iki ay öncesine
     (en az bir yenilemesi olanlar). */
  function kohortlar(tur) {
    var out = [], a = Y.ilkAy, bit = KM.ayEkle(SON, -12);
    while (a <= bit) { out.push(kohort(a, tur)); a = KM.ayEkle(a, 1); }
    return out;
  }
  function enDusuk(tur) {
    return kohortlar(tur).reduce(function (b, k) { return k.oran < b.oran ? k : b; });
  }
  /* Ocak başlangıçları, tablo için. */
  function ocaklar() {
    var out = [];
    for (var y = 2020; y <= +SON.slice(0, 4) - 1; y++) {
      var a = y + "-01";
      if (a <= KM.ayEkle(SON, -12)) {
        var k = kohort(a, "konut"), i = kohort(a, "isyeri");
        k.isyeriOran = i.oran;
        out.push(k);
      }
    }
    return out;
  }

  /* Tek ev: ORNEK ayında ORNEK_KIRA ile başlayan iki yol, ay ay. */
  function ornekSeri() {
    var g = KM.gecmis({ baslangic: ORNEK + "-01", kira: ORNEK_KIRA, tur: "konut", sozlesme: null, bugun: BUGUN });
    var basamak = {};
    g.yenilemeler.forEach(function (r) { basamak[r.tarih.slice(0, 7)] = r.yeniKira; });
    var out = [], a = ORNEK, yasal = ORNEK_KIRA;
    while (a <= SON) {
      if (basamak[a]) yasal = basamak[a];
      out.push({ ay: a, yasal: yasal, piyasa: KM.kurus(ORNEK_KIRA * Y.aylar[a] / Y.aylar[ORNEK]) });
      a = KM.ayEkle(a, 1);
    }
    return { seri: out, gecmis: g };
  }

  /* Tarihten gün çıkar (YYYY-AA-GG). */
  function gunCikar(tarih, n) {
    var p = tarih.split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] - n));
    return d.toISOString().slice(0, 10);
  }

  /* Ocak 2022 kiracısının takvimi (1 yıllık sözleşme).
     davaSon: TBK m.345 — dava ya da yazılı artış bildirimi yeni dönemin
     başlangıcından en geç otuz gün önce yapılmışsa mahkemenin belirlediği
     kira o dönemin başından bağlar. */
  function takvim() {
    var g = ornekSeri().gecmis;
    return { baslangic: ORNEK + "-01", yenilemeler: g.yenilemeler.map(function (r) {
        return { tarih: r.tarih, oran: r.uygulanan, sinir25: r.sinir25 && r.tufe > 25, kira: r.yeniKira }; }),
      besYil: g.besYil, davaSon: gunCikar(g.besYil, 30), uzamaSonu: g.uzamaSonu,
      enErkenFesih: g.enErkenFesih, bildirimSon: g.bildirimSon, sonraki: g.sonraki };
  }

  /* Yıllık değişim: Y'nin son ayında yıllık artış ve Ocak 2026 (TCMB'nin
     duyurusundaki rakamla karşılaştırma için). */
  function yillik(ay) { return (Y.aylar[ay] / Y.aylar[KM.ayEkle(ay, -12)] - 1) * 100; }

  return {
    SON: SON, BUGUN: BUGUN, ORNEK: ORNEK, ORNEK_KIRA: ORNEK_KIRA,
    kohort: kohort, kohortlar: kohortlar, enDusuk: enDusuk, ocaklar: ocaklar, gunCikar: gunCikar,
    ornekSeri: ornekSeri, takvim: takvim, yillik: yillik
  };
});
