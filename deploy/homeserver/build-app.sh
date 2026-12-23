#!/usr/bin/env bash
# Bouwt en (her)start Depot 79 op de homeserver.
set -euo pipefail
SRC=/opt/depot79/src
COMPOSE="$SRC/deploy/homeserver/docker-compose.yml"
docker build --network host -t depot79-app:latest "$SRC"
docker compose -f "$COMPOSE" up -d --force-recreate depot79-app
docker compose -f "$COMPOSE" up -d
docker image prune -f >/dev/null
echo "Depot 79 gebouwd en herstart -> https://depot79.tail479979.ts.net"
