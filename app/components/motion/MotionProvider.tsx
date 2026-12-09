"use client";

import { LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

// Fitur animasi (layout, gesture) dimuat belakangan agar bundle awal tetap ringan.
const loadFeatures = () => import("./motionFeatures").then((m) => m.default);

/** Satu pengaturan untuk semua animasi: gunakan scroll bawaan perangkat dan ikuti prefers-reduced-motion. */
export default function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
