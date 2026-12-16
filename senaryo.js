/* Tek girdili duyarlılık analizi. Hesaplar sayfanın kendi motorunda kalır. */
(function () {
  "use strict";
  const tutar = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const yuvarla = x => Math.round(x * 100) / 100;

  function senaryolar(temel, adim, hesap) {
    return [-adim, 0, adim].map(fark => {
      const girdi = fark === 0 ? temel : yuvarla(temel * (100 + fark) / 100);
      let sonuc;
      if (girdi > 0 && Number.isFinite(girdi)) {
        try { sonuc = hesap(girdi); }
        catch (e) {
          if (!fark) return { fark, girdi, veri: null };
        }
      }
      const uygun = Array.isArray(sonuc) && sonuc.length === 2 && sonuc.every(Number.isFinite);
      return { fark, girdi, veri: uygun ? sonuc.map(yuvarla) : null };
    });
  }

  function grafik(degerler) {
    const alt = Math.min(0, ...degerler);
    const ust = Math.max(0, ...degerler);
    const x = v => 1 + (v - alt) / (ust - alt || 1) * 298;
    return degerler.map(v => [Math.min(x(0), x(v)), Math.abs(x(v) - x(0)), x(0)]);
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { senaryolar, grafik };
    return;
  }

  let alan, ayar, adim = 10, olcut = 0;
  function sil() {
    ayar = null;
    if (alan) alan.hidden = true;
  }
  function kur(hedef) {
    alan = document.createElement("section");
    alan.className = "sk-kiyas";
    alan.setAttribute("aria-labelledby", "sk-baslik");
    alan.innerHTML = `
      <div class="sk-ust">
        <h3 id="sk-baslik"></h3>
        <div role="group" aria-label="Girdideki değişim oranı">
          <button type="button" data-adim="5">±%5</button>
          <button type="button" data-adim="10">±%10</button>
          <button type="button" data-adim="20">±%20</button>
        </div>
      </div>
      <p class="sk-not"></p>
      <div class="sk-sec" role="group" aria-label="Grafikte karşılaştırılacak sonuç">
        <button type="button" data-olcut="0"></button>
        <button type="button" data-olcut="1"></button>
      </div>
      <div class="sk-grafik" aria-hidden="true"></div>
      <p class="sk-fark" role="status"></p>
      <div class="sk-tablo" tabindex="0" role="region" aria-label="Senaryo tutarları">
        <table><caption></caption><thead><tr></tr></thead><tbody></tbody></table>
      </div>`;
    hedef.after(alan);
    alan.addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b || !ayar) return;
      if (b.dataset.adim) adim = Number(b.dataset.adim);
      if (b.dataset.olcut !== undefined) olcut = Number(b.dataset.olcut);
      ciz();
    });
  }
  function ekle(kok, tur, metin) {
    const el = document.createElement(tur);
    el.textContent = metin;
    kok.appendChild(el);
    return el;
  }
  function ciz() {
    const { baslik, girdi, not, etiket, birim = "TL", temel, hesap } = ayar;
    const bul = sec => alan.querySelector(sec);
    const satir = senaryolar(temel, adim, hesap);
    if (!satir[1].veri) return sil();
    const mevcut = satir[1].veri[olcut];
    const secili = etiket[olcut];
    const ad = s => s.fark ? (s.fark < 0 ? "−" : "+") + "%" + adim : "Mevcut";
    const fark = s => yuvarla(s.veri[olcut] - mevcut);
    const format = n => tutar.format(n || 0);
    const isaret = n => (n > 0 ? "+" : "") + format(n);
    bul("h3").textContent = baslik;
    bul(".sk-not").textContent = not;
    alan.querySelectorAll("[data-adim]").forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.adim) === adim));
    alan.querySelectorAll("[data-olcut]").forEach((b, i) => {
      b.textContent = etiket[i];
      b.setAttribute("aria-pressed", i === olcut);
    });
    const cizim = bul(".sk-grafik"), bas = bul("thead tr"), govde = bul("tbody");
    for (const el of [cizim, bas, govde]) el.replaceChildren();
    bul("caption").textContent = "Tutarlar " + birim + " · Fark hesabı · " + secili;
    [girdi, ...etiket, "Fark"].forEach(x => { ekle(bas, "th", x).scope = "col"; });
    const bars = grafik(satir.map(s => s.veri ? s.veri[olcut] : 0));
    satir.forEach((s, i) => {
      const line = ekle(cizim, "div", "");
      ekle(line, "span", ad(s));
      const [x, w, sifir] = bars[i];
      const bar = ekle(line, "span", "");
      bar.innerHTML = `<svg viewBox="0 0 300 14" preserveAspectRatio="none"><rect x="${x}" y="2" width="${w}" height="10" rx="1"/><path d="M${sifir} 0v14"/></svg>`;
      ekle(line, "strong", s.veri ? format(s.veri[olcut]) : "—");
      const tr = govde.insertRow();
      const th = ekle(tr, "th", ad(s));
      th.scope = "row";
      ekle(th, "span", format(s.girdi));
      th.dataset.ad = girdi;
      for (let j = 0; j < 2; j++) {
        const td = ekle(tr, "td", s.veri ? format(s.veri[j]) : "—");
        td.dataset.ad = etiket[j];
        if (olcut === j) td.className = "sk-vurgu";
      }
      ekle(tr, "td", !s.veri || !s.fark ? "—" : isaret(fark(s))).dataset.ad = "Mevcuda göre fark";
    });
    const [dusuk,,yuksek] = satir;
    const degisim = yuksek.veri ? fark(yuksek) : 0;
    const yorum = !yuksek.veri ? "Üst senaryo hesaplanamadı." :
      girdi + " %" + adim + " arttığında " + secili.toLocaleLowerCase("tr") +
      (degisim === 0 ? " değişmiyor." :
        " " + format(Math.abs(degisim)) + " " + birim + (degisim > 0 ? " artıyor." : " azalıyor."));
    bul(".sk-fark").textContent = yorum + (!dusuk.veri ? " Alt senaryo hesaplanamadı." : "");
    alan.hidden = false;
  }
  function goster(yeni) {
    if (!(yeni.temel > 0) || !Number.isFinite(yeni.temel)) return sil();
    if (!alan) kur(document.getElementById(yeni.hedef));
    ayar = yeni;
    ciz();
  }
  window.Senaryo = { sil, goster };
})();
