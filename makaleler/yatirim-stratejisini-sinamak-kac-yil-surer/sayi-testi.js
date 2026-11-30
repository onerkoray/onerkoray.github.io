#!/usr/bin/env node
/*
 * "Bir yatırım stratejisini sınamak kaç yıl sürer?" yazısının sayıları.
 * Hepsi guc.js'ten; çalışmanın (zenodo.24446973) Tablo 1 ve 2 değerleriyle de
 * karşılaştırılır.
 *
 * Kullanım: node makaleler/yatirim-stratejisini-sinamak-kac-yil-surer/sayi-testi.js
 */
"use strict";

var S = require("../../tools/makale-sayi.js");
var G = require("./guc.js");
var t = S.yazi(__dirname);

function y1(o) { return S.yuzde(o, 1); }
function v2(x) { return x.toFixed(2).replace(".", ","); }
function yil1(ay) { return (Math.round(ay / 12 * 10) / 10).toFixed(1).replace(".", ","); }

/* --- Dağılım fonksiyonu --- */
t.yakin("Φ(1,96)", G.Phi(1.96), 0.9750021, 1e-6);
t.yakin("Φ⁻¹(0,975)", G.PhiTers(0.975), 1.959964, 1e-6);

/* --- Tablo 2 (çalışma) --- */
var PT = G.primTablosu();
var YAYIN = [[984, 2304, 2010], [246, 576, 503], [62, 144, 126]];
PT.forEach(function (r, i) {
  t.dogru("çalışma Tablo 2 satır " + i, r.t50 === YAYIN[i][0] && r.t50Siki === YAYIN[i][1] && r.t80 === YAYIN[i][2], [r.t50, r.t50Siki, r.t80].join("/"));
  t.gecsin("prim satırı " + i, "%" + v2(r.aylik * 100) + " %" + Math.round(r.yillik * 100) + " " + [r.t50, r.t50Siki, r.t80].map(S.tam).join(" "));
  t.dogru("T80 tam eşik " + i, G.guc(r.aylik, r.t80) >= 0.8 && G.guc(r.aylik, r.t80 - 1) < 0.8);
});
var p6 = PT[1];
t.gecsin("503 ay", S.tam(p6.t80) + " ay");
t.gecsin("41,9 yıl", "gereken " + p6.t80 + " ay yaklaşık " + yil1(p6.t80) + " yıl");
t.gecsin("kısa cevap primler", "Prim yıllık %12 ise " + PT[2].t80 + " ay, %3 ise " + S.tam(PT[0].t80) + " ay");
t.gecsin("%50 güç", "%50 güce bile " + p6.t50 + " ayda");
t.dogru("246 ay 20 yılın biraz üstü", p6.t50 / 12 > 20 && p6.t50 / 12 < 21);
t.gecsin("167 yıl", "%80 güç " + S.tam(PT[0].t80) + " ay, " + Math.floor(PT[0].t80 / 12) + " yılı aşıyor");
t.gecsin("eşik 3", "~%50 güç " + p6.t50Siki + " ay, " + p6.t50Siki / 12 + " yıl istiyor");
t.dogru("prim yarıya: veri ~4 kat", Math.abs(PT[0].t80 / PT[1].t80 - 4) < 0.02);
t.gecsin("sinyal sekizde bir", "Sinyal gürültünün sekizde biri");
t.dogru("σ/μ = 8", Math.abs(G.SIGMA / 0.005 - 8) < 1e-12);

/* --- Geçmiş süre gücü (yazıya özgü) --- */
var GT = G.gecmisTablosu();
GT.forEach(function (r) {
  t.gecsin("geçmiş " + r.yil, r.yil + " yıl " + G.PRIMLER.map(function (m) { return "%" + y1(r[m]); }).join(" "));
});
var gy = {}; GT.forEach(function (r) { gy[r.yil] = r; });
t.gecsin("standfirst güç", "10 yıllık bir geçmiş onu yalnız %" + y1(gy[10][0.005]) + ", 5 yıllık geçmiş %" + y1(gy[5][0.005]));
t.gecsin("kısa cevap güç", "5 yıllık veri %" + y1(gy[5][0.005]) + ", 10 yıllık veri %" + y1(gy[10][0.005]) + ", 20 yıllık veri %" + y1(gy[20][0.005]));
t.dogru("dörtte üç ≈ ıska", Math.abs((1 - gy[10][0.005]) - 0.75) < 0.05);
t.gecsin("SSS 10 yıl", "10 yıllık veri yalnız %" + y1(gy[10][0.005]));

/* --- Tablo 1 (çalışma) --- */
var CS = G.cokluSinama();
var Z = [1.96, 2.81, 3.29, 3.48, 3.76], PY = [0.05, 0.40, 0.92, 0.99, null];
CS.forEach(function (r, i) {
  t.yakin("çalışma Tablo 1 z " + r.n, Math.round(r.z * 100) / 100, Z[i], 1e-9);
  if (PY[i] != null) t.yakin("çalışma Tablo 1 P " + r.n, Math.round(r.enAzBir * 100) / 100, PY[i], 1e-9);
  var p = r.enAzBir > 0.999 ? "%99,9'un üstü" : "%" + y1(r.enAzBir);
  t.gecsin("çoklu satır " + r.n, r.n + " " + p + " " + String(r.beklenen).replace(".", ",") + " " + v2(r.z));
});
var c100 = CS[3];
t.gecsin("kısa cevap çoklu", "olasılığı %" + y1(c100.enAzBir) + ". Bunu %5'te tutmak için eşik 1,96'dan " + v2(c100.z));
t.gecsin("SSS çoklu", "olasılığı %" + y1(c100.enAzBir) + ", beklenen yanlış pozitif sayısı " + c100.beklenen + ". Hatayı %5'te tutmak için eşik " + v2(c100.z));

/* --- Meta --- */
t.dogru("description", t.html.indexOf(p6.t80 + " ay (42 yıl) veri gerekir. 10 yıllık geçmiş bunu %" + y1(gy[10][0.005])) > 0);
t.dogru("og", t.html.indexOf("100 deneme yapılırsa en az bir sahte keşif olasılığı %" + y1(c100.enAzBir)) > 0);
t.dogru("og:image:alt", t.html.indexOf("5 yılda %" + y1(gy[5][0.005]) + ", 10 yılda %" + y1(gy[10][0.005]) + ", 20 yılda %" + y1(gy[20][0.005]) + ", 30 yılda %" + y1(gy[30][0.005])) > 0);
t.dogru("DOI", t.html.indexOf("10.5281/zenodo.24446973") > 0);
t.bitir();
