// Jalankan: node --experimental-strip-types --test app/lib/image-loader.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import imageLoader from "./image-loader.ts";

test("pilih varian terkecil yang cukup lebar", () => {
  assert.equal(imageLoader({ src: "/images/umkm.webp", width: 128 }), "/images/umkm.w256.webp");
  assert.equal(imageLoader({ src: "/images/umkm.webp", width: 480 }), "/images/umkm.w480.webp");
  assert.equal(imageLoader({ src: "/images/umkm.webp", width: 961 }), "/images/umkm.webp");
});

test("nama lama diarahkan ke gambar yang tersisa", () => {
  assert.equal(imageLoader({ src: "/images/alur-umkm.webp", width: 960 }), "/images/umkm.w960.webp");
  assert.equal(imageLoader({ src: "/images/cta.webp", width: 1400 }), "/images/stage-2.webp");
});

test("gambar lain dikirim apa adanya", () => {
  for (const src of ["data:image/png;base64,AAA", "/images/kurir/jne.png", "/images/og.jpg", "blob:http://x/1"]) {
    assert.equal(imageLoader({ src, width: 480 }), src);
  }
});
