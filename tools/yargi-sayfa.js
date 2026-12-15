#!/usr/bin/env node
/*
 * Yargı gideri araçları: dava harcı, icra masrafı, vekâlet ücreti.
 * Üç sayfanın statik rakamları, tarife tabloları ve SSS yapısal verisi (GÖRÜNEN
 * metinden) tek çekirdekten, finans/yargi-gideri.js'ten yazılır.
 *
 *   dava-harci-hesaplama/       DAVA-TARIFE, DAVA-DEGER
 *   icra-masrafi-hesaplama/     ICRA-ASAMA, ICRA-TUTAR
 *   vekalet-ucreti-hesaplama/   VEKALET-MAKTU, VEKALET-DILIM
 *
 * Kullanım:
 *   node tools/yargi-sayfa.js           # yaz
 *   node tools/yargi-sayfa.js --check   # güncel mi (CI)
 */
"use strict";

var fs = require("fs");
var path = require("path");
var KOK = path.dirname(__dirname);
var Y = require(path.join(KOK, "finans", "yargi-gideri.js"));
var TARIH = "2026-12-15";

var nf = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function tl(v) { return nf.format(v).replace(/,00$/, "") + " TL"; }
function yz(v) { return "%" + String(v).replace(".", ","); }
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
var H = Y.HARC[Y.HARC_YILI], T26 = Y.AAUT[0], T25 = Y.AAUT[1];

function dava(o) { return Y.davaAcilis(Object.assign({ mahkeme: "asliye", tur: "alacak", deger: 500000, vekil: true }, o)); }
function son(a, o) { return Y.davaSonu(a, Object.assign({ sonuc: "karar", tarih: TARIH }, o)); }
function icra(o) { return Y.icra(Object.assign({ tur: "ilamsiz", asil: 100000, vekil: true, tarih: TARIH }, o)); }
function asama(r, id) { return r.asamalar.filter(function (x) { return x.id === id; })[0]; }
function vek(o) { return Y.vekalet(Object.assign({ tarih: TARIH, mahkeme: "asliye" }, o)); }

function alanlar() {
  var d = dava(), ret = son(d, { kabul: 0 }), tam = son(d, { kabul: 500000 }), k60 = son(d, { kabul: 300000 });
  var cis = dava({ tur: "maddi", cismani: true, deger: 1000000 }), tuk = dava({ mahkeme: "tuketici", tuketici: true });
  var i = icra(), su = asama(i, "surede"), ho = asama(i, "hacizOnce"), hs = asama(i, "hacizSonra"), sa = asama(i, "satis");
  var al1 = vek({ tur: "alacak", istenen: 1000000, kabul: 0 }), ma1 = vek({ tur: "maddi", istenen: 1000000, kabul: 0 });
  var al10 = vek({ tur: "alacak", istenen: 1000000, kabul: 100000 }), ma10 = vek({ tur: "maddi", istenen: 1000000, kabul: 100000 });
  var me10 = vek({ tur: "manevi", istenen: 1000000, kabul: 100000 });
  var once = Y.vekalet({ tarih: "2026-11-02", mahkeme: "asliye", tur: "alacak", istenen: 1000000, kabul: 1000000 });
  var simdi = vek({ tur: "alacak", istenen: 1000000, kabul: 1000000 });
  var kanuni = Y.KANUNI_FAIZ[Y.KANUNI_FAIZ.length - 1].oran, onceki = Y.KANUNI_FAIZ[Y.KANUNI_FAIZ.length - 2].oran;
  return {
    /* dava */
    dToplam: tl(d.toplam), dPesin: tl(d.kalemler.pesin), dBasvurma: tl(H.basvurma.asliye), dSulh: tl(H.basvurma.sulh), dAvans: tl(d.kalemler.avans),
    dTam: tl(d.kararTam), dBakiye: tl(tam.bakiye), dMaktu: tl(H.maktu), dIade: tl(ret.iade), dRetDavaci: tl(ret.davaci), dRetVek: tl(ret.vekaletDavali),
    dTamDavali: tl(tam.davali), dTabanSinir: nf.format(Math.floor(H.maktu * 4000 / H.kararNispi)).replace(/,00$/, "") + " TL", d60Davaci: tl(k60.davaci), d60Davali: tl(k60.davali),
    dNispi: String(H.kararNispi).replace(".", ","), dCis: tl(cis.kalemler.pesin), dCisDort: tl(dava({ tur: "maddi", deger: 1000000 }).kalemler.pesin),
    dTuk: tl(tuk.toplam), dTeb: tl(Y.TEBLIGAT), dSabit: tl(Y.AVANS.sabit), dTaraf: tl(Y.AVANS.kat * Y.TEBLIGAT),
    dFer: tl(son(d, { sonuc: "feragat", asama: "on" }).karar), dKab: tl(son(d, { sonuc: "kabul", asama: "ilk" }).karar),
    dIst: tl(H.istinaf), dTem: tl(H.temyiz), dKesif: tl(H.kesif), dTedbir: tl(H.tedbir),
    /* icra */
    iAcilis: tl(i.acilis.toplam), iPesin: tl(i.acilis.pesin), iSureBorclu: tl(su.borclu), iSureEk: tl(su.ek), iOnceBorclu: tl(ho.borclu), iOnceEk: tl(ho.ek),
    iSonraEk: tl(hs.ek), iSatisEk: tl(sa.ek), iFark: tl(Y.kurus(ho.ek - su.ek)), iCezaevi: tl(ho.cezaevi), iAlacakli: tl(ho.alacakli),
    iOran1: yz(H.tahsil.hacizOnce), iOran2: yz(H.tahsil.hacizSonra), iOran3: yz(H.tahsil.satis), iOranMaas: yz(H.tahsil.maas), iIslem: tl(H.disIslem),
    iTahsil1: tl(ho.tahsil), iTahsil2: tl(hs.tahsil), iVaz: tl(hs.vazgecme), iIsci: tl(icra({ tur: "ilamli", isci: true }).acilis.toplam),
    iKanuni: yz(kanuni), iKanuniOnce: yz(onceki), iBasvurma: tl(H.icraBasvurma), iVekEsik: tl(T26.icraEsik), iVekMaktu: tl(T26.maktu.icra),
    iFaizYil: tl(Y.faizHesap(100000, "2026-08-01", "2026-12-15").faiz),
    /* vekâlet */
    vAlRet: tl(al1.davali.ucret), vMaRet: tl(ma1.davali.ucret), vAlOn: tl(al10.davali.ucret), vMaOn: tl(ma10.davali.ucret), vMeOn: tl(me10.davali.ucret),
    vDavaciOn: tl(al10.davaci.ucret), vAsliye: tl(T26.maktu.asliye), vSulh: tl(T26.maktu.sulh), vTuketici: tl(T26.maktu.tuketici), vIcra: tl(T26.maktu.icra),
    vTahIcra: tl(T26.maktu.tahliyeIcra), vOnce: tl(once.davaci.ucret), vSimdi: tl(simdi.davaci.ucret), vAsliyeOnce: tl(T25.maktu.asliye),
    vArb: tl(T26.arabuluculukYok), vUsul: tl(vek({ tur: "alacak", istenen: 1000000, kabul: 0, usulden: true }).davali.ucret), vKapak: tl(30000),
    vYuz: tl(vek({ tur: "alacak", istenen: 30000, kabul: 30000 }).davaci.ucret)
  };
}

function tablo(baslik, bas, satir, dar) {
  return ['<div class="table-scroll">', '<table class="data-table yg-dilim' + (dar ? " data-table--text" : "") + '">', "<caption>" + esc(baslik) + "</caption>",
    "<thead><tr>" + bas.map(function (x) { return '<th scope="col">' + esc(x) + "</th>"; }).join("") + "</tr></thead>", "<tbody>"]
    .concat(satir.map(function (r) { return '<tr><th scope="row">' + esc(r[0]) + "</th>" + r.slice(1).map(function (x) { return "<td>" + esc(x) + "</td>"; }).join("") + "</tr>"; }))
    .concat(["</tbody>", "</table>", "</div>"]).join("\n");
}

function davaTarife() {
  return tablo(Y.HARC_YILI + " yargı harçları ve gider avansı", ["Kalem", "Tutar"], [
    ["Başvurma harcı, sulh hukuk", tl(H.basvurma.sulh)],
    ["Başvurma harcı, asliye hukuk, ticaret, iş, aile, tüketici", tl(H.basvurma.asliye)],
    ["Nispi karar ve ilam harcı", "binde " + String(H.kararNispi).replace(".", ",")],
    ["Nafaka davasında karar ve ilam harcı (bir yıllık nafaka üzerinden)", "binde " + String(H.nafakaNispi).replace(".", ",")],
    ["Maktu karar ve ilam harcı; nispi harcın alt sınırı", tl(H.maktu)],
    ["İhtiyati tedbir, ihtiyati haciz, delil tespiti kararı", tl(H.tedbir)],
    ["Keşif harcı", tl(H.kesif)],
    ["Vekâletname sureti harcı", tl(H.vekaletSuret)],
    ["Vekâlet pulu", tl(Y.vekaletPulu())],
    ["İstinaf yoluna başvurma harcı", tl(H.istinaf)],
    ["Temyiz yoluna başvurma harcı (hukuk)", tl(H.temyiz)],
    ["Tebligat (PTT, 1 Ekim 2026, 100 grama kadar)", tl(Y.TEBLIGAT)],
    ["Gider avansının sabit kısmı", tl(Y.AVANS.sabit)]
  ]);
}
function davaDeger() {
  return tablo("Asliye hukukta para alacağı davası; bir davacı, bir davalı, avukatla", ["Dava değeri", "Peşin harç", "Açılışta toplam", "Tam kabulde karar harcı"],
    [25000, 50000, 100000, 250000, 500000, 1000000, 5000000].map(function (v) { var a = dava({ deger: v }); return [tl(v), tl(a.kalemler.pesin), tl(a.toplam), tl(a.kararTam)]; }));
}
function icraAsama() {
  var r = icra();
  return tablo("100.000 TL'lik ilamsız takip, avukatla; takipten sonraki faiz ve haciz masrafı hariç", ["Ödeme ne zaman?", "Tahsil harcı", "Vekâlet ücreti", "Borçlunun ödeyeceği", "Alacaklının eline geçen"],
    r.asamalar.map(function (x) { return [x.id === "surede" ? "Ödeme emrinden sonra 7 gün içinde" : x.ad, tl(x.tahsil), tl(x.vekalet), tl(x.borclu), tl(x.alacakli)]; }));
}
function icraTutar() {
  return tablo("İlamsız takibi açma ve borçlunun hacizden önce kapatma tutarı, avukatla", ["Takip tutarı", "Açılış masrafı", "Borçlu kapatırken", "Takip masrafının alacağa oranı"],
    [10000, 25000, 50000, 100000, 250000, 1000000].map(function (v) { var r = icra({ asil: v }), s = asama(r, "hacizOnce"); return [tl(v), tl(r.acilis.toplam), tl(s.borclu), yz(Math.round(s.ek / v * 1000) / 10)]; }));
}
function vekMaktu() {
  var ad = [["Asliye hukuk, ticaret, iş, aile", "asliye"], ["Sulh hukuk", "sulh"], ["Tüketici", "tuketici"], ["Fikrî ve sınai haklar", "fikri"], ["İdare ve vergi, duruşmasız", "idare"],
    ["İdare ve vergi, duruşmalı", "idareDurusmali"], ["İcra takibi", "icra"], ["İcra dairesinde tahliye", "tahliyeIcra"]];
  return tablo("Maktu vekâlet ücretleri", ["Yer", "4 Kasım 2025 – 2 Kasım 2026", "3 Kasım 2026'dan sonra", "Artış"],
    ad.map(function (a) { var x = T25.maktu[a[1]], y = T26.maktu[a[1]]; return [a[0], tl(x), tl(y), yz(Math.round((y / x - 1) * 1000) / 10)]; }));
}
function vekDilim() {
  var top = 0, n = T26.dilimler.length;
  return tablo("Konusu para olan işlerde ücret, " + T26.ad, ["Dilim", "Oran", "Dilim sonunda toplam ücret"], T26.dilimler.map(function (d, i) {
    top += d[0] === Infinity ? 0 : d[0];
    return [(i === 0 ? "İlk " + tl(d[0]) : i === n - 1 ? tl(top) + " üstü" : "Sonraki " + tl(d[0])), yz(d[1]), i === n - 1 ? "sınırsız" : tl(Y.nispi(top, T26).ucret)];
  }));
}

function blok(html, ad, icerik) {
  var bas = "<!-- " + ad + ":BASLANGIC -->", bit = "<!-- " + ad + ":BITIS -->", i = html.indexOf(bas), j = html.indexOf(bit);
  if (i < 0 || j < 0) throw new Error("Blok bulunamadı: " + ad);
  return html.slice(0, i + bas.length) + "\n" + icerik + "\n" + html.slice(j);
}
function duz(x) { return x.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim(); }
function alanYaz(html) {
  var m = alanlar();
  return html.replace(/(<([a-z0-9]+)\b[^>]*\bdata-s="([A-Za-z0-9]+)"[^>]*>)([^<]*)(<\/\2>)/g, function (t, ac, et, k, ic, kapa) {
    if (!(k in m)) throw new Error("Bilinmeyen data-s: " + k);
    return ac + esc(m[k]) + kapa;
  });
}
function sss(html) {
  var i = html.indexOf('<h2 id="sss">'), j = html.indexOf("<!-- SSS:BITIS -->", i);
  if (i < 0 || j < 0) throw new Error("SSS bölümü bulunamadı.");
  var parca = html.slice(i, j), faq = [], re = /<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g, x;
  while ((x = re.exec(parca))) faq.push({ "@type": "Question", name: duz(x[1]), acceptedAnswer: { "@type": "Answer", text: duz(x[2]) } });
  var ac = '<script type="application/ld+json">', a = html.indexOf(ac), b = html.indexOf("</script>", a);
  var ld = JSON.parse(html.slice(a + ac.length, b));
  ld["@graph"].forEach(function (n) { if (n["@type"] === "FAQPage") n.mainEntity = faq; });
  return html.slice(0, a + ac.length) + "\n" + JSON.stringify(ld, null, 2).split("\n").map(function (s) { return "  " + s; }).join("\n") + "\n  " + html.slice(b);
}

var SAYFALAR = {
  "dava-harci-hesaplama": { "DAVA-TARIFE": davaTarife, "DAVA-DEGER": davaDeger },
  "icra-masrafi-hesaplama": { "ICRA-ASAMA": icraAsama, "ICRA-TUTAR": icraTutar },
  "vekalet-ucreti-hesaplama": { "VEKALET-MAKTU": vekMaktu, "VEKALET-DILIM": vekDilim }
};
function uret(slug, html) {
  Object.keys(SAYFALAR[slug]).forEach(function (ad) { html = blok(html, ad, SAYFALAR[slug][ad]()); });
  return sss(alanYaz(html));
}

if (require.main === module) {
  var kontrol = process.argv.indexOf("--check") >= 0, bayat = [];
  Object.keys(SAYFALAR).forEach(function (slug) {
    var yol = path.join(KOK, slug, "index.html"), eski = fs.readFileSync(yol, "utf8"), yeni = uret(slug, eski);
    if (yeni !== eski) { if (kontrol) bayat.push(slug); else fs.writeFileSync(yol, yeni); }
  });
  if (kontrol && bayat.length) { console.error("Bayat: " + bayat.join(", ") + " — 'node tools/yargi-sayfa.js' çalıştırın."); process.exit(1); }
  console.log(kontrol ? "Yargı gideri araçları çekirdekle aynı." : "Yargı gideri araçları yazıldı.");
}
module.exports = { alanlar: alanlar };
