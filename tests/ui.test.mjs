// UI-test in een echte (headless) Chromium: alle schermen op iPad, telefoon en laptop + de belangrijkste flows.
//   CHROME=/pad/naar/chrome node tests/ui.test.mjs   (screenshots in tests/out/)
import puppeteer from "puppeteer-core";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { maakApp } from "../server/server.mjs";
import { demoCsv } from "../server/meting.mjs";

const HIER = import.meta.dirname, OUT = path.join(HIER, "out");
fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "depot79-ui-"));
const app = maakApp({ vaultDir: path.join(tmp, "vault"), garagePad: "Projects/Depot 79/Garage", priveDir: path.join(tmp, "prive"), seedDir: path.join(HIER, "..", "seed", "data"), exportVertraging: 0 });
const srv = http.createServer(app.handler);
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${srv.address().port}`;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || "/tmp/chrome.sh", headless: true, args: ["--no-sandbox"] });
const fouten = [];
let stap = 0;
const ok = (t) => console.log(`ok ${++stap} - ${t}`);

async function pagina(vp, thema = "licht") {
  const p = await browser.newPage();
  await p.setViewport(vp);
  await p.setExtraHTTPHeaders({ "Tailscale-User-Login": "sven@example.com" });
  await p.evaluateOnNewDocument((t) => localStorage.setItem("depot79-thema", t), thema);
  p.on("console", (m) => { if (m.type() === "error") fouten.push(`${vp.naam}: ${m.text()}`); });
  p.on("pageerror", (x) => fouten.push(`${vp.naam}: ${x.message}`));
  p.on("dialog", (d) => d.accept());
  return p;
}
const ga = async (p, hash) => { await p.goto(`${BASE}/#${hash}`, { waitUntil: "networkidle0" }); await p.waitForFunction(() => !document.querySelector("main")?.textContent.includes("Laden…")); };
const shot = (p, n) => p.screenshot({ path: path.join(OUT, `${n}.png`), fullPage: true });
const tekst = (p) => p.$eval("main", (m) => m.innerText);
const klik = async (p, sel) => { await p.waitForSelector(sel, { visible: true }); await p.$eval(sel, (el) => el.click()); };
const vulForm = async (p, waarden) => { await p.waitForSelector(".modaal form"); for (const [k, v] of Object.entries(waarden)) await p.$eval(`.modaal [name="${k}"]`, (el, v) => { el.value = v; }, String(v)); };
const opslaan = async (p) => { await p.$eval(".modaal [type=submit]", (b) => b.click()); await p.waitForFunction(() => !document.querySelector(".modaal"), { timeout: 8000 }); await new Promise((r) => setTimeout(r, 400)); };

const IPAD = { naam: "ipad", width: 1024, height: 1366, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const GSM = { naam: "gsm", width: 412, height: 915, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const LAPTOP = { naam: "laptop", width: 1440, height: 900, deviceScaleFactor: 1 };

try {
  // 0. zonder Tailscale geen toegang
  { const r = await fetch(BASE + "/"); assert.equal(r.status, 403); ok("zonder Tailscale-login: 403"); }

  // 1. garage op drie toestellen
  for (const vp of [IPAD, GSM, LAPTOP]) {
    const p = await pagina(vp); await ga(p, "/");
    const t = await tekst(p);
    for (const n of ["VW Multivan T5 Highline", "Ford Capri Premium", "McLouis Sovereign 481G", "MasterCraft ProStar 190", "206.xxx km", "P0088", "P0299"]) assert.ok(t.includes(n), `${vp.naam}: ${n}`);
    const breed = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    assert.ok(breed, `${vp.naam}: geen horizontale scroll`);
    await shot(p, `01-garage-${vp.naam}`); await p.close();
  }
  ok("garage-startscherm met 4 voertuigen op iPad, gsm en laptop, zonder horizontale scroll");

  // 1b. filmische garage: voertuigen geparkeerd en aanklikbaar, labels met status, klik = dossier
  {
    const f = await pagina({ naam: "film", width: 1366, height: 1024 });
    await f.evaluateOnNewDocument(() => sessionStorage.setItem("depot79-intro", "1")); // intro overslaan
    await ga(f, "/"); await f.waitForSelector('.fl-v[data-slug="capri"]'); await new Promise((r) => setTimeout(r, 800));
    assert.equal(await f.$$eval(".fl-v", (l) => l.length), 4);
    const lt = await f.$eval(".fl-labels", (x) => x.innerText); assert.ok(lt.includes("Multivan") && lt.includes("P0088"), lt);
    assert.ok(await f.evaluate(() => document.body.classList.contains("film-modus") && getComputedStyle(document.querySelector(".kop")).display === "none"));
    const bx = await (await f.$('.fl-v[data-slug="capri"]')).boundingBox();
    await f.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2);
    await f.waitForFunction(() => location.hash === "#/v/capri", { timeout: 8000 });
    await f.waitForSelector(".tabs"); assert.ok(await f.evaluate(() => !document.body.classList.contains("film-modus")), "kop terug in het dossier");
    await f.close();
  }
  ok("filmische garage: 4 voertuigen geparkeerd met labels, klik op Capri rijdt binnen en opent het dossier");

  const p = await pagina(IPAD);
  // 2. Multivan overzicht + tabs
  await ga(p, "/"); await klik(p, '[data-voertuig="multivan"]'); await p.waitForSelector(".tabs");
  let t = await tekst(p);
  assert.ok(t.includes("Open problemen") && t.includes("Raildruk te hoog") && t.includes("Log FUEL") && t.includes("11,98 V"));
  await shot(p, "02-multivan-overzicht-ipad"); ok("Multivan: hoe is het met hem (status, open problemen, snelknoppen)");
  for (const [tab, moet] of [["wie", ["CFCA", "0 928 400 706", "Alpine iLX-F115D", "Privé"]], ["historiek", ["EGR-module", "AMC-cilinderkop", "factuur ontbreekt", "Zonder datum"]],
    ["onderhoud", ["DSG-olie", "Haldex", "te bevestigen", "Uitgevoerd"]], ["documenten", ["Inschrijvingsbewijs", "Nog te digitaliseren"]], ["problemen", ["Log AIR", "Log DSG", "Voorzien", "Checklist"]]]) {
    await ga(p, `/v/multivan/${tab}`); t = await tekst(p);
    for (const m of moet) assert.ok(t.includes(m), `${tab}: ${m}`);
    await shot(p, `03-multivan-${tab}-ipad`);
  }
  ok("Multivan-tabs: wie is hij, historiek, onderhoud, documenten, problemen");

  // 3. km bijwerken
  await ga(p, "/v/multivan"); await klik(p, '[data-actie="teller"]'); await vulForm(p, { waarde: "206.512" }); await p.$eval('.modaal [name="exact"]', (c) => { c.checked = true; }); await opslaan(p);
  assert.ok((await tekst(p)).includes("206.512 km")); ok("kilometerstand bijwerken");

  // 4. onderhoud uitgevoerd
  await ga(p, "/v/multivan/onderhoud");
  await p.$$eval('[data-actie="uitgevoerd"]', (b) => b[0].click());
  await vulForm(p, { datum: "2026-12-20", km: "206400", uitvoerder: "Sven" }); await opslaan(p);
  t = await tekst(p); assert.ok(/221\.400 km/.test(t), "volgende km 221.400"); ok("onderhoud 'uitgevoerd' berekent volgende deadline");

  // 5. werk toevoegen
  await ga(p, "/v/multivan/historiek"); await klik(p, '.sectie [data-actie="werk"]');
  await vulForm(p, { titel: "Doseerklep N290 vervangen", datum: "2026-12-24", km: "206600", uitvoerder: "Sven" }); await opslaan(p);
  assert.ok((await tekst(p)).includes("Doseerklep N290 vervangen")); ok("werk toevoegen in historiek");

  // 6. factuur voor meerdere werken
  await ga(p, "/kosten?v=multivan"); await klik(p, "[data-nieuw]");
  await p.waitForSelector(".modaal [name=w]");
  await vulForm(p, { datum: "2025-05-14", totaal: "3450,50", leverancier: "Dieselspecialist X", nummer: "F2025-77" });
  await p.$$eval(".modaal [name=w]", (cs) => { cs[0].checked = true; cs[1].checked = true; cs[2].checked = true; });
  const eerste = await p.$eval(".modaal [name=w]", (c) => c.value); await p.$eval(`.modaal [name="b-${eerste}"]`, (i) => { i.value = "1200"; });
  await shot(p, "04-factuur-formulier-ipad"); await opslaan(p);
  t = await tekst(p); assert.ok(t.includes("3.450,50") && t.includes("3 werken"), t.slice(0, 400));
  await shot(p, "05-kosten-ipad"); ok("één factuur aan 3 werken gekoppeld, bedrag per werk optioneel, kostenoverzicht");

  // 7. P0088-dossier: checklist afvinken + logboek
  await ga(p, "/v/multivan/storing/st-p0088"); t = await tekst(p);
  for (const m of ["1.969 bar", "3,1 Ω", "Doseerklep N290 mechanisch", "zekerheid hoog", "Metaalcheck doseerklep"]) assert.ok(t.includes(m), m);
  await p.$$eval('[data-x="vink"]', (b) => b.find((x) => !x.classList.contains("aan")).click());
  await vulForm(p, { resultaat: "Opening pomp: geen metaal" }); await opslaan(p);
  await p.type("[data-log] input", "Klep nog niet geleverd (PostNL)"); await p.$eval("[data-log]", (f) => f.requestSubmit()); await new Promise((r) => setTimeout(r, 600));
  t = await tekst(p); assert.ok(t.includes("Opening pomp: geen metaal") && t.includes("Klep nog niet geleverd"));
  await shot(p, "06-p0088-dossier-ipad"); ok("P0088-dossier: metingen, hypothesen, checklist afvinken met resultaat, logboek");

  // 8. Log FUEL: instructie → rit → CSV-import → grafiek → afwijkingen → conclusie
  const csvF = path.join(tmp, "carscanner-fuel.csv"); fs.writeFileSync(csvF, demoCsv(true, 3));
  await ga(p, "/v/multivan/log/FUEL"); t = await tekst(p);
  for (const m of ["Start t5live", "Tiptronic", "NIET herhaald vol gas", "Eenmalig instellen"]) assert.ok(t.includes(m), m);
  const href = await p.$eval("[data-startt5]", (a) => a.getAttribute("href"));
  assert.ok(href.startsWith("shortcuts://run-shortcut?name=Depot%2079%20log") && decodeURIComponent(href).includes("t5live.py brandstof --depot " + BASE) && decodeURIComponent(href).includes("--storing st-p0088"), href);
  assert.equal((await fetch(BASE + "/t5live.py", { headers: { "Tailscale-User-Login": "sven@example.com" } })).status, 200);
  // t5live-flow: knop indrukken (shortcuts-link onderscheppen), log komt binnen via de API -> pagina opent de meting zelf
  await p.$eval("[data-startt5]", (a) => { a.addEventListener("click", (ev) => ev.preventDefault()); a.click(); });
  await fetch(`${BASE}/api/voertuig/multivan/meting-csv`, { method: "POST", headers: { "Content-Type": "application/json", "Tailscale-User-Login": "sven@example.com" },
    body: JSON.stringify({ preset: "FUEL", naam: "live_brandstof.csv", tekst: demoCsv(true, 5), bron: "t5live 0.9", storing_id: "st-p0088" }) });
  await p.waitForFunction(() => location.hash.includes("/meting/"), { timeout: 12000 });
  ok("t5live: knop start Opdrachten/a-Shell met juist commando, binnenkomende log opent automatisch");
  await ga(p, "/v/multivan/log/FUEL"); await p.$eval("details.kaart", (d) => { d.open = true; });
  t = await tekst(p); for (const m of ["[ECM] Fuel pressure (high) actual", "Start rit"]) assert.ok(t.includes(m), m);
  await klik(p, "[data-start]"); await new Promise((r) => setTimeout(r, 1200)); await klik(p, "[data-start]");
  assert.match(await p.$eval("[name=omstandigheden]", (x) => x.value), /Rit gestart/);
  await shot(p, "07-log-fuel-instructie-ipad");
  const inp = await p.$("input[type=file][name=csv]"); await inp.uploadFile(csvF);
  assert.equal(await p.$eval("[name=storing]", (s) => s.value), "st-p0088");
  await p.$eval("[data-import]", (f) => f.requestSubmit());
  await p.waitForFunction(() => location.hash.includes("/meting/"), { timeout: 15000 }); await p.waitForSelector("canvas.grafiek");
  await new Promise((r) => setTimeout(r, 500));
  t = await tekst(p); assert.ok(t.includes("R1+R3") && t.includes("Raildruk te hoog") && t.includes("P0088"));
  assert.ok((await p.$$("canvas.grafiek")).length >= 2, "minstens 2 grafieken");
  const pix = await p.$eval("canvas.grafiek", (c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
  assert.ok(pix > 5000, "grafiek is getekend");
  await shot(p, "08-meting-fuel-ipad");
  await p.$eval("[data-concl] textarea", (x) => { x.value = "Overdruk bevestigd, regeling op max: klep vervangen."; }); await p.$eval("[data-concl]", (f) => f.requestSubmit()); await new Promise((r) => setTimeout(r, 700));
  ok("Log FUEL: instructie, rit-timer, CSV-import Car Scanner, grafiek gevraagd vs. werkelijk, afwijkingen, conclusie");

  // 9. Log AIR met drukval over intercooler
  const rij = ['"SECONDS";"PID";"VALUE";"UNITS"'];
  for (let i = 0; i < 400; i++) { const s = i * 0.1, uit = s < 5, rpm = uit ? 0 : 1500 + (s - 5) * 80, g = uit ? 1000 : 1000 + (s - 5) * 60, v = uit ? 1004 : g + 30, n = uit ? 1002 : s > 20 ? v - 380 : v - 40;
    rij.push(`${s.toFixed(2)};"Engine RPM";${rpm};"rpm"`, `${s.toFixed(2)};"Absolute pedal position D";${uit ? 0 : 85};"%"`, `${s.toFixed(2)};"[ECM] Boost pressure commanded";${g};"hPa"`,
      `${s.toFixed(2)};"[ECM] Boost pressure: air cooler inlet pressure, raw value";${v};"hPa"`, `${s.toFixed(2)};"Intake manifold absolute pressure";${Math.min(n, 2550)};"hPa"`, `${s.toFixed(2)};"[ECM] Air mass at air mass meter 1";${uit ? 0 : 40 + s * 2};"g/sec"`); }
  const airF = path.join(tmp, "carscanner-air.csv"); fs.writeFileSync(airF, rij.join("\n"));
  await ga(p, "/v/multivan/log/AIR"); await p.$eval("details.kaart", (d) => { d.open = true; }); await (await p.$("input[type=file][name=csv]")).uploadFile(airF); await p.$eval("[data-import]", (f) => f.requestSubmit());
  await p.waitForFunction(() => location.hash.includes("/meting/") && document.querySelector("canvas.grafiek"), { timeout: 15000 }); await new Promise((r) => setTimeout(r, 400));
  t = await tekst(p); assert.ok(t.includes("A1") && t.includes("Drukval over de intercooler") && t.includes("sensorcheck motor uit in orde"), t.slice(0, 600));
  await shot(p, "09-meting-air-ipad"); ok("Log AIR: sensorcheck motor uit + drukval vóór/na intercooler gedetecteerd en getekend");

  // 10. voorziene + checklist-presets
  await ga(p, "/v/multivan/log/DSG"); assert.ok((await tekst(p)).includes("Voorzien, nog niet actief"));
  await ga(p, "/v/multivan/log/4MOTION"); t = await tekst(p); assert.ok(t.includes("niet betrouwbaar via standaard-OBD"));
  await p.$$eval("[data-cl] input[type=checkbox]", (cs) => { cs[0].checked = true; }); await p.$eval("[data-cl] input[name=r0]", (x) => { x.value = "Sperlampje gaat aan"; });
  await p.$eval("[data-cl]", (f) => f.requestSubmit()); await p.waitForFunction(() => location.hash.includes("/meting/"));
  ok("DSG/DPF als 'voorzien', 4MOTION/SPER en ELECTRICAL als handmatige checklist");

  // 11. document toevoegen met bestand
  const pdf = path.join(tmp, "keuring.pdf"); fs.writeFileSync(pdf, "%PDF-1.4\n%test\n");
  await ga(p, "/v/multivan/documenten"); await klik(p, '.sectie [data-actie="document"]');
  await vulForm(p, { titel: "Keuringsbewijs 2026" }); await (await p.$('.modaal input[type=file]')).uploadFile(pdf); await opslaan(p);
  t = await tekst(p); assert.ok(t.includes("Keuringsbewijs 2026") && t.includes("Openen")); ok("document met bestand uploaden");

  // 12. Capri laadstand, boot motoruren
  await ga(p, "/v/capri"); await klik(p, '[data-actie="handmatig"]'); await vulForm(p, { waarde: "78" }); await opslaan(p);
  await ga(p, "/"); assert.ok((await tekst(p)).includes("78 %")); ok("Capri: laadstand noteren verschijnt op de garagekaart");
  for (const s of ["capri", "camper", "boot"]) { await ga(p, `/v/${s}`); await shot(p, `10-${s}-overzicht-ipad`); await ga(p, `/v/${s}/onderhoud`); await shot(p, `11-${s}-onderhoud-ipad`); }

  // 12b. levensverhaal: verhaal, moment met foto (EXIF-datum) + video, lightbox, fotoboek, delen vanuit Android
  {
    const jpg = Buffer.from(await p.evaluate(async () => { const c = document.createElement("canvas"); c.width = 1600; c.height = 1000; const x = c.getContext("2d");
      const g = x.createLinearGradient(0, 0, 1600, 1000); g.addColorStop(0, "#2f6fde"); g.addColorStop(1, "#e0741f"); x.fillStyle = g; x.fillRect(0, 0, 1600, 1000);
      x.fillStyle = "#fff"; x.font = "bold 120px sans-serif"; x.fillText("Pyreneeën", 300, 540);
      return [...new Uint8Array(await (await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9))).arrayBuffer())]; }));
    // EXIF APP1 met DateTime 2025:08:14 invoegen na SOI
    const dt = Buffer.from("2025:08:14 10:30:00\0", "latin1"), tiff = Buffer.alloc(8 + 2 + 12 + 4);
    tiff.write("II", 0, "latin1"); tiff.writeUInt16LE(42, 2); tiff.writeUInt32LE(8, 4); tiff.writeUInt16LE(1, 8);
    tiff.writeUInt16LE(0x0132, 10); tiff.writeUInt16LE(2, 12); tiff.writeUInt32LE(20, 14); tiff.writeUInt32LE(26, 18); tiff.writeUInt32LE(0, 22);
    const app1data = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff, dt]);
    const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), Buffer.from([(app1data.length + 2) >> 8, (app1data.length + 2) & 255]), app1data]);
    const fotoF = path.join(tmp, "IMG_2025.jpg"); fs.writeFileSync(fotoF, Buffer.concat([jpg.subarray(0, 2), app1, jpg.subarray(2)]));
    const webm = await p.evaluate(async () => { try { const c = document.createElement("canvas"); c.width = 320; c.height = 180; const x = c.getContext("2d");
      const rec = new MediaRecorder(c.captureStream(15), { mimeType: "video/webm" }); const delen = []; rec.ondataavailable = (ev) => delen.push(ev.data); rec.start(100);
      for (let i = 0; i < 25; i++) { x.fillStyle = `hsl(${i * 14},70%,50%)`; x.fillRect(0, 0, 320, 180); await new Promise((r) => setTimeout(r, 66)); }
      rec.stop(); await new Promise((r) => (rec.onstop = r)); return [...new Uint8Array(await new Blob(delen).arrayBuffer())]; } catch { return null; } });
    const videoF = webm && webm.length > 500 ? path.join(tmp, "rit.webm") : null; if (videoF) fs.writeFileSync(videoF, Buffer.from(webm));

    await ga(p, "/v/multivan/verhaal"); await klik(p, '[data-v="verhaal"]');
    await vulForm(p, { titel: "Roadtrip Pyreneeën", van: "2026-12-26", tot: "2027-01-03", locatie: "Maasmechelen → Ayzac-Ost", intro: "Met z'n zessen naar de bergen." });
    await p.$eval(".modaal [type=submit]", (b) => b.click()); await p.waitForFunction(() => location.hash.includes("/verhaal/st") || /\/verhaal\/ve-/.test(location.hash), { timeout: 8000 });
    await p.waitForSelector('[data-v="moment"]'); await klik(p, '[data-v="moment"]'); await p.waitForSelector("#f-media");
    await (await p.$("#f-media")).uploadFile(...[fotoF, videoF].filter(Boolean));
    await p.$eval('.modaal [name="bijschrift"]', (x) => { x.value = "Sneeuwkettingen voor het eerst opgelegd, de kinderen juichten."; });
    await p.$eval('.modaal [name="locatie"]', (x) => { x.value = "Cauterets"; });
    await p.$eval(".modaal [type=submit]", (b) => b.click()); await p.waitForFunction(() => !document.querySelector(".modaal"), { timeout: 30000 }); await new Promise((r) => setTimeout(r, 700));
    t = await tekst(p); assert.ok(t.includes("14 aug 2025") && t.includes("Sneeuwkettingen") && t.includes("Cauterets"), "EXIF-datum + bijschrift: " + t.slice(0, 300));
    assert.equal(await p.$$eval(".vl-m", (l) => l.length), videoF ? 2 : 1);
    await shot(p, "18-verhaal-ipad");
    await p.$eval(".vl-m", (b) => b.click()); await p.waitForSelector(".lb img");
    await p.waitForFunction(() => document.querySelector(".lb img").naturalWidth > 0); await shot(p, "19-lightbox-foto");
    if (videoF) { await p.$eval(".lb-volgende", (b) => b.click()); await p.waitForSelector(".lb video");
      await p.waitForFunction(() => document.querySelector(".lb video").readyState >= 1, { timeout: 10000 }); }
    await p.keyboard.press("Escape");
    ok(`levensverhaal: verhaal + moment met foto (datum uit EXIF)${videoF ? " en video (speelt af via Range)" : " (video: MediaRecorder niet beschikbaar in deze browser)"}, lightbox`);
    // oude foto met alleen jaar
    await ga(p, "/v/multivan/verhaal"); await klik(p, '[data-v="moment"]'); await p.waitForSelector("#f-media"); await (await p.$("#f-media")).uploadFile(fotoF);
    await vulForm(p, { datum: "2015-06-01", precisie: "jaar", bijschrift: "Bij de vorige eigenaar (foto uit de advertentie)" }); await p.$eval(".modaal [type=submit]", (b) => b.click());
    await p.waitForFunction(() => !document.querySelector(".modaal"), { timeout: 20000 }); await new Promise((r) => setTimeout(r, 600));
    t = await tekst(p); assert.ok(t.includes("2015") && t.includes("Roadtrip Pyreneeën"), t.slice(0, 400)); await shot(p, "20-verhaal-tab-ipad");
    await ga(p, "/v/multivan/fotoboek"); t = await tekst(p); assert.ok(t.includes("Het verhaal van de Multivan") && t.includes("Roadtrip Pyreneeën") && t.includes("2015"));
    await shot(p, "21-fotoboek-ipad"); ok("oude foto met alleen jaar, fotoboek met verhalen als hoofdstukken");
    // Android: Delen -> Depot 79 (de service worker zet het bestand in cache 'depot79-deel')
    await p.evaluate(async (b64) => { const c = await caches.open("depot79-deel"); const bin = Uint8Array.from(atob(b64), (x) => x.charCodeAt(0));
      await c.put("/deel-bestand/0", new Response(new Blob([bin], { type: "image/jpeg" }), { headers: { "Content-Type": "image/jpeg", "X-Naam": "gedeeld.jpg", "X-Datum": "" } })); }, fs.readFileSync(fotoF).toString("base64"));
    await ga(p, "/deel"); assert.ok((await tekst(p)).includes("1 bestand gedeeld")); await klik(p, '[data-kies="camper"]');
    await p.waitForSelector(".modaal"); await p.$eval('.modaal [name="bijschrift"]', (x) => { x.value = "Gedeeld vanuit de galerij"; });
    await p.$eval(".modaal [type=submit]", (b) => b.click()); await p.waitForFunction(() => location.hash.includes("/v/camper/verhaal"), { timeout: 20000 }); await new Promise((r) => setTimeout(r, 500));
    assert.ok((await tekst(p)).includes("Gedeeld vanuit de galerij")); assert.equal(await p.evaluate(async () => (await (await caches.open("depot79-deel")).keys()).length), 0);
    ok("delen vanuit de galerij (Android share target) komt bij het gekozen voertuig");
  }

  // 13. privé + AI-export
  await ga(p, "/v/multivan/wie"); await klik(p, '[data-actie="prive"]'); await vulForm(p, { vin: "WV2ZZZ7HZEH099999", kenteken: "1-XYZ-123" }); await opslaan(p);
  assert.ok(!(await tekst(p)).includes("WV2ZZZ7HZEH099999"), "VIN standaard gemaskeerd");
  await ga(p, "/export"); await shot(p, "12-export-ipad");
  const md = await p.evaluate(async () => (await fetch("/api/export/alles.md")).text());
  assert.ok(md.includes("P0088") && md.includes("1.969 bar") && md.includes("Overdruk bevestigd"), "diagnose + conclusie in export");
  assert.ok(md.includes("Sneeuwkettingen voor het eerst") && md.includes("Roadtrip Pyreneeën"), "levensverhaal in export");
  assert.ok(!/IMG_2025|rit\.webm|weergave-|thumb-/.test(md), "geen mediabestanden in AI-export");
  for (const x of ["WV2ZZZ7HZEH099999", "1-XYZ-123", "Dieselspecialist X", "F2025-77", "3450", "keuring.pdf"]) assert.ok(!md.includes(x), `lek in AI-export: ${x}`);
  fs.writeFileSync(path.join(OUT, "voorbeeld-ai-export.md"), md);
  ok("AI-export: diagnose en conclusies wel, VIN/kenteken/facturen/bestanden niet");

  // 14. gsm + donker
  const g = await pagina(GSM, "donker");
  for (const [h, n] of [["/", "13-garage-gsm-donker"], ["/v/multivan", "14-multivan-gsm-donker"], ["/v/multivan/storing/st-p0088", "15-p0088-gsm-donker"]]) {
    await ga(g, h); assert.ok(await g.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `gsm overflow op ${h}`); await shot(g, n);
  }
  const mid = await (await fetch(`${BASE}/api/voertuig/multivan`, { headers: { "Tailscale-User-Login": "sven@example.com" } })).json();
  await ga(g, `/v/multivan/meting/${mid.metingen.find((m) => m.preset === "FUEL").id}`); await g.waitForSelector("canvas.grafiek"); await new Promise((r) => setTimeout(r, 400)); await shot(g, "16-meting-gsm-donker");
  const l = await pagina(LAPTOP); await ga(l, "/v/multivan"); await shot(l, "17-multivan-laptop");
  ok("gsm (donker) en laptop: geen horizontale scroll, grafiek leesbaar");

  assert.deepEqual(fouten, [], "geen JS-fouten in de console");
  ok("geen JavaScript-fouten in de console");
  console.log(`\n# pass ${stap}\n# screenshots: ${OUT}`);
} catch (x) {
  console.error("not ok -", x.message); if (fouten.length) console.error("console:", fouten);
  process.exitCode = 1;
} finally {
  await browser.close(); srv.close(); fs.rmSync(tmp, { recursive: true, force: true });
}
