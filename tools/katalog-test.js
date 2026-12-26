"use strict";
const assert = require("node:assert/strict");
const hesapla = require("../yayinlar/katalog.js");
const veri = require("../grafikler/emsal-verisi.js");
const toplamlar = veri.kural.toplamlar;
let sayi = 0;
for (const seri of veri.seriler) {
  const girdi = {seri,toplamlar};
  const {tum} = hesapla(girdi);
  assert.ok(Math.abs(tum.medyan-seri.son.api.medyan)<1e-7,seri.id);
  assert.equal(tum.n,seri.son.api.toplam-1);
  assert.throws(()=>hesapla({...girdi,haric:"TUR"}));
  if (tum.n<=2) continue;
  for (const {kod,deger} of seri.son.ulkeler) {
    if (kod==="TUR" || toplamlar.includes(kod)) continue;
    const {secim} = hesapla({...girdi,haric:kod});
    assert.equal(secim.n,tum.n-1);
    assert.ok(Math.abs(secim.ortalama*secim.n + deger - tum.ortalama*tum.n)<1e-6);
    sayi++;
  }
}
const seri = { son:{ulkeler:["TUR","A","B","C","EUU"].map((kod,i)=>({kod,deger:[0,-5,1,4,200][i]}))} };
const sonuc = hesapla({seri,haric:"C",toplamlar:["EUU"]});
assert.deepEqual(sonuc.secim,{n:2,medyan:-2,ortalama:-2,fark:2});
assert.equal(sonuc.tum.medyan,1);
console.log(veri.seriler.length,"gösterge,",sayi,"duyarlılık hesabı geçti.");
