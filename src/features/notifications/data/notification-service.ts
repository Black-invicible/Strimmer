import { supabase } from "../../../core/lib/supabase";

export interface StrimmerNotification {
  id: string;
  recipient_id: string;
  actor_id: string | null;
  kind: string;
  title: string;
  body: string;
  target_type: string | null;
  target_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface NotificationPreferences {
  private_messages: boolean;
  group_messages: boolean;
  social_activity: boolean;
  account_alerts: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  private_messages: true,
  group_messages: true,
  social_activity: true,
  account_alerts: true,
};

export async function getNotifications(userId: string): Promise<StrimmerNotification[]> {
  const { data, error } = await supabase
    .from("strimmer_notifications")
    .select("id,recipient_id,actor_id,kind,title,body,target_type,target_id,is_read,created_at")
    .eq("recipient_id", userId)
    .order("created_at", { ascending: false })
    .limit(60);
  if (error) throw new Error(error.message);
  return (data ?? []) as StrimmerNotification[];
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from("strimmer_notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", userId)
    .eq("is_read", false);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function markNotificationRead(notificationId: string) {
  const { error } = await supabase
    .from("strimmer_notifications")
    .update({ is_read: true })
    .eq("id", notificationId);
  if (error) throw new Error(error.message);
}

export async function markAllNotificationsRead(userId: string) {
  const { error } = await supabase
    .from("strimmer_notifications")
    .update({ is_read: true })
    .eq("recipient_id", userId)
    .eq("is_read", false);
  if (error) throw new Error(error.message);
}

export async function getNotificationPreferences(userId: string): Promise<NotificationPreferences> {
  const { data, error } = await supabase
    .from("strimmer_notification_preferences")
    .select("private_messages,group_messages,social_activity,account_alerts")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ?? DEFAULT_NOTIFICATION_PREFERENCES;
}

export async function saveNotificationPreferences(userId: string, preferences: NotificationPreferences) {
  const { error } = await supabase
    .from("strimmer_notification_preferences")
    .upsert({ user_id: userId, ...preferences }, { onConflict: "user_id" });
  if (error) throw new Error(error.message);
}
