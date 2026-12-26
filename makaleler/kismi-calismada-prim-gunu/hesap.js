"use strict";

function hesap(dk) {
  return [dk, Math.floor(dk / 450), dk % 450, Math.ceil(dk / 450)];
}
function ornek() {
  const tablo = ["74 sa 59 dk","75 sa","75 sa 1 dk"].map((ad,i) => [ad,...hesap(4499+i)]);
  return { tablo, grafik: tablo.map(([ad,,,,v]) => [ad,v]) };
}
module.exports = { hesap, ornek };
