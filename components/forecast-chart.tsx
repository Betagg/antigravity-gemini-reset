"use client";
import { useEffect, useState } from "react";
import type { CurveWeeks } from "@/lib/weekly-curve";
import styles from "./forecast-chart.module.css";

type Ballot = { day: string; yes: number; no: number; choice: "yes" | "no" | null; canVote: boolean; repeat: boolean; closed: boolean };
const short = (date: string) => date.slice(5).replace("-", "/");
const latest = (week: CurveWeeks[number]) => week.days.filter(d => !d.future).length - 1;
export function ForecastChart({ weeks, offline }: { weeks: CurveWeeks; offline: boolean }) {
  const current = weeks.length - 1;
  const [index, setIndex] = useState(current);
  const week = weeks[index];
  const [selected, setSelected] = useState(latest(weeks[current]));
  const point = week.days[selected];
  const last = week.days[latest(week)];
  const [ballot, setBallot] = useState<Ballot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    fetch("/api/reset-votes",{cache:"no-store"}).then(r => { if (!r.ok) throw Error(); return r.json() as Promise<Ballot>; })
      .then(b => { if (active) setBallot(b); }).catch(() => { if (active) setError("投票暂时不可用，请刷新重试。"); });
    return () => { active = false; };
  }, []);
  function switchWeek(next: number) { setIndex(next); setSelected(latest(weeks[next])); }
  async function vote(choice: "yes" | "no") {
    if (!ballot || busy) return;
    setBusy(true); setError("");
    try {
      const r = await fetch("/api/reset-votes", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({day:ballot.day,choice:ballot.choice === choice ? null : choice}) });
      if (!r.ok && r.status !== 409) throw Error();
      setBallot(await r.json());
      if (r.status === 409) setError("预测周已更新，请刷新。");
    } catch { setError("投票未保存，请重试。"); } finally { setBusy(false); }
  }
  const x = (i: number) => 25 + i * 105;
  const y = (pct: number) => 175 - pct * 1.52;
  let path = "";
  week.days.forEach((d,i) => { if (d.value !== null) path += (i && week.days[i-1].value !== null ? " L" : " M") + x(i) + " " + y(d.value); });
  const total = ballot ? ballot.yes + ballot.no : 0;
  const open = index === current && !last.resolved && ballot?.day === "week:" + week.start + ":start" && !ballot.closed;
  return <main className={styles.page}>
    <header><a href="/zh-CN">Antigravity Reset</a><small>每周预测</small></header>
    <section className={styles.market}>
      <nav><span>美国太平洋时间</span><div><button disabled={!index} aria-label="上一周" onClick={() => switchWeek(index-1)}>‹</button><select aria-label="选择预测周" value={index} onChange={e=>switchWeek(Number(e.target.value))}>{weeks.map((w,i)=><option key={w.start} value={i}>{i===current?"本周 · ":""}{short(w.start)} – {short(w.end)}</option>)}</select><button disabled={index===current} aria-label="下一周" onClick={() => switchWeek(index+1)}>›</button></div></nav>
      <h1>{index === current ? "本周" : "这周"}会有额度重置吗？</h1>
      <div className={styles.metric}><b>{last.value ?? "—"}{last.value !== null && <em>%</em>}</b><span>{last.resolved ? "已确认重置" : index===current ? "本周重置概率" : "周末模型估计"}</span></div>
      <div className={styles.legend}><span>每日概率</span><span>实际重置</span></div>
      <svg className={styles.chart} viewBox="0 0 710 210" role="img" aria-label="每日预测趋势，使用下方日期按钮查看详情">
        {[0,25,50,75,100].map(n=><g key={n}><line x1="25" x2="656" y1={y(n)} y2={y(n)} stroke="var(--line)" strokeDasharray="3 5"/><text x="669" y={y(n)+4}>{n}%</text></g>)}
        <path d={path} fill="none" stroke="var(--curve)" strokeWidth="3" strokeLinejoin="round"/>
        {week.days.map((d,i)=><g key={d.date} onPointerEnter={()=>{if(!d.future)setSelected(i)}} onClick={()=>{if(!d.future)setSelected(i)}}>
          <rect x={x(i)-21} width="42" y="6" height="196" fill="transparent"/>
          {d.value!==null && <><circle cx={x(i)} cy={y(d.value)} r={d.resets.length ? 7 : 4} fill={d.resets.length?"var(--ink)":"var(--curve)"}/>{selected===i && <circle cx={x(i)} cy={y(d.value)} r="10" fill="none" stroke="var(--muted)"/>}</>}
          <text x={x(i)} y="202" textAnchor="middle">{short(d.date)}</text></g>)}
      </svg>
      <div className={styles.days} aria-label="每日记录">{week.days.map((d,i)=><button key={d.date} disabled={d.future} aria-pressed={selected===i} onClick={()=>setSelected(i)}>周{"一二三四五六日"[i]}</button>)}</div>
      <div className={styles.detail}><strong>{short(point.date)} · {point.resolved?"已重置":point.value===null?"样本不足":point.value+"% 概率"}</strong>
        {point.resets.length ? point.resets.map(e=><a key={e.id} href={e.sourceUrl} target="_blank" rel="noreferrer">查看重置公告 ↗</a>) : point.resolved ? <span>本周此前已出现重置</span> : point.signals.length ? point.signals.map(s=><a href={s.url} key={s.url}>{s.label} ↗</a>) : <span>依据截至当天的已收录重置间隔</span>}</div>
    </section>
    <section className={styles.vote}><div><h2>{index===current&&!last.resolved?"你觉得本周会重置吗？":"本周预测已结束"}</h2>
      <p>{index!==current ? "历史周已关闭投票。" : last.resolved ? "已收录的重置公告确认了本周结果。" : total ? `${total} 票 · ${Math.round(100*ballot!.yes/total)}% 的参与者认为会重置` : "投出本周第一票"}</p></div>
      {index===current&&!last.resolved&&<div className={styles.actions}>{(["yes","no"] as const).map(c=><button key={c} aria-pressed={ballot?.choice===c} disabled={!open||!ballot?.canVote||busy} onClick={()=>vote(c)}>{ballot?.choice===c?"✓ ":""}{c==="yes"?"会重置":"不会重置"}</button>)}</div>}
      {error&&<p role="alert">{error}</p>}</section>
    <details className={styles.method}><summary>概率怎么算？</summary><p>问题覆盖美国太平洋时间周一至周日，周内首次确认重置后结果为 100%。历史曲线按截至当日末的公告回算，今天使用当前时刻。基础概率由最近最多三次间隔和本周剩余时间估算。最近 72 小时内已收录的模型发布、配额讨论按配置系数调整，结果以 5 个百分点为一级。社区投票单独统计。</p></details>
    <footer>本地玩法草稿 · 历史模型回算{offline?" · 当前使用本地已有记录，采集未实时同步":""}</footer>
  </main>;
}
