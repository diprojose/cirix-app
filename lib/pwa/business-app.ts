import type { MetadataRoute } from "next";

/*
 * Each business as its own installable app. A customer who installs from a
 * business's card gets that business's name and logo on the home screen and
 * the app opens straight on that card. The generic Cirix app (`/manifest.webmanifest`)
 * stays for `/me`, the list of every program.
 */

export type BusinessAppInput = {
  slug: string;
  name: string;
  /** Stored kind: `supermarket` earns points, anything else collects visits. */
  kind: string;
  /** The card colour, `#rrggbb`. */
  color: string;
  /** The logo picture's id, or null when the business has none. */
  logoId: string | null;
};

/** Where the business's app opens: the customer's card or points in that business. */
export const businessAppPath = (kind: string, slug: string): string =>
  kind === "supermarket" ? `/me/points/${slug}` : `/me/cards/${slug}`;

/** Sizes the icon route draws: Android (192, 512) and the iPhone home screen (180). */
export const APP_ICON_SIZES = [180, 192, 512] as const;
export type AppIconSize = (typeof APP_ICON_SIZES)[number];
export const isAppIconSize = (value: number): value is AppIconSize => (APP_ICON_SIZES as readonly number[]).includes(value);

/**
 * A short fingerprint of everything the icon is drawn from, added to its URL.
 * A new logo, colour or name gives a new URL, so phones and caches fetch the new
 * icon instead of keeping the old one.
 */
export function iconVersion(app: Pick<BusinessAppInput, "name" | "color" | "logoId">): string {
  let hash = 2166136261;
  for (const char of `${app.name}|${app.color}|${app.logoId ?? ""}`) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export const appIconUrl = (app: BusinessAppInput, size: AppIconSize, maskable = false): string =>
  `/api/app/${app.slug}/icon?size=${size}${maskable ? "&purpose=maskable" : ""}&v=${iconVersion(app)}`;

export const appManifestUrl = (slug: string): string => `/api/app/${slug}/manifest`;

/** Up to two letters for a business without a logo: "Café Demo" → "CD". */
export function initials(name: string): string {
  const words = name
    .normalize("NFC")
    .split(/\s+/)
    .map((word) => [...word].find((char) => /\p{L}|\p{N}/u.test(char)))
    .filter((char): char is string => Boolean(char));
  return (words.slice(0, 2).join("") || "C").toLocaleUpperCase("es");
}

/** The web app manifest of one business's app. */
export function businessManifest(app: BusinessAppInput): MetadataRoute.Manifest {
  const path = businessAppPath(app.kind, app.slug);
  return {
    id: path,
    name: app.name,
    short_name: app.name.length <= 15 ? app.name : app.name.split(/\s+/)[0].slice(0, 15),
    start_url: path,
    // The whole site, so signing in again stays inside the app.
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f3f5f7",
    theme_color: app.color,
    icons: [
      { src: appIconUrl(app, 192), sizes: "192x192", type: "image/png", purpose: "any" },
      { src: appIconUrl(app, 512), sizes: "512x512", type: "image/png", purpose: "any" },
      { src: appIconUrl(app, 192, true), sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: appIconUrl(app, 512, true), sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

/**
 * Which app a page belongs to: the business slug on a business's card or points
 * page, `cirix` anywhere else. The install button only offers an install event
 * captured on a page of the same app, so it never installs the wrong one.
 */
export function appKeyForPath(pathname: string): string {
  const match = /^\/(?:es\/|en\/)?me\/(?:cards|points)\/([a-z0-9-]+)\/?$/i.exec(pathname);
  return match ? match[1].toLowerCase() : "cirix";
}
