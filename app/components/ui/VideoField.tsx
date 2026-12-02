"use client";

import { Clapperboard, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { type MediaFolder, uploadMediaVideo, VIDEO_MAX_MB, VIDEO_MAX_SEC } from "../../lib/supabase-storage";
import VideoPlayer from "./VideoPlayer";

/** Baca durasi video dari metadata, tanpa mengunggahnya dulu. */
function durationOf(file: File): Promise<number> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    const url = URL.createObjectURL(file);
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(v.duration);
    };
    v.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(NaN);
    };
    v.src = url;
  });
}

/**
 * Pilih dan unggah satu video (mp4, webm, atau mov). Disimpan di Supabase Storage; setelah terunggah langsung bisa
 * diputar di pratinjau. Pesan kesalahan tampil di bawah kolom ini.
 */
export default function VideoField({
  label,
  hint,
  value,
  onChange,
  folder,
}: {
  label: string;
  hint?: string;
  value: string | undefined;
  onChange: (url: string | undefined) => void;
  folder: MediaFolder;
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setMsg("");
    setBusy(true);
    const sec = await durationOf(file);
    if (Number.isFinite(sec) && sec > VIDEO_MAX_SEC + 0.5) {
      setBusy(false);
      return setMsg(`Video terlalu panjang. Maksimal ${VIDEO_MAX_SEC} detik.`);
    }
    const r = await uploadMediaVideo(file, folder);
    setBusy(false);
    if (!r.ok) return setMsg(r.error);
    onChange(r.url);
  };

  return (
    <div>
      <p id={`${id}-l`} className="text-[14px] font-medium">
        {label} <span className="font-normal text-text-muted">(opsional)</span>
      </p>
      {value ? (
        <div className="mt-2 flex flex-col gap-3">
          <VideoPlayer src={value} label={label} className="aspect-video max-w-[460px]" />
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[2px] border border-border-strong px-4 text-[13px] font-medium transition-colors hover:bg-brand-soft has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand">
              {busy ? "Mengunggah..." : "Ganti video"}
              <input type="file" accept="video/mp4,video/webm,video/quicktime" className="sr-only" disabled={busy} onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ""))} />
            </label>
            <button type="button" onClick={() => onChange(undefined)} className="inline-flex h-10 items-center gap-1.5 rounded-[2px] px-3 text-[13px] font-medium text-text-muted transition-colors hover:bg-brand-soft hover:text-text">
              <Trash2 aria-hidden="true" className="size-4" strokeWidth={1.8} />
              Hapus
            </button>
          </div>
        </div>
      ) : (
        <label
          aria-labelledby={`${id}-l`}
          className="mt-2 flex max-w-[460px] cursor-pointer items-center gap-4 rounded-[2px] border border-dashed border-border-strong bg-card px-5 py-5 transition-colors hover:bg-brand-soft/50 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand"
        >
          <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-[2px] bg-brand-soft text-brand">
            <Clapperboard className="size-6" strokeWidth={1.7} />
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[14px] font-medium text-brand">{busy ? "Mengunggah video..." : "Unggah video"}</span>
            <span className="text-[12px] leading-4 text-text-muted">
              {hint ?? "mp4, webm, atau mov"}. Maksimal {VIDEO_MAX_SEC} detik dan {VIDEO_MAX_MB} MB.
            </span>
          </span>
          <input type="file" accept="video/mp4,video/webm,video/quicktime" className="sr-only" disabled={busy} onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ""))} />
        </label>
      )}
      <p role="alert" className="mt-1.5 min-h-4 text-[13px] leading-4 text-text-soft">
        {msg}
      </p>
    </div>
  );
}
