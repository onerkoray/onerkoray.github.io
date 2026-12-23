"use strict";
const t = require("../../tools/makale-sayi.js").yazi(__dirname);
const { net, sinir, ilk, kalan, ornekler, tl } = require("./hesap.js");
const motor = require("../../iskur-genclik-programi-hesaplama/hesap.js");
t.dogru("2026 katsayısı", net > 0 && net * 3 === sinir);
t.gecsin("net",tl(net));
t.gecsin("sınır",tl(sinir));
t.gecsin("sabit kazanç",tl(ilk));
for (const { ikinci, toplam, fark, uygun } of ornekler) {
  const etiket = fark === 0 ? "Tam sınırda" : tl(Math.abs(fark)) + (fark > 0 ? " aşağıda" : " yukarıda");
  t.gecsin("örnek", [tl(ikinci), tl(toplam), etiket].join(" "));
  t.dogru("sınır dahil", uygun === (ikinci <= kalan));
}
t.gecsin("kişi başına",tl(ornekler[0].toplam / 4));
t.gecsin("bir kuruş",tl(kalan + 0.01));
t.gecsin("toplam",tl(sinir + 0.01));
t.dogru("bir kuruş aşım", !motor.haneUygun("genclik",sinir + 0.01,2026,10,false).uygun);
t.dogru("toplu yaşam istisnası", motor.haneUygun("genclik",sinir + 0.01,2026,10,true).uygun);
t.bitir();
