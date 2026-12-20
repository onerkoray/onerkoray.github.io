(() => {
  /* Mod sekmeleri: ana hesap ile ona bağlı alt hesaplar (prim, mesai...).
     Sekme başlığın altında durur; seçilen alt hesap, sekmeden sonraki
     içeriğin yerine bir çerçevede açılır. Başlık ve sekmeler yerinde kalır. */
  const nav = document.querySelector('[data-modlar]');
  if (!nav) return;
  const frame = nav.nextElementSibling;
  const sonrakiler = () => {
    const a = [];
    for (let n = frame.nextElementSibling; n; n = n.nextElementSibling) if (n.tagName !== 'SCRIPT') a.push(n);
    return a;
  };
  function isaretle(hash) {
    nav.querySelectorAll('a.mod-sekme').forEach(a => {
      if (a.hash === hash) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  function show() {
    const mode = [...nav.querySelectorAll('template')].find(t => '#' + t.id === location.hash);
    if (!mode) {
      if (!frame.hidden) {
        frame.removeAttribute('srcdoc');
        frame.hidden = true;
        sonrakiler().forEach(n => n.removeAttribute('data-mod-gizli'));
      }
      isaretle('#hesapla');
      return;
    }
    frame.onload = () => {
      const body = frame.contentDocument?.body;
      if (!body) return;
      const resize = () => {
        const h = Math.ceil(body.getBoundingClientRect().height);
        if (Math.abs(frame.clientHeight - h) > 2) frame.style.height = h + 'px';
      };
      new ResizeObserver(resize).observe(body);
      resize();
    };
    sonrakiler().forEach(n => n.setAttribute('data-mod-gizli', ''));
    frame.hidden = false;
    frame.title = mode.dataset.name;
    frame.srcdoc = mode.content.textContent;
    isaretle(location.hash);
    nav.scrollIntoView({ block: 'start' });
  }
  addEventListener('hashchange', show);
  show();
})();
