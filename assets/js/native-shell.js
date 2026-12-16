(() => {
  const viewSections = [...document.querySelectorAll("[data-view-section]")];
  const getSection = key => viewSections.find(section =>
    section.id === key || section.dataset.viewSection === key
  );
  window.StrimmerOpenView = key => {
    const target = getSection(key);
    if (!target) return false;
    viewSections.forEach(section => {
      if (section === target) section.classList.remove("view-hidden", "hidden");
      else section.classList.add("view-hidden");
    });
    document.body.classList.add("strimmer-view-active");
    document.body.classList.toggle("strimmer-view-home", target.dataset.viewSection === "home-feed");
    const hash = "#" + target.id;
    if (location.hash !== hash) history.replaceState(null, "", hash);
    document.querySelector("main")?.scrollTo?.({top:0,behavior:"smooth"});
    window.scrollTo({top:0,behavior:"smooth"});
    updateActive();
    if (target.dataset.viewSection === "profile") window.StrimmerLoadProfile?.();
    if (target.dataset.viewSection === "settings") window.StrimmerLoadSettings?.();
    if (target.dataset.viewSection === "tools") window.StrimmerLoadTools?.();
    if (target.dataset.viewSection === "creator-studio") window.StrimmerLoadCreatorStudio?.();
    return true;
  };
  const links = [...document.querySelectorAll(".main-nav a,.native-bottom-nav a")];
  function updateActive() {
    const id = location.hash.replace("#", "") || "home-feed";
    links.forEach(link => link.classList.toggle("active", link.getAttribute("href") === "#" + id));
  }
  document.addEventListener("click", event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute("href").slice(1);
    const target = getSection(id);
    if (!target) return;
    event.preventDefault();
    window.StrimmerOpenView(target.dataset.viewSection);
  });
  document.getElementById("strimmer-install-open")?.addEventListener("click", () => document.getElementById("install-app-btn")?.click());
  const openCreate = () => document.getElementById("publish-btn")?.click();
  document.getElementById("strimmer-create-nav")?.addEventListener("click", openCreate);
  document.getElementById("strimmer-mobile-create")?.addEventListener("click", openCreate);
  window.addEventListener("hashchange", updateActive);
  window.StrimmerRuntime = {
    platform: window.Capacitor?.getPlatform?.() || (window.__TAURI__ ? "windows" : "web"),
    isNative: !!(window.Capacitor?.isNativePlatform?.() || window.__TAURI__)
  };
  document.documentElement.dataset.strimmerRuntime = window.StrimmerRuntime.platform;
  const initial = getSection(location.hash.slice(1)) || getSection("home-feed");
  if (initial) window.StrimmerOpenView(initial.dataset.viewSection);
})();
