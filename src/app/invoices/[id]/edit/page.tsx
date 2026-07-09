import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { assertEditable, loadInvoiceOrThrow } from "@/lib/invoices";
import { prisma } from "@/lib/prisma";
import InvoiceEditForm from "@/components/InvoiceEditForm";

export default async function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const invoice = await loadInvoiceOrThrow(id);
  assertEditable(invoice, user);

  const [activeProjects, activeCostCenters, approvers] = await Promise.all([
    prisma.project.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.costCenter.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.user.findMany({
      where: { active: true, roles: { some: { role: { in: ["FREIGEBER", "KASSIER", "ADMIN"] } } } },
      orderBy: { name: "asc" },
    }),
  ]);

  const projectMap = new Map(activeProjects.map((p) => [p.id, { id: p.id, name: p.name, type: p.type }]));
  if (!projectMap.has(invoice.projectId)) {
    projectMap.set(invoice.projectId, { id: invoice.projectId, name: `${invoice.project.name} (inaktiv)`, type: invoice.project.type });
  }
  for (const s of invoice.splits) {
    if (!projectMap.has(s.projectId)) {
      projectMap.set(s.projectId, { id: s.projectId, name: `${s.project.name} (inaktiv)`, type: s.project.type });
    }
  }

  const costCenterMap = new Map(activeCostCenters.map((c) => [c.id, { id: c.id, name: c.name, scope: c.scope }]));
  for (const s of invoice.splits) {
    if (!costCenterMap.has(s.costCenterId)) {
      costCenterMap.set(s.costCenterId, {
        id: s.costCenterId,
        name: `${s.costCenter.name} (inaktiv)`,
        scope: s.costCenter.scope,
      });
    }
  }

  const approverMap = new Map(approvers.map((a) => [a.id, { id: a.id, name: a.name }]));
  if (invoice.approverId && !approverMap.has(invoice.approverId) && invoice.approver) {
    approverMap.set(invoice.approverId, { id: invoice.approverId, name: `${invoice.approver.name} (inaktiv)` });
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-slate-900 mb-4">Rechnung bearbeiten</h1>
      <InvoiceEditForm
        invoice={{
          id: invoice.id,
          title: invoice.title,
          projectId: invoice.projectId,
          invoiceDate: invoice.invoiceDate.toISOString().slice(0, 10),
          totalAmountCents: invoice.totalAmountCents,
          supplier: invoice.supplier,
          invoiceNumber: invoice.invoiceNumber,
          approverId: invoice.approverId ?? "",
          payeeName: invoice.payeeName,
          submitterNote: invoice.submitterNote,
          splits: invoice.splits.map((s) => ({
            projectId: s.projectId,
            costCenterId: s.costCenterId,
            amountCents: s.amountCents,
            description: s.description,
          })),
          documents: invoice.documents.map((d) => ({ id: d.id, fileName: d.fileName })),
        }}
        projects={[...projectMap.values()]}
        costCenters={[...costCenterMap.values()]}
        approvers={[...approverMap.values()]}
      />
    </div>
  );
}
