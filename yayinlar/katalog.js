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

function sira(d) {
  const [y,ek] = d.split("-");
  if (!ek) return +y;
  const n = ek[0] === "Q" ? 4 : ek[0] === "S" ? 2 : 12;
  return +y*n + Number(ek.replace(/^[QS]/,""));
}

// Uç dönemlerin ortak grubunu koru. Ara dönemde eksik ülkeyi sıfır sayma.
function karsilastir({kodlar, satirlar, haric}) {
  const bas = satirlar[0], son = satirlar.at(-1);
  if (satirlar.length < 2 || satirlar.some((r,i) => i && sira(r[0])<=sira(satirlar[i-1][0]))) {
    throw Error("Dönem sırası geçersiz");
  }
  const ortak = kodlar.filter((k,i) => k !== haric &&
    Number.isFinite(bas[i+2]) && Number.isFinite(son[i+2]));
  if (ortak.length < 2) return null;
  const dizi = satirlar.map(r => {
    const ulkeler = ortak.map(kod => ({kod,deger:r[2+kodlar.indexOf(kod)]}));
    if (ulkeler.some(x=>!Number.isFinite(x.deger))) return [r[0],r[1],null,null,null];
    ulkeler.push({kod:"TUR",deger:r[1]});
    const {tum} = hesapla({seri:{son:{ulkeler}},toplamlar:[]});
    return [r[0],r[1],tum.medyan,tum.ortalama,tum.fark];
  });
  const degisim = dizi.at(-1).slice(1).map((v,i)=>v-dizi[0][i+1]);
  return {ortak,dizi,degisim};
}

// Eşleştirilmiş uç dönemler, eşit ülke ağırlıkları. Doğrusal çeyrekler (tip 7).
function dagilim({kodlar, satirlar}, ortak) {
  const degisim = i => satirlar.at(-1)[i] - satirlar[0][i];
  const ulkeler = ortak.map(kod => ({kod, delta:degisim(kodlar.indexOf(kod)+2)}))
    .sort((a,b)=>a.delta-b.delta);
  const kesim = p => {
    const x = (ulkeler.length-1)*p, i = Math.floor(x);
    return ulkeler[i].delta + (x-i)*(ulkeler[Math.ceil(x)].delta-ulkeler[i].delta);
  };
  const alt = kesim(.25), medyan = kesim(.5), ust = kesim(.75);
  ulkeler.push({kod:"TUR", delta:degisim(1)});
  return {alt, medyan, ust, ulkeler:ulkeler.sort((a,b)=>b.delta-a.delta)};
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = hesapla;
  hesapla.karsilastir = karsilastir;
  hesapla.dagilim = dagilim;
  if (require.main === module) {
    const veri = JSON.parse(require("node:fs").readFileSync(process.argv[2], "utf8"));
    const sonuc = hesapla(veri);
    require("node:assert/strict").deepEqual(sonuc, veri.sonuc);
    if (veri.tarihce) {
      require("node:assert/strict").equal(veri.haric,veri.tarihce.haric);
      const k = karsilastir(veri.tarihce);
      require("node:assert/strict").deepEqual(k, veri.karsilastirma);
      if (veri.yontem === 3) {
        const d = dagilim(veri.tarihce,k.ortak);
        require("node:assert/strict").deepEqual(d,veri.dagilim);
        console.log(d);
      }
      console.log(k.degisim);
    }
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
  const ilk = bul("ilk"), bitis = bul("bitis"), imlec = bul("imlec");
  const grafik = bul("seyir"), tarih = bul("tarih");
  let arsiv, istek, nokta;
  function dagilimGoster() {
    const {alt,medyan,ust,ulkeler} = paket.dagilim;
    const {satirlar} = paket.tarihce;
    const u = paket.seri.birim;
    const etiket = ["yuzde","yuzde-gsyh"].includes(u) ? "yüzde puan" : birim[u]||u;
    const goreli = bul("referans").value === "medyan";
    const merkez = goreli ? medyan : 0;
    const tur = ulkeler.find(x=>x.kod==="TUR").delta;
    const sinir = Math.max(...ulkeler.map(x=>Math.abs(x.delta-merkez))) || 1;
    const imzali = x => (x>0 ? "+" : "") + fmt(x);
    bul("ozet").textContent = "Türkiye " + imzali(tur) + " · Emsal medyanı " + imzali(medyan) +
      " · Ortadaki %50 " + fmt(alt) + " ile " + fmt(ust) + " arasında (" + etiket + ").";
    bul("olcu").textContent = goreli ? "Medyandan fark" : "Değişim";
    bul("donemler").textContent = satirlar[0][0]+" – "+satirlar.at(-1)[0]+" · "+etiket;
    bul("cubuklar").replaceChildren(...ulkeler.map(({kod,delta})=>{
      const tr = document.createElement("tr"), th = document.createElement("th");
      th.scope = "row";
      const isim = document.createElement(kod==="TUR" ? "strong" : "span");
      isim.textContent = ad[kod] || kod;
      th.append(isim);
      tr.append(th);
      const v = delta-merkez, bitis = 50+48*v/sinir;
      const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
      svg.setAttribute("width","100%");
      svg.setAttribute("height","16");
      svg.setAttribute("aria-hidden","true");
      const dikdortgen = (x,y,w,h,renk)=>{
        const r = document.createElementNS(svg.namespaceURI,"rect");
        for (const [k,val] of Object.entries({x:x+"%",y,width:w+"%",height:h,fill:renk})) r.setAttribute(k,val);
        svg.append(r);
      };
      dikdortgen(Math.min(50,bitis),4,Math.abs(bitis-50),8,kod==="TUR"?"var(--dv-1)":"var(--text-muted)");
      dikdortgen(49.5,0,1,16,"currentColor");
      tr.insertCell().append(svg);
      tr.insertCell().textContent = imzali(v);
      return tr;
    }));
  }
  bul("referans").onchange = dagilimGoster;
  function tarihGoster() {
    paket.yontem = 1;
    delete paket.tarihce;
    delete paket.karsilastirma;
    delete paket.dagilim;
    bul("donem-sonuc").hidden = true;
    bul("uyari").textContent = "";
    if (!arsiv || !tarih.open) return;
    const i = +ilk.value, j = +bitis.value;
    for (const o of ilk.options) o.disabled = +o.value >= j;
    for (const o of bitis.options) o.disabled = +o.value <= i;
    const veri = {kodlar:arsiv.kodlar, satirlar:arsiv.satirlar.slice(i,j+1),
      sha256:arsiv.sha256, haric:haric.value};
    const sonuc = karsilastir(veri);
    if (!sonuc) {
      bul("uyari").textContent = "İki ortak emsal kalmadı. Dönemi veya ülke seçimini değiştirin. İndirme yalnızca son kesiti içerir.";
      return;
    }
    paket.yontem = 3;
    paket.tarihce = veri;
    paket.karsilastirma = sonuc;
    const {ortak,dizi,degisim} = sonuc;
    const a = dizi[0], b = dizi.at(-1);
    const eksik = sira(b[0])-sira(a[0])+1-dizi.filter(r=>r[2]!==null).length;
    bul("grup").textContent = ortak.length + " ortak emsal · " + ortak.map(k=>ad[k]||k).join(", ") +
      (eksik ? ". Tam karşılaştırma yapılamayan dönem sayısı " + eksik + "." : "");
    const satir = (isim, ...deger) => {
      const tr = document.createElement("tr");
      const th = document.createElement("th");
      th.scope = "row";
      th.textContent = isim;
      tr.append(th);
      for (const v of deger) tr.insertCell().textContent = fmt(v);
      return tr;
    };
    bul("farklar").replaceChildren(satir(a[0],...a.slice(1,3)),satir(b[0],...b.slice(1,3)),
      satir("Değişim",...degisim.slice(0,2)));
    const u = paket.seri.birim;
    bul("yorum").textContent = "Türkiye ile medyan arasındaki farkın değişimi " +
      (degisim[3]>0?"+":"") + fmt(degisim[3]) + " " +
      (["yuzde","yuzde-gsyh"].includes(u) ? "yüzde puan" : birim[u]||u) + ".";
    paket.dagilim = dagilim(veri,ortak);
    dagilimGoster();
    bul("donem-sonuc").hidden = false;
    const vals = dizi.flatMap(r=>r.slice(1,3)).filter(Number.isFinite);
    const min = Math.min(...vals), max = Math.max(...vals);
    const x = r => 6+588*(sira(r[0])-sira(a[0]))/(sira(b[0])-sira(a[0]));
    const y = v => max===min ? 90 : 170-160*(v-min)/(max-min);
    const ekle = (tip,attr) => {
      const el = document.createElementNS("http://www.w3.org/2000/svg",tip);
      for (const [k,v] of Object.entries(attr)) el.setAttribute(k,v);
      grafik.append(el);
      return el;
    };
    grafik.replaceChildren();
    for (const h of [10,90,170]) ekle("line",{x1:6,x2:594,y1:h,y2:h});
    for (const c of [1,2]) {
      let yol = "";
      dizi.forEach((r,k) => {
        if (r[c]===null) return;
        const bagla = k && dizi[k-1][c]!==null && sira(r[0])-sira(dizi[k-1][0])===1;
        yol += (bagla?"L":"M")+x(r).toFixed(2)+" "+y(r[c]).toFixed(2);
        if (!bagla || k===dizi.length-1) ekle("circle",{cx:x(r),cy:y(r[c]),r:3,class:"vk-c"+c});
      });
      ekle("path",{d:yol,class:"vk-c"+c});
    }
    const cubuk = ekle("line",{y1:1,y2:179,class:"vk-isaret"});
    bul("olcek").textContent = a[0]+" – "+b[0]+" · Dikey eksen "+fmt(min)+" – "+fmt(max)+" "+(birim[u]||u);
    imlec.max = dizi.length-1;
    nokta = k => {
      const r = dizi[k];
      imlec.value = k;
      cubuk.setAttribute("x1",x(r));
      cubuk.setAttribute("x2",x(r));
      const metin = r[0]+" · Türkiye "+fmt(r[1])+" · Medyan "+(r[2]===null?"eksik":fmt(r[2]))+
        (r[2]===null?"":" · Fark "+fmt(r[4]));
      bul("okuma").textContent = metin;
      imlec.setAttribute("aria-valuetext",metin);
    };
    imlec.oninput = () => nokta(+imlec.value);
    grafik.onpointerdown = grafik.onpointermove = e => {
      if (e.type==="pointermove" && e.pointerType!=="mouse") return;
      const rect = grafik.getBoundingClientRect();
      const px = 600*(e.clientX-rect.left)/rect.width;
      nokta(dizi.reduce((best,r,k)=>Math.abs(x(r)-px)<Math.abs(x(dizi[best])-px)?k:best,0));
    };
    nokta(dizi.length-1);
  }
  async function yukle() {
    istek?.abort();
    istek = null;
    arsiv = null;
    bul("aralik").hidden = bul("tekrar").hidden = true;
    tarihGoster();
    if (!tarih.open) return;
    const id = gosterge.value;
    const denetim = istek = new AbortController();
    const sure = setTimeout(()=>denetim.abort(),15000);
    bul("uyari").textContent = "Dönemler yükleniyor…";
    try {
      const yanit = await fetch("donem/"+id+".json?v="+dosya.sha256.slice(0,12),{signal:denetim.signal});
      if (!yanit.ok) throw Error();
      const veri = await yanit.json();
      if (istek!==denetim) return;
      if (veri.surum!==dosya.sha256 || veri.id!==id) throw Error();
      if (veri.satirlar.length<2) {
        bul("uyari").textContent = "Bu göstergede ikinci dönem yok.";
        return;
      }
      arsiv = veri;
      const n = veri.satirlar.length;
      for (const menu of [ilk,bitis]) menu.replaceChildren(...veri.satirlar.map((r,k)=>new Option(r[0],k)));
      ilk.value = Math.max(0,n-1-({aylik:12,ceyreklik:4,yariyillik:2}[paket.seri.siklik]||5));
      bitis.value = n-1;
      bul("aralik").hidden = false;
      tarihGoster();
    } catch {
      if (istek===denetim) {
        bul("uyari").textContent = "Dönemler doğrulanamadı. Son kesit kullanılabilir.";
        bul("tekrar").hidden = false;
      }
    } finally { clearTimeout(sure); }
  }
  tarih.ontoggle = yukle;
  bul("tekrar").onclick = yukle;
  ilk.onchange = bitis.onchange = tarihGoster;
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
    yukle();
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
  haric.onchange = () => { ciz(); if (arsiv) tarihGoster(); };
  bul("indir").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(paket,null,2)],{type:"application/json"}));
    const aralik = paket.tarihce?.satirlar;
    a.download = paket.seri.id+"-"+(aralik ? aralik[0][0]+"_"+aralik.at(-1)[0] : paket.seri.son.donem)+"-"+(paket.haric||"tum")+".json";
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
