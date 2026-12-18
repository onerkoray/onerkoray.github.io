(() => {
  const box = document.querySelector('[data-paneller]');
  if (!box) return;
  const series = JSON.parse(box.querySelector('script').textContent);
  const select = box.querySelector('select');
  const values = box.querySelectorAll('output');
  const fmt = new Intl.NumberFormat('tr-TR', {minimumFractionDigits:2,maximumFractionDigits:2});
  let ticket = 0;
  async function refresh() {
    const id = ++ticket;
    const month = select.value;
    const local = series[month];
    const display = (record, source) => {
      if (id !== ticket) return;
      const fields = [record.net, record.cap, record.tax, local.inflation];
      fields.forEach((x,i) => {
        const field = ['net','cap','tax','inflation'][i];
        const history = Object.keys(series).filter(m => m <= month).slice(0,12).reverse().map(m=>series[m][field]);
        history[history.length-1] = x;
        const min = Math.min(...history), range = Math.max(...history)-min;
        const points = history.map((v,j)=>[220*j/Math.max(1,history.length-1),range?38-34*(v-min)/range:21].join(','));
        box.querySelectorAll('polyline')[i].setAttribute('points',points.join(' '));
        const delta = x-history[0];
        box.querySelectorAll('[data-fark]')[i].textContent = history.length===1?'Serinin ilk ayı':(history.length-1)+' ayda '+(delta===0?'değişmedi':(delta>0?'+':'')+fmt.format(delta)+(i===3?' puan':' TL'));
        values[i].textContent = x == null ? 'Veri yok' : (i === 3 ? '%' : '') + fmt.format(x) + (i === 3 ? '' : ' TL');
      });
      box.querySelector('[role=status]').textContent = month + ' · ' + source + ' · TÜFE verisi TÜİK / TCMB';
    };
    display(local, 'Bordro Motoru dönem kaydı');
    try {
      const res = await fetch('/api/mevzuat/v1/parametreler/?tarih=' + month + '-01');
      if (!res.ok) return;
      const data = await res.json();
      if (data.tarih !== month + '-01') return;
      const fields = [data.asgari_ucret[0].net_aylik_tl,data.sgk_prime_esas_kazanc[0].aylik_ust_sinir_tl,data.ucret_gelir_vergisi.dilimler[0].kumulatif_matrah_ust_tl];
      if (fields.every(v => Number.isFinite(+v) && +v > 0)) display({net:+fields[0],cap:+fields[1],tax:+fields[2]},'Mevzuat API');
    } catch { /* Statik yayında aynı motorun tarihli kopyası kalır. */ }
  }
  select.addEventListener('change', refresh);
  refresh();
})();
