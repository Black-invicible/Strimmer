(() => {
  const install = () => document.getElementById("install-app-btn")?.click();
  document.getElementById("strimmer-install-open")?.addEventListener("click", install);
  const openCreate = () => document.getElementById("publish-btn")?.click();
  document.getElementById("strimmer-create-nav")?.addEventListener("click", openCreate);
  document.getElementById("strimmer-mobile-create")?.addEventListener("click", openCreate);
  const links = [...document.querySelectorAll(".main-nav a,.native-bottom-nav a")];
  const sections = ["home-feed","discover-hub","watch-hub","study-hub","discover","profile"];
  const updateActive = () => {
    const hash = location.hash.replace("#","");
    const active = hash || "home-feed";
    links.forEach(link => {
      const target = link.getAttribute("href")?.slice(1);
      link.classList.toggle("active", target === active || (active === "profile" && target === "profile"));
    });
  };
  window.addEventListener("hashchange", updateActive);
  updateActive();
  // A small native bridge hook for Capacitor/Tauri builds. The web experience
  // continues to work when neither native runtime is present.
  window.StrimmerRuntime = {
    platform: window.Capacitor?.getPlatform?.() || (window.__TAURI__ ? "windows" : "web"),
    isNative: !!(window.Capacitor?.isNativePlatform?.() || window.__TAURI__)
  };
  document.documentElement.dataset.strimmerRuntime = window.StrimmerRuntime.platform;
})();
