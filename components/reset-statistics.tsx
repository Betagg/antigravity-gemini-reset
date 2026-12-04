import { useEffect, useId, useState } from "react";
import type { Language } from "@/lib/i18n";
import type { ResetEvent } from "@/lib/events";
import { resetStatistics } from "@/lib/reset-statistics.mjs";

const labels: Record<Language, [string, string, string, string, string]> = {
  ar: ["عمليات إعادة الضبط", "متوسط الفاصل", "آخر فاصل", " يوم", "الفواصل محسوبة من الإعلانات المسجّلة. يختلف نطاق النماذج بين إعلان وآخر. آخر فاصل هو المدة بين أحدث إعلانين."],
  en: ["Recorded resets", "Avg. reset interval", "Last interval", "d", "Based on recorded announcements; model coverage varies. Last interval is the elapsed time between the two most recent recorded resets."],
  "zh-CN": ["重置次数", "平均重置间隔", "上次间隔", "天", "根据已记录的公告计算，各次适用模型不同。上次间隔是最近两次已记录重置之间的时间。"],
  "zh-TW": ["重置次數", "平均重置間隔", "上次間隔", "天", "依已記錄的公告計算，各次適用模型不同。上次間隔是最近兩次已記錄重置之間的時間。"],
  es: ["Reinicios registrados", "Intervalo medio", "Último intervalo", "d", "Según los anuncios registrados; los modelos incluidos varían. El último intervalo es el tiempo entre los dos reinicios registrados más recientes."],
  ja: ["リセット回数", "平均リセット間隔", "前回の間隔", "日", "記録済みの告知に基づき、対象モデルは告知ごとに異なります。前回の間隔は、直近2回の記録済みリセットの間の時間です。"],
  ko: ["기록된 초기화", "평균 초기화 간격", "최근 간격", "일", "기록된 공지 기준이며 적용 모델은 다릅니다. 최근 간격은 기록된 최근 두 초기화 사이의 시간입니다."],
};

const previousResetLabels: Record<Language, string> = {
  ar: "إعادة الضبط السابقة",
  en: "Previous reset",
  "zh-CN": "前一次重置",
  "zh-TW": "前一次重置",
  es: "Reinicio anterior",
  ja: "一つ前のリセット",
  ko: "이전 초기화",
};

export function ResetStatistics({ events, now, language, formatDate }: {
  events: ResetEvent[]; now: number; language: Language; formatDate: (value: string) => string;
}) {
  const stats = resetStatistics(events, now), t = labels[language];
  const tooltipId = useId();
  const [intervalPreview, setIntervalPreview] = useState<"above" | "below" | null>(null);
  useEffect(() => {
    if (!intervalPreview) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape") setIntervalPreview(null);
    }
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [intervalPreview]);
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  const duration = (days: number | null) => days === null ? "—" : `${number.format(days)}${t[3]}`;
  const previousReset = stats.previousResetTime === null ? null : new Date(stats.previousResetTime).toISOString();
  const openInterval = (card: HTMLElement) => setIntervalPreview(card.getBoundingClientRect().top < 110 ? "below" : "above");
  return <dl className="reset-statistics" aria-label={t[4]} title={t[4]}>
    <div className={previousReset ? "reset-stat-card reset-stat-interval" : "reset-stat-card"} tabIndex={previousReset ? 0 : undefined} title={previousReset ? "" : undefined}
      aria-describedby={previousReset && intervalPreview ? tooltipId : undefined}
      onPointerEnter={event => { if (previousReset && event.pointerType === "mouse") openInterval(event.currentTarget); }}
      onPointerLeave={event => { if (!event.currentTarget.matches(":focus-visible")) setIntervalPreview(null); }}
      onFocus={event => { if (previousReset) openInterval(event.currentTarget); }}
      onBlur={() => setIntervalPreview(null)}>
      <dt>{t[2]}</dt><dd>{duration(stats.lastIntervalDays)}</dd>
      {previousReset && intervalPreview && <dd className="reset-stat-interval-tooltip" id={tooltipId} role="tooltip" data-side={intervalPreview}>
        <span>{previousResetLabels[language]}</span><time dateTime={previousReset}>{formatDate(previousReset)}</time>
      </dd>}
    </div>
    <div className="reset-stat-card"><dt>{t[1]}</dt><dd>{duration(stats.averageDays)}</dd></div>
    <div className="reset-stat-card"><dt>{t[0]}</dt><dd>{new Intl.NumberFormat(language).format(stats.count)}</dd></div>
  </dl>;
}
