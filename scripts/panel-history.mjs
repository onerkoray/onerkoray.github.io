import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {feed,series,sources,graphics,tufe,years,query} from './panel-feed.mjs';

const archive=new URL('panel-history.json',import.meta.url);
const read=()=>JSON.parse(readFileSync(archive,'utf8'));
const fields={
  ucret:['net','gross','netShare','inflation','monthly'],
  sgk:['cap','severance','gross','capMultiple','inflation'],
  vergi:['tax','second','third','firstRate','inflation'],
  birikim:['usd','eur','fxDate','policy','policyDate','inflation','monthly']
};
const units={net:'TRY/month',gross:'TRY/month',netShare:'%',inflation:'% YoY',monthly:'% MoM',
  cap:'TRY/month',severance:'TRY/service year',capMultiple:'×',tax:'TRY/year',second:'TRY/year',
  third:'TRY/year',firstRate:'%',usd:'TRY/USD',eur:'TRY/EUR',policy:'%',fxDate:'date',policyDate:'date'};

function observations(){
  const rows={};
  for(const m of Object.keys(series).sort()){
    const {fx,...base}=series[m];
    const [policyDate,policy]=graphics.politikaFaizi.findLast(([d])=>d.slice(0,7)<=m);
    const brackets=years.includes(Number(m.slice(0,4))) ?
      query('?tarih='+m+'-01').ucret_gelir_vergisi.dilimler:null;
    if(brackets)assert.equal(+brackets[0].kumulatif_matrah_ust_tl,base.tax);
    const row={...base,netShare:+(100*base.net/base.gross).toFixed(4),
      capMultiple:+(base.cap/base.gross).toFixed(4),
      second:brackets?+brackets[1].kumulatif_matrah_ust_tl:null,
      third:brackets?+brackets[2].kumulatif_matrah_ust_tl:null,
      firstRate:brackets?+brackets[0].oran_yuzde:null,
      usd:fx?.usd??null,eur:graphics.kur[m]?.EUR??null,fxDate:fx?.date??null,policy,policyDate};
    for(const k of Object.keys(units)){
      const value=row[k];
      if(value===null)continue;
      if(units[k]==='date')assert(/^\d{4}-\d{2}-\d{2}$/.test(value));
      else assert(Number.isFinite(value),m+' '+k);
    }
    rows[m]=row;
  }
  return rows;
}

// First observed on this site, not necessarily first released by the source.
export function record(history,rows,day){
  const {first,changes}=structuredClone(history);
  const current=structuredClone(first);
  for(const {month,key,before,after} of changes){
    assert.equal(current[month].values[key],before);
    current[month].values[key]=after;
  }
  for(const m of Object.keys(current))assert(rows[m],'Kaybolan dönem '+m);
  for(const [month,values] of Object.entries(rows)){
    if(!current[month])first[month]={day,values};
    else for(const [key,after] of Object.entries(values)){
      const before=current[month].values[key];
      assert.notEqual(before,undefined);
      if(before!==after)changes.push({day,month,key,before,after});
    }
  }
  return {first,changes};
}

export function files(){
  const history=read(),rows=observations();
  assert.deepEqual(record(history,rows,'pending'),history,'Panel arşivi güncel değil. node scripts/panel-history.mjs --record');
  const output={};
  for(const [slug,keys] of Object.entries(fields)){
    const pick=obj=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
    output[slug]={version:1,slug,through:feed.through,units:pick(units),
      sources:{cpi:tufe.kaynakUrl,...(slug==='birikim'?
        {fx:graphics.kaynaklar.kurUrl,policy:graphics.kaynaklar.politikaFaiziUrl}:{legislation:sources})},
      series:Object.fromEntries(Object.entries(rows).map(([m,row])=>[m,pick(row)])),
      revisions:history.changes.filter(c=>keys.includes(c.key)),
      observedOn:Object.fromEntries(Object.entries(history.first).map(([m,r])=>[m,r.day]))};
  }
  return output;
}
export function writePanelFiles(put){
  for(const [slug,data] of Object.entries(files()))put('api/paneller/v1/'+slug+'.json',JSON.stringify(data));
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  assert.equal(process.argv[2],'--record');
  const day=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});
  const next=record(read(),observations(),day);
  writeFileSync(archive,JSON.stringify(next,null,2)+'\n');
}
