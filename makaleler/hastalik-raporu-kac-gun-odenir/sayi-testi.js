"use strict";
const t = require("../../tools/makale-sayi.js").yazi(__dirname);
const {gun} = require('./hesap.js');
for (const n of [1,2,3,5,7,10]) {
  t.gecsin('Rapor ' + n, [n,n-gun(n),gun(n)].join(' gün ')+' gün');
}
for (let i=1;i<=5;i++) {
  const tarih = new Date(Date.UTC(2026,11,29+i));
  const etiket = tarih.getUTCDate() + (tarih.getUTCMonth() === 11 ? ' Aralık' : ' Ocak');
  t.gecsin(etiket, etiket + ' ' + i + '. gün ' + (gun(i)>gun(i-1) ? 'Var' : 'Yok'));
}
t.gecsin('Beş günlük pay','%'+gun(5)*100/5);
t.bitir();
