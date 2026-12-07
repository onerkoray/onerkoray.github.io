/*!
 * Bordro Motoru — doğrulama testleri.  Çalıştırma:  node bordro/test.js
 *
 * En güçlü referans: brüt asgari ücret girildiğinde motorun ürettiği net,
 * Asgari Ücret Tespit Komisyonu'nun ilan ettiği resmî net asgari ücrete
 * eşit olmalıdır. Bu, tarife + SGK + istisna + damga zincirinin tamamını
 * tek seferde doğrular ve her yıl için bağımsız bir kontrol noktasıdır.
 */
"use strict";
var B = require("./motor.js");

var gecen = 0, kalan = 0;
function ok(ad, kosul, ek) {
  if (kosul) { gecen++; console.log("  ✓ " + ad); }
  else { kalan++; console.log("  ✗ " + ad + (ek ? "  → " + ek : "")); }
}
function yakin(a, b, tolerans) { return Math.abs(a - b) <= (tolerans || 0.01); }
function baslik(s) { console.log("\n" + s); }

/* 1 — Resmî net asgari ücret referansı (her yıl, her dönem) */
baslik("Resmî net asgari ücret ile karşılaştırma");
B.yillar().forEach(function (yil) {
  var P = B.parametre(yil);
  var brutler = [];
  for (var m = 1; m <= 12; m++) brutler.push(B.donem(P, m).asgariBrut);
  var sonuc = B.hesaplaYil(brutler, yil);
  P.donemler.forEach(function (d) {
    var satir = sonuc.aylar[d.ay - 1];
    ok(yil + " / " + satir.ayAdi + " net asgari ücret = " + d.asgariNet,
      yakin(satir.net, d.asgariNet), satir.net.toFixed(2));
  });
});

/* 2 — Asgari ücret istisnası rejiminde asgari ücretli gelir vergisi ödemez */
baslik("Asgari ücretlinin yıl boyunca gelir vergisi yükü");
B.yillar().forEach(function (yil) {
  var P = B.parametre(yil);
  if (P.istisnaRejimi !== "asgari-ucret") return;
  var brutler = [];
  for (var m = 1; m <= 12; m++) brutler.push(B.donem(P, m).asgariBrut);
  var toplam = B.hesaplaYil(brutler, yil).toplam;
  ok(yil + " asgari ücretli yıllık gelir vergisi = 0", yakin(toplam.gelirVergisi, 0), toplam.gelirVergisi.toFixed(2));
  ok(yil + " asgari ücretli yıllık damga vergisi = 0", yakin(toplam.damga, 0), toplam.damga.toFixed(2));
});

/* 3 — AGİ rejiminde damga vergisi brütün tamamı üzerinden alınır */
baslik("AGİ rejimi (2020-2021) damga vergisi tabanı");
[2020, 2021].forEach(function (yil) {
  var P = B.parametre(yil), brut = P.donemler[0].asgariBrut;
  var satir = B.hesaplaYil(brut, yil).aylar[0];
  ok(yil + " damga = brüt × ‰7,59", yakin(satir.damga, brut * 0.00759), satir.damga.toFixed(2));
});

/* 4 — Kümülatif tarife tutarlılığı: aylık vergilerin toplamı yıllık matrahın vergisine eşit */
baslik("Kümülatif tarife tutarlılığı");
B.yillar().forEach(function (yil) {
  var sonuc = B.hesaplaYil(120000, yil);
  var aylikToplam = sonuc.aylar.reduce(function (t, a) { return t + a.vergiTarife; }, 0);
  var yillik = B.tarifeVergisi(sonuc.aylar[11].kumulatifMatrah, sonuc.parametre.dilimler);
  ok(yil + " Σ aylık tarife vergisi = yıllık matrahın vergisi", yakin(aylikToplam, yillik, 0.02));
});

/* 5 — SGK tavanı: tavanın üzerinde prim sabitlenir */
baslik("SGK tavanı");
B.yillar().forEach(function (yil) {
  var d = B.parametre(yil).donemler[0];
  var a = B.hesaplaYil(d.sgkTavan, yil).aylar[0];
  var b = B.hesaplaYil(d.sgkTavan * 3, yil).aylar[0];
  ok(yil + " tavan üstü SGK primi sabit", yakin(a.sgk, b.sgk), a.sgk.toFixed(2) + " ≠ " + b.sgk.toFixed(2));
});

/* 6 — Netten brüte çözücü, brütten nete ile tutarlı olmalı (gidiş-dönüş) */
baslik("Netten brüte gidiş-dönüş");
[[2026, 60000], [2026, 250000], [2025, 45000], [2023, 20000], [2021, 5000], [2020, 4000]].forEach(function (c) {
  var yil = c[0], hedef = c[1];
  var brut = B.nettenBrute(hedef, yil, 0);
  var net = B.hesaplaYil(brut, yil).aylar[0].net;
  ok(yil + " net " + hedef + " → brüt " + brut.toFixed(2) + " → net", yakin(net, hedef, 0.02), net.toFixed(2));
});

/* 7 — Kümülatif tarifenin tek yönlülüğü ve istisna muhasebesi.
       Not: NET maaş her zaman azalmaz. Asgari ücretlinin kümülatif matrahı
       üst dilime geçtiğinde istisna tutarı büyür ve yüksek ücretlinin neti
       yıl ortasında yükselebilir. Azalmayan büyüklük, tarife vergisidir. */
baslik("Kümülatif tarifenin tek yönlülüğü");
B.yillar().forEach(function (yil) {
  // Yıl içinde SGK tavanı değişen yıllarda matrah düşebileceği için bu değişmez geçerli değil.
  if (B.parametre(yil).donemler.length > 1) return;
  var aylar = B.hesaplaYil(150000, yil).aylar, azalan = false;
  for (var i = 1; i < 12; i++) if (aylar[i].vergiTarife < aylar[i - 1].vergiTarife - 0.01) azalan = true;
  ok(yil + " sabit brütte aylık tarife vergisi azalmıyor", !azalan);
});

baslik("Yıl içi SGK tavanı değişiminin matraha etkisi");
[2022, 2023].forEach(function (yil) {
  var P = B.parametre(yil), aylar = B.hesaplaYil(P.donemler[1].sgkTavan * 2, yil).aylar;
  ok(yil + " Temmuz'da tavan yükselince SGK primi artar", aylar[6].sgk > aylar[5].sgk);
  ok(yil + " Temmuz'da prim arttığı için matrah düşer", aylar[6].matrah < aylar[5].matrah);
});

baslik("İstisna muhasebesi: ödenen vergi = tarife − istisna");
B.yillar().forEach(function (yil) {
  var s = B.hesaplaYil(150000, yil);
  var tarife = 0, istisna = 0;
  s.aylar.forEach(function (a) { tarife += a.vergiTarife; istisna += a.istisna; });
  ok(yil + " Σ gelir vergisi = Σ tarife − Σ istisna",
    yakin(s.toplam.gelirVergisi, tarife - istisna, 0.02),
    s.toplam.gelirVergisi.toFixed(2) + " ≠ " + (tarife - istisna).toFixed(2));
});

baslik("İstisnanın dilim geçişi (2026, 150.000 TL brüt)");
var y26 = B.hesaplaYil(150000, 2026).aylar;
var artan = y26.some(function (a, i) { return i > 0 && a.net > y26[i - 1].net + 0.01; });
ok("Asgari ücret istisnası büyüdüğü için net yıl ortasında yükseliyor", artan);

/* 8 — Dilim geçişi işaretleniyor */
baslik("Vergi dilimi geçişi tespiti");
var g = B.hesaplaYil(150000, 2026).aylar.filter(function (a) { return a.dilimGecisi; });
ok("2026 / 150.000 TL brütte en az bir dilim geçişi işaretlendi", g.length > 0, g.length + " geçiş");
ok("İlk ay dilim geçişi olarak işaretlenmiyor", B.hesaplaYil(150000, 2026).aylar[0].dilimGecisi === false);

/* 9 — Bilinen tarife noktaları */
baslik("Tarife köşe noktaları");
ok("2026 / 190.000 matrahın vergisi = 28.500", yakin(B.tarifeVergisi(190000, B.parametre(2026).dilimler), 28500));
ok("2026 / 400.000 matrahın vergisi = 70.500", yakin(B.tarifeVergisi(400000, B.parametre(2026).dilimler), 28500 + 210000 * 0.20));
ok("2020 / 22.000 matrahın vergisi = 3.300", yakin(B.tarifeVergisi(22000, B.parametre(2020).dilimler), 3300));

/* 9b — Ücret dışı (serbest meslek / ticari) tarifesi.
       Ücret tarifesinden ayrıdır; üçüncü dilimin üst sınırı farklıdır. */
baslik("Ücret dışı gelir vergisi tarifesi");
var ud = B.parametre(2026).dilimlerUcretDisi;
ok("2026 ücret dışı tarife tanımlı", Array.isArray(ud) && ud.length === 5);
ok("Ücret tarifesinden farklı (3. dilim 1.000.000 / 1.500.000)",
  ud[2][0] === 1000000 && B.parametre(2026).dilimler[2][0] === 1500000);
[[190000, 28500], [400000, 70500], [1000000, 232500], [5300000, 1737500]].forEach(function (c) {
  ok("Ücret dışı: " + c[0] + " matrahın vergisi = " + c[1],
    yakin(B.tarifeVergisi(c[0], ud), c[1]), B.tarifeVergisi(c[0], ud).toFixed(2));
});
ok("Ücret dışı marjinal oran 500.000'de %27", B.dilimOrani(500000, ud) === 0.27);
ok("Ücret tarifesinde 500.000'de de %27", B.dilimOrani(500000, B.parametre(2026).dilimler) === 0.27);
ok("1.200.000'de tarifeler ayrışır: ücret dışı %35, ücret %27",
  B.dilimOrani(1200000, ud) === 0.35 && B.dilimOrani(1200000, B.parametre(2026).dilimler) === 0.27);

/* 10 — Her yıl için parametre bütünlüğü

   NEDEN BU KADAR AYRINTILI
   ------------------------
   Bu blok bir yıl eklenirken açılan kapıdır. Yeni yılın rakamları elle
   giriliyor ve yanlış girilen bir parametre SESSİZ: site hesaplamaya devam
   eder, yalnızca yanlış hesaplar. Buradaki denetimler "şu sayı şudur"
   demiyor — sayıları bilmiyoruz. Yapının kanunla tutarlı olduğunu söylüyor.

   Somut olay: 2026'da SGK tavanı asgari ücretin 9 katına çıktı (önceki
   bütün yıllarda 7,5). Doğru girilmişti, ama bunu anlamak parametre
   dosyasını okumayı gerektirdi; hiçbir test ilişkiyi bağlamıyordu. Aynı
   alan bir sonraki yıl eski katsayıyla yazılsaydı test yeşil kalırdı. */
baslik("Parametre bütünlüğü");

/* Sayısal alanların hepsi sonlu olmalı: undefined/NaN karşılaştırmaları
   sessizce false döner ve denetimi kandırır. */
function sayi(v) { return typeof v === "number" && isFinite(v); }

B.yillar().forEach(function (yil) {
  var P = B.parametre(yil), sorun = [];

  /* --- tarife ---------------------------------------------------------- */
  if (!P.dilimler || P.dilimler.length < 2) sorun.push("dilimler");
  else {
    if (P.dilimler[P.dilimler.length - 1][0] !== null) sorun.push("son dilim açık uçlu değil");
    P.dilimler.forEach(function (d, i) {
      var son = i === P.dilimler.length - 1;
      if (!son && !(sayi(d[0]) && d[0] > 0)) sorun.push((i + 1) + ". dilim eşiği sayı değil");
      if (!(sayi(d[1]) && d[1] > 0 && d[1] < 1)) sorun.push((i + 1) + ". dilim oranı geçersiz");
      if (i > 0) {
        var onc = P.dilimler[i - 1];
        /* Eşikler ve oranlar artan olmalı: tarife kümülatif okunuyor,
           sırası bozuk bir tarife yanlış dilim seçtirir. */
        if (!son && !(d[0] > onc[0])) sorun.push((i + 1) + ". eşik artmıyor");
        if (!(d[1] > onc[1])) sorun.push((i + 1) + ". oran artmıyor");
      }
    });
  }

  /* Ücret dışı tarife: aynı uzunluk, aynı oranlar, eşikleri ücret
     tarifesini AŞAMAZ (2026'da üçüncü dilim 1.000.000 / 1.500.000). */
  if (P.dilimlerUcretDisi) {
    var ud = P.dilimlerUcretDisi;
    if (ud.length !== P.dilimler.length) sorun.push("ücret dışı tarife uzunluğu");
    else ud.forEach(function (d, i) {
      var u = P.dilimler[i];
      if (d[1] !== u[1]) sorun.push((i + 1) + ". ücret dışı oran farklı");
      if ((d[0] === null) !== (u[0] === null)) sorun.push((i + 1) + ". ücret dışı açık uç");
      else if (d[0] !== null && d[0] > u[0]) sorun.push((i + 1) + ". ücret dışı eşik ücreti aşıyor");
    });
  }

  /* --- asgari ücret ve prim sınırları ----------------------------------- */
  if (!P.donemler || !P.donemler.length || P.donemler[0].ay !== 1) sorun.push("donemler");
  else {
    P.donemler.forEach(function (d, i) {
      if (!(d.ay >= 1 && d.ay <= 12)) sorun.push("dönem ayı " + d.ay);
      if (i > 0 && !(d.ay > P.donemler[i - 1].ay)) sorun.push("dönemler ay sırasında değil");
      if (!(sayi(d.asgariBrut) && d.asgariBrut > 0)) sorun.push("asgariBrut");
      if (!(sayi(d.asgariNet) && d.asgariNet > 0 && d.asgariNet < d.asgariBrut)) sorun.push("asgariNet");

      /* SGK'nın 2023–2025 genelgelerinde aylık tavan, günlük tavanın kuruşa
         yuvarlanıp 30 ile çarpılmasından gelir. */
      var tavan = d.asgariBrut * P.tavanKatsayisi;
      if (P.yil >= 2023 && P.yil <= 2025) tavan = Math.round(tavan * 100 / 30) * 30 / 100;
      if (!sayi(P.tavanKatsayisi) || P.tavanKatsayisi <= 0) sorun.push("tavanKatsayisi");
      else if (!(sayi(d.sgkTavan) && Math.abs(d.sgkTavan - tavan) < 0.005)) {
        sorun.push(d.ay + ". ay tavanı katsayıyla uyuşmuyor (" + d.sgkTavan +
          " ≠ " + tavan + ")");
      }
    });
  }

  /* --- kıdem tavanı ----------------------------------------------------- */
  if (P.kidemTavanlari) {
    P.kidemTavanlari.forEach(function (k, i) {
      if (!(sayi(k.tutar) && k.tutar > 0)) sorun.push("kıdem tavanı tutarı");
      if (i > 0 && !(k.ay > P.kidemTavanlari[i - 1].ay)) sorun.push("kıdem tavanları ay sırasında değil");
    });
  }

  if (P.istisnaRejimi === "agi" && !P.agiOranlari) sorun.push("agiOranlari");
  if (!P.dayanak) sorun.push("dayanak");
  ok(yil + " parametre bloğu tutarlı", sorun.length === 0, sorun.join(", "));
});

/* Yıllar arası tek yönlülük. Yeniden değerleme oranı negatif olmadığı
   sürece ne asgari ücret ne de dilim eşikleri nominal olarak geriler;
   gerilemişse yanlış yıla yazılmış bir rakam vardır. */
(function () {
  var sirali = B.yillar().slice().sort(function (a, b) { return a - b; });
  for (var i = 1; i < sirali.length; i++) {
    var onc = B.parametre(sirali[i - 1]), sim = B.parametre(sirali[i]), sorun = [];
    if (!(sim.donemler[0].asgariBrut > onc.donemler[0].asgariBrut)) sorun.push("asgari ücret gerilemiş");
    for (var j = 0; j < Math.min(onc.dilimler.length, sim.dilimler.length); j++) {
      if (onc.dilimler[j][0] === null || sim.dilimler[j][0] === null) continue;
      if (sim.dilimler[j][0] < onc.dilimler[j][0]) sorun.push((j + 1) + ". eşik gerilemiş");
    }
    ok(sirali[i] + " bir önceki yıla göre tutarlı", sorun.length === 0, sorun.join(", "));
  }
})();

baslik("İşveren maliyeti ve m.81/ı prim indirimi");
(function () {
  var a = B.hesaplaYil(60000, 2026).aylar[0];
  var t = B.hesaplaYil(60000, 2026, { tesvik: "genel" }).aylar[0];
  var im = B.hesaplaYil(60000, 2026, { tesvik: "imalat" }).aylar[0];
  var o = B.parametre(2026).oranlar;
  ok("2026 imalat dışı indirim 2 puan", yakin(a.isverenSgk - t.isverenSgk, a.primEsas * 0.02, 0.01));
  ok("2026 imalat indirimi 5 puan", yakin(a.isverenSgk - im.isverenSgk, a.primEsas * 0.05, 0.01));
  ok("Eski ad tesvik5Puan imalat sayılır",
     yakin(B.hesaplaYil(60000, 2026, { tesvik5Puan: true }).aylar[0].isverenSgk, im.isverenSgk, 1e-9));
  /* ÇSGB "asgari ücretin işverene maliyeti" tabloları: işveren payı ve
     indirim yıl yıl bu tablolarla aynı çıkmalı. İlk sürüm 2026 oranını
     bütün yıllara yazmıştı (düzeltme günlüğü, 2026-09-25). */
  function maliyet(yil, ay, sec) {
    var P = B.parametre(yil);
    return B.hesaplaYil(B.donem(P, ay).asgariBrut, yil, sec).aylar[ay - 1].isverenMaliyeti;
  }
  ok("ÇSGB 2025: indirimli (5 puan, Ocak) maliyet 30.621,48 TL", yakin(maliyet(2025, 1, { tesvik: "genel" }), 30621.48, 0.01));
  ok("ÇSGB 2025: teşviksiz işveren payı %20,75", yakin(B.oranlarAy(B.parametre(2025), 6).sgkIsveren, 0.2075, 1e-12));
  ok("2025 Şubat'tan imalat dışı 4 puan (7538 s.K.)",
     B.tesvikOrani(B.oranlarAy(B.parametre(2025), 1), { tesvik: "genel" }) === 0.05 &&
     B.tesvikOrani(B.oranlarAy(B.parametre(2025), 2), { tesvik: "genel" }) === 0.04 &&
     B.tesvikOrani(B.oranlarAy(B.parametre(2025), 12), { tesvik: "imalat" }) === 0.05);
  ok("2024 Eylül'den kısa vadeli %2,25 (7524 s.K.)",
     B.oranlarAy(B.parametre(2024), 8).sgkIsveren === 0.205 && B.oranlarAy(B.parametre(2024), 9).sgkIsveren === 0.2075);
  ok("2026 teşviksiz asgari ücret maliyeti 40.874,63 TL", yakin(maliyet(2026, 1), 40874.625, 0.01));
  ok("2020 indirimli asgari ücret maliyeti %17,5 fazlası", yakin(maliyet(2020, 1, { tesvik: "genel" }), 2943 * 1.175, 0.01));
  ok("Maliyet = brüt + işveren primleri",
     yakin(a.isverenMaliyeti, a.brut + a.isverenSgk + a.isverenIssizlik, 0.01));
  ok("İşveren SGK payı prime esas kazanç üzerinden",
     yakin(a.isverenSgk, a.primEsas * o.sgkIsveren, 0.01));
  ok("Genel indirim yılın oranı kadar düşürür",
     yakin(a.isverenSgk - t.isverenSgk, a.primEsas * o.sgkIsverenIndirim, 0.01),
     "fark: " + (a.isverenSgk - t.isverenSgk));
  ok("İndirim işsizlik işveren payına uygulanmaz",
     yakin(a.isverenIssizlik, t.isverenIssizlik, 0.001));
  /* SGK tavanı: tavanın üstünde prim büyümüyor, ücret büyüyor. */
  var y = B.hesaplaYil(400000, 2026).aylar[0];
  ok("Tavanın üstünde prime esas kazanç tavanla sınırlı",
     yakin(y.primEsas, y.sgkTavan, 0.01), "primEsas: " + y.primEsas);
})();

baslik("Net ücret sözleşmesi — 12 aylık brüt");
(function () {
  var HEDEF = 60000;
  var brutler = B.nettenBruteYil(HEDEF, 2026);
  var y = B.hesaplaYil(brutler, 2026);
  var enBuyukSapma = 0;
  y.aylar.forEach(function (a) {
    enBuyukSapma = Math.max(enBuyukSapma, Math.abs(a.net - HEDEF));
  });
  ok("Net her ay hedefte kalır", enBuyukSapma < 0.05,
     "en büyük sapma: " + enBuyukSapma.toFixed(2));
  ok("Brüt yıl içinde yükselir", brutler[6] > brutler[0]);
  /* Ay ay çözümleri tek tek alıp yan yana koymak neti tutturmuyor;
     regresyonu yakalamak için o yanlış yöntemin sapması da ölçülüyor. */
  var tekTek = [];
  for (var i = 0; i < 12; i++) tekTek.push(B.nettenBrute(HEDEF, 2026, i));
  var yanlis = B.hesaplaYil(tekTek, 2026);
  var sapma = 0;
  yanlis.aylar.forEach(function (a) { sapma = Math.max(sapma, Math.abs(a.net - HEDEF)); });
  ok("Tek tek çözüm neti tutturmaz (nettenBruteYil bu yüzden var)", sapma > 1,
     "sapma: " + sapma.toFixed(2));
})();

baslik("Fazla mesai parametreleri");
(function () {
  B.yillar().forEach(function (yil) {
    var f = B.parametre(yil).fazlaMesai;
    ok(yil + " fazla mesai parametreleri tanımlı",
       !!f && f.aylikSaat === 225 && f.fazlaCalismaKat === 1.5 &&
       f.fazlaSureliKat === 1.25 && f.yillikUstSinirSaat === 270,
       f ? JSON.stringify(f) : "yok");
  });
  /* Saat ücreti ve zamlı tutar: 60.000 TL brütte 10 saat %50 zamlı
     fazla çalışma tam 4.000 TL brüt eder. */
  var f = B.parametre(2026).fazlaMesai;
  var saatlik = 60000 / f.aylikSaat;
  ok("60.000 TL brütte saat ücreti 266,67", yakin(saatlik, 266.6667, 0.001));
  ok("10 saat %50 zamlı mesai 4.000 TL brüt",
     yakin(saatlik * f.fazlaCalismaKat * 10, 4000, 0.01));

  /* SERBEST ZAMAN KANUNDA IKI KATSAYILIDIR. 4857 m.41/4: fazla calismada
     "bir saat otuz dakika", fazla surelerle calismada "bir saat onbes
     dakika". Parametrede tek katsayi (1,5) tutuluyordu ve arac ikisine de
     onu uyguluyordu; %25'lik calismada izni beste bir fazla gosteriyordu.
     Serbest zaman, ucret zamminin ZAMAN cinsinden aynasidir: katsayilar
     ucret katsayilariyla ayni olmali. */
  B.yillar().forEach(function (yil) {
    var g = B.parametre(yil).fazlaMesai;
    ok(yil + " serbest zaman iki katsayili",
       g.serbestZamanFazlaCalismaKat === 1.5 &&
       g.serbestZamanFazlaSureliKat === 1.25,
       JSON.stringify(g));
    ok(yil + " serbest zaman katsayilari ucret katsayilarinin aynasi",
       g.serbestZamanFazlaCalismaKat === g.fazlaCalismaKat &&
       g.serbestZamanFazlaSureliKat === g.fazlaSureliKat);
    ok(yil + " serbest zaman penceresi 6 ay", g.serbestZamanAyPenceresi === 6);
    ok(yil + " tek katsayili eski alan kaldirildi",
       g.serbestZamanKat === undefined, String(g.serbestZamanKat));
  });
  /* Somut karsilik: 8 saat fazla calisma 12 saat izin, 8 saat fazla
     surelerle calisma 10 saat izin. */
  ok("8 saat fazla calisma -> 12 saat izin",
     8 * f.serbestZamanFazlaCalismaKat === 12);
  ok("8 saat fazla surelerle calisma -> 10 saat izin",
     8 * f.serbestZamanFazlaSureliKat === 10);
})();

/* 1.2.0 — kıst ay, engellilik indirimi, BES otomatik katılım.
   Beklenenler motordan değil kapalı formülden: tarife, oranlar, dönem. */
(function () {
  var Y = B.sonYil(), P = B.parametre(Y), d = B.donem(P, 1), o = B.oranlarAy(P, 1);
  var CAL = o.sgkIsci + o.issizlikIsci;
  function T(m) { return B.tarifeVergisi(m, P.dilimler); }

  baslik("Kıst ay (319 Seri No'lu GVGT m.6/2)");
  var z = B.hesaplaYil(80000, Y), g30 = B.hesaplaYil(80000, Y, { gun: 30 });
  ok("gün: 30 seçeneksizle birebir aynı", z.aylar.every(function (a, i) {
    return Object.keys(a).every(function (k) { return a[k] === g30.aylar[i][k]; });
  }));
  // PEK sınırları güne iner
  [[5000, 10], [20000, 15], [400000, 20], [250000, 30]].forEach(function (c) {
    var a = B.hesaplaYil(c[0], Y, { gun: c[1] }).aylar[0];
    var bek = Math.min(Math.max(c[0], d.asgariBrut * c[1] / 30), d.sgkTavan * c[1] / 30);
    ok(c[1] + " gün, brüt " + c[0] + ": prime esas kazanç günlük sınırlarda", yakin(a.primEsas, bek), a.primEsas + " ≠ " + bek);
  });
  // 16 Eylül'de işe giriş: önceki aylar sıfır, istisna yine asgari ücretin Eylül vergisi
  var gun = [0, 0, 0, 0, 0, 0, 0, 0, 15, 30, 30, 30];
  var r = B.hesaplaYil(gun.map(function (g) { return 100000 * g / 30; }), Y, { gun: gun });
  ok("gün 0 olan aylarda bordro yok", r.aylar.slice(0, 8).every(function (a) {
    return a.brut === 0 && a.net === 0 && a.sgk === 0 && a.gelirVergisi === 0 && a.isverenMaliyeti === 0;
  }));
  var am = d.asgariBrut * (1 - CAL);
  /* İstisna hesaplanan vergiyi aşamaz (aşağıdaki kontrol). Çalışanın Eylül
     vergisi asgarininkinden küçükse sınır odur; 2026'da sınır devreye
     girmiyordu, varsayımsal 2027 provasında girdi (6 Aralık 2026). */
  var kistBek = Math.min(T(9 * am) - T(8 * am), r.aylar[8].vergiTarife);
  ok("kıst Eylül istisnası = asgari ücretin Eylül vergisi (tam, günle orantılanmaz; vergiyle sınırlı)",
     yakin(r.aylar[8].istisna, kistBek), r.aylar[8].istisna.toFixed(2) + " ≠ " + kistBek.toFixed(2));
  ok("işe girişte çalışanın matrah birikimi sıfırdan başlar",
     yakin(r.aylar[8].kumulatifMatrah, 50000 * (1 - CAL)));
  ok("istisna menfaati hesaplanan vergiyi aşmaz (düşük kıst ücret)",
     B.hesaplaYil(8000, Y, { gun: 7 }).aylar.every(function (a) { return a.gelirVergisi === 0 && a.istisna <= a.vergiTarife + 1e-9; }));
  var hatali = 0;
  [31, -1, 12.5].forEach(function (g) { try { B.hesaplaYil(50000, Y, { gun: g }); } catch (e) { hatali++; } });
  ok("geçersiz gün sayısı reddedilir (31, −1, 12,5)", hatali === 3);
  var agiYili = B.yillar().filter(function (y) { return B.parametre(y).istisnaRejimi === "agi"; })[0];
  var red = false; try { B.hesaplaYil(5000, agiYili, { gun: 15 }); } catch (e) { red = true; }
  ok(agiYili + " (AGİ) kıst ay reddedilir: kaynakla doğrulanmadı", red);
  var hedef = gun.map(function (g) { return 60000 * g / 30; });
  var brutler = B.nettenBruteYil(hedef, Y, { gun: gun });
  var geri = B.hesaplaYil(brutler, Y, { gun: gun });
  ok("netten brüte kıst ay gidiş-dönüş", geri.aylar.every(function (a, i) { return yakin(a.net, hedef[i], 0.02); }));

  baslik("Engellilik indirimi (GVK m.31)");
  B.yillar().forEach(function (y) {
    var E = B.parametre(y).engellilik;
    if (!E) {
      var reddedildi = false; try { B.hesaplaYil(50000, y, { engellilik: 1 }); } catch (e) { reddedildi = true; }
      ok(y + " tutar tanımsız: seçenek reddedilir", reddedildi);
      return;
    }
    ok(y + " dereceler azalan (1. > 2. > 3.)", E[0] > E[1] && E[1] > E[2], JSON.stringify(E));
  });
  var yillarE = B.yillar().filter(function (y) { return B.parametre(y).engellilik; }).sort();
  ok("tutarlar yıldan yıla artıyor", yillarE.every(function (y, i) {
    return !i || B.parametre(y).engellilik[0] > B.parametre(yillarE[i - 1]).engellilik[0];
  }));
  [1, 2, 3].forEach(function (der) {
    var brut = 100000, E = P.engellilik[der - 1];
    var ind = B.hesaplaYil(brut, Y, { engellilik: der }), yok = B.hesaplaYil(brut, Y);
    var M = 12 * brut * (1 - CAL);
    var bek = T(M) - T(M - 12 * E);
    ok(der + ". derece: yıllık vergi tasarrufu = tarife(M) − tarife(M − 12 × indirim)",
       yakin(yok.toplam.gelirVergisi - ind.toplam.gelirVergisi, bek, 0.05),
       (yok.toplam.gelirVergisi - ind.toplam.gelirVergisi).toFixed(2) + " ≠ " + bek.toFixed(2));
    ok(der + ". derece: prim ve damga değişmez", yakin(ind.toplam.sgk, yok.toplam.sgk) && yakin(ind.toplam.damga, yok.toplam.damga));
  });
  // 7 günlük kıst ücret: matrah indirimden küçük; indirim matrahla sınırlanır, sonraki aya devretmez
  var gunK = [7, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30];
  /* Kıst ücret asgarinin 7 günlük karşılığının %10 üstünde: prim tabana
     çekilmez, matrah yine indirimden küçük kalır. Sabit 8.000 TL 2026'da
     tabanın üstündeydi, 2027 provasında altına düştü (6 Aralık 2026). */
  var kistUcret = Math.round(d.asgariBrut * 7 / 30 * 1.1);
  var kr = B.hesaplaYil(gunK.map(function (g, i) { return i ? 100000 : kistUcret; }), Y, { engellilik: 1, gun: gunK }).aylar;
  var mo = kistUcret * (1 - CAL);
  ok("kıst ücret indirimden küçük matrah üretiyor (kontrolün ön şartı)", mo < P.engellilik[0], mo + " / " + P.engellilik[0]);
  ok("indirim matrahı aşamaz (kıst ay: indirim = matrah, matrah 0)", yakin(kr[0].engellilik, mo) && yakin(kr[0].matrah, 0));
  ok("artan indirim sonraki aya devretmez", yakin(kr[1].engellilik, P.engellilik[0]), kr[1].engellilik);

  baslik("BES otomatik katılım (4632 s.K. ek m.2)");
  var b0 = B.hesaplaYil(100000, Y), b3 = B.hesaplaYil(100000, Y, { bes: 0.03 });
  ok("BES netten sonra kesilir: net ve vergiler aynı", b0.aylar.every(function (a, i) {
    return a.net === b3.aylar[i].net && a.gelirVergisi === b3.aylar[i].gelirVergisi;
  }));
  ok("BES = prime esas kazanç × %3", b3.aylar.every(function (a) { return yakin(a.bes, a.primEsas * 0.03) && yakin(a.eleGecen, a.net - a.bes); }));
  var t = B.hesaplaYil(d.sgkTavan * 2, Y, { bes: 0.03 }).aylar[0];
  ok("tavan üstünde BES tavandan hesaplanır", yakin(t.bes, d.sgkTavan * 0.03));
  ok("seçeneksiz BES sıfır, ele geçen = net", b0.aylar.every(function (a) { return a.bes === 0 && a.eleGecen === a.net; }));
})();

/* 1.3.0 — sosyal güvenlik destek primi (5510 geçici m.14/a).
   Beklenenler kapalı formülden; bir de dış referans: 2026 asgari ücretli
   emekli çalışanın bordrosu (net 30.181,17, işverene maliyet 41.204,93). */
(function () {
  baslik("SGDP — emekli çalışan (5510 geçici m.14/a)");
  B.yillar().forEach(function (y) {
    var P = B.parametre(y);
    for (var ay = 1; ay <= 12; ay++) {
      var o = B.oranlarAy(P, ay);
      /* sgkIsveren = MYÖ işveren + GSS işveren %7,5 + kısa vadeli. Kısa
         vadeli iki yerde duruyor; biri değişip öteki unutulursa SGDP
         maliyeti sessizce kayar. MYÖ işveren 2026'ya kadar %11, sonra %12. */
      var myo = o.sgkIsveren - 0.075 - o.kisaVadeli;
      if (!(yakin(myo, 0.11, 1e-9) || yakin(myo, 0.12, 1e-9))) {
        ok(y + "/" + ay + " kısa vadeli oran işveren payıyla tutarlı", false, myo.toFixed(4));
        return;
      }
    }
    ok(y + " kısa vadeli oran işveren payıyla tutarlı (12 ay)", true);
  });
  var P24 = B.parametre(2024);
  ok("2024 Ağustos kısa vadeli %2, Eylül %2,25",
     B.oranlarAy(P24, 8).kisaVadeli === 0.02 && B.oranlarAy(P24, 9).kisaVadeli === 0.0225);

  var Y = 2026, P = B.parametre(Y), d = B.donem(P, 1), o = B.oranlarAy(P, 1);
  ok("SGDP oranları: %30'un dörtte biri işçi, dörtte üçü işveren",
     yakin(o.sgdpIsci + o.sgdpIsveren, 0.30, 1e-12) && yakin(o.sgdpIsci * 3, o.sgdpIsveren, 1e-12));

  var a = B.hesaplaYil(d.asgariBrut, Y, { sgdp: true }).aylar[0];
  ok("2026 asgari ücret: işçi SGDP 2.477,25", yakin(a.sgk, 2477.25), a.sgk.toFixed(2));
  ok("2026 asgari ücret: işsizlik primi yok", a.issizlik === 0 && a.isverenIssizlik === 0);
  ok("2026 asgari ücret: gelir vergisi 371,58 (istisna standart matrahtan)", yakin(a.gelirVergisi, 371.58), a.gelirVergisi.toFixed(2));
  ok("2026 asgari ücret: damga 0", a.damga === 0);
  ok("2026 asgari ücret: net 30.181,17", yakin(a.net, 30181.17), a.net.toFixed(2));
  ok("2026 asgari ücret: işveren SGDP + kısa vadeli 8.174,93", yakin(a.isverenSgk, 8174.93), a.isverenSgk.toFixed(2));
  ok("2026 asgari ücret: işverene maliyet 41.204,93", yakin(a.isverenMaliyeti, 41204.93), a.isverenMaliyeti.toFixed(2));

  // Kapalı formül: her ay, her tutar
  function T(m) { return B.tarifeVergisi(m, P.dilimler); }
  [60000, 150000, d.sgkTavan * 1.5].forEach(function (brut) {
    var r = B.hesaplaYil(brut, Y, { sgdp: true });
    var am = d.asgariBrut * (1 - o.sgkIsci - o.issizlikIsci);
    var hepsi = r.aylar.every(function (x, i) {
      var pek = Math.min(brut, d.sgkTavan);
      var m = brut - pek * o.sgdpIsci;
      var gv = Math.max(0, (T((i + 1) * m) - T(i * m)) - (T((i + 1) * am) - T(i * am)));
      var dv = (brut - d.asgariBrut) * o.damga;
      return yakin(x.sgk, pek * o.sgdpIsci) && yakin(x.gelirVergisi, gv) && yakin(x.damga, dv) &&
        yakin(x.net, brut - pek * o.sgdpIsci - gv - dv) &&
        yakin(x.isverenMaliyeti, brut + pek * (o.sgdpIsveren + o.kisaVadeli));
    });
    ok("brüt " + Math.round(brut) + ": 12 ay kapalı formülle aynı", hepsi);
  });

  var t = B.hesaplaYil(100000, Y, { sgdp: true, tesvik: "imalat" }).aylar[0];
  var t0 = B.hesaplaYil(100000, Y, { sgdp: true }).aylar[0];
  ok("m.81/ı indirimi SGDP'ye uygulanmaz", t.isverenMaliyeti === t0.isverenMaliyeti);
  var red = false; try { B.hesaplaYil(50000, Y, { sgdp: true, primsiz: true }); } catch (e) { red = true; }
  ok("sgdp ile primsiz birlikte reddedilir", red);

  var hedef = 50000, br = B.nettenBruteYil(hedef, Y, { sgdp: true });
  ok("SGDP netten brüte gidiş-dönüş (12 ay)",
     B.hesaplaYil(br, Y, { sgdp: true }).aylar.every(function (x) { return yakin(x.net, hedef, 0.02); }));
  var n = B.hesaplaYil(80000, Y).aylar[0], s2 = B.hesaplaYil(80000, Y, { sgdp: true }).aylar[0];
  /* Yaygın inanışın tersi: 2026'da emekli çalıştırmak işverene PAHALI.
     SGDP %22,5 + kısa vadeli %2,25 = %24,75; normal çalışan %21,75 +
     işsizlik %2 = %23,75 ve indirim SGDP'ye uygulanmıyor. */
  ok("aynı brütte emekli çalışanın neti yüksek",
     // net farkı = prim farkı (%15 − %7,5) − bu farkın doğurduğu ek gelir vergisi
     yakin(s2.net - n.net, 80000 * (o.sgkIsci + o.issizlikIsci - o.sgdpIsci) - (s2.gelirVergisi - n.gelirVergisi), 0.01) &&
     s2.gelirVergisi > n.gelirVergisi && s2.net > n.net,
     (s2.net - n.net).toFixed(2));
  ok("2026'da aynı brütte işverene maliyet 1 puan YÜKSEK (teşviksiz)",
     yakin(s2.isverenMaliyeti - n.isverenMaliyeti, 80000 * (o.sgdpIsveren + o.kisaVadeli - o.sgkIsveren - o.issizlikIsveren)) &&
     yakin(o.sgdpIsveren + o.kisaVadeli - o.sgkIsveren - o.issizlikIsveren, 0.01, 1e-12),
     (s2.isverenMaliyeti - n.isverenMaliyeti).toFixed(2));
})();

console.log("\n" + gecen + " geçti, " + kalan + " kaldı.");
process.exit(kalan ? 1 : 0);
