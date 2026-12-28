const assert = require('node:assert/strict');
const rota = require('./hesap.js');
const kart = require('../../makaleler/kredi-karti-asgari-odeme/kart.js');

const aralik = '2026-12-31T20:59:59.999Z';
const ocak = '2026-12-31T21:00:00.000Z';
const analiz = g => rota.analiz(g, aralik);
const temel = { borc: 40000, limit: 50000, butce: 10000, harcama: 0, harcamaAy: 0, hedefAy: 6, ozelOran: null };
const r = analiz(temel);
assert.equal(r.ilkAsgari, 8000);
assert.equal(r.asgariOran, 0.2);
assert.equal(r.ilkOran, kart.bant(40000).akdi);
assert.equal(r.asgariPlan.durum, 'bitti');
assert.equal(r.butcePlan.durum, 'bitti');
assert.ok(r.butcePlan.ay < r.asgariPlan.ay);
assert.ok(r.butcePlan.maliyet < r.asgariPlan.maliyet);
assert.ok(r.hedef && r.hedef.plan.ay <= 6);
assert.equal(rota.simule(r.parametreler, 'butce', r.hedef.butce - .01, 6).durum === 'bitti', false);

for (const plan of [r.asgariPlan, r.butcePlan, r.hedef.plan]) {
  assert.equal(rota.kurus(temel.borc + plan.harcamaToplam + plan.maliyet - plan.odemeToplam), plan.kalan);
  for (const s of plan.satirlar) {
    assert.equal(rota.kurus(s.acilis - s.odeme + s.faiz + s.kkdf + s.bsmv + s.harcama), s.kalan);
    assert.ok(s.odeme + .001 >= s.asgari);
  }
}

const oranDusus = analiz({ ...temel, ozelOran: .02 });
assert.ok(oranDusus.butcePlan.maliyet < r.butcePlan.maliyet);
assert.ok(oranDusus.hedef.butce <= r.hedef.butce);
const bankaUst = analiz({ ...temel, ozelOran: kart.bant(temel.borc).akdi });
assert.ok(bankaUst.butcePlan.satirlar.some(s => s.acilis <= 30000 && s.oran === kart.bant(s.acilis).akdi));
assert.throws(() => analiz({ ...temel, ozelOran: .04 }), /azami/);

const yeniHarcama = analiz({ ...temel, harcama: 2000, harcamaAy: 3, hedefAy: 9 });
assert.equal(yeniHarcama.butcePlan.harcamaToplam, 6000);
assert.ok(yeniHarcama.hedef.butce > r.hedef.butce / 2);
assert.ok(yeniHarcama.asgariPlan.maliyet > r.asgariPlan.maliyet);
assert.equal(rota.kurus(temel.borc + yeniHarcama.butcePlan.harcamaToplam +
  yeniHarcama.butcePlan.maliyet - yeniHarcama.butcePlan.odemeToplam), yeniHarcama.butcePlan.kalan);

const yetersiz = analiz({ ...temel, butce: 5000 });
assert.equal(yetersiz.butcePlan.durum, 'butce-yetersiz');
assert.equal(yetersiz.butcePlan.ay, 1);
const limit = analiz({ ...temel, harcama: 20000, harcamaAy: 1, hedefAy: 3 });
assert.equal(limit.asgariPlan.durum, 'limit-asildi');
assert.equal(limit.butcePlan.durum, 'limit-asildi');
assert.ok(limit.hedef && limit.hedef.plan.durum === 'bitti');

assert.throws(() => analiz({ ...temel, borc: 60000 }), /limit/);
assert.throws(() => analiz({ ...temel, harcama: 100, harcamaAy: 6 }), /Hedef ayda/);
assert.throws(() => analiz({ ...temel, ozelOran: -.01 }), /faiz/);
assert.equal(analiz({ ...temel, ozelOran: 0 }).butcePlan.maliyet, 0);

// TCMB Aralık ve Ocak tarifelerinde her sınırın hemen altı, kendisi ve üstü.
const t1 = kart.tarife(aralik), t2 = kart.tarife(ocak);
assert.equal(t1.tarih, '2026-12-01');
assert.equal(t2.tarih, '2027-01-01');
for (const [t, alt, ust] of [[t1, 30000, 180000], [t2, 40000, 200000]]) {
  for (const [borc, akdi, gecikme] of [
    [alt - .01, .0308, .0338], [alt, .0358, .0388], [alt + .01, .0358, .0388],
    [ust - .01, .0358, .0388], [ust, .0358, .0388], [ust + .01, .0408, .0438]
  ]) {
    assert.equal(kart.bant(borc, t).akdi, akdi);
    assert.equal(kart.bant(borc, t).gecikme, gecikme);
  }
}
assert.equal(kart.bant(190000, t1).akdi, .0408);
assert.equal(kart.bant(190000, t2).akdi, .0358);
assert.equal(kart.bant(30000).akdi, .0358); // statik Aralık örneği
const ornek = { ...temel, borc: 35000, butce: 7000 };
const d = rota.analiz(ornek, aralik), j = rota.analiz(ornek, ocak);
assert.equal(d.oranTarihi, t1.tarih);
assert.equal(j.oranTarihi, t2.tarih);
assert.equal(d.ilkAsgari, 7000);
assert.equal(j.ilkAsgari, 7000);
assert.equal(d.butcePlan.satirlar[0].faiz, 1002.40);
assert.equal(j.butcePlan.satirlar[0].faiz, 862.40);
assert.equal(rota.kurus(d.butcePlan.satirlar[0].faiz + d.butcePlan.satirlar[0].kkdf + d.butcePlan.satirlar[0].bsmv), 1303.12);
assert.equal(rota.kurus(j.butcePlan.satirlar[0].faiz + j.butcePlan.satirlar[0].kkdf + j.butcePlan.satirlar[0].bsmv), 1121.12);
assert.doesNotThrow(() => rota.analiz({ ...ornek, ozelOran: .035 }, aralik));
assert.throws(() => rota.analiz({ ...ornek, ozelOran: .035 }, ocak), /azami/);
assert.deepEqual(rota.simule(j.parametreler, 'butce', ornek.butce), j.butcePlan);
for (const [limit, m] of [[99999.99,.2],[100000,.2],[100000.01,.3],[199999.99,.3],[200000,.3],[200000.01,.4]]) {
  assert.equal(kart.asgariOrani(limit), m);
}
assert.deepEqual(kart.NAKIT_CEKIM, { akdi: .0408, gecikme: .0438 });

console.log('Kart Borcu Rotası: oran kaynağı, ödeme yeterliliği, limit, hedef ve muhasebe eşitlikleri geçti.');
