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

const box = document.querySelector('[data-paneller]');
const [start,end,plot] = box.querySelectorAll('select');
const fmt = new Intl.NumberFormat('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2});
const num = v => fmt.format(Math.abs(v)<0.005 ? 0 : v);
const signed = v => (v>=0.005?'+':'')+num(v);
const pct = v => (v>=0.005?'+':v<=-0.005?'−':'')+'%'+num(Math.abs(v));
const tl = v => num(v)+' TL';
const change = (x,y) => pct(100*(y/x-1));
const ratio = (x,y) => num(x)+' → '+num(y);
const label = m => new Intl.DateTimeFormat('tr-TR',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01'));
const el = (tag,text) => {
  const e = document.createElement(tag);
  e.textContent = text;
  return e;
};
const columns = [
  ['month','Ay'],['net','Net ücret (TL)'],['gross','Brüt ücret (TL)'],['cap','SGK tavanı (TL)'],
  ['severance','Kıdem tavanı (TL)'],['tax','İlk dilim (TL)'],['monthly','Aylık TÜFE (%)'],
  ['inflation','Yıllık TÜFE (%)'],['prices','Fiyat katsayısı'],['wageIndex','Reel ücret'],
  ['capIndex','Reel SGK tavanı'],['taxIndex','Reel ilk dilim'],['cashIndex','Reel TL'],
  ['usdIndex','Reel dolar'],['capRatio','SGK / brüt'],['severanceRatio','Kıdem / brüt'],
  ['taxRatio','İlk dilim / brüt'],['wageGap','Ücret farkı (TL)'],['taxGap','Dilim farkı (TL)'],
  ['usd','USD/TL'],['date','Kur tarihi']
];
box.querySelector('thead tr').replaceChildren(...columns.map(([,title])=>el('th',title)));
let feed = JSON.parse(box.querySelector('script').textContent);
let months = panelMonths(feed);
let source = 'Yayın kaydı';
let csv;

function chart(section,values,unit) {
  const lo = Math.min(...values), span = Math.max(...values)-lo;
  const y = v => span ? 54-50*(v-lo)/span : 29;
  const points = values.map((v,j)=>[320*j/(values.length-1),y(v)].join(','));
  section.querySelector('polyline').setAttribute('points',points.join(' '));
  const line = section.querySelector('[data-base]');
  for (const attr of ['y1','y2']) line.setAttribute(attr,y(values[0]));
  const [a,b] = section.querySelectorAll('.eksen span');
  a.textContent = label(start.value)+' · '+num(values[0])+unit;
  b.textContent = label(end.value)+' · '+num(values.at(-1))+unit;
}

function render(){
  const a=start.value, b=end.value;
  bindExplorer(bridge,document,a,b);
  const range=months.filter(m=>m>=a&&m<=b);
  box.querySelector('[data-year]').disabled=months.indexOf(b)<12;
  for(const opt of start.options) opt.disabled=opt.value>=b;
  for(const opt of end.options) opt.disabled=opt.value<=a;
  const rows=panelRows(feed.series,range);
  const x=rows[0], y=rows.at(-1), n=rows.length-1;
  const prior=months.indexOf(a)-n;
  const previous=prior<0 ? null : panelRows(feed.series,months.slice(prior,prior+n+1)).at(-1);
  const compare=box.querySelector('[data-reel]');
  if(compare){
    const section=compare.parentElement;
    section.querySelector('p').textContent=label(a)+' – '+label(b)+' · '+n+' ay. '+(previous?
      'Önceki dönem '+label(months[prior])+' – '+label(a)+'.':'Önceki '+n+' ay için yeterli veri yok.');
    section.querySelector('.reel-ozet').textContent=reelOzet(y);
    const keys=['wageIndex','capIndex','taxIndex','cashIndex'];
    const limit=Math.max(1,...keys.map(k=>Math.abs(y[k]-100)));
    keys.forEach((key,i)=>{
      const row=compare.children[i], delta=y[key]-100;
      const bar=row.querySelector('i');
      bar.style.width=(Math.abs(delta)<.005?0:50*Math.abs(delta)/limit)+'%';
      bar.className=delta<0?'eksi':'arti';
      row.children[2].textContent=previous?pct(previous[key]-100):'—';
      row.lastElementChild.textContent=pct(delta);
    });
  }
  const low=rows.reduce((u,v)=>v.wageIndex<u.wageIndex?v:u);
  const real=plot.value==='real';
  box.querySelector('[role=status]').textContent=rows.length+' gözlem · '+n+' aylık değişim · '+source+' · Son ortak dönem '+label(feed.through);
  box.querySelector('[data-legend]').textContent=(real?
    'Başlangıç = 100. Son panelde faizsiz TL’nin alım gücü izlenir.':
    'İlk üç grafik TL, son grafik yıllık TÜFE (%) gösterir.')+' Kesikli çizgi başlangıç değeridir.';
  const stats=[
    [['Reel ücretin en düşük olduğu ay',label(low.month)+' · '+num(low.wageIndex)],
     ['Alım gücünü koruyan net ücret',tl(x.net*y.prices)],['Gerçekleşen ücretin farkı',signed(y.wageGap)+' TL']],
    [['SGK tavanı / brüt asgari ücret',ratio(x.capRatio,y.capRatio)],
     ['Kıdem tavanı / brüt asgari ücret',ratio(x.severanceRatio,y.severanceRatio)],
     ['Kıdem tavanında reel değişim',change(x.severance*y.prices,y.severance)]],
    [['İlk dilim / brüt asgari ücret',ratio(x.taxRatio,y.taxRatio)],
     ['TÜFE’yi izleseydi ilk dilim',tl(x.tax*y.prices)],['Yasal sınırın farkı',signed(y.taxGap)+' TL']],
    [['100 TL’nin kalan alım gücü',tl(y.cashIndex)],
     ['Dolara çevrilseydi, reel değer',y.usdIndex===null?'Kur eksik':tl(y.usdIndex)],
     ['Yıllık eşdeğer enflasyon',n>=12?'%'+num(100*(y.prices**(12/n)-1)):'En az 12 ay gerekir']]
  ];
  box.querySelectorAll('.panel-grid section').forEach((section,i)=>{
    const field=['net','cap','tax','inflation'][i];
    const index=['wageIndex','capIndex','taxIndex','cashIndex'][i];
    section.querySelector('output').textContent=i===3?'%'+num(y[field]):tl(y[field]);
    section.querySelector('[data-result]').textContent=i===3?
      'Fark '+signed(y.inflation-x.inflation)+' puan · Dönem TÜFE %'+num((y.prices-1)*100):
      'Nominal '+change(x[field],y[field])+' · Reel '+pct(y[index]-100);
    chart(section,rows.map(row=>row[real?index:field]),real?'':i===3?' %':' TL');
    if(previous) {
      stats[i].push(['Önceki '+n+' ayda reel değişim',pct(previous[index]-100)]);
    }
    section.querySelector('.bulgu').replaceChildren(...stats[i].flatMap(([k,v])=>[el('dt',k),el('dd',v)]));
  });
  const matrix=rows.map(v=>columns.map(([key])=>key==='date'||key==='usd'?v.fx?.[key]:v[key]));
  box.querySelector('caption').textContent=label(a)+' – '+label(b)+' · Reel endekslerde ilk ay = 100';
  box.querySelector('tbody').replaceChildren(...matrix.map(row=>{
    const tr=document.createElement('tr');
    tr.append(...row.map((v,j)=>el('td',v==null?'—':typeof v==='string'?v:
      ['prices','usd'].includes(columns[j][0])?v.toFixed(4).replace('.',','):num(v))));
    return tr;
  }));
  csv=[columns.map(([key])=>key).join(','),...matrix.map(row=>row.map(v=>
    typeof v==='number'?Number(v.toFixed(8)):v).join(','))].join('\r\n');
}
function year(){
  start.value=months[Math.max(0,months.indexOf(end.value)-12)];
  render();
}
box.querySelector('[data-year]').onclick=year;
box.querySelector('[data-download]').onclick=()=>{
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  link.download='gostergeler-'+start.value+'-'+end.value+'.csv';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
start.onchange=end.onchange=plot.onchange=render;
let bridge=panelBridge(box.querySelector('[data-reel]')?location.hash:'',months);
[start.value,end.value]=bridge.selected;
render();

async function update(){
  try {
    const res=await fetch('/api/paneller/v1/seri.json',{cache:'no-cache',signal:AbortSignal.timeout(6500)});
    if(!res.ok) throw Error();
    const next=await res.json();
    const available=panelMonths(next);
    if(!months.every(m=>available.includes(m))) throw Error();
    const follow=!bridge.range && end.value===feed.through && months.indexOf(end.value)-months.indexOf(start.value)===12;
    for(const m of available.filter(m=>!months.includes(m))){
      for(const select of [start,end]) select.add(new Option(label(m),m),select.options[0]);
    }
    feed=next;
    months=available;
    source='Panel API · TCMB ve Bordro Motoru';
    if(bridge.range && start.value===bridge.selected[0] && end.value===bridge.selected[1]){
      bridge=panelBridge(location.hash,months);
      [start.value,end.value]=bridge.selected;
    }
    if(follow) {
      end.value=feed.through;
      year();
      return;
    }
  } catch {
    source='API doğrulanamadı, sayfadaki kayıt kullanılıyor';
  }
  render();
}
update();

})();
