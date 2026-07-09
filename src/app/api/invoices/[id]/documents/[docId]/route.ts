import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/apiHandler";
import { assertCanViewInvoice, assertEditable, loadInvoiceOrThrow } from "@/lib/invoices";
import { deleteStoredFile, readStoredFile } from "@/lib/fileStorage";
import { AppError } from "@/lib/errors";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> }
) {
  try {
    const user = await requireUser();
    const { id, docId } = await params;
    const invoice = await loadInvoiceOrThrow(id);
    assertCanViewInvoice(user, invoice);

    const document = invoice.documents.find((d) => d.id === docId);
    if (!document) throw new AppError("Dokument nicht gefunden", 404);

    const bytes = await readStoredFile(document.storedPath);
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": document.mimeType,
        "Content-Disposition": `inline; filename="${encodeURIComponent(document.fileName)}"`,
      },
    });
  } catch (e) {
    return handleApiError(e);
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; docId: string }> }
) {
  try {
    const user = await requireUser();
    const { id, docId } = await params;
    const invoice = await loadInvoiceOrThrow(id);
    assertEditable(invoice, user);

    const document = invoice.documents.find((d) => d.id === docId);
    if (!document) throw new AppError("Dokument nicht gefunden", 404);

    await prisma.document.delete({ where: { id: docId } });
    await deleteStoredFile(document.storedPath);

    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleApiError(e);
  }
}
