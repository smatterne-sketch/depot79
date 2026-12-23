// Kleine hulpjes: escapen, opmaak, API, modaal formulier, toast, iconen.
export const e = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const nl = (n, d = 0) => (n === null || n === undefined || n === "" || Number.isNaN(Number(n)) ? "" : Number(n).toLocaleString("nl-BE", { maximumFractionDigits: d, minimumFractionDigits: 0 }));
export const euro = (n) => (n === null || n === undefined || n === "" ? "onbekend" : Number(n).toLocaleString("nl-BE", { style: "currency", currency: "EUR" }));
const MAANDEN = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
export function datum(iso) {
  if (!iso) return "";
  const [j, m, d] = String(iso).split("-");
  if (!m) return j;
  return d ? `${Number(d)} ${MAANDEN[Number(m) - 1]} ${j}` : `${MAANDEN[Number(m) - 1]} ${j}`;
}
export const vandaag = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Brussels" });

export function teller(v) {
  const t = v.teller || {};
  if (t.weergave) return `${t.weergave} ${t.eenheid}`;
  if (t.waarde === null || t.waarde === undefined || t.waarde === "") return `— ${t.eenheid}`;
  return `${nl(t.waarde)} ${t.eenheid}`;
}

export const LABEL = {
  te_laat: "Te laat", binnenkort: "Binnenkort", ok: "In orde", onbekend: "Onbekend", inactief: "Inactief",
  open: "Open", in_onderzoek: "In onderzoek", opgelost: "Opgelost", monitoren: "Monitoren",
  digitaal: "Digitaal", papier: "Op papier", nog_te_digitaliseren: "Nog te digitaliseren", verwijzing: "Alleen verwijzing",
  actief: "Actief", voorzien: "Voorzien", checklist: "Checklist", handmatig: "Handmatig",
  hoog: "Hoog", middel: "Middel", laag: "Laag", info: "Info", bevestigd: "Bevestigd", waarschijnlijk: "Waarschijnlijk", onzeker: "Onzeker",
};
export const badge = (k, tekst) => `<span class="badge b-${e(k)}">${e(tekst ?? LABEL[k] ?? k)}</span>`;

// ------------------------------------------------------------------ API
export async function api(pad, { method = "GET", body, raw } = {}) {
  const opt = { method, headers: {} };
  if (raw) { opt.body = raw; } else if (body !== undefined) { opt.body = JSON.stringify(body); opt.headers["Content-Type"] = "application/json"; }
  let r;
  try { r = await fetch(pad, opt); } catch { throw new Error("Geen verbinding met de server. Lezen werkt offline uit de cache; opslaan pas weer met verbinding."); }
  const t = await r.text();
  let j; try { j = t ? JSON.parse(t) : null; } catch { j = { fout: t }; }
  if (!r.ok) throw new Error(j?.fout || `Fout ${r.status}`);
  return j;
}
export async function upload(slug, bestand) {
  return api(`/api/upload?voertuig=${encodeURIComponent(slug)}&naam=${encodeURIComponent(bestand.name)}`, { method: "POST", raw: bestand });
}

// ------------------------------------------------------------------ toast
export function toast(tekst, fout = false) {
  document.querySelectorAll(".toast").forEach((t) => t.remove());
  const d = document.createElement("div");
  d.className = "toast" + (fout ? " fout" : ""); d.textContent = tekst; d.setAttribute("role", "status");
  document.body.append(d); setTimeout(() => d.remove(), fout ? 6000 : 2600);
}

// ------------------------------------------------------------------ modaal formulier
// velden: [{k, label, type: text|textarea|number|date|select|check|bestand|html, opties:[[w,l]], hulp, std, rij}]
export function formulier({ titel, velden, waarden = {}, opslaan = "Opslaan", verwijder, bijOpslaan, extraHtml = "" }) {
  return new Promise((resolve) => {
    const m = document.createElement("div");
    m.className = "modaal";
    const veld = (v) => {
      const w = waarden[v.k] ?? v.std ?? "";
      const id = `f-${v.k}`;
      const hulp = v.hulp ? `<span class="hulp">${e(v.hulp)}</span>` : "";
      if (v.type === "html") return v.html;
      if (v.type === "check") return `<label class="check"><input type="checkbox" id="${id}" name="${v.k}" ${w ? "checked" : ""}> ${e(v.label)}</label>`;
      let input;
      if (v.type === "textarea") input = `<textarea id="${id}" name="${v.k}" placeholder="${e(v.ph || "")}">${e(w)}</textarea>`;
      else if (v.type === "select") input = `<select id="${id}" name="${v.k}">${v.opties.map(([o, l]) => `<option value="${e(o)}" ${String(o) === String(w) ? "selected" : ""}>${e(l)}</option>`).join("")}</select>`;
      else if (v.type === "bestand") input = `<input type="file" id="${id}" name="${v.k}" ${v.accept ? `accept="${e(v.accept)}"` : ""} ${v.capture ? `capture="environment"` : ""}>${w ? `<span class="hulp">Huidig: ${e(String(w).split("/").pop())}</span>` : ""}`;
      else input = `<input type="${v.type === "number" ? "text" : v.type || "text"}" ${v.type === "number" ? 'inputmode="decimal"' : ""} id="${id}" name="${v.k}" value="${e(w)}" placeholder="${e(v.ph || "")}">`;
      return `<div class="veld"><label for="${id}">${e(v.label)}</label>${input}${hulp}</div>`;
    };
    const groepen = []; let i = 0;
    while (i < velden.length) {
      if (velden[i].rij && velden[i + 1]?.rij) { groepen.push(`<div class="rij2">${veld(velden[i])}${veld(velden[i + 1])}</div>`); i += 2; }
      else { groepen.push(veld(velden[i])); i++; }
    }
    m.innerHTML = `<form class="doos" novalidate><h2>${e(titel)}</h2>${groepen.join("")}${extraHtml}
      <div class="knoppen" style="margin-top:8px"><button class="knop primair" type="submit">${e(opslaan)}</button><button class="knop" type="button" data-x="annuleer">Annuleren</button>
      ${verwijder ? `<button class="knop gevaar" type="button" data-x="verwijder" style="margin-left:auto">Verwijderen</button>` : ""}</div></form>`;
    document.body.append(m);
    const form = m.querySelector("form");
    const sluit = (w) => { m.remove(); resolve(w); };
    m.addEventListener("click", (ev) => { if (ev.target === m) sluit(null); });
    m.querySelector('[data-x="annuleer"]').onclick = () => sluit(null);
    if (verwijder) m.querySelector('[data-x="verwijder"]').onclick = async () => { if (confirm("Zeker verwijderen?")) { try { await verwijder(); sluit({ verwijderd: true }); } catch (x) { toast(x.message, true); } } };
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const uit = {};
      for (const v of velden) {
        if (v.type === "html") continue;
        const el = form.elements[v.k]; if (!el) continue;
        if (v.type === "check") uit[v.k] = el.checked;
        else if (v.type === "bestand") uit[v.k] = el.files[0] || null;
        else uit[v.k] = el.value.trim();
      }
      const knop = form.querySelector("[type=submit]"); knop.disabled = true;
      try { const r = bijOpslaan ? await bijOpslaan(uit, form) : uit; if (r === false) { knop.disabled = false; return; } sluit(r ?? uit); }
      catch (x) { toast(x.message, true); knop.disabled = false; }
    };
    setTimeout(() => form.querySelector("input:not([type=checkbox]):not([type=file]),textarea,select")?.focus({ preventScroll: true }), 50);
  });
}

// ------------------------------------------------------------------ iconen (eigen tekeningen)
export const ICOON = {
  bus: `<svg viewBox="0 0 170 110" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path d="M14 78V38c0-8 5-14 13-16l20-6c6-2 12-2 18-2h72c8 0 13 6 13 13v51"/><path d="M14 78h146"/><path d="M58 22v30M90 16v36M122 16v36M150 30v22H20"/><circle cx="45" cy="84" r="13" fill="var(--kaart)"/><circle cx="128" cy="84" r="13" fill="var(--kaart)"/></svg>`,
  ev: `<svg viewBox="0 0 170 110" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path d="M14 76V60c0-6 4-10 10-11l22-4 22-20c4-3 8-4 13-4h34c6 0 11 3 15 7l18 18 8 2c6 1 10 6 10 12v16H14z"/><path d="M70 45h70"/><path d="M98 28 90 42h12l-8 14" stroke-width="4"/><circle cx="46" cy="80" r="13" fill="var(--kaart)"/><circle cx="128" cy="80" r="13" fill="var(--kaart)"/></svg>`,
  camper: `<svg viewBox="0 0 170 110" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path d="M10 80V52l14-18h22l10-14h96c6 0 10 4 10 10v50H10z"/><path d="M10 54h36V34M72 34h28v24H72zM118 34h28v18h-28z"/><path d="M60 20h94" stroke-width="3"/><circle cx="40" cy="84" r="12" fill="var(--kaart)"/><circle cx="132" cy="84" r="12" fill="var(--kaart)"/></svg>`,
  boot: `<svg viewBox="0 0 170 110" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path d="M8 62h150l-18 22H34z"/><path d="M48 62 64 40h34l8 22"/><path d="M98 40 120 26" /><path d="M120 26v36"/><path d="M6 96c10 0 10-6 20-6s10 6 20 6 10-6 20-6 10 6 20 6 10-6 20-6 10 6 20 6 10-6 20-6 10 6 20 6" stroke-width="4"/></svg>`,
};
export const NAVICOON = {
  garage: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 10 12 4l9 6v10H3z"/><path d="M7 20v-7h10v7M7 16h10"/></svg>`,
  kosten: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 3h9l3 3v15H6z"/><path d="M9 10h6M9 14h6M9 18h3"/></svg>`,
  export: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v7h14v-7"/></svg>`,
  meer: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></svg>`,
};
