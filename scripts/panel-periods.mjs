import assert from 'node:assert/strict';

const keys=['net','gross','cap','severance','tax'];
const hosts={wage:'csgb.gov.tr',cap:'sgk.gov.tr',tax:'cdn.gib.gov.tr',severance:'csgb.gov.tr'};

// Panel kayıtları yalnızca doğrulanan beş tutarı kapsar. Yeni bir bordro
// yılı için kesinti oranları ve diğer yasal parametreler ayrıca gerekir.
export function approvedMonths(records,years,query){
 const result=new Map();
 let expected='2026-01-01';
 for(const r of records){
   assert.equal(r.from,expected,'Mevzuat dönem boşluğu veya çakışması');
   assert(/^\d{4}-\d{2}-\d{2}$/.test(r.to));
   assert(r.from<=r.to && r.from.slice(0,4)===r.to.slice(0,4));
   const next=new Date(r.to+'T00:00:00Z');
   assert.equal(next.toISOString().slice(0,10),r.to);
   next.setUTCDate(next.getUTCDate()+1);
   expected=next.toISOString().slice(0,10);
   assert(expected.endsWith('-01'),'Eksik ay');
   for(const [key,host] of Object.entries(hosts)){
     const u=new URL(r.sources[key]);
     assert(u.protocol==='https:' && u.host.replace(/^www\./,'')===host && !u.username && !u.password);
   }
   for(const key of keys)assert(Number.isSafeInteger(r[key])&&r[key]>0);
   assert(r.net<=r.gross && r.gross<=r.cap);
   const amounts=Object.fromEntries(keys.map(k=>[k,r[k]/100]));
   for(let month=r.from;month<=r.to;){
     if(years.includes(+month.slice(0,4))){
       const d=query('?tarih='+month);
       const [w]=d.asgari_ucret;
       assert.deepEqual(amounts,{
         net:+w.net_aylik_tl, gross:+w.brut_aylik_tl,
         cap:+d.sgk_prime_esas_kazanc[0].aylik_ust_sinir_tl,
         severance:+d.kidem_tazminati_tavani[0].yillik_tavan_tl,
         tax:+d.ucret_gelir_vergisi.dilimler[0].kumulatif_matrah_ust_tl
       },'Onaylı dönem Bordro Motoru ile çelişiyor '+month);
     }
     result.set(month.slice(0,7),{amounts,from:r.from,sources:r.sources});
     const date=new Date(month+'T00:00:00Z');
     date.setUTCMonth(date.getUTCMonth()+1);
     month=date.toISOString().slice(0,10);
   }
 }
 assert(result.size>=12);
 return result;
}
