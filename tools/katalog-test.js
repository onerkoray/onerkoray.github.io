"use strict";
const assert = require("node:assert/strict");
const hesapla = require("../yayinlar/katalog.js");
const veri = require("../grafikler/emsal-verisi.js");
const toplamlar = veri.kural.toplamlar;
let sayi = 0;
for (const seri of veri.seriler) {
  const girdi = {seri,toplamlar};
  const {tum} = hesapla(girdi);
  assert.ok(Math.abs(tum.medyan-seri.son.api.medyan)<1e-7,seri.id);
  assert.equal(tum.n,seri.son.api.toplam-1);
  assert.throws(()=>hesapla({...girdi,haric:"TUR"}));
  if (tum.n<=2) continue;
  for (const {kod,deger} of seri.son.ulkeler) {
    if (kod==="TUR" || toplamlar.includes(kod)) continue;
    const {secim} = hesapla({...girdi,haric:kod});
    assert.equal(secim.n,tum.n-1);
    assert.ok(Math.abs(secim.ortalama*secim.n + deger - tum.ortalama*tum.n)<1e-6);
    sayi++;
  }
}
const seri = { son:{ulkeler:["TUR","A","B","C","EUU"].map((kod,i)=>({kod,deger:[0,-5,1,4,200][i]}))} };
const sonuc = hesapla({seri,haric:"C",toplamlar:["EUU"]});
assert.deepEqual(sonuc.secim,{n:2,medyan:-2,ortalama:-2,fark:2});
assert.equal(sonuc.tum.medyan,1);
console.log(veri.seriler.length,"gösterge,",sayi,"duyarlılık hesabı geçti.");

const { karsilastir } = hesapla;
let adet = 0;
for (const s of veri.seriler) {
  const d = require("../yayinlar/donem/"+s.id+".json");
  assert.equal(d.surum,veri.sha256);
  assert.equal(d.id,s.id);
  assert.equal(d.satirlar.at(-1)[0],s.son.donem);
  if (d.satirlar.length>1) {
    const sonuc = karsilastir(d);
    if (sonuc) {
      assert.equal(sonuc.dizi.length,d.satirlar.length);
      const {alt,medyan,ust,ulkeler} = hesapla.dagilim(d,sonuc.ortak);
      assert.ok(alt<=medyan && medyan<=ust);
      assert.equal(ulkeler.length,sonuc.ortak.length+1);
      assert.equal(ulkeler.find(x=>x.kod==="TUR").delta,sonuc.degisim[0]);
    }
  }
  for (const u of s.son.ulkeler) {
    if (!toplamlar.includes(u.kod)) assert.equal(d.satirlar.at(-1)[u.kod==="TUR"?1:d.kodlar.indexOf(u.kod)+2],u.deger);
  }
  for (const r of d.satirlar) {
    assert.equal(r.length,d.kodlar.length+2);
    assert.ok(Number.isFinite(r[1]) && r.slice(2).filter(Number.isFinite).length>=2);
    adet++;
  }
}
const kesit = {kodlar:["A","B","C","D"],satirlar:[
  ["2020",0,-2,4,5,null],["2021",1,null,7,4,0],["2023",3,6,8,9,0]]};
const k = karsilastir(kesit);
assert.deepEqual(k.ortak,["A","B","C"]);
assert.equal(k.dizi[1][2],null);
assert.equal(k.degisim[3],-1);
const dag = hesapla.dagilim(kesit,k.ortak);
assert.deepEqual([dag.alt,dag.medyan,dag.ust],[4,4,6]);
assert.deepEqual(dag.ulkeler.map(x=>x.kod),["A","B","C","TUR"]);
const iki = hesapla.dagilim(kesit,["A","B"]);
assert.deepEqual([iki.alt,iki.medyan,iki.ust],[5,6,7]);
assert.equal(karsilastir({...kesit,haric:"C"}).dizi[0][2],1);
assert.equal(karsilastir({...kesit,haric:"C",satirlar:kesit.satirlar.slice(0,2)}),null);
console.log(adet,"dönem doğrulandı.");
const {eslestir,regresyon}=hesapla;
const cift=eslestir([["2018",1],["2019",2],["2020",null],["2021",4],["2022",5]],
  [["2018",5],["2019",3],["2020",0],["2021",-1],["2022",-3]]);
assert.equal(cift.length,4);
const model=regresyon(cift,false);
assert.deepEqual([model.r,model.r2,model.egim,model.sabit],[-1,1,-2,7]);
assert.equal(regresyon(cift,true).n,2);
assert.ok(regresyon(cift.map(([t,x])=>[t,x,0]),false).hata);
assert.throws(()=>eslestir([["2020",2],["2020",1]],[]));
assert.equal(regresyon([["1",1,1],["2",2,0],["3",3,1]],false).r,0);
let modeller=0;
for(const x of veri.seriler) for(const y of veri.seriler) {
  if(x===y || x.siklik!==y.siklik) continue;
  const satir=s=>require("../yayinlar/donem/"+s.id+".json").satirlar;
  const ortak=eslestir(satir(x),satir(y));
  for(const fark of [false,true]) {
    const m=regresyon(ortak,fark);
    if(m.hata) continue;
    assert.ok(m.r2>=0 && m.r2<=1 && Number.isFinite(m.egim));
    const ters=regresyon(ortak.map(([t,a,b])=>[t,b,a]),fark);
    assert.ok(Math.abs(m.egim*ters.egim-m.r2)<1e-10);
    const s=hesapla.saglam(m.dizi,1.5);
    assert.ok(Math.abs(s.spearman)<=1 && Math.abs(s.kendall)<=1);
    assert.ok(Number.isFinite(s.egim) && Number.isFinite(s.sabit));
    assert.ok(s.aykiri.every(a=>a.artik<s.alt || a.artik>s.ust));
    modeller++;
  }
}
console.log(modeller,"regresyon doğrulandı.");

const {kritik,zamanModeli}=hesapla;
const yakin=(v,hedef)=>assert.ok(Math.abs(v-hedef)<1e-8);
yakin(kritik(1),12.706204736);
yakin(kritik(8),2.306004135);
yakin(kritik(500),1.964719837);
for (const [once,sonra] of [["2020","2021"],["2020-12","2021-01"],["2020-Q4","2021-Q1"]]) {
  assert.deepEqual(eslestir([[once,5]],[[sonra,3]],1),[[sonra,5,3]]);
}
assert.deepEqual(eslestir([["2020-02",2]],[["2020-04",3]],1),[]);
assert.throws(()=>eslestir([],[],-1));
const seri5=[1,2,3,3,6].map((v,i)=>[String(i+1),i+1,v]);
const zaman=zamanModeli(seri5,false,4);
yakin(zaman.r95[0],0.2636683224);
yakin(zaman.egim95[1],1.90089809);
assert.equal(zaman.hareket.length,2);
yakin(zaman.hareket[0].r,0.943879807);
assert.equal(zamanModeli(seri5.slice(0,3),false,4).r95,null);
assert.equal(zamanModeli(cift,false,4).hareket.length,0);
assert.equal(zamanModeli(cift,false,4).egim95,null);
assert.match(zamanModeli(seri5,true,4).hata,/Sabit/);
assert.equal(zamanModeli(seri5.map(([t,x,y])=>[t,x*x,y]),true,4).hareket.length,1);
assert.equal(zamanModeli([...seri5.slice(0,4),["7",7,9]],false,4).hareket.length,1);
assert.throws(()=>zamanModeli(seri5,false,3));

const bag=hesapla.saglam([["a",1,1],["b",1,2],["c",2,2],["d",3,3]],1.5);
yakin(bag.spearman,5/6);
yakin(bag.kendall,4/5);
yakin(bag.egim,1);
const tersBag=hesapla.saglam([["a",1,3],["b",1,3],["c",2,1]],3);
assert.equal(tersBag.kendall,-1);
assert.equal(tersBag.spearman,-1);
const uc=Array.from({length:9},(_,i)=>[String(i),i,i===8?100:2*i+1]);
const direnc=hesapla.saglam(uc,1.5);
assert.deepEqual(direnc.aykiri,[{donem:"8",artik:83}]);
assert.equal(direnc.egim,2);
assert.equal(direnc.sabit,1);
assert.equal(direnc.duyarlilik.egim,2);
assert.equal(direnc.duyarlilik.n,8);
assert.equal(uc.length,9);
assert.throws(()=>hesapla.saglam(uc,0));
assert.throws(()=>hesapla.saglam(uc.map(([t,x])=>[t,x,1]),3));

// Ortogonal X, U, E ile Z=X+U ve Y=7+2X+3Z+E. VIF=2, artık varyansı 1.
const modelX=[-1,-1,1,1,-1,-1,1,1];
const modelZ=modelX.map((x,i)=>x+(i%2?1:-1));
const ham=modelX.map((x,i)=>[String(2000+i),x,7+2*x+3*modelZ[i]+(i<4?-1:1)]);
const kontrol=v=>({veri:v.map((z,i)=>[String(2000+i),z])});
const sonucM=hesapla.coklu(ham,[kontrol(modelZ)],0,false);
yakin(sonucM.sabit,7);
yakin(sonucM.basit.egim,5);
yakin(sonucM.r2,34/35);
yakin(sonucM.duzeltilmis,0.96);
for(const [j,b] of sonucM.katsayilar.entries()) {
  yakin(b.vif,2);
  yakin(b.egim,j+2);
  yakin(b.kismi,j?3/Math.sqrt(10):Math.sqrt(2/3));
}
assert.match(hesapla.coklu(ham,[kontrol(modelX)],0,false).hata,/bağlantılı/);
assert.match(hesapla.coklu(ham,[kontrol(modelX.map(()=>1))],0,false).hata,/sabit/);
assert.ok(hesapla.coklu(ham.slice(0,3),[kontrol(modelZ)],0,false).hata);
const kopuk=kontrol([0,2,null,3,4,0,1,7]);
const eksik=hesapla.coklu(ham,[kopuk],1,true);
assert.deepEqual(eksik.donemler,["2002","2005","2006","2007"]);
const tam=hesapla.coklu(ham.map(([t,x],i)=>[t,x,modelZ[i]]),[kontrol(modelZ)],0,false);
assert.equal(tam.katsayilar[0].kismi,null);

// Artıklar [-1,-1,-2,-2,1,1,2,2]. h=3/8, SSE=20, yardımcı ESS=18.
const deney=ham.map(([t,x,y],i)=>[t,x,y+(x>0?(i<4?-1:1):0)]);
const tani=hesapla.coklu(deney,[kontrol(modelZ)],0,false).tani;
yakin(tani.dw,11/20);
assert.ok(tani.dwP>=.001 && tani.dwP<=1);
assert.deepEqual(tani,hesapla.coklu(deney,[kontrol(modelZ)],0,false).tani);
yakin(tani.bp.lm,1.44);
yakin(tani.bp.koenker,8);
yakin(tani.bp.koenkerP,Math.exp(-4));
yakin(hesapla.kiKare(7.81472790325,3),.05);
yakin(hesapla.kiKare(1,3),.8012519569);
yakin(hesapla.kiKare(9.487729037,4),.05);
tani.gozlemler.forEach(([,tahmin,e,h],i)=>{
  yakin(h,3/8);
  yakin(tahmin+e,deney[i][2]);
});
yakin(tani.hatalar[0].klasik,Math.sqrt(.5));
yakin(tani.hatalar[0].hc3,Math.sqrt(.8));
yakin(tani.hatalar[1].klasik,1);
yakin(tani.hatalar[1].hc3,Math.sqrt(1.6));
assert.equal(sonucM.tani.bp,null);
assert.equal(eksik.tani.dw,null);
assert.equal(tam.tani.dw,null);
assert.equal(tam.tani.hatalar[1].hc3,null);
const kaldirac=hesapla.coklu(ham,[kontrol([1,0,0,0,0,0,0,0])],0,false);
assert.equal(kaldirac.tani.hatalar[0].hc3,null);
console.log("Artıklar, Durbin–Watson, Breusch–Pagan, Koenker ve HC3 doğrulandı.");

assert.equal(tani.hac.otomatik,2);
yakin(tani.hac.bantlar[0][0],Math.sqrt(.5));
yakin(tani.hac.bantlar[1][0],Math.sqrt(.8));
yakin(tani.etki[2].cook,.32);
assert.equal(kaldirac.tani.etki[0],null);
assert.equal(eksik.tani.hac,null);
assert.equal(tam.tani.hac,null);
assert.ok(tam.tani.etki.every(x=>x===null));
const beta=m=>[m.sabit,...m.katsayilar.map(k=>k.egim)];
const tum=beta(hesapla.coklu(deney,[kontrol(modelZ)],0,false));
tani.etki.forEach(({degisim},i)=>{
  const kalan=hesapla.coklu(deney.filter((_,j)=>j!==i),[kontrol(modelZ)],0,false);
  beta(kalan).forEach((v,j)=>yakin(v,tum[j]+degisim[j]));
});
console.log("HAC, Cook ve tek gözlem çıkarma doğrulandı.");

const duraDizi=v=>v.map((x,i)=>[String(1950+i),x,x*2+7]);
const kisa=duraDizi([1,3,2,7,4,2,1,4,2,3]);
const ikiTest=hesapla.duraganlik(kisa);
yakin(ikiTest.seriler[0].adf,-1.9837051728);
yakin(ikiTest.seriler[1].kpss,.10774292915);
assert.equal(ikiTest.risk,false);
assert.equal(ikiTest.seriler[0].durum,"Belirsiz");
const egilim=duraDizi(Array.from({length:50},(_,i)=>i+(i*17)%7));
const uyari=hesapla.duraganlik(egilim);
yakin(uyari.seriler[1].adf,-.80457778016);
yakin(uyari.seriler[0].kpss,1.34955705947);
assert.equal(uyari.risk,true);
assert.equal(hesapla.duraganlik(egilim.map(([t,x])=>[t,x,2])).seriler[1].adf,null);
assert.match(hesapla.duraganlik(egilim.filter((_,i)=>i!==5)).hata,/kesintili/);
assert.match(hesapla.duraganlik(kisa.slice(1)).hata,/10/);
console.log("ADF, KPSS ve sahte regresyon uyarısı doğrulandı.");

// Bağımsız en küçük kareler çözümüyle karşılaştırılan sabit örneklem.
{
  let seed=41,x=0,z=0,u=0,q=0;
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647-.5;
  const veri=Array.from({length:120},(_,i)=>{
    x+=rnd();z+=rnd();u=.45*u+rnd();q+=rnd();
    return [String(1900+i),x,3+1.7*x+u,z,3+1.7*x+u-.8*z,q];
  });
  function incele(d) {
    const m=hesapla.regresyon(d,false);
    return hesapla.esbutunlesme(d,false,d.map(([,a,b])=>b-m.sabit-m.egim*a),hesapla.duraganlik(d));
  }
  const iki=incele(veri.map(r=>r.slice(0,3)));
  const ornek=veri.map(r=>r.slice(0,3));
  const joh=(v,p)=>hesapla.johansen({dizi:v,n:v.length,duraganlik:hesapla.duraganlik(v)},p,false);
  const j=joh(ornek,2);
  yakin(j.iz[0],53.219429533447);
  yakin(j.lm[0],50.75643342);
  assert.equal(j.izR,1);
  assert.equal(j.maxR,1);
  yakin(j.vecm.beta[0],-1.63860058);
  yakin(j.vecm.katsayi[0].beta[0],-.00874819);
  yakin(j.vecm.katsayi[1].beta[0],-.8919463);
  yakin(joh(ornek.map(([t,x,y])=>[t,y,x]),2).iz[0],j.iz[0]);
  yakin(joh(ornek,1).iz[0],61.0811132102);
  yakin(joh(ornek,4).iz[0],43.4501349847);
  assert.ok(joh(ornek.map(([t,x])=>[t,x,x]),2).hata);
  assert.ok(hesapla.johansen({n:120},2,true).hata);
  const ver={dizi:ornek,n:ornek.length};
  const m=hesapla.vecmTepki(ver,j);
  // Bağımsız NumPy hesabı, aynı 118 artık çifti.
  const modelVar=hesapla.ikiliVar({...ver,duraganlik:hesapla.duraganlik(ornek)},2,0);
  assert.equal(hesapla.ileriDonem("2024-Q4",1),"2025-Q1");
  assert.equal(hesapla.ileriDonem("2024-12",2),"2025-02");
  assert.equal(hesapla.ileriDonem("2024-S1",4),"2026-S1");
  // Rastgele yürüyüşte nokta tahmini sabit, bant genişliği ufkun kareköküyle artar.
  const rw=hesapla.ileriYol(ver,{p:1,B:[[0,1,0],[0,0,1]],sd:119});
  yakin(rw[11][0][0],ornek.at(-1)[1]);
  yakin(rw[11][0][2]-rw[11][0][1],Math.sqrt(12)*(rw[0][0][2]-rw[0][0][1]));
  const geri=hesapla.ileriSinama(ver,"2",false);
  assert.equal(geri.ortak,12);
  const degisen=ornek.map(r=>r.slice());
  degisen.at(-1)[1]+=100;
  assert.deepEqual(hesapla.ileriSinama({...ver,dizi:degisen},"2",false).kayit.at(-1).tahmin,geri.kayit.at(-1).tahmin);
  for(const [i,model] of [modelVar,m].entries()) {
    const yol=hesapla.ileriYol(ver,model);
    function tahminBandi() {
      const it=hesapla.varOrnekle(ver,model,i===1,true);
      let adim;
      do {adim=it.next();} while(!adim.done);
      return adim.value;
    }
    for(const olcut of ["aic","bic"]) {
      const it=hesapla.varOrnekle(ver,model,i===1,true,olcut);
      let adim;
      do {adim=it.next();} while(!adim.done);
      const r=adim.value;
      assert.equal(r.olcut,olcut);
      assert.equal(r.gecikmeler.reduce((a,b)=>a+b,0),r.adet);
      assert.ok(r.gecikmeler.filter(Boolean).length>1);
      assert.ok(r.bant.every(h=>h.every(([a,b])=>a<b)));
      if(i) assert.ok(r.destek>=0 && r.destek<=r.adet);
    }
    const boot=tahminBandi();
    assert.equal(boot.adet,399);
    assert.deepEqual(boot,tahminBandi());
    if(i) {
      const it=hesapla.varOrnekle(ver,model,true,true,null,true);
      let adim;
      do {adim=it.next();} while(!adim.done);
      const r=adim.value;
      assert.deepEqual(r.sabitBant,boot.bant);
      assert.equal(r.dereceler.reduce((a,b)=>a+b,0),r.adet);
      assert.ok(r.dereceler[1]>0 && r.dereceler[2]>0);
      assert.notDeepEqual(r.bant,r.sabitBant);
      assert.ok(r.ayrisan>=0 && r.ayrisan<=r.adet);
    }
    assert.equal(boot.bant.length,12);
    assert.ok(boot.bant.every(r=>r.length===2 && r.every(([a,b])=>Number.isFinite(a+b) && a<b)));
    assert.notDeepEqual(boot.bant[0][0],yol[0][0].slice(1));
    assert.equal(yol.length,12);
    const hata=geri.kayit.map(r=>r.gercek[1]-r.tahmin[i+1][1]);
    yakin(geri.es[i+1][1][1],Math.sqrt(hata.reduce((s,x)=>s+x*x,0)/12));
    assert.ok(yol.every(r=>r.every(([v,a,b])=>a<v && v<b)));
  }
  yakin(hesapla.kiKare(55.75847927888702,40),.05);
  for(const [B,sd,q,jb,nx,ny,ax,ay] of [
    [modelVar.B,40,44.30514604442692,12.528067127286196,6.67625848,4.75849803,3.1451145431931065,1.6222532866892037],
    [m.B,42,44.01551748725081,12.799935748517731,6.95032449,5.14468152,2.083194849646617,1.5603137376984242]
  ]) {
    const t=hesapla.sistemTani(ver,2,B,sd===42);
    assert.equal(t.q.sd,sd);
    yakin(t.q.deger,q);
    yakin(t.jb.deger,jb);
    yakin(t.normal[0].deger,nx);
    yakin(t.normal[1].deger,ny);
    yakin(t.arch[0].deger,ax);
    yakin(t.arch[1].deger,ay);
  }
  yakin(m.genel[0][4][1],.470685402);
  yakin(m.genelPay[11][0],.57467471);
  yakin(m.genelPay[11][1],.55536684);
  const tersDizi=ornek.map(([t,x,y])=>[t,y,x]);
  const tersM=hesapla.vecmTepki({...ver,dizi:tersDizi},joh(tersDizi,2));
  yakin(m.genelPay[11][1],1-tersM.genelPay[11][0]);
  const ornekle=hesapla.varOrnekle(ver,m,true);
  let sonuc;
  do {sonuc=ornekle.next();} while(!sonuc.done);
  assert.equal(sonuc.value.adet,399);
  yakin(sonuc.value.genel[0][4][1][0],.38149034);
  yakin(sonuc.value.genel[0][4][1][1],.57067012);
  console.log("Johansen, VECM tepkileri, bootstrap ve varyans payları doğrulandı.");
  yakin(iki.tau,-7.8367612849);
  assert.equal(iki.kiyas.n,115);
  assert.equal(iki.kiyas.bic,0);
  assert.equal(iki.kiyas.aic,0);
  yakin(iki.kiyas.modeller[0].bic,-272.84343231544);
  const ikiLag=iki.kiyas.modeller[2];
  yakin(ikiLag.bic,-264.5165793272);
  yakin(ikiLag.beta[1],-.84002105646);
  yakin(ikiLag.beta[4],.04094040596);
  yakin(ikiLag.yol[2],100*((1+ikiLag.beta[1])**2+ikiLag.beta[1]*ikiLag.beta[3]));
  assert.equal(ikiLag.yol.length,13);
  yakin(iki.kritik,-3.33613-6.1101/119-6.823/119**2);
  yakin(iki.ecm.beta[1],-.7559414);
  yakin(iki.ecm.beta[2],1.72451884);
  const ek={veri:veri.map(r=>[r[0],r[3]])};
  const cok=hesapla.coklu(veri.map(r=>[r[0],r[1],r[4]]),[ek],0,false).denge;
  yakin(cok.tau,-7.8772618572);
  yakin(cok.ecm.beta[1],-.76001011);
  yakin(cok.ecm.beta[3],-.79691522);
  assert.ok(cok.ecm.sh.every(v=>v>0));
  const bagimsiz=incele(veri.map(r=>[r[0],r[1],r[5]]));
  yakin(bagimsiz.tau,-1.44941443239);
  assert.equal(bagimsiz.ecm,null);
  assert.match(incele(egilim).hata,/uyumlu/);
  assert.match(incele(kisa).hata,/20/);
  assert.match(incele(egilim.filter((_,i)=>i!==5)).hata,/kesintili/);
  console.log("Engle–Granger ve hata düzeltme modeli doğrulandı.");
}

{
  let seed=41,x=0,y=0;
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647-.5;
  const dizi=Array.from({length:120},(_,i)=>{
    y=.55*y+.8*x+rnd();
    x=.4*x+rnd();
    return [String(1900+i),x,y];
  });
  const d={n:120,dizi,duraganlik:hesapla.duraganlik(dizi)};
  const otomatik=hesapla.varSec(d,"bic",0);
  assert.equal(otomatik.p,1);
  assert.equal(otomatik.ortak,116);
  yakin(otomatik.puan[0].aic,-4.70781306814);
  yakin(otomatik.puan[3].bic,-4.16582199527);
  assert.equal(hesapla.varSec(d,"aic",0).p,1);
  const sabit=hesapla.varSec(d,"2",0);
  yakin(sabit.bant[0][4][1][1],.37532359080455+.2692709805224);
  yakin(sabit.bant[0][4][1][0],.37532359080455-.2692709805224);
  yakin(sabit.genel[0][4][1],.11576636268);
  yakin(sabit.genelPay[11][1],.58361836);
  const ters=hesapla.varSec({...d,dizi:dizi.map(([t,x,y])=>[t,y,x])},"2",0);
  for(let k=0;k<2;k++) {
    for(let h=0;h<12;h++) yakin(sabit.genelPay[h][k],1-ters.genelPay[h][1-k]);
    for(let j=0;j<2;j++) for(let h=0;h<=12;h++)
      yakin(sabit.genel[j][h][k],ters.genel[1-j][h][1-k]);
  }
  const it=hesapla.varOrnekle(d,sabit);
  let adim;
  do {adim=it.next();} while(!adim.done);
  assert.equal(adim.value.adet,399);
  yakin(adim.value.genel[0][4][1][0],.02722007);
  yakin(adim.value.genel[0][4][1][1],.17832934);
  yakin(sabit.pay[0][11][1],.58441141);
  yakin(sabit.pay[1][11][1],.58305257);
  yakin(sabit.pay[0][0][0],1);
  yakin(sabit.pay[1][0][1],0);
  assert.ok(sabit.pay.flat(2).every(v=>v>=0 && v<=1));
  const v=hesapla.ikiliVar(d,1,0);
  yakin(v.test[0].f,.74880637267);
  yakin(v.test[1].f,80.22615471089);
  yakin(v.tepki[0][1][1],.8211760919);
  yakin(v.tepki[0][2][1],v.B[1][1]*(v.B[0][1]+v.B[1][2]));
  assert.ok(v.test[1].olasilik<1e-12 && v.test[0].olasilik>.3);
  yakin(hesapla.ikiliVar(d,4,0).test[1].f,19.29121466889);
  for(const p of [1,2,3,4]) yakin(hesapla.fKuyruk(1,p,p),.5);
  yakin(hesapla.fKuyruk(3.8414588,1,100000),.05000278);
  assert.equal(hesapla.varKararli([[0,1.1,0],[0,0,.3]],1),false);
  assert.equal(hesapla.varKararli([[0,0,0,1,0],[0,0,0,0,.5]],2),false);
  assert.ok(hesapla.ikiliVar(d,1,1).hata);
  console.log("VAR, Granger ve etki-tepki doğrulandı.");
}
