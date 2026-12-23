"use strict";
const t = require("../../tools/makale-sayi.js").yazi(__dirname);
const { tuketim, gider, aylik, acik, oranlar, sureler, hedef, yaz } = require("./hesap.js");
for (const x of [tuketim, gider, aylik, acik]) t.gecsin("aylık tutar",yaz(x)+" TL");
for (const yil of sureler) {
  const hucre = oranlar.map(r => {
    const baslangic = hedef(tuketim,yil,r);
    let bakiye = baslangic;
    for (let ay = 0; ay < yil * 12; ay++) bakiye = bakiye * Math.pow(1+r,1/12) - tuketim;
    t.dogru(yil+" yıl, son bakiye bir kuruştan küçük",Math.abs(bakiye)<0.01);
    return yaz(baslangic);
  });
  t.gecsin("satır",[yil+" yıl",...hucre].join(" "));
}
for(const r of oranlar) t.gecsin("grafik",yaz(hedef(acik,20,r))+" TL");
t.gecsin("gelir erteleme",yaz(hedef(aylik,5,0))+" TL");
t.gecsin("iki dönem",yaz(hedef(gider,5,0)+hedef(acik,15,0))+" TL");
t.gecsin("marjinal etki",yaz(hedef(1000,20,0.02))+" TL");
t.bitir();
