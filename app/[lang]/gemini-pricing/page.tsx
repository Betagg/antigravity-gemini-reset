import { GeminiPricingPage, pricingMetadata } from "@/components/gemini-pricing-page";
import { validLanguage } from "@/lib/editorial";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) { return pricingMetadata(validLanguage((await params).lang)); }
export default async function Page({ params }: { params: Promise<{ lang: string }> }) { return <GeminiPricingPage language={validLanguage((await params).lang)} />; }
