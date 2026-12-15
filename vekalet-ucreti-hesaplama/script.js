/* Vekâlet ücreti aracı: alanları okur, finans/yargi-gideri.js hesaplar, sonucu yazar. */
(function () {
  "use strict";
  var Y = window.YargiGideri, A = window.YargiArayuz;
  if (!Y || !A) return;
  var $ = A.$, tl = A.tl, dokum = "";

  var durum = A.durum({ is: "v-is", tarih: "v-tarih", mahkeme: "v-mahkeme", durusma: "v-durusmali", konu: "v-konu", istenen: "v-istenen",
    kabul: "v-kabul", hukum: "v-hukum", usul: "v-usulden", erken: "v-erken", toplanti: "v-katilmayan", dosya: "v-dosya",
    asil: "v-asil", faiz: "v-islemis", surede: "v-surede", tahliye: "v-tahliye", anlasma: "v-anlasma", parasiz: "v-parasiz", uyusmazlik: "v-tutar" });
  var oran = A.oranBagi({ surgu: $("v-oran"), cikti: $("v-oran-yaz"), kutu: $("v-kabul"), deger: $("v-istenen") });
  var egri = A.egri({ svg: $("v-egri"), surgu: $("v-oran"), yuzde: oran.yuzde, adlar: ["davacının avukatına", "davalının avukatına"],
    aciklama: "Kabul oranı arttıkça mahkemenin iki tarafın avukatı için hükmedeceği vekâlet ücreti." });
  function al(id) { return $(id).checked; }

  var ISTENEN = { alacak: "Dava değeri (TL)", maddi: "İstenen maddi tazminat (TL)", manevi: "İstenen manevi tazminat (TL)",
    tasinmaz: "Taşınmazın dava konusu değeri (TL)", tahliye: "Bir yıllık kira (TL)", kiraTespit: "İstenen yıllık kira farkı (TL)", nafaka: "İstenen yıllık nafaka (TL)" };

  /* Bir ücretin nasıl bulunduğu; kural adları çekirdekten. */
  function neden(u, r, miktar, taraf) {
    var N = {
      maktu: "Nispi hesap " + (u.nispi === null ? "" : tl(u.nispi) + " verdi; ") + "maktu " + tl(r.maktu) + " tabanı uygulandı (m.13/1).",
      kapak: taraf + " tutarı geçemediği için " + tl(miktar) + " ile sınırlandı (m.13/2).",
      maktuIs: "Maktu ücret: " + tl(r.maktu) + ".",
      usulden: "Dava şartı yokluğu ya da husumetten ret: nispi ücret, maktu " + tl(r.maktu) + " ile sınırlı (m.7/2).",
      belirsiz: "Tarifede bu durum için açık kural yok; araç tutar üretmiyor.",
      nafakaRet: "Nafakanın reddedilen kısmı için karşı vekâlet ücreti yok (m.9).",
      tamRet: "Tazminatın tamamı reddedildi: nispi değil, maktu ücret.",
      tamRetKapak: "Tazminatın tamamı reddedildi; maktu ücret reddedilen tutarla sınırlandı.",
      maneviIptal: "Manevi tazminatta kısmi ret: Anayasa Mahkemesi'nin iptalinden sonra davalı lehine ücret yok.",
      davaciyiGecemez: "Kısmi rette davalınınki, davacı avukatının ücretini geçemez.",
      besteBir: "Sigorta Tahkim Komisyonu'nda ret için ücretin beşte biri (m.17/2).",
      erken: "Ön inceleme tutanağından önce bitti: yarısı (m.6).",
      katilmadi: "Arabuluculuk ilk toplantısına mazeretsiz katılmadı: yarısı (6325 m.18/A-11)."
    };
    var c = u.kural.map(function (k) { return N[k]; });
    if (!u.kural.length && u.ucret) c.push("Üçüncü kısım dilimlerine göre nispi ücret.");
    return c;
  }
  function yuzde(x) { return "%" + String(x).replace(".", ","); }
  function adimSatir(n) { return n.adim.map(function (x) { return [tl(x.tutar) + ' <span class="pc-kucuk">' + yuzde(x.oran) + "</span>", tl(x.ucret)]; }); }
  function liste(m) { return m.map(function (x) { return "<li>" + A.esc(x) + "</li>"; }).join(""); }
  function bit(s) { dokum = s.concat(["", "korayoner.dev/vekalet-ucreti-hesaplama/"]).join("\n"); }

  function dava() {
    var tur = $("v-konu").value, T = Y.TURLER[tur], mah = $("v-mahkeme").value, M = Y.MAHKEMELER[mah];
    var ikili = !!(T.maktu || T.tumdenBir);
    var istenen = T.maktu ? 1 : A.tutar($("v-istenen"));
    var kabul = ikili ? ($("v-hukum").value === "kabul" ? istenen : 0) : A.tutar($("v-kabul"));
    A.goster({ durusmali: !!M.durusma, istenen: !T.maktu, kabul: !ikili, hukum: ikili, usulden: !ikili ? kabul === 0 : $("v-hukum").value === "ret" && !T.maktu, egri: !ikili });
    if (ISTENEN[tur]) $("v-istenen-etiket").textContent = ISTENEN[tur];
    var g = { tarih: $("v-tarih").value || undefined, mahkeme: mah, durusmali: al("v-durusmali"), tur: tur, istenen: istenen, kabul: kabul,
      usulden: kabul === 0 && al("v-usulden"), erken: al("v-erken"), katilmayan: $("v-katilmayan").value || undefined, dosya: A.tutar($("v-dosya")) };
    var r = Y.vekalet(g);
    $("o-tarife").textContent = r.tarife.ad;
    $("o-bas1").textContent = "Davalı, davacının avukatı için öder"; $("o-bas2").textContent = "Davacı, davalının avukatı için öder";
    $("o-bir").textContent = r.davaci.toplam === null ? "kural yok" : tl(r.davaci.toplam);
    $("o-iki").textContent = r.davali.toplam === null ? "kural yok" : tl(r.davali.toplam);
    $("o-ikinci").hidden = false;
    $("o-alt").textContent = (r.dosya > 1 ? r.dosya + " seri dosya, tek dosyanın " + String(r.carpan).replace(".", ",") + " katı (m.22). " : "") +
      "Hâkim emeğe ve işin önemine göre artırabilir; üst sınır üç katı (m.3).";
    var n1 = kabul ? neden(r.davaci, r, r.kabul, "Kabul edilen") : ["Dava kabul edilmedi."];
    var n2 = r.ret ? neden(r.davali, r, r.ret, "Reddedilen") : ["Reddedilen kısım yok."];
    $("o-neden1").innerHTML = liste(n1); $("o-neden2").innerHTML = liste(n2); $("o-neden2-kap").hidden = false;
    $("o-neden1-bas").textContent = "Davacı avukatının ücreti";
    var dilimVar = r.davaci.nispi !== null && kabul > 0 && !T.maktu;
    $("o-dilim-kap").hidden = !dilimVar;
    if (dilimVar) {
      $("o-dilim-bas").textContent = "Kabul edilen " + tl(kabul) + " dilimlere nasıl dağılıyor?";
      $("o-dilim").innerHTML = A.satirlar(adimSatir(Y.nispi(kabul, r.tarife)).concat([["Nispi ücret", tl(r.davaci.nispi), "pc-ana"]]));
    }
    $("o-not").textContent = g.tarih && g.tarih >= "2027-11-01" ? "Yeni tarife yayımlanmış olabilir; araç " + r.tarife.ad.replace("tarifesi", "tarifesini") + " kullanıyor." : "Ücret, kararın verildiği gündeki tarifeye göre belirlenir (m.21).";
    if (!ikili) egri.ciz(function (p) {
      var k = p >= 100 ? istenen : istenen * p / 100;
      var q = Y.vekalet({ tarih: g.tarih, mahkeme: mah, durusmali: g.durusmali, tur: tur, istenen: istenen, kabul: k, usulden: k === 0 && al("v-usulden"),
        erken: g.erken, katilmayan: g.katilmayan, dosya: g.dosya });
      return [q.davaci.toplam, q.davali.toplam];
    });
    bit(["Karşı vekâlet ücreti, " + r.tarife.ad, $("v-mahkeme").selectedOptions[0].text + " · " + T.ad + (T.maktu ? "" : " · istenen " + tl(istenen) + ", kabul " + tl(kabul)), "",
      "Davacının avukatı için: " + $("o-bir").textContent].concat(n1.map(function (x) { return "  " + x; }), ["Davalının avukatı için: " + $("o-iki").textContent], n2.map(function (x) { return "  " + x; })));
  }

  function tekSonuc(bas, r, nedenler, dilimBas, adim, alt) {
    A.goster({ egri: false });
    $("o-tarife").textContent = r.tarife.ad; $("o-bas1").textContent = bas; $("o-bir").textContent = tl(r.ucret);
    $("o-ikinci").hidden = true; $("o-neden2-kap").hidden = true;
    $("o-alt").textContent = alt; $("o-neden1-bas").textContent = "Nasıl hesaplandı?"; $("o-neden1").innerHTML = liste(nedenler);
    $("o-dilim-kap").hidden = !adim;
    if (adim) { $("o-dilim-bas").textContent = dilimBas; $("o-dilim").innerHTML = A.satirlar(adimSatir(adim).concat([["Nispi ücret", tl(adim.ucret), "pc-ana"]])); }
    bit([bas + ", " + r.tarife.ad, tl(r.ucret)].concat(nedenler.map(function (x) { return "  " + x; })));
  }

  function icra() {
    var tah = al("v-tahliye");
    A.goster({ icraTutar: !tah });
    var g = { tarih: $("v-tarih").value || undefined, asil: A.tutar($("v-asil")), islemis: A.tutar($("v-islemis")), surede: al("v-surede"), tahliye: tah };
    if (!tah && !(g.asil > 0)) throw new Error("Asıl alacağı girin.");
    var r = Y.icraVekalet(g), n = [], miktar = Y.kurus((g.asil || 0) + (g.islemis || 0));
    if (tah) n.push("İcra dairesinde tahliye için maktu ücret " + tl(r.tarife.maktu.tahliyeIcra) + ".");
    else if (r.kural.indexOf("maktu") > -1) n.push("Takip tutarı " + tl(r.tarife.icraEsik) + " sınırını geçmiyor: maktu ücret " + tl(r.tarife.maktu.icra) + ".");
    else n.push("Takip tutarı " + tl(miktar) + ": üçüncü kısım dilimlerine göre nispi ücret.");
    if (r.kural.indexOf("kapak") > -1) n.push("Ücret " + (r.tarife.icraKapakAsil ? "asıl alacağı" : "takipte kesinleşen tutarı") + " geçemediği için sınırlandı.");
    if (g.surede) n.push("Borçlu ödeme süresi içinde ödedi: ücretin dörtte üçü.");
    $("o-not").textContent = "İcra dairesi ücreti tarifeye göre hesaplar ve takip masrafına ekler (İİK m.138); avukatla müvekkil arasındaki sözleşme ayrıdır.";
    tekSonuc("Borçludan alınan icra vekâlet ücreti", r, n, "Takip tutarı dilimlere nasıl dağılıyor?", r.adim.length ? Y.nispi(miktar, r.tarife) : null, "Aynı takibin harç ve masrafıyla birlikte toplamı için icra masrafı aracını kullanın.");
  }

  function arabuluculuk() {
    var para = !al("v-parasiz"), anl = $("v-anlasma").value === "evet";
    A.goster({ arbTutar: para, arbMahkeme: !para && anl });
    var g = { tarih: $("v-tarih").value || undefined, tutar: A.tutar($("v-tutar")), anlasma: anl, parasiz: !para, mahkeme: $("v-arb-mahkeme").value };
    var r = Y.arabuluculuk(g), n = [], t = r.tarife;
    if (!anl) n.push("Anlaşma olmadı: maktu " + tl(t.arabuluculukYok) + ".");
    else if (!para) n.push("Konusu para olmayan işte anlaşma: görevli mahkemenin maktu ücretinin dörtte bir fazlası.");
    else if (r.kural.indexOf("nispiArti") > -1) n.push("Anlaşma oldu: nispi ücret " + tl(Y.nispi(g.tutar, t).ucret) + ", dörtte bir fazlasıyla.");
    else n.push("Tutar " + tl(t.arabuluculukEsik) + " sınırını geçmiyor: " + tl(t.arabuluculukYok) + ", dörtte bir fazlasıyla.");
    if (r.kural.indexOf("kapak") > -1) n.push("Ücret uyuşmazlık tutarını geçemez.");
    $("o-not").textContent = "Bu ücreti kişi kendi avukatına öder; karşı tarafa yüklenmez. Arabulucunun ücreti ayrı bir tarifeden hesaplanır.";
    tekSonuc("Avukata ödenecek en az ücret", r, n, "Anlaşılan tutar dilimlere nasıl dağılıyor?", r.kural.indexOf("nispiArti") > -1 ? Y.nispi(g.tutar, t) : null, "Dava şartı arabuluculukta (m.16). Daha azı kararlaştırılamaz.");
  }

  function hesapla() {
    var is = $("v-is").value;
    ["dava", "icra", "arb"].forEach(function (x) { $("v-grup-" + x).hidden = x !== is; });
    document.querySelectorAll("[data-is]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-is") === is); });
    durum.kaydet();
    try {
      if (is === "dava") dava(); else if (is === "icra") icra(); else arabuluculuk();
    } catch (e) {
      $("v-hata").textContent = e.message; $("pc-sonuc").classList.add("pc-bayat"); $("v-son").classList.add("pc-bayat"); dokum = "";
      return;
    }
    $("v-hata").textContent = "";
    $("pc-sonuc").classList.remove("pc-bayat"); $("v-son").classList.remove("pc-bayat");
    $("o-kopyala-durum").textContent = "";
  }

  durum.yukle();
  oran.oku();
  document.querySelectorAll("[data-is]").forEach(function (b) {
    b.addEventListener("click", function () { $("v-is").value = b.getAttribute("data-is"); hesapla(); });
  });
  A.bagla($("hesapla"), hesapla);
  A.kopyala($("o-kopyala"), $("o-kopyala-durum"), function () { return dokum; });
  hesapla();
})();
