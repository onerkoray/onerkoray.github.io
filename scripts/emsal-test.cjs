"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

async function indir(page, secici, hedef) {
  const [dosya] = await Promise.all([
    page.waitForEvent("download"),
    page.locator(secici).click()
  ]);
  await dosya.saveAs(hedef);
  await dosya.delete();
}

// Yerel ve canlı denetimde indirilen kodu karşılaştır, yalnızca depodaki kodu çalıştır.
async function emsal(page, dokunmatik) {
  const bul = id => page.locator("#vk-" + id);
  const seri = "wb-ny-gdp-pcap-cd-tur";
  const istekler = [];
  page.on("request", req => {
    const url = new URL(req.url());
    if (url.pathname.startsWith("/yayinlar/donem/")) istekler.push(url.pathname);
  });
  await bul("ac").click();
  await bul("panel").waitFor();
  await bul("seri").selectOption(seri);
  await bul("haric").selectOption("BRA");
  assert.deepEqual(istekler, [], "Geçmiş istenmeden yüklendi");
  await bul("tarih").locator("summary").click();
  await bul("aralik").waitFor();
  await bul("ilk").selectOption({ label: "2010" });
  await bul("bitis").selectOption({ label: "2020" });
  assert.ok(await bul("bitis").evaluate(s => [...s.options].find(o=>o.text==="2010").disabled));
  assert.ok(await bul("ilk").evaluate(s => [...s.options].find(o=>o.text==="2020").disabled));
  assert.deepEqual(await bul("farklar").locator("th").allTextContents(), ["2010","2020","Değişim"]);
  assert.equal(await bul("seyir").locator("path").count(),2);
  assert.ok(await bul("seyir").locator("path").evaluateAll(ps => ps.every(p=>p.getTotalLength()>0)));
  assert.ok(await bul("tarih").evaluate(e=>e.scrollWidth<=e.clientWidth),"Karşılaştırma taşıyor");
  const satirlar = bul("cubuklar").locator("tr");
  assert.ok(await satirlar.count()>2);
  assert.ok(!(await bul("cubuklar").innerText()).includes("Brezilya"));
  const tur = bul("cubuklar").locator("tr:has(strong) td:last-child");
  const goreli = await tur.innerText();
  await bul("referans").selectOption("sifir");
  const mutlak = await tur.innerText();
  assert.notEqual(goreli,mutlak);
  await bul("referans").selectOption("medyan");
  assert.equal(await tur.innerText(),goreli);
  await bul("imlec").press("Home");
  assert.match(await bul("okuma").innerText(), /^2010 /);
  const isaret = bul("seyir").locator(".vk-isaret");
  const x = () => isaret.evaluate(e=>e.x1.baseVal.value);
  const sol = await x();
  if (dokunmatik) await bul("seyir").tap();
  else await bul("seyir").click();
  assert.match(await bul("okuma").innerText(), /^2015 /);
  const orta = await x();
  await bul("imlec").press("End");
  assert.match(await bul("okuma").innerText(), /^2020 /);
  assert.ok(sol < orta && orta < await x(), "Grafik imleci hareket etmedi");
  assert.deepEqual(istekler, ["/yayinlar/donem/"+seri+".json"]);

  await bul("model").click();
  await bul("uyum").waitFor();
  const kare=bul("sacilim").locator("rect");
  const adet=await kare.count();
  const katsayi=await bul("katsayi").locator("td").allTextContents();
  assert.equal(katsayi.length,3);
  assert.ok(katsayi.every(v=>v.length && Math.abs(Number(v.replace(",",".")))<=1));
  if (adet) {
    await bul("uzak").selectOption({index:1});
    assert.match(await bul("nokta").innerText(),/İşaretli/);
  }
  await bul("esik").selectOption("3");
  assert.ok(await kare.count()<=adet);
  assert.deepEqual(await bul("katsayi").locator("td").allTextContents(),katsayi);
  await bul("esik").selectOption("1.5");
  const cizgiler=bul("sacilim").locator('line[visibility="visible"]');
  for (const tur of ["sen","ols","ikisi"]) {
    await bul("dogrular").selectOption(tur);
    assert.equal(await cizgiler.count(),tur==="ikisi"?2:1);
  }
  await bul("bas").selectOption({label:"2010"});
  await bul("son").selectOption({label:"2020"});
  const puan = bul("sacilim").locator("circle");
  assert.equal(await puan.count(),12);
  const istatistik = await bul("istatistik").innerText();
  await bul("takas").click();
  assert.equal(await bul("istatistik").innerText(),istatistik);
  await bul("tip").selectOption("fark");
  assert.equal(await puan.count(),11);
  await bul("gozlem").press("Home");
  assert.match(await bul("nokta").innerText(),/^2011 /);
  await bul("sacilim").evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
  const pos=await puan.nth(4).boundingBox();
  const xy=[pos.x+pos.width/2,pos.y+pos.height/2];
  if(dokunmatik) await page.touchscreen.tap(...xy);
  else await page.mouse.click(...xy);
  assert.match(await bul("nokta").innerText(),/^2015 /);
  await bul("gecikme").selectOption("1");
  await bul("pencere").selectOption("4");
  await bul("gozlem").press("Home");
  assert.match(await bul("nokta").innerText(),/^2011 · X [(]2010[)]/);
  assert.match(await bul("guven").innerText(),/Pearson r \[.+Eğim \[/);
  assert.equal(await bul("hareket").locator("circle").count(),8);
  await bul("pencere-sec").press("Home");
  assert.match(await bul("pencere-oku").innerText(),/^2011 – 2014/);
  await bul("pencere-sec").press("End");
  assert.match(await bul("pencere-oku").innerText(),/^2017 – 2020/);
  const fiyat="wb-fp-cpi-totl-zg-tur", gelir="wb-ny-gdp-pcap-cd-tur";
  await bul("kontrol-0").selectOption(fiyat);
  await bul("coklu").waitFor();
  assert.equal(await bul("kontrol-1").locator('option[value="'+fiyat+'"]').count(),0);
  await bul("kontrol-1").selectOption(gelir);
  await bul("coklu").waitFor();
  assert.equal(await bul("etkiler").locator("svg").count(),3);
  assert.match(await bul("vif").innerText(),/VIF/);
  await bul("kontrol-1").selectOption("");
  await bul("coklu").waitFor();
  assert.equal(await bul("etkiler").locator("svg").count(),2);
  await bul("kontrol-1").selectOption(gelir);
  await bul("coklu").waitFor();
  assert.match(await bul("dw").innerText(),/Durbin–Watson d =/);
  assert.match(await bul("bp").innerText(),/Koenker LM =/);
  assert.equal(await bul("sh").locator("tr").count(),4);
  const hucre=bul("sh").locator("tr").first().locator("td").last();
  const otomatik=await hucre.innerText();
  await bul("hac").selectOption("1");
  assert.notEqual(await hucre.innerText(),otomatik);
  assert.equal(await bul("cook").locator("line").count(),10);
  assert.equal(await bul("silme").locator("tr").count(),4);
  await bul("etki-sec").selectOption("3");
  assert.equal(await bul("artik-sec").inputValue(),"3");
  await bul("artik-sec").press("Home");
  assert.equal(await bul("etki-sec").inputValue(),"0");
  assert.match(await bul("artik-oku").innerText(),/^2011 /);
  await bul("artik-tip").selectOption("tahmin");
  assert.equal(await bul("artik").locator("path").count(),0);
  assert.equal(await bul("artik").locator("circle").count(),11);
  await bul("artik").evaluate(e=>e.scrollIntoView({block:"center",behavior:"instant"}));
  const hedef=await bul("artik").locator("circle").nth(4).boundingBox();
  const konum=[hedef.x+hedef.width/2,hedef.y+hedef.height/2];
  if(dokunmatik) await page.touchscreen.tap(...konum);
  else await page.mouse.click(...konum);
  assert.match(await bul("artik-oku").innerText(),/^2015 /);
  await bul("artik-tip").selectOption("zaman");
  assert.equal(await bul("artik").locator("path").count(),1);
  assert.match(await bul("artik-oku").innerText(),/^2015 /);
  assert.ok(await bul("analiz").evaluate(e=>e.scrollWidth<=e.clientWidth),"Analiz taşıyor");
  const dizin = fs.mkdtempSync(path.join(os.tmpdir(),"emsal-"));
  try {
    const kaynak = path.join(__dirname,"../yayinlar/katalog.js");
    const kod = path.join(dizin,"katalog.js");
    const veri = path.join(dizin,"veri.json");
    await indir(page,'#vk-panel a[download][href^="katalog.js"]',kod);
    await page.context().setOffline(true);
    await indir(page,"#vk-indir",veri);
    assert.ok(fs.readFileSync(kod).equals(fs.readFileSync(kaynak)),
      "İndirilen hesap kodu kaynakla uyuşmuyor");
    const d = JSON.parse(fs.readFileSync(veri,"utf8"));
    assert.equal(d.seri.id,seri);
    assert.equal(d.tarihce.haric,"BRA");
    assert.ok(!d.karsilastirma.ortak.includes("BRA"));
    const rows = d.karsilastirma.dizi;
    assert.deepEqual(rows.map(r=>r[0]),Array.from({length:11},(_,i)=>String(2010+i)));
    const fmt = n => n.toLocaleString("tr-TR",{maximumFractionDigits:3});
    const fark = [1,2].map(i=>rows.at(-1)[i]-rows[0][i]);
    const imzali = x => (x>0 ? "+" : "") + fmt(x);
    assert.equal(mutlak,imzali(fark[0]));
    assert.equal(goreli,imzali(fark[0]-d.dagilim.medyan));
    assert.equal(d.dagilim.ulkeler.length,d.karsilastirma.ortak.length+1);
    assert.deepEqual(await bul("farklar").locator("tr:last-child td").allTextContents(),fark.map(fmt));
    // Çalışma dizininde yalnızca indirilen iki dosya var.
    const calistir = () => spawnSync(process.execPath,[
      "--permission","--allow-fs-read="+dizin, "--allow-fs-read="+kaynak, kaynak, veri
    ],{cwd:dizin,encoding:"utf8",timeout:6000});
    const sonuc = calistir();
    assert.equal(sonuc.status,0,sonuc.stderr);
    const asil = d.dagilim.medyan;
    d.dagilim.medyan = null;
    fs.writeFileSync(veri,JSON.stringify(d));
    assert.match(calistir().stderr,/AssertionError/);
    d.dagilim.medyan = asil;
    d.karsilastirma.degisim[0] += 1;
    fs.writeFileSync(veri,JSON.stringify(d));
    const bozuk = calistir();
    assert.equal(bozuk.status,1);
    assert.match(bozuk.stderr,/AssertionError/);
    await indir(page,"#vk-model-indir",veri);
    const analiz=JSON.parse(fs.readFileSync(veri,"utf8"));
    assert.equal(analiz.sonuc.n,10);
    assert.equal(analiz.fark,true);
    assert.equal(analiz.cifti[0].id,"wb-sl-uem-totl-zs-tur");
    assert.equal(calistir().status,0);
    assert.equal(analiz.gecikme,1);
    assert.equal(analiz.pencere,4);
    assert.equal(analiz.sonuc.hareket.length,7);
    assert.equal(analiz.esik,1.5);
    const coklu=analiz.sonuc.coklu;
    assert.equal(coklu.n,10);
    assert.deepEqual(analiz.kontroller.map(k=>k.id),[fiyat,gelir]);
    assert.ok(coklu.katsayilar.every(k=>k.vif>=1 && Math.abs(k.kismi)<=1));
    assert.ok(coklu.tani.hatalar.every(h=>h.hc3>0 && h.klasik>0));
    const tani=coklu.tani;
    assert.equal(analiz.hacBant,1);
    assert.deepEqual(analiz.hacHatalar,tani.hac.bantlar[1]);
    assert.equal(tani.etki.length,coklu.n);
    delete coklu.tani;
    fs.writeFileSync(veri,JSON.stringify(analiz));
    assert.match(calistir().stderr,/AssertionError/);
    analiz.yontem="iliski-4";
    fs.writeFileSync(veri,JSON.stringify(analiz));
    assert.equal(calistir().status,0);
    analiz.yontem="iliski-5";
    coklu.tani={...tani};
    delete coklu.tani.hac;
    delete coklu.tani.etki;
    fs.writeFileSync(veri,JSON.stringify(analiz));
    assert.equal(calistir().status,0);
    analiz.yontem="iliski-6";
    coklu.tani=tani;
    const vif=coklu.katsayilar[0].vif;
    coklu.katsayilar[0].vif=0;
    fs.writeFileSync(veri,JSON.stringify(analiz));
    assert.match(calistir().stderr,/AssertionError/);
    coklu.katsayilar[0].vif=vif;
    const saglam=analiz.sonuc.saglam;
    assert.ok(Number.isFinite(saglam.egim));
    analiz.sonuc.saglam=null;
    fs.writeFileSync(veri,JSON.stringify(analiz));
    assert.match(calistir().stderr,/AssertionError/);
    analiz.sonuc.saglam=saglam;
    const aralik=analiz.sonuc.egim95;
    analiz.sonuc.egim95=null;
    fs.writeFileSync(veri,JSON.stringify(analiz));
    assert.match(calistir().stderr,/AssertionError/);
    analiz.sonuc.egim95=aralik;
    analiz.sonuc.egim+=1;
    fs.writeFileSync(veri,JSON.stringify(analiz));
    assert.match(calistir().stderr,/AssertionError/);
  } finally {
    fs.rmSync(dizin,{recursive:true,force:true});
  }
}
module.exports = emsal;
