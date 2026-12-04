"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Language } from "@/lib/i18n";
import styles from "./advertise-link.module.css";
import { SponsorOffer } from "./sponsor-offer";

const labels: Record<Language, string> = {
  ar: "أعلن هنا",
  en: "Advertise here",
  "zh-CN": "在此投放广告",
  "zh-TW": "在此投放廣告",
  es: "Anúnciate aquí",
  ja: "ここに広告を掲載",
  ko: "여기에 광고하기",
};

export function AdvertiseLink({ language, compact = false, placement = "footer" }: {
  language: Language; compact?: boolean; placement?: string;
}) {
  const title = labels[language];
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [available, setAvailable] = useState<number>();

  useEffect(() => {
    if (!open) return;
    dialog.current?.showModal();
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/sponsors?inventory=1", { signal: controller.signal });
        if (!response.ok) return;
        const inventory = await response.json() as { available: number } | null;
        if (!controller.signal.aborted && inventory) setAvailable(inventory.available);
      } catch { /* Checkout still checks live inventory on submission. */ }
    })();
    return () => controller.abort();
  }, [open]);

  return <>
    <a href={language === "en" ? "/advertise" : `/${language}/advertise`}
      className={compact ? styles.card : undefined} aria-haspopup="dialog" aria-controls={open ? id : undefined}
      data-analytics-event="advertise_open" data-placement={placement}
      onClick={event => {
        if (typeof HTMLDialogElement === "undefined" || !HTMLDialogElement.prototype.showModal ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        setAvailable(undefined);
        setOpen(true);
      }}>
      {compact ? <><span className={styles.plus} aria-hidden="true">+</span><strong>{title}</strong></> : title}
    </a>
    {open && createPortal(
      <dialog ref={dialog} id={id} aria-labelledby={id + "-title"} className={styles.dialog}
        onClose={() => setOpen(false)}
        onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
        <SponsorOffer language={language} available={available} titleId={id + "-title"}
          onClose={() => dialog.current?.close()} />
      </dialog>,
      document.body,
    )}
  </>;
}
