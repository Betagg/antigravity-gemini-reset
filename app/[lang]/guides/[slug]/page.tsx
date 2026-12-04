import { GuideArticle } from "@/components/editorial-pages";
import { guideMetadata, validLanguage } from "@/lib/editorial";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ lang: string; slug: string }> }) { const p = await params; return guideMetadata(validLanguage(p.lang), p.slug); }
export default async function Page({ params }: { params: Promise<{ lang: string; slug: string }> }) { const p = await params; const language = validLanguage(p.lang); return <GuideArticle language={language} slug={p.slug} />; }
