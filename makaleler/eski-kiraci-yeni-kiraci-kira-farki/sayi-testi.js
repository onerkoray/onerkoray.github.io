#!/usr/bin/env node
/*
 * "Eski kiracıyla yeni kiracı arasındaki kira farkı" yazısının sayıları.
 * Her değer yazının modülünden (makas.js) gelir; modül TCMB Yeni Kiracı Kira
 * Endeksi'ni (ykke.js) ve sitenin kira motorunu kullanır. Test önce endeksi
 * ve yasal zinciri bağımsız aritmetikle sınar, sonra her rakamın sayfada
 * göründüğünü doğrular.
 *
 * Kullanım: node makaleler/eski-kiraci-yeni-kiraci-kira-farki/sayi-testi.js
 */
"use strict";

var S = require("../../tools/makale-sayi.js");
var M = require("./makas.js");
var Y = require("./ykke.js");
var KM = require("../../finans/kira-motoru.js");
var G = require("../../tools/kira-makas-yazisi.js");
var t = S.yazi(__dirname);

function v2(x) { return S.tl(x); }
function yuz(o) { return "%" + Math.round(o * 100); }

/* 1 — Endeks: 2023 = 100, kesintisiz, TCMB'nin duyurusuyla tutarlı. */
var ort23 = 0; for (var a = 1; a <= 12; a++) ort23 += Y.aylar["2023-" + (a < 10 ? "0" : "") + a] / 12;
t.yakin("2023 ortalaması 100", ort23, 100, 0.05);
t.dogru("değerlendirme ayı Ekim 2026", M.SON === "2026-10" && Y.sonAy === "2026-10");
t.yakin("Ocak 2026 yıllık ≈ TCMB'nin %34,2'si", M.yillik("2026-01"), 34.2, 0.1);
t.gecsin("Ocak 2026 yıllık", "Ocak 2026'da yıllık artışı %" + v2(M.yillik("2026-01")) + "'ydı, Ekim 2026'da %" + v2(M.yillik("2026-10")));

/* 2 — Tek ev: yasal zincir bağımsız, yeni kiracı kirası endeks oranı. */
var tk = M.takvim();
var oranlar = tk.yenilemeler.map(function (r) { return r.oran; });
t.dogru("dört yenileme, ilk ikisi %25 sınırı", oranlar.length === 4 && tk.yenilemeler[0].sinir25 && tk.yenilemeler[1].sinir25 && !tk.yenilemeler[2].sinir25);
var zincir = 10000; oranlar.forEach(function (o) { zincir = S.kurus(zincir * (1 + o / 100)); });
var os = M.ornekSeri().seri, son = os[os.length - 1];
t.yakin("yasal kira bağımsız", son.yasal, zincir, 0.01);
t.yakin("yeni kiracı kirası = 10.000 × endeks oranı", son.piyasa, S.kurus(10000 * Y.aylar["2026-10"] / Y.aylar["2022-01"]), 0.01);
t.gecsin("yeni kiracı kirası", "yeni kiracıya " + v2(son.piyasa) + " TL'ye verilir; yasal azamiyle artan kira " + v2(son.yasal) + " TL");
t.gecsin("grafik açıklaması", "10.000 TL'den " + v2(son.piyasa) + " TL'ye çıktı");
var ok = M.kohort(M.ORNEK, "konut");
t.yakin("örnek oran = iki kiranın oranı (kuruş yuvarlaması)", ok.oran, son.yasal / son.piyasa, 1e-5);
t.gecsin("standfirst %29", "kiranın " + yuz(ok.oran) + "'unu ödüyor");
t.gecsin("katlar", "Kira başlangıçtan bu yana " + v2(ok.yasalKat) + " kat arttı, aynı evin yeni kiracı kirası " + v2(ok.piyasaKat) + " kat");
var oc = { 2023: KM.oran({ tarih: "2023-01-01", tur: "isyeri" }).tufe, 2024: KM.oran({ tarih: "2024-01-01", tur: "isyeri" }).tufe };
t.gecsin("sınıra takılan TÜFE", "Ocak 2023'te on iki aylık TÜFE ortalaması %" + v2(oc[2023]) + ", Ocak 2024'te %" + v2(oc[2024]));

/* 3 — Kohortlar. */
var ks = M.kohortlar("konut"), ilk = ks[0];
t.dogru("70 kohort, Ocak 2020 – Ekim 2025", ks.length === 70 && ilk.baslangic === "2020-01" && ks[69].baslangic === "2025-10");
t.gecsin("70 kiracı", "70 ayrı kiracı");
var yari = ks.filter(function (k) { return k.oran < 0.5; });
t.gecsin("yarısından az", "70 kiracının " + yari.length + "'ü bugün yeni kiracı kirasının yarısından azını ödüyor");
t.dogru("yarısından azının hepsi Ağustos 2023 öncesi", yari.every(function (k) { return k.baslangic < G.SINIR_SONRASI; }));
t.dogru("Temmuz 2022 öncesi hiçbiri %40'a ulaşmıyor", ks.filter(function (k) { return k.baslangic < "2022-07"; }).every(function (k) { return k.oran < 0.4; }));
var once = ks.filter(function (k) { return k.baslangic < G.SINIR_SONRASI; }).reduce(function (b, k) { return k.oran > b.oran ? k : b; });
t.gecsin("sınırdan önce en yüksek", "düşenlerin en yükseği " + yuz(once.oran) + ".");
/* Ağustos 2023 sınırı: ilk yenilemesi 1 Ağustos 2024, %25 sınırının (1 Temmuz 2024 dahil) dışında. */
t.dogru("Ağustos 2023'ün ilk yenilemesi sınır dışında", !KM.sinirUygulanir("2024-08-01", "konut") && KM.sinirUygulanir("2024-07-01", "konut"));
var ss = G.sinirSonrasi();
var aralik = yuz(ss.alt.oran) + " ile " + yuz(ss.ust.oran);
t.gecsin("kısa cevap aralığı", "Ağustos 2023 ve sonrasında taşındıysa " + aralik + " arası");
t.gecsin("metin aralığı", "yeni kiracı kirasının " + yuz(ss.alt.oran) + "'si ile " + yuz(ss.ust.oran) + "'u arasında");
t.gecsin("Ocak 2020", "Ocak 2020'de taşındıysa " + yuz(ilk.oran) + ", Ocak 2022'de taşındıysa " + yuz(ok.oran));
t.dogru("en düşük kohort Ocak 2020", M.enDusuk("konut").baslangic === "2020-01");
var bes = ks.filter(function (k) { return k.besYilDoldu; });
t.dogru("beş yılı dolanlar Ocak 2020 – Ekim 2021", bes.length === 22 && bes[21].baslangic === "2021-10");
t.gecsin("beş yılı dolmuş 22", "Beş yılı dolmuş " + bes.length + " kiracıdan");
t.gecsin("iş yeri", "Ocak 2022 başlangıcında " + yuz(ok.oran) + " yerine " + yuz(M.ocaklar()[2].isyeriOran));

/* 4 — Bugünkü hız: yasal üst sınır yeni kiracı kirası artışından yüksek. */
var ekim = KM.oran({ tarih: "2026-10-15", tur: "konut" });
t.dogru("Ekim yenilemesi Eylül verisi", ekim.veriAyi === "2026-09");
t.dogru("yasal sınır > yeni kiracı artışı", ekim.uygulanan > M.yillik("2026-10"));
t.gecsin("hızlar", "yenilenen kiraya en fazla %" + v2(ekim.uygulanan) + " artış yapılabiliyordu, yeni kiracı kirası bir yılda %" + v2(M.yillik("2026-10")) + " arttı");
t.gecsin("hızlar 2", "yeni kiracı kirası bir yılda %" + v2(M.yillik("2026-10")) + " arttı; aynı ay yenilenen kiraya uygulanabilecek en yüksek artış %" + v2(ekim.uygulanan) + "'du");
var yil = Math.log(1 / ok.oran) / Math.log((1 + ekim.uygulanan / 100) / (1 + M.yillik("2026-10") / 100));
t.gecsin("kapanma süresi", "Ocak 2022 kiracısının makası " + Math.round(yil) + " yılda kapanır");

/* 5 — Takvim: TBK m.344/3, 345, 347. */
t.dogru("beşinci yıl 1 Ocak 2027", tk.besYil === "2027-01-01");
t.dogru("TBK 345: otuz gün önce 2 Aralık 2026", tk.davaSon === "2026-12-02");
t.dogru("uzama sonu 2033, fesih 2034, bildirim Ekim 2033", tk.uzamaSonu === "2033-01-01" && tk.enErkenFesih === "2034-01-01" && tk.bildirimSon === "2033-10-01");
["1 Ocak 2027, beşinci yıl", "2 Aralık 2026, dava için kritik tarih", "1 Ocak 2033, on yıllık uzamanın sonu", "1 Ocak 2034, en erken sebepsiz fesih", "bildirim en geç 1 Ekim 2033"].forEach(function (s) { t.gecsin("takvim: " + s, s); });

/* 6 — SSS yapısal verisi görünen SSS ile aynı. */
(function () {
  var ld = JSON.parse(t.html.match(/<script type="application\/ld\+json">\s*(\{[\s\S]*?\})\s*<\/script>/)[1]);
  var faq = ld["@graph"].filter(function (n) { return n["@type"] === "FAQPage"; })[0].mainEntity;
  var gorunen = []; var re = /<details><summary>([^<]+)<\/summary><p>([\s\S]*?)<\/p><\/details>/g, m;
  while ((m = re.exec(t.html))) gorunen.push([m[1], m[2].replace(/<[^>]+>/g, "")]);
  t.dogru("SSS sayısı", faq.length === gorunen.length, faq.length + " ≠ " + gorunen.length);
  faq.forEach(function (q, i) {
    t.dogru("SSS " + (i + 1) + " aynı", gorunen[i] && q.name === gorunen[i][0] && q.acceptedAnswer.text === gorunen[i][1], q.name);
  });
})();

t.bitir("Ocak 2022 kiracısı " + yuz(ok.oran) + ".");
