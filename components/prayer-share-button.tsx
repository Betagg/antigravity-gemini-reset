"use client";

import { useRef } from "react";
import { Sparkles } from "lucide-react";
import messages from "@/content/prayer-messages.json";
import thanks from "@/content/prayer-thanks.json";
import { prayerSharePhase, prayerShareUrl } from "@/lib/prayer-share.mjs";
import { sharePortrait } from "@/lib/branding";
import type { Language } from "@/lib/i18n";

const labels: Record<Language, [string, string]> = {
  ar: ["شارك تمنّيك", "حرّر مسودة المنشور على X"],
  en: ["Share prayer", "Open an editable prayer draft on X"],
  "zh-CN": ["分享祈祷", "前往 X 编辑祈祷草稿"],
  "zh-TW": ["分享祈禱", "前往 X 編輯祈禱草稿"],
  es: ["Compartir", "Abrir un borrador de oración editable en X"],
  ja: ["祈りをシェア", "X で祈りの下書きを編集"],
  ko: ["기도 공유", "X에서 기도 초안 편집"],
};

export function PrayerShareButton({ language, announcedAt, riding = false, compact = false }: { language: Language; announcedAt: string; riding?: boolean; compact?: boolean }) {
  const last = useRef(-1);

  function share() {
    const phase = prayerSharePhase(announcedAt);
    const choices = (phase === "thanks" ? thanks : messages)[language];
    let index = Math.floor(Math.random() * choices.length);
    if (index === last.current) index = (index + 1) % choices.length;
    last.current = index;
    // Keep opening within the activation gesture so mobile popup rules work.
    window.open(prayerShareUrl(choices[index]), "_blank", "noopener,noreferrer");
  }

  return <button type="button" className={compact ? "prayer-share-avatar prayer-share-compact" : "prayer-share-avatar"} data-prayer-share data-analytics-event="share_click" data-placement={compact ? "compact" : "prayer"}
    aria-label={compact ? labels[language][0] : `${labels[language][0]} · Varun Mohan`} title={labels[language][1]}
    onClick={share}>
    {compact ? <svg className="share-whip" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path className="share-whip-lash" d="M15.2 22.2c5.5 2.5 13.5 1.5 14.3-5.1.6-5.4-3.8-9.4-8.9-8.5-3.8.7-5.7 4.8-2.8 7.2 2.2 1.8 5.2.9 6-1.1" strokeWidth="1.55" />
      <path d="m7.7 28.6 7.4-8.1 2.4 2.1-7.4 8.2c-.6.5-2.9-1.6-2.4-2.2Z" strokeWidth="1.7" />
      <path d="m11.1 26 2.3 2M13.3 23.7l2.3 2" strokeWidth="1" />
      <path className="share-whip-ticks" d="m26.6 4.1 1.1-2M31.1 7.2l2.3-.6" strokeWidth="1.25" />
      <path className="share-whip-crack" d="m29 4 1-3m3 6 3-1m-4-1 2-2" strokeWidth="1.6" />
    </svg> : <><span className="share-avatar-disc">
      <span className="share-avatar-crop">
        <img src={sharePortrait} width={64} height={64} alt="" draggable={false} fetchPriority="low" decoding="async" />
        {riding && <img className="share-avatar-grin" src="/images/share-avatar-grin.webp" width={64} height={64} alt="" draggable={false} fetchPriority="low" decoding="async" />}
      </span>
      <Sparkles className="share-avatar-sparkles" size={23} aria-hidden="true" />
    </span>
    <span className="share-avatar-label">{labels[language][0]} <span aria-hidden="true">↗</span></span></>}
  </button>;
}
