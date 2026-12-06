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

test("sorgu doğrulaması, pilot kapsamı ve salt okunur yöntemler", () => {
  assert.deepEqual(istek().veri.yillar, [2025, 2026]);
  for (const sorgu of ["?yil=", "?yil=2026&yil=2025", "?tarih=2026-02-29", "?yil=2025&tarih=2026-01-01", "?brut=10000"]) {
    assert.equal(istek(sorgu).durum, 400, sorgu);
  }
  assert.equal(istek("?yil=2024").durum, 404);
  assert.equal(istek("?yil=2026", "HEAD").veri, null);
  const post = istek("?yil=2026", "POST");
  assert.equal(post.durum, 405);
  assert.equal(post.basliklar.Allow, "GET, HEAD");
  assert.equal(post.basliklar["Cache-Control"], "no-store");
});
