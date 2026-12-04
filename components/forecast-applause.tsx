"use client";

import { useEffect, useRef, useState } from "react";
import type { Language } from "@/lib/i18n";

const labels: Record<Language, [string, string, string, string]> = {
  ar: ["صفّق لهذا التوقّع", "تعذّر تسجيل التصفيق", "أعد المحاولة", "بلغت الحدّ الأقصى للتصفيق"],
  en: ["Applaud this prediction", "Applause unavailable", "Retry", "Clap limit reached"],
  es: ["Aplaudir este pronóstico", "Aplausos no disponibles", "Reintentar", "Límite de aplausos alcanzado"],
  "zh-CN": ["为这次预测鼓掌", "鼓掌暂时不可用", "重试", "已达到鼓掌上限"],
  "zh-TW": ["為這次預測鼓掌", "暫時無法鼓掌", "重試", "已達鼓掌上限"],
  ja: ["この予測に拍手", "拍手を利用できません", "再試行", "拍手の上限に達しました"],
  ko: ["이 예측에 박수 보내기", "박수를 보낼 수 없습니다", "다시 시도", "박수 한도에 도달했습니다"],
};
const endpoint = "/api/forecast-applause";
type Reaction = { count: number; browserCount: number; limit: number };

async function readReaction(response: Response): Promise<Reaction> {
  if (!response.ok) throw new Error("Applause unavailable");
  return response.json() as Promise<Reaction>;
}

export function ForecastApplause({ eventId, language, visible }: { eventId: string; language: Language; visible: boolean }) {
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const [pending, setPending] = useState(0);
  const [failed, setFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [feedback, setFeedback] = useState(0);
  const current = useRef<Reaction | null>(null);
  const queued = useRef<string[]>([]);
  const writing = useRef(false);
  const [label, error, retryLabel, limitLabel] = labels[language];
  const url = `${endpoint}?eventId=${encodeURIComponent(eventId)}`;

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(0), 720);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  useEffect(() => {
    if (!visible || current.current) return;
    const controller = new AbortController();
    setFailed(false);
    fetch(url, { cache: "no-store", signal: controller.signal })
      .then(readReaction)
      .then(value => {
        if (controller.signal.aborted) return;
        current.current = value;
        setReaction(value);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [loadAttempt, url, visible]);

  async function savePending() {
    if (writing.current) return;
    writing.current = true;
    setFailed(false);
    try {
      while (queued.current.length) {
        const value = await readReaction(await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventId, requestId: queued.current[0] }),
          signal: AbortSignal.timeout(15000),
        }));
        queued.current.shift();
        current.current = value;
        if (value.browserCount >= value.limit) queued.current.length = 0;
        setReaction(value);
        setPending(queued.current.length);
      }
    } catch {
      setFailed(true);
    } finally {
      writing.current = false;
    }
  }

  function clap() {
    const value = current.current;
    if (!value || value.browserCount + queued.current.length >= value.limit) return;
    queued.current.push(crypto.randomUUID());
    setFeedback(value => value + 1);
    setPending(queued.current.length);
    void savePending();
  }

  function retry() {
    if (queued.current.length) void savePending();
    else setLoadAttempt(value => value + 1);
  }

  const atLimit = !!reaction && reaction.browserCount + pending >= reaction.limit;
  const count = reaction ? new Intl.NumberFormat(language).format(reaction.count + (failed ? 0 : pending)) : "–";
  return <span className="forecast-applause">
    <button type="button" className="forecast-applause-button" aria-label={`${atLimit ? limitLabel : label} · ${count}`} title={atLimit ? limitLabel : label}
      data-clapped={Boolean(reaction?.browserCount || pending)} aria-busy={pending > 0 && !failed} disabled={!reaction || atLimit} onClick={clap}>
      <span key={`icon-${feedback}`} className="forecast-applause-icon" data-animate={feedback > 0} aria-hidden="true">👏</span>
      <span className="forecast-applause-count" aria-live="polite"><span key={`count-${feedback}`} className="forecast-applause-value" data-animate={feedback > 0}>{count}</span></span>
      {feedback > 0 && <span key={`feedback-${feedback}`} className="forecast-applause-feedback" aria-hidden="true">
        <span className="forecast-applause-ring" />
        <span className="forecast-applause-increment">+1</span>
      </span>}
    </button>
    {failed && <span className="forecast-applause-error" role="status">{error} <button type="button" onClick={retry}>{retryLabel}</button></span>}
  </span>;
}
