"use client";

import { useEffect, useState } from "react";

/** Nilai yang baru ikut berubah setelah `value` diam 300 ms; dipakai supaya pencarian tidak memfilter tiap ketikan. */
export function useDebounced<T>(value: T): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), 300);
    return () => clearTimeout(t);
  }, [value]);
  return v;
}
