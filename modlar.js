/* Alt hesap (mod) sekmeleri: ana hesap ile ona bağlı alt hesaplar (prim,
   mesai, emekli zammı...). Sekme işaretlemesi HTML'de durur (scripts/
   apply-shell.mjs yazar, kaynak: scripts/emekli-araclar.json). Seçilen alt hesap
   modul/<kimlik>/ sayfası olarak sekmeden sonraki içeriğin yerine bir çerçevede
   açılır; başlık ve sekmeler yerinde kalır. Betiksiz açılışta sekme çapası ana
   hesaba iner, alt hesap sayfası doğrudan da açılabilir. */
(() => {
  const nav = document.querySelector('[data-modlar]');
  if (!nav) return;
  const frame = nav.nextElementSibling;
  const sekmeler = [...nav.querySelectorAll('a.mod-sekme')];
  const sonrakiler = () => {
    const a = [];
    for (let n = frame.nextElementSibling; n; n = n.nextElementSibling) if (n.tagName !== 'SCRIPT') a.push(n);
    return a;
  };
  function isaretle(hash) {
    sekmeler.forEach(a => {
      if (a.hash === hash) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  function show() {
    const sekme = sekmeler.find(a => a.dataset.mod && a.hash === location.hash);
    if (!sekme) {
      if (!frame.hidden) {
        frame.removeAttribute('src');
        frame.hidden = true;
        sonrakiler().forEach(n => n.removeAttribute('data-mod-gizli'));
      }
      isaretle('#hesapla');
      return;
    }
    frame.onload = () => {
      const body = frame.contentDocument?.body;
      if (!body) return;
      /* Alt hesaptan başka sayfaya giden bağlantı bütün pencerede açılır;
         sayfa içi çapalar çerçevede kalır. */
      body.addEventListener('click', e => {
        const a = e.target.closest?.('a[href]');
        if (a && !a.target && a.getAttribute('href')[0] !== '#') a.target = '_top';
      });
      const resize = () => {
        const h = Math.ceil(body.getBoundingClientRect().height);
        if (Math.abs(frame.clientHeight - h) > 2) frame.style.height = h + 'px';
      };
      new ResizeObserver(resize).observe(body);
      resize();
    };
    sonrakiler().forEach(n => n.setAttribute('data-mod-gizli', ''));
    frame.hidden = false;
    frame.title = sekme.textContent;
    if (frame.getAttribute('src') !== sekme.dataset.mod) frame.src = sekme.dataset.mod;
    isaretle(location.hash);
    nav.scrollIntoView({ block: 'start' });
  }
  addEventListener('hashchange', show);
  show();
})();
