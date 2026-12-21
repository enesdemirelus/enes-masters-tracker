-- DropIndex
DROP INDEX "LetterRequest_school_id_recommender_id_key";

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "ChecklistItem";
PRAGMA foreign_keys=on;

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "LetterRequest";
PRAGMA foreign_keys=on;

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "Recommender";
PRAGMA foreign_keys=on;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Schools" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'APPLYING',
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
INSERT INTO "new_Schools" ("application_fee", "applied_date", "apply_option", "apply_option_note", "deadline", "decision_date", "duration", "gre", "id", "location", "logo", "more_info_notes", "name", "non_thesis_option", "portal_url", "professional_masters", "program_url", "recommendation_count", "removal_reason", "removed", "sort_order", "status") SELECT "application_fee", "applied_date", "apply_option", "apply_option_note", "deadline", "decision_date", "duration", "gre", "id", "location", "logo", "more_info_notes", "name", "non_thesis_option", "portal_url", "professional_masters", "program_url", "recommendation_count", "removal_reason", "removed", "sort_order", "status" FROM "Schools";
DROP TABLE "Schools";
ALTER TABLE "new_Schools" RENAME TO "Schools";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

