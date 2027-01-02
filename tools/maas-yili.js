/*!
 * Maaş tutar sayfalarının (maas-hesaplama/<tutar>-tl-brut-ne-kadar-net/) ve
 * brüt–net tablosunun hangi yılın parametreleriyle hesaplanacağı.
 *
 * Yıl elle yazılmıyor: bordro/parametreler.js'teki en yeni yıl. Yeni yılın
 * parametreleri girildiğinde `node tools/maas-sayfalari.js` sayfaları o yıla
 * taşır; `--check` ve `node tools/maas-net-yonu.js --kontrol` taşınmamış
 * sayfayı yakalar.
 *
 * Asgari ücretin altında kalan tutar: tam süreli çalışana asgari ücretten
 * az brüt ödenemez ve motor prime esas kazancı asgari ücrete tamamlar. Bu
 * tutarın o yıl için hesaplanmış bir "neti" okuru yanıltır. sayfaYili böyle
 * bir tutar için en yeni yılı değil, tutarın asgari ücretin üstünde kaldığı
 * son yılı döndürür; tools/maas-sayfalari.js bunu görünce yazmayı reddeder.
 * Site sahibinin kararı (2 Ocak 2027): o sayfa silinir ve brüt–net tablosuna
 * kalıcı olarak yönlendirilir.
 *
 *   --yil YYYY   en yeni yıl yerine bu yıl (eski sayfaları yeniden üretip
 *                üretecin çıktısını karşılaştırmak için)
 */
"use strict";

var B = require("../bordro/motor.js");

function yillar() {
  return B.yillar().slice().sort(function (a, b) { return b - a; });
}

function enYeniYil() {
  var i = process.argv.indexOf("--yil");
  var y = i > -1 ? Number(process.argv[i + 1]) : yillar()[0];
  if (yillar().indexOf(y) < 0) throw new Error("Parametrelerde olmayan yıl: " + process.argv[i + 1]);
  return y;
}

/* Yıl içinde asgari ücret değişirse en yüksek dönem esas alınır: tutar
   yılın herhangi bir ayında asgari ücretin altına düşüyorsa o yılın sayfası
   olamaz. */
function asgariBrut(yil) {
  return Math.max.apply(null, B.parametre(yil).donemler.map(function (d) { return d.asgariBrut; }));
}

function sayfaYili(tutar, enYeni) {
  var uygun = yillar().filter(function (y) { return y <= enYeni; });
  for (var i = 0; i < uygun.length; i++) {
    if (tutar >= asgariBrut(uygun[i])) return uygun[i];
  }
  return uygun[uygun.length - 1];
}

/* Türkçe bulunma eki: "2026'da", "2027'de". Son sayının okunuşuna göre. */
var EK_BIRLER = ["", "de", "de", "te", "te", "te", "da", "de", "de", "da"];
var EK_ONLAR = ["", "da", "de", "da", "ta", "de", "ta", "te", "de", "da"];
function yilDa(y) {
  var b = y % 10, o = Math.floor(y / 10) % 10;
  /* 2100 "yüz", 2000 "bin": ikisi de "de" alır. */
  var ek = b ? EK_BIRLER[b] : (o ? EK_ONLAR[o] : "de");
  return y + "'" + ek;
}

module.exports = {
  enYeniYil: enYeniYil,
  sayfaYili: sayfaYili,
  asgariBrut: asgariBrut,
  yilDa: yilDa
};
