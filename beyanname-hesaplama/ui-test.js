#!/usr/bin/env node
/*
 * Beyanname aracinin ARAYUZ BAGLANTILARI.
 *
 * NEDEN AYRI TEST
 * ---------------
 * bordro/beyanname-test.js motoru sinaiyor ve Node'da kosuyor. Ama arac
 * tarayicida baska bir yoldan yukleniyor: UMD'nin `module` olmayan dali
 * calisiyor ve modul kendini global'e asiyor. O dal Node testlerinde HIC
 * kosulmuyor -- sessizce kirilabilir ve sayfa bos acilir.
 *
 * Ikinci sessiz kirilma: script.js form alanlarini ID ile okuyor. HTML'de
 * bir ID degisirse arac hata vermez, sadece o geliri SIFIR sayar. Sonuc
 * makul gorunur, yalnizca yanlistir.
 *
 * Kullanim: node beyanname-hesaplama/ui-test.js
 */
"use strict";

var fs = require("fs");
var path = require("path");
var vm = require("vm");

var KOK = path.dirname(__dirname);
var HTML = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
var SCRIPT = fs.readFileSync(path.join(__dirname, "script.js"), "utf8");

var gecen = 0, hata = 0;
function dogru(ad, k, detay) {
  if (k) { gecen++; console.log("  tamam      " + ad); }
  else { hata++; console.error("  BASARISIZ  " + ad + (detay ? "  — " + detay : "")); }
}
function esit(ad, a, b) { dogru(ad, a === b, a + " != " + b); }

console.log("Beyanname araci — arayuz baglantilari\n");

/* --- 1) Tarayici yolu: UMD global dali -------------------------------- */
var sandbox = { console: { log: function () {}, error: function () {} } };
sandbox.self = sandbox; sandbox.window = sandbox; sandbox.globalThis = sandbox;
vm.createContext(sandbox);
["bordro/parametreler.js", "bordro/motor.js", "bordro/gmsi-motor.js",
 "bordro/beyanname-motoru.js"].forEach(function (f) {
  vm.runInContext(fs.readFileSync(path.join(KOK, f), "utf8"), sandbox,
    { filename: f });
});

dogru("Bordro global'e asildi", typeof sandbox.Bordro === "object");
dogru("GmsiMotor global'e asildi", typeof sandbox.GmsiMotor === "object");
dogru("BeyannameMotoru global'e asildi",
  typeof sandbox.BeyannameMotoru === "object");
/* script.js aktifYil() icin bunu okuyor. */
dogru("Bordro.parametreler erisilebilir",
  sandbox.Bordro && typeof sandbox.Bordro.parametreler === "object");

/* Tarayici yolundaki sonuc, Node yolundakiyle AYNI olmali. */
(function () {
  var girdi = { yil: 2026, isyeriKira: 350000, serbestMeslek: 2000000,
                serbestStopaj: 400000 };
  var tarayici = sandbox.BeyannameMotoru.hesapla(girdi);
  var nodeM = require(path.join(KOK, "bordro", "beyanname-motoru.js"));
  var dugum = nodeM.hesapla(girdi);
  esit("iki yolda odenecek ayni", tarayici.odenecek, dugum.odenecek);
  esit("iki yolda matrah ayni", tarayici.matrah, dugum.matrah);
  dogru("hesap gercekten bir sonuc uretti", tarayici.odenecek > 0,
    String(tarayici.odenecek));
})();

/* --- 2) script.js'in okudugu her ID sayfada var mi? ------------------- */
(function () {
  /* Ucret alanlari num("...") olarak degil bir DIZI icinde geciyor;
     yalnizca num() cagrilarini taramak onlari kacirirdi. Bu yuzden
     script.js'teki butun "in-*" dizgileri toplaniyor. */
  var idler = [];
  var re = /"(in-[a-z0-9-]+)"/g, m;
  while ((m = re.exec(SCRIPT))) { if (idler.indexOf(m[1]) < 0) idler.push(m[1]); }
  dogru("script.js form alani okuyor", idler.length > 0,
    "bulunan: " + idler.length);
  idler.forEach(function (id) {
    dogru(id + " sayfada tanimli", HTML.indexOf('id="' + id + '"') >= 0);
  });
  /* KONTROL: yukaridaki iddia, HIC id okunmasa da gecerdi (bos dongu).
     Beklenen alan sayisi ayrica cakiliyor. */
  esit("okunan alan sayisi", idler.length, 17);
  /* Ucret alanlarinin ucu de okunuyor olmali. */
  ["in-ucret1", "in-ucret2", "in-ucret3"].forEach(function (id) {
    dogru(id + " script.js tarafindan okunuyor", idler.indexOf(id) >= 0);
  });
})();

/* --- 3) script.js'in yazdigi kaplar sayfada var mi? ------------------- */
["results", "msg", "bey-form"].forEach(function (id) {
  dogru(id + " kabi sayfada", HTML.indexOf('id="' + id + '"') >= 0);
});

/* --- 4) Sayfa motorlari DOGRU SIRAYLA yukluyor mu? -------------------- */
(function () {
  var sira = ["bordro/parametreler.js", "bordro/motor.js",
              "bordro/gmsi-motor.js", "bordro/beyanname-motoru.js",
              "script.js"];
  /* stil-damgasi.py betiklere ?v=... onbellek damgasi ekliyor, bu yuzden
     kapanis tirnagini arayamayiz. */
  var yer = sira.map(function (f) { return HTML.indexOf('src="../' + f); });
  yer[yer.length - 1] = HTML.indexOf('src="script.js');
  sira.forEach(function (f, i) {
    dogru(f + " sayfaya baglanmis", yer[i] >= 0);
  });
  var artan = yer.every(function (v, i) { return i === 0 || v > yer[i - 1]; });
  dogru("betikler bagimlilik sirasinda", artan, yer.join(" "));
})();

/* --- 5) Parametre kopyasi sizmamis -------------------------------------- */
(function () {
  /* Esikler tarifeden turuyor; arayuze sayi olarak yazilmamali. */
  ["400000", "400.000", "5300000", "5.300.000"].forEach(function (n) {
    dogru("script.js'te " + n + " yok", SCRIPT.indexOf(n) < 0);
  });
})();

/* --- 6) CSS jetonlari GERCEKTEN var mi? --------------------------------
   Ilk surumde --cizgi, --ikincil, --marka ve --yumusak diye degiskenler
   UYDURULMUSTU. Sitede boyle isimler yok, dolayisiyla hepsi yazili
   yedeklere dusuyordu; yedekler acik tema renkleri oldugu icin KARANLIK
   TEMADA kutular kiriliyordu. Sessiz bir hata: tarayici uyarmaz. */
var SAYFA_CSS = fs.readFileSync(path.join(__dirname, "style.css"), "utf8");
var GENEL_CSS = fs.readFileSync(path.join(KOK, "style.css"), "utf8");
(function () {
  var kullanilan = [], m, re = /var\((--[a-z0-9-]+)/g;
  while ((m = re.exec(SAYFA_CSS))) {
    if (kullanilan.indexOf(m[1]) < 0) kullanilan.push(m[1]);
  }
  dogru("sayfa CSS jetonu kullaniyor", kullanilan.length > 0,
    "bulunan: " + kullanilan.length);
  kullanilan.forEach(function (t) {
    dogru(t + " genel style.css'te tanimli", GENEL_CSS.indexOf(t + ":") >= 0);
  });
})();

/* --- 7) Kullanilan her sinif bir yerde TANIMLI mi? ---------------------
   Arac sayfalarinin form ve sonuc siniflari genel style.css'te DEGIL,
   her aracin kendi dosyasinda duruyor. Isaretleme baska bir aractan
   kopyalanip stiller kopyalanmazsa sayfa stilsiz acilir -- ilk surumde
   tam bu oldu. */
(function () {
  var SINIFLAR = ["field-grid", "panel-q", "muted-note", "sum-grid",
                  "sum-card", "sum-label", "sum-value", "sum-note",
                  "verdict", "bey-grup", "bey-kalem", "payroll", "panel"];
  /* YORUMLAR ELENIYOR: sinif adi kendi aciklama blogunda da geciyor,
     dolayisiyla duz metin aramasi silinen bir tanimi "var" sanardi.
     Mutasyon testi tam bunu gosterdi. */
  function yorumsuz(css) { return css.replace(/\/\*[\s\S]*?\*\//g, ""); }
  var SCSS = yorumsuz(SAYFA_CSS), GCSS = yorumsuz(GENEL_CSS);
  /* Ve secici olarak aranıyor: ".ad" ardindan { , : . veya bosluk. */
  function seciciVar(css, c) {
    return new RegExp("\\." + c + "(?=[\\s{,:.>])").test(css);
  }
  SINIFLAR.forEach(function (c) {
    dogru("." + c + " tanimli",
      seciciVar(SCSS, c) || seciciVar(GCSS, c));
    /* Ve gercekten kullaniliyor olmali -- olu sinif tanimi da bir kusur. */
    dogru("." + c + " sayfada veya betikte kullaniliyor",
      HTML.indexOf(c) >= 0 || SCRIPT.indexOf(c) >= 0);
  });
})();

/* --- 8) Bos formda HUKUM verilmiyor ------------------------------------
   Ilk surum, hicbir alan doldurulmamisken dogrudan "beyanname vermeniz
   gerekmiyor" diyordu: veriye dayanmayan bir karar. */
(function () {
  /* DIZGI ARAMASI YETMIYOR. "girdiVar" adinin betikte gecmesi, o dalin
     GERCEKTEN calistigini soylemez: kosul `if (false)` yapilsa arama yine
     gecerdi -- mutasyon testi bunu gosterdi. Bu yuzden script.js sahte bir
     DOM'da gercekten kosturuluyor ve CIKTIYA bakiliyor. */
  function sahteDom(degerler) {
    var kutular = {};
    function elyap(id) {
      return { id: id, value: (degerler && degerler[id]) || "0",
               innerHTML: "", textContent: "", hidden: false,
               addEventListener: function () {} };
    }
    var d = {
      getElementById: function (id) {
        if (!kutular[id]) kutular[id] = elyap(id);
        return kutular[id];
      }
    };
    return { document: d, kutular: kutular };
  }

  function calistir(degerler, mesajIste) {
    var s = sahteDom(degerler);
    var ctx = { console: { log: function () {}, error: function () {} } };
    ctx.self = ctx; ctx.window = ctx; ctx.globalThis = ctx;
    ctx.document = s.document;
    /* Beklenen tutarlar 2026 gelir yılına göre ölçüldü. Araç takvim
       yılını kullandığı için test saati 2026'ya sabitlenir; aksi hâlde yeni
       yılın parametreleri girildiği gün bütün beklenenler kayar. */
    var SabitTarih = function (a) {
      return arguments.length ? new (Function.prototype.bind.apply(Date, [null].concat([].slice.call(arguments))))()
        : new Date(2026, 5, 15);
    };
    SabitTarih.now = function () { return new Date(2026, 5, 15).getTime(); };
    SabitTarih.UTC = Date.UTC; SabitTarih.parse = Date.parse; SabitTarih.prototype = Date.prototype;
    ctx.Intl = Intl; ctx.Date = SabitTarih; ctx.Math = Math;
    vm.createContext(ctx);
    ["bordro/parametreler.js", "bordro/motor.js", "bordro/gmsi-motor.js",
     "bordro/beyanname-motoru.js"].forEach(function (f) {
      vm.runInContext(fs.readFileSync(path.join(KOK, f), "utf8"), ctx,
        { filename: f });
    });
    vm.runInContext(SCRIPT, ctx, { filename: "script.js" });
    if (mesajIste) return s.kutular.msg && !s.kutular.msg.hidden ? s.kutular.msg.textContent : "";
    return s.kutular.results ? s.kutular.results.innerHTML : "";
  }

  var bos = calistir({});
  dogru("bos formda HUKUM verilmiyor",
    bos.indexOf("Beyanname vermeniz gerekmiyor") < 0 &&
    bos.indexOf("Beyanname vermeniz gerekiyor") < 0,
    bos.slice(0, 120));
  dogru("bos formda gelir isteniyor",
    bos.indexOf("Gelirlerinizi girin") >= 0, bos.slice(0, 120));

  /* KONTROL: bos dal gercek kararlari GOLGELEMEMELI. Iki gercek durum da
     uretilebiliyor olmali. */
  var girmez = calistir({ "in-ucret1": "60000" });
  dogru("tek ucrette 'gerekmiyor' karari uretiliyor",
    girmez.indexOf("Beyanname vermeniz gerekmiyor") >= 0, girmez.slice(0, 120));

  var girer = calistir({ "in-ticari": "1500000" });
  dogru("ticari kazancta 'gerekiyor' karari uretiliyor",
    girer.indexOf("Beyanname vermeniz gerekiyor") >= 0, girer.slice(0, 120));
  dogru("gerekiyor halinde odenecek tutar yaziliyor",
    girer.indexOf("Ödenecek gelir vergisi") >= 0);
  dogru("gerekiyor halinde taksitler yaziliyor",
    girer.indexOf("Ödeme takvimi") >= 0);

  /* Motorun duzeltilen istisna kusuru ARAYUZDE de gorunmeli:
     tek isverenli yuksek ucrette ek vergi cikmamali. */
  var tekYuksek = calistir({ "in-ucret1": "600000" });
  dogru("tek isverenli yuksek ucrette iade/odenecek satiri var",
    tekYuksek.indexOf("Beyanname vermeniz gerekiyor") >= 0);
  dogru("tek isverenli yuksek ucrette odenecek 0,00",
    tekYuksek.indexOf("0,00 TL") >= 0, tekYuksek.slice(0, 200));

  var meskenTam = calistir({ "in-ucret1": "115000", "in-konut": "120000" });
  var meskenUst = calistir({ "in-ucret1": "115000,01", "in-konut": "120000" });
  var meskenYuksek = calistir({ "in-ucret1": "120000", "in-konut": "120000" });
  dogru("m.21 tam esikte 7.905,00 TL", meskenTam.includes("7.905,00 TL"));
  dogru("m.21 esigi asinca 15.300,00 TL", meskenUst.includes("15.300,00 TL"));
  dogru("m.21 yuksek brut 15.300,00 TL", meskenYuksek.includes("15.300,00 TL"));
  dogru("m.21 ucret m.86 kararini degistirmez", meskenYuksek.includes("tek/sınır altı"));
  var eksikIrat = { "in-konut": "120000", "in-tevkifatsiz": "1000" };
  dogru("eksik brutte vergi sonucunu gizler", calistir(eksikIrat) === "");
  dogru("eksik brutte aciklama gorunur", calistir(eksikIrat, true).includes("brüt tutarı gerekli"));
  var iratli = calistir({ "in-ucret1": "115000", "in-konut": "120000",
                        "in-tevkifatsiz": "1", "in-tevkifatsiz-brut": "1" });
  dogru("brut tevkifatsiz irat UI aktarimi", iratli.includes("15.300,00 TL"));
  var karmaKira = calistir({ "in-konut": "120000", "in-isyeri": "350000" });
  dogru("karma kira UI: kaydirilabilir ve odaklanabilir gelir tablosu", karmaKira.includes('<div class="table-scroll" tabindex="0" role="region" aria-label="Gelirlerin beyanname karşısındaki durumu"><table'));
  var kiraTam = calistir({ "in-konut": "108000", "in-isyeri": "350000" });
  var kiraArti = calistir({ "in-konut": "108000,01", "in-isyeri": "350000" });
  dogru("karma kira UI: odaklanabilir odeme takvimi", kiraTam.includes('<div class="table-scroll" tabindex="0" role="region" aria-label="Ödeme takvimi"><table'));
  var indirimliKira = calistir({ "in-konut": "120000", "in-isyeri": "350000", "in-egitim": "1000" });
  dogru("karma kira UI: odaklanabilir indirim tablosu", indirimliKira.includes('<div class="table-scroll" tabindex="0" role="region" aria-label="İndirimler"><table'));
  function isyeriSatiri(html) {
    return (html.match(/<tr[^>]*><th scope="row">İşyeri kirası \(brüt\)<\/th>.*?<\/tr>/) || [""])[0];
  }
  dogru("karma kira UI: isyerinin tamami beyana girer", isyeriSatiri(karmaKira).includes("beyana girer"));
  dogru("karma kira UI: 412.000,00 olcut ve 70.000,00 mahsup", karmaKira.includes("412.000,00 TL") && karmaKira.includes("70.000,00 TL"));
  dogru("karma kira UI: 60.540,00 tarife ve 350.200,00 matrah", karmaKira.includes("60.540,00 TL") && karmaKira.includes("350.200,00 TL"));
  dogru("karma kira UI: fark iade garantisi degil", karmaKira.includes("Hesaplanan iade farkı") && karmaKira.includes("9.460,00 TL") && karmaKira.includes("ek ödeme yok; iade koşulları ayrıca değerlendirilir"));
  dogru("sifir fark UI: iade vaadi yok", tekYuksek.includes("ek ödeme veya iade farkı yok"));
  dogru("karma kira UI: tam hadde isyeri girmez", isyeriSatiri(kiraTam).includes("girmez") && kiraTam.includes("400.000,00 TL"));
  dogru("karma kira UI: bir kurus asinca isyeri girer", isyeriSatiri(kiraArti).includes("beyana girer") && kiraArti.includes("400.000,01 TL"));
  var karma = calistir({ "in-ucret1": "200000", "in-ucret2": "100000",
                        "in-ticari": "500000" });
  dogru("karma gelirde tarife farki sonuc aciklamasinda gorunuyor",
    karma.indexOf("ücret tarife farkı 40.000,00 TL düşülmüş") >= 0);
  dogru("karma gelirde asgari ucret istisnasi da aciklanmis",
    karma.indexOf("asgari ücret istisnası") >= 0);
  dogru("yalniz diger gelirde ucret farki gosterilmiyor",
    girer.indexOf("ücret tarife farkı") < 0);
})();

console.log("\n" + gecen + " gecti, " + hata + " kaldi. (beyanname arayuzu)");
process.exit(hata ? 1 : 0);
