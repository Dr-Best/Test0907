import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { invoiceVisibilityWhere } from "@/lib/invoices";
import { centsToEuroString } from "@/lib/money";
import {
  INVOICE_STATUSES,
  INVOICE_STATUS_LABELS,
  type InvoiceStatus,
} from "@/lib/constants";
import StatusBadge from "@/components/StatusBadge";

type SearchParams = {
  status?: string;
  projectId?: string;
  dateFrom?: string;
  dateTo?: string;
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const filters = await searchParams;
  const projects = await prisma.project.findMany({ orderBy: { name: "asc" } });

  const invoices = await prisma.invoice.findMany({
    where: {
      AND: [
        invoiceVisibilityWhere(user),
        filters.status ? { status: filters.status } : {},
        filters.projectId ? { projectId: filters.projectId } : {},
        filters.dateFrom ? { invoiceDate: { gte: new Date(filters.dateFrom) } } : {},
        filters.dateTo ? { invoiceDate: { lte: new Date(filters.dateTo) } } : {},
      ],
    },
    include: {
      project: { select: { name: true } },
      submitter: { select: { name: true } },
      approver: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const exportQuery = new URLSearchParams(
    Object.entries(filters).filter(([, v]) => Boolean(v)) as [string, string][]
  ).toString();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="text-xl font-semibold text-slate-900">Rechnungen</h1>
        <div className="flex gap-2">
          <a
            href={`/api/invoices/export${exportQuery ? `?${exportQuery}` : ""}`}
            className="text-sm rounded-lg border border-slate-300 px-3 py-2 text-slate-700 hover:bg-slate-50"
          >
            CSV-Export
          </a>
          <Link
            href="/invoices/new"
            className="text-sm rounded-lg bg-blue-600 text-white px-3 py-2 hover:bg-blue-700"
          >
            Neue Rechnung
          </Link>
        </div>
      </div>

      <form className="bg-white rounded-lg border border-slate-200 p-4 mb-4 grid gap-3 sm:grid-cols-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
          <select
            name="status"
            defaultValue={filters.status ?? ""}
            className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
          >
            <option value="">Alle</option>
            {INVOICE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {INVOICE_STATUS_LABELS[s as InvoiceStatus]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Projekt</label>
          <select
            name="projectId"
            defaultValue={filters.projectId ?? ""}
            className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
          >
            <option value="">Alle</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Von</label>
          <input
            type="date"
            name="dateFrom"
            defaultValue={filters.dateFrom ?? ""}
            className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Bis</label>
          <input
            type="date"
            name="dateTo"
            defaultValue={filters.dateTo ?? ""}
            className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
          />
        </div>
        <div className="sm:col-span-4">
          <button type="submit" className="text-sm rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-50">
            Filtern
          </button>
          <Link href="/" className="text-sm text-slate-500 ml-3 hover:underline">
            Zurücksetzen
          </Link>
        </div>
      </form>

      <div className="bg-white rounded-lg border border-slate-200 divide-y divide-slate-100">
        {invoices.map((inv) => (
          <Link
            key={inv.id}
            href={`/invoices/${inv.id}`}
            className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-slate-50"
          >
            <div className="flex-1 min-w-[160px]">
              <p className="font-medium text-slate-900">{inv.title}</p>
              <p className="text-xs text-slate-500">
                {inv.project.name} · {inv.invoiceDate.toLocaleDateString("de-DE")} · {inv.submitter.name}
              </p>
            </div>
            <span className="text-sm font-medium text-slate-900">{centsToEuroString(inv.totalAmountCents)}</span>
            <StatusBadge status={inv.status} />
          </Link>
        ))}
        {invoices.length === 0 && (
          <p className="px-4 py-6 text-sm text-slate-500 text-center">Keine Rechnungen gefunden.</p>
        )}
      </div>
    </div>
  );
}
