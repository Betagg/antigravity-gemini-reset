import { readFileSync, writeFileSync } from "node:fs";
import { guidePath } from "../lib/guide-paths.mjs";
const editorial = JSON.parse(readFileSync(new URL("../content/editorial.json", import.meta.url), "utf8"));
const dates = JSON.parse(readFileSync(new URL("../content/editorial-dates.json", import.meta.url), "utf8"));
const prices = JSON.parse(readFileSync(new URL("../content/gemini-prices.json", import.meta.url), "utf8"));
const rates = JSON.parse(readFileSync(new URL("../content/subscription-exchange-rates.json", import.meta.url), "utf8"));
const origin = "https://reset.example";
const locales = Object.keys(editorial);
const guides = new Map(editorial.en.guides.map(guide => [guidePath(guide.slug), guide.slug]));
const paths = ["", "/faq", "/guides", ...guides.keys(), "/community-reports", "/gemini-pricing"];
const location = (lang, path) => `${origin}${lang === "en" ? "" : `/${lang}`}${path || (lang === "en" ? "/" : "")}`;
// Dates describe maintained content, never the time this script runs. The live
// homepage is omitted because a build cannot track later database updates.
const guideReviews = editorial.en.guides.map(guide => dates.guides[guide.slug]?.reviewed ?? dates.reviewedAt);
const lastModified = path => {
  if (path === "/faq") return dates.faqModifiedAt;
  if (path === "/guides") return [...guideReviews].sort().at(-1);
  if (guides.has(path)) return dates.guides[guides.get(path)]?.reviewed ?? dates.reviewedAt;
  if (path === "/community-reports") return dates.reportsReviewedAt;
  if (path === "/gemini-pricing") return [prices.checkedAt.slice(0, 10), rates.updatedAt.slice(0, 10)].sort().at(-1);
  return null;
};
const entries = paths.flatMap(path => {
  const modified = lastModified(path);
  if (modified && (!/^\d{4}-\d{2}-\d{2}$/.test(modified) || new Date(modified).toISOString().slice(0, 10) !== modified)) {
    throw new Error(`Invalid content modification date for ${path}`);
  }
  return locales.map(lang => `  <url>\n    <loc>${location(lang, path)}</loc>\n${modified ? `    <lastmod>${modified}</lastmod>\n` : ""}${locales.map(alternate => `    <xhtml:link rel="alternate" hreflang="${alternate}" href="${location(alternate, path)}" />`).join("\n")}\n    <xhtml:link rel="alternate" hreflang="x-default" href="${location("en", path)}" />\n  </url>`);
});
writeFileSync(new URL("../public/sitemap.xml", import.meta.url), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join("\n")}\n</urlset>\n`);
console.log(`Sitemap: ${entries.length} canonical URLs, ${locales.length} languages.`);
