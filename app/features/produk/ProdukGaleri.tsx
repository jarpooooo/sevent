"use client";

import Image from "next/image";
import { useState } from "react";
import MosaicCover from "../../components/mosaic/MosaicCover";
import { Icon } from "../../components/ui/icons";
import VideoPlayer from "../../components/ui/VideoPlayer";
import type { Product } from "../../lib/domain/commerce";
import { isUnoptimizedImg, safeImg } from "../../lib/media";

/**
 * Galeri detail produk, sepola galeri lot: satu tampilan besar, lalu deretan foto kecil dengan nama di bawahnya
 * (foto utama, foto tambahan buatan penjual, dan video bila ada). Foto utama pertama kali tampil dengan mosaik pembuka.
 */
export default function ProdukGaleri({ p }: { p: Product }) {
  const items: { key: string; label: string; src?: string; video?: boolean }[] = [
    { key: "utama", label: "Utama", src: p.image },
    ...(p.gallery ?? []).map((g, i) => ({ key: `g${i}`, label: g.label, src: g.src })),
    ...(p.video ? [{ key: "video", label: "Video", video: true }] : []),
  ];
  const [pick, setPick] = useState(0);
  const cur = items[Math.min(pick, items.length - 1)]!;

  return (
    <div>
      {cur.video && p.video ? (
        <VideoPlayer src={p.video} poster={safeImg(p.image)} label={`Video produk ${p.name}`} className="aspect-[4/3]" />
      ) : (
        <div className="relative aspect-[4/3] overflow-hidden rounded-[2px] bg-inverse">
          <Image
            key={cur.key}
            src={safeImg(cur.src ?? p.image)}
            alt={cur.key === "utama" ? `Foto produk ${p.name}` : `${cur.label}, ${p.name}`}
            fill
            preload={cur.key === "utama"}
            loading="eager"
            sizes="(min-width: 1024px) 60vw, 100vw"
            unoptimized={isUnoptimizedImg(safeImg(cur.src ?? p.image))}
            className="object-cover"
          />
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 ring-1 ring-inset ring-black/10" />
          {cur.key === "utama" && <MosaicCover cols={8} rows={6} hidden seed={23} trigger="mount" startDelay={0.1} origin={{ x: 0.3, y: 0.3 }} className="absolute inset-0" />}
        </div>
      )}

      {items.length > 1 && (
        <ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {items.map((it, i) => (
            <li key={it.key} className="min-w-0">
              <button
                type="button"
                aria-label={it.video ? "Putar video produk" : `Lihat foto ${it.label}`}
                aria-pressed={pick === i}
                onClick={() => setPick(i)}
                className={`relative block h-[78px] w-full overflow-hidden rounded-[2px] border bg-inverse ${pick === i ? "border-brand" : "border-line opacity-80 hover:opacity-100"}`}
              >
                <Image src={safeImg(it.src ?? p.image)} alt="" fill sizes="(min-width: 1920px) 202px, (min-width: 640px) 140px, 31vw" unoptimized={isUnoptimizedImg(safeImg(it.src ?? p.image))} className={`object-cover ${it.video ? "opacity-40" : ""}`} />
                {it.video && (
                  <span className="absolute inset-0 grid place-items-center text-on-dark">
                    <Icon name="play-circle" size={26} />
                  </span>
                )}
              </button>
              <p className="mt-2 truncate text-[11px] font-medium text-text-muted">{it.label}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
