import { SponsorLanding } from "@/components/sponsor-landing";
import { validLanguage } from "@/lib/editorial";
export const dynamic = "force-dynamic";
export const metadata = { title: "Advertise · Antigravity Reset", referrer: "same-origin", robots: { index: false, follow: true } };
export default async function Page({ params, searchParams }: { params: Promise<{ lang: string }>; searchParams: Promise<{ session_id?: string; view?: string; checkout?: string; canceled?: string }> }) {
  const query = await searchParams;
  return <SponsorLanding language={validLanguage((await params).lang)} sessionId={query.session_id} report={query.view === "report"} checkout={query.checkout} canceled={query.canceled} />;
}
