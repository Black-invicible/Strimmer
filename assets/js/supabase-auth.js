// Strimmer Supabase browser authentication and private creator-file storage.
// Only the project's publishable key is used in this public browser client.
import { supabase, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "../../src/shared/lib/supabase-client.js";

window.StrimmerUser = null;
let sessionSyncVersion = 0;

// Global realtime presence: a member is online while their Supabase Realtime
// connection is active. Presence automatically expires when the connection drops.
let strimmerPresenceChannel = null;
let strimmerPresenceRetry = null;
function emitPresence(channel) {
  const ids = Object.keys(channel?.presenceState?.() || {});
  window.StrimmerOnlineUsers = new Set(ids);
  window.dispatchEvent(new CustomEvent("strimmer:presence", { detail: { onlineIds: ids } }));
}
async function syncStrimmerPresence(user, profile) {
  if (strimmerPresenceRetry) { clearTimeout(strimmerPresenceRetry); strimmerPresenceRetry = null; }
  if (strimmerPresenceChannel) {
    const previous = strimmerPresenceChannel;
    strimmerPresenceChannel = null;
    try { await supabase.removeChannel(previous); } catch {}
  }
  window.StrimmerOnlineUsers = new Set();
  emitPresence(null);
  if (!user?.id) return;
  const channel = supabase.channel("strimmer-global-presence", { config: { presence: { key: user.id } } });
  strimmerPresenceChannel = channel;
  channel.on("presence", { event: "sync" }, () => emitPresence(channel));
  channel.subscribe(async status => {
    if (status === "SUBSCRIBED" && strimmerPresenceChannel === channel) {
      await channel.track({ user_id: user.id, username: profile?.username || "", display_name: profile?.display_name || "", online_at: new Date().toISOString() });
      emitPresence(channel);
    } else if ((status === "CHANNEL_ERROR" || status === "TIMED_OUT") && strimmerPresenceChannel === channel) {
      window.StrimmerOnlineUsers = new Set();
      emitPresence(null);
      strimmerPresenceRetry = setTimeout(() => syncStrimmerPresence(window.StrimmerUser, window.StrimmerProfile), 12000);
    }
  });
}
window.addEventListener("pagehide", () => { if (strimmerPresenceChannel) strimmerPresenceChannel.untrack().catch(() => {}); });

const authModal = document.getElementById("auth-modal");
const authForm = document.getElementById("auth-form");
const emailInput = document.getElementById("auth-email");
const passwordInput = document.getElementById("auth-password");
const submitButton = document.getElementById("auth-submit");
const loginButton = document.getElementById("login-btn");
const resendButton = document.getElementById("auth-resend");

const ALERT_FUNCTION_URL = SUPABASE_URL + "/functions/v1/strimmer-auth-alerts";
async function sendAuthAlert(event, email, mode, accessToken = null) {
  try {
    const headers = { "Content-Type": "application/json", apikey: SUPABASE_PUBLISHABLE_KEY };
    if (accessToken) headers.Authorization = "Bearer " + accessToken;
    const response = await fetch(ALERT_FUNCTION_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({ event, email, mode })
    });
    if (!response.ok) console.warn("Strimmer security notification was not delivered:", response.status);
  } catch (error) {
    // Notification delivery must never prevent a user from signing in.
    console.warn("Strimmer security notification request failed:", error.message);
  }
}

function notify(message) {
  if (typeof window.showToast === "function") window.showToast(message);
  else window.alert(message);
}

async function syncSession(session) {
  const syncVersion = ++sessionSyncVersion;
  window.StrimmerUser = session?.user || null;
  document.body.classList.toggle("signed-in-mode", Boolean(session?.user));
  loginButton.textContent = session?.user ? "Sign out" : "Log in";
  document.getElementById("join-btn")?.classList.toggle("hidden", Boolean(session?.user));
  if (!session?.user) {
    window.StrimmerProfile = null;
    await syncStrimmerPresence(null, null);
    if (syncVersion !== sessionSyncVersion) return;
    window.dispatchEvent(new CustomEvent("strimmer:session", { detail: { user: null } }));
    return;
  }
  const { data: currentProfile } = await supabase.from("profiles").select("username,display_name,avatar_url,bio").eq("id", session.user.id).maybeSingle();
  if (syncVersion !== sessionSyncVersion) return;
  const emailBase = (session.user.email || "member").split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20) || "member";
  const username = currentProfile?.username || session.user.user_metadata?.username || (emailBase + "_" + session.user.id.slice(0, 5));
  const { error } = await supabase.from("profiles").upsert({
    id: session.user.id,
    username,
    display_name: currentProfile?.display_name || session.user.user_metadata?.display_name || emailBase,
    bio: currentProfile?.bio || "",
    updated_at: new Date().toISOString()
  }, { onConflict: "id" });
  if (error) console.error("Profile sync failed:", error.message);
  if (syncVersion !== sessionSyncVersion) return;
  const { data: profile } = await supabase.from("profiles").select("id,username,display_name,avatar_url,bio").eq("id",session.user.id).maybeSingle();
  if (syncVersion !== sessionSyncVersion) return;
  window.StrimmerProfile = profile || null;
  await syncStrimmerPresence(session.user, profile || null);
  if (syncVersion !== sessionSyncVersion) return;
  window.StrimmerRefreshProfileHeader?.(profile || null);
  window.dispatchEvent(new CustomEvent("strimmer:session", { detail: { user: session.user, profile: profile || null } }));
}

window.StrimmerHandleAccountClick = async () => {
  if (window.StrimmerUser) {
    const { error } = await supabase.auth.signOut();
    if (error) notify(error.message);
    else notify("You have signed out.");
    return;
  }
  window.StrimmerAuthMode = "login";
  document.getElementById("modal-title").textContent = "Welcome back";
  document.getElementById("modal-description").textContent = "Log in to continue exploring your creative world.";
  authModal.showModal();
};

authForm.addEventListener("submit", async event => {
  event.preventDefault();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const mode = window.StrimmerAuthMode || "join";
  submitButton.disabled = true;
  submitButton.textContent = mode === "login" ? "Signing in…" : "Creating account…";
  try {
    if (mode === "login") await sendAuthAlert("sign_in_attempt", email, "email and password");
    const result = mode === "login"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + "/?auth=confirmed", data: { referral_username: (() => { try { return localStorage.getItem("strimmer_referral_username") || null; } catch { return null; } })() } } });
    if (result.error) throw result.error;
    if (result.data.session) {
      await syncSession(result.data.session);
      if (mode === "login") await sendAuthAlert("signed_in", email, "email and password", result.data.session.access_token);
      authModal.close();
      authForm.reset();
      notify(mode === "login" ? "Welcome back to Strimmer." : "Your Strimmer account is ready.");
    } else {
      authModal.close();
      notify("Check your email and confirm your address. The link will bring you back to Strimmer.");
    }
  } catch (error) {
    notify(error.message || "Authentication failed. Please try again.");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Continue";
  }
});

window.StrimmerLoadPublishedCreations = async () => {
 const {data,error}=await supabase.from("creations").select("*, profiles(display_name, username)").eq("status","published").eq("review_status","approved").order("created_at",{ascending:false});
 if(error) throw error; return data||[];
};
window.StrimmerPublishCreation = async (creation,publish=true) => {
 const {data:{user}}=await supabase.auth.getUser(); if(!user) throw new Error("Sign in to publish.");
 const {data,error}=await supabase.from("creations").update({status:"draft",review_status:publish?"pending":"draft",updated_at:new Date().toISOString()}).eq("id",creation.id).eq("creator_id",user.id).select().single();
 if(error) throw error; return data;
};
window.StrimmerGetCoverUrl = async creation => { if(!creation.cover_image_path)return null; const {data,error}=await supabase.storage.from("strimmer-creations").createSignedUrl(creation.cover_image_path,3600); if(error)throw error; return data.signedUrl; };
window.StrimmerGetPublishedFile = async creation => {
 if(!creation.file_path) return null;
 const {data,error}=await supabase.storage.from("strimmer-creations").createSignedUrl(creation.file_path,3600);
 if(error) throw error; return data.signedUrl;
};
window.StrimmerLoadCreations = async (status = null) => {
  let query = supabase.from("creations").select("*").order("updated_at", { ascending: false });
  if (status) query = query.eq("status", status);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
};

window.StrimmerDeleteCreation = async creation => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in to manage your creations.");
  const paths=[creation.file_path,creation.cover_image_path].filter(Boolean);
  if(paths.length){const {error:storageError}=await supabase.storage.from("strimmer-creations").remove(paths);if(storageError)throw storageError;}
  const { error } = await supabase.from("creations").delete().eq("id", creation.id).eq("creator_id", user.id);
  if (error) throw error;
};

window.StrimmerGetCreationFile = async creation => {
  if (!creation.file_path) return null;
  const { data, error } = await supabase.storage.from("strimmer-creations").createSignedUrl(creation.file_path, 60);
  if (error) throw error;
  return data.signedUrl;
};

window.StrimmerSaveToCloud = async ({ id = null, title, category, description, price, file, coverFile }) => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in before saving a cloud creation.");
  const creationId = id || crypto.randomUUID();
  let existing = null;
  if (id) {
    const { data, error } = await supabase.from("creations").select("*").eq("id", id).eq("creator_id", user.id).single();
    if (error) throw error;
    existing = data;
  }
  let filePath = existing?.file_path || null;
  let fileName = existing?.file_name || null;
  let fileSize = existing?.file_size || null;
  let mimeType = existing?.mime_type || null;
  let newFilePath = null;
  let coverPath = existing?.cover_image_path || null;
  let coverName = existing?.cover_image_name || null;
  let newCoverPath = null;

  if (file) {
    filePath = user.id + "/" + creationId + "/" + crypto.randomUUID() + "-" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const upload = await supabase.storage.from("strimmer-creations").upload(filePath, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false
    });
    if (upload.error) throw upload.error;
    newFilePath = filePath;
    fileName = file.name;
    fileSize = file.size;
    mimeType = file.type || null;
  }

  if (coverFile) {
    if (!coverFile.type.startsWith("image/") || coverFile.size > 8 * 1024 * 1024) throw new Error("Cover art must be an image no larger than 8 MB.");
    coverPath = user.id + "/" + creationId + "/covers/" + crypto.randomUUID() + "-" + coverFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const coverUpload = await supabase.storage.from("strimmer-creations").upload(coverPath, coverFile, {contentType:coverFile.type,upsert:false});
    if (coverUpload.error) throw coverUpload.error;
    newCoverPath = coverPath; coverName = coverFile.name;
  }

  const payload = {
    creator_id: user.id,
    title,
    category,
    description,
    price,
    status: "draft",
    review_status: "draft",
    file_path: filePath,
    file_name: fileName,
    file_size: fileSize,
    mime_type: mimeType,
    cover_image_path: coverPath,
    cover_image_name: coverName,
    updated_at: new Date().toISOString()
  };
  const request = id
    ? supabase.from("creations").update(payload).eq("id", id).eq("creator_id", user.id)
    : supabase.from("creations").insert({ id: creationId, ...payload });
  const { data, error } = await request.select().single();
  if (error) {
    if (newFilePath) await supabase.storage.from("strimmer-creations").remove([newFilePath]);
    if (newCoverPath) await supabase.storage.from("strimmer-creations").remove([newCoverPath]);
    throw error;
  }
  if (newCoverPath && existing?.cover_image_path) await supabase.storage.from("strimmer-creations").remove([existing.cover_image_path]);
  if (newFilePath && existing?.file_path) {
    await supabase.storage.from("strimmer-creations").remove([existing.file_path]);
  }
  return data;
};

supabase.auth.onAuthStateChange((_event, session) => {
  // Defer profile I/O so auth state callbacks do not block the auth lock.
  setTimeout(() => syncSession(session), 0);
});
const { data: { session } } = await supabase.auth.getSession();
await syncSession(session);

resendButton.addEventListener("click", async () => {
  const email = emailInput.value.trim();
  if (!email) { notify("Enter your email address first."); emailInput.focus(); return; }
  resendButton.disabled = true;
  resendButton.textContent = "Sending verification…";
  try {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: window.location.origin + "/?auth=confirmed" }
    });
    if (error) throw error;
    notify("A fresh verification email has been sent. Use the newest link.");
  } catch (error) {
    notify(error.message || "Could not resend the verification email.");
  } finally {
    resendButton.disabled = false;
    resendButton.textContent = "Resend verification email";
  }
});

if (new URLSearchParams(window.location.search).get("auth") === "confirmed") {
  const cleanUrl = new URL(window.location.href);
  cleanUrl.searchParams.delete("auth");
  history.replaceState({}, "", cleanUrl.pathname + cleanUrl.hash);
  setTimeout(() => notify("Email verified. Welcome to Strimmer!"), 500);
}
