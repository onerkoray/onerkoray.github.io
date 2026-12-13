#!/usr/bin/env node
/*
 * "Eski kiracıyla yeni kiracı arasındaki kira farkı" yazısının gövde
 * görselleri ve tablosu:
 *   MAKAS-EV      tek ev: Ocak 2022'de 10.000 TL, yasal kira ve yeni kiracı kirası
 *   MAKAS-KOHORT  bugünkü yasal kira ÷ yeni kiracı kirası, başlangıç ayına göre
 *   MAKAS-TAKVIM  Ocak 2022 kiracısının takvimi: artışlar, beşinci yıl, on yıllık uzama
 *   MAKAS-TABLO   Ocak başlangıçları, konut ve iş yeri
 * Rakamlar makaleler/eski-kiraci-yeni-kiraci-kira-farki/makas.js'ten; o da
 * TCMB Yeni Kiracı Kira Endeksi'nden (ykke.js) ve sitenin kira motorundan.
 *
 * Kullanım:
 *   node tools/kira-makas-yazisi.js           # yazıya yerleştir
 *   node tools/kira-makas-yazisi.js --check   # güncel mi (CI)
 */
"use strict";

var fs = require("fs");
var path = require("path");
var KOK = path.dirname(__dirname);
var M = require(path.join(KOK, "makaleler", "eski-kiraci-yeni-kiraci-kira-farki", "makas.js"));
var KM = require(path.join(KOK, "finans", "kira-motoru.js"));
var YAZI = path.join(KOK, "makaleler", "eski-kiraci-yeni-kiraci-kira-farki", "index.html");

var nf0 = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
var nf1 = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
var nf2 = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function yuz(o) { return "%" + nf0.format(Math.round(o * 100)); }
var AY = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
var AY_UZUN = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
function ayKisa(a) { return AY[+a.slice(5, 7) - 1] + " " + a.slice(0, 4); }
function tarih(s) { var p = s.split("-"); return +p[2] + " " + AY_UZUN[+p[1] - 1] + " " + p[0]; }
function ayFark(a, b) { return (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)); }

function figur(id, baslik, alt, svg, aciklama) {
  return [
    '<figure class="ed-grafik" aria-labelledby="' + id + '-b">',
    '<p class="ed-grafik-baslik" id="' + id + '-b">' + esc(baslik) + "</p>",
    '<p class="ed-grafik-alt">' + esc(alt) + "</p>",
    '<div class="ed-grafik-kap">' + svg + "</div>",
    "<figcaption>" + aciklama + "</figcaption>",
    "</figure>"
  ].join("\n");
}

/* Ağustos 2023 ve sonrası: ilk yenilemesi %25 sınırından sonraya düşenler. */
var SINIR_SONRASI = "2023-08";
function sinirSonrasi() {
  var ks = M.kohortlar("konut").filter(function (k) { return k.baslangic >= SINIR_SONRASI; });
  var alt = ks.reduce(function (b, k) { return k.oran < b.oran ? k : b; });
  var ust = ks.reduce(function (b, k) { return k.oran > b.oran ? k : b; });
  return { liste: ks, alt: alt, ust: ust };
}

/* ------------------------------------------------ 1. tek ev */
function evSvg() {
  var o = M.ornekSeri(), s = o.seri, tk = M.takvim();
  var W = 640, SOL = 58, SAG = 532, UST = 34, ALT = 250, H = 290, Y1 = 120000;
  function x(i) { return SOL + (SAG - SOL) * i / (s.length - 1); }
  function y(v) { return ALT - (ALT - UST) * v / Y1; }
  s.forEach(function (r) { if (r.piyasa > Y1 || r.yasal > Y1) throw new Error("Ev serisi ölçek dışı: " + r.ay); });
  var son = s[s.length - 1];
  var p = ['<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-labelledby="me-t me-d">',
    '<title id="me-t">Ocak 2022\'de 10.000 TL ile kiralanan ev: yasal kira ve yeni kiracı kirası</title>',
    '<desc id="me-d">' + esc("Yasal azami artışla kira " + tk.yenilemeler.map(function (r) { return KM.ayAdi(r.tarih) + " " + nf2.format(r.kira) + " TL"; }).join(", ") +
      ". Aynı evin yeni kiracı kirası " + KM.ayAdi(son.ay) + " " + nf2.format(son.piyasa) + " TL.") + "</desc>"];
  p.push('<path class="cizgi-1" d="M' + SOL + ' 9.5 h16"/><text x="' + (SOL + 22) + '" y="14">yasal azamiyle artan kira</text>');
  p.push('<path class="cizgi-2" d="M' + (SOL + 196) + ' 9.5 h16"/><text x="' + (SOL + 218) + '" y="14">aynı evin yeni kiracı kirası</text>');
  for (var v = 0; v <= Y1; v += 20000) {
    p.push('<path class="' + (v ? "izgara" : "sifir") + '" d="M' + SOL + " " + y(v).toFixed(1) + " H" + SAG + '"/>');
    p.push('<text x="' + (SOL - 6) + '" y="' + (y(v) + 4).toFixed(1) + '" text-anchor="end">' + (v ? nf0.format(v / 1000) + " bin" : "0") + "</text>");
  }
  s.forEach(function (r, i) { if (r.ay.slice(5) === "01") p.push('<text x="' + x(i).toFixed(1) + '" y="' + (ALT + 18) + '" text-anchor="middle">' + r.ay.slice(0, 4) + "</text>"); });
  p.push('<text class="kucuk" x="' + SAG + '" y="' + (ALT + 36) + '" text-anchor="end">TL, aylık kira</text>');
  // Yasal kira: basamak.
  var d = "M" + x(0).toFixed(1) + " " + y(s[0].yasal).toFixed(1);
  for (var i = 1; i < s.length; i++) {
    if (s[i].yasal !== s[i - 1].yasal) d += " H" + x(i).toFixed(1) + " V" + y(s[i].yasal).toFixed(1);
  }
  d += " H" + x(s.length - 1).toFixed(1);
  p.push('<path class="cizgi-2" d="' + s.map(function (r, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(r.piyasa).toFixed(1); }).join(" ") + '"/>');
  p.push('<path class="cizgi-1" d="' + d + '"/>');
  tk.yenilemeler.forEach(function (r) {
    var i = ayFark(M.ORNEK, r.tarih.slice(0, 7));
    p.push('<text class="kucuk" x="' + (x(i) + 4).toFixed(1) + '" y="' + (y(r.kira) + 16).toFixed(1) + '">+%' + nf2.format(r.oran).replace(",00", "") + (r.sinir25 ? " (sınır)" : "") + "</text>");
  });
  var is = s.length - 1;
  p.push('<circle class="nokta-2" cx="' + x(is).toFixed(1) + '" cy="' + y(son.piyasa).toFixed(1) + '" r="4.5"/>');
  p.push('<text class="deger" x="' + (x(is) + 9).toFixed(1) + '" y="' + (y(son.piyasa) + 4).toFixed(1) + '">' + nf0.format(Math.round(son.piyasa)) + " TL</text>");
  p.push('<circle class="nokta" cx="' + x(is).toFixed(1) + '" cy="' + y(son.yasal).toFixed(1) + '" r="4.5"/>');
  p.push('<text class="deger" x="' + (x(is) + 9).toFixed(1) + '" y="' + (y(son.yasal) + 4).toFixed(1) + '">' + nf0.format(Math.round(son.yasal)) + " TL</text>");
  p.push('<text class="kucuk" x="' + (x(is) + 9).toFixed(1) + '" y="' + (y(son.yasal) + 19).toFixed(1) + '">' + yuz(son.yasal / son.piyasa) + "'u</text>");
  p.push("</svg>");
  return p.join("");
}

/* ------------------------------------------------ 2. kohortlar */
function kohortSvg() {
  var ks = M.kohortlar("konut"), ss = sinirSonrasi();
  var ilk = ks[0], ornek = M.kohort(M.ORNEK, "konut");
  var W = 640, SOL = 46, SAG = 620, UST = 30, ALT = 246, H = 286, Y1 = 120;
  function x(i) { return SOL + (SAG - SOL) * i / (ks.length - 1); }
  function y(v) { return ALT - (ALT - UST) * v / Y1; }
  function ix(a) { for (var i = 0; i < ks.length; i++) if (ks[i].baslangic === a) return i; throw new Error("kohort yok: " + a); }
  ks.forEach(function (k) { if (k.oran * 100 > Y1) throw new Error("Kohort ölçek dışı: " + k.baslangic); });
  var besSon = ks.filter(function (k) { return k.besYilDoldu; }).pop();
  var p = ['<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-labelledby="mk-t mk-d">',
    '<title id="mk-t">Yasal azamiyle artan konut kirası, yeni kiracı kirasının yüzde kaçı</title>',
    '<desc id="mk-d">' + esc(KM.ayAdi(M.SON) + " itibarıyla, kiranın başladığı aya göre: " + KM.ayAdi(ilk.baslangic) + " " + yuz(ilk.oran) + ", " +
      KM.ayAdi(ornek.baslangic) + " " + yuz(ornek.oran) + "; " + KM.ayAdi(SINIR_SONRASI) + " ve sonrasında başlayanlar " + yuz(ss.alt.oran) + " ile " + yuz(ss.ust.oran) + " arasında.") + "</desc>"];
  [0, 30, 60, 90, 120].forEach(function (v) {
    p.push('<path class="' + (v ? "izgara" : "sifir") + '" d="M' + SOL + " " + y(v).toFixed(1) + " H" + SAG + '"/>');
    p.push('<text x="' + (SOL - 6) + '" y="' + (y(v) + 4).toFixed(1) + '" text-anchor="end">%' + v + "</text>");
  });
  ks.forEach(function (k, i) { if (k.baslangic.slice(5) === "01") p.push('<text x="' + x(i).toFixed(1) + '" y="' + (ALT + 18) + '" text-anchor="middle">' + k.baslangic.slice(0, 4) + "</text>"); });
  p.push('<text class="kucuk" x="' + SAG + '" y="' + (ALT + 36) + '" text-anchor="end">kiranın başladığı ay</text>');
  p.push('<path class="normal" d="M' + SOL + " " + y(100).toFixed(1) + " H" + SAG + '"/>');
  p.push('<text class="kucuk" x="' + (SOL + 4) + '" y="' + (y(100) - 6).toFixed(1) + '">yeni kiracı kirası = %100</text>');
  [[ix(besSon.baslangic) + 0.5, "beş yılı dolmuş"], [ix(SINIR_SONRASI) - 0.5, "ilk yenilemesi %25 sınırında"]].forEach(function (e) {
    var xe = x(e[0]);
    p.push('<path class="esik" d="M' + xe.toFixed(1) + " " + (y(100) + 12).toFixed(1) + " V" + ALT + '"/>');
    p.push('<text class="esik-yazi" x="' + (xe - 5).toFixed(1) + '" y="' + (y(100) + 24).toFixed(1) + '" text-anchor="end">← ' + e[1] + "</text>");
  });
  p.push('<path class="cizgi-1" d="' + ks.map(function (k, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(k.oran * 100).toFixed(1); }).join(" ") + '"/>');
  function isaret(k, dx, dy, yon) {
    var i = ix(k.baslangic), xi = x(i), yi = y(k.oran * 100);
    p.push('<circle class="nokta" cx="' + xi.toFixed(1) + '" cy="' + yi.toFixed(1) + '" r="4.5"/>');
    p.push('<text class="deger" x="' + (xi + dx).toFixed(1) + '" y="' + (yi + dy).toFixed(1) + '"' + (yon ? ' text-anchor="' + yon + '"' : "") + ">" + yuz(k.oran) + " · " + ayKisa(k.baslangic) + "</text>");
  }
  isaret(ilk, 6, 20);
  isaret(ornek, 6, 20);
  isaret(ss.ust, -8, -2, "end");
  isaret(ss.alt, 0, 22, "middle");
  p.push("</svg>");
  return p.join("");
}

/* ------------------------------------------------ 3. takvim */
function takvimSvg() {
  var tk = M.takvim();
  var BAS = "2022-01", SON = "2034-07";
  var W = 640, SOL = 112, SAG = 628, H = 214, R1 = 56, R2 = 138;
  function x(t) { return SOL + (SAG - SOL) * ayFark(BAS, t.slice(0, 7)) / ayFark(BAS, SON); }
  var onYil = KM.tarihAyEkle(tk.besYil, 60);
  var p = ['<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-labelledby="mt-t mt-d">',
    '<title id="mt-t">Ocak 2022\'de bir yıllık sözleşmeyle başlayan konut kiracısının takvimi</title>',
    '<desc id="mt-d">' + esc("Yenilemeler: " + tk.yenilemeler.map(function (r) { return tarih(r.tarih) + " %" + nf2.format(r.oran); }).join(", ") +
      ". Beşinci yıl " + tarih(tk.besYil) + "; dava ya da yazılı bildirim için son gün " + tarih(tk.davaSon) + ". On yıllık uzama " + tarih(tk.uzamaSonu) +
      " tarihinde biter; kiraya veren en geç " + tarih(tk.bildirimSon) + "'de bildirirse " + tarih(tk.enErkenFesih) + " tarihinde sebep göstermeden sona erdirebilir.") + "</desc>"];
  for (var yl = 2022; yl <= 2034; yl += 2) {
    var gx = x(yl + "-01").toFixed(1);
    p.push('<path class="izgara" d="M' + gx + " 24 V" + (H - 34) + '"/>');
    p.push('<text x="' + gx + '" y="' + (H - 18) + '" text-anchor="middle">' + yl + "</text>");
  }
  // Satır 1: kira
  p.push('<text class="deger" x="0" y="' + (R1 + 4) + '">Kira</text>');
  p.push('<text class="kucuk" x="0" y="' + (R1 + 19) + '">artış, %</text>');
  p.push('<path class="sifir" d="M' + x(BAS).toFixed(1) + " " + R1 + " H" + x(SON).toFixed(1) + '"/>');
  tk.yenilemeler.forEach(function (r, i) {
    var xr = x(r.tarih);
    p.push('<circle class="nokta" cx="' + xr.toFixed(1) + '" cy="' + R1 + '" r="4.5"/>');
    p.push('<text class="kucuk" x="' + xr.toFixed(1) + '" y="' + (R1 - 10) + '" text-anchor="middle">' + nf2.format(r.oran).replace(",00", "") + "</text>");
  });
  for (var t = KM.tarihAyEkle(tk.besYil, 12); t < tk.enErkenFesih; t = KM.tarihAyEkle(t, 12)) {
    if (t === onYil) continue;
    p.push('<circle class="calisma" cx="' + x(t).toFixed(1) + '" cy="' + R1 + '" r="4"/>');
  }
  [[tk.besYil, "5. yıl"], [onYil, "10. yıl"]].forEach(function (e) {
    var xe = x(e[0]);
    p.push('<rect class="seri-2" x="' + (xe - 5).toFixed(1) + '" y="' + (R1 - 5) + '" width="10" height="10" rx="1" transform="rotate(45 ' + xe.toFixed(1) + " " + R1 + ')"/>');
    p.push('<text class="deger" x="' + xe.toFixed(1) + '" y="' + (R1 - 12) + '" text-anchor="middle">' + e[1] + "</text>");
    p.push('<text class="kucuk" x="' + xe.toFixed(1) + '" y="' + (R1 + 22) + '" text-anchor="middle">hâkim belirleyebilir</text>');
  });
  // Satır 2: sözleşme
  p.push('<text class="deger" x="0" y="' + (R2 + 4) + '">Sözleşme</text>');
  p.push('<text class="kucuk" x="0" y="' + (R2 + 19) + '">bir yıllık</text>');
  var a = x(tk.baslangic), b = x(KM.tarihAyEkle(tk.baslangic, 12)), c = x(tk.uzamaSonu), d = x(tk.enErkenFesih);
  p.push('<rect class="seri-1" x="' + a.toFixed(1) + '" y="' + (R2 - 8) + '" width="' + (b - a - 1).toFixed(1) + '" height="16" rx="3"/>');
  p.push('<rect class="seri-3" x="' + (b + 1).toFixed(1) + '" y="' + (R2 - 8) + '" width="' + (c - b - 2).toFixed(1) + '" height="16" rx="3"/>');
  p.push('<rect class="calisma" x="' + (c + 1).toFixed(1) + '" y="' + (R2 - 7) + '" width="' + (d - c - 2).toFixed(1) + '" height="14" rx="3"/>');
  p.push('<text class="kucuk" x="' + ((b + c) / 2).toFixed(1) + '" y="' + (R2 - 14) + '" text-anchor="middle">on yıllık uzama: kiraya veren süre bitti diye sona erdiremez</text>');
  p.push('<text class="kucuk" x="' + a.toFixed(1) + '" y="' + (R2 + 24) + '">süre</text>');
  p.push('<path class="sifir" d="M' + d.toFixed(1) + " " + (R2 - 14) + " V" + (R2 + 14) + '"/>');
  p.push('<text class="deger" x="' + d.toFixed(1) + '" y="' + (R2 + 30) + '" text-anchor="end">' + tarih(tk.enErkenFesih) + ": en erken sebepsiz fesih</text>");
  p.push("</svg>");
  return p.join("");
}

/* ------------------------------------------------ 4. Ocak başlangıçları */
function tabloHtml() {
  var t = M.ocaklar();
  var satir = t.map(function (k) {
    return '<tr><th scope="row">Ocak ' + k.baslangic.slice(0, 4) + '</th><td class="num">' + k.yenileme + '</td><td class="num">' + nf2.format(k.yasalKat) +
      ' kat</td><td class="num">' + nf2.format(k.piyasaKat) + ' kat</td><td class="num"><strong>%' + nf1.format(k.oran * 100) + '</strong></td><td class="num">%' +
      nf1.format(k.isyeriOran * 100) + "</td><td>" + (k.besYilDoldu ? "doldu (" + tarih(k.besYil) + ")" : tarih(k.besYil)) + "</td></tr>";
  }).join("\n");
  return [
    '<div class="table-scroll">',
    '<table class="data-table">',
    "<caption>Ocak'ta piyasa kirasıyla başlayıp her yıl yasal azami artışla devam eden kira, " + KM.ayAdi(M.SON) + ". Kat: başlangıçtan bu yana artış. Yeni kiracı kirası TCMB Yeni Kiracı Kira Endeksi'nden, ülke ortalaması.</caption>",
    '<thead><tr><th scope="col">Başlangıç</th><th scope="col" class="num">Yenileme</th><th scope="col" class="num">Yasal kira</th><th scope="col" class="num">Yeni kiracı kirası</th>' +
      '<th scope="col" class="num">Konut: yeni kiracının yüzde kaçı</th><th scope="col" class="num">İş yeri olsaydı</th><th scope="col">Beşinci yıl</th></tr></thead>',
    "<tbody>", satir, "</tbody>",
    "</table>",
    "</div>"
  ].join("\n");
}

function bloklar() {
  var o = M.ornekSeri().seri, son = o[o.length - 1], ss = sinirSonrasi();
  return {
    "MAKAS-EV": figur("me", "Aynı ev, iki kira",
      "Ocak 2022'de 10.000 TL ile kiralanan ev, aylık kira, " + KM.ayAdi(M.ORNEK) + " – " + KM.ayAdi(M.SON) + ".", evSvg(),
      "Kiracı her yıl yasal azami artışı ödedi: iki yıl konuttaki %25 sınırı, sonra on iki aylık TÜFE ortalaması. Aynı evin yeni kiracıya verilecek kirası, TCMB Yeni Kiracı Kira Endeksi'yle " +
      nf0.format(M.ORNEK_KIRA) + " TL'den " + nf2.format(son.piyasa) + " TL'ye çıktı. Endeks ülke ortalamasıdır; tek bir evin kirası değildir."),
    "MAKAS-KOHORT": figur("mk", "Kiracı ne zaman taşındıysa makas o kadar açık",
      "Yasal azamiyle artan konut kirası ÷ aynı evin yeni kiracı kirası, " + KM.ayAdi(M.SON) + "; kiranın başladığı aya göre.", kohortSvg(),
      "Her nokta, o ay piyasa kirasıyla başlayıp her yıl yasal azami artışla devam eden bir kira. Testere dişleri yenileme ayından geliyor: Ekim'de başlayanların kirası " +
      KM.ayAdi(M.SON) + "'da yeni arttı, Kasım'da başlayanlarınki on bir aydır artmadı. " + KM.ayAdi(SINIR_SONRASI) + " ve sonrasında başlayanların ilk yenilemesi %25 sınırından sonraya düştü; onlar " +
      yuz(ss.alt.oran) + " ile " + yuz(ss.ust.oran) + " arasında."),
    "MAKAS-TAKVIM": figur("mt", "Ocak 2022 kiracısının takvimi",
      "Bir yıllık sözleşme, kiracı çıkmıyor, kiraya veren dava açmıyor.", takvimSvg(),
      "Yuvarlaklar yenileme tarihleri; içi boş olanlar henüz gelmemiş yenilemeler. Beşinci yılda ve sonraki her beş yılda taraflar anlaşamazsa yeni kirayı hâkim belirler (TBK m.344/3). " +
      "On yıllık uzama, bir yıllık sözleşme süresi bittikten sonra başlar (TBK m.347)."),
    "MAKAS-TABLO": tabloHtml()
  };
}

function yerlestir(html) {
  var b = bloklar();
  Object.keys(b).forEach(function (ad) {
    var bas = "<!-- " + ad + ":BASLANGIC -->", bit = "<!-- " + ad + ":BITIS -->";
    var i = html.indexOf(bas), j = html.indexOf(bit);
    if (i < 0 || j < 0) throw new Error("Blok bulunamadı: " + ad);
    html = html.slice(0, i + bas.length) + "\n" + b[ad] + "\n" + html.slice(j);
  });
  return html;
}

if (require.main === module) {
  var eski = fs.readFileSync(YAZI, "utf8"), yeni = yerlestir(eski);
  if (process.argv.indexOf("--check") >= 0) {
    if (yeni !== eski) { console.error("Kira farkı yazısının görselleri bayat — 'node tools/kira-makas-yazisi.js' çalıştırın."); process.exit(1); }
    console.log("Kira farkı yazısının görselleri hesapla aynı.");
  } else {
    if (yeni !== eski) fs.writeFileSync(YAZI, yeni);
    console.log(yeni !== eski ? "Kira farkı yazısı güncellendi." : "Kira farkı yazısı zaten güncel.");
  }
}
module.exports = { bloklar: bloklar, sinirSonrasi: sinirSonrasi, SINIR_SONRASI: SINIR_SONRASI };
