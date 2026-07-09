import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/apiHandler";
import { invoiceInputSchema, validateSplitsSumToTotal } from "@/lib/validation";
import { invoiceVisibilityWhere } from "@/lib/invoices";
import { AppError } from "@/lib/errors";

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser();
    const params = request.nextUrl.searchParams;

    const status = params.get("status");
    const projectId = params.get("projectId");
    const costCenterId = params.get("costCenterId");
    const submitterId = params.get("submitterId");
    const approverId = params.get("approverId");
    const dateFrom = params.get("dateFrom");
    const dateTo = params.get("dateTo");

    const invoices = await prisma.invoice.findMany({
      where: {
        AND: [
          invoiceVisibilityWhere(user),
          status ? { status } : {},
          projectId ? { projectId } : {},
          submitterId ? { submitterId } : {},
          approverId ? { approverId } : {},
          costCenterId ? { splits: { some: { costCenterId } } } : {},
          dateFrom ? { invoiceDate: { gte: new Date(dateFrom) } } : {},
          dateTo ? { invoiceDate: { lte: new Date(dateTo) } } : {},
        ],
      },
      include: {
        project: { select: { name: true } },
        submitter: { select: { name: true } },
        approver: { select: { name: true } },
        splits: { include: { costCenter: { select: { name: true } } } },
        documents: { select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(invoices);
  } catch (e) {
    return handleApiError(e);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();
    const body = await request.json().catch(() => null);
    const parsed = invoiceInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }
    const data = parsed.data;

    if (!validateSplitsSumToTotal(data.splits, data.totalAmountCents)) {
      throw new AppError("Die Summe der Splits muss dem Gesamtbetrag entsprechen", 400);
    }

    const invoice = await prisma.invoice.create({
      data: {
        title: data.title,
        projectId: data.projectId,
        invoiceDate: new Date(data.invoiceDate),
        totalAmountCents: data.totalAmountCents,
        status: "DRAFT",
        supplier: data.supplier || null,
        invoiceNumber: data.invoiceNumber || null,
        submitterId: user.id,
        approverId: data.approverId,
        payeeName: data.payeeName || null,
        submitterNote: data.submitterNote || null,
        splits: {
          create: data.splits.map((s, index) => ({
            projectId: s.projectId,
            costCenterId: s.costCenterId,
            amountCents: s.amountCents,
            description: s.description || null,
            sortOrder: index,
          })),
        },
      },
      include: { splits: true, documents: true },
    });

    await prisma.invoiceStatusEvent.create({
      data: { invoiceId: invoice.id, fromStatus: null, toStatus: "DRAFT", actorId: user.id },
    });

    return NextResponse.json(invoice, { status: 201 });
  } catch (e) {
    return handleApiError(e);
  }
}
