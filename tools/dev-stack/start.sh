#!/bin/bash
# LOCAL ONLY: start PostgREST + the Supabase-compatible gateway against the local database.
# Usage: tools/dev-stack/start.sh   (run supabase/local/reset.sh first)
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=${GWS_LOCAL_DB:-gws_local}
export PGRST_DB_URI="postgres://authenticator:authenticator@localhost:5432/$DB"
export PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_SERVER_PORT=54330 PGRST_SERVER_HOST=127.0.0.1
export PGRST_JWT_SECRET=${LOCAL_JWT_SECRET:-local-dev-jwt-secret-at-least-32-characters-long}
export PGRST_DB_CHANNEL_ENABLED=true PGRST_LOG_LEVEL=warn
postgrest & PG_PID=$!
trap "kill $PG_PID 2>/dev/null" EXIT
LOCAL_DATABASE_URL="postgres://localhost:5432/$DB" node tools/dev-stack/gateway.mjs
