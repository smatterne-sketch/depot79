#!/usr/bin/env bash
# Eerste installatie (eenmalig): sudo bash /opt/depot79/src/deploy/homeserver/install.sh
set -euo pipefail
BASE=/opt/depot79
OWNER=${SUDO_USER:-sven}
install -d -m 0700 "$BASE/ts-state"
install -d -m 0700 -o 1000 -g 1000 "$BASE/prive"
install -d -m 0700 -o "$OWNER" -g "$OWNER" "$BASE/ssh"
if [ ! -f "$BASE/app.env" ]; then
  umask 077
  {
    echo "# Depot 79. Toegang alleen via Tailscale. Leeg = eerste Tailscale-gebruiker die de app opent wordt eigenaar."
    echo "# Wil je het vastzetten: je Tailscale-login (bv. naam@gmail.com), meerdere met komma's."
    echo "DEPOT79_EIGENAAR="
  } >"$BASE/app.env"
  chown "$OWNER:$OWNER" "$BASE/app.env"
fi
# Vault-clone voor de app (eigen deploy key, schrijft alleen in Projects/Depot 79/Garage)
KEY="$BASE/ssh/vault_key"
if [ ! -f "$KEY" ]; then sudo -u "$OWNER" ssh-keygen -t ed25519 -N "" -C "depot79@homeserver" -f "$KEY" >/dev/null; fi
if [ ! -d "$BASE/vault/.git" ]; then
  export GIT_SSH_COMMAND="ssh -i $KEY -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"
  rm -rf "$BASE/vault.nieuw"
  if sudo -u "$OWNER" --preserve-env=GIT_SSH_COMMAND git clone -q git@github.com:smatterne-sketch/obsidian-vault.git "$BASE/vault.nieuw"; then
    # data die de app al schreef (zonder clone) meenemen; app-data wint
    if [ -d "$BASE/vault/Projects/Depot 79/Garage" ]; then
      install -d "$BASE/vault.nieuw/Projects/Depot 79/Garage"
      cp -a "$BASE/vault/Projects/Depot 79/Garage/." "$BASE/vault.nieuw/Projects/Depot 79/Garage/"
    fi
    [ -d "$BASE/vault" ] && mv "$BASE/vault" "$BASE/vault.oud-$(date +%Y%m%d%H%M%S)"
    mv "$BASE/vault.nieuw" "$BASE/vault"
    echo "Vault gekloond naar $BASE/vault"
  else
    rm -rf "$BASE/vault.nieuw"
    install -d -o "$OWNER" -g "$OWNER" "$BASE/vault"
    echo
    echo "!! Vault nog niet gekloond (fout hierboven). Voeg deze deploy key toe aan GitHub-repo obsidian-vault"
    echo "   (Settings > Deploy keys > Add, 'Allow write access' AAN), en draai install.sh opnieuw:"
    cat "$KEY.pub"
    echo "   De app werkt intussen al; data komt in $BASE/vault en gaat mee zodra de clone er is."
  fi
fi
# Container draait als uid 1000 en moet in de Garage-map kunnen schrijven
install -d "$BASE/vault/Projects/Depot 79/Garage"
chown -R 1000:1000 "$BASE/vault/Projects/Depot 79/Garage"
# Sync-timer: elke 10 min Garage-map committen en pushen
sed "s/@OWNER@/$OWNER/" "$BASE/src/deploy/homeserver/depot79-vault-sync.service" >/etc/systemd/system/depot79-vault-sync.service
cp "$BASE/src/deploy/homeserver/depot79-vault-sync.timer" /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now depot79-vault-sync.timer
sudo -u "$OWNER" bash "$BASE/src/deploy/homeserver/build-app.sh"
echo
echo "Tailscale-node koppelen (eerste keer): sudo bash $BASE/src/deploy/homeserver/ts-login.sh start  (en daarna ... finish)"
