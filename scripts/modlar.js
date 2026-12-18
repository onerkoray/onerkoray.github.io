(() => {
  const nav = document.querySelector('[data-modlar]');
  if (!nav) return;
  const frame = nav.querySelector('iframe');
  const main = document.querySelector('main');
  function show() {
    const mode = [...nav.querySelectorAll('template')].find(t => '#' + t.id === location.hash);
    if (!mode && !frame.hidden) {
      frame.removeAttribute('srcdoc');
      main.hidden = false;
      nav.querySelectorAll("a").forEach(a => a.removeAttribute("aria-current"));
      return;
    }
    if (!mode) return;
    frame.onload = () => {
      const body = frame.contentDocument?.body;
      if (!body) return;
      const resize = () => {
        const h = Math.ceil(body.getBoundingClientRect().height);
        if (Math.abs(frame.clientHeight-h)>2) frame.style.height = h + 'px';
      };
      new ResizeObserver(resize).observe(body);
      resize();
    };
    main.hidden = true;
    frame.hidden = false;
    frame.title = mode.dataset.name;
    frame.srcdoc = mode.content.textContent;
    nav.querySelectorAll('a').forEach(a => a.setAttribute('aria-current', String(a.hash === location.hash)));
    nav.scrollIntoView({block:'start'});
  }
  addEventListener('hashchange',show);
  show();
})();
