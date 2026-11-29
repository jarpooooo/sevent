import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  output: "export",
  // Dipakai data contoh bertanggal: HTML statis dan hidrasi pertama memakai tanggal build yang sama
  env: { BUILD_TIME: String(Date.now()) },
  experimental: {
    agentFeedback: true,
  },
  // Kompres respons dan jangan umumkan framework di header
  compress: true,
  poweredByHeader: false,
  // Static export tanpa optimasi gambar Next: loader memilih varian lebar siap pakai lewat srcset
  images: {
    loader: "custom",
    loaderFile: "./app/lib/image-loader.ts",
    deviceSizes: [480, 960, 1400],
    imageSizes: [128, 256],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
