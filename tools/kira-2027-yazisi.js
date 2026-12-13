#!/usr/bin/env node
/*
 * "Ocak 2027 kira artış oranı" yazısının gövde görselleri ve tabloları:
 *   KIRA27-PENCERE  formülün yirmi dört ayı: yirmi üçü belli, Aralık değil
 *   KIRA27-SERI     kira artış oranı ile yıllık TÜFE, 2022'den, Ocak 2027 penceresi
 *   KIRA27-SENARYO  Aralık'ın aylık enflasyonuna göre oran ve örnek kiralar
 *   KIRA27-OCAK     Ocak yenilemeleri 2022–2026, konut ve iş yeri
 * Rakamlar makaleler/ocak-2027-kira-artis-orani/kira.js'ten; o da TCMB'nin
 * TÜFE serisinden ve sitenin kira motorundan. Renkler CSS'ten (--dv-*).
 *
 * Kullanım:
 *   node tools/kira-2027-yazisi.js           # yazıya yerleştir
 *   node tools/kira-2027-yazisi.js --check   # güncel mi (CI)
 */
"use strict";

var fs = require("fs");
var path = require("path");
var KOK = path.dirname(__dirname);
var K = require(path.join(KOK, "makaleler", "ocak-2027-kira-artis-orani", "kira.js"));
var T = require(path.join(KOK, "finans", "tufe-serisi.js"));
var KM = require(path.join(KOK, "finans", "kira-motoru.js"));
var YAZI = path.join(KOK, "makaleler", "ocak-2027-kira-artis-orani", "index.html");

var nf0 = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
var nf2 = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function v2(x) { return nf2.format(x); }
function yz(x) { return "%" + v2(x); }
function tl(x) { return nf2.format(x) + " TL"; }
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
var AY = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
function ayKisa(a) { return AY[+a.slice(5) - 1] + " " + a.slice(0, 4); }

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

/* ------------------------------------------------ 1. yirmi dört ay */
function pencereSvg() {
  var W = 640, SOL = 104, PITCH = 44, CW = 41, CH = 38, R1 = 30, R2 = 80, H = 190;
  var satirlar = [
    { yil: "2025", ad: "2025", alt: "payda", y: R1 },
    { yil: "2026", ad: "2026", alt: "pay", y: R2 }
  ];
  var acik = [];
  var p = [];
  for (var i = 0; i < 12; i++) {
    p.push('<text x="' + (SOL + i * PITCH + CW / 2).toFixed(1) + '" y="18" text-anchor="middle">' + AY[i] + "</text>");
  }
  satirlar.forEach(function (s) {
    p.push('<text class="deger" x="0" y="' + (s.y + 16) + '">' + s.ad + "</text>");
    p.push('<text class="kucuk" x="0" y="' + (s.y + 32) + '">' + s.alt + "</text>");
    for (var i = 0; i < 12; i++) {
      var ay = s.yil + "-" + (i < 9 ? "0" : "") + (i + 1), x = SOL + i * PITCH;
      var bilinir = ay <= K.SON_VERI;
      p.push('<rect class="' + (bilinir ? "kutu" : "kutu-vurgu") + '" x="' + x + '" y="' + s.y + '" width="' + CW + '" height="' + CH + '" rx="4"/>');
      if (bilinir) {
        var m = T.aylar[ay].aylik;
        p.push('<text class="kucuk" x="' + (x + CW / 2).toFixed(1) + '" y="' + (s.y + 24) + '" text-anchor="middle">' + v2(m) + "</text>");
        acik.push(KM.ayAdi(ay) + " " + v2(m));
      } else {
        p.push('<text class="deger" x="' + (x + CW / 2).toFixed(1) + '" y="' + (s.y + 25) + '" text-anchor="middle">?</text>');
        acik.push(KM.ayAdi(ay) + " bilinmiyor");
      }
    }
  });
  var xa = SOL + 11 * PITCH + CW / 2;
  p.push('<path class="sifir" d="M' + xa.toFixed(1) + " " + (R2 + CH + 4) + " V" + (R2 + CH + 14) + '"/>');
  p.push('<text class="deger" x="' + xa.toFixed(1) + '" y="' + (R2 + CH + 30) + '" text-anchor="end">Aralık 2026: aylık enflasyonda 1 puan, oranda ' + v2(K.duyarlilik()) + " puan</text>");
  p.push('<text class="kucuk" x="0" y="' + (H - 6) + '">Ocak 2027 oranı = 2026\'nın on iki endeksinin ortalaması ÷ 2025\'in on iki endeksinin ortalaması − 1</text>');
  return ['<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-labelledby="kp-t kp-d">',
    '<title id="kp-t">Ocak 2027 kira artış oranını belirleyen yirmi dört ay</title>',
    '<desc id="kp-d">' + esc("Aylık TÜFE değişimi, %: " + acik.join("; ")) + "</desc>"].concat(p, ["</svg>"]).join("");
}

/* ------------------------------------------------ 2. seri */
function seriSvg() {
  var s = K.seri(), pn = K.pencere();
  var W = 640, SOL = 46, SAG = 540, UST = 34, ALT = 250, H = 290, Y1 = 90;
  var n = s.length + 1;                      // +1: Aralık 2026 penceresi
  function x(i) { return SOL + (SAG - SOL) * i / (n - 1); }
  function y(v) { return ALT - (ALT - UST) * v / Y1; }
  function ix(ay) { for (var i = 0; i < s.length; i++) if (s[i].ay === ay) return i; throw new Error("ay yok: " + ay); }
  s.forEach(function (r) { if (r.kira > Y1 || r.yillik > Y1 || r.kira < 0 || r.yillik < 0) throw new Error("Seri ölçek dışı: " + r.ay); });
  var tk = K.tepe("kira", "2022-01", "2023-12"), ty = K.tepe("yillik", "2022-01", "2023-12");
  var son = s[s.length - 1];
  var p = ['<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-labelledby="ks-t ks-d">',
    '<title id="ks-t">Kira artış oranı ve yıllık enflasyon, Ocak 2022 – Kasım 2026</title>',
    '<desc id="ks-d">' + esc("Kira artış oranı (12 aylık ortalama TÜFE değişimi) en yüksek " + KM.ayAdi(tk.ay) + "'te " + yz(tk.kira) +
      "; yıllık TÜFE en yüksek " + KM.ayAdi(ty.ay) + "'de " + yz(ty.yillik) + ". " + KM.ayAdi(son.ay) + ": kira oranı " + yz(son.kira) +
      ", yıllık TÜFE " + yz(son.yillik) + ". Aralık 2026 verisiyle Ocak 2027 oranı " + yz(pn.altOran) + " ile " + yz(pn.ustOran) + " arasında.") + "</desc>"];
  p.push('<path class="cizgi-1" d="M' + SOL + ' 9.5 h16"/><text x="' + (SOL + 22) + '" y="14">kira artış oranı (12 aylık ortalama)</text>');
  p.push('<path class="cizgi-2" d="M' + (SOL + 252) + ' 9.5 h16"/><text x="' + (SOL + 274) + '" y="14">yıllık TÜFE</text>');
  [0, 20, 40, 60, 80].forEach(function (v) {
    p.push('<path class="' + (v ? "izgara" : "sifir") + '" d="M' + SOL + " " + y(v).toFixed(1) + " H" + SAG + '"/>');
    p.push('<text x="' + (SOL - 6) + '" y="' + (y(v) + 4).toFixed(1) + '" text-anchor="end">%' + v + "</text>");
  });
  ["2022", "2023", "2024", "2025", "2026"].forEach(function (yl) {
    p.push('<text x="' + x(ix(yl + "-01")).toFixed(1) + '" y="' + (ALT + 18) + '" text-anchor="middle">' + yl + "</text>");
  });
  p.push('<text class="kucuk" x="' + SAG + '" y="' + (ALT + 36) + '" text-anchor="end">verinin ait olduğu ay; oran izleyen ayın yenilemesine uygulanır</text>');
  // Konutta %25 sınırı: 11.06.2022 – 01.07.2024 yenilemeleri (veri ayı bir önceki ay).
  var x0 = x(ix("2022-05")), x1 = x(ix("2024-06"));
  p.push('<path class="esik" d="M' + x0.toFixed(1) + " " + y(25).toFixed(1) + " H" + x1.toFixed(1) + '"/>');
  p.push('<text class="esik-yazi" x="' + x(ix("2022-10")).toFixed(1) + '" y="' + (y(25) - 6).toFixed(1) + '">konutta %25 sınırı</text>');
  ["yillik", "kira"].forEach(function (k) {
    p.push('<path class="' + (k === "kira" ? "cizgi-1" : "cizgi-2") + '" d="' + s.map(function (r, i) {
      return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(r[k]).toFixed(1);
    }).join(" ") + '"/>');
  });
  var iy = ix(ty.ay), ik = ix(tk.ay);
  p.push('<circle class="nokta-2" cx="' + x(iy).toFixed(1) + '" cy="' + y(ty.yillik).toFixed(1) + '" r="4.5"/>');
  p.push('<text class="deger" x="' + (x(iy) + 9).toFixed(1) + '" y="' + (y(ty.yillik) - 6).toFixed(1) + '">' + yz(ty.yillik) + " · " + ayKisa(ty.ay) + "</text>");
  p.push('<circle class="nokta" cx="' + x(ik).toFixed(1) + '" cy="' + y(tk.kira).toFixed(1) + '" r="4.5"/>');
  p.push('<text class="deger" x="' + (x(ik) + 9).toFixed(1) + '" y="' + (y(tk.kira) - 8).toFixed(1) + '">' + yz(tk.kira) + " · " + ayKisa(tk.ay) + "</text>");
  var is = s.length - 1;
  p.push('<text class="deger" x="' + (x(is) - 6).toFixed(1) + '" y="' + (y(son.kira) - 12).toFixed(1) + '" text-anchor="end">kira ' + yz(son.kira) + "</text>");
  p.push('<text x="' + (x(is) - 6).toFixed(1) + '" y="' + (y(son.yillik) + 20).toFixed(1) + '" text-anchor="end">yıllık ' + yz(son.yillik) + "</text>");
  var xp = x(n - 1), yu = y(pn.ustOran), ya = y(pn.altOran);
  p.push('<rect class="seri-1" x="' + (xp - 4).toFixed(1) + '" y="' + (yu - 3).toFixed(1) + '" width="8" height="' + Math.max(6, ya - yu + 6).toFixed(1) + '" rx="2"/>');
  p.push('<text class="deger" x="' + (xp + 10).toFixed(1) + '" y="' + (yu - 4).toFixed(1) + '">Ocak 2027</text>');
  p.push('<text class="kucuk" x="' + (xp + 10).toFixed(1) + '" y="' + (yu + 12).toFixed(1) + '">' + yz(pn.altOran) + "–" + v2(pn.ustOran) + "</text>");
  p.push("</svg>");
  return p.join("");
}

/* ------------------------------------------------ 3. senaryo tablosu */
function senaryoHtml() {
  var t = K.senaryoTablosu();
  var bas = K.ORNEK_KIRALAR.map(function (k) { return '<th scope="col" class="num">' + nf0.format(k) + " TL kira</th>"; }).join("");
  var satir = t.map(function (r) {
    return '<tr><th scope="row">' + yz(r.aylik) + "</th><td>" + esc(r.etiket) + '</td><td class="num"><strong>' + yz(r.oran) + "</strong></td>" +
      r.kiralar.map(function (k) { return '<td class="num">' + tl(k) + "</td>"; }).join("") + "</tr>";
  }).join("\n");
  return [
    '<div class="table-scroll">',
    '<table class="data-table">',
    "<caption>Aralık 2026'nın aylık TÜFE değişimine göre Ocak 2027'de uygulanabilecek en yüksek artış ve yenilenen kira. Diğer yirmi üç ay açıklanan veridir.</caption>",
    '<thead><tr><th scope="col">Aralık 2026 aylık TÜFE</th><th scope="col">Örnek</th><th scope="col" class="num">Ocak 2027 azami artış</th>' + bas + "</tr></thead>",
    "<tbody>", satir, "</tbody>",
    "</table>",
    "</div>"
  ].join("\n");
}

/* ------------------------------------------------ 4. Ocak yenilemeleri */
function ocakHtml() {
  var t = K.ocakTarihcesi(), pn = K.pencere();
  var satir = t.map(function (r) {
    return '<tr><th scope="row">Ocak ' + r.yil + "</th><td>" + KM.ayAdi(r.veriAyi) + '</td><td class="num">' + yz(r.tufe) + '</td><td class="num">' +
      (r.sinir25 ? "<strong>%25</strong> (sınır)" : yz(r.konut)) + '</td><td class="num">' + yz(r.isyeri) + "</td></tr>";
  });
  satir.push('<tr><th scope="row">Ocak 2027</th><td>Aralık 2026</td><td class="num">' + yz(pn.altOran) + "–" + v2(pn.ustOran) + ' (beklenen)</td><td class="num">aynı</td><td class="num">aynı</td></tr>');
  return [
    '<div class="table-scroll">',
    '<table class="data-table">',
    "<caption>Ocak'ta yenilenen kiraya uygulanabilecek en yüksek artış. Veri ayı: yenilemeden önceki ay. Konutta %25 sınırı 11 Haziran 2022 – 1 Temmuz 2024 arasında (iki tarih dahil) yenilenen sözleşmelere uygulandı; iş yerine hiç uygulanmadı.</caption>",
    '<thead><tr><th scope="col">Yenileme</th><th scope="col">Veri ayı</th><th scope="col" class="num">TÜFE 12 aylık ortalama değişim</th><th scope="col" class="num">Konut</th><th scope="col" class="num">İş yeri</th></tr></thead>',
    "<tbody>", satir.join("\n"), "</tbody>",
    "</table>",
    "</div>"
  ].join("\n");
}

function bloklar() {
  var pn = K.pencere(), dg = K.dogrulama();
  return {
    "KIRA27-PENCERE": figur("kp", "Yirmi dört ayın yirmi üçü belli",
      "Kutudaki sayı o ayın aylık TÜFE değişimi, %. Ocak 2027 oranı, 2026'nın ortalama endeksinin 2025'inkine oranından çıkar.", pencereSvg(),
      "Payda tamamen belli; payın on iki ayından on biri belli. Bilinmeyen tek değer Aralık 2026 endeksi ve ortalamaya on ikide bir ağırlıkla giriyor. " +
      "Endeks TCMB'nin yayımladığı TÜFE serisinin aylık değişimlerinden zincirlendi; bu zincirle hesaplanan oranlar son yirmi dört ayda TÜİK'in açıkladığı kira oranlarından en fazla " +
      v2(dg.enBuyukFark) + " puan ayrışıyor."),
    "KIRA27-SERI": figur("ks", "Kira artış oranı enflasyonun arkasından gelir",
      "%, Ocak 2022 – Kasım 2026. Kira artış oranı on iki aylık ortalamaya, yıllık TÜFE geçen yılın aynı ayına göre.", seriSvg(),
      "On iki aylık ortalama, enflasyonun dönüşünü geç gösterir: yıllık TÜFE " + KM.ayAdi(K.tepe("yillik", "2022-01", "2023-12").ay) + "'de tepe yaptı, kira artış oranı " +
      KM.ayAdi(K.tepe("kira", "2022-01", "2023-12").ay) + "'te. 2024'te de aynı: yıllık TÜFE " + KM.ayAdi(K.tepe("yillik", "2024-01", "2024-12").ay) +
      ", kira oranı " + KM.ayAdi(K.tepe("kira", "2024-01", "2024-12").ay) + ". Kesikli çizgi, konut kiralarındaki %25 sınırı: 11 Haziran 2022 – 1 Temmuz 2024 yenilemeleri. Sağdaki işaret, Aralık 2026 verisiyle açıklanacak oranın aralığı: Aralık'ın aylık değişimi son yirmi dört ayın en düşüğü ile en yükseği arasında kalırsa " +
      yz(pn.altOran) + " ile " + yz(pn.ustOran) + ". Kaynak: TÜİK, TCMB EVDS."),
    "KIRA27-SENARYO": senaryoHtml(),
    "KIRA27-OCAK": ocakHtml()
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
    if (yeni !== eski) { console.error("Ocak 2027 kira yazısının görselleri bayat — 'node tools/kira-2027-yazisi.js' çalıştırın."); process.exit(1); }
    console.log("Ocak 2027 kira yazısının görselleri hesapla aynı.");
  } else {
    if (yeni !== eski) fs.writeFileSync(YAZI, yeni);
    console.log(yeni !== eski ? "Ocak 2027 kira yazısı güncellendi." : "Ocak 2027 kira yazısı zaten güncel.");
  }
}
module.exports = { bloklar: bloklar };
