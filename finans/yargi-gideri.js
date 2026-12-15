/*!
 * Yargı giderleri çekirdeği: dava harcı, icra masrafı, vekâlet ücreti.
 *
 * Üç araç (dava-harci-hesaplama, icra-masrafi-hesaplama,
 * vekalet-ucreti-hesaplama) tarifeleri ve kuralları yalnız buradan okur.
 *
 * Kaynaklar (15 Aralık 2026'da okundu):
 *   - 492 s. Harçlar Kanunu ve (1) sayılı tarife; 2026 tutarları 98 Seri No'lu
 *     Harçlar Kanunu Genel Tebliği (RG 31.12.2025, 33124 5. mükerrer).
 *   - Avukatlık Asgari Ücret Tarifesi: RG 3.11.2026, 33419 ve bir önceki
 *     tarife RG 4.11.2025, 33067 (m.10/2'yi kaldıran değişiklik RG 8.1.2026, 33131).
 *   - HMK Gider Avansı Tarifesi: RG 28.10.2025, 33061 (5 × taraf × tebligat + 530).
 *   - PTT Posta ve Telgraf Ücret Tarifesi, 1.10.2026 (tebligat, 100 grama kadar).
 *   - 2548 s.K. m.1 (cezaevi harcı), 1136 s.K. m.27 (vekâlet pulu),
 *     2004 s.K. m.15, 59, 138; 3095 s.K. m.1 (kanuni faiz, 7589 s.K. ile değişik); 6100 s.K. m.120, 312, 323, 326; 6502 s.K. m.73/2;
 *     6325 s.K. m.18/A-11.
 *   - AYM E.2024/29, K.2024/226 (RG 14.3.2025): HMK 326/2 manevi tazminat
 *     davaları yönünden iptal, 14.12.2025'te yürürlüğe girdi.
 */
(function (kok, fabrika) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = fabrika();
  else kok.YargiGideri = fabrika();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ------------------------------------------------------------ tarifeler */
  var HARC = {
    2026: {
      basvurma: { sulh: 335.20, asliye: 732.00 },
      kararNispi: 68.31,          /* binde; III-1-a */
      nafakaNispi: 11.38,         /* binde, bir yıllık nafaka; III-1-d */
      satisNispi: 11.38,          /* binde, ortaklığın satışla giderilmesi; III-1-b */
      taksimNispi: 4.55,          /* binde, aynen taksim; III-1-c */
      maktu: 732.00,              /* III-2-a; nispi harçların alt sınırı da bu */
      tedbir: 1206.00,            /* III-2-d */
      istinaf: 2002.00, temyiz: 3608.50,
      kesif: 5188.00,
      vekaletSuret: 104.00,
      icraBasvurma: 732.00,
      icraPesin: 5,               /* binde; m.29 */
      disIslem: 1718.80,          /* haciz, teslim, satış; her işlem */
      tahsil: { hacizOnce: 4.55, hacizSonra: 9.10, satis: 11.38, maas: 4.55 }
    }
  };
  var HARC_YILI = 2026;
  /* Avansın sabit kısmı ile tebligat ücreti harç tebliğiyle değil, kendi
     tarifeleriyle değişir. */
  var AVANS = { kat: 5, sabit: 530 };
  var TEBLIGAT = 300;
  var CEZAEVI = 2;                /* yüzde; 2548 m.1, borçluya yükletilemez */

  /* Kanuni faiz: 3095 s.K. m.1. 7589 s.K. m.10 ile (31.7.2026) TCMB'nin önceki
     31 Aralık reeskont oranının %80'i. Geçmiş oranlar: Ulaştırma ve Altyapı
     Bakanlığı'nın 9.9.2026 tarihli kanuni faiz tablosu. */
  var KANUNI_FAIZ = [
    { bas: "2020-01-01", oran: 9 }, { bas: "2024-06-01", oran: 24 }, { bas: "2026-07-31", oran: 31 }
  ];
  var KANUNI_FAIZ_SON = "2026-12-31";   /* 2027 oranı 31 Aralık reeskontuna bağlı */

  /* Üçüncü kısım dilimleri: [dilim genişliği, yüzde]; son dilim sınırsız. */
  function dilim(birim) {
    return [[birim, 16], [birim, 15], [2 * birim, 14], [2 * birim, 13], [3 * birim, 11],
      [4 * birim, 8], [5 * birim, 5], [6 * birim, 3], [7 * birim, 2], [Infinity, 1]];
  }
  var AAUT = [
    {
      bas: "2026-11-03", bit: null, ad: "2026-2027 tarifesi", rg: "3 Kasım 2026, 33419",
      dilimler: dilim(800000), icraKapakAsil: false,
      maktu: { icra: 12500, tahliyeIcra: 26000, sulh: 40000, asliye: 62000, tuketici: 30000, fikri: 70000,
        idare: 40000, idareDurusmali: 52000, ortaklik: 52000 },
      arabuluculukYok: 10000, icraEsik: 78125, arabuluculukEsik: 62500
    },
    {
      bas: "2025-11-04", bit: "2026-11-02", ad: "2025-2026 tarifesi", rg: "4 Kasım 2025, 33067",
      dilimler: dilim(600000), icraKapakAsil: true,
      maktu: { icra: 9000, tahliyeIcra: 20000, sulh: 30000, asliye: 45000, tuketici: 22500, fikri: 55000,
        idare: 30000, idareDurusmali: 40000, ortaklik: 40000 },
      arabuluculukYok: 8000, icraEsik: 56250, arabuluculukEsik: 50000
    }
  ];
  /* HMK 326/2'nin manevi tazminat davaları yönünden iptali. */
  var MANEVI_IPTAL = "2025-12-14";

  /* --------------------------------------------------------- yardımcılar */
  function k(x) { return Math.round((x + 1e-9) * 100) / 100; }
  function harc(yil) {
    var h = HARC[yil || HARC_YILI];
    if (!h) throw new Error(yil + " harç tarifesi henüz girilmedi.");
    return h;
  }
  function pozitif(v, ad) {
    if (typeof v !== "number" || !isFinite(v) || v < 0) throw new Error(ad + " sıfır ya da pozitif bir sayı olmalı.");
    return v;
  }
  function tarife(tarih) {
    if (!tarih) return AAUT[0];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tarih)) throw new Error("Karar tarihini gün olarak girin.");
    for (var i = 0; i < AAUT.length; i++) if (tarih >= AAUT[i].bas) return AAUT[i];
    throw new Error("Araç 4 Kasım 2025 ve sonrasında verilen kararları hesaplar; daha eski karar için o günün tarifesi gerekir.");
  }
  /* 1136 m.27: pul, vekâletname sureti harcının %50 fazlası + %5. TBB bedeli
     tam liraya yuvarlayarak ilan ediyor (2026: 163,80 → 164). */
  function vekaletPulu(yil) { return Math.round(harc(yil).vekaletSuret * 1.5 * 1.05); }

  /* ------------------------------------------------------ vekâlet ücreti */
  function nispi(matrah, t) {
    var kalan = matrah, toplam = 0, adim = [];
    for (var i = 0; i < t.dilimler.length && kalan > 0; i++) {
      var d = t.dilimler[i], pay = Math.min(kalan, d[0]);
      toplam += pay * d[1] / 100;
      adim.push({ tutar: pay, oran: d[1], ucret: k(pay * d[1] / 100) });
      kalan -= pay;
    }
    return { ucret: k(toplam), adim: adim };
  }

  var TURLER = {
    alacak: { ad: "Para alacağı" },
    maddi: { ad: "Maddi tazminat", tazminat: true },
    manevi: { ad: "Manevi tazminat", tazminat: true },
    tasinmaz: { ad: "Taşınmazın aynı (tapu iptali, tescil, el atma)" },
    tahliye: { ad: "Tahliye", yillik: true, tumdenBir: true },
    kiraTespit: { ad: "Kira tespiti", yillik: true },
    nafaka: { ad: "Nafaka", yillik: true },
    maktu: { ad: "Değeri para ile ölçülmeyen dava", maktu: true, tumdenBir: true }
  };
  var MAHKEMELER = {
    asliye: { ad: "Asliye hukuk, ticaret, iş ya da aile", maktu: "asliye", basvurma: "asliye" },
    sulh: { ad: "Sulh hukuk", maktu: "sulh", basvurma: "sulh" },
    tuketici: { ad: "Tüketici", maktu: "tuketici", basvurma: "asliye" },
    fikri: { ad: "Fikrî ve sınai haklar", maktu: "fikri", basvurma: "asliye" },
    idare: { ad: "İdare (tam yargı ve iptal)", maktu: "idare", durusma: true },
    vergi: { ad: "Vergi", maktu: "idare", durusma: true, hepMaktu: true },
    sigorta: { ad: "Sigorta Tahkim Komisyonu", maktu: "asliye", besteBir: true }
  };

  function maktuUcret(t, mahkeme, durusmali) {
    var m = MAHKEMELER[mahkeme];
    if (!m) throw new Error("Mahkemeyi seçin.");
    return t.maktu[m.maktu + (m.durusma && durusmali ? "Durusmali" : "")];
  }

  /*
   * Mahkemenin karşı tarafa yükleyeceği vekâlet ücretleri.
   * g: { tarih, mahkeme, durusmali, tur, istenen, kabul, usulden, erken, katilmayan, dosya }
   *   istenen/kabul: TL; yıllık türlerde bir yıllık tutar.
   *   maktu ve tahliye türünde kabul, istenenin tamamı ya da 0'dır.
   * Dönen ucret null ise tarife o durum için açık kural koymuyor.
   */
  function vekalet(g) {
    var t = tarife(g.tarih), tur = TURLER[g.tur], mah = MAHKEMELER[g.mahkeme];
    if (!tur) throw new Error("Davanın konusunu seçin.");
    var mk = maktuUcret(t, g.mahkeme, g.durusmali);
    var istenen = tur.maktu ? 1 : pozitif(g.istenen, "Dava değeri");
    var kabul = tur.maktu ? (g.kabul ? 1 : 0) : pozitif(g.kabul, "Kabul edilen tutar");
    if (!tur.maktu && !istenen) throw new Error("Dava değerini girin.");
    if (kabul > istenen) throw new Error("Kabul edilen tutar dava değerinden büyük olamaz.");
    if (tur.tumdenBir && kabul && kabul !== istenen) throw new Error("Bu davada kısmi kabul hesaplanmıyor.");
    var ret = istenen - kabul, tamRet = kabul === 0;
    var manevIptal = g.tur === "manevi" && (!g.tarih || g.tarih >= MANEVI_IPTAL);

    function taban(miktar, kapak) {
      var n = nispi(miktar, t), u = n.ucret, not = [];
      if (u < mk) { u = mk; not.push("maktu"); }
      if (kapak && u > miktar) { u = miktar; not.push("kapak"); }
      return { ucret: u, nispi: n.ucret, kural: not };
    }
    function sabit(u, kural) { return { ucret: u, nispi: null, kural: kural ? [kural] : [] }; }

    var d, v;
    /* Davacı vekili lehine: kabul edilen kısım. */
    if (!kabul) d = sabit(0);
    else if (tur.maktu || mah.hepMaktu) d = sabit(mk, "maktuIs");
    else d = taban(kabul, !tur.yillik);

    /* Davalı vekili lehine: reddedilen kısım. */
    if (!ret) v = sabit(0);
    else if (tur.maktu || mah.hepMaktu) v = sabit(mk, "maktuIs");
    else if (tamRet && g.usulden) {
      var nu = nispi(ret, t).ucret;
      v = { ucret: Math.min(nu, mk), nispi: nu, kural: ["usulden"] };
    }
    else if (g.tur === "nafaka") v = tamRet ? sabit(null, "belirsiz") : sabit(0, "nafakaRet");
    else if (g.tur === "kiraTespit") v = sabit(null, "belirsiz");
    else if (g.tur === "tahliye") v = taban(ret, false);
    else if (tur.tazminat && tamRet) v = sabit(Math.min(mk, ret), mk > ret ? "tamRetKapak" : "tamRet");
    else if (manevIptal) v = sabit(0, "maneviIptal");
    else {
      v = taban(ret, true);
      if (tur.tazminat && v.ucret > d.ucret) { v.ucret = d.ucret; v.kural.push("davaciyiGecemez"); }
    }

    if (mah.besteBir && v.ucret) { v.ucret = k(v.ucret / 5); v.kural.push("besteBir"); }
    if (g.erken) [d, v].forEach(function (x) { if (x.ucret) { x.ucret = k(x.ucret / 2); x.kural.push("erken"); } });
    if (g.katilmayan === "davaci" && d.ucret) { d.ucret = k(d.ucret / 2); d.kural.push("katilmadi"); }
    if (g.katilmayan === "davali" && v.ucret) { v.ucret = k(v.ucret / 2); v.kural.push("katilmadi"); }

    var n = g.dosya === undefined ? 1 : g.dosya;
    if (!(n >= 1) || Math.floor(n) !== n) throw new Error("Dosya sayısı en az 1 olmalı.");
    var c = seriCarpan(n);
    d.toplam = d.ucret === null ? null : k(d.ucret * c);
    v.toplam = v.ucret === null ? null : k(v.ucret * c);
    return { tarife: t, maktu: mk, istenen: istenen, kabul: kabul, ret: ret, davaci: d, davali: v, dosya: n, carpan: c, tavanKat: 3 };
  }

  /* m.22: ilk 10 dosya tam, 11-50 %50, 51-100 %40, sonrası %25. */
  function seriCarpan(n) {
    var c = Math.min(n, 10);
    if (n > 10) c += (Math.min(n, 50) - 10) * 0.5;
    if (n > 50) c += (Math.min(n, 100) - 50) * 0.4;
    if (n > 100) c += (n - 100) * 0.25;
    return Math.round(c * 100) / 100;
  }

  /* m.11: icra takibinde vekâlet ücreti. surede: ödeme süresi içinde ödendi. */
  function icraVekalet(g) {
    var t = tarife(g.tarih), kural = [], u, n = null;
    if (g.tahliye) u = t.maktu.tahliyeIcra;
    else {
      var asil = pozitif(g.asil, "Asıl alacak"), miktar = asil + pozitif(g.islemis || 0, "İşlemiş faiz");
      if (miktar <= t.icraEsik) {
        var kapak = t.icraKapakAsil ? asil : miktar;
        u = t.maktu.icra; kural.push("maktu");
        if (u > kapak) { u = kapak; kural.push("kapak"); }
      } else { n = nispi(miktar, t); u = n.ucret; }
    }
    if (g.surede) { u = u * 0.75; kural.push("dortteUc"); }
    return { ucret: k(u), kural: kural, adim: n ? n.adim : [], tarife: t };
  }

  /* m.16/2: dava şartı arabuluculuk. */
  function arabuluculuk(g) {
    var t = tarife(g.tarih), kural = [], u;
    if (g.parasiz) {
      u = g.anlasma ? maktuUcret(t, g.mahkeme, g.durusmali) * 1.25 : t.arabuluculukYok;
      kural.push(g.anlasma ? "maktuArti" : "anlasamama");
      return { ucret: k(u), kural: kural, tarife: t };
    }
    var m = pozitif(g.tutar, "Uyuşmazlık tutarı");
    if (!m) throw new Error("Uyuşmazlık tutarını girin.");
    if (!g.anlasma) { u = t.arabuluculukYok; kural.push("anlasamama"); }
    else if (m <= t.arabuluculukEsik) { u = t.arabuluculukYok * 1.25; kural.push("maktuArti"); }
    else { u = nispi(m, t).ucret * 1.25; kural.push("nispiArti"); }
    if (u > m) { u = m; kural.push("kapak"); }
    return { ucret: k(u), kural: kural, tarife: t };
  }

  /* --------------------------------------------------------- dava harcı */
  function kararHarci(tur, deger, h) {
    if (TURLER[tur].maktu) return h.maktu;
    var r = tur === "nafaka" ? h.nafakaNispi : h.kararNispi;
    return Math.max(k(deger * r / 1000), h.maktu);
  }

  /*
   * Dava açılırken yatırılan para.
   * g: { mahkeme, tur, deger, cismani, davaci, davali, tebligat, vekil, kesif,
   *      tedbir, bilirkisi, icraPesin, tuketici }
   */
  function davaAcilis(g) {
    var h = harc(g.yil), tur = TURLER[g.tur], mah = MAHKEMELER[g.mahkeme];
    if (!tur) throw new Error("Davanın konusunu seçin.");
    if (!mah || !mah.basvurma) throw new Error("Mahkemeyi seçin.");
    var deger = tur.maktu ? 0 : pozitif(g.deger, "Dava değeri");
    if (!tur.maktu && !deger) throw new Error("Dava değerini girin.");
    var muaf = g.mahkeme === "tuketici" && !!g.tuketici;
    var bolen = tur.tazminat && g.cismani ? 20 : 4;
    var toplam = kararHarci(g.tur, deger, h);
    var ham = tur.maktu ? h.maktu : k(deger * (g.tur === "nafaka" ? h.nafakaNispi : h.kararNispi) / 1000 / bolen);
    var pesin = Math.max(ham, h.maktu);
    var mahsup = g.tur === "alacak" ? Math.min(pozitif(g.icraPesin || 0, "İcrada ödenen peşin harç"), pesin) : 0;
    var taraf = pozitif(g.davaci === undefined ? 1 : g.davaci, "Davacı sayısı") + pozitif(g.davali === undefined ? 1 : g.davali, "Davalı sayısı");
    if (taraf < 2 || Math.floor(taraf) !== taraf) throw new Error("En az bir davacı ve bir davalı olmalı.");
    var teb = pozitif(g.tebligat === undefined ? TEBLIGAT : g.tebligat, "Tebligat ücreti");
    var kal = {
      basvurma: muaf ? 0 : h.basvurma[mah.basvurma],
      pesin: muaf ? 0 : k(pesin - mahsup),
      tedbir: g.tedbir && !muaf ? h.tedbir : 0,
      kesif: g.kesif && !muaf ? h.kesif : 0,
      suret: g.vekil && !muaf ? h.vekaletSuret : 0,
      pul: g.vekil ? vekaletPulu(g.yil) : 0,
      avans: k(AVANS.kat * taraf * teb + AVANS.sabit),
      bilirkisi: pozitif(g.bilirkisi || 0, "Bilirkişi ve tanık avansı")
    };
    var top = 0;
    Object.keys(kal).forEach(function (a) { top += kal[a]; });
    return { g: g, harc: h, tur: tur, deger: deger, taraf: taraf, tebligat: teb, muaf: muaf, bolen: bolen,
      kararTam: toplam, pesinHam: ham, pesinTaban: ham < h.maktu, mahsup: muaf ? 0 : mahsup, pesinToplam: muaf ? 0 : pesin, kalemler: kal, toplam: k(top) };
  }

  /*
   * Dava bittiğinde kim ne öder (dava konusu para hariç).
   * a: davaAcilis sonucu
   * s: { sonuc: karar|feragat|kabul|sulh, kabul, asama: on|ilk|sonra,
   *      davaliVekil, tarih }
   * Gider avansının tamamı harcanmış sayılır: kullanılmayan kısım iade edilir.
   */
  function davaSonu(a, s) {
    var h = a.harc, g = a.g, tur = a.tur, son = s.sonuc || "karar";
    var kabul = son === "feragat" ? 0 : son === "kabul" ? (tur.maktu ? 1 : a.deger) : tur.maktu ? (s.kabul ? 1 : 0) : pozitif(s.kabul, "Kabul edilen tutar");
    if (!tur.maktu && kabul > a.deger) throw new Error("Kabul edilen tutar dava değerinden büyük olamaz.");
    if (son === "sulh" && !kabul) throw new Error("Anlaşılan tutarı girin.");
    if (tur.tumdenBir && kabul && !tur.maktu && kabul !== a.deger) throw new Error("Tahliye davasında kısmi kabul yok: kabulde oranı %100, retde %0 seçin.");
    var pay = son === "karar" ? 1 : s.asama === "sonra" ? 2 / 3 : 1 / 3;   /* HK m.22 */
    var karar = k((kabul && !tur.maktu ? kararHarci(g.tur, kabul, h) : h.maktu) * pay);
    var davaliOder = kabul > 0 && son !== "sulh";
    /* Tüketici davasını kaybeden tüketiciden harç alınmaz (6502 m.73/2). */
    if (a.muaf && !davaliOder) karar = 0;
    var pesin = a.pesinToplam, bakiye = k(Math.max(0, karar - pesin)), iade = k(Math.max(0, pesin - karar));

    /* Haklılık oranı (HMK 326/2); manevi tazminatta kısmi ret davacıya gider yüklemez. */
    var oran = !kabul ? 0 : tur.maktu ? 1 : kabul / a.deger;
    var iptal = g.tur === "manevi" && (!s.tarih || s.tarih >= MANEVI_IPTAL);
    if (iptal && kabul) oran = 1;
    var kl = a.kalemler;
    var gider = k(kl.basvurma + kl.tedbir + kl.kesif + kl.suret + kl.avans + kl.bilirkisi);

    var vd = 0, vv = 0, belirsiz = false, vek = null;
    if (son !== "sulh") {
      vek = vekalet({ tarih: s.tarih, mahkeme: g.mahkeme, tur: g.tur, istenen: a.deger, kabul: kabul, erken: son !== "karar" && s.asama === "on" });
      if (g.vekil) vd = vek.davaci.ucret || 0;
      if (s.davaliVekil !== false) { vv = vek.davali.ucret || 0; belirsiz = vek.davali.ucret === null; }
    }
    var giderDavali = son === "sulh" ? 0 : k(gider * oran), giderDavaci = k(gider - giderDavali);
    var davaci = k(giderDavaci + (davaliOder ? 0 : karar) + vv + kl.pul);
    var davali = k(giderDavali + (davaliOder ? karar : 0) + vd);
    return { sonuc: son, kabul: kabul, ret: tur.maktu ? (kabul ? 0 : 1) : k(a.deger - kabul), karar: karar, pay: pay, bakiye: bakiye, iade: iade,
      davaliOder: davaliOder, oran: oran, gider: gider, giderDavaci: giderDavaci, giderDavali: giderDavali,
      vekaletDavaci: vd, vekaletDavali: vv, belirsiz: belirsiz, vekalet: vek, pul: kl.pul, davaci: davaci, davali: davali,
      maneviIptal: iptal && kabul > 0 && kabul < a.deger };
  }

  /* ---------------------------------------------------------- kanuni faiz */
  function gunNo(t) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t || "")) throw new Error("Tarihleri gün olarak girin.");
    return Math.round(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8)) / 864e5);
  }
  /* Basit faiz, 365 gün; ilk gün sayılmaz, ödeme günü sayılır. sabit verilirse
     tek oran uygulanır. */
  function faizHesap(asil, bas, bit, sabit) {
    var a = gunNo(bas), b = gunNo(bit), donem = [];
    if (b < a) throw new Error("Ödeme tarihi takip tarihinden önce olamaz.");
    if (sabit !== undefined) donem.push({ gun: b - a, oran: pozitif(sabit, "Faiz oranı") });
    else {
      if (bas < KANUNI_FAIZ[0].bas) throw new Error("Kanuni faiz tablosu 2020'den başlıyor; daha eski takipte kendi oranınızı girin.");
      KANUNI_FAIZ.forEach(function (d, i) {
        /* Dönemin ilk günü bir önceki günden o güne işleyen faizi taşır. */
        var ilk = Math.max(a + 1, gunNo(d.bas)), son = i + 1 < KANUNI_FAIZ.length ? Math.min(b, gunNo(KANUNI_FAIZ[i + 1].bas) - 1) : b;
        if (son >= ilk) donem.push({ gun: son - ilk + 1, oran: d.oran });
      });
    }
    var t = 0;
    donem.forEach(function (d) { d.faiz = k(asil * d.oran / 100 * d.gun / 365); t += d.faiz; });
    return { faiz: k(t), gun: b - a, donem: donem, tahmini: sabit === undefined && bit > KANUNI_FAIZ_SON };
  }

  /* -------------------------------------------------------------- icra */
  var ASAMALAR = [
    { id: "surede", ad: "Ödeme süresi içinde", tahsil: "hacizOnce", surede: true },
    { id: "hacizOnce", ad: "Süre geçti, haciz yok", tahsil: "hacizOnce" },
    { id: "maas", ad: "Maaş haczinden kesilerek", tahsil: "maas" },
    { id: "hacizSonra", ad: "Hacizden sonra, satıştan önce", tahsil: "hacizSonra", islem: true },
    { id: "satis", ad: "Mal satılarak", tahsil: "satis", islem: true }
  ];
  var TAKIPLER = {
    ilamsiz: { ad: "İlamsız (genel haciz)", sure: 7, pesin: true },
    kambiyo: { ad: "Çek, senet (kambiyo)", sure: 10, pesin: true },
    ilamli: { ad: "İlamlı (mahkeme kararı)", sure: 7, pesin: false }
  };

  /*
   * g: { tur, asil, islemis, faiz (takip sonrası, TL) ya da faizOran + gun, borclu, tebligat, vekil, isci, konut,
   *      islem, diger, tarih }
   */
  function icra(g) {
    var h = harc(g.yil), tk = TAKIPLER[g.tur];
    if (!tk) throw new Error("Takip türünü seçin.");
    var asil = pozitif(g.asil, "Asıl alacak"), islemis = pozitif(g.islemis || 0, "İşlemiş faiz");
    if (!asil) throw new Error("Asıl alacağı girin.");
    var takip = k(asil + islemis), borclu = g.borclu === undefined ? 1 : g.borclu;
    if (!(borclu >= 1) || Math.floor(borclu) !== borclu) throw new Error("Borçlu sayısı en az 1 olmalı.");
    var teb = k(borclu * pozitif(g.tebligat === undefined ? TEBLIGAT : g.tebligat, "Tebligat ücreti"));
    var isci = !!g.isci && g.tur === "ilamli";
    var pesin = tk.pesin ? k(takip * h.icraPesin / 1000) : 0;
    var faiz = g.faiz !== undefined ? pozitif(g.faiz, "Takip sonrası faiz") : k(asil * pozitif(g.faizOran || 0, "Faiz oranı") / 100 * pozitif(g.gun || 0, "Gün sayısı") / 365);
    var suret = g.vekil ? h.vekaletSuret : 0, pul = g.vekil ? vekaletPulu(g.yil) : 0;
    var ac = { basvurma: isci ? 0 : h.icraBasvurma, pesin: pesin, suret: isci ? 0 : suret, pul: pul, tebligat: teb };
    ac.toplam = k(ac.basvurma + ac.pesin + ac.suret + ac.pul + ac.tebligat);
    var islem = k(pozitif(g.islem || 0, "Haciz ve satış işlemi sayısı") * h.disIslem), diger = pozitif(g.diger || 0, "Diğer masraflar");
    /* Takip başlangıç masrafı borçludan alınır (İİK 15, 59); pul borçlu hesabına konmaz. */
    var ilkMasraf = k(h.icraBasvurma + suret + teb);

    var asamalar = ASAMALAR.map(function (x) {
      var oran = h.tahsil[x.tahsil] * (g.konut ? 0.25 : 1);
      var tahsil = k(takip * oran / 100);
      var masraf = k(ilkMasraf + (x.islem ? islem + diger : 0));
      var vu = g.vekil ? icraVekalet({ tarih: g.tarih, asil: asil, islemis: islemis, surede: !!x.surede }).ucret : 0;
      var borcluToplam = k(takip + faiz + masraf + vu + tahsil);
      var cezaevi = k((takip + faiz) * CEZAEVI / 100);
      return { id: x.id, ad: x.ad, oran: oran, tahsil: tahsil, kalanTahsil: k(Math.max(0, tahsil - pesin)), masraf: masraf,
        vekalet: vu, faiz: faiz, borclu: borcluToplam, ek: k(borcluToplam - takip - faiz), cezaevi: cezaevi,
        alacakli: k(takip + faiz - cezaevi - pul),
        /* HK m.23: vazgeçmede yarısı; satıştan sonra tam. */
        vazgecme: x.id === "satis" ? tahsil : k(tahsil / 2) };
    });
    return { takip: takip, asil: asil, islemis: islemis, faiz: faiz, acilis: ac, asamalar: asamalar, sure: tk.sure, harc: h, isci: isci, tur: tk };
  }

  return {
    HARC: HARC, HARC_YILI: HARC_YILI, AVANS: AVANS, TEBLIGAT: TEBLIGAT, CEZAEVI: CEZAEVI, AAUT: AAUT, MANEVI_IPTAL: MANEVI_IPTAL,
    KANUNI_FAIZ: KANUNI_FAIZ, faizHesap: faizHesap,
    TURLER: TURLER, MAHKEMELER: MAHKEMELER, TAKIPLER: TAKIPLER, ASAMALAR: ASAMALAR,
    tarife: tarife, vekaletPulu: vekaletPulu, nispi: nispi, maktuUcret: maktuUcret, seriCarpan: seriCarpan,
    vekalet: vekalet, icraVekalet: icraVekalet, arabuluculuk: arabuluculuk,
    davaAcilis: davaAcilis, davaSonu: davaSonu, icra: icra, kurus: k
  };
});
