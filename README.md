# Vereins-Rechnungen

Web-Anwendung für Vereine / Non-Profit-Organisationen zur digitalen
Erfassung, Prüfung, Freigabe und Auswertung von Rechnungen und
Kostenerstattungen. Ersetzt die ursprünglich geplante
Power-Apps-/SharePoint-Lösung durch eine eigenständige Web-App.

## Funktionsumfang (MVP)

- Login mit Rollen: Einreicher, Freigeber, Kassier, Admin (ein Nutzer kann mehrere Rollen haben)
- Stammdatenverwaltung für Projekte und Kostenstellen (aktiv/inaktiv, Projektart-Filter)
- Rechnungserfassung mit Beleg-Upload (PDF/JPEG/PNG) und beliebig vielen Splits auf Projekt + Kostenstelle
- Serverseitige Validierung: Summe der Splits muss dem Gesamtbetrag entsprechen, nur aktive Stammdaten wählbar, Kostenstelle muss zur Projektart passen
- Freigabe-Workflow: Entwurf → Eingereicht → Freigegeben/Abgelehnt → Bezahlt, mit Statushistorie/Audit-Log
- E-Mail-Benachrichtigungen bei Einreichung, Freigabe und Ablehnung (ohne SMTP-Konfiguration nur Server-Log)
- Listenansicht mit Filtern (Status, Projekt, Zeitraum) und CSV-Export
- Bezahlte/archivierte Rechnungen sind für alle außer Admin gesperrt

## Technologie

- [Next.js](https://nextjs.org) (App Router, TypeScript) für Frontend und Backend (API-Routen)
- [Prisma](https://www.prisma.io) + SQLite als Datenbank (für Produktion auf PostgreSQL/MySQL umstellbar, `DATABASE_URL` anpassen und `provider` in `prisma/schema.prisma` ändern)
- Eigene Session-Verwaltung über signierte JWT-Cookies (`jose` + `bcryptjs`), keine externe Auth-Abhängigkeit
- Belege werden außerhalb des öffentlichen Verzeichnisses unter `storage/uploads/` abgelegt und nur über eine authentifizierte API-Route ausgeliefert
- Tailwind CSS für ein einfaches, mobilfreundliches UI

## Setup

```bash
npm install
cp .env.example .env
# JWT_SECRET in .env setzen, z. B.: openssl rand -hex 32

npm run db:migrate   # legt die SQLite-Datenbank an
npm run db:seed      # Beispiel-Projekte, Kostenstellen und Nutzer

npm run dev
```

Die App läuft danach unter `http://localhost:3000`.

### Beispiel-Zugänge (aus dem Seed-Skript)

| Rolle | E-Mail | Passwort |
| --- | --- | --- |
| Admin | admin@verein.example | test1234 |
| Kassier | kassier@verein.example | test1234 |
| Freigeber | freigeber@verein.example | test1234 |
| Einreicher | einreicher@verein.example | test1234 |

Passwörter über die Nutzerverwaltung (`/admin/users`) ändern bzw. neue
Nutzer mit echten E-Mail-Adressen anlegen, bevor die Anwendung produktiv
genutzt wird.

## Datenmodell

`Project` (Projekt), `CostCenter` (Kostenstelle), `Invoice` (Rechnung),
`InvoiceSplit` (Aufteilung auf Projekt/Kostenstelle), `Document` (Beleg),
`User` + `UserRoleAssignment` (Rollen), `InvoiceStatusEvent`
(Statushistorie/Audit-Log). Details siehe `prisma/schema.prisma`.

## Produktionsbetrieb

- `JWT_SECRET` durch einen zufälligen, geheimen Wert ersetzen
- `SMTP_*`-Variablen setzen, damit echte Benachrichtigungs-Mails versendet werden
- `UPLOAD_DIR` auf ein persistentes Verzeichnis (bzw. Netzwerkfreigabe) zeigen lassen
- Für mehrere gleichzeitige Nutzer empfiehlt sich statt SQLite eine
  PostgreSQL-Datenbank (`DATABASE_URL` anpassen, `provider` in
  `prisma/schema.prisma` auf `postgresql` ändern, `npm run db:migrate` erneut ausführen)

## Spätere Erweiterungen (bewusst nicht im MVP)

- Automatische Rechnungsanalyse über Azure Document Intelligence (Vorschläge für Lieferant, Betrag, Datum, MwSt. – Nutzer bestätigt final)
- Export-Schnittstelle zu Buchhaltungsbutler
- Dashboard-/Power-BI-ähnliche Auswertungen
- Wiederkehrende Rechnungen, Budgetprüfung, OCR-Volltextsuche
