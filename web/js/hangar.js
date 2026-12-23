// Hangar79 — geanimeerde scène voor het garage-startscherm (eigen tekening, SVG + requestAnimationFrame).
// Voertuigen komen in onregelmatige volgorde aan, rijden voorbij, of rijden de hangar in/uit; de poort rolt open
// en toont office, werkbank, werkbrug en stalling. Respecteert "beweging beperken" en pauzeert buiten beeld.

const W = 1200, H = 440, ROAD = 418, DOOR = { x: 420, y: 168, w: 360, h: 162 };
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

const VOERTUIGEN = [
  { id: "multivan", svg: MULTIVAN, achter: 246, voor: 190, kans: 1.3 },
  { id: "capri", svg: CAPRI, achter: 0, voor: 170, kans: 1 },
  { id: "camper", svg: CAMPER, achter: 26, voor: 260, kans: 1 },
];

// ------------------------------------------------------------------ scène
export function hangarHtml() {
  const golf = Array.from({ length: 49 }, (_, i) => `<line x1="${302 + i * 12.3}" y1="40" x2="${302 + i * 12.3}" y2="330"/>`).join("");
  const lamellen = Array.from({ length: 14 }, (_, i) => `<rect x="${DOOR.x}" y="${DOOR.y + i * 11.6}" width="${DOOR.w}" height="10.6" fill="${i % 2 ? "#9aa3ad" : "#a8b0b9"}"/>`).join("");
  return `<div class="h79" aria-label="Hangar79: geanimeerde garage met Multivan met MasterCraft, Capri en McLouis camper" role="img">
  <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" xmlns="${NS}">
    <defs>
      <linearGradient id="h79-lucht" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1022"/><stop offset=".55" stop-color="#2a2550"/><stop offset="1" stop-color="#c2604a"/></linearGradient>
      <linearGradient id="h79-gevel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a525c"/><stop offset="1" stop-color="#2c3138"/></linearGradient>
      <linearGradient id="h79-vloer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b525b"/><stop offset="1" stop-color="#6b737c"/></linearGradient>
      <radialGradient id="h79-licht" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="#ffe9b8" stop-opacity=".55"/><stop offset="1" stop-color="#ffe9b8" stop-opacity="0"/></radialGradient>
      <filter id="h79-gloed" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <clipPath id="h79-opening"><rect x="${DOOR.x}" y="${DOOR.y}" width="${DOOR.w}" height="${DOOR.h}"/></clipPath>
      <clipPath id="h79-binnen"><rect class="h79-cliprect" x="0" y="0" width="${W}" height="${H}"/></clipPath>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#h79-lucht)"/>
    <g fill="#fff" opacity=".7">${[[80, 40], [210, 80], [330, 30], [520, 22], [700, 36], [860, 60], [1010, 28], [1130, 74], [960, 110], [150, 130]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.2 : 1.8}" class="h79-ster" style="animation-delay:${i * 0.7}s"/>`).join("")}</g>
    <path d="M0,300 Q120,240 260,270 T520,250 T800,262 T1060,240 T1200,262 V340 H0 Z" fill="#1b1d33"/>
    <path d="M0,320 Q200,290 400,305 T800,300 T1200,296 V380 H0 Z" fill="#151627"/>
    <!-- hangar -->
    <path d="M290,332 V132 Q600,26 910,132 V332 Z" fill="url(#h79-gevel)"/>
    <clipPath id="h79-gevelclip"><path d="M290,332 V132 Q600,26 910,132 V332 Z"/></clipPath>
    <g stroke="#000" stroke-opacity=".18" stroke-width="2" clip-path="url(#h79-gevelclip)">${golf}</g>
    <path d="M286,134 Q600,22 914,134" stroke="#6b737c" stroke-width="8" fill="none" stroke-linecap="round"/>
    <rect x="290" y="326" width="620" height="8" fill="#22262b"/>
    <!-- binnenkant -->
    <g clip-path="url(#h79-opening)">
      <rect x="${DOOR.x}" y="${DOOR.y}" width="${DOOR.w}" height="${DOOR.h}" fill="#262a31"/>
      <path d="M${DOOR.x},292 H${DOOR.x + DOOR.w} V330 H${DOOR.x} Z" fill="url(#h79-vloer)"/>
      ${[470, 600, 730].map((x) => `<rect x="${x - 34}" y="176" width="68" height="4" rx="2" fill="#fff7dc" class="h79-tl"/>`).join("")}
      <!-- office -->
      <g><rect x="428" y="224" width="84" height="70" fill="#1d2b3a" stroke="#8fa3b6" stroke-width="2"/><path d="M456,224 V294 M484,224 V294" stroke="#8fa3b6" stroke-width="1.5"/>
        <rect x="440" y="258" width="56" height="5" fill="#a07850"/><rect x="452" y="242" width="22" height="14" rx="1" fill="#5fb3ff" class="h79-scherm"/><rect x="461" y="256" width="4" height="3" fill="#333"/>
        <circle cx="488" cy="246" r="5" fill="#ffd27a" opacity=".85"/><path d="M488,251 V258" stroke="#777" stroke-width="2"/>
        <rect x="446" y="263" width="3" height="28" fill="#555"/><rect x="489" y="263" width="3" height="28" fill="#555"/>
        <text x="470" y="219" font-size="9" fill="#cfd8e2" text-anchor="middle" font-family="system-ui,sans-serif" letter-spacing="2">OFFICE</text></g>
      <!-- werkbank + gereedschapsbord -->
      <g><rect x="520" y="200" width="78" height="52" fill="#3b4049" stroke="#555c66"/>
        <g stroke="#c8ced6" stroke-width="3" stroke-linecap="round"><path d="M530,210 V236"/><path d="M540,208 L546,240"/><path d="M556,210 V230 M552,210 H560"/><path d="M570,208 V238"/><path d="M582,212 L590,234"/></g>
        <circle cx="584" cy="242" r="5" fill="none" stroke="#c8ced6" stroke-width="2.5"/>
        <rect x="518" y="266" width="82" height="6" fill="#7a5a3a"/><rect x="522" y="272" width="4" height="22" fill="#555"/><rect x="592" y="272" width="4" height="22" fill="#555"/>
        <rect x="532" y="276" width="34" height="18" rx="2" fill="#c62f2f"/><path d="M532,282 H566 M532,288 H566" stroke="#7d1b1b"/><rect x="548" y="258" width="22" height="8" fill="#e0741f"/></g>
      <!-- werkbrug -->
      <g><rect x="612" y="206" width="9" height="88" fill="#e3b21b"/><rect x="699" y="206" width="9" height="88" fill="#e3b21b"/><rect x="606" y="202" width="108" height="6" fill="#c99a12"/>
        <path d="M621,262 L650,266 M699,262 L670,266" stroke="#9aa1a9" stroke-width="4"/>
        <path d="M624,258 L636,246 H684 L696,258 Z" fill="#30353c" opacity=".85"/><circle cx="638" cy="262" r="6" fill="#111"/><circle cx="682" cy="262" r="6" fill="#111"/>
        <rect x="640" y="286" width="40" height="6" rx="2" fill="#4a5058"/></g>
      <!-- stalling -->
      <g><path d="M716,330 L722,294 M752,330 L756,294 M778,330 L780,294" stroke="#e8e8e8" stroke-width="2" opacity=".7"/>
        <rect x="722" y="214" width="18" height="18" rx="3" fill="#2f6fde"/><text x="731" y="228" font-size="13" fill="#fff" text-anchor="middle" font-weight="700" font-family="system-ui,sans-serif">P</text>
        <path d="M720,294 Q728,262 752,260 Q772,262 778,294 Z" fill="#5a4a3a" opacity=".9"/><path d="M728,280 Q750,270 772,282" stroke="#3f342a" stroke-width="2" fill="none"/></g>
      <rect x="${DOOR.x}" y="${DOOR.y}" width="${DOOR.w}" height="${DOOR.h}" fill="#000" class="h79-donker"/>
    </g>
    <!-- poort (rolpoort) -->
    <g clip-path="url(#h79-opening)"><g class="h79-poort"><rect x="${DOOR.x}" y="${DOOR.y}" width="${DOOR.w}" height="${DOOR.h}" fill="#7d858e"/>${lamellen}<rect x="${DOOR.x + DOOR.w / 2 - 14}" y="${DOOR.y + DOOR.h - 10}" width="28" height="4" rx="2" fill="#5d646c"/></g></g>
    <rect x="${DOOR.x - 8}" y="${DOOR.y - 14}" width="${DOOR.w + 16}" height="14" rx="3" fill="#3a3f46"/>
    <path d="M${DOOR.x - 8},${DOOR.y} V330 M${DOOR.x + DOOR.w + 8},${DOOR.y} V330" stroke="#e0741f" stroke-width="6"/>
    <path d="M${DOOR.x - 8},${DOOR.y} V330 M${DOOR.x + DOOR.w + 8},${DOOR.y} V330" stroke="#1d2024" stroke-width="6" stroke-dasharray="10 10"/>
    <!-- neon -->
    <g class="h79-neon" font-family="DejaVu Sans, Arial Black, Arial, sans-serif" font-weight="800" text-anchor="middle" filter="url(#h79-gloed)">
      <rect x="452" y="98" width="296" height="54" rx="10" fill="#0b0d12" opacity=".75"/>
      <text x="566" y="140" font-size="40" fill="none" stroke="#5ff4ff" stroke-width="2.6" letter-spacing="3" class="h79-neon-a">HANGAR</text>
      <text x="706" y="140" font-size="40" fill="none" stroke="#ff7a1a" stroke-width="2.8" class="h79-neon-b">79</text>
    </g>
    <!-- lantaarns -->
    ${[150, 1050].map((x) => `<g><rect x="${x}" y="250" width="5" height="120" fill="#22252b"/><path d="M${x + 2},252 h22" stroke="#22252b" stroke-width="4"/><circle cx="${x + 24}" cy="256" r="5" fill="#ffe7a8" filter="url(#h79-gloed)"/></g>`).join("")}
    <!-- oprit + weg -->
    <path d="M${DOOR.x - 10},332 L${DOOR.x - 50},376 H${DOOR.x + DOOR.w + 50} L${DOOR.x + DOOR.w + 10},332 Z" fill="#4a4f57"/>
    <path d="M${DOOR.x},332 L${DOOR.x - 40},376 H${DOOR.x + DOOR.w + 40} L${DOOR.x + DOOR.w},332 Z" fill="url(#h79-licht)" class="h79-spill" opacity="0"/>
    <rect x="0" y="372" width="${W}" height="${H - 372}" fill="#1f2226"/>
    <path d="M0,374 H${W}" stroke="#555b63" stroke-width="3"/>
    <path d="M0,428 H${W}" stroke="#d7d9dc" stroke-width="3" stroke-dasharray="34 26" opacity=".55"/>
    <g opacity=".16"><ellipse cx="600" cy="392" rx="170" ry="9" fill="#ff7a1a" class="h79-reflectie"/></g>
    <g class="h79-voertuigen" clip-path="url(#h79-binnen)"></g>
  </svg></div>`;
}

// ------------------------------------------------------------------ animatie
const gemak = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const uit = (t) => 1 - (1 - t) ** 3;
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));

export function startHangar(root) {
  const el = root.querySelector(".h79"); if (!el) return;
  const svg = el.querySelector("svg"), laag = svg.querySelector(".h79-voertuigen"), poort = svg.querySelector(".h79-poort");
  const donker = svg.querySelector(".h79-donker"), spill = svg.querySelector(".h79-spill"), clip = svg.querySelector(".h79-cliprect");
  const rustig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let open = 0, zichtbaar = true, gestopt = false;
  const zetPoort = (o) => { open = o; poort.setAttribute("transform", `translate(0 ${-o * (DOOR.h - 6)})`); donker.setAttribute("opacity", String(0.55 * (1 - o))); spill.setAttribute("opacity", String(o)); };
  zetPoort(rustig ? 1 : 0);
  if (rustig) { laag.innerHTML = `<g transform="translate(250 ${ROAD})">${CAPRI}</g><g transform="translate(830 ${ROAD})">${CAMPER}</g>`; return; }

  const io = new IntersectionObserver(([x]) => { zichtbaar = x.isIntersecting; }, { threshold: 0.05 }); io.observe(el);
  const leeft = () => document.body.contains(el);
  // tween: wacht ook als de scène buiten beeld of het tabblad verborgen is
  const tween = (ms, f) => new Promise((klaar) => {
    let t0 = null, gepauzeerd = 0, laatst = 0;
    const stap = (nu) => {
      if (!leeft()) { gestopt = true; io.disconnect(); return klaar(); }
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
  const plaats = (g, x, y, s, naarRechts) => g.setAttribute("transform", `translate(${x} ${y}) scale(${naarRechts ? s : -s} ${s})`);
  const zetClip = (x, w) => { clip.setAttribute("x", x); clip.setAttribute("width", w); };
  const opening = async (doel) => { const van = open; if (van === doel) return; await tween(1500, (t) => zetPoort(van + (doel - van) * gemak(t))); };
  const lengte = (v) => v.achter + v.voor;

  async function voorbij(v, rechts) {
    const g = maak(v), L = lengte(v), van = rechts ? -v.voor - 40 : W + v.voor + 40, naar = rechts ? W + v.achter + 40 : -v.achter - 40;
    const ms = (W + L + 80) / (0.16 + Math.random() * 0.08);
    await tween(ms, (t) => plaats(g, van + (naar - van) * t, ROAD, 1, rechts));
    g.remove();
  }
  async function naarBinnen(v, rechts) {
    const g = maak(v), midden = DOOR.x + DOOR.w / 2;
    const stop = rechts ? midden - (v.voor - v.achter) / 2 : midden + (v.voor - v.achter) / 2;
    const van = rechts ? -v.voor - 40 : W + v.voor + 40;
    const poortOpen = opening(1);
    await tween(Math.abs(stop - van) / 0.2, (t) => plaats(g, van + (stop - van) * uit(t), ROAD, 1, rechts));
    await poortOpen; await wacht(400);
    await tween(1900, (t) => {
      const e = gemak(t), s = 1 - 0.45 * e;
      plaats(g, stop + (midden - stop) * e * 0.4, ROAD - (ROAD - 326) * e, s, rechts);
      zetClip(0 + DOOR.x * Math.min(1, t * 2.2), W - (W - DOOR.w) * Math.min(1, t * 2.2));
      g.setAttribute("opacity", String(1 - Math.max(0, (t - 0.75) * 4)));
    });
    g.remove(); zetClip(0, W); binnen.add(v.id);
    await wacht(2200 + Math.random() * 2500);
    await opening(0);
  }
  async function naarBuiten(v, rechts) {
    const g = maak(v), midden = DOOR.x + DOOR.w / 2;
    await opening(1); await wacht(500);
    zetClip(DOOR.x, DOOR.w);
    await tween(1700, (t) => {
      const e = gemak(t), s = 0.55 + 0.45 * e;
      plaats(g, midden - (rechts ? 1 : -1) * ((v.voor - v.achter) / 2) * e, 326 + (ROAD - 326) * e, s, rechts);
      zetClip(DOOR.x * (1 - Math.max(0, t - 0.45) / 0.55), DOOR.w + (W - DOOR.w) * Math.max(0, t - 0.45) / 0.55);
      g.setAttribute("opacity", String(Math.min(1, t * 4)));
    });
    zetClip(0, W); binnen.delete(v.id);
    const sluit = (async () => { await wacht(900); await opening(0); })();
    const x0 = midden - (rechts ? 1 : -1) * (v.voor - v.achter) / 2, naar = rechts ? W + v.achter + 40 : -v.achter - 40;
    await tween(Math.abs(naar - x0) / 0.17, (t) => plaats(g, x0 + (naar - x0) * (t * t), ROAD, 1, rechts));
    g.remove(); await sluit;
  }
  const kies = (l) => { let r = Math.random() * l.reduce((s, v) => s + v.kans, 0); for (const v of l) { r -= v.kans; if (r <= 0) return v; } return l[0]; };

  (async () => {
    await wacht(700);
    let vorige = null;
    while (!gestopt && leeft()) {
      const v = kies(VOERTUIGEN.filter((x) => x.id !== vorige)); vorige = v.id;
      const rechts = Math.random() < 0.55;
      if (binnen.has(v.id)) await naarBuiten(v, rechts);
      else if (v.id === "multivan" ? Math.random() < 0.5 : Math.random() < 0.3) await voorbij(v, rechts);
      else await naarBinnen(v, rechts);
      await wacht(900 + Math.random() * 4200);
    }
  })();
}
