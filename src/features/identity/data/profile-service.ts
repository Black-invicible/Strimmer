import { supabase } from "../../../core/lib/supabase";
import type { Database } from "../../../core/database.types";
import type { ProfileFormValues, StrimmerProfile } from "../domain/profile";
import { validateProfile } from "../domain/profile-validation";

export type ProfileUpdate = Pick<
  Database["public"]["Tables"]["profiles"]["Update"],
  | "username"
  | "display_name"
  | "bio"
  | "is_business"
  | "business_name"
  | "business_category"
  | "business_description"
  | "business_phone"
  | "business_website"
  | "updated_at"
>;



export async function updateProfile(
  userId: string,
  values: ProfileFormValues,
): Promise<StrimmerProfile> {
  const validationError = validateProfile(values);
  if (validationError) throw new Error(validationError);

  const update: ProfileUpdate = {
    username: values.username.trim().toLowerCase(),
    display_name: values.displayName.trim(),
    bio: values.bio.trim(),
    is_business: values.isBusiness,
    business_name: values.isBusiness ? values.businessName.trim() : null,
    business_category: values.isBusiness ? values.businessCategory.trim() || null : null,
    business_description: values.isBusiness ? values.businessDescription.trim() : null,
    business_phone: values.isBusiness ? values.businessPhone.trim() || null : null,
    business_website: values.isBusiness ? values.businessWebsite.trim() || null : null,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from("profiles")
    .update(update)
    .eq("id", userId)
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error("That username is already taken. Try another one.");
    }
    throw error;
  }

  return data;
}

export function profileToForm(profile: StrimmerProfile): ProfileFormValues {
  return {
    username: profile.username ?? "",
    displayName: profile.display_name,
    bio: profile.bio,
    isBusiness: profile.is_business,
    businessName: profile.business_name ?? "",
    businessCategory: profile.business_category ?? "",
    businessDescription: profile.business_description ?? "",
    businessPhone: profile.business_phone ?? "",
    businessWebsite: profile.business_website ?? "",
    address: "",
  };
}


const AVATAR_BUCKET = "strimmer-avatars";
const MAX_AVATAR_BYTES = 3 * 1024 * 1024;
const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;

export async function uploadProfileAvatar(userId: string, file: File): Promise<StrimmerProfile> {
  if (!AVATAR_TYPES.includes(file.type as (typeof AVATAR_TYPES)[number])) {
    throw new Error("Choose a JPG, PNG, WEBP or GIF image.");
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error("Your profile image must be 3 MB or smaller.");
  }

  const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
  const path = `${userId}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });

  if (uploadError) throw uploadError;

  const { data: publicUrl } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path);
  const { data, error } = await supabase
    .from("profiles")
    .update({ avatar_url: publicUrl.publicUrl, updated_at: new Date().toISOString() })
    .eq("id", userId)
    .select("*")
    .single();

  if (error) {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]);
    throw error;
  }
  return data;
}

const COVER_MAX_BYTES = 5 * 1024 * 1024;

/** Uploads a profile cover photo and saves its link on the member's profile. */
export async function uploadProfileCover(userId: string, file: File): Promise<string> {
  if (!AVATAR_TYPES.includes(file.type as (typeof AVATAR_TYPES)[number])) {
    throw new Error("Choose a JPG, PNG, WEBP or GIF image for your cover.");
  }
  if (file.size > COVER_MAX_BYTES) {
    throw new Error("Your cover photo must be 5 MB or smaller.");
  }
  const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
  const path = `${userId}/cover-${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
  if (uploadError) throw uploadError;

  const { data: publicUrl } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path);
  const { error } = await (supabase.from("profiles") as any)
    .update({ cover_url: publicUrl.publicUrl, updated_at: new Date().toISOString() })
    .eq("id", userId);
  if (error) {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]);
    throw new Error("Your cover photo could not be saved. Please try again.");
  }
  return publicUrl.publicUrl;
}
