import type { Language } from "@/lib/i18n";

const en = {
  title: "Wake Varun?", confirm: "Wake", cancel: "Not now",
  request: "Ask for a reset on X.",
  thanks: "Say thanks on X.",
};
export const prayerWakeCopy: Record<Language, typeof en> = {
  ar: {"title": "أيقظ Varun بلطف", "confirm": "افتح المسودة على X", "cancel": "ليس الآن", "request": "تمنَّ إعادة ضبط الحصة", "thanks": "اشكر Varun على إعادة الضبط"},
  en,
  "zh-CN": { title: "唤醒 Varun？", confirm: "唤醒", cancel: "暂不", request: "去 X 求个重置。", thanks: "去 X 说声谢谢。" },
  "zh-TW": { title: "喚醒 Varun？", confirm: "喚醒", cancel: "暫不", request: "去 X 求個重置。", thanks: "去 X 說聲謝謝。" },
  es: { title: "¿Despertamos a Varun?", confirm: "Despertar", cancel: "Ahora no", request: "Pide un reinicio en X.", thanks: "Da las gracias en X." },
  ja: { title: "Varun を起こす？", confirm: "起こす", cancel: "今はしない", request: "X でリセットをお願い。", thanks: "X でありがとうを伝える。" },
  ko: { title: "Varun을 깨울까요?", confirm: "깨우기", cancel: "나중에", request: "X에서 초기화를 부탁해요.", thanks: "X에서 고마움을 전해요." },
};
