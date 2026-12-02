"use client";

import { useEffect, useState } from "react";

/** Nilai yang baru ikut berubah setelah `value` diam selama `ms`; dipakai supaya pencarian tidak memfilter tiap ketikan. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
