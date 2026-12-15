#!/usr/bin/env node
/*
 * Sayfalardaki "N test" iddiaları gerçek test çıktısıyla aynı mı?
 *
 * NEDEN: sayı elle yazılıyordu. 15 Aralık 2026'da üç yerde eskimişti: Birikim 67
 * yazıyordu (gerçek 72), Nakit Akışı 66 (69), Finansal İkiz 152 (82). Testler
 * burada koşulur, son "N geçti" satırındaki sayı sayfaya ve paylaşım kartının
 * metnine (tools/make-og.py) yazılır.
 *
 * Kart metni değişirse ardından: python tools/make-og.py <anahtar>
 *
 * Kullanım: node tools/test-sayisi.js           # yaz
 *           node tools/test-sayisi.js --check   # CI
 */
"use strict";

var fs = require("fs");
var path = require("path");
var cp = require("child_process");
var KOK = path.dirname(__dirname);

/* Aracın dizini -> bağlandığı test dosyaları. Fatura iki dosyayı ayrı ayrı da sayar. */
var ARACLAR = {
  "birikim-hesaplama": ["birikim-hesaplama/test.js"],
  "ev-almak-mi-kiralamak-mi": ["ev-almak-mi-kiralamak-mi/test.js"],
  "fatura-olusturma": ["fatura-olusturma/test.js", "fatura-olusturma/arsiv-test.js"],
  "finansal-ikiz": ["finans/ikiz-test.js"],
  "finansal-ozgurluk-hesaplama": ["finansal-ozgurluk-hesaplama/test.js"],
  "kisisel-enflasyon": ["finans/kisisel-enflasyon-test.js"],
  "kredi-hesaplama": ["kredi-hesaplama/test.js"],
  "nakit-akisi-analizi": ["finans/nakit-akisi-test.js"],
  "prim-ikramiye-vergisi": ["bordro/ek-odeme-test.js"],
  "ucret-kar-payi-optimizasyonu": ["ucret-kar-payi-optimizasyonu/test.js"],
  "vergi-kamasi-hesaplama": ["vergi-kamasi-hesaplama/test.js"],
  "zam-hesaplama": ["zam-hesaplama/test.js"]
};
var KALIP = /\b(\d+)(?= (?:doğrulama )?test(?:le\b|i\b|\b))/g;

function say(dosya) {
  var r = cp.spawnSync(process.execPath, [path.join(KOK, dosya)], { encoding: "utf8" });
  var m = (r.stdout || "").match(/(\d+) ge[çc]ti/g);
  if (r.status !== 0 || !m) throw new Error(dosya + ": test geçmedi ya da sayı okunamadı");
  return parseInt(m[m.length - 1], 10);
}

function main() {
  var kontrol = process.argv.indexOf("--check") !== -1, bayat = [], iddia = 0;
  var ogYol = path.join(KOK, "tools", "make-og.py"), og = fs.readFileSync(ogYol, "utf8"), ogHam = og;

  Object.keys(ARACLAR).forEach(function (slug) {
    var parca = ARACLAR[slug].map(say);
    var toplam = parca.reduce(function (a, b) { return a + b; }, 0);
    function duzelt(metin, yer) {
      return metin.replace(KALIP, function (n) {
        iddia++;
        if (+n === toplam || parca.indexOf(+n) !== -1) return n;
        bayat.push(yer + ": " + n + " yazıyor, " + toplam + " olmalı");
        return String(toplam);
      });
    }
    var bulunan = iddia;
    [slug + "/index.html", slug + "/metodoloji/index.html"].forEach(function (f) {
      var yol = path.join(KOK, f);
      if (!fs.existsSync(yol)) return;
      var s = fs.readFileSync(yol, "utf8"), y = duzelt(s, f);
      if (!kontrol && y !== s) fs.writeFileSync(yol, y, "utf8");
    });
    if (iddia === bulunan) throw new Error(slug + ": sayfada test sayısı bulunamadı; liste eski");
    /* Kart metni: make-og.py'de bu dizine giden kayıtların gövdesi. */
    og = og.replace(new RegExp('\\("' + slug + '(?:/metodoloji)?", [\\s\\S]*?\\],', "g"), function (k) { return duzelt(k, "tools/make-og.py"); });
  });
  if (!kontrol && og !== ogHam) fs.writeFileSync(ogYol, og, "utf8");

  if (kontrol && bayat.length) {
    console.error("Bayat test sayısı:\n  " + bayat.join("\n  ") + "\nDüzeltmek için: node tools/test-sayisi.js");
    return 1;
  }
  console.log(iddia + " test sayısı iddiası " + (bayat.length ? "tarandı, düzeltilen:\n  " + bayat.join("\n  ") : "gerçek test çıktısıyla aynı."));
  return 0;
}

process.exit(main());
