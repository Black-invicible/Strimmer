// Guided first-time orientation for Strimmer.
(() => {
  const dialog = document.getElementById("strimmer-tour-dialog");
  if (!dialog) return;

  const steps = [
    { title: "Your creative home", icon: "⌂", view: "home-feed", target: '[data-view="home-feed"]', description: "Home is your community feed. See what creators publish, read story posts, react, comment and join conversations.", tip: "You can open a story from a post and read it in the full-screen reader." },
    { title: "Explore stories, art and sound", icon: "⌕", view: "discover", target: '[data-view="discover"]', description: "Explore is Strimmer's marketplace. Browse published stories, ebooks, music, audio and artwork. Search by title or creator and open any creation to learn more.", tip: "Only work approved for publication appears in the public marketplace." },
    { title: "Meet the creators", icon: "♙", view: "people", target: '[data-view="people"]', description: "People helps you find members and creators. Open a profile, see their public work, follow them or start a conversation.", tip: "Use the search and sort controls to find the people you want to connect with." },
    { title: "Find your community", icon: "♧", view: "groups", target: '[data-view="groups"]', description: "Groups bring people together around genres, interests, projects and creative movements. Discover a group, join the conversation or create one of your own.", tip: "Respect each community and keep conversations constructive." },
    { title: "Your private messages", icon: "✉", view: "messages", target: '[data-view="messages"]', description: "Messages are for one-to-one conversations with other Strimmer members. Start a conversation using a creator's username and continue chatting here.", tip: "Only message people respectfully. Never share passwords or private financial details." },
    { title: "Create and publish your work", icon: "✦", view: "creator-studio", target: '[data-view="creator-studio"]', description: "Creator Studio is your workspace. Upload stories, ebooks, presentations, audio, music and art, manage drafts, add cover artwork and submit creations for review.", tip: "Save a draft if you are not ready. Submitted work must pass review before it appears publicly." },
    { title: "Make your profile yours", icon: "◉", view: "profile", target: '[data-view="profile"]', description: "Your profile is your identity on Strimmer. Add a display name, username, photo and bio so readers and other creators can recognise you.", tip: "A clear profile makes it easier for people to discover and connect with you." },
    { title: "Share Strimmer and support creators", icon: "↗", view: "home-feed", target: '#share-strimmer-btn', description: "Use Share Strimmer to invite others, or My invite link to share your personal link. Share individual stories and creator profiles too. You can also send a voluntary Stream gift to support a creator.", tip: "A gift is voluntary support. It does not buy or unlock a creation. Check the amount and currency before continuing." },
    { title: "You're ready to explore", icon: "✓", view: "home-feed", target: '#strimmer-tour-open', description: "That's the quick tour. Explore at your own pace. You can return to this guide any time using the Tour button in the top navigation.", tip: "Look out for the notification bell for updates about messages, reactions and your creator activity." }
  ];

  const title = document.getElementById("strimmer-tour-title");
  const description = document.getElementById("strimmer-tour-description");
  const tip = document.getElementById("strimmer-tour-tip");
  const icon = document.getElementById("strimmer-tour-icon");
  const label = document.getElementById("strimmer-tour-step-label");
  const bar = document.getElementById("strimmer-tour-progress-bar");
  const back = document.getElementById("strimmer-tour-back");
  const next = document.getElementById("strimmer-tour-next");
  let index = 0;
  let highlighted = null;
  let activeUserId = null;

  function clearHighlight() {
    highlighted?.classList.remove("strimmer-tour-highlight");
    highlighted = null;
  }

  function showStep() {
    const step = steps[index];
    clearHighlight();
    if (step.view && window.StrimmerUser && typeof window.StrimmerOpenView === "function") {
      window.StrimmerOpenView(step.view);
    }
    title.textContent = step.title;
    description.textContent = step.description;
    tip.textContent = step.tip;
    icon.textContent = step.icon;
    label.textContent = "Step " + (index + 1) + " of " + steps.length;
    bar.style.width = ((index + 1) / steps.length * 100) + "%";
    back.disabled = index === 0;
    back.style.opacity = index === 0 ? ".45" : "1";
    next.textContent = index === steps.length - 1 ? "Finish tour" : "Next";
    const target = document.querySelector(step.target);
    if (target) {
      highlighted = target;
      target.classList.add("strimmer-tour-highlight");
      if (index !== 0) target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
    }
  }

  function finishTour() {
    clearHighlight();
    if (activeUserId) {
      try { localStorage.setItem("strimmer-onboarding-seen:" + activeUserId, "yes"); } catch {}
    }
    if (dialog.open) dialog.close();
  }

  function openTour() {
    activeUserId = window.StrimmerUser?.id || null;
    index = 0;
    showStep();
    if (!dialog.open) dialog.showModal();
  }

  back.addEventListener("click", () => { if (index > 0) { index--; showStep(); } });
  next.addEventListener("click", () => {
    if (index >= steps.length - 1) { finishTour(); return; }
    index++;
    showStep();
  });
  document.getElementById("strimmer-tour-close").addEventListener("click", finishTour);
  document.getElementById("strimmer-tour-skip").addEventListener("click", finishTour);
  document.getElementById("strimmer-tour-open").addEventListener("click", openTour);
  dialog.addEventListener("click", event => { if (event.target === dialog) finishTour(); });
  dialog.addEventListener("close", clearHighlight);

  window.addEventListener("strimmer:session", event => {
    const user = event.detail?.user;
    if (!user) { activeUserId = null; return; }
    activeUserId = user.id;
    let seen = false;
    try { seen = localStorage.getItem("strimmer-onboarding-seen:" + user.id) === "yes"; } catch {}
    if (!seen && !dialog.open) {
      window.setTimeout(() => {
        if (window.StrimmerUser?.id === user.id && !dialog.open) openTour();
      }, 900);
    }
  });
})();
