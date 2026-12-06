import type { MetadataRoute } from "next";

/** Web app manifest (colors from DESIGN.md tokens: ground / dark). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ART Reflection",
    short_name: "ART Reflection",
    description:
      "Framed wall art for Egyptian homes — preview it on your wall at real scale, delivered ready to hang.",
    start_url: "/",
    display: "standalone",
    background_color: "#F4F2EE",
    theme_color: "#120F0C",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
