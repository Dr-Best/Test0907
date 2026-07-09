import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";

function getUploadRoot() {
  return path.resolve(
    /* turbopackIgnore: true */ process.cwd(),
    process.env.UPLOAD_DIR ?? "./storage/uploads"
  );
}

function sanitizeBaseName(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[^\w.\- ]/g, "")
    .replace(/\s+/g, "-")
    .slice(0, 80);
}

// Erzeugt einen sprechenden, aber kollisionsfreien Dateinamen, z. B.
// 2026-03-12_Amazon_120-00EUR_ab12cd.pdf (Abschnitt 8).
export function buildStoredFileName(originalName: string) {
  const ext = path.extname(originalName) || "";
  const base = sanitizeBaseName(path.basename(originalName, ext)) || "beleg";
  const unique = randomUUID().slice(0, 8);
  return `${base}_${unique}${ext}`;
}

export async function saveUploadedFile(buffer: Buffer, storedFileName: string) {
  const root = getUploadRoot();
  await mkdir(root, { recursive: true });
  const fullPath = path.join(root, storedFileName);
  await writeFile(fullPath, buffer);
  return storedFileName; // relativer Pfad, wird als Document.storedPath gespeichert
}

export async function readStoredFile(storedFileName: string) {
  const root = getUploadRoot();
  const fullPath = path.join(root, storedFileName);
  if (!fullPath.startsWith(root)) {
    throw new Error("Ungültiger Dateipfad");
  }
  return readFile(fullPath);
}

export async function deleteStoredFile(storedFileName: string) {
  const root = getUploadRoot();
  const fullPath = path.join(root, storedFileName);
  if (!fullPath.startsWith(root)) {
    throw new Error("Ungültiger Dateipfad");
  }
  await unlink(fullPath).catch(() => undefined);
}
