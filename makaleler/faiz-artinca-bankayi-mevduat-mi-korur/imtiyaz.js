/*
 * "Faiz artınca bankayı mevduat mı korur?" yazısının hesabı.
 *
 * Model ve parametreler Öner (2026) ön baskısından (doi:10.5281/zenodo.24446986),
 * bölüm 5.1-5.2. Banka VARSAYIMSALDIR: hiçbir gerçek bankanın bilançosu
 * değildir. Eşitlikler:
 *   V(r)    = A − D(A)·A·(r − r0)                varlıkların piyasa değeri
 *   f(r)    = [(1 − β)·r − c] / (r + δ)           birim mevduatın imtiyaz değeri
 *   E(r, w) = [V(r) − M] + f(r)·(M − w)           ekonomik özkaynak, w çekilişi
 *   w*      = M + [V(r) − M] / f(r)               ekonomik özkaynağı sıfırlayan çekiliş
 * Çalışmanın Tablo 1'i bu dosyadan birebir çıkar (sayi-testi denetler).
 * Mevduat betasına duyarlılık yazıya özgüdür.
 *
 * Mevduat sigortası sınırı: TMSF ana sayfası, 30 Kasım 2026'da okundu:
 * her bir kredi kuruluşunda her bir kişiye ait mevduat ve katılım fonu
 * hesaplarının 1.200.000 TL'ye kadar olan kısmı.
 */
(function (kok, fabrika) {
  if (typeof module === "object" && module.exports) module.exports = fabrika();
  else kok.MevduatImtiyazi = fabrika();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /* Varsayımsal banka (birim). Varlık süresi kalemlerden türer. */
  var VARLIK = [
    { ad: "Nakit", tutar: 10, sure: 0 },
    { ad: "Menkul kıymet", tutar: 50, sure: 7 },
    { ad: "Kredi", tutar: 40, sure: 2 }
  ];
  var KAYNAK = { sigortali: 42, sigortasiz: 50, ozkaynak: 8 };
  var P = { r0: 0.01, beta: 0.4, c: 0.01, delta: 0.10 };
  var TMSF_SINIR = 1200000;

  var A = VARLIK.reduce(function (t, v) { return t + v.tutar; }, 0);
  var DA = VARLIK.reduce(function (t, v) { return t + v.tutar * v.sure; }, 0) / A;
  var M = KAYNAK.sigortali + KAYNAK.sigortasiz;
  var S = KAYNAK.sigortasiz;

  function rOf(sok) { return P.r0 + sok / 100; }
  function V(r) { return A - DA * A * (r - P.r0); }
  function f(r, beta) { beta = beta == null ? P.beta : beta; return ((1 - beta) * r - P.c) / (r + P.delta); }
  function E(r, w, beta) { return (V(r) - M) + f(r, beta) * (M - w); }
  function esik(r, beta) {
    var fr = f(r, beta), pd = V(r) - M;
    if (!(fr > 0) || pd >= 0) return null;   // çalışmadaki gibi: anlamlı değilse yok
    return M + pd / fr;
  }

  /* Çalışmanın Tablo 1'i: faiz artışı 0-4 puan. */
  function tablo() {
    return [0, 1, 2, 3, 4].map(function (s) {
      var r = rOf(s);
      return { sok: s, varlik: V(r), piyasaOzk: V(r) - M, imtiyaz: f(r) * M,
        ekonomik: E(r, 0), sigortasizGiderse: E(r, S), kritik: esik(r) };
    });
  }

  /* Yazıya özgü: 3 puanlık şokta mevduat betasına göre ekonomik özkaynak. */
  var BETALAR = [0, 0.2, 0.4, 0.6, 0.8, 1];
  function betaTablosu(sok) {
    var r = rOf(sok == null ? 3 : sok);
    return BETALAR.map(function (b) {
      return { beta: b, imtiyaz: f(r, b) * M, ekonomik: E(r, 0, b), sigortasizGiderse: E(r, S, b) };
    });
  }
  /* İmtiyazı sıfırlayan beta: (1 − β)r = c. */
  function sifirImtiyazBeta(sok) { var r = rOf(sok); return 1 - P.c / r; }
  /* Mevduat bankada kalsa bile ekonomik özkaynağı sıfırlayan beta. */
  function sifirOzkaynakBeta(sok) {
    var r = rOf(sok), gerekF = -(V(r) - M) / M;   // f·M = −(V − M)
    return 1 - (gerekF * (r + P.delta) + P.c) / r;
  }

  return {
    VARLIK: VARLIK, KAYNAK: KAYNAK, P: P, A: A, DA: DA, M: M, S: S, TMSF_SINIR: TMSF_SINIR,
    rOf: rOf, V: V, f: f, E: E, esik: esik, tablo: tablo,
    BETALAR: BETALAR, betaTablosu: betaTablosu,
    sifirImtiyazBeta: sifirImtiyazBeta, sifirOzkaynakBeta: sifirOzkaynakBeta
  };
});
