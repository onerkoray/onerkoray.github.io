(() => {
  const root = document.getElementById("yontem-dosyalari");
  const tabs = [...root.querySelectorAll("a.chip")];
  const panels = tabs.map(a => document.getElementById(a.hash.slice(1)));
  const list = tabs[0].parentElement;
  list.setAttribute("role", "tablist");
  list.setAttribute("aria-label", "Yöntem dosyaları");

  function show(index) {
    tabs.forEach((tab, i) => {
      tab.tabIndex = i === index ? 0 : -1;
      tab.setAttribute("aria-selected", String(i === index));
      panels[i].hidden = i !== index;
    });
  }
  tabs.forEach((tab, i) => {
    const panel = panels[i];
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.tabIndex = 0;
    tab.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      show(i);
      history.replaceState(null, "", tab.hash);
    });
    tab.addEventListener("keydown", event => {
      const n = tabs.length;
      const j = {ArrowLeft: (i+n-1)%n, ArrowRight: (i+1)%n, Home: 0, End: n-1}[event.key];
      if (j === undefined) return;
      event.preventDefault();
      tabs[j].focus();
      tabs[j].click();
    });
    const options = panel.querySelectorAll("button");
    options.forEach(button => button.addEventListener("click", () => {
      options.forEach(b => b.setAttribute("aria-pressed", String(b === button)));
      panel.querySelector("output").textContent = button.dataset.sonuc;
    }));
    panel.querySelector(".chips").hidden = false;
  });
  function restore() {
    const i = tabs.findIndex(tab => tab.hash === location.hash);
    if (i >= 0) show(i);
    if (i >= 0) root.scrollIntoView();
  }
  show(0);
  restore();
  window.addEventListener("hashchange", restore);
})();
