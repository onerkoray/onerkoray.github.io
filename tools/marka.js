#!/usr/bin/env node
/*
 * Marka işareti: "Dilimler" (15 Aralık 2026). Site sahibinin seçimi.
 *
 * oss.korayoner.dev ailesinden: koyu zemin, 7/32 köşe, dolu bloklar, gri çizgi.
 * Üç sütun yükselen üç ücret: alttaki blok ele geçen, üstteki kehribar blok
 * vergi. İlk sütun beyaz ve vergisiz; ücret arttıkça kehribar pay büyür.
 * Şematiktir, ölçek iddiası taşımaz. Durağandır: öncesindeki K (10-15 Aralık
 * 2026) açılışta kendini çizerken ilk karede kabı boş bırakıyordu.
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

/* Renkler style.css'ten: --logo-zemin, --logo-sembol (ilk sütun), --marka (net),
   --marka-2 (vergi). tools/favikon-test.js aynılarını favicon.svg'de arar. */
var RENK = { zemin: "#14171d", ilk: "#e7e9ee", taban: "#8b919a", net: "#7d93f0", vergi: "#c88626" };

/* Dolu blok: 2 birimlik aynı renk kenar köşeyi yuvarlar; görünen ölçü x, y, w, h. */
function kutu(x, y, w, h, renk, sinif) {
  return "<rect" + (sinif ? ' class="' + sinif + '"' : "") + ' x="' + (x + 1) + '" y="' + (y + 1) +
    '" width="' + (w - 2) + '" height="' + (h - 2) + '" rx="1" fill="' + renk + '" stroke="' + renk + '"/>';
}

/* Çizim 32'lik kabın kendi koordinatlarında; sütunlar tam piksele oturur. */
function parcalar() {
  return [
    '<path d="M6 26h20" stroke="' + RENK.taban + '" stroke-linecap="round"/>',
    kutu(5, 16, 6, 7, RENK.ilk),
    kutu(13, 15, 6, 8, RENK.net),
    kutu(13, 9.5, 6, 4, RENK.vergi),
    kutu(21, 13.5, 6, 9.5, RENK.net),
    kutu(21, 5, 6, 7, RENK.vergi, "fv-vurgu")
  ];
}

/* Kök favicon sembolü. Şablon sembolü translate(4 3) içine koyar; burada geri alınır.
   Son vergi bloğu fv-vurgu sınıfını taşır: alt çubuk çizilmez. */
function sembol() {
  return '<g transform="translate(-4 -3)" stroke-width="2">' + parcalar().join("") + "</g>";
}

/* logo.svg: favicon'un açık temadaki hali, iki kat ölçekte. Durağandır: üst çubukta
   her sayfa açılışında görünür, ilk karede tam olmalı. */
function logo() {
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Koray Öner">',
    "  <!-- Dilimler: tools/marka.js üretir, elle düzenleme. -->",
    '  <g transform="scale(2)" fill="none" stroke-width="2">',
    '    <rect width="32" height="32" rx="7" fill="' + RENK.zemin + '"/>'
  ].concat(parcalar().map(function (p) { return "    " + p.replace(' class="fv-vurgu"', ""); }),
    ["  </g>", "</svg>", ""]).join("\n");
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
