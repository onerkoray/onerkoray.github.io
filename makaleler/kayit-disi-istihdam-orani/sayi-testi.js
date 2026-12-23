"use strict";
const t = require("../../tools/makale-sayi.js").yazi(__dirname);
const { veri, fark, dusus, agirlikli, yaz } = require("./hesap.js");
for (const [yil, x] of Object.entries(veri)) {
  const oranlar = [x.SEX_T, x.SEX_F, x.SEX_M].map(n => "%" + yaz(n));
  t.gecsin(yil + " tablosu", [yil, ...oranlar, yaz(fark(yil))].join(" "));
  t.dogru(yil + " toplam aralıkta", x.SEX_M <= x.SEX_T && x.SEX_T <= x.SEX_F);
}
for (const c of ["SEX_T", "SEX_F", "SEX_M"]) {
  t.gecsin(c + " son değer", "%" + yaz(veri[2025][c], 2));
  t.gecsin(c + " düşüş", yaz(dusus(c), 2));
}
for (const y of [2024, 2025]) t.gecsin("Fark " + y, yaz(fark(y), 2));
t.gecsin("Farkın daralması", yaz(fark(2024) - fark(2025)));
t.gecsin("Beş yıllık seri", yaz(veri[2021].SEX_T - veri[2025].SEX_T));
t.gecsin("Eşit ağırlık", yaz(agirlikli(.5)));
t.gecsin("Sapma", yaz(agirlikli(.5) - veri[2025].SEX_T));
for (const pay of [.4,.5]) t.gecsin("Senaryo " + pay, yaz(agirlikli(pay), 2));
for (const y of [2024,2025]) t.gecsin("10 bin kişide " + y, Math.round(veri[y].SEX_T / 10).toLocaleString("tr-TR"));
t.gecsin("10 bin kişide fark", Math.round(dusus("SEX_T") / 10) + " kişi");
t.bitir();
