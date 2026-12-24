# Growup Team — istruzioni per Claude

- Leggi prima `STATO.md` (a che punto siamo) e `METODO.md` (come lavoriamo e la tecnica usata).
- `ADMIN.md` elenca tutto quello che può fare un admin: aggiornalo quando aggiungi o togli una funzione da admin.
- Tutto in italiano. Prima il piano e l'ok di Stefano, poi il codice; una PR per consegna, la unisce Stefano.
- Lavora solo in `growup-team/`: le altre cartelle del repository non si toccano. Unica eccezione (Stefano, 24 dicembre 2026): `invito/`
  alla radice, la landing di Experience.
- **Experience** (24 dicembre 2026): piano, decisioni e testi in `EXPERIENCE.md`, da leggere prima di toccarla. È una prova solo per il
  profilo di Stefano e Alessia: il blocco sta nel database (`experience_abilitato`, 088), da controllare in ogni funzione nuova; per chi non
  è abilitato l'app resta identica. Risposte e contatti li vede solo il Partner. **Experience è a sé** (Stefano, 24 dicembre
  2026): le sue persone stanno in `experience_persone`, mai nella Lista, e niente di Experience compare o conta nel resto dell'app; l'integrazione
  si studierà dopo, non anticiparla. I consigli sul prospect sono ammessi solo nella pagina della persona dentro Experience («Come
  muoverti»), con i testi approvati da Stefano.
- **Chi usa l'app oggi** (24 dicembre 2026): il profilo admin e altri 2 profili che hanno già un telefono collegato. Al 12 novembre 2026 era
  solo Stefano, e nessun partner aveva ancora fatto il primo ingresso:
  entreranno tutti più avanti, prima alcuni tester e poi tutti. Non servono passaggi, adattamenti o migrazioni per
  utenti già esistenti; il primo ingresso (nuovi iscritti e partner in attività da anni) è l'esperienza più importante.
- **La pagina «Io» si chiama «Oggi»** (5 dicembre 2026, scelta di Stefano): nella scheda in alto e in tutti i testi che si
  vedono («Togli dalla scheda Oggi», «Rimetti nella scheda Oggi», «tolto dalla scheda Oggi»…; sempre «scheda Oggi», mai «pagina Oggi»). Nel codice, nei commenti e in queste note resta `io`
  (`st.vista === "io"`, `nascosta_io`, `togli-da-io`): quando qui si legge «Io» si intende la pagina Oggi.
- Sicurezza: RLS su ogni tabella, nel codice solo la chiave publishable, ogni regola nuova in `supabase/tests_rls.sql`.
- Il repository è pubblico: mai dati reali (nomi, codici Amway, numeri, codici d'invito) in file, test, commit o PR.
  Controlli di sicurezza in `SICUREZZA.md`.
- **Il principio di Stefano (4 dicembre 2026): l'app deve essere il più semplice possibile.** Solo le cose essenziali, chiare,
  in cui non ci si perde usandola. Niente riassunti, verifiche, elenchi o riquadri in più che confondono: prima di aggiungere
  qualcosa chiediti se serve davvero e se si può togliere qualcos'altro; se un'idea aggiunge una schermata o un riquadro, non
  proporla a meno che Stefano non la chieda.
- L'app non dà suggerimenti nelle schermate di tutti i giorni: mostra dati, percorso e mancanze. Eccezioni, che si
  aprono solo a richiesta: il riquadro «Come arrivarci» (pagina Obiettivo e scheda partner), chiuso finché non lo si
  apre, e **«Il mio mese»** (dal 5 dicembre 2026 al posto della Verifica: sotto-schede «Il mio giorno» / «Il mio mese» della
  scheda Oggi, nella striscia sopra la barra in basso), con, in quest'ordine, l'anello dei VP con la tappa e i numeri della settimana, le abitudini, la serie, la
  tabella Stabilità CL21 con «Su cosa lavorare», il diario, «In corso» (chi è in corso senza un giorno nei prossimi 7: i prossimi
  giorni stanno in «Prossimi 7 giorni» di Oggi), «La mia analisi» in fondo (nel
  percorso di partenza «Il mio mese» mostra la Verifica di prima). **La scheda Oggi** (5 dicembre 2026, fuori dal percorso
  di partenza) risponde a «chi sento oggi e perché» in circa una schermata a 360 px: in cima una striscia di numeri
  (`vStrisciaOggi`: VP e data della mappa, per i leader VP di gruppo e %, contatti e piani della settimana sull'obiettivo,
  la serie in settimane) che apre «Il mio mese»; poi **una lista sola** (`righeOggi` / `vListaOggi`): l'appuntamento in
  cima e la riga grigia come prima, poi al massimo 5 righe e «Altre N ›», in quest'ordine: in ritardo → gruppo (i motivi
  di «Da seguire oggi», le persone che aiuti, le linee vicine) → clienti → Lista → complimenti. Subito dopo gli appuntamenti in
  ritardo, fuori dal conto delle 5 e mai in «Altre N», una riga per ogni casella della strategia da costruire («Nuovo in
  profondità», «Nuova linea frontale»: lo stesso riquadro della card, `vCasella`, con «Lista ›»; `caselleOggi`, 9 dicembre 2026). Ogni persona una volta
  sola, il motivo sotto il nome (sempre intero: se serve va su due o più righe, mai tagliato; si taglia con «…» solo il nome; per un
  appuntamento sulla prima riga tipo e scopo e sotto la nota intera, che va a capo: `vNotaAgenda`, 12 dicembre 2026, decisione E), le azioni di sempre (Fatto, × «Togli dalla scheda Oggi»; «Più tardi» resta
  sull'appuntamento in cima, per gli altri c'è l'agenda nella scheda della persona). Le abitudini in una riga a parte
  (non contano nelle 5), «N su M fatte» sotto la lista; vuota: «Oggi nessuno da sentire. Scegli qualcuno dalla tua
  Lista ›». In fondo alla lista una riga **«Prossimi 7 giorni»** (`vProssimiSette`, 9 dicembre 2026) che si apre su 7 righe
  chiuse, una per giorno da domani («Gio 10 dic · 2 cose» / «… · niente in agenda»: i giorni vuoti sono una riga sottile,
  piccola e grigia, contrasto AA, non toccabile, 9 dicembre 2026); un giorno aperto mostra solo le cose da
  fare (ora e nome sulla prima riga, il motivo sotto, intero, come nella lista: appuntamenti e passi in agenda con ora, nome e per cosa; clienti che quel giorno entrano tra quelli da sentire; l'ultimo
  giorno per il primo ordine di un nuovo che segui: `cosePrevisteIl`), ognuna apre la scheda; niente numeri né riepiloghi.
  **La scheda dice perché è stata aperta** (9 dicembre 2026): aperta da una riga di Oggi o di «Prossimi 7 giorni», in cima una
  riga «Oggi · motivo» / «Dom 13 dic · motivo» con i segni della lista (! ambra, ✓ verde, niente per gli appuntamenti) e la
  scheda già scorsa sulla card del motivo, se c'è (`vPerche`, `CARD_PERCHE`); da Persone, Gruppo o avvisi no. Solo in memoria.
  In fondo una cosa sola (la domanda del giorno o «Per iniziare», `vInFondo`). Le azioni del Seguimi («Da fare
  oggi») entrano nella stessa lista solo per chi ha scelto «Seguimi giorno per giorno» nel **Profilo** (dove c'è anche
  la scelta di condividere con l'upline). Nel percorso di partenza la scheda Oggi resta quella di prima. **Regola**: la scheda Oggi
  sta in circa una schermata a 360 px, al massimo una e mezza (lo controlla la sezione 141 dei test con Giulia «Due mesi
  dopo» e i Valenti: niente doppioni; nome, etichetta e «Fatto» non vanno a capo, il motivo sì, 9 dicembre 2026; il test gira alle
  10 di oggi: che i Valenti della prova con un appuntamento in cima superino la schermata e mezza va bene, deciso da Stefano il
  13 dicembre 2026). Una cosa nuova per la scheda Oggi va in «Il mio mese», nella
  scheda della persona o come motivo di una riga, non in un riquadro in più. Misure e come tornare indietro: `STATO.md`,
  «La scheda Oggi semplice». L'«Analisi della persona» è una pagina a parte, aperta solo a richiesta (da «Il mio mese» e dalla scheda
  partner): solo dati, senza calcoli né consigli.
  Eccezione voluta da Stefano (13 novembre 2026): **«Da seguire oggi»** in «Oggi» (dal 5 dicembre 2026 righe della lista unica), solo per chi ha qualcuno sotto
  (`haPartnerSotto`): le persone che segue e che oggi hanno un motivo, compreso **un complimento da fare**. Mostra solo il
  fatto (chi e perché), mai come fare; il testo non deve far credere che contatti o piani facciano ottenere la percentuale.
  **Il «Fatto» della scheda Oggi** (12 dicembre 2026, decisioni B e C di Stefano, 085): il Fatto sui motivi di Oggi (Da seguire
  oggi, «La aiuti», «! Vicina») e il giorno in cui l'app vede un complimento la prima volta stanno nel database (`oggi_fatti`:
  chi segna, la persona, il tipo di motivo da un elenco fisso, il giorno; niente nomi né testi; righe solo di chi segna), mai solo
  sul telefono. Quando torna (`ritornoFatto`): i fatti già accaduti (complimenti, «sotto i 50», «non fatto nei 30 giorni»,
  partenza completata, percentuale più alta) mai più, «Fatto.»; i motivi con una scadenza (primo ordine, vicino alla soglia negli
  ultimi 10 giorni del mese, l'incontro di oggi) l'ultimo giorno o prima se una mappa nuova cambia l'esito, mai dopo, e Fatto
  l'ultimo giorno non torna («Fatto. Te lo ricordo l'ultimo giorno, il 17 dicembre, o prima se arriva una mappa nuova.»); quelli
  in corso («Non aggiorna», incontro o obiettivo non ancora fatti) dopo 7 giorni salvo una novità; «La aiuti» per oggi. Un motivo
  nuovo va aggiunto a `MOTIVI_FATTO` (app.js) e al vincolo della tabella con una migrazione.
  Eccezione voluta da Stefano (18 novembre 2026): **«La tua strategia»** a partenza completata, dal 5 dicembre 2026
  nella **scheda Obiettivo**, dopo la tappa che vale la cifra e prima di «Il modello da duplicare» (ogni collegamento alla
  strategia porta lì; «Oggi per la tua strategia», i binari, non c'è più e i suoi motivi vanno nella lista di Oggi): le caselle di
  lavoro proposte dalla mappa (nuove linee frontali, persone da aiutare a fare il Path to Bronze, nuovi in profondità).
  Nella card niente premi, niente cifre in euro, niente proiezioni. **Vista da leader** (5 dicembre 2026): chi ha dichiarato
  il 21% o più (`vistaLeader`, conta la qualifica dichiarata) vede le linee sui 10.000 VP di gruppo della linea, con la
  percentuale della persona frontale e i suoi mesi al 21% nel Performance Year, al posto di «/ 100 VP». Come tornare alla Io di prima:
  `TORNARE-INDIETRO-STRATEGIA.md`.
  Eccezione voluta da Stefano (20 novembre 2026), accanto a «Come arrivarci»: **«Come aiutarlo a qualificare»** nella scheda
  partner (si apre toccando una persona nell'elenco delle linee della card «La tua strategia», o dal Gruppo): la strategia
  calcolata per quella persona con la stessa funzione (`strategia(null, pid)`), solo dai dati della mappa: la sua
  situazione, la sua prossima tappa vera, cosa manca con i numeri e la strada consigliata con la logica delle caselle. Le
  caselle salvate da quella persona non si vedono mai (restano solo sue); niente cifre in euro, niente proiezioni.
  Eccezione voluta da Stefano (29 novembre 2026): **«Il modello da duplicare»** nella pagina Obiettivo, subito prima di «Il tuo
  percorso fino a Diamante» (`vModelloDuplicare`): il disegno fisso del Path to Bronze (Tu e 3 persone con la soglia del Path
  to Bronze ciascuno) e la frase di Stefano «…Insegnalo alle tue 3 e loro alle loro: duplicando questo modello costruisci la
  strada verso ciò che vuoi.», identica. Colori neutri (è un modello, non uno stato), niente dati della persona, niente euro,
  niente pulsanti né animazioni. Si vede anche nella versione semplificata, subito prima di «Vedi tutto il percorso» (in vista anche
  a percorso chiuso).
  Subito sotto (9 dicembre 2026, scelta di Stefano) **«La tua struttura reale»** (`vStrutturaReale`): lo stesso schema con i
  numeri veri, solo dalla mappa del mese in corso (data sotto il titolo), disegnato come una gerarchia che scorre di lato (app
  v175): «Tu» in alto, al centro e fermo, con i VP personali; sotto una riga sola che scorre con il dito, con la barra che scorre
  insieme ai frontali (sotto «Tu» c'è sempre); trascinarla non cambia scheda (`data-no-swipe`, v176). Un pallino neutro da 70 px per ogni linea frontale della mappa (dentro i VP di
  gruppo della linea con due decimali, «2.620,45», sempre su una riga, il carattere si riduce da 10.000 in su ma mai sotto gli
  11 px; sotto il nome intero su due righe, mai tagliato), colonne da 96 px, dal più alto; le linee a 0 VP in fondo, più chiare
  (contrasto AA). Se non stanno nello schermo il bordo destro sfuma e sotto c'è «N linee frontali · scorri →», altrimenti sono
  centrate. In «La tua struttura reale» **tutti i VP hanno due decimali** (`num2`). Un pallino apre la scheda; «Scegli le linee»
  apre un foglio con un interruttore «Mostra nello schema» per ogni linea (niente occhio sbarrato né «Linee nascoste (N)»):
  vale solo per lo schema, le scelte stanno nel database (078, solo del partner) e si cancellano da sole se la linea esce dalla
  mappa. Nessuna persona in profondità, niente euro, premi o animazioni. Senza la mappa del mese o senza linee la card non c'è;
  si vede anche nella versione semplificata. **Totale e percentuali** (10 dicembre 2026): in alto a destra «8.756,73 VP · 21%»
  (gli stessi numeri della striscia di Oggi, `numeriMese`) con sotto «mappa del …»; dentro ogni pallino, sotto i VP, la
  percentuale della linea con la tabella delle percentuali (`pctLinea`, sui VP della mappa), «21% ✓» in verde dalla soglia
  più alta in su (`lineaQualificata`); niente «mancano» sotto i pallini (non ci sta a 360 px, scelta di Stefano).
- **La barra in basso** (11 dicembre 2026, app v191): Oggi · Persone · Gruppo · Obiettivo (per chi ha Experience accesa 5 voci, con
  Experience dopo Persone: `sezioniNav()`, 24 dicembre 2026), fissa in fondo, icona e nome sempre
  visibili, la sezione accesa in pesca con l'icona piena e il nome in grassetto (`vNav`, `vSelettore`, `ICONE_NAV`). Le
  sotto-schede (Il mio giorno · Il mio mese; Lista · Clienti · Target) stanno in una striscia fissa subito sopra, solo dove
  ci sono (`vSottoschede`); in alto resta solo il titolo, che scorre via. Ogni sezione ricorda l'ultima sotto-scheda; toccare
  la sezione accesa riporta in cima; con la tastiera aperta le barre spariscono (`body.tastiera`); i fogli le coprono. «+
  Contatto / + Piano / + Ordine» stanno in fondo a «Il mio giorno», bianchi come prima (non fissi). Il gesto tra le sezioni
  segue l'ordine della barra. Una cosa nuova che resta fissa in basso deve stare sopra la barra (`--nav-h`, `--sotto-h`).
- **La scheda partner si apre sopra la sezione di partenza** (10 dicembre 2026): in basso resta accesa la sezione da cui si è
  aperta (Oggi, Obiettivo, Persone, Gruppo), in cima «‹ Oggi» / «‹ Obiettivo» / «‹ Il mio gruppo»; chiudendola (anche con Indietro
  o il gesto) si torna lì allo stesso punto (`st.schedaDa`, `chiudiScheda`). Le schede di Lista e Clienti restano in Persone;
  aperte da Oggi hanno in cima «‹ Oggi», che riporta a Oggi allo stesso punto (`st.personaDa`, `tornaPersona`, 11 dicembre 2026).
  **Uno scorrimento di lato dentro un elemento che scorre non fa mai scattare i gesti dell'app** (`scorreDiLato`): ogni nuova
  tabella o riga che scorre di lato è già coperta, senza `data-no-swipe`.
  **Con un dito sullo schermo la pagina non si ridisegna** (12 dicembre 2026, punto 2): un ridisegno che arriva da solo (dati
  caricati dopo) aspetta che il dito si alzi (`ditoSulloSchermo`, al massimo 4 secondi); ridisegnando la stessa pagina le tabelle
  e le righe che scorrono di lato (`SCORRONO_DI_LATO`) restano dove erano. Una nuova riga che scorre di lato con una classe
  diversa va aggiunta a `SCORRONO_DI_LATO`.
- **L'appuntamento in cima a Io** (4 dicembre 2026): un appuntamento di oggi con l'ora (Lista o Clienti) sale in cima quando parte
  il suo promemoria (tra 30 minuti e 2 ore prima), resta in cima a ora passata finché non si tocca Fatto o Più tardi; prima, una
  riga grigia sopra «La prossima cosa». Motivo neutro, mai la stessa persona due volte. Una sola regola: `appuntamentoOggi()`.
- **Il motivo di un appuntamento si legge sempre tutto** (12 dicembre 2026, punto 6 e decisione E di Stefano, come il «motivo sempre
  leggibile» del 9 dicembre): ovunque compare un appuntamento (in cima a Oggi, righe di Oggi, «Prossimi 7 giorni», riquadro «In
  agenda» della scheda di Lista e Clienti) sulla prima riga tipo e scopo («WhatsApp · fissare il piano»), sotto la nota intera
  che va a capo su più righe, mai tagliata con «…» (`notaDi`, `vNotaAgenda`, `.prossima-nota`). È un'eccezione alla regola «a 360
  px non va a capo», come il motivo sotto il nome in Oggi e «Nuovo» nel Gruppo; nome, etichetta e «Fatto» restano su una riga.
- **Versione semplificata per chi inizia**: nei primi 30 giorni del percorso di partenza una parte dell'app si nasconde
  («Il mio mese», Storico, percorso completo dell'Obiettivo, Gruppo senza partner sotto). La regola sta
  in una sola funzione, `versioneSemplice()` in `app.js`: ogni cosa nuova da nascondere a chi inizia passa da lì. Si
  nasconde e basta (niente lucchetti, niente database); admin, avviati e chi ha finito il percorso vedono tutto.
- **Il primo ordine e l'iscrizione pagata** (12 dicembre 2026, decisione di Stefano, 083): il primo ordine va sempre fatto; i 30
  giorni servono solo per non pagare i 40 € di iscrizione (e per i complimenti). `primi_ordini` resta scritta solo dal database
  dalla mappa (073-074): nessuno la modifica dall'app. In più c'è la tabella separata `iscrizioni_pagate`, «Ha pagato
  l'iscrizione», segnata a mano da sponsor e upline (Azioni della scheda; la persona la vede e basta; mai altre linee). Con il
  segno l'esito è «pagata» (`esitoPrimoOrdine`, `primo_ordine_esito`) e sparisce tutto quello che riguarda i 30 giorni
  (giorni, VP / 50, ambra, «!», preavviso, «non fatto», «sotto i 50», complimenti): la tappa e la fase 3 restano aperte
  finché la mappa non porta il primo ordine (`TESTO_PAGATA`). Dopo il primo ordine, fino al giorno 30, nel Gruppo «Nuovo · ordine
  fatto» neutra, senza ✓ verde (confermato da Stefano il 13 dicembre 2026). Annullato il segno, tutto torna come prima secondo la mappa.
- **Il perché** (12 dicembre 2026, decisione D di Stefano, 084): il perché di una persona lo vede solo lei. Per chi non usa l'app,
  chi la segue in «I miei nuovi» segna nel suo percorso «Ne avete parlato» con la data e, se vuole, una nota (al massimo 300
  caratteri) con il perché: la vede solo chi l'ha scritta (è nella sua riga di `nuovi_seguiti`), non va nella copia dei dati né
  negli avvisi; il passo conta come fatto in «I miei nuovi». Quando la persona entra nell'app scrive il suo perché. Nessun avviso
  sui dati di salute vicino alla nota (deciso da Stefano il 13 dicembre 2026: non va aggiunto).
- **Le mappe dei mesi chiusi** (4 dicembre 2026): Amway non le cambia più, quindi il mese di una mappa lo decide solo il report
  («Mese di competenza») e **non esiste nessun termine del giorno 5**: niente testi, scadenze o conti alla rovescia sul giorno 5.
  La mappa di chiusura (di quel mese, scaricata dal 1° del mese dopo) si importa in qualsiasi giorno; se c'è già, un nuovo import
  non cambia niente e non ripete avvisi: «Mappa di novembre già presente: nessuna novità» (`mappa_chiusura_presente`, 076). Il
  promemoria «! Manca la mappa di chiusura di …: importala quando puoi» lo vede **solo l'admin** (`vPromemoriaChiusura`), senza
  date; gli altri partner non vedono promemoria di import.
- **La qualifica di un mese viene solo dalla mappa** (13 dicembre 2026, regola F e scelta b di Stefano, 086): la mappa Amway non ha
  una colonna con la qualifica («Qualifica Amway Partner» è il livello di profondità), quindi il nome viene dalla sua «Percentuale
  di bonus» e dai parametri di struttura di quel mese, mai dalla tabella dei requisiti sui VP di gruppo: al 21% «Argento 21%» se il
  mese è da Argento (038: nessuna linea al 21%, cioè 10.000 VP propri; due o più linee al 21%; oppure una e almeno 4.000 VP di
  gruppo rimanenti), altrimenti solo «21%»; al 9-18% la tappa con quella percentuale (Bronze Foundation / Builder) se ci sono i
  VP personali e le linee frontali con i VP minimi, altrimenti solo la percentuale. **Sopra la qualifica del mese vale quella
  annuale** (Stefano, 13 dicembre 2026: «quella è la qualifica, la percentuale si vede già»): nel mio storico, dal mese in cui
  nell'anno fiscale si arriva a 3 mesi da Argento compare «Oro», da 6 «Platino», e così via (`qualificaPY`); lo stesso per ogni
  persona nello storico del gruppo (`qualificaNelMese`, `contaPYDi`: dalle sue mappe dal 9% in su). Una regola sola, uguale in due posti: `qualificaDa` in `app.js` (il mio storico,
  anche il mese in corso) e `qualifica_mappa` nel database (storico del gruppo, `calcola_mese`). Nel database una linea conta al 21%
  solo se la persona sta sotto chi ha la mappa (`sotto_di`, 087).
