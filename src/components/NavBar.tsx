import Link from "next/link";
import { getCurrentUser, hasRole } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";

export default async function NavBar() {
  const user = await getCurrentUser();
  if (!user) return null;

  const links = [
    { href: "/", label: "Rechnungen" },
    { href: "/invoices/new", label: "Neue Rechnung" },
  ];

  if (hasRole(user.roles, "FREIGEBER", "KASSIER", "ADMIN")) {
    links.push({ href: "/review", label: "Freigaben" });
  }
  if (hasRole(user.roles, "ADMIN")) {
    links.push({ href: "/admin/projects", label: "Projekte" });
    links.push({ href: "/admin/cost-centers", label: "Kostenstellen" });
    links.push({ href: "/admin/users", label: "Nutzer" });
  }

  return (
    <header className="bg-white border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-4">
        <span className="font-semibold text-slate-900 mr-2">Vereins-Rechnungen</span>
        <nav className="flex flex-wrap gap-4 flex-1">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-slate-600 hover:text-blue-600"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <span className="text-sm text-slate-500">{user.name}</span>
        <LogoutButton />
      </div>
    </header>
  );
}
