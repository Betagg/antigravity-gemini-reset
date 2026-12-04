"use client";

import { useRef, useState } from "react";
import type { Language } from "@/lib/i18n";

import styles from "./advertise-page.module.css";

const copy = {
  en: {
    home: "Back to tracker", title: "Your next users are here.",
    intro: "A small sidebar card for developers who build with AI.",
    name: "Product name", logo: "Logo", description: "One-line description", url: "Destination URL", email: "Contact email",
    logoHint: "PNG, JPG or WebP · up to 256 KB", preview: "Card preview",
    product: "Your product", tagline: "One short sentence about your product",
    plan: "Choose your placement", weekly: "7 days", monthly: "30 days", recommended: "Best value",
    note: "One-time payment. We’ll email you to confirm the artwork and start date. Tracking parameters in your destination URL are preserved.",
    next: "Continue to Stripe", saving: "Saving your card…", error: "Could not save. Please try again.",
    imageError: "Choose a PNG, JPG or WebP image up to 256 KB.", logoRequired: "Please upload your logo.",
    secure: "Secure checkout with Stripe", payment: "Checkout displays our merchant name BLUE BOX AI.",
  },
  "zh-CN": {
    home: "返回重置监控", title: "让开发者看见你的产品",
    intro: "在 AGY 侧栏展示一张简洁的产品卡片。",
    name: "产品名称", logo: "Logo", description: "一句话介绍", url: "跳转链接", email: "联系邮箱",
    logoHint: "PNG、JPG 或 WebP · 最大 256 KB", preview: "卡片预览",
    product: "你的产品", tagline: "用一句短文案介绍你的产品",
    plan: "选择投放时长", weekly: "7 天", monthly: "30 天", recommended: "更划算",
    note: "一次性付款。我们会通过邮件确认素材和开始日期。跳转链接中的 UTM 等追踪参数会完整保留。",
    next: "前往 Stripe 支付", saving: "正在保存卡片…", error: "保存失败，请重试。",
    imageError: "请选择不超过 256 KB 的 PNG、JPG 或 WebP 图片。", logoRequired: "请上传产品 Logo。",
    secure: "通过 Stripe 安全付款", payment: "结账页商户名显示为 BLUE BOX AI。",
  },
  "zh-TW": {
    home: "返回重置監控", title: "讓開發者看見你的產品",
    intro: "在 AGY 側欄展示一張簡潔的產品卡片。",
    name: "產品名稱", logo: "Logo", description: "一句話介紹", url: "跳轉連結", email: "聯絡信箱",
    logoHint: "PNG、JPG 或 WebP · 最大 256 KB", preview: "卡片預覽",
    product: "你的產品", tagline: "用一句短文案介紹你的產品",
    plan: "選擇投放時長", weekly: "7 天", monthly: "30 天", recommended: "更划算",
    note: "一次性付款。我們會透過郵件確認素材和開始日期。跳轉連結中的 UTM 等追蹤參數會完整保留。",
    next: "前往 Stripe 付款", saving: "正在儲存卡片…", error: "儲存失敗，請重試。",
    imageError: "請選擇不超過 256 KB 的 PNG、JPG 或 WebP 圖片。", logoRequired: "請上傳產品 Logo。",
    secure: "透過 Stripe 安全付款", payment: "結帳頁商戶名顯示為 BLUE BOX AI。",
  },
};

export function AdvertisePage({ language, sessionId, days, test = false, initial }: { language: Language; sessionId: string; days: number; test?: boolean;
  initial?: { name: string; description: string; url: string; logo: string; note: string } }) {
  const t = copy[language as keyof typeof copy] ?? copy.en;
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [url, setUrl] = useState(initial?.url ?? "");

  const [logo, setLogo] = useState(initial?.logo ?? "");
  const [received, setReceived] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const uploadVersion = useRef(0);

  async function readLogo(file?: File) {
    const version = ++uploadVersion.current;
    setLogo("");
    setError("");
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 256 * 1024) {
      setError(t.imageError);
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      bitmap.close();
      const reader = new FileReader();
      reader.onload = () => { if (version === uploadVersion.current) setLogo(String(reader.result)); };
      reader.onerror = () => { if (version === uploadVersion.current) setError(t.imageError); };
      reader.readAsDataURL(file);
    } catch { if (version === uploadVersion.current) setError(t.imageError); }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!logo) { setError(t.logoRequired); return; }
    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/sponsor-orders", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, name, description, url, logo, language }),
        signal: AbortSignal.timeout(15000),
      });
      const result = await response.json() as { received?: boolean };
      if (!response.ok || !result.received) throw Error();
      setReceived(true);
      window.location.reload();
    } catch {
      setError(t.error);
      setBusy(false);
    }
  }

  const chinese = language.startsWith("zh");
  if (received) return <main className={styles.page}><h1>{chinese ? "素材已收到" : "Artwork received"}</h1><p>{chinese ? '正在打开订单状态…' : 'Opening your order status…'}</p></main>;
  return <main className={styles.page}>
    <a className={styles.back} href={language === "en" ? "/" : `/${language}`}>{t.home}</a>
    <header className={styles.header}><span>Antigravity Reset</span><h1>{chinese ? "提交广告素材" : "Submit your artwork"}</h1><p>{chinese ? `已付款 · ${days} 天投放` : `Paid · ${days}-day placement`}</p></header>
    {test && <p className={styles.testBadge}>{chinese ? 'Stripe 测试模式 · 不会实际扣款' : 'Stripe test mode · no real charge'}</p>}
    {initial?.note && <p role="status" className={styles.note}>{chinese ? '请修改素材：' : 'Changes requested: '}{initial.note}</p>}
    <form className={styles.layout} onSubmit={submit}>
      <fieldset className={styles.fields} disabled={busy}>
        <label>{t.name}<input required maxLength={32} value={name} onChange={e => setName(e.target.value)} autoComplete="organization" /></label>
        <label>{t.logo}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => void readLogo(e.target.files?.[0])} aria-describedby="logo-hint" /><small id="logo-hint">{t.logoHint}</small></label>
        <label>{t.description}<input required maxLength={56} value={description} onChange={e => setDescription(e.target.value)} /></label>
        <label>{t.url}<input type="url" required maxLength={2048} value={url} onChange={e => setUrl(e.target.value)} placeholder="https://yourproduct.com/?utm_source=agy" /></label>
        <p className={styles.note}>{chinese ? '审核和排期结果可在本页面查看，投放时长从正式开始展示时计算。链接中的 UTM 参数会保留。' : 'Return to this page for review and scheduling updates. Your paid duration begins when the placement starts. UTM parameters are preserved.'}</p>
      </fieldset>
      <div className={styles.review}>
        <span className={styles.label}>{t.preview}</span>
        <div className={styles.preview}>
          <div className={styles.card}>
            {logo ? <img src={logo} width={20} height={20} alt="" /> : <span className={styles.placeholder}>+</span>}
            <strong>{name || t.product}</strong><span>{description || t.tagline}</span>
          </div>
        </div>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <button className={styles.pay} type="submit" disabled={busy}>{busy ? t.saving : chinese ? "提交素材" : "Submit artwork"}</button>
      </div>
    </form>
  </main>;
}
