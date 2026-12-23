"use strict";
const motor = require("../../iskur-genclik-programi-hesaplama/hesap.js");
const yil = 2026, ay = 10;
const net = motor.netAsgari(yil, ay);
const sinir = motor.haneSiniri("genclik", yil, ay);
const ilk = 44000;
const kalan = sinir - ilk;
const ornekler = [38000, kalan, 42000].map(ikinci => {
  const toplam = ilk + ikinci;
  const { fark, uygun } = motor.haneUygun("genclik", toplam, yil, ay, false);
  return { ikinci, toplam, fark, uygun };
});
const tl = n => n.toLocaleString("tr-TR", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }) + " TL";
module.exports = { net, sinir, ilk, kalan, ornekler, tl };
