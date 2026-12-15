// Strimmer public creator profile editor.
const supabase = window.StrimmerSupabase;
const $ = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let selectedAvatar = null;
let currentProfile = null;

function avatarMarkup(profile) {
  const name = profile?.display_name || profile?.username || "Strimmer";
  return profile?.avatar_url ? '<img src="'+esc(profile.avatar_url)+'" alt="Profile photo">' : esc(name.trim().charAt(0).toUpperCase() || "S");
}
window.StrimmerRefreshProfileHeader = profile => {
  const button = $("profile-btn");
  if (!button) return;
  button.innerHTML = avatarMarkup(profile);
  button.setAttribute("aria-label", profile?.display_name ? "Open profile for "+profile.display_name : "Open profile");
};
function renderProfile(profile) {
  currentProfile = profile || {};
  $("profile-display-name").value = currentProfile.display_name || "";
  const displayLabel=$("profile-display-name")?.closest("label");
  if(displayLabel){let badge=displayLabel.querySelector(".strimmer-founder-badge");if(window.StrimmerIdentityBadge?.(currentProfile.id)){if(!badge){badge=document.createElement("span");badge.className="strimmer-founder-badge";displayLabel.insertBefore(badge,displayLabel.querySelector("input"));}badge.outerHTML=window.StrimmerIdentityBadge(currentProfile.id);}else badge?.remove();}
  $("profile-username").value = currentProfile.username || "";
  $("profile-bio").value = currentProfile.bio || "";
  $("profile-bio-count").textContent = String((currentProfile.bio || "").length);
  $("profile-avatar-preview").innerHTML = avatarMarkup(currentProfile);
  window.StrimmerRefreshProfileHeader(currentProfile);
}
window.StrimmerLoadProfile = async () => {
  const user = window.StrimmerUser;
  if (!user) return;
  const {data,error} = await supabase.from("profiles").select("id,username,display_name,avatar_url,bio").eq("id",user.id).maybeSingle();
  if (error) { window.showToast?.(error.message); return; }
  renderProfile(data || window.StrimmerProfile || {});
};
$("profile-bio").addEventListener("input", e => $("profile-bio-count").textContent = String(e.target.value.length));
$("profile-avatar-file").addEventListener("change", e => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) { window.showToast?.("Choose a JPG, PNG, WEBP or GIF image."); e.target.value=""; return; }
  if (file.size > 3 * 1024 * 1024) { window.showToast?.("Your profile photo must be 3 MB or smaller."); e.target.value=""; return; }
  selectedAvatar = file;
  const preview = URL.createObjectURL(file);
  $("profile-avatar-preview").innerHTML = '<img src="'+preview+'" alt="New profile photo preview">';
});
$("profile-form").addEventListener("submit", async e => {
  e.preventDefault();
  const user = window.StrimmerUser;
  if (!user) { window.showToast?.("Log in to edit your profile."); return; }
  const button=$("profile-save");
  const username=$("profile-username").value.trim().toLowerCase();
  const display_name=$("profile-display-name").value.trim();
  const bio=$("profile-bio").value.trim();
  if (!/^[a-z0-9_]{3,24}$/.test(username)) { window.showToast?.("Username must be 3–24 characters using letters, numbers or underscores."); return; }
  if (!display_name) { window.showToast?.("Enter a display name."); return; }
  button.disabled=true;button.textContent="Saving profile…";
  try {
    let avatar_url=currentProfile?.avatar_url || null;
    if (selectedAvatar) {
      const ext=selectedAvatar.name.split(".").pop().toLowerCase();
      const path=user.id+"/"+crypto.randomUUID()+"."+ext;
      const {error:uploadError}=await supabase.storage.from("strimmer-avatars").upload(path,selectedAvatar,{contentType:selectedAvatar.type,upsert:false});
      if(uploadError) throw uploadError;
      avatar_url=supabase.storage.from("strimmer-avatars").getPublicUrl(path).data.publicUrl;
    }
    const {data,error}=await supabase.from("profiles").update({username,display_name,bio,avatar_url,updated_at:new Date().toISOString()}).eq("id",user.id).select("id,username,display_name,avatar_url,bio").single();
    if(error) throw error;
    currentProfile=data;window.StrimmerProfile=data;selectedAvatar=null;$("profile-avatar-file").value="";
    renderProfile(data);
    window.dispatchEvent(new CustomEvent("strimmer:profile-updated",{detail:{profile:data}}));
    window.showToast?.("Your Strimmer profile has been updated.");
  } catch(error) {
    window.showToast?.(error.message || "Could not save your profile.");
  } finally {button.disabled=false;button.textContent="Save profile";}
});
window.addEventListener("strimmer:session", e => {
  if(e.detail?.user) renderProfile(e.detail.profile || window.StrimmerProfile || {});
  else {currentProfile=null;selectedAvatar=null;}
});
if(window.StrimmerUser) window.StrimmerLoadProfile();
