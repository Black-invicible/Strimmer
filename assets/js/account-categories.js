// Strimmer account identity applications and badge status.
(() => {
  const db = () => window.StrimmerSupabase;
  const $ = id => document.getElementById(id);
  const labels = {
    study_kids:"Strimmer Kids", study_teenager:"Strimmer Teenager",
    study_youth:"Strimmer Youth", study_adult:"Strimmer Adult",
    business_upcoming:"Upcoming Business", business_uprising:"Uprising Business",
    religion:"Religion", artist:"Artist", creator:"Creator", organization:"Organization"
  };
  const statusLabel = s => ({pending:"Under review",active:"Approved",rejected:"Not approved",suspended:"Suspended"}[s] || s);
  const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function toast(message){ window.showToast?.(message); }
  async function load(){
    const host=$("account-category-status");
    if(!host)return;
    const user=window.StrimmerUser;
    if(!user){host.innerHTML='<p class="social-empty">Sign in to apply for an account category and manage your badges.</p>';return;}
    host.innerHTML='<p class="social-empty">Loading your account categories…</p>';
    const {data,error}=await db().from("strimmer_account_categories").select("id,category,display_label,status,details,created_at").eq("user_id",user.id).order("created_at",{ascending:false});
    if(error){host.innerHTML='<p class="social-empty">'+esc(error.message)+'</p>';return;}
    if(!data?.length){host.innerHTML='<p class="social-empty">You have not applied for any special account identity yet.</p>';return;}
    host.innerHTML='<div class="account-category-list">'+data.map(item=>'<article class="account-category-item"><div><strong>'+esc(item.display_label||labels[item.category]||item.category)+'</strong><small>'+esc(statusLabel(item.status))+'</small></div><span class="account-category-status status-'+esc(item.status)+'">'+esc(statusLabel(item.status))+'</span></article>').join("")+'</div>';
  }
  const form=$("account-category-form");
  if(form)form.addEventListener("submit",async e=>{
    e.preventDefault();
    const user=window.StrimmerUser;
    if(!user){toast("Please sign in before applying.");window.StrimmerHandleAccountClick?.();return;}
    const category=$("account-category-type").value;
    const occupation=$("account-category-occupation").value.trim();
    const description=$("account-category-description").value.trim();
    const displayLabel=labels[category];
    if(!category||!displayLabel){toast("Choose an account category.");return;}
    const button=$("account-category-submit");button.disabled=true;button.textContent="Submitting…";
    try{
      const {error}=await db().from("strimmer_account_categories").insert({
        user_id:user.id,category,display_label:displayLabel,status:"pending",
        details:{occupation,description}
      });
      if(error){
        if(error.code==="23505")throw new Error("You have already applied for this category.");
        throw error;
      }
      form.reset();toast("Application submitted. Your category will appear as a badge after approval.");
      await load();
    }catch(err){toast(err.message||"Could not submit your application.");}
    finally{button.disabled=false;button.textContent="Submit application";}
  });
  window.StrimmerLoadAccountCategories=load;
  window.addEventListener("strimmer:session",()=>load());
  document.addEventListener("click",e=>{
    if(e.target.closest("#account-category-refresh"))load();
  });
  if(window.StrimmerUser)load();
})();