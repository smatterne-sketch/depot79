// Deterministische logica: onderhoudsdeadlines, voertuigstatus, kosten. Geen AI.

export const vandaagISO = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Brussels" });

function plusMaanden(iso, m) {
  const [j, mm, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(j, mm - 1 + m, 1));
  const laatste = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
  dt.setUTCDate(Math.min(d || 1, laatste));
  return dt.toISOString().slice(0, 10);
}
const dagenTussen = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const normDatum = (s) => (s && /^\d{4}-\d{2}(-\d{2})?$/.test(s) ? (s.length === 7 ? `${s}-01` : s) : null);

export function deadline(item, teller, vandaag = vandaagISO()) {
  const r = { volgende_datum: null, volgende_km: null, volgende_uren: null, dagen_resterend: null, km_resterend: null, uren_resterend: null,
    status: "onbekend", reden: "" };
  if (item.actief === false) return { ...r, status: "inactief", reden: "Niet actief" };
  const ld = normDatum(item.laatste_datum);
  if (normDatum(item.vaste_datum)) r.volgende_datum = normDatum(item.vaste_datum);
  else if (ld && item.interval_maanden) r.volgende_datum = plusMaanden(ld, Number(item.interval_maanden));
  if (r.volgende_datum) r.dagen_resterend = dagenTussen(vandaag, r.volgende_datum);

  const tel = teller && Number.isFinite(Number(teller.waarde)) && teller.waarde !== null ? Number(teller.waarde) : null;
  if (item.laatste_km !== null && item.laatste_km !== undefined && item.laatste_km !== "" && item.interval_km) {
    r.volgende_km = Number(item.laatste_km) + Number(item.interval_km);
    if (tel !== null && teller.eenheid === "km") r.km_resterend = r.volgende_km - tel;
  }
  if (item.laatste_uren !== null && item.laatste_uren !== undefined && item.laatste_uren !== "" && item.interval_uren) {
    r.volgende_uren = Number(item.laatste_uren) + Number(item.interval_uren);
    if (tel !== null && teller.eenheid === "uur") r.uren_resterend = r.volgende_uren - tel;
  }
  const kanDatum = r.dagen_resterend !== null, kanKm = r.km_resterend !== null, kanUren = r.uren_resterend !== null;
  if (!kanDatum && !kanKm && !kanUren) {
    r.reden = ld || item.laatste_km ? "Interval of teller ontbreekt" : "Laatste uitvoering onbekend: aanvullen";
    return r;
  }
  const wkm = Number(item.waarschuw_km ?? 2000), wd = Number(item.waarschuw_dagen ?? 30), wu = Math.max(5, Number(item.interval_uren || 0) * 0.1);
  const laat = (kanDatum && r.dagen_resterend < 0) || (kanKm && r.km_resterend < 0) || (kanUren && r.uren_resterend < 0);
  const snel = (kanDatum && r.dagen_resterend <= wd) || (kanKm && r.km_resterend <= wkm) || (kanUren && r.uren_resterend <= wu);
  r.status = laat ? "te_laat" : snel ? "binnenkort" : "ok";
  const delen = [];
  if (kanDatum) delen.push(r.dagen_resterend < 0 ? `${-r.dagen_resterend} d te laat` : `over ${r.dagen_resterend} d`);
  if (kanKm) delen.push(r.km_resterend < 0 ? `${fmt(-r.km_resterend)} km te laat` : `over ${fmt(r.km_resterend)} km${teller.exact ? "" : " (≈)"}`);
  if (kanUren) delen.push(r.uren_resterend < 0 ? `${fmt(-r.uren_resterend)} u te laat` : `over ${fmt(r.uren_resterend)} u`);
  r.reden = delen.join(" · ");
  return r;
}
const fmt = (n) => Math.round(n).toLocaleString("nl-BE");

const RANG = { te_laat: 0, binnenkort: 1, ok: 2, onbekend: 3, inactief: 4 };
export function onderhoudMetDeadlines(items, teller, vandaag) {
  return items.map((i) => ({ ...i, deadline: deadline(i, teller, vandaag) }))
    .sort((a, b) => RANG[a.deadline.status] - RANG[b.deadline.status] || sleutel(a) - sleutel(b));
}
function sleutel(i) {
  const d = i.deadline; const v = [];
  if (d.dagen_resterend !== null) v.push(d.dagen_resterend);
  if (d.km_resterend !== null) v.push(d.km_resterend / 50); // ±50 km/dag als ruwe vergelijking
  if (d.uren_resterend !== null) v.push(d.uren_resterend * 3);
  return v.length ? Math.min(...v) : 1e9;
}

export const OPEN = ["open", "in_onderzoek", "monitoren"];

export function voertuigStatus(b, vandaag) {
  const oh = onderhoudMetDeadlines(b.onderhoud, b.voertuig.teller, vandaag);
  const open = b.storingen.filter((s) => OPEN.includes(s.status) && s.status !== "monitoren");
  const telLaat = oh.filter((o) => o.deadline.status === "te_laat").length;
  const telSnel = oh.filter((o) => o.deadline.status === "binnenkort").length;
  const telOnb = oh.filter((o) => o.deadline.status === "onbekend").length;
  let kleur = "groen", tekst = "In orde";
  if (open.length) { kleur = "rood"; tekst = open.length > 1 ? `${open.length} open problemen` : "1 open probleem"; }
  else if (telLaat) { kleur = "rood"; tekst = `${telLaat} onderhoud te laat`; }
  else if (telSnel || (b.voertuig.aandacht || []).length) { kleur = "oranje"; tekst = telSnel ? `${telSnel} onderhoud binnenkort` : "Aandachtspunt"; }
  else if (telOnb === oh.length && oh.length) { kleur = "grijs"; tekst = "Onderhoudsdata aanvullen"; }
  const eerst = oh.find((o) => ["te_laat", "binnenkort", "ok"].includes(o.deadline.status)) || null;
  const metingen = [...b.metingen].sort((a, z) => String(z.datum).localeCompare(String(a.datum)));
  return {
    kleur, tekst, open_storingen: open.map((s) => ({ id: s.id, titel: s.titel, codes: s.codes, status: s.status, volgende_stap: s.volgende_stap })),
    onderhoud_te_laat: telLaat, onderhoud_binnenkort: telSnel, onderhoud_onbekend: telOnb,
    eerstvolgende: eerst ? { id: eerst.id, naam: eerst.naam, ...eerst.deadline } : null,
    laatste_meting: metingen[0] ? { id: metingen[0].id, preset: metingen[0].preset, datum: metingen[0].datum, kort: metingen[0].kort || "" } : null,
  };
}

// Kosten: alleen op basis van ingevoerde facturen. Werken zonder factuur = "kost onbekend", nooit 0.
export function kosten(facturen, werkenPerVoertuig) {
  const werkIndex = {};
  for (const [slug, werken] of Object.entries(werkenPerVoertuig)) for (const w of werken) werkIndex[w.id] = { ...w, slug };
  const perVoertuig = {}, perJaar = {};
  const add = (o, k, v) => { o[k] = Math.round(((o[k] || 0) + v) * 100) / 100; };
  for (const f of facturen) {
    const jaar = (f.datum || "").slice(0, 4) || "onbekend";
    const slug = f.voertuig || "onbekend";
    const totaal = Number(f.totaal) || 0;
    perVoertuig[slug] ??= { totaal: 0, per_jaar: {}, per_systeem: {} };
    add(perVoertuig[slug], "totaal", totaal); add(perVoertuig[slug].per_jaar, jaar, totaal); add(perJaar, jaar, totaal);
    let verdeeld = 0;
    for (const r of f.regels || []) {
      if (r.bedrag === null || r.bedrag === undefined || r.bedrag === "") continue;
      const sys = werkIndex[r.werk_id]?.systeem || "overig";
      add(perVoertuig[slug].per_systeem, sys, Number(r.bedrag)); verdeeld += Number(r.bedrag);
    }
    if (totaal - verdeeld > 0.004) add(perVoertuig[slug].per_systeem, "niet verdeeld", totaal - verdeeld);
  }
  const zonderFactuur = {};
  for (const [slug, werken] of Object.entries(werkenPerVoertuig))
    zonderFactuur[slug] = werken.filter((w) => !(w.factuur_ids || []).length && w.type !== "controle").length;
  return { per_voertuig: perVoertuig, per_jaar: perJaar, werken_zonder_factuur: zonderFactuur };
}
