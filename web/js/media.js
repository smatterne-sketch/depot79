// Foto's en video's: opnamedatum uit EXIF, verkleinde versies (canvas = zonder GPS/EXIF), videoposter, upload met voortgang.

// Opnamedatum (DateTimeOriginal) uit een JPEG. Geeft "YYYY-MM-DD" of null.
export async function exifDatum(file) {
  if (!/jpe?g/i.test(file.type) && !/\.jpe?g$/i.test(file.name)) return null;
  try {
    const buf = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
    if (buf.getUint16(0) !== 0xffd8) return null;
    let o = 2;
    while (o < buf.byteLength - 4) {
      const marker = buf.getUint16(o), len = buf.getUint16(o + 2);
      if (marker === 0xffe1 && buf.getUint32(o + 4) === 0x45786966) return leesTiff(buf, o + 10);
      o += 2 + len;
    }
  } catch { /* geen EXIF */ }
  return null;
}
function leesTiff(v, t) {
  const le = v.getUint16(t) === 0x4949, u16 = (p) => v.getUint16(p, le), u32 = (p) => v.getUint32(p, le);
  const ifd = (p, tag) => { const n = u16(p); for (let i = 0; i < n; i++) { const e = p + 2 + i * 12; if (u16(e) === tag) return e; } return null; };
  const ifd0 = t + u32(t + 4);
  const tekst = (e) => { const off = t + u32(e + 8); let s = ""; for (let i = 0; i < 19; i++) s += String.fromCharCode(v.getUint8(off + i)); return s; };
  const exifPtr = ifd(ifd0, 0x8769);
  let e = exifPtr ? ifd(t + u32(exifPtr + 8), 0x9003) : null; // DateTimeOriginal
  if (!e) e = ifd(ifd0, 0x0132); // DateTime
  if (!e) return null;
  const m = /^(\d{4}):(\d{2}):(\d{2})/.exec(tekst(e));
  return m && m[1] !== "0000" ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

const naarBlob = (c, q) => new Promise((r) => c.toBlob(r, "image/jpeg", q));
async function schaal(bron, bw, bh, max, q) {
  const f = Math.min(1, max / Math.max(bw, bh)), w = Math.round(bw * f), h = Math.round(bh * f);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  c.getContext("2d").drawImage(bron, 0, 0, w, h);
  return { blob: await naarBlob(c, q), w, h };
}

// Foto -> weergave (max 2000 px) + thumb (max 520 px). Origineel blijft bewaard als archief.
export async function fotoVersies(file) {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const weergave = await schaal(bmp, bmp.width, bmp.height, 2000, 0.85);
    const thumb = await schaal(bmp, bmp.width, bmp.height, 520, 0.8);
    bmp.close?.();
    return { weergave: weergave.blob, thumb: thumb.blob, breedte: weergave.w, hoogte: weergave.h };
  } catch { return null; } // bv. HEIC die deze browser niet kan lezen: dan alleen het origineel
}

// Video -> poster (frame op ±1 s) + duur. Lukt dat niet, dan zonder poster.
export function videoPoster(file) {
  return new Promise((klaar) => {
    const v = document.createElement("video"), url = URL.createObjectURL(file);
    let gedaan = false;
    const stop = (r) => { if (gedaan) return; gedaan = true; URL.revokeObjectURL(url); klaar(r); };
    v.muted = true; v.playsInline = true; v.preload = "metadata"; v.src = url;
    v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 2); };
    v.onseeked = async () => {
      try { const t = await schaal(v, v.videoWidth, v.videoHeight, 720, 0.8); stop({ thumb: t.blob, breedte: v.videoWidth, hoogte: v.videoHeight, duur: Math.round(v.duration) }); }
      catch { stop({ duur: Math.round(v.duration) || null }); }
    };
    v.onerror = () => stop(null);
    setTimeout(() => stop(null), 12000);
  });
}

// Upload met voortgang (grote video's). Geeft de ref terug.
export function uploadVoortgang(slug, blob, naam, bijVoortgang) {
  return new Promise((ok, nok) => {
    const x = new XMLHttpRequest();
    x.open("POST", `/api/upload?voertuig=${encodeURIComponent(slug)}&naam=${encodeURIComponent(naam)}`);
    x.upload.onprogress = (e) => e.lengthComputable && bijVoortgang?.(e.loaded, e.total);
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} x.status < 300 ? ok(j.ref) : nok(new Error(j.fout || `Upload mislukt (${x.status})`)); };
    x.onerror = () => nok(new Error("Upload onderbroken: geen verbinding"));
    x.send(blob);
  });
}

export const isVideo = (f) => /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm|3gp)$/i.test(f.name);
export const mediaUrl = (ref) => `/api/bestand/${encodeURIComponent(ref)}`;

// Verwerk een lijst bestanden tot media-items voor een moment.
export async function verwerkMedia(slug, bestanden, meld) {
  const uit = []; let datum = null;
  const totaal = bestanden.reduce((s, f) => s + f.size, 0); let klaarBytes = 0;
  for (const [i, f] of bestanden.entries()) {
    const label = `${i + 1}/${bestanden.length}`;
    const voortgang = (n) => meld?.(`Bezig ${label}: ${Math.round(((klaarBytes + n) / totaal) * 100)} %`);
    if (isVideo(f)) {
      meld?.(`Video ${label} voorbereiden…`);
      const p = await videoPoster(f);
      const ref = await uploadVoortgang(slug, f, f.name, voortgang);
      const thumb = p?.thumb ? await uploadVoortgang(slug, p.thumb, `poster-${f.name}.jpg`) : null;
      uit.push({ type: "video", ref, thumb, breedte: p?.breedte || null, hoogte: p?.hoogte || null, duur: p?.duur || null });
      datum ||= f.lastModified ? new Date(f.lastModified).toLocaleDateString("sv-SE") : null;
    } else {
      meld?.(`Foto ${label} voorbereiden…`);
      datum ||= await exifDatum(f);
      const vs = await fotoVersies(f);
      const ref = await uploadVoortgang(slug, f, f.name, voortgang);
      const weergave = vs ? await uploadVoortgang(slug, vs.weergave, `weergave-${f.name.replace(/\.\w+$/, "")}.jpg`) : ref;
      const thumb = vs ? await uploadVoortgang(slug, vs.thumb, `thumb-${f.name.replace(/\.\w+$/, "")}.jpg`) : ref;
      uit.push({ type: "foto", ref, weergave, thumb, breedte: vs?.breedte || null, hoogte: vs?.hoogte || null });
    }
    klaarBytes += f.size;
  }
  return { media: uit, datum };
}
