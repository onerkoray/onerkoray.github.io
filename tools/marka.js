#!/usr/bin/env node
/*
 * Marka işareti: "Yükselen sütunlar" (28 Kasım 2026).
 *
 * Site sahibinin verdiği taslaktan: üç sütun yükselir, tepeleri eğik; altlarından
 * sağa doğru kalkan bir eğri geçer ve sütunları aynı çizgiden keser. Okuması:
 * brüt, kesintiler ve net; hesap ilerledikçe büyüyen birikim. Çizim aynı;
 * renk ve kap 10 Aralık 2026'da asof ve Translationum logolarının ailesine
 * alındı: koyu zemin, 7/32 köşe, indigo sütunlar, amber eğri.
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

/* Renkler style.css'ten: --logo-zemin, --marka (sütun), --marka-2 (eğri).
   tools/favikon-test.js aynı üçünü favicon.svg'de arar. */
var RENK = { zemin: "#14171d", sutun: "#7d93f0", egri: "#c88626" };

/* Çizim taslağın kendi koordinatlarında (yaklaşık 454 x 392 birimlik kutu). */
var KUTU = { x: 543, y: 256, w: 454, h: 392 };
/* Sütunlar: [sol x, sağ x, sol tepe y, sağ tepe y]; alt uçları kesim eğrisinde. */
var SUTUN = [[594, 689, 508, 453], [722, 824, 433, 376], [859, 997, 327, 257]];
/* Eğrinin üst kenarı M543 648Q860 590 997 405; sütunları kesen çizgi aynı
   eğrinin 22 birim üstü. */
var KESIM = "M543 626Q860 568 997 383L997 200H500V626Z";
var EGRI = "M543 648Q800 640 965 598Q997 590 997 560V405Q860 590 543 648Z";

function f(x) { return (Math.round(x * 1000) / 1000).toString(); }

/* Sembol, favicon şablonunun 24x24 kutusunda (tools/favikon.py, translate 4 3).
   Sütunlar dolgu değil kalın çizgidir: şablon sembol rengini stroke ile verir ve
   koyu temada çevirir; sütun biçimini kırpma yolu verir. Eğri vurgu rengidir. */
function sembol(sutunRengi) {
  var olcek = 24 / KUTU.w, ty = (32 - KUTU.h * olcek) / 2 - 3;
  var renk = sutunRengi ? ' stroke="' + sutunRengi + '"' : "";
  var clip = '<clipPath id="km-k"><path d="' + KESIM + '"/></clipPath>', cizgi = "";
  SUTUN.forEach(function (s, i) {
    clip += '<clipPath id="km-' + i + '"><path d="M' + s[0] + " " + s[2] + "L" + s[1] + " " + s[3] + "V700H" + s[0] + 'Z"/></clipPath>';
    cizgi += '<path d="M' + f((s[0] + s[1]) / 2) + " " + (s[3] - 10) + 'V700" stroke-width="' + (s[1] - s[0] + 6) +
      '" stroke-linecap="butt" clip-path="url(#km-' + i + ')"/>';
  });
  return '<g transform="translate(0 ' + f(ty) + ") scale(" + f(olcek) + ") translate(-" + KUTU.x + " -" + KUTU.y + ')">' +
    "<defs>" + clip + "</defs>" + '<g clip-path="url(#km-k)"' + renk + ">" + cizgi + "</g>" +
    '<path class="fv-vurgu" d="' + EGRI + '" fill="' + RENK.egri + '" stroke="none"/></g>';
}

/* logo.svg: favicon'un açık temadaki hali, iki kat ölçekte, vurgu çubuğu yok.
   HAREKET (28 Kasım 2026, site sahibinin isteği: hafif ve sanatsal):
   - açılışta eğri soldan sağa çekilir, sütunlar sırayla kesim çizgisinin
     altından yükselir; taşma yok, sütun hiçbir an son boyunu aşmaz;
   - sonra dokuz saniyede bir eğrinin üzerinden yumuşak bir ışık geçer.
   Her animasyon yalnız "from" tanımlar: animasyonsuz hal son haldir.
   "Hareketi azalt" tercihinde hiçbiri oynamaz. Favicon durağandır. */
function logo() {
  var olcek = 24 / KUTU.w, ty = (32 - KUTU.h * olcek) / 2 - 3;
  var sutun = SUTUN.map(function (s, i) {
    return '<g clip-path="url(#lg-' + i + ')"><path class="lg-s lg-s' + i + '" d="M' + f((s[0] + s[1]) / 2) + " " + (s[3] - 10) +
      'V700" stroke-width="' + (s[1] - s[0] + 6) + '"/></g>';
  }).join("");
  var clip = '<clipPath id="lg-k"><path d="' + KESIM + '"/></clipPath>' + SUTUN.map(function (s, i) {
    return '<clipPath id="lg-' + i + '"><path d="M' + s[0] + " " + s[2] + "L" + s[1] + " " + s[3] + "V700H" + s[0] + 'Z"/></clipPath>';
  }).join("");
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Koray Öner">\n' +
    "  <!-- Yükselen sütunlar: tools/marka.js üretir, elle düzenleme. -->\n" +
    "  <style>\n" +
    "    .lg-s { animation: lg-yuksel .9s cubic-bezier(.2,.7,.2,1) both }\n" +
    "    .lg-s0 { animation-delay: .25s } .lg-s1 { animation-delay: .4s } .lg-s2 { animation-delay: .55s }\n" +
    "    .lg-e { animation: lg-cek 1s cubic-bezier(.4,0,.2,1) both }\n" +
    "    .lg-isik { animation: lg-gec 9s ease-in-out 2.2s infinite }\n" +
    "    @keyframes lg-yuksel { from { transform: translateY(300px) } }\n" +
    "    @keyframes lg-cek { from { clip-path: inset(0 100% 0 0) } }\n" +
    "    @keyframes lg-gec { 0% { transform: translateX(0) } 22%, 100% { transform: translateX(760px) } }\n" +
    "    @media (prefers-reduced-motion: reduce) { .lg-s, .lg-e, .lg-isik { animation: none } }\n" +
    "  </style>\n" +
    '  <g transform="scale(2)">\n' +
    '    <rect width="32" height="32" rx="7" fill="' + RENK.zemin + '"/>\n' +
    '    <g transform="translate(4 ' + f(3 + ty) + ") scale(" + f(olcek) + ") translate(-" + KUTU.x + " -" + KUTU.y + ')">\n' +
    "      <defs>" + clip +
    '<linearGradient id="lg-ig"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
    '<mask id="lg-m" maskUnits="userSpaceOnUse" x="300" y="200" width="1500" height="600"><rect class="lg-isik" x="360" y="300" width="150" height="400" fill="url(#lg-ig)"/></mask></defs>\n' +
    '      <g clip-path="url(#lg-k)" fill="none" stroke="' + RENK.sutun + '" stroke-linecap="butt">' + sutun + "</g>\n" +
    '      <path class="lg-e" d="' + EGRI + '" fill="' + RENK.egri + '"/>\n' +
    '      <path d="' + EGRI + '" fill="#ffffff" fill-opacity=".32" mask="url(#lg-m)"/>\n' +
    "    </g>\n  </g>\n</svg>\n";
}

function main() {
  var hedef = path.join(KOK, "logo.svg"), yeni = logo();
  if (process.argv.indexOf("--sembol") !== -1) { process.stdout.write(sembol(RENK.sutun)); return 0; }
  if (process.argv.indexOf("--check") !== -1) {
    var fav = fs.readFileSync(path.join(KOK, "favicon.svg"), "utf8");
    if (!fs.existsSync(hedef) || fs.readFileSync(hedef, "utf8") !== yeni || fav.indexOf(sembol(RENK.sutun)) === -1) {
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
