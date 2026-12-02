import { ImageResponse } from "next/og";
import sharp from "sharp";
import { cardInk } from "@/modules/card-design/domain/card-design";
import { makeReadCardImage } from "@/modules/card-design/infrastructure/card-design-container";
import { iconVersion, initials, isAppIconSize } from "@/lib/pwa/business-app";
import { loadBusinessApp } from "@/lib/pwa/load-business-app";

export const runtime = "nodejs";

/** The logo as a PNG that fits `box`: the icon renderer cannot read WebP. */
async function logoPng(businessId: string, logoId: string, box: number): Promise<{ src: string; width: number; height: number } | null> {
  const image = await makeReadCardImage().execute(businessId, logoId);
  if (!image) return null;
  try {
    const { data, info } = await sharp(Buffer.from(image.data))
      .resize({ width: box, height: box, fit: "inside" })
      .png()
      .toBuffer({ resolveWithObject: true });
    return { src: `data:image/png;base64,${data.toString("base64")}`, width: info.width, height: info.height };
  } catch {
    return null;
  }
}

/**
 * GET /api/app/<slug>/icon?size=180|192|512[&purpose=maskable]&v=<version>
 *
 * The business's home screen icon: its logo on its card colour, or its initials
 * when it has no logo. Maskable icons keep the logo inside the safe circle that
 * Android may crop to. Public like the logo itself. The URL carries a version
 * of the design, so a versioned icon is cached for good and a new design gets a
 * new URL.
 */
export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const search = new URL(request.url).searchParams;
  const size = Number(search.get("size") ?? "192");
  if (!isAppIconSize(size)) return new Response("Unsupported icon size", { status: 400 });

  const app = await loadBusinessApp(slug);
  if (!app) return new Response(null, { status: 404 });
  const maskable = search.get("purpose") === "maskable";
  const current = search.get("v") === iconVersion(app);

  const box = Math.round(size * (maskable ? 0.58 : 0.74));
  const logo = app.logoId ? await logoPng(app.businessId, app.logoId, box) : null;
  const ink = cardInk(app.color);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: app.color }}>
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- drawn into a PNG, never shown as HTML.
          <img src={logo.src} width={logo.width} height={logo.height} />
        ) : (
          <span style={{ color: ink, fontSize: Math.round(box * 0.5), fontWeight: 700, lineHeight: 1, letterSpacing: -1 }}>{initials(app.name)}</span>
        )}
      </div>
    ),
    {
      width: size,
      height: size,
      headers: {
        "Cache-Control": current ? "public, max-age=31536000, immutable" : "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    }
  );
}
