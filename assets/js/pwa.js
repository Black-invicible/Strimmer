(() => {
  let installPrompt = null;
  const installButton = document.getElementById("install-app-btn");
  const isInstalled = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (isInstalled() && installButton) installButton.hidden = true;
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    if (installButton) installButton.hidden = false;
  });
  installButton?.addEventListener("click", async () => {
    if (!installPrompt) {
      alert(/iphone|ipad|ipod/i.test(navigator.userAgent) ? "To install Strimmer on iPhone: tap Share, then Add to Home Screen." : "Use your browser menu and choose Install app or Add to Home screen.");
      return;
    }
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    installButton.hidden = true;
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    if (installButton) installButton.hidden = true;
  });
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(error => console.warn("Strimmer offline setup:", error)));
  }
})();