import type { User } from "@supabase/supabase-js";
import type { Database } from "../../../core/database.types";

export type StrimmerProfile = Database["public"]["Tables"]["profiles"]["Row"];

export interface IdentityState {
  user: User | null;
  profile: StrimmerProfile | null;
  loading: boolean;
}
