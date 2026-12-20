// Günlük iş tüm serileri doğrulamadan yayındaki özeti değiştirmez.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
const host='https://veri.korayoner.dev';
const file='scripts/ekonomi.json';
const list=[
 ['bis-tufe-yillik-tr','Yıllık TÜFE','yuzde'],
 ['bis-politika-faizi-tr','Politika faizi','yuzde'],
 ['eurostat-issizlik-aylik-tr','İşsizlik oranı','yuzde'],
 ['bis-reel-efektif-kur-tr','Reel efektif kur','endeks'],
 ['eurostat-sanayi-uretimi-tr','Sanayi üretimi','endeks'],
 ['bis-reel-konut-fiyat-tr','Reel konut fiyatı','endeks',4]
];
function validate({period,values},unit,n){
  assert.match(period,n===4?/^\d{4}-Q[1-4]$/:/^\d{4}-(0[1-9]|1[0-2])$/);
  assert.equal(values.length,n+1);
  assert(values.every(v=>Number.isFinite(v)&&(unit!=='endeks'||v>0)));
}
async function get([id,,unit,n=12],old){
  let response;
  for(let i=0;i<3;i++){
    try{
      response=await fetch(host+'/api/v1/seri/'+id+'.json',{signal:AbortSignal.timeout(10000),redirect:'error'});
      assert(response.ok,String(response.status));
      break;
    }catch(e){if(i===2)throw e;await wait(1000*(i+1))}
  }
  const s=await response.json();
  assert(s.id===id && s.surum===1 && s.kaynak.id===id.split('-')[0] && s.ulke==='TUR' && s.izin.gosterim && s.izin.api);
  assert(s.birim===unit && s.carpan===1 && s.siklik===(n===4?'ceyreklik':'aylik') && s.deger_turu==='gozlem');
  const rows=s.gozlemler.slice(-n-1);
  const period=rows.at(-1).donem;
  const end=Number(period.slice(0,4))*n+Number(period.slice(-2).replace('Q',''))-1;
  const values=rows.map(({donem,deger},i)=>{
    const k=end-n+i;
    assert.equal(donem,Math.floor(k/n)+'-'+(n===4?'Q'+(k%n+1):String(k%n+1).padStart(2,'0')));
    assert.match(String(deger),/^-?\d+(\.\d+)?$/);
    return Number(deger);
  });
  validate({period,values},unit,n);
  assert(!old||period>=old.period,id+' dönemi geriledi');
  return [id,{period,values}];
}
const fmt=x=>x.toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2});
function item([id,name,unit,n=12],data){
  const {period,values}=data[id];
  validate(data[id],unit,n);
  const last=values.at(-1),rate=unit==='yuzde';
  const change=rate?last-values[0]:100*(last/values[0]-1);
  const low=Math.min(...values),high=Math.max(...values);
  const points=values.map((v,i)=>[2+144*i/n,high===low?17:31-28*(v-low)/(high-low)].map(x=>x.toFixed(1)).join(','));
  const date=n===4?period.slice(0,4)+' Ç'+period.at(-1):new Intl.DateTimeFormat('tr-TR',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(period+'-01'));
  const delta=(Math.abs(change)<.005?'':change<0?'−':'+')+(rate?'':'%')+fmt(Math.abs(change))+(rate?' puan':'');
  return `<li><a href="${host}/gosterge/${id}"><span>${name}</span><strong>${rate?'%':''}${fmt(last)}</strong>
    <svg viewBox="0 0 150 34" aria-hidden="true"><polyline points="${points.join(' ')}"/><circle cx="146" cy="${points.at(-1).split(',')[1]}" r="3"/></svg>
    <span class="eko-fark">${delta}</span><small>${date} · ${id.startsWith('bis-')?'BIS':'Eurostat'}</small></a></li>`;
}
const old=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{};
const update=process.argv.includes('--update');
const data=update?Object.fromEntries(await Promise.all(list.map(row=>get(row,old[row[0]])))):old;
const html=`<!-- EKONOMI -->
        <section class="eko" aria-labelledby="eko-title">
          <div class="eko-head"><h2 id="eko-title">Türkiye ekonomisi</h2><div class="eko-actions"><button type="button" hidden aria-expanded="false" aria-controls="eko-real">Alım gücünü hesapla</button><button type="button" hidden aria-expanded="false" aria-controls="eko-view">Dönemleri incele</button><a href="${host}/gezgin#g=${list.slice(0,3).map(r=>r[0]).join(',')}&amp;s=aylik">Veri Gezgini →</a></div></div>
          <section hidden id="eko-real" aria-label="Alım gücü senaryosu">
            <div class="real-head">
              <label>12 aylık dönem<select id="real-period"></select></label>
              <div>Yıllık TÜFE <strong id="real-rate"></strong></div>
              <button type="button">Örneğe dön</button>
            </div>
            <p>Başlangıç tutarlarını ve yıllık oranları değiştirin. Tutarlar yalnızca bu sayfada hesaplanır.</p>
            <div class="real-grid">
              <section aria-label="Net ücret">
                <h3>Aylık net ücret</h3>
                <div class="real-fields">
                  <label>İlk ay (TL)<input type="text" inputmode="decimal" autocomplete="off" maxlength="18" value="40.000"></label>
                  <label>Yıllık zam (%)<input type="text" inputmode="decimal" autocomplete="off" maxlength="10" value="25"></label>
                </div>
                <div class="real-result" aria-live="polite" aria-atomic="true"></div>
                <a href="/araclar/ucret/">Ücret paneli →</a>
              </section>
              <section aria-label="Birikim">
                <h3>Birikim</h3>
                <div class="real-fields">
                  <label>İlk tutar (TL)<input type="text" inputmode="decimal" autocomplete="off" maxlength="18" value="100.000"></label>
                  <label>Net getiri (% / yıl)<input type="text" inputmode="decimal" autocomplete="off" maxlength="10" value="35"></label>
                </div>
                <div class="real-result" aria-live="polite" aria-atomic="true"></div>
                <a href="/araclar/birikim/">Birikim paneli →</a>
              </section>
            </div>
            <div class="power">
              <h3>Alternatifleri karşılaştır</h3>
              <p id="power-note">Her nokta, o ayda biten 12 aylık dönemin reel değişimini gösterir. Aynı tutar ve oranlar her döneme ayrı ayrı uygulanır. Kesikli çizgi alternatifi, dikey işaret seçili dönemi gösterir.</p>
              <div class="real-grid">
                <section aria-label="Zam karşılaştırması">
                  <label>Alternatif yıllık zam (%)<input type="text" autocomplete="off" inputmode="decimal" maxlength="10" value="30"></label>
                  <div class="power-body"></div>
                </section>
                <section aria-label="Getiri karşılaştırması">
                  <label>Alternatif yıllık net getiri (%)<input type="text" autocomplete="off" inputmode="decimal" maxlength="10" value="40"></label>
                  <div class="power-body"></div>
                </section>
              </div>
              <label class="power-period">Dönem sonu <input type="range" min="0" step="1"><span></span></label>
              <div class="power-export"><button type="button" data-pdf>PDF indir</button><button type="button" data-html>HTML indir</button><p>2 sayfa · Rapor girdiğiniz tutarları içerir.</p><span role="status"></span></div>
            </div>
            <p>Reel tutar, dönem sonundaki tutarın enflasyon katsayısına (1 + TÜFE / 100) bölünmesiyle bulunur. İki ondalığa yuvarlanan BIS yıllık TÜFE oranı kullanılır. Birikime para eklenmediği veya çekilmediği varsayılır. Net getiriyi vergi ve masraflar sonrası girin.</p>
          </section>
          <section hidden id="eko-view" aria-label="Dönem karşılaştırması">
            <div class="eko-controls">
              <label>Gösterge<select id="eko-a">${list.map(([id,name,unit,n=12])=>`<option value="${id}" data-unit="${unit}" data-step="${12/n}" data-end="${data[id].period}" data-values="${data[id].values.join(',')}">${name}</option>`).join('')}</select></label>
              <label>Karşılaştır<select id="eko-b"></select></label>
            </div>
            <p id="eko-note"></p>
            <div class="eko-read" aria-live="polite" aria-atomic="true"></div>
            <div class="eko-plot">
              <div class="eko-scale" aria-hidden="true"></div>
              <svg aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 600 160"></svg>
              <input type="range" min="0" step="1" aria-label="Grafikteki dönem">
              <div class="eko-dates"></div>
            </div>
            <p class="eko-change"></p>
          </section>
          <p>Son açıklanan değerler ve bir yıl öncesine göre değişim</p>
          <ul>${list.map(row=>item(row,data)).join('\n          ')}</ul>
          <details><summary>Grafikler nasıl okunur? · Yöntem ve kaynaklar</summary>
          <p>Her çizgi kendi ölçeğinde bir yılı gösterir. Oran farkları yüzde puan, endeks değişimleri yüzde olarak hesaplanır. Politika faizi ay sonuna aittir. İşsizlik mevsim, sanayi üretimi takvim ve mevsim etkilerinden arındırılmıştır. Reel konut fiyatları üç aylık, diğer seriler aylıktır. Göstergeler farklı tarihlerde açıklanır.</p>
          <p>Kaynaklar: BIS (Uluslararası Ödemeler Bankası) ve Eurostat. Seri adlarının Türkçe çevirisi resmî değildir. Değerler gösterim için yuvarlandı. Yıllık farkları ham verilerden hesapladım. Bu site BIS ile bağlantılı değildir ve BIS onayı taşımaz. BIS doğruluğu garanti etmez. Eurostat bu kullanımdan sorumlu değildir. Veriler yatırım tavsiyesi içermez. <a href="${host}/">Türkiye Verisi</a></p></details>
        </section>
        <!-- /EKONOMI -->`;
const page=readFileSync('index.html','utf8');
const region=/<!-- EKONOMI -->[\s\S]*?<!-- \/EKONOMI -->/g;
assert.equal(page.match(region)?.length,1);
const next=page.replace(region,()=>html);
if(update){
  writeFileSync(file,JSON.stringify(data,null,2)+'\n');
  writeFileSync('index.html',next);
}else assert(next===page,'Ekonomik görünüm güncel değil');
console.log(list.map(([id])=>id+' '+data[id].period).join(', '));
