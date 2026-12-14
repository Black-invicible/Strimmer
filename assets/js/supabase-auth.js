// Strimmer Supabase browser authentication and private creator-file storage.
// Only the project's publishable key is used in this public browser client.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://xtxhbfiuxytlsjzbxmgz.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Ff8LQIe9HsjYVTKBHvUsDQ_10bBoPzk";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

window.StrimmerSupabase = supabase;
window.StrimmerUser = null;

const authModal = document.getElementById("auth-modal");
const authForm = document.getElementById("auth-form");
const emailInput = document.getElementById("auth-email");
const passwordInput = document.getElementById("auth-password");
const submitButton = document.getElementById("auth-submit");
const loginButton = document.getElementById("login-btn");
const profileButton = document.getElementById("profile-btn");

function notify(message) {
  if (typeof window.showToast === "function") window.showToast(message);
  else window.alert(message);
}

async function syncSession(session) {
  window.StrimmerUser = session?.user || null;
  loginButton.textContent = session?.user ? "Sign out" : "Log in";
  profileButton.textContent = session?.user?.email?.slice(0,1)?.toUpperCase() || "S";
  if (!session?.user) return;
  const { error } = await supabase.from("profiles").upsert({
    id: session.user.id,
    display_name: session.user.user_metadata?.display_name || "",
    updated_at: new Date().toISOString()
  }, { onConflict: "id" });
  if (error) console.error("Profile sync failed:", error.message);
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

profileButton.addEventListener("click", () => {
  if (window.StrimmerUser) {
    notify("Signed in as " + window.StrimmerUser.email);
  } else {
    window.StrimmerAuthMode = "login";
    document.getElementById("modal-title").textContent = "Welcome back";
    document.getElementById("modal-description").textContent = "Log in to continue exploring your creative world.";
    authModal.showModal();
  }
});

authForm.addEventListener("submit", async event => {
  event.preventDefault();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const mode = window.StrimmerAuthMode || "join";
  submitButton.disabled = true;
  submitButton.textContent = mode === "login" ? "Signing in…" : "Creating account…";
  try {
    const result = mode === "login"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });
    if (result.error) throw result.error;
    if (result.data.session) {
      await syncSession(result.data.session);
      authModal.close();
      authForm.reset();
      notify(mode === "login" ? "Welcome back to Strimmer." : "Your Strimmer account is ready.");
    } else {
      authModal.close();
      notify("Check your email to confirm your Strimmer account, then log in.");
    }
  } catch (error) {
    notify(error.message || "Authentication failed. Please try again.");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Continue";
  }
});

window.StrimmerSaveToCloud = async ({ title, category, description, price, file }) => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sign in before saving a cloud creation.");
  const creationId = crypto.randomUUID();
  let filePath = null;
  let fileName = null;
  let fileSize = null;
  let mimeType = null;

  if (file) {
    filePath = user.id + "/" + creationId + "/" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const upload = await supabase.storage.from("strimmer-creations").upload(filePath, file, {
      contentType: file.type || "application/octet-stream",
      upsert: false
    });
    if (upload.error) throw upload.error;
    fileName = file.name;
    fileSize = file.size;
    mimeType = file.type || null;
  }

  const { data, error } = await supabase.from("creations").insert({
    id: creationId,
    creator_id: user.id,
    title,
    category,
    description,
    price,
    status: "draft",
    file_path: filePath,
    file_name: fileName,
    file_size: fileSize,
    mime_type: mimeType
  }).select().single();

  if (error) {
    if (filePath) await supabase.storage.from("strimmer-creations").remove([filePath]);
    throw error;
  }
  return data;
};

supabase.auth.onAuthStateChange((_event, session) => {
  // Defer profile I/O so auth state callbacks do not block the auth lock.
  setTimeout(() => syncSession(session), 0);
});
const { data: { session } } = await supabase.auth.getSession();
await syncSession(session);
