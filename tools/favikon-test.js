#!/usr/bin/env node
/*!
 * Favicon sistemi regresyonları.
 *
 * NEDEN: faviconun bozulması SESSİZ bir hatadır. Sayfa açılır, araç
 * çalışır, yalnızca sekme şeridinde yanlış ya da eksik bir simge durur —
 * ve kimse hata bildirmez. Bu sistem 2026-09-13'te tam da bu yüzden
 * yeniden yazıldı: 28 sayfa genel markaya düşüyordu ve kap rengi sitenin
 * beş paletinin dördüyle çelişiyordu.
 *
 * Korunan dört kural:
 *   1. Faviconun renkleri style.css'ten KOPMAZ (tek doğruluk kaynağı).
 *   2. Her sayfanın bağlandığı favicon dosyası GERÇEKTEN VARDIR.
 *   3. Eski yeşil gradyan geri gelmez.
 *   4. Kaldırılan alt projeler (decorpalette, keymint) geri gelmez.
 */
"use strict";
var fs = require("fs");
var path = require("path");

var KOK = path.join(__dirname, "..");
var hata = 0;
var gecen = 0;

function esit(ad, b, bek) {
  if (b !== bek) {
    hata++;
    console.error("  BASARISIZ  " + ad + "\n      beklenen " + bek + ", bulunan " + b);
  } else { gecen++; console.log("  tamam      " + ad); }
}
function dogru(ad, k, detay) {
  if (!k) {
    hata++;
    console.error("  BASARISIZ  " + ad + (detay ? "\n      " + detay : ""));
  } else { gecen++; console.log("  tamam      " + ad); }
}
function oku(p) { return fs.readFileSync(path.join(KOK, p), "utf8"); }

/* Sitedeki bütün favicon.svg dosyaları. */
var ATLA = { ".git": 1, "_cekirdek": 1, node_modules: 1, __pycache__: 1 };
function tara(dizin, out) {
  fs.readdirSync(path.join(KOK, dizin || "."), { withFileTypes: true })
    .forEach(function (d) {
      var p = dizin ? dizin + "/" + d.name : d.name;
      if (d.isDirectory()) { if (!ATLA[d.name]) tara(p, out); }
      else if (d.name === "favicon.svg") out.push(p);
    });
  return out;
}
var hepsi = tara("", []);
/* 30 Eylül 2026: Genel kategorisi siteden kaldırıldı; alt projeler
   (decorpalette, keymint, dither-studio) de gitti. Kendi markasını taşıyan
   alt proje kalmadı: her favicon bu sistemin kuralına tabi. */
var bizim = hepsi;

/* ------------------------------------------------------------------ */
console.log("Renkler style.css'ten kopmuyor");
var css = oku("style.css");
function token(ad) {
  var m = css.match(new RegExp("--" + ad + ":\\s*(#[0-9a-f]{3,8})", "i"));
  return m ? m[1].toLowerCase() : null;
}
var MUREKKEP = token("logo-zemin");   // #14171d
var KAGIT = token("logo-sembol");     // #e7e9ee
var MARKA = token("marka");           // #7d93f0, paletten bağımsız
var VURGU = token("marka-2");         // #c88626, kök logodaki alt kol
dogru("--logo-zemin okundu", !!MUREKKEP, String(MUREKKEP));
dogru("--logo-sembol okundu", !!KAGIT, String(KAGIT));
dogru("--marka okundu", !!MARKA, String(MARKA));
dogru("--marka-2 okundu", !!VURGU, String(VURGU));

var ornek = oku("favicon.svg");
dogru("kap rengi --logo-zemin ile aynı", ornek.indexOf("fill: " + MUREKKEP) >= 0,
  "favicon.svg kap rengi style.css --logo-zemin ile eşleşmiyor");
dogru("sembol rengi --logo-sembol ile aynı", ornek.indexOf("stroke: " + KAGIT) >= 0,
  "favicon.svg sembol rengi style.css --logo-sembol ile eşleşmiyor");
dogru("üst kol rengi --marka ile aynı", ornek.indexOf('stroke="' + MARKA + '"') >= 0,
  "favicon.svg üst kol rengi style.css --marka ile eşleşmiyor");
dogru("alt kol rengi --marka-2 ile aynı", ornek.indexOf('stroke="' + VURGU + '"') >= 0,
  "favicon.svg alt kol rengi style.css --marka-2 ile eşleşmiyor");

/* Favicon marka işaretidir: okurun seçtiği palet onu yeniden boyamaz
   (7 Ekim 2026). Statik dosya tek doğru. */
var js = oku("script.js");
dogru("script.js favicon'u yeniden boyamıyor", !/FV_VARSAYILAN|faviconVurgusu|data:image\/svg\+xml/.test(js));

/* ------------------------------------------------------------------ */
console.log("\nHer favicon aynı sistemi kullanıyor (" + bizim.length + " dosya)");
var eksikKural = [];
bizim.forEach(function (p) {
  var s = oku(p);
  var sorun = [];
  if (s.indexOf('viewBox="0 0 32 32"') < 0) sorun.push("viewBox 32 değil");
  if (s.indexOf('rx="7"') < 0) sorun.push("köşe 7/32 değil");
  if (s.indexOf("prefers-color-scheme: dark") < 0) sorun.push("koyu tema yok");
  if (s.indexOf('class="fv-vurgu"') < 0) sorun.push("vurgu çubuğu yok");
  if (s.indexOf('aria-label="') < 0) sorun.push("aria-label yok");
  if (sorun.length) eksikKural.push(p + ": " + sorun.join(", "));
});
dogru("hepsi şablona uyuyor", eksikKural.length === 0, eksikKural.slice(0, 6).join("\n      "));

console.log("\nEski yeşil gradyan geri gelmedi");
var gradyan = bizim.filter(function (p) {
  var s = oku(p);
  return /linearGradient|#14b28e|#0a5f4e|rx="14"/.test(s);
});
dogru("gradyan/yuvarlak kap yok", gradyan.length === 0, gradyan.join(", "));

console.log("\nKaldırılan alt projeler geri gelmedi");
["decorpalette", "keymint", "dither-studio"].forEach(function (d) {
  dogru(d + "/ yok", !fs.existsSync(path.join(KOK, d)), "klasör yeniden eklenmiş");
});

console.log("\nHer sayfanın bağlandığı favicon GERÇEKTEN var");
function sayfalar(dizin, out) {
  fs.readdirSync(path.join(KOK, dizin || "."), { withFileTypes: true })
    .forEach(function (d) {
      var p = dizin ? dizin + "/" + d.name : d.name;
      if (d.isDirectory()) { if (!ATLA[d.name]) sayfalar(p, out); }
      else if (d.name.endsWith(".html")) out.push(p);
    });
  return out;
}
var kirik = [];
var kokeDusen = [];
var htmlListe = sayfalar("", []);
htmlListe.forEach(function (p) {
  var s = oku(p);
  var mm = s.match(/rel="icon" href="([^"]*?favicon\.svg)(?:\?[^"]*)?"/);
  if (!mm) return;
  var hedef = path.posix.normalize(path.posix.join(path.posix.dirname(p), mm[1]));
  if (!fs.existsSync(path.join(KOK, hedef))) kirik.push(p + " -> " + mm[1]);
  else if (hedef === "favicon.svg" && p !== "index.html") kokeDusen.push(p);
});
dogru("kırık favicon bağlantısı yok", kirik.length === 0, kirik.slice(0, 6).join("\n      "));

/* KOKE DUSEN SAYFA SAYISI SINIRLI. Kok markayi hak eden sayfalar var
   (hakkimda, iletisim, yasal metinler) ama bir ARAC ya da MAKALE koke
   duserse bu bir gerilemedir: 2026-09-13 oncesi 28 sayfa boyleydi. */
var beklenenKok = ["gizlilik/index.html", "hakkimda/index.html",
  "iletisim/index.html", "kullanim-kosullari/index.html",
  "yayin-ilkeleri/index.html", "404.html",
  /* Kişinin çalışma dizini: hakkımda gibi kök markayı taşır (2026-09-29). */
  "koray-oner/index.html",
  /* Site içi arama sayfası (2026-10-07): bir araç değil, sitenin kendisi. */
  "ara/index.html",
  /* Araç kataloğu (2026-10-07): bütün araçların listesi, tek bir araç değil. */
  "araclar/index.html", "rehber/index.html",
  /* Laboratuvar panelleri (2026-12-19): araç değil, kataloğun dört bölümü. */
  "araclar/ucret/index.html", "araclar/sgk/index.html", "araclar/vergi/index.html", "araclar/birikim/index.html",
  /* Ocak 2027 gündemi (2026-12-19): emekli zammı aracı alt hesap olunca
     onun simgesi bırakıldı; sayfa bir takvim derlemesi, araç değil. */
  "ocak-2027/index.html",
  /* İngilizce tanıtım (2026-10-20): hakkımda'nın İngilizce karşılığı. */
  "en/index.html"];
var fazla = kokeDusen.filter(function (p) { return beklenenKok.indexOf(p) < 0; });
dogru("kök markaya yalnızca hak eden sayfalar düşüyor", fazla.length === 0,
  "beklenmeyen: " + fazla.slice(0, 8).join(", "));

console.log("\nRaster yedekler var");
["favicon.ico", "apple-touch-icon.png"].forEach(function (f) {
  var v = fs.existsSync(path.join(KOK, f));
  dogru(f + " var", v);
  if (v) dogru(f + " boş değil", fs.statSync(path.join(KOK, f)).size > 500);
});

if (hata) { console.error("\n" + hata + " kontrol basarisiz."); process.exit(1); }
console.log("\n" + gecen + " gecti, 0 kaldi. (favicon sistemi kontrolleri)");
