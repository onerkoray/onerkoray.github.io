"use strict";

function bakiye(kiraGunu, devir = 0, erken = 0) {
  const hareketler = [[2, 0], [8, -4000], [10, -erken], [15, 50000], [16, 0], [20, -6000], [30, erken - 17000]];
  return hareketler.map(([gun, tutar]) => (devir += tutar - (gun === kiraGunu ? 18000 : 0)));
}
function ornek() {
  const a = bakiye(2), b = bakiye(16);
  const adlar = ["2 · Erken kira", "8 · Faturalar", "10 · Ek harcama yok", "15 · Maaş", "16 · Geç kira", "20 · Taksit", "30 · Alışveriş"];
  return { tablo: adlar.map((ad,i) => [ad,a[i],b[i]]).filter((_,i) => i !== 2),
    grafik: [["Kira 2’sinde",-Math.min(...a)],["Kira 16’sında",-Math.min(...b)]] };
}
module.exports = { bakiye, ornek };
