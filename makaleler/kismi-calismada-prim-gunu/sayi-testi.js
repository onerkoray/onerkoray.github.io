"use strict";
const assert = require("node:assert/strict");
const S = require("../../tools/makale-sayi.js");
const H = require("./hesap.js");
const t = S.yazi(__dirname);
for (const [ad,...satir] of H.ornek().tablo) {
  for (const v of satir) t.gecsin(ad,S.eksi(S.tam(v)));
}
assert.deepEqual([4499,4500,4501].map(x => H.hesap(x)[3]),[10,10,11]);
assert.equal(H.hesap(15*5*60)[3],10);
assert.equal(H.hesap(1)[3],1);
const dizin = require("node:fs").readFileSync(require("node:path").join(__dirname,"../../yayinlar/index.html"),"utf8");
for (const [ad,v] of H.ornek().grafik) assert.ok(dizin.includes('data-sonuc="'+S.tam(v)+' gün">'+ad+'</button>'));
t.bitir();
