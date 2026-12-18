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

if (typeof module !== 'undefined') module.exports = {panelMonths, panelRows};
