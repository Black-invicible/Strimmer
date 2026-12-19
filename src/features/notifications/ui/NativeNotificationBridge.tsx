import { useEffect } from "react";
import { supabase } from "../../../core/lib/supabase";
import {
  areDesktopNotificationsEnabled,
  isDesktopShell,
  showDesktopNotification,
} from "../data/native-notification-service";

interface NativeNotificationBridgeProps {
  userId: string | null;
}

export function NativeNotificationBridge({ userId }: NativeNotificationBridgeProps) {
  useEffect(() => {
    if (!userId || !isDesktopShell()) return;

    const channel = supabase
      .channel("strimmer-desktop-notifications-" + userId)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "strimmer_notifications",
          filter: "recipient_id=eq." + userId,
        },
        (event) => {
          if (document.visibilityState === "visible" || !areDesktopNotificationsEnabled()) return;
          const notification = event.new as { title?: string; body?: string };
          void showDesktopNotification(notification.title || "Strimmer", notification.body || "You have a new notification.")
            .catch((error) => console.warn("Strimmer desktop notification failed:", error));
        },
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.warn("Strimmer desktop notification channel status:", status);
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  return null;
}
