import { useEffect, useRef } from "react";

/**
 * The animated candle above the tabs: Karl's candle pen with white wax and
 * a blue flame. All styling lives in index.css under the .vigil-candle
 * prefix; the piece keeps its original proportions and is scaled into an
 * 80px-tall slot by a bottom-anchored transform.
 *
 * Gust interaction, ported from Karl's blue-gust.html: while the pointer
 * is near the flame, a requestAnimationFrame loop shivers it (rapid small
 * tip jitter from layered sines, a slight scaleY duck) and flares the
 * halo. Strength follows proximity and pointer speed and eases back to
 * calm on leave; a tap on the flame gives one sharp gust. The jitter runs
 * on a wrapper around the flame so the flame's own sway, height
 * breathing, and opacity flicker keep running underneath. The halo flare
 * is driven by filter brightness, not opacity, because the halo's
 * breathing animation owns opacity and would override an inline value.
 */
interface CandleProps {
  /** Px from the flame centre that counts as "near" for the gust shiver.
      The full-size candle uses 180; the small nav mark scales it down. */
  radius?: number;
}

export default function Candle({ radius = 180 }: CandleProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const haloRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const halo = haloRef.current;
    const RADIUS = radius;
    let gust = 0;
    let target = 0;
    let lastX: number | null = null;
    let lastY = 0;
    let lastT = 0;
    let running = false;
    let raf = 0;
    let tapTimeout = 0;

    const frame = (t: number) => {
      gust += (target - gust) * 0.18;
      if (gust > 0.02) {
        // Layered sines: fast jitter plus a slower wobble, so the
        // shiver never repeats exactly. The flame ducks a little
        // (scaleY dips) instead of leaning over in one big bend.
        const angle = gust * (Math.sin(t * 0.11) * 2.4 + Math.sin(t * 0.031) * 1.5);
        const sy = 1 - gust * 0.06 + Math.sin(t * 0.07) * gust * 0.04;
        wrap.style.transform = `translateX(-50%) rotate(${angle.toFixed(2)}deg) scaleY(${sy.toFixed(3)})`;
        wrap.style.filter = `brightness(${(1 + gust * 0.18).toFixed(2)})`;
        if (halo) {
          halo.style.filter = `blur(60px) brightness(${(1 + gust * 0.6).toFixed(2)})`;
        }
        raf = requestAnimationFrame(frame);
      } else {
        wrap.style.transform = "";
        wrap.style.filter = "";
        if (halo) halo.style.filter = "";
        running = false;
      }
    };

    const kick = () => {
      if (!running) {
        running = true;
        raf = requestAnimationFrame(frame);
      }
    };

    const onMove = (e: PointerEvent) => {
      const r = wrap.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = cx - e.clientX;
      const dy = cy - e.clientY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const now = performance.now();
      let speed = 0;
      if (lastX !== null) {
        const dt = Math.max(now - lastT, 1);
        speed = Math.sqrt((e.clientX - lastX) ** 2 + (e.clientY - lastY) ** 2) / dt;
      }
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = now;
      const prox = dist < RADIUS ? 1 - dist / RADIUS : 0;
      // Speed only boosts the gust while the pointer is actually near.
      // Otherwise a fast move across the far side of the page would
      // leave the flame shivering forever after the pointer stopped.
      target = prox > 0 ? Math.min(prox * 0.8 + Math.min(speed, 2) * 0.25, 1) : 0;
      kick();
    };

    // A tap on the flame gives it one sharp gust.
    const onDown = () => {
      target = 1;
      kick();
      window.clearTimeout(tapTimeout);
      tapTimeout = window.setTimeout(() => {
        target = 0;
      }, 350);
    };

    document.addEventListener("pointermove", onMove);
    wrap.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("pointermove", onMove);
      wrap.removeEventListener("pointerdown", onDown);
      window.clearTimeout(tapTimeout);
      cancelAnimationFrame(raf);
    };
  }, [radius]);

  return (
    <div aria-hidden="true" className="vigil-candle">
      <div className="vc-holder">
        <div className="vc-candle">
          <div className="vc-blinking-glow" ref={haloRef} />
          <div className="vc-thread" />
          <div className="vc-glow" />
          <div className="vc-flame-wrap" ref={wrapRef}>
            <div className="vc-flame" />
          </div>
        </div>
      </div>
    </div>
  );
}
