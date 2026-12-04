"use client";
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Language } from '@/lib/i18n';
import { trackEvent } from '@/lib/analytics';

export function SponsorCheckoutForm({ language, plan, children, buttonClassName, buttonLabel, buttonContent, disabled = false }:
  { language: Language; plan?: 'weekly' | 'monthly'; children?: ReactNode; buttonClassName: string; buttonLabel: string; buttonContent?: ReactNode; disabled?: boolean }) {
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const reset = () => { submitting.current = false; setBusy(false); };
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);
  return <form method="post" action="/api/sponsor-checkout" onSubmit={event => {
    if (submitting.current) { event.preventDefault(); return; }
    submitting.current = true;
    trackEvent('checkout_started', { plan: plan ?? 'choose_at_checkout' });
    setBusy(true);
  }}>
    <input type="hidden" name="language" value={language} />
    {plan && <input type="hidden" name="plan" value={plan} />}
    {children}
    <button className={buttonClassName} type="submit" disabled={busy || disabled} aria-label={buttonLabel} title={buttonLabel}
      data-analytics-event="advertise_open" data-placement={plan ? 'sidebar' : 'advertise_page'}>
      {busy ? (language.startsWith('zh') ? '正在前往付款…' : 'Opening checkout…') : buttonContent ?? buttonLabel}
    </button>
  </form>;
}
