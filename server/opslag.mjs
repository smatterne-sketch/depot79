// Opslag: alles als leesbare bestanden.
//  VAULT  <vault>/Projects/Depot 79/Garage/<slug>/data/*.json  (+ metingen/, Markdown-dossiers)
//  PRIVE  <prive>/voertuigen.json (VIN, kenteken), facturen.json, bestanden/  -> nooit in de vault, nooit in AI-export
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export const COLLECTIES = ["werken", "onderhoud", "documenten", "onderdelen", "storingen", "metingen", "beslissingen", "momenten", "verhalen"];

export function maakOpslag({ vaultDir, garagePad = "Projects/Depot 79/Garage", priveDir, seedDir }) {
  const garage = path.join(vaultDir, garagePad);
  const prive = priveDir;
  fs.mkdirSync(garage, { recursive: true });
  fs.mkdirSync(path.join(prive, "bestanden"), { recursive: true });

  const lees = (f, std) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { if (e.code === "ENOENT") return std; throw e; } };
  const schrijf = (f, data) => {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    const tmp = `${f}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n");
    fs.renameSync(tmp, f);
  };
  const veiligSlug = (s) => { if (!/^[a-z0-9-]{1,40}$/.test(String(s))) throw fout(400, "Ongeldig voertuig"); return s; };
  const vDir = (slug) => path.join(garage, veiligSlug(slug));

  // Eerste start: seed in vault-structuur zetten (alleen als de garage nog leeg is).
  function initSeed() {
    const volgordeF = path.join(garage, "volgorde.json");
    if (fs.existsSync(volgordeF) || !seedDir) return false;
    const volgorde = lees(path.join(seedDir, "volgorde.json"), []);
    for (const slug of volgorde) {
      const s = lees(path.join(seedDir, `${slug}.json`));
      schrijf(path.join(vDir(slug), "data", "voertuig.json"), s.voertuig);
      for (const c of COLLECTIES) schrijf(path.join(vDir(slug), "data", `${c}.json`), s[c] || []);
    }
    schrijf(volgordeF, volgorde);
    return true;
  }

  const api = {
    garage, prive,
    initSeed,
    volgorde: () => lees(path.join(garage, "volgorde.json"), []),
    voertuig: (slug) => { const v = lees(path.join(vDir(slug), "data", "voertuig.json"), null); if (!v) throw fout(404, "Voertuig niet gevonden"); return v; },
    zetVoertuig: (slug, v) => schrijf(path.join(vDir(slug), "data", "voertuig.json"), v),
    lijst: (slug, c) => { if (!COLLECTIES.includes(c)) throw fout(404, "Onbekende lijst"); return lees(path.join(vDir(slug), "data", `${c}.json`), []); },
    zetLijst: (slug, c, l) => { if (!COLLECTIES.includes(c)) throw fout(404, "Onbekende lijst"); schrijf(path.join(vDir(slug), "data", `${c}.json`), l); },
    bundel(slug) {
      const b = { voertuig: api.voertuig(slug) };
      for (const c of COLLECTIES) b[c] = api.lijst(slug, c);
      return b;
    },
    notities(slug) { try { return fs.readFileSync(path.join(vDir(slug), "Notities.md"), "utf8"); } catch { return ""; } },
    // metingen: ruwe CSV + reeks voor grafieken
    metingDir: (slug) => path.join(vDir(slug), "metingen"),
    schrijfReeks: (slug, id, reeks) => schrijf(path.join(vDir(slug), "metingen", `${id}.reeks.json`), reeks),
    leesReeks: (slug, id) => lees(path.join(vDir(slug), "metingen", `${veiligId(id)}.reeks.json`), null),
    schrijfCsv(slug, id, tekst) { fs.mkdirSync(api.metingDir(slug), { recursive: true }); fs.writeFileSync(path.join(api.metingDir(slug), `${id}.csv`), tekst); },
    schrijfMd(relPad, tekst) {
      const f = path.join(garage, relPad);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      let oud = null; try { oud = fs.readFileSync(f, "utf8"); } catch {}
      if (oud !== tekst) fs.writeFileSync(f, tekst);
    },
    // ---- prive
    priveVoertuigen: () => lees(path.join(prive, "voertuigen.json"), {}),
    zetPriveVoertuigen: (d) => schrijf(path.join(prive, "voertuigen.json"), d),
    facturen: () => lees(path.join(prive, "facturen.json"), []),
    zetFacturen: (l) => schrijf(path.join(prive, "facturen.json"), l),
    eigenaar: () => { try { return fs.readFileSync(path.join(prive, "eigenaar.txt"), "utf8").trim(); } catch { return ""; } },
    zetEigenaar: (l) => fs.writeFileSync(path.join(prive, "eigenaar.txt"), l + "\n", { mode: 0o600 }),
    nieuwBestandPad(slug, naam) {
      veiligSlug(slug);
      const schoon = String(naam || "bestand").normalize("NFKD").replace(/[^\w.\- ]+/g, "").replace(/\s+/g, "_").slice(-80) || "bestand";
      const ref = `${slug}/${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}-${schoon}`;
      const f = path.join(prive, "bestanden", ref);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      return { ref, f };
    },
    bewaarBestand(slug, naam, buf) {
      veiligSlug(slug);
      const schoon = String(naam || "bestand").normalize("NFKD").replace(/[^\w.\- ]+/g, "").replace(/\s+/g, "_").slice(-80) || "bestand";
      const ref = `${slug}/${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}-${schoon}`;
      const f = path.join(prive, "bestanden", ref);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, buf);
      return ref;
    },
    bestandPad(ref) {
      const f = path.resolve(prive, "bestanden", String(ref));
      if (!f.startsWith(path.resolve(prive, "bestanden") + path.sep)) throw fout(400, "Ongeldig pad");
      if (!fs.existsSync(f)) throw fout(404, "Bestand niet gevonden");
      return f;
    },
  };
  return api;
}

export function fout(status, bericht) { const e = new Error(bericht); e.status = status; return e; }
export const nieuwId = (p) => `${p}-${Date.now().toString(36)}${crypto.randomBytes(2).toString("hex")}`;
function veiligId(id) { if (!/^[\w-]{1,60}$/.test(String(id))) throw fout(400, "Ongeldig id"); return id; }
