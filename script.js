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

  /* ---- Renk paleti seçici (header'a otomatik eklenir) ---- */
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
  var accentLabelsEn = { indigo: "Indigo", grafit: "Graphite", yesil: "Green", bordo: "Burgundy" };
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

  /* Widget yoksa header'a enjekte et (tüm alt sayfalarda markup gerektirmez) */
  var headerInner = document.querySelector(".site-header .header-inner");
  if (headerInner && !headerInner.querySelector(".palette")) {
    var pal = document.createElement("div");
    pal.className = "palette";
    var renk = en ? "Color" : "Renk";
    var palet = en ? "Choose a color palette" : "Renk paleti seç";
    pal.innerHTML =
      '<button class="theme-toggle palette-toggle" type="button" aria-expanded="false" aria-label="' + palet + '" title="' + palet + '">' +
      '<span class="palette-dot" aria-hidden="true"></span><span class="theme-toggle-label">' + renk + '</span></button>' +
      '<div class="palette-pop" hidden>' +
      ACCENTS.map(function (a) {
        var ad = en ? accentLabelsEn[a[0]] : a[2];
        return '<button type="button" data-accent="' + a[0] + '" style="--sw:' + a[1] + '" aria-label="' + ad + '" title="' + ad + '"></button>';
      }).join("") +
      "</div>";
    var themeBtn = headerInner.querySelector("#themeToggle");
    headerInner.insertBefore(pal, themeBtn);
    applyAccent(kayitliAccent());
    if (themeBtn) {
      themeBtn.insertAdjacentHTML("beforebegin", en ? '<a class="theme-toggle" href="/hakkimda/" hreflang="tr">TR</a>' : '<a class="theme-toggle" href="/en/" hreflang="en" aria-label="English">EN</a>');
      themeBtn.insertAdjacentHTML("afterend", '<a class="theme-toggle ust-bag--git" href="https://github.com/onerkoray" aria-label="GitHub" title="GitHub"><svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.49c-2.23.48-2.7-.95-2.7-.95-.36-.93-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.87.87 2.33.67.07-.52.28-.87.5-1.07-1.77-.2-3.64-.89-3.64-3.95 0-.88.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0z"/></svg></a>');
    }
  }

  /* Sol menünün alt grupları (geniş ekran). Genel menü statiktir
     (tools/menu.py); bunlar kısayoldur, betiksiz açılışta eksikleri duyulmaz. */
  var yan = document.querySelector(".site-nav");
  if (yan && !en && !yan.querySelector(".yan-ek")) {
    var grup = function (baslik, ogeler) {
      return '<div class="yan-ek"><h2>' + baslik + "</h2><ul>" + ogeler.map(function (o) {
        var burada = o[1] === location.pathname ? ' aria-current="page"' : "";
        return '<li><a href="' + o[1] + '"' + burada + ">" + o[0] + "</a></li>";
      }).join("") + "</ul></div>";
    };
    yan.insertAdjacentHTML("beforeend",
      grup("Konular", [["Maaş ve çalışma hayatı", "/rehber/#bordro"], ["SGK ve emeklilik", "/rehber/#sgk"],
        ["Vergi ve mali takvim", "/rehber/#vergi"], ["Hane ve işletme finansı", "/rehber/#finans"]]) +
      grup("Sık kullanılan", [["Brüt–net maaş", "/maas-hesaplama/"], ["Ne zaman emekli olurum?", "/ne-zaman-emekli-olurum/"],
        ["İşten ayrılma paketi", "/isten-ayrilma-hesaplama/"], ["Kira artışı", "/kira-artisi-hesaplama/"], ["Mali takvim", "/mali-takvim/"]]) +
      '<p class="yan-imza"><a href="https://veri.korayoner.dev/">Türkiye Verisi</a> · <a href="https://asof.korayoner.dev/">asof</a> · <a href="https://translationum.korayoner.dev/">Translationum</a></p>');
  }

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

  /* ---- Araç dizini: arama + kategori filtresi (ana sayfa) ---- */
  var search = document.getElementById("tool-search-input");
  var searchClear = document.getElementById("tool-search-clear");
  var chips = Array.prototype.slice.call(document.querySelectorAll(".chip[data-filter]"));
  var cards = Array.prototype.slice.call(document.querySelectorAll(".project-card[data-tags]"));
  if (cards.length && (search || chips.length)) {
    var chipText = {};
    chips.forEach(function (c) { chipText[c.dataset.filter] = c.firstChild.textContent; });
    var activeCat = "hepsi";
    /* Ana sayfa önce seçkiyi açar. Katalog filtreleri kalan kartları isteğe göre yükler. */
    var tumu = document.getElementById("tumu-goster");
    var oneCikan = cards.filter(function (c) { return c.hasAttribute("data-one"); }).length;
    var toplamCipi = chips.find(function (c) { return c.dataset.filter === "hepsi"; });
    var toplam = Number(toplamCipi && toplamCipi.dataset.adet) || cards.length;
    var acik = !tumu || !oneCikan, yukleniyor = null;
    var durum = document.getElementById("directory-status");

    function kataloguGetir() {
      if (cards.length === toplam) return Promise.resolve(true);
      if (yukleniyor) return yukleniyor;
      if (durum) durum.textContent = "Araçlar yükleniyor…";
      yukleniyor = fetch("/ana-araclar.json").then(function (r) {
        if (!r.ok) throw new Error("Katalog yüklenemedi.");
        return r.json();
      }).then(function (ek) {
        var sablon = document.createElement("template");
        sablon.innerHTML = ek.join("");
        var yeniler = [].slice.call(sablon.content.querySelectorAll(".project-card[data-tags]"));
        yeniler.forEach(function (c) { c.classList.remove("reveal"); });
        if (yeniler.length + cards.length !== toplam) throw new Error("Araç sayısı uyuşmuyor.");
        var liste = cards[0].parentElement;
        var son = liste.querySelector(".project-card--soon");
        liste.insertBefore(sablon.content, son);
        cards = cards.concat(yeniler);
        return true;
      }).catch(function () {
        if (durum) {
          durum.textContent = "Liste yüklenemedi. ";
          var yedek = document.createElement("a");
          yedek.href = "/araclar/";
          yedek.textContent = "Araç kataloğunu açın";
          durum.appendChild(yedek);
        }
        return false;
      }).finally(function () {
        yukleniyor = null;
      });
      return yukleniyor;
    }

    async function suz() {
      if (cards.length !== toplam && (acik || activeCat !== "hepsi" || (search && search.value.trim())) && !(await kataloguGetir())) return;
      applyFilter();
    }
    if (tumu && oneCikan) {
      tumu.hidden = false;
      tumu.textContent = "Tüm araçları göster (" + toplam + ")";
      tumu.addEventListener("click", async function () {
        if (!(await kataloguGetir())) return;
        acik = true;
        applyFilter();
        var ilk = cards.filter(function (c) { return !c.hasAttribute("data-one"); })[0];
        var a = ilk && ilk.querySelector("a");
        if (a) {
          a.focus({preventScroll:true});
          ilk.scrollIntoView({block:"center"});
        }
      });
    }
    function normalizeSearch(text) {
      return text.toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }
    function applyFilter() {
      var q = search ? normalizeSearch(search.value.trim()) : "";
      var visible = 0;
      cards.forEach(function (card) {
        var tags = (card.getAttribute("data-tags") || "").toLocaleLowerCase("tr");
        var cat = card.dataset.konu || card.dataset.cat || "";
        var okCat = activeCat === "hepsi" || cat === activeCat;
        var haystack = normalizeSearch(tags + " " + card.textContent + " " + (chipText[cat] || ""));
        var okText = !q || q.split(/\s+/).every(function (word) { return haystack.indexOf(word) !== -1; });
        var kisa = !acik && !q && activeCat === "hepsi" && !card.hasAttribute("data-one");
        var show = okCat && okText && !kisa;
        card.classList.toggle("is-hidden", !show);
        if (show) visible++;
      });
      if (tumu) tumu.hidden = acik || !!q || activeCat !== "hepsi";
      var empty = document.getElementById("no-results");
      if (empty) empty.hidden = visible > 0;
      var status = document.getElementById("directory-status");
      if (status) status.textContent = visible + " / " + toplam + " araç gösteriliyor";
      var soon = document.querySelector(".project-card--soon");
      if (soon) soon.hidden = !!q || activeCat !== "hepsi";
      /* Grafik kartları araç değil: arama ya da kategori seçiliyken
         sonuç listesine karışmasınlar, sayıma da girmezler. */
      document.querySelectorAll(".project-card--grafik").forEach(function (g) {
        g.classList.toggle("is-hidden", !!q || activeCat !== "hepsi");
      });
      if (searchClear) searchClear.hidden = !search || !search.value;
    }
    applyFilter();
    if (search) search.addEventListener("input", suz);
    if (searchClear) searchClear.addEventListener("click", function () {
      if (!search) return;
      search.value = "";
      search.focus();
      applyFilter();
    });
    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        activeCat = chip.getAttribute("data-filter");
        if (activeCat === "hepsi") acik = true;
        chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c === chip)); });
        suz();
      });
    });
  }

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
