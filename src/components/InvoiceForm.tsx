"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ALLOWED_SCOPES_BY_PROJECT_TYPE,
  type CostCenterScope,
  type ProjectType,
} from "@/lib/constants";
import { euroInputToCents, centsToEuroString } from "@/lib/money";

type Project = { id: string; name: string; type: string };
type CostCenter = { id: string; name: string; scope: string };
type Approver = { id: string; name: string };

type SplitRow = {
  projectId: string;
  costCenterId: string;
  amount: string;
  description: string;
};

export default function InvoiceForm({
  projects,
  costCenters,
  approvers,
  defaultProjectId,
}: {
  projects: Project[];
  costCenters: CostCenter[];
  approvers: Approver[];
  defaultProjectId: string;
}) {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState(defaultProjectId);
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [totalAmount, setTotalAmount] = useState("");
  const [supplier, setSupplier] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [approverId, setApproverId] = useState(approvers[0]?.id ?? "");
  const [payeeName, setPayeeName] = useState("");
  const [submitterNote, setSubmitterNote] = useState("");
  const [splits, setSplits] = useState<SplitRow[]>([
    { projectId: defaultProjectId, costCenterId: "", amount: "", description: "" },
  ]);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<"draft" | "submit" | null>(null);

  function costCentersForProject(pid: string) {
    const project = projects.find((p) => p.id === pid);
    if (!project) return costCenters;
    const allowed = ALLOWED_SCOPES_BY_PROJECT_TYPE[project.type as ProjectType];
    return costCenters.filter((c) => allowed?.includes(c.scope as CostCenterScope));
  }

  function addSplit() {
    setSplits((prev) => [...prev, { projectId, costCenterId: "", amount: "", description: "" }]);
  }

  function removeSplit(index: number) {
    setSplits((prev) => prev.filter((_, i) => i !== index));
  }

  function updateSplit(index: number, patch: Partial<SplitRow>) {
    setSplits((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  const totalCents = euroInputToCents(totalAmount);
  const splitsSumCents = splits.reduce((acc, s) => acc + (euroInputToCents(s.amount) ?? 0), 0);
  const sumsMatch = totalCents !== null && totalCents === splitsSumCents && totalCents > 0;

  const canSave = useMemo(() => {
    if (!title.trim() || !projectId || !invoiceDate || !approverId) return false;
    if (totalCents === null || totalCents <= 0) return false;
    if (splits.length === 0) return false;
    if (splits.some((s) => !s.projectId || !s.costCenterId || euroInputToCents(s.amount) === null)) return false;
    return true;
  }, [title, projectId, invoiceDate, approverId, totalCents, splits]);

  async function handleSave(mode: "draft" | "submit") {
    setError(null);
    if (!canSave) {
      setError("Bitte alle Pflichtfelder ausfüllen.");
      return;
    }
    if (!sumsMatch) {
      setError("Die Summe der Splits muss dem Gesamtbetrag entsprechen.");
      return;
    }
    if (mode === "submit" && files.length === 0) {
      setError("Zum Einreichen wird mindestens ein Beleg benötigt.");
      return;
    }

    setSaving(mode);
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          projectId,
          invoiceDate,
          totalAmountCents: totalCents,
          supplier: supplier || null,
          invoiceNumber: invoiceNumber || null,
          approverId,
          payeeName: payeeName || null,
          submitterNote: submitterNote || null,
          splits: splits.map((s) => ({
            projectId: s.projectId,
            costCenterId: s.costCenterId,
            amountCents: euroInputToCents(s.amount),
            description: s.description || null,
          })),
        }),
      });
      const invoice = await res.json();
      if (!res.ok) {
        setError(invoice.error ?? "Fehler beim Speichern der Rechnung");
        return;
      }

      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);
        const uploadRes = await fetch(`/api/invoices/${invoice.id}/documents`, {
          method: "POST",
          body: formData,
        });
        if (!uploadRes.ok) {
          const data = await uploadRes.json().catch(() => ({}));
          setError(`Beleg-Upload fehlgeschlagen: ${data.error ?? "unbekannter Fehler"}`);
          router.push(`/invoices/${invoice.id}`);
          return;
        }
      }

      if (mode === "submit") {
        const submitRes = await fetch(`/api/invoices/${invoice.id}/submit`, { method: "POST" });
        if (!submitRes.ok) {
          const data = await submitRes.json().catch(() => ({}));
          setError(`Einreichen fehlgeschlagen: ${data.error ?? "unbekannter Fehler"}`);
          router.push(`/invoices/${invoice.id}`);
          return;
        }
      }

      router.push(`/invoices/${invoice.id}`);
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg border border-slate-200 p-4 space-y-3">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Titel *</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="z. B. Amazon Bestellung Kostüme"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Projekt *</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Rechnungsdatum *</label>
            <input
              type="date"
              value={invoiceDate}
              onChange={(e) => setInvoiceDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Gesamtbetrag (EUR) *</label>
            <input
              inputMode="decimal"
              value={totalAmount}
              onChange={(e) => setTotalAmount(e.target.value)}
              placeholder="120,00"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Freigeber *</label>
            <select
              value={approverId}
              onChange={(e) => setApproverId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
            >
              {approvers.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Lieferant</label>
            <input
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Rechnungsnummer</label>
            <input
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Kostenerstattung an</label>
          <input
            value={payeeName}
            onChange={(e) => setPayeeName(e.target.value)}
            placeholder="Name der Person / des Zahlungsempfängers"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Bemerkung</label>
          <textarea
            value={submitterNote}
            onChange={(e) => setSubmitterNote(e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
          />
        </div>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4 space-y-3">
        <h2 className="font-medium text-slate-900">Beleg</h2>
        <input
          type="file"
          multiple
          accept="application/pdf,image/jpeg,image/png"
          onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
          className="block w-full text-sm"
        />
        {files.length > 0 && (
          <ul className="text-sm text-slate-600 space-y-1">
            {files.map((f, i) => (
              <li key={i}>{f.name}</li>
            ))}
          </ul>
        )}
        <p className="text-xs text-slate-500">PDF, JPEG oder PNG, max. 15 MB pro Datei.</p>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-medium text-slate-900">Aufteilung auf Projekte / Kostenstellen</h2>
          <button type="button" onClick={addSplit} className="text-sm text-blue-600 hover:underline">
            + Split hinzufügen
          </button>
        </div>

        <div className="space-y-3">
          {splits.map((split, index) => {
            const allowedCostCenters = costCentersForProject(split.projectId);
            return (
              <div key={index} className="border border-slate-200 rounded-lg p-3 grid gap-2 sm:grid-cols-[1.2fr_1.2fr_0.8fr_1fr_auto] sm:items-end">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Projekt</label>
                  <select
                    value={split.projectId}
                    onChange={(e) => updateSplit(index, { projectId: e.target.value, costCenterId: "" })}
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Kostenstelle</label>
                  <select
                    value={split.costCenterId}
                    onChange={(e) => updateSplit(index, { costCenterId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                  >
                    <option value="">Bitte wählen</option>
                    {allowedCostCenters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Betrag (EUR)</label>
                  <input
                    inputMode="decimal"
                    value={split.amount}
                    onChange={(e) => updateSplit(index, { amount: e.target.value })}
                    placeholder="40,00"
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Beschreibung</label>
                  <input
                    value={split.description}
                    onChange={(e) => updateSplit(index, { description: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeSplit(index)}
                  disabled={splits.length === 1}
                  className="text-sm text-red-600 hover:underline disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Entfernen
                </button>
              </div>
            );
          })}
        </div>

        <div className={`text-sm font-medium ${sumsMatch ? "text-green-700" : "text-red-600"}`}>
          Summe Splits: {centsToEuroString(splitsSumCents)}
          {totalCents !== null && !sumsMatch && ` (Gesamtbetrag: ${centsToEuroString(totalCents)})`}
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={saving !== null}
          onClick={() => handleSave("draft")}
          className="rounded-lg border border-slate-300 px-4 py-2 text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          {saving === "draft" ? "Speichern…" : "Als Entwurf speichern"}
        </button>
        <button
          type="button"
          disabled={saving !== null}
          onClick={() => handleSave("submit")}
          className="rounded-lg bg-blue-600 text-white font-medium px-4 py-2 hover:bg-blue-700 disabled:opacity-60"
        >
          {saving === "submit" ? "Wird eingereicht…" : "Speichern & einreichen"}
        </button>
      </div>
    </div>
  );
}
