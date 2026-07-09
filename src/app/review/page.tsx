import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { centsToEuroString } from "@/lib/money";
import StatusBadge from "@/components/StatusBadge";

export default async function ReviewPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!hasRole(user.roles, "FREIGEBER", "KASSIER", "ADMIN")) {
    return <p className="text-slate-600">Keine Berechtigung für diese Seite.</p>;
  }

  const where = hasRole(user.roles, "KASSIER", "ADMIN")
    ? { status: { in: ["SUBMITTED", "IN_REVIEW"] } }
    : { status: { in: ["SUBMITTED", "IN_REVIEW"] }, approverId: user.id };

  const invoices = await prisma.invoice.findMany({
    where,
    include: {
      project: { select: { name: true } },
      submitter: { select: { name: true } },
    },
    orderBy: { submittedAt: "asc" },
  });

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-900 mb-4">Offene Freigaben</h1>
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
                {inv.project.name} · eingereicht von {inv.submitter.name}
                {inv.submittedAt ? ` am ${inv.submittedAt.toLocaleDateString("de-DE")}` : ""}
              </p>
            </div>
            <span className="text-sm font-medium text-slate-900">{centsToEuroString(inv.totalAmountCents)}</span>
            <StatusBadge status={inv.status} />
          </Link>
        ))}
        {invoices.length === 0 && (
          <p className="px-4 py-6 text-sm text-slate-500 text-center">Aktuell liegen keine Rechnungen zur Freigabe vor.</p>
        )}
      </div>
    </div>
  );
}
