"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { trackEvent } from "@/lib/analytics";
import { createAdViewability } from "@/lib/ad-viewability.mjs";

function reportingDay() {
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: string) => parts.find(p => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function AdLink({ slot, adId, name, href, className, children }: {
  slot: string; adId: string; name: string; href: string; className?: string; children: ReactNode;
}) {
  const link = useRef<HTMLAnchorElement>(null);
  const controller = useRef<ReturnType<typeof createAdViewability> | null>(null);
  const properties = () => ({ ad_slot: slot, ad_id: adId, ad_name: name, report_date: reportingDay() });

  useEffect(() => {
    const node = link.current;
    if (!node) return;
    const state = createAdViewability({ day: reportingDay, emit: reason => trackEvent("ad_impression", { ...properties(), viewability: reason }) });
    controller.current = state;
    const visibility = () => state.visibility(!document.hidden);
    visibility();
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => {
      state.intersection(entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.5));
    }, { threshold: [0, 0.5] });
    observer?.observe(node);
    document.addEventListener("visibilitychange", visibility);
    const midnight = setInterval(() => state.refresh(), 30_000);
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      clearInterval(midnight);
      state.dispose();
      controller.current = null;
    };
    // A new creative in the same slot owns its own exposure measurement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot, adId, name]);

  function click() {
    // A quick deliberate click also proves an exposure, even before one second.
    if (controller.current) controller.current.click();
    else trackEvent("ad_impression", { ...properties(), viewability: "click" });
    trackEvent("ad_click", { ...properties(), ad_click_id: crypto.randomUUID() });
  }
  return <a ref={link} href={href} className={className} target="_blank" rel="sponsored noopener noreferrer"
    data-ad-slot={slot} data-ad-id={adId} onClick={click} onAuxClick={event => { if (event.button === 1) click(); }}>
    {children}
  </a>;
}
