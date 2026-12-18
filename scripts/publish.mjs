import {parse,serialize,parseFragment} from 'parse5';
import {rmSync,readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync,copyFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import api from '../api/mevzuat/v1/parametreler.js';
import tufe from '../finans/tufe-serisi.js';

const root=fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);
const out='site-dist';
assert(!existsSync(out),'Yayın için temiz bir çalışma dizini gerekiyor');
const read=f=>readFileSync(f,'utf8');
const put=(f,s)=>{mkdirSync(dirname(join(out,f)),{recursive:true});writeFileSync(join(out,f),s)};
const modes={
 'asgari-ucret-zam-senaryosu':['zam-hesaplama','asgari','Asgari ücret senaryosu'],
 'reel-maas-hesaplama':['zam-hesaplama','reel','Reel maaş'],
 'emekli-calisan-maas-hesaplama':['maas-hesaplama','sgdp','Emekli çalışan'],
 'otv-hesaplama':['mtv-hesaplama','satin-alma','Satın alma ve ÖTV'],
 'faiz-donusturucu':['kredi-hesaplama','oran','Faiz dönüşümü'],
 'ne-kadar-kredi-cekebilirim':['kredi-hesaplama','limit','Kredi limiti'],
 'kisisel-enflasyon':['enflasyon-hesaplama','sepet','Kişisel sepet'],
 'vadeli-mevduat-hesaplama':['birikim-hesaplama','vade','Vadeli mevduat'],
 'kira-getirisi-hesaplama':['ev-almak-mi-kiralamak-mi','yatirimci','Kira getirisi'],
 'vekalet-ucreti-hesaplama':['dava-harci-hesaplama','ucret','Vekâlet ücreti']
};
const retired=new Set(['kdv-hesaplama','gumruk-vergisi-hesaplama','doviz-kurlari',...Object.keys(modes)]);
const origin='https://korayoner.dev';
const key=x=>String(x).replace(/^https:\/\/korayoner\.dev\//,'').replace(/^(?:\.\.\/|\.\/|\/)+/,'').split(/[/?#]/)[0];
const gone=x=>retired.has(key(x));
const target=k=>'/'+modes[k][0]+'/#mod-'+modes[k][1];
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const attr=(n,k)=>n.attrs?.find(a=>a.name===k)?.value;
const cls=(n,k)=>attr(n,'class')?.split(' ').includes(k);
function* tree(n){yield n;for(const child of n.childNodes||[])yield* tree(child)}
const all=(n,fn)=>[...tree(n)].filter(fn);
const tag=(n,t)=>all(n,x=>x.tagName===t);
const remove=n=>{if(n.parentNode)n.parentNode.childNodes=n.parentNode.childNodes.filter(x=>x!==n)};
const replace=(n,html)=>{const p=n.parentNode;const a=parseFragment(html).childNodes;a.forEach(x=>x.parentNode=p);p.childNodes.splice(p.childNodes.indexOf(n),1,...a)};
const set=(n,v)=>{n.childNodes=parseFragment(String(v)).childNodes};
function cleanData(v){
 if(Array.isArray(v)){
   const a=v.filter(x=>!gone(typeof x==='string'?x:x?.url||x?.item?.url||x?.item||x?.['@id'])).map(cleanData);
   a.forEach((x,i)=>{if(x?.['@type']==='ListItem')x.position=i+1});
   return a;
 }
 if(v&&typeof v==='object'){
   for(const k in v)v[k]=cleanData(v[k]);
   if(Array.isArray(v.itemListElement)&&v.numberOfItems!=null)v.numberOfItems=v.itemListElement.length;
 }
 return v;
}
const manifest=cleanData(JSON.parse(read('content.json')));
const count=manifest.sayaclar.arac-retired.size;
manifest.sayaclar.arac=count;
manifest.sayaclar.indekslenebilir-=retired.size;
const tally={};
for(const p of manifest.sayfalar.filter(p=>p.type==='arac'&&!p.noindex&&p.dosya.split('/').length===2))tally[p.category]=(tally[p.category]||0)+1;
function query(path){
 let result;
 api({url:'/api/mevzuat/v1/parametreler/'+path,method:'GET'},{setHeader(){},end(s){result=JSON.parse(s)}});
 return result;
}
const years=query('').yillar;
const series={};
for(const month of Object.keys(tufe.aylar).sort().reverse()){
 if(!years.includes(+month.slice(0,4)))continue;
 const d=query('?tarih='+month+'-01');
 const fields=[+d.asgari_ucret[0].net_aylik_tl,+d.sgk_prime_esas_kazanc[0].aylik_ust_sinir_tl,+d.ucret_gelir_vergisi.dilimler[0].kumulatif_matrah_ust_tl,tufe.aylar[month].yillik];
 assert(fields.every(Number.isFinite));
 const [net,cap,tax,inflation]=fields;
 series[month]={net,cap,tax,inflation};
}
assert(Object.keys(series).length);
const panels=[
 ['Ücret ve bordro','Net asgari ücret','maas-hesaplama','bordro-denetim','Bordromu denetle'],
 ['SGK ve işten ayrılma','Aylık SGK tavanı','isten-ayrilma-hesaplama','cikis-takvimi','Çıkış tarihlerini kıyasla'],
 ['Vergi ve beyan','İlk ücret diliminin üst sınırı','beyanname-hesaplama','dilim-kaymasi-hesaplama','Dilim kaymasını incele'],
 ['Alım gücü ve birikim','Yıllık TÜFE','enflasyon-hesaplama','birikim-hesaplama','Birikim planı oluştur']
];
const panelHTML='<div data-paneller><label>Gösterge dönemi <select>'+Object.keys(series).map(m=>'<option value="'+m+'">'+new Intl.DateTimeFormat('tr-TR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01'))+'</option>').join('')+'</select></label><div class="konu-izgara">'+panels.map(([name,label,url,other,action])=>'<div><a href="/'+url+'/"><strong>'+name+'</strong></a><small>'+label+'</small><output>—</output><svg width="100%" height="42" viewBox="0 0 220 42" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><small data-fark></small><a href="/'+other+'/">'+action+' →</a></div>').join('')+'</div><small role="status">Dönem verileri hazırlanıyor</small><script type="application/json">'+JSON.stringify(series)+'</script></div><script src="/paneller.js" defer></script>';
const css='[data-paneller] svg{color:var(--accent);display:block;max-width:320px}[data-paneller] a{color:var(--text);text-decoration:none}[data-paneller] a:hover{text-decoration:underline}[data-paneller] a:last-child{color:var(--accent);font-size:.93rem}[data-paneller] .konu-izgara>div{min-width:0}[data-paneller] strong{font-size:1.12rem}[data-paneller] [data-fark]{margin:0 0 1rem}[data-paneller]{margin:1.5rem 0}[data-paneller] .konu-izgara>div{padding:1.2rem;border-bottom:1px solid currentColor;border-color:color-mix(in srgb,currentColor 18%,transparent)}[data-paneller] small,[data-paneller] output{display:block;margin:.5rem 0}[data-paneller] output{font-size:1.55rem;font-weight:700;letter-spacing:-.025em;font-variant-numeric:tabular-nums}[data-paneller] select{font:inherit;color:inherit;background:transparent;border:1px solid currentColor;padding:.35rem .6rem;border-radius:.35rem}[data-paneller] option{color:CanvasText;background:Canvas}[data-modlar]{padding-block:1rem;scroll-margin-top:5rem}[data-modlar] a{display:inline-block;padding:.65rem;margin-right:.7rem}[data-modlar] a[aria-current=true]{font-weight:bold;border-bottom:2px solid}[data-modlar] iframe{width:100%;border:0;height:80vh}main[hidden]{display:none!important}';
put('paneller.css',css);
for(const name of ['paneller.js','modlar.js'])put(name,read('scripts/'+name));
function links(doc){
 for(const a of tag(doc,'a')){
  const href=attr(a,'href'), k=key(href);
  if(!gone(href))continue;
  let li=a.parentNode;
  while(li && li.tagName!=='li')li=li.parentNode;
  if(li && (cls(li,'project-card')&&tag(li,'a')[0]===a||(!modes[k]&&tag(li,'a').length===1&&serialize(li).trim()===serialize(a.parentNode).trim()&&a.parentNode===li)))remove(li);
  else if(modes[k])a.attrs.find(x=>x.name==='href').value=target(k);
  else replace(a,serialize(a));
 }
 for(const n of tag(doc,'script')){
  if(attr(n,'type')!=='application/ld+json')continue;
  const data=cleanData(JSON.parse(n.childNodes[0].value));
  n.childNodes[0].value=JSON.stringify(data).replaceAll('<','\\u003c');
 }
}
const modesFor={};
for(const [slug,[host,id,name]] of Object.entries(modes)){
 const doc=parse(read(slug+'/index.html'));
 links(doc);
 for(const n of all(doc,n=>['header','footer'].includes(n.tagName)&&n.parentNode.tagName==='body'||cls(n,'related')||cls(n,'breadcrumb')||n.tagName==='meta'&&!attr(n,'charset')&&attr(n,'name')!=='viewport'||n.tagName==='link'&&attr(n,'rel')!=='stylesheet'||n.tagName==='script'&&(!attr(n,'src')||/arama\.js|onay\.js|offline\.js/.test(attr(n,'src')))))remove(n);
 for(const a of tag(doc,'a'))if(!attr(a,'href')?.startsWith('#'))a.attrs.push({name:'target',value:'_top'});
 for(const n of all(doc,n=>n.attrs)){
  for(const x of n.attrs){
   if(!['href','src'].includes(x.name)||/^(?:#|https?:|\/|mailto:|data:)/.test(x.value))continue;
   const u=new URL(x.value,origin+'/modul/'+id+'/');
   x.value=(x.value.startsWith('../')?new URL(x.value,origin+'/'+slug+'/').pathname:u.pathname)+u.search+u.hash;
  }
 }
 for(const f of readdirSync(slug))if(/\.(js|css)$/.test(f)&&!f.includes('test'))put('modul/'+id+'/'+f,read(slug+'/'+f));
 (modesFor[host]??=[]).push({id,name,html:serialize(doc)});
}
function merge(host){
 const list=modesFor[host];
 if(!list)return '';
 return '<div class="wrap" data-modlar><nav aria-label="Hesap seçenekleri"><a href="#hesapla">Ana hesap</a>'+list.map(m=>'<a href="#mod-'+m.id+'">'+m.name+'</a><template id="mod-'+m.id+'" data-name="'+m.name+'">'+esc(m.html)+'</template>').join('')+'</nav><iframe hidden title="Hesap"></iframe></div><script src="/modlar.js" defer></script>';
}
function page(file,s){
 const doc=parse(s);
 links(doc);
 if(file==='index.html'){
  const section=all(doc,n=>attr(n,'id')==='projects')[0];
  replace(section,'<section class="projects" id="projects"><div class="wrap"><div class="section-head"><h2>Dört alanda karar desteği</h2><p>Dönemi seçin, göstergeleri karşılaştırın ve ilgili hesabı açın.</p></div>'+panelHTML+'<a class="btn" href="/araclar/">Tüm hesapları incele →</a></div></section>');
  for(const a of all(doc,n=>attr(n,'data-arac-sayisi')!=null))set(a,'Panelleri incele');
 }
 if(file==='araclar/index.html'){
  const intro=all(doc,n=>cls(n,'katalog-bas'))[0];
  set(tag(intro,'h1')[0],'Analiz panelleri ve hesaplar');
  set(tag(intro,'p')[0],'Ayın ilk günündeki ücret ve vergi göstergeleriyle o ayın yıllık enflasyonunu inceleyin.');
  replace(all(doc,n=>cls(n,'konu-izgara'))[0],panelHTML);
  const cards=all(doc,n=>cls(n,'project-card'));
  assert.equal(cards.length,count);
  for(const n of all(doc,n=>attr(n,'data-bolum')!=null||attr(n,'data-bolum-id')!=null)){
   const group=attr(n,'data-bolum')??attr(n,'data-bolum-id');
   const num=cards.filter(x=>!group||attr(x,'data-konu')===group).length;
   for(const sp of tag(n,'span')){
    if(cls(sp,'katalog-sayi'))set(sp,num+' araç');
    if(cls(sp,'chip-sayi'))set(sp,num);
   }
  }
 }
 if(file==='koray-oner/index.html'){
  for(const n of all(doc,n=>cls(n,'kd-alan'))){
   const cat=attr(n,'aria-labelledby').slice(5);
   set(tag(all(n,x=>cls(x,'kd-alan-sayi'))[0],'strong')[0],tally[cat]);
  }
  for(const n of all(doc,n=>attr(n,'id')==='buyume'))remove(n);
 }
 let html=serialize(doc);
 if(modesFor[key(file)]||file==='index.html'||file==='araclar/index.html'){
  html=html.replace('</head>','<link rel="stylesheet" href="/paneller.css"></head>').replace(/<main\b/,()=>merge(key(file))+'<main');
 }
 return html;
}
const oldCount=String(count+retired.size);
const adjust=s=>s.replaceAll('>'+oldCount+'</strong> hesaplama aracı','>'+count+'</strong> hesaplama aracı').replaceAll('>'+oldCount+'</strong> free calculators','>'+count+'</strong> free calculators').replaceAll('Bütün araçlar ('+oldCount+')','Bütün araçlar ('+count+')').replaceAll(oldCount+' Turkish payroll',count+' Turkish payroll').replace(new RegExp('\\b'+oldCount+'(?= (?:hesaplama |ücretsiz )?(?:araç|arac|calculator)|</dd>)','g'),count).replaceAll('Bordro, KDV, kıdem','Bordro, kıdem');
function files(dir=''){
 for(const item of readdirSync(dir||'.',{withFileTypes:true})){
  const f=dir?dir+'/'+item.name:item.name;
  if(item.isDirectory()){
   if(['tools','scripts','docs','api','node_modules','pagefind',out,'_cekirdek'].includes(f)||item.name.startsWith('.')&&item.name!=='.well-known'||retired.has(f))continue;
   files(f);continue;
  }
  if(!item.isFile()||f.endsWith('.cjs')||/^(?:\.|vercel\.json|CNAME|LICENSE|README|AGENTS|CLAUDE|SECURITY|CITATION|content\.json|ana-araclar\.json|offline-release\.js)/.test(f)&&!f.startsWith('.well-known/'))continue;
  if(f.startsWith('images/')&&[...retired].some(k=>item.name.startsWith(k+'-')))continue;
  if(!/\.(html|xml|txt|js|json|webmanifest)$/.test(f)){mkdirSync(dirname(join(out,f)),{recursive:true});copyFileSync(f,join(out,f));continue}
  let s=read(f);
  if(f.endsWith('.html'))s=page(f,s);
  if(f==='sw.js')s=s.replace('["/kdv-hesaplama/", "KDV"],','');
  if(f==='sitemap.xml')s=s.replace(/<url>[\s\S]*?<\/url>/g,x=>gone(x.match(/<loc>(.*?)<\/loc>/)?.[1])?'':x);
  if(f.startsWith('llms'))s=s.split('\n').filter(l=>!gone(l.match(/\]\((https:\/\/korayoner.dev\/[^)]+)/)?.[1])).join('\n');
  if(f==='arama-oneriler.json')s=JSON.stringify(cleanData(JSON.parse(s)));
  if(f==='atom.xml'||f==='feed.xml')s=s.replace(/<(entry|item)>[\s\S]*?<\/\1>/g,x=>gone(x.match(/<(?:id|link)>(.*?)</)?.[1])?'':x);
  s=s.replaceAll('otv-hesaplama/tarife.js','modul/satin-alma/tarife.js')
    .replaceAll('node emekli-calisan-maas-hesaplama/test.js','SGDP testi');
  if(f.endsWith('.js')&&!f.includes('sayi-testi'))for(const slug of Object.keys(modes))s=s.replaceAll(slug+'/',target(slug).slice(1));
  put(f,adjust(s));
 }
}
files();
for(const f of ['seri.json','altin.json','altin.js','grafik.css'])put('doviz-kurlari/'+f,read('doviz-kurlari/'+f));
put('content.json',adjust(JSON.stringify(manifest)));
put('ana-araclar.json','[]');
for(const f of ['build-offline.mjs','build-search.mjs']){
 put('scripts/'+f,read('scripts/'+f).replace('"/kdv-hesaplama/", ',''));
 if(f==='build-offline.mjs'||!process.argv.includes('--quick'))execFileSync(process.execPath,[join(out,'scripts',f)],{stdio:'inherit'});
}
rmSync(join(out,'scripts'),{recursive:true});
console.log(count,'araç',Object.keys(series).length,'dönem',tally);

for(const slug of retired){
 assert(!existsSync(join(out,slug,'index.html')));
 for(const file of ['sitemap.xml','feed.xml','atom.xml','llms.txt','llms-full.txt','content.json','arama-oneriler.json','sw.js','offline-release.js']){
  assert(!read(join(out,file)).includes('/'+slug+'/'),file+' → '+slug);
 }
}
for(const [slug,[host,id]] of Object.entries(modes)){
 const s=read(join(out,host,'index.html'));
 assert(s.includes('<template id="mod-'+id+'"'),slug);
 assert(existsSync(join(out,'modul',id,'script.js')));
}
