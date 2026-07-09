import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/apiHandler";
import { markInvoicePaid } from "@/lib/invoices";

export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;
    const invoice = await markInvoicePaid(id, user);
    return NextResponse.json(invoice);
  } catch (e) {
    return handleApiError(e);
  }
}
