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
