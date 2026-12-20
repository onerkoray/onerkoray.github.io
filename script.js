/* Koray Öner — kişisel sayfa · tema geçişi ve yıl */
(function () {
  "use strict";
  var KEY = "onerkoray.theme";
  var order = ["auto", "light", "dark"];
  /* Görünen etiket Türkçe; saklanan değer (auto/light/dark) aynı kalıyor ki
     tema-erken.js ve eski tercihler bozulmasın. */
  var en = document.documentElement.lang === "en";
  var ETIKET = en ? { auto: "System", light: "Light", dark: "Dark" }
    : { auto: "Sistem", light: "Açık", dark: "Koyu" };
  // Üst çubukta konu ve hesap bağlantıları için tek düğme.
  var nav = document.querySelector(".site-nav");
  if (nav && nav.querySelector(".yan-ek")) {
    var toggle = document.createElement("button");
    var menu = document.createElement("div");
    toggle.type = "button";
    toggle.className = "theme-toggle dizin-ac";
    toggle.title = en ? "Explore topics and tools" : "Konular ve sık kullanılanlar";
    toggle.setAttribute("aria-label", toggle.title);
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", "dizin-menu");
    toggle.innerHTML = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="4" cy="10" r="1.6"/><circle cx="10" cy="10" r="1.6"/><circle cx="16" cy="10" r="1.6"/></svg>';
    menu.id = menu.className = "dizin-menu";
    menu.hidden = true;
    nav.querySelectorAll(".yan-ek,.yan-imza").forEach(function (el) { menu.appendChild(el); });
    nav.append(toggle, menu);
    function showMenu(open) {
      menu.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
    }
    toggle.addEventListener("click", function () { showMenu(menu.hidden); });
    document.addEventListener("click", function (e) {
      if (!menu.hidden && !toggle.contains(e.target)) showMenu(false);
    });
    document.addEventListener("focusin", function (e) {
      if (!menu.hidden && e.target !== toggle && !menu.contains(e.target)) showMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (!menu.hidden && e.key === "Escape") { showMenu(false); toggle.focus(); }
    });
  }
  var btn = document.getElementById("themeToggle");

  function apply(mode) {
    if (!ETIKET[mode]) mode = "auto";
    document.documentElement.setAttribute("data-theme", mode);
    if (btn) {
      var label = btn.querySelector(".theme-toggle-label");
      if (label) label.textContent = ETIKET[mode];
      btn.title = (en ? "Theme: " : "Tema: ") + ETIKET[mode];
    }
  }

  apply(localStorage.getItem(KEY) || "auto");

  if (btn) {
    btn.addEventListener("click", function () {
      var current = localStorage.getItem(KEY) || "auto";
      var next = order[(order.indexOf(current) + 1) % order.length];
      localStorage.setItem(KEY, next);
      apply(next);
    });
  }

  var yr = document.getElementById("year");
  if (yr) yr.textContent = new Date().getFullYear();

  /* Menü her sayfada aynı ve statik (tools/menu.py); eskiden alt sayfalara
     buradan eklenen "Araçlar" kısayolu, menü /araclar/'a bağlanınca ikinci
     bir "Araçlar" üretiyordu ve 7 Ekim 2026'da kaldırıldı. */

  /* Mark the actual page, without treating in-page anchors as page links. */
  document.querySelectorAll(".site-nav a").forEach(function (link) {
    var url = new URL(link.href, document.baseURI);
    if (!url.hash && url.origin === location.origin &&
        url.pathname.replace(/index\.html$/, "") === location.pathname.replace(/index\.html$/, "")) {
      link.setAttribute("aria-current", "page");
    }
  });

  /* ---- Renk paleti seçici (işaretleme: tools/menu.py) ---- */
  var ACCENT_KEY = "onerkoray.accent";
  /* 10 Aralık 2026: varsayılan indigo (asof ve Translationum ile aynı).
     Eski seçimler en yakın tona taşınır; karşılığı olmayan varsayılana döner. */
  var VARSAYILAN_ACCENT = "indigo";
  var ACCENTS = [
    ["indigo", "#2b47b5", "İndigo"],
    ["grafit", "#3d4b5c", "Grafit"],
    ["yesil", "#0e7c66", "Yeşil"],
    ["bordo", "#8e2b3d", "Bordo"]
  ];
  var ESKI_ACCENT = { mavi: "indigo", lacivert: "indigo", gul: "bordo" };
  function kayitliAccent() {
    var r = localStorage.getItem(ACCENT_KEY) || VARSAYILAN_ACCENT;
    if (ESKI_ACCENT[r]) { r = ESKI_ACCENT[r]; localStorage.setItem(ACCENT_KEY, r); }
    return ACCENTS.some(function (a) { return a[0] === r; }) ? r : VARSAYILAN_ACCENT;
  }
  /* Favicon paletle boyanmaz: logo ve favicon marka işaretidir, okurun
     seçtiği renkten bağımsızdır (style.css --marka). */

  function applyAccent(name) {
    name = name || VARSAYILAN_ACCENT;
    if (name !== VARSAYILAN_ACCENT) document.documentElement.setAttribute("data-accent", name);
    else document.documentElement.removeAttribute("data-accent");
    document.querySelectorAll(".palette-pop button").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-accent") === name));
    });
  }
  applyAccent(kayitliAccent());

  /* Palet, dil bağlantısı, GitHub düğmesi ve sol menünün "Konular" / "Sık
     kullanılan" grupları HTML'de durur (tools/menu.py yazar). 19 Aralık 2026'ya
     kadar burada sonradan ekleniyorlardı; her açılışta başlık ve içerik yerinden
     oynuyordu. Burada yalnızca davranış bağlanır. */

  var palToggle = document.querySelector(".palette-toggle");
  var palPop = document.querySelector(".palette-pop");
  if (palToggle && palPop) {
    palToggle.addEventListener("click", function () {
      var open = palPop.hidden;
      palPop.hidden = !open;
      palToggle.setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("click", function (e) {
      if (!palPop.hidden && !e.target.closest(".palette")) {
        palPop.hidden = true;
        palToggle.setAttribute("aria-expanded", "false");
      }
    });
    palPop.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () {
        var name = b.getAttribute("data-accent") || VARSAYILAN_ACCENT;
        localStorage.setItem(ACCENT_KEY, name);
        applyAccent(name);
      });
    });
  }

  /* Türkçe para alanlarında basamaklar gruplanır; noktalı ondalık girdi korunur. */
  var paraGruplari = new WeakSet();
  var turkcePara = /^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d*)?$/;
  document.querySelectorAll("input[data-tl-girdi]").forEach(function (input) {
    if (input.value.includes(".") && turkcePara.test(input.value)) paraGruplari.add(input);
  });
  document.addEventListener("input", function (event) {
    var input = event.target;
    if (event.isComposing || !input.matches?.("input[data-tl-girdi]")) return;
    var value = input.value;
    var rakamDuzenlemesi = (event.inputType === "insertText" && /^\d+$/.test(event.data || "")) ||
      (event.inputType || "").startsWith("delete");
    var eskiAyrac = paraGruplari.has(input) && rakamDuzenlemesi && /^-?[\d.]+(?:,\d*)?$/.test(value);
    if (!turkcePara.test(value) && !eskiAyrac) {
      paraGruplari.delete(input);
      return;
    }
    var parts = value.replace(/\./g, "").split(",");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    var formatted = parts.join(",");
    if (formatted.includes(".")) paraGruplari.add(input);
    else paraGruplari.delete(input);
    if (formatted === value) return;
    function yeniKonum(old) {
      var remaining = value.slice(0, old).replace(/\./g, "").length;
      var p = 0;
      while (remaining > 0 && p < formatted.length) {
        if (formatted.charAt(p++) !== ".") remaining--;
      }
      return p;
    }
    var start = yeniKonum(input.selectionStart), end = yeniKonum(input.selectionEnd);
    var direction = input.selectionDirection;
    input.value = formatted;
    input.setSelectionRange(start, end, direction);
  }, true);

  /* ---- Jenerik rapor: hesap araçlarına otomatik rapor başlığı + yazdır düğmesi ---- */
  /* data-rapor="yok" diyen araclar kendi belgesini uretir (or. fatura
     olusturucu); jenerik rapor basligi ve yazdir dugmesi onlara eklenmez. */
  var calcWrap = document.querySelector('.calc:not([data-rapor="yok"]) .wrap');
  if (calcWrap && !document.getElementById("printBtn")) {
    var h1 = document.querySelector("h1");
    var icon = document.querySelector('link[rel="icon"][type="image/svg+xml"]');
    var head = document.createElement("div");
    head.className = "report-head";
    head.setAttribute("aria-hidden", "true");
    head.innerHTML = (icon ? '<img src="' + icon.getAttribute("href") + '" alt="">' : "") +
      '<div><div class="report-title">' + (h1 ? h1.textContent : document.title) + " — Rapor</div>" +
      '<div class="report-meta">' + location.host + location.pathname + ' · Rapor tarihi: <span id="report-date"></span></div></div>';
    calcWrap.insertBefore(head, calcWrap.firstChild);
    var inputsDiv = document.createElement("div");
    inputsDiv.className = "report-inputs";
    inputsDiv.id = "report-inputs";
    inputsDiv.setAttribute("aria-hidden", "true");
    calcWrap.insertBefore(inputsDiv, head.nextSibling);
    var bar = document.createElement("p");
    bar.className = "report-actions no-print";
    bar.innerHTML = '<button type="button" id="printBtn" class="btn btn-primary"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v7H6zM6 12h1"/></svg> Raporu yazdır / PDF kaydet</button>';
    calcWrap.appendChild(bar);
    var foot = document.createElement("div");
    foot.className = "report-foot";
    foot.setAttribute("aria-hidden", "true");
    foot.textContent = "Bu rapor " + location.host + location.pathname +
      " adresindeki araçla bilgilendirme amaçlı oluşturulmuştur. · © Koray Öner";
    calcWrap.appendChild(foot);
    if (typeof window.buildReportInputs !== "function") {
      window.buildReportInputs = function () {
        var esc = function (s) {
          return String(s).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
          });
        };
        var parts = [];
        document.querySelectorAll(".calc input, .calc select").forEach(function (el) {
          if (el.type === "hidden" || el.closest("[hidden]") || !el.value) return;
          var lab = "";
          if (el.id) {
            var l = document.querySelector('label[for="' + el.id + '"]');
            if (l) lab = l.textContent.trim();
          }
          if (!lab && el.closest("label")) lab = el.closest("label").textContent.trim();
          if (el.type === "radio" || el.type === "checkbox") {
            if (!el.checked) return;
            parts.push("<strong>" + esc(lab || el.name || "Seçim") + "</strong>");
          } else {
            parts.push((lab ? "<strong>" + esc(lab) + ":</strong> " : "") + esc(el.value));
          }
        });
        inputsDiv.innerHTML = parts.join(" &nbsp;·&nbsp; ");
      };
    }
  }

  /* ---- Rapor yazdırma (araç sayfaları) ---- */
  var printBtn = document.getElementById("printBtn");
  if (printBtn) {
    printBtn.addEventListener("click", function () {
      var dateEl = document.getElementById("report-date");
      if (dateEl) {
        dateEl.textContent = new Date().toLocaleDateString("tr-TR", {
          day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit"
        });
      }
      if (typeof window.buildReportInputs === "function") window.buildReportInputs();
      window.print();
    });
  }

  /* Header'a kaydırma durumunda gölge ekle */
  var header = document.querySelector(".site-header");
  if (header) {
    var onScroll = function () {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* Scroll ile ortaya çıkma (reveal) animasyonu */
  var reveals = document.querySelectorAll(".reveal");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reveals.length) return;
  if (reduce || !("IntersectionObserver" in window)) {
    reveals.forEach(function (el) { el.classList.add("is-visible"); });
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin: "0px 0px -10% 0px", threshold: 0.08 });
  reveals.forEach(function (el) { io.observe(el); });
})();

/* ============================================================================
   Hareket katmanı
   ----------------------------------------------------------------------------
   Kaydırmada belirme ana sayfa dışında hiçbir sayfada yoktu. Burada sayfanın
   TÜRÜNE göre farklı bloklar seçiliyor; her yere aynı efekti uygulamak yazı
   sayfalarında okumayı bölüyordu.

     yazı sayfası  -> yalnızca görsel bloklar (figür, tablo, uyarı kutusu)
     yazı listesi  -> manşet, ayraç ve liste öğeleri (kademeli)
     diğer sayfa   -> hero dışındaki bölümler

   Sınıflar JS tarafından atanır: script çalışmazsa içerik gizlenmez.
   ========================================================================== */
(function () {
  "use strict";

  var azalt = window.matchMedia &&
              window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var ana = document.querySelector("main");

  /* ---- 1) Kaydırmada belirme ---- */
  (function () {
    if (azalt || !ana || !("IntersectionObserver" in window)) return;
    // Ana sayfada markup'ta yazılı .reveal düzeni var; ona karışma.
    if (document.querySelector(".reveal")) return;

    var hedefler = [];
    function topla(secici, kok) {
      var l = (kok || ana).querySelectorAll(secici);
      for (var i = 0; i < l.length; i++) {
        if (hedefler.indexOf(l[i]) < 0) hedefler.push(l[i]);
      }
    }

    if (ana.querySelector(".ed-body")) {
      // Yazı sayfası: metin akışına dokunma, yalnızca görsel bloklar.
      topla(".ed-figure, .ed-body > figure, .ed-body > table," +
            " .ed-body > .table-scroll, .ed-body > .legal-note");
    } else if (ana.querySelector(".ed-list, .ed-lead")) {
      // Yazı listesi
      topla(".ed-lead, .ed-rule, .ed-item");
    } else {
      // Araç ve kurumsal sayfalar: hero hariç bölümler
      var bolumler = ana.children;
      for (var i = 0; i < bolumler.length; i++) {
        var b = bolumler[i];
        if (b.tagName !== "SECTION") continue;
        if (b.classList.contains("hero")) continue;
        hedefler.push(b);
      }
    }
    if (!hedefler.length) return;

    document.documentElement.classList.add("js-hrk");

    var yukseklik = window.innerHeight || 800;
    hedefler.forEach(function (el) {
      // Zaten ekranda olan blok gizlenmez: yoksa açılışta görünen içerik
      // önce kaybolup sonra beliriyor — göze çarpan bir titreme.
      if (el.getBoundingClientRect().top < yukseklik * 0.92) return;
      // Kademe sayacı ebeveynin ÜZERİNDE tutulur; düz nesnede DOM düğümünü
      // anahtar yapmak hepsini "[object HTMLElement]" anahtarına çökertiyor
      // ve kademe kardeşler arası değil, sayfa geneli sayaca dönüşüyordu.
      var ebeveyn = el.parentNode;
      var sira = ebeveyn.__hrkSira || 0;
      ebeveyn.__hrkSira = sira + 1;
      if (sira) el.style.setProperty("--hrk-gecikme", Math.min(sira, 4) * 80 + "ms");
      el.classList.add("hrk");
    });

    var gizli = ana.querySelectorAll(".hrk");
    if (!gizli.length) return;

    var io = new IntersectionObserver(function (girisler) {
      girisler.forEach(function (g) {
        if (!g.isIntersecting) return;
        g.target.classList.add("gorunur");
        io.unobserve(g.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });

    for (var j = 0; j < gizli.length; j++) io.observe(gizli[j]);

    // Emniyet: gözlemci hiç tetiklenmezse içerik gizli kalmasın.
    setTimeout(function () {
      var kalan = document.querySelectorAll(".hrk:not(.gorunur)");
      for (var k = 0; k < kalan.length; k++) kalan[k].classList.add("gorunur");
    }, 3000);
  })();

  /* ---- 2) Okuma ilerlemesi (yalnızca yazı sayfaları) ---- */
  (function () {
    var govde = document.querySelector(".ed-body");
    var baslik = document.querySelector(".site-header");
    if (!govde || !baslik) return;

    var cubuk = document.createElement("div");
    cubuk.className = "okuma-cubugu";
    cubuk.setAttribute("aria-hidden", "true");
    baslik.appendChild(cubuk);

    var bekliyor = false;
    function guncelle() {
      bekliyor = false;
      var r = govde.getBoundingClientRect();
      var yol = r.height - window.innerHeight;
      var p = yol <= 0
        ? (r.bottom <= window.innerHeight ? 1 : 0)
        : (-r.top) / yol;
      cubuk.style.transform = "scaleX(" + Math.max(0, Math.min(1, p)) + ")";
    }
    function iste() {
      if (bekliyor) return;
      bekliyor = true;
      requestAnimationFrame(guncelle);
    }
    window.addEventListener("scroll", iste, { passive: true });
    window.addEventListener("resize", iste, { passive: true });
    guncelle();
  })();
})();

/* ============================================================================
   Sonuç nabzı — çıktı değiştiğinde görsel geri bildirim
   ----------------------------------------------------------------------------
   Araçlar anlık hesaplıyor; girdiyi değiştirince sonuç sessizce yer
   değiştiriyordu. Kısa bir halka, çıktının YENİLENDİĞİNİ gösteriyor.

   Metne dokunulmuyor: <output> öğeleri aria-live bölgesi, içeriği oynatmak
   ekran okuyucuya her ara değeri okuturdu. Buradaki hareket tamamen görsel.
   ========================================================================== */
(function () {
  "use strict";
  if (!("MutationObserver" in window)) return;
  var azalt = window.matchMedia &&
              window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (azalt) return;

  var ciktilar = document.querySelectorAll("output, .result");
  if (!ciktilar.length) return;

  // Açılıştaki ilk hesap nabız saymasın: her sayfa yüklenişinde yanıp
  // sönmek geri bildirim değil, gürültü olurdu.
  var hazir = false;
  setTimeout(function () { hazir = true; }, 700);

  ciktilar.forEach(function (el) {
    var sonSefer = 0;
    var gozlemci = new MutationObserver(function () {
      if (!hazir) return;
      var simdi = Date.now();
      if (simdi - sonSefer < 220) return;   // hızlı yazımda spam olmasın
      sonSefer = simdi;
      el.classList.remove("sonuc-nabiz");
      void el.offsetWidth;                  // animasyonu yeniden başlat
      el.classList.add("sonuc-nabiz");
    });
    gozlemci.observe(el, { childList: true, characterData: true, subtree: true });
    el.addEventListener("animationend", function () {
      el.classList.remove("sonuc-nabiz");
    });
  });
})();

/* Yalnızca taşan tablo, grafik ve kod alanlarını sekme sırasına ekle. */
(function () {
  var selector = ".table-scroll, .table-wrap, .tablo-genis, .kira-tablo-kap, pre, " +
    ".grafik-kap, .ed-grafik-kap, .sk-sarmal, .ih-sarmal, .bt-sarmal, .ss-kaydir, " +
    ".kl-tablo, .fi-duyarlilik, .na-omur, .ke-katki";
  var managed = new WeakSet();
  function update(box) {
    if (box.hasAttribute("tabindex") && !managed.has(box)) return;
    var style = getComputedStyle(box);
    var x = box.scrollWidth > box.clientWidth && /auto|scroll/.test(style.overflowX);
    var y = box.scrollHeight > box.clientHeight && /auto|scroll/.test(style.overflowY);
    if ((x || y) && box.clientWidth) {
      managed.add(box);
      box.tabIndex = 0;
    } else if (managed.has(box)) {
      box.removeAttribute("tabindex");
      managed.delete(box);
    }
  }
  var observer = window.ResizeObserver && new ResizeObserver(function (entries) {
    entries.forEach(function (entry) { update(entry.target); });
  });
  function scan() {
    document.querySelectorAll(selector).forEach(function (box) {
      update(box);
      if (observer) observer.observe(box);
    });
  }
  scan();
  window.addEventListener("load", scan, { once: true });
})();

// Dizin kapakları yalnızca görünür alana yaklaşınca indirilir.
(function () {
  var covers = document.querySelectorAll("img[data-cover]");
  function load(image) {
    image.src = image.dataset.cover;
    image.removeAttribute("data-cover");
  }
  if (!covers.length) return;
  if (!window.IntersectionObserver) return covers.forEach(load);
  var observer = new IntersectionObserver(function (items) {
    items.forEach(function (item) {
      if (!item.isIntersecting) return;
      observer.unobserve(item.target);
      load(item.target);
    });
  }, {rootMargin: "160px"});
  covers.forEach(function (image) { observer.observe(image); });
})();
