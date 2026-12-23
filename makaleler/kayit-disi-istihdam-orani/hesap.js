// ILOSTAT EMP_NIFL_SEX_RT_A, TUR, BA:622. 23.12.2026 tarihli kesit.
// Yalnız bu kesitteki basit alanlar okunur. Oranlar binde bir puan cinsinden.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const satirlar = fs.readFileSync(path.join(__dirname, "ilo.csv"), "utf8").trim().split(/\r?\n/).slice(1);
const veri = {};
for (const satir of satirlar) {
  const [ulke, kaynak, seri, cinsiyet, yil, oran] = satir.split(",");
  if (ulke !== "TUR" || kaynak !== "BA:622" || seri !== "EMP_NIFL_SEX_RT" ||
      !/^SEX_[TFM]$/.test(cinsiyet) || !/^202[1-5]$/.test(yil) || !/^\d+(\.\d{1,3})?$/.test(oran) || Number(oran) > 100) {
    throw Error("Beklenmeyen ILOSTAT satırı");
  }
  const kayit = veri[yil] ??= {};
  if (cinsiyet in kayit) throw Error("Yinelenen gözlem");
  kayit[cinsiyet] = Math.round(Number(oran) * 1000);
}
if (satirlar.length !== 15) throw Error("Eksik gözlem");
const fark = y => veri[y].SEX_F - veri[y].SEX_M;
const dusus = c => veri[2024][c] - veri[2025][c];
const agirlikli = pay => veri[2025].SEX_M + pay * fark(2025);
const yaz = (n, k = 3) => (n / 1000).toLocaleString("tr-TR", { minimumFractionDigits: k, maximumFractionDigits: k });
module.exports = { veri, fark, dusus, agirlikli, yaz };
