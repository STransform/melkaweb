#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

OUT_ZIP="${1:-melka-cpanel-update.zip}"

echo "1/4 Running frontend typecheck and tests..."
npm --prefix frontend run typecheck
npm --prefix frontend test

echo "2/4 Building Next.js production bundle..."
rm -rf frontend/.next/dev
npm --prefix frontend run build

echo "3/4 Running Django backend tests..."
.venv/bin/python manage.py test core.test_frontend_api core.test_admin_api accounts.tests --settings=core.frontend_test_settings

echo "4/4 Creating cPanel deployment archive: $OUT_ZIP"
rm -f "$OUT_ZIP"
zip -rq "$OUT_ZIP" \
  frontend \
  malkaa/urls.py \
  public/ads.txt \
  static/front/css/about-refresh.css \
  -x "frontend/node_modules/*" \
     "frontend/.next/cache/*" \
     "frontend/.next/dev/*" \
     "frontend/.next-publish-check/*" \
     "frontend/*.log"

echo "Done! Archive created at $ROOT_DIR/$OUT_ZIP ($(du -h "$OUT_ZIP" | cut -f1))"
