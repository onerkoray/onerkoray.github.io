#!/usr/bin/env node
/*
 * Marka işareti: "Yükselen sütunlar" (28 Kasım 2026).
 *
 * Site sahibinin verdiği taslaktan: üç sütun yükselir, tepeleri eğik; altlarından
 * sağa doğru kalkan bir eğri geçer ve sütunları aynı çizgiden keser. Okuması:
 * brüt, kesintiler ve net; hesap ilerledikçe büyüyen birikim. Renkler sitenin
 * paletinden: mürekkep zemin, kâğıt sütunlar, marka yeşili eğri.
 *
 * ÇIKTI
 *   logo.svg (64x64). Kök favicon.svg aynı dosyadır: tools/favikon.py logo.svg'yi
 *   okur, tools/ikon.py favicon.ico ve apple-touch-icon.png'yi ondan raster eder.
 *
 * Kullanım: node tools/marka.js          # logo.svg'yi yazar
 *           node tools/marka.js --check  # logo.svg üreteçle aynı mı
 */
"use strict";

var fs = require("fs");
var path = require("path");
var KOK = path.dirname(__dirname);

var RENK = { zemin: "#17201d", sutun: "#f5f7f6", egri: "#19a07e" };

/* Çizim taslağın kendi koordinatlarında (yaklaşık 454 x 392 birimlik kutu);
   tek bir dönüşümle 64'lük karonun ortasına yerleşir. */
var KUTU = { x: 543, y: 256, w: 454, h: 392 };
var GEN = 46;                                   // işaretin karodaki genişliği
var OLCEK = GEN / KUTU.w;
var TX = (64 - GEN) / 2, TY = (64 - KUTU.h * OLCEK) / 2;

/* Sütunlar: [sol x, sağ x, sol tepe y, sağ tepe y]; alt uçları kesim eğrisinde. */
var SUTUN = [[594, 689, 508, 453], [722, 824, 433, 376], [859, 997, 327, 257]];
/* Eğrinin üst kenarı M543 648Q860 590 997 405; sütunları kesen çizgi aynı
   eğrinin 22 birim üstü. */
var KESIM = "M543 626Q860 568 997 383";

function f(x) { return (Math.round(x * 1000) / 1000).toString(); }

function logo() {
  var sutunlar = SUTUN.map(function (s) {
    return '<path d="M' + s[0] + " " + s[2] + "L" + s[1] + " " + s[3] + "V700H" + s[0] + 'Z"/>';
  }).join("");
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Koray Öner">\n' +
    "  <!-- Yükselen sütunlar: tools/marka.js üretir, elle düzenleme. -->\n" +
    '  <defs><clipPath id="km-kesim"><path d="' + KESIM + 'L997 200H500V626Z"/></clipPath></defs>\n' +
    '  <rect width="64" height="64" rx="14" fill="' + RENK.zemin + '"/>\n' +
    '  <g transform="translate(' + f(TX) + " " + f(TY) + ") scale(" + f(OLCEK) + ") translate(-" + KUTU.x + " -" + KUTU.y + ')">\n' +
    '    <g fill="' + RENK.sutun + '" clip-path="url(#km-kesim)">' + sutunlar + "</g>\n" +
    /* Eğri: alt kenar sağa uzanıp yuvarlak bir köşeyle dikleşir, üst kenar geri döner. */
    '    <path fill="' + RENK.egri + '" d="M543 648Q800 640 965 598Q997 590 997 560V405Q860 590 543 648Z"/>\n' +
    "  </g>\n</svg>\n";
}

function main() {
  var hedef = path.join(KOK, "logo.svg"), yeni = logo();
  if (process.argv.indexOf("--check") !== -1) {
    if (!fs.existsSync(hedef) || fs.readFileSync(hedef, "utf8") !== yeni) {
      console.error("  logo.svg üreteçle aynı değil");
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
