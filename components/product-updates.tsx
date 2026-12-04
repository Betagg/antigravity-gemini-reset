"use client";
import { useEffect, useState } from "react";
import { updates } from "@/lib/product-updates";
import { ChevronDown } from "lucide-react";
import type { Language } from "@/lib/i18n";

const labels: Record<Language, [string, string]> = {
  ar: ["تحديثات Antigravity", "عرض الإعلان الرسمي"],
  en: ["Antigravity updates", "Official announcement"],
  "zh-CN": ["Antigravity 产品更新", "查看官方公告"],
  "zh-TW": ["Antigravity 產品更新", "查看官方公告"],
  es: ["Novedades de Antigravity", "Anuncio oficial"],
  ja: ["Antigravity の更新", "公式発表を見る"],
  ko: ["Antigravity 업데이트", "공식 발표 보기"],
};

const reactions: Record<Language, [string, string, string]> = {
  ar: ["تصفيق", "غير واضح", "تعذّر تحميل التفاعلات. حاول مرة أخرى."],
  en: ["Applaud", "Confused", "Could not load reactions. Please try again."],
  "zh-CN": ["鼓掌", "搞不懂", "投票暂不可用，请重试。"],
  "zh-TW": ["鼓掌", "搞不懂", "投票暫時無法使用，請重試。"],
  es: ["Aplaudir", "No entiendo", "No se pudieron cargar las reacciones. Inténtalo de nuevo."],
  ja: ["拍手", "よくわからない", "投票を読み込めませんでした。もう一度お試しください。"],
  ko: ["박수", "잘 모르겠어요", "투표를 불러오지 못했습니다. 다시 시도해 주세요."],
};
type Vote = { applause: number; confused: number; choice: "applause" | "confused" | null };

const archiveLabels: Record<Language, [string, string]> = {
  ar: ["المزيد من التحديثات", "إخفاء التحديثات السابقة"],
  en: ["Show more updates", "Show fewer updates"],
  "zh-CN": ["查看更多更新", "收起更新"],
  "zh-TW": ["查看更多更新", "收起更新"],
  es: ["Ver más novedades", "Ver menos novedades"],
  ja: ["更新をもっと見る", "更新を閉じる"],
  ko: ["업데이트 더 보기", "업데이트 접기"],
};

export function ProductUpdates({ language }: { language: Language }) {
  const [heading, source] = labels[language];
  const [votes, setVotes] = useState<Record<string, Vote>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [showAll, setShowAll] = useState(false);
  async function refresh() {
    try {
      const response = await fetch("/api/product-update-votes", { cache: "no-store" });
      if (!response.ok) throw new Error();
      setVotes(await response.json());
      setError(false);
    } catch { setError(true); }
  }
  useEffect(() => { void refresh(); }, []);
  async function vote(date: string, choice: "applause" | "confused") {
    setBusy(date);
    try {
      const response = await fetch("/api/product-update-votes", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date, choice }),
      });
      if (!response.ok) throw new Error();
      setVotes(await response.json());
      setError(false);
    } catch { setError(true); }
    finally { setBusy(null); }
  }
  const formatter = new Intl.DateTimeFormat(language, { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
  return <section className="product-updates" aria-labelledby="product-updates-heading">
    <h2 id="product-updates-heading">{heading}</h2>
    <div id="product-updates-list" className="product-updates-list">{(showAll ? updates : updates.slice(0, 2)).map((update) => <details className="product-update" key={update.date}>
      <summary>
        <time dateTime={update.date}>{formatter.format(new Date(update.date + "T12:00:00Z"))}</time>
        <strong>{update.text[language][0]}</strong>
        <span className="product-update-toggle"><ChevronDown size={18} aria-hidden="true" /></span>
      </summary>
      <div className="product-update-body"><p>{update.text[language][1]}</p><a href={update.url} target="_blank" rel="noopener noreferrer">{source} ↗</a>
        <div className="product-reactions">
          {(["applause", "confused"] as const).map((choice, index) => <button type="button" key={choice}
            onClick={() => void vote(update.date, choice)} disabled={!votes[update.date] || !!votes[update.date]?.choice || busy !== null}
            aria-pressed={votes[update.date]?.choice === choice}
            aria-label={`${reactions[language][index]}: ${votes[update.date]?.[choice] ?? "–"}`}>
            <span aria-hidden="true">{index === 0 ? "👏" : "🤷"} {votes[update.date]?.[choice] ?? "–"}</span>
          </button>)}
        </div>
      </div>
    </details>)}</div>
    {updates.length > 2 && <button type="button" className="product-updates-more" aria-expanded={showAll}
      aria-controls="product-updates-list" onClick={() => setShowAll(!showAll)}>
      {archiveLabels[language][showAll ? 1 : 0]} <ChevronDown size={16} className={showAll ? "is-open" : ""} aria-hidden="true" />
    </button>}
    {error && <button type="button" className="product-reaction-error" onClick={() => void refresh()}>{reactions[language][2]}</button>}
  </section>;
}
