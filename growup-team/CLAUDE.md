# Growup Team — istruzioni per Claude

- Leggi prima `STATO.md` (a che punto siamo) e `METODO.md` (come lavoriamo e la tecnica usata).
- `ADMIN.md` elenca tutto quello che può fare un admin: aggiornalo quando aggiungi o togli una funzione da admin.
- Tutto in italiano. Prima il piano e l'ok di Stefano, poi il codice; una PR per consegna, la unisce Stefano.
- Lavora solo in `growup-team/`: le altre cartelle del repository non si toccano.
- **Chi usa l'app oggi** (12 novembre 2026): solo Stefano (admin). Nessun partner ha ancora fatto il primo ingresso:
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
  apre, e **«Il mio mese»** (dal 5 dicembre 2026 al posto della Verifica: pulsanti «Oggi» / «Il mio mese» in cima alla
  scheda Oggi), con, in quest'ordine, l'anello dei VP con la tappa e i numeri della settimana, le abitudini, la serie, la
  tabella Stabilità CL21 con «Su cosa lavorare», il diario, i prossimi giorni e in corso, «La mia analisi» in fondo (nel
  percorso di partenza «Il mio mese» mostra la Verifica di prima). «Da fare oggi» (le azioni del Seguimi) compare in «Oggi»
  solo per chi ha scelto «Seguimi giorno per giorno» nel **Profilo** (dove c'è anche la scelta di condividere
  con l'upline). L'«Analisi della persona» è una pagina a parte, aperta solo a richiesta (da «Il mio mese» e dalla scheda
  partner): solo dati, senza calcoli né consigli.
  Eccezione voluta da Stefano (13 novembre 2026): **«Da seguire oggi»** in «Oggi», solo per chi ha qualcuno sotto
  (`haPartnerSotto`): le persone che segue e che oggi hanno un motivo, compreso **un complimento da fare**. Mostra solo il
  fatto (chi e perché), mai come fare; il testo non deve far credere che contatti o piani facciano ottenere la percentuale.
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
- **L'appuntamento in cima a Io** (4 dicembre 2026): un appuntamento di oggi con l'ora (Lista o Clienti) sale in cima quando parte
  il suo promemoria (tra 30 minuti e 2 ore prima), resta in cima a ora passata finché non si tocca Fatto o Più tardi; prima, una
  riga grigia sopra «La prossima cosa». Motivo neutro, mai la stessa persona due volte. Una sola regola: `appuntamentoOggi()`.
- **Versione semplificata per chi inizia**: nei primi 30 giorni del percorso di partenza una parte dell'app si nasconde
  («Il mio mese», Storico, percorso completo dell'Obiettivo, Gruppo senza partner sotto). La regola sta
  in una sola funzione, `versioneSemplice()` in `app.js`: ogni cosa nuova da nascondere a chi inizia passa da lì. Si
  nasconde e basta (niente lucchetti, niente database); admin, avviati e chi ha finito il percorso vedono tutto.
- **Le mappe dei mesi chiusi** (4 dicembre 2026): Amway non le cambia più, quindi il mese di una mappa lo decide solo il report
  («Mese di competenza») e **non esiste nessun termine del giorno 5**: niente testi, scadenze o conti alla rovescia sul giorno 5.
  La mappa di chiusura (di quel mese, scaricata dal 1° del mese dopo) si importa in qualsiasi giorno; se c'è già, un nuovo import
  non cambia niente e non ripete avvisi: «Mappa di novembre già presente: nessuna novità» (`mappa_chiusura_presente`, 076). Il
  promemoria «! Manca la mappa di chiusura di …: importala quando puoi» lo vede **solo l'admin** (`vPromemoriaChiusura`), senza
  date; gli altri partner non vedono promemoria di import.
