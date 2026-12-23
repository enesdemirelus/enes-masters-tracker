import { NextResponse } from "next/server";
import { prisma } from "@/prisma/client";
import { readUpload, removeUploads } from "@/lib/uploads";

/** Streams the PDF inline (opens in the browser's viewer); ?download=1 saves it. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const document = await prisma.document.findUnique({ where: { id } });
  if (!document) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  let bytes: Buffer;
  try {
    bytes = await readUpload(document.id);
  } catch {
    return NextResponse.json({ error: "File is missing" }, { status: 404 });
  }

  const download = new URL(request.url).searchParams.has("download");
  const ascii = document.filename.replace(/[^\x20-\x7e]/g, "_");
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(bytes.length),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(document.filename)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox",
    },
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const document = await prisma.document.findUnique({ where: { id }, select: { id: true } });
  if (!document) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }
  await prisma.document.delete({ where: { id } });
  await removeUploads([id]).catch((error) => console.error("Error removing file:", error));
  return NextResponse.json({ ok: true });
}
