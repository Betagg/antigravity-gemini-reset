import { AdvertisePage } from "./advertise-page";
import { SponsorOffer } from "./sponsor-offer";
import { copy, type Language } from "@/lib/i18n";
import { contentPath } from "@/lib/content-navigation";
import { sponsorshipPaused } from "@/lib/sponsor-availability";
import { plans } from "@/lib/sponsor-payment";
import { confirmedPayment, getSponsorOrder, getSponsorInventory, cancelCheckout } from '@/lib/sponsor-store';
import { SponsorOrderStatus } from './sponsor-order-status';
import styles from "./advertise-page.module.css";

const pausedHeading: Record<Language, string> = {
  ar: "حجز الإعلانات متوقّف مؤقّتًا",
  en: "Ad bookings are temporarily paused",
  "zh-CN": "广告投放暂时关闭",
  "zh-TW": "廣告投放暫時關閉",
  es: "La contratación de anuncios está en pausa",
  ja: "広告掲載の受付を一時停止しています",
  ko: "광고 신청을 일시 중단했습니다",
};

export async function SponsorLanding({ language, sessionId, report, checkout, canceled }: { language: Language; sessionId?: string; report?: boolean; checkout?: string; canceled?: string }) {
  const chinese = language.startsWith("zh");
  if (sessionId) {
      const paid = await confirmedPayment(sessionId).catch(() => null);
      if (paid) {
        const order = await getSponsorOrder(paid.id).catch(() => null);
        if (order && order.status !== 'changes_requested') return <SponsorOrderStatus language={language} order={order} test={!paid.live_mode} />;
        return <AdvertisePage language={language} sessionId={sessionId} days={plans[paid.plan].days} test={!paid.live_mode}
          initial={order ? { name: order.name, description: order.description, url: order.destination_url, logo: order.logo, note: order.review_note } : undefined} />;
      }
    return <main className={styles.page}><h1>{chinese ? "暂未确认付款" : "Payment not yet confirmed"}</h1><p>{chinese ? "如果已付款，请稍后刷新查看，无需再次支付。" : "If you have paid, refresh in a moment. There is no need to pay again."}</p>
      <a className={styles.back} href={'?session_id=' + encodeURIComponent(sessionId)}>{chinese ? '重新确认付款' : 'Check payment again'}</a></main>;
  }
  if (canceled) await cancelCheckout(canceled).catch(() => {});
  if (sponsorshipPaused && !report) {
    return <main className={styles.page}>
      <h1>{pausedHeading[language]}</h1>
      <a className={styles.back} href={contentPath(language)}>{language === "ar" ? "→" : "←"} {copy[language].home}</a>
    </main>;
  }
  const inventory = report ? null : await getSponsorInventory();
  const notice = checkout === 'sold-out' ? (chinese ? '广告位暂已订满，请稍后再来看看。' : 'All ad spots are currently reserved. Please check back later.')
    : checkout === 'unavailable' ? (chinese ? '暂时无法打开付款页面，请稍后重试。' : 'Checkout is temporarily unavailable. Please try again.')
    : canceled ? (chinese ? '已返回投放页面，付款未完成。' : 'You left checkout without completing payment.') : undefined;
  return <SponsorOffer language={language} report={report} available={inventory?.available} notice={notice} />;
}
