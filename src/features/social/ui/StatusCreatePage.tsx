import type { User } from "@supabase/supabase-js";
import type { StrimmerProfile } from "../../identity/domain/profile";
import { StatusRail } from "./StatusRail";

export function StatusCreatePage({ user, profile }: { user: User; profile: StrimmerProfile | null }) {
  return (
    <main className="social-feed-page gb-surface status-create-route">
      <StatusRail user={user} profile={profile} pageMode />
    </main>
  );
}
