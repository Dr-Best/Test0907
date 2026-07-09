import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/apiHandler";
import { invoiceInputSchema, validateSplitsSumToTotal } from "@/lib/validation";
import { assertCanViewInvoice, assertEditable, loadInvoiceOrThrow } from "@/lib/invoices";
import { AppError } from "@/lib/errors";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const invoice = await loadInvoiceOrThrow(id);
    assertCanViewInvoice(user, invoice);
    return NextResponse.json(invoice);
  } catch (e) {
    return handleApiError(e);
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const invoice = await loadInvoiceOrThrow(id);
    assertEditable(invoice, user);

    const body = await request.json().catch(() => null);
    const parsed = invoiceInputSchema.partial({ splits: true }).extend({
      splits: invoiceInputSchema.shape.splits.optional(),
    }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    const data = parsed.data;

    const nextTotal = data.totalAmountCents ?? invoice.totalAmountCents;
    if (data.splits && !validateSplitsSumToTotal(data.splits, nextTotal)) {
      throw new AppError("Die Summe der Splits muss dem Gesamtbetrag entsprechen", 400);
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (data.splits) {
        await tx.invoiceSplit.deleteMany({ where: { invoiceId: id } });
        await tx.invoiceSplit.createMany({
          data: data.splits.map((s, index) => ({
            invoiceId: id,
            projectId: s.projectId,
            costCenterId: s.costCenterId,
            amountCents: s.amountCents,
            description: s.description || null,
            sortOrder: index,
          })),
        });
      }

      return tx.invoice.update({
        where: { id },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.projectId !== undefined ? { projectId: data.projectId } : {}),
          ...(data.invoiceDate !== undefined ? { invoiceDate: new Date(data.invoiceDate) } : {}),
          ...(data.totalAmountCents !== undefined ? { totalAmountCents: data.totalAmountCents } : {}),
          ...(data.supplier !== undefined ? { supplier: data.supplier || null } : {}),
          ...(data.invoiceNumber !== undefined ? { invoiceNumber: data.invoiceNumber || null } : {}),
          ...(data.approverId !== undefined ? { approverId: data.approverId } : {}),
          ...(data.payeeName !== undefined ? { payeeName: data.payeeName || null } : {}),
          ...(data.submitterNote !== undefined ? { submitterNote: data.submitterNote || null } : {}),
        },
        include: { splits: true, documents: true },
      });
    });

    return NextResponse.json(updated);
  } catch (e) {
    return handleApiError(e);
  }
}
