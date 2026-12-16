import { describe, expect, it } from "vitest";
import { DEFAULT_NOTIFICATION_PREFERENCES } from "./notification-service";

describe("notification preference defaults", () => {
  it("enables each notification category for a new preference record", () => {
    expect(DEFAULT_NOTIFICATION_PREFERENCES).toEqual({
      private_messages: true,
      group_messages: true,
      social_activity: true,
      account_alerts: true,
    });
  });
});
