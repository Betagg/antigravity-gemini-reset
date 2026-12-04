type AnalyticsEvent = "email_subscribe_open" | "email_subscribe_requested" | "notifications_enabled" | "prayer_accepted" | "checkout_started" | "ad_impression" | "ad_click";

declare global {
  interface Window {
    agyTrack?: (event: string, properties?: Record<string, string | number>) => void;
  }
}

/** Only send explicit, non-personal properties; never pass forms or API responses. */
export function trackEvent(event: AnalyticsEvent, properties?: Record<string, string | number>) {
  try {
    if (typeof window !== "undefined") window.agyTrack?.(event, properties);
  } catch { /* Tracking failures must not break product behavior. */ }
}
