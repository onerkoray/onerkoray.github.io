import assert from 'node:assert/strict';
import {checkLab} from './lab-test.mjs';

export const labs = [
  {slug:'ucret', question:'Zamdan sonra alım gücüm ne kadar değişti?',
   intro:'Net asgari ücretin seyrini fiyatlarla karşılaştırın. Kendi ücretiniz için aynı alım gücünü sağlayacak zammı bulun.',
   fields:['Başlangıç net ücreti (TL)','Son ayda zam (%)',30,-99,500,1],
   legend:['Net asgari ücret','TÜFE ile korunan asgari ücret','Ücretim'],
   hint:'Önceki aylarda ücret sabit kalır. Zam yalnızca son ayda uygulanır.',
   method:'Alım gücünü koruyan son ücret, ilk ücret ile dönem fiyat katsayısının çarpımıdır. Reel değişim için zamlı ücret bu eşiğe bölünür ve 1 çıkarılır. Vergi ve kesintilerden sonraki ücretleri karşılaştırın.',
   sources:['wage']},
  {slug:'sgk', question:'Tavan, kıdem hesabımı ne kadar sınırlar?',
   intro:'SGK prim tavanı ile kıdem tavanını ayrı izleyin. Aynı ücret ve hizmet süresi için iki farklı ayrılış tarihini kıyaslayın.',
   fields:['Aylık giydirilmiş brüt (TL)','Tam hizmet yılı',5,1,50,1],
   legend:['SGK tavanı / ay','Kıdem tavanı / yıl','Senaryo · toplam brüt kıdem'],
   hint:'Hak kazanıldığı varsayılır. Yalnız tam yıllar hesaba girer. Damga vergisi düşülmez.',
   method:'Her ay için giydirilmiş brüt ücret ile o ayın kıdem tavanından küçük olanı tam hizmet yılıyla çarparız. Tavan kaybı, sınırsız örnekle aradaki farktır. SGK göstergesi aylık prime esas kazanç sınırıdır ve kıdem hesabına girmez. Üç çizginin zaman birimleri farklıdır.',
   sources:['cap','severance']},
  {slug:'vergi', question:'Ücretim ilk vergi dilimini hangi ay aşar?',
   intro:'İlk dilimin üst sınırını, fiyatlarla birlikte artsaydı ulaşacağı düzey ve biriken matrahınızla karşılaştırın.',
   fields:['Aylık vergi matrahı (TL)'],
   legend:['İlk dilim sınırı','TÜFE ile taşınan sınır','Birikmiş matrah'],
   hint:'Matrah brüt ücret değildir. Ocaktan itibaren her ay aynı matrahı varsayıyoruz.',
   method:'Takvim yılı başında toplam sıfırlanır. Aşım, yılın ilk ayından itibaren biriken matrahın ilk sınırı geçtiği ilk aydır. Eşitlik aşım sayılmaz. Son ayın tarifesiyle yılın tamamı için varsayımsal eşik hesabı yapılır. İstisna, kesinti veya ödenecek vergi hesaplanmaz.',
   sources:['tax']},
  {slug:'birikim', question:'Birikimim enflasyon karşısında ne kazandı?',
   intro:'Aynı tutarı faizsiz TL, dolar ve aylık bileşik getiriyle izleyin. Alım gücünü korumak için gereken getiriyi hesaplayın.',
   fields:['Başlangıç birikimi (TL)','Aylık net getiri (%)',2,-10,10,0.1],
   legend:['Faizsiz TL','Doların TL karşılığı','Bileşik getiri'],
   hint:'Net getiri her ay sabittir. Kur makası, ek maliyet ve nakit akışı yoktur.',
   method:'Her ay tutar (1 + aylık net getiri) ile çarpılır. Eşik getiri, fiyat katsayısının ay farkı derecesinden kökünden 1 çıkarılarak bulunur. Dolar karşılığı, ay sonlarındaki son iş günü TCMB satış kurlarının oranıyla hesaplanır. Kur yoksa çizgi kesilir. Sonuç geçmiş dönem karşılaştırmasıdır, yatırım tavsiyesi içermez.',
   sources:[]}
];
const title = 'Ekonomik Analiz Laboratuvarı';
const home = 'https://korayoner.dev';
const path = slug=>'/araclar/'+slug+'/';
const escape = s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
export function labNav(panels,index=-1){
  return '<nav class="lab-nav" aria-label="Analiz panelleri">'+labs.map(({slug},i)=>
    '<a href="'+path(slug)+'"'+(index===i?' aria-current="page"':'')+'>'+panels[i][0]+'</a>').join('')+'</nav>';
}

export function buildLabs({feed,panels,manifest,put,read,stamp,options,links}) {
  checkLab(feed);
  const hub=read('araclar/index.html');
  const parent=manifest.sayfalar.find(p=>p.dosya==='araclar/index.html');
  parent.title=title;
  parent.description='Dört panelde ücret, SGK, vergi ve birikim senaryolarını aylık verilerle karşılaştırın.';
  let sitemap=read('sitemap.xml');
  const data=JSON.parse(read('api/paneller/v1/seri.json'));
  const sourceNames={wage:'ÇSGB · Asgari ücret',cap:'SGK · Prim tavanı',severance:'ÇSGB · Kıdem tavanı',tax:'GİB · Gelir vergisi tarifesi'};
  const latest=Object.entries(data.sources.legislation).filter(([k])=>k.slice(0,7)<=feed.through).sort(([a],[b])=>b.localeCompare(a))[0][1];
  const head=(s,name,desc,url,sub)=>{
    const graph=JSON.parse(s.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const page=graph['@graph'].find(x=>x['@type']==='CollectionPage');
    Object.assign(page,{name,description:desc,url,'@id':url+'#sayfa'});
    if(sub){
      page['@type']='WebPage';
      delete page.mainEntity;
      const crumb=graph['@graph'].find(x=>x['@type']==='BreadcrumbList');
      crumb['@id']=url+'#breadcrumb';
      crumb.itemListElement.push({'@type':'ListItem',position:3,name,item:url});
    }
    return s.replace(/<title>.*?<\/title>/,'<title>'+name+' | Koray Öner</title>')
      .replace(/(<meta (?:property|name)="(?:og:title|twitter:title)" content=")[^"]+/g,'$1'+name+' — Koray Öner')
      .replace(/(<meta (?:property|name)="(?:description|og:description|twitter:description)" content=")[^"]+/g,'$1'+escape(desc))
      .replace(/(<(?:link rel="canonical" href|meta property="og:url" content)=")[^"]+/g,'$1'+url)
      .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/,'<script type="application/ld+json">'+JSON.stringify(graph)+'</script>');
  };
  put(parent.dosya,head(hub,title,parent.description,parent.url,false));
  for(const [i,lab] of labs.entries()){
    const [name,,kind]=panels[i];
    const url=home+path(lab.slug), file=path(lab.slug).slice(1)+'index.html';
    const [amount,rate,initial,min,max,step]=lab.fields;
    const sources=lab.sources.map(k=>[latest[k],sourceNames[k]]);
    sources.push([data.sources.cpi,'TCMB · TÜFE']);
    if(i===3)sources.push([data.sources.usd,'TCMB · Döviz kurları']);
    const content=`<main id="main" class="wrap lab">
      <nav class="breadcrumb" aria-label="Konum"><a href="/">Ana Sayfa</a> › <a href="/araclar/">Araçlar</a> › ${name}</nav>
      ${labNav(panels,i)}
      <h1>${name}</h1><p class="lab-lead">${lab.intro}</p>
      <div class="lab-controls">
        <label>Başlangıç<select data-start>${options}</select></label><label>Bitiş<select data-end>${options}</select></label>
        <div class="lab-period">${['12 ay','24 ay','Tümü'].map((v,k)=>'<button type="button" data-months="'+[12,24,0][k]+'">'+v+'</button>').join('')}</div>
        <label>Ölçek<select data-scale><option value="real">Reel TL</option><option value="nominal">Nominal TL</option></select></label>
        <small role="status"></small>
      </div>
      <div class="lab-kpis"></div>
      <a class="lab-skip" href="#senaryo">Kendi senaryomu hesapla ↓</a>
      <div class="lab-body">
        <section class="lab-chart"><h2>${['Ücret ve fiyatlar','Tavanlar ve brüt kıdem','Dilim ve biriken matrah','Birikimin değeri'][i]}</h2>
          <p data-unit></p><div class="lab-legend">${lab.legend.map((l,j)=>'<button type="button" aria-pressed="true" data-line="'+j+'">'+l+'</button>').join('')}</div>
          <svg class="lab-plot" role="img" aria-label="Aylık karşılaştırma. Değerleri aşağıdaki ay seçicisiyle inceleyin."></svg>
          <input type="range" min="0" step="1" aria-label="Grafikte okunacak ay">
          <div class="lab-read" aria-live="polite"></div>
        </section>
        <section class="lab-case" id="senaryo"><h2>Senaryo A</h2>
          <label>${amount}<input type="number" min="1" max="1000000000" step="0.01" inputmode="decimal" data-amount required></label>
          ${rate?`<label>${rate}<input type="number" min="${min}" max="${max}" step="0.01" value="${initial}" data-rate required></label>`:''}
          <small>${lab.hint}</small><div class="lab-answer" aria-live="polite"></div>
          <button type="button" data-reset>Örneğe dön</button> <a href="#kiyas">B ile kıyasla ↓</a>
        </section>
      </div>
      <section class="lab-detail duo" id="kiyas">
        <h2>İki senaryoyu karşılaştırın</h2>
        <p>İki hesap da seçili dönemi kullanır. Ana grafik ve aylık CSV, A senaryosunu izler.</p>
        <p>Hızlı seçimler döneme göre hesaplanır. ${kind==='tax'?'İlk dilim sınırı ay sayısına bölünür ve kuruşa aşağı yuvarlanır.':kind==='cap'?'Alt ve üst örnekler kıdem tavanının %20 altı ve üstüdür.':'Oranlar iki ondalığa yuvarlanır.'} Dönem değişince seçim tutarınız veya oranınız korunur.</p>
        <div class="pairs">
          ${['A','B'].map(letter=>`<fieldset><legend>Senaryo ${letter}</legend>
            <label>${amount}<input type="number" min="1" max="1000000000" step="0.01" inputmode="decimal" data-x="${letter}" required></label>
            ${rate?`<label>${rate}<input type="number" min="${min}" max="${max}" step="0.01" data-y="${letter}" required></label>`:''}
            <div role="group" aria-label="Senaryo ${letter} hızlı seçimleri" data-picks="${letter}"></div>
          </fieldset>`).join('')}
        </div>
        <button type="button" class="btn" data-copy>A’yı B’ye aktar</button>
        <p data-diff role="note" aria-live="polite"></p>
        <div class="veri-tablo" tabindex="0" data-pair></div>
      </section>
      <section class="lab-detail"><h2>Duyarlılık analizi</h2>
        <p data-sweep-note></p><div data-sweep></div>
      </section>
      <section class="lab-detail"><h2>Tarihsel kırılmalar</h2>
        <p data-history-note></p><div class="veri-tablo" tabindex="0" data-history></div>
        <small>Ardışık gözlemler mutlak değişim büyüklüğüne göre sıralanır. Eşitlikte son ay öne alınır. Bu betimsel sıralama bir istatistiksel kırılma testi veya neden açıklaması değildir.</small>
      </section>
      <section class="lab-detail"><h2>Veri ve revizyon geçmişi</h2>
        <p data-ledger-status>Arşiv kontrol ediliyor.</p>
        <div data-ledger hidden><p data-update></p>
          <div class="veri-tablo" tabindex="0" data-records></div>
          <p data-revision-note></p><div class="veri-tablo" tabindex="0" data-revisions></div>
        </div>
        <p>Her ayın 10’undan itibaren önceki ayın verisi aranır.
          <a data-ledger-link href="/api/paneller/v1/${lab.slug}.json">Panel API’si (JSON)</a></p>
      </section>
      <section class="lab-detail"><h2>${lab.question}</h2><p data-explain></p>
        <div class="veri-tablo" tabindex="0" data-sensitivity></div>
      </section>
      <details class="lab-detail"><summary>Aylık veriler ve CSV</summary><button class="btn" data-csv>CSV indir</button>
        <div class="veri-tablo" tabindex="0" data-table></div></details>
      <details class="lab-detail"><summary>Hesap yöntemi ve kaynaklar</summary>
        <p>${lab.method}</p><p>Reel tutarlar başlangıç ayı fiyatlarıyladır. Nominal tutarı, başlangıçtan sonraki ayların (1 + aylık TÜFE / 100) çarpımına böleriz. Yuvarlama yalnız gösterimdedir. Mevzuat verileri ayın ilk gününü esas alır. Senaryolar kişisel hak tespiti veya tahmin içermez.</p>
        <p>${sources.map(([href,label])=>'<a href="'+escape(href)+'">'+label+'</a>').join(' · ')} · <a href="/api/paneller/v1/seri.json">Aylık API ve dönem kaynakları</a></p>
        <p>Son ortak ay ${feed.through} · Hazırlayan <a href="/hakkimda/">Koray Öner</a> · Girdiğiniz tutarlar tarayıcınızda hesaplanır.</p></details>
      <section class="lab-detail"><h2>İlgili hesaplar</h2><ul class="lab-tools">${links(i)}</ul></section>
      <noscript>Senaryo hesabı ve grafik için JavaScript’i etkinleştirin.</noscript>
      <script type="application/json" id="lab-data">${JSON.stringify({kind,feed})}</script>
      <script src="/laboratuvar.js?v=${stamp}" defer></script></main>`;
    const shell=hub.replace(/<main id="main">[\s\S]*?<\/main>/,()=>content).replace(/(src|href)="\.\.\//g,'$1="/');
    const html=head(shell,name,lab.intro,url,true);
    assert(html.includes('id="lab-data"') && html.includes('rel="canonical" href="'+url+'"'));
    assert(!html.includes('src="../') && !html.includes('href="../'));
    put(file,html);
    manifest.sayfalar.push({...parent,title:name,imageTitle:name+' — Koray Öner',url,dosya:file,parent:parent.url,
      description:lab.intro,published:null,updated:null,updatedAt:null});
    sitemap=sitemap.replace('</urlset>','<url><loc>'+url+'</loc></url>\n</urlset>');
    assert(sitemap.includes('<loc>'+url+'</loc>'));
  }
  manifest.sayaclar.indekslenebilir=manifest.sayfalar.filter(p=>!p.noindex).length;
  put('sitemap.xml',sitemap);
}
