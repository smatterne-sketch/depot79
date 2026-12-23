// Depot 79 — router en schil. Schermen staan in views/.
import { e, NAVICOON, toast } from "./ui.js";
import { garageView } from "./views/garage.js";
import { voertuigView } from "./views/voertuig.js";
import { storingView } from "./views/storing.js";
import { logView, metingView } from "./views/log.js";
import { kostenView } from "./views/kosten.js";
import { exportView } from "./views/export.js";
import { verhaalView, fotoboekView, deelView } from "./views/verhaal.js";

const ROUTES = [
  [/^\/?$/, garageView, "garage"],
  [/^\/v\/([\w-]+)\/storing\/([\w-]+)$/, (m) => storingView(m[1], m[2]), "garage"],
  [/^\/v\/([\w-]+)\/log\/([\w-]+)$/, (m) => logView(m[1], m[2], m.query), "garage"],
  [/^\/v\/([\w-]+)\/meting\/([\w-]+)$/, (m) => metingView(m[1], m[2]), "garage"],
  [/^\/v\/([\w-]+)\/verhaal\/([\w-]+)$/, (m) => verhaalView(m[1], m[2]), "garage"],
  [/^\/v\/([\w-]+)\/fotoboek$/, (m) => fotoboekView(m[1], m.query), "garage"],
  [/^\/deel$/, (m) => deelView(m), "garage"],
  [/^\/v\/([\w-]+)(?:\/(\w+))?$/, (m) => voertuigView(m[1], m[2] || "overzicht"), "garage"],
  [/^\/kosten$/, kostenView, "kosten"],
  [/^\/export$/, exportView, "export"],
];

const thema = localStorage.getItem("depot79-thema") || (matchMedia("(prefers-color-scheme: dark)").matches ? "donker" : "licht");
document.documentElement.dataset.thema = thema;

function nav(actief) {
  const item = (k, href, label) => `<a href="${href}" class="${actief === k ? "actief" : ""}" data-nav="${k}">${NAVICOON[k]}<span>${label}</span></a>`;
  return item("garage", "#/", "Garage") + item("kosten", "#/kosten", "Facturen") + item("export", "#/export", "AI-export");
}

let bezig = 0;
export async function toon() {
  const [padRuw, qs = ""] = location.hash.replace(/^#/, "").split("?");
  const pad = padRuw || "/";
  const nr = ++bezig;
  const main = document.querySelector("main");
  for (const [re, view, navk] of ROUTES) {
    const m = pad.match(re); if (!m) continue;
    m.query = new URLSearchParams(qs);
    document.querySelector(".nav").innerHTML = nav(navk);
    try {
      const v = await view(m);
      if (nr !== bezig) return;
      const kop = document.querySelector(".kop");
      kop.innerHTML = `${v.terug ? `<button class="terug" aria-label="Terug" data-terug="${e(v.terug)}">‹</button>` : `<div class="logo"><span class="badge79">79</span></div>`}
        <div class="titel"><h1>${e(v.titel)}</h1>${v.sub ? `<div class="zacht">${e(v.sub)}</div>` : ""}</div>${v.kopRechts || ""}`;
      kop.querySelector("[data-terug]")?.addEventListener("click", (ev) => { location.hash = ev.currentTarget.dataset.terug; });
      document.title = v.titel === "Depot 79" ? "Depot 79" : `${v.titel} · Depot 79`;
      document.body.classList.toggle("film-modus", !!v.volScherm);
      main.innerHTML = v.html;
      v.bind?.(main);
      if (!v.behoudScroll) window.scrollTo(0, 0);
    } catch (x) {
      main.innerHTML = `<div class="melding rood"><b>Kon dit scherm niet laden.</b><br>${e(x.message)}</div><p><a class="knop" href="#/">Naar de garage</a></p>`;
    }
    return;
  }
  location.hash = "#/";
}
export const herlaad = () => toon();

window.addEventListener("hashchange", toon);
document.addEventListener("click", (ev) => { const a = ev.target.closest("[data-href]"); if (a && !ev.target.closest("a,button,input,label")) location.hash = a.dataset.href; });
window.addEventListener("unhandledrejection", (ev) => toast(ev.reason?.message || "Er ging iets mis", true));
toon();
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
