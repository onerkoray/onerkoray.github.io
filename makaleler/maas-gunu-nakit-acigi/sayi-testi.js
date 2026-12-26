"use strict";
const assert = require("node:assert/strict");
const S = require("../../tools/makale-sayi.js");
const H = require("./hesap.js");
const t = S.yazi(__dirname);
for (const [ad,...satir] of H.ornek().tablo) {
  for (const v of satir) t.gecsin(ad,S.eksi(S.tam(v)));
}
for (const gun of [2,16]) {
  const seri = H.bakiye(gun);
  assert.equal(seri.at(-1), 50000-18000-4000-6000-17000);
  assert.equal(Math.min(...H.bakiye(gun,-Math.min(...seri))),0);
  for (const tutar of [Math.min(...H.bakiye(gun,10000)), -Math.min(...H.bakiye(gun,0,3000)), H.bakiye(gun,10000).at(-1)]) {
    t.gecsin("devir ve erken alışveriş", S.tam(Math.abs(tutar))+" TL");
  }
}
t.bitir();
