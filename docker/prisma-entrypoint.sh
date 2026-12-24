#!/bin/sh
set -e

SCHEMA="${PRISMA_SCHEMA:-prisma/schema.prisma}"
CMD="${1:-migrate}"
if [ $# -gt 0 ]; then
  shift
fi

case "$CMD" in
  migrate)
    if [ "${SKIP_MIGRATIONS:-false}" = "true" ]; then
      echo "SKIP_MIGRATIONS=true -> skipping database migrations."
      exit 0
    fi
    if [ "${PRISMA_MIGRATE_MODE:-deploy}" = "push" ]; then
      echo "Syncing schema via prisma db push..."
      exec npx prisma db push --schema="$SCHEMA" --skip-generate "$@"
    fi
    echo "Applying migrations via prisma migrate deploy..."
    exec npx prisma migrate deploy --schema="$SCHEMA" "$@"
    ;;
  seed)
    echo "Seeding database..."
    exec npx tsx prisma/seed.ts "$@"
    ;;
  studio)
    echo "Starting Prisma Studio on port ${PRISMA_STUDIO_PORT:-5555}..."
    exec npx prisma studio --schema="$SCHEMA" --hostname 0.0.0.0 --port "${PRISMA_STUDIO_PORT:-5555}" --browser none "$@"
    ;;
  status)
    exec npx prisma migrate status --schema="$SCHEMA" "$@"
    ;;
  *)
    exec npx prisma "$CMD" --schema="$SCHEMA" "$@"
    ;;
esac

