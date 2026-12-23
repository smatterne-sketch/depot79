// AI-export: wat Muse, Claude AI, ChatGPT en Craft Agents lezen. Plus instellingen.
import { api, e, toast } from "../ui.js";
import { herlaad } from "../app.js";
import { STIJLEN, STIJL_VOLGORDE, huidigeStijl, zetStijl } from "../hangar.js";

export async function exportView() {
  const [info, { voertuigen }] = await Promise.all([api("/api/info"), api("/api/garage")]);
  const thema = document.documentElement.dataset.thema;
  const html = `
  <section class="kaart"><h2>Gedeeld geheugen in de vault</h2>
    <p>Depot 79 schrijft na elke wijziging automatisch Markdown naar <code>${e(info.garage_pad)}/</code> in je Obsidian-vault. Muse, Claude AI, ChatGPT en Craft Agents lezen zo dezelfde stand.</p>
    <ul class="klein"><li><b>Wel:</b> wie is hij, status, storingendossiers met concrete waarden en hypothesen, onderhoud, historiek, metingen, beslissingen.</li>
      <li><b>Nooit:</b> VIN, kenteken, adres, facturen (bedragen, leverancier, nummer) of bestanden. Een filter haalt VIN/kenteken ook uit vrije notities.</li>
      <li>Wil een AI iets toevoegen? In <code>Notities.md</code> in de map van het voertuig; Depot 79 toont dat bij "Wie is hij".</li></ul>
    <p class="zacht klein">Laatste export: ${info.laatste_export ? e(new Date(info.laatste_export).toLocaleString("nl-BE")) : "nog niet"}</p>
    <div class="knoppen"><button class="knop primair" data-nu>Nu exporteren</button><a class="knop" href="/api/export/alles.md">Alles in één bestand</a><a class="knop" href="/api/export/garage.md">Garage-overzicht</a></div></section>
  <div class="sectie"><h2>Per voertuig</h2></div>
  <div class="snel">${voertuigen.map(({ voertuig: v }) => `<a class="knop" href="/api/export/${e(v.slug)}.md">${e(v.naam)}<small>Markdown</small></a>`).join("")}</div>
  <div class="sectie"><h2>Voor Claude AI / ChatGPT (zonder vault-toegang)</h2></div>
  <section class="kaart"><p class="klein">Download "Alles in één bestand" en plak of upload het in de chat. Vraag op het einde de vaste samenvatting en zet die in <code>Notities.md</code> van het voertuig.</p>
    <button class="knop" data-kopieer>Kopieer alles naar klembord</button>
    <details style="margin-top:10px"><summary>Voorbeeld bekijken</summary><pre data-voorbeeld style="white-space:pre-wrap;font-size:.82rem;max-height:420px;overflow:auto"></pre></details></section>
  <div class="sectie"><h2>Instellingen</h2></div>
  <section class="kaart"><div class="veld"><label for="thema">Weergave</label><select id="thema" data-thema><option value="licht" ${thema === "licht" ? "selected" : ""}>Licht</option><option value="donker" ${thema === "donker" ? "selected" : ""}>Donker (garage)</option></select></div>
    <div class="veld"><label for="stijl">Garagestijl op het startscherm</label><select id="stijl" data-stijl>${STIJL_VOLGORDE.map((k) => `<option value="${k}" ${k === huidigeStijl() ? "selected" : ""}>${e(STIJLEN[k].naam)}</option>`).join("")}</select>
      <span class="hulp zacht klein">Ook te wisselen met de knop rechtsboven in de scène.</span></div>
    <dl class="kv klein"><dt>Versie</dt><dd>${e(info.versie)}</dd><dt>Toegang</dt><dd>${info.toegang === "open" ? "open (alleen voor lokaal testen!)" : `alleen via Tailscale, eigenaar ${e(info.eigenaar || "wordt bij eerste bezoek vastgelegd")}`}</dd><dt>Vandaag</dt><dd>${e(info.vandaag)}</dd></dl></section>`;
  const bind = (root) => {
    root.querySelector("[data-nu]").onclick = async () => { await api("/api/export", { method: "POST" }); toast("Geëxporteerd naar de vault"); herlaad(); };
    const haal = async () => { const r = await fetch("/api/export/alles.md"); if (!r.ok) throw new Error("Export mislukt"); return r.text(); };
    root.querySelector("details").addEventListener("toggle", async (ev) => { if (ev.target.open) root.querySelector("[data-voorbeeld]").textContent = await haal(); }, { once: true });
    root.querySelector("[data-kopieer]").onclick = async () => { try { await navigator.clipboard.writeText(await haal()); toast("Gekopieerd"); } catch { toast("Kopiëren lukt hier niet; gebruik de download.", true); } };
    root.querySelector("[data-stijl]").onchange = (ev) => { zetStijl(ev.target.value); toast(`Garagestijl: ${STIJLEN[ev.target.value].naam}`); };
    root.querySelector("[data-thema]").onchange = (ev) => { document.documentElement.dataset.thema = ev.target.value; localStorage.setItem("depot79-thema", ev.target.value); };
  };
  return { titel: "AI-export", sub: "Gedeeld geheugen voor je AI's", html, bind };
}
