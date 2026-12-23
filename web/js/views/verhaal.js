// Levensverhaal per voertuig: momenten (foto's/video's met datum, plaats, bijschrift), verhalen (bv. roadtrip) en fotoboek.
import { api, e, datum, formulier, toast, vandaag } from "../ui.js";
import { herlaad } from "../app.js";
import { verwerkMedia, mediaUrl } from "../media.js";

const P = (slug) => `/api/voertuig/${encodeURIComponent(slug)}`;
const sorteer = (l) => [...l].sort((a, z) => String(a.datum || "").localeCompare(String(z.datum || "")) || (a.volgorde ?? 0) - (z.volgorde ?? 0) || String(a.id).localeCompare(String(z.id)));
const thumbVan = (m) => m?.media?.[0] ? mediaUrl(m.media[0].thumb || m.media[0].weergave || m.media[0].ref) : null;
const periode = (v) => (v.van ? `${datum(v.van)}${v.tot && v.tot !== v.van ? ` – ${datum(v.tot)}` : ""}` : "");
const jaar = (m) => (m.datum ? String(m.datum).slice(0, 4) : "Datum onbekend");

function tegel(m, i) {
  const t = thumbVan(m), video = m.media?.some((x) => x.type === "video"), n = m.media?.length || 0;
  return `<button class="mt" data-moment="${e(m.id)}" data-i="${i}" aria-label="${e(m.titel || m.bijschrift || "Moment")}">
    ${t ? `<img src="${t}" alt="" loading="lazy">` : `<span class="mt-leeg">✎</span>`}
    ${video ? `<span class="mt-video">▶</span>` : ""}${n > 1 ? `<span class="mt-aantal">${n}</span>` : ""}
    <span class="mt-onder"><b>${e(datum(m.datum) || "?")}</b>${m.titel || m.bijschrift ? ` · ${e((m.titel || m.bijschrift).slice(0, 60))}` : ""}</span></button>`;
}

// ------------------------------------------------------------------ tab "Verhaal" in het voertuig
export function verhaalTab(d) {
  const slug = d.voertuig.slug, momenten = sorteer(d.momenten || []), verhalen = [...(d.verhalen || [])].sort((a, z) => String(z.van || "").localeCompare(String(a.van || "")));
  const los = momenten.filter((m) => !m.verhaal_id || !verhalen.some((v) => v.id === m.verhaal_id));
  const perJaar = {}; for (const m of [...los].reverse()) (perJaar[jaar(m)] ||= []).push(m);
  const html = `
  <div class="sectie" style="margin-top:0"><p class="zacht klein" style="margin:0;max-width:620px">Het levensverhaal van de ${e(d.voertuig.naam)}: momenten met foto's en video's, en verhalen zoals een roadtrip. Oude foto's mogen met een geschatte datum (alleen jaar of maand).</p>
    <div class="knoppen"><button class="knop primair" data-v="moment">+ Moment</button><button class="knop" data-v="verhaal">+ Verhaal</button>${momenten.length ? `<a class="knop" href="#/v/${e(slug)}/fotoboek">Fotoboek</a>` : ""}</div></div>
  ${verhalen.length ? `<div class="sectie"><h2>Verhalen</h2></div><div class="raster r3">${verhalen.map((v) => {
    const ms = momenten.filter((m) => m.verhaal_id === v.id), cover = v.cover ? mediaUrl(v.cover) : thumbVan(ms.find((m) => m.media?.length));
    return `<a class="kaart vh" href="#/v/${e(slug)}/verhaal/${e(v.id)}"><div class="vh-beeld">${cover ? `<img src="${cover}" alt="" loading="lazy">` : ""}</div>
      <div class="vh-tekst"><h3>${e(v.titel)}</h3><div class="zacht klein">${e(periode(v))}${v.locatie ? ` · ${e(v.locatie)}` : ""}</div><div class="klein">${ms.length} moment${ms.length === 1 ? "" : "en"}</div></div></a>`;
  }).join("")}</div>` : ""}
  <div class="sectie"><h2>Momenten</h2></div>
  ${los.length ? Object.entries(perJaar).sort((a, z) => z[0].localeCompare(a[0])).map(([j, l]) => `<h3 class="jaar">${e(j)}</h3><div class="galerij">${l.map((m) => tegel(m, momenten.indexOf(m))).join("")}</div>`).join("")
    : `<div class="kaart leeg">Nog geen losse momenten. Tik <b>+ Moment</b> en kies foto's of video's: nieuwe van vandaag, of oude met datum en bijschrift.</div>`}`;
  const bind = (root) => {
    root.querySelector('[data-v="moment"]').onclick = async () => { if (await momentForm(d)) herlaad(); };
    root.querySelector('[data-v="verhaal"]').onclick = async () => { const v = await verhaalForm(d); if (v?.id) location.hash = `#/v/${slug}/verhaal/${v.id}`; };
    bindTegels(root, d, momenten);
  };
  return { html, bind };
}

function bindTegels(root, d, momenten) {
  root.querySelectorAll("[data-moment]").forEach((b) => b.addEventListener("click", () => lightbox(d, momenten, Number(b.dataset.i))));
}

// ------------------------------------------------------------------ verhaal (bv. roadtrip)
export async function verhaalView(slug, id) {
  const d = await api(P(slug));
  const v = (d.verhalen || []).find((x) => x.id === id);
  if (!v) throw new Error("Verhaal niet gevonden.");
  const ms = sorteer((d.momenten || []).filter((m) => m.verhaal_id === id));
  const html = `
  <section class="kaart verhaal-kop">${v.locatie || periode(v) ? `<div class="zacht">${e(periode(v))}${v.locatie ? ` · ${e(v.locatie)}` : ""}</div>` : ""}
    ${v.intro ? `<p class="verhaal-tekst">${e(v.intro)}</p>` : ""}
    <div class="knoppen"><button class="knop primair" data-v="moment">+ Moment in dit verhaal</button><button class="knop" data-v="bewerk">Bewerken</button><a class="knop" href="#/v/${e(slug)}/fotoboek?verhaal=${e(id)}">Fotoboek</a></div></section>
  <div class="verhaallijn">${ms.map((m, i) => `<article class="vl-item">
    <div class="vl-datum">${e(datum(m.datum) || "?")}${m.locatie ? ` · ${e(m.locatie)}` : ""}</div>
    ${m.titel ? `<h3>${e(m.titel)}</h3>` : ""}
    <div class="vl-media">${(m.media || []).map((x, k) => `<button class="vl-m" data-i="${i}" data-k="${k}">${x.type === "video" ? `<img src="${mediaUrl(x.thumb || x.ref)}" alt="" loading="lazy"><span class="mt-video">▶</span>` : `<img src="${mediaUrl(x.weergave || x.ref)}" alt="" loading="lazy">`}</button>`).join("")}</div>
    ${m.bijschrift ? `<p class="verhaal-tekst">${e(m.bijschrift)}</p>` : ""}
    <button class="knop klein" data-bewerk="${e(m.id)}">Bewerk moment</button></article>`).join("") || `<div class="kaart leeg">Nog geen momenten in dit verhaal.</div>`}</div>
  ${v.slot ? `<section class="kaart"><p class="verhaal-tekst">${e(v.slot)}</p></section>` : ""}`;
  const bind = (root) => {
    root.querySelector('[data-v="moment"]').onclick = async () => { if (await momentForm(d, { verhaalId: id })) herlaad(); };
    root.querySelector('[data-v="bewerk"]').onclick = async () => { const r = await verhaalForm(d, id); if (r?.verwijderd) location.hash = `#/v/${slug}/verhaal`; else if (r) herlaad(); };
    root.querySelectorAll("[data-bewerk]").forEach((b) => b.onclick = async () => { if (await momentForm(d, { id: b.dataset.bewerk })) herlaad(); });
    root.querySelectorAll(".vl-m").forEach((b) => b.onclick = () => lightbox(d, ms, Number(b.dataset.i), Number(b.dataset.k)));
  };
  return { titel: v.titel, sub: d.voertuig.volledige_naam, terug: `#/v/${slug}/verhaal`, html, bind };
}

// ------------------------------------------------------------------ fotoboek (afdrukken als PDF)
export async function fotoboekView(slug, query) {
  const d = await api(P(slug));
  const alleen = query?.get("verhaal");
  const verhalen = (d.verhalen || []).filter((v) => !alleen || v.id === alleen);
  const ms = sorteer((d.momenten || []).filter((m) => !alleen || m.verhaal_id === alleen));
  const hoofdstukken = []; // chronologisch: verhalen als hoofdstuk, losse momenten per jaar
  const inVerhaal = new Set(verhalen.map((v) => v.id));
  for (const v of verhalen) hoofdstukken.push({ sleutel: v.van || ms.find((m) => m.verhaal_id === v.id)?.datum || "9999", titel: v.titel, sub: [periode(v), v.locatie].filter(Boolean).join(" · "), intro: v.intro, slot: v.slot, momenten: ms.filter((m) => m.verhaal_id === v.id) });
  if (!alleen) {
    const perJaar = {}; for (const m of ms.filter((m) => !inVerhaal.has(m.verhaal_id))) (perJaar[jaar(m)] ||= []).push(m);
    for (const [j, l] of Object.entries(perJaar)) hoofdstukken.push({ sleutel: j === "Datum onbekend" ? "9999" : j, titel: j, momenten: l });
  }
  hoofdstukken.sort((a, z) => String(a.sleutel).localeCompare(String(z.sleutel)));
  const titel = alleen ? verhalen[0]?.titel || "Fotoboek" : `Het verhaal van de ${d.voertuig.naam}`;
  const html = `
  <div class="knoppen fb-knoppen"><button class="knop primair" data-print>Afdrukken / PDF</button><span class="zacht klein">Tip: in het afdrukvenster kies je "Opslaan als PDF" voor je fotoboek.</span></div>
  <div class="fotoboek">
    <section class="fb-titel"><div class="fb-79">79</div><h1>${e(titel)}</h1><p>${e(d.voertuig.volledige_naam)} · ${e(d.voertuig.bouwjaar)}</p>
      ${ms.length ? `<p class="zacht">${e(datum(ms[0].datum) || "")}${ms.length > 1 ? ` – ${e(datum(ms.at(-1).datum) || "")}` : ""}</p>` : ""}</section>
    ${hoofdstukken.map((h) => `<section class="fb-hoofdstuk"><h2>${e(h.titel)}</h2>${h.sub ? `<p class="zacht">${e(h.sub)}</p>` : ""}${h.intro ? `<p class="verhaal-tekst">${e(h.intro)}</p>` : ""}
      ${h.momenten.map((m) => `<figure class="fb-moment">${(m.media || []).map((x) => `<img src="${mediaUrl(x.type === "video" ? x.thumb || x.ref : x.weergave || x.ref)}" alt="" loading="eager">`).join("")}
        <figcaption><b>${e(datum(m.datum) || "")}</b>${m.locatie ? ` · ${e(m.locatie)}` : ""}${m.titel ? ` — ${e(m.titel)}` : ""}${m.bijschrift ? `<br>${e(m.bijschrift)}` : ""}${m.media?.some((x) => x.type === "video") ? ` <span class="zacht">(video)</span>` : ""}</figcaption></figure>`).join("")}
      ${h.slot ? `<p class="verhaal-tekst">${e(h.slot)}</p>` : ""}</section>`).join("") || `<p class="leeg">Nog geen momenten.</p>`}
  </div>`;
  return { titel: "Fotoboek", sub: titel, terug: alleen ? `#/v/${slug}/verhaal/${alleen}` : `#/v/${slug}/verhaal`, html,
    bind: (root) => root.querySelector("[data-print]").onclick = () => window.print() };
}

// ------------------------------------------------------------------ lightbox (foto's en video's, vegen of pijltjes)
function lightbox(d, momenten, mi, ki = 0) {
  const items = momenten.flatMap((m) => (m.media?.length ? m.media : [null]).map((x) => ({ m, x })));
  let i = items.findIndex((it) => it.m === momenten[mi]) + ki; if (i < 0) i = 0;
  const lb = document.createElement("div"); lb.className = "lb"; lb.setAttribute("role", "dialog");
  const toon = () => {
    const { m, x } = items[i];
    lb.innerHTML = `<button class="lb-x" aria-label="Sluiten">✕</button>
      <div class="lb-media">${!x ? `<div class="leeg">Geen foto</div>` : x.type === "video" ? `<video src="${mediaUrl(x.ref)}" ${x.thumb ? `poster="${mediaUrl(x.thumb)}"` : ""} controls playsinline preload="metadata"></video>` : `<img src="${mediaUrl(x.weergave || x.ref)}" alt="">`}</div>
      <div class="lb-tekst"><div><b>${e(datum(m.datum) || "")}</b>${m.locatie ? ` · ${e(m.locatie)}` : ""} <span class="zacht">${i + 1}/${items.length}</span></div>${m.titel ? `<div class="vet">${e(m.titel)}</div>` : ""}${m.bijschrift ? `<div>${e(m.bijschrift)}</div>` : ""}
        <div class="knoppen" style="margin-top:8px"><button class="knop klein" data-lb="bewerk">Bewerken</button>${x ? `<a class="knop klein" href="${mediaUrl(x.ref)}" target="_blank" rel="noopener">Origineel</a>` : ""}</div></div>
      ${items.length > 1 ? `<button class="lb-pijl lb-vorige" aria-label="Vorige">‹</button><button class="lb-pijl lb-volgende" aria-label="Volgende">›</button>` : ""}`;
    lb.querySelector(".lb-x").onclick = sluit;
    lb.querySelector(".lb-vorige")?.addEventListener("click", () => ga(-1));
    lb.querySelector(".lb-volgende")?.addEventListener("click", () => ga(1));
    lb.querySelector('[data-lb="bewerk"]').onclick = async () => { sluit(); if (await momentForm(d, { id: m.id })) herlaad(); };
  };
  const ga = (s) => { lb.querySelector("video")?.pause(); i = (i + s + items.length) % items.length; toon(); };
  const toets = (ev) => { if (ev.key === "Escape") sluit(); if (ev.key === "ArrowLeft") ga(-1); if (ev.key === "ArrowRight") ga(1); };
  let x0 = null;
  lb.addEventListener("touchstart", (ev) => { x0 = ev.touches[0].clientX; }, { passive: true });
  lb.addEventListener("touchend", (ev) => { if (x0 === null) return; const dx = ev.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) ga(dx < 0 ? 1 : -1); x0 = null; });
  function sluit() { document.removeEventListener("keydown", toets); lb.remove(); }
  document.addEventListener("keydown", toets);
  document.body.append(lb); toon();
}

// ------------------------------------------------------------------ formulieren
const PRECISIE = [["dag", "Precieze dag"], ["maand", "Alleen maand"], ["jaar", "Alleen jaar"]];
function naarDv(dt, prec) { if (!dt) return ""; return prec === "jaar" ? dt.slice(0, 4) : prec === "maand" ? dt.slice(0, 7) : dt; }
function vanDv(v) { if (!v) return ["", "dag"]; if (/^\d{4}$/.test(v)) return [`${v}-01-01`, "jaar"]; if (/^\d{4}-\d{2}$/.test(v)) return [`${v}-01`, "maand"]; return [v, "dag"]; }

export async function momentForm(d, { id, verhaalId, bestanden = [] } = {}) {
  const slug = d.voertuig.slug, m = (d.momenten || []).find((x) => x.id === id) || { verhaal_id: verhaalId || "" };
  const [dt, prec] = vanDv(m.datum);
  const verhalen = [["", "— los moment —"], ...(d.verhalen || []).map((v) => [v.id, v.titel])];
  const bestaand = (m.media || []).map((x, k) => `<label class="check"><input type="checkbox" name="houd" value="${k}" checked> <img src="${mediaUrl(x.thumb || x.weergave || x.ref)}" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:8px"> ${x.type === "video" ? "video" : "foto"}</label>`).join("");
  const gedeeld = bestanden.length ? `<p class="klein"><b>${bestanden.length} gedeeld bestand${bestanden.length > 1 ? "en" : ""}</b> worden toegevoegd.</p>` : "";
  return formulier({
    titel: id ? "Moment bewerken" : `Moment — ${d.voertuig.naam}`, opslaan: id ? "Opslaan" : "Toevoegen",
    waarden: { ...m, datum: dt || (id ? "" : vandaag()), precisie: prec },
    velden: [
      { k: "bestanden", label: id ? "Foto's of video's toevoegen" : "Foto's of video's", type: "html", html: `<div class="veld"><label for="f-media">${id ? "Foto's of video's toevoegen" : "Foto's of video's"}</label><input type="file" id="f-media" name="media" accept="image/*,video/*" multiple>${gedeeld}<span class="hulp">Nieuw of uit je fotobibliotheek. Opnamedatum wordt uit de foto gehaald als die er is.</span></div>${bestaand ? `<div class="veld"><label>Huidige media (uitvinken = weghalen)</label>${bestaand}</div>` : ""}` },
      { k: "datum", label: "Datum", type: "date", rij: 1 }, { k: "precisie", label: "Hoe zeker?", type: "select", opties: PRECISIE, rij: 1 },
      { k: "titel", label: "Titel (optioneel)", ph: "bv. Eerste sneeuw in Cauterets" },
      { k: "bijschrift", label: "Bijschrift / verhaal", type: "textarea", ph: "Wat gebeurde er, wie was erbij, wat maakte het bijzonder?" },
      { k: "locatie", label: "Plaats", ph: "bv. Pont d'Espagne", rij: 1 }, { k: "verhaal_id", label: "Hoort bij verhaal", type: "select", opties: verhalen, rij: 1 },
      { k: "favoriet", label: "Favoriet (voorpagina fotoboek)", type: "check" }],
    verwijder: id ? () => api(`${P(slug)}/momenten/${id}`, { method: "DELETE" }) : null,
    bijOpslaan: async (w, form) => {
      const nieuw = [...bestanden, ...form.querySelector("#f-media").files];
      if (!id && !nieuw.length && !w.bijschrift && !w.titel) throw new Error("Kies minstens een foto of video, of schrijf een bijschrift.");
      const knop = form.querySelector("[type=submit]"), meld = (t) => { knop.textContent = t; };
      let media = id ? (m.media || []).filter((_, k) => form.querySelector(`[name=houd][value="${k}"]`)?.checked) : [];
      let exif = null;
      if (nieuw.length) { const r = await verwerkMedia(slug, nieuw, meld); media = media.concat(r.media); exif = r.datum; }
      let dv = naarDv(w.datum, w.precisie);
      if (!id && exif && (!w.datum || w.datum === vandaag())) dv = exif; // opnamedatum uit de foto wint van "vandaag"
      const body = { datum: dv, titel: w.titel, bijschrift: w.bijschrift, locatie: w.locatie, verhaal_id: w.verhaal_id, favoriet: w.favoriet, media };
      const r = await api(id ? `${P(slug)}/momenten/${id}` : `${P(slug)}/momenten`, { method: id ? "PUT" : "POST", body });
      toast(id ? "Moment bijgewerkt" : exif && dv === exif ? `Moment toegevoegd (datum uit foto: ${datum(exif)})` : "Moment toegevoegd");
      return r;
    },
  });
}

export function verhaalForm(d, id) {
  const slug = d.voertuig.slug, v = (d.verhalen || []).find((x) => x.id === id) || {};
  const [van, pv] = vanDv(v.van), [tot] = vanDv(v.tot);
  return formulier({
    titel: id ? "Verhaal bewerken" : "Nieuw verhaal", waarden: { ...v, van, tot, precisie: pv },
    velden: [{ k: "titel", label: "Titel", ph: "bv. Roadtrip Pyreneeën 2026" }, { k: "van", label: "Van", type: "date", rij: 1 }, { k: "tot", label: "Tot", type: "date", rij: 1 },
      { k: "precisie", label: "Hoe zeker zijn de data?", type: "select", opties: PRECISIE }, { k: "locatie", label: "Waar / route", ph: "Maasmechelen → Ayzac-Ost" },
      { k: "intro", label: "Inleiding", type: "textarea", ph: "Waarom deze reis, met wie, hoe begon het?" }, { k: "slot", label: "Afsluiter (optioneel)", type: "textarea" }],
    verwijder: id ? () => api(`${P(slug)}/verhalen/${id}`, { method: "DELETE" }) : null,
    extraHtml: id ? `<p class="zacht klein">Verwijderen haalt alleen het verhaal weg; de momenten blijven als losse momenten bestaan.</p>` : "",
    bijOpslaan: (w) => {
      if (!w.titel) throw new Error("Geef het verhaal een titel.");
      return api(id ? `${P(slug)}/verhalen/${id}` : `${P(slug)}/verhalen`, { method: id ? "PUT" : "POST", body: { ...w, van: naarDv(w.van, w.precisie), tot: naarDv(w.tot, w.precisie) } });
    },
  });
}

// ------------------------------------------------------------------ gedeeld vanuit de galerij (Android: Delen → Depot 79)
export async function deelView(m) {
  const cache = await caches.open("depot79-deel").catch(() => null);
  const sleutels = cache ? await cache.keys() : [];
  const bestanden = [];
  for (const k of sleutels) {
    const r = await cache.match(k); const blob = await r.blob();
    bestanden.push(new File([blob], decodeURIComponent(r.headers.get("X-Naam") || "gedeeld"), { type: blob.type, lastModified: Number(r.headers.get("X-Datum")) || Date.now() }));
  }
  const { voertuigen } = await api("/api/garage");
  const html = bestanden.length ? `
    <section class="kaart"><h2>${bestanden.length} bestand${bestanden.length > 1 ? "en" : ""} gedeeld</h2><p class="zacht">Bij welk voertuig hoort dit moment?</p>
      <div class="snel">${voertuigen.map(({ voertuig: v }) => `<button class="knop" data-kies="${e(v.slug)}">${e(v.naam)}<small>${e(v.volledige_naam)}</small></button>`).join("")}</div></section>`
    : `<div class="kaart leeg">${m?.query?.get("mislukt") ? "Delen lukte niet volledig. Open Depot 79 eens vanaf je beginscherm en probeer opnieuw, of gebruik + Moment." : "Niets gedeeld. Deel vanuit je galerij naar Depot 79, of gebruik + Moment bij een voertuig."}</div>`;
  const bind = (root) => root.querySelectorAll("[data-kies]").forEach((b) => b.onclick = async () => {
    const d = await api(P(b.dataset.kies));
    const r = await momentForm(d, { bestanden });
    if (r) { for (const k of sleutels) await cache.delete(k); location.hash = `#/v/${b.dataset.kies}/verhaal`; }
  });
  return { titel: "Moment delen", sub: "Uit je galerij", terug: "#/", html, bind };
}

// Kies voertuig, dan moment (snelknop op het startscherm)
export async function momentVanuitGarage(voertuigen) {
  const r = await formulier({ titel: "Moment bij welk voertuig?", opslaan: "Verder", velden: [{ k: "v", label: "Voertuig", type: "select", opties: voertuigen.map(({ voertuig: v }) => [v.slug, v.volledige_naam]) }] });
  if (!r) return null;
  const d = await api(P(r.v));
  const m = await momentForm(d);
  if (m) location.hash = `#/v/${r.v}/verhaal`;
  return m;
}
