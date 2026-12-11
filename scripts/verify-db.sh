#!/usr/bin/env bash
# Apply the library migration on a brand-new database and check the contract.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DB="${BRANDKIN_VERIFY_DB:-brandkin_verify}"
PSQL=(sudo -u postgres psql -v ON_ERROR_STOP=1)

"${PSQL[@]}" -d postgres -c "drop database if exists ${DB};"
"${PSQL[@]}" -d postgres -c "create database ${DB};"
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/migrations/20261204160000_library.sql" >/tmp/brandkin-migrate.log
"${PSQL[@]}" -d "$DB" -f "$ROOT/scripts/verify-db.sql"
echo "verify-db: ok"
