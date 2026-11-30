/*
 * "Bir stratejinin işe yaradığını kaç yıllık veri gösterir?" yazısının hesabı.
 *
 * Öner (2026) ön baskısının (doi:10.5281/zenodo.24446973) bölüm 4 ve 6.1
 * eşitlikleri: bağımsız normal aylık getiri, bilinen σ, iki yönlü sınama.
 *   λ   = μ·√T / σ
 *   Güç = 1 − Φ(k − λ) + Φ(−k − λ)
 *   T50 = ⌈(k·σ/μ)²⌉, T80 = gücün %80'i ilk aştığı tam ay
 *   P(en az bir yanlış pozitif) = 1 − 0,95ⁿ, Bonferroni z = Φ⁻¹(1 − 0,025/n)
 * Çalışmanın Tablo 1 ve 2'si bu dosyadan birebir çıkar (sayi-testi denetler).
 * Belirli bir geçmiş performans süresinin (5, 10, 20 yıl) gücü yazıya özgüdür.
 * Bütün getiriler VARSAYIMSALDIR; hiçbir fon ya da hisse için tahmin değildir.
 */
(function (kok, fabrika) {
  if (typeof module === "object" && module.exports) module.exports = fabrika();
  else kok.SinamaGucu = fabrika();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var SIGMA = 0.04;          // aylık standart sapma (çalışmadaki örnek)
  var K = 1.96, K_SIKI = 3;  // geleneksel eşik ve Harvey vd. (2016) önerisi
  var PRIMLER = [0.0025, 0.005, 0.01];   // aylık
  var SINAMALAR = [1, 10, 50, 100, 300];
  var YILLAR = [5, 10, 20, 30];

  /* Standart normal CDF. erf, Numerical Recipes'in erfc Chebyshev
     yaklaşımıyla (|bağıl hata| < 1,2e-7); tam ay eşikleri bu duyarlıkta
     değişmez (sayi-testi T80'in iki yanındaki gücü ayrıca denetler). */
  function erf(x) {
    var s = x < 0 ? -1 : 1; x = Math.abs(x);
    var t = 1 / (1 + 0.5 * x);
    var y = 1 - t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return s * y;
  }
  function Phi(z) { return 0.5 * (1 + erf(z / Math.SQRT2)); }
  /* Ters normal: Acklam yaklaşımı + bir Newton adımı. */
  function PhiTers(p) {
    var a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.3577518672690, -30.66479806614716, 2.506628277459239];
    var b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    var c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    var d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    var q, r, x;
    if (p < 0.02425) { q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else if (p > 1 - 0.02425) { q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else { q = p - 0.5; r = q * q; x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
    var e = Phi(x) - p, u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2);
    return x - u / (1 + x * u / 2);
  }

  function lambda(mu, T, sigma) { return mu * Math.sqrt(T) / (sigma || SIGMA); }
  function guc(mu, T, k, sigma) { var l = lambda(mu, T, sigma); k = k || K; return 1 - Phi(k - l) + Phi(-k - l); }
  function ay50(mu, k, sigma) { var x = (k || K) * (sigma || SIGMA) / mu; return Math.ceil(x * x - 1e-9); }
  function ay80(mu, k, sigma) { var T = 1; while (guc(mu, T, k, sigma) < 0.8) T++; return T; }

  /* Çalışmanın Tablo 2'si */
  function primTablosu() {
    return PRIMLER.map(function (mu) {
      return { aylik: mu, yillik: mu * 12, t50: ay50(mu, K), t50Siki: ay50(mu, K_SIKI), t80: ay80(mu, K) };
    });
  }
  /* Çalışmanın Tablo 1'i */
  function cokluSinama() {
    return SINAMALAR.map(function (n) {
      return { n: n, enAzBir: 1 - Math.pow(0.95, n), beklenen: 0.05 * n, z: PhiTers(1 - 0.025 / n) };
    });
  }
  /* Yazıya özgü: belirli bir geçmiş süre, belirli bir prim için güç. */
  function gecmisTablosu() {
    return YILLAR.map(function (y) {
      var r = { yil: y };
      PRIMLER.forEach(function (mu) { r[mu] = guc(mu, y * 12, K); });
      return r;
    });
  }

  return {
    SIGMA: SIGMA, K: K, K_SIKI: K_SIKI, PRIMLER: PRIMLER, SINAMALAR: SINAMALAR, YILLAR: YILLAR,
    Phi: Phi, PhiTers: PhiTers, lambda: lambda, guc: guc, ay50: ay50, ay80: ay80,
    primTablosu: primTablosu, cokluSinama: cokluSinama, gecmisTablosu: gecmisTablosu
  };
});
