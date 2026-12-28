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
 * 1 Aralık 2026 ve 1 Ocak 2027 tarifelerinden alındı. Bankalar bu oranları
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

  /* TCMB — dönem borcu: alt sınır hariç, orta bandın üst sınırı dahil.
     RG 18.12.2026, 2026/14: yeni eşikler 1 Ocak 2027'de yürürlükte.
     Statik yazı Aralık örneklerini korur; etkileşimli araç tarife(an)
     ile hesap başında Türkiye saatine göre tek tarife seçer. */
  var TARIFELER = [
    { tarih: "2026-12-01", bantlar: [
      { ad: "30.000 TL altı", ust: 30000, akdi: 0.0308, gecikme: 0.0338 },
      { ad: "30.000 – 180.000 TL (dahil)", ust: 180000, akdi: 0.0358, gecikme: 0.0388 },
      { ad: "180.000 TL üzeri", ust: Infinity, akdi: 0.0408, gecikme: 0.0438 }
    ] },
    { tarih: "2027-01-01", bantlar: [
      { ad: "40.000 TL altı", ust: 40000, akdi: 0.0308, gecikme: 0.0338 },
      { ad: "40.000 – 200.000 TL (dahil)", ust: 200000, akdi: 0.0358, gecikme: 0.0388 },
      { ad: "200.000 TL üzeri", ust: Infinity, akdi: 0.0408, gecikme: 0.0438 }
    ] }
  ];
  var MAKALE_TARIFESI = TARIFELER[0];
  var ORAN_TARIHI = MAKALE_TARIFESI.tarih;
  var BANTLAR = MAKALE_TARIFESI.bantlar;
  function tarife(an) {
    var zaman = an === undefined ? Date.now() : Number(new Date(an));
    if (!Number.isFinite(zaman)) throw new Error("Geçersiz tarife tarihi.");
    for (var i = TARIFELER.length - 1; i > 0; i--) {
      if (zaman >= Date.parse(TARIFELER[i].tarih + "T00:00:00+03:00")) return TARIFELER[i];
    }
    return TARIFELER[0];
  }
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

  function bant(donemBorcu, seciliTarife) {
    var bantlar = (seciliTarife || MAKALE_TARIFESI).bantlar;
    for (var i = 0; i < bantlar.length; i++) {
      if (i === 0 ? donemBorcu < bantlar[i].ust : donemBorcu <= bantlar[i].ust) return bantlar[i];
    }
    return bantlar[bantlar.length - 1];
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
    MAKALE_TARIFESI: MAKALE_TARIFESI,
    tarife: tarife,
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
