// AI-export: Markdown in de vault, zodat Muse, Claude AI, ChatGPT en Craft Agents dezelfde stand lezen.
// Privacy: NOOIT VIN, kenteken, adres of factuurgegevens. Bovenop "niet meenemen" draait nog een filter
// die de echte privéwaarden en VIN-/kentekenpatronen uit de tekst haalt (vangnet voor vrije notities).
import { onderhoudMetDeadlines, voertuigStatus, OPEN, vandaagISO } from "./logica.mjs";
import { PRESETS } from "./presets.mjs";

const STATUS_NL = { open: "open", in_onderzoek: "in onderzoek", opgelost: "opgelost", monitoren: "monitoren" };
const DL_NL = { te_laat: "🔴 te laat", binnenkort: "🟠 binnenkort", ok: "🟢 ok", onbekend: "⚪ onbekend", inactief: "inactief" };
const DOC_NL = { digitaal: "digitaal", papier: "op papier", nog_te_digitaliseren: "nog te digitaliseren", verwijzing: "alleen verwijzing" };
const esc = (s) => String(s ?? "").replace(/\|/g, "/").replace(/\r?\n/g, " ");
const nl = (n) => (n === null || n === undefined || n === "" ? "" : Number(n).toLocaleString("nl-BE"));

export function teller(v) {
  const t = v.teller || {};
  if (t.weergave) return `${t.weergave} ${t.eenheid}`;
  if (t.waarde === null || t.waarde === undefined || t.waarde === "") return `onbekend (${t.eenheid})`;
  return `${nl(t.waarde)} ${t.eenheid}${t.exact === false ? " (ongeveer)" : ""}`;
}

// ------------------------------------------------------------------ privacyfilter
export function maakFilter(priveVoertuigen) {
  const geheim = [];
  for (const p of Object.values(priveVoertuigen || {})) for (const k of ["vin", "kenteken"]) {
    const w = String(p?.[k] || "").trim();
    if (w.length >= 3) geheim.push(w);
  }
  const losjes = (w) => w.replace(/[\s\-.]/g, "").split("").map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[\\s\\-.]?");
  const pats = geheim.map((w) => new RegExp(losjes(w), "gi"));
  return (tekst) => {
    let t = tekst;
    for (const p of pats) t = t.replace(p, "[privé]");
    t = t.replace(/\b(?=[A-HJ-NPR-Z0-9]{17}\b)(?=[A-HJ-NPR-Z0-9]*\d)(?=[A-HJ-NPR-Z0-9]*[A-HJ-NPR-Z])[A-HJ-NPR-Z0-9]{17}\b/g, "[VIN verwijderd]");
    t = t.replace(/\b[1-9O]-?[A-Z]{3}-?\d{3}\b/g, "[kenteken verwijderd]"); // Belgisch formaat 1-ABC-123
    return t;
  };
}

// ------------------------------------------------------------------ per voertuig
export function voertuigMd(b, { vandaag = vandaagISO(), notities = "" } = {}) {
  const v = b.voertuig, st = voertuigStatus(b, vandaag);
  const oh = onderhoudMetDeadlines(b.onderhoud, v.teller, vandaag);
  const L = [];
  L.push(`---`, `type: depot79-voertuig`, `voertuig: ${v.slug}`, `bijgewerkt: ${vandaag}`, `bron: Depot 79 (automatisch gegenereerd, niet met de hand bewerken)`, `---`, ``);
  L.push(`# ${v.volledige_naam} (${v.bouwjaar})`, ``);
  L.push(`> AI-export uit Depot 79, stand ${vandaag}. Zonder VIN, kenteken, adres of factuurgegevens.`,
    `> Eigen notities of conclusies van een AI: zet ze in \`Notities.md\` in deze map; Depot 79 toont ze.`, ``);
  L.push(`## Stand van zaken`, ``, `- Status: **${st.tekst}**`, `- Teller: ${teller(v)}${v.teller?.datum ? ` (stand ${v.teller.datum})` : ""}`);
  if (v.rol) L.push(`- Rol: ${v.rol}`);
  for (const a of v.aandacht || []) L.push(`- Aandacht: ${a}`);
  if (st.eerstvolgende) L.push(`- Eerstvolgend onderhoud: ${st.eerstvolgende.naam} (${st.eerstvolgende.reden})`);
  const kern = b.metingen.filter((m) => m.soort === "handmatig").sort((a, z) => String(z.datum).localeCompare(String(a.datum)))[0];
  if (v.kernwaarde && kern) L.push(`- ${v.kernwaarde.naam}: ${kern.waarde} ${kern.eenheid} (${kern.datum})`);
  L.push(``);

  L.push(`## Wie is hij`, ``, `- ${v.merk} ${v.model}${v.uitvoering ? `, ${v.uitvoering}` : ""}, bouwjaar ${v.bouwjaar}, ${v.brandstof}`);
  for (const s of v.specs || []) L.push(`- ${s.label}: ${s.waarde}${s.zeker ? "" : " *(te bevestigen)*"}`);
  if ((v.uitrusting || []).length) { L.push(``, `**Uitrusting en aanpassingen**`); for (const u of v.uitrusting) L.push(`- ${u.naam}${u.notitie ? ` — ${u.notitie}` : ""}${u.zeker ? "" : " *(te bevestigen)*"}`); }
  if (b.onderdelen.length) {
    L.push(``, `**Onderdeelnummers**`, ``, `| Onderdeel | OEM | Bosch | Vervangnummers | Zekerheid | Bron |`, `|---|---|---|---|---|---|`);
    for (const o of b.onderdelen) L.push(`| ${esc(o.naam)} | ${esc(o.oem)} | ${esc(o.bosch)} | ${esc((o.vervang || []).join(", "))} | ${esc(o.zekerheid)} | ${esc(o.bron)} |`);
  }
  L.push(``);

  const open = b.storingen.filter((s) => OPEN.includes(s.status)), dicht = b.storingen.filter((s) => !OPEN.includes(s.status));
  if (b.storingen.length) {
    L.push(`## Problemen (storingendossiers)`, ``);
    for (const s of [...open, ...dicht]) L.push(...storingMd(s, b), ``);
  }

  L.push(`## Onderhoud en deadlines`, ``, `| Item | Interval | Laatst | Volgende | Status | Bron |`, `|---|---|---|---|---|---|`);
  for (const o of oh) {
    const iv = [o.interval_km && `${nl(o.interval_km)} km`, o.interval_maanden && `${o.interval_maanden} mnd`, o.interval_uren && `${o.interval_uren} u`].filter(Boolean).join(" / ");
    const laatst = [o.laatste_datum, o.laatste_km && `${nl(o.laatste_km)} km`, o.laatste_uren && `${o.laatste_uren} u`].filter(Boolean).join(", ") || "onbekend";
    const d = o.deadline, volg = [d.volgende_datum, d.volgende_km && `${nl(d.volgende_km)} km`, d.volgende_uren && `${d.volgende_uren} u`].filter(Boolean).join(" / ") || "—";
    L.push(`| ${esc(o.naam)} | ${iv || "—"} | ${laatst} | ${volg} | ${DL_NL[d.status]}${d.reden ? ` (${esc(d.reden)})` : ""} | ${esc(o.bron_status === "bevestigd" ? o.bron : `${o.bron}`)}${o.praktijkadvies ? `; praktijk: ${esc(o.praktijkadvies)}` : ""} |`);
  }
  L.push(``);

  const werken = [...b.werken].sort((a, z) => String(z.datum || "0").localeCompare(String(a.datum || "0")));
  L.push(`## Historiek`, ``);
  if (!werken.length) L.push(`Nog geen werken ingevoerd.`);
  else {
    L.push(`| Datum | Km | Type | Werk | Uitvoerder | Resultaat | Factuur |`, `|---|---|---|---|---|---|---|`);
    for (const w of werken) L.push(`| ${w.datum || esc(w.periode) || "?"} | ${nl(w.km)} | ${w.type} | ${esc(w.titel)} | ${esc(w.uitvoerder)} | ${esc(w.resultaat)} | ${(w.factuur_ids || []).length ? "ja" : "nog niet"} |`);
  }
  L.push(``);

  const metingen = [...b.metingen].sort((a, z) => String(z.datum).localeCompare(String(a.datum)));
  if (metingen.length) {
    L.push(`## Metingen`, ``);
    for (const m of metingen.slice(0, 25)) L.push(...metingMd(m, b), ``);
  }

  const momenten = b.momenten || [], verhalen = b.verhalen || [];
  if (momenten.length || verhalen.length) {
    L.push(`## Levensverhaal (momenten en verhalen)`, ``, `> Foto's en video's staan privé in Depot 79; hier alleen datum, plaats en bijschrift.`, ``);
    const tel = (m) => (m.media || []).reduce((a, x) => { a[x.type === "video" ? "v" : "f"]++; return a; }, { f: 0, v: 0 });
    const regel = (m) => { const t = tel(m); return `- ${m.datum || "datum onbekend"}${m.locatie ? `, ${m.locatie}` : ""}: ${m.titel ? `**${m.titel}** ` : ""}${m.bijschrift || ""} (${[t.f && `${t.f} foto${t.f > 1 ? "'s" : ""}`, t.v && `${t.v} video${t.v > 1 ? "'s" : ""}`].filter(Boolean).join(", ") || "geen media"})`; };
    const sorteer = (l) => [...l].sort((a, z) => String(a.datum || "").localeCompare(String(z.datum || "")) || (a.volgorde ?? 0) - (z.volgorde ?? 0));
    for (const v of [...verhalen].sort((a, z) => String(a.van || "").localeCompare(String(z.van || "")))) {
      L.push(`### Verhaal: ${v.titel}${v.van ? ` (${v.van}${v.tot && v.tot !== v.van ? ` – ${v.tot}` : ""})` : ""}${v.locatie ? ` — ${v.locatie}` : ""}`);
      if (v.intro) L.push(``, v.intro);
      L.push(``, ...sorteer(momenten.filter((m) => m.verhaal_id === v.id)).map(regel));
      if (v.slot) L.push(``, v.slot);
      L.push(``);
    }
    const los = sorteer(momenten.filter((m) => !m.verhaal_id || !verhalen.some((v) => v.id === m.verhaal_id)));
    if (los.length) L.push(`### Momenten`, ``, ...los.map(regel), ``);
  }
  if (b.documenten.length) {
    L.push(`## Documenten`, ``, `| Document | Type | Datum | Status |`, `|---|---|---|---|`);
    for (const d of b.documenten) L.push(`| ${esc(d.titel)} | ${d.type} | ${d.datum || ""} | ${DOC_NL[d.status] || d.status} |`);
    L.push(``);
  }
  if (b.beslissingen.length) {
    L.push(`## Beslissingen`, ``);
    for (const x of b.beslissingen) L.push(`- ${x.datum} — **${x.onderwerp}**: ${x.keuze}${x.reden ? ` (reden: ${x.reden})` : ""}${x.vervolg ? `. Vervolg: ${x.vervolg}` : ""}`);
    L.push(``);
  }
  if (v.notities) L.push(`## Notities`, ``, v.notities, ``);
  if (notities.trim()) L.push(`## Uit Notities.md (vault)`, ``, `Zie [[Notities]] in deze map.`, ``);
  return L.join("\n");
}

export function storingMd(s, b) {
  const L = [`### ${s.codes?.length ? s.codes.join("/") + " — " : ""}${s.titel} (${STATUS_NL[s.status] || s.status})`, ``];
  if (s.klacht) L.push(`**Klacht:** ${s.klacht}`, ``);
  if (s.omstandigheden) L.push(`**Omstandigheden:** ${s.omstandigheden}`, ``);
  L.push(`**Getest / gemeten (concrete waarden):**`);
  for (const m of s.metingen_bekend || []) L.push(`- ${m}`);
  for (const c of (s.checklist || []).filter((c) => c.gedaan)) L.push(`- ✔ ${c.tekst}${c.resultaat ? `: ${c.resultaat}` : ""}${c.datum ? ` (${c.datum})` : ""}`);
  const gekoppeld = (b?.metingen || []).filter((m) => m.storing_id === s.id);
  for (const m of gekoppeld) L.push(`- Meting ${m.datum} ${m.preset}: ${m.kort || ""}${m.conclusie ? ` — conclusie Sven: ${m.conclusie}` : ""}`);
  L.push(``, `**Hypothesen (onzekerheid gemarkeerd):**`);
  (s.hypothesen || []).forEach((h, i) => L.push(`${i + 1}. ${h.tekst} — zekerheid **${h.zekerheid}**${h.bewijs ? `; bewijs: ${h.bewijs}` : ""}${h.tegen ? `; tegen: ${h.tegen}` : ""}`));
  const todo = (s.checklist || []).filter((c) => !c.gedaan);
  L.push(``, `**Volgende stappen:**`);
  if (s.volgende_stap) L.push(`- ${s.volgende_stap}`);
  for (const c of todo) L.push(`- [ ] ${c.tekst}`);
  if (s.advies) L.push(``, `**Advies:** ${s.advies}`);
  if (s.conclusie || s.oplossing || s.verificatie) L.push(``, `**Conclusie:** ${s.conclusie || "—"}`, `**Oplossing:** ${s.oplossing || "—"}`, `**Verificatie:** ${s.verificatie || "—"}`);
  if ((s.logboek || []).length) { L.push(``, `**Logboek:**`); for (const l of s.logboek) L.push(`- ${l.datum}: ${l.tekst}`); }
  return L;
}

export function metingMd(m) {
  const p = PRESETS[m.preset];
  if (m.soort === "handmatig") return [`- ${m.datum} — ${p?.naam || m.preset}: ${m.waarde} ${m.eenheid}${m.notitie ? ` (${m.notitie})` : ""}`];
  if (m.soort === "checklist") return [`### ${m.datum} — ${p?.naam || m.preset} (checklist)`, ...(m.checklist || []).map((c) => `- ${c.gedaan ? "✔" : "✗"} ${c.tekst}${c.resultaat ? `: ${c.resultaat}` : ""}`), m.conclusie ? `- Conclusie: ${m.conclusie}` : ""];
  const s = m.samenvatting || {}, L = [`### ${m.datum} — ${p?.naam || m.preset} (${m.bron || "CSV"})`];
  if (m.omstandigheden) L.push(`- Omstandigheden: ${m.omstandigheden}`);
  const kv = [["max toerental", s.max_toerental, "tpm"], ["raildruk max werkelijk", s.max_raildruk_werkelijk_bar, "bar"], ["raildruk max gevraagd", s.max_raildruk_gevraagd_bar, "bar"],
    ["max overdruk", s.max_overdruk_bar, "bar"], ["drukregeling max", s["max_drukregeling_%"], "%"], ["turbodruk max werkelijk", s.max_turbodruk_werkelijk_mbar, "mbar"],
    ["turbodruk max gevraagd", s.max_turbodruk_gevraagd_mbar, "mbar"], ["vóór intercooler max", s.max_turbodruk_voor_ic_mbar, "mbar"], ["luchtmassa max", s.max_luchtmassa_gs, "g/s"]]
    .filter(([, x]) => x !== null && x !== undefined).map(([n, x, e]) => `${n} ${nl(x)} ${e}`);
  if (kv.length) L.push(`- Waarden: ${kv.join(", ")}`);
  for (const a of m.afwijkingen || []) L.push(`- Afwijking ${a.regel} (${a.ernst}) op ${a.t_start}–${a.t_eind} s: ${a.titel}. ${Object.entries(a.details || {}).map(([k, x]) => `${k}=${x}`).join(", ")}`);
  if (!(m.afwijkingen || []).length) L.push(`- Geen afwijkingen volgens de regels.`);
  L.push(`- Automatische conclusie (regels, geen diagnose): ${(m.conclusie_auto || []).join(" ")}`);
  if (m.conclusie) L.push(`- Conclusie Sven: ${m.conclusie}`);
  return L;
}

// ------------------------------------------------------------------ garage-overzicht
export function garageMd(bundels, { vandaag = vandaagISO() } = {}) {
  const L = [`---`, `type: depot79-garage`, `bijgewerkt: ${vandaag}`, `bron: Depot 79 (automatisch gegenereerd)`, `---`, ``,
    `# Depot 79 — garage`, ``,
    `> Gedeeld geheugen voor Muse, Claude AI, ChatGPT en Craft Agents. Stand ${vandaag}.`,
    `> Zonder VIN, kenteken, adres of factuurgegevens. Details per voertuig in de gelinkte notities.`, ``,
    `| Voertuig | Teller | Status | Open problemen | Eerstvolgend onderhoud |`, `|---|---|---|---|---|`];
  const alles = [];
  for (const b of bundels) {
    const v = b.voertuig, st = voertuigStatus(b, vandaag);
    L.push(`| [[Depot 79 - ${v.naam}\\|${v.volledige_naam} ${v.bouwjaar}]] | ${teller(v)} | ${st.tekst} | ${st.open_storingen.map((s) => `${s.codes.join("/")} ${s.titel}`).join("; ") || "—"} | ${st.eerstvolgende ? `${st.eerstvolgende.naam} (${st.eerstvolgende.reden})` : "onbekend"} |`);
    for (const o of onderhoudMetDeadlines(b.onderhoud, v.teller, vandaag)) if (["te_laat", "binnenkort"].includes(o.deadline.status)) alles.push(`- ${v.naam}: ${o.naam} — ${DL_NL[o.deadline.status]} (${o.deadline.reden})`);
  }
  L.push(``, `## Open problemen`, ``);
  let any = false;
  for (const b of bundels) for (const s of b.storingen.filter((s) => OPEN.includes(s.status))) {
    any = true; L.push(`- **${b.voertuig.naam} ${s.codes.join("/")}** ${s.titel} (${STATUS_NL[s.status]}). Volgende stap: ${s.volgende_stap || "—"}`);
  }
  if (!any) L.push(`Geen.`);
  L.push(``, `## Onderhoud te laat of binnenkort`, ``, ...(alles.length ? alles : ["Geen (let op: veel items hebben nog geen laatste uitvoering ingevuld)."]), ``);
  L.push(`## Voor AI's`, ``, `- Lees eerst \`Kennis/Sven - context voor AI-agents.md\` en deze notitie.`,
    `- Feiten en hypothesen scheiden; concrete waarden overnemen. Regels detecteren, AI legt uit.`,
    `- Schrijf aanvullingen in \`Notities.md\` in de map van het voertuig (niet in de gegenereerde bestanden: die worden overschreven).`, ``);
  return L.join("\n");
}
