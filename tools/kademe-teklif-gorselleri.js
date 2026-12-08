#!/usr/bin/env node
/*
 * "Kademeli emeklilik tablosu hangi teklifte var?" yazısının gövde
 * görselleri ve iki büyük tablosu. Hepsi yazının modülünden
 * (makaleler/kademeli-emeklilik-tablosu-teklifler/metinler.js) üretilir;
 * sayfada elle yazılmış rakam yoktur.
 *
 *   KADEME-SUREC     üç teklif ve basın tablosu, yasama aşamaları üzerinde
 *   KADEME-BASIN     basın tablosu ile 2/2755, giriş yılı başına yaş ve gün farkı
 *   KADEME-YOGUNLUK  2/3988: yılda ödenen güne göre şartın dolduğu ay
 *   KADEME-TABLOLAR  kadın ve erkek: beş kural, aynı kariyer
 *
 * Her grafik çizmeden önce başlığındaki iddiayı veriden sınar; iddia
 * veriyle ayrışırsa çizmez, hata verir.
 *
 * Kullanım:
 *   node tools/kademe-teklif-gorselleri.js           # yaz
 *   node tools/kademe-teklif-gorselleri.js --check   # güncel mi (CI)
 */
"use strict";

var fs = require("fs");
var path = require("path");
var KOK = path.dirname(__dirname);
var YAZI = path.join(KOK, "makaleler", "kademeli-emeklilik-tablosu-teklifler");
var M = require(path.join(YAZI, "metinler.js"));
var E = require(path.join(KOK, "ne-zaman-emekli-olurum", "hesap.js"));

var T = M.METINLER;
var AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
var AY3 = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

function ayAd(d) { return AY[+d.slice(5, 7) - 1] + " " + d.slice(0, 4); }
function ayKisa(d) { return AY3[+d.slice(5, 7) - 1] + " " + d.slice(0, 4); }
function gunKisa(d) { return +d.slice(8, 10) + " " + AY3[+d.slice(5, 7) - 1] + " " + d.slice(0, 4); }
function gunUzun(d) { return +d.slice(8, 10) + " " + AY[+d.slice(5, 7) - 1] + " " + d.slice(0, 4); }
function n(x) { return x.toLocaleString("tr-TR"); }
function f1(x) { return x.toFixed(1); }
function isaretli(x) { return x > 0 ? "+" + n(x) : x < 0 ? "−" + n(-x) : "="; }
/* Yıl kesri: çizelgede tarihin yatay konumu. */
function yilKesri(d) { return +d.slice(0, 4) + (+d.slice(5, 7) - 1) / 12 + (+d.slice(8, 10) - 1) / 365; }
function gunFarki(a, b) { return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5); }

function kap(kimlik, W, H, baslik, tanim, govde) {
  return '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-labelledby="' + kimlik + "-t " + kimlik + '-d"><title id="' + kimlik + '-t">' + baslik + '</title><desc id="' + kimlik + '-d">' + tanim + "</desc>" + govde + "</svg>";
}
function sekil(kimlik, baslik, alt, svg, dipnot) {
  return '<figure class="ed-grafik kt-grafik" aria-labelledby="' + kimlik + '-b">\n<p class="ed-grafik-baslik" id="' + kimlik + '-b">' + baslik + '</p>\n<p class="ed-grafik-alt">' + alt +
    '</p>\n<div class="ed-grafik-kap">' + svg + "</div>\n<figcaption>" + dipnot + "</figcaption>\n</figure>";
}
function yazi(x, y, metin, sinif, hiza) {
  return '<text' + (sinif ? ' class="' + sinif + '"' : "") + ' x="' + f1(x) + '" y="' + f1(y) + '"' + (hiza ? ' text-anchor="' + hiza + '"' : "") + ">" + metin + "</text>";
}

/* ------------------------------------------------ 1. süreç diyagramı */

function surec() {
  var asamalar = [["Başkanlığa", "geliş"], ["Komisyona", "havale"], ["Komisyonda", "görüşme"], ["Genel", "Kurul"], ["Resmî", "Gazete"]];
  var bekle55 = gunFarki(T.t2755.komisyon, M.SORGU), bekle88 = gunFarki(T.t3988.komisyon, M.SORGU);
  /* İddia: hiçbir metin üçüncü aşamaya (komisyonda görüşme) ulaşmadı. */
  ["t2755", "t3988", "t4068"].forEach(function (k) {
    if (T[k].gorusme || T[k].genelKurul) throw new Error("süreç diyagramı: " + k + " komisyonda görüşülmüş görünüyor");
  });
  if (T.t2755.durum !== "KOMİSYONDA" || T.t3988.durum !== "KOMİSYONDA" || T.t4068.durum !== "GERİ ALINDI") throw new Error("süreç diyagramı: durumlar değişti");

  var W = 640, H = 262, X0 = 150, ADIM = 112;
  function x(i) { return X0 + i * ADIM; }
  var g = "";
  asamalar.forEach(function (a, i) {
    g += yazi(x(i), 18, a[0], "kucuk", "middle") + yazi(x(i), 33, a[1], "kucuk", "middle");
    g += '<path class="izgara" d="M' + x(i) + " 44 V" + (H - 10) + '"/>';
  });
  var satirlar = [
    { y: 82, ad: "2/2755", seri: 1, m: T.t2755, not: "komisyonda, " + n(bekle55) + " gündür" },
    { y: 136, ad: "2/3988", seri: 3, m: T.t3988, not: "komisyonda, " + n(bekle88) + " gündür" },
    { y: 190, ad: "2/4068", seri: 0, m: T.t4068 }
  ];
  satirlar.forEach(function (s) {
    var renk = s.seri ? "kt-s" + s.seri : "kt-geri";
    g += '<g class="' + renk + '"><title>' + s.ad + ": Başkanlığa geliş " + gunUzun(s.m.gelis) + ", komisyona havale " + gunUzun(s.m.komisyon) +
      (s.m.iade ? ", " + gunUzun(s.m.iade) + " geri alındı" : ", " + gunUzun(M.SORGU) + " itibarıyla komisyonda") + "</title>";
    g += yazi(0, s.y + 5, s.ad, "deger");
    g += '<path class="kt-yol" d="M' + x(0) + " " + s.y + " H" + x(1) + '"/>';
    if (s.m.iade) {
      g += '<path class="kt-yol" d="M' + x(1) + " " + s.y + " H" + (x(1) + 36) + '"/>';
      g += '<rect class="kt-cikis" x="' + (x(1) + 36) + '" y="' + (s.y - 6) + '" width="12" height="12" rx="2"/>';
      g += yazi(x(1) + 56, s.y + 4.5, "geri alındı: " + gunUzun(s.m.iade), "durum-yazi kt-halo");
    } else {
      g += '<path class="kt-bekle" d="M' + x(1) + " " + s.y + " H" + (x(2) - 8) + '"/>';
      g += '<circle class="kt-bos" cx="' + x(2) + '" cy="' + s.y + '" r="7"/>';
      g += yazi(x(2) + 16, s.y + 4.5, s.not, "durum-yazi kt-halo");
    }
    [s.m.gelis, s.m.komisyon].forEach(function (d, i) {
      g += '<circle class="kt-nokta" cx="' + x(i) + '" cy="' + s.y + '" r="6"/>';
      g += yazi(x(i), s.y + 22, gunKisa(d), "kucuk kt-halo", "middle");
    });
    g += "</g>";
  });
  var yb = 238;
  g += "<g><title>Basında " + gunUzun(T.basin.tarih) + " tarihli haberde yayımlanan tablo: " + T.basin.kaynak + " önerisi (" + gunUzun(T.basin.kaynakTarihi) + "); TBMM'de esas numarası yok</title>";
  g += yazi(0, yb + 5, "Basın tablosu", "deger kt-basin-ad");
  g += '<rect class="durum-yok" x="' + (x(0) - 10) + '" y="' + (yb - 13) + '" width="' + (x(4) - x(0) + 20) + '" height="26" rx="13"/>';
  g += yazi((x(0) + x(4)) / 2, yb + 4.5, "TBMM kaydı yok · dernek önerisi, " + ayAd(T.basin.kaynakTarihi), "durum-yazi", "middle");
  g += "</g>";

  var svg = kap("kt-surec", W, H, "Üç teklif ve basın tablosu, yasama aşamaları üzerinde",
    "2/2755: " + gunUzun(T.t2755.gelis) + " geldi, " + gunUzun(T.t2755.komisyon) + " komisyona havale edildi, " + n(bekle55) + " gündür komisyonda. " +
    "2/3988: " + gunUzun(T.t3988.gelis) + " geldi, " + gunUzun(T.t3988.komisyon) + " havale edildi, komisyonda. " +
    "2/4068: " + gunUzun(T.t4068.gelis) + " geldi, " + gunUzun(T.t4068.komisyon) + " havale edildi, " + gunUzun(T.t4068.iade) + " geri alındı. " +
    "Basındaki tablonun TBMM kaydı yok; kaynağı " + T.basin.kaynak + " önerisi. Hiçbiri komisyonda görüşülmedi.", g);
  return sekil("kt-surec", "Üç teklifin hiçbiri komisyon görüşmesine ulaşmadı",
    "TBMM kaydındaki adımlar, " + gunUzun(M.SORGU) + ". Dolu nokta: gerçekleşen adım ve tarihi.", svg,
    "Kaynak: TBMM kanun teklifi kayıtları 2/2755, 2/3988 ve 2/4068; Gelen Kâğıtlar. Basın tablosu: " + T.basin.kaynak + " sunumu, s.5 (" + gunUzun(T.basin.kaynakTarihi) + "); " + gunUzun(T.basin.tarih) + " tarihli haberde taslak diye verildi.");
}

/* ------------------------------------------------ 2. basın ile 2/2755 */

function basin() {
  var a55 = T.t2755.satirlar, ab = T.basin.satirlar;
  var fark = M.YILLAR.map(function (y, i) {
    return { yil: y, yas55: a55[i][1], yasB: ab[i][1], gun55: a55[i][3], gunB: ab[i][3], dy: ab[i][1] - a55[i][1], dg: ab[i][3] - a55[i][3],
      erkekAyni: (ab[i][2] - a55[i][2]) === (ab[i][1] - a55[i][1]) };
  });
  /* İddia: 2002-2008 her satırda iki yaş ve 75 gün; erkekte farklar aynı. */
  var son7 = fark.filter(function (r) { return r.yil >= 2002; });
  if (!son7.every(function (r) { return r.dy === 2 && r.dg === 75; })) throw new Error("basın grafiği: 2002-2008 farkı iki yaş ve 75 gün değil");
  if (!fark.every(function (r) { return r.erkekAyni; })) throw new Error("basın grafiği: erkekte yaş farkı kadınla aynı değil");

  var W = 640, H = 292, SOL = 86, SAG = 628, UST = 44, ALT = 222, Y0 = 41, Y1 = 53;
  var gen = (SAG - SOL) / fark.length;
  function x(i) { return SOL + (i + 0.5) * gen; }
  function y(a) { return ALT - (a - Y0) / (Y1 - Y0) * (ALT - UST); }
  var g = "";
  [42, 44, 46, 48, 50, 52].forEach(function (a) {
    g += '<path class="izgara" d="M' + SOL + " " + f1(y(a)) + " H" + SAG + '"/>' + yazi(SOL - 10, y(a) + 4, String(a), "kucuk", "end");
  });
  g += yazi(SOL - 10, UST - 18, "yaş", "kucuk", "end");
  /* Gösterge */
  g += '<circle class="kt-s1-dolu" cx="' + (SOL + 8) + '" cy="14" r="5"/>' + yazi(SOL + 20, 18, "2/2755 teklif metni", "kucuk");
  g += '<circle class="kt-s2-halka" cx="' + (SOL + 180) + '" cy="14" r="7"/>' + yazi(SOL + 194, 18, "Basındaki tablo", "kucuk");
  fark.forEach(function (r, i) {
    var xa = x(i), ya = y(r.yas55), yb = y(r.yasB);
    g += "<g><title>" + r.yil + " girişi: 2/2755 " + r.yas55 + " yaş, " + n(r.gun55) + " gün; basın tablosu " + r.yasB + " yaş, " + n(r.gunB) + " gün</title>";
    if (r.dy) g += '<path class="kt-bag" d="M' + f1(xa) + " " + f1(ya) + " V" + f1(yb) + '"/>';
    g += '<circle class="kt-s1-dolu" cx="' + f1(xa) + '" cy="' + f1(ya) + '" r="5"/>';
    g += '<circle class="kt-s2-halka" cx="' + f1(xa) + '" cy="' + f1(yb) + '" r="7.5"/>';
    g += yazi(xa, yb - 14, r.dy ? isaretli(r.dy) + " yaş" : "aynı yaş", "deger kt-fark", "middle");
    g += yazi(xa, ALT + 22, String(r.yil), "kucuk", "middle");
    g += yazi(xa, ALT + 52, isaretli(r.dg), "kucuk deger", "middle");
    g += "</g>";
  });
  g += '<path class="izgara" d="M' + SOL + " " + (ALT + 33) + " H" + SAG + '"/>';
  g += yazi(SOL - 10, ALT + 22, "giriş", "kucuk", "end");
  g += yazi(SOL - 10, ALT + 52, "gün farkı", "kucuk", "end");

  var svg = kap("kt-basin", W, H, "Basındaki tablo ile 2/2755 teklif metni, kadın emeklilik yaşı ve prim günü",
    fark.map(function (r) { return r.yil + ": teklif " + r.yas55 + " yaş " + n(r.gun55) + " gün, tablo " + r.yasB + " yaş " + n(r.gunB) + " gün"; }).join("; ") + ".", g);
  return sekil("kt-basin", "Basındaki tablo, 2002'den sonra her satırda 2/2755'ten iki yaş ve 75 gün fazla istiyor",
    "Kadın emeklilik yaşı, ilk giriş yılına göre. Alttaki satır, tablonun istediği prim gününün teklif metninden farkı. Erkekte iki seri de iki yaş yukarıda; farklar aynı.", svg,
    "Kaynak: TBMM teklif metni 2/2755 (madde, a–j bentleri); basındaki tablo " + T.basin.kaynak + " sunumu, s.5 (" + gunUzun(T.basin.kaynakTarihi) + "). 2000 satırında teklifin (b) bendi esas alındı.");
}

/* ------------------------------------------------ 3. 2/3988, yoğunluk */

function yogunluk() {
  var YIL = 2003, yg = M.yogunluk("kadin", YIL), giris = M.girisTarihi(YIL);
  var bugunkuTek = yg.every(function (r) { return r.yurur === yg[0].yurur; });
  if (!bugunkuTek) throw new Error("yoğunluk grafiği: bugünkü kural yoğunlukla değişiyor");
  if (+yg[0].t3988.slice(0, 4) !== 2023 || +yg[1].t3988.slice(0, 4) !== 2028 || +yg[0].yurur.slice(0, 4) !== 2041) throw new Error("yoğunluk grafiği: başlıktaki yıllar veriyle ayrıştı");
  var g4500 = E.yardimci.gunTarihi(0, 4500, 270, giris).tarih, y25 = E.yardimci.ekle(giris, 25, 0, 0);
  var bag = yg.map(function (r) { return r.yillik === 360 ? "7.000 gün" : "25 yıl ve 4.500 gün"; });

  var W = 640, H = 236, SOL = 136, SAG = 600, X0 = 2002, X1 = 2044, UST = 58;
  function x(t) { return SOL + (t - X0) / (X1 - X0) * (SAG - SOL); }
  var g = "";
  [2005, 2010, 2015, 2020, 2025, 2030, 2035, 2040].forEach(function (t) {
    g += '<path class="izgara" d="M' + f1(x(t)) + " " + (UST - 14) + " V" + (H - 30) + '"/>' + yazi(x(t), H - 12, String(t), "kucuk", "middle");
  });
  var xb = x(yilKesri(M.SORGU)), xy = x(yilKesri(yg[0].yurur));
  g += '<path class="esik" d="M' + f1(xb) + " 30 V" + (H - 30) + '"/>' + yazi(xb - 5, 44, "bugün, " + gunKisa(M.SORGU), "esik-yazi kt-halo", "end");
  g += '<path class="kt-bugunku" d="M' + f1(xy) + " 30 V" + (H - 30) + '"/>' + yazi(xy - 6, 22, "Bugünkü kural: " + ayAd(yg[0].yurur) + " (" + yg[0].yururYasi + ")", "deger kt-halo", "end");
  yg.forEach(function (r, i) {
    var yy = UST + 14 + i * 50, xs = x(yilKesri(giris)), xe = x(yilKesri(r.t3988));
    g += "<g><title>Yılda " + r.yillik + " gün: 2/3988'e göre " + ayAd(r.t3988) + ", " + r.t3988Yasi + " yaş (" + bag[i] + "); bugünkü kurala göre " + ayAd(r.yurur) + ", " + r.yururYasi + " yaş</title>";
    g += yazi(0, yy - 1, "Yılda " + r.yillik + " gün", "deger");
    g += yazi(0, yy + 15, bag[i] + " bağlıyor", "kucuk");
    g += '<path class="calisma" d="M' + f1(xe) + " " + yy + " H" + f1(xy) + '"/>';
    g += '<rect class="kt-cubuk" x="' + f1(xs) + '" y="' + (yy - 9) + '" width="' + f1(xe - xs) + '" height="18" rx="3"/>';
    g += yazi(xe + 8, yy + 4.5, ayKisa(r.t3988) + " · " + r.t3988Yasi + " yaş", "deger kt-halo");
    g += "</g>";
  });

  var svg = kap("kt-yogunluk", W, H, "2/3988'e göre şartın dolduğu ay, yılda ödenen güne göre",
    yg.map(function (r, i) { return "Yılda " + r.yillik + " gün: " + ayAd(r.t3988) + ", " + r.t3988Yasi + " yaş, " + bag[i] + " bağlıyor"; }).join("; ") +
    ". Bugünkü kurala göre her durumda " + ayAd(yg[0].yurur) + ", " + yg[0].yururYasi + " yaş.", g);
  return sekil("kt-yogunluk", "Yaş kalkınca tarihi çalışma yoğunluğu belirliyor: 2023 ile 2028 arası; bugünkü kuralda " + yg[0].yurur.slice(0, 4),
    "Temmuz " + YIL + "'te 20 yaşında ilk girişi olan kadın, 4/a. Yeşil çubuk ilk girişten 2/3988'e göre şartın dolduğu aya; kesikli çizgi bugünkü kurala kadar kalan bekleme.", svg,
    "Hesap: emeklilik tarihi motoru (ne-zaman-emekli-olurum/hesap.js) ve bu yazının modülü. Yılda 270 günde 4.500 günün dolduğu ay: " + ayAd(g4500) + "; 25 yılın dolduğu ay: " + ayAd(y25) + ".");
}

/* ------------------------------------------------ 4. kadın ve erkek tabloları */

var SUTUN = [["yurur", "Bugünkü kural", "kt-bugun"], ["t2755", "2/2755", ""], ["t3988", "2/3988", ""], ["basin", "Basındaki tablo", ""], ["t4068", "2/4068 (geri alındı)", "kt-geri"]];

function hucre(s, k, sinif) {
  var dolmus = k !== "yurur" && s[k] <= M.SORGU;
  var c = [sinif, dolmus ? "kt-dolmus" : ""].filter(Boolean).join(" ");
  return "<td" + (c ? ' class="' + c + '"' : "") + '><span class="kt-yas">' + s[k + "Yasi"] + '</span> <span class="kt-ay">' + ayKisa(s[k]) + "</span>" +
    (dolmus ? '<span class="kt-tik" aria-hidden="true">✓</span><span class="visually-hidden">, şart dolmuş</span>' : "") + "</td>";
}
function tablo(c, baslik) {
  return '<div class="table-scroll">\n<table class="data-table kt-tablo" id="tablo-' + c + '">\n<caption>' + baslik + "</caption>\n<thead><tr><th scope=\"col\">İlk giriş</th>" +
    SUTUN.map(function (s) { return '<th scope="col"' + (s[2] ? ' class="' + s[2] + '"' : "") + ">" + s[1] + "</th>"; }).join("") + "</tr></thead>\n<tbody>\n" +
    M.tablo(c).map(function (s) {
      return '<tr><th scope="row">' + ayAd(s.giris) + "</th>" + SUTUN.map(function (k) { return hucre(s, k[0], k[2]); }).join("") + "</tr>";
    }).join("\n") + "\n</tbody>\n</table>\n</div>";
}
function tablolar() {
  return '<p class="kt-anahtar"><span class="kt-yas">58</span> <span class="kt-ay">Tem 2041</span> = emeklilik yaşı ve şartların dolduğu ay. ' +
    '<span class="kt-anahtar-tik"><span class="kt-tik" aria-hidden="true">✓</span> Şart ' + gunUzun(M.SORGU) + " itibarıyla dolmuş: metin yasalaşsa bu kişi yürürlük günü başvurabilirdi.</span></p>\n" +
    tablo("kadin", "Kadın: giriş yılına göre emeklilik yaşı ve şartların dolduğu ay") + "\n" +
    tablo("erkek", "Erkek: giriş yılına göre emeklilik yaşı ve şartların dolduğu ay");
}

/* ------------------------------------------------ yazma */

var BLOKLAR = [
  { isaret: "KADEME-SUREC", govde: surec },
  { isaret: "KADEME-BASIN", govde: basin },
  { isaret: "KADEME-YOGUNLUK", govde: yogunluk },
  { isaret: "KADEME-TABLOLAR", govde: tablolar }
];

function uret(sx) {
  BLOKLAR.forEach(function (b) {
    var bas = "<!-- " + b.isaret + ":BASLANGIC -->", bit = "<!-- " + b.isaret + ":BITIS -->";
    var i = sx.indexOf(bas), j = sx.indexOf(bit);
    if (i < 0 || j < 0 || sx.indexOf(bas, i + 1) >= 0) throw new Error("İşaretçi yok ya da birden fazla: " + b.isaret);
    sx = sx.slice(0, i + bas.length) + "\n" + b.govde() + "\n" + sx.slice(j);
  });
  return sx;
}

function main() {
  var dosya = path.join(YAZI, "index.html"), sx = fs.readFileSync(dosya, "utf8"), yeni = uret(sx);
  if (process.argv.indexOf("--check") >= 0) {
    if (yeni !== sx) { console.log("Kademe teklif görselleri güncel değil: node tools/kademe-teklif-gorselleri.js"); return 1; }
    console.log("Kademe teklif görselleri güncel.");
    return 0;
  }
  if (yeni !== sx) { fs.writeFileSync(dosya, yeni, "utf8"); console.log("Kademe teklif görselleri yazıldı."); } else console.log("Değişiklik yok.");
  return 0;
}

if (require.main === module) process.exit(main());
module.exports = { surec: surec, basin: basin, yogunluk: yogunluk, tablolar: tablolar, ayKisa: ayKisa };
