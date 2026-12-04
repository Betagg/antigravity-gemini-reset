import { FaqPage } from "@/components/faq-page";
import { contentMetadata, validLanguage } from "@/lib/editorial";
import { copy } from "@/lib/i18n";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) { const { lang } = await params; const language = validLanguage(lang); return contentMetadata(language, "/faq", copy[language].faqTitle, copy[language].faqDescription); }
export default async function Page({ params }: { params: Promise<{ lang: string }> }) { const { lang } = await params; return <FaqPage language={validLanguage(lang)} />; }
