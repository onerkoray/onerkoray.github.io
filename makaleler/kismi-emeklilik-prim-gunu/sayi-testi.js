"use strict";
const assert = require("node:assert/strict");
const S = require("../../tools/makale-sayi.js");
const H = require("./hesap.js");
const t = S.yazi(__dirname);
for (const [ad,...satir] of H.ornek().tablo) {
  for (const v of satir) t.gecsin(ad,S.eksi(S.tam(v)));
}
assert.deepEqual(H.ornek().grafik.map(s=>s[1]),[100,200,400]);
assert.equal(H.hesap("2015-12-31")[2],300);
assert.equal(H.hesap("2017-01-01")[2],400);
assert.equal(H.hesap("2014-01-01",5240)[2],0);
const dizin = require("node:fs").readFileSync(require("node:path").join(__dirname,"../../yayinlar/index.html"),"utf8");
for (const [ad,v] of H.ornek().grafik) assert.ok(dizin.includes('data-sonuc="'+S.tam(v)+' gün">'+ad+'</button>'));
t.bitir();
