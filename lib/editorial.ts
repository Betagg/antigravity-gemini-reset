import type { Metadata } from "next";
import { notFound } from "next/navigation";
import data from "@/content/editorial.json";
import reports from "@/content/community-reports.json";
import dates from "@/content/editorial-dates.json";
import { languages, type Language } from "./i18n";
import { socialMetadata } from "./social";
import { contentPath } from "./content-navigation";
import { geminiResetPath, geminiResetSlug, guidePath } from "./guide-paths.mjs";
export { contentPath };
export const editorial = data;
export const communityReports = [...reports].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
export const reviewedAt = dates.reviewedAt;
export const reportsReviewedAt = dates.reportsReviewedAt;
export const origin = "https://reset.example";
export const sourceLinks: Record<string, { url: string; label: string }> = {
  geminiApps: { url: "https://support.google.com/gemini/answer/16275805?hl=en", label: "Google · Gemini Apps limits" },
  geminiApi: { url: "https://aistudio.google.com/docs/rate-limits", label: "Google · Gemini API rate limits" },
  planChanges: { url: "https://antigravity.google/blog/changes-to-antigravity-plans/", label: "Antigravity · Plan changes (May 19, 2026)" },
  plans: { url: "https://antigravity.google/docs/plans", label: "Antigravity · Plans" },
  usage: { url: "https://antigravity.google/docs/cli/commands/usage", label: "Antigravity · /usage" },
  customAgents: { url: "https://github.com/google-antigravity/antigravity-cli/issues/1890#issuecomment-7228660501", label: "Antigravity CLI · GitHub #1890" },
};
export const guideDates: Record<string, { published: string; reviewed: string }> = dates.guides;
export function validLanguage(lang: string): Language { if (!Object.hasOwn(languages, lang)) notFound(); return lang as Language; }
export function guideFor(language: Language, slug: string) { const guide = editorial[language].guides.find(g => g.slug === slug); if (!guide) notFound(); return guide; }
export function guideMetadata(language: Language, slug: string): Metadata {
  const guide = guideFor(language, slug);
  return contentMetadata(language, guidePath(slug), guide.title, guide.description);
}
export function contentMetadata(language: Language, suffix: string, title: string, description: string): Metadata {
  const social = socialMetadata(language);
  const url = `${origin}${contentPath(language, suffix)}`;
  const shortTitles: Partial<Record<Language, Record<string, string>>> = {
    en: {
      "antigravity-quota-exceeded": "Antigravity quota exceeded: checks",
      "antigravity-quota-reset-time": "Antigravity quota reset time",
      "antigravity-reset-announcements": "Verifying reset announcements",
      "antigravity-usage-limits": "Antigravity usage limits and weekly caps",
    },
    es: {
      "antigravity-quota-exceeded": "Cuota de Antigravity agotada",
      "antigravity-quota-reset-time": "Cuándo se renueva la cuota Antigravity",
      "antigravity-reset-announcements": "Verificación de anuncios de reinicio",
      "antigravity-usage-limits": "Límites de uso de Antigravity",
    },
  };
  const slug = suffix === geminiResetPath ? geminiResetSlug
    : suffix.startsWith('/guides/') ? suffix.slice('/guides/'.length) : '';
  const guide = editorial[language].guides.find(item => item.slug === slug);
  const seoTitle = suffix === '/guides' && language === 'zh-CN' ? `${title}（简体中文）`
    : suffix === '/guides' && language === 'zh-TW' ? `${title}（繁體中文）`
    : shortTitles[language]?.[slug] ?? title;
  const seoDescription = guide && description.length < 70
    ? `${description} ${guide.answer.split(/(?<=[。.!?？])\s*/u)[0]}`
    : description;
  return { ...social, title: `${seoTitle} | Antigravity Reset`, description: seoDescription,
    alternates: { canonical: url, languages: { ...Object.fromEntries(Object.keys(languages).map(l => [l, `${origin}${contentPath(l as Language, suffix)}`])), "x-default": `${origin}${suffix}` } },
    openGraph: { ...social.openGraph, title: seoTitle, description: seoDescription, url,
      ...(guide ? { type: "article" as const, publishedTime: guideDates[slug]?.published ?? reviewedAt, modifiedTime: guideDates[slug]?.reviewed ?? reviewedAt } : {}),
    }, twitter: { ...social.twitter, title: seoTitle, description: seoDescription },
  };
}
export function safeJson(value: unknown) { return JSON.stringify(value).replace(/</g, "\\u003c"); }
