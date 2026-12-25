-- Restore Firebase Authentication schema (non-destructive for existing users)
DROP TABLE IF EXISTS "refresh_tokens";

DROP INDEX IF EXISTS "users_provider_provider_id_key";

ALTER TABLE "users" RENAME COLUMN "provider_id" TO "firebase_uid";
ALTER TABLE "users" DROP COLUMN IF EXISTS "provider";

CREATE UNIQUE INDEX "users_firebase_uid_key" ON "users"("firebase_uid");
