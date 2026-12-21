-- CreateTable
CREATE TABLE "Schools" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'APPLYING',
    "priority" TEXT NOT NULL DEFAULT 'OTHERS',
    "logo" TEXT NOT NULL DEFAULT '',
    "removal_reason" TEXT DEFAULT '',
    "removed" BOOLEAN NOT NULL DEFAULT false,
    "more_info_notes" TEXT DEFAULT '',
    "gre" TEXT NOT NULL DEFAULT 'NOT_REQUIRED',
    "recommendation_count" INTEGER NOT NULL DEFAULT 3,
    "non_thesis_option" BOOLEAN NOT NULL DEFAULT false,
    "professional_masters" BOOLEAN NOT NULL DEFAULT false,
    "duration" TEXT DEFAULT '',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "apply_option" TEXT NOT NULL DEFAULT 'UNDECIDED',
    "apply_option_note" TEXT NOT NULL DEFAULT '',
    "deadline" DATETIME,
    "application_fee" INTEGER,
    "program_url" TEXT DEFAULT '',
    "portal_url" TEXT DEFAULT '',
    "applied_date" DATETIME,
    "decision_date" DATETIME
);

-- CreateTable
CREATE TABLE "ChecklistItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "school_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "ChecklistItem_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "Schools" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Recommender" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT ''
);

-- CreateTable
CREATE TABLE "LetterRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "school_id" TEXT NOT NULL,
    "recommender_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NOT_ASKED',
    CONSTRAINT "LetterRequest_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "Schools" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LetterRequest_recommender_id_fkey" FOREIGN KEY ("recommender_id") REFERENCES "Recommender" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "LetterRequest_school_id_recommender_id_key" ON "LetterRequest"("school_id", "recommender_id");
