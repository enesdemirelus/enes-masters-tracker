-- AlterTable
ALTER TABLE "Schools" ADD COLUMN "offer_deadline" DATETIME;

-- CreateTable
CREATE TABLE "Document" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "school_id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Document_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "Schools" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Document_school_id_idx" ON "Document"("school_id");

