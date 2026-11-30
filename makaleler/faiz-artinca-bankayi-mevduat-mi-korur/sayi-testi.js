#!/usr/bin/env node
/*
 * "Faiz artınca bankayı mevduat mı korur?" yazısının sayıları.
 * Hepsi imtiyaz.js'in eşitliklerinden; çalışmanın (zenodo.24446986) yayımlanmış
 * Tablo 1 değerleriyle de karşılaştırılır.
 *
 * Kullanım: node makaleler/faiz-artinca-bankayi-mevduat-mi-korur/sayi-testi.js
 */
"use strict";

var S = require("../../tools/makale-sayi.js");
var K = require("./imtiyaz.js");
var t = S.yazi(__dirname);

/* Bir ondalık, virgüllü, eksi tipografik. */
function b1(x) { return S.eksi((Math.round(x * 10) / 10).toFixed(1).replace(".", ",")); }
function b3(x) { return x.toFixed(3).replace(".", ","); }

/* --- Bilanço ve parametreler --- */
t.dogru("A = 100", K.A === 100);
t.dogru("M = 92, S = 50", K.M === 92 && K.S === 50);
t.yakin("ortalama süre 4,3", K.DA, 4.3, 1e-12);
t.gecsin("bilanço", "100 birimlik varlığı 10 birim nakit, 50 birim 7 yıl süreli menkul kıymet ve 40 birim 2 yıl süreli krediden oluşuyor; ortalama süre " + b1(K.DA) + " yıl");
t.gecsin("kaynaklar", K.KAYNAK.sigortali + " birim sigortalı, " + K.KAYNAK.sigortasiz + " birim sigortasız mevduat ve " + K.KAYNAK.ozkaynak + " birim özkaynak");
t.dogru("varlık = mevduat + özkaynak", K.A === K.M + K.KAYNAK.ozkaynak);
t.gecsin("parametreler", "mevduat faizi piyasa faizinin " + String(K.P.beta).replace(".", ",") + " katı (mevduat betası); mevduatı sürdürmenin yıllık maliyeti %" + K.P.c * 100 + "; mevduat tabanı yılda %" + K.P.delta * 100);
t.gecsin("başlangıç faizi", "piyasa faizi %" + K.P.r0 * 100 + " iken");
t.gecsin("7 yıl %7", "Düzeltilmiş süresi 7 yıl olan bir tahvilin değeri faiz 1 puan artınca yaklaşık %7 düşer");

/* --- Tablo 1 --- */
var TB = K.tablo();
TB.forEach(function (r) {
  t.gecsin("tablo satırı " + r.sok, r.sok + " puan " + [r.varlik, r.piyasaOzk, r.imtiyaz, r.ekonomik, r.sigortasizGiderse].map(b1).join(" ") + " " + (r.kritik == null ? "–" : b1(r.kritik)));
});
/* Çalışmanın yayımlanmış değerleri */
var YAYIN = { 0: [100.0, 8.0, -3.3, 4.7, 6.5, null], 1: [95.7, 3.7, 1.5, 5.2, 4.4, null], 2: [91.4, -0.6, 5.7, 5.1, 2.0, 82.3],
  3: [87.1, -4.9, 9.2, 4.3, -0.7, 43.0], 4: [82.8, -9.2, 12.3, 3.1, -3.6, 23.0] };
TB.forEach(function (r) {
  var y = YAYIN[r.sok], m = [r.varlik, r.piyasaOzk, r.imtiyaz, r.ekonomik, r.sigortasizGiderse, r.kritik];
  m.forEach(function (v, i) {
    t.dogru("çalışma Tablo 1 [" + r.sok + "," + i + "]", y[i] == null ? v == null : Math.abs(Math.round(v * 10) / 10 - y[i]) < 1e-9, String(v));
  });
});
var u = TB[3], iki = TB[2], dort = TB[4];
t.gecsin("standfirst", "özkaynağı piyasa değeriyle " + b1(u.piyasaOzk) + " birime indiriyor; mevduat bankada kalırsa bu koruma özkaynağı " + b1(u.ekonomik) + " birimde tutuyor");
t.gecsin("kısa cevap çekiliş", "sigortasız mevduatın tamamı çekilirse ekonomik özkaynak " + b1(u.sigortasizGiderse) + " birime düşüyor");
t.gecsin("kısa cevap eşikler", "2 puanlık şokta " + b1(iki.kritik) + ", 3 puanda " + b1(u.kritik) + ", 4 puanda " + b1(dort.kritik) + " birim");
t.gecsin("başlangıç imtiyazı", "imtiyaz " + b1(TB[0].imtiyaz) + " birim");
t.gecsin("varlık kaybı", "varlıklar " + b1(K.A - u.varlik) + " birim değer kaybediyor ve imtiyaz hariç özkaynak " + b1(u.piyasaOzk));
t.gecsin("imtiyaz 3 puan", "İmtiyaz " + b1(u.imtiyaz) + " birime çıktığı için ekonomik özkaynak " + b1(u.ekonomik) + " birimde kalıyor; başlangıçtaki " + b1(TB[0].ekonomik));
t.gecsin("çekiliş paragrafı", "çekilirse ekonomik özkaynak " + b1(u.sigortasizGiderse) + " birime düşer. 2 puanlık şokta aynı çekiliş özkaynağı " + b1(iki.sigortasizGiderse) + " birimde");
t.gecsin("eşik paragrafı", "2 puanda " + b1(iki.kritik) + " birim, yani sigortasız mevduatın tamamından fazla; 4 puanda " + b1(dort.kritik) + " birim");
t.dogru("2 puan eşiği > S, 4 puan eşiği < S/2", iki.kritik > K.S && dort.kritik < K.S / 2);
t.dogru("eşikte E = 0", Math.abs(K.E(K.rOf(3), u.kritik)) < 1e-9);

/* --- Beta duyarlılığı (yazıya özgü) --- */
K.betaTablosu(3).forEach(function (r) {
  var ad = b1(r.beta) + (r.beta === K.P.beta ? " (çalışmadaki)" : "");
  t.gecsin("beta satırı " + r.beta, ad + " " + [r.imtiyaz, r.ekonomik, r.sigortasizGiderse].map(b1).join(" "));
});
var bt = {}; K.betaTablosu(3).forEach(function (r) { bt[r.beta] = r; });
t.dogru("beta 0,4 satırı Tablo 1 ile aynı", Math.abs(bt[0.4].ekonomik - u.ekonomik) < 1e-12);
t.gecsin("beta 0,6", "imtiyaz " + b1(bt[0.4].imtiyaz) + " birimden " + b1(bt[0.6].imtiyaz) + " birime iniyor");
var b0 = K.sifirOzkaynakBeta(3), bi = K.sifirImtiyazBeta(3);
t.gecsin("eşik beta", "Eşik betası " + b3(b0));
t.gecsin("eşik beta yüzde", "artışın %" + S.yuzde(b0, 1) + "'ünden fazlasını");
t.gecsin("imtiyaz sıfır beta", "Yansıma %" + S.yuzde(bi, 0) + "'i geçince");
t.gecsin("imtiyaz sıfır beta 2", "Beta " + String(bi).replace(".", ",") + "'i geçince imtiyazın kendisi eksi");
t.dogru("eşik betada E = 0", Math.abs(K.E(K.rOf(3), 0, b0)) < 1e-9);
t.dogru("imtiyaz sıfırda f = 0", Math.abs(K.f(K.rOf(3), bi)) < 1e-12);
t.gecsin("eşik 2 ve 4", "2 puanlık şokta " + b3(K.sifirOzkaynakBeta(2)) + ", 4 puanlık şokta " + b3(K.sifirOzkaynakBeta(4)));
t.dogru("yüksek betada çekiliş özkaynağı artırır", bt[0.8].sigortasizGiderse > bt[0.8].ekonomik && bt[1].sigortasizGiderse > bt[1].ekonomik);
t.gecsin("SSS beta", "betası " + b3(b0) + "'ü geçince");

/* --- TMSF --- */
t.gecsin("TMSF sınırı", S.tam(K.TMSF_SINIR) + " TL'ye");

/* --- Meta ve JSON-LD --- */
t.dogru("description", t.html.indexOf("özkaynağı piyasa değeriyle " + b1(u.piyasaOzk) + "'a iniyor; mevduat kalırsa imtiyaz onu " + b1(u.ekonomik) + "'te tutuyor") > 0);
t.dogru("og:description", t.html.indexOf("varlıkları " + b1(K.A - u.varlik) + " birim değersizleştiriyor") > 0 && t.html.indexOf("çekilirse " + b1(u.sigortasizGiderse) + ". Mevduat betası " + b3(b0)) > 0);
t.dogru("og:image:alt beta", t.html.indexOf("0,6'da " + b1(bt[0.6].ekonomik) + ", 0,8'de " + b1(bt[0.8].ekonomik)) > 0);
t.dogru("DOI", t.html.indexOf("10.5281/zenodo.24446986") > 0);
t.bitir();
