#!/usr/bin/env node
/*
 * Ekonomik Analiz Laboratuvarı ve ana sayfa panelleri, kaynakta.
 *
 * Yazdıkları:
 *   paneller.css, paneller.js, laboratuvar.js   scripts/ altındaki parçaların
 *                                                birleşik hâli (yayına aynen kopyalanır)
 *   index.html        PANELLER bloğu: dört gösterge paneli
 *   araclar/index.html  KATALOG ve KATALOG-LD blokları, başlık ve açıklama
 *   araclar/<panel>/index.html  dört laboratuvar sayfası (yoksa hub kabuğundan)
 *
 * Veri scripts/panel-feed.mjs'ten gelir; veri-guncelle iş akışı build-all ile
 * bu üreteci de koşar. 19 Aralık 2026'ya kadar bu sayfalar yalnız yayın
 * sırasında, publish.mjs içinde metin değiştirilerek üretiliyordu.
 *
 * Kullanım:
 *   node scripts/build-labs.mjs           # yaz
 *   node scripts/build-labs.mjs --check   # güncel mi (CI)
 */
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {labs,labNav,labMain} from './lab-build.mjs';
import {series,sources,feed,graphics,tufe} from './panel-feed.mjs';
import model from './panel-model.js';
import verifyPanels from './panel-test.mjs';

const KOK=join(fileURLToPath(new URL('.',import.meta.url)),'..');
const read=f=>readFileSync(join(KOK,f),'utf8');
const M=JSON.parse(read('content.json'));
verifyPanels(feed);
const plan=JSON.parse(read('scripts/emekli-araclar.json'));
const modes=Object.fromEntries(Object.entries(plan.modlar).map(([k,m])=>[k,[m.ev,m.kimlik,m.ad]]));
const panels=[
 ['Ücret ve bordro','Aylık net asgari ücret','net'],
 ['SGK ve işten ayrılma','Aylık prime esas kazanç tavanı','cap'],
 ['Vergi ve beyan','İlk ücret vergisi diliminin üst sınırı','tax'],
 ['Alım gücü ve birikim','Yıllık TÜFE değişimi','inflation']
];
/* Her panelin altındaki araç listesi; llms.txt de aynı listeyi kullanır. */
const groups=JSON.parse(read('scripts/lab-araclar.json')).map(g=>g.map(({slug,ad})=>[slug,ad]));
const months=Object.keys(series);
const options=months.map(m=>'<option value="'+m+'">'+new Intl.DateTimeFormat('tr-TR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01'))+'</option>').join('');
function toolLinks(i){
   return groups[i].map(([slug,title])=>{
     const items=Object.values(modes).filter(([h])=>h===slug);
     return '<li><a href="/'+slug+'/">'+title+'</a>'+(!items.length?'':'<details><summary>'+items.length+' alt hesap</summary>'+items.map(([,id,t])=>'<a href="/'+slug+'/#mod-'+id+'">'+t+'</a>').join('')+'</details>')+'</li>';
   }).join('');
}
// İlk çizimde de aynı satırları sun. API yanıtı kartları aşağı itmesin.
function initialComparison(){
 const ms=model.panelMonths(feed);
 const current=model.panelRows(feed.series,ms.slice(-13)).at(-1);
 const prev=ms.length>=25?model.panelRows(feed.series,ms.slice(-25,-12)).at(-1):null;
 const date=m=>new Intl.DateTimeFormat('tr-TR',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01'));
 const fmt=new Intl.NumberFormat('tr-TR',{maximumFractionDigits:2});
 const pct=v=>(v>=.005?'+':v<=-.005?'−':'')+'%'+fmt.format(Math.abs(v)<.005?0:Math.abs(v));
 const caption=date(ms.at(-13))+' – '+date(ms.at(-1))+' · 12 ay. '+(prev?'Önceki dönem '+date(ms.at(-25))+' – '+date(ms.at(-13))+'.':'Önceki 12 ay için yeterli veri yok.');
 const rows=['wageIndex','capIndex','taxIndex','cashIndex'].map((key,i)=>
  '<div class="reel-satir"><a href="/araclar/'+labs[i].slug+'/">'+['Net asgari ücret','SGK tavanı','İlk dilim sınırı','Faizsiz TL'][i]+'</a><span class="reel-eksen" aria-hidden="true"><i></i></span><span>'+(prev?pct(prev[key]-100):'—')+'</span><strong>'+pct(current[key]-100)+'</strong></div>').join('');
 return '<section class="reel-kiyas"><h2>Enflasyondan sonra ne değişti?</h2><p>'+caption+'</p><p class="reel-ozet">'+model.reelOzet(current)+'</p><div class="reel-satir"><span>Gösterge</span><span>Önceki</span><span>Seçilen</span></div><div data-reel>'+rows+'</div><small>Çizginin solu reel kaybı, sağı artışı gösterir. <span data-donem-not></span> <a data-baglam href="https://veri.korayoner.dev/gezgin#g=bis-tufe-yillik-tr,bis-politika-faizi-tr">TÜFE ile politika faizini karşılaştır →</a></small></section>';
}
function panelHTML(full){
 const cards=panels.map(([name,label,field],i)=>{
   const href="/araclar/"+labs[i].slug+"/";
   return '<section id="panel-'+field+'"><h3><a href="'+href+'">'+name+' →</a></h3>'+(full?'<p class="lab-question">'+labs[i].question+'</p>':'')+'<small>'+label+'</small><output>—</output>'+
   '<svg viewBox="0 0 320 58" preserveAspectRatio="none" aria-hidden="true"><line data-base x1="0" x2="320" stroke="currentColor" stroke-dasharray="4 4" opacity=".55"/><polyline fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><div class="eksen"><span></span><span></span></div><p data-result></p>'+
   (full?'<details><summary>Dönem bulguları</summary><dl class="bulgu"></dl></details>':'<dl class="bulgu"></dl>')+
   '<a class="lab-open" href="'+href+'">Senaryoyu incele →</a>'+
   (full?'<ul>'+toolLinks(i)+'</ul>':'')+'</section>';
 }).join('');
 return '<div data-paneller><div class="donem"><label>Başlangıç <select>'+options+'</select></label><label>Bitiş <select>'+options+'</select></label>'+
 '<button type="button" class="chip" data-year>Bir yıl önceyle kıyasla</button>'+
 '<label>Grafik <select data-plot><option value="real">Reel endeks</option><option value="level">Gösterge değeri</option></select></label></div>'+
 '<p role="status"></p><small data-legend></small>'+(full?initialComparison():'')+'<div class="panel-grid">'+cards+'</div>'+
 '<details class="yontem"><summary>Hesap yöntemi, veri kaynakları ve sınırlar</summary>'+
 '<p>Ücret, SGK tavanı ve vergi eşiği her ayın ilk günündeki özel sektör parametreleridir. Vergi eşiği yıllık kümülatif matrahı ifade eder. Hesaplarınızın kendi tarih ayarları korunur.</p>'+
 '<p>Reel değişim = (bitiş tutarı ÷ başlangıç tutarı ÷ fiyat katsayısı − 1) × 100. Fiyat katsayısı, başlangıç ayından sonraki aydan bitiş ayına kadar aylık TÜFE çarpanlarının çarpımıdır. Yayımlanan yuvarlak oranlar endeksle küçük farklar yaratabilir.</p>'+
 '<p>Reel endeks başlangıçta 100’dür. Ücret, prim tavanı ve ilk dilim sınırı için nominal tutar başlangıç değerine ve fiyat katsayısına bölünür, 100 ile çarpılır. Koruma farkı, son tutardan başlangıç tutarının TÜFE ile güncellenmiş karşılığı çıkarılarak bulunur. Bu varsayımsal karşılaştırma yasal artış kuralı değildir.</p>'+
 '<p>SGK ve kıdem tavanları ile ilk dilim sınırı aynı aydaki brüt asgari ücrete bölünür. Kıdem tavanı bir tam hizmet yılı içindir. Dilimin kaç aylık brüt ücrete denk geldiği, çalışanın dilim değiştireceği ayı göstermez. Matrah, istisnalar ve kişisel haklar hesaplanmaz.</p>'+
 '<p>Alım gücü panelinde faizsiz 100 TL’nin başlangıç ayı fiyatlarıyla değeri 100 ÷ fiyat katsayısıdır. Dolar senaryosu bu değeri ay sonu USD/TL satış kurlarının bitiş ve başlangıç oranıyla çarpar. Kur, son iş gününün gösterge kurudur. Faiz, makas, vergi ve işlem maliyetleri hariçtir. Eksik kur yerine tahmin kullanılmaz.</p>'+
 '<p>Yıllık TÜFE farkı yüzde puandır. Dönem enflasyonu bileşik değişimdir. Yıllık eşdeğer en az 12 aylık aralıkta, fiyat katsayısının 12 ÷ ay farkı kuvvetinden 1 çıkarılarak hesaplanır. Önceki dönem, seçili başlangıç ayında biten aynı uzunlukta bir aralıktır. Veri yettiğinde gösterilir. Alım gücünde önceki dönem karşılaştırması faizsiz TL içindir. Grafiklerin dikey ölçekleri ayrıdır. Göstergeler kişisel tahmin veya yatırım önerisi değildir.</p>'+
 '<p>2026’dan itibaren ÇSGB, SGK ve GİB tabloları her gün karşılaştırılır. Yalnızca doğrulanmış dönemler ve yayımlanmış TÜFE verileri birlikte gösterilir. Yeni dönem eksikse eski tutarlar ileri taşınmaz. Panel verileri tam bordro hesabındaki diğer kesintileri kapsamaz.</p>'+
 '<p><a href="/bordro/">Bordro Motoru ve mevzuat kaynakları</a> · <a href="'+tufe.kaynakUrl+'">TCMB üzerinden TÜİK tüketici fiyatları</a> · <a href="'+graphics.kaynaklar.kurUrl+'">TCMB kur bültenleri</a> · <a href="/api/paneller/v1/seri.json">Aylık veri ve kaynaklar (JSON)</a></p></details>'+
 '<details class="yontem"><summary>Aylık gözlemler ve CSV</summary><button type="button" class="chip" data-download>CSV indir</button><div tabindex="0" class="veri-tablo"><table><caption>Karşılaştırma dönemi</caption><thead><tr></tr></thead><tbody></tbody></table></div></details>'+
 '<script type="application/json">'+JSON.stringify(feed)+'</script></div><script src="/paneller.js" defer></script>';
}
const css='[data-paneller] svg{color:var(--accent);display:block;max-width:320px}[data-paneller] a{color:var(--text);text-decoration:none}[data-paneller] a:hover{text-decoration:underline}[data-paneller] a:last-child{color:var(--accent);font-size:.93rem}[data-paneller] .konu-izgara>div{min-width:0}[data-paneller] strong{font-size:1.12rem}[data-paneller] [data-fark]{margin:0 0 1rem}[data-paneller]{margin:1.5rem 0}[data-paneller] .konu-izgara>div{padding:1.2rem;border-bottom:1px solid currentColor;border-color:color-mix(in srgb,currentColor 18%,transparent)}[data-paneller] small,[data-paneller] output{display:block;margin:.5rem 0}[data-paneller] output{font-size:1.55rem;font-weight:700;letter-spacing:-.025em;font-variant-numeric:tabular-nums}[data-paneller] select{font:inherit;color:inherit;background:transparent;border:1px solid currentColor;padding:.35rem .6rem;border-radius:.35rem}[data-paneller] option{color:CanvasText;background:Canvas}';

const SITE='https://korayoner.dev';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const damga=s=>createHash('sha256').update(s.replace(/\r\n/g,'\n')).digest('hex').slice(0,8);
const out={};
const sar=s=>'(() => {\n'+s+'\n})();\n';
out['paneller.css']=css+read('scripts/analiz.css')+read('scripts/lab.css');
out['paneller.js']=sar(read('scripts/panel-bridge.js')+'\n'+read('scripts/panel-model.js')+'\n'+read('scripts/paneller.js'));
out['laboratuvar.js']=sar(['panel-bridge.js','panel-model.js','lab-model.js','panel-age.js','laboratuvar.js'].map(f=>read('scripts/'+f)).join('\n'));
const V=Object.fromEntries(Object.entries(out).map(([f,s])=>[f,damga(s)]));
const stilBagi='<link rel="stylesheet" href="/paneller.css?v='+V['paneller.css']+'">';
const panelBlok=full=>panelHTML(full).replace('src="/paneller.js"','src="/paneller.js?v='+V['paneller.js']+'"');

/* Kullanılan araçların hepsi yayında olmalı. */
const slugs=groups.flat().map(([slug])=>slug);
assert.equal(new Set(slugs).size,slugs.length);
for(const k of slugs)assert(M.sayfalar.some(p=>p.dosya===k+'/index.html'&&!p.noindex),'Panelde yayında olmayan araç: '+k);

function blok(html,ad,icerik){
  const bas='<!-- '+ad+':BASLANGIC -->',bit='<!-- '+ad+':BITIS -->';
  const i=html.indexOf(bas),j=html.indexOf(bit);
  assert(i>=0&&j>i,'Blok yok: '+ad);
  return html.slice(0,i+bas.length)+'\n'+icerik+'\n'+html.slice(j);
}
function stil(html){
  html=html.replace(/\s*<link rel="stylesheet" href="\/paneller\.css(?:\?v=[0-9a-f]+)?">/g,'');
  return html.replace('</head>','  '+stilBagi+'\n</head>');
}
function bas(html,ad,aciklama,url,gorselAdi){
  return html.replace(/<title>.*?<\/title>/,'<title>'+ad+' | Koray Öner</title>')
    .replace(/(<meta (?:property|name)="(?:og:title|twitter:title)" content=")[^"]+/g,'$1'+ad+' — Koray Öner')
    .replace(/(<meta (?:property|name)="og:image:alt" content=")[^"]+/g,'$1'+(gorselAdi||ad)+' — Koray Öner')
    .replace(/(<meta (?:property|name)="(?:description|og:description|twitter:description)" content=")[^"]+/g,'$1'+esc(aciklama))
    .replace(/(<(?:link rel="canonical" href|meta property="og:url" content)=")[^"]+/g,'$1'+url);
}
const kirinti=(...z)=>({'@type':'BreadcrumbList','@id':z.at(-1).item+'#breadcrumb',itemListElement:z.map((x,i)=>({'@type':'ListItem',position:i+1,...x}))});
const ld=g=>'<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@graph':g})+'</script>';

/* Ana sayfa */
let ana=read('index.html');
ana=blok(ana,'PANELLER','    <section class="projects" id="projects"><div class="wrap"><div class="section-head"><h2>Dört alanda karar desteği</h2><p>Dönemi seçin, göstergeleri karşılaştırın ve ilgili hesabı açın.</p></div>'+panelBlok(false)+'<a class="btn" href="/araclar/">Tüm hesapları incele →</a></div></section>');
out['index.html']=stil(ana);

/* Laboratuvar girişi */
const hubAd='Ekonomik Analiz Laboratuvarı';
const hubAciklama='Dört panelde ücret, SGK, vergi ve birikim senaryolarını aylık verilerle karşılaştırın.';
const hubUrl=SITE+'/araclar/';
let hub=read('araclar/index.html');
hub=blok(hub,'KATALOG','        <div class="section-head katalog-bas">\n          <h1 id="katalog-baslik">'+hubAd+'</h1>\n          <p>Dönemleri karşılaştırın veya bir panel açıp kendi tutarlarınızla hesaplayın.</p>\n        </div>\n        '+labNav(panels,-1)+'<h2 class="visually-hidden">Dört gösterge paneli</h2>'+panelBlok(true));
hub=blok(hub,'KATALOG-LD',ld([
  {'@type':'CollectionPage','@id':hubUrl+'#sayfa',url:hubUrl,name:hubAd,description:hubAciklama,inLanguage:'tr',isPartOf:{'@id':SITE+'/#website'},primaryImageOfPage:SITE+'/images/araclar-koray-oner.png',
   mainEntity:{'@type':'ItemList',numberOfItems:labs.length,itemListElement:labs.map((l,i)=>({'@type':'ListItem',position:i+1,url:SITE+'/araclar/'+l.slug+'/',name:panels[i][0]}))}},
  kirinti({name:'Ana Sayfa',item:SITE+'/'},{name:'Araçlar',item:hubUrl})]));
hub=bas(hub,hubAd,hubAciklama,hubUrl,hubAd);
out['araclar/index.html']=stil(hub);

/* Dört laboratuvar */
const sourceNames={wage:'ÇSGB · Asgari ücret',cap:'SGK · Prim tavanı',severance:'ÇSGB · Kıdem tavanı',tax:'GİB · Gelir vergisi tarifesi'};
for(const [i,lab] of labs.entries()){
  const [ad,,kind]=panels[i];
  const yol='araclar/'+lab.slug+'/index.html', url=SITE+'/araclar/'+lab.slug+'/';
  let s=existsSync(join(KOK,yol))?read(yol):hub.replace(/<main id="main">[\s\S]*?<\/main>/,'<main id="main"></main>').replace(/(src|href)="\.\.\//g,'$1="../../');
  const eski=existsSync(join(KOK,yol));
  const main0=labMain({lab,i,ad,kind,panels,options,feed,sources,graphics,tufe,sourceNames,links:toolLinks,stamp:V['laboratuvar.js']});
  /* Görünür iz ve BreadcrumbList scripts/build-pages.mjs'indir (izler);
     sayfa varsa onlara dokunulmaz, yalnız ilk kurulumda yazılır. */
  const izRx=/<nav class="breadcrumb[^"]*"[^>]*>[\s\S]*?<\/nav>/;
  const main=eski&&izRx.test(s.match(/<main id="main"[^>]*>[\s\S]*?<\/main>/)?.[0]||'')?main0.replace(izRx,()=>s.match(/<main id="main"[^>]*>[\s\S]*?<\/main>/)[0].match(izRx)[0]):main0;
  s=s.replace(/<main id="main"[^>]*>[\s\S]*?<\/main>/,()=>main);
  const sayfaDugumu={'@type':'WebPage','@id':url+'#sayfa',url,name:ad,description:lab.intro,inLanguage:'tr',isPartOf:{'@id':SITE+'/#website'},primaryImageOfPage:SITE+'/images/araclar-koray-oner.png'};
  s=s.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/,(tum,icerik)=>{
    const mevcut=eski?(JSON.parse(icerik)['@graph']||[]).find(x=>x['@type']==='BreadcrumbList'):null;
    if(!mevcut)return ld([sayfaDugumu,kirinti({name:'Ana Sayfa',item:SITE+'/'},{name:'Araçlar',item:hubUrl},{name:ad,item:url})]);
    const g=JSON.parse(icerik);
    g['@graph']=g['@graph'].map(x=>x['@type']==='BreadcrumbList'?x:sayfaDugumu);
    return tum.replace(icerik,()=>JSON.stringify(g));
  });
  out[yol]=stil(bas(s,ad,lab.intro,url));
}

const kontrol=process.argv.includes('--check'),bayat=[];
for(const [f,s] of Object.entries(out)){
  const p=join(KOK,f);
  if(existsSync(p)&&readFileSync(p,'utf8')===s)continue;
  bayat.push(f);
  if(!kontrol){mkdirSync(dirname(p),{recursive:true});writeFileSync(p,s)}
}
if(kontrol&&bayat.length){console.error('Bayat laboratuvar sayfası: '+bayat.join(', ')+" — 'node scripts/build-labs.mjs' çalıştırın.");process.exit(1)}
console.log(kontrol?'Laboratuvar sayfaları güncel.':'Laboratuvar sayfaları yazıldı'+(bayat.length?': '+bayat.join(', '):' (değişiklik yok)')+'.');
