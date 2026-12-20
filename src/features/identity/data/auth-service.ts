import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../../../core/lib/supabase";
import type { StrimmerProfile } from "../domain/profile";

export interface SignUpInput {
  email: string;
  password: string;
  displayName: string;
}

export interface SignInInput {
  email: string;
  password: string;
}

function usernameFrom(user: User): string {
  const metadataUsername = user.user_metadata?.username;
  if (typeof metadataUsername === "string" && metadataUsername.trim()) {
    return metadataUsername.trim().toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 24);
  }

  const emailBase = (user.email ?? "member")
    .split("@")[0]
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 20);

  return `${emailBase || "member"}_${user.id.slice(0, 5)}`;
}

function displayNameFrom(user: User): string {
  const metadataName = user.user_metadata?.display_name;
  if (typeof metadataName === "string" && metadataName.trim()) {
    return metadataName.trim().slice(0, 80);
  }
  return (user.email?.split("@")[0] || "Strimmer member").slice(0, 80);
}

/**
 * Read the existing Strimmer profile. Create a minimal profile only when an
 * authenticated account has no profile row; never overwrite an existing one.
 */
export async function loadOrCreateProfile(user: User): Promise<StrimmerProfile> {
  const { data: existing, error: readError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (readError) throw readError;
  if (existing) return existing;

  const { data: created, error: createError } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        username: usernameFrom(user),
        display_name: displayNameFrom(user),
        bio: "",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    )
    .select("*")
    .single();

  if (createError) throw createError;
  return created;
}

export async function getIdentity(session: Session | null): Promise<{
  user: User | null;
  profile: StrimmerProfile | null;
}> {
  if (!session?.user) return { user: null, profile: null };
  const profile = await loadOrCreateProfile(session.user);
  return { user: session.user, profile };
}

export async function signIn(input: SignInInput) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: input.email.trim(),
    password: input.password,
  });
  if (error) throw error;
  return data;
}

export async function signUp(input: SignUpInput) {
  const displayName = input.displayName.trim();
  if (displayName.length < 2) {
    throw new Error("Enter a display name with at least 2 characters.");
  }

  let referralUsername = "";
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("ref") || "";
    referralUsername = fromUrl || window.localStorage.getItem("strimmer-referral-username") || "";
    referralUsername = referralUsername.trim().toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 24);
    if (fromUrl && referralUsername) window.localStorage.setItem("strimmer-referral-username", referralUsername);
  } catch { /* referral attribution is optional when browser storage is unavailable */ }

  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      emailRedirectTo: `${window.location.origin}/?auth=confirmed`,
      data: { display_name: displayName, ...(referralUsername ? { referral_username: referralUsername } : {}) },
    },
  });
  if (error) throw error;
  return data;
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function resendSignupConfirmation(email: string): Promise<void> {
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: email.trim(),
    options: { emailRedirectTo: `${window.location.origin}/?auth=confirmed` },
  });
  if (error) throw error;
}

export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/?auth=recovery`,
  });
  if (error) throw error;
}
