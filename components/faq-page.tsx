import { Shell } from "@/components/editorial-pages";
import { copy, type Language } from "@/lib/i18n";
import { contentPath, editorial, origin, safeJson } from "@/lib/editorial";
import { FaqItems, getFaqItems } from "@/components/faq-items";

export function FaqPage({ language }: { language: Language }) {
  const t = copy[language];
  const questions = getFaqItems(language);
  const schema = { "@context": "https://schema.org", "@type": "FAQPage", name: t.faqTitle, url: `${origin}${contentPath(language, "/faq")}`, inLanguage: language, mainEntity: questions.map(({ question, answer }) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })) };
  return <Shell language={language} suffix="/faq">
    <article className="guide-article faq-page">
      <nav className="breadcrumbs"><a href={contentPath(language)}>{editorial[language].ui.home}</a><span> / </span><span>{t.faqTitle}</span></nav>
      <h1>{t.faqTitle}</h1>
      <div className="faq-section"><FaqItems language={language} headingLevel="h2" /></div>
    </article>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson(schema) }} />
  </Shell>;
}
