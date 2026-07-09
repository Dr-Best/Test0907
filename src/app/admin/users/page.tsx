import { getCurrentUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import UsersAdminClient from "./UsersAdminClient";

export default async function UsersAdminPage() {
  const user = await getCurrentUser();
  if (!user || !hasRole(user.roles, "ADMIN")) {
    return <p className="text-slate-600">Keine Berechtigung für diese Seite.</p>;
  }

  const users = await prisma.user.findMany({
    include: { roles: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-semibold text-slate-900 mb-4">Nutzer verwalten</h1>
      <UsersAdminClient
        initialUsers={users.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          active: u.active,
          roles: u.roles.map((r) => r.role),
        }))}
      />
    </div>
  );
}
