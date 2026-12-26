"use strict";

function bordro(gun, gunluk = 2000) {
  const ek = gun * gunluk;
  return [ek, 60000 + ek];
}
function ornek() {
  const tablo = [0,1,2,3].map(g => [g + " gün", ...bordro(g)]);
  return { tablo, grafik: tablo.slice(1).map(([ad,ek]) => [ad,ek]) };
}
module.exports = { bordro, ornek };
