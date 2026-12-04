import { notFound } from "next/navigation";
import TrackerPage from "@/components/tracker-page";
import { languages, type Language } from "@/lib/i18n";
import { socialMetadata } from "@/lib/social";
import { homeLanguagePaths } from "@/lib/content-navigation";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!Object.hasOwn(languages, lang)) return {};
  return {
    ...socialMetadata(lang as Language),
    alternates: {
      canonical: lang === "en" ? "/" : `/${lang}`,
      languages: homeLanguagePaths,
    },
  };
}
export default async function LocalizedHome({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!Object.hasOwn(languages, lang)) notFound();
  return <TrackerPage language={lang as Language} />;
}
