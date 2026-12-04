import type { Language } from "@/lib/i18n";

const en = {
  published: "Prayer added to the site.", error: "Could not sync. Please try again.",
  limited: "Up to five site prayers per network per UTC day. Try tomorrow.",
};
export const prayerShareCopy: Record<Language, typeof en> = {
  ar: {"published": "نُشر تمنّيك على لوحة المجتمع.", "error": "تعذّر النشر. حاول مجددًا.", "limited": "جرّب النشر مرة أخرى لاحقًا."},
  en,
  "zh-CN": { published: "已同步到网站。", error: "同步失败，请重试。", limited: "每个网络每天最多同步 5 条祈祷（UTC），请明天再试。" },
  "zh-TW": { published: "已同步到網站。", error: "同步失敗，請重試。", limited: "每個網路每天最多同步 5 則祈禱（UTC），請明天再試。" },
  es: { published: "Oración publicada en la web.", error: "No se pudo sincronizar. Inténtalo de nuevo.", limited: "Hasta cinco oraciones por red y día UTC. Inténtalo mañana." },
  ja: { published: "サイトに掲載しました。", error: "掲載できませんでした。再試行してください。", limited: "同じネットワークから UTC の1日あたり5件までです。明日お試しください。" },
  ko: { published: "사이트에 게시했습니다.", error: "동기화하지 못했습니다. 다시 시도해 주세요.", limited: "네트워크당 UTC 기준 하루 5개까지 게시할 수 있습니다. 내일 다시 시도해 주세요." },
};
