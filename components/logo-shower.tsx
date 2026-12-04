"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

const portrait = "/images/varun-sprinkler-v1.webp";
let portraitReady: Promise<void> | undefined;
function preparePortrait() {
  if (!portraitReady) {
    const image = new Image();
    image.src = portrait;
    portraitReady = image.decode().catch(error => { portraitReady = undefined; throw error; });
  }
  return portraitReady;
}
type Piece = { drift: number; size: number; spin: number; delay: number; duration: number; offset: number };
export function LogoShower({ burst }: { burst: number }) {
  const [shower, setShower] = useState<{ id: number; pieces: Piece[] } | null>(null);
  useEffect(() => {
    if (!burst || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Start the entrance and sprinkle on one clock, after the cutout is decoded.
    void preparePortrait().then(() => {
      if (cancelled) return;
      setShower({ id: burst, pieces: Array.from({ length: 32 }, () => ({
        drift: -(9 + Math.random() * 34), offset: (Math.random() - 0.5) * 10,
        size: 13 + Math.random() ** 2 * 26, spin: (Math.random() - 0.5) * 800,
        delay: 0.8 + Math.random() * 1.2, duration: 2.2 + Math.random() * 1.1,
      })) });
      timer = setTimeout(() => setShower(null), 5600);
    }).catch(() => { /* A missing portrait must not interrupt prayer counting. */ });
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [burst]);
  if (!shower) return null;
  return createPortal(<div className="logo-shower" aria-hidden="true" key={shower.id}>
    <div className="brin-sprinkle-stage">
      <img className="brin-sprinkle-actor" src={portrait} width={1254} height={1254} alt="" draggable={false} />
      {shower.pieces.map((p, i) => <span className="logo-drop" key={i} style={{
        width: p.size, height: p.size, marginLeft: p.offset,
        "--drift": `${p.drift}vw`, "--spin": `${p.spin}deg`,
        animationDelay: `${p.delay}s`, animationDuration: `${p.duration}s`,
      } as CSSProperties}><img src="/images/prayer-logo.svg" alt="" draggable={false} /><i /><b /></span>)}
    </div>
  </div>, document.body);
}
