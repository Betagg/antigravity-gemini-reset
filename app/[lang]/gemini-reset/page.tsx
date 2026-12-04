import { GuideArticle } from "@/components/editorial-pages";
import { guideMetadata, validLanguage } from "@/lib/editorial";
import { geminiResetSlug } from "@/lib/guide-paths.mjs";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  return guideMetadata(validLanguage((await params).lang), geminiResetSlug);
}

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const language = validLanguage((await params).lang);
  return <GuideArticle language={language} slug={geminiResetSlug} />;
}
