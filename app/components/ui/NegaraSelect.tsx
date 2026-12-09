"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cariNegara, cocokNegara } from "../../lib/negara";
import { inputBox } from "./styles";

/**
 * Pilih negara dari daftar lengkap (nama Indonesia), atau ketik untuk menyaring. Nilai yang tersimpan selalu teks
 * biasa, jadi data lama tetap tampil; teks yang bukan nama di daftar diberi catatan agar dipilih ulang.
 */
export default function NegaraSelect({
  id,
  value,
  onChange,
  invalid,
  disabled,
  placeholder = "Pilih atau ketik nama negara",
  ariaLabel = "Negara asal",
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const auto = useId();
  const uid = id ?? auto;
  const listId = `${uid}-list`;
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(false);
  const [active, setActive] = useState(-1);
  const wrap = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // dibuka dari panah atau fokus: tampil semua negara; diketik: tersaring
  const opts = useMemo(() => (typed ? cariNegara(value) : cariNegara("")), [typed, value]);
  const matched = useMemo(() => cocokNegara(value), [value]);
  const sah = !value.trim() || !!matched;

  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const pilih = (n: string) => {
    onChange(n);
    setOpen(false);
    setTyped(false);
    setActive(-1);
  };
  const buka = (dariKetik: boolean) => {
    setTyped(dariKetik);
    setOpen(true);
    const sekarang = dariKetik ? -1 : cariNegara("").findIndex((n) => n === matched);
    setActive(sekarang);
  };

  return (
    <div
      ref={wrap}
      className="relative"
      onBlur={(e) => {
        if (wrap.current?.contains(e.relatedTarget as Node | null)) return;
        setOpen(false);
        setTyped(false);
        if (matched && matched !== value) onChange(matched); // rapikan huruf besar kecil dan kata lain ("China" jadi "Tiongkok")
      }}
    >
      <input
        id={uid}
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${uid}-o${active}` : undefined}
        aria-invalid={invalid || !sah}
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        className={`${inputBox} pr-10 ${disabled ? "cursor-not-allowed select-none bg-line/50 text-text-muted" : ""}`}
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value);
          setTyped(true);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => !open && buka(false)}
        onClick={() => !open && buka(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!open) return buka(false);
            setActive((a) => Math.min(opts.length - 1, a + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) return buka(false);
            setActive((a) => Math.max(0, a - 1));
          } else if (e.key === "Enter" && open && active >= 0 && opts[active]) {
            e.preventDefault();
            pilih(opts[active]);
          } else if (e.key === "Escape" && open) {
            e.preventDefault();
            setOpen(false);
          }
        }}
      />
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        aria-label={open ? "Tutup daftar negara" : "Buka daftar negara"}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => (open ? setOpen(false) : (document.getElementById(uid)?.focus(), buka(false)))}
        className="absolute inset-y-0 right-0 grid w-10 place-items-center text-text-muted hover:text-text"
      >
        <ChevronDown aria-hidden="true" className={`size-4 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} strokeWidth={1.8} />
      </button>

      {open && !disabled && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="Daftar negara"
          className="absolute inset-x-0 top-[calc(100%+4px)] z-30 max-h-60 overflow-y-auto rounded-[2px] border border-line bg-card py-1 text-[14px]"
        >
          {opts.length === 0 ? (
            <li role="presentation" className="px-4 py-3 text-[13px] text-text-muted">
              Negara tidak ditemukan. Periksa ejaannya, atau ketik sebagian nama saja.
            </li>
          ) : (
            opts.map((n, i) => {
              const dipilih = n === matched;
              return (
                <li
                  key={n}
                  id={`${uid}-o${i}`}
                  role="option"
                  aria-selected={dipilih}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pilih(n)}
                  onMouseMove={() => active !== i && setActive(i)}
                  className={`cursor-pointer px-4 py-2 ${i === active ? "bg-brand-soft text-brand" : ""} ${dipilih ? "font-medium" : ""}`}
                >
                  {n}
                </li>
              );
            })
          )}
        </ul>
      )}

      {!open && !sah && (
        <p role="status" className="mt-1.5 text-[13px] leading-[17px] text-text-soft">
          Nama ini belum ada di daftar. Pilih negara dari daftar supaya dokumen memakai nama yang benar.
        </p>
      )}
    </div>
  );
}
