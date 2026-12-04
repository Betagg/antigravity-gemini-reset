"use client";

import { useEffect, useRef, useState } from "react";
import { Info, RotateCw } from "lucide-react";
import type { Language } from "@/lib/i18n";
const labels = {
  ar: {"title": "احتمال إعادة الضبط هذا الأسبوع", "again": "احتمال إعادة ضبط إضافية هذا الأسبوع", "yes": "ستحدث إعادة الضبط هذا الأسبوع", "no": "لن تحدث إعادة ضبط أخرى هذا الأسبوع", "done": "تأكّدت إعادة الضبط. جارٍ التحديث…", "empty": "لا توجد أصوات بعد", "error": "تعذّر تحميل التقدير. حاول مرة أخرى.", "retry": "أعد المحاولة"},
  "zh-CN": { title: "本周重置概率", again: "本周再重置概率", yes: "本周还会重置", no: "本周不会再重置", done: "已重置，更新中…", empty: "暂无投票", error: "概率暂不可用，点击重试", retry: "重试" },
  "zh-TW": { title: "本週重置機率", again: "本週再重置機率", yes: "本週還會重置", no: "本週不會再重置", done: "已重置，更新中…", empty: "暫無投票", error: "機率暫不可用，點擊重試", retry: "重試" },
  en: { title: "Reset chance this week", again: "Another reset this week", yes: "Reset before week end", no: "No further reset this week", done: "Reset confirmed. Updating…", empty: "No votes yet", error: "Forecast unavailable. Retry", retry: "Retry" },
  es: { title: "Probabilidad de reinicio esta semana", again: "Otro reinicio esta semana", yes: "Reinicio antes de fin de semana", no: "Sin más reinicios esta semana", done: "Reinicio confirmado. Actualizando…", empty: "Aún no hay votos", error: "Estimación no disponible. Reintentar", retry: "Reintentar" },
  ja: { title: "今週のリセット確率", again: "今週さらにリセットされる確率", yes: "今週中にリセットされる", no: "今週はもうリセットされない", done: "リセット確認。更新中…", empty: "まだ投票はありません", error: "予測を読み込めません。再試行", retry: "再試行" },
  ko: { title: "이번 주 초기화 확률", again: "이번 주 추가 초기화 확률", yes: "이번 주 안에 초기화됨", no: "이번 주 추가 초기화 없음", done: "초기화 확인. 갱신 중…", empty: "아직 투표가 없습니다", error: "예측을 불러올 수 없습니다. 다시 시도", retry: "다시 시도" },
};
const forecastText = {
  ar: ["نحو ", "نقدّر احتمال إعادة ضبط أخرى قبل نهاية الأحد بتوقيت المحيط الهادئ، استنادًا إلى متوسط آخر ثلاثة فواصل أو السجل المتاح. يُقرّب التقدير إلى أقرب 5% ويُعرض ضمن نطاق 5% إلى 95%.", "موافقات المستخدمين", "آخر تحديث"],
 "zh-CN": ["约 ", "根据最近三次重置间隔的平均频率，估算从现在到本周日结束（美国太平洋时间）再次重置的可能性。间隔不足三次时使用已有记录。参考估计按 5% 取整，显示范围为 5%–95%。", "用户赞同", "更新于"],
 "zh-TW": ["約 ", "依最近三次重置間隔的平均頻率，估算現在至本週日結束（美國太平洋時間）再次重置的可能性。間隔不足三次時使用現有紀錄。參考估計以 5% 為一級，顯示範圍為 5%–95%。", "使用者贊同", "更新時間"],
 en: ["≈ ", "Estimated chance of another reset before Sunday ends (Pacific Time), based on the average frequency of the latest three reset intervals, or fewer when history is limited. Rounded to 5% steps and displayed between 5% and 95%. For reference only.", "Community yes", "Updated"],
 es: ["≈ ", "Estimación de otro reinicio antes del final del domingo (hora del Pacífico), según la frecuencia media de los últimos tres intervalos, o menos si el historial es limitado. Se redondea en pasos del 5% y se muestra entre el 5% y el 95%. Solo orientativa.", "Votos a favor", "Actualizado"],
 ja: ["約 ", "直近3回のリセット間隔の平均頻度から、現在から日曜終了（米国太平洋時間）までの追加リセット確率を推定します。履歴が少ない場合は既存の間隔を使用します。参考値として5%単位に丸め、5%〜95%で表示します。", "ユーザー賛成", "更新日時"],
 ko: ["약 ", "최근 세 번의 초기화 간격의 평균 빈도로 지금부터 일요일 종료(미국 태평양 시간)까지 추가 초기화 가능성을 추정합니다. 기록이 적으면 기존 간격을 사용합니다. 참고 추정치를 5% 단위로 반올림하여 5%~95%로 표시합니다.", "사용자 찬성", "갱신"],
};
type Ballot = { forecast: {percentage:number|null; method?:string; checkedAt:string; sampleSize?:number; sources:{label:string;url:string}[]}; repeat: boolean; day: string; endsAt: string; yes: number; no: number; percentage: number | null; choice: "yes" | "no" | null; closed: boolean; canVote: boolean };
export function ResetVote({ language }: { language: Language }) {
  const t = labels[language], f = forecastText[language];
  const [ballot, setBallot] = useState<Ballot | null>(null);
  const explanation = f[1];
  const [error, setError] = useState(false);
  const generation = useRef(0);
  const alive = useRef(true);
  async function refresh() {
    const id = ++generation.current;
    try {
      const res = await fetch("/api/reset-votes", { cache: "no-store" });
      if (!res.ok) throw new Error();
      const next = await res.json() as Ballot;
      if (alive.current && id === generation.current) { setBallot(next); setError(false); }
    } catch { if (alive.current && id === generation.current) setError(true); }
  }
  useEffect(() => {
    alive.current = true;
    void refresh();
    const onVisible = () => { if (!document.hidden) void refresh(); };
    const interval = setInterval(onVisible, 30000);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => { alive.current = false; ++generation.current; clearInterval(interval); document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("focus", onVisible); };
  }, []);
  return <section className="reset-vote" aria-label={ballot?.repeat ? t.again : t.title}>
    <div className="reset-vote-heading"><span aria-live="polite">{ballot?.closed ? t.done : ballot?.repeat ? t.again : t.title}</span>
      <details className="reset-vote-info"><summary aria-label={explanation}><Info size={16} aria-hidden="true" /></summary><div className="reset-vote-explanation"><p>{explanation}</p>{ballot && <><p>{f[3]}：{new Intl.DateTimeFormat(language, {timeZone:"America/Los_Angeles",month:"short",day:"numeric",hour:"2-digit",minute:"2-digit",timeZoneName:"short"}).format(new Date(ballot.forecast.checkedAt))}</p>{ballot.forecast.sources.map(s=><a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a>)}</>}</div></details>
    </div>
    <div className="reset-vote-body">
    {!ballot?.closed && <strong className={`reset-vote-chance${error || ballot?.forecast?.percentage == null ? " is-unavailable" : ""}`} aria-live="polite">{!error && ballot?.forecast?.percentage != null ? <><span className="reset-vote-approx">{f[0]}</span>{ballot.forecast.percentage}%</> : "—"}</strong>}
    {error && <div className="reset-vote-actions"><button type="button" className="reset-vote-retry" aria-label={t.error} title={t.error} onClick={() => void refresh()}><RotateCw size={17} aria-hidden="true" /></button></div>}
    </div>
    {language === "zh-CN" && <a href="/zh-CN/forecast" style={{fontSize:14,textDecoration:"underline",textUnderlineOffset:4}}>查看每日曲线与投票</a>}
  </section>;
}
