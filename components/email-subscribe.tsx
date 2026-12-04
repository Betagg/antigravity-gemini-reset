"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Mail, X } from "lucide-react";
import type { Language } from "@/lib/i18n";
import { trackEvent } from "@/lib/analytics";
const labels = {
  ar: ["تنبيهات البريد الإلكتروني", "عنوان البريد الإلكتروني", "اشترك في التنبيهات", "تحقّق من بريدك لتأكيد الاشتراك. إذا كنت مشتركًا بالفعل، فلا يلزم التأكيد مجددًا.", "تعذّر الإرسال. حاول مرة أخرى لاحقًا.", "طلبات كثيرة. حاول بعد قليل.", "إغلاق", "جارٍ الإرسال…", "خدمة البريد الإلكتروني غير مفعّلة بعد"],
 "zh-CN":["邮件提醒","邮箱地址","订阅提醒","请查看邮箱并确认订阅，已有订阅无需重复确认。","发送失败，请稍后重试。","请求过多，请稍后再试。","关闭","发送中…","邮件服务尚未启用"],
 "zh-TW":["郵件提醒","電子郵件","訂閱提醒","請查看信箱並確認訂閱，已訂閱者不需重複確認。","傳送失敗，請稍後再試。","請求過多，請稍後再試。","關閉","傳送中…","郵件服務尚未啟用"],
 en:["Email alerts","Email address","Get alerts","Check your inbox to confirm. Already subscribed? You’re all set.","Could not send. Please try again later.","Too many requests. Try again later.","Close","Sending…","Email service is not enabled yet"],
 es:["Alertas por correo","Correo electrónico","Recibir avisos","Revisa tu correo para confirmar. Si ya estás suscrito, no hace falta repetirlo.","No se pudo enviar. Inténtalo más tarde.","Demasiadas solicitudes.","Cerrar","Enviando…","El servicio de correo aún no está habilitado"],
 ja:["メール通知","メールアドレス","通知を受け取る","受信メールで登録を確認してください。登録済みの場合は再確認不要です。","送信できません。後でもう一度お試しください。","リクエストが多すぎます。","閉じる","送信中…","メール通知はまだ有効ではありません"],
 ko:["이메일 알림","이메일 주소","알림 받기","받은 메일에서 구독을 확인하세요. 이미 구독 중이면 다시 확인할 필요가 없습니다.","전송 실패. 나중에 다시 시도하세요.","요청이 너무 많습니다.","닫기","전송 중…","이메일 서비스가 아직 활성화되지 않았습니다"],
};
export function EmailSubscribe({
 language,
 triggerClassName = "email-trigger telegram-inline button",
 showLabel = false,
}: {
 language: Language;
 triggerClassName?: string;
 showLabel?: boolean;
}) {
 const t = labels[language];
 const trigger = useRef<HTMLButtonElement>(null);
 const dialog = useRef<HTMLDialogElement>(null);
 const [isOpen, setIsOpen] = useState(false);
 const [email,setEmail]=useState(""),[website,setWebsite]=useState(""),[busy,setBusy]=useState(false),[sent,setSent]=useState(false),[error,setError]=useState(""),[ready,setReady]=useState<boolean|null>(null);
 const positionDialog = useCallback(() => {
   const anchor = trigger.current;
   const panel = dialog.current;
   if (!anchor || !panel?.open) return;

   const viewport = window.visualViewport;
   const viewportLeft = viewport?.offsetLeft ?? 0;
   const viewportTop = viewport?.offsetTop ?? 0;
   const viewportWidth = viewport?.width ?? document.documentElement.clientWidth;
   const viewportBottom = viewportTop + (viewport?.height ?? window.innerHeight);
   const anchorRect = anchor.getBoundingClientRect();
   const gap = 8;
   const sideMargin = 16;

   panel.style.setProperty("--email-viewport-width", `${viewportWidth}px`);
   const width = panel.offsetWidth;
   const left = Math.max(viewportLeft + sideMargin, Math.min(
     anchorRect.left + (anchorRect.width - width) / 2,
     viewportLeft + viewportWidth - width - sideMargin,
   ));
   const topLimit = viewportTop + gap;
   const bottomLimit = viewportBottom - gap;
   const below = Math.max(topLimit, anchorRect.bottom + gap);
   const above = Math.min(bottomLimit, anchorRect.top - gap);
   const spaceBelow = bottomLimit - below;
   const spaceAbove = above - topLimit;
   const panelHeight = panel.scrollHeight + panel.offsetHeight - panel.clientHeight;
   const placeAbove = panelHeight > spaceBelow && spaceAbove > spaceBelow;
   const maxHeight = Math.max(0, placeAbove ? spaceAbove : spaceBelow);

   panel.style.left = `${left}px`;
   panel.style.top = `${placeAbove ? above - Math.min(panelHeight, maxHeight) : below}px`;
   panel.style.maxHeight = `${maxHeight}px`;
 }, []);

 useEffect(() => {
   const panel = dialog.current;
   if (!isOpen || !panel) return;
   const viewport = window.visualViewport;
   const observer = new ResizeObserver(positionDialog);
   observer.observe(panel);
   if (trigger.current) observer.observe(trigger.current);
   window.addEventListener("resize", positionDialog);
   window.addEventListener("scroll", positionDialog, { passive: true });
   viewport?.addEventListener("resize", positionDialog);
   viewport?.addEventListener("scroll", positionDialog);
   return () => {
     observer.disconnect();
     window.removeEventListener("resize", positionDialog);
     window.removeEventListener("scroll", positionDialog);
     viewport?.removeEventListener("resize", positionDialog);
     viewport?.removeEventListener("scroll", positionDialog);
   };
 }, [isOpen, positionDialog]);

 async function open() {
   const panel = dialog.current;
   if (!panel || panel.open) return;
   panel.showModal();
   positionDialog();
   setIsOpen(true);
   trackEvent("email_subscribe_open");
   try {
     const response = await fetch("/api/email/subscribe", { cache: "no-store" });
     const data = await response.json() as { enabled: boolean };
     setReady(data.enabled);
   } catch {
     setReady(false);
   }
 }
 async function submit(e:React.FormEvent){e.preventDefault();if(busy)return;setBusy(true);setError("");try{const r=await fetch("/api/email/subscribe",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,locale:language,website}),signal:AbortSignal.timeout(20000)});if(!r.ok){setError(r.status===429?t[5]:t[4]);return;}if(!website)trackEvent("email_subscribe_requested");setSent(true);setEmail("");}catch{setError(t[4]);}finally{setBusy(false);}}
 return <><button ref={trigger} type="button" aria-haspopup="dialog" aria-expanded={isOpen} className={triggerClassName} aria-label={t[0]} title={t[0]} onClick={()=>void open()}><Mail size={showLabel ? 16 : 19} aria-hidden="true"/><span>{showLabel ? t[0] : language === "ar" ? "البريد" : "email"}</span></button>
 <dialog ref={dialog} className="prayer-sync-dialog email-dialog" aria-label={t[0]} onClose={() => setIsOpen(false)} onClick={event => {
   if (event.target !== event.currentTarget || busy) return;
   const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
   if (event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom) {
     event.currentTarget.close();
   }
 }}>
 <button type="button" className="email-close" aria-label={t[6]} onClick={()=>dialog.current?.close()}><X size={20}/></button>
 {sent?<p role="status">{t[3]}</p>:<form onSubmit={submit}><div className="email-form-row"><input aria-label={t[1]} type="email" dir="ltr" name="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" disabled={busy||ready!==true}/><button type="submit" disabled={busy||ready!==true}>{busy?t[7]:t[2]}</button></div><div className="email-honeypot" aria-hidden="true"><input name="website" tabIndex={-1} autoComplete="off" value={website} onChange={e=>setWebsite(e.target.value)}/></div>{ready===false&&<p role="status">{t[8]}</p>}{error&&<p role="alert">{error}</p>}</form>}
 </dialog></>;
}
