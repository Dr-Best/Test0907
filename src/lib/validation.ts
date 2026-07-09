import { z } from "zod";
import { COST_CENTER_SCOPES, PROJECT_TYPES, ROLES } from "@/lib/constants";

export const projectSchema = z.object({
  name: z.string().trim().min(1, "Projektname ist erforderlich"),
  type: z.enum(PROJECT_TYPES),
  active: z.boolean().default(true),
  description: z.string().trim().optional().nullable(),
  sortOrder: z.coerce.number().int().default(0),
});

export const costCenterSchema = z.object({
  name: z.string().trim().min(1, "Kostenstellenname ist erforderlich"),
  scope: z.enum(COST_CENTER_SCOPES),
  active: z.boolean().default(true),
  description: z.string().trim().optional().nullable(),
  sortOrder: z.coerce.number().int().default(0),
});

export const splitInputSchema = z.object({
  projectId: z.string().min(1, "Projekt ist erforderlich"),
  costCenterId: z.string().min(1, "Kostenstelle ist erforderlich"),
  amountCents: z.number().int().positive("Betrag muss größer als 0 sein"),
  description: z.string().trim().optional().nullable(),
});

export const invoiceInputSchema = z.object({
  title: z.string().trim().min(1, "Titel ist erforderlich"),
  projectId: z.string().min(1, "Projekt ist erforderlich"),
  invoiceDate: z.string().min(1, "Rechnungsdatum ist erforderlich"),
  totalAmountCents: z.number().int().positive("Gesamtbetrag muss größer als 0 sein"),
  supplier: z.string().trim().optional().nullable(),
  invoiceNumber: z.string().trim().optional().nullable(),
  approverId: z.string().min(1, "Freigeber ist erforderlich"),
  payeeName: z.string().trim().optional().nullable(),
  submitterNote: z.string().trim().optional().nullable(),
  splits: z.array(splitInputSchema).min(1, "Mindestens ein Split ist erforderlich"),
});

export const userSchema = z.object({
  name: z.string().trim().min(1, "Name ist erforderlich"),
  email: z.string().trim().email("Gültige E-Mail erforderlich"),
  roles: z.array(z.enum(ROLES)).min(1, "Mindestens eine Rolle ist erforderlich"),
  active: z.boolean().default(true),
  password: z.string().min(8, "Passwort muss mindestens 8 Zeichen haben").optional(),
});

export function validateSplitsSumToTotal(
  splits: { amountCents: number }[],
  totalAmountCents: number
) {
  const sum = splits.reduce((acc, s) => acc + s.amountCents, 0);
  return sum === totalAmountCents;
}
