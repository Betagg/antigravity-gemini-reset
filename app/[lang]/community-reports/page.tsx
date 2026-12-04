import { ReportsPage } from "@/components/editorial-pages";
import { contentMetadata, editorial, validLanguage } from "@/lib/editorial";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ lang: string;  }> }) { const p = await params; const language = validLanguage(p.lang); const t = editorial[language].ui; return contentMetadata(language, "/community-reports", t.reports, t.reportIntro); }
export default async function Page({ params }: { params: Promise<{ lang: string;  }> }) { const p = await params; const language = validLanguage(p.lang); return <ReportsPage language={language} />; }
