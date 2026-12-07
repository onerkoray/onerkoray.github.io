"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const mevzuat = require("../api/mevzuat/v1/parametreler.js");
const bordro = require("../bordro/parametreler.js");

function istek(sorgu = "", method = "GET") {
  const basliklar = {};
  const res = {
    setHeader(ad, deger) { basliklar[ad] = deger; },
    end(govde) { this.govde = govde; }
  };
  mevzuat({ method, url: `/api/mevzuat/v1/parametreler/${sorgu}` }, res);
  return { durum: res.statusCode, basliklar, veri: res.govde ? JSON.parse(res.govde) : null };
}

test("yıl sorgusu bordro motorunu ve dört resmî kaynağı kullanır", () => {
  const { durum, veri, basliklar } = istek("?yil=2026");
  const p = bordro[2026];
  assert.equal(durum, 200);
  assert.equal(basliklar["Access-Control-Allow-Origin"], "*");
  assert.equal(veri.parametre_guncellemesi, p.guncelleme);
  assert.equal(veri.asgari_ucret[0].brut_aylik_tl, p.donemler[0].asgariBrut.toFixed(2));
  assert.equal(veri.asgari_ucret[0].net_aylik_tl, "28075.50");
  assert.equal(veri.sgk_prime_esas_kazanc[0].aylik_ust_sinir_tl, "297270.00");
  assert.deepEqual(veri.ucret_gelir_vergisi.dilimler.map(d => d.kumulatif_matrah_ust_tl),
    ["190000.00", "400000.00", "1500000.00", "5300000.00", null]);
  assert.equal(veri.kidem_tazminati_tavani.length, 2);
  for (const [kaynak, host] of [
    [veri.asgari_ucret[0].kaynak, "csgb.gov.tr"],
    [veri.sgk_prime_esas_kazanc[0].kaynak, "www.sgk.gov.tr"],
    [veri.ucret_gelir_vergisi.kaynak, "cdn.gib.gov.tr"],
    [veri.kidem_tazminati_tavani[0].kaynak, "csgb.gov.tr"]
  ]) assert.equal(new URL(kaynak.url).hostname, host);
});

test("tarih sorgusu kıdem tavanını yürürlük sınırında değiştirir", () => {
  const haziran = istek("?tarih=2026-06-30").veri.kidem_tazminati_tavani;
  const temmuz = istek("?yil=2026&tarih=2026-07-01").veri.kidem_tazminati_tavani;
  assert.equal(haziran.length, 1);
  assert.equal(haziran[0].gecerli_son, "2026-06-30");
  assert.equal(haziran[0].yillik_tavan_tl, "64948.77");
  assert.equal(temmuz.length, 1);
  assert.equal(temmuz[0].gecerli_baslangic, "2026-07-01");
  assert.equal(temmuz[0].yillik_tavan_tl, "73729.87");
});

test("2025 SGK genelgesindeki yuvarlanmış tavanı ve döneme ait kayıtları döndürür", () => {
  const { durum, veri } = istek("?yil=2025");
  assert.equal(durum, 200);
  assert.equal(veri.yil, 2025);
  assert.equal(veri.tarih, null);
  assert.equal(veri.asgari_ucret[0].net_aylik_tl, "22104.67");
  const [pek] = veri.sgk_prime_esas_kazanc;
  assert.equal(pek.aylik_alt_sinir_tl, "26005.50");
  assert.equal(pek.aylik_ust_sinir_tl, "195041.40");
  assert.equal(pek.gecerli_baslangic, "2025-01-01");
  assert.equal(pek.gecerli_son, "2025-12-31");
  assert.equal(pek.kaynak.kurum, "Sosyal Güvenlik Kurumu");
  assert.match(pek.kaynak.belge, /2025\/2/);
  assert.deepEqual(veri.ucret_gelir_vergisi.dilimler.map(d => d.kumulatif_matrah_ust_tl),
    ["158000.00", "330000.00", "1200000.00", "4300000.00", null]);
  for (const [tarih, tavan] of [["2025-06-30", "46655.43"], ["2025-07-01", "53919.68"]]) {
    const secili = istek("?tarih=" + tarih).veri;
    assert.equal(secili.tarih, tarih);
    assert.deepEqual(secili.sgk_prime_esas_kazanc, [pek]);
    assert.deepEqual(secili.kidem_tazminati_tavani.map(d => d.yillik_tavan_tl), [tavan]);
  }
});

test("2024 SGK tavanı, vergi tarifesi ve yıl içindeki yürürlük dönemleri", () => {
  const { durum, veri } = istek("?yil=2024");
  assert.equal(durum, 200);
  assert.equal(veri.yil, 2024);
  assert.equal(veri.tarih, null);
  assert.equal(veri.asgari_ucret[0].brut_aylik_tl, "20002.50");
  assert.equal(veri.asgari_ucret[0].net_aylik_tl, "17002.12");
  const [pek] = veri.sgk_prime_esas_kazanc;
  assert.equal(pek.aylik_alt_sinir_tl, "20002.50");
  assert.equal(pek.aylik_ust_sinir_tl, "150018.90");
  assert.equal(pek.gecerli_baslangic, "2024-01-01");
  assert.equal(pek.gecerli_son, "2024-12-31");
  assert.match(pek.kaynak.belge, /2024\/2/);
  assert.deepEqual(veri.ucret_gelir_vergisi.dilimler.map(d => [d.kumulatif_matrah_ust_tl, d.oran_yuzde]),
    [["110000.00", "15.00"], ["230000.00", "20.00"], ["870000.00", "27.00"], ["3000000.00", "35.00"], [null, "40.00"]]);

  for (const [tarih, kidem, prim] of [
    ["2024-02-29", "35058.58", "2.00"],
    ["2024-06-30", "35058.58", "2.00"],
    ["2024-07-01", "41828.42", "2.00"],
    ["2024-08-31", "41828.42", "2.00"],
    ["2024-09-01", "41828.42", "2.25"],
    ["2024-12-31", "41828.42", "2.25"]
  ]) {
    const secili = istek("?yil=2024&tarih=" + tarih);
    assert.equal(secili.durum, 200, tarih);
    assert.deepEqual(secili.veri.sgk_prime_esas_kazanc, [pek], tarih);
    assert.deepEqual(secili.veri.kidem_tazminati_tavani.map(d => d.yillik_tavan_tl), [kidem], tarih);
    assert.deepEqual(secili.veri.kisa_vadeli_sigorta_primi.map(d => d.oran_yuzde), [prim], tarih);
  }
  assert.ok(!("kisa_vadeli_sigorta_primi" in istek("?yil=2025").veri));
  assert.ok(!("kisa_vadeli_sigorta_primi" in istek("?yil=2026").veri));
});

for (const [yil, dilimler, donemler] of [
  [2022, ["32000.00", "70000.00", "250000.00", "880000.00", null], [
    ["5004.00", "4253.40", "37530.00", "10848.59", "2022/1"],
    ["6471.00", "5500.35", "48532.50", "15371.40", "2022/13"]
  ]],
  [2023, ["70000.00", "150000.00", "550000.00", "1900000.00", null], [
    ["10008.00", "8506.80", "75060.00", "19982.83", "2023/3"],
    ["13414.50", "11402.32", "100608.90", "23489.83", "2023/22"]
  ]]
]) {
  test(`${yil} asgari ücret, SGK ve kıdem tabloları 1 Temmuz'da yeni döneme geçer`, () => {
    const { durum, veri } = istek(`?yil=${yil}`);
    assert.equal(durum, 200);
    assert.equal(veri.yil, yil);
    assert.equal(veri.tarih, null);
    assert.deepEqual(veri.ucret_gelir_vergisi.dilimler.map(d => d.kumulatif_matrah_ust_tl), dilimler);
    const tarihler = [
      [`${yil}-06-30`, `${yil}-01-01`, `${yil}-06-30`],
      [`${yil}-07-01`, `${yil}-07-01`, `${yil}-12-31`]
    ];
    for (const [sira, [brut, net, pek, kidem, genelge]] of donemler.entries()) {
      const [tarih, ilkGun, sonGun] = tarihler[sira];
      const secili = istek(`?yil=${yil}&tarih=${tarih}`);
      assert.equal(secili.durum, 200, tarih);
      assert.equal(secili.veri.tarih, tarih);
      for (const alan of ["asgari_ucret", "sgk_prime_esas_kazanc", "kidem_tazminati_tavani"]) {
        assert.equal(veri[alan].length, 2, alan);
        assert.deepEqual(secili.veri[alan], [veri[alan][sira]], alan);
        assert.equal(veri[alan][sira].gecerli_baslangic, ilkGun, alan);
        assert.equal(veri[alan][sira].gecerli_son, sonGun, alan);
      }
      assert.equal(veri.asgari_ucret[sira].brut_aylik_tl, brut);
      assert.equal(veri.asgari_ucret[sira].net_aylik_tl, net);
      assert.equal(veri.sgk_prime_esas_kazanc[sira].aylik_alt_sinir_tl, brut);
      assert.equal(veri.sgk_prime_esas_kazanc[sira].aylik_ust_sinir_tl, pek);
      assert.ok(veri.sgk_prime_esas_kazanc[sira].kaynak.belge.includes(genelge + " sayılı"));
      assert.equal(veri.kidem_tazminati_tavani[sira].yillik_tavan_tl, kidem);
    }
  });
}

test("sorgu doğrulaması, pilot kapsamı ve salt okunur yöntemler", () => {
  assert.deepEqual(istek().veri.yillar, [2022, 2023, 2024, 2025, 2026]);
  for (const sorgu of ["?yil=", "?yil=2026&yil=2025", "?tarih=2026-02-29", "?yil=2025&tarih=2026-01-01", "?brut=10000"]) {
    assert.equal(istek(sorgu).durum, 400, sorgu);
  }
  assert.equal(istek("?yil=2021").durum, 404);
  assert.equal(istek("?yil=2026", "HEAD").veri, null);
  const post = istek("?yil=2026", "POST");
  assert.equal(post.durum, 405);
  assert.equal(post.basliklar.Allow, "GET, HEAD");
  assert.equal(post.basliklar["Cache-Control"], "no-store");
});
