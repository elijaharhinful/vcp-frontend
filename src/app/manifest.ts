import type { MetadataRoute } from "next";

// Web App Manifest (TRD §7). Lets communicators and verifiers install the site
// to the home screen and run it standalone. Colors match the NPP brand palette.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "NPP Verified Communications",
    short_name: "NPP Verify",
    description:
      "Verify whether a communication claiming to be from the NPP is genuine.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#193cb8",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
