const supabase=window.StrimmerSupabase;
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=v=>"₦"+Number(v||0).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
const date=v=>v?new Date(v).toLocaleDateString():"—";
const toast=m=>window.showToast?window.showToast(m):alert(m);
const modal=$("marketplace-creator-modal");
async function load(){
 if(!supabase)throw new Error("Account services are still loading.");
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)throw new Error("Log in to view your creator earnings.");
 const [{data:summary,error:summaryError},{data:orders,error:ordersError},{data:requests,error:requestsError},{data:profile,error:profileError}]=await Promise.all([
  supabase.rpc("strimmer_marketplace_earnings_summary"),
  supabase.from("strimmer_marketplace_orders").select("id,amount,currency,status,paid_at,created_at,creator_percent,platform_percent,platform_fee,creator_net,creations(title,category)").eq("seller_id",user.id).eq("status","paid").order("paid_at",{ascending:false}).limit(100),
  supabase.from("strimmer_marketplace_payout_requests").select("id,amount,currency,status,requested_at,processed_at,admin_note,transfer_reference,transfer_status,transfer_completed_at").eq("seller_id",user.id).order("requested_at",{ascending:false}).limit(50),
  supabase.from("strimmer_art_payout_profiles").select("bank_name,account_name,account_last4,status").eq("user_id",user.id).maybeSingle()
 ]);
 if(summaryError)throw summaryError;if(ordersError)throw ordersError;if(requestsError)throw requestsError;if(profileError)throw profileError;
 const s=Array.isArray(summary)?summary[0]:summary||{};
 $("marketplace-creator-stats").innerHTML=[
  ["Gross sales",money(s.total_sales)],["Your earnings · 90%",money(s.creator_earnings)],["Strimmer fee · 10%",money(s.platform_fees)],["Available to request",money(s.available_balance)]
 ].map(([label,value])=>'<article class="market-creator-stat"><small>'+label+'</small><strong>'+value+'</strong></article>').join("");
 $("marketplace-creator-order-count").textContent=Number(s.paid_orders||0)+" verified sale"+(Number(s.paid_orders||0)===1?"":"s");
 $("marketplace-creator-bank").innerHTML=profile?.status==="active"
  ?'<strong>Verified payout account</strong><span>'+esc(profile.bank_name||"Bank")+' · '+esc(profile.account_name||"")+' · ••••'+esc(profile.account_last4||"")+'</span>'
  :'<strong>Bank account not set up</strong><span>Set up your payout account in the Art Auction payout settings before requesting a Marketplace payout.</span>';
 $("marketplace-creator-sales").innerHTML=orders?.length?orders.map(o=>'<article class="market-creator-row"><div><strong>'+esc(o.creations?.title||"Creator release")+'</strong><small>'+esc(date(o.paid_at))+' · '+esc(o.creations?.category||"Digital creation")+'</small></div><div><strong>'+money(o.creator_net)+'</strong><small>Sale '+money(o.amount)+' · '+Number(o.creator_percent??90)+'% creator share</small></div></article>').join(""):'<p class="social-empty">Verified sales will appear here after customers complete payment.</p>';
 $("marketplace-creator-payouts").innerHTML=requests?.length?requests.map(r=>'<article class="market-creator-row"><div><strong>'+money(r.amount)+'</strong><small>Requested '+esc(date(r.requested_at))+(r.transfer_reference?' · Ref '+esc(r.transfer_reference):'')+(r.transfer_completed_at?' · Completed '+esc(date(r.transfer_completed_at)):'')+'</small>'+(r.transfer_status?'<small>Paystack: '+esc(r.transfer_status)+'</small>':'')+'</div><span class="market-creator-status">'+esc(r.status.replaceAll("_"," "))+'</span></article>').join(""):'<p class="social-empty">You have not requested a Marketplace payout yet.</p>';
 $("marketplace-payout-amount").max=Number(s.available_balance||0);
 $("marketplace-payout-available").textContent="Available balance: "+money(s.available_balance);
}
window.StrimmerOpenCreatorEarnings=async()=>{
 if(!modal)return;
 modal.showModal();$("marketplace-creator-stats").innerHTML='<p class="social-empty">Loading earnings…</p>';
 try{await load();}catch(e){$("marketplace-creator-stats").innerHTML='<p class="social-empty">'+esc(e.message||"Could not load creator earnings.")+'</p>';}
};
$("marketplace-creator-open")?.addEventListener("click",()=>window.StrimmerOpenCreatorEarnings());
$("marketplace-creator-close")?.addEventListener("click",()=>modal?.close());
$("marketplace-payout-form")?.addEventListener("submit",async e=>{
 e.preventDefault();const button=$("marketplace-payout-submit"),amount=Number($("marketplace-payout-amount").value);
 if(!Number.isFinite(amount)||amount<=0){toast("Enter a valid payout amount.");return;}
 button.disabled=true;button.textContent="Submitting…";
 try{const {data,error}=await supabase.rpc("strimmer_request_marketplace_payout",{p_amount:amount});if(error)throw error;
  $("marketplace-payout-amount").value="";toast("Marketplace payout request submitted for administrator review.");await load();
 }catch(err){toast(err.message||"Could not submit payout request.");}
 finally{button.disabled=false;button.textContent="Request payout";}
});
document.addEventListener("DOMContentLoaded",()=>{});
