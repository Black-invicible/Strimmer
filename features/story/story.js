/* Strimmer Story feature controller.
 * Usage: StrimmerStory.init(rootElement, options)
 * options: { storyId, title, author, category, readingTime, content, chapterLabel, onPrevious, onNext }
 */
(function (global) {
  "use strict";

  function init(root, options) {
    if (!root) return function () {};
    const opts = options || {};
    const one = (selector) => root.querySelector(selector);
    const content = one("[data-story-content]");
    const status = one("[data-story-status]");
    const bookmark = one("[data-story-bookmark]");
    const progress = one("[data-story-progress]");
    const cleanups = [];
    let fontSize = 1.12;

    const listen = (target, event, handler, config) => {
      if (!target) return;
      target.addEventListener(event, handler, config);
      cleanups.push(() => target.removeEventListener(event, handler, config));
    };
    const announce = (message) => { if (status) status.textContent = message; };

    const setText = (selector, value) => {
      const node = one(selector);
      if (node && value != null) node.textContent = String(value);
    };
    setText("[data-story-title]", opts.title);
    setText("[data-story-author]", opts.author ? "By " + opts.author : null);
    setText("[data-story-category]", opts.category);
    setText("[data-story-reading-time]", opts.readingTime);
    setText("[data-story-chapter-label]", opts.chapterLabel);
    if (content && typeof opts.content === "string") content.innerHTML = opts.content;

    const storageKey = "strimmer:story-bookmark:" + String(opts.storyId || opts.title || "current");
    try {
      const saved = localStorage.getItem(storageKey) === "1";
      if (bookmark) {
        bookmark.setAttribute("aria-pressed", String(saved));
        bookmark.textContent = saved ? "★" : "☆";
      }
    } catch (_) {}

    listen(bookmark, "click", () => {
      const active = bookmark.getAttribute("aria-pressed") !== "true";
      bookmark.setAttribute("aria-pressed", String(active));
      bookmark.textContent = active ? "★" : "☆";
      try { localStorage.setItem(storageKey, active ? "1" : "0"); } catch (_) {}
      announce(active ? "Story bookmarked." : "Bookmark removed.");
    });

    listen(one("[data-story-share]"), "click", async () => {
      const shareData = { title: opts.title || document.title, url: global.location.href };
      try {
        if (navigator.share) await navigator.share(shareData);
        else if (navigator.clipboard) {
          await navigator.clipboard.writeText(shareData.url);
          announce("Story link copied.");
        } else announce("Sharing is not available on this device.");
      } catch (error) {
        if (error && error.name !== "AbortError") announce("Could not share this story.");
      }
    });

    listen(one('[data-story-font="up"]'), "click", () => {
      fontSize = Math.min(1.7, fontSize + 0.08);
      if (content) content.style.fontSize = fontSize + "rem";
    });
    listen(one('[data-story-font="down"]'), "click", () => {
      fontSize = Math.max(0.85, fontSize - 0.08);
      if (content) content.style.fontSize = fontSize + "rem";
    });
    listen(one("[data-story-theme]"), "click", (event) => {
      const dark = root.classList.toggle("is-dark");
      event.currentTarget.setAttribute("aria-pressed", String(dark));
      event.currentTarget.textContent = dark ? "Light reading" : "Dark reading";
    });

    const updateProgress = () => {
      if (!content || !progress) return;
      const rect = content.getBoundingClientRect();
      const total = content.scrollHeight - global.innerHeight;
      const travelled = Math.max(0, -rect.top);
      const percentage = total <= 0 ? 100 : Math.min(100, Math.max(0, travelled / total * 100));
      progress.style.width = percentage.toFixed(1) + "%";
    };
    listen(global, "scroll", updateProgress, { passive: true });
    listen(global, "resize", updateProgress);
    updateProgress();

    const previous = one("[data-story-previous]");
    const next = one("[data-story-next]");
    if (previous && typeof opts.onPrevious === "function") {
      previous.disabled = false;
      listen(previous, "click", opts.onPrevious);
    }
    if (next && typeof opts.onNext === "function") {
      next.disabled = false;
      listen(next, "click", opts.onNext);
    }

    return function destroy() {
      cleanups.forEach((cleanup) => cleanup());
    };
  }

  global.StrimmerStory = Object.freeze({ init });
})(window);
