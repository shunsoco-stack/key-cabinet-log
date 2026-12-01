import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "鍵・入館カードの貸出返却ボード",
    short_name: "鍵の貸出ボード",
    description: "鍵や入館カードの所在と返却期限がわかる、受付・総務向けの貸出返却ボード。",
    lang: "ja",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f6f5ef",
    theme_color: "#142d27",
    icons: [
      { src: "/cabinet-icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/cabinet-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/cabinet-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
