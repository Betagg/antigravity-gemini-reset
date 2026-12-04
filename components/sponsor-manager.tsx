"use client";
import { useState } from 'react';
import Link from 'next/link';
import type { SponsorOrder } from '@/lib/sponsor-store';
import styles from './sponsor-manager.module.css';

type Order = SponsorOrder & { displayStatus: string };
const labels: Record<string, string> = { paid_materials_received: '待审核', changes_requested: '待修改', scheduled: '已排期', live: '展示中', paused: '已暂停', closed: '已关闭', expired: '已到期', refunded: '已退款' };
export function SponsorManager() {
  const [token, setToken] = useState('');
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [awaiting, setAwaiting] = useState<{id: string; email: string; plan: string; live_mode: number; resumeUrl: string}[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function load() {
    const response = await fetch('/api/sponsor-admin', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
    if (!response.ok) throw Error(response.status === 401 ? '管理凭证无效。' : '暂时无法读取订单，请重试。');
    const data = await response.json() as { orders: Order[]; awaitingArtwork: typeof awaiting };
    setOrders(data.orders); setAwaiting(data.awaitingArtwork);
  }
  async function login(event?: React.FormEvent) {
    event?.preventDefault(); setBusy(true); setError('');
    try { await load(); } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function act(event: React.FormEvent<HTMLFormElement>, order: Order) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    const data = new FormData(event.currentTarget);
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
    try {
      const starts = String(data.get('startsAt') || '');
      const response = await fetch('/api/sponsor-admin', { method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: order.id, action, ...(starts ? { startsAt: new Date(starts).toISOString() } : {}), note: data.get('note') || undefined }),
      });
      if (!response.ok) {
        const result = await response.json() as { error?: string };
        throw Error(result.error ?? '操作失败，请重试。');
      }
      await load(); setMessage('已保存，前台将在一分钟内更新。');
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <main className={styles.page}>
    <Link href="/zh-CN/advertise">← 广告投放页面</Link>
    <header><span>AGY · 广告运营</span><h1>广告管理</h1><p>审核素材、安排展示时间和管理投放状态。</p></header>
    {orders === null ? <form className={styles.login} onSubmit={login}>
      <label>管理凭证<input type="password" autoComplete="off" required value={token} onChange={event => setToken(event.target.value)} /></label>
      <p>凭证只保留在当前页面内存中，刷新后需要重新输入。</p><button disabled={busy}>{busy ? '正在读取…' : '查看订单'}</button>
    </form> : <>
      <nav><button onClick={() => void login()} disabled={busy}>刷新订单</button><button onClick={() => { setToken(''); setOrders(null); setAwaiting([]); }}>退出</button></nav>
      {awaiting.length > 0 && <section className={styles.waiting}><h2>已付款，等待提交素材（{awaiting.length}）</h2>{awaiting.map(payment => <p key={payment.id}>{payment.email} · {payment.plan === 'monthly' ? '30 天' : '7 天'}{!payment.live_mode && ' · 测试订单'} · <a href={payment.resumeUrl} target="_blank" rel="noopener noreferrer">继续提交素材 ↗</a></p>)}</section>}
      {orders.length === 0 && <p>还没有收到广告素材。</p>}
      {orders.map(order => <article className={styles.order} key={order.id}>
        <div className={styles.heading}><h2>{order.name}</h2><span>{labels[order.displayStatus] ?? order.displayStatus}{!order.live_mode && ' · 测试'}</span></div>
        <div className={styles.layout}>
          <a className={styles.card} href={order.destination_url} target="_blank" rel="noopener noreferrer"><img src={order.logo} width={24} height={24} alt="" /><strong>{order.name}</strong><span>{order.description}</span></a>
          <dl><dt>跳转链接</dt><dd><a href={order.destination_url} target="_blank" rel="noopener noreferrer">{order.destination_url}</a></dd><dt>付款邮箱</dt><dd>{order.email}</dd><dt>投放</dt><dd>{order.plan === 'monthly' ? '30 天 · $299' : '7 天 · $139'} · 席位 {order.slot ?? '待分配'}</dd>
            {order.starts_at && <><dt>展示时间（本地时区）</dt><dd>{new Date(order.starts_at).toLocaleString()} → {order.ends_at && new Date(order.ends_at).toLocaleString()}</dd></>}
            {order.review_note && <><dt>修改意见</dt><dd>{order.review_note}</dd></>}
          </dl>
        </div>
        <form onSubmit={event => void act(event, order)}>
          <fieldset disabled={busy}>
            {order.payment_status === 'paid' && order.status === 'paid_materials_received' && <>
              <label>开始时间（留空则立即开始）<input name="startsAt" type="datetime-local" /></label>
              <label>修改意见<textarea name="note" maxLength={500} /></label>
              <div className={styles.actions}><button name="action" value="approve">审核通过并排期</button><button name="action" value="request-changes">要求修改素材</button></div>
            </>}
            <div className={styles.actions}>
              {order.payment_status === 'paid' && ['live','scheduled'].includes(order.displayStatus) && <button name="action" value="pause">暂停展示</button>}
              {order.payment_status === 'paid' && order.displayStatus === 'paused' && <button name="action" value="resume">恢复展示</button>}
              {!['closed', 'expired', 'refunded'].includes(order.displayStatus) && <button name="action" value="close">结束投放并释放席位</button>}
            </div>
          </fieldset>
        </form>
      </article>)}
      <p className={styles.hint}>测试订单只在本地预览展示。暂停不会延长原定排期；结束投放不自动退款，退款在 Stripe 内处理。</p>
    </>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {message && <p role="status">{message}</p>}
  </main>;
}
