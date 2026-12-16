import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const steps = [
  { path: "/", title: "Welcome to Strimmer", text: "This is your home feed. See what people publish, share your thoughts, react to posts and join conversations." },
  { path: "/discover", title: "Discover people", text: "Find creators and members, open their profiles, follow them and start a private message." },
  { path: "/messages", title: "Messages", text: "Chat privately with other Strimmer members. Open a profile or post and choose Message to begin." },
  { path: "/watch", title: "Listen & Watch", text: "Explore audio and music from creators. Discover new sounds and enjoy the work shared on Strimmer." },
  { path: "/study", title: "Study", text: "Explore learning materials, ebooks, stories and courses. Track your learning progress as you go." },
  { path: "/marketplace", title: "Marketplace", text: "Browse creative work for sale, including ebooks, stories, art and audio. Check the creator and item details before purchasing." },
  { path: "/creator-studio", title: "Creator Studio", text: "Upload your own ebooks, HTML stories, presentations, artwork, audio and music. Manage drafts and publish your creations." },
  { path: "/profile", title: "Your profile", text: "Your profile is your public identity. Add a photo, username and bio, and let people discover your work." },
  { path: "/settings", title: "Settings", text: "Manage your account preferences. You can reopen this guided tour whenever you need a reminder." },
];

export function TourGuide({ userId }: { userId: string | null }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);

  function showStep(next: number) {
    const safe = Math.max(0, Math.min(steps.length - 1, next));
    setIndex(safe);
    navigate(steps[safe].path);
  }
  function closeTour() {
    setOpen(false);
    if (userId) {
      try { window.localStorage.setItem("strimmer-tour-complete:" + userId, "yes"); } catch { /* storage may be unavailable */ }
    }
  }
  function startTour() {
    setOpen(true);
    showStep(0);
  }

  useEffect(() => {
    if (!userId) return;
    let completed = false;
    try { completed = window.localStorage.getItem("strimmer-tour-complete:" + userId) === "yes"; } catch { completed = true; }
    if (completed) return;
    const timer = window.setTimeout(() => {
      setOpen(true);
      setIndex(0);
      navigate("/");
    }, 900);
    return () => window.clearTimeout(timer);
  }, [userId, navigate]);

  const step = steps[index];
  return <>
    <button type="button" className="app-tour-trigger" onClick={startTour}>✦ <span>Tour guide</span></button>
    {open && <div className="tour-guide-backdrop" role="presentation" onClick={closeTour}>
      <section className="tour-guide-card" role="dialog" aria-modal="true" aria-labelledby="tour-guide-title" onClick={event => event.stopPropagation()}>
        <div className="tour-guide-top"><span>STRIMMER TOUR</span><button type="button" onClick={closeTour} aria-label="Close tour">×</button></div>
        <div className="tour-guide-progress"><span style={{ width: ((index + 1) / steps.length * 100) + "%" }} /></div>
        <p className="eyebrow">STEP {index + 1} OF {steps.length}</p>
        <h2 id="tour-guide-title">{step.title}</h2>
        <p>{step.text}</p>
        <div className="tour-guide-actions">
          <button type="button" className="button button-quiet" onClick={closeTour}>Skip tour</button>
          <div><button type="button" className="button button-outline" disabled={index === 0} onClick={() => showStep(index - 1)}>Back</button><button type="button" className="button button-gold" onClick={() => index === steps.length - 1 ? closeTour() : showStep(index + 1)}>{index === steps.length - 1 ? "Finish" : "Next"}</button></div>
        </div>
      </section>
    </div>}
  </>;
}
