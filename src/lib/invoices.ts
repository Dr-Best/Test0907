import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/errors";
import { hasRole } from "@/lib/auth";
import { sendNotification, invoiceUrl } from "@/lib/notifications";
import {
  ALLOWED_SCOPES_BY_PROJECT_TYPE,
  LOCKED_STATUSES,
  type CostCenterScope,
  type ProjectType,
  type Role,
} from "@/lib/constants";

export const EDITABLE_STATUSES = ["DRAFT", "REJECTED"];

type CurrentUser = {
  id: string;
  name: string;
  email: string;
  roles: Role[];
};

export function invoiceVisibilityWhere(user: CurrentUser) {
  if (hasRole(user.roles, "ADMIN", "KASSIER")) {
    return {};
  }
  const or: Record<string, unknown>[] = [{ submitterId: user.id }];
  if (hasRole(user.roles, "FREIGEBER")) {
    or.push({ approverId: user.id });
  }
  return { OR: or };
}

export async function loadInvoiceOrThrow(invoiceId: string) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: {
      project: true,
      submitter: { select: { id: true, name: true, email: true } },
      approver: { select: { id: true, name: true, email: true } },
      splits: { include: { project: true, costCenter: true }, orderBy: { sortOrder: "asc" } },
      documents: true,
      statusEvents: { include: { actor: { select: { name: true } } }, orderBy: { createdAt: "asc" } },
    },
  });
  if (!invoice) throw new AppError("Rechnung nicht gefunden", 404);
  return invoice;
}

export function assertCanViewInvoice(
  user: CurrentUser,
  invoice: { submitterId: string; approverId: string | null }
) {
  if (hasRole(user.roles, "ADMIN", "KASSIER")) return;
  if (invoice.submitterId === user.id) return;
  if (invoice.approverId === user.id) return;
  throw new AppError("Keine Berechtigung für diese Rechnung", 403);
}

export function assertEditable(invoice: { status: string; submitterId: string }, user: CurrentUser) {
  if (!hasRole(user.roles, "ADMIN") && invoice.submitterId !== user.id) {
    throw new AppError("Nur der Einreicher oder ein Admin kann diese Rechnung bearbeiten", 403);
  }
  if (LOCKED_STATUSES.includes(invoice.status as never)) {
    throw new AppError("Bezahlte oder archivierte Rechnungen können nicht mehr bearbeitet werden", 400);
  }
  if (!EDITABLE_STATUSES.includes(invoice.status)) {
    throw new AppError("Rechnung kann in diesem Status nicht bearbeitet werden", 400);
  }
}

async function recordStatusEvent(
  invoiceId: string,
  fromStatus: string,
  toStatus: string,
  actorId: string,
  comment?: string | null
) {
  await prisma.invoiceStatusEvent.create({
    data: { invoiceId, fromStatus, toStatus, actorId, comment: comment ?? null },
  });
}

export async function submitInvoice(invoiceId: string, actor: CurrentUser) {
  const invoice = await loadInvoiceOrThrow(invoiceId);

  if (!hasRole(actor.roles, "ADMIN") && invoice.submitterId !== actor.id) {
    throw new AppError("Nur der Einreicher kann diese Rechnung einreichen", 403);
  }
  if (!EDITABLE_STATUSES.includes(invoice.status)) {
    throw new AppError("Rechnung wurde bereits eingereicht", 400);
  }
  if (invoice.documents.length === 0) {
    throw new AppError("Bitte zuerst einen Beleg hochladen", 400);
  }
  if (invoice.splits.length === 0) {
    throw new AppError("Mindestens ein Split ist erforderlich", 400);
  }
  const splitSum = invoice.splits.reduce((acc, s) => acc + s.amountCents, 0);
  if (splitSum !== invoice.totalAmountCents) {
    throw new AppError("Die Summe der Splits muss dem Gesamtbetrag entsprechen", 400);
  }
  if (!invoice.approverId) {
    throw new AppError("Bitte einen Freigeber auswählen", 400);
  }
  if (!invoice.project.active) {
    throw new AppError("Das ausgewählte Projekt ist nicht mehr aktiv", 400);
  }
  for (const split of invoice.splits) {
    if (!split.project.active) {
      throw new AppError(`Projekt "${split.project.name}" in einem Split ist nicht mehr aktiv`, 400);
    }
    if (!split.costCenter.active) {
      throw new AppError(`Kostenstelle "${split.costCenter.name}" in einem Split ist nicht mehr aktiv`, 400);
    }
    const allowed = ALLOWED_SCOPES_BY_PROJECT_TYPE[split.project.type as ProjectType];
    if (allowed && !allowed.includes(split.costCenter.scope as CostCenterScope)) {
      throw new AppError(
        `Kostenstelle "${split.costCenter.name}" passt nicht zur Projektart von "${split.project.name}"`,
        400
      );
    }
  }

  await prisma.invoice.update({
    where: { id: invoiceId },
    data: { status: "SUBMITTED", submittedAt: new Date() },
  });
  await recordStatusEvent(invoiceId, invoice.status, "SUBMITTED", actor.id);

  if (invoice.approver) {
    await sendNotification(
      invoice.approver.email,
      `Neue Rechnung zur Freigabe: ${invoice.title}`,
      `${actor.name} hat die Rechnung "${invoice.title}" eingereicht.\n${invoiceUrl(invoiceId)}`
    );
  }

  return loadInvoiceOrThrow(invoiceId);
}

function assertIsApproverOrOverride(
  invoice: { approverId: string | null },
  actor: CurrentUser
) {
  const isAssignedApprover = invoice.approverId === actor.id;
  const canOverride = hasRole(actor.roles, "KASSIER", "ADMIN");
  if (!isAssignedApprover && !canOverride) {
    throw new AppError("Nur der zugewiesene Freigeber, Kassier oder Admin darf diese Aktion ausführen", 403);
  }
}

export async function approveInvoice(invoiceId: string, actor: CurrentUser, comment?: string) {
  const invoice = await loadInvoiceOrThrow(invoiceId);
  if (!["SUBMITTED", "IN_REVIEW"].includes(invoice.status)) {
    throw new AppError("Rechnung ist nicht in Prüfung", 400);
  }
  assertIsApproverOrOverride(invoice, actor);

  await prisma.invoice.update({
    where: { id: invoiceId },
    data: { status: "APPROVED", approvedAt: new Date(), reviewNote: comment ?? invoice.reviewNote },
  });
  await recordStatusEvent(invoiceId, invoice.status, "APPROVED", actor.id, comment);

  await sendNotification(
    invoice.submitter.email,
    `Rechnung freigegeben: ${invoice.title}`,
    `Deine Rechnung "${invoice.title}" wurde freigegeben.\n${invoiceUrl(invoiceId)}`
  );

  return loadInvoiceOrThrow(invoiceId);
}

export async function rejectInvoice(invoiceId: string, actor: CurrentUser, reason: string) {
  if (!reason || reason.trim().length === 0) {
    throw new AppError("Für eine Ablehnung ist eine Begründung erforderlich", 400);
  }
  const invoice = await loadInvoiceOrThrow(invoiceId);
  if (!["SUBMITTED", "IN_REVIEW"].includes(invoice.status)) {
    throw new AppError("Rechnung ist nicht in Prüfung", 400);
  }
  assertIsApproverOrOverride(invoice, actor);

  await prisma.invoice.update({
    where: { id: invoiceId },
    data: { status: "REJECTED", rejectedAt: new Date(), rejectionReason: reason },
  });
  await recordStatusEvent(invoiceId, invoice.status, "REJECTED", actor.id, reason);

  await sendNotification(
    invoice.submitter.email,
    `Rechnung abgelehnt: ${invoice.title}`,
    `Deine Rechnung "${invoice.title}" wurde abgelehnt.\nBegründung: ${reason}\n${invoiceUrl(invoiceId)}`
  );

  return loadInvoiceOrThrow(invoiceId);
}

export async function markInvoicePaid(invoiceId: string, actor: CurrentUser) {
  if (!hasRole(actor.roles, "KASSIER", "ADMIN")) {
    throw new AppError("Nur Kassier oder Admin dürfen Rechnungen als bezahlt markieren", 403);
  }
  const invoice = await loadInvoiceOrThrow(invoiceId);
  if (invoice.status !== "APPROVED") {
    throw new AppError("Nur freigegebene Rechnungen können als bezahlt markiert werden", 400);
  }

  await prisma.invoice.update({
    where: { id: invoiceId },
    data: { status: "PAID", paymentStatus: "BEZAHLT", paidAt: new Date() },
  });
  await recordStatusEvent(invoiceId, invoice.status, "PAID", actor.id);

  return loadInvoiceOrThrow(invoiceId);
}
