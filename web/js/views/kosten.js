// Facturen (privé) en kostenoverzicht. Eén factuur kan meerdere werken dekken; bedrag per werk is optioneel.
import { api, upload, e, euro, datum, badge, formulier, toast, vandaag } from "../ui.js";
import { herlaad } from "../app.js";
import { getal } from "./voertuig.js";

export async function kostenView(m) {
  const [{ voertuigen }, facturen, kosten] = await Promise.all([api("/api/garage"), api("/api/facturen"), api("/api/kosten")]);
  const gekozen = m.query.get("v") || "";
  const naam = Object.fromEntries(voertuigen.map((v) => [v.voertuig.slug, v.voertuig.naam]));
  const lijst = facturen.filter((f) => !gekozen || f.voertuig === gekozen).sort((a, z) => String(z.datum).localeCompare(String(a.datum)));
  const per = kosten.per_voertuig;
  const html = `
  <div class="melding info">Facturen zijn <b>privé</b>: ze staan buiten de vault en komen nooit in de AI-export. Kosten tellen alleen ingevoerde facturen; werken zonder factuur zijn "kost onbekend", nooit € 0.</div>
  <div class="sectie" style="margin-top:6px"><div class="knoppen"><a class="knop klein ${!gekozen ? "primair" : ""}" href="#/kosten">Alle</a>${voertuigen.map(({ voertuig: v }) => `<a class="knop klein ${gekozen === v.slug ? "primair" : ""}" href="#/kosten?v=${e(v.slug)}">${e(v.naam)}</a>`).join("")}</div>
    <button class="knop primair" data-nieuw>+ Factuur</button></div>
  <div class="raster r3">${voertuigen.filter(({ voertuig: v }) => !gekozen || v.slug === gekozen).map(({ voertuig: v }) => {
    const k = per[v.slug];
    return `<section class="kaart"><h3>${e(v.volledige_naam)}</h3><div class="groot">${k ? euro(k.totaal) : "—"}</div>
      <div class="zacht klein">${kosten.werken_zonder_factuur[v.slug] || 0} werken met kost onbekend</div>
      ${k ? `<table style="margin-top:8px"><tbody>${Object.entries(k.per_jaar).sort().reverse().map(([j, x]) => `<tr><td>${e(j)}</td><td class="num">${euro(x)}</td></tr>`).join("")}</tbody></table>
        <details style="margin-top:6px"><summary class="klein">Per systeem</summary><table><tbody>${Object.entries(k.per_systeem).sort((a, z) => z[1] - a[1]).map(([s, x]) => `<tr><td>${e(s)}</td><td class="num">${euro(x)}</td></tr>`).join("")}</tbody></table></details>` : ""}</section>`;
  }).join("")}</div>
  <div class="sectie"><h2>Facturen</h2></div>
  <section class="kaart">${lijst.length ? `<ul class="lijst">${lijst.map((f) => `<li class="tik" data-f="${e(f.id)}"><div class="groei"><b>${e(f.leverancier || "Factuur")}</b> <span class="zacht klein">${e(datum(f.datum))} · ${e(naam[f.voertuig] || f.voertuig)}${f.nummer ? ` · nr ${e(f.nummer)}` : ""}</span>
    <div class="klein">${(f.regels || []).length} werk${(f.regels || []).length === 1 ? "" : "en"}${f.notities ? ` · ${e(f.notities)}` : ""}</div></div>
    <div style="text-align:right"><div class="vet">${euro(f.totaal)}</div>${f.bestand ? `<a class="klein" href="/api/bestand/${encodeURIComponent(f.bestand)}" target="_blank" rel="noopener">bestand</a>` : badge("grijs", "geen bestand")}</div></li>`).join("")}</ul>` : `<div class="leeg">Nog geen facturen. Voeg ze toe wanneer het past.</div>`}</section>`;

  const bind = (root) => {
    root.querySelector("[data-nieuw]").onclick = async () => {
      let slug = gekozen;
      if (!slug) { const r = await formulier({ titel: "Factuur voor welk voertuig?", opslaan: "Verder", velden: [{ k: "v", label: "Voertuig", type: "select", opties: voertuigen.map(({ voertuig: v }) => [v.slug, v.volledige_naam]) }] }); if (!r) return; slug = r.v; }
      if (await factuurForm(slug)) { toast("Factuur opgeslagen"); herlaad(); }
    };
    root.querySelectorAll("[data-f]").forEach((li) => li.addEventListener("click", async (ev) => {
      if (ev.target.closest("a")) return;
      const f = facturen.find((x) => x.id === li.dataset.f);
      const r = await factuurForm(f.voertuig, f); if (r) { toast(r.verwijderd ? "Verwijderd" : "Opgeslagen"); herlaad(); }
    }));
  };
  return { titel: "Facturen en kosten", sub: gekozen ? naam[gekozen] : "Hele garage", html, bind };
}

async function factuurForm(slug, f = null) {
  const d = await api(`/api/voertuig/${encodeURIComponent(slug)}`);
  const regels = Object.fromEntries((f?.regels || []).map((r) => [r.werk_id, r.bedrag]));
  const werken = [...d.werken].sort((a, z) => (z.datum ? 1 : 0) - (a.datum ? 1 : 0) || String(z.datum || "").localeCompare(String(a.datum || "")));
  const werkHtml = `<div class="veld"><label>Welke werken dekt deze factuur?</label><span class="hulp">Vink alle werken aan. Bedrag per werk is optioneel: alleen het totaal mag ook.</span>
    <div style="max-height:320px;overflow:auto;border:1px solid var(--lijn);border-radius:12px;padding:4px 10px">${werken.map((w) => `<div style="display:flex;gap:10px;align-items:center;border-bottom:1px solid var(--lijn);padding:4px 0">
      <label class="check" style="flex:1"><input type="checkbox" name="w" value="${e(w.id)}" ${w.id in regels ? "checked" : ""}> <span>${e(w.titel)} <span class="zacht klein">${e(w.datum ? datum(w.datum) : w.periode || "")}</span></span></label>
      <input type="text" inputmode="decimal" name="b-${e(w.id)}" value="${e(regels[w.id] ?? "")}" placeholder="€ optioneel" style="width:120px" aria-label="Bedrag"></div>`).join("") || `<p class="zacht">Nog geen werken: voeg eerst werken toe in de historiek.</p>`}</div></div>`;
  return formulier({ titel: f ? "Factuur bewerken" : `Factuur — ${d.voertuig.volledige_naam}`, waarden: f || { datum: vandaag() },
    velden: [{ k: "datum", label: "Datum", type: "date", rij: 1 }, { k: "totaal", label: "Totaal (€, incl. btw)", type: "number", rij: 1 }, { k: "leverancier", label: "Leverancier / garage", rij: 1 }, { k: "nummer", label: "Factuurnummer", rij: 1 },
      { k: "bestand", label: "Factuur (pdf of foto)", type: "bestand", accept: "image/*,application/pdf" }, { k: "html", type: "html", html: werkHtml }, { k: "notities", label: "Notities", type: "textarea" }],
    verwijder: f ? () => api(`/api/facturen/${f.id}`, { method: "DELETE" }) : null,
    bijOpslaan: async (w, form) => {
      const body = { voertuig: slug, datum: w.datum, totaal: getal(w.totaal), leverancier: w.leverancier, nummer: w.nummer, notities: w.notities,
        regels: [...form.querySelectorAll("[name=w]:checked")].map((c) => { const b = form.elements[`b-${c.value}`].value.trim(); return { werk_id: c.value, bedrag: b === "" ? null : getal(b) }; }) };
      const som = body.regels.reduce((s, r) => s + (r.bedrag || 0), 0);
      if (body.totaal !== null && som > body.totaal + 0.01) throw new Error(`Som per werk (${euro(som)}) is hoger dan het totaal (${euro(body.totaal)}).`);
      if (w.bestand) body.bestand = (await upload(slug, w.bestand)).ref;
      return api(f ? `/api/facturen/${f.id}` : "/api/facturen", { method: f ? "PUT" : "POST", body });
    } });
}
