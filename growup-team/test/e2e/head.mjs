import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import fs from "fs";
const S = process.env.S, BASE = "http://127.0.0.1:8765/growup-team/";
const mock = fs.readFileSync(S + "/../prova/api-prova.js", "utf8");   // la stessa API finta della versione di prova
const stages = [
 {ordine:1,chiave:"primo_ordine",nome:"Primo ordine",vp_personali:50,giorni_scadenza:30},
 {ordine:2,chiave:"primi_clienti",nome:"Primi clienti",vp_personali:0,clienti:3},
 {ordine:3,chiave:"path_to_bronze",nome:"Path to Bronze",vp_personali:100,linee:3,vp_linea:100,guadagno_mese:150,struttura_calcolo:"100 VP personali + 3 linee da 100 VP"},
 {ordine:4,chiave:"foundation_9",nome:"Bronze Foundation 9%",percentuale:9,vp_personali:100,vp_gruppo:1200,linee:3,vp_linea:200,pagamenti_max:12,mesi_finestra:18,guadagno_mese:360,struttura_calcolo:"100 VP personali + 3 linee da 400 VP"},
 {ordine:5,chiave:"foundation_12",nome:"Bronze Foundation 12%",percentuale:12,vp_personali:100,vp_gruppo:2400,linee:3,vp_linea:200,pagamenti_max:12,mesi_finestra:18,guadagno_mese:580,struttura_calcolo:"100 VP personali + 3 linee da 800 VP"},
 {ordine:6,chiave:"builder_15",nome:"Bronze Builder 15%",percentuale:15,vp_personali:200,vp_gruppo:4000,linee:3,vp_linea:600,pagamenti_max:12,mesi_finestra:18,guadagno_mese:1050,struttura_calcolo:"x"},
 {ordine:7,chiave:"builder_18",nome:"Bronze Builder 18%",percentuale:18,vp_personali:200,vp_gruppo:7000,linee:3,vp_linea:600,pagamenti_max:12,mesi_finestra:18,guadagno_mese:1980,struttura_calcolo:"x"},
 {ordine:8,chiave:"argento",nome:"Argento 21%",vp_personali:0,vp_gruppo:10000,linee:2,linee_obiettivo:3,guadagno_mese:2500,struttura_calcolo:"200 VP personali + 3 linee da 4.100 VP"},
 ...[["oro","Oro"],["platino","Platino"],["platino_fondatore","Platino Fondatore"],["rubino","Rubino"],["rubino_fondatore","Rubino Fondatore"],
   ["zaffiro","Zaffiro"],["zaffiro_fondatore","Zaffiro Fondatore"],["smeraldo","Smeraldo"],["smeraldo_fondatore","Smeraldo Fondatore"],
   ["diamante","Diamante"],["diamante_fondatore","Diamante Fondatore"]].map(([chiave, nome], i) =>
   ({ ordine:9 + i, chiave, nome, vp_personali:0, guadagno_mese:{ platino:3000, rubino:4000, zaffiro:5000, smeraldo:8000, diamante:18000 }[chiave.replace("_fondatore", "")] || null, descrizione:chiave === "smeraldo" ? "Da Platino: 3 linee frontali al 21% per almeno 6 mesi del Performance Year" : "Requisiti di prova" }))];
const DB = { partners:[{id:"R",nome:"Stefano e Alessia",codice_invito:"RRRR22",chiave:"a".repeat(32),stato:"gestito",is_admin:true,codice_amway:"1111111"}],
  /* il listino (prodotti inventati) */
  listino:[{codice:"900001",nome:"Double Prova (31 giorni)",formato:"140 g",categoria:"Integratori",prezzo_cliente:80,prezzo_partner:66.5,vp:26.5,attivo:true},
    {codice:"900002",nome:"Shampoo Prova",formato:"250 ml",categoria:"Capelli",prezzo_cliente:12.4,prezzo_partner:10.3,vp:4.1,attivo:true},
    {codice:"900003",nome:"Vecchio Prova",formato:"1 pz",categoria:"Casa",prezzo_cliente:5,prezzo_partner:4,vp:1.5,attivo:false}],
  accessi:[], aggiunti:[], anon:0, activities:[], goals:[], mgoals:[], joins:[], stages,
  settings:[{chiave:"obiettivi_proposti",valore:{contatti:10,piani:3,vp_mese:100}},{chiave:"fonte_guadagni",valore:"Simulatore di reddito ufficiale Amway, ottobre 2026"},{chiave:"avviso_guadagni",valore:"Cifre indicative."},
    /* 044: la tabella «Verifica la tua attività - Stabilità» di Cum Laude 21 */
    {chiave:"stabilita_cl21",valore:{livelli:[3,6,9,12,15,18,21],righe:[
      {k:"nuovi_gruppo",nome:"Nuovi iscritti nel gruppo del mese",soglie:[1,3,5,8,10,15,20]},
      {k:"oltre_200",nome:"Codici che fatturano più di 200 VP",soglie:[1,3,5,10,17,30,42]},
      {k:"app_cl21",nome:"Codici iscritti all'app CumLaude21",soglie:[1,2,3,7,12,21,30]},
      {k:"training_day",nome:"Codici al Training Day",soglie:[1,3,5,10,17,30,42]},
      {k:"convention",nome:"Codici alla Convention",soglie:[1,2,3,7,12,21,30]}]}}]};
/* 041: un invito personale pronto, come se l'avesse creato «da»: restituisce l'indirizzo da aprire */
const invitoPer = (da, nome, codice, extra) => {
  const c = Array.from({ length:32 }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");
  DB.invitiP = (DB.invitiP || []).concat([Object.assign({ id:"inv" + Math.random().toString(36).slice(2, 8), codice:c, creato_da:da, nome,
    codice_amway:codice, creato_il:new Date().toISOString(), scade_il:new Date(Date.now() + 7 * 864e5).toISOString(),
    annullato_il:null, usato_il:null, usato_da:null }, extra || {})]);
  return "#invito=" + c;
};
const errori = [];
/* se un passo si blocca (per esempio un file dell'app che non arriva), si vede perché e il test esce con errore */
process.on("uncaughtException", e => { console.log("FAIL: test interrotto:", String(e).split("\n")[0],
    ((e && e.stack || "").split("\n").filter(r => r.includes("test.mjs")).join(" | ") || ""));
  if(errori.length) console.log("ERRORI CONSOLE:", errori); process.exit(1); });
let ok = 0; const check = (c, m) => { if(!c){ console.log("FAIL:", m); process.exitCode = 1; } else { ok++; } };
const browser = await chromium.launch();
/* i file dell'app devono arrivare tutti: un 404 sul nostro sito è un errore (la console dice solo "Failed to load resource") */
const fileMancanti = pg => pg.on("response", r => { if(r.status() >= 400 && r.url().startsWith(BASE)) errori.push(`HTTP ${r.status()} ${r.url()}`); });
async function apri(ctxOpts, hash){
  /* 073: «orologio» (una data) fa partire il telefono in quel giorno, con l'ora che scorre */
  const { orologio, ...opzioni } = ctxOpts || {};
  /* di base "riduci animazioni": i controlli non aspettano i movimenti; il movimento ha il suo test */
  const ctx = await browser.newContext(Object.assign({ viewport:{width:390,height:844}, locale:"it-IT", timezoneId:"Europe/Rome", bypassCSP:true, reducedMotion:"reduce" }, opzioni));
  if(orologio) await ctx.clock.install({ time:orologio });
  await ctx.route(/cdn\.jsdelivr\.net/, r => r.abort());
  /* captcha finto: risponde subito con un gettone di prova (o con un errore se DB.captchaKo) */
  await ctx.route(/challenges\.cloudflare\.com/, r => r.fulfill({ contentType:"text/javascript", body:
    "window.turnstile={render:function(el,o){el.textContent='captcha';setTimeout(function(){window.__DB.captchaKo?o['error-callback']():o.callback('tok-prova')},50)}};" }));
  const page = await ctx.newPage();
  page.on("console", m => { if(m.type() === "error" && !/jsdelivr|ERR_FAILED|Failed to load resource/.test(m.text())) errori.push(m.text()); });
  page.on("pageerror", e => errori.push(String(e)));
  fileMancanti(page);
  page.on("dialog", d => d.accept());
  /* consegna 9: un traguardo grande copre la pagina a tutto schermo; nei test di prima si chiude da solo con «Continua»
     (il test 63 lo guarda prima di chiuderlo, con DB.traguardiAperti) */
  if(!DB.traguardiAperti) await page.addLocatorHandler(page.locator(".festa.traguardo"), async t => { await t.locator("button[data-act=traguardo-chiudi]").click(); });
  /* consegna 6: «Da dove parti?» blocca chi non ha l'obiettivo con il perché. Nei test chi entra già con il suo link (privacy
     accettata) ha un obiettivo di prova, salvo DB.senzaObiettivo o p.senzaObiettivo; chi entra con un invito lo scrive (perche()). */
  /* consegna 7, solo nei test: chi ha la data di iscrizione vicina all'ingresso seguirebbe il percorso di partenza; i test
     di prima guardano il cruscotto, quindi lo trovano già completato (salvo DB.conPercorso o p.conPercorso) */
  /* 079, solo nei test: i dati di prova di prima distinguevano il nuovo dall'avviato con la data di iscrizione (più di 30 giorni
     prima dell'ingresso nell'app). Ora lo decide la qualifica dichiarata: chi nei dati di prova era avviato per la data ha
     dichiarato il 3% (salvo p.inizio: «Inizio» con una data vecchia, per i test della 079) */
  for(const p of DB.partners) if(p.stato !== "gestito" && !p.is_admin && !p.inizio && !p.qualifica_iniziale && !Number(p.percentuale_iniziale) && p.data_iscrizione){
    const ing = String(p.privacy_accettata_il || p.creato_il || "").slice(0, 10), isc = String(p.data_iscrizione).slice(0, 10);
    if(ing && (Date.parse(ing) - Date.parse(isc)) / 864e5 > 30) p.percentuale_iniziale = 3;
  }
  if(!DB.conPercorso) for(const p of DB.partners) if(!p.is_admin && !p.conPercorso && !p.partenza_completata_il) p.partenza_completata_il = "2026-01-01T00:00:00Z";   // 079: anche senza data (il percorso lo decide la qualifica)
  if(!DB.senzaObiettivo) for(const p of DB.partners) if(p.chiave && p.privacy_accettata_il && !p.senzaObiettivo && !(DB.obiettivi || []).some(o => o.partner_id === p.id))
    DB.obiettivi = (DB.obiettivi || []).concat([{ partner_id:p.id, cifra_mese:300, entro:(new Date().getFullYear() + 1) + "-06-01", perche:"Per la famiglia" }]);
  /* riapri(): ricaricando la pagina si riparte dai dati di adesso (non da quelli dell'apertura) */
  await page.addInitScript(([db, m]) => { let x = null; try{ x = sessionStorage.getItem("__test_db"); sessionStorage.removeItem("__test_db"); }catch(e){}
    window.__DB = x ? JSON.parse(x) : db; window.GROWUP_TEST = {}; eval(m); }, [DB, mock]);
  await page.goto(BASE + (hash || ""));
  return { ctx, page };
}
/* 063: i VP vengono solo dalle mappe Amway. Una mappa per una persona (mese in corso, o extra.mese «AAAA-MM»):
   mappa() nei dati del test (per le pagine aperte dopo), mappaIn() nella pagina aperta (l'app ricarica i numeri) */
const meseOra = () => new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome" }).format(new Date()).slice(0, 7);
const rigaMappa = (pid, vpp, vpg, extra) => Object.assign({ visto_da:"R", partner_id:pid, mese:meseOra(), vpp, vpg:vpg == null ? vpp : vpg,
  percentuale:null, linee:[], nascoste:false, dati_al:new Date().toISOString() }, extra || {});
const mappa = (pid, vpp, vpg, extra) => { const r = rigaMappa(pid, vpp, vpg, extra);
  DB.numeri = (DB.numeri || []).filter(x => !(x.partner_id === pid && x.mese === r.mese)).concat([r]); return r; };
const mappaIn = async (pg, pid, vpp, vpg, extra) => { const r = rigaMappa(pid, vpp, vpg, extra);
  await pg.evaluate(r => { const db = window.__DB; db.numeri = (db.numeri || []).filter(x => !(x.partner_id === r.partner_id && x.mese === r.mese)).concat([r]);
    document.dispatchEvent(new Event("visibilitychange")); }, r);
  await pg.waitForTimeout(400); return r; };
/* «mappa del 10 novembre» per una data e ora */
const giornoMappaIt = d => new Intl.DateTimeFormat("it-IT", { timeZone:"Europe/Rome", day:"numeric", month:"long" }).format(new Date(d));
const delGiornoIt = d => { const g = giornoMappaIt(d), n = parseInt(g, 10); return n === 1 ? "del 1°" + g.slice(1) : n === 8 || n === 11 ? "dell'" + g : "del " + g; };
/* riapre l'app sullo stesso telefono (stessa memoria del telefono), con i dati di adesso */
const riapri = async page => { await page.evaluate(() => sessionStorage.setItem("__test_db", JSON.stringify(window.__DBOUT || window.__DB))); await page.reload(); };
const sync = async page => Object.assign(DB, await page.evaluate(() => JSON.parse(JSON.stringify(window.__DBOUT || window.__DB))));
/* ottimizzazione 1: tappa e diario si aprono toccandoli; gli ordini stanno nel foglio «Ordini» */
/* scheda Oggi semplice, punto 2 (5 dicembre 2026): numeri, tappa, serie, diario e «Prossimi giorni e in corso» stanno in
   «Il mio mese»; se nella scheda Oggi la riga non c'è, si passa a «Il mio mese» */
/* con una finestra aperta il pulsante si tocca da sotto (come se la finestra fosse stata aperta da «Il mio mese») */
const alMese = async pg => { const b = pg.locator("button[data-act=sez-io][data-sez=guida][aria-pressed=false]");
  if(!(await b.count())) return;
  if(await pg.locator(".sheet").count()) await b.first().evaluate(e => e.click()); else await b.first().click(); };
/* la strategia sta nella scheda Obiettivo (punto 3): ci si va anche con una finestra o una festa aperta sopra */
const alObiettivo = async pg => { const b = pg.locator("button[data-act=vista-obiettivo][aria-selected=false]");
  if(await b.count()) await b.first().evaluate(e => e.click()); };
/* la lista di oggi (punto 5) mostra al massimo 5 righe: «Altre N ›» apre le altre */
const tutteOggi = async pg => { const b = pg.locator(".lista-oggi .oggi-altre[aria-expanded=false]"); if(await b.count()) await b.click(); };
const alGiorno = async pg => { if(await pg.locator("button[data-act=sez-io][data-sez=giorno][aria-pressed=false]").count())
  await pg.locator("button[data-act=sez-io][data-sez=giorno]").first().click(); };
const apriRiga = async (pg, act) => { const b = pg.locator(`button[data-act=${act}]`).first();
  if(await pg.locator(".sheet").count()) return;
  if(!(await b.count())) await alMese(pg);
  if(await b.getAttribute("aria-expanded") === "false") await b.click(); };
/* la tappa sta nei numeri di «Il mio mese»: si apre se è sullo schermo (per guardarla: prima alMese) */
const tappaMese = async pg => { await alMese(pg); await apriRiga(pg, "apri-tappa"); };
const apriTappa = async pg => { if(await pg.locator("button[data-act=apri-tappa]").count()) await apriRiga(pg, "apri-tappa"); };
/* consegna 2: «Il mio mese» e «Prossimi giorni e in corso» sono righe che si aprono */
const apriMese = async pg => { if(!(await pg.locator(".sheet").count()) && !(await pg.locator("button[data-act=apri-mese], .mio-mese").count())) await alMese(pg);
  const b = pg.locator("button[data-act=apri-mese]").first();   // anche con un foglio aperto sopra
  if(await b.count() && await b.getAttribute("aria-expanded") === "false") await b.evaluate(x => x.click()); };
const apriDopo = pg => apriRiga(pg, "apri-dopo");
/* consegna 6: «Da dove parti?» è un blocco vero: cifra, mese e perché, poi «Inizia il mio percorso» */
const perche = async pg => {
  await pg.getByText("Dove vuoi arrivare?").waitFor();
  await pg.fill("form[data-form=obiettivo] input[name=cifra]", "300");
  await pg.fill("form[data-form=obiettivo] input[name=entro]", (new Date().getFullYear() + 1) + "-06");
  await pg.fill("form[data-form=obiettivo] textarea[name=perche]", "Per la famiglia");
  await pg.click("form[data-form=obiettivo] button.primary");
  await pg.locator("form[data-form=obiettivo]").waitFor({ state:"detached" });
};
const apriDiario = pg => apriRiga(pg, "apri-diario");
/* + Contatto, + Piano, + Ordine stanno in fondo a «Il mio giorno» (11 dicembre 2026, barra in basso): ci si va se non ci sono */
const alleAzioni = async pg => { if(await pg.locator(".azioni button[data-act=contatto-rapido]").count()) return;
  const io = pg.locator(".nav-basso button[data-act=vista-io][aria-selected=false]");
  if(await io.count()) await io.evaluate(e => e.click());
  const g = pg.locator("button[data-act=sez-io][data-sez=giorno][aria-pressed=false]");
  if(await g.count()) await g.first().evaluate(e => e.click());
  await pg.locator(".azioni button[data-act=contatto-rapido]").waitFor(); };
/* la scheda di Lista o Clienti aperta da Oggi ha «‹ Oggi» (11 dicembre 2026): per l'elenco si passa dalla barra in basso */
const allElenco = async (pg, sez) => { const b = pg.locator(`#app button[data-act=torna-${sez}]`);
  if(await b.count()){ await b.first().click(); return; }
  await pg.locator(".nav-basso button[data-act=vista-persone]").evaluate(e => e.click());
  await pg.locator(`.nav-basso [data-act=sez-persone][data-sez=${sez}]`).evaluate(e => e.click()); };
const apriOrdini = async (pg, scelta) => { await alleAzioni(pg); await pg.click(".azioni button[data-act=ordini]");
  if(scelta) await pg.click(`.sheet button[data-act=${scelta}]`); };
/* ottimizzazione 3: nella scheda partner chiamata, numeri da aggiornare, accesso, inviti e struttura stanno in «Azioni» */
const azioniScheda = async pg => { const b = pg.locator("button[data-act=scheda-tab][data-tab=azioni]");
  if(await b.count() && await b.getAttribute("aria-selected") !== "true") await b.click(); };
/* «Importa da Amway»: il file va nel selettore del foglio aperto, se c'è, altrimenti in quello della pagina */
const mettiFile = async (pg, files) => {
  const nelFoglio = pg.locator(".sheet input.file-amway, .sheet #file-report, .sheet #file-ordini");
  await (await nelFoglio.count() ? nelFoglio.first() : pg.locator("input.file-amway").first()).setInputFiles(files);
};
