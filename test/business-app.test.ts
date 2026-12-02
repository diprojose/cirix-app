import { describe, expect, it } from "vitest";
import {
  appIconUrl,
  appKeyForPath,
  businessAppPath,
  businessManifest,
  iconVersion,
  initials,
  isAppIconSize,
} from "@/lib/pwa/business-app";
import { isPublicAsset } from "@/lib/auth/route-access";

const CAFE = { slug: "cafe-demo", name: "Café Demo", kind: "restaurant", color: "#0f766e", logoId: null };
const SUPER = { slug: "super-demo", name: "Bravo Supermarket Downtown", kind: "supermarket", color: "#c62828", logoId: "abc123" };

describe("business app", () => {
  it("opens on the customer's card or points in that business", () => {
    expect(businessAppPath("restaurant", "cafe-demo")).toBe("/me/cards/cafe-demo");
    expect(businessAppPath("supermarket", "super-demo")).toBe("/me/points/super-demo");
  });

  it("describes an app of its own, named and coloured like the business", () => {
    const manifest = businessManifest(CAFE);
    expect(manifest).toMatchObject({
      id: "/me/cards/cafe-demo",
      start_url: "/me/cards/cafe-demo",
      name: "Café Demo",
      short_name: "Café Demo",
      theme_color: "#0f766e",
      display: "standalone",
      scope: "/",
    });
    expect(manifest.icons?.map((icon) => `${icon.sizes} ${icon.purpose}`)).toEqual([
      "192x192 any",
      "512x512 any",
      "192x192 maskable",
      "512x512 maskable",
    ]);
  });

  it("shortens a long name for the home screen label", () => {
    expect(businessManifest(SUPER).short_name).toBe("Bravo");
  });

  it("gives the icon a new address whenever the logo, colour or name changes", () => {
    const base = iconVersion(SUPER);
    expect(iconVersion({ ...SUPER })).toBe(base);
    expect(iconVersion({ ...SUPER, logoId: "other" })).not.toBe(base);
    expect(iconVersion({ ...SUPER, color: "#000000" })).not.toBe(base);
    expect(iconVersion({ ...SUPER, name: "Bravo" })).not.toBe(base);
    expect(appIconUrl(SUPER, 512, true)).toBe(`/api/app/super-demo/icon?size=512&purpose=maskable&v=${base}`);
  });

  it("draws only the sizes phones ask for", () => {
    expect([180, 192, 512].every(isAppIconSize)).toBe(true);
    expect([0, 64, 1024, Number.NaN].some(isAppIconSize)).toBe(false);
  });

  it("uses up to two initials when there is no logo", () => {
    expect(initials("Café Demo")).toBe("CD");
    expect(initials("ñandú")).toBe("Ñ");
    expect(initials("  La  Esquina del Sabor ")).toBe("LE");
    expect(initials("¡Pollo! Loco")).toBe("PL");
    expect(initials("   ")).toBe("C");
  });

  it("tells which app a page belongs to", () => {
    expect(appKeyForPath("/es/me/cards/cafe-demo")).toBe("cafe-demo");
    expect(appKeyForPath("/me/points/super-demo/")).toBe("super-demo");
    expect(appKeyForPath("/en/me")).toBe("cirix");
    expect(appKeyForPath("/es/b/cafe-demo")).toBe("cirix");
  });

  it("serves the manifest and icon without a session, and nothing else under that path", () => {
    expect(isPublicAsset("/api/app/cafe-demo/manifest")).toBe(true);
    expect(isPublicAsset("/api/app/cafe-demo/icon")).toBe(true);
    expect(isPublicAsset("/api/app/cafe-demo/customers")).toBe(false);
    expect(isPublicAsset("/api/app/cafe-demo/manifest/extra")).toBe(false);
  });
});
