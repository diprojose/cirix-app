import type { MetadataRoute } from "next";
import { DEFAULT_LOCALE, pick } from "@/lib/i18n";
import { cirixIconUrl } from "@/lib/pwa/cirix-icons";

/**
 * Web App Manifest of the customer app. Branded storefronts expose their own
 * manifest from the dynamic demo route.
 *
 * An installed app opens on the person's own area: their cards and points, or the
 * login that leads back there. `/me` carries no language, so the proxy sends each
 * phone to its own, and the scope covers both languages and the login.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/me",
    name: "Cirix",
    short_name: "Cirix",
    description: pick(DEFAULT_LOCALE, {
      es: "Tus visitas y tus puntos, en un solo lugar.",
      en: "Your visits and points, all in one place.",
    }),
    lang: DEFAULT_LOCALE,
    start_url: "/me",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    // White like the icon, so the opening screen shows the symbol without a box.
    background_color: "#ffffff",
    theme_color: "#f3f5f7",
    icons: [
      {
        src: cirixIconUrl("/icon-192x192.png"),
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: cirixIconUrl("/icon-512x512.png"),
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: cirixIconUrl("/icon-maskable-192x192.png"),
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: cirixIconUrl("/icon-maskable-512x512.png"),
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
