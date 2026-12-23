// node --test tests/   — backend: seed, API, deadlines, facturen, CSV-analyse, AI-export-privacy, toegang.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { maakApp } from "../server/server.mjs";
import { deadline } from "../server/logica.mjs";
import { demoCsv } from "../server/meting.mjs";

let srv, base, tmp, app;
const SEED = path.resolve(import.meta.dirname, "..", "seed", "data");
async function call(m, p, body, headers = { "Tailscale-User-Login": "sven@example.com" }) {
  const r = await fetch(base + p, { method: m, headers: { "Content-Type": "application/json", ...headers }, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
  const t = await r.text();
  let j; try { j = JSON.parse(t); } catch { j = t; }
  return { status: r.status, body: j, headers: r.headers };
}

before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "depot79-"));
  app = maakApp({ vaultDir: path.join(tmp, "vault"), garagePad: "Projects/Depot 79/Garage", priveDir: path.join(tmp, "prive"), seedDir: SEED, exportVertraging: 0 });
  srv = http.createServer(app.handler);
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${srv.address().port}`;
});
after(() => { srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); });
const wacht = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const garageDir = () => path.join(tmp, "vault", "Projects/Depot 79/Garage");

test("toegang: zonder Tailscale-header geweigerd, eerste login wordt eigenaar, ander geweigerd", async () => {
  assert.equal((await call("GET", "/api/garage", undefined, {})).status, 403);
  assert.equal((await call("GET", "/", undefined, {})).status, 403);
  assert.equal((await call("GET", "/api/garage")).status, 200);
  assert.equal((await call("GET", "/api/garage", undefined, { "Tailscale-User-Login": "iemand@anders.be" })).status, 403);
  assert.equal(fs.readFileSync(path.join(tmp, "prive", "eigenaar.txt"), "utf8").trim(), "sven@example.com");
  assert.equal((await fetch(base + "/gezond")).status, 200);
});

test("garage: 4 voertuigen in juiste volgorde met status", async () => {
  const { body } = await call("GET", "/api/garage");
  assert.deepEqual(body.voertuigen.map((v) => v.voertuig.slug), ["multivan", "capri", "camper", "boot"]);
  const mv = body.voertuigen[0];
  assert.equal(mv.status.kleur, "rood");
  assert.deepEqual(mv.status.open_storingen.map((s) => s.codes[0]), ["P0088", "P0299"]);
  assert.equal(mv.voertuig.teller.weergave, "206.xxx");
  assert.equal(body.voertuigen[3].voertuig.teller.eenheid, "uur");
});

test("data staat in vault-structuur als JSON, prive apart", () => {
  const d = path.join(garageDir(), "multivan", "data");
  for (const f of ["voertuig", "werken", "onderhoud", "documenten", "onderdelen", "storingen", "metingen", "beslissingen"]) assert.ok(fs.existsSync(path.join(d, `${f}.json`)), f);
  assert.ok(fs.existsSync(path.join(garageDir(), "Depot 79 - Garage.md")));
  assert.ok(fs.existsSync(path.join(garageDir(), "multivan", "Depot 79 - Multivan.md")));
});

test("deadlines: datum, km, uren, onbekend, te laat", () => {
  const t = { eenheid: "km", waarde: 206000, exact: false };
  assert.equal(deadline({ interval_maanden: 12 }, t, "2026-12-23").status, "onbekend");
  const d1 = deadline({ interval_maanden: 12, laatste_datum: "2026-01-10", waarschuw_dagen: 30 }, t, "2026-12-23");
  assert.equal(d1.volgende_datum, "2027-01-10"); assert.equal(d1.status, "binnenkort");
  assert.equal(deadline({ interval_km: 15000, laatste_km: 190000 }, t, "2026-12-23").status, "te_laat");
  const d3 = deadline({ interval_km: 15000, laatste_km: 200000, waarschuw_km: 2000 }, t, "2026-12-23");
  assert.equal(d3.km_resterend, 9000); assert.equal(d3.status, "ok"); assert.match(d3.reden, /≈/);
  assert.equal(deadline({ interval_uren: 50, laatste_uren: 100 }, { eenheid: "uur", waarde: 148 }, "2026-12-23").status, "binnenkort");
  assert.equal(deadline({ vaste_datum: "2026-12-01" }, t, "2026-12-23").status, "te_laat");
  assert.equal(deadline({ interval_maanden: 1, laatste_datum: "2026-01-31" }, t, "2026-12-23").volgende_datum, "2026-02-28");
});

test("kilometerstand bijwerken + onderhoud uitgevoerd maakt historiek-item", async () => {
  let r = await call("PUT", "/api/voertuig/multivan", { teller: { waarde: "206.512", exact: true } });
  assert.equal(r.body.teller.waarde, 206512); assert.equal(r.body.teller.weergave, "");
  const v = (await call("GET", "/api/voertuig/multivan")).body;
  const olie = v.onderhoud.find((o) => o.naam.startsWith("Motorolie"));
  r = await call("POST", `/api/voertuig/multivan/onderhoud/${olie.id}/uitgevoerd`, { datum: "2026-12-20", km: 206400, uitvoerder: "Sven" });
  assert.equal(r.status, 200);
  const v2 = (await call("GET", "/api/voertuig/multivan")).body;
  const o2 = v2.onderhoud.find((o) => o.id === olie.id);
  assert.equal(o2.deadline.volgende_km, 221400); assert.equal(o2.deadline.status, "ok");
  assert.ok(v2.werken.some((w) => w.onderhoud_id === olie.id && w.km === 206400));
});

test("één factuur voor meerdere werken, kost per onderdeel optioneel", async () => {
  const v = (await call("GET", "/api/voertuig/multivan")).body;
  const [w1, w2, w3] = v.werken;
  let r = await call("POST", "/api/facturen", { voertuig: "multivan", datum: "2025-06-01", leverancier: "Garage X", nummer: "F-123", totaal: 2500,
    regels: [{ werk_id: w1.id, bedrag: 1000 }, { werk_id: w2.id, bedrag: null }, { werk_id: w3.id }] });
  assert.equal(r.status, 200);
  const fid = r.body.id;
  let werken = (await call("GET", "/api/voertuig/multivan")).body.werken;
  assert.deepEqual([w1, w2, w3].map((w) => werken.find((x) => x.id === w.id).factuur_ids), [[fid], [fid], [fid]]);
  const k = (await call("GET", "/api/kosten")).body;
  assert.equal(k.per_voertuig.multivan.totaal, 2500);
  assert.equal(k.per_voertuig.multivan.per_systeem["niet verdeeld"], 1500);
  assert.ok(k.werken_zonder_factuur.multivan > 0);
  r = await call("PUT", `/api/facturen/${fid}`, { regels: [{ werk_id: w1.id, bedrag: 2500 }] });
  werken = (await call("GET", "/api/voertuig/multivan")).body.werken;
  assert.deepEqual(werken.find((x) => x.id === w2.id).factuur_ids, []);
  // factuur staat NIET in de vault
  const alleVault = execAll(garageDir());
  assert.ok(!alleVault.includes("Garage X") && !alleVault.includes("F-123"));
});

test("CSV-import Log FUEL: overdruk + regeling op max gevonden, CSV en reeks in vault, logboek storing", async () => {
  const r = await call("POST", "/api/voertuig/multivan/meting-csv", { preset: "FUEL", naam: "rit.csv", tekst: demoCsv(true, 1), storing_id: "st-p0088", omstandigheden: "warm, 3e versnelling" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.afwijkingen.some((a) => a.regel === "R1+R3"));
  assert.match(r.body.kort, /Raildruk te hoog/);
  assert.ok(fs.existsSync(path.join(garageDir(), "multivan", "metingen", `${r.body.id}.csv`)));
  const reeks = (await call("GET", `/api/voertuig/multivan/metingen/${r.body.id}/reeks`)).body;
  assert.ok(reeks.t.length > 100 && reeks.rail_werk && reeks.rail_gevr);
  const st = (await call("GET", "/api/voertuig/multivan")).body.storingen.find((s) => s.id === "st-p0088");
  assert.match(st.logboek.at(-1).tekst, /Log FUEL/);
  // gezonde rit: geen overdruk
  const g = await call("POST", "/api/voertuig/multivan/meting-csv", { preset: "FUEL", naam: "na.csv", tekst: demoCsv(false, 2) });
  assert.ok(!g.body.afwijkingen.some((a) => a.regel.startsWith("R1")));
});

test("CSV-import Log AIR: sensorcheck + drukval intercooler (A0/A1)", async () => {
  const rij = ['"SECONDS";"PID";"VALUE";"UNITS"'];
  for (let i = 0; i < 300; i++) {
    const t = i * 0.1, uit = t < 5, rpm = uit ? 0 : 1500 + (t - 5) * 100;
    const gevr = uit ? 1000 : 1000 + (t - 5) * 70, voor = uit ? 1005 : gevr + 20, na = uit ? 1180 : (t > 15 ? voor - 400 : voor - 30);
    rij.push(`${t.toFixed(2)};"Engine RPM";${rpm};"rpm"`, `${t.toFixed(2)};"Absolute pedal position D";${uit ? 0 : 80};"%"`,
      `${t.toFixed(2)};"[ECM] Boost pressure commanded";${gevr};"hPa"`, `${t.toFixed(2)};"[ECM] Boost pressure: air cooler inlet pressure, raw value";${voor};"hPa"`,
      `${t.toFixed(2)};"Intake manifold absolute pressure";${Math.min(na, 2550)};"hPa"`, `${t.toFixed(2)};"GPS latitude";50.95;"deg"`);
  }
  const r = await call("POST", "/api/voertuig/multivan/meting-csv", { preset: "AIR", naam: "lucht.csv", tekst: rij.join("\n") });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.afwijkingen.some((a) => a.regel === "A0"), "sensorcheck na-IC 1180 hPa moet afwijken");
  assert.ok(r.body.afwijkingen.some((a) => a.regel === "A1"), "drukval > 200 mbar");
  assert.equal(r.body.privacy_verwijderd, 300);
  const csv = fs.readFileSync(path.join(garageDir(), "multivan", "metingen", `${r.body.id}.csv`), "utf8");
  assert.ok(!/GPS/i.test(csv));
});

test("CSV: onleesbaar bestand geeft duidelijke fout, verkeerde preset geweigerd", async () => {
  assert.equal((await call("POST", "/api/voertuig/multivan/meting-csv", { preset: "FUEL", naam: "x.csv", tekst: "hallo\nwereld" })).status, 422);
  assert.equal((await call("POST", "/api/voertuig/multivan/meting-csv", { preset: "DSG", tekst: demoCsv(true, 1) })).status, 400);
  assert.equal((await call("POST", "/api/voertuig/capri/meting-csv", { preset: "FUEL", tekst: demoCsv(true, 1) })).status, 400);
});

test("handmatige meting: laadstand Capri, motoruren boot zet teller", async () => {
  let r = await call("POST", "/api/voertuig/capri/metingen", { preset: "LAADSTAND", datum: "2026-12-23", waarde: 78 });
  assert.equal(r.body.eenheid, "%");
  const g = (await call("GET", "/api/garage")).body.voertuigen.find((v) => v.voertuig.slug === "capri");
  assert.equal(g.kern.waarde, 78);
  await call("POST", "/api/voertuig/boot/metingen", { preset: "MOTORUREN", datum: "2026-12-23", waarde: 812 });
  assert.equal((await call("GET", "/api/voertuig/boot")).body.voertuig.teller.waarde, 812);
});

test("AI-export: geen VIN, kenteken of factuurgegevens, wel de diagnose", async () => {
  await call("PUT", "/api/voertuig/multivan/prive", { vin: "WV2ZZZ7HZEH012345", kenteken: "1-ABC-234" });
  // Sven typt per ongeluk VIN en kenteken in een vrije notitie
  const v = (await call("GET", "/api/voertuig/multivan")).body;
  await call("PUT", `/api/voertuig/multivan/werken/${v.werken[0].id}`, { beschrijving: "chassis WV2ZZZ7HZEH012345, plaat 1ABC234 en 2-XYZ-999" });
  await call("POST", "/api/export");
  const md = fs.readFileSync(path.join(garageDir(), "multivan", "Depot 79 - Multivan.md"), "utf8");
  assert.ok(!md.includes("WV2ZZZ7HZEH012345") && !/1.?ABC.?234/.test(md) && !md.includes("2-XYZ-999"));
  assert.match(md, /P0088/); assert.match(md, /1\.969 bar|1.969 bar/); assert.match(md, /Hypothesen/);
  assert.ok(!md.includes("Garage X") && !md.includes("F-123") && !/€|totaalbedrag/i.test(md));
  const alles = (await call("GET", "/api/export/alles.md")).body;
  assert.match(alles, /# Depot 79 — garage/); assert.match(alles, /MasterCraft ProStar 190/);
  assert.ok(!alles.includes("WV2ZZZ7HZEH012345"));
  // prive staat niet in de vault
  assert.ok(!execAll(path.join(tmp, "vault")).includes("WV2ZZZ7HZEH012345"));
  assert.ok(fs.readFileSync(path.join(tmp, "prive", "voertuigen.json"), "utf8").includes("WV2ZZZ7HZEH012345"));
});

test("upload + documentkoppeling, pad-traversal geweigerd", async () => {
  const r = await fetch(`${base}/api/upload?voertuig=multivan&naam=${encodeURIComponent("factuur juni.pdf")}`, { method: "POST", headers: { "Tailscale-User-Login": "sven@example.com" }, body: Buffer.from("%PDF-1.4 test") });
  const { ref } = await r.json();
  assert.match(ref, /^multivan\/.+factuur_juni\.pdf$/);
  const d = await fetch(`${base}/api/bestand/${encodeURIComponent(ref)}`, { headers: { "Tailscale-User-Login": "sven@example.com" } });
  assert.equal(d.status, 200); assert.equal(d.headers.get("content-type"), "application/pdf");
  const bad = await fetch(`${base}/api/bestand/${encodeURIComponent("../voertuigen.json")}`, { headers: { "Tailscale-User-Login": "sven@example.com" } });
  assert.equal(bad.status, 400);
  assert.equal((await call("GET", "/api/voertuig/..%2Fx")).status, 400);
});

test("storing: logboekregel en checklist afvinken", async () => {
  const r = await call("POST", "/api/voertuig/multivan/storingen/st-p0299/log", { tekst: "Vacuümslangen gevolgd: ok" });
  assert.equal(r.body.logboek.at(-1).tekst, "Vacuümslangen gevolgd: ok");
  const cl = r.body.checklist; cl[0] = { ...cl[0], gedaan: true, resultaat: "1.010 / 1.005 hPa", datum: "2026-12-23" };
  const u = await call("PUT", "/api/voertuig/multivan/storingen/st-p0299", { checklist: cl, status: "in_onderzoek" });
  assert.equal(u.body.checklist[0].gedaan, true); assert.equal(u.body.status, "in_onderzoek");
});

function execAll(dir) {
  let s = "";
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    s += e.isDirectory() ? execAll(p) : fs.readFileSync(p, "utf8");
  }
  return s;
}

test("momenten en verhalen: vage datum, verhaal verwijderen laat momenten staan, export zonder mediabestanden", async () => {
  const v = await call("POST", "/api/voertuig/multivan/verhalen", { titel: "Roadtrip Pyreneeën", van: "2026-12-26", tot: "2027-01-03", locatie: "Ayzac-Ost", intro: "Met z'n zessen naar de sneeuw." });
  assert.equal(v.status, 200);
  const m1 = await call("POST", "/api/voertuig/multivan/momenten", { datum: "2019", bijschrift: "Oude foto, jaar geschat", media: [{ type: "foto", ref: "multivan/x-foto.jpg", thumb: "multivan/x-thumb.jpg" }] });
  assert.equal(m1.body.datum, "2019");
  const m2 = await call("POST", "/api/voertuig/multivan/momenten", { datum: "2026-12-27", titel: "Kettingen op", bijschrift: "Eerste keer sneeuwkettingen", locatie: "Cauterets", verhaal_id: v.body.id, media: [{ type: "video", ref: "multivan/y.mov", thumb: "multivan/y.jpg" }] });
  assert.equal((await call("POST", "/api/voertuig/multivan/momenten", { datum: "2019-13-45" })).body.datum, null);
  await call("POST", "/api/export");
  const md = fs.readFileSync(path.join(garageDir(), "multivan", "Depot 79 - Multivan.md"), "utf8");
  assert.match(md, /Levensverhaal/); assert.match(md, /Verhaal: Roadtrip Pyreneeën/); assert.match(md, /Kettingen op/); assert.match(md, /1 video/);
  assert.ok(!md.includes("multivan/y.mov") && !md.includes("x-foto.jpg"), "geen bestandsverwijzingen in AI-export");
  await call("DELETE", `/api/voertuig/multivan/verhalen/${v.body.id}`);
  const ms = (await call("GET", "/api/voertuig/multivan")).body.momenten;
  assert.equal(ms.find((m) => m.id === m2.body.id).verhaal_id, "");
});

test("grote upload streamt naar schijf en video speelt met Range (Safari)", async () => {
  const groot = Buffer.alloc(5 * 1024 * 1024, 7); groot.write("ftypqt", 4);
  const r = await fetch(`${base}/api/upload?voertuig=multivan&naam=rit.mov`, { method: "POST", headers: { "Tailscale-User-Login": "sven@example.com" }, body: groot });
  const { ref, grootte } = await r.json(); assert.equal(grootte, groot.length);
  const h = { "Tailscale-User-Login": "sven@example.com" };
  const vol = await fetch(`${base}/api/bestand/${encodeURIComponent(ref)}`, { headers: h });
  assert.equal(vol.headers.get("content-type"), "video/quicktime"); assert.equal(vol.headers.get("accept-ranges"), "bytes"); await vol.arrayBuffer();
  const deel = await fetch(`${base}/api/bestand/${encodeURIComponent(ref)}`, { headers: { ...h, Range: "bytes=0-1" } });
  assert.equal(deel.status, 206); assert.equal(deel.headers.get("content-range"), `bytes 0-1/${groot.length}`); assert.equal((await deel.arrayBuffer()).byteLength, 2);
  const staart = await fetch(`${base}/api/bestand/${encodeURIComponent(ref)}`, { headers: { ...h, Range: "bytes=-10" } });
  assert.equal(staart.status, 206); assert.equal((await staart.arrayBuffer()).byteLength, 10);
});
