// CSV-import (Car Scanner / t5live) + analyse. Kern = t5core.js uit OBD-sm (t5diag), ongewijzigd hergebruikt.
// Extra regels voor Log AIR: A0 sensorcheck motor uit, A1 drukval over de intercooler.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const T5 = require("../web/vendor/t5core.js");

const PRIVE_KOLOM = /gps|latitude|longitude|breedtegraad|lengtegraad|\bvin\b|location|locatie|altitude/i;
const ERNST = { R1: "hoog", R3: "hoog", R6: "hoog", A1: "hoog", R2: "middel", R5: "middel", R4: "middel", R7: "info", R8: "middel", A0: "middel" };
export const REEKS_SLEUTELS = ["rpm", "pedaal", "koelvl", "rail_werk", "rail_gevr", "rail_regel", "doseerklep", "boost_werk", "boost_gevr", "boost_voor_ic", "luchtmassa", "snelheid"];

// Haalt locatie-/VIN-kolommen of -regels uit de CSV voor die in de vault komt.
export function schoonCsv(tekst) {
  tekst = String(tekst).replace(/^﻿/, "");
  const regels = tekst.split(/\r?\n/);
  const kopIdx = regels.findIndex((r, i) => i < 15 && /pid|time|second|tijd/i.test(r));
  if (kopIdx < 0) return { tekst, verwijderd: 0 };
  const kop = regels[kopIdx];
  const sep = (kop.split(";").length >= kop.split(",").length) ? ";" : ",";
  let verwijderd = 0;
  const voor = regels.slice(0, kopIdx).filter((r) => { if (PRIVE_KOLOM.test(r)) { verwijderd++; return false; } return true; });
  if (/(^|[;,"])\s*"?pid"?\s*([;,]|$)/i.test(kop)) { // lang formaat: regels per PID
    const rest = regels.slice(kopIdx + 1).filter((r) => { if (PRIVE_KOLOM.test(r)) { verwijderd++; return false; } return true; });
    return { tekst: [...voor, kop, ...rest].join("\n"), verwijderd };
  }
  const kols = kop.split(sep);
  const weg = new Set(kols.map((k, i) => (PRIVE_KOLOM.test(k) ? i : -1)).filter((i) => i >= 0));
  if (!weg.size) return { tekst: [...voor, ...regels.slice(kopIdx)].join("\n"), verwijderd };
  const uit = regels.slice(kopIdx).map((r) => r.split(sep).filter((_, i) => !weg.has(i)).join(sep));
  return { tekst: [...voor, ...uit].join("\n"), verwijderd: verwijderd + weg.size };
}

function reeksen(mask, t, minS) {
  const uit = []; let i = 0;
  while (i < mask.length) {
    if (mask[i]) { let j = i; while (j + 1 < mask.length && mask[j + 1]) j++; if (t[j] - t[i] >= minS - 1e-9) uit.push([i, j]); i = j + 1; } else i++;
  }
  return uit;
}
const gem = (a) => { const v = a.filter((x) => Number.isFinite(x)); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : NaN; };
const r0 = (x) => Math.round(x);

function airRegels(df, naIc) {
  const t = df.t, N = t.length, ev = [], info = [];
  const rpm = df.rpm || [], bw = df.boost_werk, bv = df.boost_voor_ic, bg = df.boost_gevr, ped = df.pedaal || [];
  // A0 sensorcheck: motor uit (toerental < 100 of nog niet gelogd) min. 3 s
  const uit = t.map((_, i) => Number.isFinite(rpm[i]) && rpm[i] < 100);
  const seg = reeksen(uit, t, 3)[0];
  if (seg) {
    const [i, j] = seg, metingen = [];
    for (const [k, naam] of [["boost_werk", "na intercooler"], ["boost_voor_ic", "vóór intercooler"]]) {
      if (!df[k] || (k === "boost_werk" && !naIc)) continue;
      const m = gem(df[k].slice(i, j + 1));
      if (Number.isFinite(m)) metingen.push([naam, m]);
    }
    if (metingen.length) {
      const fout = metingen.filter(([, m]) => Math.abs(m - 1000) > 80);
      const det = Object.fromEntries(metingen.map(([n, m]) => [`${n}_mbar`, r0(m)]));
      if (fout.length) ev.push({ regel: "A0", titel: "Sensorcheck motor uit: druk wijkt af van ±1.000 hPa", t_start: t[i], t_eind: t[j], details: det,
        richting: "Met de motor uit horen alle druksensoren de buitenluchtdruk (±1.000 hPa) te tonen. Afwijking = sensor, bedrading of omrekening; vertrouw de turbodrukwaarden van deze sensor niet." });
      else info.push(`A0 sensorcheck motor uit in orde: ${metingen.map(([n, m]) => `${n} ${r0(m)} hPa`).join(", ")}.`);
    }
  } else info.push("A0 sensorcheck: geen stuk van ≥ 3 s met motor uit in deze log. Log volgende keer eerst 10 s contact aan, motor uit.");
  // A1 drukval over intercooler (vóór vs. na), alleen onder de 2.500 mbar-meetgrens van standaard-OBD
  if (bw && bv && naIc) {
    const m = t.map((_, i) => Number.isFinite(bw[i]) && Number.isFinite(bv[i]) && bw[i] < 2500 && (rpm[i] > 1500 || ped[i] > 50) && bv[i] - bw[i] > 200);
    for (const [i, j] of reeksen(m, t, 1.5)) {
      let p = i; for (let k = i; k <= j; k++) if (bv[k] - bw[k] > bv[p] - bw[p]) p = k;
      ev.push({ regel: "A1", titel: "Drukval over de intercooler", t_start: t[i], t_eind: t[j],
        details: { voor_ic_mbar: r0(bv[p]), na_ic_mbar: r0(bw[p]), verschil_mbar: r0(bv[p] - bw[p]), gevraagd_mbar: bg && Number.isFinite(bg[p]) ? r0(bg[p]) : null, toerental: Number.isFinite(rpm[p]) ? r0(rpm[p]) : null },
        richting: "Na de intercooler > 200 mbar lager dan ervoor: lekspoor in intercooler, slangen of klemmen (of verstopping). Bevestigen met rooktest." });
    }
    if (!ev.some((e) => e.regel === "A1")) info.push("A1: geen drukval > 200 mbar over de intercooler gevonden (onder de meetgrens van 2.500 mbar).");
  } else info.push("A1 (drukval intercooler) niet te beoordelen: log zowel druk vóór als na de intercooler.");
  return { ev, info };
}

export function analyseerCsv(tekst, naam, preset) {
  const log = T5.leesLog(tekst, naam);
  const res = T5.analyseer(log);
  let ev = res.gebeurtenissen.map((e) => ({ ...e }));
  const extraInfo = [];
  if (preset === "AIR") { const a = airRegels(log.df, !log.boostVoorIc); ev = ev.concat(a.ev); extraInfo.push(...a.info); }
  ev.sort((a, b) => a.t_start - b.t_start);
  const afwijkingen = ev.map((e) => ({ regel: e.regel, titel: e.titel, t_start: rnd(e.t_start, 1), t_eind: rnd(e.t_eind, 1),
    ernst: ERNST[e.regel.split("+")[0]] || "middel", richting: e.richting, details: e.details, gekoppeld: e.gekoppeld || [] }));
  const conclusie = res.conclusie.slice();
  if (preset === "AIR" && afwijkingen.some((a) => a.regel === "A1"))
    conclusie.splice(conclusie.length - 1, 0, `Drukval over de intercooler: ${afwijkingen.filter((a) => a.regel === "A1").length}×. Lekspoor tussen turbo en inlaat: rooktest aangewezen.`);
  return {
    samenvatting: res.samenvatting, afwijkingen, conclusie_auto: conclusie,
    waarschuwingen: res.waarschuwingen.filter((w) => !(preset === "AIR" && /Raildruk|R1–R4/.test(w)) && !(preset === "FUEL" && /turbodruk|0x0B|overboost/i.test(w))).concat(extraInfo),
    herkomst: log.herkomst, reeks: verdun(log.df), kort: conclusie[0],
  };
}
const rnd = (x, d = 0) => { const f = 10 ** d; return Math.round(x * f) / f; };

function verdun(df, max = 2500) {
  const N = df.t.length, stap = Math.max(1, Math.ceil(N / max));
  const uit = { t: [] };
  const keys = REEKS_SLEUTELS.filter((k) => df[k] && df[k].some((x) => Number.isFinite(x)));
  for (const k of keys) uit[k] = [];
  for (let i = 0; i < N; i += stap) {
    uit.t.push(rnd(df.t[i], 2));
    for (const k of keys) { const v = df[k][i]; uit[k].push(Number.isFinite(v) ? rnd(v, 1) : null); }
  }
  return uit;
}

export const demoCsv = (fout = true, seed = 7) => T5.demoRit(fout, seed);
export const LeesFout = T5.LeesFout;
