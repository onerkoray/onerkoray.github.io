#!/usr/bin/env node
/*
 * Yargı giderleri çekirdeği — doğrulama.
 *   node finans/yargi-gideri-test.js
 *
 * Beklenen değerler çekirdekten değil dış kaynaktan ya da elle hesaptan:
 *   - AAÜT'nin kendi iç tutarlılığı: 78.125 × %16 = 12.500; 62.500 × %16 = 10.000;
 *     dokuz dilimin toplamı 24.800.000 (2025-2026: 56.250, 50.000, 18.600.000).
 *   - İstanbul Anadolu 11. Asliye Ticaret Mahkemesi, 25.11.2025: kabul edilen
 *     38.055,40 TL için 2.599,56 TL karar ve ilam harcı.
 *   - Yargıtay 3. HD 2025/5307 E., 2026/2209 K.: manevi tazminatın reddedilen
 *     kısmı için davalı lehine vekâlet ücreti yok; arabuluculuk toplantısına
 *     katılmayan taraf lehine ücretin yarısı.
 *   - TBB'nin ilan ettiği 2026 vekâlet pulu: 164 TL.
 */
"use strict";
var Y = require("./yargi-gideri.js");

var gecen = 0, kalan = 0;
function esit(ad, a, b, tol) {
  var ok = typeof b === "number" ? a !== null && Math.abs(a - b) <= (tol || 0.005) : a === b;
  if (ok) { gecen++; console.log("  ✓ " + ad); }
  else { kalan++; console.log("  ✗ " + ad + "  → " + a + " (beklenen " + b + ")"); }
}
function dogru(ad, x) { esit(ad, !!x, true); }
function hata(ad, f, desen) { var m = ""; try { f(); } catch (e) { m = e.message; } esit(ad, desen.test(m), true); }
function baslik(s) { console.log("\n" + s); }

baslik("Tarifelerin iç tutarlılığı");
var t26 = Y.tarife("2026-11-03"), t25 = Y.tarife("2026-11-02");
esit("3 Kasım 2026'da yeni tarife", t26.ad, "2026-2027 tarifesi");
esit("2 Kasım 2026'da önceki tarife", t25.ad, "2025-2026 tarifesi");
hata("4 Kasım 2025'ten önceki karar hesaplanmaz", function () { Y.tarife("2025-11-03"); }, /4 Kasım 2025/);
function toplam(t) { return t.dilimler.slice(0, -1).reduce(function (a, d) { return a + d[0]; }, 0); }
esit("dokuz dilim 24.800.000", toplam(t26), 24800000);
esit("önceki tarifede 18.600.000", toplam(t25), 18600000);
[t26, t25].forEach(function (t) {
  esit(t.ad + ": icra eşiği × %16 = maktu", Y.nispi(t.icraEsik, t).ucret, t.maktu.icra);
  esit(t.ad + ": arabuluculuk eşiği × %16 = maktu", Y.nispi(t.arabuluculukEsik, t).ucret, t.arabuluculukYok);
});
esit("vekâlet pulu 2026: 104 × 1,5 × 1,05 → 164", Y.vekaletPulu(), 164);

baslik("Üçüncü kısım, elle hesap");
esit("1.000.000: 128.000 + 30.000", Y.nispi(1000000, t26).ucret, 158000);
esit("3.000.000: 128.000 + 120.000 + 196.000", Y.nispi(3000000, t26).ucret, 444000);
esit("30.000.000", Y.nispi(30000000, t26).ucret, 128000 + 120000 + 224000 + 208000 + 264000 + 256000 + 200000 + 144000 + 112000 + 52000);
esit("1.000.000, önceki tarife: 96.000 + 60.000", Y.nispi(1000000, t25).ucret, 156000);

baslik("Karşı vekâlet ücreti (m.9, 10, 13, 17)");
function v(o) { return Y.vekalet(Object.assign({ mahkeme: "asliye", tarih: "2026-12-15" }, o)); }
var a = v({ tur: "alacak", istenen: 1000000, kabul: 600000 });
esit("alacak 1 milyon, 600 bin kabul: davacı lehine %16", a.davaci.ucret, 96000);
esit("reddedilen 400 bin: davalı lehine 64.000", a.davali.ucret, 64000);
a = v({ tur: "alacak", istenen: 1000000, kabul: 0 });
esit("alacak tam ret: nispi, 158.000", a.davali.ucret, 158000);
a = v({ tur: "maddi", istenen: 1000000, kabul: 0 });
esit("maddi tazminat tam ret: maktu, 62.000 (13/4)", a.davali.ucret, 62000);
a = v({ tur: "maddi", istenen: 1000000, kabul: 100000 });
esit("maddi tazminat 100 bin kabul: davacı maktu tabanda 62.000", a.davaci.ucret, 62000);
esit("maddi kısmi ret davacınınkini geçemez (13/3)", a.davali.ucret, 62000);
a = v({ tur: "alacak", istenen: 1000000, kabul: 100000 });
esit("aynı dosya alacak olsaydı davalı lehine 143.000", a.davali.ucret, 143000);
a = v({ tur: "alacak", istenen: 30000, kabul: 30000 });
esit("ücret kabul edilen miktarı geçemez (13/2)", a.davaci.ucret, 30000);
a = v({ tur: "manevi", istenen: 300000, kabul: 25000 });
esit("Yargıtay 3. HD 2026/2209: manevi kısmi ret, davalı lehine 0", a.davali.ucret, 0);
esit("manevi kabul 25.000: miktarla sınırlı", a.davaci.ucret, 25000);
a = v({ tur: "manevi", istenen: 300000, kabul: 25000, tarih: "2025-12-01" });
esit("AYM iptalinden önceki karar: davacınınkiyle sınırlı karşı ücret", a.davali.ucret, 25000);
a = v({ tur: "manevi", istenen: 300000, kabul: 0 });
esit("manevi tam ret: maktu", a.davali.ucret, 62000);
a = v({ tur: "nafaka", istenen: 120000, kabul: 60000 });
esit("nafakada taban maktu (m.9)", a.davaci.ucret, 62000);
esit("nafakada reddedilen kısma ücret yok", a.davali.ucret, 0);
a = v({ tur: "tahliye", istenen: 360000, kabul: 360000, mahkeme: "sulh" });
esit("tahliye: yıllık kira 360 bin × %16", a.davaci.ucret, 57600);
a = v({ tur: "tahliye", istenen: 120000, kabul: 120000, mahkeme: "sulh" });
esit("tahliye tabanı sulh maktu 40.000", a.davaci.ucret, 40000);
hata("tahliyede kısmi kabul reddedilir", function () { v({ tur: "tahliye", istenen: 100, kabul: 50 }); }, /kısmi/);
a = v({ tur: "alacak", istenen: 1000000, kabul: 0, usulden: true });
esit("husumet ya da dava şartından ret: maktuyu geçemez (7/2)", a.davali.ucret, 62000);
a = v({ tur: "alacak", istenen: 200000, kabul: 0, usulden: true });
esit("küçük davada usulden ret: nispi 32.000, taban yok", a.davali.ucret, 32000);
a = v({ tur: "alacak", istenen: 1000000, kabul: 0, erken: true });
esit("ön incelemeden önce feragat: yarısı (m.6)", a.davali.ucret, 79000);
a = v({ tur: "alacak", istenen: 1000000, kabul: 600000, katilmayan: "davali" });
esit("arabuluculuğa katılmayan davalı lehine yarısı", a.davali.ucret, 32000);
esit("davacınınki değişmez", a.davaci.ucret, 96000);
a = v({ tur: "maktu", kabul: true });
esit("maktu dava: 62.000", a.davaci.ucret, 62000);
a = v({ tur: "alacak", istenen: 5000000, kabul: 1000000, mahkeme: "vergi", durusmali: true });
esit("vergi mahkemesi hep maktu", a.davaci.ucret, 52000);
a = v({ tur: "maddi", istenen: 1000000, kabul: 600000, mahkeme: "sigorta" });
esit("sigorta tahkim: ret için beşte bir", a.davali.ucret, 64000 / 5);
hata("kabul dava değerini aşamaz", function () { v({ tur: "alacak", istenen: 10, kabul: 11 }); }, /büyük olamaz/);

baslik("Seri dava (m.22)");
esit("10 dosya tam", Y.seriCarpan(10), 10);
esit("50 dosya: 10 + 40 × %50", Y.seriCarpan(50), 30);
esit("100 dosya: 30 + 50 × %40", Y.seriCarpan(100), 50);
esit("120 dosya: 50 + 20 × %25", Y.seriCarpan(120), 55);

baslik("İcra vekâlet ücreti (m.11)");
function iv(o) { return Y.icraVekalet(Object.assign({ tarih: "2026-12-15" }, o)).ucret; }
esit("50.000: maktu 12.500", iv({ asil: 50000 }), 12500);
esit("süresinde öderse dörtte üçü: 9.375", iv({ asil: 50000, surede: true }), 9375);
esit("8.000: miktarı geçemez", iv({ asil: 8000 }), 8000);
esit("78.125 sınırında süreksizlik yok", iv({ asil: 78126 }), 12500.16);
esit("200.000: %16", iv({ asil: 200000 }), 32000);
esit("2025-2026'da kapak asıl alacak, faiz hariç", iv({ asil: 5000, islemis: 1000, tarih: "2026-05-01" }), 5000);
esit("2026-2027'de takipte kesinleşen miktar", iv({ asil: 5000, islemis: 1000 }), 6000);

baslik("Arabuluculuk (m.16)");
function ar(o) { return Y.arabuluculuk(Object.assign({ tarih: "2026-12-15" }, o)).ucret; }
esit("anlaşma 100.000: 16.000 × 1,25", ar({ tutar: 100000, anlasma: true }), 20000);
esit("anlaşma 40.000: 10.000 × 1,25", ar({ tutar: 40000, anlasma: true }), 12500);
esit("anlaşma 9.000: asıl alacağı geçemez", ar({ tutar: 9000, anlasma: true }), 9000);
esit("anlaşamama: 10.000", ar({ tutar: 100000 }), 10000);
esit("parasal olmayan anlaşma, asliye: 62.000 × 1,25", ar({ parasiz: true, anlasma: true, mahkeme: "asliye" }), 77500);

baslik("Dava açılışı");
function d(o) { return Y.davaAcilis(Object.assign({ mahkeme: "asliye", tur: "alacak", deger: 500000, vekil: true }, o)); }
var x = d({});
esit("500.000: peşin 8.538,75", x.kalemler.pesin, 8538.75);
esit("başvurma + peşin 9.270,75", x.kalemler.basvurma + x.kalemler.pesin, 9270.75);
esit("iki taraf gider avansı 10 × 300 + 530", x.kalemler.avans, 3530);
esit("dört taraf 6.530", d({ davali: 3 }).kalemler.avans, 6530);
esit("toplam", x.toplam, 732 + 8538.75 + 104 + 164 + 3530);
x = d({ tur: "maddi", cismani: true, deger: 1000000 });
esit("ölüm ya da yaralanma: yirmide bir, 3.415,50", x.kalemler.pesin, 3415.5);
x = d({ deger: 10000 });
esit("küçük davada peşin harç tabanı 732", x.kalemler.pesin, 732); dogru("taban bayrağı", x.pesinTaban);
esit("tabanın bittiği değer: 42.863 TL", Math.ceil(732 * 4 / 0.06831), 42864, 1);
esit("sulh başvurma 335,20", d({ mahkeme: "sulh" }).kalemler.basvurma, 335.2);
x = d({ mahkeme: "tuketici", tuketici: true });
esit("tüketici harçtan muaf, avans yatırır", x.toplam, 3530 + 164);
x = d({ icraPesin: 2500 });
esit("itirazın iptali: icrada ödenen peşin harç mahsup (m.29)", x.kalemler.pesin, 6038.75);
x = d({ tur: "nafaka", deger: 120000 });
esit("nafaka binde 11,38: 1.365,60 harç, peşin tabanda", x.kararTam, 1365.6);
x = d({ tur: "maktu" });
esit("maktu dava peşin 732", x.kalemler.pesin, 732);

baslik("Dava sonu");
x = d({ deger: 38055.40 });
esit("İst. Anadolu 11. ATM: karar harcı 2.599,56", x.kararTam, 2599.56);
x = d({ deger: 500000 });
var s = Y.davaSonu(x, { sonuc: "karar", kabul: 500000, tarih: "2026-12-15" });
esit("tam kabul: karar harcı 34.155", s.karar, 34155);
esit("bakiye 25.616,25", s.bakiye, 25616.25);
esit("davacıya yalnız pul kalır", s.davaci, 164);
s = Y.davaSonu(x, { sonuc: "karar", kabul: 0, tarih: "2026-12-15" });
esit("tam ret: maktu 732 harç", s.karar, 732); esit("peşinin fazlası iade (m.31)", s.iade, 7806.75);
esit("tam ret: karşı vekâlet 80.000", s.vekaletDavali, 80000); esit("davalı bir şey ödemez", s.davali, 0);
s = Y.davaSonu(x, { sonuc: "karar", kabul: 300000, tarih: "2026-12-15" });
esit("%60 kabul: gider %60 davalıda", s.giderDavali, s.gider * 0.6);
function denk(s) { return Math.abs(s.davaci + s.davali - (s.karar + s.gider + s.vekaletDavaci + s.vekaletDavali + s.pul)) < 0.02; }
[0, 0.1, 0.37, 0.5, 0.99, 1].forEach(function (o) {
  ["alacak", "maddi", "manevi", "nafaka"].forEach(function (tr) {
    var q = d({ tur: tr, kesif: true, tedbir: true, bilirkisi: 9000 });
    dogru("toplam denk: " + tr + " %" + o * 100, denk(Y.davaSonu(q, { sonuc: "karar", kabul: 500000 * o, tarih: "2026-12-15" })));
  });
});
s = Y.davaSonu(x, { sonuc: "feragat", asama: "on", tarih: "2026-12-15" });
esit("ilk celseye kadar feragat: 732 / 3", s.karar, 244); esit("karşı vekâletin yarısı", s.vekaletDavali, 40000);
s = Y.davaSonu(x, { sonuc: "feragat", asama: "sonra", tarih: "2026-12-15" });
esit("sonraki feragat: üçte iki", s.karar, 488); esit("karşı vekâletin tamamı", s.vekaletDavali, 80000);
s = Y.davaSonu(x, { sonuc: "kabul", asama: "ilk", tarih: "2026-12-15" });
esit("ilk celsede davayı kabul: 34.155 / 3", s.karar, 11385);
s = Y.davaSonu(d({ tur: "manevi" }), { sonuc: "karar", kabul: 100000, tarih: "2026-12-15" });
esit("manevi kısmi ret: giderin tamamı davalıda", s.giderDavaci, 0); dogru("iptal bayrağı", s.maneviIptal);
s = Y.davaSonu(d({ mahkeme: "tuketici", tuketici: true }), { sonuc: "karar", kabul: 0, tarih: "2026-12-15" });
esit("kaybeden tüketiciden karar harcı yok", s.karar, 0);

baslik("İcra");
function ic(o) { return Y.icra(Object.assign({ tur: "ilamsiz", asil: 150000, vekil: true, tarih: "2026-12-15" }, o)); }
function as(r, id) { return r.asamalar.filter(function (y) { return y.id === id; })[0]; }
var r = ic({});
esit("açılış: 732 + 750 + 104 + 164 + 300", r.acilis.toplam, 2050);
esit("hacizden önce tahsil harcı 6.825", as(r, "hacizOnce").tahsil, 6825);
esit("hacizden sonra iki katı", as(r, "hacizSonra").tahsil, 13650);
esit("satışla %11,38", as(r, "satis").tahsil, 17070);
esit("maaş haczinde %4,55", as(r, "maas").tahsil, 6825);
esit("cezaevi harcı 3.000, alacaklıdan", as(r, "hacizOnce").cezaevi, 3000);
esit("süresinde: vekâlet 24.000 × 3/4", as(r, "surede").vekalet, 18000);
esit("borçlu süresinde toplam", as(r, "surede").borclu, 150000 + 732 + 104 + 300 + 18000 + 6825);
esit("vazgeçmede yarısı (m.23)", as(r, "hacizSonra").vazgecme, 6825);
esit("satıştan sonra vazgeçmede tam", as(r, "satis").vazgecme, 17070);
r = ic({ tur: "ilamli" });
esit("ilamlı takipte peşin harç yok", r.acilis.pesin, 0);
r = ic({ tur: "ilamli", isci: true });
esit("işçi alacağı ilamı: açılışta harç yok (m.33)", r.acilis.toplam, 300 + 164);
esit("harç yine borçludan", as(r, "surede").masraf, 732 + 104 + 300);
r = ic({ islemis: 10000, faizOran: 24, gun: 365 });
esit("takip sonrası faiz yalnız asıl alacağa", r.faiz, 36000);
esit("tahsil harcı takip sonrası faizi saymaz (m.20)", as(r, "hacizOnce").tahsil, 7280);
r = ic({ islem: 2, diger: 5000 });
esit("dış işlem harcı satış aşamasında", as(r, "satis").masraf, 732 + 104 + 300 + 3437.6 + 5000);
esit("konut finansmanında dörtte biri", as(ic({ konut: true }), "satis").tahsil, 4267.5);
esit("kambiyo ödeme süresi 10 gün", ic({ tur: "kambiyo" }).sure, 10);

baslik("Kanuni faiz (3095 m.1)");
var f = Y.faizHesap(100000, "2026-07-30", "2026-07-31");
esit("31 Temmuz 2026'nın bir günü %31", f.faiz, 100000 * 0.31 / 365);
f = Y.faizHesap(365000, "2026-07-20", "2026-08-10");
esit("10 gün %24 + 11 gün %31", f.faiz, 10 * 240 + 11 * 310); esit("21 gün", f.gun, 21);
f = Y.faizHesap(365000, "2024-05-30", "2024-06-02");
esit("1 gün %9 + 2 gün %24", f.faiz, 90 + 480);
esit("kendi oranı: %39,75, 365 gün", Y.faizHesap(100000, "2026-01-01", "2027-01-01", 39.75).faiz, 39750);
dogru("2027'ye taşan kanuni faiz tahmini", Y.faizHesap(1, "2026-12-01", "2027-01-02").tahmini);
hata("ödeme takipten önce olamaz", function () { Y.faizHesap(1, "2026-12-02", "2026-12-01"); }, /önce/);
esit("icra hazır faizi kullanır", ic({ faiz: 1234.5 }).faiz, 1234.5);

console.log("\n" + gecen + " geçti, " + kalan + " başarısız");
process.exit(kalan ? 1 : 0);
