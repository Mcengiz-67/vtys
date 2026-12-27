#!/bin/sh
set -eu
cd -- "$(dirname -- "$0")"

SHOW_DEMO_CATALOG=0
local_routes=0
for flag do
  case "$flag" in
    --demo) SHOW_DEMO_CATALOG=1 ;;
    --yerel-rota) local_routes=1 ;;
    *) printf 'Kullanim: sh baslat.sh [--demo] [--yerel-rota]\n' >&2; exit 2 ;;
  esac
done
export SHOW_DEMO_CATALOG

compose() {
  if [ "$local_routes" = 1 ]; then
    docker compose -f compose.yaml -f compose.ors.yaml "$@"
  else
    docker compose "$@"
  fi
}

docker info --format '{{.OSType}}'
if [ ! -f .env ]; then
  config=$(docker run --rm -i node:24.16.0-bookworm-slim node --input-type=module < scripts/teslim-env.mjs)
  [ -n "$config" ]
  (umask 077; printf '%s\n' "$config" > .env)
fi

compose up -d --wait db
compose run --build --rm migrate
compose run --rm migrate node db/import-delivery-catalog.ts
if [ "$SHOW_DEMO_CATALOG" = 1 ]; then compose run --build --rm seed; fi
compose up -d --build --wait web notification-worker
web_address=$(compose port web 5173)
printf 'SANA UYGUN hazir: http://localhost:%s/\n' "${web_address##*:}"
