import { isTauri } from "@tauri-apps/api/core";
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";

const ENABLED_KEY = "strimmer-desktop-notifications-enabled";

export function isDesktopShell(): boolean {
  return isTauri();
}

export function areDesktopNotificationsEnabled(): boolean {
  if (!isTauri()) return false;
  try {
    return window.localStorage.getItem(ENABLED_KEY) === "yes";
  } catch {
    return false;
  }
}

export async function enableDesktopNotifications(): Promise<void> {
  if (!isTauri()) throw new Error("Native desktop notifications are only available in the Windows app.");
  let granted = await isPermissionGranted();
  if (!granted) granted = (await requestPermission()) === "granted";
  if (!granted) throw new Error("Windows notification permission was not granted. Enable notifications for Strimmer in Windows Settings.");
  window.localStorage.setItem(ENABLED_KEY, "yes");
}

export function disableDesktopNotifications(): void {
  try {
    window.localStorage.removeItem(ENABLED_KEY);
  } catch {
    // The OS permission remains under Windows Settings; this only disables Strimmer alerts.
  }
}

export async function showDesktopNotification(title: string, body: string): Promise<void> {
  if (!isTauri() || !areDesktopNotificationsEnabled()) return;
  await sendNotification({ title: title || "Strimmer", body: body || "You have a new notification." });
}
