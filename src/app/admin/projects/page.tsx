import { getCurrentUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import ProjectsAdminClient from "./ProjectsAdminClient";

export default async function ProjectsAdminPage() {
  const user = await getCurrentUser();
  if (!user || !hasRole(user.roles, "ADMIN")) {
    return <p className="text-slate-600">Keine Berechtigung für diese Seite.</p>;
  }

  const projects = await prisma.project.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return (
    <div className="max-w-3xl">
      <h1 className="text-xl font-semibold text-slate-900 mb-4">Projekte verwalten</h1>
      <ProjectsAdminClient initialProjects={projects} />
    </div>
  );
}
