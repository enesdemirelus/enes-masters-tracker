import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/** Where uploaded PDFs live. Railway: UPLOAD_DIR=/data/uploads (the volume). */
export const UPLOAD_DIR = path.resolve(
  process.env.UPLOAD_DIR || path.join(process.cwd(), "data", "uploads")
);

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Document ids are cuids; anything else never reaches the filesystem. */
function fileFor(id: string): string {
  if (!/^[a-z0-9]{10,40}$/i.test(id)) {
    throw new Error("Invalid document id");
  }
  return path.join(UPLOAD_DIR, `${id}.pdf`);
}

export async function saveUpload(id: string, bytes: Uint8Array): Promise<void> {
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(fileFor(id), bytes, { flag: "wx" });
}

export function readUpload(id: string): Promise<Buffer> {
  return readFile(fileFor(id));
}

export async function removeUploads(ids: string[]): Promise<void> {
  await Promise.all(ids.map((id) => rm(fileFor(id), { force: true })));
}

/** Real PDFs start with "%PDF-"; the browser-supplied MIME type is not trusted. */
export function looksLikePdf(bytes: Uint8Array): boolean {
  return (
    bytes.length > 5 &&
    bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 &&
    bytes[3] === 0x46 && bytes[4] === 0x2d
  );
}

/** Display name: keep it short and printable, always ending in .pdf. */
export function cleanFilename(name: string): string {
  const base = name
    .replace(/[\u0000-\u001f\u007f"\\/]/g, "")
    .replace(/\.pdf$/i, "")
    .trim()
    .slice(0, 120);
  return `${base || "document"}.pdf`;
}
