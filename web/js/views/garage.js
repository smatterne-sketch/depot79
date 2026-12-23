// Startscherm: de garage met alle voertuigen.
import { api, e, badge, teller, ICOON, datum, nl } from "../ui.js";
import { filmHtml, startFilm } from "../film.js";
import { momentVanuitGarage } from "./verhaal.js";

// Svens eigen uitgeknipte voertuigfoto's (ook gebruikt in de garagescène)
const SPRITE = { multivan: "beelden/multivan.webp", capri: "beelden/capri.webp", camper: "beelden/camper.webp", boot: "beelden/boot-trailer.webp" };

export async function garageView() {
  const { voertuigen } = await api("/api/garage");
  const open = voertuigen.flatMap((v) => v.status.open_storingen.map((s) => ({ ...s, v: v.voertuig })));
  const kaarten = voertuigen.map(({ voertuig: v, status: st, kern }) => {
    if (!kern && v.kernwaarde?.eenheid === v.teller?.eenheid && v.teller?.waarde != null) kern = { waarde: v.teller.waarde, eenheid: v.teller.eenheid, datum: v.teller.datum };
    const eerst = st.eerstvolgende;
    return `<a class="kaart vk" href="#/v/${e(v.slug)}" style="--vk:${e(v.kleur)}" data-voertuig="${e(v.slug)}">
      <div class="beeld">${v.foto ? `<img src="/api/bestand/${encodeURIComponent(v.foto)}" alt="">` : SPRITE[v.slug] ? `<img class="uitgeknipt" src="${SPRITE[v.slug]}" alt="${e(v.volledige_naam)}">` : ICOON[v.icoon] || ICOON.bus}
        <span class="teller">${e(teller(v))}</span></div>
      <div class="inhoud">
        <h2>${e(v.volledige_naam)}</h2>
        <div class="zacht">${e(v.bouwjaar)} · ${e(v.uitvoering || v.model)}${v.brandstof ? ` · ${e(v.brandstof)}` : ""}</div>
        <div class="rij">${badge(st.kleur, st.tekst)}
          ${st.open_storingen.map((s) => s.codes.map((c) => `<span class="code">${e(c)}</span>`).join(" ")).join(" ")}</div>
        ${kern ? `<div class="rij"><span class="zacht">${e(v.kernwaarde.naam)}:</span> <b>${nl(kern.waarde)} ${e(kern.eenheid)}</b> <span class="zacht klein">${e(datum(kern.datum))}</span></div>` :
          v.kernwaarde ? `<div class="rij zacht">${e(v.kernwaarde.naam)}: nog niet genoteerd</div>` : ""}
        <div class="rij klein">${eerst ? `<span class="zacht">Volgend onderhoud:</span> <span>${e(eerst.naam)}</span> ${badge(eerst.status, eerst.reden)}` :
          `<span class="zacht">Onderhoud: ${st.onderhoud_onbekend} items wachten op laatste uitvoering</span>`}</div>
      </div></a>`;
  }).join("");
  const html = `${filmHtml(voertuigen)}<div class="na-film"><div class="knoppen" style="justify-content:flex-end;margin-bottom:10px"><button class="knop primair" data-moment-garage>+ Moment (foto of video)</button></div>
    ${open.length ? `<div class="melding rood"><b>Open problemen:</b> ${open.map((s) => `<a href="#/v/${e(s.v.slug)}/storing/${e(s.id)}">${e(s.v.naam)} ${e(s.codes.join("/"))} — ${e(s.titel)}</a>`).join(" · ")}</div>` : ""}
    <div class="garage">${kaarten}</div>
    <p class="zacht klein" style="margin-top:22px">Depot 79 · data in de vault (<code>Projects/Depot 79/Garage</code>), AI-export zonder VIN, kenteken of factuurgegevens.</p></div>`;
  return { titel: "Depot 79", sub: `Garage · ${voertuigen.length} voertuigen`, html, volScherm: true, bind: (root) => { startFilm(root, voertuigen, { bijKeuze: (slug) => { location.hash = `#/v/${slug}`; } }); root.querySelector("[data-moment-garage]").onclick = () => momentVanuitGarage(voertuigen); } };
}
