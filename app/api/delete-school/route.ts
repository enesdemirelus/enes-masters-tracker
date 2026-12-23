import { NextResponse } from "next/server";
import { prisma } from "@/prisma/client";
import { removeUploads } from "@/lib/uploads";

export async function POST(request: Request) {
  try {
    const { id } = await request.json();

    if (!id) {
      return NextResponse.json(
        { error: "School ID is required" },
        { status: 400 }
      );
    }

    const documents = await prisma.document.findMany({
      where: { school_id: id },
      select: { id: true },
    });

    // Documents rows go with the school (ON DELETE CASCADE); their files don't.
    const deletedSchool = await prisma.schools.delete({
      where: { id }
    });
    await removeUploads(documents.map((d) => d.id)).catch((error) =>
      console.error("Error removing school files:", error)
    );

    return NextResponse.json(deletedSchool);
  } catch (error) {
    if ((error as { code?: string })?.code === "P2025") {
      return NextResponse.json({ error: "School not found" }, { status: 404 });
    }
    console.error("Error deleting school:", error);
    return NextResponse.json(
      { error: "Failed to delete school" },
      { status: 500 }
    );
  }
}
