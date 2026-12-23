// Depot 79 — server. Node 22, geen externe pakketten.
// Toegang: alleen via Tailscale Serve (header Tailscale-User-Login) en alleen de eigenaar.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { maakOpslag, fout, nieuwId, COLLECTIES } from "./opslag.mjs";
import { onderhoudMetDeadlines, voertuigStatus, kosten, vandaagISO } from "./logica.mjs";
import { garageMd, voertuigMd, maakFilter } from "./export.mjs";
import { analyseerCsv, schoonCsv, LeesFout } from "./meting.mjs";
import { PRESETS, presetLijst } from "./presets.mjs";

export const VERSIE = "1.0.0";
const HIER = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(HIER, "..", "web");

// "206.512" = 206512 (duizendtal), "78,5" en "78.5" = 78,5
export function getal(v) {
  if (typeof v === "number") return v;
  const t = String(v ?? "").trim().replace(/\s/g, "");
  if (t === "") return NaN;
  return /^-?\d+\.\d{1,2}$/.test(t) ? Number(t) : Number(t.replace(/\./g, "").replace(",", "."));
}

// ------------------------------------------------------------------ schema's (alleen bekende velden opslaan)
const S = "s", N = "n", B = "b", A = "a", J = "j", D = "d", DV = "dv"; // DV = 2019 | 2019-07 | 2019-07-14
const SCHEMA = {
  werken: { datum: D, periode: S, km: N, type: S, systeem: S, titel: S, beschrijving: S, onderdelen: A, uitvoerder: S, resultaat: S, volgende_actie: S, factuur_ids: A },
  onderhoud: { naam: S, systeem: S, interval_km: N, interval_maanden: N, interval_uren: N, laatste_datum: D, laatste_km: N, laatste_uren: N, vaste_datum: D,
    bron: S, bron_status: S, praktijkadvies: S, waarschuw_km: N, waarschuw_dagen: N, actief: B, notities: S },
  documenten: { titel: S, type: S, datum: D, status: S, bestand: S, locatie: S, notities: S },
  onderdelen: { naam: S, systeem: S, oem: S, bosch: S, vervang: A, bron: S, zekerheid: S, notities: S },
  storingen: { titel: S, codes: A, status: S, eerste: S, klacht: S, omstandigheden: S, metingen_bekend: A, hypothesen: J, checklist: J, volgende_stap: S,
    conclusie: S, oplossing: S, verificatie: S, advies: S, logboek: J },
  metingen: { preset: S, soort: S, datum: D, bron: S, omstandigheden: S, storing_id: S, conclusie: S, waarde: N, eenheid: S, notitie: S, checklist: J, kort: S },
  beslissingen: { datum: D, onderwerp: S, keuze: S, reden: S, alternatieven: S, vervolg: S },
  momenten: { datum: DV, titel: S, bijschrift: S, locatie: S, media: J, verhaal_id: S, volgorde: N, favoriet: B },
  verhalen: { titel: S, van: DV, tot: DV, locatie: S, intro: S, slot: S, cover: S },
};
const VOERTUIG_VELDEN = { naam: S, volledige_naam: S, merk: S, model: S, uitvoering: S, bouwjaar: N, brandstof: S, rol: S, notities: S, specs: J, uitrusting: J, aandacht: A, kleur: S, foto: S };
const FACTUUR = { voertuig: S, datum: D, leverancier: S, nummer: S, totaal: N, valuta: S, bestand: S, regels: J, notities: S };

function schoon(schema, inp, bestaand = {}) {
  const uit = { ...bestaand };
  for (const [k, t] of Object.entries(schema)) {
    if (!(k in inp)) continue;
    const v = inp[k];
    if (v === null || v === "") { uit[k] = t === A ? [] : t === S ? "" : null; continue; }
    if (t === S) uit[k] = String(v).slice(0, 8000);
    else if (t === N) { const x = getal(v); uit[k] = Number.isFinite(x) ? x : null; }
    else if (t === B) uit[k] = Boolean(v);
    else if (t === D) uit[k] = /^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/.test(String(v)) ? String(v) : null;
    else if (t === DV) uit[k] = /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/.test(String(v)) ? String(v) : null;
    else if (t === A) uit[k] = (Array.isArray(v) ? v : String(v).split(",")).map((x) => String(x).trim()).filter(Boolean).slice(0, 200);
    else if (t === J) { const s = JSON.stringify(v); if (s.length > 200000) throw fout(413, "Te groot"); uit[k] = JSON.parse(s); }
  }
  return uit;
}

// ------------------------------------------------------------------ app
export function maakApp(cfg) {
  const op = maakOpslag(cfg);
  op.initSeed();
  // Vangnet: VIN/kenteken die per ongeluk in een vrij tekstveld belanden, gaan nooit de vault in.
  const diep = (x, f) => typeof x === "string" ? f(x) : Array.isArray(x) ? x.map((y) => diep(y, f)) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, diep(y, f)])) : x;
  for (const k of ["zetLijst", "zetVoertuig"]) {
    const orig = op[k];
    op[k] = (...a) => { const f = maakFilter(op.priveVoertuigen()); a[a.length - 1] = diep(a[a.length - 1], f); return orig(...a); };
  }
  const toegang = cfg.toegang || "tailscale";
  let exportTimer = null, laatsteExport = null;

  function exporteer() {
    const filter = maakFilter(op.priveVoertuigen());
    const bundels = op.volgorde().map((s) => op.bundel(s));
    for (const b of bundels) op.schrijfMd(path.join(b.voertuig.slug, `Depot 79 - ${b.voertuig.naam}.md`), filter(voertuigMd(b, { notities: op.notities(b.voertuig.slug) })));
    op.schrijfMd("Depot 79 - Garage.md", filter(garageMd(bundels)));
    laatsteExport = new Date().toISOString();
    return laatsteExport;
  }
  const planExport = () => { clearTimeout(exportTimer); exportTimer = setTimeout(() => { try { exporteer(); } catch (e) { console.error("export mislukt", e); } }, cfg.exportVertraging ?? 1500); };
  try { exporteer(); } catch (e) { console.error("export bij start mislukt", e); }

  function controleer(req) {
    if (toegang === "open") return "dev";
    const login = req.headers["tailscale-user-login"];
    if (!login) throw fout(403, "Alleen bereikbaar via Tailscale.");
    const toegelaten = (cfg.eigenaar || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (toegelaten.length) { if (!toegelaten.includes(String(login).toLowerCase())) throw fout(403, "Geen toegang: Depot 79 is alleen voor de eigenaar."); return login; }
    const eig = op.eigenaar(); // geen eigenaar ingesteld: eerste Tailscale-gebruiker wordt eigenaar (alleen eigen tailnet)
    if (!eig) { op.zetEigenaar(login); console.log(`Eigenaar vastgelegd: ${login}`); return login; }
    if (eig.toLowerCase() !== String(login).toLowerCase()) throw fout(403, "Geen toegang: Depot 79 is alleen voor de eigenaar.");
    return login;
  }

  const garageLijst = () => op.volgorde().map((slug) => {
    const b = op.bundel(slug);
    const kern = b.voertuig.kernwaarde ? b.metingen.filter((m) => m.preset === b.voertuig.kernwaarde.preset).sort((a, z) => String(z.datum).localeCompare(String(a.datum)))[0] : null;
    return { voertuig: b.voertuig, status: voertuigStatus(b), kern: kern ? { waarde: kern.waarde, eenheid: kern.eenheid, datum: kern.datum } : null };
  });

  function voertuigDetail(slug) {
    const b = op.bundel(slug);
    const pv = op.priveVoertuigen()[slug] || {};
    const fact = op.facturen().filter((f) => f.voertuig === slug);
    return { ...b, onderhoud: onderhoudMetDeadlines(b.onderhoud, b.voertuig.teller), status: voertuigStatus(b), prive: { vin: pv.vin || "", kenteken: pv.kenteken || "" },
      facturen: fact, vault_notities: op.notities(slug), presets: (b.voertuig.presets || []).map((p) => PRESETS[p]).filter(Boolean) };
  }

  const routes = [];
  const r = (m, p, f) => routes.push([m, new RegExp("^" + p.replace(/\/:(\w+)/g, "/(?<$1>[^/]+?)") + "$"), f]);

  r("GET", "/api/info", () => ({ versie: VERSIE, vandaag: vandaagISO(), eigenaar: op.eigenaar() || cfg.eigenaar || "", laatste_export: laatsteExport, garage_pad: cfg.garagePad, toegang }));
  r("GET", "/api/presets", () => presetLijst());
  r("GET", "/api/garage", () => ({ voertuigen: garageLijst(), vandaag: vandaagISO() }));
  r("GET", "/api/voertuig/:slug", ({ slug }) => voertuigDetail(slug));
  r("PUT", "/api/voertuig/:slug", ({ slug }, body) => {
    const v = op.voertuig(slug);
    const nieuw = schoon(VOERTUIG_VELDEN, body, v);
    if (body.teller) {
      const t = { ...v.teller };
      if ("waarde" in body.teller) { const w = getal(body.teller.waarde); t.waarde = body.teller.waarde === "" || body.teller.waarde === null || !Number.isFinite(w) ? null : w; }
      if ("exact" in body.teller) t.exact = Boolean(body.teller.exact);
      t.weergave = t.exact ? "" : (body.teller.weergave ?? t.weergave ?? "");
      if (t.exact) t.weergave = "";
      t.datum = body.teller.datum || vandaagISO();
      nieuw.teller = t;
    }
    op.zetVoertuig(slug, nieuw); planExport(); return nieuw;
  });
  r("PUT", "/api/voertuig/:slug/prive", ({ slug }, body) => {
    op.voertuig(slug);
    const alle = op.priveVoertuigen();
    alle[slug] = { vin: String(body.vin || "").trim().slice(0, 40), kenteken: String(body.kenteken || "").trim().slice(0, 20) };
    op.zetPriveVoertuigen(alle); planExport(); return { ok: true };
  });

  // generieke lijsten
  r("POST", "/api/voertuig/:slug/(?<col>werken|onderhoud|documenten|onderdelen|storingen|metingen|beslissingen|momenten|verhalen)", ({ slug, col }, body) => {
    if (!SCHEMA[col]) throw fout(404, "Onbekende lijst");
    const l = op.lijst(slug, col);
    const item = { id: nieuwId(col.slice(0, 2)), ...schoon(SCHEMA[col], body) };
    if (col === "metingen" && !item.soort) item.soort = "handmatig";
    if (col === "metingen" && item.soort === "handmatig") {
      const p = PRESETS[item.preset]; if (p?.eenheid && !item.eenheid) item.eenheid = p.eenheid;
      bijwerkTellerUitMeting(slug, item);
    }
    l.push(item); op.zetLijst(slug, col, l); planExport(); return item;
  });
  r("PUT", "/api/voertuig/:slug/(?<col>werken|onderhoud|documenten|onderdelen|storingen|metingen|beslissingen|momenten|verhalen)/:id", ({ slug, col, id }, body) => {
    if (!SCHEMA[col]) throw fout(404, "Onbekende lijst");
    const l = op.lijst(slug, col), i = l.findIndex((x) => x.id === id);
    if (i < 0) throw fout(404, "Niet gevonden");
    l[i] = schoon(SCHEMA[col], body, l[i]); op.zetLijst(slug, col, l); planExport(); return l[i];
  });
  r("DELETE", "/api/voertuig/:slug/(?<col>werken|onderhoud|documenten|onderdelen|storingen|metingen|beslissingen|momenten|verhalen)/:id", ({ slug, col, id }) => {
    if (!SCHEMA[col]) throw fout(404, "Onbekende lijst");
    const l = op.lijst(slug, col), i = l.findIndex((x) => x.id === id);
    if (i < 0) throw fout(404, "Niet gevonden");
    l.splice(i, 1); op.zetLijst(slug, col, l);
    if (col === "verhalen") { const m = op.lijst(slug, "momenten"); for (const x of m) if (x.verhaal_id === id) x.verhaal_id = ""; op.zetLijst(slug, "momenten", m); }
    if (col === "werken") { const f = op.facturen(); for (const x of f) { x.regels = (x.regels || []).filter((rg) => rg.werk_id !== id); } op.zetFacturen(f); }
    planExport(); return { ok: true };
  });

  function bijwerkTellerUitMeting(slug, m) {
    if (m.preset !== "MOTORUREN" || m.waarde === null) return;
    const v = op.voertuig(slug); v.teller = { ...v.teller, waarde: m.waarde, exact: true, weergave: "", datum: m.datum || vandaagISO() }; op.zetVoertuig(slug, v);
  }

  // onderhoud uitgevoerd -> laatste uitvoering bijwerken + werk in historiek
  r("POST", "/api/voertuig/:slug/onderhoud/:id/uitgevoerd", ({ slug, id }, body) => {
    const l = op.lijst(slug, "onderhoud"), o = l.find((x) => x.id === id);
    if (!o) throw fout(404, "Niet gevonden");
    const s = schoon({ datum: D, km: N, uren: N, uitvoerder: S, notitie: S }, body);
    o.laatste_datum = s.datum || vandaagISO();
    if (s.km !== undefined) o.laatste_km = s.km ?? o.laatste_km;
    if (s.uren !== undefined) o.laatste_uren = s.uren ?? o.laatste_uren;
    op.zetLijst(slug, "onderhoud", l);
    const w = { id: nieuwId("we"), datum: o.laatste_datum, periode: "", km: s.km ?? null, type: "onderhoud", systeem: o.systeem, titel: o.naam,
      beschrijving: s.notitie || "", onderdelen: [], uitvoerder: s.uitvoerder || "", resultaat: "", volgende_actie: "", factuur_ids: [], onderhoud_id: o.id };
    const werken = op.lijst(slug, "werken"); werken.push(w); op.zetLijst(slug, "werken", werken);
    planExport(); return { onderhoud: o, werk: w };
  });

  // storing: logboekregel + checklist afvinken
  r("POST", "/api/voertuig/:slug/storingen/:id/log", ({ slug, id }, body) => {
    const l = op.lijst(slug, "storingen"), s = l.find((x) => x.id === id);
    if (!s) throw fout(404, "Niet gevonden");
    const tekst = String(body.tekst || "").trim().slice(0, 4000); if (!tekst) throw fout(400, "Lege tekst");
    (s.logboek ||= []).push({ datum: /^\d{4}-\d{2}-\d{2}$/.test(body.datum || "") ? body.datum : vandaagISO(), tekst });
    op.zetLijst(slug, "storingen", l); planExport(); return s;
  });

  // CSV-meting
  r("POST", "/api/voertuig/:slug/meting-csv", ({ slug }, body) => {
    const v = op.voertuig(slug);
    const preset = String(body.preset || "");
    if (!PRESETS[preset] || PRESETS[preset].status !== "actief") throw fout(400, "Deze log-knop kan nog geen CSV verwerken.");
    if (!(v.presets || []).includes(preset)) throw fout(400, "Deze log-knop hoort niet bij dit voertuig.");
    const { tekst, verwijderd } = schoonCsv(String(body.tekst || ""));
    let res;
    try { res = analyseerCsv(tekst, String(body.naam || "log.csv").slice(0, 120), preset); }
    catch (e) { if (e instanceof LeesFout || e.name === "LeesFout") throw fout(422, e.message); throw e; }
    const id = nieuwId("me");
    const m = { id, preset, soort: "csv", datum: /^\d{4}-\d{2}-\d{2}/.test(body.datum || "") ? String(body.datum).slice(0, 10) : vandaagISO(),
      bron: String(body.bron || "Car Scanner").slice(0, 60), bestandsnaam: String(body.naam || "log.csv").slice(0, 120), omstandigheden: String(body.omstandigheden || "").slice(0, 2000),
      storing_id: String(body.storing_id || ""), samenvatting: res.samenvatting, afwijkingen: res.afwijkingen, conclusie_auto: res.conclusie_auto,
      waarschuwingen: res.waarschuwingen, herkomst: res.herkomst, kort: res.kort, conclusie: "", privacy_verwijderd: verwijderd };
    op.schrijfCsv(slug, id, tekst); op.schrijfReeks(slug, id, res.reeks);
    const l = op.lijst(slug, "metingen"); l.push(m); op.zetLijst(slug, "metingen", l);
    if (m.storing_id) {
      const st = op.lijst(slug, "storingen"), s = st.find((x) => x.id === m.storing_id);
      if (s) { (s.logboek ||= []).push({ datum: m.datum, tekst: `${PRESETS[preset].naam}: ${m.kort}` }); op.zetLijst(slug, "storingen", st); }
    }
    planExport(); return m;
  });
  r("GET", "/api/voertuig/:slug/metingen/:id/reeks", ({ slug, id }) => { const x = op.leesReeks(slug, id); if (!x) throw fout(404, "Geen reeks"); return x; });

  // facturen (privé)
  r("GET", "/api/facturen", () => op.facturen());
  r("POST", "/api/facturen", (_, body) => {
    const f = { id: nieuwId("fa"), valuta: "EUR", regels: [], ...schoon(FACTUUR, body) };
    if (!f.voertuig) throw fout(400, "Kies een voertuig");
    op.voertuig(f.voertuig);
    const l = op.facturen(); l.push(f); op.zetFacturen(l); koppelWerken(f); planExport(); return f;
  });
  r("PUT", "/api/facturen/:id", ({ id }, body) => {
    const l = op.facturen(), i = l.findIndex((x) => x.id === id); if (i < 0) throw fout(404, "Niet gevonden");
    const oud = l[i]; l[i] = schoon(FACTUUR, body, oud); op.zetFacturen(l); koppelWerken(l[i], oud); planExport(); return l[i];
  });
  r("DELETE", "/api/facturen/:id", ({ id }) => {
    const l = op.facturen(), i = l.findIndex((x) => x.id === id); if (i < 0) throw fout(404, "Niet gevonden");
    const [oud] = l.splice(i, 1); op.zetFacturen(l); koppelWerken({ ...oud, regels: [] }, oud); planExport(); return { ok: true };
  });
  // werk.factuur_ids synchroon houden met factuur.regels (één factuur -> meerdere werken)
  function koppelWerken(f, oud) {
    const slugs = new Set([f.voertuig, oud?.voertuig].filter(Boolean));
    const nu = new Set((f.regels || []).map((x) => x.werk_id));
    for (const slug of slugs) {
      const werken = op.lijst(slug, "werken"); let gewijzigd = false;
      for (const w of werken) {
        const ids = new Set(w.factuur_ids || []);
        const moet = slug === f.voertuig && nu.has(w.id);
        if (moet && !ids.has(f.id)) { ids.add(f.id); gewijzigd = true; }
        if (!moet && ids.has(f.id)) { ids.delete(f.id); gewijzigd = true; }
        w.factuur_ids = [...ids];
      }
      if (gewijzigd) op.zetLijst(slug, "werken", werken);
    }
  }
  r("GET", "/api/kosten", () => {
    const per = {}; for (const s of op.volgorde()) per[s] = op.lijst(s, "werken");
    return kosten(op.facturen(), per);
  });

  // export
  r("POST", "/api/export", () => ({ laatste_export: exporteer(), pad: cfg.garagePad }));
  r("GET", "/api/export/garage.md", () => { exporteer(); return { __bestand: path.join(op.garage, "Depot 79 - Garage.md"), naam: "Depot 79 - Garage.md" }; });
  r("GET", "/api/export/alles.md", () => {
    exporteer();
    const delen = [fs.readFileSync(path.join(op.garage, "Depot 79 - Garage.md"), "utf8")];
    for (const s of op.volgorde()) { const v = op.voertuig(s); delen.push(fs.readFileSync(path.join(op.garage, s, `Depot 79 - ${v.naam}.md`), "utf8")); }
    return { __tekst: delen.join("\n\n---\n\n"), naam: `Depot 79 - alles ${vandaagISO()}.md` };
  });

  r("GET", "/api/export/:slug.md", ({ slug }) => { exporteer(); const v = op.voertuig(slug); return { __bestand: path.join(op.garage, slug, `Depot 79 - ${v.naam}.md`), naam: `Depot 79 - ${v.naam}.md` }; });
  // ------------------------------------------------------------------ http
  async function leesBody(req, max) {
    const delen = []; let n = 0;
    for await (const c of req) { n += c.length; if (n > max) throw fout(413, "Bestand te groot"); delen.push(c); }
    return Buffer.concat(delen);
  }
  const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
    ".pdf": "application/pdf", ".md": "text/markdown; charset=utf-8", ".csv": "text/csv; charset=utf-8", ".heic": "image/heic", ".webp": "image/webp",
    ".mp4": "video/mp4", ".m4v": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".3gp": "video/3gpp", ".gif": "image/gif" };
  const VEILIG = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY",
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'self'; frame-ancestors 'none'" };

  async function handler(req, res) {
    const url = new URL(req.url, "http://x");
    const stuur = (status, data, extra = {}) => { res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...VEILIG, ...extra }); res.end(JSON.stringify(data)); };
    try {
      if (url.pathname === "/gezond") { res.writeHead(200, { "Content-Type": "text/plain" }); return res.end("ok"); }
      controleer(req);
      if (url.pathname === "/deel" && req.method === "POST") { req.resume(); res.writeHead(303, { Location: "/#/deel?mislukt=1" }); return res.end(); }
      if (url.pathname === "/api/upload" && req.method === "POST") {
        const slug = url.searchParams.get("voertuig"), naam = decodeURIComponent(url.searchParams.get("naam") || "bestand");
        op.voertuig(slug);
        const max = cfg.maxUpload ?? 2e9, { ref, f } = op.nieuwBestandPad(slug, naam);
        const n = await new Promise((ok, nok) => {
          let tel = 0; const ws = fs.createWriteStream(f);
          req.on("data", (c) => { tel += c.length; if (tel > max) { req.destroy(); ws.destroy(); fs.rmSync(f, { force: true }); nok(fout(413, "Bestand te groot (max 2 GB)")); } });
          req.on("error", nok); ws.on("error", nok); ws.on("finish", () => ok(tel));
          req.pipe(ws);
        });
        if (!n) { fs.rmSync(f, { force: true }); throw fout(400, "Leeg bestand"); }
        return stuur(200, { ref, grootte: n });
      }
      if (url.pathname.startsWith("/api/bestand/")) {
        const ref = decodeURIComponent(url.pathname.slice("/api/bestand/".length));
        const f = op.bestandPad(ref), ext = path.extname(f).toLowerCase();
        const type = TYPES[ext] || "application/octet-stream";
        const inline = /^(image|video|application\/pdf)/.test(type) && ext !== ".svg";
        const grootte = fs.statSync(f).size;
        const kop = { "Content-Type": type, "Cache-Control": "private, max-age=86400", "Accept-Ranges": "bytes", ...VEILIG,
          "Content-Security-Policy": "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox",
          "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${path.basename(f).replace(/[^\w.\-]/g, "_")}"` };
        const bereik = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
        if (bereik && (bereik[1] || bereik[2])) { // video afspelen in Safari vereist Range-ondersteuning
          let start = bereik[1] ? Number(bereik[1]) : grootte - Number(bereik[2]);
          let eind = bereik[1] && bereik[2] ? Number(bereik[2]) : grootte - 1;
          start = Math.max(0, start); eind = Math.min(eind, grootte - 1);
          if (start > eind) { res.writeHead(416, { "Content-Range": `bytes */${grootte}` }); return res.end(); }
          res.writeHead(206, { ...kop, "Content-Range": `bytes ${start}-${eind}/${grootte}`, "Content-Length": eind - start + 1 });
          return fs.createReadStream(f, { start, end: eind }).pipe(res);
        }
        res.writeHead(200, { ...kop, "Content-Length": grootte });
        return fs.createReadStream(f).pipe(res);
      }
      if (url.pathname.startsWith("/api/")) {
        for (const [m, re, f] of routes) {
          if (m !== req.method) continue;
          const g = url.pathname.match(re); if (!g) continue;
          const params = Object.fromEntries(Object.entries(g.groups || {}).map(([k, v]) => [k, decodeURIComponent(v)]));
          let body = {};
          if (m === "POST" || m === "PUT") {
            const raw = await leesBody(req, url.pathname.endsWith("meting-csv") ? 40e6 : 3e6);
            if (raw.length) { try { body = JSON.parse(raw.toString("utf8")); } catch { throw fout(400, "Ongeldige JSON"); } }
          }
          const uit = await f(params, body);
          if (uit && uit.__bestand) { res.writeHead(200, { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(uit.naam)}`, "Cache-Control": "no-store", ...VEILIG }); return res.end(fs.readFileSync(uit.__bestand)); }
          if (uit && uit.__tekst) { res.writeHead(200, { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(uit.naam)}`, "Cache-Control": "no-store", ...VEILIG }); return res.end(uit.__tekst); }
          return stuur(200, uit);
        }
        throw fout(404, "Onbekende API-route");
      }
      // statische bestanden (SPA)
      let p = path.normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
      let f = path.join(WEB, p);
      if (!f.startsWith(WEB)) throw fout(400, "Ongeldig pad");
      if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(WEB, "index.html");
      const ext = path.extname(f);
      res.writeHead(200, { "Content-Type": TYPES[ext] || "application/octet-stream", "Cache-Control": ext === ".html" || f.endsWith("sw.js") ? "no-cache" : "no-cache", ...VEILIG });
      fs.createReadStream(f).pipe(res);
    } catch (e) {
      const st = e.status || 500;
      if (st >= 500) console.error(e);
      if (!res.headersSent) {
        if (st === 403 && !url.pathname.startsWith("/api/")) { res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8", ...VEILIG }); return res.end(e.message); }
        stuur(st, { fout: st >= 500 ? "Interne fout" : e.message });
      } else res.end();
    }
  }
  return { handler, exporteer, opslag: op };
}

// ------------------------------------------------------------------ start
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const cfg = {
    vaultDir: process.env.DEPOT79_VAULT || "/vault",
    garagePad: process.env.DEPOT79_GARAGE_PAD || "Projects/Depot 79/Garage",
    priveDir: process.env.DEPOT79_PRIVE || "/prive",
    seedDir: path.resolve(HIER, "..", "seed", "data"),
    eigenaar: process.env.DEPOT79_EIGENAAR || "",
    toegang: process.env.DEPOT79_TOEGANG || "tailscale",
  };
  const app = maakApp(cfg);
  const poort = Number(process.env.PORT || 8080);
  http.createServer(app.handler).listen(poort, process.env.HOST || "0.0.0.0", () =>
    console.log(`Depot 79 ${VERSIE} op :${poort} (toegang: ${cfg.toegang}, vault: ${path.join(cfg.vaultDir, cfg.garagePad)})`));
}
