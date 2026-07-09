import { INVOICE_STATUS_LABELS, type InvoiceStatus } from "@/lib/constants";

const COLORS: Record<InvoiceStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-600",
  SUBMITTED: "bg-amber-100 text-amber-700",
  IN_REVIEW: "bg-amber-100 text-amber-700",
  APPROVED: "bg-blue-100 text-blue-700",
  REJECTED: "bg-red-100 text-red-700",
  PAID: "bg-green-100 text-green-700",
  ARCHIVED: "bg-slate-100 text-slate-500",
};

export default function StatusBadge({ status }: { status: string }) {
  const s = status as InvoiceStatus;
  return (
    <span className={`text-xs font-medium px-2 py-1 rounded-full whitespace-nowrap ${COLORS[s] ?? "bg-slate-100 text-slate-600"}`}>
      {INVOICE_STATUS_LABELS[s] ?? status}
    </span>
  );
}
