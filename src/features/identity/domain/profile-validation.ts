import type { ProfileFormValues } from "../data/profile-service";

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

