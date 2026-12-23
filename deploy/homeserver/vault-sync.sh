#!/usr/bin/env bash
# Commit + push de Depot 79-data naar de vault (alleen Projects/Depot 79/Garage). Draait via systemd-timer.
set -euo pipefail
V=/opt/depot79/vault
[ -d "$V/.git" ] || { echo "Geen vault-clone in $V: sync overgeslagen."; exit 0; }
export GIT_SSH_COMMAND="ssh -i /opt/depot79/ssh/vault_key -o IdentitiesOnly=yes"
cd "$V"
git config user.name >/dev/null || git config user.name "Depot 79"
git config user.email >/dev/null || git config user.email "depot79@homeserver"
P="Projects/Depot 79/Garage"
git add -A -- "$P"
if ! git diff --cached --quiet; then git commit -q -m "Depot 79: garage bijgewerkt ($(date '+%Y-%m-%d %H:%M'))"; fi
git pull -q --rebase --autostash
git push -q
