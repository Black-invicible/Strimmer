(() => {
  const time = document.getElementById("strimmer-clock-time");
  const date = document.getElementById("strimmer-clock-date");
  const clock = document.getElementById("strimmer-live-clock");
  const dialog = document.getElementById("about-strimmer");
  if (time && date && clock) {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Local time";
    const timeFormat = new Intl.DateTimeFormat(undefined, {hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
    const dateFormat = new Intl.DateTimeFormat(undefined, {weekday:"short",day:"2-digit",month:"short",year:"numeric"});
    const update = () => {
      const now = new Date();
      time.textContent = timeFormat.format(now);
      date.textContent = dateFormat.format(now);
      clock.title = "Your current local time · " + zone;
      clock.setAttribute("aria-label", "Current local time " + timeFormat.format(now) + ", " + dateFormat.format(now) + ", " + zone);
    };
    update();
    window.setInterval(update, 1000);
  }
  const open = document.getElementById("about-strimmer-open");
  const close = () => dialog?.close();
  open?.addEventListener("click", event => {
    event.preventDefault();
    if (dialog && !dialog.open) dialog.showModal();
  });
  document.getElementById("about-strimmer-close")?.addEventListener("click", close);
  document.getElementById("about-strimmer-done")?.addEventListener("click", close);
  dialog?.addEventListener("click", event => { if (event.target === dialog) close(); });
})();