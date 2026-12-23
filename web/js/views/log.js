// Log-knoppen: instructie → (rit) → CSV-import Car Scanner → grafiek gevraagd vs. werkelijk → afwijkingen → conclusie → vault.
import { api, e, nl, datum, badge, formulier, toast, vandaag, LABEL } from "../ui.js";
import { herlaad } from "../app.js";
import { tekenGrafiek } from "../grafiek.js";
import { handmatigForm } from "./voertuig.js";

export async function logView(slug, presetId, query) {
  const d = await api(`/api/voertuig/${encodeURIComponent(slug)}`);
  const p = d.presets.find((x) => x.id === presetId);
  if (!p) throw new Error("Deze log-knop hoort niet bij dit voertuig.");
  const storingId = query?.get("storing") || (d.storingen.find((s) => s.status !== "opgelost" && ((p.id === "FUEL" && s.codes.includes("P0088")) || (p.id === "AIR" && s.codes.includes("P0299"))))?.id ?? "");
  const opties = [["", "— geen —"], ...d.storingen.filter((s) => s.status !== "opgelost").map((s) => [s.id, `${s.codes.join("/")} ${s.titel}`])];
  const kop = `<section class="kaart"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><h2 style="margin:0">${e(p.naam)}</h2>${badge(p.status)}</div><p style="margin:.5em 0 0">${e(p.doel)}</p></section>`;
  let html, bind;

  if (p.status === "actief") {
    const zet = p.id === "AIR" ? "lucht" : "brandstof";
    const cmd = ["cd ~/Documents", `curl -sfL --max-time 5 -o t5live.py ${location.origin}/t5live.py`,
      `python3 t5live.py ${zet} --depot ${location.origin} --voertuig ${slug}${storingId ? ` --storing ${storingId}` : ""}`].join("\n");
    const snelkoppeling = `shortcuts://run-shortcut?name=${encodeURIComponent("Depot 79 log")}&input=text&text=${encodeURIComponent(cmd)}`;
    html = `${kop}
    <section class="kaart" style="margin-top:14px"><h3>1 · Vooraf</h3><div class="raster r2"><ul class="lijst">${p.vooraf.map((v, i) => `<li><button class="vinkje" data-vooraf="${i}" aria-label="Afvinken"></button><div class="groei">${e(v)}</div></li>`).join("")}</ul>
      <div><h3>Rij-instructie</h3><p>${e(p.instructie)}</p><div class="melding rood"><b>Veiligheid:</b> ${e(p.veiligheid)}</div></div></div></section>
    <section class="kaart" style="margin-top:14px" data-t5live><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><h3 style="margin:0">2 · Loggen met t5live (automatisch)</h3>${badge("actief", "aanbevolen")}</div>
      <p class="klein">t5live leest de wifi-ELM rechtstreeks uit in a-Shell, zonder Car Scanner, en stuurt de log daarna zelf naar Depot 79. Deze pagina opent de meting zodra ze binnen is.</p>
      <ol class="stappen"><li>Verbind de iPad met de wifi van de dongle, contact aan, Car Scanner volledig dicht.</li>
        <li>Tik <b>Start t5live</b>: a-Shell opent en begint te loggen. Stoppen = Enter (of motor 15 s uit).</li>
        <li>Zet de wifi terug naar thuis/4G (Tailscale aan): t5live verstuurt de log, Depot 79 toont grafiek en afwijkingen.</li></ol>
      <div class="knoppen" style="margin-top:10px"><a class="knop primair" href="${e(snelkoppeling)}" data-startt5 style="min-height:60px;font-size:1.1rem">▶ Start t5live (${e(zet)})</a><button class="knop" data-kopieer>Commando kopiëren</button></div>
      <p class="klein" data-wacht hidden><b>Wacht op de log van t5live…</b> <span class="zacht">(deze pagina mag open blijven)</span></p>
      ${p.id === "AIR" ? `<p class="klein zacht">t5live leest de druk NA de intercooler, gevraagde turbodruk en luchtmassa. Druk VÓÓR de intercooler (nodig voor regel A1) kan alleen Car Scanner (VAG-waarde).</p>` : ""}
      <details style="margin-top:8px"><summary class="klein vet">Eenmalig instellen op de iPad (5 min)</summary><ol class="klein">
        <li>Installeer <b>a-Shell</b> (App Store) en zet bij Instellingen › Privacy › Lokaal netwerk › a-Shell <b>aan</b>.</li>
        <li>Open <b>Opdrachten</b> › nieuwe opdracht › naam <b>Depot 79 log</b>.</li>
        <li>Voeg de a-Shell-actie <b>Execute Command</b> toe, kies modus <b>In App</b>, en zet als commando de variabele <b>Invoer opdracht</b> (Shortcut Input).</li>
        <li>Klaar. De knop hierboven stuurt het juiste commando mee (download nieuwste t5live als er internet is, en start het loggen).</li></ol>
        <pre class="klein" style="white-space:pre-wrap;background:var(--kaart2);padding:10px;border-radius:10px">${e(cmd)}</pre></details></section>
    <details class="kaart" style="margin-top:14px"><summary class="vet">Alternatief: Car Scanner + CSV-import</summary>
      <p class="zacht klein" style="margin-top:10px">Selecteer in Car Scanner alleen deze ${p.waarden.length} waarden (max 4–6 houdt de ELM snel):</p>
      <ul class="lijst">${p.waarden.map((w) => `<li><div class="groei"><b>${e(w.naam)}</b><div class="klein" style="font-family:ui-monospace,monospace">${e(w.carscanner)}</div></div></li>`).join("")}</ul>
      ${p.extra ? `<p class="klein zacht">${e(p.extra)}</p>` : ""}
      <h3>Rit</h3><p class="zacht klein">Timer voor de passagier; legt het tijdstip vast in de omstandigheden.</p>
      <div class="timer" data-timer>0:00</div>
      <div class="knoppen" style="justify-content:center"><button class="knop primair" data-start style="min-width:200px;min-height:64px;font-size:1.2rem">Start rit</button></div>
      <h3 style="margin-top:14px">CSV importeren</h3>
      <p class="zacht klein">Car Scanner → log → Delen/Exporteren als CSV → kies hier het bestand. Ook een t5live-CSV uit de Bestanden-app werkt.</p>
      <form data-import>
        <div class="veld"><label for="csv">CSV-bestand</label><input id="csv" type="file" name="csv" accept=".csv,text/csv,text/plain,text/comma-separated-values"></div>
        <div class="rij2"><div class="veld"><label for="dt">Datum</label><input id="dt" type="date" name="datum" value="${vandaag()}"></div>
          <div class="veld"><label for="st">Koppelen aan dossier</label><select id="st" name="storing">${opties.map(([k, l]) => `<option value="${e(k)}" ${k === storingId ? "selected" : ""}>${e(l)}</option>`).join("")}</select></div></div>
        <div class="veld"><label for="om">Omstandigheden</label><textarea id="om" name="omstandigheden" placeholder="bv. warme motor 88 °C, Tiptronic 3e, 2× optrekken 1.500–4.000 tpm, droog, 6 °C"></textarea></div>
        <button class="knop primair" style="min-width:220px">Importeren en analyseren</button>
      </form></details>`;
    bind = (root) => {
      root.querySelectorAll("[data-vooraf]").forEach((b) => b.onclick = () => { b.classList.toggle("aan"); b.textContent = b.classList.contains("aan") ? "✓" : ""; });
      // t5live: wachten tot de log binnenkomt en dan de meting openen
      const gekend = new Set(d.metingen.map((m) => m.id));
      let poll = null;
      const wacht = () => {
        root.querySelector("[data-wacht]").hidden = false;
        clearInterval(poll);
        poll = setInterval(async () => {
          if (!document.body.contains(root.querySelector("[data-t5live]"))) return clearInterval(poll);
          try {
            const n = await api(`/api/voertuig/${encodeURIComponent(slug)}`);
            const nieuw = n.metingen.find((m) => !gekend.has(m.id) && m.soort === "csv");
            if (nieuw) { clearInterval(poll); toast("Log van t5live ontvangen"); location.hash = `#/v/${slug}/meting/${nieuw.id}`; }
          } catch { /* nog geen verbinding: blijven wachten */ }
        }, 5000);
      };
      root.querySelector("[data-startt5]").addEventListener("click", wacht);
      root.querySelector("[data-kopieer]").onclick = async () => { try { await navigator.clipboard.writeText(cmd.split("\n").at(-1)); toast("Gekopieerd: plak in a-Shell"); wacht(); } catch { toast("Kopiëren lukt hier niet", true); } };
      let start = null, iv = null;
      const knop = root.querySelector("[data-start]"), tim = root.querySelector("[data-timer]"), om = root.querySelector("[name=omstandigheden]");
      knop.onclick = () => {
        if (!start) {
          start = new Date(); knop.textContent = "Stop rit"; knop.classList.remove("primair"); knop.classList.add("gevaar");
          iv = setInterval(() => { const s = Math.floor((Date.now() - start) / 1000); tim.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }, 250);
        } else {
          clearInterval(iv); const s = Math.round((Date.now() - start) / 1000);
          const regel = `Rit gestart ${start.toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" })}, duur ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} min.`;
          om.value = om.value ? `${om.value}\n${regel}` : regel; start = null; knop.textContent = "Start rit"; knop.classList.add("primair"); knop.classList.remove("gevaar");
          om.scrollIntoView({ behavior: "smooth", block: "center" }); toast("Rit gestopt. Exporteer de log in Car Scanner en importeer hieronder.");
        }
      };
      root.querySelector("[data-import]").onsubmit = async (ev) => {
        ev.preventDefault();
        const f = ev.target.csv.files[0]; if (!f) return toast("Kies eerst een CSV-bestand.", true);
        const b = ev.target.querySelector("button"); b.disabled = true; b.textContent = "Bezig met analyseren…";
        try {
          const m = await api(`/api/voertuig/${encodeURIComponent(slug)}/meting-csv`, { method: "POST", body: { preset: p.id, naam: f.name, tekst: await f.text(), datum: ev.target.datum.value, storing_id: ev.target.storing.value, omstandigheden: ev.target.omstandigheden.value } });
          toast("Geïmporteerd en geanalyseerd"); location.hash = `#/v/${slug}/meting/${m.id}`;
        } catch (x) { toast(x.message, true); b.disabled = false; b.textContent = "Importeren en analyseren"; }
      };
    };
  } else if (p.status === "checklist") {
    html = `${kop}<section class="kaart" style="margin-top:14px"><p>${e(p.instructie)}</p>
      <p class="zacht klein">Waarden: ${e(p.waarden.map((w) => w.naam).join(", "))}</p>
      <form data-cl>${p.checklist.map((c, i) => `<div class="veld"><label class="check"><input type="checkbox" name="c${i}"> ${e(c)}</label><input type="text" name="r${i}" placeholder="Resultaat / wat zie je?" aria-label="Resultaat"></div>`).join("")}
      <div class="rij2"><div class="veld"><label>Datum</label><input type="date" name="datum" value="${vandaag()}"></div><div class="veld"><label>Koppelen aan dossier</label><select name="storing">${opties.map(([k, l]) => `<option value="${e(k)}">${e(l)}</option>`).join("")}</select></div></div>
      <div class="veld"><label>Conclusie</label><textarea name="conclusie"></textarea></div><button class="knop primair">Checklist bewaren</button></form>
      <h3 style="margin-top:16px">Regels</h3><ul>${(p.regels || []).map((r) => `<li>${e(r)}</li>`).join("")}</ul></section>`;
    bind = (root) => root.querySelector("[data-cl]").onsubmit = async (ev) => {
      ev.preventDefault(); const f = ev.target;
      const checklist = p.checklist.map((t, i) => ({ tekst: t, gedaan: f[`c${i}`].checked, resultaat: f[`r${i}`].value.trim() }));
      const m = await api(`/api/voertuig/${encodeURIComponent(slug)}/metingen`, { method: "POST", body: { preset: p.id, soort: "checklist", datum: f.datum.value, storing_id: f.storing.value, checklist, conclusie: f.conclusie.value.trim(), kort: `${checklist.filter((c) => c.gedaan).length}/${checklist.length} gecontroleerd` } });
      toast("Bewaard"); location.hash = `#/v/${slug}/meting/${m.id}`;
    };
  } else if (p.status === "handmatig") {
    html = `${kop}<section class="kaart" style="margin-top:14px"><p>${e(p.instructie)}</p><button class="knop primair" data-noteer>Noteer ${e(p.naam.toLowerCase())}</button></section>`;
    bind = (root) => root.querySelector("[data-noteer]").onclick = async () => { if (await handmatigForm(d, p.id)) { toast("Opgeslagen"); location.hash = `#/v/${slug}`; } };
  } else {
    html = `${kop}<section class="kaart" style="margin-top:14px"><div class="melding info"><b>Voorzien, nog niet actief.</b> Deze log-knop is ontworpen; hij wordt actief zodra vaststaat welke waarden de ECU betrouwbaar geeft.</div>
      <h3>Wat hij gaat loggen</h3><ul>${p.waarden.map((w) => `<li>${e(w.naam)}</li>`).join("")}</ul>
      <h3>Instructie en regels</h3><p>${e(p.instructie)}</p><ul>${(p.regels || []).map((r) => `<li>${e(r)}</li>`).join("")}</ul></section>`;
  }
  return { titel: p.naam, sub: d.voertuig.volledige_naam, terug: `#/v/${slug}/problemen`, html, bind };
}

// ------------------------------------------------------------------ meting-detail
const KLEUR = { hoog: "rgba(210,59,47,.16)", middel: "rgba(224,138,0,.16)", info: "rgba(138,143,152,.16)" };
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

export async function metingView(slug, id) {
  const d = await api(`/api/voertuig/${encodeURIComponent(slug)}`);
  const m = d.metingen.find((x) => x.id === id);
  if (!m) throw new Error("Meting niet gevonden.");
  const P = `/api/voertuig/${encodeURIComponent(slug)}/metingen/${encodeURIComponent(id)}`;
  const st = d.storingen.find((s) => s.id === m.storing_id);
  const opties = [["", "— geen —"], ...d.storingen.map((s) => [s.id, `${s.codes.join("/")} ${s.titel}`])];
  const s = m.samenvatting || {};
  let html = `<section class="kaart"><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between">
      <div><b>${e(m.preset)}</b> · ${e(datum(m.datum))} · ${e(m.soort === "csv" ? `${m.bron} (${m.bestandsnaam})` : m.soort)}</div>
      ${m.soort === "csv" ? (m.afwijkingen.length ? badge("hoog", `${m.afwijkingen.length} afwijking${m.afwijkingen.length > 1 ? "en" : ""}`) : badge("ok", "geen afwijkingen")) : ""}</div>
    ${m.omstandigheden ? `<p class="klein" style="white-space:pre-wrap">${e(m.omstandigheden)}</p>` : ""}
    ${st ? `<p class="klein">Dossier: <a href="#/v/${e(slug)}/storing/${e(st.id)}">${e(st.codes.join("/"))} ${e(st.titel)}</a></p>` : ""}</section>`;

  if (m.soort === "csv") {
    const kv = [["Max toerental", s.max_toerental, "tpm"], ["Raildruk max werkelijk", s.max_raildruk_werkelijk_bar, "bar"], ["Raildruk max gevraagd", s.max_raildruk_gevraagd_bar, "bar"],
      ["Max overdruk", s.max_overdruk_bar, "bar"], ["Drukregeling max", s["max_drukregeling_%"], "%"], ["Turbodruk max werkelijk", s.max_turbodruk_werkelijk_mbar, "mbar"],
      ["Turbodruk max gevraagd", s.max_turbodruk_gevraagd_mbar, "mbar"], ["Vóór intercooler max", s.max_turbodruk_voor_ic_mbar, "mbar"], ["Luchtmassa max", s.max_luchtmassa_gs, "g/s"], ["Duur", s.duur_s, "s"]].filter(([, x]) => x !== null && x !== undefined);
    html += `
    <section class="kaart" style="margin-top:14px"><h2>Conclusie volgens de regels</h2>${m.conclusie_auto.map((c, i) => `<p ${i === m.conclusie_auto.length - 1 ? 'class="zacht klein"' : ""}>${e(c)}</p>`).join("")}
      <div class="mini">${kv.map(([n, x, u]) => `<div><div class="zacht klein">${e(n)}</div><div class="vet">${nl(x)} ${u}</div></div>`).join("")}</div></section>
    <div data-grafieken></div>
    <div class="sectie"><h2>Afwijkingen</h2></div>
    <section class="kaart">${m.afwijkingen.length ? `<ul class="lijst">${m.afwijkingen.map((a) => `<li><div class="groei"><div><b>${e(a.regel)} · ${e(a.titel)}</b> <span class="zacht klein">${nl(a.t_start, 1)}–${nl(a.t_eind, 1)} s</span></div>
      <div class="klein">${Object.entries(a.details || {}).map(([k, x]) => `${e(k.replace(/_/g, " "))}: <b>${e(typeof x === "number" ? nl(x, 1) : x)}</b>`).join(" · ")}</div>
      <div class="klein zacht">${e(a.richting)}</div>${a.gekoppeld?.length ? `<div class="klein">Gekoppeld aan: ${e(a.gekoppeld.join(", "))}</div>` : ""}</div>${badge(a.ernst)}</li>`).join("")}</ul>` : `<div class="leeg">Geen afwijkingen gevonden.</div>`}</section>
    ${m.waarschuwingen?.length ? `<div class="sectie"><h2>Opmerkingen bij de meting</h2></div><section class="kaart"><ul>${m.waarschuwingen.map((w) => `<li class="klein">${e(w)}</li>`).join("")}</ul></section>` : ""}
    <details class="kaart" style="margin-top:14px"><summary class="vet">Herkende kolommen</summary><ul class="klein">${Object.entries(m.herkomst || {}).map(([k, [naam, eh]]) => `<li>${e(k)} ← ${e(naam)} (${e(eh)})</li>`).join("")}</ul>
      ${m.privacy_verwijderd ? `<p class="klein zacht">${m.privacy_verwijderd} locatie-/VIN-regels verwijderd vóór opslag in de vault.</p>` : ""}</details>`;
  } else if (m.soort === "checklist") {
    html += `<section class="kaart" style="margin-top:14px"><ul class="lijst">${(m.checklist || []).map((c) => `<li><span class="vinkje ${c.gedaan ? "aan" : ""}">${c.gedaan ? "✓" : ""}</span><div class="groei">${e(c.tekst)}${c.resultaat ? `<div class="klein"><b>${e(c.resultaat)}</b></div>` : ""}</div></li>`).join("")}</ul></section>`;
  } else {
    html += `<section class="kaart" style="margin-top:14px"><div class="groot">${nl(m.waarde, 1)} ${e(m.eenheid)}</div>${m.notitie ? `<p>${e(m.notitie)}</p>` : ""}</section>`;
  }
  html += `
    <div class="sectie"><h2>Jouw conclusie</h2></div>
    <section class="kaart"><form data-concl><div class="veld"><textarea name="conclusie" placeholder="Wat besluit je hieruit? Bv. 'Na nieuwe doseerklep volgt raildruk tot 1.800 bar, P0088 weg.'">${e(m.conclusie || "")}</textarea></div>
      <div class="veld"><label>Dossier</label><select name="storing">${opties.map(([k, l]) => `<option value="${e(k)}" ${k === (m.storing_id || "") ? "selected" : ""}>${e(l)}</option>`).join("")}</select></div>
      <div class="knoppen"><button class="knop primair">Bewaren (gaat mee naar de vault)</button><a class="knop" href="/api/export/${encodeURIComponent(slug)}.md">Markdown voor AI</a><button class="knop gevaar" type="button" data-weg style="margin-left:auto">Verwijderen</button></div></form></section>`;

  const bind = async (root) => {
    root.querySelector("[data-concl]").onsubmit = async (ev) => {
      ev.preventDefault();
      await api(P, { method: "PUT", body: { conclusie: ev.target.conclusie.value.trim(), storing_id: ev.target.storing.value } });
      toast("Bewaard en naar de vault geschreven"); herlaad();
    };
    root.querySelector("[data-weg]").onclick = async () => { if (confirm("Meting verwijderen?")) { await api(P, { method: "DELETE" }); location.hash = `#/v/${slug}/problemen`; } };
    if (m.soort !== "csv") return;
    const r = await api(`${P}/reeks`).catch(() => null);
    const plek = root.querySelector("[data-grafieken]"); if (!r || !plek) return;
    const spans = (regels) => m.afwijkingen.filter((a) => regels.some((x) => a.regel.startsWith(x))).map((a) => ({ t0: a.t_start, t1: a.t_eind, kleur: KLEUR[a.ernst] || KLEUR.middel }));
    const blokken = [];
    if (r.rail_werk || r.rail_gevr) blokken.push({ titel: "Raildruk: gevraagd vs. werkelijk", links: "bar", rechts: r.rail_regel ? "%" : "", spans: spans(["R1", "R2", "R7"]), lijnen: [
      r.rail_werk && { data: r.rail_werk, kleur: css("--werkelijk"), naam: "Werkelijk", eenheid: "bar" },
      r.rail_gevr && { data: r.rail_gevr, kleur: css("--gevraagd"), naam: "Gevraagd", eenheid: "bar", stippel: true, dik: 2.6 },
      r.rail_regel && { data: r.rail_regel, kleur: css("--vierde"), naam: "Drukregeling", eenheid: "%", as: "r", dik: 1.5 },
      r.doseerklep && { data: r.doseerklep, kleur: css("--derde"), naam: "Doseerklep", eenheid: "%", as: "r", dik: 1.5 }].filter(Boolean) });
    if (r.boost_werk || r.boost_gevr || r.boost_voor_ic) blokken.push({ titel: "Turbodruk: gevraagd vs. werkelijk", links: "mbar (absoluut)", spans: spans(["R5", "R6", "A1", "A0", "R7"]), lijnen: [
      r.boost_voor_ic && { data: r.boost_voor_ic, kleur: css("--derde"), naam: "Vóór intercooler", eenheid: "mbar" },
      r.boost_werk && (m.herkomst?.boost_werk?.[0] || "") !== (m.herkomst?.boost_voor_ic?.[0] || "x") && { data: r.boost_werk, kleur: css("--werkelijk"), naam: "Na intercooler", eenheid: "mbar" },
      r.boost_gevr && { data: r.boost_gevr, kleur: css("--gevraagd"), naam: "Gevraagd", eenheid: "mbar", stippel: true, dik: 2.6 }].filter(Boolean) });
    if (r.rpm) blokken.push({ titel: "Toerental en gaspedaal", links: "tpm", rechts: "%", spans: spans(["R8"]), lijnen: [
      { data: r.rpm, kleur: css("--tekst"), naam: "Toerental", eenheid: "tpm", dik: 1.8 }, r.pedaal && { data: r.pedaal, kleur: css("--accent"), naam: "Gaspedaal", eenheid: "%", as: "r", dik: 1.5 },
      r.luchtmassa && m.preset === "AIR" && { data: r.luchtmassa, kleur: css("--derde"), naam: "Luchtmassa", eenheid: "g/s", as: "r", dik: 1.5 }].filter(Boolean) });
    plek.innerHTML = blokken.map((b, i) => `<section class="kaart" style="margin-top:14px"><h3>${e(b.titel)}</h3><canvas class="grafiek" data-g="${i}"></canvas>
      <div class="legenda">${b.lijnen.map((l) => `<span class="${l.stippel ? "stippel" : ""}" style="--c:${l.kleur}">${e(l.naam)} (${e(l.eenheid)})</span>`).join("")}${b.spans.length ? `<span style="--c:${KLEUR.hoog}">afwijking</span>` : ""}</div></section>`).join("");
    blokken.forEach((b, i) => tekenGrafiek(plek.querySelector(`[data-g="${i}"]`), { t: r.t, lijnen: b.lijnen, spans: b.spans, links: b.links, rechts: b.rechts }));
  };
  return { titel: `${m.preset} · ${datum(m.datum)}`, sub: d.voertuig.volledige_naam, terug: st ? `#/v/${slug}/storing/${st.id}` : `#/v/${slug}/problemen`, html, bind };
}
