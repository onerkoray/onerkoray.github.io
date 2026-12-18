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
