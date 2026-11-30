#!/usr/bin/env node
/*
 * "TMS 29 borç oranını nasıl değiştirir?" yazısının sayıları.
 * Hepsi kaldirac.js'ten (katsayılar sitenin TÜFE endeksinden); çalışmanın
 * (zenodo.22972368) Tablo 1 değerleriyle de karşılaştırılır.
 *
 * Kullanım: node makaleler/tms-29-borc-oranini-nasil-degistirir/sayi-testi.js
 */
"use strict";

var S = require("../../tools/makale-sayi.js");
var K = require("./kaldirac.js");
var t = S.yazi(__dirname);

function v2(x) { return x.toFixed(2).replace(".", ","); }

/* --- Çalışmanın Tablo 1'i --- */
var O = K.ornek(), T = O.tarihi, D = O.duzeltilmis;
t.yakin("katsayı 2,50", D.katsayi, 2.5, 1e-12);
t.dogru("çalışma: 1.500 / 1.900 / 1.400", D.mdv === 1500 && D.toplam === 1900 && D.ozkaynak === 1400);
t.yakin("çalışma: borç/varlık 0,26", Math.round(D.borcVarlik * 100) / 100, 0.26, 1e-9);
t.yakin("çalışma: borç/özkaynak 0,36", Math.round(D.borcOzkaynak * 100) / 100, 0.36, 1e-9);
t.gecsin("satır mdv", "Maddi duran varlıklar " + S.tam(T.mdv) + " × " + v2(D.katsayi) + " " + S.tam(D.mdv));
t.gecsin("satır parasal", "Nakit ve alacaklar " + K.FIRMA.parasalVarlik + " düzeltilmez " + K.FIRMA.parasalVarlik);
t.gecsin("satır toplam", "Toplam varlıklar " + S.tam(T.toplam) + " – " + S.tam(D.toplam));
t.gecsin("satır borç", "Borçlar " + K.FIRMA.borc + " düzeltilmez " + K.FIRMA.borc);
t.gecsin("satır özkaynak", "Özkaynak " + S.tam(T.ozkaynak) + " – " + S.tam(D.ozkaynak));
t.gecsin("satır borç/varlık", "Borç / toplam varlık " + v2(T.borcVarlik) + " – " + v2(D.borcVarlik));
t.gecsin("satır borç/özkaynak", "Borç / özkaynak " + v2(T.borcOzkaynak) + " – " + v2(D.borcOzkaynak));
t.gecsin("birikimli %150", "birikimli enflasyon %" + Math.round(O.birikimli * 100));
t.gecsin("standfirst örnek", "borç/varlık oranı 0,50'den 0,26'ya");
t.gecsin("kısa cevap örnek", "Çalışmanın örneğinde katsayı " + v2(D.katsayi) + ": borç/varlık " + v2(T.borcVarlik) + "'den " + v2(D.borcVarlik) + "'ya, borç/özkaynak " + v2(T.borcOzkaynak) + "'den " + v2(D.borcOzkaynak));
t.dogru("net parasal borç pozisyonu", K.FIRMA.borc > K.FIRMA.parasalVarlik);

/* --- Alım yılına göre (yazıya özgü) --- */
var YT = K.yilTablosu();
YT.forEach(function (r) {
  t.gecsin("yıl satırı " + r.yil, r.yil + " " + v2(r.katsayi) + " " + S.tam(r.toplam) + " " + v2(r.borcVarlik) + " " + v2(r.borcOzkaynak));
});
var y = {}; YT.forEach(function (r) { y[r.yil] = r; });
/* TÜİK geçmişi revize etmez: katsayılar sabit kalmalı. */
t.yakin("2013 katsayısı sabit", y[2013].katsayi, 8.116, 0.001);
t.yakin("2022 katsayısı sabit", y[2022].katsayi, 1.648, 0.001);
t.gecsin("standfirst yıl", "Aralık 2013'te alınmışsa TÜFE ile Aralık 2023 katsayısı " + v2(y[2013].katsayi) + " ve oran " + v2(y[2013].borcVarlik) + "'a düşüyor; Aralık 2022'de alınmışsa " + v2(y[2022].katsayi) + " ve oran " + v2(y[2022].borcVarlik));
t.gecsin("kısa cevap iki firma", "Aralık 2013'te alanın borç/varlık oranı düzeltme sonrası " + v2(y[2013].borcVarlik) + ", Aralık 2022'de alanınki " + v2(y[2022].borcVarlik));
var IF = K.ikiFirma();
t.dogru("yaklaşık dört kat", Math.abs(IF.yeni.borcVarlik / IF.eski.borcVarlik - 4) < 0.3, String(IF.yeni.borcVarlik / IF.eski.borcVarlik));
t.gecsin("2021 yakın", "Aralık 2021'de alınmış bir varlığın katsayısına (" + v2(y[2021].katsayi) + ") yakın");
t.dogru("2,50 en yakın 2021", Math.abs(y[2021].katsayi - 2.5) < Math.abs(y[2022].katsayi - 2.5) && Math.abs(y[2021].katsayi - 2.5) < Math.abs(y[2020].katsayi - 2.5));
t.dogru("on yıllık varlıkta katsayı 8'i geçiyor", y[2013].katsayi > 8 && y[2013].borcVarlik < 0.1);
t.gecsin("SSS katsayılar", "Aralık 2013'te alınmış bir varlığın katsayısı " + v2(y[2013].katsayi) + ", Aralık 2018'de alınmışınki " + v2(y[2018].katsayi) + ", Aralık 2022'de alınmışınki " + v2(y[2022].katsayi));

/* --- Meta --- */
t.dogru("description", t.html.indexOf("TÜFE katsayısı " + v2(y[2013].katsayi) + ", oran " + v2(y[2013].borcVarlik)) > 0);
t.dogru("og:image:alt", t.html.indexOf("Aralık 2013 alımında " + v2(y[2013].borcVarlik) + ", " +
  [2018, 2020, 2021, 2022].map(function (k) { return k + "'de " + v2(y[k].borcVarlik); }).join(", ")) > 0);
t.dogru("DOI", t.html.indexOf("10.5281/zenodo.22972368") > 0);
t.bitir();
