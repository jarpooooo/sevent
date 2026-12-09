"use client";

import { useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { gridLines } from "./gridLines";
import { useSafeReducedMotion } from "../motion/useSafeReducedMotion";

/**
 * Mosaik penutup: grid tile warna surface di atas foto. Tile yang dibuka = "jendela" ke foto.
 *
 * Murni transisi CSS (transform/opacity) di compositor. Saat `hidden` selesai membuka seluruh foto,
 * lapisan tile dilepas dari DOM agar tidak membebani memori/compositor halaman panjang.
 */
export type Rect = { x0: number; x1: number; y0: number; y1: number };

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

function hash(r: number, c: number, seed: number) {
  let h = (r * 73856093) ^ (c * 19349663) ^ Math.imul(seed, 83492791) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 13), 0x85ebca6b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

type Dir = "top" | "bottom" | "left" | "right";
const ORIGIN: Record<Dir, string> = {
  top: "50% 0%",
  bottom: "50% 100%",
  left: "0% 50%",
  right: "100% 50%",
};
const DIRS: Dir[] = ["top", "right", "bottom", "left"];

type Props = {
  cols: number;
  rows: number;
  openRatio?: number;
  seed?: number;
  keeps?: Rect[];
  closedFn?: (r: number, c: number) => boolean;
  hidden?: boolean;
  origin?: { x: number; y: number };
  trigger?: "mount" | "inView";
  startDelay?: number;
  className?: string;
};

export default function MosaicCover({
  cols,
  rows,
  openRatio = 0.3,
  seed = 1,
  keeps = [],
  closedFn,
  hidden = false,
  origin = { x: 0.5, y: 0.5 },
  trigger = "mount",
  startDelay = 0.12,
  className = "",
}: Props) {
  const reduce = useSafeReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: "some", margin: "0px 0px -4% 0px" });
  const [mounted, setMounted] = useState(false);
  const [gone, setGone] = useState(false);

  // Gunakan double rAF agar navigasi SPA (<Link>) tetap sempat menggambar frame awal sebelum transisi terbuka
  useEffect(() => {
    if (trigger !== "mount") return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setMounted(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [trigger]);

  const ready = trigger === "mount" ? mounted : inView;

  // Setelah penutup `hidden` benar-benar terbuka, lepas DOM tile agar hemat memori & GPU
  useEffect(() => {
    if (!hidden || !ready) return;
    const ms = reduce ? 320 : Math.round((startDelay + 1.05) * 1000);
    const id = window.setTimeout(() => setGone(true), ms);
    return () => window.clearTimeout(id);
  }, [hidden, ready, reduce, startDelay]);

  if (hidden && gone) return null;

  const maxDist = Math.hypot(Math.max(origin.x, 1 - origin.x), Math.max(origin.y, 1 - origin.y));

  return (
    <div ref={ref} aria-hidden="true" className={`pointer-events-none ${className}`}>
      <div
        className="absolute inset-0 grid"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: cols * rows }, (_, k) => {
          const r = Math.floor(k / cols);
          const c = k % cols;
          const cx = (c + 0.5) / cols;
          const cy = (r + 0.5) / rows;
          const closed = closedFn
            ? closedFn(r, c)
            : keeps.some((z) => cx >= z.x0 && cx <= z.x1 && cy >= z.y0 && cy <= z.y1) ||
              hash(r, c, seed) >= openRatio;

          const dir = DIRS[Math.floor(hash(r, c, seed + 99) * 4)]!;
          const axis = dir === "top" || dir === "bottom" ? "Y" : "X";
          const target = ready && (!closed || hidden) ? 0 : 1;
          const dist = Math.hypot(cx - origin.x, cy - origin.y) / (maxDist || 1);
          const delay = (ready ? startDelay : 0) + dist * 0.42 + hash(r, c, seed + 7) * 0.08;
          const dur = target === 0 ? 0.5 : 0.4;

          return (
            <div key={k} className="relative">
              <div
                className="absolute inset-0 bg-surface"
                style={
                  reduce
                    ? { opacity: target, transition: "opacity 0.25s linear" }
                    : {
                        transform: `scale${axis}(${target})`,
                        transformOrigin: ORIGIN[dir],
                        transition: `transform ${dur}s ${EASE} ${delay.toFixed(3)}s`,
                      }
                }
              />
            </div>
          );
        })}
      </div>

      <div
        className="absolute inset-0"
        style={{
          ...gridLines(cols, rows),
          opacity: hidden && ready ? 0 : 1,
          transition: `opacity 0.45s ${EASE}`,
        }}
      />
    </div>
  );
}
