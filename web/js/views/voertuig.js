// Voertuigbundel: Overzicht (hoe is het) · Wie is hij · Historiek · Onderhoud · Documenten · Problemen & meten
import { api, upload, e, nl, datum, badge, teller, formulier, toast, vandaag, LABEL } from "../ui.js";
import { herlaad } from "../app.js";
import { tekenTrend } from "../grafiek.js";
import { verhaalTab, momentForm } from "./verhaal.js";

const TABS = [["overzicht", "Overzicht"], ["wie", "Wie is hij"], ["historiek", "Historiek"], ["onderhoud", "Onderhoud"], ["documenten", "Documenten"], ["problemen", "Problemen & meten"], ["verhaal", "Verhaal"]];
const WERK_TYPES = [["onderhoud", "Onderhoud"], ["reparatie", "Reparatie"], ["vervanging", "Vervanging"], ["aanpassing", "Aanpassing"], ["controle", "Controle / meting"]];
const DOC_TYPES = [["aankoop", "Aankoop"], ["keuring", "Keuring"], ["verzekering", "Verzekering"], ["handleiding", "Handleiding"], ["schema", "Schema"], ["factuur", "Factuur"], ["foto", "Foto"], ["officieel", "Officieel document"], ["bulletin", "Officieel bulletin"], ["overig", "Overig"]];
const DOC_STATUS = [["digitaal", "Digitaal"], ["papier", "Op papier"], ["nog_te_digitaliseren", "Nog te digitaliseren"], ["verwijzing", "Alleen verwijzing"]];
const SYSTEMEN = ["motor", "brandstof", "lucht", "uitlaat", "koeling", "dsg", "4motion", "elektrisch", "onderstel", "remmen", "carrosserie", "comfort", "keuring", "opbouw", "gas", "water", "veiligheid", "seizoen", "trailer", "algemeen", "overig"].map((s) => [s, s]);

export async function voertuigView(slug, tab) {
  const d = await api(`/api/voertuig/${encodeURIComponent(slug)}`);
  const v = d.voertuig;
  if (!TABS.some(([k]) => k === tab)) tab = "overzicht";
  const telOpen = d.status.open_storingen.length;
  const tabs = `<nav class="tabs" aria-label="Onderdelen">${TABS.map(([k, l]) => `<a href="#/v/${e(slug)}/${k}" class="${k === tab ? "actief" : ""}" data-tab="${k}">${l}${k === "problemen" && telOpen ? ` <span class="tel">${telOpen}</span>` : ""}</a>`).join("")}</nav>`;
  const R = { overzicht, wie, historiek, onderhoud, documenten, problemen, verhaal: verhaalTab }[tab](d);
  return {
    titel: v.volledige_naam, sub: `${v.bouwjaar} · ${teller(v)}`, terug: "#/", behoudScroll: false,
    html: tabs + R.html,
    bind: (root) => { bindAlgemeen(root, d); R.bind?.(root); },
  };
}

// ------------------------------------------------------------------ gedeelde acties
function bindAlgemeen(root, d) {
  const slug = d.voertuig.slug;
  root.querySelectorAll("[data-actie]").forEach((el) => el.addEventListener("click", async (ev) => {
    ev.preventDefault();
    const a = el.dataset.actie, id = el.dataset.id;
    const acties = {
      teller: () => tellerForm(d), werk: () => werkForm(d, id), document: () => documentForm(d, id), onderdeel: () => onderdeelForm(d, id),
      onderhoud: () => onderhoudForm(d, id), uitgevoerd: () => uitgevoerdForm(d, id), beslissing: () => beslissingForm(d, id), storing: () => storingNieuw(d),
      notitie: () => notitieForm(d), moment: () => momentForm(d), prive: () => priveForm(d), identiteit: () => identiteitForm(d), handmatig: () => handmatigForm(d, el.dataset.preset),
      toonprive: () => { el.closest("[data-prive]").querySelectorAll("[data-geheim]").forEach((s) => { s.textContent = s.dataset.geheim || "niet ingevuld"; }); el.remove(); },
      filter: () => { root.querySelectorAll("[data-filter]").forEach((b) => b.classList.toggle("primair", b === el)); root.querySelectorAll("[data-soort]").forEach((li) => li.classList.toggle("verborgen", el.dataset.waarde !== "alle" && li.dataset.soort !== el.dataset.waarde)); },
    };
    const r = await acties[a]?.();
    if (r && a !== "filter" && a !== "toonprive") { toast("Opgeslagen"); herlaad(); }
  }));
  root.querySelector("[data-zoek]")?.addEventListener("input", (ev) => {
    const q = ev.target.value.toLowerCase();
    root.querySelectorAll("[data-zoektekst]").forEach((li) => li.classList.toggle("verborgen", !li.dataset.zoektekst.toLowerCase().includes(q)));
  });
}

// ------------------------------------------------------------------ Overzicht — hoe is het met hem?
function overzicht(d) {
  const v = d.voertuig, st = d.status, slug = v.slug;
  const oh = d.onderhoud.filter((o) => ["te_laat", "binnenkort", "ok"].includes(o.deadline.status)).slice(0, 3);
  const onb = d.onderhoud.filter((o) => o.deadline.status === "onbekend").length;
  const metingen = [...d.metingen].sort((a, z) => String(z.datum).localeCompare(String(a.datum)));
  const werken = sorteerWerken(d.werken).filter((w) => w.datum).slice(0, 3);
  const kern = v.kernwaarde ? d.metingen.filter((m) => m.preset === v.kernwaarde.preset).sort((a, z) => String(a.datum).localeCompare(String(z.datum))) : [];
  const presets = d.presets.filter((p) => p.status !== "handmatig");
  const html = `
  <div class="raster r2">
    <section class="kaart">
      <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
        <div><div class="zacht klein">${v.teller.eenheid === "uur" ? "Motoruren" : "Kilometerstand"}</div><div class="groot">${e(teller(v))}</div>
          <div class="zacht klein">${v.teller.datum ? `stand ${e(datum(v.teller.datum))}` : "nog niet ingevuld"}${v.teller.weergave ? " · exacte stand aanvullen" : ""}</div></div>
        ${badge(st.kleur, st.tekst)}</div>
      <div class="knoppen" style="margin-top:12px"><button class="knop klein" data-actie="teller">${v.teller.eenheid === "uur" ? "Uren bijwerken" : "Km bijwerken"}</button></div>
      ${(v.aandacht || []).map((a) => `<div class="melding">${e(a)}</div>`).join("")}
      ${v.kernwaarde ? `<hr style="border:0;border-top:1px solid var(--lijn);margin:14px 0">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div><div class="zacht klein">${e(v.kernwaarde.naam)}</div>
        <div class="groot">${kern.length ? `${nl(kern.at(-1).waarde)} ${e(kern.at(-1).eenheid)}` : "—"}</div><div class="zacht klein">${kern.length ? e(datum(kern.at(-1).datum)) : "nog niets genoteerd"}</div></div>
        <button class="knop primair" data-actie="handmatig" data-preset="${e(v.kernwaarde.preset)}">Noteer</button></div>
        ${kern.length > 1 ? `<canvas class="grafiek" style="height:160px" data-trend></canvas>` : ""}` : ""}
    </section>
    <section class="kaart">
      <h2>Open problemen</h2>
      ${st.open_storingen.length ? `<ul class="lijst">${st.open_storingen.map((s) => `<li class="tik" data-href="#/v/${e(slug)}/storing/${e(s.id)}">
        <div class="groei"><div><span class="code">${e(s.codes.join("/"))}</span> <b>${e(s.titel)}</b> ${badge(s.status)}</div>
        <div class="zacht klein" style="margin-top:4px">Volgende stap: ${e(s.volgende_stap || "—")}</div></div><span class="zacht">›</span></li>`).join("")}</ul>`
      : `<div class="leeg">Geen open problemen.</div>`}
    </section>
  </div>
  <div class="sectie"><h2>Snel</h2></div>
  <div class="snel">
    ${presets.map((p) => `<a class="knop log ${p.status === "actief" ? "" : "voorzien"}" href="#/v/${e(slug)}/log/${e(p.id)}">${e(p.naam)}<small>${e(LABEL[p.status])}</small></a>`).join("")}
    <button class="knop" data-actie="werk">+ Werk<small>historiek</small></button>
    <button class="knop" data-actie="document">+ Document<small>foto of bestand</small></button>
    <a class="knop" href="#/kosten?v=${e(slug)}">+ Factuur<small>privé</small></a>
    <button class="knop" data-actie="notitie">+ Notitie<small>bij voertuig</small></button>
    <button class="knop" data-actie="moment">+ Moment<small>foto of video</small></button>
  </div>
  <div class="raster r3" style="margin-top:18px">
    <section class="kaart"><h3>Komend onderhoud</h3>
      ${oh.length ? `<ul class="lijst">${oh.map((o) => `<li><div class="groei"><b>${e(o.naam)}</b><div class="klein zacht">${e(o.deadline.reden)}</div></div>${badge(o.deadline.status)}</li>`).join("")}</ul>` : `<div class="leeg klein">Nog geen deadline te berekenen.</div>`}
      ${onb ? `<p class="klein"><a href="#/v/${e(slug)}/onderhoud">${onb} items wachten op laatste uitvoering ›</a></p>` : ""}</section>
    <section class="kaart"><h3>Laatste metingen</h3>
      ${metingen.length ? `<ul class="lijst">${metingen.slice(0, 3).map((m) => `<li class="tik" data-href="#/v/${e(slug)}/meting/${e(m.id)}"><div class="groei"><b>${e(m.preset)}</b> <span class="zacht klein">${e(datum(m.datum))}</span>
        <div class="klein">${e(m.soort === "handmatig" ? `${nl(m.waarde)} ${m.eenheid}` : m.kort || m.conclusie || "")}</div></div></li>`).join("")}</ul>` : `<div class="leeg klein">Nog geen metingen.</div>`}</section>
    <section class="kaart"><h3>Laatste werken</h3>
      ${werken.length ? `<ul class="lijst">${werken.map((w) => `<li><div class="groei"><b>${e(w.titel)}</b><div class="zacht klein">${e(datum(w.datum))}${w.km ? ` · ${nl(w.km)} km` : ""}</div></div></li>`).join("")}</ul>` : `<div class="leeg klein">Nog geen gedateerde werken.</div>`}
      <p class="klein"><a href="#/v/${e(slug)}/historiek">Volledige historiek (${d.werken.length}) ›</a></p></section>
  </div>
  ${v.notities ? `<section class="kaart" style="margin-top:14px"><h3>Notities</h3><div style="white-space:pre-wrap">${e(v.notities)}</div></section>` : ""}`;
  return { html, bind: (root) => { const c = root.querySelector("[data-trend]"); if (c) tekenTrend(c, kern, v.kernwaarde.eenheid); } };
}

// ------------------------------------------------------------------ Wie is hij
function wie(d) {
  const v = d.voertuig;
  const html = `
  <div class="raster r2">
    <section class="kaart"><div class="sectie" style="margin-top:0"><h2>Identiteit</h2><button class="knop klein" data-actie="identiteit">Bewerken</button></div>
      <dl class="kv"><dt>Merk / model</dt><dd>${e(v.merk)} ${e(v.model)}</dd>${v.uitvoering ? `<dt>Uitvoering</dt><dd>${e(v.uitvoering)}</dd>` : ""}
      <dt>Bouwjaar</dt><dd>${e(v.bouwjaar)}</dd><dt>Brandstof</dt><dd>${e(v.brandstof)}</dd>
      ${(v.specs || []).map((s) => `<dt>${e(s.label)}</dt><dd>${e(s.waarde)} ${s.zeker ? "" : badge("onzeker", "te bevestigen")}</dd>`).join("")}
      ${v.rol ? `<dt>Rol</dt><dd>${e(v.rol)}</dd>` : ""}</dl></section>
    <section class="kaart" data-prive><div class="sectie" style="margin-top:0"><h2>Privé</h2><button class="knop klein" data-actie="prive">Bewerken</button></div>
      <p class="zacht klein">Alleen op de server, buiten de vault. Nooit in de AI-export.</p>
      <dl class="kv"><dt>VIN</dt><dd data-geheim="${e(d.prive.vin)}">${d.prive.vin ? "•••••••••••••" : "niet ingevuld"}</dd>
      <dt>Kenteken</dt><dd data-geheim="${e(d.prive.kenteken)}">${d.prive.kenteken ? "•-•••-•••" : "niet ingevuld"}</dd></dl>
      ${d.prive.vin || d.prive.kenteken ? `<button class="knop klein" data-actie="toonprive" style="margin-top:10px">Tonen</button>` : ""}</section>
  </div>
  ${(v.uitrusting || []).length ? `<section class="kaart" style="margin-top:14px"><h2>Uitrusting en aanpassingen</h2><ul class="lijst">${v.uitrusting.map((u) => `<li><div class="groei"><b>${e(u.naam)}</b>${u.notitie ? `<div class="zacht klein">${e(u.notitie)}</div>` : ""}</div>${u.zeker ? "" : badge("onzeker", "te bevestigen")}</li>`).join("")}</ul></section>` : ""}
  <div class="sectie"><h2>Onderdeelnummers</h2><button class="knop klein" data-actie="onderdeel">+ Onderdeel</button></div>
  ${d.onderdelen.length ? `<section class="kaart"><input type="search" placeholder="Zoek op naam of nummer…" data-zoek style="margin-bottom:8px">
    <ul class="lijst">${d.onderdelen.map((o) => `<li class="tik" data-actie="onderdeel" data-id="${e(o.id)}" data-zoektekst="${e([o.naam, o.oem, o.bosch, ...(o.vervang || [])].join(" "))}">
      <div class="groei"><b>${e(o.naam)}</b> <span class="zacht klein">${e(o.systeem)}</span>
      <div class="klein">${o.bosch ? `Bosch <b>${e(o.bosch)}</b>` : ""}${o.oem ? ` · OEM ${e(o.oem)}` : ""}${(o.vervang || []).length ? ` · vervangers ${e(o.vervang.join(", "))}` : ""}</div>
      ${o.notities ? `<div class="zacht klein">${e(o.notities)}</div>` : ""}<div class="zacht klein">Bron: ${e(o.bron)}</div></div>${badge(o.zekerheid)}</li>`).join("")}</ul></section>` : `<div class="kaart leeg">Nog geen onderdeelnummers.</div>`}
  <div class="sectie"><h2>Beslissingen</h2><button class="knop klein" data-actie="beslissing">+ Beslissing</button></div>
  <section class="kaart">${d.beslissingen.length ? `<ul class="lijst">${[...d.beslissingen].sort((a, z) => String(z.datum).localeCompare(String(a.datum))).map((b) => `<li class="tik" data-actie="beslissing" data-id="${e(b.id)}"><div class="groei"><b>${e(b.onderwerp)}</b>: ${e(b.keuze)}<div class="zacht klein">${e(datum(b.datum))}${b.reden ? ` · ${e(b.reden)}` : ""}</div></div></li>`).join("")}</ul>` : `<div class="leeg">Nog geen beslissingen.</div>`}</section>
  ${d.vault_notities ? `<div class="sectie"><h2>Uit de vault (Notities.md)</h2></div><section class="kaart"><div style="white-space:pre-wrap" class="klein">${e(d.vault_notities)}</div></section>` : ""}`;
  return { html };
}

// ------------------------------------------------------------------ Historiek
function sorteerWerken(w) { return [...w].sort((a, z) => (z.datum ? 1 : 0) - (a.datum ? 1 : 0) || String(z.datum || "").localeCompare(String(a.datum || "")) || String(a.titel).localeCompare(String(z.titel))); }
function historiek(d) {
  const slug = d.voertuig.slug;
  const items = [
    ...d.werken.map((w) => ({ soort: w.type, datum: w.datum, html: werkItem(w, d) })),
    ...d.metingen.map((m) => ({ soort: "meting", datum: m.datum, html: `<li class="tik" data-soort="meting" data-href="#/v/${e(slug)}/meting/${e(m.id)}"><div class="groei"><span class="zacht klein">${e(datum(m.datum))} · meting</span><div><b>${e(m.preset)}</b> ${e(m.soort === "handmatig" ? `${nl(m.waarde)} ${m.eenheid}` : m.kort || "")}</div></div></li>` })),
    ...d.beslissingen.map((b) => ({ soort: "beslissing", datum: b.datum, html: `<li data-soort="beslissing"><div class="groei"><span class="zacht klein">${e(datum(b.datum))} · beslissing</span><div><b>${e(b.onderwerp)}</b>: ${e(b.keuze)}</div></div></li>` })),
  ];
  const gedateerd = items.filter((i) => i.datum).sort((a, z) => String(z.datum).localeCompare(String(a.datum)));
  const ongedateerd = items.filter((i) => !i.datum);
  const soorten = ["alle", ...new Set(items.map((i) => i.soort))];
  const zonder = d.werken.filter((w) => !(w.factuur_ids || []).length && w.type !== "controle").length;
  const html = `
  <div class="sectie" style="margin-top:0"><div class="knoppen">${soorten.map((s) => `<button class="knop klein ${s === "alle" ? "primair" : ""}" data-actie="filter" data-filter data-waarde="${e(s)}">${e(s === "alle" ? "Alles" : s)}</button>`).join("")}</div>
    <div class="knoppen"><button class="knop primair" data-actie="werk">+ Werk</button><a class="knop" href="#/kosten?v=${e(slug)}">+ Factuur</a></div></div>
  ${zonder ? `<div class="melding info">${zonder} werken hebben nog geen factuur. Dat mag: voeg ze later toe, één factuur kan meerdere werken dekken.</div>` : ""}
  <section class="kaart"><ul class="lijst tl">${gedateerd.map((i) => i.html).join("") || ""}</ul>
  ${ongedateerd.length ? `<h3 style="margin-top:16px">Zonder datum <span class="zacht klein">(laatste 2 jaar — datum aanvullen)</span></h3><ul class="lijst">${ongedateerd.map((i) => i.html).join("")}</ul>` : ""}
  ${!items.length ? `<div class="leeg">Nog geen historiek.</div>` : ""}</section>`;
  return { html };
}
function werkItem(w, d) {
  const fact = (w.factuur_ids || []).length;
  return `<li class="tik" data-actie="werk" data-id="${e(w.id)}" data-soort="${e(w.type)}"><div class="groei">
    <span class="zacht klein">${w.datum ? e(datum(w.datum)) : e(w.periode || "datum onbekend")}${w.km ? ` · ${nl(w.km)} km` : ""} · ${e(w.type)}${w.systeem ? ` · ${e(w.systeem)}` : ""}</span>
    <div><b>${e(w.titel)}</b></div>${w.beschrijving ? `<div class="klein">${e(w.beschrijving)}</div>` : ""}
    ${w.resultaat ? `<div class="klein zacht">Resultaat: ${e(w.resultaat)}</div>` : ""}${w.uitvoerder ? `<div class="klein zacht">Door: ${e(w.uitvoerder)}</div>` : ""}
    ${(w.onderdelen || []).length ? `<div class="klein zacht">Onderdelen: ${e(w.onderdelen.map((id) => d.onderdelen.find((o) => o.id === id)?.naam || id).join(", "))}</div>` : ""}</div>
    ${w.type === "controle" ? "" : fact ? badge("groen", "factuur") : badge("grijs", "factuur ontbreekt")}</li>`;
}

// ------------------------------------------------------------------ Onderhoud
function onderhoud(d) {
  const v = d.voertuig, eh = v.teller.eenheid;
  const html = `
  <div class="sectie" style="margin-top:0"><p class="zacht klein" style="margin:0;max-width:640px">Deadlines op ${eh === "uur" ? "motoruren" : "km"} én datum. Waarden met ${badge("onzeker", "te bevestigen")} zijn gangbare intervallen: vervang ze door de officiële bron. Fabriek en praktijk staan naast elkaar; jij kiest.</p>
    <button class="knop primair" data-actie="onderhoud">+ Item</button></div>
  <section class="kaart"><ul class="lijst">${d.onderhoud.map((o) => {
    const dl = o.deadline;
    const iv = [o.interval_km && `${nl(o.interval_km)} km`, o.interval_uren && `${o.interval_uren} u`, o.interval_maanden && `${o.interval_maanden} mnd`].filter(Boolean).join(" of ");
    const laatst = [o.laatste_datum && datum(o.laatste_datum), o.laatste_km && `${nl(o.laatste_km)} km`, o.laatste_uren && `${o.laatste_uren} u`].filter(Boolean).join(" · ");
    const volg = [dl.volgende_datum && datum(dl.volgende_datum), dl.volgende_km && `${nl(dl.volgende_km)} km`, dl.volgende_uren && `${dl.volgende_uren} u`].filter(Boolean).join(" · ");
    return `<li data-onderhoud="${e(o.id)}"><div class="groei"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b>${e(o.naam)}</b> ${badge(dl.status)} ${o.bron_status === "bevestigd" ? "" : badge("onzeker", "te bevestigen")}</div>
      <div class="klein">Interval: ${e(iv || "—")} · Laatst: ${e(laatst || "onbekend")}${volg ? ` · <b>Volgende: ${e(volg)}</b>` : ""}</div>
      <div class="klein zacht">${e(dl.reden)}</div>
      ${o.praktijkadvies ? `<div class="klein">Praktijk: ${e(o.praktijkadvies)}</div>` : ""}${o.notities ? `<div class="klein zacht">${e(o.notities)}</div>` : ""}
      <div class="klein zacht">Bron: ${e(o.bron)}</div></div>
      <div class="knoppen" style="flex-direction:column"><button class="knop klein primair" data-actie="uitgevoerd" data-id="${e(o.id)}">Uitgevoerd</button><button class="knop klein" data-actie="onderhoud" data-id="${e(o.id)}">Bewerk</button></div></li>`;
  }).join("")}</ul></section>`;
  return { html };
}

// ------------------------------------------------------------------ Documenten
function documenten(d) {
  const types = ["alle", ...new Set(d.documenten.map((x) => x.type))];
  const html = `
  <div class="sectie" style="margin-top:0"><div class="knoppen">${types.map((s) => `<button class="knop klein ${s === "alle" ? "primair" : ""}" data-actie="filter" data-filter data-waarde="${e(s)}">${e(s === "alle" ? "Alles" : (DOC_TYPES.find(([k]) => k === s)?.[1] || s))}</button>`).join("")}</div>
    <button class="knop primair" data-actie="document">+ Document</button></div>
  <div class="melding info">Niets blokkeert: een document mag op papier blijven, alleen een verwijzing zijn of "nog te digitaliseren". Bestanden blijven privé op de server; de AI-export ziet alleen titel, type en status.</div>
  <section class="kaart">${d.documenten.length ? `<ul class="lijst">${d.documenten.map((x) => `<li data-soort="${e(x.type)}"><div class="groei tik" data-actie="document" data-id="${e(x.id)}">
    <b>${e(x.titel)}</b><div class="zacht klein">${e(DOC_TYPES.find(([k]) => k === x.type)?.[1] || x.type)}${x.datum ? ` · ${e(datum(x.datum))}` : ""}${x.locatie ? ` · ${e(x.locatie)}` : ""}</div>
    ${x.notities ? `<div class="klein">${e(x.notities)}</div>` : ""}</div>
    <div class="knoppen" style="flex-direction:column;align-items:flex-end">${badge(x.status)}${x.bestand ? `<a class="knop klein" href="/api/bestand/${encodeURIComponent(x.bestand)}" target="_blank" rel="noopener">Openen</a>` : ""}</div></li>`).join("")}</ul>` : `<div class="leeg">Nog geen documenten.</div>`}</section>`;
  return { html };
}

// ------------------------------------------------------------------ Problemen & meten
function problemen(d) {
  const slug = d.voertuig.slug;
  const st = [...d.storingen].sort((a, z) => (["opgelost"].includes(a.status) ? 1 : 0) - (["opgelost"].includes(z.status) ? 1 : 0));
  const metingen = [...d.metingen].sort((a, z) => String(z.datum).localeCompare(String(a.datum)));
  const html = `
  <div class="sectie" style="margin-top:0"><h2>Storingendossiers</h2><button class="knop" data-actie="storing">+ Dossier</button></div>
  <section class="kaart">${st.length ? `<ul class="lijst">${st.map((s) => `<li class="tik" data-href="#/v/${e(slug)}/storing/${e(s.id)}"><div class="groei">
    <div>${s.codes.map((c) => `<span class="code">${e(c)}</span>`).join(" ")} <b>${e(s.titel)}</b> ${badge(s.status)}</div>
    <div class="klein zacht" style="margin-top:4px">${e(s.volgende_stap || s.klacht || "")}</div></div><span class="zacht">›</span></li>`).join("")}</ul>` : `<div class="leeg">Geen storingen. Mooi zo.</div>`}</section>
  <div class="sectie"><h2>Log-knoppen</h2></div>
  ${d.presets.length ? `<div class="snel">${d.presets.map((p) => p.status === "handmatig"
      ? `<button class="knop log" data-actie="handmatig" data-preset="${e(p.id)}">${e(p.naam)}<small>noteren</small></button>`
      : `<a class="knop log ${p.status === "actief" ? "" : "voorzien"}" href="#/v/${e(slug)}/log/${e(p.id)}">${e(p.naam)}<small>${e(LABEL[p.status])}</small></a>`).join("")}</div>`
    : `<div class="kaart leeg">Geen log-presets voor dit voertuig.</div>`}
  <div class="sectie"><h2>Metingen</h2></div>
  <section class="kaart">${metingen.length ? `<ul class="lijst">${metingen.map((m) => `<li class="tik" data-href="#/v/${e(slug)}/meting/${e(m.id)}"><div class="groei">
    <b>${e(m.preset)}</b> <span class="zacht klein">${e(datum(m.datum))} · ${e(m.soort === "csv" ? m.bron : m.soort)}</span>
    <div class="klein">${e(m.soort === "handmatig" ? `${nl(m.waarde)} ${m.eenheid}${m.notitie ? ` — ${m.notitie}` : ""}` : m.kort || m.conclusie || "")}</div></div>
    ${m.afwijkingen?.length ? badge("hoog", `${m.afwijkingen.length} afwijking${m.afwijkingen.length > 1 ? "en" : ""}`) : m.soort === "csv" ? badge("ok", "geen afwijking") : ""}</li>`).join("")}</ul>` : `<div class="leeg">Nog geen metingen.</div>`}</section>`;
  return { html };
}

// ------------------------------------------------------------------ formulieren
const P = (slug) => `/api/voertuig/${encodeURIComponent(slug)}`;
export const getal = (s) => { if (s === "" || s === null || s === undefined) return null; const t = String(s).trim().replace(/\s/g, ""); return /^-?\d+\.\d{1,2}$/.test(t) ? Number(t) : Number(t.replace(/\./g, "").replace(",", ".")); };

function tellerForm(d) {
  const t = d.voertuig.teller, uur = t.eenheid === "uur";
  return formulier({ titel: uur ? "Motoruren bijwerken" : "Kilometerstand bijwerken", waarden: { waarde: t.waarde ?? "", exact: t.exact !== false || !t.weergave },
    velden: [{ k: "waarde", label: uur ? "Motoruren" : "Kilometerstand", type: "number", hulp: t.weergave ? `Nu: ${t.weergave} ${t.eenheid}` : "" }, { k: "exact", label: "Exacte stand (afgelezen)", type: "check" }],
    bijOpslaan: (w) => api(P(d.voertuig.slug), { method: "PUT", body: { teller: { waarde: w.waarde, exact: w.exact, weergave: w.exact ? "" : t.weergave } } }) });
}
function werkForm(d, id) {
  const w = d.werken.find((x) => x.id === id) || { type: "reparatie", datum: vandaag(), km: d.voertuig.teller.eenheid === "km" ? d.voertuig.teller.waarde ?? "" : "" };
  return formulier({ titel: id ? "Werk bewerken" : "Werk toevoegen", waarden: { ...w, onderdelen: (w.onderdelen || []).join(",") },
    velden: [{ k: "titel", label: "Wat is er gedaan?" }, { k: "type", label: "Type", type: "select", opties: WERK_TYPES, rij: 1 }, { k: "systeem", label: "Systeem", type: "select", opties: [["", "—"], ...SYSTEMEN], rij: 1 },
      { k: "datum", label: "Datum", type: "date", rij: 1, hulp: "Leeg laten als onbekend" }, { k: "km", label: d.voertuig.teller.eenheid === "uur" ? "Motoruren" : "Kilometerstand", type: "number", rij: 1 },
      { k: "periode", label: "Periode (als datum onbekend)", ph: "bv. voorjaar 2025" }, { k: "uitvoerder", label: "Uitvoerder", ph: "Sven, garage …" },
      { k: "beschrijving", label: "Beschrijving", type: "textarea" }, { k: "resultaat", label: "Resultaat", type: "textarea" }, { k: "volgende_actie", label: "Volgende actie" },
      ...(d.onderdelen.length ? [{ k: "onderdelen", label: "Onderdelen (uit bibliotheek)", type: "html", html: `<div class="veld"><label>Onderdelen (uit bibliotheek)</label>${d.onderdelen.map((o) => `<label class="check"><input type="checkbox" name="od" value="${e(o.id)}" ${(w.onderdelen || []).includes(o.id) ? "checked" : ""}> ${e(o.naam)}</label>`).join("")}</div>` }] : [])],
    verwijder: id ? () => api(`${P(d.voertuig.slug)}/werken/${id}`, { method: "DELETE" }) : null,
    bijOpslaan: (x, form) => {
      if (!x.titel) throw new Error("Vul in wat er gedaan is.");
      const body = { ...x, km: getal(x.km), onderdelen: [...form.querySelectorAll("[name=od]:checked")].map((c) => c.value) };
      if (body.datum) body.periode = "";
      return api(id ? `${P(d.voertuig.slug)}/werken/${id}` : `${P(d.voertuig.slug)}/werken`, { method: id ? "PUT" : "POST", body });
    } });
}
function documentForm(d, id) {
  const x = d.documenten.find((y) => y.id === id) || { status: "digitaal", type: "overig", datum: vandaag() };
  return formulier({ titel: id ? "Document bewerken" : "Document toevoegen", waarden: x,
    velden: [{ k: "titel", label: "Titel" }, { k: "type", label: "Type", type: "select", opties: DOC_TYPES, rij: 1 }, { k: "status", label: "Status", type: "select", opties: DOC_STATUS, rij: 1 },
      { k: "bestand", label: "Bestand of foto", type: "bestand", accept: "image/*,application/pdf", hulp: "Op iPad/gsm kan je meteen een foto nemen van een papieren document." },
      { k: "datum", label: "Datum", type: "date", rij: 1 }, { k: "locatie", label: "Waar ligt het origineel?", ph: "map in de kast, mail, erWin…", rij: 1 }, { k: "notities", label: "Notities", type: "textarea" }],
    verwijder: id ? () => api(`${P(d.voertuig.slug)}/documenten/${id}`, { method: "DELETE" }) : null,
    bijOpslaan: async (w) => {
      if (!w.titel) throw new Error("Geef het document een titel.");
      const body = { ...w }; delete body.bestand;
      if (w.bestand) { body.bestand = (await upload(d.voertuig.slug, w.bestand)).ref; if (body.status !== "verwijzing") body.status = "digitaal"; }
      return api(id ? `${P(d.voertuig.slug)}/documenten/${id}` : `${P(d.voertuig.slug)}/documenten`, { method: id ? "PUT" : "POST", body });
    } });
}
function onderdeelForm(d, id) {
  const o = d.onderdelen.find((y) => y.id === id) || { zekerheid: "waarschijnlijk" };
  return formulier({ titel: id ? "Onderdeel bewerken" : "Onderdeel toevoegen", waarden: { ...o, vervang: (o.vervang || []).join(", ") },
    velden: [{ k: "naam", label: "Naam" }, { k: "systeem", label: "Systeem", type: "select", opties: [["", "—"], ...SYSTEMEN], rij: 1 }, { k: "zekerheid", label: "Zekerheid", type: "select", opties: [["bevestigd", "Bevestigd"], ["waarschijnlijk", "Waarschijnlijk"], ["onzeker", "Onzeker"]], rij: 1 },
      { k: "oem", label: "OEM-nummer", rij: 1 }, { k: "bosch", label: "Bosch-nummer", rij: 1 }, { k: "vervang", label: "Vervangnummers (komma's)" }, { k: "bron", label: "Bron" }, { k: "notities", label: "Notities", type: "textarea" }],
    verwijder: id ? () => api(`${P(d.voertuig.slug)}/onderdelen/${id}`, { method: "DELETE" }) : null,
    bijOpslaan: (w) => { if (!w.naam) throw new Error("Naam ontbreekt."); return api(id ? `${P(d.voertuig.slug)}/onderdelen/${id}` : `${P(d.voertuig.slug)}/onderdelen`, { method: id ? "PUT" : "POST", body: w }); } });
}
function onderhoudForm(d, id) {
  const o = d.onderhoud.find((y) => y.id === id) || { actief: true, waarschuw_km: 2000, waarschuw_dagen: 30, bron_status: "te bevestigen" };
  const uur = d.voertuig.teller.eenheid === "uur";
  return formulier({ titel: id ? "Onderhoudsitem" : "Onderhoudsitem toevoegen", waarden: o,
    velden: [{ k: "naam", label: "Item" }, { k: "systeem", label: "Systeem", type: "select", opties: [["", "—"], ...SYSTEMEN] },
      uur ? { k: "interval_uren", label: "Interval motoruren", type: "number", rij: 1 } : { k: "interval_km", label: "Interval km", type: "number", rij: 1 }, { k: "interval_maanden", label: "Interval maanden", type: "number", rij: 1 },
      { k: "laatste_datum", label: "Laatst uitgevoerd op", type: "date", rij: 1 }, uur ? { k: "laatste_uren", label: "bij motoruren", type: "number", rij: 1 } : { k: "laatste_km", label: "bij km-stand", type: "number", rij: 1 },
      { k: "vaste_datum", label: "Vaste volgende datum (overschrijft berekening)", type: "date", hulp: "Bv. datum op het keuringsbewijs" },
      { k: "waarschuw_dagen", label: "Waarschuw dagen vooraf", type: "number", rij: 1 }, { k: "waarschuw_km", label: "Waarschuw km vooraf", type: "number", rij: 1 },
      { k: "bron", label: "Bron van het interval" }, { k: "bron_status", label: "Bron", type: "select", opties: [["te bevestigen", "Te bevestigen"], ["bevestigd", "Bevestigd (officieel)"]] },
      { k: "praktijkadvies", label: "Praktijkadvies (als het afwijkt van fabriek)", type: "textarea" }, { k: "notities", label: "Notities", type: "textarea" }, { k: "actief", label: "Actief", type: "check" }],
    verwijder: id ? () => api(`${P(d.voertuig.slug)}/onderhoud/${id}`, { method: "DELETE" }) : null,
    bijOpslaan: (w) => {
      if (!w.naam) throw new Error("Naam ontbreekt.");
      const body = { ...w }; for (const k of ["interval_km", "interval_maanden", "interval_uren", "laatste_km", "laatste_uren", "waarschuw_km", "waarschuw_dagen"]) if (k in body) body[k] = getal(body[k]);
      return api(id ? `${P(d.voertuig.slug)}/onderhoud/${id}` : `${P(d.voertuig.slug)}/onderhoud`, { method: id ? "PUT" : "POST", body });
    } });
}
function uitgevoerdForm(d, id) {
  const o = d.onderhoud.find((y) => y.id === id), t = d.voertuig.teller, uur = t.eenheid === "uur";
  return formulier({ titel: `Uitgevoerd: ${o.naam}`, opslaan: "Vastleggen", waarden: { datum: vandaag(), km: !uur && t.exact !== false ? t.waarde ?? "" : "", uren: uur ? t.waarde ?? "" : "" },
    velden: [{ k: "datum", label: "Datum", type: "date", rij: 1 }, uur ? { k: "uren", label: "Motoruren", type: "number", rij: 1 } : { k: "km", label: "Kilometerstand", type: "number", rij: 1, hulp: t.weergave ? `Ongeveer ${t.weergave}` : "" },
      { k: "uitvoerder", label: "Uitvoerder" }, { k: "notitie", label: "Notitie", type: "textarea" }],
    extraHtml: `<p class="zacht klein">Wordt ook een werk in de historiek. Factuur kan je later koppelen.</p>`,
    bijOpslaan: (w) => api(`${P(d.voertuig.slug)}/onderhoud/${id}/uitgevoerd`, { method: "POST", body: { ...w, km: getal(w.km), uren: getal(w.uren) } }) });
}
function beslissingForm(d, id) {
  const b = d.beslissingen.find((y) => y.id === id) || { datum: vandaag() };
  return formulier({ titel: id ? "Beslissing" : "Beslissing vastleggen", waarden: b,
    velden: [{ k: "datum", label: "Datum", type: "date" }, { k: "onderwerp", label: "Onderwerp" }, { k: "keuze", label: "Keuze" }, { k: "reden", label: "Reden", type: "textarea" }, { k: "alternatieven", label: "Alternatieven" }, { k: "vervolg", label: "Vervolg" }],
    verwijder: id ? () => api(`${P(d.voertuig.slug)}/beslissingen/${id}`, { method: "DELETE" }) : null,
    bijOpslaan: (w) => { if (!w.onderwerp || !w.keuze) throw new Error("Onderwerp en keuze zijn nodig."); return api(id ? `${P(d.voertuig.slug)}/beslissingen/${id}` : `${P(d.voertuig.slug)}/beslissingen`, { method: id ? "PUT" : "POST", body: w }); } });
}
function storingNieuw(d) {
  return formulier({ titel: "Nieuw storingendossier", waarden: { status: "open", eerste: vandaag() },
    velden: [{ k: "titel", label: "Titel", ph: "bv. Hapering bij koude start" }, { k: "codes", label: "Foutcodes (komma's)", ph: "P0088, P0299" }, { k: "klacht", label: "Klacht", type: "textarea" },
      { k: "omstandigheden", label: "Omstandigheden", type: "textarea" }, { k: "eerste", label: "Eerste waarneming", type: "date" }],
    bijOpslaan: async (w) => {
      if (!w.titel) throw new Error("Titel ontbreekt.");
      const s = await api(`${P(d.voertuig.slug)}/storingen`, { method: "POST", body: { ...w, codes: w.codes.toUpperCase(), status: "open", hypothesen: [], checklist: [], logboek: [{ datum: vandaag(), tekst: "Dossier aangemaakt." }] } });
      location.hash = `#/v/${d.voertuig.slug}/storing/${s.id}`; return false;
    } });
}
function notitieForm(d) {
  return formulier({ titel: "Notitie bij voertuig", velden: [{ k: "tekst", label: "Notitie", type: "textarea" }],
    bijOpslaan: (w) => { if (!w.tekst) throw new Error("Lege notitie."); const n = `${vandaag()}: ${w.tekst}`; return api(P(d.voertuig.slug), { method: "PUT", body: { notities: d.voertuig.notities ? `${d.voertuig.notities}\n${n}` : n } }); } });
}
function priveForm(d) {
  return formulier({ titel: "Privégegevens", waarden: d.prive, extraHtml: `<p class="zacht klein">Opgeslagen buiten de vault. Komen nooit in de AI-export; als ze toch in een vrije notitie staan, worden ze daar weggefilterd.</p>`,
    velden: [{ k: "vin", label: "VIN / chassisnummer" }, { k: "kenteken", label: "Kenteken" }],
    bijOpslaan: (w) => api(`${P(d.voertuig.slug)}/prive`, { method: "PUT", body: w }) });
}
function identiteitForm(d) {
  const v = d.voertuig;
  const specsTekst = (v.specs || []).map((s) => `${s.label}: ${s.waarde}${s.zeker ? "" : " (?)"}`).join("\n");
  const uitTekst = (v.uitrusting || []).map((u) => `${u.naam}${u.notitie ? ` — ${u.notitie}` : ""}${u.zeker ? "" : " (?)"}`).join("\n");
  return formulier({ titel: "Identiteit bewerken", waarden: { ...v, specs: specsTekst, uitrusting: uitTekst, aandacht: (v.aandacht || []).join("\n") },
    velden: [{ k: "volledige_naam", label: "Naam in de garage" }, { k: "naam", label: "Korte naam", rij: 1 }, { k: "bouwjaar", label: "Bouwjaar", type: "number", rij: 1 },
      { k: "merk", label: "Merk", rij: 1 }, { k: "model", label: "Model", rij: 1 }, { k: "uitvoering", label: "Uitvoering", rij: 1 }, { k: "brandstof", label: "Brandstof", rij: 1 },
      { k: "rol", label: "Rol", type: "textarea" }, { k: "specs", label: "Specificaties (één per regel: label: waarde, '(?)' = te bevestigen)", type: "textarea" },
      { k: "uitrusting", label: "Uitrusting (één per regel: naam — notitie, '(?)' = te bevestigen)", type: "textarea" }, { k: "aandacht", label: "Aandachtspunten (één per regel)", type: "textarea" },
      { k: "foto", label: "Foto voor de garage", type: "bestand", accept: "image/*" }],
    bijOpslaan: async (w) => {
      const onz = (s) => /\(\?\)\s*$/.test(s), schoonS = (s) => s.replace(/\s*\(\?\)\s*$/, "");
      const body = { volledige_naam: w.volledige_naam, naam: w.naam, bouwjaar: getal(w.bouwjaar), merk: w.merk, model: w.model, uitvoering: w.uitvoering, brandstof: w.brandstof, rol: w.rol,
        specs: w.specs.split("\n").map((r) => r.trim()).filter(Boolean).map((r) => { const i = r.indexOf(":"); return { label: i > 0 ? r.slice(0, i).trim() : r, waarde: schoonS(i > 0 ? r.slice(i + 1).trim() : ""), zeker: !onz(r) }; }),
        uitrusting: w.uitrusting.split("\n").map((r) => r.trim()).filter(Boolean).map((r) => { const [n, ...rest] = schoonS(r).split(" — "); return { naam: n.trim(), notitie: rest.join(" — ").trim(), zeker: !onz(r) }; }),
        aandacht: w.aandacht.split("\n").map((r) => r.trim()).filter(Boolean) };
      if (w.foto) body.foto = (await upload(v.slug, w.foto)).ref;
      return api(P(v.slug), { method: "PUT", body });
    } });
}
export function handmatigForm(d, presetId) {
  const p = d.presets.find((x) => x.id === presetId) || { id: presetId, naam: presetId, eenheid: "" };
  return formulier({ titel: p.naam, waarden: { datum: vandaag() }, extraHtml: p.instructie ? `<p class="zacht klein">${e(p.instructie)}</p>` : "",
    velden: [{ k: "waarde", label: `Waarde (${p.eenheid || ""})`, type: "number", rij: 1 }, { k: "datum", label: "Datum", type: "date", rij: 1 }, { k: "notitie", label: "Notitie", ph: "bv. na snelladen, 4 °C buiten" }],
    bijOpslaan: (w) => { if (w.waarde === "") throw new Error("Vul een waarde in."); return api(`${P(d.voertuig.slug)}/metingen`, { method: "POST", body: { preset: p.id, soort: "handmatig", datum: w.datum, waarde: getal(w.waarde), eenheid: p.eenheid, notitie: w.notitie } }); } });
}
