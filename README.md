# Depot 79

Mobility app met een garage voor al mijn voertuigen: VW Multivan 2014, Ford Capri 2025, McLouis Sovereign 481G 2021 en MasterCraft ProStar 190 2000.
Eén responsive webapp: web app op de smartphone, website op iPad en laptop. Draait op de homeserver, **alleen bereikbaar via Tailscale en alleen voor de eigenaar**.

Specificaties in de vault: `Projects/Depot 79/` (Discover, Design, Prototype en Build).

## Wat het doet

- **Garage**: alle voertuigen als kaarten met teller, status, open problemen, volgend onderhoud en kernwaarde (laadstand Capri, motoruren boot).
- **Per voertuig**: Overzicht (hoe is het met hem) · Wie is hij (specs, uitrusting, onderdeelnummers, privé VIN/kenteken, beslissingen) · Historiek · Onderhoud (deadlines op km/uren én datum) · Documenten · Problemen & meten.
- **Multivan**: reeds vervangen onderdelen als historiek, P0088/P0299-dossiers met bekende metingen, hypothesen, checklist en logboek.
- **Facturen** (privé): één factuur kan meerdere werken dekken; bedrag per werk optioneel; kosten tellen alleen ingevoerde facturen.
- **Log-knoppen**: FUEL en AIR actief (instructie → rit-timer → CSV-import Car Scanner → grafiek gevraagd vs. werkelijk → afwijkingen → conclusie). ELECTRICAL en 4MOTION/SPER als handmatige checklist; DSG en DPF voorzien. Analyse = `t5core.js` uit OBD-sm (regels R1–R9) + A0 (sensorcheck motor uit) en A1 (drukval over de intercooler).
- **AI-export**: na elke wijziging Markdown in de vault (`Projects/Depot 79/Garage/`), zodat Muse, Claude AI, ChatGPT en Craft Agents dezelfde stand lezen. Nooit VIN, kenteken, adres of factuurgegevens.

## Data

```
<vault>/Projects/Depot 79/Garage/
  Depot 79 - Garage.md                 AI-overzicht (gegenereerd)
  volgorde.json
  <voertuig>/Depot 79 - <naam>.md      AI-dossier (gegenereerd)
  <voertuig>/Notities.md               optioneel, door AI's of Sven geschreven; app toont het
  <voertuig>/data/*.json               voertuig, werken, onderhoud, documenten, onderdelen, storingen, metingen, beslissingen
  <voertuig>/metingen/<id>.csv|.reeks.json   CSV (zonder GPS/VIN-kolommen) + reeks voor grafieken
/opt/depot79/prive/                    voertuigen.json (VIN, kenteken), facturen.json, bestanden/, eigenaar.txt  — NOOIT in git
```

## Lokaal draaien en testen

```bash
npm run dev            # http://localhost:8079, toegang open (alleen lokaal!)
npm test               # backend: 13 tests
npm run test:ui        # browser: 17 flows op iPad/gsm/laptop + screenshots in tests/out/ (npm install voor puppeteer-core; CHROME=pad)
```

## Deploy (vanaf de laptop, Git Bash)

```bash
bash deploy/deploy.sh --install                                   # eerste keer
ssh sven@100.111.114.97 'sudo bash /opt/depot79/src/deploy/homeserver/ts-login.sh start'   # login-link openen, goedkeuren
ssh sven@100.111.114.97 'sudo bash /opt/depot79/src/deploy/homeserver/ts-login.sh finish'
bash deploy/deploy.sh                                             # updates
```

- Eigen Tailscale-node `depot79` → https://depot79.tail479979.ts.net (geen Funnel, geen hostpoort). In de admin-console: Disable key expiry.
- Toegang: header `Tailscale-User-Login` verplicht; `DEPOT79_EIGENAAR` in `/opt/depot79/app.env`, of leeg = de eerste Tailscale-gebruiker die de app opent wordt eigenaar.
- Vault-sync: `install.sh` maakt een deploy key (`/opt/depot79/ssh/vault_key.pub`) die je met schrijfrechten toevoegt aan GitHub-repo `obsidian-vault`; daarna install opnieuw. Timer `depot79-vault-sync` commit/pusht elke 10 min alleen `Projects/Depot 79/Garage` naar `main`.
- Gsm/iPad: Tailscale-app aan → URL openen → Delen → "Zet op beginscherm".

## Grenzen (eerlijk)

- De browser kan de wifi-ELM niet zelf uitlezen (iOS); Car Scanner logt, Depot 79 importeert de CSV. Alternatief: `t5live.py` in a-Shell.
- Offline: lezen werkt uit de cache van de service worker; opslaan vraagt verbinding met de server.
- Onderhoudsintervallen zijn gangbare waarden, gemarkeerd "te bevestigen" tot je de officiële bron invult.
