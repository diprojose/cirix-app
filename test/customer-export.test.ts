import { describe, expect, it } from "vitest";
import type { AuditRecord, AuditTrail } from "@/shared/application/audit-trail";
import { Customer } from "@/modules/crm/domain/entities/customer";
import { ExportCustomers } from "@/modules/crm/application/use-cases/export-customers";
import { exportFileName, toCsv } from "@/modules/crm/application/customers-csv";
import { InMemoryCustomerRepository } from "@/modules/crm/infrastructure/persistence/in-memory-crm-repositories";

class RecordingAudit implements AuditTrail {
  entries: AuditRecord[] = [];
  async record(entry: AuditRecord) {
    this.entries.push(entry);
  }
}

async function seed(customers: InMemoryCustomerRepository, businessId: string, count: number) {
  for (let index = 0; index < count; index += 1) {
    const created = Customer.create(
      { businessId, userId: `${businessId}-u${index}`, email: `u${index}@example.com`, name: `Customer ${index}`, source: "web" },
      new Date(Date.UTC(2026, 0, 1, 0, 0, 0, index))
    );
    if (created.ok) await customers.createIfAbsent(created.value);
  }
}

describe("exporting customers", () => {
  it("walks every page, newest first, without repeating anyone", async () => {
    const customers = new InMemoryCustomerRepository();
    await seed(customers, "biz-a", 1203);
    const result = await new ExportCustomers(customers, new RecordingAudit()).execute({ businessId: "biz-a", actorUserId: "owner" });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const ids = result.value.customers.map((customer) => customer.userId);
    expect(ids).toHaveLength(1203);
    expect(new Set(ids).size).toBe(1203);
    expect(ids[0]).toBe("biz-a-u1202");
    expect(result.value.truncated).toBe(false);
  });

  it("only exports the requested business", async () => {
    const customers = new InMemoryCustomerRepository();
    await seed(customers, "biz-a", 3);
    await seed(customers, "biz-b", 4);
    const result = await new ExportCustomers(customers, new RecordingAudit()).execute({ businessId: "biz-a", actorUserId: "owner" });
    expect(result.ok && result.value.customers.every((customer) => customer.userId.startsWith("biz-a-"))).toBe(true);
    expect(result.ok && result.value.customers).toHaveLength(3);
  });

  it("records who exported and how many", async () => {
    const customers = new InMemoryCustomerRepository();
    await seed(customers, "biz-a", 2);
    const audit = new RecordingAudit();
    await new ExportCustomers(customers, audit).execute({ businessId: "biz-a", actorUserId: "owner-1" });
    expect(audit.entries).toEqual([
      { actorId: "owner-1", action: "crm.customers_exported", before: null, after: { businessId: "biz-a", count: 2, truncated: false } },
    ]);
  });
});

describe("customer CSV", () => {
  it("starts with a byte order mark and uses CRLF lines", () => {
    const csv = toCsv(["Nombre", "Correo"], [["José Muñoz", "jose@example.com"]]);
    expect(csv).toBe("﻿Nombre,Correo\r\nJosé Muñoz,jose@example.com\r\n");
  });

  it("quotes commas, quotes and line breaks", () => {
    const csv = toCsv(["a"], [['Pérez, "Ana"\nsegunda']]);
    expect(csv).toBe('﻿a\r\n"Pérez, ""Ana""\nsegunda"\r\n');
  });

  it("disarms cells a spreadsheet would run as formulas", () => {
    const csv = toCsv(["a", "b", "c", "d"], [["=HYPERLINK(\"x\")", "@SUM(1)", "+cmd", "-2+3*A1"]]);
    expect(csv.split("\r\n")[1]).toBe(`"'=HYPERLINK(""x"")",'@SUM(1),'+cmd,'-2+3*A1`);
  });

  it("keeps phone numbers, numbers and empty cells as they are", () => {
    const csv = toCsv(["a", "b", "c", "d"], [["+1 (239) 555-0100", 42, null, "-5"]]);
    expect(csv.split("\r\n")[1]).toBe("+1 (239) 555-0100,42,,-5");
  });

  it("names the file after the business and the day", () => {
    expect(exportFileName("cafe-demo", new Date("2026-12-02T15:00:00Z"))).toBe("clientes-cafe-demo-2026-12-02.csv");
    expect(exportFileName('x"; evil', new Date("2026-12-02T15:00:00Z"))).toBe("clientes-xevil-2026-12-02.csv");
  });
});
