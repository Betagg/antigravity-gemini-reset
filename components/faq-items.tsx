import { copy, type Language } from "@/lib/i18n";
import { contentPath } from "@/lib/content-navigation";
import { geminiResetPath } from "@/lib/guide-paths.mjs";

export function getFaqItems(language: Language) {
  const t = copy[language];
  return [
    { question: t.faqGeminiTodayQuestion, answer: t.faqGeminiTodayAnswer, href: `${contentPath(language)}#announcements`, label: t.faqGeminiTodayLink },
    { question: t.faqScopeQuestion, answer: t.faqScopeAnswer },
    { question: t.faqTimeQuestion, answer: t.faqTimeAnswer, href: "https://antigravity.google/docs/plans", label: t.officialLimits },
    { question: t.faqGeminiQuestion, answer: t.faqGeminiAnswer, href: contentPath(language, geminiResetPath), label: t.faqGeminiLink },
    { question: t.faqNextQuestion, answer: t.faqNextAnswer, href: `${contentPath(language)}#history`, label: t.history },
    { question: t.faqAlertsQuestion, answer: t.faqAlertsAnswer },
    { question: t.faqZoneQuestion, answer: t.faqZoneAnswer },
  ];
}

export function FaqItems({ language, headingLevel = "h3" }: { language: Language; headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  return <>{getFaqItems(language).map(({ question, answer, href, label }) => <details key={question}>
    <summary><Heading>{question}</Heading></summary>
    <p>{answer}{href && <> <a href={href} {...(href.startsWith("https:") ? { target: "_blank", rel: "noreferrer" } : {})}>{label}</a></>}</p>
  </details>)}</>;
}
