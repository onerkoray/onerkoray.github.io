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
if (typeof module !== 'undefined') module.exports = {labCase,labSeries};
