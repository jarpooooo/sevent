"use client";

import { useState } from "react";

/**
 * Pemutar video katalog: kontrol bawaan browser, tidak otomatis diputar, dan hanya memuat metadata sampai ditekan play
 * supaya halaman tetap ringan. Menyertakan poster + fallback error agar tidak tampil kotak hitam di Safari/mobile.
 */
export default function VideoPlayer({
  src,
  poster,
  label,
  className = "",
}: {
  src: string;
  poster?: string;
  label: string;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;
  const videoSrc = !poster && !src.includes("#") ? `${src}#t=0.001` : src;

  return (
    <div className={`relative overflow-hidden rounded-[2px] bg-inverse ${className}`}>
      {failed ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center text-[14px] text-on-dark">
          <p>Video belum bisa dimuat di perangkat ini.</p>
          <a
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-[2px] border border-white/30 px-4 py-2 text-[13px] font-medium hover:bg-white/10"
          >
            Buka video langsung
          </a>
        </div>
      ) : (
        <video
          key={src}
          src={videoSrc}
          poster={poster || undefined}
          controls
          playsInline
          preload="metadata"
          aria-label={label}
          onError={() => setFailedSrc(src)}
          className="absolute inset-0 size-full bg-inverse object-contain"
        >
          Browser kamu belum bisa memutar video ini.
        </video>
      )}
    </div>
  );
}
