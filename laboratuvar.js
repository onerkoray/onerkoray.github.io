(() => {
// İki sitede yalnızca gösterge kodları, dönem ve grafik tercihleri taşınır.
function panelBridge(hash,months){
  const input=new URLSearchParams(hash.slice(1));
  const span=input.get('donem')||'';
  const valid=/^\d{4}-(0[1-9]|1[0-2])_\d{4}-(0[1-9]|1[0-2])$/.test(span);
  const [a,b]=valid?span.split('_'):[];
  const ids=(input.get('g')||'').split(',');
  const custom=ids.length<=6 && ids.every(id=>/^[a-zA-Z0-9_.-]{1,100}$/.test(id));
  const state=new URLSearchParams();
  if(custom){
    state.set('g',ids.join(','));
    for(const [k,options] of Object.entries({s:['aylik','ceyreklik','yillik'],d:['ort','son'],v:['grafik','isi','tablo','analiz'],o:['deger','ortak','endeks','fark'],m:['1','0']})){
      if(options.includes(input.get(k)))state.set(k,input.get(k));
    }
  }
  const first=months[0],last=months.at(-1);
  const from=a<first?first:a,to=b>last?last:b;
  const range=valid && a<=b;
  const selected=range && from<to?[from,to]:[months.at(-13),last];
  function links(start,end){
    const original=range && start===selected[0] && end===selected[1];
    const [x,y]=original?[a,b]:[start,end];
    const panel='donem='+x+'_'+y+(custom?'&'+state:'');
    const out=new URLSearchParams(state);
    if(!custom){out.set('g','bis-tufe-yillik-tr,bis-politika-faizi-tr');out.set('s','aylik')}
    const size=({ceyreklik:3,yillik:12})[out.get('s')]||1;
    const m=Number(x.slice(5)),n=Number(y.slice(5));
    out.set('b',x.slice(0,4));out.set('e',y.slice(0,4));
    out.set('p',Math.ceil(m/size));out.set('q',Math.ceil(n/size));
    const notes=[];
    if(x!==start||y!==end)notes.push('Panelde '+start+' – '+end+' gösteriliyor. Gezgin için '+x+' – '+y+' korunuyor.');
    if((m-1)%size||n%size)notes.push('Gezgin, seçilen ayları kapsayan tam '+(size===3?'çeyrekleri':'yılları')+' gösterir.');
    return {panel,explorer:out.toString(),note:notes.join(' ')};
  }
  return {range,selected,custom,links};
}

function bindExplorer(bridge,root,start,end){
  const {panel,explorer,note}=bridge.links(start,end);
  for(const link of root.querySelectorAll('.lab-nav a,.lab .breadcrumb a:last-of-type,.panel-grid h3 a,.lab-open,[data-reel] a'))link.hash=panel;
  const back=root.querySelector('[data-baglam]');
  if(back){
    back.hash=explorer;
    if(bridge.custom)back.textContent='Seçimimle veri gezginine dön →';
    root.querySelector('[data-donem-not]').textContent=note;
  }
}
if(typeof module!=='undefined')module.exports=panelBridge;

// Aynı hesaplar yayın denetiminde ve tarayıcıda çalışır.
function panelMonths(feed) {
  if (feed.version !== 1) throw Error('Panel veri sürümü');
  const months = Object.keys(feed.series).sort();
  const index = m => Number(m.slice(0, 4)) * 12 + Number(m.slice(5));
  if (months.length < 13 || months.at(-1) !== feed.through) throw Error('Eksik dönem');
  for (const [i, m] of months.entries()) {
    const v = feed.series[m];
    const positive = [v.net, v.gross, v.cap, v.tax, v.severance];
    if (!/^\d{4}-(0[1-9]|1[012])$/.test(m) || (i && index(m) !== index(months[i-1]) + 1)
      || !positive.every(x => Number.isFinite(x) && x > 0) || v.cap < v.gross
      || ![v.inflation, v.monthly].every(x => Number.isFinite(x) && x > -100)
      || (v.fx !== null && (!Number.isFinite(v.fx.usd) || v.fx.usd <= 0
        || !/^\d{4}-\d{2}-\d{2}$/.test(v.fx.date) || v.fx.date.slice(0,7) !== m
        || new Date(v.fx.date).toISOString().slice(0,10) !== v.fx.date))) {
      throw Error('Geçersiz panel gözlemi ' + m);
    }
  }
  return months;
}

function panelRows(series, range) {
  const base = series[range[0]];
  let prices = 1;
  return range.map((month, i) => {
    const v = series[month];
    // İki ay sonu arasındaki çarpıma başlangıç ayı girmez.
    if (i) prices *= 1 + v.monthly / 100;
    return {
      ...v, month, prices,
      wageIndex: 100 * (v.net / base.net) / prices,
      capIndex: 100 * (v.cap / base.cap) / prices,
      taxIndex: 100 * (v.tax / base.tax) / prices,
      cashIndex: 100 / prices,
      capRatio: v.cap / v.gross,
      severanceRatio: v.severance / v.gross,
      taxRatio: v.tax / v.gross,
      wageGap: v.net - base.net * prices,
      taxGap: v.tax - base.tax * prices,
      usdIndex: base.fx && v.fx ? (v.fx.usd / base.fx.usd) * 100 / prices : null
    };
  });
}

function reelOzet(row) {
  const keys=['wageIndex','capIndex','taxIndex','cashIndex'];
  const names=['Net asgari ücret','SGK tavanı','İlk dilim sınırı','Faizsiz TL'];
  const gains=keys.filter(k=>row[k]>=100.005);
  const loss=keys.filter(k=>row[k]<=99.995);
  if(!gains.length && !loss.length)return 'Dört göstergede de reel değişim sıfıra yakın.';
  const k=gains.length===1?gains[0]:keys.reduce((a,b)=>Math.abs(row[a]-100)>=Math.abs(row[b]-100)?a:b);
  const amount=Math.abs(row[k]-100).toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2});
  return names[keys.indexOf(k)]+' reel olarak %'+amount+(row[k]>100?' arttı.':' azaldı.')+
    (gains.length===1&&loss.length===3?' Diğer üç gösterge enflasyonun gerisinde kaldı.':'');
}
if (typeof module !== 'undefined') module.exports = {panelMonths, panelRows, reelOzet};

'use strict';

// Aynı saf fonksiyon hem yayın testinde hem tarayıcıda kullanılır.
// x ve y yalnızca kullanıcının senaryosudur. Resmî oranlar seriden gelir.
function labCase(kind, rows, x, y) {
  if (!(x > 0 && x <= 1.1e9) || !Number.isFinite(x) || !Number.isFinite(y) ||
      rows.length < 2) throw RangeError('Senaryo girdisi geçersiz');
  const a = rows[0], b = rows.at(-1);
  const n = rows.length - 1;
  const ratio = b.prices;
  const month = Number(b.month.slice(5));
  switch (kind) {
    case 'net': {
      // Artış son ayda, tek seferde uygulanır.
      const final = x * (1 + y/100);
      return {final, goal:x*ratio, gap:final-x*ratio, real:final/ratio,
        change:100*(final/(x*ratio)-1)};
    }
    case 'cap': {
      const base = Math.min(x,b.severance);
      return {base, final:base*y, gap:(x-base)*y, prior:Math.min(x,a.severance)*y};
    }
    case 'tax': {
      const crossing = Math.floor(b.tax/x) + 1;
      return {crossing:crossing<=12 ? crossing : null, final:x*month,
        excess:Math.max(0,x*month-b.tax), room:Math.max(0,b.tax-x*month),
        share:100*x*month/b.tax};
    }
    case 'inflation': {
      const final = x * (1+y/100)**n;
      return {final, real:final/ratio, gap:final/ratio-x, breakEven:100*(ratio**(1/n)-1),
        usd:b.usdIndex===null ? null : x*b.usdIndex/100};
    }
    default: throw RangeError('Bilinmeyen panel');
  }
}

function labSeries(kind, rows, x, y, real) {
  const a = rows[0];
  return rows.map((r,i)=>{
    let values;
    if(kind==='net') values=[r.net, a.net*r.prices, x*(i===rows.length-1 ? 1+y/100 : 1)];
    if(kind==='cap') values=[r.cap,r.severance,Math.min(x,r.severance)*y];
    if(kind==='tax') values=[r.tax,a.tax*r.prices,x*Number(r.month.slice(5))];
    if(kind==='inflation') values=[x,r.usdIndex===null ? null : x*r.usdIndex*r.prices/100,x*(1+y/100)**i];
    return values.map(v=>v===null ? null : v/(real ? r.prices : 1));
  });
}

// Aylık değişimleri karşılaştır. Seçimden önceki ayı hesaba katma.
function labShifts(kind, rows) {
  const field = {net:'net', cap:'severance', tax:'tax', inflation:'monthly'}[kind];
  return rows.slice(1).map((r,i)=>{
    const before=rows[i][field], after=r[field];
    return {month:r.month, before, after,
      delta:kind==='inflation' ? after-before : 100*(after/before-1)};
  }).filter(r=>r.before!==r.after)
    .sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)||b.month.localeCompare(a.month));
}

// Her noktada tek bir girdiyi değiştir. Tutarlar kuruş, oranlar yüzde cinsinden.
function labSweep(kind, rows, x, y) {
  const rate=kind==='net'||kind==='inflation';
  const points=[];
  for(let i=-4;i<=4;i++){
    const value=rate ? Math.round((y+i*(kind==='net'?5:.5))*100)/100 : Math.round(x*(100+i*10))/100;
    if (rate ? (kind==='net' ? value < -99 || value > 500 : value < -10 || value > 10)
             : value<1 || value>1e9) continue;
    const result=labCase(kind,rows,rate?x:value,rate?value:y);
    const output=kind==='tax'?result.excess:kind==='cap'?result.final:result.real;
    points.push({value,output,current:i===0});
  }
  return points;
}
if (typeof module !== 'undefined') module.exports = {labCase,labSeries,labShifts,labSweep};

function expectedMonth(now=new Date()){
  const [y,m,d]=now.toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'}).split('-').map(Number);
  return new Date(Date.UTC(y,m-(d>=10?2:3),1)).toISOString().slice(0,7);
}
if(typeof module!=='undefined')module.exports=expectedMonth;

'use strict';

const root = document.querySelector('.lab');
const $ = selector => root.querySelector(selector);
const {kind,feed:embedded} = JSON.parse($('#lab-data').textContent);
const start = $('[data-start]'), end = $('[data-end]'), scale = $('[data-scale]');
const amount = $('[data-amount]'), rate = $('[data-rate]');
const cursor = $('input[type=range]'), plot = $('.lab-plot');
const lines = [...root.querySelectorAll('[data-line]')];
const labels = lines.map(el=>el.textContent);
const nf = new Intl.NumberFormat('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2});
const money = v => v===null ? 'Kur yok' : nf.format(Math.abs(v)<.005?0:v)+' TL';
const pct = v => (v<=-.005?'−%':'%')+nf.format(Math.abs(v)<.005?0:Math.abs(v));
const date = m => new Date(m+'-01T00:00:00Z').toLocaleDateString('tr-TR',{month:'short',year:'numeric',timeZone:'UTC'});
const monthName = n => n ? new Date(Date.UTC(2000,n-1,1)).toLocaleDateString('tr-TR',{month:'long',timeZone:'UTC'}) : 'Yıl içinde aşılmaz';
const node = (tag,v) => Object.assign(document.createElement(tag),{textContent:v});
const shown = i => lines[i].getAttribute('aria-pressed')==='true';
let feed = embedded, months = panelMonths(feed), source = 'Veri kontrol ediliyor';
let rows, series, geometry, csv, touched=false;
const chosen = () => months.filter(m=>m>=start.value && m<=end.value);
function period(n){
  start.value=months[Math.max(0,months.indexOf(end.value)-n)];
}
function sample(){
  const r=feed.series[start.value];
  amount.value=({net:r.net,cap:r.gross*3,tax:r.gross,inflation:100000})[kind].toFixed(2);
  if(rate)rate.value=rate.defaultValue;
  alternate();
}
function stats(target,entries) {
  target.replaceChildren(...entries.map(([k,v])=>{
    const block=node('div','');
    block.append(node('span',k),node('strong',v));
    return block;
  }));
}
function table(target,headers,data) {
  const t=node('table','');
  const tr=t.createTHead().insertRow();
  tr.append(...headers.map(h=>Object.assign(node('th',h),{scope:'col'})));
  const body=t.createTBody();
  for(const row of data){
    body.insertRow().append(...row.map((v,i)=>i?node('td',v):Object.assign(node('th',v),{scope:'row'})));
  }
  target.replaceChildren(t);
}
function scenario(x,y) {
  const calc=(v,w)=>labCase(kind,rows,v,w);
  const b=rows.at(-1), c=calc(x,y);
  const inflation=pct((b.prices-1)*100);
  const extra=['Dönem TÜFE',inflation];
  const summary=entries=>stats($('.lab-kpis'),[...entries,extra]);
  const answer=entries=>stats($('.lab-answer'),entries);
  const compare=(title,headers,items)=>{
    $('[data-explain]').textContent=title;
    table($('[data-sensitivity]'),headers,items);
  };
  const variants=[.9,1,1.1].map(f=>Math.round(x*f*100)/100);
  if(kind==='net'){
    summary([['Net asgari ücret',money(b.net)],['Reel değişim',pct(b.wageIndex-100)],['TÜFE’ye göre fark',money(b.wageGap)]]);
    answer([['Zamlı net ücret',money(c.final)],['Aynı alım gücü için',money(c.goal)],['Eşiğe göre fark',money(c.gap)]]);
    compare('Seçtiğiniz zamla reel değişim '+pct(c.change)+'. Alım gücünüzü koruyan zam '+inflation+'.',
      ['Zam','Son net ücret','Başlangıç fiyatıyla','Reel değişim'],
      [Math.max(-100,y-5),y,y+5].map(v=>{const t=calc(x,v);return [pct(v),money(t.final),money(t.real),pct(t.change)]}));
  }else if(kind==='cap'){
    summary([['Aylık SGK tavanı',money(b.cap)],['Kıdem tavanı / yıl',money(b.severance)],['SGK / brüt asgari ücret',nf.format(b.capRatio)+' kat']]);
    answer([['Bir yıllık brüt esas',money(c.base)],['Toplam brüt kıdem',money(c.final)],['Tavanın sınırladığı tutar',money(c.gap)]]);
    compare('Aynı ücret ve hizmetle başlangıç ayında '+money(c.prior)+', son ayda '+money(c.final)+' brüt kıdem hesaplanır. Aşağıda ücret %10 azalır veya artarsa son ayın sonucu yer alır.',
      ['Aylık brüt','Yıllık esas','Brüt kıdem','Tavan etkisi'],
      variants.map(v=>{const t=calc(v,y);return [v,t.base,t.final,t.gap].map(money)}));
  }else if(kind==='tax'){
    summary([['İlk dilim sınırı',money(b.tax)],['Reel değişim',pct(b.taxIndex-100)],['TÜFE’ye göre fark',money(b.taxGap)]]);
    answer([['Birikmiş matrah',money(c.final)],['İlk aşım · '+b.month.slice(0,4),monthName(c.crossing)],[c.excess?'Sınırın üstünde':'Kalan pay',money(c.excess||c.room)]]);
    compare(date(b.month)+' sonu itibarıyla matrahınızın ilk sınıra oranı '+pct(c.share)+'. Aylık matrah %10 değiştiğinde aşım ayını karşılaştırın.',
      ['Aylık matrah','Yıl içi toplam','İlk aşım','Sınırı aşan'],
      variants.map(v=>{const t=calc(v,0);return [money(v),money(t.final),monthName(t.crossing),money(t.excess)]}));
  }else{
    summary([['Yıllık TÜFE',pct(b.inflation)],['100 TL’nin alım gücü',money(b.cashIndex)],['Dolarda reel 100 TL',money(b.usdIndex)]]);
    answer([['Son tutar',money(c.final)],['Başlangıç fiyatıyla',money(c.real)],['Reel kazanç / kayıp',money(c.gap)]]);
    compare('Alım gücünü koruyan aylık net getiri '+pct(c.breakEven)+'. Aylık getiriyi yarım puan değiştirerek etkisini görün. Dolar göstergesi başlangıçta dolara çevrilen 100 TL’nin reel karşılığıdır.',
      ['Aylık net','Son tutar','Reel değer','Reel fark'],
      [y-.5,y,y+.5].map(v=>{const t=calc(x,v);return [pct(v),money(t.final),money(t.real),money(t.gap)]}));
  }
}

function svg(tag,attrs,text=''){
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
  el.textContent=text;
  plot.append(el);
  return el;
}
function inspect(){
  if(!geometry)return;
  const i=Number(cursor.value), {X,Y}=geometry;
  plot.querySelectorAll('.probe').forEach(n=>n.remove());
  svg('line',{class:'probe',x1:X(i),x2:X(i),y1:12,y2:232});
  cursor.setAttribute('aria-valuetext',date(rows[i].month));
  const items=[];
  series[i].forEach((v,j)=>{
    if(!shown(j))return;
    if(v!==null)svg('circle',{class:'probe s'+j,cx:X(i),cy:Y(v),r:4});
    items.push([labels[j],money(v)]);
  });
  stats($('.lab-read'),[['Ay',date(rows[i].month)],...items]);
}
function draw(){
  if(!series)return;
  const w=plot.clientWidth;
  if(!w)return;
  plot.setAttribute('viewBox','0 0 '+w+' 268');
  plot.replaceChildren();
  const visible=series.flatMap(v=>v.filter((p,j)=>p!==null&&shown(j)));
  const lo=Math.min(...visible), hi=Math.max(...visible);
  const span=hi-lo||hi/5||1;
  const low=Math.max(0,lo-span*.1), high=hi+span*.1;
  const compact=new Intl.NumberFormat('tr-TR',{notation:'compact',maximumFractionDigits:2});
  const ticks=Array.from({length:5},(_,j)=>low+(high-low)*j/4);
  const short=ticks.map(v=>compact.format(v).replace(/ B$/, ' bin'));
  const names=new Set(short).size===5?short:ticks.map(v=>nf.format(v));
  const left=Math.min(w*.42,Math.max(...names.map(v=>v.length))*7.5+13);
  const X=i=>left+(w-left-12)*i/(rows.length-1);
  const Y=v=>232-220*(v-low)/(high-low);
  geometry={X,Y,left,w};
  ticks.forEach((v,j)=>{
    svg('line',{x1:left,x2:w-12,y1:Y(v),y2:Y(v)});
    svg('text',{x:left-8,y:Y(v)+4,'text-anchor':'end'},names[j]);
  });
  const count=Math.min(w<460?2:5,rows.length);
  for(let k=0;k<count;k++){
    const i=Math.round((rows.length-1)*k/(count-1));
    svg('text',{x:X(i),y:257,'text-anchor':k===0?'start':k===count-1?'end':'middle'},date(rows[i].month));
  }
  lines.forEach((_,j)=>{
    if(!shown(j))return;
    let path='', move=true;
    series.forEach((values,i)=>{
      if(values[j]===null){move=true;return}
      path+=(move?'M':'L')+X(i)+' '+Y(values[j])+' ';
      move=false;
    });
    if(path)svg('path',{class:'s'+j,d:path});
  });
  inspect();
}

// A, üstteki grafikle ortak. B ve tüm model girdileri yalnız bellekte kalır.
const ax=$('[data-x=A]'), bx=$('[data-x=B]'), ay=$('[data-y=A]'), by=$('[data-y=B]');
const fields={
  net:['Son ayda zam','Başlangıç fiyatlarıyla ücret','Net asgari ücret'],
  cap:['Aylık giydirilmiş brüt','Toplam brüt kıdem','Yıllık kıdem tavanı'],
  tax:['Aylık matrah','İlk sınırı aşan matrah','İlk dilim sınırı'],
  inflation:['Aylık net getiri','Başlangıç fiyatlarıyla birikim','Aylık TÜFE']
}[kind];

function alternate(copy=false){
  bx.value=amount.value;
  if(by)by.value=rate.value;
  if(copy)return;
  if(kind==='tax'||kind==='cap')bx.value=(Number(amount.value)*1.2).toFixed(2);
  if(kind==='net')by.value='40';
  if(kind==='inflation')by.value='3';
}

// Öneriler seçili döneme bağlıdır. Ay değiştiğinde girilen değer korunur.
function presets(){
  const b=rows.at(-1);
  for(const letter of ['A','B']){
    const target=$('[data-picks='+letter+']');
    const input=kind==='net'||kind==='inflation' ? (letter==='A'?ay:by) : (letter==='A'?ax:bx);
    const choices={
      net:[['Zam yok',0],['TÜFE kadar zam',100*(b.prices-1)],['TÜFE + 5 puan',100*(b.prices-1)+5]],
      inflation:[['Getirisiz',0],['Alım gücünü koru',100*(b.prices**(1/(rows.length-1))-1)],['Aylık %3',3]],
      cap:[['Tavan altı',b.severance*.8],['Kıdem tavanı',b.severance],['Tavan üstü',b.severance*1.2]],
      tax:[['12 aya böl',Math.floor(b.tax*100/12)/100],['6 aya böl',Math.floor(b.tax*100/6)/100],['3 aya böl',Math.floor(b.tax*100/3)/100]]
    }[kind];
    for(const [i,[name,value]] of choices.entries()){
      const v=Number(value.toFixed(2));
      const button=target.children[i]||node('button','');
      button.type='button';
      const label=name+' · '+(input===ax||input===bx?money(v):pct(v));
      if(button.textContent!==label)button.textContent=label;
      button.disabled=v<Number(input.min)||v>Number(input.max);
      button.setAttribute('aria-pressed',String(v===input.valueAsNumber));
      button.onclick=()=>{
        input.value=String(v);
        input.dispatchEvent(new Event('input'));
      };
      if(!button.parentNode)target.append(button);
    }
  }
}
function compareCases(){
  presets();
  const tableBox=$('[data-pair]'), note=$('[data-diff]');
  tableBox.replaceChildren();
  const invalid=[amount,rate,bx,by].find(el=>el&&!el.validity.valid);
  if(invalid){
    note.textContent='Geçerli bir değer girin. Aralık '+invalid.min+' – '+invalid.max+', adım '+invalid.step+'.';
    return;
  }
  const a=labCase(kind,rows,amount.valueAsNumber,rate?.valueAsNumber||0);
  const b=labCase(kind,rows,bx.valueAsNumber,by?.valueAsNumber||0);
  const keys={
    net:[['Son net ücret','final'],[fields[1],'real'],['Koruma farkı','gap'],['Reel değişim','change',pct]],
    cap:[['Yıllık esas','base'],[fields[1],'final'],['Tavan etkisi','gap']],
    tax:[['Birikmiş matrah','final'],[fields[1],'excess'],['İlk aşım ayı','crossing',monthName],['Kalan pay','room']],
    inflation:[['Son tutar','final'],[fields[1],'real'],['Reel kazanç / kayıp','gap']]
  }[kind];
  const k=keys[1][1];
  note.textContent=fields[1]+' · B − A = '+money(b[k]-a[k]);
  table(tableBox,['Ölçüt','A','B'],keys.map(([label,key,format=money])=>[label,format(a[key]),format(b[key])]));
}
function variations(x,y){
  const points=labSweep(kind,rows,x,y);
  const max=Math.max(...points.map(p=>p.output));
  const base=points.find(p=>p.current).output;
  $('[data-sweep-note]').textContent=fields[0]+' değişirken A’nın diğer girdileri sabit kalır. Çubuklar sıfırdan başlar. '+fields[1]+' gösterilir.';
  const bars=points.map(({value,output,current})=>{
    const bar=node('div','');
    if(current)bar.className='reference';
    const meter=node('meter','');
    meter.max=max||1;
    meter.value=output;
    meter.setAttribute('aria-hidden','true');
    const input=kind==='net'||kind==='inflation'?pct(value):money(value);
    bar.append(node('span',(current?'A · ':'')+input),meter,node('span',money(output)),node('span',money(output-base)));
    return bar;
  });
  const header=node('div','');
  header.append(node('span','Girdi'),node('span',''),node('span','Sonuç'),node('span','A’ya göre fark'));
  $('[data-sweep]').replaceChildren(header,...bars);
}
function historyTable(){
  const moves=labShifts(kind,rows);
  const cpi=kind==='inflation', format=cpi?pct:money;
  $('[data-history-note]').textContent=fields[2]+' · '+date(rows[0].month)+' – '+date(rows.at(-1).month)+
    (moves.length?' · '+moves.length+' değişim'+(moves.length>5?', en büyük 5’i gösteriliyor.':'.'):' · Bu aralıkta değişim yok. Daha uzun bir dönem seçebilirsiniz.');
  $('[data-history]').replaceChildren();
  if(moves.length)table($('[data-history]'),['Ay','Önceki ay','Yeni değer',cpi?'Fark (puan)':'Nominal değişim'],
    moves.slice(0,5).map(r=>[date(r.month),format(r.before),format(r.after),cpi?nf.format(r.delta):pct(r.delta)]));
}
for(const [input,main] of [[ax,amount],[ay,rate]]){
  if(input)input.oninput=()=>{touched=true;main.value=input.value;render()};
}
for(const input of [bx,by].filter(Boolean))input.oninput=()=>{touched=true;compareCases()};
$('[data-copy]').onclick=()=>{touched=true;alternate(true);compareCases()};

function render(){
  const range=chosen();
  bindExplorer(bridge,root,start.value,end.value);
  for(const opt of start.options)opt.disabled=opt.value>=end.value;
  for(const opt of end.options)opt.disabled=opt.value<=start.value;
  const last=months.indexOf(end.value);
  for(const btn of root.querySelectorAll('[data-months]')){
    const n=Number(btn.dataset.months);
    btn.disabled=last<n;
    btn.setAttribute('aria-pressed',String(n?range.length===n+1:start.value===months[0]));
  }
  $('[role=status]').textContent=source+' · '+date(feed.through)+' · '+range.length+' gözlem';
  if(document.activeElement!==ax)ax.value=amount.value;
  if(ay&&document.activeElement!==ay)ay.value=rate.value;
  rows=panelRows(feed.series,range);
  historyTable();
  displayLedger();
  compareCases();
  const invalid=[amount,rate].find(f=>f&&!f.validity.valid);
  if(invalid){
    $('.lab-answer').textContent='Geçerli aralık '+invalid.min+' – '+invalid.max+' (adım '+invalid.step+').';
    series=geometry=csv=null;
    for(const s of ['[data-sweep]','.lab-kpis','.lab-read','.lab-plot','[data-explain]','[data-sensitivity]','[data-table]'])$(s).replaceChildren();
    cursor.disabled=$('[data-csv]').disabled=true;
    return;
  }
  cursor.disabled=$('[data-csv]').disabled=false;
  const real=scale.value==='real', x=amount.valueAsNumber, y=rate?.valueAsNumber||0;
  variations(x,y);
  series=labSeries(kind,rows,x,y,real);
  scenario(x,y);
  cursor.max=String(range.length-1);
  cursor.value=cursor.max;
  const unit=real?date(start.value)+' fiyatlarıyla TL':'Nominal TL';
  $('[data-unit]').textContent=unit+' · Çizgileri seçerek karşılaştırın.';
  draw();
  const headers=['Ay',...labels,'Aylık TÜFE (%)','Fiyat katsayısı'];
  if(kind==='inflation')headers.push('USD/TL','Kur tarihi');
  const data=rows.map((r,i)=>[r.month,...series[i],r.monthly,r.prices,
    ...(kind==='inflation'?[r.fx?.usd??null,r.fx?.date??null]:[])]);
  table($('[data-table]'),[unit,...headers.slice(1)],data.map(row=>row.map((v,i)=>
    v===null?'—':typeof v==='string'?v:i>=5?v.toFixed(5):nf.format(v))));
  csv=[headers.map((h,i)=>i>0&&i<=3?h+' ('+unit+')':h),...data].map(row=>row.map(
    v=>typeof v==='number'?Number(v.toFixed(8)):v).join(';')).join('\r\n');
}
for(const input of [amount,rate].filter(Boolean))input.oninput=()=>{touched=true;render()};
for(const select of [start,end,scale])select.onchange=()=>{touched=true;render()};
for(const button of root.querySelectorAll('[data-months]'))button.onclick=()=>{
  touched=true;
  period(+button.dataset.months||months.length);
  render();
};
$('[data-reset]').onclick=()=>{touched=true;sample();render()};
lines.forEach((line,i)=>line.onclick=()=>{
  if(shown(i)&&lines.filter((_,j)=>shown(j)).length===1)return;
  line.setAttribute('aria-pressed',String(!shown(i)));
  draw();
});
cursor.oninput=inspect;
plot.onpointermove=plot.onpointerdown=e=>{
  if(!geometry)return;
  const {left,w}=geometry;
  cursor.value=String(Math.round((e.clientX-plot.getBoundingClientRect().left-left)/(w-left-12)*(rows.length-1)));
  inspect();
};
new ResizeObserver(draw).observe(plot);
$('[data-csv]').onclick=()=>{
  if(!csv)return;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  a.download=[kind,start.value,end.value,scale.value].join('-')+'.csv';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};

const ledger=$('[data-ledger]');
const labelsByKey={net:'Net asgari ücret',gross:'Brüt asgari ücret',netShare:'Net / brüt',
  cap:'SGK tavanı',severance:'Kıdem tavanı',capMultiple:'SGK tavanı / brüt asgari ücret',
  tax:'1. dilim üst sınırı',second:'2. dilim üst sınırı',third:'3. dilim üst sınırı',firstRate:'İlk dilim oranı',
  usd:'Dolar satış',eur:'Avro satış',policy:'Politika faizi',policyDate:'Faiz kararının geçerlilik tarihi',
  fxDate:'Kur tarihi',inflation:'Yıllık TÜFE',monthly:'Aylık TÜFE'};
let ledgerData;
function displayLedger(){
  const d=ledgerData;
  if(!d)return;
  const a=start.value,b=end.value;
  const valid=d.through===feed.through && [a,b].every(m=>d.series[m] &&
    Object.keys(d.units).every(k=>!(k in feed.series[m])||feed.series[m][k]===d.series[m][k]));
  ledger.hidden=!valid;
  if(!valid)return;
  const day=v=>v.split('-').reverse().join('.');
  const format=(k,v)=>{
    if(v===null)return '—';
    if(d.units[k]==='date')return day(v);
    if(k==='usd'||k==='eur')return v.toFixed(4).replace('.',',')+' TL';
    if(k==='capMultiple')return nf.format(v)+' ×';
    return d.units[k].startsWith('%')?pct(v):money(v);
  };
  table($('[data-records]'),['Gösterge',date(a),date(b)],Object.keys(d.units).map(k=>
    [labelsByKey[k],format(k,d.series[a][k]),format(k,d.series[b][k])]));
  const changes=d.revisions.filter(c=>a<=c.month && c.month<=b).reverse();
  $('[data-update]').textContent='Son ortak dönem · '+date(d.through)+' · '+
    (d.through<expectedMonth()?'Yeni veri bekleniyor':'Güncellik eşiği içinde');
  $('[data-revision-note]').textContent='Arşiv başlangıcı '+day(d.observedOn[Object.keys(d.series)[0]])+
    '. İlk kayıt sitede gözlenen değerdir. '+(changes.length?'Seçili dönemde değişen alanlar aşağıda.':
      'Seçili dönemde arşive kaydedilmiş düzeltme yok.');
  const box=$('[data-revisions]');
  box.replaceChildren();
  if(changes.length)table(box,['Kayıt','Dönem','Alan','Önce','Sonra'],changes.map(c=>
    [day(c.day),date(c.month),labelsByKey[c.key],format(c.key,c.before),format(c.key,c.after)]));
}
async function loadLedger(){
  try{
    const res=await fetch($('[data-ledger-link]').pathname,{cache:'no-cache',signal:AbortSignal.timeout(6500)});
    if(!res.ok)throw Error();
    ledgerData=await res.json();
    displayLedger();
    if(ledger.hidden)throw Error();
    $('[data-ledger-status]').hidden=true;
  }catch{
    ledgerData=null;
    ledger.hidden=true;
    $('[data-ledger-status]').textContent='Ek veri ve revizyon kaydı doğrulanamadı.';
  }
}

async function sync(){
  try{
    const res=await fetch('/api/paneller/v1/seri.json',{cache:'no-cache',signal:AbortSignal.timeout(6500)});
    if(!res.ok)throw Error();
    const data=await res.json(), available=panelMonths(data);
    if(!months.every(m=>available.includes(m)))throw Error();
    const old=[start.value,end.value];
    for(const [i,sel] of [start,end].entries()){
      sel.replaceChildren(...available.slice().reverse().map(m=>new Option(date(m),m)));
      sel.value=old[i];
    }
    feed=data;
    months=available;
    source='Panel API';
    if(!touched){
      bridge=panelBridge(location.hash,months);
      [start.value,end.value]=bridge.selected;
      sample();
    }
  }catch{source='Yayın kaydı · API doğrulanamadı'}
  render();
}
let bridge=panelBridge(location.hash,months);
[start.value,end.value]=bridge.selected;
sample();
render();
sync().then(loadLedger);

})();
