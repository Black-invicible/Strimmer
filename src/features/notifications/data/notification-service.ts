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

import { DEFAULT_NOTIFICATION_PREFERENCES, type NotificationPreferences } from "../domain/preferences";

const VAPID_PUBLIC_KEY = "BNk43AcJm-acHfrKyV-SOYwkkCgmptYJ_zKAKre5cPnhOvcgeffSNzxu1edw83tIlC_a8SlPwzllfaWfoTPCdj0";

function urlBase64ToUint8Array(value: string): Uint8Array {
  const padding = "=".repeat((4 - value.length % 4) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

export async function registerPushDevice(userId: string): Promise<void> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    throw new Error("Push notifications are not supported by this browser. Open Strimmer in Chrome on Android.");
  }
  if (!window.isSecureContext) throw new Error("Push notifications require a secure HTTPS connection.");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Notification permission was not granted. Enable notifications for Strimmer in Chrome settings.");

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
    });
  }
  const serialized = subscription.toJSON();
  const endpoint = subscription.endpoint;
  const { error } = await supabase.from("strimmer_push_subscriptions").upsert({
    user_id: userId,
    endpoint,
    subscription: JSON.parse(JSON.stringify(serialized)),
    device_label: /Android/i.test(navigator.userAgent) ? "Android device (Chrome)" : navigator.userAgent.slice(0, 120),
    updated_at: new Date().toISOString(),
  }, { onConflict: "endpoint" });
  if (error) throw new Error("Your browser subscription was created, but Strimmer could not save this device: " + error.message);
}

export async function removePushDevice(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;
  const endpoint = subscription.endpoint;
  const { error } = await supabase.from("strimmer_push_subscriptions").delete().eq("endpoint", endpoint);
  if (error) throw new Error(error.message);
  await subscription.unsubscribe();
}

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
