"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Language } from "@/lib/i18n";

const hints: Record<Language, [string, string]> = {
  ar: ["ساعدني على الجلوس قليلًا…", "اسحب الشخصية لأعلى لمساعدتها على الجلوس، أو اضغط Enter أو مفتاح المسافة"],
  en: ["Drag me up. I'll try to sit.", "Help the little person sit up. Drag upward, or press Enter or Space."],
  "zh-CN": ["拉我起来…我再坐一会儿", "向上拖动身体扶小人坐好，也可按回车或空格"],
  "zh-TW": ["拉我起來…我再坐一會兒", "向上拖動身體扶小人坐好，也可按 Enter 或空白鍵"],
  es: ["Levántame… intentaré sentarme.", "Arrastra hacia arriba o pulsa Intro o Espacio para sentarlo."],
  ja: ["起こして…少しだけ座るよ", "体を上にドラッグ、または Enter・スペースキーで起こす"],
  ko: ["일으켜 줘…잠깐 앉아 볼게", "몸을 위로 드래그하거나 Enter 또는 스페이스를 누르세요"],
};
const clamp = (value: number) => Math.max(0, Math.min(1, value));

export function RestingMascot({ label, language }: { label: string; language: Language }) {
  const [pose, setPose] = useState(0);
  const [dragging, setDragging] = useState(false);
  const poseRef = useRef(0);
  const pointer = useRef<{ id: number; x: number; y: number; start: number; scale: number } | null>(null);
  const frame = useRef(0);
  const delay = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const update = (value: number) => { poseRef.current = value; setPose(value); };
  const stop = () => { cancelAnimationFrame(frame.current); clearTimeout(delay.current); };
  useEffect(() => () => { cancelAnimationFrame(frame.current); clearTimeout(delay.current); }, []);
  function slide() {
    stop();
    const from = poseRef.current;
    if (!from) return;
    // Direct manipulation still works with reduced motion; the automatic fall is immediate.
    delay.current = setTimeout(() => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) { update(0); return; }
      const started = performance.now();
      const animate = (now: number) => {
        const t = clamp((now - started) / 1900);
        update(from * (1 - t * t));
        if (t < 1) frame.current = requestAnimationFrame(animate);
      };
      frame.current = requestAnimationFrame(animate);
    }, 650);
  }
  function start(event: PointerEvent<SVGGElement>) {
    if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.preventDefault(); stop();
    const svg = event.currentTarget.ownerSVGElement!;
    svg.focus({ preventScroll: true }); svg.setPointerCapture(event.pointerId);
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, start: poseRef.current, scale: 390 / svg.getBoundingClientRect().width };
    setDragging(true);
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    const drag = pointer.current;
    if (!drag || drag.id !== event.pointerId) return;
    const lift = (drag.y - event.clientY + (event.clientX - drag.x) * .25) * drag.scale;
    update(clamp(drag.start + lift / 105));
  }
  function release(event: PointerEvent<SVGSVGElement>) {
    if (pointer.current?.id !== event.pointerId) return;
    pointer.current = null; setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    slide();
  }
  const p = (rest: number, seated: number) => rest + (seated - rest) * pose;
  const pair = (rx: number, ry: number, sx: number, sy: number) => `${p(rx, sx).toFixed(2)} ${p(ry, sy).toFixed(2)}`;
  const headX = p(301, 294), headY = p(127, 84);
  const inkOpacity = clamp(pose * 12);
  return <div className={`rest-interaction ${dragging ? "is-dragging" : ""}`} data-pose={pose.toFixed(3)}>
    <svg className="mascot-drawing resting-mascot" viewBox="0 0 390 260" role="button" tabIndex={0} aria-label={hints[language][1]}
      onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
      onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); if (event.repeat || pointer.current) return; stop(); update(1); slide(); } }}>
      <title>{label}</title>
      <image className="rest-original" href="/images/mascot-rest-redrawn-v2.webp" width="390" height="260" opacity={1 - inkOpacity} pointerEvents="none" />
      <g opacity={inkOpacity} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="var(--paper)" pointerEvents="none">
        <path d="M294 144 331 68q3-6 11-6l30 1q9 2 3 9l-44 76-10 15M329 72q15-3 30 0" fill="none" />
        <path d="M245 166q30-12 71-8l12 6q-16 16-57 16-25 0-31-7Z" />
        <path d="M285 179v35m-3-1q-2 8-26 10l-17 6m47-15 25 13 14 2m-39-13-2 20m-4-21-16 16m22-17 17 26" fill="none" />
        <path d="M237 230q-4-5-7 0v6q6 3 7-6Zm25 3q-5-3-5 2l2 5q5 0 3-7Zm23 4q-5-2-5 3l3 4q5-1 2-7Zm20 4q-3-4-6-1l1 6q6 1 5-5Zm22-10q-4-3-6 0l1 6q6 1 5-6Z" />
      </g>
      <g className="draggable-person" onPointerDown={start} stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" fill="var(--paper)">
        {/* A broad invisible body target keeps the original drawing easy to grab. */}
        <path d={`M${pair(40,231,210,243)} Q${pair(150,174,211,172)} ${pair(240,162,277,166)} L${pair(293,134,292,96)}`} fill="none" stroke="transparent" strokeWidth="44" pointerEvents="stroke" />
        <g opacity={inkOpacity}>
          <path d={`M${pair(27,235,197,247)} Q${pair(46,225,209,238)} ${pair(66,224,219,237)} L${pair(153,179,215,174)} Q${pair(199,158,250,158)} ${pair(253,151,278,157)} L${pair(280,139,279,104)} Q${pair(291,136,291,98)} ${pair(302,143,304,105)} L${pair(303,156,305,153)} Q${pair(275,170,296,176)} ${pair(238,175,275,177)} L${pair(160,204,230,185)} L${pair(72,240,232,245)} Q${pair(57,248,217,255)} ${pair(47,243,210,252)} Q${pair(28,245,191,253)} ${pair(27,235,197,247)}Z`} />
          <path d={`M${pair(47,243,210,252)} L${pair(144,193,221,182)} Q${pair(194,171,251,169)} ${pair(239,165,277,169)}`} fill="none" strokeWidth="1.8" />
          <path d={`M${pair(267,150,286,112)} Q${pair(249,151,269,127)} ${pair(249,166,269,151)} Q${pair(249,172,282,164)} ${pair(261,165,298,159)} L${pair(306,153,314,155)} Q${pair(326,149,321,160)} ${pair(326,156,312,164)} L${pair(267,176,282,173)} Q${pair(234,182,257,171)} ${pair(237,165,258,151)} Q${pair(237,151,261,124)} ${pair(265,145,280,112)}`} />
          <path d={`M${headX - 24} ${headY + 5} Q${headX - 21} ${headY - 14} ${headX - 5} ${headY - 16} Q${headX + 17} ${headY - 20} ${headX + 23} ${headY - 1} Q${headX + 27} ${headY + 12} ${headX + 6} ${headY + 15} Q${headX - 15} ${headY + 18} ${headX - 24} ${headY + 5}Z`} />
          <path d={`M${headX - 7} ${headY - 1}v1m18-2v1m-21 5q9 8 18 0`} fill="none" strokeWidth="2" />
        </g>
      </g>
    </svg>
  </div>;
}
