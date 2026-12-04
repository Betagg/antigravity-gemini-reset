"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { countryFlagSrc, countryFlagNeedsOutline } from "@/lib/prayer-country.mjs";

export type FlagBurst = { id: number; country: string; x: number; y: number; remote?: boolean };
type Piece = { drift: number; rise: number; size: number; spin: number; delay: number; duration: number };
type Group = FlagBurst & { src: string; pieces: Piece[] };

export function CountryFlagBurst({ burst }: { burst: FlagBurst | null }) {
  const [groups, setGroups] = useState<Group[]>([]);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => () => { for (const timer of timers.current) clearTimeout(timer); }, []);
  useEffect(() => {
    if (!burst) { setGroups([]); return; }
    const src = countryFlagSrc(burst.country);
    if (!src || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const spread = Math.min(170, window.innerWidth * 0.38);
    const pieces = burst.remote ? 10 : 24;
    const group: Group = { ...burst, src, pieces: Array.from({ length: pieces }, (_, i) => ({
      drift: ((i / (pieces - 1)) * 2 - 1) * spread * (0.7 + Math.random() * 0.3),
      rise: 85 + Math.random() * 135,
      size: 18 + Math.random() * 12,
      spin: (Math.random() - 0.5) * 110,
      delay: burst.remote ? Math.random() * 0.16 : 0,
      duration: 1.5 + Math.random() * 0.5,
    })) };
    // Keep quick repeat clicks lively without accumulating an unbounded overlay.
    setGroups(previous => [...previous, group].slice(-3));
    const timer = setTimeout(() => {
      setGroups(previous => previous.filter(item => item.id !== group.id));
      timers.current.delete(timer);
    }, 2300);
    timers.current.add(timer);
  }, [burst]);

  if (!groups.length) return null;
  return createPortal(<div className="country-flag-burst" aria-hidden="true">
    {groups.map(group => <div key={group.id} data-flag-country={group.country} data-flag-source={group.remote ? "remote" : "local"}>
      {group.pieces.map((piece, i) => <span className="country-flag-particle" key={i} style={{
        left: group.x, top: group.y, width: piece.size, height: piece.size * 0.75,
        "--flag-drift": `${piece.drift}px`, "--flag-rise": `${-piece.rise}px`,
        "--flag-spin": `${piece.spin}deg`,
        animationDelay: `${piece.delay}s`, animationDuration: `${piece.duration}s`,
      } as CSSProperties}><img className="prayer-country-flag" data-soft-outline={countryFlagNeedsOutline(group.country) || undefined} src={group.src} alt="" draggable={false}
        onError={event => { event.currentTarget.style.visibility = "hidden"; }} /></span>)}
    </div>)}
  </div>, document.body);
}
