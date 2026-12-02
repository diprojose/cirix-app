import { checkBusinessApiAccess } from "@/lib/auth/business-access";
import { getCurrentLocale } from "@/lib/i18n";
import { hasLocale } from "@/lib/locale";
import { pick } from "@/lib/locale";
import { exportFileName, toCsv, type CsvCell } from "@/modules/crm/application/customers-csv";
import { makeExportCustomers } from "@/modules/crm/infrastructure/di/crm-core-container";
import { MAX_PROGRESS_LOOKUP } from "@/modules/stamp-card/application/use-cases/owner-reports";
import { makeListCardProgress } from "@/modules/stamp-card/infrastructure/di/stamp-card-container";
import { makeListPointsBalances } from "@/modules/receipts/infrastructure/di/receipts-container";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

function chunks<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let index = 0; index < items.length; index += size) out.push(items.slice(index, index + size));
  return out;
}

/**
 * GET /api/member/biz/<slug>/customers/export — the business's whole customer
 * list as a CSV file, for Zoho, HubSpot or a mailing tool. Same permission as
 * the list itself (`customers:read`: the owner or a Cirix administrator); the
 * business comes from the slug on the server. Every download is audited.
 */
export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const gate = await checkBusinessApiAccess(slug, "customers:read");
  if (!gate.ok) return gate.response;
  const { business } = gate.access;
  const actorUserId = gate.viewer.uid;
  if (!actorUserId) return Response.json({ ok: false, error: { code: "iam/access-denied" } }, { status: 401, headers: noStore });

  const exported = await makeExportCustomers().execute({ businessId: business.id, actorUserId });
  if (!exported.ok) {
    return Response.json({ ok: false, error: { code: exported.error.code } }, { status: 500, headers: noStore });
  }
  const { customers } = exported.value;
  const userIds = customers.map((customer) => customer.userId);
  const points = business.kind === "supermarket";

  // The program column: visits so far, or the points balance.
  const progress: Record<string, CsvCell> = {};
  for (const batch of chunks(userIds, MAX_PROGRESS_LOOKUP)) {
    if (points) {
      const balances = await makeListPointsBalances().execute({ businessId: business.id, userIds: batch });
      if (balances.ok) for (const [userId, entry] of Object.entries(balances.value)) progress[userId] = entry.balance;
    } else {
      const cards = await makeListCardProgress().execute({ businessId: business.id, userIds: batch });
      if (cards.ok) for (const [userId, card] of Object.entries(cards.value)) progress[userId] = card.totalStamps;
    }
  }

  // The download link names the language of the screen it was clicked on.
  const asked = new URL(request.url).searchParams.get("lang") ?? "";
  const locale = hasLocale(asked) ? asked : await getCurrentLocale();
  const header = [
    pick(locale, { es: "Nombre", en: "Name" }),
    pick(locale, { es: "Correo", en: "Email" }),
    pick(locale, { es: "Teléfono", en: "Phone" }),
    points ? pick(locale, { es: "Puntos", en: "Points" }) : pick(locale, { es: "Visitas", en: "Visits" }),
    pick(locale, { es: "Registrado", en: "Joined" }),
    pick(locale, { es: "Última actividad", en: "Last activity" }),
  ];
  const rows = customers.map((customer) => [
    customer.name,
    customer.email,
    customer.phone,
    progress[customer.userId] ?? 0,
    customer.createdAt.slice(0, 10),
    customer.lastSeenAt.slice(0, 10),
  ]);

  return new Response(toCsv(header, rows), {
    headers: {
      ...noStore,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${exportFileName(business.slug, new Date())}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
