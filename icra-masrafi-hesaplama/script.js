/* İcra masrafı aracı: alanları okur, finans/yargi-gideri.js hesaplar, sonucu yazar. */
(function () {
  "use strict";
  var Y = window.YargiGideri, A = window.YargiArayuz;
  if (!Y || !A) return;
  var $ = A.$, tl = A.tl, dokum = "", secili = "hacizOnce";

  var durum = A.durum({ tur: "i-tur", asil: "i-asil", faiz: "i-islemis", bas: "i-bas", bit: "i-bit", faizturu: "i-faiz", oran: "i-oran",
    borclu: "i-borclu", vekil: "i-vekil", isci: "i-isci", konut: "i-konut", islem: "i-islem", diger: "i-diger", tebligat: "i-tebligat", asama: "i-asama" });
  function al(id) { return $(id).checked; }

  function hesapla() {
    window.Senaryo?.sil();
    var tur = $("i-tur").value;
    A.goster({ isci: tur === "ilamli", oran: $("i-faiz").value === "oran" });
    secili = $("i-asama").value;
    durum.kaydet();
    function takip(asil) {
      const faiz = ft === "yok" ? { faiz: 0, gun: 0, donem: [] } : Y.faizHesap(asil, $("i-bas").value, $("i-bit").value, ft === "oran" ? A.tutar($("i-oran")) : undefined);
      return { faiz, sonuc: Y.icra({ tur: tur, asil: asil, islemis: A.tutar($("i-islemis")), faiz: faiz.faiz, borclu: A.tutar($("i-borclu")), vekil: al("i-vekil"),
        isci: al("i-isci"), konut: al("i-konut"), islem: A.tutar($("i-islem")), diger: A.tutar($("i-diger")), tebligat: A.tutar($("i-tebligat")) }) };
    }
    var r, f;
    try {
      var asil = A.tutar($("i-asil")), ft = $("i-faiz").value;
      if (!(asil > 0)) throw new Error("Asıl alacağı girin.");
      var ilk = takip(asil);
      r = ilk.sonuc;
      f = ilk.faiz;
    } catch (e) {
      $("i-hata").textContent = e.message; $("pc-sonuc").classList.add("pc-bayat"); $("i-son").classList.add("pc-bayat"); dokum = "";
      return;
    }
    $("i-hata").textContent = "";
    $("pc-sonuc").classList.remove("pc-bayat"); $("i-son").classList.remove("pc-bayat");
    var s = r.asamalar.filter(function (x) { return x.id === secili; })[0], ac = r.acilis;
    var sureAd = r.sure + " gün içinde";
    window.Senaryo?.goster({
      hedef: "i-son", temel: asil, girdi: "Asıl alacak",
      baslik: "Alacak tutarının takibe etkisi", etiket: ["Borçlu ödemesi", "Takip masrafı"],
      not: "Takip ve ödeme aşaması aynı kalır. İşlemiş faiz girdisi sabit tutulur, dönem faizi yeni tutara göre hesaplanır.",
      hesap(x) {
        const y = takip(x).sonuc.asamalar.find(a => a.id === secili);
        return [y.borclu, y.ek];
      }
    });
    function ad(x) { return x.id === "surede" ? "Ödeme emrinden sonra " + sureAd : x.ad; }

    $("o-borclu").textContent = tl(s.borclu);
    $("o-acilis").textContent = tl(ac.toplam);
    $("o-alt").textContent = ad(s) + ": " + tl(Y.kurus(r.takip + r.faiz)) + " alacak ve faiz, " + tl(s.ek) + " takip masrafı";
    var acSatir = [
      ["Başvurma harcı", r.isci ? "alınmaz" : tl(ac.basvurma)],
      r.tur.pesin ? ["Peşin harç <span class=\"pc-kucuk\">takip tutarının binde " + r.harc.icraPesin + "'i</span>", tl(ac.pesin)] : ["Peşin harç", "ilamlı takipte yok"],
      ac.suret && ["Vekâletname sureti harcı", tl(ac.suret)],
      ac.pul && ["Vekâlet pulu", tl(ac.pul)],
      ["Tebligat", tl(ac.tebligat)],
      ["Takibi açarken toplam", tl(ac.toplam), "pc-ana"]
    ];
    $("o-kalemler").innerHTML = A.satirlar(acSatir);
    $("o-not").textContent = A.yilNotu(Y.HARC_YILI) + (r.isci ? "İşçi alacağı ilamında harç baştan istenmez, tahsil sırasında borçludan alınır (Harçlar K. m.33). " : "") +
      (f.tahmini ? "Kanuni faiz 1 Ocak 2027'de TCMB'nin 31 Aralık reeskont oranına göre yeniden belirlenir; araç 2027 günlerini %31 ile sayıyor. " : "");

    /* Aşamalar */
    var mx = Math.max.apply(null, r.asamalar.map(function (x) { return x.ek; }));
    $("o-asamalar").innerHTML = r.asamalar.map(function (x) {
      function b(v, s) { return v > 0 ? '<span class="' + s + '" style="flex: 0 0 ' + (v / mx * 100).toFixed(2) + '%"></span>' : ""; }
      return '<li><button type="button" class="yg-asama" data-asama="' + x.id + '" aria-pressed="' + (x.id === secili) + '"><b>' + A.esc(ad(x)) + '</b><span class="yg-asama-tutar">+' + tl(x.ek) + "</span>" +
        '<span class="yg-cubuk" aria-hidden="true">' + b(x.tahsil, "yg-k1") + b(x.vekalet, "yg-k2") + b(x.masraf, "yg-k3") + "</span></button></li>";
    }).join("");

    var bSatir = [
      ["Asıl alacak" + (r.islemis ? " ve işlemiş faiz" : ""), tl(r.takip)],
      r.faiz > 0 && ["Takipten sonraki faiz <span class=\"pc-kucuk\">" + f.donem.map(function (d) { return d.gun + " gün %" + String(d.oran).replace(".", ","); }).join(" + ") + "</span>", tl(r.faiz)],
      ["Tahsil harcı <span class=\"pc-kucuk\">%" + String(Math.round(s.oran * 1e4) / 1e4).replace(".", ",") + "</span>", tl(s.tahsil)],
      s.vekalet > 0 && ["Alacaklı vekilinin ücreti" + (s.id === "surede" ? ' <span class="pc-kucuk">dörtte üçü</span>' : ""), tl(s.vekalet)],
      ["Takip masrafları", tl(s.masraf)],
      ["Borçlunun ödeyeceği", tl(s.borclu), "pc-ana"]
    ];
    $("o-borclu-kalemler").innerHTML = A.satirlar(bSatir);
    var aSatir = [
      ["Alacak ve faiz", tl(Y.kurus(r.takip + r.faiz))],
      ["Cezaevi harcı <span class=\"pc-kucuk\">%" + Y.CEZAEVI + "</span>", "−" + tl(s.cezaevi)],
      ac.pul > 0 && ["Vekâlet pulu", "−" + tl(ac.pul)],
      ["Alacaklının eline geçen", tl(s.alacakli), "pc-ana"],
      ["Takipten vazgeçilirse tahsil harcı", tl(s.vazgecme)]
    ];
    $("o-alacakli-kalemler").innerHTML = A.satirlar(aSatir);
    $("o-asama-not").textContent = (s.vekalet > 0 ? "Alacaklı vekilinin ücreti avukata ait sayılır ve alacaklının eline geçen tutara girmez. " : "") +
      (s.id === "hacizSonra" || s.id === "satis" ? (A.tutar($("i-islem")) ? "" : "Haciz, muhafaza ve satış işlemlerinin her biri için " + tl(r.harc.disIslem) + " harç ayrıca eklenir; işlem sayısını girin. ") : "");

    dokum = ["İcra masrafı, " + Y.HARC_YILI + " tarifesi", r.tur.ad + " · " + ad(s), ""]
      .concat(acSatir, [["", ""]], bSatir, [["", ""]], aSatir).filter(Boolean)
      .map(function (x) { return x[0] ? x[0].replace(/<[^>]+>/g, "") + ": " + x[1] : ""; })
      .concat(["", "korayoner.dev/icra-masrafi-hesaplama/"]).join("\n");
    $("o-kopyala-durum").textContent = "";
  }

  durum.yukle();
  $("o-asamalar").addEventListener("click", function (e) {
    var b = e.target.closest("[data-asama]");
    if (!b) return;
    var id = b.getAttribute("data-asama");
    $("i-asama").value = id;
    hesapla();
    $("o-asamalar").querySelector('[data-asama="' + id + '"]').focus();
  });
  A.bagla($("hesapla"), hesapla);
  A.kopyala($("o-kopyala"), $("o-kopyala-durum"), function () { return dokum; });
  hesapla();
})();
