import { Capacitor, registerPlugin } from "@capacitor/core";

type StrimmerDeviceControlsPlugin = {
  setBrightness(options: { value: number }): Promise<void>;
  setVolume(options: { value: number }): Promise<void>;
  openNetworkSettings(): Promise<void>;\n  openSystemSettings(options: { panel: string }): Promise<void>;
};

const androidControls = registerPlugin<StrimmerDeviceControlsPlugin>("StrimmerDeviceControls");

function isTauriDesktop(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function hasNativeDeviceControls(): boolean {
  return Capacitor.getPlatform() === "android" || isTauriDesktop();
}

export async function setNativeDeviceBrightness(value: number): Promise<boolean> {
  const level = Math.max(0, Math.min(100, Math.round(value)));
  if (Capacitor.getPlatform() === "android") {
    await androidControls.setBrightness({ value: level });
    return true;
  }
  if (isTauriDesktop()) {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("set_device_brightness", { value: level });
    return true;
  }
  return false;
}

export async function setNativeDeviceVolume(value: number): Promise<boolean> {
  const level = Math.max(0, Math.min(100, Math.round(value)));
  if (Capacitor.getPlatform() === "android") {
    await androidControls.setVolume({ value: level });
    return true;
  }
  if (isTauriDesktop()) {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("set_device_volume", { value: level });
    return true;
  }
  return false;
}


export async function openNativeNetworkSettings(): Promise<boolean> {
  if (Capacitor.getPlatform() === "android") {
    await androidControls.openNetworkSettings();
    return true;
  }
  if (isTauriDesktop()) {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("open_network_settings");
    return true;
  }
  if (typeof navigator !== "undefined" && /Windows/i.test(navigator.userAgent)) {
    window.location.href = "ms-settings:network";
    return true;
  }
  return false;
}

export async function openNativeSystemSettings(panel: string): Promise<boolean> {
  if (Capacitor.getPlatform() === "android") {
    await androidControls.openSystemSettings({ panel });
    return true;
  }
  if (isTauriDesktop()) {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("open_system_settings", { panel });
    return true;
  }
  if (panel === "internet") return openNativeNetworkSettings();
  return false;
}
