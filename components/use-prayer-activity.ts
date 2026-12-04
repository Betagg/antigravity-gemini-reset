"use client";

import { useEffect, type RefObject } from "react";
import { consumePrayerActivity, PRAYER_ACTIVITY_POLL_MS } from "@/lib/prayer-activity.mjs";

export function usePrayerActivity(eventId: string, ownIds: RefObject<Set<string>>, onCountry: (country: string) => void) {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let stopped = false, generation = 0, cursor: number | null = null, delay = PRAYER_ACTIVITY_POLL_MS;
    let request: AbortController | null = null;
    let poll: ReturnType<typeof setTimeout> | undefined, animation: ReturnType<typeof setTimeout> | undefined;
    const seen = new Set<string>(), pending: string[] = [];
    function animate() {
      animation = undefined;
      if (stopped || document.hidden || !pending.length) return;
      onCountry(pending.shift()!);
      if (pending.length) animation = setTimeout(animate, 550);
    }
    async function refresh() {
      if (stopped || document.hidden || request) return;
      const controller = new AbortController(), version = generation;
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const query = new URLSearchParams({ eventId });
        if (cursor !== null) query.set("after", String(cursor));
        const response = await fetch(`/api/prayers/activity?${query}`, { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("unavailable");
        const data = await response.json();
        if (stopped || document.hidden || version !== generation) return;
        const next = consumePrayerActivity(eventId, cursor, data, ownIds.current, seen);
        if (!next) throw new Error("invalid activity");
        cursor = next.cursor;
        delay = PRAYER_ACTIVITY_POLL_MS;
        pending.push(...next.countries);
        // Bound both animation work and backlog; don't fill the screen at peaks.
        pending.splice(0, Math.max(0, pending.length - 4));
        if (!animation && pending.length) animate();
      } catch {
        if (version === generation) delay = Math.min(delay * 2, 15000);
      } finally {
        clearTimeout(timeout);
        if (request === controller) request = null;
        if (!stopped && !document.hidden && version === generation) poll = setTimeout(refresh, delay);
      }
    }
    function restart() {
      generation++;
      request?.abort(); request = null;
      clearTimeout(poll); clearTimeout(animation); animation = undefined;
      pending.length = 0; cursor = null; seen.clear(); delay = PRAYER_ACTIVITY_POLL_MS;
      if (!document.hidden) void refresh();
    }
    void refresh();
    document.addEventListener("visibilitychange", restart);
    window.addEventListener("focus", restart);
    return () => {
      stopped = true; generation++; request?.abort();
      clearTimeout(poll); clearTimeout(animation);
      document.removeEventListener("visibilitychange", restart);
      window.removeEventListener("focus", restart);
    };
  }, [eventId, ownIds, onCountry]);
}
