/*
 * Yargı gideri araçlarının ortak arayüz katmanı (dava, icra, vekâlet).
 * Hesap yapmaz: sayı okuma ve yazma, adresteki durum (#, durum.js), alan
 * gösterme, kopyalama ve kabul oranı eğrisi.
 */
(function (root) {
  "use strict";

  var nf2 = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var nf0 = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function tl(v) { return nf2.format(v).replace(/,00$/, "") + " TL"; }
  function kisa(v) {
    if (v >= 1e6) return String(Math.round(v / 1e5) / 10).replace(".", ",") + " mn";
    if (v >= 1000) return nf0.format(Math.round(v / 1000)) + " bin";
    return nf0.format(v);
  }
  /* "1.250.000,50" → 1250000.5. Tek nokta ve ardından üç hane binliktir. */
  function tutar(el) {
    var s = String(el.value).trim().replace(/\s/g, "").replace(/(TL|₺|%)/gi, "");
    if (!s) return 0;
    if (s.indexOf(",") > -1) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    return /^\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN;
  }
  function bicimle(el) {
    var v = tutar(el);
    if (isFinite(v) && el.value.trim()) el.value = nf2.format(v).replace(/,00$/, "");
  }

  /* Adresteki durum: kısa anahtar → alan kimliği. Varsayılan değer yazılmaz. */
  function durum(alan) {
    var D = root.Durum, ilk = {};
    function al(el) { return el.type === "checkbox" ? (el.checked ? "1" : "0") : el.value; }
    Object.keys(alan).forEach(function (a) { ilk[a] = al($(alan[a])); });
    return {
      yukle: function () {
        if (!D) return;
        var q = D.oku();
        Object.keys(alan).forEach(function (a) {
          var v = q.get(a), el = $(alan[a]);
          if (v === null) return;
          if (el.type === "checkbox") { el.checked = v === "1"; return; }
          if (el.tagName === "SELECT" && !Array.prototype.some.call(el.options, function (o) { return o.value === v; })) return;
          el.value = v;
        });
      },
      kaydet: function () {
        if (!D) return;
        var q = new URLSearchParams();
        Object.keys(alan).forEach(function (a) {
          var el = $(alan[a]), v = al(el), kap = el.closest("[data-alan]");
          if (v !== ilk[a] && !(kap && kap.hidden)) q.set(a, v);
        });
        D.yaz(q);
      }
    };
  }

  function goster(harita) {
    document.querySelectorAll("[data-alan]").forEach(function (x) {
      var a = x.getAttribute("data-alan");
      if (a in harita) x.hidden = !harita[a];
    });
  }

  function satirlar(liste) {
    return liste.filter(Boolean).map(function (s) {
      return "<div" + (s[2] ? ' class="' + s[2] + '"' : "") + "><dt>" + s[0] + "</dt><dd>" + s[1] + "</dd></div>";
    }).join("");
  }

  function kopyala(dugme, yer, metin) {
    dugme.addEventListener("click", function () {
      var m = metin();
      if (!m) return;
      function bitti() { yer.textContent = "Kopyalandı"; }
      function eski() {
        var t = document.createElement("textarea");
        t.value = m; t.setAttribute("readonly", ""); t.style.position = "absolute"; t.style.left = "-9999px";
        document.body.appendChild(t); t.select();
        try { document.execCommand("copy"); bitti(); } catch (e) { yer.textContent = "Kopyalanamadı"; }
        document.body.removeChild(t);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(m).then(bitti, eski);
      else eski();
    });
  }

  /* kap: formu ve ikinci yüzeyin denetimlerini saran bölüm. */
  function bagla(kap, hesapla) {
    var zaman = null;
    kap.addEventListener("input", function () { clearTimeout(zaman); zaman = setTimeout(hesapla, 120); });
    kap.addEventListener("change", function (e) {
      if (e.target.hasAttribute && e.target.hasAttribute("data-para")) bicimle(e.target);
      hesapla();
    });
    kap.addEventListener("submit", function (e) { e.preventDefault(); hesapla(); });
  }

  /*
   * Kabul edilen tutar ile sürgü aynı bilgiyi taşır; asıl değer tutardır.
   * Dava değeri değişince oran korunur. o: { surgu, cikti, kutu, deger: kutu }
   */
  function oranBagi(o) {
    var oran = 0;
    function yazOran() {
      o.surgu.value = Math.round(oran * 100);
      o.cikti.textContent = "%" + String(Math.round(oran * 1000) / 10).replace(".", ",");
    }
    function oku() {
      var d = tutar(o.deger), v = tutar(o.kutu);
      if (d > 0 && isFinite(v)) { oran = Math.min(1, v / d); yazOran(); }
    }
    o.surgu.addEventListener("input", function () {
      var d = tutar(o.deger);
      oran = +o.surgu.value / 100;
      if (d > 0) o.kutu.value = nf2.format(Math.round(d * oran * 100) / 100).replace(/,00$/, "");
      yazOran();
    });
    o.kutu.addEventListener("input", oku);
    o.deger.addEventListener("input", function () {
      var d = tutar(o.deger);
      if (d > 0) o.kutu.value = nf2.format(Math.round(d * oran * 100) / 100).replace(/,00$/, "");
    });
    return { oku: oku, yuzde: function () { return oran * 100; } };
  }

  /* Harç tarifesi yılı geçtiyse söylenir: yeni tutar uydurulmaz. */
  function yilNotu(yil) {
    return new Date().getFullYear() > yil ? "Harç tutarları " + yil + " tarifesine göre; " + (yil + 1) + " tutarları henüz girilmedi. " : "";
  }

  /*
   * Kabul oranına göre iki tutar. Oran 0-100; işaret sürgüyle ya da grafiğe
   * basıp sürükleyerek taşınır. Sürgü klavyeyle aynı işi yapar.
   * o: { svg, surgu, yuzde: () → oran, adlar, aciklama }; ciz(f), f: oran → [birinci, ikinci]
   * (null: tarife kural koymuyor, çizgi kesilir)
   */
  function egri(o) {
    var W = 640, H = 290, SOL = 58, SAG = 14, UST = 16, ALT = 34, son = null;
    function X(p) { return SOL + p / 100 * (W - SOL - SAG); }
    function adim(m) {
      var t = m / 4, b = Math.pow(10, Math.floor(Math.log10(t || 1))), k = [1, 2, 2.5, 5, 10];
      for (var i = 0; i < k.length; i++) if (k[i] * b >= t) return k[i] * b;
      return 10 * b;
    }
    /* Genişlik ekrandan: yazı telefonda da 12 px kalır. */
    function ciz(f) {
      son = f;
      W = Math.max(280, Math.min(1000, o.svg.clientWidth || 640));
      o.svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      var p, v, n = [], mx = 0;
      for (p = 0; p <= 100; p++) { v = f(p); n.push(v); mx = Math.max(mx, v[0] || 0, v[1] || 0); }
      if (!mx) { o.svg.innerHTML = ""; return; }
      var a = adim(mx), tavan = Math.ceil(mx / a - 1e-9) * a;
      function Y(d) { return H - ALT - d / tavan * (H - UST - ALT); }
      var s = [];
      for (v = 0; v <= tavan + 1e-6; v += a) {
        s.push('<line class="yg-izgara" x1="' + SOL + '" x2="' + (W - SAG) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '"/>');
        s.push('<text class="yg-eksen" text-anchor="end" x="' + (SOL - 8) + '" y="' + (Y(v) + 4).toFixed(1) + '">' + kisa(v) + "</text>");
      }
      [0, 25, 50, 75, 100].forEach(function (q) {
        s.push('<text class="yg-eksen" text-anchor="' + (q === 100 ? "end" : "middle") + '" x="' + X(q) + '" y="' + (H - 12) + '">%' + q + "</text>");
      });
      /* Basamak yerinde iki nokta dikey birleşmez: uçlardaki sıçrama gerçek. */
      [0, 1].forEach(function (j) {
        var yol = "", kalem = false;
        n.forEach(function (d, q) {
          if (d[j] === null) { kalem = false; return; }
          var uc = (q === 1 || q === 100) && n[q - 1][j] !== null && Math.abs(d[j] - n[q - 1][j]) > mx * 0.08;
          yol += (kalem && !uc ? "L" : "M") + X(q).toFixed(1) + " " + Y(d[j]).toFixed(1);
          kalem = true;
        });
        s.push('<path class="yg-cizgi yg-s' + (j + 1) + '" d="' + yol + '"/>');
        [0, 100].forEach(function (q) {
          if (n[q][j] !== null) s.push('<circle class="yg-uc yg-n' + (j + 1) + '" cx="' + X(q) + '" cy="' + Y(n[q][j]).toFixed(1) + '" r="3"/>');
        });
      });
      var pp = o.yuzde(), dd = f(pp);
      s.push('<line class="yg-isaret" x1="' + X(pp).toFixed(1) + '" x2="' + X(pp).toFixed(1) + '" y1="' + UST + '" y2="' + (H - ALT) + '"/>');
      [0, 1].forEach(function (j) {
        if (dd[j] !== null) s.push('<circle class="yg-nokta yg-n' + (j + 1) + '" cx="' + X(pp).toFixed(1) + '" cy="' + Y(dd[j]).toFixed(1) + '" r="6"/>');
      });
      o.svg.innerHTML = s.join("");
      o.svg.setAttribute("aria-label", o.aciklama + " Kabul oranı %" + String(Math.round(pp * 10) / 10).replace(".", ",") + ": " + o.adlar.map(function (ad, j) { return ad + " " + (dd[j] === null ? "hesaplanmıyor" : tl(dd[j])); }).join(", ") + ".");
    }
    function tasi(e) {
      var k = o.svg.getBoundingClientRect(), x = (e.clientX - k.left) / k.width * W;
      var p = Math.round(Math.min(100, Math.max(0, (x - SOL) / (W - SOL - SAG) * 100)));
      if (+o.surgu.value === p) return;
      o.surgu.value = p;
      o.surgu.dispatchEvent(new Event("input", { bubbles: true }));
    }
    if (root.ResizeObserver) new ResizeObserver(function () {
      if (son && Math.abs((o.svg.clientWidth || W) - W) > 2) ciz(son);
    }).observe(o.svg);
    o.svg.addEventListener("pointerdown", function (e) { o.svg.setPointerCapture(e.pointerId); tasi(e); });
    o.svg.addEventListener("pointermove", function (e) { if (e.buttons) tasi(e); });
    return { ciz: ciz };
  }

  root.YargiArayuz = { $: $, esc: esc, tl: tl, kisa: kisa, tutar: tutar, durum: durum, goster: goster, satirlar: satirlar,
    kopyala: kopyala, bagla: bagla, oranBagi: oranBagi, yilNotu: yilNotu, egri: egri };
})(window);
