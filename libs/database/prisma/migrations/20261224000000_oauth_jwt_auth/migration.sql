-- Drop old Firebase UID unique index and rename column to provider_id
DROP INDEX IF EXISTS "users_firebase_uid_key";

ALTER TABLE "users"
  RENAME COLUMN "firebase_uid" TO "provider_id";

ALTER TABLE "users"
  ADD COLUMN "provider" TEXT NOT NULL DEFAULT 'google';

CREATE UNIQUE INDEX "users_provider_provider_id_key"
  ON "users"("provider", "provider_id");

-- Store SHA-256 hashes of issued internal JWT refresh tokens for rotation & revocation
CREATE TABLE "refresh_tokens" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "token_hash" TEXT NOT NULL,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "revoked_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "refresh_tokens_token_hash_key"
  ON "refresh_tokens"("token_hash");

CREATE INDEX "refresh_tokens_user_id_revoked_at_idx"
  ON "refresh_tokens"("user_id", "revoked_at");

ALTER TABLE "refresh_tokens"
  ADD CONSTRAINT "refresh_tokens_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
