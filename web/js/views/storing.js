// Storingendossier: klacht → metingen → hypothesen → checklist → conclusie → oplossing → verificatie.
import { api, e, datum, badge, formulier, toast, vandaag } from "../ui.js";
import { herlaad } from "../app.js";

const STATUS = [["open", "Open"], ["in_onderzoek", "In onderzoek"], ["monitoren", "Monitoren"], ["opgelost", "Opgelost"]];
const ZEKER = [["hoog", "Hoog"], ["middel", "Middel"], ["laag", "Laag"], ["uitgesloten", "Uitgesloten"]];

export async function storingView(slug, id) {
  const d = await api(`/api/voertuig/${encodeURIComponent(slug)}`);
  const s = d.storingen.find((x) => x.id === id);
  if (!s) throw new Error("Dossier niet gevonden.");
  const P = `/api/voertuig/${encodeURIComponent(slug)}/storingen/${encodeURIComponent(id)}`;
  const metingen = d.metingen.filter((m) => m.storing_id === id).sort((a, z) => String(z.datum).localeCompare(String(a.datum)));
  const logPresets = d.presets.filter((p) => p.status === "actief");
  const html = `
  <div class="raster r2">
    <section class="kaart">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">${s.codes.map((c) => `<span class="code">${e(c)}</span>`).join(" ")} ${badge(s.status)}</div>
      <dl class="kv" style="margin-top:12px"><dt>Klacht</dt><dd>${e(s.klacht || "—")}</dd><dt>Omstandigheden</dt><dd>${e(s.omstandigheden || "—")}</dd><dt>Eerste waarneming</dt><dd>${e(s.eerste || "—")}</dd></dl>
      <div class="knoppen" style="margin-top:12px"><select data-status aria-label="Status" style="max-width:220px">${STATUS.map(([k, l]) => `<option value="${k}" ${k === s.status ? "selected" : ""}>${l}</option>`).join("")}</select>
        <button class="knop klein" data-x="basis">Bewerken</button></div>
    </section>
    <section class="kaart">
      <h2>Volgende stap</h2><p style="font-size:1.08rem">${e(s.volgende_stap || "—")}</p>
      ${s.advies ? `<div class="melding rood">${e(s.advies)}</div>` : ""}
      <div class="knoppen">${logPresets.map((p) => `<a class="knop primair" href="#/v/${e(slug)}/log/${e(p.id)}?storing=${e(id)}">${e(p.naam)}</a>`).join("")}</div>
    </section>
  </div>

  <div class="sectie"><h2>Gemeten en getest</h2><button class="knop klein" data-x="meting">+ Waarde</button></div>
  <section class="kaart"><ul class="lijst">${(s.metingen_bekend || []).map((m, i) => `<li><div class="groei">${e(m)}</div><button class="knop klein" data-x="metingweg" data-i="${i}" aria-label="Verwijderen">✕</button></li>`).join("") || `<li class="leeg">Nog geen waarden.</li>`}
    ${metingen.map((m) => `<li class="tik" data-href="#/v/${e(slug)}/meting/${e(m.id)}"><div class="groei"><b>${e(m.preset)} ${e(datum(m.datum))}</b>: ${e(m.kort || "")}${m.conclusie ? `<div class="klein">Conclusie: ${e(m.conclusie)}</div>` : ""}</div>${m.afwijkingen?.length ? badge("hoog", `${m.afwijkingen.length} afw.`) : badge("ok", "ok")}</li>`).join("")}</ul></section>

  <div class="sectie"><h2>Hypothesen</h2><button class="knop klein" data-x="hyp">+ Hypothese</button></div>
  <p class="zacht klein" style="margin-top:-4px">Een logische redenering is geen bewijs; de test beslist.</p>
  <section class="kaart"><ol class="lijst" style="list-style:none">${(s.hypothesen || []).map((h, i) => `<li class="tik" data-x="hyp" data-i="${i}"><div class="groei"><b>${i + 1}. ${e(h.tekst)}</b>
    ${h.bewijs ? `<div class="klein">Bewijs: ${e(h.bewijs)}</div>` : ""}${h.tegen ? `<div class="klein zacht">Tegen: ${e(h.tegen)}</div>` : ""}</div>${badge(h.zekerheid === "uitgesloten" ? "grijs" : h.zekerheid, `zekerheid ${h.zekerheid}`)}</li>`).join("") || `<li class="leeg">Nog geen hypothesen.</li>`}</ol></section>

  <div class="sectie"><h2>Checklist</h2><button class="knop klein" data-x="check">+ Stap</button></div>
  <section class="kaart"><ul class="lijst">${(s.checklist || []).map((c, i) => `<li><button class="vinkje ${c.gedaan ? "aan" : ""}" data-x="vink" data-i="${i}" aria-label="Afvinken">${c.gedaan ? "✓" : ""}</button>
    <div class="groei"><div ${c.gedaan ? 'class="zacht"' : ""}>${e(c.tekst)}</div>${c.resultaat || c.datum ? `<div class="klein"><b>${e(c.resultaat)}</b> <span class="zacht">${e(datum(c.datum))}</span></div>` : ""}</div></li>`).join("") || `<li class="leeg">Geen stappen.</li>`}</ul></section>

  <div class="sectie"><h2>Conclusie en oplossing</h2><button class="knop klein" data-x="conclusie">Bewerken</button></div>
  <section class="kaart"><dl class="kv"><dt>Conclusie</dt><dd>${e(s.conclusie || "—")}</dd><dt>Oplossing</dt><dd>${e(s.oplossing || "—")}</dd><dt>Verificatie</dt><dd>${e(s.verificatie || "—")}</dd></dl></section>

  <div class="sectie"><h2>Logboek</h2></div>
  <section class="kaart"><form data-log style="display:flex;gap:10px;margin-bottom:8px"><input type="text" name="tekst" placeholder="Wat heb je vandaag gedaan of gezien?" aria-label="Logboekregel"><button class="knop primair">Toevoegen</button></form>
    <ul class="lijst tl">${[...(s.logboek || [])].reverse().map((l) => `<li><div class="groei"><span class="zacht klein">${e(datum(l.datum))}</span><div>${e(l.tekst)}</div></div></li>`).join("")}</ul></section>`;

  const bind = (root) => {
    const bewaar = async (body, msg = "Opgeslagen") => { await api(P, { method: "PUT", body }); toast(msg); herlaad(); };
    root.querySelector("[data-status]").onchange = (ev) => bewaar({ status: ev.target.value });
    root.querySelector("[data-log]").onsubmit = async (ev) => {
      ev.preventDefault(); const t = ev.target.tekst.value.trim(); if (!t) return;
      await api(`${P}/log`, { method: "POST", body: { tekst: t } }); toast("Toegevoegd"); herlaad();
    };
    root.querySelectorAll("[data-x]").forEach((el) => el.addEventListener("click", async (ev) => {
      if (el.tagName === "SELECT") return;
      ev.preventDefault();
      const x = el.dataset.x, i = Number(el.dataset.i);
      if (x === "vink") {
        const cl = structuredClone(s.checklist), c = cl[i];
        if (c.gedaan) { c.gedaan = false; return bewaar({ checklist: cl }); }
        const r = await formulier({ titel: "Stap afvinken", waarden: { datum: vandaag(), resultaat: c.resultaat }, extraHtml: `<p>${e(c.tekst)}</p>`, opslaan: "Afvinken",
          velden: [{ k: "resultaat", label: "Resultaat (concrete waarde)", ph: "bv. 3,1 Ω, geen metaal, 1.010 hPa" }, { k: "datum", label: "Datum", type: "date" }] });
        if (!r) return;
        Object.assign(c, { gedaan: true, resultaat: r.resultaat, datum: r.datum });
        await api(P, { method: "PUT", body: { checklist: cl } });
        await api(`${P}/log`, { method: "POST", body: { tekst: `✔ ${c.tekst}${r.resultaat ? `: ${r.resultaat}` : ""}`, datum: r.datum } });
        toast("Afgevinkt"); return herlaad();
      }
      if (x === "check") { const r = await formulier({ titel: "Stap toevoegen", velden: [{ k: "tekst", label: "Stap" }] }); if (r?.tekst) bewaar({ checklist: [...(s.checklist || []), { tekst: r.tekst, gedaan: false, resultaat: "", datum: null }] }); return; }
      if (x === "meting") { const r = await formulier({ titel: "Gemeten waarde", velden: [{ k: "tekst", label: "Wat en hoeveel", ph: "bv. 23/12: raildruk stationair 250 bar" }] }); if (r?.tekst) bewaar({ metingen_bekend: [...(s.metingen_bekend || []), r.tekst] }); return; }
      if (x === "metingweg") { if (confirm("Deze waarde verwijderen?")) { const l = [...s.metingen_bekend]; l.splice(i, 1); bewaar({ metingen_bekend: l }); } return; }
      if (x === "hyp") {
        const h = Number.isFinite(i) ? s.hypothesen[i] : { zekerheid: "middel" };
        const r = await formulier({ titel: Number.isFinite(i) ? "Hypothese" : "Hypothese toevoegen", waarden: h,
          velden: [{ k: "tekst", label: "Hypothese", type: "textarea" }, { k: "zekerheid", label: "Zekerheid", type: "select", opties: ZEKER }, { k: "bewijs", label: "Bewijs", type: "textarea" }, { k: "tegen", label: "Tegenbewijs", type: "textarea" }],
          verwijder: Number.isFinite(i) ? async () => { const l = [...s.hypothesen]; l.splice(i, 1); await api(P, { method: "PUT", body: { hypothesen: l } }); } : null });
        if (r?.verwijderd) { toast("Verwijderd"); return herlaad(); }
        if (!r?.tekst) return;
        const l = [...(s.hypothesen || [])]; if (Number.isFinite(i)) l[i] = r; else l.push(r);
        return bewaar({ hypothesen: l });
      }
      if (x === "conclusie") {
        const r = await formulier({ titel: "Conclusie en oplossing", waarden: s,
          velden: [{ k: "conclusie", label: "Conclusie", type: "textarea" }, { k: "oplossing", label: "Oplossing", type: "textarea" }, { k: "verificatie", label: "Verificatie (testrit, waarden)", type: "textarea" }, { k: "opgelost", label: "Dossier op 'opgelost' zetten", type: "check" }] });
        if (!r) return;
        const body = { conclusie: r.conclusie, oplossing: r.oplossing, verificatie: r.verificatie }; if (r.opgelost) body.status = "opgelost";
        return bewaar(body);
      }
      if (x === "basis") {
        const r = await formulier({ titel: "Dossier bewerken", waarden: { ...s, codes: s.codes.join(", ") },
          velden: [{ k: "titel", label: "Titel" }, { k: "codes", label: "Foutcodes" }, { k: "klacht", label: "Klacht", type: "textarea" }, { k: "omstandigheden", label: "Omstandigheden", type: "textarea" },
            { k: "volgende_stap", label: "Volgende stap", type: "textarea" }, { k: "advies", label: "Advies / waarschuwing", type: "textarea" }],
          verwijder: async () => { await api(P, { method: "DELETE" }); location.hash = `#/v/${slug}/problemen`; } });
        if (r && !r.verwijderd) bewaar({ ...r, codes: r.codes.toUpperCase() });
      }
    }));
  };
  return { titel: `${s.codes.join("/") || "Storing"} — ${s.titel}`, sub: d.voertuig.volledige_naam, terug: `#/v/${slug}/problemen`, html, bind };
}
