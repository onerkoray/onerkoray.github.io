"use strict";
const assert = require("node:assert/strict");
const S = require("../../tools/makale-sayi.js");
const H = require("./hesap.js");
const t = S.yazi(__dirname);
for (const [ad,...satir] of H.ornek().tablo) {
  for (const v of satir) t.gecsin(ad,S.eksi(S.tam(v)));
}
assert.deepEqual(H.bordro(0),[0,60000]);
const [ek,toplam] = H.bordro(1);
assert.equal(toplam, 58000 + 2*ek);
for(const x of [toplam-2*ek,toplam+ek]) t.gecsin("mutabakat",S.tam(x)+" TL");
const dizin = require("node:fs").readFileSync(require("node:path").join(__dirname,"../../yayinlar/index.html"),"utf8");
for (const [ad,v] of H.ornek().grafik) assert.ok(dizin.includes('data-sonuc="'+S.tam(v)+' TL">'+ad+'</button>'));
t.bitir();
