// 0. 041: il vecchio link d'invito generico non fa più entrare
let { ctx, page } = await apri({}, "#RRRR22");
await page.getByText("Ora si entra solo su invito").waitFor();
check(!(await page.locator("form[data-form=ingresso]").count()), "041: il vecchio link generico non apre l'ingresso");
await ctx.close();
// un invito già usato, scaduto o annullato non apre l'ingresso
for(const [extra, testo] of [[{ usato_il:new Date().toISOString() }, "Invito già usato"], [{ scade_il:new Date(Date.now() - 6e4).toISOString() }, "Invito scaduto"],
    [{ annullato_il:new Date().toISOString() }, "Invito annullato"]]){
  ({ ctx, page } = await apri({}, invitoPer("R", "Prova Chiusa", "2999999", extra)));
  await page.getByText(testo).waitFor(); check(true, "041: " + testo.toLowerCase());
  await ctx.close();
}
({ ctx, page } = await apri({}, "#invito=" + "0".repeat(32)));
await page.getByText("Link non valido").waitFor(); check(true, "041: un invito inventato non apre l'ingresso");
await ctx.close();

// 1. Ingresso dall'invito personale
({ ctx, page } = await apri({}, invitoPer("R", "Anna Bianchi", "2000001")));
await page.getByText("Ti hanno invitato Stefano e Alessia").waitFor();
check(await page.getByText("Ciao Anna,").isVisible(), "041: l'ingresso saluta per nome chi è stato invitato");
check(!(await page.locator("form[data-form=ingresso] input[name=nome], form[data-form=ingresso] input[name=codice_amway]").count()),
  "041: nome e codice Amway non si scrivono all'ingresso (li ha scritti chi invita)");
check(!(await page.evaluate(() => location.hash)), "041: il codice dell'invito non resta nella barra degli indirizzi");
check(await page.getByText("A&S · Growup Team").first().isVisible(), "marchio A&S");
check(!(await page.content()).includes("CumLaude21"), "niente CumLaude21");
check(await page.getByText("ti diamo il benvenuto in Growup").isVisible(), "nuovo testo d'ingresso");
check(!(await page.content()).includes("sei dentro"), "niente 'sei dentro'");
check(!(await page.getByText("1° giugno").count()), "niente scelta prima/dopo giugno");
const opzioni = await page.locator("select[name=qualifica] option").allInnerTexts();
check(opzioni[0] === "Inizio (nessuna qualifica)", "prima opzione Inizio");
check(["3%","6%","9%","12%","15%","18%","21%"].every(x => opzioni.includes(x)), "pin 3%-21% nella lista");
check(!opzioni.includes("Primo ordine") && !opzioni.includes("Primi clienti"), "niente primo ordine/primi clienti");
check(opzioni.includes("Bronze Foundation 9%") && opzioni.includes("Argento 21%"), "qualifiche Bronze e Argento");
// "Hai già un profilo?" e ritorno
await page.click("button[data-act=ho-gia]");
await page.getByText("Entra in Growup").waitFor();
await page.click("button[data-act=torna-invito]");
await page.getByText("ti diamo il benvenuto in Growup").waitFor(); check(true, "si torna all'invito");
await page.click("form button.primary");
check(await page.getByText("serve la data di iscrizione").isVisible(), "data obbligatoria per chi inizia");
/* una data di iscrizione di 5 giorni fa: il conto alla rovescia dei 30 giorni è sempre aperto, qualunque giorno giri il test */
await page.fill("input[name=data]", new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10));
await page.check("input[name=privacy]");
check(await page.locator("form button.primary").innerText() === "Avanti", "consegna 9: pulsante Avanti (passo 1 di 2)");
check((await page.locator(".ingresso-testa h1").innerText()).replace(/\s+/g, " ").includes("ti diamo il benvenuto in Growup")
  && (await page.locator(".chi-invita").innerText()).replace(/\s+/g, " ").includes("Ti hanno invitato Stefano e Alessia")
  && (await page.locator(".chi-invita .iniziali").innerText()).trim() === "S&A", "consegna 9: l'ingresso accoglie (chi invita, saluto per tutti)");
check((await page.locator(".passo-ingresso .eyebrow").textContent()).trim() === "Passo 1 di 2 · Da dove parti in Amway", "consegna 9: passo 1 di 2");
await page.screenshot({ path: S + "/e2e/1-ingresso.png", fullPage:true });
await page.click("form button.primary");
// il primo obiettivo, subito dopo l'ingresso
await page.getByText("Dove vuoi arrivare?").waitFor(); check(true, "dopo l'ingresso: «Da dove parti?»");
check(!(await page.locator("button[data-act=obiettivo-dopo]").count()) && await page.locator("form[data-form=obiettivo] button.primary").innerText() === "Inizia il mio percorso",
  "consegna 6: blocco vero, niente «Lo scrivo dopo»");
check(await page.locator("form[data-form=obiettivo] .link-da-salvare").isVisible(), "consegna 6: sotto, il link personale da salvare");
await page.click("form button.primary");
check(await page.locator(".errore").innerText() === "Scrivi quanto vorresti guadagnare al mese, per esempio 400.", "obiettivo: serve la cifra");
await page.fill("input[name=cifra]", "300");
await page.click("form button.primary");
check((await page.locator(".errore").innerText()).startsWith("Scegli il mese entro cui"), "obiettivo: serve il mese");
const entroAnna = (() => { const d = new Date(); return (d.getFullYear() + 1) + "-06"; })();
await page.fill("input[name=entro]", entroAnna);
await page.click("form button.primary");
check((await page.locator(".errore").innerText()).startsWith("Scrivi perché lo fai"), "consegna 6: il perché è obbligatorio");
await page.fill("textarea[name=perche]", "Per la famiglia");
await page.screenshot({ path: S + "/e2e/24-obiettivo-primo.png", fullPage:true });
await page.click("form button.primary");
await page.getByText("Ciao Anna").waitFor(); check(true, "consegna 6: «Inizia il mio percorso» porta a Io");
await page.click("button[role=tab][data-act=vista-obiettivo]");
await page.getByText("La tappa che vale la tua cifra").waitFor();
check(await page.locator(".card", { hasText:"La tappa che vale la tua cifra" }).locator("h2").innerText() === "Bronze Foundation 9%", "300 €/mese: Bronze Foundation 9%");
check(await page.getByText("Da qui: 4 tappe, compresa quella attuale.").isVisible(), "obiettivo: 4 tappe da qui");
check(await page.locator(".percorso li.attuale", { hasText:"Primo ordine" }).isVisible() && await page.locator(".percorso li.meta", { hasText:"Bronze Foundation 9%" }).isVisible(),
  "percorso: tappa attuale e tappa obiettivo");
check(!(await page.locator("#app").innerText()).includes("La visione"), "obiettivo: tolta «La visione»");
{ const voci = (await page.locator(".percorso > li").allInnerTexts()).map(x => x.replace(/\s+/g, " "));
  check(await page.getByText("Il tuo percorso fino a Diamante").isVisible() && voci[voci.length - 1].includes("Diamante") && !voci.some(x => /Fondatore/i.test(x))
    && voci.findIndex(x => x.includes("Bronze Foundation 9%")) < voci.length - 1 && await page.locator(".percorso > li.meta").count() === 1
    && (await page.locator(".percorso > li > .mark").allInnerTexts()).slice(-1)[0].trim() === String(voci.length),
    "percorso: tutto fino a Diamante, la tappa dell'obiettivo evidenziata (" + voci.length + " tappe)"); }
check(await page.getByText("«Per la famiglia»").isVisible(), "il perché si vede a chi l'ha scritto");
await page.screenshot({ path: S + "/e2e/25-obiettivo.png", fullPage:true });
await page.click("button[data-act=vista-io]");
await page.getByText("Ciao Anna").waitFor(); await tappaMese(page);
check(await page.locator(".miei-numeri button[data-act=obiettivo-da-io]").getByText("300 €").isVisible() && !(await page.locator(".obiettivo-breve").count()),
  "su Io: il mio obiettivo è la prima riga di «I miei numeri»");
await page.click("button[data-act=vista-profilo]");
check(await page.locator("button[data-act=copia-dati]").count() === 0, "chi non è admin non vede la copia dei dati");
check(await page.locator("button[data-act=listino]").count() === 0, "chi non è admin non vede il listino");
check(await page.getByText("Solo Admin", { exact:true }).count() === 0, "chi non è admin non vede le scritte Solo Admin");
await page.click("button[data-act=vista-io]"); await page.click("button[data-act=sez-io][data-sez=giorno]");
await sync(page);
const anna = DB.partners.find(p => p.nome === "Anna Bianchi");
check(anna.sponsor_id === "R", "Anna sotto Stefano e Alessia");
await page.click("text=Fatto, l'ho salvato");
await alMese(page); check(await page.getByText(/Mancano \d+ giorni per non pagare/).isVisible(), "conto alla rovescia (in «Il mio mese»)");

// 2. Attività (regressione)
// + Contatto: apre "un nome", la persona entra già contattata e il contatto conta nella settimana; si resta su Io
await page.click("button[data-act=contatto-rapido]");
check(await page.locator(".sheet h2", { hasText:"Un contatto" }).isVisible(), "+ Contatto apre l'inserimento di un nome");
await page.fill(".sheet input[name=nome]", "Paolo Rapido");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Contatto con Paolo registrato").waitFor();
await page.locator("button[data-act=contatto-rapido] b", { hasText:"1 questa sett." }).waitFor();
await sync(page);
const paoloR = DB.persone.find(x => x.nome === "Paolo Rapido");
check(paoloR && paoloR.fase === "contattato" && DB.activities.filter(a => a.partner_id === paoloR.proprietario && a.tipo === "contatto").length === 1, "contatto +1, Paolo nella lista come Contattato");
check(await page.locator("#azioni button[data-act=piano-rapido]").isVisible(), "dopo il contatto si resta su Io");
// + Piano: si sceglie la persona e si compila il piano; conta nella settimana
await page.click("button[data-act=piano-rapido]");
await page.fill("#cerca-piano", "paolo");
await page.locator("#risultati-piano button[data-act=piano-con]", { hasText:"Paolo Rapido" }).click();
check(await page.locator(".sheet h2", { hasText:"segna un passo" }).isVisible() && await page.locator(".sheet button.on", { hasText:"Piano" }).isVisible(), "+ Piano apre il passo Piano della persona");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Piano segnato").waitFor();
await page.locator("button[data-act=piano-rapido] b", { hasText:"1 questa sett." }).waitFor();
await sync(page);
check(DB.persone.find(x => x.id === paoloR.id).fase === "piano" && DB.activities.filter(a => a.partner_id === paoloR.proprietario && a.tipo === "piano").length === 1, "piano +1, Paolo a Piano fatto");
// un piano sempre con una persona: niente più «Senza nome: conta solo il piano»
await page.click("button[data-act=piano-rapido]");
check(await page.locator(".sheet h2", { hasText:"Un piano: con chi?" }).isVisible() && await page.locator("#cerca-piano").isVisible()
  && await page.locator(".sheet form[data-form=piano-nuovo] input[name=nome]").isVisible(), "+ Piano: si sceglie una persona o si scrive il nome");
check(!(await page.locator(".sheet button[data-act=senza-nome]").count()) && !(await page.locator(".sheet", { hasText:"Senza nome" }).count()), "+ Piano: niente più «Senza nome»");
await page.click(".sheet form[data-form=piano-nuovo] button.primary");
check((await page.locator(".sheet form[data-form=piano-nuovo] .errore").innerText()) === "Scrivi il nome, oppure scegli una persona qui sopra.", "+ Piano senza persona: chiede il nome");
await page.click(".sheet button[data-act=chiudi]");
await page.locator("#sheet .sheet").waitFor({ state:"detached" });
check(await page.locator("button[data-act=piano-rapido] b").innerText() === "1 questa sett.", "chiuso senza scegliere: nessun piano in più");
check(!(await page.locator("ul.oggi").count()), "Diario di oggi chiuso di base");
await apriDiario(page);
const oggiCard = page.locator(".card.diario");
check(await oggiCard.getByText("Contatto: Paolo Rapido").isVisible() && await oggiCard.getByText("Piano mostrato: Paolo Rapido").isVisible(),
  "Oggi: contatto e piano con il nome della persona");
await apriOrdini(page);
check(await page.locator(".sheet .scelta-ordini").allInnerTexts().then(l => l.map(t => t.split("\n")[0])).then(l => l.join("|"))
  === "Le mie bozze|I miei ordini|Ordini dal sito Amway", "063: + Ordine apre il foglio Ordini: Le mie bozze · I miei ordini · Ordini dal sito Amway");
check(!(await page.locator(".sheet button[data-act=ordine], .sheet button[data-act=totale-mese]").count()) && !(await page.locator(".sheet input[name=vp]").count()),
  "063: niente più Ordine veloce né Aggiorna il totale: nessun modo di scrivere i VP a mano");
await page.click(".sheet button[data-act=chiudi]");
// 063: i VP vengono solo dalla mappa Amway: senza la mappa del mese nessuna cifra, mai uno zero
check(await page.locator("button[data-act=ordini] b").first().innerText() === "nessuna mappa", "063: senza la mappa del mese, sotto + Ordine «nessuna mappa»");
check(await page.locator(".cruscotto .anello b.num").innerText() === "—"
  && await page.locator(".cruscotto .mappa-riga > span").innerText() === "VP: nessuna mappa di " + new Intl.DateTimeFormat("it-IT", { timeZone:"Europe/Rome", month:"long" }).format(new Date()),
  "063: anello senza mappa: «—» e «nessuna mappa di [mese]»");
const mappaAnna = await mappaIn(page, anna.id, 62.5);
await page.locator("button[data-act=ordini] b", { hasText:"62,5 VP · mese" }).waitFor();
check(await page.locator(".cruscotto .anello b.num").innerText() === "62,5" && await page.locator(".cruscotto .mappa-riga > span").innerText() === "VP: mappa " + delGiornoIt(mappaAnna.dati_al),
  "063: i VP della mappa nell'anello, con la data della mappa");
check(await page.getByText("Primi clienti").first().isVisible(), "063: primo ordine dalla mappa -> tappa 2");
{ // la tappa «Primi clienti»: il requisito con il suo conteggio, senza «+ Cliente»
  await sync(page); await tappaMese(page);
  const cl = Math.min(3, DB.activities.filter(a => a.partner_id === anna.id && a.tipo === "cliente").reduce((t, a) => t + (a.quantita || 1), 0));
  const reqC = page.locator("ul.req li", { hasText:"I tuoi primi 3 clienti" });
  check(await reqC.isVisible() && (await reqC.locator(".num").innerText()) === cl + " / 3", "percorso: «I tuoi primi 3 clienti» con il conteggio (" + cl + " / 3)");
  check(!(await page.locator("ul.req", { hasText:"I tuoi primi 3 clienti" }).locator("button").count()), "percorso: niente più «+ Cliente» accanto al requisito");
  await page.locator("button[data-act=apri-tappa]").first().click();
}
await page.click(".cruscotto .mappa-riga .aiuto-btn");
check((await page.locator(".cruscotto .aiuto-testo").innerText()).trim() === "I VP sono quelli ufficiali di Amway, dall'ultima mappa importata (anche da chi ti segue). "
  + "Le bozze ti aiutano a preparare gli ordini e la chiusura del mese, ma non cambiano i VP.", "063: il «?» dei VP con il testo di Stefano");
await page.click(".cruscotto .mappa-riga .aiuto-btn");

// 2b. Il mio mese: + VP e niente struttura nella pagina Io
check(!(await page.locator(".miei-numeri button[data-act=ordine], .miei-numeri button[data-act=totale-mese], .miei-numeri button[data-act=importa]").count()),
  "nel mio mese niente più + Ordine, Aggiorna il totale, Importa");
// 063: una mappa più recente (anche importata da chi sta sopra) cambia i VP del mese: su a 100, poi giù a 80
await mappaIn(page, anna.id, 100);
await page.locator("button[data-act=ordini] b", { hasText:"100 VP · mese" }).waitFor(); check(true, "063: la mappa nuova porta i VP a 100");
const mappaAnna2 = await mappaIn(page, anna.id, 80);
await page.locator("button[data-act=ordini] b", { hasText:"80 VP · mese" }).waitFor(); check(true, "063: e poi a 80, sempre e solo dalla mappa");
await alMese(page); check((await page.locator(".cruscotto .anello small").innerText()).trim() === "di 100 VP", "obiettivo invariato");
check((await page.locator(".cruscotto .mappa-riga > span").first().innerText()).trim() === "VP: mappa " + delGiornoIt(mappaAnna2.dati_al), "063: in «Il mio mese» la data della mappa");
{ /* «mappa dell'8 …», «del 1° …», «dell'11 …» */
  const nomeM = new Intl.DateTimeFormat("it-IT", { timeZone:"Europe/Rome", month:"long" }).format(new Date()), dett = [];
  for(const [g, t] of [["08", "dell'8"], ["01", "del 1°"], ["11", "dell'11"]]){
    await mappaIn(page, anna.id, 80, null, { dati_al:meseOra() + "-" + g + "T10:00:00Z" });
    await page.locator(".cruscotto .mappa-riga", { hasText:`VP: mappa ${t} ${nomeM}` }).waitFor({ timeout:5000 }).then(() => dett.push(t)).catch(() => {});
  }
  check(dett.length === 3, "063: «mappa dell'8 …», «del 1° …», «dell'11 …» (" + dett.join(", ") + ")");
}
await apriMese(page); await page.locator(".card.mio-mese").first().screenshot({ path: S + "/e2e/7-mese.png" });
check(!(await page.getByText("La mia struttura").count()), "struttura non nella pagina Io");
await page.click("button[data-act=vista-profilo]");
check(await page.getByText("Il mio link personale").isVisible(), "link personale nel Profilo (omino in alto a destra)");
await page.click("button[data-act=vista-io]");
check(!(await page.locator("button[data-act=menu]").count()), "niente più menu ⋯");

// 3. Struttura: niente inserimenti a mano, si importa il report Amway (pagina Gruppo)
const oggiCsv = new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome" }).format(new Date());
const meseFile = oggiCsv.slice(0, 4) + oggiCsv.slice(5, 7);
const csvRiga = v => v.map(x => `"${x}"`).join(",");
const testaCsv = ["Qualifica Amway Partner","Codice Amway Partner Sponsor","Codice Amway Partner","Paese","Nome","Data di ingresso","Telefono","Email",
  "Indirizzo","Data di rinnovo","VPG","VPP","VP reso","Percentuale di bonus","VVG","VP Cliente","VP Rubino"," Clienti"];
const persona = (liv, sp, cod, nome, vpp) => [String(liv), "'" + sp, "'" + cod, "'Italia", "'" + nome, "'01 gennaio 2020", "'Principale: +39 000", "'x@esempio.it",
  "'Citta | XX | 00000 | Italia", "'31 dicembre 2026", "'1.234,56", "'" + vpp, "0", "'0%", "1234.56", "'0,00", "0", "'0"];
const creaCsv = (mese, righe) => "﻿" + [csvRiga(["Amway","CONFIDENZIALE - REPORT DI PROVA"]), csvRiga(["Mese di competenza", mese]), csvRiga(testaCsv)]
  .concat(righe.map(csvRiga)).join("\n");
const scegliFile = async (pg, nome, testo, daGruppo) => {
  /* l'import sta in Gruppo (e nel promemoria di Io): se la pagina aperta non lo ha, si va in Gruppo */
  /* «Importa da Amway» apre subito la scelta dei file: in Gruppo c'è sempre */
  if(!(await pg.locator(".sheet").count()) && !(await pg.locator("input.file-amway").count())) await pg.click("button[data-act=vista-gruppo]");
  await mettiFile(pg, { name:nome, mimeType:"text/csv", buffer:Buffer.from(testo) });
};
/* 033: chi è appena entrato è "in attesa della mappa" finché un report della upline non lo mostra */
check(await page.locator(".avviso-attesa .stato-attesa").isVisible(), "chi è appena entrato è in attesa della mappa (riga sotto «Per iniziare»)");
/* come dopo l'import della sua upline: confermato e messo al suo posto dalla mappa del mese in corso (046: mappa_mese) */
const confermaCodice = async (pg, codice) => pg.evaluate(([c, m]) => { const p = window.__DB.partners.find(x => x.codice_amway === c); p.confermato_il = new Date().toISOString();
  p.mappa_mese = m; }, [codice, new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome" }).format(new Date()).slice(0, 7) + "-01"]);
await confermaCodice(page, "2000001");   // come dopo l'import della sua upline
await page.click("button[data-act=vista-gruppo]");
await page.getByText("Il mio gruppo").first().waitFor();
check(!(await page.locator(".azioni").count()), "niente barra azioni nella pagina Gruppo");
check(await page.getByText("Invita un nuovo partner").isVisible(), "invito nella pagina Gruppo");
check(await page.getByText("Ancora nessuno nel tuo gruppo").isVisible(), "gruppo vuoto");
check(!(await page.locator("button[data-act=aggiungi]").count()), "niente più + Aggiungi persona");
await scegliFile(page, "anna.csv", creaCsv(meseFile, [persona(1, "9", "2000001", "BIANCHI, ANNA", "80,00"),
  persona(2, "2000001", "1000001", "ROSSI, MARCO", "0,00"), persona(3, "1000001", "1000002", "VERDI, LUCA", "12,50")]), true);
/* l'import è diretto: niente anteprima, niente spunte né consenso; alla fine il riepilogo */
await page.locator(".sheet h2", { hasText:"importata" }).waitFor();
check(await page.locator(".sheet .imp-nuovi", { hasText:"Nuove nella tua struttura · 2" }).getByText("Luca Verdi (1000002)").isVisible(),
  "import diretto: 2 persone nuove, entrano tutte, elencate nel riepilogo");
check(!(await page.locator(".sheet input[name=nascondi], .sheet input[name=consenso], .sheet form[data-form=importa]").count()),
  "niente anteprima: né caselle da spuntare né consenso né pulsante Importa");
await page.screenshot({ path: S + "/e2e/26-importa.png", fullPage:true });
await page.getByText(/2 persone aggiunte/).waitFor(); check(true, "import: 2 persone aggiunte");
await page.click(".sheet button[data-act=chiudi]");
check(await page.locator(".albero.struttura li", { hasText:"Marco Rossi" }).locator(".pallino-app.no[aria-label='senza app']").isVisible()
  && !await page.locator(".albero.struttura li", { hasText:"Marco Rossi" }).locator(".pill", { hasText:"senza app" }).count(), "Marco senza app nella struttura: il pallino grigio, niente scritta");
check(await page.locator(".albero.struttura li", { hasText:"Marco Rossi" }).getByText("0 VP · gruppo 1.234,56").isVisible(), "numeri accanto al nome: VP di gruppo dal report");
check(await page.getByText("2 persone", { exact:true }).isVisible(), "conteggio persone del gruppo");
check((await page.locator(".testata .mappa-gruppo").innerText()).startsWith("VP: mappa del"), "063: in cima al Gruppo una sola data, quella della mappa");
await sync(page);
const marco = DB.partners.find(p => p.nome === "Marco Rossi"), luca = DB.partners.find(p => p.nome === "Luca Verdi");
check(marco.sponsor_id === anna.id && luca.sponsor_id === marco.id && marco.gestore_id === anna.id && luca.codice_amway === "1000002",
  "posizioni del report, importate da Anna");
check(DB.partners.find(p => p.id === anna.id).codice_amway === "2000001", "codice di Anna invariato");
await page.screenshot({ path: S + "/e2e/2-struttura.png", fullPage:true });
// scheda di Marco: inserisco i suoi numeri
await page.locator(".albero.struttura li", { hasText:"Marco Rossi" }).locator("button[data-act=apri-scheda]").click();
await page.getByText("Scheda partner").waitFor();
check(await page.getByText("importata da te dal report Amway: la vedi solo tu").isVisible(), "scheda di chi è importato");
check(!(await page.locator("button[data-act=in-mezzo]").count()) && !(await page.locator("button[data-act=manda-link]").count())
  && !(await page.locator("button[data-act=cambia-sponsor]").count()), "niente più Manca qualcuno sopra, link personale, cambia sponsor");
check(!(await page.locator(".azioni").count()), "niente barra delle mie azioni nella scheda");
await azioniScheda(page);
check(!(await page.locator(".griglia-azioni button[data-act=ordine], .griglia-azioni button[data-act=totale-mese]").count())
  && await page.locator(".griglia-azioni button").count() === 3, "063: nella scheda di chi non ha l'app solo + Contatto, + Piano, + Cliente (niente VP a mano)");
await page.locator(".griglia-azioni button[data-act=contatto]").click();
await page.getByText("Contatto registrato per Marco").waitFor();
check(await page.locator(".oggi li", { hasText:"Contatto" }).getByText("inserito da te").isVisible(), "ogni dato mostra chi l'ha inserito");
await sync(page);
check(DB.activities.filter(a => a.partner_id === marco.id).length === 1, "i dati sono di Marco, non miei");
// 063: i VP di chi non ha l'app vengono dalla mappa, con la sua data
await page.click("button[data-act=scheda-tab][data-tab=numeri]");
check(await page.locator(".dati-scheda div", { hasText:"VP personali" }).locator("b").innerText() === "0"
  && (await page.locator(".mappa-scheda").innerText()).startsWith("VP: mappa del"), "063: nella scheda di Marco i VP della mappa con la data della mappa");
await azioniScheda(page);
await page.screenshot({ path: S + "/e2e/11-scheda-gestito.png", fullPage:true });
// 041: Anna (nella mappa) invita Marco dalla voce «Invita» della pagina Gruppo
await page.locator("button[data-act=vista-gruppo]").first().click();
await page.waitForTimeout(1500);   // finiti i salvataggi in corso: un ridisegno svuoterebbe i campi del foglio
/* scrive nei campi del foglio e controlla che ci siano ancora (un ridisegno in arrivo li svuoterebbe: si riscrivono) */
const compila = async campi => { for(let t = 0; t < 4; t++){ for(const [sel, v] of campi) await page.fill(sel, v); await page.waitForTimeout(200);
  const ok = await Promise.all(campi.map(([sel, v]) => page.inputValue(sel).then(x => x === v))); if(ok.every(Boolean)) return; } };
await page.locator(".card.invita button[data-act=invita]").click();
await page.locator(".sheet h2", { hasText:"Invita un nuovo partner" }).waitFor();
await page.click(".sheet button.primary");
check(await page.locator(".sheet .errore").innerText() === "Scrivi nome e cognome della persona.", "Invita: serve il nome");
await compila([[".sheet input[name=nome]", "Marco Rossi"], [".sheet input[name=codice_amway]", "1000001"], [".sheet input[name=codice_amway2]", "1000010"]]);
await page.click(".sheet button.primary");
check(await page.locator(".sheet .errore").innerText() === "I due codici non sono uguali: controllali.", "Invita: i due codici devono essere uguali");
await compila([[".sheet input[name=nome]", "Marco Rossi"], [".sheet input[name=codice_amway]", "2000001"], [".sheet input[name=codice_amway2]", "2000001"]]);
await page.click(".sheet button.primary");
check(await page.locator(".sheet .errore").innerText() === "Con questo codice Amway c'è già qualcuno che usa l'app.", "Invita: non si invita chi usa già l'app");
await compila([[".sheet input[name=nome]", "Marco Rossi"], [".sheet input[name=codice_amway]", "1000001"], [".sheet input[name=codice_amway2]", "1000001"]]);
await page.click(".sheet button.primary");
await page.locator(".sheet h2", { hasText:"Il link per Marco Rossi" }).waitFor();
const linkMarco = await page.locator(".sheet .linkbox").innerText();
check(/#invito=[0-9a-f]{32}$/.test(linkMarco) && !linkMarco.includes("1000001") && !/marco/i.test(linkMarco),
  "041: nel link solo un codice casuale, né nome né codice Amway");
const waMarco = decodeURIComponent((await page.locator(".sheet a.btn.wa").getAttribute("href")).replace("https://wa.me/?text=", ""));
check(waMarco.startsWith("Ciao Marco! Sono Anna: ti mando Growup") && waMarco.includes("vale 7 giorni") && waMarco.endsWith("\n\n" + linkMarco),
  "Invita: il messaggio per WhatsApp con il nome, i tre passi e il link");
await page.screenshot({ path: S + "/e2e/21b-invito-link.png" });
await page.click(".sheet button[data-act=chiudi]");
const rigaMarco = await page.locator(".card.invita li", { hasText:"Marco Rossi" }).innerText(); check(rigaMarco.includes("Aperto fino al"), "Invita: l'invito è nella lista, aperto " + JSON.stringify(rigaMarco));
await sync(page);
await ctx.close();

// 4. Marco entra con il suo invito: ritrova il suo profilo (era già nella mappa di Anna)
({ ctx, page } = await apri({}, linkMarco.slice(linkMarco.indexOf("#"))));
await page.getByText("Ti ha invitato Anna Bianchi").waitFor();
await page.selectOption("select[name=qualifica]", "pin:6");
await page.check("input[name=privacy]");
await page.click("form button.primary");
await perche(page);
await page.getByText("Ciao Marco").waitFor(); await tappaMese(page);
check(await page.getByText("6% raggiunto").isVisible(), "pin di Marco mostrato");
check(await page.getByText("Path to Bronze").first().isVisible(), "pin senza Bronze -> Path to Bronze");
await alMese(page); check((await page.locator(".cruscotto .mappa-riga").innerText()).includes("VP: mappa "), "033: Marco ha i VP del report importato da Anna (vincono su quelli scritti a mano)");
await page.click("button[data-act=vista-gruppo]");
check(await page.locator(".albero.struttura li", { hasText:"Luca Verdi" }).count() === 1, "033: Marco vede Luca sotto di sé, anche se l'ha importato Anna");
await page.click("button[data-act=vista-io]");
check(!(await page.getByText("3 nuove prime linee").count()) && !(await page.getByText("iscritte dal").count()), "Path to Bronze senza vincolo di data");
await page.screenshot({ path: S + "/e2e/4-marco.png", fullPage:true });
await sync(page); await ctx.close();
check(DB.partners.find(p => p.nome === "Marco Rossi").id === marco.id && DB.partners.find(p => p.nome === "Marco Rossi").stato === "attivo"
  && DB.partners.filter(p => p.nome === "Marco Rossi").length === 1, "Marco ha preso il suo profilo: ora usa l'app, nessun doppione");

// 5. Partner già avviato con pin 12%: niente data obbligatoria
({ ctx, page } = await apri({}, invitoPer("R", "Bea Verdi", "2000005")));
await page.getByText("Benvenuto in Growup").waitFor();
await page.selectOption("select[name=qualifica]", "pin:12");
check(await page.getByText("(facoltativa)").isVisible(), "data facoltativa per chi ha già un pin");
await page.check("input[name=privacy]"); await page.click("form button.primary");
await perche(page);
await page.getByText("Ciao Bea").waitFor(); await tappaMese(page);
check(await page.getByText("12% raggiunto").isVisible(), "pin 12% mostrato");
await sync(page); await ctx.close();

// 6. Bronze Foundation con pagamenti (regressione)
({ ctx, page } = await apri({}, invitoPer("R", "Ciro Neri", "2000006")));
await page.getByText("Benvenuto in Growup").waitFor();
await page.selectOption("select[name=qualifica]", "foundation_9");
check(await page.locator("input[name=mese]").isVisible(), "campi pagamenti visibili");
/* tre mesi prima del mese in corso: «restano 15 mesi su 18» vale qualunque giorno giri il test */
await page.fill("input[name=mese]", (() => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 3); return d.toISOString().slice(0, 7); })());
await page.fill("input[name=pagamenti]", "3");
await page.check("input[name=privacy]"); await page.click("form button.primary");
await perche(page);
await page.getByText("Ciao Ciro").waitFor(); await tappaMese(page);
check(await page.getByText("Pagamenti 3 di 12, restano 15 mesi su 18").isVisible(), "pagamenti");
await page.screenshot({ path: S + "/e2e/5-avviato.png", fullPage:true });
check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "niente scroll orizzontale");
await sync(page); await ctx.close();

// 7. Radice (privacy non ancora accettata) entra con il link personale
({ ctx, page } = await apri({ colorScheme:"dark" }, "#chiave=" + "a".repeat(32)));
await page.getByText("Il tuo profilo è già pronto").waitFor();
/* informativa (3 novembre): conservazione, fornitori, reclamo al Garante, solo maggiorenni */
check(await page.evaluate(() => { const t = document.querySelector("form[data-form=privacy-primo]").textContent;
    return ["Per quanto.", "dopo 12 mesi", "Supabase", "GitHub", "Cloudflare", "Garante per la protezione dei dati personali", "almeno 18 anni"].every(x => t.includes(x)); }),
  "l'informativa dice per quanto si tengono i dati, chi aiuta, il reclamo al Garante e solo maggiorenni");
await page.check("input[name=privacy]"); await page.click("form button.primary");
await perche(page);
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.click("button[data-act=vista-gruppo]");
check(await page.locator(".albero.struttura li", { hasText:"Marco Rossi" }).isVisible()
  && await page.locator(".albero.struttura li", { hasText:"Luca Verdi" }).count() > 0, "033: la radice vede anche le persone importate da Anna (una sola struttura)");
// niente conferme: Bea (pin 12%) ha dichiarato un punto di partenza, lo sponsor lo vede soltanto
check(!(await page.locator("button[data-act=conferma]").count()), "nessuna conferma del punto di partenza");
check(await page.locator(".in-attesa li", { hasText:"Bea Verdi" }).isVisible() && !(await page.locator(".albero.struttura li", { hasText:"Bea Verdi" }).count()),
  "033: chi è appena entrato è «In attesa della mappa», fuori dalla struttura");
await sync(page); await ctx.close();
/* 12 novembre 2026: chi entra da avviato (qui senza data di iscrizione) trova il Seguimi acceso dopo «Da dove parti?».
   I test che seguono guardano «Il mio giorno» senza Seguimi (il loro Seguimi lo accendono da sé): si riparte senza righe. */
check(JSON.stringify((DB.seguimi || []).filter(x => x.partner_id === "R")) === JSON.stringify([{ partner_id:"R", attivo:true, condividi:false }]),
  "avviato al primo ingresso (la radice, senza data di iscrizione): Seguimi acceso, «condividi» spento");
DB.seguimi = []; DB.seguimiGiorni = [];
DB.partners.find(p => p.nome === "Bea Verdi").confermato_il = new Date().toISOString();   // come dopo un import della mappa
({ ctx, page } = await apri({ colorScheme:"dark" }, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.screenshot({ path: S + "/e2e/46-io-scuro.png", fullPage:true });
await page.click(".sezioni-io button[data-sez=guida]"); await page.locator(".guida-stabilita").waitFor();
await page.screenshot({ path: S + "/e2e/47-verifica-scuro.png", fullPage:true });
await page.click("button[data-act=vista-profilo]"); await page.locator(".guida-seguimi").waitFor();
await page.screenshot({ path: S + "/e2e/47-profilo-scuro.png", fullPage:true });
await page.click("button[data-act=vista-io]"); await page.click(".sezioni-io button[data-sez=giorno]");
await page.click("button[data-act=vista-gruppo]");
await page.locator(".albero.struttura li", { hasText:"Bea Verdi" }).locator("button[data-act=apri-scheda]").click();
check(await page.getByText("Punto di partenza dichiarato: 12%").isVisible() && !(await page.locator("button[data-act=conferma]").count()),
  "scheda: punto di partenza solo come informazione");
await page.click("button.link[data-act=vista-gruppo]");
// ognuno corregge il proprio, dal fondo della pagina
await page.click("button[data-act=vista-profilo]");
await page.click("button[data-act=partenza]");
check(await page.locator(".sheet select[name=qualifica]").inputValue() === "", "il dichiarato è già selezionato");
await page.selectOption(".sheet select[name=qualifica]", "pin:3");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Punto di partenza aggiornato").waitFor();
await sync(page);
check(DB.partners.find(p => p.id === "R").percentuale_iniziale === 3, "il proprio punto di partenza corretto");
await page.click("button[data-act=vista-profilo]");
await page.click("button[data-act=partenza]");
await page.selectOption(".sheet select[name=qualifica]", "");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Punto di partenza aggiornato").waitFor();
await sync(page);
await page.click("button[data-act=vista-gruppo]");
// la radice importa la sua rete, tutta (anche Zeno con 0 VP); Bea è di Ciro secondo il report
const reportRadice = creaCsv(meseFile, [persona(1, "9", "1111111", "ROSSI, MARIO", "120,00"),
  persona(2, "1111111", "2000001", "BIANCHI, ANNA", "80,00"), persona(3, "2000001", "1000003", "NERI, PAOLO", "10,00"),
  persona(3, "2000001", "1000001", "ROSSI, MARCO", "150,00"), persona(4, "1000001", "1000002", "VERDI, LUCA", "5,00"),
  persona(2, "1111111", "2000006", "NERI, CIRO", "0,00"), persona(3, "2000006", "2000005", "VERDI, BEA", "0,00"),
  persona(2, "1111111", "3000000", "ZERO, ZENO", "0,00")]);
await scegliFile(page, "radice.csv", reportRadice, true);
await page.locator(".sheet h2", { hasText:"importata" }).waitFor();
check(await page.locator(".sheet .imp-spostati").getByText("Bea Verdi (da te a Ciro Neri)").isVisible(),
  "riepilogo: Bea va sotto il suo sponsor del report");
await page.getByText(/2 persone aggiunte/).waitFor(); check(true, "la radice importa tutta la sua rete (Luca c'è già: una sola struttura)");
await page.click(".sheet button[data-act=chiudi]");
await sync(page);
const idDi = n => DB.partners.find(p => p.nome === n).id;
check(DB.partners.find(p => p.nome === "Bea Verdi").sponsor_id === idDi("Ciro Neri"), "Bea sotto Ciro, come nel report");
check(DB.partners.filter(p => p.codice_amway === "1000002").length === 1, "033: Luca è uno solo, aggiornato dall'ultimo import");
const lucaR = DB.partners.find(p => p.codice_amway === "1000002");
check(lucaR.sponsor_id === marco.id && DB.partners.find(p => p.nome === "Paolo Neri").sponsor_id === anna.id,
  "chi usa l'app resta sotto chi usa l'app: Luca sotto Marco, Paolo sotto Anna");
const zeno = DB.partners.find(p => p.codice_amway === "3000000");
check(zeno && !(DB.nascosti || []).some(x => x.nascosto_id === zeno.id) && await page.locator(".albero.struttura li", { hasText:"Zeno Zero" }).count() === 1,
  "la mappa fa fede: anche Zeno (0 VP) entra ed è visibile, l'import non nasconde nessuno");
// al secondo import nessuna persona nuova
await scegliFile(page, "radice.csv", reportRadice, true);
await page.locator(".sheet h2", { hasText:"importata" }).waitFor();
check(!(await page.locator(".sheet .imp-nuovi").count()), "secondo import: nessuna persona nuova");
await page.click(".sheet button[data-act=chiudi]");
// Zeno lo nascondo io, dalla sua scheda (solo per me: l'import non nasconde più nessuno)
await page.locator(".albero.struttura li", { hasText:"Zeno Zero" }).locator("button[data-act=apri-scheda]").click();
await azioniScheda(page);
await page.click("button[data-act=nascondi]");
await page.getByText("Zeno Zero nascosto dalla tua struttura").waitFor();
check(!(await page.locator(".albero.struttura li", { hasText:"Zeno Zero" }).count()) && await page.getByText("1 persona nascosta").isVisible(),
  "Zeno nascosto a mano: non si vede nella struttura, 1 persona nascosta");

// livelli come nei report Amway, gruppi richiudibili
const rigaLuca = page.locator(".albero.struttura li", { hasText:"Luca Verdi" });
check(await rigaLuca.locator(".livello").innerText() === "4" && !(await rigaLuca.innerText()).includes("sponsor"), "Luca: livello 4, senza la dicitura sponsor");
check(await page.locator(".albero.struttura li", { hasText:"Anna Bianchi" }).locator(".livello").innerText() === "2", "Anna, frontale: livello 2");
check(await page.locator(".albero.struttura li").first().locator(".livello").innerText() === "1"
  && (await page.locator(".albero.struttura li").first().innerText()).includes("Stefano e Alessia"), "in cima chi usa l'app: livello 1");
await page.screenshot({ path: S + "/e2e/22-livelli.png", fullPage:true });
await page.locator(".albero.struttura li", { hasText:"Anna Bianchi" }).locator("button[data-act=piega]").click();
check(await page.locator(".albero.struttura li", { hasText:"Luca Verdi" }).isHidden() && await page.locator(".albero.struttura li", { hasText:"Marco Rossi" }).isHidden(),
  "gruppo di Anna richiuso: Marco e Luca nascosti");
check((await page.locator(".albero.struttura li", { hasText:"Anna Bianchi" }).locator("button[data-act=piega]").innerText()).trim() === "▸ 3", "Anna: ▸ 3");
// la ricerca trova anche dentro un gruppo richiuso: solo le persone trovate, con la loro linea e il loro sponsor
await page.fill("#cerca-struttura", "lùca");
const rigaLucaR = page.locator(".albero.struttura li", { hasText:"Luca Verdi" });
check(await rigaLucaR.isVisible() && await page.locator(".albero.struttura li:visible").count() === 1,
  "ricerca: solo Luca, la persona trovata");
check((await rigaLucaR.locator(".percorso").innerText()).trim() === "Linea di Anna Bianchi › Marco Rossi (sponsor)", "ricerca: sotto Luca la sua linea e il suo sponsor");
check((await page.locator("#cerca-esito").innerText()).startsWith("1 persona trovata"), "ricerca: 1 persona trovata");
await page.screenshot({ path: S + "/e2e/23-ricerca.png" });
await page.fill("#cerca-struttura", "anna");
check((await page.locator(".albero.struttura li", { hasText:"Anna Bianchi" }).locator(".percorso").innerText()).trim() === "Tuo frontale"
  && await page.locator(".albero.struttura li", { hasText:"Anna Bianchi" }).locator("button[data-act=piega]").isHidden(),
  "ricerca: un frontale è «Tuo frontale», niente frecce durante la ricerca");
check(await page.locator("#cerca-struttura").inputValue() === "anna", "ricerca: il testo cercato resta");
await page.fill("#cerca-struttura", "zzz");
check(await page.getByText("Nessuno con questo nome nel tuo gruppo.").isVisible(), "ricerca senza risultati");
await page.fill("#cerca-struttura", "");
check(await page.locator(".albero.struttura li", { hasText:"Ciro Neri" }).isVisible() && await page.locator(".albero.struttura li", { hasText:"Luca Verdi" }).isHidden(), "ricerca vuota: torna com'era");
await page.locator(".albero.struttura li", { hasText:"Anna Bianchi" }).locator("button[data-act=piega]").click();
check(await page.locator(".albero.struttura li", { hasText:"Luca Verdi" }).isVisible(), "gruppo riaperto");
// nascondi: sparisce solo Ciro (per la radice); Bea, sotto di lui, resta con il suo livello vero, e Ciro si rimette
await page.locator(".albero.struttura li", { hasText:"Ciro Neri" }).locator("button[data-act=apri-scheda]").click();
await azioniScheda(page);
await page.click("button[data-act=nascondi]");
await page.getByText("Ciro Neri nascosto dalla tua struttura").waitFor();
check(!(await page.locator(".albero.struttura li", { hasText:"Ciro Neri" }).count()) && await page.locator(".albero.struttura li", { hasText:"Bea Verdi" }).isVisible(),
  "nascosto solo Ciro: Bea, sotto di lui, resta visibile");
check(await page.locator(".albero.struttura li", { hasText:"Bea Verdi" }).locator(".livello").innerText() === "3"
  && !(await page.locator(".albero.struttura li", { hasText:"Bea Verdi" }).getAttribute("data-path")).includes(idDi("Ciro Neri")),
  "Bea tiene il livello del report e sale sotto il primo sponsor visibile");
await page.click("button[data-act=nascoste]");
check(await page.locator(".sheet li", { hasText:"Ciro Neri" }).getByText("Livello 2 · sotto te · 1 persona sotto").isVisible(), "Rivedi: si vede dove sta la persona");
await page.locator(".sheet li", { hasText:"Ciro Neri" }).locator("button[data-act=mostra]").click();
await page.getByText("Ciro Neri di nuovo nella tua struttura").waitFor();
// dall'elenco si nasconde anche chi è visibile
await page.click(".sheet button[data-filtro=visibili]");
await page.locator(".sheet li", { hasText:"Bea Verdi" }).locator("button[data-act=nascondi-qui]").click();
await page.getByText("Bea Verdi nascosto dalla tua struttura").waitFor();
await page.click(".sheet button[data-act=chiudi]");
check(await page.locator(".albero.struttura li", { hasText:"Ciro Neri" }).isVisible() && !(await page.locator(".albero.struttura li", { hasText:"Bea Verdi" }).count()),
  "Ciro di nuovo visibile, Bea nascosta dall'elenco");
// struttura completa: le nascoste al loro posto, in grigio, e si rimettono dalla riga
await page.click("button[data-act=con-nascoste]");
check(await page.locator(".albero.struttura li", { hasText:"Ciro Neri" }).isVisible() && !(await page.locator(".albero.struttura li", { hasText:"Bea Verdi" }).isVisible()),
  "struttura completa: parte con i gruppi chiusi");
await page.locator(".albero.struttura li", { hasText:"Ciro Neri" }).locator("button[data-act=piega]").click();
check(await page.locator(".albero.struttura li.nascosta", { hasText:"Bea Verdi" }).isVisible(), "Mostra anche le nascoste: Bea in grigio al suo posto");
await page.locator(".albero.struttura li", { hasText:"Bea Verdi" }).locator("button[data-act=mostra]").click();
await page.getByText("Bea Verdi di nuovo nella tua struttura").waitFor();
await page.click("button[data-act=con-nascoste]");
check(await page.locator(".albero.struttura li", { hasText:"Bea Verdi" }).isVisible() && !(await page.locator(".albero.struttura li.nascosta").count()),
  "Ciro e Bea di nuovo visibili");
// nessuno cancella: anche le persone importate si nascondono soltanto
await page.locator(".albero.struttura li", { hasText:"Paolo Neri" }).locator("button[data-act=apri-scheda]").click();
check(!(await page.locator("button[data-act=cancella]").count()), "niente più Cancella dalla struttura");
await azioniScheda(page);
await page.click("button[data-act=nascondi]");
await page.getByText("Paolo Neri nascosto dalla tua struttura").waitFor();
await sync(page);
check(DB.partners.some(p => p.nome === "Paolo Neri") && !(await page.locator(".albero.struttura li", { hasText:"Paolo Neri" }).count()), "Paolo nascosto, non cancellato");
await page.click("button[data-act=nascoste]");
check(await page.locator(".sheet li", { hasText:"Zeno Zero" }).isVisible() && await page.locator(".sheet li", { hasText:"Paolo Neri" }).isVisible(), "elenco delle nascoste");
await page.locator(".sheet li", { hasText:"Paolo Neri" }).locator("button[data-act=apri-nascosta]").click();
await azioniScheda(page);
check(await page.getByText("Mostra di nuovo nella mia struttura").isVisible(), "dalla scheda di una nascosta: Mostra di nuovo");
await page.click("button.link[data-act=vista-gruppo]");
// admin: nuovo link personale per chi usa l'app
await page.locator(".albero.struttura li", { hasText:"Anna Bianchi" }).locator("button[data-act=apri-scheda]").click();
await azioniScheda(page);
await page.getByText("Usa l'app: contatti e piani li aggiorna lui; i VP arrivano dalla mappa.").waitFor();
check(!(await page.locator(".griglia-azioni").count()), "nessun inserimento per chi usa l'app");
await page.click("button[data-act=nuovo-link]");
await page.getByText("Il link di Anna Bianchi").waitFor();
check(await page.getByText("il link vecchio non funziona più").isVisible(), "nuovo link per chi l'ha perso");
await page.screenshot({ path: S + "/e2e/12-scheda-admin.png", fullPage:true });
await page.screenshot({ path: S + "/e2e/6-radice-scuro.png", fullPage:true });
await ctx.close();

// 8. Fase 2: numeri del gruppo nella pagina Io (radice con 3 linee)
const oggiStr = new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome" }).format(new Date());
const mesePrec = (() => { const d = new Date(oggiStr.slice(0, 7) + "-01T00:00:00Z"); d.setUTCDate(0); return d.toISOString().slice(0, 7); })();
DB.partners = [DB.partners.find(p => p.id === "R")];
DB.partners[0].privacy_accettata_il = "2026-10-01T00:00:00Z";
DB.accessi = []; DB.activities = []; DB.goals = []; DB.mgoals = []; DB.storico = []; DB.anonDisattivo = false; DB.numeri = [];
const P = (id, nome, sponsor, codice) => DB.partners.push({ id, nome, sponsor_id:sponsor, stato:"gestito", gestore_id:"R", codice_invito:id.toUpperCase() + "XXXX", codice_amway:codice });
P("l1", "Linea Uno", "R", "7000011"); P("l1b", "Sotto Uno", "l1", "7000012"); P("l2", "Linea Due", "R", "7000021"); P("l3", "Linea Tre", "R", "7000031");
/* 063: i VP solo dalle mappe (un ordine scritto a mano non conta più: c'è, ma non cambia niente) */
const O = (pid, vp, tipo) => DB.activities.push({ id:"a" + DB.activities.length, partner_id:pid, tipo:tipo || "ordine", quantita:1, vp, data:oggiStr, inserito_il:new Date().toISOString() });
O("R", 999);
const lineeR = (a, b, c) => [{ codice:"7000011", vpg:a }, { codice:"7000021", vpg:b }, { codice:"7000031", vpg:c }];
mappa("R", 120, 570, { percentuale:3, linee:lineeR(250, 120, 80) }); mappa("l1", 150, 250, { linee:[{ codice:"7000012", vpg:100 }] }); mappa("l1b", 100); mappa("l2", 120); mappa("l3", 80);
for(let i = 0; i < 3; i++) DB.activities.push({ id:"c" + i, partner_id:"R", tipo:"cliente", quantita:1, data:oggiStr });
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await tappaMese(page);
check(await page.locator(".miei-numeri .riga-apri", { hasText:"Path to Bronze" }).isVisible(), "radice alla tappa Path to Bronze");
check(await page.locator(".req li", { hasText:"3 linee frontali" }).getByText("2 / 3").isVisible(), "linee attive vere: 2 su 3");
check(await page.locator(".spinta").innerText() === "Linee attive: 2 su 3. Manca 1 linea da 100 VP per il Path to Bronze.", "linee mancanti come dato, senza consiglio");
check(await page.locator(".linee li", { hasText:"Linea Uno" }).getByText("250 VP").isVisible(), "VP di gruppo della linea 1 (150 + 100)");
check(await page.getByText("3% questo mese").isVisible(), "percentuale del mese: 570 VP = 3%");
await apriMese(page); check(await page.locator(".mio-mese .blocco-numeri").getByText("570").isVisible(), "VP di gruppo nel mio mese");
await page.screenshot({ path: S + "/e2e/8-gruppo-ptb.png", fullPage:true });
// la scheda di un partner: le sue linee frontali con il titolo; chi è nella struttura si apre toccando il nome
await page.click("button[data-act=vista-gruppo]");
await page.locator(".albero.struttura li", { hasText:"Linea Uno" }).first().locator("button[data-act=apri-scheda]").first().click();
check(await page.getByText("Le sue linee frontali").isVisible(), "scheda partner: il titolo sopra le linee frontali");
await page.locator(".linee button[data-act=apri-scheda]", { hasText:"Sotto Uno" }).click();
await page.locator(".card h2", { hasText:"Sotto Uno" }).waitFor();
check(true, "toccando il nome di una linea si apre la sua scheda");
check(await page.locator("button[data-act=scheda-indietro]", { hasText:"Indietro" }).isVisible() && await page.locator("button[data-act=vista-gruppo]", { hasText:"Il mio gruppo" }).isVisible(),
  "scendendo lungo una linea: Indietro e Il mio gruppo");
await page.click("button[data-act=scheda-indietro]");
await page.locator(".card h2", { hasText:"Linea Uno" }).waitFor();
check(!(await page.locator("button[data-act=scheda-indietro]").count()), "Indietro torna alla scheda di prima");
await page.locator(".linee button[data-act=apri-scheda]", { hasText:"Sotto Uno" }).click();
await page.locator(".card h2", { hasText:"Sotto Uno" }).waitFor();
await page.evaluate(() => { const el = document.querySelector("#app");
  const t = (tipo, x) => { const k = new Touch({ identifier:1, target:el, clientX:x, clientY:400 });
    el.dispatchEvent(new TouchEvent(tipo, { bubbles:true, cancelable:true, touches:tipo === "touchend" ? [] : [k], changedTouches:[k] })); };
  t("touchstart", 80); t("touchend", 320); });
await page.locator(".card h2", { hasText:"Linea Uno" }).waitFor();
check(true, "con il dito si torna alla scheda di prima");
await page.click("button[data-act=vista-gruppo]");
await sync(page); await ctx.close();
// la terza linea arriva a 120: Path to Bronze fatto; poi tanti VP su una sola linea: 9% ma non Foundation
mappa("R", 120, 1310, { percentuale:9, linee:lineeR(950, 120, 120) }); mappa("l1", 150, 950, { linee:[{ codice:"7000012", vpg:800 }] }); mappa("l1b", 800); mappa("l3", 120);
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await tappaMese(page);
check(await page.getByText("✓ Path to Bronze").isVisible(), "Path to Bronze riconosciuto dai numeri");
await tappaMese(page); check(await page.getByText("9% questo mese").isVisible(), "1.310 VP di gruppo = 9%");
await tappaMese(page); check(await page.getByText(/9% raggiunto · Bronze Foundation 9% non qualificato: mancano 2 linee da almeno 200 VP/).isVisible(), "percentuale e qualifica distinte");
await page.screenshot({ path: S + "/e2e/9-distinti.png", fullPage:true });
await sync(page); await ctx.close();
// storico: un mese chiuso da Bronze Foundation 9% -> tappa successiva e pagamenti
/* 063: lo storico viene dalle mappe dei mesi passati */
mappa("R", 150, 1300, { mese:mesePrec, percentuale:9, linee:lineeR(600, 300, 400) });
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await tappaMese(page);
check(await page.locator(".miei-numeri .riga-apri", { hasText:"Bronze Foundation 12%" }).isVisible(), "dopo un mese da Foundation 9% si punta al 12%");
await tappaMese(page); check(await page.getByText(/Pagamenti 1 di 12, restano 17 mesi su 18/).isVisible(), "pagamenti contati dallo storico");
await apriMese(page); await page.click("button[data-act=storico]");
await page.getByText("Il mio storico").waitFor();
check(await page.locator(".storico li").count() >= 2, "storico: mese chiuso e mese in corso");
check(await page.locator(".storico li", { hasText:"chiuso" }).getByText("Bronze Foundation 9%").isVisible(), "qualifica del mese chiuso");
await page.screenshot({ path: S + "/e2e/10-storico.png" });
await page.click(".sheet button:has-text('Chiudi')");
await ctx.close();

// 9. Blocco 3: imbuto ed etichette
DB.partners = [DB.partners.find(p => p.id === "R")];
DB.activities = []; DB.goals = []; DB.mgoals = []; DB.storico = [];
const giorniFa = n => { const d = new Date(oggiStr + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const Q = (id, nome, agg) => DB.partners.push({ id, nome, sponsor_id:"R", stato:"attivo", codice_invito:id.toUpperCase() + "YYYY",
  ultimo_aggiornamento:giorniFa(agg) + "T10:00:00Z", creato_il:giorniFa(60) + "T10:00:00Z", partenza_confermata_il:"2026-10-01" });
const A = (pid, tipo, n, vp) => { for(let i = 0; i < n; i++) DB.activities.push({ id:"x" + DB.activities.length, partner_id:pid, tipo, quantita:1,
  vp: vp != null ? vp : null, data:giorniFa(i % 20), inserito_il:new Date().toISOString() }); };
Q("rosa", "Rosa Ferma", 20); Q("lino", "Lino Lista", 1); Q("ivo", "Ivo Invito", 1); Q("fede", "Fede Followup", 1); Q("cri", "Cri Crescita", 1);
DB.partners.push({ id:"gino", nome:"Gino Senza App", sponsor_id:"R", stato:"gestito", gestore_id:"R", codice_invito:"GINOYY",
  ultimo_aggiornamento:giorniFa(30) + "T10:00:00Z", creato_il:giorniFa(60) + "T10:00:00Z", partenza_confermata_il:"2026-10-01" });
A("lino", "contatto", 3);
A("ivo", "contatto", 25); A("ivo", "piano", 2);
A("fede", "contatto", 22); A("fede", "piano", 6); A("fede", "ordine", 1, 70);   // 063: l'ordine scritto non conta, solo la mappa (20)
A("cri", "contatto", 25); A("cri", "piano", 6); A("cri", "ordine", 2, 60);
/* 063: per tutti i VP sono quelli della mappa (gli ordini a mano no) */
DB.numeri = [{ visto_da:"R", partner_id:"cri", mese:oggiStr.slice(0, 7), vpp:120, vpg:120, percentuale:null, linee:[], dati_al:new Date().toISOString() }];
mappa("fede", 20);
DB.persone = (DB.persone || []).concat([{ id:"pv1", proprietario:"ivo", nome:"Nome Uno", fase:"lista", esito:null },
  { id:"pv2", proprietario:"ivo", nome:"Nome Due", fase:"invitato", esito:null }]);
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.click("button[data-act=vista-gruppo]");
await page.getByText("Preferiti").first().waitFor();
check(await page.getByText("Situazione per persona").count() === 0, "la sezione Situazione per persona non c'è più");
check(await page.locator(".albero.struttura li", { hasText:"Gino Senza App" }).isVisible(), "Gino resta nella struttura");
check(await page.locator(".card", { hasText:"Preferiti" }).getByText("Segna le persone che vuoi seguire da vicino").isVisible(), "preferiti: vuoto, con la spiegazione");
check(await page.locator(".imbuto").count() === 0, "l'imbuto non c'è più");
// segno Ivo (usa l'app) e Gino (senza app) come preferiti dalla loro scheda
for(const nome of ["Ivo Invito", "Gino Senza App"]){
  await page.locator(".albero.struttura li", { hasText:nome }).locator("button[data-act=apri-scheda]").click();
  await page.locator("button[data-act=preferito]").click();
  await page.getByText(`${nome} nei preferiti`).waitFor();
  check((await page.locator("button[data-act=preferito]").innerText()).trim() === "★", `${nome}: ★ nella scheda`);
  await page.click("button.link[data-act=vista-gruppo]");
}
await sync(page);
check(DB.preferiti.length === 2 && DB.preferiti.every(x => x.partner_id === "R"), "preferiti salvati nel database");
const pref = page.locator(".card", { hasText:"Preferiti" });
const prefIvo = pref.locator("li.preferito", { hasText:"Ivo Invito" });
check(await prefIvo.getByText("Piani sotto soglia").isVisible() && await prefIvo.locator(".obiettivo.debole", { hasText:"Piani" }).isVisible()
  && (await prefIvo.locator(".obiettivo", { hasText:"Contatti" }).locator(".num").innerText()).trim() === "25 / 40", "Ivo nei preferiti: 25 / 40 contatti, piani sotto soglia evidenziati");
await prefIvo.getByText("La sua lista").waitFor();
check(/La sua lista: 1 in lista · 1 in corso · questo mese 0 piani, 0 partner e 0 clienti nuovi · 0 clienti in tutto/.test((await prefIvo.innerText()).replace(/\s+/g, " ")) && !/Nome Uno|Nome Due/.test(await prefIvo.innerText()), "Ivo nei preferiti: i numeri della sua lista, senza nomi");
const prefGino = pref.locator("li.preferito", { hasText:"Gino Senza App" });
check(await prefGino.getByText("senza app · VP dalla mappa").isVisible() && await prefGino.locator(".obiettivo.debole").count() === 0
  && !(await prefGino.getByText("La sua lista").count()), "Gino nei preferiti: senza etichetta e senza lista");
await page.screenshot({ path: S + "/e2e/14-preferiti.png", fullPage:true });
// tolgo Gino
await prefGino.locator("button[data-act=apri-scheda]").click();
await page.locator("button[data-act=preferito]").click();
await page.getByText("Gino Senza App tolto dai preferiti").waitFor();
await page.click("button.link[data-act=vista-gruppo]");
check(await pref.locator("li.preferito").count() === 1, "Gino tolto dai preferiti");
check(!/allenate|lavorate|costruisci|da chiamare|collo di bottiglia/i.test(await page.locator("#app").innerText()), "nessun consiglio nella pagina Gruppo");
await ctx.close();
// le etichette, in ordine di urgenza, nei preferiti (Gino è senza app: niente etichetta)
DB.preferiti = ["rosa", "lino", "ivo", "fede", "cri", "gino"].map(id => ({ partner_id:"R", preferito_id:id }));
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.click("button[data-act=vista-gruppo]");
const etich = await page.locator(".card", { hasText:"Preferiti" }).locator("li.preferito").allInnerTexts();
const etichettaDi = nome => (etich.find(t => t.includes(nome)) || "");
check(etichettaDi("Rosa").includes("Non aggiorna") && etichettaDi("Rosa").includes("ultimo aggiornamento 20 giorni fa"), "Rosa: Non aggiorna");
check(etichettaDi("Lino").includes("Contatti sotto soglia"), "Lino: Contatti sotto soglia");
check(etichettaDi("Ivo").includes("Piani sotto soglia"), "Ivo: Piani sotto soglia");
check(etichettaDi("Fede").includes("VP sotto soglia"), "Fede: VP sotto soglia");
check(etichettaDi("Cri").includes("In crescita"), "Cri: In crescita");
check(!/sotto soglia|In crescita|Non aggiorna/.test(etichettaDi("Gino")), "Gino senza app: niente etichetta");
check(etich[0].includes("Rosa") && etich[etich.length - 1].includes("Gino"), "preferiti ordinati per urgenza");
await page.locator(".card", { hasText:"Preferiti" }).locator("button[data-act=apri-scheda]").first().click();
await page.getByText("Scheda partner").waitFor(); check(true, "dai preferiti si apre la scheda");
await ctx.close();
DB.preferiti = [];

// 10. Blocco 4: nella scheda, questo mese e il mese prima
DB.activities = DB.activities.filter(a => a.partner_id !== "cri");
const ultimoPrec = (() => { const d = new Date(oggiStr.slice(0, 7) + "-01T00:00:00Z"); d.setUTCDate(0); return d.toISOString().slice(0, 10); })();
const B = (tipo, n, data, vp) => { for(let i = 0; i < n; i++) DB.activities.push({ id:"z" + DB.activities.length, partner_id:"cri", tipo, quantita:1,
  vp: vp != null ? vp : null, data, inserito_il:new Date().toISOString() }); };
B("contatto", 2, oggiStr.slice(0, 7) + "-01"); B("piano", 1, oggiStr.slice(0, 7) + "-01");
B("contatto", 5, mesePrec + "-01"); B("contatto", 3, ultimoPrec); B("ordine", 1, mesePrec + "-01", 80);
DB.numeri = [{ visto_da:"R", partner_id:"cri", mese:oggiStr.slice(0, 7), vpp:0, vpg:0, percentuale:null, linee:[], dati_al:new Date().toISOString() },
  { visto_da:"R", partner_id:"cri", mese:mesePrec, vpp:80, vpg:80, percentuale:null, linee:[], dati_al:new Date().toISOString() }];
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.click("button[data-act=vista-gruppo]");
await page.locator(".albero.struttura li", { hasText:"Cri Crescita" }).locator("button[data-act=apri-scheda]").click();
await page.getByText("Questo mese e il mese prima").waitFor();
const riga = async nome => (await page.locator(".confronto tr", { hasText:nome }).locator("td").allInnerTexts()).map(t => t.trim());
const rc = await riga("Contatti");
check(rc.length === 3 && rc[1] === "2" && rc[2] === "8", "contatti: 2 questo mese, 8 il mese prima (solo due colonne) (" + rc.join("|") + ")");
const rp = await riga("Piani");
check(rp[1] === "1" && rp[2] === "0", "piani: questo mese e il mese prima");
const rv = await riga("VP personali");
check(rv[1] === "0" && rv[2] === "80", "034: VP personali di chi ha l'app dal report: questo mese e il mese prima (" + rv.join("|") + ")");
check(!(await riga("Ordini")).length, "034: gli ordini a mano di chi ha l'app non si vedono");
check(await page.locator(".confronto thead th").count() === 3 && !(await page.locator(".confronto td.sotto").count()),
  "niente più colonna «al giorno» del mese prima e niente ▼: solo questo mese e il totale del mese prima");
await page.screenshot({ path: S + "/e2e/15-confronto.png", fullPage:true });

// 11. Fissa una chiamata: calendario e WhatsApp neutro
await azioniScheda(page);
await page.click("button[data-act=chiamata]");
await page.getByText("Chiamata con Cri").waitFor();
const domani = (() => { const d = new Date(oggiStr + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); })();
check(await page.locator(".sheet input[name=data]").inputValue() === domani && await page.locator(".sheet input[name=ora]").inputValue() === "21:00", "proposta: domani alle 21");
await page.fill(".sheet input[name=ora]", "20:30");
await page.selectOption(".sheet select[name=durata]", "45");
await page.selectOption(".sheet select[name=avviso]", "60");
await page.fill(".sheet textarea[name=note]", "Numeri del mese, prossimo piano");
await page.screenshot({ path: S + "/e2e/16-chiamata.png" });
const [scaricato] = await Promise.all([page.waitForEvent("download"), page.click(".sheet button:has-text('Calendario')")]);
const ics = fs.readFileSync(await scaricato.path(), "utf8");
check(/^chiamata-cri-crescita-[a-z0-9]+\.ics$/.test(scaricato.suggestedFilename()), "nome del file .ics, diverso ogni volta (" + scaricato.suggestedFilename() + ")");
const [inizioUtc, fineUtc] = await page.evaluate(d => { const t = new Date(d + "T20:30:00"), f = x => x.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return [f(t), f(new Date(t.getTime() + 45 * 60000))]; }, domani);
check(ics.includes("BEGIN:VEVENT") && ics.includes("SUMMARY:Chiamata con Cri Crescita") && ics.includes("DTSTART:" + inizioUtc) && ics.includes("DTEND:" + fineUtc), "evento: titolo, inizio e durata");
check(ics.includes("TRIGGER:-PT60M") && ics.includes("DESCRIPTION:Numeri del mese\\, prossimo piano") && ics.includes("\r\n"), "promemoria, note e formato");
await page.evaluate(() => { window.__aperto = null; window.open = u => { window.__aperto = u; return null; }; });
await page.click(".sheet button[data-act=chiamata-wa]");
const wa = await page.evaluate(() => window.__aperto);
const giornoIt = new Intl.DateTimeFormat("it-IT", { weekday:"long", timeZone:"UTC" }).format(new Date(domani + "T00:00:00Z"));
check(wa && wa.startsWith("https://wa.me/?text=") && decodeURIComponent(wa.split("text=")[1]).startsWith("Ciao Cri, ci sentiamo " + giornoIt + " ")
  && decodeURIComponent(wa.split("text=")[1]).endsWith(" alle 20:30?"), "WhatsApp: messaggio neutro (" + (wa ? decodeURIComponent(wa.split("text=")[1]) : "") + ")");
await ctx.close();

// 11b. Android: si apre la scelta dell'app di calendario; iPhone: il file si apre senza scaricarlo
const UA_ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Mobile Safari/537.36";
({ ctx, page } = await apri({ userAgent:UA_ANDROID }, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.evaluate(() => { window.__vai = null; window.GROWUP_VAI = u => { window.__vai = u; }; });
await page.click("button[data-act=vista-gruppo]");
await page.locator(".albero.struttura li", { hasText:"Cri Crescita" }).locator("button[data-act=apri-scheda]").click();
await azioniScheda(page);
await page.click("button[data-act=chiamata]");
check(await page.locator(".sheet select[name=avviso]").count() === 0, "Android: niente scelta del promemoria");
await page.fill(".sheet input[name=ora]", "20:30");
await page.click(".sheet button:has-text('Calendario')");
const gcal = await page.evaluate(() => window.__vai);
const [gIni, gFine] = await page.evaluate(d => { const t = new Date(d + "T20:30:00"), f = x => x.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return [f(t), f(new Date(t.getTime() + 30 * 60000))]; }, domani);
check(gcal === "https://calendar.google.com/calendar/render?action=TEMPLATE&text=Chiamata%20con%20Cri%20Crescita&dates=" + gIni + "/" + gFine,
  "Android: Google Calendar con la chiamata compilata (" + gcal + ")");
const [scaricatoA] = await Promise.all([page.waitForEvent("download"), page.click(".sheet button[data-act=chiamata-ics]")]);
check(scaricatoA.suggestedFilename().endsWith(".ics"), "Android: resta il file come riserva");
await ctx.close();
const UA_IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
({ ctx, page } = await apri({ userAgent:UA_IPHONE }, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.evaluate(() => { window.__vai = null; window.GROWUP_VAI = u => { window.__vai = u; }; });
await page.click("button[data-act=vista-gruppo]");
await page.locator(".albero.struttura li", { hasText:"Cri Crescita" }).locator("button[data-act=apri-scheda]").click();
await azioniScheda(page);
await page.click("button[data-act=chiamata]");
check(await page.locator(".sheet select[name=avviso]").count() === 1, "iPhone: promemoria nel file");
await page.click(".sheet button:has-text('Calendario')");
const blobIcs = await page.evaluate(async () => window.__vai && window.__vai.startsWith("blob:") ? await (await fetch(window.__vai)).text() : "");
check(blobIcs.includes("SUMMARY:Chiamata con Cri Crescita") && blobIcs.includes("TRIGGER:-PT30M"), "iPhone: il file si apre senza scaricarlo");
await page.fill(".sheet input[name=data]", "2020-01-01");
await page.click(".sheet button:has-text('Calendario')");
check(await page.getByText("Il giorno e l'ora sono già passati.").isVisible(), "niente chiamate nel passato");
await ctx.close();

// 12. Storico del gruppo: i mesi chiusi e il dettaglio per persona
const mese2 = (() => { const d = new Date(mesePrec + "-01T00:00:00Z"); d.setUTCDate(0); return d.toISOString().slice(0, 7); })();
/* 063: lo storico del gruppo viene dalle mie mappe dei mesi passati */
mappa("R", 100, 300, { mese:mese2, percentuale:3, linee:[{ codice:"9990001", vpg:300 }] });
mappa("R", 0, 80, { mese:mesePrec, linee:[{ codice:"9990002", vpg:80 }] });
DB.activities.push({ id:"st1", partner_id:"lino", tipo:"ordine", quantita:1, vp:50, data:mese2 + "-10", inserito_il:new Date().toISOString() });
DB.numeri.push({ visto_da:"R", partner_id:"lino", mese:mese2, vpp:50, vpg:50, percentuale:null, linee:[], dati_al:new Date().toISOString() });
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.click("button[data-act=vista-gruppo]");
await page.getByText("Storico del gruppo").waitFor();
await page.locator(".card", { hasText:"Storico del gruppo" }).screenshot({ path: S + "/e2e/17a-storico-card.png" });
const mesi = await page.locator(".confronto.mesi tbody tr").allInnerTexts();
check(mesi.length === 2 && /80\s+0\s+–/.test(mesi[0]) && /300\s+1\s+3%/.test(mesi[1]), "storico: mesi chiusi, il più recente in alto (" + mesi.join(" | ") + ")");
await page.locator(".confronto.mesi tbody tr").first().locator("td").nth(1).click();
await page.locator(".sheet .storico li").first().waitFor();
const det = await page.locator(".sheet .storico li").allInnerTexts();
check(det[0].startsWith("Cri Crescita") && det[0].includes("80"), "dettaglio: Cri per prima con 80 VP");
const lino = det.find(t => t.startsWith("Lino Lista")) || "";
check(lino.includes("—") && !lino.includes("▼ 0") && lino.includes("50 VP"), "063: dettaglio: Lino senza mappa quel mese (—, mai 0), il mese prima 50 VP");
check(!det.some(t => t.startsWith("Stefano e Alessia")), "nel dettaglio solo il gruppo, non noi");
await page.screenshot({ path: S + "/e2e/17-storico-gruppo.png" });
await ctx.close();

// 13. Installare l'app e incollare il link personale
const PERM = ["clipboard-read", "clipboard-write"];
({ ctx, page } = await apri({ userAgent:UA_IPHONE, permissions:PERM }, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.evaluate(() => localStorage.setItem("growup-team.chiave-salvata", "1"));
await page.click("button[data-act=vista-gruppo]"); await page.click("button[data-act=vista-io]"); await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
/* scheda Oggi semplice, punto 1: con il link salvato, «Installa l'app» è la prima domanda del giorno */
check(await page.locator(".domanda-installa").getByText("Aggiungi alla schermata Home").first().isVisible(), "iPhone: guida all'installazione (prima domanda del giorno)");
await page.screenshot({ path: S + "/e2e/18-installa-iphone.png" });
await page.click("button[data-act=copia-chiave]");
check((await page.evaluate(() => navigator.clipboard.readText())).endsWith("#chiave=" + "a".repeat(32)), "iPhone: link personale copiato");
await page.click("button[data-act=installa-no]");
check(!(await page.locator(".domanda-installa").count()) && !(await page.getByText("Aggiungi alla schermata Home").count())
  && !(await page.locator(".domanda-notifiche").count()), "Non ora: la domanda si chiude e oggi non ne arriva un'altra");
await page.click("button[data-act=vista-profilo]");
await page.click("button[data-act=installa-si]");
check(await page.getByText("Aggiungi alla schermata Home").first().isVisible(), "dal fondo pagina si riapre");
check(await page.getByText("Forse hai aperto il link dentro WhatsApp o Telegram").isVisible(), "iPhone in Safari: nota per chi è dentro un'altra app");
await ctx.close();

// 13b. iPhone dentro il browser di Telegram: avviso e passo "Apri in Safari"
({ ctx, page } = await apri({ userAgent:UA_IPHONE + " Telegram-iOS/11.0", permissions:PERM }, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.evaluate(() => localStorage.setItem("growup-team.chiave-salvata", "1"));
await page.click("button[data-act=vista-gruppo]"); await page.click("button[data-act=vista-io]"); await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
check(await page.getByText("Sei dentro Telegram").isVisible() && await page.getByText("Apri in Safari").isVisible(), "iPhone dentro Telegram: avviso e passo Apri in Safari");
await page.locator(".avviso-interno").screenshot({ path: S + "/e2e/18b-installa-telegram.png" });
await ctx.close();

({ ctx, page } = await apri({ userAgent:UA_ANDROID }, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.evaluate(() => localStorage.setItem("growup-team.chiave-salvata", "1"));
await page.click("button[data-act=vista-gruppo]"); await page.click("button[data-act=vista-io]"); await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
check(await page.locator(".domanda-installa").getByText("Installa app").isVisible(), "Android senza proposta del browser: istruzioni dal menu (domanda del giorno)");
await page.evaluate(() => { const e = new Event("beforeinstallprompt", { cancelable:true });
  e.prompt = () => { window.__promptato = true; }; e.userChoice = Promise.resolve({ outcome:"accepted" }); window.dispatchEvent(e); });
await page.locator("button[data-act=installa]").waitFor();
await page.screenshot({ path: S + "/e2e/19-installa-android.png" });
await page.click("button[data-act=installa]");
await page.waitForFunction(() => !document.querySelector("button[data-act=installa]"));
check(await page.evaluate(() => window.__promptato) === true, "Android: il pulsante Installa apre la proposta del browser");
check(!(await page.locator(".domanda-installa").count()), "installata: la domanda sparisce");
await ctx.close();

// app installata (iPhone): ingresso con il link copiato
({ ctx, page } = await apri({ userAgent:UA_IPHONE, permissions:PERM }, ""));
await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value:true }));
await page.reload();
await page.getByText("Entra in Growup").waitFor();
check(await page.getByText("Growup è installata").isVisible(), "app installata: spiega di incollare il link");
await page.screenshot({ path: S + "/e2e/20-incolla.png" });
await page.evaluate(() => navigator.clipboard.writeText("ciao, niente link qui"));
await page.click("button[data-act=incolla-appunti]");
await page.getByText("non è il tuo link personale").waitFor({ timeout:5000 }).catch(() => {});
check(await page.getByText("non è il tuo link personale").isVisible(), "testo sbagliato negli appunti");
await page.evaluate(k => navigator.clipboard.writeText("Il mio link Growup: http://127.0.0.1:8765/growup-team/#chiave=" + k), "a".repeat(32));
await page.click("button[data-act=incolla-appunti]");
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page); check(true, "incolla il link: entra");
check(!(await page.locator(".voci-passi li:not(.fatta) button[data-k=link]").count()) && !(await page.locator(".voci-passi li:not(.fatta) button[data-k=installa]").count()),
  "dopo l'incolla: niente richiesta di salvare il link né guida all'installazione");
await ctx.close();

// 14. Invito: anteprima del link, testo con il nome e i tre passi, immagini da inviare
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
check(await page.locator('meta[property="og:image"]').getAttribute("content") === "https://cl21-aes.github.io/growup-team/anteprima.png", "anteprima del link: immagine");
await page.click("button[data-act=vista-gruppo]");
const cardInvita = page.locator(".card.invita");
check(await cardInvita.locator("button[data-act=invita]").isVisible() && !(await cardInvita.locator(".linkbox, a.wa").count()),
  "041: nella pagina Gruppo il pulsante «Invita», nessun link d'invito generico");
// un invito si annulla e si rigenera
await page.waitForTimeout(1000);
await cardInvita.locator("button[data-act=invita]").click();
await page.locator(".sheet h2", { hasText:"Invita un nuovo partner" }).waitFor();
await compila([[".sheet input[name=nome]", "Prova Annulla"], [".sheet input[name=codice_amway]", "2111111"], [".sheet input[name=codice_amway2]", "2111111"]]);
await page.click(".sheet button.primary");
await page.locator(".sheet h2", { hasText:"Il link per Prova Annulla" }).waitFor();
const linkAnnulla = await page.locator(".sheet .linkbox").innerText();
const waR = decodeURIComponent((await page.locator(".sheet a.btn.wa").getAttribute("href")).replace("https://wa.me/?text=", ""));
check(waR.startsWith("Ciao Prova! Siamo Stefano e Alessia: ti mandiamo Growup") && waR.includes("3. Installa l'app"), "invito: nome, tre passi e link");
await page.click(".sheet button[data-act=chiudi]");
await cardInvita.locator("li", { hasText:"Prova Annulla" }).locator("button[data-act=annulla-invito]").click();
await page.getByText("Invito annullato").waitFor();
check((await cardInvita.locator("li", { hasText:"Prova Annulla" }).innerText()).includes("Annullato"), "041: l'invito annullato resta nella lista come «Annullato»");
await cardInvita.locator("li", { hasText:"Prova Annulla" }).locator("button[data-act=rigenera-invito]").click();
await page.locator(".sheet h2", { hasText:"Il link per Prova Annulla" }).waitFor();
const linkNuovo = await page.locator(".sheet .linkbox").innerText();
check(linkNuovo !== linkAnnulla && /#invito=[0-9a-f]{32}$/.test(linkNuovo), "041: «Nuovo link» crea un link diverso");
await page.click(".sheet button[data-act=chiudi]");
check((await cardInvita.locator("li", { hasText:"Prova Annulla" }).innerText()).includes("Aperto fino al"), "041: rigenerato, l'invito è di nuovo aperto");
await sync(page);
const ctxVecchio = await apri({}, linkAnnulla.slice(linkAnnulla.indexOf("#")));
await ctxVecchio.page.getByText("Link non valido").waitFor(); check(true, "041: il link vecchio non vale più");
await ctxVecchio.ctx.close();
check(await page.locator("button[data-act=condividi-immagine]").count() === 2, "invito: due immagini da inviare");
check((await page.evaluate(async () => (await fetch("invito-stato.png")).status)) === 200, "immagine per lo stato pubblicata");
await page.locator(".card", { hasText:"Invita un nuovo partner" }).screenshot({ path: S + "/e2e/21-invito.png" });
await ctx.close();

// 15. Trascinare il dito: Io ⇄ Gruppo
({ ctx, page } = await apri({ hasTouch:true, isMobile:true }, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
const trascina = (x1, x2, y1 = 400, y2 = 400, su = "#app") => page.evaluate(([x1, x2, y1, y2, su]) => {
  const el = document.querySelector(su);
  const tocca = (tipo, x, y) => { const t = new Touch({ identifier:1, target:el, clientX:x, clientY:y });
    el.dispatchEvent(new TouchEvent(tipo, { bubbles:true, cancelable:true, touches: tipo === "touchend" ? [] : [t], changedTouches:[t] })); };
  tocca("touchstart", x1, y1); tocca("touchend", x2, y2);
}, [x1, x2, y1, y2, su]);
check((await page.locator(".schede button").allInnerTexts()).join(" | ") === "Obiettivo | Oggi | Persone | Gruppo", "pagine in ordine: Obiettivo | Oggi | Persone | Gruppo");
await trascina(320, 80);
check(await page.locator(".testata h1").innerText() === "Persone", "verso sinistra: da Io a Persone");
await trascina(320, 80);
check(await page.getByText("Il mio gruppo").first().isVisible(), "verso sinistra: da Persone a Gruppo");
await trascina(80, 320);
check(await page.locator(".testata h1").innerText() === "Persone", "verso destra: da Gruppo a Persone");
await trascina(80, 320);
check(await page.getByText("Ciao Stefano e Alessia").isVisible(), "verso destra: da Persone a Io");
await trascina(80, 320);
check(await page.locator(".testata h1").innerText() === "Il mio obiettivo", "verso destra: da Io a Obiettivo");
await trascina(320, 80);
check(await page.getByText("Ciao Stefano e Alessia").isVisible(), "verso sinistra: da Obiettivo a Io");
await trascina(320, 290, 400, 700);
check(await page.getByText("Ciao Stefano e Alessia").isVisible(), "movimento verticale o corto: resta su Io");
await ctx.close();

// 16. Lo sponsor vede cifra, data e tappa dell'obiettivo, mai il perché
DB.obiettivi = (DB.obiettivi || []).filter(o => o.partner_id === "R").concat([{ partner_id:"cri", cifra_mese:1000, entro:(new Date().getFullYear() + 1) + "-03-01", perche:"Segreto di Cri" }]);
DB.preferiti = [{ partner_id:"R", preferito_id:"cri" }];
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.click("button[data-act=vista-gruppo]");
check(await page.locator("li.preferito", { hasText:"Cri Crescita" }).getByText("Bronze Builder 15%").isVisible(), "preferiti: obiettivo di Cri (1.000 € → Builder 15%)");
await page.locator(".albero.struttura li", { hasText:"Cri Crescita" }).locator("button[data-act=apri-scheda]").click();
check(await page.getByText("1.000 €/mese").isVisible() && !(await page.locator("#app").innerText()).includes("Segreto di Cri"), "scheda: cifra e tappa, non il perché");
await ctx.close();

// 17. Copia di sicurezza: solo per gli admin
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.click("button[data-act=vista-profilo]");
check(await page.getByText("Nessuna copia scaricata da questo telefono.").isVisible(), "admin: pulsante della copia dei dati");
const [copia] = await Promise.all([page.waitForEvent("download"), page.click("button[data-act=copia-dati]")]);
const datiCopia = JSON.parse(fs.readFileSync(await copia.path(), "utf8"));
check(copia.suggestedFilename() === `growup-copia-${oggiStr}.json` && datiCopia.app === "Growup Team" && datiCopia.tabelle.partners.length > 3, "copia scaricata con i dati");
check(await page.getByText("Ultima copia da questo telefono").isVisible(), "data dell'ultima copia");
await ctx.close();

// 18. Import dal report Amway (CSV finto con lo stesso formato del vero)
await sync(page).catch(() => {});
DB.partners.find(p => p.id === "R").codice_amway = "1234567"; DB.esclusi = [];
for(const [id, nome, codice] of [["imp-gino","Gino Gestito","3000001"],["imp-ugo","Ugo Uscito","3000004"],["imp-ivo","Ivo Attivo","3000005"]])
  DB.partners.push({ id, nome, sponsor_id:"R", stato:id === "imp-ivo" ? "attivo" : "gestito", gestore_id:"R", codice_amway:codice, codice_invito:"X" + id.toUpperCase(),
    partenza_confermata_il:new Date().toISOString(), creato_il:new Date().toISOString() });
DB.nascosti = (DB.nascosti || []).concat([{ partner_id:"R", nascosto_id:"imp-gino" }]);  // nascosto quando aveva 0 VP
const altriGestiti = DB.partners.filter(p => p.stato === "gestito" && p.gestore_id === "R" && p.codice_amway && !["imp-gino","imp-ugo"].includes(p.id));
const usanoApp = DB.partners.filter(p => p.stato !== "gestito" && p.codice_amway);
const righeCsv = [persona(1, "7654321", "1234567", "ROSSI, MARIO", "400,00"), persona(2, "1234567", "3000001", "GESTITO, GINO", "1.055,50"),
  persona(3, "3000001", "3000099", "NUOVO, NINO", "7,00")]
  .concat(altriGestiti.concat(usanoApp).map(p => persona(3, "1234567", p.codice_amway, p.nome.toUpperCase(), "1,00")));
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await scegliFile(page, "altro.csv", "nome,cognome\nMario,Rossi\n");
await page.locator(".sheet .avviso").waitFor();
check(await page.locator(".sheet .avviso").getByText("altro.csv: non sembra un export Amway").isVisible(), "import: file sbagliato riconosciuto, con il nome");
// «Qualifica Amway Partner» è il livello di profondità: chi importa è la riga con 1, anche se non è la prima del file
const losCsv = creaCsv(meseFile, righeCsv.slice(1).concat([righeCsv[0]]));
const meseVecchio = (() => { const d = new Date(oggiStr.slice(0, 7) + "-01T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() - 3); return d.toISOString().slice(0, 7).replace("-", ""); })();
await scegliFile(page, "vecchio.csv", creaCsv(meseVecchio, righeCsv));
await page.locator(".sheet h2", { hasText:"Numeri salvati" }).waitFor();
check(await page.locator(".sheet .imp-numeri", { hasText:"Mappe di mesi precedenti: salvati solo i numeri, la struttura non cambia" }).isVisible(),
  "import diretto: la mappa di un mese precedente salva subito solo i numeri");
await page.click(".sheet button[data-act=chiudi]");
await mettiFile(page, { name:"report.xlsx", mimeType:"application/octet-stream", buffer:Buffer.from("PK") });
check(await page.locator(".sheet").getByText("sul sito Amway scegli il formato CSV").isVisible(), "import: il file Excel non va, serve il CSV");
await mettiFile(page, { name:"los.csv", mimeType:"text/csv", buffer:Buffer.from(losCsv) });
await page.locator(".sheet h2", { hasText:"importata" }).waitFor();
const sez = t => page.locator(".sheet .imp-sezione", { hasText:t });
check(await sez("Numeri aggiornati").locator("li", { hasText:"Stefano e Alessia (tu)" }).getByText("400 VP").isVisible(),
  "riepilogo: i miei VPP dalla riga di livello 1, anche se è in fondo al file (il livello non è una qualifica)");
check(await sez("Numeri aggiornati").locator("li", { hasText:"Gino Gestito" }).getByText("1.055,5 VP").isVisible(), "riepilogo: Gino, abbinato per codice");
check(await sez("Non più nella mappa").getByText("Ugo Uscito (3000004)").isVisible(), "riepilogo: Ugo non più nella mappa");
check(await sez("Nuove nella tua struttura · 1").getByText("Nino Nuovo").isVisible(), "riepilogo: Nino entra");
await page.getByText(/persone aggiornate.*1 persona non più nella mappa/).waitFor(); check(true, "import fatto subito, senza conferme");
await page.screenshot({ path: S + "/e2e/27-importa-conferme.png", fullPage:true });
await page.click(".sheet button[data-act=chiudi]");
await sync(page);
{
  /* privacy: al database arrivano solo codice, nome, sponsor, data di ingresso e numeri; mai telefono, email, indirizzo o data di rinnovo */
  const inviato = JSON.stringify(DB.ultimoImport || {});
  check(DB.ultimoImport && DB.ultimoImport.p_persone.length > 0 && !/\+39|@|esempio|Citta|Principale|gennaio|dicembre/i.test(inviato)
    && DB.ultimoImport.p_persone.every(r => Object.keys(r).every(k => ["codice","nome","vpp","sponsor","ingresso","vpg","percentuale","linee","nascoste"].includes(k))),
    "privacy: dalla mappa non arrivano al database telefono, email, indirizzo né data di rinnovo");
  check(DB.ultimoImport.p_persone.every(r => r.ingresso === "2020-01-01") && !JSON.stringify(DB.ultimoImport).includes("2026-12-31")
    && DB.partners.find(p => p.id === "imp-gino").data_iscrizione === "2020-01-01",
    "la data di ingresso della mappa si salva (01 gennaio 2020 → 2020-01-01), la data di rinnovo no");
  check(DB.ultimoImport.p_nascondi.length === 0, "l'import non nasconde nessuno");
}
const vppDi = id => DB.activities.filter(a => a.partner_id === id && ["ordine","rettifica"].includes(a.tipo) && a.data.slice(0, 7) === oggiStr.slice(0, 7))
  .reduce((t, a) => t + Number(a.vp), 0);
/* 033: i VPP ufficiali stanno nei numeri del report (vincono sugli ordini scritti a mano) */
const numDi = id => (DB.numeri || []).filter(x => x.partner_id === id && x.mese === oggiStr.slice(0, 7)).pop() || {};
check(DB.partners.find(p => p.id === "R").codice_amway === "1234567" && Math.abs(numDi("R").vpp - 400) < 0.001, "i miei VPP del mese sono quelli del report");
check(numDi("imp-gino").vpp === 1055.5, "VPP delle persone importate");
check(DB.nascosti.some(x => x.nascosto_id === "imp-gino"), "l'import non tocca chi ho nascosto io: Gino resta nascosto");
check(DB.partners.find(p => p.id === "imp-ugo").fuori_report_dal && !(await page.locator(".albero.struttura li", { hasText:"Ugo Uscito" }).count()),
  "050: Ugo non è più nella mappa: esce dalla struttura e non si vede più");
check(!DB.activities.some(a => a.tipo === "rettifica" && a.inserito_da === "R" && usanoApp.some(p => p.id === a.partner_id)), "nessun dato di chi usa l'app toccato");
const nRett = DB.activities.filter(a => a.tipo === "rettifica").length;
await scegliFile(page, "los.csv", losCsv);
await page.locator(".sheet h2", { hasText:"importata" }).waitFor();
check(!(await sez("Non più nella mappa").count()) && !(await sez("Nuove nella tua struttura").count()), "reimport: niente di nuovo");
await page.click(".sheet button[data-act=chiudi]");
await sync(page);
check(DB.activities.filter(a => a.tipo === "rettifica").length === nRett, "reimport dello stesso file: nessun dato nuovo");
await scegliFile(page, "di-altri.csv", creaCsv(meseFile, [persona(1, "1", "7777777", "ALTRO, ALDO", "1")]));
await page.locator(".sheet .errore").waitFor();
check(await page.locator(".sheet .errore").getByText("il tuo codice nell'app è 1234567").isVisible()
  && await page.locator(".sheet .errore").getByText("correggilo in fondo alla scheda Oggi").isVisible(), "import: il report di un altro partner è rifiutato (admin: correggi)");
check(await page.locator(".sheet").getByText("Telefono, email, indirizzo e data di rinnovo non si salvano mai.").isVisible(), "import: la privacy è scritta nel foglio");
await page.click(".sheet button[data-act=chiudi]");
await page.click("button[data-act=vista-gruppo]");
// Gino l'avevo nascosto io: lo rimetto dall'elenco delle nascoste (l'import non cambia le mie scelte)
await page.click("button[data-act=nascoste]");
await page.locator(".sheet li", { hasText:"Gino Gestito" }).locator("button[data-act=mostra]").click();
await page.getByText("Gino Gestito di nuovo nella tua struttura").waitFor();
await page.click(".sheet button[data-act=chiudi]");
await page.locator(".albero.struttura li", { hasText:"Gino Gestito" }).locator("button[data-act=apri-scheda]").click();
await page.getByText("Scheda partner").waitFor();
{
  /* chi non usa l'app ma è nella mappa del mese: i VP personali del mese in corso sono quelli della mappa, non zero */
  const rigaVp = page.locator("table.confronto tr", { hasText:"VP personali" });
  check((await rigaVp.locator("td").nth(1).innerText()).includes("1.055,5"),
    "confronto: chi non usa l'app ha i VP personali del mese dalla mappa (non 0)");
}
const testoScheda = await page.locator("#app").innerText();
check(testoScheda.includes("Codice Amway 3000001") && !(await page.locator(".card button[data-act=codice]").count()), "scheda: codice Amway, senza modifica per chi è importato");
await page.click("button.link[data-act=vista-gruppo]");
await page.locator(".albero.struttura li", { hasText:"Ivo Attivo" }).locator("button[data-act=apri-scheda]").click();
await page.click(".card button[data-act=codice]");
await page.fill(".sheet input[name=codice_amway]", "1234567");
await page.click(".sheet button:has-text('Salva')");
check(await page.locator(".sheet .errore").innerText() === "Questo codice Amway è già di un'altra persona nell'app.", "codice già usato: rifiutato");
await page.click(".sheet button[data-act=chiudi]");
await ctx.close();

// 19. Numeri ufficiali dal report, Platino e inviti degli admin
await sync(page).catch(() => {});
const testa2 = testaCsv.concat(["Punti al livello successivo", "Linee qualificate", "Dimensioni gruppo"]);
const riga2 = (liv, sp, cod, nome, vpp, vpg, perc, dim) => [String(liv), "'" + sp, "'" + cod, "'Italia", "'" + nome, "'01 gennaio 2020", "'x", "'x", "'x", "'x",
  "'" + vpg, "'" + vpp, "0", "'" + perc + "%", "0", "'0,00", "0", "'0", "0", "0", "'" + dim];
const csv2 = righe => "﻿" + [csvRiga(["Amway","CONFIDENZIALE"]), csvRiga(["Mese di competenza", meseFile]), csvRiga(testa2)].concat(righe.map(csvRiga)).join("\n");
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.click("button[data-act=vista-gruppo]");
await scegliFile(page, "platino.csv", csv2([riga2(1, "1", "1234567", "ROSSI, MARIO", "120,00", "9.500,00", 18, 163),
  riga2(2, "1234567", "4100001", "PLATINI, BIANCA", "0,00", "5.300,00", 15, 191),
  riga2(2, "1234567", "4000011", "UNO, LINEA", "0,00", "700,00", 3, 4), riga2(2, "1234567", "4000012", "DUE, LINEA", "0,00", "650,00", 3, 3)]), true);
await page.locator(".sheet h2", { hasText:"importata" }).waitFor();
await page.getByText(/3 persone aggiunte/).waitFor();
await page.click(".sheet button[data-act=chiudi]");
check(await page.locator(".albero.struttura li", { hasText:"Bianca Platini" }).getByText("gruppo 5.300").isVisible(), "Platino: VP di gruppo dal report");
await page.locator(".albero.struttura li", { hasText:"Bianca Platini" }).locator("button[data-act=apri-scheda]").click();
check(await page.getByText("Linee non visibili nella mappa").isVisible() && await page.locator(".dati-scheda").getByText("15%").isVisible(), "scheda del Platino: 15%, linee non visibili");
await azioniScheda(page);
check(!(await page.locator(".card", { hasText:"Inviti · solo admin" }).count()) && !(await page.locator("button[data-act=invito-sopra]").count()),
  "041: niente più inviti degli admin nella scheda (né sotto una persona né «chi manca sopra»)");
await sync(page);
const bianca = DB.partners.find(p => p.codice_amway === "4100001");
await page.screenshot({ path: S + "/e2e/28-platino.png", fullPage:true });
await page.click("button[data-act=vista-io]");
await tappaMese(page); check(await page.locator(".tappa-aperta .pill", { hasText:/^mappa del/ }).first().isVisible() && await page.getByText("18% questo mese").isVisible(), "pagina Io: percentuale ufficiale dalla mappa, con la data");
await ctx.close();
// Nora entra con l'invito della radice: resta in attesa finché la mappa non la mette sotto Bianca
({ ctx, page } = await apri({}, invitoPer("R", "Nora Sotto", "4000002")));
await page.getByText("Ti hanno invitato Stefano e Alessia").waitFor();
await page.fill("input[name=data]", oggiStr); await page.check("input[name=privacy]"); await page.click("form button.primary");
await page.getByText("Dove vuoi arrivare?").waitFor();
await sync(page); await ctx.close();
const nora = DB.partners.find(p => p.nome === "Nora Sotto");
check(nora.sponsor_id === "R" && nora.stato === "attivo" && !nora.confermato_il, "041: Nora entra in attesa sotto chi l'ha invitata");
nora.sponsor_id = bianca.id; nora.confermato_il = new Date().toISOString();   // 033: come dopo un import della mappa che la mostra
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.click("button[data-act=vista-gruppo]");
check(await page.locator(".albero.struttura li", { hasText:"Nora Sotto" }).locator(".livello").innerText() === "3", "Nora sotto Bianca nella struttura della radice");
check(await page.locator(".albero.struttura li.io .livello").getAttribute("class") === "livello l0"
  && await page.locator(".albero.struttura li", { hasText:"Nora Sotto" }).locator(".livello").getAttribute("class") === "livello l2",
  "grafica 3: il livello 1 (chi guarda) è bianco, il 3 è il secondo colore del ciclo");
check((await page.locator(".card.invita li", { hasText:"Nora Sotto" }).innerText()).includes("al suo posto nella mappa"),
  "041: nei miei inviti Nora risulta al suo posto nella mappa");
await ctx.close();

// 20. Sicurezza: un nome malevolo non diventa codice; la pagina ha la Content Security Policy
DB.partners.push({ id:"xss1", nome:'<img src=x onerror="window.__xss=1">', sponsor_id:"R", stato:"attivo", codice_invito:"XSSAAA",
  codice_amway:"6000001", creato_il:new Date().toISOString(), partenza_confermata_il:new Date().toISOString() });
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.click("button[data-act=vista-gruppo]");
await page.locator(".albero.struttura li", { hasText:"<img" }).locator("button[data-act=apri-scheda]").click();
await page.getByText("Scheda partner").waitFor();
await page.locator("button[data-act=preferito]").click();
await page.click("button.link[data-act=vista-gruppo]");
await page.fill("#cerca-struttura", "img");
check(await page.evaluate(() => window.__xss === undefined) && await page.locator(".albero.struttura li", { hasText:"<img src=x" }).isVisible(),
  "un nome con codice HTML si vede come testo e non viene eseguito");
check(/script-src 'self' https:\/\/cdn\.jsdelivr\.net https:\/\/challenges\.cloudflare\.com; frame-src https:\/\/challenges\.cloudflare\.com;/.test(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content")),
  "la pagina ha la Content Security Policy");
/* privacy (controllo del 3 novembre): i font stanno nell'app, nessuna richiesta a Google */
check(!/googleapis|gstatic/.test(await page.content()) && /font-src 'self';/.test(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content")),
  "nessun font da Google: la pagina non nomina googleapis/gstatic e la CSP permette solo font dell'app");
check(await page.evaluate(async () => { await document.fonts.ready;
    return document.fonts.check("700 16px Manrope") && document.fonts.check("700 20px 'Cormorant Garamond'") &&
      [...document.fonts].some(f => f.family.replace(/["']/g, "") === "Manrope" && f.status === "loaded"); }),
  "i font Manrope e Cormorant Garamond arrivano dall'app");
/* consegna 1 (3 novembre): numeri in Source Serif, pesca solo per l'azione, pagina scelta avorio, pulsanti in basso bianchi */
check(await page.evaluate(async () => { await document.fonts.ready;
    const num = document.querySelector(".num"), cs = el => el ? getComputedStyle(el) : null;
    const prim = document.querySelector(".btn.primary"), on = document.querySelector(".schede button.on"), giu = document.querySelector(".azioni .btn");
    return document.fonts.check("700 20px 'Source Serif 4'")
      && (!num || /Source Serif 4/.test(cs(num).fontFamily))
      && (!prim || cs(prim).backgroundColor === "rgb(240, 138, 75)")
      && (!on || cs(on).backgroundColor === "rgb(247, 240, 227)")
      && (!giu || cs(giu).backgroundColor !== "rgb(240, 138, 75)"); }),
  "grafica di base: numeri in Source Serif, pesca sul pulsante principale, pagina scelta avorio, pulsanti in basso non pesca");
check(await page.evaluate(() => !!(window.supabase && window.supabase.createClient)) &&
    await page.locator('script[src="lib/supabase-2.117.2.js"][integrity^="sha384-"]').count() === 1 &&
    await page.locator('script[src*="jsdelivr"]').count() === 0,
  "la libreria Supabase arriva dall'app (con controllo d'integrità), non da jsDelivr");
await ctx.close();

// 21. Captcha al primo ingresso: il gettone arriva a Supabase; se il controllo fallisce, un messaggio chiaro
DB.captcha = null; DB.captchaKo = false;
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await sync(page);
check(DB.captcha === "tok-prova" && !(await page.locator(".captcha").count()), "primo ingresso: captcha superato, gettone passato all'accesso");
const stato = await ctx.storageState(); await ctx.close(); DB.captcha = null;
({ ctx, page } = await apri({ storageState:stato }));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page); await sync(page);
check(DB.captcha === null, "chi è già dentro non rifà il captcha");
await ctx.close();
DB.captchaKo = true;
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Il controllo di sicurezza non è riuscito").waitFor();
check(!(await page.locator(".captcha").count()), "captcha fallito: messaggio chiaro e nessun accesso");
await ctx.close(); DB.captchaKo = false;

// 22. Persone → la Lista: nomi solo miei, passi che contano le attività, da fare, numeri per l'upline, import
DB.persone = []; DB.passi = [];
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.click("button[data-act=vista-persone]");
check(await page.getByText("La tua lista è vuota").isVisible(), "Persone: lista vuota con l'invito a scrivere i nomi");
await page.click("button[data-act=persona-nuova]");
await page.fill(".sheet input[name=nome]", "Luigi Verdi"); await page.fill(".sheet input[name=contatto]", "333 1234567");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Luigi Verdi nella tua lista").waitFor();
check(await page.locator(".card", { hasText:"La mia lista" }).isVisible() && !(await page.locator("button[data-act=passo]").count()), "+ Un nome: si resta nella lista");
// l'ultimo nome inserito va in cima; sotto il nome «Come lo conosci»
await page.click("button[data-act=persona-nuova]");
await page.fill(".sheet input[name=nome]", "Aldo Ultimo"); await page.fill(".sheet input[name=origine]", "collega di Roma");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Aldo Ultimo nella tua lista").waitFor();
check((await page.locator("ul.persone li").first().innerText()).includes("Aldo Ultimo")
  && await page.locator("ul.persone li", { hasText:"Aldo Ultimo" }).locator(".origine").innerText() === "collega di Roma",
  "lista: l'ultimo nome inserito è in cima, con «Come lo conosci» sotto il nome");
await page.locator(".card", { hasText:"La mia lista" }).screenshot({ path: S + "/e2e/53-lista-origine.png" });
check(await page.evaluate(() => { const f = document.querySelector(".filtri"); return !!f && getComputedStyle(f).overscrollBehaviorX === "contain"; }),
  "lista: scorrere i filtri non trascina la pagina");
await page.locator("button[data-act=apri-persona]", { hasText:"Luigi Verdi" }).click();
check(await page.locator("button[data-act=passo]").innerText() === "Segna un passo · Contatto", "scheda persona: il passo proposto è il contatto");
const contattiPrima = DB.activities.filter(a => a.partner_id === "R" && a.tipo === "contatto").length;
await page.click("button[data-act=passo]");
await page.click(".sheet label.chip:has-text('Telefono')");
await page.click(".sheet label.chip:has-text('Aperto, incuriosito')");
await page.click(".sheet label.chip:has-text('Domani')");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Contatto segnato").waitFor();
await sync(page);
const luigi = DB.persone.find(x => x.nome === "Luigi Verdi");
check(luigi.fase === "contattato" && luigi.prossima_data > oggiStr && luigi.proprietario === "R", "il contatto porta Luigi a Contattato, con la prossima data");
check(DB.activities.filter(a => a.partner_id === "R" && a.tipo === "contatto").length === contattiPrima + 1, "il contatto è contato da solo nei numeri");
check(await page.locator(".percorso-persona li.qui").innerText() === "Contattato", "il percorso mostra dove è Luigi");
await page.click("button[data-act=vista-io]");
/* consegna 2: Luigi ha la data nei prossimi giorni → nella riga «Prossimi giorni e in corso» della lista di oggi */
const cardIo = page.locator(".card.prossimi-giorni");   // (5 dicembre 2026) in «Il mio mese»
await apriDopo(page);
check(await cardIo.getByText("Luigi Verdi").isVisible(), "Io: Luigi, contattato, compare come promemoria");
await cardIo.locator("li", { hasText:"Luigi Verdi" }).locator("button[data-act=togli-da-io]").click();
/* 2 dicembre 2026 (sezione 123): Luigi ha un appuntamento, quindi la × toglie da Io anche l'appuntamento (con conferma e Annulla) */
await page.getByText("Appuntamento con Luigi tolto").waitFor();
check(!(await page.locator(".oggi-lista li, .prossimi-giorni li", { hasText:"Luigi Verdi" }).count()), "tolto da Io: non compare più");
await sync(page);
check(!DB.persone.find(x => x.nome === "Luigi Verdi").prossima_data && DB.persone.find(x => x.nome === "Luigi Verdi").fase === "contattato", "tolto da Io con l'appuntamento: agenda vuota, la fase resta");
await page.click("button[data-act=vista-persone]");
await page.locator("button[data-act=apri-persona]", { hasText:"Luigi Verdi" }).click();
check(await page.locator("button[data-act=rimetti-in-io]").isVisible(), "nella scheda: Rimetti in Io");
await page.click(".prossima button[data-act=agenda]");
await page.click(".sheet label.chip:has-text('Domani')");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("In agenda: domani").waitFor();
check(await page.locator("button[data-act=togli-da-io]").isVisible(), "fissando una data la persona torna su Io da sola");
await page.click("button[data-act=vista-io]");
await apriDopo(page);
check(await cardIo.getByText("Luigi Verdi").isVisible(), "dalla scheda si rimette in Io");
await cardIo.locator("button[data-act=apri-persona]", { hasText:"Luigi Verdi" }).click();
await page.locator(".prossima").getByText("In agenda", { exact:true }).waitFor();
await page.click("button[data-act=passo]");
await page.click(".sheet button[data-tipo=piano]");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Piano segnato").waitFor();
check(await page.locator("button[data-act=passo]").innerText() === "Segna un passo · Follow-up", "dopo il piano si propone il follow-up");
await page.click("button[data-act=passo]");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Follow-up segnato").waitFor();
check(await page.locator("button[data-act=passo]").innerText() === "Segna un passo · Chiusura", "dopo il follow-up si propone la chiusura");
await page.click("button[data-act=passo]");
await page.click(".sheet button:has-text('Salva')");
check(await page.locator(".sheet .errore").getByText("Scegli com'è finita").isVisible(), "chiusura: serve l'esito");
check(!await page.locator(".sheet div[data-per-esito=partner]").isVisible() && !await page.locator(".sheet [data-per-esito=non_ora]").isVisible(), "chiusura: senza esito niente prossima cosa");
await page.click(".sheet label.chip:has-text('Partner')");
check(await page.locator(".sheet div[data-per-esito=partner]").isVisible(), "Partner: c'è la prossima cosa");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Chiusura · Partner segnato").waitFor();
await page.click("button[data-act=invita]:has-text('Invitalo in Growup')");
check(await page.locator(".sheet input[name=nome]").inputValue() === "Luigi Verdi", "041: Partner: «Invitalo in Growup» apre Invita con il nome già scritto");
await page.click(".sheet button[data-act=chiudi]");
await sync(page);
const pianiDopo = DB.activities.filter(a => a.partner_id === "R" && a.tipo === "piano").length;
await page.locator(".card", { hasText:"I passi" }).locator("li", { hasText:"Piano" }).locator("button[data-act=togli-passo]").click();
await page.getByText("Passo tolto").waitFor();
await sync(page);
check(DB.activities.filter(a => a.partner_id === "R" && a.tipo === "piano").length === pianiDopo - 1, "togliendo il passo si toglie il piano contato");
// dalla scheda della persona, col dito verso destra si torna alla lista
await page.evaluate(() => { const el = document.querySelector("#app");
  const t = (tipo, x) => { const k = new Touch({ identifier:1, target:el, clientX:x, clientY:400 });
    el.dispatchEvent(new TouchEvent(tipo, { bubbles:true, cancelable:true, touches:tipo === "touchend" ? [] : [k], changedTouches:[k] })); };
  t("touchstart", 80); t("touchend", 320); });
/* la persona era stata aperta da Io: col dito si torna a Io */
await page.locator(".sezioni-io").waitFor();
check(!(await page.locator("button[data-act=passo]").count()), "scheda persona aperta da Io: col dito si torna a Io");
await page.click("button[data-act=vista-persone]");
check(await page.getByText("Scarica una copia della mia lista").isVisible(), "la copia della lista è un piccolo link");
// chiusure: Non ora (tra quanto e promemoria 2 giorni prima), No (solo la nota), Cliente (esce dalla lista, va nei Clienti)
const chiudi = async (nome, esito) => {
  await page.click("button[data-act=persona-nuova]");
  await page.fill(".sheet input[name=nome]", nome);
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText(`${nome} nella tua lista`).waitFor();
  await page.locator("button[data-act=apri-persona]", { hasText:nome }).click();
  await page.click("button[data-act=passo]");
  await page.click(".sheet button[data-tipo=chiusura]");
  await page.locator(".sheet label.chip").filter({ hasText:new RegExp(`^${esito}$`) }).click();
};
await chiudi("Nina Nonora", "Non ora");
check(await page.locator(".sheet [data-per-esito=non_ora]").isVisible() && !await page.locator(".sheet div[data-per-esito=partner]").isVisible()
  && !await page.locator(".sheet input[name=prossima_nota]").isVisible(), "Non ora: tra quanto risentirlo, senza prossima cosa");
await page.click(".sheet label.chip:has-text('1 mese')");
await page.fill(".sheet input[name=nota]", "ora ha il trasloco");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Chiusura · Non ora segnato").waitFor();
await sync(page);
const nina = DB.persone.find(x => x.nome === "Nina Nonora");
const traUnMese = (() => { const d = new Date(oggiStr + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 10); })();
const dueGiorniPrima = (() => { const d = new Date(traUnMese + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - 2); return d.toISOString().slice(0, 10); })();
check(nina.esito === "non_ora" && nina.prossima_data === dueGiorniPrima && /da risentire il/.test(nina.prossima_nota)
  && DB.passi.some(x => x.persona_id === nina.id && x.nota === "ora ha il trasloco"), "Non ora: promemoria 2 giorni prima della scadenza, con la nota");
// la nota: solo una finestra, e finisce nei dati della persona
await page.click("button[data-act=passo]");
await page.click(".sheet button[data-tipo=nota]");
check(!await page.locator(".sheet input[name=data]").count() && !await page.locator(".sheet input[name=prossima_nota]").count(), "Nota: solo la finestra della nota");
await page.fill(".sheet textarea[name=nota]", "preferisce essere chiamata la sera");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Nota salvata").waitFor();
await sync(page);
check(/preferisce essere chiamata la sera/.test(DB.persone.find(x => x.id === nina.id).note), "la nota è nei dati della persona");
// i dati si modificano toccando il nome
await page.screenshot({ path: S + "/e2e/33-persona.png" });
check(!await page.locator(".card button[data-act=persona-modifica]", { hasText:"Modifica i dati" }).count(), "niente più pulsante Modifica i dati in fondo");
await page.click("button.nome-modifica");
check(await page.locator(".sheet h2", { hasText:"Modifica i dati" }).isVisible()
  && /preferisce essere chiamata la sera/.test(await page.inputValue(".sheet textarea[name=note]")), "toccando il nome si modificano i dati, con le note");
await page.click(".sheet button[data-act=chiudi]");
check(await page.locator(".card", { hasText:"I passi" }).getByText("preferisce essere chiamata la sera").isVisible(), "la nota compare anche tra i passi della scheda");
await page.click("button[data-act=torna-lista]");
check(await page.locator("button[data-filtro=tutti].on").isVisible() && !await page.locator("button[data-filtro=aperti]").count()
  && await page.locator("button[data-act=apri-persona]", { hasText:"Nina Nonora" }).isVisible(), "Lista: si apre su «Tutti» (niente più «Aperti»), con dentro anche chi è da riprendere");
await page.click("button[data-filtro=corso]");
check(!await page.locator("button[data-act=apri-persona]", { hasText:"Nina Nonora" }).count(), "Non ora: non è tra In corso");
/* grafica 5: i filtri stanno su una riga sola che scorre; i pulsanti in alto su una riga */
{ const f = await page.locator(".filtri button[data-act=filtro-lista]").evaluateAll(l => l.map(b => [b.offsetTop, b.offsetHeight]));
  check(f.length === 5 && f.every(x => x[0] === f[0][0]) && f.every(x => x[1] <= 40), "Lista: i filtri su una riga sola, nessuno va a capo");
  const t = await page.locator(".testa-sezione .pulsanti .btn").evaluateAll(l => l.map(b => b.offsetHeight));
  check(t.length === 2 && t.every(h => h <= 40), "Lista: «Importa» e «+ Nome» senza andare a capo"); }
await page.click("button[data-filtro=riprendere]");
check(await page.locator("button[data-act=apri-persona]", { hasText:"Nina Nonora" }).isVisible(), "Non ora: è in Da riprendere");
await page.click("button[data-filtro=tutti]");
await chiudi("Nico No", "No");
check(!await page.locator(".sheet div[data-per-esito=partner]").isVisible() && !await page.locator(".sheet [data-per-esito=non_ora]").isVisible()
  && await page.locator(".sheet input[name=nota]").isVisible(), "No: resta solo la nota");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Chiusura · No segnato").waitFor();
await page.click("button[data-act=torna-lista]");
await chiudi("Carla Compra", "Cliente");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Carla è tra i tuoi clienti").waitFor();
check(await page.locator("button[data-act=ordine-nuovo]").isVisible() && await page.locator("h2", { hasText:"Carla Compra" }).isVisible(), "Cliente: si apre la sua scheda nei Clienti");
await page.click("button[data-act=torna-clienti]");
await page.click("button[data-sez=lista]");
await page.click("button[data-filtro=chiusi]");
check(!await page.locator("button[data-act=apri-persona]", { hasText:"Carla Compra" }).count() && await page.locator("button[data-act=apri-persona]", { hasText:"Nico No" }).isVisible(),
  "il cliente esce dalla lista (i chiusi con No restano)");
await page.click("button[data-filtro=tutti]");
await page.click("button[data-act=persone-tante]");
await page.fill(".sheet textarea[name=righe]", "Marta Neri, 333 999, palestra\nLuigi Verdi");
await page.click(".sheet button:has-text('Aggiungi')");
await page.getByText("1 nome aggiunto").waitFor();
check(await page.getByText("Chiusi · 2").isVisible() && await page.getByText("In lista · 2").isVisible(), "filtri con i conteggi (il cliente non è tra i chiusi)");
check(!(await page.locator(".persone button[data-act=togli-da-io]").count()), "nella lista nessuna × (quella è solo su Io)");
await ctx.close();
// lo sponsor vede solo i numeri della lista di chi sta sotto
const annaId = "lia";
DB.partners.push({ id:annaId, nome:"Lia Lista", sponsor_id:"R", stato:"attivo", codice_invito:"LIALIA", creato_il:new Date().toISOString(),
  ultimo_aggiornamento:new Date().toISOString() });
DB.persone.push({ id:"pa1", proprietario:annaId, nome:"Segreto Uno", fase:"lista", esito:null },
  { id:"pa2", proprietario:annaId, nome:"Segreto Due", fase:"piano", esito:null });
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.click("button[data-act=vista-gruppo]");
await page.locator(".albero.struttura li", { hasText:"Lia Lista" }).locator("button[data-act=apri-scheda]").first().click();
await page.getByText("La sua lista:").waitFor();
check(await page.getByText(/La sua lista: 1 in lista · 1 in corso/).isVisible() && !(await page.getByText("Segreto").count()),
  "scheda partner: i numeri della sua lista, mai i nomi");
await page.click("button[data-act=vista-persone]");
check(!(await page.getByText("Segreto").count()), "la lista di Lia non compare nella mia");
await page.screenshot({ path: S + "/e2e/30-persone.png", fullPage:true });
await ctx.close();

// 23. Persone → Target: invito, le otto domande del contatto, le risposte che tornano, Metti in lista
DB.inviti = [];
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.click("button[data-act=vista-persone]");
await page.click("button[data-sez=target]");
check(await page.getByText("Ancora nessun invito").isVisible(), "Target: nessun invito all'inizio");
await page.click("button[data-act=target-nuovo]");
await page.fill(".sheet input[name=nome]", "Carla Nuova");
await page.fill(".sheet input[name=whatsapp]", "333 1234567");
await page.click('.sheet button:has-text("Crea l\'invito")');
await page.getByText("Invito pronto").waitFor();
const hrefWa = await page.locator(".card a.wa:has-text('WhatsApp')").getAttribute("href");
const hrefTg = await page.locator(".card a.tg:has-text('Telegram')").getAttribute("href");
check(hrefTg.startsWith("https://t.me/share/url?url=") && /#t&/.test(decodeURIComponent(hrefTg)) && decodeURIComponent(hrefTg.split("&text=")[1]).includes("otto domande"),
  "Target: si manda anche su Telegram, con il link e il messaggio");
const msgT = decodeURIComponent(hrefWa.split("text=")[1]);
const linkT = msgT.match(/https?:\/\/\S+#t&\S+/)[0];
check(/c=Carla%20Nuova/.test(linkT) && /&e=\d{8}&k=/.test(linkT) && /&t=393331234567/.test(linkT), "il link del contatto: nome, scadenza firmata e il mio numero WhatsApp");
check(await page.evaluate(() => localStorage.getItem("growup-team.whatsapp")) === "393331234567", "il numero resta su questo telefono per i prossimi inviti");
await sync(page);
const statoR = await ctx.storageState(); await ctx.close();
// il contatto: senza accesso, otto domande
const ctxC = await browser.newContext({ viewport:{width:390,height:844}, locale:"it-IT", bypassCSP:true });
await ctxC.route(/cdn\.jsdelivr\.net/, r => r.abort());
await ctxC.route(/challenges\.cloudflare\.com/, r => r.abort());
const pc = await ctxC.newPage();
pc.on("pageerror", e => errori.push(String(e))); fileMancanti(pc);
await pc.addInitScript(([db, m]) => { window.__DB = db; eval(m); }, [DB, mock]);
await pc.goto(BASE + linkT.slice(linkT.indexOf("#")));
await pc.getByText("Ciao Carla").waitFor();
check(await pc.getByText("Te le manda Stefano e Alessia").isVisible(), "il contatto vede chi gliele manda");
await pc.click("button[data-act=ct-via]");
for(const k of [0, 0, 1, 0, 2, 1, 0, 2]) await pc.click(`button[data-act=ct-risposta][data-k="${k}"]`);
await pc.getByText("Grazie, Carla.").waitFor();
const codiceT = await pc.locator(".contatto .nota b").innerText();
await pc.evaluate(() => { window.open = u => { window.__aperto = u; }; });
await pc.click("button[data-act=ct-invia]");
check((await pc.evaluate(() => window.__aperto)).startsWith("https://wa.me/393331234567?text="), "Invia su WhatsApp apre direttamente la chat del partner");
await pc.click("button[data-act=ct-invia-tg]");
check(await pc.evaluate(() => window.__aperto.startsWith("https://t.me/share/url?url=") && decodeURIComponent(window.__aperto).includes("#r=")), "il contatto può rispondere anche su Telegram");
check(/^CL21-[1-3]{8}-\d-[A-Z0-9]{6}$/.test(codiceT), "il contatto ha il codice delle risposte");
check(!(await pc.evaluate(() => JSON.stringify(window.__DBOUT || {}).includes("risposte\":["))), "il contatto non scrive niente nel database");
await ctxC.close();
// il partner apre il link "Apri le risposte" dal messaggio del contatto
({ ctx, page } = await apri({ storageState:statoR }, "#r=" + codiceT));
await page.getByText("Carla Nuova").first().waitFor();
await page.getByText("In target — dagli il piano").waitFor();
check(await page.getByText("28 su 28 punti").isVisible() || await page.getByText(/28\s*su 28 punti/).isVisible(), "le risposte arrivano: in target, 28 su 28");
check(!(await page.locator("details.metodo").getAttribute("open")), "il metodo è chiuso, si apre a richiesta");
await page.click("details.metodo summary");
check(await page.getByText("Cosa dire se l'esito è no").isVisible(), "il riquadro Il metodo si apre");
await sync(page);
const attT = DB.activities.length;
await page.click("button[data-act=target-in-lista]");
await page.getByText("Carla Nuova nella tua lista").waitFor();
await sync(page);
const carla = DB.persone.find(x => x.nome === "Carla Nuova");
check(carla && carla.fase === "contattato" && carla.invito_target_id && DB.activities.length === attT, "Metti in lista: Contattato, con il Target, senza contare di nuovo");
check(await page.getByText(/Target: In target · 28\/28/).isVisible(), "nella scheda della persona l'esito del Target");
// togliendo Carla dalla lista, l'invito resta e si può rimettere in lista
await page.click("button[data-act=persona-cancella]");
await page.getByText("Carla Nuova tolto dalla lista").waitFor();
await page.click("button[data-sez=target]");
await page.locator("button[data-act=apri-invito]", { hasText:"Carla Nuova" }).click();
check(await page.locator("button[data-act=target-in-lista]").isVisible() && !(await page.getByText("Apri nella lista").count()), "tolta dalla lista: si può rimettere in lista");
await page.click("button[data-act=target-in-lista]");
await page.getByText("Carla Nuova nella tua lista").waitFor();
// dalla lista: a chi è già in lista si mandano le 8 domande
await page.click("button[data-act=torna-lista]");
await page.click("button[data-act=persona-nuova]");
await page.fill(".sheet input[name=nome]", "Dario Conosciuto");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Dario Conosciuto nella tua lista").waitFor();
await page.locator("button[data-act=apri-persona]", { hasText:"Dario Conosciuto" }).click();
await page.click("button[data-act=target-da-persona]");
check(await page.locator(".sheet input[name=nome]").inputValue() === "Dario Conosciuto", "Target dalla lista: il nome è già scritto");
await page.click('.sheet button:has-text("Crea l\'invito")');
await page.getByText("Invito pronto").waitFor();
await sync(page);
const dario = DB.persone.find(x => x.nome === "Dario Conosciuto"), invD = DB.inviti.find(x => x.nome === "Dario Conosciuto");
check(dario.invito_target_id === invD.id && invD.persona_id === dario.id, "l'invito nasce collegato alla persona della lista");
check(dario.fase === "contattato" && DB.passi.some(x => x.persona_id === dario.id && x.tipo === "contatto" && x.come === "Target"),
  "mandando il Target chi era In lista diventa Contattato");
await page.click("button[data-act=torna-target]"); await page.click("button[data-sez=lista]");
await page.locator("button[data-act=apri-persona]", { hasText:"Dario Conosciuto" }).click();
check(await page.getByText(/Target: in attesa/).isVisible(), "nella scheda: Target in attesa");
// la stessa risposta incollata con "Leggi una risposta" non cambia niente; un codice non mio è rifiutato
await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=target]");
await page.click("button[data-act=target-leggi]");
await page.fill(".sheet textarea[name=testo]", "Apri le risposte: x#r=CL21-11111111-1-ZZZZZZ");
await page.click(".sheet button:has-text('Leggi')");
check(await page.locator(".sheet .errore").getByText(/non corrisponde a nessuno dei tuoi inviti|Non trovo il codice/).isVisible(), "un codice che non è mio è rifiutato");
await page.click(".sheet button[data-act=chiudi]");
await sync(page); await ctx.close();
// il link già usato non si riapre
const ctxC2 = await browser.newContext({ viewport:{width:390,height:844}, locale:"it-IT", bypassCSP:true });
await ctxC2.route(/cdn\.jsdelivr\.net/, r => r.abort());
const pc2 = await ctxC2.newPage(); fileMancanti(pc2);
await pc2.addInitScript(([db, m]) => { window.__DB = db; eval(m); }, [DB, mock]);
await pc2.goto(BASE + linkT.slice(linkT.indexOf("#")));
await pc2.getByText("Hai già risposto").waitFor(); check(true, "il link usato si chiude");
await ctxC2.close();

// 24. Persone → Clienti: + Un cliente, ordine dal catalogo, durata, riordini, verifica, compleanno, messaggi
const gg = n => new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome" }).format(new Date(Date.now() + n * 864e5));
DB.ordini = []; DB.righe = []; DB.durate = [{ proprietario:"R", codice:"VV1", giorni:90 }, { proprietario:"R", codice:"UU2", giorni:16 }, { proprietario:"R", codice:"UU3", giorni:365 }];
DB.persone.push(
  { id:"cu1", proprietario:"R", nome:"Ugo Riordino", contatto:"333 1112223", fase:"contattato", esito:"cliente", lasciati:[], creato_il:gg(-60) },
  { id:"cu2", proprietario:"R", nome:"Vera Verifica", fase:"contattato", esito:"cliente", lasciati:[], creato_il:gg(-60) },
  { id:"cu3", proprietario:"R", nome:"Bea Compleanno", fase:"contattato", esito:"cliente", lasciati:[], compleanno:gg(3).slice(5), creato_il:gg(-60) });
DB.ordini.push({ id:"o1", proprietario:"R", persona_id:"cu1", data:gg(-27), modo:"sito", creato_il:"a", verificato:gg(-15) },
  { id:"o2", proprietario:"R", persona_id:"cu2", data:gg(-10), modo:"sito", creato_il:"b" },
  { id:"o3", proprietario:"R", persona_id:"cu3", data:gg(-5), modo:"sito", creato_il:"c", verificato:gg(-1) });
DB.righe.push({ id:"r1", proprietario:"R", ordine_id:"o1", codice:"UU1", nome:"Prodotto Ugo", quantita:1, prezzo:20 },
  { id:"r1b", proprietario:"R", ordine_id:"o1", codice:"UU2", nome:"Secondo Ugo", quantita:2, prezzo:10 },
  { id:"r1c", proprietario:"R", ordine_id:"o1", codice:"UU3", nome:"Lungo Ugo", quantita:1, prezzo:5 },
  { id:"r2", proprietario:"R", ordine_id:"o2", codice:"VV1", nome:"Prodotto Vera", quantita:1, prezzo:30 },
  { id:"r3", proprietario:"R", ordine_id:"o3", codice:"VV1", nome:"Prodotto Vera", quantita:1, prezzo:30 });
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
const cardCli = page.locator(".card.oggi-lista");
await page.screenshot({ path: S + "/e2e/46-io-chiaro.png", fullPage:true });
/* consegna 2: il cruscotto e «La prossima cosa» */
await alMese(page);
check(await page.locator(".cruscotto .anello[role=img]").getAttribute("aria-label").then(t => /^VP personali: (\S+ su \S+, mappa del.+|nessuna mappa di \S+)$/.test(t)), "cruscotto: l'anello dei VP ha la sua descrizione");
check(await page.locator(".cruscotto .tessera .bar[role=progressbar]").count() === 2, "cruscotto: contatti e piani della settimana");
check((await page.locator(".tappa-riga").innerText()).includes("su 1 requisito") && !(await page.locator(".tappa-riga").innerText()).includes("1 requisiti"), "tappa: «requisito» al singolare");
await alGiorno(page);
/* (5 dicembre 2026, punto 5) la lista unica: una riga per persona, il motivo sotto il nome */
const primaCosa = async () => (await page.locator(".lista-oggi .oggi-riga:has(.tag-cliente) .oggi-nome b").first().innerText()).trim();
await tutteOggi(page); const p1 = await primaCosa();
check(p1 === "Vera Verifica", "lista di oggi: tra i clienti la prima è Vera, con l'etichetta Cliente (" + p1 + ")");
check(await cardCli.getByText("Sta finendo: Prodotto Ugo").isVisible(), "Io: Ugo da sentire, il prodotto sta finendo");
check(await cardCli.getByText("Come si è trovato con Prodotto Vera").isVisible(), "Io: Vera, come si è trovata (prodotto nuovo da 10 giorni)");
check(await cardCli.getByText(/Compleanno il/).isVisible(), "Io: il compleanno di Bea tra 3 giorni");
/* consegna 4: l'agenda (dalla scheda del cliente) ha «per cosa» già scelto dal motivo */
await page.click(".lista-oggi .oggi-riga[data-id=cu2] .oggi-apri");
await page.locator("#app button[data-act=agenda]").first().click();
await page.locator(".sheet h2", { hasText:"In agenda · Vera" }).waitFor();
check(await page.locator(".sheet input[name=per][value=come_trovato]").isChecked(), "Più tardi (cliente): l'agenda propone «Come si è trovato»");
check(await page.locator(".sheet input[name=per]").count() === 6 && await page.locator(".sheet input[name=per][value=consegna]").count() === 1, "agenda del cliente: i «per cosa» dei clienti");
await page.screenshot({ path: S + "/e2e/48-agenda-cliente.png" });
const domaniG = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
await page.check(`.sheet input[name=quando][value="${domaniG}"]`, { force:true }); await page.check(".sheet input[name=come][value=persona]", { force:true });
await page.click(".sheet button.primary");
await page.getByText("In agenda: domani, di persona").waitFor();
await page.click("button[data-act=vista-io]"); await page.locator(".lista-oggi").waitFor();
check(!(await page.locator(".oggi-lista", { hasText:"Vera Verifica" }).count()), "in agenda per domani: oggi Vera non c'è più");
await sync(page);
check((() => { const v = DB.persone.find(x => x.id === "cu2"); return v.prossima_data === domaniG && v.prossima_per === "come_trovato" && v.prossima_come === "persona"; })(),
  "nel database: giorno, per cosa e come");
await page.click(".lista-oggi .oggi-riga .spunta-oggi[data-k=cliente]");
await page.getByText("Cosa usa").waitFor();
check(await page.locator("button[role=tab][aria-selected=true]", { hasText:"Persone" }).isVisible(), "Apri (cliente): si apre la sua scheda");
await page.click("button[data-act=vista-io]");
await page.locator(".card.oggi-lista").waitFor();
// il messaggio "sta finendo" si apre nella chat di Ugo
await cardCli.locator("button[data-act=apri-cliente]", { hasText:"Ugo Riordino" }).click();
await page.getByText("Cosa usa").waitFor();
await page.click("button[data-act=messaggio-cliente]");
check(await page.locator("#testo-msg").inputValue().then(t => t.includes("Prodotto Ugo")), "messaggio pronto con il prodotto che finisce");
check(await page.locator("#testo-msg").inputValue().then(t => t.includes("Prodotto Ugo e Secondo Ugo ti stanno finendo") && t.includes("stesse quantità") && !t.includes("Lungo Ugo")),
  "Scrivigli: tutti i prodotti che finiscono entro 7 giorni, non gli altri");
await page.evaluate(() => { window.open = u => { window.__aperto = u; }; });
await page.click("button[data-act=manda-msg]");
check((await page.evaluate(() => window.__aperto)).startsWith("https://wa.me/393331112223?text="), "il messaggio si apre nella chat WhatsApp del cliente");
await page.click(".sheet button[data-act=chiudi]");
await page.click("button[data-act=lascia-prodotto][data-codice=UU2]");
await page.getByText("Non lo segue più").waitFor();
await page.click("button[data-act=riordinato]");
await page.getByText("Prodotto Ugo: riordinato oggi").waitFor();
check(await page.locator(".card .pill", { hasText:"A posto" }).first().isVisible(), "Riordinato: Ugo torna a posto");
// Vera: fatto il "come ti sei trovato"
await page.click("button[data-act=torna-clienti]");
check(await page.locator("button[data-filtro=tutti].on").isVisible() && await page.locator(".scelte-rapide button[data-filtro]").first().getAttribute("data-filtro") === "tutti", "Clienti: Tutti è il primo filtro e parte selezionato");
/* uno scorrimento di lato sui filtri di Clienti non cambia pagina (come nella Lista) */
await page.evaluate(() => { const f = document.querySelector(".filtri"), r = f.getBoundingClientRect(), y = r.top + r.height / 2;
  const t = x => new Touch({ identifier:1, target:f, clientX:x, clientY:y });
  f.dispatchEvent(new TouchEvent("touchstart", { touches:[t(r.right - 20)], changedTouches:[t(r.right - 20)], bubbles:true }));
  f.dispatchEvent(new TouchEvent("touchend", { touches:[], changedTouches:[t(r.left + 20)], bubbles:true })); });
await page.waitForTimeout(400);
check(await page.locator("button[data-act=cliente-nuovo]").isVisible()
  && await page.evaluate(() => getComputedStyle(document.querySelector(".filtri")).overscrollBehaviorX === "contain"),
  "Clienti: scorrere i filtri di lato non cambia pagina e non trascina la pagina");
await page.click("button[data-filtro=tutti]");
await page.locator("button[data-act=apri-cliente]", { hasText:"Vera Verifica" }).click();
await page.click("button[data-act=verifica-fatta]");
await page.getByText("gli hai chiesto come si è trovato").waitFor();
await sync(page);
check(DB.ordini.find(o => o.id === "o2").verificato === oggiStr, "verifica fatta segnata sull'ordine");
// + Un cliente e il suo primo ordine dal catalogo
await page.click("button[data-act=torna-clienti]");
const clientiPrima = DB.activities.filter(a => a.partner_id === "R" && a.tipo === "cliente").length;
await page.click("button[data-act=cliente-nuovo]");
await page.fill(".sheet input[name=nome]", "Gina Cliente");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Gina Cliente tra i tuoi clienti").waitFor();
check(await page.locator(".pill", { hasText:"Mai ordinato" }).isVisible(), "cliente nuovo: mai ordinato");
await page.click("button[data-act=ordine-nuovo]");
await page.fill("#cerca-prodotto", "double");
await page.locator("#risultati-prodotto button[data-act=aggiungi-prodotto]").first().click();
await page.click(".sheet button[data-act=riga-piu]");
await page.fill(".sheet input[data-campo=giorni]", "31");
await page.click('.sheet label.chip:has-text("L\'ho fatto io")');
const totOrdine = await page.locator("#totale-ordine").innerText();
check(/Cliente 160,00 €/.test(totOrdine) && /Partner 133,00 €/.test(totOrdine) && /53,00 VP/.test(totOrdine), "ordine: totali al cliente, Partner e VP");
await page.fill("#cerca-prodotto", "vecchio");
check(!(await page.locator("#risultati-prodotto button[data-act=aggiungi-prodotto]").count()), "i prodotti non più nel listino non si trovano");
await page.fill("#cerca-prodotto", "");
await page.click('.sheet button:has-text("Salva l\'ordine")');
await page.getByText("Ordine salvato").waitFor();
await sync(page);
const gina = DB.persone.find(x => x.nome === "Gina Cliente"), oG = DB.ordini.find(o => o.persona_id === gina.id), rG = DB.righe.find(r => r.ordine_id === oG.id);
check(gina.esito === "cliente" && DB.activities.filter(a => a.partner_id === "R" && a.tipo === "cliente").length === clientiPrima + 1, "+ Un cliente conta nei nuovi clienti");
check(oG.modo === "io" && rG.quantita === 2 && rG.prezzo > 0 && /double/i.test(rG.nome), "ordine dal catalogo: prodotto, quantità 2, prezzo di listino");
check(DB.durate.some(d => d.codice === rG.codice && d.giorni === 31), "la durata scelta resta per tutti i clienti");
check(rG.prezzo === 80 && rG.prezzo_partner === 66.5 && rG.vp === 26.5, "la riga tiene prezzo al cliente, prezzo Partner e VP del listino");
check(await page.getByText(`finisce il ${await page.evaluate(d => { const [y, m, g] = d.split("-").map(Number); return g + " " + ["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"][m - 1]; }, gg(62))}`).first().isVisible()
  || await page.getByText(/finisce il/).first().isVisible(), "quando finisce: 2 × 31 giorni");
await page.click("button[data-act=ordine-pagato]");
await page.getByText("✓ Pagato").waitFor(); check(true, "ordine fatto da me: pagato");
await page.click("button[data-act=ordine-ripeti]");
check(await page.locator(".righe-ordine li").count() === 1, "Ripeti l'ultimo: lo stesso prodotto già nell'ordine");
await page.click('.sheet button:has-text("Salva l\'ordine")');
await page.getByText("Ordine salvato").waitFor();
await sync(page);
check(DB.ordini.filter(o => o.persona_id === gina.id).length === 2 && !DB.activities.some(a => a.tipo === "ordine" && a.data === oggiStr && a.partner_id === "R" && a.vp == null),
  "due ordini, nessun VP toccato");
await page.click("button[data-act=cliente-non-compra]");
await page.getByText("Segnato: non compra più").waitFor();
await page.click("button[data-act=torna-clienti]");
check(await page.getByText("Non comprano più · 1").isVisible(), "filtro: non comprano più");
// un cliente si toglie da Io (come la lista) e si rimette dalla sua scheda
await page.click("button[data-act=vista-io]");
{ // «Il mio mese»: i nuovi clienti sono solo un numero (si registrano da Clienti o chiudendo una persona della Lista)
  await sync(page); await apriMese(page);
  const nuovi = DB.activities.filter(a => a.partner_id === "R" && a.tipo === "cliente" && String(a.data).slice(0, 7) === meseOra()).reduce((t, a) => t + (a.quantita || 1), 0);
  const rigaC = page.locator(".mio-mese .blocco-numeri .spread", { hasText:"Nuovi clienti nel mese" });
  check(nuovi >= 1 && (await rigaC.locator("b.num").innerText()) === String(nuovi), "Il mio mese: i nuovi clienti contano anche quelli registrati da Clienti (" + nuovi + ")");
  check(!(await page.locator(".mio-mese button[data-act=cliente]").count()) && !(await rigaC.locator("button").count()), "Il mio mese: niente più «+ Cliente», solo il numero");
  await alGiorno(page);
}
await page.locator('.oggi-lista button[aria-label="Togli Bea Compleanno dalla scheda Oggi"]').click();
await page.getByText("Bea tolto dalla scheda Oggi").waitFor();
check(!(await page.locator(".oggi-lista", { hasText:"Bea Compleanno" }).count()), "Io: il cliente tolto non compare più");
await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=clienti]"); await page.click("button[data-filtro=tutti]");
await page.locator("button[data-act=apri-cliente]", { hasText:"Bea Compleanno" }).click();
await page.click("button[data-act=rimetti-in-io]");
await page.getByText("Di nuovo nella scheda Oggi").waitFor();
await page.click("button[data-act=vista-io]");
check(await page.locator(".oggi-lista").getByText("Bea Compleanno").isVisible(), "dalla scheda del cliente: Rimetti in Io");
await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=clienti]");
await page.screenshot({ path: S + "/e2e/31-clienti.png", fullPage:true });
await ctx.close();

// 25. Clienti: gli ordini dal sito Amway (export Ordini, dati inventati)
const MESI_IT = ["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
const dataLungaT = iso => { const [y, m, d] = iso.split("-"); return `${d} ${MESI_IT[Number(m) - 1]} ${y}`; };
const ordineCsv = (nome, codice, data, numero, vp, vv) => `"'${nome}","'${codice}","'${dataLungaT(data)}","'${numero}","'${vp}","'${vv}","'Ordine",`;
const csvOrdini = ['"Amway","CONFIDENZIALE - prova"', '"Mese di competenza","202610"',
  '"Nome","Codice Cliente","Data ordine","Numero ordine","VP","VV","Tipo ordine","Dettagli VeCV"',
  ordineCsv("Rossi, Lia", "7000000001", gg(-40), "170000002", "20,05", "45,38"),
  ordineCsv("Rossi, Lia", "7000000001", gg(-80), "170000001", "16,30", "36,16"),
  ordineCsv("Cliente, Gina", "7000000002", gg(-3), "170000003", "42,60", "96,38"),
  ordineCsv("VERDI, NUOVO", "7000000003", gg(-10), "170000004", "6,18", "13,96")].join("\n") + "\n";
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=clienti]");
await mettiFile(page, { name:"18102026_Ordine.csv", mimeType:"text/csv", buffer:Buffer.from(csvOrdini) });
await page.locator(".sheet form[data-form=importa-ordini]").waitFor();
check(await page.getByText("4 ordini nei file").isVisible() && await page.getByText("4 ordini nuovi").isVisible(), "anteprima: 4 ordini, tutti nuovi");
check(await page.locator(".sheet .imp-sezione", { hasText:"Già in Growup" }).getByText("riconosciuto dal nome").isVisible(), "Gina riconosciuta dal nome");
check(await page.locator(".sheet .scelte label", { hasText:"Lia Rossi" }).isVisible() && await page.locator(".sheet .scelte label", { hasText:"Nuovo Verdi" }).isVisible(), "nuovi clienti proposti con il nome giusto");
await page.locator(".sheet .scelte label", { hasText:"Nuovo Verdi" }).locator("input").uncheck();
await page.click(".sheet button:has-text('Importa')");
await page.getByText("3 ordini nello storico, 1 nuovo cliente").waitFor();
await sync(page);
const lia = DB.persone.find(x => x.nome === "Lia Rossi"), ginaI = DB.persone.find(x => x.nome === "Gina Cliente");
check(lia && lia.esito === "cliente" && lia.codice_cliente === "7000000001" && ginaI.codice_cliente === "7000000002", "clienti collegati al codice cliente Amway");
check(!DB.persone.some(x => x.nome === "Nuovo Verdi") && !DB.ordini.some(o => o.numero_amway === "170000004"), "chi non è spuntato non entra");
check(DB.ordini.filter(o => o.numero_amway).length === 3 && DB.ordini.find(o => o.numero_amway === "170000003").importo === 96.38, "ordini dal sito con data e importo");
// il ritmo: Lia ordina ogni 40 giorni, il prossimo è atteso oggi
await page.click("button[data-act=vista-io]"); await tutteOggi(page);
check(await page.locator(".oggi-lista").getByText("di solito ordina ogni 40 giorni").isVisible(), "Io: Lia da sentire, ordina ogni 40 giorni");
// reimport dello stesso file (l'export parte sempre da settembre): niente doppi
await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=clienti]");
await mettiFile(page, { name:"18102026_Ordine.csv", mimeType:"text/csv", buffer:Buffer.from(csvOrdini) });
await page.locator(".sheet form[data-form=importa-ordini]").waitFor();
check(await page.getByText("1 ordine nuovo", { exact:true }).isVisible() && await page.locator(".sheet .scelte label", { hasText:"Nuovo Verdi" }).isVisible(),
  "reimport: gli ordini già importati si saltano, resta solo chi non era stato aggiunto");
await page.click(".sheet button[data-act=chiudi]");
// i prodotti aggiunti a un ordine importato
await page.click("button[data-filtro=tutti]");
await page.locator("button[data-act=apri-cliente]", { hasText:"Lia Rossi" }).click();
check(await page.getByText(/Di solito ordina ogni/).isVisible(), "scheda: il ritmo degli ordini");
await page.locator("button[data-act=ordine-modifica]", { hasText:"+ Aggiungi i prodotti" }).first().click();
await page.fill("#cerca-prodotto", "double");
await page.locator("#risultati-prodotto button[data-act=aggiungi-prodotto]").first().click();
await page.click('.sheet button:has-text("Salva l\'ordine")');
await page.getByText("Ordine modificato").waitFor();
await sync(page);
const oLia = DB.ordini.find(o => o.numero_amway === "170000002");
check(DB.righe.some(r => r.ordine_id === oLia.id) && DB.ordini.filter(o => o.persona_id === lia.id).length === 2, "i prodotti si aggiungono all'ordine importato (nessun ordine nuovo)");

// 26. Clienti: l'elenco dei clienti dal sito Amway (export Clienti, dati inventati), anche insieme al file degli ordini
const clienteCsv = (nome, codice, ingresso, tel, ultimo) => `"'${nome}","'${codice}","'Preferito","'No","'${dataLungaT(ingresso)}",${tel ? `"'Principale: ${tel}"` : ""},"'finta@example.com","'Via Finta 1 | Paese | XX | 00000 | Italia","0","'0,00","'${ultimo ? dataLungaT(ultimo) : "--"}"`;
const csvClienti = ['"Amway","CONFIDENZIALE - prova"', '"Mese di competenza","202610"',
  '"Nome","Codice Cliente","Tipo","Nuovo cliente","Data di ingresso","Telefono","Email","Indirizzo","N. di ordini","VP Cliente","Data ultimo ordine"',
  clienteCsv("Rossi, Lia", "7000000001", gg(-400), "+39 333 000 0001", gg(-40)),
  clienteCsv("Rossi, Lia", "7000000009", gg(-900), "", ""),
  clienteCsv("Bianchi, Ugo", "7000000005", gg(-300), "+39 333 000 0005", gg(-20)),
  clienteCsv("Neri, Mai", "7000000006", gg(-500), "+39 333 000 0006", "")].join("\n") + "\n";
await page.click("button[data-act=torna-clienti]");
await mettiFile(page, [{ name:"19102026_Cliente.csv", mimeType:"text/csv", buffer:Buffer.from(csvClienti) },
  { name:"18102026_Ordine.csv", mimeType:"text/csv", buffer:Buffer.from(csvOrdini) }]);
await page.locator(".sheet form[data-form=importa-ordini]").waitFor();
check(await page.getByText("4 ordini e 4 clienti nei file").isVisible(), "i due file insieme: riconosciuti da soli");
check(await page.locator(".sheet .imp-sezione", { hasText:"Già in Growup" }).getByText(/Lia Rossi · telefono/).isVisible(), "Lia: si aggiunge solo il telefono (l'ultimo ordine c'è già)");
check(await page.locator(".sheet .scelte label", { hasText:"Ugo Bianchi" }).isVisible() && await page.locator(".sheet .scelte label", { hasText:"Nuovo Verdi" }).isVisible(), "nuovi clienti: chi ha comprato");
check(await page.locator(".sheet .imp-sezione", { hasText:"Mai comprato" }).locator(".scelte label", { hasText:"Mai Neri" }).locator("input").isChecked(), "mai comprato: con la spunta");
const sezMai = page.locator(".sheet .imp-sezione", { hasText:"Mai comprato" });
await sezMai.locator("input[data-tutti=mai]").uncheck();
check(!(await sezMai.locator(".scelte label", { hasText:"Mai Neri" }).locator("input").isChecked()), "Seleziona tutti: toglie tutte le spunte");
await sezMai.locator("input[data-tutti=mai]").check();
check(await sezMai.locator(".scelte label", { hasText:"Mai Neri" }).locator("input").isChecked(), "Seleziona tutti: rimette tutte le spunte");
check(!await page.locator(".sheet .scelte label", { hasText:"Lia Rossi" }).count(), "Lia con due codici: una persona sola");
await page.locator(".sheet .scelte label", { hasText:"Nuovo Verdi" }).locator("input").uncheck();
await page.click(".sheet button:has-text('Importa')");
await page.getByText("1 ordine nello storico, 1 nuovo cliente, 1 in Lista (mai comprato)").waitFor();
await sync(page);
const ugo = DB.persone.find(x => x.nome === "Ugo Bianchi"), mai = DB.persone.find(x => x.nome === "Mai Neri"), liaC = DB.persone.find(x => x.nome === "Lia Rossi");
check(ugo && ugo.esito === "cliente" && ugo.contatto === "+39 333 000 0005" && ugo.codice_cliente === "7000000005", "nuovo cliente con telefono e codice");
check(DB.ordini.filter(o => o.persona_id === ugo.id).length === 1 && !DB.ordini.find(o => o.persona_id === ugo.id).numero_amway, "l'ultimo ordine nello storico (ancora senza numero)");
check(mai && !mai.esito && mai.codice_cliente === "7000000006", "chi non ha mai comprato va in Lista");
check(liaC.contatto === "+39 333 000 0001" && liaC.codice_cliente === "7000000001", "telefono aggiunto, codice tenuto");
check(!JSON.stringify(DB.persone).includes("example.com") && !JSON.stringify(DB.persone).includes("Via Finta"), "email e indirizzo non si salvano");
// l'export ordini con l'ordine di Ugo: si unisce a quello già nello storico
const csvOrdini2 = csvOrdini.trimEnd() + "\n" + ordineCsv("Bianchi, Ugo", "7000000005", gg(-20), "170000005", "10,00", "22,00") + "\n";
await mettiFile(page, { name:"19102026_Ordine.csv", mimeType:"text/csv", buffer:Buffer.from(csvOrdini2) });
await page.locator(".sheet form[data-form=importa-ordini]").waitFor();
await page.locator(".sheet .scelte label", { hasText:"Nuovo Verdi" }).locator("input").uncheck();
await page.click(".sheet button:has-text('Importa')");
await page.getByText("1 ordine nello storico").waitFor();
await sync(page);
check(DB.ordini.filter(o => o.persona_id === ugo.id).length === 1 && DB.ordini.find(o => o.persona_id === ugo.id).numero_amway === "170000005"
  && DB.ordini.find(o => o.persona_id === ugo.id).importo === 22, "l'ordine vero si unisce all'ultimo ordine: niente doppioni");
// la Lista: l'etichetta "Mai comprato"
await page.click("button[data-sez=lista]");
check(await page.locator("button[data-act=apri-persona]", { hasText:"Mai Neri" }).getByText("Mai comprato").isVisible(), "Lista: etichetta Mai comprato");
// modifica di un ordine: fatto da me → etichette da consegnare e da pagare
await page.click("button[data-sez=clienti]"); await page.click("button[data-filtro=tutti]");
await page.locator("button[data-act=apri-cliente]", { hasText:"Ugo Bianchi" }).click();
await page.locator("button[data-act=ordine-modifica]", { hasText:"Modifica" }).first().click();
check(await page.getByText("Ordine n. 170000005 dal sito Amway").isVisible(), "modifica: il numero dell'ordine Amway resta");
await page.locator('.sheet label.chip:has-text("L\'ho fatto io")').click();
await page.fill(".sheet input[name=nota]", "consegna a casa");
await page.click('.sheet button:has-text("Salva l\'ordine")');
await page.getByText("Ordine modificato").waitFor();
await sync(page);
check(DB.ordini.find(o => o.persona_id === ugo.id).modo === "io" && DB.ordini.find(o => o.persona_id === ugo.id).nota === "consegna a casa", "ordine modificato: modo e nota");
check(await page.locator(".card .etichette").getByText("Da consegnare").isVisible() && await page.locator(".card .etichette").getByText("Da pagare").isVisible(), "scheda: da consegnare e da pagare");
await page.click("button[data-act=ordine-consegnato]");
await page.getByText("✓ Consegnato").waitFor();
check(!await page.locator(".card .etichette").getByText("Da consegnare").count() && await page.locator(".card .etichette").getByText("Da pagare").isVisible(), "spuntato consegnato: resta solo da pagare");
// modifica i dati dalla scheda del cliente: toccando il nome
check(!await page.locator("button[data-act=persona-modifica]", { hasText:"Modifica i dati" }).count(), "scheda cliente: niente pulsante Modifica i dati in fondo");
await page.click("button.nome-modifica");
await page.fill(".sheet input[name=contatto]", "+39 333 000 0099");
await page.fill(".sheet input[name=giorno]", "5");
await page.selectOption(".sheet select[name=mese]", "3");
await page.click('.sheet button:has-text("Salva")');
await page.getByText("Dati salvati").waitFor();
await sync(page);
check(DB.persone.find(x => x.id === ugo.id).contatto === "+39 333 000 0099" && DB.persone.find(x => x.id === ugo.id).compleanno === "03-05", "Modifica i dati dalla scheda cliente: telefono e compleanno");
check(await page.locator("h2", { hasText:"Ugo Bianchi" }).isVisible(), "dopo il salvataggio resta nella scheda del cliente");
await page.click("button[data-act=torna-clienti]");
check(await page.locator("button[data-act=apri-cliente]", { hasText:"Ugo Bianchi" }).getByText("Da pagare").isVisible(), "elenco clienti: etichetta da pagare");
await page.screenshot({ path: S + "/e2e/32-clienti-amway.png", fullPage:true });
// l'ultimo ordine dell'elenco clienti si somma agli ordini che ci sono già (anche a uno "fatto da me" più recente), senza doppioni
await page.click("button[data-act=cliente-nuovo]");
await page.fill(".sheet input[name=nome]", "Gino Somma");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Gino Somma tra i tuoi clienti").waitFor();
await page.click("button[data-act=ordine-nuovo]");
await page.fill("#cerca-prodotto", "double");
await page.locator("#risultati-prodotto button[data-act=aggiungi-prodotto]").first().click();
await page.click('.sheet label.chip:has-text("L\'ho fatto io")');
await page.click('.sheet button:has-text("Salva l\'ordine")');
await page.getByText("Ordine salvato").waitFor();
await page.click("button.nome-modifica");
await page.fill(".sheet input[name=codice_cliente]", "7000000020");
await page.click('.sheet button:has-text("Salva")');
await page.getByText("Dati salvati").waitFor();
const csvGino = ['"Nome","Codice Cliente","Tipo","Nuovo cliente","Data di ingresso","Telefono","Email","Indirizzo","N. di ordini","VP Cliente","Data ultimo ordine"',
  clienteCsv("Somma, Gino", "7000000020", gg(-200), "+39 333 000 0020", gg(-5))].join("\n") + "\n";
for(const volta of [1, 2]){
  await page.click("button[data-act=torna-clienti]").catch(() => {});
    await mettiFile(page, { name:"20102026_Cliente.csv", mimeType:"text/csv", buffer:Buffer.from(csvGino) });
  await page.locator(".sheet form[data-form=importa-ordini]").waitFor();
  if(volta === 1){
    check(await page.locator(".sheet .imp-sezione", { hasText:"Già in Growup" }).getByText(/Gino Somma · ultimo ordine/).isVisible(), "import: l'ultimo ordine del sito si aggiunge al cliente");
    await page.click(".sheet button:has-text('Importa')");
    await page.getByText("1 ordine nello storico").waitFor();
  }else{
    check(await page.getByText("Niente di nuovo: è già tutto in Growup.").isVisible(), "reimport: l'ultimo ordine non si aggiunge due volte");
    await page.click(".sheet button[data-act=chiudi]");
  }
}
await sync(page);
const gino = DB.persone.find(x => x.nome === "Gino Somma"), ordGino = DB.ordini.filter(o => o.persona_id === gino.id);
check(ordGino.length === 2 && ordGino.some(o => o.modo === "io" && o.data === oggiStr) && ordGino.some(o => o.modo === "sito" && o.data === gg(-5)),
  "il cliente ha l'ordine fatto da me e l'ultimo ordine del sito");
await ctx.close();

// 28. Da confermare: si toglie dalla struttura; l'admin blocca l'app (dati inventati)
({ ctx, page } = await apri({}, invitoPer("R", "Dino Prova", "2000099")));
await page.getByText("Benvenuto in Growup").waitFor();
await page.selectOption("select[name=qualifica]", "pin:6");
await page.check("input[name=privacy]"); await page.click("form button.primary");
await perche(page);
await page.getByText("Ciao Dino").waitFor(); await apriTappa(page);
const sessDino = await page.evaluate(() => localStorage.getItem("mock.session"));
await sync(page); await ctx.close();
const telefonoDino = () => apri({ storageState:{ cookies:[], origins:[{ origin:"http://127.0.0.1:8765", localStorage:[{ name:"mock.session", value:sessDino }] }] } }, "");
const radice = async () => { ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page); await page.click("button[data-act=vista-gruppo]"); };
await radice();
/* 033: Dino è in attesa della mappa: fuori dalla struttura, solo il nome nell'elenco «In attesa» */
check(await page.locator(".in-attesa li", { hasText:"Dino Prova" }).isVisible() && !(await page.locator(".albero.struttura li", { hasText:"Dino Prova" }).count()),
  "struttura: Dino in attesa della mappa, solo il nome");
check(await page.locator(".in-attesa li", { hasText:"Dino Prova" }).locator("button[data-act=togli-attesa]").isVisible(), "lo sponsor diretto lo può togliere");
await ctx.close();
// confermato da un import: ora è nella struttura e l'admin può bloccargli l'app
DB.partners.find(p => p.nome === "Dino Prova").confermato_il = new Date().toISOString();
await radice();
const rigaDino = page.locator(".albero.struttura li", { hasText:"Dino Prova" });
await rigaDino.locator("button[data-act=apri-scheda]").click();
await azioniScheda(page);
check(await page.locator("button[data-act=blocca-app]", { hasText:"Blocca l'app" }).isVisible(), "scheda: (admin) Blocca l'app (in «Azioni»)");
await page.click("button[data-act=blocca-app]");
await page.getByText("App di Dino Prova bloccata").waitFor();
check(await page.locator(".card .pill.r", { hasText:"Bloccato" }).first().isVisible(), "scheda: Bloccato");
await sync(page); await ctx.close();
({ ctx, page } = await telefonoDino());
await page.getByText("Accesso sospeso").waitFor();
check(!(await page.getByText("Ciao Dino").count()), "il telefono di Dino bloccato non entra");
await ctx.close();
await radice();
await page.locator(".albero.struttura li", { hasText:"Dino Prova" }).locator("button[data-act=apri-scheda]").click();
await azioniScheda(page);
await page.click("button[data-act=blocca-app]");
await page.getByText("App di Dino Prova sbloccata").waitFor();
await sync(page); await ctx.close();
// di nuovo in attesa (per la prova): lo sponsor lo toglie dall'elenco
DB.partners.find(p => p.nome === "Dino Prova").confermato_il = null;
await radice();
await page.locator(".in-attesa li", { hasText:"Dino Prova" }).locator("button[data-act=togli-attesa]").click();
await page.getByText("Dino Prova tolta").waitFor();
check(!(await page.locator(".in-attesa li", { hasText:"Dino Prova" }).count()), "Dino non è più in attesa");
await sync(page);
check(!DB.partners.some(p => p.nome === "Dino Prova"), "il profilo di Dino è cancellato");
await page.click("button[data-act=vista-profilo]");
await page.click("button[data-act=codici-tolti]");
check(await page.locator(".sheet li", { hasText:"2000099" }).isVisible(), "l'admin vede il codice tolto");
await ctx.close();
({ ctx, page } = await telefonoDino());
await page.getByText("Accesso tolto").waitFor(); check(true, "il telefono di Dino: accesso tolto");
await ctx.close();
await radice();
await page.click("button[data-act=vista-profilo]");
await page.click("button[data-act=codici-tolti]");
await page.locator(".sheet li", { hasText:"2000099" }).locator("button[data-act=sblocca-codice]").click();
await page.getByText("Codice sbloccato").waitFor();
check(!(await page.locator(".sheet li", { hasText:"2000099" }).count()), "codice sbloccato");
await ctx.close();

// 29. Il listino (solo admin): un prodotto a mano e l'aggiornamento dal PDF (PDF finto, prodotti inventati)
const pdfFinto = n => { const pagina = []; let y = 560;
  const el = (str, x, h, w) => ({ str, transform:[h, 0, 0, h, x, y], width:w });
  pagina.push(el("Integratori prova", 40, 13.5, 120)); y -= 14;
  for(let i = 0; i < n; i++){
    const codice = i === 0 ? "900001" : String(900100 + i), prezzo = i === 0 ? "82,00" : "10,00";
    pagina.push(el(`${codice} Prodotto Pdf ${i === 0 ? "Double Prova (31 giorni)" : i}`, 40, 8.5, 200), el("100 g", 300, 8.5, 20), el(prezzo, 360, 8.5, 20),
      el("1,50", 400, 8.5, 18), el(i === 0 ? "68,00" : "8,33", 440, 8.5, 20), el("3,40", 520, 8.5, 18), el("7,70", 560, 8.5, 18));
    y -= 11;
  }
  return pagina; };
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.evaluate(items => { window.pdfjsWorker = {}; window.pdfjsLib = { GlobalWorkerOptions:{},
  getDocument: () => ({ promise:Promise.resolve({ numPages:1, getPage: async () => ({ getTextContent: async () => ({ items }) }) }) }) }; }, pdfFinto(60));
await page.click("button[data-act=vista-profilo]");
check(await page.locator(".solo-admin-box", { has:page.locator("button[data-act=listino]") }).getByText("Solo Admin").isVisible()
  && await page.locator(".solo-admin-box", { has:page.locator("button[data-act=copia-dati]") }).getByText("Solo Admin").isVisible(), "admin: Solo Admin sotto i suoi pulsanti");
await page.click("button[data-act=listino]");
await page.fill("#cerca-listino", "shampoo");
await page.locator("#risultati-listino button[data-act=prodotto-apri]").first().click();
await page.fill(".sheet input[name=prezzo_partner]", "10,50");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Prodotto salvato").waitFor();
await page.click("button[data-act=prodotto-nuovo]");
await page.fill(".sheet input[name=codice]", "900010"); await page.fill(".sheet input[name=nome]", "Novità Prova");
await page.fill(".sheet input[name=prezzo_cliente]", "20"); await page.fill(".sheet input[name=prezzo_partner]", "16,67"); await page.fill(".sheet input[name=vp]", "6,8");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Prodotto salvato").waitFor();
await sync(page);
check(DB.listino.find(x => x.codice === "900002").prezzo_partner === 10.5 && DB.listino.find(x => x.codice === "900010").vp === 6.8, "l'admin corregge e aggiunge prodotti");
await page.setInputFiles("#file-listino", { name:"listino.pdf", mimeType:"application/pdf", buffer:Buffer.from("%PDF-finto") });
await page.locator(".sheet form[data-form=listino-pdf]").waitFor();
check(await page.getByText("60 prodotti letti").isVisible() && await page.locator(".imp-sezione h3", { hasText:"Nuovi · 59" }).isVisible()
  && await page.locator(".imp-sezione h3", { hasText:"Prezzi cambiati · 1" }).isVisible(), "PDF: anteprima con nuovi e prezzi cambiati");
check(await page.locator(".sheet .scelte label", { hasText:"Novità Prova" }).isVisible() && await page.locator(".sheet .scelte label", { hasText:"Shampoo Prova" }).isVisible(),
  "PDF: chi non è più nel listino, con la spunta");
await page.locator(".sheet .scelte label", { hasText:"Novità Prova" }).locator("input").uncheck();
await page.click(".sheet button:has-text('Aggiorna il listino')");
await page.getByText(/Listino aggiornato/).waitFor();
await sync(page);
const L = c => DB.listino.find(x => x.codice === c);
check(L("900001").prezzo_cliente === 82 && L("900001").prezzo_partner === 68 && L("900001").vp === 3.4 && L("900150").attivo === true && L("900150").categoria === "Integratori prova",
  "PDF: prezzi aggiornati e prodotti nuovi con la categoria");
check(L("900002").attivo === false && L("900010").attivo === true, "PDF: chi esce non si cancella, chi è senza spunta resta nel listino");
await ctx.close();

// 30. Il movimento (senza "riduci animazioni"): pagine, foglio dal basso, coriandoli al traguardo, una volta sola
({ ctx, page } = await apri({ reducedMotion:"no-preference" }, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.click("button[data-act=vista-gruppo]");
check(await page.evaluate(() => document.getAnimations().length > 0), "cambiando pagina il contenuto si muove");
await page.click("button[data-act=vista-io]");
const fatti = Number((await page.locator("button[data-act=contatto-rapido] b").innerText()).match(/\d+/)[0]);
await alMese(page); await page.click("button[data-act=obiettivi]");
check(await page.evaluate(() => document.querySelector("#sheet .sheet-box").getAnimations().length > 0), "il foglio sale dal basso");
await page.fill(".sheet input[name=contatti]", String(fatti + 1));
await page.fill(".sheet input[name=piani]", "50");
await page.click(".sheet button:has-text('Salva')");
await page.locator("#sheet .sheet").waitFor({ state:"detached" });
await page.click("button[data-act=contatto-rapido]");
check(!(await page.locator(".sheet button[data-act=senza-nome]").count()) && !(await page.locator(".sheet", { hasText:"Senza nome" }).count()), "+ Contatto: niente più «Senza nome»");
await page.click(".sheet button:has-text('Salva')");
check((await page.locator(".sheet form[data-form=persona-nuova] .errore").innerText()).trim() !== "" && await page.locator(".sheet h2", { hasText:"Un contatto" }).isVisible(),
  "+ Contatto senza nome: non registra, chiede il nome");
await page.fill(".sheet input[name=nome]", "Ivo Traguardo");
await page.click(".sheet button:has-text('Salva')");
await page.locator(".annuncio-festa", { hasText:"Obiettivo contatti raggiunto!" }).waitFor();
check(await page.locator("canvas.coriandoli").count() === 1, "al traguardo i coriandoli su tutto lo schermo");
await page.locator("canvas.coriandoli").waitFor({ state:"detached", timeout:6000 });
await page.click("button[data-act=contatto-rapido]");
await page.fill(".sheet input[name=nome]", "Ugo Traguardo");
await page.click(".sheet button:has-text('Salva')");
await page.getByText("Contatto con Ugo registrato").waitFor();
await page.waitForTimeout(400);
check(!(await page.locator("canvas.coriandoli").count()) && !(await page.locator(".annuncio-festa").count()), "lo stesso traguardo si festeggia una volta sola");
await ctx.close();

// 31. "Come arrivarci": i consigli a richiesta, in Obiettivo (per me) e nella scheda partner (per lo sponsor)
{
  const R = DB.partners.find(p => p.id === "R");
  Object.assign(R, { qualifica_iniziale:"path_to_bronze", codice_amway:"7000000" });
  DB.partners = [R]; DB.activities = []; DB.numeri = []; DB.storico = []; DB.nascosti = [];
  DB.obiettivi = (DB.obiettivi || []).filter(o => o.partner_id === "R");   // consegna 6: R tiene il suo perché
  const G = (id, nome, sponsor, codice) => DB.partners.push({ id, nome, sponsor_id:sponsor, stato:"gestito", gestore_id:"R", codice_invito:id.toUpperCase() + "QQQQ", codice_amway:codice || null });
  const V = (pid, vp) => DB.activities.push({ id:"ca" + DB.activities.length, partner_id:pid, tipo:"ordine", quantita:1, vp, data:oggiStr, inserito_il:new Date().toISOString() });
  G("ca", "Linea Alfa", "R", "7000001"); G("cb", "Linea Beta", "R", "7000002"); G("cb1", "Beta Uno", "cb"); G("cb2", "Beta Due", "cb"); G("cb3", "Beta Tre", "cb");
  G("cc", "Linea Gamma", "R", "7000003");
  /* 063: i VP di tutti dalla mappa (gli ordini scritti non contano) */
  V("R", 999); V("cb1", 70);
  mappa("ca", 0); mappa("cb", 0, 60); mappa("cb1", 0); mappa("cb2", 5); mappa("cb3", 55); mappa("cc", 150);
  const report = linee => { mappa("R", 120, 120 + linee.reduce((t, l) => t + l.vpg, 0), { linee }); };
  /* il report: Alfa 0, Beta 60, Gamma 150, più una linea che non è nell'app */
  report([{ codice:"7000001", vpg:0 }, { codice:"7000002", vpg:60 }, { codice:"7000003", vpg:150 }, { codice:"7000099", vpg:40 }]);
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
  check(!(await page.locator(".consigli").count()), "nessun consiglio nella pagina Io");
  await page.click("button[role=tab][data-act=vista-obiettivo]");
  const cons = page.locator("details.consigli");
  await cons.waitFor();
  check(!(await cons.evaluate(d => d.open)) && !(await page.getByText("Hai due strade").isVisible()), "Come arrivarci: chiuso finché non lo tocchi");
  await cons.locator("summary").click();
  check(await cons.getAttribute("data-chiave") === "linee_crescere", "Come arrivarci: manca una linea (linee_crescere)");
  check(await cons.getByText("Ricorda: per Bronze Foundation 9% servono anche 100 VP personali nel mese · ne hai 120 ✓").isVisible(), "il promemoria fisso dei VP personali");
  check(await cons.getByText("Ti mancano 3 linee da 200 VP. Hai due strade").isVisible(), "il testo per me, con i numeri veri");
  const cel = async (nome, i) => (await cons.locator("tr", { hasText:nome }).locator("td").nth(i).innerText()).trim();
  check(await cel("Linea Beta", 2) === "4" && await cel("Linea Beta", 3) === "2" && await cel("Linea Beta", 4) === "1" && await cel("Linea Beta", 5) === "1"
    && await cel("Linea Beta", 8) === "30" && await cel("Linea Beta", 9) === "140 VP", "la linea Beta: 4 persone, 2 a 0, 1 sotto 50, 1 tra 50 e 99, media 30, mancano 140");
  check(await cel("Linea Gamma", 6) === "1" && await cel("non nell'app", 2) === "–" && await cel("non nell'app", 9) === "160 VP", "Gamma attiva; la linea fuori dall'app solo con VP e quanto manca");
  await page.screenshot({ path: S + "/e2e/34-come-arrivarci.png", fullPage:true });
  // lo sponsor nella scheda: in terza persona; Gamma non ha linee, Beta è ferma
  await page.click("button[data-act=vista-gruppo]");
  await page.locator(".albero.struttura li", { hasText:"Linea Gamma" }).first().locator("button[data-act=apri-scheda]").first().click();
  await page.locator(".card h2", { hasText:"Linea Gamma" }).waitFor();
  const lui = page.locator("details.consigli");
  await lui.locator("summary").click();
  check(await lui.getAttribute("data-chiave") === "linee_zero" && await lui.getByText("Non ha ancora linee attive: gli servono i primi 3 frontali.").isVisible()
    && await lui.getByText("Ricorda: per Path to Bronze servono anche 100 VP personali nel mese · ne ha 150 ✓").isVisible(), "scheda partner: i consigli in terza persona");
  check(!(await page.getByText("VP medio: di chi ha fatturato").count()) && await lui.locator(".nota").count() === 1
    && await lui.getByText("Calcolato sui numeri della mappa del mese. Sono spunti: la strada la decidete voi.").isVisible(), "sotto la tabellina solo la nota finale");
  await page.click("button[data-act=vista-gruppo]");
  check(!(await page.locator(".consigli").count()), "nessun consiglio nell'elenco del gruppo");
  await page.locator(".albero.struttura li", { hasText:"Linea Beta" }).first().locator("button[data-act=apri-scheda]").first().click();
  await page.locator(".card h2", { hasText:"Linea Beta" }).waitFor();
  check(await page.locator("details.consigli").getAttribute("data-chiave") === "fermo", "chi non ha VP personali nel mese: fermo");
  await ctx.close();
  /* le tre linee ci sono (100+) ma Beta è sotto i 200: tante persone a 0, una vicina ai 100 → fatturato basso */
  report([{ codice:"7000001", vpg:400 }, { codice:"7000002", vpg:120 }, { codice:"7000003", vpg:250 }]);
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
  await page.click("button[role=tab][data-act=vista-obiettivo]");
  await page.locator("details.consigli summary").click();
  check(await page.locator("details.consigli").getAttribute("data-chiave") === "linea_vp.fatturato"
    && await page.getByText("1 persona è tra 50 e 99 VP: con un cliente in più si arriva a 100.").isVisible(), "linea sotto i 200: fatturato basso, con le vicine ai 100");
  await ctx.close();
  /* tutto a posto per la tappa */
  report([{ codice:"7000001", vpg:400 }, { codice:"7000002", vpg:400 }, { codice:"7000003", vpg:450 }]);
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
  await page.click("button[role=tab][data-act=vista-obiettivo]");
  check(await page.locator("details.consigli").getAttribute("data-chiave") === "pronto", "con tutti i numeri della tappa: pronto");
  await ctx.close();
}

// 32. Qualifiche oltre Argento: Platino all'ingresso, prossima qualifica, Volume Rubino dal report (dati inventati)
({ ctx, page } = await apri({}, invitoPer("R", "Pia Prova", "7100001")));
await page.getByText("Benvenuto in Growup").waitFor();
check(await page.locator("select[name=qualifica] option").count() >= 1 + 7 + 6 + 11
  && await page.locator("select[name=qualifica] option", { hasText:"Diamante Fondatore" }).count() === 1, "nel menu le 11 qualifiche oltre Argento");
await page.selectOption("select[name=qualifica]", "oro");
check(await page.locator("[data-mostra=prossima]").isHidden(), "con Oro non si chiede la prossima qualifica");
await page.selectOption("select[name=qualifica]", "platino");
check(await page.locator("[data-mostra=prossima]").isVisible()
  && !(await page.locator("select[name=prossima] option", { hasText:/^Oro$/ }).count())
  && await page.locator("select[name=prossima] option", { hasText:"Platino Fondatore" }).count() === 1, "con Platino: la prossima qualifica, solo quelle sopra");
await page.selectOption("select[name=prossima]", "smeraldo");
await page.check("input[name=privacy]"); await page.click("form button.primary");
await perche(page);
await page.getByText("Ciao Pia").waitFor(); await tappaMese(page);
check(await page.getByText("Platino raggiunto 🎉").isVisible() && await page.getByText("Prossima qualifica: Smeraldo").isVisible(), "Io: Platino raggiunto e la prossima qualifica");
await tappaMese(page); check(await page.getByText("Volume Rubino questo mese: importa il report mappe per vederlo.").isVisible(), "senza report: il Volume Rubino si vede importando le mappe");
await page.click("button[role=tab][data-act=vista-obiettivo]");
const prossima = page.locator(".prossima-qualifica");
check(await prossima.locator("h2").innerText() === "Smeraldo" && await prossima.getByText("3 linee frontali al 21%").isVisible(), "Obiettivo: la prossima qualifica con i requisiti");
check(!(await page.locator(".consigli").count()), "oltre Argento «Come arrivarci» non compare");
const sessPia = await page.evaluate(() => localStorage.getItem("mock.session"));
await sync(page); await ctx.close();
const pia = DB.partners.find(p => p.nome === "Pia Prova");
pia.confermato_il = new Date().toISOString();   // 033: come dopo un import della mappa
check(pia.qualifica_iniziale === "platino" && pia.prossima_qualifica === "smeraldo", "salvati Platino e la prossima qualifica Smeraldo");
// il report mappe del mese: VPG 21.000 = Volume Rubino
DB.numeri = (DB.numeri || []).concat([{ visto_da:pia.id, partner_id:pia.id, mese:oggiStr.slice(0, 7), vpg:21000, percentuale:21, linee:[] }]);
const telefonoPia = () => apri({ storageState:{ cookies:[], origins:[{ origin:"http://127.0.0.1:8765", localStorage:[{ name:"mock.session", value:sessPia }] }] } }, "");
({ ctx, page } = await telefonoPia());
await page.getByText("Ciao Pia").waitFor(); await tappaMese(page);
check(await page.getByText("Volume Rubino questo mese: 21.000 su 20.000 VP ✓").isVisible(), "Volume Rubino dal report: 21.000 su 20.000 ✓");
await ctx.close();
// lo sponsor la vede nella scheda
({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
await page.click("button[data-act=vista-gruppo]");
await page.locator(".albero.struttura li", { hasText:"Pia Prova" }).first().locator("button[data-act=apri-scheda]").first().click();
await page.locator(".card h2", { hasText:"Pia Prova" }).waitFor();
check(await page.getByText("Prossima qualifica: Smeraldo").isVisible(), "lo sponsor vede la prossima qualifica nella scheda");
await ctx.close();
// Pia corregge: era Oro, non Platino → la prossima qualifica si toglie
({ ctx, page } = await telefonoPia());
await page.getByText("Ciao Pia").waitFor(); await apriTappa(page);
await page.click("button[role=tab][data-act=vista-obiettivo]");
await page.click(".prossima-qualifica button[data-act=partenza]");
check(await page.locator(".sheet select[name=prossima]").inputValue() === "smeraldo", "Modifica: la prossima qualifica già scelta");
await page.selectOption(".sheet select[name=qualifica]", "oro");
check(await page.locator(".sheet [data-etichetta-mese]").innerText() === "Mese della prima qualifica Argento", "con Oro si chiede il mese della prima qualifica Argento");
await page.click(".sheet button.primary");
check((await page.locator(".sheet .errore").innerText()).includes("mese della prima qualifica argento"), "il mese della prima Argento è obbligatorio");
await page.fill(".sheet input[name=mese]", mesePrec);
await page.click(".sheet button.primary");
await page.getByText("Punto di partenza aggiornato").waitFor();
await sync(page); await ctx.close();
check(DB.partners.find(p => p.id === pia.id).prossima_qualifica == null, "scendendo sotto Platino la prossima qualifica si toglie");

// 33. Il percorso oltre Argento: Argento → Oro (3 mesi al 21%) → Platino (6 mesi, 3 di fila), report dei mesi passati
{
  const mm = n => { const d = new Date(oggiStr.slice(0, 7) + "-01T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
  ({ ctx, page } = await apri({}, invitoPer("R", "Gaia Prova", "7200001")));
  await page.getByText("Benvenuto in Growup").waitFor();
  await page.selectOption("select[name=qualifica]", "argento");
  check(await page.locator("[data-etichetta-mese]").innerText() === "Mese della prima qualifica Argento" && await page.locator("[data-mostra=pagamenti]").isHidden(),
    "Argento: si chiede il mese della prima qualifica Argento (senza pagamenti)");
  await page.fill("input[name=mese]", mm(-3));
  await page.check("input[name=privacy]"); await page.click("form button.primary");
  await perche(page);
  await page.getByText("Ciao Gaia").waitFor(); await tappaMese(page);
  const reqOro = page.locator(".req li", { hasText:"Mesi da Argento (21%)" });
  check(await page.locator(".miei-numeri .riga-apri b", { hasText:/^Oro$/ }).isVisible() && (await reqOro.locator(".num").innerText()) === "0 / 3", "dopo Argento la tappa è Oro: 0 mesi su 3");
  await tappaMese(page); check(await page.locator(".report-da-importare .mesi-report li").count() === 3 && !(await page.locator(".report-da-importare li.ok").count()),
    "report da importare: i 3 mesi dalla prima qualifica Argento");
  // il report di un mese chiuso: solo numeri (033: chi è nella mappa può importare)
  await confermaCodice(page, "7200001");
  const gaia = persona(1, "1000000", "7200001", "PROVA, GAIA", "120"); gaia[10] = "'10.500,00"; gaia[13] = "'21%";
  await scegliFile(page, "passato.csv", creaCsv(mm(-3).replace("-", ""), [gaia]));
  await page.locator(".sheet h2", { hasText:"Numeri salvati" }).waitFor();
  check(await page.locator(".sheet .imp-numeri").isVisible(), "046: la mappa di un mese precedente: si salvano subito solo i numeri");
  await page.getByText(/numeri di .* salvati/).waitFor();
  await page.click(".sheet button[data-act=chiudi]");
  check((await reqOro.locator(".num").innerText()) === "1 / 3" && await page.locator(".report-da-importare li.ok").count() === 1, "un mese al 21%: 1 su 3, il mese segnato ✓");
  const sessGaia = await page.evaluate(() => localStorage.getItem("mock.session"));
  await sync(page); await ctx.close();
  const gaiaId = DB.partners.find(p => p.nome === "Gaia Prova").id;
  const numeroG = (chi, m, perc) => { DB.numeri = DB.numeri.filter(x => !(x.visto_da === chi && x.partner_id === gaiaId && x.mese === m))
    .concat([{ visto_da:chi, partner_id:gaiaId, mese:m, vpg:10500, percentuale:perc, linee:[] }]); };
  numeroG(gaiaId, mm(-2), 21); numeroG(gaiaId, mm(-1), 21);
  const telefonoGaia = () => apri({ storageState:{ cookies:[], origins:[{ origin:"http://127.0.0.1:8765", localStorage:[{ name:"mock.session", value:sessGaia }] }] } }, "");
  ({ ctx, page } = await telefonoGaia());
  await page.getByText("Ciao Gaia").waitFor(); await tappaMese(page);
  check(await page.getByText("✓ Oro").isVisible() && await page.locator(".miei-numeri .riga-apri b", { hasText:/^Platino$/ }).isVisible()
    && (await page.locator(".req li", { hasText:"Mesi da Argento (21%)" }).locator(".num").innerText()) === "3 / 6", "3 mesi al 21%: Oro fatto, tappa Platino 3 su 6");
  check(!(await page.locator(".report-da-importare").count()), "tutti i report importati: il riquadro sparisce");
  await ctx.close();
  // 038: al 21% con una sola linea al 21% serve che restino almeno 4.000 VP fuori da quella linea
  DB.partners.push({ id:"g21", nome:"Linea Ventuno", sponsor_id:gaiaId, stato:"gestito", codice_amway:"7200099", codice_invito:"G21XXX" });
  DB.numeri.push({ visto_da:gaiaId, partner_id:"g21", mese:mm(-4), vpg:9000, percentuale:21, linee:[] });
  DB.numeri.push({ visto_da:gaiaId, partner_id:gaiaId, mese:mm(-4), vpg:12000, percentuale:21, linee:[{ codice:"7200099", vpg:9000 }] });
  ({ ctx, page } = await telefonoGaia());
  await page.getByText("Ciao Gaia").waitFor(); await tappaMese(page);
  check((await page.locator(".req li", { hasText:"Mesi da Argento (21%)" }).locator(".num").innerText()) === "3 / 6",
    "038: 21% con una linea al 21% e 3.000 VP rimanenti: solo 21%, non conta come mese da Argento");
  await ctx.close();
  DB.numeri.find(x => x.partner_id === gaiaId && x.mese === mm(-4)).linee = [{ codice:"7200099", vpg:7000 }];
  ({ ctx, page } = await telefonoGaia());
  await page.getByText("Ciao Gaia").waitFor(); await tappaMese(page);
  check((await page.locator(".req li", { hasText:"Mesi da Argento (21%)" }).locator(".num").innerText()) === "4 / 6",
    "038: con 5.000 VP rimanenti fuori dalla linea al 21% il mese conta");
  await ctx.close();
  DB.numeri = DB.numeri.filter(x => !(x.mese === mm(-4) && (x.partner_id === gaiaId || x.partner_id === "g21")));
  DB.partners = DB.partners.filter(p => p.id !== "g21");
  // lo sponsor: i mesi da Argento dai report che ha importato lui
  numeroG("R", mm(-2), 21); numeroG("R", mm(-1), 21);
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
  await page.click("button[data-act=vista-gruppo]");
  await page.locator(".albero.struttura li", { hasText:"Gaia Prova" }).first().locator("button[data-act=apri-scheda]").first().click();
  await page.locator(".mesi-argento").waitFor();
  check((await page.locator(".mesi-argento").innerText()).startsWith("Mesi da Argento: 3 su 6 per Platino"), "033: lo sponsor vede i mesi da Argento di Gaia (anche quelli importati da lei)");
  await ctx.close();
  // altri 3 mesi al 21%: 6 mesi, 3 di fila → Platino riconosciuto e la domanda della prossima qualifica
  numeroG(gaiaId, mm(-6), 21); numeroG(gaiaId, mm(-5), 21); numeroG(gaiaId, mm(-4), 21);
  ({ ctx, page } = await telefonoGaia());
  await page.getByText("Ciao Gaia").waitFor(); await apriTappa(page);
  await page.locator(".sheet h2", { hasText:"Platino! Qual è la tua prossima qualifica?" }).waitFor();
  check(!(await page.locator(".sheet select[name=prossima] option", { hasText:/^Oro$/ }).count()), "Platino riconosciuto: la prossima qualifica, solo sopra Platino");
  await page.selectOption(".sheet select[name=prossima]", "rubino");
  await page.click(".sheet button.primary");
  await page.getByText("Prossima qualifica salvata").waitFor(); await tappaMese(page);
  check(await page.getByText("Platino raggiunto 🎉").isVisible() && await page.getByText("Prossima qualifica: Rubino").isVisible(), "Io: Platino raggiunto, prossima Rubino");
  await sync(page); await ctx.close();
  const g2 = DB.partners.find(p => p.id === gaiaId);
  check(g2.qualifica_iniziale === "platino" && g2.prossima_qualifica === "rubino", "salvati Platino e la prossima qualifica");
}

// 34. «Come arrivarci» da Argento a Platino (testi della tavola v2, dati inventati)
{
  const mm = n => { const d = new Date(oggiStr.slice(0, 7) + "-01T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
  const chiaveLea = "c0".repeat(16);
  DB.partners.push({ id:"lea", nome:"Lea Prova", sponsor_id:"R", stato:"attivo", chiave:chiaveLea, codice_invito:"LEALEA", codice_amway:"7300001",
    qualifica_iniziale:"argento", qualifica_iniziale_mese:mm(-2) + "-01", privacy_accettata_il:"2026-10-01T00:00:00Z",
    partenza_confermata_il:new Date().toISOString(), creato_il:new Date().toISOString() });
  DB.partners.push({ id:"la1", nome:"Linea Uno", sponsor_id:"lea", stato:"gestito", gestore_id:"lea", codice_amway:"7300002", codice_invito:"LA1LA1", creato_il:new Date().toISOString() });
  const numeriLea = (chi, m, vpg, perc, linee) => { DB.numeri = DB.numeri.filter(x => !(x.visto_da === "lea" && x.partner_id === chi && x.mese === m))
    .concat([{ visto_da:"lea", partner_id:chi, mese:m, vpg, percentuale:perc, linee:linee || [] }]); };
  const consigliLea = async () => {
    ({ ctx, page } = await apri({}, "#chiave=" + chiaveLea));
    await page.getByText("Ciao Lea").waitFor(); await apriTappa(page);
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
    await page.click("button[role=tab][data-act=vista-obiettivo]");
    const c = page.locator("details.consigli"); await c.waitFor(); await c.locator("summary").click();
    return c;
  };
  // manca il report del mese scorso
  numeriLea("lea", mm(-2), 10500, 21);
  let c = await consigliLea();
  check(await c.getAttribute("data-chiave") === "report_mancanti" && await c.getByText(`Prima di tutto importa il report di`).isVisible(), "Argento: prima i report mancanti");
  check(await c.getByText("Mesi da Argento negli ultimi 12 mesi: 1 su 3 per Oro").isVisible(), "la riga fissa dei mesi da Argento");
  await ctx.close();
  // vicino al 21% questo mese (8.500 VPG)
  numeriLea("lea", mm(-1), 7000, 18); numeriLea("lea", mm(0), 8500, 18, [{ codice:"7300002", vpg:3000 }]); numeriLea("la1", mm(0), 3000, 12);
  c = await consigliLea();
  check(await c.getAttribute("data-chiave") === "mese_vicino" && await c.getByText("per il 21% ne mancano 1.500. Lavora con le tue linee").isVisible(), "vicino al 21%: mancano 1.500 VP");
  check(await c.locator("th", { hasText:/^%$/ }).count() === 1 && (await c.locator("tr", { hasText:"Linea Uno" }).locator("td").nth(1).innerText()) === "12%", "la tabellina con la % della linea");
  await ctx.close();
  // una linea al 21% e meno di 4.000 VP di gruppo fuori da quella linea (038: 13.400 − 10.400 = 3.000 rimanenti)
  numeriLea("lea", mm(0), 13400, 15, [{ codice:"7300002", vpg:10400 }]); numeriLea("la1", mm(0), 10400, 21);
  c = await consigliLea();
  check(await c.getAttribute("data-chiave") === "linea_21" && await c.getByText("La linea di Linea Uno è al 21%").isVisible() && await c.getByText("ne mancano 1.000").isVisible(),
    "una linea al 21%: servono 4.000 VP fuori dalla linea, ne mancano 1.000");
  await ctx.close();
  // una linea vicina al 21%
  numeriLea("lea", mm(0), 5000, 15, [{ codice:"7300002", vpg:8200 }]); numeriLea("la1", mm(0), 8200, 18);
  c = await consigliLea();
  check(await c.getAttribute("data-chiave") === "linea_verso_21" && await c.getByText("Affiancala: aiutare Linea Uno a diventare Argento").isVisible(), "una linea vicina al 21%");
  await ctx.close();
  // questo mese al 21%
  numeriLea("lea", mm(0), 10200, 21, [{ codice:"7300002", vpg:3000 }]); numeriLea("la1", mm(0), 3000, 12);
  c = await consigliLea();
  check(await c.getAttribute("data-chiave") === "mese_ok" && await c.getByText("con questo mese arrivi a 2 su 3 per Oro").isVisible()
    && !(await c.getByText("tienilo").count()), "questo mese al 21%: 2 su 3 per Oro");
  await ctx.close();
  // lo sponsor: nella scheda di Lea, in terza persona
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
  await page.click("button[data-act=vista-gruppo]");
  await page.locator(".albero.struttura li", { hasText:"Lea Prova" }).first().locator("button[data-act=apri-scheda]").first().click();
  await page.locator(".card h2", { hasText:"Lea Prova" }).waitFor();
  const lui = page.locator("details.consigli"); await lui.waitFor(); await lui.locator("summary").click();
  check(await lui.getAttribute("data-chiave") === "mese_ok" && await lui.getByText(/^Questo mese è al 21%/).isVisible(), "033: scheda con i numeri importati da Lea, in terza persona");
  await ctx.close();
  // 6 mesi ma non 3 di fila: tappa Platino, fila in corso 1
  const lea = DB.partners.find(p => p.id === "lea"); lea.qualifica_iniziale_mese = mm(-11) + "-01";
  for(let k = -11; k <= -1; k++) numeriLea("lea", mm(k), k % 2 ? 10500 : 7000, k % 2 ? 21 : 18);
  numeriLea("lea", mm(0), 5000, 15, []);
  c = await consigliLea();
  check(await c.getAttribute("data-chiave") === "fila" && await c.getByText("Hai 6 mesi da Argento, ma non ancora 3 di fila").isVisible()
    && await c.getByText("Il mese scorso eri al 21%: questo mese è il secondo dei 3.").isVisible(), "6 mesi senza 3 di fila: questo mese è il secondo dei 3");
  check(await c.getByText("· 3 di fila ○ (1 su 3)").isVisible(), "riga fissa: 3 di fila non ancora");
  await ctx.close();
}

// 35. Da Platino in su: i mesi del Performance Year dai report (Smeraldo: linee al 21%; Zaffiro: mesi Zaffiro)
{
  const mm = n => { const d = new Date(oggiStr.slice(0, 7) + "-01T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
  const ora = oggiStr.slice(0, 7), set = `${Number(ora.slice(5)) >= 9 ? ora.slice(0, 4) : Number(ora.slice(0, 4)) - 1}-09`;
  const mesiPY = []; for(let k = 0; mm(-k) >= set; k++) mesiPY.unshift(mm(-k));
  const chiavePf = "d0".repeat(16);
  DB.partners.push({ id:"pf", nome:"Pino Fondatore", sponsor_id:"R", stato:"attivo", chiave:chiavePf, codice_invito:"PFPFPF", codice_amway:"7400001",
    qualifica_iniziale:"platino_fondatore", prossima_qualifica:"smeraldo", privacy_accettata_il:"2026-10-01T00:00:00Z",
    partenza_confermata_il:new Date().toISOString(), creato_il:new Date().toISOString() });
  for(const [id, nome, cod] of [["pf1", "Linea Prima", "7400002"], ["pf2", "Linea Seconda", "7400003"], ["pf3", "Linea Terza", "7400004"]])
    DB.partners.push({ id, nome, sponsor_id:"pf", stato:"gestito", gestore_id:"pf", codice_amway:cod, codice_invito:id.toUpperCase() + "XX", creato_il:new Date().toISOString() });
  const nPf = (chi, m, vpg, perc) => { DB.numeri = DB.numeri.filter(x => !(x.visto_da === "pf" && x.partner_id === chi && x.mese === m))
    .concat([{ visto_da:"pf", partner_id:chi, mese:m, vpg, percentuale:perc, linee:[] }]); };
  /* ogni mese del PY: io a 5.000 VPG; Prima sempre al 21%, Seconda al 21% solo nel primo mese, Terza mai */
  mesiPY.forEach((m, i) => { nPf("pf", m, 5000, 21); nPf("pf1", m, 10500, 21); nPf("pf2", m, i === 0 ? 10200 : 7000, i === 0 ? 21 : 18); nPf("pf3", m, 900, 9); });
  DB.numeri = DB.numeri.filter(x => !(x.visto_da === "pf" && x.partner_id === "pf" && x.mese === ora))
    .concat([{ visto_da:"pf", partner_id:"pf", mese:ora, vpg:5000, percentuale:21,
      linee:[{ codice:"7400002", vpg:10500 }, { codice:"7400003", vpg:7000 }, { codice:"7400004", vpg:900 }] }]);
  const apriPf = async () => { ({ ctx, page } = await apri({}, "#chiave=" + chiavePf)); await page.getByText("Ciao Pino").waitFor(); 
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]"); await tappaMese(page); };
  await apriPf();
  check(await page.getByText(`Prossima qualifica: Smeraldo · linee al 21% per almeno 6 mesi: 0 / 3`).isVisible(), "Io: Smeraldo, linee al 21% da 6 mesi");
  await page.click("button[role=tab][data-act=vista-obiettivo]");
  const pq = page.locator(".prossima-qualifica");
  check((await pq.locator(".req li", { hasText:"Linee al 21% per almeno 6 mesi" }).locator(".num").innerText()) === "0 / 3"
    && (await pq.locator(".req li", { hasText:"Report mappe importati da settembre" }).locator(".num").innerText()) === `${mesiPY.length} / ${mesiPY.length}`,
    "Obiettivo: Smeraldo 0 su 3 e i report del Performance Year");
  const riga = n => pq.locator(".linee-py tr", { hasText:n }).locator("td");
  check((await riga("Linea Prima").nth(1).innerText()) === String(mesiPY.length) && (await riga("Linea Prima").nth(2).innerText()) === "21%"
    && (await riga("Linea Seconda").nth(1).innerText()) === "1" && (await riga("Linea Terza").nth(1).innerText()) === "0", "le linee nel Performance Year: mesi al 21%");
  await page.click(".prossima-qualifica button[data-act=partenza]");
  check(await page.locator(".sheet .field span", { hasText:"La tua qualifica attuale" }).isVisible(), "l'etichetta: La tua qualifica attuale");
  await page.selectOption(".sheet select[name=prossima]", "zaffiro");
  await page.click(".sheet button.primary");
  await page.getByText("Punto di partenza aggiornato").waitFor();
  check((await page.locator(".prossima-qualifica .req li", { hasText:"Mesi Zaffiro" }).locator(".num").innerText()) === "1 / 6",
    "Zaffiro: solo il primo mese ha 2 linee al 21% (e 4.000 VP)");
  await ctx.close();
}

// 36. Più report insieme: due mesi chiusi (solo numeri) e il mese in corso dopo, con la sua anteprima
{
  const mm = n => { const d = new Date(oggiStr.slice(0, 7) + "-01T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
  DB.numeri = DB.numeri.filter(x => x.visto_da !== "lea");
  const riga = perc => { const r = persona(1, "1000000", "7300001", "PROVA, LEA", "120"); r[10] = "'10.500,00"; r[13] = `'${perc}%`; return r; };
  ({ ctx, page } = await apri({}, "#chiave=" + "c0".repeat(16)));
  await page.getByText("Ciao Lea").waitFor(); await apriTappa(page);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  if(!(await page.locator("input.file-amway").count())) await page.click("button[data-act=vista-gruppo]");
  check(await page.locator("input.file-amway").first().getAttribute("multiple") !== null, "si possono scegliere più file");
  await mettiFile(page, [
    { name:"mese-a.csv", mimeType:"text/csv", buffer:Buffer.from(creaCsv(mm(-3).replace("-", ""), [riga(21)])) },
    { name:"mese-b.csv", mimeType:"text/csv", buffer:Buffer.from(creaCsv(mm(-2).replace("-", ""), [riga(18)])) },
    { name:"ora.csv", mimeType:"text/csv", buffer:Buffer.from(creaCsv(mm(0).replace("-", ""), [riga(15)])) },
    { name:"sbagliato.csv", mimeType:"text/csv", buffer:Buffer.from("niente") }]);
  await page.locator(".sheet h2", { hasText:"importata" }).waitFor();
  check(await page.locator(".sheet .imp-numeri ul.imp li").count() === 2 && await page.getByText("sbagliato.csv:").isVisible(),
    "più file insieme: 2 mesi precedenti salvati come numeri, la mappa più recente importata, il file sbagliato segnalato con il nome");
  await sync(page);
  check(DB.numeri.filter(x => x.visto_da === "lea" && x.partner_id === "lea" && [mm(-3), mm(-2)].includes(x.mese)).length === 2, "salvati i numeri dei due mesi chiusi");
  check(DB.ultimoImport && DB.ultimoImport.p_io && !/\+39|@|esempio|Citta|Principale|gennaio|dicembre/i.test(JSON.stringify(DB.ultimoImport)),
    "privacy: anche dai mesi chiusi niente telefono, email, indirizzo né data di rinnovo");
  check((DB.numeri.filter(x => x.partner_id === "lea" && x.mese === mm(0)).pop() || {}).percentuale === 15, "e la mappa del mese più recente è importata subito");
  await ctx.close();
}

// 37. La cifra porta anche oltre Argento: sempre la qualifica senza "Fondatore", Oro mai
{
  const obiettivoDi = async cifra => {
    DB.obiettivi = (DB.obiettivi || []).filter(o => o.partner_id !== "R").concat([{ partner_id:"R", cifra_mese:cifra, entro:"2027-12-01", perche:"Per la famiglia" }]);
    ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
    await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
    await page.click("button[role=tab][data-act=vista-obiettivo]");
    const h = (await page.locator(".card", { hasText:"La tappa che vale la tua cifra" }).locator("h2").innerText()).trim();
    await ctx.close(); return h;
  };
  check(await obiettivoDi(8000) === "Smeraldo", "8.000 € al mese → Smeraldo (non Smeraldo Fondatore)");
  check(await obiettivoDi(2800) === "Platino", "2.800 € → Platino (Argento vale 2.500 senza incentivi Bronze)");
  check(await obiettivoDi(2400) === "Argento 21%", "2.400 € → Argento");
  check(await obiettivoDi(4500) === "Zaffiro", "4.500 € → Zaffiro (oltre Rubino 4.000)");
  check(await obiettivoDi(30000) === "Diamante", "oltre l'ultima cifra → Diamante, e oltre");
}

// 38. Una sola struttura: la data del file decide, chi è in attesa non importa
{
  /* 046: la data del file non decide più niente (decide il mese di competenza): i controlli sono nella sezione 51 */
  // chi è appena entrato (in attesa) non può importare
  ({ ctx, page } = await apri({}, invitoPer("R", "Quinto Prova", "7500001")));
  await page.getByText("Benvenuto in Growup").waitFor();
  await page.selectOption("select[name=qualifica]", "pin:3");
  await page.check("input[name=privacy]"); await page.click("form button.primary");
  await perche(page);
  await page.getByText("Ciao Quinto").waitFor(); await tappaMese(page);
  check(await page.locator(".avviso-attesa .stato-attesa").isVisible(), "Quinto: in attesa della mappa");
  await scegliFile(page, "quinto.csv", creaCsv(meseFile, [persona(1, "9", "7500001", "PROVA, QUINTO", "50,00")]));
  await page.locator(".sheet .errore").waitFor();
  check((await page.locator(".sheet .errore").innerText()).startsWith("Sei ancora in attesa della mappa"), "chi è in attesa non cambia la struttura degli altri");
  await ctx.close();
}

// 39. Le mie bozze (034, 063): anche più di una, con nome e cliente; la stima del mese; confermate vanno nello storico senza VP
{
  DB.listino = [{ codice:"9100001", nome:"Crema Prova", formato:"50 ml", categoria:"Bellezza", prezzo_cliente:52.9, prezzo_partner:41.3, vp:18.2, attivo:true },
    { codice:"9100002", nome:"Detersivo Prova", formato:"1 l", categoria:"Casa", prezzo_cliente:17.6, prezzo_partner:13.7, vp:6.1, attivo:true }];
  DB.ordiniMiei = []; DB.righeMie = [];
  const unOraFa = new Date(Date.now() - 3600000).toISOString();
  DB.numeri = DB.numeri.filter(x => !(x.partner_id === "R" && x.mese === oggiStr.slice(0, 7)))
    .concat([{ visto_da:"R", partner_id:"R", mese:oggiStr.slice(0, 7), vpp:300, vpg:5000, percentuale:15, linee:[], dati_al:unOraFa }]);
  DB.activities = DB.activities.filter(a => a.partner_id !== "R")
    .concat([{ id:"prima1", partner_id:"R", tipo:"ordine", quantita:1, vp:40, data:oggiStr, inserito_da:"R", inserito_il:new Date(Date.now() - 7200000).toISOString() }]);
  DB.mgoals = DB.mgoals.filter(x => x.partner_id !== "R").concat([{ partner_id:"R", mese:oggiStr.slice(0, 7) + "-01", obiettivo_vp:400 }]);
  DB.persone = (DB.persone || []).concat([{ id:"cl39", proprietario:"R", nome:"Clara Bozza", fase:"contattato", esito:"cliente", lasciati:[], creato_il:unOraFa }]);
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
  await alMese(page); const mese = page.locator(".cruscotto");
  const vpFatti = async () => (await mese.locator(".anello b.num").innerText()).trim();
  check(await vpFatti() === "300", "063: l'ordine scritto non si somma: 300 VP dalla mappa");
  check((await mese.locator(".mappa-riga > span").first().innerText()).trim() === "VP: mappa " + delGiornoIt(unOraFa), "063: la riga dice da quale mappa viene il numero");
  check(!(await page.locator("#bozza-ordine").count()) && !(await page.locator("#miei-ordini").count()), "bozze e storico non sono nella pagina Io");
  // «Le mie bozze»: l'elenco vuoto, «+ Nuova bozza»
  await apriOrdini(page, "apri-bozze");
  const elenco = page.locator(".sheet #le-mie-bozze");
  check(await elenco.getByText("Ancora nessuna bozza.").isVisible() && await elenco.locator("button[data-act=bozza-nuova]").isVisible(), "063: Le mie bozze: vuoto, con «+ Nuova bozza»");
  await elenco.locator("button[data-act=bozza-nuova]").click();
  const bozza = page.locator(".sheet #bozza-ordine");
  await bozza.waitFor();
  check(await bozza.getByText("Vuota").isVisible() && (await bozza.locator("h2").innerText()).startsWith("Bozza del ")
    && await bozza.getByText("La bozza la vedi solo tu.").isVisible() && !(await bozza.locator("button[data-act=mio-conferma]").count()), "063: la bozza nuova, vuota");
  await page.fill("#cerca-mio", "crema");
  await bozza.locator("button[data-act=mio-aggiungi]").first().click();
  await bozza.getByText("1 prodotto").waitFor();
  await bozza.locator("button[data-act=mio-piu]").click();
  await page.fill("#cerca-mio", "deters");
  check((await bozza.locator("#risultati-mio").innerText()).includes("6,10 VP · Partner 13,70 € · Pubblico 17,60 €"), "nei risultati: VP, prezzo Partner e prezzo al pubblico");
  await bozza.locator("button[data-act=mio-aggiungi]").first().click();
  await bozza.getByText("2 prodotti").waitFor();
  check((await bozza.locator(".righe-ordine li", { hasText:"Crema Prova" }).innerText()).includes("18,20 VP · Partner 41,30 € · Pubblico 52,90 €"), "per ogni prodotto VP, Partner e Pubblico");
  check((await bozza.locator(".tot-mio").innerText()).replace(/\s+/g, " ") === "42,50 VP · Partner 96,30 € · Pubblico 123,40 €", "il totale: VP, Partner e Pubblico");
  // la stima per la chiusura del mese: mappa + bozza, e l'obiettivo
  const stima = (await bozza.locator(".stima-bozza").innerText()).replace(/\s+/g, " ");
  check(stima.includes("Con questa bozza arriveresti a 342,5 VP") && stima.includes("300 VP della mappa " + delGiornoIt(unOraFa) + " + 42,50 VP della bozza")
    && stima.includes("ti mancherebbero 57,5 VP") && stima.includes("stima: non conta finché non arriva la mappa"), "063: la stima: mappa + bozza, quanto manca all'obiettivo (" + stima + ")");
  // il nome della bozza
  await page.fill("#bozza-nome", "Fine mese"); await page.press("#bozza-nome", "Tab");
  await page.getByText("Nome della bozza salvato").waitFor();
  check((await bozza.locator("h2").innerText()).trim() === "Fine mese", "063: la bozza ha il suo nome");
  await page.locator(".sheet-box").screenshot({ path: S + "/e2e/39-bozza-ordine.png" });
  // una seconda bozza, per un cliente: arriva all'obiettivo
  await page.click(".sheet #bozza-ordine button[data-act=apri-bozze]");
  await page.click(".sheet #le-mie-bozze button[data-act=bozza-nuova]");
  await bozza.waitFor();
  await page.selectOption("#bozza-cliente", "cl39");
  await page.getByText("Cliente della bozza salvato").waitFor();
  await page.fill("#cerca-mio", "crema");
  await bozza.locator("button[data-act=mio-aggiungi]").first().click();
  await bozza.getByText("1 prodotto").waitFor();
  for(let i = 0; i < 5; i++){ await bozza.locator("button[data-act=mio-piu]").click(); await page.waitForTimeout(100); }
  await bozza.getByText(/^6$/).first().waitFor();
  check((await bozza.locator(".stima-bozza").innerText()).includes("obiettivo del mese raggiunto ✓"), "063: con la bozza si arriverebbe all'obiettivo: ✓");
  await page.click(".sheet #bozza-ordine button[data-act=apri-bozze]");
  const voci = await page.locator(".sheet .elenco-bozze li").allInnerTexts();
  check(voci.length === 2 && voci.some(t => t.includes("Fine mese") && t.includes("2 prodotti · 42,50 VP · Partner 96,30 €"))
    && voci.some(t => t.includes("Clara Bozza") && t.includes("1 prodotto · 109,20 VP")), "063: Le mie bozze: due bozze, con nome, cliente, VP e prezzo (" + voci.join(" | ") + ")");
  await page.locator(".sheet-box").screenshot({ path: S + "/e2e/39-le-mie-bozze.png" });
  await page.click(".sheet #le-mie-bozze button[data-act=ordini]");
  check((await page.locator(".sheet .scelta-ordini", { hasText:"Le mie bozze" }).innerText()).includes("2 bozze"), "il foglio Ordini dice quante bozze ci sono");
  await sync(page);
  check(DB.ordiniMiei.length === 2 && DB.ordiniMiei.every(o => o.stato === "bozza") && DB.ordiniMiei.some(o => o.nome === "Fine mese")
    && DB.ordiniMiei.some(o => o.persona_id === "cl39") && DB.righeMie.length === 3, "063: le due bozze sono salvate nel database");
  check(!DB.activities.some(a => a.partner_id === "R" && a.id !== "prima1"), "063: le bozze non scrivono VP");
  await ctx.close();
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
  await apriOrdini(page, "apri-bozze");
  check(await page.locator(".sheet .elenco-bozze li").count() === 2, "riaprendo l'app le bozze ci sono ancora");
  // confermo «Fine mese» con una data del mese scorso: nessun limite di mese chiuso, va nello storico senza VP
  await page.locator(".sheet .elenco-bozze button[data-act=bozza-apri]", { hasText:"Fine mese" }).click();
  await page.click("#bozza-ordine button[data-act=mio-conferma]");
  await page.locator(".sheet").getByText("Confermi l'ordine?").waitFor();
  check((await page.locator("#testo-conferma-mio").innerText()).includes("Non cambia i VP del mese: arrivano con la mappa Amway")
    && !(await page.locator(".sheet input[name=data]").getAttribute("min")), "063: conferma: non cambia i VP, nessun limite di mese chiuso sulla data");
  await page.click(".sheet button[data-act=bozza-apri]");
  check((await page.locator(".sheet #bozza-ordine h2").innerText()).trim() === "Fine mese", "conferma, Indietro: si torna alla bozza");
  await page.click("#bozza-ordine button[data-act=mio-conferma]");
  const dataPrec = mesePrec + "-15";
  await page.fill(".sheet input[name=data]", dataPrec);
  await page.click(".sheet button.primary");
  await page.getByText("Ordine confermato: è nello storico").waitFor();
  const storico = page.locator(".sheet #miei-ordini");
  check(await storico.isVisible() && (await storico.innerText()).includes("Fine mese") && (await storico.innerText()).includes("42,50 VP"), "063: l'ordine confermato è nello storico, con il nome e la data");
  await alMese(page); const mese2 = page.locator(".cruscotto");
  check((await mese2.locator(".anello b.num").innerText()).startsWith("300"), "063: dopo la conferma i VP restano quelli della mappa (300)");
  // confermo la bozza di Clara: entra anche nella sua scheda
  await page.click(".sheet #miei-ordini button[data-act=ordini]");
  await page.click(".sheet button[data-act=apri-bozze]");
  await page.locator(".sheet .elenco-bozze button[data-act=bozza-apri]", { hasText:"Clara Bozza" }).click();
  await page.click("#bozza-ordine button[data-act=mio-conferma]");
  check((await page.locator("#testo-conferma-mio").innerText()).includes("Entra anche nella scheda di Clara Bozza"), "063: la conferma dice che entra nella scheda del cliente");
  await page.click(".sheet button.primary");
  await page.getByText("Ordine confermato: nello storico e nella scheda di Clara").waitFor();
  await sync(page);
  const ocClara = DB.ordiniMiei.find(o => o.persona_id === "cl39");
  check(ocClara && ocClara.stato === "confermato" && ocClara.ordine_cliente_id && DB.ordini.some(o => o.id === ocClara.ordine_cliente_id && o.persona_id === "cl39" && o.modo === "io")
    && DB.righe.filter(r => r.ordine_id === ocClara.ordine_cliente_id).length === 1, "063: con un cliente, l'ordine è anche nella sua scheda, con i prodotti");
  check(DB.ordiniMiei.find(o => o.nome === "Fine mese").data === dataPrec && !DB.activities.some(a => a.partner_id === "R" && a.id !== "prima1"),
    "063: confermato con la sua data, nessun VP nel mese");
  check((await storico.innerText()).includes("Clara Bozza"), "nello storico si vede il cliente");
  await storico.locator("button[data-act=mio-apri]").first().click();
  check((await storico.innerText()).includes("× Crema Prova"), "toccando l'ordine si vedono i prodotti");
  await page.locator(".sheet-box").screenshot({ path: S + "/e2e/39-miei-ordini.png" });
  // Rifai: una bozza nuova con gli stessi prodotti
  await storico.locator("li", { hasText:"Fine mese" }).locator("button[data-act=mio-rifai]").click();
  await page.getByText("Nuova bozza con gli stessi prodotti").waitFor();
  check(await page.locator("#bozza-ordine").getByText("2 prodotti").isVisible()
    && (await page.locator("#bozza-ordine .tot-mio").innerText()).startsWith("42,50"), "Rifai: una bozza nuova con gli stessi prodotti e quantità");
  await page.click("#bozza-ordine button[data-act=mio-svuota]");
  await page.getByText("Bozza tolta").waitFor();
  check(await page.locator(".sheet #le-mie-bozze").getByText("Ancora nessuna bozza.").isVisible(), "063: tolta la bozza, si torna all'elenco");
  // togli l'ordine di Clara: anche dalla sua scheda
  await page.click(".sheet #le-mie-bozze button[data-act=ordini]");
  await page.click(".sheet button[data-act=apri-miei]");
  await storico.locator("li", { hasText:"Clara Bozza" }).locator("button[data-act=mio-togli]").click();
  await page.locator(".sheet h2", { hasText:"Togli l'ordine del" }).waitFor();
  check((await page.locator(".sheet").innerText()).includes("Lo togli anche dalla scheda di Clara Bozza"), "063: togli: anche dalla scheda del cliente");
  await page.click(".sheet [data-act=apri-miei]");
  check(await page.locator("#miei-ordini button[data-act=mio-togli]").count() === 2, "Indietro: l'ordine resta");
  await storico.locator("li", { hasText:"Clara Bozza" }).locator("button[data-act=mio-togli]").click();
  await page.click(".sheet [data-act=mio-togli-ok]");
  await page.getByText("Ordine tolto").waitFor();
  await sync(page);
  check(!DB.ordini.some(o => o.id === ocClara.ordine_cliente_id) && !DB.ordiniMiei.some(o => o.id === ocClara.id), "063: tolto dallo storico e dalla scheda del cliente");
  await storico.locator("button[data-act=mio-togli]").click();
  await page.click(".sheet [data-act=mio-togli-ok]");
  await page.getByText("Ordine tolto").waitFor();
  await alMese(page); check(await page.locator("#miei-ordini").getByText("Ancora nessun ordine confermato").isVisible()
    && (await page.locator(".cruscotto .anello b.num").innerText()).startsWith("300"),
    "ordini tolti: via dallo storico, i VP restano quelli della mappa");
  await sync(page);
  check(!DB.ordiniMiei.length && !DB.righeMie.length, "nel database: via gli ordini e i prodotti");
  await ctx.close();
  DB.persone = DB.persone.filter(x => x.id !== "cl39");
}

// 40. La barra oltre l'obiettivo e la qualifica dello storico dall'anno fiscale
{
  const R = DB.partners.find(p => p.id === "R"), primaQ = R.qualifica_iniziale;
  R.qualifica_iniziale = "platino_fondatore";
  const numeroR = vpg => { DB.numeri = DB.numeri.filter(x => !(x.partner_id === "R" && x.mese === oggiStr.slice(0, 7)))
    .concat([{ visto_da:"R", partner_id:"R", mese:oggiStr.slice(0, 7), vpp:400, vpg, percentuale:21, linee:[], dati_al:new Date(Date.now() - 3600000).toISOString() }]); };
  numeroR(12000);
  DB.activities = DB.activities.filter(a => a.partner_id !== "R")
    .concat([{ id:"dopo40", partner_id:"R", tipo:"ordine", quantita:1, vp:300, data:oggiStr, inserito_da:"R", inserito_il:new Date().toISOString() }]);
  const storicoR = async () => {
    ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
    await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
    await apriMese(page); await page.click(".card button[data-act=storico]");
    await page.locator(".sheet .storico li").first().waitFor();
    return (await page.locator(".sheet .storico li").first().innerText()).replace(/\s+/g, " ");
  };
  let t = await storicoR();
  check(!/Diamante|Fondatore/.test(t), "storico: niente più Diamante Fondatore inventato (" + t + ")");
  await page.click(".sheet [data-act=chiudi]");
  /* (5 dicembre 2026) i VP del mese sono nell'anello di «Il mio mese»: oltre l'obiettivo l'anello è pieno */
  await alMese(page); const parti = await page.locator(".cruscotto .anello circle.pieno").evaluateAll(l => l.map(c => { const [a, b] = c.getAttribute("stroke-dasharray").split(" ").map(Number); return Math.round(a / b * 100); }));
  check(parti.length === 1 && parti[0] === 100 && (await page.locator(".cruscotto .anello b.num").innerText()).startsWith("400"),
    "063: oltre l'obiettivo la barra è piena con i soli VP della mappa (400), l'ordine scritto non conta (" + parti.join(" + ") + ")");
  await ctx.close();
  numeroR(21000);
  t = await storicoR();
  check(t.includes("Qualifica: Rubino"), "storico: un mese Rubino nell'anno fiscale (da Platino) → Rubino (" + t + ")");
  await ctx.close();
  R.qualifica_iniziale = primaQ;
}

// 41. La Guida per l'azione (035): pulsanti in cima a Io, piano, Stabilità Cum Laude 21, passi e abitudini
{
  const ora = new Date().toISOString();
  DB.guidaFatti = []; DB.guidaObiettivi = []; DB.numeriCl21 = [];
  /* per la Stabilità: R parte senza mesi chiusi (si rimettono alla fine) */
  const numeriR = DB.numeri || [];
  DB.numeri = numeriR.filter(x => !(x.partner_id === "R" && x.mese < ora.slice(0, 7)));
  DB.partners.push({ id:"g41a", nome:"Entrato Col Link", sponsor_id:"R", stato:"attivo", codice_invito:"G41AAA", codice_amway:"8800001",
    invitato_da:"R", invitato_il:ora, confermato_il:ora, creato_il:ora });
  DB.partners.push({ id:"g41b", nome:"Nuovo Nella Mappa", sponsor_id:"R", stato:"gestito", gestore_id:"R", codice_invito:"G41BBB", codice_amway:"8800002",
    in_mappa_dal:ora, data_iscrizione:ora.slice(0, 10), creato_il:ora });
  /* 056: conta la data di ingresso della mappa; chi è entrato con il link e non è in nessuna mappa no */
  DB.partners.find(p => p.id === "g41a").data_iscrizione = ora.slice(0, 10);
  DB.numeri.push({ visto_da:"R", partner_id:"g41b", mese:ora.slice(0, 7), vpp:0, vpg:0, percentuale:0, linee:[], nascoste:false, dati_al:ora });
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
  check(await page.locator(".sezioni-io button[data-sez=giorno]").getAttribute("aria-pressed") === "true", "Io: si apre su «Il mio giorno»");
  check(await page.locator(".guida-stabilita").count() === 0, "la Verifica non è nella pagina di tutti i giorni");
  check((await page.locator(".sezioni-io button[data-sez=guida]").innerText()).trim() === "Il mio mese" && (await page.locator(".sezioni-io button[data-sez=giorno]").innerText()).trim() === "Oggi",
    "scheda Oggi semplice, punto 2: le linguette sono «Oggi» e «Il mio mese»");
  await page.click(".sezioni-io button[data-sez=guida]");
  await page.locator(".guida-stabilita").waitFor();
  check(await page.locator(".cruscotto").count() === 1 && !(await page.locator(".per-iniziare, .oggi-lista, .oggi-strategia").count()), "«Il mio mese»: i numeri e la Stabilità, niente della scheda Oggi");
  check(await page.locator(".guida-piano, .guida-passi").count() === 0 && !(await page.locator("#app").innerText()).includes("Cosa fare adesso"),
    "consegna 3: tolti «Il tuo piano» e «Cosa fare adesso»");
  check(await page.locator("#app button[data-act=seguimi-attivo], #app button[data-act=seguimi-condividi]").count() === 0, "consegna 3: Seguimi e Condividi non sono più nella Verifica");
  check(await page.locator(".analisi-link[data-act=apri-analisi]").isVisible(), "consegna 3: «La mia analisi» in fondo alla Verifica");
  /* Stabilità: si parte sempre dal mese in corso; i mesi prima con le frecce accanto al mese */
  const stab = page.locator(".guida-stabilita");
  const MESI_T = ["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
  const meseT = (k, maiusc) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + k);
    const n = MESI_T[d.getMonth()]; return { m:d.toISOString().slice(0, 7), nome:(maiusc ? n[0].toUpperCase() + n.slice(1) : n) + " " + d.getFullYear() }; };
  const tuoDi = async (loc, k) => (await loc.locator(`li[data-k=${k}] .tuo`).innerText()).replace(/^tu\s*/, "").trim();
  check((await stab.locator(".eyebrow").first().textContent()).trim() === "Stabilità della tua rete · tabella CL21", "Stabilità: il titolo");
  await stab.locator("button[data-act=aiuto][data-k=stabilita]").click();
  check((await stab.innerText()).includes("La percentuale la raggiungi con il fatturato"), "Stabilità: nel «?» dice che la percentuale viene dal fatturato");
  check((await stab.innerText()).includes("Si parte dal mese in corso") && (await stab.innerText()).includes("La mia analisi"), "Stabilità: nel «?» il mese in corso, le frecce e il riepilogo in «La mia analisi»");
  await stab.locator("button[data-act=aiuto][data-k=stabilita]").click();
  check(await stab.locator(".stab-legenda span").count() === 3, "Stabilità: la legenda (sostenuto, da rinforzare, il tuo livello)");
  const attesi = DB.partners.filter(p => p.invitato_da === "R" && String(p.invitato_il || "").slice(0, 7) === ora.slice(0, 7)).length;
  check(attesi >= 1 && (await stab.locator(".stab-personali").innerText()).replace(/\s+/g, " ").includes("I tuoi nuovi iscritti · " + meseT(0, false).nome.split(" ")[0] + " entrati con il tuo link " + attesi),
    "Stabilità: i miei nuovi iscritti (entrati con il mio link), a parte sopra la tabella");
  check(await stab.locator(".celle.livelli .cella").count() === 7 && await stab.locator("ul.stabilita li").count() === 5
    && await stab.locator("ul.stabilita li .cella").count() === 35, "Stabilità: 7 livelli e 5 righe con le 7 caselle di riferimento");
  check(!(await stab.innerText()).includes("Ne manca"), "Stabilità: nessuna frase «Ne manca…»");
  check((await stab.locator(".stab-mese b").innerText()).trim() === meseT(0, true).nome + " · mese in corso", "Stabilità: il mese in corso, scritto in evidenza");
  check(await stab.locator("button.freccia-mese[data-d='1']").isDisabled() && await stab.locator("button.freccia-mese[data-d='-1']").isEnabled(),
    "Stabilità: nel mese in corso la freccia avanti è spenta, quella indietro no");
  check(await tuoDi(stab, "nuovi_gruppo") === "1", "Stabilità: i nuovi nel gruppo dagli import (mese in corso)");
  check(await stab.locator("ul.stabilita small", { hasText:"questo mese finora" }).count() === 0 && await stab.locator(".stab-avviso").count() === 0,
    "Stabilità: niente più «questo mese finora» né avvisi");
  check((await stab.locator("li[data-k=app_cl21]").innerText()).includes("da inserire") && await stab.locator("li[data-k=app_cl21] .cella.att").count() === 0
    && await stab.locator(".stab-lavoro p", { hasText:"CumLaude21" }).count() === 0, "Stabilità: un numero non ancora scritto resta neutro, «da inserire», fuori da «Per sostenere»");
  await stab.locator("button[data-act=guida-cl21]").first().click();
  await page.locator(".sheet h2", { hasText:"I tuoi numeri Cum Laude 21" }).waitFor();
  await page.fill(".sheet input[name=app_cl21]", "9"); await page.fill(".sheet input[name=training_day]", "10"); await page.fill(".sheet input[name=convention]", "40");
  await page.click(".sheet button.primary");
  await page.getByText("Numeri salvati").waitFor();
  check(await tuoDi(stab, "convention") === "40", "Stabilità: il numero scritto a mano compare nella sua riga");
  check((await stab.locator("li[data-k=training_day]").innerText()).includes("ultimo evento"), "Stabilità: per il Training Day vale l'ultimo evento");
  await sync(page); await ctx.close();
  /* con la mappa del mese scorso (al 9%): si parte comunque dal mese in corso, con la freccia si va al mese scorso */
  const prec = meseT(-1, true), prec2 = meseT(-2, false);
  DB.numeri = numeriR.filter(x => !(x.partner_id === "R" && x.mese < ora.slice(0, 7))).concat(DB.numeri.filter(n => n.partner_id === "g41b"))
    .concat([{ visto_da:"R", partner_id:"R", mese:prec.m, vpp:300, vpg:4000, percentuale:9, linee:[], nascoste:false, dati_al:prec.m + "-28T10:00:00Z" }]);
  const aGuida = async () => { ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
    await page.getByText("Ciao Stefano e Alessia").waitFor(); await page.click(".sezioni-io button[data-sez=guida]"); await page.locator(".guida-stabilita").waitFor(); };
  await aGuida();
  const stab2 = page.locator(".guida-stabilita");
  check((await stab2.locator(".stab-mese b").innerText()).trim() === meseT(0, true).nome + " · mese in corso", "Stabilità: anche con un mese chiuso si parte dal mese in corso");
  check(await tuoDi(stab2, "nuovi_gruppo") === "1", "Stabilità: nel mese in corso i nuovi di questo mese");
  await stab2.locator("button.freccia-mese[data-d='-1']").click();
  await stab2.locator(".stab-mese b", { hasText:prec.nome }).waitFor();
  check((await stab2.locator(".stab-mese b").innerText()).trim() === prec.nome + " · dalla mappa", "Stabilità: con la freccia il mese scorso, dalla mappa");
  check(await stab2.locator("button.freccia-mese[data-d='1']").isEnabled(), "Stabilità: nel mese scorso si può tornare avanti");
  check((await stab2.locator(".stab-personali").innerText()).replace(/\s+/g, " ").includes("I tuoi nuovi iscritti · " + prec.nome.split(" ")[0].toLowerCase()),
    "Stabilità: i nuovi iscritti dicono a quale mese si riferiscono");
  const dati = (await stab2.locator(".stab-dati").innerText()).replace(/\s+/g, " ");
  check(dati.includes("Livello raggiunto 9%") && dati.includes("La tua rete reale in costruzione") && dati.includes("sostiene il livello? non ancora"),
    "Stabilità: livello raggiunto dal fatturato e rete reale (" + dati + ")");
  const classi = async k => stab2.locator(`li[data-k=${k}] .cella`).evaluateAll(l => l.map(e => e.className.replace("cella", "").trim()));
  const cn = await classi("nuovi_gruppo"), cc = await classi("convention");
  check(cn.slice(0, 3).every(x => x.startsWith("att")) && cn.slice(3).every(x => x === "") && cn[2].includes("liv"),
    "Stabilità: ambra fino al livello raggiunto se non sostenuto, neutro sopra, bordo sul livello raggiunto (" + cn.join("|") + ")");
  check(cc.slice(0, 3).every(x => x.startsWith("ok")) && cc.slice(3).every(x => x === "sopra"),
    "Stabilità: verde dove la rete sostiene; sopra il livello raggiunto neutro con la spunta se il numero c'è (" + cc.join("|") + ")");
  const testi = async k => stab2.locator(`li[data-k=${k}] .cella`).allInnerTexts();
  check((await testi("convention")).every(x => x.includes("✓")) && (await testi("nuovi_gruppo")).slice(0, 3).every(x => x.includes("!"))
    && !(await testi("nuovi_gruppo")).slice(3).some(x => /[✓!]/.test(x)), "Stabilità: ✓ nelle caselle verdi, ! in quelle ambra");
  check(await tuoDi(stab2, "nuovi_gruppo") === "0", "Stabilità: nel mese scorso i nuovi di quel mese");
  check(await stab2.locator("li[data-k=training_day] small", { hasText:"il numero di oggi" }).count() === 1 && await stab2.locator("li[data-k=nuovi_gruppo] small", { hasText:"il numero di oggi" }).count() === 0,
    "Stabilità: nei mesi prima i numeri scritti a mano dicono che sono quelli di oggi");
  check((await stab2.locator(".stab-lavoro .eyebrow").textContent()).trim() === "Per sostenere il 9%", "Per sostenere il 9%: il titolo dice il livello");
  const lav = (await stab2.locator(".stab-lavoro p").allInnerTexts()).map(x => x.replace(/\s+/g, " "));
  check(lav.length === 2 && lav[0] === "Nuovi iscritti nel gruppo del mese: hai 0, ne servono 5"
    && lav[1] === "Codici che fatturano più di 200 VP: hai 1, ne servono 5", "Per sostenere: le righe da rinforzare, in ordine (" + lav.join(" / ") + ")");
  await page.screenshot({ path: S + "/e2e/41-stabilita-mese-scorso.png", fullPage:false });
  await stab2.locator("button.freccia-mese[data-d='1']").click();
  await stab2.locator(".stab-mese b", { hasText:"mese in corso" }).waitFor();
  check(await stab2.locator("button.freccia-mese[data-d='1']").isDisabled(), "Stabilità: con la freccia avanti si torna al mese in corso");
  await sync(page); await ctx.close();
  /* la mappa del mese appena chiuso non c'è ancora: quel mese lo dice, quello prima viene dalla mappa */
  DB.numeri = DB.numeri.filter(x => !(x.partner_id === "R" && x.mese === prec.m))
    .concat([{ visto_da:"R", partner_id:"R", mese:prec2.m, vpp:300, vpg:4000, percentuale:9, linee:[], nascoste:false, dati_al:prec2.m + "-28T10:00:00Z" }]);
  await aGuida();
  { const sm = page.locator(".guida-stabilita .stab-mese");
    await sm.locator("button[data-d='-1']").click(); await sm.locator("b", { hasText:prec.nome }).waitFor();
    check((await sm.locator("b").innerText()).trim() === prec.nome + " · senza mappa importata", "Stabilità: un mese senza mappa lo dice");
    await sm.locator("button[data-d='-1']").click(); await sm.locator("b", { hasText:meseT(-2, true).nome }).waitFor();
    check((await sm.locator("b").innerText()).trim() === meseT(-2, true).nome + " · dalla mappa"
      && (await page.locator(".guida-stabilita .stab-dati").innerText()).replace(/\s+/g, " ").includes("Livello raggiunto 9%"), "Stabilità: due mesi fa, dalla mappa, al 9%");
    for(let i = 0; i < 12; i++){ if(await sm.locator("button[data-d='-1']").isDisabled()) break; await sm.locator("button[data-d='-1']").click(); }
    check(await sm.locator("button[data-d='-1']").isDisabled() && (await sm.locator("b").innerText()).includes(meseT(-12, true).nome),
      "Stabilità: si va indietro fino a 12 mesi");
    await sm.locator("button[data-d='1']").click(); }
  // abitudini: spunto oggi la formazione e cambio l'obiettivo
  const oggiG = new Date().toISOString().slice(0, 10);
  await page.locator(`.guida-abitudini [data-k=formazione] button[data-giorno="${oggiG}"]`).click();
  await page.locator(`.guida-abitudini [data-k=formazione] button[data-giorno="${oggiG}"][aria-pressed=true]`).waitFor();
  await page.click(".guida-abitudini button[data-act=guida-obiettivo][data-k=formazione]");
  await page.fill(".sheet input[name=n]", "3"); await page.click(".sheet button.primary");
  await page.getByText("Obiettivo salvato").waitFor();
  check((await page.locator(".guida-abitudini [data-k=formazione] .spread").innerText()).replace(/\s+/g, " ").includes("1 / 3 giorni"), "abitudini: 1 giorno su 3, obiettivo scelto da me");
  check((await page.locator(".guida-abitudini").innerText()).includes("Risentire chi ha visto il piano"), "follow-up con la spiegazione");
  check(await page.locator(".guida-abitudini .abitudine .bar[role=progressbar]").count() === 3 && await page.locator(".guida-abitudini .bar.lista").count() === 1,
    "abitudini in «Il mio mese»: una barra per ognuna (contatti e piani sono nei numeri della settimana), pesca per quelle dalla Lista");
  check(await page.locator(`.guida-abitudini [data-k=sponsor] button.adesso[data-giorno="${oggiG}"]`).count() === 1, "abitudini: oggi segnato nei cerchi dei giorni");
  check(await page.evaluate(() => { const b = [...document.querySelectorAll(".guida-abitudini [data-k=sponsor] .giorni-guida button")].map(x => x.getBoundingClientRect().top);
    return Math.max(...b) - Math.min(...b) < 1; }), "abitudini: i cerchi dei giorni sono tutti alla stessa altezza, anche oggi");
  await page.screenshot({ path: S + "/e2e/41-guida.png", fullPage:true });
  await sync(page);
  check(DB.guidaFatti.length === 1 && DB.guidaObiettivi.some(x => x.chiave === "formazione" && x.a_settimana === 3)
    && DB.numeriCl21.some(x => x.convention === 40), "nel database: spunta, obiettivo e numeri scritti");
  await page.click(".sezioni-io button[data-sez=giorno]");
  await page.locator(".sezioni-io button[data-sez=giorno][aria-pressed=true]").waitFor(); check(!(await page.locator(".guida-stabilita").count()), "si torna alla scheda Oggi");
  await ctx.close();
  DB.partners = DB.partners.filter(p => !["g41a", "g41b"].includes(p.id));
  /* senza nessuna mappa: i codici oltre 200 VP non si contano */
  DB.numeri = [];
  await aGuida();
  const r200 = (await page.locator(".guida-stabilita li[data-k=oltre_200]").innerText()).replace(/\s+/g, " ");
  check(r200.includes("disponibile dopo l'import della mappa") && (await page.locator(".guida-stabilita li[data-k=oltre_200] .cella.att, .guida-stabilita li[data-k=oltre_200] .cella.ok").count()) === 0,
    "Stabilità: senza mappa i codici oltre 200 VP sono «disponibile dopo l'import della mappa», non 0");
  check(await page.locator(".guida-stabilita .stab-lavoro p", { hasText:"200 VP" }).count() === 0, "Per sostenere: senza mappa niente codici oltre 200 VP");
  await ctx.close();
  DB.numeri = numeriR;
}

// 42. Seguimi giorno per giorno (036): «Oggi per te» e i numeri all'upline solo se il partner lo sceglie
{
  const ora = new Date().toISOString(), oggiG = ora.slice(0, 10);
  DB.seguimi = []; DB.seguimiGiorni = []; DB.guidaFatti = [];
  DB.persone = (DB.persone || []).filter(x => x.proprietario !== "R").concat(["Marta Esempio", "Luca Esempio", "Sara Esempio", "Dario Esempio"]
    .map((nome, i) => ({ id:"s42" + i, proprietario:"R", nome, fase:"lista", esito:null, creato_il:"2026-01-0" + (i + 1) + "T10:00:00Z" })));
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
  check(await page.locator(".lista-oggi .oggi-riga .pill", { hasText:"Contatto" }).count() === 0, "Seguimi spento: niente contatti del Seguimi nella lista di oggi");
  await page.click("button[data-act=vista-profilo]");
  check(await page.locator(".guida-seguimi button[data-act=seguimi-attivo]").isVisible(), "consegna 3: Seguimi giorno per giorno sta nel Profilo");
  await page.click("button[data-act=seguimi-attivo]");
  await page.getByText("Seguimi attivo").waitFor();
  check(await page.locator("button[data-act=seguimi-condividi]").getAttribute("aria-checked") === "false", "condividere con l'upline è spento di base");
  await page.click("button[data-act=seguimi-condividi]");
  await page.getByText("Il tuo sponsor e la tua upline vedono i tuoi dati (mai i nomi)").waitFor();
  await page.click("button[data-act=vista-io]");
  const listaOggi = page.locator(".lista-oggi");
  await listaOggi.waitFor(); await tutteOggi(page);
  const righeC = listaOggi.locator(".oggi-riga", { has:page.locator(".pill", { hasText:"Contatto" }) });
  const contatti = await righeC.count();
  check(contatti >= 1 && contatti <= 3, "lista di oggi con il Seguimi: da 1 a 3 contatti dalla Lista (" + contatti + ")");
  check((await righeC.first().innerText()).includes("Marta Esempio"), "i contatti sono i primi «In lista»");
  await listaOggi.locator(".oggi-abitudini button[data-act=guida-spunta][data-k=formazione]").click();
  await page.waitForFunction(() => !document.querySelector(".oggi-abitudini button[data-k=formazione]"));
  check(await listaOggi.locator(".oggi-abitudini button[data-k=formazione]").count() === 0, "spuntata la formazione, la riga delle abitudini la toglie per oggi");
  await page.screenshot({ path: S + "/e2e/42-oggi-per-te.png" });
  await new Promise(r => setTimeout(r, 500));
  await sync(page);
  const g = (DB.seguimiGiorni || []).find(x => x.partner_id === "R" && x.giorno === oggiG);
  check(g && g.fatte === 1 && g.proposte >= 2 && DB.seguimi.some(x => x.partner_id === "R" && x.attivo && x.condividi), "nel database: azioni di oggi, fatte e scelta di condividere");
  await ctx.close();
  // l'upline: vede i numeri solo se il partner condivide
  DB.partners.push({ id:"s42p", nome:"Partner Seguito", sponsor_id:"R", stato:"attivo", codice_invito:"S42PPP", codice_amway:"8900001", confermato_il:ora, creato_il:ora });
  DB.seguimiGiorni.push({ partner_id:"s42p", giorno:oggiG, azioni:[], proposte:6, fatte:4, per_tipo:{ contatti:2, crescita:1, clienti:1 } });
  DB.seguimi.push({ partner_id:"s42p", attivo:true, condividi:false });
  const schedaSeguito = async () => {
    ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
    await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
    await page.click("button[data-act=vista-gruppo]");
    await page.locator(".albero.struttura li", { hasText:"Partner Seguito" }).locator("button[data-act=apri-scheda]").click();
    await page.getByText("Questo mese e il mese prima").waitFor();
    await new Promise(r => setTimeout(r, 300));
    const n = await page.locator(".seguimi-scheda").count(), t = n ? await page.locator(".seguimi-scheda").innerText() : "";
    await ctx.close(); return t;
  };
  check(await schedaSeguito() === "", "senza condividere l'upline non vede niente del Seguimi");
  DB.seguimi.find(x => x.partner_id === "s42p").condividi = true;
  const t = await schedaSeguito();
  check(/si fa seguire giorno per giorno/i.test(t) && t.includes("4/6") && !t.includes("Esempio"), "condividendo, l'upline vede solo i numeri (4/6)");
  DB.partners = DB.partners.filter(p => p.id !== "s42p");
}

// 43. Usabilità: indietro con il dito da un collegamento, barra fissa in alto, spunte delle settimane prima
{
  ({ ctx, page } = await apri({ hasTouch:true, isMobile:true }, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
  const dito = (x1, x2) => page.evaluate(([x1, x2]) => {
    const el = document.querySelector("#app");
    const tocca = (tipo, x) => { const t = new Touch({ identifier:1, target:el, clientX:x, clientY:400 });
      el.dispatchEvent(new TouchEvent(tipo, { bubbles:true, cancelable:true, touches: tipo === "touchend" ? [] : [t], changedTouches:[t] })); };
    tocca("touchstart", x1); tocca("touchend", x2);
  }, [x1, x2]);
  // barra fissa: le pagine e i pulsanti della sezione restano visibili scorrendo
  check(await page.locator(".barra-fissa .schede").count() === 1 && await page.locator(".barra-fissa .sezioni-io").count() === 1, "barra in alto: pagine e pulsanti della sezione insieme");
  await page.screenshot({ path: S + "/e2e/43-barra-alto.png" });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await new Promise(r => setTimeout(r, 200));
  const alto = await page.locator(".barra-fissa").evaluate(b => b.getBoundingClientRect().top);
  check(alto >= -1 && alto < 40, "scorrendo in basso la barra resta in alto (" + Math.round(alto) + ")");
  await page.screenshot({ path: S + "/e2e/43-barra-scorsa.png" });
  check(await page.locator(".testata h1").evaluate(h => h.getBoundingClientRect().bottom < 0), "il titolo con il nome scorre via");
  // dalla Verifica alla mia analisi con un collegamento, e indietro con il dito
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.click(".sezioni-io button[data-sez=guida]");
  await page.locator(".analisi-link").click();
  await page.locator(".testata h1", { hasText:"La mia analisi" }).waitFor();
  await dito(60, 320);
  await page.locator(".guida-stabilita").waitFor();
  check(await page.locator(".sezioni-io button[data-sez=guida]").getAttribute("aria-pressed") === "true", "indietro con il dito: torna alla Verifica da cui si era partiti");
  // con le pagine principali il dito scorre come prima
  await dito(320, 60);
  await page.locator(".schede button.on", { hasText:"Persone" }).waitFor(); check(true, "dalle pagine principali il dito scorre tra le pagine");
  await page.click(".schede button[data-act=vista-io]");
  // spunte della settimana prima
  await page.click(".sezioni-io button[data-sez=guida]");
  await page.click(".guida-abitudini button[data-act=guida-sett][data-d='-1']");
  const ieriSett = await page.locator(".guida-abitudini [data-k=formazione] button[data-act=guida-spunta]").first().getAttribute("data-giorno");
  await page.locator(".guida-abitudini [data-k=formazione] button[data-act=guida-spunta]").first().click();
  await page.locator(`.guida-abitudini [data-k=formazione] button[data-giorno="${ieriSett}"][aria-pressed=true]`).waitFor();
  check(ieriSett < new Date().toISOString().slice(0, 10) && (await page.locator(".guida-abitudini .eyebrow").innerText()).toLowerCase().includes("settimana dal"),
    "si spunta anche un giorno della settimana prima");
  await sync(page);
  check(DB.guidaFatti.some(x => x.partner_id === "R" && x.chiave === "formazione" && x.giorno === ieriSett), "nel database la spunta del giorno passato");
  await ctx.close();
}

// 44. Analisi della persona (037): di sé dalla Guida, di un partner dalla scheda; i dati scritti a mano solo se condivisi
{
  const ora = new Date().toISOString(), mm = ora.slice(0, 7);
  DB.partners.push({ id:"a44", nome:"Partner Analisi", sponsor_id:"R", stato:"attivo", codice_invito:"A44AAA", codice_amway:"8700001", confermato_il:ora, creato_il:ora });
  DB.partners.push({ id:"a44l", nome:"Linea Esempio", sponsor_id:"a44", stato:"gestito", gestore_id:"R", codice_invito:"A44LLL", codice_amway:"8700002", creato_il:ora });
  DB.numeri = DB.numeri.filter(x => !["a44", "a44l"].includes(x.partner_id)).concat([
    { visto_da:"R", partner_id:"a44", mese:mm, vpp:250, vpg:3200, percentuale:12, linee:[{ codice:"8700002", vpg:900 }], dati_al:ora },
    { visto_da:"R", partner_id:"a44l", mese:mm, vpp:300, vpg:900, percentuale:6, linee:[], dati_al:ora }]);
  DB.seguimi = (DB.seguimi || []).filter(x => x.partner_id !== "a44").concat([{ partner_id:"a44", attivo:false, condividi:false }]);
  DB.numeriCl21 = (DB.numeriCl21 || []).filter(x => x.partner_id !== "a44").concat([{ partner_id:"a44", app_cl21:7, training_day:8, convention:9 }]);
  const analisiDi = async () => {
    ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
    await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
    await page.click("button[data-act=vista-gruppo]");
    await page.locator(".albero.struttura li", { hasText:"Partner Analisi" }).locator("button[data-act=apri-scheda]").click();
    await page.click("button[data-act=apri-analisi]");
    await page.locator(".analisi-linee").waitFor();
    return (await page.locator("#app").innerText()).replace(/\s+/g, " ");
  };
  let t = await analisiDi();
  check(t.includes("Linea Esempio") && t.includes("900") && t.includes("6%"), "analisi di un partner: la linea con nome, volume e percentuale");
  check(t.includes("Non li ha condivisi") && !/Codici alla Convention 9/.test(t), "senza condividere i numeri scritti a mano non si vedono");
  await page.screenshot({ path: S + "/e2e/44-analisi.png", fullPage:true });
  await page.click("button[data-act=analisi-indietro]");
  await page.getByText("Questo mese e il mese prima").waitFor(); check(true, "‹ Indietro torna alla scheda");
  await ctx.close();
  DB.seguimi.find(x => x.partner_id === "a44").condividi = true;
  t = await analisiDi();
  check(!t.includes("Non li ha condivisi") && /Codici alla Convention 9/.test(t), "condividendo, l'upline vede anche i numeri scritti a mano");
  await ctx.close();
  // la mia analisi dalla Verifica, e l'interruttore unico per condividere nel Profilo
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
  await page.click("button[data-act=vista-profilo]");
  check(await page.locator(".guida-condividi button[data-act=seguimi-condividi]").count() === 1, "nel Profilo un solo interruttore per condividere");
  await page.click("button[data-act=vista-io]");
  await page.click(".sezioni-io button[data-sez=guida]");
  await page.click(".analisi-link");
  await page.locator(".analisi-riep").waitFor();
  check((await page.locator(".testata h1").innerText()).trim() === "La mia analisi", "la mia analisi dalla Verifica");
  await ctx.close();
  DB.partners = DB.partners.filter(p => !["a44", "a44l"].includes(p.id));
}

// 45. Ottimizzazione 1: «Il mio giorno» in tre blocchi, «Anche da sentire» senza doppioni, promemoria della mappa di chiusura
//     (punto 4 di Stefano, 4 dicembre 2026: solo admin, al posto del vecchio «L'ultimo report è del …»)
{
  const ora = new Date(), oggiG = ora.toISOString().slice(0, 10), giorniFa = n => new Date(Date.now() - n * 86400000).toISOString();
  const dataTra = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  DB.seguimiGiorni = []; DB.seguimi = (DB.seguimi || []).filter(x => x.partner_id !== "R").concat([{ partner_id:"R", attivo:true, condividi:false }]);
  const persona45 = (i, nome, fase, data) => ({ id:"p45" + i, proprietario:"R", nome, fase, esito:null, prossima_data:data, creato_il:"2026-01-0" + (i % 9 + 1) + "T10:00:00Z" });
  DB.persone = (DB.persone || []).filter(x => x.proprietario !== "R").concat([
    persona45(1, "Lista Uno", "lista", null), persona45(2, "Lista Due", "lista", null),
    ...["Ritardo Uno", "Ritardo Due", "Ritardo Tre", "Ritardo Quattro", "Ritardo Cinque"].map((n, i) => persona45(10 + i, n, "piano", dataTra(-(i + 1)))),
    persona45(20, "Presto Uno", "invitato", dataTra(2)), persona45(21, "Presto Due", "invitato", dataTra(3)), persona45(22, "In Corso", "contattato", null),
    Object.assign(persona45(30, "Cliente Quarantacinque", "followup", null), { esito:"cliente" })]);
  const mesePrima45 = new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome" }).format(new Date(new Date().setDate(0))).slice(0, 7);
  const nomeMesePrima45 = ["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"][Number(mesePrima45.slice(5)) - 1];
  DB.numeri = DB.numeri.filter(x => !(x.partner_id === "R" && (x.mese === oggiG.slice(0, 7) || x.mese === mesePrima45)))
    .concat([{ visto_da:"R", partner_id:"R", mese:oggiG.slice(0, 7), vpp:120, vpg:900, percentuale:3, linee:[], dati_al:giorniFa(8) },
      /* del mese appena chiuso solo una mappa di metà mese: la mappa di chiusura manca */
      { visto_da:"R", partner_id:"R", mese:mesePrima45, vpp:50, vpg:500, percentuale:3, linee:[], dati_al:mesePrima45 + "-15T10:00:00.000Z" }]);
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  const dfo = page.locator(".lista-oggi");
  await dfo.waitFor();
  check(!(await page.locator(".card", { hasText:"Il tuo percorso con la lista" }).count()), "con il Seguimi: niente riquadro della lista a parte");
  check(await dfo.locator(".oggi-righe > .oggi-riga").count() === 5 && await dfo.locator("button.oggi-altre", { hasText:"Altre" }).isVisible(),
    "lista di oggi: al massimo 5 righe, poi «Altre N ›»");
  const primi5 = await dfo.locator(".oggi-riga .oggi-nome b").allInnerTexts();
  check(primi5.every(n => n.startsWith("Ritardo")), "in cima chi è in ritardo (" + primi5.join(", ") + ")");
  check(await dfo.locator(".oggi-riga", { hasText:"Ritardo Uno" }).locator(".oggi-motivo", { hasText:"In ritardo dal" }).count() === 1, "il motivo sotto il nome: «In ritardo dal …»");
  await tutteOggi(page);
  const tuttiNomi = await dfo.locator(".oggi-riga .oggi-nome b").allInnerTexts();
  check(tuttiNomi.length === new Set(tuttiNomi).size && tuttiNomi.filter(n => n.startsWith("Ritardo")).length === 5,
    "ogni persona una volta sola, nessun doppione tra ritardi e azioni del Seguimi (" + tuttiNomi.join(", ") + ")");
  await dfo.locator("button.oggi-altre[aria-expanded=true]").click();
  const blocchi = () => page.evaluate(() => [...document.querySelectorAll("#app .card")].map(c => c.classList.contains("lista-oggi") ? "fare"
    : c.classList.contains("miei-numeri") ? "numeri" : c.classList.contains("diario") ? "diario" : c.classList.contains("promemoria-chiusura") ? "import" : "").filter(Boolean).join(","));
  const ordineBlocchi = await blocchi();
  check(ordineBlocchi === "fare", "Oggi (5 dicembre 2026): la lista di oggi; cruscotto, promemoria e Diario sono in «Il mio mese» (" + ordineBlocchi + ")");
  await alMese(page); const ordineMese = await blocchi();
  check(ordineMese === "import,numeri,diario", "Il mio mese: promemoria in cima, poi i numeri, il Diario più giù (" + ordineMese + ")");
  const prom45 = (await page.locator(".promemoria-chiusura span").first().innerText()).replace(/\s+/g, " ").trim();
  check(prom45 === `! Manca la mappa di chiusura di ${nomeMesePrima45}: importala quando puoi`,
    "admin: in ambra «! Manca la mappa di chiusura di …: importala quando puoi», senza date (" + prom45 + ")");
  check(await page.locator(".promemoria-chiusura .segno").evaluate(e => getComputedStyle(e).color) === await page.evaluate(() => { const x = document.createElement("i");
    x.style.color = "var(--giallo)"; document.body.appendChild(x); const c = getComputedStyle(x).color; x.remove(); return c; }), "il «!» del promemoria è ambra");
  check(!/\b\d{1,2} (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\b|giorni fa|entro/.test(prom45), "promemoria senza data né scadenza");
  /* anteprima a 360 px, in chiaro e in scuro */
  await page.setViewportSize({ width:360, height:844 }); await page.waitForTimeout(150);
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "promemoria a 360 px: niente scorrimento di lato");
  const rit45 = { light:[], dark:[] }, card45 = page.locator(".promemoria-chiusura").first(); await card45.scrollIntoViewIfNeeded();
  for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
    rit45[tema].push({ titolo:"Solo admin · Il mio mese", png:await card45.screenshot() }); }
  await page.emulateMedia({ colorScheme:"light" }); await page.setViewportSize({ width:390, height:844 });
  await tavola(S + "/e2e/134-promemoria-chiusura-light.png", rit45.light); await tavola(S + "/e2e/134-promemoria-chiusura-dark.png", rit45.dark, true);
  check(!(await page.locator(".tappa-aperta").count()) && !(await page.locator("ul.oggi").count()), "tappa e diario chiusi di base");
  await page.click("button[data-act=apri-tappa]");
  check(await page.locator(".tappa-aperta .req li").count() > 0, "toccando la tappa si vedono i requisiti");
  await page.click("button[data-act=apri-tappa]");
  check(!(await page.locator(".tappa-aperta").count()), "toccando di nuovo si richiude");
  await page.screenshot({ path: S + "/e2e/45-il-mio-giorno.png", fullPage:true });
  await apriOrdini(page);
  await page.locator(".sheet-box").screenshot({ path: S + "/e2e/45-ordini.png" });
  check(await page.locator(".sheet label.scelta-ordini", { hasText:"Ordini dal sito Amway" }).locator("input.file-amway").count() === 1,
    "dal foglio Ordini: «Ordini dal sito Amway» apre subito la scelta dei file");
  await page.click(".sheet [data-act=chiudi]"); await alGiorno(page);
  await dfo.locator(".oggi-riga", { hasText:"Ritardo Uno" }).locator(".oggi-apri").click();
  await page.locator("button.nome-modifica", { hasText:"Ritardo Uno" }).waitFor();
  check(await page.locator("button[data-act=vista-persone][aria-selected=true]").isVisible(), "toccando una riga si apre la scheda della persona, nella Lista");
  await page.click("button[data-act=torna-lista]");
  // dopo aver aperto l'ordine di un cliente, «+ Ordine» apre sempre il foglio Ordini, mai l'ordine del cliente
  await page.click("button[data-sez=clienti]"); await page.click("button[data-filtro=tutti]");
  await page.locator("button[data-act=apri-cliente]", { hasText:"Cliente Quarantacinque" }).click();
  await page.click("button[data-act=ordine-nuovo]");
  await page.locator(".sheet h2", { hasText:"Ordine di" }).waitFor();
  await page.click(".sheet button:has-text('Annulla')");
  await page.click("button[data-act=vista-io]");
  await apriOrdini(page);
  check((await page.locator(".sheet h2").innerText()).trim() === "Ordini", "dopo un cliente aperto, «+ Ordine» apre il foglio Ordini");
  await page.click(".sheet [data-act=chiudi]");
  await ctx.close();
  // senza Seguimi: i due riquadri di prima; con la mappa di chiusura del mese appena chiuso (scaricata dal 1°): niente promemoria
  DB.seguimi.find(x => x.partner_id === "R").attivo = false;
  DB.numeri.find(x => x.partner_id === "R" && x.mese === mesePrima45).dati_al = oggiG.slice(0, 7) + "-01T06:00:00.000Z";
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  check(await page.locator(".lista-oggi").isVisible() && !(await page.locator(".lista-oggi .pill", { hasText:"Contatto" }).count()),
    "senza Seguimi: la lista di oggi, senza le azioni del Seguimi");
  check(!(await page.locator(".promemoria-chiusura").count()), "con la mappa di chiusura il promemoria sparisce");
  await ctx.close();
  DB.persone = DB.persone.filter(x => !String(x.id).startsWith("p45"));
}

// 46. Ottimizzazione 2, poi scheda Oggi semplice (punto 1, 5 dicembre 2026): al posto di «Primi passi» un solo «Per iniziare»
//     (link, mappa, strategia), senza × e senza «Scrivi 30 nomi»; e le spiegazioni dietro il «?»
{
  const oggiG = new Date().toISOString().slice(0, 10);
  const nomi46 = n => Array.from({ length:n }, (_, i) => ({ id:"n46" + i, proprietario:"R", nome:"Nome " + (i + 1), fase:"lista", esito:null, creato_il:oggiG + "T09:00:00Z" }));
  DB.persone = (DB.persone || []).filter(x => x.proprietario !== "R").concat(nomi46(12));
  DB.obiettivi = (DB.obiettivi || []).filter(o => o.partner_id !== "R").concat([{ partner_id:"R", cifra_mese:3000, entro:(Number(oggiG.slice(0, 4)) + 1) + "-06-01", perche:"Per la famiglia" }]);
  DB.seguimi = (DB.seguimi || []).filter(x => x.partner_id !== "R");
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  const pp = page.locator(".per-iniziare");
  check(await pp.isVisible() && await pp.getByText("Fatto, l'ho salvato").isVisible(), "Per iniziare: il link da salvare è aperto");
  check(!(await page.locator("button[data-act=primi-passi-no], .primi-passi").count()), "niente × e niente «Primi passi»");
  check(!(await pp.locator("li", { hasText:"nomi nella tua Lista" }).count()) && !(await pp.locator("li", { hasText:"obiettivo" }).count())
    && !(await pp.locator("li", { hasText:"perché" }).count()), "12 nomi nella Lista: niente «Scrivi 30 nomi», niente obiettivo o perché (si scrivono all'ingresso)");
  await page.screenshot({ path: S + "/e2e/46-primi-passi.png", fullPage:true });
  await pp.getByText("Fatto, l'ho salvato").click();
  check(!(await page.locator("[data-act=chiave-salvata], .per-iniziare li[data-k=link]").count()), "salvato il link: la voce sparisce");
  // il «?»: si apre e si richiude
  await page.click("button[data-act=vista-gruppo]");
  check(!(await page.getByText("Il numero a sinistra è il livello").count()), "Struttura: la spiegazione è chiusa");
  await page.click("button[data-act=aiuto][data-k=struttura]");
  check(await page.getByText("Il numero a sinistra è il livello").isVisible(), "il «?» apre la spiegazione");
  { const t = (await page.locator(".aiuto-testo", { hasText:"Il numero a sinistra" }).innerText()).replace(/\s+/g, " ");
    check(t.includes("1 tu 2 blu 3 viola 4 petrolio 5 rosa 6 nocciola") && t.includes("si riparte dal blu") && t.includes("usa l'app") && t.includes("senza app")
      && t.includes("entro 7 giorni, entro 14, oltre") && await page.locator(".aiuto-testo .legenda-livelli .livello").count() === 6,
      "il «?» spiega i colori dei livelli (con i cerchietti), il pallino dell'app e attivo/rallenta/fermo"); }
  { const verdi = await page.locator(".albero.struttura .pallino-app:not(.no)").count(), grigi = await page.locator(".albero.struttura .pallino-app.no").count();
    check(verdi + grigi === await page.locator(".albero.struttura li.liv:not(.io)").count() && !await page.locator(".albero.struttura li.io .pallino-app").count(),
      "un pallino per ogni persona del gruppo (non sulla mia riga)");
    check(!await page.locator(".albero.struttura .pill", { hasText:"senza app" }).count(), "nessuna scritta «senza app» nella struttura"); }
  await page.locator(".card", { hasText:"La mia struttura" }).screenshot({ path: S + "/e2e/gruppo-pallino.png" });
  await page.click("button[data-act=aiuto][data-k=struttura]");
  check(!(await page.getByText("Il numero a sinistra è il livello").count()), "toccandolo di nuovo si richiude");
  // le abitudini: il «?» si apre in alto, sotto il titolo, prima delle righe
  await page.click("button[data-act=vista-io]"); await page.click(".sezioni-io button[data-sez=guida]");
  await page.click("button[data-act=aiuto][data-k=abitudini]");
  const sopra = await page.evaluate(() => { const t = document.querySelector(".aiuto-testo"), c = t && t.closest(".card");
    const righe = c ? [...c.querySelectorAll("*")].filter(x => /Follow-up/.test(x.textContent) && !x.children.length) : [];
    return !!t && /Quante volte hai fatto ogni abitudine/.test(t.textContent) && righe.length > 0
      && !!(t.compareDocumentPosition(righe[0]) & Node.DOCUMENT_POSITION_FOLLOWING); });
  check(sopra, "abitudini: la spiegazione si apre sotto il titolo, sopra le righe");
  await ctx.close();
  // un avviato con un gruppo e la mappa non ancora importata: «Importa la tua mappa» in «Per iniziare», senza ×
  { const ora = new Date().toISOString(), gfa = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
    DB.partners.push({ id:"pp46", nome:"Pina Passi", sponsor_id:"R", stato:"attivo", chiave:"4b".repeat(16), codice_invito:"PP46PP", codice_amway:"7946001",
      data_iscrizione:gfa(90), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, conPercorso:true });
    DB.partners.push({ id:"pp46u", nome:"Ugo Pina", sponsor_id:"pp46", stato:"gestito", gestore_id:"pp46", codice_invito:"PP46UU", codice_amway:"7946002",
      data_iscrizione:gfa(400), creato_il:ora });
    ({ ctx, page } = await apri({}, "#chiave=" + "4b".repeat(16)));
    await page.getByText("Ciao Pina").waitFor();
    const pq = page.locator(".per-iniziare");
    await pq.getByText("Fatto, l'ho salvato").click();
    /* oggi la domanda del giorno l'ha già avuta: torna «Per iniziare» */
    await page.evaluate(() => localStorage.setItem("growup-team.domanda-giorno.pp46", new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome" }).format(new Date())));
    await page.click("button[data-act=vista-gruppo]"); await page.click("button[data-act=vista-io]"); await page.getByText("Ciao Pina").waitFor();
    check((await pq.locator(".eyebrow").innerText()).replace(/\s+/g, " ").toUpperCase().startsWith("PER INIZIARE · 1 DI 3") && await pq.locator("li[data-k=mappa]:not(.fatto)").isVisible()
      && !(await pq.locator("li", { hasText:"nomi nella tua Lista" }).count()), "avviata con gruppo: 1 di 3 (link fatto, mappa e strategia da fare)");
    check(!(await pq.locator("button.x").count()), "«Per iniziare» non si nasconde: sparisce quando è fatto");
    check(!errori.length, "Per iniziare: nessun errore nella pagina");
    await ctx.close();
    DB.partners = DB.partners.filter(p => !["pp46", "pp46u"].includes(p.id)); }
  DB.persone = DB.persone.filter(x => !String(x.id).startsWith("n46"));
}

// 47. Ottimizzazione 3: «Il mio profilo» dall'omino, la scheda partner in «Numeri» e «Azioni», «VP personali»
{
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  check(!(await page.locator(".fondo").count()) && await page.locator(".testata button.omino").isVisible(), "niente più fondo pagina: l'omino in alto a destra");
  await apriMese(page);
  check(await page.locator(".miei-numeri .anello[aria-label^='VP personali']").count() === 1
    && !(await page.getByText("VP fatturati").count()), "«VP personali» al posto di «VP fatturati» (anello del cruscotto in «Il mio mese»)");
  await page.click(".testata button.omino");
  await page.locator(".testata h1", { hasText:"Il mio profilo" }).waitFor();
  check(await page.getByText("Il mio link personale").isVisible() && await page.locator("button[data-act=partenza]").isVisible()
    && await page.locator(".admin-profilo button[data-act=copia-dati]").isVisible(), "Profilo: link, punto di partenza e (admin) la sezione Admin");
  await page.click("button[data-act=aiuto][data-k=glossario]");
  const gl = await page.locator(".glossario").innerText();
  check(gl.includes("Mese da Argento") && gl.includes("12 mesi che partono dal primo mese da Argento"), "Glossario: Mese da Argento e Anno fiscale corretti");
  await page.screenshot({ path: S + "/e2e/47-profilo.png", fullPage:true });
  await page.click("button[data-act=profilo-indietro]");
  await page.getByText("Ciao Stefano e Alessia").waitFor(); check(true, "‹ Indietro torna alla pagina di prima");
  // la scheda partner: si apre su «Numeri», chiamata e struttura in «Azioni»
  await page.click("button[data-act=vista-gruppo]");
  await page.locator(".albero.struttura li button[data-act=apri-scheda]").first().click();
  await page.locator(".schede-scheda").waitFor();
  check(await page.locator(".schede-scheda button.on").innerText() === "Numeri" && await page.locator(".dati-scheda").isVisible()
    && !(await page.locator("button[data-act=chiamata]").count()), "la scheda si apre su «Numeri»");
  await page.screenshot({ path: S + "/e2e/47-scheda-numeri.png", fullPage:true });
  await azioniScheda(page);
  check(await page.locator("button[data-act=chiamata]").isVisible() && !(await page.locator(".dati-scheda").count()), "«Azioni»: Fissa una chiamata, senza i numeri");
  await ctx.close();
}

// 48. «Importa da Amway»: un solo pulsante, l'app riconosce mappa, ordini e clienti; scorciatoia sull'icona (?importa=1)
{
  const codR = DB.partners.find(p => p.id === "R").codice_amway;
  ({ ctx, page } = await apri({}, "?importa=1#chiave=" + "a".repeat(32)));
  await page.locator(".sheet h2", { hasText:"Importa da Amway" }).waitFor();
  check(!/importa=1/.test(page.url()), "scorciatoia dall'icona: si apre «Importa da Amway» e l'indirizzo si pulisce");
  await mettiFile(page, [
    { name:"ordini.csv", mimeType:"text/csv", buffer:Buffer.from(csvOrdini) },
    { name:"mappa.csv", mimeType:"text/csv", buffer:Buffer.from(creaCsv(meseFile, [persona(1, "9", codR, "ROSSI, MARIO", "120,00")])) }]);
  /* mappa e ordini insieme: prima la mappa (diretta), poi si apre da solo l'import di ordini e clienti */
  await page.locator(".sheet form[data-form=importa-ordini]").waitFor();
  check(await page.locator(".sheet .avviso", { hasText:"Mappa importata. Ora gli ordini e i clienti." }).isVisible(),
    "salvata la mappa si apre da solo l'import di ordini e clienti");
  await page.click(".sheet [data-act=chiudi]");
  // un file degli ordini scelto da Gruppo va all'import degli ordini; un file qualsiasi è segnalato
  await page.click("button[data-act=vista-gruppo]");
  await mettiFile(page, { name:"ordini.csv", mimeType:"text/csv", buffer:Buffer.from(csvOrdini) });
  await page.locator(".sheet form[data-form=importa-ordini]").waitFor();
  check(!(await page.locator(".sheet .avviso", { hasText:"Mappa importata" }).count()), "solo ordini: dritti all'import degli ordini");
  await page.click(".sheet [data-act=chiudi]");
  await mettiFile(page, { name:"foto.csv", mimeType:"text/csv", buffer:Buffer.from("a,b\n1,2\n") });
  await page.locator(".sheet .avviso").waitFor();
  check(await page.locator(".sheet .avviso").getByText("foto.csv: non sembra un export Amway").isVisible(), "file non riconosciuto: segnalato con il nome");
  await ctx.close();
}

// 49. Notifiche (039): la domanda una volta per telefono, Sì / Non ora, il telefono salvato, i numeri dei prossimi giorni
// (senza nomi), il Profilo con l'interruttore e la prova. Push del telefono sostituito da una finta (GROWUP_PUSH).
{
  const oggiG = new Date().toISOString().slice(0, 10), domani = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  DB.telefoni = []; DB.previste = [];
  DB.persone = (DB.persone || []).filter(x => x.proprietario !== "R").concat([
    { id:"p49a", proprietario:"R", nome:"Risentire Oggi", fase:"piano", esito:null, prossima_data:oggiG, creato_il:oggiG + "T09:00:00Z" },
    { id:"p49b", proprietario:"R", nome:"Risentire Domani", fase:"invitato", esito:null, prossima_data:domani, creato_il:oggiG + "T09:00:00Z" }]);
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  await page.evaluate(() => { window.GROWUP_PUSH = { perm:"default", sub:null, permesso(){ return this.perm; },
    async chiedi(){ this.perm = "granted"; return "granted"; },
    pushManager:{ getSubscription:async () => window.GROWUP_PUSH.sub,
      subscribe:async () => (window.GROWUP_PUSH.sub = { endpoint:"https://push.esempio.test/telefono1", keys:{ p256dh:"pk", auth:"au" },
        toJSON(){ return { endpoint:this.endpoint, keys:this.keys }; }, unsubscribe:async () => { window.GROWUP_PUSH.sub = null; } }) } }; });
  const ridisegna = async () => { await page.click("button[data-act=vista-gruppo]"); await page.click("button[data-act=vista-io]"); };
  /* scheda Oggi semplice: le domande arrivano dopo il link salvato, una al giorno */
  await page.evaluate(() => localStorage.setItem("growup-team.chiave-salvata", "1"));
  await ridisegna();
  const dom = page.locator(".domanda-notifiche");
  check(await dom.isVisible() && await dom.getByText("Vuoi un promemoria ogni mattina?").isVisible(), "la domanda delle notifiche in Io");
  await page.screenshot({ path: S + "/e2e/49-domanda.png" });
  await dom.locator("button[data-act=notifiche-no]").click();
  await ridisegna();
  check(!(await page.locator(".domanda-notifiche").count()), "«Non ora»: la domanda non ricompare");
  await page.evaluate(() => { localStorage.removeItem("growup-team.notifiche-chiesto.R"); localStorage.removeItem("growup-team.domanda-giorno.R"); });
  await ridisegna();
  await page.locator(".domanda-notifiche button[data-act=notifiche-si]").click();
  await page.getByText("Notifiche attive: ogni mattina alle 8:30").waitFor();
  check(!(await page.locator(".domanda-notifiche").count()), "«Sì»: notifiche attive, la domanda sparisce");
  await new Promise(r => setTimeout(r, 2200));
  await sync(page);
  const prev = (DB.previste || []).filter(x => x.partner_id === "R");
  check((DB.telefoni || []).filter(x => x.partner_id === "R").length === 1, "il telefono è salvato");
  check(prev.length === 14 && prev.find(x => x.giorno === oggiG).persone >= 1 && prev.find(x => x.giorno === domani).persone >= 2
    && !JSON.stringify(prev).includes("Risentire"), "i numeri dei prossimi 14 giorni, senza nomi");
  await page.click(".testata button.omino");
  const sw = page.locator("button.notifiche-interruttore");
  check(await sw.getAttribute("aria-checked") === "true", "Profilo: notifiche accese su questo telefono");
  await page.screenshot({ path: S + "/e2e/49-profilo.png" });
  await page.click("button[data-act=notifiche-prova]");
  await page.getByText("Notifica di prova inviata").waitFor(); check(true, "Profilo: la notifica di prova");
  await sw.click();
  await page.getByText("Notifiche spente su questo telefono").waitFor();
  await sync(page);
  check(!(DB.telefoni || []).some(x => x.partner_id === "R") && await page.locator("button.notifiche-interruttore").getAttribute("aria-checked") === "false",
    "spente: il telefono è tolto");
  await ctx.close();
  DB.persone = DB.persone.filter(x => !String(x.id).startsWith("p49"));
}

// 50. Notifiche, parte 2 (040): l'ora facoltativa del prossimo passo; il tocco sull'avviso apre la scheda (?persona=id)
{
  const oggiG = new Date().toISOString().slice(0, 10), pid = "00000000-0000-0000-0000-0000000000c1";
  DB.persone = (DB.persone || []).filter(x => x.proprietario !== "R").concat([
    { id:pid, proprietario:"R", nome:"Prova Ora", fase:"contattato", esito:null, prossima_data:null, creato_il:oggiG + "T09:00:00Z" }]);
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  await page.click("button[data-act=vista-persone]");
  await page.locator("button[data-act=apri-persona]", { hasText:"Prova Ora" }).click();
  await page.click(".prossima button[data-act=agenda]");
  check(await page.locator(".sheet input[name=ora]").isVisible() && await page.locator(".sheet").getByText("Ora (facoltativa)").isVisible(),
    "agenda: c'è l'ora facoltativa accanto al giorno");
  await page.fill(".sheet input[name=giorno]", oggiG);
  await page.fill(".sheet input[name=ora]", "18:30");
  await page.locator(".sheet-box").screenshot({ path: S + "/e2e/50-ora.png" });
  await page.click(".sheet button.primary");
  await page.getByText("In agenda: oggi alle 18:30").waitFor();
  await sync(page);
  check(String((DB.persone.find(x => x.id === pid) || {}).prossima_ora || "").startsWith("18:30"), "l'ora è salvata");
  check(await page.getByText(/Oggi · 18:30/).first().isVisible(), "l'ora si vede con il giorno («Oggi · 18:30», senza la data)");
  // la × toglie giorno, ora e nota della prossima cosa
  await page.click(".prossima button[data-act=togli-prossima]");
  await page.getByText("Tolto dall'agenda").waitFor();
  await sync(page);
  const tolta = DB.persone.find(x => x.id === pid) || {};
  check(await page.locator(".prossima").getByText("Nessun giorno").isVisible() && !tolta.prossima_data && !tolta.prossima_ora && !tolta.prossima_nota && !tolta.prossima_per,
    "la × toglie dall'agenda (giorno, ora, nota e per cosa)");
  // la riporto per il tocco sull'avviso qui sotto
  DB.persone.find(x => x.id === pid).prossima_data = oggiG;
  await ctx.close();
  ({ ctx, page } = await apri({}, "?persona=" + pid + "#chiave=" + "a".repeat(32)));
  await page.locator(".testata h1", { hasText:"La mia lista" }).waitFor();
  check(await page.getByText("Prova Ora").first().isVisible() && !/persona=/.test(page.url()), "il tocco sull'avviso apre la scheda della persona");
  await ctx.close();
  DB.persone = DB.persone.filter(x => x.id !== pid);
}

// 51. Import mappe: i due export di Amway (17 colonne «KPI selezionati», 26 «tutti i KPI»), stesse persone, colonne per nome
{
  const testa17 = ["Qualifica Amway Partner","Codice Amway Partner Sponsor","Codice Amway Partner","Paese","Nome","Data di ingresso","Telefono",
    "Email","Indirizzo","Data di rinnovo","VPG","VPP","Percentuale di bonus","VVG","VP Cliente"," Clienti","Punti al livello successivo"];
  const altre26 = ["VP reso","VP Rubino","Linee qualificate","Dimensioni gruppo","Numero ordini personali","Numero ordini multicarrello",
    "Sponsorizzazione","VPP annuali","Totale VP organizzazione"];
  /* nel file con tutti i KPI le colonne stanno in un altro ordine: si devono trovare per nome */
  const testa26 = altre26.slice(0, 4).concat(testa17.slice().reverse(), altre26.slice(4));
  check(testa17.length === 17 && testa26.length === 26, "i due formati: 17 e 26 colonne");
  const p51 = (liv, sp, cod, nome, vpp, vpg, perc, dim, riservato) => ({ "Qualifica Amway Partner":String(liv), "Codice Amway Partner Sponsor":"'" + sp,
    "Codice Amway Partner":"'" + cod, "Paese":"'Italia", "Nome":riservato ? "Utente riservato/non visualizzabile" : "'" + nome,
    "Data di ingresso":"'01 gennaio 2020", "Telefono":riservato ? "" : "'Principale: +39 333 0000000", "Email":riservato ? "" : "'prova@esempio.it",
    "Indirizzo":"'Via Prova | XX | 00000 | Italia", "Data di rinnovo":"'31 dicembre 2026", "VPG":"'" + vpg, "VPP":"'" + vpp,
    "Percentuale di bonus":"'" + perc + "%", "VVG":"35345.4", "VP Cliente":"'0,00", " Clienti":"'0", "Punti al livello successivo":"0",
    "VP reso":"0", "VP Rubino":"0", "Linee qualificate":"0", "Dimensioni gruppo":"'" + dim, "Numero ordini personali":"0",
    "Numero ordini multicarrello":"0", "Sponsorizzazione":"'S999999", "VPP annuali":"'1.000,00", "Totale VP organizzazione":"35345.4" });
  const persone51 = [p51(1, "7600000", "7600001", "PROVA, MAPPA", "120,50", "15.626,29", 9, 4),
    p51(2, "7600001", "7600002", "PRIMO, ALDO", "80,00", "300,00", 3, 2), p51(3, "7600002", "7600003", "", "10,00", "10,00", 0, 1, true),
    p51(2, "7600001", "7600004", "SECONDA, BICE", "0,00", "0,00", 0, 1)];
  const csv51 = testa => "\ufeff" + [csvRiga(["Amway","CONFIDENZIALE - REPORT DI PROVA"]), csvRiga(["Mese di competenza", meseFile]), csvRiga(testa)]
    .concat(persone51.map(p => csvRiga(testa.map(t => p[t])))).join("\n");
  DB.partners.push({ id:"mappa51", nome:"Mappa Prova", sponsor_id:"R", stato:"attivo", chiave:"d1".repeat(16), codice_invito:"MAP51A", codice_amway:"7600001",
    privacy_accettata_il:"2026-10-01T00:00:00Z", partenza_confermata_il:new Date().toISOString(), creato_il:new Date().toISOString() });
  ({ ctx, page } = await apri({}, "#chiave=" + "d1".repeat(16)));
  await page.getByText("Ciao Mappa").waitFor(); await apriTappa(page);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  const importa51 = async (nome, testo, nuovi) => {
    await page.locator(".toast", { hasText:"Import di" }).waitFor({ state:"detached" });
    await scegliFile(page, nome, testo);
    await page.locator(".sheet h2", { hasText:"importata" }).waitFor();
    if(nuovi) check(await page.locator(".sheet .imp-nuovi", { hasText:"Nuove nella tua struttura · 3" }).getByText("Utente riservato (7600003)").isVisible(),
      "17 colonne: tre persone nuove, «Utente riservato» con il suo codice");
    await page.locator(".toast", { hasText:"Import di" }).waitFor();
    await page.click(".sheet button[data-act=chiudi]");
    await sync(page); return JSON.parse(JSON.stringify(DB.ultimoImport));
  };
  const da17 = await importa51("kpi-selezionati.csv", csv51(testa17), true);
  check(Math.abs(da17.p_io.vpg - 15626.29) < 0.001 && da17.p_io.vpp === 120.5 && da17.p_io.percentuale === 9,
    "17 colonne: numeri in formato italiano letti (15.626,29 VPG, 120,50 VPP, 9%)");
  check(da17.p_persone.map(r => r.codice).join() === "7600002,7600004,7600003" && da17.p_persone.find(r => r.codice === "7600003").nome === "Utente riservato"
    && da17.p_persone.find(r => r.codice === "7600003").sponsor === "7600002", "17 colonne: posizioni e sponsor dal file");
  check(!/S999999|Sponsorizzazione/.test(JSON.stringify(da17)), "la colonna «Sponsorizzazione» non si legge");
  const da26 = await importa51("tutti-i-kpi.csv", csv51(testa26), false);
  check(JSON.stringify(da26.p_io) === JSON.stringify(da17.p_io) && JSON.stringify(da26.p_persone) === JSON.stringify(da17.p_persone),
    "26 colonne in un altro ordine: al database arrivano esattamente gli stessi dati del file a 17 colonne");
  check(!/S999999|\+39|@|Via Prova/.test(JSON.stringify(da26)), "26 colonne: niente Sponsorizzazione, telefono, email, indirizzo");
  check(DB.partners.filter(p => ["7600002", "7600003", "7600004"].includes(p.codice_amway)).length === 3, "26 colonne dopo 17: nessun doppione");
  // senza la colonna dello sponsor non si può rifare la struttura: il file è rifiutato
  await scegliFile(page, "senza-sponsor.csv", csv51(testa17.filter(t => t !== "Codice Amway Partner Sponsor")));
  await page.locator(".sheet .errore").waitFor();
  check((await page.locator(".sheet .errore").innerText()).includes("manca la colonna «Codice Amway Partner Sponsor»"), "senza la colonna dello sponsor: rifiutato, con il nome della colonna");
  await page.click(".sheet button[data-act=chiudi]");
  /* VPP negativi: il mese dopo una chiusura con la tolleranza Amway fa partire da meno i VP che mancavano; si salvano così */
  { const orig = persone51.map(x => Object.assign({}, x));
    persone51[1]["VPP"] = "'-489,17"; persone51[3]["VPP"] = "'\u221212,50"; persone51[3]["VPG"] = "'-12,50";
    const neg = await importa51("vpp-negativi.csv", csv51(testa17), false);
    check(neg.p_persone.find(r => r.codice === "7600002").vpp === -489.17 && neg.p_persone.find(r => r.codice === "7600004").vpp === -12.5
      && neg.p_persone.find(r => r.codice === "7600004").vpg === -12.5, "VPP negativi (anche con il segno «−»): letti e salvati così come sono");
    await page.locator("button[data-act=vista-gruppo]").first().click();
    check((await page.locator(".albero.struttura li", { hasText:"Aldo Primo" }).innerText()).includes("-489,17 VP da recuperare"),
      "nella struttura i VP negativi dicono «da recuperare»");
    check(!errori.length, "VPP negativi: nessun errore nella pagina");
    /* un valore che non è un numero: l'avviso dice cosa c'è scritto nel file */
    persone51[1]["VPP"] = "'abc";
    await scegliFile(page, "vpp-sbagliati.csv", csv51(testa17));
    await page.locator(".sheet .errore").waitFor();
    check((await page.locator(".sheet .errore").innerText()).includes("Nel file i VPP di Aldo Primo sono «abc»: non è un numero"),
      "VPP che non sono un numero: l'avviso mostra il valore del file");
    await page.click(".sheet button[data-act=chiudi]");
    persone51.splice(0, persone51.length, ...orig);
    await importa51("di-nuovo.csv", csv51(testa17), false); }

  // 45/47. Solo Paese = Italia: le righe di altri Paesi si scartano e basta, con qualsiasi import; al database non arriva niente di loro
  const estero = (liv, sp, cod, nome, paese) => Object.assign(p51(liv, sp, cod, nome, "50,00", "50,00", 0, 1), { "Paese":"'" + paese });
  const csvCon = (testa, righe) => "\ufeff" + [csvRiga(["Amway","CONFIDENZIALE - REPORT DI PROVA"]), csvRiga(["Mese di competenza", meseFile]), csvRiga(testa)]
    .concat(righe.map(p => csvRiga(testa.map(t => p[t])))).join("\n");
  DB.partners.push({ id:"est51", nome:"Estero Gia Importato", sponsor_id:"mappa51", stato:"gestito", gestore_id:"mappa51", codice_amway:"7600009",
    codice_invito:"EST51A", creato_il:new Date().toISOString() });
  await page.close(); await ctx.close();
  ({ ctx, page } = await apri({}, "#chiave=" + "d1".repeat(16)));
  await page.getByText("Ciao Mappa").waitFor(); await apriTappa(page);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  const conEsteri = persone51.concat([estero(2, "7600001", "7600009", "ESTERO, GIA", "Spagna"), estero(3, "7600009", "7600010", "LONTANO, LEO", "Regno Unito")]);
  await scegliFile(page, "con-esteri.csv", csvCon(testa26, conEsteri));
  await page.locator(".sheet h2", { hasText:"importata" }).waitFor();
  check(await page.getByText("4 persone nel file (più 2 di altri Paesi, che non si salvano)").isVisible()
    && !(await page.locator(".sheet .imp-esteri").count()) && !(await page.locator(".sheet .imp-nuovi").count()),
    "047: riepilogo: le righe estere non entrano e non c'è più la sezione «Di altri Paesi»");
  await page.locator(".toast", { hasText:"Import di" }).waitFor();
  await page.click(".sheet button[data-act=chiudi]");
  await sync(page);
  const inviato45 = DB.ultimoImport;
  check(!inviato45.p_persone.some(r => ["7600009", "7600010"].includes(r.codice)) && !("p_esteri" in inviato45)
    && !/7600010|ESTERO|Estero|LONTANO|Lontano|Leo/.test(JSON.stringify(inviato45)), "047: delle righe estere al database non arriva niente, nemmeno il codice");
  check(DB.partners.some(p => p.id === "est51" && p.fuori_report_dal), "047: un codice già nell'app che non è più nella mappa italiana esce come tutti («non più nel report»)");
  // un italiano sotto un codice estero presente nel file: l'import si ferma
  await scegliFile(page, "sotto-estero.csv", csvCon(testa17, persone51.concat([estero(2, "7600001", "7600011", "FUORI, FIO", "Svizzera"),
    p51(3, "7600011", "7600012", "ITALO, IVO", "10,00", "10,00", 0, 1)])));
  await page.locator(".sheet .errore").waitFor();
  check((await page.locator(".sheet .errore").innerText()).startsWith("Ivo Italo (7600012) è in Italia, ma nel file il suo sponsor (7600011) è di un altro Paese"),
    "045: un italiano sotto un codice estero del file: import fermato con il messaggio");
  // lo sponsor della prima riga non è nel file: è normale
  check(!(await page.getByText("7600000").count()), "045: lo sponsor della prima riga (fuori dal file) non ferma l'import");
  await page.click(".sheet button[data-act=chiudi]");
  await scegliFile(page, "senza-paese.csv", csvCon(testa17.filter(t => t !== "Paese"), persone51));
  await page.locator(".sheet .errore").waitFor();
  check((await page.locator(".sheet .errore").innerText()).includes("manca la colonna «Paese»"), "045: senza la colonna Paese l'import è rifiutato");
  await page.click(".sheet button[data-act=chiudi]");
  await scegliFile(page, "estero-io.csv", csvCon(testa17, [estero(1, "7600000", "7600001", "PROVA, MAPPA", "Spagna")].concat(persone51.slice(1))));
  await page.locator(".sheet .errore").waitFor();
  check((await page.locator(".sheet .errore").innerText()).startsWith("Questo file è di un codice di un altro Paese"), "045: il file di un codice estero è rifiutato");
  await page.click(".sheet button[data-act=chiudi]");

  // 46. Ogni mappa sostituisce la precedente: decide il «Mese di competenza», non la data del file
  const conFile = async (nome, testo, ms) => page.evaluate(([n, t, m]) => {
    const f = new File([t], n, { type:"text/csv", lastModified:m }), dt = new DataTransfer(); dt.items.add(f);
    const i = document.querySelector(".sheet #file-report") || document.querySelector("input.file-amway"); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles:true })); }, [nome, testo, ms]);
  const idCod = c => (DB.partners.find(p => p.codice_amway === c) || {}).id;
  const conMese = (mese, righe) => csvCon(testa17, righe).replace(`"Mese di competenza","${meseFile}"`, `"Mese di competenza","${mese}"`);
  // stesso mese, file scaricato 5 giorni fa: sostituisce lo stesso (numeri, posizioni e il nome vero di «Utente riservato»)
  const stessoMese = [Object.assign({}, persone51[0], { "VPP":"'99,00" }), persone51[1],
    Object.assign({}, persone51[2], { "Nome":"'RISERVA, RITA" }), Object.assign({}, persone51[3], { "Codice Amway Partner Sponsor":"'7600002", "Qualifica Amway Partner":"3" })];
  await page.locator(".toast", { hasText:"Import di" }).waitFor({ state:"detached" });
  /* 051: un partner (non admin) con una mappa dello stesso mese scaricata 5 giorni fa: chi ha già i dati di una mappa
     scaricata dopo non cambia */
  await conFile("stesso-mese.csv", csvCon(testa17, stessoMese), Date.now() - 5 * 86400000);
  await page.locator(".sheet .data-report").waitFor();
  check((await page.locator(".sheet .data-report").innerText()).startsWith("File del ")
    && await page.locator(".sheet .imp-piu-vecchi").getByText("già i dati di una mappa").isVisible(),
    "051: riepilogo: la data di scaricamento del file e chi ha già i dati di una mappa scaricata dopo");
  await page.locator(".toast", { hasText:"Import di" }).waitFor();
  await page.click(".sheet button[data-act=chiudi]");
  await sync(page);
  check((DB.numeri.filter(x => x.partner_id === "mappa51" && x.mese === oggiStr.slice(0, 7)).pop() || {}).vpp !== 99,
    "051: la mappa di un partner scaricata prima non sostituisce i numeri");
  // la stessa mappa scaricata adesso: sostituisce (numeri, posizioni e il nome vero di «Utente riservato»)
  await page.locator(".toast", { hasText:"Import di" }).waitFor({ state:"detached" });
  await conFile("stesso-mese.csv", csvCon(testa17, stessoMese), Date.now());
  await page.locator(".sheet h2", { hasText:"importata" }).waitFor();
  await page.locator(".toast", { hasText:"Import di" }).waitFor();
  await page.click(".sheet button[data-act=chiudi]");
  await sync(page);
  const numMappa = m => (DB.numeri || []).filter(x => x.partner_id === "mappa51" && x.mese === m).pop() || {};
  check(numMappa(oggiStr.slice(0, 7)).vpp === 99 && DB.partners.find(p => p.codice_amway === "7600004").sponsor_id === idCod("7600002"),
    "051: una mappa dello stesso mese scaricata dopo sostituisce numeri e posizioni");
  check(DB.partners.find(p => p.codice_amway === "7600003").nome === "Rita Riserva", "046: «Utente riservato» prende il nome vero quando il file lo mostra");
  // un mese precedente: solo i numeri di quel mese, la struttura non cambia
  const nomeMeseIt = m => ["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"][Number(m.slice(5, 7)) - 1] + " " + m.slice(0, 4);
  const mesePrima = (() => { const d = new Date(oggiStr.slice(0, 7) + "-01T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); })();
  await page.locator(".toast", { hasText:"Import di" }).waitFor({ state:"detached" });
  await scegliFile(page, "mese-prima.csv", conMese(mesePrima.replace("-", ""), [Object.assign({}, persone51[0], { "VPP":"'55,00", "VPG":"'7.777,00" }),
    Object.assign({}, persone51[1], { "Codice Amway Partner Sponsor":"'7600004", "Qualifica Amway Partner":"4" })].concat(persone51.slice(2))));
  await page.locator(".sheet h2", { hasText:"Numeri salvati" }).waitFor();
  check(await page.locator(".sheet .imp-numeri").getByText(nomeMeseIt(mesePrima)).isVisible(),
    "046: la mappa di un mese precedente salva subito solo i numeri di quel mese");
  await page.click(".sheet button[data-act=chiudi]");
  await sync(page);
  check(numMappa(mesePrima).vpg === 7777 && numMappa(oggiStr.slice(0, 7)).vpp === 99 && DB.partners.find(p => p.codice_amway === "7600002").sponsor_id === "mappa51"
    && DB.partners.find(p => p.id === "mappa51").mappa_mese === oggiStr.slice(0, 7) + "-01",
    "046: la mappa di un mese precedente salva i numeri di quel mese e non tocca struttura né mese della mappa");
  // 050: chi esce dalla mappa esce dalla struttura; chi usa l'app la trova bloccata; se rientra si sblocca da solo
  await ctx.close();
  DB.partners.push({ id:"zz51", nome:"Zeno Zaino", sponsor_id:"mappa51", stato:"attivo", chiave:"e2".repeat(16), codice_invito:"ZZ51ZZ", codice_amway:"7600040",
    confermato_il:new Date().toISOString(), privacy_accettata_il:"2026-10-01T00:00:00Z", partenza_confermata_il:new Date().toISOString(), creato_il:new Date().toISOString() });
  const conZeno = stessoMese.concat([p51(2, "7600001", "7600040", "ZAINO, ZENO", "30,00", "30,00", 3, 1)]);
  // Zeno entra dal suo telefono (il telefono resta collegato al suo profilo)
  ({ ctx, page } = await apri({}, "#chiave=" + "e2".repeat(16)));
  await page.getByText("Ciao Zeno").waitFor();
  const sessZeno = await page.evaluate(() => localStorage.getItem("mock.session"));
  await sync(page);
  const telefonoZeno = () => apri({ storageState:{ cookies:[], origins:[{ origin:"http://127.0.0.1:8765", localStorage:[{ name:"mock.session", value:sessZeno }] }] } }, "");
  await ctx.close();
  ({ ctx, page } = await apri({}, "#chiave=" + "d1".repeat(16)));
  await page.getByText("Ciao Mappa").waitFor(); await apriTappa(page);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await scegliFile(page, "senza-rita-e-zeno.csv", csvCon(testa17, [stessoMese[0], stessoMese[1], stessoMese[3]]));
  await page.locator(".sheet h2", { hasText:"importata" }).waitFor();
  check(await page.locator(".sheet .imp-mancanti").getByText(/Rita Riserva \(7600003\), Zeno Zaino \(7600040\) · app bloccata|Zeno Zaino \(7600040\) · app bloccata, Rita Riserva \(7600003\)/).isVisible(),
    "050: riepilogo: chi non è più nella mappa esce; per chi usa l'app «app bloccata»");
  await page.getByText(/1 app bloccata/).waitFor();
  await page.click(".sheet button[data-act=chiudi]");
  await sync(page);
  check(!(await page.locator(".albero.struttura li", { hasText:"Rita Riserva" }).count()) && !(await page.locator(".albero.struttura li", { hasText:"Zeno Zaino" }).count())
    && DB.partners.some(p => p.codice_amway === "7600003" && p.fuori_report_dal), "050: escono dalla struttura (non si vedono più), i dati restano");
  await ctx.close();
  ({ ctx, page } = await telefonoZeno());
  await page.getByText("App bloccata").waitFor();
  check(await page.getByText("Non sei più nella mappa Amway del tuo gruppo").isVisible(), "050: chi usa l'app ed è uscito dalla mappa trova l'app bloccata, con il perché");
  await ctx.close();
  ({ ctx, page } = await apri({}, "#chiave=" + "d1".repeat(16)));
  await page.getByText("Ciao Mappa").waitFor(); await apriTappa(page);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await scegliFile(page, "rientrano.csv", csvCon(testa17, conZeno));
  await page.locator(".sheet h2", { hasText:"importata" }).waitFor();
  await page.click(".sheet button[data-act=chiudi]");
  await sync(page);
  check(await page.locator(".albero.struttura li", { hasText:"Zeno Zaino" }).isVisible() && DB.partners.some(p => p.codice_amway === "7600003" && !p.fuori_report_dal),
    "050: chi ricompare in una mappa riprende il suo posto");
  await ctx.close();
  ({ ctx, page } = await telefonoZeno());
  await page.getByText("Ciao Zeno").waitFor(); check(true, "050: e l'app si sblocca da sola");
  await ctx.close();
  ({ ctx, page } = await apri({}, "#chiave=" + "d1".repeat(16)));
  await page.getByText("Ciao Mappa").waitFor(); await apriTappa(page);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  // 049: il perimetro: una riga che non risale a chi importa (file modificato) si ignora, con chi sta sotto di lei
  await page.locator(".toast", { hasText:"Import di" }).waitFor({ state:"detached" });
  await scegliFile(page, "modificato.csv", csvCon(testa17, [stessoMese[0], stessoMese[1], stessoMese[3],
    p51(2, "9999990", "7600030", "ALTRA, LINEA", "10,00", "10,00", 0, 2), p51(3, "7600030", "7600031", "SOTTO, ALTRA", "5,00", "5,00", 0, 1)]));
  await page.locator(".sheet h2", { hasText:"importata" }).waitFor();
  check(await page.locator(".sheet .imp-ignorate").getByText("2 righe ignorate").isVisible() && !(await page.locator(".sheet .imp-nuovi").count()),
    "049: riepilogo: 2 righe ignorate perché non risalgono a chi importa");
  await sync(page);
  check(!DB.partners.some(p => ["7600030", "7600031"].includes(p.codice_amway)) && !JSON.stringify(DB.ultimoImport).includes("7600030"),
    "049: le righe fuori dalla downline non arrivano al database e non creano nessuno");
  await page.click(".sheet button[data-act=chiudi]");
  // 048: chi importa è la riga di livello 1; senza quella riga, o senza un codice Amway nell'app, l'import è rifiutato
  await page.locator(".toast", { hasText:"Import di" }).waitFor({ state:"detached" });
  await scegliFile(page, "senza-livello-1.csv", csvCon(testa17, persone51.slice(1)));
  await page.locator(".sheet .errore").waitFor();
  check((await page.locator(".sheet .errore").innerText()).startsWith("Nel file non c'è la riga di livello 1"), "048: un file senza la riga di livello 1 è rifiutato");
  await ctx.close();
  DB.partners.find(p => p.id === "mappa51").codice_amway = null;
  ({ ctx, page } = await apri({}, "#chiave=" + "d1".repeat(16)));
  await page.getByText("Ciao Mappa").waitFor(); await apriTappa(page);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await scegliFile(page, "senza-codice.csv", csvCon(testa17, persone51));
  await page.locator(".sheet .errore").waitFor();
  check((await page.locator(".sheet .errore").innerText()).startsWith("Nel tuo profilo manca il codice Amway"), "048: senza codice Amway nell'app non si importa");
  await ctx.close();
  DB.partners.find(p => p.id === "mappa51").codice_amway = "7600001";
}

// 52. Il gruppo di un Platino che non usa l'app: l'admin invita sotto di lui; chi entra importa subito la sua mappa
{
  const mese = oggiStr.slice(0, 7);
  DB.partners.find(p => p.id === "mappa51").is_admin = true;
  DB.partners.push({ id:"pl52", nome:"Plinio Platino", sponsor_id:"mappa51", stato:"gestito", gestore_id:"mappa51", codice_amway:"7600060",
    codice_invito:"PL52PL", creato_il:new Date().toISOString(), mappa_mese:mese + "-01" });
  DB.numeri.push({ visto_da:"mappa51", partner_id:"pl52", mese, vpp:0, vpg:5000, percentuale:15, linee:[], nascoste:true, dati_al:new Date().toISOString() });
  ({ ctx, page } = await apri({}, "#chiave=" + "d1".repeat(16)));
  await page.getByText("Ciao Mappa").waitFor(); await apriTappa(page);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-gruppo]");
  await page.locator(".albero.struttura li", { hasText:"Plinio Platino" }).locator("button[data-act=apri-scheda]").click();
  await azioniScheda(page);
  check(await page.locator(".platino-scheda").getByText("Gruppo di un Platino senza app").isVisible(), "052: scheda del Platino senza app: la sezione per l'admin");
  await page.click("button[data-act=invita-platino]");
  await page.locator(".sheet h2", { hasText:"Invita sotto Plinio Platino" }).waitFor();
  await page.waitForTimeout(800);
  await compila([[".sheet input[name=nome]", "Xena Sotto"], [".sheet input[name=codice_amway]", "7600061"], [".sheet input[name=codice_amway2]", "7600061"]]);
  await page.click(".sheet button.primary");
  await page.locator(".sheet h2", { hasText:"Il link per Xena Sotto" }).waitFor();
  const linkX = await page.locator(".sheet .linkbox").innerText();
  await sync(page);
  const invX = DB.invitiP.find(i => i.codice_amway === "7600061");
  check(invX && invX.sotto_id === "pl52" && invX.area_platino === "pl52", "052: l'invito è «sotto il Platino»");
  // la scheda di chi non è un Platino nascosto non ha la sezione
  await page.click(".sheet button[data-act=chiudi]");
  await ctx.close();
  // Xena entra: sotto il Platino, in attesa, e importa subito la sua mappa
  ({ ctx, page } = await apri({}, linkX.slice(linkX.indexOf("#"))));
  await page.getByText("Ciao Xena,").waitFor();
  await page.selectOption("select[name=qualifica]", "pin:3");
  await page.check("input[name=privacy]"); await page.click("form button.primary");
  await perche(page);
  await page.getByText("Ciao Xena").waitFor(); await tappaMese(page);
  await sync(page);
  const xena = DB.partners.find(p => p.codice_amway === "7600061");
  check(xena.sponsor_id === "pl52" && xena.area_platino === "pl52" && !xena.confermato_il, "052: Xena entra sotto il Platino, in attesa");
  check(await page.locator(".avviso-attesa .stato-attesa").getByText("importa la tua mappa").isVisible(), "052: in attesa, ma le si dice di importare la sua mappa");
  await scegliFile(page, "xena.csv", creaCsv(meseFile, [persona(1, "7600060", "7600061", "SOTTO, XENA", "60,00"),
    persona(2, "7600061", "7600062", "GRUPPO, YARA", "20,00")]));
  await page.locator(".sheet h2", { hasText:"importata" }).waitFor();
  await page.click(".sheet button[data-act=chiudi]");
  await sync(page);
  check(!!DB.partners.find(p => p.codice_amway === "7600061").confermato_il && DB.partners.find(p => p.codice_amway === "7600062").sponsor_id === xena.id,
    "052: chi è sotto un Platino senza app importa subito la sua mappa: confermata, con il suo gruppo sotto di lei");
  check(!(await page.locator(".avviso-attesa .stato-attesa").count()), "052: dopo l'import non è più in attesa");
  await ctx.close();
  // l'admin inserisce uno sponsor tra Xena (usa l'app) e il Platino
  ({ ctx, page } = await apri({}, "#chiave=" + "d1".repeat(16)));
  await page.getByText("Ciao Mappa").waitFor(); await apriTappa(page);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-gruppo]");
  await page.locator(".albero.struttura li", { hasText:"Xena Sotto" }).locator("button[data-act=apri-scheda]").click();
  await azioniScheda(page);
  await page.click("button[data-act=invita-platino]");
  await page.locator(".sheet h2", { hasText:"Invita sopra Xena Sotto" }).waitFor();
  await page.waitForTimeout(800);
  await compila([[".sheet input[name=nome]", "Walter Mezzo"], [".sheet input[name=codice_amway]", "7600063"], [".sheet input[name=codice_amway2]", "7600063"]]);
  await page.click(".sheet button.primary");
  await page.locator(".sheet h2", { hasText:"Il link per Walter Mezzo" }).waitFor();
  const linkW = await page.locator(".sheet .linkbox").innerText();
  await sync(page);
  await page.click(".sheet button[data-act=chiudi]");
  // fuori dal gruppo di un Platino senza app: nessuna sezione (niente inserimenti in mezzo altrove)
  await page.click("button.link[data-act=vista-gruppo]");
  await page.locator(".albero.struttura li", { hasText:"Aldo Primo" }).locator("button[data-act=apri-scheda]").click();
  await azioniScheda(page);
  check(!(await page.locator(".platino-scheda").count()), "052: fuori dal gruppo di un Platino senza app l'admin non inserisce nessuno in mezzo");
  await ctx.close();
  ({ ctx, page } = await apri({}, linkW.slice(linkW.indexOf("#"))));
  await page.getByText("Ciao Walter,").waitFor();
  await page.selectOption("select[name=qualifica]", "pin:3");
  await page.check("input[name=privacy]"); await page.click("form button.primary");
  await page.getByText("Dove vuoi arrivare?").waitFor();
  await sync(page);
  const walter = DB.partners.find(p => p.codice_amway === "7600063");
  check(walter.sponsor_id === "pl52" && DB.partners.find(p => p.codice_amway === "7600061").sponsor_id === walter.id,
    "052: Walter entra tra il Platino e Xena");
  await ctx.close();
}

// 53. I filtri del Gruppo: tutta la mappa, poi si sceglie chi vedere
{
  const mese = oggiStr.slice(0, 7), oggiD = oggiStr;
  DB.partners.push({ id:"fg53", nome:"Filtra Gruppo", sponsor_id:"R", stato:"attivo", chiave:"f5".repeat(16), codice_invito:"FG53FG", codice_amway:"7700001",
    confermato_il:new Date().toISOString(), privacy_accettata_il:"2026-10-01T00:00:00Z", partenza_confermata_il:new Date().toISOString(), creato_il:new Date().toISOString() });
  const g = (id, nome, sp, stato, vpp, perc, ingresso) => {
    DB.partners.push({ id, nome, sponsor_id:sp, stato, gestore_id:stato === "gestito" ? "fg53" : null, codice_amway:"77" + id.slice(-5), codice_invito:id.toUpperCase(),
      confermato_il:stato === "gestito" ? null : new Date().toISOString(), creato_il:new Date().toISOString(), data_iscrizione:ingresso || "2020-01-01" });
    DB.numeri.push({ visto_da:"fg53", partner_id:id, mese, vpp, vpg:vpp, percentuale:perc, linee:[], dati_al:new Date().toISOString() }); };
  g("fga00001", "Alba Alta", "fg53", "gestito", 250, 6, oggiD);
  g("fga00002", "Bruno Basso", "fga00001", "gestito", 50, 0);
  g("fga00003", "Carla Zero", "fg53", "gestito", 0, 0);
  g("fga00004", "Dario App", "fg53", "attivo", 0, 3);
  g("fga00005", "Elio Profondo", "fga00002", "gestito", 0, 0);
  g("fga00006", "Fede Fondo", "fga00005", "gestito", 0, 0);
  ({ ctx, page } = await apri({}, "#chiave=" + "f5".repeat(16)));
  await page.getByText("Ciao Filtra").waitFor(); await apriTappa(page);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-gruppo]");
  await page.locator(".filtri-gruppo").waitFor();
  const testi = (await page.locator(".filtri-gruppo button").allInnerTexts()).map(t => t.trim());
  check(JSON.stringify(testi) === JSON.stringify(["Tutti", "Con VP · 2", "Senza VP · 4", "Oltre 200 VP · 1", "Nuovi · 1", "Usano l'app · 1", "Senza app · 5", "Percentuale · 2"]),
    "Gruppo: i filtri con i conteggi (" + testi.join(" | ") + ")");
  const nomi = async () => (await page.locator(".elenco-filtro li .nome-apri > span:first-child").allInnerTexts()).map(t => t.trim());
  const filtra = async id => { await page.click(`.filtri-gruppo button[data-filtro=${id}]`); await page.waitForTimeout(150); };
  await filtra("con-vp"); check(JSON.stringify(await nomi()) === JSON.stringify(["Alba Alta", "Bruno Basso"]), "Con VP: chi ha fatturato questo mese");
  check(await page.locator(".elenco-filtro li", { hasText:"Bruno Basso" }).getByText("sotto Alba Alta").isVisible(), "l'elenco dice sotto chi sta ognuno");
  await filtra("senza-vp"); check(JSON.stringify(await nomi()) === JSON.stringify(["Elio Profondo", "Fede Fondo", "Carla Zero", "Dario App"]), "Senza VP: chi è a 0");
  await filtra("oltre-200"); check(JSON.stringify(await nomi()) === JSON.stringify(["Alba Alta"]), "Oltre 200 VP");
  await filtra("nuovi"); check(JSON.stringify(await nomi()) === JSON.stringify(["Alba Alta"]) && await page.locator(".elenco-filtro li").getByText(/entrato il/).isVisible(),
    "Nuovi: chi è entrato in Amway questo mese, con la data di ingresso");
  await filtra("app"); check(JSON.stringify(await nomi()) === JSON.stringify(["Dario App"]), "Usano l'app");
  await filtra("senza-app"); check((await nomi()).length === 5 && !(await nomi()).includes("Dario App"), "Senza app");
  await filtra("percentuale"); check(JSON.stringify(await nomi()) === JSON.stringify(["Alba Alta", "Dario App"])
    && await page.locator(".elenco-filtro li", { hasText:"Alba Alta" }).getByText("6%").isVisible(), "Percentuale: dalla più alta, con la percentuale");
  check(await page.evaluate(() => { const f = document.querySelector(".filtri-gruppo"), b = f.querySelector(".btn.on");
    const rf = f.getBoundingClientRect(), rb = b.getBoundingClientRect(); return rb.left >= rf.left - 1 && rb.right <= rf.right + 1; }),
    "il filtro acceso resta in vista nella riga dei filtri");
  await page.fill("#cerca-struttura", "dario");
  await page.waitForTimeout(150);
  check(await page.locator(".elenco-filtro li:visible").count() === 1, "la ricerca lavora dentro il filtro");
  await page.fill("#cerca-struttura", "");
  await page.locator(".card", { hasText:"La mia struttura" }).screenshot({ path: S + "/e2e/53-filtri-gruppo.png" });
  await filtra("tutti");
  check(await page.locator(".albero.struttura:not(.elenco-filtro) li", { hasText:"Bruno Basso" }).count() === 1, "Tutti: torna l'albero");
  // ricerca in profondità: «Linea di … › … › sponsor»; toccando «…» si apre il percorso intero
  await page.fill("#cerca-struttura", "fede");
  const percFede = page.locator(".albero.struttura li", { hasText:"Fede Fondo" }).locator(".percorso");
  check((await percFede.innerText()).replace(/\s+/g, " ").trim() === "Linea di Alba Alta › … › Elio Profondo (sponsor)", "ricerca: il percorso corto (linea, …, sponsor)");
  await percFede.locator("button.puntini").click();
  check((await percFede.innerText()).replace(/\s+/g, " ").trim() === "Linea di Alba Alta › Bruno Basso › Elio Profondo (sponsor)Chiudi ▴"
    && await page.locator("#cerca-struttura").inputValue() === "fede", "ricerca: toccando «…» si apre il percorso intero, la ricerca resta");
  await page.locator(".card", { hasText:"La mia struttura" }).screenshot({ path: S + "/e2e/54-ricerca-percorso.png" });
  await percFede.locator("button.chiudi-percorso").click();
  check((await percFede.innerText()).replace(/\s+/g, " ").trim() === "Linea di Alba Alta › … › Elio Profondo (sponsor)"
    && await page.locator("#cerca-struttura").inputValue() === "fede", "ricerca: «Chiudi» richiude il percorso e torna come prima");
  await page.fill("#cerca-struttura", "");
  await ctx.close();
}

// 55. Persone → Lista: le cerchie (053). Gruppi della lista, una persona in più cerchie, filtro combinato con lo stato
{
  DB.partners.push({ id:"ce53", nome:"Cerchia Prova", sponsor_id:"R", stato:"attivo", chiave:"c5".repeat(16), codice_invito:"CE53CE",
    confermato_il:new Date().toISOString(), privacy_accettata_il:"2026-10-01T00:00:00Z", partenza_confermata_il:new Date().toISOString(), creato_il:new Date().toISOString() });
  const ieri = new Date(Date.now() - 86400000).toISOString();
  DB.persone.push({ id:"cp1", proprietario:"ce53", nome:"Anna Palestra", fase:"lista", esito:null, origine:"palestra", creato_il:ieri },
    { id:"cp2", proprietario:"ce53", nome:"Bea Ufficio", fase:"lista", esito:null, creato_il:ieri },
    { id:"cp3", proprietario:"ce53", nome:"Ciro Chiuso", fase:"piano", esito:"no", creato_il:ieri },
    { id:"cc1", proprietario:"ce53", nome:"Gina Cliente", fase:"chiusura", esito:"cliente", creato_il:ieri },
    { id:"cc2", proprietario:"ce53", nome:"Ugo Cliente", fase:"chiusura", esito:"cliente", creato_il:ieri },
    { id:"cpx", proprietario:"R", nome:"Di Altri", fase:"lista", esito:null, creato_il:ieri });
  DB.cerchie = (DB.cerchie || []).concat([{ id:"cxR", proprietario:"R", nome:"Non mia", creato_il:ieri }]);
  ({ ctx, page } = await apri({}, "#chiave=" + "c5".repeat(16)));
  await page.getByText("Ciao Cerchia").waitFor(); await apriTappa(page);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-persone]");
  check(await page.locator(".cerchie-lista button[data-act=cerchia-nuova]").isVisible()
    && !await page.locator(".cerchie-lista button[data-act=filtro-cerchia]").count(), "Lista: la riga delle cerchie con «+ Cerchia» (le cerchie degli altri non si vedono)");
  // una nuova cerchia: si apre subito «Aggiungi nomi»; la lista resta completa (la cerchia non si accende da sola)
  await page.click("button[data-act=cerchia-nuova]");
  await page.fill(".sheet input[name=nome]", "Palestra");
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Cerchia «Palestra» creata").waitFor();
  check(await page.locator(".sheet h2", { hasText:"Aggiungi a «Palestra»" }).isVisible(), "cerchia creata: si apre subito «Aggiungi nomi»");
  await page.click(".sheet [data-act=chiudi]");
  check(!await page.locator(".cerchie-lista button.on").count() && !await page.getByText("Tutti i nomi").count() && !await page.locator(".cerchia-barra").count()
    && (await page.locator(".persone button[data-act=apri-persona]").count()) === 3, "dopo la cerchia nuova si vede la lista completa");
  // una cerchia vuota scelta lo dice, con il modo di tornare a tutta la lista
  await page.click(".cerchie-lista button[data-act=filtro-cerchia]:has-text('Palestra')");
  check(await page.getByText("La cerchia «Palestra» è ancora vuota.").isVisible(), "cerchia vuota: lo dice invece dei soli zeri");
  await page.click(".cerchia-vuota button:has-text('Mostra tutta la lista')");
  check(!await page.locator(".cerchie-lista button.on").count() && !await page.locator(".cerchia-vuota").count(), "«Mostra tutta la lista» torna a tutti");
  // stesso nome (maiuscole diverse): rifiutato
  await page.click("button[data-act=cerchia-nuova]");
  await page.fill(".sheet input[name=nome]", " palestra ");
  await page.click(".sheet button:has-text('Salva')");
  check(await page.locator(".sheet").getByText("Hai già una cerchia con questo nome.").isVisible(), "due cerchie con lo stesso nome: no");
  await page.fill(".sheet input[name=nome]", "Colleghi");
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Cerchia «Colleghi» creata").waitFor();
  await page.click(".sheet [data-act=chiudi]");
  // «Aggiungi nomi» con le spunte, da dentro la cerchia
  await page.click(".cerchie-lista button[data-act=filtro-cerchia]:has-text('Palestra')");
  await page.click(".cerchia-barra button[data-act=cerchia-aggiungi]");
  check(await page.locator(".sheet h2", { hasText:"Aggiungi a «Palestra»" }).isVisible()
    && await page.locator(".sheet .scelte-cerchia label").count() === 3 && !await page.locator(".sheet").getByText("Di Altri").count(), "Aggiungi nomi: i nomi della mia lista, con le spunte");
  await page.click(".sheet button:has-text('Aggiungi')");
  check(await page.locator(".sheet").getByText("Spunta almeno un nome.").isVisible(), "senza spunte non si aggiunge niente");
  await page.locator(".sheet .scelte-cerchia label", { hasText:"Anna Palestra" }).click();
  await page.locator(".sheet .scelte-cerchia label", { hasText:"Ciro Chiuso" }).click();
  await page.click(".sheet button:has-text('Aggiungi')");
  await page.getByText("2 nomi aggiunti alla cerchia").waitFor();
  // filtro combinato: Tutti + Palestra = Anna e Ciro; In lista + Palestra = solo Anna; Chiusi + Palestra = solo Ciro
  const nomiLista = async () => (await page.locator(".persone button[data-act=apri-persona]").allInnerTexts()).map(t => t.split("\n")[0].trim());
  check(JSON.stringify(await nomiLista()) === JSON.stringify(["Anna Palestra", "Ciro Chiuso"]) && await page.getByText("Tutti · 2").isVisible(),
    "cerchia + Tutti: tutta la cerchia");
  await page.click("button[data-filtro=lista]");
  check(JSON.stringify(await nomiLista()) === JSON.stringify(["Anna Palestra"]) && await page.getByText("Chiusi · 1").isVisible(),
    "cerchia + In lista: solo chi è in tutte e due; i conteggi degli stati contano nella cerchia");
  await page.click("button[data-filtro=chiusi]");
  check(JSON.stringify(await nomiLista()) === JSON.stringify(["Ciro Chiuso"]), "cerchia + Chiusi");
  await page.click("button[data-filtro=lista]");
  await page.locator(".card", { hasText:"La mia lista" }).screenshot({ path: S + "/e2e/55-cerchie.png" });
  // un nome nuovo da dentro la cerchia: la cerchia è già spuntata; si può mettere anche in un'altra
  await page.click("button[data-act=persona-nuova]");
  check(await page.locator(".sheet .cerchie-scelta label", { hasText:"Palestra" }).locator("input").isChecked()
    && !await page.locator(".sheet .cerchie-scelta label", { hasText:"Colleghi" }).locator("input").isChecked(), "+ Nome dentro una cerchia: la cerchia è già spuntata");
  await page.fill(".sheet input[name=nome]", "Dino Due");
  await page.locator(".sheet .cerchie-scelta label", { hasText:"Colleghi" }).click();
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Dino Due nella tua lista").waitFor();
  check(JSON.stringify(await nomiLista()) === JSON.stringify(["Dino Due", "Anna Palestra"]), "il nome nuovo è nella cerchia, in cima");
  await page.click(".cerchie-lista button[data-act=filtro-cerchia]:has-text('Colleghi')");
  check(JSON.stringify(await nomiLista()) === JSON.stringify(["Dino Due"]), "una persona in più cerchie");
  // la scheda dice le cerchie; dalla modifica si toglie da una cerchia
  await page.click("button[data-act=apri-persona]:has-text('Dino Due')");
  const pillCerchie = async () => (await page.locator(".cerchie-persona .pill").allInnerTexts()).map(t => t.trim()).join(" ");
  check(await pillCerchie() === "Colleghi Palestra" && (await page.locator(".cerchie-persona").innerText()).startsWith("Cerchie:"), "la scheda: «Cerchie:» con i nomi");
  await page.click("button.nome-modifica");
  await page.locator(".sheet .cerchie-scelta label", { hasText:"Colleghi" }).click();
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Dati salvati").waitFor();
  check(await pillCerchie() === "Palestra", "togliendo la spunta esce dalla cerchia");
  // dalla scheda: «Cambia le cerchie», spunte e una cerchia nuova
  await page.click(".cerchie-persona button[data-act=persona-cerchie]:has-text('Cambia le cerchie')");
  await page.locator(".sheet h2", { hasText:"Le cerchie di Dino Due" }).waitFor();
  check(await page.locator(".sheet label.chip", { hasText:"Palestra" }).locator("input").isChecked()
    && !await page.locator(".sheet label.chip", { hasText:"Colleghi" }).locator("input").isChecked(), "scheda: le cerchie della Lista, spuntate quelle in cui sta");
  await page.fill(".sheet input[name=nuova]", "Palestra");
  await page.click(".sheet button:has-text('Salva')");
  check(await page.locator(".sheet .errore", { hasText:"Hai già una cerchia con questo nome" }).isVisible(), "scheda: un nome già usato non crea un doppione");
  await page.fill(".sheet input[name=nuova]", "Amici");
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Cerchia «Amici» creata").waitFor();
  check(await pillCerchie() === "Amici Palestra" && await page.locator("h2", { hasText:"Dino Due" }).isVisible(), "scheda: creata la cerchia e la persona è dentro, si resta sulla scheda");
  await page.screenshot({ path: S + "/e2e/55-cerchie-scheda.png" });
  await page.click(".cerchie-persona button[data-act=persona-cerchie]");
  await page.locator(".sheet label.chip", { hasText:"Amici" }).click();
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Cerchie aggiornate").waitFor();
  check(await pillCerchie() === "Palestra", "scheda: togliendo la spunta esce dalla cerchia");
  await page.click(".cerchie-persona button[data-act=persona-cerchie]");
  await page.locator(".sheet label.chip", { hasText:"Amici" }).click();
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Cerchie aggiornate").waitFor();
  check(await pillCerchie() === "Amici Palestra", "scheda: spuntando una cerchia che c'è già ci entra");
  await page.click(".cerchie-persona button[data-act=persona-cerchie]");
  await page.locator(".sheet label.chip", { hasText:"Amici" }).click();
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Cerchie aggiornate").waitFor();
  await page.click("button[data-act=torna-lista]");
  check(await page.locator(".cerchie-lista button.on", { hasText:"Colleghi · 0" }).isVisible() && await page.getByText("La cerchia «Colleghi» è ancora vuota.").isVisible(), "Colleghi ora è vuota");
  // toccando di nuovo la cerchia scelta si torna a tutti
  await page.click(".cerchie-lista button.on");
  check((await nomiLista()).length === 3 && !await page.locator(".cerchia-barra").count(), "ritoccando la cerchia si torna a tutta la lista");
  await page.click("button[data-filtro=tutti]");
  check((await nomiLista()).length === 4 && await page.getByText("Tutti · 4").isVisible(), "Lista: il filtro «Tutti» mostra anche i chiusi");
  await page.click("button[data-filtro=lista]");
  // Importa: più nomi insieme dentro una cerchia
  await page.click(".cerchie-lista button[data-act=filtro-cerchia]:has-text('Colleghi')");
  await page.click("button[data-act=persone-tante]");
  check(await page.locator(".sheet select[name=cerchia]").inputValue() !== "", "Importa: la cerchia scelta è già nel menu");
  await page.fill(".sheet textarea[name=righe]", "Elsa Uno\nFabio Due");
  await page.click(".sheet button:has-text('Aggiungi')");
  await page.getByText("2 nomi aggiunti").waitFor();
  check(JSON.stringify(await nomiLista()) === JSON.stringify(["Elsa Uno", "Fabio Due"]) || JSON.stringify(await nomiLista()) === JSON.stringify(["Fabio Due", "Elsa Uno"]),
    "Importa dentro una cerchia: i nomi entrano nella cerchia");
  // rinomina
  await page.click("button[data-act=cerchia-rinomina]");
  check(await page.inputValue(".sheet input[name=nome]") === "Colleghi", "Rinomina: il nome di adesso");
  await page.fill(".sheet input[name=nome]", "Ufficio");
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Cerchia rinominata").waitFor();
  check(await page.locator(".cerchie-lista button.on", { hasText:"Ufficio · 2" }).isVisible(), "la cerchia rinominata resta scelta");
  // elimina: le persone restano nella lista
  await page.click("button[data-act=cerchia-elimina]");
  await page.getByText("Cerchia «Ufficio» eliminata").waitFor();
  check(!await page.locator(".cerchie-lista button", { hasText:"Ufficio" }).count() && (await nomiLista()).length === 5, "eliminando la cerchia le persone restano");
  await sync(page);
  check(DB.cerchie.some(c => c.id === "cxR") && DB.pc.every(x => x.proprietario === "ce53"), "le cerchie degli altri non si toccano");
  // 054: le cerchie dei Clienti, separate da quelle della Lista
  await page.click("button[data-sez=clienti]");
  const nomiClienti = async () => (await page.locator(".persone button[data-act=apri-cliente] b").allInnerTexts()).map(t => t.trim());
  check(await page.locator(".cerchie-lista button[data-act=cerchia-nuova]").isVisible()
    && !await page.locator(".cerchie-lista button[data-act=filtro-cerchia]").count(), "Clienti: la riga delle cerchie, senza quelle della Lista");
  await page.click("button[data-act=cerchia-nuova]");
  check(await page.locator(".sheet h2", { hasText:"Una nuova cerchia di clienti" }).isVisible(), "Clienti: il foglio della cerchia dei clienti");
  await page.fill(".sheet input[name=nome]", "Palestra");
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Cerchia «Palestra» creata").waitFor();
  check(await page.locator(".sheet h2", { hasText:"Aggiungi a «Palestra»" }).isVisible(), "lo stesso nome della Lista va bene nei Clienti (sono separate)");
  await page.click(".sheet [data-act=chiudi]");
  await page.click(".cerchie-lista button[data-act=filtro-cerchia]:has-text('Palestra')");
  await page.click("button[data-act=cerchia-rinomina]");
  await page.fill(".sheet input[name=nome]", "Bellezza");
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Cerchia rinominata").waitFor();
  await page.click(".cerchia-barra button[data-act=cerchia-aggiungi]");
  check(await page.locator(".sheet .scelte-cerchia label").count() === 2 && !await page.locator(".sheet").getByText("Anna Palestra").count(),
    "Aggiungi clienti: solo i clienti");
  await page.locator(".sheet .scelte-cerchia label", { hasText:"Gina Cliente" }).click();
  await page.click(".sheet button:has-text('Aggiungi')");
  await page.getByText("1 cliente aggiunto alla cerchia").waitFor();
  check(JSON.stringify(await nomiClienti()) === JSON.stringify(["Gina Cliente"]) && await page.getByText("Tutti · 1").isVisible(),
    "Clienti: il filtro della cerchia si combina con gli altri, con i conteggi");
  await page.locator(".card", { hasText:"I miei clienti" }).screenshot({ path: S + "/e2e/56-cerchie-clienti.png" });
  // + Cliente dentro la cerchia: già spuntata; ci sono solo le cerchie dei clienti
  await page.click("button[data-act=cliente-nuovo]");
  check(await page.locator(".sheet .cerchie-scelta label", { hasText:"Bellezza" }).locator("input").isChecked()
    && await page.locator(".sheet .cerchie-scelta label").count() === 1, "+ Cliente: solo le cerchie dei clienti, quella aperta già spuntata");
  await page.fill(".sheet input[name=nome]", "Lia Nuova");
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Lia Nuova tra i tuoi clienti").waitFor();
  check(await page.locator(".cerchie-persona").getByText("Bellezza").isVisible(), "la scheda del cliente: «Cerchie: Bellezza»");
  await page.click("button[data-act=torna-clienti]");
  check((await nomiClienti()).sort().join() === "Gina Cliente,Lia Nuova", "il cliente nuovo è nella cerchia");
  // un cliente che era nella Lista: modificando i dati restano le sue cerchie della Lista
  await sync(page);
  DB.pc.push({ persona_id:"cc2", cerchia_id:DB.cerchie.find(c => c.proprietario === "ce53" && (c.tipo || "lista") === "lista").id, proprietario:"ce53" });
  await ctx.close();
  ({ ctx, page } = await apri({}, "#chiave=" + "c5".repeat(16)));
  await page.getByText("Ciao Cerchia").waitFor(); await apriTappa(page);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=clienti]");
  await page.click("button[data-act=apri-cliente]:has-text('Ugo Cliente')");
  check(!await page.locator(".cerchie-persona .pill").count() && await page.locator(".cerchie-persona button", { hasText:"+ Aggiungi a una cerchia" }).isVisible(),
    "nella scheda del cliente non compaiono le cerchie della Lista; c'è «+ Aggiungi a una cerchia»");
  await page.click(".cerchie-persona button[data-act=persona-cerchie]");
  check(await page.locator(".sheet label.chip").count() === 1 && await page.locator(".sheet label.chip", { hasText:"Bellezza" }).isVisible(),
    "dalla scheda del cliente: solo le cerchie dei clienti");
  await page.fill(".sheet input[name=nuova]", "Casa");
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Cerchia «Casa» creata").waitFor();
  check((await page.locator(".cerchie-persona .pill").allInnerTexts()).join() === "Casa", "il cliente è nella cerchia nuova");
  await sync(page);
  check(DB.cerchie.some(c => c.nome === "Casa" && c.tipo === "clienti" && c.proprietario === "ce53")
    && DB.pc.filter(x => x.persona_id === "cc2").length === 2, "la cerchia nuova è dei clienti; la cerchia della Lista resta");
  await page.click(".cerchie-persona button[data-act=persona-cerchie]");
  await page.locator(".sheet label.chip", { hasText:"Casa" }).click();
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Cerchie aggiornate").waitFor();
  await sync(page);
  check(DB.pc.filter(x => x.persona_id === "cc2").length === 1, "togliendo la spunta esce solo dalla cerchia dei clienti");
  await page.click("button.nome-modifica");
  await page.locator(".sheet .cerchie-scelta label", { hasText:"Bellezza" }).click();
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Dati salvati").waitFor();
  await sync(page);
  check(DB.pc.filter(x => x.persona_id === "cc2").length === 2, "modificando un cliente le sue cerchie della Lista restano");
  // a 360 px la riga delle cerchie scorre, senza andare a capo
  await page.setViewportSize({ width:360, height:780 });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "a 360 px niente scorrimento laterale della pagina");
  await ctx.close();
}

// 57. I contatti si cancellano 24 mesi dopo l'ultimo passo o ordine (055): l'avviso 30 giorni prima, solo per le mie persone
{
  const tra = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  DB.scadenze = [{ persona_id:"cp2", si_cancella_il:tra(12) }, { persona_id:"cc1", si_cancella_il:tra(0) }, { persona_id:"cpx", si_cancella_il:tra(3) }];
  ({ ctx, page } = await apri({}, "#chiave=" + "c5".repeat(16)));
  await page.getByText("Ciao Cerchia").waitFor(); await apriTappa(page);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-persone]");
  const riga = page.locator("button[data-act=apri-persona]", { hasText:"Bea Ufficio" });
  check(await riga.locator(".scade").textContent() === "si cancella tra 12 giorni"
    && !await page.locator("button[data-act=apri-persona]", { hasText:"Anna Palestra" }).locator(".scade").count(),
    "Lista: «si cancella tra 12 giorni» solo su chi scade entro 30 giorni");
  await riga.click();
  check(await page.locator("p.scade").textContent().then(t => t.startsWith("Si cancella tra 12 giorni: nessun passo né ordine da quasi 24 mesi")),
    "scheda: l'avviso dice quando si cancella e perché");
  await page.click("button[data-act=torna-lista]");
  await page.click("button[data-sez=clienti]");
  check(await page.locator("button[data-act=apri-cliente]", { hasText:"Gina Cliente" }).locator(".scade").textContent() === "si cancella stanotte",
    "Clienti: anche un cliente senza ordini da 24 mesi è segnato");
  await page.screenshot({ path: S + "/e2e/57-scadenze.png" });
  check(!errori.length, "scadenze: nessun errore nella pagina");
  await ctx.close();
  DB.scadenze = [];
}

// 58. L'agenda (057, consegna 4): l'icona su ogni riga, «In agenda», la lista di oggi e «Fatto» che chiede com'è andata
{
  const oggiG = new Date().toISOString().slice(0, 10), domaniG = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  DB.persone = (DB.persone || []).filter(x => x.proprietario !== "R").concat([
    { id:"ag1", proprietario:"R", nome:"Agenda Prova", fase:"lista", esito:null, creato_il:"2026-01-01T10:00:00Z" },
    { id:"ag2", proprietario:"R", nome:"Agenda Seconda", fase:"lista", esito:null, creato_il:"2026-01-02T10:00:00Z" }]);
  DB.passi = (DB.passi || []).filter(x => x.proprietario !== "R");
  /* 136: alle 20:45 l'appuntamento delle 21 è nel suo promemoria, quindi in cima con «Fatto» (prima del promemoria sarebbe la
     riga grigia): il telefono parte alle 20:45 di oggi, così il test non dipende dall'ora in cui gira */
  ({ ctx, page } = await apri({ orologio:new Date(`${oggiG}T20:45:00+01:00`) }, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor(); await apriTappa(page);
  check(!(await page.locator(".oggi-lista", { hasText:"Agenda Prova" }).count()), "agenda: chi è solo in lista non è in Io");
  await page.click("button[data-act=vista-persone]");
  await page.click("button[data-sez=lista]").catch(() => {});
  const riga = page.locator(".persone li", { hasText:"Agenda Prova" });
  check(await riga.locator("button.cal[data-act=agenda]").count() === 1, "agenda: l'icona calendario sulla riga della Lista");
  await riga.locator("button.cal").click();
  await page.locator(".sheet h2", { hasText:"In agenda · Agenda" }).waitFor();
  check(await page.locator(".sheet input[name=per][value=contatto]").isChecked() && await page.locator(".sheet input[name=per]").count() === 6,
    "agenda: per chi è in lista propone «Contatto», con i 6 «per cosa» della Lista");
  await page.check(".sheet input[name=per][value=fissare_piano]", { force:true });
  await page.check(`.sheet input[name=quando][value="${oggiG}"]`, { force:true });
  await page.fill(".sheet input[name=ora]", "21:00"); await page.check(".sheet input[name=come][value=telefono]", { force:true });
  await page.screenshot({ path: S + "/e2e/58-agenda.png" });
  await page.click(".sheet button.primary");
  await page.getByText("In agenda: oggi alle 21:00, telefono").waitFor();
  check(await riga.locator(".agenda-testo").innerText().then(t => t.includes("21:00") && t.includes("fissare il piano")),
    "agenda: la riga dice quando, come e per cosa");
  check(await riga.locator("button.cal.on").count() === 1, "agenda: l'icona è accesa");
  // senza giorno non si salva
  await page.locator(".persone li", { hasText:"Agenda Seconda" }).locator("button.cal").click();
  await page.click(".sheet button.primary");
  await page.locator(".sheet .errore", { hasText:"Scegli quando" }).waitFor(); check(true, "agenda: senza giorno chiede quando");
  await page.click(".sheet button[data-act=chiudi]");
  // in Io: entra nella lista di oggi, con «Fatto»
  await page.click("button[data-act=vista-io]");
  const card = page.locator(".card.oggi-lista");
  await card.waitFor();
  check(/chiama Agenda/i.test(await card.locator(".appuntamento-cima .prossima-titolo").innerText()) && await card.locator("button[data-act=agenda-fatto]").count() === 1,
    "Io: chi è in agenda oggi alle 21 è in cima alle 20:45 («Alle 21 chiama Agenda»), con «Fatto»");
  await card.locator("button[data-act=agenda-fatto]").click();
  await page.locator(".sheet h2", { hasText:"Com'è andata con Agenda" }).waitFor();
  check((await page.locator(".sheet .risposte-agenda button").allInnerTexts()).join("|") === "Piano fissato|Non ora|Non risponde", "Fatto: le risposte di «Fissare il piano»");
  await page.screenshot({ path: S + "/e2e/58-com-e-andata.png" });
  // Non risponde: nessun passo, si sceglie un altro giorno
  await page.click(".sheet button[data-r=di_nuovo]");
  await page.locator(".sheet h2", { hasText:"Quando lo risenti?" }).waitFor();
  await sync(page);
  check(!(DB.passi || []).some(x => x.persona_id === "ag1"), "Non risponde: nessun passo segnato");
  await page.click(".sheet button[data-act=chiudi]");
  // Piano fissato: un invito, poi subito «Quando è il piano?»
  await card.locator("button[data-act=agenda-fatto]").click();
  await page.click(".sheet button[data-r=piano_fissato]");
  await page.locator(".sheet h2", { hasText:"Quando è il piano?" }).waitFor();
  check(await page.locator(".sheet input[name=per][value=piano]").isChecked(), "Piano fissato: l'agenda del piano è già pronta");
  await sync(page);
  check((DB.passi || []).some(x => x.persona_id === "ag1" && x.tipo === "invito" && x.reazione === "Sì, appuntamento fissato"), "Piano fissato: nel database un invito");
  await page.check(`.sheet input[name=quando][value="${domaniG}"]`, { force:true });
  await page.click(".sheet button.primary");
  await page.getByText("In agenda: domani").waitFor();
  await sync(page);
  check((() => { const x = DB.persone.find(y => y.id === "ag1"); return x.prossima_per === "piano" && x.prossima_data === domaniG && x.prossima_ora === null; })(),
    "nel database: in agenda per il piano, domani");
  // dalla scheda: Fatto → Piano mostrato
  await page.click("button[data-act=vista-persone]");
  await page.locator("button[data-act=apri-persona]", { hasText:"Agenda Prova" }).click();
  check(await page.locator(".prossima .prossima-dettagli").innerText().then(t => t.includes("piano")), "scheda: «In agenda» con il piano (sotto il giorno)");
  await page.click(".prossima button[data-act=agenda-fatto]");
  await page.click(".sheet button[data-r=piano_mostrato]");
  await page.locator(".sheet h2", { hasText:"Quando lo risenti?" }).waitFor();
  check(await page.locator(".sheet input[name=per][value=followup]").isChecked(), "Piano mostrato: propone il follow-up");
  await page.click(".sheet button[data-act=chiudi]");
  await sync(page);
  check((DB.passi || []).some(x => x.persona_id === "ag1" && x.tipo === "piano") && !DB.persone.find(y => y.id === "ag1").prossima_per,
    "Piano mostrato: un piano nel database e l'agenda libera");
  check(!errori.length, "agenda: nessun errore nella pagina");
  await ctx.close();
}

// 59. La serie (consegna 5): settimana valida con 5 giorni attivi su 7, settimane di fila e record
{
  const lunedi = (() => { const d = new Date(); d.setUTCHours(12, 0, 0, 0); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d; })();
  const g = (sett, i) => { const d = new Date(lunedi); d.setUTCDate(d.getUTCDate() + 7 * sett + i); return d.toISOString().slice(0, 10); };
  const passo = (id, data, tipo) => ({ id, proprietario:"R", persona_id:"ag1", tipo:tipo || "contatto", data, creato_il:data + "T10:00:00Z" });
  DB.passi = (DB.passi || []).filter(x => x.proprietario !== "R").concat(
    /* settimana scorsa: 5 giorni; due settimane fa: 5 giorni (uno con la sola formazione); tre settimane fa: 4 (non vale);
       quattro, cinque e sei settimane fa: 5 giorni (il record è 3) */
    [0, 1, 2, 3, 4].map(i => passo("se1" + i, g(-1, i))),
    [0, 1, 2, 3].map(i => passo("se2" + i, g(-2, i), "piano")),
    [0, 1, 2, 3].map(i => passo("se3" + i, g(-3, i))),
    [-4, -5, -6].flatMap(w => [0, 2, 3, 4, 6].map(i => passo("se" + (-w) + "x" + i, g(w, i)))));
  DB.guidaFatti = [{ partner_id:"R", chiave:"formazione", giorno:g(-2, 5) }];
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor(); await alMese(page);
  const serie = page.locator(".card.serie");
  await serie.waitFor();
  check((await serie.locator(".serie-titolo").innerText()).trim() === "2 settimane di fila", "serie: 2 settimane valide di fila (" + (await serie.locator(".serie-titolo").innerText()).trim() + ")");
  check((await serie.locator(".serie-record").innerText()).trim() === "record: 3", "serie: il record è la serie più lunga dell'ultimo anno");
  check(await serie.locator(".serie-giorni > span").count() === 7 && await serie.locator(".serie-giorni .adesso").count() === 1, "serie: i 7 cerchi della settimana, con oggi");
  check(await page.evaluate(() => { const b = [...document.querySelectorAll(".serie-giorni b")].map(x => x.getBoundingClientRect().top);
    return Math.max(...b) - Math.min(...b) < 1; }), "serie: i cerchi sono tutti alla stessa altezza, anche oggi");
  check((await serie.innerText()).includes("La serie continua se arrivi a 5 entro domenica"), "serie: dice cosa serve questa settimana");
  const ordine = await page.evaluate(() => [...document.querySelectorAll("#app .card")].map(c => c.classList.contains("cruscotto") ? "cruscotto"
    : c.classList.contains("oggi-lista") ? "oggi" : c.classList.contains("serie") ? "serie" : c.classList.contains("mio-mese") ? "mese" : "").filter(Boolean).join(","));
  check(ordine === "cruscotto,mese,serie", "serie in «Il mio mese»: dopo l'anello e i numeri (" + ordine + ")");
  await serie.screenshot({ path: S + "/e2e/59-serie.png" });
  await serie.locator("button[data-act=aiuto][data-k=serie]").click();
  check((await serie.innerText()).includes("almeno 5 giorni su 7"), "serie: il «?» spiega la regola");
  check(!errori.length, "serie: nessun errore nella pagina");
  await ctx.close();
  DB.passi = (DB.passi || []).filter(x => x.proprietario !== "R"); DB.guidaFatti = [];
}

// 60. Consegna 6: il perché per tutti, gli avviati («Per iniziare»: perché e mappa; il punto con l'upline tolto il 12 novembre),
//     i nomi nuovi con la fonte
{
  const giorniFa = n => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  const ora = new Date().toISOString();
  // Ada ha un punto con l'upline salvato prima (fissato per oggi, non fatto): i dati restano, l'app non li mostra più
  DB.partners.push({ id:"av6", nome:"Ada Avviata", sponsor_id:"R", stato:"attivo", chiave:"a6".repeat(16), codice_invito:"AV6AV6", codice_amway:"7900001",
    data_iscrizione:giorniFa(60), privacy_accettata_il:ora, conPercorso:true, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, punto_upline:giorniFa(0) });
  // Gea è avviata e ha un gruppo (Ugo, sotto di lei)
  DB.partners.push({ id:"ag6", nome:"Gea Avviata", sponsor_id:"R", stato:"attivo", chiave:"d6".repeat(16), codice_invito:"AG6AG6", codice_amway:"7900004",
    data_iscrizione:giorniFa(120), privacy_accettata_il:ora, conPercorso:true, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, punto_upline:giorniFa(1) });
  DB.partners.push({ id:"ag6u", nome:"Ugo Sotto", sponsor_id:"ag6", stato:"gestito", gestore_id:"ag6", codice_invito:"AG6UUU", codice_amway:"7900005",
    data_iscrizione:giorniFa(400), creato_il:ora });
  DB.partners.push({ id:"nu6", nome:"Nino Nuovo", sponsor_id:"R", stato:"attivo", chiave:"b6".repeat(16), codice_invito:"NU6NU6", codice_amway:"7900002",
    data_iscrizione:giorniFa(5), privacy_accettata_il:ora, conPercorso:true, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora });
  DB.partners.push({ id:"pe6", nome:"Pia Senzaperche", sponsor_id:"R", stato:"attivo", chiave:"c6".repeat(16), codice_invito:"PE6PE6", codice_amway:"7900003",
    data_iscrizione:giorniFa(90), privacy_accettata_il:ora, conPercorso:true, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora });
  DB.obiettivi = (DB.obiettivi || []).filter(o => o.partner_id !== "pe6").concat([{ partner_id:"pe6", cifra_mese:500, entro:(new Date().getFullYear() + 1) + "-03-01", perche:"" }]);
  // chi è già nell'app con l'obiettivo ma senza perché vede «Da dove parti?» una volta, con i suoi numeri già scritti
  ({ ctx, page } = await apri({}, "#chiave=" + "c6".repeat(16)));
  await page.getByText("Dove vuoi arrivare?").waitFor();
  check(await page.locator("form[data-form=obiettivo] input[name=entro]").inputValue() === (new Date().getFullYear() + 1) + "-03", "senza perché: «Da dove parti?» con il suo obiettivo già scritto");
  await page.fill("form[data-form=obiettivo] input[name=cifra]", "500");
  await page.fill("form[data-form=obiettivo] textarea[name=perche]", "Per i miei figli");
  await page.click("form[data-form=obiettivo] button.primary");
  await page.getByText("Ciao Pia").waitFor();
  await sync(page);
  check(DB.obiettivi.find(o => o.partner_id === "pe6").perche === "Per i miei figli", "il perché è salvato e si entra in Io");
  await ctx.close();
  // l'avviata senza gruppo: il perché è fatto, quindi niente «Per iniziare»; il punto con l'upline non c'è più da nessuna parte
  ({ ctx, page } = await apri({}, "#chiave=" + "a6".repeat(16)));
  await page.getByText("Ciao Ada").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  // (5 dicembre 2026) «Per iniziare» per chi è già in attività: il link personale e la strategia; la mappa solo con un gruppo
  check(await page.locator(".card.per-iniziare li", { hasText:"Salva il tuo link personale" }).count() === 1
    && await page.locator(".card.per-iniziare li", { hasText:"Scegli come lavorare" }).count() === 1
    && !(await page.locator(".card.per-iniziare li", { hasText:"Importa la tua mappa" }).count()), "avviata senza gruppo: «Per iniziare» con il link e la strategia, senza la mappa");
  check(!/punto con la tua upline/i.test(await page.locator("#app").innerText()) && !(await page.locator("[data-act=punto-fissa], [data-act=punto-fatto]").count()),
    "avviata senza gruppo: il punto con l'upline non c'è né in «Per iniziare» né in «La prossima cosa» (anche con un giorno salvato per oggi)");
  check(!(await page.locator(".oggi-lista .prossima-titolo", { hasText:"upline" }).count()), "avviata: «La prossima cosa» non è il punto con l'upline");
  await alMese(page); check(await page.locator(".cruscotto .tessera.nomi-nuovi").isVisible(), "avviata: nel cruscotto la tessera dei nomi nuovi");
  await page.screenshot({ path: S + "/e2e/60-avviata.png", fullPage:true });
  await sync(page);
  check((p => p.punto_upline === giorniFa(0) && !p.punto_upline_fatto)(DB.partners.find(p => p.id === "av6")), "nel database: il punto con l'upline salvato prima resta com'era");
  // un nome nuovo con la fonte
  await page.click("button[data-act=vista-persone]");
  await page.click("button[data-act=persona-nuova]");
  check(await page.locator(".sheet input[name=fonte]").count() === 3, "avviata: «Come lo conosci?» (Lo conoscevo, Di recente, Dai social)");
  await page.fill(".sheet input[name=nome]", "Nome Dal Vivo");
  await page.check(".sheet input[name=fonte][value=dal_vivo]", { force:true });
  await page.click(".sheet button.primary");
  await page.getByText("Nome Dal Vivo nella tua lista").waitFor();
  await page.click("button[data-act=vista-io]"); await alMese(page);
  check((await page.locator(".cruscotto .tessera.nomi-nuovi b").innerText()).trim() === "1" && (await page.locator(".cruscotto .fonti-riga").innerText()).includes("1 incontrato di recente"),
    "il cruscotto conta il nome nuovo e la sua fonte");
  await sync(page);
  check(DB.persone.some(x => x.nome === "Nome Dal Vivo" && x.fonte === "dal_vivo"), "nel database la fonte del nome");
  check(!errori.length, "consegna 6: nessun errore nella pagina");
  await ctx.close();
  // l'avviata con un gruppo: «Per iniziare · 1 di 2» con il perché e la mappa, senza il punto con l'upline
  ({ ctx, page } = await apri({}, "#chiave=" + "d6".repeat(16)));
  await page.getByText("Ciao Gea").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  const pi = page.locator(".card.per-iniziare");
  check(await pi.isVisible() && (await pi.locator(".eyebrow").textContent()).trim() === "Per iniziare · 0 di 3", "avviata con gruppo: «Per iniziare · 0 di 3» (link, mappa, strategia)");
  check(await pi.locator("li[data-k=mappa]:not(.fatto)").count() === 1 && !(await pi.locator("li", { hasText:"Il mio perché" }).count()),
    "avviata con gruppo: la mappa da importare, niente perché");
  check(!/punto con la tua upline/i.test(await page.locator("#app").innerText()) && !(await page.locator("[data-act=punto-fissa], [data-act=punto-fatto]").count()),
    "avviata con gruppo: niente punto con l'upline (anche con un giorno passato salvato)");
  check(!errori.length, "avviata con gruppo: nessun errore nella pagina");
  await ctx.close();
  // il nuovo (iscritto da 5 giorni): niente «Per iniziare» né nomi nuovi (avrà il suo percorso); «Come lo conosci?» sì, come per tutti
  ({ ctx, page } = await apri({}, "#chiave=" + "b6".repeat(16)));
  await page.getByText("Ciao Nino").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  check(!(await page.locator(".card.per-iniziare").count()) && !(await page.locator(".tessera.nomi-nuovi").count()), "nuovo: niente «Per iniziare» né nomi nuovi");
  await page.click("button[data-act=vista-persone]");
  await page.click("button[data-act=persona-nuova]");
  check(await page.locator(".sheet input[name=fonte]").count() === 3, "nuovo: anche lui ha «Come lo conosci?»");
  await ctx.close();
  DB.partners = DB.partners.filter(p => !["av6", "nu6", "pe6", "ag6", "ag6u"].includes(p.id));
}

// 61. Consegna 7: il percorso di partenza di un nuovo, fase per fase, fino alla festa
{
  const giorniFa = n => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10), ora = new Date().toISOString();
  DB.partners.push({ id:"np7", nome:"Nora Partenza", sponsor_id:"R", stato:"attivo", chiave:"d7".repeat(16), codice_invito:"NP7NP7", codice_amway:"7910001",
    data_iscrizione:giorniFa(3), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, conPercorso:true });
  DB.seguimi = (DB.seguimi || []).filter(x => x.partner_id !== "np7");
  const entra = async () => { ({ ctx, page } = await apri({}, "#chiave=" + "d7".repeat(16)));
    await page.getByText("Ciao Nora").waitFor(); if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]"); };
  await entra();
  const pc = page.locator(".card.percorso-partenza");
  check(await pc.isVisible() && !(await page.locator(".card.cruscotto:not(.percorso-partenza)").count()) && !(await page.locator(".primi-passi").count()),
    "nuovo: il percorso al posto del cruscotto e dei Primi passi");
  check((await pc.locator(".spread .small").first().innerText()).trim() === "Fase 2 di 5" && (await pc.locator(".fase-titolo").innerText()).trim() === "Partenza con lo sponsor",
    "fase 2: Partenza con lo sponsor");
  check(await pc.locator("ol.fasi li.poi .lucchetto").count() === 3, "le fasi dopo hanno il lucchetto");
  check((await page.locator(".oggi-lista .prossima-titolo").innerText()).trim() === "Fissa l'incontro con il tuo sponsor", "la prossima cosa viene dal percorso");
  await page.screenshot({ path: S + "/e2e/61-percorso.png", fullPage:true });
  await page.click(".oggi-lista button[data-act=incontro-fissa]");
  await page.locator(".sheet h2", { hasText:"Il primo incontro con il tuo sponsor" }).waitFor();
  const domaniG = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  await page.check(`.sheet input[name=quando][value="${domaniG}"]`, { force:true });
  await page.click(".sheet button.primary");
  await page.getByText("Primo incontro con lo sponsor: domani").waitFor();
  const incontro = pc.locator(".percorso-l li", { hasText:"Primo incontro con il tuo sponsor" });
  check(!(await incontro.evaluate(e => e.classList.contains("fatto"))) && (await incontro.innerText()).includes("fissato per domani")
    && await incontro.locator("button[data-act=incontro-fissa]", { hasText:"Cambia" }).count() === 1, "incontro fissato per domani: niente spunta, «fissato per domani» e «Cambia»");
  check((await pc.locator(".percorso-l li", { hasText:"30 nomi" }).innerText()).includes("0 / 30"), "i 30 nomi: il contatore");
  await sync(page); await ctx.close();
  check(DB.partners.find(p => p.id === "np7").incontro_sponsor === domaniG, "nel database il giorno del primo incontro");
  // 30 nomi → fase 3, il primo ordine
  DB.persone = (DB.persone || []).concat(Array.from({ length:30 }, (_, i) => ({ id:"np7n" + i, proprietario:"np7", nome:"Nome Nora " + (i + 1), fase:"lista", esito:null, creato_il:ora })));
  await entra();
  check((await page.locator(".percorso-partenza .fase-titolo").innerText()).trim() === "Il primo ordine" && (await page.locator(".percorso-ordine").innerText()).includes("0 / 50 VP"),
    "fase 3: il primo ordine, 0 su 50 VP");
  check((await page.locator(".percorso-ordine").innerText()).includes("restano 27 giorni"), "fase 3: i giorni che restano dei 30");
  await ctx.close();
  // 063: un ordine scritto non basta, serve la mappa: la mappa con 60 VP → fase 4, i due binari
  DB.activities.push({ id:"np7o", partner_id:"np7", tipo:"ordine", quantita:1, vp:60, data:giorniFa(1), inserito_il:ora, inserito_da:"np7" });
  await entra();
  check((await page.locator(".percorso-partenza .fase-titolo").innerText()).trim() === "Il primo ordine", "063: un ordine scritto a mano non fa il primo ordine");
  check(!(await page.locator(".ordine-attesa").count()), "063: senza bozza confermata niente «in attesa della mappa»");
  await ctx.close();
  // 063: una bozza confermata che la mappa non mostra ancora: «Ordine confermato · in attesa della mappa», con «!», non spuntato
  DB.ordiniMiei = (DB.ordiniMiei || []).concat([{ id:"np7b", proprietario:"np7", stato:"confermato", data:giorniFa(0), vp:60, attivita_id:null, nome:null,
    persona_id:null, ordine_cliente_id:null, creato_il:ora, confermato_il:ora }]);
  await entra();
  check((await page.locator(".percorso-partenza .fase-titolo").innerText()).trim() === "I due binari"
    && (await page.locator(".percorso-partenza .ordine-attesa").innerText()).replace(/\s+/g, " ").trim() === "! Ordine confermato · in attesa della mappa"
    && await page.locator(".percorso-partenza ol.fasi li.con-attesa:not(.fatta)", { hasText:"Ordine" }).count() === 1,
    "063: bozza confermata: «Ordine confermato · in attesa della mappa» con «!», non spuntato; il percorso va avanti ai due binari (13 novembre)");
  await page.locator(".percorso-partenza").screenshot({ path: S + "/e2e/61-in-attesa-mappa.png" });
  await ctx.close();
  // la mappa mostra il primo ordine, sotto i 50 VP: il passo è fatto, con la nota (scelta di Stefano); niente più 30 giorni
  mappa("np7", 30);
  await entra();
  check((await page.locator(".percorso-partenza .fase-titolo").innerText()).trim() === "I due binari"
    && (await page.locator(".percorso-partenza .ordine-fatto").innerText()).replace(/\s+/g, " ").trim() === "✓ primo ordine · 30 VP sotto i 50 VP della promozione",
    "fase 4: i due binari, con il primo ordine fatto dalla mappa (30 VP, sotto i 50: con la nota)");
  check(await page.locator(".binari .binario:not(.ok)").count() === 2, "fase 4: primo piano e primo cliente ancora da fare");
  await ctx.close();
  // primo piano e primo cliente → la festa, una volta sola
  DB.activities.push({ id:"np7p", partner_id:"np7", tipo:"piano", quantita:1, data:giorniFa(0), inserito_il:ora },
    { id:"np7c", partner_id:"np7", tipo:"cliente", quantita:1, data:giorniFa(0), inserito_il:ora });
  await entra();
  const festa = page.locator(".festa");
  await festa.waitFor();
  check((await festa.locator("h1").innerText()).replace(/\s+/g, " ").trim() === "Si parte, Nora!" && await festa.locator(".festa-l li").count() === 3, "la festa: i tre passi che contano");
  await page.screenshot({ path: S + "/e2e/61-festa.png" });
  check(await festa.locator("button").count() === 1 && (await festa.locator("button").innerText()).trim() === "Vai alla scheda Oggi"
    && (await festa.innerText()).includes("lo togli dal Profilo"), "la festa: un solo pulsante, il Seguimi si toglie dal Profilo");
  check(await festa.locator(".festa-tutta-app").innerText() === "Ora hai tutta l'app.", "84: la festa dice anche «Ora hai tutta l'app.»");
  await festa.locator("button[data-act=festa-fine]").click();
  await festa.waitFor({ state:"detached" });
  await page.getByText("Seguimi attivo").waitFor();
  await alMese(page); check(await page.locator(".card.cruscotto:not(.percorso-partenza)").isVisible() && !(await page.locator(".percorso-partenza").count()), "dopo la festa: il cruscotto di tutti, in «Il mio mese»");
  check(await page.locator("button[data-act=sez-io][data-sez=guida]").isVisible(), "84: dopo la festa tutta l'app («Il mio mese» c'è)");
  await sync(page);
  check(!!DB.partners.find(p => p.id === "np7").partenza_completata_il && DB.seguimi.some(x => x.partner_id === "np7" && x.attivo), "nel database: partenza completata e Seguimi acceso da solo");
  check(!errori.length, "percorso: nessun errore nella pagina");
  await ctx.close();
  await entra();
  check(!(await page.locator(".festa").count()), "la festa si vede una volta sola");
  await ctx.close();
  DB.partners = DB.partners.filter(p => p.id !== "np7"); DB.persone = DB.persone.filter(x => x.proprietario !== "np7");
  DB.activities = DB.activities.filter(a => a.partner_id !== "np7"); DB.numeri = DB.numeri.filter(x => x.partner_id !== "np7");
  DB.ordiniMiei = (DB.ordiniMiei || []).filter(x => x.proprietario !== "np7");
}

// 62. Consegna 8: lo sponsor e i suoi nuovi (in partenza, etichetta Nuovo, filtro, scheda con e senza app)
{
  const giorniFa = n => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10), ora = new Date().toISOString();
  DB.partners.push({ id:"sp8n", nome:"Sara Nuova", sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:"e8".repeat(16), codice_invito:"SP8NNN", codice_amway:"7920001",
    data_iscrizione:giorniFa(3), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, conPercorso:true });
  DB.partners.push({ id:"sp8a", nome:"Aldo Avviato", sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:"f8".repeat(16), codice_invito:"SP8AAA", codice_amway:"7920002",
    data_iscrizione:giorniFa(200), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, conPercorso:true });
  DB.partners.push({ id:"sp8g", nome:"Gino Mappa", sponsor_id:"R", stato:"gestito", gestore_id:"R", codice_invito:"SP8GGG", codice_amway:"7920003",
    data_iscrizione:giorniFa(6), creato_il:ora, conPercorso:true });
  // Aldo ha un gruppo (Carlo); Silvio è avviato senza gruppo, con un punto con l'upline salvato prima e non fatto
  DB.partners.push({ id:"sp8c", nome:"Carlo Sottoaldo", sponsor_id:"sp8a", stato:"gestito", gestore_id:"sp8a", codice_invito:"SP8CCC", codice_amway:"7920004",
    data_iscrizione:giorniFa(500), creato_il:ora });
  DB.partners.push({ id:"sp8s", nome:"Silvio Senzagruppo", sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:"g8".repeat(16), codice_invito:"SP8SSS", codice_amway:"7920005",
    data_iscrizione:giorniFa(200), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, conPercorso:true, punto_upline:giorniFa(2) });
  mappa("sp8g", 0);   // 063: nella mappa del mese, ancora senza ordine
  DB.obiettivi = (DB.obiettivi || []).filter(o => !["sp8n", "sp8a", "sp8s"].includes(o.partner_id))
    .concat(["sp8n", "sp8a", "sp8s"].map(id => ({ partner_id:id, cifra_mese:300, entro:"2027-06-01", perche:"Segreto suo" })));
  DB.persone = (DB.persone || []).concat(Array.from({ length:12 }, (_, i) => ({ id:"sp8p" + i, proprietario:"sp8n", nome:"Nome Sara " + i, fase:"lista", esito:null, creato_il:ora })));
  DB.partenzaTolti = [];
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-gruppo]");
  const np = page.locator(".card.nuovi-partenza");
  await np.waitFor();
  const riga = n => np.locator(".partenze-l li", { hasText:n });
  check(await riga("Sara Nuova").count() === 1 && await riga("Aldo Avviato").count() === 1 && !(await riga("Gino Mappa").count()),
    "sponsor: i nuovi in partenza, solo chi ha invitato e usa l'app");
  check((await riga("Sara Nuova").innerText()).includes("Fase 2 di 5") && (await riga("Sara Nuova").innerText()).includes("Manca: la data del vostro primo incontro · Lista 12 / 30"),
    "il nuovo: fase 2 di 5 e cosa manca");
  check((await riga("Aldo Avviato").innerText()).includes("Per iniziare 1 di 2") && await riga("Aldo Avviato").locator(".barre-partenza i").count() === 2,
    "l'avviato con gruppo: per iniziare 1 di 2 (perché e mappa)");
  check(!(await riga("Silvio Senzagruppo").count()), "l'avviato senza gruppo con il perché: non è tra i nuovi in partenza (il punto con l'upline non conta più)");
  check(!/punto con la sua upline/i.test(await np.innerText()), "nei nuovi in partenza niente punto con l'upline");
  check(!(await np.innerText()).includes("Segreto suo") && !(await np.innerText()).includes("Nome Sara"), "mai il perché né i nomi della sua Lista");
  await page.screenshot({ path: S + "/e2e/62-sponsor.png", fullPage:true });
  // la × con Annulla, poi di nuovo
  await riga("Aldo Avviato").locator("button[data-act=togli-partenza]").click();
  await page.locator("#toast button[data-act=annulla]").click();
  await riga("Aldo Avviato").waitFor(); check(true, "×: Annulla lo rimette");
  await riga("Aldo Avviato").locator("button[data-act=togli-partenza]").click();
  await page.getByText("non è più tra i nuovi in partenza").waitFor();
  check(!(await riga("Aldo Avviato").count()), "× lo toglie dai nuovi in partenza");
  await sync(page);
  check(DB.partenzaTolti.some(x => x.partner_id === "R" && x.nuovo_id === "sp8a" && x.fase === 1), "nel database: chi è stato tolto e a che punto era");
  // l'etichetta Nuovo e il filtro Nuovi
  const struttura = page.locator(".albero.struttura").first();
  check((await struttura.locator("li", { hasText:"Sara Nuova" }).locator(".pill.nuovo").innerText()).trim() === "Nuovo · 27 gg"
    && (await struttura.locator("li", { hasText:"Gino Mappa" }).locator(".pill.nuovo").innerText()).trim() === "Nuovo · 24 gg"
    && !(await struttura.locator("li", { hasText:"Aldo Avviato" }).locator(".pill.nuovo").count()), "struttura: «Nuovo · N gg» per gli iscritti da meno di 30 giorni");
  await page.click("button[data-act=filtro-gruppo][data-filtro=nuovi]");
  check((await page.locator(".elenco-filtro li").allInnerTexts()).filter(t => /Sara Nuova|Gino Mappa|Aldo Avviato/.test(t)).length === 2, "filtro Nuovi: gli iscritti da meno di 30 giorni");
  await page.click("button[data-act=filtro-gruppo][data-filtro=tutti]");
  // la scheda del nuovo con l'app: il percorso
  await np.locator("button[data-act=apri-scheda][data-id=sp8n]").click();
  const ps = page.locator(".card.partenza-scheda");
  await ps.waitFor();
  check((await ps.locator(".eyebrow").innerText()).toLowerCase().includes("fase 2 di 5") && await ps.locator(".percorso-scheda li").count() === 5
    && await ps.locator(".percorso-scheda li.fatto", { hasText:"Il suo perché" }).count() === 1, "scheda del nuovo: il percorso, fase per fase");
  await page.screenshot({ path: S + "/e2e/62-scheda-nuovo.png", fullPage:true });
  // la scheda del nuovo senza app: il primo ordine dalla mappa e l'invito
  await page.click("button[data-act=vista-gruppo]");
  await page.locator(".albero.struttura li", { hasText:"Gino Mappa" }).locator("button[data-act=apri-scheda]").click();
  await ps.waitFor();
  check((await ps.innerText()).includes("0 / 50 VP") && (await ps.innerText()).includes("restano 24 giorni") && await ps.locator("button[data-act=invita]").isVisible(),
    "scheda senza app: il primo ordine e «Invitalo in Growup»");
  check(!errori.length, "sponsor: nessun errore nella pagina");
  await ctx.close();
  // l'avviato tolto torna se va avanti: importa la sua mappa, e ha finito «Per iniziare»
  mappa("sp8c", 0, null, { visto_da:"sp8a" });
  DB.partners.find(p => p.id === "sp8n").incontro_sponsor = giorniFa(-1);
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-gruppo]");
  check(!(await page.locator(".nuovi-partenza li", { hasText:"Aldo Avviato" }).count()), "l'avviato che ha finito «Per iniziare» non c'è più");
  check((await page.locator(".nuovi-partenza li", { hasText:"Sara Nuova" }).innerText()).includes("Manca: Lista 12 / 30"), "incontro fissato: manca solo la Lista");
  await ctx.close();
  // 063: la mappa mostra il primo ordine di Sara (30 VP, sotto i 50): «ordine ✓», niente più giorni; nella scheda la nota
  mappa("sp8n", 30);
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-gruppo]");
  check((await page.locator(".albero.struttura").first().locator("li", { hasText:"Sara Nuova" }).locator(".pill.nuovo").innerText()).trim() === "Nuovo · sotto i 50",
    "063: struttura: il primo ordine dalla mappa sotto i 50 → «Nuovo · sotto i 50», senza ✓ (4 dicembre 2026)");
  await page.locator(".card.nuovi-partenza button[data-act=apri-scheda][data-id=sp8n]").click();
  await page.locator(".card.partenza-scheda").waitFor();
  check((await page.locator(".percorso-scheda li", { hasText:"Il primo ordine" }).innerText()).includes("fatto · 30 VP, sotto i 50 VP della promozione")
    && await page.locator(".percorso-scheda li.fatto", { hasText:"Il primo ordine" }).count() === 1, "063: scheda del nuovo: il primo ordine fatto, con la nota");
  await ctx.close();
  DB.numeri = DB.numeri.filter(x => !["sp8n", "sp8g", "sp8c"].includes(x.partner_id));
  DB.partners = DB.partners.filter(p => !["sp8n", "sp8a", "sp8g", "sp8c", "sp8s"].includes(p.id)); DB.persone = DB.persone.filter(x => x.proprietario !== "sp8n");
}

// 63. Consegna 9: i traguardi grandi a tutto schermo (il primo cliente e la nuova tappa, dall'app)
{
  DB.traguardiAperti = true;
  const ora = new Date().toISOString();
  DB.partners.push({ id:"tr9", nome:"Tea Traguardo", sponsor_id:"R", stato:"attivo", chiave:"a9".repeat(16), codice_invito:"TR9TR9", codice_amway:"7930001",
    data_iscrizione:new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora });
  ({ ctx, page } = await apri({}, "#chiave=" + "a9".repeat(16)));
  await page.getByText("Ciao Tea").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-persone]");
  await page.click("button[data-sez=clienti]");
  await page.click("button[data-act=cliente-nuovo]");
  await page.fill(".sheet input[name=nome]", "Lucia Cliente");
  await page.click(".sheet button.primary");
  const tr = page.locator(".festa.traguardo");
  await tr.waitFor();
  check((await tr.locator("h1").innerText()).replace(/\s+/g, " ").trim() === "Il tuo primo cliente!" && (await tr.innerText()).includes("Lucia Cliente")
    && await tr.locator("button").count() === 1, "il primo cliente: a tutto schermo, con il nome e un solo pulsante");
  await page.screenshot({ path: S + "/e2e/63-primo-cliente.png" });
  await tr.locator("button[data-act=traguardo-chiudi]").click();
  await tr.waitFor({ state:"detached" }); check(true, "Continua chiude il traguardo");
  await ctx.close();
  ({ ctx, page } = await apri({}, "#chiave=" + "a9".repeat(16)));
  await page.getByText("Ciao Tea").waitFor();
  await page.waitForTimeout(400);
  check(!(await page.locator(".festa.traguardo").count()), "il traguardo si vede una volta sola");
  // la tappa raggiunta: la mappa con il primo ordine da 60 VP chiude «Primo ordine», a tutto schermo con la prossima (Primi clienti)
  const tr2 = page.locator(".festa.traguardo");
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await mappaIn(page, "tr9", 60);
  await tr2.waitFor();
  check((await tr2.locator("h1").innerText()).trim() === "Primo ordine" && (await tr2.innerText()).includes("Il tuo percorso va avanti, Tea")
    && (await tr2.locator(".eyebrow").first().textContent()).trim().startsWith("Tappa raggiunta") && (await tr2.innerText()).includes("Primi clienti"),
    "la tappa raggiunta a tutto schermo, con la prossima");
  await page.screenshot({ path: S + "/e2e/63-tappa.png" });
  await tr2.locator("button").click();
  await tr2.waitFor({ state:"detached" });
  check(!errori.length, "traguardi: nessun errore nella pagina");
  await ctx.close();
  DB.partners = DB.partners.filter(p => p.id !== "tr9"); DB.persone = (DB.persone || []).filter(x => x.proprietario !== "tr9");
  DB.numeri = (DB.numeri || []).filter(x => x.partner_id !== "tr9");
  DB.traguardiAperti = false;
}

// 64. «Da riprendere» (061): il contatto avviato fermo da 14 giorni, «Ricordamelo tra 30 giorni», «Chiudi contatto»
{
  DB.partners.push({ id:"dr61", nome:"Riprendi Prova", sponsor_id:"R", stato:"attivo", chiave:"d6".repeat(16), codice_invito:"DR61DR",
    confermato_il:new Date().toISOString(), privacy_accettata_il:"2026-10-01T00:00:00Z", partenza_confermata_il:new Date().toISOString(), creato_il:new Date().toISOString() });
  const giorniFa = n => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10), piu = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  const vecchio = new Date(Date.now() - 60 * 86400000).toISOString();
  DB.persone.push({ id:"dr1", proprietario:"dr61", nome:"Fermo Sedici", fase:"invitato", esito:null, creato_il:vecchio },
    { id:"dr2", proprietario:"dr61", nome:"Fresco Cinque", fase:"contattato", esito:null, creato_il:vecchio },
    { id:"dr3", proprietario:"dr61", nome:"Mai Contattato", fase:"lista", esito:null, creato_il:vecchio },
    { id:"dr4", proprietario:"dr61", nome:"Fermo Con Agenda", fase:"piano", esito:null, creato_il:vecchio, prossima_data:piu(3), prossima_per:"followup" },
    { id:"dr5", proprietario:"dr61", nome:"Chiuso Da Risentire", fase:"contattato", esito:"senza_risposta", creato_il:vecchio, prossima_data:giorniFa(0), prossima_per:"contatto" });
  DB.passi = (DB.passi || []).concat([
    { id:"drp1", proprietario:"dr61", persona_id:"dr1", tipo:"contatto", data:giorniFa(25), creato_il:vecchio },
    { id:"drp2", proprietario:"dr61", persona_id:"dr1", tipo:"invito", data:giorniFa(16), creato_il:vecchio },
    { id:"drp3", proprietario:"dr61", persona_id:"dr2", tipo:"contatto", data:giorniFa(5), creato_il:vecchio },
    { id:"drp4", proprietario:"dr61", persona_id:"dr4", tipo:"piano", data:giorniFa(30), creato_il:vecchio },
    { id:"drp5", proprietario:"dr61", persona_id:"dr5", tipo:"contatto", data:giorniFa(200), creato_il:vecchio },
    { id:"drp6", proprietario:"dr61", persona_id:"dr5", tipo:"chiusura", esito:"senza_risposta", data:giorniFa(183), creato_il:vecchio }]);
  ({ ctx, page } = await apri({}, "#chiave=" + "d6".repeat(16)));
  await page.getByText("Ciao Riprendi").waitFor(); await apriTappa(page);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-persone]");
  const riga = nome => page.locator(".persone li", { has:page.locator("button[data-act=apri-persona]", { hasText:nome }) });
  check(await riga("Fermo Sedici").evaluate(e => e.classList.contains("fermo")) && (await riga("Fermo Sedici").innerText()).includes("fermo da 16 giorni"),
    "Lista: il contatto avviato senza passi da 16 giorni ha la riga ambra, «fermo da 16 giorni»");
  check(!await riga("Fresco Cinque").evaluate(e => e.classList.contains("fermo")) && !await riga("Mai Contattato").evaluate(e => e.classList.contains("fermo"))
    && !await riga("Fermo Con Agenda").evaluate(e => e.classList.contains("fermo")),
    "Lista: non sono fermi chi ha un passo recente, chi non è mai stato contattato e chi ha una data in agenda");
  await page.click("button[data-filtro=riprendere]");
  const nomi = async () => (await page.locator(".persone button[data-act=apri-persona] b").allInnerTexts()).map(t => t.trim()).sort().join();
  check(await nomi() === "Chiuso Da Risentire,Fermo Sedici", "Da riprendere: i fermi e i chiusi senza risposta con il promemoria arrivato");
  check((await riga("Chiuso Da Risentire").innerText()).includes("Chiuso senza risposta"), "Da riprendere: il chiuso senza risposta lo dice");
  await page.screenshot({ path: S + "/e2e/64-da-riprendere.png" });
  // la scheda del contatto fermo: il riquadro ambra e «Ricordamelo tra 30 giorni»
  await page.click("button[data-act=apri-persona]:has-text('Fermo Sedici')");
  const box = page.locator(".fermo-box");
  check((await box.innerText()).replace(/\s+/g, " ").includes("Nessun passo da 16 giorni. L'ultimo è «Invito» del"),
    "scheda: il riquadro dice da quanti giorni è fermo e qual è l'ultimo passo");
  await page.screenshot({ path: S + "/e2e/64-scheda-ferma.png" });
  await box.locator("button[data-act=ricordamelo]").click();
  await page.getByText("è in agenda").waitFor();
  await sync(page);
  check(DB.persone.find(x => x.id === "dr1").prossima_data === piu(30) && DB.persone.find(x => x.id === "dr1").prossima_per === "piano",
    "Ricordamelo: in agenda tra 30 giorni, per il passo che viene dopo");
  check(!await page.locator(".fermo-box").count() && await page.locator(".prossima .agenda-testo").isVisible(), "Ricordamelo: niente più riquadro ambra, la data è in agenda");
  await page.click("button[data-act=torna-lista]");
  check(await nomi() === "Chiuso Da Risentire", "Ricordamelo: esce da «Da riprendere» fino a quel giorno");
  // chiudi contatto: senza risposta, con il promemoria tra 6 mesi
  await page.click("button[data-filtro=tutti]");
  DB.persone.find(x => x.id === "dr2").prossima_data = null;
  DB.passi.find(x => x.id === "drp3").data = giorniFa(20);
  await ctx.close();
  ({ ctx, page } = await apri({}, "#chiave=" + "d6".repeat(16)));
  await page.getByText("Ciao Riprendi").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await alMese(page); await page.click("button[data-act=apri-dopo]");
  check((await page.locator("#app").innerText()).includes("fermo da 20 giorni") && await page.locator(".persone li.fermo").count() >= 1, "in «Il mio mese» (prossimi giorni e in corso) anche il contatto fermo è in ambra");
  await page.click("button[data-act=vista-persone]");
  await page.click("button[data-act=apri-persona]:has-text('Fresco Cinque')");
  await page.click(".fermo-box button[data-act=chiudi-contatto]");
  await page.locator(".sheet h2", { hasText:"Chiudi il contatto con Fresco" }).waitFor();
  check(await page.locator(".sheet input[name=ricorda][value=si]").isChecked() && (await page.locator(".sheet").innerText()).includes("non è un «No»"),
    "Chiudi contatto: spiega che non è un No, e propone il promemoria tra 6 mesi");
  await page.screenshot({ path: S + "/e2e/64-chiudi.png" });
  await page.click(".sheet button:has-text('Chiudi contatto')");
  await page.getByText("Chiuso senza risposta: te lo ricordo il").waitFor();
  await sync(page);
  const sei = (() => { const d = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + 6); return d.toISOString().slice(0, 10); })();
  const fr = DB.persone.find(x => x.id === "dr2");
  check(fr.esito === "senza_risposta" && fr.prossima_data === sei && fr.prossima_per === "contatto"
    && DB.passi.some(x => x.persona_id === "dr2" && x.tipo === "chiusura" && x.esito === "senza_risposta"), "Chiudi contatto: esito «senza risposta» e promemoria in agenda tra 6 mesi");
  check(await page.locator(".card .pill", { hasText:"Chiuso senza risposta" }).isVisible() && await page.locator(".card", { hasText:"I passi" }).getByText("Chiusura · Chiuso senza risposta").isVisible(),
    "la scheda dice «Chiuso senza risposta», anche tra i passi");
  await page.click("button[data-act=torna-lista]");
  await page.click("button[data-filtro=chiusi]");
  check((await nomi()).includes("Fresco Cinque"), "il chiuso senza risposta è tra i Chiusi");
  // anche dalla chiusura normale, senza promemoria
  await page.click("button[data-filtro=tutti]");
  await page.click("button[data-act=apri-persona]:has-text('Fermo Con Agenda')");
  await page.click("button[data-act=passo]"); await page.click(".sheet button[data-tipo=chiusura]");
  await page.click(".sheet label.chip:has-text('Chiuso senza risposta')");
  check(await page.locator(".sheet [data-per-esito=senza_risposta]").isVisible(), "chiusura normale: con «Chiuso senza risposta» la domanda dei 6 mesi");
  await page.click(".sheet [data-per-esito=senza_risposta] label.chip:has-text('Non serve')");
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Chiusura · Chiuso senza risposta segnato").waitFor();
  await sync(page);
  check(DB.persone.find(x => x.id === "dr4").esito === "senza_risposta" && !DB.persone.find(x => x.id === "dr4").prossima_data, "chiusura senza promemoria: nessuna data in agenda");
  await page.setViewportSize({ width:360, height:780 });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "a 360 px niente scorrimento laterale");
  check(!errori.length, "Da riprendere: nessun errore nella pagina");
  await ctx.close();
  DB.partners = DB.partners.filter(p => p.id !== "dr61"); DB.persone = DB.persone.filter(x => x.proprietario !== "dr61");
  DB.passi = DB.passi.filter(x => x.proprietario !== "dr61");
}

// 65. Leggibilità (grafica 7, punto 1): i testi grigi, l'ambra e il verde almeno 4,5:1 nei due temi, su tutti i fondi
{
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  const misura = async tema => page.evaluate(t => {
    const r = document.documentElement; if(t) r.setAttribute("data-theme", t); else r.removeAttribute("data-theme");
    const v = n => getComputedStyle(r).getPropertyValue(n).trim();
    const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const testi = t === "dark" ? ["--ink2", "--ink3"] : ["--ink2", "--ink3", "--giallo", "--verde"], fondi = ["--bg", "--card", "--traccia", "--accent-wash"];
    const out = [];
    for(const a of testi) for(const b of fondi) out.push([a, b, Math.round(cr(v(a), v(b)) * 100) / 100]);
    r.removeAttribute("data-theme"); return out; }, tema);
  for(const tema of [null, "dark"]){
    const m = await misura(tema), sotto = m.filter(x => x[2] < 4.5);
    check(!sotto.length, `tema ${tema ? "scuro" : "chiaro"}: testi grigi, ambra e verde almeno 4,5:1 su tutti i fondi${sotto.length ? " (" + sotto.map(x => x.join(" ")).join("; ") + ")" : ""}`);
  }
  await ctx.close();
}

// 66. Leggibilità (grafica 7, punto 2): a 360 px nessun pulsante, filtro o etichetta va a capo, in tutte le pagine
{
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  /* un pulsante (o un'etichetta) va a capo se il suo testo sta su più righe; i pulsanti fatti di più righe di proposito
     (nome + numeri sotto) hanno un <br> o un figlio a blocco e non contano */
  const aCapo = async dove => page.evaluate(dove => {
    const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
    const out = [];
    for(const e of document.querySelectorAll("#app button, #app .btn, #app .pill, .barra button, nav button")){
      if(!vis(e) || e.closest(".sheet") || e.querySelector("br, .small, small, b + span, span.grow, div")) continue;
      if([...e.children].some(c => ["block", "flex", "grid"].includes(getComputedStyle(c).display))) continue;
      const rg = document.createRange(); rg.selectNodeContents(e);
      /* le righe del testo: un pezzo che inizia sotto la fine del precedente è una riga nuova */
      const rr = [...rg.getClientRects()].filter(r => r.width > 1).sort((x, y) => x.top - y.top);
      let righe = rr.length ? 1 : 0, fondo = rr.length ? rr[0].bottom : 0;
      for(const r of rr){ if(r.top >= fondo - 2){ righe++; fondo = r.bottom; } else fondo = Math.max(fondo, r.bottom); }
      if(righe > 1) out.push(dove + ": «" + e.textContent.replace(/\s+/g, " ").trim().slice(0, 40) + "»");
    }
    if(document.documentElement.scrollWidth > 360) out.push(dove + ": la pagina scorre di lato");
    /* il nome nelle righe della struttura e degli inviti non si stringe sotto i 100 px */
    for(const n of document.querySelectorAll("#app .albero li .nome, #app .oggi.inviti li>.grow"))
      if(vis(n) && n.getBoundingClientRect().width < 100) out.push(dove + ": nome stretto «" + n.textContent.replace(/\s+/g, " ").trim().slice(0, 30) + "»");
    return out; }, dove);
  const trovati = [];
  const giro = async (dove, fai) => { await fai(); await page.waitForTimeout(150); const t = await aCapo(dove); trovati.push(...t);
    if(t.length || /^(Gruppo|Persone · Target|Io · il mio giorno)$/.test(dove)) await page.screenshot({ path: S + "/e2e/66-" + dove.replace(/[^a-z]+/gi, "-") + ".png", fullPage:true }); };
  await giro("Io · il mio giorno", async () => {});
  { const xs = await page.locator("#app button.x").evaluateAll(l => l.map(b => { const c = getComputedStyle(b); return c.borderRadius + " " + c.width; }));
    check(!xs.length || xs.every(x => x === "50% 38px"), "le × sono tutte rotonde e uguali (" + [...new Set(xs)].join(", ") + ")"); }
  await giro("Io · Verifica", async () => page.click(".sezioni-io button[data-sez=guida]"));
  await giro("Obiettivo", async () => page.click("button[data-act=vista-obiettivo]"));
  await giro("Persone · Lista", async () => { await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]"); });
  if(await page.locator("button[data-act=apri-persona]").count())
    await giro("Persone · scheda", async () => page.locator("button[data-act=apri-persona]").first().click());
  await giro("Persone · Clienti", async () => { if(await page.locator("button[data-act=torna-lista]").count()) await page.click("button[data-act=torna-lista]");
    await page.click("button[data-sez=clienti]"); });
  if(await page.locator("button[data-act=apri-cliente]").count())
    await giro("Clienti · scheda", async () => page.locator("button[data-act=apri-cliente]").first().click());
  await giro("Persone · Target", async () => { if(await page.locator("button[data-act=torna-clienti]").count()) await page.click("button[data-act=torna-clienti]");
    await page.click("button[data-sez=target]"); });
  await giro("Gruppo", async () => page.locator("button[data-act=vista-gruppo]").first().click());
  if(await page.locator("button[data-act=apri-scheda]").count())
    await giro("Gruppo · scheda", async () => page.locator("button[data-act=apri-scheda]").first().click());
  await giro("Profilo", async () => page.click("button[data-act=vista-profilo]"));
  console.log("A CAPO A 360 PX:\n" + [...new Set(trovati)].join("\n"));
  check(!trovati.length, "a 360 px niente va a capo (" + [...new Set(trovati)].length + ")");
  await ctx.close();
}

// 67. I campi non si svuotano più quando l'app ridisegna lo schermo (tornando sull'app, o cambiando una scelta nel foglio)
{
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
  await page.click("button[data-act=persona-nuova]");
  await page.fill(".sheet input[name=nome]", "Prova Campo");
  await page.fill(".sheet input[name=contatto]", "333 1234567");
  await page.focus(".sheet input[name=contatto]");
  /* si va su WhatsApp e si torna: l'app ricarica i dati e ridisegna */
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.waitForTimeout(1200);
  check(await page.inputValue(".sheet input[name=nome]") === "Prova Campo" && await page.inputValue(".sheet input[name=contatto]") === "333 1234567",
    "tornando sull'app quello che si stava scrivendo resta");
  check(await page.evaluate(() => document.activeElement && document.activeElement.name) === "contatto", "e il cursore resta nel campo dove si scriveva");
  await page.click(".sheet [data-act=chiudi]");
  /* nel foglio del passo: scritta la nota, cambiando il tipo di passo il foglio si ridisegna e la nota resta */
  await page.locator("button[data-act=apri-persona]").first().click();
  await page.click("button[data-act=passo]");
  await page.fill(".sheet input[name=nota]", "nota che resta");
  const tipi = await page.locator(".sheet button[data-act=tipo-passo]:not(.on)").evaluateAll(l => l.map(b => b.dataset.tipo).filter(t => t !== "nota"));
  await page.click(`.sheet button[data-act=tipo-passo][data-tipo=${tipi[0]}]`);
  await page.locator(`.sheet button[data-act=tipo-passo][data-tipo=${tipi[0]}].on`).waitFor();
  check(await page.inputValue(".sheet input[name=nota]") === "nota che resta", "cambiando il tipo di passo la nota scritta resta");
  await page.click(".sheet [data-act=chiudi]");
  /* riaprendo il foglio, invece, è vuoto: si riparte da capo */
  await page.click("button[data-act=passo]");
  check(await page.inputValue(".sheet input[name=nota]") === "", "riaprendo il foglio i campi ripartono vuoti");
  check(!errori.length, "campi: nessun errore nella pagina");
  await ctx.close();
}

// 68. La versione di prova (prova/): l'app vera con dati inventati, senza database; l'app vera sullo stesso telefono resta intatta
{
  const c = await browser.newContext({ viewport:{ width:390, height:844 }, locale:"it-IT", timezoneId:"Europe/Rome", reducedMotion:"reduce" });
  const pg = await c.newPage();
  const fuori = [], err = [];
  pg.on("request", r => { if(!r.url().startsWith("http://127.0.0.1:8765/")) fuori.push(r.url()); });
  pg.on("pageerror", e => err.push(String(e))); pg.on("console", m => { if(m.type() === "error") err.push(m.text()); });
  pg.on("dialog", d => d.accept());
  await pg.addLocatorHandler(pg.locator(".festa.traguardo"), async t => { await t.locator("button[data-act=traguardo-chiudi]").click(); });
  /* sullo stesso telefono c'è l'app vera: il suo link personale, la sua sessione */
  await pg.goto(BASE + "favicon-32.png");
  await pg.evaluate(() => { localStorage.setItem("growup-team.chiave", "f".repeat(32)); localStorage.setItem("growup-team.chiave-salvata", "1");
    localStorage.setItem("mock.session", JSON.stringify({ user:{ id:"telefono-vero" } })); });
  const tutte = () => pg.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])));
  const prima = await tutte();
  await pg.goto(BASE + "prova/");
  await pg.locator(".prova-scelta").waitFor();
  check(await pg.locator(".prova-scelta button.chi[data-prova=come]").count() === 4 && (await pg.locator(".prova-scelta").innerText()).includes("Dati inventati"),
    "prova: si sceglie chi essere (Luca e Giulia, più le due «Pronte da guardare» dal 20 novembre 2026), con l'avviso dei dati inventati");
  const sceltaT = (await pg.locator(".prova-scelta").innerText()).replace(/\s+/g, " ");
  check(sceltaT.includes("Sono appena entrato Il primo ingresso di un nuovo partner e il percorso di partenza, fase per fase, fino alla festa.")
    && sceltaT.includes("Sono in attività da tempo Il primo ingresso di chi è già in attività, l'import della mappa e dei clienti, poi l'app dopo due mesi.")
    && /Luca Bassi/i.test(sceltaT) && /Giulia Martini/i.test(sceltaT) && !/Sara Conti|Stefano e Alessia/i.test(sceltaT),
    "prova: «Sono appena entrato» → Luca, «Sono in attività da tempo» → Giulia; né Sara né Stefano e Alessia");
  check(await pg.locator(".prova-scelta button.chi[data-prova=mappa]").count() === 1 && await pg.locator(".prova-scelta button.chi[data-prova=clienti]").count() === 1
    && await pg.locator(".prova-scelta button.chi").count() === 6 && !/ordini dei clienti|Stefano e Alessia ·/i.test(sceltaT)
    && await pg.locator(".prova-scelta [data-prova=ricomincia]").count() === 1,
    "prova: solo due file (la mappa e i clienti di Giulia), niente file degli ordini né di Stefano e Alessia; «Ricomincia da capo» c'è");
  await pg.screenshot({ path: S + "/e2e/68-prova-scelta.png", fullPage:true });
  /* l'anteprima a 360 px, in chiaro e in scuro */
  for(const tema of ["light", "dark"]){
    const c2 = await browser.newContext({ viewport:{ width:360, height:780 }, locale:"it-IT", timezoneId:"Europe/Rome", reducedMotion:"reduce", colorScheme:tema, deviceScaleFactor:2 });
    const p2 = await c2.newPage(); await p2.goto(BASE + "prova/"); await p2.locator(".prova-scelta").waitFor();
    check(await p2.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `prova (${tema}), pagina di scelta a 360 px: niente scroll orizzontale`);
    await p2.screenshot({ path: S + `/e2e/68-prova-scelta-${tema}.png`, fullPage:true });
    await c2.close();
  }
  /* Luca entra con l'invito di Giulia (il percorso intero è nella sezione 94) */
  await pg.click("[data-prova=come][data-k=luca]");
  await pg.getByText("ti diamo il benvenuto in Growup").waitFor();
  check(await pg.locator(".prova-barra", { hasText:"Versione di prova · dati inventati" }).isVisible(), "prova: la barra «Versione di prova» in cima");
  check((await pg.locator(".chi-invita").innerText()).replace(/\s+/g, " ").includes("Ti ha invitato Giulia Martini"), "prova: Luca riceve l'invito di Giulia");
  check(!(await pg.locator(".prova-barra [data-prova=due-mesi]").count()), "prova: «Due mesi dopo» non c'è per Luca");
  await pg.fill("input[name=data]", new Date(Date.now() - 4 * 86400000).toISOString().slice(0, 10));
  await pg.check("input[name=privacy]");
  await pg.click("form button.primary");
  await perche(pg);
  await pg.locator(".card.percorso-partenza").waitFor();
  check(true, "prova: Luca entra e inizia il percorso di partenza");
  /* rientrando come Luca si torna nel suo profilo (l'invito non si rifà) */
  await pg.click("[data-prova=scegli]"); await pg.locator(".prova-scelta").waitFor();
  await pg.click("[data-prova=come][data-k=luca]");
  await pg.getByText("Ciao Luca").waitFor(); check(true, "prova: rientrando come Luca si torna nel suo profilo");
  /* i due file del sito Amway: la mappa di Giulia e i suoi clienti */
  await pg.click("[data-prova=scegli]"); await pg.locator(".prova-scelta").waitFor();
  const scaricaP = async (sel, nome) => { const [dl] = await Promise.all([pg.waitForEvent("download"), pg.click(sel)]);
    const f = S + "/e2e/" + nome; await dl.saveAs(f); return f; };
  const mappaG = await scaricaP("[data-prova=mappa]", "prova-mappa-giulia.csv");
  const cliG = await scaricaP("[data-prova=clienti]", "prova-clienti.csv");
  /* Giulia, in attività da due anni: il primo ingresso con l'invito di Stefano e Alessia */
  await pg.click("[data-prova=come][data-k=giulia]");
  await pg.getByText("ti diamo il benvenuto in Growup").waitFor();
  check((await pg.locator(".chi-invita").innerText()).replace(/\s+/g, " ").includes("Stefano e Alessia"), "prova Giulia: l'invito di Stefano e Alessia");
  check(await pg.locator(".prova-barra [data-prova=due-mesi]").isVisible() && !(await pg.locator(".prova-barra [data-prova=arriva]").count()),
    "prova Giulia: nella barra «Due mesi dopo» (solo per Giulia), anche prima di entrare");
  check(await pg.locator("form[data-form=ingresso] .field", { hasText:"La tua qualifica attuale" }).count() === 1, "prova Giulia: «La tua qualifica attuale»");
  await pg.selectOption("select[name=qualifica]", { label:"21%" });
  const dueAnni = new Date(); dueAnni.setFullYear(dueAnni.getFullYear() - 2); dueAnni.setDate(dueAnni.getDate() - 20);
  await pg.fill("input[name=data]", dueAnni.toISOString().slice(0, 10));
  await pg.check("input[name=privacy]");
  await pg.click("form button.primary");
  await perche(pg);
  await pg.locator(".card.per-iniziare").waitFor();
  const pi = (await pg.locator(".card.per-iniziare").innerText()).replace(/\s+/g, " ");
  check(pi.includes("Salva il tuo link personale") && pi.includes("Importa la tua mappa") && pi.includes("Scegli come lavorare") && /Per iniziare · 0 di 3/i.test(pi),
    "prova Giulia: «Per iniziare» con link, mappa e strategia (" + pi.slice(0, 60) + ")");
  check(!(await pg.locator(".domanda-condividi, .domanda-notifiche").count()) && !(await pg.locator(".card.percorso-partenza").count()),
    "prova Giulia: avviata, prima il link (nessuna domanda insieme), niente percorso");
  check(await pg.locator("button[data-act=sez-io][data-sez=guida]").isVisible(), "prova Giulia: l'app completa (la Verifica c'è)");
  const dg = await pg.evaluate(() => { const d = window.__DB; return { seg:d.seguimi.find(x => x.partner_id === "G"), persone:d.persone.filter(x => x.proprietario === "G").length,
    q:d.partners.find(p => p.id === "G").percentuale_iniziale }; });
  check(dg.seg && dg.seg.attivo && !dg.seg.condividi && dg.persone === 0 && dg.q === 21, "prova Giulia: Seguimi acceso da solo, Lista vuota, qualifica 21%");
  /* l'anteprima a 360 px: Io con «Per iniziare», in chiaro e in scuro */
  await pg.waitForFunction(() => !document.querySelector(".toast"), null, { timeout:8000 }).catch(() => {});
  await pg.setViewportSize({ width:360, height:Math.min(4000, await pg.evaluate(() => document.documentElement.scrollHeight)) });
  for(const tema of ["light", "dark"]){ await pg.emulateMedia({ colorScheme:tema }); await pg.waitForTimeout(150);
    check(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `prova Giulia (${tema}), primo ingresso a 360 px: niente scroll orizzontale`);
    await pg.screenshot({ path: S + `/e2e/68-giulia-primo-ingresso-${tema}.png` }); }
  await pg.emulateMedia({ colorScheme:"light" }); await pg.setViewportSize({ width:390, height:844 });
  /* la Lista vuota, come per chiunque entri */
  await pg.click("button[data-act=vista-persone]"); await pg.click("button[data-sez=lista]");
  check(await pg.getByText("La tua lista è vuota").isVisible(), "prova Giulia: la Lista è vuota");
  /* il Gruppo: le persone dalla mappa del mese scorso di Stefano e Alessia, senza i VP di questo mese; Luca tra i nuovi */
  await pg.locator("button[data-act=vista-gruppo]").first().click();
  const gr = async () => (await pg.locator("#app").innerText()).replace(/\s+/g, " ");
  check((await gr()).includes("Marco Ferri") && !(await gr()).includes("Lia Conte") && await pg.locator(".nuovi-partenza", { hasText:"Luca Bassi" }).isVisible(),
    "prova Giulia: il Gruppo ha già le sue persone (senza i due nuovi) e Luca tra i nuovi in partenza");
  check(await pg.evaluate(() => { const d = window.__DB, m = new Date().toISOString().slice(0, 7);
      return !d.numeri.some(n => n.mese === m && ["G", "p-mf", "p-pg"].includes(n.partner_id)); }), "prova Giulia: prima dell'import, nessun VP di questo mese per il suo gruppo");
  /* l'import della mappa da «Per iniziare» */
  await pg.click("button[data-act=vista-io]");
  await pg.locator(".card.per-iniziare input.file-amway").setInputFiles(mappaG);
  await pg.locator(".sheet h2", { hasText:"importata" }).waitFor();
  check((await pg.locator(".sheet").innerText()).includes("Nuove nella tua struttura · 2"), "prova Giulia: la mappa si importa da «Per iniziare», con due iscritti nuovi");
  await pg.locator(".sheet [data-act=chiudi]").first().click();
  check(await pg.locator(".card.per-iniziare li[data-k=mappa].fatto").count() === 1, "prova Giulia: dopo l'import la mappa in «Per iniziare» è fatta");
  await pg.locator("button[data-act=vista-gruppo]").first().click();
  check((await gr()).includes("Lia Conte") && (await gr()).includes("Elio Fanti"), "prova Giulia: il Gruppo si riempie, con i due iscritti nuovi");
  check(await pg.evaluate(() => { const d = window.__DB, l = d.partners.find(p => p.codice_amway === d._prova.codiceLuca); return !!l.confermato_il; }),
    "prova Giulia: con la sua mappa anche Luca è al suo posto (non più in attesa)");
  /* l'import dei clienti */
  await pg.click("button[data-act=vista-persone]"); await pg.click("button[data-sez=clienti]");
  await pg.locator("input.file-amway").first().setInputFiles([cliG]);
  await pg.locator(".sheet form[data-form=importa-ordini]").waitFor();
  check((await pg.locator(".sheet").innerText()).includes("8 clienti nei file"), "prova Giulia: i clienti si leggono (senza il file degli ordini)");
  await pg.click(".sheet button:has-text('Importa')");
  await pg.getByText("6 nuovi clienti, 2 in Lista (mai comprato)").waitFor();
  check(await pg.locator(".persone button[data-act=apri-cliente]").count() === 6, "prova Giulia: dopo l'import compaiono i 6 clienti");
  /* «Due mesi dopo»: Luca resta com'è, Giulia lo vede tra i nuovi con la sua fase */
  await pg.click(".prova-barra [data-prova=due-mesi]");
  await pg.getByText("Ciao Giulia").waitFor();
  check(!(await pg.locator(".prova-barra [data-prova=due-mesi]").count()), "prova Giulia: dopo «Due mesi dopo» il pulsante non c'è più");
  await pg.locator("button[data-act=vista-gruppo]").first().click();
  const lucaRiga = pg.locator(".nuovi-partenza .partenze-l li", { hasText:"Luca Bassi" });
  check((await lucaRiga.innerText()).includes("Fase 2 di 5"), "prova Giulia, due mesi dopo: Luca tra i nuovi in partenza, con la sua fase (fase 2)");
  /* l'app vera non si tocca: le sue chiavi restano uguali, le altre sono tutte «prova.» */
  const dopo = await tutte();
  check(Object.entries(prima).every(([k, v]) => dopo[k] === v) && Object.keys(dopo).every(k => k in prima || k.startsWith("prova.")),
    "prova: il link personale e la sessione dell'app vera restano intatti; la prova scrive solo chiavi «prova.»");
  check(!fuori.length, "prova: nessuna richiesta fuori dal sito, niente database (" + fuori.slice(0, 3).join(", ") + ")");
  /* Ricomincia: tutto da capo, l'invito di Luca torna aperto */
  await pg.click("[data-prova=scegli]"); await pg.locator(".prova-scelta").waitFor();
  await pg.click("[data-prova=ricomincia]"); await pg.locator(".prova-scelta").waitFor();
  check(await pg.evaluate(() => { const d = JSON.parse(localStorage.getItem("prova.dati"));
      return !d.partners.some(p => p.codice_amway === d._prova.codiceLuca) && !d.invitiP.find(i => i.id === "inv-luca").usato_il; })
    && Object.keys(await tutte()).filter(k => k.startsWith("prova.")).join() === "prova.dati", "prova: «Ricomincia» rimette i dati inventati come all'inizio (l'invito di Luca torna aperto)");
  check(!err.length, "prova: nessun errore nella pagina (" + err.slice(0, 2).join(" | ") + ")");
  await c.close();
}

// 69. Il campo «Social» (062): nel modulo «Telefono» e «Social» separati, salvati e mostrati nella scheda
{
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
  await page.click("button[data-act=persona-nuova]");
  const tel = page.locator(".sheet input[name=contatto]"), soc = page.locator(".sheet input[name=social]");
  check((await page.locator(".sheet label.field:has(input[name=contatto]) > span:first-child").innerText()).replace(/\s+/g, " ").trim() === "Telefono (facoltativo)"
    && await tel.getAttribute("type") === "tel" && await tel.getAttribute("autocomplete") === "tel", "social: il campo «Telefono (facoltativo)», di tipo tel");
  check((await page.locator(".sheet label.field:has(input[name=social]) > span").innerText()).replace(/\s+/g, " ").trim() === "Social (facoltativo)"
    && await soc.getAttribute("placeholder") === "es. @nome su Instagram" && await soc.getAttribute("autocomplete") === "off"
    && await soc.getAttribute("autocapitalize") === "off", "social: sotto il telefono il campo «Social (facoltativo)»");
  await page.screenshot({ path: S + "/e2e/69-modulo-chiaro.png" });
  await page.fill(".sheet input[name=nome]", "Nome Con Social");
  await tel.fill("+39 333 0000001");
  await soc.fill("@nome_prova");
  await page.click(".sheet button.primary");
  await page.getByText("Nome Con Social nella tua lista").waitFor();
  await sync(page);
  const ps = DB.persone.find(x => x.nome === "Nome Con Social");
  check(ps && ps.contatto === "+39 333 0000001" && ps.social === "@nome_prova", "social: telefono e social salvati così come sono scritti");
  await page.locator("button[data-act=apri-persona]", { hasText:"Nome Con Social" }).click();
  check((await page.locator("#app").innerText()).includes("+39 333 0000001 · @nome_prova"), "social: nella scheda della persona telefono e social");
  await page.click("button[data-act=persona-modifica]");
  check(await soc.inputValue() === "@nome_prova", "social: in «Modifica i dati» il social già scritto");
  await soc.fill("@nome_nuovo");
  await page.click(".sheet button.primary");
  await page.locator(".sheet").waitFor({ state:"detached" });
  await sync(page);
  check(DB.persone.find(x => x.id === ps.id).social === "@nome_nuovo", "social: si modifica");
  check(!errori.length, "social: nessun errore nella pagina");
  await ctx.close();
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:"dark" }, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
  await page.click("button[data-act=persona-nuova]");
  await page.screenshot({ path: S + "/e2e/69-modulo-scuro.png" });
  await ctx.close();
}

// 70. «Come lo conosci?»: una domanda sola (tre scelte e il dettaglio), per tutti e anche per i nuovi clienti
{
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
  await page.click("button[data-act=persona-nuova]");
  const cc = page.locator(".sheet fieldset.come-conosci");
  check((await cc.locator("legend").innerText()).replace(/\s+/g, " ").trim() === "Come lo conosci? (facoltativo)"
    && (await cc.locator(".chip span").allInnerTexts()).join("|") === "Lo conoscevo|Di recente|Dai social"
    && (await cc.locator("input").evaluateAll(l => l.map(i => i.value))).join() === "conoscenza,dal_vivo,social",
    "come lo conosci: tre scelte con gli stessi valori di prima");
  check(!(await page.locator(".sheet legend", { hasText:"Fonte" }).count()), "come lo conosci: niente più «Fonte»");
  check((await page.locator(".sheet label.field:has(input[name=origine]) > span").innerText()).replace(/\s+/g, " ").trim() === "Dettaglio (facoltativo)"
    && await page.getAttribute(".sheet input[name=origine]", "placeholder") === "es. collega, palestra, cugino", "come lo conosci: sotto, il «Dettaglio»");
  const righe = await cc.locator(".chip span").evaluateAll(l => l.map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; }));
  check(new Set(righe.map(r => r[0])).size === 1 && righe.every(r => r[1] < 40), "come lo conosci: a 360 px i tre chip su una riga, senza a capo");
  check(await page.evaluate(() => document.documentElement.scrollWidth) <= 360, "come lo conosci: la pagina non scorre di lato");
  await page.screenshot({ path: S + "/e2e/70-come-chiaro.png" });
  await cc.locator("label.chip", { hasText:"Dai social" }).click();
  check(await page.evaluate(() => document.activeElement && document.activeElement.name) === "social", "«Dai social»: il cursore va al campo Social");
  await cc.locator("label.chip", { hasText:"Di recente" }).click();
  check(await page.evaluate(() => document.activeElement && document.activeElement.name) !== "social", "le altre scelte non spostano il cursore");
  await page.fill(".sheet input[name=nome]", "Nome Di Recente");
  await page.fill(".sheet input[name=origine]", "palestra");
  await page.click(".sheet button.primary");
  await page.getByText("Nome Di Recente nella tua lista").waitFor();
  await sync(page);
  check(DB.persone.some(x => x.nome === "Nome Di Recente" && x.fonte === "dal_vivo" && x.origine === "palestra"), "nel database la scelta e il dettaglio");
  // i nuovi clienti: la stessa domanda
  await page.click("button[data-sez=clienti]");
  await page.click("button[data-act=cliente-nuovo]");
  check(await page.locator(".sheet fieldset.come-conosci input[name=fonte]").count() === 3, "nuovo cliente: anche lui ha «Come lo conosci?»");
  await page.fill(".sheet input[name=nome]", "Cliente Conosciuto");
  await page.locator(".sheet fieldset.come-conosci label.chip", { hasText:"Lo conoscevo" }).click();
  await page.click(".sheet button.primary");
  await page.getByText("Cliente Conosciuto tra i tuoi clienti").waitFor();
  await sync(page);
  const cl = DB.persone.find(x => x.nome === "Cliente Conosciuto");
  check(cl && cl.fonte === "conoscenza", "nuovo cliente: la scelta è salvata");
  // in «Modifica i dati» la scelta di prima resta e si può cambiare
  /* salvato il cliente nuovo si apre già la sua scheda */
  if(!(await page.locator("button[data-act=persona-modifica]").count())) await page.locator("button[data-act=apri-cliente]", { hasText:"Cliente Conosciuto" }).click();
  await page.click("button[data-act=persona-modifica]");
  check(await page.isChecked(".sheet input[name=fonte][value=conoscenza]"), "modifica: la scelta di prima è già segnata");
  await page.click(".sheet button.primary");
  await page.locator(".sheet").waitFor({ state:"detached" });
  await sync(page);
  check(DB.persone.find(x => x.id === cl.id).fonte === "conoscenza", "modifica: salvando senza toccarla la scelta resta");
  check(!errori.length, "come lo conosci: nessun errore nella pagina");
  await ctx.close();
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:"dark" }, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
  await page.click("button[data-act=persona-nuova]");
  await page.locator(".sheet fieldset.come-conosci label.chip", { hasText:"Di recente" }).click();
  await page.screenshot({ path: S + "/e2e/70-come-scuro.png" });
  await ctx.close();
}

// 71. «Rubrica» (Contact Picker API): solo per un nome nuovo e solo dove il telefono la offre; prende nome e telefono
{
  /* una rubrica finta: risponde con window.__contatti (vuoto = l'utente annulla) e si segna cosa le chiede l'app */
  const finta = () => { window.ContactsManager = function(){};
    Object.defineProperty(navigator, "contacts", { configurable:true, value:{ select:async (props, opz) => { window.__chiesto = { props, opz }; return window.__contatti || []; } } }); };
  for(const tema of ["light", "dark"]){
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema }, "#chiave=" + "a".repeat(32)));
    await page.getByText("Ciao Stefano e Alessia").waitFor();
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
    await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
    if(tema === "light"){
      await page.click("button[data-act=persona-nuova]");
      check(!(await page.locator(".sheet button[data-act=rubrica]").count()), "rubrica: dove il browser non la offre il pulsante non c'è");
      await page.click(".sheet [data-act=chiudi]");
    }
    await page.evaluate(finta);
    await page.click("button[data-act=persona-nuova]");
    const rb = page.locator(".sheet button[data-act=rubrica]");
    check(await rb.count() === 1 && (await rb.innerText()).trim() === "Rubrica" && await rb.locator("svg").count() === 1, "rubrica: il pulsante «Rubrica» con l'icona, in cima al modulo");
    const st1 = await rb.evaluate(b => { const c = getComputedStyle(b), r = b.getBoundingClientRect(); return { bg:c.backgroundColor, h:r.height,
      azione:getComputedStyle(document.querySelector(".sheet button.primary")).backgroundColor, prima:b.compareDocumentPosition(b.form.nome) & Node.DOCUMENT_POSITION_FOLLOWING }; });
    check(st1.bg !== st1.azione && st1.h < 50 && st1.prima, "rubrica: stile secondario (contorno), su una riga, prima del nome");
    if(tema === "light"){
      // un contatto con un solo numero
      await page.evaluate(() => { window.__contatti = [{ name:["Mario Rubrica"], tel:["333 000-0001"], email:["non@serve.it"] }]; });
      await rb.click();
      await page.waitForFunction(() => document.querySelector(".sheet input[name=contatto]").value);
      check(await page.inputValue(".sheet input[name=nome]") === "Mario Rubrica" && await page.inputValue(".sheet input[name=contatto]") === "+393330000001",
        "rubrica: nome e telefono nei campi, il numero pulito con +39");
      check(await page.evaluate(() => JSON.stringify(window.__chiesto)) === JSON.stringify({ props:["name", "tel"], opz:{ multiple:true } }),
        "rubrica: si chiedono solo nome e telefono (si possono scegliere più contatti)");
      // i campi restano modificabili a mano
      await page.fill(".sheet input[name=contatto]", "333 000 0009");
      // se si annulla non cambia niente
      await page.evaluate(() => { window.__contatti = []; });
      await rb.click(); await page.waitForTimeout(200);
      check(await page.inputValue(".sheet input[name=nome]") === "Mario Rubrica" && await page.inputValue(".sheet input[name=contatto]") === "333 000 0009",
        "rubrica: annullando i campi restano come sono");
      await page.click(".sheet button.primary");
      await page.getByText("Mario Rubrica nella tua lista").waitFor();
      await sync(page);
      check(DB.persone.some(x => x.nome === "Mario Rubrica" && x.contatto === "333 000 0009" && !("email" in x)),
        "rubrica: si salva quello che c'è nel campo (scritto a mano: non trasformato), niente email");
      await page.click("button[data-act=persona-nuova]");
    }
    // un contatto con più numeri: si sceglie quale
    await page.evaluate(() => { window.__contatti = [{ name:["Lucia Due Numeri"], tel:["(0039) 333 0000002", "02 0000003", "02 0000003"] }]; });
    await page.click(".sheet button[data-act=rubrica]");
    await page.locator(".sheet .scegli-numero button").first().waitFor();
    check((await page.locator(".sheet .scegli-numero button").allInnerTexts()).join("|") === "+393330000002|+39020000003"
      && await page.inputValue(".sheet input[name=contatto]") === "", "rubrica: più numeri → «Quale numero?», senza doppioni, campo ancora vuoto");
    await page.screenshot({ path: S + `/e2e/71-rubrica-${tema}.png` });
    if(tema === "light"){
      await page.click(".sheet .scegli-numero button:has-text('+39020000003')");
      check(await page.inputValue(".sheet input[name=contatto]") === "+39020000003" && !(await page.locator(".sheet .scegli-numero button").count()),
        "rubrica: scelto il numero, va nel campo e l'elenco sparisce");
      await page.click(".sheet [data-act=chiudi]");
      // non in «Modifica i dati», non nel contatto rapido; sì nel nuovo cliente
      await page.locator("button[data-act=apri-persona]", { hasText:"Mario Rubrica" }).click();
      await page.click("button[data-act=persona-modifica]");
      check(!(await page.locator(".sheet button[data-act=rubrica]").count()), "rubrica: non in «Modifica i dati»");
      await page.click(".sheet [data-act=chiudi]");
      await page.click("button[data-act=vista-io]");
      await page.click("button[data-act=contatto-rapido]");
      check(!(await page.locator(".sheet button[data-act=rubrica]").count()), "rubrica: non nel contatto rapido di Io");
      await page.click(".sheet [data-act=chiudi]");
      await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=clienti]");
      await page.click("button[data-act=cliente-nuovo]");
      check(await page.locator(".sheet button[data-act=rubrica]").count() === 1, "rubrica: c'è anche per un nuovo cliente");
      check(!errori.length, "rubrica: nessun errore nella pagina");
    }
    await ctx.close();
  }
  /* la pulizia dei numeri, vista dall'elenco «Quale numero?» (i numeri uguali dopo la pulizia compaiono una volta) */
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
  await page.evaluate(finta);
  await page.click("button[data-act=persona-nuova]");
  await page.evaluate(() => { window.__contatti = [{ name:["Prova Numeri"], tel:["333 123 4567", "+39 333-123-4567", "0039 (333) 1234567", "0044 20 7946 0000",
    "+41 79 000 00 00", "06 1234567", "333.123.4567", "ciao", "12", "*31#"] }]; });
  await page.click(".sheet button[data-act=rubrica]");
  await page.locator(".sheet .scegli-numero button").first().waitFor();
  const pul = await page.locator(".sheet .scegli-numero button").allInnerTexts();
  check(pul.join() === "+393331234567,+442079460000,+41790000000,+39061234567",
    "numeri: spazi, trattini e parentesi via; 00 → +; +39 se manca il prefisso; scartato chi non è un numero (" + pul.join() + ")");
  await ctx.close();
}

// 72. «Incolla» accanto al telefono: legge gli appunti solo al tocco, mette il numero se c'è
{
  /* appunti finti: readText risponde con window.__appunti (o rifiuta se window.__appuntiNo) */
  const appunti = () => Object.defineProperty(navigator, "clipboard", { configurable:true, value:{ readText:async () => {
    window.__letti = (window.__letti || 0) + 1; if(window.__appuntiNo) throw new Error("NotAllowedError"); return window.__appunti || ""; } } });
  for(const tema of ["light", "dark"]){
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema }, "#chiave=" + "a".repeat(32)));
    await page.getByText("Ciao Stefano e Alessia").waitFor();
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
    await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
    if(tema === "light"){
      await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable:true, value:undefined }));
      await page.click("button[data-act=persona-nuova]");
      check(!(await page.locator(".sheet button[data-act=incolla-numero]").count()), "incolla: se il browser non legge gli appunti il pulsante non c'è");
      await page.click(".sheet [data-act=chiudi]");
    }
    await page.evaluate(appunti);
    await page.click("button[data-act=persona-nuova]");
    const inc = page.locator(".sheet button[data-act=incolla-numero]");
    const pos = await inc.evaluate(b => { const i = b.form.contatto.getBoundingClientRect(), r = b.getBoundingClientRect();
      return { accanto:Math.abs(i.top - r.top) < 2 && r.left > i.right, h:r.height, testo:b.textContent.trim() }; });
    check(pos.accanto && pos.testo === "Incolla" && pos.h < 50, "incolla: il pulsante «Incolla» accanto al campo Telefono, su una riga");
    check(await page.evaluate(() => window.__letti || 0) === 0, "incolla: aprendo il modulo gli appunti non si leggono");
    if(tema === "light"){
      await page.evaluate(() => { window.__appunti = "Ciao, sono Gino! Il mio numero è 333 000 0004, ci sentiamo il 12/05/2026"; });
      await inc.click();
      await page.waitForFunction(() => document.querySelector(".sheet input[name=contatto]").value);
      check(await page.inputValue(".sheet input[name=contatto]") === "+393330000004" && await page.evaluate(() => window.__letti) === 1,
        "incolla: dal testo copiato solo il numero, pulito con +39");
      await page.evaluate(() => { window.__appunti = "ci vediamo il 12/05/2026 alle 18"; });
      await inc.click();
      await page.locator(".toast", { hasText:"Negli appunti non c'è un numero" }).waitFor();
      check(await page.inputValue(".sheet input[name=contatto]") === "+393330000004", "incolla: senza numero l'avviso e il campo resta com'è");
      await page.evaluate(() => { window.__appuntiNo = true; });
      await inc.click();
      await page.locator(".toast", { hasText:"Non riesco a leggere gli appunti" }).waitFor();
      check(await page.inputValue(".sheet input[name=contatto]") === "+393330000004", "incolla: se il telefono nega gli appunti, niente cambia");
      await page.evaluate(() => { window.__appuntiNo = false; window.__appunti = "0039 333 000 0005"; });
      await inc.click();
      await page.waitForFunction(() => document.querySelector(".sheet input[name=contatto]").value === "+393330000005");
      check(true, "incolla: 00 → +");
      await page.fill(".sheet input[name=contatto]", "333-000-0006 ufficio");
      await page.fill(".sheet input[name=nome]", "Gino Incolla");
      await page.click(".sheet button.primary");
      await page.getByText("Gino Incolla nella tua lista").waitFor();
      await sync(page);
      check(DB.persone.some(x => x.nome === "Gino Incolla" && x.contatto === "333-000-0006 ufficio"), "incolla: il campo resta scrivibile, a mano non si trasforma");
      await page.locator("button[data-act=apri-persona]", { hasText:"Gino Incolla" }).click();
      await page.click("button[data-act=persona-modifica]");
      check(!(await page.locator(".sheet button[data-act=incolla-numero]").count()) && await page.inputValue(".sheet input[name=contatto]") === "333-000-0006 ufficio",
        "incolla: non in «Modifica i dati»");
      await page.click(".sheet [data-act=chiudi]");
      await page.click("button[data-act=torna-lista]");
      await page.click("button[data-sez=clienti]");
      await page.click("button[data-act=cliente-nuovo]");
      check(await page.locator(".sheet button[data-act=incolla-numero]").count() === 1, "incolla: c'è anche per un nuovo cliente");
      check(!errori.length, "incolla: nessun errore nella pagina");
    } else {
      await page.screenshot({ path: S + "/e2e/72-incolla-dark.png" });
    }
    if(tema === "light"){ await page.click(".sheet [data-act=chiudi]"); await page.click("button[data-sez=lista]"); await page.click("button[data-act=persona-nuova]");
      await page.screenshot({ path: S + "/e2e/72-incolla-light.png" }); }
    await ctx.close();
  }
}

// 73. Doppioni: lo stesso numero già nella lista → avviso ambra con la scheda da aprire; si può comunque salvare
{
  for(const tema of ["light", "dark"]){
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema }, "#chiave=" + "a".repeat(32)));
    await page.getByText("Ciao Stefano e Alessia").waitFor();
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
    await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
    const avviso = page.locator(".sheet .avviso-doppione");
    const nuovo = async (nome, tel) => { await page.click("button[data-act=persona-nuova]"); await page.fill(".sheet input[name=nome]", nome);
      if(tel) await page.fill(".sheet input[name=contatto]", tel); };
    if(tema === "light"){
      await nuovo("Primo Numero", "333 000 0010");
      await page.click(".sheet button.primary");
      await page.getByText("Primo Numero nella tua lista").waitFor();
      // scritto a mano, con +39 e trattini: all'uscita dal campo l'avviso
      await nuovo("Secondo Numero", "+39 333-000-0010");
      check(await avviso.isHidden(), "doppioni: mentre si scrive nessun avviso");
      await page.locator(".sheet input[name=contatto]").press("Tab");
      await avviso.locator("button[data-act=apri-doppione]").waitFor();
      check((await avviso.innerText()).includes("È già nella tua lista: Primo Numero"), "doppioni: uscendo dal campo «È già nella tua lista: Primo Numero»");
      const amb = await avviso.evaluate(e => getComputedStyle(e.querySelector("b")).color === getComputedStyle(document.documentElement).getPropertyValue("--giallo").trim()
        || getComputedStyle(e.querySelector("b")).color);
      check(amb === true || /rgb/.test(String(amb)), "doppioni: avviso ambra");
      // cambiando il numero l'avviso sparisce; un numero estero con le stesse cifre non è un doppione
      await page.fill(".sheet input[name=contatto]", "+41 333 000 0010");
      await page.locator(".sheet input[name=contatto]").press("Tab");
      check(await avviso.isHidden(), "doppioni: un numero diverso (anche +41 con le stesse cifre) non dà l'avviso");
      // al salvataggio: il primo tocco mostra l'avviso, il secondo salva
      await page.fill(".sheet input[name=contatto]", "0039 3330000010");
      await page.click(".sheet button.primary");
      await avviso.locator("button[data-act=apri-doppione]").waitFor();
      check(await page.locator(".sheet").count() === 1, "doppioni: al primo «Salva» l'avviso, il modulo resta aperto");
      await page.waitForTimeout(800);
      await page.click(".sheet button.primary");
      await page.getByText("Secondo Numero nella tua lista").waitFor();
      await sync(page);
      check(DB.persone.some(x => x.nome === "Secondo Numero" && x.contatto === "0039 3330000010"), "doppioni: si può comunque salvare, il numero com'era scritto");
      // dagli appunti e dalla rubrica
      await page.evaluate(() => { Object.defineProperty(navigator, "clipboard", { configurable:true, value:{ readText:async () => "chiama 333 000 0010" } });
        window.ContactsManager = function(){}; Object.defineProperty(navigator, "contacts", { configurable:true, value:{ select:async () => [{ name:["Terzo Rubrica"], tel:["3330000010"] }] } }); });
      await nuovo("Terzo Incolla");
      await page.click(".sheet button[data-act=incolla-numero]");
      await avviso.locator("button[data-act=apri-doppione]").waitFor();
      check((await avviso.innerText()).includes("Primo Numero"), "doppioni: anche con «Incolla»");
      await page.click(".sheet [data-act=chiudi]");
      await page.click("button[data-act=persona-nuova]");
      await page.click(".sheet button[data-act=rubrica]");
      await avviso.locator("button[data-act=apri-doppione]").waitFor();
      check(await page.inputValue(".sheet input[name=nome]") === "Terzo Rubrica", "doppioni: anche con «Rubrica»");
      // «Apri la sua scheda»
      await avviso.locator("button[data-act=apri-doppione]").click();
      await page.locator(".sheet").waitFor({ state:"detached" });
      check(await page.locator("#app h2", { hasText:"Primo Numero" }).count() === 1, "doppioni: «Apri la sua scheda» chiude il modulo e apre quella scheda");
      // «Modifica i dati»: salvare senza cambiare il numero non dà avvisi; cambiandolo in uno già presente sì
      const primo = DB.persone.find(x => x.nome === "Primo Numero");
      await page.click("button[data-act=persona-modifica]");
      await page.fill(".sheet [name=note]", "nota");
      await page.click(".sheet button.primary");
      await page.locator(".sheet").waitFor({ state:"detached" });
      check(true, "doppioni: in modifica, numero non toccato → si salva subito");
      await page.click("button[data-act=persona-modifica]");
      await page.fill(".sheet input[name=contatto]", "+39 333 000 0006");
      await page.locator(".sheet input[name=contatto]").press("Tab");
      await avviso.locator("button[data-act=apri-doppione]").waitFor();
      check((await avviso.innerText()).includes("Gino Incolla"), "doppioni: in modifica, un numero di un altro → l'avviso");
      await page.click(".sheet [data-act=chiudi]");
      await sync(page);
      check(DB.persone.find(x => x.id === primo.id).contatto === "333 000 0010", "doppioni: chiudendo senza salvare non cambia niente");
      check(!errori.length, "doppioni: nessun errore nella pagina");
    } else {
      await nuovo("Altro Numero", "333 000 0010");
      await page.locator(".sheet input[name=contatto]").press("Tab");
      await avviso.locator("button[data-act=apri-doppione]").waitFor();
    }
    if(tema === "light"){ await page.click("button[data-act=torna-lista]"); await nuovo("Altro Numero", "333 000 0010"); await page.locator(".sheet input[name=contatto]").press("Tab");
      await avviso.locator("button[data-act=apri-doppione]").waitFor(); }
    await page.screenshot({ path: S + `/e2e/73-doppione-${tema}.png` });
    await ctx.close();
  }
}

// 74. iPhone: il campo «Nome» con autocomplete="name"; il «+ Contatto» rapido trova ancora il nome uguale
{
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  const ac = () => page.getAttribute(".sheet input[name=nome]", "autocomplete");
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
  await page.click("button[data-act=persona-nuova]");
  const a1 = await ac(); await page.click(".sheet [data-act=chiudi]");
  await page.locator("button[data-act=apri-persona]", { hasText:"Primo Numero" }).click();
  await page.click("button[data-act=persona-modifica]");
  const a2 = await ac(); await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-io]");
  await page.click("button[data-act=contatto-rapido]");
  const a3 = await ac();
  check(a1 === "name" && a2 === "name" && a3 === "name", "nome: autocomplete «name» (nuovo, modifica, contatto rapido)");
  await sync(page);
  const prima = DB.persone.length, primo = DB.persone.find(x => x.nome === "Primo Numero");
  const passiPrima = (DB.passi || []).filter(x => x.persona_id === primo.id && x.tipo === "contatto").length;
  await page.fill(".sheet input[name=nome]", "primo numero");
  await page.click(".sheet button.primary");
  await page.getByText("Contatto con Primo registrato").or(page.getByText("Contatto con primo registrato")).waitFor();
  await sync(page);
  check(DB.persone.length === prima && (DB.passi || []).filter(x => x.persona_id === primo.id && x.tipo === "contatto").length === passiPrima + 1,
    "contatto rapido: con il nome uguale (anche minuscolo) il contatto si segna su chi c'è già, nessun nome nuovo");
  await page.click("button[data-act=contatto-rapido]");
  await page.fill(".sheet input[name=nome]", "Nome Rapido Nuovo");
  await page.click(".sheet button.primary");
  await page.getByText("Contatto con Nome registrato").waitFor();
  await sync(page);
  check(DB.persone.length === prima + 1 && DB.persone.some(x => x.nome === "Nome Rapido Nuovo" && x.fase === "contattato"), "contatto rapido: un nome nuovo entra già Contattato");
  check(!errori.length, "nome: nessun errore nella pagina");
  await ctx.close();
}

// 75. «Rubrica» con più contatti: l'elenco da controllare e «Aggiungi N nomi»; con uno solo il modulo si compila anche se
//     l'app lo ha ridisegnato mentre la rubrica era aperta
{
  const finta = () => { window.ContactsManager = function(){};
    Object.defineProperty(navigator, "contacts", { configurable:true, value:{ select:async () => {
      /* come Android: mentre la rubrica è aperta l'app va in secondo piano e, tornando, può ridisegnare il modulo */
      if(window.__ridisegna){ const f = document.querySelector("#sheet form"); f.replaceWith(f.cloneNode(true)); }
      return window.__contatti || []; } } }); };
  for(const tema of ["light", "dark"]){
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema }, "#chiave=" + "a".repeat(32)));
    await page.getByText("Ciao Stefano e Alessia").waitFor();
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
    await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
    await page.evaluate(finta);
    await page.click("button[data-act=persona-nuova]");
    if(tema === "light"){
      // un contatto solo, con il modulo ridisegnato mentre la rubrica è aperta
      await page.evaluate(() => { window.__ridisegna = true; window.__contatti = [{ name:["Uno Solo"], tel:["333 000 0020"] }]; });
      await page.click(".sheet button[data-act=rubrica]");
      await page.waitForFunction(() => document.querySelector(".sheet input[name=nome]").value);
      check(await page.inputValue(".sheet input[name=nome]") === "Uno Solo" && await page.inputValue(".sheet input[name=contatto]") === "+393330000020",
        "rubrica: un contatto solo entra nei campi anche se il modulo è stato ridisegnato");
      await page.evaluate(() => { window.__ridisegna = false; });
    }
    // tre contatti: uno già in lista (numero di Primo Numero), uno con due numeri, uno senza nome
    await page.evaluate(() => { window.__contatti = [
      { name:["Anna Rubrica"], tel:["333 000 0030"] },
      { name:["Bruno Due"], tel:["333 000 0031", "02 000 0032"] },
      { name:["Primo Doppio"], tel:["+39 333 000 0010"] },
      { name:[], tel:["333 000 0033"] }]; });
    await page.click(".sheet button[data-act=rubrica]");
    await page.locator(".sheet .rubrica-molti").waitFor();
    if(tema === "light"){
      const righe = page.locator(".sheet .rubrica-molti li");
      check(await righe.count() === 4 && await page.locator(".sheet .rubrica-molti input[name=r-sel]:checked").count() === 4
        && (await page.locator(".sheet h2").innerText()) === "Nomi dalla rubrica", "rubrica: più contatti → l'elenco, tutti spuntati");
      check(await page.locator(".sheet input[name=r-nome-0]").inputValue() === "Anna Rubrica" && await page.locator(".sheet input[name=r-tel-0]").inputValue() === "+393330000030",
        "rubrica: nome e numero pulito in ogni riga");
      check(await righe.nth(2).evaluate(e => e.classList.contains("doppione")) && (await righe.nth(2).innerText()).includes("È già nella tua lista: Primo Numero"),
        "rubrica: chi ha un numero già in lista è segnato in ambra");
      check((await page.locator(".sheet .aggiungi-molti").innerText()).trim() === "Aggiungi 4 nomi", "rubrica: «Aggiungi 4 nomi»");
      await page.uncheck(".sheet input[name=r-sel][value='2']");
      check((await page.locator(".sheet .aggiungi-molti").innerText()).trim() === "Aggiungi 3 nomi", "rubrica: togliendo una spunta il numero scende");
      await page.click(".sheet .rubrica-molti button[data-act=rubrica-altro-numero][data-numero='+39020000032']");
      check(await page.locator(".sheet input[name=r-tel-1]").inputValue() === "+39020000032", "rubrica: con due numeri si sceglie quale");
      // senza nome: si chiede di scriverlo
      await page.click(".sheet .aggiungi-molti");
      await page.locator(".sheet .errore", { hasText:"Scrivi il nome di tutti quelli spuntati" }).waitFor();
      check(true, "rubrica: senza nome non si aggiunge, lo chiede");
      await page.fill(".sheet input[name=r-nome-3]", "Carla Senza Nome");
      await page.locator(".sheet fieldset.come-conosci label.chip", { hasText:"Lo conoscevo" }).click();
      await page.fill(".sheet input[name=origine]", "colleghi");
      await page.click(".sheet .aggiungi-molti");
      await page.getByText("3 nomi nella tua lista").waitFor();
      await sync(page);
      const nuovi = ["Anna Rubrica", "Bruno Due", "Carla Senza Nome"].map(n => DB.persone.find(x => x.nome === n));
      check(nuovi.every(x => x && x.fonte === "conoscenza" && x.origine === "colleghi" && x.esito == null)
        && nuovi[1].contatto === "+39020000032" && !DB.persone.some(x => x.nome === "Primo Doppio"),
        "rubrica: entrano i tre spuntati, con la stessa risposta e lo stesso dettaglio; il doppione tolto no");
      // nuovi clienti dalla rubrica
      await page.click("button[data-sez=clienti]");
      await page.click("button[data-act=cliente-nuovo]");
      await page.evaluate(() => { window.__contatti = [{ name:["Cliente Uno R"], tel:["333 000 0041"] }, { name:["Cliente Due R"], tel:["333 000 0042"] }]; });
      await page.click(".sheet button[data-act=rubrica]");
      await page.locator(".sheet .rubrica-molti").waitFor();
      check((await page.locator(".sheet h2").innerText()) === "Nuovi clienti dalla rubrica" && (await page.locator(".sheet .aggiungi-molti").innerText()).trim() === "Aggiungi 2 clienti",
        "rubrica: anche per i nuovi clienti");
      await page.click(".sheet .aggiungi-molti");
      await page.getByText("2 nuovi clienti").waitFor();
      await sync(page);
      check(["Cliente Uno R", "Cliente Due R"].every(n => (DB.persone.find(x => x.nome === n) || {}).esito === "cliente"), "rubrica: i clienti entrano come Cliente");
      // annullando, si riparte dal modulo di un nome
      await page.click("button[data-sez=lista]");
      await page.click("button[data-act=persona-nuova]");
      check(await page.locator(".sheet input[name=nome]").count() === 1 && !(await page.locator(".sheet .rubrica-molti").count()), "rubrica: riaprendo, il modulo di un nome");
      check(!errori.length, "rubrica, più contatti: nessun errore nella pagina");
    } else {
      await page.uncheck(".sheet input[name=r-sel][value='2']");
      await page.screenshot({ path: S + "/e2e/75-rubrica-molti-dark.png" });
    }
    if(tema === "light"){ await page.evaluate(() => { window.__contatti = [{ name:["Anna Rubrica"], tel:["333 000 0030"] },
        { name:["Bruno Due"], tel:["333 000 0031", "02 000 0032"] }, { name:["Primo Doppio"], tel:["+39 333 000 0010"] }]; });
      await page.click(".sheet button[data-act=rubrica]");
      await page.locator(".sheet .rubrica-molti").waitFor(); await page.uncheck(".sheet input[name=r-sel][value='2']");
      await page.screenshot({ path: S + "/e2e/75-rubrica-molti-light.png" }); }
    await ctx.close();
  }
}

// 76. «Rubrica»: se non entra niente l'app dice perché (solo quanti, mai nomi o numeri); il contatto resta anche ridisegnando
{
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
  await page.evaluate(() => { window.ContactsManager = function(){};
    Object.defineProperty(navigator, "contacts", { configurable:true, value:{ select:async () => {
      if(window.__rubricaErrore){ const e = new Error("x"); e.name = window.__rubricaErrore; throw e; }
      if(window.__lenta) await new Promise(r => setTimeout(r, 2300));
      return window.__contatti; } } }); });
  await page.click("button[data-act=persona-nuova]");
  const prova = async (contatti, errore, testo, msg) => {
    await page.evaluate(([c, e]) => { window.__contatti = c; window.__rubricaErrore = e; }, [contatti, errore]);
    await page.click(".sheet button[data-act=rubrica]");
    await page.locator(".toast", { hasText:testo }).waitFor();
    check(await page.inputValue(".sheet input[name=nome]") === "" && await page.inputValue(".sheet input[name=contatto]") === "", msg);
  };
  // Android 17: «0 contatti» subito, prima della scelta → il riquadro con l'altra strada (Contatti → Condividi → Growup)
  await page.evaluate(() => { window.__contatti = []; window.__rubricaErrore = null; });
  await page.click(".sheet button[data-act=rubrica]");
  await page.locator(".sheet .rubrica-guida").waitFor();
  check((await page.locator(".sheet .rubrica-guida").innerText()).replace(/\s+/g, " ").includes("apri l'app Contatti, spunta uno o più nomi, tocca Condividi e scegli Growup"),
    "rubrica: «0 contatti» subito → il riquadro che spiega Contatti → Condividi → Growup");
  await page.screenshot({ path: S + "/e2e/76-rubrica-guida.png" });
  // se la risposta vuota arriva dopo (chi annulla dopo aver guardato) → solo l'avviso
  await page.evaluate(() => { window.__lenta = true; });
  await prova([], null, "Dalla rubrica non è arrivato nessun contatto", "rubrica: annullando dopo un po' → l'avviso");
  await page.evaluate(() => { window.__lenta = false; });
  await prova([{ name:[], tel:[] }], null, "Il contatto è arrivato senza nome e senza numero", "rubrica: contatto vuoto → lo dice");
  await prova(null, "SecurityError", "La rubrica non ha risposto (SecurityError)", "rubrica: errore → lo dice, con il tipo di errore");
  // nome e numero arrivati anche come testo semplice; restano tornando sull'app (l'app ridisegna)
  await page.evaluate(() => { window.__rubricaErrore = null; window.__contatti = [{ name:"Ugo Testo", tel:"333 000 0050" }]; });
  await page.click(".sheet button[data-act=rubrica]");
  await page.waitForFunction(() => document.querySelector(".sheet input[name=nome]").value === "Ugo Testo");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.waitForTimeout(1200);
  check(await page.inputValue(".sheet input[name=nome]") === "Ugo Testo" && await page.inputValue(".sheet input[name=contatto]") === "+393330000050",
    "rubrica: il contatto resta nel modulo anche quando l'app ridisegna");
  // un nome scritto prima viene sostituito da quello della rubrica; dopo, si corregge a mano
  await page.fill(".sheet input[name=nome]", "Scritto a mano");
  await page.evaluate(() => { window.__contatti = [{ name:["Vera Rubrica"], tel:["333 000 0051", "333 000 0052"] }]; });
  await page.click(".sheet button[data-act=rubrica]");
  await page.locator(".sheet .scegli-numero button").first().waitFor();
  check(await page.inputValue(".sheet input[name=nome]") === "Vera Rubrica", "rubrica: il nome della rubrica prende il posto di quello scritto");
  await page.click(".sheet .scegli-numero button:has-text('+393330000052')");
  check(await page.inputValue(".sheet input[name=contatto]") === "+393330000052" && !(await page.locator(".sheet .scegli-numero button").count()),
    "rubrica: scelto il numero, l'elenco sparisce");
  await page.fill(".sheet input[name=nome]", "Vera Corretta");
  await page.click(".sheet button.primary");
  await page.getByText("Vera Corretta nella tua lista").waitFor();
  await sync(page);
  check(DB.persone.some(x => x.nome === "Vera Corretta" && x.contatto === "+393330000052"), "rubrica: si salva quello che c'è nei campi");
  await page.click("button[data-act=persona-nuova]");
  check(await page.inputValue(".sheet input[name=nome]") === "" && await page.inputValue(".sheet input[name=contatto]") === "", "rubrica: riaprendo, il modulo è vuoto");
  check(!errori.length, "rubrica, avvisi: nessun errore nella pagina");
  await ctx.close();
}

// 77. «Condividi → Growup» dall'app Contatti (Android 17): il manifest, il service worker che tiene solo nomi e numeri,
//     l'app che apre l'elenco «Nomi dalla rubrica»
{
  const man = JSON.parse(fs.readFileSync(S + "/../manifest.webmanifest", "utf8")), sh = man.share_target || {};
  check(sh.action === "./condividi" && sh.method === "POST" && sh.enctype === "multipart/form-data"
    && (sh.params.files || []).some(f => f.name === "contatti" && f.accept.includes("text/x-vcard") && f.accept.includes(".vcf")),
    "condividi: Growup tra le app di «Condividi» per i file dei contatti");
  /* il lettore del service worker, provato da solo */
  const vm = await import("node:vm");
  const cx = { self:{ addEventListener(){}, registration:{ scope:"https://x/growup-team/" } }, location:{ origin:"https://x" }, caches:{}, URL, Response:class{}, TextDecoder, Uint8Array };
  vm.createContext(cx); vm.runInContext(fs.readFileSync(S + "/../sw.js", "utf8"), cx);
  const vc = ["BEGIN:VCARD", "VERSION:2.1", "N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Ross=C3=AC;Nicol=C3=B2;;;",
    "FN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Nicol=C3=B2 Ross=C3=AC", "TEL;CELL:+39 333 000 0060", "TEL;HOME:02 000 0061", "EMAIL;HOME:non@serve.it", "END:VCARD",
    "BEGIN:VCARD", "VERSION:3.0", "N:Bianchi;Luca;;;", "TEL;TYPE=CELL:333-000-0062", "ADR;TYPE=HOME:;;Via Prova 1;Città;;;Italia", "PHOTO;ENCODING=b;TYPE=JPEG:AAAA", " BBBB==", "NOTE:segreto", "END:VCARD",
    "BEGIN:VCARD", "VERSION:4.0", "FN:Anna\\, la cugina", "TEL;VALUE=uri;TYPE=cell:tel:+39-333-000-0063", "END:VCARD"].join("\r\n");
  const letti = JSON.parse(JSON.stringify(cx.contattiDaVcard(vc)));
  check(JSON.stringify(letti) === JSON.stringify([{ nome:"Nicolò Rossì", tel:["+39 333 000 0060", "02 000 0061"] }, { nome:"Luca Bianchi", tel:["333-000-0062"] },
    { nome:"Anna, la cugina", tel:["+39-333-000-0063"] }]) && !/serve|Prova 1|segreto|AAAA/.test(JSON.stringify(letti)),
    "condividi: dal file vCard solo nomi e numeri (2.1 con accenti, 3.0, 4.0); niente email, indirizzi, foto, note (" + JSON.stringify(letti) + ")");
  /* l'app: si apre con ?condivisi=1 e trova nella cache quello che il service worker ha messo da parte */
  const entraCondivisi = async (contatti, tema) => {
    const c = await browser.newContext({ viewport:{ width:360, height:780 }, colorScheme:tema || "light", locale:"it-IT", timezoneId:"Europe/Rome", bypassCSP:true, reducedMotion:"reduce" });
    await c.route(/cdn\.jsdelivr\.net/, r => r.abort());
    await c.route(/challenges\.cloudflare\.com/, r => r.fulfill({ contentType:"text/javascript", body:
      "window.turnstile={render:function(el,o){setTimeout(function(){o.callback('tok-prova')},50)}};" }));
    await c.addInitScript(dati => { window.__cachePronta = caches.open("growup-condivisi").then(x => x.put(new URL("condivisi", location.href.replace(/[?#].*$/, "")).href,
      new Response(JSON.stringify(dati), { headers:{ "Content-Type":"application/json" } }))); }, contatti);
    await c.addInitScript(([db, m]) => { window.__DB = db; eval(m); }, [DB, mock]);
    const pg = await c.newPage(); pg.on("dialog", d => d.accept()); pg.on("pageerror", e => errori.push(String(e)));
    await pg.addLocatorHandler(pg.locator(".festa.traguardo"), async t => { await t.locator("button[data-act=traguardo-chiudi]").click(); });
    await pg.goto(BASE + "?condivisi=1#chiave=" + "a".repeat(32));
    return { c, pg };
  };
  let { c, pg } = await entraCondivisi([{ nome:"Ines Condivisa", tel:["347 555 0170"] }, { nome:"Oreste Condiviso", tel:["347 555 0171", "02 555 0172"] }, { nome:"", tel:[] }]);
  await pg.locator(".sheet .rubrica-molti").waitFor();
  check(await pg.locator(".sheet .rubrica-molti li").count() === 2 && await pg.locator(".sheet input[name=r-tel-0]").inputValue() === "+393475550170"
    && (await pg.locator(".sheet .aggiungi-molti").innerText()).trim() === "Aggiungi 2 nomi" && !(await pg.evaluate(() => location.search)),
    "condividi: Growup si apre con l'elenco «Nomi dalla rubrica» (numeri puliti) e l'indirizzo torna pulito");
  check(await pg.evaluate(async () => !(await (await caches.open("growup-condivisi")).match(new URL("condivisi", location.href).href))),
    "condividi: nomi e numeri messi da parte si cancellano appena letti");
  await pg.click(".sheet .aggiungi-molti");
  await pg.getByText("2 nomi nella tua lista").waitFor();
  await sync(pg);
  check(["Ines Condivisa", "Oreste Condiviso"].every(n => DB.persone.some(x => x.nome === n)), "condividi: «Aggiungi 2 nomi» li mette nella Lista");
  await c.close();
  // un contatto solo: il modulo di un nome già compilato
  ({ c, pg } = await entraCondivisi([{ nome:"Pia Sola", tel:["347 555 0180"] }], "dark"));
  await pg.locator(".sheet input[name=nome]").waitFor();
  check(await pg.inputValue(".sheet input[name=nome]") === "Pia Sola" && await pg.inputValue(".sheet input[name=contatto]") === "+393475550180",
    "condividi: un contatto solo → il modulo di un nome già compilato");
  await pg.screenshot({ path: S + "/e2e/77-condividi-uno-dark.png" });
  await c.close();
  // niente contatti nel file
  ({ c, pg } = await entraCondivisi([]));
  await pg.locator(".toast", { hasText:"In quello che hai condiviso non ho trovato contatti" }).waitFor();
  check(!(await pg.locator(".sheet").count()), "condividi: senza contatti l'avviso, nessun modulo");
  await c.close();
  check(!errori.length, "condividi: nessun errore nella pagina");
}

// 78. Il tasto Indietro del telefono: chiude il foglio o torna alla schermata di prima, senza uscire dall'app; i pulsanti
//     dell'app tolgono la stessa voce della cronologia (niente fogli che si riaprono, niente doppio Indietro)
for(const tema of ["light", "dark"]){
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema }, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  const livello = () => page.evaluate(() => (history.state && history.state.growup) || 0);
  const aspetta = n => page.waitForFunction(x => ((history.state && history.state.growup) || 0) === x, n);
  const indietro = async n => { await page.goBack({ waitUntil:"commit" }); await aspetta(n); };
  const titolo = () => page.locator("#app h1").first().innerText();
  const foglio = () => page.locator(".sheet").count();
  const base = await page.evaluate(() => history.length);
  /* Chrome su Android salta con Indietro le voci aggiunte senza un tocco (e la schermata da cui sono state aggiunte):
     l'app ne deve aggiungere solo subito dopo un tocco o un tasto. Qui si segna ogni pushState e se c'era il tocco. */
  await page.evaluate(() => { window.__senzaTocco = 0; window.__voci = 0; const ps = history.pushState.bind(history);
    history.pushState = (a, b, c) => { window.__voci++; if(!navigator.userActivation.isActive) window.__senzaTocco++; return ps(a, b, c); }; });
  check(await livello() === 0, `indietro ${tema}: sulla schermata principale nessuna voce in più`);
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
  check(await livello() === 0 && await page.evaluate(() => history.length) === base, `indietro ${tema}: le schede principali non aggiungono voci`);
  // una scheda: Indietro torna alla Lista
  const persona = page.locator("button[data-act=apri-persona]", { hasText:"Primo Numero" });
  await persona.click();
  await aspetta(1);
  check(await titolo() === "La mia lista" && await page.locator("#app h2", { hasText:"Primo Numero" }).count() === 1, `indietro ${tema}: la scheda aggiunge una voce`);
  await indietro(0);
  check(await titolo() === "Persone" && !(await page.locator("#app h2", { hasText:"Primo Numero" }).count()), `indietro ${tema}: Indietro dalla scheda torna alla Lista`);
  // «‹ La mia lista» toglie la stessa voce: dopo, un foglio aperto e Indietro non riaprono la scheda
  await persona.click(); await aspetta(1);
  await page.click("button[data-act=torna-lista]"); await aspetta(0);
  await page.click("button[data-act=persona-nuova]"); await aspetta(1);
  check(await foglio() === 1, `indietro ${tema}: «+ Nome» apre il foglio con una voce`);
  await indietro(0);
  check(!(await foglio()) && await titolo() === "Persone", `indietro ${tema}: Indietro chiude il foglio e non riapre la scheda chiusa con «‹ La mia lista»`);
  // «Annulla» toglie la voce del foglio
  await page.click("button[data-act=persona-nuova]"); await aspetta(1);
  await page.click(".sheet [data-act=chiudi]"); await aspetta(0);
  check(!(await foglio()) && await page.evaluate(() => history.length) <= base + 1, `indietro ${tema}: «Annulla» chiude il foglio e toglie la voce`);
  // foglio sopra una scheda: Indietro chiude il foglio, il secondo Indietro la scheda
  await persona.click(); await aspetta(1);
  await page.click("button[data-act=persona-modifica]"); await aspetta(2);
  await indietro(1);
  check(!(await foglio()) && await page.locator("#app h2", { hasText:"Primo Numero" }).count() === 1, `indietro ${tema}: Indietro chiude il foglio e lascia la scheda aperta`);
  await indietro(0);
  check(await titolo() === "Persone", `indietro ${tema}: il secondo Indietro torna alla Lista`);
  // campi compilati: «Vuoi uscire senza salvare?» (finestra dell'app); con «Annulla» il foglio resta com'era e un altro Indietro
  // chiede di nuovo, senza uscire dall'app (sul telefono la finestra di sistema non contava come tocco e Chrome saltava la voce)
  const domanda = page.locator(".domanda-uscita");
  let nativa = 0; page.on("dialog", () => { nativa++; });
  await page.click("button[data-act=persona-nuova]"); await aspetta(1);
  await page.click(".sheet input[name=nome]");
  await page.locator(".sheet input[name=nome]").pressSequentially("Nome Da Non Perdere");
  await aspetta(2);
  check(true, `indietro ${tema}: scrivendo nel foglio si aggiunge la voce di guardia`);
  await page.goBack({ waitUntil:"commit" }); await aspetta(1);
  await domanda.waitFor();
  check(await foglio() === 1 && await page.inputValue(".sheet input[name=nome]") === "Nome Da Non Perdere"
    && (await domanda.innerText()).includes("Vuoi uscire senza salvare?") && nativa === 0,
    `indietro ${tema}: con campi compilati chiede «Vuoi uscire senza salvare?» nella finestra dell'app`);
  if(tema === "light") await page.screenshot({ path: S + `/e2e/78-uscire-light.png` });
  await domanda.locator("button[data-act=uscita-annulla]").click();
  await aspetta(2);
  check(!(await domanda.count()) && await page.inputValue(".sheet input[name=nome]") === "Nome Da Non Perdere", `indietro ${tema}: «Annulla» lascia il foglio com'era e rimette la voce`);
  await page.goBack({ waitUntil:"commit" }); await aspetta(1);
  await domanda.waitFor();
  check(await foglio() === 1 && await titolo() === "Persone", `indietro ${tema}: dopo «Annulla» un altro Indietro chiede di nuovo (non esce dall'app)`);
  if(tema === "dark") await page.screenshot({ path: S + `/e2e/78-uscire-dark.png` });
  // Indietro ancora, con la domanda aperta: si esce dal foglio senza salvare ma si resta nell'app
  await page.goBack({ waitUntil:"commit" }); await aspetta(0);
  check(!(await foglio()) && !(await domanda.count()) && await titolo() === "Persone" && page.url().startsWith(BASE), `indietro ${tema}: Indietro sulla domanda chiude il foglio, l'app resta aperta`);
  // «Esci» chiude il foglio senza salvare
  await page.click("button[data-act=persona-nuova]"); await aspetta(1);
  await page.click(".sheet input[name=nome]"); await page.locator(".sheet input[name=nome]").pressSequentially("Altro Da Perdere"); await aspetta(2);
  await page.goBack({ waitUntil:"commit" }); await domanda.waitFor();
  await domanda.locator("button[data-act=uscita-esci]").click(); await aspetta(0);
  await sync(page);
  check(!(await foglio()) && !DB.persone.some(x => x.nome === "Altro Da Perdere"), `indietro ${tema}: «Esci» chiude il foglio senza salvare`);
  // cancellando quello che si è scritto la voce di guardia si toglie
  await page.click("button[data-act=persona-nuova]"); await aspetta(1);
  await page.click(".sheet input[name=nome]"); await page.locator(".sheet input[name=nome]").pressSequentially("X"); await aspetta(2);
  await page.locator(".sheet input[name=nome]").press("Backspace"); await aspetta(1);
  // un foglio vuoto si chiude senza domande
  await indietro(0);
  check(!(await foglio()) && !(await domanda.count()) && nativa === 0, `indietro ${tema}: un foglio vuoto si chiude senza domande`);
  // il salvataggio che chiude il foglio toglie la voce
  if(tema === "light"){
    await page.click("button[data-act=persona-nuova]"); await aspetta(1);
    await page.fill(".sheet input[name=nome]", "Nome Indietro");
    await page.click(".sheet button.primary");
    await page.getByText("Nome Indietro nella tua lista").waitFor(); await aspetta(0);
    await persona.click(); await aspetta(1);
    await indietro(0);
    check(!(await foglio()) && await titolo() === "Persone", `indietro ${tema}: dopo «Salva» Indietro non riapre il foglio`);
  }
  // il Profilo: da Io e da una scheda
  await page.click("button[data-act=vista-io]");
  await page.click("button[data-act=vista-profilo]"); await aspetta(1);
  await indietro(0);
  check(await titolo() === "Ciao Stefano e Alessia", `indietro ${tema}: Indietro dal Profilo torna a Io`);
  await page.click("button[data-act=vista-profilo]"); await aspetta(1);
  await page.click("button[data-act=profilo-indietro]"); await aspetta(0);
  check(await titolo() === "Ciao Stefano e Alessia", `indietro ${tema}: «‹ Indietro» del Profilo toglie la voce`);
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
  await persona.click(); await aspetta(1);
  await page.click("button[data-act=vista-profilo]"); await aspetta(2);
  await indietro(1);
  check(await page.locator("#app h2", { hasText:"Primo Numero" }).count() === 1, `indietro ${tema}: dal Profilo aperto da una scheda si torna alla scheda`);
  await page.click("button[data-act=vista-profilo]"); await aspetta(2);
  await page.click("button[data-act=vista-gruppo]"); await aspetta(0);
  check(await titolo() === "Il mio gruppo", `indietro ${tema}: una scheda principale toglie tutte le voci`);
  // la scheda di un partner
  await page.locator("button[data-act=apri-scheda]").first().click(); await aspetta(1);
  check(await titolo() === "Scheda partner", `indietro ${tema}: la scheda partner aggiunge una voce`);
  await indietro(0);
  check(await titolo() === "Il mio gruppo", `indietro ${tema}: Indietro dalla scheda partner torna al Gruppo`);
  // l'Obiettivo aperto da Io è una sotto-pagina; dalla scheda «Obiettivo» no
  await page.click("button[data-act=vista-io]");
  const riga = page.locator("button[data-act=obiettivo-da-io]");
  if(await riga.count()){
    await riga.click(); await aspetta(1);
    check(await titolo() === "Il mio obiettivo", `indietro ${tema}: l'Obiettivo da Io aggiunge una voce`);
    await indietro(0);
    check(await titolo() === "Ciao Stefano e Alessia", `indietro ${tema}: Indietro dall'Obiettivo torna a Io`);
  }
  await page.click("button[data-act=vista-obiettivo]");
  check(await livello() === 0, `indietro ${tema}: la scheda «Obiettivo» non aggiunge voci`);
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
  check(await page.evaluate(() => window.__voci) > 10 && await page.evaluate(() => window.__senzaTocco) === 0,
    `indietro ${tema}: ogni voce della cronologia è aggiunta subito dopo un tocco (${await page.evaluate(() => window.__voci)} voci)`);
  await page.screenshot({ path: S + `/e2e/78-indietro-${tema}.png` });
  check(!errori.length, `indietro ${tema}: nessun errore nella pagina`);
  await ctx.close();
}

// 79. Doppioni e «+ Contatto»: i nomi suggeriti mentre si scrive (Lista e Clienti, senza accenti, fino a 5) e l'avviso ambra
//     anche per il nome uguale in «+ Nome» (Lista, Clienti, Rubrica); gli omonimi si possono salvare lo stesso
for(const tema of ["light", "dark"]){
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema }, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  const sugg = page.locator(".sheet #suggerimenti-contatto li");
  const avviso = page.locator(".sheet .avviso-doppione");
  const conta = (nome, tipo) => DB.persone.filter(x => x.nome === nome).length;
  if(tema === "light"){
    // un nome con gli accenti nella Lista
    await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
    await page.click("button[data-act=persona-nuova]");
    await page.fill(".sheet input[name=nome]", "Agnès Càruso");
    await page.click(".sheet button.primary");
    await page.getByText("Agnès Càruso nella tua lista").waitFor();
    await page.click("button[data-act=vista-io]");
  }
  // «+ Contatto»: la frase di prima non c'è più; i suggerimenti compaiono solo scrivendo
  await page.click("button[data-act=contatto-rapido]");
  check(!(await page.locator(".sheet").innerText()).includes("scrivi il nome uguale") && await sugg.count() === 0,
    `contatto ${tema}: niente frase «scrivi il nome uguale», nessun suggerimento a campo vuoto`);
  await page.fill(".sheet input[name=nome]", "caruso");
  /* nel tema scuro c'è anche l'omonimo salvato nel tema chiaro: il primo è già contattato (in corso), l'altro in lista */
  const n1 = tema === "light" ? 1 : 2, testi = (await sugg.allInnerTexts()).map(x => x.replace(/\s+/g, " "));
  check(await sugg.count() === n1 && testi.some(x => x.includes(tema === "light" ? "Agnès Càruso · in lista" : "Agnès Càruso · in corso")),
    `contatto ${tema}: scrivendo il cognome senza accenti compare «Agnès Càruso · ${tema === "light" ? "in lista" : "in corso"}»`);
  await page.fill(".sheet input[name=nome]", "AGNES");
  check(await sugg.count() === n1, `contatto ${tema}: anche solo il nome, in maiuscolo e senza accenti`);
  await page.fill(".sheet input[name=nome]", "o");
  const quanti = await sugg.count();
  check(quanti === 5 && DB.persone.filter(x => /o/i.test(x.nome.normalize("NFD"))).length > 5, `contatto ${tema}: al massimo 5 suggerimenti (${quanti})`);
  await page.fill(".sheet input[name=nome]", "Ines");
  check((await sugg.allInnerTexts()).some(x => x.includes("Ines Condivisa")), `contatto ${tema}: suggerisce anche i nomi presi dalla rubrica`);
  // anche i clienti
  const cliente = DB.persone.find(x => x.esito === "cliente" && x.proprietario === "R");
  if(cliente){ await page.fill(".sheet input[name=nome]", cliente.nome.split(" ")[0]);
    check((await sugg.allInnerTexts()).some(x => x.replace(/\s+/g, " ").includes(cliente.nome + " · cliente")), `contatto ${tema}: suggerisce anche i Clienti, con «· cliente»`); }
  if(tema === "light"){
    // toccando un suggerimento il contatto si segna su quella persona
    await page.fill(".sheet input[name=nome]", "agnes car");
    await sync(page);
    const prima = DB.persone.length, ag = DB.persone.find(x => x.nome === "Agnès Càruso");
    const passi = () => (DB.passi || []).filter(x => x.persona_id === ag.id && x.tipo === "contatto").length, p0 = passi();
    await page.screenshot({ path: S + `/e2e/79-suggerimenti-${tema}.png` });
    await sugg.first().click();
    await page.getByText("Contatto con Agnès registrato").waitFor();
    await sync(page);
    check(!(await page.locator(".sheet").count()) && DB.persone.length === prima && passi() === p0 + 1,
      "contatto: dal suggerimento il contatto si segna su quella persona, nessun nome nuovo");
  } else {
    await page.fill(".sheet input[name=nome]", "car");
    await page.screenshot({ path: S + `/e2e/79-suggerimenti-${tema}.png` });
    await page.click(".sheet [data-act=chiudi]");
  }
  // «+ Nome»: il nome uguale (senza accenti e maiuscole) → avviso ambra con la scheda da aprire
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=lista]");
  await page.click("button[data-act=persona-nuova]");
  await page.fill(".sheet input[name=nome]", "agnes  CARUSO");
  check(await avviso.isHidden(), `nome ${tema}: mentre si scrive nessun avviso`);
  await page.locator(".sheet input[name=nome]").press("Tab");
  await avviso.locator("button[data-act=apri-doppione]").waitFor();
  check((await avviso.innerText()).includes("È già nella tua lista: Agnès Càruso"), `nome ${tema}: nome con accenti e maiuscole diversi → «È già nella tua lista: Agnès Càruso»`);
  await page.screenshot({ path: S + `/e2e/79-nome-doppio-${tema}.png` });
  if(tema === "light"){
    // cambiando il nome l'avviso sparisce
    await page.fill(".sheet input[name=nome]", "Agnese Caruso");
    await page.locator(".sheet input[name=nome]").press("Tab");
    check(await avviso.isHidden(), "nome: un nome diverso non dà l'avviso");
    // l'omonimo si salva lo stesso: il primo «Salva» mostra l'avviso, il secondo salva
    await page.fill(".sheet input[name=nome]", "Agnès Càruso");
    await page.click(".sheet button.primary");
    await avviso.locator("button[data-act=apri-doppione]").waitFor();
    check(await page.locator(".sheet").count() === 1, "nome: nome identico, al primo «Salva» l'avviso e il modulo resta aperto");
    await page.waitForTimeout(800);
    await page.click(".sheet button.primary");
    await page.getByText("Agnès Càruso nella tua lista").waitFor();
    await sync(page);
    check(conta("Agnès Càruso") === 2, "nome: l'omonimo si può salvare lo stesso");
    // nome e telefono uguali: un solo avviso
    await page.click("button[data-act=persona-nuova]");
    await page.fill(".sheet input[name=nome]", "Primo Numero");
    await page.fill(".sheet input[name=contatto]", "333 000 0010");
    await page.locator(".sheet input[name=contatto]").press("Tab");
    await avviso.locator("button[data-act=apri-doppione]").waitFor();
    const t = await avviso.innerText();
    check(await page.locator(".sheet .avviso-doppione:visible").count() === 1 && t.split("È già nella tua lista").length === 2 && t.includes("Primo Numero"),
      "nome: se coincidono nome e telefono, un solo avviso");
    // «Apri la sua scheda»
    await avviso.locator("button[data-act=apri-doppione]").click();
    await page.locator(".sheet").waitFor({ state:"detached" });
    check(await page.locator("#app h2", { hasText:"Primo Numero" }).count() === 1, "nome: «Apri la sua scheda» apre la scheda");
    await page.click("button[data-act=torna-lista]");
    // nei Clienti
    if(cliente){
      await page.click("button[data-sez=clienti]");
      await page.click("button[data-act=cliente-nuovo]");
      await page.fill(".sheet input[name=nome]", cliente.nome.toUpperCase());
      await page.locator(".sheet input[name=nome]").press("Tab");
      await avviso.locator("button[data-act=apri-doppione]").waitFor();
      check((await avviso.innerText()).includes(cliente.nome), "nome: anche in «+ Nome» dei Clienti");
      await page.click(".sheet [data-act=chiudi]");
      await page.click("button[data-sez=lista]");
    }
    // dalla Rubrica: un contatto con lo stesso nome (senza numero)
    await page.evaluate(() => { window.ContactsManager = function(){}; Object.defineProperty(navigator, "contacts", { configurable:true,
      value:{ select:async () => [{ name:["PRIMO NUMERO"], tel:[] }] } }); });
    await page.click("button[data-act=persona-nuova]");
    await page.click(".sheet button[data-act=rubrica]");
    await avviso.locator("button[data-act=apri-doppione]").waitFor();
    check((await avviso.innerText()).includes("Primo Numero"), "nome: anche con il nome preso dalla Rubrica");
    await page.click(".sheet [data-act=chiudi]");
    // dalla Rubrica, più contatti: il nome uguale è segnato nell'elenco
    await page.evaluate(() => { Object.defineProperty(navigator, "contacts", { configurable:true,
      value:{ select:async () => [{ name:["primo numero"], tel:[] }, { name:["Nome Mai Visto"], tel:["347 555 0199"] }] } }); });
    await page.click("button[data-act=persona-nuova]");
    await page.click(".sheet button[data-act=rubrica]");
    await page.locator(".sheet .rubrica-molti").waitFor();
    check(await page.locator(".sheet .rubrica-molti li.doppione").count() === 1
      && (await page.locator(".sheet .rubrica-molti li.doppione").innerText()).includes("È già nella tua lista: Primo Numero"),
      "nome: nell'elenco della Rubrica il nome uguale ha l'avviso");
    await page.click(".sheet [data-act=chiudi]");
  } else await page.click(".sheet [data-act=chiudi]");
  check(!errori.length, `doppioni ${tema}: nessun errore nella pagina`);
  await ctx.close();
}

// 80. Persone: le linguette in ordine Lista | Clienti | Target; all'inizio è aperta la Lista
for(const tema of ["light", "dark"]){
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema }, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-persone]");
  const sez = page.locator(".sezioni-persone button");
  check(JSON.stringify(await sez.allInnerTexts()) === JSON.stringify(["Lista", "Clienti", "Target"]), `persone ${tema}: linguette Lista | Clienti | Target`);
  check(await page.getAttribute(".sezioni-persone button[data-sez=lista]", "aria-pressed") === "true" && await page.locator(".testa-sezione", { hasText:"La mia lista" }).count() === 1,
    `persone ${tema}: all'inizio è aperta la Lista`);
  await page.screenshot({ path: S + `/e2e/80-linguette-${tema}.png`, clip:{ x:0, y:0, width:360, height:260 } });
  await page.click("button[data-sez=target]");
  check(await page.getAttribute(".sezioni-persone button[data-sez=target]", "aria-pressed") === "true", `persone ${tema}: Target si apre dall'ultima linguetta`);
  check(!errori.length, `persone ${tema}: nessun errore nella pagina`);
  await ctx.close();
}

// 81. Il primo incontro con lo sponsor (e «Partenza con te» vista dallo sponsor): data nel futuro →
//     «fissato per» senza spunta; data di oggi o passata → ✓ «fatto [giorno mese]». Lo sblocco della fase non cambia.
//     «Da dove parti?» subito dopo il passo 1: «Passo 2 di 2» sopra il titolo.
{
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), ora = new Date().toISOString();
  const MESI_T = ["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
  const it = d => `${Number(d.slice(8))} ${MESI_T[Number(d.slice(5, 7)) - 1]}`;
  DB.partners.push({ id:"ni81", nome:"Nina Incontro", sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:"b1".repeat(16), codice_invito:"NI81NI", codice_amway:"7981001",
    data_iscrizione:giorno(-2), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, conPercorso:true });
  DB.partners.push({ id:"pu81", nome:"Pio Upline", sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:"c1".repeat(16), codice_invito:"PU81PU", codice_amway:"7981002",
    data_iscrizione:giorno(-300), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, conPercorso:true, punto_upline:giorno(-2) });
  const ni = DB.partners.find(p => p.id === "ni81");
  for(const [n, tema] of [[2, "light"], [0, "dark"], [-3, "light"]]){
    ni.incontro_sponsor = giorno(n);
    const fatto = n <= 0, quando = fatto ? `fatto ${it(giorno(n))}` : "fissato per ";
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema }, "#chiave=" + "b1".repeat(16)));
    await page.getByText("Ciao Nina").waitFor();
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
    const pc = page.locator(".card.percorso-partenza"), r = pc.locator(".percorso-l li", { hasText:"Primo incontro con il tuo sponsor" });
    const testo = await r.innerText(), spuntata = await r.evaluate(e => e.classList.contains("fatto"));
    check(spuntata === fatto && testo.includes(quando) && (await r.locator("button[data-act=incontro-fissa]").count() === (fatto ? 0 : 1)),
      `incontro ${n > 0 ? "nel futuro" : n === 0 ? "di oggi" : "passato"}: ${fatto ? "✓ «" + quando + "»" : "niente spunta, «fissato per», «Cambia»"} (${testo.replace(/\s+/g, " ")})`);
    check((await pc.locator(".fase-titolo").innerText()).trim() === "Partenza con lo sponsor", `incontro ${n}: la fase resta «Partenza con lo sponsor» (mancano i 30 nomi)`);
    await pc.screenshot({ path: S + `/e2e/81-incontro-${n > 0 ? "futuro" : n === 0 ? "oggi" : "passato"}-${tema}.png` });
    await ctx.close();
    // lo sponsor, nella scheda di Nina: «Partenza con te»
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema }, "#chiave=" + "a".repeat(32)));
    await page.getByText("Ciao Stefano e Alessia").waitFor();
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
    await page.click("button[data-act=vista-gruppo]");
    await page.locator(".albero.struttura button[data-act=apri-scheda]", { hasText:"Nina Incontro" }).first().click();
    const ps = page.locator(".partenza-scheda li", { hasText:"Partenza con te" });
    await ps.waitFor();
    const t2 = (await ps.innerText()).replace(/\s+/g, " ");
    check(t2.includes(fatto ? `Incontro fatto ${it(giorno(n))}` : "Incontro fissato per ") && !(await ps.evaluate(e => e.classList.contains("fatto"))),
      `sponsor, incontro ${n}: «${fatto ? "Incontro fatto" : "Incontro fissato per"}», la spunta resta della fase (${t2})`);
    await ctx.close();
  }
  // con i 30 nomi la fase si sblocca come prima (anche con l'incontro nel futuro)
  DB.persone = (DB.persone || []).concat(Array.from({ length:30 }, (_, i) => ({ id:"ni81n" + i, proprietario:"ni81", nome:"Nome Nina " + (i + 1), fase:"lista", esito:null, creato_il:ora })));
  ni.incontro_sponsor = giorno(3);
  ({ ctx, page } = await apri({}, "#chiave=" + "b1".repeat(16)));
  await page.getByText("Ciao Nina").waitFor();
  check((await page.locator(".percorso-partenza .fase-titolo").innerText()).trim() === "Il primo ordine", "incontro fissato + 30 nomi: la fase si sblocca come prima");
  await ctx.close();
  // il punto con l'upline di un avviato (tolto il 12 novembre 2026): anche con un giorno salvato (passato o futuro) non si vede
  for(const n of [-2, 4]){
    DB.partners.find(p => p.id === "pu81").punto_upline = giorno(n);
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + "c1".repeat(16)));
    await page.getByText("Ciao Pio").waitFor();
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
    check(!(await page.locator(".card.per-iniziare li", { hasText:"upline" }).count()) && !/punto con la tua upline/i.test(await page.locator("#app").innerText())
      && !(await page.locator("[data-act=punto-fissa], [data-act=punto-fatto]").count()), `punto con l'upline ${n < 0 ? "passato" : "nel futuro"}: non c'è più (né «Per iniziare» né «La prossima cosa»)`);
    await ctx.close();
  }
  // lo sponsor, nella scheda di Pio: niente «Per iniziare» (ha il perché e non ha un gruppo), niente punto con la sua upline
  Object.assign(DB.partners.find(p => p.id === "pu81"), { punto_upline:giorno(-1), punto_upline_fatto:null });
  ({ ctx, page } = await apri({}, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-gruppo]");
  check(!(await page.locator(".nuovi-partenza li", { hasText:"Pio Upline" }).count()), "sponsor: Pio (avviato senza gruppo) non è tra i nuovi in partenza");
  await page.locator(".albero.struttura button[data-act=apri-scheda]", { hasText:"Pio Upline" }).first().click();
  await page.locator("button[data-act=scheda-tab]").first().waitFor();
  await page.waitForTimeout(300);
  check(!(await page.locator(".partenza-scheda").count()) && !/punto con la sua upline/i.test(await page.locator("#app").innerText()),
    "sponsor, scheda di Pio: niente «Per iniziare» né punto con la sua upline");
  await ctx.close();
  // «Passo 2 di 2»: chi ha appena fatto il passo 1; chi è nell'app da tempo senza perché no
  for(const [id, nome, privacy, si, tema, k] of [["ob81", "Olga Passo", ora, true, "light", "9a"], ["ob82", "Otto Vecchio", "2026-01-01T00:00:00Z", false, "dark", "8b"]]){
    DB.partners.push({ id, nome, sponsor_id:"R", stato:"attivo", chiave:k.repeat(16), codice_invito:id.toUpperCase() + "XX", codice_amway:"79810" + id.slice(-2),
      privacy_accettata_il:privacy, confermato_il:ora, creato_il:ora, senzaObiettivo:true });
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema }, "#chiave=" + k.repeat(16)));
    await page.locator("h1", { hasText:"Dove vuoi arrivare?" }).waitFor();
    const passo = page.locator(".passo-ingresso .eyebrow", { hasText:"Passo 2 di 2" });
    check(await passo.count() === (si ? 1 : 0) && (!si || await passo.evaluate(e => e.compareDocumentPosition(document.querySelector("h1")) & Node.DOCUMENT_POSITION_FOLLOWING)),
      `«Da dove parti?»: ${si ? "«Passo 2 di 2» sopra il titolo dopo il passo 1" : "niente «Passo 2 di 2» per chi è nell'app da tempo"}`);
    if(si) for(const t of ["light", "dark"]){ await page.emulateMedia({ colorScheme:t }); await page.screenshot({ path: S + `/e2e/81-passo2-${t}.png`, clip:{ x:0, y:0, width:360, height:300 } }); }
    await ctx.close();
  }
  check(!errori.length, "incontro: nessun errore nella pagina");
}

// 82. «Da fare oggi» (Seguimi): sotto il nome di ogni azione con una persona il motivo, calcolato quando si disegna la riga
//     (nelle azioni salvate c'è solo l'id). Contatto: solo l'azione, «Da contattare» o in agenda l'appuntamento
//     (e nella Lista «In lista dal … (N giorni)» per chi è ancora in lista senza agenda); Follow-up: il testo
//     della lista di oggi (in ritardo dal … · prossimo passo; in agenda il suo «per cosa»); Cliente: il motivo dei clienti da
//     sentire. Motivo cambiato: si vede quello di adesso; senza motivo solo il nome. A 360 px il motivo va a capo nella card.
{
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome" }), oggiG = fmt.format(new Date());
  const giorno = n => fmt.format(new Date(Date.now() + n * 864e5)), anno = oggiG.slice(0, 4);
  const MESI_T = ["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
  const it = d => `${Number(d.slice(8))} ${MESI_T[Number(d.slice(5, 7)) - 1]}${d.slice(0, 4) !== anno ? " " + d.slice(0, 4) : ""}`;
  const gg = d => Math.round((Date.parse(oggiG + "T00:00:00Z") - Date.parse(d + "T00:00:00Z")) / 864e5);
  const p82 = (id, nome, extra) => Object.assign({ id, proprietario:"R", nome, fase:"lista", esito:null, creato_il:`${anno}-01-05T10:00:00Z` }, extra);
  DB.persone = (DB.persone || []).filter(x => x.proprietario !== "R").concat([
    p82("c82a", "Nora Contattodalla Listadiprova", { fonte:"conoscenza" }),
    p82("c82b", "Ugo Giàcontattato", { fase:"contattato", creato_il:`${anno}-01-06T10:00:00Z` }),
    p82("c82c", "Ivo Senzafonte", { creato_il:`${anno}-01-07T10:00:00Z` }),
    p82("c82d", "Dora Inagenda", { creato_il:`${anno}-01-08T10:00:00Z`, prossima_data:giorno(1), prossima_come:"telefono", prossima_per:"contatto" }),
    p82("c82e", "Elio Nuovo", { creato_il:new Date().toISOString() }),
    p82("c82f", "Febo Ieri", { creato_il:giorno(-1) + "T10:00:00Z" }),
    p82("f82a", "Fede Ritardo", { fase:"piano", prossima_data:giorno(-2) }),
    p82("f82b", "Gino Agenda", { fase:"invitato", prossima_data:oggiG, prossima_ora:"18:30", prossima_come:"telefono", prossima_per:"piano" }),
    p82("f82c", "Lia Spostata", { fase:"followup", prossima_data:giorno(5) }),
    p82("k82a", "Bea Compleanno", { fase:"contattato", esito:"cliente", lasciati:[], compleanno:giorno(3).slice(5), creato_il:giorno(-60) + "T10:00:00Z" }),
    p82("k82b", "Carlo Tranquillo", { fase:"contattato", esito:"cliente", lasciati:[], creato_il:giorno(-60) + "T10:00:00Z" })]);
  const azioni82 = [["contatto", "c82a"], ["contatto", "c82b"], ["contatto", "c82c"], ["contatto", "c82d"], ["followup", "f82a"], ["followup", "f82b"], ["followup", "f82c"],
    ["cliente", "k82a"], ["cliente", "k82b"]].map(([tipo, id]) => ({ tipo, id })).concat([{ tipo:"formazione" }]);
  DB.seguimi = (DB.seguimi || []).filter(x => x.partner_id !== "R").concat([{ partner_id:"R", attivo:true, condividi:false }]);
  DB.seguimiGiorni = (DB.seguimiGiorni || []).filter(x => x.partner_id !== "R").concat([{ partner_id:"R", giorno:oggiG, azioni:azioni82, proposte:azioni82.length, fatte:0, per_tipo:{} }]);
  const prima82 = JSON.stringify(azioni82);
  for(const tema of ["light", "dark"]){
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema }, "#chiave=" + "a".repeat(32)));
    await page.getByText("Ciao Stefano e Alessia").waitFor();
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
    const dfo = page.locator(".lista-oggi"); await dfo.waitFor(); await tutteOggi(page);
    const motivo = async id => { const li = dfo.locator(`.oggi-riga[data-id="${id}"]`);
      return (await li.locator(".oggi-motivo").count()) ? (await li.locator(".oggi-motivo").innerText()).trim() : null; };
    if(tema === "light"){
      check(await motivo("c82a") === "Da contattare", "contatto: solo l'azione, senza data né giorni in lista né come la conosci (" + await motivo("c82a") + ")");
      check(await motivo("c82c") === "Da contattare", "contatto senza «Come lo conosci?»: lo stesso testo");
      check(await motivo("c82d") === `Domani · telefono · contatto`, "contatto in agenda: solo l'appuntamento, non da quanto è in lista (" + await motivo("c82d") + ")");
      check(await motivo("c82b") === null, "contatto già fatto (non più «In lista»): solo il nome");
      check(await motivo("f82a") === `In ritardo dal ${it(giorno(-2))} · Follow-up`, "follow-up in ritardo: lo stesso testo della lista di oggi (" + await motivo("f82a") + ")");
      /* 136: un appuntamento di oggi con l'ora sta in cima o nella riga grigia, non anche in una riga della lista */
      check(!(await dfo.locator(".oggi-riga[data-id=f82b]").count())
        && /chiama Gino/i.test(await dfo.locator(".appuntamento-cima, .riga-appuntamento").first().textContent()),
        "follow-up in agenda oggi alle 18:30: in cima o nella riga grigia, non ripetuto nelle righe");
      check(await motivo("f82c") === `${it(giorno(5))} · Chiusura`, "follow-up spostato: si vede la data di adesso (" + await motivo("f82c") + ")");
      check(/^Compleanno il \d+ \w+$/.test(await motivo("k82a") || ""), "cliente: il motivo dei clienti da sentire (" + await motivo("k82a") + ")");
      check(await motivo("k82b") === null, "cliente che non è più da sentire: solo il nome");
      check((await dfo.locator(".oggi-riga[data-id=c82a] .oggi-apri[data-act=apri-persona] .oggi-nome b").innerText()).trim() === "Nora Contattodalla Listadiprova",
        "il nome apre la scheda, il motivo sta sotto");
      check(await dfo.locator(".oggi-abitudini button[data-k=formazione]").count() === 1 && !(await dfo.locator(".oggi-riga", { hasText:"15 minuti" }).count()),
        "formazione: nella riga delle abitudini, non tra le persone");
    }
    // a 360 px: il motivo resta nella card, la spunta resta della sua misura
    const geo = await page.evaluate(() => { const card = document.querySelector(".lista-oggi").getBoundingClientRect();
      return [...document.querySelectorAll(".lista-oggi .oggi-riga")].map(li => { const m = li.querySelector(".oggi-motivo"), sp = li.querySelector(".spunta-oggi");
        const r = m ? m.getBoundingClientRect() : null, s = sp ? sp.getBoundingClientRect() : null;
        return { dentro:!r || (r.left >= card.left - 0.5 && r.right <= card.right + 0.5),
          spunta:!s || (Math.round(s.width) === 26 && Math.round(s.height) === 26 && s.right <= card.right + 0.5) }; }); });
    check(geo.every(x => x.dentro), `${tema}, 360 px: ogni motivo resta dentro la card`);
    check(geo.every(x => x.spunta), `${tema}, 360 px: la spunta non si stringe e resta nella card`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${tema}, 360 px: niente scorrimento orizzontale`);
    /* le barre fisse (linguette in alto, pulsanti in basso) coprirebbero la card nello screenshot */
    await page.evaluate(() => document.querySelectorAll("body *").forEach(e => { const p = getComputedStyle(e).position;
      if((p === "fixed" || p === "sticky") && !e.closest(".lista-oggi")) e.style.visibility = "hidden"; }));
    await dfo.screenshot({ path: S + `/e2e/82-motivi-${tema}.png` });
    await new Promise(r => setTimeout(r, 400)); await sync(page);
    await ctx.close();
  }
  // nella Lista: chi è ancora «In lista» senza agenda mostra da quando (data e giorni); in agenda solo l'appuntamento
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-filtro=tutti]");
  const sotto = async id => (await page.locator(`ul.persone button[data-act=apri-persona][data-id="${id}"] .grow > .small:last-child`).innerText()).trim();
  check(await sotto("c82a") === `In lista dal ${it(anno + "-01-05")} (${gg(anno + "-01-05")}\u00a0giorni)`, "Lista: «In lista dal … (N giorni)» (" + await sotto("c82a") + ")");
  check(await sotto("c82e") === "In lista da oggi", "Lista: scritto oggi, «In lista da oggi» (" + await sotto("c82e") + ")");
  check(await sotto("c82f") === `In lista dal ${it(giorno(-1))} (1\u00a0giorno)`, "Lista: scritto ieri, «(1 giorno)» (" + await sotto("c82f") + ")");
  check(await sotto("c82d") === `Domani · contatto`, "Lista: in agenda solo quando e per cosa, senza la fase (" + await sotto("c82d") + ")");
  check(/^Contattato · fermo da \d+ giorni$/.test(await sotto("c82b")), "Lista: chi ha già fatto un passo ha «fermo da», non da quando è in lista (" + await sotto("c82b") + ")");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "Lista a 360 px: niente scorrimento orizzontale");
  await page.evaluate(() => document.querySelectorAll("body *").forEach(e => { const p = getComputedStyle(e).position;
    if(p === "fixed" || p === "sticky") e.style.visibility = "hidden"; }));
  for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema });
    const l = page.locator("ul.persone").first(); await l.screenshot({ path: S + `/e2e/82-lista-${tema}.png` }); }
  await ctx.close();
  const g82 = DB.seguimiGiorni.find(x => x.partner_id === "R" && x.giorno === oggiG);
  check(JSON.stringify(g82.azioni) === prima82 && !JSON.stringify(g82).includes("motivo") && !JSON.stringify(g82).includes("Da contattare"),
    "nelle azioni salvate restano solo tipo e id: nessun motivo nel database");
  DB.persone = DB.persone.filter(x => !/^[cfk]82/.test(String(x.id)));
  DB.seguimiGiorni = DB.seguimiGiorni.filter(x => x.partner_id !== "R"); DB.seguimi = DB.seguimi.filter(x => x.partner_id !== "R");
  check(!errori.length, "motivi nella lista di oggi: nessun errore nella pagina");
}

// 83. Avviati (12 novembre 2026): Seguimi acceso da solo al primo ingresso, dopo «Da dove parti?», solo senza una riga in
//     «seguimi»; «condividi» spento. Chi l'ha spento resta spento; il nuovo nel percorso come prima (Seguimi alla festa).
//     Anteprima di Io di un avviato appena entrato a 360 px, chiaro e scuro.
{
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), ora = new Date().toISOString();
  const MSG = "Ogni mattina trovi le azioni del giorno in «Il mio giorno». Lo togli dal Profilo.";
  const nuovo83 = (id, nome, k, extra) => DB.partners.push(Object.assign({ id, nome, sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:k.repeat(16),
    codice_invito:id.toUpperCase() + "XX", codice_amway:"7983" + id.slice(-3), data_iscrizione:giorno(-200), privacy_accettata_il:ora, confermato_il:ora,
    partenza_confermata_il:ora, creato_il:ora, conPercorso:true, senzaObiettivo:true }, extra || {}));
  nuovo83("as83", "Alba Senzagruppo", "a3");
  nuovo83("ag83", "Gilda Congruppo", "b3");
  DB.partners.push({ id:"ag83u", nome:"Ugo Gilda", sponsor_id:"ag83", stato:"gestito", gestore_id:"ag83", codice_invito:"AG83UU", codice_amway:"7983901",
    data_iscrizione:giorno(-500), creato_il:ora });
  nuovo83("sp83", "Spina Spento", "c3");
  nuovo83("nu83", "Nora Nuova", "d3", { data_iscrizione:giorno(-3) });
  nuovo83("vc83", "Vito Vecchio", "e3", { privacy_accettata_il:"2026-01-01T00:00:00Z" });
  DB.seguimi = (DB.seguimi || []).filter(x => !["as83", "ag83", "sp83", "nu83", "vc83"].includes(x.partner_id))
    .concat([{ partner_id:"sp83", attivo:false, condividi:false }]);
  const riga = id => JSON.stringify((DB.seguimi || []).filter(x => x.partner_id === id).map(x => ({ attivo:x.attivo, condividi:x.condividi })));
  const entra83 = async (k, tema) => {
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema || "light" }, "#chiave=" + k.repeat(16)));
    await perche(page);
  };
  // l'avviata senza gruppo, appena entrata
  await entra83("a3");
  await page.getByText("Ciao Alba").waitFor();
  // (5 dicembre 2026) al primo ingresso nessun avviso: il Seguimi si accende in silenzio
  check(!(await page.locator("#toast .toast").count()), "avviata senza gruppo: dopo «Dove vuoi arrivare?» nessun avviso");
  check((await page.evaluate(() => !!(GROWUP_TEST.st.seguimi && GROWUP_TEST.st.seguimi.attivo))), "avviata senza gruppo: Seguimi acceso");
  check(await page.locator(".card.per-iniziare li[data-k=link]").count() === 1 && !/punto con la tua upline|nomi nella tua Lista/i.test(await page.locator("#app").innerText()),
    "avviata appena entrata: «Per iniziare» con il link, niente punto con l'upline, niente «Scrivi 30 nomi»");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "avviata appena entrata, 360 px: niente scroll orizzontale");
  await page.screenshot({ path: S + "/e2e/83-io-avviato-light.png", fullPage:true });
  await sync(page);
  check(riga("as83") === JSON.stringify([{ attivo:true, condividi:false }]), "nel database: Seguimi acceso, «condividi» spento");
  await page.click("button[data-act=vista-profilo]"); await page.locator(".guida-seguimi").waitFor();
  check(await page.locator("button[data-act=seguimi-attivo]").getAttribute("aria-checked") === "true"
    && await page.locator("button[data-act=seguimi-condividi]").getAttribute("aria-checked") === "false", "Profilo: Seguimi acceso (si toglie da qui), condividi spento");
  check(!errori.length, "avviata appena entrata: nessun errore nella pagina");
  await ctx.close();
  // la stessa Io in tema scuro (si rientra: il Seguimi resta acceso, nessun messaggio)
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:"dark" }, "#chiave=" + "a3".repeat(16)));
  await page.getByText("Ciao Alba").waitFor();
  check((await page.evaluate(() => !!(GROWUP_TEST.st.seguimi && GROWUP_TEST.st.seguimi.attivo))) && !(await page.locator("#toast .toast", { hasText:MSG }).count()), "rientrando: Seguimi acceso, il messaggio non torna");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "avviata, tema scuro a 360 px: niente scroll orizzontale");
  await page.screenshot({ path: S + "/e2e/83-io-avviato-dark.png", fullPage:true });
  await ctx.close();
  // l'avviata con un gruppo: Seguimi acceso e «Per iniziare · 1 di 2» (perché e mappa)
  await entra83("b3");
  await page.getByText("Ciao Gilda").waitFor();
  check(!(await page.locator("#toast .toast").count()) && (await page.evaluate(() => !!(GROWUP_TEST.st.seguimi && GROWUP_TEST.st.seguimi.attivo))), "avviata con gruppo: Seguimi acceso, nessun avviso");
  check((await page.locator(".card.per-iniziare .eyebrow").textContent()).trim() === "Per iniziare · 0 di 3"
    && await page.locator(".card.per-iniziare li", { hasText:"Importa la tua mappa" }).count() === 1, "avviata con gruppo: «Per iniziare · 0 di 3» con la mappa");
  await page.screenshot({ path: S + "/e2e/83-io-avviato-gruppo-light.png", fullPage:true });
  await sync(page); await ctx.close();
  check(riga("ag83") === JSON.stringify([{ attivo:true, condividi:false }]), "avviata con gruppo, nel database: Seguimi acceso, «condividi» spento");
  // l'avviata che l'aveva spento: resta spento
  await entra83("c3");
  await page.getByText("Ciao Spina").waitFor();
  check(!(await page.locator("#toast .toast").count()) && !(await page.evaluate(() => !!(GROWUP_TEST.st.seguimi && GROWUP_TEST.st.seguimi.attivo))), "avviata che l'ha spento: niente Seguimi, nessun avviso");
  await sync(page); await ctx.close();
  check(riga("sp83") === JSON.stringify([{ attivo:false, condividi:false }]), "avviata che l'ha spento, nel database: resta spento");
  // il nuovo nel percorso: come prima, niente Seguimi (si accende alla festa)
  await entra83("d3");
  await page.getByText("Ciao Nora").waitFor();
  check(await page.locator(".card.percorso-partenza").isVisible() && !(await page.evaluate(() => !!(GROWUP_TEST.st.seguimi && GROWUP_TEST.st.seguimi.attivo)))
    && !(await page.locator("#toast .toast", { hasText:MSG }).count()), "nuovo nel percorso: il percorso di partenza, niente Seguimi");
  await sync(page); await ctx.close();
  check(riga("nu83") === "[]", "nuovo nel percorso, nel database: nessuna riga del Seguimi");
  // chi è nell'app da tempo e scrive il perché solo ora: non è il primo ingresso, niente Seguimi
  await entra83("e3");
  await page.getByText("Ciao Vito").waitFor();
  check(!(await page.evaluate(() => !!(GROWUP_TEST.st.seguimi && GROWUP_TEST.st.seguimi.attivo))) && !(await page.locator("#toast .toast", { hasText:MSG }).count()), "avviato nell'app da tempo senza perché: niente Seguimi");
  await sync(page); await ctx.close();
  check(riga("vc83") === "[]", "avviato nell'app da tempo, nel database: nessuna riga del Seguimi");
  check(!errori.length, "Seguimi degli avviati: nessun errore nella pagina");
  DB.seguimi = DB.seguimi.filter(x => !["as83", "ag83", "sp83", "nu83", "vc83"].includes(x.partner_id));
  DB.seguimiGiorni = (DB.seguimiGiorni || []).filter(x => !["as83", "ag83"].includes(x.partner_id));
  DB.obiettivi = DB.obiettivi.filter(o => !["as83", "ag83", "sp83", "nu83", "vc83"].includes(o.partner_id));
  DB.partners = DB.partners.filter(p => !["as83", "ag83", "ag83u", "sp83", "nu83", "vc83"].includes(p.id));
}

// 84. Versione semplificata per chi inizia (12 novembre 2026): UNA regola (versioneSemplice) usata da tutte le pagine.
//     Attiva con il percorso di partenza attivo, nei primi 30 giorni dal primo ingresso e con «Mostra tutta l'app» spento;
//     admin, avviati, partenza completata e chi è oltre i 30 giorni vedono tutto. Si nasconde e basta.
//     Punto 1, Io: restano percorso, «La prossima cosa», la lista di oggi e la serie; niente Verifica, niente Storico in
//     «Il mio mese», niente promemoria dell'import.
//     Punto 2, Obiettivo: restano l'obiettivo, la riga della tappa che vale la cifra e «La prossima tappa»; il percorso
//     fino a Diamante e «Come arrivarci» dietro «Vedi tutto il percorso». Persone non cambia.
//     Punto 3, Gruppo: restano «Invita» e «Qui vedrai le persone che inviterai.»; con almeno un partner sotto (nella mappa,
//     in attesa o un suo nuovo in partenza) il Gruppo si vede intero.
//     Punto 4, Profilo e uscita: l'interruttore «Mostra tutta l'app» (preferenza del telefono) solo per chi ha dichiarato
//     almeno il 3% (anche Path to Bronze); dopo i 30 giorni, una volta sola, «Da oggi vedi tutta l'app.». La festa: sez. 61.
{
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), ora = new Date().toISOString();
  const quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ID84 = ["in84", "ig84", "ig84u", "tr84", "co84", "av84", "pc84", "ia84", "ia84a", "pb84"];
  const p84 = (id, nome, k, extra) => DB.partners.push(Object.assign({ id, nome, sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:k.repeat(16),
    codice_invito:id.toUpperCase() + "XX", codice_amway:"79840" + (ID84.indexOf(id) + 10), data_iscrizione:giorno(-3), privacy_accettata_il:ora,
    confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, conPercorso:true }, extra || {}));
  p84("in84", "Ivo Inizio", "a4");                                                      // nuovo, «Inizio»
  p84("ig84", "Ida Gruppo", "b4");                                                      // nuovo con un partner sotto e la mappa importata 8 giorni fa
  DB.partners.push({ id:"ig84u", nome:"Ugo Ida", sponsor_id:"ig84", stato:"gestito", gestore_id:"ig84", codice_invito:"IG84UU", codice_amway:"7984901",
    data_iscrizione:giorno(-500), creato_il:ora });
  mappa("ig84", 60, 160, { visto_da:"ig84", dati_al:quando(-8) });
  mappa("ig84u", 100, 100, { visto_da:"ig84", dati_al:quando(-8) });
  p84("tr84", "Teo Trenta", "c4", { data_iscrizione:giorno(-40), privacy_accettata_il:quando(-35), creato_il:quando(-35) });   // percorso non finito, 35 giorni
  p84("co84", "Cora Completa", "d4", { data_iscrizione:giorno(-10), privacy_accettata_il:quando(-5), partenza_completata_il:quando(-1) });
  p84("av84", "Alvise Avviato", "e4", { data_iscrizione:giorno(-200) });
  p84("ia84", "Iris Attesa", "f4");
  p84("pc84", "Pia Tre", "1a", { percentuale_iniziale:3 });                              // nuovo che ha dichiarato il 3%
  p84("pb84", "Bruno Path", "1b", { qualifica_iniziale:"path_to_bronze" });               // nuovo che ha dichiarato Path to Bronze                                                     // nuovo: chi ha invitato è entrato, in attesa della mappa
  p84("ia84a", "Aldo Iris", "g4", { sponsor_id:"ia84", invitato_da:"ia84", confermato_il:null, partenza_completata_il:quando(-1), conPercorso:false });
  const entra84 = async (k, nome, opz) => {
    ({ ctx, page } = await apri(Object.assign({ viewport:{ width:360, height:780 } }, opz || {}), "#chiave=" + k.repeat(16)));
    await page.getByText("Ciao " + nome).waitFor();
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  };
  /* anteprima a pagina intera: i pulsanti fissi in basso vanno in fondo alla pagina, così non coprono niente */
  const foto84 = async nome => { await page.evaluate(() => { window.scrollTo(0, 0); document.querySelectorAll(".azioni").forEach(e => e.style.position = "static"); });
    await page.screenshot({ path: S + `/e2e/84-${nome}.png`, fullPage:true });
    await page.evaluate(() => document.querySelectorAll(".azioni").forEach(e => e.style.position = "")); };
  const ioSemplice = async chi => {
    check(!(await page.locator(".sezioni-io").count()) && !(await page.locator("button[data-act=sez-io][data-sez=guida]").count()), chi + ": niente linguetta Verifica");
    check(await page.locator(".card.percorso-partenza").isVisible(), chi + ": il riquadro del percorso di partenza");
    check(await page.locator(".card .eyebrow", { hasText:"La prossima cosa" }).count() === 1, chi + ": «La prossima cosa»");
    check(await page.locator(".card.serie").isVisible(), chi + ": la serie");
    check(!(await page.locator(".promemoria-chiusura, .promemoria-import").count()), chi + ": niente promemoria dell'import");
    await apriMese(page);
    check(await page.locator(".mio-mese .blocco-numeri").isVisible() && !(await page.locator("button[data-act=storico]").count()), chi + ": «Il mio mese» senza Storico");
  };
  const ioIntera = async (chi, percorso) => {
    check(await page.locator("button[data-act=sez-io][data-sez=guida]").isVisible(), chi + ": la linguetta Verifica c'è");
    await apriMese(page);
    check(await page.locator("button[data-act=storico]").isVisible(), chi + ": «Il mio mese» con lo Storico");
    if(percorso != null) check(await page.locator(".card.percorso-partenza").count() === (percorso ? 1 : 0), chi + (percorso ? ": il percorso resta in cima" : ": niente percorso"));
  };
  const DIAMANTE = "Il tuo percorso fino a Diamante";
  const obiettivoSemplice = async (chi, foto) => {
    await page.click("button[data-act=vista-obiettivo]"); await page.locator(".card.visione").waitFor();
    check(await page.locator(".card.tappa-cifra", { hasText:"La tappa che vale la tua cifra" }).isVisible()
      && await page.locator(".card.tappa-cifra .nota").isVisible(), chi + ", Obiettivo: la riga della tappa che vale la cifra, con la nota delle cifre");
    const pt = page.locator(".card.prossima-tappa");
    check(await pt.isVisible() && (await pt.locator("h2").innerText()).trim() === "Primo ordine" && await pt.locator(".req li").count() >= 1,
      chi + ", Obiettivo: «La prossima tappa» con i requisiti (" + (await pt.locator("h2").count() ? await pt.locator("h2").innerText() : "–") + ")");
    check(!(await page.getByText(DIAMANTE).count()) && !(await page.locator("details.consigli").count()), chi + ", Obiettivo: percorso fino a Diamante e «Come arrivarci» non in vista");
    const vt = page.locator("button[data-act=percorso-tutto]");
    check(await vt.getAttribute("aria-expanded") === "false" && (await vt.innerText()).includes("Vedi tutto il percorso"), chi + ", Obiettivo: «Vedi tutto il percorso» chiuso");
    if(foto) await foto84(foto);
    await vt.click();
    check(await page.getByText(DIAMANTE).isVisible() && await page.locator("details.consigli").count() === 1
      && await vt.getAttribute("aria-expanded") === "true", chi + ", Obiettivo: «Vedi tutto il percorso» apre il percorso fino a Diamante e «Come arrivarci»");
    await vt.click();
    check(!(await page.getByText(DIAMANTE).count()), chi + ", Obiettivo: si richiude");
    await page.click("button[data-act=vista-persone]"); await page.locator("button[data-act=sez-persone][data-sez=target]").waitFor();
    check(await page.locator("button[data-act=sez-persone]").count() === 3, chi + ", Persone: Lista, Clienti e Target come per tutti");
    await page.click("button[data-act=vista-io]");
  };
  const obiettivoIntero = async chi => {
    await page.click("button[data-act=vista-obiettivo]"); await page.locator(".card.visione").waitFor();
    check(await page.getByText(DIAMANTE).isVisible() && !(await page.locator("button[data-act=percorso-tutto]").count())
      && !(await page.locator(".card.prossima-tappa").count()), chi + ", Obiettivo: tutto il percorso in vista, come prima");
    await page.click("button[data-act=vista-io]");
  };
  const FRASE = "Qui vedrai le persone che inviterai.";
  const gruppoSemplice84 = async (chi, foto) => {
    await page.click("button[data-act=vista-gruppo]"); await page.locator(".card.invita").waitFor();
    check(await page.locator(".card.gruppo-semplice", { hasText:FRASE }).isVisible(), chi + ", Gruppo: la frase «" + FRASE + "»");
    check(!(await page.locator(".albero.struttura").count()) && !(await page.locator(".card .eyebrow", { hasText:"Preferiti" }).count())
      && !(await page.locator(".card.in-attesa, .nuovi-partenza").count()) && !(await page.getByText("Storico del gruppo").count())
      && !(await page.locator(".mappa-gruppo").count()), chi + ", Gruppo: niente struttura, preferiti, in attesa, storico del gruppo");
    check(await page.locator(".card.invita").count() === 1, chi + ", Gruppo: «Invita» c'è");
    if(foto) await foto84(foto);
    await page.click("button[data-act=vista-io]");
  };
  const gruppoIntero = async (chi, cosa) => {
    await page.click("button[data-act=vista-gruppo]"); await page.locator(".card.invita").waitFor();
    check(!(await page.locator(".card.gruppo-semplice").count()) && await page.locator(".card .eyebrow", { hasText:"Preferiti" }).count() === 1
      && await page.locator(".mappa-gruppo").count() === 1 && (!cosa || await page.locator(cosa).count() > 0), chi + ", Gruppo intero, come prima");
    await page.click("button[data-act=vista-io]");
  };
  const AVVISO = "Da oggi vedi tutta l'app.";
  const avviso = () => page.locator("#toast .toast", { hasText:AVVISO }).count();
  const profilo84 = async () => { await page.click("button[data-act=vista-profilo]"); await page.locator(".card.voci-profilo").waitFor(); };
  const senzaInterruttore = async chi => { await profilo84();
    check(!(await page.locator(".card.tutta-app, button[data-act=tutta-app]").count()), chi + ", Profilo: niente interruttore «Mostra tutta l'app»");
    await page.click("button[data-act=profilo-indietro]"); };
  // il nuovo con «Inizio»: Io semplificata, a 360 px in chiaro e scuro
  for(const tema of ["light", "dark"]){
    await entra84("a4", "Ivo", { colorScheme:tema });
    await ioSemplice("nuovo «Inizio» (" + tema + ")");
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Io semplificata a 360 px (${tema}): niente scroll orizzontale`);
    await foto84(`io-semplice-${tema}`);
    await obiettivoSemplice("nuovo «Inizio» (" + tema + ")", `obiettivo-semplice-${tema}`);
    await gruppoSemplice84("nuovo «Inizio» (" + tema + ")", `gruppo-semplice-${tema}`);
    if(tema === "light"){ check(!(await avviso()), "nuovo «Inizio» nei 30 giorni: nessun avviso"); await senzaInterruttore("nuovo «Inizio»"); }
    await ctx.close();
  }
  // il nuovo con un partner sotto: Io resta semplificata (anche senza il promemoria dell'import, che altrimenti vedrebbe)
  await entra84("b4", "Ida");
  await ioSemplice("nuovo con un partner sotto");
  await gruppoIntero("nuovo con un partner nella mappa", ".albero.struttura li:has-text('Ugo Ida')");
  await ctx.close();
  await entra84("f4", "Iris");
  await gruppoIntero("nuovo con un invitato in attesa della mappa", ".card.in-attesa");
  await ctx.close();
  // il nuovo che ha dichiarato il 3%: l'interruttore c'è, spento; acceso → tutta l'app (anche ricaricando); spento → di nuovo semplice
  for(const tema of ["light", "dark"]){
    await entra84("1a", "Pia", { colorScheme:tema });
    await profilo84();
    const sw = page.locator(".card.tutta-app button[data-act=tutta-app]");
    check(await sw.isVisible() && await sw.getAttribute("aria-checked") === "false" && (await sw.innerText()).includes("Mostra tutta l'app"),
      `nuovo con il 3% (${tema}), Profilo: l'interruttore «Mostra tutta l'app», spento`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Profilo a 360 px (${tema}): niente scroll orizzontale`);
    await foto84(`profilo-semplice-${tema}`);
    await ctx.close();
  }
  await entra84("1a", "Pia");
  await ioSemplice("nuovo con il 3%, interruttore spento");
  await profilo84();
  await page.click("button[data-act=tutta-app]");
  check(await page.locator("button[data-act=tutta-app]").getAttribute("aria-checked") === "true", "nuovo con il 3%: l'interruttore si accende");
  await page.click("button[data-act=profilo-indietro]");
  await ioIntera("nuovo con il 3%, interruttore acceso", true);
  await obiettivoIntero("nuovo con il 3%, interruttore acceso");
  await gruppoIntero("nuovo con il 3%, interruttore acceso");
  await page.goto("about:blank"); await page.goto(BASE + "#chiave=" + "1a".repeat(16)); await page.getByText("Ciao Pia").waitFor();   // stesso telefono, si riapre
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  check(await page.locator("button[data-act=sez-io][data-sez=guida]").isVisible(), "nuovo con il 3%: ricaricando l'interruttore resta acceso (preferenza del telefono)");
  // dalla Verifica al Profilo, si spegne, Indietro: si torna sulla Verifica, che si apre comunque (con le linguette per uscirne)
  await page.click("button[data-act=sez-io][data-sez=guida]"); await page.getByText("Stabilità della tua rete").waitFor();
  await profilo84();
  await page.click("button[data-act=tutta-app]");
  check(await page.locator("button[data-act=tutta-app]").getAttribute("aria-checked") === "false", "nuovo con il 3%: l'interruttore si spegne");
  await page.click("button[data-act=profilo-indietro]");
  check(await page.getByText("Stabilità della tua rete").isVisible() && await page.locator("button[data-act=sez-io][data-sez=giorno]").isVisible(),
    "pagina nascosta raggiunta con Indietro: la Verifica si apre comunque, con «Il mio giorno» per uscirne");
  await page.click("button[data-act=sez-io][data-sez=giorno]");
  await ioSemplice("nuovo con il 3%, interruttore di nuovo spento");
  await sync(page);
  const pia = DB.partners.find(p => p.id === "pc84");
  check(!Object.keys(pia).some(k => /tutta/i.test(k)) && !JSON.stringify(DB.seguimi || []).includes("pc84"), "interruttore: niente nel database");
  await ctx.close();
  await entra84("1b", "Bruno"); await profilo84();
  check(await page.locator("button[data-act=tutta-app]").isVisible(), "nuovo con Path to Bronze: l'interruttore c'è");
  await ctx.close();
  // dopo 30 giorni con il percorso non finito: l'app tutta, il percorso ancora in cima
  await entra84("c4", "Teo");
  await page.locator("#toast .toast").first().waitFor({ timeout:3000 }).catch(() => {});
  check(await avviso() === 1, "nuovo dopo 30 giorni: l'avviso «" + AVVISO + "»");
  await senzaInterruttore("nuovo dopo 30 giorni");
  await ioIntera("nuovo dopo 30 giorni", true);
  await obiettivoIntero("nuovo dopo 30 giorni");
  await gruppoIntero("nuovo dopo 30 giorni");
  const primaCard = await page.evaluate(() => [...document.querySelectorAll("#app .card")].find(c => !c.classList.contains("domanda-notifiche")).className);
  check(/percorso-partenza/.test(primaCard), "nuovo dopo 30 giorni: il percorso è il primo riquadro di Io (" + primaCard + ")");
  await page.goto("about:blank"); await page.goto(BASE + "#chiave=" + "c4".repeat(16)); await page.getByText("Ciao Teo").waitFor(); await page.waitForTimeout(500);
  check(!(await avviso()), "nuovo dopo 30 giorni: l'avviso si vede una volta sola");
  await ctx.close();
  // partenza completata, avviato, admin: tutto come prima
  for(const [k, nome, chi] of [["d4", "Cora", "partenza completata"], ["e4", "Alvise", "avviato"]]){
    await entra84(k, nome); await page.waitForTimeout(300);
    check(!(await avviso()), chi + ": nessun avviso");
    await ioIntera(chi, false); await obiettivoIntero(chi); await gruppoIntero(chi); await senzaInterruttore(chi);
    await ctx.close();
  }
  const R84 = DB.partners.find(p => p.id === "R");
  if(!R84.privacy_accettata_il) R84.privacy_accettata_il = ora;   // solo se la sezione gira da sola
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + "a".repeat(32)));
  await page.locator("button[data-act=sez-io]").first().waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await ioIntera("admin");
  await page.click("button[data-act=vista-obiettivo]"); await page.locator(".card.visione, button[data-act=obiettivo-modifica]").first().waitFor();
  check(!(await page.locator("button[data-act=percorso-tutto]").count()) && !(await page.locator(".card.prossima-tappa").count()), "admin, Obiettivo: come prima");
  await page.click("button[data-act=vista-io]"); await gruppoIntero("admin", ".albero.struttura");
  check(!(await avviso()), "admin: nessun avviso"); await senzaInterruttore("admin");
  await ctx.close();
  check(!errori.length, "versione semplificata (Io, Obiettivo, Gruppo, Profilo): nessun errore nella pagina");
  DB.numeri = DB.numeri.filter(x => !["ig84", "ig84u"].includes(x.partner_id));
  DB.obiettivi = DB.obiettivi.filter(o => !ID84.includes(o.partner_id));
  DB.partners = DB.partners.filter(p => !ID84.includes(p.id));
}

// 85. «La prossima cosa» dal percorso (13 novembre 2026): sempre quello che manca nella fase in corso, con i dati del percorso.
//     Fase 2 con l'incontro fissato: i nomi (12 di 30, entro…) → Lista; fase 3: il primo ordine (VP e giorni) → Ordini;
//     ordine confermato in attesa della mappa: si va avanti (sezione 87); fase 4: il primo piano → + Piano, poi il primo cliente →
//     Clienti. Gli avviati non hanno niente dal percorso.
{
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), ora = new Date().toISOString();
  DB.partners.push({ id:"pn85", nome:"Pina Prossima", sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:"2a".repeat(16), codice_invito:"PN85XX",
    codice_amway:"7985001", data_iscrizione:giorno(-3), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora,
    conPercorso:true, incontro_sponsor:giorno(1) });
  DB.partners.push({ id:"av85", nome:"Aldo Avviato", sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:"2b".repeat(16), codice_invito:"AV85XX",
    codice_amway:"7985002", data_iscrizione:giorno(-200), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, conPercorso:true });
  const nomi85 = n => { DB.persone = (DB.persone || []).filter(x => x.proprietario !== "pn85")
    .concat(Array.from({ length:n }, (_, i) => ({ id:"pn85n" + i, proprietario:"pn85", nome:"Nome Pina " + (i + 1), fase:"lista", esito:null, creato_il:ora }))); };
  const entra85 = async (k, nome, opz) => {
    ({ ctx, page } = await apri(Object.assign({ viewport:{ width:360, height:780 } }, opz || {}), "#chiave=" + k.repeat(16)));
    await page.getByText("Ciao " + nome).waitFor();
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  };
  const card = () => page.locator(".card.oggi-lista");
  const dalPercorso = async () => await card().locator(".small", { hasText:"dal tuo percorso" }).count() === 1;
  const titolo = async () => (await card().locator(".prossima-titolo").innerText()).trim();
  const motivo = async () => (await card().locator(".prossima-titolo + p.small").innerText()).replace(/\s+/g, " ").trim();
  const tocca = () => card().locator(".prossima-azioni button.primary").click();
  // fase 2, incontro fissato, 12 nomi su 30
  nomi85(12);
  for(const tema of ["light", "dark"]){
    await entra85("2a", "Pina", { colorScheme:tema });
    check(await dalPercorso() && await titolo() === "Scrivi i prossimi nomi nella Lista" && /^12 di 30 nomi · entro \S+/.test(await motivo()),
      `fase 2 (${tema}): «Scrivi i prossimi nomi nella Lista · 12 di 30 nomi · entro …» (${await motivo()})`);
    await card().screenshot({ path: S + `/e2e/85-prossima-nomi-${tema}.png` });
    if(tema === "light"){ await tocca();
      check(await page.locator("button[data-act=sez-persone][data-sez=lista][aria-pressed=true]").isVisible(), "fase 2: il pulsante apre la Lista"); }
    await ctx.close();
  }
  // fase 3: il primo ordine
  nomi85(30);
  await entra85("2a", "Pina");
  check(await titolo() === "Il tuo primo ordine" && await motivo() === "0 di 50 VP · restano 27 giorni", "fase 3: «Il tuo primo ordine · 0 di 50 VP · restano 27 giorni» (" + await motivo() + ")");
  await card().screenshot({ path: S + "/e2e/85-prossima-ordine-light.png" });
  await tocca();
  check(await page.locator(".sheet").isVisible() && await page.locator(".sheet", { hasText:"bozz" }).count() === 1, "fase 3: il pulsante apre gli Ordini");
  await ctx.close();
  // ordine confermato, in attesa della mappa: niente dal percorso
  DB.ordiniMiei = (DB.ordiniMiei || []).concat([{ id:"pn85b", proprietario:"pn85", stato:"confermato", data:giorno(0), vp:60, attivita_id:null, nome:null,
    persona_id:null, ordine_cliente_id:null, creato_il:ora, confermato_il:ora }]);
  await entra85("2a", "Pina");
  check(await page.locator(".percorso-partenza .ordine-attesa").isVisible() && await titolo() === "Il tuo primo piano",
    "ordine in attesa della mappa: il ritmo non si ferma, «La prossima cosa» è il primo piano (sezione 87)");
  await ctx.close();
  // fase 4: la mappa mostra l'ordine → il primo piano
  mappa("pn85", 60);
  await entra85("2a", "Pina");
  check(await titolo() === "Il tuo primo piano" && await motivo() === "I due binari · mancano il primo piano e il primo cliente", "fase 4: il primo piano, mancano tutti e due (" + await motivo() + ")");
  await tocca();
  check(await page.locator(".sheet").isVisible() && await page.locator(".sheet", { hasText:"con chi?" }).count() === 1, "fase 4: il pulsante apre «+ Piano»");
  await ctx.close();
  // con il primo piano: il primo cliente
  DB.activities.push({ id:"pn85p", partner_id:"pn85", tipo:"piano", quantita:1, data:giorno(0), inserito_il:ora });
  await entra85("2a", "Pina");
  check(await titolo() === "Il tuo primo cliente" && await motivo() === "I due binari · manca solo il primo cliente", "fase 4: con il piano, il primo cliente (" + await motivo() + ")");
  await tocca();
  check(await page.locator("button[data-act=sez-persone][data-sez=clienti][aria-pressed=true]").isVisible(), "fase 4: il pulsante apre i Clienti");
  await ctx.close();
  // con il cliente ma senza piano: solo il primo piano
  DB.activities = DB.activities.filter(a => a.id !== "pn85p");
  DB.activities.push({ id:"pn85c", partner_id:"pn85", tipo:"cliente", quantita:1, data:giorno(0), inserito_il:ora });
  await entra85("2a", "Pina");
  check(await titolo() === "Il tuo primo piano" && await motivo() === "I due binari · manca solo il primo piano", "fase 4: con il cliente, manca solo il piano (" + await motivo() + ")");
  await ctx.close();
  // l'avviato: niente dal percorso
  await entra85("2b", "Aldo");
  check(!(await page.locator(".card.oggi-lista .small", { hasText:"dal tuo percorso" }).count()), "avviato: niente «La prossima cosa» dal percorso");
  await ctx.close();
  check(!errori.length, "«La prossima cosa» dal percorso: nessun errore nella pagina");
  DB.persone = DB.persone.filter(x => x.proprietario !== "pn85");
  DB.activities = DB.activities.filter(a => a.partner_id !== "pn85");
  DB.ordiniMiei = DB.ordiniMiei.filter(x => x.proprietario !== "pn85");
  DB.numeri = DB.numeri.filter(x => x.partner_id !== "pn85");
  DB.obiettivi = (DB.obiettivi || []).filter(o => !["pn85", "av85"].includes(o.partner_id));
  DB.partners = DB.partners.filter(p => !["pn85", "av85"].includes(p.id));
}

// 86. La domanda sulla condivisione (13 novembre 2026): quando il Seguimi si accende, una volta sola in cima a Io.
//     Nuovo dopo la festa («Vai al cruscotto») → «Sì, condividi»; avviato al primo ingresso → «Non ora» (non torna, anche
//     ricaricando). Non a chi condivide già, a chi ha il Seguimi spento, né nella versione semplificata. Nell'informativa la
//     riga sulla condivisione. Anteprima della card a 360 px, chiaro e scuro.
{
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), ora = new Date().toISOString();
  const nuovo86 = (id, nome, k, extra) => DB.partners.push(Object.assign({ id, nome, sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:k.repeat(16),
    codice_invito:id.toUpperCase() + "XX", codice_amway:"7986" + id.slice(-3), data_iscrizione:giorno(-200), privacy_accettata_il:ora, confermato_il:ora,
    partenza_confermata_il:ora, creato_il:ora, conPercorso:true }, extra || {}));
  // i nuovi con le fasi 1-4 fatte: la festa
  const pronto86 = id => { DB.persone = (DB.persone || []).concat(Array.from({ length:30 }, (_, i) => ({ id:id + "n" + i, proprietario:id, nome:"Nome " + (i + 1),
      fase:"lista", esito:null, creato_il:ora })));
    mappa(id, 60);
    DB.activities.push({ id:id + "p", partner_id:id, tipo:"piano", quantita:1, data:giorno(0), inserito_il:ora },
      { id:id + "c", partner_id:id, tipo:"cliente", quantita:1, data:giorno(0), inserito_il:ora }); };
  nuovo86("fl86", "Flora Festa", "a8", { data_iscrizione:giorno(-5), incontro_sponsor:giorno(-1) }); pronto86("fl86");
  nuovo86("fd86", "Fido Festa", "b8", { data_iscrizione:giorno(-5), incontro_sponsor:giorno(-1) }); pronto86("fd86");
  nuovo86("av86", "Ada Avviata", "c8", { senzaObiettivo:true });
  nuovo86("cd86", "Cico Condivide", "d8");
  nuovo86("sp86", "Spino Spento", "e8");
  nuovo86("ns86", "Nina Semplice", "f8", { data_iscrizione:giorno(-3), incontro_sponsor:giorno(1) });
  nuovo86("pr86", "Pio Profilo", "7c");
  DB.seguimi = (DB.seguimi || []).filter(x => !x.partner_id.endsWith("86")).concat([
    { partner_id:"cd86", attivo:true, condividi:true }, { partner_id:"sp86", attivo:false, condividi:false },
    { partner_id:"ns86", attivo:true, condividi:false }, { partner_id:"pr86", attivo:true, condividi:false }]);
  const riga = id => JSON.stringify((DB.seguimi || []).filter(x => x.partner_id === id).map(x => ({ attivo:x.attivo, condividi:x.condividi })));
  /* scheda Oggi semplice (punto 1): la condivisione è una domanda del giorno, dopo il link salvato e dopo le notifiche */
  const giaChiesto = pg => pg.evaluate(() => { localStorage.setItem("growup-team.chiave-salvata", "1");
    for(const id of ["fl86", "fd86", "av86"]) localStorage.setItem("growup-team.notifiche-chiesto." + id, "1"); });
  const entra86 = async (k, nome, tema) => {
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema || "light", deviceScaleFactor:2 }, "#chiave=" + k.repeat(16)));
    await page.getByText("Ciao " + nome).waitFor(); await giaChiesto(page);
  };
  const card = () => page.locator(".card.domanda-condividi");
  const TESTO = "Vuoi che il tuo sponsor e la tua upline vedano come va il tuo Seguimi? Così possono aiutarti quando ti fermi. Vedono i numeri, mai i nomi.";
  // il nuovo: dopo la festa, «Vai al cruscotto» → la domanda in cima a Io (chiaro e scuro)
  for(const [k, nome, id, tema] of [["a8", "Flora", "fl86", "light"], ["b8", "Fido", "fd86", "dark"]]){
    await entra86(k, nome, tema);
    await page.locator(".festa").waitFor();
    check(!(await card().count()), `nuovo (${tema}): durante la festa niente domanda`);
    await page.click(".festa button[data-act=festa-fine]");
    await page.locator(".festa").waitFor({ state:"detached" });
    await card().waitFor();
    check((await card().locator("h3, p").allInnerTexts()).join(" ").replace(/\s+/g, " ").trim() === TESTO, `nuovo (${tema}): il testo della domanda`);
    const primo = await page.evaluate(() => { const c = [...document.querySelectorAll("#app .card")], d = document.querySelector(".domanda-condividi"), l = document.querySelector(".lista-oggi");
      return !!d && !!l && c[c.length - 1] === d && !!(l.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING); });
    check(primo, `nuovo (${tema}): la domanda è in fondo alla scheda Oggi, dopo la lista (scheda Oggi semplice, punto 5)`);
    check(await card().locator("button").count() === 2 && (await card().locator("button.primary").innerText()).trim() === "Sì, condividi"
      && (await card().locator("button:not(.primary)").innerText()).trim() === "Non ora" && !(await card().locator("[role=switch], .toggle, input").count()),
      `nuovo (${tema}): «Sì, condividi» e «Non ora», nessun interruttore già acceso`);
    const misure = await card().locator("button").evaluateAll(l => l.map(b => { const r = b.getBoundingClientRect(), c = getComputedStyle(b);
      return { w:Math.round(r.width), h:Math.round(r.height), bordo:c.borderTopWidth, peso:c.fontWeight, colore:c.borderTopColor, fondo:c.backgroundColor }; }));
    check(Math.abs(misure[0].w - misure[1].w) <= 2 && misure[0].h === misure[1].h && misure[0].bordo === misure[1].bordo && misure[0].peso === misure[1].peso
      && misure[1].colore !== misure[1].fondo, `nuovo (${tema}): i due pulsanti hanno lo stesso peso (larghezza, altezza, bordo, carattere) e «Non ora» si vede`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `nuovo (${tema}), 360 px: niente scroll orizzontale`);
    await page.locator(".annuncio-festa").waitFor({ state:"detached" });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: S + `/e2e/86-domanda-${tema}.png` });
    if(tema === "light"){
      await page.click(".domanda-condividi button[data-act=condividi-si]");
      await card().waitFor({ state:"detached" });
      await sync(page);
      check(riga("fl86") === JSON.stringify([{ attivo:true, condividi:true }]), "«Sì, condividi»: nel database «condividi» acceso");
      await page.click("button[data-act=vista-profilo]"); await page.locator(".guida-condividi").waitFor();
      check(await page.locator("button[data-act=seguimi-condividi]").getAttribute("aria-checked") === "true", "«Sì, condividi»: nel Profilo l'interruttore è acceso");
    }
    await ctx.close();
  }
  // da un altro telefono, con «condividi» acceso: niente domanda
  await entra86("a8", "Flora");
  check(!(await card().count()), "nuovo che ha condiviso, da un altro telefono: niente domanda");
  await ctx.close();
  // l'avviato al primo ingresso: Seguimi acceso da solo e la domanda; «Non ora» la toglie per sempre su questo telefono
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + "c8".repeat(16)));
  await perche(page);
  await page.getByText("Ciao Ada").waitFor();
  await giaChiesto(page); await page.click("button[data-act=vista-gruppo]"); await page.click("button[data-act=vista-io]");
  await card().waitFor();
  check((await page.evaluate(() => !!(GROWUP_TEST.st.seguimi && GROWUP_TEST.st.seguimi.attivo))), "avviato al primo ingresso: Seguimi acceso e la domanda");
  await page.click(".domanda-condividi button[data-act=condividi-no]");
  await card().waitFor({ state:"detached" });
  await sync(page);
  check(riga("av86") === JSON.stringify([{ attivo:true, condividi:false }]), "«Non ora»: nel database «condividi» resta spento");
  // lo stesso telefono (la memoria del telefono resta), riaprendo l'app
  const stato86 = await ctx.storageState(); await ctx.close();
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, storageState:stato86 }, "#chiave=" + "c8".repeat(16)));
  await page.getByText("Ciao Ada").waitFor();
  check((await page.evaluate(() => !!(GROWUP_TEST.st.seguimi && GROWUP_TEST.st.seguimi.attivo))) && !(await card().count()), "«Non ora»: riaprendo l'app sullo stesso telefono la domanda non torna");
  await page.click("button[data-act=vista-profilo]"); await page.locator(".guida-condividi").waitFor();
  check(await page.locator("button[data-act=seguimi-condividi]").getAttribute("aria-checked") === "false", "«Non ora»: nel Profilo l'interruttore resta, spento");
  await ctx.close();
  // chi condivide già, chi ha il Seguimi spento, il nuovo nella versione semplificata: niente domanda
  for(const [k, nome, perche] of [["d8", "Cico", "condivide già"], ["e8", "Spino", "Seguimi spento"], ["f8", "Nina", "versione semplificata"]]){
    await entra86(k, nome);
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
    check(!(await card().count()), `${perche}: niente domanda`);
    await ctx.close();
  }
  // una scelta dall'interruttore del Profilo vale come risposta: acceso e rispento, la domanda non torna
  await entra86("7c", "Pio");
  await card().waitFor();
  await page.click("button[data-act=vista-profilo]"); await page.locator(".guida-condividi").waitFor();
  await page.click("button[data-act=seguimi-condividi]");
  await page.locator("button[data-act=seguimi-condividi][aria-checked=true]").waitFor();
  await page.click("button[data-act=seguimi-condividi]");
  await page.locator("button[data-act=seguimi-condividi][aria-checked=false]").waitFor();
  await page.click("button[data-act=vista-io]");
  await page.getByText("Ciao Pio").waitFor();
  check(!(await card().count()), "scelta dal Profilo (acceso e poi spento): la domanda non torna");
  // l'informativa: la riga sulla condivisione
  await page.evaluate(() => { const b = document.createElement("button"); b.dataset.act = "privacy"; document.querySelector("#app").append(b); b.click(); });
  await page.locator(".sheet h2", { hasText:"Informativa privacy" }).waitFor();
  const priv = (await page.locator(".sheet").innerText()).replace(/\s+/g, " ");
  check(priv.includes("Se scegli di condividere. Se lo scegli tu, dal Profilo, il tuo sponsor e la tua upline vedono anche i numeri del Seguimi, i numeri che scrivi a mano (app CumLaude21, Training Day, Convention) e le tue abitudini. Mai i nomi. Lo spegni quando vuoi."),
    "informativa: la riga sulla condivisione");
  await ctx.close();
  check(!errori.length, "domanda sulla condivisione: nessun errore nella pagina");
  const tutti86 = ["fl86", "fd86", "av86", "cd86", "sp86", "ns86", "pr86"];
  DB.seguimi = DB.seguimi.filter(x => !tutti86.includes(x.partner_id));
  DB.seguimiGiorni = (DB.seguimiGiorni || []).filter(x => !tutti86.includes(x.partner_id));
  DB.persone = DB.persone.filter(x => !tutti86.includes(x.proprietario));
  DB.activities = DB.activities.filter(a => !tutti86.includes(a.partner_id));
  DB.numeri = DB.numeri.filter(x => !tutti86.includes(x.partner_id));
  DB.obiettivi = (DB.obiettivi || []).filter(o => !tutti86.includes(o.partner_id));
  DB.partners = DB.partners.filter(p => !tutti86.includes(p.id));
}

// 87. Il primo ordine non ferma il ritmo (13 novembre 2026): confermato ma non ancora nella mappa, la fase 3 resta non fatta
//     con «!» e la fase in corso è la 4 («I due binari»); «La prossima cosa» indica il primo piano o il primo cliente. Con i
//     due binari fatti manca solo la mappa: fase 3 e «Manca solo la mappa del primo ordine», senza pulsante, niente festa.
//     Lo sponsor in «I tuoi nuovi in partenza» e nella scheda vede la stessa fase e lo stesso «!». La festa arriva con la mappa.
{
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), ora = new Date().toISOString();
  DB.partners.push({ id:"pn87", nome:"Olga Ordine", sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:"3c".repeat(16), codice_invito:"PN87XX",
    codice_amway:"7987001", data_iscrizione:giorno(-4), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora,
    conPercorso:true, incontro_sponsor:giorno(-1) });
  DB.persone = (DB.persone || []).concat(Array.from({ length:30 }, (_, i) => ({ id:"pn87n" + i, proprietario:"pn87", nome:"Nome Olga " + (i + 1), fase:"lista",
    esito:null, creato_il:ora })));
  DB.ordiniMiei = (DB.ordiniMiei || []).concat([{ id:"pn87o", proprietario:"pn87", stato:"confermato", data:giorno(0), vp:60, attivita_id:null, nome:null,
    persona_id:null, ordine_cliente_id:null, creato_il:ora, confermato_il:ora }]);
  DB.partenzaTolti = (DB.partenzaTolti || []).filter(x => x.nuovo_id !== "pn87");
  const radice = DB.partners.find(p => p.id === "R"); if(!radice.privacy_accettata_il) radice.privacy_accettata_il = ora;   // anche lanciata da sola
  const entra87 = async (tema, k, nome) => {
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema || "light", deviceScaleFactor:2 }, "#chiave=" + (k || "3c".repeat(16))));
    await page.getByText("Ciao " + (nome || "Olga")).waitFor();
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  };
  const pc = () => page.locator(".card.percorso-partenza"), pr = () => page.locator(".card.oggi-lista");
  const fase = async () => (await pc().locator(".spread .small").first().innerText()).trim();
  const titoloFase = async () => (await pc().locator(".fase-titolo").innerText()).trim();
  const prossima = async () => (await pr().locator(".prossima-titolo").innerText()).trim();
  const motivo = async () => (await pr().locator(".prossima-titolo + p.small").innerText()).replace(/\s+/g, " ").trim();
  const ordineConAttesa = async () => { const li = pc().locator("ol.fasi li", { hasText:"Ordine" });
    return !(await li.getAttribute("class")).includes("fatta") && await li.locator(".segno-attesa").count() === 1 && !(await li.locator(".lucchetto").count()); };
  // fase 4: i due binari, con il «!» sulla fase 3
  for(const tema of ["light", "dark"]){
    await entra87(tema);
    check(await fase() === "Fase 4 di 5" && await titoloFase() === "I due binari", `ordine in attesa (${tema}): la fase in corso è la 4, «I due binari»`);
    check(await ordineConAttesa() && await pc().locator(".ordine-attesa", { hasText:"Ordine confermato · in attesa della mappa" }).isVisible()
      && await pc().locator(".binari").isVisible(), `ordine in attesa (${tema}): la fase 3 non fatta con «!», sopra i numeri dei due binari`);
    check(await prossima() === "Il tuo primo piano" && await motivo() === "I due binari · mancano il primo piano e il primo cliente",
      `ordine in attesa (${tema}): «La prossima cosa» è il primo piano`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `ordine in attesa (${tema}), 360 px: niente scroll orizzontale`);
    await pc().screenshot({ path: S + `/e2e/87-percorso-attesa-${tema}.png` });
    await ctx.close();
  }
  // con il primo piano: il primo cliente
  DB.activities.push({ id:"pn87p", partner_id:"pn87", tipo:"piano", quantita:1, data:giorno(0), inserito_il:ora });
  await entra87();
  check(await fase() === "Fase 4 di 5" && await prossima() === "Il tuo primo cliente" && await motivo() === "I due binari · manca solo il primo cliente",
    "ordine in attesa, con il piano: «La prossima cosa» è il primo cliente");
  await ctx.close();
  // i due binari fatti: manca solo la mappa (fase 3), niente festa
  DB.activities.push({ id:"pn87c", partner_id:"pn87", tipo:"cliente", quantita:1, data:giorno(0), inserito_il:ora });
  for(const tema of ["light", "dark"]){
    await entra87(tema);
    check(!(await page.locator(".festa").count()), `manca solo la mappa (${tema}): niente festa`
      + (await page.locator(".festa").count() ? ` (c'è: ${(await page.locator(".festa").first().innerText()).replace(/\s+/g, " ").slice(0, 80)})` : ""));
    check(await fase() === "Fase 3 di 5" && await titoloFase() === "Il primo ordine" && await ordineConAttesa()
      && (await pc().locator(".solo-mappa").innerText()).trim() === "Manca solo la mappa del primo ordine"
      && await pc().locator("ol.fasi .lucchetto").count() === 1,
      `manca solo la mappa (${tema}): la fase in corso dice «Manca solo la mappa del primo ordine»`);
    check(await prossima() === "Manca solo la mappa del primo ordine" && await motivo() === "Ordine confermato · in attesa della mappa"
      && !(await pr().locator(".prossima-azioni").count()), `manca solo la mappa (${tema}): «La prossima cosa» lo dice, senza pulsante`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `manca solo la mappa (${tema}), 360 px: niente scroll orizzontale`);
    await pc().screenshot({ path: S + `/e2e/87-solo-mappa-${tema}.png` });
    await pr().screenshot({ path: S + `/e2e/87-prossima-solo-mappa-${tema}.png` });
    await ctx.close();
  }
  // lo sponsor: la stessa fase e lo stesso «!», nei nuovi in partenza e nella scheda
  const sponsor = async (tema) => {
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema || "light", deviceScaleFactor:2 }, "#chiave=" + "a".repeat(32)));
    await page.getByText("Ciao Stefano e Alessia").waitFor();
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
    await page.click("button[data-act=vista-gruppo]");
    await page.locator(".card.nuovi-partenza").waitFor();
    return page.locator(".card.nuovi-partenza .partenze-l li", { hasText:"Olga Ordine" });
  };
  DB.activities = DB.activities.filter(a => a.id !== "pn87c");   // prima con il solo piano: fase 4
  let riga = await sponsor();
  check((await riga.innerText()).includes("Fase 4 di 5") && await riga.locator(".ordine-attesa", { hasText:"Ordine confermato · in attesa della mappa" }).count() === 1
    && await riga.locator(".barre-partenza i.attesa").count() === 1 && (await riga.innerText()).includes("Manca: primo piano fatto · primo cliente"),
    "sponsor: fase 4 di 5, il «!» del primo ordine in attesa e cosa manca");
  await riga.locator("button[data-act=apri-scheda]").click();
  const ps = page.locator(".card.partenza-scheda");
  await ps.locator(".percorso-scheda li.attesa", { hasText:"Il primo ordine" }).waitFor();
  check((await ps.locator(".eyebrow").innerText()).toLowerCase().includes("fase 4 di 5")
    && (await ps.locator(".percorso-scheda li.attesa .segno").innerText()).trim() === "!"
    && (await ps.locator(".percorso-scheda li.attesa").innerText()).includes("Ordine confermato · in attesa della mappa"),
    "sponsor, scheda: fase 4 di 5 e il primo ordine con «!»");
  check(!(await page.locator("#app").innerText()).includes("Nome Olga") && !/60 VP/.test(await ps.innerText()), "sponsor: né i nomi della sua Lista né i VP dell'ordine");
  await ctx.close();
  DB.activities.push({ id:"pn87c", partner_id:"pn87", tipo:"cliente", quantita:1, data:giorno(0), inserito_il:ora });
  for(const tema of ["light", "dark"]){
    riga = await sponsor(tema);
    check((await riga.innerText()).includes("Fase 3 di 5") && (await riga.innerText()).includes("Manca solo la mappa del primo ordine")
      && await riga.locator(".ordine-attesa").count() === 1 && await riga.locator(".barre-partenza i").nth(2).getAttribute("class") === "qui",
      `sponsor (${tema}): con i due binari fatti, fase 3 di 5 e «Manca solo la mappa del primo ordine»`);
    await page.locator(".card.nuovi-partenza").screenshot({ path: S + `/e2e/87-sponsor-${tema}.png` });
    await ctx.close();
  }
  // la mappa mostra l'ordine: per il nuovo la festa, per lo sponsor il primo ordine fatto, niente più «!»
  mappa("pn87", 60);
  await entra87();
  check(await page.locator(".festa").isVisible(), "la mappa mostra il primo ordine: la festa");
  await ctx.close();
  riga = await sponsor();
  check(!(await riga.count()) || (!(await riga.locator(".ordine-attesa").count()) && !(await riga.innerText()).includes("in attesa della mappa")),
    "sponsor, con la mappa: niente più ordine in attesa");
  await ctx.close();
  check(!errori.length, "primo ordine in attesa della mappa: nessun errore nella pagina");
  DB.persone = DB.persone.filter(x => x.proprietario !== "pn87");
  DB.activities = DB.activities.filter(a => a.partner_id !== "pn87");
  DB.ordiniMiei = DB.ordiniMiei.filter(x => x.proprietario !== "pn87");
  DB.numeri = DB.numeri.filter(x => x.partner_id !== "pn87");
  DB.obiettivi = (DB.obiettivi || []).filter(o => o.partner_id !== "pn87");
  DB.partners = DB.partners.filter(p => p.id !== "pn87");
}

// 88. Il tocco sugli avvisi del gruppo (13 novembre 2026, 065): «./?partner=<id>» apre la scheda di quella persona, con
//     l'app chiusa e con l'app già aperta su un'altra pagina (il service worker la ricarica con l'indirizzo). Se la scheda
//     non si può aprire (persona che non vedo, in attesa della mappa, id inventato) si apre il Gruppo su «I tuoi nuovi in
//     partenza», senza errori. L'indirizzo si ripulisce subito.
{
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), ora = new Date().toISOString();
  DB.partners.push({ id:"88888888-0000-4000-8000-000000000001", nome:"Nadia Notifica", sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:"4d".repeat(16), codice_invito:"PN88XX",
    codice_amway:"7988001", data_iscrizione:giorno(-4), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora,
    conPercorso:true, incontro_sponsor:giorno(-1) });
  DB.partners.push({ id:"88888888-0000-4000-8000-000000000002", nome:"Attilio Attesa", sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:"5e".repeat(16), codice_invito:"AT88XX",
    codice_amway:"7988002", data_iscrizione:giorno(-2), privacy_accettata_il:ora, confermato_il:null, creato_il:ora, conPercorso:true });
  const radice = DB.partners.find(p => p.id === "R"); if(!radice.privacy_accettata_il) radice.privacy_accettata_il = ora;   // anche lanciata da sola
  const sid = "88888888-0000-4000-8000-000000000001";
  const scheda = async () => { await page.locator(".testata h1", { hasText:"Scheda partner" }).waitFor();
    return (await page.locator(".card.partenza-scheda").count()) === 1 || (await page.locator("#app").innerText()).includes("Nadia Notifica"); };
  // l'app chiusa: il tocco apre la scheda della persona
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "?partner=" + sid + "#chiave=" + "a".repeat(32)));
  check(await scheda() && (await page.locator("#app").innerText()).includes("Nadia Notifica"), "avviso, app chiusa: si apre la scheda della persona");
  check(!(await page.evaluate(() => location.search)), "avviso: l'indirizzo si ripulisce (niente ?partner=)");
  // l'app già aperta su un'altra pagina (Persone): il service worker la porta all'indirizzo dell'avviso
  await page.click("button[data-act=vista-persone]"); await page.locator("button[data-act=sez-persone]").first().waitFor();
  // il service worker ricarica la finestra aperta con l'indirizzo dell'avviso (stessa memoria del telefono, senza #chiave)
  await sync(page); const stato88 = await ctx.storageState(); await ctx.close();
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, storageState:stato88 }, "?partner=" + sid));
  check(await scheda() && (await page.locator("#app").innerText()).includes("Nadia Notifica"), "avviso, app già aperta su un'altra pagina: si apre la scheda");
  await ctx.close();
  // la persona non si vede (un id che non è nel mio gruppo), è in attesa della mappa, o l'id è inventato: il Gruppo
  for(const [id, cosa] of [["88888888-0000-4000-8000-000000000002", "in attesa della mappa"], ["00000000-0000-4000-8000-000000000088", "persona non visibile"]]){
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "?partner=" + id + "#chiave=" + "a".repeat(32)));
    await page.locator(".testata h1", { hasText:"Il mio gruppo" }).waitFor();
    check(await page.locator(".card.nuovi-partenza").isVisible() && !(await page.locator(".testata h1", { hasText:"Scheda partner" }).count())
      && !(await page.evaluate(() => location.search)), `avviso, ${cosa}: si apre il Gruppo con «I tuoi nuovi in partenza»`);
    await ctx.close();
  }
  // un altro partner che vede l'avviso di una persona di un'altra linea: il Gruppo, nessun errore
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "?partner=" + sid + "#chiave=" + "4d".repeat(16)));
  await page.locator(".testata h1", { hasText:"Il mio gruppo" }).waitFor();
  check(!(await page.locator(".testata h1", { hasText:"Scheda partner" }).count()), "avviso su sé stessi o una persona che non si vede: niente scheda, il Gruppo");
  await ctx.close();
  check(!errori.length, "tocco sugli avvisi: nessun errore nella pagina");
  DB.obiettivi = (DB.obiettivi || []).filter(o => !["88888888-0000-4000-8000-000000000001", "88888888-0000-4000-8000-000000000002"].includes(o.partner_id));
  DB.partners = DB.partners.filter(p => !["88888888-0000-4000-8000-000000000001", "88888888-0000-4000-8000-000000000002"].includes(p.id));
}

// 89. La qualifica dichiarata (13 novembre 2026): l'etichetta «La tua qualifica attuale» (il significato resta «oggi») e sotto
//     la riga piccola su quale percentuale e qualifica. All'ingresso con l'invito e nel «Mio punto di partenza». A 360 px
//     l'etichetta sta su una riga; la riga piccola (12 px) al massimo su due, con «(settembre–agosto)» intero. Anteprima dell'ingresso in chiaro e scuro.
{
  const NOTA = "Percentuale: del mese scorso. Da Platino in su: dell'ultimo anno fiscale (settembre–agosto).";
  const misura = sel => page.locator(sel).first().evaluate(el => { const lh = parseFloat(getComputedStyle(el).lineHeight) || 18;
    return { righe:Math.round(el.getBoundingClientRect().height / lh), testo:el.textContent.replace(/\s+/g, " ").trim() }; });
  for(const tema of ["light", "dark"]){
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema, deviceScaleFactor:2 }, invitoPer("R", "Quinto Qualifica", "7989001")));
    await page.locator("form[data-form=ingresso]").waitFor();
    const et = await misura("form[data-form=ingresso] label.field:has(select[name=qualifica]) > span:first-child");
    const nota = await misura("form[data-form=ingresso] .nota-qualifica");
    check(et.testo === "La tua qualifica attuale" && et.righe === 1, `ingresso (${tema}): «La tua qualifica attuale» su una riga a 360 px`);
    check(nota.testo === NOTA && nota.righe <= 2 && (await page.locator("form[data-form=ingresso] .nota-qualifica .nowrap").innerText()) === "(settembre–agosto).", `ingresso (${tema}): sotto la riga piccola su percentuale e Platino (${nota.righe} righe)`);
    check(!(await page.getByText("La tua qualifica oggi").count()) && !(await page.getByText("Il livello più alto").count()), `ingresso (${tema}): niente etichette vecchie`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `ingresso (${tema}), 360 px: niente scroll orizzontale`);
    const campo = page.locator("form[data-form=ingresso] label.field:has(select[name=qualifica])");
    await campo.scrollIntoViewIfNeeded();
    await page.screenshot({ path: S + `/e2e/89-qualifica-${tema}.png` });
    await ctx.close();
  }
  check(!errori.length, "qualifica: nessun errore nella pagina");
}

// 90. «Da seguire oggi» (13 novembre 2026), punto 1: il calcolo (daSeguireOggi). Un upline con: nuovi invitati da lui fermi
//     (obiettivo, incontro, primo ordine a meno di 7 giorni dalla fine dei 30), uno con l'ordine in attesa della mappa, uno
//     ancora lontano dalla scadenza, uno oltre i 30 giorni; partner fermi («Non aggiorna»); la profondità (sotto uno sponsor
//     attivo no, sotto uno fermo da più di 14 giorni o senza app sì, chi ho invitato io sempre); il traguardo negli ultimi
//     10 giorni del mese; i complimenti (percentuale più alta, primo ordine nella mappa, partenza completata); nessun limite
//     di persone, nell'ordine dei criteri; «Fatto» per 7 giorni salvo un motivo nuovo; la memoria del telefono che non va.
{
  const id = n => "90000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString(), U = id(1);
  const mesePrima = (() => { const [y, m] = meseOra().split("-").map(Number), t = y * 12 + m - 2; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; })();
  const app = (n, nome, sponsor, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:sponsor, stato:"attivo", codice_invito:"DS" + n + "XX",
    codice_amway:"7990" + String(n).padStart(3, "0"), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-200), ultimo_aggiornamento:ora }, extra));
  const gestito = (n, nome, sponsor, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:sponsor, stato:"gestito", gestore_id:U, codice_invito:"DS" + n + "XX",
    codice_amway:"7990" + String(n).padStart(3, "0"), partenza_confermata_il:ora, creato_il:quando(-200) }, extra));
  const nuovo = (iscritto, entrato) => ({ invitato_da:U, data_iscrizione:giorno(-iscritto), privacy_accettata_il:quando(-entrato), creato_il:quando(-entrato), ultimo_aggiornamento:ora, conPercorso:true });
  const perche = n => { DB.obiettivi = (DB.obiettivi || []).concat([{ partner_id:id(n), cifra_mese:300, entro:"2027-06-01", perche:"Per la famiglia" }]); };
  app(1, "Ugo Upline", "R", { chiave:"c9".repeat(16), data_iscrizione:giorno(-400) }); perche(1);
  app(2, "Anna Avvio", U, nuovo(5, 4));                                                            // 1: obiettivo e incontro
  app(3, "Bruno Binario", U, Object.assign(nuovo(25, 24), { incontro_sponsor:giorno(-20) })); perche(3);   // 1: primo ordine, restano 5
  app(4, "Carla Conferma", U, Object.assign(nuovo(25, 24), { incontro_sponsor:giorno(-20) })); perche(4);  // ordine in attesa: niente
  DB.ordiniMiei = (DB.ordiniMiei || []).concat([{ id:"o90", proprietario:id(4), stato:"confermato", data:giorno(-2), persona_id:null }]);
  app(17, "Nino Nuovo", U, Object.assign(nuovo(15, 14), { incontro_sponsor:giorno(-10) })); perche(17);    // restano 15: niente
  app(18, "Olga Oltre", U, Object.assign(nuovo(45, 38), { incontro_sponsor:giorno(-20) })); perche(18);    // oltre i 30 da più di 7 giorni: niente
  app(5, "Dario Dormiente", U, { ultimo_aggiornamento:quando(-10) });                             // 2, ma attivo (10 ≤ 14)
  app(6, "Elio Esterno", id(5), { ultimo_aggiornamento:quando(-30) });                            // sotto uno sponsor attivo: no
  app(7, "Franco Fermo", U, { ultimo_aggiornamento:quando(-20) });                                // 2, non attivo
  app(8, "Gino Giù", id(7), { ultimo_aggiornamento:quando(-9) });                                 // sotto uno fermo: 2 + complimento
  mappa(id(8), 60, 250, { percentuale:3 });
  gestito(9, "Ezio Senza App", U);                                                                 // senza app e senza motivo
  gestito(10, "Ivo Vicino", id(9)); mappa(id(10), 100, 1150, { percentuale:6 });                   // sotto chi non usa l'app: 3
  gestito(11, "Jole Salita", U); mappa(id(11), 100, 1300, { percentuale:9 }); mappa(id(11), 100, 700, { percentuale:6, mese:mesePrima });  // 4
  gestito(12, "Katia Primo", U, { data_iscrizione:giorno(-3) }); mappa(id(12), 60, 60);            // 4: primo ordine nella mappa
  app(13, "Lia Lanciata", U, { invitato_da:U, data_iscrizione:giorno(-20), privacy_accettata_il:quando(-19), partenza_completata_il:quando(-2) });  // 4
  app(14, "Pia Invitata", id(5), nuovo(6, 5));                                                     // invitata da me, sotto uno attivo: 1
  app(15, "Quinto Attesa", U, Object.assign(nuovo(4, 3), { confermato_il:null }));                 // in attesa della mappa: 1, senza scheda
  app(16, "Nora Nascosta", U, { ultimo_aggiornamento:quando(-12) });                               // nascosta: no
  DB.nascosti = (DB.nascosti || []).concat([{ partner_id:U, nascosto_id:id(16) }]);

  ({ ctx, page } = await apri({}, "#chiave=" + "c9".repeat(16)));
  await page.locator(".testata h1").waitFor();
  const calcola = g => page.evaluate(g => GROWUP_TEST.daSeguireOggi(g), g || null);
  const nomi = l => l.map(r => r.nome);
  const riga = (l, nome) => l.find(r => r.nome === nome);
  const [aa, mm, dd] = await page.evaluate(() => GROWUP_TEST.oggi().split("-").map(Number));
  const ultimoGiorno = new Date(Date.UTC(aa, mm, 0)).getUTCDate(), fineMese = ultimoGiorno - dd < 10;
  const ultimo = `${meseOra()}-${String(ultimoGiorno).padStart(2, "0")}`;
  let l = await calcola();
  const attesi = ["Anna Avvio", "Bruno Binario", "Pia Invitata", "Quinto Attesa", "Dario Dormiente", "Franco Fermo", "Gino Giù"]
    .concat(fineMese ? ["Ivo Vicino"] : [], ["Jole Salita", "Katia Primo", "Lia Lanciata"]);
  check(JSON.stringify(nomi(l)) === JSON.stringify(attesi), `da seguire: tutte le persone con un motivo, nell'ordine dei criteri (${nomi(l).join(", ")})`);
  check(l.length > 3, "da seguire: nessun limite di persone");
  check(l.every((r, i) => !i || l[i - 1].criterio <= r.criterio), "da seguire: prima il criterio 1, poi 2, 3 e 4");
  // criterio 1
  check(riga(l, "Anna Avvio").k === "obiettivo" && riga(l, "Anna Avvio").motivo === "Obiettivo non ancora scritto · nell'app da 4 giorni"
    && riga(l, "Anna Avvio").chiavi.includes("incontro") && riga(l, "Anna Avvio").tipo === "aiuto", "criterio 1: obiettivo non scritto da 3 giorni (e incontro non fissato)");
  check(riga(l, "Bruno Binario").k === "ordine" && riga(l, "Bruno Binario").motivo === "Primo ordine non ancora fatto · restano 5 giorni",
    "criterio 1: 7 giorni o meno alla fine dei 30, senza ordine");
  check(!riga(l, "Carla Conferma"), "criterio 1: ordine confermato in attesa della mappa: niente");
  check(!riga(l, "Nino Nuovo") && !riga(l, "Olga Oltre"), "criterio 1: ancora 15 giorni, oppure oltre i 30 giorni da più di 7 giorni: niente");
  check(riga(l, "Quinto Attesa").scheda === false && riga(l, "Anna Avvio").scheda === true, "criterio 1: chi è in attesa della mappa non ha la scheda");
  // criterio 2 e profondità
  check(riga(l, "Dario Dormiente").motivo === "Non aggiorna da 10 giorni" && riga(l, "Franco Fermo").motivo === "Non aggiorna da 20 giorni",
    "criterio 2: «Non aggiorna» da più di 7 giorni");
  check(!riga(l, "Elio Esterno"), "profondità: sotto uno sponsor attivo (fermo da 10 giorni) non compare");
  check(riga(l, "Gino Giù").criterio === 2, "profondità: sotto uno sponsor fermo da più di 14 giorni compare");
  check(riga(l, "Pia Invitata").criterio === 1, "profondità: chi ho invitato io compare anche sotto uno sponsor attivo");
  check(!riga(l, "Ezio Senza App") && !riga(l, "Nora Nascosta"), "senza motivo, o nascosta: non compare");
  // criterio 3: negli ultimi 10 giorni del mese, con la data della mappa
  const fine = await calcola(ultimo), inizio = await calcola(meseOra() + "-01");
  check(riga(fine, "Ivo Vicino") && riga(fine, "Ivo Vicino").criterio === 3 && /^Mancano 50 VP di gruppo per il 9% · mappa del /.test(riga(fine, "Ivo Vicino").motivo),
    "criterio 3: a fine mese, mancano 50 VP per il 9%, con la data della mappa (sotto chi non usa l'app)");
  check(!riga(inizio, "Ivo Vicino"), "criterio 3: il primo del mese niente");
  check(!riga(fine, "Jole Salita") || riga(fine, "Jole Salita").criterio === 4, "criterio 3: lontano dalla percentuale successiva: niente");
  // criterio 4
  check(riga(l, "Jole Salita").tipo === "complimento" && /^Al 9% questo mese · a \S+ 6% · mappa del /.test(riga(l, "Jole Salita").motivo),
    "criterio 4: percentuale più alta del mese prima");
  check(/^Primo ordine nella mappa · 60 VP · mappa del /.test(riga(l, "Katia Primo").motivo), "criterio 4: primo ordine nella mappa");
  check(/^Ha completato la partenza · /.test(riga(l, "Lia Lanciata").motivo), "criterio 4: partenza completata negli ultimi 7 giorni");
  check(riga(l, "Gino Giù").anche === "Al 3% questo mese · all'ingresso 0% · " + riga(l, "Gino Giù").anche.split(" · ").pop(),
    "criterio 4: senza la mappa del mese prima, la percentuale dichiarata all'ingresso; il complimento resta accanto («anche»)");
  // privacy: mai il perché, mai nomi della Lista
  check(!JSON.stringify(l).includes("famiglia"), "da seguire: il testo del perché non c'è mai");
  // la profondità: lo sponsor fermo da più di 14 giorni non è più attivo
  check(await page.evaluate(() => { const { st, daSeguireOggi } = GROWUP_TEST; const d = st.struttura.find(p => p.nome === "Dario Dormiente"), prima = d.ultimo_aggiornamento;
    d.ultimo_aggiornamento = new Date(Date.now() - 15 * 864e5).toISOString(); const r = daSeguireOggi().some(x => x.nome === "Elio Esterno");
    d.ultimo_aggiornamento = prima; return r; }), "profondità: sponsor fermo da 15 giorni, chi sta sotto compare");
  // «Fatto»: fuori per 7 giorni
  await page.evaluate(() => GROWUP_TEST.segnaFattoDaSeguire(GROWUP_TEST.daSeguireOggi().find(r => r.nome === "Dario Dormiente")));
  check(!riga(await calcola(), "Dario Dormiente"), "Fatto: la persona non compare più oggi");
  check(!riga(await calcola(giorno(6)), "Dario Dormiente"), "Fatto: non compare dopo 6 giorni");
  check(riga(await calcola(giorno(7)), "Dario Dormiente"), "Fatto: dopo 7 giorni torna");
  // «Fatto» con un motivo nuovo: torna subito, con il motivo nuovo
  await page.evaluate(() => GROWUP_TEST.segnaFattoDaSeguire(GROWUP_TEST.daSeguireOggi().find(r => r.nome === "Gino Giù")));
  check(!riga(await calcola(), "Gino Giù"), "Fatto: tutti i suoi motivi di oggi (anche il complimento) sono segnati");
  const gino = await page.evaluate(() => { const { st, daSeguireOggi } = GROWUP_TEST; const r = st.riep.find(x => x.partner_id === st.struttura.find(p => p.nome === "Gino Giù").id);
    r.percentuale = 6; r.vp_gruppo = 700; return daSeguireOggi().find(x => x.nome === "Gino Giù"); });
  check(gino && gino.k === "percentuale-6" && gino.tipo === "complimento", "Fatto: un fatto nuovo (la percentuale sale ancora) e torna subito");
  // il complimento della mappa: 7 giorni da quando l'app lo vede la prima volta
  check(await page.evaluate(() => { const { st, daSeguireOggi, piuGiorni, oggi } = GROWUP_TEST; const k = "growup-team.da-seguire." + st.profilo.id, m = JSON.parse(localStorage.getItem(k));
    const c = Object.keys(m.visti).find(c => c.endsWith("|percentuale-9")); m.visti[c] = piuGiorni(oggi(), -8); localStorage.setItem(k, JSON.stringify(m));
    return !daSeguireOggi().some(x => x.nome === "Jole Salita"); }), "complimento: visto per la prima volta 8 giorni fa, non compare più");
  // la memoria del telefono non risponde: il calcolo va avanti
  check(await page.evaluate(() => { const g = Storage.prototype.getItem, s = Storage.prototype.setItem;
    Storage.prototype.getItem = () => { throw new Error("bloccato"); }; Storage.prototype.setItem = () => { throw new Error("bloccato"); };
    try{ return GROWUP_TEST.daSeguireOggi().length > 3; }finally{ Storage.prototype.getItem = g; Storage.prototype.setItem = s; } }),
    "memoria del telefono bloccata: il calcolo va avanti senza errori");
  await ctx.close();
  check(!errori.length, "da seguire, calcolo: nessun errore nella pagina");
  const tutti = Array.from({ length:18 }, (_, i) => id(i + 1));
  DB.partners = DB.partners.filter(p => !tutti.includes(p.id));
  DB.numeri = DB.numeri.filter(x => !tutti.includes(x.partner_id));
  DB.obiettivi = DB.obiettivi.filter(o => !tutti.includes(o.partner_id));
  DB.ordiniMiei = DB.ordiniMiei.filter(o => !tutti.includes(o.proprietario));
  DB.nascosti = DB.nascosti.filter(x => x.partner_id !== U);
}

// 91. «Da seguire oggi», punto 2: il riquadro in Io → Il mio giorno, sotto la lista di oggi. Tre righe (due da aiutare e
//     un complimento) con nome, motivo, «Apri scheda» e «Fatto»; colori ambra/verde sempre con parola e segno; niente
//     WhatsApp (il numero non è visibile). «Apri scheda» apre la scheda, o il Gruppo per chi è in attesa della mappa.
//     «Fatto» toglie la riga (Annulla la rimette) e resta anche ricaricando. Si vede anche nella versione semplificata,
//     con una persona sotto; chi non ha nessuno sotto non lo vede, e senza nomi il riquadro non c'è. Anteprime a 360 px.
{
  const id = n => "91000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString(), V = id(1);
  const app = (n, nome, sponsor, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:sponsor, stato:"attivo", codice_invito:"DT" + n + "XX",
    codice_amway:"7991" + String(n).padStart(3, "0"), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-200), ultimo_aggiornamento:ora }, extra));
  const perche = n => { DB.obiettivi = (DB.obiettivi || []).concat([{ partner_id:id(n), cifra_mese:300, entro:"2027-06-01", perche:"Per la famiglia" }]); };
  const nuovo = (sponsor, iscritto, entrato) => ({ invitato_da:sponsor, data_iscrizione:giorno(-iscritto), privacy_accettata_il:quando(-entrato), creato_il:quando(-entrato), conPercorso:true });
  app(1, "Vera Upline", "R", { chiave:"71".repeat(16), data_iscrizione:giorno(-400) }); perche(1);
  app(2, "Alba Avvio", V, nuovo(V, 5, 4));                                         // da aiutare: obiettivo non scritto
  app(3, "Dino Dormiente", V, { ultimo_aggiornamento:quando(-10) });             // da aiutare: non aggiorna
  app(4, "Lina Lanciata", V, { chiave:"72".repeat(16), invitato_da:V, data_iscrizione:giorno(-20), privacy_accettata_il:quando(-19),
    partenza_completata_il:quando(-2) }); perche(4);                               // complimento: partenza completata
  /* scheda Oggi semplice, punto 5: a partenza completata i motivi sono righe della lista di oggi (con «Fatto»);
     il riquadro a parte resta per chi è nel percorso di partenza */
  const box = () => page.locator(".card.da-seguire, .lista-oggi:has(button[data-act=ds-fatto])");
  const righe = () => page.locator(".card.da-seguire .da-seguire-l > li, .lista-oggi .oggi-riga:has(button[data-act=ds-fatto])");

  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + "71".repeat(16)));
  await page.locator(".testata h1").waitFor();
  await box().waitFor();
  check(await righe().count() === 3, "da seguire: tre righe");
  check(JSON.stringify(await righe().locator(".ds-nome, .oggi-nome b").allInnerTexts()) === JSON.stringify(["Alba Avvio", "Dino Dormiente", "Lina Lanciata"]),
    "da seguire: nell'ordine dei criteri, il complimento in fondo");
  check(JSON.stringify(await righe().locator(".ds-tag, .oggi-nome .pill").allInnerTexts()) === JSON.stringify(["! Da sentire", "! Da sentire", "✓ Complimento"]),
    "da seguire: ambra con «! Da sentire», verde con «✓ Complimento» (parola e segno oltre al colore)");
  check(await righe().nth(0).locator(".ds-motivo, .oggi-motivo").innerText() === "Obiettivo non ancora scritto · nell'app da 4 giorni"
    && await righe().nth(1).locator(".ds-motivo, .oggi-motivo").innerText() === "Non aggiorna da 10 giorni"
    && /^Ha completato la partenza · /.test(await righe().nth(2).locator(".ds-motivo, .oggi-motivo").innerText()), "da seguire: il motivo in piccolo sotto il nome");
  check(await righe().nth(2).evaluate(li => li.classList.contains("ds-complimento") || li.dataset.cat === "5") && await righe().nth(0).evaluate(li => li.classList.contains("ds-aiuto") || li.dataset.cat === "2"),
    "da seguire: le classi del colore (nella lista: gruppo e complimenti)");
  check(await box().locator("[data-act=ds-apri]").count() === 3 && await box().locator("button[data-act=ds-fatto]").count() === 3,
    "da seguire: la riga apre la scheda e ha «Fatto»");
  check(!(await box().locator("a[href*='wa.me']").count()), "da seguire: niente WhatsApp (il numero non è visibile all'upline)");
  check(await page.evaluate(() => !document.querySelector(".card.oggi-strategia") && !document.querySelector(".card.da-seguire") && !!document.querySelector(".lista-oggi .oggi-riga[data-cat='2']")),
    "da seguire: a partenza completata i motivi sono righe della lista di oggi (5 dicembre 2026)");
  check(!(await box().innerText()).includes("famiglia"), "da seguire: mai il testo del perché");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "da seguire, 360 px: niente scroll orizzontale");
  // «Apri scheda»: la stessa scheda del tocco sulle notifiche
  await righe().nth(1).locator("[data-act=ds-apri]").first().click();
  await page.locator(".testata h1", { hasText:"Scheda partner" }).waitFor();
  check((await page.locator("#app").innerText()).includes("Dino Dormiente"), "Apri scheda: si apre la scheda della persona");
  await page.click("button[data-act=vista-io]"); await box().waitFor();
  // «Fatto»: la riga sparisce, Annulla la rimette; resta anche ricaricando
  await righe().nth(1).locator("button[data-act=ds-fatto]").click();
  check(await righe().count() === 2 && !(await box().innerText()).includes("Dino Dormiente"), "Fatto: la riga sparisce");
  check((await page.locator("#toast").innerText()).includes("Torna tra 7 giorni"), "Fatto: il messaggio dice per quanto");
  await page.click("#toast button[data-act=annulla]");
  check(await righe().count() === 3, "Fatto: Annulla la rimette");
  await righe().nth(1).locator("button[data-act=ds-fatto]").click();
  await sync(page); const memoria91 = await ctx.storageState(); await ctx.close();
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, storageState:memoria91 }));
  await box().waitFor();
  check(await righe().count() === 2 && !(await box().innerText()).includes("Dino Dormiente"), "Fatto: ricaricando la persona resta fuori (su questo telefono)");
  await ctx.close();
  // le anteprime a 360 px, tre righe, chiaro e scuro
  for(const tema of ["light", "dark"]){
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, colorScheme:tema, deviceScaleFactor:2 }, "#chiave=" + "71".repeat(16)));
    await box().waitFor();
    check(await righe().count() === 3, `da seguire (${tema}): tre righe nell'anteprima`);
    await box().scrollIntoViewIfNeeded();
    await box().screenshot({ path: S + `/e2e/91-da-seguire-${tema}.png` });
    await ctx.close();
  }
  // chi è in attesa della mappa: «Apri scheda» porta al Gruppo su «I tuoi nuovi in partenza»
  app(5, "Quinto Attesa", V, Object.assign(nuovo(V, 4, 3), { confermato_il:null }));
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + "71".repeat(16)));
  await box().waitFor();
  await righe().filter({ hasText:"Quinto Attesa" }).locator("[data-act=ds-apri]").first().click();
  await page.locator(".testata h1", { hasText:"Il mio gruppo" }).waitFor();
  check(await page.locator(".card.nuovi-partenza").isVisible(), "Apri scheda, in attesa della mappa: il Gruppo su «I tuoi nuovi in partenza»");
  await ctx.close();
  // chi non ha nessuno sotto non vede il riquadro
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + "72".repeat(16)));
  await page.locator(".testata h1").waitFor();
  check(!(await righe().count()), "da seguire: chi non ha nessuno sotto non vede il riquadro né le righe");
  await ctx.close();
  // nessun nome: nessun riquadro (le persone ci sono, ma oggi nessuna ha un motivo)
  for(const n of [2, 3, 5]) Object.assign(DB.partners.find(p => p.id === id(n)), { invitato_da:null, ultimo_aggiornamento:ora });
  Object.assign(DB.partners.find(p => p.id === id(4)), { partenza_completata_il:quando(-30) });
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + "71".repeat(16)));
  await page.locator(".testata h1").waitFor();
  check(!(await righe().count()), "da seguire: nessuno con un motivo, nessuna riga (niente riquadro vuoto)");
  await ctx.close();
  // anche nella versione semplificata, con una persona sotto
  app(6, "Nadia Nuova", V, Object.assign(nuovo(V, 5, 4), { chiave:"73".repeat(16), incontro_sponsor:giorno(2) })); perche(6);
  app(7, "Paolo Partito", id(6), nuovo(id(6), 4, 3));
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + "73".repeat(16)));
  await page.locator(".testata h1").waitFor();
  check(!(await page.getByRole("button", { name:"Verifica", exact:true }).count()), "versione semplificata: la Verifica non c'è");
  await box().waitFor({ timeout:5000 }).catch(() => {});
  check(await box().count() === 1 && (await box().innerText()).includes("Paolo Partito"), "da seguire: si vede anche nella versione semplificata, con una persona sotto");
  await ctx.close();
  check(!errori.length, "da seguire, riquadro: nessun errore nella pagina");
  const tutti = Array.from({ length:7 }, (_, i) => id(i + 1));
  DB.partners = DB.partners.filter(p => !tutti.includes(p.id));
  DB.obiettivi = DB.obiettivi.filter(o => !tutti.includes(o.partner_id));
}

// 92. «Da seguire oggi», punto 3: il «?» spiega in parole semplici chi compare e perché (le soglie dalle impostazioni),
//     si apre e si chiude sul riquadro; il testo non fa credere che contatti o piani facciano ottenere la percentuale.
//     Anteprime a 360 px, chiaro e scuro, con tre righe e la spiegazione aperta.
{
  const id = n => "92000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString(), W = id(1);
  const app = (n, nome, sponsor, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:sponsor, stato:"attivo", codice_invito:"DU" + n + "XX",
    codice_amway:"7992" + String(n).padStart(3, "0"), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-200), ultimo_aggiornamento:ora }, extra));
  DB.obiettivi = (DB.obiettivi || []).concat([{ partner_id:W, cifra_mese:300, entro:"2027-06-01", perche:"Per la famiglia" }]);
  app(1, "Walter Upline", "R", { chiave:"74".repeat(16), data_iscrizione:giorno(-400) });
  app(2, "Alba Avvio", W, { invitato_da:W, data_iscrizione:giorno(-5), privacy_accettata_il:quando(-4), creato_il:quando(-4), conPercorso:true });
  app(3, "Dino Dormiente", W, { ultimo_aggiornamento:quando(-10) });
  app(4, "Lina Lanciata", W, { invitato_da:W, data_iscrizione:giorno(-20), privacy_accettata_il:quando(-19), partenza_completata_il:quando(-2) });
  const box = () => page.locator(".card.da-seguire, .lista-oggi:has(button[data-act=ds-fatto])");   // scheda Oggi semplice, punto 5: nella lista di oggi
  const righe = () => page.locator(".card.da-seguire .da-seguire-l > li, .lista-oggi .oggi-riga:has(button[data-act=ds-fatto])");
  for(const tema of ["light", "dark"]){
    // finestra alta: il riquadro intero sta tra le barre fisse in alto e in basso
    ({ ctx, page } = await apri({ viewport:{ width:360, height:2200 }, colorScheme:tema, deviceScaleFactor:2 }, "#chiave=" + "74".repeat(16)));
    await box().waitFor();
    const q = box().locator("button.aiuto-btn[data-k=da-seguire]");
    check(await q.count() === 1 && !(await box().locator(".aiuto-testo").count()), `da seguire (${tema}): il «?» c'è, la spiegazione è chiusa`);
    await q.click();
    const t = await box().locator(".aiuto-testo").innerText();
    check(t.includes("la tua prima linea e chi hai invitato tu") && t.includes("più di 14 giorni") && t.includes("non aggiorna da più di 7 giorni")
      && t.includes("ultimi 10 giorni del mese") && t.includes("percentuale più alta del mese prima") && t.split("\n").length >= 6 && t.includes("partenza completata")
      && t.includes("mai i nomi della sua Lista o dei suoi Clienti") && t.includes("«Fatto» toglie la persona per 7 giorni"), `da seguire (${tema}): la spiegazione dice chi compare e perché`);
    check(!/per (ottenere|raggiungere|arrivare)|se (lo )?(chiami|contatti|senti)|contatt\w+ (e|o) piani/i.test(t), `da seguire (${tema}): nessuna promessa che contatti o piani portino la percentuale`);
    check(await righe().count() === 3, `da seguire (${tema}): tre righe con la spiegazione aperta`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `da seguire (${tema}), 360 px: niente scroll orizzontale`);
    await box().screenshot({ path: S + `/e2e/92-da-seguire-aiuto-${tema}.png` });
    await q.click();
    check(!(await box().locator(".aiuto-testo").count()), `da seguire (${tema}): il «?» la richiude`);
    await ctx.close();
  }
  check(!errori.length, "da seguire, «?»: nessun errore nella pagina");
  const tutti = Array.from({ length:4 }, (_, i) => id(i + 1));
  DB.partners = DB.partners.filter(p => !tutti.includes(p.id));
  DB.obiettivi = DB.obiettivi.filter(o => !tutti.includes(o.partner_id));
}

// 93. La festa a fine fase (13 novembre 2026): quando il nuovo chiude la fase 2 (incontro fissato e 30 nomi, qualunque dei due
//     arrivi per ultimo) e la fase 3 (il primo ordine nella mappa), un traguardo a tutto schermo come gli altri. Una volta
//     sola per fase, ricordata sul telefono; coriandoli solo senza «riduci animazioni»; anche nella versione semplificata.
{
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), ora = new Date().toISOString();
  DB.traguardiAperti = true;   // qui i traguardi si guardano e si chiudono a mano
  const nuovo = (id, k, nome, x) => { DB.partners = DB.partners.filter(p => p.id !== id).concat([Object.assign({ id, nome, sponsor_id:"R", invitato_da:"R",
    stato:"attivo", chiave:k.repeat(16), codice_invito:id.toUpperCase().padEnd(6, "X").slice(0, 6), codice_amway:"79930" + DB.partners.length, data_iscrizione:giorno(-3),
    privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, conPercorso:true }, x || {})]); };
  const nomi = (id, n) => { DB.persone = (DB.persone || []).filter(x => x.proprietario !== id)
    .concat(Array.from({ length:n }, (_, i) => ({ id:id + "n" + i, proprietario:id, nome:"Nome " + id + " " + (i + 1), fase:"lista", esito:null, creato_il:ora, fonte:"conoscenza" }))); };
  const tr = () => page.locator(".festa.traguardo");
  const testo = async () => (await tr().innerText()).replace(/\s+/g, " ").trim().replace(/^Percorso di partenza · fase (\d) di 5/i, "Percorso di partenza · fase $1 di 5");
  const chiudi = async () => { await tr().locator("button[data-act=traguardo-chiudi]").click(); await tr().waitFor({ state:"detached" }); };
  const entra = async (k, nome, opz) => {
    ({ ctx, page } = await apri(Object.assign({ viewport:{ width:360, height:780 } }, opz || {}), "#chiave=" + k.repeat(16)));
    await page.getByText("Ciao " + nome).waitFor();
  };
  // A. Fede: «Inizio» (versione semplificata), 29 nomi, incontro da fissare. Prima l'incontro, poi il trentesimo nome.
  nuovo("ff93", "3a", "Fede Fasi"); nomi("ff93", 29);
  await entra("3a", "Fede");
  check(await page.locator("button[data-act=sez-io][data-sez=guida]").count() === 0, "festa di fase: Fede è nella versione semplificata");
  check(!(await tr().count()), "festa di fase: con 29 nomi e l'incontro da fissare niente festa");
  await page.click(".oggi-lista button[data-act=incontro-fissa]");
  await page.locator(".sheet h2", { hasText:"Il primo incontro con il tuo sponsor" }).waitFor();
  await page.check(`.sheet input[name=quando][value="${giorno(1)}"]`, { force:true });
  await page.click(".sheet button.primary");
  await page.getByText("Primo incontro con lo sponsor: domani").waitFor();
  check(!(await tr().count()), "festa di fase: incontro fissato ma 29 nomi, niente festa");
  await page.click("button[data-act=vista-persone]");
  await page.click("button[data-act=persona-nuova]");
  await page.fill(".sheet input[name=nome]", "Trentesimo Nome");
  await page.click(".sheet button:has-text('Salva')");
  await tr().waitFor();
  check(await testo() === "Percorso di partenza · fase 2 di 5 Fase 2 completata! 30 nomi nella Lista e l'incontro con il tuo sponsor fissato. Ora il primo ordine. Continua",
    "festa di fase 2: il trentesimo nome con l'incontro già fissato (" + await testo() + ")");
  check(await tr().locator("button").count() === 1 && !(await page.locator("canvas.coriandoli").count()), "festa di fase 2: un solo pulsante; con «riduci animazioni» niente coriandoli");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "festa di fase 2, 360 px: niente scroll orizzontale");
  await chiudi();
  await riapri(page); await page.getByText("Ciao Fede").waitFor(); await page.waitForTimeout(400);
  check(!(await tr().count()), "festa di fase 2: una volta sola (riaprendo l'app sullo stesso telefono non torna)");
  // fase 3: arriva la mappa con il primo ordine (anche dopo una bozza confermata in attesa della mappa)
  await mappaIn(page, "ff93", 62);
  await tr().waitFor();
  check(await testo() === "Percorso di partenza · fase 3 di 5 Fase 3 completata! Il tuo primo ordine è nella mappa. Ora i due binari: il primo piano e il primo cliente. Continua",
    "festa di fase 3: all'apertura, con il primo ordine nella mappa (" + await testo() + ")");
  await chiudi();
  await riapri(page); await page.getByText("Ciao Fede").waitFor(); await page.waitForTimeout(400);
  check(!(await tr().count()), "festa di fase 3: una volta sola");
  check(!errori.length, "festa di fase: nessun errore nella pagina");
  await ctx.close();
  // B. Gino: 30 nomi prima, l'incontro per ultimo; con i coriandoli (senza «riduci animazioni»). Anteprime a 360 px.
  nuovo("gg93", "3b", "Gino Giro"); nomi("gg93", 30);
  for(const tema of ["light", "dark"]){
    await entra("3b", "Gino", { colorScheme:tema, deviceScaleFactor:2, reducedMotion:tema === "light" ? "no-preference" : "reduce" });
    if(tema === "light"){
      check(!(await tr().count()), "festa di fase: 30 nomi e incontro da fissare, niente festa");
      await page.click(".oggi-lista button[data-act=incontro-fissa]");
      await page.locator(".sheet h2", { hasText:"Il primo incontro con il tuo sponsor" }).waitFor();
      await page.locator(`.sheet input[name=quando][value="${giorno(1)}"]`).evaluate(e => e.click());
      await page.click(".sheet button.primary");
      await tr().waitFor();
      check(await page.locator("canvas.coriandoli").count() === 1, "festa di fase 2: l'incontro per ultimo; senza «riduci animazioni» i coriandoli");
      await page.waitForTimeout(2800);
      check(!(await page.locator("canvas.coriandoli").count()), "festa di fase 2: i coriandoli finiscono da soli");
    } else {
      /* un altro telefono: la festa non è ancora stata vista qui */
      await tr().waitFor();
    }
    check((await testo()).includes("Fase 2 completata!"), `festa di fase 2 (${tema})`);
    await page.screenshot({ path: S + `/e2e/93-festa-fase2-${tema}.png` });
    await chiudi();
    await sync(page); await ctx.close();
  }
  // C. Il primo ordine era già nella mappa quando si chiude la fase 2: una festa sola, con i due binari dopo
  nuovo("hh93", "3c", "Ugo Unasola", { incontro_sponsor:giorno(1) }); nomi("hh93", 29); mappa("hh93", 70);
  await entra("3c", "Ugo");
  check(!(await tr().count()), "festa di fase: primo ordine nella mappa ma fase 2 aperta: niente festa della fase 3");
  await page.click("button[data-act=vista-persone]");
  await page.click("button[data-act=persona-nuova]");
  await page.fill(".sheet input[name=nome]", "Ultimo Nome");
  await page.click(".sheet button:has-text('Salva')");
  await tr().waitFor();
  check((await testo()).includes("Fase 2 completata!") && (await testo()).includes("Ora i due binari: il primo piano e il primo cliente."),
    "festa di fase 2 con il primo ordine già nella mappa: «Ora i due binari»");
  await chiudi();
  await riapri(page); await page.getByText("Ciao Ugo").waitFor(); await page.waitForTimeout(400);
  check(!(await tr().count()), "festa di fase: la fase 3 non fa una seconda festa");
  await ctx.close();
  // D. Fase 4 chiusa: c'è solo la festa della partenza (come prima), niente festa di fase
  nuovo("ii93", "3d", "Ivo Insieme", { incontro_sponsor:giorno(-1) }); nomi("ii93", 30); mappa("ii93", 70);
  DB.activities.push({ id:"ii93p", partner_id:"ii93", tipo:"piano", quantita:1, data:giorno(0), inserito_il:ora },
    { id:"ii93c", partner_id:"ii93", tipo:"cliente", quantita:1, data:giorno(0), inserito_il:ora });
  await entra("3d", "Ivo");
  await page.locator(".festa:not(.traguardo)").waitFor(); await page.waitForTimeout(300);
  check(!(await tr().count()), "fase 4 chiusa: solo la festa della partenza, nessuna festa di fase");
  await ctx.close();
  // E. Un avviato e chi ha dichiarato la qualifica: nessuna festa di fase
  nuovo("jj93", "3e", "Lia Avviata", { data_iscrizione:giorno(-300) }); nomi("jj93", 30);
  await entra("3e", "Lia"); await page.waitForTimeout(400);
  check(!(await tr().count()), "avviato: nessuna festa di fase");
  await ctx.close();
  check(!errori.length, "festa di fase: nessun errore nella pagina");
  const tutti = ["ff93", "gg93", "hh93", "ii93", "jj93"];
  DB.partners = DB.partners.filter(p => !tutti.includes(p.id)); DB.persone = DB.persone.filter(x => !tutti.includes(x.proprietario));
  DB.activities = DB.activities.filter(a => !tutti.includes(a.partner_id)); DB.numeri = (DB.numeri || []).filter(x => !tutti.includes(x.partner_id));
  DB.obiettivi = (DB.obiettivi || []).filter(o => !tutti.includes(o.partner_id));
  DB.traguardiAperti = false;
}

// 94. La prova, Luca (il nuovo): entra con l'invito di Giulia («in attesa della mappa», non è ancora in una mappa importata),
//     trova 29 nomi nella Lista e l'incontro con lo sponsor da fissare; versione semplificata e «La prossima cosa»; fissa
//     l'incontro e scrive il trentesimo nome (festa della fase 2); bozza confermata → in attesa della mappa; «Arriva la
//     mappa con il primo ordine» nella barra (solo per Luca) → festa della fase 3; primo piano e primo cliente → festa
//     finale con «Ora hai tutta l'app» e poi la domanda sulla condivisione. Niente database.
{
  const c = await browser.newContext({ viewport:{ width:360, height:780 }, locale:"it-IT", timezoneId:"Europe/Rome", reducedMotion:"reduce", deviceScaleFactor:2 });
  const pg = await c.newPage();
  const fuori = [], err = [];
  pg.on("request", r => { if(!r.url().startsWith("http://127.0.0.1:8765/")) fuori.push(r.url()); });
  pg.on("pageerror", e => err.push(String(e))); pg.on("console", m => { if(m.type() === "error") err.push(m.text()); });
  pg.on("dialog", d => d.accept());
  const tr = pg.locator(".festa.traguardo");
  const trTesto = async () => (await tr.innerText()).replace(/\s+/g, " ").trim();
  /* l'anteprima a 360 px in chiaro e in scuro: la finestra alta quanto la pagina (le barre fisse non coprono niente) */
  const anteprima = async nome => { await pg.waitForFunction(() => !document.querySelector(".toast"), null, { timeout:8000 }).catch(() => {});
    const alta = await pg.evaluate(() => document.documentElement.scrollHeight);
    if(!(await tr.count())) await pg.setViewportSize({ width:360, height:Math.min(alta, 4000) });
    for(const tema of ["light", "dark"]){ await pg.emulateMedia({ colorScheme:tema }); await pg.waitForTimeout(150);
      check(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `prova Luca, ${nome} (${tema}) a 360 px: niente scroll orizzontale`);
      await pg.screenshot({ path: S + `/e2e/94-${nome}-${tema}.png` }); }
    await pg.emulateMedia({ colorScheme:"light" }); await pg.setViewportSize({ width:360, height:780 }); };
  await pg.goto(BASE + "prova/"); await pg.locator(".prova-scelta").waitFor();
  await pg.click("[data-prova=come][data-k=luca]");
  await pg.getByText("ti diamo il benvenuto in Growup").waitFor();
  check((await pg.locator(".chi-invita").innerText()).replace(/\s+/g, " ").includes("Ti ha invitato Giulia Martini"), "prova Luca: l'invito di Giulia");
  check(await pg.locator("form[data-form=ingresso] .field", { hasText:"La tua qualifica attuale" }).count() === 1, "prova Luca: all'ingresso «La tua qualifica attuale»");
  check(!(await pg.locator(".prova-barra [data-prova=arriva]").count()), "prova Luca: prima di entrare niente «Arriva la mappa»");
  await pg.selectOption("select[name=qualifica]", { label:"Inizio (nessuna qualifica)" });
  await pg.fill("input[name=data]", new Date(Date.now() - 4 * 86400000).toISOString().slice(0, 10));
  await pg.check("input[name=privacy]");
  await pg.click("form button.primary");
  await perche(pg);
  const pc = pg.locator(".card.percorso-partenza");
  await pc.waitFor();
  check((await pc.locator(".percorso-l li", { hasText:"30 nomi" }).innerText()).includes("29 / 30"), "prova Luca: dopo l'ingresso 29 nomi nella Lista");
  check((await pc.locator(".percorso-l li", { hasText:"Primo incontro" }).innerText()).includes("data da fissare"), "prova Luca: l'incontro con lo sponsor non è fissato");
  check(!(await pg.locator("button[data-act=sez-io][data-sez=guida]").count()) && !(await pg.locator(".domanda-condividi").count()), "prova Luca: la versione semplificata (niente Verifica)");
  check((await pg.locator(".oggi-lista .prossima-titolo").innerText()).trim() === "Fissa l'incontro con il tuo sponsor", "prova Luca: «La prossima cosa» lo guida");
  await pg.locator(".prova-barra [data-prova=arriva]").waitFor();
  check(true, "prova Luca: nella barra «Arriva la mappa con il primo ordine» (solo per Luca)");
  await anteprima("io-semplice");
  /* la Lista: 29 nomi inventati, vari, con «Come lo conosci?», nessuno «senza nome» */
  const d0 = await pg.evaluate(() => { const d = window.__DB, l = d.partners.find(p => p.codice_amway === d._prova.codiceLuca);
    return { l, persone:d.persone.filter(x => x.proprietario === l.id) }; });
  check(d0.l.confermato_il == null && d0.l.invitato_da === "G" && d0.persone.length === 29 && new Set(d0.persone.map(x => x.nome)).size === 29
    && d0.persone.every(x => x.nome && x.fonte && x.origine) && new Set(d0.persone.map(x => x.fonte)).size === 3,
    "prova Luca: in attesa della mappa, invitato da Giulia; 29 nomi diversi, tutti con «Come lo conosci?»");
  await pg.click("button[data-act=vista-persone]");
  check(!(await pg.locator("#app").innerText()).toLowerCase().includes("senza nome"), "prova Luca: nella Lista niente «senza nome»");
  await pg.click("button[data-act=vista-io]");
  /* fase 2: l'incontro, poi il trentesimo nome → la festa */
  await pg.click(".oggi-lista button[data-act=incontro-fissa]");
  await pg.locator(".sheet h2", { hasText:"Il primo incontro con il tuo sponsor" }).waitFor();
  await pg.locator(`.sheet input[name=quando][value="${new Date(Date.now() + 864e5).toISOString().slice(0, 10)}"]`).evaluate(e => e.click());
  await pg.click(".sheet button.primary");
  await pg.getByText("Primo incontro con lo sponsor: domani").waitFor();
  check(!(await tr.count()) && (await pg.locator(".oggi-lista .prossima-titolo").innerText()).trim() === "Scrivi i prossimi nomi nella Lista", "prova Luca: incontro fissato, ora il trentesimo nome");
  await pg.click(".oggi-lista .prossima-azioni button.primary");
  await pg.click("button[data-act=persona-nuova]");
  check(await pg.locator(".sheet button[data-act=rubrica], .sheet [data-act=incolla-numero]").count() >= 1, "prova Luca: nel modulo del nome Rubrica o Incolla");
  await pg.fill(".sheet input[name=nome]", "Gianna Trenta");
  await pg.click(".sheet button:has-text('Salva')");
  await tr.waitFor();
  check((await trTesto()).includes("Fase 2 completata! 30 nomi nella Lista e l'incontro con il tuo sponsor fissato. Ora il primo ordine."), "prova Luca: la festa della fase 2");
  await anteprima("festa-fase2");
  await tr.locator("button[data-act=traguardo-chiudi]").click();
  /* fase 3: la bozza confermata → in attesa della mappa */
  await pg.click("button[data-act=vista-io]");
  check((await pg.locator(".oggi-lista .prossima-titolo").innerText()).trim() === "Il tuo primo ordine", "prova Luca: «La prossima cosa»: il primo ordine");
  await pg.click(".oggi-lista .prossima-azioni button.primary");
  await pg.click(".sheet button[data-act=apri-bozze]");
  await pg.click(".sheet #le-mie-bozze button[data-act=bozza-nuova]");
  const bozza = pg.locator(".sheet #bozza-ordine"); await bozza.waitFor();
  for(const [i, cerca] of ["multivit", "proteine", "siero"].entries()){
    await pg.fill("#cerca-mio", cerca);
    await bozza.locator("button[data-act=mio-aggiungi]").first().click();
    await bozza.getByText(i ? `${i + 1} prodotti` : "1 prodotto").waitFor(); }
  await pg.click("#bozza-ordine button[data-act=mio-conferma]");
  await pg.click(".sheet button.primary");
  await pg.getByText("Ordine confermato").first().waitFor();
  await pg.click(".sheet #miei-ordini button[data-act=ordini]");
  await pg.locator(".sheet [data-act=chiudi]").last().click();
  await pg.locator(".percorso-partenza .ordine-attesa").waitFor();
  check((await pg.locator(".percorso-partenza .ordine-attesa").innerText()).replace(/\s+/g, " ").trim() === "! Ordine confermato · in attesa della mappa"
    && (await pg.locator(".percorso-partenza .fase-titolo").innerText()).trim() === "I due binari", "prova Luca: bozza confermata → «in attesa della mappa», si va ai due binari");
  /* arriva la mappa con il primo ordine → la festa della fase 3 */
  await pg.click(".prova-barra [data-prova=arriva]");
  await tr.waitFor();
  check((await trTesto()).includes("Fase 3 completata! Il tuo primo ordine è nella mappa. Ora i due binari: il primo piano e il primo cliente."), "prova Luca: arriva la mappa → la festa della fase 3");
  await tr.locator("button[data-act=traguardo-chiudi]").click();
  const d1 = await pg.evaluate(() => { const d = window.__DB, l = d.partners.find(p => p.codice_amway === d._prova.codiceLuca);
    return { conf:l.confermato_il, vp:d.numeri.filter(n => n.partner_id === l.id).map(n => n.vpp) }; });
  check(!!d1.conf && d1.vp.length === 1 && Math.abs(d1.vp[0] - 55.2) < 0.01, "prova Luca: nella mappa, con i VP della bozza confermata (" + d1.vp.join() + ")");
  check(!(await pg.locator(".prova-barra [data-prova=arriva]").count()) && !(await pg.locator(".percorso-partenza .ordine-attesa").count()), "prova Luca: niente più «Arriva la mappa» né «in attesa»");
  /* fase 4: il primo piano e il primo cliente → la festa finale, poi la domanda sulla condivisione */
  await pg.click("button[data-act=piano-rapido]");
  await pg.fill("#cerca-piano", "marco");
  await pg.locator("#risultati-piano button[data-act=piano-con]", { hasText:"Marco Sartori" }).click();
  await pg.click(".sheet button:has-text('Salva')");
  await pg.getByText("Piano segnato").waitFor();
  await pg.click("button[data-act=vista-persone]"); await pg.click("button[data-sez=clienti]");
  await pg.click("button[data-act=cliente-nuovo]");
  await pg.fill(".sheet input[name=nome]", "Rosa Prima");
  await pg.click(".sheet button.primary");
  await tr.waitFor(); await tr.locator("button[data-act=traguardo-chiudi]").click();
  await pg.click("button[data-act=vista-io]");
  const festa = pg.locator(".festa:not(.traguardo)"); await festa.waitFor();
  check((await festa.innerText()).includes("Ora hai tutta l'app."), "prova Luca: la festa finale con «Ora hai tutta l'app»");
  check(!(await pg.locator(".domanda-condividi").count()), "prova Luca: durante la festa niente domanda sulla condivisione");
  await festa.locator("button[data-act=festa-fine]").click();
  await pg.locator(".domanda-condividi, .domanda-notifiche, .card.per-iniziare").first().waitFor();
  check(await pg.locator(".domanda-condividi, .domanda-notifiche, .card.per-iniziare").count() === 1, "prova Luca: dopo la festa una cosa sola in fondo (la domanda del giorno o «Per iniziare»)");
  check(!fuori.length, "prova Luca: nessuna richiesta fuori dal sito, niente database (" + fuori.slice(0, 3).join(", ") + ")");
  check(!err.length, "prova Luca: nessun errore nella pagina (" + err.slice(0, 2).join(" | ") + ")");
  /* tornando su Luca: le feste già viste non tornano */
  await pg.click("[data-prova=scegli]"); await pg.locator(".prova-scelta").waitFor();
  await pg.click("[data-prova=come][data-k=luca]"); await pg.getByText("Ciao Luca").waitFor(); await pg.waitForTimeout(500);
  check(!(await pg.locator(".festa").count()), "prova Luca: rientrando, le feste già viste non tornano");
  await c.close();
}

// 95. La prova, Giulia «Due mesi dopo» (anche senza aver fatto il primo ingresso): la scheda Oggi con le azioni del Seguimi
//     (i motivi sotto i nomi), la serie, «Da seguire oggi» con un nuovo fermo, uno che non aggiorna e un complimento; la Lista
//     con «Da riprendere», i clienti, il Target, la Verifica con la tabella Stabilità, il Gruppo con la struttura.
{
  const c = await browser.newContext({ viewport:{ width:390, height:844 }, locale:"it-IT", timezoneId:"Europe/Rome", reducedMotion:"reduce", deviceScaleFactor:2 });
  const pg = await c.newPage();
  const fuori = [], err = [];
  pg.on("request", r => { if(!r.url().startsWith("http://127.0.0.1:8765/")) fuori.push(r.url()); });
  pg.on("pageerror", e => err.push(String(e))); pg.on("console", m => { if(m.type() === "error") err.push(m.text()); });
  pg.on("dialog", d => d.accept());
  await pg.addLocatorHandler(pg.locator(".festa.traguardo"), async t => { await t.locator("button[data-act=traguardo-chiudi]").click(); });
  await pg.goto(BASE + "prova/"); await pg.locator(".prova-scelta").waitFor();
  await pg.click("[data-prova=come][data-k=giulia]");
  await pg.getByText("ti diamo il benvenuto in Growup").waitFor();
  await pg.click(".prova-barra [data-prova=due-mesi]");
  await pg.getByText("Ciao Giulia").waitFor();
  const app = async () => (await pg.locator("#app").innerText()).replace(/\s+/g, " ");
  check(!(await pg.locator(".primi-passi, .per-iniziare, .domanda-condividi, .card.percorso-partenza").count()), "prova Giulia, due mesi dopo: niente Primi passi, «Per iniziare» o domanda");
  /* Il mio giorno: «Da fare oggi» con i motivi sotto i nomi, la serie */
  const t0 = await app();
  await tutteOggi(pg);
  check(await pg.locator(".lista-oggi .oggi-riga .pill", { hasText:/^(Contatto|Follow-up)$/ }).count() >= 1, "prova Giulia, due mesi dopo: le azioni del Seguimi nella lista di oggi");
  await alMese(pg); check(/\d settimane di fila/i.test(await app()), "prova Giulia, due mesi dopo: in «Il mio mese» la serie di settimane"); await alGiorno(pg);
  await tutteOggi(pg);
  const motiviSotto = await pg.locator(".lista-oggi .oggi-riga .oggi-motivo").count();
  check(motiviSotto >= 3, "prova Giulia, due mesi dopo: nella lista di oggi i motivi sotto i nomi (" + motiviSotto + " righe)");
  const seg = await pg.evaluate(() => window.__DB.seguimi.find(x => x.partner_id === "G"));
  check(seg && seg.attivo && seg.condividi, "prova Giulia, due mesi dopo: Seguimi acceso e condiviso");
  /* «Da seguire oggi»: almeno tre motivi diversi */
  /* scheda Oggi semplice, punto 5: righe della lista di oggi, con «Fatto» */
  const ds = pg.locator(".lista-oggi").filter({ hasText:"Sara Conti" }); await ds.waitFor();
  const righe = (await ds.locator(".oggi-riga:has(button[data-act=ds-fatto])").allInnerTexts()).map(x => x.replace(/\s+/g, " "));
  check(righe.length >= 3 && righe.some(r => r.includes("Sara Conti") && r.includes("Incontro con lo sponsor non ancora fissato"))
    && righe.some(r => r.includes("Paola Greco") && r.includes("Non aggiorna da 9 giorni"))
    && righe.some(r => r.includes("Valeria Testa") && /Complimento/i.test(r) && r.includes("Al 6% questo mese")),
    "prova Giulia, due mesi dopo: «Da seguire oggi» con un nuovo fermo, uno che non aggiorna e un complimento (" + righe.join(" | ") + ")");
  await pg.waitForFunction(() => !document.querySelector(".toast"), null, { timeout:8000 }).catch(() => {});
  await pg.setViewportSize({ width:360, height:Math.min(5000, await pg.evaluate(() => document.documentElement.scrollHeight)) });
  for(const tema of ["light", "dark"]){ await pg.emulateMedia({ colorScheme:tema }); await pg.waitForTimeout(150);
    check(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `prova Giulia, due mesi dopo (${tema}), 360 px: niente scroll orizzontale`);
    await pg.screenshot({ path: S + `/e2e/95-giulia-due-mesi-${tema}.png` });
    await ds.screenshot({ path: S + `/e2e/95-da-seguire-${tema}.png` }); }
  await pg.emulateMedia({ colorScheme:"light" }); await pg.setViewportSize({ width:390, height:844 });
  /* la Verifica con la tabella Stabilità */
  await pg.click("button[data-act=sez-io][data-sez=guida]");
  check(/Stabilità della tua rete/i.test(await app()), "prova Giulia, due mesi dopo: la Verifica con la tabella Stabilità");
  /* la Lista con «Da riprendere», i clienti (qualcuno da riordinare), il Target */
  await pg.click("button[data-act=vista-persone]"); await pg.click("button[data-sez=lista]");
  check(await pg.locator(".persone li.fermo").count() >= 2 && /Da riprendere/i.test(await app()), "prova Giulia, due mesi dopo: la Lista con alcuni «Da riprendere»");
  await pg.click("button[data-sez=clienti]");
  check(await pg.locator(".persone button[data-act=apri-cliente]").count() === 9, "prova Giulia, due mesi dopo: i 9 clienti");
  check(/riordin|finisc/i.test(await app()), "prova Giulia, due mesi dopo: qualche cliente da riordinare");
  await pg.click("button[data-sez=target]");
  check((await app()).includes("Carla Nuova"), "prova Giulia, due mesi dopo: il Target");
  /* il Gruppo con la struttura: i nuovi in partenza (Sara); Luca qui non è entrato */
  await pg.locator("button[data-act=vista-gruppo]").first().click();
  const g = await app();
  check(g.includes("Marco Ferri") && g.includes("Lia Conte") && await pg.locator(".nuovi-partenza", { hasText:"Sara Conti" }).isVisible()
    && !(await pg.locator(".nuovi-partenza", { hasText:"Luca Bassi" }).count()), "prova Giulia, due mesi dopo: il Gruppo con la struttura; Sara tra i nuovi (Luca non è entrato)");
  const agenda = await pg.evaluate(() => window.__DB.persone.filter(p => p.proprietario === "G" && p.prossima_data).length);
  check(agenda >= 3, "prova Giulia, due mesi dopo: l'agenda ha i suoi appuntamenti");
  check(!fuori.length, "prova Giulia, due mesi dopo: niente database (" + fuori.slice(0, 3).join(", ") + ")");
  check(!err.length, "prova Giulia, due mesi dopo: nessun errore nella pagina (" + err.slice(0, 2).join(" | ") + ")");
  await c.close();
}

// 96. La prova, controllo generale (13 novembre 2026): le date sono sempre relative a oggi, così la prova funziona in qualunque
//     giorno (inizio, metà e fine mese, a cavallo dell'anno); le notifiche restano finte (nessun permesso, nessun server);
//     nessun «senza nome»; nessun collegamento al database.
{
  const giorni = [new Date(2027, 2, 1, 9, 30), new Date(2026, 11, 31, 18, 0), new Date(2027, 1, 15, 12, 0)];
  for(const quando of giorni){
    const etichetta = quando.toISOString().slice(0, 10);
    const c = await browser.newContext({ viewport:{ width:390, height:844 }, locale:"it-IT", timezoneId:"Europe/Rome", reducedMotion:"reduce" });
    const pg = await c.newPage();
    await pg.clock.install({ time:quando });
    const fuori = [], err = [];
    pg.on("request", r => { if(!r.url().startsWith("http://127.0.0.1:8765/")) fuori.push(r.url()); });
    pg.on("pageerror", e => err.push(String(e))); pg.on("console", m => { if(m.type() === "error") err.push(m.text()); });
    pg.on("dialog", d => d.accept());
    await pg.addLocatorHandler(pg.locator(".festa.traguardo"), async t => { await t.locator("button[data-act=traguardo-chiudi]").click(); });
    await pg.goto(BASE + "prova/"); await pg.locator(".prova-scelta").waitFor();
    /* Luca: l'ingresso con i 29 nomi */
    await pg.click("[data-prova=come][data-k=luca]");
    await pg.getByText("ti diamo il benvenuto in Growup").waitFor();
    const fa4 = new Date(quando.getTime() - 4 * 864e5);
    await pg.fill("input[name=data]", `${fa4.getFullYear()}-${String(fa4.getMonth() + 1).padStart(2, "0")}-${String(fa4.getDate()).padStart(2, "0")}`);
    await pg.check("input[name=privacy]");
    await pg.click("form button.primary");
    await perche(pg);
    const pc = pg.locator(".card.percorso-partenza"); await pc.waitFor();
    check((await pc.locator(".percorso-l li", { hasText:"30 nomi" }).innerText()).includes("29 / 30"), `prova (${etichetta}): Luca con 29 nomi`);
    /* le notifiche sono finte: «Sì, attiva» non chiede niente al telefono e non va a nessun server */
    if(await pg.locator("button[data-act=notifiche-si]").count()){
      await pg.locator("button[data-act=notifiche-si]").first().click();
      await pg.waitForTimeout(500);
      check(await pg.evaluate(() => window.__DB.telefoni.length === 1 && window.__DB.telefoni[0].endpoint === "prova://questo-telefono"), `prova (${etichetta}): le notifiche restano finte`);
    }
    /* Giulia «Due mesi dopo» */
    await pg.click("[data-prova=scegli]"); await pg.locator(".prova-scelta").waitFor();
    await pg.click("[data-prova=come][data-k=giulia]");
    await pg.getByText("ti diamo il benvenuto in Growup").waitFor();
    await pg.click(".prova-barra [data-prova=due-mesi]");
    await pg.getByText("Ciao Giulia").waitFor();
    await pg.locator(".lista-oggi").waitFor(); await tutteOggi(pg);
    const ds = (await pg.locator(".lista-oggi .oggi-riga:has(button[data-act=ds-fatto])").allInnerTexts()).map(x => x.replace(/\s+/g, " "));
    check(ds.length >= 3 && ds.some(r => r.includes("Sara Conti") && r.includes("Incontro con lo sponsor non ancora fissato")) && ds.some(r => r.includes("Non aggiorna"))
      && ds.some(r => /Complimento/i.test(r)), `prova (${etichetta}): «Da seguire oggi» con un nuovo fermo, uno che non aggiorna e un complimento (${ds.join(" | ")})`);
    check(await pg.locator(".lista-oggi .oggi-riga .pill", { hasText:/^(Contatto|Follow-up|Cliente)$/ }).count() >= 1, `prova (${etichetta}): Oggi con le azioni del Seguimi nella lista`);
    await alMese(pg); check(/settimane? di fila|La tua serie/i.test((await pg.locator("#app").innerText()).replace(/\s+/g, " ")), `prova (${etichetta}): in «Il mio mese» la serie`); await alGiorno(pg);
    await pg.locator("button[data-act=vista-gruppo]").first().click();
    check(await pg.locator(".nuovi-partenza", { hasText:"Luca Bassi" }).isVisible() && await pg.locator(".nuovi-partenza", { hasText:"Sara Conti" }).isVisible(),
      `prova (${etichetta}): Luca e Sara tra i nuovi in partenza di Giulia`);
    await pg.click("button[data-act=vista-persone]"); await pg.click("button[data-sez=lista]");
    check(!/senza nome/i.test(await pg.locator("#app").innerText()), `prova (${etichetta}): nella Lista di Giulia niente «senza nome»`);
    check(!fuori.length, `prova (${etichetta}): niente database (${fuori.slice(0, 3).join(", ")})`);
    check(!err.length, `prova (${etichetta}): nessun errore nella pagina (${err.slice(0, 2).join(" | ")})`);
    await c.close();
  }
  /* nessun collegamento al database: la pagina lo vieta (connect-src 'self') e non carica la libreria di Supabase */
  const html = fs.readFileSync(S + "/../prova/index.html", "utf8"), avvio = fs.readFileSync(S + "/../prova/avvio-prova.js", "utf8");
  check(/connect-src 'self'/.test(html) && !/supabase/i.test(html) && /s\.remove\(\)/.test(avvio) && !/config\.js|supabase/i.test(avvio.replace(/\/\*[\s\S]*?\*\//g, "")),
    "prova: la pagina vieta i collegamenti fuori dal sito e non carica né Supabase né config.js");
}

// 97. La tua strategia (novembre 2026), punto 1: il calcolo (strategia e pathToBronze). Linee frontali attive (almeno
//     100 VP di gruppo) nell'ultimo mese chiuso: A nessuna, B una o due, C tre o più. Prossima tappa dalla qualifica
//     dichiarata e dalla mappa; VP di ogni linea rispetto alla soglia della tappa; il Path to Bronze di una persona della
//     downline (VP personali su 100, linee nuove da 100 VP, «linee nuove» dalla data della tabella delle tappe: vuota =
//     tutte); le caselle proposte. Casi: nuovo dopo la partenza (e prima: nuovo), A, B, C, Argento o oltre con più di 3
//     caselle, Argento sceso sotto il 21%, mappa assente. Requisiti dalla tabella delle tappe (si cambiano e il calcolo segue).
{
  const id = n => "97000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString();
  const spMese = (m, k) => { const [y, mm] = m.split("-").map(Number), t = y * 12 + mm - 1 + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; };
  const mesePrima = spMese(meseOra(), -1), treMesiFa = spMese(meseOra(), -3);
  const cod = n => "7970" + String(n).padStart(3, "0");
  const io = (n, nome, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:"R", stato:"attivo", codice_invito:"ST" + n + "XX", codice_amway:cod(n),
    chiave:String(n).padStart(2, "0").repeat(16), privacy_accettata_il:quando(-300), confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-300),
    ultimo_aggiornamento:ora, data_iscrizione:giorno(-700) }, extra));
  const sotto = (n, nome, sponsor, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:id(sponsor), stato:"gestito", gestore_id:id(sponsor),
    codice_invito:"ST" + n + "XX", codice_amway:cod(n), partenza_confermata_il:ora, creato_il:quando(-300), data_iscrizione:giorno(-500) }, extra));
  const linee = l => l.map(([n, vpg]) => ({ codice:cod(n), vpg }));
  const tutti = [];
  const apriCome = async n => { const r = await apri({}, "#chiave=" + String(n).padStart(2, "0").repeat(16)); await r.page.locator(".testata h1").waitFor(); return r; };
  const calcola = (pg, n) => pg.evaluate(n => { const s = GROWUP_TEST.strategia(n); return JSON.parse(JSON.stringify(s)); }, n || null);

  // A: Alba, avviata, nessuna linea attiva il mese scorso (una linea con 50 VP non conta: non fattura abbastanza)
  io(10, "Alba Avvio"); sotto(11, "Aldo Sotto", 10);
  mappa(id(10), 120, 170, { mese:mesePrima, linee:linee([[11, 50]]) }); mappa(id(10), 60, 60, { linee:linee([[11, 0]]) });
  // B: Bea, due linee attive (Lia 300, Leo 150) e una che non fattura abbastanza (Max 40); Lia ha due linee sue
  io(20, "Bea Binario"); sotto(21, "Lia Linea", 20); sotto(22, "Leo Linea", 20); sotto(23, "Max Poco", 20);
  sotto(24, "Nina Nuova", 21, { data_iscrizione:giorno(-30) }); sotto(25, "Olga Vecchia", 21, { data_iscrizione:giorno(-400) });
  sotto(26, "Pino Profondo", 24);
  mappa(id(20), 110, 600, { mese:mesePrima, linee:linee([[21, 300], [22, 150], [23, 40]]) });
  mappa(id(20), 100, 500, { linee:linee([[21, 260], [22, 90], [23, 40]]) });
  mappa(id(21), 80, 260, { linee:linee([[24, 120], [25, 60]]) });
  mappa(id(24), 100, 120, { linee:linee([[26, 20]]) });
  // C: Cora, Bronze Foundation 9% dichiarata, tre linee attive (sotto i 200 VP della Foundation 12%: due)
  io(30, "Cora Tre", { qualifica_iniziale:"foundation_9" }); sotto(31, "Ugo Uno", 30); sotto(32, "Ivo Due", 30); sotto(33, "Ada Tre", 30);
  mappa(id(30), 150, 900, { mese:mesePrima, linee:linee([[31, 250], [32, 180], [33, 120]]) });
  mappa(id(30), 150, 700, { linee:linee([[31, 220], [32, 150], [33, 110]]) });
  // Argento dichiarato
  io(40, "Dora Argento", { qualifica_iniziale:"argento" }); sotto(41, "Ezio Linea", 40);
  mappa(id(40), 200, 3000, { mese:mesePrima, linee:linee([[41, 3000]]) });
  // Argento dalla mappa (tre mesi fa al 21%) e sceso sotto il 21% (il mese scorso al 18%), dichiarata solo una percentuale
  io(50, "Elsa Scesa", { percentuale_iniziale:18 }); sotto(51, "Fabio Linea", 50);
  mappa(id(50), 200, 12000, { mese:treMesiFa, percentuale:21, linee:linee([[51, 12000]]) });
  mappa(id(50), 200, 7500, { mese:mesePrima, percentuale:18, linee:linee([[51, 7300]]) });
  // mappa assente
  io(60, "Furio Senza");
  // nuovo: iscritto 20 giorni fa, entrato il giorno dopo, con il primo ordine nella mappa di questo mese
  io(70, "Gino Nuovo", { data_iscrizione:giorno(-20), privacy_accettata_il:quando(-19), creato_il:quando(-19), conPercorso:true });
  mappa(id(70), 60, 60);
  DB.obiettivi = (DB.obiettivi || []).concat([{ partner_id:id(70), cifra_mese:300, entro:"2027-06-01", perche:"Per la famiglia" }]);
  for(let n = 10; n <= 80; n++) tutti.push(id(n));

  // --- A
  ({ ctx, page } = await apriCome(10));
  let s = await calcola(page);
  check(s.pronta && s.situazione === "A" && s.attive === 0, `strategia A: nessuna linea attiva il mese scorso (${s.situazione}, ${s.attive})`);
  check(s.proposte.length === 3 && s.proposte.every(c => c.tipo === "nuova_linea"), "strategia A: 3 caselle «Nuova linea frontale»");
  check(s.tappa && s.tappa.chiave === "path_to_bronze", "strategia A: la prossima tappa è il Path to Bronze");
  check(JSON.stringify(s.tappe4.map(t => t.stato)) === JSON.stringify(["corso", "da_fare", "da_fare", "da_fare"])
    && s.tappe4.map(t => t.nome).join("|") === "Path to Bronze|Bronze Foundation|Bronze Builder|Argento", "strategia A: le 4 tappe, la prima in corso");
  check(s.chiuso.mese === mesePrima && s.recente.mese === meseOra() && !!s.recente.datiAl, "strategia: mese chiuso = il mese scorso; i VP dalla mappa più recente, con la sua data");
  check(s.linee.length === 1 && s.linee[0].nome === "Aldo Sotto" && s.linee[0].vp === 0 && s.linee[0].soglia === 100 && !s.linee[0].attiva,
    "strategia A: la linea con i VP della mappa di questo mese e la soglia del Path to Bronze (100)");
  check(s.caselle === 3 && s.caselleMax === 3 && !s.argento, "strategia A: 3 caselle, non di più");
  check((await calcola(page, 7)).caselle === 3, "strategia: sotto Argento le caselle restano 3 anche chiedendone di più");
  check(s.modoAdatto === null, "strategia A: nessun «Come vuoi lavorare?»");
  // i requisiti vengono dalla tabella delle tappe: cambiandola, il calcolo segue
  check(await page.evaluate(() => { const t = GROWUP_TEST.st.stages.find(x => x.chiave === "path_to_bronze"), prima = t.vp_linea; t.vp_linea = 250;
    const r = GROWUP_TEST.strategia().linee[0].soglia; t.vp_linea = prima; return r === 250; }), "strategia: la soglia della linea viene dalla tabella delle tappe");
  await ctx.close();

  // --- B
  ({ ctx, page } = await apriCome(20));
  s = await calcola(page);
  check(s.situazione === "B" && s.attive === 2, `strategia B: due linee attive (${s.situazione}, ${s.attive})`);
  check(JSON.stringify(s.proposte) === JSON.stringify([{ tipo:"nuova_linea" }, { tipo:"aiuta", persona_id:id(21), linea_id:id(21) }, { tipo:"profondita", linea_id:id(22) }]),
    "strategia B (metodo CL21): prima la nuova linea frontale che manca; Lia costruisce (fattura e ha una linea nuova da 100 VP) → «Persona che aiuti»; Leo non ha la mappa (non fattura) → «Nuovo in profondità» nella sua linea");
  check(JSON.stringify(s.linee.map(l => [l.nome, l.vp, l.n, l.ok, l.attiva])) === JSON.stringify([["Lia Linea", 260, 1, true, true], ["Leo Linea", 90, 2, false, true], ["Max Poco", 40, 3, false, false]]),
    "strategia B: le linee con i VP di adesso, numerate per VP del mese chiuso, rispetto alla soglia della tappa");
  check(s.linee[1].manca === 10, "strategia B: quanto manca alla soglia della linea");
  let ptb = await page.evaluate(id => GROWUP_TEST.pathToBronze(id), id(21));
  check(ptb.personali === 80 && ptb.vpPersonali === 100 && ptb.fatte === 1 && ptb.richieste === 3 && ptb.linee.length === 2 && ptb.valore === 400 && !ptb.completo,
    `Path to Bronze di Lia: 80 VP personali su 100, 1 linea da 100 VP su 3, vale 400 VP (${JSON.stringify(ptb)})`);
  check(ptb.mese === meseOra() && !!ptb.datiAl, "Path to Bronze: dalla mappa più recente, con la sua data");
  ptb = await page.evaluate(([idL, dal]) => { const t = GROWUP_TEST.st.stages.find(x => x.chiave === "path_to_bronze"); t.linee_nuove_dal = dal;
    const r = GROWUP_TEST.pathToBronze(idL); t.linee_nuove_dal = null; return r; }, [id(21), giorno(-100)]);
  check(ptb.linee.length === 1 && ptb.linee[0].nome === "Nina Nuova" && ptb.fatte === 1,
    "Path to Bronze: con la data nella tabella contano solo le linee iscritte da quel giorno (data di ingresso della mappa)");
  ptb = await page.evaluate(id => GROWUP_TEST.pathToBronze(id), id(24));
  check(ptb.personali === 100 && ptb.fatte === 0 && ptb.linee.length === 1, "Path to Bronze di una persona in profondità (Nina): 100 VP, nessuna linea da 100");
  check(await page.evaluate(id => GROWUP_TEST.lineaDiPersona(id), id(26)) === id(21) && await page.evaluate(id => GROWUP_TEST.lineaDiPersona(id), "R") === null,
    "la linea di una persona della downline (Pino è nella linea di Lia); chi non è sotto: nessuna");
  ptb = await page.evaluate(id => GROWUP_TEST.pathToBronze(id), id(23));
  check(ptb.personali === null && ptb.fatte === 0 && !ptb.completo, "Path to Bronze senza la sua mappa: nessun numero, mai uno zero");
  await ctx.close();

  // --- C
  ({ ctx, page } = await apriCome(30));
  s = await calcola(page);
  check(s.situazione === "C" && s.attive === 3 && s.proposte.length === 0, "strategia C: tre linee attive, nessuna proposta (sceglie il partner)");
  check(s.tappa && s.tappa.chiave === "foundation_12" && s.tappe4[0].stato === "fatta" && s.tappe4[1].stato === "corso",
    "strategia C: punto di partenza dalla qualifica dichiarata (Foundation 9%): prossima tappa Foundation 12%");
  check(s.linee.every(l => l.soglia === 200) && s.linee.filter(l => l.ok).length === 1, "strategia C: VP delle linee rispetto ai 200 VP della tappa");
  check(s.modoAdatto === "profondita", "strategia C (metodo CL21): nessun frontale costruisce → «Adatta ai tuoi numeri» su «Sponsorizza in profondità»");
  // due frontali su tre costruiscono (nuovi iscritti nel loro gruppo negli ultimi 2 mesi) → «Aiuta le persone che hai»
  const conCostruttori = await page.evaluate(([u, i, g]) => { const { st, strategia, proposteModo } = GROWUP_TEST;
    const prima = st.struttura.slice();
    st.struttura.push({ id:"97x1", nome:"Nuovo Di Ugo", sponsor_id:u, stato:"gestito" }, { id:"97x2", nome:"Nuovo Di Ivo", sponsor_id:i, stato:"gestito" });
    st.ingressi.set("97x1", g); st.ingressi.set("97x2", g);
    const riepPrima = st.riep.map(r => Object.assign({}, r));
    const senzaFatt = strategia().modoAdatto;   // nuovi iscritti, ma senza fatturato personale
    for(const r of st.riep) if(r.partner_id === u || r.partner_id === i) Object.assign(r, { vp_personali:50, vp_gruppo:50, da_report:true, linee_report:[] });
    const s = strategia(), r = { modo:s.modoAdatto, aiuta:proposteModo(s, "aiuta").map(c => c.persona_id), prof:proposteModo(s, "profondita").map(c => c.linea_id), senzaFatt };
    st.struttura.length = 0; st.struttura.push(...prima); st.riep.length = 0; st.riep.push(...riepPrima); return r; }, [id(31), id(32), giorno(-20)]);
  check(conCostruttori.modo === "aiuta", "strategia C (metodo CL21): due frontali su tre costruiscono (nuovi iscritti e fatturato personale) → «Aiuta le persone che hai»");
  check(conCostruttori.senzaFatt === "profondita", "strategia C (metodo CL21): nuovi iscritti senza fatturato personale non bastano → «in profondità»");
  check(conCostruttori.aiuta.join() === [id(31), id(32), id(33)].join() && conCostruttori.prof[0] === id(33),
    "strategia C: «Aiuta» parte da chi costruisce, «in profondità» dalla linea di chi non costruisce");
  const modi = await page.evaluate(() => { const s = GROWUP_TEST.strategia(); return Object.fromEntries(["nuove_linee", "aiuta", "profondita", "personalizza"].map(m => [m, GROWUP_TEST.proposteModo(s, m)])); });
  check(modi.nuove_linee.length === 3 && modi.nuove_linee.every(c => c.tipo === "nuova_linea"), "strategia C: «Apri 3 nuove linee frontali»");
  check(modi.aiuta.map(c => c.persona_id).join() === [id(32), id(33), id(31)].join(), "strategia C: «Aiuta le persone che hai», prima le linee sotto la soglia");
  check(modi.profondita.length === 3 && modi.profondita.every(c => c.tipo === "profondita" && c.linea_id), "strategia C: «Sponsorizza in profondità», una casella per linea");
  check(modi.personalizza.length === 3 && modi.personalizza.every(c => c.tipo === null), "strategia C: «Personalizza», caselle vuote");
  await ctx.close();

  // --- Argento dichiarato: da 3 a 20 caselle, niente barra delle tappe
  ({ ctx, page } = await apriCome(40));
  s = await calcola(page, 5);
  check(s.argento && s.caselleMax === 20 && s.caselle === 5 && s.tappa === null && s.tappe4 === null, "strategia Argento: 5 caselle scelte, nessuna tappa né barra");
  check(s.situazione === "B" && s.proposte.length === 5 && s.proposte.slice(0, 4).every(c => c.tipo === "nuova_linea") && s.proposte[4].tipo === "profondita",
    "strategia Argento: il modo lo propone la mappa (B), su tutte le caselle: prima le nuove linee");
  check((await calcola(page, 50)).caselle === 20 && (await calcola(page, 1)).caselle === 3, "strategia Argento: tetto tecnico 20, minimo 3");
  await ctx.close();

  // --- Argento dalla mappa, sceso sotto il 21%: le caselle restano
  ({ ctx, page } = await apriCome(50));
  s = await calcola(page, 4);
  check(s.argento && s.caselle === 4 && s.tappe4 === null, "strategia: Argento in una mappa passata e sceso al 18%: tiene le sue caselle, niente barra");
  check(s.situazione === "B" && s.linee[0].soglia === 100, "strategia Argento sceso: la mappa propone il modo; soglia della linea attiva (100)");
  await ctx.close();

  // --- mappa assente
  ({ ctx, page } = await apriCome(60));
  s = await calcola(page);
  check(s.pronta === false && s.motivo === "mappa" && !s.proposte, "strategia senza mappa: non è pronta («compare quando arriva la mappa»)");
  await ctx.close();

  // --- nuovo: prima della partenza completata è «nuovo», dopo la strategia c'è (situazione A con la mappa di adesso)
  ({ ctx, page } = await apriCome(70));
  s = await calcola(page);
  check(s.nuovo === true, "strategia: il nuovo con il percorso di partenza non finito è segnato come nuovo");
  check(s.pronta && s.situazione === "A" && s.recente.mese === meseOra(), "strategia del nuovo: situazione A con la mappa di questo mese");
  await ctx.close();
  DB.partners.find(p => p.id === id(70)).partenza_completata_il = quando(-1);
  ({ ctx, page } = await apriCome(70));
  s = await calcola(page);
  check(!s.nuovo && s.pronta && s.situazione === "A" && s.proposte.length === 3 && s.tappa.chiave === "path_to_bronze",
    "strategia: nuovo dopo la partenza, 3 caselle «Nuova linea frontale» verso il Path to Bronze");
  await ctx.close();
  check(!errori.length, "strategia, calcolo: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => !tutti.includes(p.id));
  DB.numeri = DB.numeri.filter(x => !tutti.includes(x.partner_id));
  DB.obiettivi = DB.obiettivi.filter(o => !tutti.includes(o.partner_id));
}

// 98. La tua strategia, punto 2: la card in cima a Io e la schermata intera. B (due persone che aiuti e una nuova linea
//     tratteggiata, con «Lista ›» pesca solo sulla prima), titolo «Fai il tuo Path to Bronze» per chi ha dichiarato meno di
//     Bronze Foundation; i pallini delle linee nuove e la riga dei 400 VP; la barra delle 4 tappe; le linee (dal 20
//     novembre 2026 tutte quelle che fatturano, sezione 103), con la data della mappa; con «Vedi tutto ›» si apre a schermo intero (Indietro la chiude); «Cambia» e le
//     caselle ricordate. C: «Come vuoi lavorare?» con quattro scelte dello stesso peso, «Adatta ai tuoi numeri» su una e
//     nessuna preselezionata; i titoli secondo le caselle. Argento: niente barra, 5 caselle, in Io le prime 3 e «altre 2».
//     Senza mappa; il nuovo: niente card durante il percorso, «Ecco la tua strategia» nella festa, poi la card.
//     Niente a capo a 360 px (pulsanti, etichette, tappe), anteprime in chiaro e scuro.
{
  const id = n => "98000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString();
  const spMese = (m, k) => { const [y, mm] = m.split("-").map(Number), t = y * 12 + mm - 1 + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; };
  const mesePrima = spMese(meseOra(), -1);
  const cod = n => "7980" + String(n).padStart(3, "0");
  const io = (n, nome, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:"R", stato:"attivo", codice_invito:"SU" + n + "XX", codice_amway:cod(n),
    chiave:String(n).padStart(2, "0").repeat(16), privacy_accettata_il:quando(-300), confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-300),
    ultimo_aggiornamento:ora, data_iscrizione:giorno(-700) }, extra));
  const sotto = (n, nome, sponsor, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:id(sponsor), stato:"gestito", gestore_id:id(sponsor),
    codice_invito:"SU" + n + "XX", codice_amway:cod(n), partenza_confermata_il:ora, creato_il:quando(-300), data_iscrizione:giorno(-500) }, extra));
  const linee = l => l.map(([n, vpg]) => ({ codice:cod(n), vpg }));
  const tutti = []; for(let n = 10; n <= 80; n++) tutti.push(id(n));
  io(20, "Bea Binario"); sotto(21, "Lia Linea", 20); sotto(22, "Leo Linea", 20); sotto(23, "Max Poco", 20);
  sotto(24, "Nina Nuova", 21, { data_iscrizione:giorno(-30) }); sotto(25, "Olga Vecchia", 21, { data_iscrizione:giorno(-400) });
  mappa(id(20), 110, 600, { mese:mesePrima, linee:linee([[21, 300], [22, 150], [23, 40]]) });
  mappa(id(20), 100, 500, { linee:linee([[21, 260], [22, 90], [23, 40]]) });
  mappa(id(21), 80, 260, { linee:linee([[24, 120], [25, 60]]) });
  mappa(id(22), 100, 90, { linee:[] });
  io(30, "Cora Tre", { qualifica_iniziale:"foundation_9" }); sotto(31, "Ugo Uno", 30); sotto(32, "Ivo Due", 30); sotto(33, "Ada Tre", 30); sotto(34, "Zeno Quattro", 30);
  mappa(id(30), 150, 900, { mese:mesePrima, linee:linee([[31, 250], [32, 180], [33, 120], [34, 30]]) });
  mappa(id(30), 150, 700, { linee:linee([[31, 220], [32, 150], [33, 110], [34, 20]]) });
  io(40, "Dora Argento", { qualifica_iniziale:"argento" }); sotto(41, "Ezio Linea", 40);
  mappa(id(40), 200, 3000, { mese:mesePrima, linee:linee([[41, 3000]]) }); mappa(id(40), 200, 2500, { linee:linee([[41, 2300]]) });
  io(60, "Furio Senza");
  io(70, "Gino Nuovo", { data_iscrizione:giorno(-20), privacy_accettata_il:quando(-19), creato_il:quando(-19), conPercorso:true, incontro_sponsor:giorno(-15) });
  DB.obiettivi = (DB.obiettivi || []).concat([{ partner_id:id(70), cifra_mese:300, entro:"2027-06-01", perche:"Per la famiglia" }]);
  mappa(id(70), 60, 60);
  DB.persone = (DB.persone || []).concat(Array.from({ length:30 }, (_, i) => ({ id:"98p" + i, proprietario:id(70), nome:"Nome Prova " + i, esito:null, creato_il:quando(-18) })));
  DB.passi = (DB.passi || []).concat([{ id:"98s1", persona_id:"98p1", proprietario:id(70), tipo:"piano", data:giorno(-5) }, { id:"98s2", persona_id:"98p2", proprietario:id(70), tipo:"cliente", data:giorno(-4) }]);
  DB.activities = (DB.activities || []).concat([{ id:"98a1", partner_id:id(70), tipo:"piano", quantita:1, data:giorno(-5) }, { id:"98a2", partner_id:id(70), tipo:"cliente", quantita:1, data:giorno(-4) }]);

  const apriCome = async (n, opz, inOggi) => { const r = await apri(Object.assign({ viewport:{ width:360, height:780 } }, opz || {}), "#chiave=" + String(n).padStart(2, "0").repeat(16));
    await r.page.locator(".testata h1").waitFor(); if(!inOggi) await alObiettivo(r.page); return r; };
  /* niente a capo a 360 px: pulsanti, etichette, pill, tappe, tipi di casella, VP delle linee */
  const aCapo = pg => pg.evaluate(() => {
    const out = [];
    for(const e of document.querySelectorAll(".strategia button:not(.modo):not(:has(.linea-pct)), .strategia-intera button:not(.modo):not(:has(.linea-pct)), .linea-pct, .strategia .pill, .strategia-intera .pill, .t4>span, .casella-tipo, .linea-vp, .ptb-vp, .strategia .eyebrow, .strategia-intera .eyebrow, .tappe4-ora")){
      const r = e.getBoundingClientRect(); if(!r.width) continue;
      const lh = parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.5;
      if(r.height > lh * 1.6 && e.tagName !== "BUTTON" || (e.tagName === "BUTTON" && e.getClientRects().length && [...(() => { const g = document.createRange(); g.selectNodeContents(e); return g.getClientRects(); })()].filter(x => x.width > 1).map(x => Math.round(x.top)).filter((t, i, a) => a.indexOf(t) === i).length > 1))
        out.push(e.className + ": «" + e.textContent.replace(/\s+/g, " ").trim().slice(0, 40) + "»");
    }
    if(document.documentElement.scrollWidth > 360) out.push("la pagina scorre di lato");
    return out; });

  // --- B: Bea
  ({ ctx, page } = await apriCome(20));
  const card = page.locator("#app .card.strategia");
  await card.waitFor();
  check(await page.evaluate(() => { const s = document.querySelector("#app .card.strategia"); return !!s && /modello-duplicare/.test(s.nextElementSibling.className); }),
    "strategia: la card nella scheda Obiettivo, subito prima di «Il modello da duplicare»");
  check(await card.locator(".strategia-titolo").textContent() === "Fai il tuo Path to Bronze", "strategia: titolo «Fai il tuo Path to Bronze» (nessuna qualifica dichiarata)");
  check(await card.locator(".tappe4 .t4").count() === 4 && await card.locator(".t4.corso").getAttribute("aria-label") === "Path to Bronze: in corso"
    && (await card.locator(".t4.corso>span").textContent()).startsWith("● "), "strategia: la barra delle 4 tappe, quella in corso con ● (anche senza colore)");
  check(await card.locator(".casella").count() === 3, "strategia B: tre caselle");
  const lia = card.locator(".casella.c-aiuta").first();
  check(/Persona che aiuti · linea 1/.test(await lia.locator(".casella-tipo").textContent()) && await lia.locator(".casella-nome").textContent() === "Lia Linea",
    "Persona che aiuti: nome e linea");
  check((await lia.locator(".ptb-vp").textContent()).replace(/\s+/g, " ").trim() === "80 / 100 VP personali", "Persona che aiuti: VP personali su 100");
  check(await lia.locator(".pallini").getAttribute("aria-label") === "Linee nuove da 100 VP: 1 su 3" && await lia.locator(".pallini i.si").count() === 1
    && await lia.locator(".pallini i.si").textContent() === "✓", "Persona che aiuti: tre pallini, uno pieno con ✓");
  check(await lia.getByText("Il suo Path to Bronze vale almeno 400 VP nella tua linea 1").count() === 1, "Persona che aiuti: la riga dei 400 VP");
  check(/^VP: mappa (del|dell'|del 1°) /.test((await lia.locator(".casella-mappa").textContent()).trim()), "Persona che aiuti: accanto ai VP la data della mappa");
  const nuova = card.locator(".casella.c-nuova");
  check(await nuova.count() === 1 && await nuova.locator(".casella-nome").textContent() === "da trovare" && await nuova.locator("button.primary").count() === 1,
    "Nuova linea frontale: tratteggiata, «da trovare», «Lista ›» pesca (azione principale)");
  check(await card.locator("button.primary").count() === 1, "strategia: una sola azione pesca nella card");
  check(await card.locator(".linee-strategia li").count() === 3 && /Linea 1 · Lia Linea/.test(await card.locator(".linee-strategia li").first().textContent())
    && (await card.locator(".linee-strategia li.ok .segno-ok").count()) === 1, "strategia: le linee con i VP rispetto alla tappa, ✓ solo dove la soglia c'è");
  check(/^VP: mappa /.test((await card.locator(".linee-mappa").textContent()).trim()), "strategia: la data della mappa delle linee");
  check(!/€|euro|arrivi|previst/i.test(await card.textContent()), "strategia: nessuna cifra in euro, nessuna proiezione");
  check(!(await aCapo(page)).length, "strategia B a 360 px: niente a capo (" + (await aCapo(page)).join("; ") + ")");
  await page.screenshot({ path:S + "/e2e/98-strategia-b-light.png", fullPage:false });
  await page.emulateMedia({ colorScheme:"dark" }); await page.waitForTimeout(100);
  await page.screenshot({ path:S + "/e2e/98-strategia-b-dark.png", fullPage:false });
  await page.emulateMedia({ colorScheme:"light" });
  // la schermata intera: con «Vedi tutto ›»
  // toccando il titolo (il resto della card) non si apre niente; la schermata intera solo con «Vedi tutto ›»
  await card.locator(".strategia-titolo").click(); await page.waitForTimeout(300);
  check(!(await page.locator(".sheet .strategia-intera").count()), "toccando il titolo della card non si apre niente (solo «Vedi tutto ›»)");
  await card.locator("button[data-act=strategia-apri]").click();
  await page.locator(".sheet .strategia-intera").waitFor();
  check(await page.evaluate(() => { const b = document.querySelector(".sheet .sheet-box").getBoundingClientRect(); return b.height >= innerHeight - 2 && b.top <= 1; }),
    "strategia: la schermata intera occupa tutto lo schermo");
  check(await page.locator(".sheet .casella").count() === 3 && await page.locator(".sheet .linee-strategia li").count() === 3, "schermata intera: tutte le caselle e tutte le linee");
  check(!(await aCapo(page)).length, "schermata intera a 360 px: niente a capo (" + (await aCapo(page)).join("; ") + ")");
  await page.screenshot({ path:S + "/e2e/98-strategia-intera-light.png" });
  await page.goBack(); await page.waitForTimeout(300);
  check(!(await page.locator(".sheet .strategia-intera").count()) && await page.locator("#app .card.strategia").count() === 1, "Indietro chiude la schermata intera e resta nella scheda Obiettivo");
  // «Cambia»: la terza casella diventa «Nuovo in profondità» per la linea 2; si ricorda riaprendo
  await card.locator("button[data-act=strategia-cambia]").click();
  await page.locator(".sheet form[data-form=strategia]").waitFor();
  const caselleF = page.locator(".sheet fieldset.casella-scelta");
  check(await caselleF.count() === 3, "Cambia: tre caselle da scegliere");
  check(!(await page.locator(".sheet .quante-caselle").count()), "Cambia sotto Argento: il numero di caselle non si sceglie");
  // prima la linea, poi chi aiuti: solo le persone di quella linea (Stefano, 19 novembre)
  check(JSON.stringify(await caselleF.nth(0).locator("select.sel-linea option").allInnerTexts())
      === JSON.stringify(["Da scegliere", "Nuova linea frontale · da trovare", "Linea 1 · Lia Linea", "Linea 2 · Leo Linea", "Linea 3 · Max Poco"])
    && !(await caselleF.nth(0).locator("select.sel-chi").count()), "Cambia: prima si sceglie la linea (la nuova linea frontale non chiede chi)");
  const chiLia = (await caselleF.nth(1).locator("select.sel-chi option").allInnerTexts()).map(t => t.split(" · ")[0]);
  check(await caselleF.nth(1).locator("select.sel-linea").inputValue() === id(21)
    && JSON.stringify(chiLia) === JSON.stringify(["Lia Linea", "Nina Nuova", "Olga Vecchia", "Nuovo in profondità"]),
    "Cambia: in «Chi aiuti» solo le persone della linea di Lia (chi la apre per primo), più «Nuovo in profondità» (" + chiLia.join(", ") + ")");
  await caselleF.nth(0).locator("select.sel-linea").selectOption(id(22));
  await page.waitForTimeout(150);
  const chiLeo = (await caselleF.nth(0).locator("select.sel-chi option").allInnerTexts()).map(t => t.split(" · ")[0]);
  check(JSON.stringify(chiLeo) === JSON.stringify(["Leo Linea", "Nuovo in profondità"]) && await caselleF.nth(0).locator("select.sel-chi").inputValue() === "prof",
    "Cambia: cambiando linea, «Chi aiuti» ha solo le persone della nuova linea; Leo non costruisce → parte da «Nuovo in profondità»");
  await caselleF.nth(0).locator("select.sel-linea").selectOption("nuova");
  await page.waitForTimeout(150);
  await caselleF.nth(2).locator("select.sel-linea").selectOption(id(22));
  await page.waitForTimeout(150);
  await caselleF.nth(2).locator("select.sel-chi").selectOption("prof");
  await page.screenshot({ path:S + "/e2e/98-strategia-cambia-light.png" });
  await page.click(".sheet form[data-form=strategia] button.primary");
  await page.locator(".sheet form[data-form=strategia]").waitFor({ state:"detached" });
  await page.click(".sheet [data-act=chiudi]");
  const prof = page.locator("#app .card.strategia .casella.c-profondita");
  check(await prof.count() === 1 && await prof.locator(".casella-nome").textContent() === "da trovare" && (await prof.locator(".grow>.small").textContent()) === "per la linea 2 (Leo Linea)",
    "Nuovo in profondità: tratteggiata, «da trovare · per la linea 2 (Leo Linea)»");
  check(await page.locator("#app .card.strategia .strategia-titolo").textContent() === "Fai il tuo Path to Bronze", "titolo: resta «Fai il tuo Path to Bronze» (qualifica sotto Foundation)");
  await riapri(page); await page.locator(".testata h1").waitFor(); await alObiettivo(page); await page.locator("#app .card.strategia").waitFor();
  check(await page.locator("#app .card.strategia .casella.c-profondita").count() === 1, "Cambia: le caselle scelte restano riaprendo");
  // «Lista ›» apre la Lista
  await page.locator("#app .card.strategia .casella.c-profondita button[data-act=strategia-lista]").click();
  check(await page.locator(".testata h1").textContent() === "Persone" && await page.locator("button[data-sez=lista][aria-selected=true], button[data-sez=lista].on").count() >= 1, "«Lista ›» apre la Lista");
  await ctx.close();

  // --- C: Cora (Foundation 9% dichiarata), quattro linee di cui tre attive
  ({ ctx, page } = await apriCome(30));
  const c = page.locator("#app .card.strategia");
  await c.waitFor();
  check(await c.locator(".strategia-titolo").textContent() === "Come vuoi lavorare?", "strategia C: il primo stato è «Come vuoi lavorare?»");
  const modi = c.locator("button.modo");
  check(await modi.count() === 4 && JSON.stringify(await modi.evaluateAll(l => l.map(b => b.textContent.replace(/\s+/g, " ").replace("Adatta ai tuoi numeri", "").trim())))
    === JSON.stringify(["Apri 3 nuove linee frontali", "Aiuta le persone che hai", "Sponsorizza in profondità", "Personalizza · ogni casella a mano"]), "strategia C: le quattro scelte");
  const pesi = await modi.evaluateAll(l => l.map(b => { const s = getComputedStyle(b); return [s.backgroundColor, s.borderColor, s.fontWeight, Math.round(b.getBoundingClientRect().width)].join(); }));
  check(new Set(pesi).size === 1 && !(await c.locator("button.modo.primary, button.modo[aria-pressed=true]").count()), "strategia C: le quattro scelte hanno lo stesso peso, nessuna preselezionata");
  check(await c.locator(".adatta").count() === 1 && /Sponsorizza in profondità/.test(await c.locator("button.modo:has(.adatta)").textContent()),
    "strategia C: «Adatta ai tuoi numeri» su una sola scelta (metodo CL21: nessun frontale costruisce → in profondità)");
  check(!(await aCapo(page)).length, "strategia C a 360 px: niente a capo (" + (await aCapo(page)).join("; ") + ")");
  await page.screenshot({ path:S + "/e2e/98-strategia-c-light.png" });
  await page.emulateMedia({ colorScheme:"dark" }); await page.waitForTimeout(100);
  await page.screenshot({ path:S + "/e2e/98-strategia-c-dark.png" });
  await page.emulateMedia({ colorScheme:"light" });
  await c.locator("button.modo[data-modo=nuove_linee]").click();
  await page.waitForTimeout(200);
  check(await c.locator(".strategia-titolo").textContent() === "Apri nuove linee frontali" && await c.locator(".casella.c-nuova").count() === 3, "titolo: «Apri nuove linee frontali»");
  check(await c.locator(".linee-strategia li").count() === 4 && !(await c.locator(".linee-strategia .linee-senza").count()),
    "strategia: tutte le linee frontali che fatturano (4, anche oltre 3), nessuna «senza fatturato» (20 novembre 2026)");
  await c.locator("button[data-act=strategia-cambia]").click();
  await page.locator(".sheet button.modo[data-modo=aiuta]").click();
  await page.click(".sheet form[data-form=strategia] button.primary");
  await page.locator(".sheet form[data-form=strategia]").waitFor({ state:"detached" });
  check(await page.locator(".sheet .strategia-titolo").textContent() === "Aiuta le tue persone a fare il Path to Bronze", "titolo: «Aiuta le tue persone a fare il Path to Bronze»");
  await page.click(".sheet button[data-act=strategia-cambia]");
  await page.locator(".sheet fieldset.casella-scelta").nth(2).locator("select.sel-linea").selectOption("nuova");
  await page.waitForTimeout(150);
  await page.click(".sheet form[data-form=strategia] button.primary");
  await page.locator(".sheet form[data-form=strategia]").waitFor({ state:"detached" });
  check(await page.locator(".sheet .strategia-titolo").textContent() === "La tua strategia · ibrida", "titolo: «La tua strategia · ibrida»");
  await page.click(".sheet button[data-act=strategia-cambia]");
  await page.click(".sheet button[data-act=strategia-proposta]");
  await page.click(".sheet [data-act=chiudi]");
  check(await page.locator("#app .card.strategia .strategia-titolo").textContent() === "Come vuoi lavorare?", "«Torna alla proposta della mappa»: di nuovo «Come vuoi lavorare?»");
  await ctx.close();

  // --- Argento: niente barra, 5 caselle
  ({ ctx, page } = await apriCome(40));
  await page.locator(".testata h1").waitFor(); await alObiettivo(page); await page.locator("#app .card.strategia").waitFor();
  check(!(await page.locator("#app .card.strategia .tappe4").count()), "strategia Argento: niente barra delle tappe");
  await page.click("#app .card.strategia button[data-act=strategia-cambia]");
  check(await page.locator(".sheet .quante-caselle").count() === 1, "Cambia da Argento: si sceglie quante caselle");
  // una casella cambiata a mano resta dov'è anche premendo «+» (le altre non cambiano)
  const linee98 = () => page.locator(".sheet fieldset.casella-scelta select.sel-linea").evaluateAll(l => l.map(x => x.value));
  const prima98 = await linee98();
  await page.locator(".sheet fieldset.casella-scelta").nth(2).locator("select.sel-linea").selectOption("");
  await page.waitForTimeout(150);
  await page.click(".sheet button[data-act=strategia-piu]"); await page.click(".sheet button[data-act=strategia-piu]");
  const dopo98 = await linee98();
  check(dopo98.length === 5 && dopo98[0] === prima98[0] && dopo98[1] === prima98[1] && dopo98[2] === "",
    "Cambia: premendo «+» le caselle già scelte restano come sono (" + prima98.join(",") + " → " + dopo98.join(",") + ")");
  check(await page.locator(".sheet fieldset.casella-scelta").count() === 5, "Cambia da Argento: 5 caselle");
  await page.click(".sheet form[data-form=strategia] button.primary");
  await page.locator(".sheet form[data-form=strategia]").waitFor({ state:"detached" });
  check(await page.locator(".sheet .casella").count() === 5, "schermata intera: tutte e 5 le caselle");
  await page.click(".sheet [data-act=chiudi]");
  check(await page.locator("#app .card.strategia .casella").count() === 3 && (await page.locator("#app .card.strategia .altre-caselle").textContent()).trim() === "altre 2",
    "strategia Argento in Io: le prime 3 e «altre 2»");
  check(!(await aCapo(page)).length, "strategia Argento a 360 px: niente a capo (" + (await aCapo(page)).join("; ") + ")");
  await page.screenshot({ path:S + "/e2e/98-strategia-argento-light.png" });
  await ctx.close();

  // --- senza mappa
  ({ ctx, page } = await apriCome(60));
  await page.locator(".testata h1").waitFor(); await alObiettivo(page); await page.locator("#app .card.strategia").waitFor();
  check((await page.locator("#app .card.strategia").textContent()).includes("La tua strategia compare quando arriva la mappa."), "strategia senza mappa: «compare quando arriva la mappa»");
  await ctx.close();

  // --- il nuovo: festa della partenza con «Ecco la tua strategia», poi la card
  DB.traguardiAperti = true;
  ({ ctx, page } = await apriCome(70, null, true));
  await page.locator(".festa").first().waitFor();
  check(!(await page.locator("#app .card.strategia").count()), "nuovo: nella festa nessuna card in Oggi");
  const festa = page.locator(".festa .strategia-festa");
  check(await festa.count() === 1 && (await festa.textContent()).includes("Ecco la tua strategia") && await festa.locator("li").count() === 3,
    "festa della partenza: «Ecco la tua strategia» con le tre caselle");
  await page.screenshot({ path:S + "/e2e/98-festa-strategia-light.png" });
  await page.click(".festa [data-act=festa-fine]"); await alObiettivo(page);
  await page.locator(".testata h1").waitFor(); await alObiettivo(page); await page.locator("#app .card.strategia").waitFor();
  check(await page.locator("#app .card.strategia .casella.c-nuova").count() === 3, "nuovo dopo la partenza: la card con 3 «Nuova linea frontale»");
  await ctx.close();
  DB.traguardiAperti = false;
  // il nuovo prima della partenza completata: tutto come prima, nessuna card
  const g = DB.partners.find(p => p.id === id(70)); g.partenza_completata_il = null; g.incontro_sponsor = null;
  ({ ctx, page } = await apriCome(70, null, true));
  await page.waitForTimeout(300);
  check(!(await page.locator("#app .card.strategia").count()) && await page.locator(".percorso-partenza").count() === 1, "nuovo nel percorso: nessuna card, tutto come prima");
  await ctx.close();
  check(!errori.length, "strategia, card: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => !tutti.includes(p.id));
  DB.numeri = DB.numeri.filter(x => !tutti.includes(x.partner_id));
  DB.obiettivi = DB.obiettivi.filter(o => !tutti.includes(o.partner_id));
  DB.persone = DB.persone.filter(p => p.proprietario !== id(70));
}
// 99. La tua strategia, punto 3: le caselle nel database (067). «Cambia» salva nella tabella (si ritrovano su un altro
//     telefono); senza la tabella si salva sul telefono e, quando la tabella c'è, la scelta passa nel database una volta;
//     i limiti (3 caselle sotto Argento, la persona solo nella downline, la linea solo frontale) anche nell'API; i
//     suggerimenti per «Persona che aiuti» (ha fatturato, nuovi iscritti, invitato da te); «Hai invitato Luca: vuoi
//     aiutare Luca a fare il Path to Bronze?» con «Sì, in una casella» e «Non ora»; una casella «da trovare» diventa
//     «Persona che aiuti» quando la persona invitata compare nella mappa. La persona scelta non riceve avvisi.
{
  const id = n => "99000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString();
  const spMese = (m, k) => { const [y, mm] = m.split("-").map(Number), t = y * 12 + mm - 1 + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; };
  const mesePrima = spMese(meseOra(), -1);
  const cod = n => "7990" + String(n).padStart(3, "0");
  const io = (n, nome, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:"R", stato:"attivo", codice_invito:"SV" + n + "XX", codice_amway:cod(n),
    chiave:String(n).padStart(2, "0").repeat(16), privacy_accettata_il:quando(-300), confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-300),
    ultimo_aggiornamento:ora, data_iscrizione:giorno(-700) }, extra));
  const sotto = (n, nome, sponsor, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:id(sponsor), stato:"gestito", gestore_id:id(sponsor),
    codice_invito:"SV" + n + "XX", codice_amway:cod(n), partenza_confermata_il:ora, creato_il:quando(-300), data_iscrizione:giorno(-500) }, extra));
  const linee = l => l.map(([n, vpg]) => ({ codice:cod(n), vpg }));
  const tutti = []; for(let n = 10; n <= 80; n++) tutti.push(id(n));
  io(20, "Bea Binario"); sotto(21, "Lia Linea", 20); sotto(22, "Leo Linea", 20); sotto(23, "Max Poco", 20);
  sotto(24, "Nina Nuova", 21, { data_iscrizione:giorno(-30) });
  // Luca: invitato da Bea più di due mesi fa (prima della strategia), usa l'app, già nella mappa (in prima linea)
  DB.partners.push({ id:id(25), nome:"Luca Invitato", sponsor_id:id(20), stato:"attivo", codice_invito:"SV25XX", codice_amway:cod(25), invitato_da:id(20),
    invitato_il:quando(-70), privacy_accettata_il:quando(-70), creato_il:quando(-70), confermato_il:ora, partenza_confermata_il:ora, data_iscrizione:giorno(-72) });
  mappa(id(20), 110, 600, { mese:mesePrima, linee:linee([[21, 300], [22, 150], [23, 40]]) });
  mappa(id(20), 100, 500, { linee:linee([[21, 260], [22, 90], [23, 40], [25, 20]]) });
  mappa(id(21), 80, 260, { linee:linee([[24, 120]]) });
  mappa(id(22), 100, 90);
  mappa(id(25), 20, 20);
  // Cora (Foundation 9%): ha scelto 3 «Nuova linea frontale» 10 giorni fa; poi ha invitato Tina, che ora è nella mappa
  io(30, "Cora Tre", { qualifica_iniziale:"foundation_9" }); sotto(31, "Ugo Uno", 30); sotto(32, "Ivo Due", 30); sotto(33, "Ada Tre", 30);
  DB.partners.push({ id:id(34), nome:"Tina Arrivata", sponsor_id:id(30), stato:"attivo", codice_invito:"SV34XX", codice_amway:cod(34), invitato_da:id(30),
    invitato_il:quando(-4), privacy_accettata_il:quando(-4), creato_il:quando(-4), confermato_il:ora, partenza_confermata_il:ora, data_iscrizione:giorno(-5) });
  DB.partners.push({ id:id(35), nome:"Vito Vecchio", sponsor_id:id(30), stato:"attivo", codice_invito:"SV35XX", codice_amway:cod(35), invitato_da:id(30),
    invitato_il:quando(-200), privacy_accettata_il:quando(-200), creato_il:quando(-200), confermato_il:ora, partenza_confermata_il:ora, data_iscrizione:giorno(-201) });
  mappa(id(30), 150, 900, { mese:mesePrima, linee:linee([[31, 250], [32, 180], [33, 120]]) });
  mappa(id(30), 150, 700, { linee:linee([[31, 220], [32, 150], [33, 110], [34, 30], [35, 0]]) });
  DB.caselle = (DB.caselle || []).concat([1, 2, 3].map(i => ({ partner_id:id(30), posizione:i, tipo:"nuova_linea", persona_id:null, linea_id:null, creato_il:quando(-10) })));
  const eventiPrima = (DB.notificheEventi || []).length;

  const apriCome = async (n, opz) => { const r = await apri(Object.assign({ viewport:{ width:360, height:780 } }, opz || {}), "#chiave=" + String(n).padStart(2, "0").repeat(16));
    await r.page.locator(".testata h1").waitFor(); await alObiettivo(r.page); return r; };

  // --- Bea: «Cambia» salva nel database; su un altro telefono le caselle ci sono
  ({ ctx, page } = await apriCome(20));
  const card = page.locator("#app .card.strategia");
  await card.waitFor();
  const prompt = card.locator(".invitato-aiuta");
  check(await prompt.count() === 1 && (await prompt.textContent()).replace(/\s+/g, " ").includes("Hai invitato Luca: vuoi aiutare Luca a fare il Path to Bronze?"),
    "invitati: «Hai invitato Luca: vuoi aiutare Luca a fare il Path to Bronze?» (forma neutra)");
  const sugg = await page.evaluate(() => GROWUP_TEST.suggerimentiAiuta([]).map(x => x.p.nome + ":" + x.perche));
  check(sugg.includes("Luca Invitato:invitato da te") && sugg.includes("Lia Linea:nuovi iscritti") && sugg.includes("Leo Linea:ha fatturato") && !sugg.some(x => x.startsWith("Nina")),
    `suggerimenti: invitato da te, nuovi iscritti, ha fatturato (${sugg.join(", ")})`);
  await prompt.locator("button[data-act=strategia-invitato-si]").click();
  await page.locator(".sheet form[data-form=strategia]").waitFor();
  check(await page.locator(".sheet fieldset.casella-scelta").nth(0).locator("select.sel-linea").inputValue() === id(25)
    && await page.locator(".sheet fieldset.casella-scelta").nth(0).locator("select.sel-chi").inputValue() === id(25), "«Sì, in una casella»: Luca va nella casella da trovare (la nuova linea frontale)");
  check((await page.locator(".sheet fieldset.casella-scelta").nth(1).locator("select.sel-chi option").allInnerTexts())[0] === "Lia Linea · nuovi iscritti",
    "Cambia: chi apre la linea per primo, con il motivo del suggerimento (Lia: nuovi iscritti)");
  await page.click(".sheet form[data-form=strategia] button.primary");
  await page.locator(".sheet form[data-form=strategia]").waitFor({ state:"detached" });
  await sync(page);
  const righe = DB.caselle.filter(x => x.partner_id === id(20)).sort((a, b) => a.posizione - b.posizione);
  check(righe.length === 3 && righe[0].tipo === "aiuta" && righe[0].persona_id === id(25) && righe[1].persona_id === id(21) && righe[2].tipo === "profondita",
    "067: le caselle sono nel database (tabella strategia_caselle)");
  check(!(await page.evaluate(() => Object.keys(localStorage).filter(k => k.includes("growup-team.strategia.")).length)), "067: con il database niente caselle sul telefono");
  check(!(await page.locator(".sheet .invitato-aiuta").count()), "invitati: Luca è in una casella, la domanda non c'è più");
  // l'API rifiuta quello che il database rifiuta
  check(await page.evaluate(async () => { try{ await GROWUP_API.salvaCaselle([{ posizione:4, tipo:"libera" }]); return false; }catch(e){ return true; } }), "067 (API): sotto Argento non più di 3 caselle");
  check(await page.evaluate(async id => { try{ await GROWUP_API.salvaCaselle([{ posizione:1, tipo:"aiuta", persona_id:id }]); return false; }catch(e){ return true; } }, id(31)),
    "067 (API): «Persona che aiuti» solo nella propria downline");
  check(await page.evaluate(async id => { try{ await GROWUP_API.salvaCaselle([{ posizione:1, tipo:"profondita", linea_id:id }]); return false; }catch(e){ return true; } }, id(24)),
    "067 (API): «Nuovo in profondità» solo per una propria linea frontale");
  await ctx.close();
  ({ ctx, page } = await apriCome(20));   // un altro telefono (memoria vuota)
  await page.locator(".testata h1").waitFor(); await alObiettivo(page); await page.locator("#app .card.strategia").waitFor();
  check(await page.locator("#app .card.strategia .casella.c-aiuta").count() === 2 && await page.locator("#app .card.strategia .casella.c-profondita").count() === 1,
    "067: su un altro telefono le caselle scelte ci sono");
  check(!(await page.locator("#app .card.strategia .invitato-aiuta").count()), "invitati: nessuna domanda per chi è già in una casella");
  await ctx.close();
  check((DB.notificheEventi || []).length === eventiPrima, "067: la persona scelta non riceve avvisi");

  // --- senza la tabella: si salva sul telefono; quando la tabella c'è, la scelta passa nel database
  DB.caselle = DB.caselle.filter(x => x.partner_id !== id(20)); DB.senzaCaselle = true;
  ({ ctx, page } = await apriCome(20));
  await page.locator(".testata h1").waitFor(); await alObiettivo(page); await page.locator("#app .card.strategia").waitFor();
  await page.click("#app .card.strategia button[data-act=strategia-cambia]");
  await page.locator(".sheet fieldset.casella-scelta").nth(2).locator("select.sel-linea").selectOption("nuova");
  await page.waitForTimeout(150);
  await page.locator(".sheet fieldset.casella-scelta").nth(1).locator("select.sel-linea").selectOption(id(22));
  await page.waitForTimeout(150);
  await page.locator(".sheet fieldset.casella-scelta").nth(1).locator("select.sel-chi").selectOption("prof");
  await page.click(".sheet form[data-form=strategia] button.primary");
  await page.locator(".sheet form[data-form=strategia]").waitFor({ state:"detached" });
  check(await page.evaluate(() => Object.keys(localStorage).some(k => k.includes("growup-team.strategia."))), "senza la tabella: le caselle restano sul telefono");
  await page.evaluate(() => { window.__DB.senzaCaselle = false; });
  await riapri(page); await page.locator(".testata h1").waitFor(); await alObiettivo(page); await page.locator("#app .card.strategia").waitFor();
  await sync(page);
  check(DB.caselle.filter(x => x.partner_id === id(20)).length === 3 && DB.caselle.some(x => x.partner_id === id(20) && x.tipo === "profondita" && x.linea_id === id(22)),
    "con la tabella: la scelta del telefono passa nel database");
  check(!(await page.evaluate(() => Object.keys(localStorage).some(k => k.includes("growup-team.strategia.")))), "con la tabella: il telefono non la tiene più");
  // «Non ora»
  await page.locator("#app .card.strategia .invitato-aiuta button[data-act=strategia-invitato-no]").click();
  check(!(await page.locator("#app .card.strategia .invitato-aiuta").count()), "invitati: «Non ora» toglie la domanda");
  await ctx.close();
  delete DB.senzaCaselle;

  // --- Cora: Tina, invitata dopo la scelta, è nella mappa → la casella diventa «Persona che aiuti» (Vito, di 200 giorni fa, no)
  ({ ctx, page } = await apriCome(30));
  await page.locator(".testata h1").waitFor(); await alObiettivo(page); await page.locator("#app .card.strategia").waitFor();
  await page.waitForTimeout(300);
  const aiuta = page.locator("#app .card.strategia .casella.c-aiuta");
  check(await aiuta.count() === 1 && await aiuta.locator(".casella-nome").textContent() === "Tina Arrivata",
    "da trovare → Persona che aiuti: l'invitata dopo la scelta compare nella mappa e prende la prima casella");
  await sync(page);
  check(DB.caselle.some(x => x.partner_id === id(30) && x.posizione === 1 && x.tipo === "aiuta" && x.persona_id === id(34))
    && DB.caselle.filter(x => x.partner_id === id(30) && x.tipo === "nuova_linea").length === 2, "da trovare → Persona che aiuti: salvato nel database, le altre restano da trovare");
  check(!DB.caselle.some(x => x.persona_id === id(35)), "un invitato di prima della scelta non prende la casella");
  await page.screenshot({ path:S + "/e2e/99-strategia-invitata-light.png" });
  await ctx.close();
  check(!errori.length, "strategia, database: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => !tutti.includes(p.id));
  DB.numeri = DB.numeri.filter(x => !tutti.includes(x.partner_id));
  DB.caselle = (DB.caselle || []).filter(x => !tutti.includes(x.partner_id));
}
// 100. «Oggi per la tua strategia» non c'è più (5 dicembre 2026, scheda Oggi semplice, punto 3): nella scheda Oggi tornano la
//      lista di oggi e «Da seguire oggi»; i motivi dei binari (binariOggi: caselle vuote, persone che aiuti, appuntamenti,
//      clienti, linee vicine alla soglia negli ultimi 10 giorni del mese) restano calcolati e vanno nella lista unica (punto 5).
//      «La tua strategia» sta nella scheda Obiettivo: «Lista ›» di una casella apre la Lista con il motivo in cima.
//      Il nuovo nel percorso vede tutto com'era.
{
  const id = n => "a0000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString();
  const spMese = (m, k) => { const [y, mm] = m.split("-").map(Number), t = y * 12 + mm - 1 + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; };
  const mesePrima = spMese(meseOra(), -1);
  const oggiIt = new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome" }).format(new Date());
  const cod = n => "7900" + String(n).padStart(3, "0");
  const io = (n, nome, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:"R", stato:"attivo", codice_invito:"SO" + n + "XX", codice_amway:cod(n),
    chiave:String(n).padStart(2, "0").repeat(16), privacy_accettata_il:quando(-300), confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-300),
    ultimo_aggiornamento:ora, data_iscrizione:giorno(-700) }, extra));
  const sotto = (n, nome, sponsor, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:id(sponsor), stato:"gestito", gestore_id:id(sponsor),
    codice_invito:"SO" + n + "XX", codice_amway:cod(n), partenza_confermata_il:ora, creato_il:quando(-300), data_iscrizione:giorno(-500) }, extra));
  const linee = l => l.map(([n, vpg]) => ({ codice:cod(n), vpg }));
  const tutti = []; for(let n = 10; n <= 80; n++) tutti.push(id(n));
  io(20, "Bea Binario"); sotto(21, "Lia Linea", 20); sotto(22, "Leo Linea", 20); sotto(23, "Max Poco", 20);
  // Dino: usa l'app, nella prima linea di Bea, non aggiorna da 12 giorni («Da seguire oggi»)
  DB.partners.push({ id:id(24), nome:"Dino Fermo", sponsor_id:id(20), stato:"attivo", codice_invito:"SO24XX", codice_amway:cod(24), privacy_accettata_il:quando(-200),
    creato_il:quando(-200), confermato_il:ora, partenza_confermata_il:ora, ultimo_aggiornamento:quando(-12), data_iscrizione:giorno(-210) });
  mappa(id(20), 110, 600, { mese:mesePrima, linee:linee([[21, 300], [22, 150], [23, 40]]) });
  mappa(id(20), 100, 500, { linee:linee([[21, 260], [22, 95], [23, 40], [24, 0]]) });
  sotto(26, "Nina Nuova", 21);
  mappa(id(21), 80, 260, { linee:linee([[26, 120]]) }); mappa(id(22), 100, 95);   // Lia costruisce (fattura e ha una linea nuova da 100 VP), Leo no
  DB.persone = (DB.persone || []).concat([
    { id:"s100a", proprietario:id(20), nome:"Anna Agenda", fase:"contattato", esito:null, prossima_data:oggiIt, prossima_per:"fissare", creato_il:quando(-20) },
    { id:"s100b", proprietario:id(20), nome:"Carlo Cliente", fase:"lista", esito:"cliente", prossima_data:oggiIt, prossima_per:"riordino", creato_il:quando(-40) }]);
  const apriCome = async (n, opz) => { const r = await apri(Object.assign({ viewport:{ width:360, height:780 } }, opz || {}), "#chiave=" + String(n).padStart(2, "0").repeat(16));
    await r.page.locator(".testata h1").waitFor(); return r; };

  ({ ctx, page } = await apriCome(20));
  await page.locator("#app .lista-oggi").waitFor(); await tutteOggi(page);
  check(!(await page.locator("#app .card.oggi-strategia").count()) && !(await page.locator("#app .card.strategia").count()),
    "Oggi: niente binari e niente card della strategia (sta nella scheda Obiettivo)");
  const tOggi = (await page.locator("#app .lista-oggi").innerText()).replace(/\s+/g, " ");
  check(tOggi.includes("Anna Agenda") && tOggi.includes("Carlo Cliente"), "Oggi: nella lista di oggi l'appuntamento della Lista e il cliente");
  check(await page.locator("#app .lista-oggi .oggi-riga[data-cat='2']", { hasText:"Dino Fermo" }).count() === 1, "Oggi: nella lista, tra il gruppo, chi non aggiorna");
  check(await page.locator("button[data-act=sez-io][data-sez=guida]").count() === 1, "«Il mio mese» resta in cima, accanto a «Oggi»");
  // i motivi dei binari restano calcolati (la lista unica del punto 5 li usa)
  const bo = await page.evaluate(() => { const x = GROWUP_TEST.binariOggi(); return { p:x.persone.map(y => y.k), f:x.fatturato.map(y => y.k) }; });
  check(bo.p.includes("casella") && bo.p.includes("aiuta") && bo.p.includes("seguire") && bo.f.includes("cliente"),
    "binariOggi: caselle vuote, persone che aiuti, da seguire e clienti (" + JSON.stringify(bo) + ")");
  const [aa, mm] = meseOra().split("-").map(Number), ultimo = `${meseOra()}-${String(new Date(Date.UTC(aa, mm, 0)).getUTCDate()).padStart(2, "0")}`;
  const linFine = await page.evaluate(g => GROWUP_TEST.binariOggi(g).fatturato.filter(x => x.k === "linea").map(x => x.l.nome), ultimo);
  const linInizio = await page.evaluate(g => GROWUP_TEST.binariOggi(g).fatturato.filter(x => x.k === "linea").length, meseOra() + "-01");
  check(JSON.stringify(linFine) === JSON.stringify(["Leo Linea"]) && linInizio === 0, "binariOggi: negli ultimi 10 giorni del mese le linee vicine alla soglia (solo Leo, a 5 VP)");
  // la strategia nella scheda Obiettivo; «Lista ›» apre la Lista con il motivo
  await page.click("button[data-act=vista-obiettivo]");
  const card = page.locator("#app .card.strategia"); await card.waitFor();
  await card.locator("button[data-act=strategia-lista]").first().click();
  const m = page.locator("#app .card.motivo-lista");
  check(await m.count() === 1 && (await m.textContent()).includes("Un nome per una nuova linea"), "Lista: in cima il motivo della strategia");
  await m.locator("button[data-act=motivo-lista-chiudi]").click();
  check(!(await page.locator("#app .card.motivo-lista").count()), "Lista: il motivo si chiude con la ×");
  await ctx.close();

  // il nuovo nel percorso: tutto com'era (la lista di oggi con «La prossima cosa», nessun binario)
  io(30, "Gino Percorso", { data_iscrizione:giorno(-5), privacy_accettata_il:quando(-4), creato_il:quando(-4), conPercorso:true });
  DB.obiettivi = (DB.obiettivi || []).concat([{ partner_id:id(30), cifra_mese:300, entro:"2027-06-01", perche:"Per la famiglia" }]);
  ({ ctx, page } = await apriCome(30));
  await page.waitForTimeout(300);
  check(!(await page.locator("#app .card.oggi-strategia").count()) && await page.locator("#app .oggi-lista").count() === 1, "nuovo nel percorso: la lista di oggi com'era, nessun binario");
  await ctx.close();
  check(!errori.length, "100: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => !tutti.includes(p.id));
  DB.numeri = DB.numeri.filter(x => !tutti.includes(x.partner_id));
  DB.persone = DB.persone.filter(p => !["s100a", "s100b"].includes(p.id));
  DB.obiettivi = DB.obiettivi.filter(o => !tutti.includes(o.partner_id));
}
// 101. La tua strategia, punto 5: la festa del Path to Bronze. Una persona che aiuto (in una mia casella) ha il Path to
//      Bronze completo nella mappa: «Giada ha fatto il suo Path to Bronze! Ora aiuta le sue 3.» a tutto schermo, una
//      volta sola; coriandoli solo senza «riduci animazioni»; nessun avviso a nessuno. Dopo, in cima alla strategia, le sue
//      linee nuove («Scegli chi aiutare» le mette nelle caselle; «Non ora»). Anche per il partner sotto Bronze Foundation:
//      «Hai fatto il tuo Path to Bronze! Ora aiuta le tue 3.». Durante il percorso di partenza niente festa.
{
  const id = n => "a1000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString();
  const spMese = (m, k) => { const [y, mm] = m.split("-").map(Number), t = y * 12 + mm - 1 + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; };
  const mesePrima = spMese(meseOra(), -1);
  const cod = n => "7910" + String(n).padStart(3, "0");
  const io = (n, nome, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:"R", stato:"attivo", codice_invito:"SP" + n + "XX", codice_amway:cod(n),
    chiave:String(n).padStart(2, "0").repeat(16), privacy_accettata_il:quando(-300), confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-300),
    ultimo_aggiornamento:ora, data_iscrizione:giorno(-700) }, extra));
  const sotto = (n, nome, sponsor, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:id(sponsor), stato:"gestito", gestore_id:id(sponsor),
    codice_invito:"SP" + n + "XX", codice_amway:cod(n), partenza_confermata_il:ora, creato_il:quando(-300), data_iscrizione:giorno(-90) }, extra));
  const linee = l => l.map(([n, vpg]) => ({ codice:cod(n), vpg }));
  const tutti = []; for(let n = 10; n <= 80; n++) tutti.push(id(n));
  // Bea aiuta Giada (casella 1); Giada ha 120 VP personali e tre linee nuove da almeno 100 VP: Path to Bronze fatto
  io(20, "Bea Binario", { qualifica_iniziale:"foundation_9" }); sotto(21, "Giada Gialli", 20); sotto(22, "Leo Linea", 20);
  sotto(23, "Nina Uno", 21); sotto(24, "Olga Due", 21); sotto(25, "Pino Tre", 21);
  mappa(id(20), 110, 900, { mese:mesePrima, linee:linee([[21, 600], [22, 150]]) });
  mappa(id(20), 110, 900, { linee:linee([[21, 600], [22, 150]]) });
  mappa(id(21), 120, 600, { linee:linee([[23, 160], [24, 140], [25, 110]]) });
  DB.caselle = (DB.caselle || []).concat([{ partner_id:id(20), posizione:1, tipo:"aiuta", persona_id:id(21), linea_id:null, creato_il:quando(-20) },
    { partner_id:id(20), posizione:2, tipo:"aiuta", persona_id:id(22), linea_id:null, creato_il:quando(-20) },
    { partner_id:id(20), posizione:3, tipo:"nuova_linea", persona_id:null, linea_id:null, creato_il:quando(-20) }]);
  // Pia: nessuna qualifica dichiarata, il suo Path to Bronze è completo
  io(30, "Pia Partner"); sotto(31, "Ugo Uno", 30); sotto(32, "Ivo Due", 30); sotto(33, "Ada Tre", 30);
  mappa(id(30), 100, 500, { mese:mesePrima, linee:linee([[31, 50]]) });
  mappa(id(30), 100, 500, { linee:linee([[31, 130], [32, 120], [33, 100]]) });
  const eventiPrima = (DB.notificheEventi || []).length;
  const apriCome = async (n, opz) => { const r = await apri(Object.assign({ viewport:{ width:360, height:780 } }, opz || {}), "#chiave=" + String(n).padStart(2, "0").repeat(16));
    await r.page.locator(".testata h1").waitFor(); await alObiettivo(r.page); return r; };
  DB.traguardiAperti = true;

  // --- Bea: la festa di Giada (con «riduci animazioni»: niente coriandoli)
  ({ ctx, page } = await apriCome(20));
  const t = page.locator(".festa.traguardo");
  await t.waitFor();
  check((await t.locator("h1").innerText()).replace(/\s+/g, " ") === "Giada ha fatto il suo Path to Bronze!" && (await t.innerText()).includes("Ora aiuta le sue 3."),
    "festa Path to Bronze: «Giada ha fatto il suo Path to Bronze! Ora aiuta le sue 3.»");
  check(await t.locator(".festa-l li").count() === 4 && (await t.innerText()).includes("Nina Uno") && /VP: mappa /.test(await t.innerText()),
    "festa Path to Bronze: i VP personali e le sue tre linee nuove, con la data della mappa");
  check(!(await page.locator("canvas.coriandoli").count()), "festa Path to Bronze: con «riduci animazioni» niente coriandoli");
  check(!/€|euro/i.test(await t.innerText()), "festa Path to Bronze: nessuna cifra in euro");
  await page.screenshot({ path:S + "/e2e/101-festa-ptb-light.png" });
  await page.emulateMedia({ colorScheme:"dark" }); await page.waitForTimeout(100);
  await page.screenshot({ path:S + "/e2e/101-festa-ptb-dark.png" });
  await page.emulateMedia({ colorScheme:"light" });
  await t.locator("button[data-act=traguardo-chiudi]").click();
  // dopo: le sue linee nuove in cima alla strategia
  const dopo = page.locator("#app .card.strategia .dopo-ptb");
  await dopo.waitFor();
  check((await dopo.innerText()).replace(/\s+/g, " ").includes("Giada ha fatto il suo Path to Bronze: le sue linee nuove sono Nina Uno, Olga Due, Pino Tre."),
    "dopo la festa: le sue linee nuove diventano i suggerimenti");
  await dopo.locator("button[data-act=ptb-scegli]").click();
  await page.locator(".sheet form[data-form=strategia]").waitFor();
  const scelte = await page.locator(".sheet fieldset.casella-scelta").evaluateAll(l => l.map(f => { const li = f.querySelector("select.sel-linea").value, chi = f.querySelector("select.sel-chi");
    return !li ? "" : li === "nuova" ? "nuova" : chi && chi.value !== "prof" ? "aiuta:" + chi.value : "prof:" + li; }));
  check(JSON.stringify(scelte) === JSON.stringify(["aiuta:" + id(23), "aiuta:" + id(22), "aiuta:" + id(24)]),
    "«Scegli chi aiutare»: le sue linee al posto della sua casella e nella casella da trovare (" + scelte.join(", ") + ")");
  await page.click(".sheet [data-act=strategia-annulla]");
  await page.click(".sheet [data-act=chiudi]");
  await page.locator("#app .card.strategia .dopo-ptb button[data-act=ptb-no]").click();
  check(!(await page.locator("#app .dopo-ptb").count()), "«Non ora»: le sue linee non si propongono più");
  // una volta sola
  await riapri(page); await page.locator(".testata h1").waitFor(); await alObiettivo(page); await page.locator(".testata h1").waitFor(); await page.waitForTimeout(500);
  check(!(await page.locator(".festa.traguardo").count()), "festa Path to Bronze: una volta sola");
  await ctx.close();
  check((DB.notificheEventi || []).length === eventiPrima, "festa Path to Bronze: nessuna notifica (nemmeno allo sponsor)");

  // --- Pia: il suo Path to Bronze, senza «riduci animazioni»: i coriandoli
  ({ ctx, page } = await apriCome(30, { reducedMotion:"no-preference" }));
  await page.locator(".festa.traguardo").waitFor();
  check((await page.locator(".festa.traguardo h1").innerText()).replace(/\s+/g, " ") === "Hai fatto il tuo Path to Bronze!"
    && (await page.locator(".festa.traguardo").innerText()).includes("Ora aiuta le tue 3."), "festa del proprio Path to Bronze: «Hai fatto il tuo Path to Bronze! Ora aiuta le tue 3.»");
  check(await page.locator("canvas.coriandoli").count() >= 1, "festa Path to Bronze: senza «riduci animazioni» i coriandoli");
  await page.locator(".festa.traguardo button[data-act=traguardo-chiudi]").click();
  await ctx.close();
  // chi ha dichiarato Bronze Foundation non festeggia il proprio Path to Bronze
  check(await (async () => { ({ ctx, page } = await apriCome(20)); await page.waitForTimeout(400);
    const r = await page.evaluate(() => GROWUP_TEST.ptbCompleti().map(x => x.io)); await ctx.close(); return !r.includes(true); })(),
    "festa del proprio Path to Bronze solo sotto Bronze Foundation");
  DB.traguardiAperti = false;
  check(!errori.length, "festa Path to Bronze: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => !tutti.includes(p.id));
  DB.numeri = DB.numeri.filter(x => !tutti.includes(x.partner_id));
  DB.caselle = (DB.caselle || []).filter(x => !tutti.includes(x.partner_id));
}
// 102. Path to Bronze, solo le linee nuove (20 novembre 2026, scelta di Stefano, migrazione 068): con linee_nuove_dal =
//      2026-06-01 nella tabella delle tappe contano solo le linee frontali iscritte da quel giorno (data di ingresso della
//      mappa), anche nell'Obiettivo; le più vecchie mai, anche se fatturano. Chi ha dichiarato Bronze Foundation o più, o ha
//      già fatto il 9% con 3 linee attive in un mese delle mappe, non ha il Path to Bronze come obiettivo: prossima tappa
//      vera nella strategia e nella casella, mai «ha fatto il suo Path to Bronze», niente festa.
{
  const id = n => "a2000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString();
  const spMese = (m, k) => { const [y, mm] = m.split("-").map(Number), t = y * 12 + mm - 1 + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; };
  const mesePrima = spMese(meseOra(), -1), treMesiFa = spMese(meseOra(), -3);
  const cod = n => "7920" + String(n).padStart(3, "0");
  const io = (n, nome, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:"R", stato:"attivo", codice_invito:"PN" + n + "XX", codice_amway:cod(n),
    chiave:String(n).padStart(2, "0").repeat(16), privacy_accettata_il:quando(-300), confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-300),
    ultimo_aggiornamento:ora, data_iscrizione:giorno(-700) }, extra));
  const VECCHIA = "2025-03-10", NUOVA = giorno(-120);
  const sotto = (n, nome, sponsor, isc) => DB.partners.push({ id:id(n), nome, sponsor_id:id(sponsor), stato:"gestito", gestore_id:id(sponsor),
    codice_invito:"PN" + n + "XX", codice_amway:cod(n), partenza_confermata_il:ora, creato_il:quando(-300), data_iscrizione:isc || VECCHIA });
  const linee = l => l.map(([n, vpg]) => ({ codice:cod(n), vpg }));
  const tre = (n, isc) => [1, 2, 3].forEach(k => sotto(n + k, ["Uno", "Due", "Tre"][k - 1] + " Di" + n, n, isc));
  const tutti = []; for(let n = 10; n <= 99; n++) tutti.push(id(n));
  const ptbTab = DB.stages.find(x => x.chiave === "path_to_bronze");
  ptbTab.linee_nuove_dal = "2026-06-01";
  // Rita: 3 linee VECCHIE da almeno 100 VP e 110 VP personali → niente Path to Bronze, niente festa
  io(10, "Rita Rovere"); tre(10);
  mappa(id(10), 110, 450, { mese:mesePrima, linee:linee([[11, 130], [12, 120], [13, 105]]) });
  mappa(id(10), 110, 450, { linee:linee([[11, 130], [12, 120], [13, 100]]) });
  // Sara: 3 linee NUOVE da almeno 100 VP → Path to Bronze fatto, la festa
  io(20, "Sara Salice"); tre(20, NUOVA);
  mappa(id(20), 60, 60, { mese:mesePrima, linee:linee([[21, 50]]) });
  mappa(id(20), 110, 450, { linee:linee([[21, 130], [22, 120], [23, 100]]) });
  // Tea: tre mesi fa al 9% con 3 linee attive; oggi linee nuove con il Path to Bronze completo → non è il suo obiettivo
  io(30, "Tea Tiglio"); tre(30, NUOVA);
  mappa(id(30), 110, 1300, { mese:treMesiFa, percentuale:9, linee:linee([[31, 500], [32, 300], [33, 120]]) });
  mappa(id(30), 110, 500, { mese:mesePrima, percentuale:3, linee:linee([[31, 130], [32, 120], [33, 100]]) });
  mappa(id(30), 110, 500, { linee:linee([[31, 130], [32, 120], [33, 100]]) });
  // Ugo (Bronze Foundation dichiarata) aiuta Vito (linee vecchie), Nico (linee nuove, completo) e Tina (già al 9%)
  io(40, "Ugo Ulivo", { qualifica_iniziale:"foundation_9" });
  sotto(50, "Vito Vecchi", 40); sotto(60, "Nico Nuovi", 40); sotto(70, "Tina Nove", 40); tre(50); tre(60, NUOVA); tre(70, NUOVA);
  mappa(id(40), 110, 1500, { mese:mesePrima, percentuale:9, linee:linee([[50, 450], [60, 400], [70, 500]]) });
  mappa(id(40), 110, 1500, { percentuale:9, linee:linee([[50, 450], [60, 400], [70, 500]]) });
  mappa(id(50), 110, 450, { linee:linee([[51, 130], [52, 120], [53, 100]]) });
  mappa(id(60), 110, 400, { linee:linee([[61, 130], [62, 120], [63, 100]]) });
  mappa(id(70), 110, 1300, { mese:treMesiFa, percentuale:9, linee:linee([[71, 500], [72, 300], [73, 120]]) });
  mappa(id(70), 110, 500, { linee:linee([[71, 130], [72, 120], [73, 100]]) });
  DB.caselle = (DB.caselle || []).concat([50, 60, 70].map((n, i) => ({ partner_id:id(40), posizione:i + 1, tipo:"aiuta", persona_id:id(n), linea_id:id(n), creato_il:quando(-20) })));
  const apriCome = async (n, opz) => { const r = await apri(Object.assign({ viewport:{ width:360, height:780 } }, opz || {}), "#chiave=" + String(n).padStart(2, "0").repeat(16));
    await r.page.locator(".testata h1").waitFor(); await alObiettivo(r.page); return r; };
  DB.traguardiAperti = true;

  // --- Rita: linee vecchie
  ({ ctx, page } = await apriCome(10));
  await page.waitForTimeout(500);
  let r = await page.evaluate(id => { const T = GROWUP_TEST, p = T.pathToBronze(id), s = T.strategia(), t = T.st.stages.find(x => x.chiave === "path_to_bronze");
    return { fatte:p.fatte, linee:p.linee.length, completo:p.completo, tappa:s.tappa && s.tappa.chiave, obiettivo:T.ptbObiettivo(id), fatta:T.tappaFatta(t),
      req:T.requisiti(t).map(x => x.txt + " " + x.val), completi:T.ptbCompleti().length }; }, id(10));
  check(r.fatte === 0 && r.linee === 0 && !r.completo, `linee vecchie da 100 VP: non contano per il Path to Bronze (${JSON.stringify(r)})`);
  check(r.obiettivo && r.tappa === "path_to_bronze" && !r.fatta, "linee vecchie: il Path to Bronze resta la prossima tappa, anche nell'Obiettivo (non è fatto)");
  check(r.req.some(x => x === "3 linee frontali nuove (iscritte dal 1 giugno) da almeno 100 VP di gruppo 0 / 3"),
    "Obiettivo: il requisito dice «linee frontali nuove (iscritte dal 1 giugno)» e conta 0 su 3 (" + r.req.join(" | ") + ")");
  check(r.completi === 0 && !(await page.locator(".festa.traguardo").count()), "linee vecchie: niente festa");
  await ctx.close();

  // --- Sara: linee nuove
  ({ ctx, page } = await apriCome(20));
  await page.locator(".festa.traguardo").waitFor();
  check((await page.locator(".festa.traguardo h1").innerText()).replace(/\s+/g, " ") === "Hai fatto il tuo Path to Bronze!", "linee nuove da 100 VP: Path to Bronze fatto e la festa");
  r = await page.evaluate(id => { const p = GROWUP_TEST.pathToBronze(id); return { fatte:p.fatte, completo:p.completo, tappa:GROWUP_TEST.strategia().tappa.chiave }; }, id(20));
  check(r.fatte === 3 && r.completo && r.tappa === "foundation_9", "linee nuove: 3 su 3, la prossima tappa è Bronze Foundation 9%");
  await page.locator(".festa.traguardo button[data-act=traguardo-chiudi]").click();
  await ctx.close();

  // --- Tea: già al 9% con 3 linee in un mese delle mappe
  ({ ctx, page } = await apriCome(30));
  await page.waitForTimeout(500);
  r = await page.evaluate(id => { const T = GROWUP_TEST, s = T.strategia(); return { obiettivo:T.ptbObiettivo(id), tappa:s.tappa && s.tappa.chiave, t4:s.tappe4[0].stato,
    completo:T.pathToBronze(id).completo, completi:T.ptbCompleti().length }; }, id(30));
  check(!r.obiettivo && r.tappa === "foundation_9" && r.t4 === "fatta", `già al 9% con 3 linee: prossima tappa vera Bronze Foundation 9%, Path to Bronze alle spalle (${JSON.stringify(r)})`);
  check(r.completo && r.completi === 0 && !(await page.locator(".festa.traguardo").count()), "già al 9%: anche con le linee nuove complete niente festa");
  check(!/Path to Bronze/.test(await page.locator("#app .card.strategia .strategia-titolo").innerText()), "già al 9%: il titolo della strategia non è «Fai il tuo Path to Bronze»");
  await ctx.close();

  // --- Ugo: le caselle delle persone che aiuta
  ({ ctx, page } = await apriCome(40));
  const t = page.locator(".festa.traguardo");
  await t.waitFor();
  check((await t.locator("h1").innerText()).replace(/\s+/g, " ") === "Nico ha fatto il suo Path to Bronze!", "festa solo per chi ha il Path to Bronze come obiettivo (Nico)");
  await t.locator("button[data-act=traguardo-chiudi]").click();
  await page.waitForTimeout(400);
  check(!(await page.locator(".festa.traguardo").count()), "nessuna festa per Tina (già al 9%) né per Vito (linee vecchie)");
  const card = page.locator("#app .card.strategia");
  const casella = nome => card.locator("li.casella", { hasText:nome });
  const tina = (await casella("Tina Nove").innerText()).replace(/\s+/g, " ");
  check(tina.includes("Prossima tappa · Bronze Foundation 9%") && tina.includes("mancano 700 VP di gruppo") && !/Path to Bronze/.test(tina),
    "casella di chi è già al 9%: la prossima tappa vera con cosa manca, mai il Path to Bronze (" + tina + ")");
  const vito = (await casella("Vito Vecchi").innerText()).replace(/\s+/g, " ");
  check(!vito.includes("Path to Bronze fatto") && (await casella("Vito Vecchi").locator(".pallini i.si").count()) === 0,
    "casella con linee vecchie: nessuna linea nuova, Path to Bronze non fatto");
  check((await casella("Nico Nuovi").innerText()).includes("✓ Path to Bronze fatto"), "casella con linee nuove: «✓ Path to Bronze fatto»");
  check(!(await card.innerText()).includes("Tina ha fatto") && !(await card.innerText()).includes("Tina Nove ha fatto"), "mai «Tina ha fatto il suo Path to Bronze»");
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path:S + "/e2e/102-ptb-tappa-light.png" });
  await page.emulateMedia({ colorScheme:"dark" }); await page.waitForTimeout(100);
  await card.screenshot({ path:S + "/e2e/102-ptb-tappa-dark.png" });
  await page.emulateMedia({ colorScheme:"light" });
  check(await page.evaluate(() => [...document.querySelectorAll("#app .card.strategia li.casella .pill")].every(e => e.scrollWidth <= e.clientWidth + 1)),
    "casella con la prossima tappa: a 360 px la riga della tappa non va oltre il bordo");
  await ctx.close();

  ptbTab.linee_nuove_dal = null;
  DB.traguardiAperti = false;
  check(!errori.length, "Path to Bronze, linee nuove: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => !tutti.includes(p.id));
  DB.numeri = DB.numeri.filter(x => !tutti.includes(x.partner_id));
  DB.caselle = (DB.caselle || []).filter(x => !tutti.includes(x.partner_id));
}
// 103. Tutte le linee che seguo, con la scheda di ognuno (20 novembre 2026, scelta di Stefano). Nella card «La tua strategia»,
//      sotto le caselle: tutte le mie linee frontali e le persone in profondità scelte nelle caselle, prima chi fattura e poi
//      «altre N senza fatturato» chiuse. Toccando una persona si apre la sua scheda con «Come aiutarlo a qualificare»: la
//      strategia calcolata per lei solo dalla mappa (situazione, prossima tappa vera, cosa manca con i numeri, strada
//      consigliata). Le caselle salvate da quella persona non si vedono; niente euro, niente proiezioni.
{
  const id = n => "a3000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString();
  const spMese = (m, k) => { const [y, mm] = m.split("-").map(Number), t = y * 12 + mm - 1 + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; };
  const mesePrima = spMese(meseOra(), -1);
  const cod = n => "7930" + String(n).padStart(3, "0");
  const io = (n, nome, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:"R", stato:"attivo", codice_invito:"LS" + n + "XX", codice_amway:cod(n),
    chiave:String(n).padStart(2, "0").repeat(16), privacy_accettata_il:quando(-300), confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-300),
    ultimo_aggiornamento:ora, data_iscrizione:giorno(-700) }, extra));
  const sotto = (n, nome, sponsor, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:id(sponsor), stato:"gestito", gestore_id:id(sponsor),
    codice_invito:"LS" + n + "XX", codice_amway:cod(n), partenza_confermata_il:ora, creato_il:quando(-300), data_iscrizione:giorno(-500) }, extra));
  const linee = l => l.map(([n, vpg]) => ({ codice:cod(n), vpg }));
  const tutti = []; for(let n = 10; n <= 60; n++) tutti.push(id(n));
  // Marta: quattro frontali (Lia e Leo fatturano, Max e Zoe no) e Pino, in profondità nella linea di Lia, in una casella
  io(10, "Marta Moro");
  sotto(11, "Lia Lauro", 10); sotto(12, "Leo Larice", 10, { qualifica_iniziale:"foundation_9" }); sotto(13, "Max Mirto", 10); sotto(14, "Zoe Zagara", 10);
  sotto(21, "Nina Noce", 11); sotto(22, "Olga Olmo", 11); sotto(23, "Pino Pioppo", 21);
  sotto(31, "Rino Rovo", 12); sotto(32, "Sia Salvia", 12);
  mappa(id(10), 110, 900, { mese:mesePrima, linee:linee([[11, 500], [12, 300], [13, 0]]) });
  mappa(id(10), 110, 800, { linee:linee([[11, 450], [12, 250], [13, 0]]) });
  // Lia: 80 VP personali, una linea attiva il mese scorso (Nina), Olga sotto i 100 VP
  mappa(id(11), 80, 500, { mese:mesePrima, linee:linee([[21, 300], [22, 40]]) });
  mappa(id(11), 80, 450, { linee:linee([[21, 270], [22, 60]]) });
  mappa(id(21), 0, 70, { linee:linee([[23, 70]]) });
  mappa(id(23), 70, 70);
  // Leo: Bronze Foundation 9% dichiarata, due linee
  mappa(id(12), 120, 300, { mese:mesePrima, linee:linee([[31, 150], [32, 60]]) });
  mappa(id(12), 120, 250, { linee:linee([[31, 150], [32, 40]]) });
  // le caselle di Marta (una è Pino, in profondità) e quelle di Lia (sue: Marta non le vede mai)
  DB.caselle = (DB.caselle || []).concat([{ partner_id:id(10), posizione:1, tipo:"aiuta", persona_id:id(11), linea_id:id(11), creato_il:quando(-5) },
    { partner_id:id(10), posizione:2, tipo:"aiuta", persona_id:id(23), linea_id:id(11), creato_il:quando(-5) },
    { partner_id:id(10), posizione:3, tipo:"nuova_linea", persona_id:null, linea_id:null, creato_il:quando(-5) },
    { partner_id:id(11), posizione:1, tipo:"aiuta", persona_id:id(22), linea_id:id(22), creato_il:quando(-5) }]);
  const apriCome = async n => { const r = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + String(n).padStart(2, "0").repeat(16));
    await r.page.locator(".testata h1").waitFor(); await alObiettivo(r.page); return r; };

  ({ ctx, page } = await apriCome(10));
  const card = page.locator("#app .card.strategia");
  await card.waitFor();
  const righe = async dove => (await dove.locator(".linee-strategia li").allTextContents()).map(t => t.replace(/\s+/g, " ").trim());
  let r = await righe(card);
  check(r.length === 3 && /^Linea 1 · Lia Lauro 450 \/ 100 VP ✓/.test(r[0]) && /^Linea 2 · Leo Larice 250 \/ 100 VP/.test(r[1]) && /^Pino Pioppo · in profondità, linea 1 70 VP/.test(r[2]),
    "le linee che seguo: prima chi fattura, dal più alto, compresa la persona in profondità della casella (" + r.join(" | ") + ")");
  const senza = card.locator("button[data-act=linee-senza]");
  check((await senza.textContent()).replace(/\s+/g, " ").trim().startsWith("altre 2 senza fatturato") && await senza.getAttribute("aria-expanded") === "false",
    "le linee senza fatturato: «altre 2 senza fatturato», chiuse");
  await senza.click(); await page.waitForTimeout(200);
  r = await righe(card);
  check(r.length === 5 && r.slice(3).some(x => x.includes("Max Mirto")) && r.slice(3).some(x => x.includes("Zoe Zagara")), "toccando «altre 2» si vedono Max e Zoe");
  check(!/€|euro|arrivi|previst/i.test(await card.textContent()), "le linee che seguo: niente euro, niente proiezioni");
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path:S + "/e2e/103-linee-seguite-light.png" });
  await page.emulateMedia({ colorScheme:"dark" }); await page.waitForTimeout(100);
  await card.screenshot({ path:S + "/e2e/103-linee-seguite-dark.png" });
  await page.emulateMedia({ colorScheme:"light" });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "le linee che seguo a 360 px: la pagina non scorre di lato");

  // Lia: la sua scheda con «Come aiutarlo a qualificare»
  await card.locator("button.linea-apri", { hasText:"Lia Lauro" }).click();
  const aq = page.locator("#app .card.aiuta-qualificare");
  await aq.waitFor();
  let t = (await aq.innerText()).replace(/\s+/g, " ");
  check(await page.locator("#app .card h2", { hasText:"Lia Lauro" }).count() === 1 && (await aq.locator(".eyebrow").textContent()) === "Come aiutarlo a qualificare", "toccando Lia si apre la sua scheda con «Come aiutarlo a qualificare» (" + t.slice(0, 60) + ")");
  check(t.includes("La sua situazione 1 linea attiva (almeno 100 VP)") && t.includes("Prossima tappa Path to Bronze"),
    "Lia: la sua situazione (1 linea attiva) e la prossima tappa vera (Path to Bronze) (" + t + ")");
  check(t.includes("VP personali: 80 su 100") && t.includes("linea 1 (Nina Noce): 270 su 100 VP") && t.includes("linea 2 (Olga Olmo): 60 su 100 VP") && t.includes("manca la terza linea"),
    "Lia: cosa manca con i numeri (VP personali, ogni linea su 100 VP, «manca la terza linea»)");
  check(t.includes("Aprire con Lia 2 linee nuove frontali") && t.includes("Sponsorizzare in profondità nella sua linea 1 (Nina Noce)"),
    "Lia: la strada con la logica delle caselle (B: prima le nuove linee, poi in profondità dove chi apre non costruisce)");
  check(!t.includes("Olga Olmo dentro") && !/Aiutare Olga/.test(t), "Lia: le caselle salvate da Lia non si vedono");
  check(!/€|euro|arrivi|previst/i.test(t), "«Come aiutarlo a qualificare»: niente euro, niente proiezioni");
  await aq.scrollIntoViewIfNeeded();
  await aq.screenshot({ path:S + "/e2e/103-scheda-aiuta-light.png" });
  await page.emulateMedia({ colorScheme:"dark" }); await page.waitForTimeout(100);
  await aq.screenshot({ path:S + "/e2e/103-scheda-aiuta-dark.png" });
  await page.emulateMedia({ colorScheme:"light" });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "la scheda a 360 px: la pagina non scorre di lato");

  // Leo: Bronze Foundation 9% dichiarata → prossima tappa vera Bronze Foundation 12%, mai il Path to Bronze
  r = await page.evaluate(id => { const s = GROWUP_TEST.strategia(null, id); return { tappa:s.tappa && s.tappa.chiave, sit:s.situazione,
    manca:GROWUP_TEST.mancaQualifica(s).map(x => x.txt), strada:GROWUP_TEST.stradaQualifica(s, "Leo") }; }, id(12));
  check(r.tappa === "foundation_12" && r.sit === "B", `Leo: prossima tappa vera Bronze Foundation 12% (${JSON.stringify(r)})`);
  check(r.manca.includes("VP di gruppo: 250 su 2.400") && r.manca.includes("linea 1 (Rino Rovo): 150 su 200 VP") && r.manca.includes("manca la terza linea"),
    "Leo: cosa manca rispetto a Bronze Foundation 12% («linea 1 (…): 150 su 200 VP», «manca la terza linea»)");
  // dalla schermata intera: la scheda si apre e il foglio si chiude
  await page.click("button[data-act=vista-obiettivo]");
  await page.locator("#app .card.strategia button[data-act=strategia-apri]").click();
  await page.locator(".sheet .strategia-intera").waitFor();
  await page.locator(".sheet button.linea-apri", { hasText:"Leo Larice" }).click();
  await page.locator("#app .card.aiuta-qualificare").waitFor();
  check(!(await page.locator(".sheet .strategia-intera").count()) && await page.locator("#app .card h2", { hasText:"Leo Larice" }).count() === 1,
    "dalla schermata intera: toccando Leo si chiude il foglio e si apre la sua scheda");
  t = (await page.locator("#app .card.aiuta-qualificare").innerText()).replace(/\s+/g, " ");
  check(t.includes("Prossima tappa Bronze Foundation 12%") && !t.includes("Path to Bronze"), "Leo: nella scheda la tappa vera, mai il Path to Bronze");
  await ctx.close();
  // toccando la persona nella sua casella (come su un telefono) si apre la sua scheda, non la strategia; anche dalla schermata intera
  for(const intera of [false, true]){
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, hasTouch:true, isMobile:true }, "#chiave=" + "10".repeat(16)));
    await page.locator(".testata h1").waitFor(); await alObiettivo(page); await page.locator("#app .card.strategia").waitFor();
    if(intera){ await page.locator("#app .card.strategia button[data-act=strategia-apri]").tap(); await page.locator(".sheet .strategia-intera").waitFor(); }
    await page.locator(`${intera ? ".sheet" : "#app .card.strategia"} li.casella.c-aiuta`, { hasText:"Pino Pioppo" }).tap();
    await page.locator("#app .card.aiuta-qualificare").waitFor({ timeout:5000 }).catch(() => {});
    check(!(await page.locator(".sheet .strategia-intera").count()) && await page.locator("#app .card h2", { hasText:"Pino Pioppo" }).count() === 1
      && await page.locator("#app .card.aiuta-qualificare").count() === 1,
      `toccando la casella di Pino ${intera ? "nella schermata intera" : "nella card"} si apre la sua scheda (non la strategia)`);
    await ctx.close();
  }
  // le caselle da trovare (Nuovo in profondità, Nuova linea frontale): toccandole non si apre niente, solo «Lista ›» funziona
  const terza = DB.caselle.find(x => x.partner_id === id(10) && x.posizione === 3);
  for(const [tipo, classe] of [["profondita", "c-profondita"], ["nuova_linea", "c-nuova"]]) for(const intera of [false, true]){
    Object.assign(terza, { tipo, linea_id:tipo === "profondita" ? id(12) : null });
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, hasTouch:true, isMobile:true }, "#chiave=" + "10".repeat(16)));
    await page.locator(".testata h1").waitFor(); await alObiettivo(page); await page.locator("#app .card.strategia").waitFor();
    if(intera){ await page.locator("#app .card.strategia button[data-act=strategia-apri]").tap(); await page.locator(".sheet .strategia-intera").waitFor(); }
    const cas = page.locator(`${intera ? ".sheet" : "#app .card.strategia"} li.casella.${classe}`);
    await cas.locator(".casella-tipo").tap(); await page.waitForTimeout(400);
    const dopo = await page.evaluate(() => ({ vista:GROWUP_TEST.st.vista, sheet:GROWUP_TEST.st.sheet, modifica:!!GROWUP_TEST.st.strategiaModifica }));
    check(dopo.vista === "obiettivo" && dopo.sheet === (intera ? "strategia" : null) && !dopo.modifica,
      `toccando la casella «${tipo === "profondita" ? "Nuovo in profondità" : "Nuova linea frontale"}» ${intera ? "nella schermata intera" : "nella card"} non si apre niente (${JSON.stringify(dopo)})`);
    await cas.locator("button[data-act=strategia-lista]").tap(); await page.waitForTimeout(400);
    check(await page.evaluate(() => GROWUP_TEST.st.vista === "persone" && GROWUP_TEST.st.sezPersone === "lista"),
      `«Lista ›» nella casella «${tipo}» ${intera ? "(schermata intera)" : "(card)"} apre la Lista`);
    await ctx.close();
  }
  Object.assign(terza, { tipo:"nuova_linea", linea_id:null });
  check(!errori.length, "le linee che seguo: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => !tutti.includes(p.id));
  DB.numeri = DB.numeri.filter(x => !tutti.includes(x.partner_id));
  DB.caselle = (DB.caselle || []).filter(x => !tutti.includes(x.partner_id));
}
// 104. «Linea più forte» nella mia analisi (20 novembre 2026, scelta di Stefano): la linea frontale con la somma di VP più alta
//      negli ultimi 12 mesi chiusi disponibili (mai il mese in corso), anche prima dell'anno fiscale, con «ultimi N mesi
//      chiusi»; senza mesi chiusi «–» e «dopo la chiusura del primo mese». I VP di una linea sono quelli veri: Amway toglie
//      dalla VPG di chi sta sopra le persone al 21%, quindi alla VPG della linea si aggiunge la VPG di ogni persona al 21%
//      in quel mese dentro la linea (anche nella tabella «Andamento delle linee»).
{
  const id = n => "a4000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString();
  const spMese = (m, k) => { const [y, mm] = m.split("-").map(Number), t = y * 12 + mm - 1 + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; };
  const cod = n => "7940" + String(n).padStart(3, "0");
  const io = (n, nome, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:"R", stato:"attivo", codice_invito:"LF" + n + "XX", codice_amway:cod(n),
    chiave:String(n).padStart(2, "0").repeat(16), privacy_accettata_il:quando(-300), confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-300),
    ultimo_aggiornamento:ora, data_iscrizione:giorno(-900) }, extra));
  const sotto = (n, nome, sponsor) => DB.partners.push({ id:id(n), nome, sponsor_id:id(sponsor), stato:"gestito", gestore_id:id(sponsor),
    codice_invito:"LF" + n + "XX", codice_amway:cod(n), partenza_confermata_il:ora, creato_il:quando(-300), data_iscrizione:giorno(-800) });
  const linee = l => l.map(([n, vpg]) => ({ codice:cod(n), vpg }));
  const tutti = []; for(let n = 10; n <= 40; n++) tutti.push(id(n));
  // Elena: Aldo forte nei 5 mesi chiusi (1.000 VP) e basso nel mese in corso; Bruno 300 VP nei mesi chiusi e 5.000 adesso
  io(10, "Elena Erica"); sotto(11, "Aldo Acero", 10); sotto(12, "Bruno Bosso", 10);
  for(let k = 1; k <= 5; k++) mappa(id(10), 120, 1400, { mese:spMese(meseOra(), -k), percentuale:9, linee:linee([[11, 1000], [12, 300]]) });
  mappa(id(10), 120, 5100, { percentuale:15, linee:linee([[11, 10], [12, 5000]]) });
  // Franco: 14 mesi chiusi (se ne usano 12). Gino 2.000 VP al mese; Ivo 110 VP nella mappa, ma dentro la sua linea Lara è al
  // 21% negli ultimi 3 mesi chiusi con 10.000 VP (Amway li toglie dalla VPG di Ivo): Ivo vince
  io(20, "Franco Felce"); sotto(21, "Gino Gelso", 20); sotto(22, "Ivo Ibisco", 20); sotto(23, "Lara Lentisco", 22);
  for(let k = 1; k <= 14; k++) mappa(id(20), 150, 2400, { mese:spMese(meseOra(), -k), percentuale:21, linee:linee([[21, 2000], [22, 110]]) });
  for(let k = 1; k <= 3; k++){ mappa(id(22), 110, 110, { mese:spMese(meseOra(), -k), percentuale:3, linee:linee([[23, 10000]]) });
    mappa(id(23), 200, 10000, { mese:spMese(meseOra(), -k), percentuale:21 }); }
  mappa(id(20), 150, 2400, { percentuale:15, linee:linee([[21, 2000], [22, 110]]) });
  // Ugo: solo la mappa del mese in corso
  io(30, "Ugo Uva"); sotto(31, "Vera Verbena", 30);
  mappa(id(30), 100, 300, { linee:linee([[31, 200]]) });
  const analisi = async n => {
    const r = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + String(n).padStart(2, "0").repeat(16));
    ({ ctx, page } = r); await page.locator(".testata h1").waitFor();
    await page.click(".sezioni-io button[data-sez=guida]");
    await page.click(".analisi-link[data-act=apri-analisi]");
    await page.locator(".analisi-riep .linea-forte").waitFor();
    await page.waitForFunction(() => !document.querySelector(".analisi-riep .linea-forte span").textContent.includes("…"));
    return (await page.locator(".analisi-riep .linea-forte").innerText()).replace(/\s+/g, " ").trim();
  };

  let t = await analisi(10);
  check(t === "Aldo Acero linea più forte · ultimi 5 mesi chiusi", "linea più forte: la più alta nei mesi chiusi resta la più forte anche se bassa nel mese in corso; N = 5, anche prima dell'anno fiscale (" + t + ")");
  await ctx.close();

  t = await analisi(20);
  check(t === "Ivo Ibisco linea più forte · ultimi 12 mesi chiusi", "linea più forte: con la persona al 21% dentro la linea vince Ivo; al massimo 12 mesi chiusi (" + t + ")");
  const fy = Number(meseOra().slice(5)) !== 9;   // a settembre il mese scorso è dell'anno fiscale prima
  if(fy){
    const riga = (await page.locator(".analisi-linee tr", { hasText:"Ivo Ibisco" }).innerText()).replace(/\s+/g, " ");
    check(riga.includes("10.110"), "Andamento delle linee: i VP di Ivo comprendono Lara al 21% (110 + 10.000) (" + riga + ")");
  }
  const forte = await page.evaluate(id => GROWUP_TEST.lineaPiuForte(id), id(20));
  check(forte.vp === 110 * 12 + 30000 && forte.mesi === 12, `linea più forte: la somma dei VP veri negli ultimi 12 mesi chiusi (${JSON.stringify(forte)})`);
  await page.locator(".analisi-riep").screenshot({ path:S + "/e2e/104-linea-forte-light.png" });
  await page.emulateMedia({ colorScheme:"dark" }); await page.waitForTimeout(100);
  await page.locator(".analisi-riep").screenshot({ path:S + "/e2e/104-linea-forte-dark.png" });
  await page.emulateMedia({ colorScheme:"light" });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "analisi a 360 px: la pagina non scorre di lato");
  await ctx.close();

  t = await analisi(30);
  check(t === "– linea più forte · dopo la chiusura del primo mese", "linea più forte senza mesi chiusi: «–» e «dopo la chiusura del primo mese» (" + t + ")");
  await ctx.close();
  check(!errori.length, "linea più forte: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => !tutti.includes(p.id));
  DB.numeri = DB.numeri.filter(x => !tutti.includes(x.partner_id));
}
// 105. La prova, «Pronte da guardare» (20 novembre 2026, richiesta di Stefano): Carla e Bruno Valenti, in attività da anni
//      come Stefano e Alessia (Platino Fondatore, 15 frontali, una linea con una persona al 21%, l'app in uso: 7 caselle), e
//      Nadia Serra, che ha appena iniziato (percorso di partenza finito, Path to Bronze 1 su 3). Tutto con il Path to Bronze
//      nuovo: Dario (3 linee nuove) fa la festa, Gianni (3 linee vecchie) no, Marisa (già al 9% con 3 linee) ha la prossima
//      tappa vera. Dati inventati, nessuna richiesta fuori dal nostro sito, nessun errore; anteprime a 360 px chiaro e scuro.
{
  const c = await browser.newContext({ viewport:{ width:360, height:780 }, locale:"it-IT", timezoneId:"Europe/Rome", reducedMotion:"reduce" });
  const pg = await c.newPage();
  const fuori = [], err = [];
  pg.on("request", r => { if(!r.url().startsWith("http://127.0.0.1:8765/")) fuori.push(r.url()); });
  pg.on("pageerror", e => err.push(String(e))); pg.on("console", m => { if(m.type() === "error") err.push(m.text()); });
  await pg.goto(BASE + "prova/"); await pg.locator(".prova-scelta").waitFor();
  check(await pg.locator(".prova-scelta [data-prova=come][data-k=valenti]").count() === 1 && await pg.locator(".prova-scelta [data-prova=come][data-k=nadia]").count() === 1
    && await pg.locator(".prova-scelta [data-prova=come][data-k=luca]").count() === 1 && await pg.locator(".prova-scelta [data-prova=come][data-k=giulia]").count() === 1,
    "prova: Luca e Giulia come prima, più le due «Pronte da guardare» (Valenti e Nadia)");
  await pg.screenshot({ path:S + "/e2e/105-prova-scelta-light.png", fullPage:true });
  await pg.emulateMedia({ colorScheme:"dark" }); await pg.waitForTimeout(100);
  await pg.screenshot({ path:S + "/e2e/105-prova-scelta-dark.png", fullPage:true });
  await pg.emulateMedia({ colorScheme:"light" });

  // i Valenti: entrando parte la festa di Dario (3 linee nuove), una volta sola
  await pg.click("[data-prova=come][data-k=valenti]");
  await pg.locator(".festa.traguardo").waitFor();
  check((await pg.locator(".festa.traguardo h1").innerText()).replace(/\s+/g, " ") === "Dario ha fatto il suo Path to Bronze!", "prova, Valenti: la festa del Path to Bronze di Dario (3 linee nuove)");
  await pg.locator(".festa.traguardo button[data-act=traguardo-chiudi]").click(); await alObiettivo(pg);
  const card = pg.locator("#app .card.strategia");
  await card.waitFor();
  check((await card.locator(".spread .small").first().innerText()).trim() === "7 caselle" && !(await card.locator(".tappe4").count()),
    "prova, Valenti: Platino Fondatore, 7 caselle e nessuna barra delle tappe");
  const linee = (await card.locator(".linee-strategia").innerText()).replace(/\s+/g, " ");
  check(/Fausto Neri/.test(linee) && /Elena Sanna · in profondità, linea 1/.test(linee) && /altre \d+ senza fatturato/.test(linee),
    "prova, Valenti: le linee che seguono (anche Elena in profondità) e quelle senza fatturato chiuse");
  await card.screenshot({ path:S + "/e2e/105-valenti-light.png" });
  await pg.emulateMedia({ colorScheme:"dark" }); await pg.waitForTimeout(100);
  await card.screenshot({ path:S + "/e2e/105-valenti-dark.png" });
  await pg.emulateMedia({ colorScheme:"light" });
  await card.locator("button[data-act=strategia-apri]").click();
  await pg.locator(".sheet .strategia-intera").waitFor();
  const cas = async n => (await pg.locator(".sheet li.casella", { hasText:n }).innerText()).replace(/\s+/g, " ");
  check((await cas("Gianni Rota")).includes("120 / 100 VP personali") && await pg.locator(".sheet li.casella", { hasText:"Gianni Rota" }).locator(".pallini i.si").count() === 0,
    "prova, Valenti: Gianni ha 3 linee vecchie da 100 VP: nessuna linea nuova");
  check(/Prossima tappa · Bronze Foundation/.test(await cas("Marisa Leone")) && !/Path to Bronze/.test(await cas("Marisa Leone")),
    "prova, Valenti: Marisa, già al 9% con 3 linee, ha la prossima tappa vera");
  await pg.locator(".sheet li.casella", { hasText:"Marisa Leone" }).click();
  await pg.locator("#app .card.aiuta-qualificare").waitFor();
  check((await pg.locator("#app .card.aiuta-qualificare").innerText()).includes("La strada consigliata"), "prova, Valenti: la scheda di Marisa con «Come aiutarlo a qualificare»");
  await pg.click("button[data-act=vista-io]");
  await pg.click(".sezioni-io button[data-sez=guida]");
  await pg.click(".analisi-link[data-act=apri-analisi]");
  await pg.locator(".analisi-riep .linea-forte").waitFor();
  await pg.waitForFunction(() => !document.querySelector(".analisi-riep .linea-forte span").textContent.includes("…"));
  check((await pg.locator(".analisi-riep .linea-forte").innerText()).replace(/\s+/g, " ") === "Fausto Neri linea più forte · ultimi 12 mesi chiusi",
    "prova, Valenti: la linea più forte è Fausto (con Patrizia al 21% dentro), sugli ultimi 12 mesi chiusi");

  // Nadia: ha appena iniziato, il suo Path to Bronze con le linee nuove
  await pg.click(".prova-barra [data-prova=scegli]"); await pg.locator(".prova-scelta").waitFor();
  await pg.click("[data-prova=come][data-k=nadia]"); await pg.locator(".testata h1").waitFor(); await alObiettivo(pg);
  const cn = pg.locator("#app .card.strategia");
  await cn.waitFor();
  check((await cn.locator(".strategia-titolo").innerText()) === "Fai il tuo Path to Bronze" && await cn.locator(".t4.corso").count() === 1,
    "prova, Nadia: «Fai il tuo Path to Bronze», la prima tappa in corso");
  const ln = (await cn.locator(".linee-strategia").innerText()).replace(/\s+/g, " ");
  check(/Ivo Cattani 120 \/ 100 VP/.test(ln) && /Sonia Lanza 60 \/ 100 VP/.test(ln), "prova, Nadia: le sue due linee nuove (120 e 60 VP su 100)");
  check(!(await pg.locator(".card.percorso-partenza").count()), "prova, Nadia: il percorso di partenza è finito (tutta l'app)");
  await cn.screenshot({ path:S + "/e2e/105-nadia-light.png" });
  await pg.emulateMedia({ colorScheme:"dark" }); await pg.waitForTimeout(100);
  await cn.screenshot({ path:S + "/e2e/105-nadia-dark.png" });
  await pg.emulateMedia({ colorScheme:"light" });
  check(await pg.evaluate(() => document.documentElement.scrollWidth <= 360), "prova, Nadia a 360 px: la pagina non scorre di lato");
  check(!fuori.length, "prova, pronte: nessuna richiesta fuori dal nostro sito (" + fuori.slice(0, 2).join(", ") + ")");
  check(!err.length, "prova, pronte: nessun errore (" + err.slice(0, 2).join(" | ") + ")");
  await c.close();
}
// 106. Avvisi degli appuntamenti con l'ora (26 novembre 2026, richiesta di Stefano, migrazione 069). Sotto l'ora «Avvisami»
//      (All'ora · 15 min · 30 min · 1 ora · Altro → 5 min · 2 ore · Il giorno prima · Nessun avviso · Personalizza, al
//      massimo 7 giorni), predefinito dal Profilo (all'inizio 30 minuti); solo per il piano «Avvisami anche il giorno prima»
//      (acceso all'inizio, predefinito dal Profilo). Anche l'incontro con lo sponsor ha l'ora e l'avviso. Il tocco sulla
//      notifica («?apri=contatto|cliente&id=…», «?apri=incontro») apre la scheda giusta, solo se è mia; altrimenti Io.
{
  const ora = new Date().toISOString(), giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const CH = "b6".repeat(16), CH2 = "b7".repeat(16), CH3 = "b8".repeat(16);
  DB.partners.push({ id:"av106", nome:"Ada Avvisi", sponsor_id:"R", stato:"attivo", chiave:CH, codice_invito:"AV106X", codice_amway:"7930001",
    privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, data_iscrizione:giorno(-400) });
  DB.partners.push({ id:"al106", nome:"Altro Partner", sponsor_id:"R", stato:"attivo", chiave:CH2, codice_invito:"AL106X", codice_amway:"7930002",
    privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, data_iscrizione:giorno(-400) });
  DB.partners.push({ id:"nu106", nome:"Nina Nuova", sponsor_id:"R", stato:"attivo", chiave:CH3, codice_invito:"NU106X", codice_amway:"7930003",
    data_iscrizione:giorno(-3), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, conPercorso:true });
  const P = (id, prop, nome, extra) => Object.assign({ id, proprietario:prop, nome, fase:"lista", esito:null, creato_il:ora, prossima_data:null, prossima_ora:null,
    prossima_nota:null, prossima_per:null, prossima_come:null }, extra || {});
  DB.persone = (DB.persone || []).concat([
    P("a1060000-0000-4000-8000-000000000001", "av106", "Carlo Contatto"),
    P("a1060000-0000-4000-8000-000000000002", "av106", "Vecchio Appuntamento", { fase:"invitato", prossima_data:giorno(2), prossima_ora:"10:00:00", prossima_per:"piano" }),
    P("a1060000-0000-4000-8000-000000000003", "av106", "Clara Cliente", { esito:"cliente", fase:"cliente" }),
    P("a1060000-0000-4000-8000-000000000004", "al106", "Persona Di Altri", { prossima_data:giorno(0), prossima_ora:"18:00:00", prossima_per:"contatto" })]);
  const [C1, V1, CL1, ALTRI] = [1, 2, 3, 4].map(n => "a1060000-0000-4000-8000-00000000000" + n);
  const dbP = async (pg, id) => pg.evaluate(id => (window.__DBOUT || window.__DB).persone.find(x => x.id === id), id);
  const dbPartner = async (pg, id) => pg.evaluate(id => (window.__DBOUT || window.__DB).partners.find(x => x.id === id), id);
  const entra = async (q, opz) => { const r = await apri(Object.assign({ viewport:{ width:360, height:780 } }, opz || {}), (q || "") + "#chiave=" + CH);
    await r.page.locator(".testata h1").waitFor(); if(await r.page.locator(".sheet").count()) await r.page.click(".sheet [data-act=chiudi]").catch(() => {}); return r; };
  const apriAgenda = async (pg, nome) => {
    await pg.click("button[data-act=vista-persone]"); await pg.click("button[data-sez=lista]").catch(() => {});
    await pg.locator(".persone li", { hasText:nome }).locator("button.cal").click();
    await pg.locator(".sheet h2", { hasText:"In agenda" }).waitFor(); };
  const box = pg => pg.locator(".sheet fieldset.avvisami");
  const senzaToast = pg => pg.evaluate(() => { const t = document.getElementById("toast"); if(t) t.innerHTML = ""; });

  ({ ctx, page } = await entra());
  // --- l'agenda: «Avvisami» compare solo con l'ora, 30 minuti all'inizio
  await apriAgenda(page, "Carlo Contatto");
  check(await box(page).count() === 1 && !(await box(page).isVisible()), "Avvisami: senza ora non si vede (senza ora nessun avviso)");
  check(!(await page.locator(".sheet").innerText()).includes("30 minuti prima"), "agenda: il vecchio «Ti avvisiamo 30 minuti prima» non c'è più");
  await page.check(`.sheet input[name=quando][value="${giorno(1)}"]`, { force:true });
  await page.fill(".sheet input[name=ora]", "18:30");
  await box(page).waitFor();
  check(await box(page).locator("input[name=avviso][value='30']").isChecked(), "Avvisami: all'inizio 30 minuti");
  check((await box(page).locator(".avvisi-primi").innerText()).replace(/\s+/g, " ").trim() === "All'ora 15 min 30 min 1 ora Altro", "Avvisami: All'ora · 15 min · 30 min · 1 ora · Altro");
  check(!(await box(page).locator(".avvisi-altri").isVisible()) && !(await box(page).locator(".avviso-ieri").isVisible()), "Altro chiuso; niente «giorno prima» se non è un piano");
  const alti = await box(page).locator(".avvisi-primi .chip span, .avvisi-primi .avviso-altro").evaluateAll(l => l.map(e => e.getBoundingClientRect()));
  check(alti.every(r => r.height >= 44) && new Set(alti.map(r => Math.round(r.top))).size === 1, "Avvisami: pulsanti grandi (almeno 44 px) su una riga a 360 px");
  // Altro: la seconda riga, Personalizza
  await box(page).locator("button[data-act=avviso-altro]").click();
  check((await box(page).locator(".avvisi-altri").innerText()).replace(/\s+/g, " ").trim() === "5 min 2 ore Il giorno prima Nessun avviso Personalizza",
    "Altro: 5 min · 2 ore · Il giorno prima · Nessun avviso · Personalizza");
  await box(page).locator("input[name=avviso][value=pers]").check({ force:true });
  check(await box(page).locator(".avviso-pers").isVisible(), "Personalizza: numero e minuti/ore/giorni");
  await box(page).locator("input[name=avviso_n]").fill("8"); await box(page).locator("select[name=avviso_u]").selectOption("1440");
  await page.click(".sheet button.primary");
  await page.locator(".sheet .errore", { hasText:"al massimo 7 giorni" }).waitFor();
  check(true, "Personalizza: più di 7 giorni non si salva");
  await box(page).locator("input[name=avviso_n]").fill("3"); await box(page).locator("select[name=avviso_u]").selectOption("60");
  await page.click(".sheet button.primary"); await page.locator(".sheet").waitFor({ state:"detached" });
  let x = await dbP(page, C1);
  check(x.prossima_ora === "18:30" && x.prossima_avviso === 180 && x.prossima_giorno_prima === false, "Personalizza 3 ore: salvato con l'appuntamento (180 minuti, niente giorno prima)");
  // riaperto: Personalizza con 3 ore
  await page.locator(".persone li", { hasText:"Carlo Contatto" }).locator("button.cal").click(); await page.locator(".sheet h2", { hasText:"In agenda" }).waitFor();
  check(await box(page).locator("input[name=avviso][value=pers]").isChecked() && await box(page).locator("input[name=avviso_n]").inputValue() === "3"
    && await box(page).locator("select[name=avviso_u]").inputValue() === "60" && await box(page).locator(".avvisi-altri").isVisible(), "riaperto: Personalizza, 3 ore");
  // il piano: l'interruttore del giorno prima, acceso all'inizio
  await page.check(".sheet input[name=per][value=piano]", { force:true });
  check(await box(page).locator(".avviso-ieri").isVisible() && await box(page).locator("input[name=avviso_ieri]").isChecked(), "piano: «Avvisami anche il giorno prima», acceso");
  await box(page).locator("input[name=avviso][value='1440']").check({ force:true });
  check(!(await box(page).locator(".avviso-ieri").isVisible()), "piano con avviso «Il giorno prima»: niente secondo interruttore");
  await box(page).locator("input[name=avviso][value='60']").check({ force:true });
  check(await box(page).locator(".avviso-ieri").isVisible(), "piano con 1 ora: l'interruttore torna");
  await senzaToast(page);
  await page.locator(".sheet .sheet-box").screenshot({ path:S + "/e2e/106-agenda-light.png" });
  await page.emulateMedia({ colorScheme:"dark" }); await page.waitForTimeout(100);
  await page.locator(".sheet .sheet-box").screenshot({ path:S + "/e2e/106-agenda-dark.png" });
  await page.emulateMedia({ colorScheme:"light" });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "agenda con Avvisami a 360 px: niente scorrimento di lato");
  await page.click(".sheet button.primary"); await page.locator(".sheet").waitFor({ state:"detached" });
  x = await dbP(page, C1);
  check(x.prossima_per === "piano" && x.prossima_avviso === 60 && x.prossima_giorno_prima === true, "piano salvato: 1 ora e il giorno prima");
  // follow-up: niente giorno prima; Nessun avviso
  await page.locator(".persone li", { hasText:"Carlo Contatto" }).locator("button.cal").click(); await page.locator(".sheet h2", { hasText:"In agenda" }).waitFor();
  await page.check(".sheet input[name=per][value=followup]", { force:true });
  check(!(await box(page).locator(".avviso-ieri").isVisible()), "follow-up: niente «giorno prima»");
  await box(page).locator("button[data-act=avviso-altro]").isVisible();
  if(!(await box(page).locator(".avvisi-altri").isVisible())) await box(page).locator("button[data-act=avviso-altro]").click();
  await box(page).locator("input[name=avviso][value='-1']").check({ force:true });
  await page.click(".sheet button.primary"); await page.locator(".sheet").waitFor({ state:"detached" });
  x = await dbP(page, C1);
  check(x.prossima_per === "followup" && x.prossima_avviso === -1 && x.prossima_giorno_prima === false, "follow-up con «Nessun avviso»: salvato -1, niente giorno prima");
  // un appuntamento salvato prima della 069: 30 minuti, senza secondo avviso
  await page.locator(".persone li", { hasText:"Vecchio Appuntamento" }).locator("button.cal").click(); await page.locator(".sheet h2", { hasText:"In agenda" }).waitFor();
  check(await box(page).isVisible() && await box(page).locator("input[name=avviso][value='30']").isChecked() && !(await box(page).locator("input[name=avviso_ieri]").isChecked()),
    "appuntamento di prima: 30 minuti e il giorno prima spento");
  await page.click(".sheet [data-act=chiudi]");

  // --- il Profilo: avviso predefinito e il giorno prima per i piani
  await page.click("button[data-act=vista-io]");
  await page.click("[data-act=vista-profilo]");
  const vp = page.locator("button.voce-profilo[data-act=avviso-predefinito]");
  check((await vp.innerText()).replace(/\s+/g, " ").includes("Avviso predefinito degli appuntamenti 30 minuti prima"), "Profilo: «Avviso predefinito degli appuntamenti», 30 minuti prima");
  const ip = page.locator("button.interruttore[data-act=avviso-piano-ieri]");
  check((await ip.innerText()).includes("Avviso il giorno prima per i piani") && await ip.getAttribute("aria-checked") === "true", "Profilo: «Avviso il giorno prima per i piani», acceso");
  await senzaToast(page);
  await page.locator(".card.voci-profilo").screenshot({ path:S + "/e2e/106-profilo-light.png" });
  await page.emulateMedia({ colorScheme:"dark" }); await page.waitForTimeout(100);
  await page.locator(".card.voci-profilo").screenshot({ path:S + "/e2e/106-profilo-dark.png" });
  await page.emulateMedia({ colorScheme:"light" });
  await vp.click(); await page.locator(".sheet h2", { hasText:"Avviso predefinito" }).waitFor();
  check(await box(page).isVisible() && await box(page).locator("input[name=avviso][value='30']").isChecked(), "Profilo: il foglio con le stesse scelte");
  await box(page).locator("input[name=avviso][value='15']").check({ force:true });
  await page.click(".sheet button.primary"); await page.locator(".sheet").waitFor({ state:"detached" });
  await ip.click(); await page.waitForTimeout(200);
  let pa = await dbPartner(page, "av106");
  check(pa.avviso_predefinito === 15 && pa.avviso_piano_ieri === false && (await vp.innerText()).includes("15 minuti prima") && await ip.getAttribute("aria-checked") === "false",
    "Profilo: predefinito 15 minuti, giorno prima per i piani spento (salvati)");
  // un appuntamento nuovo parte dai predefiniti
  await page.click("button[data-act=profilo-indietro]").catch(() => {});
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=clienti]");
  await page.locator(".persone li", { hasText:"Clara Cliente" }).locator("button.cal").click(); await page.locator(".sheet h2", { hasText:"In agenda" }).waitFor();
  await page.check(`.sheet input[name=quando][value="${giorno(1)}"]`, { force:true });
  await page.fill(".sheet input[name=ora]", "11:00");
  check(await box(page).locator("input[name=avviso][value='15']").isChecked() && !(await box(page).locator(".avviso-ieri").isVisible()), "nuovo appuntamento: parte dal predefinito (15 min); cliente: niente piano");
  await page.click(".sheet button.primary"); await page.locator(".sheet").waitFor({ state:"detached" });
  x = await dbP(page, CL1);
  check(x.prossima_avviso === 15 && x.prossima_ora === "11:00", "cliente: avviso 15 minuti salvato");
  await page.click("button[data-sez=lista]");
  await page.locator(".persone li", { hasText:"Carlo Contatto" }).locator("button.cal").click(); await page.locator(".sheet h2", { hasText:"In agenda" }).waitFor();
  await page.fill(".sheet input[name=ora]", ""); await page.fill(".sheet input[name=ora]", "20:00");
  await page.check(".sheet input[name=per][value=piano]", { force:true });
  check(await box(page).locator(".avviso-ieri").isVisible(), "piano: l'interruttore c'è");
  await page.click(".sheet [data-act=chiudi]");
  await sync(page); await ctx.close();

  // --- il tocco sulla notifica
  ({ ctx, page } = await entra("?apri=contatto&id=" + C1));
  await page.waitForTimeout(300);
  let s = await page.evaluate(() => ({ v:GROWUP_TEST.st.vista, p:GROWUP_TEST.st.personaId, sez:GROWUP_TEST.st.sezPersone, q:location.search }));
  check(s.v === "persone" && s.p === "a1060000-0000-4000-8000-000000000001" && s.sez === "lista" && s.q === "", "tocco su un avviso della Lista: si apre la scheda del contatto (e l'indirizzo si pulisce)");
  check((await page.locator("#app").innerText()).includes("Carlo Contatto"), "la scheda del contatto si vede");
  await ctx.close();
  ({ ctx, page } = await entra("?apri=cliente&id=" + CL1));
  await page.waitForTimeout(300);
  s = await page.evaluate(() => ({ v:GROWUP_TEST.st.vista, p:GROWUP_TEST.st.personaId, sez:GROWUP_TEST.st.sezPersone }));
  check(s.v === "persone" && s.p === "a1060000-0000-4000-8000-000000000003" && s.sez === "clienti", "tocco su un avviso di un cliente: la scheda del cliente");
  await ctx.close();
  ({ ctx, page } = await entra("?apri=contatto&id=" + ALTRI));
  await page.waitForTimeout(300);
  s = await page.evaluate(() => ({ v:GROWUP_TEST.st.vista, p:GROWUP_TEST.st.personaId }));
  check(s.v === "io" && !s.p && !(await page.locator("#app").innerText()).includes("Persona Di Altri"), "l'id di un contatto di un altro partner non apre niente: Io");
  await ctx.close();
  ({ ctx, page } = await entra("?apri=cliente&id=a1060000-0000-4000-8000-0000000000ff"));
  await page.waitForTimeout(300);
  s = await page.evaluate(() => ({ v:GROWUP_TEST.st.vista, p:GROWUP_TEST.st.personaId, lista:!!document.querySelector("#app .oggi-lista") }));
  check(s.v === "io" && !s.p && s.lista, "scheda cancellata: si apre Io con la lista di oggi");
  await ctx.close();
  ({ ctx, page } = await entra("?apri=incontro"));
  await page.waitForTimeout(300);
  check(await page.evaluate(() => GROWUP_TEST.st.vista === "io" && !GROWUP_TEST.st.percorsoFase), "incontro, a partenza finita: Io");
  await ctx.close();

  // --- l'incontro con lo sponsor: ora facoltativa e Avvisami; il tocco apre il percorso sulla fase dell'incontro
  const entraNina = async q => { const r = await apri({ viewport:{ width:360, height:780 } }, (q || "") + "#chiave=" + CH3);
    await r.page.getByText("Ciao Nina").waitFor(); if(await r.page.locator(".sheet").count()) await r.page.click(".sheet [data-act=chiudi]").catch(() => {}); return r; };
  ({ ctx, page } = await entraNina());
  await page.click(".oggi-lista button[data-act=incontro-fissa]");
  await page.locator(".sheet h2", { hasText:"Il primo incontro con il tuo sponsor" }).waitFor();
  check(!(await box(page).isVisible()), "incontro: senza ora niente Avvisami");
  await page.check(`.sheet input[name=quando][value="${giorno(1)}"]`, { force:true });
  await page.fill(".sheet input[name=ora]", "18:00");
  await box(page).locator("input[name=avviso][value='60']").check({ force:true });
  check(!(await box(page).locator(".avviso-ieri").count()), "incontro: niente «giorno prima» (solo per il piano)");
  await senzaToast(page);
  await page.locator(".sheet .sheet-box").screenshot({ path:S + "/e2e/106-incontro-light.png" });
  await page.emulateMedia({ colorScheme:"dark" }); await page.waitForTimeout(100);
  await page.locator(".sheet .sheet-box").screenshot({ path:S + "/e2e/106-incontro-dark.png" });
  await page.emulateMedia({ colorScheme:"light" });
  await page.click(".sheet button.primary");
  await page.getByText("Primo incontro con lo sponsor: domani alle 18:00").waitFor();
  pa = await dbPartner(page, "nu106");
  check(pa.incontro_sponsor === giorno(1) && pa.incontro_sponsor_ora === "18:00" && pa.incontro_avviso === 60, "incontro: giorno, ora e avviso salvati");
  check((await page.locator(".percorso-l li", { hasText:"Primo incontro" }).innerText()).includes("fissato per domani alle 18:00"), "percorso: «fissato per domani alle 18:00»");
  await sync(page); await ctx.close();
  // 30 nomi: la fase in corso diventa il primo ordine; il tocco sull'avviso apre comunque la fase dell'incontro
  DB.persone = DB.persone.concat(Array.from({ length:30 }, (_, i) => P("nu106n" + i, "nu106", "Nome Nina " + (i + 1))));
  ({ ctx, page } = await entraNina("?apri=incontro"));
  await page.waitForTimeout(300);
  const pc = page.locator(".card.percorso-partenza");
  check((await pc.locator(".fase-titolo").innerText()).trim() === "Partenza con lo sponsor" && (await pc.innerText()).includes("fissato per domani alle 18:00")
    && await pc.locator("button[data-act=percorso-fase-corso]").count() === 1, "tocco sull'avviso dell'incontro: il percorso aperto sulla fase dell'incontro");
  await pc.locator("button[data-act=percorso-fase-corso]").click();
  check((await pc.locator(".fase-titolo").innerText()).trim() === "Il primo ordine", "«Fase in corso ›» torna al primo ordine");
  await ctx.close();
  DB.persone = DB.persone.filter(p => !String(p.id).startsWith("nu106n"));

  // --- la versione di prova: le stesse scelte
  {
    const c = await browser.newContext({ viewport:{ width:360, height:780 }, locale:"it-IT", timezoneId:"Europe/Rome", reducedMotion:"reduce" });
    const pg = await c.newPage(); const err = [];
    pg.on("pageerror", e => err.push(String(e))); pg.on("dialog", d => d.accept());
    await pg.addLocatorHandler(pg.locator(".festa.traguardo"), async t => { await t.locator("button[data-act=traguardo-chiudi]").click(); });
    await pg.goto(BASE + "prova/"); await pg.locator(".prova-scelta").waitFor();
    await pg.click("[data-prova=come][data-k=giulia]"); await pg.getByText("ti diamo il benvenuto in Growup").waitFor();
    await pg.click(".prova-barra [data-prova=due-mesi]"); await pg.locator("button[data-act=vista-persone]").waitFor();
    await pg.click("button[data-act=vista-persone]"); await pg.click("button[data-sez=lista]").catch(() => {});
    await pg.locator(".persone li button.cal").first().click(); await pg.locator(".sheet h2", { hasText:"In agenda" }).waitFor();
    await pg.check(".sheet input[name=quando]", { force:true }).catch(() => {});
    await pg.fill(".sheet input[name=ora]", "19:00");
    await pg.locator(".sheet fieldset.avvisami").waitFor();
    await pg.locator(".sheet input[name=avviso][value='15']").check({ force:true });
    await pg.check(".sheet input[name=per][value=piano]", { force:true });
    check(await pg.locator(".sheet .avviso-ieri").isVisible(), "prova: Avvisami e il giorno prima per il piano");
    await pg.click(".sheet button.primary"); await pg.locator(".sheet").waitFor({ state:"detached" });
    check(await pg.evaluate(() => (window.__DB.persone || []).some(p => p.proprietario === "G" && p.prossima_avviso === 15 && p.prossima_giorno_prima === true)),
      "prova: l'avviso si salva");
    await pg.click("button[data-act=vista-io]"); await pg.click("[data-act=vista-profilo]");
    check(await pg.locator("button[data-act=avviso-predefinito]").count() === 1 && await pg.locator("button[data-act=avviso-piano-ieri]").count() === 1,
      "prova: nel Profilo le due voci degli avvisi");
    check(!err.length, "prova, avvisi: nessun errore (" + err.slice(0, 2).join(" | ") + ")");
    await c.close();
  }
  DB.partners = DB.partners.filter(p => !["av106", "al106", "nu106"].includes(p.id));
  DB.persone = DB.persone.filter(p => !String(p.id).startsWith("a106"));
}

// 107. I fogli dal basso si chiudono tirando giù (26 novembre 2026, richiesta di Stefano). In cima a ogni foglio la barretta
//      (area da toccare di almeno 24 px, centrata); tirando giù la barretta, o il contenuto quando è in cima, il foglio segue
//      il dito: oltre un terzo dell'altezza o con un gesto veloce si chiude, altrimenti torna su; toccare la barretta chiude.
//      Con qualcosa di scritto prima «Vuoi uscire senza salvare?». Lo scorrimento normale, i movimenti di lato e il gesto
//      Indietro dai bordi non cambiano. Con «riduci animazioni» niente animazioni. Chrome (tocchi veri, come Android) e
//      WebKit (come Safari su iPhone, se il motore è installato: WEBKIT_PATH, vedi test/LEGGIMI.md).
{
  const ora = new Date().toISOString(), CH = "c7".repeat(16);
  DB.partners.push({ id:"fo107", nome:"Fabio Fogli", sponsor_id:"R", stato:"attivo", chiave:CH, codice_invito:"FO107X", codice_amway:"7940001",
    privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, data_iscrizione:"2024-01-10" });
  DB.persone = (DB.persone || []).concat([{ id:"b1070000-0000-4000-8000-000000000001", proprietario:"fo107", nome:"Tina Tira", fase:"lista", esito:null,
    creato_il:ora, prossima_data:null, prossima_ora:null, prossima_nota:null, prossima_per:null, prossima_come:null }]);
  const apriAgenda = async pg => {
    if(await pg.locator(".sheet").count()) return;
    await pg.locator(".persone li", { hasText:"Tina Tira" }).locator("button.cal").click();
    await pg.locator(".sheet h2", { hasText:"In agenda" }).waitFor(); await pg.waitForTimeout(350); };
  const aperto = pg => pg.locator("#sheet .sheet-box").count();
  const entra = async (opz, br) => {
    const r = await apri(Object.assign({ viewport:{ width:360, height:640 }, hasTouch:true, isMobile:true }, opz || {}), "#chiave=" + CH);
    await r.page.locator(".testata h1").waitFor(); if(await r.page.locator(".sheet").count()) await r.page.click(".sheet [data-act=chiudi]").catch(() => {});
    await r.page.click("button[data-act=vista-persone]"); await r.page.click("button[data-sez=lista]").catch(() => {});
    return r; };
  /* tocchi veri di Chrome (CDP): da (x, y) a (x + dx, y + dy) in n passi, ms tra un passo e l'altro */
  const trascinaCdp = async (pg, cdp, x, y, dx, dy, n, ms) => {
    await cdp.send("Input.dispatchTouchEvent", { type:"touchStart", touchPoints:[{ x, y }] });
    for(let i = 1; i <= n; i++){ await cdp.send("Input.dispatchTouchEvent", { type:"touchMove", touchPoints:[{ x:x + dx * i / n, y:y + dy * i / n }] }); if(ms) await pg.waitForTimeout(ms); }
    await cdp.send("Input.dispatchTouchEvent", { type:"touchEnd", touchPoints:[] }); await pg.waitForTimeout(350); };
  const sopra = async (pg, sel) => pg.locator(sel).first().evaluate(e => { const r = e.getBoundingClientRect(); return { x:r.left + r.width / 2, y:r.top + r.height / 2 }; });
  const altezza = pg => pg.locator("#sheet .sheet-box").evaluate(e => e.offsetHeight);

  ({ ctx, page } = await entra({ reducedMotion:"no-preference" }));
  const cdp = await ctx.newCDPSession(page);
  // la barretta in tutti i fogli
  await apriAgenda(page);
  const m = await page.locator("#sheet .sheet-maniglia").evaluate(e => { const r = e.getBoundingClientRect(), b = e.closest(".sheet-box").getBoundingClientRect(),
    i = e.querySelector("i").getBoundingClientRect(); return { h:r.height, centro:Math.abs((i.left + i.width / 2) - (b.left + b.width / 2)), primo:e === e.parentNode.firstElementChild }; });
  check(m.h >= 24 && m.centro <= 1 && m.primo, `la barretta in cima al foglio, centrata, area alta almeno 24 px (${JSON.stringify(m)})`);
  await page.locator("#sheet .sheet-box").screenshot({ path:S + "/e2e/107-barretta-light.png" });
  await page.emulateMedia({ colorScheme:"dark" }); await page.waitForTimeout(100);
  await page.locator("#sheet .sheet-box").screenshot({ path:S + "/e2e/107-barretta-dark.png" });
  await page.emulateMedia({ colorScheme:"light" });
  // toccare la barretta chiude
  await page.locator("#sheet .sheet-maniglia").tap(); await page.waitForTimeout(300);
  check(!(await aperto(page)), "toccare la barretta chiude il foglio");
  // tirare giù la barretta poco: torna su; oltre un terzo: si chiude
  await apriAgenda(page);
  let h = await altezza(page), p0 = await sopra(page, "#sheet .sheet-maniglia");
  await trascinaCdp(page, cdp, p0.x, p0.y, 0, h * 0.2, 10, 30);
  check(await aperto(page) && await page.locator("#sheet .sheet-box").evaluate(e => !e.style.transform), "tirata poco (un quinto): il foglio torna su");
  await cdp.send("Input.dispatchTouchEvent", { type:"touchStart", touchPoints:[{ x:p0.x, y:p0.y }] });
  for(let i = 1; i <= 8; i++){ await cdp.send("Input.dispatchTouchEvent", { type:"touchMove", touchPoints:[{ x:p0.x, y:p0.y + h * 0.3 * i / 8 }] }); await page.waitForTimeout(30); }
  const segue = await page.locator("#sheet .sheet-box").evaluate(e => e.getBoundingClientRect().top);
  await cdp.send("Input.dispatchTouchEvent", { type:"touchEnd", touchPoints:[] }); await page.waitForTimeout(350);
  check(segue > p0.y + h * 0.15, "mentre si tira, il foglio segue il dito");
  check(await aperto(page), "lasciato a meno di un terzo: resta aperto");
  await trascinaCdp(page, cdp, p0.x, p0.y, 0, h * 0.45, 12, 30);
  check(!(await aperto(page)), "tirata oltre un terzo dell'altezza: il foglio si chiude");
  // gesto veloce
  await apriAgenda(page); p0 = await sopra(page, "#sheet .sheet-maniglia");
  await trascinaCdp(page, cdp, p0.x, p0.y, 0, 90, 3, 10);
  check(!(await aperto(page)), "gesto veloce verso il basso (90 px): il foglio si chiude");
  // il contenuto in cima: tirandolo giù si chiude
  await apriAgenda(page); h = await altezza(page); p0 = await sopra(page, "#sheet .sheet-box h2");
  await trascinaCdp(page, cdp, p0.x, p0.y, 0, h * 0.45, 12, 30);
  check(!(await aperto(page)), "contenuto già in cima, tirato giù oltre un terzo: il foglio si chiude");
  // lo scorrimento normale: verso l'alto scorre, il foglio resta; non in cima, verso il basso scorre e basta
  await apriAgenda(page); p0 = await sopra(page, "#sheet .sheet-box legend");
  await trascinaCdp(page, cdp, p0.x, p0.y + 200, 0, -200, 10, 20);
  const scorso = await page.locator("#sheet .sheet-box").evaluate(e => e.scrollTop);
  check(await aperto(page) && scorso > 50, `trascinando verso l'alto il foglio scorre e resta aperto (scrollTop ${scorso})`);
  p0 = await sopra(page, "#sheet .sheet-box legend");
  await trascinaCdp(page, cdp, 180, 200, 0, 120, 10, 20);
  const dopo = await page.locator("#sheet .sheet-box").evaluate(e => ({ y:e.scrollTop, t:e.style.transform }));
  check(await aperto(page) && dopo.y < scorso && !dopo.t, `non in cima: trascinando giù scorre il contenuto, il foglio non si chiude (${JSON.stringify(dopo)})`);
  await page.locator("#sheet .sheet-box").evaluate(e => { e.scrollTop = 0; });
  // di lato e dal bordo: niente
  p0 = await sopra(page, "#sheet .sheet-box h2");
  await trascinaCdp(page, cdp, 60, p0.y, 200, 40, 10, 20);
  check(await aperto(page), "un movimento di lato non chiude il foglio");
  await trascinaCdp(page, cdp, 8, p0.y, 0, 300, 10, 20);
  check(await aperto(page) && await page.locator("#sheet .sheet-box").evaluate(e => !e.style.transform), "dal bordo sinistro (gesto Indietro del telefono): il foglio non si muove");
  // Indietro del telefono: chiude come prima
  await page.goBack(); await page.waitForTimeout(300);
  check(!(await aperto(page)), "il tasto Indietro del telefono chiude ancora il foglio");
  // con qualcosa di scritto: prima la domanda
  await apriAgenda(page);
  await page.fill("#sheet input[name=nota]", "da ricordare");
  p0 = await sopra(page, "#sheet .sheet-maniglia"); h = await altezza(page);
  await trascinaCdp(page, cdp, p0.x, p0.y, 0, h * 0.5, 12, 30);
  const domanda = page.locator(".domanda-uscita");
  check(await domanda.count() === 1 && (await domanda.innerText()).includes("Vuoi uscire senza salvare?") && await aperto(page)
    && await page.locator("#sheet input[name=nota]").inputValue() === "da ricordare", "modulo scritto: «Vuoi uscire senza salvare?» e il foglio resta su con quello che hai scritto");
  await page.screenshot({ path:S + "/e2e/107-domanda-light.png" });
  await page.click(".domanda-uscita [data-act=uscita-annulla]");
  check(await aperto(page) && await page.locator("#sheet input[name=nota]").inputValue() === "da ricordare", "«Annulla»: si resta nel foglio");
  await page.locator("#sheet .sheet-maniglia").tap(); await page.waitForTimeout(200);
  check(await domanda.count() === 1, "toccare la barretta con il modulo scritto: anche qui la domanda");
  await page.click(".domanda-uscita [data-act=uscita-esci]"); await page.waitForTimeout(300);
  check(!(await aperto(page)), "«Esci»: il foglio si chiude");
  // con le animazioni: tornando su il foglio si muove
  await apriAgenda(page); p0 = await sopra(page, "#sheet .sheet-maniglia");
  await cdp.send("Input.dispatchTouchEvent", { type:"touchStart", touchPoints:[{ x:p0.x, y:p0.y }] });
  for(let i = 1; i <= 6; i++){ await cdp.send("Input.dispatchTouchEvent", { type:"touchMove", touchPoints:[{ x:p0.x, y:p0.y + 15 * i }] }); await page.waitForTimeout(40); }
  await cdp.send("Input.dispatchTouchEvent", { type:"touchEnd", touchPoints:[] });
  check(await page.locator("#sheet .sheet-box").evaluate(e => e.getAnimations().length > 0), "con le animazioni: il foglio torna su con un movimento");
  await page.waitForTimeout(400);
  await page.locator("#sheet .sheet-maniglia").tap(); await page.waitForTimeout(300);
  // tutti i fogli: anche quello del Profilo
  await page.click("button[data-act=vista-profilo]"); await page.click("button[data-act=avviso-predefinito]");
  await page.locator(".sheet h2", { hasText:"Avviso predefinito" }).waitFor();
  check(await page.locator("#sheet .sheet-maniglia").count() === 1, "anche gli altri fogli hanno la barretta (Avviso predefinito)");
  await ctx.close();

  // «riduci animazioni»: niente animazioni, il foglio torna su o si chiude di colpo
  ({ ctx, page } = await entra({ reducedMotion:"reduce" }));
  const cdp2 = await ctx.newCDPSession(page);
  await apriAgenda(page); p0 = await sopra(page, "#sheet .sheet-maniglia");
  await cdp2.send("Input.dispatchTouchEvent", { type:"touchStart", touchPoints:[{ x:p0.x, y:p0.y }] });
  for(let i = 1; i <= 6; i++){ await cdp2.send("Input.dispatchTouchEvent", { type:"touchMove", touchPoints:[{ x:p0.x, y:p0.y + 15 * i }] }); await page.waitForTimeout(40); }
  await cdp2.send("Input.dispatchTouchEvent", { type:"touchEnd", touchPoints:[] });
  check(await page.locator("#sheet .sheet-box").evaluate(e => e.getAnimations().length === 0 && !e.style.transform), "riduci animazioni: torna su senza animazione");
  h = await altezza(page);
  await trascinaCdp(page, cdp2, p0.x, p0.y, 0, h * 0.5, 10, 20);
  check(!(await aperto(page)) && !(await page.locator("body > .sheet").count()), "riduci animazioni: si chiude senza il foglio che scende");
  await ctx.close();

  // con il mouse (computer): si trascina la barretta
  ({ ctx, page } = await entra({ hasTouch:false, isMobile:false }));
  await apriAgenda(page); p0 = await sopra(page, "#sheet .sheet-maniglia"); h = await altezza(page);
  await page.mouse.move(p0.x, p0.y); await page.mouse.down(); await page.mouse.move(p0.x, p0.y + h * 0.5, { steps:12 }); await page.mouse.up(); await page.waitForTimeout(300);
  check(!(await aperto(page)), "con il mouse: trascinando la barretta il foglio si chiude");
  await ctx.close();

  // WebKit, come Safari su iPhone (eventi di tocco creati nella pagina: WebKit su Linux non ha i tocchi del telefono)
  const wkPath = process.env.WEBKIT_PATH || "";
  if(!wkPath || !fs.existsSync(wkPath)) console.log("ATTENZIONE: WebKit non trovato (WEBKIT_PATH), prova Safari saltata: vedi test/LEGGIMI.md");
  else {
    const { webkit } = await import("/opt/node22/lib/node_modules/playwright/index.mjs");
    const wb = await webkit.launch({ executablePath:wkPath });
    const wc = await wb.newContext({ viewport:{ width:360, height:640 }, hasTouch:true, isMobile:true, locale:"it-IT", timezoneId:"Europe/Rome", reducedMotion:"reduce" });
    await wc.route(/cdn\.jsdelivr\.net/, r => r.abort());
    await wc.route(/challenges\.cloudflare\.com/, r => r.fulfill({ contentType:"text/javascript", body:
      "window.turnstile={render:function(el,o){el.textContent='captcha';setTimeout(function(){o.callback('tok-prova')},50)}};" }));
    const wp = await wc.newPage(); const werr = [];
    wp.on("pageerror", e => werr.push(String(e))); wp.on("dialog", d => d.accept());
    await wp.addInitScript(([db, mk]) => { window.__DB = db; window.GROWUP_TEST = {}; eval(mk); }, [DB, mock]);
    await wp.goto(BASE + "#chiave=" + CH); await wp.locator(".testata h1").waitFor();
    if(await wp.locator(".sheet").count()) await wp.click(".sheet [data-act=chiudi]").catch(() => {});
    await wp.click("button[data-act=vista-persone]"); await wp.click("button[data-sez=lista]").catch(() => {});
    const tira = (sel, dx, dy, n, y0) => wp.evaluate(([sel, dx, dy, n, y0]) => new Promise(ok => {
      const el = document.querySelector(sel), r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = y0 != null ? y0 : r.top + r.height / 2;
      const ev = (tipo, px, py) => { const t = { identifier:1, target:el, clientX:px, clientY:py, pageX:px, pageY:py };
        const e = new Event(tipo, { bubbles:true, cancelable:true });
        Object.defineProperty(e, "touches", { value:tipo === "touchend" ? [] : [t] }); Object.defineProperty(e, "changedTouches", { value:[t] });
        el.dispatchEvent(e); return e.defaultPrevented; };
      ev("touchstart", x, y); let i = 0, bloccati = 0;
      const passo = () => { i++; if(ev("touchmove", x + dx * i / n, y + dy * i / n)) bloccati++;
        if(i < n) setTimeout(passo, 25); else { ev("touchend", x + dx, y + dy); setTimeout(() => ok(bloccati), 250); } };
      setTimeout(passo, 25); }), [sel, dx, dy, n, y0]);
    const wAperto = () => wp.locator("#sheet .sheet-box").count();
    const wAgenda = async () => { await wp.locator(".persone li", { hasText:"Tina Tira" }).locator("button.cal").click(); await wp.locator(".sheet h2", { hasText:"In agenda" }).waitFor(); };
    await wAgenda();
    const wm = await wp.locator("#sheet .sheet-maniglia").evaluate(e => e.getBoundingClientRect().height);
    check(wm >= 24, "Safari (WebKit): la barretta c'è, alta almeno 24 px");
    const wh = await wp.locator("#sheet .sheet-box").evaluate(e => e.offsetHeight);
    await tira("#sheet .sheet-maniglia", 0, wh * 0.2, 8);
    check(await wAperto() === 1, "Safari: tirata poco, il foglio torna su");
    const bloccati = await tira("#sheet .sheet-maniglia", 0, wh * 0.5, 10);
    check(!(await wAperto()) && bloccati > 0, "Safari: tirata oltre un terzo, il foglio si chiude (e la pagina sotto non scorre)");
    await wAgenda();
    await tira("#sheet .sheet-box h2", 0, wh * 0.5, 10);
    check(!(await wAperto()), "Safari: il contenuto in cima, tirato giù, chiude il foglio");
    await wAgenda();
    await wp.locator("#sheet .sheet-box").evaluate(e => { e.scrollTop = 150; });
    const nb = await tira("#sheet .sheet-box legend", 0, wh * 0.5, 10);
    check(await wAperto() === 1 && nb === 0, "Safari: con il contenuto non in cima il gesto è dello scorrimento, il foglio resta");
    await wp.locator("#sheet .sheet-box").evaluate(e => { e.scrollTop = 0; });
    await wp.locator("#sheet .sheet-box").evaluate(e => { e.scrollTop = 0; });
    const bordo = await wp.evaluate(() => new Promise(ok => { const el = document.querySelector("#sheet .sheet-box h2");
      const ev = (tipo, py) => { const t = { identifier:1, target:el, clientX:6, clientY:py }; const e = new Event(tipo, { bubbles:true, cancelable:true });
        Object.defineProperty(e, "touches", { value:tipo === "touchend" ? [] : [t] }); Object.defineProperty(e, "changedTouches", { value:[t] }); el.dispatchEvent(e); };
      ev("touchstart", 150); for(let i = 1; i <= 10; i++) ev("touchmove", 150 + i * 40); ev("touchend", 550); setTimeout(() => ok(!!document.querySelector("#sheet .sheet-box")), 200); }));
    check(bordo, "Safari: dal bordo sinistro (gesto Indietro) il foglio non si chiude");
    await wp.fill("#sheet input[name=nota]", "scritto");
    await tira("#sheet .sheet-maniglia", 0, wh * 0.5, 10);
    check(await wAperto() === 1 && (await wp.locator(".domanda-uscita").innerText()).includes("Vuoi uscire senza salvare?"), "Safari: modulo scritto, prima la domanda");
    await wp.click(".domanda-uscita [data-act=uscita-esci]"); await wp.waitForTimeout(200);
    check(!(await wAperto()), "Safari: «Esci» chiude");
    await wAgenda();
    await wp.locator("#sheet .sheet-box").screenshot({ path:S + "/e2e/107-safari-light.png" });
    check(!werr.length, "Safari: nessun errore (" + werr.slice(0, 2).join(" | ") + ")");
    await wb.close();
  }
  DB.partners = DB.partners.filter(p => p.id !== "fo107");
  DB.persone = DB.persone.filter(p => p.proprietario !== "fo107");
}

// 109. La mia struttura: un solo pulsante «Contrai tutto» / «Espandi tutto» accanto al titolo (26 novembre 2026, richiesta
//      di Stefano). Contratto: restano solo le linee frontali (con i loro gruppi chiusi); espanso: tutto il gruppo. Usa i rami
//      chiusi di sempre (st.chiusi). Non va a capo a 360 px; il «?» lo spiega.
{
  const id = n => "a4000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0"), ora = new Date().toISOString();
  DB.partners.push({ id:id(10), nome:"Sergio Struttura", sponsor_id:"R", stato:"attivo", codice_invito:"SS109X", codice_amway:"7960010",
    chiave:"d9".repeat(16), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, data_iscrizione:"2024-01-10" });
  const sotto = (n, nome, sp) => DB.partners.push({ id:id(n), nome, sponsor_id:id(sp), stato:"gestito", gestore_id:id(sp), codice_invito:"SS" + n + "XX",
    codice_amway:"79600" + n, partenza_confermata_il:ora, creato_il:ora, data_iscrizione:"2024-03-01" });
  sotto(11, "Anna Frontale", 10); sotto(12, "Bruno Frontale", 10); sotto(13, "Carla Frontale", 10);
  sotto(21, "Dario Sotto", 11); sotto(22, "Elsa Sotto", 21); sotto(23, "Fede Sotto", 12);
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + "d9".repeat(16)));
  await page.locator(".testata h1").waitFor(); if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]").catch(() => {});
  await page.click("button[data-act=vista-gruppo]");
  const b = page.locator(".titolo-struttura button[data-act=struttura-tutto]");
  await b.waitFor();
  const visibili = async () => (await page.locator(".albero.struttura li.liv:not(.piegato) .nome").allInnerTexts()).map(x => x.split("\n")[0].trim());
  const geo = await page.evaluate(() => { const r = e => e.getBoundingClientRect(), t = document.querySelector(".titolo-struttura"),
    e = t.querySelector(".eyebrow"), x = t.querySelector("[data-act=struttura-tutto]");
    return { stessaRiga:Math.abs((r(e).top + r(e).height / 2) - (r(x).top + r(x).height / 2)) < 12, unaRiga:r(x).height < 48, dentro:r(x).right <= r(t).right + 1 }; });
  check((await b.innerText()).trim() === "Contrai tutto" && geo.stessaRiga && geo.unaRiga && geo.dentro,
    `«Contrai tutto» accanto al titolo, su una riga a 360 px (${JSON.stringify(geo)})`);
  check((await visibili()).length === 7, "all'inizio si vede tutto il gruppo (" + (await visibili()).join(", ") + ")");
  await page.locator(".card", { has:page.locator(".titolo-struttura") }).screenshot({ path:S + "/e2e/109-contrai-light.png" });
  await b.click();
  check(JSON.stringify(await visibili()) === JSON.stringify(["Sergio Struttura", "Anna Frontale", "Bruno Frontale", "Carla Frontale"]),
    "«Contrai tutto»: restano solo le linee frontali (" + (await visibili()).join(", ") + ")");
  check((await b.innerText()).trim() === "Espandi tutto" && await b.getAttribute("aria-pressed") === "true", "il pulsante diventa «Espandi tutto»");
  check(await page.evaluate(() => [...GROWUP_TEST.st.chiusi].length === 2), "usa i rami chiusi di sempre (st.chiusi: le due frontali con un gruppo)");
  await page.locator(".card", { has:page.locator(".titolo-struttura") }).screenshot({ path:S + "/e2e/109-espandi-light.png" });
  await page.emulateMedia({ colorScheme:"dark" }); await page.waitForTimeout(100);
  await page.locator(".card", { has:page.locator(".titolo-struttura") }).screenshot({ path:S + "/e2e/109-espandi-dark.png" });
  await page.emulateMedia({ colorScheme:"light" });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "La mia struttura a 360 px: niente scorrimento di lato");
  await b.click();
  check((await visibili()).length === 7 && (await b.innerText()).trim() === "Contrai tutto", "«Espandi tutto»: di nuovo tutto il gruppo");
  // un ramo chiuso a mano resta compatibile: dopo «Contrai tutto» riaprendo una frontale il pulsante torna «Contrai tutto»
  await b.click();
  await page.locator(".albero.struttura li", { hasText:"Anna Frontale" }).locator("button[data-act=piega]").click();
  check((await visibili()).includes("Dario Sotto") && (await b.innerText()).trim() === "Contrai tutto", "riaperta a mano una frontale: il pulsante torna «Contrai tutto»");
  await page.locator(".titolo-struttura button[data-act=aiuto]").click();
  check((await page.locator(".card", { has:page.locator(".titolo-struttura") }).innerText()).includes("«Contrai tutto» lascia solo le tue linee frontali"), "il «?» spiega il pulsante");
  await ctx.close();
  DB.partners = DB.partners.filter(p => !String(p.id).startsWith("a4000000"));
}

// 108. Io → Il mio mese: «Linee qualificate» nel mese in corso (26 novembre 2026, definizione di Stefano). Una linea frontale
//      è qualificata quando il volume di tutta la linea arriva ad almeno 10.000 VP, con i VP veri (vpLineaVeri: comprese le
//      persone al 21% in profondità, che Amway toglie dalla VPG della linea), dall'ultima mappa del mese in corso.
{
  const id = n => "a3000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const ora = new Date().toISOString(), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const spMese = (m, k) => { const [y, mm] = m.split("-").map(Number), t = y * 12 + mm - 1 + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; };
  const mesePrima = spMese(meseOra(), -1), cod = n => "7950" + String(n).padStart(3, "0");
  const chiave = n => String(n).padStart(2, "0").repeat(16).slice(0, 32).replace(/^../, "e" + String(n % 10));
  const io = (n, nome, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:"R", stato:"attivo", codice_invito:"LQ" + n + "XX", codice_amway:cod(n),
    chiave:chiave(n), privacy_accettata_il:quando(-300), confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-300),
    ultimo_aggiornamento:ora, data_iscrizione:"2024-02-01" }, extra));
  const sotto = (n, nome, sponsor) => DB.partners.push({ id:id(n), nome, sponsor_id:id(sponsor), stato:"gestito", gestore_id:id(sponsor),
    codice_invito:"LQ" + n + "XX", codice_amway:cod(n), partenza_confermata_il:ora, creato_il:quando(-300), data_iscrizione:"2024-03-01" });
  // Lia: 4 linee frontali. Uno (200 VP nella mappa) ha Dora al 21% in profondità (12.000 VP); Due 9.999; Tre 10.000;
  // Quattro è lei stessa al 21% (15.000 VP nella sua riga). Sei, nella linea di Due, era al 21% solo il mese scorso.
  io(10, "Lia Linee");
  sotto(11, "Uno Linea", 10); sotto(12, "Due Linea", 10); sotto(13, "Tre Linea", 10); sotto(14, "Quattro Linea", 10);
  sotto(15, "Ezio Mezzo", 11); sotto(16, "Dora Fonda", 15); sotto(17, "Sei Prima", 12);
  const linee = l => l.map(([n, vpg]) => ({ codice:cod(n), vpg }));
  mappa(id(10), 120, 35299, { percentuale:21, linee:linee([[11, 200], [12, 9999], [13, 10000], [14, 15000]]) });
  mappa(id(16), 200, 12000, { percentuale:21 });
  mappa(id(14), 150, 15000, { percentuale:21 });
  mappa(id(17), 200, 11000, { mese:mesePrima, percentuale:21 });
  mappa(id(17), 100, 900, { percentuale:9 });
  // Max: frontali solo nella mappa del mese scorso
  io(20, "Max Mancante"); sotto(21, "Una Sola", 20);
  mappa(id(20), 100, 400, { mese:mesePrima, linee:linee([[21, 300]]) });
  // Nino: nessuna linea frontale nella mappa
  io(30, "Nino Niente"); mappa(id(30), 100, 100, { linee:[] });
  const apriCome = async (n, opz) => { const r = await apri(Object.assign({ viewport:{ width:360, height:780 } }, opz || {}), "#chiave=" + chiave(n));
    await r.page.locator(".testata h1").waitFor(); if(await r.page.locator(".sheet").count()) await r.page.click(".sheet [data-act=chiudi]").catch(() => {}); return r; };
  const apriMeseIo = async pg => { await pg.click("button[data-act=vista-io]").catch(() => {}); await apriMese(pg); };

  ({ ctx, page } = await apriCome(10));
  await page.waitForTimeout(400);
  const q = await page.evaluate(() => GROWUP_TEST.lineeQualificate().linee.map(l => l.nome + ":" + l.vp));
  check(JSON.stringify(q) === JSON.stringify(["Quattro Linea:15000", "Uno Linea:12200", "Tre Linea:10000"]),
    "linee qualificate: la linea con una persona al 21% in profondità conta i VP veri (12.200), 10.000 sì, 9.999 no, la frontale al 21% una volta sola (" + q.join(" | ") + ")");
  await apriMeseIo(page);
  const riga = page.locator(".mio-mese .linee-qualificate");
  const t = (await riga.innerText()).replace(/\s+/g, " ");
  check(/Linee qualificate mappa (del|dell') .* 3 /.test(t + " "), "Il mio mese: «Linee qualificate» con il numero (3) e la data della mappa (" + t + ")");
  await riga.locator("button[data-act=aiuto]").click();
  check((await riga.innerText()).includes("Una linea è qualificata quando arriva a 10.000 VP nel mese, contando tutte le persone della linea. Dall'ultima mappa importata: può cambiare fino alla chiusura del mese."),
    "il «?» delle linee qualificate");
  await riga.locator("button[data-act=apri-qualificate]").click();
  const nomi = (await riga.locator(".qualificate-l li").allInnerTexts()).map(x => x.replace(/\s+/g, " ").trim());
  check(nomi.length === 3 && nomi[0].startsWith("Quattro Linea 15.000 VP") && nomi[1].startsWith("Uno Linea 12.200 VP") && nomi[2].startsWith("Tre Linea 10.000 VP"),
    "toccando la riga: i nomi delle linee qualificate con i loro VP (" + nomi.join(" | ") + ")");
  check(!(await riga.innerText()).includes("Due Linea"), "la linea a 9.999 VP non è qualificata");
  await page.locator(".mio-mese").screenshot({ path:S + "/e2e/108-qualificate-light.png" });
  await page.emulateMedia({ colorScheme:"dark" }); await page.waitForTimeout(100);
  await page.locator(".mio-mese").screenshot({ path:S + "/e2e/108-qualificate-dark.png" });
  await page.emulateMedia({ colorScheme:"light" });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "linee qualificate a 360 px: niente scorrimento di lato");
  await riga.locator(".qualificate-l button", { hasText:"Uno Linea" }).click();
  await page.waitForTimeout(300);
  check(await page.evaluate(id => GROWUP_TEST.st.vista === "scheda" && GROWUP_TEST.st.schedaId === id, id(11)), "toccando un nome si apre la sua scheda");
  await ctx.close();

  // mappa del mese assente
  ({ ctx, page } = await apriCome(20));
  await apriMeseIo(page);
  check(/^Linee qualificate \?? ?disponibile dopo l'import della mappa$/.test((await page.locator(".mio-mese .linee-qualificate").innerText()).replace(/\s+/g, " ").trim()),
    "senza la mappa del mese in corso: «disponibile dopo l'import della mappa»");
  await ctx.close();
  // nessuna linea frontale nella mappa: niente riga
  ({ ctx, page } = await apriCome(30));
  await apriMeseIo(page);
  check(!(await page.locator(".mio-mese .linee-qualificate").count()), "senza linee frontali nella mappa: niente «Linee qualificate»");
  await ctx.close();
  // la versione semplificata (primi 30 giorni del percorso): niente riga
  DB.partners.find(p => p.id === id(10)).conPercorso = true;
  Object.assign(DB.partners.find(p => p.id === id(10)), { data_iscrizione:quando(-5).slice(0, 10), privacy_accettata_il:quando(-2), partenza_completata_il:null });
  DB.conPercorso = true;
  ({ ctx, page } = await apriCome(10));
  await page.waitForTimeout(300);
  const semplice = await page.evaluate(() => GROWUP_TEST.versioneSemplice ? GROWUP_TEST.versioneSemplice() : null);
  await apriMeseIo(page);
  check(semplice === true && !(await page.locator(".linee-qualificate").count()), "versione semplificata: niente «Linee qualificate»");
  await ctx.close();
  delete DB.conPercorso;

  // la versione di prova: Carla e Bruno Valenti, con un grande gruppo
  {
    const c = await browser.newContext({ viewport:{ width:360, height:780 }, locale:"it-IT", timezoneId:"Europe/Rome", reducedMotion:"reduce" });
    const pg = await c.newPage(); const err = [];
    pg.on("pageerror", e => err.push(String(e))); pg.on("dialog", d => d.accept());
    await pg.addLocatorHandler(pg.locator(".festa.traguardo"), async t => { await t.locator("button[data-act=traguardo-chiudi]").click(); });
    await pg.goto(BASE + "prova/"); await pg.locator(".prova-scelta").waitFor();
    await pg.click("[data-prova=come][data-k=valenti]"); await pg.locator("button[data-act=vista-io]").waitFor();
    await pg.click("button[data-act=vista-io]"); await apriMese(pg);
    const lq = pg.locator(".mio-mese .linee-qualificate");
    check(await lq.count() === 1 && /Linee qualificate/.test(await lq.innerText()), "prova, Valenti: «Linee qualificate» in «Il mio mese» (" + (await lq.count() ? (await lq.innerText()).replace(/\s+/g, " ") : "niente") + ")");
    check(!err.length, "prova, linee qualificate: nessun errore (" + err.slice(0, 2).join(" | ") + ")");
    await c.close();
  }
  DB.partners = DB.partners.filter(p => !String(p.id).startsWith("a3000000"));
  DB.numeri = (DB.numeri || []).filter(x => !String(x.partner_id).startsWith("a3000000"));
}

// ---- Persone chiuse (27 novembre 2026, richiesta di Stefano, sezioni 110-113): le persone delle anteprime a 360 px ----
// Paola ha nella Lista: Anna chiusa come Partner senza passi, Bruno Partner con tutti i passi, Carla «No», Dino «Non ora»
// con il giorno in cui risentirlo, Elsa aperta in fase Piano (e Fabio chiuso senza risposta, solo per i controlli).
const idChiusi = n => "a5000000-0000-4000-8000-0000000000" + String(n).padStart(2, "0"), chiaveChiusi = "e7".repeat(16);
const ANTEPRIMA_CHIUSI = ["Anna Partner", "Bruno Completo", "Carla No", "Dino Nonora", "Elsa Piano"];
const dataPiu = n => new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome" }).format(new Date(Date.now() + n * 864e5));
const risentiChiusi = "da risentire il " + giornoMappaIt(dataPiu(90) + "T12:00:00");
/* «dal 27 novembre», «dall'8 novembre», «dal 1° dicembre» (come dalGiorno nell'app; le date dei test sono di quest'anno) */
const dalIt = d => { const g = giornoMappaIt(d + "T12:00:00"), n = parseInt(g, 10); return n === 1 ? "dal 1°" + g.slice(1) : n === 8 || n === 11 ? "dall'" + g : "dal " + g; };
function preparaChiusi(){
  const ora = new Date().toISOString(), pid = idChiusi(1);
  DB.partners = DB.partners.filter(p => p.id !== pid).concat([{ id:pid, nome:"Paola Percorsi", sponsor_id:"R", stato:"attivo", codice_invito:"PC110X",
    codice_amway:"7970001", chiave:chiaveChiusi, privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, data_iscrizione:"2024-01-10" }]);
  DB.persone = (DB.persone || []).filter(p => p.proprietario !== pid);
  DB.passi = (DB.passi || []).filter(p => p.proprietario !== pid);
  let k = 0;
  const persona = (n, nome, fase, esito, extra) => { DB.persone.push(Object.assign({ id:idChiusi(n), proprietario:pid, nome, fase, esito, prossima_data:null, prossima_nota:null,
    creato_il:new Date(Date.now() - (60 - n) * 864e5).toISOString() }, extra || {})); };
  const passo = (n, tipo, giorni, esito) => DB.passi.push({ id:idChiusi(n) + "-" + String(++k).padStart(2, "0"), persona_id:idChiusi(n), proprietario:pid, tipo,
    data:dataPiu(-giorni), esito:esito || null, importato:false, attivita_id:null, creato_il:new Date(Date.now() - 864e5 * giorni - (100 - k) * 1000).toISOString() });
  persona(10, "Anna Partner", "lista", "partner"); passo(10, "chiusura", 0, "partner");
  persona(11, "Bruno Completo", "followup", "partner");
  passo(11, "contatto", 20); passo(11, "invito", 15); passo(11, "piano", 10); passo(11, "followup", 5); passo(11, "chiusura", 0, "partner");
  persona(12, "Carla No", "contattato", "no"); passo(12, "contatto", 9); passo(12, "chiusura", 0, "no");
  persona(13, "Dino Nonora", "piano", "non_ora", { prossima_data:dataPiu(88), prossima_nota:risentiChiusi });
  passo(13, "contatto", 30); passo(13, "invito", 25); passo(13, "piano", 20); passo(13, "chiusura", 2, "non_ora");
  persona(14, "Elsa Piano", "piano", null); passo(14, "contatto", 12); passo(14, "invito", 8); passo(14, "piano", 3);
  persona(15, "Fabio Silenzio", "contattato", "senza_risposta"); passo(15, "contatto", 40); passo(15, "chiusura", 0, "senza_risposta");
  persona(16, "Gina Cliente", "contattato", "cliente"); passo(16, "contatto", 6); passo(16, "chiusura", 1, "cliente");
  // Bruno ha già l'invito Target collegato (la riga «Target: …» resta anche da Partner)
  DB.inviti = (DB.inviti || []).filter(x => x.proprietario !== pid).concat([{ id:idChiusi(90), proprietario:pid, nome:"Bruno Completo", persona_id:idChiusi(11),
    bloccato:false, risposte:null, risposto_il:null, creato_il:ora, scade:dataPiu(7) }]);
  DB.persone.find(p => p.id === idChiusi(11)).invito_target_id = idChiusi(90);
}
const togliChiusi = () => { const pid = idChiusi(1);
  DB.partners = DB.partners.filter(p => p.id !== pid); DB.persone = (DB.persone || []).filter(p => p.proprietario !== pid);
  DB.passi = (DB.passi || []).filter(p => p.proprietario !== pid); DB.activities = DB.activities.filter(a => a.partner_id !== pid);
  DB.inviti = (DB.inviti || []).filter(x => x.proprietario !== pid); };
const apriChiusi = async () => { const r = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + chiaveChiusi);
  await r.page.locator(".testata h1").waitFor(); if(await r.page.locator(".sheet").count()) await r.page.click(".sheet [data-act=chiudi]").catch(() => {});
  await r.page.click("button[data-act=vista-persone]"); return r; };
const schedaChiusi = async (pg, nome) => { if(await pg.locator("button[data-act=torna-lista]").count()) await pg.click("button[data-act=torna-lista]");
  await pg.locator("button[data-act=apri-persona]", { hasText:nome }).click(); await pg.locator("button[data-act=passo]").waitFor(); };
/* i pulsanti e le righe di una parte della pagina che vanno a capo (come la sezione 66: più righe di testo) */
const aCapoIn = (loc, sel) => loc.evaluate((root, sel) => [...root.querySelectorAll(sel)].filter(e => e.getBoundingClientRect().width > 0).filter(e => {
  const rg = document.createRange(); rg.selectNodeContents(e);
  const rr = [...rg.getClientRects()].filter(r => r.width > 1).sort((x, y) => x.top - y.top);
  let righe = rr.length ? 1 : 0, fondo = rr.length ? rr[0].bottom : 0;
  for(const r of rr){ if(r.top >= fondo - 2){ righe++; fondo = r.bottom; } else fondo = Math.max(fondo, r.bottom); }
  return righe > 1; }).map(e => e.textContent.replace(/\s+/g, " ").trim()), sel);
/* una tavola con più ritagli affiancati (le anteprime delle persone in un'immagine sola, in chiaro o in scuro) */
async function tavola(path, ritagli, scuro){
  const c = await browser.newContext({ viewport:{ width:400, height:400 }, colorScheme:scuro ? "dark" : "light" }), pg = await c.newPage();
  await pg.setContent(`<body style="margin:0;padding:16px;display:flex;gap:16px;align-items:flex-start;background:${scuro ? "#0b1712" : "#f3efe6"};font:600 13px system-ui;color:${scuro ? "#cfd8d3" : "#33443c"}">${
    ritagli.map(r => `<figure style="margin:0;width:360px"><figcaption style="margin:0 0 6px">${r.titolo}</figcaption><img style="display:block;width:360px" src="data:image/png;base64,${r.png.toString("base64")}"></figure>`).join("")}</body>`);
  await pg.screenshot({ path, fullPage:true }); await c.close();
}

// 110. Scheda di una persona chiusa (27 novembre 2026, richiesta di Stefano): con l'esito, al posto della barra delle fasi
//      una sola riga con la data del passo di chiusura più recente. Partner e Cliente in verde («✓ Partner dal …»), No e
//      Chiuso senza risposta neutri, Non ora con il giorno in cui risentirlo. Solo visualizzazione: fase ed esito non
//      cambiano. «Riapri il percorso» riporta la barra. Senza esito la barra è quella di prima. Su una riga a 360 px.
{
  preparaChiusi();
  ({ ctx, page } = await apriChiusi());
  const attese = { "Anna Partner":`✓ Partner ${dalIt(dataPiu(0))}`, "Bruno Completo":`✓ Partner ${dalIt(dataPiu(0))}`,
    "Carla No":`Percorso chiuso · No · ${giornoMappaIt(dataPiu(0) + "T12:00:00")}`, "Dino Nonora":`Non ora · ${risentiChiusi}`,
    "Fabio Silenzio":`Chiuso senza risposta · ${giornoMappaIt(dataPiu(0) + "T12:00:00")}` };
  const ritagli = { light:[], dark:[] };
  for(const nome of ANTEPRIMA_CHIUSI.concat(["Fabio Silenzio"])){
    await schedaChiusi(page, nome);
    const card = page.locator("#app .card").first(), riga = card.locator(".chiusura-persona");
    if(attese[nome]){
      const t = (await riga.innerText()).trim();
      check(t === attese[nome] && !(await card.locator(".percorso-persona").count()), `scheda di ${nome}: «${attese[nome]}» al posto della barra (${t})`);
      const g = await riga.evaluate(e => ({ dentro:e.scrollWidth <= e.clientWidth, alta:e.getBoundingClientRect().height, verde:e.classList.contains("ok"),
        colore:getComputedStyle(e).color, verdeVar:getComputedStyle(document.documentElement).getPropertyValue("--verde").trim() }));
      check(g.dentro && g.alta < 44, `scheda di ${nome}: la riga di chiusura non va a capo a 360 px (${JSON.stringify(g)})`);
      check(g.verde === (nome === "Anna Partner" || nome === "Bruno Completo"), `scheda di ${nome}: ${g.verde ? "verde" : "stile neutro"}`);
    }else{
      check(await card.locator(".percorso-persona li.qui").innerText() === "Piano fatto" && !(await card.locator(".chiusura-persona").count()),
        `scheda di ${nome} (aperta): la barra delle fasi come prima, su «Piano fatto»`);
    }
    check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), `scheda di ${nome} a 360 px: niente scorrimento di lato`);
    if(ANTEPRIMA_CHIUSI.includes(nome)) for(const tema of ["light", "dark"]){
      await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
      ritagli[tema].push({ titolo:nome, png:await card.screenshot() });
    }
    await page.emulateMedia({ colorScheme:"light" });
  }
  await tavola(S + "/e2e/110-schede-light.png", ritagli.light); await tavola(S + "/e2e/110-schede-dark.png", ritagli.dark, true);
  // fase ed esito restano quelli del database: Anna (chiusa senza passi) è ancora «lista»
  await sync(page);
  check(DB.persone.find(p => p.id === idChiusi(10)).fase === "lista", "solo visualizzazione: la fase di Anna resta quella calcolata (lista)");
  // Cliente: verde, «✓ Cliente dal …»
  check(await page.evaluate(([id, d]) => { const st = GROWUP_TEST.st, p = Object.assign({}, st.persone.find(x => x.id === id), { esito:"cliente" });
    return GROWUP_TEST.rigaChiusura(p).includes(`chiusura-persona ok">✓ Cliente ${d}<`); }, [idChiusi(10), dalIt(dataPiu(0))]), "Cliente: «✓ Cliente dal …» in verde");
  // «Riapri il percorso»: torna la barra, sulla fase di prima
  await schedaChiusi(page, "Carla No");
  await page.click("button[data-act=riapri-persona]");
  const card = page.locator("#app .card").first();
  await card.locator(".percorso-persona").waitFor();
  check(await card.locator(".percorso-persona li.qui").innerText() === "Contattato" && !(await card.locator(".chiusura-persona").count()),
    "«Riapri il percorso»: torna la barra delle fasi (Carla su «Contattato»)");
  await ctx.close();
  togliChiusi();
}

// 111. Riga della Lista di una persona chiusa (27 novembre 2026, richiesta di Stefano): con l'esito niente 5 pallini; Partner
//      e Cliente hanno un piccolo ✓ verde con aria-label, gli altri esiti niente. Il testo sotto il nome non cambia.
{
  preparaChiusi();
  ({ ctx, page } = await apriChiusi());
  const riga = nome => page.locator(".persone li", { has:page.locator("button[data-act=apri-persona]", { hasText:nome }) });
  for(const nome of ["Anna Partner", "Bruno Completo"]){
    const r = riga(nome), v = r.locator(".esito-si");
    check(!(await r.locator(".punti").count()) && await v.count() === 1 && (await v.innerText()).trim() === "✓"
      && await v.getAttribute("aria-label") === "Partner" && await v.getAttribute("role") === "img", `Lista, ${nome}: niente pallini, un ✓ con aria-label «Partner»`);
    check(await v.evaluate(e => { const x = document.createElement("i"); x.style.color = "var(--verde)"; document.body.append(x);
      const verde = getComputedStyle(x).color; x.remove(); return getComputedStyle(e).color === verde; }), `Lista, ${nome}: il ✓ è verde`);
    check((await r.locator(".persona .grow .small").last().innerText()).trim() === "Partner", `Lista, ${nome}: sotto il nome «Partner», come prima`);
  }
  for(const nome of ["Carla No", "Dino Nonora", "Fabio Silenzio"]){
    const r = riga(nome);
    check(!(await r.locator(".punti").count()) && !(await r.locator(".esito-si").count()), `Lista, ${nome}: niente pallini e niente ✓`);
  }
  check((await riga("Carla No").locator(".persona .grow .small").last().innerText()).trim() === "No", "Lista, Carla: sotto il nome «No», come prima");
  check((await riga("Dino Nonora").locator(".persona .grow .small").last().innerText()).startsWith("Non ora · "), "Lista, Dino: sotto il nome «Non ora · …», come prima");
  check(await riga("Elsa Piano").locator(".punti i").count() === 5 && await riga("Elsa Piano").locator(".punti i.on").count() === 4
    && !(await riga("Elsa Piano").locator(".esito-si").count()), "Lista, Elsa (aperta, in fase Piano): i 5 pallini come prima, 4 accesi");
  check(await page.evaluate(id => { const p = Object.assign({}, GROWUP_TEST.st.persone.find(x => x.id === id), { esito:"cliente" });
    return /class="esito-si" role="img" aria-label="Cliente">✓</.test(GROWUP_TEST.rigaPersona(p)) && !GROWUP_TEST.rigaPersona(p).includes("punti"); }, idChiusi(10)),
    "riga di una persona chiusa come Cliente: ✓ con aria-label «Cliente»");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "Lista a 360 px: niente scorrimento di lato");
  const lista = page.locator(".card", { hasText:"La mia lista" }).locator("ul.persone");
  for(const tema of ["light", "dark"]){
    await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
    await lista.screenshot({ path:S + `/e2e/111-lista-${tema}.png` });
  }
  await page.emulateMedia({ colorScheme:"light" });
  await ctx.close();
  togliChiusi();
}

// 112. Scheda di una persona chiusa come Partner (27 novembre 2026, richiesta di Stefano): «Invitalo in Growup» è il pulsante
//      principale (pesca, primary) e sta sopra «Segna un passo · Nota», che diventa normale. Per Partner e Cliente niente «Manda
//      le 8 domande (Target)»; se l'invito Target è già collegato la riga «Target: …» resta. Gli altri come prima.
{
  preparaChiusi();
  ({ ctx, page } = await apriChiusi());
  const ordine = async () => page.locator("#app .card").first().locator("button[data-act=invita], button[data-act=passo]")
    .evaluateAll(l => l.map(b => b.dataset.act + (b.classList.contains("primary") ? ":primary" : "")));
  await schedaChiusi(page, "Anna Partner");
  check(JSON.stringify(await ordine()) === JSON.stringify(["invita:primary", "passo"]), "Partner: «Invitalo in Growup» principale e sopra, «Segna un passo» normale (" + (await ordine()).join(", ") + ")");
  const inv = page.locator("button[data-act=invita]");
  check((await inv.innerText()).trim() === "Invitalo in Growup" && !(await inv.evaluate(b => b.classList.contains("wa")))
    && await inv.evaluate(b => { const x = document.createElement("i"); x.style.color = "var(--azione)"; document.body.append(x);
      const c = getComputedStyle(x).color; x.remove(); return getComputedStyle(b).backgroundColor === c; }), "«Invitalo in Growup» è pesca (il colore dell'azione principale)");
  check((await page.locator("button[data-act=passo]").innerText()).trim() === "Segna un passo · Nota", "sotto: «Segna un passo · Nota»");
  check(!(await page.locator("button[data-act=target-da-persona]").count()), "Partner senza invito Target: niente «Manda le 8 domande (Target)»");
  check(!(await aCapoIn(page.locator("#app .card").first(), "button, .chiusura-persona")).length, "Partner: a 360 px nessun pulsante va a capo");
  await inv.click();
  check(await page.locator(".sheet input[name=nome]").inputValue() === "Anna Partner", "«Invitalo in Growup» apre Invita con il nome già scritto");
  await page.click(".sheet button[data-act=chiudi]");
  await schedaChiusi(page, "Bruno Completo");
  check(JSON.stringify(await ordine()) === JSON.stringify(["invita:primary", "passo"]), "Bruno (Partner con tutti i passi): stesso ordine");
  check(/^Target: in attesa/.test((await page.locator("#app .card").first().getByText(/^Target:/).innerText()).trim())
    && !(await page.locator("button[data-act=target-da-persona]").count()), "Partner con l'invito Target già collegato: la riga «Target: …» resta");
  for(const nome of ["Carla No", "Dino Nonora", "Elsa Piano"]){
    await schedaChiusi(page, nome);
    check(JSON.stringify(await ordine()) === JSON.stringify(["passo:primary"]) && await page.locator("button[data-act=target-da-persona]").count() === 1,
      `${nome}: «Segna un passo» principale e «Manda le 8 domande (Target)» come prima`);
  }
  // Cliente: niente Target (la scheda della Lista di una persona chiusa come Cliente)
  await page.evaluate(id => { const st = GROWUP_TEST.st; st.personaId = id; document.dispatchEvent(new Event("visibilitychange")); }, idChiusi(16));
  await page.locator("button[data-act=apri-cliente]").waitFor();
  check(!(await page.locator("button[data-act=target-da-persona]").count()) && !(await page.locator("button[data-act=invita]").count())
    && await page.locator("button[data-act=passo].primary").count() === 1, "Cliente: niente «Manda le 8 domande (Target)», «Segna un passo» resta principale");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "a 360 px: niente scorrimento di lato");
  const ritagli = { light:[], dark:[] };
  for(const nome of ANTEPRIMA_CHIUSI){
    await schedaChiusi(page, nome);
    for(const tema of ["light", "dark"]){
      await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
      ritagli[tema].push({ titolo:nome, png:await page.locator("#app .card").first().screenshot() });
    }
    await page.emulateMedia({ colorScheme:"light" });
  }
  await tavola(S + "/e2e/112-schede-light.png", ritagli.light); await tavola(S + "/e2e/112-schede-dark.png", ritagli.dark, true);
  await ctx.close();
  togliChiusi();
}

// 113. Chiusura come Partner = contatto, invito e piano fatti (27 novembre 2026, regola di Stefano, migrazione 070). Il
//      database (qui l'API finta, che fa lo stesso) aggiunge i passi che mancano tra contatto, invito e piano, con la data
//      della chiusura e un istante prima, collegati alla chiusura (segnato_con); contatto e piano contano l'attività, l'invito
//      no; mai il follow-up; nessun doppione. Cancellando la chiusura spariscono; «Riapri il percorso» li lascia. Nella scheda
//      «Contatto · segnato in automatico» (071); nel modulo, scegliendo Partner, «Segna anche contatto, invito e piano.».
{
  preparaChiusi();
  const pid = idChiusi(1);
  DB.persone.push({ id:idChiusi(20), proprietario:pid, nome:"Hugo Diretto", fase:"lista", esito:null, prossima_data:null, prossima_nota:null,
    creato_il:new Date(Date.now() - 3 * 864e5).toISOString() });
  ({ ctx, page } = await apriChiusi());
  const conta = tipo => DB.activities.filter(a => a.partner_id === pid && a.tipo === tipo).length;
  const chiudiPartner = async (nome, attesa) => {
    await schedaChiusi(page, nome);
    await page.click("button[data-act=passo]");
    await page.click(".sheet button[data-tipo=chiusura]");
    const nota = page.locator(".sheet p.nota[data-per-esito=partner]");
    check(!(await nota.count()) || await nota.isHidden(), `${nome}: prima di scegliere l'esito la riga non si vede`);
    await page.click(".sheet label.chip:has-text('Partner')");
    if(attesa) check(await nota.isVisible() && (await nota.innerText()).trim() === attesa, `${nome}: scegliendo Partner «${attesa}» (${await nota.count() ? await nota.innerText() : "niente"})`);
    else check(!(await nota.count()), `${nome}: ci sono già contatto, invito e piano: nessuna riga`);
    if(attesa){
      await page.click(".sheet label.chip:has(span:text-is('No'))");
      check(await nota.isHidden(), `${nome}: con un altro esito la riga sparisce`);
      await page.click(".sheet label.chip:has-text('Partner')");
      check(!(await aCapoIn(page.locator(".sheet"), "p.nota[data-per-esito=partner]")).length, `${nome}: la riga non va a capo a 360 px`);
    }
    await page.click(".sheet button:has-text('Salva')");
    await page.getByText("Chiusura · Partner segnato").waitFor();
    await sync(page);
  };
  /* foto di tutta la scheda in chiaro e in scuro, senza il messaggio di conferma sopra */
  const ritagli = { light:[], dark:[] };
  const foto = async titolo => { await page.evaluate(() => { const t = document.getElementById("toast"); if(t) t.style.visibility = "hidden"; });
    for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
      ritagli[tema].push({ titolo, png:await page.screenshot({ fullPage:true }) }); }
    await page.emulateMedia({ colorScheme:"light" }); await page.evaluate(() => { const t = document.getElementById("toast"); if(t) t.style.visibility = ""; }); };
  for(const nome of ["Bruno Completo", "Carla No", "Dino Nonora", "Elsa Piano"]){ await schedaChiusi(page, nome); await foto(nome); }
  const passiScheda = async () => (await page.locator(".card", { hasText:"I passi" }).locator("li .grow").allInnerTexts()).map(x => x.replace(/\s+/g, " ").trim());

  // Hugo, senza passi: +1 contatto e +1 piano, l'invito senza attività, fase «piano», niente follow-up
  await sync(page);
  const [c0, p0] = [conta("contatto"), conta("piano")];
  await chiudiPartner("Hugo Diretto", "Segna anche contatto, invito e piano.");
  const hugo = DB.passi.filter(x => x.persona_id === idChiusi(20)), chiusura = hugo.find(x => x.tipo === "chiusura");
  const auto = hugo.filter(x => x.segnato_con === chiusura.id);
  check(hugo.length === 4 && JSON.stringify(auto.map(x => x.tipo).sort()) === JSON.stringify(["contatto", "invito", "piano"])
    && auto.every(x => x.data === chiusura.data && x.creato_il < chiusura.creato_il) && !hugo.some(x => x.tipo === "followup"),
    "Hugo: contatto, invito e piano automatici, con la data della chiusura e un istante prima; niente follow-up");
  check(conta("contatto") === c0 + 1 && conta("piano") === p0 + 1 && auto.find(x => x.tipo === "invito").attivita_id === null,
    "chiusura Partner senza passi = +1 contatto e +1 piano (l'invito non conta attività)");
  check(DB.persone.find(x => x.id === idChiusi(20)).fase === "piano", "Hugo: la fase diventa «piano»");
  check(JSON.stringify(await passiScheda()) === JSON.stringify(["Chiusura · Partner", "Piano · segnato in automatico", "Invito · segnato in automatico", "Contatto · segnato in automatico"]),
    "nella scheda, in sequenza: «Piano / Invito / Contatto · segnato in automatico» (" + (await passiScheda()).join(" | ") + ")");
  check(!(await aCapoIn(page.locator(".card", { hasText:"I passi" }), "li .grow > b, li .grow > .segnato-auto")).length,
    "i passi automatici non vanno a capo a 360 px (" + (await aCapoIn(page.locator(".card", { hasText:"I passi" }), "li .grow > b, li .grow > .segnato-auto")).join(" | ") + ")");
  check((await page.locator(".chiusura-persona").innerText()).trim() === `✓ Partner ${dalIt(dataPiu(0))}`, "Hugo: la riga «✓ Partner dal …»");
  await foto("Hugo: Partner senza passi");
  for(const tema of ["light", "dark"]) ritagli[tema].unshift(ritagli[tema].pop());

  // «Riapri il percorso» non toglie i passi automatici: la barra torna su «Piano fatto»
  await page.click("button[data-act=riapri-persona]");
  await page.locator("#app .card").first().locator(".percorso-persona").waitFor();
  await sync(page);
  check(DB.passi.filter(x => x.segnato_con === chiusura.id).length === 3
    && await page.locator("#app .card").first().locator(".percorso-persona li.qui").innerText() === "Piano fatto", "«Riapri il percorso» lascia i passi automatici (barra su «Piano fatto»)");
  // cancellando la chiusura spariscono i passi automatici e le loro attività
  await page.locator(".card", { hasText:"I passi" }).locator("li", { hasText:"Chiusura · Partner" }).locator("button[data-act=togli-passo]").click();
  await page.getByText("Passo tolto").waitFor();
  await sync(page);
  check(!DB.passi.some(x => x.persona_id === idChiusi(20) && x.tipo !== "riapri") && conta("contatto") === c0 && conta("piano") === p0
    && DB.persone.find(x => x.id === idChiusi(20)).fase === "lista", "cancellando la chiusura spariscono i passi automatici e le loro attività");

  // Elsa ha già contatto, invito e piano: nessuna riga, nessun passo né conteggio in più
  const [c1, p1, n1] = [conta("contatto"), conta("piano"), DB.passi.filter(x => x.persona_id === idChiusi(14)).length];
  await chiudiPartner("Elsa Piano", null);
  check(DB.passi.filter(x => x.persona_id === idChiusi(14)).length === n1 + 1 && !DB.passi.some(x => x.persona_id === idChiusi(14) && x.segnato_con)
    && conta("contatto") === c1 && conta("piano") === p1, "con contatto, invito e piano già segnati: nessun passo e nessun conteggio in più");
  // Gina (solo il contatto): «Segna anche invito e piano.»; uno solo che manca: «Segna anche il piano.»
  check(await page.evaluate(id => GROWUP_TEST.mancanoPerPartner({ id }), idChiusi(16)) === "Segna anche invito e piano.", "manca invito e piano: «Segna anche invito e piano.»");
  check(await page.evaluate(id => { GROWUP_TEST.st.passi.push({ id:"x1", persona_id:id, tipo:"invito", data:"2026-01-01", creato_il:"2026-01-01" });
    const t = GROWUP_TEST.mancanoPerPartner({ id }); GROWUP_TEST.st.passi.pop(); return t; }, idChiusi(16)) === "Segna anche il piano.", "manca solo il piano: «Segna anche il piano.»");
  // le altre chiusure non aggiungono niente (Carla: riaperta e chiusa «No», niente riga nel modulo)
  await schedaChiusi(page, "Carla No"); await page.click("button[data-act=riapri-persona]");
  await page.locator("#app .card").first().locator(".percorso-persona").waitFor();
  await page.click("button[data-act=passo]"); await page.click(".sheet button[data-tipo=chiusura]");
  await page.click(".sheet label.chip:has(span:text-is('No'))");
  check(await page.locator(".sheet p.nota[data-per-esito=partner]").isHidden(), "Carla, esito No: la riga non si vede");
  await page.click(".sheet button:has-text('Salva')"); await page.getByText("Chiusura · No segnato").waitFor(); await sync(page);
  check(!DB.passi.some(x => x.persona_id === idChiusi(12) && (x.segnato_con || x.tipo === "invito" || x.tipo === "piano")), "chiusura «No»: nessun passo aggiunto");

  // il modulo con Chiusura → Partner per chi ha solo il contatto (Ivo): «Segna anche invito e piano.»
  DB.persone.push({ id:idChiusi(21), proprietario:pid, nome:"Ivo Aperto", fase:"piano", esito:null, prossima_data:null, prossima_nota:null, creato_il:new Date().toISOString() });
  DB.passi.push({ id:idChiusi(21) + "-1", persona_id:idChiusi(21), proprietario:pid, tipo:"contatto", data:dataPiu(-4), esito:null, importato:false, attivita_id:null,
    creato_il:new Date(Date.now() - 4 * 864e5).toISOString() });
  await ctx.close();
  ({ ctx, page } = await apriChiusi());
  await schedaChiusi(page, "Ivo Aperto");
  await page.click("button[data-act=passo]"); await page.click(".sheet button[data-tipo=chiusura]");
  await page.click(".sheet label.chip:has-text('Partner')");
  check((await page.locator(".sheet p.nota[data-per-esito=partner]").innerText()).trim() === "Segna anche invito e piano.", "Ivo (solo il contatto): «Segna anche invito e piano.»");
  for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
    ritagli[tema].push({ titolo:"Ivo: il modulo, Chiusura → Partner", png:await page.locator(".sheet-box").screenshot() }); }
  await page.emulateMedia({ colorScheme:"light" });
  await page.click(".sheet [data-act=chiudi]").catch(() => {});
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "a 360 px: niente scorrimento di lato");
  // sicurezza: il testo scritto dall'utente nella riga di chiusura passa per esc (niente codice nella pagina)
  check(await page.evaluate(() => { const h = GROWUP_TEST.rigaChiusura({ id:"x", esito:"non_ora", prossima_nota:"da risentire il <img src=x onerror=alert(1)>" });
    return !h.includes("<img") && h.includes("&lt;img"); }), "riga di chiusura: un testo con codice viene mostrato come testo");
  await tavola(S + "/e2e/113-partner-light.png", ritagli.light); await tavola(S + "/e2e/113-partner-dark.png", ritagli.dark, true);
  await ctx.close();
  togliChiusi();
}

// 114. «Segna un passo»: la prossima cosa è un vero appuntamento in agenda (27 novembre 2026, richiesta di Stefano). In fondo
//      al modulo il blocco «E adesso? Metti in agenda la prossima cosa» con la stessa parte del form «agenda» (Per cosa,
//      Quando, Come, Ora, Avvisami, Nota). «Nessuna» è scelta all'inizio e svuota l'agenda del tutto. «Per cosa» arriva già
//      scelto dal passo segnato (Contatto → Fissare il piano, Invito → Piano, Piano e Follow-up → Follow-up, Chiusura Partner →
//      Altro con «Primo passo insieme»), ma si cambia. Salvato, è in agenda come dal calendario: icona accesa, «Fatto», e
//      «Com'è andata?» con le risposte giuste (non più «Contattato / Non risponde» dopo il contatto).
{
  preparaChiusi();
  const pid = idChiusi(1);
  const nuova = (n, nome, extra) => DB.persone.push(Object.assign({ id:idChiusi(n), proprietario:pid, nome, fase:"lista", esito:null, prossima_data:null,
    prossima_nota:null, prossima_per:null, prossima_come:null, creato_il:new Date(Date.now() - 5 * 864e5).toISOString() }, extra || {}));
  nuova(30, "Luca Lista"); nuova(31, "Marta Vecchia", { prossima_data:dataPiu(3), prossima_per:"contatto", prossima_come:"telefono", prossima_ora:"10:00", prossima_nota:"vecchia" });
  ({ ctx, page } = await apriChiusi());
  const ritagli = { light:[], dark:[] };
  /* il foglio intero (alto quanto serve) e la scheda, in chiaro e in scuro, senza il messaggio di conferma sopra */
  const nascondiToast = v => page.evaluate(v => { const t = document.getElementById("toast"); if(t) t.style.visibility = v; }, v);
  const fotoFoglio = async titolo => { await nascondiToast("hidden"); await page.setViewportSize({ width:360, height:2000 });
    for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
      ritagli[tema].push({ titolo, png:await page.locator(".sheet-box").screenshot() }); }
    await page.emulateMedia({ colorScheme:"light" }); await page.setViewportSize({ width:360, height:780 }); await nascondiToast(""); };
  const blocco = page.locator(".sheet .agenda-dopo");
  const perScelto = () => page.locator(".sheet input[name=ag_per]:checked").getAttribute("value");
  const aCapoBlocco = () => aCapoIn(page.locator(".sheet"), ".agenda-dopo-titolo, .agenda-dopo legend, .agenda-dopo label.chip span, .agenda-dopo .giorno-scelto .small, .opzioni.tipi .btn");
  const persona = id => DB.persone.find(x => x.id === id);

  // Luca, in lista: Segna un passo · Contatto
  await schedaChiusi(page, "Luca Lista");
  await page.click("button[data-act=passo]");
  check(await blocco.locator(".agenda-dopo-titolo").innerText() === "E adesso? Metti in agenda la prossima cosa", "114: il titolo «E adesso? Metti in agenda la prossima cosa»");
  check(await blocco.locator(".agenda-dopo-titolo").evaluate(e => e.scrollWidth <= e.clientWidth), "114: il titolo sta tutto su una riga a 360 px (senza puntini)");
  check(await perScelto() === "fissare_piano", "114: dopo il contatto «Per cosa» è già «Fissare il piano»");
  check(await page.locator(".sheet input[name=ag_quando][value='']").isChecked() && await blocco.locator(".agenda-dettagli").isHidden(),
    "114: all'inizio è scelta «Nessuna» e Come, Ora, Avvisami e Nota non si vedono");
  check(JSON.stringify(await blocco.locator("fieldset[data-agenda-quando] label.chip span").allInnerTexts()).startsWith('["Nessuna","Oggi","Domani"'), "114: Quando: Nessuna, Oggi, Domani, il giorno dopo");
  check(JSON.stringify((await blocco.locator("fieldset").first().locator("label.chip span").allInnerTexts())) === JSON.stringify(["Contatto", "Contatto di persona", "Fissare il piano", "Piano", "Follow-up", "Altro"]),
    "114: Per cosa: le stesse scelte del calendario");
  await page.click(".sheet label.chip:has-text('Telefono')");
  await page.click(".sheet .agenda-dopo label.chip:has(span:text-is('Domani'))");
  check(await blocco.locator(".agenda-dettagli").isVisible(), "114: scelto il giorno compaiono Come, Ora, Avvisami e Nota");
  await page.click(".sheet .agenda-dopo label.chip:has(span:text-is('WhatsApp'))");
  await page.fill(".sheet input[name=ag_ora]", "18:30");
  check(await blocco.locator("[data-avvisami]").isVisible(), "114: con l'ora c'è «Avvisami»");
  check(!(await aCapoBlocco()).length, "114: Contatto, a 360 px niente va a capo (" + (await aCapoBlocco()).join(" | ") + ")");
  await fotoFoglio("Contatto: E adesso?");
  // tornando a «Nessuna» la data e i dettagli si spengono; scrivendo una data i giorni si spengono
  await page.click(".sheet .agenda-dopo label.chip:has(span:text-is('Nessuna'))");
  check(await blocco.locator(".agenda-dettagli").isHidden(), "114: con «Nessuna» i dettagli si nascondono");
  await page.fill(".sheet input[name=ag_giorno]", dataPiu(5)); await page.dispatchEvent(".sheet input[name=ag_giorno]", "change");
  check(!(await page.locator(".sheet input[name=ag_quando]:checked").count()) && await blocco.locator(".agenda-dettagli").isVisible(), "114: scrivendo una data i giorni si spengono e compaiono i dettagli");
  await page.fill(".sheet input[name=ag_giorno]", dataPiu(-1)); await page.dispatchEvent(".sheet input[name=ag_giorno]", "change");
  await page.click(".sheet button:has-text('Salva')");
  check(await page.locator(".sheet .errore").getByText("Scegli oggi o un giorno che deve ancora venire.").isVisible(), "114: un giorno passato: lo stesso controllo del calendario");
  await page.click(".sheet .agenda-dopo label.chip:has(span:text-is('Domani'))");
  check(await page.locator(".sheet input[name=ag_giorno]").inputValue() === "", "114: toccando un giorno la data scritta si svuota");
  await page.click(".sheet button:has-text('Salva')");
  await page.getByText("Contatto segnato").waitFor();
  await sync(page);
  let l = persona(idChiusi(30));
  check(l.prossima_data === dataPiu(1) && l.prossima_per === "fissare_piano" && l.prossima_come === "whatsapp" && String(l.prossima_ora).slice(0, 5) === "18:30"
    && l.prossima_avviso != null && l.prossima_giorno_prima === false && l.prossima_nota === null, "114: salvati giorno, per cosa, come, ora e avviso");
  check(DB.passi.some(x => x.persona_id === idChiusi(30) && x.tipo === "contatto" && x.come === "Telefono"), "114: il passo «Contatto» ha il suo «Come» (Telefono), separato da quello dell'agenda");
  // è un vero appuntamento: «Fatto» nella scheda, icona accesa nella Lista, «Com'è andata?» per fissare il piano
  check(await page.locator(".prossima button[data-act=agenda-fatto]").isVisible(), "114: nella scheda c'è «Fatto»");
  const fotoScheda = async titolo => { await nascondiToast("hidden");
    for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
      ritagli[tema].push({ titolo, png:await page.locator("#app .card").first().screenshot() }); }
    await page.emulateMedia({ colorScheme:"light" }); await nascondiToast(""); };
  await fotoScheda("Luca: in agenda dopo il contatto");
  await page.click(".prossima button[data-act=agenda-fatto]");
  check(JSON.stringify(await page.locator(".sheet .risposte-agenda button").allInnerTexts()) === JSON.stringify(["Piano fissato", "Non ora", "Non risponde"]),
    "114: «Com'è andata?» chiede del piano da fissare, non «Contattato / Non risponde»");
  await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=torna-lista]");
  const riga = page.locator(".persone li", { hasText:"Luca Lista" });
  check(await riga.locator("button.cal.on").count() === 1, "114: nella Lista l'icona del calendario è accesa");
  for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
    ritagli[tema].push({ titolo:"Luca nella Lista: icona accesa", png:await riga.screenshot() }); }
  await page.emulateMedia({ colorScheme:"light" });

  // Piano: «Per cosa» è il follow-up; si può cambiare (qui «Altro»)
  await schedaChiusi(page, "Luca Lista");
  await page.click("button[data-act=passo]"); await page.click(".sheet button[data-tipo=piano]");
  check(await perScelto() === "followup", "114: dopo il piano «Per cosa» è già «Follow-up»");
  await page.click(".sheet .agenda-dopo label.chip:has(span:text-is('Domani'))");
  check(!(await aCapoBlocco()).length, "114: Piano, a 360 px niente va a capo (" + (await aCapoBlocco()).join(" | ") + ")");
  await fotoFoglio("Piano: E adesso?");
  await page.click(".sheet .agenda-dopo label.chip:has(span:text-is('Altro'))");
  await page.fill(".sheet input[name=ag_nota]", "portargli il catalogo");
  await page.click(".sheet button:has-text('Salva')"); await page.getByText("Piano segnato").waitFor(); await sync(page);
  l = persona(idChiusi(30));
  check(l.prossima_per === "altro" && l.prossima_nota === "portargli il catalogo" && l.prossima_come === null && l.prossima_ora === null && l.prossima_avviso === null,
    "114: «Per cosa» si cambia; salvati anche come, ora e avviso (vuoti), niente resta di prima");
  // Invito e Follow-up: Piano e Follow-up; Chiusura → Partner: Altro con «Primo passo insieme»
  await page.click("button[data-act=passo]"); await page.click(".sheet button[data-tipo=invito]");
  check(await perScelto() === "piano", "114: dopo l'invito «Per cosa» è già «Piano»");
  await page.click(".sheet button[data-tipo=followup]");
  check(await perScelto() === "followup", "114: dopo il follow-up «Per cosa» è già «Follow-up»");
  await page.click(".sheet button[data-tipo=chiusura]");
  check(await blocco.isHidden(), "114: chiusura senza esito: niente blocco «E adesso?»");
  await page.click(".sheet label.chip:has-text('Partner')");
  check(await blocco.isVisible() && await perScelto() === "altro" && await page.locator(".sheet input[name=ag_nota]").inputValue() === "Primo passo insieme",
    "114: chiusura Partner: «Altro» con la nota «Primo passo insieme»");
  await page.click(".sheet .agenda-dopo label.chip:has(span:text-is('Domani'))");
  check(!(await aCapoBlocco()).length, "114: Chiusura Partner, a 360 px niente va a capo (" + (await aCapoBlocco()).join(" | ") + ")");
  await fotoFoglio("Chiusura Partner: E adesso?");
  await page.click(".sheet [data-act=chiudi]");

  // «Nessuna» svuota l'agenda del tutto: Marta aveva un contatto in agenda, segnato il contatto non resta niente di vecchio
  await schedaChiusi(page, "Marta Vecchia");
  await page.click("button[data-act=passo]");
  check(await page.locator(".sheet input[name=ag_quando][value='']").isChecked(), "114: anche con un appuntamento già in agenda si parte da «Nessuna»");
  await page.click(".sheet button:has-text('Salva')"); await page.getByText("Contatto segnato").waitFor(); await sync(page);
  const m = persona(idChiusi(31));
  check(["prossima_data", "prossima_ora", "prossima_nota", "prossima_per", "prossima_come", "prossima_avviso"].every(k => m[k] == null) && m.prossima_giorno_prima === false,
    "114: con «Nessuna» l'agenda si svuota del tutto (anche prossima_per)");
  check(await page.locator(".prossima").getByText("Nessun giorno").isVisible(), "114: nella scheda «Nessun giorno»");

  // Non ora e Chiuso senza risposta: la loro data ha sempre il suo «per cosa» (contatto)
  await page.click("button[data-act=passo]"); await page.click(".sheet button[data-tipo=chiusura]");
  await page.click(".sheet label.chip:has(span:text-is('Non ora'))"); await page.click(".sheet label.chip:has-text('3 mesi')");
  check(await blocco.isHidden(), "114: Non ora mantiene le sue scelte (mesi), senza il blocco «E adesso?»");
  await page.click(".sheet button:has-text('Salva')"); await page.getByText("Chiusura · Non ora segnato").waitFor(); await sync(page);
  const mn = persona(idChiusi(31));
  check(mn.esito === "non_ora" && mn.prossima_per === "contatto" && /da risentire il/.test(mn.prossima_nota) && mn.prossima_data > oggiStr && mn.prossima_ora == null,
    "114: Non ora salva anche «per cosa» = contatto");
  await page.click("button[data-act=riapri-persona]"); await page.locator("#app .card").first().locator(".percorso-persona").waitFor();
  await page.click("button[data-act=passo]"); await page.click(".sheet button[data-tipo=chiusura]");
  await page.click(".sheet label.chip:has(span:text-is('Chiuso senza risposta'))");
  await page.click(".sheet button:has-text('Salva')"); await page.getByText("Chiusura · Chiuso senza risposta segnato").waitFor(); await sync(page);
  check(persona(idChiusi(31)).prossima_per === "contatto" && persona(idChiusi(31)).prossima_data > oggiStr, "114: Chiuso senza risposta con il promemoria: «per cosa» = contatto");

  // il calendario usa la stessa funzione: stessi controlli (serve il giorno)
  await schedaChiusi(page, "Luca Lista");
  await page.click(".prossima button[data-act=agenda]");
  await page.click(".sheet button:has-text('Salva')").catch(() => {});
  check(await page.locator(".sheet input[name=quando][value='']").count() === 0, "114: nel calendario non c'è «Nessuna»");
  await page.click(".sheet [data-act=chiudi]").catch(() => {});
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "114: a 360 px niente scorrimento di lato");
  await tavola(S + "/e2e/114-agenda-light.png", ritagli.light); await tavola(S + "/e2e/114-agenda-dark.png", ritagli.dark, true);
  await ctx.close();
  togliChiusi();
}

// 115. I passi precedenti si spuntano da soli (27 novembre 2026, richiesta di Stefano, migrazione 071, che allarga la regola
//      della 070). Il database (qui l'API finta, che fa lo stesso) aggiunge i passi che mancano: invito → contatto; piano →
//      contatto, invito; follow-up → contatto, invito, piano; chiusura Partner come prima. Stessa data, un istante prima, in
//      ordine, collegati al passo che li crea; contatto e piano contano, l'invito no; mai il follow-up. Nel modulo, sotto la
//      scelta del tipo, «Segna anche il contatto.» (o quelli che mancano). Nella scheda «Contatto · segnato in automatico».
{
  preparaChiusi();
  const pid = idChiusi(1);
  const nuova = (n, nome, extra) => DB.persone.push(Object.assign({ id:idChiusi(n), proprietario:pid, nome, fase:"lista", esito:null, prossima_data:null,
    prossima_nota:null, prossima_per:null, prossima_come:null, creato_il:new Date(Date.now() - 5 * 864e5).toISOString() }, extra || {}));
  nuova(40, "Nico Nuovo"); nuova(41, "Olga Contattata", { fase:"contattato" }); nuova(42, "Pino Seguito", { prossima_data:dataPiu(0), prossima_per:"followup" });
  DB.passi.push({ id:idChiusi(41) + "-1", persona_id:idChiusi(41), proprietario:pid, tipo:"contatto", data:dataPiu(-3), esito:null, importato:false, attivita_id:null,
    creato_il:new Date(Date.now() - 3 * 864e5).toISOString() });
  ({ ctx, page } = await apriChiusi());
  const ritagli = { light:[], dark:[] };
  const nascondiToast = v => page.evaluate(v => { const t = document.getElementById("toast"); if(t) t.style.visibility = v; }, v);
  const foto = async (titolo, loc, alto) => { await nascondiToast("hidden"); if(alto) await page.setViewportSize({ width:360, height:2000 });
    for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
      ritagli[tema].push({ titolo, png:await page.locator(loc).first().screenshot() }); }
    await page.emulateMedia({ colorScheme:"light" }); if(alto) await page.setViewportSize({ width:360, height:780 }); await nascondiToast(""); };
  const conta = tipo => DB.activities.filter(a => a.partner_id === pid && a.tipo === tipo).length;
  const riga = page.locator(".sheet p.passi-prima");
  const passiScheda = async () => (await page.locator(".card", { hasText:"I passi" }).locator("li .grow").allInnerTexts()).map(x => x.replace(/\s+/g, " ").trim());

  // Nico, in lista: la riga sotto la scelta del tipo dice cosa verrà segnato in più
  await schedaChiusi(page, "Nico Nuovo");
  await page.click("button[data-act=passo]");
  check(!(await riga.count()), "115: Contatto: nessuna riga (non manca niente)");
  const attese = { invito:"Segna anche il contatto.", piano:"Segna anche contatto e invito.", followup:"Segna anche contatto, invito e piano." };
  for(const [tipo, testo] of Object.entries(attese)){
    await page.click(`.sheet button[data-tipo=${tipo}]`);
    check(await riga.isVisible() && (await riga.innerText()).trim() === testo, `115: ${tipo}: «${testo}» (${await riga.count() ? await riga.innerText() : "niente"})`);
    check(!(await aCapoIn(page.locator(".sheet"), "p.passi-prima")).length, `115: ${tipo}: la riga non va a capo a 360 px`);
  }
  await page.click(".sheet button[data-tipo=chiusura]");
  check(!(await riga.count()), "115: Chiusura: la riga sotto il tipo non c'è (c'è quella sotto l'esito Partner, 070)");
  await page.click(".sheet button[data-tipo=piano]");
  await foto("Nico: Piano, cosa si segna in più", ".sheet-box", true);
  // Piano su una persona In lista = +1 contatto e +1 piano; contatto e invito automatici, collegati al piano
  await sync(page);
  const [c0, p0] = [conta("contatto"), conta("piano")];
  await page.click(".sheet button:has-text('Salva')"); await page.getByText("Piano segnato").waitFor(); await sync(page);
  const nico = DB.passi.filter(x => x.persona_id === idChiusi(40)), piano = nico.find(x => x.tipo === "piano" && !x.segnato_con);
  const auto = nico.filter(x => x.segnato_con === piano.id);
  check(nico.length === 3 && JSON.stringify(auto.map(x => x.tipo).sort()) === JSON.stringify(["contatto", "invito"])
    && auto.every(x => x.data === piano.data && x.creato_il < piano.creato_il), "115: Piano su Nico: contatto e invito automatici, stessa data, un istante prima");
  check(conta("contatto") === c0 + 1 && conta("piano") === p0 + 1 && auto.find(x => x.tipo === "invito").attivita_id === null,
    "115: Piano su una persona In lista = +1 contatto e +1 piano (l'invito non conta)");
  check(JSON.stringify(await passiScheda()) === JSON.stringify(["Piano", "Invito · segnato in automatico", "Contatto · segnato in automatico"]),
    "115: nella scheda «Invito / Contatto · segnato in automatico» (" + (await passiScheda()).join(" | ") + ")");
  check(!(await aCapoIn(page.locator(".card", { hasText:"I passi" }), "li .grow > b, li .grow > .segnato-auto")).length, "115: i passi automatici non vanno a capo a 360 px");
  check(await page.locator(".card", { hasText:"I passi" }).locator(".visually-hidden").first().evaluate(e => e.textContent) === " · ", "115: lo screen reader legge «Contatto · segnato in automatico»");
  await foto("Nico: la scheda dopo il Piano", "#app .card >> nth=1");
  // cancellando il piano spariscono anche contatto e invito automatici, con le attività
  const primo = page.locator(".card", { hasText:"I passi" }).locator("li").first();   // il piano, il più recente
  check((await primo.locator("b").innerText()).trim() === "Piano", "115: in cima ai passi c'è il piano");
  await primo.locator("button[data-act=togli-passo]").click();
  await page.getByText("Passo tolto").waitFor(); await sync(page);
  check(!DB.passi.some(x => x.persona_id === idChiusi(40)) && conta("contatto") === c0 && conta("piano") === p0, "115: cancellando il piano si cancellano i passi automatici e le loro attività");

  // Olga, con il contatto già segnato: Piano = solo +1 piano (si aggiunge l'invito)
  await schedaChiusi(page, "Olga Contattata");
  await page.click("button[data-act=passo]"); await page.click(".sheet button[data-tipo=piano]");
  check((await riga.innerText()).trim() === "Segna anche l'invito.", "115: Olga (contatto già segnato): «Segna anche l'invito.»");
  const [c1, p1] = [conta("contatto"), conta("piano")];
  await page.click(".sheet button:has-text('Salva')"); await page.getByText("Piano segnato").waitFor(); await sync(page);
  check(conta("contatto") === c1 && conta("piano") === p1 + 1 && DB.passi.filter(x => x.persona_id === idChiusi(41) && x.tipo === "contatto").length === 1
    && DB.passi.filter(x => x.persona_id === idChiusi(41) && x.segnato_con).map(x => x.tipo).join() === "invito", "115: Piano con il contatto già segnato = solo +1 piano");
  // il passo successivo non ripete la riga: dopo il piano il follow-up non deve segnare niente
  await page.click("button[data-act=passo]");
  check(await page.locator(".sheet button[data-tipo=followup].on").count() === 1 && !(await riga.count()), "115: Follow-up con contatto, invito e piano già segnati: nessuna riga");
  await page.click(".sheet [data-act=chiudi]");

  // «Com'è andata?» (Pino ha un follow-up in agenda oggi): «Fatto» segna il follow-up e il database spunta gli altri tre
  await schedaChiusi(page, "Pino Seguito");
  const c2 = conta("contatto"), p2 = conta("piano");
  await page.click(".prossima button[data-act=agenda-fatto]");
  await page.click(".sheet button[data-r=followup]"); await page.getByText("Follow-up segnato").waitFor(); await sync(page);
  check(JSON.stringify(DB.passi.filter(x => x.persona_id === idChiusi(42)).sort((a, b) => a.creato_il < b.creato_il ? -1 : 1).map(x => x.tipo)) === JSON.stringify(["contatto", "invito", "piano", "followup"])
    && conta("contatto") === c2 + 1 && conta("piano") === p2 + 1, "115: «Com'è andata?» → Fatto: follow-up più contatto, invito e piano automatici (+1 contatto, +1 piano)");
  check(!DB.passi.some(x => x.persona_id === idChiusi(42) && x.tipo === "followup" && x.segnato_con), "115: il follow-up non si aggiunge mai da solo");
  // «Riapri il percorso» non li toglie
  await page.click("button[data-act=passo]"); await page.click(".sheet button[data-tipo=chiusura]");
  await page.click(".sheet label.chip:has(span:text-is('No'))"); await page.click(".sheet button:has-text('Salva')"); await page.getByText("Chiusura · No segnato").waitFor();
  await page.click("button[data-act=riapri-persona]"); await page.locator("#app .card").first().locator(".percorso-persona").waitFor(); await sync(page);
  check(DB.passi.filter(x => x.persona_id === idChiusi(42) && x.segnato_con).length === 3, "115: «Riapri il percorso» lascia i passi automatici");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "115: a 360 px niente scorrimento di lato");
  await tavola(S + "/e2e/115-passi-light.png", ritagli.light); await tavola(S + "/e2e/115-passi-dark.png", ritagli.dark, true);
  await ctx.close();
  togliChiusi();
}

// 116. Un Piano in calendario segna subito l'invito (27 novembre 2026, regola di Stefano). Salvando un appuntamento con Per
//      cosa = «Piano» (scheda del calendario, «E adesso?» di «Segna un passo», «Quando è il piano?» dopo «Com'è andata?») per
//      una persona della Lista senza esito che non ha ancora un invito: un passo «invito» di oggi, «Sì, appuntamento
//      fissato»; il contatto, se manca, lo aggiunge il database (071). Mai due inviti; spostando o togliendo l'appuntamento
//      l'invito resta; niente per Clienti e persone chiuse.
{
  preparaChiusi();
  const pid = idChiusi(1);
  const nuova = (n, nome, extra) => DB.persone.push(Object.assign({ id:idChiusi(n), proprietario:pid, nome, fase:"lista", esito:null, prossima_data:null,
    prossima_nota:null, prossima_per:null, prossima_come:null, creato_il:new Date(Date.now() - 5 * 864e5).toISOString() }, extra || {}));
  const passo = (n, tipo, extra) => DB.passi.push(Object.assign({ id:idChiusi(n) + "-" + tipo, persona_id:idChiusi(n), proprietario:pid, tipo, data:dataPiu(-2),
    esito:null, importato:false, attivita_id:null, creato_il:new Date(Date.now() - 2 * 864e5).toISOString() }, extra || {}));
  nuova(50, "Rita Lista"); nuova(51, "Sara Invitata", { fase:"invitato" }); passo(51, "contatto"); passo(51, "invito");
  nuova(52, "Tino Contatto"); nuova(53, "Ugo Nonora", { fase:"contattato", esito:"non_ora" }); passo(53, "contatto"); passo(53, "chiusura", { esito:"non_ora" });
  nuova(54, "Vera Fissare", { fase:"contattato", prossima_data:dataPiu(0), prossima_per:"fissare_piano" }); passo(54, "contatto");
  ({ ctx, page } = await apriChiusi());
  const ritagli = { light:[], dark:[] };
  const nascondiToast = v => page.evaluate(v => { const t = document.getElementById("toast"); if(t) t.style.visibility = v; }, v);
  const foto = async (titolo, loc, alto) => { await nascondiToast("hidden"); if(alto) await page.setViewportSize({ width:360, height:2000 });
    for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
      ritagli[tema].push({ titolo, png:await page.locator(loc).first().screenshot() }); }
    await page.emulateMedia({ colorScheme:"light" }); if(alto) await page.setViewportSize({ width:360, height:780 }); await nascondiToast(""); };
  const conta = tipo => DB.activities.filter(a => a.partner_id === pid && a.tipo === tipo).length;
  const passiDi = n => DB.passi.filter(x => x.persona_id === idChiusi(n));
  const inviti = n => passiDi(n).filter(x => x.tipo === "invito");
  const passiScheda = async () => (await page.locator(".card", { hasText:"I passi" }).locator("li .grow").allInnerTexts()).map(x => x.replace(/\s+/g, " ").trim());
  const calendario = async (nome, per, giorno) => {
    await schedaChiusi(page, nome);
    await page.click(".prossima button[data-act=agenda]");
    await page.check(`.sheet input[name=per][value=${per}]`, { force:true });
    await page.click(`.sheet label.chip:has(span:text-is('${giorno || "Domani"}'))`);
  };

  // Rita, in lista: Piano in calendario = invito e contatto segnati, +1 contatto nei numeri (il piano no: non c'è ancora stato)
  await sync(page);
  const [c0, p0] = [conta("contatto"), conta("piano")];
  await calendario("Rita Lista", "piano");
  await page.fill(".sheet input[name=ora]", "20:30");
  check(!(await aCapoIn(page.locator(".sheet"), "legend, label.chip span, .giorno-scelto .small, .avviso-ieri .grow .small")).length,
    "116: la scheda del calendario con Per cosa = Piano non va a capo a 360 px (" + (await aCapoIn(page.locator(".sheet"), "legend, label.chip span, .giorno-scelto .small, .avviso-ieri .grow .small")).join(" | ") + ")");
  await foto("Rita: calendario, Per cosa = Piano", ".sheet-box", true);
  await page.click(".sheet button:has-text('Salva')"); await page.getByText("In agenda: domani").waitFor(); await sync(page);
  const inv = inviti(50);
  check(inv.length === 1 && inv[0].data === dataPiu(0) && inv[0].reazione === "Sì, appuntamento fissato" && !inv[0].segnato_con,
    "116: Piano in agenda per Rita: un invito di oggi, «Sì, appuntamento fissato»");
  check(passiDi(50).filter(x => x.tipo === "contatto").length === 1 && passiDi(50).find(x => x.tipo === "contatto").segnato_con === inv[0].id,
    "116: il contatto che mancava lo aggiunge il database (collegato all'invito)");
  check(conta("contatto") === c0 + 1 && conta("piano") === p0, "116: Piano in agenda per una persona In lista = +1 contatto nei numeri (il piano no)");
  check(DB.persone.find(x => x.id === idChiusi(50)).fase === "invitato" && DB.persone.find(x => x.id === idChiusi(50)).prossima_per === "piano", "116: Rita è «Invitato», con il piano in agenda");
  check(await page.locator(".prossima button[data-act=agenda-fatto]").isVisible(), "116: nella scheda «Fatto»");
  check(JSON.stringify(await passiScheda()) === JSON.stringify(["Invito Sì, appuntamento fissato", "Contatto · segnato in automatico"]),
    "116: tra i passi l'invito e il contatto automatico (" + (await passiScheda()).join(" | ") + ")");
  await foto("Rita: la scheda dopo il salvataggio", "#app .card >> nth=0");
  await foto("Rita: i passi", "#app .card >> nth=1");
  await page.click("button[data-act=torna-lista]");
  check(await page.locator(".persone li", { hasText:"Rita Lista" }).locator("button.cal.on").count() === 1, "116: nella Lista l'icona del calendario è accesa");
  await foto("Rita nella Lista", ".persone li:has-text('Rita Lista')");

  // spostando l'appuntamento (sempre Piano) nessun invito in più; togliendolo dall'agenda l'invito resta
  await calendario("Rita Lista", "piano", "Oggi");
  await page.click(".sheet button:has-text('Salva')"); await page.getByText("In agenda: oggi").waitFor(); await sync(page);
  check(inviti(50).length === 1 && conta("contatto") === c0 + 1, "116: spostando il piano, mai due inviti");
  await page.click(".prossima button[data-act=agenda]"); await page.click(".sheet button[data-act=agenda-togli]"); await page.getByText("Tolto dall'agenda").waitFor(); await sync(page);
  check(inviti(50).length === 1 && !DB.persone.find(x => x.id === idChiusi(50)).prossima_per, "116: togliendo l'appuntamento dall'agenda l'invito resta");

  // Sara ha già l'invito: niente in più
  await sync(page);
  const [c1, n1] = [conta("contatto"), passiDi(51).length];
  await calendario("Sara Invitata", "piano");
  await page.click(".sheet button:has-text('Salva')"); await page.getByText("In agenda: domani").waitFor(); await sync(page);
  check(passiDi(51).length === n1 && conta("contatto") === c1, "116: Piano in agenda con l'invito già segnato = niente in più");

  // Ugo è chiuso («Non ora»): niente invito
  await calendario("Ugo Nonora", "piano");
  await page.click(".sheet button:has-text('Salva')"); await page.getByText("In agenda: domani").waitFor(); await sync(page);
  check(!inviti(53).length, "116: per una persona chiusa (Non ora) il piano in agenda non segna l'invito");

  // «E adesso?» di «Segna un passo»: Tino, contatto e poi Piano in agenda (saltando «Fissare il piano") = un contatto, un invito
  await sync(page);
  const c2 = conta("contatto");
  await schedaChiusi(page, "Tino Contatto");
  await page.click("button[data-act=passo]");
  await page.click(".sheet .agenda-dopo label.chip:has(span:text-is('Piano'))");
  await page.click(".sheet .agenda-dopo label.chip:has(span:text-is('Domani'))");
  await page.click(".sheet button:has-text('Salva')"); await page.getByText("Contatto segnato").waitFor(); await sync(page);
  check(passiDi(52).filter(x => x.tipo === "contatto").length === 1 && inviti(52).length === 1 && inviti(52)[0].reazione === "Sì, appuntamento fissato"
    && conta("contatto") === c2 + 1, "116: «E adesso?» con Piano: un contatto (il passo segnato) e un invito, nessun doppione");
  // e se il passo segnato è proprio l'invito, non se ne aggiunge un secondo
  await page.click("button[data-act=passo]");
  check(await page.locator(".sheet button[data-tipo=piano].on").count() === 1, "116: dopo l'invito si propone il piano");
  await page.click(".sheet button[data-tipo=invito]");
  await page.click(".sheet .agenda-dopo label.chip:has(span:text-is('Domani'))");
  await page.click(".sheet button:has-text('Salva')"); await page.getByText("Invito segnato").waitFor(); await sync(page);
  check(inviti(52).length === 2 && inviti(52).filter(x => x.reazione === "Sì, appuntamento fissato").length === 1, "116: un invito segnato a mano con il piano in agenda: nessun invito automatico in più");

  // «Com'è andata?» → «Piano fissato» segna l'invito; poi «Quando è il piano?» non ne aggiunge un altro
  await schedaChiusi(page, "Vera Fissare");
  await page.click(".prossima button[data-act=agenda-fatto]");
  await page.click(".sheet button[data-r=piano_fissato]");
  await page.locator(".sheet h2", { hasText:"Quando è il piano?" }).waitFor();
  await page.click(".sheet label.chip:has(span:text-is('Domani'))");
  await page.click(".sheet button:has-text('Salva')"); await page.getByText("In agenda: domani").waitFor(); await sync(page);
  check(inviti(54).length === 1 && DB.persone.find(x => x.id === idChiusi(54)).prossima_per === "piano", "116: «Piano fissato» e poi «Quando è il piano?»: un invito solo");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "116: a 360 px niente scorrimento di lato");
  await tavola(S + "/e2e/116-piano-light.png", ritagli.light); await tavola(S + "/e2e/116-piano-dark.png", ritagli.dark, true);
  await ctx.close();
  togliChiusi();
}

// 117. Il testo dell'appuntamento non va a capo a 360 px (27 novembre 2026, scelta di Stefano). Nella riga della Lista, con un
//      appuntamento, al posto della fase (si vede dai pallini) solo quando e per cosa: «Domani · 18:30 · fissare il piano»;
//      «Oggi» e «Domani» senza la data; in ritardo «In ritardo · follow-up» (nella scheda la data, senza l'ora). «Non ora · 25 febbraio». Nella scheda, in grassetto quando e
//      sotto, piccolo, come, per cosa e nota. Se non ci sta, i puntini. Lo stesso nei Clienti.
{
  preparaChiusi();
  const pid = idChiusi(1);
  const nuova = (n, nome, extra) => DB.persone.push(Object.assign({ id:idChiusi(n), proprietario:pid, nome, fase:"contattato", esito:null, prossima_data:null,
    prossima_nota:null, prossima_per:null, prossima_come:null, creato_il:new Date(Date.now() - 5 * 864e5).toISOString() }, extra || {}));
  nuova(70, "Lia Domani", { prossima_data:dataPiu(1), prossima_ora:"18:30", prossima_come:"whatsapp", prossima_per:"fissare_piano" });
  nuova(71, "Max Ritardo", { prossima_data:dataPiu(-3), prossima_ora:"18:30", prossima_come:"telefono", prossima_per:"followup" });
  nuova(72, "Ada Lunga", { prossima_data:dataPiu(5), prossima_ora:"18:30", prossima_come:"persona", prossima_per:"contatto_persona",
    prossima_nota:"portare il catalogo e i campioni della crema" });
  nuova(73, "Rino Cliente", { fase:"lista", esito:"cliente", prossima_data:dataPiu(0), prossima_ora:"09:15", prossima_come:"telefono", prossima_per:"riordino" });
  DB.passi.push({ id:idChiusi(73) + "-c", persona_id:idChiusi(73), proprietario:pid, tipo:"chiusura", esito:"cliente", data:dataPiu(-30), importato:false, attivita_id:null,
    creato_il:new Date(Date.now() - 30 * 864e5).toISOString() });
  ({ ctx, page } = await apriChiusi());
  const ritagli = { light:[], dark:[] };
  const foto = async (titolo, loc) => { for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
      ritagli[tema].push({ titolo, png:await page.locator(loc).first().screenshot() }); } await page.emulateMedia({ colorScheme:"light" }); };
  const sotto = nome => page.locator(".persone li", { hasText:nome }).locator(".grow > .small").last();
  const tagliato = loc => loc.evaluate(e => { const x = e.querySelector(".una-riga") || e; return x.scrollWidth > x.clientWidth + 1; });
  const attese = { "Lia Domani":"Domani · 18:30 · fissare il piano", "Max Ritardo":"In ritardo · follow-up",
    "Dino Nonora":"Non ora · " + risentiChiusi.replace("da risentire il ", "") };
  for(const [nome, t] of Object.entries(attese)){
    check((await sotto(nome).innerText()).trim() === t, `117: riga di ${nome}: «${t}» (${(await sotto(nome).innerText()).trim()})`);
    check(!(await aCapoIn(page.locator(".persone li", { hasText:nome }), ".grow > .small")).length && !(await tagliato(sotto(nome))), `117: riga di ${nome}: una riga, senza puntini`);
  }
  check(!(await aCapoIn(page.locator(".persone li", { hasText:"Ada Lunga" }), ".grow > .small")).length, "117: riga di Ada (testo lungo): una riga sola (con i puntini)");
  for(const nome of ["Ada Lunga", "Lia Domani", "Max Ritardo"])
    check(await page.locator(".persone li", { hasText:nome }).evaluate(li => { const b = li.querySelector("button.cal"), r = li.getBoundingClientRect();
      return !!b && b.getBoundingClientRect().right <= r.right + 0.5 && b.getBoundingClientRect().width > 30; }), `117: riga di ${nome}: l'icona del calendario resta tutta dentro`);
  check(await page.locator(".persone li", { hasText:"Lia Domani" }).locator(".agenda-testo").count() === 1, "117: il testo dell'appuntamento resta verde");
  await foto("La Lista", ".card:has(ul.persone)");
  // la scheda: quando in grassetto, sotto come, per cosa e nota
  const scheda = async (nome, quando, dettagli) => {
    await schedaChiusi(page, nome);
    const b = page.locator(".prossima .prossima-testo b"), d = page.locator(".prossima .prossima-dettagli");
    check((await b.innerText()).trim() === quando && (await d.innerText()).trim() === dettagli, `117: scheda di ${nome}: «${quando}» / «${dettagli}» (${await b.innerText()} / ${await d.innerText()})`);
    check(!(await aCapoIn(page.locator(".prossima"), ".prossima-testo b, .prossima-dettagli")).length, `117: scheda di ${nome}: niente a capo a 360 px`);
    return tagliato(d);
  };
  check(!(await scheda("Lia Domani", "Domani · 18:30", "WhatsApp · fissare il piano")), "117: Lia: i dettagli stanno interi");
  await foto("Lia: In agenda", ".prossima");
  await scheda("Max Ritardo", `In ritardo · ${giornoMappaIt(dataPiu(-3) + "T12:00:00")}`, "Telefono · follow-up");
  await foto("Max: in ritardo", ".prossima");
  check(await scheda("Ada Lunga", `${giornoMappaIt(dataPiu(5) + "T12:00:00")} · 18:30`, "Di persona · contatto di persona · portare il catalogo e i campioni della crema"),
    "117: Ada: la nota lunga finisce con i puntini");
  await foto("Ada: nota lunga", ".prossima");
  // nei Clienti lo stesso
  await page.click("button[data-act=torna-lista]"); await page.click("button[data-sez=clienti]");
  const cli = page.locator(".persone li", { hasText:"Rino Cliente" }).locator(".grow > .small").last();
  check((await cli.innerText()).trim() === "Oggi · 09:15 · riordino" && !(await aCapoIn(page.locator(".persone li", { hasText:"Rino Cliente" }), ".grow > .small")).length,
    "117: Clienti, riga: «Oggi · 09:15 · riordino» (" + (await cli.innerText()).trim() + ")");
  await page.locator("button[data-act=apri-cliente]", { hasText:"Rino Cliente" }).click();
  check((await page.locator(".prossima .prossima-testo b").innerText()).trim() === "Oggi · 09:15" && (await page.locator(".prossima .prossima-dettagli").innerText()).trim() === "Telefono · riordino",
    "117: Clienti, scheda: «Oggi · 09:15» / «Telefono · riordino»");
  await foto("Rino (cliente): In agenda", ".prossima");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "117: a 360 px niente scorrimento di lato");
  // sicurezza: la nota scritta dall'utente passa per esc
  check(await page.evaluate(() => { const h = GROWUP_TEST.testoAgendaScheda({ prossima_data:"2030-01-01", prossima_per:"altro", prossima_nota:"<img src=x onerror=alert(1)>" }, "");
    return !h.includes("<img") && h.includes("&lt;img"); }), "117: una nota con codice si vede come testo");
  await tavola(S + "/e2e/117-agenda-corta-light.png", ritagli.light); await tavola(S + "/e2e/117-agenda-corta-dark.png", ritagli.dark, true);
  await ctx.close();
  togliChiusi();
}

// 118. Il «Rimanda» dei Clienti è un vero appuntamento (27 novembre 2026, scelta di Stefano). Salva anche il suo «per cosa»
//      (come proposto dal calendario: riordino, come si è trovato o auguri) e svuota il resto dell'agenda (niente come, ora o
//      avviso vecchi): icona accesa, «Fatto», «Com'è andata?». «Togli il rinvio» e un ordine nuovo svuotano l'agenda del tutto.
{
  preparaChiusi();
  const pid = idChiusi(1);
  DB.persone.push({ id:idChiusi(80), proprietario:pid, nome:"Zeno Cliente", fase:"lista", esito:"cliente", prossima_data:dataPiu(1), prossima_ora:"10:00",
    prossima_come:"telefono", prossima_per:"consegna", prossima_nota:"vecchia", prossima_avviso:60, creato_il:new Date(Date.now() - 40 * 864e5).toISOString() });
  DB.passi.push({ id:idChiusi(80) + "-c", persona_id:idChiusi(80), proprietario:pid, tipo:"chiusura", esito:"cliente", data:dataPiu(-30), importato:false, attivita_id:null,
    creato_il:new Date(Date.now() - 30 * 864e5).toISOString() });
  ({ ctx, page } = await apriChiusi());
  const ritagli = { light:[], dark:[] };
  const foto = async (titolo, loc) => { await page.evaluate(() => { const t = document.getElementById("toast"); if(t) t.style.visibility = "hidden"; });
    for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
      ritagli[tema].push({ titolo, png:await page.locator(loc).first().screenshot() }); }
    await page.emulateMedia({ colorScheme:"light" }); await page.evaluate(() => { const t = document.getElementById("toast"); if(t) t.style.visibility = ""; }); };
  const zeno = () => DB.persone.find(x => x.id === idChiusi(80));
  await page.click("button[data-sez=clienti]");
  await page.locator("button[data-act=apri-cliente]", { hasText:"Zeno Cliente" }).click();
  await page.click("button[data-act=rimanda-cliente]");
  check(await page.locator(".sheet p.small").first().innerText().then(t => t.includes("Quel giorno lo trovi in agenda.")), "118: il foglio dice che quel giorno è in agenda");
  check((await page.locator(".sheet button[data-act=rimanda-togli]").innerText()).trim() === `Togli il rinvio del ${giornoMappaIt(dataPiu(1) + "T12:00:00")}`
    && !(await aCapoIn(page.locator(".sheet"), "button, label.chip span")).length, "118: «Togli il rinvio del …» e le scelte non vanno a capo a 360 px");
  await page.click(".sheet label.chip:has-text('2 settimane')");
  await page.fill(".sheet input[name=nota]", "ne ha ancora mezzo flacone");
  await foto("Zeno: Rimanda", ".sheet-box");
  await page.click(".sheet button:has-text('Rimanda')"); await page.getByText("Rimandato").waitFor(); await sync(page);
  const z = zeno();
  check(z.prossima_data === dataPiu(14) && z.prossima_per === "riordino" && z.prossima_nota === "ne ha ancora mezzo flacone"
    && z.prossima_ora == null && z.prossima_come == null && z.prossima_avviso == null && z.prossima_giorno_prima === false,
    "118: il rinvio salva giorno, «per cosa» (riordino) e nota; niente ora, come o avviso vecchi");
  check(await page.locator(".prossima button[data-act=agenda-fatto]").isVisible()
    && (await page.locator(".prossima .prossima-dettagli").innerText()).trim() === "riordino · ne ha ancora mezzo flacone", "118: nella scheda è in agenda, con «Fatto»");
  await foto("Zeno: la scheda dopo il rinvio", "#app .card >> nth=0");
  await page.click(".prossima button[data-act=agenda-fatto]");
  check(JSON.stringify(await page.locator(".sheet .risposte-agenda button").allInnerTexts()) === JSON.stringify(["Ha riordinato", "Non ora", "Non risponde"]),
    "118: «Com'è andata?» chiede del riordino");
  await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=torna-clienti]");
  const riga = page.locator(".persone li", { hasText:"Zeno Cliente" });
  check(await riga.locator("button.cal.on").count() === 1 && !(await aCapoIn(riga, ".grow > .small")).length, "118: nella riga dei Clienti l'icona è accesa, su una riga");
  await foto("Zeno nei Clienti", ".persone li:has-text('Zeno Cliente')");
  // «Togli il rinvio» svuota l'agenda del tutto
  await page.locator("button[data-act=apri-cliente]", { hasText:"Zeno Cliente" }).click();
  await page.click("button[data-act=rimanda-cliente]"); await page.click(".sheet button[data-act=rimanda-togli]"); await page.getByText("Rinvio tolto").waitFor(); await sync(page);
  check(["prossima_data", "prossima_ora", "prossima_nota", "prossima_per", "prossima_come", "prossima_avviso"].every(k => zeno()[k] == null), "118: «Togli il rinvio» svuota l'agenda del tutto");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "118: a 360 px niente scorrimento di lato");
  await tavola(S + "/e2e/118-rimanda-light.png", ritagli.light); await tavola(S + "/e2e/118-rimanda-dark.png", ritagli.dark, true);
  await ctx.close();
  togliChiusi();
}

// 119. L'ordine di Io (28 novembre 2026, scelta di Stefano; dal 5 dicembre 2026 la lista unica del punto 5). A partenza completata, sotto le due domande: prima «Oggi per la
//      tua strategia» (i binari), poi «La tua strategia», poi tutto il resto nell'ordine di prima. Con il Seguimi acceso «Da
//      fare oggi» sale in cima subito prima dei binari e non si ripete più in basso (i binari non ripetono Lista e Clienti).
//      Con la partenza in corso Io resta com'era. Ogni sezione una volta sola, anche con «Come vuoi lavorare?» e senza mappa.
//      Il tocco su un avviso che porta alla lista di oggi scorre ancora fino ai binari.
{
  const id = n => "a1190000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString();
  const spMese = (m, k) => { const [y, mm] = m.split("-").map(Number), t = y * 12 + mm - 1 + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; };
  const mesePrima = spMese(meseOra(), -1);
  const oggiIt = new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome" }).format(new Date());
  const cod = n => "7919" + String(n).padStart(3, "0");
  const io = (n, nome, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:"R", stato:"attivo", codice_invito:"OR" + n + "XX", codice_amway:cod(n),
    chiave:"9" + String(n).padStart(2, "0") + "0".repeat(29), privacy_accettata_il:quando(-300), confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-300),
    ultimo_aggiornamento:ora, data_iscrizione:giorno(-700) }, extra));
  const sotto = (n, nome, sponsor, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:id(sponsor), stato:"gestito", gestore_id:id(sponsor),
    codice_invito:"OR" + n + "XX", codice_amway:cod(n), partenza_confermata_il:ora, creato_il:quando(-300), data_iscrizione:giorno(-500) }, extra));
  const linee = l => l.map(([n, vpg]) => ({ codice:cod(n), vpg }));
  const tutti = []; for(let n = 10; n <= 80; n++) tutti.push(id(n));
  const chiave = n => "9" + String(n).padStart(2, "0") + "0".repeat(29);
  // Ugo: situazione B, con un appuntamento di oggi, un cliente da sentire e Dino da seguire
  io(20, "Ugo Ordine"); sotto(21, "Lia Linea", 20); sotto(22, "Leo Linea", 20); sotto(23, "Max Poco", 20);
  DB.partners.push({ id:id(24), nome:"Dino Fermo", sponsor_id:id(20), stato:"attivo", codice_invito:"OR24XX", codice_amway:cod(24), privacy_accettata_il:quando(-200),
    creato_il:quando(-200), confermato_il:ora, partenza_confermata_il:ora, ultimo_aggiornamento:quando(-12), data_iscrizione:giorno(-210) });
  mappa(id(20), 110, 600, { mese:mesePrima, linee:linee([[21, 300], [22, 150], [23, 40]]) });
  mappa(id(20), 100, 500, { linee:linee([[21, 260], [22, 95], [23, 40], [24, 0]]) });
  mappa(id(21), 80, 260); mappa(id(22), 100, 95);
  // Cora: tre linee attive, «Come vuoi lavorare?»
  io(30, "Cora Scelta", { qualifica_iniziale:"foundation_9" }); sotto(31, "Ivo Uno", 30); sotto(32, "Ada Due", 30); sotto(33, "Eva Tre", 30);
  mappa(id(30), 150, 900, { mese:mesePrima, linee:linee([[31, 250], [32, 180], [33, 120]]) });
  mappa(id(30), 150, 700, { linee:linee([[31, 220], [32, 150], [33, 110]]) });
  // Furio: nessuna mappa
  io(40, "Furio Senza");
  // Gino: partenza in corso
  io(50, "Gino Percorso", { data_iscrizione:giorno(-5), privacy_accettata_il:quando(-4), creato_il:quando(-4), conPercorso:true });
  DB.obiettivi = (DB.obiettivi || []).concat([{ partner_id:id(50), cifra_mese:300, entro:"2027-06-01", perche:"Per la famiglia" }]);
  DB.persone = (DB.persone || []).concat([
    { id:"o119a", proprietario:id(20), nome:"Anna Agenda", fase:"contattato", esito:null, prossima_data:oggiIt, prossima_per:"fissare", creato_il:quando(-20) },
    { id:"o119b", proprietario:id(20), nome:"Carlo Cliente", fase:"lista", esito:"cliente", prossima_data:oggiIt, prossima_per:"riordino", creato_il:quando(-40) },
    { id:"o119c", proprietario:id(50), nome:"Gina Agenda", fase:"contattato", esito:null, prossima_data:oggiIt, prossima_per:"fissare", creato_il:quando(-3) }]);
  const seguimi = (n, si) => { DB.seguimi = (DB.seguimi || []).filter(x => x.partner_id !== id(n)).concat(si ? [{ partner_id:id(n), attivo:true, condividi:true }] : []);
    DB.seguimiGiorni = (DB.seguimiGiorni || []).filter(x => x.partner_id !== id(n)); };
  const apriCome = async (n, dove) => { const r = await apri({ viewport:{ width:360, height:780 } }, (dove || "") + "#chiave=" + chiave(n));
    await r.page.locator(".testata h1").waitFor(); await r.page.waitForTimeout(300); return r; };
  /* le card di Io, dall'alto in basso (solo quelle di primo livello), col nome della sezione */
  const ordine = pg => pg.evaluate(() => {
    const k = ["domanda-condividi", "domanda-notifiche", "da-fare-oggi", "oggi-strategia", "strategia", "festa", "primi-passi", "per-iniziare", "percorso-partenza",
      "miei-numeri", "oggi-lista", "da-seguire", "serie", "mio-mese", "promemoria-chiusura", "diario"];
    return [...document.querySelectorAll("#app .card")].filter(c => !c.parentElement.closest(".card"))
      .map(c => k.find(x => c.classList.contains(x)) || "?" + c.className.replace(/\s+/g, ".")); });
  /* (5 dicembre 2026) chi è già in attività ha «Per iniziare» (il link personale da salvare), dal punto 5 in fondo: qui si guarda il resto */
  const ordineDopo = async pg => { const o = await ordine(pg); return o[o.length - 1] === "per-iniziare" ? o.slice(0, -1) : o.concat(["manca per-iniziare"]); };
  const unaVolta = o => o.every((x, i) => o.indexOf(x) === i);
  const ritagli = { light:[], dark:[] };
  const foto = async (pg, titolo) => { for(const tema of ["light", "dark"]){ await pg.emulateMedia({ colorScheme:tema }); await pg.waitForTimeout(80);
    ritagli[tema].push({ titolo, png:await pg.screenshot({ clip:{ x:0, y:0, width:360, height:780 } }) }); } await pg.emulateMedia({ colorScheme:"light" }); };

  // Seguimi spento: binari, strategia, poi il resto
  seguimi(20, false);
  ({ ctx, page } = await apriCome(20));
  let o = await ordineDopo(page);
  check(o.join(",") === "oggi-lista", "119 Seguimi spento: l'ordine completo di Oggi, la lista sola con «Per iniziare» in fondo (" + o.join(",") + ")");
  check(!o.includes("oggi-strategia") && !o.includes("strategia") && !o.includes("miei-numeri") && unaVolta(o) && !o.some(x => x.startsWith("?")),
    "119 Seguimi spento: niente binari né strategia (stanno nella scheda Obiettivo); ogni sezione una volta (" + o.join(",") + ")");
  await alMese(page); const om = await ordine(page);
  check(om[0] === "miei-numeri" && om.includes("serie") && om.includes("mio-mese") && om.includes("diario") && !om.includes("oggi-strategia") && !om.includes("strategia"),
    "119 «Il mio mese»: in cima il cruscotto, poi serie, mese e diario; niente strategia (" + om.join(",") + ")");
  await alGiorno(page); await tutteOggi(page);
  const t119 = await page.locator("#app .card.oggi-lista").innerText();
  check(t119.includes("Anna Agenda") && t119.includes("Carlo Cliente") && t119.includes("Dino Fermo"), "119 Seguimi spento: nella lista di oggi la Lista, i Clienti e il gruppo di oggi");
  await foto(page, "Seguimi spento");
  await ctx.close();

  // Seguimi acceso: «Da fare oggi» in cima, subito prima dei binari, una volta sola; i binari senza Lista e Clienti
  seguimi(20, true);
  ({ ctx, page } = await apriCome(20));
  await page.locator("#app .lista-oggi").waitFor();
  o = await ordineDopo(page);
  check(o.join(",") === "oggi-lista", "119 Seguimi acceso: l'ordine completo di Oggi, le azioni del Seguimi nella stessa lista (" + o.join(",") + ")");
  await tutteOggi(page);
  const nomi119 = await page.locator("#app .lista-oggi .oggi-riga .oggi-nome b").allInnerTexts();
  check(!o.includes("da-fare-oggi") && !o.includes("oggi-strategia") && !o.includes("strategia") && unaVolta(o) && nomi119.length === new Set(nomi119).size,
    "119 Seguimi acceso: niente «Da fare oggi» a parte, ogni persona una volta (" + nomi119.join(", ") + ")");
  await foto(page, "Seguimi acceso");
  await ctx.close();
  seguimi(20, false);

  // «Come vuoi lavorare?»: la card della scelta sta nella scheda Obiettivo; «Scegli ›» di «Per iniziare» apre la strategia e porta lì
  ({ ctx, page } = await apriCome(30));
  check(!(await page.locator("#app .card.strategia").count()), "119 «Come vuoi lavorare?»: in Oggi niente card della strategia");
  await page.click("#app .card.per-iniziare button[data-act=strategia-apri]");
  check(await page.locator(".sheet .strategia-intera").count() === 1, "119 «Scegli ›» di «Per iniziare» apre la strategia");
  await page.click(".sheet [data-act=chiudi]");
  check(await page.locator("button[data-act=vista-obiettivo][aria-selected=true]").count() === 1 && await page.locator("#app .card.strategia.scegli").count() === 1,
    "119 chiusa la strategia si è nella scheda Obiettivo, con la card della scelta");
  await ctx.close();

  // senza mappa: nella scheda Obiettivo «La tua strategia compare quando arriva la mappa»
  ({ ctx, page } = await apriCome(40));
  o = await ordineDopo(page);
  check(!o.includes("strategia") && unaVolta(o), "119 senza mappa: in Oggi niente strategia (" + o.join(",") + ")");
  await page.click("button[data-act=vista-obiettivo]");
  check(await page.locator("#app .card.strategia.senza-mappa").count() === 1, "119 senza mappa: nella scheda Obiettivo la strategia che aspetta la mappa");
  await ctx.close();

  // il tocco su un avviso che porta alla lista di oggi: scorre fino alla lista
  ({ ctx, page } = await apriCome(20, "?apri=contatto&id=a1190000-0000-4000-8000-0000000000ff"));
  await page.waitForTimeout(300);
  const dove = await page.evaluate(() => Math.round(document.querySelector("#app .card.oggi-lista").getBoundingClientRect().top));
  check(Math.abs(dove) <= 2 || await page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY < 2), "119 avviso: la pagina scorre fino alla lista di oggi (" + dove + ")");
  await ctx.close();

  // partenza in corso: tutto com'era (percorso, poi la lista di oggi; niente binari, niente strategia)
  ({ ctx, page } = await apriCome(50));
  o = await ordine(page);
  check(o.join(",") === "percorso-partenza,oggi-lista,serie,mio-mese,diario", "119 partenza in corso: l'ordine completo di Io, come prima");
  check(o.includes("percorso-partenza") && o.indexOf("oggi-lista") === o.indexOf("percorso-partenza") + 1 && !o.includes("oggi-strategia") && !o.includes("strategia")
    && unaVolta(o) && !o.some(x => x.startsWith("?")), "119 partenza in corso: Io com'era, il percorso e sotto la lista di oggi (" + o.join(",") + ")");
  await foto(page, "Partenza in corso");
  await ctx.close();
  seguimi(50, true);
  ({ ctx, page } = await apriCome(50));
  o = await ordine(page);
  check(o.join(",") === "percorso-partenza,da-fare-oggi,serie,mio-mese,diario", "119 partenza in corso con il Seguimi: l'ordine completo di Io, come prima");
  check(!o.includes("oggi-strategia") && !o.includes("strategia") && unaVolta(o) && !o.some(x => x.startsWith("?"))
    && (o.includes("da-fare-oggi") ? o.indexOf("da-fare-oggi") === o.indexOf("percorso-partenza") + 1 && !o.includes("oggi-lista") : o.indexOf("oggi-lista") === o.indexOf("percorso-partenza") + 1),
    "119 partenza in corso con il Seguimi: «Da fare oggi» (o la lista di oggi) al suo posto di prima, sotto il percorso (" + o.join(",") + ")");
  await ctx.close();
  seguimi(50, false);

  await tavola(S + "/e2e/119-ordine-io-light.png", ritagli.light); await tavola(S + "/e2e/119-ordine-io-dark.png", ritagli.dark, true);
  check(!errori.length, "119: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => !tutti.includes(p.id));
  DB.numeri = DB.numeri.filter(x => !tutti.includes(x.partner_id));
  DB.persone = DB.persone.filter(p => !["o119a", "o119b", "o119c"].includes(p.id));
  DB.obiettivi = DB.obiettivi.filter(o => !tutti.includes(o.partner_id));
}

// 120. «Il modello da duplicare» (29 novembre 2026, scelta di Stefano). Nella pagina Obiettivo, subito prima di «Il tuo
//      percorso fino a Diamante», un disegno fisso del Path to Bronze: «Tu» in alto e tre persone sotto, ciascuno con la soglia
//      del Path to Bronze (oggi 100 VP), e sotto la frase di Stefano. Colori neutri (è un modello, non uno stato), contrasto
//      almeno AA in chiaro e scuro, niente dati della persona, niente euro, niente pulsanti né animazioni. Sta tutto a 360 px
//      e i testi nei cerchi restano su una riga. Per i lettori di schermo: «Tu e tre linee, 100 VP ciascuno».
//      La soglia viene dalle impostazioni: se cambia, disegno e testo la seguono.
const FRASE_MODELLO = vp => `Tu e 3 persone, ${vp} VP ciascuno: è il Path to Bronze. Insegnalo alle tue 3 e loro alle loro: duplicando questo modello costruisci la strada verso ciò che vuoi.`;
/* controlli comuni sulla card del modello (usati anche dalla sezione 121): forma, testi, colori, contrasto e misure a 360 px */
const controllaModello = async (pg, chi, vp) => {
  const card = pg.locator("#app .card.modello-duplicare");
  check(await card.count() === 1, chi + ": la card «Il modello da duplicare» c'è, una volta");
  check((await card.locator(".eyebrow").innerText()).trim().toLowerCase() === "il modello da duplicare", chi + ": il titolo della card");
  check((await card.locator("p.modello-testo").innerText()).trim() === FRASE_MODELLO(vp), chi + ": la frase sotto il disegno, identica");
  const svg = card.locator("svg.modello");
  check(await svg.getAttribute("role") === "img" && await svg.getAttribute("aria-label") === `Tu e tre linee, ${vp} VP ciascuno`,
    chi + ": il disegno ha la descrizione per i lettori di schermo");
  const testi = await svg.locator("text").allTextContents();
  check(await svg.locator("circle").count() === 4 && await svg.locator("line").count() === 3
    && JSON.stringify(testi.map(t => t.trim())) === JSON.stringify(["Tu", `${vp} VP`, `${vp} VP`, `${vp} VP`, `${vp} VP`]),
    chi + ": quattro cerchi (Tu in alto, tre sotto) e tre linee (" + testi.join(" | ") + ")");
  const testoCard = await card.innerText();
  check(!testoCard.includes("€") && !/euro/i.test(testoCard) && !(await card.locator("button, a, input, select, textarea, details").count()),
    chi + ": niente euro, niente pulsanti o link");
  const fermo = await card.evaluate(c => !c.querySelector("animate, animateTransform, animateMotion, set")
    && [c, ...c.querySelectorAll("*")].every(e => { const s = getComputedStyle(e); return s.animationName === "none" && (parseFloat(s.transitionDuration) || 0) === 0; }));
  check(fermo, chi + ": niente animazioni");
  for(const tema of ["light", "dark"]){
    await pg.emulateMedia({ colorScheme:tema }); await pg.waitForTimeout(80);
    const c = await card.evaluate(el => {
      const rgb = s => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
      const lum = s => { const [r, g, b] = rgb(s).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const contrasto = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      /* grigio caldo: croma (distanza dal grigio puro) sotto 0,1 e rosso ≥ verde ≥ blu. Il verde dell'app (#127256) ha croma
         0,38, la pesca (#f08a4b) 0,65, l'ambra (#8a5f00) 0,54 */
      const caldo = s => { const [r, g, b] = rgb(s).map(v => v / 255); return Math.max(r, g, b) - Math.min(r, g, b) < 0.1 && r >= g && g >= b; };
      const cs = (sel, p) => getComputedStyle(el.querySelector(sel))[p];
      const fondoCard = getComputedStyle(el).backgroundColor, cerchio = cs("svg.modello circle", "fill"), bordo = cs("svg.modello circle", "stroke"),
        linea = cs("svg.modello line", "stroke"), testo = cs("svg.modello text", "fill"), frase = cs("p.modello-testo", "color");
      return { testoCerchio:contrasto(testo, cerchio), bordoCard:contrasto(bordo, fondoCard), bordoCerchio:contrasto(bordo, cerchio), lineaCard:contrasto(linea, fondoCard),
        fraseCard:contrasto(frase, fondoCard), neutri:[cerchio, bordo, linea, testo].every(caldo), colori:[cerchio, bordo, linea, testo].join(" ") };
    });
    check(c.testoCerchio >= 4.5 && c.fraseCard >= 4.5, `${chi} (${tema}): testi con contrasto almeno AA (nei cerchi ${c.testoCerchio.toFixed(1)}, frase ${c.fraseCard.toFixed(1)})`);
    check(c.bordoCard >= 3 && c.lineaCard >= 3 && c.bordoCerchio >= 3,
      `${chi} (${tema}): bordi e linee visibili, almeno 3:1 (bordo ${c.bordoCard.toFixed(1)}, linee ${c.lineaCard.toFixed(1)}, bordo sul cerchio ${c.bordoCerchio.toFixed(1)})`);
    check(c.neutri, `${chi} (${tema}): colori neutri (grigio caldo), niente verde, pesca o ambra (${c.colori})`);
  }
  await pg.emulateMedia({ colorScheme:"light" });
  const m = await card.evaluate(el => {
    const s = el.querySelector("svg.modello"), r = s.getBoundingClientRect();
    /* ogni testo sta dentro il suo cerchio, con margine: larghezza del testo < diametro, su una riga sola */
    const cerchi = [...s.querySelectorAll("circle")].map(c => ({ x:+c.getAttribute("cx"), y:+c.getAttribute("cy"), r:+c.getAttribute("r") }));
    const dentro = [...s.querySelectorAll("text")].every(t => { const b = t.getBBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
      const c = cerchi.find(c => Math.hypot(c.x - cx, c.y - cy) < c.r);
      return c && b.width < 2 * c.r - 8 && b.height < parseFloat(getComputedStyle(t).fontSize) * 1.6; });
    return { sinistra:r.left, destra:r.right, largo:document.documentElement.scrollWidth, dentro, alto:r.height };
  });
  check(m.sinistra >= 0 && m.destra <= 360 && m.largo <= 360 && m.alto > 100, `${chi}: il disegno sta tutto nello schermo a 360 px, senza scorrimento (${Math.round(m.sinistra)}–${Math.round(m.destra)}, pagina ${m.largo})`);
  check(m.dentro, chi + ": i testi stanno dentro i cerchi, su una riga");
};
{
  const id = n => "a1200000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString(), chiave = n => "c" + String(n).padStart(2, "0") + "0".repeat(29);
  const tutti = [id(10), id(11)];
  DB.partners.push({ id:id(10), nome:"Mara Modello", sponsor_id:"R", stato:"attivo", codice_invito:"MM120X", codice_amway:"7920010", chiave:chiave(10),
    privacy_accettata_il:quando(-300), confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-300), ultimo_aggiornamento:ora, data_iscrizione:giorno(-700) });
  DB.partners.push({ id:id(11), nome:"Pino Platino", sponsor_id:"R", stato:"attivo", codice_invito:"PP120X", codice_amway:"7920011", chiave:chiave(11), qualifica_iniziale:"platino",
    prossima_qualifica:"rubino", privacy_accettata_il:quando(-300), confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-300), ultimo_aggiornamento:ora, data_iscrizione:giorno(-900) });
  const apriObiettivo = async n => { const r = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + chiave(n));
    await r.page.locator(".testata h1").waitFor(); if(await r.page.locator(".sheet").count()) await r.page.click(".sheet [data-act=chiudi]");
    await r.page.click("button[data-act=vista-obiettivo]"); await r.page.locator(".card.visione").waitFor(); await r.page.waitForTimeout(200); return r; };
  /* le card di Obiettivo dall'alto in basso, col loro nome */
  const carteObiettivo = pg => pg.evaluate(() => [...document.querySelectorAll("#app .card")].filter(c => !c.parentElement.closest(".card")).map(c =>
    c.classList.contains("visione") ? "obiettivo" : c.classList.contains("strategia") ? "strategia" : c.classList.contains("modello-duplicare") ? "modello" : c.classList.contains("prossima-qualifica") ? "prossima-qualifica"
    : c.classList.contains("consigli") || c.querySelector("details.consigli") ? "come-arrivarci"
    : /Il tuo percorso fino a Diamante/i.test(c.innerText) ? "percorso" : /La tappa che vale la tua cifra/i.test(c.innerText) ? "tappa" : "?" + c.className));
  const ritagli = { light:[], dark:[] };
  const foto = async (pg, titolo) => { await pg.locator("#app .card.modello-duplicare").evaluate(c => window.scrollTo(0, c.getBoundingClientRect().top + window.scrollY - 70));
    await pg.waitForTimeout(100);
    for(const tema of ["light", "dark"]){ await pg.emulateMedia({ colorScheme:tema }); await pg.waitForTimeout(80);
      ritagli[tema].push({ titolo, png:await pg.screenshot({ clip:{ x:0, y:0, width:360, height:780 } }) }); } await pg.emulateMedia({ colorScheme:"light" }); };

  // app completa: obiettivo, tappa che vale la cifra, il modello, subito dopo il percorso fino a Diamante
  ({ ctx, page } = await apriObiettivo(10));
  let o = await carteObiettivo(page);
  check(o.indexOf("modello") >= 0 && o[o.indexOf("modello") + 1] === "percorso" && o[o.indexOf("modello") - 1] === "strategia" && o[o.indexOf("modello") - 2] === "tappa"
    && o.filter(x => x === "modello").length === 1,
    "120 app completa: il modello subito prima di «Il tuo percorso fino a Diamante», dopo la tappa che vale la cifra e la strategia (punto 3) (" + o.join(",") + ")");
  check(!(await page.locator("button[data-act=percorso-tutto]").count()), "120 app completa: niente «Vedi tutto il percorso» (non è la versione semplificata)");
  await controllaModello(page, "120 app completa", "100");
  check(!(await page.locator("#app .card.modello-duplicare").innerText()).includes("Mara"), "120 app completa: nessun dato della persona nella card");
  await foto(page, "App completa · Obiettivo");
  await ctx.close();

  // Platino: con «La prossima qualifica» il modello resta subito prima del percorso
  ({ ctx, page } = await apriObiettivo(11));
  o = await carteObiettivo(page);
  check(o[o.indexOf("modello") + 1] === "percorso" && o.indexOf("prossima-qualifica") > o.indexOf("percorso"),
    "120 Platino: il modello subito prima del percorso, «La prossima qualifica» più sotto (" + o.join(",") + ")");
  await ctx.close();

  // la soglia cambia nelle impostazioni: disegno, frase e descrizione la seguono
  DB.settings.push({ chiave:"soglia_linea_attiva", valore:150 });
  ({ ctx, page } = await apriObiettivo(10));
  await controllaModello(page, "120 soglia a 150", "150");
  await ctx.close();
  DB.settings = DB.settings.filter(s => s.chiave !== "soglia_linea_attiva");

  await tavola(S + "/e2e/120-modello-light.png", ritagli.light); await tavola(S + "/e2e/120-modello-dark.png", ritagli.dark, true);
  check(!errori.length, "120: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => !tutti.includes(p.id));
  DB.numeri = (DB.numeri || []).filter(x => !tutti.includes(x.partner_id));
  DB.obiettivi = (DB.obiettivi || []).filter(o => !tutti.includes(o.partner_id));
}

// 121. «Il modello da duplicare» nella versione semplificata per chi inizia (29 novembre 2026, scelta di Stefano): la card si
//      vede anche lì, subito prima del pulsante «Vedi tutto il percorso», quindi resta in vista anche a percorso chiuso.
//      Aprendo il percorso non si ripete; il percorso fino a Diamante compare sotto il pulsante, come prima.
{
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), ora = new Date().toISOString();
  DB.partners.push({ id:"mo121", nome:"Nina Nuova", sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:"d5".repeat(16), codice_invito:"MO121X",
    codice_amway:"7921010", data_iscrizione:giorno(-3), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, conPercorso:true });
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + "d5".repeat(16)));
  await page.getByText("Ciao Nina").waitFor();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  check(await page.evaluate(() => GROWUP_TEST.versioneSemplice()), "121: Nina vede la versione semplificata");
  await page.click("button[data-act=vista-obiettivo]"); await page.locator(".card.visione").waitFor(); await page.waitForTimeout(200);
  /* cosa viene subito dopo la card del modello e subito prima */
  const vicini = () => page.locator("#app .card.modello-duplicare").evaluate(c => ({
    dopo:c.nextElementSibling && (c.nextElementSibling.matches("button[data-act=percorso-tutto]") ? "vedi-tutto" : c.nextElementSibling.className),
    prima:c.previousElementSibling && (c.previousElementSibling.classList.contains("prossima-tappa") ? "prossima-tappa" : c.previousElementSibling.className) }));
  let v = await vicini();
  check(v.dopo === "vedi-tutto" && v.prima === "prossima-tappa", "121 semplice, percorso chiuso: il modello subito prima di «Vedi tutto il percorso», dopo «La prossima tappa» (" + JSON.stringify(v) + ")");
  check(await page.locator("button[data-act=percorso-tutto]").getAttribute("aria-expanded") === "false" && await page.locator("#app .card.modello-duplicare").isVisible()
    && !(await page.getByText("Il tuo percorso fino a Diamante").count()), "121 semplice: a percorso chiuso il modello resta in vista");
  await controllaModello(page, "121 semplice", "100");
  const ritagli = { light:[], dark:[] };
  const foto = async titolo => { await page.locator("#app .card.modello-duplicare").evaluate(c => window.scrollTo(0, c.getBoundingClientRect().top + window.scrollY - 70));
    await page.waitForTimeout(100);
    for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
      ritagli[tema].push({ titolo, png:await page.screenshot({ clip:{ x:0, y:0, width:360, height:780 } }) }); } await page.emulateMedia({ colorScheme:"light" }); };
  await foto("Semplificata · percorso chiuso");
  await page.click("button[data-act=percorso-tutto]");
  await page.getByText("Il tuo percorso fino a Diamante").waitFor();
  v = await vicini();
  const dopoBottone = await page.evaluate(() => { const b = document.querySelector("button[data-act=percorso-tutto]"), d = [...document.querySelectorAll("#app .card")].find(c => /Il tuo percorso fino a Diamante/.test(c.textContent));
    return !!(b.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING); });
  check(v.dopo === "vedi-tutto" && await page.locator("#app .card.modello-duplicare").count() === 1 && dopoBottone,
    "121 semplice, percorso aperto: il modello una volta sola, prima del pulsante; il percorso fino a Diamante sotto il pulsante");
  await foto("Semplificata · percorso aperto");
  await page.click("button[data-act=percorso-tutto]");
  check(await page.locator("#app .card.modello-duplicare").isVisible() && !(await page.getByText("Il tuo percorso fino a Diamante").count()), "121 semplice: richiudendo, il modello resta");
  await ctx.close();
  await tavola(S + "/e2e/121-modello-semplice-light.png", ritagli.light); await tavola(S + "/e2e/121-modello-semplice-dark.png", ritagli.dark, true);
  check(!errori.length, "121: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => p.id !== "mo121");
  DB.obiettivi = (DB.obiettivi || []).filter(o => o.partner_id !== "mo121");
}

// 122. La scheda del partner: in che linea è (2 dicembre 2026, richiesta di Stefano). Sotto il nome una riga con la posizione
//      rispetto a chi guarda, con il cerchietto di profondità dello stesso colore di «La mia struttura»: «Prima linea» per un
//      frontale, «Linea di Marco · 3° livello» più sotto. Sotto ancora la strada: «Tu › Marco › Giada»; ogni nome (tranne il suo)
//      apre la sua scheda. Si parte sempre da «Tu», mai l'upline. Lunga: «Tu › frontale › … › ultimi due», su una riga a 360 px.
//      Vale da qualsiasi punto si apra la scheda (Gruppo, «Da seguire oggi», le linee frontali di un'altra scheda).
//      Solo la struttura già caricata: nessuna lettura nuova dal database. Senza posto: «In attesa della mappa · ancora senza posto».
{
  const id = n => "a1220000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString(), chiave = "e6".repeat(16);
  DB.partners.push({ id:id(10), nome:"Ugo Guarda", sponsor_id:"R", stato:"attivo", codice_invito:"PS10XX", codice_amway:"7922010", chiave,
    privacy_accettata_il:quando(-300), confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-300), ultimo_aggiornamento:ora, data_iscrizione:giorno(-700) });
  const sotto = (n, nome, sp, extra) => DB.partners.push(Object.assign({ id:id(n), nome, sponsor_id:id(sp), stato:"gestito", gestore_id:id(10),
    codice_invito:"PS" + n + "XX", codice_amway:"79220" + n, partenza_confermata_il:ora, creato_il:quando(-300), data_iscrizione:giorno(-500) }, extra));
  sotto(11, "Marco Primo", 10); sotto(12, "Giada Seconda", 11); sotto(13, "Luca Terzo", 12);
  sotto(14, "Massimiliana Bartolomei Castellani", 13); sotto(15, "Teodoro Valentini De Rossi", 14);
  /* Dora usa l'app ed è ferma da 20 giorni: compare in «Da seguire oggi» */
  DB.partners.push({ id:id(16), nome:"Dora Ferma", sponsor_id:id(10), stato:"attivo", codice_invito:"PS16XX", codice_amway:"7922016", privacy_accettata_il:quando(-200),
    creato_il:quando(-200), confermato_il:ora, partenza_confermata_il:ora, ultimo_aggiornamento:quando(-20), data_iscrizione:giorno(-210) });
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + chiave));
  await page.locator(".testata h1").waitFor(); await page.waitForTimeout(300);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  /* le letture dal database fatte aprendo le schede: la riga nuova non ne aggiunge */
  await page.evaluate(() => { window.__chiamate = []; const api = window.GROWUP_API;
    for(const k of Object.keys(api)) if(typeof api[k] === "function"){ const f = api[k]; api[k] = (...a) => { window.__chiamate.push(k); return f(...a); }; } });
  const riga = () => page.locator("#app .posizione-scheda > span:not(.livello)").innerText().then(t => t.replace(/\s+/g, " ").trim());
  const strada = () => page.locator("#app .strada-scheda").innerText().then(t => t.replace(/\s+/g, " ").trim());
  const apriDalGruppo = async nome => { await page.click("button[data-act=vista-gruppo]"); await page.locator(".albero.struttura").waitFor();
    await page.locator(".albero.struttura .nome-apri", { hasText:nome }).click(); await page.locator("#app h2", { hasText:nome }).waitFor(); };
  const coloreAlbero = async nome => { await page.click("button[data-act=vista-gruppo]"); await page.locator(".albero.struttura").waitFor();
    const li = page.locator(".albero.struttura li", { hasText:nome }).first();
    return { n:await li.locator(".livello").innerText(), c:await li.locator(".livello").evaluate(e => getComputedStyle(e).backgroundColor) }; };
  const cerchio = async () => ({ n:await page.locator("#app .posizione-scheda .livello").innerText(),
    c:await page.locator("#app .posizione-scheda .livello").evaluate(e => getComputedStyle(e).backgroundColor) });
  const ritagli = { light:[], dark:[] };
  const foto = async titolo => { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(80);
    for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
      ritagli[tema].push({ titolo, png:await page.screenshot({ clip:{ x:0, y:0, width:360, height:470 } }) }); } await page.emulateMedia({ colorScheme:"light" }); };
  const unaRiga = async () => { const r = await page.locator("#app .strada-scheda").evaluate(e => ({ h:e.getBoundingClientRect().height, sw:e.scrollWidth, cw:e.clientWidth,
      dentro:e.getBoundingClientRect().right <= e.closest(".card").getBoundingClientRect().right + 0.5,
      figli:[...e.children].filter(x => !x.classList.contains("visually-hidden")).map(x => { const b = x.getBoundingClientRect(); return Math.round(b.top + b.height / 2); }) }));
    return r.dentro && new Set(r.figli).size === 1 && !(await aCapoIn(page.locator("#app"), ".posizione-scheda span, .strada-scheda > *")).length; };

  // Marco, frontale: «Prima linea», cerchio 2 come nell'albero, «Tu › Marco Primo»
  const cMarco = await coloreAlbero("Marco Primo");
  await apriDalGruppo("Marco Primo");
  check(await riga() === "Prima linea", "122: Marco, frontale: «Prima linea» (" + await riga() + ")");
  check(JSON.stringify(await cerchio()) === JSON.stringify(cMarco) && cMarco.n === "2", "122: il cerchietto di Marco è quello dell'albero (2, stesso colore) " + JSON.stringify([await cerchio(), cMarco]));
  check(await strada() === "Tu › Marco Primo", "122: la strada di Marco: «Tu › Marco Primo» (" + await strada() + ")");
  check(!(await page.locator("#app .strada-scheda button").count()), "122: nella strada di Marco nessun nome da toccare (Tu e lui stesso)");
  await foto("Frontale · Prima linea");

  // Giada, sotto Marco: «Linea di Marco Primo · 3° livello», «Tu › Marco Primo › Giada Seconda»; toccando Marco si apre la sua scheda
  const cGiada = await coloreAlbero("Giada Seconda");
  await apriDalGruppo("Giada Seconda");
  check(await riga() === "Linea di Marco Primo · 3° livello", "122: Giada: «Linea di Marco Primo · 3° livello» (" + await riga() + ")");
  check(JSON.stringify(await cerchio()) === JSON.stringify(cGiada) && cGiada.n === "3" && cGiada.c !== cMarco.c, "122: il cerchietto di Giada è quello dell'albero (3, colore del 3° livello)");
  check(await strada() === "Tu › Marco Primo › Giada Seconda", "122: la strada di Giada (" + await strada() + ")");
  check(await page.locator("#app .strada-scheda [aria-current]").innerText() === "Giada Seconda", "122: il suo nome è l'ultimo, non si tocca");
  await foto("Terzo livello · Linea di Marco");
  await page.click("#app .strada-scheda button[data-act=apri-scheda]:has-text('Marco Primo')");
  await page.locator("#app h2", { hasText:"Marco Primo" }).waitFor();
  check(await riga() === "Prima linea", "122: toccando Marco nella strada si apre la scheda di Marco");
  await page.click("button[data-act=scheda-indietro]"); await page.locator("#app h2", { hasText:"Giada Seconda" }).waitFor();
  check(true, "122: «‹ Indietro» torna alla scheda di Giada");

  // Teodoro, 6° livello e nomi lunghi: «Tu › Marco Primo › … › Massimiliana… › Teodoro…» su una riga a 360 px
  const cTeo = await coloreAlbero("Teodoro Valentini De Rossi");
  await apriDalGruppo("Teodoro Valentini De Rossi");
  check(await riga() === "Linea di Marco Primo · 6° livello", "122: Teodoro: «Linea di Marco Primo · 6° livello» (" + await riga() + ")");
  check(JSON.stringify(await cerchio()) === JSON.stringify(cTeo) && cTeo.n === "6", "122: il cerchietto di Teodoro è quello dell'albero (6, nocciola)");
  const pezzi = await page.locator("#app .strada-scheda > :not(.sep):not(.visually-hidden)").allInnerTexts();
  check(JSON.stringify(pezzi) === JSON.stringify(["Tu", "Marco Primo", "…", "Massimiliana Bartolomei Castellani", "Teodoro Valentini De Rossi"]),
    "122: strada lunga = Tu › frontale › … › ultimi due (" + pezzi.join(" | ") + ")");
  check(await unaRiga(), "122: la strada lunga non va a capo e resta nella card a 360 px");
  check(/Giada Seconda, Luca Terzo/.test(await page.locator("#app .strada-scheda .visually-hidden").textContent()), "122: i nomi dei «…» si leggono con il lettore di schermo");
  await foto("Strada lunga · nomi lunghi");
  await page.click("#app .strada-scheda button:has-text('Massimiliana')"); await page.locator("#app h2", { hasText:"Massimiliana" }).waitFor();
  check(await riga() === "Linea di Marco Primo · 5° livello" && await unaRiga(), "122: toccando il penultimo si apre la sua scheda (5° livello, una riga)");
  await page.click("#app .strada-scheda button:has-text('Marco Primo')"); await page.locator("#app h2", { hasText:"Marco Primo" }).waitFor();
  check(true, "122: anche il frontale nella strada lunga apre la sua scheda");

  // mai l'upline: lo sponsor di Ugo (Stefano e Alessia) non compare né nella riga né nella strada
  for(const nome of ["Marco Primo", "Teodoro Valentini De Rossi"]){ await apriDalGruppo(nome);
    check(!/Stefano|Alessia/.test(await riga() + await strada()) && (await strada()).startsWith("Tu ›"), "122: " + nome + ": si parte da «Tu», mai l'upline"); }

  // da «Da seguire oggi» (Io): la stessa riga
  await page.click("button[data-act=vista-io]"); await page.locator(`button[data-act=ds-apri][data-id="${id(16)}"]`).first().click();
  await page.locator("#app h2", { hasText:"Dora Ferma" }).waitFor();
  check(await riga() === "Prima linea" && await strada() === "Tu › Dora Ferma", "122: aperta da «Da seguire oggi»: «Prima linea», «Tu › Dora Ferma»");
  // senza posto (non raggiungibile da chi guarda): «In attesa della mappa · ancora senza posto», senza cerchio né strada
  const senza = await page.evaluate(() => { const d = document.createElement("div");
    d.innerHTML = GROWUP_TEST.vPosizioneScheda({ id:"x-attesa", nome:"Nuova In Attesa", sponsor_id:"chi-non-so" }); return { t:d.textContent.replace(/\s+/g, " ").trim(),
      c:d.querySelectorAll(".livello").length, s:d.querySelectorAll(".strada-scheda").length }; });
  check(senza.t === "In attesa della mappa · ancora senza posto" && !senza.c && !senza.s, "122: senza posto: «In attesa della mappa · ancora senza posto» (" + senza.t + ")");
  /* nessuna lettura nuova: aprendo le schede solo le letture di sempre della scheda */
  const chiamate = [...new Set(await page.evaluate(() => window.__chiamate))].sort();
  const diSempre = ["activities", "mesiReport", "numeriPersone", "ordiniInAttesa", "partenze", "seguimiDi"];
  check(chiamate.every(k => diSempre.includes(k)), "122: aprendo le schede nessuna lettura nuova dal database (" + chiamate.join(", ") + ")");
  await ctx.close();
  await tavola(S + "/e2e/122-posizione-light.png", ritagli.light); await tavola(S + "/e2e/122-posizione-dark.png", ritagli.dark, true);
  check(!errori.length, "122: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => !String(p.id).startsWith("a1220000"));
}

// 123. Appuntamento in Io: «Fatto» e «Togli» lo tolgono davvero (2 dicembre 2026, difetto segnalato da Stefano).
//      Il difetto: «Togli» toglieva l'appuntamento solo a metà. «Togli X da Io» (la × nelle righe di Io e «Togli da Io» in fondo
//      alla scheda) nascondeva la persona ma lasciava l'appuntamento in agenda (icona accesa, «In agenda» nella scheda, avviso);
//      con il Seguimi acceso l'appuntamento tolto restava in «Da fare oggi» anche ricaricando l'app; nessuna conferma e
//      nessun Annulla. Adesso ogni «Togli» di un appuntamento chiede conferma, svuota l'agenda nel database (e il giorno del
//      Seguimi), con Annulla subito dopo; la persona resta nella Lista con i suoi passi. «Fatto» → «Com'è andata?» → chiuso:
//      non ricompare né ricaricando né il giorno dopo. Io, «Da fare oggi», binari, Lista, scheda e icona leggono lo stesso dato.
//      I complimenti di «Da seguire oggi» non cambiano.
{
  const id = n => "a1230000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString(), chiave = "f7".repeat(16);
  const oggiIt = new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome" }).format(new Date());
  const domaniIt = new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome" }).format(new Date(Date.now() + 864e5));
  const spMese = (m, k) => { const [y, mm] = m.split("-").map(Number), t = y * 12 + mm - 1 + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; };
  DB.partners.push({ id:id(10), nome:"Ada Agenda", sponsor_id:"R", stato:"attivo", codice_invito:"AG10XX", codice_amway:"7923010", chiave,
    privacy_accettata_il:quando(-300), confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-300), ultimo_aggiornamento:ora, data_iscrizione:giorno(-700) });
  /* Gemma, sotto Ada: al 6% questo mese (al 3% il mese prima) = un complimento in «Da seguire oggi» */
  DB.partners.push({ id:id(11), nome:"Gemma Sale", sponsor_id:id(10), stato:"gestito", gestore_id:id(10), codice_invito:"AG11XX", codice_amway:"7923011",
    partenza_confermata_il:ora, creato_il:quando(-300), data_iscrizione:giorno(-500) });
  mappa(id(10), 120, 900, { linee:[{ codice:"7923011", vpg:700 }] }); mappa(id(11), 100, 700, { percentuale:6 });
  mappa(id(11), 100, 300, { percentuale:3, mese:spMese(meseOra(), -1) });
  const persone = () => [
    { id:"g123a", proprietario:id(10), nome:"Anna Fissare", fase:"contattato", esito:null, prossima_data:oggiIt, prossima_ora:"18:00", prossima_per:"fissare_piano",
      prossima_come:"telefono", prossima_avviso:30, creato_il:quando(-20) },
    { id:"g123b", proprietario:id(10), nome:"Bea Contatto", fase:"lista", esito:null, prossima_data:oggiIt, prossima_per:"contatto", creato_il:quando(-10) },
    { id:"g123c", proprietario:id(10), nome:"Carla Piano", fase:"invitato", esito:null, prossima_data:oggiIt, prossima_ora:"21:00", prossima_per:"piano", creato_il:quando(-30) },
    /* Dino: cliente con il riordino atteso (l'ordine di 30 giorni fa dura 20) e in agenda oggi per il riordino */
    { id:"g123d", proprietario:id(10), nome:"Dino Riordino", fase:"lista", esito:"cliente", prossima_data:oggiIt, prossima_per:"riordino", creato_il:quando(-60) }];
  const passiIniziali = () => [{ id:"g123pa", persona_id:"g123a", proprietario:id(10), tipo:"contatto", data:giorno(-5), creato_il:quando(-5) },
    { id:"g123pc", persona_id:"g123c", proprietario:id(10), tipo:"contatto", data:giorno(-9), creato_il:quando(-9) },
    { id:"g123pc2", persona_id:"g123c", proprietario:id(10), tipo:"invito", data:giorno(-8), creato_il:quando(-8), reazione:"Sì, appuntamento fissato" }];
  const prepara = seg => { DB.persone = (DB.persone || []).filter(p => !String(p.id).startsWith("g123")).concat(persone());
    DB.passi = (DB.passi || []).filter(x => !String(x.persona_id).startsWith("g123")).concat(passiIniziali());
    DB.seguimi = (DB.seguimi || []).filter(x => x.partner_id !== id(10)).concat(seg ? [{ partner_id:id(10), attivo:true, condividi:true }] : []);
    DB.seguimiGiorni = (DB.seguimiGiorni || []).filter(x => x.partner_id !== id(10));
    DB.ordini = (DB.ordini || []).filter(o => o.id !== "g123o").concat([{ id:"g123o", proprietario:id(10), persona_id:"g123d", data:giorno(-30), modo:"sito", creato_il:quando(-30) }]);
    DB.righe = (DB.righe || []).filter(r => r.id !== "g123r").concat([{ id:"g123r", proprietario:id(10), ordine_id:"g123o", codice:"RR123", nome:"Prodotto Dino", quantita:1, prezzo:20 }]);
    DB.durate = (DB.durate || []).filter(d => d.proprietario !== id(10)).concat([{ proprietario:id(10), codice:"RR123", giorni:20 }]); };
  const dialoghi = [];
  /* 136: il telefono parte alle 17:45 di oggi: Anna (alle 18) è in cima, Carla (alle 21) nella riga grigia, qualunque sia l'ora
     in cui gira il test */
  const apriAda = async () => { const r = await apri({ viewport:{ width:360, height:780 }, orologio:new Date(`${oggiIt}T17:45:00+01:00`) }, "#chiave=" + chiave);
    r.page.on("dialog", d => dialoghi.push(d.message()));
    await r.page.locator(".testata h1").waitFor(); await r.page.waitForTimeout(300);
    if(await r.page.locator(".sheet").count()) await r.page.click(".sheet [data-act=chiudi]"); return r; };
  const pers = nome => DB.persone.find(p => p.nome === nome);
  const vuota = p => !p.prossima_data && !p.prossima_ora && !p.prossima_per && !p.prossima_come && !p.prossima_nota && p.prossima_avviso == null;
  /* dove compare un appuntamento in Io: la prossima cosa e i binari, la lista di oggi, «Da fare oggi» (Seguimi); dalla 136 anche in
     cima o nella riga grigia, con il nome («Alle 18 chiama Anna») */
  const inIo = async nome => { await page.click("button[data-act=vista-io]"); await page.waitForTimeout(150); await tutteOggi(page);
    return (await page.locator(".lista-oggi .oggi-riga:not(.fatta)", { hasText:nome }).count())
      + (await page.locator(".appuntamento-cima, .riga-appuntamento", { hasText:new RegExp(`(chiama|senti|vedi|scrivi ad?) ${nome.split(" ")[0]}\\b`, "i") }).count()); };
  const nellaLista = async nome => { await page.click("button[data-act=vista-persone]"); await page.waitForTimeout(150);
    const li = page.locator(".persone li", { hasText:nome }); return { c:await li.count(), cal:await li.locator("button.cal.on").count() }; };
  const scheda = async nome => { const l = await nellaLista(nome); if(!l.c) return null;
    await page.locator(".persone li", { hasText:nome }).locator("button.persona").click(); await page.waitForTimeout(150);
    const t = (await page.locator("#app .prossima").innerText()).replace(/\s+/g, " "); const passi = await page.locator("#app .card", { hasText:"I passi" }).locator("li").count();
    await page.click("button[data-act=torna-lista]"); return { t, passi }; };
  const complimento = async () => { await page.click("button[data-act=vista-io]"); await page.waitForTimeout(150);
    await tutteOggi(page); return page.locator(".lista-oggi .oggi-riga", { hasText:"Gemma Sale" }).locator(".pill", { hasText:"Complimento" }).count(); };
  const domani = async () => { await page.clock.install({ time:new Date(domaniIt + "T09:30:00+01:00") }); await riapri(page);
    await page.locator(".testata h1").waitFor(); await page.waitForTimeout(400); if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]"); };
  const ritagli = { light:[], dark:[] };
  const foto = async (titolo, sel) => { for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
      ritagli[tema].push({ titolo, png:await page.screenshot({ clip:{ x:0, y:0, width:360, height:780 } }) }); } await page.emulateMedia({ colorScheme:"light" }); };

  // ---- Seguimi spento ----
  prepara(false);
  ({ ctx, page } = await apriAda());
  check(await inIo("Anna Fissare") && await inIo("Bea Contatto") && await inIo("Carla Piano"), "123: i tre appuntamenti di oggi sono in Io");
  check(await complimento() === 1, "123: in Io c'è il complimento a Gemma");

  // «Togli dall'agenda» (Più tardi → in fondo al foglio): conferma, agenda vuota nel database, Annulla
  await page.click("button[data-act=vista-io]");
  await page.locator(".appuntamento-cima", { hasText:"chiama Anna" }).locator("button[data-act=agenda]").click();
  await page.locator(".sheet button[data-act=agenda-togli]").waitFor();
  await page.locator(".sheet button[data-act=agenda-togli]").scrollIntoViewIfNeeded(); await page.waitForTimeout(100);
  await foto("Più tardi: «Togli dall'agenda» in fondo");
  dialoghi.length = 0;
  await page.click(".sheet button[data-act=agenda-togli]");
  await page.locator("#toast button[data-act=annulla]").waitFor({ timeout:3000 }).catch(() => {});
  check(dialoghi.length === 1 && /Togliere l'appuntamento con Anna/.test(dialoghi[0]) && /resta nella Lista con i suoi passi/.test(dialoghi[0]),
    "123: «Togli dall'agenda» chiede conferma (" + dialoghi.join(" | ") + ")");
  check(await page.locator("#toast button[data-act=annulla]").count() === 1, "123: dopo «Togli» c'è Annulla");
  await foto("Tolto: Annulla subito dopo");
  await sync(page);
  check(vuota(pers("Anna Fissare")) && !pers("Anna Fissare").nascosta_io, "123: l'appuntamento di Anna è tolto nel database (tutti i campi dell'agenda)");
  if(await page.locator("#toast button[data-act=annulla]").count()){
    await page.click("#toast button[data-act=annulla]"); await page.waitForTimeout(400); await sync(page);
    const a = pers("Anna Fissare");
    check(a.prossima_data === oggiIt && a.prossima_ora === "18:00" && a.prossima_per === "fissare_piano" && a.prossima_come === "telefono" && Number(a.prossima_avviso) === 30,
      "123: Annulla rimette l'appuntamento com'era (giorno, ora, per cosa, come, avviso)");
    check(await inIo("Anna Fissare"), "123: con Annulla Anna torna in Io");
  }

  // «Togli da Io» in fondo alla scheda di Anna: conferma, l'appuntamento esce dall'agenda e da Io; Anna resta nella Lista con i suoi passi
  await page.click("button[data-act=vista-persone]"); await page.locator(".persone li", { hasText:"Anna Fissare" }).locator("button.persona").click();
  await page.locator("#app button[data-act=togli-da-io]").waitFor();
  await page.locator("#app button[data-act=togli-da-io]").scrollIntoViewIfNeeded();
  dialoghi.length = 0;
  await page.click("#app button[data-act=togli-da-io]"); await page.waitForTimeout(400); await sync(page);
  check(dialoghi.length === 1 && /Togliere l'appuntamento con Anna/.test(dialoghi[0]), "123: «Togli da Io» in fondo alla scheda chiede conferma (" + dialoghi.join(" | ") + ")");
  check(vuota(pers("Anna Fissare")), "123: «Togli da Io» toglie davvero l'appuntamento dal database (prima restava in agenda)");
  check(!(await inIo("Anna Fissare")), "123: Anna non è più in Io");
  let l = await nellaLista("Anna Fissare"), s = await scheda("Anna Fissare");
  check(l.c === 1 && !l.cal && s && /Nessun giorno/.test(s.t) && s.passi === 1, "123: Anna resta nella Lista con il suo passo; icona del calendario spenta; «Nessun giorno» nella scheda");

  // la × della riga di Bea (binario Persone): conferma, tolta dall'agenda e da Io
  await page.click("button[data-act=vista-io]"); await tutteOggi(page);
  dialoghi.length = 0;
  await page.locator('#app button[data-act=togli-da-io][aria-label*="Bea"]').first().click(); await page.waitForTimeout(400); await sync(page);
  check(dialoghi.length === 1 && /Togliere l'appuntamento con Bea/.test(dialoghi[0]), "123: la × di una riga di Io con un appuntamento chiede conferma");
  check(vuota(pers("Bea Contatto")) && !(await inIo("Bea Contatto")), "123: Bea: appuntamento tolto dal database e da Io");
  l = await nellaLista("Bea Contatto");
  check(l.c === 1 && !l.cal, "123: Bea resta nella Lista, icona spenta");

  // «Fatto» → «Com'è andata?» → «Piano mostrato»: chiuso, non ricompare
  await page.click("button[data-act=vista-io]");
  if(await page.locator('#app button[data-act=agenda-fatto][data-id="g123c"]').count()) await page.click('#app button[data-act=agenda-fatto][data-id="g123c"]');
  else { await page.click("button[data-act=vista-persone]"); await page.locator(".persone li", { hasText:"Carla Piano" }).locator("button.persona").click();
    await page.click("#app .prossima button[data-act=agenda-fatto]"); }
  await page.locator(".sheet h2", { hasText:"Com'è andata con Carla" }).waitFor();
  await page.click(".sheet button[data-r=piano_mostrato]"); await page.waitForTimeout(400);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await sync(page);
  check(vuota(pers("Carla Piano")) && DB.passi.some(x => x.persona_id === "g123c" && x.tipo === "piano"), "123: «Fatto» → «Piano mostrato»: il passo segnato e l'appuntamento chiuso");
  check(!(await inIo("Carla Piano")), "123: dopo la risposta Carla non è più tra gli appuntamenti di Io");
  check(await complimento() === 1, "123: il complimento a Gemma c'è ancora");

  // «Non ora» sul riordino (scelta di Stefano, 2 dicembre): vale come «Rimanda» di 7 giorni, così Dino non torna subito in Io
  check(await inIo("Dino Riordino"), "123: Dino, cliente con il riordino in agenda oggi, è in Io");
  await tutteOggi(page); await page.click('#app .lista-oggi button[data-act=agenda-fatto][data-id="g123d"]');
  check(JSON.stringify(await page.locator(".sheet .risposte-agenda button").allInnerTexts()) === JSON.stringify(["Ha riordinato", "Non ora", "Non risponde"]),
    "123: «Com'è andata?» per il riordino: le stesse tre risposte");
  await page.click(".sheet button:has-text('Non ora')"); await page.waitForTimeout(400); await sync(page);
  const dino = pers("Dino Riordino"), tra7 = new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome" }).format(new Date(Date.now() + 7 * 864e5));
  check(dino.prossima_data === tra7 && dino.prossima_per === "riordino" && !dino.prossima_ora && !dino.prossima_come && !dino.nascosta_io,
    "123: «Non ora» sul riordino = rinvio di 7 giorni, per il riordino (" + dino.prossima_data + " " + dino.prossima_per + ")");
  check(!(await inIo("Dino Riordino")), "123: dopo «Non ora» Dino non torna in Io tra quelli da sentire");
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=clienti]"); await page.click("button[data-filtro=tutti]").catch(() => {});
  check(await page.locator(".persone li", { hasText:"Dino Riordino" }).locator("button.cal.on").count() === 1, "123: nei Clienti Dino ha l'icona accesa (il rinvio è in agenda)");
  await page.click("button[data-sez=lista]").catch(() => {});

  await riapri(page); await page.locator(".testata h1").waitFor(); await page.waitForTimeout(400);
  check(!(await inIo("Anna Fissare")) && !(await inIo("Bea Contatto")) && !(await inIo("Carla Piano")) && !(await inIo("Dino Riordino")), "123: ricaricando l'app nessuno ricompare in Io");
  await domani();
  check(!(await inIo("Anna Fissare")) && !(await inIo("Bea Contatto")) && !(await inIo("Carla Piano")) && !(await inIo("Dino Riordino")), "123: il giorno dopo nessuno ricompare in Io");
  await ctx.close();

  // ---- Seguimi acceso: «Da fare oggi» ----
  prepara(true);
  ({ ctx, page } = await apriAda());
  await tutteOggi(page);
  check(await page.locator(".lista-oggi .appuntamento-cima", { hasText:"chiama Anna" }).count() === 1 && !(await page.locator(".lista-oggi .oggi-riga", { hasText:"Anna Fissare" }).count()),
    "123 Seguimi: Anna è nella lista di oggi, in cima (alle 17:45, appuntamento alle 18) e non anche in una riga");
  await sync(page);
  const g0 = DB.seguimiGiorni.find(x => x.partner_id === id(10) && x.giorno === oggiIt);
  await page.click("button[data-act=vista-persone]"); await page.locator(".persone li", { hasText:"Anna Fissare" }).locator("button.persona").click();
  await page.click("#app .prossima button[data-act=togli-prossima]"); await page.waitForTimeout(400); await sync(page);
  check(vuota(pers("Anna Fissare")), "123 Seguimi: la × di «In agenda» nella scheda toglie l'appuntamento");
  check(!(await inIo("Anna Fissare")), "123 Seguimi: Anna non è più in «Da fare oggi» (prima restava)");
  const g1 = DB.seguimiGiorni.find(x => x.partner_id === id(10) && x.giorno === oggiIt);
  check(g0 && g1 && !(g1.azioni || []).some(a => a.id === "g123a") && g1.proposte === g0.proposte - 1, "123 Seguimi: tolta anche dalle azioni di oggi salvate nel database");
  await riapri(page); await page.locator(".testata h1").waitFor(); await page.waitForTimeout(400);
  check(!(await inIo("Anna Fissare")), "123 Seguimi: ricaricando l'app Anna non ricompare in «Da fare oggi»");
  await foto("Seguimi: «Da fare oggi» senza Anna");
  // con il Seguimi, «Non ora» sul riordino di Dino: la sua azione di oggi è fatta e non resta tra quelli da sentire
  await tutteOggi(page);
  check(await page.locator(".lista-oggi .oggi-riga", { hasText:"Dino Riordino" }).count() === 1, "123 Seguimi: Dino è tra le righe di oggi, una volta");
  await page.click("button[data-act=vista-persone]"); await page.click("button[data-sez=clienti]");
  await page.locator("button[data-act=apri-cliente]", { hasText:"Dino Riordino" }).click();
  await page.click("#app .prossima button[data-act=agenda-fatto]"); await page.click(".sheet button:has-text('Non ora')"); await page.waitForTimeout(400);
  await page.click("button[data-act=vista-io]"); await page.waitForTimeout(200); await tutteOggi(page);
  check(await page.locator(".lista-oggi .oggi-riga.fatta", { hasText:"Dino Riordino" }).count() === 1
    && await page.locator(".lista-oggi .oggi-riga", { hasText:"Dino Riordino" }).count() === 1, "123 Seguimi: dopo «Non ora» l'azione di Dino è fatta (con la spunta) e non è anche tra quelli da sentire");
  check(await complimento() === 1, "123 Seguimi: il complimento a Gemma c'è ancora");
  await ctx.close();
  await tavola(S + "/e2e/123-togli-light.png", ritagli.light); await tavola(S + "/e2e/123-togli-dark.png", ritagli.dark, true);
  check(!errori.length, "123: nessun errore nella pagina");
  DB.persone = DB.persone.filter(p => !String(p.id).startsWith("g123")); DB.passi = DB.passi.filter(x => !String(x.persona_id).startsWith("g123"));
  DB.ordini = DB.ordini.filter(o => o.id !== "g123o"); DB.righe = DB.righe.filter(r => r.id !== "g123r"); DB.durate = DB.durate.filter(d => d.proprietario !== id(10));
  DB.partners = DB.partners.filter(p => !String(p.id).startsWith("a1230000"));
}

// 124. La fotografia dei mesi chiusi (2 dicembre 2026, richiesta di Stefano, migrazione 072). A ogni import (anche di un mese
//      passato) si salva la copia della mappa del mese, solo con i dati Amway. In Gruppo → La mia struttura, accanto al titolo,
//      il selettore «Questo mese» e i mesi chiusi con la fotografia. In un mese chiuso la struttura com'era (chi stava sotto chi,
//      VP, percentuali), con la fascia neutra «🕘 Novembre 2026 · mappa del … · non modificabile» e «Torna a questo mese»;
//      tutto in sola lettura (niente Invita, Importa, numeri a mano o azioni); le schede con i dati della fotografia e la stessa
//      fascia; Contrai/Espandi tutto e i colori della profondità come nella vista di sempre. Mai l'upline.
{
  const id = n => "a1240000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString(), chiave = "a8".repeat(16);
  const spMese = (m, k) => { const [y, mm] = m.split("-").map(Number), t = y * 12 + mm - 1 + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; };
  const mesePrima = spMese(meseOra(), -1), MESI_T = ["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
  const nomeMeseT = m => { const t = `${MESI_T[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`; return t.charAt(0).toUpperCase() + t.slice(1); };
  DB.partners.push({ id:id(10), nome:"Fede Foto", sponsor_id:"R", stato:"attivo", codice_invito:"FF10XX", codice_amway:"7924010", chiave,
    privacy_accettata_il:quando(-300), confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-300), ultimo_aggiornamento:ora,
    data_iscrizione:giorno(-700), mappa_mese:meseOra() + "-01" });
  const sotto = (n, nome, sp) => DB.partners.push({ id:id(n), nome, sponsor_id:id(sp), stato:"gestito", gestore_id:id(10), codice_invito:"FF" + n + "XX",
    codice_amway:"79240" + n, partenza_confermata_il:ora, creato_il:quando(-300), data_iscrizione:giorno(-500), mappa_mese:meseOra() + "-01" });
  /* oggi: Giada è sotto Pia (questo mese è cambiata) */
  sotto(11, "Marco Prova", 10); sotto(12, "Pia Prova", 10); sotto(13, "Giada Prova", 12); sotto(14, "Luca Prova", 13);
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + chiave));
  await page.locator(".testata h1").waitFor(); await page.waitForTimeout(300);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-gruppo]"); await page.locator(".albero.struttura").waitFor();
  check(!(await page.locator("#mese-struttura").count()) && await page.locator(".titolo-struttura .tutto-struttura").count() === 1,
    "124: senza fotografie niente selettore e «Contrai tutto» resta accanto al titolo, come prima");

  // la mappa di novembre (mese chiuso, importata adesso): Giada sotto Marco; il file ha anche lo sponsor di Fede (l'upline)
  const fileNov = "﻿" + [csvRiga(["Amway","CONFIDENZIALE"]), csvRiga(["Mese di competenza", mesePrima.replace("-", "")]), csvRiga(testa2)].concat([
    riga2(1, "1111111", "7924010", "FOTO, FEDE", "120,00", "1.900,00", 9, 5),
    riga2(2, "7924010", "7924011", "PROVA, MARCO", "100,00", "1.200,00", 6, 3),
    riga2(3, "7924011", "7924013", "PROVA, GIADA", "300,00", "1.100,00", 6, 2),
    riga2(4, "7924013", "7924014", "PROVA, LUCA", "800,00", "800,00", 3, 1),
    riga2(2, "7924010", "7924012", "PROVA, PIA", "80,00", "80,00", 0, 1)].map(csvRiga)).join("\n");
  await scegliFile(page, "novembre.csv", fileNov);
  await page.locator(".sheet h2").first().waitFor(); await page.waitForTimeout(300);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await sync(page);
  const fotoNov = (DB.foto || []).filter(f => f.mese === mesePrima + "-01" && String(f.codice).startsWith("79240"));   // (altre sezioni salvano altre fotografie dello stesso mese)
  check(fotoNov.length === 5 && fotoNov.find(f => f.codice === "7924013").sponsor === "7924011" && fotoNov.find(f => f.codice === "7924010").sponsor === "1111111",
    "124: l'import di novembre salva la fotografia (5 righe, Giada sotto Marco)");
  check(fotoNov.every(f => Object.keys(f).every(k => ["mese","codice","nome","sponsor","vpp","vpg","percentuale","linee_nascoste","dati_al"].includes(k))),
    "124: nella fotografia solo i dati della mappa Amway");
  /* il mese passato manda al database anche nome e sponsor (per la fotografia) */
  check(DB.ultimoImport && DB.ultimoImport.p_altri.every(r => r.nome && "sponsor" in r) && DB.ultimoImport.p_io.sponsor === "1111111",
    "124: l'import del mese passato manda anche nome e sponsor di ognuno");
  await riapri(page); await page.locator(".testata h1").waitFor(); await page.waitForTimeout(300);
  await page.click("button[data-act=vista-gruppo]"); await page.locator(".albero.struttura").waitFor();
  /* un gruppo chiuso di oggi: deve restare chiuso dopo la fotografia */
  await page.locator('.albero.struttura button.piega[aria-label="Nascondi il gruppo di Pia Prova"]').click();
  const opzioni = await page.locator("#mese-struttura option").allInnerTexts();
  check(JSON.stringify(opzioni) === JSON.stringify(["Questo mese", nomeMeseT(mesePrima)]), "124: il selettore: «Questo mese» e " + nomeMeseT(mesePrima) + " (" + opzioni.join(" | ") + ")");
  check(await page.locator(".titolo-struttura #mese-struttura").count() === 1 && await page.locator(".importa-struttura .tutto-struttura").count() === 1
    && !(await aCapoIn(page.locator(".titolo-struttura"), ".eyebrow")).length, "124: il selettore accanto al titolo; «Contrai tutto» accanto a «Importa da Amway»");
  const coloreOggi = await page.locator(".albero.struttura li", { hasText:"Giada Prova" }).locator(".livello").evaluate(e => [e.textContent, getComputedStyle(e).backgroundColor]);
  const ritagli = { light:[], dark:[] };
  const foto = async titolo => { await page.waitForTimeout(80);
    for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
      ritagli[tema].push({ titolo, png:await page.screenshot({ clip:{ x:0, y:0, width:360, height:780 } }) }); } await page.emulateMedia({ colorScheme:"light" }); };
  await page.locator(".titolo-struttura").scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, -60));
  await foto("Questo mese: il selettore accanto al titolo");

  // il mese chiuso: la fascia, la struttura com'era, in sola lettura
  await page.selectOption("#mese-struttura", mesePrima + "-01");
  await page.locator(".fascia-foto").waitFor(); await page.locator(".struttura-foto .albero").waitFor();
  const datiAl = fotoNov.find(f => f.codice === "7924010").dati_al;
  const fascia = (await page.locator(".fascia-foto .fascia-testo").innerText()).replace(/\s+/g, " ").trim();
  check(fascia === `🕘 ${nomeMeseT(mesePrima)} · mappa ${delGiornoIt(datiAl)} · non modificabile`, "124: la fascia: «" + fascia + "»");
  check(await page.locator(".fascia-foto button[data-act=foto-esci]").innerText() === "Torna a questo mese", "124: nella fascia «Torna a questo mese»");
  const fondo = await page.locator(".fascia-foto").evaluate(e => getComputedStyle(e).backgroundColor);
  check(fondo === "rgb(236, 230, 220)", "124: la fascia è neutra (il grigio caldo del modello, non ambra né pesca): " + fondo);
  const giada = page.locator(".struttura-foto li", { hasText:"Giada Prova" });
  check((await giada.getAttribute("data-path")).split(" ").includes("7924011") && !(await giada.getAttribute("data-path")).includes("7924012"),
    "124: nella fotografia Giada è sotto Marco (oggi è sotto Pia)");
  const coloreFoto = await giada.locator(".livello").evaluate(e => [e.textContent, getComputedStyle(e).backgroundColor]);
  check(coloreFoto[0] === "3" && coloreFoto[1] === coloreOggi[1] && coloreOggi[0] === "3", "124: il cerchietto di Giada: 3° livello, stesso colore della vista di sempre");
  check((await giada.innerText()).includes("300 VP") && (await giada.innerText()).includes("gruppo 1.100"), "124: i VP di Giada sono quelli della fotografia");
  check(!(await page.locator("#app").getByText("Stefano e Alessia").count()) && !(await page.locator("#app").getByText("1111111").count()), "124: mai l'upline nella fotografia");
  check(!(await page.locator(".card.invita").count()) && !(await page.locator("input.file-amway, button[data-act=importa-amway]").count())
    && !(await page.locator("button[data-act=nascondi-qui], button[data-act=nascoste], button[data-act=filtro-gruppo], button[data-act=con-nascoste]").count())
    && !(await page.locator(".nuovi-partenza, .in-attesa, .card.preferiti").count()), "124: in un mese chiuso niente Invita, Importa, Nascondi, filtri o altre card");
  check(await page.locator(".struttura-foto li:not(.io) .pallino-app").count() === 0, "124: niente pallino «usa l'app» (non è un dato Amway)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360) && !(await aCapoIn(page.locator(".fascia-foto"), "button")).length,
    "124: a 360 px niente scorrimento di lato; il pulsante della fascia su una riga");
  await page.evaluate(() => window.scrollTo(0, 0));
  await foto(nomeMeseT(mesePrima) + ": la struttura com'era");
  // Contrai / Espandi tutto
  await page.click(".struttura-foto button[data-act=struttura-tutto]");
  check(!(await giada.isVisible()) && await page.locator(".struttura-foto li", { hasText:"Marco Prova" }).isVisible()
    && await page.locator(".struttura-foto button[data-act=struttura-tutto]").innerText() === "Espandi tutto", "124: «Contrai tutto» lascia le linee frontali");
  await page.click(".struttura-foto button[data-act=struttura-tutto]");
  check(await giada.isVisible(), "124: «Espandi tutto» riapre tutto");

  // la scheda nella fotografia: stessi dati, stessa fascia, la strada da «Tu», niente azioni
  await giada.locator("button[data-act=apri-scheda-foto]").click();
  await page.locator("#app h2", { hasText:"Giada Prova" }).waitFor();
  check(await page.locator("#app .fascia-foto").count() === 1, "124: la scheda della fotografia ha la stessa fascia");
  check((await page.locator("#app .posizione-scheda > span:not(.livello)").innerText()).trim() === "Linea di Marco Prova · 3° livello"
    && (await page.locator("#app .strada-scheda").innerText()).replace(/\s+/g, " ").trim() === "Tu › Marco Prova › Giada Prova", "124: posizione e strada com'erano in quella mappa");
  check(await page.locator(".dati-scheda").innerText().then(t => t.includes("300") && t.includes("1.100") && t.includes("6%")), "124: VP personali, di gruppo e percentuale dalla fotografia");
  check(!(await page.locator("button[data-act=scheda-tab], button[data-act=chiamata], button[data-act=preferito], button[data-act=nascondi], button[data-act=apri-analisi]").count()),
    "124: nella scheda della fotografia niente Azioni, chiamata, preferiti, Nascondi o Analisi");
  await page.evaluate(() => window.scrollTo(0, 0));
  await foto(nomeMeseT(mesePrima) + ": la scheda di Giada");
  await page.click("#app .strada-scheda button:has-text('Marco Prova')"); await page.locator("#app h2", { hasText:"Marco Prova" }).waitFor();
  check((await page.locator("#app .posizione-scheda > span:not(.livello)").innerText()).trim() === "Prima linea"
    && await page.locator("#app ul.linee li", { hasText:"Giada Prova" }).count() === 1, "124: dalla strada la scheda di Marco, con le sue linee di allora");
  await page.click("button[data-act=scheda-indietro]"); await page.locator("#app h2", { hasText:"Giada Prova" }).waitFor();
  check(true, "124: «‹ Indietro» torna alla scheda di Giada della fotografia");
  await page.click("button[data-act=vista-gruppo]"); await page.locator(".fascia-foto").waitFor();
  check(await page.locator(".struttura-foto").count() === 1, "124: «Il mio gruppo» torna alla struttura della fotografia");

  // «Torna a questo mese»: la vista di sempre, con il gruppo chiuso di prima
  await page.click(".fascia-foto button[data-act=foto-esci]");
  await page.locator(".card.invita").waitFor();
  const giadaOggi = page.locator(".albero.struttura li", { hasText:"Giada Prova" });
  check(!(await page.locator(".fascia-foto").count()) && (await giadaOggi.getAttribute("data-path")).includes(id(12))
    && await page.locator('.albero.struttura button.piega[aria-label="Mostra il gruppo di Pia Prova"]').count() === 1,
    "124: «Torna a questo mese»: la struttura di oggi, con i gruppi chiusi di prima");
  // lasciando il Gruppo si torna a questo mese
  await page.selectOption("#mese-struttura", mesePrima + "-01"); await page.locator(".fascia-foto").waitFor();
  await page.click("button[data-act=vista-io]"); await page.click("button[data-act=vista-gruppo]"); await page.locator(".albero.struttura").waitFor();
  check(!(await page.locator(".fascia-foto").count()) && await page.locator("#mese-struttura").inputValue() === "", "124: lasciando il Gruppo si torna a questo mese");
  // l'informativa dice per quanto si tengono le mappe dei mesi chiusi
  await page.evaluate(() => { const b = document.createElement("button"); b.dataset.act = "privacy"; document.body.appendChild(b); b.click(); b.remove(); });
  check(await page.locator(".sheet").innerText().then(t => t.includes("Le mappe dei mesi chiusi si conservano") && t.includes("12 mesi")), "124: l'informativa: le mappe dei mesi chiusi 12 mesi, solo dati Amway");
  await page.click(".sheet [data-act=chiudi]");
  await ctx.close();

  // Marco usa l'app (stessa fotografia): vede solo sé e la parte sotto di sé com'era, mai Fede
  const marco = DB.partners.find(p => p.id === id(11));
  Object.assign(marco, { stato:"attivo", chiave:"a9".repeat(16), privacy_accettata_il:quando(-100), confermato_il:ora, ultimo_aggiornamento:ora });
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + "a9".repeat(16)));
  await page.locator(".testata h1").waitFor(); await page.waitForTimeout(300);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-gruppo]"); await page.waitForTimeout(300);
  if(await page.locator("#mese-struttura").count()){ await page.selectOption("#mese-struttura", mesePrima + "-01"); await page.locator(".fascia-foto").waitFor(); }
  const nomi = await page.locator(".struttura-foto li .nome").allInnerTexts();
  check(nomi.length === 3 && nomi.some(t => t.includes("Marco Prova")) && nomi.some(t => t.includes("Giada Prova")) && !nomi.some(t => /Fede|Pia/.test(t)),
    "124: Marco vede solo sé, Giada e Luca com'erano; mai Fede (upline) né Pia (altra linea) (" + nomi.map(t => t.split("\n")[0]).join(" | ") + ")");
  await ctx.close();
  await tavola(S + "/e2e/124-fotografia-light.png", ritagli.light); await tavola(S + "/e2e/124-fotografia-dark.png", ritagli.dark, true);
  check(!errori.length, "124: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => !String(p.id).startsWith("a1240000"));
  DB.foto = (DB.foto || []).filter(f => !String(f.codice).startsWith("79240"));
}

// 125. Confronta fino a 3 mesi chiusi (2 dicembre 2026, scelta di Stefano: proposta A). Dal selettore del mese di «La mia
//      struttura», «Confronta mesi…»: si scelgono fino a 3 mesi con la fotografia (all'inizio gli ultimi 3). Una tabella:
//      una riga per persona (io in cima, poi l'ordine della struttura), una colonna per mese con VP di gruppo (▲▼ rispetto al
//      mese prima scelto), VP personali e percentuale; «—» se non c'era; sotto il nome «nuovo a …», «a … sotto …», «non c'è
//      a …». Solo le fotografie (io e la parte sotto di me): mai l'upline, sola lettura. A 360 px sta tutto.
{
  const id = n => "a1250000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const giorno = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), quando = n => new Date(Date.now() + n * 864e5).toISOString();
  const ora = new Date().toISOString(), chiave = "b7".repeat(16);
  const spMese = (m, k) => { const [y, mm] = m.split("-").map(Number), t = y * 12 + mm - 1 + k; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; };
  const MESI_T = ["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
  const nomeMeseT = m => { const t = `${MESI_T[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`; return t.charAt(0).toUpperCase() + t.slice(1); };
  const breveT = m => MESI_T[Number(m.slice(5, 7)) - 1].slice(0, 3).replace(/^./, x => x.toUpperCase()) + " " + m.slice(2, 4);
  const [m4, m3, m2, m1] = [-4, -3, -2, -1].map(k => spMese(meseOra(), k));
  DB.partners.push({ id:id(10), nome:"Cleo Confronto", sponsor_id:"R", stato:"attivo", codice_invito:"CC10XX", codice_amway:"7925010", chiave,
    privacy_accettata_il:quando(-300), confermato_il:ora, partenza_confermata_il:ora, creato_il:quando(-300), ultimo_aggiornamento:ora, data_iscrizione:giorno(-700) });
  DB.partners.push({ id:id(11), nome:"Marco Conf", sponsor_id:id(10), stato:"gestito", gestore_id:id(10), codice_invito:"CC11XX", codice_amway:"7925011",
    partenza_confermata_il:ora, creato_il:quando(-300), data_iscrizione:giorno(-500) });
  const f = (m, codice, nome, sponsor, vpp, vpg, percentuale) => ({ mese:m + "-01", codice, nome, sponsor, vpp, vpg, percentuale, linee_nascoste:false, dati_al:m + "-28T10:00:00.000Z" });
  const mese = (m, extra) => [f(m, "7925010", "Cleo Confronto", "1111111", 120, 900, 3), f(m, "7925011", "Marco Conf", "7925010", 100, 600, 3)].concat(extra);
  DB.foto = (DB.foto || []).filter(x => !String(x.codice).startsWith("79250")).concat(
    mese(m4, [f(m4, "7925012", "Pia Conf", "7925010", 50, 50, 0)]),
    mese(m3, [f(m3, "7925012", "Pia Conf", "7925010", 120, 520, 3), f(m3, "7925013", "Giada Conf", "7925012", 300, 400, 3)]),
    mese(m2, [f(m2, "7925012", "Pia Conf", "7925010", 90, 90, 0), f(m2, "7925013", "Giada Conf", "7925011", 300, 700, 6), f(m2, "7925014", "Luca Conf", "7925013", 300, 300, 3)]),
    mese(m1, [f(m1, "7925013", "Giada Conf", "7925011", 300, 1100, 6), f(m1, "7925014", "Luca Conf", "7925013", 800, 800, 6)]).map(x => x.codice === "7925010" ? Object.assign(x, { vpg:1900, percentuale:9 }) : x));
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, "#chiave=" + chiave));
  await page.locator(".testata h1").waitFor(); await page.waitForTimeout(300);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-gruppo]"); await page.locator("#mese-struttura").waitFor();
  const opzioni = await page.locator("#mese-struttura option").allInnerTexts();
  check(opzioni[opzioni.length - 1] === "Confronta mesi…" && opzioni.length === 6, "125: nel selettore «Confronta mesi…» (" + opzioni.join(" | ") + ")");
  /* le letture: solo le fotografie scelte */
  await page.evaluate(() => { window.__letture = []; const api = window.GROWUP_API, f = api.fotografia; api.fotografia = m => { window.__letture.push(m); return f(m); }; });
  await page.selectOption("#mese-struttura", "confronta");
  await page.locator(".tabella-confronto").waitFor();
  check((await page.locator(".fascia-foto .fascia-testo").innerText()).includes("Confronto · mappe dei mesi chiusi · non modificabili")
    && await page.locator(".fascia-foto button[data-act=foto-esci]").count() === 1, "125: la fascia neutra del confronto, con «Torna a questo mese»");
  const chip = m => page.locator(`.confronto-mesi button[data-mese="${m}-01"]`);
  check(await chip(m1).getAttribute("aria-pressed") === "true" && await chip(m2).getAttribute("aria-pressed") === "true" && await chip(m3).getAttribute("aria-pressed") === "true"
    && await chip(m4).getAttribute("aria-pressed") === "false" && await chip(m4).isDisabled(), "125: all'inizio gli ultimi 3 mesi; il quarto non si sceglie finché ce ne sono 3");
  const testa = await page.locator(".testa-confronto span").allInnerTexts();
  check(JSON.stringify(testa) === JSON.stringify([breveT(m3), breveT(m2), breveT(m1)]), "125: le colonne in ordine di tempo (" + testa.join(" | ") + ")");
  check(JSON.stringify((await page.evaluate(() => window.__letture)).sort()) === JSON.stringify([m3, m2, m1].map(m => m + "-01")), "125: si leggono solo le tre fotografie scelte");
  const riga = n => page.locator(".riga-confronto").filter({ has:page.locator(".chi-nome b", { hasText:new RegExp("^" + n + "$") }) });
  const celle = async n => (await riga(n).locator(".cella").allInnerTexts()).map(t => t.replace(/\s+/g, " ").trim());
  const nomi = await page.locator(".riga-confronto .chi-nome b").allInnerTexts();
  check(JSON.stringify(nomi) === JSON.stringify(["Tu", "Marco Conf", "Giada Conf", "Luca Conf", "Pia Conf"]), "125: le righe: io in cima, poi la struttura del mese più recente, chi non c'è più in fondo (" + nomi.join(" | ") + ")");
  check(JSON.stringify(await celle("Tu")) === JSON.stringify(["900 pers. 120 3%", "900 pers. 120 3%", "1.900 ▲ pers. 120 9%"]), "125: i miei 3 mesi: VP di gruppo con ▲, personali e percentuale (" + (await celle("Tu")).join(" | ") + ")");
  check(JSON.stringify(await celle("Giada Conf")) === JSON.stringify(["400 pers. 300 3%", "700 ▲ pers. 300 6%", "1.100 ▲ pers. 300 6%"]), "125: Giada mese per mese");
  check(JSON.stringify(await celle("Luca Conf")) === JSON.stringify(["—", "300 pers. 300 3%", "800 ▲ pers. 800 6%"]), "125: Luca: «—» quando non c'era");
  check((await celle("Pia Conf"))[1].startsWith("90 ▼") && (await celle("Pia Conf"))[2] === "—", "125: Pia scende (▼) e poi non c'è più");
  const nota = async n => (await riga(n).locator(".chi-nome .small").innerText().catch(() => "")).trim();
  check(await nota("Luca Conf") === `nuovo a ${MESI_T[Number(m2.slice(5, 7)) - 1]}`, "125: Luca «nuovo a …» (" + await nota("Luca Conf") + ")");
  check(await nota("Giada Conf") === `a ${MESI_T[Number(m3.slice(5, 7)) - 1]} sotto Pia Conf`, "125: Giada «a … sotto Pia» (" + await nota("Giada Conf") + ")");
  check(await nota("Pia Conf") === `non c'è a ${MESI_T[Number(m1.slice(5, 7)) - 1]}`, "125: Pia «non c'è a …» (" + await nota("Pia Conf") + ")");
  check(!(await page.locator("#app").getByText("Stefano e Alessia").count()) && !(await page.locator("#app").getByText("1111111").count()), "125: mai l'upline");
  check(!(await page.locator(".card.invita, input.file-amway, button[data-act=apri-scheda]").count()), "125: sola lettura: niente Invita, Importa o schede da aprire");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360) && !(await aCapoIn(page.locator(".tabella-confronto"), ".cella b, .cella .small, .testa-confronto span, .chi-nome b")).length,
    "125: a 360 px niente scorrimento di lato e i numeri su una riga");
  const ritagli = { light:[], dark:[] };
  const foto = async titolo => { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(80);
    for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
      ritagli[tema].push({ titolo, png:await page.screenshot({ clip:{ x:0, y:0, width:360, height:780 } }) }); } await page.emulateMedia({ colorScheme:"light" }); };
  await foto("Confronto: gli ultimi 3 mesi");
  // al massimo 3: tolgo il più recente e scelgo il più vecchio; almeno 1
  await chip(m1).click(); await chip(m4).click(); await page.locator(".testa-confronto").waitFor();
  check(JSON.stringify(await page.locator(".testa-confronto span").allInnerTexts()) === JSON.stringify([breveT(m4), breveT(m3), breveT(m2)]), "125: cambiando i mesi le colonne seguono");
  await chip(m4).click(); await chip(m3).click();
  check(await page.locator(".testa-confronto span").count() === 1, "125: con un mese solo una colonna");
  await chip(m2).click();
  check(await chip(m2).getAttribute("aria-pressed") === "true" && await page.locator(".testa-confronto span").count() === 1, "125: almeno un mese resta scelto");
  await foto("Confronto: un mese solo");
  // si esce: «Torna a questo mese» e lasciando il Gruppo
  await page.click(".fascia-foto button[data-act=foto-esci]"); await page.locator(".card.invita").waitFor();
  check(!(await page.locator(".tabella-confronto").count()) && await page.locator("#mese-struttura").inputValue() === "", "125: «Torna a questo mese»");
  await page.selectOption("#mese-struttura", "confronta"); await page.locator(".tabella-confronto").waitFor();
  await page.selectOption("#mese-struttura", m2 + "-01"); await page.locator(".struttura-foto").waitFor();
  check(!(await page.locator(".tabella-confronto").count()), "125: dal confronto a un mese solo con il selettore");
  await page.selectOption("#mese-struttura", "confronta"); await page.locator(".tabella-confronto").waitFor();
  await page.click("button[data-act=vista-io]"); await page.click("button[data-act=vista-gruppo]"); await page.locator(".albero.struttura").waitFor();
  check(!(await page.locator(".tabella-confronto").count()), "125: lasciando il Gruppo si torna a questo mese");
  await ctx.close();
  await tavola(S + "/e2e/125-confronto-light.png", ritagli.light); await tavola(S + "/e2e/125-confronto-dark.png", ritagli.dark, true);
  check(!errori.length, "125: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => !String(p.id).startsWith("a1250000"));
  DB.foto = DB.foto.filter(x => !String(x.codice).startsWith("79250"));
}

// 126. Il primo ordine, la regola unica (4 dicembre 2026, punto 2 di Stefano): conta la PRIMA mappa importata, dal mese di
//      iscrizione, con VP personali maggiori di 0, salvata una volta sola (073, primi_ordini): «promozione» entro i 30 giorni
//      con almeno 50 VP, «sotto» con meno (resta così anche se le mappe dopo superano i 50), «non_fatto» dopo 30 giorni
//      senza mappa con VP (anche se l'ordine arriva dopo), «attesa» prima. Il giorno della mappa è quello di scaricamento,
//      al più tardi l'ultimo giorno del suo mese; il giorno dell'iscrizione è il giorno 0. Una funzione sola: esitoPrimoOrdine.
//      Il telefono è al 4 dicembre 2026 (orologio).
{
  const id = n => "a1260000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const ora = "2026-12-04T08:00:00.000Z", chiave = "c6".repeat(16);
  const gestito = (n, nome, isc) => ({ id:id(n), nome, sponsor_id:id(10), stato:"gestito", gestore_id:id(10), codice_amway:"79260" + String(n).padStart(2, "0"),
    partenza_confermata_il:ora, creato_il:"2026-10-01T10:00:00.000Z", data_iscrizione:isc });
  DB.partners.push({ id:id(10), nome:"Tina Regola", sponsor_id:"R", stato:"attivo", codice_invito:"TR10XX", codice_amway:"7926010", chiave,
    privacy_accettata_il:"2025-01-01T10:00:00.000Z", confermato_il:ora, partenza_confermata_il:ora, creato_il:"2025-01-01T10:00:00.000Z",
    ultimo_aggiornamento:ora, data_iscrizione:"2024-01-10" });
  DB.partners.push(gestito(11, "Ema Promo", "2026-11-27"), gestito(12, "Anna Sotto", "2026-11-19"), gestito(13, "Ugo Attesa", "2026-11-20"),
    gestito(14, "Nino Trenta", "2026-11-04"), gestito(15, "Olga Scaduta", "2026-11-03"), gestito(16, "Pio Quaranta", "2026-10-24"));
  const riga = (n, mese, vpp, dati_al) => ({ visto_da:"R", partner_id:id(n), mese, vpp, vpg:vpp, percentuale:null, linee:[], nascoste:false, dati_al });
  DB.numeri = (DB.numeri || []).filter(x => !String(x.partner_id).startsWith("a1260000")).concat([
    riga(11, "2026-11", 51.15, "2026-12-01T08:06:52.000Z"), riga(11, "2026-12", 0, "2026-12-04T07:22:06.000Z"),      // ordine a fine novembre
    riga(12, "2026-11", 0, "2026-12-01T08:06:52.000Z"), riga(12, "2026-12", 15.17, "2026-12-04T07:22:06.000Z"),      // sotto i 50
    riga(16, "2026-12", 30, "2026-12-03T08:00:00.000Z")]);                                                          // al giorno 40
  ({ ctx, page } = await apri({ orologio:new Date("2026-12-04T10:00:00+01:00") }, "#chiave=" + chiave));
  await page.locator(".testata h1").waitFor(); await page.waitForTimeout(300);
  const esito = n => page.evaluate(pid => JSON.parse(JSON.stringify(GROWUP_TEST.esitoPrimoOrdine(pid))), id(n));
  check(await page.evaluate(() => GROWUP_TEST.oggi()) === "2026-12-04", "126: il telefono è al 4 dicembre 2026");
  let e = await esito(11);
  check(e.stato === "promozione" && e.ordine.vp === 51.15 && e.ordine.mese === "2026-11" && e.ordine.giorno === "2026-11-30" && e.restano === 23,
    "126: ordine a fine novembre nella mappa del 1° dicembre: promozione, anche se dicembre è a 0 (" + JSON.stringify(e) + ")");
  check(await page.evaluate(() => GROWUP_TEST.giornoPrimoOrdine("2026-11-01", "2026-12-01T08:06:52.000Z")) === "2026-11-30"
    && await page.evaluate(() => GROWUP_TEST.giornoPrimoOrdine("2026-12-01", "2026-12-04T07:22:06.000Z")) === "2026-12-04",
    "126: la mappa del 1° del mese con i dati del mese prima conta nel suo mese; quella del mese in corso il giorno in cui è scaricata");
  e = await esito(12);
  check(e.stato === "sotto" && e.ordine.vp === 15.17 && e.ordine.giorno === "2026-12-04", "126: 15,17 VP entro i 30 giorni: sotto i 50 (" + JSON.stringify(e) + ")");
  e = await esito(13);
  check(e.stato === "attesa" && !e.ordine && e.giorno === 14 && e.restano === 16 && e.fine === "2026-12-20", "126: nessuna mappa con VP, giorno 14: in attesa, restano 16 giorni");
  e = await esito(14);
  check(e.stato === "attesa" && e.giorno === 30 && e.restano === 0 && e.finestra, "126: il giorno 30 si aspetta ancora (l'ultimo dei 30)");
  e = await esito(15);
  check(e.stato === "non_fatto" && !e.ordine && e.giorno === 31 && !e.finestra, "126: il giorno 31 senza mappa con VP: non fatto");
  e = await esito(16);
  check(e.stato === "non_fatto" && e.ordine && e.ordine.vp === 30 && e.giorno === 41, "126: il primo ordine al giorno 40: c'è, ma l'esito resta «non fatto»");
  // più mappe nello stesso mese: la mappa di dicembre di Anna più recente con 60 VP non conta più
  await mappaIn(page, id(12), 60, 60, { mese:"2026-12", dati_al:"2026-12-04T09:30:00.000Z" });
  e = await esito(12);
  check(e.stato === "sotto" && e.ordine.vp === 15.17 && await page.evaluate(id => GROWUP_TEST.st.riep.find(r => r.partner_id === id).vp_personali, id(12)) === 60,
    "126: più mappe nello stesso mese: resta la prima vista (15,17, sotto i 50), anche se la nuova ha 60 VP");
  // e una mappa del mese dopo sopra i 50 non cambia niente
  await page.evaluate(id => { const db = window.__DB; db.numeri.push({ visto_da:"R", partner_id:id, mese:"2027-01", vpp:70, vpg:70, linee:[], dati_al:"2026-12-04T09:40:00.000Z" });
    document.dispatchEvent(new Event("visibilitychange")); }, id(12));
  await page.waitForTimeout(400);
  check((await esito(12)).stato === "sotto", "126: una mappa successiva sopra i 50 non cambia l'esito");
  // senza data di iscrizione nessun esito
  check((await page.evaluate(() => JSON.parse(JSON.stringify(GROWUP_TEST.esitoPrimoOrdine("nessuno"))))).stato === null, "126: senza data di iscrizione nessun esito");
  await ctx.close();
  check(!errori.length, "126: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => !String(p.id).startsWith("a1260000"));
  DB.numeri = DB.numeri.filter(x => !String(x.partner_id).startsWith("a1260000"));
  delete DB.primi;
}

// 127. La card «Il primo ordine» nella scheda di chi non usa l'app (4 dicembre 2026, punti 3 e 4 di Stefano), con la regola
//      unica: in attesa come prima (VP / 50, barra, giorni); promozione in verde «✓ Fatto · VP · mappa del …»; sotto i 50
//      neutra «Primo ordine · VP · mappa del … · sotto i 50 VP della promozione»; niente giorni né barra. La card resta fino
//      al giorno 30 compreso, poi sparisce; non fatto: niente card. I numeri della scheda restano quelli del mese in corso
//      (dicembre a 0 si vede 0). A 360 px niente a capo. Il telefono è al 4 dicembre 2026.
{
  const id = n => "a1270000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const ora = "2026-12-04T08:00:00.000Z", chiave = "c7".repeat(16);
  const gestito = (n, nome, isc) => ({ id:id(n), nome, sponsor_id:id(10), stato:"gestito", gestore_id:id(10), codice_amway:"79270" + String(n).padStart(2, "0"),
    partenza_confermata_il:ora, creato_il:"2026-10-01T10:00:00.000Z", data_iscrizione:isc });
  DB.partners.push({ id:id(10), nome:"Tina Scheda", sponsor_id:"R", stato:"attivo", codice_invito:"TS10XX", codice_amway:"7927010", chiave,
    privacy_accettata_il:"2025-01-01T10:00:00.000Z", confermato_il:ora, partenza_confermata_il:ora, creato_il:"2025-01-01T10:00:00.000Z",
    ultimo_aggiornamento:ora, data_iscrizione:"2024-01-10" });
  DB.partners.push(gestito(11, "Ema Promo", "2026-11-27"), gestito(12, "Anna Sotto", "2026-11-19"), gestito(13, "Ugo Attesa", "2026-11-20"),
    gestito(14, "Nino Trenta", "2026-11-04"), gestito(15, "Rita Trentuno", "2026-11-03"), gestito(16, "Olga Scaduta", "2026-11-03"));
  const riga = (n, mese, vpp, dati_al) => ({ visto_da:"R", partner_id:id(n), mese, vpp, vpg:vpp, percentuale:null, linee:[], nascoste:false, dati_al });
  DB.numeri = (DB.numeri || []).filter(x => !String(x.partner_id).startsWith("a1270000")).concat([
    riga(11, "2026-11", 51.15, "2026-12-01T08:06:52.000Z"), riga(11, "2026-12", 0, "2026-12-04T07:22:06.000Z"),
    riga(12, "2026-11", 0, "2026-12-01T08:06:52.000Z"), riga(12, "2026-12", 15.17, "2026-12-04T07:22:06.000Z"),
    riga(14, "2026-11", 60, "2026-11-20T08:00:00.000Z"), riga(14, "2026-12", 0, "2026-12-04T07:22:06.000Z"),
    riga(15, "2026-11", 60, "2026-11-20T08:00:00.000Z"), riga(15, "2026-12", 0, "2026-12-04T07:22:06.000Z")]);
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, orologio:new Date("2026-12-04T10:00:00+01:00") }, "#chiave=" + chiave));
  await page.locator(".testata h1").waitFor(); await page.waitForTimeout(300);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  const ps = page.locator(".card.partenza-scheda");
  const scheda = async nome => { await page.click("button[data-act=vista-gruppo]");
    await page.locator(".albero.struttura li", { hasText:nome }).first().locator("button[data-act=apri-scheda]").first().click();
    await page.locator(".dati-scheda").waitFor(); await page.waitForTimeout(100); };
  const dato = async n => (await page.locator(".dati-scheda > div", { hasText:n }).locator("b").innerText()).trim();
  const ritagli = { light:[], dark:[] };
  const foto = async titolo => { await ps.scrollIntoViewIfNeeded(); await page.waitForTimeout(80);
    const b = await ps.boundingBox(), clip = { x:0, y:Math.max(0, b.y - 12), width:360, height:Math.min(780, b.height + 24) };
    for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
      ritagli[tema].push({ titolo, png:await page.screenshot({ clip }) }); } await page.emulateMedia({ colorScheme:"light" }); };
  const aCapo = () => aCapoIn(ps, ".eyebrow, .esito-ordine b, .esito-ordine .small, .spread b");
  // ordine a fine mese, dicembre a 0: riquadri a 0, card ✓ verde
  await scheda("Ema Promo");
  check(await dato("VP personali") === "0" && await dato("VP di gruppo") === "0", "127: i numeri della scheda sono quelli di dicembre: 0 VP");
  check(await ps.count() === 1 && (await ps.locator(".esito-ordine b").innerText()).trim() === "✓ Fatto · 51,15 VP"
    && (await ps.locator(".esito-ordine .small").allInnerTexts()).join("|") === "mappa del 1° dicembre"
    && await ps.locator(".esito-ordine b.ok").count() === 1 && !(await ps.locator(".bar").count()) && !/restano|giorni|\/ 50/.test(await ps.innerText()),
    "127: promozione: «✓ Fatto · 51,15 VP · mappa del 1° dicembre» in verde, niente giorni né barra (" + (await ps.innerText()).replace(/\s+/g, " ") + ")");
  check(await ps.locator(".esito-ordine b").evaluate(e => getComputedStyle(e).color) === await page.evaluate(() => { const x = document.createElement("i"); x.style.color = "var(--progresso)"; document.body.appendChild(x);
    const c = getComputedStyle(x).color; x.remove(); return c; }), "127: il verde è quello del progresso");
  check(!(await aCapo()).length && await page.evaluate(() => document.documentElement.scrollWidth <= 360), "127: promozione a 360 px su una riga (" + (await aCapo()).join(" | ") + ")");
  await foto("Promozione");
  // sotto i 50: neutra
  await scheda("Anna Sotto");
  check((await ps.locator(".esito-ordine b").innerText()).trim() === "Primo ordine · 15,17 VP"
    && (await ps.locator(".esito-ordine .small").allInnerTexts()).join("|") === "mappa del 4 dicembre|sotto i 50 VP della promozione"
    && !(await ps.locator(".ok, .bar").count()) && !/✓|restano|giorni|\/ 50|a pagamento/.test(await ps.innerText()),
    "127: sotto i 50: «Primo ordine · 15,17 VP · mappa del 4 dicembre · sotto i 50 VP della promozione», neutra (" + (await ps.innerText()).replace(/\s+/g, " ") + ")");
  check(await dato("VP personali") === "15,17", "127: i numeri restano quelli del mese in corso");
  check(!(await aCapo()).length, "127: sotto i 50 a 360 px su una riga (" + (await aCapo()).join(" | ") + ")");
  await foto("Sotto i 50");
  // in attesa: come prima
  await scheda("Ugo Attesa");
  check((await ps.innerText()).includes("— / 50 VP") && (await ps.innerText()).includes("restano 16 giorni") && await ps.locator(".bar").count() === 1
    && await ps.locator("button[data-act=invita]").isVisible(), "127: in attesa come prima: VP / 50, barra, «restano 16 giorni», «Invitalo in Growup»");
  check(!(await aCapo()).length, "127: in attesa a 360 px i numeri su una riga");
  await foto("In attesa");
  // il giorno 30 si vede, il 31 no; non fatto: niente
  await scheda("Nino Trenta");
  check(await ps.count() === 1 && (await ps.locator(".esito-ordine b").innerText()).trim() === "✓ Fatto · 60 VP", "127: il giorno 30 la card c'è ancora");
  await scheda("Rita Trentuno");
  check(!(await ps.count()), "127: il giorno 31 la card non c'è più (anche con la promozione)");
  await scheda("Olga Scaduta");
  check(!(await ps.count()), "127: non fatto (giorno 31 senza mappa con VP): niente card");
  await ctx.close();
  await tavola(S + "/e2e/127-primo-ordine-light.png", ritagli.light); await tavola(S + "/e2e/127-primo-ordine-dark.png", ritagli.dark, true);
  check(!errori.length, "127: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => !String(p.id).startsWith("a1270000"));
  DB.numeri = DB.numeri.filter(x => !String(x.partner_id).startsWith("a1270000"));
  delete DB.primi;
}

// 128. Il primo ordine in Io → «Da seguire oggi» (4 dicembre 2026, punto 5 di Stefano), con la regola unica, per le stesse
//      persone di prima (prima linea, chi ho invitato, più in profondità solo sotto uno sponsor non attivo), anche senza app:
//      preavviso ambra a 7 giorni o meno dalla fine dei 30 («Primo ordine non ancora fatto · restano N giorni»); promozione:
//      complimento verde per 7 giorni, anche con la mappa del mese prima; sotto i 50: ambra per 7 giorni, mai un complimento;
//      non fatto: ambra per 7 giorni dalla scadenza. Il telefono è al 4 dicembre 2026.
{
  const id = n => "a1280000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const ora = "2026-12-04T08:00:00.000Z", chiave = "c8".repeat(16);
  const gestito = (n, nome, isc, sponsor) => ({ id:id(n), nome, sponsor_id:sponsor || id(10), stato:"gestito", gestore_id:id(10), codice_amway:"79280" + String(n).padStart(2, "0"),
    partenza_confermata_il:ora, creato_il:"2026-10-01T10:00:00.000Z", data_iscrizione:isc });
  DB.partners.push({ id:id(10), nome:"Tina Segue", sponsor_id:"R", stato:"attivo", codice_invito:"TG10XX", codice_amway:"7928010", chiave,
    privacy_accettata_il:"2025-01-01T10:00:00.000Z", confermato_il:ora, partenza_confermata_il:ora, creato_il:"2025-01-01T10:00:00.000Z",
    ultimo_aggiornamento:ora, data_iscrizione:"2024-01-10" });
  DB.partners.push({ id:id(20), nome:"Sandro Attivo", sponsor_id:id(10), stato:"attivo", codice_invito:"TG20XX", codice_amway:"7928020", chiave:"d8".repeat(16),
    privacy_accettata_il:"2025-01-01T10:00:00.000Z", confermato_il:ora, partenza_confermata_il:ora, creato_il:"2025-01-01T10:00:00.000Z",
    ultimo_aggiornamento:ora, data_iscrizione:"2024-02-10" });
  DB.partners.push(gestito(11, "Ema Promo", "2026-11-27"), gestito(12, "Anna Sotto", "2026-11-19"), gestito(13, "Gina Ventitré", "2026-11-11"),
    gestito(14, "Lino Ventidue", "2026-11-12"), gestito(15, "Olga Scaduta", "2026-11-03"), gestito(16, "Pino Trentasette", "2026-10-28"),
    gestito(17, "Remo Trentotto", "2026-10-27"), gestito(18, "Pio Quaranta", "2026-10-24"), gestito(19, "Ugo Sotto Attivo", "2026-11-11", id(20)),
    gestito(21, "Vito Vecchio", "2026-06-01"));
  const riga = (n, mese, vpp, dati_al) => ({ visto_da:"R", partner_id:id(n), mese, vpp, vpg:vpp, percentuale:null, linee:[], nascoste:false, dati_al });
  DB.numeri = (DB.numeri || []).filter(x => !String(x.partner_id).startsWith("a1280000")).concat([
    riga(11, "2026-11", 51.15, "2026-12-01T08:06:52.000Z"), riga(11, "2026-12", 0, "2026-12-04T07:22:06.000Z"),
    riga(12, "2026-11", 0, "2026-12-01T08:06:52.000Z"), riga(12, "2026-12", 15.17, "2026-12-04T07:22:06.000Z"),
    riga(18, "2026-12", 30, "2026-12-03T08:00:00.000Z"), riga(21, "2026-06", 60, "2026-06-20T08:00:00.000Z")]);
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, orologio:new Date("2026-12-04T10:00:00+01:00") }, "#chiave=" + chiave));
  await page.locator(".testata h1").waitFor(); await page.waitForTimeout(300);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  const calcola = g => page.evaluate(g => GROWUP_TEST.daSeguireOggi(g), g || null);
  const di = (l, nome) => l.find(r => r.nome === nome);
  let l = await calcola();
  const ema = di(l, "Ema Promo"), anna = di(l, "Anna Sotto");
  check(ema && ema.tipo === "complimento" && ema.motivo === "Primo ordine nella mappa · 51,15 VP · mappa del 1° dicembre",
    "128: ordine a fine novembre, dicembre a 0: il complimento c'è (" + JSON.stringify(ema) + ")");
  check(anna && anna.tipo === "aiuto" && anna.motivo === "Primo ordine sotto i 50 VP · 15,17 VP · mappa del 4 dicembre" && !anna.anche,
    "128: sotto i 50: «! Da sentire», mai un complimento (" + JSON.stringify(anna) + ")");
  check(di(l, "Gina Ventitré") && di(l, "Gina Ventitré").motivo === "Primo ordine non ancora fatto · restano 7 giorni" && di(l, "Gina Ventitré").tipo === "aiuto",
    "128: il preavviso al giorno 23 (restano 7 giorni) sì");
  check(!di(l, "Lino Ventidue"), "128: il preavviso al giorno 22 (restano 8 giorni) no");
  check(di(l, "Olga Scaduta") && di(l, "Olga Scaduta").motivo === "Primo ordine non fatto nei 30 giorni" && di(l, "Olga Scaduta").tipo === "aiuto",
    "128: nessun ordine al giorno 31: «Primo ordine non fatto nei 30 giorni»");
  check(di(l, "Pino Trentasette") && !di(l, "Remo Trentotto"), "128: «non fatto» per 7 giorni dalla scadenza (giorno 37 sì, giorno 38 no)");
  check(!di(l, "Pio Quaranta"), "128: il primo ordine al giorno 40: nessun complimento (e oltre i 7 giorni dalla scadenza)");
  check(!di(l, "Ugo Sotto Attivo"), "128: le stesse persone di prima: sotto uno sponsor attivo non compare");
  check(!di(l, "Vito Vecchio"), "128: il primo ordine di giugno (promozione): nessun complimento a dicembre, anche se è la prima volta che lo vedo");
  // per 7 giorni: il complimento e «sotto i 50» ci sono il 10 dicembre e non più l'11
  const d10 = await calcola("2026-12-10"), d11 = await calcola("2026-12-11");
  check(di(d10, "Ema Promo") && di(d10, "Anna Sotto") && !di(d11, "Ema Promo") && !di(d11, "Anna Sotto"), "128: complimento e «sotto i 50» per 7 giorni");
  // mappa successiva sopra i 50: Anna resta «sotto», nessun complimento
  await mappaIn(page, id(12), 60, 60, { mese:"2026-12", dati_al:"2026-12-04T09:30:00.000Z" });
  l = await calcola();
  check(di(l, "Anna Sotto").tipo === "aiuto" && /^Primo ordine sotto i 50 VP · 15,17 VP/.test(di(l, "Anna Sotto").motivo), "128: con 60 VP nella mappa dopo resta «sotto i 50», niente complimento");
  // in Io: la riga, con il segno e la parola, su una riga a 360 px
  const box = page.locator(".lista-oggi");   // punto 5: a partenza completata i motivi sono righe della lista di oggi
  await page.click("button[data-act=vista-io]"); await box.waitFor(); await tutteOggi(page);
  const li = nome => page.locator(".lista-oggi .oggi-riga", { hasText:nome });
  const tag = async nome => (await li(nome).locator(".oggi-nome .pill").innerText()).trim();
  check(await tag("Ema Promo") === "✓ Complimento" && await tag("Anna Sotto") === "! Da sentire" && await tag("Gina Ventitré") === "! Da sentire" && await tag("Olga Scaduta") === "! Da sentire",
    "128: in Io: «✓ Complimento» per la promozione, «! Da sentire» per sotto i 50, preavviso e non fatto");
  // nella lista di oggi ogni riga sta su due righe fisse: il nome con la parola, sotto il motivo (troncato se lungo)
  const aCapo = await aCapoIn(box, ".oggi-nome b, .oggi-nome .pill, .oggi-motivo");
  check(!aCapo.length && await page.evaluate(() => document.documentElement.scrollWidth <= 360), "128: a 360 px niente scorrimento di lato, nome e parola su una riga (" + aCapo.join(" | ") + ")");
  const ritagli = { light:[], dark:[] };
  await page.evaluate(() => { window.scrollTo(0, 0); const x = document.createElement("style"); x.id = "foto128"; x.textContent = ".azioni{visibility:hidden}"; document.head.appendChild(x); });
  await page.waitForTimeout(80);
  const b = await box.boundingBox(), clip = { x:0, y:Math.max(0, b.y - 12), width:360, height:b.height + 24 };
  for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
    ritagli[tema].push({ titolo:"Da seguire oggi", png:await page.screenshot({ clip, fullPage:true }) }); }
  await page.emulateMedia({ colorScheme:"light" }); await page.evaluate(() => document.getElementById("foto128").remove());
  // «Fatto» come prima: la persona esce per 7 giorni
  await li("Anna Sotto").locator("button[data-act=ds-fatto]").click(); await page.waitForTimeout(200);
  check(!(await li("Anna Sotto").count()) && !di(await calcola(), "Anna Sotto"), "128: «Fatto» toglie la persona come prima");
  await ctx.close();
  await tavola(S + "/e2e/128-da-seguire-light.png", ritagli.light); await tavola(S + "/e2e/128-da-seguire-dark.png", ritagli.dark, true);
  check(!errori.length, "128: nessun errore nella pagina");
  DB.partners = DB.partners.filter(p => !String(p.id).startsWith("a1280000"));
  DB.numeri = DB.numeri.filter(x => !String(x.partner_id).startsWith("a1280000"));
  delete DB.primi;
}

// 129. La fase 3 «Ordine» del percorso (4 dicembre 2026, punto 6 di Stefano), con la regola unica: la promozione e sotto i 50
//      chiudono la fase 3 con la festa di sempre; non fatto nei 30 giorni: resta nella fase 3, niente conto alla rovescia,
//      «Primo ordine non fatto nei 30 giorni», la prossima cosa è il primo ordine; la fase 3 si chiude con la festa alla prima
//      mappa con VP anche dopo i 30 giorni (l'esito resta non fatto: niente complimento). Lo sponsor vede lo stesso stato.
//      Il telefono è al 4 dicembre 2026.
{
  const id = n => "a1290000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const ora = "2026-12-04T08:00:00.000Z", orologio = new Date("2026-12-04T10:00:00+01:00");
  DB.traguardiAperti = true;   // qui le feste si guardano e si chiudono a mano
  const nuovo = (n, nome, isc, ingresso, incontro) => {
    DB.partners.push({ id:id(n), nome, sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:("f" + (n - 10)).repeat(16), codice_invito:"PO" + n + "XX",
      codice_amway:"79290" + String(n).padStart(2, "0"), data_iscrizione:isc, privacy_accettata_il:ingresso + "T10:00:00.000Z", confermato_il:ora,
      partenza_confermata_il:ora, creato_il:ingresso + "T10:00:00.000Z", ultimo_aggiornamento:ora, conPercorso:true, incontro_sponsor:incontro || null });
    DB.persone = (DB.persone || []).concat(Array.from({ length:30 }, (_, i) => ({ id:id(n) + "n" + i, proprietario:id(n), nome:"Nome " + n + " " + (i + 1),
      fase:"lista", esito:null, creato_il:ora, fonte:"conoscenza" })));
  };
  nuovo(11, "Pia Promo", "2026-11-20", "2026-11-20", "2026-11-22");
  nuovo(12, "Sara Sotto", "2026-11-20", "2026-11-20", "2026-11-22");
  nuovo(13, "Nico Scaduto", "2026-11-03", "2026-11-04", "2026-11-06");
  nuovo(14, "Dario Quaranta", "2026-10-25", "2026-10-26", "2026-10-28");
  nuovo(15, "Ugo Niente", "2026-11-03", "2026-11-04", "2026-11-06");
  const tr = () => page.locator(".festa.traguardo");
  const testoFesta = async () => (await tr().innerText()).replace(/\s+/g, " ").trim().replace(/^Percorso di partenza · fase (\d) di 5/i, "Percorso di partenza · fase $1 di 5");
  const chiudi = async () => { await tr().locator("button[data-act=traguardo-chiudi]").click(); await tr().waitFor({ state:"detached" }); };
  const FESTA3 = "Percorso di partenza · fase 3 di 5 Fase 3 completata! Il tuo primo ordine è nella mappa. Ora i due binari: il primo piano e il primo cliente. Continua";
  const entra = async (n, nome) => {
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, orologio }, "#chiave=" + ("f" + (n - 10)).repeat(16)));
    await page.getByText("Ciao " + nome).waitFor(); await page.waitForTimeout(400);
    // la festa della fase 2 (30 nomi e incontro): si chiude, la fase 3 è quella in corso
    const f2 = await tr().count() ? await testoFesta() : ""; if(f2) await chiudi();
    return f2;
  };
  const pc = () => page.locator(".card.percorso-partenza");
  const titolo = async () => (await pc().locator(".fase-titolo").innerText()).trim();

  const mappaDi = async (n, vp, ore) => { const r = await mappaIn(page, id(n), vp, vp, { mese:"2026-12", dati_al:`2026-12-04T0${ore || 8}:00:00.000Z` });
    await tr().waitFor({ timeout:4000 }).catch(() => {}); return r; };
  const ritagli = { light:[], dark:[] };
  const foto = async titoloFoto => { await page.evaluate(() => window.scrollTo(0, 0));
    const b = await pc().boundingBox(), clip = { x:0, y:Math.max(0, b.y - 12), width:360, height:Math.min(780, b.height + 24) };
    for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
      ritagli[tema].push({ titolo:titoloFoto, png:await page.screenshot({ clip }) }); } await page.emulateMedia({ colorScheme:"light" }); };
  const aCapo = () => aCapoIn(pc(), ".fase-titolo, .solo-mappa b, .ordine-fatto .small, .spread .small");

  // A. promozione: la fase 3 si chiude con la festa di sempre
  check((await entra(11, "Pia")).includes("Ora il primo ordine."), "129: Pia: prima la festa della fase 2, poi il primo ordine");
  check(await titolo() === "Il primo ordine" && (await page.locator(".percorso-ordine").innerText()).includes("restano 16 giorni"), "129: Pia: fase 3 con i giorni che restano (giorno 14)");
  await mappaDi(11, 62);
  check(await tr().count() === 1 && await testoFesta() === FESTA3, "129: promozione: la fase 3 si chiude con la festa di sempre");
  await chiudi();
  check(await titolo() === "I due binari" && (await pc().innerText()).includes("✓ primo ordine · 62 VP") && !/sotto i 50|dopo i 30/.test(await pc().innerText()),
    "129: promozione: «✓ primo ordine · 62 VP», senza note");
  await sync(page); await ctx.close();
  // B. 15 poi 60 VP: sotto i 50, la fase 3 si chiude con la festa; con 60 nella mappa dopo resta 15
  await entra(12, "Sara");
  await mappaDi(12, 15);
  check(await tr().count() === 1 && await testoFesta() === FESTA3, "129: sotto i 50: la fase 3 si chiude con la festa di sempre");
  await chiudi();
  // con 60 VP la tappa «Primo ordine» della pagina Obiettivo (non toccata qui) ha il suo traguardo: la festa della fase 3 non torna
  await mappaDi(12, 60, 9);
  const dopo60 = await tr().count() ? await testoFesta() : ""; if(dopo60) await chiudi();
  check(!dopo60.includes("Fase 3 completata") && await titolo() === "I due binari" && (await pc().locator(".ordine-fatto").innerText()).replace(/\s+/g, " ").trim() === "✓ primo ordine · 15 VP sotto i 50 VP della promozione",
    "129: 15 poi 60 VP: resta «✓ primo ordine · 15 VP · sotto i 50 VP della promozione», niente seconda festa (" + dopo60 + ")");
  check(!(await aCapo()).length && await page.evaluate(() => document.documentElement.scrollWidth <= 360), "129: sotto i 50 a 360 px su una riga (" + (await aCapo()).join(" | ") + ")");
  await foto("Sotto i 50: fase 3 chiusa");
  await sync(page); await ctx.close();
  // C. nessun ordine al giorno 31: resta nella fase 3, niente conto alla rovescia, la prossima cosa è il primo ordine
  await entra(13, "Nico");
  const t13 = await pc().innerText();
  check(await titolo() === "Il primo ordine" && t13.includes("Primo ordine non fatto nei 30 giorni") && !/restano|resta 1|oltre i 30|\/ 50/.test(t13)
    && !(await page.locator(".percorso-ordine").count()), "129: giorno 31 senza ordine: fase 3, «Primo ordine non fatto nei 30 giorni», niente conto alla rovescia (" + t13.replace(/\s+/g, " ") + ")");
  check((await page.locator(".oggi-lista .prossima-titolo").innerText()).trim() === "Il tuo primo ordine"
    && (await page.locator(".oggi-lista .prossima-titolo + p").innerText()).trim() === "Non fatto nei 30 giorni · il percorso lo aspetta",
    "129: giorno 31: la prossima cosa è il primo ordine, senza giorni");
  check(!(await aCapo()).length && await page.evaluate(() => document.documentElement.scrollWidth <= 360), "129: non fatto a 360 px su una riga (" + (await aCapo()).join(" | ") + ")");
  await foto("Non fatto nei 30 giorni");
  // l'ordine arriva dopo i 30 giorni: la fase 3 si chiude con la festa, l'esito resta non fatto
  await mappaDi(13, 40);
  check(await tr().count() === 1 && await testoFesta() === FESTA3, "129: il primo ordine dopo i 30 giorni: la fase 3 si chiude con la festa");
  await chiudi();
  check(await titolo() === "I due binari" && (await pc().locator(".ordine-fatto").innerText()).replace(/\s+/g, " ").trim() === "✓ primo ordine · 40 VP dopo i 30 giorni", "129: dopo i 30 giorni: «✓ primo ordine · 40 VP, dopo i 30 giorni»");
  check((await page.evaluate(id => GROWUP_TEST.esitoPrimoOrdine(id).stato, id(13))) === "non_fatto", "129: l'esito resta «non fatto»");
  await sync(page); await ctx.close();
  // D. il primo ordine al giorno 40: la fase 3 si chiude con la festa
  await entra(14, "Dario");
  check(await titolo() === "Il primo ordine" && (await pc().innerText()).includes("Primo ordine non fatto nei 30 giorni"), "129: giorno 40 senza ordine: ancora fase 3");
  await mappaDi(14, 40);
  check(await tr().count() === 1 && await testoFesta() === FESTA3, "129: ordine al giorno 40: la fase 3 si chiude con la festa");
  await chiudi();
  check((await pc().locator(".ordine-fatto").innerText()).replace(/\s+/g, " ").trim() === "✓ primo ordine · 40 VP dopo i 30 giorni", "129: giorno 40: «dopo i 30 giorni»");
  await foto("Ordine al giorno 40");
  check(!errori.length, "129: nessun errore nella pagina del nuovo");
  await sync(page); await ctx.close();
  // lo sponsor vede lo stesso stato; il complimento solo per la promozione
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, orologio }, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor(); await page.waitForTimeout(300);
  while(await tr().count()) await chiudi();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  const l = await page.evaluate(() => GROWUP_TEST.daSeguireOggi(null)), di = nome => l.find(r => r.nome === nome);
  check(di("Pia Promo") && di("Pia Promo").tipo === "complimento" && di("Pia Promo").motivo === "Primo ordine nella mappa · 62 VP · mappa del 4 dicembre",
    "129: sponsor: il complimento per la promozione (" + JSON.stringify(di("Pia Promo")) + ")");
  check(["Sara Sotto", "Nico Scaduto", "Dario Quaranta", "Ugo Niente"].every(n => !di(n) || di(n).tipo !== "complimento"),
    "129: sponsor: sotto i 50, dopo i 30 giorni e non fatto: nessun complimento");
  await page.click("button[data-act=vista-gruppo]");
  const ordineDi = async n => { await page.click("button[data-act=vista-gruppo]");
    await page.locator(`.card.nuovi-partenza button[data-act=apri-scheda][data-id="${id(n)}"]`).click();
    await page.locator(".card.partenza-scheda").waitFor();
    const li = page.locator(".percorso-scheda li", { hasText:"Il primo ordine" });
    return { t:(await li.innerText()).replace(/\s+/g, " ").trim(), fatto:await li.evaluate(e => e.classList.contains("fatto")) }; };
  let o = await ordineDi(11); check(o.fatto && o.t.endsWith("fatto · 62 VP"), "129: sponsor: Pia «fatto · 62 VP» (" + o.t + ")");
  o = await ordineDi(12); check(o.fatto && o.t.endsWith("fatto · 15 VP, sotto i 50 VP della promozione"), "129: sponsor: Sara «fatto · 15 VP, sotto i 50 VP della promozione» (" + o.t + ")");
  o = await ordineDi(13); check(o.fatto && o.t.endsWith("fatto · 40 VP, dopo i 30 giorni"), "129: sponsor: Nico «fatto · 40 VP, dopo i 30 giorni» (" + o.t + ")");
  o = await ordineDi(15); check(!o.fatto && o.t.endsWith("non fatto nei 30 giorni"), "129: sponsor: Ugo «non fatto nei 30 giorni», senza giorni (" + o.t + ")");
  check(!errori.length, "129: nessun errore nella pagina dello sponsor");
  await ctx.close();
  await tavola(S + "/e2e/129-fase-ordine-light.png", ritagli.light); await tavola(S + "/e2e/129-fase-ordine-dark.png", ritagli.dark, true);
  DB.traguardiAperti = false;
  DB.partners = DB.partners.filter(p => !String(p.id).startsWith("a1290000"));
  DB.numeri = (DB.numeri || []).filter(x => !String(x.partner_id).startsWith("a1290000"));
  DB.persone = (DB.persone || []).filter(x => !String(x.proprietario).startsWith("a1290000"));
  DB.obiettivi = (DB.obiettivi || []).filter(x => !String(x.partner_id).startsWith("a1290000"));
  delete DB.primi;
}

// 130. La tappa «Primo ordine» della pagina Obiettivo (4 dicembre 2026, scelte di Stefano), con la regola unica: resta aperta
//      finché non c'è un primo ordine nella mappa; un primo ordine qualsiasi la chiude (anche di pochi VP, anche dopo i 30
//      giorni) e il percorso va avanti; ✓ verde e festa «Tappa raggiunta» solo con la promozione. Chi entra nell'app già
//      iscritto da più di 30 giorni non ha questa tappa. Nel Gruppo «Nuovo · sotto i 50» senza ✓. Il telefono è al 4 dicembre.
{
  const id = n => "a1300000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const ora = "2026-12-04T08:00:00.000Z", orologio = new Date("2026-12-04T10:00:00+01:00");
  DB.traguardiAperti = true;
  const partner = (n, nome, isc, ingresso) => DB.partners.push({ id:id(n), nome, sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:("9d" + (n - 10)).repeat(16).slice(0, 32),
    codice_invito:"TO" + n + "XX", codice_amway:"79300" + String(n).padStart(2, "0"), data_iscrizione:isc, privacy_accettata_il:ingresso + "T10:00:00.000Z",
    confermato_il:ora, partenza_confermata_il:ora, creato_il:ingresso + "T10:00:00.000Z", ultimo_aggiornamento:ora });
  partner(11, "Ada Promo", "2026-11-20", "2026-11-20");
  partner(12, "Bea Sotto", "2026-11-20", "2026-11-20");
  partner(13, "Cleo Scaduta", "2026-11-03", "2026-11-04");
  partner(14, "Vera Veterana", "2020-03-01", "2026-12-01");
  const tr = () => page.locator(".festa.traguardo");
  const testoFesta = async () => (await tr().innerText()).replace(/\s+/g, " ").trim();
  const chiudi = async () => { await tr().locator("button[data-act=traguardo-chiudi]").click(); await tr().waitFor({ state:"detached" }); };
  const entra = async (n, nome) => {
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, orologio }, "#chiave=" + ("9d" + (n - 10)).repeat(16).slice(0, 32)));
    await page.getByText("Ciao " + nome).waitFor(); await page.waitForTimeout(400);
    while(await tr().count()) await chiudi();
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  };
  const stato = () => page.evaluate(() => { const p = GROWUP_TEST.percorso();
    return { attuale:p.attuale && p.attuale.chiave, raggiunta:p.raggiunta && p.raggiunta.chiave, indice:p.indice,
      req:p.attuale ? GROWUP_TEST.requisiti(p.attuale).map(r => r.txt + (r.val ? " " + r.val : "")) : [], tappe:GROWUP_TEST.tappePercorso().map(t => t.chiave) }; });
  const mappaDi = async (n, vp, ore) => { await mappaIn(page, id(n), vp, vp, { mese:"2026-12", dati_al:`2026-12-04T0${ore || 8}:00:00.000Z` });
    await page.waitForTimeout(600); const t = await tr().count() ? await testoFesta() : ""; if(t) await chiudi(); return t; };
  const obiettivo = async () => { await page.click("button[data-act=vista-obiettivo]"); await page.locator("ol.percorso").waitFor(); };
  const riga = nome => page.locator("ol.percorso > li", { hasText:nome }).first();
  // A. promozione: la tappa si chiude con ✓ e la festa
  await entra(11, "Ada");
  let x = await stato();
  check(x.attuale === "primo_ordine" && x.req.join("|") === "Almeno 50 VP personali entro il 20 dicembre 0 / 50", "130: nei 30 giorni la tappa aperta, 0 / 50 VP entro il 20 dicembre (" + JSON.stringify(x) + ")");
  let festa = await mappaDi(11, 62);
  x = await stato();
  check(x.attuale === "primi_clienti" && /Tappa raggiunta · 1 di 10 Primo ordine/i.test(festa), "130: promozione: la tappa si chiude con la festa «Tappa raggiunta» (" + festa + ")");
  await obiettivo();
  check((await riga("Primo ordine").locator(".mark").innerText()).trim() === "✓" && !(await riga("Primo ordine").evaluate(e => e.classList.contains("neutra"))),
    "130: promozione: ✓ verde nel percorso");
  await sync(page); await ctx.close();
  // B. 15 VP, sotto i 50: la tappa si chiude senza ✓ e senza festa; con 60 dopo niente cambia
  await entra(12, "Bea");
  festa = await mappaDi(12, 15);
  x = await stato();
  check(x.attuale === "primi_clienti" && x.raggiunta === "primo_ordine" && !festa, "130: sotto i 50: il percorso va avanti, senza festa (" + festa + ")");
  festa = await mappaDi(12, 60, 9);
  check(!festa && (await stato()).attuale === "primi_clienti", "130: 15 poi 60 VP: nessuna festa «Tappa raggiunta»");
  await obiettivo();
  const mark = riga("Primo ordine").locator(".mark");
  check((await mark.innerText()).trim() === "1" && await riga("Primo ordine").evaluate(e => e.classList.contains("fatta") && e.classList.contains("neutra"))
    && await mark.evaluate(e => getComputedStyle(e).backgroundColor) !== await page.evaluate(() => { const x = document.createElement("i"); x.style.background = "var(--verde)";
      document.body.appendChild(x); const c = getComputedStyle(x).backgroundColor; x.remove(); return c; }),
    "130: sotto i 50: nel percorso la riga chiusa senza ✓ verde");
  check(!/✓ Primo ordine/.test(await page.locator("#app").innerText()), "130: sotto i 50: nessuna «✓ Primo ordine»");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "130: a 360 px niente scorrimento di lato");
  const ritagli = { light:[], dark:[] }, lista = page.locator("ol.percorso").first();
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(80);
  const b = await lista.boundingBox(), b3 = await lista.locator(":scope > li").nth(2).boundingBox();
  const clip = { x:0, y:Math.max(0, b.y - 12), width:360, height:b3.y + b3.height - b.y + 24 };
  for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
    ritagli[tema].push({ titolo:"Sotto i 50: tappa chiusa senza ✓", png:await page.screenshot({ clip, fullPage:true }) }); }
  await page.emulateMedia({ colorScheme:"light" });
  await sync(page); await ctx.close();
  // C. non fatto nei 30 giorni: la tappa resta aperta, senza giorni; il primo ordine dopo i 30 giorni la chiude senza festa
  await entra(13, "Cleo");
  x = await stato();
  check(x.attuale === "primo_ordine" && x.req.join("|") === "Primo ordine non fatto nei 30 giorni" && !(await page.getByText("per non pagare i 40 €").count()),
    "130: giorno 31 senza ordine: la tappa resta aperta, «Primo ordine non fatto nei 30 giorni», niente giorni (" + JSON.stringify(x) + ")");
  festa = await mappaDi(13, 40);
  x = await stato();
  check(x.attuale === "primi_clienti" && !festa, "130: il primo ordine dopo i 30 giorni chiude la tappa, senza festa (" + festa + ")");
  await sync(page); await ctx.close();
  // D. chi entra già iscritto da più di 30 giorni: la tappa non c'è
  await entra(14, "Vera");
  x = await stato();
  check(!x.tappe.includes("primo_ordine") && x.attuale === "primi_clienti" && x.indice === 0, "130: iscritto da anni: niente tappa «Primo ordine» (" + JSON.stringify(x) + ")");
  await tappaMese(page); check(/Tappa 1 di 9/.test(await page.locator("#app").innerText()), "130: iscritto da anni: in Io «Tappa 1 di 9»");
  await obiettivo();
  check(!(await page.locator("ol.percorso > li", { hasText:"Primo ordine" }).count()) && (await page.locator("ol.percorso > li").first().innerText()).includes("Primi clienti"),
    "130: iscritto da anni: il percorso parte da «Primi clienti»");
  await ctx.close();
  // E. nel Gruppo: «Nuovo · ordine ✓» con la promozione, «Nuovo · sotto i 50» sotto i 50
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, orologio }, "#chiave=" + "a".repeat(32)));
  await page.getByText("Ciao Stefano e Alessia").waitFor(); await page.waitForTimeout(300);
  while(await tr().count()) await chiudi();
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-gruppo]");
  const pill = async nome => (await page.locator(".albero.struttura").first().locator("li", { hasText:nome }).first().locator(".pill.nuovo").innerText()).trim();
  check(await pill("Ada Promo") === "Nuovo · ordine ✓" && await pill("Bea Sotto") === "Nuovo · sotto i 50", "130: Gruppo: «Nuovo · ordine ✓» e «Nuovo · sotto i 50» (" + await pill("Bea Sotto") + ")");
  check(!errori.length, "130: nessun errore nella pagina");
  await ctx.close();
  await tavola(S + "/e2e/130-tappa-ordine-light.png", ritagli.light); await tavola(S + "/e2e/130-tappa-ordine-dark.png", ritagli.dark, true);
  DB.traguardiAperti = false;
  DB.partners = DB.partners.filter(p => !String(p.id).startsWith("a1300000"));
  DB.numeri = (DB.numeri || []).filter(x => !String(x.partner_id).startsWith("a1300000"));
  DB.obiettivi = (DB.obiettivi || []).filter(x => !String(x.partner_id).startsWith("a1300000"));
  delete DB.primi;
}

// 131. Il primo ordine lo vedono la persona e la sua upline nella mappa, mai un'altra linea (4 dicembre 2026, punto 2 di
//      Stefano, migrazione 074). Carla ha invitato Xenia e Yuri; la mappa ha messo Yuri sotto di lei e Xenia in un'altra
//      linea (sotto R). Yuri: il primo ordine come sempre. Xenia: Carla la segue nei nuovi in partenza, ma del primo ordine
//      non vede niente (né VP, né la fase, né il complimento in «Da seguire oggi»).
{
  const id = n => "a1310000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const ora = "2026-12-04T08:00:00.000Z", chiave = "c3".repeat(16);
  DB.partners.push({ id:id(10), nome:"Carla Invita", sponsor_id:"R", stato:"attivo", codice_invito:"CI10XX", codice_amway:"7931010", chiave,
    privacy_accettata_il:"2025-01-01T10:00:00.000Z", confermato_il:ora, partenza_confermata_il:ora, creato_il:"2025-01-01T10:00:00.000Z",
    ultimo_aggiornamento:ora, data_iscrizione:"2024-01-10" });
  const nuovo = (n, nome, sponsor, k) => DB.partners.push({ id:id(n), nome, sponsor_id:sponsor, invitato_da:id(10), stato:"attivo", chiave:k,
    codice_invito:"CI" + n + "XX", codice_amway:"79310" + n, privacy_accettata_il:"2026-11-28T10:00:00.000Z", confermato_il:ora,
    creato_il:"2026-11-28T10:00:00.000Z", data_iscrizione:"2026-11-27", conPercorso:true, incontro_sponsor:"2026-12-01" });
  nuovo(11, "Xenia Spostata", "R", "c4".repeat(16)); nuovo(12, "Yuri Sotto", id(10), "c5".repeat(16));
  const riga = n => ({ visto_da:"R", partner_id:id(n), mese:"2026-12", vpp:60, vpg:60, percentuale:null, linee:[], nascoste:false, dati_al:"2026-12-03T08:00:00.000Z" });
  DB.numeri = (DB.numeri || []).filter(x => !String(x.partner_id).startsWith("a1310000")).concat([riga(11), riga(12)]);
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, orologio:new Date("2026-12-04T10:00:00+01:00") }, "#chiave=" + chiave));
  await page.locator(".testata h1").waitFor(); await page.waitForTimeout(300);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  const esito = n => page.evaluate(pid => GROWUP_TEST.esitoPrimoOrdine(pid), id(n));
  const x = await esito(11), y = await esito(12);
  check(!x.ordine && y.ordine && y.ordine.vp === 60 && y.stato === "promozione",
    "131: il primo ordine di chi è sotto di me sì, di chi la mappa ha messo in un'altra linea no (" + JSON.stringify([x.ordine, y.stato]) + ")");
  const ds = await page.evaluate(() => GROWUP_TEST.daSeguireOggi(null));
  check(ds.some(r => r.nome === "Yuri Sotto" && r.tipo === "complimento") && !ds.some(r => r.nome === "Xenia Spostata"),
    "131: «Da seguire oggi»: il complimento per Yuri, niente per Xenia (" + JSON.stringify(ds.map(r => r.nome + ":" + r.motivo)) + ")");
  await page.click("button[data-act=vista-gruppo]"); await page.locator(".card.nuovi-partenza").waitFor();
  const li = nome => page.locator(".nuovi-partenza li", { hasText:nome });
  const tx = (await li("Xenia Spostata").innerText()), ty = (await li("Yuri Sotto").innerText());
  check(/Fase 2 di 4/.test(tx) && !/ordine|VP/i.test(tx) && await li("Xenia Spostata").locator(".barre-partenza i").count() === 4,
    "131: Xenia nei nuovi in partenza senza la fase del primo ordine (" + tx.replace(/\n/g, " ") + ")");
  check(/Fase 2 di 5/.test(ty) && await li("Yuri Sotto").locator(".barre-partenza i").count() === 5, "131: Yuri con le 5 fasi come sempre (" + ty.replace(/\n/g, " ") + ")");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "131: a 360 px niente scorrimento di lato");
  const card = page.locator(".card.nuovi-partenza"), ritagli = { light:[], dark:[] };
  await card.scrollIntoViewIfNeeded(); await page.waitForTimeout(80);
  for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
    ritagli[tema].push({ titolo:"I tuoi nuovi in partenza", png:await card.screenshot() }); }
  await page.emulateMedia({ colorScheme:"light" });
  check(!errori.length, "131: nessun errore nella pagina");
  await ctx.close();
  await tavola(S + "/e2e/131-altra-linea-light.png", ritagli.light); await tavola(S + "/e2e/131-altra-linea-dark.png", ritagli.dark, true);
  DB.partners = DB.partners.filter(p => !String(p.id).startsWith("a1310000"));
  DB.numeri = DB.numeri.filter(x => !String(x.partner_id).startsWith("a1310000"));
  delete DB.primi;
}

// 132. Niente più termine del giorno 5 (4 dicembre 2026, scelte di Stefano): Amway non cambia le mappe di un mese chiuso, quindi
//      nessun testo, scadenza o conto alla rovescia sul giorno 5. Il mese precedente resta aperto in qualsiasi giorno (le attività
//      della scheda partner si caricano dal 1° del mese prima), e la copia dei dati nel Profilo dice solo «Una volta al mese.».
{
  const ritagli = { light:[], dark:[] };
  for(const giorno of ["2026-12-03", "2026-12-10"]){
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, orologio:new Date(giorno + "T10:00:00+01:00") }, "#chiave=" + "a".repeat(32)));
    await page.getByText("Ciao Stefano e Alessia").waitFor(); await page.waitForTimeout(300);
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
    check(await page.evaluate(() => GROWUP_TEST.primaDataAperta()) === "2026-11-01", `132: il ${giorno} il mese precedente è aperto dal 1° novembre`);
    const testi = [];
    for(const vista of ["io", "mese", "gruppo", "obiettivo", "profilo"]){
      if(vista === "mese") await alMese(page); else await page.click(`button[data-act=vista-${vista}]`); await page.waitForTimeout(250);
      testi.push(await page.locator("#app").innerText());
    }
    const tutto = testi.join("\n");
    check(!/giorno 5|si chiude il 5|entro il 5|fino al 5|primi giorni del mese/i.test(tutto), `132: il ${giorno} nessun testo sul giorno 5`);
    const nota = (await page.locator(".copia-dati .nota").innerText()).replace(/\s+/g, " ").trim();
    check(/Una volta al mese\.$/.test(nota) && !/giorno 5|chiusura/.test(nota), `132: copia dei dati «Una volta al mese.» (${nota})`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), `132: il ${giorno} a 360 px niente scorrimento di lato`);
    if(giorno === "2026-12-03"){
      const box = page.locator(".copia-dati"); await box.scrollIntoViewIfNeeded();
      for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(80);
        ritagli[tema].push({ titolo:"3 dicembre · Profilo: copia dei dati", png:await box.screenshot() }); }
      await page.emulateMedia({ colorScheme:"light" });
    }
    check(!errori.length, `132: il ${giorno} nessun errore nella pagina`);
    await ctx.close();
  }
  await tavola(S + "/e2e/132-senza-termine-light.png", ritagli.light); await tavola(S + "/e2e/132-senza-termine-dark.png", ritagli.dark, true);
}

// 133. La mappa di un mese chiuso già presente non cambia niente (4 dicembre 2026, punto 3 di Stefano): il 10 dicembre la mappa
//      di novembre scaricata dopo la fine del mese si importa (va su novembre); importata di nuovo, l'app non chiama il database,
//      non cambia nessun dato e dice solo «Mappa di novembre già presente: nessuna novità». Senza termine del giorno 5.
{
  const id = n => "a1320000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const ora = "2026-12-01T08:00:00.000Z", orologio = new Date("2026-12-10T10:00:00+01:00");
  DB.partners.push({ id:id(1), nome:"Xavier Chiuso", sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:"9e".repeat(16), codice_invito:"MC13XX",
    codice_amway:"7913201", data_iscrizione:"2020-01-01", privacy_accettata_il:"2026-11-01T10:00:00.000Z", confermato_il:ora, partenza_confermata_il:ora,
    creato_il:"2026-11-01T10:00:00.000Z", ultimo_aggiornamento:ora, mappa_mese:"2026-12-01" },
    { id:id(2), nome:"Yuri Sotto", sponsor_id:id(1), stato:"gestito", codice_amway:"7913202", confermato_il:ora, creato_il:ora, mappa_mese:"2026-12-01" });
  mappa(id(1), 30, 80, { mese:"2026-12", dati_al:"2026-12-09T08:00:00.000Z" });
  mappa(id(1), 5, 50, { mese:"2026-11", dati_al:"2026-11-20T08:00:00.000Z" });   // la mappa di metà novembre
  const file = creaCsv("202611", [persona(1, "1111111", "7913201", "CHIUSO, XAVIER", "40,00"), persona(2, "7913201", "7913202", "SOTTO, YURI", "12,00")]);
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, orologio }, "#chiave=" + "9e".repeat(16)));
  await page.getByText("Ciao Xavier").waitFor(); await page.waitForTimeout(300);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  const conFile = async ms => { await page.click("button[data-act=vista-gruppo]"); await page.evaluate(([t, m]) => {
    const f = new File([t], "novembre.csv", { type:"text/csv", lastModified:m }), dt = new DataTransfer(); dt.items.add(f);
    const i = document.querySelector(".sheet #file-report") || document.querySelector("input.file-amway"); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles:true })); }, [file, ms]);
    await page.locator(".sheet h2", { hasNotText:"Importo la mappa" }).first().waitFor(); await page.waitForTimeout(400); };
  const dati = () => page.evaluate(() => { const d = window.__DBOUT || window.__DB;
    return JSON.stringify({ numeri:(d.numeri || []).filter(x => x.mese === "2026-11"), partners:d.partners, foto:d.fotografie || null, eventi:d.eventi || null }); });
  const novembre = () => page.evaluate(id => (window.__DBOUT || window.__DB).numeri.filter(x => x.partner_id === id && x.mese === "2026-11"), id(1));
  // la mappa di novembre scaricata il 10 dicembre: accettata, va su novembre
  await conFile(new Date("2026-12-10T09:00:00+01:00").getTime());
  let n = await novembre();
  check(n.length === 1 && Number(n[0].vpp) === 40 && n[0].dati_al.startsWith("2026-12-10"),
    "133: la mappa di novembre importata il 10 dicembre è accettata e va su novembre (" + JSON.stringify(n) + ")");
  check((await page.locator(".sheet h2").first().innerText()).trim() === "Numeri salvati", "133: il primo import salva i numeri di novembre");
  await page.click(".sheet [data-act=chiudi]");
  await page.locator(".toast").first().waitFor({ state:"detached" }).catch(() => {});
  // la stessa mappa importata di nuovo: nessuna chiamata al database, nessun dato cambiato, il messaggio semplice
  const prima = await dati();
  await page.evaluate(() => { (window.__DBOUT || window.__DB).ultimoImport = "nessuno"; });
  await conFile(new Date("2026-12-10T09:00:00+01:00").getTime());
  const titolo = (await page.locator(".sheet h2").first().innerText()).trim();
  check(titolo === "Mappa di novembre già presente: nessuna novità", "133: di nuovo: «Mappa di novembre già presente: nessuna novità» (" + titolo + ")");
  check(!(await page.locator(".sheet .avviso, .sheet .errore").count()), "133: nessun errore e nessun avviso nel foglio");
  check(!(await page.locator(".toast").count()), "133: niente toast: il messaggio è solo nel foglio");
  check(await page.evaluate(() => (window.__DBOUT || window.__DB).ultimoImport) === "nessuno", "133: l'app non chiama nemmeno il database");
  check(await dati() === prima, "133: nessun dato cambiato (numeri, persone, fotografia, avvisi)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "133: a 360 px niente scorrimento di lato");
  const ritagli = { light:[], dark:[] }, foglio = page.locator(".sheet .sheet-box").first();
  for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(120);
    ritagli[tema].push({ titolo:"Import di novembre ripetuto (10 dicembre)", png:await foglio.screenshot() }); }
  await page.emulateMedia({ colorScheme:"light" });
  await page.click(".sheet [data-act=chiudi]");
  // anche se il telefono non lo sa ancora (la mappa di chiusura di ottobre l'ha appena importata la upline), il database risponde
  // «già presente» e l'app dice lo stesso, senza cambiare niente
  await page.evaluate(id => { const d = window.__DBOUT || window.__DB;
    d.numeri.push({ visto_da:"R", partner_id:id, mese:"2026-10", vpp:7, vpg:70, percentuale:null, linee:[], nascoste:false, dati_al:"2026-11-02T08:00:00.000Z", importato_da:"R" }); }, id(1));
  const primaOtt = await page.evaluate(() => JSON.stringify((window.__DBOUT || window.__DB).numeri));
  await page.click("button[data-act=vista-gruppo]");
  await page.evaluate(t => { const f = new File([t], "ottobre.csv", { type:"text/csv", lastModified:new Date("2026-12-10T09:00:00+01:00").getTime() }), dt = new DataTransfer(); dt.items.add(f);
    const i = document.querySelector(".sheet #file-report") || document.querySelector("input.file-amway"); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles:true })); },
    file.replace('"Mese di competenza","202611"', '"Mese di competenza","202610"'));
  await page.locator(".sheet h2", { hasNotText:"Importo la mappa" }).first().waitFor(); await page.waitForTimeout(400);
  check((await page.locator(".sheet h2").first().innerText()).trim() === "Mappa di ottobre già presente: nessuna novità"
    && await page.evaluate(() => JSON.stringify((window.__DBOUT || window.__DB).numeri)) === primaOtt,
    "133: con i dati del telefono vecchi risponde il database: «Mappa di ottobre già presente», nessun dato cambiato");
  check(!errori.length, "133: nessun errore nella pagina");
  await ctx.close();
  await tavola(S + "/e2e/133-mappa-gia-presente-light.png", ritagli.light); await tavola(S + "/e2e/133-mappa-gia-presente-dark.png", ritagli.dark, true);
  DB.partners = DB.partners.filter(p => !String(p.id).startsWith("a1320000"));
  DB.numeri = (DB.numeri || []).filter(x => !String(x.partner_id).startsWith("a1320000"));
}

// 135. Punto 5 di Stefano (4 dicembre 2026), tutti i casi insieme, il 10 dicembre 2026:
//      - la mappa di novembre importata il 10 dicembre è accettata e va su novembre;
//      - la stessa mappa importata di nuovo non cambia niente e non ripete nessun avviso;
//      - mese chiuso senza mappa di chiusura: il promemoria lo vede solo l'admin; con la mappa di chiusura sparisce;
//      - un partner non admin non vede mai il promemoria, con o senza mappa di chiusura.
{
  const id = n => "a1340000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const orologio = new Date("2026-12-10T10:00:00+01:00"), ora = "2026-09-01T08:00:00.000Z";
  const testoProm = "! Manca la mappa di chiusura di novembre: importala quando puoi";
  const ritagli = { light:[], dark:[] };
  const foto = async (loc, titolo) => { await loc.scrollIntoViewIfNeeded();
    for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(100); ritagli[tema].push({ titolo, png:await loc.screenshot() }); }
    await page.emulateMedia({ colorScheme:"light" }); };
  const fotoPagina = async titolo => { await page.evaluate(() => window.scrollTo(0, 0));
    for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(100);
      ritagli[tema].push({ titolo, png:await page.screenshot({ clip:{ x:0, y:0, width:360, height:560 } }) }); }
    await page.emulateMedia({ colorScheme:"light" }); };
  const prom = () => page.locator(".promemoria-chiusura");
  const conFile = async (nome, testo) => { await page.click("button[data-act=vista-gruppo]"); await page.evaluate(([n, t, ms]) => {
    const f = new File([t], n, { type:"text/csv", lastModified:ms }), dt = new DataTransfer(); dt.items.add(f);
    const i = document.querySelector(".sheet #file-report") || document.querySelector("input.file-amway"); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles:true })); },
    [nome, testo, new Date("2026-12-10T09:00:00+01:00").getTime()]);
    await page.locator(".sheet h2", { hasNotText:"Importo la mappa" }).first().waitFor(); await page.waitForTimeout(400); };
  const salvaRighe = DB.numeri; const salvaPartners = DB.partners;
  // un admin (solo per questo test, con un gruppo tutto suo): di novembre c'è solo una mappa di metà mese
  const AD = id(2);
  DB.partners = DB.partners.concat([{ id:AD, nome:"Zeno Admin", sponsor_id:"R", invitato_da:"R", stato:"attivo", is_admin:true, chiave:"9d".repeat(16), codice_invito:"MC13ZZ",
    codice_amway:"7913402", data_iscrizione:"2015-01-01", privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora,
    creato_il:ora, ultimo_aggiornamento:"2026-12-09T08:00:00.000Z", primo_import_il:ora, mappa_mese:"2026-12-01" }]);
  mappa(AD, 30, 300, { mese:"2026-12", dati_al:"2026-12-09T08:00:00.000Z", importato_da:AD });
  mappa(AD, 50, 500, { mese:"2026-11", dati_al:"2026-11-20T08:00:00.000Z", importato_da:AD });
  // un partner non admin, in attività da anni (vede tutta l'app), senza la mappa di chiusura di novembre
  DB.partners = DB.partners.concat([{ id:id(1), nome:"Walter Senza", sponsor_id:"R", invitato_da:"R", stato:"attivo", chiave:"9f".repeat(16), codice_invito:"MC13WW",
    codice_amway:"7913401", data_iscrizione:"2015-01-01", privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora,
    creato_il:ora, ultimo_aggiornamento:"2026-12-09T08:00:00.000Z", primo_import_il:ora, mappa_mese:"2026-12-01" }]);
  mappa(id(1), 30, 80, { mese:"2026-12", dati_al:"2026-12-09T08:00:00.000Z" });
  mappa(id(1), 25, 70, { mese:"2026-11", dati_al:"2026-11-20T08:00:00.000Z" });

  // 1. l'admin, il 10 dicembre: novembre è chiuso e la sua mappa di chiusura manca → il promemoria, in ambra, senza date
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, orologio }, "#chiave=" + "9d".repeat(16)));
  await page.getByText("Ciao Zeno").waitFor(); await page.waitForTimeout(300);
  if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
  await alMese(page); const t1 = (await prom().locator("span").first().innerText()).replace(/\s+/g, " ").trim();
  check(t1 === testoProm, "135: admin, novembre senza mappa di chiusura: «" + testoProm + "» (" + t1 + ")");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= 360), "135: a 360 px niente scorrimento di lato");
  await foto(prom().first(), "10 dicembre · solo admin: manca la mappa di chiusura");
  // 2. la mappa di novembre scaricata il 10 dicembre: accettata, va su novembre, il promemoria sparisce
  const file = creaCsv("202611", [persona(1, "1111111", "7913402", "ADMIN, ZENO", "60,00")]);
  await conFile("novembre.csv", file);
  const h2primo = (await page.locator(".sheet h2").first().innerText()).trim();
  const nov = await page.evaluate(ad => (window.__DBOUT || window.__DB).numeri.filter(x => x.partner_id === ad && x.mese === "2026-11"), AD);
  check(nov.length === 1 && Number(nov[0].vpp) === 60 && nov[0].dati_al.startsWith("2026-12-10"),
    "135: la mappa di novembre importata il 10 dicembre è accettata e va su novembre (" + h2primo + " · " + JSON.stringify(nov) + ")");
  check(!(await page.evaluate(ad => (window.__DBOUT || window.__DB).numeri.some(x => x.partner_id === ad && x.mese === "2026-12" && Number(x.vpp) === 60), AD)),
    "135: dicembre non cambia");
  while(await page.locator(".sheet").count()){ await page.click(".sheet [data-act=chiudi]"); await page.waitForTimeout(250); }
  await page.locator(".toast").first().waitFor({ state:"detached" }).catch(() => {});
  await page.click("button[data-act=vista-io]"); await alMese(page); await page.waitForTimeout(250);
  check(!(await prom().count()), "135: con la mappa di chiusura di novembre il promemoria sparisce");
  await fotoPagina("10 dicembre · admin, mappa di chiusura importata: niente promemoria");
  // 3. la stessa mappa di nuovo: nessuna chiamata al database, nessun dato cambiato, nessun avviso ripetuto
  const stato = () => page.evaluate(() => { const d = window.__DBOUT || window.__DB;
    return JSON.stringify({ numeri:d.numeri, partners:d.partners, eventi:d.eventi || null, locale:Object.keys(localStorage).sort().map(k => k + "=" + localStorage.getItem(k)) }); });
  const prima = await stato();
  await page.evaluate(() => { (window.__DBOUT || window.__DB).ultimoImport = "nessuno"; });
  await conFile("novembre.csv", file);
  const h2 = (await page.locator(".sheet h2").first().innerText()).trim();
  check(h2 === "Mappa di novembre già presente: nessuna novità", "135: di nuovo: «Mappa di novembre già presente: nessuna novità» (" + h2 + ")");
  check(await page.locator(".sheet").count() === 1 && !(await page.locator(".sheet .avviso, .sheet .errore, .toast, .festa, .festa-l").count()),
    "135: un solo foglio, nessun avviso, nessun toast, nessuna festa");
  check(!/al suo posto|complimenti|nuov[oi] nel gruppo/i.test(await page.locator("body").innerText()), "135: nessun «al suo posto», complimento o nuovo ingresso");
  check(await page.evaluate(() => (window.__DBOUT || window.__DB).ultimoImport) === "nessuno" && await stato() === prima,
    "135: nessuna chiamata al database e nessun dato cambiato (numeri, persone, avvisi, memoria del telefono)");
  await foto(page.locator(".sheet .sheet-box").first(), "10 dicembre · la stessa mappa di nuovo");
  await page.click(".sheet [data-act=chiudi]");
  await page.click("button[data-act=vista-io]"); await alMese(page); await page.waitForTimeout(250);
  check(!(await prom().count()), "135: dopo il secondo import il promemoria resta sparito");
  check(!errori.length, "135: admin, nessun errore nella pagina");
  await ctx.close();

  // 4. un partner non admin: senza mappa di chiusura di novembre, in nessuna pagina, nessun promemoria
  for(const conChiusura of [false, true]){
    if(conChiusura) DB.numeri.find(x => x.partner_id === id(1) && x.mese === "2026-11").dati_al = "2026-12-02T08:00:00.000Z";
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, orologio }, "#chiave=" + "9f".repeat(16)));
    await page.getByText("Ciao Walter").waitFor(); await page.waitForTimeout(300);
    if(await page.locator(".sheet").count()) await page.click(".sheet [data-act=chiudi]");
    const quando = conChiusura ? "con la mappa di chiusura" : "senza la mappa di chiusura";
    check(await page.evaluate(() => !GROWUP_TEST.versioneSemplice()), "135: il partner vede tutta l'app (non è nella versione semplificata)");
    check(await page.evaluate(() => GROWUP_TEST.vPromemoriaChiusura()) === "", `135: non admin, ${quando}: nessun promemoria`);
    const testi = [];
    for(const vista of ["io", "mese", "gruppo", "obiettivo", "profilo"]){
      if(vista === "mese") await alMese(page); else await page.click(`button[data-act=vista-${vista}]`); await page.waitForTimeout(250);
      testi.push(await page.locator("#app").innerText());
    }
    check(!(await page.locator(".promemoria-chiusura, .promemoria-import").count()) && !/mappa di chiusura|L'ultimo report è del|importala quando puoi/i.test(testi.join("\n")),
      `135: non admin, ${quando}: nessun promemoria dell'import in nessuna pagina`);
    if(!conChiusura){ await page.click("button[data-act=vista-io]"); await page.waitForTimeout(250);
      await fotoPagina("10 dicembre · partner non admin, senza mappa di chiusura: nessun promemoria"); }
    check(!errori.length, `135: non admin ${quando}, nessun errore nella pagina`);
    await ctx.close();
  }
  await tavola(S + "/e2e/135-punto5-light.png", ritagli.light); await tavola(S + "/e2e/135-punto5-dark.png", ritagli.dark, true);
  DB.numeri = salvaRighe; DB.partners = salvaPartners;
}

// 136. L'appuntamento in cima a Io (4 dicembre 2026, scelte di Stefano). Un appuntamento di oggi con l'ora, della Lista o dei
//      Clienti, sale in cima quando parte il suo promemoria (l'anticipo scelto, tra 30 minuti e 2 ore; «Il giorno prima» e
//      «Nessun avviso» valgono 30): «Tra 10 minuti · Alle 10 chiama Anna · Per sapere come va con …», Fatto e Più tardi.
//      Poi «Adesso», poi «Era alle 10 · Chiama Anna», in cima finché non si tocca Fatto o Più tardi; uno in arrivo gli passa
//      davanti. Prima del promemoria una riga grigia («Alle 18 chiama Anna») sopra «La prossima cosa», che resta quella di
//      sempre. Mai la stessa persona due volte. Con il Seguimi in cima a «Da fare oggi»; per chi inizia nella sua card.
//      Senza modalità «senti», senza motivo nessuna riga. Il telefono è al 4 dicembre 2026.
{
  const id = n => "a1360000-0000-4000-8000-0000000000" + String(n).padStart(2, "0");
  const ora = "2025-01-01T10:00:00.000Z", ritagli = { light:[], dark:[] };
  const AV = id(1), SG = id(2), NU = id(3);
  const partner = (pid, nome, chiave, extra) => Object.assign({ id:pid, nome, sponsor_id:"R", stato:"attivo", chiave, codice_invito:"AC" + pid.slice(-2) + "XX",
    codice_amway:"79360" + pid.slice(-2), privacy_accettata_il:ora, confermato_il:ora, partenza_confermata_il:ora, creato_il:ora, data_iscrizione:"2024-01-10" }, extra || {});
  const salvaPartners = DB.partners, salvaPersone = DB.persone, salvaSeguimi = DB.seguimi, salvaGiorni = DB.seguimiGiorni, salvaOrdini = DB.ordini, salvaRighe = DB.righe;
  DB.partners = DB.partners.concat([partner(AV, "Paolo Prova", "f1".repeat(16)), partner(SG, "Sara Seguimi", "f2".repeat(16)),
    partner(NU, "Nadia Nuova", "f3".repeat(16), { data_iscrizione:"2026-12-01", privacy_accettata_il:"2026-12-02T10:00:00.000Z", creato_il:"2026-12-02T10:00:00.000Z", conPercorso:true })]);
  DB.seguimi = (DB.seguimi || []).concat([{ partner_id:AV, attivo:false, condividi:false }, { partner_id:SG, attivo:true, condividi:true }, { partner_id:NU, attivo:false, condividi:false }]);
  const P = (pid, prop, nome, extra) => Object.assign({ id:pid, proprietario:prop, nome, fase:"lista", esito:null, creato_il:"2026-11-01T10:00:00Z", prossima_data:null,
    prossima_ora:null, prossima_nota:null, prossima_per:null, prossima_come:null, prossima_avviso:null }, extra || {});
  /* per ogni partner: Anna (cliente, ha provato un prodotto nuovo) e Marco (Lista, da sentire oggi senza ora) */
  const persone = (prop, n, anna, extra) => [P(id(n), prop, "Anna Bianchi", Object.assign({ esito:"cliente", fase:"cliente", prossima_data:"2026-12-04",
      prossima_per:"come_trovato", prossima_come:"telefono" }, anna)), P(id(n + 1), prop, "Marco Rossi", { fase:"contattato", prossima_data:"2026-12-04", prossima_per:"contatto" })]
    .concat(extra || []);
  const ordine = (prop, pid, n) => { DB.ordini = (DB.ordini || []).concat([{ id:"o136-" + n, proprietario:prop, persona_id:pid, data:"2026-11-25", modo:"sito", creato_il:"2026-11-25T10:00:00Z" }]);
    DB.righe = (DB.righe || []).concat([{ id:"r136-" + n, proprietario:prop, ordine_id:"o136-" + n, codice:"900002", nome:"Shampoo Prova", quantita:1, prezzo:12.4 }]); };
  const caso = async (prop, chiave, quando, lista, testo) => {
    DB.persone = (salvaPersone || []).filter(x => ![AV, SG, NU].includes(x.proprietario)).concat(lista);
    DB.seguimiGiorni = (salvaGiorni || []).filter(x => ![AV, SG, NU].includes(x.partner_id));
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, orologio:new Date(`2026-12-04T${quando}:00+01:00`) }, "#chiave=" + chiave));
    await page.locator(".testata h1").waitFor(); await page.waitForTimeout(400);
    while(await page.locator(".sheet").count()){ await page.click(".sheet [data-act=chiudi]").catch(() => {}); await page.waitForTimeout(200); }
    await page.locator(testo).first().waitFor();
  };
  const testoDi = async sel => (await page.locator(sel).first().textContent()).replace(/\s+/g, " ").trim();   // il testo scritto (le maiuscole le fa lo stile)
  const quante = async (sel, nome) => (await page.locator(sel).first().innerText()).split(nome).length - 1;
  const foto = async titolo => { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150);
    for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(120);
      ritagli[tema].push({ titolo, png:await page.screenshot({ clip:{ x:0, y:0, width:360, height:640 } }) }); }
    await page.emulateMedia({ colorScheme:"light" }); };
  const fuori360 = () => page.evaluate(() => [...document.querySelectorAll(".appuntamento-cima *, .riga-appuntamento, .riga-appuntamento *")]
    .filter(e => e.getBoundingClientRect().right > 360.5).length);
  ordine(AV, id(10), 1); ordine(SG, id(20), 2); ordine(NU, id(30), 3);
  const CARD = "#app .lista-oggi";   // (5 dicembre 2026, punto 5) la lista unica: l'appuntamento in cima, poi le righe (la prima prende il posto di «La prossima cosa»)
  const primaRiga = async () => testoDi(`${CARD} .oggi-riga`);

  // --- le regole del testo e dell'anticipo, una per una
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 }, orologio:new Date("2026-12-04T09:00:00+01:00") }, "#chiave=" + "f1".repeat(16)));
  await page.locator(".testata h1").waitFor();
  const t = await page.evaluate(() => { const T = GROWUP_TEST, p = x => Object.assign({ nome:"Anna Bianchi", prossima_ora:"10:00:00" }, x);
    return { a30:T.anticipoCima(p({})), a0:T.anticipoCima(p({ prossima_avviso:0 })), a60:T.anticipoCima(p({ prossima_avviso:60 })),
      a120:T.anticipoCima(p({ prossima_avviso:120 })), a180:T.anticipoCima(p({ prossima_avviso:180 })), giorno:T.anticipoCima(p({ prossima_avviso:1440 })),
      nessuno:T.anticipoCima(p({ prossima_avviso:-1 })), ore:[T.alleOra("10:00:00"), T.alleOra("18:30"), T.alleOra("01:00"), T.alleOra("09:05")],
      verbi:[T.azioneAppuntamento(p({ prossima_come:"telefono" })), T.azioneAppuntamento(p({ prossima_come:"whatsapp" })),
        T.azioneAppuntamento(p({ nome:"Luca Verdi", prossima_come:"whatsapp" })), T.azioneAppuntamento(p({ prossima_come:"persona" })),
        T.azioneAppuntamento(p({ prossima_per:"contatto_persona" })), T.azioneAppuntamento(p({}))],
      quando:[T.quandoCima({ stato:"arrivo", tra:10, p:p({}) }), T.quandoCima({ stato:"arrivo", tra:90, p:p({}) }), T.quandoCima({ stato:"arrivo", tra:60, p:p({}) }),
        T.quandoCima({ stato:"arrivo", tra:1, p:p({}) }), T.quandoCima({ stato:"adesso", tra:0, p:p({}) }), T.quandoCima({ stato:"passato", tra:-40, p:p({}) })] }; });
  check(t.a30 === 30 && t.a0 === 30 && t.a60 === 60 && t.a120 === 120 && t.a180 === 120 && t.giorno === 30 && t.nessuno === 30,
    "136: in cima con l'anticipo del promemoria, tra 30 minuti e 2 ore; il giorno prima e nessun avviso: 30 (" + JSON.stringify(t) + ")");
  check(t.ore.join("|") === "Alle 10|Alle 18:30|All'1|Alle 9:05", "136: «Alle 10», «Alle 18:30», «All'1», «Alle 9:05» (" + t.ore.join("|") + ")");
  check(t.verbi.join("|") === "chiama Anna|scrivi ad Anna|scrivi a Luca|vedi Anna|vedi Anna|senti Anna", "136: il verbo dal Come, senza «senti» (" + t.verbi.join("|") + ")");
  check(t.quando.join("|") === "Tra 10 minuti|Tra 1 ora e 30 minuti|Tra 1 ora|Tra 1 minuto|Adesso|Era alle 10", "136: «Tra…», «Adesso», «Era alle 10» (" + t.quando.join("|") + ")");
  await ctx.close();

  // --- 1. alle 9, Anna alle 18: la riga grigia sopra «La prossima cosa» (Marco); Anna non si ripete
  await caso(AV, "f1".repeat(16), "09:00", persone(AV, 10, { prossima_ora:"18:00:00" }), CARD);
  check(await testoDi(`${CARD} .riga-appuntamento .grow`) === "Alle 18 chiama Anna", "136: alle 9 la riga grigia «Alle 18 chiama Anna» (" + await testoDi(`${CARD} .riga-appuntamento .grow`) + ")");
  check(!(await page.locator(".appuntamento-cima").count()), "136: alle 9 nessun appuntamento in cima");
  check((await primaRiga()).startsWith("Marco Rossi Lista"), "136: alle 9 la prima riga resta Marco (" + await primaRiga() + ")");
  check(await page.evaluate(c => { const card = document.querySelector(c), r = card.querySelector(".riga-appuntamento"), pc = card.querySelector(".oggi-righe");
    return !!(r.compareDocumentPosition(pc) & Node.DOCUMENT_POSITION_FOLLOWING); }, CARD), "136: la riga grigia sta sopra le righe");
  check(await quante(CARD, "Anna") === 1 && await quante(CARD, "Marco") === 1, "136: alle 9 Anna e Marco una volta sola");
  check(await fuori360() === 0, "136: la riga grigia sta nei 360 px");
  await foto("9:00 · appuntamento alle 18: la riga grigia e la lista");
  await page.click(`${CARD} .riga-appuntamento .grow`); await page.waitForTimeout(250);
  check((await page.locator(".testata h1").innerText()) === "I miei clienti" && (await page.locator("#app").innerText()).includes("Anna Bianchi"), "136: la riga grigia apre la scheda di Anna");
  check(!errori.length, "136: alle 9 nessun errore"); await ctx.close();

  // --- 2. alle 9:50, Anna alle 10: in cima, prima di tutto
  await caso(AV, "f1".repeat(16), "09:50", persone(AV, 10, { prossima_ora:"10:00:00" }), CARD);
  const cima = `${CARD} .appuntamento-cima`;
  check(await testoDi(cima) === "Tra 10 minuti × Alle 10 chiama Anna Cliente Per sapere come va con Shampoo Prova Fatto Più tardi",
    "136: alle 9:50 in cima «Tra 10 minuti · Alle 10 chiama Anna · Per sapere come va con Shampoo Prova» (" + await testoDi(cima) + ")");
  check(await page.evaluate(c => { const card = document.querySelector(c); return card.querySelector(".appuntamento-cima") === card.firstElementChild
    && !card.innerText.toLowerCase().includes("la prossima cosa"); }, CARD), "136: l'appuntamento è la prima cosa della lista");
  check(await quante(CARD, "Anna") === 1 && await quante(CARD, "Marco") === 1, "136: alle 9:50 Anna una volta sola, Marco sotto");
  check(!/si è trovat/i.test(await testoDi(cima)), "136: il motivo è neutro");
  check(await fuori360() === 0, "136: il blocco in cima sta nei 360 px");
  await foto("9:50 · appuntamento alle 10, in cima");
  // passano 10 minuti: «Adesso»
  await page.clock.fastForward("10:00"); await page.waitForTimeout(300);
  check((await testoDi(cima)).startsWith("Adesso × Alle 10 chiama Anna"), "136: alle 10 «Adesso», senza toccare niente (" + await testoDi(cima) + ")");
  // Fatto → «Com'è andata?» → Fatto: in cima torna Marco, Anna non c'è più
  await page.click(`${cima} button[data-act=agenda-fatto]`);
  check((await page.locator(".sheet h2").innerText()).includes("Com'è andata con Anna?"), "136: Fatto chiede com'è andata, come sempre");
  await page.click(".sheet button[data-r=come_trovato]"); await page.locator(".sheet").waitFor({ state:"detached" }); await page.waitForTimeout(300);
  check(!(await page.locator(".appuntamento-cima, .riga-appuntamento").count()), "136: dopo Fatto niente appuntamento in cima né riga grigia");
  check((await primaRiga()).startsWith("Marco Rossi Lista"), "136: dopo Fatto la prima riga è Marco (" + await primaRiga() + ")");
  check(await quante(CARD, "Anna") === 0 && await quante(CARD, "Marco") === 1, "136: dopo Fatto Anna non c'è più, Marco una volta");
  await page.locator(".toast").first().waitFor({ state:"detached" }).catch(() => {});
  await foto("Dopo «Fatto»: la prima riga è Marco");
  check(!errori.length, "136: Fatto, nessun errore"); await ctx.close();

  // --- 3. alle 9:50 «Più tardi»: il foglio con l'ora vuota; alle 15:30 → riga grigia, Marco in cima
  await caso(AV, "f1".repeat(16), "09:50", persone(AV, 10, { prossima_ora:"10:00:00" }), CARD);
  await page.click(`${cima} button[data-act=agenda]`);
  await page.locator(".sheet h2", { hasText:"In agenda" }).waitFor();
  check(await page.locator(".sheet input[name=ora]").inputValue() === "", "136: Più tardi: l'ora è vuota, da scegliere");
  check(await page.locator(".sheet input[name=quando][value='2026-12-04']").isChecked() && await page.locator(".sheet input[name=come][value=telefono]").isChecked(),
    "136: Più tardi: restano oggi e il telefono");
  await page.fill(".sheet input[name=ora]", "15:30");
  await page.click(".sheet form[data-form=agenda] button.primary"); await page.locator(".sheet").waitFor({ state:"detached" }); await page.waitForTimeout(300);
  check(await testoDi(`${CARD} .riga-appuntamento .grow`) === "Alle 15:30 chiama Anna", "136: dopo Più tardi la riga grigia «Alle 15:30 chiama Anna» (" + await testoDi(`${CARD} .riga-appuntamento .grow`) + ")");
  check((await primaRiga()).includes("Marco Rossi") && !(await page.locator(".appuntamento-cima").count()), "136: dopo Più tardi nessuno in cima, la prima riga è Marco");
  check(await quante(CARD, "Anna") === 1, "136: dopo Più tardi Anna una volta sola");
  await page.locator(".toast").first().waitFor({ state:"detached" }).catch(() => {});
  await foto("Dopo «Più tardi» (alle 15:30)");
  check(!errori.length, "136: Più tardi, nessun errore"); await ctx.close();

  // --- 4. alle 10:40: «Era alle 10 · Chiama Anna» resta in cima; Luca (alle 11, nel suo promemoria) gli passa davanti
  await caso(AV, "f1".repeat(16), "10:40", persone(AV, 10, { prossima_ora:"10:00:00" }), CARD);
  check((await testoDi(cima)).startsWith("Era alle 10 × Chiama Anna Cliente Per sapere come va con Shampoo Prova"), "136: alle 10:40 «Era alle 10 · Chiama Anna» in cima (" + await testoDi(cima) + ")");
  await foto("10:40 · l'ora è passata: resta in cima");
  await ctx.close();
  await caso(AV, "f1".repeat(16), "10:40", persone(AV, 10, { prossima_ora:"10:00:00" },
    [P(id(15), AV, "Luca Verdi", { fase:"invitato", prossima_data:"2026-12-04", prossima_ora:"11:00:00", prossima_per:"piano", prossima_come:"whatsapp" })]), CARD);
  check((await testoDi(cima)).startsWith("Tra 20 minuti × Alle 11 scrivi a Luca Lista Per il piano"), "136: alle 10:40 Luca (alle 11) passa davanti ad Anna (" + await testoDi(cima) + ")");
  check(await quante(CARD, "Anna") === 1 && await quante(CARD, "Luca") === 1, "136: Anna resta sotto, una volta sola");
  await ctx.close();

  // --- 5. senza modalità e senza motivo: «Alle 10 senti Anna», nessuna riga del motivo; Nessun avviso: in cima 30 minuti prima
  await caso(AV, "f1".repeat(16), "09:29", persone(AV, 10, { prossima_ora:"10:00:00", prossima_come:null, prossima_per:"altro", prossima_avviso:-1 }), CARD);
  check(!(await page.locator(".appuntamento-cima").count()) && (await testoDi(`${CARD} .riga-appuntamento .grow`)) === "Alle 10 senti Anna", "136: nessun avviso: alle 9:29 ancora la riga grigia");
  await ctx.close();
  await caso(AV, "f1".repeat(16), "09:30", persone(AV, 10, { prossima_ora:"10:00:00", prossima_come:null, prossima_per:"altro", prossima_avviso:-1 }), CARD);
  check(await testoDi(cima) === "Tra 30 minuti × Alle 10 senti Anna Cliente Fatto Più tardi" && !(await page.locator(".motivo-cima").count()),
    "136: senza modalità «senti», senza motivo nessuna riga; alle 9:30 in cima (" + await testoDi(cima) + ")");
  await ctx.close();
  // promemoria 2 ore prima: alle 8:00 in cima; il giorno prima: come 30 minuti
  await caso(AV, "f1".repeat(16), "08:00", persone(AV, 10, { prossima_ora:"10:00:00", prossima_avviso:120 }), CARD);
  check((await testoDi(cima)).startsWith("Tra 2 ore × Alle 10 chiama Anna"), "136: promemoria di 2 ore: alle 8 in cima (" + await testoDi(cima) + ")");
  await ctx.close();
  await caso(AV, "f1".repeat(16), "08:00", persone(AV, 10, { prossima_ora:"10:00:00", prossima_avviso:1440 }), CARD);
  check(!(await page.locator(".appuntamento-cima").count()) && await page.locator(`${CARD} .riga-appuntamento .grow`).count() === 1, "136: promemoria il giorno prima: alle 8 solo la riga grigia");
  await ctx.close();

  // --- 6. Seguimi acceso: tutto in cima a «Da fare oggi», nessun riquadro in più, nessuna persona due volte
  const DF = "#app .lista-oggi";   // punto 5: le azioni del Seguimi nella stessa lista
  const lia = P(id(25), SG, "Lia Lista", { creato_il:"2026-10-01T10:00:00Z", prossima_data:"2026-12-04", prossima_per:"contatto" });
  await caso(SG, "f2".repeat(16), "09:50", persone(SG, 20, { prossima_ora:"10:00:00" }, [lia]), DF);
  check(await page.locator("#app .appuntamento-cima").count() === 1, "136: Seguimi: un solo blocco in cima");
  check(await page.evaluate(df => !!document.querySelector(df + " > .appuntamento-cima"), DF), "136: Seguimi: l'appuntamento sta dentro la lista di oggi");
  check((await testoDi(`${DF} .appuntamento-cima`)).startsWith("Tra 10 minuti × Alle 10 chiama Anna Cliente Per sapere come va con Shampoo Prova"), "136: Seguimi: «Alle 10 chiama Anna» in cima");
  check(await quante(DF, "Anna") === 1 && await quante(DF, "Lia Lista") === 1 && await quante(DF, "Marco") === 1, "136: Seguimi: Anna, Lia e Marco una volta sola (Lia non è anche follow-up)");
  check(await page.locator("#app .card.oggi-lista").count() === 1 && !(await page.locator("#app .card.da-fare-oggi").count()), "136: Seguimi: una lista sola, niente di ripetuto");
  await foto("Seguimi acceso · 9:50: in cima alla lista di oggi");
  await ctx.close();
  // Seguimi, Anna con il solo appuntamento (senza ordine) e senza ora: non sparisce più, è tra «Anche da sentire»
  await caso(SG, "f2".repeat(16), "09:00", persone(SG, 40, {}), DF);
  await tutteOggi(page);
  check(await page.locator(`${DF} .oggi-riga`, { hasText:"Anna Bianchi" }).count() === 1, "136: Seguimi: un cliente con il solo appuntamento è tra le righe di oggi (" + await testoDi(DF) + ")");
  await ctx.close();
  await caso(SG, "f2".repeat(16), "09:00", persone(SG, 20, { prossima_ora:"18:00:00" }), DF);
  check(await testoDi(`${DF} .riga-appuntamento .grow`) === "Alle 18 chiama Anna" && await quante(DF, "Anna") === 1, "136: Seguimi alle 9: la riga grigia nella lista di oggi, Anna una volta");
  await ctx.close();

  // --- 7. chi inizia (versione semplificata): nella card «La prossima cosa»; il passo del percorso aspetta
  const OL = "#app .card.oggi-lista";
  await caso(NU, "f3".repeat(16), "09:00", persone(NU, 30, { prossima_ora:"18:00:00" }), OL);
  check(await page.evaluate(() => GROWUP_TEST.versioneSemplice()), "136: Nadia è nella versione semplificata");
  check(await testoDi(`${OL} .riga-appuntamento .grow`) === "Alle 18 chiama Anna" && (await testoDi(OL)).includes("dal tuo percorso"), "136: chi inizia alle 9: la riga grigia sopra il passo del percorso");
  check(await quante(OL, "Anna") === 1, "136: chi inizia alle 9: Anna una volta");
  await foto("Chi inizia · 9:00: riga grigia e passo del percorso");
  await ctx.close();
  await caso(NU, "f3".repeat(16), "09:50", persone(NU, 30, { prossima_ora:"10:00:00" }), OL);
  check((await testoDi(`${OL} .appuntamento-cima`)).startsWith("Tra 10 minuti × Alle 10 chiama Anna") && !(await testoDi(OL)).includes("dal tuo percorso")
    && (await testoDi("#app .card.percorso-partenza")).includes("Fissa"), "136: chi inizia alle 9:50: l'appuntamento in cima, il passo resta nella card del percorso");
  check(await quante(OL, "Anna") === 1 && await page.locator("#app .card.oggi-lista").count() === 1, "136: chi inizia: nessuna card in più, Anna una volta");
  await foto("Chi inizia · 9:50: l'appuntamento in cima");
  check(!errori.length, "136: nessun errore nella pagina");
  await ctx.close();

  // --- 8. sicurezza: un nome, una nota e un prodotto con codice HTML restano testo (in cima e nella riga grigia)
  const xss = "<img src=x onerror=window.__xss136=1>";
  DB.righe = DB.righe.map(r => r.id === "r136-1" ? Object.assign({}, r, { nome:xss }) : r);
  await caso(AV, "f1".repeat(16), "09:50", persone(AV, 10, { nome:"Anna " + xss, prossima_ora:"10:00:00", prossima_nota:"<b>nota</b>" + xss },
    [P(id(16), AV, "Ugo " + xss, { fase:"invitato", prossima_data:"2026-12-04", prossima_ora:"18:00:00", prossima_per:"piano" })]), CARD);
  await page.waitForTimeout(300);
  check(await page.evaluate(() => !window.__xss136 && !document.querySelector(".appuntamento-cima img, .riga-appuntamento img, .appuntamento-cima b")),
    "136: nome, nota e prodotto con codice HTML non diventano codice");
  check((await testoDi(cima)).includes("<b>nota</b>") && (await testoDi(cima)).includes(xss), "136: il codice HTML si vede come testo");
  await ctx.close();
  DB.righe = DB.righe.map(r => r.id === "r136-1" ? Object.assign({}, r, { nome:"Shampoo Prova" }) : r);

  await tavola(S + "/e2e/136-appuntamento-cima-light.png", ritagli.light); await tavola(S + "/e2e/136-appuntamento-cima-dark.png", ritagli.dark, true);
  DB.partners = salvaPartners; DB.persone = salvaPersone; DB.seguimi = salvaSeguimi; DB.seguimiGiorni = salvaGiorni; DB.ordini = salvaOrdini; DB.righe = salvaRighe;
}

// 137. Scheda Oggi semplice, punto 1 (5 dicembre 2026): il primo ingresso di chi è già in attività. Benvenuto senza «per
//      partire bene»; passo 2 «Dove vuoi arrivare?» e «Entra in Growup» (chi dichiara «Inizio» resta su «Inizia il mio
//      percorso»); niente avviso a comparsa. Un solo «Per iniziare» (link, mappa, strategia), niente «Primi passi». Le domande di
//      una volta sola una al giorno, in ordine (notifiche, condivisione del Seguimi, obiettivi «Sì, confermo»), mai insieme a
//      «Per iniziare»; prima il link. Dal 15% formazione e chiamata con lo sponsor spente, si riaccendono dal Profilo.
{
  const ritagli = { light:[], dark:[] }, salvaPartners = DB.partners.slice(), salvaSeguimi = DB.seguimi, salvaGuida = DB.guidaObiettivi;
  const foto = async titolo => { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150);
    for(const tema of ["light", "dark"]){ await page.emulateMedia({ colorScheme:tema }); await page.waitForTimeout(120);
      ritagli[tema].push({ titolo, png:await page.screenshot({ clip:{ x:0, y:0, width:360, height:640 } }) }); }
    await page.emulateMedia({ colorScheme:"light" }); };
  const pushFinto = () => page.evaluate(() => { window.GROWUP_PUSH = { perm:"default", sub:null, permesso(){ return this.perm; },
    async chiedi(){ this.perm = "granted"; return "granted"; },
    pushManager:{ getSubscription:async () => window.GROWUP_PUSH.sub, subscribe:async () => (window.GROWUP_PUSH.sub = { endpoint:"https://push.esempio.test/t137",
      keys:{ p256dh:"pk", auth:"au" }, toJSON(){ return { endpoint:this.endpoint, keys:this.keys }; }, unsubscribe:async () => { window.GROWUP_PUSH.sub = null; } }) } }; });
  const ridisegna = async () => { await page.click("button[data-act=vista-gruppo]"); await page.click("button[data-act=vista-io]"); await page.waitForTimeout(150); };
  const inFondo = () => page.evaluate(() => [".per-iniziare", ".domanda-installa", ".domanda-notifiche", ".domanda-condividi", ".domanda-obiettivi", ".primi-passi"]
    .filter(c => document.querySelector("#app " + c)).join(","));
  const entra = async (nome, codice, qualifica) => {
    ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, invitoPer("R", nome, codice)));
    await page.locator("form[data-form=ingresso]").waitFor();
    const benvenuto = (await page.locator(".ingresso-testa").innerText()).replace(/\s+/g, " ");
    await page.selectOption("select[name=qualifica]", qualifica);
    if(qualifica === "") await page.fill("input[name=data]", new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 10));
    await page.check("input[name=privacy]"); await page.click("form button.primary");
    await page.getByText("Dove vuoi arrivare?").waitFor();
    const bottone = await page.locator("form[data-form=obiettivo] button.primary").innerText();
    await page.fill("input[name=cifra]", "1500"); await page.fill("input[name=entro]", (new Date().getFullYear() + 1) + "-09");
    await page.fill("textarea[name=perche]", "Per la famiglia"); await page.click("form[data-form=obiettivo] button.primary");
    await page.locator("form[data-form=obiettivo]").waitFor({ state:"detached" }); await page.waitForTimeout(400);
    return { benvenuto, bottone };
  };

  // --- chi dichiara il 15%: frasi, nessun avviso, «Per iniziare» con il link aperto
  const a = await entra("Gaia Quindici", "7913701", "pin:15");
  check(!a.benvenuto.includes("partire bene") && a.benvenuto.includes("per crescere con metodo"), "137: il benvenuto non dice «per partire bene» (" + a.benvenuto.slice(0, 120) + ")");
  check(a.bottone === "Entra in Growup", "137: dal 15% il passo 2 dice «Entra in Growup» (" + a.bottone + ")");
  check(!(await page.locator("#toast .toast").count()), "137: al primo ingresso nessun avviso a comparsa");
  check(await inFondo() === ".per-iniziare", "137: finché il link non è salvato solo «Per iniziare», nessuna domanda (" + await inFondo() + ")");
  const pi = (await page.locator("#app .per-iniziare").innerText()).replace(/\s+/g, " ");
  check(pi.includes("Salva il tuo link personale") && pi.includes("Scegli come lavorare") && !pi.includes("perché") && !pi.includes("obiettivo")
    && await page.locator("#app .per-iniziare [data-act=chiave-salvata]").isVisible(), "137: «Per iniziare» con il link aperto e la strategia, senza doppioni (" + pi + ")");
  check(!(await page.locator("#app .primi-passi").count()), "137: niente più «Primi passi»");
  check(await page.evaluate(() => [...document.querySelectorAll("#app .per-iniziare, #app .per-iniziare *")].filter(e => e.getBoundingClientRect().right > 360.5).length) === 0,
    "137: «Per iniziare» sta nei 360 px");
  await foto("Dal 15% · Per iniziare con il link");
  await pushFinto();
  await page.click("#app .per-iniziare [data-act=chiave-salvata]");
  await ridisegna();
  check(await inFondo() === ".domanda-notifiche", "137: link salvato: la prima domanda del giorno (notifiche), da sola (" + await inFondo() + ")");
  await foto("Dal 15% · la domanda del giorno");
  await page.click(".domanda-notifiche [data-act=notifiche-no]"); await ridisegna();
  check(await inFondo() === ".per-iniziare", "137: risposta data: oggi nessun'altra domanda, torna «Per iniziare» (" + await inFondo() + ")");
  /* il giorno dopo: la condivisione del Seguimi; quello dopo ancora gli obiettivi */
  const domani = n => page.evaluate(n => localStorage.setItem(Object.keys(localStorage).find(k => k.startsWith("growup-team.domanda-giorno.")),
    new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)), n);
  await domani(1); await ridisegna();
  /* chi dichiara una qualifica non ha il Seguimi acceso in automatico: la domanda sulla condivisione arriva solo con il Seguimi acceso */
  check(await inFondo() === ".domanda-obiettivi", "137: con il Seguimi spento niente condivisione: il giorno dopo gli obiettivi (" + await inFondo() + ")");
  await page.click("button[data-act=vista-profilo]"); await page.click("button[data-act=seguimi-attivo]"); await page.waitForTimeout(200);
  await page.click("button[data-act=profilo-indietro]").catch(() => page.click("button[data-act=vista-io]")); await ridisegna();
  check(await inFondo() === ".domanda-condividi", "137: il giorno dopo la condivisione del Seguimi (" + await inFondo() + ")");
  await page.click(".domanda-condividi [data-act=condividi-no]"); await ridisegna();
  check(await inFondo() === ".per-iniziare", "137: una domanda al giorno (" + await inFondo() + ")");
  await domani(1); await ridisegna();
  check(await inFondo() === ".domanda-obiettivi" && (await page.locator(".domanda-obiettivi").innerText()).includes("Sì, confermo"), "137: poi gli obiettivi «Sì, confermo» (" + await inFondo() + ")");
  check(!(await page.locator("#app .cruscotto [data-act=conferma-obiettivi]").count()), "137: «Sì, confermo» non è più nel cruscotto");
  await page.click(".domanda-obiettivi [data-act=conferma-obiettivi]"); await page.getByText("Obiettivi confermati").waitFor(); await ridisegna();
  check(!(await page.locator(".domanda-obiettivi").count()), "137: obiettivi confermati: la domanda sparisce");
  /* le abitudini del Seguimi: spente dal 15%, si riaccendono dal Profilo */
  const abit = () => page.evaluate(() => [GROWUP_TEST.obiettivoAbitudine("formazione"), GROWUP_TEST.obiettivoAbitudine("sponsor")].join(","));
  check(await abit() === "0,0", "137: dal 15% formazione e chiamata con lo sponsor spente (" + await abit() + ")");
  await page.click(".testata button.omino");
  const sw = page.locator("button[data-act=abitudini-seguimi]");
  check(await sw.getAttribute("aria-checked") === "false", "137: Profilo: l'interruttore delle abitudini è spento");
  await sw.click(); await page.getByText("Formazione e chiamata con lo sponsor accese").waitFor();
  check(await abit() === "5,1" && await page.locator("button[data-act=abitudini-seguimi]").getAttribute("aria-checked") === "true", "137: dal Profilo si riaccendono (5 giorni, 1 chiamata)");
  check(!errori.length, "137: nessun errore nella pagina");
  await ctx.close();

  // --- chi dichiara il 12%: abitudini accese; chi dichiara «Inizio» (iscritto da più di 30 giorni): «Inizia il mio percorso»
  await entra("Ugo Dodici", "7913702", "pin:12");
  check(await abit() === "5,1", "137: sotto il 15% formazione e chiamata accese (" + await abit() + ")");
  await ctx.close();
  const c = await entra("Ivo Inizio", "7913703", "");
  check(c.bottone === "Inizia il mio percorso", "137: chi dichiara «Inizio» resta su «Inizia il mio percorso» (" + c.bottone + ")");
  check(!c.benvenuto.includes("partire bene"), "137: il benvenuto è uguale per tutti");
  await ctx.close();

  await tavola(S + "/e2e/137-primo-ingresso-light.png", ritagli.light); await tavola(S + "/e2e/137-primo-ingresso-dark.png", ritagli.dark, true);
  DB.partners = salvaPartners; DB.seguimi = salvaSeguimi; DB.guidaObiettivi = salvaGuida;
}

// 138. Scheda Oggi semplice, punto 2 (5 dicembre 2026): «Il mio mese» al posto di «Verifica». Pulsanti «Oggi» / «Il mio mese»;
//      in «Il mio mese», in quest'ordine: l'anello dei VP con la tappa e i numeri della settimana (poi gruppo e clienti), le
//      abitudini, la serie, la Stabilità con «Su cosa lavorare», il diario, i prossimi giorni e in corso, «La mia analisi».
//      Niente di tutto questo resta in «Oggi». Con la prova (Giulia «Due mesi dopo») a 360 px, chiaro e scuro.
{
  const c = await browser.newContext({ viewport:{ width:360, height:780 }, locale:"it-IT", timezoneId:"Europe/Rome", reducedMotion:"reduce" });
  const pg = await c.newPage(); const err = [];
  pg.on("pageerror", e => err.push(String(e))); pg.on("dialog", d => d.accept());
  await pg.addLocatorHandler(pg.locator(".festa.traguardo"), async t => { await t.locator("button[data-act=traguardo-chiudi]").click(); });
  await pg.goto(BASE + "prova/"); await pg.locator(".prova-scelta").waitFor();
  await pg.click("[data-prova=come][data-k=giulia]");
  await pg.getByText("ti diamo il benvenuto in Growup").waitFor();
  await pg.click(".prova-barra [data-prova=due-mesi]");
  await pg.getByText("Ciao Giulia").waitFor();
  const sez = await pg.locator(".sezioni-io button[data-act=sez-io]").allInnerTexts();
  check(sez.map(x => x.trim()).join("|") === "Oggi|Il mio mese", "138: i pulsanti sono «Oggi» e «Il mio mese» (" + sez.join("|") + ")");
  const parti = ["cruscotto", "guida-abitudini", "serie", "guida-stabilita", "diario", "prossimi-giorni"];
  const inOggi = await pg.evaluate(p => p.filter(k => document.querySelector("#app > .card." + k)), parti);
  check(!inOggi.length && !(await pg.locator("#app > .analisi-link").count()), "138: in «Oggi» nessuna parte del mese (" + inOggi.join(",") + ")");
  await alMese(pg); await pg.locator("#app > .card.cruscotto").waitFor();
  const ordine = await pg.evaluate(p => [...document.querySelectorAll("#app > .card, #app > .analisi-link")]
    .map(e => e.matches(".analisi-link") ? "analisi" : p.find(k => e.classList.contains(k)) || (e.classList.contains("mio-mese") ? "gruppo" : "?" + e.className)), parti);
  check(ordine.join(",") === "cruscotto,gruppo,guida-abitudini,serie,guida-stabilita,diario,prossimi-giorni,analisi",
    "138: «Il mio mese» nell'ordine scelto (" + ordine.join(",") + ")");
  check((await pg.locator(".cruscotto").innerText()).includes("Tappa") && await pg.locator(".cruscotto .anello").count() === 1, "138: in cima l'anello dei VP con la tappa");
  check(/Per sostenere il \d+%/i.test(await pg.locator(".guida-stabilita").innerText()), "138: la Stabilità con «Su cosa lavorare» (per sostenere la percentuale)");
  for(const tema of ["light", "dark"]){ await pg.emulateMedia({ colorScheme:tema }); await pg.waitForTimeout(80);
    check(await pg.evaluate(() => document.documentElement.scrollWidth <= 360 && ![...document.querySelectorAll("#app *")].some(e => e.getBoundingClientRect().right > 360.5)),
      `138: «Il mio mese» a 360 px (${tema}): niente esce di lato`); }
  await alGiorno(pg);
  check(await pg.locator("button[data-act=sez-io][data-sez=giorno][aria-pressed=true]").count() === 1 && !(await pg.locator("#app > .card.cruscotto").count()), "138: «Oggi» torna alla scheda di tutti i giorni");
  check(!err.length, "138: nessun errore nella pagina (" + err.slice(0, 2).join(" | ") + ")");
  await c.close();
}

// 139. Scheda Oggi semplice, punto 3 (5 dicembre 2026): «La tua strategia» nella scheda Obiettivo, dopo «La prossima tappa»
//      (la tappa che vale la tua cifra) e prima di «Il modello da duplicare»; in Oggi non c'è più, e nemmeno i binari. Ogni
//      collegamento alla strategia porta alla scheda Obiettivo. Con la prova (i Valenti) a 360 px, chiaro e scuro.
{
  const c = await browser.newContext({ viewport:{ width:360, height:780 }, locale:"it-IT", timezoneId:"Europe/Rome", reducedMotion:"reduce" });
  const pg = await c.newPage(); const err = [];
  pg.on("pageerror", e => err.push(String(e))); pg.on("dialog", d => d.accept());
  await pg.addLocatorHandler(pg.locator(".festa.traguardo"), async t => { await t.locator("button[data-act=traguardo-chiudi]").click(); });
  await pg.goto(BASE + "prova/"); await pg.locator(".prova-scelta").waitFor();
  await pg.click("[data-prova=come][data-k=valenti]");
  await pg.locator(".testata h1").waitFor(); await pg.waitForTimeout(500);
  check(!(await pg.locator("#app .card.strategia, #app .card.oggi-strategia").count()), "139: in Oggi niente strategia e niente binari");
  await pg.click("button[data-act=vista-obiettivo]");
  const s = pg.locator("#app .card.strategia"); await s.waitFor();
  const vicini = await pg.evaluate(() => { const x = document.querySelector("#app .card.strategia");
    return [x.previousElementSibling && x.previousElementSibling.innerText.replace(/\s+/g, " "), x.nextElementSibling && x.nextElementSibling.className]; });
  check(/La tappa che vale la tua cifra/i.test(vicini[0] || "") && /modello-duplicare/.test(vicini[1] || ""),
    "139: la strategia dopo la tappa che vale la cifra e prima di «Il modello da duplicare» (" + vicini[1] + ")");
  for(const tema of ["light", "dark"]){ await pg.emulateMedia({ colorScheme:tema }); await pg.waitForTimeout(80);
    check(await pg.evaluate(() => document.documentElement.scrollWidth <= 360 && ![...document.querySelectorAll("#app .card.strategia *")].some(e => e.getBoundingClientRect().right > 360.5)),
      `139: la strategia a 360 px (${tema}): niente esce di lato`); }
  // una linea apre la scheda partner; Indietro torna alla scheda Obiettivo
  await s.locator(".linee-strategia button, .linee-strategia [data-act]").first().click();
  await pg.waitForTimeout(300);
  await pg.goBack(); await pg.waitForTimeout(300);
  check(await pg.locator("button[data-act=vista-obiettivo][aria-selected=true]").count() === 1 && await pg.locator("#app .card.strategia").count() === 1,
    "139: dalla scheda di una linea, Indietro torna alla strategia nella scheda Obiettivo");
  // aperta da Oggi, chiudendola si resta nella scheda Obiettivo
  await pg.click("button[data-act=vista-io]");
  await pg.evaluate(() => { const b = document.createElement("button"); b.dataset.act = "strategia-apri"; b.id = "prova-strategia"; document.getElementById("app").appendChild(b); });
  await pg.click("#prova-strategia"); await pg.locator(".sheet .strategia-intera").waitFor();
  await pg.click(".sheet [data-act=chiudi]");
  check(await pg.locator("button[data-act=vista-obiettivo][aria-selected=true]").count() === 1, "139: la strategia aperta da un'altra scheda porta alla scheda Obiettivo");
  check(!err.length, "139: nessun errore nella pagina (" + err.slice(0, 2).join(" | ") + ")");
  await c.close();
}

// 140. Scheda Oggi semplice, punto 4 (5 dicembre 2026): la vista da leader. Chi ha dichiarato il 21% o più (conta la qualifica
//      dichiarata, non la mappa) vede le linee della strategia (scheda Obiettivo) sui 10.000 VP della linea qualificata, con la
//      percentuale della persona frontale e i suoi mesi al 21% nel Performance Year; gli altri vedono la soglia di sempre.
{
  const ritagli = { light:[], dark:[] };
  const c = await browser.newContext({ viewport:{ width:360, height:780 }, locale:"it-IT", timezoneId:"Europe/Rome", reducedMotion:"reduce" });
  const pg = await c.newPage(); const err = [];
  pg.on("pageerror", e => err.push(String(e))); pg.on("dialog", d => d.accept());
  await pg.addLocatorHandler(pg.locator(".festa.traguardo"), async t => { await t.locator("button[data-act=traguardo-chiudi]").click(); });
  const linee = async () => (await pg.locator(".card.strategia .linee-strategia").innerText()).replace(/\s+/g, " ");
  /* i Valenti: Platino Fondatore dichiarato, quindi leader */
  await pg.goto(BASE + "prova/"); await pg.locator(".prova-scelta").waitFor();
  await pg.click("[data-prova=come][data-k=valenti]");
  await pg.locator("button[data-act=vista-obiettivo]").waitFor(); await pg.waitForTimeout(500);
  await pg.click("button[data-act=vista-obiettivo]");
  await pg.locator(".card.strategia .linee-strategia").waitFor();
  let t = await linee();
  check(t.includes("/ 10.000 VP") && !/\/ (100|600) VP/.test(t), "140 leader (i Valenti, Platino Fondatore dichiarato): le linee su 10.000 VP, mai «/ 100 VP» o «/ 600 VP» (" + t.slice(0, 160) + ")");
  const pct = await pg.locator(".card.strategia .linea-pct").allInnerTexts();
  check(pct.length >= 3 && pct.every(x => /^(\d+(,\d+)?%|—) · (1 mese|\d+ mesi) al 21% nel Performance Year$/.test(x.trim())),
    "140 leader: sotto ogni linea la percentuale e i mesi al 21% nel Performance Year (" + pct.slice(0, 3).join(" | ") + ")");
  check(await pg.evaluate(() => [...document.querySelectorAll(".card.strategia *")].every(e => e.getBoundingClientRect().right <= 360.5)), "140 leader: le linee stanno nei 360 px");
  for(const tema of ["light", "dark"]){ await pg.emulateMedia({ colorScheme:tema }); await pg.waitForTimeout(120);
    await pg.locator(".card.strategia .linee-strategia").scrollIntoViewIfNeeded();
    ritagli[tema].push({ titolo:"Leader (21% dichiarato): linee su 10.000 VP", png:await pg.screenshot({ clip:{ x:0, y:0, width:360, height:780 } }) }); }
  await pg.emulateMedia({ colorScheme:"light" });
  /* Giulia «Due mesi dopo» (15% dichiarato): la soglia di sempre, niente percentuali sotto le linee */
  await pg.click(".prova-barra [data-prova=scegli]"); await pg.locator(".prova-scelta").waitFor();
  await pg.click("[data-prova=come][data-k=giulia]");
  await pg.getByText("ti diamo il benvenuto in Growup").waitFor();
  await pg.click(".prova-barra [data-prova=due-mesi]");
  await pg.getByText("Ciao Giulia").waitFor();
  await pg.click("button[data-act=vista-obiettivo]");
  await pg.locator(".card.strategia").waitFor();
  if(await pg.locator(".card.strategia .linee-strategia").count()){
    t = await linee();
    check(!t.includes("10.000") && !(await pg.locator(".card.strategia .linea-pct").count()), "140 non leader (Giulia, 15% dichiarato): le linee sulla soglia di sempre (" + t.slice(0, 120) + ")");
  }
  check(!err.length, "140: nessun errore nella pagina (" + err.join(" | ") + ")");
  await c.close();
  await tavola(S + "/e2e/140-leader-light.png", ritagli.light); await tavola(S + "/e2e/140-leader-dark.png", ritagli.dark, true);
}


// 141. Scheda Oggi semplice, punto 5 (5 dicembre 2026): la nuova scheda Oggi fuori dal percorso di partenza. Tre parti: la
//      striscia in cima (apre «Il mio mese»), UNA lista (appuntamento in cima, al massimo 5 righe e «Altre N ›», ogni persona
//      una volta, l'ordine dei motivi, «N su M fatte»), in fondo una cosa sola. Niente più «Da fare oggi», binari o «Da seguire
//      oggi». Con Giulia «Due mesi dopo» e i Valenti a 360 px: circa una schermata, niente testi a capo, nessun doppione.
{
  const ritagli = { light:[], dark:[] };
  const c = await browser.newContext({ viewport:{ width:360, height:780 }, locale:"it-IT", timezoneId:"Europe/Rome", reducedMotion:"reduce" });
  const pg = await c.newPage(); const err = [];
  pg.on("pageerror", e => err.push(String(e))); pg.on("dialog", d => d.accept());
  await pg.addLocatorHandler(pg.locator(".festa.traguardo"), async t => { await t.locator("button[data-act=traguardo-chiudi]").click(); });
  /* le card di primo livello della scheda Oggi, la lista, i doppioni e le righe che vanno a capo */
  const esame = () => pg.evaluate(() => {
    const app = document.querySelector("#app"), barra = document.querySelector(".prova-barra");
    const card = [...app.querySelectorAll(".card")].filter(c => !c.parentElement.closest(".card")).map(c => c.className);
    const ids = [...app.querySelectorAll(".lista-oggi [data-id]")].filter(e => e.matches(".oggi-riga, .appuntamento-cima .prossima-titolo, .riga-appuntamento")).map(e => e.dataset.id);
    const cat = [...app.querySelectorAll(".oggi-riga:not(.fatta)")].map(e => Number(e.dataset.cat));
    const aCapo = [...app.querySelectorAll(".striscia-oggi small, .striscia-oggi b, .oggi-nome b, .oggi-motivo, .oggi-riga .btn, .abitudine-oggi, .oggi-conto, .oggi-altre .grow")]
      .filter(e => { const g = document.createRange(); g.selectNodeContents(e);   // le righe vere del testo, non l'altezza del pulsante
        const t = [...g.getClientRects()].filter(r => r.width > 1).map(r => r.bottom);   // testi più piccoli accanto non contano
        return t.length > 1 && Math.max(...t) - Math.min(...t) > parseFloat(getComputedStyle(e).fontSize) * 0.9; })
      .map(e => e.textContent.trim().slice(0, 30));
    const fuori = [...app.querySelectorAll("*")].filter(e => e.getBoundingClientRect().right > 360.5).length;
    const alto = document.documentElement.scrollHeight - (barra ? barra.getBoundingClientRect().height : 0);
    return { card, ids, cat, aCapo, fuori, alto, righe:app.querySelectorAll(".oggi-riga").length };
  });
  const controlla = async chi => {
    const e = await esame();
    check(e.card.some(c => c.includes("lista-oggi")) && !e.card.some(c => /da-fare-oggi|oggi-strategia|da-seguire|cruscotto|serie|diario|card strategia/.test(c)),
      `141 ${chi}: nella scheda Oggi solo la lista (e in fondo una cosa) (${e.card.join(" / ")})`);
    check(await pg.locator(".striscia-oggi").count() === 1, `141 ${chi}: la striscia in cima`);
    check(e.ids.length === new Set(e.ids).size, `141 ${chi}: nessuna persona due volte (${e.ids.join(",")})`);
    check(e.righe <= 5, `141 ${chi}: al massimo 5 righe (${e.righe})`);
    check(e.cat.every((x, i) => !i || x >= e.cat[i - 1]), `141 ${chi}: l'ordine dei motivi (${e.cat.join(",")})`);
    check(!e.aCapo.length && !e.fuori, `141 ${chi}: a 360 px niente va a capo o esce (${e.aCapo.join(" | ")})`);
    check(e.alto <= 780 * 1.5, `141 ${chi}: al massimo una schermata e mezza (${e.alto} px, ${(e.alto / 780).toFixed(1)} schermate)`);
    check(await pg.locator(".per-iniziare, .domanda-installa, .domanda-notifiche, .domanda-condividi, .domanda-obiettivi").count() <= 1, `141 ${chi}: in fondo una cosa sola`);
    return e;
  };
  const foto = async titolo => { await pg.evaluate(() => window.scrollTo(0, 0)); await pg.waitForTimeout(150);
    for(const tema of ["light", "dark"]){ await pg.emulateMedia({ colorScheme:tema }); await pg.waitForTimeout(120);
      ritagli[tema].push({ titolo, png:await pg.screenshot({ clip:{ x:0, y:0, width:360, height:780 } }) }); }
    await pg.emulateMedia({ colorScheme:"light" }); };

  /* Giulia «Due mesi dopo» */
  await pg.goto(BASE + "prova/"); await pg.locator(".prova-scelta").waitFor();
  await pg.click("[data-prova=come][data-k=giulia]");
  await pg.getByText("ti diamo il benvenuto in Growup").waitFor();
  await pg.click(".prova-barra [data-prova=due-mesi]");
  await pg.getByText("Ciao Giulia").waitFor(); await pg.waitForTimeout(400);
  const eg = await controlla("Giulia");
  const striscia = (await pg.locator(".striscia-oggi").innerText()).replace(/\s+/g, " ");
  check(/VP mappa \d+ \w+/.test(striscia) && /contatti/.test(striscia) && /piani/.test(striscia) && /settiman/.test(striscia) && !striscia.includes("%"),
    "141 Giulia: la striscia con VP e data della mappa, contatti, piani e serie (" + striscia + ")");
  check(await pg.locator(".lista-oggi .oggi-conto").count() === 1 && /^\d+ su \d+ fatte( · Da seguire oggi\s*\?)?$/.test((await pg.locator(".lista-oggi .oggi-conto").innerText()).replace(/\s+/g, " ").trim()), "141 Giulia: «N su M fatte» in fondo alla lista");
  await foto("Giulia, due mesi dopo");
  if(await pg.locator(".oggi-altre").count()){
    const prima = eg.righe;
    await pg.click(".oggi-altre");
    check(await pg.locator(".oggi-riga").count() > prima, "141 Giulia: «Altre N ›» apre la lista intera");
    await pg.click(".oggi-altre");
    check(await pg.locator(".oggi-riga").count() === prima, "141 Giulia: «Mostra meno» la richiude");
  }
  /* la striscia apre «Il mio mese» */
  await pg.click(".striscia-oggi");
  check(await pg.locator("button[data-act=sez-io][data-sez=guida][aria-pressed=true]").count() === 1 && await pg.locator(".cruscotto").count() === 1, "141: la striscia apre «Il mio mese»");
  await pg.click("button[data-act=sez-io][data-sez=giorno]");
  /* il tocco su una riga apre la scheda della persona */
  const prima = pg.locator(".oggi-riga .oggi-apri").first(), act = await prima.getAttribute("data-act");
  await prima.click(); await pg.waitForTimeout(300);
  check(act === "ds-apri" ? await pg.locator(".scheda, .testata h1", { hasText:/Scheda|Gruppo/ }).count() > 0 : await pg.locator("#app").count() === 1, "141: il tocco su una riga apre la scheda (" + act + ")");

  /* i Valenti (leader): la striscia con VP di gruppo e percentuale */
  await pg.click(".prova-barra [data-prova=scegli]"); await pg.locator(".prova-scelta").waitFor();
  await pg.click("[data-prova=come][data-k=valenti]");
  await pg.locator(".lista-oggi").waitFor(); await pg.waitForTimeout(400);
  await controlla("Valenti");
  check(/VP di gruppo · \d+ \w+/.test(await pg.locator(".striscia-oggi").innerText()) && (await pg.locator(".striscia-oggi .striscia-c.vp b").innerText()).includes("%"),
    "141 Valenti: nella striscia VP di gruppo e percentuale");
  await foto("Valenti (leader)");
  /* le abitudini: chi dichiara dal 15% le ha spente, quindi nessuna riga */
  check(!(await pg.locator(".oggi-abitudini").count()) || await pg.evaluate(() => window.GROWUP_TEST.obiettivoAbitudine("formazione") > 0 || window.GROWUP_TEST.obiettivoAbitudine("sponsor") > 0),
    "141 Valenti: la riga delle abitudini solo con le abitudini accese");
  check(!err.length, "141: nessun errore nella pagina (" + err.join(" | ") + ")");
  await c.close();

  /* chi non ha nessuno da sentire oggi: una sola riga che porta alla Lista */
  const salva = DB.partners.slice();
  ({ ctx, page } = await apri({ viewport:{ width:360, height:780 } }, invitoPer("R", "Vera Vuota", "7913901")));
  await page.locator("form[data-form=ingresso]").waitFor();
  await page.selectOption("select[name=qualifica]", "pin:15");
  await page.check("input[name=privacy]"); await page.click("form button.primary");
  await page.getByText("Dove vuoi arrivare?").waitFor();
  await page.fill("input[name=cifra]", "1500"); await page.fill("input[name=entro]", (new Date().getFullYear() + 1) + "-09");
  await page.fill("textarea[name=perche]", "Per la famiglia"); await page.click("form[data-form=obiettivo] button.primary");
  await page.locator(".lista-oggi").waitFor();
  check((await page.locator(".lista-oggi").innerText()).includes("Oggi nessuno da sentire. Scegli qualcuno dalla tua Lista") && !(await page.locator(".oggi-riga").count())
    && !(await page.locator(".oggi-abitudini").count()), "141 vuota: «Oggi nessuno da sentire» e nessuna riga (abitudini spente dal 15%)");
  await page.click(".lista-oggi .oggi-vuota");
  check(await page.locator("button[data-act=vista-persone][aria-selected=true], button[data-act=vista-persone].on").count() === 1, "141 vuota: la riga porta alla Lista");
  await ctx.close();
  DB.partners = salva;
  await tavola(S + "/e2e/141-scheda-oggi-light.png", ritagli.light); await tavola(S + "/e2e/141-scheda-oggi-dark.png", ritagli.dark, true);
}

await browser.close();
console.log(`controlli superati: ${ok}`);
if(errori.length){ console.log("ERRORI CONSOLE:", errori); process.exitCode = 1; }
