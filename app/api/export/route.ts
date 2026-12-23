import { NextResponse } from "next/server";
import { prisma } from "@/prisma/client";
import { readUpload } from "@/lib/uploads";

/** Full JSON dump of the tracker — the "Export data" button in the sidebar. */
export async function GET() {
  try {
    const schools = await prisma.schools.findMany({ orderBy: { name: "asc" } });
    const documentRows = await prisma.document.findMany({ orderBy: { created_at: "asc" } });
    // PDFs ride along as base64 so the export is a complete backup.
    const documents = await Promise.all(
      documentRows.map(async (doc) => ({
        ...doc,
        pdf_base64: await readUpload(doc.id)
          .then((bytes) => bytes.toString("base64"))
          .catch(() => null),
      }))
    );

    return NextResponse.json(
      {
        exported_at: new Date().toISOString(),
        schools,
        documents,
      },
      {
        headers: {
          "Content-Disposition":
            'attachment; filename="masters-tracker-export.json"',
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Error exporting data:", error);
    return NextResponse.json(
      { error: "Failed to export data" },
      { status: 500 }
    );
  }
}
