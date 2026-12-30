import { Link } from "react-router-dom";
import { ArrowLeft, Ban, Copyright, Handshake, Info, Scale, ShieldAlert, ShieldOff, TriangleAlert } from "lucide-react";
import "../../../shared/ui/gold-black.css";
import "./rules.css";

const RULES = [
  { icon: ShieldOff, title: "No Hate Speech", body: "Treat all members with respect. Hate, harassment, discrimination, or bullying of any kind is strictly prohibited." },
  { icon: Ban, title: "No Scam", body: "Fraudulent activity, fake offers, or deceptive schemes are not allowed. Keep all transactions honest and transparent." },
  { icon: Handshake, title: "Respect Creators", body: "Support and respect all creators. Do not plagiarize, impersonate, or undermine another creator's work." },
  { icon: ShieldAlert, title: "No Adult Content for Kids", body: "Adult, mature, or explicit content must be properly age-restricted. Never share inappropriate content with minors." },
  { icon: Copyright, title: "Copyright Respect", body: "Only share content you own or have permission to use. Respect copyright, trademark, and intellectual property rights." },
  { icon: Scale, title: "Fair Bidding", body: "All auctions and bids must be fair. Do not manipulate bids, use bots, or engage in unfair bidding practices." },
];

/** Community rules and regulations, always in the Strimmer dark gold look. */
export function RulesPage({ onBack }: { onBack?: () => void }) {
  return <main className="rules-page gb-dark">
    <header className="rules-top">
      {onBack
        ? <button type="button" className="rules-round" onClick={onBack} aria-label="Back"><ArrowLeft size={20} aria-hidden="true" /></button>
        : <Link to="/" className="rules-round" aria-label="Back"><ArrowLeft size={20} aria-hidden="true" /></Link>}
      <h1>Rules &amp; Regulations</h1>
      <span className="rules-round" aria-hidden="true"><Info size={20} /></span>
    </header>

    <section className="rules-hero">
      <span className="rules-mark">S</span>
      <h2>Community Guidelines</h2>
      <p>By using Strimmer, you agree to follow these guidelines to keep our community safe, fair and respectful.</p>
    </section>

    <h3 className="rules-heading"><ShieldAlert size={20} aria-hidden="true" /> Our rules</h3>

    <ol className="rules-list">
      {RULES.map(({ icon: Icon, title, body }, index) => (
        <li key={title} className="rules-card gb-shine">
          <span className="rules-icon"><Icon size={28} aria-hidden="true" /></span>
          <div><h4>{index + 1}. {title}</h4><p>{body}</p></div>
        </li>
      ))}
    </ol>

    <Link to="/feedback" className="rules-report gb-shine"><TriangleAlert size={22} aria-hidden="true" /> Report violation</Link>
    <p className="rules-note">Violations may result in warnings, suspension, or permanent account ban.</p>
    <p className="rules-contact">Questions? <a href="mailto:support@strimmer.blackorganization.org">support@strimmer.blackorganization.org</a></p>
  </main>;
}
