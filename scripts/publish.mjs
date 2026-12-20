/*
 * Yayın: derle ve kopyala. Sayfa metnine dokunmaz.
 *
 * Bütün sayfalar, laboratuvar ve modül sayfaları dahil, kaynakta üretilir
 * (scripts/build-all.mjs). Burada yalnız şunlar olur:
 *   1. Geliştirme dosyaları dışındaki her şey site-dist/ altına aynen kopyalanır.
 *   2. Panel API'si (api/paneller/v1/) veriden derlenir.
 *   3. Çevrimdışı paket ve site içi arama dizini derlenir.
 *   4. Çıktı denetlenir: kaynaktaki her yayın klasörü çıktıda var, emekli
 *      araçlar hiçbir yerde yok.
 *
 * 19 Aralık 2026'ya kadar bu dosya yayın sırasında yüzlerce metin
 * değişikliği yapıyordu (mod sayfaları, laboratuvar, sayaçlar, bağlantılar);
 * kaynak ile yayın birbirinden ayrılmıştı. Hepsi kaynağa taşındı.
 *
 * Kullanım: node scripts/publish.mjs [--quick]   (--quick: arama dizini yok)
 */
import {rmSync,readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync,copyFileSync,statSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {reviewed,sources,feed,graphics,tufe} from './panel-feed.mjs';
import {writePanelFiles} from './panel-history.mjs';
import verifyPanels from './panel-test.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);
const out='site-dist';
assert(!existsSync(out),'Yayın için temiz bir çalışma dizini gerekiyor');
const read=f=>readFileSync(f,'utf8');
const put=(f,s)=>{mkdirSync(dirname(join(out,f)),{recursive:true});writeFileSync(join(out,f),s)};

/* Yayına girmeyenler: geliştirme ve depo dosyaları. api/ kaynakta Vercel
   işlevleri içindir; yayındaki api/paneller/ aşağıda derlenir. */
const DEV_KLASOR=new Set(['.git','.github','tools','scripts','docs','api','node_modules','pagefind','_cekirdek',out]);
const DEV_DOSYA=/^(?:\.gitignore|\.vercelignore|\.nojekyll|vercel\.json|CNAME|LICENSE|README\.md|AGENTS\.md|CLAUDE\.md|SECURITY\.md|CITATION\.cff|pagefind\.yml)$/;
/* Testler yayında kalır: sayfalar kendi testlerine bağlantı verir. */
const gelistirme=f=>f.endsWith('.cjs');

function kopyala(dir=''){
 for(const item of readdirSync(dir||'.',{withFileTypes:true})){
  const f=dir?dir+'/'+item.name:item.name;
  if(item.isDirectory()){
   if(!dir&&DEV_KLASOR.has(item.name))continue;
   if(item.name.startsWith('.')&&f!=='.well-known')continue;
   kopyala(f);continue;
  }
  if(!item.isFile()||(!dir&&DEV_DOSYA.test(item.name))||gelistirme(f))continue;
  mkdirSync(dirname(join(out,f)),{recursive:true});
  copyFileSync(f,join(out,f));
 }
}
import {paketle} from "./paketle.mjs";
kopyala();
paketle(out);

verifyPanels(feed);
writePanelFiles(put);
put('api/paneller/v1/seri.json',JSON.stringify({...feed,currency:'TRY',cpiThrough:tufe.sonAy,
 legislationThrough:[...reviewed.keys()].at(-1),
 units:{net:'TRY/month',gross:'TRY/month',cap:'TRY/month',tax:'TRY/year',severance:'TRY/service year',inflation:'% YoY',monthly:'% MoM',fx:'TRY/USD'},
 sources:{cpi:tufe.kaynakUrl,usd:graphics.kaynaklar.kurUrl,legislation:sources}}));

mkdirSync(join(out,'scripts'));
for(const f of ['build-offline.mjs','build-search.mjs']){
 copyFileSync('scripts/'+f,join(out,'scripts',f));
 if(f==='build-offline.mjs'||!process.argv.includes('--quick'))execFileSync(process.execPath,[join(out,'scripts',f)],{stdio:'inherit'});
}
rmSync(join(out,'scripts'),{recursive:true});

/* Denetim */
for(const ad of readdirSync('.')){
 if(DEV_KLASOR.has(ad)||ad.startsWith('.')||!statSync(ad).isDirectory())continue;
 assert(existsSync(join(out,ad)),'Kaynaktaki klasör yayında yok: '+ad);
}
const plan=JSON.parse(read('scripts/emekli-araclar.json'));
for(const slug of [...plan.kaldirilan,...Object.keys(plan.modlar)]){
 assert(!existsSync(join(out,slug,'index.html')),'Emekli araç yayında: '+slug);
 for(const file of ['sitemap.xml','feed.xml','atom.xml','llms.txt','llms-full.txt','content.json','arama-oneriler.json','sw.js','offline-release.js']){
  const s=read(join(out,file));
  assert(!s.includes('korayoner.dev/'+slug+'/')&&!s.includes('"/'+slug+'/'),file+' → '+slug);
 }
}
for(const [slug,m] of Object.entries(plan.modlar)){
 assert(existsSync(join(out,'modul',m.kimlik,'index.html')),'Modül sayfası yok: '+m.kimlik);
 assert(read(join(out,m.ev,'index.html')).includes('data-mod="/modul/'+m.kimlik+'/"'),'Sekme yok: '+slug);
}
const M=JSON.parse(read('content.json'));
console.log('Yayın hazır:',M.sayaclar.arac,'araç,',M.sayaclar.indekslenebilir,'dizinlenebilir sayfa.');
