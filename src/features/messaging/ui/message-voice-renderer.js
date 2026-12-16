// Presentation and playback controls for private direct-message voice notes.
export const formatVoiceDuration = seconds => {
  const value = Math.max(0, Math.floor(Number(seconds) || 0));
  return Math.floor(value / 60) + ":" + String(value % 60).padStart(2, "0");
};

export function createMessageVoiceRenderer({ escapeHtml = value => String(value ?? ""), onError = () => {} } = {}) {
  const esc = value => escapeHtml(value);
  function render(url, seconds) {
    return '<div class="voice-note-player" data-voice-player><button type="button" data-voice-play aria-label="Play voice note">▶</button><span data-voice-current>0:00</span><input type="range" data-voice-seek min="0" max="100" value="0" aria-label="Voice note progress"><span data-voice-duration>' + formatVoiceDuration(seconds) + '</span><audio preload="metadata" src="' + esc(url) + '"></audio></div>';
  }
  function wire(host) {
    host.querySelectorAll("[data-voice-player]").forEach(player => {
      if (player.dataset.ready) return;
      player.dataset.ready = "1";
      const audio = player.querySelector("audio");
      const button = player.querySelector("[data-voice-play]");
      const seek = player.querySelector("[data-voice-seek]");
      const current = player.querySelector("[data-voice-current]");
      const duration = player.querySelector("[data-voice-duration]");
      const sync = () => {
        current.textContent = formatVoiceDuration(audio.currentTime);
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          seek.value = String(audio.currentTime / audio.duration * 100);
          duration.textContent = formatVoiceDuration(audio.duration);
        }
      };
      audio.addEventListener("loadedmetadata", sync);
      audio.addEventListener("timeupdate", sync);
      audio.addEventListener("ended", () => { button.textContent = "▶"; audio.currentTime = 0; sync(); });
      button.addEventListener("click", async () => {
        if (audio.paused) {
          try { await audio.play(); button.textContent = "Ⅱ"; }
          catch (error) { onError("Could not play voice note: " + error.message); }
        } else { audio.pause(); button.textContent = "▶"; }
      });
      seek.addEventListener("input", () => {
        if (Number.isFinite(audio.duration)) audio.currentTime = Number(seek.value) / 100 * audio.duration;
      });
      audio.addEventListener("pause", () => { button.textContent = "▶"; });
      audio.addEventListener("play", () => { button.textContent = "Ⅱ"; });
    });
  }
  return Object.freeze({ render, wire });
}
