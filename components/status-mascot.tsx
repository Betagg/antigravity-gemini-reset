"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { pedalLegPath } from "@/lib/mascot.mjs";

import { RestingMascot } from "@/components/resting-mascot";
import { copy, type Language } from "@/lib/i18n";

type Phase = "sprint" | "cruise" | "rest";

export function StatusMascot({ phase, speed, language }: { phase: Phase; speed: number; language: Language }) {
  const [moving, setMoving] = useState(false);
  const scene = useRef<SVGSVGElement>(null);
  const lastPedalPeriod = useRef<number | null>(null);
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setMoving(!preference.matches && !document.hidden);
    sync();
    preference.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => { preference.removeEventListener("change", sync); document.removeEventListener("visibilitychange", sync); };
  }, []);
  const sprint = phase === "sprint";
  const basePeriod = sprint ? 0.42 : 1.15;
  const pedalPeriod = basePeriod / speed;
  useLayoutEffect(() => {
    const svg = scene.current;
    if (!svg || !moving) {
      lastPedalPeriod.current = null;
      return;
    }
    // Keep the pedals at the same point in their turn when the SVG duration changes.
    if (lastPedalPeriod.current !== null && pedalPeriod !== lastPedalPeriod.current) {
      svg.setCurrentTime(svg.getCurrentTime() * pedalPeriod / lastPedalPeriod.current);
    }
    lastPedalPeriod.current = pedalPeriod;
    for (const animation of svg.getAnimations({ subtree: true })) {
      animation.updatePlaybackRate(speed);
    }
  }, [moving, phase, pedalPeriod, speed]);

  const t = copy[language];
  const label = sprint ? t.mascotSprint : phase === "cruise" ? t.mascotCruise : t.mascotRest;
  if (phase === "rest") return <figure className={`status-mascot rest ${moving ? "is-moving" : "is-still"}`} data-state="rest">
    <RestingMascot label={label} language={language} />
    <figcaption><svg className="note-arrow" viewBox="0 0 72 48" aria-hidden="true"><path d="M68 5Q42 42 6 27m0 0 13-7M6 27l11 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg><span>{label}</span></figcaption>
  </figure>;
  const leg = (offset: number, color: string, width: number) => {
    const values = Array.from({ length: 17 }, (_, i) => pedalLegPath(i * Math.PI / 8 + offset, sprint)).join(";");
    return <path d={pedalLegPath(offset, sprint)} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {moving && <animate attributeName="d" values={values} dur={`${pedalPeriod}s`} repeatCount="indefinite" />}
    </path>;
  };
  return <figure className={`status-mascot ${phase} ${moving ? "is-moving" : "is-still"}`} data-state={phase} style={{ "--ride-duration": `${basePeriod}s`, "--scene-duration": sprint ? "6s" : "9s" } as CSSProperties}>
    <svg ref={scene} className="mascot-drawing riding-scene" viewBox="0 0 390 310" role="img" aria-label={`${label} · Google / OpenAI / Anthropic`}>
      <path className="riding-ground" d="M25 285q88-2 164 0t173-1" fill="none" stroke="currentColor" strokeWidth="1" opacity=".14" />
      <g className="riding-rivals" aria-hidden="true">
        {(["openai", "anthropic"] as const).map((brand, index) => <g
          key={brand}
          className={`riding-rival riding-rival-${brand}`}
          style={{ "--rival-delay": index ? "calc(var(--scene-duration) * -.5)" : "0s" } as CSSProperties}
        >
          <g transform="translate(0 286)">
            <g className="riding-rival-squash">
              <image href={`/mascots/${brand}-blob.webp`} x="-55" y="-73" width="110" height="73" />
            </g>
            <g className="riding-impact" fill="none" stroke="#e7b82e" strokeWidth="3" strokeLinecap="round">
              <path d="m-40-23-7-7m9 17-11-1m89-9 7-7m-9 17 11-1" />
            </g>
          </g>
        </g>)}
      </g>
      <g className="bike-overrun">
      <g stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <g className="speed-lines"><path d={sprint ? "M33 109h52M17 134h44M37 157h35M18 189h33" : "M44 164h23M33 184h16"} /></g>
          {[100, 287].map((cx) => <g key={cx} className="bike-wheel" style={{ transformOrigin: `${cx}px 216px` }}>
            <circle cx={cx} cy="216" r="56" strokeWidth="3.2" /><circle cx={cx} cy="216" r="52.5" strokeWidth=".7" opacity=".55" />
            <path d={`M${cx - 39} 186q-11 15-10 31m${cx + 40} 246q8-12 9-26M${cx - 12} 214l24 4m-10-14-4 25`} strokeWidth="1.7" />
          </g>)}
          <path d="m100 216 53-65 29 63-82 2m53-65 111-2-82 65m82-65 23 67m-23-67-7-26 20-5m-125 31-5-15m-16 0h31" strokeWidth="3" />
          <circle cx="182" cy="214" r="11" />
          {leg(Math.PI, "currentColor", 11)}{leg(Math.PI, "var(--paper)", 5.5)}
          <g className="rider-torso">
            <path d={sprint ? "M151 144q-17-8-8-23 19-32 61-44l31 10-2 24q-32-1-51 31-14 14-31 2Z" : "M150 146q-18-6-10-25l24-55q12-22 34-16l17 18-15 27q-20 12-28 42-5 16-22 9Z"} fill="var(--paper)" />
            <path d={sprint ? "M204 91q15 23 47 28l22-1q12 1 9 10-1 7-13 5l-18-2q-39 0-62-27" : "M189 76q20 31 65 44l19-2q12 1 9 10-1 7-13 5l-20-2q-42-7-73-35"} fill="var(--paper)" />
            <path d="m270 122 1 8m6-8 1 7" strokeWidth="1.6" />
            <ellipse cx={sprint ? 231 : 204} cy={sprint ? 70 : 44} rx="26" ry="23" fill="var(--paper)" />
            <path d={sprint ? "m236 66 1 1m12 5 1 1m-15 6q7 7 14 0" : "m209 40 1 1m12 5 1 1m-15 6q7 7 14 0"} />
            {sprint && <g className="sweat"><path d="M213 33q-18-16-10-16 8 1 10 16Zm-24 8q-21-6-16-12 6-3 16 12Z" /></g>}
          </g>
          {leg(0, "currentColor", 12)}{leg(0, "var(--paper)", 6.5)}
      </g>
      </g>
    </svg>
    <figcaption><svg className="note-arrow" viewBox="0 0 72 48" aria-hidden="true"><path d="M68 5Q42 42 6 27m0 0 13-7M6 27l11 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg><span>{label}</span></figcaption>
  </figure>;
}
