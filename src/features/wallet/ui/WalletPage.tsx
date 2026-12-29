import { useCallback,useEffect,useState } from "react";
import { supabase } from "../../../core/lib/supabase";
import { Link } from "react-router-dom";
import { Wallet as WalletIcon,ShieldCheck,RefreshCw,ArrowDownToLine,ArrowUpRight,ArrowLeft,Bell,Settings,Gift,PlusCircle,BookOpen } from "lucide-react";
import "../../../shared/ui/gold-black.css";
import "./wallet-v2.css";
import "./wallet.css";
type Summary={total_earned_strm:number;available_strm:number;pending_conversion_count:number;total_withdrawn_strm:number};
type Entry={id:string;source_type:string;amount_strm:number|null;status:string;description:string;created_at:string};
type Payout={id:string;amount_strm:number;amount_ngn:number;status:string;transfer_status:string|null;transfer_reference:string|null;admin_note:string|null;requested_at:string;processed_at:string|null};
type Bank={name:string;code:string};
type Profile={bank_name:string;account_name:string;account_last4:string;status:string;payout_enabled?:boolean}|null;
const strm=(n:number)=>new Intl.NumberFormat("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(n)||0);
const naira=(n:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:2}).format(Number(n)||0);
const walletConnectionMessage="Strimmer could not reach the wallet service. Your funds are not affected. Check your connection and tap Refresh to try again.";
async function readableFunctionError(e:unknown){const x=e as {context?:Response;message?:string};if(x?.context instanceof Response){const body=await x.context.clone().json().catch(()=>null);if(body?.error)return String(body.error);}return e instanceof Error?e.message:"Wallet request failed."; }
export function WalletPage({onBack}:{onBack:()=>void}){
 const [summary,setSummary]=useState<Summary>({total_earned_strm:0,available_strm:0,pending_conversion_count:0,total_withdrawn_strm:0});
 const [entries,setEntries]=useState<Entry[]>([]),[payouts,setPayouts]=useState<Payout[]>([]),[profile,setProfile]=useState<Profile>(null);
 const [banks,setBanks]=useState<Bank[]>([]),[bankCode,setBankCode]=useState(""),[accountNumber,setAccountNumber]=useState("");
 const [amount,setAmount]=useState(""),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [tab,setTab]=useState<"earnings"|"gifts"|"history">("earnings");
 const [showWithdraw,setShowWithdraw]=useState(false);
 const refresh=useCallback(async()=>{setLoading(true);setError("");try{let result=await supabase.functions.invoke("strimmer-wallet",{body:{action:"mine"}});if(result.error&&/failed to send a request|fetch failed|network/i.test(result.error.message||"")){await new Promise(resolve=>window.setTimeout(resolve,900));result=await supabase.functions.invoke("strimmer-wallet",{body:{action:"mine"}});}if(result.error){if(/failed to send a request|fetch failed|network/i.test(result.error.message||""))throw new Error(walletConnectionMessage);throw result.error;}const {data}=result;if(data?.error)throw new Error(data.error);setSummary(data.summary);setEntries(data.transactions||[]);setPayouts(data.payouts||[]);setProfile(data.payout_profile||null);}catch(e){setError(e instanceof Error?e.message:"Wallet could not be loaded.");}finally{setLoading(false);}},[]);
 useEffect(()=>{void refresh();},[refresh]);
 async function loadBanks(){setBusy(true);setError("");try{const {data,error:e}=await supabase.functions.invoke("strimmer-art-payments",{body:{action:"banks"}});if(e)throw e;if(data?.error)throw new Error(data.error);setBanks(data.banks||[]);}catch(e){setError(e instanceof Error?e.message:"Could not load banks.");}finally{setBusy(false);}}
 async function saveBank(){if(!bankCode||!/^[0-9]{10}$/.test(accountNumber)){setError("Select a bank and enter a 10-digit account number.");return;}setBusy(true);setError("");try{const {data,error:e}=await supabase.functions.invoke("strimmer-art-payments",{body:{action:"setup_payout_account",bank_code:bankCode,account_number:accountNumber}});if(e)throw e;if(data?.error)throw new Error(data.error);setNotice(data.message||"Your bank account is verified for manual Strimmer withdrawals.");setBanks([]);setBankCode("");setAccountNumber("");await refresh();}catch(e){setError(e instanceof Error?e.message:"Bank verification failed.");}finally{setBusy(false);}}
 async function withdraw(){const n=Number(amount);if(!Number.isFinite(n)||n<=0||n>summary.available_strm){setError("Enter an amount within your available STRM balance.");return;}if(!profile||profile.status!=="active"||!profile.payout_enabled){setError("Connect and verify your bank account for manual payouts first.");return;}setBusy(true);setError("");try{const {data,error:e}=await supabase.functions.invoke("strimmer-wallet",{body:{action:"withdraw",amount_strm:n}});if(e)throw e;if(data?.error)throw new Error(data.error);setNotice(data.message||"Withdrawal request submitted for manual review.");setAmount("");await refresh();}catch(e){setError(await readableFunctionError(e));}finally{setBusy(false);}}
 return <main className="wl-page gb-surface">
 <header className="wl-top">
  <button type="button" className="wl-round" onClick={onBack} aria-label="Back"><ArrowLeft size={18} aria-hidden="true"/></button>
  <div className="wl-brand"><span className="wl-mark">S</span><strong>Wallet</strong></div>
  <div className="wl-top-actions">
   <button type="button" className="wl-round" onClick={()=>void refresh()} disabled={loading} aria-label="Refresh wallet"><RefreshCw size={17} aria-hidden="true"/></button>
   <Link to="/notifications" className="wl-round" aria-label="Notifications"><Bell size={18} aria-hidden="true"/></Link>
   <Link to="/settings" className="wl-round" aria-label="Settings"><Settings size={18} aria-hidden="true"/></Link>
  </div>
 </header>
 {error&&<p className="wl-notice is-error" role="alert">{error}</p>}
 {notice&&<p className="wl-notice" role="status">{notice}</p>}

 <section className="wl-hero" aria-label="Balance">
  <div className="wl-hero-top"><span className="wl-hero-icon"><WalletIcon size={20} aria-hidden="true"/></span><span>Total balance</span></div>
  <strong className="wl-balance">{loading?"••••":strm(summary.available_strm)} <i>STRM</i></strong>
  <p className="wl-naira">= {naira(summary.available_strm*100)}</p>
  <div className="wl-hero-foot"><span className="wl-pill">{strm(summary.total_earned_strm)} STRM earned</span><span className="wl-rate">1 STRM = ₦100</span></div>
 </section>

 <nav className="wl-actions" aria-label="Wallet actions">
  <button type="button" className="wl-action is-primary" onClick={()=>setShowWithdraw(v=>!v)} aria-expanded={showWithdraw}><ArrowDownToLine size={22} aria-hidden="true"/><span>Withdraw</span></button>
  <button type="button" className="wl-action" disabled title="Coming soon"><PlusCircle size={22} aria-hidden="true"/><span>Top up</span></button>
  <button type="button" className="wl-action" disabled title="Coming soon"><Gift size={22} aria-hidden="true"/><span>Send gift</span></button>
 </nav>

 <section className="wl-stats" aria-label="Totals">
  <div><small>Withdrawn</small><b>{strm(summary.total_withdrawn_strm)} STRM</b></div>
  <div><small>Awaiting conversion</small><b>{summary.pending_conversion_count}</b></div>
 </section>

 {showWithdraw&&<section className="wl-card" aria-label="Withdraw">
  <header className="wl-card-head"><p>Payout destination</p><ShieldCheck size={18} aria-hidden="true"/></header>
  {profile?.status==="active"?<div className="wl-bank"><b>{profile.bank_name}</b><span>{profile.account_name}</span><small>Account ending {profile.account_last4} · Verified</small></div>:<p className="wl-muted">Add a verified bank account so Strimmer can pay approved withdrawals.</p>}
  <button type="button" className="wl-secondary" onClick={()=>void loadBanks()} disabled={busy}>{profile?.status==="active"?"Change bank account":"Connect bank account"}</button>
  {banks.length>0&&<div className="wl-form"><label>Bank<select value={bankCode} onChange={e=>setBankCode(e.target.value)}><option value="">Choose bank</option>{banks.map(b=><option key={b.code} value={b.code}>{b.name}</option>)}</select></label><label>Account number<input inputMode="numeric" maxLength={10} value={accountNumber} onChange={e=>setAccountNumber(e.target.value.replace(/[^0-9]/g,"").slice(0,10))}/></label><button type="button" className="wl-primary" onClick={()=>void saveBank()} disabled={busy}>Verify and save</button></div>}
  {summary.available_strm>0&&<div className="wl-form"><label>Amount in STRM<input type="number" min="0.01" step="0.01" max={summary.available_strm} value={amount} onChange={e=>setAmount(e.target.value)} placeholder="e.g. 25"/></label><div className="wl-quote"><small>Requested payout</small><b>{naira((Number(amount)||0)*100)}</b></div><button type="button" className="wl-primary" onClick={()=>void withdraw()} disabled={busy||!profile||profile.status!=="active"||!profile.payout_enabled||summary.available_strm<=0}>Submit withdrawal request</button></div>}
  <p className="wl-muted">Approved withdrawals are paid manually to your verified bank account. Your balance stays reserved until the request is paid or rejected.</p>
 </section>}

 <nav className="wl-tabs" role="tablist" aria-label="Wallet sections">
  {(["earnings","gifts","history"] as const).map(id=><button key={id} type="button" role="tab" aria-selected={tab===id} className={tab===id?"is-on":""} onClick={()=>setTab(id)}>{id==="earnings"?"Earnings":id==="gifts"?"Gifts":"History"}</button>)}
 </nav>

 {tab==="history"?(
  payouts.length===0?<p className="wl-muted">No withdrawals yet.</p>:
  <ul className="wl-list">{payouts.map(p=><li key={p.id} className="wl-row"><span className="wl-row-icon is-out"><ArrowUpRight size={18} aria-hidden="true"/></span><div className="wl-row-body"><b>{strm(p.amount_strm)} STRM · {naira(p.amount_ngn)}</b><small>{new Date(p.requested_at).toLocaleString("en-NG")}</small><small>{p.status==="processing"?"Approved — awaiting manual payment":p.status.replaceAll("_"," ")}</small>{p.transfer_reference&&<small>Ref: {p.transfer_reference}</small>}{p.admin_note&&<small>Note: {p.admin_note}</small>}</div></li>)}</ul>
 ):loading?<p className="wl-muted">Loading…</p>:(()=>{
   const rows=entries.filter(x=>tab==="gifts"?/gift/i.test(x.source_type):!/gift/i.test(x.source_type));
   return rows.length===0?<p className="wl-muted">{tab==="gifts"?"Gifts you receive will show here.":"Your verified creator earnings will appear here."}</p>:
   <ul className="wl-list">{rows.map(x=><li key={x.id} className="wl-row"><span className="wl-row-icon">{tab==="gifts"?<Gift size={18} aria-hidden="true"/>:<BookOpen size={18} aria-hidden="true"/>}</span><div className="wl-row-body"><b>{x.description||"Creator earnings"}</b><small>{x.source_type.replaceAll("_"," ")} · {new Date(x.created_at).toLocaleString("en-NG")}</small><small>{x.status==="conversion_pending"?"Waiting for currency conversion":x.status==="paid_direct"?"Paid directly to bank":x.status}</small></div><strong className={x.amount_strm==null?"wl-amount is-pending":"wl-amount"}>{x.amount_strm==null?"Pending":"+"+strm(x.amount_strm)+" STRM"}</strong></li>)}</ul>;
 })()}

 <p className="wl-muted wl-foot">Creator earnings are credited at 80% and Strimmer keeps 20%. Withdrawals are paid manually by the platform administrator.</p>
</main>;
}
