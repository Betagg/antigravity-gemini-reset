"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { ResetEvent } from "@/lib/events";
import type { Language } from "@/lib/i18n";
import styles from "./reset-scope.module.css";

const labels: Record<Language, [string, string, string, string, string, string, string]> = {
  ar: ["نطاق إعادة الضبط", "النماذج المشمولة", "المستخدمون المشمولون", "جميع النماذج", "جميع المستخدمين", "المستخدمون المشتركون", "لم يحدّده الإعلان"],
  en: ["This reset covers", "Models reset", "Applies to", "All models", "All users", "Paid users", "Not specified in the announcement"],
  "zh-CN": ["本次重置对象", "重置模型", "适用用户", "全部模型", "所有用户", "付费用户", "公告未明确说明"],
  "zh-TW": ["本次重置對象", "重置模型", "適用使用者", "全部模型", "所有使用者", "付費使用者", "公告未明確說明"],
  es: ["Alcance de este reinicio", "Modelos reiniciados", "Se aplica a", "Todos los modelos", "Todos los usuarios", "Usuarios de pago", "No especificado en el anuncio"],
  ja: ["今回のリセット対象", "対象モデル", "対象ユーザー", "すべてのモデル", "すべてのユーザー", "有料ユーザー", "告知に明記なし"],
  ko: ["이번 초기화 대상", "초기화 모델", "대상 사용자", "모든 모델", "모든 사용자", "유료 사용자", "공지에 명시되지 않음"],
};

export function ResetScope({ event, language, children }: { event: ResetEvent; language: Language; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const tooltipId = useId();
  const t = labels[language];
  // Only inspect sentences announcing a reset: model access changes elsewhere
  // in the same post must not narrow or broaden the reset's audience.
  const resetText = event.text.split(/\n+|(?<=[.!?])\s+/)
    .filter(sentence => /\breset(?:s|ting)?\b/i.test(sentence)).join(" ");
  const models = /\b(?:all models|every model)\b/i.test(resetText)
    ? t[3] : event.models.length ? event.models.join(" · ") : t[6];
  const users = /\ball paid(?:\s+(?:users|plans|accounts|subscribers))?\b/i.test(resetText)
    ? t[5] : /\b(?:everyone|everybody|all (?:of )?(?:our |the )?(?:users|accounts))\b/i.test(resetText) ? t[4] : t[6];

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("keydown", dismiss);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", dismiss);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);

  return <div ref={root} className={styles.root}
    onPointerEnter={event => { if (event.pointerType === "mouse") setOpen(true); }}
    onPointerLeave={() => { if (!root.current?.contains(document.activeElement)) setOpen(false); }}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <button type="button" className={styles.trigger} aria-label={t[0]} aria-expanded={open}
      aria-describedby={open ? tooltipId : undefined}
      onFocus={event => { if (event.currentTarget.matches(":focus-visible")) setOpen(true); }}
      onClick={() => setOpen(true)}>{children}</button>
    {open && <div className={styles.tooltip} id={tooltipId} role="tooltip">
      <dl className={styles.details}>
        <dt>{t[1]}:</dt><dd>{models}</dd>
        <dt>{t[2]}:</dt><dd>{users}</dd>
      </dl>
    </div>}
  </div>;
}
