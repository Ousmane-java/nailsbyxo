import type { MetadataRoute } from "next";

// Icônes et couleurs quand le site est ajouté à l'écran d'accueil (Android, Chrome, Edge…).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Élite Beauté Paris",
    short_name: "Élite Beauté Paris",
    description: "Institut de beauté à Paris 11 · Onglerie, cils, épilation · Réservation en ligne",
    start_url: "/",
    display: "standalone",
    background_color: "#F4ECE3",
    theme_color: "#7B0F1F",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
