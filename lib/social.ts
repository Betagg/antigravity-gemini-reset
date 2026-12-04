import type { Metadata } from "next";
import type { Language } from "@/lib/i18n";

const origin = "https://reset.example";
export const socialCopy = {
  ar: {"title": "Antigravity Reset — متتبّع إعادة ضبط الحصص", "description": "تابع إعلانات إعادة ضبط حصة Gemini في Antigravity. اعرض آخر إعادة ضبط وسجل التواريخ والوقت المنقضي، واشترك في تنبيهات البريد الإلكتروني وTelegram.", "alt": "متتبّع إعادة ضبط حصص Antigravity مع رسم لراكب درّاجة.", "locale": "ar_SA"},
  en: { title: "Antigravity Reset — Quota Reset Tracker", description: "Track Varun Mohan’s Gemini quota reset announcements for Antigravity. See the latest reset, history and elapsed time, with email and Telegram alerts.", alt: "Antigravity Reset quota tracker with a hand-drawn cyclist illustration.", locale: "en_US" },
  es: { title: "Antigravity Reset — Monitor de reinicios de cuota", description: "Sigue los anuncios de Varun Mohan sobre la cuota Gemini en Antigravity: último reinicio, historial, tiempo transcurrido y alertas por email y Telegram.", alt: "Monitor de cuotas Antigravity Reset con una ilustración de un ciclista dibujada a mano.", locale: "es_ES" },
  "zh-CN": { title: "Antigravity Reset — 额度重置监控", description: "追踪 Varun Mohan 发布的 Antigravity Gemini 额度重置公告，查看最新重置、历史记录和距上次重置的时间，支持硅谷与当地时区，以及邮件和 Telegram 提醒。", alt: "Antigravity Reset 额度重置监控，配有手绘骑行者插画。", locale: "zh_CN" },
  "zh-TW": { title: "Antigravity Reset — 額度重置監控", description: "追蹤 Varun Mohan 發布的 Antigravity Gemini 額度重置公告，查看最新重置、歷史紀錄及距上次重置的時間，支援矽谷與當地時區，以及郵件和 Telegram 提醒。", alt: "Antigravity Reset 額度重置監控，配有手繪騎行者插畫。", locale: "zh_TW" },
  ja: { title: "Antigravity Reset — 利用枠リセットを追跡", description: "Varun Mohan による Antigravity の Gemini 利用枠リセット告知を追跡。最新の告知、履歴、経過時間を確認でき、メールと Telegram の通知にも対応しています。", alt: "手描きのサイクリストを添えた Antigravity Reset 利用枠トラッカー。", locale: "ja_JP" },
  ko: { title: "Antigravity Reset — 사용량 초기화 추적", description: "Varun Mohan의 Antigravity Gemini 사용량 초기화 공지를 추적하세요. 최신 초기화, 기록, 경과 시간과 이메일 및 Telegram 알림을 제공합니다.", alt: "손으로 그린 자전거 타는 사람 일러스트가 있는 Antigravity Reset 사용량 추적기.", locale: "ko_KR" },
};

export function socialMetadata(language: Language): Pick<Metadata, "title" | "description" | "openGraph" | "twitter"> {
  const text = socialCopy[language];
  const image = `${origin}/social/antigravity-reset-cycling-v5.png`;
  return {
    title: text.title,
    description: text.description,
    openGraph: {
      type: "website", siteName: "Antigravity Reset", title: text.title,
      description: text.description, url: language === "en" ? origin : `${origin}/${language}`,
      locale: text.locale,
      images: [{ url: image, width: 1200, height: 630, type: "image/png", alt: text.alt }],
    },
    twitter: { card: "summary_large_image", title: text.title, description: text.description, images: [{ url: image, alt: text.alt }] },
  };
}
