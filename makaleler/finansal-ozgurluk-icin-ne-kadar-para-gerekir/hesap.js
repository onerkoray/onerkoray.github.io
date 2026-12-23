"use strict";
// TÜİK, İstatistiklerle Türkiye 2025, tablo 11.12, toplam (TL/ay).
const tuketim = 64104;
const gider = 50000, aylik = 20000, acik = gider - aylik;
const oranlar = [0, 0.02, 0.04];
const sureler = [10, 20, 30];
function hedef(tutar, yil, reel) {
  const i = Math.expm1(Math.log1p(reel) / 12);
  return i === 0 ? tutar * 12 * yil : -tutar * Math.expm1(-yil * Math.log1p(reel)) / i;
}
const yaz = n => Math.round(n).toLocaleString("tr-TR");
module.exports = { tuketim, gider, aylik, acik, oranlar, sureler, hedef, yaz };
