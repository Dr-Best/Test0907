import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function upsertUser(name: string, email: string, roles: string[]) {
  const passwordHash = await bcrypt.hash("test1234", 12);
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { name, email, passwordHash, active: true },
  });
  for (const role of roles) {
    await prisma.userRoleAssignment.upsert({
      where: { userId_role: { userId: user.id, role } },
      update: {},
      create: { userId: user.id, role },
    });
  }
  return user;
}

async function main() {
  const admin = await upsertUser("Admin Verein", "admin@verein.example", ["ADMIN"]);
  const kassier = await upsertUser("Kassier Verein", "kassier@verein.example", ["KASSIER"]);
  const freigeber = await upsertUser("Freigeber Vorstand", "freigeber@verein.example", ["FREIGEBER"]);
  const einreicher = await upsertUser("Einreicher Mitglied", "einreicher@verein.example", ["EINREICHER"]);

  const projektAllgemein = await prisma.project.upsert({
    where: { id: "seed-projekt-allgemein" },
    update: {},
    create: {
      id: "seed-projekt-allgemein",
      name: "Allgemeiner Vereinsbetrieb",
      type: "ALLGEMEIN",
      active: true,
      description: "Laufende Vereinskosten außerhalb einzelner Produktionen",
      sortOrder: 0,
    },
  });

  const produktionA = await prisma.project.upsert({
    where: { id: "seed-produktion-a" },
    update: {},
    create: {
      id: "seed-produktion-a",
      name: "Produktion A",
      type: "PROJEKT",
      active: true,
      description: "Beispielproduktion für die Erfassung",
      sortOrder: 1,
    },
  });

  const kostenstelleMaske = await prisma.costCenter.upsert({
    where: { id: "seed-kst-maske" },
    update: {},
    create: {
      id: "seed-kst-maske",
      name: "Maske",
      scope: "PROJEKTE",
      active: true,
      sortOrder: 0,
    },
  });

  const kostenstelleKostueme = await prisma.costCenter.upsert({
    where: { id: "seed-kst-kostueme" },
    update: {},
    create: {
      id: "seed-kst-kostueme",
      name: "Kostüme",
      scope: "PROJEKTE",
      active: true,
      sortOrder: 1,
    },
  });

  const kostenstelleTechnik = await prisma.costCenter.upsert({
    where: { id: "seed-kst-technik" },
    update: {},
    create: {
      id: "seed-kst-technik",
      name: "Technik Verein",
      scope: "BEIDE",
      active: true,
      sortOrder: 2,
    },
  });

  console.log("Seed abgeschlossen:");
  console.log({
    users: [admin.email, kassier.email, freigeber.email, einreicher.email],
    projects: [projektAllgemein.name, produktionA.name],
    costCenters: [kostenstelleMaske.name, kostenstelleKostueme.name, kostenstelleTechnik.name],
    hinweis: "Passwort für alle Beispiel-Nutzer: test1234",
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
