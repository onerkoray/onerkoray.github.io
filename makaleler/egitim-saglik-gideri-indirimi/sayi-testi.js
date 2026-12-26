"use strict";
const assert = require("node:assert/strict");
const S = require("../../tools/makale-sayi.js");
const H = require("./hesap.js");
const t = S.yazi(__dirname);
for (const [ad,...satir] of H.ornek().tablo) {
  for (const v of satir) t.gecsin(ad,S.eksi(S.tam(v)));
}
assert.deepEqual(H.hesap(30000),H.hesap(45000,30000));
assert.equal(H.hesap(15000)[1],H.hesap(30000)[1]);
assert.equal(H.hesap(0,0)[1],0);
assert.equal(H.hesap(15001)[2],1);
t.gecsin("matrah",S.tam(600000-H.hesap(30000)[1])+" TL");
const dizin = require("node:fs").readFileSync(require("node:path").join(__dirname,"../../yayinlar/index.html"),"utf8");
for (const [ad,v] of H.ornek().grafik) assert.ok(dizin.includes('data-sonuc="'+S.tam(v)+' TL">'+ad+'</button>'));
t.bitir();
