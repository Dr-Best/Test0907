"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PROJECT_TYPES, PROJECT_TYPE_LABELS, type ProjectType } from "@/lib/constants";

type Project = {
  id: string;
  name: string;
  type: string;
  active: boolean;
  description: string | null;
  sortOrder: number;
};

export default function ProjectsAdminClient({ initialProjects }: { initialProjects: Project[] }) {
  const router = useRouter();
  const [projects, setProjects] = useState(initialProjects);
  const [name, setName] = useState("");
  const [type, setType] = useState<ProjectType>("PROJEKT");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, type, description: description || null }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Fehler beim Anlegen");
        return;
      }
      setProjects((prev) => [...prev, data]);
      setName("");
      setDescription("");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(project: Project) {
    const res = await fetch(`/api/projects/${project.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !project.active }),
    });
    const data = await res.json();
    if (res.ok) {
      setProjects((prev) => prev.map((p) => (p.id === project.id ? data : p)));
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg border border-slate-200 divide-y divide-slate-100">
        {projects.map((p) => (
          <div key={p.id} className="flex items-center gap-3 px-4 py-3">
            <div className="flex-1">
              <p className="font-medium text-slate-900">{p.name}</p>
              <p className="text-xs text-slate-500">
                {PROJECT_TYPE_LABELS[p.type as ProjectType] ?? p.type}
                {p.description ? ` · ${p.description}` : ""}
              </p>
            </div>
            <span
              className={`text-xs px-2 py-1 rounded-full ${
                p.active ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500"
              }`}
            >
              {p.active ? "Aktiv" : "Inaktiv"}
            </span>
            <button
              onClick={() => toggleActive(p)}
              className="text-sm text-blue-600 hover:underline"
            >
              {p.active ? "Deaktivieren" : "Aktivieren"}
            </button>
          </div>
        ))}
        {projects.length === 0 && (
          <p className="px-4 py-3 text-sm text-slate-500">Noch keine Projekte angelegt.</p>
        )}
      </div>

      <form onSubmit={createProject} className="bg-white rounded-lg border border-slate-200 p-4 space-y-3">
        <h2 className="font-medium text-slate-900">Neues Projekt</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Projektname *</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Projektart *</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as ProjectType)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
            >
              {PROJECT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {PROJECT_TYPE_LABELS[t]}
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
          {saving ? "Speichern…" : "Projekt anlegen"}
        </button>
      </form>
    </div>
  );
}
