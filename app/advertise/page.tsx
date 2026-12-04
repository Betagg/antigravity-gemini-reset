import { SponsorLanding } from "@/components/sponsor-landing";
export const dynamic = "force-dynamic";
export const metadata = { title: "Advertise · Antigravity Reset", referrer: "same-origin", robots: { index: false, follow: true } };
export default async function Page({ searchParams }: { searchParams: Promise<{ session_id?: string; view?: string; checkout?: string; canceled?: string }> }) {
  const query = await searchParams;
  return <SponsorLanding language="en" sessionId={query.session_id} report={query.view === "report"} checkout={query.checkout} canceled={query.canceled} />;
}
