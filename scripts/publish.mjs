import {buildLabs,labs,labNav} from './lab-build.mjs';
import {parse,serialize,parseFragment} from 'parse5';
import {rmSync,readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync,copyFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import graphics from '../finans/grafik-verisi.js';
import {approvedMonths} from './panel-periods.mjs';
import verifyPanels from './panel-test.mjs';
import api from '../api/mevzuat/v1/parametreler.js';
import tufe from '../finans/tufe-serisi.js';

const root=fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);
const out='site-dist';
assert(!existsSync(out),'Yayın için temiz bir çalışma dizini gerekiyor');
const read=f=>readFileSync(f,'utf8');
const put=(f,s)=>{mkdirSync(dirname(join(out,f)),{recursive:true});writeFileSync(join(out,f),s)};
const modes={
 'finansal-emniyet-testi':['isten-ayrilma-hesaplama','dayanma','Gelir kesintisi'],
 'prim-ikramiye-vergisi':['maas-hesaplama','prim','Prim ve ikramiye'],
 'isveren-maliyeti-hesaplama':['maas-hesaplama','maliyet','İşveren maliyeti'],
 'fazla-mesai-hesaplama':['maas-hesaplama','mesai','Fazla mesai'],
 'cikis-takvimi':['isten-ayrilma-hesaplama','takvim','Çıkış takvimi'],
 'calisma-bicimi-karsilastirma':['teklif-karsilastirma','statu','Çalışma biçimi'],
 'issizlik-maasi-hesaplama':['isten-ayrilma-hesaplama','odenek','İşsizlik ödeneği'],
 'emekli-zammi-hesaplama':['ne-zaman-emekli-olurum','artis','Emekli zammı'],
 'emekli-ayligi-hesaplama':['ne-zaman-emekli-olurum','aylik','Emekli aylığı'],
 'sigortalilik-statuleri':['ne-zaman-emekli-olurum','sigorta','Sigortalılık'],
 'rapor-parasi-hesaplama':['isten-ayrilma-hesaplama','rapor','Rapor parası'],
 'bag-kur-ve-borclanma-hesaplama':['ne-zaman-emekli-olurum','primler','Prim ve borçlanma'],
 'serbest-meslek-makbuzu-hesaplama':['beyanname-hesaplama','makbuz','Serbest meslek'],
 'kredi-karti-borcu-hesaplama':['kredi-hesaplama','kart','Kart borcu'],
 'erken-kapatma-analizi':['kredi-hesaplama','erken','Erken kapatma'],
 'borc-kapatma-plani':['kredi-hesaplama','plan','Borç planı'],
 'borc-mu-birikim-mi':['birikim-hesaplama','oncelik','Borç veya birikim'],
 'pesin-mi-taksit-mi':['kredi-hesaplama','taksit','Peşin veya taksit'],
 'finansal-ikiz':['finansal-ozgurluk-hesaplama','ikiz','Finansal ikiz'],
 'nakit-akisi-analizi':['vergi-kamasi-hesaplama','akis','Nakit akışı'],
 'altin-mi-dolar-mi-mevduat-mi':['birikim-hesaplama','gecmis','Geçmiş getiriler'],
 'tl-mi-doviz-mi-hesaplama':['birikim-hesaplama','kur','Başabaş kur'],
 'kira-artisi-hesaplama':['ev-almak-mi-kiralamak-mi','kira','Kira artışı'],
 'asgari-ucret-zam-senaryosu':['zam-hesaplama','asgari','Asgari ücret senaryosu'],
 'reel-maas-hesaplama':['zam-hesaplama','reel','Reel maaş'],
 'emekli-calisan-maas-hesaplama':['maas-hesaplama','sgdp','Emekli çalışan'],
 'faiz-donusturucu':['kredi-hesaplama','oran','Faiz dönüşümü'],
 'ne-kadar-kredi-cekebilirim':['kredi-hesaplama','limit','Kredi limiti'],
 'kisisel-enflasyon':['enflasyon-hesaplama','sepet','Kişisel sepet'],
 'vadeli-mevduat-hesaplama':['birikim-hesaplama','vade','Vadeli mevduat'],
 'kira-getirisi-hesaplama':['ev-almak-mi-kiralamak-mi','yatirimci','Kira getirisi'],
};
const retired=new Set(['otv-hesaplama','vekalet-ucreti-hesaplama','fatura-olusturma','gecikme-zammi-hesaplama','veraset-ve-intikal-vergisi-hesaplama','mtv-hesaplama','engelli-arac-otv-istisnasi-hesaplama','nakit-koprusu','ucret-kar-payi-optimizasyonu','basabas-hesaplama','yatirim-fizibilite-hesaplama','dava-harci-hesaplama','icra-masrafi-hesaplama','kdv-hesaplama','gumruk-vergisi-hesaplama','doviz-kurlari',...Object.keys(modes)]);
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
manifest.sayaclar.indekslenebilir=manifest.sayfalar.filter(p=>!p.noindex).length;
manifest.sayaclar.metodoloji=manifest.sayfalar.filter(p=>p.type==='metodoloji').length;
const tally={};
for(const p of manifest.sayfalar.filter(p=>p.type==='arac'&&!p.noindex&&p.dosya.split('/').length===2))tally[p.category]=(tally[p.category]||0)+1;
function query(path){
 let result;
 api({url:'/api/mevzuat/v1/parametreler/'+path,method:'GET'},{setHeader(){},end(s){result=JSON.parse(s)}});
 return result;
}
const years=query('').yillar;
const reviewed=approvedMonths(JSON.parse(read('scripts/panel-donemleri.json')),years,query);
const series={};
const sources={};
for(const month of Object.keys(tufe.aylar).sort().reverse()){
 const fx=graphics.kur[month];
 const economic={inflation:tufe.aylar[month].yillik,monthly:tufe.aylar[month].aylik,
   fx:fx?{usd:fx.USD,date:fx.tarih}:null};
 if(month>='2026-01'){
   const record=reviewed.get(month);
   if(!record)continue;
   series[month]={...record.amounts,...economic};
   sources[record.from]=record.sources;
   continue;
 }
 if(!years.includes(+month.slice(0,4)))continue;
 const d=query('?tarih='+month+'-01');
 assert.equal(d.tarih,month+'-01');
 const [wage]=d.asgari_ucret;
 const [sgk]=d.sgk_prime_esas_kazanc;
 const [exit]=d.kidem_tazminati_tavani;
 const tariff=d.ucret_gelir_vergisi;
 for(const item of [wage,sgk,exit,tariff]){
   assert(item.gecerli_baslangic<=d.tarih && item.gecerli_son>=d.tarih);
   assert.equal(new URL(item.kaynak.url).protocol,'https:');
 }
 series[month]={
   net:+wage.net_aylik_tl,gross:+wage.brut_aylik_tl,cap:+sgk.aylik_ust_sinir_tl,
   severance:+exit.yillik_tavan_tl,tax:+tariff.dilimler[0].kumulatif_matrah_ust_tl,
   ...economic
 };
 const key=[wage,sgk,exit,tariff].map(item=>item.gecerli_baslangic).sort().at(-1);
 sources[key]={wage:wage.kaynak.url,cap:sgk.kaynak.url,severance:exit.kaynak.url,tax:tariff.kaynak.url};
}
const feed={version:1,through:Object.keys(series)[0],series};
verifyPanels(feed);
put('api/paneller/v1/seri.json',JSON.stringify({...feed,currency:'TRY',cpiThrough:tufe.sonAy,
 legislationThrough:[...reviewed.keys()].at(-1),
 units:{net:'TRY/month',gross:'TRY/month',cap:'TRY/month',tax:'TRY/year',severance:'TRY/service year',inflation:'% YoY',monthly:'% MoM',fx:'TRY/USD'},
 sources:{cpi:tufe.kaynakUrl,usd:graphics.kaynaklar.kurUrl,legislation:sources}}));
const panels=[
 ['Ücret ve bordro','Aylık net asgari ücret','net'],
 ['SGK ve işten ayrılma','Aylık prime esas kazanç tavanı','cap'],
 ['Vergi ve beyan','İlk ücret vergisi diliminin üst sınırı','tax'],
 ['Alım gücü ve birikim','Yıllık TÜFE değişimi','inflation']
];
const groups=[
 [
  [
   "maas-hesaplama",
   "Brüt ve net ücret"
  ],
  [
   "zam-hesaplama",
   "Zam ve reel ücret"
  ],
  [
   "teklif-karsilastirma",
   "İki iş teklifini kıyasla"
  ],
  [
   "bordro-denetim",
   "Bordro denetimi"
  ],
  [
   "memur-zammi-hesaplama",
   "Memur zammı"
  ]
 ],
 [
  [
   "isten-ayrilma-hesaplama",
   "İşten ayrılma paketi"
  ],
  [
   "kidem-tazminati-hesaplama",
   "Kıdem ve ihbar"
  ],
  [
   "iskur-genclik-programi-hesaplama",
   "İŞKUR Gençlik Programı"
  ],
  [
   "ne-zaman-emekli-olurum",
   "Emeklilik yolları"
  ],
  [
   "sgk-idari-para-cezasi-hesaplama",
   "SGK idari para cezaları"
  ]
 ],
 [
  [
   "beyanname-hesaplama",
   "Gelir vergisi beyannamesi"
  ],
  [
   "kira-geliri-vergisi-hesaplama",
   "Kira geliri vergisi"
  ],
  [
   "dilim-kaymasi-hesaplama",
   "Dilim kayması"
  ],
  [
   "vergi-kamasi-hesaplama",
   "Vergi kaması"
  ],
  [
   "mali-takvim",
   "Mali takvim"
  ]
 ],
 [
  [
   "enflasyon-hesaplama",
   "Enflasyon"
  ],
  [
   "birikim-hesaplama",
   "Birikim ve BES"
  ],
  [
   "kredi-hesaplama",
   "Kredinin gerçek maliyeti"
  ],
  [
   "ev-almak-mi-kiralamak-mi",
   "Ev almak veya kiralamak"
  ],
  [
   "finansal-ozgurluk-hesaplama",
   "Finansal özgürlük"
  ]
 ]
];
const slugs=groups.flat().map(([slug])=>slug);
assert.equal(new Set(slugs).size,count);
assert(slugs.every(k=>manifest.sayfalar.some(p=>p.dosya===k+'/index.html')));
const months=Object.keys(series);
const options=months.map(m=>'<option value="'+m+'">'+new Intl.DateTimeFormat('tr-TR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01'))+'</option>').join('');
function toolLinks(i){
   return groups[i].map(([slug,title])=>{
     const items=Object.values(modes).filter(([h])=>h===slug);
     return '<li><a href="/'+slug+'/">'+title+'</a>'+(!items.length?'':'<details><summary>'+items.length+' alt hesap</summary>'+items.map(([,id,t])=>'<a href="/'+slug+'/#mod-'+id+'">'+t+'</a>').join('')+'</details>')+'</li>';
   }).join('');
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
 '<p role="status"></p><small data-legend></small><div class="panel-grid">'+cards+'</div>'+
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
const css='[data-paneller] svg{color:var(--accent);display:block;max-width:320px}[data-paneller] a{color:var(--text);text-decoration:none}[data-paneller] a:hover{text-decoration:underline}[data-paneller] a:last-child{color:var(--accent);font-size:.93rem}[data-paneller] .konu-izgara>div{min-width:0}[data-paneller] strong{font-size:1.12rem}[data-paneller] [data-fark]{margin:0 0 1rem}[data-paneller]{margin:1.5rem 0}[data-paneller] .konu-izgara>div{padding:1.2rem;border-bottom:1px solid currentColor;border-color:color-mix(in srgb,currentColor 18%,transparent)}[data-paneller] small,[data-paneller] output{display:block;margin:.5rem 0}[data-paneller] output{font-size:1.55rem;font-weight:700;letter-spacing:-.025em;font-variant-numeric:tabular-nums}[data-paneller] select{font:inherit;color:inherit;background:transparent;border:1px solid currentColor;padding:.35rem .6rem;border-radius:.35rem}[data-paneller] option{color:CanvasText;background:Canvas}[data-modlar]{padding-block:1rem;scroll-margin-top:5rem}[data-modlar] a{display:inline-block;padding:.65rem;margin-right:.7rem}[data-modlar] a[aria-current=true]{font-weight:bold;border-bottom:2px solid}[data-modlar] iframe{width:100%;border:0;height:80vh}main[hidden]{display:none!important}';

put('paneller.js','(() => {\n'+read('scripts/panel-model.js')+'\n'+read('scripts/paneller.js')+'\n})();');
put('modlar.js',read('scripts/modlar.js'));
const anchors={'maas-tazminat':'net',calisma:'cap','emeklilik-sosyal-guvenlik':'cap','vergi-belge':'tax','kredi-finans':'inflation',birikim:'inflation',konut:'inflation'};
function links(doc){
 for(const n of all(doc,n=>cls(n,'rehber-konu')&&['isletme','hukuk'].includes(attr(n,'id'))))remove(n);
 for(const a of tag(doc,'a')){
  const href=attr(a,'href'), k=key(href);
  if(/(?:rehber\/|^)#(?:isletme|hukuk)$/.test(href)){remove(a);continue}
  if(/araclar\/#/.test(href)&&/aracı incele/.test(serialize(a)))set(a,'Paneli incele');
  if(!gone(href))continue;
  let li=a.parentNode;
  while(li && li.tagName!=='li')li=li.parentNode;
  if(li && (!modes[k]&&a.parentNode.tagName==='h3'||cls(li,'project-card')&&tag(li,'a')[0]===a||(!modes[k]&&tag(li,'a').length===1&&serialize(li).trim()===serialize(a.parentNode).trim()&&a.parentNode===li)))remove(li);
  else if(modes[k])a.attrs.find(x=>x.name==='href').value=target(k);
  else replace(a,serialize(a));
 }
 for(const n of tag(doc,'script')){
  if(attr(n,'type')!=='application/ld+json')continue;
  const data=cleanData(JSON.parse(n.childNodes[0].value));
  n.childNodes[0].value=JSON.stringify(data).replaceAll('<','\\u003c');
 }
}
function paths(s){
 s=s.replaceAll('mtv-hesaplama/tarife.js','finans/tasit-tarife.js')
    .replaceAll('mtv: { ad: "MTV hesaplama", yol: "mtv-hesaplama/" },','')
    .replaceAll('[ARAC.mtv]','[]')
    ;
 for(const slug of Object.keys(modes)) s=s.replaceAll(slug+'/',target(slug).slice(1));
 return s;
}
const modesFor={};
for(const [slug,[host,id,name]] of Object.entries(modes)){
 const doc=parse(read(slug+'/index.html'));
 if(id==='dayanma'){
   const method=parse(read(slug+'/metodoloji/index.html'));
   const content=tag(method,'main')[0];
   for(const n of all(content,n=>['nav','h1','script'].includes(n.tagName)||cls(n,'related')))remove(n);
   const ref=tag(doc,'a').find(n=>attr(n,'href')==='metodoloji/');
   if(ref)replace(ref.parentNode,'<details><summary>Yöntem, dayanaklar ve testler</summary>'+serialize(content)+'</details>');
 }
 links(doc);
 for(const n of all(doc,n=>['header','footer'].includes(n.tagName)&&n.parentNode.tagName==='body'||cls(n,'related')||cls(n,'yerel-menu')||cls(n,'breadcrumb')||n.tagName==='meta'&&!attr(n,'charset')&&attr(n,'name')!=='viewport'||n.tagName==='link'&&attr(n,'rel')!=='stylesheet'||n.tagName==='script'&&(!attr(n,'src')||/arama\.js|onay\.js|offline\.js/.test(attr(n,'src')))))remove(n);
 for(const a of tag(doc,'a'))if(!attr(a,'href')?.startsWith('#'))a.attrs.push({name:'target',value:'_top'});
 for(const n of all(doc,n=>n.attrs)){
  for(const x of n.attrs){
   if(!['href','src'].includes(x.name)||/^(?:#|https?:|\/|mailto:|data:)/.test(x.value))continue;
   const u=new URL(x.value,origin+'/modul/'+id+'/');
   x.value=(x.value.startsWith('../')?new URL(x.value,origin+'/'+slug+'/').pathname:u.pathname)+u.search+u.hash;
  }
  if(n.tagName==='a'&&attr(n,'href')?.startsWith('/modul/'+id+'/test.js'))n.attrs.find(x=>x.name==='href').value='https://github.com/onerkoray/onerkoray.github.io/blob/main/'+slug+'/test.js';
 }
 for(const f of readdirSync(slug))if(/\.(js|css)$/.test(f)&&!f.includes('test'))put('modul/'+id+'/'+f,paths(read(slug+'/'+f))+(id==='ikiz'&&f==='style.css'?'\n#gelecek{overflow-x:auto;max-width:100%}':''));
 (modesFor[host]??=[]).push({id,name,html:serialize(doc)});
}
function merge(host){
 const list=modesFor[host];
 if(!list)return '';
 return '<div class="wrap" data-modlar><nav aria-label="Hesap seçenekleri"><a href="#hesapla">Ana hesap</a>'+list.map(m=>'<a href="#mod-'+m.id+'">'+m.name+'</a><template id="mod-'+m.id+'" data-name="'+m.name+'">'+esc(m.html)+'</template>').join('')+'</nav><iframe hidden title="Hesap"></iframe></div><script src="/modlar.js" defer></script>';
}
const labBundle=['panel-model.js','lab-model.js','laboratuvar.js'].map(f=>read('scripts/'+f)).join('\n');
put('laboratuvar.js','(() => {\n'+labBundle+'\n})();');
put('paneller.css',css+read('scripts/analiz.css')+read('scripts/lab.css'));
const stamp=createHash('sha256').update(read('scripts/publish.mjs')).update(read('scripts/analiz.css')).update(read('scripts/paneller.js')).update(read('scripts/panel-model.js')).update(labBundle).update(read('scripts/lab.css')).update(read('scripts/lab-build.mjs')).digest('hex').slice(0,8);
function page(file,s){
 if(file==='makaleler/kademeli-emeklilik-tablosu-teklifler/index.html'){
   const pdf=s.match(/https:\/\/www\.emadder\.org\.tr\/uploads\/[\w.]+\.pdf/);
   if(pdf)s=s.replace('href= + PDF + ','href="'+pdf[0]+'"');
 }
 const doc=parse(s);
 links(doc);
 if(file==='index.html'){
  const section=all(doc,n=>attr(n,'id')==='projects')[0];
  replace(section,'<section class="projects" id="projects"><div class="wrap"><div class="section-head"><h2>Dört alanda karar desteği</h2><p>Dönemi seçin, göstergeleri karşılaştırın ve ilgili hesabı açın.</p></div>'+panelHTML(false)+'<a class="btn" href="/araclar/">Tüm hesapları incele →</a></div></section>');
  for(const a of all(doc,n=>attr(n,'data-arac-sayisi')!=null))set(a,'Panelleri incele');
 }
 if(file==='araclar/index.html'){
  const intro=all(doc,n=>cls(n,'katalog-bas'))[0];
  set(tag(intro,'h1')[0],'Ekonomik Analiz Laboratuvarı');
  remove(all(doc,n=>cls(n,'konu-katalog'))[0]);
  set(tag(intro,'p')[0],'Dönemleri karşılaştırın veya bir panel açıp kendi tutarlarınızla hesaplayın.');
  for(const n of all(doc,n=>cls(n,'katalog-cipler')||cls(n,'katalog-durum')||attr(n,'id')==='tum-araclar'||attr(n,'src')?.includes('katalog.js')))remove(n);
  replace(all(doc,n=>cls(n,'konu-izgara'))[0],labNav(panels,-1)+panelHTML(true));
 }
 if(file==='koray-oner/index.html'){
  for(const n of all(doc,n=>cls(n,'kd-alan'))){
   const cat=attr(n,'aria-labelledby').slice(5);
   set(tag(all(n,x=>cls(x,'kd-alan-sayi'))[0],'strong')[0],tally[cat]);
  }
  for(const n of all(doc,n=>attr(n,'id')==='buyume'))remove(n);
 }
 let html=serialize(doc);
 if((file===key(file)+'/index.html'&&modesFor[key(file)])||file==='index.html'||file==='araclar/index.html'){
  html=html.replace('</head>','<link rel="stylesheet" href="/paneller.css"></head>').replace(/<main\b/,()=>merge(key(file))+'<main');
 }
 return html.replace(/(\/(?:paneller\.(?:css|js)|script\.js|finans\/mali-takvim\.js|modul\/[\w-]+\/[\w-]+\.(?:js|css)))(?:\?v=[a-f0-9]+)?(?=")/g,(_,path)=>path+'?v='+stamp);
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
  if(['veraset','yargi-arayuz','yargi-gideri'].some(n=>f==='finans/'+n+'.js'||f==='finans/'+n+'-test.js'))continue;
  if(!item.isFile()||f.endsWith('.cjs')||/^(?:\.|vercel\.json|CNAME|LICENSE|README|AGENTS|CLAUDE|SECURITY|CITATION|content\.json|ana-araclar\.json|offline-release\.js)/.test(f)&&!f.startsWith('.well-known/'))continue;
  if(f.startsWith('images/')&&[...retired].some(k=>item.name.startsWith(k+'-')))continue;
  if(!/\.(html|xml|txt|js|json|webmanifest)$/.test(f)){mkdirSync(dirname(join(out,f)),{recursive:true});copyFileSync(f,join(out,f));continue}
  let s=read(f);
  if(f.endsWith('.html'))s=page(f,s);
  if(f==='finans/gecikme-zammi.js')s=s.replace('gecikme-zammi-hesaplama/','makaleler/vergi-borcunu-geciktirmek-karli-mi/');
  if(f==='araclar/index.html')s=s.replace('Hesaplama Araçları: Maaş, Vergi, Kredi','Analiz panelleri ve hesaplar').replace(/Maaş ve tazminat, vergi ve belge, kredi ve finans için hesaplama araçları; kategoriye göre, güncelleme tarihi ve metodolojisiyle\./g,'Ücret, SGK, vergi ve alım gücü için dönem karşılaştırmaları, TÜFE ile reel değişim ve yöntem notları.');
  if(f.endsWith('sayi-testi.js'))s=s.replaceAll('../../mtv-hesaplama/','../../araclar/').replaceAll('../../otv-hesaplama/','../../araclar/').replaceAll('otv-hesaplama/tarife.js','araç tarifesi').replaceAll('fatura-olusturma/','fatura modülü · ').replaceAll('../../fazla-mesai-hesaplama/','../../maas-hesaplama/#mod-mesai');
  if(f==='sw.js')s=s.replace('["/kdv-hesaplama/", "KDV"],','');
  if(f==='sitemap.xml')s=s.replace(/<url>[\s\S]*?<\/url>/g,x=>gone(x.match(/<loc>(.*?)<\/loc>/)?.[1])?'':x);
  if(f.startsWith('llms'))s=s.split('\n').filter(l=>!gone(l.match(/\]\((https:\/\/korayoner.dev\/[^)]+)/)?.[1])).join('\n');
  if(f==='arama-oneriler.json')s=JSON.stringify(cleanData(JSON.parse(s)));
  if(f.endsWith('atom.xml')||f.endsWith('feed.xml'))s=s.replace(/<(entry|item)>[\s\S]*?<\/\1>/g,x=>gone(x.match(/<(?:id|link)>(.*?)</)?.[1])?'':x);
  for(const [fragment,panel] of Object.entries(anchors))s=s.replaceAll('araclar/#'+fragment,'araclar/#panel-'+panel);
  s=s.replaceAll('../emekli-zammi-hesaplama/favicon.svg','../favicon.svg')
    .replaceAll('node emekli-calisan-maas-hesaplama/test.js','SGDP testi')
    .replaceAll('KDV ve tevkifat, stopaj, kira geliri, veraset, MTV ve ÖTV','ücret vergisi, dilim kayması ve kira geliri')
    .replaceAll('kira geliri, fatura.','kira geliri.')
    .replaceAll('mtv-hesaplama/tarife.js','finans/tasit-tarife.js');
  if(f.endsWith('.js')&&!f.includes('sayi-testi'))s=paths(s);
  put(f,adjust(s));
 }
}
put('finans/tasit-tarife.js',read('mtv-hesaplama/tarife.js'));
files();
buildLabs({feed,panels,manifest,put,read:f=>read(join(out,f)),stamp,options,links:toolLinks});
for(const f of ['seri.json','altin.json','altin.js','grafik.css'])put('doviz-kurlari/'+f,read('doviz-kurlari/'+f));
put('content.json',adjust(JSON.stringify(manifest)));
put('ana-araclar.json','[]');
for(const f of ['build-offline.mjs','build-search.mjs']){
 put('scripts/'+f,read('scripts/'+f).replace('"/kdv-hesaplama/", ',''));
 if(f==='build-offline.mjs'||!process.argv.includes('--quick'))execFileSync(process.execPath,[join(out,'scripts',f)],{stdio:'inherit'});
}
rmSync(join(out,'scripts'),{recursive:true});
console.log(count,'araç',Object.keys(series).length,'dönem',tally);

for(const k of slugs)assert(existsSync(join(out,k,'index.html')),k);
const rendered=parse(read(join(out,'araclar/index.html')));
assert.equal(all(rendered,n=>attr(n,'id')?.startsWith('panel-')).length,4);
assert.equal(all(rendered,n=>attr(n,'href')?.includes('/#mod-')).length>=Object.keys(modes).length,true);
for(const slug of retired){
 if(slug!=='doviz-kurlari')assert(!existsSync(join(out,slug)),slug);
 assert(!existsSync(join(out,slug,'index.html')));
 for(const file of ['araclar/atom.xml','sitemap.xml','feed.xml','atom.xml','llms.txt','llms-full.txt','content.json','arama-oneriler.json','sw.js','offline-release.js']){
  assert(!read(join(out,file)).includes('/'+slug+'/'),file+' → '+slug);
 }
}
for(const [slug,[host,id]] of Object.entries(modes)){
 const s=read(join(out,host,'index.html'));
 assert(s.includes('<template id="mod-'+id+'"'),slug);
 assert(existsSync(join(out,'modul',id,'script.js')));
}
