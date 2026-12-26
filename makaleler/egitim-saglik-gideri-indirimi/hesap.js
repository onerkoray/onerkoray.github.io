"use strict";

const oran = require("../../bordro/parametreler.js")[2026].beyan.egitimSaglikOrani;
function hesap(saglik, egitim = 45000, gelir = 600000) {
  const tutar = egitim + saglik;
  const indirim = Math.min(tutar, gelir * oran);
  return [tutar,indirim,tutar-indirim];
}
function ornek() {
  const tablo = [5000,15000,30000].map(x => [x.toLocaleString("tr-TR")+" TL", ...hesap(x)]);
  return { tablo, grafik: tablo.map(([ad,,v]) => [ad,v]) };
}
module.exports = { hesap, ornek };
