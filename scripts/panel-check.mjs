import assert from 'node:assert/strict';
import {files,record} from './panel-history.mjs';
import {feed} from './panel-feed.mjs';
import expectedMonth from './panel-age.js';

const init=record({first:{},changes:[]},{jan:{value:1}},'a');
const added=record(init,{jan:{value:1},feb:{value:2}},'b');
assert.equal(added.changes.length,0);
const rows={jan:{value:3},feb:{value:2}};
const revised=record(added,rows,'c');
assert.deepEqual(revised.changes,[{day:'c',month:'jan',key:'value',before:1,after:3}]);
assert.deepEqual(record(revised,rows,'d'),revised);
assert.throws(()=>record(revised,{jan:rows.jan},'d'));
assert.equal(expectedMonth(new Date('2026-01-09T20:59Z')),'2025-11');
assert.equal(expectedMonth(new Date('2026-01-09T21:00Z')),'2025-12');

const panels=files();
const months=Object.keys(feed.series).sort();
for(const d of Object.values(panels)){
  assert.deepEqual(Object.keys(d.series),months);
  assert.equal(d.through,months.at(-1));
}
if(process.argv.includes('--live')){
  const minimum=expectedMonth();
  assert(feed.through>=minimum,'Beklenen en az '+minimum+', son ortak ay '+feed.through);
  for(const [slug,d] of Object.entries(panels)){
    const latest=d.series[d.through];
    assert(!Object.values(latest).includes(null),slug+' eksik gösterge');
    if(slug==='birikim')assert.equal(latest.fxDate.slice(0,7),d.through);
  }
  for(const [slug,d] of Object.entries({seri:feed,...panels})){
    for(let i=0;;i++){
      try{
        const r=await fetch('https://korayoner.dev/api/paneller/v1/'+slug+'.json',
          {signal:AbortSignal.timeout(12000),cache:'no-cache',redirect:'error'});
        assert.equal(r.status,200,slug);
        const json=await r.json();
        if(slug==='seri')assert.deepEqual({version:json.version,through:json.through,series:json.series},feed);
        else assert.deepEqual(json,d,slug+' yayın ile uyuşmuyor');
        break;
      }catch(error){
        if(i===2)throw error;
        await new Promise(done=>setTimeout(done,5000));
      }
    }
  }
}
console.log('Panel kontrolü geçti',months.length,feed.through);
