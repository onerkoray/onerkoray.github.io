/*!
 * "Kademeli emeklilik tablosu hangi teklifte var?" — TBMM'deki üç teklif metni,
 * basında dolaşan tablo ve yürürlükteki kural, aynı kariyer üzerinde.
 *
 * KAYNAK (8 Aralık 2026'da TBMM teklif sorgusu ve teklif metinleri okundu):
 *   2/2755 — Başkanlığa geliş 5.12.2024; Plan ve Bütçe (esas), Sağlık, Aile,
 *            Çalışma ve Sosyal İşler (tali), 6.12.2024; son durumu KOMİSYONDA.
 *            5510 geçici 9'a fıkra: giriş yılına göre yaş ve prim günü (a–j).
 *   2/3988 — 26.10.2026; aynı komisyonlar 28.10.2026; KOMİSYONDA. 5510'a
 *            geçici 113: süre, hizmet ve prim günü şartını sağlayıp yaşı
 *            sağlayamayanlara yazılı başvuruyla aylık. Madde metninde yaş yok.
 *   2/4068 — 16.11.2026; komisyonlar 18.11.2026; 24.11.2026 "Geri Alındığı
 *            İçin İade", son durumu GERİ ALINDI. 5510'a geçici 113: yalnız yaş
 *            kademeli (kadın 49→58, erkek 51→60), gün ve süre şartı aynı.
 *   Basın tablosu — 6.12.2026 tarihli bir haberde "taslak" diye verilen
 *            yaş/gün listesi. TBMM'deki üç metnin hiçbiriyle örtüşmüyor.
 *            Kaynağı: Emeklilikte Adalet Derneği'nin sitesindeki sunum
 *            (belgeler sayfası, 9.8.2026), s.5 "Önerilen kademeli yaş ile
 *            geçiş tablosu". 1999 ile 2000 orada tek satır; on giriş yılının
 *            hepsinde yaş ve gün aynı (8.12.2026'da sayfa görüntüsüyle okundu).
 *            Aynı tablo 2009 ve sonrası için 53/55 yaş, 7.200 gün öneriyor.
 *
 * Kariyer varsayımı: 4/a, ilk giriş 20 yaşında, kesintisiz yılda 360 gün,
 * borçlanma yok. Yürürlükteki kural ve gün/süre şartlarının tarihleri sitenin
 * emeklilik tarihi motorundan (ne-zaman-emekli-olurum/hesap.js) gelir; teklif
 * yalnız yaşı (ya da gün eşiğini) değiştirir, öteki koşullar motorun kendi
 * koşullarıdır.
 *
 * Lisans: MIT — Koray Öner
 */
"use strict";

var E = require("../../ne-zaman-emekli-olurum/hesap.js");

var SORGU = "2026-12-08";
var GIRIS_YASI = 20, YILLIK_GUN = 360;

/* Her satır: [giriş yılı, kadın yaşı, erkek yaşı, prim günü]. */
var METINLER = {
  t2755: { esas: "2/2755", gelis: "2024-12-05", komisyon: "2024-12-06", durum: "KOMİSYONDA",
    satirlar: [[1999, 43, 45, 6250], [2000, 43, 45, 6325], [2001, 43, 45, 6400], [2002, 43, 45, 6475],
      [2003, 44, 46, 6550], [2004, 45, 47, 6625], [2005, 46, 48, 6700], [2006, 47, 49, 6775],
      [2007, 48, 50, 6850], [2008, 49, 51, 6925]],
    /* Gerekçe tablosunda 2007 kadın için 6825 yazıyor; madde metni 6850. (a) bendi
       8/9/1999–31/12/2000'i kapsıyor, (b) de 2000'i: 2000 için iki satır var. */
    gerekce2007Kadin: 6825, aBendiSonu: "2000-12-31" },
  t3988: { esas: "2/3988", gelis: "2026-10-26", komisyon: "2026-10-28", durum: "KOMİSYONDA" },
  t4068: { esas: "2/4068", gelis: "2026-11-16", komisyon: "2026-11-18", iade: "2026-11-24", durum: "GERİ ALINDI",
    satirlar: [[1999, 49, 51], [2000, 50, 52], [2001, 51, 53], [2002, 52, 54], [2003, 53, 55],
      [2004, 54, 56], [2005, 55, 57], [2006, 56, 58], [2007, 57, 59], [2008, 58, 60]] },
  basin: { tarih: "2026-12-06", kaynak: "Emeklilikte Adalet Derneği", kaynakTarihi: "2026-08-09", sonrasi2009: [53, 55, 7200],
    satirlar: [[1999, 43, 45, 6400], [2000, 43, 45, 6400], [2001, 44, 46, 6475], [2002, 45, 47, 6550],
      [2003, 46, 48, 6625], [2004, 47, 49, 6700], [2005, 48, 50, 6775], [2006, 49, 51, 6850],
      [2007, 50, 52, 6925], [2008, 51, 53, 7000]] }
};

var YILLAR = [1999, 2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008];
function girisTarihi(yil) { return yil === 1999 ? "1999-10-01" : (yil === 2008 ? "2008-03-01" : yil + "-07-01"); }
function satir(metin, yil) { return metin.satirlar.filter(function (s) { return s[0] === yil; })[0]; }

function enGec(a, b) { return a > b ? a : b; }
function enErken(liste) { return liste.reduce(function (a, b) { return b < a ? b : a; }); }

/* Motorun yürürlükteki yolları; teklif yaşı değiştirir ya da kaldırır. */
function kisi(cinsiyet, yil, yillik) {
  yillik = yillik === undefined ? YILLIK_GUN : yillik;
  var giris = girisTarihi(yil), dogum = E.yardimci.ekle(giris, -GIRIS_YASI, 0, 0);
  var r = E.hesapla({ statu: "4a", cinsiyet: cinsiyet, dogum: dogum, ilkGiris: giris, primGun: 0, yillikGun: yillik, bugun: giris });
  if (r.grup !== "gecis") throw new Error("Giriş " + giris + " geçiş grubunda değil: " + r.grup);
  function yasliYollar(yeniYas) {
    return enErken(r.yollar.map(function (y) {
      var t = null;
      y.kosullar.forEach(function (k) {
        var d = k.tur === "yas" ? (yeniYas === null ? null : E.yardimci.ekle(dogum, yeniYas, 0, 0)) : k.tarih;
        if (d !== null && (t === null || d > t)) t = d;
      });
      return t;
    }));
  }
  function gunTarihi(T) { return E.yardimci.gunTarihi(0, T, yillik, giris).tarih; }
  var kad = cinsiyet === "kadin" ? 1 : 2;
  var s55 = satir(METINLER.t2755, yil), s68 = satir(METINLER.t4068, yil), sb = satir(METINLER.basin, yil);
  var t2755 = enGec(E.yardimci.ekle(dogum, s55[kad], 0, 0), gunTarihi(s55[3]));
  var sonuc = {
    cinsiyet: cinsiyet, yil: yil, yillik: yillik, giris: giris, dogum: dogum,
    yurur: r.tarih, yururYol: r.enErken.kod,
    /* 2/2755 "sigortalının lehine olan hükümleri hariç" der: yürürlükteki yol daha erkense o. */
    t2755: t2755 < r.tarih ? t2755 : r.tarih, t2755Yas: s55[kad], t2755Gun: s55[3],
    t3988: yasliYollar(null),
    t4068: yasliYollar(s68[kad]), t4068Yas: s68[kad],
    basin: enGec(E.yardimci.ekle(dogum, sb[kad], 0, 0), gunTarihi(sb[3])), basinYas: sb[kad], basinGun: sb[3],
    gun7000: gunTarihi(7000)
  };
  ["yurur", "t2755", "t3988", "t4068", "basin"].forEach(function (k) {
    var f = E.yardimci.fark(dogum, sonuc[k]);
    sonuc[k + "Yasi"] = f.yil;
    sonuc[k + "Erken"] = k === "yurur" ? null : E.yardimci.fark(sonuc[k], r.tarih);
  });
  return sonuc;
}

function tablo(cinsiyet) { return YILLAR.map(function (y) { return kisi(cinsiyet, y); }); }

/* 2/3988'de yaş kalkınca bağlayıcı şart gün ya da 25 yıl olur: çalışma yoğunluğuna duyarlılık. */
var YOGUNLUK = [360, 270, 180];
function yogunluk(cinsiyet, yil) {
  return YOGUNLUK.map(function (n) {
    var s = kisi(cinsiyet, yil, n);
    return { yillik: n, yurur: s.yurur, yururYasi: s.yururYasi, t3988: s.t3988, t3988Yasi: s.t3988Yasi };
  });
}

/* Şartı sorgu gününde dolmuş olanlar: kanun yürürlüğe girdiği gün başvurabilecek olanlar. */
function dolmusSayisi(cinsiyet, alan) {
  return tablo(cinsiyet).filter(function (s) { return s[alan] <= SORGU; }).length;
}

/* Basın tablosu üç metinden biriyle satır satır aynı mı? */
function basinEslesme() {
  var sonuc = {};
  ["t2755", "t4068"].forEach(function (m) {
    sonuc[m] = YILLAR.filter(function (y) {
      var a = satir(METINLER.basin, y), b = satir(METINLER[m], y);
      return a[1] === b[1] && a[2] === b[2] && (b.length < 4 || a[3] === b[3]);
    }).length;
  });
  return sonuc;
}

module.exports = {
  SORGU: SORGU, GIRIS_YASI: GIRIS_YASI, YILLIK_GUN: YILLIK_GUN, METINLER: METINLER, YILLAR: YILLAR,
  girisTarihi: girisTarihi, satir: satir, kisi: kisi, tablo: tablo, YOGUNLUK: YOGUNLUK, yogunluk: yogunluk, dolmusSayisi: dolmusSayisi, basinEslesme: basinEslesme
};
