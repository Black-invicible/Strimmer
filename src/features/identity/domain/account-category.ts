export const ACCOUNT_CATEGORY_OPTIONS = [
  { value: "study_kids", label: "Strimmer Kids", group: "Education", description: "Learning identity for children aged 5–12." },
  { value: "study_teenager", label: "Strimmer Teenager", group: "Education", description: "Learning identity for teenagers aged 13–18." },
  { value: "study_youth", label: "Strimmer Youth", group: "Education", description: "Learning identity for young people aged 19–21." },
  { value: "study_adult", label: "Strimmer Adult", group: "Education", description: "Learning identity for adult learners." },
  { value: "business_upcoming", label: "Upcoming Business", group: "Business", description: "For a new or developing business." },
  { value: "business_uprising", label: "Uprising Business", group: "Business", description: "For an established, growing business." },
  { value: "religion", label: "Religion", group: "Community", description: "For religious communities and ministries." },
  { value: "artist", label: "Artist", group: "Creative", description: "For visual artists and makers." },
  { value: "creator", label: "Creator", group: "Creative", description: "For writers, musicians, performers and digital creators." },
  { value: "organization", label: "Organization", group: "Community", description: "For registered or recognised organisations." },
] as const;

export type AccountCategory = (typeof ACCOUNT_CATEGORY_OPTIONS)[number]["value"];
export type AccountCategoryStatus = "pending" | "active" | "rejected" | "suspended";

export interface AccountCategoryDetails {
  occupation?: string;
  description?: string;
}

export interface AccountCategoryApplication {
  id: string;
  category: AccountCategory;
  display_label: string;
  status: AccountCategoryStatus;
  details: AccountCategoryDetails;
  is_primary: boolean;
  submitted_at: string;
  reviewed_at: string | null;
}

export const ACCOUNT_CATEGORY_STATUS_LABELS: Record<AccountCategoryStatus, string> = {
  pending: "Under review",
  active: "Approved",
  rejected: "Not approved",
  suspended: "Suspended",
};

/** UI hints only. Server-side policies must enforce every protected action. */
export interface AccountCategoryCapabilities {
  canUseCreatorTools: boolean;
  canUseArtistTools: boolean;
  canUseBusinessTools: boolean;
  canAccessStudySpaces: boolean;
  canAccessReligionSpaces: boolean;
  canRepresentOrganization: boolean;
}

export function getAccountCategoryCapabilities(
  applications: readonly Pick<AccountCategoryApplication, "category" | "status">[],
): AccountCategoryCapabilities {
  const active = new Set(applications.filter((item) => item.status === "active").map((item) => item.category));
  return {
    canUseCreatorTools: active.has("creator"),
    canUseArtistTools: active.has("artist"),
    canUseBusinessTools: active.has("business_upcoming") || active.has("business_uprising"),
    canAccessStudySpaces: ["study_kids", "study_teenager", "study_youth", "study_adult"].some((category) => active.has(category as AccountCategory)),
    canAccessReligionSpaces: active.has("religion"),
    canRepresentOrganization: active.has("organization"),
  };
}

export function getActiveAccountBadges(
  applications: readonly Pick<AccountCategoryApplication, "category" | "status" | "display_label">[],
): string[] {
  return applications.filter((item) => item.status === "active").map((item) => item.display_label);
}
