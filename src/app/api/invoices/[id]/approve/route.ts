import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/apiHandler";
import { approveInvoice } from "@/lib/invoices";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const invoice = await approveInvoice(id, user, body?.comment);
    return NextResponse.json(invoice);
  } catch (e) {
    return handleApiError(e);
  }
}
