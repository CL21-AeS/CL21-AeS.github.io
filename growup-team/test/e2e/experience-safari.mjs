/* Experience: il giro completo della landing nel motore di Safari (WebKitGTK), contro le funzioni VERE del database su un Postgres locale
   (mai quello di Growup). Serve una copia di invito/ con l'indirizzo del database locale; il resto dei file è quello vero.
   È lo stesso motore di Safari, non un iPhone: condivisione e apertura di WhatsApp si provano dal telefono. Istruzioni in ../LEGGIMI.md */
import http from "http"; import fs from "fs"; import path from "path"; import { fileURLToPath } from "url"; import { execFile, execFileSync, spawn } from "child_process";
const BANCA = process.env.BANCA || "growup_experience", QUI = path.dirname(fileURLToPath(import.meta.url)), INVITO = path.join(QUI, "../../../invito"), CASA = "http://127.0.0.1:8766";
const MINI = process.env.MINIBROWSER || "/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser";
let ok = 0, ko = 0; const check = (c, m) => { c ? ok++ : (ko++, console.log("FAIL:", m)); }, dorme = ms => new Promise(r => setTimeout(r, ms));
const sql = q => execFileSync("psql", ["-XqAt", "-d", BANCA, "-v", "ON_ERROR_STOP=1", "-c", q]).toString().trim(), lit = v => v === null ? "null" : "'" + String(typeof v === "object" ? JSON.stringify(v) : v).replace(/'/g, "''") + "'";
const TIPI = { p_risposte:"jsonb", p_versione:"int", p_consenso:"boolean" }, avuti = [];
const rpc = (f, d) => new Promise((si, no) => execFile("psql", ["-XqAt", "-d", BANCA, "-v", "ON_ERROR_STOP=1", "-c", `set role anon; select public.${f}(${Object.keys(d).map(x => `${x} => ${lit(d[x])}::${TIPI[x] || "text"}`).join(", ")})`], (e, o, er) => e ? no(new Error(er)) : si(o.trim())));
const TIPO = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".webp":"image/webp", ".svg":"image/svg+xml", ".woff2":"font/woff2" }, VERO = "https://mxpuvmggexjyieylmfss.supabase.co";
const server = http.createServer(async (q, r) => { const u = new URL(q.url, CASA).pathname;
  if(u.startsWith("/rest/v1/rpc/")){ let b = ""; for await (const x of q) b += x; try{ const t = await rpc(u.split("/").pop().replace(/[^a-z_]/g, ""), JSON.parse(b)); avuti.push(t); r.writeHead(200, { "Content-Type":"application/json" }); return r.end(t); }catch(e){ console.log("RPC", e.message.slice(0, 200)); r.writeHead(500); return r.end("{}"); } }
  if(u === "/chat"){ r.writeHead(200, { "Content-Type":"text/html" }); return r.end("<p>finta chat"); }
  const f = path.join(INVITO, u.replace(/^\/invito\//, "/").replace(/\/$/, "/index.html")); if(!f.startsWith(INVITO) || !fs.existsSync(f)){ r.writeHead(404); return r.end(); }
  let c = fs.readFileSync(f); if(/\.(js|html)$/.test(f)) c = c.toString().replaceAll(VERO, CASA); r.writeHead(200, { "Content-Type":TIPO[path.extname(f)] || "application/octet-stream" }); r.end(c); });
await new Promise(r => server.listen(8766, "127.0.0.1", r));
/* un telefono: un WebKit a sé, con la sua memoria */
let porta = 4460; const aperti = [];
async function telefono(){ const P = ++porta, d = spawn("WebKitWebDriver", ["--port=" + P], { stdio:"ignore" }); aperti.push(d); await dorme(1000);
  const w = async (m, p, b) => { const r = await fetch(`http://127.0.0.1:${P}${p}`, { method:m, body:b ? JSON.stringify(b) : undefined }), j = await r.json(); if(!r.ok) throw new Error(JSON.stringify(j.value).slice(0, 300)); return j.value; };
  const s = await w("POST", "/session", { capabilities:{ alwaysMatch:{ "webkitgtk:browserOptions":{ binary:MINI, args:["--automation"] } } } }), S = "/session/" + s.sessionId; await w("POST", S + "/window/rect", { width:390, height:800 });
  const t = { js:(f, ...args) => w("POST", S + "/execute/sync", { script:`return (${f}).apply(null, arguments)`, args }),
    aspetta:async (f, cosa, ...a) => { for(let i = 0; i < 80; i++){ try{ if(await t.js(f, ...a)) return; }catch(e){} await dorme(100); } throw new Error("aspettavo: " + cosa); },
    apre:async u => { await w("POST", S + "/url", { url:"about:blank" }); avuti.length = 0; await w("POST", S + "/url", { url:u }); await t.aspetta(() => document.querySelector("main:not([aria-busy])"), "la pagina"); return avuti[0] ? JSON.parse(avuti[0]) : null; },
    tocca:async (css, n = 0) => { const l = await w("POST", S + "/elements", { using:"css selector", value:css }); await w("POST", `${S}/element/${Object.values(l[n])[0]}/click`, {}); }, scrive:async (css, v) => { const e = await w("POST", S + "/element", { using:"css selector", value:css }); await w("POST", `${S}/element/${Object.values(e)[0]}/value`, { text:v }); },
    url:() => w("GET", S + "/url"), indietro:() => w("POST", S + "/back", {}), foto:async n => fs.writeFileSync(path.join(QUI, n), Buffer.from(await w("GET", S + "/screenshot"), "base64")), chiudi:() => w("DELETE", S).catch(() => {}) };
  t.testo = () => t.js(() => document.body.textContent); t.c = css => t.js(s => document.querySelectorAll(s).length, css);
  t.passo = () => t.js(() => (document.querySelector(".passo") || {}).textContent || ""); t.condivide = () => t.js(() => { window.__s = []; Object.defineProperty(navigator, "share", { configurable:true, value:async d => { window.__s.push(d); } }); });
  t.risponde = async (da, a) => { for(let k = da; k <= a; k++){ await t.aspetta(n => document.querySelector(".passo") && document.querySelector(".passo").textContent.startsWith(n + " "), "la domanda " + k, k); await t.tocca(".scelta"); await t.tocca(".comandi .btn:last-child"); } };
  return t; }
const uid = "00000000-0000-0000-0000-00000000f002", io = sql("insert into partners (nome, stato, codice_amway, confermato_il, privacy_accettata_il) values ('Anna Prova','attivo','7999002',now(),now()) returning id");
sql(`insert into auth.users (id) values ('${uid}')`); sql(`insert into accessi (user_id, partner_id) values ('${uid}','${io}'); insert into experience_impostazioni (partner_id, attiva) values ('${io}', true)`);
const app = q => sql(`select set_config('request.jwt.claim.sub','${uid}',false), set_config('request.jwt.claims','{"sub":"${uid}","role":"authenticated"}',false); set role authenticated; ${q}`).split("\n").slice(1).join("\n");
const N = "390000000956", crea = nome => { const id = app(`select experience_crea(null, '${nome}', 'Anna', '${N}')`), [c, s] = sql(`select codice||' '||segno from experience_inviti where id='${id}'`).split(" "); return { id, link:`${CASA}/invito/#${c}`, qr:`${CASA}/invito/#${c}.${s}` }; };
try{
  const x = crea("Massimo Prova"), A = await telefono(), L = await telefono(), testo = `Ti giro questo invito: 6 domande, circa 2 minuti. ${x.link}`;
  // Massimo inquadra il QR
  let r = await A.apre(x.qr); check(r.numero === N && await A.url() === x.link, "dal QR arriva il numero e il segno sparisce dall'indirizzo (" + await A.url() + ")");
  check(await A.c(".scambio a") === 1 && await A.js(() => document.documentElement.scrollWidth <= innerWidth && [...document.images].every(i => i.complete && i.naturalWidth)), "la copertina con il riquadro, foto caricate, niente di lato"); await A.foto("safari-copertina.png");
  await A.condivide(); await A.tocca(".altro .testuale", 1); check(JSON.stringify(await A.js(() => window.__s)) === JSON.stringify([{ text:testo }]), "«Invia a un'altra persona»: testo e link senza segno");
  await A.tocca(".altro .testuale", 0); await A.tocca(".tardi .btn", 0); const s = await A.js(() => window.__s); check(s.length === 1 || s[1].url === x.link, "«Guarda più tardi» salva il link normale");
  const wa = new URL(await A.js(() => document.querySelector(".scambio a").href)); check(wa.origin + wa.pathname === "https://wa.me/" + N && wa.searchParams.get("text") === `Ciao Anna, sono Massimo. Ti lascio il mio numero. Qui resta anche il link dell'invito: ${x.link}`, "il pulsante apre la chat del Partner con il testo");
  await A.tocca(".btn.inizia"); await A.risponde(1, 3); await A.aspetta(() => document.querySelector(".passo").textContent.startsWith("4 "), "la 4");
  await A.indietro(); await A.aspetta(() => document.querySelector(".passo").textContent.startsWith("3 "), "Indietro del browser alla 3"); check(await A.c(".scelta input:checked") === 1, "Indietro del browser torna alla domanda prima, con la scelta"); await A.tocca(".comandi .btn:last-child");
  // riapre dal link che è nella chat
  r = await A.apre(x.link); check(r.numero === N && await A.passo() === "4 di 6", "riaprendo dal link nella chat riprende da dov'era (" + await A.passo() + ")");
  /* appena riaperto, l'Indietro del browser esce dalla pagina: Safari salta i passi aggiunti senza un tocco. Le risposte restano; il pulsante della pagina va */
  await A.tocca(".comandi .azzurro"); await A.aspetta(() => document.querySelector(".passo").textContent.startsWith("3 "), "il pulsante Indietro"); check(await A.c(".scelta input:checked") === 1, "riaperto, «Indietro» della pagina torna alla domanda prima"); await A.tocca(".comandi .btn:last-child");
  await A.risponde(4, 6); await A.aspetta(() => /Grazie, Massimo/.test(document.body.textContent), "il grazie"); check(await A.c(".scambio a") === 1 && await A.c(".gira.azzurro") === 1, "alla fine i due pulsanti"); await A.foto("safari-fine.png");
  // Laura, secondo telefono, dal link girato e poi dallo stesso QR
  r = await L.apre(x.link); check(r.stato === "altro" && !/Massimo|Scambiamoci/.test(await L.testo()) && !avuti.join().includes(N), "il secondo telefono non riceve numero, nome né pulsante");
  r = await L.apre(x.qr); check(r.stato === "altro" && !avuti.join().includes(N) && await L.c(".scambio") === 0, "nemmeno inquadrando lo stesso QR");
  await L.tocca("button.btn"); check(/Scrivi il tuo nome/.test(await L.testo()), "Laura: serve il nome"); await L.scrive("[name=nome]", "Laura"); await L.scrive("[name=whatsapp]", "000 000 0957"); await L.tocca("button.btn"); check(/serve il tuo consenso/.test(await L.testo()), "e il consenso");
  await L.condivide(); await L.tocca(".altro .testuale"); check((await L.js(() => window.__s))[0].text === testo, "anche Laura può girare l'invito"); await L.foto("safari-modulo.png");
  await L.tocca(".consenso"); await L.tocca("button.btn"); await L.risponde(1, 6); await L.aspetta(() => /Grazie, Laura/.test(document.body.textContent), "il grazie di Laura"); check(await L.c(".scambio") === 0, "alla fine Laura non ha «Scambiamoci il numero»");
  check(sql(`select count(*) filter (where girato and consenso_il is not null)||'/'||count(*) filter (where not girato)||'/'||count(finito_il) from experience_risposte where invito_id='${x.id}'`) === "1/1/2", "nel database le risposte di tutti e due");
  // link mandato: il primo telefono non ha il pulsante; «L'ho aperto io»: il numero passa
  const y = crea("Carla Prova"); r = await L.apre(y.link); check(r.stato === "primo" && !r.numero && await L.c(".scambio") === 0, "dal link il primo telefono non vede il pulsante");
  app(`select experience_riapri('${y.id}')`); r = await A.apre(y.qr); check(r.numero === N && await A.c(".scambio a") === 1, "dopo «L'ho aperto io» il numero va al nuovo primo telefono, dal QR"); r = await L.apre(y.link); check(r.stato === "altro" && !avuti.join().includes(N), "e non a quello di prima");
  // toccando il pulsante si va alla chat (una finta, locale: WhatsApp da qui non si raggiunge) e tornando l'invito è ancora lì
  await A.js(u => { document.querySelector(".scambio a").href = u; }, CASA + "/chat"); await A.tocca(".scambio a"); await A.aspetta(() => /finta chat/.test(document.body.textContent), "la chat"); await A.indietro(); await A.aspetta(() => /Ciao Carla/.test(document.body.textContent) && document.querySelector(".scambio a"), "l'invito dopo WhatsApp"); check(true, "tornando da WhatsApp l'invito è ancora lì");
  check(!(await A.js(() => JSON.stringify(Object.entries(localStorage)))).includes(N), "il numero non resta sul telefono"); await A.chiudi(); await L.chiudi();
}catch(e){ ko++; console.log("FAIL: interrotto:", e.message); }
aperti.forEach(d => d.kill()); server.close(); console.log("Safari (WebKitGTK), controlli:", ok, "falliti:", ko); process.exit(ko ? 1 : 0);
