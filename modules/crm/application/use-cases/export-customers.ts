import type { UseCase } from "@/shared/application/use-case";
import type { AuditTrail } from "@/shared/application/audit-trail";
import { ok, type Result } from "@/shared/domain/result";
import type { DomainError } from "@/shared/domain/domain-error";
import type { CustomerRepository } from "../../domain/repositories/customer-repository";
import { toCustomerDto, type CustomerDto } from "../dtos/customer-dto";

export type ExportCustomersInput = {
  businessId: string;
  /** Who downloads the list; recorded in the audit trail. */
  actorUserId: string;
};

export type ExportCustomersOutput = {
  customers: CustomerDto[];
  /** True when the business has more customers than one export carries. */
  truncated: boolean;
};

/** Customers read per query while walking the whole list. */
const PAGE = 500;

/** Most customers one export carries, so a single request stays bounded. */
export const MAX_EXPORT_CUSTOMERS = 20_000;

/**
 * Every customer of a business, newest first, for the owner to take to another
 * CRM (Zoho, HubSpot) or a mailing tool. Callers must have already authorized the
 * viewer for `customers:read`. Each export is recorded in the audit trail, since
 * it takes personal data out of the platform.
 */
export class ExportCustomers implements UseCase<ExportCustomersInput, ExportCustomersOutput> {
  constructor(
    private readonly customers: CustomerRepository,
    private readonly audit: AuditTrail
  ) {}

  async execute(input: ExportCustomersInput): Promise<Result<ExportCustomersOutput, DomainError>> {
    const rows: CustomerDto[] = [];
    let before: string | undefined;
    let truncated = false;
    for (;;) {
      const page = await this.customers.list(input.businessId, { limit: PAGE, before });
      for (const customer of page) {
        if (rows.length === MAX_EXPORT_CUSTOMERS) {
          truncated = true;
          break;
        }
        rows.push(toCustomerDto(customer));
      }
      if (truncated || page.length < PAGE) break;
      before = page[page.length - 1].createdAt;
    }

    await this.audit.record({
      actorId: input.actorUserId,
      action: "crm.customers_exported",
      before: null,
      after: { businessId: input.businessId, count: rows.length, truncated },
    });
    return ok({ customers: rows, truncated });
  }
}
