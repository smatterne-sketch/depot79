// Vier garagestijlen voor het startscherm. Zelfde geometrie (poort, weg), dus de voertuig-animatie is gedeeld.
// Eigen tekeningen (SVG). Elke stijl: achtergrond, gebouw, binnenkant-variant, poort (rol of schuif), voorgrond, grond.
export const W = 1200, H = 440, ROAD = 418, DOOR = { x: 420, y: 168, w: 360, h: 162 };
const D = DOOR, rnd = (i, s = 1) => { const x = Math.sin(i * 12.9898 * s) * 43758.5453; return x - Math.floor(x); };
const reeks = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");

// ------------------------------------------------------------------ gedeelde binnenkant (kleuren per stijl)
export function binnen(p) {
  return `
  <rect x="${D.x}" y="${D.y}" width="${D.w}" height="${D.h}" fill="${p.wand}"/>
  ${p.wandExtra || ""}
  <path d="M${D.x},292 H${D.x + D.w} V330 H${D.x} Z" fill="${p.vloer}"/>
  ${[470, 600, 730].map((x) => `<rect x="${x - 34}" y="176" width="68" height="4" rx="2" fill="${p.licht}" class="h79-tl"/>`).join("")}
  <g><rect x="428" y="224" width="84" height="70" fill="${p.office || "#1d2b3a"}" stroke="${p.officeRand || "#8fa3b6"}" stroke-width="2"/><path d="M456,224 V294 M484,224 V294" stroke="${p.officeRand || "#8fa3b6"}" stroke-width="1.5"/>
    <rect x="440" y="258" width="56" height="5" fill="#a07850"/><rect x="452" y="242" width="22" height="14" rx="1" fill="#5fb3ff" class="h79-scherm"/><rect x="461" y="256" width="4" height="3" fill="#333"/>
    <circle cx="488" cy="246" r="5" fill="#ffd27a" opacity=".85"/><path d="M488,251 V258" stroke="#777" stroke-width="2"/>
    <rect x="446" y="263" width="3" height="28" fill="#555"/><rect x="489" y="263" width="3" height="28" fill="#555"/>
    <text x="470" y="219" font-size="9" fill="#cfd8e2" text-anchor="middle" font-family="system-ui,sans-serif" letter-spacing="2">OFFICE</text></g>
  <g><rect x="520" y="200" width="78" height="52" fill="${p.bord || "#3b4049"}" stroke="#555c66"/>
    <g stroke="#c8ced6" stroke-width="3" stroke-linecap="round"><path d="M530,210 V236"/><path d="M540,208 L546,240"/><path d="M556,210 V230 M552,210 H560"/><path d="M570,208 V238"/><path d="M582,212 L590,234"/></g>
    <circle cx="584" cy="242" r="5" fill="none" stroke="#c8ced6" stroke-width="2.5"/>
    <rect x="518" y="266" width="82" height="6" fill="#7a5a3a"/><rect x="522" y="272" width="4" height="22" fill="#555"/><rect x="592" y="272" width="4" height="22" fill="#555"/>
    <rect x="532" y="276" width="34" height="18" rx="2" fill="#c62f2f"/><path d="M532,282 H566 M532,288 H566" stroke="#7d1b1b"/><rect x="548" y="258" width="22" height="8" fill="#e0741f"/></g>
  <g><rect x="612" y="206" width="9" height="88" fill="#e3b21b"/><rect x="699" y="206" width="9" height="88" fill="#e3b21b"/><rect x="606" y="202" width="108" height="6" fill="#c99a12"/>
    <path d="M621,262 L650,266 M699,262 L670,266" stroke="#9aa1a9" stroke-width="4"/>
    <path d="M624,258 L636,246 H684 L696,258 Z" fill="#30353c" opacity=".85"/><circle cx="638" cy="262" r="6" fill="#111"/><circle cx="682" cy="262" r="6" fill="#111"/>
    <rect x="640" y="286" width="40" height="6" rx="2" fill="#4a5058"/></g>
  <g><path d="M716,330 L722,294 M752,330 L756,294 M778,330 L780,294" stroke="#e8e8e8" stroke-width="2" opacity=".7"/>
    <rect x="722" y="214" width="18" height="18" rx="3" fill="#2f6fde"/><text x="731" y="228" font-size="13" fill="#fff" text-anchor="middle" font-weight="700" font-family="system-ui,sans-serif">P</text>
    <path d="M720,294 Q728,262 752,260 Q772,262 778,294 Z" fill="#5a4a3a" opacity=".9"/><path d="M728,280 Q750,270 772,282" stroke="#3f342a" stroke-width="2" fill="none"/></g>
  ${p.extra || ""}`;
}

const rolpoort = (kleurA, kleurB, extra = "") => reeks(14, (i) => `<rect x="${D.x}" y="${D.y + i * 11.6}" width="${D.w}" height="10.6" fill="${i % 2 ? kleurA : kleurB}"/>`) + extra;
const lantaarn = (x, y, kleur = "#ffe7a8", paal = "#22252b") => `<g><rect x="${x}" y="${y}" width="5" height="${370 - y}" fill="${paal}"/><path d="M${x + 2},${y + 2} h22" stroke="${paal}" stroke-width="4"/><circle cx="${x + 24}" cy="${y + 6}" r="5" fill="${kleur}" filter="url(#h79-gloed)"/></g>`;
const oprit = (kleur) => `<path d="M${D.x - 10},332 L${D.x - 50},376 H${D.x + D.w + 50} L${D.x + D.w + 10},332 Z" fill="${kleur}"/>`;

export const STIJLEN = {
  // ---------------------------------------------------------------- 1. hangar (origineel)
  hangar: {
    naam: "Hangar", poort: "rol",
    foto: { dicht: "beelden/hangar-dicht.jpg", open: "beelden/hangar-open.jpg", W: 1536, H: 1024, DOOR: { x: 580, y: 402, w: 374, h: 240 }, ROAD: 975, S: 2.65, poort: "rol", licht: [0.66, 0.62, 0.78] },
    achtergrond: `
      <linearGradient id="h79-lucht" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1022"/><stop offset=".55" stop-color="#2a2550"/><stop offset="1" stop-color="#c2604a"/></linearGradient>
      <rect width="${W}" height="${H}" fill="url(#h79-lucht)"/>
      <g fill="#fff" opacity=".7">${[[80, 40], [210, 80], [330, 30], [520, 22], [700, 36], [860, 60], [1010, 28], [1130, 74], [960, 110], [150, 130]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.2 : 1.8}" class="h79-ster" style="animation-delay:${i * 0.7}s"/>`).join("")}</g>
      <path d="M0,300 Q120,240 260,270 T520,250 T800,262 T1060,240 T1200,262 V340 H0 Z" fill="#1b1d33"/>
      <path d="M0,320 Q200,290 400,305 T800,300 T1200,296 V380 H0 Z" fill="#151627"/>`,
    gebouw: `
      <linearGradient id="h79-gevel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a525c"/><stop offset="1" stop-color="#2c3138"/></linearGradient>
      <clipPath id="h79-gevelclip"><path d="M290,332 V132 Q600,26 910,132 V332 Z"/></clipPath>
      <path d="M290,332 V132 Q600,26 910,132 V332 Z" fill="url(#h79-gevel)"/>
      <g stroke="#000" stroke-opacity=".18" stroke-width="2" clip-path="url(#h79-gevelclip)">${reeks(49, (i) => `<line x1="${302 + i * 12.3}" y1="40" x2="${302 + i * 12.3}" y2="330"/>`)}</g>
      <path d="M286,134 Q600,22 914,134" stroke="#6b737c" stroke-width="8" fill="none" stroke-linecap="round"/>
      <rect x="290" y="326" width="620" height="8" fill="#22262b"/>`,
    binnen: { wand: "#262a31", vloer: "#565d66", licht: "#fff7dc" },
    poortSvg: rolpoort("#9aa3ad", "#a8b0b9", `<rect x="${D.x + D.w / 2 - 14}" y="${D.y + D.h - 10}" width="28" height="4" rx="2" fill="#5d646c"/>`),
    poortOnder: "#7d858e",
    voor: `
      <rect x="${D.x - 8}" y="${D.y - 14}" width="${D.w + 16}" height="14" rx="3" fill="#3a3f46"/>
      <path d="M${D.x - 8},${D.y} V330 M${D.x + D.w + 8},${D.y} V330" stroke="#e0741f" stroke-width="6"/>
      <path d="M${D.x - 8},${D.y} V330 M${D.x + D.w + 8},${D.y} V330" stroke="#1d2024" stroke-width="6" stroke-dasharray="10 10"/>
      <g font-family="DejaVu Sans, Arial Black, Arial, sans-serif" font-weight="800" text-anchor="middle" filter="url(#h79-gloed)">
        <rect x="452" y="98" width="296" height="54" rx="10" fill="#0b0d12" opacity=".75"/>
        <text x="566" y="140" font-size="40" fill="none" stroke="#5ff4ff" stroke-width="2.6" letter-spacing="3" class="h79-neon-a">HANGAR</text>
        <text x="706" y="140" font-size="40" fill="none" stroke="#ff7a1a" stroke-width="2.8" class="h79-neon-b">79</text></g>
      ${lantaarn(150, 250)}${lantaarn(1050, 250)}`,
    grond: `${oprit("#4a4f57")}<rect x="0" y="372" width="${W}" height="${H - 372}" fill="#1f2226"/><path d="M0,374 H${W}" stroke="#555b63" stroke-width="3"/>
      <path d="M0,428 H${W}" stroke="#d7d9dc" stroke-width="3" stroke-dasharray="34 26" opacity=".55"/>
      <g opacity=".16"><ellipse cx="600" cy="392" rx="170" ry="9" fill="#ff7a1a" class="h79-reflectie"/></g>`,
  },

  // ---------------------------------------------------------------- 2. old barn
  barn: {
    naam: "Old barn", poort: "schuif",
    foto: { dicht: "beelden/barn-dicht.jpg", open: "beelden/barn-open.jpg", W: 1536, H: 1024, DOOR: { x: 640, y: 485, w: 265, h: 188 }, ROAD: 985, S: 2.45, licht: [1, 0.98, 0.92],
      schuif: { y: 483, h: 192, L: { x: 635, w: 135, naar: 252 }, R: { x: 770, w: 135, naar: 1146 }, open: { x0: 400, x1: 1140, y: 476, h: 198 } } },
    achtergrond: `
      <linearGradient id="h79-lucht" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b4a7a"/><stop offset=".5" stop-color="#d98a4e"/><stop offset="1" stop-color="#f4c47a"/></linearGradient>
      <rect width="${W}" height="${H}" fill="url(#h79-lucht)"/>
      <circle cx="1010" cy="250" r="46" fill="#ffd98a" opacity=".85"/>
      <g fill="#fff3dc" opacity=".55">${reeks(5, (i) => `<ellipse cx="${120 + i * 230}" cy="${60 + (i % 2) * 30}" rx="${70 + i * 6}" ry="12" class="h79-wolk" style="animation-delay:-${i * 9}s"/>`)}</g>
      <path d="M0,290 Q150,250 330,272 T700,262 T1200,270 V380 H0 Z" fill="#6b7a3a"/>
      <path d="M0,312 Q260,286 520,302 T1200,296 V380 H0 Z" fill="#55622c"/>
      ${reeks(9, (i) => `<g transform="translate(${40 + i * 135 + (i > 3 ? 520 : 0) % 1200} ${284 + (i % 3) * 6})"><rect x="-3" y="0" width="6" height="22" fill="#3d2b1a"/><circle cx="0" cy="-8" r="${16 + (i % 3) * 4}" fill="#3e4a22"/></g>`)}
      <g stroke="#7a5a3a" stroke-width="3">${reeks(26, (i) => `<path d="M${i * 48},346 v26"/>`)}<path d="M0,352 H${W} M0,362 H${W}" stroke-width="2"/></g>`,
    gebouw: `
      <path d="M232,332 V160 L330,92 H870 L968,160 V332 Z" fill="#7b2e22"/>
      <g stroke="#4e1b14" stroke-width="2.5" opacity=".75">${reeks(46, (i) => `<line x1="${240 + i * 16}" y1="${i * 16 < 98 || i * 16 > 630 ? 150 : 96}" x2="${240 + i * 16}" y2="330"/>`)}</g>
      <path d="M222,164 L330,86 H870 L978,164" stroke="#3a2a20" stroke-width="12" fill="none" stroke-linejoin="round"/>
      <rect x="560" y="104" width="80" height="40" fill="#2a1a12" stroke="#efe6d4" stroke-width="5"/><path d="M560,104 L640,144 M640,104 L560,144" stroke="#efe6d4" stroke-width="3"/>
      <path d="M600,86 V54 M588,62 H612" stroke="#2a2a2a" stroke-width="3"/><path d="M600,54 l14,6 l-14,4 z" fill="#2a2a2a" class="h79-windvaan"/>
      <rect x="232" y="326" width="736" height="8" fill="#3a2a20"/>`,
    binnen: { wand: "#3b2a1e", vloer: "#6b5a45", licht: "#ffe2a8", office: "#3a2a1c", officeRand: "#c9a77a", bord: "#5a4330",
      wandExtra: `<g stroke="#2a1d14" stroke-width="2">${reeks(9, (i) => `<line x1="${D.x}" y1="${180 + i * 13}" x2="${D.x + D.w}" y2="${180 + i * 13}"/>`)}</g><path d="M${D.x},196 L${D.x + D.w},196" stroke="#5a4330" stroke-width="7"/>`,
      extra: `<g><rect x="760" y="300" width="16" height="12" fill="#d9b24a"/><path d="M760,304 h16 M760,308 h16" stroke="#b08a30"/></g>` },
    poortSvg: "", // schuifdeuren: zie poortL/poortR
    poortL: `<g><rect x="${D.x}" y="${D.y}" width="${D.w / 2}" height="${D.h}" fill="#8a3427" stroke="#efe6d4" stroke-width="6"/>
      <path d="M${D.x + 4},${D.y + 4} L${D.x + D.w / 2 - 4},${D.y + D.h - 4} M${D.x + D.w / 2 - 4},${D.y + 4} L${D.x + 4},${D.y + D.h - 4}" stroke="#efe6d4" stroke-width="5"/>
      ${reeks(10, (i) => `<line x1="${D.x + 10 + i * 17}" y1="${D.y + 4}" x2="${D.x + 10 + i * 17}" y2="${D.y + D.h - 4}" stroke="#5e2018" stroke-width="1.5" opacity=".6"/>`)}</g>`,
    poortR: `<g><rect x="${D.x + D.w / 2}" y="${D.y}" width="${D.w / 2}" height="${D.h}" fill="#8a3427" stroke="#efe6d4" stroke-width="6"/>
      <path d="M${D.x + D.w / 2 + 4},${D.y + 4} L${D.x + D.w - 4},${D.y + D.h - 4} M${D.x + D.w - 4},${D.y + 4} L${D.x + D.w / 2 + 4},${D.y + D.h - 4}" stroke="#efe6d4" stroke-width="5"/>
      ${reeks(10, (i) => `<line x1="${D.x + D.w / 2 + 10 + i * 17}" y1="${D.y + 4}" x2="${D.x + D.w / 2 + 10 + i * 17}" y2="${D.y + D.h - 4}" stroke="#5e2018" stroke-width="1.5" opacity=".6"/>`)}</g>`,
    voor: `
      <rect x="${D.x - 190}" y="${D.y - 12}" width="${D.w + 380}" height="7" rx="3" fill="#2a2a2a"/>
      <g transform="rotate(-1.2 600 75)"><rect x="474" y="54" width="252" height="40" rx="3" fill="#c9a26a" stroke="#5a3d22" stroke-width="3"/>
        ${reeks(3, (i) => `<line x1="474" y1="${66 + i * 12}" x2="726" y2="${66 + i * 12}" stroke="#a37e4a" stroke-width="1.2"/>`)}
        <text x="600" y="85" font-size="30" font-weight="800" text-anchor="middle" fill="#3b2412" font-family="DejaVu Serif, Georgia, serif" letter-spacing="4">HANGAR 79</text></g>
      <g filter="url(#h79-gloed)"><circle cx="410" cy="150" r="6" fill="#ffd27a" class="h79-lamp"/><circle cx="790" cy="150" r="6" fill="#ffd27a" class="h79-lamp" style="animation-delay:-1.3s"/></g>
      <path d="M402,140 h16 M782,140 h16" stroke="#2a2a2a" stroke-width="4"/>
      <g><rect x="160" y="300" width="56" height="34" rx="6" fill="#d8b45a"/><path d="M160,312 h56 M160,322 h56" stroke="#a8862f" stroke-width="2"/>
        <rect x="992" y="296" width="30" height="38" rx="3" fill="#6b4a2a"/><path d="M992,306 h30" stroke="#4a321c" stroke-width="3"/><circle cx="1050" cy="322" r="12" fill="none" stroke="#3a3a3a" stroke-width="4"/><path d="M1038,322 h-24 l-8,-10" stroke="#3a3a3a" stroke-width="3" fill="none"/></g>`,
    grond: `<path d="M${D.x - 10},332 L${D.x - 50},376 H${D.x + D.w + 50} L${D.x + D.w + 10},332 Z" fill="#8a7458"/>
      <rect x="0" y="372" width="${W}" height="${H - 372}" fill="#9b8462"/>
      <g fill="#7d6748">${reeks(60, (i) => `<circle cx="${rnd(i) * W}" cy="${380 + rnd(i, 2) * 56}" r="${1 + rnd(i, 3) * 2}"/>`)}</g>
      <path d="M0,404 C200,400 400,410 600,404 S1000,400 1200,406" stroke="#7a6446" stroke-width="10" fill="none" opacity=".5"/>
      <path d="M0,428 C200,424 400,434 600,428 S1000,424 1200,430" stroke="#7a6446" stroke-width="10" fill="none" opacity=".5"/>
      <g stroke="#6f8a3a" stroke-width="2">${reeks(40, (i) => `<path d="M${rnd(i, 5) * W},374 l${-3 + rnd(i, 6) * 6},-9"/>`)}</g>`,
  },

  // ---------------------------------------------------------------- 3. achterbuurt-werkplaats
  steeg: {
    naam: "Achterbuurt", poort: "rol",
    foto: { dicht: "beelden/achterbuurt-dicht.jpg", open: "beelden/achterbuurt-open.jpg", W: 1536, H: 1024, DOOR: { x: 604, y: 402, w: 352, h: 283 }, ROAD: 988, S: 2.85, poort: "rol", licht: [0.78, 0.64, 0.55] },
    achtergrond: `
      <linearGradient id="h79-lucht" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#11141a"/><stop offset="1" stop-color="#3a3530"/></linearGradient>
      <rect width="${W}" height="${H}" fill="url(#h79-lucht)"/>
      ${[[0, 70, 150], [150, 30, 130], [880, 50, 170], [1050, 90, 150]].map(([x, y, w], k) => `<g><rect x="${x}" y="${y}" width="${w}" height="${380 - y}" fill="${k % 2 ? "#2b2420" : "#352b25"}"/>
        ${reeks(Math.floor(w / 34) * 7, (i) => { const c = i % Math.floor(w / 34), r = Math.floor(i / Math.floor(w / 34)); const aan = rnd(i + k * 50) > 0.55; return `<rect x="${x + 10 + c * 34}" y="${y + 16 + r * 40}" width="18" height="24" fill="${aan ? "#f2c46b" : "#1a1715"}" opacity="${aan ? 0.85 : 1}" ${aan && rnd(i, 9) > 0.8 ? 'class="h79-raam"' : ""}/>`; })}
        <g stroke="#15110f" stroke-width="2" fill="none">${reeks(3, (r) => `<path d="M${x + w - 40},${y + 60 + r * 80} h34 v22 h-34 z M${x + w - 40},${y + 82 + r * 80} l34,-22"/>`)}</g></g>`).join("")}
      <g transform="translate(980 40)"><rect x="0" y="20" width="44" height="30" rx="4" fill="#3a2e26"/><path d="M-4,20 L22,0 L48,20" fill="#2a221c"/><path d="M6,50 l-4,26 M38,50 l4,26" stroke="#2a221c" stroke-width="3"/></g>
      <path d="M0,120 Q300,150 600,118 T1200,128" stroke="#0e0d0c" stroke-width="2" fill="none"/><path d="M0,100 Q320,128 640,96 T1200,110" stroke="#0e0d0c" stroke-width="1.5" fill="none"/>`,
    gebouw: `
      <pattern id="h79-baksteen" width="28" height="14" patternUnits="userSpaceOnUse"><rect width="28" height="14" fill="#6e3b2c"/><path d="M0,13.5 H28 M14,0 V7 M0,7 H28 M0,7 V14 M28,7 V14" stroke="#4a261c" stroke-width="1.5"/></pattern>
      <rect x="300" y="72" width="600" height="262" fill="url(#h79-baksteen)"/>
      <rect x="292" y="64" width="616" height="12" fill="#3a2a22"/>
      <g fill="#1a1715" stroke="#3a2a22" stroke-width="4">${[330, 810].map((x) => `<rect x="${x}" y="98" width="56" height="62"/>`).join("")}</g>
      <rect x="330" y="98" width="56" height="62" fill="#e9b85a" opacity=".55" class="h79-raam"/>
      <path d="M300,200 Q320,230 300,260" stroke="#2a1f1a" stroke-width="2" fill="none" opacity=".6"/>
      <g stroke="#2a2a2a" stroke-width="3" fill="none"><path d="M880,72 V330"/><path d="M880,110 h20 M880,180 h20"/></g>
      <g font-family="DejaVu Sans, sans-serif" font-weight="800" opacity=".75">
        <text x="330" y="300" font-size="26" fill="none" stroke="#3fb6a8" stroke-width="2.5" transform="rotate(-8 330 300)">SK8</text>
        <text x="820" y="290" font-size="20" fill="#d4508a" opacity=".7" transform="rotate(6 820 290)">79!</text></g>
      <rect x="300" y="326" width="600" height="8" fill="#2a2420"/>`,
    binnen: { wand: "#2f2b27", vloer: "#4c463f", licht: "#f4e9c8", bord: "#3a342e",
      wandExtra: `<g fill="#1f1c19" opacity=".6">${reeks(5, (i) => `<circle cx="${D.x + 40 + i * 70}" cy="${200 + (i % 2) * 20}" r="${10 + i * 3}"/>`)}</g>`,
      extra: `<g><circle cx="770" cy="318" r="11" fill="#1a1a1a" stroke="#333" stroke-width="3"/><circle cx="770" cy="300" r="11" fill="#1a1a1a" stroke="#333" stroke-width="3"/><circle cx="770" cy="282" r="11" fill="#1a1a1a" stroke="#333" stroke-width="3"/></g>` },
    poortSvg: rolpoort("#7a7064", "#857a6d", `<g font-family="DejaVu Sans, sans-serif" font-weight="800" opacity=".9">
      <text x="${D.x + 70}" y="${D.y + 100}" font-size="54" fill="#d4508a" stroke="#1a1a1a" stroke-width="2" transform="rotate(-6 ${D.x + 70} ${D.y + 100})">W8</text>
      <text x="${D.x + 200}" y="${D.y + 128}" font-size="40" fill="#3fb6a8" stroke="#1a1a1a" stroke-width="2" transform="rotate(4 ${D.x + 200} ${D.y + 128})">BMX</text>
      <path d="M${D.x + 30},${D.y + 40} q40,-20 80,0 t80,0" stroke="#f2c14e" stroke-width="5" fill="none"/></g>
      <g fill="#5a3a20" opacity=".5">${reeks(12, (i) => `<circle cx="${D.x + rnd(i, 4) * D.w}" cy="${D.y + rnd(i, 7) * D.h}" r="${2 + rnd(i, 8) * 5}"/>`)}</g>`),
    poortOnder: "#6b6257",
    voor: `
      <rect x="${D.x - 8}" y="${D.y - 14}" width="${D.w + 16}" height="14" fill="#2a2a2a"/>
      <path d="M${D.x - 6},${D.y} V330 M${D.x + D.w + 6},${D.y} V330" stroke="#3a3a3a" stroke-width="8"/>
      <g><rect x="470" y="104" width="260" height="50" fill="#141414" stroke="#444" stroke-width="3"/>
        <g font-family="DejaVu Sans, Arial Black, sans-serif" font-weight="800" font-size="34" text-anchor="middle">
          <text x="600" y="142" fill="#ffe9b0" class="h79-lichtbak">HANGAR<tspan class="h79-kapot">7</tspan>9</text></g></g>
      <path d="M520,104 L500,80 M680,104 L700,80" stroke="#333" stroke-width="2"/>
      ${lantaarn(220, 240, "#ff9a3c", "#1d1d1d")}
      <g><rect x="960" y="290" width="44" height="44" rx="3" fill="#2f4a3a"/><rect x="956" y="284" width="52" height="8" rx="2" fill="#26392d"/>
        <rect x="236" y="306" width="30" height="28" fill="#5a5a5a"/><circle cx="1050" cy="328" r="12" fill="#1a1a1a" stroke="#333" stroke-width="3"/><circle cx="1076" cy="328" r="12" fill="#1a1a1a" stroke="#333" stroke-width="3"/><circle cx="1063" cy="306" r="12" fill="#1a1a1a" stroke="#333" stroke-width="3"/></g>
      <g class="h79-kat"><path d="M1006,284 q4,-10 10,0 q6,-10 10,0 v10 h-20 z" fill="#111"/><path d="M1026,290 q10,-2 12,-14" stroke="#111" stroke-width="3" fill="none"/></g>`,
    grond: `${oprit("#3f3b37")}<rect x="0" y="372" width="${W}" height="${H - 372}" fill="#2a2725"/>
      <path d="M0,374 H${W}" stroke="#46413c" stroke-width="3"/>
      <g stroke="#1a1816" stroke-width="2" fill="none">${reeks(10, (i) => `<path d="M${rnd(i, 11) * W},${380 + rnd(i, 12) * 40} l${18 + rnd(i) * 20},${6 - rnd(i, 3) * 12} l${12},${8}"/>`)}</g>
      <ellipse cx="280" cy="410" rx="70" ry="7" fill="#4a5a6a" opacity=".45"/><ellipse cx="280" cy="410" rx="26" ry="3" fill="#ff9a3c" opacity=".35" class="h79-reflectie"/>
      <ellipse cx="900" cy="424" rx="50" ry="5" fill="#4a5a6a" opacity=".35"/>`,
  },

  // ---------------------------------------------------------------- 4. Hong Kong hotspot
  hk: {
    naam: "Hong Kong", poort: "rol",
    foto: { dicht: "beelden/hongkong-dicht.jpg", open: "beelden/hongkong-open.jpg", W: 1536, H: 1024, DOOR: { x: 540, y: 460, w: 458, h: 228 }, ROAD: 985, S: 2.75, poort: "rol", licht: [0.66, 0.56, 0.74] },
    achtergrond: `
      <linearGradient id="h79-lucht" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05060f"/><stop offset=".7" stop-color="#1b0f2e"/><stop offset="1" stop-color="#3a1640"/></linearGradient>
      <rect width="${W}" height="${H}" fill="url(#h79-lucht)"/>
      ${reeks(16, (k) => { const x = k * 78 - 20, hgt = 160 + rnd(k, 3) * 200, y = 380 - hgt, w = 60 + rnd(k, 4) * 30, kol = Math.floor(w / 12); return `<g><rect x="${x}" y="${y}" width="${w}" height="${hgt}" fill="${k % 2 ? "#141428" : "#1a1832"}"/>
        ${reeks(kol * Math.floor(hgt / 16), (i) => { const c = i % kol, r = Math.floor(i / kol); return rnd(i + k * 97) > 0.62 ? `<rect x="${x + 4 + c * 12}" y="${y + 6 + r * 16}" width="6" height="8" fill="${rnd(i, k + 2) > 0.7 ? "#9fe8ff" : "#ffd98a"}" opacity=".75"/>` : ""; })}</g>`; })}
      ${[[90, 150, "#ff3fa4", 26, 120], [235, 120, "#3ff4ff", 22, 150], [1150, 180, "#ffe13f", 24, 130], [1080, 160, "#5dff7a", 22, 110], [1010, 70, "#ff3fa4", 30, 60]].map(([x, y, c, w, h], i) => `<g filter="url(#h79-gloed)" class="${i % 2 ? "h79-neon-a" : "h79-neon-b"}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="none" stroke="${c}" stroke-width="2.5"/>
        ${reeks(Math.floor(h / 22), (r) => `<rect x="${x + 6}" y="${y + 6 + r * 22}" width="${w - 12}" height="12" rx="2" fill="none" stroke="${c}" stroke-width="1.6"/>`)}</g>`).join("")}
      <g filter="url(#h79-gloed)" class="h79-neon-b"><rect x="150" y="80" width="90" height="28" rx="6" fill="none" stroke="#3ff4ff" stroke-width="2.5"/><circle cx="170" cy="94" r="6" fill="none" stroke="#ff3fa4" stroke-width="2"/></g>`,
    gebouw: `
      <rect x="290" y="40" width="620" height="294" fill="#16182a"/>
      ${reeks(10 * 6, (i) => { const c = i % 10, r = Math.floor(i / 10); return `<rect x="${304 + c * 60}" y="${52 + r * 18}" width="44" height="10" fill="${rnd(i, 21) > 0.5 ? "#8fd9ff" : "#2a2d48"}" opacity="${rnd(i, 21) > 0.5 ? 0.6 : 1}"/>`; })}
      <rect x="290" y="156" width="620" height="6" fill="#ff3fa4" filter="url(#h79-gloed)" class="h79-ledstrip"/>
      <rect x="290" y="326" width="620" height="8" fill="#0c0d18"/>`,
    binnen: { wand: "#1d1f33", vloer: "#3c4160", licht: "#c9f3ff", office: "#102a3a", officeRand: "#3ff4ff", bord: "#272a45",
      wandExtra: `<rect x="${D.x}" y="${D.y + 26}" width="${D.w}" height="3" fill="#ff3fa4" opacity=".8"/>`,
      extra: `<path d="M${D.x},330 H${D.x + D.w}" stroke="#3ff4ff" stroke-width="2" opacity=".6"/>` },
    poortSvg: reeks(6, (i) => `<rect x="${D.x}" y="${D.y + i * 27}" width="${D.w}" height="26" fill="#9fdcff" opacity=".28" stroke="#c9d6e6" stroke-width="2"/>`),
    poortOnder: "transparent",
    voor: `
      <rect x="${D.x - 8}" y="${D.y - 10}" width="${D.w + 16}" height="10" fill="#0c0d18"/>
      <path d="M${D.x - 6},${D.y} V330 M${D.x + D.w + 6},${D.y} V330" stroke="#3ff4ff" stroke-width="3" filter="url(#h79-gloed)"/>
      <g font-family="DejaVu Sans, Arial Black, sans-serif" font-weight="800" text-anchor="middle" filter="url(#h79-gloed)">
        <text x="600" y="140" font-size="44" fill="none" stroke="#ff3fa4" stroke-width="2.8" letter-spacing="4" class="h79-neon-a">HANGAR79</text></g>
      <g filter="url(#h79-gloed)" class="h79-neon-b"><rect x="916" y="60" width="34" height="200" rx="5" fill="none" stroke="#ffe13f" stroke-width="2.5"/>
        <text x="933" y="96" font-size="24" font-weight="800" text-anchor="middle" fill="none" stroke="#ffe13f" stroke-width="1.6" font-family="DejaVu Sans, sans-serif">7</text>
        <text x="933" y="130" font-size="24" font-weight="800" text-anchor="middle" fill="none" stroke="#ffe13f" stroke-width="1.6" font-family="DejaVu Sans, sans-serif">9</text>
        <path d="M922,150 h22 M922,170 h22 M922,190 h22 M922,210 h22" stroke="#ffe13f" stroke-width="1.6"/></g>
      ${lantaarn(180, 230, "#c9f3ff", "#0c0d18")}`,
    grond: `${oprit("#24263a")}<rect x="0" y="372" width="${W}" height="${H - 372}" fill="#0f1020"/>
      <path d="M0,374 H${W}" stroke="#2a2d48" stroke-width="3"/>
      <g opacity=".35">${[[600, "#ff3fa4", 180], [110, "#ff3fa4", 30], [250, "#3ff4ff", 26], [945, "#ffe13f", 30], [1090, "#5dff7a", 26]].map(([x, c, w]) => `<rect x="${x - w / 2}" y="378" width="${w}" height="56" fill="${c}" opacity=".5" class="h79-reflectie"/>`).join("")}</g>
      <path d="M0,428 H${W}" stroke="#c9d6e6" stroke-width="3" stroke-dasharray="34 26" opacity=".35"/>`,
    regen: true,
  },
};

export const STIJL_VOLGORDE = ["hangar", "barn", "steeg", "hk"];
