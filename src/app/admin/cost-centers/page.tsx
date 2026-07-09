import { getCurrentUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import CostCentersAdminClient from "./CostCentersAdminClient";

export default async function CostCentersAdminPage() {
  const user = await getCurrentUser();
  if (!user || !hasRole(user.roles, "ADMIN")) {
    return <p className="text-slate-600">Keine Berechtigung für diese Seite.</p>;
  }

  const costCenters = await prisma.costCenter.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-semibold text-slate-900 mb-4">Kostenstellen verwalten</h1>
      <CostCentersAdminClient initialCostCenters={costCenters} />
    </div>
  );
}
