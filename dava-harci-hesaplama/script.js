/* Dava harcı aracı: alanları okur, finans/yargi-gideri.js hesaplar, sonucu yazar. */
(function () {
  "use strict";
  var Y = window.YargiGideri, A = window.YargiArayuz;
  if (!Y || !A) return;
  var $ = A.$, tl = A.tl, dokum = "";

  var durum = A.durum({ mahkeme: "d-mahkeme", konu: "d-konu", deger: "d-deger", beden: "d-cismani", tuketici: "d-tuketici",
    davaci: "d-davaci", davali: "d-davali", vekil: "d-vekil", karsivekil: "d-karsi", kesif: "d-kesif", tedbir: "d-tedbir",
    bilirkisi: "d-bilirkisi", icra: "d-icra", tebligat: "d-tebligat", sonuc: "d-sonuc", asama: "d-asama", karar: "d-hukum", kabul: "d-kabul" });
  var oran = A.oranBagi({ surgu: $("d-oran"), cikti: $("d-oran-yaz"), kutu: $("d-kabul"), deger: $("d-deger") });
  var egri = A.egri({ svg: $("d-egri"), surgu: $("d-oran"), yuzde: oran.yuzde, adlar: ["davacının cebinden çıkan", "davalının ödediği"],
    aciklama: "Davanın toplam masrafı iki taraf arasında kabul oranına göre bölünüyor; davanın konusu olan para dâhil değil." });

  var DEGER = {
    alacak: ["Dava değeri (TL)", "İstediğiniz para. Islahla artırırsanız harcı da tamamlarsınız."],
    maddi: ["İstenen maddi tazminat (TL)", "Manevi tazminat da istiyorsanız onu ayrı hesaplayın: kuralları farklı."],
    manevi: ["İstenen manevi tazminat (TL)", "Manevi tazminat bölünemez; baştan tamamı istenir."],
    tasinmaz: ["Taşınmazın dava konusu değeri (TL)", "Pay davasında yalnız payınızın değeri."],
    tahliye: ["Bir yıllık kira (TL)", "Tahliyede harç bir yıllık kira üzerinden (Harçlar K. m.17)."],
    nafaka: ["Bir yıllık nafaka (TL)", "Aylık istenen nafakanın 12 katı."]
  };
  function al(id) { return $(id).checked; }

  function acilisGirdi() {
    return { mahkeme: $("d-mahkeme").value, tur: $("d-konu").value, deger: A.tutar($("d-deger")), cismani: al("d-cismani"),
      tuketici: al("d-tuketici"), davaci: A.tutar($("d-davaci")), davali: A.tutar($("d-davali")), vekil: al("d-vekil"),
      kesif: al("d-kesif"), tedbir: al("d-tedbir"), bilirkisi: A.tutar($("d-bilirkisi")),
      icraPesin: $("d-konu").value === "alacak" ? A.tutar($("d-icra")) : 0, tebligat: A.tutar($("d-tebligat")) };
  }

  /* Tarafın rengi grafikteki çizgisiyle aynı; kalemler o rengin tonları. */
  function parca(ad, liste, toplam, olcek, taraf) {
    var dolu = liste.filter(function (p) { return p[1] > 0; });
    return '<div class="' + taraf + '"><div class="yg-taraf-ust"><span class="yg-taraf-ad">' + ad + '</span><span class="yg-taraf-tutar">' + tl(toplam) + "</span></div>" +
      '<div class="yg-cubuk" aria-hidden="true">' + dolu.map(function (p) { return '<span class="' + p[2] + '" style="flex: 0 0 ' + (olcek ? p[1] / olcek * 100 : 0).toFixed(2) + '%"></span>'; }).join("") + "</div>" +
      '<ul class="yg-parcalar">' + (dolu.length ? dolu.map(function (p) { return '<li><span class="yg-kutu ' + p[2] + '"></span>' + p[0] + " " + tl(p[1]) + "</li>"; }).join("") : "<li>Yargılama masrafı ödemiyor</li>") + "</ul></div>";
  }

  function hesapla() {
    var tur = $("d-konu").value, mah = $("d-mahkeme").value, sonuc = $("d-sonuc").value, T = Y.TURLER[tur];
    var ikili = !!(T.maktu || T.tumdenBir);
    A.goster({ deger: !T.maktu, cismani: !!T.tazminat, tuketici: mah === "tuketici", icra: tur === "alacak",
      asama: sonuc !== "karar", oran: !ikili && (sonuc === "karar" || sonuc === "sulh"), hukum: ikili && sonuc === "karar", egri: !ikili && sonuc === "karar" });
    if (DEGER[tur]) { $("d-deger-etiket").textContent = DEGER[tur][0]; $("d-deger-not").textContent = DEGER[tur][1]; }
    $("d-kabul-etiket").textContent = sonuc === "sulh" ? "Anlaşılan tutar (TL)" : "Mahkemenin kabul ettiği tutar (TL)";
    durum.kaydet();

    var a, s;
    try {
      a = Y.davaAcilis(acilisGirdi());
      var kabul = ikili ? ($("d-hukum").value === "kabul" ? (T.maktu ? 1 : a.deger) : 0) : A.tutar($("d-kabul"));
      if (ikili && sonuc === "sulh") kabul = T.maktu ? 1 : a.deger;
      s = Y.davaSonu(a, { sonuc: sonuc, kabul: kabul, asama: $("d-asama").value, davaliVekil: al("d-karsi") });
    } catch (e) {
      $("d-hata").textContent = e.message; $("pc-sonuc").classList.add("pc-bayat"); $("d-son").classList.add("pc-bayat"); dokum = "";
      return;
    }
    $("d-hata").textContent = "";
    $("pc-sonuc").classList.remove("pc-bayat"); $("d-son").classList.remove("pc-bayat");

    /* Açılış */
    var kl = a.kalemler, h = a.harc;
    $("o-toplam").textContent = tl(a.toplam);
    var harc = Y.kurus(kl.basvurma + kl.pesin + kl.tedbir + kl.kesif + kl.suret);
    $("o-alt").textContent = "Harçlar " + tl(harc) + ", gider avansı " + tl(Y.kurus(kl.avans + kl.bilirkisi)) + (kl.pul ? ", vekâlet pulu " + tl(kl.pul) : "");
    var satir = [
      ["Başvurma harcı", a.muaf ? "muaf" : tl(kl.basvurma)],
      ["Peşin harç" + (T.maktu ? ' <span class="pc-kucuk">maktu</span>' : ' <span class="pc-kucuk">karar harcının 1/' + a.bolen + "'i</span>"), a.muaf ? "muaf" : tl(kl.pesin)],
      kl.tedbir && ["İhtiyati tedbir ya da haciz harcı", tl(kl.tedbir)],
      kl.kesif && ["Keşif harcı", tl(kl.kesif)],
      kl.suret && ["Vekâletname sureti harcı", tl(kl.suret)],
      kl.pul && ["Vekâlet pulu", tl(kl.pul)],
      ["Gider avansı <span class=\"pc-kucuk\">" + Y.AVANS.kat + " × " + a.taraf + " taraf × " + tl(a.tebligat) + " + " + tl(Y.AVANS.sabit) + "</span>", tl(kl.avans)],
      kl.bilirkisi && ["Bilirkişi ve tanık avansı", tl(kl.bilirkisi)],
      ["Toplam", tl(a.toplam), "pc-ana"]
    ];
    $("o-kalemler").innerHTML = A.satirlar(satir);
    var not = [A.yilNotu(Y.HARC_YILI)];
    if (a.muaf) not.push("Tüketici mahkemesinde tüketici harç ödemez (6502 m.73/2); gider avansını yatırır. ");
    else {
      if (a.pesinTaban && !T.maktu) not.push("Hesaplanan " + tl(a.pesinHam) + ", nispi harcın alt sınırının altında kaldığı için peşin harç " + tl(h.maktu) + ". ");
      if (a.mahsup) not.push("İcra takibinde ödenen " + tl(a.mahsup) + " peşin harçtan düşüldü (Harçlar K. m.29). ");
      if (!T.maktu) not.push("Dava tamamen kazanılırsa toplam karar harcı " + tl(a.kararTam) + "; kalanı karardan sonra ödenir.");
    }
    $("o-not").textContent = not.join("");

    /* Sonuç */
    var mx = Math.max(s.davaci, s.davali) || 1;
    $("o-taraflar").innerHTML =
      parca("Davacının cebinden çıkan", [["Masraf", Y.kurus(s.giderDavaci + s.pul), "yg-a3"], ["Karar harcı", s.davaliOder ? 0 : s.karar, "yg-a2"], ["Karşı vekâlet", s.vekaletDavali, "yg-a1"]], s.davaci, mx, "yg-t1") +
      parca("Davalının ödediği", [["Masraf", s.giderDavali, "yg-a3"], ["Karar harcı", s.davaliOder ? s.karar : 0, "yg-a2"], ["Karşı vekâlet", s.vekaletDavaci, "yg-a1"]], s.davali, mx, "yg-t2");
    $("o-sonuc-kalemler").innerHTML = A.satirlar([
      ["Karar ve ilam harcı" + (s.pay < 1 ? ' <span class="pc-kucuk">' + (s.pay > 0.5 ? "2/3" : "1/3") + "'ü alınır</span>" : ""), a.muaf && !s.davaliOder ? "muaf" : tl(s.karar)],
      ["Peşin yatırılan", a.muaf ? "muaf" : tl(a.pesinToplam)],
      s.bakiye > 0 && ["Karardan sonra ödenecek kalan", tl(s.bakiye), "pc-ana"],
      s.iade > 0 && ["Davacıya iade edilecek", tl(s.iade), "pc-ana"]
    ]);
    var n = [];
    if (s.maneviIptal) n.push("Manevi tazminatta kısmi ret: Anayasa Mahkemesi'nin iptalinden sonra reddedilen kısım için davacıya masraf ve karşı vekâlet ücreti yüklenmiyor.");
    if (s.belirsiz) n.push("Nafaka talebinin tamamı reddedilirse karşı vekâlet ücreti için tarifede açık kural yok; araç bu kalemi toplama katmıyor.");
    if (sonuc === "sulh") n.push("Sulhte masrafı anlaşma böler. Araç, anlaşmada hüküm yokmuş gibi herkesi kendi yaptığı harcamayla bırakıyor.");
    if (sonuc === "kabul") n.push("Davalı, davanın açılmasına sebep olmadıysa ve ilk celsede kabul ederse masraf davacıda kalabilir (HMK m.312/2).");
    if (s.davaliOder && s.bakiye > 0) n.push("Kalan harç davalıdan istenir; ödenmemiş olması kararın tebliğine ve icraya konmasına engel değil (Harçlar K. m.28/a).");
    $("o-sonuc-not").textContent = n.join(" ");

    if (!ikili && sonuc === "karar") egri.ciz(function (p) {
      var q = Y.davaSonu(a, { sonuc: "karar", kabul: p >= 100 ? a.deger : a.deger * p / 100, davaliVekil: al("d-karsi") });
      return [q.davaci, q.davali];
    });

    dokum = ["Dava masrafı, " + Y.HARC_YILI + " tarifesi", $("d-mahkeme").selectedOptions[0].text + " · " + T.ad + (T.maktu ? "" : " · " + tl(a.deger)), "",
      "Açılışta yatırılacak: " + tl(a.toplam)]
      .concat(satir.filter(Boolean).slice(0, -1).map(function (x) { return "  " + x[0].replace(/<[^>]+>/g, "") + ": " + x[1]; }))
      .concat(["", "Dava sonunda (" + $("d-sonuc").selectedOptions[0].text.toLocaleLowerCase("tr") + (ikili ? "" : ", " + tl(s.kabul)) + ")",
        "  Karar ve ilam harcı: " + tl(s.karar), "  Davacının cebinden çıkan: " + tl(s.davaci), "  Davalının ödediği: " + tl(s.davali), "", "korayoner.dev/dava-harci-hesaplama/"]).join("\n");
    $("o-kopyala-durum").textContent = "";
  }

  durum.yukle();
  oran.oku();
  A.bagla($("hesapla"), hesapla);
  A.kopyala($("o-kopyala"), $("o-kopyala-durum"), function () { return dokum; });
  hesapla();
})();
