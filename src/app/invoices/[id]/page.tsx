import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser, hasRole } from "@/lib/auth";
import { assertCanViewInvoice, loadInvoiceOrThrow, EDITABLE_STATUSES } from "@/lib/invoices";
import { centsToEuroString } from "@/lib/money";
import { INVOICE_STATUS_LABELS, type InvoiceStatus } from "@/lib/constants";
import StatusBadge from "@/components/StatusBadge";
import InvoiceActions from "@/components/InvoiceActions";

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const invoice = await loadInvoiceOrThrow(id);
  assertCanViewInvoice(user, invoice);

  const canEdit =
    (invoice.submitterId === user.id || hasRole(user.roles, "ADMIN")) &&
    EDITABLE_STATUSES.includes(invoice.status);
  const canSubmit = canEdit;
  const canReview =
    ["SUBMITTED", "IN_REVIEW"].includes(invoice.status) &&
    (invoice.approverId === user.id || hasRole(user.roles, "KASSIER", "ADMIN"));
  const canMarkPaid = invoice.status === "APPROVED" && hasRole(user.roles, "KASSIER", "ADMIN");

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">{invoice.title}</h1>
          <p className="text-sm text-slate-500">
            {invoice.project.name} · {invoice.invoiceDate.toLocaleDateString("de-DE")}
          </p>
        </div>
        <StatusBadge status={invoice.status} />
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4 grid gap-2 sm:grid-cols-2 text-sm">
        <Field label="Gesamtbetrag" value={centsToEuroString(invoice.totalAmountCents)} />
        <Field label="Lieferant" value={invoice.supplier ?? "–"} />
        <Field label="Rechnungsnummer" value={invoice.invoiceNumber ?? "–"} />
        <Field label="Einreicher" value={invoice.submitter.name} />
        <Field label="Freigeber" value={invoice.approver?.name ?? "–"} />
        <Field label="Kostenerstattung an" value={invoice.payeeName ?? "–"} />
        {invoice.submitterNote && <Field label="Bemerkung Einreicher" value={invoice.submitterNote} />}
        {invoice.rejectionReason && <Field label="Ablehnungsgrund" value={invoice.rejectionReason} />}
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <h2 className="font-medium text-slate-900 mb-2">Aufteilung</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="pb-1 pr-2">Projekt</th>
              <th className="pb-1 pr-2">Kostenstelle</th>
              <th className="pb-1 pr-2">Beschreibung</th>
              <th className="pb-1 text-right">Betrag</th>
            </tr>
          </thead>
          <tbody>
            {invoice.splits.map((s) => (
              <tr key={s.id} className="border-t border-slate-100">
                <td className="py-1.5 pr-2">{s.project.name}</td>
                <td className="py-1.5 pr-2">{s.costCenter.name}</td>
                <td className="py-1.5 pr-2 text-slate-500">{s.description ?? ""}</td>
                <td className="py-1.5 text-right">{centsToEuroString(s.amountCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <h2 className="font-medium text-slate-900 mb-2">Belege</h2>
        {invoice.documents.length === 0 ? (
          <p className="text-sm text-slate-500">Noch kein Beleg hochgeladen.</p>
        ) : (
          <ul className="space-y-1">
            {invoice.documents.map((d) => (
              <li key={d.id}>
                <a
                  href={`/api/invoices/${invoice.id}/documents/${d.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-blue-600 hover:underline"
                >
                  {d.fileName}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4">
        <h2 className="font-medium text-slate-900 mb-2">Statusverlauf</h2>
        <ul className="space-y-1 text-sm text-slate-600">
          {invoice.statusEvents.map((e) => (
            <li key={e.id}>
              {e.createdAt.toLocaleString("de-DE")} — {e.actor.name}:{" "}
              {e.fromStatus ? `${INVOICE_STATUS_LABELS[e.fromStatus as InvoiceStatus] ?? e.fromStatus} → ` : ""}
              {INVOICE_STATUS_LABELS[e.toStatus as InvoiceStatus] ?? e.toStatus}
              {e.comment ? ` (${e.comment})` : ""}
            </li>
          ))}
        </ul>
      </div>

      {canEdit && (
        <Link href={`/invoices/${invoice.id}/edit`} className="text-sm text-blue-600 hover:underline">
          Rechnung bearbeiten
        </Link>
      )}

      <InvoiceActions
        invoiceId={invoice.id}
        canSubmit={canSubmit}
        canReview={canReview}
        canMarkPaid={canMarkPaid}
      />
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-slate-900">{value}</p>
    </div>
  );
}
