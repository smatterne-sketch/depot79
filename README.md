# Depot 79

Mobility app met een garage voor al mijn voertuigen: VW Multivan 2014, Ford Capri 2025, McLouis Sovereign 481G 2021 en MasterCraft ProStar 190 2000.
Eén responsive webapp: web app op de smartphone, website op iPad en laptop. Draait op de homeserver, **alleen bereikbaar via Tailscale en alleen voor de eigenaar**.

Specificaties in de vault: `Projects/Depot 79/` (Discover, Design, Prototype en Build).

## Wat het doet

- **Garage**: alle voertuigen als kaarten met teller, status, open problemen, volgend onderhoud en kernwaarde (laadstand Capri, motoruren boot).
- **Per voertuig**: Overzicht (hoe is het met hem) · Wie is hij (specs, uitrusting, onderdeelnummers, privé VIN/kenteken, beslissingen) · Historiek · Onderhoud (deadlines op km/uren én datum) · Documenten · Problemen & meten.
- **Multivan**: reeds vervangen onderdelen als historiek, P0088/P0299-dossiers met bekende metingen, hypothesen, checklist en logboek.
- **Levensverhaal** (tab Verhaal): momenten (foto's/video's, datum, ook alleen jaar/maand, bijschrift, plaats), verhalen (bv. roadtrip met inleiding en verhaallijn), lightbox, fotoboek per voertuig/verhaal (Afdrukken → PDF). Opnamedatum uit EXIF. Weergave- en thumbversies via canvas (zonder GPS); originelen privé op de server. Video met Range-ondersteuning (Safari). Android: Delen → Depot 79 (share target, app op beginscherm). Vault/AI-export krijgt alleen tekst.
- **Facturen** (privé): één factuur kan meerdere werken dekken; bedrag per werk optioneel; kosten tellen alleen ingevoerde facturen.
- **Foto-scènes** (`web/beelden/`, gemaakt met ChatGPT door Sven): per stijl een foto "dicht" en "open"; de deur rolt echt op of schuift opzij (schuur) en toont de werkplaats. Voertuigen zijn Svens eigen uitgeknipte foto's (WebP, transparant; registratie boot onleesbaar), met sfeerlicht per scène, en rijden altijd links → rechts (niet spiegelen). Deurposities en schaal in `web/js/garagestijlen.js` (`foto: { DOOR, ROAD, S, licht }`).
- **Garage-scène "HANGAR79"** (getekende reserve): geanimeerde hangar (eigen SVG-tekening): voertuigen komen in willekeurige volgorde aan, rijden voorbij of de hangar in/uit, de rolpoort toont office, werkbank, werkbrug en stalling. Respecteert "beweging beperken", pauzeert buiten beeld.
- **Log-knoppen**: FUEL en AIR actief. Aanbevolen: **t5live** (in a-Shell) leest de wifi-ELM rechtstreeks en stuurt de CSV zelf naar Depot 79; de log-pagina opent de meting automatisch. Alternatief: Car Scanner + CSV-import. Daarna grafiek gevraagd vs. werkelijk → afwijkingen → conclusie. ELECTRICAL en 4MOTION/SPER als handmatige checklist; DSG en DPF voorzien. Analyse = `t5core.js` uit OBD-sm (regels R1–R9) + A0 (sensorcheck motor uit) en A1 (drukval over de intercooler).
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

## t5live (automatisch loggen)

- `web/t5live.py` is een kopie uit OBD-sm (`ipad/t5live.py`, branch `agent/t5live-depot79`, versie 0.9). Bij wijziging daar: hier opnieuw kopiëren.
- Depot 79 serveert hem op `/t5live.py` (alleen via Tailscale). De knop "Start t5live" opent `shortcuts://run-shortcut?name=Depot 79 log` met het commando als invoer.
- Eenmalig op de iPad: opdracht **Depot 79 log** met a-Shell-actie *Execute Command* (In App), commando = Invoer opdracht.
- t5live `--depot <url>` stuurt na het loggen; zonder internet (dongle-wifi) wacht hij tot 15 min en zet hij de log in `Documents/depot79-wachtrij/`. Later: `python3 t5live.py upload --depot <url>`.

## Deploy door de agent (optioneel, opt-in)

`sudo bash /opt/depot79/src/deploy/homeserver/agent-deploy-install.sh` (eenmalig, host) + de getoonde key als **read-only** deploy key in repo depot79.
De agent schrijft dan `deploy` of `status` naar `/srv/code/.deploy/depot79.request`; een systemd-path-unit deployt **alleen GitHub main** en schrijft het resultaat naar `depot79.result`. De agent krijgt geen Docker-, root- of SSH-toegang.

## Grenzen (eerlijk)

- Safari zelf kan de wifi-ELM niet aanspreken; daarom doet t5live in a-Shell het loggen, en Depot 79 de rest.
- Offline: lezen werkt uit de cache van de service worker; opslaan vraagt verbinding met de server.
- Onderhoudsintervallen zijn gangbare waarden, gemarkeerd "te bevestigen" tot je de officiële bron invult.
