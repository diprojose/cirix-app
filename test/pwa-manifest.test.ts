import sharp from "sharp";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import { isMemberPage, requiresPlatformAccess } from "@/lib/auth/route-access";

describe("customer app manifest", () => {
  it("opens the customer's own area, which any verified account may reach", () => {
    const { start_url: startUrl } = manifest();
    expect(startUrl).toBe("/me");
    expect(isMemberPage(startUrl as string)).toBe(true);
    expect(requiresPlatformAccess(startUrl as string)).toBe(false);
  });

  it("covers both languages and the login, so sign-in stays inside the app", () => {
    expect(manifest().scope).toBe("/");
  });

  it("does not describe the legacy store", () => {
    expect(JSON.stringify(manifest())).not.toMatch(/loyalty|grocery|supermercado|delivery/i);
  });
});

describe("home screen icons", () => {
  const icons = [
    ...(manifest().icons ?? []).map((icon) => ({ file: `public${icon.src.split("?")[0]}`, size: Number(icon.sizes?.split("x")[0]), maskable: icon.purpose === "maskable" })),
    { file: "app/apple-icon.png", size: 180, maskable: false },
    { file: "public/brand/apple-touch-icon.png", size: 180, maskable: false },
  ];

  it.each(icons)("$file is an opaque square of the declared size", async ({ file, size }) => {
    const { width, height, hasAlpha } = await sharp(file).metadata();
    expect({ width, height, hasAlpha }).toEqual({ width: size, height: size, hasAlpha: false });
  });

  it.each(icons.filter((icon) => icon.maskable))("$file keeps the symbol inside Android's safe circle", async ({ file, size }) => {
    const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
    let farthest = 0;
    for (let i = 0; i < size * size; i += 1) {
      // The green channel is full on the white background and empty on the red symbol.
      if (data[i * info.channels + 1] > 200) continue;
      farthest = Math.max(farthest, Math.hypot((i % size) + 0.5 - size / 2, Math.floor(i / size) + 0.5 - size / 2));
    }
    expect(farthest).toBeGreaterThan(0);
    expect(farthest).toBeLessThanOrEqual(size * 0.4);
  });
});

describe("privacy page access", () => {
  it("is open to anyone, and only at its exact address", () => {
    expect(requiresPlatformAccess("/privacy")).toBe(false);
    expect(requiresPlatformAccess("/privacy/other")).toBe(true);
  });
});
