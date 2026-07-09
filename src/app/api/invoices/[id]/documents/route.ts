import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/apiHandler";
import { assertEditable, loadInvoiceOrThrow } from "@/lib/invoices";
import { buildStoredFileName, saveUploadedFile } from "@/lib/fileStorage";
import { ACCEPTED_DOCUMENT_MIME_TYPES, MAX_UPLOAD_SIZE_BYTES } from "@/lib/constants";
import { AppError } from "@/lib/errors";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const invoice = await loadInvoiceOrThrow(id);
    assertEditable(invoice, user);

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new AppError("Keine Datei übermittelt", 400);
    }
    if (!ACCEPTED_DOCUMENT_MIME_TYPES.includes(file.type)) {
      throw new AppError("Nur PDF, JPEG oder PNG sind als Beleg erlaubt", 400);
    }
    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      throw new AppError("Datei ist zu groß (max. 15 MB)", 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const storedFileName = buildStoredFileName(file.name);
    await saveUploadedFile(buffer, storedFileName);

    const document = await prisma.document.create({
      data: {
        invoiceId: id,
        fileName: file.name,
        storedPath: storedFileName,
        mimeType: file.type,
        sizeBytes: file.size,
      },
    });

    return NextResponse.json(document, { status: 201 });
  } catch (e) {
    return handleApiError(e);
  }
}
