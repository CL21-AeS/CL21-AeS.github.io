# Experience — il piano (approvato da Stefano il 24 dicembre 2026)

Il Partner invita una persona a una landing con 6 domande e segue l'invito dall'app. **Versione di prova: solo per il profilo di
Stefano e Alessia, tra loro, con dati inventati. Nessun prospect vero finché non è fatto il rilascio (fase 9).**

## Experience a sé (scelta di Stefano, 24 dicembre 2026, dopo la fase 8)

**In questa fase Experience resta separata dal resto dell'app.** Chi si invita e chi arriva dal link girato sta solo in Experience: niente
Lista, niente passi, niente contatti della settimana, niente 30 nomi, niente numeri per l'upline, niente agenda. Le risposte, e più avanti i
**suggerimenti su come muoversi con il prospect** (testi di Stefano), stanno nella pagina della persona **dentro Experience**. Come integrare
tutto con la Lista e il resto dell'app si studia dopo: **non anticiparlo**. Dove più sotto si legge «Lista», per Experience vale questo:
- le persone stanno in `experience_persone` (094); l'elenco «Le persone» le mostra tutte con il loro stato, «Fatto» toglie solo da «Persone nuove»;
- il numero già presente e il nome già presente si cercano solo tra le persone di Experience;
- mandare l'invito segna solo la data;
- «È una persona che ho già qui» unisce due persone di Experience; «Togli da Experience» cancella persona, invito, risposte e consenso;
- dopo 24 mesi senza novità la persona si cancella da sola (`pulisci_contatti_scaduti`), con l'avviso 30 giorni prima.

## Le fasi (una PR ciascuna, la unisce Stefano; prima di ogni migrazione sul database vero serve il suo ok)

| Fase | Cosa | Stato |
|---|---|---|
| 1 | Interruttore nel database (088), barra a 5 voci, sezione vuota, firma | fatta (24 dicembre 2026) |
| 2 | Landing `invito/`, solo grafica e testi: non salva niente. Si guarda con `invito/#prova` (il primo telefono) e `invito/#prova-girato` | fatta (24 dicembre 2026) |
| 3 | Creare l'invito (089): nome, doppioni, QR e link, condivisione, altri dettagli, «da inviare» / «inviato». Il link di un invito vero dice ancora «non è disponibile»: si collega nella fase 4 | fatta (24 dicembre 2026) |
| 4 | Il primo telefono (090): saluto, ripresa, risposte salvate, «aperto» / «domande finite», 24 mesi, «L'ho aperto io». | fatta (24 dicembre 2026) |
| 5 | Il link girato (091): contatti, consenso, doppioni per numero, limiti, «Persone nuove», numero sulla barra | fatta (24 dicembre 2026) |
| 6 | Notifica «persona nuova» (092): parte entro 5 minuti; più persone insieme, una notifica sola | fatta (24 dicembre 2026) |
| 7 | Scheda della persona (093): da quale invito, consenso, «Le sue risposte», unione, «‹ Experience» | fatta (24 dicembre 2026) |
| 8 | Controllo finale: sicurezza, motore di Safari, database vero in locale (fatti il 24 dicembre 2026). Resta il collaudo dai telefoni, qui sotto | in parte |
| 8b | Experience a sé (094): persone separate dalla Lista, pagina della persona in Experience | fatta (24 dicembre 2026) |
| 8c | «Come muoverti»: i suggerimenti nella pagina della persona, sopra le risposte | fatta (24 dicembre 2026) |
| 10 | «Invia a un'altra persona» e «Scambiamoci il numero»: piano e decisioni nella sezione qui sotto | in corso |
| 11 | La landing nuova: colori, testi e domande versione 2. Piano nella sezione qui sotto | in corso |
| — | Integrazione con il resto dell'app | da studiare dopo |
| 9 | Rilascio agli altri | **NON adesso** |

## La landing nuova (piano approvato da Stefano il 29 dicembre 2026)

| Passo | Cosa | Stato |
|---|---|---|
| 11.1 | Colori, icona, errori e immagine del link. Senza database | fatta (29 dicembre 2026) |
| 11.2 | Testi, «2 minuti», domande versione 2, migrazione 096, risposte e consigli nell'app. Tutto insieme; prima la 096 sul database vero, poi si unisce la PR | fatta (29 dicembre 2026); 096 applicata al database vero |
| 11.3 | Controlli finali: sicurezza, privacy, Safari, sito vero (fatti il 29 dicembre 2026). Resta il collaudo dai telefoni, lista qui sotto | in parte |

**I colori della landing**: fondo bianco, riquadri e testi blu, il rosso solo dove si tocca per andare avanti e nella barra di avanzamento.
- Blu `#12386f`: riquadri, marchio, «1 di 6», titolo finale, risposta scelta, contorno della tastiera (bianco dentro i riquadri blu).
- Rosso `#c4283a` con testo bianco: Inizia a scoprire, Continua, Concludi, Riprova, la parte piena della barra. «Scambiamoci il numero» è **blu pieno in
  copertina** (lì il rosso è di «Inizia a scoprire») e **rosso nella pagina finale**. «Invia a un'altra persona» è sempre azzurro.
- Azzurro `#e9f0f9` con testo blu: Indietro, Invia a un'altra persona, riquadro del Partner, «Versione di prova», «Guarda più tardi» (lì dentro «Salva il
  link» e «Copia» sono bianchi).
- Testi `#14233a`, secondari, note e testo di esempio nei campi `#55637a`; nei riquadri blu bianco, `#d5e2f3` i più piccoli, `#a9c8ee` i titoletti; «Il prossimo
  passo» `#2a5fa8`. Bordi e barra vuota `#cfdae8`, cerchi e quadratini `#7288a6`, pulsante non attivo `#dde4ee` con testo `#55637a`.
- Errori: riquadro `#fdeeee`, bordo e testo `#8f1d1d`, con «!» davanti; il campo sbagliato ha il bordo `#8f1d1d`. L'errore di invio sta nella fascia dei
  pulsanti, sopra di loro.
- L'immagine del link è `img/anteprima-blu.jpg` (di Stefano). Cambiandola serve un nome nuovo: WhatsApp può tenere in memoria quella vecchia.

**Testi e domande, versione 2** (di Stefano; in `invito.js` e, solo domande e risposte, in `DOMANDE_EXP`; si cambiano solo con il suo ok)
- Una risposta per domanda, tranne la 3 (anche tutte). Risposte possibili 3, 3, 4, 3, 3, 3. La 3 non ha un titolo grande: il testo del riquadro è il titolo della
  pagina. La 6 ha solo il titolo. «Il tuo punto di vista» non c'è più.
- Il percorso salvato sul telefono porta la versione delle domande (`v`). Se è diversa o manca, si riparte dall'inizio, anche chi aveva già finito: restano il
  numero casuale del telefono e il nome di chi era entrato, che così non rifà il modulo. Le risposte vecchie restano nell'app finché non finisce di nuovo.
- La versione 1 resta valida nel database e leggibile nell'app, con le sue domande e i suoi consigli.
- Nell'app, in «Le sue risposte», sopra ogni domanda c'è il suo titoletto: alcune domande, lette da sole, non si capiscono.

## «Scambiamoci il numero» e «Invia a un'altra persona» (piano approvato da Stefano il 25 dicembre 2026)

Chi inquadra il QR spesso è appena conosciuto. Deve poter scambiare il numero con il Partner, sapendo che è questo che sta facendo, e girare
l'invito a un'altra persona.

| Passo | Cosa | Stato |
|---|---|---|
| 10.1 | Tavola di prova. Scelta la **B**: il numero in un riquadro bianco suo, sotto quello verde (dal 29 dicembre 2026 blu) | fatta (25 dicembre 2026) |
| 10.2 | «Invia a un'altra persona», senza database | fatta (25 dicembre 2026) |
| 10.3 | Il numero del Partner nell'app, il segno nel QR, la migrazione (ok di Stefano a parte prima del database vero). La pagina impara a leggere il segno in questo stesso passo, altrimenti i QR nuovi non si aprono | fatta (25 dicembre 2026); 095 applicata al database vero |
| 10.4 | «Scambiamoci il numero» in copertina e nella pagina finale | fatta (25 dicembre 2026) |
| 10.5 | Controlli finali: sicurezza, privacy e motore di Safari fatti (25 dicembre 2026). Resta il collaudo dai telefoni | in parte |

**«Invia a un'altra persona»** (fatto): per tutti, anche per chi arriva dal link girato. Pulsante azzurro nella pagina finale, scritta piccola in
copertina accanto a «Guarda più tardi» (e sotto il modulo dei contatti). Apre la condivisione del telefono con «Ti giro questo invito: 6 domande,
circa 2 minuti. [link]»; se non c'è copia testo e link e dice «Copiato». Mai un nome nel testo. Stesso link e stesso codice: chi lo riceve segue
il percorso della fase 5. Nell'anteprima del Partner: «Anteprima: non invia niente».

**«Scambiamoci il numero»** (fatto; si apre nella stessa scheda, così tornando da WhatsApp l'invito è ancora lì):
- Compare solo sul **primo telefono arrivato dal QR**. Chi apre un link mandato (WhatsApp, Condividi, Copia) o girato non lo vede e non riceve il
  numero: lo decide il database. Copertina e pagina finale. È facoltativo, le domande si fanno anche senza.
- Il QR porta un **segno casuale diverso per ogni invito**, controllato dal database, che il link non ha. La pagina lo toglie subito dall'indirizzo:
  nella chat, in «Invia a un'altra persona», «Salva il link» e «Copia» va sempre il link senza segno. Una foto del QR vale come il QR.
- Chi ha inquadrato il QR e riapre dal link nella chat, sullo stesso telefono, lo vede ancora: il database ricorda che era arrivato dal QR.
- Dopo «L'ho aperto io» il numero va al nuovo primo telefono, se arriva dal QR, e non più a quello di prima.
- La riga: «Scrivi a [firma] su WhatsApp: vi scambiate il numero e nella chat ti resta anche questo invito.» Mai presentarlo come un modo per salvare
  l'invito. Il messaggio, modificabile e inviato solo dalla persona: «Ciao [firma], sono [nome]. Ti lascio il mio numero. Qui resta anche il link
  dell'invito: [link]».
- Il Partner scrive il suo numero a mano, accanto alla firma, su ogni telefono, sapendo chi lo vedrà. Campo vuoto: niente pulsante. Cambiarlo o
  toglierlo vale anche per gli inviti già fatti con quel numero.
- Il numero di chi risponde arriva solo nella chat: Experience non lo registra da sola.
- Nell'anteprima del Partner si vede solo se l'invito ha il numero, e non apre e non invia niente.
- Nel collaudo Stefano scrive il suo numero vero, solo lui e solo nell'app: mai nel repository, nei test o nelle schermate.

Com'è fatto (10.3, migrazione 095): `numero`, `segno` e `dal_qr` in `experience_inviti`. Nel QR l'indirizzo è `…/invito/#<codice>.<segno>`;
`experience_apri` dà il numero solo al primo telefono che ha portato il segno giusto, e poi lo ricorda. `experience_numero` cambia o toglie il numero
negli inviti già fatti con quello; gli inviti creati prima di scriverlo restano senza. Sul telefono di chi riceve non restano né segno né numero.
**Ordine**: prima la 095 sul database vero, poi si unisce la PR (l'app nuova legge le colonne nuove; quella vecchia funziona anche con la 095).
Testo nell'app: «Lo riceve solo chi inquadra il tuo QR e apre l'invito per primo, per scambiarvi il numero. Chi apre un link non lo vede. Se lo cambi
o lo togli, vale anche per gli inviti già fatti con questo numero.»

## Decisioni di Stefano
- **Firma**: un solo nome, scritta una volta **su ogni telefono** (il profilo è di coppia); ogni invito conserva la sua.
- **Saluto**: solo la prima parola del nome, modificabile sotto il QR.
- **Risposte**: si salvano solo con «Concludi»; prima restano sul telefono. I contatti di chi arriva dal link girato arrivano subito.
  Si leggono nella scheda della persona, «Le sue risposte» (domanda e scelta, senza consigli); Risultati e Consigli più avanti.
- **Notifiche**: solo per una persona nuova, non quando finisce le domande.
- **«L'ho aperto io»** nell'invito: lo riporta a «inviato» finché nessuno ha risposto (su iPhone l'app sulla Home e Safari hanno
  memorie separate, quindi il telefono del Partner può non essere riconosciuto).
- **«Guarda più tardi»**: «Va bene. Salva il link per riaprirlo quando vuoi.» con «Salva il link» (condivisione del telefono) e «Copia»:
  chi ha scansionato il QR non ha un messaggio da riaprire.
- **Unione** («È una persona che ho già in lista»): resta la scheda che c'era; si riempiono solo i campi vuoti, le note si aggiungono in
  fondo. Solo per chi non ha ancora passi.
- **Contattato**: una volta sola e solo se era «In lista», toccando WhatsApp, Condividi, Copia o «Fatto» (passo contatto, «Experience»).
  Chi arriva dal link girato resta «In lista».
- **Chi vede**: solo il Partner; mai sponsor, upline o admin; niente in `copia_dati`.
- **Se si toglie una persona** spariscono il suo invito e le sue risposte; chi era arrivato dal suo link resta («Da un invito che hai tolto»).
- **Foto**: per la prova quelle del PDF (510×510); al rilascio gli originali, se ci sono, con il diritto di pubblicarle.
- **Limiti**: per link 20 persone in tutto e 5 l'ora; per Partner 30 persone nuove e 30 inviti al giorno; 5 invii delle risposte per telefono.

## Regole tecniche
- Nomi nuovi con il prefisso `experience_`; non si toccano `inviti`, `inviti_target`, `avvisa()`.
- Ogni funzione controlla `experience_abilitato(proprietario)`: interruttore spento o profilo bloccato = niente inviti e link chiusi.
- `invito/` è sullo stesso sito dell'app: niente sessione, niente chiavi `growup-team.*`, niente librerie esterne, niente service worker,
  CSP stretta, testi sempre come testo. L'app segna il telefono del Partner con una chiave a parte.
- La CSP di `invito/` permette di collegarsi solo al progetto Supabase. La pagina usa solo `experience_apri`, `experience_entra` e
  `experience_rispondi`, senza sessione.
- Sul telefono di chi risponde: `experience.invito.<codice>` (versione delle domande, numero casuale, pagina, scelte). Sul telefono del Partner:
  `experience.miei` (codice, saluto e firma dei suoi inviti, e se hanno il numero, mai il numero), scritta dall'app per l'anteprima e cancellata uscendo.
- **Il testo del consenso, versione 1** (`CONSENSO` in `invito.js`, `consenso_versione` nel database): «Nome, contatti e risposte arrivano
  solo a [firma], che ti ha fatto avere questo invito e vedrà da quale invito arrivi. Puoi chiedere di cancellarli quando vuoi.» e
  «Acconsento a essere ricontattato/a da [firma].» Cambiando il testo si alza la versione, qui, nella pagina e in `experience_entra`; il
  testo vecchio resta scritto qui.
- Inviati i contatti il modulo non torna più: un numero scritto male non si corregge dalla pagina (il Partner ha comunque il social, se c'è).
- Cambiando le domande della landing va cambiata la versione, lì (`VERSIONE`) e in `experience_risposte_valide`, e si aggiungono le domande
  nuove a `DOMANDE_EXP` in `app.js` senza togliere le vecchie: servono a leggere le risposte già date.
- Per andare avanti serve almeno una scelta per domanda; più di una solo alla 3 (dalla versione 2).
- Una persona ha un invito solo (`experience_crea` riapre quello che c'è). Condivisione annullata: non si segna niente.
- Riaperto l'invito, l'Indietro **del browser** su Safari esce subito dalla pagina (Safari salta i passi aggiunti senza un tocco): le risposte restano
  e «Indietro» della pagina funziona. Accettato.
- Per 0,6 secondi dopo che compare il QR i suoi pulsanti non rispondono: un doppio tocco su «Crea l'invito» cadrebbe su «Fatto».
- Nel link solo il codice (32 caratteri, dopo `#`), mai il nome. Il QR si genera sul telefono.
- Mai Amway, attività o guadagno nella pagina, nel titolo o nell'anteprima del link.

## Testi nuovi della landing (approvati per la prova; quelli delle domande sono in «La landing nuova»)
- Link girato: «Hai ricevuto un invito da [firma]. Scrivi chi sei e inizia: sono 6 domande.» · «Il tuo nome» · «WhatsApp» · «Instagram o altro
  contatto social» · «Basta uno dei due contatti.» · «Nome, contatti e risposte arrivano solo a [firma], che ti ha fatto avere questo invito e
  vedrà da quale invito arrivi. Puoi chiedere di cancellarli quando vuoi.» · casella vuota «Acconsento a essere ricontattato/a da [firma].»
- Errori: «Scrivi il tuo nome.» · «Lascia almeno un contatto.» · «Controlla il numero.» · «Per continuare serve il tuo consenso.» ·
  aggiunti nella fase 5: «Controlla i dati che hai scritto.» · «Non riesco a inviare. Controlla la connessione e riprova.»
- Primo telefono, sotto «Inizia a scoprire»: «Il tuo nome e le tue risposte arrivano solo a [firma], che ti ha invitato.»
- Non valido: «Questo invito non è disponibile. Chiedi un nuovo link a chi te l'ha mandato.» · senza rete aprendo: «Non riesco ad aprire l'invito. Controlla la
  connessione e riprova.» con «Riprova» (aggiunto nella fase 4) · troppi invii: «Per ora non è possibile
  continuare. Riprova più tardi.» · senza rete: «Non riesco a inviare. Controlla la connessione e riprova: le tue risposte sono ancora qui.»
- Partner: «Anteprima: la vedi così perché sei tu a invitare. Non viene salvato niente.» · su ogni pagina «Versione di prova»
- Anteprima del link: «Le piccole scelte. Il grande valore.» / «Un invito personale: 6 domande, circa 2 minuti.»
- WhatsApp e Condividi (24 dicembre 2026): «Ciao, sono [firma]. Come d'accordo ti mando il link: 2 minuti, quando ti è comodo. [link]». Di
  solito va a una persona appena conosciuta: niente «ho pensato a te». Mai il nome di chi riceve.

## Testi nuovi dell'app
- QR: «Fai inquadrare il QR adesso, oppure manda il link. ✓ È già nella tua Lista.» · nome già presente: «[Nome] è già nella tua Lista.» con
  «Invita questa persona» / «È un'altra persona»
- Persona nuova: «Dall'invito di Massimo · ha lasciato i suoi contatti» · numero già presente: «Il numero è già nella tua Lista. Ha scritto:
  [nome, contatti]. La scheda non è cambiata.»
- Scheda: «Dall'invito di Massimo» · «✓ Consenso a essere ricontattato/a: 24 dicembre»
- Notifica: «Growup · Experience» / «Una persona nuova è arrivata da un tuo invito.»

## Il collaudo dai telefoni (da fare da Stefano e Alessia, solo nomi e numeri inventati)

Aggiornato il 29 dicembre 2026 con la landing nuova. Il telefono con l'app riconosce i propri inviti e mostra solo l'anteprima: per fare Massimo e Laura
servono una finestra in incognito, Safari (se l'app sta sulla Home) o un altro telefono. Almeno una volta su iPhone e una su Android.

**1. Nell'app**
- [ ] Barra a 5 voci su tutti e due i telefoni; un altro Partner ne vede 4. Firma «Stefano» e «Alessia», con «Il tuo WhatsApp».
- [ ] Nuovo invito. Il messaggio di WhatsApp e «Condividi» dicono «2 minuti» e portano il link giusto.
- [ ] Il link nella chat mostra l'immagine blu (se si vede quella vecchia, riprovare più tardi: il telefono può ricordarla).

**2. Massimo inquadra il QR**
- [ ] Copertina: «Ciao Massimo!», «Inizia a scoprire» rosso, «Scambiamoci il numero» blu.
- [ ] «Continua» grigio finché non si sceglie. Una sola risposta per domanda, alla 3 anche tutte.
- [ ] Dopo tre risposte chiude e riapre dal link nella chat: riprende da dov'era, e «Scambiamoci il numero» c'è ancora.
- [ ] «Concludi» in modalità aereo: l'errore compare sopra i pulsanti; tolta la modalità aereo, funziona. Nell'app «Aperto», poi «Ha finito le domande».
- [ ] Pagina finale: «Scambiamoci il numero» rosso, «Invia a un'altra persona» azzurro.
- [ ] «Scambiamoci il numero»: si apre la chat giusta con il testo scritto, si può cambiare, parte solo se si invia; tornando l'invito è ancora lì.
- [ ] «Guarda più tardi» → «Salva il link».
- [ ] «Invia a un'altra persona», dalla copertina e dalla fine: nella chat arrivano testo («2 minuti») e link, senza nomi. Dal telefono con l'app: «Anteprima:
      non invia niente».

**3. Laura riceve il link da Massimo**
- [ ] Non vede il nome di Massimo né «Scambiamoci il numero». Senza nome, contatto o consenso non va avanti e l'errore si capisce.
- [ ] Lascia i contatti e risponde: «Grazie, Laura.» Riaprendo non rifà il modulo.
- [ ] La notifica entro 5 minuti, su Android e su iPhone; il tocco apre Experience.
- [ ] Il numero di Laura scritto da un terzo posto: «Il numero è già in Experience…» e la scheda non cambia.

**4. Nell'app, le persone**
- [ ] «Persone nuove»: «Fatto», la scheda, «Apri Massimo», «‹ Experience», Indietro del telefono.
- [ ] «Le sue risposte» con il titoletto sopra ogni domanda e «Come muoverti». Con «i risultati migliori» alla 4: «Lascia che giudichi dopo la prova.» Con «quali
      vantaggi potrei avere» alla 6: il testo nuovo.
- [ ] Una persona con le risposte vecchie: si leggono ancora con le loro domande. **Prima** di riaprire il suo invito.
- [ ] «L'ho aperto io», poi il QR da un altro telefono: «Scambiamoci il numero» c'è lì, e non più su quello di prima.
- [ ] Unione con una scheda inventata (non si annulla).

**5. Il cambio delle domande**
- [ ] Un invito aperto con le domande vecchie, dallo stesso telefono: riparte dalla copertina, senza scelte segnate. Chi era già entrato dal link girato riparte
      dalla domanda 1.

**6. Per finire**
- [ ] Il testo ingrandito dalle impostazioni del telefono: niente tagliato, nessun pulsante coperto.
- [ ] La Lista e i contatti della settimana non sono cambiati. «Togli da Experience» per i nomi di prova.

## «Come muoverti»: i suggerimenti (testi approvati da Stefano il 24 dicembre 2026, si cambiano solo con il suo ok)

Tre righe, dalle risposte; in `app.js` `SUGGERIMENTI_EXP`, per versione delle domande. Pensati per una persona appena conosciuta. Niente domande
sulla salute, promesse di risultati o accenni a guadagni. La domanda 1 non si usa. Se ha risposto due volte valgono le ultime risposte.
- **Da cosa partire** (domanda 3): Nutrizione e benessere: «chiedi come si prende cura di sé ogni giorno.» · Bellezza: «chiedi com'è la sua routine
  e cosa cambierebbe.» · Cura della persona: «chiedi quali prodotti usa tutti i giorni.» · Cura della casa: «chiedi cosa usa per le pulizie e
  cosa non la convince.» · più di uno: «Ha scelto più ambiti: chiedi da quale vorrebbe iniziare.» Poi (domanda 5): «Proponi un prodotto solo.» ·
  «Proponi due o tre prodotti dello stesso ambito.» · «Parti da un prodotto che sta per finire.» · «Guardate insieme cosa compra in un mese.»
- **Come parlarne** (domanda 2, una o due): «Racconta un dettaglio concreto di come è fatto il prodotto.» · «Fai provare, invece di descrivere.» ·
  «Parla di costo per utilizzo, non solo di prezzo.» · «Guardate insieme l'etichetta.» · «Racconta l'azienda e da quanto usi i prodotti.» · «Di'
  quanto dura una confezione.» Poi (domanda 4): «Porta un conto semplice sul costo per utilizzo.» (non se alla 2 c'è già il prezzo) ·
  «Confronta con quello che usa già.» · «Ragiona già sui numeri: portali.» · «Lascia che giudichi dopo la prova.»
- **Il prossimo passo** (domanda 6): «Resta sui prodotti. Della modalità di acquisto parla solo se te lo chiede.» · «Prima la prova. Risentitevi dopo
  che l'ha usato e riparti da com'è andata.» · «Proponi una chiacchierata breve e spiega i vantaggi con un esempio.» · «Proponi un giorno e
  un'ora, entro un paio di giorni.»

**Versione 2 delle domande** (29 dicembre 2026): gli stessi testi per le risposte rimaste. Domanda 2: i primi tre. Domanda 4: «Porta un conto semplice sul costo per
utilizzo.» · «Confronta con quello che usa già.» · «Lascia che giudichi dopo la prova.» (i risultati migliori ora sono la terza risposta). Domanda 5: i primi tre.
Domanda 6: i primi due, poi il testo nuovo di Stefano «Proponi una chiacchierata breve, entro un paio di giorni, e spiega i vantaggi sugli acquisti con un esempio.»

## Da fare prima del rilascio (fase 9)

**Decisioni e documenti (Stefano, con il consulente)**
- [ ] Email per la privacy; informativa della landing con i titolari; `PRIVACY.md` (dati, scopo, tempi: 24 mesi dall'ultima cosa fatta).
- [ ] Testo definitivo del consenso (nuova versione: vedi sopra) e testo per il primo telefono, che oggi è solo un avviso senza casella.
- [ ] Chi è il titolare quando invita un altro Partner: lui, Stefano e Alessia, o insieme.
- [ ] Come si risponde a chi chiede di vedere o cancellare i propri dati (oggi: il Partner tocca «Togli da Experience»).
- [ ] Se la pagina debba dichiarare lo scopo commerciale (codice del consumo e regole Amway).
- [ ] Nell'informativa anche il numero del Partner e WhatsApp (`PRIVACY.md`).
- [ ] Le foto originali e il diritto di pubblicarle.

**Nel codice (Claude, con l'ok di Stefano)**
- [ ] Turnstile sulla landing, almeno per chi lascia i contatti.
- [ ] Informativa collegata alla landing e aggiornata nell'app.
- [ ] Experience nella versione semplificata dei primi 30 giorni.
- [ ] Correggere un numero scritto male dopo l'invio (oggi non si può), se dal collaudo risulta utile.
- [ ] Rivedere i limiti (20 per link, 5 l'ora, 30 al giorno) con l'uso vero.
- [ ] Risultati e Consigli: facoltativi, le risposte si leggono già nella scheda.
- [ ] Togliere «Versione di prova», `#prova` e `#prova-girato`; cancellare i dati finti.

**Il rilascio**
- [ ] Accendere l'interruttore generale: `settings` → `experience_per_tutti` = `true`. Per tornare indietro: `false` (i link si chiudono).
