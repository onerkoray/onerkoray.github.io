#!/usr/bin/env node
/*
 * "Konut pahalanınca kimin sepeti ağırlaşır?" yazısının sayıları.
 * Hepsi sepet.js'ten: TÜİK payları ve fiyat değişimleri orada, buradaki her
 * değer onlardan hesaplanır. Çalışma metninin (zenodo.23771234) yayımlanmış
 * Tablo 2 ve 3 sonuçlarıyla da karşılaştırılır.
 *
 * Kullanım: node makaleler/konut-pahalaninca-kimin-sepeti-agirlasir/sayi-testi.js
 */
"use strict";

var S = require("../../tools/makale-sayi.js");
var K = require("./sepet.js");
var t = S.yazi(__dirname);

/* Yüzde puan, iki ondalık, virgüllü; eksi tipografik. */
function v(x) { return S.eksi((Math.round(x * 100) / 100).toFixed(2).replace(".", ",")); }
function p1(x) { return (Math.round(x * 10) / 10).toFixed(1).replace(".", ","); }

var P24 = K.PAY[2024], P25 = K.PAY[2025];

/* --- Paylar: tablo satırları ve metindeki seçili paylar --- */
var ADLAR = { gida: "Gıda ve alkolsüz içecekler", konut: "Konut ve kira", ulastirma: "Ulaştırma" };
K.KALEMLER.forEach(function (k) {
  t.gecsin("pay satırı " + k, ADLAR[k] + " " + p1(P24.alt[k]) + " " + p1(P24.ust[k]) + " " + p1(P25.alt[k]) + " " + p1(P25.ust[k]));
});
var b24 = K.bilesim(2024), b25 = K.bilesim(2025);
t.gecsin("gıda+konut satırı", "Gıda ve konut toplamı " + p1(b24.alt.gidaKonut) + " " + p1(b24.ust.gidaKonut) + " " + p1(b25.alt.gidaKonut) + " " + p1(b25.ust.gidaKonut));
t.gecsin("diğer satırı", "Diğer kalemler " + p1(b24.alt.diger) + " " + p1(b24.ust.diger) + " " + p1(b25.alt.diger) + " " + p1(b25.ust.diger));
t.gecsin("standfirst konut payı", "tüketiminin %" + p1(P25.alt.konut) + "'sini konut ve kiraya ayırdı; bir yıl önce bu pay %" + p1(P24.alt.konut) + "'ydi");
t.gecsin("üst konut payı", "En yüksek gelirli %20'de pay %" + p1(P25.ust.konut));
t.gecsin("kısa cevap paylar", "%" + p1(P25.alt.konut) + "'sini konuta, %" + p1(P25.alt.gida) + "'sini gıdaya ayırıyor. En yüksek gelirli %20'de bu paylar %" + p1(P25.ust.konut) + " ve %" + p1(P25.ust.gida));
t.gecsin("konut payı artışı", "alt grupta " + p1(P25.alt.konut - P24.alt.konut) + " puan, üst grupta " + p1(P25.ust.konut - P24.ust.konut) + " puan arttı");
t.gecsin("Türkiye konut", "%" + p1(P24.turkiye.konut) + "'dan %" + p1(P25.turkiye.konut) + "'e");
t.dogru("Türkiye'de konut en büyük kalem (2025)", P25.turkiye.konut > P25.turkiye.ulastirma && P25.turkiye.konut > P25.turkiye.gida);
t.gecsin("gıda payı düşüşü", "alt grupta " + p1(P24.alt.gida - P25.alt.gida) + ", üst grupta " + p1(P24.ust.gida - P25.ust.gida) + " puan");
t.gecsin("konut farkı", p1(b24.farkKonut) + " puandan " + p1(b25.farkKonut) + " puana");
t.gecsin("gıda farkı", "gıda payı farkı " + p1(b24.farkGida) + " puandan " + p1(b25.farkGida) + " puana daraldı");
t.gecsin("toplam fark", "gıda ve konut farkı " + p1(b24.farkGidaKonut) + " puandan " + p1(b25.farkGidaKonut) + " puana");
t.gecsin("üst ulaştırma dörtte bir", "dörtte birini ulaştırmaya");
t.dogru("dörtte bir ≈ %25", Math.abs(P25.ust.ulastirma - 25) < 0.5);
t.gecsin("SSS ulaştırma payları", "%" + p1(P25.ust.ulastirma) + "'ını ulaştırmaya ayırıyor, en düşük gelirli %20 ise %" + p1(P25.alt.ulastirma));

/* --- %10 senaryoları --- */
var ST = K.sokTablosu();
ST.forEach(function (r) {
  t.gecsin("şok satırı " + r.ad, r.ad + " " + [r.y2024.alt, r.y2024.ust, r.y2024.fark, r.y2025.alt, r.y2025.ust, r.y2025.fark].map(v).join(" "));
});
var sk = {}; ST.forEach(function (r) { sk[r.ad] = r; });
var ko = sk["Konut"], gi = sk["Gıda"], ul = sk["Ulaştırma"];
/* Çalışma metninin yayımlanmış Tablo 2 değerleri: modül onları üretmeli. */
t.yakin("Tablo 2 konut 2025 fark", ko.y2025.fark, 1.30);
t.yakin("Tablo 2 konut 2024 fark", ko.y2024.fark, 1.11);
t.yakin("Tablo 2 üç kalem 2025 fark", sk["Üç kalem birlikte"].y2025.fark, 1.34);
t.gecsin("standfirst etki", "alt grubun sepetini %" + v(ko.y2025.alt) + ", üst grubunkini %" + v(ko.y2025.ust) + " pahalandırır. Fark " + v(ko.y2025.fark) + " puan; 2024 paylarıyla " + v(ko.y2024.fark) + " puandı");
t.gecsin("kısa cevap konut", "Konutta %10'luk artış alt grubun sepetini %" + v(ko.y2025.alt) + ", üst grubunkini %" + v(ko.y2025.ust) + " artırır");
t.gecsin("kısa cevap gıda", "Gıdada %" + v(gi.y2025.alt) + " ve %" + v(gi.y2025.ust));
t.gecsin("kısa cevap ulaştırma", "Ulaştırmada ise tersi: %" + v(ul.y2025.alt) + " ve %" + v(ul.y2025.ust));
t.gecsin("örnek çarpım", "Konut payı %" + p1(P25.alt.konut) + " olan bir grupta %10'luk konut artışı sepeti " + v(P25.alt.konut * K.SOK) + " puan");
t.gecsin("bileşim etkisi konut", "konut şokunun farkını " + v(ko.y2025.fark - ko.y2024.fark) + " puan büyüttü");
t.gecsin("bileşim etkisi gıda", "gıda şokununkini " + v(gi.y2024.fark - gi.y2025.fark) + " puan küçülttü");
t.gecsin("SSS etki", "2025 paylarıyla %" + v(ko.y2025.alt) + "; en yüksek gelirli %20 için %" + v(ko.y2025.ust) + ". Aradaki fark " + v(ko.y2025.fark) + " puan, 2024 paylarıyla " + v(ko.y2024.fark));
t.gecsin("SSS ulaştırma etki", "üst grubun sepetini %" + v(ul.y2025.ust) + ", alt grubunkini %" + v(ul.y2025.alt));

/* Ulaştırma eşiği */
t.gecsin("eşik 2025", "ulaştırma %" + v(K.ulastirmaEsigi(2025) * 100) + "'den");
t.gecsin("eşik 2024", "bu eşik %" + v(K.ulastirmaEsigi(2024) * 100) + "'du");
t.dogru("eşikte üç kalem farkı sıfır", Math.abs(K.etki(2025, "alt", { gida: 0.1, konut: 0.1, ulastirma: K.ulastirmaEsigi(2025) }) -
  K.etki(2025, "ust", { gida: 0.1, konut: 0.1, ulastirma: K.ulastirmaEsigi(2025) })) < 1e-9);

/* --- Gerçek fiyatlarla katkı --- */
var KT = K.katkilar();
[KT.onceki, KT.guncel].forEach(function (r) {
  r.satirlar.forEach(function (s) {
    t.gecsin("katkı " + r.donem + " " + s.kalem, s.ad + " %" + v(s.artis) + " " + v(s.alt) + " " + v(s.ust) + " " + v(s.fark));
  });
  t.gecsin("katkı toplam " + r.donem, "Üç kalem — " + v(r.alt) + " " + v(r.ust) + " " + v(r.fark));
  t.gecsin("genel TÜFE " + r.donem, "(genel TÜFE %" + v(K.FIYAT[r.donem].genel) + ")");
});
t.yakin("Tablo 3 (çalışma) fark", KT.onceki.fark, 5.78);
t.yakin("Tablo 3 (çalışma) alt", KT.onceki.alt, 27.90);
t.gecsin("kısa cevap güncel", "alt grupta " + v(KT.guncel.alt) + ", üst grupta " + v(KT.guncel.ust) + " puan. Fark " + v(KT.guncel.fark) + " puan; 2025 için aynı hesap " + v(KT.onceki.fark) + " puan");
t.gecsin("daralma", "fark " + v(KT.onceki.fark) + " puandan " + v(KT.guncel.fark) + " puana indi");
t.dogru("fark gerçekten daraldı", KT.guncel.fark < KT.onceki.fark);
var F1 = K.FIYAT["2025-12"], F2 = K.FIYAT["2026-10"];
t.gecsin("konut yavaşladı", "yıllık konut artışı %" + v(F1.konut) + "'ten %" + v(F2.konut) + "'e yavaşladı, ulaştırma %" + v(F1.ulastirma) + "'ten %" + v(F2.ulastirma) + "'a hızlandı");
t.dogru("konut yavaşladı, ulaştırma hızlandı", F2.konut < F1.konut && F2.ulastirma > F1.ulastirma);
function satir(r, k) { return r.satirlar.filter(function (s) { return s.kalem === k; })[0]; }
t.gecsin("ulaştırma katkısı büyüdü", "katkısı " + v(satir(KT.onceki, "ulastirma").fark) + "'dan " + v(satir(KT.guncel, "ulastirma").fark) + " puana büyüdü");
t.gecsin("konut katkısı küçüldü", "katkısı " + v(satir(KT.onceki, "konut").fark) + "'dan " + v(satir(KT.guncel, "konut").fark) + "'e küçüldü");
t.gecsin("kapsam dışı paylar", "alt grupta tüketimin %" + p1(b25.alt.diger) + "'i, üst grupta %" + p1(b25.ust.diger) + "'u");

/* --- İzafi kira örneği --- */
var IZ = K.izafiOrnek();
t.gecsin("izafi değer", "değeri " + S.tam(IZ.deger) + " TL olan iki hane");
t.gecsin("izafi artış", "ikisinde de " + S.tam(IZ.artis) + " TL yükselir");
t.gecsin("pay ≠ kira", "Alt grubun %" + p1(P25.alt.konut) + "'lik konut payı, gelirinin %" + p1(P25.alt.konut) + "'sinin kiraya gittiği");

/* --- Kaynak bülten numaraları ve tarihler --- */
[P24, P25].forEach(function (p) { t.gecsin("bülten " + p.bulten, "Haber Bülteni No. " + p.bulten + ", " + p.tarih); });
[F1, F2].forEach(function (f) { t.gecsin("bülten " + f.bulten, "Haber Bülteni No. " + f.bulten + ", " + f.tarih); });

/* --- Meta ve SSS JSON-LD aynı sayıları taşır --- */
t.dogru("description", t.html.indexOf("sepetini %" + v(ko.y2025.alt) + ", en yüksek gelirlininkini %" + v(ko.y2025.ust) + " artırır") > 0);
t.dogru("og:description", t.html.indexOf("%" + p1(P24.alt.konut) + "'den %" + p1(P25.alt.konut) + "'ye çıktı") > 0 && t.html.indexOf(v(ko.y2025.fark) + " puan daha fazla") > 0);
t.dogru("SSS JSON-LD", t.html.indexOf("\"text\": \"Tüketilen miktarlar ve diğer fiyatlar sabitken 2025 paylarıyla %" + v(ko.y2025.alt)) > 0);
t.dogru("DOI", t.html.indexOf("10.5281/zenodo.23771234") > 0);
t.bitir();
