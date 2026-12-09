import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ScoutProof",
    short_name: "ScoutProof",
    description: "Verified football talent credentials, consent first.",
    start_url: "/",
    display: "standalone",
    background_color: "#0d1310",
    theme_color: "#14804a",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
