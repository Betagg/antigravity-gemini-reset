"use client";

import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import messages from "@/content/prayer-messages.json";
import { prayerShareCopy } from "@/content/prayer-share-copy";
import type { Language } from "@/lib/i18n";

const labels: Record<Language, [string, string, string]> = {
  ar: ["انشر على لوحة المجتمع", "جارٍ النشر…", "تم النشر"],
  en: ["Post a prayer", "Posting…", "Prayer posted"],
  "zh-CN": ["祈祷上墙", "上墙中…", "已上墙"],
  "zh-TW": ["祈禱上牆", "刊登中…", "已上牆"],
  es: ["Publicar oración", "Publicando…", "Publicada"],
  ja: ["祈りを投稿", "投稿中…", "投稿しました"],
  ko: ["기도 올리기", "게시 중…", "게시했어요"],
};

export function PrayerWallButton({ language, onFeedback }: { language: Language; onFeedback: (message: string) => void }) {
  const last = useRef(-1);
  const selection = useRef<{ shareId: string; index: number; language: Language } | null>(null);
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false), [published, setPublished] = useState(false);
  const t = prayerShareCopy[language], copy = labels[language];

  useEffect(() => {
    if (!published) return;
    const timer = setTimeout(() => { setPublished(false); onFeedback(""); }, 4000);
    return () => clearTimeout(timer);
  }, [published, onFeedback]);

  async function publish() {
    if (inFlight.current || published) return;
    inFlight.current = true; setBusy(true); onFeedback("");
    try {
      if (!selection.current || selection.current.language !== language) {
        const choices = messages[language];
        let index = Math.floor(Math.random() * choices.length);
        if (index === last.current) index = (index + 1) % choices.length;
        selection.current = { shareId: crypto.randomUUID(), index, language };
      }
      // Retain the intent ID on failure so retrying a lost response cannot
      // create a duplicate. This explicit action publishes only a site prayer.
      const response = await fetch("/api/site-prayers", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...selection.current, consent: true }), signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) { onFeedback(response.status === 429 ? t.limited : t.error); return; }
      const data = await response.json() as { status?: unknown; id?: unknown };
      if (data.status !== "published" || typeof data.id !== "string") throw Error();
      last.current = selection.current.index; selection.current = null;
      setPublished(true); onFeedback(t.published);
      window.dispatchEvent(new CustomEvent("site-prayer-published", { detail: { id: data.id } }));
    } catch { onFeedback(t.error); }
    finally { inFlight.current = false; setBusy(false); }
  }

  return <button className="prayer-wall-button" type="button" disabled={busy || published} aria-busy={busy} onClick={() => void publish()}>
    {published ? <Check size={18} aria-hidden="true" /> : <span aria-hidden="true">🙏</span>}
    <span>{busy ? copy[1] : published ? copy[2] : copy[0]}</span>
  </button>;
}
