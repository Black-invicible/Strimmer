import { supabase } from "../../../core/lib/supabase";
import type { Database } from "../../../core/database.types";
import type { StrimmerProfile } from "../domain/profile";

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
>;

export interface ProfileFormValues {
  username: string;
  displayName: string;
  bio: string;
  isBusiness: boolean;
  businessName: string;
  businessCategory: string;
  businessDescription: string;
  businessPhone: string;
  businessWebsite: string;
}

export function validateProfile(values: ProfileFormValues): string | null {
  const username = values.username.trim().toLowerCase();
  if (!/^[a-z0-9_]{3,24}$/.test(username)) {
    return "Username must be 3–24 characters and use only lowercase letters, numbers or underscores.";
  }
  if (values.displayName.trim().length < 2 || values.displayName.trim().length > 80) {
    return "Display name must be between 2 and 80 characters.";
  }
  if (values.bio.length > 280) return "Your bio cannot exceed 280 characters.";
  if (values.isBusiness && values.businessName.trim().length < 2) {
    return "Enter your business or organisation name.";
  }
  if (values.businessWebsite.trim()) {
    try {
      const url = new URL(values.businessWebsite.trim());
      if (!["http:", "https:"].includes(url.protocol)) return "Website must start with http:// or https://.";
    } catch {
      return "Enter a valid website address, including https://.";
    }
  }
  return null;
}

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
  };
}
