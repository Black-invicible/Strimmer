import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, ShieldCheck, Wrench, ChevronDown } from "lucide-react";
import "./admin-tools.css";

const groups={
  "Platform command": [
    "Platform overview",
    "Feature availability switches",
    "Maintenance mode",
    "Release management",
    "Version history",
    "Homepage controls",
    "Navigation manager",
    "Platform announcements",
    "System configuration",
    "Admin preferences"
  ],
  "Visitor intelligence": [
    "Visitor analytics",
    "Most viewed pages",
    "Referrer sources",
    "Device breakdown",
    "Daily traffic trends",
    "Campaign attribution",
    "Signup conversion funnel",
    "Visitor retention",
    "Traffic export",
    "Analytics event monitor"
  ],
  "Campaign operations": [
    "Campaign manager",
    "Strimmer launch campaign",
    "Campaign link generator",
    "Campaign source tags",
    "Campaign QR codes",
    "Campaign schedule",
    "Campaign pause and resume",
    "Creator campaign partners",
    "Campaign performance",
    "Campaign archive"
  ],
  "Member management": [
    "Member directory",
    "Account verification",
    "Account suspension",
    "Account restoration",
    "Member roles",
    "Profile review",
    "Account appeals",
    "Member activity",
    "Member export",
    "Account security review"
  ],
  "Content operations": [
    "Feed post moderation",
    "Status moderation",
    "Shorts moderation",
    "Story catalogue",
    "STM Store management",
    "Movies catalogue",
    "Community sticker library",
    "Music library",
    "Creator submissions",
    "Content visibility controls"
  ],
  "Trust and safety": [
    "Community reports",
    "Report investigation",
    "Post hiding",
    "Post restoration",
    "Content removal",
    "Spam review",
    "Impersonation reports",
    "Abuse escalation",
    "Moderation audit",
    "Safety policy centre"
  ],
  "Finance and commerce": [
    "Manual payment receipts",
    "Creator wallet withdrawals",
    "Marketplace payouts",
    "Wallet overview",
    "Marketplace orders",
    "Auction operations",
    "Gift transactions",
    "Payment reconciliation",
    "Revenue reports",
    "Creator settlement records"
  ],
  "Live and communication": [
    "Live event monitor",
    "Scheduled live events",
    "Live event cancellation",
    "Live viewer overview",
    "Live chat moderation",
    "Call service health",
    "Messaging operations",
    "Push notification monitor",
    "Notification announcements",
    "Communication delivery reports"
  ],
  "AI command": [
    "Strimmer AI status",
    "AI service health",
    "AI usage analytics",
    "AI knowledge base",
    "AI prompt settings",
    "AI response feedback",
    "AI safety review",
    "Personal AI controls",
    "AI learning permissions",
    "AI quality reports"
  ],
  "Product and experience": [
    "Feature adoption",
    "User feedback",
    "Bug reports",
    "App navigation insights",
    "Mobile experience checks",
    "Accessibility review",
    "Search quality",
    "Onboarding manager",
    "Release notes",
    "Product experiments"
  ],
  "Security and audit": [
    "Admin activity log",
    "Administrator allowlist",
    "Admin role review",
    "Sensitive action approvals",
    "Session security",
    "Access audit",
    "Security event monitor",
    "Rate limit monitor",
    "Privacy request queue",
    "Data retention controls"
  ],
  "Infrastructure and data": [
    "Database health",
    "Edge function status",
    "Storage usage",
    "Media processing monitor",
    "Background job monitor",
    "API performance",
    "Error monitoring",
    "Realtime service health",
    "Database migration history",
    "Operational diagnostics"
  ]
} as const;
const liveTools=new Set(["Platform overview","Visitor analytics","Most viewed pages","Referrer sources","Device breakdown","Daily traffic trends","Campaign attribution","Campaign manager","Strimmer launch campaign","Campaign link generator","Campaign source tags","Campaign pause and resume","Member directory","Account suspension","Account restoration","Community reports","Post hiding","Post restoration","Content removal","Manual payment receipts","Creator wallet withdrawals","Marketplace payouts","Live event monitor","Scheduled live events","Live event cancellation","Admin activity log","Movies catalogue","Finance overview","Strimmer AI status","System health","Database health","Error monitoring","Admin role review","Sensitive action approvals"]);
const routes:Record<string,string>={"Visitor analytics":"/admin/analytics","Most viewed pages":"/admin/analytics","Referrer sources":"/admin/analytics","Device breakdown":"/admin/analytics","Daily traffic trends":"/admin/analytics","Campaign attribution":"/admin/analytics","Campaign manager":"/admin/campaigns","Strimmer launch campaign":"/admin/campaigns","Campaign link generator":"/admin/campaigns","Campaign source tags":"/admin/campaigns","Campaign pause and resume":"/admin/campaigns","Member directory":"/admin/members","Account suspension":"/admin/members","Account restoration":"/admin/members","Community reports":"/admin/reports","Post hiding":"/admin/reports","Post restoration":"/admin/reports","Content removal":"/admin/reports","Manual payment receipts":"/admin/receipts","Creator wallet withdrawals":"/admin/withdrawals","Marketplace payouts":"/admin/payouts","Live event monitor":"/admin/live","Scheduled live events":"/admin/live","Live event cancellation":"/admin/live","Admin activity log":"/admin/activity","Movies catalogue":"/admin/movies","Finance overview":"/admin/finance","Strimmer AI status":"/admin/ai","Platform overview":"/admin","Feature availability switches":"/admin/platform","Maintenance mode":"/admin/platform","System health":"/admin/system","Database health":"/admin/system","Error monitoring":"/admin/system","Admin role review":"/admin/permissions","Sensitive action approvals":"/admin/approvals"};
const total=Object.values(groups).reduce((sum,items)=>sum+items.length,0);

export function AdminOperationsDirectory(){
 const [query,setQuery]=useState("");
 const [status,setStatus]=useState("all");
 const filtered=useMemo(()=>Object.entries(groups).map(([name,items])=>({name,items:items.filter(item=>(!query||item.toLowerCase().includes(query.toLowerCase())||name.toLowerCase().includes(query.toLowerCase()))&&(status==="all"||(status==="live"?liveTools.has(item):!liveTools.has(item))))})).filter(group=>group.items.length),[query,status]);
 const liveCount=liveTools.size;
 return <section className="admin-operations-directory">
  <div className="admin-operations-heading"><div><p className="eyebrow">THE ADMIN TOOLKIT</p><h2>Command library</h2><p>One organised directory for the controls that already work and the next controls being built.</p></div><div className="admin-operations-total"><strong>{total}+</strong><span>tools & sub-tools</span></div></div>
  <div className="admin-operations-filter"><label><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search admin tools…"/></label><select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All tools</option><option value="live">Available now</option><option value="planned">In development</option></select></div>
  <div className="admin-operations-summary"><span><ShieldCheck size={15}/>{liveCount} connected to existing controls</span><span><Wrench size={15}/>{total-liveCount} in the development queue</span></div>
  <div className="admin-operations-groups">
   {filtered.map(group=><details className="admin-operations-group" key={group.name} open={Boolean(query)}><summary><span>{group.name}</span><b>{group.items.length} tools</b><ChevronDown size={17}/></summary><div className="admin-operations-items">{group.items.map(item=><article key={item} className="admin-operations-item"><div><strong>{item}</strong><small>{liveTools.has(item)?"Connected control":"Planned admin capability"}</small></div>{liveTools.has(item)?<Link to={routes[item]||"/admin"}>Open</Link>:<span className="admin-operations-planned">In development</span>}</article>)}</div></details>)}
   {!filtered.length&&<p className="identity-muted">No tools match this search.</p>}
  </div>
  <p className="admin-operations-note">The directory is a control inventory, not a claim that every listed capability is already active. Available tools open their existing admin controls; planned tools will be enabled as their protected workflows are implemented and tested.</p>
 </section>;
}
