import { FaqPage } from "@/components/faq-page";
import { contentMetadata } from "@/lib/editorial";
import { copy } from "@/lib/i18n";
export const dynamic = "force-dynamic";
export function generateMetadata() { return contentMetadata("en", "/faq", copy.en.faqTitle, copy.en.faqDescription); }
export default function Page() { return <FaqPage language="en" />; }
