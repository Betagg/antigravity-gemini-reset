import type { Language } from "./i18n";
import type { ResetEvent } from "./events";

export function historyDayMessage(key: string, today: string, language: Language): string;
export function localizedResetAnnouncement(event: Pick<ResetEvent, "id" | "text" | "models">, language: Language): {
  kind: "original" | "translation" | "summary";
  text: string;
  label: string;
};
