(function () {
  'use strict';
  var profil = document.querySelector('.home-kimlik');
  var menu = document.querySelector('.site-header');
  if (!profil || !menu || !('IntersectionObserver' in window)) return;
  // Mobil alt çubuktaki sabit düğme üst menüyle birlikte kaymalı.
  var nav = menu.querySelector('.site-nav');
  var toggle = menu.querySelector('.dizin-ac');
  if (nav && toggle) {
    var phone = matchMedia('(max-width: 860px)');
    function placeToggle() {
      if (phone.matches) nav.after(toggle);
      else nav.insertBefore(toggle, nav.querySelector('.dizin-menu'));
    }
    placeToggle();
    phone.addEventListener('change', placeToggle);
  }
  new IntersectionObserver(function (entries) {
    var satir = entries[entries.length - 1];
    menu.classList.toggle('profil-gecildi', !satir.isIntersecting && satir.boundingClientRect.bottom <= 0);
  }, { rootMargin: '0px 0px 100% 0px' }).observe(profil);
})();

/* Grafik kartları: çizgi CSS ile çizilirken banttaki kat ×1'den sayar.
   Hareket azaltma tercihinde ya da JS yoksa sayı olduğu gibi durur. */
(function () {
  'use strict';
  var kartlar = document.querySelectorAll('.project-card--grafik');
  if (!kartlar.length || !('IntersectionObserver' in window)) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  function say(el) {
    var metin = el.getAttribute('data-deger') || el.textContent;
    var on = metin.charAt(0) === '×' ? '×' : '';
    var sayi = metin.slice(on.length), hedef = parseFloat(sayi.replace(/\./g, '').replace(',', '.'));
    var ondalik = (sayi.split(',')[1] || '').length;
    if (!isFinite(hedef)) return;
    function yaz(v) {
      var p = v.toFixed(ondalik).split('.');
      p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      el.textContent = on + p.join(',');
    }
    var bas = null;
    function kare(z) {
      if (bas === null) bas = z;
      var t = Math.min(1, (z - bas - 200) / 1900);
      if (t < 0) { window.requestAnimationFrame(kare); return; }
      var e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      // Çizgi logaritmik: sayaç da üstel ilerler, nokta ile aynı hızda büyür.
      yaz(Math.exp(Math.log(hedef) * e));
      if (t < 1) window.requestAnimationFrame(kare); else el.textContent = metin;
    }
    yaz(1);
    window.requestAnimationFrame(kare);
  }
  var gozcu = new IntersectionObserver(function (girdiler) {
    girdiler.forEach(function (g) {
      if (!g.isIntersecting) return;
      gozcu.unobserve(g.target);
      var el = g.target.querySelector('.kart-iz-deger');
      if (el) say(el);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
  Array.prototype.forEach.call(kartlar, function (k) { gozcu.observe(k); });
})();

/* Ana sayfa kart ve kategori sayıları derlemede yazılır. */
(function () {
  'use strict';
  document.querySelectorAll('.directory-panel .chip[data-adet]').forEach(function (chip) {
    var count = chip.dataset.adet;
    var badge = document.createElement('span');
    badge.className = 'chip-count';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = count;
    chip.appendChild(badge);
  });
})();

/* Gündem şeridi Türkiye takvim gününü ve sıradaki beş tarihi gösterir. */
(function () {
  "use strict";
  var kap = document.getElementById("gn-tarih");
  if (!kap) return;
  var parcalar = new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date());
  var tarih = Object.fromEntries(parcalar.map(function (p) { return [p.type, p.value]; }));
  var bugun = tarih.year + "-" + tarih.month + "-" + tarih.day;
  var gelen = Array.prototype.filter.call(kap.querySelectorAll("li[data-tarih]"), function (l) {
    return l.getAttribute("data-tarih") >= bugun;
  }).slice(0, 5);
  gelen.forEach(function (l) {
    var g = Math.round((Date.parse(l.getAttribute("data-tarih")) - Date.parse(bugun)) / 864e5);
    l.querySelector(".gn-gun").textContent = g === 0 ? "Bugün" : g === 1 ? "Yarın" : g + " gün";
    l.hidden = false;
  });
  if (gelen.length) kap.classList.add("gn-hazir");
  else kap.querySelector(".gn-bos").hidden = false;
})();

/* Net maaş aleti: brüt değiştikçe bordro motoru yılı yeniden hesaplar; çizgi
   netin 12 aydaki seyrini, şerit brütün nereye gittiğini gösterir. Hesap
   tarayıcıda yapılır, hiçbir yere gönderilmez. */
(function () {
  "use strict";
  var B = window.Bordro, kok = document.getElementById("net-alet");
  if (!B || !kok) return;
  function $(id) { return document.getElementById(id); }
  var yil = B.sonYil(), asgari = B.parametre(yil).donemler[0].asgariBrut;
  var nf = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
  function tl(v) { return nf.format(Math.round(v)); }
  var NS = "http://www.w3.org/2000/svg", cizim = $("na-cizim"), girdi = $("na-brut"), kay = $("na-kaydirac");
  var W = 360, H = 132, SOL = 8, SAG = 352, UST = 9, ALT = 104, sonuc = null, etkin = -1;
  var ornek = Number(kay.defaultValue);
  kay.min = String(Math.ceil(asgari / 500) * 500);
  cizim.parentElement.hidden = false;
  $("na-serit").hidden = false;
  girdi.disabled = kay.disabled = false;
  $("na-yil").textContent = "· " + yil;

  function el(ad, oz) {
    var e = document.createElementNS(NS, ad);
    Object.keys(oz || {}).forEach(function (k) { e.setAttribute(k, oz[k]); });
    cizim.appendChild(e);
    return e;
  }
  function x(i) { return SOL + (SAG - SOL) * (i + 0.5) / 12; }

  /* İskelet bir kez kurulur; sonraki hesaplarda yalnız konumlar değişir. */
  el("path", { "class": "na-taban", d: "M" + SOL + " " + (ALT + 8) + " H" + SAG });
  var alan = el("path", { "class": "na-alan" });
  [0, 1, 2].forEach(function (i) {
    el("path", { "class": "na-kilavuz", d: "M" + SOL + " " + (UST + i * (ALT - UST) / 3) + " H" + SAG });
  });
  var cizgi = el("path", { "class": "na-cizgi" }), imlec = el("path", { "class": "na-imlec" });
  var noktalar = [], adlar = [];
  for (var i = 0; i < 12; i++) {
    noktalar.push(el("circle", { "class": "na-nokta-ay", r: 2.5, cx: x(i) }));
    var t = el("text", { x: x(i), y: H - 4, "text-anchor": "middle" });
    t.textContent = B.AY_ADLARI[i].slice(0, 3);
    adlar.push(t);
  }
  var vurgu = el("circle", { "class": "na-vurgu", r: 5 });

  for (var j = 0; j < 12; j++) (function (ay) {
    var b = el("rect", { "class": "na-bolge", x: SOL + (SAG - SOL) * ay / 12, y: 0, width: (SAG - SOL) / 12, height: H, tabindex: "0", role: "img" });
    function ac() { etkin = ay; oku(); }
    function kapat() { etkin = -1; oku(); }
    b.addEventListener("pointerenter", ac); b.addEventListener("focus", ac);
    b.addEventListener("pointerleave", kapat); b.addEventListener("blur", kapat);
    b.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      var h = cizim.querySelectorAll(".na-bolge")[Math.max(0, Math.min(11, ay + d))];
      if (h) h.focus();
    });
  })(j);

  function oku() {
    var A = sonuc.aylar, okuma = $("na-okuma");
    cizim.classList.toggle("na-etkin", etkin >= 0);
    if (etkin >= 0) {
      var a = A[etkin];
      imlec.setAttribute("d", "M" + x(etkin) + " " + UST + " V" + (ALT + 8));
      vurgu.setAttribute("cx", x(etkin)); vurgu.setAttribute("cy", noktalar[etkin].getAttribute("cy"));
      okuma.innerHTML = "<strong>" + a.ayAdi + ": " + tl(a.net) + " TL net.</strong> Gelir vergisi " + tl(a.gelirVergisi) + " TL, dilim %" + Math.round(a.dilim * 100) +
        (a.dilimGecisi ? ". Bu ay üst dilime geçiliyor." : ".");
      return;
    }
    var fark = Math.round(A[0].net) - Math.round(A[11].net), gecis = A.filter(function (m) { return m.dilimGecisi; });
    okuma.innerHTML = fark !== 0
      ? "Aralık neti Ocak ayına göre <strong>" + tl(Math.abs(fark)) + " TL daha " + (fark > 0 ? "düşük" : "yüksek") + ".</strong>" +
        (gecis.length ? " İlk vergi dilimi geçişi " + gecis[0].ayAdi + " ayında." : "")
      : "Ocak ve Aralık aylarında net maaş aynı düzeyde.";
  }

  function hesapla(brut) {
    kay.style.setProperty("--pos", 100 * (kay.value - kay.min) / (kay.max - kay.min) + "%");
    var b = Math.max(asgari, Math.min(2000000, brut));
    sonuc = B.hesaplaYil(b, yil);
    var A = sonuc.aylar, T = sonuc.toplam, net = A.map(function (a) { return a.net; });
    var enAz = Math.min.apply(null, net), enCok = Math.max.apply(null, net), aralik = Math.max(enCok - enAz, enCok * 0.02);
    function y(v) { return ALT - (v - enAz) / aralik * (ALT - UST); }
    var d = "";
    A.forEach(function (a, i) {
      cizim.querySelectorAll(".na-bolge")[i].setAttribute("aria-label", a.ayAdi + " net maaş " + tl(a.net) + " TL");
      var yy = y(a.net).toFixed(1), x0 = (SOL + (SAG - SOL) * i / 12).toFixed(1), x1 = (SOL + (SAG - SOL) * (i + 1) / 12).toFixed(1);
      d += (i ? " L" : "M") + x0 + " " + yy + " L" + x1 + " " + yy;
      noktalar[i].setAttribute("cy", yy);
      noktalar[i].setAttribute("class", "na-nokta-ay" + (a.dilimGecisi ? " na-gecis" : ""));
    });
    alan.setAttribute("d", d + " V" + (ALT + 8) + " H" + SOL + " Z");
    cizgi.setAttribute("d", d);
    $("na-aralik").textContent = tl(A[11].net);
    $("na-aralik").parentElement.hidden = false;
    $("na-net").textContent = tl(A[0].net);
    $("na-pay").textContent = "Yıllık net / brüt  %" + (100 * T.net / (12 * b)).toLocaleString("tr-TR", {minimumFractionDigits:1, maximumFractionDigits:1});
    $("na-yillik").textContent = tl(T.net) + " TL";
    $("na-sgk").textContent = tl(T.sgk + T.issizlik) + " TL";
    $("na-vergi").textContent = tl(T.gelirVergisi + T.damga) + " TL";
    var p = $("na-serit").children;
    p[0].style.flexGrow = String(T.net); p[1].style.flexGrow = String(T.sgk + T.issizlik); p[2].style.flexGrow = String(T.gelirVergisi + T.damga);
    cizim.setAttribute("aria-label", "Net maaş Ocak'ta " + tl(A[0].net) + " TL, Aralık'ta " + tl(A[11].net) + " TL.");
    oku();
  }

  function sayi(s) { var n = Number(String(s).replace(/\./g, "").replace(/\s/g, "").replace(",", ".")); return isFinite(n) ? n : NaN; }
  girdi.addEventListener("input", function () {
    var v = sayi(girdi.value);
    if (!(v > 0)) return;
    kay.value = String(Math.min(+kay.max, Math.max(+kay.min, v)));
    hesapla(v);
  });
  girdi.addEventListener("blur", function () {
    var v = sayi(girdi.value);
    girdi.value = tl(v > 0 ? Math.max(asgari, Math.min(2000000, v)) : ornek);
    if (!(v > 0)) {
      kay.value = String(ornek);
      hesapla(ornek);
    }
  });
  kay.addEventListener("input", function () { girdi.value = tl(+kay.value); hesapla(+kay.value); });
  hesapla(sayi(girdi.value) || ornek);
})();

/* Gündem grafiği: aya gelince o ayın yıllık enflasyonu okunur (tools/gundem.js çizer). */
(function () {
  "use strict";
  var svg = document.getElementById("gn-cizim"), okuma = document.getElementById("gn-okuma");
  if (!svg || !okuma) return;
  var ilk = okuma.innerHTML, imlec = svg.querySelector(".gn-imlec"), vurgu = svg.querySelector(".gn-vurgu");
  svg.querySelectorAll(".gn-bolge").forEach(function (b) {
    function ac() {
      svg.classList.add("gn-etkin");
      imlec.setAttribute("d", "M" + b.getAttribute("data-x") + " 8 V" + svg.getAttribute("data-alt"));
      vurgu.setAttribute("cx", b.getAttribute("data-x")); vurgu.setAttribute("cy", b.getAttribute("data-y"));
      okuma.innerHTML = "<strong>" + b.getAttribute("data-ad") + ": " + b.getAttribute("data-deger") + "</strong> yıllık, aylık " + b.getAttribute("data-aylik");
    }
    function kapat() { svg.classList.remove("gn-etkin"); okuma.innerHTML = ilk; }
    b.addEventListener("pointerenter", ac); b.addEventListener("pointerleave", kapat);
  });
})();

// Ayrıntılı görünüm kartları üreten aynı gözlemlerle çalışır.
(function () {
  'use strict';
  const view = document.getElementById('eko-view');
  if (!view) return;
  const toggle = document.querySelector('[aria-controls="eko-view"]');
  const [first, second] = view.querySelectorAll('select');
  const slider = view.querySelector('input');
  const plot = view.querySelector('svg');
  const readout = view.querySelector('.eko-read');
  const dates = view.querySelector('.eko-dates');
  const num = new Intl.NumberFormat('tr-TR', {minimumFractionDigits:2, maximumFractionDigits:2});
  const month = new Intl.DateTimeFormat('tr-TR', {month:'short', year:'numeric', timeZone:'UTC'});
  const series = Array.from(first.options, opt => {
    const {unit, step, end, values} = opt.dataset;
    const [year, part] = end.split('-');
    const last = 12 * Number(year) + (Number(part.replace('Q','')) - 1) * step;
    const rows = values.split(',').map(Number);
    const data = new Map(rows.map((v,i) => [last - (rows.length - 1 - i) * step, v]));
    return {id:opt.value, name:opt.text, unit, step:Number(step), data};
  });
  let periods, lines, cursor, rate, normalized;
  const label = t => lines[0].step === 3 ? Math.floor(t/12)+' Ç'+(1+t%12/3) : month.format(Date.UTC(Math.floor(t/12),t%12));
  const value = v => (rate ? '%' : '') + num.format(v);
  function text(parent, content, cls) {
    const span = document.createElement('span');
    span.textContent = content;
    if (cls) span.className = cls;
    parent.append(span);
  }
  function svg(tag, props) {
    const node = document.createElementNS(plot.namespaceURI,tag);
    for (const [key,val] of Object.entries(props)) node.setAttribute(key,val);
    plot.append(node);
    return node;
  }
  const x = i => 600*i/(periods.length-1);
  function sizeDots() {
    if(!cursor || !plot.clientWidth) return;
    for(const dot of cursor.querySelectorAll('ellipse')){
      dot.setAttribute('rx',4*600/plot.clientWidth);
      dot.setAttribute('ry',4*160/plot.clientHeight);
    }
  }
  if ('ResizeObserver' in window) new ResizeObserver(sizeDots).observe(plot);
  function inspect() {
    const i = slider.valueAsNumber;
    const date = label(periods[i]);
    cursor.setAttribute('transform','translate('+x(i)+' 0)');
    readout.replaceChildren();
    text(readout,date);
    const parts = lines.map((line,k) => {
      cursor.children[k+1].setAttribute('cy',line.y[i]);
      const result = line.name+' '+value(line.values[i]);
      text(readout,result,'eko-key'+k);
      return result;
    });
    slider.setAttribute('aria-valuetext',[date,...parts].join(', '));
  }
  function render() {
    const a = series[first.selectedIndex];
    const b = series.find(s=>s.id===second.value);
    periods = [...a.data.keys()].filter(t=>!b || b.data.has(t));
    const note = view.querySelector('#eko-note');
    if (periods.length<2) {
      note.textContent='Karşılaştırma için en az iki ortak dönem gerekiyor.';
      view.querySelector('.eko-plot').hidden=true;
      readout.replaceChildren();
      view.querySelector('.eko-change').textContent='';
      return;
    }
    view.querySelector('.eko-plot').hidden=false;
    rate = a.unit==='yuzde';
    normalized = !rate && !!b;
    note.textContent = normalized ? 'Ortak aylarda her iki endeksin ilk değeri 100 kabul edilir.' :
      b ? 'Yalnızca iki seride de açıklanmış aylar gösterilir. Değerler yüzde cinsindendir.' :
      a.step===3 ? 'Çeyreklik endeks. Aylık serilerle karşılaştırılamaz.' :
      rate ? 'Aylık gözlemler · Yüzde' : 'Aylık gözlemler · Endeks';
    lines = [a,b].filter(Boolean).map(s=>({...s,values:periods.map(t=>normalized ? 100*s.data.get(t)/s.data.get(periods[0]) : s.data.get(t))}));
    const all = lines.flatMap(l=>l.values);
    const min = Math.min(...all), max = Math.max(...all);
    const y = v => max===min ? 80 : 148-136*(v-min)/(max-min);
    const scale = view.querySelector('.eko-scale');
    scale.replaceChildren();
    if (min!==max) text(scale,value(max));
    text(scale,value(min));
    plot.replaceChildren();
    for(const yy of [12,80,148]) svg('line',{x1:0,x2:600,y1:yy,y2:yy});
    lines.forEach((l,k)=>{
      l.y = l.values.map(y);
      svg('polyline',{points:l.y.map((v,i)=>x(i)+','+v).join(' '),class:'eko-key'+k,'vector-effect':'non-scaling-stroke'});
    });
    cursor=svg('g',{});
    cursor.append(svg('line',{x1:0,x2:0,y1:0,y2:160}));
    lines.forEach((l,k)=>cursor.append(svg('ellipse',{cx:0,rx:4,ry:4,class:'eko-key'+k})));
    sizeDots();
    dates.replaceChildren();
    text(dates,label(periods[0]));
    text(dates,label(periods.at(-1)));
    slider.max = periods.length-1;
    slider.value = slider.max;
    const changes = lines.map(l=>{
      const d = rate ? l.values.at(-1)-l.values[0] : 100*(l.values.at(-1)/l.values[0]-1);
      return l.name+' '+(Math.abs(d)<.005?'':d<0?'−':'+')+(rate?'':'%')+num.format(Math.abs(d))+(rate?' puan':'');
    });
    view.querySelector('.eko-change').textContent='İlk dönemden son döneme değişim · '+changes.join(' · ');
    inspect();
  }
  function choose() {
    const a=series[first.selectedIndex];
    second.replaceChildren(new Option('Tek gösterge',''));
    series.filter(s=>s!==a && s.unit===a.unit && s.step===a.step).forEach(s=>second.add(new Option(s.name,s.id)));
    second.disabled = second.options.length===1;
    render();
  }
  first.addEventListener('change',choose);
  second.addEventListener('change',render);
  slider.addEventListener('input',inspect);
  function point(e) {
    const r=plot.getBoundingClientRect();
    const i=Math.round((e.clientX-r.left)/r.width*slider.max);
    if(i!==slider.valueAsNumber){slider.value=i;inspect();}
  }
  plot.addEventListener('pointerdown',point);
  plot.addEventListener('pointermove',e=>{if(e.buttons===1)point(e);});
  toggle.addEventListener('click',()=>{
    if(!real.hidden) showReal(false);
    view.hidden=!view.hidden;
    if(!lines) choose();
    toggle.setAttribute('aria-expanded',String(!view.hidden));
    toggle.textContent=view.hidden?'Dönemleri incele':'İncelemeyi kapat';
  });
  const real = document.getElementById('eko-real');
  const openReal = document.querySelector('[aria-controls="eko-real"]');
  const period = real.querySelector('select');
  const cpi = series.find(s=>s.id==='bis-tufe-yillik-tr');
  const date = t=>month.format(Date.UTC(Math.floor(t/12),t%12));
  for(const t of [...cpi.data.keys()].reverse()){
    period.add(new Option(date(t-12)+' – '+date(t),String(t)));
  }
  const cash = n=>num.format(n)+' TL';
  const sign = n=>Math.abs(n)<.005 ? '' : n<0 ? '−' : '+';
  function parse(field,amount) {
    const raw=field.value.trim();
    const grouped=amount && /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(raw);
    const simple=/^-?\d+([.,]\d{1,2})?$/.test(raw);
    const n=Number((grouped?raw.replaceAll('.',''):raw).replace(',','.'));
    const ok=(simple||grouped) && (amount ? n>0 && n<=1e9 : n>=-100 && n<=1000);
    field.setAttribute('aria-invalid',String(!ok));
    return ok?n:null;
  }
  const power=real.querySelector('.power');
  const seek=power.querySelector('input[type=range]');
  const download=power.querySelector('[data-html]');
  const months=[...cpi.data.keys()];
  seek.max=months.length-1;
  const annual=t=>Number(cpi.data.get(t).toFixed(2));
  const signed=(x,percent=false)=>sign(x)+(percent?'%':'')+num.format(Math.abs(x))+(percent?'':' TL');
  function scenario(start,gain,inflation){
    const factor=1+inflation/100;
    const end=start*(1+gain/100);
    const adjusted=end/factor;
    return {end,adjusted,change:(gain-inflation)/factor,diff:adjusted-start,goal:start*factor};
  }
  // Bu şablonlara yalnızca doğrulanmış sayılar ve sabit etiketler girer.
  function trend(rows,index){
    const values=rows.flatMap(r=>[r.base.change,r.alt.change]);
    const lo=Math.min(0,...values), hi=Math.max(0,...values);
    const x=i=>76+310*i/(rows.length-1);
    const y=v=>hi===lo?71:125-108*(v-lo)/(hi-lo);
    const ticks=hi===lo?[0]:[hi,lo];
    if(lo<0 && hi>0 && Math.min(y(0)-17,125-y(0))>18) ticks.push(0);
    const paths=['base','alt'].map(key=>{
      const points=rows.map((r,i)=>x(i)+','+y(r[key].change)).join(' ');
      return `<polyline class="${key}" points="${points}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>
        <circle class="${key}" cx="${x(index)}" cy="${y(rows[index][key].change)}" r="4" fill="currentColor"/>`;
    });
    return `<svg viewBox="0 0 400 155" aria-hidden="true">
      <line x1="76" x2="386" y1="${y(0)}" y2="${y(0)}"/>
      <line class="selected" x1="${x(index)}" x2="${x(index)}" y1="6" y2="134"/>
      ${ticks.map(v=>`<text x="0" y="${y(v)+4}">${signed(v,true)}</text>`).join('')}
      ${paths.join('')}
      <text x="76" y="151">${date(months[0])}</text>
      <text x="386" y="151" text-anchor="end">${date(months.at(-1))}</text>
    </svg>`;
  }
  function comparison(start,gain,alternative,index){
    const rows=months.map(t=>({t,base:scenario(start,gain,annual(t)),alt:scenario(start,alternative,annual(t))}));
    const {base,alt,t}=rows[index];
    const line=(name,a,b)=>`<tr><th scope="row">${name}</th><td>${a}</td><td>${b}</td></tr>`;
    const html=trend(rows,index)+`<table><caption>${date(t-12)} – ${date(t)}</caption>
      <thead><tr><th scope="col">Senaryo</th><th scope="col">Mevcut</th><th scope="col">Alternatif</th></tr></thead>
      <tbody>
        ${line('Yıllık oran',signed(gain,true),signed(alternative,true))}
        ${line('Reel değişim',signed(base.change,true),signed(alt.change,true))}
        ${line('Reel tutar',cash(base.adjusted),cash(alt.adjusted))}
      </tbody></table>
      <p>Alternatifin alım gücü farkı: <b>${signed(alt.adjusted-base.adjusted)}</b></p>`;
    return {html,rows,start,gain,alternative};
  }
  const pdfButton=power.querySelector('[data-pdf]');
  const status=power.querySelector('[role=status]');
  let resources, preparing=false;
  async function savePDF(items,index){
    preparing=true;
    pdfButton.disabled=true;
    status.textContent='PDF hazırlanıyor…';
    try{
      // İki sabit yerel kaynak. Hesap girdileri tarayıcıdan çıkmaz.
      resources ??= Promise.all([
        import('/alim-gucu-pdf.js'),
        fetch('/yazi/rapor.json').then(res=>{
          if(!res.ok) throw Error('font');
          return res.json();
        })
      ]);
      const [{createReport},fonts]=await resources;
      const t=months[index];
      const pages=items.map(item=>{
        const {base,alt}=item.rows[index];
        function summary(rate,a){
          return {rate:signed(rate,true),values:[cash(a.end),cash(a.adjusted),signed(a.diff)]};
        }
        return {
          period:date(t-12)+' – '+date(t),selected:index,
          start:cash(item.start),goal:cash(base.goal),gap:signed(alt.adjusted-base.adjusted),
          base:summary(item.gain,base),alt:summary(item.alternative,alt),
          rows:item.rows.map(r=>({
            date:date(r.t),cpi:'%'+num.format(annual(r.t)),rates:[r.base.change,r.alt.change],
            base:signed(r.base.change,true),alt:signed(r.alt.change,true)
          }))
        };
      });
      const link=document.createElement('a');
      link.href=URL.createObjectURL(createReport(fonts,pages));
      link.download='alim-gucu-'+Math.floor(t/12)+'-'+String(t%12+1).padStart(2,'0')+'.pdf';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      status.textContent='PDF hazır.';
    }catch{
      resources=null;
      status.textContent='PDF hazırlanamadı. Yeniden deneyin veya HTML raporunu indirin.';
    }finally{
      preparing=false;
      pdfButton.disabled=download.disabled;
    }
  }
  function report(items,index){
    const t=months[index], title='Alım gücü analizi';
    const sections=items.map((item,i)=>{
      const r=item.rows[index];
      return `<section><h2>${i?'Birikim':'Aylık net ücret'}</h2>
        <p>Başlangıç ${cash(item.start)} · Alım gücünü koruyan tutar ${cash(r.base.goal)}</p>
        ${item.html}
        <p>Dönem sonu tutarları · Mevcut ${cash(r.base.end)} · Alternatif ${cash(r.alt.end)}</p>
        <table><caption>Dönem sonuna göre reel değişim</caption>
          <thead><tr><th>Ay</th><th>Yıllık TÜFE</th><th>Mevcut</th><th>Alternatif</th></tr></thead>
          <tbody>${item.rows.map(row=>`<tr><th>${date(row.t)}</th><td>%${num.format(annual(row.t))}</td><td>${signed(row.base.change,true)}</td><td>${signed(row.alt.change,true)}</td></tr>`).join('')}</tbody>
        </table></section>`;
    });
    const html=`<!doctype html><html lang="tr"><meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
      <title>${title} · ${date(t)}</title>
      <style>body{font:15px/1.45 system-ui;color:#17233b;max-width:760px;margin:2em auto;padding:0 4%;font-variant-numeric:tabular-nums}
      h1,h2{letter-spacing:-.03em}h2{border-top:2px solid #2543a4;padding-top:12px}
      table{border-collapse:collapse;width:100%;font-size:clamp(11px,3vw,14px);overflow-wrap:anywhere}
      th,td{text-align:right;border-bottom:1px solid #ccd4de;padding:4px}th:first-child,caption{text-align:left}
      caption{font-weight:bold;margin:8px 0}svg{width:100%;max-width:500px;color:#38589c;display:block;margin:auto}
      svg text{font-size:12px}.alt{color:#984423;stroke-dasharray:6 4}.selected{stroke-dasharray:2 2}line{stroke:#8493a7}
      @media print{body{font-size:10pt;margin:0}section+section{break-before:page}svg{height:125px}table{font-size:9pt}td,th{padding:2px}p{margin:5px 0}}</style>
      <header>Koray Öner · korayoner.dev<h1>${title}</h1>
      <p>${date(t-12)} – ${date(t)} · Yıllık TÜFE %${num.format(annual(t))}</p>
      <p>${power.querySelector('#power-note').textContent}</p></header>
      ${sections.join('')}
      <footer><p>${real.lastElementChild.textContent}</p>
      <p>Kaynak: BIS · veri.korayoner.dev/gosterge/bis-tufe-yillik-tr · Girdiler senaryo varsayımlarıdır.</p></footer></html>`;
    const a=document.createElement('a');
    a.download='alim-gucu-'+Math.floor(t/12)+'-'+String(t%12+1).padStart(2,'0')+'.html';
    a.href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  seek.addEventListener('input',()=>{period.value=String(months[seek.valueAsNumber]);});
  function calculate(){
    const index=months.indexOf(Number(period.value));
    const inflation=annual(months[index]);
    seek.value=index;
    seek.setAttribute('aria-valuetext',date(months[index]));
    seek.nextElementSibling.textContent=date(months[index]);
    const items=[];
    real.querySelector('#real-rate').textContent='%'+num.format(inflation);
    const alternatives=power.querySelectorAll('section');
    for(const [i,box] of real.querySelectorAll(':scope > .real-grid section').entries()){
      const output=alternatives[i].querySelector('.power-body');
      const other=parse(alternatives[i].querySelector('input'),false);
      output.textContent='Önce başlangıç tutarını ve yıllık oranı kontrol edin.';
      const [amount,rate]=box.querySelectorAll('input');
      const start=parse(amount,true), gain=parse(rate,false);
      const result=box.querySelector('.real-result');
      result.replaceChildren();
      if(start===null || gain===null || inflation<=-100){
        text(result,start===null?'0 ile 1 milyar TL arasında pozitif bir tutar girin.':gain===null?'−100 ile 1.000 arasında bir oran girin.':'Bu dönem hesaplanamıyor.');
        continue;
      }
      const {end,adjusted,change,diff,goal}=scenario(start,gain,inflation);
      function row(name,value,cls){
        const line=document.createElement('div');
        text(line,name);
        text(line,value,cls);
        result.append(line);
      }
      row('Reel değişim',sign(change)+'%'+num.format(Math.abs(change)),'real-number');
      row('Dönem sonu',cash(end));
      row('İlk ayın fiyatlarıyla',cash(adjusted));
      row('Alım gücü farkı',sign(diff)+cash(Math.abs(diff)));
      row('Alım gücünü koruyan tutar',cash(goal));
      if(other===null){
        output.textContent='−100 ile 1.000 arasında bir oran girin.';
        continue;
      }
      const item=comparison(start,gain,other,index);
      output.innerHTML=item.html;
      items.push(item);
    }
    download.disabled=items.length!==2;
    status.textContent='';
    pdfButton.disabled=preparing || download.disabled;
    pdfButton.onclick=download.disabled?null:()=>savePDF(items,index);
    download.onclick=download.disabled?null:()=>report(items,index);
  }
  function showReal(show){
    real.hidden=!show;
    openReal.setAttribute('aria-expanded',String(show));
    openReal.textContent=show?'Senaryoyu kapat':'Alım gücünü hesapla';
    if(show) calculate();
  }
  openReal.addEventListener('click',()=>{
    if(!view.hidden){
      if(lines.some(s=>s.id===cpi.id)) period.value=String(periods[slider.valueAsNumber]);
      toggle.click();
    }
    showReal(real.hidden);
  });
  real.addEventListener('input',calculate);
  real.querySelector('button').addEventListener('click',()=>{
    real.querySelectorAll('input').forEach(field=>{field.value=field.defaultValue;});
    period.selectedIndex=0;
    calculate();
  });
  openReal.hidden=false;
  toggle.hidden=false;
})();
