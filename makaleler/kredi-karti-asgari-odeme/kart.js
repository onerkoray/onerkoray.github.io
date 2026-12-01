/*!
 * Kredi kartı asgari ödemesi: borç nasıl seyreder, neye mal olur.
 *
 * NEDEN AYRI MODÜL
 * ----------------
 * Kural üç yerde lazım: yazının tabloları, testi ve ileride bir araç. Üçüne
 * ayrı ayrı yazılsaydı biri güncellenip ötekiler sessizce eskirdi.
 *
 * ORANLAR NEREDEN
 * ---------------
 * Aylık azami akdi ve gecikme faizi oranlarını TCMB belirliyor ve bunlar
 * dönem borcunun büyüklüğüne göre üç banda ayrılıyor. Buradaki değerler
 * 1 Aralık 2026'dan geçerli olan tablodan alındı. Bankalar bu oranları
 * AŞAMAZ ama altında kalabilir; dolayısıyla buradaki hesap "en kötü hâl".
 *
 * Asgari ödeme oranını BDDK belirliyor. Yönetmelik (Banka Kartları ve Kredi
 * Kartları Hakkında Yönetmelik m.22/7) Kurul'a oranı "dönem borcunun yüzde
 * yirmisi ile yüzde kırkı arasında" belirleme yetkisi veriyor; Kurul da
 * kartın LİMİTİNE göre kademelendiriyor. 19.11.2026 tarih ve 11605 sayılı
 * Kurul Kararı: limiti 100.000 TL ve altında %20, 100.000 TL'nin üzerinde
 * olup 200.000 TL'yi aşmayan %30, 200.000 TL üzerinde %40. (Önceki kararlar:
 * 26.09.2024/10970 eşik 50.000 TL, %20/%40; 01.10.2026/11581 eşik
 * 100.000 TL, %20/%40. BDDK sitesinden 1 Aralık 2026'da okundu.)
 *
 * ORAN KARTIN LİMİTİNE BAĞLI, BORCUNA DEĞİL
 * -----------------------------------------
 * Bunun doğrudan bir sonucu var ve gözden kaçıyor: borç kart limitini
 * aşamayacağı için, 100.000 TL'den büyük bir borç zaten limiti 100.000 TL'nin
 * üzerinde bir kartta demektir ve o kartın asgarisi en az %30'dur. "150.000
 * TL borç, %20 asgari" diye bir durum yok. Modül böyle bir girdiyi reddediyor.
 *
 * VERGİ
 * -----
 * Faizin üzerine KKDF ve BSMV biniyor; ikisi de %15. Aynı oranlar sitedeki
 * kredi hesaplayıcısında ihtiyaç kredisi için de kullanılıyor ve test iki
 * kaynağın ayrışmadığını ayrıca doğruluyor.
 */
(function (kok, fabrika) {
  if (typeof module === "object" && module.exports) {
    module.exports = fabrika();
  } else {
    kok.KartBorcu = fabrika();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* TCMB — 1 Aralık 2026'dan geçerli aylık azami oranlar (1 Eylül–30 Kasım:
     3,25/3,55 · 3,75/4,05 · 4,25/4,55; referans oran 3,11 → 2,94). */
  var ORAN_TARIHI = "2026-12-01";
  var BANTLAR = [
    { ad: "30.000 TL'ye kadar", ust: 30000, akdi: 0.0308, gecikme: 0.0338 },
    { ad: "30.000 – 180.000 TL", ust: 180000, akdi: 0.0358, gecikme: 0.0388 },
    { ad: "180.000 TL üzeri", ust: Infinity, akdi: 0.0408, gecikme: 0.0438 }
  ];
  /* Nakit çekim, dönem borcu ne olursa olsun en üst banttan işler. */
  var NAKIT_CEKIM = { akdi: 0.0408, gecikme: 0.0438 };

  var KKDF = 0.15;
  var BSMV = 0.15;

  /* BDDK: asgari ödeme oranı kartın limitine göre (19.11.2026, 11605). */
  var ASGARI_KARAR = "BDDK Kurul Kararı, 19.11.2026 tarih ve 11605 sayılı";
  var ASGARI_SINIR = 100000;   // bu limite kadar (dahil) %20
  var ASGARI_SINIR2 = 200000;  // bu limite kadar (dahil) %30, üzeri %40
  var ASGARI_DUSUK = 0.20;
  var ASGARI_ORTA = 0.30;
  var ASGARI_YUKSEK = 0.40;

  function vergiCarpani() { return 1 + KKDF + BSMV; }

  /* Faizin vergiyle birlikte aylık gerçek oranı. */
  function vergiliOran(akdi) { return akdi * vergiCarpani(); }

  function bant(donemBorcu) {
    for (var i = 0; i < BANTLAR.length; i++) {
      if (donemBorcu <= BANTLAR[i].ust) return BANTLAR[i];
    }
    return BANTLAR[BANTLAR.length - 1];
  }

  function asgariOrani(limit) {
    if (limit <= ASGARI_SINIR) return ASGARI_DUSUK;
    return limit <= ASGARI_SINIR2 ? ASGARI_ORTA : ASGARI_YUKSEK;
  }

  /* Borcun BÜYÜMEMESİ için asgari oranın aşması gereken eşik.
     Ay sonunda kalan (1-m)·D, üzerine vergili faiz biniyor:
        D' = (1-m)·D·(1+ie)
     D' < D  <=>  m > ie / (1+ie)
     Yani eşik faizin kendisi değil, faizin bir gömlek altı. */
  function buyumeEsigi(akdi) {
    var ie = vergiliOran(akdi);
    return ie / (1 + ie);
  }

  /* Verilen asgari oranın işlemez hale geleceği akdi faiz.
     m = ie/(1+ie) çözülürse ie = m/(1-m), akdi = ie / vergiCarpani.
     Yazının dayanıklılık iddiası bu sayıya bağlı: bugünkü azami oranın
     kaç katı gerekiyor? */
  function kritikAkdiFaiz(asgariOran) {
    return (asgariOran / (1 - asgariOran)) / vergiCarpani();
  }

  function enYuksekAzamiAkdi() {
    return BANTLAR.reduce(function (e, b) { return Math.max(e, b.akdi); }, 0);
  }

  /* Ay ay seyir.
     Ödeme sırası: ekstre dönem borcunu gösterir, müşteri asgariyi öder,
     KALAN tutara vergili faiz işler, varsa yeni harcama eklenir ve ertesi
     ayın dönem borcu bulunur. */
  function simule(borc, limit, secenekler) {
    secenekler = secenekler || {};
    var aylikHarcama = secenekler.aylikHarcama || 0;
    var enCokAy = secenekler.enCokAy || 600;
    var bitisEsigi = secenekler.bitisEsigi || 1;   // TL

    if (!(borc > 0)) throw new Error("Borç pozitif olmalı.");
    if (!(limit > 0)) throw new Error("Limit pozitif olmalı.");
    if (borc > limit) {
      throw new Error("Borç (" + borc + " TL) kart limitini (" + limit +
        " TL) aşamaz; asgari oran limite bağlı olduğu için bu girdi " +
        "gerçekte karşılığı olmayan bir senaryo üretirdi.");
    }

    var m = asgariOrani(limit);
    var kalan = borc, ay = 0, faizToplam = 0, odenenToplam = 0;
    var seyir = [];

    while (kalan > bitisEsigi && ay < enCokAy) {
      ay++;
      var b = bant(kalan);
      var odeme = kalan * m;
      /* Son ayda asgari yerine kalanın tamamı ödenir; aksi hâlde borç
         sonsuza kadar küçülür ve "kaç ayda biter" sorusu cevapsız kalır. */
      if (kalan - odeme <= bitisEsigi) odeme = kalan;
      odenenToplam += odeme;
      kalan -= odeme;

      var faiz = kalan * vergiliOran(b.akdi);
      faizToplam += faiz;
      kalan += faiz + aylikHarcama;

      seyir.push({ ay: ay, odeme: odeme, faiz: faiz, kalan: kalan });
    }

    return {
      borc: borc, limit: limit, asgariOran: m,
      ay: ay, bitti: kalan <= bitisEsigi,
      faizToplam: faizToplam, odenenToplam: odenenToplam,
      kalan: kalan, seyir: seyir,
      faizOrani: faizToplam / borc       // anaparaya oran
    };
  }

  /* Bir yıl sonra borcun ne kadarı kalır (yeni harcama yoksa)? */
  function yilSonuKalan(borc, limit) {
    var r = simule(borc, limit, { enCokAy: 12, bitisEsigi: 0.005 });
    return r.kalan;
  }

  /* Borcu SABİT tutan aylık yeni harcama: ödeme eksi faiz.
     Asıl tuzak burada — asgari ödemede değil, ertesi ay yapılan harcamada. */
  function basabasHarcama(borc, limit) {
    if (borc > limit) {
      throw new Error("Borç kart limitini aşamaz.");
    }
    var m = asgariOrani(limit);
    var b = bant(borc);
    var odeme = borc * m;
    var faiz = (borc - odeme) * vergiliOran(b.akdi);
    return { odeme: odeme, faiz: faiz, basabas: odeme - faiz };
  }

  return {
    ORAN_TARIHI: ORAN_TARIHI,
    BANTLAR: BANTLAR,
    NAKIT_CEKIM: NAKIT_CEKIM,
    KKDF: KKDF,
    BSMV: BSMV,
    ASGARI_KARAR: ASGARI_KARAR,
    ASGARI_SINIR: ASGARI_SINIR,
    ASGARI_SINIR2: ASGARI_SINIR2,
    ASGARI_DUSUK: ASGARI_DUSUK,
    ASGARI_ORTA: ASGARI_ORTA,
    ASGARI_YUKSEK: ASGARI_YUKSEK,
    vergiCarpani: vergiCarpani,
    vergiliOran: vergiliOran,
    bant: bant,
    asgariOrani: asgariOrani,
    buyumeEsigi: buyumeEsigi,
    kritikAkdiFaiz: kritikAkdiFaiz,
    enYuksekAzamiAkdi: enYuksekAzamiAkdi,
    simule: simule,
    yilSonuKalan: yilSonuKalan,
    basabasHarcama: basabasHarcama
  };
});
