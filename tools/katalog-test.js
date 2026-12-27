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

const { karsilastir } = hesapla;
let adet = 0;
for (const s of veri.seriler) {
  const d = require("../yayinlar/donem/"+s.id+".json");
  assert.equal(d.surum,veri.sha256);
  assert.equal(d.id,s.id);
  assert.equal(d.satirlar.at(-1)[0],s.son.donem);
  if (d.satirlar.length>1) {
    const sonuc = karsilastir(d);
    if (sonuc) {
      assert.equal(sonuc.dizi.length,d.satirlar.length);
      const {alt,medyan,ust,ulkeler} = hesapla.dagilim(d,sonuc.ortak);
      assert.ok(alt<=medyan && medyan<=ust);
      assert.equal(ulkeler.length,sonuc.ortak.length+1);
      assert.equal(ulkeler.find(x=>x.kod==="TUR").delta,sonuc.degisim[0]);
    }
  }
  for (const u of s.son.ulkeler) {
    if (!toplamlar.includes(u.kod)) assert.equal(d.satirlar.at(-1)[u.kod==="TUR"?1:d.kodlar.indexOf(u.kod)+2],u.deger);
  }
  for (const r of d.satirlar) {
    assert.equal(r.length,d.kodlar.length+2);
    assert.ok(Number.isFinite(r[1]) && r.slice(2).filter(Number.isFinite).length>=2);
    adet++;
  }
}
const kesit = {kodlar:["A","B","C","D"],satirlar:[
  ["2020",0,-2,4,5,null],["2021",1,null,7,4,0],["2023",3,6,8,9,0]]};
const k = karsilastir(kesit);
assert.deepEqual(k.ortak,["A","B","C"]);
assert.equal(k.dizi[1][2],null);
assert.equal(k.degisim[3],-1);
const dag = hesapla.dagilim(kesit,k.ortak);
assert.deepEqual([dag.alt,dag.medyan,dag.ust],[4,4,6]);
assert.deepEqual(dag.ulkeler.map(x=>x.kod),["A","B","C","TUR"]);
const iki = hesapla.dagilim(kesit,["A","B"]);
assert.deepEqual([iki.alt,iki.medyan,iki.ust],[5,6,7]);
assert.equal(karsilastir({...kesit,haric:"C"}).dizi[0][2],1);
assert.equal(karsilastir({...kesit,haric:"C",satirlar:kesit.satirlar.slice(0,2)}),null);
console.log(adet,"dönem doğrulandı.");
