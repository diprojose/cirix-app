/**
 * The kind of business decides which loyalty experience it gets: `supermarket`
 * earns points per purchase, `restaurant` collects visits. `other` covers
 * businesses that only use the shared CRM.
 *
 * Since 26 Nov 2026 the interface calls them "Por puntos" and "Por visitas", so a
 * barber or a spa fits too. The stored values keep their original names: existing
 * businesses need no migration.
 */
export const BUSINESS_KINDS = ["supermarket", "restaurant", "other"] as const;

export type BusinessKind = (typeof BUSINESS_KINDS)[number];

/** Type guard narrowing arbitrary text to a known {@link BusinessKind}. */
export const isBusinessKind = (value: string): value is BusinessKind =>
  (BUSINESS_KINDS as readonly string[]).includes(value);

/** Lifecycle of a business: suspended businesses stay stored but cannot be used. */
export const BUSINESS_STATUSES = ["active", "suspended"] as const;

export type BusinessStatus = (typeof BUSINESS_STATUSES)[number];

export const isBusinessStatus = (value: string): value is BusinessStatus =>
  (BUSINESS_STATUSES as readonly string[]).includes(value);
