/* Makale tabloları: rakam sütunları ve geniş tablolar.
   editoryal.css makale tablolarını tek dile bağlıyor. İki şey işaretlemede
   yazmıyor ve buradan okunuyor (109 tablonun çoğunu üreteçler yazıyor, 15
   ayrı sınıfla; HTML'e dokunmak bir sonraki üretimde geri alınırdı):

   1. RAKAM SÜTUNU. Bir sütunun dolu hücrelerinin en az %60'ı sayıysa
      (68.000,00 · %15 · −6.935,73 TL · 3 ay) başlığı ve hücreleri .sayi
      alır: sağa yaslı, tablo rakamlı. İstisnalar: yalnızca yıl içeren
      sütun (2020, 2021…) ve satır başlığı (th) sütunu — ikisi de etikettir.
      Birleştirilmiş hücre içeren satırlar sütun eşlemesini bozacağı için
      sayılmaz ve işaretlenmez.
   2. GENİŞ TABLO. Tablo metin sütununda kalır; sığmıyorsa kapsayıcısı
      .tablo-genis alır ve sayfa genişliğine açılır. Hepsini genişletmek
      dar tabloları sütundan koparıyordu, hiçbirini genişletmemek 6 sütunlu
      bordro tablosunun son sütununu kaydırmanın arkasına saklıyordu.

   Betik çalışmazsa tablo sola yaslı ve kaydırılabilir, ama eksiksizdir. */
(function () {
  "use strict";
  var main = document.querySelector("main");
  if (!main || !main.querySelector(".ed-article-hero")) return;

  var SAYI = /^[+−\-±≈~]?\s*[%₺$€]?\s*[+−\-]?\d[\d.,\s]*\s*(TL|%|puan|pp|ay|gün|yıl|kat|x|×)?\s*[▲▼↑↓●•]?$/i;
  var BOS = /^[—–\-·]?$/;
  var YIL = /^(19|20)\d\d$/;

  function duz(satir) {
    for (var i = 0; i < satir.cells.length; i++) if (satir.cells[i].colSpan > 1) return false;
    return true;
  }
  function satirlar(bolumler) {
    var out = [];
    for (var b = 0; b < bolumler.length; b++) {
      for (var r = 0; r < bolumler[b].rows.length; r++) {
        if (duz(bolumler[b].rows[r])) out.push(bolumler[b].rows[r]);
      }
    }
    return out;
  }

  var tablolar = Array.prototype.slice.call(main.querySelectorAll("table"));

  tablolar.forEach(function (t) {
    var govde = satirlar(t.tBodies);
    if (!govde.length) return;
    var sutun = 0;
    govde.forEach(function (s) { sutun = Math.max(sutun, s.cells.length); });
    var ek = satirlar(t.tHead ? [t.tHead] : []).concat(satirlar(t.tFoot ? [t.tFoot] : []));
    for (var c = 0; c < sutun; c++) {
      var etiket = govde.every(function (s) { return !s.cells[c] || s.cells[c].tagName === "TH"; });
      if (etiket) continue;
      var dolu = 0, sayi = 0, yil = 0;
      govde.forEach(function (s) {
        var h = s.cells[c];
        if (!h) return;
        var m = h.textContent.replace(/\s+/g, " ").trim();
        if (BOS.test(m)) return;
        dolu++;
        if (SAYI.test(m)) sayi++;
        if (YIL.test(m)) yil++;
      });
      if (!dolu || sayi / dolu < 0.6 || yil === sayi) continue;
      govde.concat(ek).forEach(function (s) { if (s.cells[c]) s.cells[c].classList.add("sayi"); });
    }
  });

  /* Kapsayıcısız tablo kaydırılamaz: bir kaydırma kabına alınır. */
  var kaplar = tablolar.map(function (t) {
    var k = t.parentElement;
    if (k && /(^|\s)(table-scroll|table-wrap)(\s|$)/.test(k.className)) return k;
    var yeni = document.createElement("div");
    yeni.className = "table-scroll";
    t.parentNode.insertBefore(yeni, t);
    yeni.appendChild(t);
    return yeni;
  });

  function olc() {
    kaplar.forEach(function (k) {
      k.classList.remove("tablo-genis");
      var t = k.querySelector("table");
      if (t && t.scrollWidth > k.clientWidth + 1) k.classList.add("tablo-genis");
    });
  }
  olc();
  var bekle;
  window.addEventListener("resize", function () {
    clearTimeout(bekle);
    bekle = setTimeout(olc, 150);
  });
})();

/* Metindeki kalıcı bağlantıları koru, eksik bölüm hedeflerini tamamla. */
(function () {
  'use strict';
  const body = document.querySelector('.ed-body');
  if (!body) return;
  const headings = [...body.querySelectorAll('h2')].filter(h =>
    h.textContent.trim() && !h.closest('details,[hidden],nav,aside'));
  if (headings.length < 3) return;
  const wide = matchMedia('(min-width: 1240px)');
  const nav = document.createElement('nav');
  nav.className = 'ed-dizin';
  nav.setAttribute('aria-label','Yazı bölümleri');
  const box = document.createElement('details');
  const title = document.createElement('summary');
  title.textContent = 'Bu yazıda';
  const count = document.createElement('span');
  count.textContent = headings.length+' bölüm';
  title.append(count);
  const list = document.createElement('ol');
  const links = headings.map((h,i)=>{
    if (!h.id) {
      let id='bolum-'+(i+1);
      while (document.getElementById(id)) id+='-alt';
      h.id=id;
    }
    const li=document.createElement('li'), a=document.createElement('a');
    a.href='#'+encodeURIComponent(h.id);
    a.textContent=h.textContent.trim();
    li.append(a);
    list.append(li);
    a.addEventListener('click',event=>{
      if (wide.matches || event.ctrlKey || event.metaKey || event.shiftKey) return;
      box.open=false;
      h.tabIndex=-1;
      h.focus({preventScroll:true});
    });
    return a;
  });
  box.append(title,list);
  nav.append(box);
  body.before(nav);
  const meta = document.querySelector('.ed-article-hero .ed-meta');
  if (meta) {
    const duration = document.createElement('span');
    duration.textContent = '·  Yaklaşık '+Math.max(1, Math.ceil(body.textContent.trim().split(/\s+/).length/220))+' dk okuma';
    meta.append(duration);
  }
  let waiting=false;
  const figures=body.querySelectorAll('.table-scroll, .ed-grafik, figure, table');
  function update(){
    waiting=false;
    if(!wide.matches) return;
    const bounds=body.getBoundingClientRect(), rail=nav.getBoundingClientRect();
    const hide=bounds.top>innerHeight*.85 || bounds.bottom<rail.bottom ||
      [...figures].some(node=>{
        const r=node.getBoundingClientRect();
        return r.right>rail.left-10 && r.bottom>rail.top && r.top<rail.bottom;
      });
    nav.classList.toggle('ed-dizin-gizli',hide && !nav.contains(document.activeElement));
    if(hide || !box.open) return;
    let current=-1;
    headings.forEach((h,i)=>{ if(h.getBoundingClientRect().top<=innerHeight*.3) current=i; });
    links.forEach((a,i)=>{
      if(i===current) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  function schedule(){
    if(!waiting && wide.matches){ waiting=true; requestAnimationFrame(update); }
  }
  function layout(){
    box.open=wide.matches;
    nav.classList.remove('ed-dizin-gizli');
    update();
  }
  layout();
  wide.addEventListener('change',layout);
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  box.addEventListener('toggle',schedule);
})();
