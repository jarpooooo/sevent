"use client";

/**
 * Pemutar video katalog: kontrol bawaan browser, tidak otomatis diputar, dan hanya memuat metadata sampai ditekan play
 * supaya halaman tetap ringan. Dipakai di detail produk dan detail lot.
 */
export default function VideoPlayer({ src, label, className = "" }: { src: string; label: string; className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-[2px] bg-inverse ${className}`}>
      <video
        key={src}
        src={src}
        controls
        playsInline
        preload="metadata"
        aria-label={label}
        className="absolute inset-0 size-full bg-inverse object-contain"
      >
        Browser kamu belum bisa memutar video ini.
      </video>
    </div>
  );
}
