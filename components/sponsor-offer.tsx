import type { Language } from "@/lib/i18n";
import { plans, SPONSOR_SLOTS } from "@/lib/sponsor-core.mjs";
import { featuredAds } from "@/lib/featured-ads";
import snapshot from "@/content/sponsor-traffic.json";
import styles from "./sponsor-offer.module.css";
import { SponsorCheckoutForm } from './sponsor-checkout-form';

export function SponsorOffer({ language, report = false, available, notice, titleId, onClose }: {
  language: Language; report?: boolean; available?: number; notice?: string; titleId?: string; onClose?: () => void;
}) {
  const zh = language.startsWith("zh");
  const locale = zh ? language : "en";
  const home = language === "en" ? "/" : "/" + language;
  const offer = (language === "en" ? "" : home) + "/advertise";
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const date = dateFormat.format(new Date(snapshot.periodStart + "T00:00:00Z")) + " – " +
    dateFormat.format(new Date(snapshot.periodEnd + "T00:00:00Z"));
  const captured = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Shanghai",
  }).format(new Date(snapshot.capturedAt));
  const numberFormat = new Intl.NumberFormat(locale);
  const users = numberFormat.format(snapshot.activeUsers);
  const views = numberFormat.format(snapshot.views);
  const early = zh ? "早鸟优惠价" : "Early-bird rate";
  const days = (n: number) => zh ? n + " 天" : n + " days";
  const price = (amount: number) => "$" + amount / 100;
  const total = featuredAds.length + SPONSOR_SLOTS;

  if (report) {
    return <main className={styles.page} lang={locale}><article className={styles.report}>
      <a href={offer}>{zh ? "← 返回广告投放" : "← Back to advertising"}</a>
      <h1>{zh ? "GA4 流量报告" : "GA4 traffic report"}</h1>
      <p className={styles.reportPeriod}>{date} · AGY</p>
      <p className={styles.captured}>{zh ? "截图时间" : "Captured"} <time dateTime={snapshot.capturedAt}>{captured}</time> · UTC+8</p>
      <dl className={styles.reportStats}>
        <div><dt>{zh ? "活跃用户" : "Active users"}</dt><dd>{users}</dd></div>
        <div><dt>{zh ? "浏览次数" : "Views"}</dt><dd>{views}</dd></div>
      </dl>
      <p className={styles.imageHint}>{zh ? "点击截图查看原图" : "Select a screenshot to view it full size"}</p>
      {(["traffic", "markets"] as const).map(kind => {
        const image = snapshot.screenshots[kind];
        const title = kind === "traffic"
          ? (zh ? "流量表现" : "Traffic overview")
          : (zh ? "受众国家与地区" : "Audience by country and region");
        return <figure className={styles.capture} key={kind}>
          <figcaption>{title}</figcaption>
          <a href={image.src} target="_blank" rel="noopener noreferrer" aria-label={title + (zh ? " · 查看原图" : " · View full size")}>
            <img src={image.src} width={image.width} height={image.height} alt={
              kind === "traffic"
                ? (zh ? `GA4 流量截图，活跃用户 ${users}，浏览次数 ${views}` : `GA4 screenshot showing ${users} active users and ${views} views`)
                : (zh ? "GA4 国家与地区活跃用户分布截图" : "GA4 screenshot showing active users by country and region")
            } loading={kind === "traffic" ? "eager" : "lazy"} />
          </a>
        </figure>;
      })}
    </article></main>;
  }

  const ticket = <article className={styles.ticket} lang={locale}>
      <header className={styles.masthead}>
        {onClose && <button type="button" className={styles.close} aria-label={zh ? "关闭" : "Close"} autoFocus onClick={onClose}>×</button>}
        <a href={home}>Antigravity Reset</a><span>{zh ? "广告投放" : "Advertise"}</span>
      </header>
      <div className={styles.hero}>
        <h1 id={titleId}>{zh ? "精准触达" : "Reach developers"}<br />{zh ? "agent 深度用户" : "who rely on AI agents."}</h1>
        <div className={styles.lanyard} aria-hidden="true" />
        <div className={styles.tag}><strong>{price(plans.monthly.amount)}</strong><span>{days(plans.monthly.days)} · {early}</span></div>
      </div>
      <div className={styles.body}>
        {notice && <p role="status" className={styles.notice}>{notice}</p>}
        <section className={styles.traffic} aria-label={zh ? "流量概览" : "Traffic overview"}>
          <dl><div><dt>{zh ? "活跃用户" : "Active users"}</dt><dd>{users}</dd></div><div><dt>{zh ? "浏览次数" : "Views"}</dt><dd>{views}</dd></div></dl>
          <div className={styles.source}><span>{date} · GA4</span>
            <a href={offer + "?view=report"} target="_blank" rel="noopener noreferrer">{zh ? "查看流量报告" : "View traffic report"} ↗</a>
          </div>
        </section>
        <SponsorCheckoutForm language={language} buttonClassName={styles.reserve} disabled={available === 0}
          buttonLabel={available === 0 ? (zh ? '广告位暂已订满' : 'All spots are booked') : (zh ? '我要投放' : 'Book an ad spot')}>
          <fieldset><legend>{zh ? "选择投放时长" : "Choose your ad duration"}</legend>
            <div className={styles.plans}>{(["monthly", "weekly"] as const).map(id =>
              <label key={id}>
                <span className={styles.price}><input type="radio" name="plan" value={id} defaultChecked={id === "monthly"} />
                  <b>{price(plans[id].amount)}</b> / {days(plans[id].days)}</span>
                {id === "monthly" && <small>{early}</small>}
              </label>)}</div>
          </fieldset>
        </SponsorCheckoutForm>
        <p className={styles.steps}>{zh ? '通过 Stripe 付款 → 提交素材 → 审核后上线。' : 'Pay with Stripe → submit artwork → go live after review.'}</p>
        {available !== undefined && <p className={styles.steps}>{zh ? `剩余 ${available} / ${total} 个广告位` : `${available} of ${total} ad spots available`}</p>}
      </div>
    </article>;
  return onClose ? ticket : <main className={styles.page}>{ticket}</main>;
}
