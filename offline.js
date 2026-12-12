(() => {
  "use strict";
  if (!("serviceWorker" in navigator)) return;
  const panel = document.getElementById("cevrimdisi");
  const button = document.getElementById("cevrimdisi-kaydet");
  const status = document.getElementById("cevrimdisi-durum");
  panel.hidden = false;

  function ready() {
    status.textContent = "Bordro, KDV, kıdem, kredi, işten ayrılma ve emeklilik tarihi bu tarayıcıda çevrimdışı açılabilir.";
    button.hidden = true;
  }

  navigator.serviceWorker.getRegistration().then((reg) => {
    if (reg && reg.active) ready();
  }).catch(() => {});

  button.addEventListener("click", async () => {
    button.disabled = true;
    status.textContent = "Araçlar bu cihaza kaydediliyor…";
    try {
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      if (reg.active) return ready();
      const worker = reg.installing || reg.waiting;
      if (!worker) throw new Error("Çevrimdışı paket başlatılamadı.");
      await new Promise((resolve, reject) => {
        const check = () => {
          if (worker.state === "activated" || worker.state === "redundant") {
            worker.removeEventListener("statechange", check);
            if (worker.state === "activated") resolve();
            else reject(new Error("Çevrimdışı paket kurulamadı."));
          }
        };
        worker.addEventListener("statechange", check);
        check();
      });
      ready();
    } catch {
      status.textContent = "Araçlar kaydedilemedi. Bağlantıyı kontrol edip tekrar deneyin.";
      button.disabled = false;
    }
  });
})();
