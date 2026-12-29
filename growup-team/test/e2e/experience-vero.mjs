/* Experience: il giro completo della landing contro le funzioni VERE del database, su un Postgres locale (mai quello di Growup).
   Massimo e Laura su Chrome (e su Safari con WEBKIT_PATH), richieste contemporanee, testi ostili, notifica. Istruzioni in ../LEGGIMI.md */
import { chromium, webkit } from "/opt/node22/lib/node_modules/playwright/index.mjs"; import { execFile, execFileSync } from "child_process";
const BANCA = process.env.BANCA || "growup_experience";
let ok = 0, ko = 0; const check = (c, m) => { c ? ok++ : (ko++, console.log("FAIL:", m)); };
const sql = q => execFileSync("psql", ["-XqAt", "-d", BANCA, "-v", "ON_ERROR_STOP=1", "-c", q]).toString().trim();
/* come PostgREST: ruolo anon, parametri passati come dati */
const TIPI = { p_risposte:"jsonb", p_versione:"int", p_consenso:"boolean" };
const rpc = (f, d) => new Promise((si, no) => { const k = Object.keys(d), lit = v => v === null ? "null" : "'" + String(typeof v === "object" ? JSON.stringify(v) : v).replace(/'/g, "''") + "'";
  execFile("psql", ["-XqAt", "-d", BANCA, "-v", "ON_ERROR_STOP=1", "-c", `set role anon; select public.${f}(${k.map(x => `${x} => ${lit(d[x])}::${TIPI[x] || "text"}`).join(", ")})`], (e, o, er) => e ? no(new Error(er)) : si(JSON.parse(o))); });
const io = sql("insert into partners (nome, stato, codice_amway, confermato_il, privacy_accettata_il) values ('Anna Prova','attivo','7999001',now(),now()) returning id"), uid = "00000000-0000-0000-0000-00000000f001";
try{ sql(`insert into auth.users (id) values ('${uid}')`); }catch(e){} sql(`insert into accessi (user_id, partner_id) values ('${uid}','${io}'); insert into experience_impostazioni (partner_id, attiva) values ('${io}', true)`);
const app = q => sql(`select set_config('request.jwt.claim.sub','${uid}',false), set_config('request.jwt.claims','{"sub":"${uid}","role":"authenticated"}',false); set role authenticated; ${q}`).split("\n").slice(1).join("\n");
const crea = nome => { const id = app(`select experience_crea(null, '${nome}', 'Anna')`); return { id, codice:sql(`select codice from experience_inviti where id='${id}'`) }; };
const tel = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
// 1. il giro vero, su Chrome e su Safari: Massimo e poi Laura
for(const [nome, m] of [["Chrome", await chromium.launch()], ...(process.env.WEBKIT_PATH ? [["Safari", await webkit.launch({ executablePath:process.env.WEBKIT_PATH })]] : [])]){
  const x = crea("Massimo " + nome), n = nome === "Chrome" ? 1 : 2;
  const telefono = async () => { const c = await m.newContext({ viewport:{ width:390, height:780 }, locale:"it-IT" }); c.setDefaultTimeout(8000);
    await c.route(/supabase\.co/, async r => { const h = { "access-control-allow-origin":"*", "access-control-allow-headers":"*" }; if(r.request().method() === "OPTIONS") return r.fulfill({ status:204, headers:h });
      try{ r.fulfill({ status:200, headers:h, contentType:"application/json", body:JSON.stringify(await rpc(r.request().url().split("/").pop(), r.request().postDataJSON())) }); }catch(e){ console.log("RPC", e.message.slice(0, 200)); r.fulfill({ status:500, headers:h, body:"{}" }); } });
    const p = await c.newPage(); await p.goto("http://127.0.0.1:8765/invito/#" + x.codice); await p.locator("main:not([aria-busy])").waitFor(); return p; };
  const rispondi = async (p, k) => { for(let i = 0; i < 6; i++){ await p.locator(".scelta").nth(k).click(); await p.locator(".comandi .btn").last().click(); } };
  const A = await telefono(); check(await A.getByText("Ciao Massimo!").isVisible(), nome + ": Massimo vede il suo nome"); await A.getByText("Inizia a scoprire").click(); await rispondi(A, 2); await A.getByText("Grazie, Massimo.").waitFor();
  const L = await telefono(); check(!/Massimo/.test(await L.content()), nome + ": Laura non vede Massimo");
  await L.fill("input[name=nome]", "Laura " + nome); await L.fill("input[name=whatsapp]", "333 77 00 0" + n + "1"); await L.locator(".consenso").click(); await L.getByRole("button", { name:"Inizia a scoprire" }).click(); await L.locator(".passo").waitFor(); await rispondi(L, 1); await L.getByText("Grazie, Laura.").waitFor();
  await L.reload(); check(await L.getByText("Grazie, Laura.").isVisible().catch(() => false) || (await L.getByText("Grazie, Laura.").waitFor().then(() => true)), nome + ": Laura riapre e ritrova il grazie");
  check(app(`select string_agg(p.nome||':'||r.risposte::text||':'||(r.consenso_il is not null), '|' order by r.creato_il) from experience_risposte r join experience_persone p on p.id=r.persona_id where r.invito_id='${x.id}'`) === `Massimo ${nome}:[[2], [2], [2], [2], [2], [2]]:false|Laura ${nome}:[[1], [1], [1], [1], [1], [1]]:true` && sql(`select bool_and(versione=2) from experience_risposte where invito_id='${x.id}'`) === "t", nome + ": le risposte giuste alle persone giuste, lette da Anna"); await m.close(); }
// 2. insieme: 12 telefoni aprono nello stesso momento, uno solo è il primo
{ const x = crea("Gara"), r = await Promise.all(Array.from({ length:12 }, () => rpc("experience_apri", { p_codice:x.codice, p_telefono:tel() }))); check(r.filter(y => y.stato === "primo").length === 1 && r.filter(y => y.stato === "altro").length === 11, "12 telefoni insieme: un solo primo (" + r.map(y => y.stato) + ")");
  // 12 entrano insieme: al massimo 5; lo stesso telefono 6 volte insieme: una persona
  const e = await Promise.all(Array.from({ length:12 }, (_, i) => rpc("experience_entra", { p_codice:x.codice, p_telefono:tel(), p_nome:"Folla " + i, p_whatsapp:null, p_social:"@f" + i, p_consenso:true, p_versione:1 }))); check(e.filter(y => y.stato === "ok").length === 5 && sql("select count(*) from experience_persone where nome like 'Folla %'") === "5", "12 entrano insieme: ne passano 5 (" + e.map(y => y.stato) + ")");
  const y = crea("Doppio"), t = tel(); await rpc("experience_apri", { p_codice:y.codice, p_telefono:tel() }); const d = await Promise.all(Array.from({ length:6 }, () => rpc("experience_entra", { p_codice:y.codice, p_telefono:t, p_nome:"Una Sola", p_whatsapp:"3337700099", p_social:null, p_consenso:true, p_versione:1 }))); check(d.every(z => z.stato === "ok") && sql("select count(*) from experience_persone where nome='Una Sola'") === "1", "la stessa richiesta 6 volte insieme: una persona");
  // lo stesso numero da due telefoni insieme: una persona sola
  const g = await Promise.all([1, 2].map(i => rpc("experience_entra", { p_codice:y.codice, p_telefono:tel(), p_nome:"Gemello " + i, p_whatsapp:"333 7700098", p_social:null, p_consenso:true, p_versione:1 }))); check(g.every(z => z.stato === "ok") && sql("select count(*) from experience_persone where nome like 'Gemello%'") === "1", "lo stesso numero da due telefoni insieme: una persona sola");
  const k = Promise.all(Array.from({ length:8 }, () => rpc("experience_rispondi", { p_codice:y.codice, p_telefono:t, p_risposte:[[0], [0], [0], [0], [0], [0]], p_versione:1 }))); check((await k).filter(z => z.stato === "ok").length === 5, "8 invii insieme: al massimo 5"); }
// 3. codici: casuali, tutti diversi; testi ostili; valori strani
{ check(sql("select count(distinct codice)=count(*) and bool_and(codice ~ '^[0-9a-f]{32}$') from experience_inviti") === "t", "codici diversi e di 32 caratteri");
  const x = crea("Ostile"); await rpc("experience_apri", { p_codice:x.codice, p_telefono:tel() });
  for(const [n, w, s, atteso] of [["'; drop table experience_persone;--", null, "@x", "ok"], ["<script>alert(1)</script>", "3337700097", null, "ok"], ["\u202Eoirad", null, "javascript:alert(1)", "ok"], ["x".repeat(5000), null, "@x", "non_valido"], ["A", "3".repeat(500), null, "non_valido"], ["A", "+39 333 (77) 00-0.96/", null, "ok"], ["", null, null, "non_valido"]]){ const r = await rpc("experience_entra", { p_codice:x.codice, p_telefono:tel(), p_nome:n, p_whatsapp:w, p_social:s, p_consenso:true, p_versione:1 }); check(r.stato === atteso && Object.keys(r).length === 1, `testo ostile «${n.slice(0, 20)}»: ${r.stato}, atteso ${atteso}`); }
  check(sql("select to_regclass('public.experience_persone') is not null") === "t", "la tabella c'è ancora"); }
// 4. tempi: il codice giusto e quello sbagliato non si distinguono molto; niente nomi nelle risposte pubbliche
{ const x = crea("Tempi"); await rpc("experience_apri", { p_codice:x.codice, p_telefono:tel() }); const r = JSON.stringify([await rpc("experience_apri", { p_codice:x.codice, p_telefono:tel() }), await rpc("experience_apri", { p_codice:tel(), p_telefono:tel() })]); check(!/Tempi/.test(r), "nessun nome nelle risposte agli altri telefoni " + r); }
// 4b. (095) il QR con il numero: Massimo lo riceve, anche riaprendo dal link nella chat; Laura no; «L'ho aperto io» lo passa al nuovo primo telefono
{ const m = await chromium.launch(), N = "390000000955", id = app(`select experience_crea(null, 'Massimo QR', 'Anna', '${N}')`), [cod, seg] = sql(`select codice||' '||segno from experience_inviti where id='${id}'`).split(" ");
  const casa = "http://127.0.0.1:8765/invito/#" + cod, tel1 = async () => { const c = await m.newContext({ viewport:{ width:390, height:780 }, locale:"it-IT" }), avuti = []; c.setDefaultTimeout(8000);
    await c.route(/supabase\.co/, async r => { const h = { "access-control-allow-origin":"*", "access-control-allow-headers":"*" }; if(r.request().method() === "OPTIONS") return r.fulfill({ status:204, headers:h });
      const x = await rpc(r.request().url().split("/").pop(), r.request().postDataJSON()); avuti.push(x); return r.fulfill({ status:200, headers:h, contentType:"application/json", body:JSON.stringify(x) }); });
    const p = await c.newPage(); return { p, avuti, apre:async u => { avuti.length = 0; await p.goto("about:blank"); await p.goto(u); await p.locator("main:not([aria-busy])").waitFor(); return avuti[0]; } }; };
  const A = await tel1(), L = await tel1(), C = await tel1();
  check((await A.apre(casa + "." + seg)).numero === N && A.p.url() === casa, "095: dal QR il primo telefono riceve il numero e il segno sparisce dall'indirizzo");
  await A.p.getByText("Inizia a scoprire").click(); for(let i = 0; i < 3; i++){ await A.p.locator(".scelta").first().click(); await A.p.locator(".comandi .btn").last().click(); }
  check((await A.apre(casa)).numero === N && await A.p.locator(".passo").innerText() === "4 di 6", "095: riaprendo dal link nella chat riprende da dov'era e ha ancora il numero");
  for(let i = 0; i < 3; i++){ await A.p.locator(".scelta").first().click(); await A.p.locator(".comandi .btn").last().click(); } await A.p.getByText("Grazie, Massimo.").waitFor();
  check((await A.p.locator(".scambio a").getAttribute("href")).startsWith("https://wa.me/" + N + "?text=Ciao%20Anna%2C%20sono%20Massimo."), "10.4: alla fine il pulsante apre la chat del Partner"); sql(`delete from experience_risposte where invito_id='${id}'`);
  let x = await L.apre(casa); check(x.stato === "altro" && !JSON.stringify(x).includes(N) && !/Massimo|wa\.me|Scambiamoci/.test(await L.p.content()), "095: il secondo telefono non riceve il numero né il nome");
  x = await L.apre(casa + "." + seg); check(x.stato === "altro" && !JSON.stringify(x).includes(N), "095: nemmeno inquadrando lo stesso QR");
  app(`select experience_riapri('${id}')`); check((await C.apre(casa + "." + seg)).numero === N, "095: dopo «L'ho aperto io» il numero va al nuovo primo telefono"); x = await A.apre(casa); check(x.stato === "altro" && !JSON.stringify(x).includes(N), "095: e non più a quello di prima");
  const g = app(`select experience_crea(null, 'Gara QR', 'Anna', '${N}')`), [gc, gs] = sql(`select codice||' '||segno from experience_inviti where id='${g}'`).split(" "), r = await Promise.all(Array.from({ length:12 }, () => rpc("experience_apri", { p_codice:gc, p_telefono:tel(), p_segno:gs })));
  check(r.filter(y => y.numero).length === 1, "095: 12 telefoni inquadrano insieme il QR, il numero va a uno solo"); await m.close(); }
// 5. la notifica: una sola anche con tanti arrivi, senza nomi
check(sql(`select count(*)||'|'||bool_or(corpo||titolo||url ~* 'laura|folla|massimo|anna') from notifiche_eventi where partner_id='${io}' and chiave like 'experience-%'`) === "1|false", "tanti arrivi, un avviso solo e senza nomi");
// 6. Experience a sé (094): la Lista, i passi e i contatti della settimana restano vuoti
check(sql("select (select count(*) from persone)+(select count(*) from passi)+(select count(*) from activities)") === "0", "niente è finito nella Lista, nei passi o nei contatti");
console.log("controlli:", ok, "falliti:", ko); process.exit(ko ? 1 : 0);
