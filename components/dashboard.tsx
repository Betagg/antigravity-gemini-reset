"use client";
import { contentLabels, contentPath } from "@/lib/content-navigation";
import { geminiResetPath } from "@/lib/guide-paths.mjs";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, Bell, BellOff, ChevronDown, Globe2, Info, Moon, Send, Sun, X } from "lucide-react";
import { copy, languages, type Language } from "@/lib/i18n";
import { seedEvent, type ResetEvent, type MonitorState } from "@/lib/events";
import { RESET_HEADLINE_TIME_ZONE } from "@/lib/reset-headline.mjs";
import { ResetAnnouncement } from "@/components/reset-announcement";
import { ResetHero } from "@/components/elapsed-timer";
import { SiteLogo } from "@/components/site-logo";
import { siteLogo } from "@/lib/branding";
import { EmailSubscribe } from "@/components/email-subscribe";
import { PrayerShareButton } from "@/components/prayer-share-button";
import { trackEvent } from "@/lib/analytics";
import { ResetHistory } from "@/components/reset-history";
import { ResetStatistics } from "@/components/reset-statistics";
import { FeaturedSidebars, SponsorCheckout, type SponsorLinks } from "@/components/sponsor-placements";
import { sponsorshipPaused } from "@/lib/sponsor-availability";
import type { SponsorAd } from '@/lib/sponsor-store';
import { FaqItems } from "@/components/faq-items";

const headerIntro: Record<Language, [string, string, string]> = {
  ar: ["نتابع لك إعلانات إعادة الضبط من ", "Varun Mohan", " كي لا تضطر إلى التحقّق باستمرار."],
  en: ["We track ", "Varun Mohan", " so you don’t have to keep checking."],
  "zh-CN": ["我们会追踪 ", "Varun Mohan", " 的动态，这样您就不用一直查看了。"],
  "zh-TW": ["我們幫你追蹤 ", "Varun Mohan", " 的重置動態，無需反覆確認。"],
  es: ["Seguimos a ", "Varun Mohan", " para que no tengas que revisar sus publicaciones constantemente."],
  ja: ["", "Varun Mohan", " のリセット情報を私たちがチェック。何度も確認する必要はありません。"],
  ko: ["", "Varun Mohan", "의 초기화 소식은 저희가 확인할게요. 직접 반복해서 확인할 필요 없어요."],
};

const announcementArchiveLabels: Record<Language, [string, string]> = {
  ar: ["المزيد من الإعلانات السابقة", "إخفاء الإعلانات السابقة"],
  en: ["More announcements", "Show fewer announcements"],
  "zh-CN": ["更多历史推文", "收起历史推文"],
  "zh-TW": ["更多歷史貼文", "收起歷史貼文"],
  es: ["Más anuncios", "Mostrar menos anuncios"],
  ja: ["過去の投稿をもっと見る", "過去の投稿を閉じる"],
  ko: ["이전 공지 더 보기", "이전 공지 접기"],
};

function readPreference(key: string, fallback: string) {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
}
const preferenceListeners = new Set<() => void>();
function subscribePreferences(listener: () => void) {
  preferenceListeners.add(listener);
  window.addEventListener("storage", listener);
  window.addEventListener("focus", listener);
  return () => {
    preferenceListeners.delete(listener);
    window.removeEventListener("storage", listener);
    window.removeEventListener("focus", listener);
  };
}
function emitPreferences() {
  for (const listener of preferenceListeners) listener();
}
function savePreference(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* The page still works with storage disabled. */ }
  emitPreferences();
}
function notificationsEnabled() {
  return readPreference("gemini-notifications", "off") === "on" && "Notification" in window && Notification.permission === "granted";
}
function Star({ className = "" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 48 48" aria-hidden="true"><path d="M24 1C27 17 31 21 47 24C31 27 27 31 24 47C21 31 17 27 1 24C17 21 21 17 24 1Z" fill="currentColor" /></svg>;
}

export default function Dashboard({ initialLanguage, initialEvents, initialMonitorState, initialNow, telegramUrl, sponsorLinks, sponsorAds = [] }: {
  sponsorAds?: SponsorAd[];
  sponsorLinks: SponsorLinks; initialLanguage: Language; initialEvents: ResetEvent[]; initialMonitorState: MonitorState; initialNow: number; telegramUrl: string | null;
}) {
  const language = initialLanguage;
  const localZone = useSyncExternalStore(subscribePreferences, () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", () => "UTC");
  const mounted = useSyncExternalStore(subscribePreferences, () => true, () => false);
  const dark = useSyncExternalStore(subscribePreferences, () => readPreference("gemini-theme", "light") === "dark", () => false);
  const notifications = useSyncExternalStore(subscribePreferences, notificationsEnabled, () => false);
  const [events, setEvents] = useState<ResetEvent[]>(initialEvents);
  const [monitor, setMonitor] = useState<MonitorState>(initialMonitorState);
  const [now, setNow] = useState(initialNow);
  const [showLocalTime, setShowLocalTime] = useState(false);
  const [modal, setModal] = useState<"about" | null>(null);
  const [toast, setToast] = useState("");
  const [notificationPending, setNotificationPending] = useState(false);
  const seen = useRef<Set<string> | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const modalOpener = useRef<HTMLElement | null>(null);
  const latest = events[0] || seedEvent;
  const t = copy[language];
  const displayZone = showLocalTime ? localZone : RESET_HEADLINE_TIME_ZONE;
  const dateTime = useCallback((value: string, timeZone = localZone) => new Intl.DateTimeFormat(language, { timeZone, year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(value)), [language, localZone]);
  const displayDateTime = (value: string) => dateTime(value, displayZone);
  const freshStatus = monitor.state === "healthy" && monitor.lastSuccessAt && now - Date.parse(monitor.lastSuccessAt) > monitor.intervalSeconds * 3000 ? "stale" : monitor.state;

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const immediate = setTimeout(tick, 0);
    const poll = setInterval(tick, 30000);
    return () => { clearTimeout(immediate); clearInterval(poll); };
  }, []);

  useEffect(() => { document.documentElement.dataset.theme = dark ? "dark" : "light"; }, [dark]);
  useEffect(() => {
    if (modal && dialog.current && !dialog.current.open) dialog.current.showModal();
    if (!modal && dialog.current?.open) dialog.current.close();
  }, [modal]);
  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(""), 4200);
    return () => clearTimeout(timeout);
  }, [toast]);

  useEffect(() => {
    let cancelled = false;
    let active = false;
    const controller = new AbortController();
    async function refresh() {
      if (active) return;
      active = true;
      try {
        const response = await fetch("/api/state", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("State unavailable");
        const state = await response.json() as { events: ResetEvent[]; monitor: MonitorState };
        if (cancelled) return;
        const next: ResetEvent[] = state.events;
        if (!Array.isArray(next) || !state.monitor) throw new Error("Invalid state");
        if (seen.current && notifications && "Notification" in window && Notification.permission === "granted") {
          for (const event of next) if (!seen.current.has(event.id)) {
            const notification = new Notification("Antigravity Reset", { body: `${t.alertNew}\n${dateTime(event.announcedAt)}`, tag: event.id, icon: siteLogo });
            notification.onclick = () => { window.focus(); notification.close(); };
          }
        }
        seen.current = new Set(next.map((event) => event.id));
        setEvents(next.length ? next : [seedEvent]);
        setMonitor(state.monitor);
      } catch {
        if (!cancelled) setMonitor((previous) => ({ ...previous, state: "unavailable" }));
      } finally { active = false; }
    }
    refresh();
    const poll = setInterval(refresh, 60000);
    return () => { cancelled = true; controller.abort(); clearInterval(poll); };
  }, [notifications, t.alertNew, dateTime]);

  function changeLanguage(value: Language) {
    savePreference("gemini-language", value);
    window.location.assign(value === "en" ? "/" : `/${value}`);
  }
  function openModal(value: "about", opener: HTMLElement) { modalOpener.current = opener; setModal(value); }
  function closeModal() { setModal(null); modalOpener.current?.focus(); }
  async function toggleNotifications() {
    if (notifications) {
      savePreference("gemini-notifications", "off");
      setToast(t.disabled);
      return;
    }
    if (!("Notification" in window)) { setToast(t.unsupported); return; }
    setNotificationPending(true);
    try {
      const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (permission === "granted") {
        savePreference("gemini-notifications", "on");
        trackEvent("notifications_enabled");
        setToast(t.enabled);
      } else if (permission === "denied") setToast(t.denied);
    } catch { setToast(t.unsupported); }
    finally { setNotificationPending(false); }
  }

  return <>
    <a className="skip-link" href="#content">{t.skip}</a>
    <div className="site-shell">
      <header className="masthead reference-layout">
        <div className="site-header">
          <a className="brand" href={language === "en" ? "/" : `/${language}`} aria-label="Antigravity Reset"><SiteLogo /><span>Antigravity Reset<span className="brand-dot">.</span></span></a>
          <div className="header-right">
            <div className="language-control language-icon-only" title={t.language}><Globe2 size={20} aria-hidden="true" /><select aria-label={t.language} value={language} onChange={(event) => changeLanguage(event.target.value as Language)}>{Object.entries(languages).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></div>
            <a className="icon-button header-social" href="https://x.com/Agy_Reset" target="_blank" rel="noopener noreferrer" aria-label="X · @Agy_Reset" title="@Agy_Reset"><span aria-hidden="true">𝕏</span></a>
            <button className="icon-button theme-button" type="button" aria-label={t.theme} title={t.theme} aria-pressed={dark} disabled={!mounted} onClick={() => savePreference("gemini-theme", dark ? "light" : "dark")}>{dark ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}</button>
          </div>
        </div>
        <div className="header-toolbar">
          <p className="header-intro">{headerIntro[language][0]}<a href="https://x.com/_mohansolo" target="_blank" rel="noopener noreferrer"><strong>{headerIntro[language][1]}</strong></a>{headerIntro[language][2]}</p>
          <div id="alerts" className="inline-alerts header-alerts" role="group" aria-label={t.alertTitle}>
            <div className="browser-alert-control">
              <button className="notification-toggle" type="button" role="switch" aria-checked={notifications} aria-label={notifications ? t.browserOn : t.browserOff} title={`${notifications ? t.browserOn : t.browserOff} · ${t.browserDesc}`} disabled={!mounted || notificationPending} onClick={toggleNotifications}>
                {notifications ? <Bell size={19} aria-hidden="true" /> : <BellOff size={19} aria-hidden="true" />}<span>{notifications ? t.browserOn : t.browserOff}</span>
              </button>
            </div>
            <EmailSubscribe language={language} />
            {telegramUrl ? <a className="telegram-inline button" data-analytics-event="telegram_click" data-placement="header" aria-label={t.telegramJoin} title={t.telegramJoin} href={telegramUrl} target="_blank" rel="noreferrer"><Send size={19} /></a> : <span className="telegram-pending">{t.telegramPending}</span>}
            <PrayerShareButton language={language} announcedAt={latest.announcedAt} compact />
          </div>
        </div>
      </header>

      <main id="content">
        <section className="hero" aria-label={t.pageTitle}>
          <ResetHero eventId={latest.id} announcedAt={latest.announcedAt} resetEvent={latest} initialNow={initialNow} language={language}
            timeZone={displayZone} showLocalTime={showLocalTime} onToggleTimeZone={() => setShowLocalTime(local => !local)}
            statistics={<ResetStatistics events={events} now={now} language={language} formatDate={displayDateTime} />} />

          <FeaturedSidebars language={language} initialAds={sponsorAds} />
        </section>

        <ResetHistory events={events} language={language} zone={displayZone} now={now} />

        <section id="announcements" className="announcements-section" aria-labelledby="announcement-heading">
          <div className="section-heading"><h2 id="announcement-heading">{t.announcementTitle}</h2></div>
          <a className="source-inline" href={contentPath(language, geminiResetPath)}>{t.faqGeminiLink}</a>
          <div className="reset-announcements-list">{events.slice(0, 3).map(event => <ResetAnnouncement key={event.id} event={event} language={language} now={now} />)}</div>
          {events.length > 3 && <details className="reset-announcements-archive">
            <summary><span className="archive-show">{announcementArchiveLabels[language][0]} ({events.length - 3})</span><span className="archive-hide">{announcementArchiveLabels[language][1]}</span><ChevronDown className="archive-chevron" size={16} aria-hidden="true" /></summary>
            <div className="reset-announcements-list archive-posts">{events.slice(3).map(event => <ResetAnnouncement key={event.id} event={event} language={language} now={now} />)}</div>
          </details>}
        </section>

        <section id="faq" className="faq-section" aria-labelledby="faq-heading">
          <h2 id="faq-heading">{t.faqTitle}</h2>
          <FaqItems language={language} />
        </section>

      </main>

      <footer className="site-footer"><div><a className="footer-brand" href={language === "en" ? "/" : `/${language}`}><Star />Antigravity Reset</a><div className="monitor-strip" title={t.statusNote}><span className={`status-dot ${freshStatus}`} /><span>{t[freshStatus]}</span><span className="check-time">{t.lastCheck}: {monitor.lastSuccessAt ? dateTime(monitor.lastSuccessAt) : t.never}</span><button className="text-button" aria-label={t.about} onClick={(event) => openModal("about", event.currentTarget)}><Info size={14} /></button></div><nav className="language-links" aria-label={t.language}>{Object.entries(languages).map(([key, label]) => <a key={key} href={key === "en" ? "/" : `/${key}`} hrefLang={key} aria-current={key === language ? "page" : undefined}>{label}</a>)}</nav></div><div className="footer-links"><a href={contentPath(language, geminiResetPath)}>Gemini Reset</a>{!sponsorshipPaused && <SponsorCheckout language={language} links={sponsorLinks} />}<a href="#history">{t.history}</a><a href={contentPath(language, "/guides")}>{contentLabels[language].guides}</a><a href={contentPath(language, "/faq")}>{t.faqNavTitle}</a><a href={contentPath(language, "/gemini-pricing")}>{contentLabels[language].pricing}</a><button onClick={(event) => openModal("about", event.currentTarget)}>{t.about}<ArrowUpRight size={13} /></button><a href="https://grokbot-reset.com/" target="_blank" rel="noreferrer">GrokBot Rest<ArrowUpRight size={13} /></a><a href="https://x.com/Agy_Reset" target="_blank" rel="noopener noreferrer" aria-label="X · @Agy_Reset" title="@Agy_Reset">𝕏<ArrowUpRight size={13} /></a></div></footer>
      <p className="builder-credit">Built by <a href="https://x.com/Betainone" target="_blank" rel="noopener noreferrer"><img src="/images/beta-avatar.png" alt="" width={28} height={28} loading="lazy" decoding="async" />@Beta</a></p>
    </div>

    <dialog ref={dialog} className="modal paper-card" onCancel={closeModal} onClose={() => setModal(null)} onClick={(event) => { if (event.target === dialog.current) { const rect = dialog.current.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeModal(); } }} aria-labelledby="modal-title">
      <button className="icon-button modal-close" aria-label={t.close} onClick={closeModal}><X size={19} /></button><Star className="modal-star" /><h2 id="modal-title">{t.aboutTitle}</h2>
      <div className="about-content"><p>{t.aboutBody}</p><p>{t.aboutTime}</p><p>{t.aboutCoverage}</p></div>
    </dialog>
    {toast && <div className="toast" role="status">{toast}</div>}
  </>;
}
