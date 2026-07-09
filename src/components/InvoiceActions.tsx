"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function InvoiceActions({
  invoiceId,
  canSubmit,
  canReview,
  canMarkPaid,
}: {
  invoiceId: string;
  canSubmit: boolean;
  canReview: boolean;
  canMarkPaid: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [reason, setReason] = useState("");

  async function call(path: string, body?: unknown) {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Aktion fehlgeschlagen");
        return;
      }
      router.refresh();
      setShowRejectForm(false);
    } finally {
      setBusy(false);
    }
  }

  if (!canSubmit && !canReview && !canMarkPaid) return null;

  return (
    <div className="bg-white rounded-lg border border-slate-200 p-4 space-y-3">
      <h2 className="font-medium text-slate-900">Aktionen</h2>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap gap-3">
        {canSubmit && (
          <button
            disabled={busy}
            onClick={() => call(`/api/invoices/${invoiceId}/submit`)}
            className="rounded-lg bg-blue-600 text-white font-medium px-4 py-2 hover:bg-blue-700 disabled:opacity-60"
          >
            Einreichen
          </button>
        )}
        {canReview && (
          <>
            <button
              disabled={busy}
              onClick={() => call(`/api/invoices/${invoiceId}/approve`)}
              className="rounded-lg bg-green-600 text-white font-medium px-4 py-2 hover:bg-green-700 disabled:opacity-60"
            >
              Freigeben
            </button>
            <button
              disabled={busy}
              onClick={() => setShowRejectForm((v) => !v)}
              className="rounded-lg border border-red-300 text-red-600 font-medium px-4 py-2 hover:bg-red-50 disabled:opacity-60"
            >
              Ablehnen
            </button>
          </>
        )}
        {canMarkPaid && (
          <button
            disabled={busy}
            onClick={() => call(`/api/invoices/${invoiceId}/mark-paid`)}
            className="rounded-lg bg-slate-800 text-white font-medium px-4 py-2 hover:bg-slate-900 disabled:opacity-60"
          >
            Als bezahlt markieren
          </button>
        )}
      </div>

      {showRejectForm && (
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <label className="block text-sm font-medium text-slate-700">Begründung für die Ablehnung *</label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
          />
          <button
            disabled={busy || reason.trim().length === 0}
            onClick={() => call(`/api/invoices/${invoiceId}/reject`, { reason })}
            className="rounded-lg bg-red-600 text-white font-medium px-4 py-2 hover:bg-red-700 disabled:opacity-60"
          >
            Ablehnung bestätigen
          </button>
        </div>
      )}
    </div>
  );
}
