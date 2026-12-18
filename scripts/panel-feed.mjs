import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
import graphics from '../finans/grafik-verisi.js';
import {approvedMonths} from './panel-periods.mjs';
import api from '../api/mevzuat/v1/parametreler.js';
import tufe from '../finans/tufe-serisi.js';

function query(path){
 let result;
 api({url:'/api/mevzuat/v1/parametreler/'+path,method:'GET'},{setHeader(){},end(s){result=JSON.parse(s)}});
 return result;
}
const years=query('').yillar;
const reviewed=approvedMonths(JSON.parse(read('scripts/panel-donemleri.json')),years,query);
const series={};
const sources={};
for(const month of Object.keys(tufe.aylar).sort().reverse()){
 const fx=graphics.kur[month];
 const economic={inflation:tufe.aylar[month].yillik,monthly:tufe.aylar[month].aylik,
   fx:fx?{usd:fx.USD,date:fx.tarih}:null};
 if(month>='2026-01'){
   const record=reviewed.get(month);
   if(!record)continue;
   series[month]={...record.amounts,...economic};
   sources[record.from]=record.sources;
   continue;
 }
 if(!years.includes(+month.slice(0,4)))continue;
 const d=query('?tarih='+month+'-01');
 assert.equal(d.tarih,month+'-01');
 const [wage]=d.asgari_ucret;
 const [sgk]=d.sgk_prime_esas_kazanc;
 const [exit]=d.kidem_tazminati_tavani;
 const tariff=d.ucret_gelir_vergisi;
 for(const item of [wage,sgk,exit,tariff]){
   assert(item.gecerli_baslangic<=d.tarih && item.gecerli_son>=d.tarih);
   assert.equal(new URL(item.kaynak.url).protocol,'https:');
 }
 series[month]={
   net:+wage.net_aylik_tl,gross:+wage.brut_aylik_tl,cap:+sgk.aylik_ust_sinir_tl,
   severance:+exit.yillik_tavan_tl,tax:+tariff.dilimler[0].kumulatif_matrah_ust_tl,
   ...economic
 };
 const key=[wage,sgk,exit,tariff].map(item=>item.gecerli_baslangic).sort().at(-1);
 sources[key]={wage:wage.kaynak.url,cap:sgk.kaynak.url,severance:exit.kaynak.url,tax:tariff.kaynak.url};
}
const feed={version:1,through:Object.keys(series)[0],series};
export {query,years,reviewed,series,sources,feed,graphics,tufe};
