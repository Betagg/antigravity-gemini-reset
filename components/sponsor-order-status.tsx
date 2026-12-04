import type { Language } from '@/lib/i18n';
import { orderStatus } from '@/lib/sponsor-core.mjs';
import type { SponsorOrder } from '@/lib/sponsor-store';
import styles from './advertise-page.module.css';

export function SponsorOrderStatus({ language, order, test }: { language: Language; order: SponsorOrder; test: boolean }) {
  const zh = language.startsWith('zh');
  const status = orderStatus(order);
  const labels: Record<string, [string, string]> = {
    paid_materials_received: ['素材已收到，等待审核', 'Artwork received · awaiting review'],
    scheduled: ['审核通过，等待上线', 'Approved · scheduled'], live: ['广告正在展示', 'Your ad is live'],
    paused: ['广告已暂停', 'Your ad is paused'], expired: ['本期投放已结束', 'Your placement has ended'],
    closed: ['订单已关闭', 'Order closed'], refunded: ['付款已退款', 'Payment refunded'],
  };
  const title = labels[status]?.[zh ? 0 : 1] ?? (zh ? '订单状态' : 'Order status');
  const date = (value: string) => new Intl.DateTimeFormat(zh ? language : 'en', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(value));
  return <main className={styles.page}>
    <a className={styles.back} href={language === 'en' ? '/' : `/${language}`}>{zh ? '← 返回重置监控' : '← Back to tracker'}</a>
    <header className={styles.header}>
      <span>Antigravity Reset</span><h1>{title}</h1>
      {test && <p className={styles.testBadge}>{zh ? 'Stripe 测试订单 · 不会在正式站展示' : 'Stripe test order · excluded from the public site'}</p>}
      <p>{zh ? '保留此页面，即可回来查看审核和排期状态。' : 'Keep this page to check your review and placement status.'}</p>
    </header>
    <div className={styles.preview}><a href={order.destination_url} className={styles.card} target="_blank" rel="noopener noreferrer">
      <img src={order.logo} width={20} height={20} alt="" /><strong>{order.name}</strong><span>{order.description}</span>
    </a></div>
    {order.starts_at && order.ends_at && <p className={styles.note}>{date(order.starts_at)} → {date(order.ends_at)} · UTC</p>}
    <p className={styles.note}>{zh ? '投放时长从审核通过后的开始时间计算。' : 'Your paid duration begins at the approved start time.'}</p>
  </main>;
}
