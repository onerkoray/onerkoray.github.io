"use strict";
const t = require("../../tools/makale-sayi.js").yazi(__dirname);
const {gun, ornek} = require('./hesap.js');
for (const [a,b] of ornek) {
  const g = gun(a,b);
  t.gecsin('Hizmet ve kapsam ' + (a+b), [a,b,a+b,g].join(' '));
}
for (const n of [7,20,101]) {
  const durum = onceki => n <= gun(onceki,60) ? 'Kapsamda' : 'Süre doldu';
  t.gecsin('Randevu ' + n, n + '. gün ' + durum(29) + ' ' + durum(30));
}
t.bitir();
