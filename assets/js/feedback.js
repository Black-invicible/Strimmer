// Lightweight, always-available feedback for Strimmer members.
const db=window.StrimmerSupabase,$=id=>document.getElementById(id);
const uid=()=>window.StrimmerUser?.id||null;
const toast=m=>window.showToast?.(m);
const KEY="strimmer_feedback_prompt_dismissed_until";
function openFeedback(){if(!uid()){window.StrimmerHandleAccountClick?.();return;}$("feedback-modal")?.showModal();}
$("feedback-open")?.addEventListener("click",openFeedback);
$("feedback-nudge-open")?.addEventListener("click",()=>{$("feedback-nudge")?.classList.add("hidden");localStorage.setItem(KEY,String(Date.now()+7*864e5));openFeedback();});
$("feedback-nudge-close")?.addEventListener("click",()=>{localStorage.setItem(KEY,String(Date.now()+14*864e5));$("feedback-nudge")?.classList.add("hidden");});
document.querySelectorAll('[data-close-dialog="feedback-modal"]').forEach(b=>b.addEventListener("click",()=>$("feedback-modal").close()));
$("feedback-form")?.addEventListener("submit",async e=>{
 e.preventDefault();if(!uid()){openFeedback();return;}
 const btn=e.currentTarget.querySelector('button[type="submit"]');btn.disabled=true;
 try{
  const {error}=await db.from("strimmer_feedback").insert({user_id:uid(),category:$("feedback-category").value,message:$("feedback-message").value.trim(),page_path:location.pathname});
  if(error)throw error;
  $("feedback-modal").close();e.currentTarget.reset();localStorage.setItem(KEY,String(Date.now()+30*864e5));$("feedback-nudge")?.classList.add("hidden");toast("Thank you. Your feedback has been sent to the Strimmer team.");
 }catch(err){toast(err.message||"Feedback could not be sent. Please try again.");}
 finally{btn.disabled=false;}
});
function scheduleNudge(){
 if(!uid()||Date.now()<Number(localStorage.getItem(KEY)||0))return;
 setTimeout(()=>{if(uid()&&!$("feedback-modal")?.open){$("feedback-nudge")?.classList.remove("hidden");localStorage.setItem(KEY,String(Date.now()+7*864e5));}},90000);
}
window.addEventListener("strimmer:session",scheduleNudge);
scheduleNudge();
