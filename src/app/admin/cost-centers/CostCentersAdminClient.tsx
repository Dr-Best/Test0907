"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  COST_CENTER_SCOPES,
  COST_CENTER_SCOPE_LABELS,
  type CostCenterScope,
} from "@/lib/constants";

type CostCenter = {
  id: string;
  name: string;
  scope: string;
  active: boolean;
  description: string | null;
  sortOrder: number;
};

export default function CostCentersAdminClient({
  initialCostCenters,
}: {
  initialCostCenters: CostCenter[];
}) {
  const router = useRouter();
  const [costCenters, setCostCenters] = useState(initialCostCenters);
  const [name, setName] = useState("");
  const [scope, setScope] = useState<CostCenterScope>("BEIDE");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function createCostCenter(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/cost-centers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, scope, description: description || null }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Fehler beim Anlegen");
        return;
      }
      setCostCenters((prev) => [...prev, data]);
      setName("");
      setDescription("");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(cc: CostCenter) {
    const res = await fetch(`/api/cost-centers/${cc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !cc.active }),
    });
    const data = await res.json();
    if (res.ok) {
      setCostCenters((prev) => prev.map((c) => (c.id === cc.id ? data : c)));
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg border border-slate-200 divide-y divide-slate-100">
        {costCenters.map((c) => (
          <div key={c.id} className="flex items-center gap-3 px-4 py-3">
            <div className="flex-1">
              <p className="font-medium text-slate-900">{c.name}</p>
              <p className="text-xs text-slate-500">
                {COST_CENTER_SCOPE_LABELS[c.scope as CostCenterScope] ?? c.scope}
                {c.description ? ` · ${c.description}` : ""}
              </p>
            </div>
            <span
              className={`text-xs px-2 py-1 rounded-full ${
                c.active ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500"
              }`}
            >
              {c.active ? "Aktiv" : "Inaktiv"}
            </span>
            <button
              onClick={() => toggleActive(c)}
              className="text-sm text-blue-600 hover:underline"
            >
              {c.active ? "Deaktivieren" : "Aktivieren"}
            </button>
          </div>
        ))}
        {costCenters.length === 0 && (
          <p className="px-4 py-3 text-sm text-slate-500">Noch keine Kostenstellen angelegt.</p>
        )}
      </div>

      <form onSubmit={createCostCenter} className="bg-white rounded-lg border border-slate-200 p-4 space-y-3">
        <h2 className="font-medium text-slate-900">Neue Kostenstelle</h2>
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
            <label className="block text-sm font-medium text-slate-700 mb-1">Gültig für *</label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as CostCenterScope)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
            >
              {COST_CENTER_SCOPES.map((s) => (
                <option key={s} value={s}>
                  {COST_CENTER_SCOPE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Beschreibung</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-blue-600 text-white font-medium px-4 py-2 hover:bg-blue-700 disabled:opacity-60"
        >
          {saving ? "Speichern…" : "Kostenstelle anlegen"}
        </button>
      </form>
    </div>
  );
}
