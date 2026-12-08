"use strict";

const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const kok = path.resolve(__dirname, "..");
const api = "api/mevzuat/v1/parametreler.js";
const motor = "bordro/parametreler.js";
// Bu commit 8 Aralık 2026'da canlı API ile doğrulanan 2023 tablosunu içerir.
// Bilgi tarihi, arşiv kontrolünün tarihidir. Yasal yayım tarihi olarak kullanılmaz.
const referans = "e2ea21fcee6d5487ada59d80bd75e541f0a88961";
const bilgiTarihi = "2026-12-08";
const ilkGun = "2023-01-01";
const bitis = "2024-01-01";
const haziran = "2023-06-30";
const temmuz = "2023-07-01";

const alanlar = [
  { tablo: "asgari_ucret", alan: "brut_aylik_tl", ad: "Brüt asgari ücret", birim: "TRY/ay" },
  { tablo: "sgk_prime_esas_kazanc", alan: "aylik_ust_sinir_tl", ad: "SGK tavanı", birim: "TRY/ay" },
  { tablo: "kidem_tazminati_tavani", alan: "yillik_tavan_tl", ad: "Kıdem tavanı", birim: "TRY/yıl" }
];

function yanitla(handler, sorgu) {
  let govde;
  const res = { setHeader() {}, end(veri) { govde = JSON.parse(veri); } };
  handler({ method: "GET", url: "/api/mevzuat/v1/parametreler/?" + sorgu }, res);
  assert.equal(res.statusCode, 200, sorgu);
  assert.equal(govde.yil, 2023);
  assert.equal(govde.para_birimi, "TRY");
  return govde;
}

function sonrakiGun(tarih) {
  const gun = new Date(tarih + "T00:00:00Z");
  assert.equal(gun.toISOString().slice(0, 10), tarih);
  gun.setUTCDate(gun.getUTCDate() + 1);
  return gun.toISOString().slice(0, 10);
}

function satirlar(veri) {
  return alanlar.flatMap(({ tablo, alan, birim }) => veri[tablo].map(donem => {
    assert.match(donem[alan], /^\d+\.\d{2}$/);
    assert.equal(new URL(donem.kaynak.url).protocol, "https:");
    return [alan, donem.gecerli_baslangic, sonrakiGun(donem.gecerli_son),
      bilgiTarihi, "", donem[alan], birim, donem.kaynak.url];
  }));
}

function yaz(dosya, satirlar) {
  const baslik = "key,valid_from,valid_until,known_from,known_until,value,unit,source";
  const csv = satirlar.map(satir => satir.map(hucre => '"' + hucre.replaceAll('"', '""') + '"').join(","));
  fs.writeFileSync(dosya, [baslik, ...csv, ""].join("\n"));
}

function cli(beklenen, ...argumanlar) {
  const sonuc = spawnSync(process.argv[2], argumanlar, { encoding: "utf8", timeout: 20000 });
  assert.ifError(sonuc.error);
  assert.equal(sonuc.status, beklenen, [argumanlar[0], sonuc.stderr, sonuc.stdout].join("\n"));
  return sonuc.stdout;
}

assert.equal(process.argv.length, 3, "Kullanım: node tools/mevzuat-guard.js <asof-contract>");
assert.equal(cli(0, "--version").trim(), "asof-contract 0.3.0");

const geciciKok = fs.realpathSync(os.tmpdir());
const gecici = fs.mkdtempSync(path.join(geciciKok, "bordro-guard-"));
try {
  // CSV'ler CI sırasında mevcut API uygulamasından ve aynı kodun sabit Git
  // sürümünden üretilir. Bordro tutarları için yeni bir veri tablosu tutulmaz.
  for (const dosya of [api, motor]) {
    const hedef = path.join(gecici, "referans", dosya);
    fs.mkdirSync(path.dirname(hedef), { recursive: true });
    fs.writeFileSync(hedef, execFileSync("git", ["show", referans + ":" + dosya], { cwd: kok }));
  }
  const onceki = require(path.join(gecici, "referans", api));
  const guncel = require(path.join(kok, api));
  const baz = path.join(gecici, "referans.csv");
  const aday = path.join(gecici, "aday.csv");
  const bozuk = path.join(gecici, "bozuk.csv");
  yaz(baz, satirlar(yanitla(onceki, "yil=2023")));
  const guncelSatirlar = satirlar(yanitla(guncel, "yil=2023"));
  yaz(aday, guncelSatirlar);

  for (const dosya of [baz, aday]) {
    cli(0, "check", dosya, "--cover-from", ilkGun, "--cover-until", bitis, "--known-on", bilgiTarihi);
  }
  // lint: geçerli ama büyük olasılıkla yanlış tablolar. Birim yazımı
  // satırdan satıra kayarsa ("TRY/ay" yerine "TRY") guard bunu görmez,
  // çünkü değer ve birim birlikte değişmiş sayılır; lint karışık birim diye
  // yakalar. Dönemler arasında boşluk da aynı kapıda kalır.
  assert.deepEqual(JSON.parse(cli(0, "lint", aday, "--format", "json")), []);
  const birimHatali = path.join(gecici, "birim.csv");
  yaz(birimHatali, guncelSatirlar.map(satir => satir[0] === "brut_aylik_tl" && satir[1] === temmuz
    ? satir.with(6, "TRY") : satir));
  const birimBulgusu = JSON.parse(cli(4, "lint", birimHatali, "--format", "json"));
  assert.deepEqual(birimBulgusu.map(b => [b.lint, b.key]), [["mixed-units", "brut_aylik_tl"]]);

  const aralik = ["--from", ilkGun, "--until", bitis, "--known-on", bilgiTarihi, "--format", "json"];
  assert.deepEqual(JSON.parse(cli(0, "guard", baz, aday, ...aralik)).changes, []);

  const haziranVerisi = yanitla(guncel, "tarih=" + haziran);
  const temmuzVerisi = yanitla(guncel, "tarih=" + temmuz);
  const { changes } = JSON.parse(cli(0, "diff", aday, "--before", haziran, "--after", temmuz,
    "--known-on", bilgiTarihi, "--format", "json"));
  assert.equal(changes.length, alanlar.length);
  const ozet = ["### Bordro Motoru 2023 tarih sınırı", "",
    "| Parametre | 30 Haziran | 1 Temmuz |", "|---|---:|---:|"];
  for (const { tablo, alan, ad } of alanlar) {
    assert.equal(haziranVerisi[tablo].length, 1);
    assert.equal(temmuzVerisi[tablo].length, 1);
    const degisim = changes.find(satir => satir.key === alan);
    assert.ok(degisim, alan);
    assert.equal(degisim.before.valid_until, temmuz);
    assert.equal(degisim.after.valid_from, temmuz);
    assert.equal(degisim.before.value, haziranVerisi[tablo][0][alan]);
    assert.equal(degisim.after.value, temmuzVerisi[tablo][0][alan]);
    ozet.push("| " + ad + " | " + degisim.before.value + " | " + degisim.after.value + " |");
  }

  // Temmuz SGK tavanına yanlışlıkla Haziran değeri yazılırsa guard CI'ı durdurur.
  const pek = changes.find(satir => satir.key === "aylik_ust_sinir_tl");
  yaz(bozuk, guncelSatirlar.map(satir => satir[0] === pek.key && satir[1] === temmuz
    ? satir.with(5, pek.before.value) : satir));
  assert.deepEqual(JSON.parse(cli(3, "guard", baz, bozuk, ...aralik)).changes, [{
    key: pek.key,
    valid_from: temmuz,
    valid_until: bitis,
    baseline: { value: pek.after.value, unit: pek.after.unit },
    candidate: { value: pek.before.value, unit: pek.before.unit }
  }]);
  ozet.push("", "Referans karşılaştırması geçti. Haziran SGK tavanının Temmuz'a taşındığı örneği guard 3 koduyla reddetti.",
    "lint bulgusuz geçti. Temmuz asgari ücret satırında birim \"TRY\" yazılan örneği 4 koduyla reddetti.");
  console.log(ozet.join("\n"));
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, ozet.join("\n") + "\n");
} finally {
  const hedef = fs.realpathSync(gecici);
  if (path.dirname(hedef) !== geciciKok || !path.basename(hedef).startsWith("bordro-guard-")) {
    throw new Error("Beklenmeyen geçici dizin: " + hedef);
  }
  fs.rmSync(hedef, { recursive: true, force: true });
}
