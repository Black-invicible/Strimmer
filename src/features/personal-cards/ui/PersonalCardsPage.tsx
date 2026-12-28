import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { ArrowLeft, Check, ChevronRight, CreditCard, LockKeyhole, Package, Plus, Settings, ShieldCheck, Truck } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import "./personal-cards.css";

type CardType = "gold" | "black_premium" | "student" | "creator";
type CardOrder = {
  id: string; card_type: CardType; status: string; delivery_name: string;
  delivery_phone: string; delivery_address: string; delivery_city: string;
  delivery_state: string; tracking_number: string | null; estimated_delivery: string | null;
  admin_note: string | null; created_at: string;
};
const cardTypes: { id: CardType; title: string; tag: string; last4: string; style: string }[] = [
  { id: "gold", title: "Gold Card", tag: "GOLD", last4: "4827", style: "gold" },
  { id: "black_premium", title: "Black Premium Card", tag: "PREMIUM", last4: "9134", style: "black" },
  { id: "student", title: "Student Card", tag: "STUDENT", last4: "2209", style: "student" },
  { id: "creator", title: "Creator Card", tag: "CREATOR", last4: "7761", style: "creator" },
];
const statusLabel: Record<string,string> = {
  requested: "Request received", approved: "Approved", printed: "Card prepared",
  shipped: "Card shipped", delivered: "Delivered", activation_requested: "Activation requested",
  active: "Activated by issuer", rejected: "Request needs attention",
};
const dateLabel = (value: string | null) => value ? new Date(value).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}) : "Not yet scheduled";
export function PersonalCardsPage({ user, onBack }: { user: User; onBack: () => void }) {
  const [orders,setOrders] = useState<CardOrder[]>([]);
  const [displayName,setDisplayName] = useState(String(user.user_metadata?.display_name || user.user_metadata?.full_name || "STRIMMER MEMBER"));
  const [selected,setSelected] = useState<CardType>("gold");
  const [orderOpen,setOrderOpen] = useState(false);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [admin,setAdmin] = useState(false);
  const [form,setForm] = useState({name:"",phone:"",address:"",city:"",state:""});
  const [adminEdit,setAdminEdit] = useState<Record<string,{status:string;tracking:string;eta:string}>>({});
  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    const [ordersResult,adminResult,profileResult] = await Promise.all([
      supabase.from("strimmer_card_orders").select("id,card_type,status,delivery_name,delivery_phone,delivery_address,delivery_city,delivery_state,tracking_number,estimated_delivery,admin_note,created_at").order("created_at",{ascending:false}).limit(30),
      supabase.from("strimmer_admin_users").select("user_id").eq("user_id",user.id).maybeSingle(),
      supabase.from("profiles").select("display_name").eq("id",user.id).maybeSingle(),
    ]);
    if(ordersResult.error) setError(ordersResult.error.message);
    else setOrders((ordersResult.data || []) as CardOrder[]);
    setAdmin(Boolean(adminResult.data));
    if(profileResult.data?.display_name) setDisplayName(profileResult.data.display_name);
    setLoading(false);
  },[user.id]);
  useEffect(()=>{ void refresh(); },[refresh]);
  const updateForm = (key:keyof typeof form,value:string)=>setForm(current=>({...current,[key]:value}));
  async function submitOrder(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const {data,error:insertError}=await supabase.from("strimmer_card_orders").insert({
      user_id:user.id,card_type:selected,delivery_name:form.name.trim(),delivery_phone:form.phone.trim(),
      delivery_address:form.address.trim(),delivery_city:form.city.trim(),delivery_state:form.state.trim()
    }).select("id").single();
    setBusy(false);
    if(insertError){setError(insertError.message);return;}
    setOrderOpen(false); setForm({name:"",phone:"",address:"",city:"",state:""});
    setNotice("Your card request has been submitted. You can follow its progress below.");
    await refresh();
  }
  async function requestActivation(order:CardOrder) {
    setBusy(true); setError(""); setNotice("");
    const {error:rpcError}=await supabase.rpc("request_strimmer_card_activation",{p_order_id:order.id});
    setBusy(false);
    if(rpcError){setError(rpcError.message);return;}
    setNotice("Your activation request has been recorded. Final activation requires Strimmer's card-issuer connection.");
    await refresh();
  }
  async function saveAdminOrder(order:CardOrder) {
    const edit=adminEdit[order.id]; if(!edit)return;
    setBusy(true);setError("");setNotice("");
    const {error:updateError}=await supabase.from("strimmer_card_orders").update({
      status:edit.status,tracking_number:edit.tracking.trim()||null,
      estimated_delivery:edit.eta?new Date(edit.eta+"T12:00:00").toISOString():null
    }).eq("id",order.id);
    setBusy(false);
    if(updateError){setError(updateError.message);return;}
    setNotice("Card order updated."); await refresh();
  }
  const latest=orders[0];
  return <main className="personal-cards-page">
    <header className="pc-topbar"><button type="button" onClick={onBack} aria-label="Go back"><ArrowLeft size={23}/></button><h1>Personal Card</h1><button type="button" onClick={()=>setNotice("Your card details are private. Contact Strimmer support for account or delivery changes.")} aria-label="Card settings"><Settings size={23}/></button></header>
    <section className="pc-brand"><div className="pc-brand-mark">S<span>✦</span></div><div><strong>Strimmer</strong><small>Your Cards · CT BLACK</small></div></section>
    <div className="pc-section-title"><h2>Your Strimmer Cards</h2><p>Choose a design to request your personal card.</p></div>
    <section className="pc-card-grid">
      {cardTypes.map(card=><button type="button" key={card.id} className={"pc-card-choice "+(selected===card.id?"is-selected":"")} onClick={()=>setSelected(card.id)} aria-pressed={selected===card.id}>
        <span className="pc-card-title">{card.title}</span>
        <span className={"pc-card-face pc-"+card.style}>
          <span className="pc-card-top"><span className="pc-chip"><i/><i/><i/><i/></span><span className="pc-card-logo"><b>✦</b><strong>Strimmer</strong></span></span>
          {card.id==="student"&&<span className="pc-card-ribbon">STUDENT</span>}
          {card.id==="creator"&&<span className="pc-card-ribbon">♛ CREATOR</span>}
          <span className="pc-card-number">•••• &nbsp;•••• &nbsp;•••• &nbsp;{card.last4}</span>
          <span className="pc-card-bottom"><small>MM/YY</small><b>{displayName.toUpperCase().slice(0,22)}</b></span>
          <span className="pc-card-watermark">STRIMMER</span>
        </span>
        <span className="pc-card-select">{selected===card.id?<><Check size={14}/> Selected</>:"Select card"}</span>
      </button>)}
    </section>
    <section className="pc-delivery">
      <div className="pc-delivery-heading"><Truck size={31}/><h2>Delivery Tracking</h2></div>
      {loading?<p className="pc-muted">Loading your card requests…</p>:latest?<>
        <div className="pc-track-line"><span className="pc-track-check"><Check size={19}/></span><div><strong>{statusLabel[latest.status]||latest.status}</strong><small>{latest.status==="shipped"?"Your card is on its way":latest.status==="delivered"?"Your card has been marked delivered":"Latest update · "+dateLabel(latest.created_at)}</small></div></div>
        <div className="pc-track-line"><span className="pc-track-box"><Package size={25}/></span><div><strong>{latest.status==="shipped"?"Delivery in progress":latest.status==="delivered"?"Delivery completed":"Preparing your card"}</strong><small>Estimated delivery: {dateLabel(latest.estimated_delivery)}</small></div></div>
        {latest.tracking_number&&<p className="pc-tracking-number">Tracking reference: <b>{latest.tracking_number}</b></p>}
        <small className="pc-order-kind">{cardTypes.find(c=>c.id===latest.card_type)?.title} · Order placed {dateLabel(latest.created_at)}</small>
      </>:<div className="pc-empty-track"><Package size={28}/><strong>No card order yet</strong><span>Choose a card above and place your first request.</span></div>}
      {orders.length>1&&<details className="pc-order-history"><summary>View all card requests ({orders.length}) <ChevronRight size={16}/></summary>{orders.slice(1).map(order=><p key={order.id}>{cardTypes.find(c=>c.id===order.card_type)?.title} · {statusLabel[order.status]||order.status} · {dateLabel(order.created_at)}</p>)}</details>}
    </section>
    <div className="pc-actions"><button type="button" className="pc-order-btn" onClick={()=>setOrderOpen(true)}><Plus size={25}/> Order Card</button><button type="button" className="pc-activate-btn" disabled={busy||!latest||latest.status!=="delivered"} onClick={()=>latest&&void requestActivation(latest)}><ShieldCheck size={25}/> Activate Card</button></div>
    {!latest||latest.status!=="delivered"?<p className="pc-activation-hint">Activation requests become available after your card is marked delivered.</p>:<p className="pc-activation-hint">Request activation after delivery. Issuer verification is still required before payments can be made.</p>}
    <div className="pc-security-note"><LockKeyhole size={21}/><strong>Secure</strong><span>•</span><strong>Contactless-ready design</strong><span>•</span><strong>Private card requests</strong></div>
    <p className="pc-disclaimer">Card previews are design samples, not active bank cards. Strimmer will announce card-issuer availability before real payments or ATM use are enabled.</p>
    {error&&<p className="pc-alert" role="alert">{error}</p>}{notice&&<p className="pc-notice" role="status">{notice}</p>}
    {orderOpen&&<div className="pc-modal-backdrop" role="presentation"><form className="pc-order-modal" onSubmit={submitOrder}><button type="button" className="pc-modal-close" onClick={()=>setOrderOpen(false)} aria-label="Close">×</button><p className="pc-eyebrow">STRIMMER PERSONAL CARD</p><h2>Order your {cardTypes.find(c=>c.id===selected)?.title}</h2><p>Enter the delivery details for your card request.</p>
      <label>Full name<input required maxLength={100} autoComplete="name" value={form.name} onChange={e=>updateForm("name",e.target.value)} /></label>
      <label>Phone number<input required maxLength={24} autoComplete="tel" value={form.phone} onChange={e=>updateForm("phone",e.target.value)} /></label>
      <label>Delivery address<textarea required maxLength={400} autoComplete="street-address" value={form.address} onChange={e=>updateForm("address",e.target.value)} /></label>
      <div className="pc-form-row"><label>City<input required maxLength={80} autoComplete="address-level2" value={form.city} onChange={e=>updateForm("city",e.target.value)} /></label><label>State<input required maxLength={80} autoComplete="address-level1" value={form.state} onChange={e=>updateForm("state",e.target.value)} /></label></div>
      <button className="pc-submit" type="submit" disabled={busy}>{busy?"Submitting…":"Submit card request"}</button><small>No card fee is charged here. Delivery fees and issuer requirements will be confirmed before fulfilment.</small>
    </form></div>}
    {admin&&<section className="pc-admin-panel"><h2>Card fulfilment · Admin</h2><p>Update order progress and enter delivery tracking details.</p>{orders.map(order=><div className="pc-admin-order" key={order.id}><strong>{order.delivery_name} · {cardTypes.find(c=>c.id===order.card_type)?.title}</strong><small>{order.delivery_phone} · {order.delivery_address}, {order.delivery_city}, {order.delivery_state}</small><div className="pc-admin-fields"><select value={adminEdit[order.id]?.status??order.status} onChange={e=>setAdminEdit(v=>({...v,[order.id]:{status:e.target.value,tracking:v[order.id]?.tracking??order.tracking_number??"",eta:v[order.id]?.eta??(order.estimated_delivery??"").slice(0,10)}}))}>{["requested","approved","printed","shipped","delivered","rejected"].map(s=><option value={s} key={s}>{statusLabel[s]||s}</option>)}</select><input placeholder="Tracking reference" value={adminEdit[order.id]?.tracking??order.tracking_number??""} onChange={e=>setAdminEdit(v=>({...v,[order.id]:{status:v[order.id]?.status??order.status,tracking:e.target.value,eta:v[order.id]?.eta??(order.estimated_delivery??"").slice(0,10)}}))}/><input type="date" value={adminEdit[order.id]?.eta??(order.estimated_delivery??"").slice(0,10)} onChange={e=>setAdminEdit(v=>({...v,[order.id]:{status:v[order.id]?.status??order.status,tracking:v[order.id]?.tracking??order.tracking_number??"",eta:e.target.value}}))}/><button type="button" onClick={()=>void saveAdminOrder(order)} disabled={busy}>Save update</button></div></div>)}</section>}
  </main>;
}
