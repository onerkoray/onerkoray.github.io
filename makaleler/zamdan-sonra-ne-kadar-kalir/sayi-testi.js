"use strict";
const assert = require("node:assert/strict");
const S = require("../../tools/makale-sayi.js");
const H = require("./hesap.js");
const t = S.yazi(__dirname);
for (const [ad,...satir] of H.ornek().tablo) {
  for (const v of satir) t.gecsin(ad,S.eksi(S.tam(v)));
}
const a = H.butce(18000), b = H.butce(10000);
assert.equal(b[3]-a[3], (18000-10000)*0.30);
assert.equal(H.butce(18000,0)[3],a[3]-10000);
const hedef = 5000*a[2]/45000;
for(const v of [hedef,hedef-a[3],6000-a[3],b[3]-a[3]]) t.gecsin("hedef farkı",S.tam(v)+" TL");
t.gecsin("sepet", "%"+S.tam((a[2]/45000-1)*100));
t.bitir();
