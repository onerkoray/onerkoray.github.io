/*!
 * Türkiye ve emsalleri — hesap modülü.
 *
 * Veri: grafikler/emsal-verisi.js (tools/emsal-verisi.py yazar), kaynağı
 * veri.korayoner.dev'in açık API'si: /api/v1/karsilastirma.json. Değerler
 * kaynak kurumundur (Dünya Bankası, BIS, ILO, Eurostat, OECD).
 *
 * Bu modül sırayı ve medyanı API'den OKUMAZ, ülke değerlerinden YENİDEN
 * HESAPLAR: sayfadaki her sıra ve medyan buradan gelir. grafikler/emsal-test.js
 * ikisinin aynı çıktığını her CI koşusunda sınar; API'nin kuralı değişip site
 * değişmezse kırmızı.
 *
 * Kural (API ile aynı): sıra yüksekten düşüğe, 1 en yüksek; eşitlikte
 * Türkiye önce. Medyan, en düşük ve en yüksek Türkiye HARİÇ emsallerindir.
 * Toplamlar (AB-27) sıraya ve medyana girmez.
 *
 * Lisans: MIT — Koray Öner, https://korayoner.dev/
 */
(function (root, factory) {
  "use strict";
  var m = factory();
  if (typeof module === "object" && module.exports) module.exports = m;
  else root.Emsal = m;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var ULKE = {
    TUR: "Türkiye", BRA: "Brezilya", MEX: "Meksika", ZAF: "Güney Afrika", POL: "Polonya",
    HUN: "Macaristan", IND: "Hindistan", IDN: "Endonezya", CHL: "Şili", COL: "Kolombiya",
    ROU: "Romanya", EUU: "AB-27"
  };

  /* Sayfadaki gruplar: API'nin temaları okurun aradığı başlıklara toplanır. */
  var GRUPLAR = [
    { id: "fiyat", ad: "Fiyatlar ve faiz", temalar: ["enflasyon", "para-politikasi"] },
    { id: "buyume", ad: "Büyüme ve gelir", temalar: ["buyume"] },
    { id: "isgucu", ad: "İşgücü", temalar: ["isgucu"] },
    { id: "kredi", ad: "Kredi ve borç", temalar: ["bankacilik", "kamu-maliyesi"] },
    { id: "dis", ad: "Dış denge", temalar: ["dis-sektor", "dis-ticaret", "doviz-rezerv"] },
    { id: "toplum", ad: "Nüfus ve toplum", temalar: ["toplum"] }
  ];

  /* Satır adları. Yeni bir seri gelirse adı API başlığının ilk parçasından
     türer; sayfa bozulmaz, yalnız ad uzun kalabilir. */
  var KISA = {
    "wb-fp-cpi-totl-zg-tur": "Enflasyon, yıllık ortalama (DB)",
    "bis-tufe-yillik-tr": "Enflasyon, yıllık (BIS, aylık)",
    "eurostat-hicp-yillik-tr": "Enflasyon, HICP (AB tanımı)",
    "wb-ny-gdp-defl-kd-zg-tur": "GSYH deflatörü",
    "bis-politika-faizi-tr": "Politika faizi",
    "wb-fm-lbl-bmny-gd-zs-tur": "Geniş para (M2) / GSYH",
    "wb-ny-gdp-pcap-cd-tur": "Kişi başı GSYH, cari $",
    "wb-ny-gdp-pcap-pp-kd-tur": "Kişi başı GSYH, SGP",
    "wb-ny-gdp-mktp-kd-zg-tur": "Reel büyüme, yıllık",
    "oecd-gsyh-buyume-yillik-tr": "Reel büyüme, çeyreklik (OECD)",
    "wb-ne-gdi-ftot-zs-tur": "Sabit yatırım / GSYH",
    "wb-ny-gds-totl-zs-tur": "Yurt içi tasarruf / GSYH",
    "wb-ne-con-prvt-zs-tur": "Hane tüketimi / GSYH",
    "wb-nv-ind-manf-zs-tur": "İmalat katma değeri / GSYH",
    "wb-gb-xpd-rsdv-gd-zs-tur": "Ar-Ge harcaması / GSYH",
    "oecd-is-guveni-tr": "İş güveni (OECD)",
    "oecd-tuketici-guveni-tr": "Tüketici güveni (OECD)",
    "eurostat-ekonomik-guven-tr": "Ekonomik güven (Eurostat)",
    "wb-sl-uem-totl-zs-tur": "İşsizlik (DB, ILO modeli)",
    "ilo-issizlik-tr": "İşsizlik (ILO, anket)",
    "eurostat-issizlik-aylik-tr": "İşsizlik, aylık (Eurostat)",
    "ilo-isgucune-katilim-tr": "İşgücüne katılım",
    "ilo-kadin-isgucune-katilim-tr": "Kadınların işgücüne katılımı",
    "ilo-neet-tr": "Ne okulda ne işte gençler (15-24)",
    "ilo-kayitdisi-istihdam-tr": "Kayıt dışı istihdam",
    "ilo-emek-payi-tr": "Emeğin GSYH'deki payı",
    "eurostat-asgari-ucret-pps-tr": "Asgari ücret, SGS (PPS)",
    "bis-ozel-kredi-gsyh-tr": "Özel kesim kredisi / GSYH",
    "bis-kredi-acigi-tr": "Kredi açığı (eğilimden sapma)",
    "bis-borc-servis-orani-tr": "Özel kesim borç servis oranı",
    "wb-gc-dod-totl-gd-zs-tur": "Merkezi yönetim borcu / GSYH",
    "wb-gc-tax-totl-gd-zs-tur": "Vergi gelirleri / GSYH",
    "wb-bn-cab-xoka-gd-zs-tur": "Cari denge / GSYH",
    "wb-bx-klt-dinv-wd-gd-zs-tur": "Doğrudan yabancı yatırım / GSYH",
    "wb-dt-dod-dect-gn-zs-tur": "Dış borç / GSMG",
    "wb-ne-exp-gnfs-zs-tur": "İhracat / GSYH",
    "wb-ne-imp-gnfs-zs-tur": "İthalat / GSYH",
    "wb-fi-res-totl-mo-tur": "Rezerv, ay ithalat",
    "wb-sp-dyn-le00-in-tur": "Doğumda beklenen yaşam",
    "wb-si-pov-gini-tur": "Gini (gelir eşitsizliği)",
    "wb-sh-xpd-chex-gd-zs-tur": "Sağlık harcaması / GSYH",
    "wb-it-net-user-zs-tur": "İnternet kullananlar",
    "wb-sp-dyn-tfrt-in-tur": "Doğurganlık hızı",
    "wb-sp-pop-grow-tur": "Nüfus artışı",
    "wb-sp-pop-1564-to-zs-tur": "Çalışma çağı nüfus payı",
    "wb-sp-pop-dpnd-tur": "Yaş bağımlılık oranı",
    "wb-sp-pop-dpnd-ol-tur": "Yaşlı bağımlılık oranı"
  };

  /* Zaman içindeki grafikler: Türkiye, emsal medyanı ve emsal aralığı.
     Pencere, grafikler sayfasıyla aynı: 2005'ten bugüne. */
  var PANEL_BAS = 2005;
  var PANELLER = [
    { id: "bis-tufe-yillik-tr", ad: "Enflasyon, yıllık" },
    { id: "bis-politika-faizi-tr", ad: "Politika faizi" },
    { id: "ilo-kadin-isgucune-katilim-tr", ad: "Kadınların işgücüne katılımı" },
    { id: "bis-ozel-kredi-gsyh-tr", ad: "Özel kesim kredisi / GSYH" }
  ];

  function sayi(v, ondalik) {
    var d = ondalik == null ? 0 : ondalik;
    var s = Math.abs(v).toFixed(d).split(".");
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return (v < 0 && +Math.abs(v).toFixed(d) !== 0 ? "−" : "") + s.join(",");
  }

  function kisa(s) {
    return KISA[s.id] || s.baslik.split(/[,:]/)[0];
  }

  /* Birime göre okunuş. Ondalık, değerin büyüklüğünden: 18.599 $ ama %3,6. */
  function bicim(v, birim) {
    var a = Math.abs(v);
    var d = a >= 1000 ? 0 : a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 1 : 2;
    if (birim === "USD") return "$" + sayi(v, 0);
    if (birim === "PPS") return sayi(v, 0) + " SGS";
    if (birim === "yil") return sayi(v, 1) + " yıl";
    if (birim === "ay") return sayi(v, 1) + " ay";
    if (birim === "dogum") return sayi(v, 2);
    if (birim === "endeks") return sayi(v, 1);
    if (birim === "puan") return sayi(v, 1);
    if (birim === "yuzde-puan") return sayi(v, 1) + " puan";
    return "%" + sayi(v, d);
  }

  function medyan(dizi) {
    var s = dizi.slice().sort(function (a, b) { return a - b; });
    var n = s.length;
    if (!n) return null;
    return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  }

  /* Son dönemin özeti, ülke değerlerinden: sıra, toplam, medyan, aralık. */
  function konum(s) {
    var o = s.son;
    if (!o) return null;
    var tr = null, emsal = [];
    o.ulkeler.forEach(function (u) {
      if (u.kod === "TUR") tr = u.deger;
      else emsal.push(u);
    });
    if (tr == null) return null;
    var degerler = emsal.map(function (u) { return u.deger; });
    var ustte = degerler.filter(function (v) { return v > tr; }).length;
    return {
      donem: o.donem, tr: tr, emsal: emsal,
      sira: ustte + 1, toplam: degerler.length + 1,
      medyan: medyan(degerler),
      enDusuk: Math.min.apply(null, degerler), enYuksek: Math.max.apply(null, degerler),
      eksik: o.eksik || [], tarihsel: !!o.tarihsel
    };
  }

  function grubu(tema) {
    for (var i = 0; i < GRUPLAR.length; i++) if (GRUPLAR[i].temalar.indexOf(tema) >= 0) return GRUPLAR[i];
    return null;
  }

  /* Konum şeridi: her gösterge bir satır, kendi ölçeğinde. Sol uç değerlerin
     en düşüğü, sağ uç en yükseği (Türkiye dahil). Sıra gruplara göre. */
  function satirlar(V) {
    var cikti = [];
    GRUPLAR.forEach(function (g) {
      var grup = V.seriler.filter(function (s) { return g.temalar.indexOf(s.tema) >= 0; })
        .map(function (s) { return { s: s, k: konum(s) }; })
        .filter(function (x) { return x.k; });
      grup.sort(function (a, b) {
        return g.temalar.indexOf(a.s.tema) - g.temalar.indexOf(b.s.tema) ||
          a.k.sira / a.k.toplam - b.k.sira / b.k.toplam || (a.s.id < b.s.id ? -1 : 1);
      });
      if (grup.length) cikti.push({ grup: g, satirlar: grup });
    });
    return cikti;
  }

  function olcek(k) {
    var lo = Math.min(k.tr, k.enDusuk), hi = Math.max(k.tr, k.enYuksek);
    return function (v) { return hi === lo ? 50 : Math.round((v - lo) / (hi - lo) * 1000) / 10; };
  }

  /* Sayfanın manşet sayıları. Tarihsel (karşılaştırma dönemi eski) satırlar
     sayıma girmez. */
  function ozet(V) {
    var en = [], son = [], tumu = 0, tarihsel = 0, ustYari = 0;
    V.seriler.forEach(function (s) {
      var k = konum(s);
      if (!k) return;
      if (k.tarihsel) { tarihsel++; return; }
      tumu++;
      if (k.sira === 1) en.push(s);
      if (k.sira === k.toplam) son.push(s);
      if (k.tr > k.medyan) ustYari++;
    });
    var ulkeler = {};
    V.seriler.forEach(function (s) { s.emsal.forEach(function (u) { ulkeler[u] = true; }); });
    return {
      gosterge: tumu, tarihsel: tarihsel, enYuksek: en, enDusuk: son, medyanUstu: ustYari,
      ulkeler: Object.keys(ulkeler)
    };
  }

  /* Panel: dönem dönem Türkiye, emsal medyanı, en düşük, en yüksek. */
  function panel(V, id) {
    var s = V.seriler.filter(function (x) { return x.id === id; })[0];
    if (!s || !s.seyir) return null;
    var satir = s.seyir.filter(function (r) { return donemYil(r[0]) >= PANEL_BAS; }).map(function (r) {
      return { donem: r[0], tr: r[1], medyan: r[2], enDusuk: r[3], enYuksek: r[4], sira: r[5], toplam: r[6] };
    });
    var ust = satir.filter(function (r) { return r.tr > r.medyan; }).length;
    var son = satir[satir.length - 1];
    /* Türkiye'nin medyanın aynı tarafında kaldığı son kesintisiz dönem. */
    var taraf = son.tr > son.medyan, bas = satir.length - 1;
    while (bas > 0 && (satir[bas - 1].tr > satir[bas - 1].medyan) === taraf) bas--;
    return { seri: s, satir: satir, ustte: ust, son: son, taraf: taraf ? "ust" : "alt", kesintisizBas: satir[bas].donem };
  }

  /* "2026-11" → "Kasım 2026", "2026-Q2" → "2026'nın 2. çeyreği" yerine kısa: "2026 Ç2". */
  var AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  function donemYazi(d) {
    var m;
    if ((m = /^(\d{4})-(\d{2})$/.exec(d))) return AYLAR[+m[2] - 1] + " " + m[1];
    if ((m = /^(\d{4})-Q(\d)$/.exec(d))) return m[1] + " Ç" + m[2];
    if ((m = /^(\d{4})-S(\d)$/.exec(d))) return m[1] + " " + m[2] + ". yarı";
    return d;
  }
  /* Grafik ekseni için dönem → kesirli yıl. */
  function donemYil(d) {
    var m;
    if ((m = /^(\d{4})-(\d{2})$/.exec(d))) return +m[1] + (+m[2] - 0.5) / 12;
    if ((m = /^(\d{4})-Q(\d)$/.exec(d))) return +m[1] + (+m[2] * 3 - 1.5) / 12;
    if ((m = /^(\d{4})-S(\d)$/.exec(d))) return +m[1] + (+m[2] * 6 - 3) / 12;
    return +d + 0.5;
  }

  return {
    ULKE: ULKE, GRUPLAR: GRUPLAR, KISA: KISA, PANELLER: PANELLER, PANEL_BAS: PANEL_BAS,
    sayi: sayi, kisa: kisa, bicim: bicim, medyan: medyan, konum: konum, grubu: grubu,
    satirlar: satirlar, olcek: olcek, ozet: ozet, panel: panel, donemYazi: donemYazi, donemYil: donemYil
  };
});
