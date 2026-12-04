"use client";
import { Heart } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { Language } from "@/lib/i18n";
import type { PrayerPage } from "@/lib/prayer-feed";
import { PrayerWallButton } from "@/components/prayer-wall-button";
const labels: Record<Language, string[]> = {
  ar: ["تمنّيات المجتمع", "المزيد", "إخفاء", "لا توجد تمنّيات بعد.", "اعرض المنشور الأصلي", "تعذّر التحميل. حاول مرة أخرى.", "جارٍ التحميل…"],
  en: ["Community prayers", "Show more", "Show less", "No published prayers yet.", "View on X", "Could not load prayers. Try again.", "Loading…"],
  "zh-CN": ["大家的祈祷", "展开更多", "收起", "还没有祈祷。", "查看原帖", "暂时无法加载，请稍后重试。", "加载中…"],
  "zh-TW": ["大家的祈禱", "展開更多", "收起", "尚無祈禱。", "查看原文", "暫時無法載入，請稍後重試。", "載入中…"],
  es: ["Oraciones de la comunidad", "Ver más", "Ver menos", "Aún no hay oraciones publicadas.", "Ver en X", "No se pudieron cargar. Inténtalo de nuevo.", "Cargando…"],
  ja: ["みんなの祈り", "もっと見る", "閉じる", "公開された祈りの投稿はまだありません。", "X で見る", "読み込めませんでした。再試行してください。", "読み込み中…"],
  ko: ["모두의 기도", "더 보기", "접기", "아직 기도가 없어요.", "X에서 보기", "불러오지 못했습니다. 다시 시도해 주세요.", "불러오는 중…"],
};
const siteLabels: Record<Language, string> = {
  ar: "تمنٍّ من الموقع", en: "Site prayer", "zh-CN": "站内祈祷", "zh-TW": "站內祈禱", es: "Oración en la web", ja: "サイトの祈り", ko: "사이트 기도" };
const likeLabels: Record<Language, string[]> = {
  ar: ["أعجبني", "إلغاء الإعجاب", "تعذّر تحديث الإعجاب. حاول مرة أخرى."],
  en: ["Like", "Unlike", "Could not update this like. Try again."],
  "zh-CN": ["点赞", "取消点赞", "暂时无法更新点赞，请稍后重试。"],
  "zh-TW": ["按讚", "取消按讚", "暫時無法更新讚，請稍後重試。"],
  es: ["Me gusta", "Quitar Me gusta", "No se pudo registrar. Inténtalo de nuevo."],
  ja: ["いいね", "いいねを取り消す", "いいねを更新できませんでした。再試行してください。"],
  ko: ["좋아요", "좋아요 취소", "좋아요를 저장하지 못했어요. 다시 시도해 주세요."],
};
export function PrayerFeed({ initial, language, formatDate }: { initial: PrayerPage; language: Language; formatDate: (value: string) => string }) {
  const [page, setPage] = useState(initial), [expanded, setExpanded] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [liking, setLiking] = useState<string[]>([]);
  const [wallFeedback, setWallFeedback] = useState(""), [publishedId, setPublishedId] = useState("");
  const pendingLikes = useRef(new Set<string>()), likeRevision = useRef(0);
  const refreshRevision = useRef(0);
  const t = labels[language], lt = likeLabels[language], id = useId();
  useEffect(() => {
    let stopped = false;
    const refresh = async () => {
      const request = ++refreshRevision.current, revision = likeRevision.current;
      try {
        const r = await fetch("/api/prayer-posts", { cache: "no-store" }); if (!r.ok) return;
        const data = await r.json() as PrayerPage;
        if (stopped || request !== refreshRevision.current) return;
        setPage(previous => ({ ...data, posts: data.posts.map(post => {
          const local = previous.posts.find(p => p.id === post.id);
          return local && (revision !== likeRevision.current || pendingLikes.current.has(post.id))
            ? { ...post, likes: local.likes, liked: local.liked } : post;
        }) }));
      } catch { /* Retain verified posts during a transient network failure. */ }
    };
    const published = (event: Event) => {
      const postId = (event as CustomEvent<{ id?: unknown }>).detail?.id;
      if (typeof postId === "string") setPublishedId(postId);
      setExpanded(false); void refresh();
    };
    window.addEventListener("site-prayer-published", published);
    if (!expanded) void refresh();
    const timer = expanded ? undefined : setInterval(() => { if (!document.hidden) void refresh(); }, 60000);
    return () => { stopped = true; clearInterval(timer); window.removeEventListener("site-prayer-published", published); };
  }, [expanded]);
  useEffect(() => {
    if (!publishedId) return;
    const timer = setTimeout(() => setPublishedId(""), 5000);
    return () => clearTimeout(timer);
  }, [publishedId]);
  async function more() {
    if (busy) return;
    if (!expanded && page.posts.length > 3) { setExpanded(true); return; }
    if (!page.next) return;
    setBusy(true); setError("");
    const q = new URLSearchParams({ limit: "30", before: page.next.before, id: page.next.id });
    try {
      const r = await fetch(`/api/prayer-posts?${q}`, { cache: "no-store" }); if (!r.ok) throw new Error();
      const next = await r.json() as PrayerPage;
      setPage(previous => ({ ...next, posts: [...new Map([...previous.posts, ...next.posts].map(p => [p.id, p])).values()] })); setExpanded(true);
    } catch { setError(t[5]); } finally { setBusy(false); }
  }
  async function like(postId: string, liked: boolean) {
    if (pendingLikes.current.has(postId)) return;
    pendingLikes.current.add(postId); likeRevision.current++;
    setLiking(ids => [...ids, postId]); setError("");
    try {
      const r = await fetch("/api/prayer-posts/likes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: postId, liked }), signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error();
      const result = await r.json() as { likes: number; liked: boolean };
      setPage(previous => ({ ...previous, posts: previous.posts.map(p => p.id === postId ? { ...p, likes: result.likes, liked: result.liked } : p) }));
    } catch { setError(lt[2]); }
    finally { pendingLikes.current.delete(postId); likeRevision.current++; setLiking(ids => ids.filter(value => value !== postId)); }
  }
  const shown = expanded ? page.posts : page.posts.slice(0, 3);
  return <section className="community-prayers" id="community-prayers" aria-labelledby={`${id}-heading`}>
    <div className="section-heading prayer-wall-heading"><h2 id={`${id}-heading`}>{t[0]}</h2><PrayerWallButton language={language} onFeedback={setWallFeedback} /></div>
    {wallFeedback && <p className="prayer-wall-feedback" role="status">{wallFeedback}</p>}
    <div id={id} className="prayer-posts">{shown.map(post => <article className="prayer-post" key={post.id} data-just-published={post.id === publishedId || undefined}>
      <div className="prayer-post-author">{post.source === "site" ? <><span className="avatar site-prayer-avatar" aria-hidden="true">🙏</span><span className="author-name">{siteLabels[language]}</span></> : <><a href={`https://x.com/${post.handle}`} target="_blank" rel="noreferrer" className="avatar" aria-label={post.name ?? undefined}><img src={post.avatarUrl ?? undefined} alt={post.name ?? ""} width={42} height={42} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={e => { e.currentTarget.style.visibility = "hidden"; }} /></a><div><a className="author-name" href={`https://x.com/${post.handle}`} target="_blank" rel="noreferrer">{post.name}</a><span className="author-handle">@{post.handle}</span></div><a className="source-icon" href={`https://x.com/${post.handle}/status/${post.id}`} target="_blank" rel="noreferrer" aria-label={t[4]}>𝕏</a></>}</div>
      <p className="prayer-post-text" dir="auto">{post.text}</p>
      <div className="prayer-post-footer">{post.source === "site" ? <time className="prayer-post-date" dateTime={post.postedAt}>{formatDate(post.postedAt)}</time> : <a className="prayer-post-date" href={`https://x.com/${post.handle}/status/${post.id}`} target="_blank" rel="noreferrer"><time dateTime={post.postedAt}>{formatDate(post.postedAt)}</time></a>}
      <button className="prayer-like" type="button" aria-pressed={post.liked} aria-label={`${post.liked ? lt[1] : lt[0]} · ${post.likes ?? 0}`} disabled={liking.includes(post.id)} onClick={() => void like(post.id, !post.liked)}><Heart size={18} strokeWidth={1.6} fill={post.liked ? "currentColor" : "none"} aria-hidden="true" /><strong>{new Intl.NumberFormat(language).format(post.likes)}</strong></button></div>
    </article>)}</div>
    {!shown.length && <p className="prayer-empty">{t[3]}</p>}
    <div className="prayer-feed-controls">{(page.next || (!expanded && page.posts.length > 3)) && <button disabled={busy} className="prayer-more" onClick={more} aria-controls={id} aria-expanded={expanded}>{busy ? t[6] : t[1]} <span aria-hidden="true">↓</span></button>}{expanded && <button className="prayer-more" onClick={() => { setExpanded(false); setError(""); }} aria-controls={id} aria-expanded={expanded}>{t[2]} <span aria-hidden="true">↑</span></button>}</div>
    {error && <p className="prayer-error" role="status">{error}</p>}
  </section>;
}
