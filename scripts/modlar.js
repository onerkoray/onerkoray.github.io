(() => {
  const nav = document.querySelector('[data-modlar]');
  if (!nav) return;
  const frame = nav.querySelector('iframe');
  const main = document.querySelector('main');
  function show() {
    const mode = [...nav.querySelectorAll('template')].find(t => '#' + t.id === location.hash);
    if (!mode && !frame.hidden) {
      frame.removeAttribute('srcdoc');
      main.hidden = true;
      location.reload();
      return;
    }
    if (!mode) return;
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
