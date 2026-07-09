"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ALLOWED_SCOPES_BY_PROJECT_TYPE,
  type CostCenterScope,
  type ProjectType,
} from "@/lib/constants";
import { euroInputToCents, centsToEuroInput, centsToEuroString } from "@/lib/money";

type Project = { id: string; name: string; type: string };
type CostCenter = { id: string; name: string; scope: string };
type Approver = { id: string; name: string };

type SplitRow = {
  projectId: string;
  costCenterId: string;
  amount: string;
  description: string;
};

type InvoiceData = {
  id: string;
  title: string;
  projectId: string;
  invoiceDate: string;
  totalAmountCents: number;
  supplier: string | null;
  invoiceNumber: string | null;
  approverId: string;
  payeeName: string | null;
  submitterNote: string | null;
  splits: { projectId: string; costCenterId: string; amountCents: number; description: string | null }[];
  documents: { id: string; fileName: string }[];
};

export default function InvoiceEditForm({
  invoice,
  projects,
  costCenters,
  approvers,
}: {
  invoice: InvoiceData;
  projects: Project[];
  costCenters: CostCenter[];
  approvers: Approver[];
}) {
  const router = useRouter();

  const [title, setTitle] = useState(invoice.title);
  const [projectId, setProjectId] = useState(invoice.projectId);
  const [invoiceDate, setInvoiceDate] = useState(invoice.invoiceDate);
  const [totalAmount, setTotalAmount] = useState(centsToEuroInput(invoice.totalAmountCents));
  const [supplier, setSupplier] = useState(invoice.supplier ?? "");
  const [invoiceNumber, setInvoiceNumber] = useState(invoice.invoiceNumber ?? "");
  const [approverId, setApproverId] = useState(invoice.approverId);
  const [payeeName, setPayeeName] = useState(invoice.payeeName ?? "");
  const [submitterNote, setSubmitterNote] = useState(invoice.submitterNote ?? "");
  const [splits, setSplits] = useState<SplitRow[]>(
    invoice.splits.map((s) => ({
      projectId: s.projectId,
      costCenterId: s.costCenterId,
      amount: centsToEuroInput(s.amountCents),
      description: s.description ?? "",
    }))
  );
  const [documents, setDocuments] = useState(invoice.documents);
  const [newFiles, setNewFiles] = useState<File[]>([]);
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

  async function deleteDocument(docId: string) {
    const res = await fetch(`/api/invoices/${invoice.id}/documents/${docId}`, { method: "DELETE" });
    if (res.ok) {
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
    }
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
    if (mode === "submit" && documents.length === 0 && newFiles.length === 0) {
      setError("Zum Einreichen wird mindestens ein Beleg benötigt.");
      return;
    }

    setSaving(mode);
    try {
      const res = await fetch(`/api/invoices/${invoice.id}`, {
        method: "PATCH",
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
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Fehler beim Speichern");
        return;
      }

      for (const file of newFiles) {
        const formData = new FormData();
        formData.append("file", file);
        const uploadRes = await fetch(`/api/invoices/${invoice.id}/documents`, {
          method: "POST",
          body: formData,
        });
        if (!uploadRes.ok) {
          const uploadData = await uploadRes.json().catch(() => ({}));
          setError(`Beleg-Upload fehlgeschlagen: ${uploadData.error ?? "unbekannter Fehler"}`);
          return;
        }
      }

      if (mode === "submit") {
        const submitRes = await fetch(`/api/invoices/${invoice.id}/submit`, { method: "POST" });
        if (!submitRes.ok) {
          const submitData = await submitRes.json().catch(() => ({}));
          setError(`Einreichen fehlgeschlagen: ${submitData.error ?? "unbekannter Fehler"}`);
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
        <h2 className="font-medium text-slate-900">Belege</h2>
        {documents.length > 0 && (
          <ul className="space-y-1">
            {documents.map((d) => (
              <li key={d.id} className="flex items-center justify-between text-sm">
                <a
                  href={`/api/invoices/${invoice.id}/documents/${d.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  {d.fileName}
                </a>
                <button type="button" onClick={() => deleteDocument(d.id)} className="text-red-600 hover:underline">
                  Entfernen
                </button>
              </li>
            ))}
          </ul>
        )}
        <input
          type="file"
          multiple
          accept="application/pdf,image/jpeg,image/png"
          onChange={(e) => setNewFiles(Array.from(e.target.files ?? []))}
          className="block w-full text-sm"
        />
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
              <div
                key={index}
                className="border border-slate-200 rounded-lg p-3 grid gap-2 sm:grid-cols-[1.2fr_1.2fr_0.8fr_1fr_auto] sm:items-end"
              >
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
          {saving === "draft" ? "Speichern…" : "Speichern"}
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
