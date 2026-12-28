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

// Aynı sıklıktaki Türkiye serilerinde tam eşleşme. Eksik dönemlerin üzerinden fark alınmaz.
function eslestir(x,y,gecikme=0) {
  if (!Number.isInteger(gecikme) || gecikme<0 || gecikme>12) throw Error("Geçersiz gecikme");
  const sirali = d => d.every(([t],i)=>Number.isFinite(sira(t)) && (!i || sira(t)>sira(d[i-1][0])));
  if (!sirali(x) || !sirali(y)) throw Error("Tekrarlı veya sırasız dönem");
  const onceki=new Map(x.map(([t,v])=>[sira(t)+gecikme,v]));
  return y.filter(([t,v])=>Number.isFinite(v) && Number.isFinite(onceki.get(sira(t))))
    .map(([t,v])=>[t,onceki.get(sira(t)),v]);
}

function regresyon(ortak,fark) {
  const dizi = fark ? ortak.slice(1).flatMap(([t,x,y],i)=>{
    const [once,a,b] = ortak[i];
    return sira(t)===sira(once)+1 ? [[t,x-a,y-b]] : [];
  }) : ortak;
  const n = dizi.length;
  if (n<3) return {n,hata:"En az üç eşleşmiş gözlem gerekir. Aralığı genişletin veya başka bir gösterge seçin."};
  const ort = i => dizi.reduce((s,r)=>s+r[i],0)/n;
  const mx = ort(1), my = ort(2);
  let xx=0, yy=0, xy=0;
  for (const [,x,y] of dizi) {
    xx += (x-mx)**2;
    yy += (y-my)**2;
    xy += (x-mx)*(y-my);
  }
  if ([1,2].some(i=>dizi.every(r=>r[i]===dizi[0][i]))) {
    return {n,hata:"Sabit seride korelasyon tanımsızdır. Başka bir aralık seçin."};
  }
  const r = Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy)));
  const egim = xy/xx, sabit = my-egim*mx;
  return {n,r,r2:r*r,egim,sabit,dizi};
}

// Student t için iki taraflı %95 kritik değer. t = √ν tan(θ) dönüşümü
// yoğunluğu cos(θ)^(ν−1) ile orantılı yapar. İntegrali yinelemeyle hesapla.
function kritik(df) {
  let alt=0, ust=Math.PI/2;
  for (let i=0;i<48;i++) {
    const aci=(alt+ust)/2, s=Math.sin(aci), c=Math.cos(aci);
    const tek=df%2===1;
    let alan=tek?aci:s, toplam=tek?Math.PI/2:1, terim=tek?s*c:s*c*c;
    for (let m=tek?2:3;m<df;m+=2) {
      alan=(terim+(m-1)*alan)/m;
      toplam*=(m-1)/m;
      terim*=c*c;
    }
    if (alan/toplam<0.95) alt=aci;
    else ust=aci;
  }
  return Math.sqrt(df)*Math.tan((alt+ust)/2);
}

// Tarayıcı ile Node'un aşkın fonksiyonlarında son basamaklar değişebilir.
function sinirlar(a,b) {
  return [a,b].map(v=>Number(v.toPrecision(12)));
}

function fisher(r,n) {
  if (n<4 || Math.abs(r)>=1-Number.EPSILON) return null;
  const z=Math.atanh(r), pay=1.95996398454/Math.sqrt(n-3);
  return sinirlar(Math.tanh(z-pay),Math.tanh(z+pay));
}

function zamanModeli(satirlar,fark,pencere) {
  if (!Number.isInteger(pencere) || pencere<4 || pencere>120) throw Error("Geçersiz pencere");
  const d=regresyon(satirlar,fark);
  if (d.hata) return d;
  const {n,r,dizi,egim,sabit}=d;
  const mx=dizi.reduce((s,v)=>s+v[1],0)/n;
  const xx=dizi.reduce((s,v)=>s+(v[1]-mx)**2,0);
  const hata=dizi.reduce((s,[,x,y])=>s+(y-sabit-egim*x)**2,0);
  const pay=kritik(n-2)*Math.sqrt(hata/((n-2)*xx));
  const hareket=[];
  for (let j=pencere;j<=n;j++) {
    const blok=dizi.slice(j-pencere,j);
    const ilk=blok[0][0], son=blok.at(-1)[0];
    if (sira(son)-sira(ilk)!==pencere-1) continue;
    const yerel=regresyon(blok,false);
    if (!yerel.hata) hareket.push({ilk,son,r:yerel.r,aralik:fisher(yerel.r,pencere)});
  }
  return {...d,r95:fisher(r,n),egim95:Math.abs(r)>=1-Number.EPSILON || !pay ? null : sinirlar(egim-pay,egim+pay),hareket};
}

// Eşit değerler, kapladıkları sıra numaralarının ortalamasını alır.
function siralar(dizi,alan) {
  const s=dizi.map((r,i)=>[r[alan],i]).sort((a,b)=>a[0]-b[0]);
  const sonuc=[];
  for (let i=0,j;i<s.length;i=j) {
    j=i+1;
    while (j<s.length && s[i][0]===s[j][0]) j++;
    for (let k=i;k<j;k++) sonuc[s[k][1]]=(i+1+j)/2;
  }
  return sonuc;
}

// Yalnızca değişken X ve Y içeren, eşleştirilmiş model gözlemleri.
function saglam(dizi,esik) {
  if (![1.5,3].includes(esik)) throw Error("Geçersiz aykırılık eşiği");
  const sx=siralar(dizi,1), sy=siralar(dizi,2);
  const spearman=regresyon(dizi.map(([t],i)=>[t,sx[i],sy[i]]),false).r;
  const egimler=[];
  let uyum=0, farkliY=0;
  for (let i=0;i<dizi.length;i++) {
    const [,x,y]=dizi[i];
    for (let j=0;j<i;j++) {
      const dx=x-dizi[j][1], dy=y-dizi[j][2];
      if (dy!==0) farkliY++;
      if (dx===0) continue;
      egimler.push(dy/dx);
      uyum+=Math.sign(dx)*Math.sign(dy);
    }
  }
  if (!egimler.length || !farkliY) throw Error("Sabit seri");
  const kendall=uyum/Math.sqrt(egimler.length*farkliY);
  function kesim(s,p) {
    const x=(s.length-1)*p, i=Math.floor(x);
    return s[i]+(x-i)*(s[Math.ceil(x)]-s[i]);
  }
  const sirala=d=>d.sort((a,b)=>a-b);
  const egim=kesim(sirala(egimler),.5);
  const ham=dizi.map(([,x,y])=>y-egim*x);
  const s=sirala([...ham]), sabit=kesim(s,.5);
  const q1=kesim(s,.25)-sabit, q3=kesim(s,.75)-sabit;
  const alt=q1-esik*(q3-q1), ust=q3+esik*(q3-q1);
  const aykiri=[];
  // Tam doğrusal verilerde yuvarlama artıklarını işaretleme.
  const tolerans=32*Number.EPSILON*Math.max(...dizi.map(([,x,y])=>Math.max(Math.abs(y),Math.abs(x*egim))));
  const kalan=dizi.filter(([t],i)=>{
    const artik=ham[i]-sabit;
    if (artik>=alt-tolerans && artik<=ust+tolerans) return true;
    aykiri.push({donem:t,artik});
    return false;
  });
  const tekrar=aykiri.length && regresyon(kalan,false);
  const duyarlilik=tekrar && !tekrar.hata ? {n:tekrar.n,r:tekrar.r,egim:tekrar.egim} : null;
  return {spearman,kendall,egim,sabit,alt,ust,aykiri,duyarlilik};
}

// Üst kuyruk: modelde 2–4 açıklayıcı var. Tek derecede düzenlenmiş
// üst eksik gamma için küçük x'te seri, büyük x'te sürekli kesir.
function kiKare(lm,df) {
  const x=lm/2;
  if (df===2) return Math.exp(-x);
  if (df===4) return (1+x)*Math.exp(-x);
  if (df>4 && df%2===0) {
    let t=1, s=1;
    for(let i=1;i<df/2;i++) {t*=x/i;s+=t;}
    return s*Math.exp(-x);
  }
  if (df!==3) throw Error("Beklenmeyen serbestlik derecesi");
  const carpan=2*x*Math.sqrt(x/Math.PI)*Math.exp(-x);
  if (x<2.5) {
    let terim=2/3, toplam=terim;
    for (let k=1;k<=32;k++) {
      terim*=x/(1.5+k);
      toplam+=terim;
    }
    return 1-carpan*toplam;
  }
  let payda=0;
  for (let k=64;k>=1;k--) payda=k*(1.5-k)/(x-.5+2*k+payda);
  return carpan/(x-.5+payda);
}

function dwDegeri(e) {
  let pay=0, payda=0;
  for (let i=0;i<e.length;i++) {
    payda+=e[i]**2;
    if (i) pay+=(e[i]-e[i-1])**2;
  }
  return pay/payda;
}

// Sabit tasarım altında normal hata benzetimi. Her örnekten sabit terim
// ve açıklayıcı uzayı çıkarılır. Sabit tohum çevrimdışı tekrarı sağlar.
function dwOlasilik(dw,n,baz) {
  let tohum=73939133;
  function rastgele() {
    tohum^=tohum<<13;
    tohum^=tohum>>>17;
    tohum^=tohum<<5;
    return ((tohum>>>0)+.5)/4294967296;
  }
  let sol=0, sag=0;
  const e=new Float64Array(n);
  for (let tur=0;tur<1999;tur++) {
    let toplam=0;
    for (let i=0;i<n;i+=2) {
      const boy=Math.sqrt(-2*Math.log(rastgele())), aci=2*Math.PI*rastgele();
      toplam+=(e[i]=boy*Math.cos(aci));
      if (i+1<n) toplam+=(e[i+1]=boy*Math.sin(aci));
    }
    for (let i=0;i<n;i++) e[i]-=toplam/n;
    for (const q of baz) {
      let b=0;
      for (let i=0;i<n;i++) b+=q[i]*e[i];
      for (let i=0;i<n;i++) e[i]-=q[i]*b;
    }
    const v=dwDegeri(e);
    if (v<=dw) sol++;
    if (v>=dw) sag++;
  }
  return Math.min(1,(1+Math.min(sol,sag))/1000);
}

// w, (X'X)⁻¹X' matrisinin bir satırı. Bartlett ağırlıklarıyla
// her bant için köşegen varyansı aynı gecikmeli çarpımlardan üret.
function neweyWest(e,agirlik,df) {
  const n=e.length, ust=Math.min(n-1,24);
  const bantlar=Array.from({length:ust+1},()=>[]);
  for (const w of agirlik) {
    const z=w.map((v,i)=>v*e[i]);
    const sifir=z.reduce((s,v)=>s+v*v,0);
    let toplam=0, agirlikli=0;
    for (let l=0;l<=ust;l++) {
      if (l>0) {
        let c=0;
        for (let i=l;i<n;i++) c+=z[i]*z[i-l];
        toplam+=c;
        agirlikli+=l*c;
      }
      const varyans=sifir+2*(toplam-agirlikli/(l+1));
      bantlar[l].push(Math.sqrt(Math.max(0,varyans)*n/df));
    }
  }
  return {otomatik:Math.min(ust,Math.floor(4*(n/100)**(2/9))),bantlar};
}

function etkiler(e,h,agirlik,mse) {
  const k=agirlik.length;
  return e.map((v,i)=>{
    const kalan=1-h[i];
    if (kalan<=1e-10 || !mse) return null;
    const silme=v/kalan;
    return {
      cook:silme**2*h[i]/(k*mse),
      standart:v/Math.sqrt(mse*kalan),
      degisim:agirlik.map(w=>-w[i]*silme)
    };
  });
}

function tanilar(ortak,hata,olcek,baz,agirlik) {
  const n=hata.length, p=baz.length, df=n-p-1;
  const kareler=v=>v.reduce((s,x)=>s+x*x,0);
  const tam=kareler(hata)<1e-24;
  const e=hata.map(x=>tam?0:x*olcek), sse=kareler(e);
  const h=e.map((_,i)=>baz.reduce((s,q)=>s+q[i]**2,1/n));
  const gozlemler=ortak.map(([t,,y],i)=>[t,y-e[i],e[i],h[i]]);
  const kesinti=ortak.some(([t],i)=>i && sira(t)!==sira(ortak[i-1][0])+1);
  const dw=tam || kesinti ? null : dwDegeri(e);
  const dwP=dw===null || df<2 ? null : dwOlasilik(dw,n,baz);
  const hc3=!tam && h.every(v=>1-v>1e-10);
  const hatalar=agirlik.map(w=>({
    klasik:tam?null:Math.sqrt(sse/df*kareler(w)),
    hc3:hc3?Math.sqrt(kareler(w.map((v,i)=>v*e[i]/(1-h[i])))):null
  }));
  // Sabit terimli yardımcı regresyon: merkezlenmiş artık karelerini
  // aynı ortonormal baz üzerine izdüşür, açıklanan kareler toplamını bul.
  const z=e.map(v=>v*v-sse/n), toplam=kareler(z);
  let bp=null;
  if (!tam && toplam>1e-24*sse*sse/n) {
    const ess=Math.min(toplam,kareler(baz.map(q=>q.reduce((s,v,i)=>s+v*z[i],0))));
    const lm=ess/(2*(sse/n)**2), koenker=n*ess/toplam;
    const olasilik=x=>Number(kiKare(x,p).toPrecision(12));
    bp={lm,p:olasilik(lm),koenker,koenkerP:olasilik(koenker),df:p};
  }
  const hac=tam || kesinti ? null : neweyWest(e,agirlik,df);
  const etki=etkiler(e,h,agirlik,sse/df);
  return {df,tam,kesinti,gozlemler,hatalar,dw,dwP,bp,hac,etki};
}

// Frisch–Waugh–Lovell: her açıklayıcıyı ve Y'yi diğer sütunlardan arındır.
// Merkezlenmiş birim vektörler ve iki geçişli Gram–Schmidt kullanılır.
// Sabit terimli ADF(1) ve düzey durağanlığı için KPSS.
function duraganlik(dizi) {
  const n=dizi.length;
  if(dizi.some(([t],i)=>i && sira(t)-sira(dizi[i-1][0])!==1)) return {n,hata:"Dönemler kesintili. Boşluk içermeyen bir aralık seçin."};
  if(n<10) return {n,hata:"En az 10 ortak dönem gerekli. Aralığı genişletin."};
  const m=n-2, kritik=-2.86154-2.8903/m-4.234/m**2-40.040/m**3;
  const bant=Math.floor(4*(n/100)**(2/9));
  const carp=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0);
  function merkez(x) {
    const ort=x.reduce((s,v)=>s+v,0)/x.length;
    return x.map(v=>v-ort);
  }
  function test(_,j) {
    const v=dizi.map(r=>r[j+1]-dizi[0][j+1]);
    const boy=Math.max(...v.map(Math.abs));
    if(!boy) return {adf:null,kpss:null,durum:"Tanımsız"};
    const e=merkez(v.map(x=>x/boy));
    let uzun=carp(e,e), birikim=0, toplam=0;
    for(const x of e) {
      birikim+=x;
      toplam+=birikim**2;
    }
    for(let l=1;l<=bant;l++) uzun+=2*(1-l/(bant+1))*carp(e.slice(l),e);
    const kpss=uzun>0?toplam/(n*uzun):null;
    // Gecikmeli farkı hem düzeyden hem bağımlı değişkenden ayır.
    const d=e.slice(1).map((x,i)=>x-e[i]);
    const z=merkez(d.slice(0,-1)), zz=carp(z,z);
    let adf=null;
    if(zz>1e-22) {
      const ayir=a=>{
        const b=carp(a,z)/zz;
        return a.map((x,i)=>x-b*z[i]);
      };
      const x=ayir(merkez(e.slice(1,-1))), y=ayir(merkez(d.slice(1)));
      const xx=carp(x,x);
      if(xx>1e-22) {
        const b=carp(x,y)/xx, u=y.map((a,i)=>a-b*x[i]), ss=carp(u,u);
        if(ss>1e-22) adf=b*Math.sqrt(xx*(m-3)/ss);
      }
    }
    const durum=adf===null || kpss===null?"Tanımsız":
      adf<kritik && kpss<=.463?"Durağanlık destekleniyor":
      adf>=kritik && kpss>.463?"Durağanlık aleyhine":
      adf<kritik?"Çelişkili":"Belirsiz";
    return {adf,kpss,durum};
  }
  const seriler=dizi[0].slice(1).map(test);
  const risk=s=>s.durum==="Durağanlık aleyhine";
  return {n,kritik,bant,seriler,risk:risk(seriler[1]) && seriler.some((s,i)=>i!==1 && risk(s))};
}

// İki aşamada da sütunları diğer açıklayıcılara dikleştir.
function kisaModel(y,xs,agirlik) {
  const carp=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const norm=a=>Math.sqrt(carp(a,a));
  const boy=xs.map(norm);
  if(boy.some(v=>!v)) return null;
  const x=xs.map((a,j)=>a.map(v=>v/boy[j]));
  function ayir(v,baz) {
    const u=v.slice();
    for(let tur=0;tur<2;tur++) for(const q of baz) {
      const b=carp(u,q);
      for(let i=0;i<u.length;i++) u[i]-=b*q[i];
    }
    return u;
  }
  const beta=[], olcek=[];
  for(let j=0;j<x.length;j++) {
    const baz=[];
    for(let k=0;k<x.length;k++) if(k!==j) {
      const u=ayir(x[k],baz), a=norm(u);
      if(a<1e-9) return null;
      baz.push(u.map(v=>v/a));
    }
    const u=ayir(x[j],baz), a=norm(u);
    if(a<1e-9) return null;
    beta.push(carp(u,y)/(a*a*boy[j]));
    olcek.push(1/(a*boy[j]));
    if(agirlik) agirlik.push(u.map(v=>v/(a*a*boy[j])));
  }
  const e=y.map((v,i)=>beta.reduce((s,b,j)=>s-b*xs[j][i],v));
  const sigma=norm(e)/Math.sqrt(y.length-xs.length);
  if(sigma<=1e-12*norm(y)) return null;
  return {beta,sh:olcek.map(v=>v*sigma)};
}

// Aynı dönemlerde puanla, her modeli kullanabildiği tüm dönemlerde tahmin et.
function gecikmeliEcm(dy,xs,temel) {
  const m=dy.length, ust=Math.min(4,Math.floor((m-xs.length)/3)), n=m-ust;
  const modeller=[];
  for(let p=0;p<=ust;p++) {
    const sutun=xs.slice();
    for(let j=1;j<=p;j++) sutun.push(Array(j).fill(0).concat(dy.slice(0,-j)));
    const uyum=k=>kisaModel(dy.slice(k),sutun.map(v=>v.slice(k)));
    const ortak=uyum(ust), model=p?uyum(p):temel;
    if(!ortak || !model) continue;
    let rss=0;
    for(let i=ust;i<m;i++) rss+=ortak.beta.reduce((s,b,j)=>s-b*sutun[j][i],dy[i])**2;
    if(!(rss>0)) continue;
    const k=sutun.length, hata=n*Math.log(rss/n);
    // Başlangıç sapması 100, geçmiş değişimler sıfır. Aynı X yolu ve sabit birbirini götürür.
    const yol=[100], degisim=[];
    for(let i=0;i<12;i++) {
      let v=model.beta[1]*yol[i];
      for(let j=1;j<=Math.min(i,p);j++) v+=model.beta[xs.length+j-1]*degisim[i-j];
      degisim.push(v);
      yol.push(yol[i]+v);
    }
    if(yol.every(Number.isFinite)) modeller.push({p,aic:hata+2*k,bic:hata+k*Math.log(n),...model,yol});
  }
  if(!modeller.length) return null;
  const enAz=alan=>modeller.reduce((a,b)=>b[alan]<a[alan]?b:a).p;
  return {n,modeller,aic:enAz("aic"),bic:enAz("bic")};
}

// F sağ kuyruğu I_x(sd/2, p/2). Tam ve yarım tamsayılar için beta yinelemesi.
function fKuyruk(f,p,sd) {
  const x=sd/(sd+p*f), y=p*f/(sd+p*f);
  if(f===0) return 1;
  let a=sd%2?.5:1, b=p%2?.5:1;
  let beta=a===1?1/b:b===1?1/a:Math.PI;
  let oran=b===1?x**a:a===1?1-Math.sqrt(y):2*Math.asin(Math.sqrt(x))/Math.PI;
  for(;a<sd/2;a++) {
    oran-=x**a*y**b/(a*beta);
    beta*=a/(a+b);
  }
  for(;b<p/2;b++) {
    oran+=x**a*y**b/(b*beta);
    beta*=b/(a+b);
  }
  // Küçük kuyruklarda çıkarma kaybını pozitif seri ile önle.
  if(oran<.001 && x<1) {
    let t=1, s=1;
    for(let j=1;j<=5000;j++) {
      t*=x*(a+b+j-1)/(a+j);
      s+=t;
      if(t<1e-15*s) break;
    }
    oran=x**a*y**b*s/(a*beta);
  }
  return +Math.max(0,Math.min(1,oran)).toPrecision(10);
}

// det(I − A₁z − … − Aₚzᵖ) için Schur kararlılık sınaması.
function varKararli(B,p,tekKok=false) {
  let d=Array(2*p+1).fill(0);
  d[0]=1;
  for(let i=1;i<=p;i++) {
    d[i]-=B[0][2*i-1]+B[1][2*i];
    for(let j=1;j<=p;j++) d[i+j]+=B[0][2*i-1]*B[1][2*j]-B[0][2*i]*B[1][2*j-1];
  }
  if(tekKok) {
    // Derece bir VECM'de bilinen (1−z) çarpanını çıkar.
    d.pop();
    for(let i=1;i<d.length;i++) d[i]+=d[i-1];
  }
  while(d.length>1) {
    const r=d.at(-1)/d[0];
    if(!(Math.abs(r)<1-1e-9)) return false;
    d=d.slice(0,-1).map((v,i)=>(v-r*d[d.length-1-i])/d[0]);
  }
  return true;
}

// Aynı örneklemde sistem bilgi ölçütleri. Seçilen VAR tüm kullanılabilir satırlarda yeniden kurulur.
function varKov(d,p,ilk,B,agirlik) {
  const n=d.n-ilk, xs=[Array(n).fill(1)];
  for(let l=1;l<=p;l++) for(const j of [1,2])
    xs.push(d.dizi.slice(ilk-l,d.n-l).map(r=>r[j]));
  const e=[];
  for(let j=0;j<2;j++) {
    const y=d.dizi.slice(ilk).map(r=>r[j+1]);
    const b=B?B[j]:kisaModel(y,xs)?.beta;
    if(!b) return null;
    if(j===0 && agirlik) kisaModel(y,xs,agirlik);
    e.push(y.map((v,i)=>b.reduce((a,z,k)=>a-z*xs[k][i],v)));
  }
  const carp=(u,v)=>u.reduce((s,x,i)=>s+x*v[i],0);
  const a=carp(e[0],e[0]), b=carp(e[0],e[1]), c=carp(e[1],e[1]);
  const det=a*c-b*b;
  return det>1e-12*a*c?{a,b,c,det}:null;
}

// Pesaran–Shin. Bir standart sapmalık şok ve satır toplamı bire ölçeklenen paylar.
function genelTepki(T,{a,b,c},sd) {
  return [[a,b],[b,c]].map(([x,y],j)=>T[j].map((_,h)=>[0,1].map(k=>
    (x*T[0][h][k]+y*T[1][h][k])/Math.sqrt(sd*(j?c:a)))));
}

function varYol(B,p) {
  return [0,1].map(j=>{
    const yol=[[1-j,j]];
    for(let t=1;t<=12;t++) yol.push(B.map(b=>{
      let v=0;
      for(let l=1;l<=Math.min(t,p);l++) v+=b[2*l-1]*yol[t-l][0]+b[2*l]*yol[t-l][1];
      return v;
    }));
    return yol;
  });
}

// Her adımda eşlenmiş artıklar yeniden çekilir. Tarayıcı adımlar arasında arayüzü işler.
function* varOrnekle(d,v,vecm=false,ileri=false,olcut=null,yeniden=false) {
  const {n,p,B,sd}=v, veri=d.dizi.map(r=>r.slice(1,3)), tekrar=399;
  let seed=823;
  function tahmin(z,i,j) {
    let y=B[j][0];
    for(let l=1;l<=p;l++) y+=B[j][2*l-1]*z[i-l][0]+B[j][2*l]*z[i-l][1];
    return y;
  }
  const e=veri.slice(p).map((r,i)=>r.map((x,j)=>x-tahmin(veri,i+p,j)));
  const ort=[0,1].map(j=>e.reduce((s,r)=>s+r[j],0)/n);
  for(const r of e) for(let j=0;j<2;j++) r[j]=(r[j]-ort[j])*Math.sqrt(n/sd);
  const birim=[], genel=[], yollar=[];
  const gecikmeler=[0,0,0,0];
  const dereceler=[0,0,0], sabitYollar=[];
  let destek=0, ayrisan=0;
  function yenilik() {
    seed=seed*16807%2147483647;
    return e[Math.floor(n*seed/2147483647)];
  }
  for(let tur=0;tur<tekrar;tur++) {
    yield tur;
    const z=veri.slice(0,p);
    for(let i=p;i<d.n;i++) {
      const hata=yenilik();
      z.push(hata.map((x,j)=>tahmin(z,i,j)+x));
    }
    const ornek={n:d.n,dizi:z.map(r=>[null,...r]),duraganlik:{}};
    const secilen=olcut?varSec(ornek,olcut,0,false,true):null;
    if(secilen?.hata) continue;
    const lag=secilen?.p??p;
    let b, bir=false, sabit, derece, ayrik;
    if(vecm) {
      const j=johansen(ornek,lag,false,true,yeniden);
      bir=j.izR===1 && j.maxR===1;
      if(!j.vecm) continue;
      b=duzeyMatris(j);
      if(yeniden) {
        sabit=b;
        derece=j.izR;
        ayrik=j.izR!==j.maxR;
        if(derece===0) b=j.farkMatris;
        if(derece===2) b=(secilen??ikiliVar(ornek,lag,0)).B;
        if(!b) continue;
      }
    } else if(secilen) {
      b=secilen.B;
    } else {
      const xs=[Array(n).fill(1)];
      for(let l=1;l<=p;l++) for(const j of [0,1]) xs.push(z.slice(p-l,d.n-l).map(r=>r[j]));
      b=[0,1].map(j=>kisaModel(z.slice(p).map(r=>r[j]),xs)?.beta);
      if(!b.every(Boolean)) continue;
    }
    if(ileri) {
      // Yapay örneklem katsayıları değiştirir. Her tahmin gerçek son p gözlemden başlar.
      // İki bant aynı şoklarla karşılaştırılır.
      const son=veri.slice(-lag), temel=sabit && son.slice();
      for(let h=0;h<12;h++) {
        const hata=yenilik();
        son.push(ileriAdim(son,b).map((x,k)=>x+hata[k]));
        if(temel) temel.push(ileriAdim(temel,sabit).map((x,k)=>x+hata[k]));
      }
      const yol=son.slice(lag);
      if(yol.every(r=>r.every(Number.isFinite)) && (!temel || temel.every(r=>r.every(Number.isFinite)))) {
        if(temel) {
          sabitYollar.push(temel.slice(lag));
          dereceler[derece]++;
          if(ayrik) ayrisan++;
        }
        yollar.push(yol);
        gecikmeler[lag-1]++;
        if(bir) destek++;
      }
      continue;
    }
    const kov=varKov(ornek,p,p,b);
    if(!kov) continue;
    const t=varYol(b,p), g=genelTepki(t,kov,sd);
    if(!t.flat(2).every(Number.isFinite) || !g.flat(2).every(Number.isFinite)) continue;
    if(!vecm) birim.push(t);
    genel.push(g);
  }
  function aralik(a) {
    a.sort((x,y)=>x-y);
    return [.025,.975].map(q=>{
      const i=q*(a.length-1), l=Math.floor(i);
      return a[l]+(i-l)*(a[Math.ceil(i)]-a[l]);
    });
  }
  const bant=ornek=>[0,1].map(j=>v.tepki[j].map((_,h)=>[0,1].map(k=>
    aralik(ornek.map(t=>t[j][h][k])))));
  const adet=ileri?yollar.length:genel.length;
  if(adet<380) return {tekrar,adet,hata:"Geçerli tekrar sayısı yetersiz. Başka bir dönem veya gecikme seçin."};
  if(ileri) {
    const sinirlar=a=>Array.from({length:12},(_,h)=>[0,1].map(k=>aralik(a.map(t=>t[h][k]))));
    const sonuc={tekrar,adet,...(olcut?{olcut,gecikmeler,...(vecm?{destek}:{})}:{}),bant:sinirlar(yollar)};
    if(sabitYollar.length) Object.assign(sonuc,{dereceler,ayrisan,sabitBant:sinirlar(sabitYollar)});
    return sonuc;
  }
  if(vecm) return {tekrar,adet,genel:bant(genel)};
  return {tekrar,adet,birim:bant(birim),genel:bant(genel)};
}

function varSec(d,secim,kayma,genis=true,sinama=false) {
  if(!["bic","aic","1","2","3","4"].includes(secim)) throw Error("VAR seçimi geçersiz");
  const ust=Math.min(4,Math.floor((d.n-11)/3)), n=d.n-ust;
  const puan=[];
  if(!kayma && !d.duraganlik.hata && d.n>=20) for(let p=1;p<=ust;p++) {
    const kov=varKov(d,p,ust);
    if(!kov) continue;
    const log=Math.log(kov.det/(n*n)), k=2*(1+2*p);
    puan.push({p,aic:+(log+2*k/n).toPrecision(12),bic:+(log+Math.log(n)*k/n).toPrecision(12)});
  }
  const p=Number(secim) || (puan.length?puan.reduce((a,b)=>b[secim]<a[secim]?b:a).p:1);
  const v=ikiliVar(d,p,kayma);
  if(v.hata) return {...v,puan};
  if(!puan.length) return {hata:"Artık kovaryansı tekil. Başka bir dönem veya seri seçin.",puan};
  v.puan=puan;
  v.ortak=n;
  if(sinama || !v.kararli) return v;
  const w=[], kov=varKov(d,p,p,v.B,w);
  if(!kov) return {hata:"Şoklar ayrıştırılamıyor. Başka bir dönem veya gecikme seçin.",puan};
  const {a,b,c,det}=kov, T=v.tepki;
  // Cholesky sütunlarını her iki sıralamada da X, Y etiketlerine geri taşı.
  v.pay=[[Math.sqrt(a),b/Math.sqrt(a),0,Math.sqrt(det/a)],
    [Math.sqrt(det/c),0,b/Math.sqrt(c),Math.sqrt(c)]].map(([xx,xy,yx,yy])=>{
    const toplam=[[0,0],[0,0]];
    return Array.from({length:12},(_,h)=>[0,1].map(k=>{
      const x=T[0][h][k], y=T[1][h][k], s=toplam[k];
      s[0]+=(xx*x+xy*y)**2;
      s[1]+=(yx*x+yy*y)**2;
      return s[0]/(s[0]+s[1]);
    }));
  });
  if(genis) {
    v.genel=genelTepki(T,kov,v.sd);
    v.genelPay=genelPay(v.genel);
  }
  // Delta yöntemi. Her gecikme matrisi için türev, iki tepkinin evrişimidir.
  const G=w.map(u=>w.map(z=>u.reduce((s,x,i)=>s+x*z[i],0)));
  const carp=(u,z)=>u.reduce((s,x,i)=>s+x*G[i].reduce((r,y,j)=>r+y*z[j],0),0);
  v.bant=T.map((yol,j)=>yol.map((r,h)=>r.map((deger,k)=>{
    const [u,z]=[0,1].map(q=>w.map((_,i)=>{
      if(!i) return 0;
      const l=Math.ceil(i/2);
      let g=0;
      for(let t=0;t<=h-l;t++) g+=T[q][t][k]*T[j][h-l-t][(i-1)%2];
      return g;
    }));
    const varyans=(a*carp(u,u)+2*b*carp(u,z)+c*carp(z,z))/v.sd;
    const hata=1.95996398454*Math.sqrt(Math.max(0,varyans));
    return [deger-hata,deger+hata];
  })));
  return v;
}

// Sabit VECM dışında kısıtlanmaz. Gecikmeli düzey ve fark artıklarını
// ayrı ayrı QR ile beyazlat, kanonik korelasyonları 2×2 sistemde çöz.
function johansen(d,p,fark,sabitDerece=false,yeniden=false) {
  if(fark) return {hata:"Johansen testi için yayımlanan düzeyleri seçin."};
  if(d.duraganlik.hata) return {hata:d.duraganlik.hata};
  const n=d.n-p, dot=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0);
  const seri=[1,2].map(j=>d.dizi.map(r=>r[j]));
  const duzey=seri.map(v=>v.slice(p-1,-1));
  const delta=seri.map(v=>v.slice(1).map((x,i)=>x-v[i]));
  const dy=delta.map(v=>v.slice(p-1)), w=[Array(n).fill(1)];
  for(let j=1;j<p;j++) for(const v of delta) w.push(v.slice(p-1-j,-j));
  const hata="Seriler doğrusal bağımlı veya tam uyumlu. Başka bir dönem ya da gecikme seçin.";
  const baz=[];
  function ekle(v,q) {
    const u=v.slice(), boy=Math.sqrt(dot(v,v));
    let son=0;
    for(let tur=0;tur<2;tur++) for(const a of q) {
      const c=dot(u,a);
      if(a===q.at(-1)) son+=c;
      for(let i=0;i<n;i++) u[i]-=c*a[i];
    }
    const r=Math.sqrt(dot(u,u));
    if(!(r>1e-10*boy)) return null;
    q.push(u.map(x=>x/r));
    return {r,son};
  }
  for(const v of w) if(!ekle(v,baz)) return {hata};
  const z=baz.slice(), y=baz.slice();
  const xx=ekle(duzey[0],z), yy=ekle(duzey[1],z);
  if(!xx || !yy || !ekle(dy[0],y) || !ekle(dy[1],y)) return {hata};
  const [a,b]=z.slice(-2).map(v=>y.slice(-2).map(u=>dot(v,u)));
  const A=dot(a,a), D=dot(b,b), C=dot(a,b);
  const ayrim=Math.sqrt((A-D)**2+4*C*C);
  const l1=(A+D+ayrim)/2, l2=Math.max(0,(A+D-ayrim)/2);
  if(!(l1<1-1e-12)) return {hata};
  const lm=[l1,l2].map(l=>+(-n*Math.log1p(-l)).toPrecision(12));
  const iz=[lm[0]+lm[1],lm[1]], izK=[15.4943,3.8415], maxK=[14.2639,3.8415];
  const derece=(s,k)=>s[0]<=k[0]?0:s[1]<=k[1]?1:2;
  const sonuc={n,p,l1,l2,iz,lm,izK,maxK,izR:derece(iz,izK),maxR:derece(lm,maxK)};
  if(!sabitDerece && (sonuc.izR!==1 || sonuc.maxR!==1)) return sonuc;
  if(yeniden && sonuc.izR===0) {
    // Derece sıfırda hata düzeltme terimi yok. p=1 için yalnız sabit kalır.
    const farklar=dy.map(r=>kisaModel(r,w));
    if(farklar.every(Boolean)) sonuc.farkMatris=duzeyMatris({p,vecm:{
      beta:[0,0],katsayi:farklar.map(m=>({beta:[0,...m.beta]}))
    }});
  }
  // Üst üçgen R üzerinden uzun dönem vektörünü özgün birimlere döndür.
  const [u,v]=A>=D?[l1-D,C]:[C,l1-A];
  const by=v/yy.r, bx=(u-yy.son*by)/xx.r;
  const olcek=Math.abs(v)>1e-8*Math.abs(u)?by:bx;
  if(!olcek) return {...sonuc,hata};
  const beta=[bx/olcek,by/olcek];
  const ect=duzey[0].map((x,i)=>beta[0]*x+beta[1]*duzey[1][i]);
  const katsayi=dy.map(r=>kisaModel(r,[ect,...w]));
  if(katsayi.some(m=>!m)) return {...sonuc,hata};
  sonuc.vecm={beta,katsayi,i1:d.denge?.i1===true};
  return sonuc;
}

function genelPay(yol) {
  const toplam=[[0,0],[0,0]];
  return Array.from({length:12},(_,h)=>[0,1].map(k=>{
    const s=toplam[k];
    for(let j=0;j<2;j++) s[j]+=yol[j][h][k]**2;
    return s[0]/(s[0]+s[1]);
  }));
}

// Δy = αβ′y₋₁ + Γ₁Δy₋₁ + … denkleminden düzey katsayılarını elde et.
function duzeyMatris({vecm,p}) {
  return vecm.katsayi.map(({beta:b},i)=>{
    const satir=[b[1],...Array(2*p).fill(0)];
    for(let k=0;k<2;k++) {
      satir[k+1]=(i===k?1:0)+b[0]*vecm.beta[k];
      for(let l=1;l<p;l++) {
        satir[2*l-1+k]+=b[2*l+k];
        satir[2*l+1+k]-=b[2*l+k];
      }
    }
    return satir;
  });
}

function vecmTepki(d,j) {
  const {n,p}=j, sd=n-2*p, B=duzeyMatris(j);
  if(!varKararli(B,p,true)) return {hata:"Ortak eğilim dışında kararsız kök var. Tepki ve varyans payları gösterilmedi."};
  const kov=varKov(d,p,p,B);
  if(!kov) return {hata:"VECM artıklarının kovaryansı tekil."};
  const tepki=varYol(B,p), genel=genelTepki(tepki,kov,sd);
  return {n,p,sd,B,tepki,genel,genelPay:genelPay(genel)};
}

// VAR ve derece bir VECM için aynı düzey gösteriminden yenilikleri çıkar.
function sistemTani(d,p,B,vecm=false) {
  const n=d.n-p, h=Math.max(p+1,Math.min(12,Math.floor(n/5))), lag=n>=20?4:2;
  const carp=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0);
  const merkez=x=>{
    const ort=x.reduce((s,v)=>s+v,0)/x.length;
    return x.map(v=>v-ort);
  };
  const olcekle=x=>{
    const s=Math.sqrt(carp(x,x)/n);
    return s>0 && Number.isFinite(s)?x.map(v=>v/s):null;
  };
  const e=B.map((b,k)=>olcekle(merkez(d.dizi.slice(p).map((r,i)=>{
    let u=r[k+1]-b[0];
    for(let l=1;l<=p;l++) {
      const [,x,y]=d.dizi[i+p-l];
      u-=b[2*l-1]*x+b[2*l]*y;
    }
    return u;
  }))));
  if(!e[0] || !e[1]) return {hata:"Artık varyansı hesaplanamadı."};
  function test(deger,sd) {
    if(!Number.isFinite(deger)) return null;
    return {deger,sd,p:+Math.min(1,kiKare(deger,sd)).toPrecision(10)};
  }
  function jb(x) {
    const s=x.reduce((a,v)=>a+v**3,0)/n;
    const k=x.reduce((a,v)=>a+v**4,0)/n;
    return n/6*(s*s+(k-3)**2/4);
  }
  function arch(x) {
    const z=x.map(v=>v*v), y=z.slice(lag), m=y.length, u=merkez(y);
    const toplam=carp(u,u);
    if(toplam<1e-20*m) return null;
    const xs=[Array(m).fill(1)];
    for(let i=1;i<=lag;i++) xs.push(z.slice(lag-i,-i));
    const model=kisaModel(y,xs);
    if(!model) return null;
    const rss=y.reduce((s,v,i)=>s+model.beta.reduce((r,b,j)=>r-b*xs[j][i],v)**2,0);
    return test(m*Math.max(0,1-rss/toplam),lag);
  }
  const sonuc={n,h,lag,normal:e.map(x=>test(jb(x),2)),arch:e.map(arch),q:null,jb:null};
  // X önce gelecek biçimde artık kovaryansını birim matrise dönüştür.
  const r=carp(e[0],e[1])/n;
  if(1-r*r<=1e-12) return sonuc;
  const z=[e[0],olcekle(e[1].map((v,i)=>v-r*e[0][i]))];
  sonuc.jb=test(jb(z[0])+jb(z[1]),4);
  let q=0;
  for(let l=1;l<=h;l++) for(const x of z) for(const y of z) {
    let c=0;
    for(let i=l;i<n;i++) c+=x[i]*y[i-l];
    q+=c*c/(n-l);
  }
  sonuc.q=test(q,4*(h-p)+(vecm?2:0));
  return sonuc;
}

function ileriDonem(t,h) {
  const [y,ek]=t.split("-");
  if(!ek) return String(+y+h);
  const tur=ek.match(/^[QS]/)?.[0]||"", n=tur==="Q"?4:tur==="S"?2:12;
  const i=+ek.slice(tur.length)-1+h;
  return (+y+Math.floor(i/n))+"-"+tur+String(i%n+1).padStart(tur?1:2,"0");
}

function ileriAdim(son,B) {
  return B.map(b=>b.slice(1).reduce((s,v,i)=>s+v*son.at(-1-Math.floor(i/2))[i%2],b[0]));
}

function ileriYol(d,{B,p,sd}) {
  const kov=varKov(d,p,p,B);
  if(!kov) return null;
  const {a,b,c}=kov, T=varYol(B,p), varyans=[0,0];
  const son=d.dizi.slice(-p).map(r=>r.slice(1,3)), yol=[];
  for(let h=0;h<12;h++) {
    const tahmin=ileriAdim(son,B);
    son.push(tahmin);
    const satir=tahmin.map((v,k)=>{
      const x=T[0][h][k], y=T[1][h][k];
      varyans[k]+=Math.max(0,a*x*x+2*b*x*y+c*y*y)/sd;
      const pay=1.95996398454*Math.sqrt(varyans[k]);
      return [v,v-pay,v+pay];
    });
    if(!satir.flat().every(Number.isFinite)) return null;
    yol.push(satir);
  }
  return yol;
}

// Her kesitte gecikme ve eşbütünleşme derecesi yalnızca o güne kadarki veriden seçilir.
function ileriSinama(d,secim,fark) {
  const kayit=[];
  for(let n=Math.max(20,d.n-12);n<d.n;n++) {
    const dizi=d.dizi.slice(0,n), egitim={dizi,n,duraganlik:duraganlik(dizi)};
    const v=varSec(egitim,secim,0,false,true);
    if(v.hata) continue;
    const son=dizi.slice(-v.p).map(r=>r.slice(1,3)), j=johansen(egitim,v.p,fark);
    const m=j.vecm && vecmTepki(egitim,j);
    const tahmin=[son.at(-1),ileriAdim(son,v.B)];
    if(m && !m.hata) tahmin.push(ileriAdim(son,m.B));
    if(tahmin.flat().every(Number.isFinite)) kayit.push({t:d.dizi[n][0],p:v.p,tahmin,gercek:d.dizi[n].slice(1,3)});
  }
  const ortak=kayit.filter(r=>r.tahmin.length===3);
  function puan(rows,adet) {
    if(!rows.length) return [];
    return rows[0].tahmin.slice(0,adet).map((_,i)=>[0,1].map(k=>{
      const e=rows.map(r=>r.tahmin[i][k]-r.gercek[k]);
      return [e.reduce((s,v)=>s+Math.abs(v),0)/e.length,Math.hypot(...e)/Math.sqrt(e.length)];
    }));
  }
  return {kayit,ortak:ortak.length,tum:puan(kayit,2),es:puan(ortak,3)};
}

function* ileriOrnekle(d,v,olcut=null,yeniden=true) {
  const sonuc={};
  if(v.ileri.var) sonuc.var=yield* varOrnekle(d,v,false,true,olcut);
  if(v.ileri.vecm) sonuc.vecm=yield* varOrnekle(d,v.johansen.dinamik,true,true,olcut,yeniden);
  return sonuc;
}

function ileriModel(d,v,secim,fark) {
  const m=v.johansen.dinamik;
  return {var:ileriYol(d,v),vecm:m && !m.hata?ileriYol(d,m):null,sinama:ileriSinama(d,secim,fark)};
}

function sistemTestleri(d,v) {
  v.tani=sistemTani(d,v.p,v.B);
  const j=v.johansen;
  if(j?.vecm) j.tani=sistemTani(d,v.p,duzeyMatris(j),true);
}

function ikiliVar(d,p,kayma) {
  const n=d.n-p, sd=n-2*p-1;
  if(!Number.isInteger(p)||p<1||p>4) throw Error("VAR gecikmesi geçersiz");
  if(kayma) return {hata:"VAR için X gecikmesini sıfırlayın. İki seri aynı tarihlerde başlamalı."};
  if(d.duraganlik.hata) return {hata:d.duraganlik.hata};
  if(d.n<20 || sd<10) return {hata:"En az "+Math.max(20,11+3*p)+" ortak dönem seçin veya gecikmeyi azaltın."};
  const s=[1,2].map(j=>d.dizi.map(r=>r[j]));
  const xs=[Array(n).fill(1)];
  for(let l=1;l<=p;l++) for(const v of s) xs.push(v.slice(p-l,d.n-l));
  const B=[], test=[];
  for(let j=0;j<2;j++) {
    const y=s[j].slice(p), kendi=xs.filter((_,k)=>!k || (k-1)%2===j);
    const tam=kisaModel(y,xs), dar=kisaModel(y,kendi);
    if(!tam || !dar) return {hata:"Tekil veya tam uyumlu sistem. Gecikmeyi ya da göstergeyi değiştirin."};
    const rss=(m,x)=>y.reduce((a,v,i)=>a+m.beta.reduce((r,b,k)=>r-b*x[k][i],v)**2,0);
    const f=Math.max(0,(rss(dar,kendi)/rss(tam,xs)-1)*sd/p);
    B.push(tam.beta);
    test.push({f,olasilik:fKuyruk(f,p,sd)});
  }
  const kararli=varKararli(B,p);
  const tepki=kararli?varYol(B,p):null;
  return {n,sd,p,B,test,kararli,tepki};
}

function ikiliDenge(d,fark) {
  return esbutunlesme(d.dizi,fark,d.dizi.map(([,x,y])=>y-d.sabit-d.egim*x),d.duraganlik);
}

function esbutunlesme(dizi,fark,e,d) {
  if(fark) return {hata:"Eşbütünleşmeyi incelemek için düzeyleri seçin."};
  if(d.hata) return {hata:d.hata};
  const n=dizi.length, m=n-1;
  if(n<20) return {hata:"Ön inceleme için en az 20 kesintisiz ortak dönem seçin."};
  const y=dizi.map(r=>r[2]), ort=y.reduce((s,v)=>s+v,0)/n;
  if(e.reduce((s,v)=>s+v*v,0)<=1e-12*y.reduce((s,v)=>s+(v-ort)**2,0))
    return {hata:"Düzey modeli neredeyse tam uyumlu. Artık testi güvenilir değil."};
  const delta=v=>v.slice(1).map((a,i)=>a-v[i]);
  const de=delta(e);
  const adf=kisaModel(de.slice(1),[e.slice(1,-1),de.slice(0,-1)]);
  if(!adf) return {hata:"Artıkların gecikmeli modeli hesaplanamadı."};
  // MacKinnon (2010), tablo II, sabit terimli uzun dönem modeli, %5.
  const [a,b,c,h]=[
    [-3.33613,-6.1101,-6.823,0],[-3.74066,-8.5632,-10.852,27.982],
    [-4.096,-11.2349,-11.175,0],[-4.41519,-14.0405,-12.575,0]
  ][dizi[0].length-3];
  const kritik=a+b/m+c/m**2+h/m**3, tau=adf.beta[0]/adf.sh[0];
  const degisim=dizi.slice(1).map((r,i)=>r.map((v,j)=>j?v-dizi[i][j]:v));
  const ilk=duraganlik(degisim);
  const i1=d.seriler.every((s,j)=>s.durum==="Durağanlık aleyhine" &&
    ilk.seriler[j].durum==="Durağanlık destekleniyor");
  const dx=[1,...dizi[0].slice(3).map((_,i)=>i+3)].map(j=>degisim.map(r=>r[j]));
  const ecm=tau<kritik?kisaModel(delta(y),[Array(m).fill(1),e.slice(0,-1),...dx]):null;
  const kiyas=ecm?gecikmeliEcm(delta(y),[Array(m).fill(1),e.slice(0,-1),...dx],ecm):null;
  return {n,tau,kritik,i1,ilk,ecm,kiyas};
}

function coklu(dizi,kontroller,gecikme,fark) {
  if (!kontroller.length || kontroller.length>3) throw Error("Kontrol sayısı geçersiz");
  const seriler=kontroller.map(s=>new Map(s.veri.map(([t,v])=>[sira(t)+gecikme,v])));
  const ortak=[];
  for (const [t,x,y] of dizi) {
    const k=sira(t);
    const degerler=seriler.map(m=>{
      if (!Number.isFinite(m.get(k))) return null;
      if (!fark) return m.get(k);
      return Number.isFinite(m.get(k-1)) ? m.get(k)-m.get(k-1) : null;
    });
    if (degerler.every(Number.isFinite)) ortak.push([t,x,y,...degerler]);
  }
  const n=ortak.length, p=kontroller.length+1;
  if (n<=p+1) return {n,hata:"En az "+(p+2)+" ortak gözlem gerekir. Dönemi genişletin veya kontrol sayısını azaltın."};
  const carp=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const norm=a=>Math.sqrt(carp(a,a));
  const ort=[], olcek=[], sutun=[];
  for (const k of [2,1,...kontroller.map((_,i)=>i+3)]) {
    const v=ortak.map(r=>r[k]);
    if (v.every(x=>x===v[0])) return {n,hata:"Ortak dönemde sabit gösterge var. Dönemi veya göstergeleri değiştirin."};
    const m=v.reduce((s,x)=>s+x,0)/n;
    const c=v.map(x=>x-m), boy=norm(c);
    ort.push(m);
    olcek.push(boy);
    sutun.push(c.map(x=>x/boy));
  }
  const [y,...xs]=sutun;
  function artik(v,baz) {
    const u=v.slice();
    for (let tur=0;tur<2;tur++) for (const q of baz) {
      const b=carp(u,q);
      for (let i=0;i<n;i++) u[i]-=b*q[i];
    }
    return u;
  }
  const tekil={n,hata:"Açıklayıcılar tam veya tama yakın doğrusal bağlantılı. Katsayılar ve sonlu VIF güvenilir biçimde hesaplanamıyor. Bir göstergeyi çıkarın."};
  const katsayilar=[], agirlik=[], taban=[];
  const sinir=v=>Math.max(-1,Math.min(1,v));
  for (let j=0;j<p;j++) {
    const baz=[];
    for (let k=0;k<p;k++) if (k!==j) {
      const u=artik(xs[k],baz), b=norm(u);
      if (b<1e-9) return tekil;
      baz.push(u.map(x=>x/b));
    }
    const a=artik(xs[j],baz), b=artik(y,baz);
    const ax=norm(a), by=norm(b);
    if (ax<1e-9) return tekil;
    if (j===0) taban.push(...baz,a.map(x=>x/ax));
    agirlik.push(a.map(x=>x/(ax*ax*olcek[j+1])));
    const beta=carp(a,b)/(ax*ax);
    katsayilar.push({egim:beta*olcek[0]/olcek[j+1],beta,
      kismi:by<1e-12 ? null : sinir(carp(a,b)/(ax*by)),vif:Math.max(1,1/(ax*ax))});
  }
  const sabit=katsayilar.reduce((s,k,j)=>s-k.egim*ort[j+1],ort[0]);
  const hata=y.map((v,i)=>katsayilar.reduce((s,k,j)=>s-k.beta*xs[j][i],v));
  const r2=Math.max(0,1-carp(hata,hata));
  const basit=regresyon(ortak.map(r=>r.slice(0,3)),false);
  const w0=y.map((_,i)=>agirlik.reduce((s,w,j)=>s-ort[j+1]*w[i],1/n));
  const tani=tanilar(ortak,hata,olcek[0],taban,[w0,...agirlik]);
  const test=duraganlik(ortak);
  const denge=esbutunlesme(ortak,fark,tani.gozlemler.map(r=>r[2]),test);
  return {n,duraganlik:test,denge,donemler:ortak.map(r=>r[0]),sabit,katsayilar,r2,tani,duzeltilmis:1-(1-r2)*(n-1)/(n-p-1),
    basit:{egim:basit.egim,r:basit.r,r2:basit.r2}};
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = hesapla;
  Object.assign(hesapla,{eslestir,regresyon,zamanModeli,kritik,saglam,coklu,kiKare,duraganlik,esbutunlesme,ikiliVar,varSec,varOrnekle,johansen,vecmTepki,ileriYol,ileriSinama,ileriDonem,sistemTani,fKuyruk,varKararli});
  hesapla.karsilastir = karsilastir;
  hesapla.dagilim = dagilim;
  if (require.main === module) {
    const veri = JSON.parse(require("node:fs").readFileSync(process.argv[2], "utf8"));
    if (["ols-1","ols-2","iliski-3","iliski-4","iliski-5","iliski-6","iliski-7","iliski-8","iliski-9","iliski-10","iliski-11","iliski-12","iliski-13","iliski-14","iliski-15","iliski-16","iliski-17","iliski-18","iliski-19"].includes(veri.yontem)) {
      const yeni=veri.yontem!=="ols-1";
      const [x,y]=veri.cifti;
      const assert=require("node:assert/strict");
      assert.equal(x.siklik,y.siklik);
      assert.notEqual(x.id,y.id);
      if (yeni) assert(Number.isInteger(veri.gecikme));
      const ortak=eslestir(x.veri,y.veri,yeni?veri.gecikme:0);
      const i=ortak.findIndex(r=>r[0]===veri.ilk), j=ortak.findIndex(r=>r[0]===veri.son);
      assert(i>=0 && j>i && typeof veri.fark==="boolean");
      const secim=ortak.slice(i,j+1);
      const sonuc=yeni ? zamanModeli(secim,veri.fark,veri.pencere) : regresyon(secim,veri.fark);
      assert(!sonuc.hata);
      if (veri.yontem.startsWith("iliski-")) sonuc.saglam=saglam(sonuc.dizi,veri.esik);
      const yeniBant=veri.yontem==="iliski-18" || veri.yontem==="iliski-19";
      const ileri=yeniBant || veri.yontem==="iliski-16" || veri.yontem==="iliski-17";
      const yeniVECM=ileri || veri.yontem==="iliski-14" || veri.yontem==="iliski-15";
      const genis=yeniVECM || veri.yontem==="iliski-12" || veri.yontem==="iliski-13";
      const varSurum=genis || veri.yontem==="iliski-10" || veri.yontem==="iliski-11";
      const yeniTest=varSurum || veri.yontem==="iliski-8" || veri.yontem==="iliski-9";
      const son=yeniTest || veri.yontem==="iliski-7";
      if(son) sonuc.duraganlik=duraganlik(sonuc.dizi);
      if(yeniTest) sonuc.denge=ikiliDenge(sonuc,veri.fark);
      if (["iliski-4","iliski-5","iliski-6"].includes(veri.yontem) || (son && veri.kontroller)) {
        const tum=[x,y,...veri.kontroller];
        assert.equal(new Set(tum.map(s=>s.id)).size,tum.length);
        assert(tum.every(s=>s.siklik===x.siklik));
        sonuc.coklu=coklu(sonuc.dizi,veri.kontroller,veri.gecikme,veri.fark);
        assert(!sonuc.coklu.hata);
        if (veri.yontem==="iliski-4") delete sonuc.coklu.tani;
        if (veri.yontem==="iliski-5") {
          delete sonuc.coklu.tani.hac;
          delete sonuc.coklu.tani.etki;
        }
        if(!son) delete sonuc.coklu.duraganlik;
        if(!yeniTest) delete sonuc.coklu.denge;
        if (son || veri.yontem==="iliski-6") {
          const {hac}=sonuc.coklu.tani;
          if (hac) {
            assert(Number.isInteger(veri.hacBant) && veri.hacBant>=0 && veri.hacBant<hac.bantlar.length);
            assert.deepEqual(hac.bantlar[veri.hacBant],veri.hacHatalar);
          } else assert(veri.hacBant===null && veri.hacHatalar===null);
        }
      }
      if(genis || veri.yontem==="iliski-11") {
        const v=sonuc.varModel=varSec(sonuc,veri.varSecim,veri.gecikme,genis);
        if((yeniVECM || veri.yontem==="iliski-13") && !v.hata) v.johansen=johansen(sonuc,v.p,veri.fark);
        if((ileri || veri.yontem==="iliski-15") && !v.hata) sistemTestleri(sonuc,v);
        if(yeniVECM && v.johansen?.vecm) {
          const m=v.johansen.dinamik=vecmTepki(sonuc,v.johansen);
          if(veri.vecmBootstrap) {
            assert(!m.hata);
            const it=varOrnekle(sonuc,m,true);
            let adim;
            do {adim=it.next();} while(!adim.done);
            m.bootstrap=adim.value;
          }
        } else if(yeniVECM) assert(!veri.vecmBootstrap);
        if(ileri && !v.hata) v.ileri=ileriModel(sonuc,v,veri.varSecim,veri.fark);
        const secimler=yeniBant?veri.ileriSecimler:veri.yontem==="iliski-17" && veri.ileriBootstrap?["boot"]:[];
        assert(Array.isArray(secimler) && secimler.length<=3);
        for(const tur of secimler) {
          assert(["boot","aic","bic"].includes(tur));
          const it=ileriOrnekle(sonuc,v,tur==="boot"?null:tur,veri.yontem==="iliski-19");
          let adim;
          do {adim=it.next();} while(!adim.done);
          v.ileri[tur==="boot"?"bootstrap":tur]=adim.value;
        }
        if(genis && veri.bootstrap) {
          assert(v.tepki);
          const it=varOrnekle(sonuc,v);
          let adim;
          do {adim=it.next();} while(!adim.done);
          v.bootstrap=adim.value;
        }
        assert.equal(veri.varP,sonuc.varModel.p??null);
      } else if(varSurum) sonuc.varModel=ikiliVar(sonuc,veri.varP,veri.gecikme);
      if(varSurum || veri.yontem==="iliski-9") {
        const t=(sonuc.coklu||sonuc).denge;
        const secilen=t.kiyas?t.kiyas.modeller.find(m=>m.p===veri.ecmP):t.ecm;
        if(t.ecm) {
          assert(secilen && veri.ecmP===(secilen.p??0));
          assert.deepEqual(secilen,veri.ecmSecim);
        } else assert(veri.ecmP===null && veri.ecmSecim===null);
      } else if(yeniTest) {
        delete sonuc.denge.kiyas;
        if(sonuc.coklu) delete sonuc.coklu.denge.kiyas;
      }
      assert.deepEqual(sonuc,veri.sonuc);
      console.log(sonuc);
    } else {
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
  async function donemOku(id,signal) {
    const yanit=await fetch("donem/"+id+".json?v="+dosya.sha256.slice(0,12),{signal});
    if (!yanit.ok) throw Error();
    const veri=await yanit.json();
    if (veri.surum!==dosya.sha256 || veri.id!==id) throw Error();
    return veri;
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
      const veri = await donemOku(id,denetim.signal);
      if (istek!==denetim) return;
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
  function indir(veri,ad) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(veri,null,2)],{type:"application/json"}));
    a.download=ad;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  bul("indir").onclick = () => {
    const aralik = paket.tarihce?.satirlar;
    indir(paket,paket.seri.id+"-"+(aralik ? aralik[0][0]+"_"+aralik.at(-1)[0] : paket.seri.son.donem)+"-"+(paket.haric||"tum")+".json");
  };
  // İki panel aynı katalog isteğini paylaşır.
  let bekleyen;
  function katalog() {
    if (!bekleyen) bekleyen = new Promise((resolve,reject)=>{
      const script = document.createElement("script");
      script.src = "../grafikler/emsal-verisi.js";
      script.onload = ()=>{ dosya=window.EmsalVerisi; resolve(); };
      script.onerror = ()=>{ bekleyen=null; script.remove(); reject(Error("Katalog yüklenemedi")); };
      document.head.append(script);
    });
    return bekleyen;
  }
  const model = bul("model"), xSec = bul("x"), ySec = bul("y");
  const bas = bul("bas"), son = bul("son"), tip = bul("tip");
  let secenekler, cifti, ortak, rapor, sorgu;
  const secilen = menu => secenekler.find(s=>s.id===menu.value);
  const sayi = v => v.toLocaleString("tr-TR",{maximumSignificantDigits:5});
  function yListe(id) {
    const x = secilen(xSec);
    const uygun = secenekler.filter(s=>s!==x && s.siklik===x.siklik);
    ySec.replaceChildren(...uygun.map(s=>new Option(s.baslik+" · "+s.kaynak,s.id)));
    if (uygun.some(s=>s.id===id)) ySec.value=id;
  }
  model.hidden = false;
  model.onclick = async ()=>{
    model.disabled=true;
    try {
      await katalog();
      secenekler=dosya.seriler.filter(s=>dosya.seriler.some(t=>t!==s && s.siklik===t.siklik));
      xSec.replaceChildren(...secenekler.map(s=>new Option(s.baslik+" · "+s.kaynak,s.id)));
      const varsayilan = "wb-ny-gdp-mktp-kd-zg-tur";
      if (secenekler.some(s=>s.id===varsayilan)) xSec.value=varsayilan;
      yListe("wb-sl-uem-totl-zs-tur");
      model.hidden=true;
      bul("analiz").hidden=false;
      xSec.focus();
      await esle();
    } catch {
      model.disabled=false;
      model.textContent="Katalog yüklenemedi, tekrar dene";
    }
  };
  xSec.onchange=()=>{ yListe(ySec.value); esle(); };
  ySec.onchange=bul("yenile").onclick=()=>esle();
  bul("takas").onclick=()=>{
    const x = xSec.value;
    xSec.value=ySec.value;
    yListe(x);
    if (bul("ayar").hidden) return esle();
    cifti.reverse();
    donemSec(true);
  };
  async function seriOku(s,signal) {
    const d=await donemOku(s.id,signal);
    const {id,baslik,siklik,kaynak,kaynakKod,lisans,api,birim}=s;
    return {id,baslik,siklik,kaynak,kaynakKod,lisans,birim,url:new URL(api,dosya.kaynakUrl).href,
      sha256:d.sha256,veri:d.satirlar.map(r=>r.slice(0,2))};
  }
  async function esle() {
    ekIstek?.abort();
    sorgu?.abort();
    const istek=sorgu=new AbortController();
    const sure=setTimeout(()=>istek.abort(),15000);
    rapor=null;
    bul("ayar").hidden=bul("yenile").hidden=true;
    bul("durum").textContent="Ortak dönemler aranıyor…";
    try {
      const veriler=await Promise.all([xSec,ySec].map(menu=>seriOku(secilen(menu),istek.signal)));
      if (sorgu!==istek) return;
      cifti=veriler;
      kontrolMenuleri();
      const ad={aylik:"ay",ceyreklik:"çeyrek",yillik:"yıl",yariyillik:"yarıyıl"}[cifti[0].siklik];
      lag.replaceChildren(new Option("Aynı dönem",0));
      for (let i=1;i<=12;i++) lag.add(new Option(i+" "+ad+" önce",i));
      pencere.replaceChildren(...[4,5,6,8,10,12,16,20,24,36,48,60,120].map(n=>new Option(n+" "+ad,n)));
      pencere.value=cifti[0].siklik==="aylik"?12:cifti[0].siklik==="ceyreklik"?8:5;
      bul("ayar").hidden=false;
      donemSec(false);
    } catch {
      if (sorgu!==istek) return;
      istek.abort();
      bul("ayar").hidden=true;
      bul("durum").textContent="Seriler doğrulanamadı.";
      bul("yenile").hidden=false;
    } finally {clearTimeout(sure);}
  }
  const lag=bul("gecikme"), pencere=bul("pencere");
  const aralikMetni=a=>a ? "["+sayi(a[0])+"; "+sayi(a[1])+"]" : "hesaplanamadı";
  function donemSec(koru) {
    const ilk=koru && bas.selectedOptions[0]?.text, sonT=koru && son.selectedOptions[0]?.text;
    ortak=eslestir(cifti[0].veri,cifti[1].veri,+lag.value);
    for (const m of [bas,son]) m.replaceChildren(...ortak.map(([t],i)=>new Option(t,i)));
    const i=ortak.findIndex(r=>r[0]===ilk), j=ortak.findIndex(r=>r[0]===sonT);
    bas.value=i>=0 && i<=ortak.length-3 ? i : 0;
    son.value=j>=+bas.value+2 ? j : ortak.length-1;
    ciftGoster();
  }
  function xTarihi(t) {
    return cifti[0].veri.find(([d])=>sira(d)===sira(t)-Number(lag.value))[0];
  }
  lag.onchange=()=>donemSec(true);
  pencere.onchange=modelHesapla;
  function hareketGoster(rows) {
    const g=bul("hareket"), secici=bul("pencere-sec");
    bul("akis").hidden=!rows.length;
    bul("pencere-ozet").textContent=rows.length ?
      rows.length+" pencere · Kesikli çizgi sıfırı gösterir. Eksik veya sabit pencereler atlanır." :
      "Bu uzunlukta kesintisiz ve değişken bir pencere yok. Süreyi kısaltın veya tarih aralığını genişletin.";
    g.replaceChildren();
    if (!rows.length) return;
    const ekle=(tag,attr)=>{
      const el=document.createElementNS(g.namespaceURI,tag);
      for (const [k,v] of Object.entries(attr)) el.setAttribute(k,v);
      g.append(el);
      return el;
    };
    const a=sira(rows[0].son), b=sira(rows.at(-1).son);
    const X=d=>a===b?216:58+316*(sira(d.son)-a)/(b-a), Y=r=>78-62*r;
    const yazi=(x,y,t)=>{ekle("text",{x,y,fill:"currentColor","font-size":14,"text-anchor":"middle"}).textContent=t;};
    for(const r of [1,0,-1]) {
      yazi(23,Y(r)+5,r);
      ekle("line",{x1:46,x2:387,y1:Y(r),y2:Y(r),stroke:r?"var(--dv-grid)":"currentColor","stroke-dasharray":r?"none":"4 5"});
    }
    yazi(X(rows[0]),168,rows[0].son);
    if (a!==b) yazi(X(rows.at(-1)),168,rows.at(-1).son);
    const yol=rows.map((d,i)=>(i && sira(d.son)===sira(rows[i-1].son)+1?"L":"M")+X(d)+" "+Y(d.r)).join(" ");
    ekle("path",{d:yol,fill:"none",stroke:"var(--dv-1)","stroke-width":2});
    for (const d of rows) ekle("circle",{cx:X(d),cy:Y(d.r),r:rows.length>100?1.6:3,fill:"var(--dv-1)"});
    const halka=ekle("circle",{r:6,fill:"none",stroke:"currentColor","stroke-width":2});
    function sec(i) {
      const d=rows[i];
      secici.value=i;
      secici.setAttribute("aria-valuetext",d.ilk+" – "+d.son);
      halka.setAttribute("cx",X(d));
      halka.setAttribute("cy",Y(d.r));
      bul("pencere-oku").textContent=d.ilk+" – "+d.son+" · r = "+sayi(d.r)+" · %95 aralık "+aralikMetni(d.aralik);
    }
    secici.disabled=rows.length===1;
    secici.max=rows.length-1;
    secici.oninput=()=>sec(+secici.value);
    g.onclick=e=>{
      const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.getScreenCTM().inverse());
      sec(rows.reduce((k,d,i)=>Math.abs(X(d)-p.x)<Math.abs(X(rows[k])-p.x)?i:k,0));
    };
    sec(rows.length-1);
  }
  function ciftGoster() {
    for (const [i,k] of ["x","y"].entries()) {
      const a=bul(k+"-kaynak"), s=cifti[i];
      a.href=s.url;
      a.textContent=k.toUpperCase()+" · "+s.kaynak+" · "+s.kaynakKod;
    }
    const siklik={aylik:"Aylık",ceyreklik:"Çeyreklik",yillik:"Yıllık",yariyillik:"Yarıyıllık"};
    bul("durum").textContent=siklik[cifti[0].siklik]+" · "+ortak.length+" eşleşen dönem";
    modelHesapla();
  }
  bas.onchange=son.onchange=tip.onchange=modelHesapla;
  function modelHesapla() {
    bas.disabled=son.disabled=ortak.length<3;
    bul("eslesme").textContent=+lag.value ? "Y tarihlerini seçin. X için aralık öncesindeki değerler de kullanılabilir." : "X ve Y aynı tarihten alınır.";
    if (ortak.length<3) {
      rapor=null;
      bul("uyum").hidden=true;
      bul("istatistik").textContent="Üç eşleşmiş dönem bulunamadı. Gecikmeyi veya göstergeyi değiştirin.";
      return;
    }
    const i=+bas.value,j=+son.value,fark=tip.value==="fark";
    for (const o of bas.options) o.disabled=+o.value>j-2;
    for (const o of son.options) o.disabled=+o.value<i+2;
    const d=zamanModeli(ortak.slice(i,j+1),fark,+pencere.value);
    bul("uyum").hidden=!!d.hata;
    rapor=null;
    bul("istatistik").textContent=d.n+" gözlem · "+(d.hata ||
      "Pearson r = "+sayi(d.r)+" · R² = "+sayi(d.r2));
    if (d.hata) return;
    bul("guven").textContent="%95 güven aralıkları · Pearson r "+aralikMetni(d.r95)+" · Eğim "+aralikMetni(d.egim95);
    hareketGoster(d.hareket);
    const esik=+bul("esik").value;
    const s=d.saglam=saglam(d.dizi,esik);
    const hucreler=bul("katsayi").querySelectorAll("td");
    [d.r,s.spearman,s.kendall].forEach((v,i)=>hucreler[i].textContent=sayi(v));
    const denklem=m=>"Y = "+sayi(m.sabit)+(m.egim<0?" − ":" + ")+sayi(Math.abs(m.egim))+" × X";
    bul("denklem").textContent="En küçük kareler (kesikli) · "+denklem(d);
    bul("sen").textContent="Theil–Sen (düz) · "+denklem(s);
    bul("aykiri").textContent="Artık sınırları "+sayi(s.alt)+" ile "+sayi(s.ust)+". "+
      (s.aykiri.length ? s.aykiri.length+" dönem kareyle işaretlendi." : "İşaretli dönem yok.")+
      " Ana hesapta tüm gözlemler korunur.";
    bul("incele").hidden=!s.aykiri.length;
    bul("uzak").replaceChildren(new Option("Dönem seçin",""),...s.aykiri.map(a=>
      new Option(a.donem+" · Artık "+sayi(a.artik),a.donem)));
    const t=s.duyarlilik;
    bul("duyar").textContent=t ? "İşaretli dönemler çıkarılsaydı "+t.n+" gözlem kalırdı. Pearson r = "+
      sayi(t.r)+" · En küçük kareler eğimi = "+sayi(t.egim)+"." :
      "İşaretli dönemler olmadan yeniden hesaplamak için yeterli değişken gözlem yok.";
    d.duraganlik=duraganlik(d.dizi);
    d.denge=ikiliDenge(d,fark);
    rapor={yontem:"iliski-19",esik,gecikme:+lag.value,pencere:+pencere.value,kaynak:dosya.kaynakUrl,surum:dosya.sha256,cifti,
      ilk:ortak[i][0],son:ortak[j][0],fark,sonuc:d};
    const etiket = s => (fark?"Δ ":"")+s.baslik+" ("+
      (fark && ["yuzde","yuzde-gsyh"].includes(s.birim)?"yüzde puan":birim[s.birim]||s.birim)+")";
    bul("eksen").textContent="X → "+(+lag.value?lag.selectedOptions[0].text+" · ":"")+etiket(cifti[0])+" · Y ↑ "+etiket(cifti[1]);
    varGoster();
    sacilim(d);
    cokluGoster();
  }
  bul("esik").onchange=modelHesapla;
  function sacilim({dizi,egim,sabit,saglam:s}) {
    const g=bul("sacilim"), slider=bul("gozlem");
    g.replaceChildren();
    const ekle=(tag,attrs)=>{
      const e=document.createElementNS(g.namespaceURI,tag);
      for (const [k,v] of Object.entries(attrs)) e.setAttribute(k,v);
      g.append(e);
      return e;
    };
    const xs=dizi.map(r=>r[1]),ys=dizi.map(r=>r[2]);
    const a=Math.min(...xs), b=Math.max(...xs);
    const uyum=x=>sabit+egim*x;
    const sen=x=>s.sabit+s.egim*x;
    const sinirlar=[...ys,uyum(a),uyum(b),sen(a),sen(b)];
    const lo=Math.min(...sinirlar), hi=Math.max(...sinirlar);
    const X=x=>83+287*(x-a)/(b-a), Y=y=>209-190*(y-lo)/(hi-lo);
    const yazi=(x,y,v,anchor)=>{ekle("text",{x,y,fill:"currentColor","font-size":14,"text-anchor":anchor}).textContent=v.toLocaleString("tr-TR",{maximumSignificantDigits:3,notation:Math.abs(v)>=10000?"scientific":"standard"});};
    for (const f of [0,.5,1]) {
      const x=a+f*(b-a), y=lo+f*(hi-lo);
      ekle("line",{x1:83,x2:370,y1:Y(y),y2:Y(y),stroke:"var(--dv-grid)"});
      yazi(76,Y(y)+5,y,"end");
      yazi(X(x),235,x,"middle");
    }
    const duz=ekle("line",{x1:83,y1:Y(sen(a)),x2:370,y2:Y(sen(b)),stroke:"currentColor","stroke-width":1.8});
    const kesikli=ekle("line",{x1:83,y1:Y(uyum(a)),x2:370,y2:Y(uyum(b)),stroke:"var(--dv-2)","stroke-width":2,"stroke-dasharray":"6 4"});
    const dogrular=bul("dogrular");
    dogrular.onchange=()=>{
      duz.setAttribute("visibility",dogrular.value==="ols"?"hidden":"visible");
      kesikli.setAttribute("visibility",dogrular.value==="sen"?"hidden":"visible");
    };
    dogrular.onchange();
    const uzak=bul("uzak"), isaret=new Set(s.aykiri.map(a=>a.donem));
    for (const [t,x,y] of dizi) {
      ekle("circle",{cx:X(x),cy:Y(y),r:3.6,fill:"var(--dv-1)",opacity:.78});
      if (isaret.has(t)) ekle("rect",{x:X(x)-5,y:Y(y)-5,width:10,height:10,fill:"none",stroke:"currentColor","stroke-width":1.6});
    }
    uzak.onchange=()=>{
      if (uzak.value) sec(dizi.findIndex(r=>r[0]===uzak.value));
    };
    const halka=ekle("circle",{r:7,fill:"none",stroke:"currentColor","stroke-width":2});
    function sec(k) {
      const [t,x,y]=dizi[k];
      slider.value=k;
      slider.setAttribute("aria-valuetext",t);
      halka.setAttribute("cx",X(x));
      halka.setAttribute("cy",Y(y));
      uzak.value=isaret.has(t)?t:"";
      bul("nokta").textContent=t+" · X "+(+lag.value?"("+xTarihi(t)+") ":"")+sayi(x)+" · Y "+sayi(y)+
        " · En küçük kareler artığı "+sayi(y-uyum(x))+" · Theil–Sen artığı "+sayi(y-sen(x))+
        (isaret.has(t)?" · İşaretli":"");
    }
    slider.max=dizi.length-1;
    slider.oninput=()=>sec(+slider.value);
    g.onclick=e=>{
      const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.getScreenCTM().inverse());
      const uzaklik=([,x,y])=>Math.hypot(X(x)-p.x,Y(y)-p.y);
      sec(dizi.reduce((k,r,i)=>uzaklik(r)<uzaklik(dizi[k])?i:k,0));
    };
    sec(dizi.length-1);
  }
  const kutu=bul("kontroller"), durum=bul("model-durum"), indirBtn=bul("model-indir");
  let secimler=[], ekIstek;
  const depo=new Map();
  function kontrolMenuleri() {
    const aday=secenekler.filter(s=>s.siklik===cifti[0].siklik && !cifti.some(t=>t.id===s.id));
    secimler=secimler.filter(k=>aday.some(s=>s.id===k));
    kutu.replaceChildren();
    for (let i=0;i<Math.min(3,aday.length,secimler.length+1);i++) {
      const label=document.createElement("label"), menu=document.createElement("select");
      label.htmlFor=menu.id="vk-kontrol-"+i;
      label.textContent="Kontrol göstergesi "+(i+1);
      menu.add(new Option(secimler[i]?"Bu kontrolü kaldır":"Gösterge ekle…",""));
      for (const s of aday) if (!secimler.includes(s.id) || secimler[i]===s.id) {
        menu.add(new Option(s.baslik+" · "+s.kaynak,s.id));
      }
      menu.value=secimler[i]||"";
      menu.onchange=()=>{
        if (menu.value) secimler[i]=menu.value;
        else secimler.splice(i,1);
        kontrolMenuleri();
        kutu.querySelectorAll("select")[i].focus();
        cokluGoster();
      };
      kutu.append(label,menu);
    }
  }
  let ileriBekliyor=false, varBekliyor=false, kontrolBekliyor=false, vecmBekliyor=false;
  function indirDurum() {
    indirBtn.disabled=ileriBekliyor || varBekliyor || kontrolBekliyor || vecmBekliyor;
  }
  function sistemGoster(id,t,satir,uygun) {
    const govde=bul(id+"-test"), not=bul(id+"-tani");
    govde.replaceChildren();
    if(t.hata) {not.textContent=t.hata;return;}
    const ad=id==="vecm"?["ΔX","ΔY"]:["X","Y"];
    const testler=[["Portmanteau",t.q],["JB · sistem",t.jb],
      ...t.normal.map((v,i)=>["JB · "+ad[i],v]),...t.arch.map((v,i)=>["ARCH · "+ad[i],v])];
    const ret=testler.filter(([,v])=>v && v.p<.05).map(([a])=>a);
    not.textContent=t.n+" artık · Otokorelasyon "+t.h+" gecikme · ARCH "+t.lag+" gecikme. "+
      (ret.length?"%5 eşiğinin altında kalanlar "+ret.join(", ")+". ":"Hesaplanabilen testlerde %5 eşiğinin altında p değeri yok. ")+
      (testler.some(([,v])=>!v)?"Çizgi, güvenilir biçimde hesaplanamayan testi gösterir. ":"")+
      (!uygun || t.n<50?"Sonuçları ön inceleme olarak kullanın. ":"")+
      (t.q?.p<.05 || t.arch.some(v=>v?.p<.05)?"Bağımsız veya sabit varyanslı artık varsayımı kuşkulu. Güven bantlarını temkinli yorumlayın.":"");
    for(const [ad,v] of testler) govde.append(satir(ad,v?sayi(+v.deger.toPrecision(4)):"—",v?v.sd:"—",
      !v?"—":v.p<.0001?"<0,0001":sayi(+v.p.toPrecision(4))));
  }
  function johansenGoster(j,satir) {
    const not=bul("joh-not"), g=bul("joh-test"), tablo=bul("vecm");
    g.replaceChildren();
    tablo.replaceChildren();
    g.closest("table").hidden=!!j.hata;
    bul("vecm-panel").hidden=!j.vecm;
    if(j.hata) {not.textContent=j.hata;return;}
    for(let i=0;i<2;i++) {
      const ad=i?"r ≤ 1":"r = 0";
      for(const [tur,s,k] of [["İz",j.iz,j.izK],["Maks.",j.lm,j.maxK]])
        g.append(satir(ad+" · "+tur,sayi(s[i]),sayi(k[i]),s[i]>k[i]?"Ret":"Ret yok"));
    }
    const sonuc=j.izR!==j.maxR?"Testler ayrışıyor. Gecikme ve dönem duyarlılığını inceleyin.":
      j.izR===0?"Eşbütünleşme için yeterli kanıt yok.":
      j.izR===2?"Tam sıra bulundu. Düzeylerin durağanlığını yeniden inceleyin.":
      "İki test de tek bir uzun dönem ilişkisini destekliyor.";
    not.textContent=j.n+" gözlem · İz derecesi "+j.izR+" · Maksimum özdeğer derecesi "+j.maxR+". "+sonuc+
      (j.n<50?" Küçük örneklemde kritik değerler yaklaşık sonuç verir.":"");
    if(!j.vecm) return;
    const {beta:[x,y],katsayi:[a,b],i1}=j.vecm;
    bul("vecm-beta").textContent="Denge hatası = "+sayi(x)+" × X(t−1) "+(y<0?"− ":"+ ")+sayi(Math.abs(y))+" × Y(t−1). "+
      (i1?"I(1) ön kontrolü destekleyici.":"I(1) varsayımı tüm serilerde desteklenmedi. Katsayılar keşif amaçlıdır.");
    tablo.replaceChildren(...a.beta.map((v,i)=>satir(i===0?"Denge hatası":i===1?"Sabit":
      (i%2?"ΔY":"ΔX")+" (t−"+Math.floor(i/2)+")",sayi(v),sayi(b.beta[i]))));
  }
  function vecmGoster(d,v,satir) {
    const m=v.johansen.dinamik, not=bul("vecm-bilgi"), btn=bul("vecm-boot");
    bul("vecm-grafik").hidden=!!m.hata;
    not.textContent=m.hata||"Tek ortak eğilim · Başlangıçta bir standart sapmalık şok.";
    if(m.hata) return;
    const sec=bul("vecm-sec");
    btn.disabled=false;
    sec.onchange=()=>{
      const [j,k]=sec.value.split("-").map(Number);
      const bant=m.bootstrap?.genel?.[j].map(r=>r[k])||[];
      donusCiz(m.genel[j].map(r=>r[k]),"vecm",bant);
      bul("vecm-baslik").textContent=(k?"Y":"X")+" tahmin hatası varyans payları (%)";
      bul("vecm-pay").replaceChildren(...m.genelPay.map((r,h)=>{
        const x=Math.round(10000*r[k])/100;
        return satir(h+1,sayi(x),sayi(100-x));
      }));
    };
    btn.onclick=async()=>{
      btn.disabled=vecmBekliyor=true;
      indirDurum();
      try {
        const it=varOrnekle(d,m,true);
        let adim;
        do {
          const bas=performance.now();
          do {adim=it.next();} while(!adim.done && performance.now()-bas<20);
          if(!adim.done) {
            not.textContent="VECM bootstrap · "+(adim.value+1)+" / 399";
            await new Promise(r=>setTimeout(r,0));
            if(rapor?.sonuc?.varModel!==v) return;
          }
        } while(!adim.done);
        m.bootstrap=adim.value;
        rapor.vecmBootstrap=true;
        not.textContent=m.bootstrap.hata||m.bootstrap.adet+" geçerli tekrar · Noktasal %95 güven aralığı";
        sec.onchange();
      } finally {
        if(rapor?.sonuc?.varModel===v) {
          vecmBekliyor=false;
          indirDurum();
        }
      }
    };
    sec.onchange();
  }
  function varGoster() {
    ileriBekliyor=false;
    rapor.ileriSecimler=[];
    varBekliyor=vecmBekliyor=rapor.vecmBootstrap=false;
    indirDurum();
    const d=rapor.sonuc;
    rapor.bootstrap=false;
    rapor.varSecim=bul("var-p").value;
    const v=d.varModel=varSec(d,rapor.varSecim,rapor.gecikme);
    const p=rapor.varP=v.p??null;
    const not=bul("var-not");
    bul("var-panel").hidden=!!v.hata;
    if(v.hata) {not.textContent=v.hata;return;}
    const uygun=d.duraganlik.seriler.every(s=>s.durum==="Durağanlık destekleniyor");
    not.textContent="VAR("+p+") · "+v.n+" gözlem · F("+p+", "+v.sd+") · "+
      (v.kararli?"Kararlı sistem. ":"Kararlılık koşulu sağlanmadı. Etki-tepki çizilmedi. ")+
      (uygun?"":"Her iki seri için durağanlık desteği sağlanamadı. ")+
      (uygun && v.kararli?"":"Test sonuçları yalnızca keşif amaçlıdır.");
    function satir(ad,...hucreler) {
      const tr=document.createElement("tr"), th=document.createElement("th");
      th.scope="row";
      th.textContent=ad;
      tr.append(th);
      for(const metin of hucreler) tr.insertCell().textContent=metin;
      return tr;
    }
    v.johansen=johansen(d,p,rapor.fark);
    sistemTestleri(d,v);
    sistemGoster("var",v.tani,satir,v.kararli && uygun);
    johansenGoster(v.johansen,satir);
    if(v.johansen.vecm) {
      v.johansen.dinamik=vecmTepki(d,v.johansen);
      sistemGoster("vecm",v.johansen.tani,satir,v.johansen.vecm.i1 && !v.johansen.dinamik.hata);
      vecmGoster(d,v,satir);
    }
    v.ileri=ileriModel(d,v,rapor.varSecim,rapor.fark);
    ileriGoster(d,v,satir);
    bul("var-ortak").textContent=v.ortak+" ortak gözlemde karşılaştırma · seçilen gecikme "+p;
    bul("var-puan").replaceChildren(...v.puan.map(m=>satir(m.p,sayi(m.aic),sayi(m.bic))));
    bul("granger").replaceChildren(...[1,0].map(j=>{
      const {f,olasilik:q}=v.test[j];
      return satir(j?"X → Y":"Y → X",sayi(f),q<.0001?"< 0,0001":sayi(q),
        !uygun || !v.kararli?"Ön inceleme":q<.05?"Ek bilgi var":"Kanıt yetersiz");
    }));
    bul("var-beta").replaceChildren(...v.B[0].map((b,i)=>satir(i?(i%2?"X":"Y")+" (t−"+Math.ceil(i/2)+")":"Sabit",sayi(b),sayi(v.B[1][i]))));
    bul("var-grafik").hidden=!v.tepki;
    if(!v.tepki) return;
    const sec=bul("var-sec"), tur=bul("var-tur"), bilgi=bul("var-bilgi"), sira=bul("var-sira");
    tur.value="delta";
    tur.disabled=false;
    sira.value="genel";
    bul("var-sonuclar").hidden=false;
    tur.onchange=async()=>{
      if(tur.value!=="delta" && !v.bootstrap) {
        tur.disabled=varBekliyor=true;
        indirDurum();
        bul("var-sonuclar").hidden=true;
        const it=varOrnekle(d,v);
        let adim;
        do {
          const bas=performance.now();
          do {adim=it.next();} while(!adim.done && performance.now()-bas<20);
          if(!adim.done) {
            bilgi.textContent="Bootstrap hesaplanıyor · "+(adim.value+1)+" / 399";
            await new Promise(r=>setTimeout(r,0));
            if(rapor?.sonuc?.varModel!==v) return;
          }
        } while(!adim.done);
        v.bootstrap=adim.value;
        rapor.bootstrap=true;
        tur.disabled=varBekliyor=false;
        indirDurum();
        bul("var-sonuclar").hidden=false;
        if(v.bootstrap.hata) tur.value="delta";
      }
      sira.value=tur.value==="genel"?"genel":sira.value;
      sec.onchange();
    };
    sec.onchange=()=>{
      const [j,k]=sec.value.split("-").map(Number);
      const genel=tur.value==="genel", boot=tur.value!=="delta";
      const tepkiler=genel?v.genel:v.tepki;
      const bant=boot?v.bootstrap[tur.value]:v.bant;
      bilgi.textContent=(genel?"Bir standart sapmalık şok, eşzamanlı hata ilişkisini içerir. ":"Birim şokta diğer denklem hatası sıfırdır. ")+
        (boot?v.bootstrap.adet+" geçerli tekrarla %95 bootstrap aralığı. ":"%95 delta aralığı. ")+(v.bootstrap?.hata||"");
      donusCiz(tepkiler[j].map(r=>r[k]),true,bant[j].map(r=>r[k]));
      sira.onchange=()=>{
        bul("pay-baslik").textContent=(k?"Y":"X")+" tahmin hatası varyansının kaynakları (%)";
        const pay=sira.value==="genel"?v.genelPay:v.pay[+sira.value];
        bul("var-pay").replaceChildren(...pay.map((r,h)=>{
          const x=Math.round(10000*r[k])/100;
          return satir(h+1,sayi(x),sayi(100-x));
        }));
      };
      sira.onchange();
      bul("var-yol").replaceChildren(...tepkiler[j].map(([x,y],i)=>satir(i,sayi(x),sayi(y))));
    };
    sec.onchange();
  }
  bul("var-p").onchange=varGoster;
  function ileriGoster(d,v,satir) {
    const f=v.ileri, s=f.sinama, son=d.dizi.at(-1);
    const seri=bul("ileri-seri"), model=bul("ileri-model");
    const yontem=bul("ileri-bant"), bilgi=bul("ileri-bilgi");
    const derece=bul("ileri-derece"), ozet=bul("ileri-derece-not");
    derece.value="iz";
    derece.onchange=goster;
    yontem.value="normal";
    yontem.disabled=false;
    yontem.onchange=async()=>{
      const tur=yontem.value;
      if(tur==="normal" || rapor.ileriSecimler.includes(tur)) return goster();
      bul("ileri-derece-alan").hidden=true;
      bul("ileri-dagilim").hidden=true;
      yontem.disabled=ileriBekliyor=true;
      indirDurum();
      try {
        const it=ileriOrnekle(d,v,tur==="boot"?null:tur);
        let adim, adet=0;
        do {
          const bas=performance.now();
          do {
            adim=it.next();
            if(!adim.done) adet++;
          } while(!adim.done && performance.now()-bas<16);
          if(!adim.done) {
            bilgi.textContent="Bootstrap · "+adet+" / "+(f.var && f.vecm?798:399);
            await new Promise(r=>setTimeout(r,0));
            if(rapor?.sonuc?.varModel!==v) return;
          }
        } while(!adim.done);
        f[tur==="boot"?"bootstrap":tur]=adim.value;
        rapor.ileriSecimler.push(tur);
      } finally {
        if(rapor?.sonuc?.varModel===v) {
          yontem.disabled=ileriBekliyor=false;
          indirDurum();
          goster();
        }
      }
    };
    model.options[0].disabled=!f.var;
    model.options[1].disabled=!f.vecm;
    if(!f[model.value]) model.value=f.var?"var":"vecm";
    bul("ileri-yol").hidden=!f.var && !f.vecm;
    function goster() {
      const k=+seri.value, yol=f[model.value], ilk=son[k+1];
      bul("ileri-not").textContent="Son gözlem "+son[0]+" · "+(rapor.fark?"Birinci fark tahmini. ":"Düzey tahmini. ")+
        (!v.kararli?"VAR kararsız. Uzun ufukta tahminler hızla sapabilir. ":"")+
        (!f.vecm?"Geçerli bir derece bir VECM yok. ":!v.johansen.vecm.i1?"I(1) desteği sınırlı. VECM keşif amaçlıdır. ":"")+
        (!f.var?"VAR tahmini hesaplanamadı.":"");
      if(yol) {
        const b=f[yontem.value==="boot"?"bootstrap":yontem.value]?.[model.value];
        bul("ileri-derece-alan").hidden=!b?.dereceler;
        const sabit=b?.dereceler && derece.value==="sabit";
        const bant=sabit?b.sabitBant:b?.bant;
        ozet.textContent=b?.dereceler?"Johansen iz testi · "+b.dereceler.map((x,i)=>"r = "+i+" → "+x).join(" · ")+
          ". İz ve maksimum özdeğer testleri "+b.adet+" tekrarın "+b.ayrisan+" tanesinde ayrıştı.":"";
        const dagilim=bul("ileri-dagilim");
        dagilim.hidden=!b?.gecikmeler;
        dagilim.textContent=b?.gecikmeler?b.olcut.toUpperCase()+" · Gecikme seçimi · "+
          b.gecikmeler.map((adet,i)=>(i+1)+" dönem (%"+sayi(100*adet/b.adet)+")").join(" · ")+
          (b.destek===undefined?"":". İki Johansen testi "+b.adet+" tekrarın "+b.destek+" tanesinde derece biri birlikte destekledi."):"";
        if(!ileriBekliyor) bilgi.textContent=b?(b.hata?b.hata+" Sabit katsayılı aralık gösteriliyor.":
          "Bootstrap · "+b.adet+" geçerli tekrar · Noktasal %95 tahmin aralığı"):"Sabit katsayılar · Normal yenilikler";
        const r=[[ilk,ilk,ilk],...yol.map((a,h)=>bant?[a[k][0],...bant[h][k]]:a[k])];
        donusCiz(r.map(a=>a[0]),"ileri",r.map(a=>a.slice(1)),son[0]);
        bul("ileri-tablo").replaceChildren(...r.slice(1).map((a,i)=>satir(ileriDonem(son[0],i+1),...a.map(sayi))));
      }
      const n=s.kayit.length;
      bul("ileri-kiyas").textContent=n?"Tüm tarihler · "+s.kayit[0].t+" – "+s.kayit.at(-1).t+" · Ortak tahmin sayısı "+s.ortak+
        (s.ortak?"":" · VECM ile kıyas yapılamadı."):"Örneklem dışı sınama için daha uzun bir dönem seçin.";
      const tablo=bul("ileri-puan");
      tablo.closest("table").hidden=!n;
      const grup=(puan,adet,ad)=>puan.map((a,i)=>satir(ad+" · "+["Son değer","VAR","VECM"][i],adet,...a[k].map(sayi)));
      tablo.replaceChildren(...grup(s.tum,n,"Tümü"),...grup(s.es,s.ortak,"Ortak"));
    }
    seri.onchange=model.onchange=goster;
    goster();
  }
  function donusCiz(yol,tepki=false,bant=[],son) {
    const on=son?"ileri-":tepki==="vecm"?"vecm-":"var-";
    const g=bul(tepki?on+"ciz":"donus"), sec=bul(tepki?on+"ufuk":"ufuk");
    g.replaceChildren();
    const alt=Math.min(son?yol[0]:0,...yol,...bant.map(r=>r[0])), ust=Math.max(...yol,...bant.map(r=>r[1]));
    const x=i=>64+27*i, y=v=>133-112*(v-alt)/((ust-alt)||1);
    function ekle(tag,attrs) {
      const el=document.createElementNS(g.namespaceURI,tag);
      for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
      g.append(el);
      return el;
    }
    function etiket(a,b,t,yon="middle") {
      ekle("text",{x:a,y:b,fill:"currentColor","text-anchor":yon,"font-size":14}).textContent=t;
    }
    for(const v of [alt,ust]) etiket(58,y(v)+4,sayi(+v.toPrecision(3)),"end");
    for(let i=0;i<=12;i+=3) etiket(x(i),157,i);
    if(!son) ekle("path",{d:"M64 "+y(0)+"H388",stroke:"currentColor","stroke-dasharray":"4 4"});
    if(bant.length) {
      const kenar=k=>bant.map((r,i)=>x(i)+","+y(r[k]));
      ekle("polygon",{points:kenar(0).concat(kenar(1).reverse()).join(" "),fill:"currentColor",opacity:.18});
    }
    ekle("polyline",{points:yol.map((v,i)=>x(i)+","+y(v)).join(" "),fill:"none",stroke:"currentColor","stroke-width":2});
    const nokta=ekle("circle",{r:5,fill:"currentColor"});
    sec.oninput=()=>{
      const i=+sec.value;
      nokta.setAttribute("cx",x(i));
      nokta.setAttribute("cy",y(yol[i]));
      if(son) {
        bul("ileri-oku").textContent=ileriDonem(son,i)+" · "+(i?"Tahmin ":"Gözlem ")+sayi(yol[i])+
          (i?" · %95 aralık ["+bant[i].map(sayi).join(" / ")+"]":"");
        return;
      }
      if(tepki) {
        bul(on+"oku").textContent=i+". dönem · Tepki "+sayi(yol[i])+
          (bant.length?" · %95 aralık ["+bant[i].map(sayi).join(" / ")+"]":"");
        return;
      }
      bul("donus-oku").textContent=(i?i+". dönem":"Başlangıç")+" · Sapma "+sayi(yol[i])+
        (yol[i]<0?" · Dengenin diğer tarafında":Math.abs(yol[i])>100?" · Başlangıçtan daha büyük":"");
    };
    g.onclick=e=>{
      const a=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.getScreenCTM().inverse()).x;
      sec.value=Math.round((a-64)/27);
      sec.oninput();
    };
    sec.oninput();
  }
  function dengeGoster(t) {
    rapor.ecmP=rapor.ecmSecim=null;
    bul("dinamik").hidden=true;
    const tablo=bul("ecm"), not=bul("denge-not"), yorum=bul("ecm-yorum");
    tablo.replaceChildren();
    tablo.closest("table").hidden=!t.ecm;
    yorum.textContent="";
    if(t.hata) {
      not.textContent=t.hata;
      return;
    }
    const ret=t.tau<t.kritik;
    not.textContent=t.n+" dönem · Engle–Granger τ = "+sayi(t.tau)+" · %5 sınırı "+sayi(t.kritik)+". "+
      (ret?"Eşbütünleşme yokluğu reddedildi. ":"Eşbütünleşme yokluğu reddedilemedi. ECM gösterilmedi. ")+
      (t.i1?"Düzey ve ilk fark testleri I(1) varsayımını destekliyor.":
        "I(1) varsayımı tüm seriler için doğrulanamadı. Sonuçlar keşif amaçlıdır.");
    if(!t.ecm) {
      if(ret) yorum.textContent="Kısa dönem modeli tekil veya tam uyumlu. Katsayılar gösterilemiyor.";
      return;
    }
    const k=t.ecm.beta.length, sec=bul("ecm-p"), aday=t.kiyas;
    const goster=m=>{
      const p=m.p||0;
      rapor.ecmP=p;
      rapor.ecmSecim=m;
      yorum.textContent=(t.n-1-p)+" değişim · Düzeltme katsayısı "+sayi(m.beta[1])+
        ". "+(p?"Dengeye dönüşü gecikmeli değişimler de belirler.":"Gecikmeli ΔY terimi yok.");
      tablo.replaceChildren(...m.beta.map((v,j)=>{
        const tr=document.createElement("tr"), th=document.createElement("th");
        th.scope="row";
        th.textContent=j>=k?"ΔY (t−"+(j-k+1)+")":["Sabit","Artık (t−1)","ΔX","ΔK1","ΔK2","ΔK3"][j];
        tr.append(th);
        tr.insertCell().textContent=sayi(v);
        tr.insertCell().textContent=sayi(m.sh[j]);
        return tr;
      }));
      if(m.yol) donusCiz(m.yol);
    };
    if(!aday) return goster(t.ecm);
    bul("dinamik").hidden=false;
    bul("ecm-olcut").textContent=aday.n+" ortak değişimde en düşük BIC için "+aday.bic+
      ", en düşük AIC için "+aday.aic+" gecikme seçildi.";
    sec.replaceChildren(...aday.modeller.map(m=>new Option(m.p+" gecikme"+(m.p===aday.bic?" · BIC":"")+(m.p===aday.aic?" · AIC":""),m.p)));
    sec.value=aday.bic;
    bul("puanlar").replaceChildren(...aday.modeller.map(m=>{
      const tr=document.createElement("tr");
      for(const v of [m.p,m.aic,m.bic]) tr.insertCell().textContent=sayi(v);
      return tr;
    }));
    sec.onchange=()=>goster(aday.modeller.find(m=>m.p===+sec.value));
    sec.onchange();
  }
  function duraganlikGoster(d) {
    const tablo=bul("birim-kok"), not=bul("duraganlik-not");
    tablo.replaceChildren();
    tablo.closest("table").hidden=!!d.hata;
    if(d.hata) {
      not.textContent="Sahte regresyon riski değerlendirilemedi. "+d.hata;
      return;
    }
    const belirsiz=d.seriler.some(s=>s.durum!=="Durağanlık destekleniyor");
    not.textContent=(d.risk?"Sahte regresyon riski yüksek. Y ve en az bir açıklayıcı seri için iki test de durağanlık aleyhine. ":
      belirsiz?"Durağanlık tüm serilerde desteklenmiyor. Yüksek R² tek başına güvenilir bir ilişki göstermez. ":
      "Her iki test de tüm serilerde durağanlığı destekliyor. Bu sonuç nedensellik göstermez. ")+
      (belirsiz && !rapor.fark?"İlk farklarla karşılaştırın. ":"")+
      (rapor.fark?"İlk farklar":"Düzeyler")+" · "+d.n+" ortak dönem · ADF sınırı "+sayi(d.kritik)+" · KPSS bandı "+d.bant+"."+
      (d.n<30?" Kısa örneklemde sonuçlar yalnızca ön inceleme içindir.":"");
    tablo.replaceChildren(...d.seriler.map((s,i)=>{
      const tr=document.createElement("tr"), th=document.createElement("th");
      th.scope="row";
      th.textContent=i===0?"X":i===1?"Y":"K"+(i-1);
      tr.append(th);
      for(const v of [s.adf,s.kpss]) tr.insertCell().textContent=v===null?"—":sayi(+v.toPrecision(4));
      tr.insertCell().textContent=s.durum;
      return tr;
    }));
  }
  function hacGoster({hac,kesinti}) {
    const sec=bul("hac"), once=sec.value;
    sec.disabled=!hac;
    sec.replaceChildren(new Option(hac?"Otomatik · "+hac.otomatik:"Hesaplanamadı","auto"));
    if(hac) {
      hac.bantlar.forEach((_,i)=>sec.add(new Option(String(i),String(i))));
      if(once && hac.bantlar[once]) sec.value=once;
    }
    sec.onchange=()=>{
      const l=hac?(sec.value==="auto"?hac.otomatik:+sec.value):null;
      rapor.hacBant=l;
      rapor.hacHatalar=hac?hac.bantlar[l]:null;
      Array.from(bul("sh").rows).forEach((tr,i)=>{
        tr.cells[3].textContent=hac?sayi(rapor.hacHatalar[i]):"—";
      });
      bul("hac-not").textContent=hac?
        "HAC · "+l+" gecikme. "+(l?"Bartlett ağırlıklarıyla değişen varyans ve seri bağımlılığı hesaba katılır.":"Sıfır gecikme HC1’e eşdeğerdir.")+" Katsayılar değişmez.":
        kesinti?"HAC için kesintisiz dönemler seçin.":"Tam uyumda HAC gösterilmez.";
    };
    sec.onchange();
  }
  function etkiGoster(m,secici) {
    const {gozlemler:r,etki}=m.tani, esik=4/m.n;
    const g=bul("cook"), liste=bul("etki-sec");
    const d=i=>etki[i]?.cook??-1;
    const sirali=r.map((_,i)=>i).sort((a,b)=>d(b)-d(a));
    const say=sirali.filter(i=>d(i)>esik).length;
    const yok=d(sirali[0])<0;
    bul("etki-panel").hidden=yok;
    bul("cook-ozet").textContent=yok?"Bu modelde Cook uzaklığı tanımsız.":
      say+" gözlem inceleme eşiğini ("+sayi(esik)+") aşıyor. En yüksek değer "+r[sirali[0]][0]+" döneminde.";
    g.replaceChildren();
    liste.replaceChildren();
    if(yok) return ()=>{};
    secici.value=sirali[0];
    for(const i of sirali) liste.add(new Option(r[i][0]+" · "+(etki[i]?sayi(d(i)):"Tanımsız"),String(i)));
    const bas=sira(r[0][0]), ust=Math.max(esik,d(sirali[0]));
    const x=i=>76+300*(sira(r[i][0])-bas)/(sira(r.at(-1)[0])-bas);
    const y=v=>131-107*v/ust;
    function ekle(tag,attrs) {
      const el=document.createElementNS(g.namespaceURI,tag);
      for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
      g.append(el);
      return el;
    }
    for(const v of [0,ust]) ekle("text",{x:68,y:y(v)+5,"text-anchor":"end",fill:"currentColor","font-size":13}).textContent=+v.toPrecision(3);
    for(const i of [0,r.length-1]) ekle("text",{x:x(i),y:154,"text-anchor":"middle",fill:"currentColor","font-size":14}).textContent=r[i][0];
    ekle("path",{d:"M76 131H376",stroke:"currentColor",opacity:.4});
    etki.forEach((a,i)=>{
      if(!a) return;
      const renk=a.cook>esik?"currentColor":"var(--accent, #5685c2)";
      ekle("line",{x1:x(i),x2:x(i),y1:131,y2:y(a.cook),stroke:renk,"stroke-width":2});
      ekle("circle",{cx:x(i),cy:y(a.cook),r:3,fill:renk});
    });
    ekle("path",{d:"M76 "+y(esik)+"H376",stroke:"currentColor","stroke-dasharray":"4 4"});
    const halka=ekle("circle",{r:7,fill:"none",stroke:"currentColor","stroke-width":2});
    liste.onchange=()=>{secici.value=liste.value;secici.oninput();};
    g.onclick=e=>{
      const px=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.getScreenCTM().inverse()).x;
      liste.value=sirali.reduce((a,b)=>Math.abs(x(a)-px)<Math.abs(x(b)-px)?a:b);
      liste.onchange();
    };
    const beta=[m.sabit,...m.katsayilar.map(k=>k.egim)];
    return i=>{
      liste.value=i;
      const a=etki[i];
      halka.setAttribute("cx",x(i));
      halka.setAttribute("cy",a?y(a.cook):-20);
      bul("etki-oku").textContent=r[i][0]+(a?" · Cook D "+sayi(a.cook)+" · Standartlaştırılmış artık "+sayi(a.standart)+
        " · Kaldıraç "+sayi(r[i][3])+(a.cook>esik?" · Eşik üzerinde.":" · Eşik aşılmadı."):" · Kaldıraç 1’e çok yakın. Gözlem çıkarıldığında model tekil.");
      bul("silme").replaceChildren(...beta.map((b,j)=>{
        const tr=document.createElement("tr"), th=document.createElement("th");
        th.scope="row";
        th.textContent=bul("sh").rows[j].cells[0].textContent;
        tr.append(th);
        for(const v of [b,a?b+a.degisim[j]:null,a?a.degisim[j]:null]) tr.insertCell().textContent=v===null?"—":sayi(+v.toPrecision(4));
        return tr;
      }));
    };
  }
  function taniGoster(m) {
    const {df,tam,kesinti,gozlemler,hatalar,dw,dwP,bp}=m.tani;
    const yaz=x=>x===null?"—":sayi(x);
    const olasilik=x=>x<.0001?"p < 0,0001":"p = "+sayi(x);
    bul("dw").textContent=kesinti?"Durbin–Watson hesaplanmadı. Dönem dizisinde boşluk var.":
      dw===null?"Durbin–Watson tam uyumda tanımsızdır.":
      "Durbin–Watson d = "+yaz(dw)+(dwP===null?" · Benzetim için serbestlik derecesi yetersiz.":" · Yaklaşık "+olasilik(dwP));
    bul("bp").textContent=bp ?
      "Breusch–Pagan LM = "+yaz(bp.lm)+" · "+olasilik(bp.p)+" · sd = "+bp.df+
      ". Koenker LM = "+yaz(bp.koenker)+" · "+olasilik(bp.koenkerP)+".":
      "Artık karelerinde yeterli değişim yok. Varyans testleri hesaplanmadı.";
    bul("sh").replaceChildren(...hatalar.map((v,i)=>{
      const tr=document.createElement("tr"), th=document.createElement("th");
      th.scope="row";
      th.textContent=i===0?"Sabit":i===1?"X":"Kontrol "+(i-1);
      tr.append(th);
      tr.insertCell().textContent=yaz(v.klasik);
      tr.insertCell().textContent=yaz(v.hc3);
      tr.insertCell();
      return tr;
    }));
    bul("sh-not").textContent="Artık serbestlik derecesi "+df+". "+
      (tam?"Tam uyumda belirsizlik tahminleri gösterilmez.":
      hatalar[0].hc3===null?"Kaldıraç 1’e çok yakın olduğu için HC3 hesaplanamadı.":
      "HC3 değişen varyansa karşı düzeltme yapar. Zaman bağımlılığını gidermez.");
    const g=bul("artik"), mod=bul("artik-tip"), secici=bul("artik-sec");
    secici.max=gozlemler.length-1;
    hacGoster(m.tani);
    const etkiSec=etkiGoster(m,secici);
    function ciz() {
      g.replaceChildren();
      const zaman=mod.value==="zaman";
      const yatay=r=>zaman?sira(r[0]):r[1];
      const xs=gozlemler.map(yatay), a=Math.min(...xs), b=Math.max(...xs);
      const boy=Math.max(...gozlemler.map(r=>Math.abs(r[2])));
      const X=r=>b===a?220:80+282*(yatay(r)-a)/(b-a);
      const Y=r=>110-86*r[2]/(boy||1);
      const ekle=(tag,attr)=>{
        const el=document.createElementNS(g.namespaceURI,tag);
        for (const [k,v] of Object.entries(attr)) el.setAttribute(k,v);
        g.append(el);
        return el;
      };
      const yazi=(x,y,t,yon="middle")=>{
        ekle("text",{x,y,fill:"currentColor","font-size":14,"text-anchor":yon}).textContent=t;
      };
      const kisa=x=>x.toLocaleString("tr-TR",{maximumSignificantDigits:3,notation:Math.abs(x)>9999 || (x && Math.abs(x)<.001)?"scientific":"standard"});
      for (const f of boy?[-1,0,1]:[0]) {
        const y=110-86*f;
        ekle("line",{x1:76,x2:376,y1:y,y2:y,stroke:f?"var(--dv-grid)":"currentColor","stroke-dasharray":f?"none":"4 4"});
        yazi(70,y+5,kisa(f*boy),"end");
      }
      if (a===b) yazi(220,220,kisa(a));
      else {
        yazi(80,220,zaman?gozlemler[0][0]:kisa(a));
        yazi(362,220,zaman?gozlemler.at(-1)[0]:kisa(b));
      }
      if (zaman) {
        const yol=gozlemler.map((r,i)=>(i && xs[i]-xs[i-1]===1?"L":"M")+X(r)+" "+Y(r)).join(" ");
        ekle("path",{d:yol,fill:"none",stroke:"var(--dv-1)","stroke-width":1.5});
      }
      for (const r of gozlemler) ekle("circle",{cx:X(r),cy:Y(r),r:3.6,fill:"var(--dv-1)"});
      const halka=ekle("circle",{r:7,stroke:"currentColor","stroke-width":2,fill:"none"});
      function sec(i) {
        const r=gozlemler[i];
        secici.value=i;
        secici.setAttribute("aria-valuetext",r[0]);
        halka.setAttribute("cx",X(r));
        halka.setAttribute("cy",Y(r));
        etkiSec(i);
        bul("artik-oku").textContent=r[0]+" · Gözlem "+sayi(r[1]+r[2])+" · Tahmin "+sayi(r[1])+
          " · Artık "+sayi(r[2])+" · Kaldıraç "+sayi(r[3]);
      }
      secici.oninput=()=>sec(+secici.value);
      g.onclick=e=>{
        const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.getScreenCTM().inverse());
        const mesafe=r=>Math.hypot(p.x-X(r),p.y-Y(r));
        sec(gozlemler.reduce((k,r,i)=>mesafe(r)<mesafe(gozlemler[k])?i:k,0));
      };
      g.setAttribute("aria-label",mod.selectedOptions[0].text);
      sec(+secici.value);
    }
    mod.onchange=ciz;
    ciz();
  }
  function karsilastirma(m,kontroller) {
    taniGoster(m);
    const x=m.katsayilar[0];
    const yaz=v=>v===null?"Tanımsız":sayi(v);
    const satir=(ad,a,b)=>{
      const tr=document.createElement("tr"), th=document.createElement("th");
      th.scope="row";
      th.textContent=ad;
      tr.append(th);
      tr.insertCell().textContent=yaz(a);
      tr.insertCell().textContent=yaz(b);
      return tr;
    };
    bul("kiyas").replaceChildren(satir("X eğimi",m.basit.egim,x.egim),
      satir("r / kısmi r",m.basit.r,x.kismi),satir("R²",m.basit.r2,m.r2));
    bul("uyum-ozet").textContent="Düzeltilmiş R² "+yaz(m.duzeltilmis)+" · Sabit terim "+yaz(m.sabit);
    const seriler=[cifti[0],...kontroller];
    bul("etkiler").replaceChildren(...m.katsayilar.map((k,i)=>{
      const sat=document.createElement("div"), ad=document.createElement("a"), p=document.createElement("p");
      ad.href=seriler[i].url;
      ad.textContent=(i?"Kontrol "+i:"X")+" · "+seriler[i].baslik+" · "+seriler[i].kaynak;
      p.textContent="Kısmi r "+yaz(k.kismi)+" · Eğim "+yaz(k.egim)+" · β "+yaz(k.beta)+" · VIF "+yaz(k.vif);
      const ns="http://www.w3.org/2000/svg", g=document.createElementNS(ns,"svg");
      g.setAttribute("width","100%");
      g.setAttribute("height","20");
      g.setAttribute("aria-hidden","true");
      function cubuk(x,w,y,h,renk) {
        const r=document.createElementNS(ns,"rect");
        for (const [a,v] of Object.entries({x:x+"%",width:w+"%",y,height:h,fill:renk})) r.setAttribute(a,v);
        g.append(r);
      }
      cubuk(0,100,9,2,"var(--dv-grid)");
      if (k.kismi!==null) cubuk(50+50*Math.min(0,k.kismi),50*Math.abs(k.kismi),5,10,"var(--dv-1)");
      cubuk(49.8,.4,0,20,"currentColor");
      sat.append(ad,g,p);
      return sat;
    }));
    const en=m.katsayilar.reduce((a,k,i)=>k.vif>m.katsayilar[a].vif?i:a,0);
    bul("vif").textContent="En yüksek VIF "+yaz(m.katsayilar[en].vif)+" ("+seriler[en].baslik+"). "+
      (m.katsayilar[en].vif>=5?"Katsayıların duyarlılığını görmek için bir kontrolü çıkarıp tekrar karşılaştırın.":"");
    bul("coklu").hidden=false;
  }
  async function cokluGoster() {
    ekIstek?.abort();
    bul("coklu").hidden=bul("model-tekrar").hidden=true;
    if (!rapor) return;
    duraganlikGoster(rapor.sonuc.duraganlik);
    dengeGoster(rapor.sonuc.denge);
    delete rapor.kontroller;
    delete rapor.hacBant;
    delete rapor.hacHatalar;
    delete rapor.sonuc.coklu;
    kontrolBekliyor=false;
    indirDurum();
    indirBtn.textContent="İki göstergeli analizi indir (JSON)";
    durum.textContent="";
    if (!secimler.length) return;
    const istek=ekIstek=new AbortController();
    const sure=setTimeout(()=>istek.abort(),15000);
    kontrolBekliyor=true;
    indirDurum();
    durum.textContent="Ortak dönemler hesaplanıyor…";
    try {
      const kontroller=await Promise.all(secimler.map(async id=>{
        if (!depo.has(id)) {
          const seri=await seriOku(secenekler.find(s=>s.id===id),istek.signal);
          if (!istek.signal.aborted) depo.set(id,seri);
        }
        return depo.get(id);
      }));
      if (istek!==ekIstek || !rapor) return;
      const m=coklu(rapor.sonuc.dizi,kontroller,rapor.gecikme,rapor.fark);
      durum.textContent=m.n+" ortak gözlem · "+(rapor.sonuc.n-m.n)+" eksik dönem dışarıda. ";
      if (m.hata) {
        durum.textContent+=m.hata;
        return;
      }
      durum.textContent+=m.donemler[0]+" – "+m.donemler.at(-1);
      karsilastirma(m,kontroller);
      duraganlikGoster(m.duraganlik);
      dengeGoster(m.denge);
      rapor.kontroller=kontroller;
      rapor.sonuc.coklu=m;
      indirBtn.textContent="İki modeli indir (JSON)";
    } catch {
      if (istek!==ekIstek) return;
      istek.abort();
      durum.textContent="Ek göstergeler doğrulanamadı. İki göstergeli sonuçlar kullanılabilir.";
      bul("model-tekrar").hidden=false;
    } finally {
      clearTimeout(sure);
      if (istek===ekIstek) {kontrolBekliyor=false;indirDurum();}
    }
  }
  bul("model-tekrar").onclick=cokluGoster;
  bul("model-indir").onclick=()=>{
    if (rapor) indir(rapor,"iliski-"+rapor.ilk+"_"+rapor.son+".json");
  };
  const ac = bul("ac");
  ac.hidden = false;
  ac.onclick = async () => {
    ac.disabled = true;
    ac.textContent = "Göstergeler yükleniyor…";
    try { await katalog(); }
    catch {
      ac.disabled = false;
      ac.textContent = "Veri yüklenemedi, yeniden dene";
      return;
    }
    kaynak.replaceChildren(new Option("Tüm kurumlar (" + dosya.seriler.length + " gösterge)",""));
    for (const k of new Set(dosya.seriler.map(x=>x.kaynak))) kaynak.add(new Option(k,k));
    listele();
    ac.hidden = true;
    bul("panel").hidden = false;
    kaynak.focus();
  };
}
