/* Bordro sayfasının envanteri: araçları HTML bağımlılıklarından, testleri çalıştırarak okur. */
"use strict";
var fs = require("fs");
var path = require("path");
var cp = require("child_process");
var KOK = path.dirname(__dirname);

/* Alt hesaplar (modlar) modul/<kimlik>/ altında durur ve ana aracın
   sekmesinde açılır; adresleri <ana araç>/#mod-<kimlik>. */
function modAdresleri(kok) {
  var dosya = path.join(kok, "scripts", "emekli-araclar.json");
  if (!fs.existsSync(dosya)) return {};
  var plan = JSON.parse(fs.readFileSync(dosya, "utf8")), out = {};
  Object.keys(plan.modlar).forEach(function (k) { out[plan.modlar[k].kimlik] = plan.modlar[k].ev + "/#mod-" + plan.modlar[k].kimlik; });
  return out;
}

function araclar(kok) {
  kok = kok || KOK;
  var modlar = modAdresleri(kok);
  var dizinler = fs.readdirSync(kok, { withFileTypes: true }).filter(function (d) {
    return d.isDirectory() && d.name[0] !== "." && d.name !== "bordro" && d.name !== "_cekirdek" && d.name !== "modul";
  }).map(function (d) { return { slug: d.name, klasor: path.join(kok, d.name) }; });
  Object.keys(modlar).forEach(function (id) {
    dizinler.push({ slug: modlar[id], klasor: path.join(kok, "modul", id) });
  });
  return dizinler.map(function (d) {
    var dosya = path.join(d.klasor, "index.html");
    if (!fs.existsSync(dosya)) return null;
    var html = fs.readFileSync(dosya, "utf8").replace(/<!--[\s\S]*?-->/g, "");
    var kaynaklar = Array.from(html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)).map(function (m) {
      return path.resolve(path.dirname(dosya), m[1].split(/[?#]/)[0]);
    });
    var baglar = kaynaklar.filter(function (p) { return path.dirname(p) === path.join(kok, "bordro"); });
    if (!baglar.length) return null;
    var baslik = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
    return {
      slug: d.slug,
      ad: baslik ? baslik[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() : d.slug,
      cekirdek: baglar.indexOf(path.join(kok, "bordro", "motor.js")) !== -1,
      dosyalar: baglar.map(function (p) { return path.basename(p); })
    };
  }).filter(Boolean).sort(function (a, b) { return a.slug.localeCompare(b.slug, "tr"); });
}

function testOzeti(cikti) {
  var m = cikti.match(/(?:^|\n)(\d+)\s+(?:geçti|gecti),\s*(\d+)\s+(?:kaldı|kaldi)\./);
  if (!m || Number(m[2]) !== 0) throw new Error("Test özeti okunamadı veya başarısız doğrulama var.");
  return Number(m[1]);
}

function testler() {
  return fs.readdirSync(path.join(KOK, "bordro")).filter(function (f) {
    return f === "test.js" || /-test\.js$/.test(f);
  }).sort().map(function (f) {
    var cikti = cp.execFileSync(process.execPath, [path.join(KOK, "bordro", f)], { encoding: "utf8" });
    return { dosya: f, sayi: testOzeti(cikti) };
  });
}

/* Aracın sayfaya göreli adresi: alt hesapta sekme çapası, araçta klasör. */
function adres(slug) { return slug.indexOf("#") >= 0 ? slug : slug + "/"; }

module.exports = { adres: adres, araclar: araclar, testler: testler, testOzeti: testOzeti };
