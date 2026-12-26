"use strict";

const gun = require("../../ne-zaman-emekli-olurum/hesap.js").yardimci.kismiGun4a;
function hesap(tarih, mevcut = 5000) {
  const esik = gun(tarih);
  return [esik,mevcut,Math.max(0,esik-mevcut)];
}
function ornek() {
  const tablo = ["2013","2014","2016"].map(y => [y,...hesap(y+"-01-01")]);
  return { tablo, grafik: tablo.map(([ad,,,v]) => [ad,v]) };
}
module.exports = { hesap, ornek };
