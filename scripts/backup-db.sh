#!/usr/bin/env bash
set -euo pipefail

HOST="${DB_HOST:-localhost}"
PORT="${DB_PORT:-3306}"
USER="${DB_USER:-root}"
DB="${DB_NAME:-justbrb}"
OUT_DIR="${OUT_DIR:-backups}"

mkdir -p "$OUT_DIR"
OUT_FILE="$OUT_DIR/justbrb-$(date +%Y%m%d-%H%M%S).sql"

echo "Creating MySQL backup at $OUT_FILE ..."
mysqldump -h "$HOST" -P "$PORT" -u "$USER" -p --single-transaction --routines --triggers "$DB" > "$OUT_FILE"
echo "Backup complete."
