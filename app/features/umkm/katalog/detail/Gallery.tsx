"use client";

import Image from "next/image";
import { useState } from "react";
import { Icon } from "../../../../components/ui/icons";
import MosaicCover from "../../../../components/mosaic/MosaicCover";
import type { Lot } from "../../../../lib/domain/types";
import { isUnoptimizedImg, safeImg } from "../../../../lib/media";
import VideoPlayer from "../../../../components/ui/VideoPlayer";

/* ───────── Galeri: hanya foto keseluruhan yang sudah ada, sisanya "Belum ada" seperti di Figma ───────── */
const THUMBS = ["Keseluruhan", "Tekstur", "Ukuran potongan", "Timbangan", "Identitas lot"];

export default function Gallery({ lot }: { lot: Lot }) {
  // foto tiap kotak kecil: Keseluruhan, Tekstur, Ukuran potongan, Timbangan (belum ada), Identitas lot
  const shots: (string | undefined)[] = [lot.photo, lot.gallery?.tekstur, lot.gallery?.skala, undefined, lot.gallery?.kode];
  const [pick, setPick] = useState(0);
  const [video, setVideo] = useState(false);
  const main = safeImg(shots[pick] ?? lot.photo);
  return (
    <div>
      {lot.video && video ? (
        <VideoPlayer src={lot.video} poster={safeImg(lot.photo)} label={`Video lot ${lot.code}`} className="aspect-[16/9] lg:aspect-auto lg:h-[414px]" />
      ) : (
      <div className="relative aspect-[16/9] overflow-hidden rounded-[2px] bg-inverse lg:aspect-auto lg:h-[414px]">
        <Image
          key={main}
          src={main}
          alt={lot.alt}
          fill
          preload
          sizes="(min-width: 2400px) 1192px, (min-width: 1920px) 952px, (min-width: 1024px) 736px, 92vw"
          unoptimized={isUnoptimizedImg(main)}
          className="object-cover"
          style={{ objectPosition: lot.focus }}
        />
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 ring-1 ring-inset ring-black/10" />
        <MosaicCover
          cols={8}
          rows={4}
          hidden
          seed={11}
          origin={{ x: 0.5, y: 0.5 }}
          startDelay={0.2}
          className="absolute inset-0"
        />
        <span className="absolute right-0 top-0 z-10 flex h-12 w-[150px] items-center bg-surface px-6 text-[13px] font-medium text-brand">
          Lot {lot.code}
        </span>
      </div>
      )}

      <ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6 lg:gap-2">
        {THUMBS.map((t, i) => (
          <li key={t}>
            {shots[i] ? (
              <button
                type="button"
                aria-label={`Lihat foto ${t}`}
                aria-pressed={!video && pick === i}
                onClick={() => {
                  setPick(i);
                  setVideo(false);
                }}
                className={`relative block h-[78px] w-full overflow-hidden rounded-[2px] border ${!video && pick === i ? "border-brand" : "border-line opacity-80 hover:opacity-100"}`}
              >
                <Image
                  src={safeImg(shots[i])}
                  alt=""
                  fill
                  sizes="(min-width: 1920px) 202px, (min-width: 640px) 140px, 31vw"
                  unoptimized={isUnoptimizedImg(safeImg(shots[i]))}
                  className="object-cover"
                  style={{ objectPosition: i === 0 ? lot.focus : undefined }}
                />
              </button>
            ) : (
              <div className="flex h-[78px] items-center justify-center rounded-[2px] border border-line bg-thumb-empty text-[11px] text-text-muted">
                Belum ada
              </div>
            )}
            <p className="mt-2 text-[11px] font-medium text-text-muted">{t}</p>
          </li>
        ))}
        <li>
          {lot.video ? (
            <button
              type="button"
              aria-label="Putar video lot"
              aria-pressed={video}
              onClick={() => setVideo(true)}
              className={`relative flex h-[78px] w-full flex-col items-center justify-center gap-1 overflow-hidden rounded-[2px] border bg-inverse text-[11px] text-on-dark ${video ? "border-brand" : "border-line opacity-90 hover:opacity-100"}`}
            >
              <Image src={safeImg(lot.photo)} alt="" fill sizes="(min-width: 1920px) 202px, (min-width: 640px) 140px, 31vw" unoptimized={isUnoptimizedImg(safeImg(lot.photo))} className="object-cover opacity-40" style={{ objectPosition: lot.focus }} />
              <span className="relative flex flex-col items-center gap-1">
                <Icon name="play-circle" size={26} />
                Putar
              </span>
            </button>
          ) : (
            <div className="flex h-[78px] flex-col items-center justify-center gap-1 rounded-[2px] border border-line bg-panel text-[11px] text-text-muted">
              <Icon name="play-circle" size={24} />
              Belum ada
            </div>
          )}
          <p className="mt-2 text-[11px] font-medium text-text-muted">Video lot</p>
        </li>
      </ul>
      <p className="mt-3 text-[12px] text-text-muted">Foto &amp; video lot. Gambar contoh, foto asli dari pabrik menyusul.</p>
    </div>
  );
}

