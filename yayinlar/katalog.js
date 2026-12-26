"use strict";

// Tek dönemli kesit. Türkiye, topluluklar ve eksik gözlemler emsale girmez.
function hesapla({ seri, haric = "", toplamlar }) {
  const satirlar = seri.son.ulkeler.filter(x => !toplamlar.includes(x.kod));
  const tur = satirlar.find(x => x.kod === "TUR")?.deger;
  const emsal = satirlar.filter(x => x.kod !== "TUR");
  if (!Number.isFinite(tur) || satirlar.some(x => !Number.isFinite(x.deger)) ||
      new Set(satirlar.map(x => x.kod)).size !== satirlar.length ||
      (haric && !emsal.some(x => x.kod === haric))) throw Error("Geçersiz kesit");
  function ozet(disla) {
    const d = emsal.filter(x => x.kod !== disla).map(x => x.deger).sort((a,b) => a-b);
    const n = d.length;
    if (n < 2) throw Error("En az iki emsal gerekir");
    const medyan = (d[Math.floor((n-1)/2)] + d[Math.floor(n/2)]) / 2;
    const ortalama = d.reduce((s,x) => s+x,0) / n;
    return { n, medyan, ortalama, fark: tur-medyan };
  }
  return { tur, tum: ozet(""), secim: ozet(haric) };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = hesapla;
  if (require.main === module) {
    const veri = JSON.parse(require("node:fs").readFileSync(process.argv[2], "utf8"));
    const sonuc = hesapla(veri);
    require("node:assert/strict").deepEqual(sonuc, veri.sonuc);
    console.log(sonuc);
  }
} else {
  const bul = id => document.getElementById("vk-" + id);
  const filtre = bul("filtre");
  const ara = s => s.toLocaleLowerCase("tr").replaceAll("ı","i").normalize("NFD").replace(/\p{M}/gu,"");
  filtre.hidden = false;
  filtre.addEventListener("input", () => {
    const sorgu = ara(filtre.value).trim();
    let n = 0;
    for (const li of bul("liste").children) {
      li.hidden = !ara(li.textContent).includes(sorgu);
      if (!li.hidden) n++;
    }
    bul("adet").textContent = n ? n + " kayıt" : "Eşleşme yok. Filtreyi temizleyin.";
  });

  const ad = { TUR:"Türkiye", BRA:"Brezilya", MEX:"Meksika", ZAF:"Güney Afrika",
    POL:"Polonya", HUN:"Macaristan", IND:"Hindistan", IDN:"Endonezya",
    CHL:"Şili", COL:"Kolombiya", ROU:"Romanya" };
  const birim = {yuzde:"%", "yuzde-gsyh":"GSYH yüzdesi", "yuzde-puan":"yüzde puan",
    puan:"puan", yil:"yıl", ay:"ay", dogum:"doğum", endeks:"endeks"};
  const konu = {buyume:"Büyüme",enflasyon:"Enflasyon","dis-sektor":"Dış sektör",
    isgucu:"İşgücü","para-politikasi":"Para politikası",bankacilik:"Bankacılık",
    "dis-ticaret":"Dış ticaret",toplum:"Toplum","kamu-maliyesi":"Kamu maliyesi","doviz-rezerv":"Döviz ve rezerv"};
  const fmt = x => x.toLocaleString("tr-TR",{maximumFractionDigits:3});
  const kaynak = bul("kaynak"), gosterge = bul("seri"), haric = bul("haric");
  let dosya, paket;
  function ciz() {
    const seri = dosya.seriler.find(x => x.id === gosterge.value);
    const {son} = seri;
    paket = { yontem: 1, kaynak: dosya.kaynakUrl, kaynakSha256: dosya.sha256,
      toplamlar: dosya.kural.toplamlar, seri, haric: haric.value };
    const {tur,tum,secim} = paket.sonuc = hesapla(paket);
    const u = birim[seri.birim] || seri.birim;
    bul("bilgi").textContent = [son.donem + (son.tarihsel ? " (tarihsel)" : ""),u,
      seri.kaynak,seri.kaynakKod,seri.lisans].join(" · ");
    bul("api").href = new URL(seri.api,dosya.kaynakUrl).href;
    bul("baslik").textContent = seri.baslik;
    bul("sonuc").textContent = "Türkiye " + fmt(tur) + " · " + secim.n + " emsal · Medyandan fark " +
      fmt(secim.fark) + " " + (u === "%" || u === "GSYH yüzdesi" ? "yüzde puan" : u);
    for (const k of ["medyan","ortalama","fark"]) {
      const cells = bul(k).querySelectorAll("td");
      cells[0].textContent = fmt(tum[k]);
      cells[1].textContent = fmt(secim[k]);
    }
    bul("eksik").textContent = son.eksik.length ? "Verisi olmayanlar · " + son.eksik.map(x=>ad[x]||x).join(", ") : "";
    const rows = son.ulkeler.filter(x => !paket.toplamlar.includes(x.kod) && x.kod !== haric.value)
      .sort((a,b)=>b.deger-a.deger);
    const degerler = rows.map(x=>x.deger);
    const min = Math.min(0,...degerler), max = Math.max(0,...degerler);
    bul("grafik").replaceChildren(...rows.map(({kod,deger}) => {
      const row = document.createElement("li");
      const isim = document.createElement(kod === "TUR" ? "strong" : "span");
      isim.textContent = ad[kod] || kod;
      const svg = tag => document.createElementNS("http://www.w3.org/2000/svg",tag);
      const cizgi = svg("svg");
      cizgi.setAttribute("aria-hidden","true");
      cizgi.setAttribute("viewBox","0 0 100 10");
      cizgi.setAttribute("preserveAspectRatio","none");
      const rect = (x,w,h) => {
        const r = svg("rect");
        r.setAttribute("x",x);
        r.setAttribute("y",(10-h)/2);
        r.setAttribute("width",w);
        r.setAttribute("height",h);
        cizgi.append(r);
      };
      const olcek = 100/(max-min || 1);
      const sifir = -min*olcek;
      rect(sifir + Math.min(0,deger)*olcek,Math.abs(deger)*olcek,6);
      rect(Math.min(99.5,sifir),0.5,10);
      row.append(isim,cizgi,fmt(deger));
      return row;
    }));
    bul("alt").textContent = "Ölçek " + fmt(min) + " ile " + fmt(max) + " arasında. Çubuklar sıfırdan başlar.";
  }
  function sec() {
    const {son} = dosya.seriler.find(x=>x.id===gosterge.value);
    haric.replaceChildren(new Option("Tüm emsalleri kullan",""));
    const grup = son.ulkeler.filter(x=>x.kod!=="TUR" && !dosya.kural.toplamlar.includes(x.kod));
    if (grup.length>2) for (const {kod} of grup) haric.add(new Option(ad[kod]||kod,kod));
    haric.disabled = grup.length<=2;
    ciz();
  }
  function listele() {
    gosterge.replaceChildren();
    const gruplar = new Map();
    for (const s of dosya.seriler) {
      if (kaynak.value && kaynak.value!==s.kaynak) continue;
      if (!gruplar.has(s.tema)) {
        const g = document.createElement("optgroup");
        g.label = konu[s.tema] || s.tema;
        gruplar.set(s.tema,g);
        gosterge.append(g);
      }
      gruplar.get(s.tema).append(new Option(s.baslik,s.id));
    }
    sec();
  }
  kaynak.onchange = listele;
  gosterge.onchange = sec;
  haric.onchange = ciz;
  bul("indir").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(paket,null,2)],{type:"application/json"}));
    a.download = paket.seri.id+"-"+paket.seri.son.donem+"-"+(paket.haric||"tum")+".json";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  const ac = bul("ac");
  ac.hidden = false;
  ac.onclick = () => {
    ac.disabled = true;
    ac.textContent = "Göstergeler yükleniyor…";
    const script = document.createElement("script");
    script.src = "../grafikler/emsal-verisi.js";
    script.onerror = () => {
      ac.disabled = false;
      ac.textContent = "Veri yüklenemedi, yeniden dene";
      script.remove();
    };
    script.onload = () => {
      dosya = window.EmsalVerisi;
      kaynak.replaceChildren(new Option("Tüm kurumlar (" + dosya.seriler.length + " gösterge)",""));
      for (const k of new Set(dosya.seriler.map(x=>x.kaynak))) kaynak.add(new Option(k,k));
      listele();
      ac.hidden = true;
      bul("panel").hidden = false;
      kaynak.focus();
    };
    document.head.append(script);
  };
}
