#!/usr/bin/env bash
# Zet Depot 79 van de laptop over naar de homeserver en (her)bouwt de app.
#   bash deploy/deploy.sh            (update)
#   bash deploy/deploy.sh --install  (eerste installatie)
# Windows: & "C:\Program Files\Git\bin\bash.exe" deploy/deploy.sh --install
set -euo pipefail
HOST=${DEPOT79_HOST:-sven@100.111.114.97}
cd "$(dirname "$0")/.."
ssh "$HOST" 'sudo install -d -o sven -g sven /opt/depot79/src'
git archive HEAD | ssh "$HOST" 'rm -rf /opt/depot79/src/* && tar -xf - -C /opt/depot79/src'
if [ "${1:-}" = "--install" ]; then
  ssh -t "$HOST" 'sudo bash /opt/depot79/src/deploy/homeserver/install.sh'
else
  ssh "$HOST" 'bash /opt/depot79/src/deploy/homeserver/build-app.sh'
fi
