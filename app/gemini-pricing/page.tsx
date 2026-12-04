import { GeminiPricingPage, pricingMetadata } from "@/components/gemini-pricing-page";
export const dynamic = "force-dynamic";
export const metadata = pricingMetadata("en");
export default function Page() { return <GeminiPricingPage language="en" />; }
