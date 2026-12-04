import { ReportsPage } from "@/components/editorial-pages";
import { contentMetadata, editorial } from "@/lib/editorial";
export const dynamic = "force-dynamic";
export async function generateMetadata() { const language = "en"; const t = editorial[language].ui; return contentMetadata(language, "/community-reports", t.reports, t.reportIntro); }
export default async function Page() { const language = "en"; return <ReportsPage language={language} />; }
