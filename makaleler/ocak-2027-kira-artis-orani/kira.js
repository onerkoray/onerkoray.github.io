/*!
 * "Ocak 2027 kira artış oranı" yazısının hesabı.
 *
 * Ocak'ta yenilenen kiraya uygulanacak azami oran, Aralık 2026 TÜFE'sinin
 * 12 aylık ortalamalara göre değişimidir (TBK m.344/1):
 *
 *   oran = ort(Oca–Ara 2026 endeksi) / ort(Oca–Ara 2025 endeksi) − 1
 *
 * Yirmi dört ayın yirmi üçü belli; bilinmeyen yalnız Aralık 2026 endeksi.
 * Endeks TCMB'nin TÜFE serisindeki aylık değişimlerden zincirlenir
 * (finans/tufe-serisi.js). Zincirin doğruluğu, TÜİK'in açıkladığı kira
 * oranlarıyla (finans/kira-tufe.js) sınanır: son yirmi dört ayda en büyük
 * fark yuvarlama düzeyinde.
 *
 * Veri penceresi Kasım 2026'ya çivili (SON_VERI). Aralık verisi seriye
 * girdiğinde yazı kesin orana çekilmelidir; sayı testi o gün kırılır.
 *
 * Lisans: MIT — Koray Öner, https://korayoner.dev/
 */
(function (root, factory) {
  "use strict";
  var T = root.TufeSerisi, K = root.KiraTufe, KM = root.KiraMotoru;
  if (typeof require === "function") {
    T = T || require("../../finans/tufe-serisi.js");
    K = K || require("../../finans/kira-tufe.js");
    KM = KM || require("../../finans/kira-motoru.js");
  }
  var v = factory(T, K, KM);
  if (typeof module === "object" && module.exports) module.exports = v;
  else root.Kira2027 = v;
})(typeof globalThis !== "undefined" ? globalThis : this, function (T, K, KM) {
  "use strict";

  var SON_VERI = "2026-11";          // bilinen son ay
  var HEDEF = "2026-12";             // Ocak 2027 yenilemesinin veri ayı
  var BAZ = "2004-12";               // zincirin başı (=100)
  var ORNEK_KIRALAR = [10000, 20000, 30000, 50000];

  var aylar = Object.keys(T.aylar).sort().filter(function (a) { return a <= SON_VERI; });

  /* Aylık değişimlerden endeks. */
  var endeks = {};
  endeks[BAZ] = 100;
  (function () {
    var v = 100;
    aylar.forEach(function (a) { v *= 1 + T.aylar[a].aylik / 100; endeks[a] = v; });
  })();

  function ayEkle(a, k) { return KM.ayEkle(a, k); }

  /* 12 aylık ortalamalara göre değişim, %. e: endeks haritası. */
  function oran12(ay, e) {
    var son = 0, once = 0;
    for (var i = 0; i < 12; i++) {
      var a = ayEkle(ay, -i), b = ayEkle(ay, -12 - i);
      if (!(a in e) || !(b in e)) return null;
      son += e[a]; once += e[b];
    }
    return (son / once - 1) * 100;
  }

  /* Zincir ile TÜİK'in açıkladığı oran arasındaki en büyük fark, son 24 ay. */
  function dogrulama() {
    var en = 0, ay = null;
    aylar.slice(-24).forEach(function (a) {
      var d = Math.abs(oran12(a, endeks) - K.oranlar[a]);
      if (d > en) { en = d; ay = a; }
    });
    return { enBuyukFark: en, ay: ay, ayAdedi: 24 };
  }

  /* Aralık'ın aylık değişimi m (%) olursa Ocak 2027 oranı. */
  function senaryo(m) {
    var e = Object.create(endeks);
    e[HEDEF] = endeks[SON_VERI] * (1 + m / 100);
    return oran12(HEDEF, e);
  }

  /* Pencere: son yirmi dört ayın en düşük ve en yüksek aylık değişimi. */
  function pencere() {
    var son24 = aylar.slice(-24);
    var alt = son24[0], ust = son24[0];
    son24.forEach(function (a) {
      if (T.aylar[a].aylik < T.aylar[alt].aylik) alt = a;
      if (T.aylar[a].aylik > T.aylar[ust].aylik) ust = a;
    });
    return {
      ilk: son24[0], son: son24[son24.length - 1],
      altAy: alt, altAylik: T.aylar[alt].aylik, altOran: senaryo(T.aylar[alt].aylik),
      ustAy: ust, ustAylik: T.aylar[ust].aylik, ustOran: senaryo(T.aylar[ust].aylik)
    };
  }

  /* Aralık'ta 1 puan fazla aylık enflasyonun orana etkisi. */
  function duyarlilik() { return senaryo(2) - senaryo(1); }

  /* Geçmiş Aralıkların aylık değişimi (2005–2025). */
  function gecmisAraliklar() {
    return aylar.filter(function (a) { return a.slice(5) === "12"; })
      .map(function (a) { return { yil: +a.slice(0, 4), aylik: T.aylar[a].aylik }; });
  }
  function enYuksekAralik() {
    return gecmisAraliklar().reduce(function (b, x) { return x.aylik > b.aylik ? x : b; });
  }

  /* Senaryo tablosu: geçmişten seçilmiş Aralıklar ve pencerenin uçları. */
  function senaryoTablosu() {
    var p = pencere(), ga = gecmisAraliklar(), sec = {};
    function ekle(m, etiket) { if (!(m in sec)) sec[m] = { aylik: m, etiket: etiket }; }
    ekle(p.altAylik, "son 24 ayın en düşüğü (" + KM.ayAdi(p.altAy) + ")");
    [2025, 2024, 2023].forEach(function (y) {
      var x = ga.filter(function (g) { return g.yil === y; })[0];
      ekle(x.aylik, "Aralık " + y + " kadar");
    });
    ekle(p.ustAylik, "son 24 ayın en yükseği (" + KM.ayAdi(p.ustAy) + ")");
    var y21 = enYuksekAralik();
    ekle(y21.aylik, "Aralık " + y21.yil + " kadar (2005'ten beri en yüksek Aralık)");
    return Object.keys(sec).map(function (k) { return sec[k]; })
      .sort(function (a, b) { return a.aylik - b.aylik; })
      .map(function (r) {
        var o = senaryo(r.aylik);
        return { aylik: r.aylik, etiket: r.etiket, oran: o,
          kiralar: ORNEK_KIRALAR.map(function (k) { return KM.kurus(k * (1 + o / 100)); }) };
      });
  }

  /* Ocak'ta yenilenen kiralar, 2022–2026: konut ve iş yeri. */
  function ocakTarihcesi() {
    var out = [];
    for (var y = 2022; y <= 2026; y++) {
      var k = KM.oran({ tarih: y + "-01-15", tur: "konut" });
      var i = KM.oran({ tarih: y + "-01-15", tur: "isyeri" });
      out.push({ yil: y, veriAyi: k.veriAyi, tufe: k.tufe, konut: k.uygulanan, isyeri: i.uygulanan, sinir25: k.sinir25 && k.tufe > 25 });
    }
    return out;
  }
  /* Ocak 2022'de 10.000 TL ile başlayan kira, Ocak 2026 yenilemesinden sonra. */
  function zincir2022(tur) {
    var k = 10000;
    ocakTarihcesi().slice(1).forEach(function (r) { k = KM.kurus(k * (1 + (tur === "konut" ? r.konut : r.isyeri) / 100)); });
    return k;
  }

  /* Grafik serisi: kira oranı (TÜİK) ve yıllık TÜFE, Ocak 2022'den. */
  function seri() {
    return aylar.filter(function (a) { return a >= "2022-01"; }).map(function (a) {
      return { ay: a, kira: K.oranlar[a], yillik: T.aylar[a].yillik };
    });
  }
  function tepe(alan, bas, bit) {
    return seri().filter(function (r) { return r.ay >= bas && r.ay <= bit; })
      .reduce(function (b, r) { return r[alan] > b[alan] ? r : b; });
  }

  /* Aralık endeksinin ağırlığı: payın on ikide biri. */
  var aralikPayi = 1 / 12;

  function durum() {
    return {
      sonVeri: SON_VERI, hedef: HEDEF,
      aralikAciklandi: Object.prototype.hasOwnProperty.call(K.oranlar, HEDEF),
      aciklama: KM.aciklamaTarihi(HEDEF),
      kasimOrani: K.oranlar[SON_VERI],
      kasimYillik: T.aylar[SON_VERI].yillik
    };
  }

  return {
    SON_VERI: SON_VERI, HEDEF: HEDEF, ORNEK_KIRALAR: ORNEK_KIRALAR, aralikPayi: aralikPayi,
    endeks: endeks, oran12: oran12, dogrulama: dogrulama, senaryo: senaryo, pencere: pencere,
    duyarlilik: duyarlilik, gecmisAraliklar: gecmisAraliklar, enYuksekAralik: enYuksekAralik,
    senaryoTablosu: senaryoTablosu, ocakTarihcesi: ocakTarihcesi, zincir2022: zincir2022,
    seri: seri, tepe: tepe, durum: durum
  };
});
