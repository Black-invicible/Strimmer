import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { supabase } from "../../../core/lib/supabase";

const TOKEN_KEY = "strimmer-native-fcm-token";

export function isAndroidNativeApp(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

export async function isNativePushDeviceRegistered(userId: string): Promise<boolean> {
  if (!isAndroidNativeApp()) return false;
  const { data, error } = await supabase
    .from("strimmer_native_push_tokens")
    .select("token")
    .eq("user_id", userId)
    .limit(1);
  if (error) throw new Error(error.message);
  return Boolean(data?.length);
}

export async function enableNativePush(userId: string): Promise<void> {
  if (!isAndroidNativeApp()) {
    throw new Error("Native Firebase push notifications are available in the Strimmer Android app.");
  }

  let permission = await PushNotifications.checkPermissions();
  if (permission.receive !== "granted") {
    permission = await PushNotifications.requestPermissions();
  }
  if (permission.receive !== "granted") {
    throw new Error("Notification permission was not granted. Enable notifications for Strimmer in Android settings.");
  }

  const token = await new Promise<string>(async (resolve, reject) => {
    let settled = false;
    let registrationListener: Awaited<ReturnType<typeof PushNotifications.addListener>> | undefined;
    let errorListener: Awaited<ReturnType<typeof PushNotifications.addListener>> | undefined;
    const cleanup = async () => {
      await registrationListener?.remove();
      await errorListener?.remove();
    };
    registrationListener = await PushNotifications.addListener("registration", async (event) => {
      if (settled) return;
      settled = true;
      await cleanup();
      resolve(event.value);
    });
    errorListener = await PushNotifications.addListener("registrationError", async (event) => {
      if (settled) return;
      settled = true;
      await cleanup();
      reject(new Error(event.error || "Firebase could not register this Android device."));
    });
    try {
      await PushNotifications.register();
    } catch (error) {
      if (!settled) {
        settled = true;
        await cleanup();
        reject(error instanceof Error ? error : new Error("Android push registration failed."));
      }
    }
  });

  const { error } = await supabase.from("strimmer_native_push_tokens").upsert({
    user_id: userId,
    token,
    platform: "android",
    updated_at: new Date().toISOString(),
  }, { onConflict: "token" });
  if (error) throw new Error("Firebase registered this device, but Strimmer could not save it: " + error.message);
  try { window.localStorage.setItem(TOKEN_KEY, token); } catch { /* registration remains saved on the server */ }
}

export async function disableNativePush(): Promise<void> {
  let token = "";
  try { token = window.localStorage.getItem(TOKEN_KEY) || ""; } catch { /* storage may be unavailable */ }
  if (token) {
    const { error } = await supabase.from("strimmer_native_push_tokens").delete().eq("token", token);
    if (error) throw new Error(error.message);
  }
  try { window.localStorage.removeItem(TOKEN_KEY); } catch { /* storage may be unavailable */ }
}
