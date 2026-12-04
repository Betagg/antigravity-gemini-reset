import type { ReactNode } from "react";
import { copy, languages, type Language } from "@/lib/i18n";
import { communityReports, contentPath, editorial, guideDates, guideFor, origin, reviewedAt, reportsReviewedAt, safeJson, sourceLinks } from "@/lib/editorial";
import ReportList from "./report-list";
import { contentLabels } from "@/lib/content-navigation";
import { geminiResetPath, geminiResetSlug, guidePath } from "@/lib/guide-paths.mjs";
import { SiteLogo } from "./site-logo";
import { GeminiResetPanel, GeminiResetRules } from "./gemini-reset-panel";
import geminiStyles from "./gemini-reset-panel.module.css";

const geminiResetTitle = (language: Language) => language === "ar" ? "إعادة ضبط Gemini" : "Gemini Reset";

export function Shell({ language, suffix, children }: { language: Language; suffix: string; children: ReactNode }) {
  const t = editorial[language].ui;
  const systemContentFont = suffix === geminiResetPath || suffix === "/community-reports" || suffix === "/gemini-pricing" || suffix === "/guides" || suffix.startsWith("/guides/");
  return <div className="site-shell editorial-shell"><a href="#content" className="skip-link">{t.back}</a><header className="site-header"><a className="brand" href={contentPath(language)}><SiteLogo /><span>Antigravity Reset</span></a><nav className="editorial-nav"><a href={contentPath(language, geminiResetPath)} aria-current={suffix === geminiResetPath ? "page" : undefined}>{geminiResetTitle(language)}</a><a href={contentPath(language, "/faq")} aria-current={suffix === "/faq" ? "page" : undefined}>{copy[language].faqNavTitle}</a><a href={contentPath(language, "/guides")} aria-current={suffix === "/guides" ? "page" : undefined}>{t.guides}</a><a href={contentPath(language, "/gemini-pricing")} aria-current={suffix === "/gemini-pricing" ? "page" : undefined}>{contentLabels[language].pricing}</a></nav></header><main id="content" className={`editorial-main${systemContentFont ? " editorial-system-font" : ""}`}>{children}</main><footer className="editorial-footer"><nav className="language-links" aria-label="Language">{Object.entries(languages).map(([lang, label]) => <a key={lang} href={contentPath(lang as Language, suffix)} hrefLang={lang} aria-current={lang === language ? "page" : undefined}>{label}</a>)}</nav><a href={contentPath(language)}>{language === "ar" ? "→" : "←"} {t.home}</a></footer></div>;
}
function Schema({ value }: { value: unknown }) { return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson(value) }} />; }
function Citations({ text }: { text: string }) {
  return <>{text.split(/(\[[A-Za-z]+\])/g).map((part, i) => { const source = sourceLinks[part.slice(1, -1)]; return source ? <a className="source-inline" key={i} href={source.url} target="_blank" rel="noreferrer">[{source.label}]</a> : part; })}</>;
}
export function GuideIndex({ language }: { language: Language }) {
  const { ui: t, guides } = editorial[language];
  return <Shell language={language} suffix="/guides"><div className="editorial-heading"><p className="eyebrow">Antigravity reset</p><h1>{t.guides}</h1><p>{t.intro}</p></div><div className="guide-grid">{guides.map((g, i) => <a className="guide-card" key={g.slug} href={contentPath(language, guidePath(g.slug))}><span className="guide-number">0{i + 1}</span><h2>{g.title}</h2><p>{g.description}</p><span aria-hidden="true">↗</span></a>)}</div><Schema value={{ "@context": "https://schema.org", "@type": "CollectionPage", name: t.guides, url: `${origin}${contentPath(language, "/guides")}`, inLanguage: language, hasPart: guides.map(g => ({ "@type": "Article", name: g.title, url: `${origin}${contentPath(language, guidePath(g.slug))}` })) }} /></Shell>;
}
export function GuideArticle({ language, slug }: { language: Language; slug: string }) {
  const articleReviewedAt = guideDates[slug]?.reviewed ?? reviewedAt;
  const articlePublishedAt = guideDates[slug]?.published ?? reviewedAt;
  const g = guideFor(language, slug);
  const t = editorial[language].ui;
  const suffix = guidePath(slug);
  const isGeminiGuide = slug === geminiResetSlug;
  const heading = isGeminiGuide ? geminiResetTitle(language) : g.title;
  const linksToGemini = slug === "antigravity-quota-reset-time" || slug === "antigravity-quota-exceeded";
  const contentCitations = (JSON.stringify(g).match(/\[[A-Za-z]+\]/g) ?? [])
    .map(key => key.slice(1, -1)).filter(key => sourceLinks[key]);
  const citations = [...new Set(isGeminiGuide
    ? ["plans", "usage", "geminiApps", "geminiApi", ...contentCitations] : contentCitations)];
  const canonical = `${origin}${contentPath(language, suffix)}`;
  const reviewDate = new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" })
    .format(new Date(`${articleReviewedAt}T00:00:00Z`));

  return <Shell language={language} suffix={suffix}>
    <article className={isGeminiGuide ? `guide-article ${geminiStyles.guide}` : "guide-article"}>
      <nav className="breadcrumbs">
        <a href={contentPath(language)}>{t.home}</a>
        {!isGeminiGuide && <><span> / </span><a href={contentPath(language, "/guides")}>{t.guides}</a></>}
      </nav>
      <h1>{heading}</h1>
      {isGeminiGuide && <GeminiResetPanel language={language} />}
      <p className="editorial-date">{t.updated} <time dateTime={articleReviewedAt}>{reviewDate}</time></p>
      <p className="guide-answer">
        <Citations text={g.answer} />
        {linksToGemini && <> <a className="source-inline" href={contentPath(language, geminiResetPath)}>{copy[language].faqGeminiLink}</a></>}
      </p>
      {isGeminiGuide ? <>
        <GeminiResetRules language={language} />
        <section className="faq-section" id="gemini-reset-faq" aria-labelledby="gemini-reset-faq-heading">
          <h2 id="gemini-reset-faq-heading">{copy[language].faqNavTitle}</h2>
          {g.sections.map(s => <details key={s.title}>
            <summary><h3>{s.title}</h3></summary>
            <p><Citations text={s.body} /></p>
          </details>)}
        </section>
      </> : g.sections.map((s, i) => <section key={s.title}>
        <h2><span className="section-number">0{i + 1}. </span>{s.title}</h2>
        <p><Citations text={s.body} /></p>
      </section>)}
      {citations.length > 0 && <aside className="guide-sources">
        <h2>{t.sources}</h2>
        {citations.map(key => <a key={key} href={sourceLinks[key].url} target="_blank" rel="noreferrer">{sourceLinks[key].label} ↗</a>)}
      </aside>}
      <aside className="guide-related">
        <h2>{t.related}</h2>
        {editorial[language].guides.filter(other => other.slug !== slug).map(other =>
          <a key={other.slug} href={contentPath(language, guidePath(other.slug))}>{other.title} →</a>,
        )}
      </aside>
    </article>
    <Schema value={{
      "@context": "https://schema.org", "@type": "Article", headline: heading, description: g.description,
      inLanguage: language, datePublished: articlePublishedAt, dateModified: articleReviewedAt,
      mainEntityOfPage: canonical, author: { "@type": "Organization", name: "Antigravity Reset", url: origin },
      publisher: { "@type": "Organization", name: "Antigravity Reset", url: origin },
      citation: citations.map(key => sourceLinks[key].url),
    }} />
    <Schema value={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: t.home, item: `${origin}${contentPath(language)}` },
      ...(!isGeminiGuide ? [{ "@type": "ListItem", position: 2, name: t.guides, item: `${origin}${contentPath(language, "/guides")}` }] : []),
      { "@type": "ListItem", position: isGeminiGuide ? 2 : 3, name: heading, item: canonical },
    ] }} />
  </Shell>;
}
export function ReportsPage({ language }: { language: Language }) {
  const t = editorial[language].ui;
  return <Shell language={language} suffix="/community-reports"><div className="editorial-heading"><p className="eyebrow">Antigravity reset · community</p><h1>{t.reports}</h1><p>{t.reportIntro}</p><p className="editorial-date">{t.updated} <time dateTime={reportsReviewedAt}>{new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${reportsReviewedAt}T00:00:00Z`))}</time></p></div><ReportList reports={communityReports} language={language} labels={t} /><aside className="editorial-method"><h2>{t.methodTitle}</h2><p>{t.method}</p><h2>{t.nextTitle}</h2><p>{t.next}</p><a href={contentPath(language, "/guides")}>{t.guides} →</a></aside><Schema value={{ "@context": "https://schema.org", "@type": "CollectionPage", name: t.reports, description: t.reportIntro, inLanguage: language, url: `${origin}${contentPath(language, "/community-reports")}`, mainEntity: { "@type": "ItemList", itemListElement: communityReports.map((report, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "CreativeWork", name: report.translations[language].title, url: report.url, author: { "@type": "Person", name: report.author }, datePublished: report.publishedAt } })) } }} /></Shell>;
}
