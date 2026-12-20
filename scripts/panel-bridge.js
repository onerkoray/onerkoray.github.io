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
