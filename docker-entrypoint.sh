#!/bin/sh
set -eu

if [ "${SKIP_MIGRATIONS:-0}" != "1" ]; then
  echo "Running database migrations..."
  npm run db:migrate
  echo "Seeding default case templates..."
  npm run db:seed
fi

exec "$@"
