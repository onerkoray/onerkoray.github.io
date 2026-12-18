(() => {
  const box = document.querySelector('[data-paneller]');
  const data = JSON.parse(box.querySelector('script').textContent);
  const months = Object.keys(data).sort();
  const [start,end] = box.querySelectorAll('select');
  const fields = ['net','cap','tax','inflation'];
  const format = new Intl.NumberFormat('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2});
  const num = v => format.format(v);
  const signed = v => (v>=0.005?'+':'')+num(Math.abs(v)<0.005?0:v);
  const pct = v => (v>=0.005?'+':v<=-0.005?'−':'')+'%'+num(Math.abs(v));
  let revision = 0;
  let csv;
  async function lookup(m) {
    try {
      const res = await fetch('/api/mevzuat/v1/parametreler/?tarih='+m+'-01');
      if(!res.ok) return null;
      const v = await res.json();
      const nums = [+v.asgari_ucret[0].net_aylik_tl,+v.sgk_prime_esas_kazanc[0].aylik_ust_sinir_tl,+v.ucret_gelir_vergisi.dilimler[0].kumulatif_matrah_ust_tl];
      if(v.tarih===m+'-01' && nums.every(n=>n>0&&Number.isFinite(n)))return {net:nums[0],cap:nums[1],tax:nums[2]};
    } catch { /* GitHub Pages uses the same dated build snapshot. */ }
    return null;
  }
  async function render(){
    const id=++revision;
    const a=start.value,b=end.value;
    const range=months.filter(m=>m>=a&&m<=b);
    box.querySelector('[data-year]').disabled=months.indexOf(b)<12;
    for(const opt of start.options) opt.disabled=opt.value>=b;
    for(const opt of end.options) opt.disabled=opt.value<=a;
    function draw(source,first,last){
      const rows=range.map(m=>({...data[m],...(m===a?first:m===b?last:null)}));
      const prices=rows.slice(1).reduce((p,v)=>p*(1+v.monthly/100),1);
      box.querySelector('[role=status]').textContent=a+' → '+b+' · '+range.length+' gözlem · '+source+' · TÜİK / TCMB';
      box.querySelectorAll('.panel-grid section').forEach((section,i)=>{
        const values=rows.map(row=>row[fields[i]]);
        const x=values[0],y=values.at(-1);
        const lo=Math.min(...values),span=Math.max(...values)-lo;
        const pts=values.map((v,j)=>[320*j/(values.length-1),span?54-50*(v-lo)/span:29].join(','));
        section.querySelector('polyline').setAttribute('points',pts.join(' '));
        section.querySelector('output').textContent=i===3?'%'+num(y):num(y)+' TL';
        section.querySelector('[data-result]').textContent=i===3?
          'Fark '+signed(y-x)+' puan · Dönem TÜFE %'+num((prices-1)*100):
          'Nominal '+pct((y/x-1)*100)+' · Reel '+pct((y/x/prices-1)*100);
      });
      const matrix=rows.map((v,i)=>[range[i],v.net,v.cap,v.tax,v.monthly,v.inflation]);
      box.querySelector('tbody').innerHTML=matrix.map(row=>'<tr>'+row.map((v,j)=>'<td>'+(j?num(v):v)+'</td>').join('')+'</tr>').join('');
      csv=['ay,net_asgari_tl,sgk_tavan_tl,ilk_dilim_tl,tufe_aylik_pct,tufe_yillik_pct',...matrix.map(r=>r.join(','))].join('\r\n');
    }
    draw('Bordro Motoru dönem kaydı');
    const [first,last]=await Promise.all([lookup(a),lookup(b)]);
    if(id===revision&&first&&last)draw('Mevzuat API',first,last);
  }
  function year(){
    const i=months.indexOf(end.value);
    start.value=months[Math.max(0,i-12)];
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
  start.onchange=end.onchange=render;
  year();
})();
