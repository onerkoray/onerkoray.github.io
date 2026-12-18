import assert from 'node:assert/strict';
import calc from './lab-model.js';
import model from './panel-model.js';

export function checkLab(feed) {
  const {labCase,labSeries} = calc;
  const rows = model.panelRows(feed.series, model.panelMonths(feed));
  const near = (a,b)=>assert(Math.abs(a-b)<1e-6);
  for (const kind of ['net','cap','tax','inflation']) {
    const points=calc.labSweep(kind,rows,50000,2);
    assert.equal(points.length,9);
    assert.equal(points.filter(p=>p.current).length,1);
    assert(points.every(p=>Number.isFinite(p.output)&&p.output>=0));
    const key=kind==='cap'?'final':kind==='tax'?'excess':'real';
    near(points[4].output,labCase(kind,rows,50000,2)[key]);
    assert.deepEqual(calc.labShifts(kind,[rows[0],rows[0]]),[]);
  }
  for(const kind of ['net','inflation']){
    const point=calc.labSweep(kind,rows,10000,2.37).find(p=>p.current);
    near(point.output,labCase(kind,rows,10000,2.37).real);
  }
  const sample=[{monthly:1,tax:100},{monthly:-2,tax:100},{monthly:1,tax:140}].map((v,i)=>({...v,month:rows[i].month}));
  near(calc.labShifts('tax',sample)[0].delta,40);
  assert.deepEqual(calc.labShifts('inflation',sample).map(v=>v.delta),[3,-3]);
  assert.equal(calc.labSweep('net',rows,1000,-99).length,5);
  assert.equal(calc.labSweep('tax',rows,1e9,0).length,5);
  for(let i=1;i<rows.length;i++) {
    const r = rows.slice(0,i+1), end = r.at(-1);
    near(labCase('net',r,50000,(end.prices-1)*100).gap,0);
    const floor = labCase('inflation',r,100,0);
    near(floor.real,end.cashIndex);
    near(labCase('inflation',r,100,floor.breakEven).real,100);
    near(labCase('cap',r,end.severance+10,3).gap,30);
    near(labCase('cap',r,1,2).final,2);
    assert.equal(labCase('tax',r,end.tax,0).crossing,2);
    assert.equal(labCase('tax',r,1,0).crossing,null);
    near(labCase('tax',r,20000,0).final,20000*Number(end.month.slice(5)));
    for (const key of ['net','cap','tax','inflation']) {
      const n=labSeries(key,r,20000,2,false).at(-1);
      const real=labSeries(key,r,20000,2,true).at(-1);
      n.forEach((val,k)=>val===null?assert.equal(real[k],null):near(real[k]*end.prices,val));
    }
  }
  const span = model.panelRows(feed.series,['2023-06','2023-07']);
  near(labCase('cap',span,40000,2).final,46979.66);
  near(labCase('net',span,10000,10).gap,51);
  near(labSeries('inflation',span,100,1,true)[1][2],101/1.0949);
  const gap = span.map(r=>({...r,usdIndex:null}));
  assert.equal(labCase('inflation',gap,100,2).usd,null);
  assert.equal(labSeries('inflation',gap,100,2,true)[1][1],null);
  assert.throws(()=>labCase('tax',span,0,0));
}
