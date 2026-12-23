import puppeteer from "puppeteer-core";
import http from "node:http"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { maakApp } from "../server/server.mjs";
const stijl = process.argv[2] || "steeg";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ft-"));
const app = maakApp({ vaultDir: tmp + "/v", priveDir: tmp + "/p", seedDir: "seed/data", toegang: "open" });
const srv = http.createServer(app.handler); await new Promise((r) => srv.listen(0, r));
const b = await puppeteer.launch({ executablePath: "/tmp/chrome.sh", headless: true, args: ["--no-sandbox"] });
const fouten = [];
const p = await b.newPage(); await p.setViewport({ width: 1024, height: 900 });
p.on("pageerror", (x) => fouten.push(x.message)); p.on("console", (m) => m.type() === "error" && fouten.push(m.text()));
await p.evaluateOnNewDocument((s) => localStorage.setItem("depot79-stijl", s), stijl);
await p.goto(`http://127.0.0.1:${srv.address().port}/#/`, { waitUntil: "networkidle0" });
const tijden = [1.5, 4, 6, 8, 10, 13, 16, 20]; let vorig = 0;
for (const t of tijden) { await new Promise((r) => setTimeout(r, (t - vorig) * 1000)); vorig = t; await p.screenshot({ path: `/tmp/f-${stijl}-${t}.png`, clip: { x: 0, y: 70, width: 1024, height: 683 } }); }
console.log("fouten", fouten); await b.close(); srv.close();
