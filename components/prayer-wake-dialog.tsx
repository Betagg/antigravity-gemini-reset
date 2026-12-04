"use client";

import { useEffect, useId, useRef } from "react";
import { Sparkles, X } from "lucide-react";
import { sharePortrait } from "@/lib/branding";
import { copy, type Language } from "@/lib/i18n";
import { prayerWakeCopy } from "@/content/prayer-wake-copy";

export type PrayerShareDraft = { url: string; phase: "thanks" | "request" };

export function PrayerWakeDialog({ draft, language, onDismiss }: { draft: PrayerShareDraft | null; language: Language; onDismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), id = useId(), t = prayerWakeCopy[language];
  useEffect(() => {
    if (draft && !dialog.current?.open) dialog.current?.showModal();
    if (!draft && dialog.current?.open) dialog.current.close();
  }, [draft]);

  return <dialog ref={dialog} className="prayer-sync-dialog wake-varun-dialog" data-testid="prayer-wake-dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-body`} onClose={onDismiss}>
    <button type="button" className="wake-varun-close" aria-label={copy[language].close} title={copy[language].close} onClick={() => dialog.current?.close()}><X size={19} aria-hidden="true" /></button>
    <div className="wake-varun-avatar" aria-hidden="true">
      {draft && <img src={sharePortrait} width={112} height={112} alt="" draggable={false} decoding="async" />}
      <Sparkles className="wake-varun-sparkle sparkle-one" size={25} />
      <Sparkles className="wake-varun-sparkle sparkle-two" size={16} />
    </div>
    <h2 id={`${id}-title`}>{t.title}</h2>
    <p className="wake-varun-body" id={`${id}-body`}>{draft?.phase === "thanks" ? t.thanks : t.request}</p>
    <div className="wake-varun-actions">
      <button type="button" className="wake-varun-skip" autoFocus onClick={() => dialog.current?.close()}>{t.cancel}</button>
      {draft && <a className="wake-varun-confirm" data-analytics-event="share_click" data-placement="prayer_dialog" href={draft.url} target="_blank" rel="noopener noreferrer" onClick={() => dialog.current?.close()}>{t.confirm}</a>}
    </div>
  </dialog>;
}
