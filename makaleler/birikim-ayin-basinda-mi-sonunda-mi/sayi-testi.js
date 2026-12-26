"use strict";
const assert = require("node:assert/strict");
const S = require("../../tools/makale-sayi.js");
const H = require("./hesap.js");
const t = S.yazi(__dirname);
for (const [ad,...satir] of H.ornek().tablo) {
  for (const v of satir) t.gecsin(ad,S.eksi(S.tl(v)));
}
for (const oran of [0,-0.01,0.02]) {
  const son = H.birikim(12,oran,false);
  t.yakin("kapalı form",son,oran ? 5000*((1+oran)**12-1)/oran : 60000);
  t.yakin("ek dönem",H.birikim(12,oran,true),son*(1+oran));
}
for(const ay of [1,2]) {
  const a=H.birikim(ay,0.02,true), b=H.birikim(ay,0.02,false);
  for (const v of [a,b,a-b]) t.gecsin("ilk aylar",S.tam(v)+" TL");
}
t.bitir();
