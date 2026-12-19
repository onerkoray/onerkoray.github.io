// Run after npm ci --prefix scripts. Only the throwaway checkout is modified.
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {cpSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,sep} from 'node:path';

const dir=mkdtempSync(join(tmpdir(),'panel-test-'));
const read=file=>readFileSync(join(dir,file),'utf8');
const write=(file,value)=>writeFileSync(join(dir,file),value);
const json=file=>JSON.parse(read(file));
const archive='scripts/panel-history.json';
const output='site-dist/api/paneller/v1/';
function run(args,expected,env={}){
  const r=spawnSync(process.execPath,args,{cwd:dir,encoding:'utf8',env:{...process.env,...env}});
  if(r.error)throw r.error;
  if(expected){
    assert.equal(r.status,1,r.stderr);
    assert(r.stderr.includes(expected),r.stderr);
  }else assert.equal(r.status,0,r.stderr);
}
function snapshot(){
  run(['scripts/publish.mjs','--quick']);
  const files=Object.fromEntries(['seri','ucret','sgk','vergi','birikim'].map(k=>[k,json(output+k+'.json')]));
  return files;
}
try{
  execFileSync('git',['checkout-index','--all','--prefix='+dir+sep]);
  cpSync('scripts/node_modules',join(dir,'scripts/node_modules'),{recursive:true});
  const original=snapshot();
  const through=original.seri.through;
  const month=Object.keys(original.seri.series).sort().at(-2);
  const before=original.seri.series[month].inflation;
  const after=+(before+0.1).toFixed(2);
  const source='finans/tufe-serisi.js';
  const history=json(archive);
  write('old.json',JSON.stringify(original.vergi));
  rmSync(join(dir,'site-dist'),{recursive:true});
  write(source,read(source)+'\nmodule.exports.aylar['+JSON.stringify(month)+'].yillik='+after+';\n');
  run(['scripts/panel-check.mjs'],'Panel arşivi güncel değil');
  const record=['scripts/panel-history.mjs','--record'];
  run(record);
  const saved=read(archive);
  const change={day:json(archive).changes.at(-1).day,month,key:'inflation',before,after};
  assert.match(change.day,/^\d{4}-\d{2}-\d{2}$/);
  history.changes.push(change);
  assert.deepEqual(json(archive),history);
  run(record);
  assert.equal(read(archive),saved);
  const revised=snapshot();
  for(const [key,data] of Object.entries(original)){
    data.series[month].inflation=after;
    if(key!=='seri')data.revisions.push(change);
    assert.deepEqual(revised[key],data,key);
  }
  console.log('Tek revizyon, değişmeyen ilk kayıt, beş tutarlı API çıktısı');

  // Keep production URL and retry logic intact. No request can leave this process.
  write('fixture.mjs',`
    import {readFileSync} from 'node:fs';
    const Clock=Date;
    globalThis.Date=class extends Clock {
      constructor(...args){super(...(args.length?args:[process.env.PANEL_TIME]))}
    };
    globalThis.fetch=async url=>{
      const name=String(url).split('/').pop();
      if(url!=='https://korayoner.dev/api/paneller/v1/'+name)throw Error('Unexpected URL');
      const file=process.env.OLD_PANEL==='1' && name==='vergi.json'?'old.json':'site-dist/api/paneller/v1/'+name;
      return new Response(readFileSync(file));
    };
  `);
  const [year,m]=through.split('-').map(Number);
  const cutoff=Date.UTC(year,m+1,9,21);
  const check=['--import','./fixture.mjs','scripts/panel-check.mjs','--live'];
  const ok={PANEL_TIME:new Date(cutoff-1).toISOString(),OLD_PANEL:'0'};
  run(check,undefined,ok);
  run(check,'Beklenen en az',{PANEL_TIME:new Date(cutoff).toISOString()});
  run(check,'vergi yayın ile uyuşmuyor',{...ok,OLD_PANEL:'1'});
  run(check,undefined,ok);
  console.log('İstanbul ay eşiği, eski yanıt ve toparlanma doğrulandı');
}finally{
  rmSync(dir,{recursive:true,force:true});
}
