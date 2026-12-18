import assert from 'node:assert/strict';
import model from './panel-model.js';

export default function verify(feed) {
  const months = model.panelMonths(feed);
  const {series} = feed;
  const close = (x, y) => assert(Math.abs(x-y) < 1e-8, x+' ≠ '+y);
  const [first, last] = model.panelRows(series, ['2023-06','2023-07']);
  assert.deepEqual([first.severance,last.severance], [19982.83,23489.83]);
  close(last.prices, 1.0949);
  close(last.capRatio, 100608.90 / 13414.50);
  close(last.wageIndex, 100 * 11402.32 / 8506.8 / 1.0949);
  const copy = structuredClone(feed);
  delete copy.series[months[4]];
  assert.throws(() => model.panelMonths(copy));
  for (const change of [{monthly:null},{monthly:-100},{net:0},{fx:{date:'2000-01-01',usd:1}}]) {
    const bad = structuredClone(feed);
    Object.assign(bad.series[months[2]], change);
    assert.throws(() => model.panelMonths(bad));
  }
  const mock = {a:{...first, monthly:75,fx:null},b:{...first, monthly:10},c:{...first, monthly:-5}};
  const [base,,end] = model.panelRows(mock,['a','b','c']);
  assert.equal(base.wageIndex,100);
  close(end.cashIndex,100/1.045);
  close(end.taxGap,-0.045*first.tax);
  assert.equal(end.usdIndex,null);
  for (const start of months.slice(0,-1)) {
    const rows = model.panelRows(series,months.filter(m => m>=start));
    for (const r of rows) {
      close(r.wageIndex*r.prices,100*r.net/series[start].net);
      close(r.taxGap + series[start].tax*r.prices,r.tax);
      if (r.usdIndex !== null) close(r.usdIndex/r.cashIndex,r.fx.usd/series[start].fx.usd);
    }
  }
}
