import { businessManifest } from "@/lib/pwa/business-app";
import { loadBusinessApp } from "@/lib/pwa/load-business-app";

export const runtime = "nodejs";

/**
 * GET /api/app/<slug>/manifest — the web app manifest of one business's app.
 * Public like any branding: browsers fetch manifests without cookies. It holds
 * only what the business's signup page already shows (name, colour, logo).
 */
export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const app = await loadBusinessApp(slug);
  if (!app) return new Response(null, { status: 404 });
  return Response.json(businessManifest(app), {
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
