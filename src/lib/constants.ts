export const ROLES = ["EINREICHER", "FREIGEBER", "KASSIER", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  EINREICHER: "Einreicher",
  FREIGEBER: "Freigeber",
  KASSIER: "Kassier",
  ADMIN: "Admin",
};

export const PROJECT_TYPES = ["ALLGEMEIN", "PROJEKT"] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  ALLGEMEIN: "Allgemein",
  PROJEKT: "Projekt / Produktion",
};

export const COST_CENTER_SCOPES = ["ALLGEMEIN", "PROJEKTE", "BEIDE"] as const;
export type CostCenterScope = (typeof COST_CENTER_SCOPES)[number];

export const COST_CENTER_SCOPE_LABELS: Record<CostCenterScope, string> = {
  ALLGEMEIN: "Allgemein",
  PROJEKTE: "Projekte",
  BEIDE: "Beide",
};

// Welche Kostenstellen-Scopes sind für welche Projektart erlaubt (Abschnitt 7).
export const ALLOWED_SCOPES_BY_PROJECT_TYPE: Record<ProjectType, CostCenterScope[]> = {
  ALLGEMEIN: ["ALLGEMEIN", "BEIDE"],
  PROJEKT: ["PROJEKTE", "BEIDE"],
};

export const INVOICE_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "IN_REVIEW",
  "APPROVED",
  "REJECTED",
  "PAID",
  "ARCHIVED",
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  DRAFT: "Entwurf",
  SUBMITTED: "Eingereicht",
  IN_REVIEW: "In Prüfung",
  APPROVED: "Freigegeben",
  REJECTED: "Abgelehnt",
  PAID: "Bezahlt",
  ARCHIVED: "Archiviert",
};

export const PAYMENT_STATUSES = ["OFFEN", "BEZAHLT"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  OFFEN: "Offen",
  BEZAHLT: "Bezahlt",
};

// Rechnungen in diesen Status dürfen von Einreichern nicht mehr frei
// bearbeitet werden (Abschnitt 10).
export const LOCKED_STATUSES: InvoiceStatus[] = ["PAID", "ARCHIVED"];

export const ACCEPTED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
];

export const MAX_UPLOAD_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
