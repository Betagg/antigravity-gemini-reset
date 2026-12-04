import { GuideArticle } from "@/components/editorial-pages";
import { guideMetadata } from "@/lib/editorial";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) { return guideMetadata("en", (await params).slug); }
export default async function Page({ params }: { params: Promise<{ slug: string }> }) { const p = await params; const language = "en"; return <GuideArticle language={language} slug={p.slug} />; }
