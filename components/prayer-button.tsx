"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LogoShower } from "@/components/logo-shower";
import { CountryFlagBurst, type FlagBurst } from "@/components/country-flag-burst";
import { countryFlagSrc, normalizeCountry } from "@/lib/prayer-country.mjs";
import type { Language } from "@/lib/i18n";
import { PrayerCountries, validCountries, type PrayerCountry } from "@/components/prayer-countries";
import messages from "@/content/prayer-messages.json";
import thanks from "@/content/prayer-thanks.json";
import { prayerSharePhase, prayerShareUrl } from "@/lib/prayer-share.mjs";
import { trackEvent } from "@/lib/analytics";
import { usePrayerActivity } from "@/components/use-prayer-activity";
import { PrayerWakeDialog, type PrayerShareDraft } from "@/components/prayer-wake-dialog";

const labels = {
  ar: ["تمنَّ إعادة الضبط", "من التمنّيات منذ آخر إعادة ضبط", "افتح مسودة منشور طريف على X", "تعذّر تحديث العدّاد. حاول مرة أخرى.", "تجدّدت الحصة! بدأت جولة جديدة.", "تضغط بسرعة كبيرة. حاول بعد قليل."],
  en: ["Pray for a reset", "prayers since reset", "Opens a playful draft on X", "Could not update the count. Try again.", "A new reset arrived! Pray again for this round.", "Please slow down and try again shortly."],
  "zh-CN": ["祈祷重置", "次祈祷 · 自上次重置", "生成趣味推文，前往 X 编辑发送", "计数暂时不可用，请稍后再试", "新的重置已到来！本轮重新祈祷吧", "点击太快啦，请稍后再试。"],
  "zh-TW": ["祈禱重置", "次祈禱 · 自上次重置", "產生趣味貼文，前往 X 編輯發送", "計數暫時無法使用，請稍後再試", "新的重置已到來！本輪重新祈禱吧", "點擊太快了，請稍後再試。"],
  es: ["Pedir un reinicio", "oraciones desde el último reinicio", "Abre un borrador divertido en X", "No se pudo actualizar. Inténtalo de nuevo.", "¡Nuevo reinicio! Empieza otra ronda.", "Vas demasiado rápido. Inténtalo de nuevo en un momento."],
  ja: ["リセットを祈る", "回の祈り · 前回のリセット以降", "X で楽しい投稿の下書きを開く", "回数を更新できません。再試行してください。", "新しいリセットです！もう一度祈りましょう。", "少し間を空けてから、もう一度お試しください。"],
  ko: ["초기화를 기도하기", "번의 기도 · 마지막 초기화 이후", "X에서 재미있는 게시물 초안 열기", "횟수를 업데이트하지 못했습니다. 다시 시도하세요.", "새 초기화가 도착했어요! 다시 기도해 주세요.", "너무 빠릅니다. 잠시 후 다시 시도해 주세요."],
};

const thanksLabels: Record<Language, string> = {
  ar: "شكرًا على إعادة الضبط",
  en: "Thanks for the reset",
  "zh-CN": "感谢重置",
  "zh-TW": "感謝重置",
  es: "Gracias por el reinicio",
  ja: "リセットに感謝",
  ko: "초기화에 감사해요",
};

const countNotes: Record<Language, string> = {
  ar: "يتجدّد هذا العدّاد عند تسجيل إعادة ضبط جديدة.",
  en: "Counts prayers, not people. One visitor can pray multiple times.",
  "zh-CN": "统计祈祷次数，不是人数；同一个人可以多次祈祷。",
  "zh-TW": "統計祈禱次數，不是人數；同一個人可以多次祈禱。",
  es: "Cuenta oraciones, no personas. Una misma persona puede orar varias veces.",
  ja: "人数ではなく祈りの回数です。同じ人が何度でも祈れます。",
  ko: "인원수가 아닌 기도 횟수입니다. 한 사람이 여러 번 기도할 수 있습니다.",
};
type Snapshot = { eventId: string; count: number; countries?: PrayerCountry[]; country?: string | null; visitorCountry?: string | null; dailyUsed: number | null; resetsAt: string; accepted?: boolean; celebrate?: boolean; sharePrayer?: boolean };

export function PrayerButton({ eventId, announcedAt, language, onAccepted }: {
  eventId: string; announcedAt: string; language: Language; onAccepted: () => void;
}) {
  const [stats, setStats] = useState<{ total: number; countries: PrayerCountry[] } | null>(null);
  const [daily, setDaily] = useState<{ used: number | null; resetsAt: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [visitorCountry, setVisitorCountry] = useState<string | null>(null);
  const [phase, setPhase] = useState<"thanks" | "request">("request");
  const [error, setError] = useState("");
  const [shareDraft, setShareDraft] = useState<PrayerShareDraft | null>(null);
  const [burst, setBurst] = useState(0);
  const [flagBurst, setFlagBurst] = useState<FlagBurst | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const flagSequence = useRef(0);
  const queue = useRef({ busy: false, pending: [] as boolean[], requestId: null as string | null });
  const ownPrayers = useRef(new Set<string>());
  const activeEvent = useRef<string | null>(eventId);
  const t = labels[language];
  const total = stats?.total ?? null;
  useEffect(() => {
    const updatePhase = () => setPhase(prayerSharePhase(announcedAt));
    updatePhase();
    const timer = setInterval(updatePhase, 1000);
    window.addEventListener("focus", updatePhase);
    return () => { clearInterval(timer); window.removeEventListener("focus", updatePhase); };
  }, [announcedAt]);
  useEffect(() => {
    if (!visitorCountry) return;
    const image = new Image();
    image.src = countryFlagSrc(visitorCountry);
  }, [visitorCountry]);
  const showFlag = useCallback((country: string, remote = false) => {
    const code = normalizeCountry(country), rect = button.current?.getBoundingClientRect();
    if (!code || !rect) return;
    const offscreen = rect.bottom < 50 || rect.top > window.innerHeight - 30;
    setFlagBurst({ id: ++flagSequence.current, country: code, remote,
      x: remote && offscreen ? window.innerWidth - 55 : Math.max(40, Math.min(window.innerWidth - 40, rect.left + rect.width / 2)),
      y: remote && offscreen ? window.innerHeight - 55 : Math.max(80, Math.min(window.innerHeight - 30, rect.top + rect.height / 2)),
    });
  }, []);
  const showRemoteFlag = useCallback((country: string) => {
    if (activeEvent.current === eventId) showFlag(country, true);
  }, [eventId, showFlag]);
  usePrayerActivity(eventId, ownPrayers, showRemoteFlag);
  const [eventSeen, setEventSeen] = useState(eventId);
  if (eventSeen !== eventId) {
    setEventSeen(eventId); setStats(null); setError(""); setFlagBurst(null); setShareDraft(null);
  }
  function update(data: Snapshot) {
    if (activeEvent.current !== eventId) return;
    if ("visitorCountry" in data) setVisitorCountry(normalizeCountry(data.visitorCountry));
    else if (normalizeCountry(data.country)) setVisitorCountry(normalizeCountry(data.country));
    if (data.eventId === eventId && Number.isSafeInteger(data.count)) {
      setStats(previous => previous && previous.total > data.count ? previous : { total: data.count, countries: validCountries(data.countries) });
    }
    if (typeof data.resetsAt === "string" && (data.dailyUsed === null || Number.isSafeInteger(data.dailyUsed))) {
      setDaily(previous => previous?.resetsAt === data.resetsAt && previous.used !== null && data.dailyUsed !== null
        ? { used: Math.max(previous.used, data.dailyUsed), resetsAt: data.resetsAt }
        : previous && previous.resetsAt > data.resetsAt ? previous : { used: data.dailyUsed, resetsAt: data.resetsAt });
    }
  }
  useEffect(() => {
    activeEvent.current = eventId;
    const currentQueue = { busy: false, pending: [] as boolean[], requestId: null as string | null };
    queue.current = currentQueue;
    setBusy(false);
    let cancelled = false;
    let refreshing = false;
    const controller = new AbortController();
    async function refresh() {
      if (refreshing) return;
      refreshing = true;
      try {
        const r = await fetch("/api/prayers", { cache: "no-store", signal: controller.signal });
        if (r.ok && !cancelled) update(await r.json());
      } catch { /* Keep the last confirmed count on a transient failure. */ }
      finally { refreshing = false; }
    }
    void refresh();
    const timer = setInterval(() => { if (!document.hidden) void refresh(); }, 15000);
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => { activeEvent.current = null; currentQueue.pending.length = 0; cancelled = true; controller.abort(); clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("focus", onVisible); };
    // Each round owns its refresh callback; an old round cannot overwrite the new one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);
  async function pray() {
    if (!daily) return;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      navigator.vibrate?.(12);
    }
    const currentQueue = queue.current;
    // Local feedback follows the click, independently of the server queue.
    if (visitorCountry) showFlag(visitorCountry);
    currentQueue.pending.push(Boolean(visitorCountry));
    if (currentQueue.busy) return;
    currentQueue.busy = true;
    setBusy(true); setError("");
    while (currentQueue.pending.length > 0 && activeEvent.current === eventId) {
      const flagShown = currentQueue.pending.shift()!;
      const id = currentQueue.requestId ?? crypto.randomUUID(); currentQueue.requestId = id;
      // Register before POST so a fast activity poll cannot echo our own click.
      ownPrayers.current.add(id);
      if (ownPrayers.current.size > 256) ownPrayers.current.delete(ownPrayers.current.values().next().value!);
      try {
        const response = await fetch("/api/prayers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, eventId }), signal: AbortSignal.timeout(15000) });
        if (response.status === 409) { currentQueue.requestId = null; currentQueue.pending.length = 0; if (activeEvent.current === eventId) setError(t[4]); break; }
        if (response.status === 429) { currentQueue.pending.length = 0; if (activeEvent.current === eventId) setError(t[5]); break; }
        if (!response.ok) throw new Error("unavailable");
        const data: Snapshot = await response.json();
        currentQueue.requestId = null;
        update(data);
        if (activeEvent.current === eventId && data.eventId === eventId && data.accepted) {
          trackEvent("prayer_accepted");
          onAccepted();
          // Unknown locations can fall back to the confirmed response, once.
          if (!flagShown && data.country) showFlag(data.country);
          if (data.celebrate) setBurst(value => value + 1);
          if (data.sharePrayer) {
            const phase = prayerSharePhase(announcedAt);
            const choices = (phase === "thanks" ? thanks : messages)[language];
            const url = prayerShareUrl(choices[Math.floor(Math.random() * choices.length)]);
            setShareDraft({ url, phase });
          }
        }
      } catch {
        currentQueue.pending.length = 0;
        if (activeEvent.current === eventId) setError(t[3]);
        break;
      }
    }
    currentQueue.busy = false;
    if (queue.current === currentQueue) setBusy(false);
  }
  return <div className="prayer-section">
    <button ref={button} type="button" className="prayer-button" onClick={pray} disabled={!daily} aria-busy={busy}>
      <span className="prayer-button-content">
        <span aria-hidden="true">🙏</span>
        {phase === "thanks" ? thanksLabels[language] : t[0]}
      </span>
    </button>
    <p className="prayer-count" title={countNotes[language]}><strong>{total === null ? "—" : new Intl.NumberFormat(language).format(total)}</strong> {t[1]}</p>
    {total !== null && <PrayerCountries key={eventId} countries={stats?.countries ?? []} total={total} language={language} />}
    {error && <p className="prayer-error" role="status">{error}</p>}
    <PrayerWakeDialog draft={shareDraft} language={language} onDismiss={() => setShareDraft(null)} />
    <LogoShower burst={burst} />
    <CountryFlagBurst burst={flagBurst} />
  </div>;
}
