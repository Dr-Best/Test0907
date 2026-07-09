import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import InvoiceForm from "@/components/InvoiceForm";

export default async function NewInvoicePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [projects, costCenters, approvers] = await Promise.all([
    prisma.project.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.costCenter.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.user.findMany({
      where: { active: true, roles: { some: { role: { in: ["FREIGEBER", "KASSIER", "ADMIN"] } } } },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-slate-900 mb-4">Neue Rechnung</h1>
      <InvoiceForm
        projects={projects.map((p) => ({ id: p.id, name: p.name, type: p.type }))}
        costCenters={costCenters.map((c) => ({ id: c.id, name: c.name, scope: c.scope }))}
        approvers={approvers.map((a) => ({ id: a.id, name: a.name }))}
        defaultProjectId={projects[0]?.id ?? ""}
      />
    </div>
  );
}
