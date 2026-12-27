import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { AtSign, Bell, Heart, MessageCircle, Radio, RefreshCw, Store, UserPlus, WalletCards, MapPin } from "lucide-react";
import { supabase } from "../../../core/lib/supabase";
import {
  getNotificationPreferences,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  registerPushDevice,
  removePushDevice,
  saveNotificationPreferences,
  type StrimmerNotification,
} from "../data/notification-service";
import type { NotificationPreferences } from "../domain/preferences";
import { areDesktopNotificationsEnabled, disableDesktopNotifications, enableDesktopNotifications, isDesktopShell } from "../data/native-notification-service";
import { disableNativePush, enableNativePush, isAndroidNativeApp, isNativePushDeviceRegistered } from "../data/native-push-service";

interface NotificationCenterPageProps { user: User; onBack: () => void; }
type NotificationFilter = "all" | "unread" | "messages" | "social" | "marketplace";

function matchesNotificationFilter(item: StrimmerNotification, filter: NotificationFilter) {
  if (filter === "all") return true;
  if (filter === "unread") return !item.is_read;
  const kind = item.kind.toLowerCase();
  if (filter === "messages") return kind.includes("message") || item.target_type === "conversation";
  if (filter === "marketplace") return kind.includes("marketplace") || item.target_type === "marketplace";
  return !kind.includes("message") && !kind.includes("marketplace") && item.target_type !== "conversation" && item.target_type !== "marketplace";
}

function notificationIcon(kind: string) {
  if (kind.includes("message")) return <MessageCircle size={19} strokeWidth={2.4} />;
  if (kind.includes("reaction") || kind.includes("like")) return <Heart size={19} strokeWidth={2.4} />;
  if (kind.includes("status")) return <Radio size={19} strokeWidth={2.4} />;
  if (kind.includes("location")) return <MapPin size={19} strokeWidth={2.4} />;
  if (kind.includes("marketplace")) return <Store size={19} strokeWidth={2.4} />;
  if (kind.includes("follower")) return <UserPlus size={19} strokeWidth={2.4} />;
  if (kind.includes("mention")) return <AtSign size={19} strokeWidth={2.4} />;
  if (kind.includes("wallet") || kind.includes("payout")) return <WalletCards size={19} strokeWidth={2.4} />;
  return <Bell size={19} strokeWidth={2.4} />;
}

function timeAgo(value: string) {
  const date = new Date(value);
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

export function NotificationCenterPage({ user, onBack }: NotificationCenterPageProps) {
  const navigate = useNavigate();
  const [items, setItems] = useState<StrimmerNotification[]>([]);
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [desktopEnabled, setDesktopEnabled] = useState(() => areDesktopNotificationsEnabled());
  const [nativePushEnabled, setNativePushEnabled] = useState(false);
  const [nativePushBusy, setNativePushBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [notifications, settings] = await Promise.all([
        getNotifications(user.id),
        getNotificationPreferences(user.id),
      ]);
      setItems(notifications);
      setPreferences(settings);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Notifications could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    void refresh();
    const channel = supabase.channel("strimmer-notifications-" + user.id)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "strimmer_notifications",
        filter: "recipient_id=eq." + user.id,
      }, () => { void refresh(); })
      .subscribe();
    const onFocus = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", onFocus);
    const fallback = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 45000);
    return () => {
      document.removeEventListener("visibilitychange", onFocus);
      window.clearInterval(fallback);
      void supabase.removeChannel(channel);
    };
  }, [refresh, user.id]);

  useEffect(() => {
    let active = true;
    async function checkNativePushStatus() {
      if (!isAndroidNativeApp()) return;
      try {
        const registered = await isNativePushDeviceRegistered(user.id);
        if (active) setNativePushEnabled(registered);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Android push status could not be checked.");
      }
    }
    void checkNativePushStatus();
    return () => { active = false; };
  }, [user.id]);

  useEffect(() => {
    let active = true;
    async function checkPushStatus() {
      try {
        if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        if (active) setPushEnabled(Boolean(subscription));
      } catch { /* Push support may be unavailable in this browser. */ }
    }
    void checkPushStatus();
    return () => { active = false; };
  }, []);

  async function toggleDesktopNotifications() {
    setError("");
    setNotice("");
    try {
      if (desktopEnabled) {
        disableDesktopNotifications();
        setDesktopEnabled(false);
        setNotice("Windows desktop notifications are disabled for this app.");
      } else {
        await enableDesktopNotifications();
        setDesktopEnabled(true);
        setNotice("Windows desktop notifications are enabled. Alerts will appear when Strimmer is in the background.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Windows notifications could not be enabled.");
    }
  }

  async function toggleNativePush() {
    setNativePushBusy(true);
    setError("");
    setNotice("");
    try {
      if (nativePushEnabled) {
        await disableNativePush();
        setNativePushEnabled(false);
        setNotice("Firebase push notifications have been disabled on this Android device.");
      } else {
        await enableNativePush(user.id);
        setNativePushEnabled(true);
        setNotice("This Android device is registered with Firebase. Strimmer can now send native push alerts.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Android push notifications could not be updated.");
    } finally {
      setNativePushBusy(false);
    }
  }

  async function enablePush() {
    setPushBusy(true);
    setError("");
    setNotice("");
    try {
      await registerPushDevice(user.id);
      setPushEnabled(true);
      setNotice("This device is registered. Strimmer can now send push notifications to it.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This device could not be registered for push notifications.");
    } finally {
      setPushBusy(false);
    }
  }

  async function disablePush() {
    setPushBusy(true);
    setError("");
    setNotice("");
    try {
      await removePushDevice();
      setPushEnabled(false);
      setNotice("Push notifications have been disabled for this device.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This device could not be removed.");
    } finally {
      setPushBusy(false);
    }
  }

  async function readOne(item: StrimmerNotification) {
    if (item.is_read) return;
    try {
      await markNotificationRead(item.id);
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, is_read: true } : entry));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update notification.");
    }
  }

  async function openNotification(item: StrimmerNotification) {
    await readOne(item);
    if (!item.target_id) return;
    if (item.target_type === "post") navigate("/?post=" + encodeURIComponent(item.target_id));
    else if (item.target_type === "conversation") navigate("/messages?conversation=" + encodeURIComponent(item.target_id));
    else if (item.target_type === "profile") navigate("/discover?profile=" + encodeURIComponent(item.target_id));
    else if (item.target_type === "status") navigate("/");
    else if (item.target_type === "marketplace") navigate("/marketplace?item=" + encodeURIComponent(item.target_id));
    else if (item.target_type === "wallet") navigate("/wallet");
    else if (item.target_type === "location-share") navigate("/location?share=" + encodeURIComponent(item.target_id));
  }

  async function readAll() {
    try {
      await markAllNotificationsRead(user.id);
      setItems((current) => current.map((entry) => ({ ...entry, is_read: true })));
      setNotice("All notifications marked as read.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not mark notifications as read.");
    }
  }

  async function changePreference(key: keyof NotificationPreferences, value: boolean) {
    if (!preferences) return;
    const previous = preferences;
    const next = { ...preferences, [key]: value };
    setPreferences(next);
    setSaving(true);
    setError("");
    try {
      await saveNotificationPreferences(user.id, next);
      setNotice("Notification preferences saved.");
    } catch (cause) {
      setPreferences(previous);
      setError(cause instanceof Error ? cause.message : "Preferences could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  const unread = items.filter((item) => !item.is_read).length;
  const filteredItems = items.filter((item) => matchesNotificationFilter(item, filter));
  const filterOptions: { value: NotificationFilter; label: string; count?: number }[] = [
    { value: "all", label: "All", count: items.length },
    { value: "unread", label: "Unread", count: unread },
    { value: "messages", label: "Messages" },
    { value: "social", label: "Social" },
    { value: "marketplace", label: "Marketplace" },
  ];
  return (
    <main className="notification-page">
      <button className="text-button" type="button" onClick={onBack}>← Back</button>
      <header className="notification-heading">
        <p className="eyebrow">Stay in the loop</p>
        <h1>Notifications</h1>
        <p>{unread} unread {unread === 1 ? "update" : "updates"}</p>
      </header>
      {error && <p className="global-error" role="alert">{error}</p>}
      {notice && <p className="social-notice" role="status">{notice}</p>}
      <section className="notification-section">
        <div className="notification-section-title">
          <h2>Recent activity</h2>
          <div className="notification-heading-actions">
            <button className="notification-refresh" type="button" onClick={() => void refresh()} disabled={loading} aria-label="Refresh notifications"><RefreshCw size={16} /> Refresh</button>
            <button className="text-button" type="button" onClick={() => void readAll()} disabled={unread === 0}>Mark all as read</button>
          </div>
        </div>
        <div className="notification-filters" role="tablist" aria-label="Filter notifications">
          {filterOptions.map((option) => (
            <button key={option.value} type="button" role="tab" aria-selected={filter === option.value} className={filter === option.value ? "notification-filter is-active" : "notification-filter"} onClick={() => setFilter(option.value)}>
              {option.label}{option.count !== undefined && <span>{option.count}</span>}
            </button>
          ))}
        </div>
        {loading ? <p className="identity-muted">Loading notifications…</p> : items.length === 0 ? (
          <div className="social-empty"><h3>You're all caught up.</h3><p>When people interact with you on Strimmer, updates will appear here.</p></div>
        ) : (
          filteredItems.length === 0 ? (
            <div className="social-empty"><h3>No updates in this filter.</h3><p>Try another category to see more Strimmer activity.</p></div>
          ) : (
          <div className="notification-list">
            {filteredItems.map((item) => (
              <button className={item.is_read ? "notification-item" : "notification-item is-unread"} key={item.id} type="button" onClick={() => void openNotification(item)}>
                <span className="notification-icon">{notificationIcon(item.kind)}</span>
                <span className="notification-copy"><strong>{item.title}</strong><span>{item.body}</span><small>{timeAgo(item.created_at)}</small></span>
                {!item.is_read && <span className="notification-new">NEW</span>}
              </button>
            ))}
          </div>
          )
        )}
      </section>
      {isAndroidNativeApp() && (
        <section className="notification-section">
          <h2>Android push notifications</h2>
          <p className="identity-muted">Receive Firebase-powered Strimmer alerts on your Android phone, including when the app is in the background.</p>
          <button
            className={nativePushEnabled ? "button button-outline" : "button button-gold"}
            type="button"
            disabled={nativePushBusy}
            onClick={() => void toggleNativePush()}
          >
            {nativePushBusy ? "Registering device…" : nativePushEnabled ? "Disable Android push notifications" : "Enable Android push notifications"}
          </button>
        </section>
      )}
      <section className="notification-section">
        <h2>Push notifications on this device</h2>
        <p className="identity-muted">Receive Strimmer alerts even when the website is not open.</p>
        {pushEnabled ? (
          <button className="button button-outline" type="button" disabled={pushBusy} onClick={() => void disablePush()}>{pushBusy ? "Updating…" : "Disable push on this device"}</button>
        ) : (
          <button className="button button-gold" type="button" disabled={pushBusy} onClick={() => void enablePush()}>{pushBusy ? "Registering device…" : "Register this device for push"}</button>
        )}
      </section>
      {preferences && (
        <section className="notification-section">
          <h2>Notification preferences</h2>
          <p className="identity-muted">Choose which activity categories Strimmer should notify you about.</p>
          {([
            ["private_messages", "Private messages", "Alerts for direct messages."],
            ["group_messages", "Group messages", "Alerts from your group conversations."],
            ["social_activity", "Social activity", "Follows, posts, statuses, reactions, comments, mentions and marketplace updates."],
            ["account_alerts", "Account alerts", "Important account and security updates."],
          ] as const).map(([key, label, description]) => (
            <label className="notification-preference" key={key}>
              <span><strong>{label}</strong><small>{description}</small></span>
              <input type="checkbox" checked={preferences[key]} disabled={saving} onChange={(event) => void changePreference(key, event.target.checked)} />
            </label>
          ))}
          {saving && <p className="identity-muted">Saving preferences…</p>}
        </section>
      )}
    </main>
  );
}
