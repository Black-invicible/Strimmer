import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { Room, RoomEvent, Track } from "livekit-client";
import { supabase } from "../../../core/lib/supabase";
import { ArrowLeft, Check, Eye, Gamepad2, Gift, GraduationCap, ImagePlus, LockKeyhole, MessageCircle, Music2, Pencil, Globe, Video, VideoOff, X, Share2, Radio, Square, CalendarClock, CalendarCheck, SlidersHorizontal, Film, Send, Wallet, Info, Clock } from "lucide-react";
import "./live-studio.css";
import "./live-go.css";
import "../../../shared/ui/gold-black.css";
import { publishPost } from "../../social/data/social-service";
import { LiveAttendeeRing } from "./LiveAttendeeRing";

// TEMPORARY STUB - full restore in progress
export function LiveStudioPage({ user, onBack, onSignIn }: { user: User | null; onBack: () => void; onSignIn: () => void }) {
  return (
    <main className="live-studio-page gl-page gb-surface">
      <p style={{ padding: 24 }}>Live Studio is being restored. Please pull commit 3904752 for LiveStudioPage or wait for the next push.</p>
      <button type="button" onClick={onBack}>Back</button>
    </main>
  );
}
