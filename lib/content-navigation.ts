import { languages, type Language } from "./i18n";
export const contentLabels: Record<Language, { guides: string; reports: string; pricing: string }> = {
  ar: {"guides": "أدلّة إعادة الضبط", "reports": "تقارير المجتمع", "pricing": "أسعار الاشتراك"},
  en: { guides: "Reset guides", reports: "Community reports", pricing: "Subscription prices" },
  "zh-CN": { guides: "重置指南", reports: "社区反馈", pricing: "订阅比价" },
  "zh-TW": { guides: "重置指南", reports: "社群回報", pricing: "訂閱比價" },
  es: { guides: "Guías de reinicio", reports: "Opiniones de la comunidad", pricing: "Precios de Gemini" },
  ja: { guides: "リセットガイド", reports: "コミュニティの声", pricing: "料金比較" },
  ko: { guides: "초기화 가이드", reports: "커뮤니티 보고", pricing: "구독 가격" },
};
export function contentPath(language: Language, suffix = "") {
  const prefix = language === "en" ? "" : `/${language}`;
  return suffix ? `${prefix}${suffix}` : prefix || "/";
}

export const homeLanguagePaths = {
  ...Object.fromEntries(Object.keys(languages).map(language => [language, contentPath(language as Language)])),
  "x-default": "/",
};
