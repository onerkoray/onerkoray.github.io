#!/usr/bin/env node
/*
 * Siyasi içerik kapısı (29 Kasım 2026, site sahibinin kuralı).
 *
 * Site bağımsız ve akademik: finansal veri, hesap ve bilimsel çıkarım. Parti,
 * siyasetçi, seçim ya da siyasi nitelendirme geçmez. Yasal dayanak ve kurum
 * adı serbesttir (TBMM, Resmî Gazete, "Cumhurbaşkanı Kararı" bir düzenleme
 * türüdür); 5510 m.4/1-c'nin statü listesindeki "milletvekilleri" gibi kanun
 * metni de serbesttir. Yasak olan kişi adı, parti adı, seçim olayı ve siyasi
 * yorumdur.
 *
 * Yayımlanan her dosya taranır (html, js, json, txt, xml); test dosyaları,
 * araçlar ve belgeler hariç.
 */
"use strict";
var fs = require("fs");
var path = require("path");
var KOK = path.join(__dirname, "..");
var ATLA = { ".git": 1, node_modules: 1, tools: 1, docs: 1, scripts: 1, ".github": 1, _cekirdek: 1 };

var KALIP = [
  [/\b(AK ?Parti|AKP|CHP|MHP|HDP|DEM Parti|İYİ Parti|Saadet Partisi|Zafer Partisi|Yeniden Refah|TİP|Demokrat Parti|Gelecek Partisi|DEVA)\b/, "parti adı"],
  [/[Ss]iyasi|[Ss]iyaset|[Pp]opülist/, "siyasi nitelendirme"],
  [/[İi]ktidar|[Mm]uhalefet|[Ii]ttifak/, "iktidar/muhalefet dili"],
  [/(genel|yerel|ara|erken|cumhurbaşkanı|cumhurbaşkanlığı|Cumhurbaşkanı|Cumhurbaşkanlığı) seçim/i, "seçim olayı"],
  [/seçim(in|i)? (ikinci )?oylama|seçim (öncesi|sonrası|dönemi|ekonomisi|vaadi|takvimi)|referandum|sandık başı/i, "seçim olayı"],
  [/ysk\.gov\.tr|Yüksek Seçim Kurulu/, "seçim kurulu kaynağı"],
  [/ile \d+ [Mm]illetvekili|[A-ZÇĞİÖŞÜ][a-zçğıöşü]+ [A-ZÇĞİÖŞÜ][a-zçğıöşü]+ (Milletvekili|milletvekili)\b/, "milletvekili adı"],
  [/\b(Erdoğan|Kılıçdaroğlu|Bahçeli|İmamoğlu|Yavaş|Babacan|Davutoğlu|Akşener|Dervişoğlu|Bakırhan|Erbakan)\b/, "siyasetçi adı"],
  [/(Bakanı|Başkanı|Başkan Yardımcısı) (Sayın )?[A-ZÇĞİÖŞÜ][a-zçğıöşü]+ [A-ZÇĞİÖŞÜ][a-zçğıöşü]+/, "makam sahibi adı"]
];
/* Kalıba benzeyen ama siyasi olmayan kullanımlar: dosya yolu ve satır parçası. */
var IZIN = [
  [/^sigortalilik-statuleri\//, /milletvekilleri/],
  [/teklifler-[\w-]+\.json$/, /./]            // TBMM teklif listesi: yalnız esas no, tarih, imza sayısı ve özet
];

function dosyalar(d, out) {
  fs.readdirSync(path.join(KOK, d || "."), { withFileTypes: true }).forEach(function (e) {
    var p = d ? d + "/" + e.name : e.name;
    if (e.isDirectory()) { if (!ATLA[e.name]) dosyalar(p, out); }
    else if (/\.(html|js|mjs|json|txt|xml)$/.test(e.name) && !/(^|[-/])(test|sayi-testi)\.js$|-test\.js$/.test(p)) out.push(p);
  });
  return out;
}

var bulgu = [];
dosyalar("", []).forEach(function (p) {
  var satirlar = fs.readFileSync(path.join(KOK, p), "utf8").split("\n");
  satirlar.forEach(function (s, i) {
    KALIP.forEach(function (k) {
      var m = s.match(k[0]);
      if (!m) return;
      if (IZIN.some(function (z) { return z[0].test(p) && z[1].test(s); })) return;
      bulgu.push(p + ":" + (i + 1) + " " + k[1] + ": «" + m[0] + "»");
    });
  });
});

/* Teklif listeleri kişi adı taşımamalı: yalnız imza SAYISI. */
dosyalar("", []).filter(function (p) { return /teklifler-[\w-]+\.json$/.test(p); }).forEach(function (p) {
  var veri = JSON.parse(fs.readFileSync(path.join(KOK, p), "utf8"));
  (Array.isArray(veri) ? veri : []).forEach(function (t, i) {
    if (typeof t.imza !== "number") bulgu.push(p + " kayıt " + i + ": imza sayı değil (kişi adı taşıyabilir)");
    Object.keys(t).forEach(function (k) {
      if (/sahip|milletvekili|parti|imzaci/i.test(k)) bulgu.push(p + " kayıt " + i + ": yasak alan " + k);
    });
  });
});

if (bulgu.length) {
  console.log("Siyasi içerik bulundu (" + bulgu.length + "):");
  bulgu.slice(0, 40).forEach(function (b) { console.log("  " + b); });
  process.exit(1);
}
console.log("Siyasi içerik yok.");
