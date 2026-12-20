(function () {
  'use strict';
  var profil = document.querySelector('.home-kimlik');
  var menu = document.querySelector('.site-header');
  if (!profil || !menu || !('IntersectionObserver' in window)) return;
  // Mobil alt çubuktaki sabit düğme üst menüyle birlikte kaymalı.
  var nav = menu.querySelector('.site-nav');
  var toggle = menu.querySelector('.dizin-ac');
  if (nav && toggle) {
    var phone = matchMedia('(max-width: 860px)');
    function placeToggle() {
      if (phone.matches) nav.after(toggle);
      else nav.insertBefore(toggle, nav.querySelector('.dizin-menu'));
    }
    placeToggle();
    phone.addEventListener('change', placeToggle);
  }
  new IntersectionObserver(function (entries) {
    var satir = entries[entries.length - 1];
    menu.classList.toggle('profil-gecildi', !satir.isIntersecting && satir.boundingClientRect.bottom <= 0);
  }, { rootMargin: '0px 0px 100% 0px' }).observe(profil);
})();

/* Grafik kartları: çizgi CSS ile çizilirken banttaki kat ×1'den sayar.
   Hareket azaltma tercihinde ya da JS yoksa sayı olduğu gibi durur. */
(function () {
  'use strict';
  var kartlar = document.querySelectorAll('.project-card--grafik');
  if (!kartlar.length || !('IntersectionObserver' in window)) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  function say(el) {
    var metin = el.getAttribute('data-deger') || el.textContent;
    var on = metin.charAt(0) === '×' ? '×' : '';
    var sayi = metin.slice(on.length), hedef = parseFloat(sayi.replace(/\./g, '').replace(',', '.'));
    var ondalik = (sayi.split(',')[1] || '').length;
    if (!isFinite(hedef)) return;
    function yaz(v) {
      var p = v.toFixed(ondalik).split('.');
      p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      el.textContent = on + p.join(',');
    }
    var bas = null;
    function kare(z) {
      if (bas === null) bas = z;
      var t = Math.min(1, (z - bas - 200) / 1900);
      if (t < 0) { window.requestAnimationFrame(kare); return; }
      var e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      // Çizgi logaritmik: sayaç da üstel ilerler, nokta ile aynı hızda büyür.
      yaz(Math.exp(Math.log(hedef) * e));
      if (t < 1) window.requestAnimationFrame(kare); else el.textContent = metin;
    }
    yaz(1);
    window.requestAnimationFrame(kare);
  }
  var gozcu = new IntersectionObserver(function (girdiler) {
    girdiler.forEach(function (g) {
      if (!g.isIntersecting) return;
      gozcu.unobserve(g.target);
      var el = g.target.querySelector('.kart-iz-deger');
      if (el) say(el);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
  Array.prototype.forEach.call(kartlar, function (k) { gozcu.observe(k); });
})();

/* Ana sayfa kart ve kategori sayıları derlemede yazılır. */
(function () {
  'use strict';
  document.querySelectorAll('.directory-panel .chip[data-adet]').forEach(function (chip) {
    var count = chip.dataset.adet;
    var badge = document.createElement('span');
    badge.className = 'chip-count';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = count;
    chip.appendChild(badge);
  });
})();

/* Gündem şeridi Türkiye takvim gününü ve sıradaki beş tarihi gösterir. */
(function () {
  "use strict";
  var kap = document.getElementById("gn-tarih");
  if (!kap) return;
  var parcalar = new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date());
  var tarih = Object.fromEntries(parcalar.map(function (p) { return [p.type, p.value]; }));
  var bugun = tarih.year + "-" + tarih.month + "-" + tarih.day;
  var gelen = Array.prototype.filter.call(kap.querySelectorAll("li[data-tarih]"), function (l) {
    return l.getAttribute("data-tarih") >= bugun;
  }).slice(0, 5);
  gelen.forEach(function (l) {
    var g = Math.round((Date.parse(l.getAttribute("data-tarih")) - Date.parse(bugun)) / 864e5);
    l.querySelector(".gn-gun").textContent = g === 0 ? "Bugün" : g === 1 ? "Yarın" : g + " gün";
    l.hidden = false;
  });
  if (gelen.length) kap.classList.add("gn-hazir");
  else kap.querySelector(".gn-bos").hidden = false;
})();

/* Net maaş aleti: brüt değiştikçe bordro motoru yılı yeniden hesaplar; çizgi
   netin 12 aydaki seyrini, şerit brütün nereye gittiğini gösterir. Hesap
   tarayıcıda yapılır, hiçbir yere gönderilmez. */
(function () {
  "use strict";
  var B = window.Bordro, kok = document.getElementById("net-alet");
  if (!B || !kok) return;
  function $(id) { return document.getElementById(id); }
  var yil = B.sonYil(), asgari = B.parametre(yil).donemler[0].asgariBrut;
  var nf = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
  function tl(v) { return nf.format(Math.round(v)); }
  var NS = "http://www.w3.org/2000/svg", cizim = $("na-cizim"), girdi = $("na-brut"), kay = $("na-kaydirac");
  var W = 360, H = 132, SOL = 8, SAG = 352, UST = 9, ALT = 104, sonuc = null, etkin = -1;
  var ornek = Number(kay.defaultValue);
  kay.min = String(Math.ceil(asgari / 500) * 500);
  cizim.parentElement.hidden = false;
  $("na-serit").hidden = false;
  girdi.disabled = kay.disabled = false;
  $("na-yil").textContent = "· " + yil;

  function el(ad, oz) {
    var e = document.createElementNS(NS, ad);
    Object.keys(oz || {}).forEach(function (k) { e.setAttribute(k, oz[k]); });
    cizim.appendChild(e);
    return e;
  }
  function x(i) { return SOL + (SAG - SOL) * (i + 0.5) / 12; }

  /* İskelet bir kez kurulur; sonraki hesaplarda yalnız konumlar değişir. */
  el("path", { "class": "na-taban", d: "M" + SOL + " " + (ALT + 8) + " H" + SAG });
  var alan = el("path", { "class": "na-alan" });
  [0, 1, 2].forEach(function (i) {
    el("path", { "class": "na-kilavuz", d: "M" + SOL + " " + (UST + i * (ALT - UST) / 3) + " H" + SAG });
  });
  var cizgi = el("path", { "class": "na-cizgi" }), imlec = el("path", { "class": "na-imlec" });
  var noktalar = [], adlar = [];
  for (var i = 0; i < 12; i++) {
    noktalar.push(el("circle", { "class": "na-nokta-ay", r: 2.5, cx: x(i) }));
    var t = el("text", { x: x(i), y: H - 4, "text-anchor": "middle" });
    t.textContent = B.AY_ADLARI[i].slice(0, 3);
    adlar.push(t);
  }
  var vurgu = el("circle", { "class": "na-vurgu", r: 5 });

  for (var j = 0; j < 12; j++) (function (ay) {
    var b = el("rect", { "class": "na-bolge", x: SOL + (SAG - SOL) * ay / 12, y: 0, width: (SAG - SOL) / 12, height: H, tabindex: "0", role: "img" });
    function ac() { etkin = ay; oku(); }
    function kapat() { etkin = -1; oku(); }
    b.addEventListener("pointerenter", ac); b.addEventListener("focus", ac);
    b.addEventListener("pointerleave", kapat); b.addEventListener("blur", kapat);
    b.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      var h = cizim.querySelectorAll(".na-bolge")[Math.max(0, Math.min(11, ay + d))];
      if (h) h.focus();
    });
  })(j);

  function oku() {
    var A = sonuc.aylar, okuma = $("na-okuma");
    cizim.classList.toggle("na-etkin", etkin >= 0);
    if (etkin >= 0) {
      var a = A[etkin];
      imlec.setAttribute("d", "M" + x(etkin) + " " + UST + " V" + (ALT + 8));
      vurgu.setAttribute("cx", x(etkin)); vurgu.setAttribute("cy", noktalar[etkin].getAttribute("cy"));
      okuma.innerHTML = "<strong>" + a.ayAdi + ": " + tl(a.net) + " TL net.</strong> Gelir vergisi " + tl(a.gelirVergisi) + " TL, dilim %" + Math.round(a.dilim * 100) +
        (a.dilimGecisi ? ". Bu ay üst dilime geçiliyor." : ".");
      return;
    }
    var fark = Math.round(A[0].net) - Math.round(A[11].net), gecis = A.filter(function (m) { return m.dilimGecisi; });
    okuma.innerHTML = fark !== 0
      ? "Aralık neti Ocak ayına göre <strong>" + tl(Math.abs(fark)) + " TL daha " + (fark > 0 ? "düşük" : "yüksek") + ".</strong>" +
        (gecis.length ? " İlk vergi dilimi geçişi " + gecis[0].ayAdi + " ayında." : "")
      : "Ocak ve Aralık aylarında net maaş aynı düzeyde.";
  }

  function hesapla(brut) {
    kay.style.setProperty("--pos", 100 * (kay.value - kay.min) / (kay.max - kay.min) + "%");
    var b = Math.max(asgari, Math.min(2000000, brut));
    sonuc = B.hesaplaYil(b, yil);
    var A = sonuc.aylar, T = sonuc.toplam, net = A.map(function (a) { return a.net; });
    var enAz = Math.min.apply(null, net), enCok = Math.max.apply(null, net), aralik = Math.max(enCok - enAz, enCok * 0.02);
    function y(v) { return ALT - (v - enAz) / aralik * (ALT - UST); }
    var d = "";
    A.forEach(function (a, i) {
      cizim.querySelectorAll(".na-bolge")[i].setAttribute("aria-label", a.ayAdi + " net maaş " + tl(a.net) + " TL");
      var yy = y(a.net).toFixed(1), x0 = (SOL + (SAG - SOL) * i / 12).toFixed(1), x1 = (SOL + (SAG - SOL) * (i + 1) / 12).toFixed(1);
      d += (i ? " L" : "M") + x0 + " " + yy + " L" + x1 + " " + yy;
      noktalar[i].setAttribute("cy", yy);
      noktalar[i].setAttribute("class", "na-nokta-ay" + (a.dilimGecisi ? " na-gecis" : ""));
    });
    alan.setAttribute("d", d + " V" + (ALT + 8) + " H" + SOL + " Z");
    cizgi.setAttribute("d", d);
    $("na-aralik").textContent = tl(A[11].net);
    $("na-aralik").parentElement.hidden = false;
    $("na-net").textContent = tl(A[0].net);
    $("na-yillik").textContent = tl(T.net) + " TL";
    $("na-sgk").textContent = tl(T.sgk + T.issizlik) + " TL";
    $("na-vergi").textContent = tl(T.gelirVergisi + T.damga) + " TL";
    var p = $("na-serit").children;
    p[0].style.flexGrow = String(T.net); p[1].style.flexGrow = String(T.sgk + T.issizlik); p[2].style.flexGrow = String(T.gelirVergisi + T.damga);
    cizim.setAttribute("aria-label", "Net maaş Ocak'ta " + tl(A[0].net) + " TL, Aralık'ta " + tl(A[11].net) + " TL.");
    oku();
  }

  function sayi(s) { var n = Number(String(s).replace(/\./g, "").replace(/\s/g, "").replace(",", ".")); return isFinite(n) ? n : NaN; }
  girdi.addEventListener("input", function () {
    var v = sayi(girdi.value);
    if (!(v > 0)) return;
    kay.value = String(Math.min(+kay.max, Math.max(+kay.min, v)));
    hesapla(v);
  });
  girdi.addEventListener("blur", function () {
    var v = sayi(girdi.value);
    girdi.value = tl(v > 0 ? Math.max(asgari, Math.min(2000000, v)) : ornek);
    if (!(v > 0)) {
      kay.value = String(ornek);
      hesapla(ornek);
    }
  });
  kay.addEventListener("input", function () { girdi.value = tl(+kay.value); hesapla(+kay.value); });
  hesapla(sayi(girdi.value) || ornek);
})();

/* Gündem grafiği: aya gelince o ayın yıllık enflasyonu okunur (tools/gundem.js çizer). */
(function () {
  "use strict";
  var svg = document.getElementById("gn-cizim"), okuma = document.getElementById("gn-okuma");
  if (!svg || !okuma) return;
  var ilk = okuma.innerHTML, imlec = svg.querySelector(".gn-imlec"), vurgu = svg.querySelector(".gn-vurgu");
  svg.querySelectorAll(".gn-bolge").forEach(function (b) {
    function ac() {
      svg.classList.add("gn-etkin");
      imlec.setAttribute("d", "M" + b.getAttribute("data-x") + " 8 V" + svg.getAttribute("data-alt"));
      vurgu.setAttribute("cx", b.getAttribute("data-x")); vurgu.setAttribute("cy", b.getAttribute("data-y"));
      okuma.innerHTML = "<strong>" + b.getAttribute("data-ad") + ": " + b.getAttribute("data-deger") + "</strong> yıllık, aylık " + b.getAttribute("data-aylik");
    }
    function kapat() { svg.classList.remove("gn-etkin"); okuma.innerHTML = ilk; }
    b.addEventListener("pointerenter", ac); b.addEventListener("pointerleave", kapat);
  });
})();
