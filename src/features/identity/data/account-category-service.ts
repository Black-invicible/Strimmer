import { supabase } from "../../../core/lib/supabase";
import type { AccountCategory, AccountCategoryApplication, AccountCategoryDetails } from "../domain/account-category";
import { ACCOUNT_CATEGORY_OPTIONS } from "../domain/account-category";

const CATEGORY_LABELS = Object.fromEntries(
  ACCOUNT_CATEGORY_OPTIONS.map((item) => [item.value, item.label]),
) as Record<AccountCategory, string>;

export async function listMyAccountCategories(userId: string): Promise<AccountCategoryApplication[]> {
  const { data, error } = await supabase
    .from("strimmer_account_categories")
    .select("id,category,display_label,status,details,is_primary,submitted_at,reviewed_at")
    .eq("user_id", userId)
    .order("submitted_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as unknown as AccountCategoryApplication[];
}

export async function submitAccountCategory(
  userId: string,
  category: AccountCategory,
  details: AccountCategoryDetails,
): Promise<void> {
  const option = ACCOUNT_CATEGORY_OPTIONS.find((item) => item.value === category);
  if (!option) throw new Error("Choose a valid Strimmer account category.");

  const occupation = details.occupation?.trim() ?? "";
  const description = details.description?.trim() ?? "";
  if (occupation.length > 80) throw new Error("Occupation must be 80 characters or fewer.");
  if (description.length > 500) throw new Error("Description must be 500 characters or fewer.");
  if (!occupation && !description) throw new Error("Tell us a little about why you need this account category.");

  const { error } = await supabase.from("strimmer_account_categories").insert({
    user_id: userId,
    category,
    display_label: CATEGORY_LABELS[category],
    status: "pending",
    details: { occupation, description },
  });

  if (error) {
    if (error.code === "23505") throw new Error("You have already applied for this account category.");
    if (error.code === "42501") throw new Error("Your account is not permitted to submit this application. Please sign in again.");
    throw error;
  }
}

export async function cancelPendingAccountCategory(userId: string, applicationId: string): Promise<void> {
  const { error } = await supabase
    .from("strimmer_account_categories")
    .delete()
    .eq("id", applicationId)
    .eq("user_id", userId)
    .eq("status", "pending");

  if (error) throw error;
}
