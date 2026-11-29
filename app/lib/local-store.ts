/**
 * Daftar tersimpan di localStorage dengan snapshot stabil untuk useSyncExternalStore.
 * Dipakai store demo (workshop, tiket, produk, pesanan produk). `seed` dipakai sampai daftar pertama kali ditulis.
 */
export function makeStore<T>(key: string, seed: T[], migrate?: (items: T[]) => T[]) {
  let raw: string | null | undefined;
  let list: T[] = seed;
  const subs = new Set<() => void>();
  const read = (): T[] => {
    if (typeof window === "undefined") return seed;
    const r = window.localStorage.getItem(key);
    if (r === raw) return list;
    raw = r;
    try {
      const parsed = r ? (JSON.parse(r) as T[]) : seed;
      list = r && migrate ? migrate(parsed) : parsed;
    } catch {
      list = seed;
    }
    return list;
  };
  const write = (next: T[]) => {
    window.localStorage.setItem(key, JSON.stringify(next));
    subs.forEach((f) => f());
  };
  const subscribe = (cb: () => void) => {
    subs.add(cb);
    window.addEventListener("storage", cb);
    return () => {
      subs.delete(cb);
      window.removeEventListener("storage", cb);
    };
  };
  return { read, write, subscribe };
}
