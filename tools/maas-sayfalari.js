/*!
 * maas-hesaplama/<tutar>-tl-brut-ne-kadar-net/ sayfalarini ve
 * maas-hesaplama/brut-net-tablosu/ sayfasini uretir.
 *
 * NEDEN VAR:
 * Bu 28 sayfa sablondan uretilmisti ve aralarindaki tek fark rakamlardi.
 * Olculdugunde gorunur metinlerinin kelime ortusmesi 0,813 cikti; komsu iki
 * sayfa arasindaki 34 farkli kelimenin 34'u de rakamdi. Bazi URL'ler GSC'de
 * "Kesfedildi - su anda dizine eklenmis degil" durumundaydi. Bu durum
 * tek basina benzerligin dizine alinmamaya neden oldugunu kanitlamaz.
 *
 * COZUM iki parcali:
 *   1) SECILI tutarlar (DETAYLI) o tutara OZGU, motordan uretilen bir bolum
 *      aliyor: dilim kirilmalarinin hangi ayda oldugu, asgari ucrete brut ve
 *      net oran farki, yillik efektif vergi yuku, SGK tavaninin devreye girip
 *      girmedigi, isveren maliyeti ve sabit net icin gereken brut. Bunlarin
 *      hepsi tutara gore gercekten degisiyor.
 *   2) Kalan tutarlar noindex aliyor ve sitemap'ten cikiyor. Silinmiyorlar;
 *      brut-net-tablosu'ndan erisilmeye ve kullaniciya hizmet etmeye devam
 *      ediyorlar, yalnizca dizine girmek icin yarismiyorlar.
 *
 * 28 EYLUL 2026 -- TABLOYA TOPLAMA (site sahibinin karari): ayrintili
 * sekiz sayfa da benzerligini kiramadi (sekiz kelimelik dizilerin
 * %23-25'i ortak; uretecle iki ayristirma denemesi basarisiz) ve GSC'de
 * "Tarandi - su anda dizine eklenmis degil" listesine dustu. Artik HICBIR
 * tutar sayfasi dizine acik degil: "X brut ne kadar net" sorusunu
 * brut-net-tablosu ile ana arac karsiliyor. Ayrintili bloklar okur icin
 * yerinde kaliyor. Bu yuzden iki liste ayri: DETAYLI blok alir,
 * DIZINE_ACIK robots ve sitemap'i belirler.
 *
 * 1 OCAK 2027 -- SAYFANIN TAMAMI URETECTE: Onceden bu betik yalnizca
 * MAAS-DETAY blogunu yaziyordu; baslik, meta, ozet kartlari, 12 aylik
 * bordro, SSS, JSON-LD ve tablo sayfasi bir kez yazilmis statik metindi ve
 * 2027 parametreleri girildiginde elle tasinmalari gerekiyordu. Artik
 * rakam tasiyan her bolge motordan yaziliyor. Yil tools/maas-yili.js'ten
 * gelir (parametrelerdeki en yeni yil); yeni yil girildiginde tek komut
 * sayfalari tasir, --check tasinmamis sayfayi yakalar.
 *
 * 2 OCAK 2027 -- ASGARI UCRETIN ALTINA DUSEN TUTAR (site sahibinin karari):
 * sayfasi silinir ve vercel.json'da brut-net-tablosu'na kalici olarak
 * yonlendirilir. 35.000 ve 40.000 TL 2027'de boyle kaldirildi (KALDIRILAN).
 * Yeni yilin asgari ucreti bir tutari daha asarsa betik yazmayi reddeder ve
 * ayni iki adimi ister; eski yilin rakamiyla duran ya da yanlis "net"
 * gosteren sayfa birakilmaz.
 *
 * Uretecin dogrulugu: `--yil 2026` ile calistirildiginda 28 sayfanin 20'sini
 * ve tabloyu bayt bayt ayni uretti (1 Ocak 2027, iki sayfa kaldirilmadan once). Kalan sekizde fark yalnizca
 * iki duzeltmeydi: alti sayfada gelir vergisi hucresi bir kurus (eski metin
 * 8.538,675'i asagi yuvarlamisti, satir toplami nete uymuyordu), iki sayfada
 * "Aralik'ta -203,09 TL net getirir" cumlesi (asagida, marjinal).
 *
 * Kullanim:
 *   node tools/maas-sayfalari.js           # sayfalari yaz, noindex uygula
 *   node tools/maas-sayfalari.js --check   # degisiklik gerekiyor mu (CI)
 *   node tools/maas-sayfalari.js --list    # hangi tutar ne durumda
 *   ... --yil 2026                         # en yeni yil yerine bu yil
 */
"use strict";

var fs = require("fs");
var path = require("path");
var B = require("../bordro/motor.js");
var MY = require("./maas-yili.js");
var NY = require("./maas-net-yonu.js");
/* Vergi kamasi ve zam yansimasi, yayimlanmis iki yazinin TEST EDILMIS
   modullerinden geliyor. Buraya formul kopyalamak yerine kural nerede
   olculduyse oradan okunuyor -- tools/ydo-tablosu.js ve
   tools/banka-tablosu.js de ayni yolu izliyor. */
var KAMA = require("../makaleler/vergi-kamasi-ucretin-gercek-yuku/kama.js");
var ZAM = require("../makaleler/zam-net-maasa-ne-kadar-yansir/zam.js");

var KOK = path.resolve(__dirname, "..");
/* Tablonun ve asgari ucretin ustundeki her tutar sayfasinin yili. */
var YIL = MY.enYeniYil();

/* Ayrintili blok alan tutarlar. Secim iki olcute dayaniyor: yuvarlak ve
   aranan rakamlar olmalari, ve her birinin farkli bir hikayesi olmasi -
   dilim yolculuklari, kirilma aylari ve tavan durumlari ayri. */
var DETAYLI = [50000, 60000, 75000, 100000, 150000, 200000, 300000];

/* Asgari ucretin altina dustugu icin silinip tabloya yonlendirilen tutarlar
   (yil: altina dustugu yil). Klasorun olmadigini ve vercel.json'daki
   yonlendirmeyi --check denetler. */
var KALDIRILAN = { 35000: 2027, 40000: 2027 };
var TABLO_YOLU = "/maas-hesaplama/brut-net-tablosu/";

/* Dizine acik tutar sayfalari. Bos: yukaridaki 28 Eylul kararina bakin.
   Buraya tutar eklemek yeni bir programatik sayfa ailesi acmaktir
   (AGENTS.md, "olcekli icerik istismari"). */
var DIZINE_ACIK = [];

var BAS = "<!-- MAAS-DETAY:BASLANGIC -->";
var BIT = "<!-- MAAS-DETAY:BITIS -->";
/* Sayfanin dizine girip girmeyecegi TEK bir satirdan okunmali.
   Onceden noindex, standart etiketin YANINA ekleniyordu ve sayfada
   birbiriyle celisen iki robots direktifi duruyordu; Google en
   kisitlayici olani uyguladigi icin sonuc dogruydu ama kural baska
   tarayicilar icin garanti degil ve iddia iki yere dagilmisti.
   Artik iki etiket arasinda gecis yapiliyor. */
var INDEKS = '<meta name="robots" content="index, follow, ' +
  'max-image-preview:large, max-snippet:-1">';
var NOINDEX = '<meta name="robots" content="noindex, follow">';

/* ------------------------------------------------------------- yardimcilar */

function fm(n) {
  return Number(n).toLocaleString("tr-TR", {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  });
}
function fm0(n) {
  return Number(n).toLocaleString("tr-TR", { maximumFractionDigits: 0 });
}
function oran(n, basamak) {
  return Number(n).toLocaleString("tr-TR", {
    minimumFractionDigits: basamak === undefined ? 1 : basamak,
    maximumFractionDigits: basamak === undefined ? 1 : basamak
  });
}
function yuzde(x) {
  return "%" + Number(x * 100).toLocaleString("tr-TR", { maximumFractionDigits: 0 });
}
/* %14, %21,75, binde 7,59: oranlar parametreden, metinde elle yazilmiyor. */
function yuzdeOran(x) {
  return "%" + Number(x * 100).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
}
function binde(x) {
  return Number(x * 1000).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
}

/* Turkce ek uyumu tahmin edilemiyor; 12 ay icin dogrusu tabloya yaziliyor.
   "Ekim'dır" ve "Şubat'dır" gibi hatalar uretilen metinde cok goze batiyor. */
var AY_DA = {
  "Ocak": "Ocak'ta", "Şubat": "Şubat'ta", "Mart": "Mart'ta",
  "Nisan": "Nisan'da", "Mayıs": "Mayıs'ta", "Haziran": "Haziran'da",
  "Temmuz": "Temmuz'da", "Ağustos": "Ağustos'ta", "Eylül": "Eylül'de",
  "Ekim": "Ekim'de", "Kasım": "Kasım'da", "Aralık": "Aralık'ta"
};

/* ELLE YAZILMIS yorumlar, YILA GORE. Uretilmiyorlar ve uretilmemeliler: bu
   sayfalari birbirinden ayiran tek sey bunlar. Ama icerdikleri olgu (hangi
   ayda dilim degisiyor, tavan asiliyor mu) parametreyle degisiyor: 2026
   metinleri 2027'de bes sayfada yanlis olurdu (ornek: 300.000 TL 2027'de
   SGK tavaninin altinda). Bu yuzden:
     - her yil kendi metnini alir; yeni yil girildiginde metni olmayan
       DETAYLI tutar betigi durdurur (eski yilin metni tasinmaz);
     - 2027'den itibaren her metin, dayandigi olguyu `dogrula` ile motora
       sorar; olgu degisirse betik yazmayi reddeder.
   Metindeki rakamlar elle yazilmaz, `a` (analiz) nesnesinden gelir. */
var YORUM = {
  2026: {
    40000: "Bu bant, asgari ücretin hemen üstündeki ilk basamaktır ve buradaki " +
      "asıl belirleyici gelir vergisi tarifesi değil, asgari ücret istisnasıdır. " +
      "İstisna herkese aynı tutarda uygulandığı için, asgari ücrete yakın " +
      "maaşlarda verginin neredeyse tamamını karşılar; yıllık efektif yükün " +
      "yüzde üçlerde kalmasının sebebi budur. Pratik sonucu şudur: bu seviyede " +
      "brüt zammın nete yansıması, daha yüksek maaşlardakine göre çok daha " +
      "yüksek oranda gerçekleşir. Aynı 5.000 TL'lik brüt artış, bu bantta " +
      "cebinize üst bantlardakinden belirgin biçimde fazla para bırakır.",

    50000: "Elli bin lira, çalışanların büyük bölümünün ilk kez \"maaşım neden " +
      "düştü?\" sorusunu sorduğu eşiktir. Sebebi tutarın kendisi değil, " +
      "kümülatif matrahın yıl içinde iki kez dilim atlamaya yetecek hızda " +
      "birikmesidir: bordroda tek bir değişiklik olmadığı hâlde net, yılın " +
      "ikinci yarısında görünür biçimde azalır. Bu seviyede maaş pazarlığı " +
      "yaparken ocak netini referans almak yanıltıcıdır; on iki aylık ortalama " +
      "net, gerçek yıllık kazancınızı çok daha doğru anlatır.",

    60000: "Altmış bin lirada dilim değişimi yılın ilk üçte birine kadar iner. " +
      "Bunun pratik anlamı, yılın büyük bölümünü ilk dilimin dışında " +
      "geçirmenizdir; ocak ve şubat aylarındaki net, yılın geri kalanını " +
      "temsil etmez. Bu bant aynı zamanda yan hakların değeriyle vergi " +
      "arasındaki dengenin değiştiği yerdir: yemek ve ulaşım gibi istisna " +
      "kapsamındaki ödemeler brüte eklenmediği için, aynı maliyetle verilen " +
      "yan hak, brüt zamdan daha fazla net değer taşıyabilir.",

    75000: "Yetmiş beş bin lirada kümülatif matrah mart ayında ikinci dilime " +
      "ulaşır; yani yılın daha ilk çeyreğinde ocak neti geride kalır. Bu " +
      "seviyeden itibaren net üzerinden anlaşmak yaygınlaşır, çünkü brüt " +
      "üzerinden yapılan sözleşmede çalışan yıl boyunca azalan bir net " +
      "görürken, net üzerinden yapılan sözleşmede artan yükü işveren üstlenir. " +
      "İki sözleşme tipinin işverene toplam maliyeti aynı değildir; farkı " +
      "görmek için aşağıdaki sabit net hesabına bakın.",

    100000: "Yüz bin lira yuvarlak bir rakam olduğu için sık aranır, ama bordroda " +
      "yuvarlaklığın bir karşılığı yoktur. Bu tutarda brütün yaklaşık altıda " +
      "biri gelir ve damga vergisine, yedide biri SGK ve işsizlik primine " +
      "gider; geriye kalan kısım da yıl içinde sabit değildir. Altı haneli " +
      "brüt maaşın net karşılığının çoğu kişiye beklediğinden düşük gelmesinin " +
      "sebebi, tarifedeki oranın ilan edilen brütün tamamına değil, kümülatif " +
      "matraha uygulanmasıdır.",

    150000: "Yüz elli bin lira, on iki ay boyunca aynı brütle çalışıldığında " +
      "yüzde otuz beşlik dilime ulaşan ilk banttır. Yılın son ayında girilen " +
      "bu dilim, aralık netini yılın en düşük seviyesine indirir; prim ve ikramiye " +
      "gibi ek ödemeler de aynı kümülatif matraha eklendiği için, yıl sonunda " +
      "ödenen bir primin vergi yükü yılın başında ödenenden belirgin biçimde " +
      "ağırdır. Ek ödemenin takvimi, bu seviyede tutarı kadar önemlidir.",

    200000: "İki yüz bin lirada üst dilime geçiş yılın son çeyreğine değil, " +
      "eylül ayına denk gelir. Yılın son dört ayı bu yüzden en ağır dönemdir ve " +
      "yıllık gelirin önemli bir bölümü en yüksek oranla vergilenir. Bu " +
      "seviyede şirket ortaklığı, serbest meslek ve ücretli çalışma arasındaki " +
      "vergi farkı da anlamlı hale gelir; aynı maliyetin farklı çalışma " +
      "biçimlerinde ne bıraktığını görmek için çalışma biçimi karşılaştırmasına " +
      "bakmakta yarar var.",

    300000: "Üç yüz bin lira, SGK prime esas kazanç tavanının aşıldığı banttır ve " +
      "bu, bordronun mantığını değiştirir. Tavana kadar prim kesilir, tavanın " +
      "üstündeki kısımdan kesilmez; dolayısıyla bu noktadan sonra brüt arttıkça " +
      "prim kesintisi sabit kalır ve artan yükün tamamı gelir vergisinden gelir. " +
      "Aynı sebeple emeklilik aylığına esas kazanç da tavanda durur: brütteki " +
      "artış emeklilik hakkınıza yansımaz, yalnızca vergi matrahını büyütür."
  },

  /* 40.000 TL 2027'de asgari ucretin altinda kaldi, sayfasi kaldirildi. */
  2027: {
    50000: {
      dogrula: function (a) {
        return kirilmaImi(a, [["Haziran", 0.20], ["Aralık", 0.27]]) &&
          a.ocakNet - a.aralikNet < 1000 && !!a.yukselis &&
          ["Haziran", "Temmuz", "Ağustos"].indexOf(a.dipAy) > -1;
      },
      metin: function (a) {
        return "Elli bin lira 2027'de netin yıl içinde en az oynadığı " +
          "bantlardan biridir: kümülatif matrah ikinci dilime ancak haziranda, " +
          "üçüncüye aralıkta ulaşır ve ocak ile aralık neti arasındaki fark bin " +
          "liranın altında kalır. Asıl dalgalanma yazın yaşanır. Net " +
          AY_DA[a.dipAy].toLocaleLowerCase("tr-TR").replace("'", "") + " " + fm(a.dipNet) +
          " TL ile dibi görür; asgari ücretlinin matrahı da ilk dilimi aştığında " +
          "istisna büyür ve net düştüğü yerden kısmen geri çıkar. Bu bantta ocak " +
          "neti yıllık kazancı pek yanıltmaz, ama yaz aylarındaki dibi bilmek aylık " +
          "bütçe için işe yarar.";
      }
    },

    60000: {
      dogrula: function (a) { return kirilmaImi(a, [["Mayıs", 0.20], ["Ekim", 0.27]]); },
      metin: function () {
        return "Altmış bin lirada ikinci dilime geçiş mayısta, üçüncüye geçiş " +
          "ekimde olur; son çeyrek bu yüzden ilk dört aydan belirgin biçimde daha " +
          "ağır geçer ve ocak neti yılın ortalamasını temsil etmez. Bu bant aynı " +
          "zamanda yan hakların değeriyle vergi arasındaki dengenin değiştiği " +
          "yerdir: yemek ve ulaşım gibi istisna kapsamındaki ödemeler brüte " +
          "eklenmediği için, aynı maliyetle verilen yan hak, brüt zamdan daha " +
          "fazla net değer taşıyabilir.";
      }
    },

    75000: {
      dogrula: function (a) { return kirilmaImi(a, [["Nisan", 0.20], ["Ağustos", 0.27]]); },
      metin: function () {
        return "Yetmiş beş bin lirada kümülatif matrah nisanda ikinci, ağustosta " +
          "üçüncü dilime ulaşır; yılın son beş ayı yüzde yirmi yedilik dilimde " +
          "geçer. Bu seviyeden itibaren net üzerinden anlaşmak yaygınlaşır, çünkü " +
          "brüt üzerinden yapılan sözleşmede çalışan yıl boyunca azalan bir net " +
          "görürken, net üzerinden yapılan sözleşmede artan yükü işveren üstlenir. " +
          "İki sözleşme tipinin işverene toplam maliyeti aynı değildir; farkı " +
          "görmek için aşağıdaki sabit net hesabına bakın.";
      }
    },

    100000: {
      dogrula: function (a) {
        return Math.round(a.yillikVergi / (a.tutar * 12) * 100) === 13 &&
          Math.round(a.yillikPrim / (a.tutar * 12) * 100) === 15;
      },
      metin: function () {
        return "Yüz bin lira yuvarlak bir rakam olduğu için sık aranır, ama " +
          "bordroda yuvarlaklığın bir karşılığı yoktur. Bu tutarda 2027'de " +
          "brütün yaklaşık yüzde on üçü gelir ve damga vergisine, yüzde on beşi " +
          "SGK ve işsizlik primine gider; geriye kalan kısım da yıl içinde sabit " +
          "değildir. Altı haneli brüt maaşın net karşılığının çoğu kişiye " +
          "beklediğinden düşük gelmesinin sebebi, tarifedeki oranın ilan edilen " +
          "brütün tamamına değil, kümülatif matraha uygulanmasıdır.";
      }
    },

    150000: {
      dogrula: function (a) {
        /* Nisandan sonra dilim degismiyor; mayistan sonra net hic dusmuyor. */
        var dusus = a.aylar.slice(5).some(function (m, i) {
          return m.net < a.aylar[4 + i].net - 0.005;
        });
        return kirilmaImi(a, [["Şubat", 0.20], ["Nisan", 0.27]]) && !dusus &&
          a.aylar[11].kumulatifMatrah < a.ucuncuDilimSiniri;
      },
      metin: function (a) {
        return "Yüz elli bin lira 2027'de yılın büyük bölümünü yüzde yirmi " +
          "yedilik dilimde geçirir: matrah şubatta ikinci, nisanda üçüncü dilime " +
          "girer ve yıl sonuna kadar orada kalır; yüzde otuz beşlik dilime " +
          "yetişmez. Mayıstan sonra net düşmez, yalnızca asgari ücret istisnası " +
          "büyüdüğü yaz aylarında biraz yükselir. Prim ve ikramiye gibi ek " +
          "ödemeler ise aynı kümülatif matraha eklenir: yıl sonunda ödenen bir " +
          "prim matrahı " + fm0(a.ucuncuDilimSiniri) + " liralık sınırın üstüne " +
          "taşırsa, primin o sınırı aşan kısmı yüzde otuz beşle vergilenir. Ek " +
          "ödemenin takvimi, bu seviyede tutarı kadar önemlidir.";
      }
    },

    200000: {
      dogrula: function (a) {
        return kirilmaImi(a, [["Şubat", 0.20], ["Mart", 0.27], ["Aralık", 0.35]]);
      },
      metin: function () {
        return "İki yüz bin lirada 2027'de yüzde otuz beşlik dilime ancak " +
          "aralıkta geçilir; marttan kasıma kadar dokuz ay yüzde yirmi yedilik " +
          "dilimde geçer ve aralık neti bir önceki aydan belirgin biçimde düşer. " +
          "Bu seviyede şirket ortaklığı, serbest meslek ve ücretli çalışma " +
          "arasındaki vergi farkı da anlamlı hale gelir; aynı maliyetin farklı " +
          "çalışma biçimlerinde ne bıraktığını görmek için çalışma biçimi " +
          "karşılaştırmasına bakmakta yarar var.";
      }
    },

    300000: {
      dogrula: function (a) {
        return !a.tavandaMi && a.oncekiYilTavan < a.tutar &&
          a.ilkDilim === 0.20 && kirilmaImi(a, [["Şubat", 0.27], ["Ağustos", 0.35]]);
      },
      metin: function (a) {
        return "Üç yüz bin lira 2027'de SGK prime esas kazanç tavanının altında " +
          "kalır: tavan " + fm0(a.oncekiYilTavan) + " liradan " + fm0(a.sgkTavan) +
          " liraya yükseldiği için brütün tamamından prim kesilir. Bunun iki yüzü " +
          "var: prim kesintisi bir önceki yıldakinden büyür, ama aynı sebeple " +
          "kazancın tamamı emeklilik aylığının hesabına girer. Gelir vergisinde " +
          "ise yıl yüzde yirmilik dilimle başlar, şubatta yüzde yirmi yediye, " +
          "ağustosta yüzde otuz beşe geçer; yılın son beş ayı en ağır dönemdir.";
      }
    }
  }
};

function kirilmaImi(a, beklenen) {
  if (a.kirilmalar.length !== beklenen.length) return false;
  return beklenen.every(function (b, i) {
    return a.kirilmalar[i].ay === b[0] && a.kirilmalar[i].yeni === b[1];
  });
}

/* Yil ortasi asgari ucret artisi cumlesi. 2026 cumlesi olgu bildiriyordu;
   parametrelere yeni girilen bir yil icin bilinen tek sey, artisin
   aciklanmadigidir. */
function araZamCumlesi(yil) {
  if (yil === 2026) return "2026'da yıl ortası asgari ücret artışı yoktur";
  return yil + " için yıl ortası asgari ücret artışı açıklanmadı";
}

function yorum(a) {
  var y = (YORUM[a.yil] || {})[a.tutar];
  if (!y) return null;
  if (typeof y === "string") return y;
  if (!y.dogrula(a)) {
    throw new Error(a.tutar + " TL (" + a.yil + ") yorum metninin dayandığı olgu " +
      "motorla uyuşmuyor; YORUM metnini düzeltin.");
  }
  return y.metin(a);
}

function sayfalar() {
  var dizin = path.join(KOK, "maas-hesaplama");
  return fs.readdirSync(dizin)
    .filter(function (a) { return /^\d+-tl-brut-ne-kadar-net$/.test(a); })
    .map(function (a) {
      var tutar = Number(a.split("-")[0]);
      return {
        ad: a, tutar: tutar, yil: MY.sayfaYili(tutar, YIL),
        yol: path.join(dizin, a, "index.html")
      };
    })
    .filter(function (x) { return fs.existsSync(x.yol); })
    .sort(function (a, b) { return a.tutar - b.tutar; });
}

/* --------------------------------------------------------------- hesaplama */

function analiz(tutar, YIL) {
  var brutler = [];
  for (var i = 0; i < 12; i++) brutler.push(tutar);
  var yil = B.hesaplaYil(brutler, YIL);
  var P = B.parametre(YIL);
  var d1 = B.donem(P, 1);
  var O = B.oranlarAy(P, 1);

  var aylar = yil.aylar;
  var kirilmalar = [];
  for (var m = 1; m < 12; m++) {
    if (aylar[m].dilim !== aylar[m - 1].dilim) {
      kirilmalar.push({
        ay: aylar[m].ayAdi,
        onceki: aylar[m - 1].dilim,
        yeni: aylar[m].dilim,
        net: aylar[m].net,
        dusus: aylar[m - 1].net - aylar[m].net,
        kumulatif: aylar[m].kumulatifMatrah
      });
    }
  }

  /* En sert dusus 12 ayin TAMAMINDAN bulunuyor. Yalnizca dilim degisim
     aylarina bakmak yanlis cevap veriyordu: gecis ayi kismi oldugu icin asil
     dusus cogu zaman ONU IZLEYEN ilk tam ayda gerceklesiyor. */
  var enSertDusus = null;
  var yukselis = null;
  for (var k = 1; k < 12; k++) {
    var fark = aylar[k].net - aylar[k - 1].net;
    if (fark < -0.005 && (!enSertDusus || fark < enSertDusus.fark)) {
      enSertDusus = { ay: aylar[k].ayAdi, fark: fark, net: aylar[k].net };
    }
    if (fark > 0.005 && (!yukselis || fark > yukselis.fark)) {
      yukselis = { ay: aylar[k].ayAdi, fark: fark, net: aylar[k].net };
    }
  }
  var dip = 0;
  for (var d = 1; d < 12; d++) if (aylar[d].net < aylar[dip].net - 0.005) dip = d;

  /* Dilim yolculugunun duraklari: her dilimde kac ay kalindigi ve o dilimdeki
     YERLESIK aylik net (gecis ayinin kismi neti degil, sonrasinda oturan tutar). */
  var duraklar = [];
  aylar.forEach(function (ay) {
    var son = duraklar[duraklar.length - 1];
    if (!son || son.dilim !== ay.dilim) {
      duraklar.push({ dilim: ay.dilim, ilk: ay.ayAdi, son: ay.ayAdi, net: ay.net, adet: 1 });
    } else {
      son.son = ay.ayAdi;
      son.net = ay.net;
      son.adet += 1;
    }
  });

  /* Marjinal kalan: 1.000 TL brut zam elinize ne kadar net getirir?
     Cevap hem tutara hem AYA gore degisiyor; ocak ile aralik arasindaki fark
     bu sayfalarda gosterilmeye deger bir sey. */
  var zam = 1000;
  var zamli = [];
  for (var z = 0; z < 12; z++) zamli.push(tutar + zam);
  var zamliYil = B.hesaplaYil(zamli, YIL);
  var marjinalOcak = zamliYil.aylar[0].net - aylar[0].net;
  var marjinalAralik = zamliYil.aylar[11].net - aylar[11].net;

  var ocakNet = aylar[0].net;
  var aralikNet = aylar[11].net;
  var yillikVergi = yil.toplam.gelirVergisi + yil.toplam.damga;
  var yillikPrim = aylar.reduce(function (t, a) { return t + a.sgk + a.issizlik; }, 0);

  /* Ocak netini yil boyu korumak icin gereken brut: netten brute cozucu
     kumulatif matrahi da hesaba katarak her ay icin ayri brut buluyor. */
  var sabitNetBrutler = B.nettenBruteYil(ocakNet, YIL, {});

  var onceki = B.yillar().indexOf(YIL - 1) > -1 ? B.donem(B.parametre(YIL - 1), 1) : null;

  return {
    yil: YIL,
    tutar: tutar,
    aylar: aylar,
    kirilmalar: kirilmalar,
    ocakNet: ocakNet,
    aralikNet: aralikNet,
    dipAy: aylar[dip].ayAdi,
    dipNet: aylar[dip].net,
    ortalamaNet: yil.toplam.net / 12,
    yillikNet: yil.toplam.net,
    yillikVergi: yillikVergi,
    yillikPrim: yillikPrim,
    efektif: yillikVergi / (tutar * 12),
    ilkDilim: aylar[0].dilim,
    sonDilim: aylar[11].dilim,
    ucuncuDilimSiniri: P.dilimler[2][0],
    asgariBrut: d1.asgariBrut,
    asgariNet: d1.asgariNet,
    brutKat: tutar / d1.asgariBrut,
    netKat: ocakNet / d1.asgariNet,
    sgkTavan: d1.sgkTavan,
    oncekiYilTavan: onceki ? onceki.sgkTavan : null,
    tavandaMi: tutar > d1.sgkTavan,
    primEsas: aylar[0].primEsas,
    oranlar: O,
    isverenMaliyeti: aylar[0].isverenMaliyeti,
    /* m.81/ı indirimi yıla ve sektöre göre (2026: imalat dışı 2, imalat 5 puan). */
    isverenIndirimli: aylar[0].isverenMaliyeti - aylar[0].primEsas * B.tesvikOrani(O, { tesvik: "genel" }),
    isverenImalat: aylar[0].isverenMaliyeti - aylar[0].primEsas * B.tesvikOrani(O, { tesvik: "imalat" }),
    indirimGenelPuan: B.tesvikOrani(O, { tesvik: "genel" }) * 100,
    indirimImalatPuan: B.tesvikOrani(O, { tesvik: "imalat" }) * 100,
    sabitNetAralikBrut: sabitNetBrutler[11],
    enSertDusus: enSertDusus,
    marjinalOcak: marjinalOcak,
    marjinalAralik: marjinalAralik,
    marjinalYillik: zamliYil.toplam.net - yil.toplam.net,
    yukselis: yukselis,
    duraklar: duraklar,
    profil: profil(tutar, aylar, P, d1, YIL)
  };
}

/* ÜCRET DÜZEYİNE ÖZGÜ OLGULAR.

   Bu sayfaların birbirinden ayrılması, aynı cümlelere farklı sayılar
   koymakla olmuyor — ölçüldü: sekiz sayfanın sekiz kelimelik dizilerinin
   %23'ü ortaktı ve paylaşılan kısım analizin kendisiydi. Ayrım, hangi
   OLGUNUN geçerli olduğundan doğmalı.

   Burada hesaplanan üç olgu ücret düzeyiyle birlikte gerçekten değişiyor:

     istisnaPayi  Asgari ücret istisnasının, tarife vergisinin ne kadarını
                  karşıladığı. 40.000 TL'de %79,7; 300.000 TL'de %6,3
                  (2026). Aradaki 12,6 katlık fark, iki ücret düzeyinde
                  bordroyu belirleyen şeyin BAŞKA olduğu anlamına geliyor.

     tavanDurumu  SGK prim tavanının altında mı, yeni genişleyen bantta mı,
                  üstünde mi. Üstündeyse bordronun mantığı değişiyor.

     dilimYolu    Yıl içinde görülen dilimlerin dizisi. Üç ayrı desen var
                  ve 300.000 TL %15 dilimini hiç görmüyor. */
function profil(tutar, aylar, P, d1, YIL) {
  var tarife = 0, istisna = 0;
  aylar.forEach(function (a) { tarife += a.vergiTarife; istisna += a.istisna; });

  /* Önceki yılın katsayısı, tavanın genişlediği bandı verir. */
  var eskiTavan = d1.asgariBrut * B.parametre(YIL - 1).tavanKatsayisi;

  var dilimler = [];
  aylar.forEach(function (a) {
    if (dilimler.indexOf(a.dilim) < 0) dilimler.push(a.dilim);
  });

  return {
    istisnaPayi: tarife > 0 ? istisna / tarife : 0,
    istisnaYillik: istisna,
    tavanDurumu: tutar > d1.sgkTavan ? "ustunde"
      : (tutar > eskiTavan ? "yeni-bant" : "altinda"),
    eskiTavan: eskiTavan,
    dilimYolu: dilimler,
    ilkDilimiGoruyorMu: dilimler.indexOf(P.dilimler[0][1]) >= 0,
    ustDilimeGiriyorMu: dilimler.indexOf(0.35) >= 0 || dilimler.indexOf(0.40) >= 0,
    kama: KAMA.ortalama(tutar, YIL),
    zamYansimasi: ZAM.yansima(tutar, YIL, 0.30)
  };
}

/* ------------------------------------------------------------------- metin */

/* Profilden metin.

   İLK DENEME BAŞARISIZ OLDU VE NEDENİ ÖLÇÜLDÜ. Önce üç eksende banda göre
   dallanan paragraflar yazıldı. Sonuç ters çıktı: sayfaların özgü kelime
   payı %37,1'den %33,2'ye DÜŞTÜ. Sebebi, sekiz sayfanın beşinin üç eksende
   de aynı banda düşmesi — üçü de birebir aynı paragrafı alıyordu. Bant
   dallanması, metin ekledikçe ORTAK kütleyi büyütüyor.

   Bu sürüm bağlayıcı nesri atıyor. Geriye kalan, her satırında o ücret
   düzeyine ait bir SAYI bulunan kısa bir tanım listesi: ortak dizgi
   üretmeyen, ama sayfanın taşımadığı bilgiyi taşıyan bir blok. */
function profilBolumu(a) {
  var pr = a.profil;
  var s = [];

  s.push('<h3 id="bu-duzeyde">' + fm0(a.tutar) + " TL düzeyinin kendine özgü sayıları</h3>");
  s.push("<dl class=\"maas-profil\">");

  s.push("<dt>İstisnanın karşıladığı vergi</dt><dd>%" + oran(pr.istisnaPayi * 100) +
    " (" + fm0(pr.istisnaYillik) + " TL)</dd>");

  s.push("<dt>Vergi kaması</dt><dd>%" + oran(pr.kama * 100) + "</dd>");

  s.push("<dt>%30 brüt zammın nete yansıması</dt><dd>%" +
    oran(pr.zamYansimasi * 100) + "</dd>");

  s.push("<dt>Dilim yolu</dt><dd>" +
    pr.dilimYolu.map(function (x) { return yuzde(x); }).join(" → ") + "</dd>");

  s.push("<dt>SGK prim tavanı (" + fm0(a.sgkTavan) + " TL)</dt><dd>" +
    (pr.tavanDurumu === "ustunde"
      ? "aşılıyor; tavan üstü prime tabi değil"
      : (pr.tavanDurumu === "yeni-bant"
        ? MY.yilDa(a.yil) + " genişleyen bandın içinde"
        : "ulaşılmıyor; kazancın tamamı prime tabi")) + "</dd>");

  s.push("</dl>");
  return s.join("\n");
}

function blok(a) {
  var basligiTutar = fm0(a.tutar);
  var s = [];

  s.push(BAS);
  s.push('<h3 id="kirilma">' + basligiTutar + " TL brütte yılın kırılma noktaları</h3>");

  if (a.kirilmalar.length === 0) {
    s.push("<p>" + basligiTutar + " TL brüt maaş yıl boyunca <strong>" + yuzde(a.ilkDilim) +
      "</strong> gelir vergisi diliminde kalır; kümülatif matrah bir üst dilime " +
      "ulaşmaz. Bu tutar aralığına özgü bir durumdur — daha yüksek maaşlarda " +
      "net, yıl içinde birkaç kez düşer.</p>");
  } else {
    var yol = a.duraklar.map(function (d) { return yuzde(d.dilim); }).join(" → ");
    s.push("<p>" + basligiTutar + " TL brüt maaş yıla <strong>" + yuzde(a.ilkDilim) +
      "</strong> gelir vergisi dilimiyle başlar ve yıl içinde " +
      (a.kirilmalar.length === 1 ? "bir kez" : a.kirilmalar.length + " kez") +
      " dilim değiştirir: <strong>" + yol + "</strong>. Brütünüz hiç değişmediği " +
      "hâlde net maaşınızın azalmasının sebebi, gelir vergisinin aylık kazanca " +
      "değil <a href=\"../../makaleler/maasim-neden-dustu/\">yıl başından beri " +
      "biriken kümülatif matraha</a> göre hesaplanmasıdır. Ocak'ta " +
      fm(a.ocakNet) + " TL olan net, Aralık'ta <strong>" + fm(a.aralikNet) +
      " TL</strong>'ye iner: yıl içinde " + fm(a.ocakNet - a.aralikNet) + " TL, " +
      "yani %" + oran((a.ocakNet - a.aralikNet) / a.ocakNet * 100) + " fark.</p>");

    s.push('<div class="table-scroll"><table class="payroll">');
    s.push('<caption class="visually-hidden">' + basligiTutar +
      " TL brüt maaşta gelir vergisi dilimi yolculuğu</caption>");
    s.push("<thead><tr><th>Dilim</th><th>Aylar</th><th>Ay sayısı</th>" +
      "<th>Yerleşik aylık net</th></tr></thead><tbody>");
    a.duraklar.forEach(function (d) {
      s.push("<tr><th>" + yuzde(d.dilim) + "</th><td>" +
        (d.ilk === d.son ? d.ilk : d.ilk + " – " + d.son) + "</td><td>" +
        d.adet + " ay</td><td><strong>" + fm(d.net) + "</strong></td></tr>");
    });
    s.push("</tbody></table></div>");
    s.push('<p class="muted-note table-note">Dilimin değiştiği ay kısmi bir aydır: ' +
      "matrahın bir bölümü eski, kalanı yeni oranla vergilenir. Tablodaki " +
      "<em>yerleşik aylık net</em>, o dilimde tam geçirilen ayların netidir.</p>");

    if (a.enSertDusus) {
      /* Bu cumle her tutarda ayni degil: kimi maasta en buyuk dusus dilimin
         degistigi ayda, kimisinde yeni dilimde tam gecirilen ILK ayda olur.
         Hangisi oldugunu iddia etmeden once kontrol ediyoruz. */
      var gecisAyiMi = a.kirilmalar.some(function (k) { return k.ay === a.enSertDusus.ay; });
      s.push("<p>Tek bir ayda görülen en büyük düşüş <strong>" +
        AY_DA[a.enSertDusus.ay] + "</strong> yaşanır: bir önceki aya göre <strong>" +
        fm(-a.enSertDusus.fark) + " TL</strong>. " +
        (gecisAyiMi
          ? "Bu, üst dilime geçilen aydır."
          : "Dikkat çekici olan şu: bu ay dilimin değiştiği ay değil, " +
            "<strong>yeni dilimde tam geçirilen ilk aydır</strong> — geçiş ayında " +
            "matrahın yalnızca bir bölümü yeni oranla vergilenir.") + "</p>");
    }
  }

  if (a.yukselis) {
    s.push("<p>Yıl boyunca net yalnızca düşmez: <strong>" + AY_DA[a.yukselis.ay] +
      "</strong> net " + fm(a.yukselis.fark) + " TL <strong>yükselir</strong>. " +
      "Sebebi bir zam değil — " + araZamCumlesi(a.yil) + ". " +
      "Asgari ücret istisnası, asgari ücretlinin ödeyeceği vergiye eşittir; " +
      "asgari ücretlinin kümülatif matrahı da üst dilime geçtiğinde bu istisna " +
      "büyür ve sizin verginizden düşülen tutar artar.</p>");
  }

  /* ÜCRET DÜZEYİNE ÖZGÜ BÖLÜM.
     Buradaki cümleler sayfadan sayfaya değişmiyor — hangi cümlelerin
     YAZILDIĞI değişiyor. İstisnanın ağırlığı, prim tavanıyla ilişki ve
     dilim yolu üç ayrı eşikte üç ayrı metin üretiyor. */
  s.push(profilBolumu(a));

  var yrm = yorum(a);
  if (yrm) {
    s.push('<h3 id="bant">' + basligiTutar + " TL bandında ne değişir?</h3>");
    s.push("<p>" + yrm + "</p>");
  }

  s.push('<h3 id="okuma">Bu rakamlar ne anlatıyor?</h3>');
  s.push("<ul>");

  s.push("<li><strong>Asgari ücretle farkı, brütte göründüğü kadar değil.</strong> " +
    basligiTutar + " TL brüt, " + fm0(a.asgariBrut) + " TL brüt asgari ücretin <strong>" +
    oran(a.brutKat, 2) + " katı</strong>. Ama Ocak neti (" + fm(a.ocakNet) +
    " TL) net asgari ücretin (" + fm(a.asgariNet) + " TL) yalnızca <strong>" +
    oran(a.netKat, 2) + " katı</strong>. Aradaki daralma, asgari ücret " +
    "istisnasının düşük maaşlarda oransal olarak çok daha büyük bir koruma " +
    "sağlamasından kaynaklanır.</li>");

  s.push("<li><strong>Yıllık efektif vergi yükü: %" + oran(a.efektif * 100) +
    "</strong> — yıl boyunca ödenen " + fm(a.yillikVergi) +
    " TL gelir ve damga vergisinin, " + fm0(a.tutar * 12) +
    " TL yıllık brüte oranı. Tarifedeki " + yuzde(a.sonDilim) +
    " oranından düşüktür; çünkü tarife kademelidir ve asgari ücrete isabet eden " +
    "vergi her ay hesaplanan vergiden düşülür.</li>");

  if (a.tavandaMi) {
    s.push("<li><strong>SGK tavanı bu maaşta devreye girer.</strong> " + a.yil + " prime esas " +
      "kazanç üst sınırı " + fm0(a.sgkTavan) + " TL'dir. " + basligiTutar +
      " TL brütün yalnızca " + fm0(a.primEsas) + " TL'lik kısmından SGK ve işsizlik " +
      "primi kesilir; kalan " + fm0(a.tutar - a.primEsas) + " TL prime tabi değildir. " +
      "Bu aralıkta brüt arttıkça prim kesintisi sabit kalır, artan yükün tamamı " +
      "gelir vergisinden gelir.</li>");
  } else {
    s.push("<li><strong>SGK tavanının altındadır.</strong> " + a.yil + " prime esas kazanç üst " +
      "sınırı " + fm0(a.sgkTavan) + " TL; " + basligiTutar + " TL brüt bu sınırın " +
      "altında kaldığı için SGK ve işsizlik primi brütün tamamı üzerinden kesilir.</li>");
  }

  s.push("<li><strong>İşverene aylık maliyeti " + fm(a.isverenMaliyeti) +
    " TL.</strong> İşveren SGK payı ve işsizlik primi dahildir. Prim indiriminden " +
    "yararlanan işverende maliyet imalat dışında " + a.indirimGenelPuan + " puanla <strong>" + fm(a.isverenIndirimli) +
    " TL</strong>'ye, imalatta " + a.indirimImalatPuan + " puanla <strong>" + fm(a.isverenImalat) +
    " TL</strong>'ye iner. Ayrıntı için <a href=\"../../maas-hesaplama/#mod-maliyet\">" +
    "işveren maliyeti hesaplama</a> aracına bakabilirsiniz.</li>");

  /* Aralik marjinali eksi cikabiliyor (2027'de 50.000 TL: -41,59): yil boyu
     biriken zam, aralik matrahinin daha buyuk kismini ust dilime tasiyor ve
     aralikta fazladan odenen vergi zammin kendisini asiyor. "-41,59 TL net
     getirir" okura bir sey anlatmiyor; bu durumda cumle sebebini soyluyor. */
  if (a.marjinalAralik < -0.005) {
    if (!(a.marjinalYillik > 0)) throw new Error(a.tutar + " TL: 1.000 TL zammın yıllık net getirisi artı değil.");
    s.push("<li><strong>1.000 TL brüt zam, elinize Ocak'ta " + fm(a.marjinalOcak) +
      " TL net getirir; Aralık'ta ise neti " + fm(-a.marjinalAralik) + " TL azaltır.</strong> " +
      "Yıl boyu biriken zam, aralık matrahının daha büyük kısmını üst dilime taşır; " +
      "o ay fazladan ödenen vergi zammın kendisini aşar. Zammın yılın toplamında " +
      "bıraktığı para yine artıdır, ama aylara eşit dağılmaz.</li>");
  } else {
    s.push("<li><strong>1.000 TL brüt zam, elinize " +
      (Math.abs(a.marjinalOcak - a.marjinalAralik) < 0.01
        ? "<strong>" + fm(a.marjinalOcak) + " TL</strong> net getirir"
        : "Ocak'ta " + fm(a.marjinalOcak) + " TL, Aralık'ta " +
          fm(a.marjinalAralik) + " TL net getirir") +
      ".</strong> Aynı zam, yılın hangi ayında yapıldığına göre farklı para " +
      "bırakır; zammın konuşulduğu ay, oranı kadar önemlidir.</li>");
  }

  if (a.kirilmalar.length > 0) {
    s.push("<li><strong>Net maaşı yıl boyu sabit tutmak isterseniz</strong> — yani her ay " +
      "elinize Ocak'taki gibi " + fm(a.ocakNet) + " TL geçsin isterseniz — brütün " +
      "Aralık ayında <strong>" + fm(a.sabitNetAralikBrut) + " TL</strong>'ye çıkması " +
      "gerekir. Net üzerinden anlaşan çalışanların sözleşmesinde brütün yıl içinde " +
      "artmasının sebebi budur.</li>");
  }

  s.push("</ul>");
  s.push(BIT);
  return s.join("\n");
}

/* ------------------------------------------------------------ tutar sayfasi

   Rakam tasiyan her bolge: baslik ve paylasim metaleri, JSON-LD, hero,
   ozet kartlari, 12 aylik bordro, kesinti paragrafi, MAAS-DETAY blogu,
   SSS, yakin tutarlar ve bilgilendirme. Menu, altbilgi, metodoloji blogu ve
   surum damgalari baska ureteclerin; onlara dokunulmuyor. */

function aciklama(a) {
  return MY.yilDa(a.yil) + " " + fm0(a.tutar) + " TL brüt maaşın neti: Ocak " +
    fm(a.ocakNet) + " TL, Aralık " + fm(a.aralikNet) + " TL, aylık ortalama " +
    fm(a.ortalamaNet) + " TL. Vergi dilimi etkisiyle 12 aylık bordro dökümü.";
}

function sssListesi(a, sekil) {
  var t = fm0(a.tutar), O = a.oranlar;
  return [
    [t + " TL brüt maaşın Ocak " + a.yil + " neti kaç TL?",
      "Ocak ayında " + fm(a.ocakNet) + " TL'dir. SGK (" + yuzdeOran(O.sgkIsci) + "), işsizlik (" +
      yuzdeOran(O.issizlikIsci) + "), asgari ücret istisnası düşülmüş gelir vergisi ve damga " +
      "vergisi kesintileri sonrası kalan tutardır."],
    [t + " TL brüt maaş yıl sonunda neden düşer?", NY.sssCevabi(sekil)],
    [t + " TL brüt maaşın işverene maliyeti nedir?",
      "İşveren SGK (" + yuzdeOran(O.sgkIsveren) + ") ve işsizlik (" + yuzdeOran(O.issizlikIsveren) +
      ") paylarıyla birlikte aylık toplam maliyet " + fm(a.isverenMaliyeti) + " TL'dir (teşviksiz)."]
  ];
}

function jsonLd(p, a, sss) {
  var url = "https://korayoner.dev/maas-hesaplama/" + p.ad + "/";
  var s = [];
  s.push('  <script type="application/ld+json">');
  s.push("{");
  s.push(' "@context": "https://schema.org",');
  s.push(' "@graph": [');
  s.push("  {");
  s.push('   "@type": "BreadcrumbList",');
  s.push('   "itemListElement": [');
  s.push('     { "@type": "ListItem", "position": 1, "name": "Ana Sayfa", "item": "https://korayoner.dev/" },');
  s.push('     { "@type": "ListItem", "position": 2, "name": "Araçlar", "item": "https://korayoner.dev/araclar/" },');
  s.push('     { "@type": "ListItem", "position": 3, "name": "Maaş ve bordro", "item": "https://korayoner.dev/araclar/#panel-net" },');
  s.push('     { "@type": "ListItem", "position": 4, "name": "Maaş Hesaplama", "item": "https://korayoner.dev/maas-hesaplama/" },');
  s.push('     { "@type": "ListItem", "position": 5, "name": "' + fm0(a.tutar) + ' TL Brüt", "item": "' + url + '" }');
  s.push("   ]");
  s.push("  },");
  s.push("  {");
  s.push('   "@type": "FAQPage",');
  s.push('   "mainEntity": [');
  sss.forEach(function (q, i) {
    s.push("    {");
    s.push('     "@type": "Question",');
    s.push('     "name": "' + NY.jsonKacis(q[0]) + '",');
    s.push('     "acceptedAnswer": {');
    s.push('      "@type": "Answer",');
    s.push('      "text": "' + NY.jsonKacis(q[1]) + '"');
    s.push("     }");
    s.push("    }" + (i < sss.length - 1 ? "," : ""));
  });
  s.push("   ]");
  s.push("  }");
  s.push(" ]");
  s.push("}");
  s.push("</script>");
  return s.join("\n");
}

function govde(p, a, sekil, sss, komsular, tabloYili) {
  var t = fm0(a.tutar), O = a.oranlar, ay0 = a.aylar[0];
  var s = [];
  s.push('    <section class="hero" aria-labelledby="hero-title">');
  s.push('      <div class="wrap hero-inner">');
  s.push('        <p class="eyebrow">' + a.yil + " parametreleriyle · Hazır hesap</p>");
  s.push('        <h1 id="hero-title">' + t + " TL Brüt Maaş Ne Kadar Net? (" + a.yil + ")</h1>");
  s.push('        <p class="lede">' + a.yil + " yılında aylık <strong>" + t + " TL brüt</strong> maaşın neti Ocak ayında");
  s.push("        <strong>" + fm(a.ocakNet) + " TL</strong>, Aralık ayında <strong>" + fm(a.aralikNet) + " TL</strong>, on iki aylık");
  s.push("        ortalaması <strong>" + fm(a.ortalamaNet) + " TL</strong>'dir. Aşağıda ay ay tam bordro dökümünü bulabilirsiniz.</p>");
  s.push("      </div>");
  s.push("    </section>");
  s.push('    <section class="calc">');
  s.push('      <div class="wrap">');
  s.push('        <div class="sum-grid">');
  function kart(etiket, deger, not) {
    s.push('          <div class="sum-card"><span class="sum-label">' + etiket +
      '</span><strong class="sum-value">' + deger + '</strong><span class="sum-note">' + not + "</span></div>");
  }
  var enYuksek = a.aylar.every(function (m) { return m.net <= a.ocakNet + 0.005; });
  kart("Ocak net maaş", fm(a.ocakNet) + " TL", enYuksek ? "Yılın en yüksek neti" : "Yıl başı neti");
  kart("Aralık net maaş", fm(a.aralikNet) + " TL", a.kirilmalar.length ? "Vergi dilimi sonrası" : "Yıl sonu neti");
  kart("Aylık ortalama net", fm(a.ortalamaNet) + " TL", "12 aylık ortalama");
  kart("Yıllık toplam net", fm(a.yillikNet) + " TL", "12 ay toplamı");
  kart("Yıllık vergi + damga", fm(a.yillikVergi) + " TL", "İstisna sonrası ödenen");
  kart("İşverene aylık maliyet", fm(a.isverenMaliyeti) + " TL", "Teşviksiz toplam");
  s.push("        </div>");
  s.push('        <div class="table-scroll"><table class="payroll"><caption class="visually-hidden">12 aylık bordro dökümü</caption>');
  s.push("<thead><tr><th>Ay</th><th>Brüt</th><th>SGK " + yuzdeOran(O.sgkIsci) + "</th><th>İşsizlik " +
    yuzdeOran(O.issizlikIsci) + "</th><th>Gelir vergisi</th><th>Damga</th><th>Net maaş</th></tr></thead><tbody>" +
    a.aylar.map(function (m) {
      return "<tr><th>" + m.ayAdi + "</th><td>" + fm(m.brut) + "</td><td>" + fm(m.sgk) + "</td><td>" +
        fm(m.issizlik) + "</td><td>" + fm(m.gelirVergisi) + "</td><td>" + fm(m.damga) +
        "</td><td><strong>" + fm(m.net) + "</strong></td></tr>";
    }).join("") + "</tbody></table></div>");
  s.push('        <p class="muted-note table-note">Hesaplamada ' + a.yil + " gelir vergisi tarifesi, " +
    fm0(a.sgkTavan) + " TL SGK tavanı, asgari ücret gelir/damga vergisi istisnası ve binde " +
    binde(O.damga) + ' damga vergisi esas alınmıştır. Farklı bir tutar için <a href="../">maaş hesaplama aracını</a> kullanın.</p>');
  s.push("      </div>");
  s.push("    </section>");
  s.push('    <article class="content">');
  s.push('      <div class="wrap prose">');
  s.push("        <h2>" + t + " TL brüt maaşın kesinti dökümü</h2>");
  s.push("        <p>Ocak ayında " + t + " TL brütten <strong>" + fm(ay0.sgk) + " TL SGK işçi payı</strong> (" +
    yuzdeOran(O.sgkIsci) + "),");
  s.push("        <strong>" + fm(ay0.issizlik) + " TL işsizlik sigortası</strong> (" + yuzdeOran(O.issizlikIsci) +
    "), asgari ücret istisnası düşüldükten sonra");
  s.push("        <strong>" + fm(ay0.gelirVergisi) + " TL gelir vergisi</strong> ve <strong>" + fm(ay0.damga) +
    " TL damga vergisi</strong> kesilir;");
  s.push("        ele geçen net tutar <strong>" + fm(a.ocakNet) + " TL</strong> olur. Gelir vergisi kümülatif matraha göre");
  s.push("        " + NY.govdeCumlesi(sekil) + "</p>");
  s.push("        " + (DETAYLI.indexOf(a.tutar) > -1 ? blok(a) + "\n" : "") + "<h3>Sık sorulan sorular</h3>");
  s.push('        <div class="faq-list">');
  sss.forEach(function (q) {
    s.push("          <details><summary>" + q[0] + "</summary><p>" + q[1] + "</p></details>");
  });
  s.push("        </div>");
  s.push("        <h3>Yakın tutarlar</h3>");
  s.push("        <ul>");
  komsular.forEach(function (k) {
    s.push('          <li><a href="../' + k.ad + '/">' + fm0(k.tutar) + " TL brüt ne kadar net?</a></li>");
  });
  s.push('          <li><a href="../brut-net-tablosu/">' + tabloYili + " brüt–net maaş tablosu (tüm tutarlar)</a></li>");
  s.push('          <li><a href="../">Brüt Net Maaş Hesaplama aracı</a> — istediğiniz tutarı hesaplayın</li>');
  s.push("        </ul>");
  s.push('        <p class="disclaimer muted"><strong>Bilgilendirme:</strong> Tutarlar ' + a.yil +
    " genel bordro parametreleriyle bilgilendirme amaçlı hesaplanmıştır; engellilik indirimi, BES, " +
    "özel sigorta ve teşvikler dahil değildir.</p>");
  s.push("      </div>");
  s.push("    </article>");
  return s.join("\n");
}

/* Bir kalibi tam olarak BIR kez bulup degistirir; bulamazsa sayfanin
   beklenen iskeletten saptigini soyler, sessizce gecmez. */
function tekDegistir(s, desen, yeni, ad, dosya) {
  var hepsi = s.match(new RegExp(desen.source, desen.flags.replace("g", "") + "g")) || [];
  if (hepsi.length !== 1) {
    throw new Error(dosya + ": '" + ad + "' " + hepsi.length + " kez bulundu (1 bekleniyordu)");
  }
  return s.replace(desen, function () { return yeni; });
}

function tutarSayfasi(icerik, p, a, komsular, tabloYili) {
  var sekil = NY.sekil(a.tutar, a.yil);
  var sss = sssListesi(a, sekil);
  var t = fm0(a.tutar);
  var baslik = t + " TL Brüt Maaş Ne Kadar Net? (" + a.yil + " Ay Ay Bordro)";
  var s = icerik;
  s = tekDegistir(s, /<title>[^<]*<\/title>/, "<title>" + t + " TL Brüt Maaş Ne Kadar Net? " + a.yil +
    " | Koray Öner</title>", "title", p.ad);
  s = tekDegistir(s, /<meta name="description" content="[^"]*">/,
    '<meta name="description" content="' + aciklama(a) + '">', "description", p.ad);
  s = tekDegistir(s, /<meta property="og:title" content="[^"]*">/,
    '<meta property="og:title" content="' + baslik + ' | Koray Öner">', "og:title", p.ad);
  s = tekDegistir(s, /<meta property="og:description" content="[^"]*">/,
    '<meta property="og:description" content="' + aciklama(a) + '">', "og:description", p.ad);
  s = tekDegistir(s, /<meta property="og:image:alt" content="[^"]*">/,
    '<meta property="og:image:alt" content="' + baslik + '">', "og:image:alt", p.ad);
  s = tekDegistir(s, /  <script type="application\/ld\+json">[\s\S]*?<\/script>/,
    jsonLd(p, a, sss), "JSON-LD", p.ad);
  s = tekDegistir(s, /    <section class="hero"[\s\S]*?\n    <\/article>/,
    govde(p, a, sekil, sss, komsular, tabloYili), "gövde", p.ad);
  return robots(s, DIZINE_ACIK.indexOf(a.tutar) > -1);
}

/* noindex: yalnizca dizine girmeyecek sayfalarda bulunmali.
   Etiket EKLENMIYOR, DEGISTIRILIYOR -- sayfada tek robots satiri kalir. */
function robots(icerik, indexlensin) {
  var s = icerik;
  var noindexVar = s.indexOf(NOINDEX) > -1;
  var indeksVar = s.indexOf(INDEKS) > -1;
  if (!noindexVar && !indeksVar) {
    throw new Error("robots etiketi bulunamadi: " + (s.match(
      /<meta name="robots"[^>]*>/) || ["(hic yok)"])[0]);
  }
  if (!indexlensin && !noindexVar) {
    s = s.replace(INDEKS, NOINDEX);
  } else if (indexlensin && !indeksVar) {
    s = s.replace(NOINDEX, INDEKS);
  }
  /* Eski surumun biraktigi ikinci etiket varsa temizlensin. */
  if (s.indexOf(NOINDEX) > -1 && s.indexOf(INDEKS) > -1) {
    s = s.replace(INDEKS + "\n  ", "").replace(INDEKS, "");
  }
  return s;
}

/* ------------------------------------------------------------ tablo sayfasi */

function tabloSayfasi(icerik, liste, analizler, tabloYili) {
  var satirlar = liste;
  var ilk = fm0(satirlar[0].tutar), son = fm0(satirlar[satirlar.length - 1].tutar);
  var a0 = analizler[satirlar[0].tutar];
  var Y = tabloYili, dosya = "brut-net-tablosu";
  var aralik = ilk + " TL'den " + son + " TL'ye kadar brüt maaşların";
  var s = icerik;

  /* "Ocak'ta en yüksektir" iddiası her satırda doğru olmalı. */
  satirlar.forEach(function (p) {
    var a = analizler[p.tutar];
    if (!a.aylar.every(function (m) { return m.net <= a.ocakNet + 0.005; })) {
      throw new Error(p.tutar + " TL'de Ocak neti yılın en yükseği değil; tablo metnini düzeltin.");
    }
  });

  s = tekDegistir(s, /<title>[^<]*<\/title>/, "<title>" + Y + " Brüt–Net Maaş Tablosu | Koray Öner</title>", "title", dosya);
  s = tekDegistir(s, /<meta name="description" content="[^"]*">/,
    '<meta name="description" content="' + (Y + " brüt net maaş tablosu: " + aralik +
      " net karşılıkları ve her tutar için ay ay bordro dökümü.").replace(/'/g, "&#x27;") + '">', "description", dosya);
  s = tekDegistir(s, /<meta property="og:title" content="[^"]*">/,
    '<meta property="og:title" content="' + Y + ' Brüt–Net Maaş Tablosu (Ay Ay Net Karşılıklar) | Koray Öner">', "og:title", dosya);
  s = tekDegistir(s, /<meta property="og:description" content="[^"]*">/,
    '<meta property="og:description" content="' + Y + " brüt net maaş tablosu: " + aralik +
    ' Ocak, Aralık ve ortalama net karşılıkları. Her tutar için ay ay 12 aylık bordro dökümü.">', "og:description", dosya);
  s = tekDegistir(s, /<meta property="og:image:alt" content="[^"]*">/,
    '<meta property="og:image:alt" content="' + Y + ' Brüt–Net Maaş Tablosu (Ay Ay Net Karşılıklar)">', "og:image:alt", dosya);
  s = tekDegistir(s, /"name": "\d{4} Brüt–Net Tablosu"/, '"name": "' + Y + ' Brüt–Net Tablosu"', "JSON-LD iz", dosya);
  s = tekDegistir(s, /<\/span> \d{4} Brüt–Net Tablosu\n/, "</span> " + Y + " Brüt–Net Tablosu\n", "görünür iz", dosya);

  var g = [];
  g.push('    <section class="hero" aria-labelledby="hero-title">');
  g.push('      <div class="wrap hero-inner">');
  g.push('        <p class="eyebrow">' + Y + " parametreleriyle · Hazır tablo</p>");
  g.push('        <h1 id="hero-title">' + Y + " Brüt–Net Maaş Tablosu</h1>");
  g.push('        <p class="lede">Sık aranan brüt maaş tutarlarının ' + Y + " net karşılıkları. Gelir vergisi kümülatif");
  g.push("        hesaplandığı için net maaş yıl içinde değişir; tabloda Ocak, Aralık ve 12 aylık ortalama birlikte");
  g.push("        verilmiştir. Her tutarın bağlantısında ay ay tam bordro dökümü bulunur.</p>");
  g.push("      </div>");
  g.push("    </section>");
  g.push('    <section class="calc">');
  g.push('      <div class="wrap">');
  g.push('        <div class="table-scroll"><table class="payroll">');
  g.push('          <caption class="visually-hidden">' + Y + " brüt–net maaş tablosu</caption>");
  g.push("          <thead><tr><th>Brüt maaş</th><th>Ocak neti (TL)</th><th>Aralık neti (TL)</th><th>Aylık ortalama (TL)</th></tr></thead>");
  g.push("          <tbody>");
  satirlar.forEach(function (p) {
    var a = analizler[p.tutar];
    g.push('<tr><th><a href="../' + p.ad + '/">' + fm0(p.tutar) + " TL</a></th><td>" + fm(a.ocakNet) +
      "</td><td>" + fm(a.aralikNet) + "</td><td>" + fm(a.ortalamaNet) + "</td></tr>");
  });
  g.push("          </tbody>");
  g.push("        </table></div>");
  g.push('        <p class="muted-note table-note">Listede olmayan bir tutar için <a href="../">Brüt Net Maaş Hesaplama aracını</a> kullanın; netten brüte de hesaplar.</p>');
  g.push("      </div>");
  g.push("    </section>");
  g.push('    <article class="content">');
  g.push('      <div class="wrap prose">');
  g.push("        <h2>Tablo nasıl okunur?</h2>");
  g.push("        <p>Türkiye'de gelir vergisi yılbaşından itibaren biriken kümülatif matraha uygulanır. Bu yüzden aynı");
  g.push("        brüt maaşın neti Ocak'ta en yüksektir ve biriken matrah üst vergi dilimlerine girdikçe düşer.");
  g.push("        İş görüşmesinde teklif edilen brütü değerlendirirken tek bir aya değil, <strong>12 aylık ortalamaya</strong>");
  g.push("        bakmak en doğru sonucu verir. Hesaplamalarda " + Y + " vergi tarifesi, SGK tavanı (" + fm0(a0.sgkTavan) + " TL),");
  g.push("        asgari ücret istisnası ve binde " + binde(a0.oranlar.damga) + " damga vergisi esas alınmıştır.</p>");
  g.push('        <p class="disclaimer muted"><strong>Bilgilendirme:</strong> Tutarlar bilgilendirme amaçlıdır; kişisel indirim ve teşvikler dahil değildir.</p>');
  g.push("      </div>");
  g.push("    </article>");

  return tekDegistir(s, /    <section class="hero"[\s\S]*?\n    <\/article>/, g.join("\n"), "gövde", dosya);
}

/* --------------------------------------------------------------- uygulama */

function main() {
  var kontrol = process.argv.indexOf("--check") > -1;
  var listele = process.argv.indexOf("--list") > -1;
  var liste = sayfalar();
  var degisen = [];

  /* Asgari ucretin altina dusen tutar: sayfa silinir ve tabloya yonlendirilir
     (2 Ocak 2027 karari). Betik bunu kendisi yapmiyor -- URL kaldirmak site
     sahibinin kararidir -- ama sayfayi eski yilin rakamiyla da birakmiyor. */
  var altinda = liste.filter(function (p) { return p.yil !== YIL; });
  var vercel = JSON.parse(fs.readFileSync(path.join(KOK, "vercel.json"), "utf8"));
  var kaldirmaSorun = [];
  Object.keys(KALDIRILAN).forEach(function (t) {
    var ad = t + "-tl-brut-ne-kadar-net";
    var kaynak = "/maas-hesaplama/" + ad + "/";
    if (fs.existsSync(path.join(KOK, "maas-hesaplama", ad))) kaldirmaSorun.push(ad + " klasörü hâlâ duruyor");
    var yon = (vercel.redirects || []).some(function (r) {
      return r.source === kaynak && r.destination === TABLO_YOLU && r.permanent === true && !r.has;
    });
    if (!yon) kaldirmaSorun.push(kaynak + " için vercel.json'da tabloya kalıcı yönlendirme yok");
  });
  if (altinda.length || kaldirmaSorun.length) {
    altinda.forEach(function (p) {
      console.error("HATA: " + fm0(p.tutar) + " TL, " + YIL + " brüt asgari ücretin (" +
        fm0(MY.asgariBrut(YIL)) + " TL) altında. Karar (2 Ocak 2027): klasörü sil, " +
        "vercel.json'da " + TABLO_YOLU + " adresine kalıcı yönlendir, KALDIRILAN'a ekle.");
    });
    kaldirmaSorun.forEach(function (x) { console.error("HATA: " + x); });
    return 2;
  }

  var analizler = {};
  liste.forEach(function (p) { analizler[p.tutar] = analiz(p.tutar, p.yil); });

  if (listele) {
    console.log("tutar      yil   robots politikasi  dilim yolculugu        kirilma aylari");
    liste.forEach(function (p) {
      var a = analizler[p.tutar];
      var yol = [yuzde(a.ilkDilim)].concat(a.kirilmalar.map(function (k) { return yuzde(k.yeni); }));
      console.log(String(fm0(p.tutar)).padStart(9) + "  " + p.yil + "  " +
        (DIZINE_ACIK.indexOf(p.tutar) > -1 ? "dizine acik" : "noindex").padEnd(19) +
        yol.join(" -> ").padEnd(23) +
        a.kirilmalar.map(function (k) { return k.ay; }).join(", "));
    });
    return 0;
  }

  var eksik = DETAYLI.filter(function (t) {
    var p = liste.filter(function (x) { return x.tutar === t; })[0];
    return p && !(YORUM[p.yil] || {})[t];
  });
  if (eksik.length) {
    eksik.forEach(function (t) {
      console.error("HATA: " + t + " DETAYLI listesinde ama " + MY.sayfaYili(t, YIL) + " için YORUM metni yok.");
    });
    console.error("Elle yazilmis yorum olmadan sayfa digerlerinin kopyasi olur; eski yilin");
    console.error("metni yeni yila tasinmaz, icerdigi olgular (dilim aylari, tavan) degisir.");
    return 2;
  }

  liste.forEach(function (p) {
    /* Komsular yalnizca ayni yilin sayfalari: yillari farkli iki sayfa
       "yakin tutar" olarak yan yana durmaz. */
    var ayni = liste.filter(function (x) { return x.yil === p.yil; });
    var j = ayni.indexOf(p);
    var komsular = [ayni[j - 1], ayni[j + 1]].filter(Boolean);
    var eski = fs.readFileSync(p.yol, "utf8");
    var yeni = tutarSayfasi(eski, p, analizler[p.tutar], komsular, YIL);
    if (yeni !== eski) {
      degisen.push(p.ad);
      if (!kontrol) fs.writeFileSync(p.yol, yeni, "utf8");
    }
  });

  var tabloYol = path.join(KOK, "maas-hesaplama", "brut-net-tablosu", "index.html");
  var tabloEski = fs.readFileSync(tabloYol, "utf8");
  var tabloYeni = tabloSayfasi(tabloEski, liste, analizler, YIL);
  if (tabloYeni !== tabloEski) {
    degisen.push("brut-net-tablosu");
    if (!kontrol) fs.writeFileSync(tabloYol, tabloYeni, "utf8");
  }

  /* sitemap: noindex sayfalar sitemap'te durmamali - celiskili sinyal olur */
  var smYol = path.join(KOK, "sitemap.xml");
  var sm = fs.readFileSync(smYol, "utf8");
  var sitemapSorun = [];
  liste.forEach(function (p) {
    var url = "https://korayoner.dev/maas-hesaplama/" + p.ad + "/";
    var icinde = sm.indexOf("<loc>" + url + "</loc>") > -1;
    var olmali = DIZINE_ACIK.indexOf(p.tutar) > -1;
    if (icinde !== olmali) sitemapSorun.push((olmali ? "eksik: " : "fazla: ") + p.ad);
  });

  if (kontrol) {
    if (degisen.length || sitemapSorun.length) {
      if (degisen.length) {
        console.error("Maas sayfalari guncel degil (" + degisen.length + "):");
        degisen.forEach(function (a) { console.error("  - " + a); });
      }
      if (sitemapSorun.length) {
        console.error("Sitemap ile noindex uyusmuyor:");
        sitemapSorun.forEach(function (a) { console.error("  - " + a); });
      }
      console.error("Duzeltmek icin: node tools/maas-sayfalari.js");
      return 1;
    }
    console.log("Maas sayfalari guncel (" + YIL + "; " + DIZINE_ACIK.length + " dizine acik, " +
      (liste.length - DIZINE_ACIK.length) + " noindex).");
    return 0;
  }

  console.log(degisen.length + " sayfa guncellendi (" + YIL + "; " + DIZINE_ACIK.length + " dizine acik, " +
    (liste.length - DIZINE_ACIK.length) + " noindex).");
  if (sitemapSorun.length) {
    console.log("\nSitemap elle duzeltilmeli:");
    sitemapSorun.forEach(function (a) { console.log("  - " + a); });
  }
  return 0;
}

process.exit(main());
