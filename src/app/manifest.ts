import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BUILD360",
    short_name: "BUILD360",
    description: "Your AI business advisor",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#0B172A",
    theme_color: "#0B172A",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
