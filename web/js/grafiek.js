// Lijngrafiek op canvas: gevraagd vs. werkelijk, afwijkingen gemarkeerd, eenheden altijd zichtbaar.
// Tik/sleep op de grafiek om de waarden op dat moment te zien.
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

export function tekenGrafiek(canvas, cfg) {
  const { t, lijnen, spans = [], links = "", rechts = "", xEenheid = "s" } = cfg;
  let cursor = null;
  const teken = () => {
    const dpr = window.devicePixelRatio || 1, W = canvas.clientWidth, H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    const c = canvas.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const L = 58, R = lijnen.some((l) => l.as === "r") ? 50 : 14, T = 14, B = 30, pw = W - L - R, ph = H - T - B;
    const t0 = t[0] ?? 0, t1 = t[t.length - 1] ?? 1;
    const bereik = (as) => {
      let lo = Infinity, hi = -Infinity;
      for (const l of lijnen.filter((x) => (x.as || "l") === as)) for (const v of l.data) if (v !== null && Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      if (!Number.isFinite(lo)) return null;
      if (hi === lo) { hi += 1; lo -= 1; }
      const marge = (hi - lo) * 0.06; lo = Math.max(lo > 0 ? 0 : lo - marge, lo - marge); hi += marge;
      if (lo > 0 && lo < (hi - lo) * 0.6) lo = 0;
      return [lo, hi];
    };
    const yl = bereik("l"), yr = bereik("r");
    const X = (x) => L + ((x - t0) / (t1 - t0 || 1)) * pw;
    const Y = (v, b) => T + ph - ((v - b[0]) / (b[1] - b[0])) * ph;
    const lijn = css("--lijn"), zacht = css("--zacht");
    c.font = "12px system-ui, sans-serif"; c.fillStyle = zacht; c.strokeStyle = lijn; c.lineWidth = 1;
    // afwijkingen
    for (const s of spans) { c.fillStyle = s.kleur; c.fillRect(X(s.t0), T, Math.max(3, X(s.t1) - X(s.t0)), ph); }
    // raster + assen
    c.fillStyle = zacht;
    const ticks = (b, n = 5) => { const stap = nice((b[1] - b[0]) / n); const uit = []; for (let v = Math.ceil(b[0] / stap) * stap; v <= b[1]; v += stap) uit.push(v); return uit; };
    if (yl) for (const v of ticks(yl)) { const y = Y(v, yl); c.beginPath(); c.moveTo(L, y); c.lineTo(L + pw, y); c.stroke(); c.textAlign = "right"; c.fillText(fmt(v), L - 6, y + 4); }
    if (yr) for (const v of ticks(yr)) { const y = Y(v, yr); c.textAlign = "left"; c.fillText(fmt(v), L + pw + 6, y + 4); }
    for (const v of ticks([t0, t1], Math.max(3, Math.floor(pw / 90)))) { const x = X(v); c.textAlign = "center"; c.fillText(`${fmt(v)} ${xEenheid}`, x, H - 10); }
    c.save(); c.translate(12, T + ph / 2); c.rotate(-Math.PI / 2); c.textAlign = "center"; c.fillText(links, 0, 0); c.restore();
    if (rechts && yr) { c.save(); c.translate(W - 6, T + ph / 2); c.rotate(-Math.PI / 2); c.textAlign = "center"; c.fillText(rechts, 0, 0); c.restore(); }
    // lijnen
    for (const l of lijnen) {
      const b = (l.as || "l") === "r" ? yr : yl; if (!b) continue;
      c.strokeStyle = l.kleur; c.lineWidth = l.dik || 2.2; c.setLineDash(l.stippel ? [6, 5] : []); c.beginPath();
      let pen = false;
      for (let i = 0; i < t.length; i++) { const v = l.data[i]; if (v === null || !Number.isFinite(v)) { pen = false; continue; } const x = X(t[i]), y = Y(v, b); pen ? c.lineTo(x, y) : c.moveTo(x, y); pen = true; }
      c.stroke();
    }
    c.setLineDash([]);
    // cursor
    if (cursor !== null) {
      let i = 0; for (let k = 0; k < t.length; k++) if (Math.abs(t[k] - cursor) < Math.abs(t[i] - cursor)) i = k;
      const x = X(t[i]); c.strokeStyle = css("--tekst"); c.lineWidth = 1; c.beginPath(); c.moveTo(x, T); c.lineTo(x, T + ph); c.stroke();
      const regels = [`${fmt(t[i])} ${xEenheid}`, ...lijnen.filter((l) => l.data[i] !== null && l.data[i] !== undefined).map((l) => [l.kleur, `${l.naam}: ${fmt(l.data[i])} ${l.eenheid || ""}`])];
      c.font = "13px system-ui, sans-serif";
      const bw = Math.max(...regels.map((r) => c.measureText(typeof r === "string" ? r : r[1]).width)) + 30, bh = regels.length * 18 + 10;
      let bx = x + 10; if (bx + bw > W - 4) bx = x - bw - 10;
      c.fillStyle = css("--kaart"); c.strokeStyle = lijn; c.beginPath(); c.roundRect(bx, T + 4, bw, bh, 8); c.fill(); c.stroke();
      regels.forEach((r, k) => {
        const y = T + 22 + k * 18;
        if (typeof r === "string") { c.fillStyle = css("--tekst"); c.textAlign = "left"; c.fillText(r, bx + 10, y); }
        else { c.fillStyle = r[0]; c.fillRect(bx + 8, y - 8, 10, 4); c.fillStyle = css("--tekst"); c.textAlign = "left"; c.fillText(r[1], bx + 24, y); }
      });
    }
    canvas._X = { L, pw, t0, t1 };
  };
  const zet = (ev) => {
    const r = canvas.getBoundingClientRect(), p = canvas._X; if (!p) return;
    const x = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left;
    cursor = p.t0 + ((x - p.L) / p.pw) * (p.t1 - p.t0); teken();
  };
  canvas.onpointerdown = zet; canvas.onpointermove = (ev) => { if (ev.buttons || ev.pointerType === "mouse") zet(ev); };
  canvas.onpointerleave = () => { cursor = null; teken(); };
  teken();
  const ro = new ResizeObserver(() => teken()); ro.observe(canvas);
  return { teken };
}
function nice(x) { const p = 10 ** Math.floor(Math.log10(x || 1)), f = x / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; }
function fmt(v) { return Math.abs(v) >= 100 ? Math.round(v).toLocaleString("nl-BE") : (Math.round(v * 10) / 10).toLocaleString("nl-BE"); }

// Kleine trendgrafiek (laadstand/motoruren) uit handmatige metingen
export function tekenTrend(canvas, punten, eenheid) {
  const t = punten.map((p) => Date.parse(p.datum) / 864e5);
  const t0 = t[0] || 0;
  return tekenGrafiek(canvas, { t: t.map((x) => x - t0), lijnen: [{ data: punten.map((p) => p.waarde), kleur: css("--accent"), naam: eenheid, eenheid }], links: eenheid, xEenheid: "d" });
}
