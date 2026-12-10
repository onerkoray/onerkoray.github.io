#!/usr/bin/env node
/*
 * Marka işareti: "K" (10 Aralık 2026).
 *
 * asof ve Translationum logolarının ailesinden: koyu zemin, 7/32 köşe, yuvarlak
 * uçlu kalın çizgiler. Gri gövde asof'un ekseni, indigo ve kehribar kollar iki
 * okuma: yükselen brüt, inen kesinti. Öncesinde site sahibinin "Yükselen
 * sütunlar" taslağı vardı (28 Kasım - 10 Aralık 2026); değişikliği site sahibi
 * istedi.
 *
 * ÇIKTI
 *   logo.svg (64x64) ve kök favicon sembolü (--sembol). tools/favikon.py sembolü
 *   buradan alıp sitenin favicon şablonuna koyar (32'lik kap, koyu tema);
 *   tools/ikon.py favicon.ico ve apple-touch-icon.png'yi ondan raster eder.
 *
 * Kullanım: node tools/marka.js          # logo.svg'yi yazar
 *           node tools/marka.js --check  # logo.svg üreteçle aynı mı
 */
"use strict";

var fs = require("fs");
var path = require("path");
var KOK = path.dirname(__dirname);

/* Renkler style.css'ten: --logo-zemin, --marka (üst kol), --marka-2 (alt kol).
   tools/favikon-test.js aynı üçünü favicon.svg'de arar. */
var RENK = { zemin: "#14171d", govde: "#8b919a", ust: "#7d93f0", alt: "#c88626" };
var KALINLIK = 4.6;

/* Çizim 24x24 kutuda; 32'lik kaba translate(4 3) ile oturur (tools/favikon.py). */
var CIZGI = [["govde", "M5.3 20V6"], ["ust", "M10.6 13.2 18 6"], ["alt", "M14.6 16.8 18 20"]];

/* Kök favicon sembolü. Kehribar kol fv-vurgu sınıfını taşır: alt çubuk çizilmez. */
function sembol() {
  return '<g stroke-width="' + KALINLIK + '">' + CIZGI.map(function (c) {
    return "<path" + (c[0] === "alt" ? ' class="fv-vurgu"' : "") + ' d="' + c[1] + '" stroke="' + RENK[c[0]] + '"/>';
  }).join("") + "</g>";
}

/* logo.svg: favicon'un açık temadaki hali, iki kat ölçekte.
   HAREKET: açılışta gövde yukarı çekilir, kollar sırayla uzar; bir kez, taşmasız.
   Animasyon yalnız "from" tanımlar: animasyonsuz hal son haldir.
   "Hareketi azalt" tercihinde hiçbiri oynamaz. Favicon durağandır. */
function logo() {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Koray Öner">',
    "  <!-- K: tools/marka.js üretir, elle düzenleme. -->",
    "  <style>",
    "    .lg { stroke-dasharray: 1 2; animation: lg-ciz .5s cubic-bezier(.4,0,.2,1) both }",
    "    .lg-ust { animation-delay: .25s } .lg-alt { animation-delay: .45s }",
    "    @keyframes lg-ciz { from { stroke-dashoffset: 1; opacity: 0 } }",
    "    @media (prefers-reduced-motion: reduce) { .lg { animation: none } }",
    "  </style>",
    '  <g transform="scale(2)">',
    '    <rect width="32" height="32" rx="7" fill="' + RENK.zemin + '"/>',
    '    <g transform="translate(4 3)" fill="none" stroke-width="' + KALINLIK + '" stroke-linecap="round">'
  ].concat(CIZGI.map(function (c) {
    return '      <path class="lg lg-' + c[0] + '" pathLength="1" d="' + c[1] + '" stroke="' + RENK[c[0]] + '"/>';
  }), ["    </g>", "  </g>", "</svg>", ""]).join("\n");
}

function main() {
  var hedef = path.join(KOK, "logo.svg"), yeni = logo();
  if (process.argv.indexOf("--sembol") !== -1) { process.stdout.write(sembol()); return 0; }
  if (process.argv.indexOf("--check") !== -1) {
    var fav = fs.readFileSync(path.join(KOK, "favicon.svg"), "utf8");
    if (!fs.existsSync(hedef) || fs.readFileSync(hedef, "utf8") !== yeni || fav.indexOf(sembol()) === -1) {
      console.error("  logo.svg ya da favicon.svg üreteçle aynı değil");
      console.log("Düzeltmek için: node tools/marka.js, sonra python tools/favikon.py ve python tools/ikon.py");
      return 1;
    }
    console.log("Marka işareti üreteçle aynı.");
    return 0;
  }
  fs.writeFileSync(hedef, yeni, "utf8");
  console.log("logo.svg yazıldı. Sonra: python tools/favikon.py && python tools/ikon.py");
  return 0;
}

process.exit(main());
