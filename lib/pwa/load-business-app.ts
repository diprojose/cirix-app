import "server-only";
import { cache } from "react";
import type { Metadata } from "next";
import { makeGetBusinessBySlug } from "@/core/tenancy/infrastructure/di/tenancy-container";
import { makeGetCardDesign } from "@/modules/card-design/infrastructure/card-design-container";
import { DEFAULT_CARD_DESIGN } from "@/modules/card-design/domain/card-design";
import { appIconUrl, appManifestUrl, type BusinessAppInput } from "./business-app";

/**
 * What a business's installable app is drawn from: name, kind, card colour and
 * logo. Null for unknown and suspended businesses. Cached per request, since a
 * page's metadata and body may both ask.
 */
export const loadBusinessApp = cache(async (slug: string): Promise<(BusinessAppInput & { businessId: string }) | null> => {
  const business = await makeGetBusinessBySlug().execute(slug);
  if (!business.ok) return null;
  const design = await makeGetCardDesign().execute(business.value.id);
  const look = design.ok ? design.value.design : DEFAULT_CARD_DESIGN;
  return {
    businessId: business.value.id,
    slug: business.value.slug,
    name: business.value.name,
    kind: business.value.kind,
    color: look.color,
    logoId: look.logoId,
  };
});

/**
 * Page metadata that makes "install" and "add to home screen" create the
 * business's own app: its manifest for Android, its icon and name for iPhone.
 */
export async function businessAppMetadata(slug: string): Promise<Metadata> {
  const app = await loadBusinessApp(slug);
  if (!app) return {};
  return {
    manifest: appManifestUrl(app.slug),
    // Same status bar as the rest of the app (root layout); only the name changes.
    appleWebApp: { capable: true, title: app.name, statusBarStyle: "black-translucent" },
    // `icons` replaces the root layout's whole set, so the tab icons are repeated here.
    icons: {
      icon: [
        { url: "/brand/favicon.svg", type: "image/svg+xml" },
        { url: "/brand/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      ],
      apple: { url: appIconUrl(app, 180), sizes: "180x180" },
    },
  };
}
