(() => {
  const root = document.documentElement;
  const mobile = window.matchMedia("(max-width: 700px)");
  const tablet = window.matchMedia("(min-width: 701px) and (max-width: 1024px)");
  const touch = window.matchMedia("(pointer: coarse)");
  const update = () => {
    const device = mobile.matches ? "mobile" : tablet.matches ? "tablet" : "desktop";
    root.dataset.device = device;
    root.dataset.input = touch.matches ? "touch" : "pointer";
    root.classList.toggle("is-mobile", device === "mobile");
    root.classList.toggle("is-tablet", device === "tablet");
    root.classList.toggle("is-desktop", device === "desktop");
    window.dispatchEvent(new CustomEvent("strimmer:layoutchange", {
      detail: { device, input: touch.matches ? "touch" : "pointer", width: window.innerWidth, height: window.innerHeight }
    }));
  };
  [mobile, tablet, touch].forEach(query => {
    if (query.addEventListener) query.addEventListener("change", update);
    else query.addListener(update);
  });
  window.addEventListener("resize", update, {passive:true});
  window.addEventListener("orientationchange", update, {passive:true});
  update();
})();