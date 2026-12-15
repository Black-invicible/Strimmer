// Strimmer publishing controls: publish from the creation form and toggle status in Creator Studio.
(() => {
 const publishButton=document.getElementById("publish-creation");
 publishButton.addEventListener("click",async()=>{
  if(!window.StrimmerUser){showToast("Sign in before publishing to the marketplace.");document.getElementById("login-btn").click();return;}
  const title=document.getElementById("creation-title").value.trim();if(!title){showToast("Add a title before publishing.");return;}
  publishButton.disabled=true;publishButton.textContent="Publishing…";
  try{
   const payload={id:window.StrimmerEditingCreation?.id||null,title,category:document.getElementById("creation-category").value,description:document.getElementById("creation-description").value.trim(),price:Number(document.getElementById("creation-price").value)||0,file:window.StrimmerSelectedBlob||null,coverFile:window.StrimmerSelectedCoverBlob||null};
   const saved=await window.StrimmerSaveToCloud(payload);if(!saved.cover_image_path){document.getElementById("publish-modal").close();window.StrimmerEditingCreation=null;window.StrimmerClearSelectedFile?.();window.StrimmerClearSelectedCover?.();window.dispatchEvent(new Event("strimmer:creations-changed"));showToast("Your work is saved. Open Creator Studio and tap “Add cover art” to prepare it for review.");return;}await window.StrimmerPublishCreation(saved,true);
   document.getElementById("publish-modal").close();window.StrimmerEditingCreation=null;window.StrimmerClearSelectedFile?.();window.StrimmerClearSelectedCover?.();
   window.dispatchEvent(new Event("strimmer:creations-changed"));window.dispatchEvent(new Event("strimmer:marketplace-refresh"));showToast("Submitted for review. Your work will appear in the marketplace after approval.");
  }catch(error){showToast(error.message||"Publishing failed. Your draft has not been published.");}
  finally{publishButton.disabled=false;publishButton.textContent="Publish creation";}
 });
 const list=document.getElementById("studio-drafts");
 function addStatusControls(){
  if(!window.StrimmerUser||!window.StrimmerLoadCreations)return;
  const items=window.StrimmerStudioItems||[];
  for(const row of list.querySelectorAll(".studio-draft")){
   const edit=row.querySelector("[data-edit]");if(!edit)continue;const id=edit.dataset.edit;const item=items.find(x=>String(x.id)===id);if(!item)continue;
   const actions=row.querySelector(".studio-draft-actions");if(actions.querySelector("[data-toggle-publish]"))continue;
   const button=document.createElement("button");button.type="button";button.dataset.togglePublish=id;button.textContent=item.status==="published"?"Unpublish":item.review_status==="pending"?"Under review":item.cover_image_path?"Submit for review":"Add cover art";if(item.review_status==="pending")button.disabled=true;actions.insertBefore(button,actions.querySelector("[data-delete]"));
  }
  const published=items.filter(x=>x.status==="published").length;const count=document.getElementById("studio-published-count");if(count)count.textContent=published;
 }
 const observer=new MutationObserver(addStatusControls);observer.observe(list,{childList:true,subtree:true});
 list.addEventListener("click",async event=>{const button=event.target.closest("[data-toggle-publish]");if(!button)return;const item=(window.StrimmerStudioItems||[]).find(x=>String(x.id)===button.dataset.togglePublish);if(!item)return;if(item.status!=="published"&&item.review_status==="pending"){showToast("This work is already waiting for review.");return;}if(item.status!=="published"&&!item.cover_image_path){showToast("Add cover art before submitting this work for review.");return;}button.disabled=true;try{await window.StrimmerPublishCreation(item,item.status!=="published");const rows=await window.StrimmerLoadCreations();window.StrimmerStudioItems=rows;window.dispatchEvent(new CustomEvent("strimmer:session",{detail:{user:window.StrimmerUser}}));window.dispatchEvent(new Event("strimmer:marketplace-refresh"));showToast(item.status==="published"?"Creation unpublished.":"Submitted for review. It will go live after admin approval.");}catch(error){showToast(error.message||"Could not change publishing status.");}finally{button.disabled=false;}});
 window.addEventListener("strimmer:session",async event=>{if(!event.detail?.user)return;try{window.StrimmerStudioItems=await window.StrimmerLoadCreations();addStatusControls();}catch(error){console.error(error);}});
 window.addEventListener("strimmer:creations-changed",async()=>{if(!window.StrimmerUser)return;try{window.StrimmerStudioItems=await window.StrimmerLoadCreations();addStatusControls();}catch(error){console.error(error);}});
})();