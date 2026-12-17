#!/usr/bin/env node
/*!
 * "Türkiye ve emsalleri" sayfasını (grafikler/emsaller/) veriden üretir:
 * metindeki her rakam, konum şeridi, zaman grafikleri ve tablolar
 * grafikler/emsal.js'ten, veri grafikler/emsal-verisi.js'ten gelir.
 *
 * Veri veri.korayoner.dev'in açık API'sinden YALNIZ gece hattında çekilir
 * (tools/emsal-verisi.py); sayfa statiktir, okurun tarayıcısı dışarıya
 * istek atmaz. Grafikler grafikler/cizim.js ile SVG olarak yazılır.
 *
 * Kullanım:
 *   node tools/emsaller-sayfa.js            # yaz
 *   node tools/emsaller-sayfa.js --check    # sayfa veriden üretilmiş mi (CI)
 *   node tools/emsaller-sayfa.js --sitemap  # yaz (gece hattı)
 */
"use strict";

var fs = require("fs");
var path = require("path");

var KOK = path.join(__dirname, "..");
var SAYFA = path.join(KOK, "grafikler", "emsaller", "index.html");
var E = require(path.join(KOK, "grafikler", "emsal.js"));
var V = require(path.join(KOK, "grafikler", "emsal-verisi.js"));
var Cizim = require(path.join(KOK, "grafikler", "cizim.js"));
var GS = require(path.join(__dirname, "grafikler-sayfa.js"));

var sayi = E.sayi;
var GENISLIK = 540, YUKSEKLIK = 260;

function kacis(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function ulkeAd(k) { return E.ULKE[k] || k; }
function liste(a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " ve " + a[a.length - 1]; }
/* "2011" → "2011'de"; "Mayıs 2011" → "Mayıs 2011'de"; çeyrek → "2022 yılının 3. çeyreğinde". */
function donemDen(d) {
  var m = /^(\d{4})-Q(\d)$/.exec(d);
  if (m) return m[1] + " yılının " + m[2] + ". çeyreğinden";
  return E.donemYazi(d) + GS.bulunma(+d.slice(0, 4)) + "n";
}
var SIKLIK_SAY = { aylik: "ayın", ceyreklik: "çeyreğin", yariyillik: "yarıyılın", yillik: "yılın" };

/* ---- manşet -------------------------------------------------------------- */
function sayilar(o) {
  return {
    gosterge: String(o.gosterge),
    enYuksekSay: String(o.enYuksek.length),
    enDusukSay: String(o.enDusuk.length),
    medyanUstu: String(o.medyanUstu),
    ulkeSay: String(o.ulkeler.filter(function (k) { return k !== "ROU"; }).length)
  };
}

var TEMA_AD = {
  "enflasyon": "enflasyonun farklı ölçüleri", "para-politikasi": "para ve faiz göstergesi",
  "isgucu": "işgücü göstergesi", "buyume": "büyüme ve gelir göstergesi", "bankacilik": "kredi göstergesi",
  "kamu-maliyesi": "kamu maliyesi göstergesi", "dis-sektor": "dış denge göstergesi",
  "dis-ticaret": "dış ticaret göstergesi", "doviz-rezerv": "rezerv göstergesi", "toplum": "nüfus ve toplum göstergesi"
};
function kucukBas(t) { return /^.[A-ZÇĞİÖŞÜ0-9]/.test(t) ? t : t.charAt(0).toLocaleLowerCase("tr") + t.slice(1); }
function adListe(dizi) {
  var adlar = dizi.map(function (s) { return kucukBas(E.kisa(s)); });
  return adlar.some(function (a) { return a.indexOf(",") >= 0; }) ? adlar.join("; ") : liste(adlar);
}
/* "6 göstergenin 4'ü enflasyonun farklı ölçüleri": en kalabalık tema yarıyı geçiyorsa. */
function temaCumlesi(dizi) {
  var say = {};
  dizi.forEach(function (s) { say[s.tema] = (say[s.tema] || 0) + 1; });
  var en = Object.keys(say).sort(function (a, b) { return say[b] - say[a] || (a < b ? -1 : 1); })[0];
  if (!en || say[en] < 2 || say[en] * 2 < dizi.length || !TEMA_AD[en]) return null;
  if (say[en] === dizi.length) return "hepsi " + TEMA_AD[en];
  return say[en] + "'" + GS.iyelik(say[en]) + " " + TEMA_AD[en];
}
function manset(o) {
  var n1 = o.enYuksek.length, n2 = o.enDusuk.length;
  var yuksek = temaCumlesi(o.enYuksek);
  var ulke = o.ulkeler.filter(function (k) { return k !== "ROU"; }).length;
  return "Türkiye " + ulke + " gelişmekte olan ekonomiyle aynı dönemde karşılaştırıldığında " + o.gosterge +
    " göstergenin <strong>" + n1 + "'" + GS.iyelikBulunma(n1) + "</strong> en yüksek, <strong>" +
    n2 + "'" + GS.iyelikBulunma(n2) + "</strong> en düşük değerde. " +
    (yuksek ? "En yüksek olduğu " + n1 + " göstergenin " + yuksek + "; en düşük olduğu " + n2 + " gösterge " :
      "En düşük olduğu " + n2 + " gösterge ") + adListe(o.enDusuk) + ". " +
    "Yüksek ya da düşük olmak tek başına iyi ya da kötü demek değil: sıra yalnız konumu söyler.";
}

/* ---- konum şeridi ------------------------------------------------------- */
function konumSatiri(s, k) {
  var x = E.olcek(k);
  var lo = Math.min(x(k.enDusuk), x(k.enYuksek)), hi = Math.max(x(k.enDusuk), x(k.enYuksek));
  var etiket = "Türkiye " + E.bicim(k.tr, s.birim) + "; emsaller " + E.bicim(k.enDusuk, s.birim) + " ile " +
    E.bicim(k.enYuksek, s.birim) + " arasında, medyan " + E.bicim(k.medyan, s.birim) + ".";
  var noktalar = k.emsal.slice().sort(function (a, b) { return a.deger - b.deger; }).map(function (u) {
    return '<span class="gr-konum-emsal" style="left:' + x(u.deger) + '%" title="' + kacis(ulkeAd(u.kod) + " " + E.bicim(u.deger, s.birim)) + '"></span>';
  }).join("");
  var serit = '<span class="gr-konum" role="img" aria-label="' + kacis(etiket) + '">' +
    '<span class="gr-konum-aralik" style="left:' + lo + "%;width:" + Math.max(0.6, Math.round((hi - lo) * 10) / 10) + '%"></span>' +
    noktalar +
    '<span class="gr-konum-medyan" style="left:' + x(k.medyan) + '%"></span>' +
    '<span class="gr-konum-tr" style="left:' + x(k.tr) + '%"></span></span>';
  var sinif = k.sira === 1 ? ' class="gr-konum-satir gr-konum-satir--ust"' :
    k.sira === k.toplam ? ' class="gr-konum-satir gr-konum-satir--alt"' : ' class="gr-konum-satir"';
  return "                <tr" + sinif + '><th scope="row">' + kacis(E.kisa(s)) +
    '<span class="gr-konum-donem">' + kacis(E.donemYazi(k.donem)) + (k.tarihsel ? " · karşılaştırma eski" : "") + "</span></th>" +
    '<td class="sayi">' + E.bicim(k.tr, s.birim) + "</td>" +
    '<td class="sayi gr-konum-medyan-deger">' + E.bicim(k.medyan, s.birim) + "</td>" +
    '<td class="sayi"><b>' + k.sira + "</b>/" + k.toplam + "</td>" +
    '<td class="gr-konum-hucre">' + serit + "</td></tr>";
}

function konumTablosu() {
  var bloklar = E.satirlar(V).map(function (b) {
    return [
      "              <tbody>",
      '                <tr class="gr-konum-grup"><th scope="rowgroup" colspan="5">' + kacis(b.grup.ad) + "</th></tr>",
      b.satirlar.map(function (x) { return konumSatiri(x.s, x.k); }).join("\n"),
      "              </tbody>"
    ].join("\n");
  });
  return [
    "",
    '          <div class="table-scroll">',
    '            <table class="veri-tablo gr-veri-tablo gr-konum-tablo">',
    "              <caption>Türkiye'nin emsaller arasındaki yeri, her göstergenin son karşılaştırılabilir döneminde</caption>",
    '              <thead><tr><th scope="col">Gösterge</th><th scope="col" class="sayi">Türkiye</th>' +
      '<th scope="col" class="sayi gr-konum-medyan-deger">Emsal medyanı</th><th scope="col" class="sayi">Sıra</th>' +
      '<th scope="col" class="gr-konum-hucre">Düşük <span aria-hidden="true">←</span> konum <span aria-hidden="true">→</span> yüksek</th></tr></thead>',
    bloklar.join("\n"),
    "            </table>",
    "          </div>",
    "          "
  ].join("\n");
}

/* ---- zaman grafikleri --------------------------------------------------- */
function xDonem(d, siklik) {
  var m = /^(\d{4})-Q(\d)$/.exec(d);
  if (m) return m[1] + "-" + ("0" + (m[2] * 3 - 1)).slice(-2);
  return siklik === "yillik" ? +d : d;
}

function olcekLin(min, max) {
  var aralik = max - min;
  var adimlar = [1, 2, 2.5, 5, 10, 20, 25, 50, 100];
  var adim = adimlar.filter(function (a) { return aralik / a <= 5; })[0] || 100;
  var lo = Math.floor(min / adim) * adim, hi = Math.ceil(max / adim) * adim;
  if (min >= 0 && lo < 0) lo = 0;
  var iz = [];
  for (var v = lo; v <= hi + 1e-9; v += adim) iz.push(Math.round(v * 100) / 100);
  return { min: lo, max: hi, izgara: iz };
}

function panelSvg(p) {
  var pn = E.panel(V, p.id), s = pn.seri;
  var tumu = [];
  pn.satir.forEach(function (r) { tumu.push(r.tr, r.enDusuk, r.enYuksek); });
  var y = olcekLin(Math.min.apply(null, tumu), Math.max.apply(null, tumu));
  var noktalar = function (alan) {
    return pn.satir.map(function (r) { return { x: xDonem(r.donem, s.siklik), y: r[alan] }; });
  };
  var ilk = pn.satir[0], son = pn.son;
  var c = Cizim.cizgi({
    id: "emsal-" + p.id, genislik: GENISLIK, yukseklik: YUKSEKLIK,
    etiket: p.ad + ", " + E.donemYazi(ilk.donem) + "–" + E.donemYazi(son.donem) + ". Türkiye " +
      E.bicim(son.tr, s.birim) + ", emsal medyanı " + E.bicim(son.medyan, s.birim) + ".",
    x: { tip: s.siklik === "yillik" ? "yil" : "ay", min: xDonem(ilk.donem, s.siklik), max: xDonem(son.donem, s.siklik) },
    y: { tip: "lin", min: y.min, max: y.max, izgara: y.izgara,
      bicim: function (v) { return s.birim.indexOf("yuzde") === 0 ? "%" + sayi(v) : sayi(v); } },
    seriler: [
      { ad: "Emsal en yüksek", sinif: "gr-s-soluk", noktalar: noktalar("enYuksek") },
      { ad: "Emsal en düşük", sinif: "gr-s-soluk", noktalar: noktalar("enDusuk") },
      { ad: "Emsal medyanı", sinif: "gr-s-bir gr-s-kesik", noktalar: noktalar("medyan") },
      { ad: "Türkiye", sinif: "gr-s-iki gr-s-kalin", noktalar: noktalar("tr") }
    ],
    /* Son değerler başlıkta yazılı; çizgide yalnız son nokta işaretlenir,
       yazı çizginin üstüne binmesin. */
    notlar: [
      { x: xDonem(son.donem, s.siklik), y: son.medyan, metin: "", alt: "", hiza: "sag", sinif: "gr-not--bir" },
      { x: xDonem(son.donem, s.siklik), y: son.tr, metin: "", alt: "", hiza: "sag", sinif: "gr-not--iki" }
    ],
    sifir: y.min < 0
  });
  return c.svg;
}

function panelMetni(p) {
  var pn = E.panel(V, p.id), s = pn.seri;
  var n = pn.satir.length, ilk = pn.satir[0].donem;
  var birimSay = SIKLIK_SAY[s.siklik] || "dönemin";
  var basDen = /^\d{4}-Q/.test(ilk) ? ilk.slice(0, 4) + " başından" :
    donemDen(ilk);
  if (pn.ustte === 0) return "Türkiye " + basDen + " bu yana " + n + " " + birimSay + " hiçbirinde emsal medyanının üstüne çıkmadı.";
  if (pn.ustte === n) return "Türkiye " + basDen + " bu yana " + n + " " + birimSay + " hepsinde emsal medyanının üstünde.";
  return "Türkiye " + basDen + " bu yana " + n + " " + birimSay + " " + pn.ustte + "'" + GS.iyelikBulunma(pn.ustte) +
    " emsal medyanının üstünde; " + donemDen(pn.kesintisizBas) + " bu yana kesintisiz " +
    (pn.taraf === "ust" ? "üstünde" : "altında") + ".";
}

function panelBolumu(p) {
  var pn = E.panel(V, p.id), s = pn.seri;
  return [
    "",
    '            <figure class="gr-sekil" aria-labelledby="ems-' + p.id + '-ad">',
    '              <div class="gr-sekil-ust"><h3 class="gr-sekil-ad" id="ems-' + p.id + '-ad">' + kacis(p.ad) + " · " +
      kacis(E.donemYazi(pn.son.donem)) + ": Türkiye " + E.bicim(pn.son.tr, s.birim) + ", medyan " + E.bicim(pn.son.medyan, s.birim) + "</h3></div>",
    '              <div class="gr-tuval">' + panelSvg(p) + "</div>",
    "              <figcaption>" + kacis(panelMetni(p)) + " Kaynak: " + kacis(s.kaynak) + ", seri " + kacis(s.kaynakKod) + ".</figcaption>",
    "            </figure>",
    "          "
  ].join("\n");
}

/* ---- tablo ve kaynaklar ------------------------------------------------- */
function tumTablo() {
  var satirlar = [];
  E.satirlar(V).forEach(function (b) {
    b.satirlar.forEach(function (x) {
      var s = x.s, k = x.k;
      satirlar.push("                <tr><th scope=\"row\">" + kacis(s.baslik) + "</th><td>" + kacis(E.donemYazi(k.donem)) + "</td>" +
        '<td class="sayi">' + E.bicim(k.tr, s.birim) + '</td><td class="sayi">' + E.bicim(k.medyan, s.birim) + "</td>" +
        '<td class="sayi">' + E.bicim(k.enDusuk, s.birim) + " – " + E.bicim(k.enYuksek, s.birim) + "</td>" +
        '<td class="sayi">' + k.sira + "/" + k.toplam + "</td><td>" + kacis(s.kaynak) + "</td></tr>");
    });
  });
  return [
    "",
    '          <div class="table-scroll">',
    '            <table class="veri-tablo gr-veri-tablo">',
    "              <caption>Bütün göstergeler: Türkiye, emsal medyanı, emsal aralığı ve sıra</caption>",
    '              <thead><tr><th scope="col">Gösterge</th><th scope="col">Dönem</th><th scope="col" class="sayi">Türkiye</th>' +
      '<th scope="col" class="sayi">Medyan</th><th scope="col" class="sayi">Emsal aralığı</th><th scope="col" class="sayi">Sıra</th>' +
      '<th scope="col">Kaynak</th></tr></thead>',
    "              <tbody>",
    satirlar.join("\n"),
    "              </tbody>",
    "            </table>",
    "          </div>",
    "          "
  ].join("\n");
}

function kaynaklar() {
  var gorulen = {};
  V.seriler.forEach(function (s) {
    var a = s.kaynak + "|" + (s.lisans || "");
    gorulen[a] = (gorulen[a] || 0) + 1;
  });
  var o = E.ozet(V);
  var ulke = o.ulkeler.map(function (k) { return ulkeAd(k) + " (" + k + ")"; });
  return [
    "",
    '          <div><dt>Emsaller</dt><dd>' + kacis(liste(ulke)) + ". Romanya yalnız Eurostat serilerinde vardır. " +
      "AB-27 toplamı kaynakta varsa veride durur, sıraya ve medyana girmez.</dd></div>",
    '          <div><dt>Kaynaklar</dt><dd>' + Object.keys(gorulen).sort().map(function (a) {
      var p = a.split("|");
      return kacis(p[0]) + ": " + gorulen[a] + " gösterge" + (p[1] ? ", lisans " + kacis(p[1]) : "");
    }).join(" · ") + ".</dd></div>",
    '          <div><dt>Veri dosyası</dt><dd><a href="https://veri.korayoner.dev/api/v1/karsilastirma.json">karsilastirma.json</a>, SHA-256 ' +
      '<code>' + V.sha256.slice(0, 16) + "…</code>. Her gösterge için seri ve emsal dosyası aynı API'de: " +
      '<a href="https://veri.korayoner.dev/api">API belgesi</a>.</dd></div>',
    "          "
  ].join("\n");
}

/* ---- sayfayı kur -------------------------------------------------------- */
function blokDegistir(s, ad, icerik, degisen) {
  var bas = "<!-- " + ad + ":BASLANGIC -->", bit = "<!-- " + ad + ":BITIS -->";
  var i = s.indexOf(bas), j = s.indexOf(bit);
  if (i < 0 || j < 0 || s.indexOf(bas, i + 1) >= 0) throw new Error("Blok işareti eksik ya da yinelenmiş: " + ad);
  var yeni = bas + icerik + bit;
  if (s.slice(i, j + bit.length) !== yeni) degisen.push(ad);
  return s.slice(0, i) + yeni + s.slice(j + bit.length);
}

function uret(s) {
  var o = E.ozet(V), deger = sayilar(o), degisen = [], eksik = [];
  s = s.replace(/<span data-s="([A-Za-z0-9]+)">([^<]*)<\/span>/g, function (tum, k) {
    if (!(k in deger)) { eksik.push(k); return tum; }
    var yeni = '<span data-s="' + k + '">' + deger[k] + "</span>";
    if (yeni !== tum) degisen.push("rakam:" + k);
    return yeni;
  });
  if (eksik.length) throw new Error("Sayfada üretecin bilmediği rakam alanı: " + eksik.join(", "));
  s = blokDegistir(s, "GRE:manset", manset(o), degisen);
  s = blokDegistir(s, "GRE:emsaller", o.ulkeler.filter(function (k) { return k !== "ROU"; }).map(ulkeAd).join(", ") +
    (o.ulkeler.indexOf("ROU") >= 0 ? "; Eurostat serilerinde Romanya da" : ""), degisen);
  s = blokDegistir(s, "GRE:konum", konumTablosu(), degisen);
  E.PANELLER.forEach(function (p) { s = blokDegistir(s, "GRE:panel:" + p.id, panelBolumu(p), degisen); });
  s = blokDegistir(s, "GRE:tablo", tumTablo(), degisen);
  s = blokDegistir(s, "GRE:kaynaklar", kaynaklar(), degisen);
  return { s: s, degisen: degisen, o: o };
}

function main() {
  var kontrol = process.argv.indexOf("--check") !== -1;
  var eski = fs.readFileSync(SAYFA, "utf8");
  var sonuc = uret(eski);
  if (kontrol) {
    if (sonuc.s !== eski) {
      console.error("Emsaller sayfası veriden üretilmiş halinden farklı (" + sonuc.degisen.slice(0, 8).join(", ") +
        ") — 'node tools/emsaller-sayfa.js' çalıştırın.");
      return 1;
    }
    console.log("Emsaller sayfası güncel: " + sonuc.o.gosterge + " gösterge, " + E.PANELLER.length + " zaman grafiği.");
    return 0;
  }
  if (sonuc.s === eski) { console.log("Emsaller sayfası zaten güncel."); return 0; }
  fs.writeFileSync(SAYFA, sonuc.s, "utf8");
  console.log("Emsaller sayfası yazıldı: " + sonuc.degisen.length + " alan.");
  return 0;
}

if (require.main === module) process.exit(main());
module.exports = { uret: uret, manset: manset, panelMetni: panelMetni };
