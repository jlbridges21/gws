#!/bin/bash
# Recreate the local test database and apply all migrations. LOCAL ONLY.
set -euo pipefail
DB=${GWS_LOCAL_DB:-gws_local}
cd "$(dirname "$0")/.."
psql -h /tmp -d postgres -qc "drop database if exists $DB with (force)" -c "create database $DB"
psql -h /tmp -d $DB -q -v ON_ERROR_STOP=1 -f local/auth_shim.sql
for f in migrations/*.sql; do psql -h /tmp -d $DB -q -v ON_ERROR_STOP=1 -f "$f" || { echo "FAILED: $f"; exit 1; }; done
psql -h /tmp -d $DB -q -v ON_ERROR_STOP=1 -c "grant all on all tables in schema public to authenticated, service_role; grant all on all sequences in schema public to authenticated, service_role; revoke all on all tables in schema public from anon;"
echo "Local database $DB ready"
