import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/apiHandler";
import { invoiceVisibilityWhere } from "@/lib/invoices";
import { INVOICE_STATUS_LABELS, PAYMENT_STATUS_LABELS, type InvoiceStatus, type PaymentStatus } from "@/lib/constants";

function csvEscape(value: string) {
  if (/[",;\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const params = request.nextUrl.searchParams;
    const status = params.get("status");
    const projectId = params.get("projectId");
    const dateFrom = params.get("dateFrom");
    const dateTo = params.get("dateTo");

    const invoices = await prisma.invoice.findMany({
      where: {
        AND: [
          invoiceVisibilityWhere(user),
          status ? { status } : {},
          projectId ? { projectId } : {},
          dateFrom ? { invoiceDate: { gte: new Date(dateFrom) } } : {},
          dateTo ? { invoiceDate: { lte: new Date(dateTo) } } : {},
        ],
      },
      include: {
        project: { select: { name: true } },
        submitter: { select: { name: true } },
        approver: { select: { name: true } },
        splits: { include: { project: true, costCenter: true } },
      },
      orderBy: { invoiceDate: "desc" },
    });

    const header = [
      "Rechnungsdatum",
      "Titel",
      "Lieferant",
      "Rechnungsnummer",
      "Projekt (Kopf)",
      "Gesamtbetrag EUR",
      "Status",
      "Zahlungsstatus",
      "Einreicher",
      "Freigeber",
      "Split-Projekt",
      "Split-Kostenstelle",
      "Split-Betrag EUR",
    ];

    const rows: string[] = [header.map(csvEscape).join(";")];

    for (const inv of invoices) {
      const splits = inv.splits.length > 0 ? inv.splits : [null];
      for (const split of splits) {
        rows.push(
          [
            inv.invoiceDate.toISOString().slice(0, 10),
            inv.title,
            inv.supplier ?? "",
            inv.invoiceNumber ?? "",
            inv.project.name,
            (inv.totalAmountCents / 100).toFixed(2),
            INVOICE_STATUS_LABELS[inv.status as InvoiceStatus] ?? inv.status,
            PAYMENT_STATUS_LABELS[inv.paymentStatus as PaymentStatus] ?? inv.paymentStatus,
            inv.submitter.name,
            inv.approver?.name ?? "",
            split?.project.name ?? "",
            split?.costCenter.name ?? "",
            split ? (split.amountCents / 100).toFixed(2) : "",
          ]
            .map((v) => csvEscape(String(v)))
            .join(";")
        );
      }
    }

    const csv = "﻿" + rows.join("\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="rechnungen-export.csv"`,
      },
    });
  } catch (e) {
    return handleApiError(e);
  }
}
