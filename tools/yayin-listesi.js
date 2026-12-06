#!/usr/bin/env node
/*!
 * /yayinlar/ sayfasının çalışma listesini ve JSON-LD eser dizisini üretir.
 *
 * NEDEN ÜRETİLİYOR
 * ----------------
 * Aynı künye sayfada iki yerde geçiyor: okunan liste ve makinenin okuduğu
 * JSON-LD. Elle yazılsalardı biri güncellenip diğeri unutulurdu ve bu
 * SESSİZ bir hata olurdu — sayfa açılır, insan doğru künyeyi görür, arama
 * motoru eskisini alır. İkisi de tek modülden türüyor.
 *
 * İKİ İŞARET
 *   YAYIN-LISTE   Okunan liste: başlık, DOI, tarih, sunan yazı.
 *   YAYIN-LDJSON  ItemList + ScholarlyArticle düğümleri, author → Person.
 *
 *   node tools/yayin-listesi.js           # yaz
 *   node tools/yayin-listesi.js --check   # güncel mi (CI)
 */
"use strict";

var fs = require("fs");
var path = require("path");

var KOK = path.join(__dirname, "..");
var SAYFA = path.join(KOK, "yayinlar", "index.html");
var Y = require(path.join(KOK, "yayinlar", "yayin.js"));

var KOKADRES = "https://korayoner.dev/";
var KISI = "https://korayoner.dev/#oner-koray";

var AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

function tarih(iso) {
  var p = iso.split("-");
  return parseInt(p[2], 10) + " " + AYLAR[parseInt(p[1], 10) - 1] + " " + p[0];
}

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/* Bagli yazinin gorunen basligi. Slug yazmak ("kredi-tavani-ve-banka-
   karliligi") okuyucuya hicbir sey soylemiyor; baslik soyluyor. Modulde
   ikinci kez SAKLANMIYOR, yazinin kendi <h1>'inden okunuyor: baslik
   degisirse burasi da degisir ve --check farki yakalar. */
function yaziBasligi(sayfa) {
  var yol = path.join(KOK, sayfa, "index.html");
  var s = fs.readFileSync(yol, "utf8");
  var m = s.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
  if (!m) throw new Error("h1 bulunamadi: " + sayfa);
  return m[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

/* ------------------------------------------------------------------ */
function liste() {
  var s = ["<!-- YAYIN-LISTE:BASLANGIC -->"];

  Y.yillar().forEach(function (yil) {
    s.push("        <h3 id=\"y" + yil + "\">" + yil + "</h3>");
    s.push("        <ol class=\"ed-yayin-listesi\">");

    Y.yilinCalismalari(yil).forEach(function (c) {
      var satir = [];
      satir.push("          <li id=\"calisma-" + esc(c.doi.split(".").pop()) + "\">");
      satir.push("            <p class=\"ed-yayin-baslik\"" +
        (Y.dil(c) !== "tr" ? " lang=\"" + Y.dil(c) + "\"" : "") + "><a href=\"" +
        Y.adres(c) + "\" rel=\"noopener\">" + esc(c.baslik) + "</a></p>");

      /* Yayın durumu ve tek cümlelik özet. Özet Zenodo kaydındaki
         özetten Türkçe yazıldı; rakam taşımaz, rakam çalışmanın kendisinde. */
      if (!c.ozet) throw new Error("Özet eksik: " + c.doi);
      satir.push("            <p class=\"ed-yayin-ozet\"><span class=\"ed-yayin-durum\">" +
        esc(Y.durum(c)) + "</span> " + esc(c.ozet) + "</p>");

      var kunye = "Öner, K. (" + Y.yil(c) + "). " + Y.tur(c) + ". Zenodo. " +
        c.doi;
      satir.push("            <p class=\"ed-yayin-kunye\">" + esc(kunye) +
        " &middot; " + tarih(c.tarih) + " &middot; <a href=\"" +
        Y.lisans(c).url + "\" rel=\"noopener license\">" + Y.lisans(c).ad +
        "</a></p>");

      if (c.pdf) {
        if (!fs.existsSync(path.join(KOK, c.pdf))) {
          throw new Error("Tam metin PDF bulunamadi: " + c.pdf);
        }
        satir.push("            <p class=\"ed-yayin-kunye\"><a href=\"../" +
          esc(c.pdf) + "\" type=\"application/pdf\">Tam metin PDF</a> " +
          "&middot; Zenodo'daki özgün dosyanın değişmemiş kopyası.</p>");
      }

      /* Yazılım kaydının "anlatan yazısı" yok; yerine kaynak kodu var. */
      if (c.kod) {
        satir.push("            <p class=\"ed-yayin-baglanti\">Kaynak kodu: " +
          "<a href=\"" + esc(c.kod.github) + "\" rel=\"noopener\">GitHub</a> &middot; " +
          "<a href=\"" + esc(c.kod.npm) + "\" rel=\"noopener\">npm</a>. " +
          "Sitedeki araçların hesap çekirdeği.</p>");
      }
      if (!c.sayfa && !c.kod) {
        satir.push("            <p class=\"ed-yayin-baglanti\">" +
          "Bu çalışmayı anlatan bir site yazısı henüz yok.</p>");
      }
      if (c.sayfa) {
        var yol = "../" + c.sayfa + "/";
        satir.push("            <p class=\"ed-yayin-baglanti\">" +
          (c.kendiDoi
            ? "Bu çalışmanın site sürümü: "
            : "Bulgularını anlatan yazı: ") +
          "<a href=\"" + yol + "\">" + esc(yaziBasligi(c.sayfa)) +
          "</a></p>");
      }

      /* Çalışmanın yöntemini okurun kendi rakamına uygulayan araç. */
      if (c.arac) {
        satir.push("            <p class=\"ed-yayin-arac\">" +
          "Kendi rakamınızla deneyin: <a href=\"../" + c.arac.yol + "/\">" +
          esc(c.arac.ad) + "</a></p>");
      }

      /* Zenodo kaydındaki başlık farklıysa saklanmıyor, yazılıyor. */
      if (c.zenodoBaslik) {
        satir.push("            <p class=\"ed-yayin-not\">" +
          "Zenodo kaydında alt başlık ayraçsız görünüyor " +
          "(&#8220;" + esc(c.zenodoBaslik) + "&#8221;); " +
          "düzeltilecek.</p>");
      }
      if (c.ozetDiliFarkli) {
        satir.push("            <p class=\"ed-yayin-not\">" +
          "Tam metin Türkçe; Zenodo kaydında İngilizce özet bulunur.</p>");
      }
      if (c.ozetSorunlu) {
        satir.push("            <p class=\"ed-yayin-not\">" +
          "Zenodo kaydındaki özet bu çalışmayı değil başka bir çalışmayı " +
          "anlatıyor; düzeltilecek.</p>");
      }

      satir.push("          </li>");
      s.push(satir.join("\n"));
    });

    s.push("        </ol>");
  });

  s.push("<!-- YAYIN-LISTE:BITIS -->");
  return s.join("\n");
}

/* ------------------------------------------------------------------ */
function ldjson() {
  var ogeler = Y.yeniden().map(function (c, i) {
    var eser = {
      "@type": Y.schemaTur(c),
      "@id": Y.adres(c),
      "name": c.baslik,
      "headline": c.baslik,
      "description": c.ozet,
      "datePublished": c.tarih,
      "inLanguage": Y.dil(c),
      "author": { "@id": KISI },
      "publisher": { "@type": "Organization", "name": "Zenodo" },
      "license": Y.lisans(c).url,
      "identifier": {
        "@type": "PropertyValue", "propertyID": "DOI", "value": c.doi
      },
      "sameAs": Y.adres(c)
    };
    if (c.kod) {
      eser.codeRepository = c.kod.github;
      eser.programmingLanguage = "JavaScript";
      eser.version = c.surum;
    }
    if (c.sayfa) eser.subjectOf = KOKADRES + c.sayfa + "/";
    if (c.pdf) eser.encoding = {
      "@type": "MediaObject", "encodingFormat": "application/pdf",
      "contentUrl": KOKADRES + c.pdf
    };
    return { "@type": "ListItem", "position": i + 1, "item": eser };
  });

  var dugum = {
    "@type": "ItemList",
    "@id": KOKADRES + "yayinlar/#liste",
    "name": "Koray Öner — yayımlanmış çalışmalar",
    "numberOfItems": Y.CALISMALAR.length,
    "itemListOrder": "https://schema.org/ItemListOrderDescending",
    "itemListElement": ogeler
  };

  /* AYRI bir ld+json blogu olarak yaziliyor. Ilk surumde bu dugum ana
     @graph dizisinin ICINE konmustu; isaret yorumlari JSON'un icinde
     kaldigi icin belge GECERSIZ JSON oluyordu. Tarayicida hicbir sey
     bozulmuyordu -- yalnizca arama motoru sayfanin BUTUN isaretlemesini
     sessizce atardi. Birden fazla ld+json blogu gecerlidir ve @id ayni
     grafa baglar. */
  var govde = JSON.stringify(
    { "@context": "https://schema.org", "@graph": [dugum] }, null, 2);
  return "<!-- YAYIN-LDJSON:BASLANGIC -->\n" +
    "  <script type=\"application/ld+json\">\n" +
    govde + "\n" +
    "  </" + "script>\n" +
    "<!-- YAYIN-LDJSON:BITIS -->";
}

/* ------------------------------------------------------------------ */
var ISARETLER = [
  { ad: "YAYIN-LISTE", uret: liste },
  { ad: "YAYIN-LDJSON", uret: ldjson }
];

/* Paylaşım açıklamalarındaki çalışma sayısı. Elle yazılmıştı ve ALTI
   çalışma varken "beş" diyordu; artık modülden türüyor. */
var SAYI_YAZI = ["sıfır", "bir", "iki", "üç", "dört", "beş", "altı", "yedi",
  "sekiz", "dokuz", "on", "on bir", "on iki", "on üç", "on dört", "on beş"];
var SAYI_KALIBI = /(DOI ile kalıcı kaydı bulunan )([a-zçğıöşü ]+?)( çalışma)/g;
function sayiYaz(s) {
  return s.replace(SAYI_KALIBI, "$1" + SAYI_YAZI[Y.CALISMALAR.length] + "$3");
}

function bibtex() {
  function alan(s) { return String(s).replace(/[{}]/g, ""); }
  return Y.yeniden().map(function (c) {
    var yazilim = Y.schemaTur(c) === "SoftwareSourceCode";
    return (yazilim ? "@software{Oner" : "@misc{Oner") +
      c.tarih.replace(/-/g, "") + "_" + c.doi.split(".").pop() + ",\n" +
      "  author = {Öner, Koray},\n" +
      "  title = {" + alan(c.baslik) + "},\n" +
      "  year = {" + Y.yil(c) + "},\n" +
      "  publisher = {Zenodo},\n" +
      (yazilim ? "  version = {" + c.surum + "},\n" +
        "  license = {" + Y.lisans(c).ad + "},\n"
        : "  howpublished = {" + Y.tur(c) + "},\n") +
      "  doi = {" + c.doi + "},\n" +
      "  url = {" + Y.adres(c) + "}\n}";
  }).join("\n\n") + "\n";
}

function main() {
  var kontrol = process.argv.indexOf("--check") !== -1;
  var s = fs.readFileSync(SAYFA, "utf8");
  var degisen = 0;
  var bibYol = path.join(KOK, "yayinlar", "koray-oner.bib");
  var bib = bibtex();
  if (!fs.existsSync(bibYol) || fs.readFileSync(bibYol, "utf8") !== bib) {
    degisen++;
    if (!kontrol) fs.writeFileSync(bibYol, bib, "utf8");
  }
  var sayili = sayiYaz(s);
  if (sayili !== s) { degisen++; if (!kontrol) s = sayili; }
  for (var k = 0; k < ISARETLER.length; k++) {
    var t = ISARETLER[k];
    var bas = "<!-- " + t.ad + ":BASLANGIC -->";
    var bit = "<!-- " + t.ad + ":BITIS -->";
    var i = s.indexOf(bas), j = s.indexOf(bit);
    if (i < 0 || j < 0) {
      console.error("Sayfada işaret yok: " + bas + " / " + bit);
      return 1;
    }
    var mevcut = s.slice(i, j + bit.length);
    var yeni = t.uret();
    if (mevcut !== yeni) {
      degisen++;
      if (!kontrol) s = s.slice(0, i) + yeni + s.slice(j + bit.length);
    }
  }
  if (!degisen) { console.log("Yayın listesi güncel."); return 0; }
  if (kontrol) {
    console.error(degisen + " yayın bölümü güncel değil — " +
      "'node tools/yayin-listesi.js' çalıştırın.");
    return 1;
  }
  fs.writeFileSync(SAYFA, s, "utf8");
  console.log(degisen + " yayın bölümü yazıldı.");
  return 0;
}

process.exit(main());
