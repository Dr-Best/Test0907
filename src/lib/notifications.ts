import nodemailer from "nodemailer";

function getTransport() {
  if (!process.env.SMTP_HOST) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
}

// Ohne konfigurierten SMTP-Server wird die Benachrichtigung nur ins
// Server-Log geschrieben, damit die Anwendung auch ohne Mail-Setup lauffähig ist.
export async function sendNotification(to: string, subject: string, text: string) {
  const transport = getTransport();
  if (!transport) {
    console.log(`[Benachrichtigung] an ${to}: ${subject}\n${text}`);
    return;
  }
  await transport.sendMail({
    from: process.env.SMTP_FROM ?? "no-reply@example.org",
    to,
    subject,
    text,
  });
}

export function invoiceUrl(invoiceId: string) {
  const base = process.env.APP_BASE_URL ?? "http://localhost:3000";
  return `${base}/invoices/${invoiceId}`;
}
