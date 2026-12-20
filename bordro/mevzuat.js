(() => {
  "use strict";

  const secim = document.getElementById("mevzuat-secim");
  const yil = document.getElementById("mevzuat-yil");
  const ay = document.getElementById("mevzuat-ay");
  const gun = document.getElementById("mevzuat-gun");
  const durum = document.getElementById("mevzuat-durum");
  const tekrar = document.getElementById("mevzuat-tekrar");
  const sonuc = document.getElementById("mevzuat-sonuc");
  const tutarlar = document.getElementById("mevzuat-tutarlar");
  const dilimler = document.getElementById("mevzuat-dilimler");
  const vergiKaynagi = document.getElementById("mevzuat-vergi-kaynak");
  const para = new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: 2, maximumFractionDigits: 2
  });
  const oran = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });
  const kisaTarih = new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeZone: "UTC" });
  const uzunTarih = new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: "UTC" });
  const ayAdi = new Intl.DateTimeFormat("tr-TR", { month: "long", timeZone: "UTC" });
  const bugun = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());

  const yilIstekleri = new Map();
  let sonSecim = 0;
  const ilkYil = yil.options[yil.options.length - 1].value;
  const sonYil = yil.options[0].value;
  const ilkTarih = ilkYil + "-01-01";
  const sonTarih = sonYil + "-12-31";
  const [baslangicYili, baslangicAyi, baslangicGunu] = (bugun < ilkTarih ? ilkTarih : bugun > sonTarih ? sonTarih : bugun).split("-");

  function ikiHane(deger) {
    return String(deger).padStart(2, "0");
  }

  function gunleriYenile(seciliGun) {
    const sonGun = new Date(Date.UTC(Number(yil.value), Number(ay.value), 0)).getUTCDate();
    gun.replaceChildren(...Array.from({ length: sonGun }, (_, i) => {
      const deger = ikiHane(i + 1);
      return new Option(deger, deger);
    }));
    gun.value = ikiHane(Math.min(Number(seciliGun), sonGun));
  }

  function tarihYaz(bicim, gun) {
    return bicim.format(new Date(gun + "T00:00:00Z"));
  }

  function donemYaz(donem) {
    const baslangic = tarihYaz(kisaTarih, donem.gecerli_baslangic);
    const bitis = tarihYaz(kisaTarih, donem.gecerli_son);
    return baslangic + " – " + bitis;
  }

  function kaynakBaglantisi(kaynak, kisaAd) {
    const url = new URL(kaynak.url);
    if (url.protocol !== "https:") throw new Error("Geçersiz kaynak adresi");
    const baglanti = document.createElement("a");
    baglanti.href = url.href;
    baglanti.textContent = kisaAd;
    baglanti.setAttribute("aria-label", kisaAd + " - " + kaynak.kurum + " — " + kaynak.belge);
    baglanti.title = kaynak.belge;
    return baglanti;
  }

  function satir(baslik, deger) {
    const tr = document.createElement("tr");
    const th = document.createElement("th");
    th.scope = "row";
    th.textContent = baslik;
    const td = document.createElement("td");
    td.className = "mevzuat-sayi";
    td.textContent = deger;
    tr.append(th, td);
    return tr;
  }

  function kaynakliSatir(baslik, deger, donem, kurum) {
    const tr = satir(baslik, deger);
    const td = tr.insertCell();
    const aralik = document.createElement("span");
    aralik.className = "mevzuat-donem";
    aralik.textContent = donemYaz(donem);
    td.append(aralik, kaynakBaglantisi(donem.kaynak, kurum));
    return tr;
  }

  function tutarSatiri(baslik, tutar, donem, kurum) {
    return kaynakliSatir(baslik, para.format(Number(tutar)) + " TL", donem, kurum);
  }

  function goster(veri, tarih) {
    const yururlukte = donem => donem.gecerli_baslangic <= tarih && tarih <= donem.gecerli_son;
    const asgari = veri.asgari_ucret.find(yururlukte);
    const sgk = veri.sgk_prime_esas_kazanc.find(yururlukte);
    const kidem = veri.kidem_tazminati_tavani.find(yururlukte);
    const kisaVadeli = veri.kisa_vadeli_sigorta_primi?.find(yururlukte);
    const tarife = veri.ucret_gelir_vergisi;
    if (!asgari || !sgk || !kidem || !yururlukte(tarife)) {
      sonuc.hidden = true;
      durum.textContent = "Seçilen tarihin parametre kaydı eksik.";
      return;
    }

    const satirlar = [
      tutarSatiri("Brüt asgari ücret (aylık)", asgari.brut_aylik_tl, asgari, "ÇSGB"),
      tutarSatiri("Net asgari ücret (aylık)", asgari.net_aylik_tl, asgari, "ÇSGB"),
      tutarSatiri("Prime esas kazanç alt sınırı (aylık)", sgk.aylik_alt_sinir_tl, sgk, "SGK"),
      tutarSatiri("Prime esas kazanç üst sınırı (aylık)", sgk.aylik_ust_sinir_tl, sgk, "SGK"),
      tutarSatiri("Kıdem tazminatı tavanı (hizmet yılı başına)", kidem.yillik_tavan_tl, kidem, "ÇSGB")
    ];
    if (kisaVadeli) {
      satirlar.push(kaynakliSatir("Kısa vadeli sigorta kolları primi", "%" + oran.format(Number(kisaVadeli.oran_yuzde)), kisaVadeli, "Resmî Gazete"));
    }
    tutarlar.replaceChildren(...satirlar);
    dilimler.replaceChildren(...tarife.dilimler.map(dilim => satir(
      dilim.kumulatif_matrah_ust_tl === null ? "Üst sınır yok" : para.format(Number(dilim.kumulatif_matrah_ust_tl)) + " TL",
      "%" + oran.format(Number(dilim.oran_yuzde))
    )));
    vergiKaynagi.replaceChildren(donemYaz(tarife) + " · ", kaynakBaglantisi(tarife.kaynak, "GİB tarifesi"));
    sonuc.hidden = false;
    durum.textContent = tarihYaz(uzunTarih, tarih) + " için geçerli değerler";
  }

  async function yiliAl(yil) {
    // Tarayıcı yalnız kamuya açık yıllık veriyi ister. Seçilen gün cihazda kalır.
    const yanit = await fetch("/api/mevzuat/v1/parametreler/?yil=" + yil);
    if (!yanit.ok) throw new Error("Parametre verisi alınamadı");
    const kayit = await yanit.json();
    if (kayit.surum !== 1 || String(kayit.yil) !== yil) throw new Error("Beklenmeyen veri sürümü");
    return kayit;
  }

  async function secimiGoster() {
    const secimNo = ++sonSecim;
    tekrar.hidden = true;
    const seciliYil = yil.value;
    const tarih = [seciliYil, ay.value, gun.value].join("-");
    if (!yilIstekleri.has(seciliYil)) {
      yilIstekleri.set(seciliYil, yiliAl(seciliYil).catch(hata => {
        yilIstekleri.delete(seciliYil);
        throw hata;
      }));
    }
    sonuc.hidden = true;
    durum.textContent = "Parametreler yükleniyor…";

    try {
      const veri = await yilIstekleri.get(seciliYil);
      if (secimNo === sonSecim) goster(veri, tarih);
    } catch {
      if (secimNo !== sonSecim) return;
      durum.textContent = "Parametreler şu anda yüklenemedi. Yeniden deneyebilir veya yıllık tablolara bakabilirsiniz.";
      tekrar.hidden = false;
    }
  }

  ay.replaceChildren(...Array.from({ length: 12 }, (_, i) => {
    return new Option(ayAdi.format(new Date(Date.UTC(2000, i, 1))), ikiHane(i + 1));
  }));
  yil.value = baslangicYili;
  ay.value = baslangicAyi;
  gunleriYenile(baslangicGunu);

  secim.addEventListener("change", olay => {
    if (olay.target !== gun) gunleriYenile(gun.value);
    secimiGoster();
  });
  tekrar.addEventListener("click", secimiGoster);
  secim.hidden = false;
  secimiGoster();
})();
