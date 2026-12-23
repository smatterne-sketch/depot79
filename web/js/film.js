// Depot 79 — filmische garage: volledig scherm, voertuigen komen aan en parkeren, tik = binnenrijden + dossier.
import { STIJLEN, STIJL_VOLGORDE, huidigeStijl, zetStijl, FOTO } from "./hangar.js";
import { e, teller } from "./ui.js";

const NS = "http://www.w3.org/2000/svg";
const SPRITE = { multivan: FOTO.multivan, capri: FOTO.capri, camper: FOTO.camper, boot: FOTO.trailer };
const gemak = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const uit = (t) => 1 - (1 - t) ** 3;
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
const KLEUR = { rood: "#ff4d42", oranje: "#ffb020", groen: "#3ccf7a", grijs: "#a3aab5" };

// Parkeerplaatsen: achterste rij dicht bij het gebouw (kleiner), voorste rij dichter bij de camera (groter).
function plaatsen(f) {
  const D = f.DOOR, BIN = D.y + D.h, R = f.ROAD, S = f.S;
  const achterY = BIN + 0.1 * (R - BIN), voorY = BIN + 0.86 * (R - BIN), fa = 0.55, fv = 0.82;
  const w = (slug, k) => SPRITE[slug].w * S * k;
  return {
    camper: { x: D.x - 28 - w("camper", fa), y: achterY, k: fa },
    capri: { x: D.x + D.w + 28, y: achterY, k: fa },
    boot: { x: D.x + 0.44 * D.w - w("boot", fv), y: voorY, k: fv },
    multivan: { x: D.x + 0.86 * D.w, y: voorY, k: fv },
    ...(f.park || {}),
  };
}

export function filmHtml(voertuigen, stijl = huidigeStijl()) {
  const st = STIJLEN[stijl], f = st.foto, D = f.DOOR;
  const img = (src) => `<image href="${src}" x="0" y="0" width="${f.W}" height="${f.H}" preserveAspectRatio="none"/>`;
  const sc = f.schuif;
  const poort = sc
    ? `<g clip-path="url(#fl-openvlak)">${img(f.open)}</g><g class="fl-poort-l"><g clip-path="url(#fl-links)">${img(f.dicht)}</g></g><g class="fl-poort-r"><g clip-path="url(#fl-rechts)">${img(f.dicht)}</g></g>`
    : `<g clip-path="url(#fl-opening)">${img(f.open)}</g><g clip-path="url(#fl-opening)"><g class="fl-poort"><g clip-path="url(#fl-opening)">${img(f.dicht)}</g></g></g>`;
  const licht = f.licht || [1, 1, 1];
  const chips = voertuigen.map(({ voertuig: v, status }) => `<button class="fl-chip" data-slug="${e(v.slug)}"><img src="${SPRITE[v.slug]?.href || ""}" alt=""><span><b>${e(v.naam)}</b><small><i style="background:${KLEUR[status.kleur] || KLEUR.grijs}"></i>${e(teller(v))}</small></span></button>`).join("");
  return `<section class="film" data-stijl="${stijl}" aria-label="Garage ${e(st.naam)}: tik op een voertuig om zijn dossier te openen">
    <div class="fl-achter" style="background-image:url('${f.dicht}')"></div>
    <svg class="fl-svg" viewBox="0 0 ${f.W} ${f.H}" preserveAspectRatio="xMidYMax slice" xmlns="${NS}">
      <defs>
        <radialGradient id="fl-licht" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="#ffe2a8" stop-opacity=".42"/><stop offset="1" stop-color="#ffe2a8" stop-opacity="0"/></radialGradient>
        <radialGradient id="fl-spot" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff3d0" stop-opacity=".55"/><stop offset="1" stop-color="#fff3d0" stop-opacity="0"/></radialGradient>
        <clipPath id="fl-opening"><rect x="${D.x}" y="${D.y}" width="${D.w}" height="${D.h}"/></clipPath>
        ${sc ? `<clipPath id="fl-links"><rect x="${sc.L.x}" y="${sc.y}" width="${sc.L.w}" height="${sc.h}"/></clipPath><clipPath id="fl-rechts"><rect x="${sc.R.x}" y="${sc.y}" width="${sc.R.w}" height="${sc.h}"/></clipPath>
        <clipPath id="fl-openvlak"><rect class="fl-openrect" x="${sc.R.x}" y="${sc.open.y}" width="0" height="${sc.open.h}"/></clipPath>` : ""}
        <clipPath id="fl-binnen"><rect class="fl-clip" x="0" y="0" width="${f.W}" height="${f.H}"/></clipPath>
        <filter id="fl-sfeer" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="linear" slope="${licht[0]}"/><feFuncG type="linear" slope="${licht[1]}"/><feFuncB type="linear" slope="${licht[2]}"/></feComponentTransfer></filter>
        <filter id="fl-fel" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="linear" slope="${Math.min(1.15, licht[0] * 1.35)}"/><feFuncG type="linear" slope="${Math.min(1.15, licht[1] * 1.35)}"/><feFuncB type="linear" slope="${Math.min(1.15, licht[2] * 1.35)}"/></feComponentTransfer></filter>
      </defs>
      ${img(f.dicht)}
      ${poort}
      <path d="M${D.x},${D.y + D.h} L${D.x - D.w * 0.25},${f.ROAD - 60} H${D.x + D.w * 1.25} L${D.x + D.w},${D.y + D.h} Z" fill="url(#fl-licht)" class="fl-spill" opacity="0"/>
      <g class="fl-voertuigen" clip-path="url(#fl-binnen)"></g>
      ${st.regen ? `<g class="h79-regen" stroke="#c9d6ea" stroke-width="1.4" opacity=".25" pointer-events="none">${Array.from({ length: 90 }, (_, i) => { const x = (i * 173) % f.W, y = (i * 97) % f.H; return `<line x1="${x}" y1="${y}" x2="${x - 5}" y2="${y + 18}"/><line x1="${x}" y1="${y - f.H}" x2="${x - 5}" y2="${y - f.H + 18}"/>`; }).join("")}</g>` : ""}
    </svg>
    <div class="fl-labels"></div>
    <header class="fl-kop"><div class="fl-logo"><span>79</span> DEPOT</div><button class="fl-stijl" type="button" aria-label="Andere garagestijl">◐ ${e(st.naam)}</button></header>
    <div class="fl-titel"><div>Tik op een voertuig</div></div>
    <nav class="fl-chips" aria-label="Voertuigen">${chips}</nav>
    <div class="fl-draai">↻ Draai je gsm voor de volle film</div>
    <button class="fl-omlaag" type="button" aria-label="Naar het overzicht">Overzicht ⌄</button>
  </section>`;
}

export function startFilm(root, voertuigen, { bijKeuze } = {}) {
  const el = root.querySelector(".film"); if (!el) return;
  const stijl = el.dataset.stijl, f = STIJLEN[stijl].foto, D = f.DOOR, BIN = D.y + D.h, S = f.S, sc = f.schuif;
  const svg = el.querySelector(".fl-svg"), laag = svg.querySelector(".fl-voertuigen"), labels = el.querySelector(".fl-labels");
  const poort = svg.querySelector(".fl-poort"), pl = svg.querySelector(".fl-poort-l"), pr = svg.querySelector(".fl-poort-r"), openRect = svg.querySelector(".fl-openrect");
  const spill = svg.querySelector(".fl-spill"), clip = svg.querySelector(".fl-clip");
  const rustig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const spots = plaatsen(f), info = Object.fromEntries(voertuigen.map((x) => [x.voertuig.slug, x]));
  let gestopt = false, bezig = null, open = 0;
  const leeft = () => document.body.contains(el) && !gestopt;

  // ---------- poort
  const zetPoort = (o) => {
    open = o;
    if (sc) {
      pl.setAttribute("transform", `translate(${o * (sc.L.naar - sc.L.x)} 0)`); pr.setAttribute("transform", `translate(${o * (sc.R.naar - sc.R.x)} 0)`);
      const m = sc.R.x, x0 = m + o * (sc.open.x0 - m), x1 = m + o * (sc.open.x1 - m);
      openRect.setAttribute("x", x0); openRect.setAttribute("width", Math.max(0, x1 - x0));
    } else poort.setAttribute("transform", `translate(0 ${-o * (D.h - 6 * S)})`);
    spill.setAttribute("opacity", String(o));
  };
  const tween = (ms, fn) => new Promise((klaar) => {
    let t0 = null;
    const stap = (nu) => {
      if (!leeft()) return klaar();
      if (document.hidden) { requestAnimationFrame(stap); return; }
      if (t0 === null) t0 = nu;
      const t = Math.min(1, (nu - t0) / ms); fn(t);
      t < 1 ? requestAnimationFrame(stap) : klaar();
    };
    requestAnimationFrame(stap);
  });
  const naarPoort = async (doel) => { const van = open; if (van !== doel) await tween(1400, (t) => zetPoort(van + (doel - van) * gemak(t))); };

  // ---------- voertuigen
  const g = {};
  for (const slug of Object.keys(spots)) {
    const sp = SPRITE[slug]; if (!sp || !info[slug]) continue;
    const n = document.createElementNS(NS, "g");
    n.classList.add("fl-v"); n.dataset.slug = slug; n.setAttribute("role", "button"); n.setAttribute("tabindex", "0");
    n.setAttribute("aria-label", `${info[slug].voertuig.volledige_naam}: dossier openen`);
    n.innerHTML = `<ellipse class="fl-glow" cx="${sp.w / 2}" cy="-2" rx="${sp.w * 0.62}" ry="${sp.h * 0.22}" fill="url(#fl-spot)" opacity="0"/>
      <ellipse cx="${sp.w / 2}" cy="-1" rx="${sp.w * 0.47}" ry="${Math.max(3, sp.h * 0.05)}" fill="#000" opacity=".4"/>
      <image class="fl-img" href="${sp.href}" x="0" y="${-sp.h}" width="${sp.w}" height="${sp.h}" preserveAspectRatio="none" filter="url(#fl-sfeer)"/>
      <rect x="0" y="${-sp.h}" width="${sp.w}" height="${sp.h}" fill="transparent"/>`;
    n.style.display = "none";
    laag.append(n); g[slug] = n;
  }
  const pos = {};
  const zet = (slug, x, y, k) => { pos[slug] = { x, y, k }; g[slug].setAttribute("transform", `translate(${x} ${y}) scale(${k * S})`); };
  // tekenvolgorde: achterste rij eerst (diepte)
  const sorteer = () => Object.keys(g).sort((a, b) => (pos[a]?.y ?? 0) - (pos[b]?.y ?? 0)).forEach((s) => laag.append(g[s]));

  // ---------- labels (HTML boven de SVG, volgen de voertuigen)
  function label(slug) {
    const { voertuig: v, status } = info[slug];
    const codes = status.open_storingen.flatMap((s) => s.codes);
    const d = document.createElement("button");
    d.className = "fl-label"; d.dataset.slug = slug;
    d.innerHTML = `<i style="background:${KLEUR[status.kleur] || KLEUR.grijs}" class="${status.kleur === "rood" ? "fl-puls" : ""}"></i><b>${e(v.naam)}</b><span>${e(teller(v))}</span>${codes.length ? `<em>${e(codes.join(" · "))}</em>` : ""}`;
    labels.append(d); return d;
  }
  const lab = Object.fromEntries(Object.keys(g).map((s) => [s, label(s)]));
  function plaatsLabels() {
    const m = svg.getScreenCTM(), r = el.getBoundingClientRect(); if (!m) return;
    for (const [slug, d] of Object.entries(lab)) {
      const p = pos[slug]; if (!p || g[slug].style.display === "none" || d.dataset.verborgen) { d.classList.add("weg"); continue; }
      const sp = SPRITE[slug], pt = svg.createSVGPoint();
      pt.x = p.x + (sp.w * p.k * S) / 2; pt.y = p.y - sp.h * p.k * S - 10;
      const s = pt.matrixTransform(m);
      d.style.left = `${s.x - r.left}px`; d.style.top = `${s.y - r.top}px`; d.classList.remove("weg");
    }
  }
  const ro = new ResizeObserver(() => { pasAan(); plaatsLabels(); }); ro.observe(el);
  function pasAan() { // gsm rechtop: hele scène tonen (bioscoopbalken met vage achtergrond), anders vullen
    const staand = innerWidth / innerHeight < 1.15; // op het venster, niet op de (wisselende) hoogte van de scène
    svg.setAttribute("preserveAspectRatio", staand ? "xMidYMid meet" : "xMidYMax slice");
    el.classList.toggle("staand", staand);
  }
  pasAan();

  // ---------- bewegingen
  async function aankomst(slug) {
    const sp = spots[slug], n = g[slug]; n.style.display = ""; lab[slug].dataset.verborgen = "1";
    const vanX = -SPRITE[slug].w * S - 60, wegY = f.ROAD, k0 = 1;
    sorteer();
    // over de weg aanrijden tot onder de plek, dan insteken naar de plek (kleiner = verder weg)
    await tween(Math.abs(sp.x - vanX) / (0.32 * f.W / 1200), (t) => zet(slug, vanX + (sp.x - vanX) * uit(t), wegY, k0));
    await tween(900, (t) => { const q = gemak(t); zet(slug, sp.x, wegY + (sp.y - wegY) * q, k0 + (sp.k - k0) * q); });
    sorteer(); delete lab[slug].dataset.verborgen; plaatsLabels();
  }
  // Multivan trekt de boot; aan de oprit wordt die losgekoppeld: boot linksonder, Multivan rijdt door naar rechtsonder.
  async function konvooi() {
    const m = g.multivan, b = g.boot; if (!m || !b) { if (m) await aankomst("multivan"); return; }
    m.style.display = ""; b.style.display = ""; lab.multivan.dataset.verborgen = "1"; lab.boot.dataset.verborgen = "1";
    const wb = SPRITE.boot.w * S, wm = SPRITE.multivan.w * S, haak = 4 * S, Y = f.ROAD;
    const bootRechtsFinal = spots.boot.x + SPRITE.boot.w * S * spots.boot.k;    // rechterkant boot op zijn plek
    const stopM = bootRechtsFinal - haak;                                          // Multivan-achterkant bij die plek
    const startM = -wm - 60;
    const zetKonvooi = (mx) => { zet("multivan", mx, Y, 1); zet("boot", mx - wb + haak, Y, 1); };
    sorteer();
    await tween(Math.abs(stopM - startM) / (0.3 * f.W / 1200), (t) => zetKonvooi(startM + (stopM - startM) * uit(t)));
    await wacht(500); // loskoppelen
    const b0 = { ...pos.boot }, m0 = { ...pos.multivan }, sb = spots.boot, sm = spots.multivan;
    await tween(1500, (t) => {
      const qb = gemak(Math.min(1, t * 1.4)), qm = gemak(t);
      zet("boot", b0.x + (sb.x - b0.x) * qb, b0.y + (sb.y - b0.y) * qb, b0.k + (sb.k - b0.k) * qb);
      zet("multivan", m0.x + (sm.x - m0.x) * qm, m0.y + (sm.y - m0.y) * qm, m0.k + (sm.k - m0.k) * qm);
    });
    sorteer(); delete lab.multivan.dataset.verborgen; delete lab.boot.dataset.verborgen; plaatsLabels();
  }
  async function rondje(slug) {
    const sp = spots[slug], p = pos[slug]; lab[slug].dataset.verborgen = "1"; plaatsLabels();
    await tween(800, (t) => { const q = gemak(t); zet(slug, p.x, p.y + (f.ROAD - p.y) * q, p.k + (1 - p.k) * q); });
    sorteer();
    const naar = f.W + 80, x0 = pos[slug].x;
    await tween((naar - x0) / (0.34 * f.W / 1200), (t) => zet(slug, x0 + (naar - x0) * t * t, f.ROAD, 1));
    if (!leeft()) return;
    await wacht(1500 + Math.random() * 2500);
    await aankomst(slug);
    void sp;
  }
  async function binnen(slug) {
    const p = pos[slug], sp = SPRITE[slug], midden = D.x + D.w / 2;
    lab[slug].dataset.verborgen = "1"; plaatsLabels();
    g[slug].querySelector(".fl-img").setAttribute("filter", "url(#fl-fel)");
    if (rustig || slug === "boot") { g[slug].querySelector(".fl-glow").setAttribute("opacity", "1"); await wacht(rustig ? 0 : 550); return; }
    const poortOpen = naarPoort(1);
    // eerst naar de oprit voor de deur
    const xs = midden - (sp.w * S * 0.75) / 2;
    await tween(900, (t) => { const q = gemak(t); zet(slug, p.x + (xs - p.x) * q, p.y + (BIN + 0.55 * (f.ROAD - BIN) - p.y) * q, p.k + (0.75 - p.k) * q); });
    await poortOpen;
    const q0 = { ...pos[slug] };
    await tween(1100, (t) => {
      const q = gemak(t), k = q0.k + (0.42 - q0.k) * q;
      zet(slug, midden - (sp.w * S * k) / 2, q0.y + (BIN - q0.y) * q, k);
      const c = Math.min(1, t * 2.4); clip.setAttribute("x", D.x * c); clip.setAttribute("width", f.W - (f.W - D.w) * c);
      g[slug].setAttribute("opacity", String(1 - Math.max(0, (t - 0.7) * 3.3)));
    });
  }

  // ---------- interactie
  async function kies(slug) {
    if (bezig || !g[slug]) { if (!g[slug]) bijKeuze?.(slug); return; }
    bezig = slug; await binnen(slug); bijKeuze?.(slug);
  }
  for (const [slug, n] of Object.entries(g)) {
    n.addEventListener("click", () => kies(slug));
    n.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); kies(slug); } });
    n.addEventListener("pointerenter", () => { n.querySelector(".fl-glow").setAttribute("opacity", "1"); n.querySelector(".fl-img").setAttribute("filter", "url(#fl-fel)"); lab[slug].classList.add("aan"); });
    n.addEventListener("pointerleave", () => { n.querySelector(".fl-glow").setAttribute("opacity", "0"); n.querySelector(".fl-img").setAttribute("filter", "url(#fl-sfeer)"); lab[slug].classList.remove("aan"); });
  }
  labels.addEventListener("click", (ev) => { const b = ev.target.closest(".fl-label"); if (b) kies(b.dataset.slug); });
  el.querySelectorAll(".fl-chip").forEach((b) => b.addEventListener("click", () => kies(b.dataset.slug)));
  el.querySelector(".fl-omlaag").addEventListener("click", () => el.nextElementSibling?.scrollIntoView({ behavior: "smooth" }));
  el.querySelector(".fl-stijl").addEventListener("click", () => {
    const l = STIJL_VOLGORDE, nieuw = l[(l.indexOf(stijl) + 1) % l.length];
    zetStijl(nieuw); gestopt = true; ro.disconnect();
    const tmp = document.createElement("div"); tmp.innerHTML = filmHtml(voertuigen, nieuw);
    el.replaceWith(tmp.firstElementChild); sessionStorage.setItem("depot79-intro", "1"); startFilm(root, voertuigen, { bijKeuze });
  });

  // ---------- regie
  const volgorde = Object.keys(g).sort(() => Math.random() - 0.5);
  const alGezien = sessionStorage.getItem("depot79-intro");
  if (rustig || alGezien) {
    for (const s of volgorde) { g[s].style.display = ""; zet(s, spots[s].x, spots[s].y, spots[s].k); }
    zetPoort(alGezien && !rustig ? 0 : 1); sorteer(); plaatsLabels();
    if (!rustig) naarPoort(1);
  } else {
    sessionStorage.setItem("depot79-intro", "1");
    zetPoort(0);
    (async () => {
      await wacht(500);
      const poortOpen = (async () => { await wacht(1800); await naarPoort(1); })();
      if (g.capri) { aankomst("capri"); await wacht(1600); }
      if (!leeft()) return;
      if (g.camper) { aankomst("camper"); await wacht(1900); }
      if (!leeft()) return;
      await konvooi();
      await poortOpen;
    })();
  }
  if (!rustig) (async () => { // af en toe een rondje
    await wacht(14000);
    while (leeft()) {
      await wacht(22000 + Math.random() * 25000);
      if (!leeft() || bezig || document.hidden) continue;
      const kandidaten = Object.keys(g).filter((x) => x !== "boot"); // de boot rijdt niet zelf
      const s = kandidaten[Math.floor(Math.random() * kandidaten.length)];
      await rondje(s);
    }
  })();
}
