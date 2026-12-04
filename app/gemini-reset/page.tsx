import { GuideArticle } from "@/components/editorial-pages";
import { guideMetadata } from "@/lib/editorial";
import { geminiResetSlug } from "@/lib/guide-paths.mjs";

export const dynamic = "force-dynamic";
export const metadata = guideMetadata("en", geminiResetSlug);

export default function Page() {
  return <GuideArticle language="en" slug={geminiResetSlug} />;
}
