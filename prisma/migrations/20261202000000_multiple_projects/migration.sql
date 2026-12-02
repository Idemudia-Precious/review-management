-- A host can present several projects in one session; the free-text focus is dropped.
ALTER TABLE "Review" ADD COLUMN "projects" TEXT[];
UPDATE "Review" SET "projects" = ARRAY["projectTitle"];
ALTER TABLE "Review" DROP COLUMN "projectTitle";
ALTER TABLE "Review" DROP COLUMN "focus";
