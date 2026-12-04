import type { Language } from "@/lib/i18n";

// Add only sponsors configured for your own deployment.
export const featuredAds: Array<{
  id: string; slot: "featured_left" | "featured_right"; name: string;
  displayName: string; url: string; logo: string; description: Record<Language, string>;
}> = [];
