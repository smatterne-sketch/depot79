#!/usr/bin/env bash
# Draait als root op de HOST (systemd), getriggerd door een aanvraagbestand van de Craft Agent.
# Deployt ALLEEN GitHub main van smatterne-sketch/depot79 (= wat Sven gemerged heeft). Geen andere rechten voor de agent.
#   aanvraag: <code>/.deploy/depot79.request  met inhoud "deploy" of "status"
#   resultaat: <code>/.deploy/depot79.result  (laatste run, leesbaar voor de agent)
set -uo pipefail
Q=@QUEUE@
REQ="$Q/depot79.request"; RES="$Q/depot79.result"
[ -f "$REQ" ] || exit 0
ACTIE=$(head -c 20 "$REQ" | tr -cd 'a-z'); rm -f "$REQ"
exec >"$RES.tmp" 2>&1
echo "== $(date -Is) actie: ${ACTIE:-?}"
REPO=/opt/depot79/repo
export GIT_SSH_COMMAND="ssh -i /opt/depot79/ssh/code_key -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"
case "$ACTIE" in
  deploy)
    if [ ! -d "$REPO/.git" ]; then git clone -q git@github.com:smatterne-sketch/depot79.git "$REPO" || { echo "FOUT: clone mislukt (deploy key code_key op GitHub?)"; }; fi
    git -C "$REPO" fetch -q origin main && git -C "$REPO" reset -q --hard origin/main && echo "main = $(git -C "$REPO" log -1 --format='%h %s')" &&
    rm -rf /opt/depot79/src/* && git -C "$REPO" archive origin/main | tar -xf - -C /opt/depot79/src && chown -R sven:sven /opt/depot79/src &&
    sudo -u sven bash /opt/depot79/src/deploy/homeserver/build-app.sh && echo "RESULTAAT: OK" || echo "RESULTAAT: FOUT"
    ;;
  status) ;;
  *) echo "Onbekende actie" ;;
esac
echo; echo "== containers"; docker ps --filter name=depot79 --format '{{.Names}}  {{.Status}}'
echo; echo "== laatste app-log"; docker logs --tail 30 depot79-app 2>&1 | sed 's/tskey[^ ]*/tskey-***/g'
echo; echo "== vault-sync"; systemctl status depot79-vault-sync.service --no-pager -n 5 2>&1 | tail -6
mv "$RES.tmp" "$RES"; chmod 644 "$RES"
