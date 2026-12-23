// Hangar79 — geanimeerde scène voor het garage-startscherm (eigen tekening, SVG + requestAnimationFrame).
// Voertuigen komen in onregelmatige volgorde aan, rijden voorbij, of rijden de hangar in/uit; de poort rolt open
// en toont office, werkbank, werkbrug en stalling. Respecteert "beweging beperken" en pauzeert buiten beeld.

import { W, H, ROAD, DOOR, STIJLEN, STIJL_VOLGORDE, binnen } from "./garagestijlen.js";
const NS = "http://www.w3.org/2000/svg";

// ------------------------------------------------------------------ voertuigen (zijaanzicht, rijrichting rechts, oorsprong = achteraan op de grond)
const wiel = (x, r, rim = "#9aa1a9") => `<g><circle cx="${x}" cy="${-r}" r="${r}" fill="#0b0c0e"/><circle cx="${x}" cy="${-r}" r="${r * 0.58}" fill="${rim}"/><circle cx="${x}" cy="${-r}" r="${r * 0.2}" fill="#2a2d31"/></g>`;
const lichten = (achter, voor, y) => `<rect x="${achter - 1}" y="${y}" width="4" height="7" rx="1.5" fill="#ff2d2d" class="h79-achterlicht"/><circle cx="${voor}" cy="${y + 3}" r="3.2" fill="#fff6c8" class="h79-koplamp"/>`;

const MULTIVAN = `
  <g class="h79-trailer">
    <path d="M-236,-20 H-28 L0,-16" stroke="#2c3036" stroke-width="5" fill="none"/>
    ${wiel(-132, 11, "#6f767e")}
    <path d="M-246,-26 L-246,-44 Q-200,-50 -110,-50 L-70,-50 Q-48,-48 -32,-36 Q-40,-26 -70,-24 L-230,-24 Z" fill="#f3f4f6" stroke="#c9ced6" stroke-width="1.5"/>
    <path d="M-244,-33 L-70,-33 Q-50,-32 -40,-30" stroke="#1d4fd8" stroke-width="4" fill="none"/>
    <path d="M-244,-29 L-90,-29" stroke="#d62828" stroke-width="2.5" fill="none"/>
    <path d="M-128,-50 L-118,-62 L-96,-62 L-90,-50 Z" fill="#9fc3e6" stroke="#5d6b7a" stroke-width="1.5" opacity=".9"/>
    <rect x="-200" y="-55" width="38" height="6" rx="3" fill="#30343a"/>
  </g>
  <path d="M0,-14 L0,-74 Q0,-81 7,-81 L148,-81 Q160,-81 167,-70 L182,-45 Q190,-41 190,-31 L190,-14 Z" fill="#14161a" stroke="#3b4048" stroke-width="1.5"/>
  <path d="M12,-74 H146 Q154,-74 158,-67 L170,-50 H12 Z" fill="#26313d"/>
  <path d="M50,-74 V-50 M92,-74 V-50 M128,-74 V-50" stroke="#14161a" stroke-width="4"/>
  <path d="M16,-72 L40,-72 L22,-54 Z" fill="#ffffff" opacity=".08"/>
  <path d="M6,-82 H150" stroke="#9aa1a9" stroke-width="2.5"/>
  <path d="M4,-40 H186" stroke="#2b3037" stroke-width="1.2"/>
  ${wiel(38, 15)}${wiel(152, 15)}${lichten(0, 186, -46)}`;

const CAPRI = `
  <path d="M0,-17 L1,-38 Q4,-47 18,-50 L58,-61 Q70,-64 92,-62 L128,-51 L160,-42 Q170,-38 170,-28 L170,-16 Z" fill="#111317" stroke="#3b4048" stroke-width="1.5"/>
  <path d="M30,-50 L62,-58 Q72,-60 90,-58 L118,-50 Z" fill="#26313d"/>
  <path d="M80,-59 V-50" stroke="#111317" stroke-width="3"/>
  <path d="M8,-36 H164" stroke="#2b3037" stroke-width="1.2"/>
  <rect x="150" y="-42" width="18" height="2.5" rx="1" fill="#e8f2ff" class="h79-koplamp"/>
  <rect x="0" y="-43" width="28" height="2.5" rx="1" fill="#ff2d2d" class="h79-achterlicht"/>
  ${wiel(36, 16, "#5b6168")}${wiel(138, 16, "#5b6168")}`;

const CAMPER = `
  <g class="h79-fietsen"><path d="M-14,-60 V-20 M-14,-58 H0 M-14,-24 H0" stroke="#3a3f46" stroke-width="3"/>
    <circle cx="-22" cy="-34" r="11" fill="none" stroke="#3a3f46" stroke-width="2"/><circle cx="-22" cy="-56" r="11" fill="none" stroke="#50565e" stroke-width="2"/></g>
  <path d="M0,-18 L0,-108 Q0,-114 7,-114 L196,-114 Q214,-112 222,-98 L232,-84 L246,-52 Q258,-46 260,-34 L260,-18 Z" fill="#f6f7f8" stroke="#c4c9d0" stroke-width="1.5"/>
  <rect x="40" y="-121" width="56" height="7" rx="1" fill="#2a3442"/>
  <path d="M10,-108 H190" stroke="#cfd4da" stroke-width="5"/>
  <path d="M206,-94 L226,-94 L242,-56 L206,-56 Z" fill="#26313d"/>
  <rect x="24" y="-88" width="40" height="22" rx="4" fill="#2b333d"/><rect x="128" y="-88" width="34" height="22" rx="4" fill="#2b333d"/>
  <rect x="84" y="-90" width="24" height="64" rx="3" fill="#e7e9ec" stroke="#b9bfc7"/>
  <path d="M0,-48 C60,-40 120,-60 200,-44" stroke="#8a929c" stroke-width="3" fill="none"/>
  <path d="M0,-42 C60,-34 120,-54 200,-38" stroke="#e0741f" stroke-width="2" fill="none"/>
  ${wiel(52, 16)}${wiel(206, 16)}${lichten(0, 256, -40)}`;

// Echte foto's (uitgeknipt, transparant). Maten in dezelfde eenheden als de tekeningen; oorsprong = achteraan op de grond.
export const FOTO = {
  multivan: { href: "beelden/multivan.webp", w: 200, h: 85 },
  trailer: { href: "beelden/boot-trailer.webp", w: 270, h: 114 },
  camper: { href: "beelden/camper.webp", w: 262, h: 107 },
  capri: { href: "beelden/capri.webp", w: 172, h: 65 },
};
const sprite = (f, x = 0) => `<ellipse cx="${x + f.w / 2}" cy="-1" rx="${f.w * 0.47}" ry="${Math.max(3, f.h * 0.05)}" fill="#000" opacity=".38"/><image href="${f.href}" x="${x}" y="${-f.h}" width="${f.w}" height="${f.h}" preserveAspectRatio="none" filter="url(#h79-sfeer)"/>`;
const MULTIVAN_LIJF = MULTIVAN.replace(/<g class="h79-trailer">[\s\S]*?<\/g>/, "");
const multivanSvg = () => (FOTO.trailer ? sprite(FOTO.trailer, -FOTO.trailer.w + 4) : MULTIVAN.match(/<g class="h79-trailer">[\s\S]*?<\/g>/)[0]) + (FOTO.multivan ? sprite(FOTO.multivan) : MULTIVAN_LIJF);
const VOERTUIGEN = [
  { id: "multivan", svg: multivanSvg(), achter: FOTO.trailer ? FOTO.trailer.w - 4 : 246, voor: FOTO.multivan?.w || 190, kans: 1.3, foto: !!FOTO.trailer || !!FOTO.multivan },
  { id: "capri", svg: FOTO.capri ? sprite(FOTO.capri) : CAPRI, achter: 0, voor: FOTO.capri?.w || 170, kans: 1, foto: !!FOTO.capri },
  { id: "camper", svg: FOTO.camper ? sprite(FOTO.camper) : CAMPER, achter: FOTO.camper ? 0 : 26, voor: FOTO.camper?.w || 260, kans: 1, foto: !!FOTO.camper },
];

// ------------------------------------------------------------------ scène
export const huidigeStijl = () => { const s = localStorage.getItem("depot79-stijl"); return STIJLEN[s] ? s : "hangar"; };
export const zetStijl = (s) => localStorage.setItem("depot79-stijl", s);
export { STIJLEN, STIJL_VOLGORDE };

function fotoHtml(stijl, st) {
  const f = st.foto, D = f.DOOR, img = (src) => `<image href="${src}" x="0" y="0" width="${f.W}" height="${f.H}" preserveAspectRatio="none"/>`;
  const geo = JSON.stringify({ W: f.W, H: f.H, ROAD: f.ROAD, DOOR: D, S: f.S, BIN: D.y + D.h });
  const sc = f.schuif;
  const poort = sc
    ? `<g clip-path="url(#h79-openvlak)">${img(f.open)}</g>
       <g class="h79-poort-l"><g clip-path="url(#h79-links)">${img(f.dicht)}</g></g><g class="h79-poort-r"><g clip-path="url(#h79-rechts)">${img(f.dicht)}</g></g>`
    : `<g clip-path="url(#h79-opening)">${img(f.open)}</g><g clip-path="url(#h79-opening)"><g class="h79-poort"><g clip-path="url(#h79-opening)">${img(f.dicht)}</g></g></g>`;
  return `<div class="h79 h79-foto h79-${stijl}" data-stijl="${stijl}" data-geo='${geo}' ${sc ? `data-schuif='${JSON.stringify(sc)}'` : ""} aria-label="${st.naam}: Hangar79 met voertuigen die aankomen en binnenrijden" role="img">
  <svg viewBox="0 0 ${f.W} ${f.H}" preserveAspectRatio="xMidYMax slice" xmlns="${NS}">
    <defs>
      <radialGradient id="h79-licht" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="#ffe2a8" stop-opacity=".45"/><stop offset="1" stop-color="#ffe2a8" stop-opacity="0"/></radialGradient>
      <filter id="h79-gloed" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <clipPath id="h79-opening"><rect x="${D.x}" y="${D.y}" width="${D.w}" height="${D.h}"/></clipPath>
      ${sc ? `<clipPath id="h79-links"><rect x="${sc.L.x}" y="${sc.y}" width="${sc.L.w}" height="${sc.h}"/></clipPath>
      <clipPath id="h79-rechts"><rect x="${sc.R.x}" y="${sc.y}" width="${sc.R.w}" height="${sc.h}"/></clipPath>
      <clipPath id="h79-openvlak"><rect class="h79-openrect" x="${sc.R.x}" y="${sc.open.y}" width="0" height="${sc.open.h}"/></clipPath>` : ""}
      <clipPath id="h79-binnen"><rect class="h79-cliprect" x="0" y="0" width="${f.W}" height="${f.H}"/></clipPath>
      <filter id="h79-sfeer" color-interpolation-filters="sRGB"><feComponentTransfer>${["R", "G", "B"].map((k, i) => `<feFunc${k} type="linear" slope="${(f.licht || [1, 1, 1])[i]}"/>`).join("")}</feComponentTransfer></filter>
    </defs>
    ${img(f.dicht)}
    ${poort}
    <path d="M${D.x},${D.y + D.h} L${D.x - D.w * 0.25},${f.ROAD - 60} H${D.x + D.w * 1.25} L${D.x + D.w},${D.y + D.h} Z" fill="url(#h79-licht)" class="h79-spill" opacity="0"/>
    <g class="h79-voertuigen" clip-path="url(#h79-binnen)"></g>
    ${st.regen ? `<g class="h79-regen" stroke="#c9d6ea" stroke-width="1.4" opacity=".28">${Array.from({ length: 90 }, (_, i) => { const x = (i * 173) % f.W, y = (i * 97) % f.H; return `<line x1="${x}" y1="${y}" x2="${x - 5}" y2="${y + 18}"/><line x1="${x}" y1="${y - f.H}" x2="${x - 5}" y2="${y - f.H + 18}"/>`; }).join("")}</g>` : ""}
  </svg>
  <button class="h79-stijlknop" type="button" aria-label="Andere garagestijl">◐ ${st.naam}</button></div>`;
}

export function hangarHtml(stijl = huidigeStijl()) {
  const st = STIJLEN[stijl];
  if (st.foto) return fotoHtml(stijl, st);
  const poort = st.poort === "schuif"
    ? `<g class="h79-poort-l">${st.poortL}</g><g class="h79-poort-r">${st.poortR}</g>`
    : `<g clip-path="url(#h79-opening)"><g class="h79-poort"><rect x="${DOOR.x}" y="${DOOR.y}" width="${DOOR.w}" height="${DOOR.h}" fill="${st.poortOnder}"/>${st.poortSvg}</g></g>`;
  return `<div class="h79 h79-${stijl}" data-stijl="${stijl}" aria-label="${st.naam}: geanimeerde garage met Multivan met MasterCraft, Capri en McLouis camper" role="img">
  <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" xmlns="${NS}">
    <defs>
      <radialGradient id="h79-licht" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="#ffe9b8" stop-opacity=".55"/><stop offset="1" stop-color="#ffe9b8" stop-opacity="0"/></radialGradient>
      <filter id="h79-gloed" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <clipPath id="h79-opening"><rect x="${DOOR.x}" y="${DOOR.y}" width="${DOOR.w}" height="${DOOR.h}"/></clipPath>
      <clipPath id="h79-binnen"><rect class="h79-cliprect" x="0" y="0" width="${W}" height="${H}"/></clipPath>
      <filter id="h79-sfeer"><feComponentTransfer><feFuncR type="linear" slope=".85"/><feFuncG type="linear" slope=".85"/><feFuncB type="linear" slope=".9"/></feComponentTransfer></filter>
    </defs>
    ${st.achtergrond}
    ${st.gebouw}
    <g clip-path="url(#h79-opening)">${binnen(st.binnen)}<rect x="${DOOR.x}" y="${DOOR.y}" width="${DOOR.w}" height="${DOOR.h}" fill="#000" class="h79-donker"/></g>
    ${poort}
    ${st.voor}
    ${st.grond}
    <path d="M${DOOR.x},332 L${DOOR.x - 40},376 H${DOOR.x + DOOR.w + 40} L${DOOR.x + DOOR.w},332 Z" fill="url(#h79-licht)" class="h79-spill" opacity="0"/>
    <g class="h79-voertuigen" clip-path="url(#h79-binnen)"></g>
    ${st.regen ? `<g class="h79-regen" stroke="#9fb4d8" stroke-width="1.2" opacity=".35">${Array.from({ length: 70 }, (_, i) => { const x = (i * 173) % W, y = (i * 97) % H; return `<line x1="${x}" y1="${y}" x2="${x - 4}" y2="${y + 14}"/><line x1="${x}" y1="${y - H}" x2="${x - 4}" y2="${y - H + 14}"/>`; }).join("")}</g>` : ""}
  </svg>
  <button class="h79-stijlknop" type="button" aria-label="Andere garagestijl">◐ ${st.naam}</button></div>`;
}

// ------------------------------------------------------------------ animatie
const gemak = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const uit = (t) => 1 - (1 - t) ** 3;
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));

export function startHangar(root) {
  const el = root.querySelector(".h79"); if (!el) return;
  const svg = el.querySelector("svg"), laag = svg.querySelector(".h79-voertuigen"), poort = svg.querySelector(".h79-poort");
  const poortL = svg.querySelector(".h79-poort-l"), poortR = svg.querySelector(".h79-poort-r");
  el.querySelector(".h79-stijlknop")?.addEventListener("click", () => {
    const l = STIJL_VOLGORDE, nieuw = l[(l.indexOf(el.dataset.stijl) + 1) % l.length];
    zetStijl(nieuw); gestopt = true;
    const tmp = document.createElement("div"); tmp.innerHTML = hangarHtml(nieuw);
    el.replaceWith(tmp.firstElementChild); startHangar(root);
  });
  const donker = svg.querySelector(".h79-donker"), spill = svg.querySelector(".h79-spill"), clip = svg.querySelector(".h79-cliprect");
  const rustig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let open = 0, zichtbaar = true, gestopt = false;
  const SC = el.dataset.schuif ? JSON.parse(el.dataset.schuif) : null, openRect = svg.querySelector(".h79-openrect");
  const G = el.dataset.geo ? JSON.parse(el.dataset.geo) : { W, H, ROAD, DOOR, S: 1, BIN: 326 }, DR = G.DOOR;
  const zetPoort = (o) => { open = o;
    if (SC) {
      poortL.setAttribute("transform", `translate(${o * (SC.L.naar - SC.L.x)} 0)`); poortR.setAttribute("transform", `translate(${o * (SC.R.naar - SC.R.x)} 0)`);
      const mid = SC.R.x, x0 = mid + o * (SC.open.x0 - mid), x1 = mid + o * (SC.open.x1 - mid);
      openRect.setAttribute("x", x0); openRect.setAttribute("width", Math.max(0, x1 - x0));
    } else if (poort) poort.setAttribute("transform", `translate(0 ${-o * (DR.h - 6 * G.S)})`);
    else { poortL.setAttribute("transform", `translate(${-o * (DR.w / 2 + 6)} 0)`); poortR.setAttribute("transform", `translate(${o * (DR.w / 2 + 6)} 0)`); } donker?.setAttribute("opacity", String(0.55 * (1 - o))); spill?.setAttribute("opacity", String(o)); };
  zetPoort(rustig ? 1 : 0);
  if (rustig) { laag.innerHTML = `<g transform="translate(${G.W * 0.12} ${G.ROAD}) scale(${G.S})">${VOERTUIGEN[1].svg}</g><g transform="translate(${G.W * 0.62} ${G.ROAD}) scale(${G.S})">${VOERTUIGEN[2].svg}</g>`; return; }

  const io = new IntersectionObserver(([x]) => { zichtbaar = x.isIntersecting; }, { threshold: 0.05 }); io.observe(el);
  const leeft = () => document.body.contains(el);
  // tween: wacht ook als de scène buiten beeld of het tabblad verborgen is
  const tween = (ms, f) => new Promise((klaar) => {
    let t0 = null, gepauzeerd = 0, laatst = 0;
    const stap = (nu) => {
      if (!leeft() || gestopt) { gestopt = true; io.disconnect(); return klaar(); }
      if (!zichtbaar || document.hidden) { laatst = nu; gepauzeerd += 16; requestAnimationFrame(stap); return; }
      if (t0 === null) t0 = nu;
      const t = Math.min(1, (nu - t0) / ms);
      f(t);
      t < 1 ? requestAnimationFrame(stap) : klaar();
    };
    requestAnimationFrame(stap);
  });
  const binnen = new Set();
  const maak = (v) => { const g = document.createElementNS(NS, "g"); g.innerHTML = v.svg; g.classList.add("h79-v"); laag.append(g); return g; };
  const plaats = (g, x, y, s, naarRechts) => { s *= G.S; g.setAttribute("transform", `translate(${x} ${y}) scale(${naarRechts ? s : -s} ${s})`); };
  const zetClip = (x, w) => { clip.setAttribute("x", x); clip.setAttribute("width", w); };
  const opening = async (doel) => { const van = open; if (van === doel) return; await tween(1500, (t) => zetPoort(van + (doel - van) * gemak(t))); };
  const lengte = (v) => (v.achter + v.voor) * G.S;
  const V = (v) => ({ voor: v.voor * G.S, achter: v.achter * G.S });
  const W_ = G.W, ROAD_ = G.ROAD, DOOR_ = DR, BIN = G.BIN, SNEL = G.W / 1200;

  async function voorbij(v, rechts) {
    const g = maak(v), m = V(v), L = lengte(v), van = rechts ? -m.voor - 40 : W_ + m.voor + 40, naar = rechts ? W_ + m.achter + 40 : -m.achter - 40;
    const ms = (W_ + L + 80) / ((0.16 + Math.random() * 0.08) * SNEL);
    await tween(ms, (t) => plaats(g, van + (naar - van) * t, ROAD_, 1, rechts));
    g.remove();
  }
  async function naarBinnen(v, rechts) {
    const g = maak(v), m = V(v), midden = DOOR_.x + DOOR_.w / 2;
    const stop = rechts ? midden - (m.voor - m.achter) / 2 : midden + (m.voor - m.achter) / 2;
    const van = rechts ? -m.voor - 40 : W_ + m.voor + 40;
    const poortOpen = opening(1);
    await tween(Math.abs(stop - van) / (0.2 * SNEL), (t) => plaats(g, van + (stop - van) * uit(t), ROAD_, 1, rechts));
    await poortOpen; await wacht(400);
    await tween(1900, (t) => {
      const e = gemak(t), s = 1 - 0.45 * e;
      plaats(g, stop + (midden - stop) * e * 0.4, ROAD_ - (ROAD_ - BIN) * e, s, rechts);
      zetClip(DOOR_.x * Math.min(1, t * 2.2), W_ - (W_ - DOOR_.w) * Math.min(1, t * 2.2));
      g.setAttribute("opacity", String(1 - Math.max(0, (t - 0.75) * 4)));
    });
    g.remove(); zetClip(0, W_); binnen.add(v.id);
    await wacht(2200 + Math.random() * 2500);
    await opening(0);
  }
  async function naarBuiten(v, rechts) {
    const g = maak(v), m = V(v), midden = DOOR_.x + DOOR_.w / 2;
    await opening(1); await wacht(500);
    zetClip(DOOR_.x, DOOR_.w);
    await tween(1700, (t) => {
      const e = gemak(t), s = 0.55 + 0.45 * e;
      plaats(g, midden - (rechts ? 1 : -1) * ((m.voor - m.achter) / 2) * e, BIN + (ROAD_ - BIN) * e, s, rechts);
      zetClip(DOOR_.x * (1 - Math.max(0, t - 0.45) / 0.55), DOOR_.w + (W_ - DOOR_.w) * Math.max(0, t - 0.45) / 0.55);
      g.setAttribute("opacity", String(Math.min(1, t * 4)));
    });
    zetClip(0, W_); binnen.delete(v.id);
    const sluit = (async () => { await wacht(900); await opening(0); })();
    const x0 = midden - (rechts ? 1 : -1) * (m.voor - m.achter) / 2, naar = rechts ? W_ + m.achter + 40 : -m.achter - 40;
    await tween(Math.abs(naar - x0) / (0.17 * SNEL), (t) => plaats(g, x0 + (naar - x0) * (t * t), ROAD_, 1, rechts));
    g.remove(); await sluit;
  }
  const kies = (l) => { let r = Math.random() * l.reduce((s, v) => s + v.kans, 0); for (const v of l) { r -= v.kans; if (r <= 0) return v; } return l[0]; };

  (async () => {
    await wacht(700);
    let vorige = null;
    while (!gestopt && leeft()) {
      const v = kies(VOERTUIGEN.filter((x) => x.id !== vorige)); vorige = v.id;
      const rechts = v.foto ? true : Math.random() < 0.55; // foto's niet spiegelen (tekst zou achterstevoren staan)
      if (binnen.has(v.id)) await naarBuiten(v, rechts);
      else if (v.id === "multivan" ? Math.random() < 0.5 : Math.random() < 0.3) await voorbij(v, rechts);
      else await naarBinnen(v, rechts);
      await wacht(900 + Math.random() * 4200);
    }
  })();
}
