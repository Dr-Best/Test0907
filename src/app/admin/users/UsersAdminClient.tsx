"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ROLES, ROLE_LABELS, type Role } from "@/lib/constants";

type UserRow = {
  id: string;
  name: string;
  email: string;
  active: boolean;
  roles: string[];
};

export default function UsersAdminClient({ initialUsers }: { initialUsers: UserRow[] }) {
  const router = useRouter();
  const [users, setUsers] = useState(initialUsers);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roles, setRoles] = useState<Role[]>(["EINREICHER"]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function toggleRole(role: Role) {
    setRoles((prev) => (prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]));
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, roles }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Fehler beim Anlegen");
        return;
      }
      setUsers((prev) => [...prev, data]);
      setName("");
      setEmail("");
      setPassword("");
      setRoles(["EINREICHER"]);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(u: UserRow) {
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !u.active }),
    });
    const data = await res.json();
    if (res.ok) {
      setUsers((prev) => prev.map((x) => (x.id === u.id ? data : x)));
      router.refresh();
    }
  }

  async function toggleUserRole(u: UserRow, role: Role) {
    const nextRoles = u.roles.includes(role)
      ? u.roles.filter((r) => r !== role)
      : [...u.roles, role];
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roles: nextRoles }),
    });
    const data = await res.json();
    if (res.ok) {
      setUsers((prev) => prev.map((x) => (x.id === u.id ? data : x)));
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg border border-slate-200 divide-y divide-slate-100">
        {users.map((u) => (
          <div key={u.id} className="px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <p className="font-medium text-slate-900">{u.name}</p>
                <p className="text-xs text-slate-500">{u.email}</p>
              </div>
              <span
                className={`text-xs px-2 py-1 rounded-full ${
                  u.active ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500"
                }`}
              >
                {u.active ? "Aktiv" : "Inaktiv"}
              </span>
              <button
                onClick={() => toggleActive(u)}
                className="text-sm text-blue-600 hover:underline"
              >
                {u.active ? "Deaktivieren" : "Aktivieren"}
              </button>
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              {ROLES.map((role) => (
                <button
                  key={role}
                  onClick={() => toggleUserRole(u, role)}
                  className={`text-xs px-2 py-1 rounded-full border ${
                    u.roles.includes(role)
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white text-slate-500 border-slate-300"
                  }`}
                >
                  {ROLE_LABELS[role]}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={createUser} className="bg-white rounded-lg border border-slate-200 p-4 space-y-3">
        <h2 className="font-medium text-slate-900">Neuer Nutzer</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Name *</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">E-Mail *</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Initiales Passwort *</label>
          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Rollen *</label>
          <div className="flex flex-wrap gap-2">
            {ROLES.map((role) => (
              <button
                type="button"
                key={role}
                onClick={() => toggleRole(role)}
                className={`text-xs px-2 py-1 rounded-full border ${
                  roles.includes(role)
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white text-slate-500 border-slate-300"
                }`}
              >
                {ROLE_LABELS[role]}
              </button>
            ))}
          </div>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-blue-600 text-white font-medium px-4 py-2 hover:bg-blue-700 disabled:opacity-60"
        >
          {saving ? "Speichern…" : "Nutzer anlegen"}
        </button>
      </form>
    </div>
  );
}
