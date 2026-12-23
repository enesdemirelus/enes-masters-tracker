import { NextResponse } from "next/server";
import { prisma } from "@/prisma/client";
import {
  MAX_UPLOAD_BYTES,
  cleanFilename,
  looksLikePdf,
  removeUploads,
  saveUpload,
} from "@/lib/uploads";

const listSelect = { id: true, filename: true, size: true, created_at: true } as const;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const documents = await prisma.document.findMany({
    where: { school_id: id },
    orderBy: { created_at: "desc" },
    select: listSelect,
  });
  return NextResponse.json(documents);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const school = await prisma.schools.findUnique({ where: { id }, select: { id: true } });
  if (!school) {
    return NextResponse.json({ error: "School not found" }, { status: 404 });
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    // Also what an over-limit body looks like: middleware caps it at 12 MB.
    return NextResponse.json(
      { error: "Expected a PDF upload of 10 MB or less" },
      { status: 400 }
    );
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Expected a file upload" }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "PDF must be 10 MB or smaller" }, { status: 413 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!looksLikePdf(bytes)) {
    return NextResponse.json({ error: "Only PDF files can be uploaded" }, { status: 415 });
  }

  const document = await prisma.document.create({
    data: { school_id: id, filename: cleanFilename(file.name), size: bytes.length },
    select: listSelect,
  });

  try {
    await saveUpload(document.id, bytes);
  } catch (error) {
    console.error("Error saving upload:", error);
    await prisma.document.delete({ where: { id: document.id } }).catch(() => {});
    await removeUploads([document.id]).catch(() => {});
    return NextResponse.json({ error: "Could not save the file" }, { status: 500 });
  }

  return NextResponse.json(document, { status: 201 });
}
