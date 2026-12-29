# Growup Team — a che punto siamo

Ultimo aggiornamento: 29 dicembre 2026. Da leggere all'inizio di ogni nuova sessione con Claude Code.
Il metodo e la tecnica usati (da riusare per altre app) sono in `METODO.md`.


## Experience, i controlli finali della landing nuova (29 dicembre 2026, passo 11.3, app e database non toccati)

Sicurezza, privacy, Safari e sito pubblicato: nessun problema (`SICUREZZA.md`). **Resta** il collaudo dai telefoni: lista rifatta in `EXPERIENCE.md`. Corretti tre test che
dipendevano dal giorno, l'app era giusta: 117 (a fine dicembre l'appuntamento cade nell'anno dopo e la scheda dice l'anno), 132 (la scadenza di un invito, «Aperto fino al
5 gennaio», scambiata per il vecchio termine del giorno 5), 161 (a fine mese in Oggi salgono altre persone: ora gira sempre il 10, come la 148).

## Experience, testi e domande versione 2 (29 dicembre 2026, passo 11.2, app v213, migrazione 096)

Nella landing i testi nuovi di Stefano, «circa 2 minuti» e le domande versione 2 (tre risposte ciascuna, quattro alla 3; una sola scelta tranne la 3). Un percorso
iniziato con le domande vecchie riparte dall'inizio. Nell'app: le risposte della versione 1 si leggono sempre con le loro domande e i loro consigli; un titoletto sopra
ogni domanda; il messaggio di WhatsApp dice «2 minuti». La 096 cambia solo `experience_risposte_valide`: accetta anche la versione 2.
**La 096 è applicata al database vero** (29 dicembre 2026, con l'ok di Stefano, prima di unire la PR): funzione identica al file, chiusa da fuori, inviti e risposte
che c'erano intatti.
**Test**: sezioni 171, 176, 177 (tutte le combinazioni), 182 (percorso vecchio), «096» in `tests_rls.sql`, `experience-vero.mjs`, `experience-safari.mjs`. Il controllo
«091: Laura non va nella copia dei dati» ora cerca il numero intero: con quattro cifre a volte falliva per caso.
**Per tornare indietro**: Revert della PR, poi `096_experience_domande2_togli.sql`.

## Experience, i colori nuovi della landing (29 dicembre 2026, passo 11.1, app e database non toccati)

Nella landing `invito/`: fondo bianco, riquadri blu, rosso solo per andare avanti; errori in un riquadro loro; icona e immagine del link nuove
(`img/anteprima-blu.jpg`). Con il testo ingrandito «growup.» e «Indietro» non si spezzano più e l'errore di invio non copre i pulsanti. Testi e domande
cambiano nel passo 11.2, qui sopra. Tabella dei colori e decisioni in
`EXPERIENCE.md`. **Test**: sezione 181 (colori, contrasti, 390 e 360 px, testo ingrandito), `experience-safari.mjs`. **Per tornare indietro**: Revert della PR.

## Experience, i controlli finali dello scambio del numero (25 dicembre 2026, passo 10.5, app e database non toccati)

Sicurezza: nessun problema nuovo (`SICUREZZA.md`). Privacy: Experience e il numero del Partner sono in `PRIVACY.md`. Safari: prova nuova
`test/e2e/experience-safari.mjs`, 21 controlli superati. **Resta** il collaudo dai telefoni veri (lista in `EXPERIENCE.md`). A parte, 3 controlli della
scheda Oggi (148 e 149) fallivano: l'app è giusta, dipendeva dal giorno. Negli ultimi 10 giorni del mese Marisa, nella prova, può essere vicina a
una percentuale e il suo motivo cambia. Ora quei due test girano sempre il 10 del mese.

## Experience, «Scambiamoci il numero» (25 dicembre 2026, passo 10.4, app v212, database non toccato)

Nella landing un riquadro bianco sotto quello verde, e nella pagina finale, solo sul primo telefono arrivato dal QR: apre la chat del Partner con il testo
scritto. Nell'app cambia solo il segno per l'anteprima (`experience.miei`: se l'invito ha il numero, mai il numero). Restano i controlli finali (10.5): Safari,
telefoni veri, privacy. **Test**: sezione 180, `experience-vero.mjs`; anteprime `180-*.png`. **Per tornare indietro**: Revert della PR.

## Experience, il numero del Partner e il segno nel QR (25 dicembre 2026, passo 10.3, app v211, migrazione 095)

Accanto alla firma «Il tuo WhatsApp», facoltativo. Il QR porta un segno che il link non ha; il database dà il numero solo al primo telefono arrivato dal
QR. La pagina riceve il numero ma **non lo mostra ancora**: il pulsante «Scambiamoci il numero» è il passo 10.4. **La 095 è applicata
al database vero** (25 dicembre 2026, con l'ok di Stefano): funzioni identiche al file, da fuori tutto chiuso, i 2 inviti che c'erano intatti. **Test**: «095» in `tests_rls.sql`, sezione 179, `experience-vero.mjs`. **Per tornare indietro**: Revert della PR,
poi `095_experience_numero_togli.sql`.

## Experience, «Invia a un'altra persona» (25 dicembre 2026, scelta di Stefano, app e database non toccati)

Nella landing `invito/`, per tutti: scritta piccola in copertina e sotto il modulo dei contatti, pulsante pieno nella pagina finale. Condivide un
testo fisso con lo stesso link, mai un nome; senza condivisione copia. «Guarda più tardi» fa quello di prima, ora sta sotto il riquadro verde.
Prossimo passo: il numero del Partner e il segno nel QR (10.3 in `EXPERIENCE.md`), con migrazione. **Test**: sezione 178, anteprime `178-*.png`.
Il motore di Safari non è stato provato in questa consegna: da fare nei controlli finali (10.5). **Per tornare indietro**: Revert della PR.

## Experience, «Come muoverti» (24 dicembre 2026, testi di Stefano, app v210, database non toccato)

Nella pagina della persona, sopra «Le sue risposte», tre righe ricavate dalle risposte: da cosa partire, come parlarne, il prossimo passo.
Solo per chi ha finito le domande. I testi sono in `EXPERIENCE.md` e in `SUGGERIMENTI_EXP`. **Test**: sezione 177, con tutte le combinazioni.
Anteprime `177-*.png`. **Per tornare indietro**: Revert della PR.

## Il messaggio di WhatsApp di Experience (24 dicembre 2026, scelta di Stefano, app v209, database non toccato)

«Ciao, sono [firma]. Come d'accordo ti mando il link: 3 minuti, quando ti è comodo. [link]», per WhatsApp e Condividi; «Copia» copia solo il
link. Il nome è la firma dell'invito. **Test**: sezione 172. **Per tornare indietro**: Revert della PR.

## Experience a sé (24 dicembre 2026, scelta di Stefano, app v208, migrazione 094)

**In questa fase Experience è separata dal resto dell'app**; l'integrazione si studia dopo (`EXPERIENCE.md`).
- **Le persone di Experience stanno solo lì** (`experience_persone`): non entrano nella Lista, non contano come contatti né nei 30 nomi, e
  l'upline non le vede nemmeno nei numeri. Mandare un invito segna solo la data.
- **L'elenco «Le persone»** mostra tutti, anche chi è arrivato dal link girato. Toccando si apre la **pagina della persona**: ✎, stato,
  contatti, da quale invito arriva, consenso, QR e link, «È una persona che ho già qui», «Le sue risposte», «Togli da Experience».
- **Le schede di Lista e Clienti tornano com'erano** prima della fase 7.
- **I suggerimenti** andranno nella stessa pagina, sopra le risposte.
**Database vero**: 094 applicata il 24 dicembre 2026 con l'ok di Stefano. Ha copiato in Experience le
persone già invitate, con lo stesso id e senza le note; quelle nella Lista sono rimaste lì con i loro passi.
**Test**: sezioni 172-176 rifatte, controlli «094» in `tests_rls.sql`, `experience-vero.mjs` con il controllo che niente finisca nella Lista.
**Per tornare indietro**: Revert della PR, poi `094_experience_a_se_togli.sql` (le persone di Experience entrano nella Lista).

## Experience, fase 8: il controllo finale (24 dicembre 2026, app e database non cambiati)

- **Safari**: le sezioni 170-176 provate anche con WebKit, il motore di iPhone. Tutto bene; i gesti con il dito (170) lì non si possono
  simulare, e «Refused to apply a stylesheet» compare solo quando lo strumento fa una schermata.
- **Le funzioni vere**: `test/e2e/experience-vero.mjs`, il giro di Massimo e Laura su Chrome e Safari contro le funzioni del database su un
  Postgres locale: 24 controlli, con 12 telefoni insieme, lo stesso numero da due telefoni nello stesso istante, testi ostili e la notifica.
- **Database vero**: da fuori si possono chiamare solo le tre funzioni della landing; tabelle chiuse. Avvisi di Supabase: solo quelli attesi.
- **Leggibilità** della landing: contrasti tutti oltre la soglia, testo ingrandito senza niente che esce di lato.
- **Nessun difetto nuovo trovato.** Resta il **collaudo dai telefoni** (al momento del controllo sul database vero non c'era nessun invito): la
  lista è in `EXPERIENCE.md`, insieme a quella del rilascio.

## Experience, fase 7: la scheda della persona (24 dicembre 2026, app v207, migrazione 093)

- **«Le sue risposte»**: nella scheda (Lista e Clienti) le 6 domande con quello che ha scelto, senza consigli.
- **Da dove arriva**: «Dall'invito di Massimo · Apri Massimo», la data del consenso e, se è diverso dalla scheda, quello che ha scritto.
- **«È una persona che ho già in lista»**: solo per chi è arrivato dal link girato come persona nuova e non ha ancora passi. Si sceglie chi
  è, si conferma, e resta la scheda che c'era: campi vuoti riempiti, note in fondo, agenda solo se mancava, risposte e consenso. Non si annulla.
- **«‹ Experience»**: la scheda aperta da Experience resta in quella sezione (titolo e voce accesa) e ci torna, anche con il gesto e con
  Indietro. Dalla Lista tutto come prima.
**Database vero**: 093 applicata il 24 dicembre 2026 con l'ok di Stefano.
**Test**: sezione 176 nuova e controlli «093» in `tests_rls.sql`. Anteprime `176-*.png`.
**Per tornare indietro**: Revert della PR, poi `093_experience_scheda_togli.sql`.

## Experience, fase 6: la notifica «persona nuova» (24 dicembre 2026, app v206, migrazione 092)

Quando qualcuno entra dal link girato, sul telefono di chi ha invitato arriva «Growup · Experience» / «Una persona nuova è arrivata da un
tuo invito.», senza nomi, entro 5 minuti. Il tocco apre Experience. Più persone prima dello stesso giro: una notifica sola. Niente
notifica quando qualcuno finisce le domande (scelta di Stefano). `avvisa()` non si tocca.
**Database vero**: 092 applicata il 24 dicembre 2026 con l'ok di Stefano.
**Test**: sezione 175 nuova e controlli «092» in `tests_rls.sql`.
**Per tornare indietro**: `092_experience_notifica_togli.sql`, poi Revert della PR.

## Experience, fase 5: il link girato (24 dicembre 2026, app v205, migrazione 091)

Chi apre l'invito da un altro telefono scrive nome e almeno un contatto, spunta il consenso e risponde alle stesse 6 domande. Entra nella
Lista di chi ha invitato, «In lista», senza contare come contatto.
- **Nell'app**: in cima a Experience «Persone nuove» con «Fatto», e il numero sulla barra, visibile da ogni pagina.
- **Numero già in Lista**: le risposte si collegano a quella persona e la sua scheda non cambia; il Partner legge cosa è stato scritto. A chi
  scrive la risposta è identica nei due casi.
- **Limiti**: 20 persone per link, 5 l'ora, 30 al giorno per Partner.
- Tolto chi aveva l'invito, chi era arrivato da lì resta («Da un invito che hai tolto»).
**Database vero**: 091 applicata il 24 dicembre 2026 con l'ok di Stefano.
**Test**: sezione 174 nuova (173 adattata) e controlli «091» in `tests_rls.sql`; il controllo «062» ora ammette `experience_entra`, l'unica
funzione che scrive i contatti. Anteprime `174-*.png`.
**Per tornare indietro**: Revert della PR, poi `091_experience_link_girato_togli.sql`.

## Experience, fase 4: il primo telefono e le risposte (24 dicembre 2026, app v204, migrazione 090)

Il link ora funziona. **Il primo telefono** che apre legge «Ciao Massimo!», risponde alle 6 domande e, riaprendo, continua da dove era;
le risposte partono solo con «Concludi». Nell'app l'invito diventa «Aperto» e poi «Ha finito le domande» (tornando sull'app si aggiorna).
- **Da un altro telefono** il nome non compare mai; per ora il link dice «non è disponibile» (i contatti con la fase 5).
- **Il telefono del Partner** vede un'anteprima e non segna «aperto». Su iPhone l'app sulla Home e Safari hanno memorie separate, quindi può
  non essere riconosciuto: per questo c'è «L'ho aperto io», finché nessuno ha risposto.
- **Le risposte si salvano ma nell'app non si leggono ancora** (fase 7).
- **Database** (090): `experience_risposte`, due colonne in `experience_inviti`, due funzioni per la landing (solo `anon`), una per «L'ho
  aperto io». Cambia una sola funzione di prima, `contatti_scadenze` (055): anche aver risposto conta nei 24 mesi.
**Database vero**: 090 applicata il 24 dicembre 2026 con l'ok di Stefano.
**Test**: sezione 173 nuova (171 adattata) e controlli «090» in `tests_rls.sql`. Anteprime `173-*.png`.
**Per tornare indietro**: Revert della PR, poi `090_experience_risposte_togli.sql`.

## Experience, fase 3: creare l'invito (24 dicembre 2026, app v203, migrazione 089)

«+ Nuovo invito»: si scrive il nome, la persona entra nella Lista e compaiono insieme QR e link, lo stesso invito. Se il nome c'è già
(`stessoNome`) si sceglie «Invita questa persona» o «È un'altra persona». WhatsApp, Condividi, Copia e «Fatto»: il primo tocco segna l'invio
e, solo se era «In lista», un contatto («Experience»); poi, quella volta sola, «Vuoi aggiungere altro su …?» con i campi di sempre.
QR e link si rivedono toccando la riga. Stati: «Da inviare», «Inviato» (gli altri con la fase 4).
- **Database** (089): `experience_inviti`, righe solo del proprietario; `experience_crea` e `experience_inviato` controllano l'interruttore;
  30 inviti al giorno. Tolta la persona, l'invito si cancella con lei.
- **Il QR** si disegna sul telefono con `lib/qrcode-2.0.4.js` (MIT, non modificata), caricata solo quando serve.
- **Il link di un invito vero** apre ancora «Questo invito non è disponibile»: si collega nella fase 4. Da non mandare a nessuno.
**Database vero**: 089 applicata il 24 dicembre 2026 con l'ok di Stefano.
**Test**: sezione 172 nuova e controlli «089» in `tests_rls.sql`; il QR letto con un lettore indipendente. Anteprime `172-*.png`.
**Per tornare indietro**: Revert della PR, poi `089_experience_inviti_togli.sql`.

## Experience, fase 2: la landing, solo grafica e testi (24 dicembre 2026, app non cambiata, database non toccato)

La cartella nuova `invito/` alla radice: copertina, 6 domande una per pagina, pagina finale, il modulo di chi arriva dal link girato e il
link non valido. Testi e proporzioni sono quelli del PDF, senza le parti che valgono solo per il PDF. **Non salva e non invia niente** (lo
vieta anche la CSP) e non legge le chiavi dell'app sul telefono. Si guarda con `invito/#prova` e `invito/#prova-girato` (nomi di esempio);
ogni altro indirizzo dice «Questo invito non è disponibile».
- «Continua» si accende con almeno una scelta; Indietro del telefono torna alla domanda prima; «Rivedi le risposte» riparte dalla prima.
- Titolo e anteprima del link propri, senza nomi (`img/anteprima.jpg`), e `noindex`.
- Il PDF usa Georgia: c'è su iPhone, non su Android, dove si usa Gelasio (stesse misure, licenza OFL in `invito/fonti/`).
- Foto prese dal PDF, 510×510: al rilascio gli originali.
**Test**: sezione 171 nuova. Anteprime `171-*.png`.
**Per tornare indietro**: Revert della PR.

## Experience, fase 1: l'interruttore e la barra a 5 voci (24 dicembre 2026, piano di Stefano, app v202, migrazione 088)

**Il piano, le decisioni, i testi e la lista «da fare prima del rilascio» sono in `EXPERIENCE.md`.** Experience è la sezione degli
inviti con la landing e le 6 domande. Per ora è una prova: la usa solo il profilo di Stefano e Alessia, con dati inventati.
- **L'interruttore sta nel database** (088): `experience_impostazioni`, spento per tutti; si accende solo sul database, con l'ok di
  Stefano (nel repository niente nomi né id). `settings.experience_per_tutti` (false) è l'interruttore generale del rilascio.
- **Chi è abilitato** vede 5 voci, Oggi · Persone · Experience · Gruppo · Obiettivo, e i gesti seguono la barra. **Gli altri** hanno le 4 voci
  di sempre, senza nessuna differenza; se la 088 non c'è o il database non risponde vale lo stesso.
- **La sezione** per ora ha «I miei inviti», vuota, e la **firma** («Un invito da …»): parte dalla prima parola del nome del profilo, si
  cambia una volta e resta su quel telefono, perché il profilo è di coppia.
**Database vero**: 088 applicata il 24 dicembre 2026 con l'ok di Stefano; interruttore acceso solo per il profilo admin, quello generale spento.
**Confronto del 24 dicembre 2026**: colonne, regole RLS e logica delle funzioni del database vero sono uguali al repository fino alla 087
(nel registro mancano 016-018, 041-044 e 068, ma ci sono). Oltre all'admin, altri 2 profili hanno già un telefono collegato.
**Test**: sezione 170 nuova e controlli «088» in `tests_rls.sql`. Nel giro completo del 24 dicembre fallisce il controllo «153: 0% a 0 VP
e sotto la prima soglia»: fallisce uguale anche prima di questa fase, i dati della versione di prova cambiano con la data. Sistemato il 24 dicembre: la
sezione 153 usa una data fissa (dal 23-24 del mese la linea finta al 15% passava al 18%); l'app non c'entrava. Anteprime `170-experience-light/dark.png`, `170-firma-light.png`.
**Per tornare indietro**: Revert della PR; `088_experience_interruttore_togli.sql` toglie la parte del database.

## «Come lo conosci?», Dettaglio e note nella scheda del cliente (19 dicembre 2026, punto 2 di Stefano, app v201, database non toccato)

Nella scheda del cliente la riga dei dati sotto il nome ora è «telefono · social · Come lo conosci? · dettaglio · abitudine ·
compleanno · codice cliente»: «Come lo conosci?» (`nomeFonte`, come nella Lista) e il Dettaglio solo se compilati. Le **note**,
prima visibili solo nella modifica, stanno in fondo alla prima card (dopo «Metti in agenda · Scrivigli · Rimanda · Compleanno»),
per intero e con gli a capo, come nella scheda della Lista, solo se ci sono. Niente altro cambia.
**Test**: sezione 169 nuova. Anteprime `169-cliente-dati-light/dark.png`.
**Per tornare indietro**: Revert della PR.

## «Come lo conosci?» nella scheda della Lista (19 dicembre 2026, punto 1 di Stefano, app v200, database non toccato)

Nella scheda di una persona della Lista (e del filtro Partner, che usa la stessa scheda) la riga dei dati sotto il nome ora è
«telefono · social · Come lo conosci? · dettaglio»: la scritta della scelta («Lo conoscevo», «Di recente», «Dai social», le
stesse del modulo: `nomeFonte`), prima del Dettaglio, solo se è compilata. Prima si vedeva solo aprendo la modifica. Niente altro
cambia (né la posizione delle cose, né i testi, né la modifica). Con tutti i dati la riga può andare su due righe a 360 px, come
già succedeva con un dettaglio lungo.
**Test**: sezione 168 nuova (i cinque casi, la modifica invariata). Anteprime `168-lista-fonte-light/dark.png`.
**Per tornare indietro**: Revert della PR.

## La qualifica di un mese solo dalla mappa (13 dicembre 2026, punto 5 di Stefano, regola F, scelta b, app v197, migrazione 086)

**Il problema**: nello storico settembre e ottobre 2026 avevano Percentuale 21% ma «Qualifica: Bronze Foundation 12%», novembre e
dicembre «Oro». La qualifica la calcolava l'app con la tabella dei requisiti sui VP di gruppo della mappa (che non contano le
persone al 21%, quindi sotto i 10.000 dell'Argento), e da tre mesi da Argento nell'anno fiscale la sostituiva con l'Oro annuale.
**Ora** (la mappa non ha una colonna con la qualifica: conta la «Percentuale di bonus» di quel mese):
- al 21%: «Argento 21%» se il mese è da Argento (regola della 038: nessuna linea al 21%, due o più, oppure una e almeno 4.000 VP di
  gruppo rimanenti), altrimenti «Qualifica: 21%»;
- al 9, 12, 15, 18%: il nome della tappa (Bronze Foundation / Builder) se ci sono i VP personali e le 3 linee frontali con i VP
  minimi, altrimenti solo la percentuale («Qualifica: 12%»); sotto il 9% o senza percentuale nessuna riga;
- **sopra vale la qualifica annuale** (correzione di Stefano del 13 dicembre, app v198: «quella è la qualifica, la percentuale si
  vede già»): dal mese in cui nell'anno fiscale si arriva a 3 mesi da Argento compare «Oro», da 6 «Platino» (`qualificaPY`, come
  prima). Con la v197 l'avevo tolta per sbaglio.
- **anche nello storico del gruppo** (Stefano, 13 dicembre, app v199): per ogni persona, toccando un mese, la qualifica annuale
  raggiunta nell'anno fiscale fino a quel mese (Oro, Platino…) con la stessa regola sulle sue mappe (`contaPYDi`: mesi da Argento con
  la regola della 038 sulle linee della sua mappa, dalle mappe dal 9% in su), altrimenti quella del mese dalla mappa.
Vale nel mio storico (anche il mese in corso, `qualificaDa`), nello storico del gruppo e quindi nelle fotografie dei mesi chiusi e
nello storico delle altre persone (`qualifica_mappa` nel database, 086, usata da `calcola_mese` / `riepilogo_mese`). Siccome il
percorso guarda la qualifica dei mesi chiusi, una tappa conta come fatta da un mese chiuso solo con la qualifica vera di quel mese
(e i pagamenti di Foundation / Builder contano solo i mesi con quel nome). La «linea più forte» non usa la qualifica (somma dei
VP veri delle linee): non cambia.
**Reimportare** le mappe di settembre e ottobre non serve: un nuovo import di un mese chiuso non cambia niente (076) e la
qualifica ora si legge da sola dalla mappa già salvata.
**Test**: `sh test/db.sh` (controlli «086», e il controllo di R del 017 aggiornato: 18% con 120 VP personali → solo «18%»);
interfaccia sezione 167 nuova (sei mesi con tutti i casi, «Oro» al terzo mese da Argento, lo storico del gruppo), 40 come prima (Rubino). Anteprime `167-storico`,
`167-gruppo` (chiaro e scuro).
**Per tornare indietro**: `supabase/086_qualifica_mappa_togli.sql`, poi Revert della PR.
**Correzione di sicurezza (087, stesso giorno)**: il controllo automatico dopo la PR ha trovato che, con una mappa scritta a mano
chiamando il database direttamente, si poteva capire se una persona di un'altra linea era al 21% in un mese (un sì o un no; c'era
già nei mesi da Argento della 038). Ora una linea conta solo se la persona sta sotto chi ha la mappa: con le mappe vere non cambia
niente. Per tornare indietro: `supabase/087_linee_sotto_togli.sql`.

## Il giro dei sei punti del 12 dicembre 2026: com'è finita

- **Uniti**: punto 1 (PR 319, v192, migrazione 083), punto 2 (PR 320, v193), punto 3 (PR 321, v194, migrazione 084), punto 4
  (PR 322, v195, migrazione 085), punto 6 (PR 323, v196). App online: **v196**. Migrazioni applicate al database vero: 083, 084,
  085 (con i loro script `_togli`, RLS e controlli in `tests_rls.sql`). Controllo di sicurezza prima dei punti 1, 3 e 4: nessun
  problema da correggere.
- **Punto 5**: scelta b di Stefano del 13 dicembre, fatto (PR 325, app v197, migrazione 086; correzione di sicurezza 087): vedi la sezione qui sopra.
- **Le tre cose rimaste aperte, decise da Stefano il 13 dicembre** (niente da cambiare nell'app):
  1. iscrizione pagata: nel Gruppo, dopo il primo ordine e fino al giorno 30, «Nuovo · ordine fatto» neutra (senza ✓ verde):
     confermata, resta così;
  2. «Il suo perché»: nessun avviso sui dati di salute vicino alla nota; non va aggiunto;
  3. la scheda Oggi dei Valenti (prova) con un appuntamento in cima supera la schermata e mezza (sezione 141): va bene così,
     non è un problema da correggere.
  Non resta niente di aperto da questo giro.

## Il motivo dell'appuntamento si legge tutto (12 dicembre 2026, punto 6 di Stefano, app v196)

**Il problema**: nella scheda di una persona in Lista il riquadro «In agenda» tagliava il motivo con «…» («WhatsApp · fissare il
piano · Per definire se v…»); lo stesso nelle righe di Oggi e in «Prossimi 7 giorni».
**Ora** (decisione E, come il «motivo sempre leggibile» del 9 dicembre): ovunque compare un appuntamento sulla prima riga tipo e scopo,
sotto la nota intera, che va a capo su più righe: in cima a Oggi («Per fissare il piano» e sotto la nota), nelle righe di Oggi
(«Oggi · whatsapp · fissare il piano» e sotto la nota), in «Prossimi 7 giorni» («WhatsApp · fissare il piano» e sotto la nota),
nel riquadro «In agenda» della scheda (il quando in grassetto, sotto tipo e scopo, sotto la nota). Nome, etichetta e «Fatto»
restano su una riga. In più il motivo del cliente in ritardo nelle righe di Oggi ora passa per l'escape come gli altri.
**Test**: sezione 166 nuova (le quattro posizioni a 360 px con una nota lunga: nota intera, su più righe, niente «…», niente che
esce di lato), 117 e 118 aggiornate. Anteprime `166-motivo-oggi`, `166-motivo-sette`, `166-motivo-scheda` (chiaro e scuro).
**Per tornare indietro**: Revert della PR (nessuna modifica al database).

## I «Fatto» della scheda Oggi nel database (12 dicembre 2026, punto 4 di Stefano, app v195, migrazione 085)

**Il concetto** (decisioni B e C): il «Fatto» sui motivi della scheda Oggi (Da seguire oggi, «La aiuti», «! Vicina») e il giorno in
cui l'app ha visto un complimento la prima volta non restano più solo sul telefono: stanno nel database e valgono da ogni telefono.
- **La tabella** `oggi_fatti` (085): chi segna, la persona, il tipo di motivo (da un elenco fisso: niente nomi né testi), «fatto» o
  «visto», il giorno. Righe solo di chi segna: non le vedono la persona, l'upline, gli admin né le altre linee; non vanno nella copia
  dei dati; si cancellano con la persona o con chi segna.
- **Il passaggio**: alla prima apertura dopo l'aggiornamento l'app porta nel database i «Fatto» e i giorni dei complimenti rimasti
  sul telefono (le percentuali con il mese del giorno salvato) e poi li cancella dal telefono; senza rete riprova all'apertura dopo.
- **Quando torna un motivo** (`ritornoFatto`, al posto dei 7 giorni per tutti):
  - fatti già accaduti (tutti i complimenti, «sotto i 50», «non fatto nei 30 giorni», partenza completata, percentuale più alta):
    con Fatto non tornano più per quella persona e quel fatto (una percentuale più alta in un altro mese è un fatto nuovo).
    Messaggio: «Fatto.»;
  - con una scadenza: il primo ordine torna l'ultimo giorno dei 30, o prima se una mappa nuova cambia l'esito (diventa un altro
    motivo); Fatto l'ultimo giorno non torna; dopo la scadenza mai. Messaggio con la data vera: «Fatto. Te lo ricordo l'ultimo
    giorno, il 17 dicembre, o prima se arriva una mappa nuova.». Uguale per «vicino alla soglia» negli ultimi 10 giorni del mese
    (la percentuale successiva e le linee «! Vicina»): fino all'ultimo del mese («… l'ultimo giorno del mese, il 31 dicembre, …»);
    anche l'incontro «Partenza con te» di oggi (Fatto quel giorno: non torna);
  - in corso («Non aggiorna», obiettivo non scritto, incontro non ancora fissato): come prima, 7 giorni salvo una novità;
  - «La aiuti»: per oggi, come prima. Annulla rimette tutto com'era, anche nel database.
- In più: i messaggi in basso usano tutta la larghezza (a 360 px andavano a capo a metà schermo).
**Test**: `sh test/db.sh` (controlli «085»); interfaccia sezione 165 nuova (passaggio dal telefono, le regole con il telefono al
12 dicembre, Annulla, un altro telefono), 90 e 91 aggiornate. Anteprime `165-fatto-ordine-light/dark.png`.
**Per tornare indietro**: `supabase/085_oggi_fatti_togli.sql`, poi Revert della PR (i «Fatto» si perdono: i motivi tornano finché
non si tocca di nuovo Fatto).

## «Il suo perché» per chi non usa l'app (12 dicembre 2026, punto 3 di Stefano, app v194, migrazione 084)

**Il concetto** (decisione D): il perché di una persona lo vede solo lei. Per chi non usa l'app, chi la segue in «I miei nuovi»
segna nel suo percorso «Ne avete parlato», con la data e, se vuole, una nota con il perché.
- **Dove**: scheda della persona (Numeri) → «Il suo percorso» → «Il suo perché»: il pulsante «Ne avete parlato» apre un foglio con
  la data (oggi o prima) e la nota facoltativa (al massimo 300 caratteri), con sotto «La vedi solo tu.». Segnato: «✓ Il suo
  perché», «Ne avete parlato il …», la nota e «La vedi solo tu.», con «Cambia» (nel foglio anche «Togli il segno»). Il passo conta
  come fatto in «I miei nuovi» (fase, «Manca: …»). Quando la persona entra nell'app scrive il suo perché (la card sparisce).
- **Chi la vede**: solo chi l'ha scritta (una colonna `perche_nota` nella sua riga di `nuovi_seguiti`, 082): non la persona, non
  l'upline, non gli altri che la seguono (hanno la loro riga). Non va nella copia dei dati (`copia_dati` non legge `nuovi_seguiti`)
  né negli avvisi. Nell'informativa la riga «Il perché di chi segui». Nessun avviso sui dati di salute vicino alla nota
  (deciso da Stefano il 13 dicembre: non va aggiunto).
- **Quando si cancella** (le regole di `nuovi_seguiti`): togliendo il segno («Togli il segno»: data e nota insieme; il database non
  tiene una nota senza segno); con la persona o con chi segue, quando il profilo si cancella (`on delete cascade`: per esempio 12
  mesi dopo l'uscita dalla mappa, 050). Con × («Non lo seguo più») la riga resta (`tolto_il`, così non rientra da sola) e la nota
  con lei; resta anche quando la persona entra nell'app (non si vede più, la card è solo per chi non usa l'app).
**Test**: `sh test/db.sh` (controlli «084»: solo chi l'ha scritta, 300 caratteri, niente nota senza segno, non nella copia dei
dati né negli avvisi, si cancella con la persona); interfaccia sezione 164 nuova, 158 e 162 aggiornate (il perché si segna dal
foglio). Anteprime `164-perche-foglio-light/dark.png`, `164-perche-segnato-light/dark.png`.
**Per tornare indietro**: `supabase/084_perche_nota_togli.sql`, poi Revert della PR.

## Lo scorrimento di lato che si fermava (12 dicembre 2026, punto 2 di Stefano, app v193)

**Il problema**: nell'analisi del partner (scheda → analisi), dopo uno scorrimento all'inizio, lo scorrimento verso destra
smetteva di funzionare. **La causa** (riprodotta con i tocchi veri di Chrome a 360 px): aprendo l'analisi l'app chiede i
numeri e poi, a parte, i report degli ultimi 24 mesi per «la linea più forte», che sul telefono arrivano dopo qualche secondo.
Quando arrivano, la pagina si ridisegna da capo: la tabella che si stava scorrendo veniva sostituita da una nuova, tornava
all'inizio e il resto del gesto non faceva più niente (nel test: 10, 35, poi 0). Lo stesso poteva succedere a «Come
arrivarci» e a «La tua struttura reale» con qualsiasi ridisegno.
**La correzione** (`app.js`, vicino a `render`): con un dito sullo schermo la pagina non si ridisegna, il ridisegno arriva
appena il dito si alza (al massimo dopo 4 secondi); ridisegnando la stessa pagina le tabelle e le righe che scorrono di lato
restano dove erano invece di tornare all'inizio (`SCORRONO_DI_LATO`). Aprendo una pagina si parte sempre da sinistra, come prima.
**Test**: sezione 163 nuova, con i tocchi veri di Chrome a 360 px: analisi (con la linea più forte che arriva a metà del
gesto), «Come arrivarci» nella scheda, «La tua struttura reale»: fino ai due bordi e oltre, poi nell'altro senso; un ridisegno a
metà gesto e uno dopo. Senza la correzione il test fallisce. Anteprime `163-analisi-scorre-light/dark.png`.
**Per tornare indietro**: Revert della PR.

## «Ha pagato l'iscrizione» (12 dicembre 2026, punto 1 di Stefano, app v192, migrazione 083)

**Il concetto** (decisione A di Stefano): il primo ordine va sempre fatto; i 30 giorni servono solo per non pagare i 40 € di
iscrizione (e per i complimenti). Chi ha pagato i 40 € non ha più nessun conteggio dei 30 giorni. Per chi non ha pagato non
cambia niente (promozione, sotto i 50, non fatto, dalla mappa come prima).
- **Il segno**: scheda della persona nel Gruppo → Azioni, card «Iscrizione» con «Ha pagato l'iscrizione» / «Annulla
  iscrizione pagata» (`vIscrizionePagata`); sotto «Iscrizione pagata · segnata da te / da Nome / dalla tua upline il …». C'è
  finché la mappa non ha il primo ordine, o quando è segnato. Lo segnano sponsor e upline, mai la persona (che lo vede nelle
  sue schermate) né altre linee.
- **Con il segno** l'esito è «pagata» (`esitoPrimoOrdine`, `iscrizionePagata`, `TESTO_PAGATA`): niente «restano N giorni»,
  VP / 50 e barra, ambra o «!», preavviso, «non fatto nei 30 giorni», «sotto i 50», complimenti. Finché non c'è il primo
  ordine: card «Il primo ordine» neutra «Iscrizione pagata / primo ordine ancora da fare» (su due righe a 360 px), nel
  Gruppo «Nuovo · iscrizione pagata» neutra (anche dopo i 30 giorni), fase 3 e tappa «Primo ordine» aperte con «Iscrizione
  pagata · primo ordine ancora da fare» (anche «Come arrivarci» senza la scadenza), in «I miei nuovi» «Manca: primo
  ordine», niente in Oggi né nei Prossimi 7 giorni.
- **Quando arriva il primo ordine** (qualsiasi VP, in qualsiasi momento): la fase 3 si chiude con la festa di sempre, la
  tappa passa alla successiva senza ✓ e senza «Tappa raggiunta», all'upline l'avviso «… ha fatto il primo ordine.» (database),
  la card «Primo ordine · VP · mappa del …» neutra fino al giorno 30 come oggi. **Confermato da Stefano il 13 dicembre**: nel
  Gruppo, dopo l'ordine e fino al giorno 30, «Nuovo · ordine fatto» neutra (senza ✓ verde, che è il segno della promozione).
- **Annullato**: tutto torna come prima secondo la mappa.
- **Database (083)**: tabella `iscrizioni_pagate` (persona, chi, quando), RLS: la leggono la persona, lo sponsor e l'upline
  (`vedo`), la scrivono e la cancellano solo sponsor e upline; nessun update; `primi_ordini` non toccata.
  `primo_ordine_esito` dà «pagata». Per toglierla: `083_iscrizione_pagata_togli.sql`.
- **Test 141**: il controllo dell'altezza della scheda Oggi dipendeva dall'ora (dopo le 16:30 l'appuntamento della prova sale
  in cima e i Valenti arrivano a 1.287 px, 1,6 schermate; succedeva anche su `main`): ora il test gira alle 10 di oggi.
  **Deciso da Stefano il 13 dicembre**: che con un appuntamento in cima la scheda Oggi dei Valenti superi la schermata e
  mezza va bene così, non è un problema da correggere.
**Test**: `sh test/db.sh` (controlli «083»); interfaccia sezione 162 nuova (anteprime `162-iscrizione-pagata-light/dark.png`,
`162-chi-ha-pagato-light/dark.png`). **Per tornare indietro**: `supabase/083_iscrizione_pagata_togli.sql`, poi Revert della PR.

## La barra in basso (11 dicembre 2026, scelte di Stefano, punto 3, app v191, database non toccato)

- **Barra in basso, fissa** (`vNav`, `vSelettore`, `ICONE_NAV`): Oggi · Persone · Gruppo · Obiettivo, in quest'ordine, con icona
  e nome sempre visibili, alta 62 px (pulsanti da 48 px) più lo spazio in fondo dell'iPhone. La sezione accesa è in pesca, con
  l'icona piena in un ovale e il nome in grassetto: si riconosce anche senza colore. Sfondo verde come la testata.
- **Sotto-schede in una striscia fissa subito sopra** (`vSottoschede`), separata da una linea sottile, pulsanti tondi senza
  icone da 44 px: «Il mio giorno · Il mio mese» in Oggi, «Lista · Clienti · Target» in Persone. La scelta è chiara e piena in tutti
  e due i temi, come prima. Dove non ci sono (Gruppo, Obiettivo, una scheda aperta, il percorso di partenza per Oggi) la striscia
  non c'è. La sotto-scheda «Oggi» si chiama **«Il mio giorno»**.
- **In alto solo il titolo**, più basso (niente più righe di pulsanti), che scorre via; con un nome lungo va su due righe e
  l'omino resta a destra.
- **Ogni sezione ricorda l'ultima sotto-scheda** (st.sezIo, st.sezPersone, come prima); **toccare la sezione accesa riporta in
  cima**. Il gesto con il dito tra le sezioni segue l'ordine della barra (Oggi ↔ Persone ↔ Gruppo ↔ Obiettivo).
- **«+ Contatto», «+ Piano», «+ Ordine»** non sono più fissi: stanno in fondo a «Il mio giorno», con l'aspetto di prima
  (bianchi, scelta di Stefano: il pesca resta solo per l'azione principale). In «Il mio mese» non ci sono più.
- **Tastiera aperta**: barra e striscia spariscono (`body.tastiera`, da `focusin`/`focusout` su un campo da scrivere). I fogli
  che salgono dal basso le coprono. Il riquadro dei messaggi (toast) sta sopra le barre. In fondo a ogni pagina c'è lo spazio
  delle barre (`body.con-nav`, `--nav-h`, `--sotto-h`), niente resta coperto.
- **Ritorni**: la scheda partner aperta da Oggi o dal Gruppo torna lì allo stesso punto («‹», Indietro, gesto); il caso del 10
  dicembre (da una scheda aperta da Oggi si finiva in «Il mio gruppo») non succede più. **Nuovo**: la scheda di una persona della
  Lista o dei Clienti aperta da Oggi ha in cima «‹ Oggi» (non più «‹ La mia lista»), che riporta a Oggi allo stesso punto
  (`st.personaDa`, `tornaPersona`); aperta da Persone resta «‹ La mia lista» / «‹ I miei clienti». In basso resta accesa Persone.
- La scheda Oggi è un po' più corta di prima (titolo più basso): Giulia «Due mesi dopo» 1.117 px invece di 1.135.
**Test**: sezioni aggiornate alla barra in basso (ordine, sotto-schede, «Il mio giorno», pulsanti in fondo), sezione 161 nuova
(barra e striscia a 360 px, accesa riconoscibile, 48/44 px, tastiera, foglio sopra, memoria delle sotto-schede, tocco sulla
sezione accesa, «‹ Oggi»; anteprime `161-barra-basso-light/dark.png`). **Per tornare indietro**: Revert della PR.

## Lista: «Prossima azione» al posto di «In lista dal …» (11 dicembre 2026, scelta A di Stefano, punto 2, app v189, database non toccato)

- **Persone → Lista**, sotto il nome di chi non è chiuso, al posto di «In lista dal 5 ottobre (37 giorni)» / «In lista da oggi»:
  «Prossima azione: …» (`prossimaAzione`, usata da `rigaPersona`, quindi anche nelle liste del percorso in Oggi e in «In corso»
  di «Il mio mese»). L'azione segue l'ultimo passo, con la stessa catena dei suggerimenti «Per cosa» (`AZIONE_DA_FASE`): nessun
  passo → contattare; contatto → fissare il piano; invito → fare il piano; piano e follow-up → follow-up. Con un appuntamento in
  agenda vale il suo «Per cosa» (`AZIONE_DA_PER`: contatto, fissare il piano, piano, follow-up, altro).
- **Seconda riga, da sola** (a 360 px non c'è posto per tutto su una): il giorno dell'agenda in verde e in grassetto («Mar 15 dic,
  18:30», «Oggi, 19:00», «Domani»; «In ritardo dal 9 dic» se è passato; «… · di persona» per «Contatto di persona»), oppure, per
  chi è fermo da 14 giorni, «! Fermo da 16 giorni» in ambra con la barra ambra di prima (si capisce anche senza colore). Niente
  seconda riga se non c'è niente da dire. Nessuna riga va a capo (`.prossima-azione`, `.sotto-azione`: `white-space:nowrap`).
- **Le righe chiuse non cambiano** («Chiuso senza risposta», «Non ora · 11 marzo», «No», «Sì» con il ✓).
- **Il motivo in Oggi usa la stessa parola** (punto 2f, sì di Stefano, app v190): `azioneDi`, la funzione della Lista, anche nel motivo
  della scheda Oggi («Oggi · fissare il piano», «In ritardo dall'8 dicembre · piano» al posto di «Oggi · Invito», «In ritardo dal
  8 dicembre · Invito») e in «Prossimi 7 giorni» per chi non ha un «Per cosa» («Fissare il piano»). «dall'8», «dall'11», «dal 1°»
  (`prepGiorno(d, "dal")`). Restano come sono «Da contattare» del Seguimi e «Segna un passo · Invito» nella scheda (lì è il nome
  del passo da segnare).
**Test**: sezione 82 e 64 aggiornate, sezione 160 nuova (tutte le fasi, agenda oggi / futura / in ritardo / di persona, fermo,
chiuse, niente «In lista da», niente a capo a 360 px; anteprime `160-prossima-azione-light/dark.png`). **Per tornare indietro**:
Revert della PR.

## «I tuoi inviti»: solo gli inviti aperti (11 dicembre 2026, scelte di Stefano, punto 1, app v188, database non toccato)

**Cosa succede annullando un invito** (controllato prima di cambiare): link non ancora usato → nel database resta segnato
«annullato» e chi lo apre legge «Invito annullato», non può entrare (`entra_con_invito` → `invito_annullato`); link già usato →
non si annulla (`annulla_invito` lo rifiuta) e chi è entrato rientra con il suo link personale, che non dipende dall'invito:
account, accesso e dati non vengono toccati.
- **In fondo al Gruppo, «I tuoi inviti»** (`invitiDaMostrare`): gli aperti («Aperto fino al 15 dicembre», «Nuovo link», «Annulla»);
  gli scaduti per 7 giorni dopo la scadenza (`INVITO_SCADUTO_GIORNI`: «Scaduto l'8 dicembre», «Rigenera» e una × che lo toglie),
  poi spariscono da soli. Annullati e usati non si vedono più (nel database restano). Uno scaduto non si vede se per la stessa
  persona (stesso codice Amway) c'è un invito più recente, anche annullato: annullando il nuovo il nome sparisce davvero. Senza inviti da mostrare il titolo «I tuoi inviti» non c'è (la card con
  il testo e le immagini resta).
- **Annulla**: dopo la conferma la riga sparisce subito, nome compreso (`togliInvito`); la × di uno scaduto fa lo stesso senza
  chiedere (il link non vale già più). Tutte e due usano `annulla_invito` come prima: nessuna migrazione.
- **«Invitalo in Growup» con un invito ancora aperto (scelta B+)**: il pulsante resta sempre nella scheda del Gruppo; se c'è già
  un mio invito aperto per quel codice Amway (`mioInvitoAperto`), chiede «Creare un link nuovo per …? Quello vecchio smette di
  funzionare» e rigenera quell'invito invece di farne un altro: sempre un solo link valido e una riga sola. Il nome resta quello
  dell'invito; per correggerlo si annulla e si rifà. Annullato (o scaduto), il pulsante riapre il foglio «Invita» di sempre.
**Test**: `sh test/db.sh` (nuovi: l'invito usato non diventa annullato, chi è entrato rientra con il suo link da un telefono nuovo);
interfaccia: sezione 14 aggiornata (B+, annullato che sparisce e il link rifiutato, di nuovo «Invitalo in Growup»), sezione 19
(l'invito usato di Nora non c'è più), sezione 159 nuova (aperti, scaduti da 3 giorni con «Rigenera» e ×, scaduti da più di 7 giorni,
annullati e usati nascosti, sezione vuota, link annullato rifiutato, chi è entrato continua a entrare; anteprime
`159-inviti-light/dark.png`). **Per tornare indietro**: Revert della PR.

## La data di iscrizione: com'è finita (10 dicembre 2026, punti 2-5 e le scelte di Stefano)

- **Unione**: #305 (punto 2) è su `main`; i punti 3, 4 e 5 (#306, #307, #308, unite nei rami intermedi perché impilate)
  arrivano su `main` con la #309. Lezione: una PR alla volta da `main`, oppure la successiva si sposta su `main` prima di unirla.
- **Migrazioni 079 e 080 applicate a Supabase** il 10 dicembre 2026 con l'ok di Stefano, e controllate: niente permesso sulla
  data, ingresso senza data, vecchie funzioni tolte, 2 date dei profili di test svuotate (171 gestiti con la data della mappa),
  `inviti.persona_id` non leggibile dal telefono, `crea_invito` e `lista_partner` solo per chi è entrato.
- **Scelte di Stefano**: nel Gruppo l'etichetta «Nuovo · restano N gg» resta intera sotto il nome quando accanto non c'è posto
  («va bene così»); nella card «Il primo ordine» della scheda partner i giorni non sono più pesca: neutri, «!» e ambra a 7
  giorni o meno (app v184, `.giorni-ordine`, sezione 127 dei test).
- **Il collegamento Lista ↔ mappa è tolto** (sotto, «La Lista senza i Partner»): chi inizia l'attività si segue nel Gruppo
  («I miei nuovi», PR successiva).

## «I miei nuovi» nel Gruppo (10 dicembre 2026, scelta di Stefano, app v187, migrazione 082 applicata il 10 dicembre 2026)

«Le persone che iniziano l'attività dovrebbero essere in una sezione a parte… un percorso che faccio insieme a loro e ogni cosa
che faccio mi dovrebbe comparire in Oggi.» Le scelte di Stefano: i passi sono quelli di sempre; il nuovo resta finché chi lo segue
non decide di non seguirlo più; entrano quelli sponsorizzati da sé, ma si possono scegliere anche persone più in profondità.
- **Dove**: in cima al Gruppo la card «I tuoi nuovi in partenza» diventa **«I miei nuovi»** (`righeNuovi`, `vNuoviInPartenza`):
  nome, «da N giorni» (dalla data della mappa), «Fase N di 5 ›» che apre la scheda, le barre e «Manca: …»; finito il percorso
  «✓ Partenza completata» e resta. × = «Non lo seguo più» (con Annulla nel messaggio).
- **Chi entra**: da solo chi la mappa mostra nella propria prima linea iscritto da al massimo 30 giorni (`NUOVO_GIORNI`) e chi si
  è invitato con «Inizio» (`candidatiNuovi`, `caricaSeguiti`); a mano dalla scheda, Azioni → «Seguilo come nuovo» (anche più in
  profondità; «Non seguirlo più come nuovo» per toglierlo). Tolto con × non rientra da solo: lo rimette solo «Seguilo come nuovo»,
  con i passi già segnati. Gli avviati invitati con «Per iniziare» da finire restano come prima (con la × di prima).
- **Il percorso**: chi usa l'app come prima (`partenzaDi`). Chi non la usa: gli stessi 5 passi (`partenzaManuale`), segnati da
  chi lo segue nella scheda (Numeri, card «Il suo percorso», `vPercorsoManuale`): «Fatto» / «Annulla» per il suo perché, la Lista
  da 30 nomi, il primo piano e il primo cliente; l'incontro «Partenza con te» con «Fissa» / «Cambia» (un giorno, si può togliere);
  il primo ordine solo dalla mappa. Se segue la stessa persona anche la sua upline, ognuno ha i suoi segni.
- **In Oggi**: il giorno dell'incontro «Partenza con te» (anche di chi usa l'app) è un motivo della lista di Oggi e una cosa dei
  «Prossimi 7 giorni»; per chi non usa l'app anche «Incontro «Partenza con te» non ancora fissato» dopo 3 giorni tra i nuovi (se c'è anche un motivo del primo ordine, che ha una scadenza, viene prima quello). Il
  primo ordine (ultimo giorno, non fatto, complimento) vale anche per i nuovi più in profondità. La riga apre la scheda sulla card
  del percorso (`CARD_PERCHE.percorso`).
- **Database (082)**: `nuovi_seguiti` (chi segue, chi, dal, tolto_il, le date dei passi). Righe solo di chi segue (RLS); solo la
  propria downline o chi si è invitato; mai sé stessi. Senza la 082 l'app mostra la card di prima.
**Test**: `sh test/db.sh` (controlli «082»); interfaccia: sezione 158 nuova (anteprime `158-miei-nuovi-light/dark.png`),
sezione 62 aggiornata (Gino, nella mappa senza app, entra da solo). **Per tornare indietro**: `supabase/082_miei_nuovi_togli.sql`,
poi Revert della PR.

## La Lista senza i Partner (10 dicembre 2026, scelta di Stefano, app v186, migrazione 081 applicata il 10 dicembre 2026)

«La lista con tutti i nomi dopo un po' diventa un casino… Le persone che iniziano l'attività dovrebbero essere in una sezione a
parte»: chi inizia si segue nel Gruppo («I miei nuovi», PR successiva), la Lista resta per chi deve ancora decidere.
- **Lista**: chi è chiuso come Partner non si vede più in «Tutti» né in «Chiusi»; c'è un filtro nuovo, **«Partner · N»**, l'ultimo
  della riga (sono i propri contatti chiusi come Partner, cioè sponsorizzati da sé). La scheda della Lista dice solo «✓ Partner».
- **Tolto il collegamento Lista ↔ mappa** (punti 3 e 4 di oggi): niente più «✓ Partner dal [data]» con la riga del primo ordine
  nella scheda della Lista, niente `st.listaPartner`, `rigaOrdineLista`, `caricaListaPartner`; `api.creaInvito(nome, codice)`.
- **Database (081)**: toglie la 080 (`lista_partner()`, `inviti.persona_id`, `crea_invito` con il contatto). L'app nuova chiama
  `crea_invito` con nome e codice: funziona prima e dopo la 081, quindi l'ordine non conta.
**Test**: `sh test/db.sh` (controlli «081» al posto di «080»); interfaccia: sezione 155 nuova (Lista, filtri, scheda, anteprime
`155-lista-partner-light/dark.png`), tolta la 154, aggiornate le sezioni dei filtri della Lista.
**Per tornare indietro**: `supabase/081_togli_lista_invito_togli.sql`, poi Revert della PR.

## Si invita solo dalla scheda del Gruppo (10 dicembre 2026, scelta di Stefano, app v185, database non toccato)

«L'invito per una persona lo mettiamo solo ed esclusivamente nella scheda del Partner della sezione Gruppo»: chi sponsorizza una
persona nuova deve prima importare la mappa per poterla invitare in Growup.
- **Scheda del Gruppo**: «Invitalo in Growup» (pesca) in cima alla scheda di una persona della propria mappa che non usa l'app
  (`invitabile`: gestita, nel report, con il codice Amway, non sé stessi, `possoInvitare`). Il foglio «Invita [nome]» ha il nome
  già scritto (si può correggere) e il **codice Amway della mappa**, che non si riscrive (campi nascosti, `st.invitaCodice`).
- **Tolti**: il pulsante «Invita» (e «Invita un nuovo partner») in fondo al Gruppo; «Invitalo in Growup» nella scheda della Lista
  (lì «Segna un passo» torna il pulsante principale) e nella card «Il primo ordine» della scheda. In fondo al Gruppo resta
  l'elenco «I tuoi inviti» (annulla, nuovo link, immagini) con il testo che spiega dove si invita.
- **Resta uguale**: l'invito da admin nel gruppo di un Platino senza app («Invita una persona del suo gruppo», «Inserisci lo
  sponsor sopra»), con nome e codice da scrivere; il database (`crea_invito` controlla come prima codice, linea e doppioni).
- **Testi**: gli errori «mai entrato» e «già nella mappa» rimandano a «Invitalo in Growup» nella scheda del Gruppo; la festa del
  primo partner dalla Lista dice «Quando sarà nella tua mappa importata, invitalo in Growup dalla sua scheda del Gruppo».
**Test**: sezioni 3 (Anna invita Marco dalla sua scheda), 14 (invito annullato e rigenerato dalla scheda), 41, 62, 112, 127, 154
(il collegamento della Lista si prova chiamando `crea_invito` con il contatto). **Per tornare indietro**: Revert della PR.

## L'etichetta «Nuovo» del Gruppo (10 dicembre 2026, decisione di Stefano, PR del punto 5, app v183, nessuna migrazione)

`etichettaNuovo`: «Nuovo · restano N gg» neutra; a 7 giorni o meno «!» davanti e in ambra («! Nuovo · restano 5 gg»,
«! Nuovo · resta 1 giorno», «! Nuovo · ultimo giorno»); «Nuovo · ordine ✓» in verde; «Nuovo · sotto i 50» neutra. Niente
più pesca (`.pill.nuovo` senza sfondo): il pesca resta solo per la selezione e l'azione principale. Ogni stato si capisce senza
colori (!, ✓, parole). L'etichetta non va mai a capo; se accanto al nome non c'è posto, va sulla riga sotto.
**Test**: sezione 156 (anteprime `156-gruppo-nuovo-light/dark.png`, con nomi lunghi inventati), sezione 63 aggiornata.
**Per tornare indietro**: Revert della PR.

## (Tolto con la v186) La scheda della Lista di un Partner (10 dicembre 2026, PR del punto 4, app v182)

Nella scheda della Lista di un contatto chiuso come Partner la riga di chiusura (`rigaChiusura`) non usa più il giorno del passo
di chiusura:
- **collegato tramite l'invito (punto 3) e nella mappa**: «✓ Partner dal [data di iscrizione della mappa]» e sotto lo stato del
  primo ordine con la regola unica (`rigaOrdineLista`, da `esitoPrimoOrdine`), solo finché c'è la card «Il primo ordine»:
  «! Primo ordine · restano N giorni» («resta 1 giorno», «oggi è l'ultimo giorno»), in ambra a 7 giorni o meno, altrimenti
  neutro; «✓ Primo ordine fatto · N VP» in verde con «mappa del …» sotto; «Primo ordine · N VP» neutro con «mappa del …» e
  «sotto i 50 VP della promozione». Ogni pezzo su una riga sua: a 360 px niente va a capo.
- **non collegato, fuori dalla propria struttura o senza data nella mappa**: solo «✓ Partner».
- Il giorno della chiusura resta solo nell'elenco dei passi. «✓ Cliente dal …» come prima.
- Ogni stato si capisce senza colori (✓, !, parole). Il pesca resta solo per «Invitalo in Growup».
- **Test**: sezione 155 (anteprime `155-lista-partner-light/dark.png`), sezioni 110 e 113 aggiornate.
- **Per tornare indietro**: Revert della PR.

## (Tolto con la 081) La Lista collegata alla mappa tramite l'invito (10 dicembre 2026, PR del punto 3, app v181, migrazione 080)

**Cosa fa**: «Invitalo in Growup» dalla scheda di un contatto della Lista (chiuso come Partner) crea un invito che ricorda da quale
contatto parte (`inviti.persona_id`). Nessun campo nuovo da compilare: conta il codice Amway che si scrive in Invita.
- **Database (080)**: la colonna `inviti.persona_id` (vuota per gli inviti di prima; se il contatto si cancella torna vuota), senza
  nessun permesso di lettura dal telefono. `crea_invito(nome, codice, persona)` accetta solo un contatto proprio
  (`non_autorizzato`). `lista_partner()` dà, per i contatti di chi chiama: la persona con il codice dell'**ultimo** invito del
  contatto (anche scaduto, annullato, rigenerato o usato) e la sua data di iscrizione della mappa, **solo** se è nella propria
  downline in una mappa (`vedo`, mai sé stessi). Un codice dell'upline, di un'altra linea o fuori dalla struttura non dà niente;
  l'upline non vede mai il contatto né il collegamento. Controlli «080» in `tests_rls.sql`.
- **App**: il pulsante della Lista passa il contatto (`data-persona`, `st.invitaPersona`); `caricaListaPartner()` (con le
  persone) riempie `st.listaPartner` (contatto → partner e data). Finché la 080 non è applicata l'invito si fa lo stesso, senza
  contatto (PGRST202), e `st.listaPartner` resta vuoto. Cosa si vede nella scheda della Lista: punto 4 (PR a parte).
- **Demo**: `creaInvito` con il contatto e `listaPartner` con le stesse regole (`prova/api-prova.js`).
- **Test**: sezione 154 (nomi e codici inventati).
- **Per tornare indietro**: `supabase/080_lista_e_invito_togli.sql` (il collegamento si perde, gli inviti restano), poi Revert della PR.

## La data di iscrizione arriva solo dalla mappa (10 dicembre 2026, decisione di Stefano, PR del punto 2, app v180, migrazione 079 applicata il 10 dicembre 2026)

**La regola**: la data di iscrizione di un partner (`partners.data_iscrizione`) si prende **solo** dalla «Data di ingresso» delle
mappe Amway importate (044b). Nessun'altra data (scritta a mano all'ingresso, passi della Lista, inviti) è una data di iscrizione.
Il controllo del punto 1 aveva trovato: l'ingresso con l'invito che la scriveva a mano (e per chi era già nella mappa la
sostituiva o la cancellava), il permesso di cambiarla direttamente dal telefono (002), le vecchie funzioni degli inserimenti a mano
(già chiuse dalla 016), la versione di prova; 2 profili di prova con la data scritta a mano.
- **Database (079)**: `entra_con_invito` senza la data (chi è già nella mappa tiene la sua, chi non c'è resta senza finché una
  mappa non la porta); tolto il permesso di cambiarla (`revoke update (data_iscrizione)`); tolte del tutto `aggiungi_partner`,
  `aggiungi_con_codice`, `inserisci_in_mezzo`, `inserisci_in_mezzo_con_codice`; tolte le date scritte a mano di chi usa l'app e non
  è mai stato in una mappa (oggi i 2 profili di prova). Se una riga della mappa non ha una data valida resta quella della mappa
  precedente. Per toglierla: `079_data_solo_mappa_togli.sql`.
- **Il percorso di partenza lo decide la qualifica dichiarata** (scelta di Stefano): chi all'ingresso sceglie «Inizio» ha il
  percorso (versione semplificata, fasi, tappa «Primo ordine»), chi dichiara una percentuale o una qualifica ha subito l'app per chi
  è già in attività. Una regola sola: `inAttivita` / `percorsoAttivo` nell'app, `inizia_nuovo` / `in_percorso` nel database;
  `partenze()` dà `inizia_nuovo` allo sponsor («I tuoi nuovi in partenza», «Da seguire oggi»). L'admin (la radice) non è mai nel
  percorso. Non c'è più l'interruttore «Mostra tutta l'app» del Profilo (serviva a chi era nel percorso dichiarando almeno il 3%).
- **Nel modulo d'ingresso niente campo data**. Chi è nel percorso e non è ancora in una mappa non ha il conto alla rovescia: al suo
  posto «I 30 giorni partono dalla data di iscrizione della tua mappa Amway: compare quando sei in una mappa importata.» (fase del
  primo ordine: «i 30 giorni partono dalla data della mappa»; per lo sponsor «0 / 50 VP · i 30 giorni partono dalla data della mappa»).
- **Una data sola per tutta l'app** (`dataIscrizioneDi`): conto alla rovescia del primo ordine (regola unica, 073), «Nuovo · N gg»
  nel Gruppo, linee nuove del Path to Bronze (dal 1° giugno 2026, `lineaNuova`). «Nuovo · N gg» ora segue la stessa finestra della
  regola unica: compare anche il 30° giorno, «Nuovo · ultimo giorno» (prima spariva un giorno prima del conto del primo ordine).
- **Versione di prova**: Luca entra senza data; con «Arriva la mappa» (e nel file della mappa di Giulia) la sua «Data di ingresso»
  inventata è 4 giorni prima del suo primo ingresso nell'app.

**Test**: `tests_rls.sql` (079): all'ingresso la data non si passa più, chi entra fuori dalla mappa non ha data, la propria data non
si cambia a mano (e nessuno ne ha il permesso), chi entra già nella mappa tiene la data della mappa, le vecchie funzioni non ci
sono più, qualifica dichiarata = niente percorso, «Inizio» = percorso qualunque sia la data, `partenze()` con la stessa regola;
aggiornati i controlli che passavano una data all'ingresso (ora la data la mette la «mappa» del test) e «chi non è un nuovo non
manda avvisi» (ora B, che ha dichiarato il Path to Bronze). Interfaccia: niente data nel modulo d'ingresso (anche con un pin),
senza mappa niente conto alla rovescia ma la frase sulla data della mappa; aggiornati i passi che scrivevano la data.

**Come tornare indietro**: «Revert» della PR e `079_data_solo_mappa_togli.sql` (le date tolte ai 2 profili di prova e le vecchie
funzioni non tornano).

## «La tua struttura reale»: totale e percentuali (10 dicembre 2026, scelte di Stefano, 1 PR, app v179, database non toccato)

- **In alto a destra** della card: i VP di gruppo totali con i decimali e la percentuale, «8.756,73 VP · 21%», e sotto in
  piccolo «mappa del 9 dicembre» (la data che prima stava sotto il titolo). Sono **gli stessi numeri della striscia in cima a
  Oggi**, dalla stessa fonte (`numeriMese`: VP di gruppo e percentuale della mappa): in Oggi il numero resta arrotondato
  («8.757 · 21%», poco spazio), qui ha i decimali come tutti i VP della card (scelta di Stefano). Senza percentuale: «0%».
  A 360 px il totale va sotto il titolo, a destra (non stanno sulla stessa riga).
- **Dentro ogni pallino**, sotto i VP (che restano dove sono, con i decimali), la **percentuale della linea** (`pctLinea`):
  la tabella delle percentuali che l'app usa già (`st.livelli`, `percentualeDa`), nessuna soglia scritta nel codice, sui **VP
  della mappa** della linea, cioè senza le persone al 21% più in basso, come fa Amway (scelta di Stefano; il numero nel
  pallino invece le comprende, `vpLineaVeri`: di solito coincidono). 0 VP o sotto la prima soglia: «0%». Dalla soglia più
  alta della tabella in su (oggi 10.000 VP) la linea è qualificata: «21% ✓» in verde (`lineaQualificata`). Le altre
  percentuali in colore neutro, nessun colore nuovo. Con la tabella di oggi (21% a 10.000 VP) il caso «linea al 21% sotto i
  10.000 VP» non può capitare.
- **Niente «mancano … al …%» sotto i pallini** (scelta di Stefano): a 360 px non stava su una riga nelle colonne da 96 px
  (109–133 px di testo).
- Il lettore di schermo legge «Nome Cognome, 2.620,45 VP di gruppo, 9%» (e «, linea qualificata»).

**Test**: nuova sezione 153 (i Valenti a 360 px, chiaro e scuro): totale e percentuale uguali alla striscia di Oggi e al VP di
gruppo della mappa (nella prova personali + tutte le linee), in alto a destra su una riga con la data sotto in piccolo; la
percentuale di ogni linea calcolata in modo indipendente con la tabella della prova; 0% a 0 VP e sotto i 200 VP; soglie
199,99 / 9.999,99 / 10.000; la percentuale su una riga dentro il pallino da 70 px, sotto i VP, colore neutro; niente
«mancano»; una linea portata a 12.345,67 VP: «21% ✓» in verde, contrasto AA. Aggiornata la sezione 143 (il numero del pallino
ora è `.pallino-numero`, l'etichetta dice anche la percentuale). **Anteprime** a 360 px in chiaro e scuro:
`design/anteprime/153-struttura-percentuali-*.png`, `153-struttura-qualificata-*.png`.

**Come tornare indietro**: «Revert» della PR. Database non toccato.


## La tabella di «Come arrivarci» più leggibile (10 dicembre 2026, scelta di Stefano, 1 PR, app v178, database non toccato)

La tabella delle linee in «Come arrivarci» (scheda partner e, la stessa, nella pagina Obiettivo) resta scorrevole di lato
(`.tab-consigli.arrivarci`, `misuraTabelle`):
- **Colonne numeriche**: intestazione e numeri centrati sulla stessa colonna, cifre a larghezza fissa (`tabular-nums`),
  intestazioni su una riga sola.
- **«Linea» resta ferma** mentre si scorre a destra (colonna `sticky`); quando la tabella è scorsa compare sul suo bordo
  un'ombra leggera (una sfumatura disegnata con `::after`, perché le celle di una tabella a bordi uniti non disegnano
  `box-shadow`; colore `--ombra-ferma`, più scura nel tema scuro per vedersi). Il nome lungo si taglia con «…» a 130 px.
- **Sfumatura a destra** finché la tabella continua (`.scorre`, tolta in fondo, `.in-fondo`), come lo schema dei frontali.
- **«manca» in ambra** (`--giallo`, il colore fisso di «attenzione», contrasto AA in chiaro e scuro) al posto del rosso.
  Nessun colore nuovo.
- Con «riduci animazioni» l'ombra compare senza dissolvenza.

**Test**: nuova sezione 152 (la scheda di Ornella dei Valenti a 360 px, chiaro e scuro): da «Linea» a «manca», scarto tra
intestazione e numeri al massimo 1,5 px in ogni colonna (anche scorrendo), cifre davvero a larghezza fissa, intestazioni su
una riga, all'inizio niente ombra e bordo destro sfumato, scorrendo «Linea» ferma con l'ombra, in fondo niente sfumatura,
«manca» in ambra e mai in rosso con contrasto AA. **Anteprime** a 360 px in chiaro e scuro:
`design/anteprime/152-tabella-inizio-*.png`, `152-tabella-scorsa-*.png`, `152-tabella-fondo-*.png`.

**Come tornare indietro**: «Revert» della PR. Database non toccato.


## La scheda partner si apre sopra la sezione di partenza (10 dicembre 2026, segnalazione di Stefano, 1 PR, app v177, database non toccato)

Prima la scheda partner apparteneva al Gruppo: aprendola (da Oggi, Obiettivo, «Da seguire oggi», una notifica) in alto si
accendeva «Gruppo», in cima c'era «‹ Il mio gruppo», e scorrendo di lato la tabella di «Come arrivarci» fino al bordo scattava
il gesto «trascina per cambiare scheda»: la scheda si chiudeva e compariva «Il mio gruppo».
- **La sezione in alto non cambia**: resta accesa quella da cui si è aperta la scheda (Oggi, Obiettivo, Persone o Gruppo;
  `sezioneAccesa`). Il titolo resta «Scheda partner».
- **Chiudendo si torna da dove si era partiti, allo stesso punto della pagina**: in cima alla scheda «‹ Oggi» / «‹ Obiettivo» /
  «‹ Persone» / «‹ Il mio gruppo» (scelta di Stefano: il nome della sezione di partenza, niente X); scendendo lungo le linee
  «‹ Indietro» e, a destra, il nome della sezione. Il tasto Indietro del telefono e lo scorrimento verso destra fanno lo
  stesso. La partenza (`st.schedaDa`, lo stato della pagina con lo scorrimento) si ricorda quando si apre la prima scheda;
  da una scheda all'altra resta quella (`ricordaPartenzaScheda`, `chiudiScheda`). Aperta da altre pagine (Profilo, Analisi)
  la partenza è il Gruppo, come prima. Solo in memoria. Vale anche per le schede della fotografia di un mese chiuso.
- **Le schede della Lista e dei clienti restano come prima** (scelta di Stefano): si aprono in Persone.
- **Uno scorrimento di lato non fa mai scattare i gesti dell'app**: dentro un elemento che scorre di lato davvero (tutte le
  tabelle `.tab-consigli`: «Come arrivarci», le linee al 21%, il Seguimi della settimana, le tabelle dell'Analisi; lo schema
  dei frontali; le righe di filtri; e ogni elemento che scorrerà in futuro) il dito fa scorrere quello e basta, anche quando
  arriva al bordo: niente cambio di sezione, niente foglio che si chiude tirando giù, niente Indietro (`scorreDiLato`, una
  sola regola, senza elencare gli elementi). Le tabelle hanno anche `overscroll-behavior-x: contain`.

**Test**: nuova sezione 151 (i Valenti a 360 px): da Oggi una persona «La aiuti», in alto resta «Oggi» e in cima «‹ Oggi»; la
tabella di «Come arrivarci» scorsa fino in fondo a destra e ritorno (due volte, anche oltre il bordo) lascia la scheda aperta e
ferma; chiusa con «‹ Oggi», con Indietro del telefono e con il gesto verso destra si torna su Oggi allo stesso punto; dal Gruppo
«‹ Il mio gruppo» allo stesso punto; da Obiettivo (un pallino della struttura) «‹ Obiettivo», «‹ Indietro» scendendo lungo la
linea, Indietro allo stesso punto; tutti gli elementi che scorrono di lato in Obiettivo, Gruppo e Persone, avanti e indietro
fino al bordo, non cambiano sezione; in un foglio il dito su un elemento che scorre di lato non chiude il foglio. Aggiornate
le sezioni 8 e 124 («Il mio gruppo» ora è `scheda-chiudi`). **Anteprime** a 360 px in chiaro e scuro:
`design/anteprime/151-scheda-da-oggi-*.png` (la cima della scheda), `151-tabella-in-fondo-*.png` (la tabella in fondo a destra).

**Come tornare indietro**: «Revert» della PR. Database non toccato.


## «La tua struttura reale» come una gerarchia che scorre (9 dicembre 2026, scelta di Stefano, 1 PR, app v175–v176, database non toccato)

Il disegno della card nella scheda Obiettivo (subito sotto «Il modello da duplicare», che non cambia) non è più una griglia da 3
per riga ma una **gerarchia aziendale che scorre di lato** (`vStrutturaReale`, `misuraStruttura`).
- **In alto, al centro e fermo**, il cerchio «Tu» (88 px) con i VP personali; sotto, una linea verticale che scende fino alla
  barra orizzontale.
- **Sotto, una riga sola che scorre con il dito**, larga quanto la card (fino ai bordi). La barra orizzontale scorre insieme ai
  frontali e va dal centro del primo al centro dell'ultimo: sotto «Tu» c'è sempre, in ogni punto dello scorrimento. Da ogni
  frontale sale una lineetta fino alla barra.
- **Ogni frontale**: pallino neutro da 70 px (colori del modello) con dentro i **VP di gruppo della linea con due decimali**
  (`num2`: «2.620,45», «78,30», «0,00»; VP veri con le linee al 21% dentro, come prima). Il numero sta sempre nel pallino su una
  riga: fino a 8 caratteri 14 px, «12.345,67» 12,5 px, «123.456,78» 11,5 px, oltre 11 px (mai meno; `classeVp`). Sotto, il
  **nome intero su due righe**: l'app ha nome e cognome in un campo solo, quindi si taglia tra le parole dove le due righe
  vengono più pari (`nomeDueRighe`: «Fausto / Neri», «Anna Maria / Rossi», «Maria Vittoria / Bevilacqua Santangelo»); se una
  riga è troppo lunga va a capo dentro la sua colonna, mai tagliata. Colonne fisse da **96 px**: a 360 px se ne vedono tre e il
  quarto pallino tagliato.
- **Ordine** per VP di gruppo, dal più alto a sinistra; le **linee a 0 VP** in fondo con fondo bianco, bordo e testo più chiari
  (`--ink-vuoto`: 4,66:1 in chiaro, 4,81:1 in scuro, sopra il minimo AA di 4,5:1).
- **Si capisce che si scorre**: il bordo destro sfuma (finché non si arriva in fondo) e si vede il pallino tagliato; sotto il
  disegno, a sinistra, «N linee frontali · scorri →» (le linee nello schema), solo se non stanno tutte nello schermo. Niente
  barra di scorrimento. La riga parte sempre da sinistra (anche tornando dalla scheda di una persona).
- **Poche linee che stanno nello schermo**: niente scorrimento, niente sfumatura, frontali centrati sotto «Tu».
- Un pallino o il nome aprono la scheda del frontale, come prima.
- **Scorre solo il disegno** (app v176, segnalazione di Stefano): trascinando il dito sulla riga dei frontali la pagina non
  cambia più scheda (prima il gesto «trascina per cambiare scheda» scattava insieme allo scorrimento). La riga ha
  `data-no-swipe`, come le righe di filtri; fuori dal disegno il gesto funziona come sempre. Test: 3 controlli nuovi nella
  sezione 143 (verso sinistra e verso destra la scheda Obiettivo resta; sul modello il gesto cambia scheda), che falliscono
  senza la correzione.
- **«Scegli le linee»**, sotto il disegno a destra, al posto dell'occhio sbarrato su ogni pallino e di «Linee nascoste (N)» in fondo
  (tolti, insieme alla conferma «Nascondi questa linea dallo schema?»): apre un foglio dal basso con tutte le linee frontali
  della mappa (nome e VP di gruppo con i decimali, stesso ordine dello schema), ognuna con l'interruttore **«Mostra nello
  schema»**. Si salva subito, nella tabella delle linee nascoste che c'era già (**078, non toccata**); se il salvataggio non
  riesce l'interruttore torna com'era e compare «Non riesco a salvare: riprova tra poco». La linea spenta resta nel Gruppo e in
  tutto il resto dell'app. Tutte spente: sotto «Tu» «Tutte le linee sono nascoste dallo schema.» e «Scegli le linee».
- **Accessibilità**: ogni frontale è un pulsante «Nome Cognome, 2.620,45 VP di gruppo», raggiungibile con Tab (la riga scorre
  fino al pulsante con il fuoco); la riga è un elenco «Le tue N linee frontali, dal più alto»; «Tu» si legge «Tu, 120,29 VP
  personali»; ogni interruttore del foglio si legge «Mostra nello schema: Nome Cognome, N VP di gruppo».
- **Restano come prima**: dati solo dalla mappa del mese in corso con la data sotto il titolo, niente euro, premi o animazioni,
  la card non c'è senza la mappa del mese o senza linee, si vede anche nella versione semplificata. In questa card «Tu» ha ora
  i VP con due decimali (prima «120,5 VP», ora «120,50 VP»); il resto dell'app non cambia.
- **Le linee che non sono persone dell'app**: le linee frontali vengono tutte dalla mappa di Amway; l'import mette ogni persona
  della mappa nella struttura, quindi ognuna ha il suo interruttore. Solo se una linea della mappa non avesse ancora la sua
  persona nella struttura (caso che con l'import non capita), comparirebbe con il codice, senza scheda e con l'interruttore
  fermo su acceso, perché la tabella 078 vuole una persona.

**Versione di prova**: dati alla **versione 7** (chi aveva la prova sul telefono riparte da capo). Tra i frontali dei Valenti
senza fatturato uno ha un nome lungo inventato, «Maria Vittoria Bevilacqua Santangelo», per vedere il nome che va a capo nella
sua colonna (prende il posto di un nome estratto a caso: gli altri dati della prova non cambiano).

**Test**: sezione 143 riscritta (60 controlli): posizione e modello invariato, «Tu» fermo all'inizio, a metà e in fondo, linea e
barra sempre collegate, una riga sola con colonne da 96 px, ordine, decimali, numeri dentro il pallino su una riga e mai sotto
gli 11 px (anche «12.345,67»), nomi interi dentro la colonna, linee a 0 VP in fondo con contrasto AA in chiaro e in scuro,
sfumatura, pallino tagliato, niente barra di scorrimento, «15 linee frontali · scorri →», tastiera, scheda dal nome, foglio
«Scegli le linee» (salvataggio subito, dopo il riavvio, riaccendere), 2 linee centrate senza scorrimento, 13 linee, una linea
oltre i 10.000 VP, senza mappa e senza linee la card non c'è. **Anteprime** a 360 px in chiaro e scuro:
`design/anteprime/143-struttura-reale-*.png` (15 linee, all'inizio), `143-struttura-2-linee-*.png`,
`143-struttura-13-linee-inizio-*.png`, `143-struttura-13-linee-meta-*.png`, `143-struttura-nome-lungo-*.png`,
`143-struttura-oltre-10000-*.png`, `143-scegli-linee-*.png`.

**Come tornare indietro**: «Revert» della PR. Database non toccato.


## Motivo leggibile, perché della scheda, giorni vuoti compatti (9 dicembre 2026, scelte di Stefano, 3 PR dalla #297, app v172–v174, database non toccato)

1. **Il motivo sempre leggibile** (app v172). Nella lista di Oggi e in «Prossimi 7 giorni» (giorno aperto) il nome sta sulla
   prima riga (si taglia con «…» solo il nome) e il **motivo sotto, in piccolo, sempre intero**: se serve va su due o più righe,
   mai tagliato. «Fatto», la spunta, la × e l'etichetta («La aiuti», «Cliente»…) restano dove erano e non vanno a capo. In
   «Prossimi 7 giorni» la prima riga è «alle 18:30 Nome», sotto il per cosa (prima «alle 18:30 Nome · Fissare il piano» su una
   riga, tagliata). **Regola cambiata** (scelta di Stefano): nella scheda Oggi può andare a capo solo il motivo; resta il limite
   di una schermata e mezza a 360 px. Per starci il motivo ha l'interlinea 1,3 e le righe 5 px sopra e sotto (erano 6): i
   Valenti ora misurano **1161 px** (limite 1170). Nella prova i Valenti hanno un nome lungo nella Lista, «Maria Antonietta
   Bianchi Ferraresi», in agenda tra 3 giorni alle 18:30 per fissare il piano (versione 6 dei dati della prova: chi aveva la
   prova sul telefono riparte da capo). Test: sezioni 128, 141 e 145 aggiornate, nuova 148 (nome lungo nella lista di Oggi e in
   «Prossimi 7 giorni»). Anteprime: `design/anteprime/148-motivo-oggi-*.png`, `148-motivo-sette-*.png`.
2. **La scheda dice perché è stata aperta** (app v173). Toccando una riga della lista di Oggi (anche l'appuntamento in cima e
   la riga grigia) o una cosa di «Prossimi 7 giorni», in cima alla scheda compare una riga con il giorno e il motivo, la stessa
   da cui si è arrivati: «Oggi · Come si è trovato con …», «Sab 12 dic · alle 18:30 · Fissare il piano», «Mer 16 dic · Ultimo
   giorno per il primo ordine». Segni come nella lista: **!** in ambra per le cose da sentire («! Da sentire», «! Vicina», il
   primo ordine in «Prossimi 7 giorni»), **✓** in verde per i complimenti, niente segno per appuntamenti, Lista, clienti e
   «La aiuti». Se il motivo ha una sua card, la scheda si apre già scorsa su quella card, subito sotto la barra in alto: l'agenda
   («In agenda» della persona o del cliente), «Come si è trovato?», il compleanno, «Cosa usa» (prodotto che finisce o riordino),
   la card del primo ordine o del percorso di partenza (motivi primo ordine, obiettivo, incontro con lo sponsor, partenza),
   «Come aiutarlo a qualificare» (le righe «La aiuti»). Senza una card (per esempio un complimento sulla percentuale) la scheda
   si apre in cima. Aperta da Persone, dal Gruppo, da un'altra scheda o da un avviso, la riga non c'è; tornando indietro sparisce.
   **Niente nel database**: il motivo sta solo nella memoria della pagina (`st.perche`, `vPerche`, `ricordaPerche`,
   `scorriPerche`), l'upline non vede niente di nuovo. Test: nuova sezione 149 (Giulia «Due mesi dopo»: Sara «!», Ivo «✓», Anna
   il compleanno; i Valenti: Marisa «La aiuti», Maria Antonietta da «Prossimi 7 giorni»; da Persone e dal Gruppo niente riga;
   il database uguale prima e dopo). Anteprime: `design/anteprime/149-perche-*.png` (quattro schede) e
   `149-perche-cima-*.png` (la riga «!» in cima alla scheda di Sara).
3. **Giorni vuoti più compatti in «Prossimi 7 giorni»** (app v174). Restano sempre tutti e 7 i giorni, in ordine; quelli senza
   niente da fare sono una **riga sottile**: alta 18 px (era 44), testo da 12 px (era 15) in un grigio chiaro nuovo
   (`--ink-vuoto`: #6b7771 in chiaro, contrasto 4,66:1 sul bianco della card; #7a8c84 in scuro, 4,81:1: tutti e due sopra il
   minimo WCAG AA di 4,5:1), senza linea tra due giorni vuoti, senza freccia e non toccabili («Ven 11 dic · niente in agenda»). I
   giorni con qualcosa restano come prima (testo pieno, «N cose», la freccia, si aprono). **Misura** con 6 giorni vuoti su 7 (i
   Valenti con solo Maria Antonietta tra 3 giorni) a 360 px: la sezione aperta da **353 a 205 px** (58%), i soli 7 giorni da
   315 a 167 px (53%). Test: nuova sezione 150 (ordine, righe vuote più basse e più piccole, non toccabili, contrasto AA misurato
   in chiaro e in scuro, al massimo il 62% dello spazio di prima). Anteprime: `design/anteprime/150-giorni-vuoti-*.png` e
   `150-giorni-vuoti-prima-light.png` (com'era).

**Come tornare indietro**: «Revert» di una PR alla volta dall'ultima. Database non toccato.


## Strategia, struttura reale e prossimi 7 giorni (9 dicembre 2026, scelte di Stefano, 5 PR dalla #292, app v167–v171, migrazione 078 applicata)

1. **«La tua strategia» senza «Vedi tutto ›»** (app v167). La schermata intera mostrava le stesse cose della card, tranne le
   caselle dalla 4ª in poi (la card ne mostrava 3 e «altre N»): ora **la card mostra tutte le caselle** e la schermata intera
   non c'è più. «Cambia» apre ancora il suo foglio (salvando o con «Annulla» si torna alla card); «Scegli ›» di «Per iniziare»
   porta alla card nella scheda Obiettivo. Database non toccato.
2. **«La tua struttura reale»** (app v168, **migrazione 078**), nella scheda Obiettivo subito sotto «Il modello da duplicare»
   (che non cambia): in alto «Tu» con i VP personali, sotto un pallino neutro per ogni linea frontale della **mappa del mese in
   corso** (nome e VP di gruppo della linea, con le linee al 21% dentro come nella vista da leader), dal più alto, 3 per riga
   a 360 px, con «mappa dell'8 dicembre» sotto il titolo (`vStrutturaReale`). Un pallino apre la scheda; l'occhio sbarrato lo
   nasconde dallo schema dopo una conferma («Nascondi questa linea dallo schema?»); «Linee nascoste (N)» in fondo le mostra con
   «Mostra di nuovo». Nascondere vale solo qui: la linea resta nel Gruppo e in tutto il resto. Senza la mappa del mese in corso
   o senza linee la card non c'è; si vede anche nella versione semplificata. Niente euro, premi o animazioni. (Dal v175 il
   disegno è una gerarchia che scorre e l'occhio sbarrato è sostituito da «Scegli le linee»: vedi in cima.)
   **Database (078, `078_schema_linee_nascoste.sql`)**: tabella `schema_linee_nascoste` (partner, persona), RLS come
   `strategia_caselle`: le vede e le cambia solo il partner, e solo per una sua linea frontale nella mappa; un trigger su
   `partners` cancella la scelta quando la linea esce dalla mappa (`fuori_report_dal`) o cambia sponsor. Per toglierla:
   `078_schema_linee_nascoste_togli.sql`. **Applicata al database vero il 9 dicembre 2026**, dopo l'unione delle PR dalla #292
   alla #295 (advisor di sicurezza: niente di nuovo).
3. **Le caselle da costruire nella lista di Oggi** (app v169). «Nuovo in profondità» e «Nuova linea frontale» della strategia
   compaiono in Oggi ogni giorno finché la casella non è riempita: lo stesso riquadro della card (`vCasella`, stesso testo,
   «Lista ›» che apre la Lista con «Per la tua strategia»), una riga per casella (`caselleOggi`), subito dopo gli appuntamenti
   in ritardo, fuori dal conto delle 5 e mai in «Altre N». Non durante il percorso di partenza.
4. **«Prossimi 7 giorni»** (app v170), in fondo alla lista di Oggi: una riga sola che si apre su 7 righe chiuse, una per giorno
   da domani («Gio 10 dic · 2 cose», «… · niente in agenda»; `vProssimiSette`). Un giorno aperto mostra solo le cose da fare
   (`cosePrevisteIl`): appuntamenti e passi in agenda della Lista con ora, nome e per cosa (stessa base dei «Prossimi giorni»
   di «Il mio mese», `personeInCorso`, per 7 giorni), i clienti in agenda, i clienti che quel giorno entrano tra quelli da
   sentire (compleanno, «come si è trovato», prodotto che sta finendo, con le regole di `clientiDaSentire`) e l'ultimo giorno
   per il primo ordine di un nuovo che segui; ognuna apre la scheda. Niente numeri, obiettivi o riepiloghi. Una riga sola e non
   sette sempre aperte (scelta di Stefano) per restare entro una schermata e mezza a 360 px. Non durante il percorso di partenza.
5. **«Il mio mese» senza «Prossimi giorni»** (app v171, scelta di Stefano). «Prossimi giorni e in corso» mostrava le persone
   della Lista dei prossimi 4 giorni, un doppione di «Prossimi 7 giorni»: ora resta solo **«In corso · N»** (`vInCorso`), chi è
   in corso nella Lista senza un giorno nei prossimi 7 (senza data o più avanti), con le stesse righe di prima (fase, «fermo da
   N giorni», ×). Chi ha una data in ritardo o oggi è nella lista di Oggi, nei prossimi 7 giorni in «Prossimi 7 giorni». Nel
   percorso di partenza non cambia niente (lì «Prossimi giorni e in corso» resta in fondo alla lista di Oggi).

Test: interfaccia sezioni 98, 103, 105, 119, 139 aggiornate (niente schermata intera), nuove 143 (struttura reale), 144 (caselle
in Oggi), 145 (prossimi 7 giorni) e 147 («In corso» in «Il mio mese»; Luigi nella prima parte dei test ora passa da
«Prossimi 7 giorni»); database blocco 078 in `tests_rls.sql`. Anteprime a 360 px in chiaro e scuro:
`design/anteprime/146-strategia-card-*.png` (punto 1), `143-struttura-reale-*.png`, `144-caselle-oggi-*.png`,
`145-prossimi-sette-*.png`, `147-in-corso-*.png`.
**Come tornare indietro**: «Revert» di una PR alla volta dall'ultima; per la 078, dopo il revert della PR 2, lo script
`078_schema_linee_nascoste_togli.sql`.

## La scheda Oggi semplice (5 dicembre 2026, scelta di Stefano, 6 PR dalla #286 alla #291, app v162–v166, database non toccato)

Obiettivo: la scheda Oggi risponde a una sola domanda, **«chi sento oggi e perché»**, e sta in circa una schermata a 360 px.
Niente è stato tolto: i pezzi sono stati spostati. Durante il percorso di partenza (e nella versione semplificata) la scheda Oggi
resta com'era; «Il mio mese» mostra lì la vecchia Verifica.
1. **Primo ingresso di chi è già in attività** (PR #286, v162): un solo «Per iniziare» (salva il link personale, importa la mappa
   se hai qualcuno sotto, scegli come lavorare), che sparisce quando è fatto; le domande di una volta sola **una al giorno**
   (installa, notifiche, condivisione del Seguimi, obiettivi «Sì, confermo»: `domandaDelGiorno`, chiave
   `growup-team.domanda-giorno.<id>`), mai insieme a «Per iniziare» e mai prima del link; nessun avviso a comparsa al primo
   ingresso; formazione e chiamata con lo sponsor spente da chi dichiara il 15% (`abitudineSpenta`, si riaccendono dal Profilo);
   «Entra in Growup» e benvenuto senza «per partire bene»; il passo 2 si chiama «Dove vuoi arrivare?».
2. **«Il mio mese» al posto di «Verifica»** (PR #287, v163): le linguette sono «Oggi» e «Il mio mese» (dentro restano `giorno` e
   `guida`). In «Il mio mese», in ordine: anello dei VP con la tappa e i numeri della settimana, gruppo e clienti, abitudini
   della settimana, serie, tabella Stabilità con «Su cosa lavorare», diario, prossimi giorni e in corso (dal 9 dicembre 2026 solo
   «In corso»), «La mia analisi».
3. **«La tua strategia» nella scheda Obiettivo** (PR #288, v164), subito prima di «Il modello da duplicare», con tutto quello che aveva
   (caselle, «Come vuoi lavorare?», Cambia, Vedi tutto, le linee che aprono la scheda, «Come aiutarlo a qualificare»). Il
   riquadro «Oggi per la tua strategia» (i binari) non c'è più: i suoi motivi sono nella lista di Oggi (punto 5).
4. **La vista da leader** (PR #289, v165): chi ha **dichiarato** il 21% o più (Argento e oltre; conta la dichiarazione, non la mappa,
   `vistaLeader`) vede le linee della strategia su **10.000 VP** (i VP veri della linea, `vpLineaVeri`), con sotto la
   percentuale della persona frontale e i suoi mesi al 21% nel Performance Year (`lineaLeader`).
5. **La nuova scheda Oggi** (PR #290, v166), tre parti: la **striscia** in cima (VP del mese con la data della mappa, per i leader VP di
   gruppo e percentuale; contatti e piani della settimana con l'obiettivo; la serie; tocca e apre «Il mio mese»); **una
   lista** senza titolo (`righeOggi`): in cima l'appuntamento con l'ora come prima, poi al massimo 5 righe e «Altre N ›»,
   nell'ordine appuntamenti in ritardo → persone del gruppo da sentire (motivi di «Da seguire oggi», persone che aiuti, linee
   vicine alla soglia) → clienti → contatti della Lista (azioni del Seguimi) → complimenti; **ogni persona una volta**, vince
   il primo motivo; la riga «Abitudini» (solo se accese, non conta nelle 5); in fondo «N su M fatte» (le persone viste oggi su
   questo telefono, chiave `growup-team.oggi-visti.<id>`); senza nessuno «Oggi nessuno da sentire. Scegli qualcuno dalla tua
   Lista ›»; **in fondo una cosa sola** (la domanda del giorno o «Per iniziare»). Prende il posto di «Da fare oggi», «Anche
   da sentire», «Altri N in corso», dei binari e di «Da seguire oggi», con gli stessi dati e le stesse azioni. Il «?» di
   «Da seguire oggi» sta accanto a «N su M fatte» quando nella lista c'è qualcuno del gruppo. «Più tardi» resta
   sull'appuntamento in cima; sulle altre righe ci sono la spunta (Fatto) e la × (Togli dalla scheda Oggi), e per spostare a
   più tardi si usa l'agenda nella scheda della persona. La striscia ha un comando suo (`striscia-mese`).
6. **Misure e controllo finale** (PR #291). **Misure a 360 × 780** (la barra della prova esclusa, scheda Oggi intera): Giulia «Due mesi dopo» da 4072 px (5,2
   schermate) a **1018 px (1,3)**; i Valenti da 4359 px (5,6) a **1031 px (1,3)**. L'obiettivo era circa una schermata, al
   massimo una e mezza. Nessuna persona due volte, nessun testo a capo nella striscia e nelle righe (il motivo lungo si
   tronca con «…»), niente fuori dai 360 px: lo controlla la sezione 141 dei test, con Giulia e i Valenti. (Dal 9 dicembre 2026 il motivo non si
   tronca più: va a capo intero; vedi «Motivo leggibile» in cima.)

**Test**: verdi, tranne tre controlli che falliscono anche sul codice di partenza: 132 (dipende dalla data), «manca solo la
mappa: niente festa» (a volte fallisce da solo) e «Lia da sentire, ordina ogni 40 giorni» (a seconda dell'ora legge 39).

**Come tornare indietro**: il codice di partenza è il commit `f78f844` (il tag non si è potuto salvare: il push dei tag è
rifiutato). Si può annullare una PR alla volta dall'ultima (GitHub «Revert»), oppure riportare `growup-team/` com'era con
`git checkout f78f844 -- growup-team` e una PR nuova. Il database non è stato toccato: niente da annullare lì. La prova va
alla versione 5 dei dati (i dati salvati della prova ripartono da capo).

## Test 063 del database: passa in qualsiasi giorno del mese (5 dicembre 2026, solo `tests_rls.sql`, app e database non toccati)

Il blocco «063: «mancano X VP» negli ultimi giorni del mese» falliva il penultimo giorno del mese (`fine63` = oggi, riga di prova
già presente in `notifiche_previste`). Ora la riga si aggiorna se c'è già (`on conflict … do update`) e alla fine si rimette com'era;
il controllo è lo stesso. Provato con l'orologio di Postgres spostato (libfaketime) al 30 dicembre (penultimo), 31 dicembre (ultimo),
1° gennaio, 15 dicembre e 27 febbraio (penultimo di un mese corto), e con la data vera: sempre «TUTTI I CONTROLLI SUPERATI».

## La pagina Io diventa «Oggi» (5 dicembre 2026, scelta di Stefano, app v161, database non toccato)

La scheda in alto ora è Obiettivo · **Oggi** · Persone · Gruppo, e tutti i testi visibili seguono: «Togli dalla scheda Oggi», «Rimetti
nella scheda Oggi», «… tolto dalla scheda Oggi», «Di nuovo nella scheda Oggi», «dalla scheda Oggi», «te lo ricordo nella scheda Oggi»
(«dalla scheda Oggi», scelta di Stefano, perché «da Oggi» faceva pensare a «solo per oggi»; app v160; da v161 anche le frasi dicono «scheda Oggi», mai «pagina Oggi»). Nella scheda della
persona i due pulsanti in fondo vanno a capo sui telefoni stretti. Nel codice il nome interno resta `io` (nessun dato o
database cambiato). Test dell'interfaccia aggiornati (sezioni 15, import, compleanni).

## L'appuntamento in cima a Io (4 dicembre 2026, scelte di Stefano, app v158, database non toccato)

Obiettivo: aprendo Io il Partner capisce in pochi secondi chi deve sentire, quando e perché («Alle 10 chiama Anna · Per sapere
come va con il prodotto»). Prima l'ordine di Io guardava solo il giorno: la Lista veniva sempre prima dei Clienti, l'ora e
l'anticipo del promemoria non contavano (l'anticipo lo usava solo la notifica, 069), e con il Seguimi acceso un cliente con il
solo appuntamento non compariva da nessuna parte.
- **Regola** (una sola, `appuntamentoOggi` in `app.js`, usata da `vBinari`, `vOggiLista` e `vOggiPerTe`): solo gli appuntamenti
  di OGGI con l'ora, Lista e Clienti insieme. Uno **sale in cima quando parte il suo promemoria**: l'anticipo scelto, ma almeno
  30 minuti e al massimo 2 ore («Il giorno prima» o più e «Nessun avviso»: 30 minuti). Non dipende dalla notifica.
  «Tra 10 minuti» → «Adesso» (15 minuti) → «Era alle 10» con «Chiama Anna»: **resta in cima** finché non si tocca Fatto o Più
  tardi; un appuntamento che entra nel suo promemoria gli passa davanti. Dal giorno dopo è «In ritardo», come prima.
- **Prima del promemoria** una **riga grigia** («🕒 Alle 18 chiama Anna ›», tocca e apre la scheda) sopra «La prossima cosa», che
  resta quella di sempre (percorso, Lista, Clienti) e non è mai un appuntamento con l'ora più tardi oggi. Con un appuntamento in
  cima la riga grigia sta sotto di lui. Una sola riga grigia: gli altri appuntamenti di oggi restano nelle righe con la loro ora.
- **La frase**, solo con i dati presenti: verbo dal «Come» (telefono «chiama», WhatsApp «scrivi a/ad», di persona «vedi»,
  niente «senti»); «Alle 10», «Alle 10:30», «All'1»; motivo **neutro** da «Per cosa» (l'app non sa se è un uomo o una donna:
  «Per sapere come va con Shampoo …» con il prodotto dell'ordine, se no «con il prodotto»), poi la nota; senza motivo nessuna riga.
- **Mai due volte**: chi è in cima o nella riga grigia esce dalle righe sotto (binari, lista di oggi, azioni e «Anche da
  sentire» del Seguimi; torna con ✓ quando è fatto). Nel Seguimi una persona non è più insieme Contatto e Follow-up.
- **Comandi di sempre**: Fatto chiede com'è andata; **Più tardi** (e «Non risponde» di oggi) riapre l'agenda con l'**ora vuota**.
- **Dove**: con il Seguimi in cima a «Da fare oggi» (nessun riquadro in più); per chi inizia (anche nella versione semplificata)
  nella card «La prossima cosa», dove il passo del percorso aspetta mentre c'è un appuntamento in cima (resta nella card del
  percorso). Con il Seguimi i clienti in agenda oggi sono tra «Anche da sentire».
- Con Io aperta la pagina si aggiorna ogni minuto solo se oggi c'è un appuntamento con l'ora («Tra 9 minuti», «Adesso»).
Test: interfaccia sezione 136 (regole dell'anticipo e della frase; 9:00 con appuntamento alle 18; 9:50 con appuntamento alle 10,
poi «Adesso» senza toccare, Fatto; Più tardi con l'ora vuota; 10:40 «Era alle 10» e uno in arrivo che passa davanti; senza
modalità e senza motivo; promemoria di 2 ore e il giorno prima; Seguimi acceso; chi inizia; 360 px). Anteprime
`design/anteprime/136-appuntamento-cima-light/dark.png`.

## Le mappe dei mesi chiusi: le regole in breve e i test (4 dicembre 2026, punto 5 di Stefano, app v157, database non toccato)

Il quadro completo dopo i punti 2, 3 e 4 (PR #278, #279, #280 e #281):
- **Amway non cambia le mappe di un mese chiuso.** Il mese di una mappa lo decide solo il report («Mese di competenza»), mai il
  giorno in cui la si importa. Nessun termine del giorno 5: la mappa di un mese chiuso si importa in qualsiasi giorno.
- **La mappa di chiusura** di un mese è una mappa di quel mese scaricata dal 1° del mese dopo (`dati_al`), scritta dall'admin o da
  chi è nella mappa (`mappa_chiusura_presente`, 076). Se c'è già, un nuovo import di quel mese non scrive niente: «Mappa di
  novembre già presente: nessuna novità», nessun avviso, complimento o festa.
- **Il promemoria** «! Manca la mappa di chiusura di novembre: importala quando puoi» lo vede solo l'admin, finché quella mappa
  manca; nessun altro partner vede promemoria di import (077).
- **Migrazioni applicate al database vero il 4 dicembre 2026** (PR unite su richiesta di Stefano), in ordine: 074 del primo
  ordine, 075, 075b (fermato il lavoro del giorno 5), 076, 077. Prima della 076 controllato che `importa_mappa`,
  `salva_mese_passato` e `salva_numero` sul database vero fossero identiche a quelle della 072 e della 051.
- **La regola di Amway, confermata da Stefano**: le mappe si bloccano alle 23:59 dell'ultimo giorno del mese; tutto quello che
  si scarica dopo (dal 1° del mese dopo, ora italiana) è definitivo e sempre uguale. È la «mappa di chiusura» dell'app.

Test aggiunti (punto 5), tutti con il 10 dicembre 2026 come giorno di prova:
- interfaccia sezione 135: l'admin con la sola mappa di metà novembre vede il promemoria; importa la mappa di novembre scaricata il
  10 dicembre: accettata, va su novembre (dicembre non cambia) e il promemoria sparisce; la stessa mappa di nuovo: «Mappa di
  novembre già presente: nessuna novità», un solo foglio, nessun avviso, toast, festa, «al suo posto» o complimento, nessuna
  chiamata al database e nessun dato cambiato (nemmeno la memoria del telefono); un partner non admin in attività da anni (vede
  tutta l'app) non vede il promemoria in nessuna pagina, né senza né con la mappa di chiusura. Anteprime a 360 px
  `design/anteprime/135-punto5-light/dark.png`.
- database «punto 5»: la mappa del mese chiuso importata il 10 del mese dopo va su quel mese ed è la mappa di chiusura; importata
  di nuovo risponde «già presente», nessuna riga cambiata e nessun avviso in più (`notifiche_eventi`).
- Restano i casi già coperti: sezioni 45 e 84 dell'interfaccia (promemoria admin; chi inizia), 132 e 133, e i blocchi 075, 076,
  077 dei test del database.

## Il promemoria dell'import solo per l'admin (4 dicembre 2026, punto 4 di Stefano, app v157, migrazione 077 applicata)

- **Solo l'admin**, in «Il mio giorno» (dove c'era il promemoria dell'import), se per il mese appena chiuso manca la mappa di
  chiusura (`mappaChiusura`: una mappa di quel mese scaricata dal 1° del mese dopo): in ambra «! Manca la mappa di chiusura di
  novembre: importala quando puoi», con «Importa da Amway» (`vPromemoriaChiusura`). Nessuna data né scadenza. Sparisce appena
  la mappa c'è: il suo import vale per tutto il gruppo.
- **Gli altri partner non vedono nessun promemoria di import**: tolta la card «L'ultimo report è del …: N giorni fa» (prima per
  chi aveva un gruppo e aveva già importato, dopo 7 giorni) e, dalla notifica «Growup · oggi», la frase «il report mappe ha N
  giorni» (077, per tutti). Il passo «Importa la tua mappa» del percorso di partenza resta: non è un promemoria.
- Resta la regola della Verifica com'è oggi (punto 7 della diagnosi): niente cambiato.
- Per togliere la 077: `077_niente_promemoria_import_togli.sql`. **Applicata al database vero il 4 dicembre 2026.**
Test: database (nella notifica del mattino nessun promemoria di import); interfaccia sezione 45 aggiornata (admin senza mappa di
chiusura: il promemoria in ambra, con il «!» ambra, senza date; con la mappa di chiusura sparisce; 360 px) e sezione 84 (chi inizia:
nessun promemoria); anteprime `design/anteprime/134-promemoria-chiusura-light/dark.png`.

## La mappa di un mese chiuso già presente non cambia niente (4 dicembre 2026, punto 3 di Stefano, app v156, migrazione 076 applicata)

- **La mappa di chiusura** di un mese: i numeri di quel mese di chi importa vengono da un file **scaricato** dal 1° del mese dopo
  in poi (data e ora del file, ora italiana; non l'ora dell'import). La scrive l'import della propria mappa o di quella della
  upline (l'admin copre tutto il gruppo). Database: `mappa_chiusura_presente` (non si chiama dal telefono); app: `chiusuraPresente`.
- **Import di un mese chiuso già presente**: l'app non chiama il database e mostra solo «Mappa di novembre già presente: nessuna
  novità» nel foglio (niente toast che lo ripete). Se il telefono ha dati vecchi, `importa_mappa` e `salva_mese_passato` si
  fermano lo stesso all'inizio con `mappa_gia_presente`, prima di scrivere: niente doppioni, nessun dato cambiato (numeri,
  posizioni, fotografia), nessun avviso allo sponsor, complimento, festa o «è al suo posto nella mappa».
- La prima mappa di chiusura si importa come sempre, in qualsiasi giorno, anche se c'era una mappa di metà mese.
- **Sicurezza** (controllo automatico): i numeri di una mappa di chiusura li sostituisce l'import di un admin; un partner solo i
  propri e solo se non li ha scritti un admin (`salva_numero`). «Già presente» vale solo per una mappa di chiusura importata dalla
  persona stessa o da un admin: una data di scaricamento finta di un altro partner non blocca mai i numeri di nessuno. L'app salta
  la chiamata al database solo se la mappa di chiusura l'ha importata la persona stessa; negli altri casi decide il database.
- Per toglierla: `076_mappa_gia_presente_togli.sql`. **Applicata al database vero il 4 dicembre 2026.**
Test: database (metà mese poi chiusura; stessa mappa due volte, file diverso dello stesso mese, `importa_mappa`, il downline:
sempre «già presente», niente cambiato e nessun avviso in più; i test della 046 e della 072 ora usano mappe di metà mese per i
casi dello stesso mese); interfaccia sezione 133 (il 10 dicembre la mappa di novembre accettata su novembre, ripetuta: messaggio,
nessuna chiamata, nessun dato cambiato; con i dati del telefono vecchi risponde il database; anteprime
`design/anteprime/133-mappa-gia-presente-light/dark.png`).

## Niente più termine del giorno 5 (4 dicembre 2026, punto 2 di Stefano, app v155, migrazioni 075 e 075b applicate)

- **Perché**: Stefano ha verificato che Amway non permette a nessuno di modificare le mappe di un mese chiuso; una mappa del mese
  precedente importata dopo la chiusura è identica a quella già presente. Il mese di una mappa lo decide solo il «Mese di
  competenza» del report (046): il 5 non entrava in nessun calcolo dell'import (diagnosi del 4 dicembre).
- **Registrazioni** (contatti, inviti, piani, clienti…): il mese in corso e il mese precedente, **in qualsiasi giorno** (prima il
  precedente solo fino al giorno 5). Mai nel futuro, mai due mesi fa. Database: `mese_aperto` (075); app: `primaDataAperta()`
  (le attività della scheda partner dal 1° del mese prima) e il messaggio `mese_chiuso` senza «fino al giorno 5».
- **Notifica «Growup · oggi»**: tolta solo la frase «il mese di … si chiude il 5»; le altre parti restano.
- **Profilo** (copia dei dati, solo admin): «Una volta al mese.» al posto di «… dopo la chiusura del giorno 5».
- Tolta l'impostazione `chiusura_mese_giorno` (database e versione di prova). Lo storico congelato (`monthly_totals`) dalla 063
  non lo legge più l'app: tabella e dati restano, si ferma solo l'attività pianificata del giorno 5 (`075b`, solo su Supabase).
  Per toglierla: `075_senza_termine_togli.sql` (e `006b` per rimettere l'attività pianificata).
- **Applicate al database vero il 4 dicembre 2026**: 075, poi 075b.
Test: database (il mese precedente aperto dal 1° all'ultimo giorno, due mesi fa no, impostazione tolta, il 3 del mese la notifica
con il Seguimi e senza la chiusura); interfaccia sezione 132 (3 e 10 dicembre: mese precedente aperto, nessun testo sul giorno 5
in Io, Gruppo, Obiettivo e Profilo, 360 px; anteprime `design/anteprime/132-senza-termine-light/dark.png`).

## Il primo ordine lo vedono la persona e la sua upline (4 dicembre 2026, punto 2 di Stefano, app v154, migrazione 074 applicata)

- La regola dell'app vale anche per il primo ordine: lo vedono **la persona e tutta la sua upline secondo la mappa, mai
  un'altra linea**. Prima (073) lo vedeva anche chi aveva invitato la persona, pure se la mappa l'aveva messa in un'altra linea.
- **Database (074, `074_primo_ordine_upline.sql`)**: una funzione sola, `vedo_primo_ordine`: la persona, chi la vede nel
  gruppo (`vedo`) e chi l'ha invitata solo se la mappa l'ha messa sotto di lui (o non l'ha ancora messa in nessuna linea).
  La seguono la lettura di `primi_ordini`, i VP del primo ordine in `partenze()`, `ordini_in_attesa()` («ordine confermato,
  in attesa della mappa») e l'avviso della fase 3 a chi ha invitato. `partenze()` ha in più `altra_linea`. Nessun dato
  cambiato. Per toglierla: `074_primo_ordine_upline_togli.sql`. **Applicata al database vero il 4 dicembre 2026.**
- **App**: in «I tuoi nuovi in partenza» una persona invitata e finita in un'altra linea compare senza la fase del primo
  ordine («Fase N di 4»); niente pillola, card, complimento o «Da seguire oggi» sul suo primo ordine. Oggi nei dati veri
  nessuna persona è in questa situazione.
Test: `sh test/db.sh` (controlli 074: chi invita da un'altra linea non legge, non riceve l'avviso, non sa dell'ordine in
attesa; lo sponsor nella mappa e R sì; B, sotto A ma non sopra la persona, no; anon no); interfaccia sezione 131 (anteprime
`design/anteprime/131-altra-linea-light/dark.png`).

## La tappa «Primo ordine» della pagina Obiettivo e il Gruppo (4 dicembre 2026, scelte di Stefano, app v153, database non toccato)

- **La tappa** segue la regola unica (`tappaFatta`, `senzaTappaOrdine`, `tappePercorso`):
  - resta aperta finché non c'è un primo ordine nella mappa. Nei 30 giorni «Almeno 50 VP personali entro il …» con «Mancano N
    giorni per non pagare i 40 € di iscrizione»; dopo il 30° giorno «Primo ordine non fatto nei 30 giorni», senza giorni;
  - un primo ordine qualsiasi (anche di pochi VP, anche dopo i 30 giorni) la chiude e il percorso va avanti a «Primi clienti»;
  - **✓ verde e festa «Tappa raggiunta» solo con la promozione**; sotto i 50 o dopo i 30 giorni la riga è chiusa ma senza ✓
    (cerchio grigio con il numero), niente festa e niente pillola «✓ Primo ordine»;
  - **chi entra nell'app già iscritto da più di 30 giorni** (iscrizione → primo ingresso) non ha la tappa: non compare, il
    percorso parte da «Primi clienti» e si conta «Tappa 1 di 9».
  Prima: la tappa era fatta con 50 VP nei 30 giorni o con 50 VP in un mese qualsiasi.
- **Gruppo**: «Nuovo · ordine ✓» solo con la promozione, «Nuovo · sotto i 50» sotto i 50; dal primo ordine salvato, anche se
  è nella mappa del mese prima (prima guardava solo il mese in corso).
- `CLAUDE.md`: il principio di Stefano, l'app il più semplice possibile.
Test: interfaccia sezione 130 (promozione con ✓ e festa; 15 poi 60 VP senza festa e senza ✓; giorno 31 senza ordine e poi
l'ordine; iscritto da anni senza tappa; Gruppo; anteprime `design/anteprime/130-tappa-ordine-light/dark.png`).

## La fase 3 «Ordine» del percorso (4 dicembre 2026, punto 6 di Stefano, app v152, database: l'avviso è nella 073)

- Il percorso del nuovo usa la regola unica (`esitoPrimoOrdine`, in `primoOrdinePercorso`):
  - **promozione** e **sotto i 50**: la fase 3 si chiude con la festa di sempre («Fase 3 completata! Il tuo primo ordine è
    nella mappa.»). Nei due binari «✓ primo ordine · 15 VP» e, su una riga sua, «sotto i 50 VP della promozione» (tolta la
    frase «iscrizione a pagamento»). Una mappa dopo con più VP non cambia niente;
  - **non fatto** (30 giorni senza mappa con VP): resta nella fase 3, «Primo ordine non fatto nei 30 giorni», niente conto
    alla rovescia; «La prossima cosa» è «Il tuo primo ordine · Non fatto nei 30 giorni · il percorso lo aspetta». Alla prima
    mappa con VP, anche dopo i 30 giorni, la fase 3 si chiude con la festa; l'esito resta non fatto (nei due binari «dopo i 30
    giorni», niente complimento allo sponsor);
  - «Ordine confermato · in attesa della mappa» con «!» resta com'era.
- **Lo sponsor** (scheda del nuovo, «Il primo ordine») vede lo stesso stato: «fatto · 62 VP», «fatto · 15 VP, sotto i 50 VP
  della promozione», «fatto · 40 VP, dopo i 30 giorni», «non fatto nei 30 giorni».
- **L'avviso allo sponsor** alla chiusura della fase 3 (database, migrazione 073): con la promozione il testo di prima, sotto
  i 50 o dopo i 30 giorni «… ha fatto il primo ordine.», anche per lo sponsor reale.
- Non toccati (domanda aperta a Stefano): la tappa «Primo ordine» della pagina Obiettivo, che ha ancora la sua regola (50 VP
  in una mappa: con 15 e poi 60 VP compare «Tappa raggiunta · Primo ordine»), e la pillola «Nuovo · ordine ✓» del Gruppo.
Test: interfaccia sezione 129 (promozione, 15 poi 60 VP, giorno 31 senza ordine, ordine al giorno 31 e al giorno 40, lo
sponsor, il complimento solo con la promozione; anteprime `design/anteprime/129-fase-ordine-light/dark.png`); sezione 61
aggiornata alla nuova nota.

## Il primo ordine in Io → «Da seguire oggi» (4 dicembre 2026, punto 5 di Stefano, app v151, database non toccato)

- Stesse persone di prima (prima linea, chi ho invitato, più in profondità solo sotto uno sponsor non attivo), ma il primo
  ordine ora vale per **tutte**, anche per chi non usa l'app (prima il preavviso c'era solo per i nuovi invitati con l'app), con
  la regola unica (`esitoPrimoOrdine`):
  - **preavviso** (nessuna mappa con VP, 7 giorni o meno alla fine dei 30; prima 6): ambra «! Da sentire», «Primo ordine non
    ancora fatto · restano 7 giorni» («resta 1 giorno», «oggi è l'ultimo giorno»; tolto «dei 30»). Con l'ordine confermato in
    attesa della mappa, o la partenza completata, niente;
  - **promozione**: verde «✓ Complimento» per 7 giorni da quando l'app lo vede, anche se la mappa è del mese prima: «Primo
    ordine nella mappa · 51,15 VP · mappa del 1° dicembre» (prima solo per chi era iscritto nel mese in corso o in quello prima,
    e con qualsiasi VP);
  - **sotto i 50**: ambra «! Da sentire», mai un complimento, per 7 giorni: «Primo ordine sotto i 50 VP · 15,17 VP · mappa del
    4 dicembre»;
  - **non fatto**: ambra «! Da sentire», «Primo ordine non fatto nei 30 giorni», per 7 giorni dalla scadenza (giorni 31-37).
  - complimento e «sotto i 50» partono solo se la mappa del primo ordine è stata scaricata negli ultimi 7 giorni: chi ha fatto il
    primo ordine mesi fa non compare la prima volta che lo sponsor apre l'app (al suo posto resta l'eventuale complimento della
    percentuale).
  «Fatto» funziona come prima. Il «?» del riquadro dice i motivi nuovi. Come gli altri motivi, uno lungo va su due righe a 360 px.
Test: interfaccia sezione 128 (complimento con dicembre a 0; sotto i 50 senza complimento, anche con 60 VP dopo; preavviso giorno
23 sì e 22 no; non fatto giorno 31 e 37 sì, 38 no; ordine al giorno 40 senza complimento; sotto uno sponsor attivo no; primo ordine di giugno nessun complimento; 7 giorni;
«Fatto»; 360 px; anteprime `design/anteprime/128-da-seguire-light/dark.png`); sezione 90 aggiornata (il preavviso senza «dei 30»;
la persona «oltre i 30 giorni» ora è oltre da più di 7 giorni).

## La card «Il primo ordine» nella scheda (4 dicembre 2026, punti 3 e 4 di Stefano, app v150, database non toccato)

- Nella scheda di chi **non usa l'app** la card segue la regola unica (`esitoPrimoOrdine`) e resta dal giorno dell'iscrizione
  al **giorno 30 compreso** (prima spariva già il giorno 30), poi sparisce:
  - **in attesa** (nessuna mappa con VP): com'era, VP / 50 con la barra e «restano N giorni» («resta 1 giorno», «oggi è
    l'ultimo giorno»);
  - **promozione**: in verde «✓ Fatto · 51,15 VP» e sotto «mappa del 1° dicembre»; niente giorni né barra;
  - **sotto i 50**: neutra «Primo ordine · 15,17 VP», «mappa del 4 dicembre», «sotto i 50 VP della promozione»; niente giorni,
    barra né verde (tolta la frase «iscrizione a pagamento»);
  - **non fatto**: la card non c'è.
  Ogni pezzo sta su una riga sua (`.esito-ordine`), così a 360 px niente va a capo; la frase «Non usa Growup…» e «Invitalo in
  Growup» restano come prima. La data è quella della mappa del primo ordine (il giorno in cui è stata scaricata).
- **I numeri della scheda** (VP personali e di gruppo, linee attive, percentuale) restano quelli del mese in corso dall'ultima
  mappa: con dicembre a 0 si vede 0, anche con il primo ordine fatto a novembre (punto 3: niente cambiato, solo provato).
Test: interfaccia sezione 127 (ordine a fine novembre e dicembre a 0: riquadri a 0 e card ✓ verde; sotto i 50 neutra; in
attesa come prima; giorno 30 sì e giorno 31 no; non fatto niente; 360 px su una riga; anteprime
`design/anteprime/127-primo-ordine-light/dark.png`).

## Il primo ordine: la regola unica (4 dicembre 2026, punto 2 di Stefano, app v149, migrazione 073 applicata)

- **Il difetto** (diagnosi del 4 dicembre): ogni parte dell'app calcolava il primo ordine a modo suo. La scheda guardava solo la
  mappa del mese in corso (un ordine a fine novembre, nella mappa di novembre scaricata il 1° dicembre, a dicembre risultava
  «0 / 50 VP · restano 23 giorni»); «Da seguire oggi» dava il complimento con qualsiasi VP (anche 15); la fase 3, lo sponsor,
  l'avviso e la festa prendevano il primo mese con VP, ma con la mappa più recente di quel mese (che cambia) e senza i 30 giorni.
- **La regola** (scelte di Stefano): conta la **prima mappa importata**, dal mese di iscrizione, con VP personali maggiori di 0.
  Appena c'è si salva e **da lì nessuna mappa conta più** per il primo ordine (né una più recente dello stesso mese, né i mesi
  dopo). Esiti: **promozione** (entro i 30 giorni, almeno 50 VP), **sotto i 50** (entro i 30 giorni, meno di 50; resta così),
  **non fatto** (30 giorni passati senza mappa con VP, anche se l'ordine arriva dopo), **in attesa** (prima). Il giorno della
  mappa è quello di scaricamento, al più tardi l'ultimo giorno del suo mese (un mese conta fino al suo ultimo giorno); il
  giorno dell'iscrizione è il giorno 0, il giorno 30 l'ultimo.
- **Database (073, `073_primo_ordine.sql`)**: tabella `primi_ordini` (mese, VP, data della mappa; una riga per persona),
  scritta solo dai trigger delle mappe (`numeri_mese`) e della data di iscrizione; letta da sé, da chi vede la persona e da chi
  l'ha invitata. `primo_ordine_esito` dà l'esito. L'**avviso allo sponsor** della fase 3: con la promozione quello di prima
  («… è il momento di un complimento.»), altrimenti «… ha fatto il primo ordine.». `partenze()` dà i VP salvati. Chi ha già delle
  mappe si riempie con quello che c'è oggi. Per toglierla: `073_primo_ordine_togli.sql`. **Applicata al database vero il 4
  dicembre 2026** (PR #272–#275 unite da Claude su richiesta di Stefano): 90 primi ordini salvati da quello che c'era;
  advisor di sicurezza di Supabase senza avvisi nuovi.
- **App**: una funzione sola, `esitoPrimoOrdine(pid)` (con `regolaPrimoOrdine`, `giornoPrimoOrdine`, `dataIscrizioneDi`), dai
  primi ordini letti all'apertura e dopo ogni import (`st.primiOrdini`). In questa consegna non cambia ancora nessuna schermata:
  scheda, «Da seguire oggi», percorso e festa passano a lei nelle prossime consegne (punti 4, 5 e 6). La versione di prova fa
  lo stesso (`prova/api-prova.js`). Nei test il telefono può partire in un giorno preciso (`apri({ orologio })`).
Test: `sh test/db.sh` (controlli 073: ordine a fine mese promozione anche con dicembre a 0; più mappe nello stesso mese resta la
prima; sotto i 50 resta tale con 60 e 70 VP dopo; giorno 30 in attesa e giorno 31 non fatto; ordine al giorno 40 non fatto; la
mappa del 1° del mese conta nel suo mese; data di iscrizione che arriva o si sposta; chi legge e chi no; nessuna scrittura
dall'app; l'avviso sotto i 50 senza complimento; partenze() con i VP salvati); interfaccia sezione 126 (gli stessi casi con il
telefono al 4 dicembre 2026).

## Confronta fino a 3 mesi chiusi (2 dicembre 2026, scelta di Stefano: proposta A della tavola, app v148, database non toccato)

- Dal selettore del mese di «La mia struttura» (Gruppo), l'ultima voce **«Confronta mesi…»** (c'è con almeno 2 fotografie).
  In cima la fascia neutra «🕘 Confronto · mappe dei mesi chiusi · non modificabili» con «Torna a questo mese».
- Si scelgono **fino a 3 mesi** chiusi con la fotografia (all'inizio gli ultimi 3; con 3 scelti gli altri sono spenti, almeno
  uno resta sempre). Una **tabella**: una riga per persona (io «Tu» in cima, poi l'ordine della struttura del mese più recente;
  chi non c'è più in fondo), una colonna per mese in ordine di tempo con **VP di gruppo** (▲▼ rispetto al mese prima scelto),
  **VP personali** e **percentuale**; «—» se non era in quella mappa. Sotto il nome «nuovo a ottobre», «a settembre sotto Pia»
  (se lo sponsor era un altro) o «non c'è a novembre». Il nome sta su una riga intera e i numeri sotto: a 360 px sta tutto.
- Solo i dati delle fotografie (072, `fotografia_mese`: io e la parte sotto di me), lette solo per i mesi scelti: mai l'upline,
  sola lettura, niente schede da aprire. Lasciando il Gruppo, o scegliendo un mese dal selettore, il confronto si chiude.
- Funzioni nuove `apriConfronto`, `caricaConfronto`, `vConfrontoMesi` (`CONFRONTO_MAX` = 3; `vConfronto` è il riquadro della scheda partner, un'altra cosa). Tavola di prova con le tre proposte:
  https://claude.ai/artifact/7Hu6Uk6FRqWAjh9NmEeCjf (scelta la A, con VP personali, VP di gruppo e percentuale).
Test: interfaccia sezione 125 (la voce nel selettore; fascia; gli ultimi 3 mesi e il quarto spento; colonne in ordine; solo
le tre fotografie lette; l'ordine delle righe; i numeri di ognuno con ▲▼ e «—»; le note nuovo / sotto / non c'è; mai l'upline;
sola lettura; 360 px; cambiare i mesi, uno solo, almeno uno; uscire in tre modi; anteprime
`design/anteprime/125-confronto-light/dark.png`).

## La fotografia dei mesi chiusi (2 dicembre 2026, richiesta di Stefano, app v147, migrazioni 072 e 072b applicate)

- **Prima** il database conservava dei mesi chiusi solo i numeri per codice (`numeri_mese`: VP, percentuale, linee dell'ultimo
  file del mese), non chi stava sotto chi: lo sponsor di ognuno è uno solo e ogni mappa più recente lo sovrascrive (046).
- **Database (072, `072_fotografia_mese.sql`)**: tabella `fotografie_mesi`, una riga per mese e codice, solo i dati della mappa
  Amway (codice, nome, codice dello sponsor, VP personali e di gruppo, percentuale, gruppo nascosto, data e ora del file).
  La scrive solo l'import (`importa_mappa` e `salva_mese_passato` chiamano `salva_fotografia`), con le scelte di Stefano:
  vale sempre la mappa **più recente** per data e ora di scaricamento, anche di un partner (la parte sotto di lui si aggiorna
  con la sua mappa più recente; una mappa più vecchia non cambia niente); nessun termine (dopo la chiusura Amway non cambia
  le mappe); si parte dal **prossimo import**, niente ricostruzione dei mesi già passati. Nessuno la modifica dall'app, nemmeno
  l'admin: niente permessi sulla tabella e un blocco nel database. Si cancella da sola dopo **12 mesi** (`pulisci_fotografie`,
  a ogni import e ogni notte con `072b_fotografie_cron.sql`). Si legge con `fotografia_mese` (sé e la parte sotto di sé com'era,
  mai l'upline né altre linee, solo i mesi chiusi) e `fotografie_mie` (quali mesi). Per toglierla: `072_fotografia_mese_togli.sql`
  (cancella anche le fotografie salvate). Anche in `installa_tutto.sql`.
- **L'import di un mese passato** ora manda anche nome e sponsor di ognuno (prima solo codice e numeri), altrimenti la
  fotografia di novembre importata a dicembre non direbbe chi stava sotto chi. Le versioni vecchie dell'app sui telefoni
  (senza sponsor) non salvano la fotografia e non rompono niente.
- **App**: in Gruppo → La mia struttura, accanto al titolo, il selettore «Questo mese» e i mesi chiusi con la fotografia (solo
  se ce n'è almeno una; allora «Contrai tutto» scende accanto a «Importa da Amway»). In un mese chiuso: in cima la **fascia
  neutra** (i colori grigio caldo del «modello da duplicare», non ambra né pesca) «🕘 Novembre 2026 · mappa del 2 dicembre ·
  non modificabile» con «Torna a questo mese»; la struttura come nella vista di sempre (livelli e colori, ▾, ricerca,
  Contrai/Espandi tutto) ma con i dati della fotografia; niente Invita, Importa, Nascondi, filtri, preferiti, nuovi in
  partenza né pallino «usa l'app» (non è un dato Amway). Le **schede** si aprono con i dati della fotografia e la stessa
  fascia: posizione e strada da «Tu» com'erano (punto 1), VP, linee attive (frontali dalla soglia), percentuale, linee
  frontali; niente Azioni. I gruppi chiusi della fotografia non toccano quelli di questo mese; lasciando il Gruppo si torna a
  questo mese. Funzioni nuove `vSceltaMese`, `vFasciaFoto`, `vStrutturaFoto`, `vSchedaFoto`, `scegliMeseFoto`, `esciFoto`;
  `vPosizione` (la riga del punto 1, riusata). La versione di prova fa lo stesso del database (`prova/api-prova.js`).
- **Privacy**: nell'informativa (sezione «Per quanto») «Le mappe dei mesi chiusi si conservano 12 mesi, solo con i dati della
  mappa Amway (codice, nome, sponsor, VP e percentuale), poi si cancellano da sole.»; riga nuova in `PRIVACY.md`. (Il file
  `privacy.html` non esiste: l'informativa sta dentro l'app.) Riga 072 in `SICUREZZA.md`.
- **Applicate al database vero il 2 dicembre 2026** (ok di Stefano, dopo l'unione delle PR #267-#270), con il connettore.
  Prima controllato che `importa_mappa` e `salva_mese_passato` sul database fossero uguali a quelle dei file e che la tabella
  non ci fosse. Dopo: le sette funzioni identiche a quelle di `installa_tutto.sql`; la tabella con RLS, nessun permesso per
  `anon` e `authenticated`, i due trigger del blocco; `salva_fotografia`, `pulisci_fotografie` e il blocco non si chiamano dal
  telefono, `fotografie_mie` e `fotografia_mese` sì (solo `authenticated`). Prova vera in un blocco annullato alla fine, con
  codici inventati: 2 righe salvate (la riga staccata dal gruppo no), il blocco rifiuta la modifica, la pulizia non toglie
  niente; dopo, nessuna riga rimasta. L'attività della notte `growup-fotografie-12-mesi` (02:45 UTC) è attiva. Avvisi di
  sicurezza di Supabase: gli stessi tipi di prima, con la tabella nuova senza regole (voluto: si legge solo dalle funzioni) e le
  due funzioni di lettura chiamabili da chi è collegato (voluto, con i controlli dentro).
- La prima fotografia nasce al primo import di una mappa; il confronto si vede con almeno due mesi chiusi fotografati
  (si possono reimportare i file di chiusura dei mesi passati).
Test: `sh test/db.sh` (controlli 072: l'import di R salva sé e il suo gruppo, la riga staccata no; nemmeno l'admin legge,
cambia, cancella o aggiunge righe dall'app; `salva_fotografia` e la pulizia non si chiamano dal telefono; R vede tutto, A solo
sé e sotto senza il suo sponsor, B (downline) solo sé e sotto, C (altra linea) solo sé, un telefono non collegato niente, senza
accesso rifiutato; il mese in corso non è una fotografia; la mappa più recente di A aggiorna solo la sua parte; una mappa più
vecchia non cambia niente; il blocco anche fuori dall'app; dopo 12 mesi si cancella; senza sponsor nessuna fotografia; tutti e
due gli import la salvano); interfaccia sezione 124 (l'import di novembre salva la fotografia, solo dati Amway, nome e
sponsor mandati; il selettore accanto al titolo; fascia e testo, colore neutro; Giada sotto Marco com'era, stesso colore del
3° livello, VP della fotografia; mai l'upline; niente Invita, Importa, Nascondi, filtri, pallino; 360 px; Contrai/Espandi;
la scheda con fascia, posizione, strada, dati e niente azioni, la strada e «‹ Indietro»; «Torna a questo mese» con i gruppi
chiusi di prima; lasciando il Gruppo; l'informativa; Marco vede solo sé e sotto; anteprime
`design/anteprime/124-fotografia-light/dark.png`).

## Appuntamento in Io: «Fatto» e «Togli» lo tolgono davvero (2 dicembre 2026, difetto segnalato da Stefano, app v146, database non toccato)

- **Il difetto** (riprodotto prima con il test 123: 9 controlli rossi): «Togli X da Io» (la × delle righe di Io e «Togli da Io»
  in fondo alla scheda) nascondeva la persona ma **lasciava l'appuntamento in agenda** (icona accesa, «In agenda» nella
  scheda, avviso sul telefono); con il **Seguimi** acceso l'appuntamento tolto **restava in «Da fare oggi»**, anche
  ricaricando l'app (le azioni del giorno sono salvate); nessuna conferma e nessun Annulla.
- **Adesso** ogni «Togli» di un appuntamento passa da una funzione sola, `togliAppuntamento`: «Togli dall'agenda» in fondo
  al foglio «In agenda» (Più tardi / Cambia), la × del riquadro «In agenda» di Lista e Clienti, la × delle righe di Io e
  «Togli da Io» quando la persona ha un appuntamento. **Chiede conferma** («Togliere l'appuntamento con Anna? Anna resta
  nella Lista con i suoi passi: si toglie solo l'appuntamento.»), svuota tutta l'agenda **nel database** e toglie la persona
  dalle azioni di oggi del Seguimi (salvate nel database, le proposte scendono di uno), poi **Annulla** per 5 secondi, che
  rimette tutto com'era (giorno, ora, per cosa, come, avviso, Seguimi). La × di Io e «Togli da Io» tolgono anche da Io, come
  prima. Passi, fase e persona non si toccano. Senza appuntamento la × di Io fa come prima (toglie solo da Io).
  **Cambia un comportamento di prima**: la × di una persona con un appuntamento nei prossimi giorni toglieva solo da Io e
  lasciava la data; ora toglie anche l'appuntamento (con conferma e Annulla). Aggiornato il controllo vecchio di Luigi.
- **«Fatto»** apre «Com'è andata?»; la risposta segna il passo e chiude l'appuntamento (era già così): non ricompare né
  ricaricando né il giorno dopo (provato nel test).
- **«Non ora» sul riordino** (scelta di Stefano): vale come «Rimanda» di 7 giorni (`GIORNI_NON_ORA_RIORDINO`). Il cliente va in
  agenda tra 7 giorni per il riordino (icona accesa) e intanto non torna in Io tra quelli da sentire. Prima l'agenda si svuotava
  e, con il riordino ancora atteso, il cliente ricompariva subito in Io. Lo stesso vale con il Seguimi: i clienti da sentire di
  Io passano tutti da `clientiDaSentireOggi` (senza chi ha un appuntamento più avanti), anche «Da fare oggi» e il riepilogo
  del mattino, che prima non lo guardavano; dopo «Non ora» l'azione del cliente in «Da fare oggi» risulta fatta.
- Io (la prossima cosa, i binari, la lista di oggi), «Da fare oggi», la Lista con l'icona del calendario e la scheda leggono
  tutti lo stesso dato ricaricato dopo ogni «Togli». I complimenti di «Da seguire oggi» non cambiano.
Test: interfaccia sezione 123 (conferma e Annulla di «Togli dall'agenda», «Togli da Io» in fondo alla scheda, la × di una riga
di Io, «Fatto» → «Piano mostrato»; nel database tutti i campi dell'agenda vuoti, passi e persona restano; icona spenta e
«Nessun giorno»; ricaricando e il giorno dopo niente in Io; con il Seguimi «Da fare oggi» e le azioni salvate senza Anna;
il complimento resta; anteprime `design/anteprime/123-togli-light/dark.png`).

## La scheda del partner dice in che linea è (2 dicembre 2026, richiesta di Stefano, app v145, database non toccato)

- Sotto il nome, una riga con la **posizione rispetto a chi guarda**, con il cerchietto di profondità dello stesso colore e
  numero di «La mia struttura»: «**Prima linea**» per un frontale, «**Linea di Marco · 3° livello**» più sotto.
- Sotto ancora la **strada**: «Tu › Marco › Giada». Ogni nome tranne il suo apre la sua scheda («‹ Indietro» torna a quella
  di prima). Si parte sempre da «**Tu**»: la catena si ferma a chi guarda, quindi l'upline non compare mai.
- Strada lunga (più di 3 nomi dopo «Tu»): «Tu › frontale › … › ultimi due». Sempre **una riga a 360 px**: i nomi si dividono
  lo spazio e, se non ci stanno, finiscono con i puntini. I nomi dietro «…» li legge il lettore di schermo.
- Vale da qualsiasi punto si apra la scheda (Gruppo, Io, complimenti e «Da seguire oggi», strategia, notifiche, linee
  frontali): passano tutti da `vScheda`. Senza posto sotto chi guarda: «In attesa della mappa · ancora senza posto», senza
  cerchio né strada (oggi la scheda di chi è in attesa non si apre: dal Gruppo se ne vede solo il nome).
- Solo dalla struttura già caricata (`st.struttura`): **nessuna lettura nuova dal database**. Funzioni nuove `catenaDaMe` e
  `vPosizioneScheda`.
Test: interfaccia sezione 122 (frontale, 3° livello e 6° livello con nomi lunghi; cerchietto uguale a quello dell'albero; la
strada e i tocchi sui nomi con «‹ Indietro»; mai l'upline; aperta da «Da seguire oggi»; senza posto; una riga a 360 px;
nessuna lettura nuova; anteprime `design/anteprime/122-posizione-light/dark.png`).

## «Il modello da duplicare» anche per chi inizia (29 novembre 2026, scelta di Stefano, app v144, database non toccato)

- Nella **versione semplificata** (`versioneSemplice()`) la card «Il modello da duplicare» si vede subito prima del pulsante
  **«Vedi tutto il percorso»**, dopo «La prossima tappa»: resta in vista anche quando il percorso è chiuso. Aprendo il percorso
  non si ripete; «Il tuo percorso fino a Diamante» e «Come arrivarci» compaiono sotto il pulsante, come prima.
- Stessa card dell'app completa (`vModelloDuplicare()`), nessun'altra differenza. La prova (`prova/`) si aggiorna da sola.
Test: interfaccia sezione 121 (versione semplificata: posizione prima del pulsante con il percorso chiuso e aperto, una volta
sola, richiudendo resta; gli stessi controlli della sezione 120 su frase, disegno, colori, contrasto e 360 px; anteprime
`design/anteprime/121-modello-semplice-light/dark.png`).

## «Il modello da duplicare» nella pagina Obiettivo (29 novembre 2026, scelta di Stefano, app v143, database non toccato)

- Nell'app completa, subito prima di **«Il tuo percorso fino a Diamante»**, una card nuova con un **disegno fisso del Path to
  Bronze**: un cerchio in alto con «Tu» e «100 VP», collegato con tre linee a tre cerchi sotto con «100 VP». Sotto il disegno la
  frase di Stefano, identica: «Tu e 3 persone, 100 VP ciascuno: è il Path to Bronze. Insegnalo alle tue 3 e loro alle loro:
  duplicando questo modello costruisci la strada verso ciò che vuoi.».
- **Colori neutri** (grigio caldo con bordo scuro, variabili `--modello-*` in chiaro e scuro): è un modello, non uno stato, quindi
  niente verde, pesca o ambra. Contrasto almeno AA. Niente dati della persona, niente euro, niente pulsanti né animazioni.
- Disegno in SVG dentro l'app (niente immagini): si stringe con lo schermo, a 360 px sta tutto e i testi nei cerchi restano su
  una riga. Per i lettori di schermo: «Tu e tre linee, 100 VP ciascuno».
- «100 VP» segue la **soglia del Path to Bronze** nelle impostazioni (`soglia()`, oggi 100): se cambia, disegno, frase e
  descrizione si aggiornano da soli.
- Senza obiettivo (caso raro: di solito «Da dove parti?» lo chiede prima) la card sta nello stesso punto, sotto «Scrivi il tuo
  obiettivo». La frase è una nuova eccezione alla regola «niente suggerimenti», scritta in `CLAUDE.md`.
- Funzione nuova `vModelloDuplicare()`. La versione di prova (`prova/`) usa lo stesso `app.js`: si aggiorna da sola.
Test: interfaccia sezione 120 (posizione subito prima del percorso, anche per un Platino con «La prossima qualifica»; frase
identica; quattro cerchi e tre linee; descrizione per i lettori di schermo; niente euro, pulsanti o animazioni; colori neutri e
contrasto in chiaro e scuro; tutto nello schermo a 360 px e testi dentro i cerchi; la soglia a 150 si vede nel disegno e nella
frase; anteprime `design/anteprime/120-modello-light/dark.png`).

## Il nuovo ordine di Io (28 novembre 2026, scelta di Stefano, app v142, database non toccato)

- **A partenza completata**, in cima a Io restano le due domande (condividere con l'upline, notifiche); subito sotto
  **«Oggi per la tua strategia»** (i binari Persone e Fatturato, con «La prossima cosa»), poi **«La tua strategia»**, poi
  tutto il resto nell'ordine di prima (primi passi, per iniziare, cruscotto, serie, il mio mese, promemoria dell'import,
  diario). Prima la strategia stava sopra e i binari sotto il cruscotto.
- **Con il Seguimi acceso** «Da fare oggi» sale in cima, subito prima dei binari, e più in basso non si ripete. Come prima,
  con il Seguimi i binari non ripetono Lista e Clienti (niente «La prossima cosa»).
- **Con la partenza in corso** Io resta com'era: il percorso di partenza, sotto la lista di oggi (o «Da fare oggi» con il
  Seguimi) e «Da seguire oggi» al loro posto.
- Ogni sezione compare una volta sola in tutti i casi: Seguimi acceso o spento, partenza in corso o finita, con «Come vuoi
  lavorare?» e senza mappa (la riga «Scegli» nei binari apre ancora la strategia). Il tocco su un avviso che porta alla
  lista di oggi scorre ancora fino ai binari. Contenuti, calcoli e grafica delle sezioni non cambiano.
- Funzione nuova `vIoInCima()` (accanto a `vBinari`): sceglie cosa sta in cima; nella costruzione di Io lista di oggi e
  «Da seguire oggi» compaiono più in basso solo quando i binari non ci sono.
Test: interfaccia sezione 119 (ordine completo di Io con Seguimi spento e acceso, «Come vuoi lavorare?», senza mappa,
partenza in corso con e senza Seguimi; niente doppioni; lo scorrimento dall'avviso; anteprime
`design/anteprime/119-ordine-io-light/dark.png`). Aggiornati i controlli che aspettavano l'ordine di prima (sezioni 45, 98 e
100). Per tornare indietro: «Revert» di questa PR (vedi anche `TORNARE-INDIETRO-STRATEGIA.md`).

## Clienti: il «Rimanda» è un vero appuntamento (27 novembre 2026, scelta di Stefano, app v141, database non toccato)

- «Rimanda» salva anche il suo **«per cosa»** (quello proposto dal calendario per un cliente: riordino, come si è trovato o
  auguri) e svuota il resto dell'agenda (niente come, ora o avviso vecchi). Così quel giorno il cliente ha l'icona accesa,
  «Fatto» e «Com'è andata?» (per il riordino: «Ha riordinato / Non ora / Non risponde»). Fino a quella data non compare tra
  quelli da sentire, come prima; il foglio ora dice «Quel giorno lo trovi in agenda.».
- «Togli il rinvio» e un **ordine nuovo** svuotano l'agenda del tutto (`AGENDA_VUOTA`): mai un «per cosa» vecchio. Il
  pulsante si legge «Togli il rinvio del 28 novembre» (prima «(oggi è da risentire il …)», che andava a capo a 360 px).
Test: interfaccia sezione 118 (il rinvio con giorno, per cosa e nota e niente di vecchio, «Fatto» e «Com'è andata?», icona
accesa nella riga, «Togli il rinvio» che svuota tutto, niente a capo nel foglio; anteprime
`design/anteprime/118-rimanda-light/dark.png`).

## Il testo dell'appuntamento non va più a capo a 360 px (27 novembre 2026, scelta di Stefano, app v140, database non toccato)

- **Riga della Lista**: con un appuntamento, al posto della fase (si vede già dai pallini) solo **quando e per cosa**:
  «Domani · 18:30 · fissare il piano». «Oggi» e «Domani» senza la data. In ritardo «In ritardo · follow-up» (la data è nella
  scheda). «Non ora» si legge «Non ora · 25 febbraio» (il giorno in cui risentirlo). Senza appuntamento come prima.
- **Scheda, riquadro «In agenda»**: in grassetto il quando («Domani · 18:30», «2 dicembre · 18:30», «In ritardo · 24
  novembre» senza l'ora), sotto piccolo come, per cosa e nota («WhatsApp · fissare il piano»).
- Se un testo non ci sta (una nota lunga, «contatto di persona» con la data) finisce con i **puntini** (classe `.una-riga`):
  il testo intero si vede toccando «Cambia». Lo stesso nella riga e nella scheda dei **Clienti**.
- Anche altrove (Io, «Com'è andata?») «Oggi» e «Domani» non hanno più la data dopo (`testoProssima`).
- Funzioni: `quandoAgenda`, `rigaAgenda`, `dettagliAgenda`, `risentiDi`, `testoAgendaScheda`.
Test: interfaccia sezione 117 (le righe di Lista e Clienti e il riquadro della scheda per Domani, in ritardo, Non ora, una nota
lunga e un cliente; una riga sola, l'icona del calendario dentro la riga, i puntini solo dove servono; una nota con codice si
vede come testo; anteprime `design/anteprime/117-agenda-corta-light/dark.png`). Aggiornati i controlli che aspettavano il
testo lungo (sezioni 50, 58 e 82).

## Un Piano in calendario segna subito l'invito (27 novembre 2026, regola di Stefano, app v139, database non toccato)

- Quando si salva un appuntamento con **Per cosa = «Piano»** per una persona della Lista **senza esito** che non ha ancora un
  passo «invito», si aggiunge un passo «invito» con la data di oggi e la reazione «Sì, appuntamento fissato». Il contatto, se
  manca, lo aggiunge il database (071), quindi +1 contatto nei numeri; il piano no (non c'è ancora stato).
- Vale per le tre strade, perché passano tutte da `salvaAgenda`: la scheda del calendario, il blocco «E adesso?» di «Segna
  un passo» e «Quando è il piano?» dopo «Com'è andata?». Mai due inviti: prima di aggiungerlo si rileggono i passi (anche
  quello appena segnato, per esempio dopo «Piano fissato»). Se l'appuntamento si sposta o si toglie, l'invito resta. Niente
  per Clienti e persone chiuse (anche «Non ora»).
- **Fatto nell'app, non nel database**: un trigger su `persone` che scrive in `passi` (che a sua volta ricalcola `persone`)
  avrebbe creato aggiornamenti in cerchio. Il «Ricordamelo» della persona ferma non è un appuntamento fissato: non segna niente.
- Sotto «Avvisami anche il giorno prima» la descrizione ora è «alla stessa ora, per confermare il piano» (prima andava a capo
  a 360 px). Il testo della notifica non cambia.
- (Il testo «In agenda» nella scheda e quello sotto il nome nella riga della Lista andavano ancora a capo: sistemati subito dopo,
  vedi sopra.)
Test: `sh test/db.sh` (un invito di oggi su una persona In lista = contatto automatico e +1 contatto, nient'altro); interfaccia
sezione 116 (calendario con Piano: invito di oggi e contatto automatico, +1 contatto, «Fatto», icona accesa, passi nella
scheda; spostando nessun invito in più, togliendo l'invito resta; con l'invito già segnato niente in più; «Non ora» niente;
«E adesso?» con Piano dopo un contatto; un invito segnato a mano; «Piano fissato» e «Quando è il piano?» = un invito solo;
niente a capo nella scheda del calendario; anteprime `design/anteprime/116-piano-light/dark.png`).

## I passi precedenti si spuntano da soli (27 novembre 2026, richiesta di Stefano, app v138, migrazione 071 applicata)

- **Database (071, `071_passi_precedenti.sql`)**: allarga la regola della 070 (una funzione sola, `passi_precedenti`, al posto
  di `passi_chiusura_partner`; stesso campo `passi.segnato_con`). Quando si inserisce un passo non importato (e non a sua volta
  automatico) si aggiungono i passi precedenti che mancano: **invito → contatto; piano → contatto, invito; follow-up → contatto,
  invito, piano; chiusura Partner → contatto, invito, piano** (come prima). Ciascuno solo se la persona non ne ha già uno; il
  follow-up mai; Cliente, No, Non ora e Chiuso senza risposta niente. Stessa data, un istante prima, in ordine, collegati al
  passo che li crea.
- **Conteggi**: contatto e piano automatici contano come gli altri, l'invito no; niente doppioni. Cancellando il passo che li
  ha creati spariscono anche loro (e le loro attività); «Riapri il percorso» non li toglie. Vale per tutte le strade («Segna
  un passo», «Com'è andata?», + Piano…) perché lo fa il database. Nessun dato già presente cambiato.
- **App**: nella scheda i passi automatici si leggono «Contatto» con sotto «segnato in automatico» (anche quelli della
  chiusura Partner; su una riga a 360 px non ci sta accanto a data e ×, lo screen reader legge «Contatto · segnato in
  automatico»). Nel modulo, sotto la scelta del tipo, una riga piccola: «Segna anche il contatto.», «Segna anche contatto e
  invito.», «Segna anche contatto, invito e piano.»; niente se non manca niente (`mancanoPrima`). Per la chiusura resta la riga
  sotto l'esito Partner. La versione di prova fa lo stesso del database.
- **Applicata al database vero il 27 novembre 2026** (ok di Stefano, dopo l'unione delle PR #258-#262), con il connettore.
  Prima controllato che ci fosse la regola della 070 e nient'altro. Dopo: trigger `passi_dopo`, `passi_precedenti`, `passi_prima`;
  `passi_chiusura_partner` tolta; la funzione nuova è `security definer` con `search_path` fisso e non si chiama dal telefono;
  `segnato_con` non si scrive né si cambia dal telefono. Nessun dato cambiato (stessi passi, attività e persone, nessun passo
  automatico aggiunto all'indietro). Prova vera in un blocco annullato alla fine: un piano su una persona nuova → contatto e
  invito automatici, fase «piano», +1 contatto e +1 piano; un invito → il contatto; cancellando il piano spariscono anche i
  passi automatici e le loro attività. Avvisi di sicurezza di Supabase: gli stessi di prima, nessuno nuovo.
- Per toglierla: `071_passi_precedenti_togli.sql` (torna la regola della 070; i passi già aggiunti restano). Anche in
  `installa_tutto.sql`.
  Controllo di sicurezza rapido: a posto, riga 071 in `SICUREZZA.md`.
Test: `sh test/db.sh` (controlli 071: Piano su una persona In lista = +1 contatto e +1 piano; con il contatto già segnato solo
+1 piano; invito → contatto; follow-up → contatto, invito, piano in ordine; niente doppioni; cancellando il passo spariscono
con le attività; Riapri li lascia; importati, note e chiusure non Partner niente; sponsor, admin, altra linea e downline non li
vedono né li cancellano; la regola della 070 non è doppia); interfaccia sezione 115 (la riga nel modulo, i passi nella scheda,
i conteggi, la cancellazione, «Com'è andata?», Riapri; anteprime `design/anteprime/115-passi-light/dark.png`).

## «Segna un passo»: la prossima cosa è un vero appuntamento in agenda (27 novembre 2026, richiesta di Stefano, app v137, database non toccato)

- **Il difetto**: in fondo a «Segna un passo» la «prossima cosa» salvava solo giorno, ora, nota e avviso, mai «per cosa» e
  «come». Così il giorno fissato non era un vero appuntamento (niente icona accesa, niente «Fatto», niente «Com'è andata?»),
  oppure restava il «per cosa» vecchio (dopo il Contatto, il giorno dopo l'app chiedeva di nuovo «Contattato / Non risponde»).
- **Adesso** in fondo al modulo c'è il blocco «**E adesso? Metti in agenda la prossima cosa**» con la stessa parte del form
  del calendario: Per cosa, Quando (Nessuna, Oggi, Domani, il giorno dopo, oppure scegli il giorno), Come, Ora facoltativa,
  Avvisami, Nota. «**Nessuna**» è scelta all'inizio: finché non si sceglie un giorno, Come, Ora, Avvisami e Nota non si vedono.
- «**Per cosa**» arriva già scelto dal passo segnato, ma si cambia (si può saltare una fase): Contatto → Fissare il piano;
  Invito → Piano; Piano → Follow-up; Follow-up → Follow-up; Chiusura Partner → Altro, con la nota «Primo passo insieme».
- **Una funzione sola** per tutte e due le strade (`campiAgenda` per i campi, `leggiAgenda` per leggerli con gli stessi
  controlli, `salvaAgenda` per salvarli): si salvano sempre giorno, ora, nota, per cosa, come, avviso e giorno prima. Con
  «Nessuna» l'agenda si svuota del tutto (`AGENDA_VUOTA`, che ora svuota anche avviso e giorno prima): mai un «per cosa» vecchio.
- **Regola generale**: ogni data salvata ha il suo «per cosa». «Non ora» (con i mesi) salva «contatto»; «Chiuso senza
  risposta» con il promemoria a 6 mesi lo faceva già. Le loro scelte restano quelle di prima.
- Tolti `campiProssima`, `leggiProssima`, il foglio «Prossima cosa» (non si apriva più da nessuna parte) e i titoli
  «Quando ci ritorni sopra», «Data dell'appuntamento», «Quando lo risenti» di `TIPI_PASSO`.
- (Il «Rimanda» dei Clienti salvava solo giorno e nota: sistemato subito dopo, con l'ok di Stefano, app v141.)
Test: interfaccia sezione 114 (titolo, Per cosa già scelto per Contatto, Invito, Piano, Follow-up e Chiusura Partner, «Nessuna»
all'inizio, i giorni e la data scritta, giorno passato rifiutato, salvataggio completo, «Fatto» e icona accesa, «Com'è andata?»
con «Piano fissato / Non ora / Non risponde», «Nessuna» che svuota tutto, Non ora e Chiuso senza risposta con «contatto»; niente a
capo a 360 px nel modulo; anteprime `design/anteprime/114-agenda-light/dark.png`).

## Chiusura come Partner = contatto, invito e piano fatti (27 novembre 2026, regola di Stefano, app v136, migrazione 070 applicata)

- **Regola di Stefano**: nessuno diventa Partner senza contatto, invito e piano. Il follow-up invece non è automatico (si può
  sponsorizzare subito dopo il piano).
- **Database (070, `070_chiusura_partner.sql`)**: quando si inserisce un passo «chiusura» con esito «partner», non importato,
  il trigger `passi_chiusura_partner` aggiunge i passi che mancano tra contatto, invito e piano, ciascuno solo se la persona
  non ne ha già almeno uno (importati compresi). Stessa data della chiusura, creati un istante prima e in quest'ordine
  (contatto, invito, piano, poi la chiusura). Colonna nuova `passi.segnato_con` (l'id della chiusura): segna il passo come
  automatico e lo collega; dal telefono non si scrive. `passi_prima` lascia ai passi automatici l'istante dato dal trigger.
- **Conteggi**: contatto e piano automatici contano l'attività con la regola di sempre, l'invito no; la fase diventa «piano».
  Scelta di Stefano del 27 novembre: contano anche dove i passi si contano già (gli «Invitati» del percorso di partenza, il
  «primo piano» dei due binari, i piani del mese che vede l'upline). Niente doppioni; il follow-up mai.
- **Cancellando la chiusura** si cancellano anche i passi automatici collegati (e le loro attività). «Riapri il percorso»
  non li toglie. Solo l'esito Partner: Cliente, No, Non ora e Chiuso senza risposta come prima. Nessun dato cambiato: niente
  passi aggiunti all'indietro alle chiusure già segnate.
- **App**: tra «I passi» quelli automatici si leggono «Contatto» con sotto «segnato con la chiusura» (a 360 px «Contatto ·
  segnato con la chiusura» su una riga non ci sta accanto a data e ×; lo screen reader legge «Contatto · segnato con la
  chiusura»). Nel modulo «Segna un passo», scegliendo Chiusura → Partner, una riga piccola sotto la scelta: «Segna anche
  contatto, invito e piano.» o solo quelli che mancano («Segna anche invito e piano.», «Segna anche il piano.»); niente se ci
  sono tutti (`mancanoPerPartner`). La versione di prova (`prova/api-prova.js`) fa lo stesso del database.
- **Applicata al database vero il 27 novembre 2026** (ok di Stefano, dopo l'unione delle PR #253-#256), con il connettore.
  Prima controllato che `passi_prima` sul database fosse uguale a quella della 020 (solo senza commenti). Dopo: la colonna
  `segnato_con` con il suo collegamento (on delete cascade), il trigger `passi_chiusura_partner`; la funzione non si chiama
  dal telefono e la colonna non si scrive né si cambia; RLS invariata; nessun dato cambiato (stessi passi, attività e
  persone, nessun passo automatico). Prova vera in un blocco annullato alla fine: chiusura Partner senza passi → contatto,
  invito, piano e chiusura in quest'ordine, fase «piano», +2 attività (l'invito senza); cancellando la chiusura tutto torna
  com'era. Avvisi di sicurezza di Supabase: gli stessi di prima, nessuno nuovo.
- Per toglierla: `070_chiusura_partner_togli.sql` (i passi già aggiunti restano come passi normali). Anche in
  `installa_tutto.sql`. Revisione di sicurezza (controllo rapido): a posto, riga 070 in `SICUREZZA.md`.
Test: `sh test/db.sh` (controlli 070: senza passi = +1 contatto e +1 piano, l'invito senza attività, ordine, data,
proprietario e collegamento; con contatto e piano già segnati nessun conteggio in più; nessun doppione; follow-up mai;
Riapri li lascia, cancellando la chiusura spariscono con le attività; Cliente, No, Non ora, Chiuso senza risposta e
chiusure importate non aggiungono niente; sponsor, admin, altra linea e downline non li vedono né li cancellano; la colonna
e la funzione non si usano dal telefono); interfaccia sezione 113 (la riga nel modulo, i passi nella scheda, i conteggi, la
cancellazione, Riapri; anteprime `design/anteprime/113-partner-light/dark.png`).

## Lista: la scheda di una persona chiusa come Partner (27 novembre 2026, richiesta di Stefano, app v135, database non toccato)

- Chiusa come **Partner** (e se posso invitare): «**Invitalo in Growup**» è il pulsante principale (`primary`, pesca) e sta
  **sopra** «Segna un passo · Nota», che diventa un pulsante normale. Prima «Invitalo» era verde (stile WhatsApp) e sotto.
- Per **Partner e Cliente** niente «Manda le 8 domande (Target)». Se l'invito Target è già collegato, la riga «Target: …»
  resta. Gli altri esiti e le persone aperte come prima.
Test: interfaccia sezione 112 (ordine e classi dei pulsanti, colore pesca, Invita con il nome già scritto, Partner con e senza
Target collegato, Cliente, No, Non ora, aperta in fase Piano; nessun pulsante a capo a 360 px; anteprime
`design/anteprime/112-schede-light/dark.png`).
- **Da sistemare più avanti** (scelta di Stefano del 27 novembre: per ora resta così, c'era già prima): a 360 px va a
  capo «Piano fatto» sotto la barra delle fasi di una persona aperta. (Il testo sotto il nome di un «Non ora» e «In agenda»
  nella scheda sono stati sistemati lo stesso giorno, app v140.)

## Lista: la riga di una persona chiusa (27 novembre 2026, richiesta di Stefano, app v134, database non toccato)

- Nella riga della Lista (`rigaPersona`) una persona **con un esito** non ha più i 5 pallini delle fasi: chiusa come
  **Partner o Cliente** ha un piccolo **✓ verde** (`.esito-si`, `role="img"`, `aria-label` «Partner» o «Cliente»); con gli
  altri esiti (No, Non ora, Chiuso senza risposta) niente. Il testo sotto il nome non cambia. Chi è in percorso ha i pallini
  come prima.
Test: interfaccia sezione 111 (Partner senza passi e con tutti i passi, No, Non ora, Chiuso senza risposta, Cliente, aperta in
fase Piano con 4 pallini accesi; il ✓ verde con aria-label; anteprime `design/anteprime/111-lista-light/dark.png`).

## Lista: la scheda di una persona chiusa (27 novembre 2026, richiesta di Stefano, app v133, database non toccato)

- Nella scheda di una persona della Lista **con un esito**, al posto della barra delle fasi (`ol.percorso-persona`) c'è
  **una sola riga** (`rigaChiusura` in `app.js`) con la data del passo di chiusura più recente:
  - Partner / Cliente, in verde: «✓ Partner dal 27 novembre» («dall'8», «dal 1°»);
  - No: «Percorso chiuso · No · 27 novembre»; Chiuso senza risposta: «Chiuso senza risposta · 27 novembre», stile neutro;
  - Non ora: «Non ora · da risentire il 25 febbraio» (il giorno scelto chiudendo; se manca, la data in agenda), neutro.
- Solo visualizzazione: fase ed esito restano quelli calcolati dal database (`persona_ricalcola`). Senza esito la barra è
  quella di prima; «Riapri il percorso» la riporta. La riga non va a capo a 360 px (una riga, con i puntini se servisse).
Test: interfaccia sezione 110 (le cinque persone delle anteprime: Partner senza passi, Partner con tutti i passi, No, Non
ora con la data, aperta in fase Piano; più Chiuso senza risposta e Cliente; nessun a capo a 360 px; «Riapri il percorso»;
anteprime `design/anteprime/110-schede-light/dark.png`).

## Io → Il mio mese: «Linee qualificate» nel mese in corso (26 novembre 2026, definizione di Stefano, app v132, database non toccato)

- **Definizione (di Stefano)**: una linea frontale è qualificata quando, nel mese in corso, il volume di tutta la linea arriva
  ad almeno **10.000 VP**, chiunque sia qualificato dentro (frontale o in profondità). Soglia fissa (`VP_LINEA_QUALIFICATA`).
- **I VP veri della linea**: nella mappa Amway una linea con dentro una persona al 21% risulta quasi a 0 VP, quindi si usa lo
  stesso calcolo della «Linea più forte» (`vpLineaVeri`: la VPG della linea più la VPG di ogni persona al 21% dentro la linea,
  da `st.mesiNove`, le mappe dal 9% in su). Nessun calcolo nuovo: `lineeQualificate()` lo applica alle linee della mappa del
  mese in corso (`reportMio`). Per il mese in corso i dati ci sono già (le righe al 21% del mese arrivano con l'import).
- **Dove**: nella parte aperta di «Il mio mese», la riga «**Linee qualificate**» con il numero e la data della mappa
  («mappa del 26 novembre»); toccandola si vedono le linee frontali qualificate con i loro VP (dalla più alta); toccando un
  nome si apre la sua scheda. Il «?»: «Una linea è qualificata quando arriva a 10.000 VP nel mese, contando tutte le persone
  della linea. Dall'ultima mappa importata: può cambiare fino alla chiusura del mese.»
- Solo dai dati delle mappe importate (mai ordini o numeri scritti a mano). Senza la mappa del mese in corso: «disponibile
  dopo l'import della mappa». Compare solo per chi ha almeno una linea frontale in una mappa importata, mai nella versione
  semplificata. C'è anche nella versione di prova (Carla e Bruno Valenti).
Test: interfaccia sezione 108 (una linea con una persona al 21% in profondità conta 12.200 VP; 10.000 sì, 9.999 no; la frontale
al 21% una volta sola; numero, data, «?», nomi e VP, il tocco sul nome; mappa del mese assente; senza linee; versione
semplificata; la prova; anteprime `e2e/108-qualificate-light/dark.png`).

## La mia struttura: «Contrai tutto» / «Espandi tutto» (26 novembre 2026, richiesta di Stefano, app v131, database non toccato)

- Accanto al titolo «La mia struttura» **un solo pulsante** che alterna «Contrai tutto» (restano visibili solo le linee
  frontali, con i loro gruppi chiusi) e «Espandi tutto» (tutto il gruppo). Usa i rami chiusi di sempre (`st.chiusi`, azione
  `struttura-tutto`): dopo «Contrai tutto» ogni ▸ si riapre a mano come prima, e il pulsante torna «Contrai tutto».
- Le linee frontali sono quelle che si vedono (con le persone nascoste tolte); il pulsante c'è solo se almeno una ha un
  gruppo, e non con un filtro acceso (elenco senza albero).
- A 360 px resta su una riga: sulla riga del titolo ci sono solo il titolo, il «?» e il pulsante; «Importa da Amway» sta
  sotto, a destra (a 360 px andava già a capo lì). Il «?» lo spiega.
Test: interfaccia sezione 109 (su una riga a 360 px, solo le frontali, «Espandi tutto», un ramo riaperto a mano, il «?»;
anteprime `e2e/109-*`).

## I fogli dal basso si chiudono tirando giù (26 novembre 2026, richiesta di Stefano, app v130, database non toccato)

- **Tutti i fogli** che salgono dal basso (`.sheet-box`) hanno in cima una **barretta da afferrare** (`.sheet-maniglia`),
  centrata, area da toccare alta 30 px; resta in vista anche quando il foglio scorre.
- **Tirando giù la barretta**, oppure **il contenuto quando è già in cima**, il foglio segue il dito: lasciato oltre un terzo
  della sua altezza, o con un gesto veloce verso il basso, si chiude; altrimenti torna su. **Toccare la barretta chiude.**
  Con il mouse (computer) si trascina la barretta.
- **Con qualcosa di scritto** nel foglio prima si chiede «**Vuoi uscire senza salvare?**» (la stessa finestra del tasto
  Indietro, il cui testo ora è questo): «Annulla» lascia il foglio con quello che c'era scritto, «Esci» lo chiude.
- **Non disturba**: il contenuto non in cima scorre e basta, i movimenti di lato non contano, dai bordi dello schermo (20 px)
  resta il gesto Indietro di Android e iPhone, il tasto Indietro chiude come prima, i campi (testo, menu) non si trascinano.
- **Riduci animazioni**: il foglio torna su o si chiude di colpo, senza movimento.
- Codice: `tiraInizio`, `tiraMuovi`, `tiraFine`, `chiudiFoglioChiedendo` in `app.js` (eventi touch, perché su iPhone il
  contenuto si trascina solo così; pointer per il mouse).
Test: interfaccia sezione 107, in Chrome con tocchi veri (come Android) e in **WebKit** (il motore di Safari: come installarlo
in `test/LEGGIMI.md`, variabile `WEBKIT_PATH`); anteprime `e2e/107-*`. Sezione 78 adattata al nuovo testo della domanda.

## Avvisi degli appuntamenti con l'ora (26 novembre 2026, richiesta di Stefano, migrazioni 069 e 069b applicate)

- **«Avvisami»** sotto l'ora (agenda di Lista e Clienti, «Prossima cosa» dopo un passo, incontro con lo sponsor): pulsanti
  grandi All'ora · 15 min · 30 min · 1 ora · Altro; «Altro» apre 5 min · 2 ore · Il giorno prima · Nessun avviso ·
  Personalizza (numero + minuti/ore/giorni, al massimo 7 giorni). Si vede solo quando c'è l'ora (senza ora nessun avviso).
  Componenti in `app.js`: `campoAvviso`, `leggiAvviso`, `aggiornaAvvisami`, `testoAvviso`.
- **Predefiniti nel Profilo**: «Avviso predefinito degli appuntamenti» (all'inizio 30 minuti) e «Avviso il giorno prima per
  i piani» (acceso). Un appuntamento nuovo parte da lì; uno già salvato riapre con le sue scelte.
- **Doppio avviso solo per il piano** (`prossima_per = 'piano'`): «Avvisami anche il giorno prima» (acceso all'inizio):
  il giorno prima alla stessa ora «Domani hai un piano: conferma l'appuntamento.». Mai se l'avviso scelto è già «Il giorno
  prima».
- **L'incontro con lo sponsor** ha ora un'**ora facoltativa** (scelta di Stefano del 26 novembre: prima c'era solo il
  giorno) con «Avvisami» (senza il giorno prima). Testo: «Hai l'incontro con il tuo sponsor. Tocca per aprire il percorso.».
- **Quando parte** (`notifiche_da_inviare`, 069): mai prima dell'orario scelto, al massimo 5 minuti dopo, una volta sola
  (`notifiche_inviate`). Un avviso il cui orario è già passato quando si salva non parte (scelta di Stefano del 26
  novembre, vale per tutti gli avvisi: il database segna quando l'appuntamento è stato salvato, `prossima_avviso_dal` e
  `incontro_avviso_dal`, con un trigger). Gli appuntamenti salvati prima (colonne vuote) restano a 30 minuti, senza secondo
  avviso, e la chiave dell'avviso a 30 minuti è quella di prima: un avviso già partito non riparte. Se si cambia ora, tipo o
  avviso vale l'ultima scelta. Titolo «Growup · alle 10:30», «domani alle 10:30» o «il 3 dicembre alle 10:30»; per
  «All'ora» il testo è «È l'ora del tuo appuntamento». Sempre senza nomi.
- **Il tocco sulla notifica**: l'indirizzo ha solo il tipo e l'id interno: `./?apri=contatto&id=…` (scheda del contatto),
  `./?apri=cliente&id=…` (scheda del cliente), `./?apri=incontro` (il percorso di partenza aperto sulla fase dell'incontro,
  con «Fase in corso ›» per tornare alla fase attuale; mai la scheda dello sponsor). Se la scheda non c'è più o non è mia:
  Io con la lista di oggi (`apriDaAvviso`). `./?persona=…` (040) vale ancora per gli avvisi partiti prima.
- **Il pianificatore** passa da ogni 15 a **ogni 5 minuti** (069b, solo su Supabase, come la 039b). Il riepilogo delle 8:30
  ora ha una finestra di 5 minuti (8:30-8:34): un giro solo, e comunque `notifiche_inviate` non lo ripete.
- **Applicate al database vero il 26 novembre 2026** (ok di Stefano, dopo l'unione delle PR #248-#251), con il connettore:
  prima la 069 (controllato: 3 colonne in `persone`, 5 in `partners`, i 2 trigger, la funzione nuova, che gli utenti non
  possono chiamare; la data di salvataggio non si scrive dal telefono; nessun dato cambiato), poi la 069b (il lavoro
  `growup-notifiche` ora è `*/5 * * * *`, stesso comando). Primo giro dopo la 069: risposta 200 della Edge Function.
  Da sapere: ogni tanto la Edge Function ci mette più di 5 secondi e il pianificatore smette di aspettare la risposta
  («Timeout of 5000 ms» in `net._http_response`, 4 volte su 24 già prima della 069); la funzione arriva comunque in fondo,
  invia e segna le notifiche da sola.
- **Database (069)**: colonne nuove in `persone`
  (`prossima_avviso`, `prossima_giorno_prima`, `prossima_avviso_dal`) e in `partners` (`incontro_sponsor_ora`,
  `incontro_avviso`, `incontro_avviso_dal`, `avviso_predefinito`, `avviso_piano_ieri`), due trigger, `titolo_avviso`, la
  nuova `notifiche_da_inviare`. RLS invariata: le persone solo il proprietario, la riga del partner solo lui (sponsor e
  upline non leggono queste colonne). La Edge Function non cambia (nessun nuovo deploy). Per toglierla:
  `069_avvisi_appuntamenti_togli.sql`. Anche in `installa_tutto.sql` e nella versione di prova.
- Service worker **v129**. Corretto anche un test dell'interfaccia che negli ultimi 10 giorni del mese trovava due blocchi
  «Da seguire» (sezione della prova di Giulia).
Test: `sh test/db.sh` (controlli 069: ogni scelta parte all'orario giusto, non un minuto prima, fino a 5 minuti dopo, una
volta sola; il doppio avviso solo per il piano e una volta sola; niente doppio negli altri casi; salvato dopo l'orario non
parte; indirizzi senza nomi; il riepilogo delle 8:30 una volta sola; nessuno cambia le scelte di un altro); interfaccia
sezione 106 (le scelte, Personalizza, il piano, il Profilo, l'incontro, il tocco per ogni tipo, l'id di un altro partner →
Io, scheda cancellata → Io, la versione di prova; anteprime `e2e/106-*-light/dark.png`). Revisione di sicurezza: a posto.

## La prova, «Pronte da guardare»: un grande gruppo e chi ha appena iniziato (20 novembre 2026, richiesta di Stefano, database non toccato)

Nella pagina di scelta della versione di prova, sotto Luca e Giulia (che non cambiano), la parte **«Pronte da guardare»**:
l'app già in uso, con il Path to Bronze nuovo (contano solo le linee iscritte dal 1° giugno 2026). Dati inventati, nel file
nuovo `prova/dati-specchio.js` (`GROWUP_PROVA_SPECCHIO`), aggiunti una volta sola ai dati della prova (anche a una prova
già iniziata sul telefono): un gruppo a parte, che non tocca Luca, Giulia né Stefano e Alessia della prova.
- **Carla e Bruno Valenti** («In attività da anni, con un grande gruppo»): la **forma** del gruppo di Stefano e Alessia,
  presa dal database vero solo come conteggi (nessun nome, codice o cifra copiati): Platino Fondatore dichiarato, al 21%,
  15 linee frontali di cui 6 con un gruppo, circa 140 persone su 20 livelli, circa un terzo che fattura, 13 mesi di mappe.
  Nella linea di Fausto Neri c'è Patrizia Gallo al 21% (gruppo non visibile, come un Platino): nei mesi in cui è al 21%
  Amway toglie i suoi VP da chi sta sopra (la VPG dei Valenti scende a 5.000-7.000), negli altri mesi no (circa 13.000);
  nell'analisi Fausto è la linea più forte con i VP veri. L'app in uso da mesi: 7 caselle (Nadia, Dario, Gianni, Marisa,
  Elena in profondità, in profondità nella linea di Fausto, una nuova linea), Lista, 5 clienti con ordini, agenda di oggi,
  obiettivo. Il Path to Bronze nuovo: **Dario Conti** con 3 linee nuove → la festa all'apertura; **Gianni Rota** con 3 linee
  vecchie da 100 VP → nessuna linea nuova; **Marisa Leone**, già al 9% con 3 linee → la sua prossima tappa vera.
- **Nadia Serra** («Ha appena iniziato»): iscritta da 45 giorni, percorso di partenza finito, frontale dei Valenti; «Fai il
  tuo Path to Bronze» con 110 VP personali e due linee nuove (120 e 60 VP: 1 su 3), 29 nomi in Lista, i primi 3 clienti.
- Si entra con il link personale; le domande di una volta sola (notifiche, condivisione, primi passi) sono già risposte.
- Il titolo non dice «come Stefano e Alessia»: dal 13 novembre la pagina di scelta della prova non mostra il vostro nome
  (si presenta anche a Cum Laude 21).
Test: sezione 105 (le due pronte, festa di Dario, Gianni, Marisa e la sua scheda, linea più forte, Nadia; nessuna richiesta
fuori dal sito, nessun errore; anteprime `e2e/105-*-light/dark.png`); sezione 68 adattata (quattro persone da scegliere).

## La strategia a schermo intero solo con «Vedi tutto ›» (20 novembre 2026, sera, app v128, database non toccato)

Scelta di Stefano: la card «La tua strategia» non si apre più toccandola (titolo, tappe, spazi vuoti); la schermata intera
si apre **solo con «Vedi tutto ›»**. Restano i tocchi che servono: la casella di una persona e le righe di «Le tue linee»
aprono la scheda della persona, «Lista ›», «Scegli», «Cambia» e «altre N senza fatturato» fanno quello che dicono, le
caselle da trovare non aprono niente. Tolti dalla card `data-act="strategia-apri"`, `role="button"` e `tabindex`. Test:
sezione 98 (toccando il titolo non si apre niente, poi «Vedi tutto ›») e le altre sezioni aprono la schermata intera con
«Vedi tutto ›».

## Correzione: le caselle da trovare non aprono niente (20 novembre 2026, sera, app v127, database non toccato)

Segnalato da Stefano: toccando una casella «Nuovo in profondità» (o «Nuova linea frontale», «Casella libera») si apriva la
strategia a schermo intero. Scelta di Stefano: toccando quelle caselle **non si apre niente**, funziona solo il loro
pulsante («Lista ›», «Scegli»). Nella card e nella schermata intera le caselle vuote hanno `data-act="casella-ferma"` (un'azione
che non fa niente): il tocco non arriva più alla card. Toccando il resto della card (titolo, tappe) si apre ancora la
strategia a schermo intero, e la casella di una persona apre la sua scheda. Test: sezione 103 (tocco da telefono, nella
card e nella schermata intera; prima della correzione il test falliva nella card).

## Correzione: toccando la persona in una casella si apre la sua scheda (20 novembre 2026, sera, app v126, database non toccato)

Segnalato da Stefano: toccando una persona in «La tua strategia» si riapriva la strategia a schermo intero invece della
scheda della persona. La riga dell'elenco «Le tue linee» funzionava; la casella «Persona che aiuti» invece non era
toccabile e il tocco passava alla card (che apre la schermata intera). Ora la casella di una persona (nella card e nella
schermata intera) apre la sua scheda partner con «Come aiutarlo a qualificare» (`data-act="strategia-scheda"` sulla
casella, anche con Invio o Spazio da tastiera); accanto al nome un «›» dice che si può toccare. Test: sezione 103 (tocco
come su un telefono, nella card e nella schermata intera).

## «Linea più forte» dai mesi chiusi e i VP veri delle linee con persone al 21% (20 novembre 2026, app v125, database non toccato)

- **Il controllo sui dati veri** (con il connettore, solo conteggi; nessun nome nei file): nei file della mappa la riga di
  una persona al 21% ha i suoi VP totali nella colonna VPG (per esempio più di 10.000) e l'import li salva. Ma Amway **toglie
  dalla VPG di chi sta sopra** i VP delle persone al 21%: la VPG della linea frontale che le contiene risulta quasi a 0 (110
  e 300 nei mesi chiusi). Per questo nell'analisi le linee qualificate risultavano a 0 VP. L'import non scarta niente.
- **I VP veri di una linea** (`vpLineaVeri`, scelta di Stefano: tabella e linea più forte): la VPG della linea più la VPG di
  ogni persona al 21% o più in quel mese dentro la linea (a ogni profondità; la VPG di una qualificata non comprende quelle
  sotto di lei). Le VPG al 21% arrivano dalle mappe dal 9% in su (`st.mesiNove`, punto 1). Vale in «Andamento delle linee»
  (anche la tendenza); il **peso** si calcola sul gruppo con le qualificate, così non supera il 100%; la riga «Tutto il
  gruppo» resta la VPG della mappa.
- **Linea più forte** (`lineaPiuForte`): la linea frontale con la somma di VP veri più alta negli **ultimi 12 mesi chiusi
  disponibili**, mai il mese in corso, compresi i mesi chiusi già salvati prima dell'anno fiscale (all'apertura dell'analisi
  l'app legge le mappe degli ultimi 24 mesi di quella persona: `api.mioReport`, tabella `numeri_mese` con la regola `vedo`).
  Sotto il nome «linea più forte · ultimi N mesi chiusi» (N = mesi usati; «ultimo mese chiuso» se è uno); senza mesi chiusi
  «–» con «dopo la chiusura del primo mese».
- Service worker **v125** (sale una volta sola, in quest'ultima PR della serie dei punti 7-9).
Test: interfaccia sezione 104 (una linea forte nei mesi chiusi e bassa nel mese in corso resta la più forte; la linea con
una persona al 21% dentro vince; al massimo 12 mesi; «10.110» nella tabella; senza mesi chiusi; anteprime
`e2e/104-linea-forte-light.png` e `-dark.png`). Controllo rapido di sicurezza: a posto.

## Tutte le linee che seguo, con la scheda di ognuno (20 novembre 2026, scelta di Stefano, database non toccato)

- **Nella card «La tua strategia»** (e nella schermata intera), sotto le caselle, «Le tue linee» (`lineeSeguite`,
  `vLineeStrategia`): **tutte** le mie linee frontali e le persone in profondità che ho scelto nelle caselle («Pino · in
  profondità, linea 1»). Prima chi fattura (VP nella mappa più recente), dal più alto; poi **«altre N senza fatturato»**,
  chiuse finché non si toccano. Prima la card mostrava le 3 linee con più VP e «altre N»: ora ci sono tutte quelle che
  fatturano. C'è anche nella card «Come vuoi lavorare?» (situazione C).
- **Toccando una persona** (chi è nella mia struttura) si apre la sua **scheda partner** (dalla schermata intera il foglio si
  chiude), con la parte nuova **«Come aiutarlo a qualificare»** (`vAiutaQualificare`), sopra «Come arrivarci». È la stessa
  funzione della strategia calcolata per quella persona (`strategia(null, pid)`), solo dai dati della mappa:
  - la sua situazione (linee attive, almeno 100 VP, nel mese chiuso);
  - la sua prossima tappa vera (`prossimaTappaDi`, punto 1: mai il Path to Bronze per chi è già oltre);
  - cosa manca con i numeri (`mancaQualifica`): «VP personali: 80 su 100», «VP di gruppo: 250 su 2.400», «linea 1 (Nina):
    270 su 100 VP», «manca la terza linea» (per il Path to Bronze «linea nuova»);
  - la strada consigliata con la logica delle caselle (`stradaQualifica`): «Aprire con Lia 2 linee nuove frontali»,
    «Aiutare Nina dentro la sua linea 1», «Sponsorizzare in profondità nella sua linea 1 (Nina)» (in C il modo «Adatta ai
    suoi numeri»). Le frasi usano il nome, non «lui» o «lei»: l'app non sa se è un uomo o una donna.
- Le caselle salvate da quella persona non si leggono mai (la tabella 067 le fa vedere solo a lei). Niente euro, niente
  proiezioni. CLAUDE.md: aggiunta l'eccezione, accanto a «Come arrivarci».
Test: interfaccia sezione 103 (ordine e «altre 2 senza fatturato», la scheda di Lia con situazione, tappa, mancanze e strada,
Leo con Bronze Foundation dichiarata, dalla schermata intera; anteprime `e2e/103-linee-seguite-light/dark.png` e
`e2e/103-scheda-aiuta-light/dark.png`); sezione 98 adattata (tutte le linee che fatturano). Controllo rapido di sicurezza:
a posto (nessuna lettura nuova dal database, nomi passati da `esc()`).

## Path to Bronze: contano solo le linee nuove (20 novembre 2026, scelta di Stefano, migrazione 068)

- **Migrazione 068** (`supabase/068_linee_nuove_dal.sql`): nella tabella delle tappe `linee_nuove_dal = 2026-06-01` per il
  Path to Bronze. Cambia **solo quel valore** (nessuna tabella, colonna o funzione). Per rimetterlo vuoto (tutte le linee
  contano di nuovo, come prima): `supabase/068_linee_nuove_dal_togli.sql`. Anche in `installa_tutto.sql` e nella versione di
  prova. **Applicata al database vero il 20 novembre 2026**, dopo l'unione della #241 (ok di Stefano), con il connettore: prima il valore era vuoto, dopo è 2026-06-01 (controllato).
- **Una sola regola, ovunque** (scelta di Stefano): per il Path to Bronze contano solo le linee frontali iscritte da quella
  data (data di ingresso della mappa) con almeno 100 VP; le più vecchie non contano mai, anche se fatturano. Vale per la
  strategia, la festa, la pagina Obiettivo («3 linee frontali nuove (iscritte dal 1 giugno) da almeno 100 VP di gruppo»),
  lo storico, la barra delle tappe e «Come arrivarci» (`lineeTappa` in `app.js`, usata da `mancanze`, `requisiti` e
  `situazione`). La data di ingresso arriva dalla mappa (colonna «Data di ingresso», in tutti e due i formati del file).
- **Chi non ha il Path to Bronze come obiettivo** (`ptbObiettivo`): chi ha dichiarato Bronze Foundation o più (anche solo la
  percentuale) oppure ha già raggiunto la percentuale di Bronze Foundation (9%) con le sue linee (3) attive, cioè con almeno
  100 VP (`soglia_linea_attiva`), in un mese delle mappe importate, anche con linee vecchie. Percentuale e numero di linee
  vengono dalla tabella delle tappe; la soglia di 100 VP è una scelta di Claude (Stefano chiedeva «conta per cosa?»: una
  linea a 0 VP è solo una persona iscritta). Per loro:
  - strategia: la prossima tappa vera (`prossimaTappaDi`: Bronze Foundation, Bronze Builder, Argento…), il titolo non è più
    «Fai il tuo Path to Bronze» (ora compare solo se il Path to Bronze è davvero la prossima tappa);
  - casella «Persona che aiuti» e riga «Senti …» dei binari: «Prossima tappa · Bronze Foundation 9%» con cosa manca dalla
    mappa più recente («mancano 700 VP di gruppo · mancano 3 linee da almeno 200 VP»), mai «Path to Bronze fatto»;
  - nessuna festa del Path to Bronze, nemmeno se le linee nuove sono complete.
- Per sapere chi ha già fatto il 9% l'app legge i mesi delle mappe dal 9% in su delle persone che vede (`api.mesiNove`,
  tabella `numeri_mese`, già protetta dalla regola `vedo`): nessun dato nuovo, nessuna funzione nuova nel database.
Test: `sh test/db.sh` (controllo 068); interfaccia sezione 102 (3 linee vecchie da 100 VP: niente Path to Bronze, niente
festa, Obiettivo a 0 su 3; 3 linee nuove: fatto e festa; già al 9%: prossima tappa vera, niente festa; le caselle di uno
sponsor con le tre persone; anteprime `e2e/102-ptb-tappa-light.png` e `-dark.png`). Controllo rapido di sicurezza: a posto.

## La strategia in Io: «Cambia» per linea (19 novembre 2026, richiesta di Stefano, database non toccato)

App v124. Le PR #233-#238 sono unite. In «Cambia» le persone da aiutare non sono più tutte insieme: ogni casella ha **due scelte**,
prima la **Linea** (Da scegliere, Nuova linea frontale · da trovare, «Linea N · nome» per ogni mia linea frontale), poi
**Chi aiuti nella linea**, solo tra le persone di quella linea (`personeDellaLinea`): per prima chi la apre, poi gli altri
dal più vicino al più profondo, con il motivo dei suggerimenti («nuovi iscritti», «ha fatturato», «invitato da te»), e in
fondo «Nuovo in profondità · da trovare». Scelta una linea, la casella parte dal metodo Cum Laude 21 (`casellaPerLinea`):
chi la apre se costruisce, altrimenti «Nuovo in profondità». Il gruppo «Suggerite» mescolato non c'è più. **Scelta di Stefano (19 novembre): per ora in «Chi aiuti» ci sono tutte le
persone della linea**, anche nelle linee grandi (niente «Mostra tutti»: se servirà, si aggiunge).
Corretto anche un difetto del punto 2: ridisegnando il foglio (con «+», «−», un modo o una linea cambiata) l'app rimetteva
i valori dei campi per nome, e con più caselle dello stesso nome un valore poteva finire nella casella sbagliata. Ora ogni
casella ha i suoi nomi (`linea-N`, `chi-N`) e prima di ridisegnare le scelte diventano il punto di partenza.
Test: sezioni 98 (le due scelte, solo le persone della linea, cambiare linea, «+» che non sposta le altre caselle), 99 e
101 adattate.

## La strategia in Io, punto 5: la festa del Path to Bronze (18 novembre 2026, app v123, database non toccato)

- **Quando**: il partner (solo se la qualifica dichiarata è sotto Bronze Foundation, `sottoFoundation()`) o una persona in
  una sua casella «Persona che aiuti» ha il **Path to Bronze completo** nella mappa (`pathToBronze().completo`). Si controlla
  a ogni disegno, quindi anche all'apertura (la mappa arriva da un import), come le feste di fase; mai durante il percorso
  di partenza; se è dovuta una festa di fase, prima quella.
- **La festa** (`htmlTraguardoPtb`, tipo «ptb» dei traguardi a tutto schermo): «Giada ha fatto il suo Path to Bronze!» e
  **«Ora aiuta le sue 3.»** (per sé: «Hai fatto il tuo Path to Bronze! Ora aiuta le tue 3.»), con i VP personali, le sue
  linee nuove da almeno 100 VP e la data della mappa; «Continua». **Una volta sola per persona**, ricordata su questo
  telefono (`growup-team.festa.<id>.ptb.<persona>`); coriandoli solo senza «riduci animazioni». **Nessuna notifica** allo
  sponsor né ad altri.
- **Dopo**: le sue linee nuove diventano i suggerimenti. In cima alla card e alla schermata intera (`vDopoPtb`): «✓ Giada ha
  fatto il suo Path to Bronze: le sue linee nuove sono Nina, Olga, Pino.» con **«Scegli chi aiutare»** (apre «Cambia» con
  le sue linee al posto della sua casella e nelle caselle libere o da trovare: si salva solo con «Salva») e «Non ora» (su
  questo telefono).
- Da sapere: su un telefono nuovo la festa di una persona già festeggiata può tornare una volta (come le feste di fase).
- Service worker **v123** (sale una volta sola, in quest'ultima PR della serie).
Test dell'interfaccia: sezione 101 (festa di una persona aiutata e la propria, una volta sola, coriandoli e «riduci
animazioni», nessuna notifica, «Scegli chi aiutare» e «Non ora», niente festa propria da Bronze Foundation; anteprime
`e2e/101-festa-ptb-light.png` e `-dark.png`).

## La strategia in Io, punto 4: «Oggi per la tua strategia» (18 novembre 2026, database non toccato)

Al posto della lista di oggi, **a partenza completata** (`binariAttivi()`; nel percorso di partenza e nella versione
semplificata dei primi 30 giorni tutto resta com'è), sotto la card della strategia, la card **«Oggi per la tua
strategia»** (`vBinari`, calcolo in `binariOggi(giorno)`) con due binari (scelte di Stefano del 18 novembre):
- **Persone** (Lista): le caselle vuote, una riga per tipo e per linea («Un nome per una nuova linea», «2 nomi per nuove
  linee», «Un nome in profondità per la linea 2», «Una casella da scegliere», in C «Come vuoi lavorare?»), con «Lista ›»
  che apre la Lista e in cima il **motivo** («Per la tua strategia · Un nome per una nuova linea», con la ×:
  `vMotivoLista`); **«Senti …»** per ogni persona che aiuti (linea, VP personali su 100 con ✓, «N su 3 linee nuove»,
  data della mappa) con «Apri scheda» e «Fatto» (per oggi, su questo telefono: `growup-team.strategia-oggi.<id>`); gli
  **appuntamenti della Lista** (come prima); i motivi di **«Da seguire oggi»** («! Da sentire», «✓ Complimento», con «Apri
  scheda» e «Fatto» di sempre). Il riquadro «Da seguire oggi» a parte non c'è più (scelta di Stefano); chi aiuto e ha
  anche un motivo di «Da seguire oggi» ha una riga sola, quella del motivo.
- **Fatturato** (clienti e VP): i propri clienti (appuntamenti e da sentire, come prima); negli **ultimi 10 giorni del
  mese** le linee vicine alla soglia della tappa («! Vicina», mancano meno del 10% dei VP, le stesse regole di «Da seguire
  oggi»: `DA_SEGUIRE`) con la data della mappa; chi è vicino alla percentuale (criterio 3 di «Da seguire oggi»).
- «Prossimi giorni e in corso» resta in fondo alla card; «Il mio mese», la serie e la Verifica restano sotto.
- **Con il Seguimi** acceso «Da fare oggi» resta com'è (scelta di Stefano) e i binari vengono sotto, senza ripetere gli
  appuntamenti di Lista e Clienti (sono già in «Da fare oggi»).
- **«La prossima cosa»** resta in cima alla card, com'era (il primo appuntamento di oggi, Lista o Cliente, con Fatto /
  Segna il passo / Più tardi): la card ha anche la classe della lista di oggi (`oggi-lista`), così tutto quello che si
  faceva da lì si fa ancora; sotto, il resto diviso nei due binari. I motivi di «Da seguire oggi» hanno lo stesso aspetto
  e gli stessi pulsanti di prima (`rigaDaSeguire`, `.ds-blocco`) e il loro «?»; il riquadro a parte resta solo per chi è
  nel percorso di partenza e ha già qualcuno sotto (raro). Test di prima adattati: sezioni 91, 92, 95, 96 (cercano «Da
  seguire oggi» in `.card.da-seguire, .ds-blocco`).
- La versione di prova per Cum Laude 21 mostra anche la strategia e i binari (Giulia «Due mesi dopo» è in situazione C:
  «Come vuoi lavorare?»).
Test dell'interfaccia: sezione 100 (i due binari e il loro contenuto, «Lista ›» con il motivo, «Fatto», le linee vicine a
fine mese e non a inizio mese, il nuovo nel percorso com'era; anteprime `e2e/100-binari-light.png` e `-dark.png`).

## La strategia in Io, punto 3: le caselle nel database (18 novembre 2026, migrazione 067 applicata al database vero)

- **067** (`supabase/067_strategia_caselle.sql`, solo cose nuove; per toglierla `067_strategia_caselle_togli.sql`): tabella
  `strategia_caselle` (partner, posizione 1-20, tipo `aiuta` | `profondita` | `nuova_linea` | `libera`, persona, linea,
  `creato_il` che riparte solo se la casella cambia). **RLS**: le vede e le modifica solo il partner (non la persona
  scelta, non lo sponsor, non gli admin); `partner_id` lo mette il database. Al massimo **3 caselle sotto Argento, 20 da
  Argento in su** (`strategia_caselle_max()`: qualifica dichiarata da Argento, 21% dichiarato o un mese al 21% in una
  mappa), «Persona che aiuti» solo nella propria downline (`vedo`, mai sé stessi), «Nuovo in profondità» solo per una
  propria linea frontale. La persona scelta non riceve avvisi. Controlli 067 in `tests_rls.sql`; 067 anche in
  `installa_tutto.sql`. Provato su un Postgres locale: si installa, si toglie con lo script e si rimette.
  **Applicata al database vero il 18 novembre 2026** (ok di Stefano), con il connettore, senza le due righe `drop … if
  exists` (sulla tabella appena creata non servono, e il connettore chiedeva una conferma che scadeva). Controllato dopo:
  RLS attiva, una policy, il trigger, anon senza accesso, `partner_id` non scrivibile; tra gli avvisi di Supabase solo
  «funzione security definer chiamabile da authenticated» per `strategia_caselle_max` (voluto, come le altre).
- **App**: «Cambia» salva nella tabella (`api.caselle`, `salvaCaselle` con upsert, `togliCaselleDa`); le caselle si
  ritrovano su ogni telefono. **Se la tabella non risponde** (per esempio la 067 non ancora applicata, o tolta) l'app
  usa il telefono come nel punto 2; quando la tabella c'è, la scelta fatta sul telefono passa nel database una volta.
- **Suggerimenti per «Persona che aiuti»** (`suggerimentiAiuta`, gruppo «Suggerite» in cima all'elenco di «Cambia»): chi
  ha fatturato (mappe di questo mese e del mese scorso), chi ha iscritti nuovi negli ultimi 2 mesi (data di ingresso
  della mappa) e chi ho invitato io (`invitato_da`, da `partenze()`). **«Hai invitato Luca: vuoi aiutare Luca a fare il
  Path to Bronze?»** nella card e nella schermata intera (forma neutra: l'app non sa se è un uomo o una donna), una persona
  alla volta (la più recente, già nella mappa): «Sì, in una casella» apre «Cambia» con la persona nella prima casella
  libera (o da trovare); «Non ora» la toglie su questo telefono.
- **Da trovare → Persona che aiuti** (`caselleDaInviti`, all'apertura): una persona invitata da me dopo la casella, che
  compare nella mappa (nella mia struttura), prende la casella: «Nuova linea frontale» se è in prima linea, «Nuovo in
  profondità» per la linea N se è più in basso in quella linea. Se le caselle erano solo proposte dalla mappa contano
  gli invitati dal mese scorso, e da lì le caselle diventano una scelta salvata (scelta di Claude).
- PRIVACY.md: la riga delle caselle nel registro dei trattamenti. **Da sapere**: «Scarica una copia» dei dati
  (`copia_dati`) non comprende le caselle: per aggiungerle bisognerebbe cambiare una funzione esistente (non in questa
  serie, per poter tornare indietro).
- **Revisione di sicurezza** (/security-review sul ramo): nessuna vulnerabilità trovata; controllati RLS, permessi per
  colonna, upsert, `strategia_caselle_max`, `esc()` su nomi e id.
Test: `sh test/db.sh` (controlli 067); interfaccia sezione 99 (database e altro telefono, senza tabella e poi con, limiti
nell'API, suggerimenti, «Hai invitato…», invitata che prende la casella; anteprima `e2e/99-strategia-invitata-light.png`).

## La strategia in Io, punto 2: la card in cima a Io (18 novembre 2026, database non toccato)

- **Dove**: la prima card di Io → Il mio giorno (`vStrategia`); sopra restano solo le domande che compaiono una volta sola
  (condivisione e notifiche), come oggi: dopo la risposta spariscono (confermato da Stefano il 18 novembre). Si vede a chi ha finito il percorso di partenza (e agli avviati,
  gli admin, chi è in attività da anni). Durante il percorso non c'è (tutto come prima); nella **festa della partenza** c'è
  il riquadro **«Ecco la tua strategia»** (`vStrategiaFesta`, titolo e prime tre caselle), poi la card.
- **Card**: «La tua strategia» e quante caselle; il **titolo** (`titoloStrategia`): «Fai il tuo Path to Bronze» se la
  qualifica dichiarata è sotto Bronze Foundation (anche la percentuale dichiarata sotto il 9%), altrimenti «Apri nuove
  linee frontali», «Aiuta le tue persone a fare il Path to Bronze» o «La tua strategia · ibrida» secondo le caselle; la
  **barra delle 4 tappe** (tolta da Argento in su) con «✓» fatta e «●» in corso anche senza colore, nomi brevi
  (Foundation, Builder) e sotto «Ora: Bronze Foundation 12% · tappa 2 di 4»; le **prime 3 caselle** e «altre N»; più in
  piccolo **le linee** con i VP rispetto alla prossima tappa (le 3 con più VP e «altre N») e la data della mappa;
  «Cambia» e «Vedi tutto ›». Toccandola si apre **a schermo intero** (un foglio a tutta altezza: Indietro lo chiude) con
  tutte le caselle e tutte le linee.
- **Caselle**: «Persona che aiuti» (tipo e linea, nome, VP personali su 100 con ✓ quando ci sono, tre pallini per le sue
  linee nuove, pieni con ✓, «Il suo Path to Bronze vale almeno 400 VP nella tua linea N», data della mappa; senza la sua
  mappa «!» ambra e «nessuna mappa di …»; Path to Bronze completo: «✓ Path to Bronze fatto»); «Nuovo in profondità» e
  «Nuova linea frontale» tratteggiate, «da trovare» (e «per la linea N (nome)»), con «Lista ›» che apre la Lista: **pesca
  solo sulla prima**, l'unica azione principale della card.
- **Situazione C**: il primo stato della card è **«Come vuoi lavorare?»** con quattro pulsanti uguali (stesso colore,
  bordo, peso e larghezza): Apri 3 nuove linee frontali, Aiuta le persone che hai, Sponsorizza in profondità,
  Personalizza (ogni casella a mano). Su uno la riga «◆ Adatta ai tuoi numeri», nessuno preselezionato. Una scelta salva
  le caselle; «Personalizza» apre «Cambia» con le caselle vuote.
- **«Cambia»**: un elenco per casella (Da scegliere, Nuova linea frontale, «Nuovo · linea N (nome)», «Aiuti · nome ·
  linea N» per tutta la downline), i quattro modi per riempirle in un tocco, da Argento in su **quante caselle** (− e +,
  da 3 a 20); «Torna alla proposta della mappa» toglie la scelta. In questo punto la scelta si ricorda **su questo
  telefono** (`growup-team.strategia.<id>`, con try/catch); il punto 3 la porta nel database. Una casella salvata con una
  persona uscita dalla downline (o una linea che non è più frontale) torna «Casella libera · da scegliere».
- **Senza mappa**: «La tua strategia compare quando arriva la mappa.» con «nessuna mappa di …».
- CLAUDE.md: aggiunta l'eccezione «La tua strategia» alla regola «niente suggerimenti nelle schermate di tutti i giorni».
- Da sapere: il titolo «Aiuta le tue persone a fare il Path to Bronze» a 360 px va su due righe (è un titolo di 45
  caratteri); pulsanti, etichette, tappe, tipi di casella e VP restano su una riga.
Test dell'interfaccia: sezione 98 (B, C con i quattro modi e i titoli, Argento con 5 caselle, senza mappa, nuovo nel
percorso, nella festa e dopo; niente a capo a 360 px; anteprime `e2e/98-strategia-b-light/dark.png`, `98-strategia-c-*`,
`98-strategia-intera-light.png`, `98-strategia-cambia-light.png`, `98-strategia-argento-light.png`, `98-festa-strategia-light.png`).

## La strategia in Io, punto 1: il calcolo (18 novembre 2026, app non cambiata a vista, database non toccato)

Una sola funzione, `strategia(n)` in `app.js` (blocco «La tua strategia» in fondo al file), più `pathToBronze(pid)`. Nessuna
schermata nuova: la usano i punti 2-5. Dati solo dalla mappa importata (VP personali e di gruppo, linee frontali, data di
ingresso) e dagli inviti; requisiti dalla tabella delle tappe (`stage_requirements`), mai scritti nel codice.
- **Situazione** dalle linee frontali attive (almeno `soglia_linea_attiva`, 100 VP di gruppo) nell'**ultimo mese chiuso =
  il mese scorso** (scelta di Claude: è quello già caricato all'apertura, `st.riepPrec`): **A** nessuna, **B** una o due,
  **C** tre o più. Chi si è iscritto da quel mese in poi e non è nella sua mappa parte da **A** con la mappa di adesso (il
  nuovo dopo la partenza). Senza nessuna mappa: `pronta:false, motivo:"mappa"`.
- **Prossima tappa**: la prima dal Path to Bronze ad Argento non fatta; punto di partenza la qualifica dichiarata, poi
  `tappaFatta` (mappe). **Barra delle 4 tappe** (`tappe4`): Path to Bronze, Bronze Foundation (9% e 12%), Bronze Builder
  (15% e 18%), Argento; un gruppo è fatto quando sono fatte tutte le sue righe. Da Argento in su niente tappa né barra.
- **Linee**: i VP della mappa più recente (questo mese, altrimenti il mese scorso) rispetto alla soglia della tappa
  (`vp_linea`, per Argento la soglia della linea attiva), con quanto manca; `attiva` = attiva nel mese chiuso. Il **numero
  della linea** è la posizione per VP nel mese chiuso (fermo per tutto il mese; scelta di Claude).
- **Path to Bronze di una persona** (io o chiunque della downline), dalla sua mappa più recente: VP personali su
  `vp_personali`, quante sue linee **nuove** hanno almeno `vp_linea`, e il valore minimo nella mia linea (`vp_personali +
  linee × vp_linea` = 400). **Linee nuove**: dalla data `linee_nuove_dal` della tabella; è vuota (004) e **resta vuota**
  (scelta di Stefano, 18 novembre): contano tutte le linee frontali, come nell'Obiettivo. Se un admin scrive la data nella
  tabella, contano solo le linee con la data di ingresso della mappa da quel giorno.
- **Caselle proposte**: A → «Nuova linea frontale»; B (metodo Cum Laude 21, scelta di Stefano del 18 novembre) → **prima**
  «Nuova linea frontale» per quelle che mancano, poi per ogni linea attiva «Persona che aiuti» se chi la apre costruisce,
  altrimenti «Nuovo in profondità» in quella linea (anche se chi la apre non è nell'app); C → nessuna, sceglie
  il partner (`proposteModo`: nuove linee, aiuta, in profondità, personalizza). **«Adatta ai tuoi numeri»** (`modoAdatto`)
  segue il **metodo Cum Laude 21** (Stefano, 18 novembre 2026): si sponsorizzano prima i tre frontali, poi si valuta se
  lavorare con le persone sponsorizzate o mettere altre persone in profondità nella loro linea, finché non si trova chi
  vuole costruire. Dalla mappa, chi apre una linea **costruisce** (`costruisce`, regola di Stefano) se ha **nuovi iscritti**
  nel suo gruppo negli ultimi 2 mesi **oppure una linea nuova** con i VP del Path to Bronze, **e fatturato personale** (VP
  personali nella mappa di questo mese o del mese scorso). Tra le tre linee con più VP: almeno due
  che costruiscono → «Aiuta le persone che hai»; altrimenti → «Sponsorizza in profondità». «Aiuta» parte da chi
  costruisce; «in profondità» parte dalle linee di chi non costruisce. (Le nuove linee non sono mai il segno in C: i tre
  frontali ci sono già.)
- **Caselle**: 3 per tutti; **da Argento in su** (qualifica dichiarata, anche solo 21%, oppure un mese da Argento nelle
  mappe, anche se poi scende sotto il 21%) da 3 a 20 (`CASELLE_MAX`, tetto tecnico).
Test dell'interfaccia: sezione 97 (A, B, C, Argento con 5 caselle, Argento sceso al 18%, mappa assente, nuovo prima e dopo
la partenza, Path to Bronze con e senza la data delle linee nuove, requisiti cambiati nella tabella).

## La strategia in Io, punto 0: si può tornare indietro (18 novembre 2026, app e database non toccati)

Prima di «La tua strategia» in cima a Io (punti 1-5, una PR per punto) la versione di adesso ha un nome: il tag
**`prima-della-strategia`** sul `main` (commit `2c12e40`, app v122, database fino alla 066). Come tornarci, in parole
semplici, sta in **`TORNARE-INDIETRO-STRATEGIA.md`**, che si aggiorna a ogni PR della strategia con il numero della PR e
le migrazioni da togliere. Regole: nel database solo tabelle nuove, per ogni migrazione anche lo script per toglierla.

## Chi ha invitato, anche per chi era già nella mappa (18 novembre 2026, migrazione 066, app non toccata)

Corregge il difetto scritto qui sotto («Da sapere», 13 novembre). `entra_con_invito` ora segna `invitato_da` (chi ha
creato l'invito) e `invitato_il` anche quando il nuovo era già nella mappa importata e prende il suo posto; prima li
segnava solo il trigger `partners_guida` (035) per chi entrava in attesa. Così lo sponsor lo vede in «I tuoi nuovi in
partenza» e in «Da seguire oggi», e conta tra i nuovi iscritti personali della Verifica. La funzione è quella della 052 con
due campi in più: per tornare indietro basta rilanciare quella della 052. Stessa regola nella versione di prova
(`prova/api-prova.js`). Controlli in `tests_rls.sql` (066; il conteggio dei nuovi iscritti personali di B ora è 1, cioè E).
Applicata al database vero il 18 novembre 2026.

## Feste di fase e la versione di prova per Cum Laude 21 (13 novembre 2026, sera, app v122, database non toccato)

Cinque PR in fila, da unire in ordine (una per punto); la versione del service worker sale una volta sola, nell'ultima.
Per la presentazione a Cum Laude 21. Scelte di Stefano.
1. **La festa a fine fase** (app vera, `festaFaseDaFare` e il tipo «fase» di `htmlTraguardo` in `app.js`): quando il nuovo
   chiude la **fase 2** (incontro con lo sponsor fissato e 30 nomi, qualunque dei due arrivi per ultimo) e la **fase 3** (il
   primo ordine nella mappa) compare un traguardo a tutto schermo come gli altri: «Fase 2 completata! 30 nomi nella Lista e
   l'incontro con il tuo sponsor fissato. Ora il primo ordine.» / «Fase 3 completata! Il tuo primo ordine è nella mappa. Ora
   i due binari: il primo piano e il primo cliente.». Coriandoli una volta sola, niente con «riduci animazioni»; anche
   nella versione semplificata; una volta sola per fase, ricordata **su questo telefono** (`growup-team.festa.<id>.fase.2/3`).
   Si controlla a ogni disegno, quindi anche all'apertura (la mappa del primo ordine arriva da un import). La fase 4 ha la
   sua festa di sempre: se è dovuta quella, niente festa di fase. Casi rari, scelti da Claude: se il primo ordine è già
   nella mappa (o in attesa) quando si chiude la fase 2, la festa è una sola, quella della fase 2, con «Ora i due binari…»;
   la fase 3 non fa festa se il primo ordine viene dalla qualifica dichiarata all'ingresso (non c'è una mappa).
   Da sapere: su un telefono nuovo una festa di fase già vista può tornare una volta. Test: sezione 93 (anteprime
   `e2e/93-festa-fase2-light.png` e `-dark.png`); nei test `riapri()` ricarica la pagina con i dati di adesso.
2. **Prova, la pagina di scelta**: solo **«Sono appena entrato» → Luca Bassi** e **«Sono in attività da tempo» → Giulia
   Martini**, con i testi di Stefano; restano «Cambia persona» e «Ricomincia da capo». Tolti dalla scelta Sara e «Stefano e
   Alessia» (restano nella struttura: Stefano e Alessia sono gli upline, Sara compare con «Due mesi dopo»). I file sono due:
   **la mappa della rete di Giulia** e **i clienti di Giulia**. Tolti la mappa di Stefano e Alessia e il **file degli
   ordini**: l'import dei clienti funziona da solo (l'ultimo ordine di ognuno va nello storico). Cambiando persona si azzerano
   sessione, link e scelte senza persona; restano quelle legate a una persona (feste viste, domande, «Fatto»), così tornando
   su Luca le feste già viste non tornano. Chi ha sul telefono i dati di una prova più vecchia ricomincia da capo
   (`GROWUP_PROVA_VERSIONE`).
3. **Prova, Luca** (il nuovo): entra con l'invito di Giulia e fa tutto il primo ingresso («La tua qualifica attuale»:
   «Inizio», iscrizione di pochi giorni fa, obiettivo e perché). **Entra «in attesa della mappa»** (non è ancora in una mappa
   importata: è iscritto da pochi giorni), così Giulia lo vede subito tra i suoi nuovi (vedi «Da sapere»). Trova **29 nomi
   inventati** nella Lista, vari, con «Come lo conosci?» e da dove (li scrive `avvio-prova.js` all'ingresso), e l'incontro
   con lo sponsor da fissare: si fissa l'incontro, si scrive il trentesimo nome e parte la festa della fase 2. Versione
   semplificata e «La prossima cosa» come nell'app vera. Fase 3: bozza confermata → «in attesa della mappa»; nella barra
   della prova, **solo per Luca**, **«Arriva la mappa con il primo ordine»**: Luca va al suo posto nella struttura e la
   mappa del mese mostra i VP della bozza confermata (senza bozza, 62 VP); poi la festa della fase 3, i due binari, la festa
   finale con «Ora hai tutta l'app» e, dopo, la domanda sulla condivisione. Test: sezione 94 (tutto il percorso; anteprime
   `e2e/94-io-semplice-*.png` e `94-festa-fase2-*.png`).
4. **Prova, Giulia** (in attività da due anni), in due tempi.
   - **Primo tempo**: entra con l'invito di Stefano e Alessia (qualifica, per esempio 21%, iscrizione di circa due anni
     fa, obiettivo e perché). È avviata: app completa, Seguimi acceso da solo, domanda sulla condivisione, «Per iniziare»
     con «Importa la tua mappa». Lista e agenda vuote. **Il Gruppo** ha già le sue persone (dalla mappa del mese scorso di
     Stefano e Alessia, senza i VP di questo mese: scelta di Stefano, perché nell'app «Importa la tua mappa» compare solo a
     chi ha qualcuno sotto); importando la sua mappa (da «Per iniziare» o da Gruppo → Importa da Amway) arrivano i VP di
     oggi e due iscritti nuovi (e Luca, se è entrato, va al suo posto); importando i clienti compaiono 6 clienti e 2 nomi
     che non hanno mai comprato.
   - **Secondo tempo**: nella barra, **solo per Giulia**, **«Due mesi dopo»** (anche senza aver fatto il primo tempo; dopo
     l'uso non c'è più): Giulia dopo due mesi di uso (`GROWUP_PROVA_DUE_MESI` in `dati-prova.js`), con Il mio giorno, il
     Seguimi e «Da fare oggi», la serie, l'agenda, la Lista con alcuni «Da riprendere», 9 clienti (arrivati con l'import dal
     sito il secondo giorno, alcuni da riordinare), il Target, la Verifica con la tabella Stabilità, il Gruppo con la
     struttura. **«Da seguire oggi»**: Sara Conti ferma (incontro con lo sponsor non fissato, con il complimento del primo
     ordine), Paola Greco che non aggiorna da 9 giorni, Valeria e Ivo Testa con la percentuale salita. **Luca resta
     com'è**: se Stefano l'ha fatto avanzare, Giulia lo vede tra «I tuoi nuovi in partenza» con la sua fase reale.
   Test: sezioni 68 (primo tempo, anteprima `e2e/68-giulia-primo-ingresso-*.png`) e 95 («Due mesi dopo», anteprime
   `e2e/95-giulia-due-mesi-*.png` e `95-da-seguire-*.png`).
5. **Controllo generale** della prova: versione semplificata, «La prossima cosa», primo ordine in attesa della mappa, «Da
   seguire oggi», «La tua qualifica attuale», domanda sulla condivisione, niente «senza nome», Incolla nel modulo del nome
   (la Rubrica c'è solo sui telefoni che la lasciano usare), notifiche finte, nessun collegamento al database. Le date sono
   relative a oggi: la sezione 96 apre la prova il 1° marzo, il 31 dicembre e il 15 febbraio. Pagina di scelta a 360 px in
   chiaro e scuro: `e2e/68-prova-scelta-*.png`. Service worker **v122**, questo STATO.md.
**Da sapere (difetto dell'app vera, corretto il 18 novembre con la migrazione 066)**: se un nuovo è **già nella mappa** importata dallo sponsor ed
entra con l'invito, `entra_con_invito` (052) non segna `invitato_da`: lo sponsor non lo vede in «I tuoi nuovi in partenza»
né in «Da seguire oggi» (e non conta negli iscritti personali della Verifica). Va bene solo per chi entra prima di essere in
una mappa (in attesa). Per questo nella prova Luca entra in attesa. Correzione proposta: una migrazione 066 che segna
`invitato_da`/`invitato_il` dall'invito anche per chi è già nella mappa, e la stessa regola nell'API finta.

## «Da seguire oggi» per gli upline (13 novembre 2026, app v121, database non toccato)

Tre PR in fila, da unire in ordine (una per punto); la versione del service worker sale una volta sola, nell'ultima.
Richiesta e scelte di Stefano. Un riquadro in Io → Il mio giorno, sotto la lista di oggi, con le persone che seguo e che
oggi hanno un motivo. **Solo dati già caricati all'apertura** (struttura, mappe del mese e del mese prima, partenze,
ordini in attesa, date delle mappe): nessuna richiesta nuova, nessuna tabella. Mai i nomi della Lista o dei Clienti dei
partner, mai il testo del perché (solo se c'è).
1. **Il calcolo** (`daSeguireOggi(giorno)` in `app.js`, una funzione sola).
   - **Chi seguo**: la mia prima linea e chi ho invitato io (`partenze()`, anche in attesa della mappa); più in profondità
     chi ha sopra uno sponsor **non attivo**: non usa l'app oppure non aggiorna da più di `giorni_presa_in_carico` giorni
     (14, impostazione che c'era già e non era usata; la «presa in carico» della Fase 3 non era mai stata costruita). Regola:
     risalendo gli sponsor, il primo upline attivo sono io (`primoUplineAttivo`). Le persone nascoste («Nascondi dalla mia
     struttura») non compaiono.
   - **Criteri, in ordine**: 1. il nuovo in partenza invitato da me che si è fermato: obiettivo non scritto da 3 giorni dal
     primo ingresso; incontro con lo sponsor non fissato da 3 giorni; primo ordine non fatto (né nella mappa né confermato in
     attesa della mappa) con **da 6 a 0 giorni** alla fine dei 30 (chi li ha già superati no, scelta di Stefano). 2. «Non
     aggiorna»: chi usa l'app, fermo da più dei giorni dell'etichetta rossa (`soglie_etichette.giorni_da_chiamare`, 7).
     3. Negli ultimi 10 giorni del mese, con la mappa del mese: mancano meno del 10% dei VP di gruppo della soglia della
     percentuale successiva (`percent_levels`), con la data della mappa («Mancano 50 VP di gruppo per il 9% · mappa del …»;
     dal 21% in su niente; anche chi non usa l'app). 4. I complimenti, negli ultimi 7 giorni: partenza completata (data
     esatta); primo ordine nella mappa (iscritto nel mese in corso o in quello prima, primi VP in una di queste due mappe);
     percentuale del mese più alta di quella del mese prima, oppure, senza la mappa del mese prima, di quella dichiarata
     all'ingresso («La tua qualifica attuale» = percentuale del mese scorso; «Inizio» = 0%).
   - **Il giorno del complimento**: la mappa non dice da quando mostra un fatto (ogni import riscrive le date). L'app si
     ricorda **su questo telefono** il giorno in cui vede un complimento la prima volta, e lo mostra per 7 giorni (scelta
     di Stefano). Una percentuale che sale ancora nello stesso mese è un fatto nuovo. Da sapere: su un telefono nuovo, o se
     l'app non si apre per giorni, i 7 giorni partono da quando la si apre.
   - **Nessun limite di persone** (scelta di Stefano): tutte quelle con un motivo, nell'ordine dei criteri. Una riga per
     persona con il motivo più importante; se ha anche un complimento, resta accanto (`anche`), così i complimenti ci sono
     sempre.
   - **«Fatto»** (`segnaFattoDaSeguire`): si ricorda su questo telefono (`growup-team.da-seguire.<id>`, con try/catch: solo id
     interni, motivi e date, mai nomi) con tutti i motivi che la persona ha quel giorno; non torna per 7 giorni, salvo un
     motivo che allora non c'era. La memoria si ripulisce da sola (Fatto scaduti, complimenti visti da più di 2 mesi).
   - Per i test, `window.GROWUP_TEST` (lo mette solo il test, come `GROWUP_API`) espone il calcolo; nell'app vera non c'è.
   Test dell'interfaccia: 1358 controlli superati (sezione 90: ogni criterio, la profondità, nessun limite e l'ordine, Fatto e fatto nuovo, il
   complimento dopo 7 giorni, la memoria del telefono bloccata).
2. **Il riquadro** (`vDaSeguire` in «Il mio giorno», subito sotto la lista di oggi o «Da fare oggi» del Seguimi). Lo vede
   solo chi ha almeno una persona sotto (`haPartnerSotto`: nella mappa, in attesa della mappa o in partenza), anche nella
   versione semplificata; senza nomi non c'è (niente riquadro vuoto). Titolo «Da seguire oggi» e quante persone; ogni riga:
   nome, motivo in piccolo sotto, «Apri scheda» e «Fatto». Colori con il significato fisso e sempre con parola e segno:
   bordo e etichetta ambra **«! Da sentire»** per chi ha bisogno, verde **«✓ Complimento»**; un complimento della stessa
   persona sta in una riga piccola «✓ Complimento: …». **WhatsApp no**: il numero di un partner non è mai visibile
   all'upline. **«Apri scheda»** (`ds-apri`) apre la stessa scheda del tocco sulle notifiche; chi è in attesa della mappa
   non ha ancora la scheda: si apre il Gruppo su «I tuoi nuovi in partenza» (come per le notifiche). **«Fatto»**
   (`ds-fatto`) toglie la riga con il messaggio «… fatto. Torna tra 7 giorni, o prima se c'è una novità.» e Annulla.
   CLAUDE.md: aggiunta l'eccezione (scelta di Stefano) alla regola «niente suggerimenti nelle schermate di tutti i giorni».
   Test dell'interfaccia: 1381 controlli superati (sezione 91: tre righe nell'ordine, parola e segno, niente WhatsApp, sotto la lista di oggi,
   Apri scheda, Fatto con Annulla e dopo la riapertura, in attesa della mappa → Gruppo, chi non ha nessuno sotto, nessun
   motivo → nessun riquadro, versione semplificata; anteprime a 360 px `e2e/91-da-seguire-light.png` e `-dark.png`).
3. **Il «?»** accanto al titolo (`testoAiutoDaSeguire`, chiuso finché non lo si apre): in righe brevi chi compare (prima
   linea, chi ho invitato, più in profondità sotto uno sponsor senza app o fermo da più di 14 giorni), i motivi in ordine
   (con le soglie dalle impostazioni), che si vedono solo numeri e date già visibili, mai i nomi della Lista o dei Clienti, e
   cosa fa «Fatto». Nessuna frase che leghi contatti o piani alla percentuale. Test dell'interfaccia: 1394 controlli
   superati (sezione 92: si apre e
   si richiude, il testo, nessuna promessa, tre righe; anteprime a 360 px `e2e/92-da-seguire-aiuto-light.png` e `-dark.png`).
4. Service worker **v121**, questo STATO.md.

## Condivisione, primo ordine in attesa, avvisi allo sponsor, qualifica (13 novembre 2026, migrazioni 064 e 065, app v120)

Quattro PR in fila, da unire in ordine (una per punto); la versione del service worker sale una volta sola, nell'ultima.
Scelte di Stefano.
1. **La domanda sulla condivisione** (database non toccato): quando il Seguimi si accende (i nuovi dopo la festa della
   partenza, con «Vai al cruscotto»; gli avviati al primo ingresso, dove si accende da solo dalla v117), in cima a Io la
   card «Vuoi che il tuo sponsor e la tua upline vedano come va il tuo Seguimi? Così possono aiutarti quando ti fermi.
   Vedono i numeri, mai i nomi.» (`vDomandaCondividi`) con **«Sì, condividi»** (pesca) e **«Non ora»** con lo stesso peso
   (stessa misura, bordo pieno): nessuna scelta già fatta, nessun interruttore acceso. «Sì» accende «condividi» in seguimi
   (la colonna di sempre, `condividi-si`); «Non ora» lo lascia spento (`condividi-no`). Dopo una risposta la card non torna:
   è ricordata **su questo telefono** (`growup-team.domanda-condividi.<id>`, con try/catch), anche quando la scelta si fa
   dall'interruttore del Profilo, che resta com'è. Non compare a chi ha già «condividi» acceso, a chi ha il Seguimi spento,
   né nella versione semplificata (`versioneSemplice()`). In concreto compare a chiunque abbia il Seguimi acceso e
   «condividi» spento e non abbia ancora risposto su quel telefono (anche a chi accende il Seguimi a mano dal Profilo).
   Nell'**informativa** (`testoPrivacy`) la riga «Se scegli di condividere»: dal Profilo, sponsor e upline vedono anche i
   numeri del Seguimi, i numeri scritti a mano (app CumLaude21, Training Day, Convention) e le abitudini; mai i nomi; si
   spegne quando si vuole. Test dell'interfaccia: sezione 86 (nuovo dopo la festa con «Sì», avviato al primo ingresso con
   «Non ora» e riapertura sullo stesso telefono, chi condivide già, Seguimi spento, versione semplificata, scelta dal
   Profilo, informativa; anteprima di Io a 360 px `e2e/86-domanda-light.png` e `-dark.png`).
   Da sapere: su un telefono nuovo chi aveva risposto «Non ora» rivede la domanda una volta.
2. **Il primo ordine non ferma il ritmo** (migrazione 064, solo una funzione nuova): se il primo ordine è confermato ma la
   mappa non lo mostra ancora, la fase 3 resta **non fatta con «!»** (nella barra delle fasi il «!» al posto del lucchetto)
   e la fase in corso diventa la **4, «I due binari»**, con i suoi numeri e sopra «! Ordine confermato · in attesa della
   mappa» (`faseInCorso`, la stessa regola per il nuovo e per lo sponsor). **«La prossima cosa»** segue la stessa regola:
   il primo piano o il primo cliente, non più il primo ordine. Con i due binari fatti e solo la mappa che manca, la fase in
   corso è la 3 e lei e «La prossima cosa» dicono **«Manca solo la mappa del primo ordine»** (senza pulsante: non c'è niente
   da fare). La **festa** resta com'è: parte solo quando la mappa mostra il primo ordine.
   **Lo sponsor** in «I tuoi nuovi in partenza» e nella scheda vede la stessa fase e lo stesso «!» (barra ambra, riga «!
   Ordine confermato · in attesa della mappa», «Manca solo la mappa del primo ordine»). Gli ordini del nuovo restano
   privati: la **064** aggiunge `ordini_in_attesa(p_partner)`, che dice solo **quali** nuovi (gli id) hanno un ordine
   confermato, senza cliente, dalla data di iscrizione, che nessuna mappa dal mese di iscrizione mostra ancora; né VP, né
   prodotti, né date. Stesse regole di `partenze()` (i nuovi che ho invitato; per la scheda uno che vedo o che ho invitato);
   chiusa ad anon. Se la funzione non risponde l'app va avanti senza «!» per lo sponsor. Controlli 064 in `tests_rls.sql`.
   Test dell'interfaccia: sezione 87 (fase 4 con il «!», primo piano e primo cliente in «La prossima cosa», solo la mappa
   senza festa, sponsor nella lista e nella scheda, festa quando arriva la mappa; anteprime a 360 px
   `e2e/87-percorso-attesa-light/dark.png`, `87-solo-mappa-*.png`, `87-prossima-solo-mappa-*.png`, `87-sponsor-*.png`);
   sezione 85 aggiornata (l'ordine in attesa non toglie più «La prossima cosa»).
3. **L'avviso allo sponsor quando il nuovo chiude una fase** (migrazione 065): una notifica quando il nuovo chiude la
   **fase 2** (incontro fissato e 30 nomi), la **fase 3** (primo ordine nella mappa) e la **fase 4** (primo piano e primo
   cliente). Ogni fase da sola, in qualunque ordine (scelta di Stefano); **una volta sola per fase**: se è già stata
   annunciata non si ripete, nemmeno a un nuovo sponsor. La ricevono **chi l'ha invitato** e, se lo **sponsor reale** è un
   altro e usa l'app, anche lui (la regola di `partners_avvisi`). Testi senza nomi (titolo «Growup · il tuo gruppo»):
   «Una persona che hai invitato ha fissato il primo incontro con il suo sponsor e scritto 30 nomi nella Lista.» /
   «… ha fatto il primo ordine: è il momento di un complimento.» / «… ha mostrato il primo piano e ha il primo cliente: è
   il momento di un complimento.»; allo sponsor reale «Un nuovo partner del tuo gruppo, sotto di te, …».
   **Lato server**, anche se il nuovo non apre l'app: `avvisa_fasi_partenza(id)` (esce subito se non è un nuovo nel
   percorso non finito, `in_percorso`, come `percorsoAttivo()`), chiamata dai trigger sull'incontro fissato (per riga, con
   la condizione nel trigger), sui nomi della Lista e sulle attività piano/cliente (una volta per istruzione, con le righe
   nuove); per la mappa **una volta sola per import**, alla fine di `importa_mappa` e `salva_mese_passato`
   (`avvisa_primi_ordini`: sono le stesse funzioni della 052 e della 033 con una riga in più; un errore negli avvisi non
   ferma mai l'import). Scrive in `notifiche_eventi` con `public.avvisa`, come gli avvisi di oggi; l'invio è quello di
   sempre (entro 15 minuti, finestra di 2 giorni). Nessuna tabella nuova; un indice su `notifiche_eventi(chiave)`.
   **Il tocco apre la scheda**: un trigger su `notifiche_eventi` mette l'indirizzo `./?partner=<id interno>` (mai nome o
   codice Amway) agli avvisi su una persona, anche ai due che c'erano già («è entrata in Growup», «è ora al suo posto nella
   mappa»). L'app, aprendosi con quell'indirizzo, apre la scheda di quella persona; se non si può (non la vedo, non è
   ancora al suo posto nella mappa, id sconosciuto) apre il Gruppo su «I tuoi nuovi in partenza», senza errori. Con l'app
   già aperta il service worker la ricarica con l'indirizzo (com'era già per `?persona=`).
   **Tempo dell'import** (Postgres 16 locale, mappa di prova da 600 righe con 5 nuovi nel percorso, 10 giri alternati):
   primo import (595 persone nuove) mediana 711 ms prima e 686 ms dopo; secondo import (601 aggiornate) 1117 ms prima e
   1188 ms dopo: differenze dentro le oscillazioni da un giro all'altro. Il controllo alla fine dell'import da solo: meno
   di 1 ms. Controlli 065 in `tests_rls.sql` (fasi 2, 3 e 4, una volta sola, testi senza nomi né codice, indirizzo, nuovo
   sponsor, partenza finita, non nuovo, funzioni chiuse ai telefoni, nessun avviso per riga dalla mappa). Test
   dell'interfaccia: sezione 88 (tocco con app chiusa, con app aperta, persona in attesa, persona non visibile).
4. **L'etichetta della qualifica** (database non toccato): dove si dichiara la qualifica (`campiQualifica`: ingresso con
   l'invito e «Il mio punto di partenza») l'etichetta è **«La tua qualifica attuale»** e sotto una riga piccola:
   «Percentuale: del mese scorso. Da Platino in su: dell'ultimo anno fiscale (settembre–agosto).»
   La proposta iniziale («Il livello più alto che hai raggiunto») cambiava il significato del campo: Stefano ha scelto che
   il **significato resti «oggi»**, come deciso il 22 ottobre (l'app usa il valore come punto di partenza di oggi). A 360
   px l'etichetta sta su una riga e la riga piccola (12 px) su due, con «(settembre–agosto)» intero (scelta di Stefano:
   la frase ridotta, perché quella lunga andava su tre righe). Il resto del campo non cambia. Test dell'interfaccia: sezione 89 (anteprima
   `e2e/89-qualifica-light.png` e `-dark.png`), sezione dell'ingresso aggiornata.
5. Service worker **v120**, questo STATO.md.
**Migrazioni 064 e 065 applicate su Supabase da Claude il 13 novembre**, prima di unire le PR. Prima di applicare la 065
si è controllato che `importa_mappa` e `salva_mese_passato` sul progetto fossero le stesse del repository (stesso codice:
sul progetto mancano solo i commenti); dopo, impronte del codice, permessi (le funzioni interne non si chiamano dal
telefono) e trigger attivi uguali al repository. Gli avvisi di sicurezza di Supabase: niente di nuovo (solo il solito
«eseguibile da authenticated» per le funzioni che l'app chiama, `ordini_in_attesa`, `importa_mappa`, `salva_mese_passato`,
che controllano dentro chi le chiama).

## «La prossima cosa» dal percorso: sempre quello che manca (13 novembre 2026, app v119, database non toccato)

Idea proposta da Claude, scelta di Stefano. Per chi è nel percorso di partenza (anche oltre i 30 giorni, finché non lo
finisce) il riquadro «La prossima cosa» in Io mostra **sempre quello che manca nella fase in corso** (`prossimaPercorso`),
con i dati del percorso e senza dire come farlo. Prima c'era solo «Fissa l'incontro con il tuo sponsor»; dopo, il riquadro
spariva se non c'era una persona della Lista da sentire oggi.
- Fase 2, incontro senza data: «Fissa l'incontro con il tuo sponsor» (come prima).
- Fase 2, incontro fissato: «Scrivi i prossimi nomi nella Lista · 12 di 30 nomi · entro sabato 14» → «Lista ›».
- Fase 3: «Il tuo primo ordine · 0 di 50 VP · restano 27 giorni» (oltre: «oltre i 30 giorni») → «Ordini ›».
  Ordine confermato in attesa della mappa: niente dal percorso (non c'è niente da fare).
- Fase 4: «Il tuo primo piano» («mancano il primo piano e il primo cliente» / «manca solo il primo piano») → «+ Piano»;
  con il piano fatto «Il tuo primo cliente · manca solo il primo cliente» → «Clienti ›».
Le persone della Lista da sentire oggi restano sotto, come prima. Avviati e chi ha finito il percorso: niente cambia.
All'upline nessun dato nuovo. Service worker v119. Test dell'interfaccia: 1262 controlli superati (sezione 85: tutte le
fasi con il pulsante, ordine in attesa della mappa, avviato; anteprima `e2e/85-prossima-nomi-light.png` e `-dark.png`,
`85-prossima-ordine-light.png`).

## Versione semplificata per chi inizia (12 novembre 2026, app v118, database non toccato)

Quattro PR in fila, da unire in ordine (una per punto); la versione del service worker sale una volta sola, nell'ultima.
Scelte di Stefano. **Si nasconde e basta**: niente lucchetti, nessun dato cancellato o cambiato, nessuna modifica al database.
**La regola, in una sola funzione** (`versioneSemplice()`, usata da tutte le pagine): è attiva quando il percorso di partenza
è attivo (`percorsoAttivo()`), **non sono passati 30 giorni dal primo ingresso** (`privacy_accettata_il`, altrimenti
`creato_il`: giorni 0-29, `GIORNI_SEMPLICE`) e l'interruttore «Mostra tutta l'app» è spento. Gli **admin** vedono sempre
tutto; gli **avviati** non sono mai in percorso, quindi non cambiano; chi non è in partenza non vede nessuna differenza.
Dopo i 30 giorni l'app si apre tutta anche se il percorso non è finito: il riquadro del percorso resta in cima a Io come
prima, finché non è completato. Una pagina nascosta a cui si arriva lo stesso (un collegamento, la pagina ricaricata) si
apre comunque.
1. **Io**: restano il riquadro del percorso di partenza, «La prossima cosa», la lista di oggi / «Da fare oggi» e la serie
   (e, come prima, «Il mio mese» e il Diario di oggi). Si nascondono la **linguetta Verifica** (con la Guida e la tabella
   Stabilità: se ci si arriva lo stesso, le linguette tornano per uscirne), lo **Storico** in «Il mio mese» e il
   **promemoria dell'import** della mappa. Test dell'interfaccia: 1179 controlli superati (sezione 84: nuovo con «Inizio»,
   nuovo con un partner sotto, nuovo dopo 30 giorni con il percorso in cima, partenza completata, avviato, admin;
   anteprima di Io a 360 px, `e2e/84-io-semplice-light.png` e `-dark.png`).
2. **Obiettivo**: restano la card del suo obiettivo, una **riga compatta con la tappa che vale la cifra** (tappa e cifra,
   con la nota «Cifre indicative» come prima) e il riquadro **«La prossima tappa»** (la tappa a cui sta lavorando, con i
   requisiti ✓/○, `vProssimaTappa`). Il **percorso fino a Diamante** (`vPercorsoDiamante`, lo stesso di prima) e **«Come
   arrivarci»** stanno dietro **«Vedi tutto il percorso»** (si apre e si richiude sulla stessa pagina, `percorso-tutto`).
   Prossima qualifica e report da importare non riguardano chi inizia: non si vedono. **Persone non cambia**: Lista,
   Clienti e Target come per tutti. Test dell'interfaccia: 1197 controlli superati (sezione 84; anteprima
   `e2e/84-obiettivo-semplice-light.png` e `-dark.png`).
3. **Gruppo**: restano **«Invita»** (con i suoi inviti e le immagini, come prima) e la frase **«Qui vedrai le persone che
   inviterai.»** (`vGruppoSemplice`); non si vedono struttura, preferiti, in attesa, nuovi in partenza, storico del gruppo
   e, sotto il titolo, «N persone · VP: mappa…». Con **almeno un partner sotto** il Gruppo si vede intero
   (`haPartnerSotto`, scelta di Stefano: un partner sotto di lui nella mappa, un invitato entrato nell'app ma in attesa
   della mappa, oppure un suo nuovo in partenza). Test dell'interfaccia: 1209 controlli superati (sezione 84: anche nuovo
   con un partner nella mappa e con un invitato in attesa; anteprima `e2e/84-gruppo-semplice-light.png` e `-dark.png`).
4. **Profilo e uscita**:
   - Nel Profilo, sotto i dati, il riquadro «Per chi inizia» con l'interruttore **«Mostra tutta l'app»** (`vTuttaAppProfilo`,
     azione `tutta-app`): una **preferenza di questo telefono** (`growup-team.tutta-app.<id>`, letta e scritta con try/catch;
     nessuna colonna nuova). Compare **solo** nei primi 30 giorni del percorso e solo a chi all'ingresso ha dichiarato
     **almeno il 3%** (una percentuale, oppure una qualifica: anche Path to Bronze, scelta di Stefano; `puoMostrareTutto`).
     Chi ha scelto «Inizio» non lo vede e per lui una preferenza rimasta sul telefono non conta. Acceso: tutta l'app
     (il percorso resta in cima a Io); spento: di nuovo la versione semplificata.
   - **Festa** della partenza completata: se era nella versione semplificata dice anche **«Ora hai tutta l'app.»**.
   - **Finiti i 30 giorni** con il percorso non finito, una volta sola su questo telefono (`growup-team.tutta-app-avviso.<id>`),
     il messaggio in basso **«Da oggi vedi tutta l'app.»** per 6 secondi (`avvisoTuttaApp`, all'apertura dell'app);
     non a chi aveva già acceso l'interruttore.
   - Una pagina nascosta raggiunta lo stesso (es. dalla Verifica al Profilo, interruttore spento, Indietro) si apre comunque.
   All'upline nessun dato nuovo (vede già la fase del percorso). Service worker v118. Test dell'interfaccia: 1249 controlli
   superati (sezione 84: nuovo con «Inizio» senza interruttore, nuovo con il 3% con l'interruttore acceso e spento, anche
   ricaricando, nuovo con Path to Bronze, nuovo dopo 30 giorni con il percorso non finito e l'avviso una volta sola,
   partenza completata, avviato, admin, niente nel database; sezione 61: la festa con «Ora hai tutta l'app.»; anteprima
   `e2e/84-profilo-semplice-light.png` e `-dark.png`). `test/db.sh` non serve (database non toccato).
   Da sapere: interruttore e avviso valgono per telefono; su un telefono nuovo l'interruttore riparte spento.

## Avviati: meno cose all'inizio e il Seguimi acceso (12 novembre 2026, app v117, database non toccato)

Tre PR in fila, da unire in ordine; la versione del service worker sale una volta sola, nell'ultima. Solo per gli **avviati**
(iscritti da più di 30 giorni, `avviato()`): il **percorso di partenza dei nuovi non cambia**.
1. **Tolto «Il punto con la tua upline»** (scelta di Stefano): non c'è più in «Per iniziare» (`perIniziare`: restano il
   perché e, se ha un gruppo, «Importa la tua mappa»), in «La prossima cosa» (tolto `puntoDaFare`) e nella vista dello
   sponsor («I tuoi nuovi in partenza» e la scheda: «Per iniziare N di M» con il perché e la mappa, `partenzaDi`).
   Un avviato senza gruppo, con il perché scritto, non ha più «Per iniziare» e non compare tra i nuovi in partenza.
   Resta com'è «Il primo incontro con il tuo sponsor» della fase 2 del nuovo (il foglio è ora solo suo, `vSheetIncontro`).
   Tolti il foglio del punto, le azioni `punto-fissa` e `punto-fatto`, il modulo `punto`, `testoPunto` e `conUpline`
   (nessun altro li usava). **Database non toccato**: le colonne `punto_upline` e `punto_upline_fatto` restano, con i
   dati già salvati (`partenze()` li restituisce ancora, l'app non li mostra). Test dell'interfaccia: 1125 controlli
   superati (sezioni 60, 62 e 81: avviato senza gruppo, avviato con gruppo, vista dello sponsor, punto salvato prima
   che non si vede e resta nel database; il primo incontro del nuovo come prima).
2. **Tolto «Scrivi 30 nomi nella tua Lista» dai Primi passi** (scelta di Stefano): restano il link personale, «Installa
   l'app», l'obiettivo e (con un gruppo) il primo import. Con il resto fatto, il riquadro sparisce anche con meno di 30
   nomi. Restano come prima i 30 nomi della fase 2 del percorso dei nuovi (`NOMI_PARTENZA`, «Lista 12 / 30») e la
   tessera «Nomi nuovi questa settimana» nel cruscotto degli avviati. I Primi passi non li vede chi segue il percorso;
   la voce sparisce anche per chi l'ha già finito (che i 30 nomi li ha scritti nella fase 2). Test dell'interfaccia:
   1126 controlli superati (sezione 46: niente voce dei 30 nomi, sparisce con tutto fatto e 0 nomi, la × con un avviato
   che ha un gruppo; sezione 13: dopo l'installazione i Primi passi sono tutti fatti e spariscono).
3. **Seguimi acceso da solo per gli avviati al primo ingresso** (scelta di Stefano): subito dopo «Da dove parti?», se è
   avviato, è al **primo ingresso** (privacy accettata negli ultimi 7 giorni, lo stesso criterio di «Passo 2 di 2»:
   `primoIngresso`) e **non ha mai avuto una riga in «seguimi»** (letta dal database in quel momento; se la lettura non
   riesce non si accende niente), l'app accende il Seguimi con «condividi» spento (`seguimiAlPrimoIngresso`) e mostra
   per 6 secondi «Ogni mattina trovi le azioni del giorno in «Il mio giorno». Lo togli dal Profilo.» al posto di
   «Obiettivo salvato» (`toast` ha ora la durata facoltativa). Chi l'ha spento resta spento; chi è nell'app da tempo e
   scrive il perché solo ora non è al primo ingresso; i nuovi come prima (il Seguimi si accende alla festa della
   partenza). Nessuna regola nuova: la riga la scrive il partner sulla propria riga, come dall'interruttore del Profilo.
   Da sapere: per un avviato appena entrato, con la Lista vuota, «Da fare oggi» propone la formazione e la chiamata con
   lo sponsor della settimana (le abitudini del Seguimi, come prima). Test dell'interfaccia: 1146 controlli superati
   (sezione 83: avviato senza gruppo, avviato con gruppo, avviato che l'aveva spento, nuovo nel percorso, avviato
   nell'app da tempo; Io a 360 px in chiaro e scuro, screenshot `e2e/83-io-avviato-light.png` e `-dark.png`; sezione 7:
   la radice di prova, senza data di iscrizione, trova il Seguimi acceso). Service worker v117.

## Da quanto è nella Lista: data e giorni (11 novembre 2026, sera, app v116, database non toccato) — dall'11 dicembre 2026 al suo posto c'è «Prossima azione» (v189)

Scelte di Stefano. Per chi è ancora **«In lista»** (fase `lista`, nessun esito) si vede da quando è stato scritto nella
Lista, con la data e i giorni (`inListaDa`, dal giorno di `creato_il` in ora italiana; tra numero e «giorni» uno spazio
che non va a capo):
- **Lista** (Persone → Lista), sotto il nome: «In lista dal 5 ottobre (37 giorni)»; scritto oggi «In lista da oggi»,
  ieri «(1 giorno)».
- **«Da fare oggi»** (Seguimi), righe Contatto: **solo l'azione** che il partner deve fare, «Da contattare», senza data né
  giorni in lista (scelta di Stefano: quelli stanno nella Lista).
- **In agenda** (data fissata con il calendario a destra del nome): solo l'appuntamento, l'azione da fare. Nella Lista
  come prima («In lista · Domani · 12 novembre · telefono · contatto»), in «Da fare oggi» «Domani · 12 novembre ·
  telefono · contatto» (scelta di Stefano: righe troppo lunghe).
- Non cambia per chi ha già fatto un passo (Contattato, Invitato…: resta «fermo da N giorni», che conta dall'ultimo passo)
  né per i Clienti.
Test dell'interfaccia: 1121 controlli superati (sezione 82: data e giorni nella Lista, in «Da fare oggi» solo «Da contattare», da oggi, 1 giorno,
in agenda solo l'appuntamento, chi è già contattato senza giorni in lista; screenshot `e2e/82-lista-light.png` e `-dark.png`).
Service worker v116.

## «Da fare oggi»: tolto «come la conosci» dal motivo del contatto (11 novembre 2026, sera, app v115, database non toccato)

Scelta di Stefano dopo la v114: nelle azioni di «Da fare oggi» il motivo del contatto è solo «Da contattare · in lista dal
[data]», senza «· lo conoscevi già» / «incontrato di recente» / «dai social». «Come lo conosci?» resta dov'era (modulo
del nome, scheda della persona, conteggio del cruscotto). Follow-up e cliente come nella v114. Test dell'interfaccia: 1114 controlli superati (sezione 82
aggiornata).
Service worker v115.

## «Da fare oggi»: il motivo sotto il nome (11 novembre 2026, sera, app v114, database non toccato)

Io → «Da fare oggi» (`vOggiPerTe`, solo con il Seguimi attivo): sotto il nome di ogni azione con una persona, in piccolo,
il **motivo**, come già in «Anche da sentire» (`motivoAzione`, classe `.motivo-oggi`):
- **Contatto**: «Da contattare · in lista dal [data]» (giorno di `creato_il`, ora italiana) e, se c'è «Come lo conosci?»
  (`fonte`), le stesse parole del cruscotto: «· lo conoscevi già», «· incontrato di recente», «· dai social».
  Chi non è più «In lista» (già contattato o chiuso): solo il nome.
- **Follow-up**: lo stesso testo della lista di oggi (`motivoVoce`): «In ritardo dal [data] · [prossimo passo]», oppure la
  data con il prossimo passo; se è in agenda, il suo «per cosa» (`testoProssima`). Senza data o chiuso: solo il nome.
- **Cliente**: lo stesso motivo di «clienti da sentire» (`clientiDaSentire`: compleanno, come si è trovato, riordino atteso,
  doveva riordinare). Se non è più da sentire: solo il nome.
Il motivo si calcola **quando si disegna la riga**: nelle azioni salvate (`seguimi_giorni.azioni`) resta solo tipo e id,
quindi se nel frattempo è cambiato (data spostata, passo segnato) si vede quello di adesso. Nessun cambio al database e alle
azioni salvate; all'upline nessun dato in più (vede solo i numeri, come prima). Il nome resta il pulsante che apre la
scheda; il motivo sta fuori dal pulsante. A 360 px il motivo va a capo dentro la card e la spunta resta ferma.
Test dell'interfaccia: 1116 controlli superati (sezione 82: i tre motivi, motivo cambiato, solo il nome senza motivo,
niente motivo nel database, a 360 px chiaro e scuro dentro la card con la spunta al suo posto; screenshot
`e2e/82-motivi-light.png` e `-dark.png`). `test/db.sh` non serve (database non toccato). Service worker v114.

## Niente più clienti, piani e contatti «senza nome» (11 novembre 2026, app v113, database non toccato)

Quattro PR in fila, da unire in ordine; la versione del service worker sale una volta sola, nell'ultima.
Decisione di Stefano: nell'app non si registrano più clienti, piani o contatti senza una persona. Un cliente si registra
solo da **Persone → Clienti** (`cliente-nuovo`) o chiudendo una persona della Lista come Cliente (il passo `chiusura`
con esito `cliente` lo conta il database, `passi_prima`); piani e contatti sempre con una persona.
1. **Io → «Il mio mese»**: tolto «+ Cliente»; «Nuovi clienti nel mese» è solo una riga con il numero (`clientiMese`, come prima).
2. **«+ Piano»** («Un piano: con chi?»): tolto «Senza nome: conta solo il piano». Si sceglie una persona della lista o si
   scrive il nome (vuoto: «Scrivi il nome, oppure scegli una persona qui sopra.»).
3. **«+ Contatto»**: tolto «Senza nome: conta solo il contatto». Si sceglie una persona dai suggerimenti o si scrive il
   nome. Tolta l'azione `senza-nome`, che non usava più nessuno.
4. **Percorso delle tappe**: tolto «+ Cliente» accanto a «I tuoi primi N clienti» (e il campo `cliente` del requisito);
   il requisito resta con il suo conteggio. Service worker v113, questo STATO.md.
Restano come prima: «+ Contatto», «+ Piano», «+ Cliente» nella scheda del partner senza app (griglia «I suoi numeri»:
lo sponsor scrive i numeri al posto di chi non usa l'app; azioni `contatto`, `piano`, `cliente` → `registra`).
Le attività già registrate senza nome restano nello storico e continuano a contare (nessun dato cancellato o cambiato).
Nessun testo «?» citava questi pulsanti. Test dell'interfaccia: 1096 controlli superati (Il mio mese con il numero dei
clienti registrati da Clienti, + Piano e + Contatto senza «Senza nome» e senza nome vuoto, requisito del percorso senza
pulsante); `test/db.sh` non serve (database non toccato).

## I VP solo dalla mappa Amway e più bozze d'ordine (10 novembre 2026, notte: migrazione 063, app v112)

Sei PR in fila (196-201), da unire in ordine. **Migrazione 063 applicata su Supabase da Claude il 10 novembre** (colonne,
indice tolto, regole, permessi delle funzioni e dati controllati: bozze, ordini e rettifiche vecchi, mappe e totali intatti).
Decisione di Stefano: i VP dell'app (personali, di gruppo, linee, percentuale; per me e per tutti, anche per chi non ha
l'app) sono **solo quelli ufficiali delle mappe Amway importate**. Nessun ordine, bozza o correzione scritta a mano cambia
più i VP. Restano le bozze d'ordine (anche più di una), che non toccano i VP; una bozza confermata va nello storico.
1. **Solo mappa (063)**: `calcola_mese`, `riepilogo_mese`, `chiudi_mese` leggono solo `numeri_mese` (la mappa che vale
   per ogni persona e mese, regole della 051: anche se l'ha importata un upline o l'admin). Senza la mappa del mese:
   **null**, «nessuna mappa di [mese]», mai uno zero. Si congelano solo i numeri di chi ha la mappa; lo Storico (mio e del
   gruppo) viene dalle mappe dei mesi passati, i totali congelati restano nel database ma non si mostrano. La regola sulle
   attività **rifiuta** nuovi `ordine` e `rettifica` (quelli vecchi restano e si vedono nel diario, ma non contano).
   `partenze.vp_dal_ingresso` = VPP della prima mappa (dal mese di iscrizione) che ne mostra (prima sommava gli ordini,
   anche quelli che la RLS nasconde allo sponsor). La notifica «mancano X VP» la calcola il database dalla mappa e
   l'obiettivo del mese, con la data: «(mappa dell'8 novembre)»; senza mappa non parte. App: VP, percorso, requisiti,
   Come arrivarci, Seguimi, traguardi, Gruppo, scheda, confronto, preferiti ed etichette solo dalla mappa; accanto ai VP
   «mappa del 3 novembre» (`testoMappa`, `delGiorno`: «dell'8», «dell'11», «del 1°»). In cima al Gruppo **una sola data**
   (la mia mappa del mese, cioè la più recente importata da me o da sopra). Test 063 in `tests_rls.sql`.
2. **Niente VP a mano**: tolti Ordine veloce, «Aggiorna il totale del mese» (anche nella scheda del partner senza app, con
   il suo «+ Ordine»: restano + Contatto, + Piano, + Cliente). Foglio «+ Ordine»: Le mie bozze · I miei ordini · Ordini
   dal sito Amway; il pulsante in basso resta «+ Ordine» con sotto i VP della mappa.
3. **Più bozze** (063: tolto `ordini_personali_una_bozza`; `nome` max 60, `persona_id` solo persone mie con RLS,
   `ordine_cliente_id`): elenco con nome, cliente, VP e prezzo; «+ Nuova bozza»; nella bozza «Con questa bozza
   arriveresti a X VP» (mappa + bozza, «stima: non conta finché non arriva la mappa»), con l'obiettivo «ti mancherebbero
   Y VP» o «obiettivo del mese raggiunto ✓». «Conferma ordine»: nello storico con la data, senza VP, **nessun limite di
   mese chiuso** (scelta di Stefano: le mappe passate non cambiano); con un cliente l'ordine entra anche nella sua scheda
   (riordino come gli altri ordini dei clienti); conta per la serie. «Rifai» = bozza nuova con gli stessi prodotti; «×»
   nello storico toglie anche l'ordine dalla scheda del cliente (scelta di Stefano).
4. **Il primo ordine** (percorso di partenza): fatto quando una mappa (dal mese di iscrizione) mostra il primo ordine;
   scelta di Stefano: anche sotto i 50 VP è fatto, con «sotto i 50: iscrizione a pagamento», e da lì sparisce il conto dei
   30 giorni (percorso, cruscotto, «Nuovo · ordine ✓» dello sponsor). Bozza confermata non ancora nella mappa: «Ordine
   confermato · in attesa della mappa» con «!», non spuntato. La tappa «Primo ordine» del cruscotto resta a 50 VP in un mese.
5. **Testi e «?»**: «?» dei VP (anello, Il mio mese, Ordini, Le mie bozze) con il testo di Stefano; aiuti senza numeri
   scritti a mano.
6. Service worker v112, questo STATO.md. Controllo /security-review fatto: nessun problema (calcola_mese e chiudi_mese
   restano chiuse ai telefoni; bozze: nome e cliente solo con permessi di colonna e `persona_mia`, il cliente solo tra le
   mie persone, `ordine_cliente_id` lo scrive solo `conferma_ordine`, che rifà il controllo e passa dal trigger
   `ordini_prima`; testi nuovi sempre con `esc()`).
Da sapere: dal giorno 1 al primo import del mese tutti vedono «nessuna mappa di [mese]»; più spesso i Platino importano,
più i numeri restano freschi. Test: `test/db.sh` superati; test dell'interfaccia 1088 controlli (i VP arrivano da mappe di
prova: `mappa()` e `mappaIn()` in `test/e2e/head.mjs`).

## Indietro su un foglio compilato: non esce più dall'app (10 novembre 2026, sera, app v111, database non toccato)

Dalla prova di Stefano su Android (v110): «+ Nome», scritto un nome, Indietro → «Uscire senza salvare?» → Annulla →
di nuovo Indietro: **l'app si chiudeva** senza chiedere. Causa: Chrome su Android salta con Indietro le voci della
cronologia aggiunte senza un tocco della persona (e la schermata da cui sono state aggiunte); la finestra di sistema
(`confirm`) non conta come tocco sulla pagina, quindi la voce rimessa dopo «Annulla» veniva saltata insieme alla Lista.
I test automatici non lo vedono (succede solo con il vero tasto Indietro del telefono). Ora:
- una voce si aggiunge **solo subito dopo un tocco o un tasto** (`conTocco`, `navigator.userActivation`); se non c'è,
  aspetta il prossimo tocco (`storiaInAttesa`);
- un foglio compilato ha una **voce di guardia** in più (`livelloVoluto`), aggiunta mentre si scrive: il primo Indietro
  toglie la guardia e chiede, il foglio ha ancora la sua voce;
- «Uscire senza salvare?» è una **finestra dell'app** (`chiediUscita`, Annulla / Esci): «Annulla» è un tocco vero e
  rimette la guardia, così l'Indietro dopo chiede di nuovo; un altro Indietro con la domanda aperta chiude il foglio
  senza salvare ma **resta nell'app**.
Test: sezione 78 aggiornata (anche: nessuna voce aggiunta senza tocco).

## Ritocchi di usabilità: Indietro, doppioni, linguette, testi (10 novembre 2026, app v110, database non toccato)

Cinque PR in fila (190-194), da unire in ordine; la versione del service worker sale una volta sola, nell'ultima.
1. **Tasto e gesto Indietro** (Android, Safari su iPhone): ogni foglio e ogni sotto-pagina (scheda di persona, cliente,
   invito Target, partner; Profilo; Analisi; Obiettivo aperto da Io) ha una voce nella cronologia (`history.pushState`).
   Il numero di voci si ricava dallo stato (`livelloDi`, `livelloApp`) e dopo ogni `render()` la cronologia si allinea
   (`allineaStoria`): un foglio o una scheda che si apre aggiunge la voce, un pulsante dell'app che chiude o torna indietro
   la toglie (`history.go`). Il `popstate` chiude il foglio o torna alla schermata di prima (`indietroPagina`, come lo
   scorrimento verso destra). Foglio con campi compilati (le ricerche no): «Uscire senza salvare?». Dalle schede
   principali Indietro fa come prima. La riga dell'obiettivo nel cruscotto di Io è `obiettivo-da-io` (sotto-pagina);
   `st.sotto` dice da che livello si è aperto Profilo, Analisi o Obiettivo. Lo scorrimento con il dito non parte dal bordo
   sinistro quando c'è una voce (è il gesto del telefono). Pagina ricaricata con un foglio aperto: la voce torna la base.
   `#chiave=`, `#invito=`, `?condivisi=1` non toccati. Test: sezione 78.
2. **«+ Contatto»**: mentre si scrive il nome, fino a 5 nomi della Lista e dei Clienti (`personeContatto`: ogni parola
   scritta, senza accenti, deve stare nel nome) con la fase in breve («· in lista», «· in corso», «· cliente»…); toccandone
   uno il contatto si segna su quella persona (`contatto-su`, `contattoSu`). Senza scelta come prima (nome identico →
   persona esistente). Tolta la frase «Se è già nella lista, scrivi il nome uguale…». **«+ Nome»** (Lista, Clienti,
   Rubrica): avviso ambra anche per il nome identico (`stessoNome`, `chiaveNome`: senza accenti, maiuscole e spazi doppi),
   un solo avviso se coincidono nome e telefono; gli omonimi si salvano lo stesso (secondo «Salva»). Test: sezione 79.
3. **Persone**: linguette Lista | Clienti | Target; si apre sempre la Lista. Test: sezione 80.
4. **Testi**: «Passo 2 di 2» sopra «Da dove parti?» per chi ha accettato la privacy negli ultimi 7 giorni. Percorso di
   partenza: «Primo incontro con il tuo sponsor» si spunta solo da quel giorno («fatto 10 novembre»); nel futuro
   «fissato per …» e «Cambia». Lo sblocco della fase non cambia (data fissata + 30 nomi). Scelte di Stefano: il punto con
   l'upline cambia solo nei testi (la ✓ resta «L'ho già fatto»; data passata senza conferma: «era fissato per il …»,
   `testoPunto`), «Partenza con te» vista dallo sponsor solo nel testo («Incontro fissato per …» / «Incontro fatto …»).
   Test: sezione 81 (e 61 aggiornata).
5. Service worker v110. Controllo /security-review fatto: nessun problema (testi nuovi sempre con `esc()`, nella
   cronologia solo un numero, niente dati nuovi sul telefono).
Da provare dal telefono (Android: app installata e Chrome; iPhone: Safari e app sulla Home): vedi la PR 194.

## Rubrica su Android 17: «Condividi → Growup» (9 novembre 2026, sera, app v109, database non toccato)

La riga di diagnosi (v108) ha mostrato la causa: sul telefono di Stefano (Samsung, One UI 9.0, **Android 17**), sia
dall'app sulla Home sia da una scheda di Chrome, `navigator.contacts.select` risponde **0 contatti dopo 0,6 secondi**,
appena si apre la nuova rubrica di sistema di Android 17 e prima della scelta. È Chrome, non Growup: da una pagina web
non si aggira. Decisione di Stefano: il pulsante «Rubrica» resta e, quando non funziona, spiega l'altra strada.
- **Riquadro**: se la rubrica risponde vuota in meno di 2 secondi (`RUBRICA_SUBITO_MS`), sotto il pulsante il riquadro
  ambra «Su questo telefono la rubrica non passa i contatti a Growup» con «apri l'app Contatti, spunta uno o più nomi,
  tocca Condividi e scegli Growup». Se la risposta vuota arriva dopo (chi annulla), solo l'avviso di prima.
- **Condividi → Growup** (`share_target` nel manifest, POST `./condividi`): il service worker legge il file vCard
  (2.1 con quoted-printable, 3.0, 4.0) e tiene **solo nome e numeri** (`contattiDaVcard`; niente email, indirizzi, foto,
  note), li mette nella cache `growup-condivisi` e apre `./?condivisi=1`. L'app (`prendiCondivisi`, da `vaiHome`) li legge,
  li cancella subito e apre «Nomi dalla rubrica» (o il modulo già compilato, se è uno solo). Massimo 50.
  «Growup» compare nel menu Condividi quando il telefono ha aggiornato l'app installata (Chrome lo fa da solo, entro un
  giorno circa; altrimenti si rimette l'icona sulla Home, **dopo aver salvato il link personale**).
- Tolta la riga di diagnosi. Test: sezioni 76 (riquadro) e 77 (manifest, lettore vCard, apertura dell'elenco).
- Da fare: segnalare il difetto a Chrome (issues.chromium.org) con i dati della diagnosi, senza nomi né numeri.

## Rubrica: la riga di diagnosi (9 novembre 2026, sera, app v108, database non toccato, TEMPORANEA)

Con la v107 sul telefono di Stefano stessa cosa: modulo vuoto e nessun avviso. Per capire dove si ferma, sotto il pulsante
«Rubrica» una riga grigia con la versione e i passaggi dell'ultimo tentativo con i secondi: clic, rubrica chiesta,
nascosta/visibile, pagehide/pageshow, congelata/ripresa, risposta (quanti contatti), nome sì/no e quanti numeri. Mai nomi
o numeri. Si azzera aprendo o chiudendo il modulo. Da togliere quando la Rubrica funziona (`passoRubrica`, `.rubrica-passi`).
Prova chiesta a Stefano: dall'app sulla Home e da una scheda di Chrome, con lo screenshot della riga. Test: sezione 76.

## Rubrica: il contatto nello stato e gli avvisi (9 novembre 2026, sera, app v107, database non toccato)

Dalla registrazione di Stefano (Android, app sulla Home, v106): rubrica di sistema → «Fine» → «Condividi contatti» di
Chrome con nome e numero → «Fine» → si torna al modulo, che resta vuoto, senza avvisi e senza ricaricare la pagina.
Causa non riprodotta (nessun problema noto di Chrome). Due cambi:
- il contatto scelto sta nello **stato** (`st.rubricaUno`: nome, numeri, numero scelto) e il modulo lo mostra nei suoi
  valori, quindi resta anche se l'app ridisegna; i campi si scrivono anche direttamente (il nome della rubrica prende il
  posto di quello scritto prima). «Quale numero?» viene dallo stato. Nome e numeri si leggono anche se arrivano come
  testo e non come elenco;
- se non entra niente l'app lo **dice** (solo quanti, mai nomi o numeri): «Dalla rubrica non è arrivato nessun contatto»,
  «Il contatto è arrivato senza nome e senza numero», «La rubrica non ha risposto (tipo di errore)», «La rubrica non ha
  ancora risposto: riprova» (4 secondi dopo il ritorno all'app), «Il modulo si è chiuso: riapri «+ Nome» e riprova».
Al prossimo tentativo l'avviso dice dove si ferma. Test: sezione 76.

## Rubrica: più contatti insieme (9 novembre 2026, sera, app v106, database non toccato)

Migrazione 062 applicata su Supabase da Claude il 9 novembre (colonna, permessi e policy controllati).
Dal telefono di Stefano (Android, app sulla Home) la Rubrica «non inseriva» il contatto: scelto il contatto si vedeva una
schermata bianca con il nome (la scheda del contatto nella rubrica di Android, non Growup). Decisione di Stefano: si
possono scegliere **più contatti**. Ora `navigator.contacts.select(["name", "tel"], { multiple:true })`:
- **un contatto**: come prima, nome e numero nel modulo (cercato di nuovo nella pagina al ritorno dalla rubrica, così
  funziona anche se intanto l'app ha ridisegnato il modulo);
- **più contatti** (al massimo 50): il foglio diventa «Nomi dalla rubrica» / «Nuovi clienti dalla rubrica», un elenco con
  la spunta, nome e numero modificabili, i numeri alternativi da toccare e i doppioni con la barra ambra («È già nella
  tua lista: …», spuntati: si tolgono a mano). «Come li conosci?», «Dettaglio» e cerchie valgono per tutti.
  «Aggiungi N nomi» li salva insieme (`salvaRubricaMolti`); i nuovi clienti entrano chiusi come Cliente.
Test: sezione 75 (e 71 aggiornata). Da riprovare sul telefono di Stefano.

## Il modulo di un nome: Social, «Come lo conosci?», Rubrica, Incolla, doppioni (9 novembre 2026: migrazione 062, app v105)

Otto PR in fila (178-185), da unire in ordine; **prima la migrazione 062 su Supabase**. Riguardano il modulo «Un nome
nella tua lista» / «Un nuovo cliente» (`vSheetPersone`, foglio `persona-nuova`) e «Modifica i dati».
Regola generale: tutti i campi restano scrivibili a mano; Rubrica e Incolla compilano soltanto i campi, e quello che si
scrive a mano non viene mai trasformato.
1. **Social (062)**: colonna `persone.social` (facoltativa, max 80), `grant insert/update (social)`. Nessuna policy nuova
   (`persone_mie`: solo chi ha scritto la persona). Il social non è in `copia_dati`, `numeri_persone` né in altre funzioni;
   controlli 062 in `tests_rls.sql` (l'upline, anche admin, non legge né contatto né social). I valori già in «contatto»
   restano dove sono: il 9 novembre su 17 contatti salvati nessuno conteneva lettere o @.
2. **Telefono e Social**: «Telefono (facoltativo)» (`type=tel`, `autocomplete=tel`) e sotto «Social (facoltativo)»
   («es. @nome su Instagram»). Il social si vede nella scheda della persona e del cliente.
3. **«Come lo conosci?»** al posto di «Come lo conosci» + «Fonte»: chip a scelta singola facoltativa **Lo conoscevo ·
   Di recente · Dai social** (testi accorciati da Stefano perché stiano su una riga a 360 px; valori `conoscenza`,
   `dal_vivo`, `social` come prima) e sotto «Dettaglio (facoltativo)» (colonna `origine`). Per tutti (non più solo gli
   avviati) e per i nuovi clienti. «Dai social» porta il cursore al campo Social. Nel cruscotto (solo avviati) i nomi
   nuovi della settimana: «lo conoscevi già», «incontrati di recente» (uno: «incontrato di recente»), «dai social».
4. **Rubrica** (Contact Picker API, oggi Chrome su Android; dove non c'è non compare): pulsante a contorno in cima al
   modulo, solo per un nome nuovo (non in modifica né nel «+ Contatto» rapido). Chiede solo nome e telefono di un
   contatto; con più numeri «Quale numero?». Pulizia del numero (`numeroPulito`): via spazi, trattini, parentesi, punti
   e barre; 00 → +; +39 se manca il prefisso.
5. **Incolla** accanto al Telefono (pensato per iPhone), solo per un nome nuovo e solo se il browser legge gli appunti:
   li legge solo al tocco, prende il primo numero dal testo (le date no), altrimenti «Negli appunti non c'è un numero».
6. **Doppioni**: stesso numero già in `st.persone` (solo cifre, senza +39/0039; un prefisso estero resta diverso) →
   avviso ambra «È già nella tua lista: [nome]» con «Apri la sua scheda». Dopo Rubrica e Incolla, uscendo dal campo e
   al salvataggio (il primo «Salva» mostra l'avviso, il secondo salva). In modifica solo se il numero è cambiato.
7. **Nome**: `autocomplete="name"` al posto di `off`; il «+ Contatto» rapido trova ancora il nome uguale.
8. **Privacy e sicurezza**: dalla rubrica solo nome e telefono, il testo degli appunti non si tiene, nessun numero o
   social in console o log (lo stato dei doppioni resta in memoria). Controllo /security-review fatto.
Test: sezioni 69-74 (interfaccia) e 062 (database). Da provare dal telefono: Rubrica su Android, Incolla su iPhone.

## La versione di prova (4 novembre 2026, notte, app v103, database non toccato)

Aggiornata il 13 novembre 2026 (sera, app v122): solo Luca e Giulia, due file; vedi «Feste di fase e la versione di prova»
in cima. Quello che segue è com'era il 4 e 5 novembre.

Per far vedere l'app senza dati veri (incontro del 7 novembre con un leader CL21): **`growup-team/prova/`**, link
`https://cl21-aes.github.io/growup-team/prova/`. È l'app vera (index.html, app.js, listino.js) con al posto del database
l'API finta dei test, spostata in `prova/api-prova.js` (i test la leggono da lì), e dati inventati generati da
`prova/dati-prova.js` con le date relative a oggi. `prova/avvio-prova.js` prende la pagina da `index.html`, toglie gli
script veri e carica quelli della prova. All'inizio si sceglie chi essere: Luca Bassi (entra con l'invito di Giulia e fa
il percorso di partenza), Giulia Martini (in attività da due anni: Lista, clienti, Target, Verifica, gruppo di 26; è la
sponsor di Sara e Luca), Sara Conti (12 giorni, a metà partenza), Stefano e Alessia (upline e admin). «Scarica la mappa
Amway di prova» fa un CSV del gruppo con due iscritti nuovi, da importare come Stefano e Alessia. «Ricomincia da capo».
Il 5 novembre (app v104) nella pagina di scelta si aggiungono i file del sito Amway, tutti inventati, per far vedere gli
import: la mappa della rete di Giulia (da importare come Giulia), quella di Stefano e Alessia, i clienti di Giulia
(export «Clienti»: tre nuovi, due mai comprato) e i loro ordini (export «Ordini»), da importare insieme in Clienti.
Sicurezza: la pagina ha `connect-src 'self'` (nessun collegamento al database); tutte le chiavi sul telefono hanno
«prova.» davanti (`salvaLocale`/`leggiLocale` in app.js, la sessione dell'API finta), così il link personale dell'app
vera sullo stesso telefono non si tocca; notifiche e captcha finti. Controlli nella sezione 68 dei test.

## VPP negativi nella mappa (4 novembre 2026, notte, app v102, database non toccato)

Spiegato da Stefano: dopo la prima qualifica Argento (10.000 VPG), per sei mesi Amway chiude il mese come qualificato
anche a 9.500 VPG; lo chiude a 10.000 e il mese dopo fa partire da meno i VP che mancavano (chiuso a 9.510,83 → il
mese dopo parte da -489,17). L'import rifiutava questi VPP («non sono un numero»). Ora i VPP (e i VPG) negativi si
leggono, anche con il segno «−», e si salvano così come sono (la mappa fa fede); un trattino o «N/D» valgono 0. Nella
struttura: «-489,17 VP da recuperare». Le barre non vanno mai sotto 0. Se un valore non è un numero, l'avviso dice cosa
c'è scritto nel file.

## I campi non si svuotano più (4 novembre 2026, sera, app v101, database non toccato)

Quando l'app ridisegna lo schermo (tornando sull'app da WhatsApp, dati che arrivano dopo, una scelta nel foglio) quello
che si stava scrivendo restava perso. Ora `render()` riscrive il foglio aperto solo se è cambiato; quando una parte
cambia davvero, prima si segnano i campi toccati dalla persona (valore diverso da quello proposto, spunte) e il cursore,
poi si rimettono (`fotoCampi` / `rimettiCampi`). Riaprendo un foglio si riparte da vuoto. Controlli nella sezione 67
dei test (falliscono con il codice di prima).

## Leggibilità, punti 2 e 3: niente a capo a 360 px, la × rotonda (4 novembre 2026, sera, app v100, database non toccato)

I pulsanti piccoli non vanno più a capo: se in una riga non c'è posto va a capo la riga (il pulsante scende sotto, a
destra), non il testo del pulsante («Importa da Amway», «Leggi una risposta», «+ Nuovo invito», «Per iniziare 1 di 2 ›»).
Nella struttura e negli inviti il nome non si stringe più: le etichette («Da confermare», «attivo», «Nuovo · ordine ✓»)
scendono sotto, a destra. La × è rotonda e uguale ovunque, anche in «Primi passi». Un controllo automatico (sezione 66
dei test) gira tutte le pagine a 360 px e segnala ogni pulsante, filtro o etichetta che va a capo e ogni nome stretto.

## Leggibilità, punto 1: i colori dei testi (4 novembre 2026, sera, app v99, database non toccato)

Testi grigi, ambra e verde almeno 4,5:1 (WCAG AA) su tutti i fondi (pagina, scheda, caselle chiare, verde chiaro) nei
due temi: chiaro `--ink3` #7a8781 → #5f6c66, `--giallo` #9a6a00 → #8a5f00, `--verde` #13795b → #127256; scuro
`--ink3` #7d8f85 → #869890. I suggerimenti grigi dentro i campi non sono più sbiaditi. Un controllo automatico (sezione
65 dei test) misura i contrasti a ogni consegna. Restano i punti 2 e 3 (niente a capo a 360 px, la × di «Primi passi»).

## Gruppo: il pallino dell'app (4 novembre 2026, sera, app v98, database non toccato)

Nella struttura e negli elenchi dei filtri, accanto al nome un pallino: verde usa l'app, grigio senza app. La scritta
«senza app» in fondo alla riga non c'è più; «attivo / rallenta / fermo» resta solo per chi usa l'app. Il «?» di «La mia
struttura» spiega i colori dei livelli con i cerchietti (1 tu, 2 blu, 3 viola, 4 petrolio, 5 rosa, 6 nocciola, poi si
riparte dal blu), il pallino e attivo/rallenta/fermo (aggiornato entro 7 giorni, entro 14, oltre).

## «Da riprendere» (4 novembre 2026, sera: migrazione 061, app v97)

Un contatto avviato (da Contattato in poi, senza esito) senza passi da 14 giorni e senza una data in agenda da oggi in
avanti è **fermo**: riga ambra con la barra a sinistra, «fermo da N giorni» (anche su Io, in «In corso»). I nomi mai
contattati non lo sono mai. Il filtro «Da riprendere» raccoglie i fermi, i «Non ora» e i chiusi senza risposta quando
arriva il promemoria. Nella scheda del fermo, riquadro ambra («Nessun passo da N giorni. L'ultimo è …») con
**Ricordamelo tra 30 giorni** (lo mette in agenda fra 30 giorni, per il passo che viene dopo) e **Chiudi contatto**
(esito nuovo «Chiuso senza risposta», che non è un «No»; «Te lo ricordo tra 6 mesi?» → in agenda fra 6 mesi). L'esito
nuovo c'è anche nella chiusura normale. I promemoria usano l'agenda (057): nessuna colonna nuova. 061 aggiunge solo
`senza_risposta` ai check di `persone.esito` e `passi.esito`; controlli in `tests_rls.sql`. L'upline vede solo i numeri.

## Ritocchi chiesti da Stefano il 4 novembre 2026 (PR «ritocchi», app v96, database non toccato)

1. **Obiettivo**: tolta «La visione». Il percorso si vede tutto, fino a Diamante (le qualifiche «Fondatore» non sono
   tappe a parte), con la tappa dell'obiettivo evidenziata («obiettivo») e la tappa attuale con i requisiti.
2. **Verifica · Stabilità**: si parte sempre dal mese in corso, con i numeri di adesso. Le frecce ‹ › accanto al mese
   portano ai mesi prima (fino a 12 mesi indietro): «dalla mappa» se la mappa di quel mese c'è (percentuale dalla mappa),
   altrimenti «senza mappa importata». I numeri scritti a mano (app CumLaude21, Training Day, Convention) sono quelli di
   oggi anche nei mesi prima, e lo dice. Tolti «questo mese finora» e l'avviso «Importa la mappa di…».
3. **Cerchie dalla scheda**: nella scheda di una persona della Lista e di un cliente, «+ Aggiungi a una cerchia» (o
   «Cambia le cerchie»): si spuntano le cerchie che ci sono (della Lista o dei Clienti, separate) e se ne crea una nuova
   con dentro la persona.

In attesa di Stefano: nomi e contatto dei titolari nell'informativa.

## Piano «nuova Io» (approvato il 3 novembre 2026, sera)

Il piano completo, con le decisioni e le 9 consegne, è in **`PIANO_IO.md`**: si riparte da lì. Consegna 1 (grafica di
base: pesca `#f08a4b` solo per l'azione, selezione verde scuro / avorio, numeri in Source Serif 4 ospitato nell'app,
spiegazioni di Preferiti, Invita e Nascondi nel «?», caselle nei colori dell'app, pulsanti in basso bianchi) unita
(PR #159), app v86. Consegna 2 («Il mio giorno» nuova, proposta D) unita (PR #160), app v87: cruscotto in cima (obiettivo,
anello dei VP personali del mese, tappa con i requisiti che si apre, contatti e piani della settimana), poi «La prossima
cosa» con la lista unica di oggi (Lista e Clienti insieme, etichetta e motivo; «Prossimi giorni e in corso» in una riga
che si apre). «Più tardi»: per la Lista si sceglie quando risentirlo, un cliente passa in fondo alla lista di oggi
(fino all'agenda, consegna 4). «Il mio mese» è una riga che si apre. Database non toccato. Serie e agenda arrivano
nelle consegne 4 e 5. Consegna 3 (Verifica, ex Guida) in PR, app v88: la linguetta si chiama «Verifica»; tabella
Stabilità CL21 con grafica nuova (livello raggiunto e rete reale, riga delle percentuali, «tu N» e 7 caselle per voce,
legenda, «Per sostenere il X%»), abitudini con barra e cerchi dei giorni, «La mia analisi» in fondo. Tolti «Il tuo
piano» e «Cosa fare adesso»; Seguimi e Condividi spostati nel Profilo. Database non toccato. Prossima: consegna 4,
Agenda (con il database: per cosa, come).
Consegna 3 unita (PR #161). Consegna 4 (Agenda, migrazione **057**) in PR, app v89: icona calendario su ogni riga di Lista
e Clienti → «In agenda · nome» (Per cosa, Quando: Oggi/Domani/dopodomani o un giorno, Come, Ora facoltativa con
l'avviso 30 minuti prima, Nota); il giorno scelto la persona entra nella lista di oggi (anche chi è ancora «In lista» e
i clienti). «Fatto» chiede com'è andata e solo la risposta segna il passo (Contatto → Contattato; Fissare il piano →
Piano fissato = un invito e subito «Quando è il piano?»; Piano → Piano mostrato = un piano e «Quando lo risenti?»;
Non risponde / Rimandato → un altro giorno, nessun passo). «Più tardi» apre l'agenda. Nella scheda «Prossima cosa»
diventa «In agenda». 057 aggiunge solo due colonne con i valori ammessi (`prossima_per`, `prossima_come`): da applicare
su Supabase dopo l'ok di Stefano. Consegna 4 unita (PR #163), 057 applicata su Supabase il 4 novembre.
Consegna 5 (Serie) in PR, app v91, database non toccato: in «Il mio giorno», sotto la lista di oggi, la card della serie
(«N settimane di fila», record dell'ultimo anno, i 7 cerchi della settimana con oggi, «Questa settimana: N giorni attivi
su 5»). Settimana valida = almeno 5 giorni attivi su 7 (lunedì-domenica); giorno attivo = almeno un contatto, invito,
piano, follow-up o altro passo, un cliente o un suo ordine scritto a mano, la formazione o la chiamata con lo sponsor.
Consegna 5 unita (PR #164, v91 con il cerchio di oggi allineato).
Consegna 6 (migrazione **058**) in PR, app v92. Scelte di Stefano del 4 novembre: il perché è obbligatorio («Da dove
parti?»: cifra, mese e perché, con il link da salvare; niente «Lo scrivo dopo»; chi è nell'app senza perché la vede una
volta); «Per iniziare» anche per chi c'è già; nomi nuovi senza obiettivo settimanale; punto con l'upline generico (si
segna solo il giorno, con chi lo sceglie il partner). Avviati = iscritti da più di 30 giorni (o senza data): «Per
iniziare · N di M» (il mio perché, il punto con la tua upline se ha uno sponsor, importa la mappa se ha un gruppo), che
sparisce quando è fatto; il giorno del punto è la prossima cosa con «Fatto»; nel cruscotto la tessera «Nomi nuovi» e la
riga delle fonti; la fonte (Conoscenza, Dal vivo, Social) nel nome nuovo. 058: `partners.punto_upline`,
`punto_upline_fatto` (solo la propria riga) e `persone.fonte`: da applicare su Supabase con l'ok di Stefano.
Consegna 6 unita (PR #165), 058 applicata su Supabase il 4 novembre.
Consegna 7 (Percorso dei nuovi, migrazione **059**) in PR, app v93. Scelte di Stefano: il percorso resta finché non è
finito (anche oltre i 30 giorni); binario Prodotto con i soli clienti. Chi entra nell'app da nuovo (iscritto da 30 giorni o
meno al momento dell'ingresso) vede «Percorso di partenza · Fase N di 5» al posto del cruscotto e dei Primi passi: 1 Il mio
perché (consegna 6), 2 Partenza con lo sponsor (giorno del primo incontro + 30 nomi, «entro» 48 ore dall'ingresso), 3 Il
primo ordine (50 VP, «restano N giorni» dei 30, poi «oltre i 30 giorni»), 4 I due binari (contattati, invitati, piani →
primo piano; clienti → primo cliente), poi la festa a tutto schermo una volta sola, con un solo pulsante «Vai al cruscotto»: il
Seguimi si accende da solo e si toglie dal Profilo (scelta di Stefano). Fasi dopo quella in corso con il lucchetto, il resto dell'app usabile. La prossima cosa del percorso:
«Fissa l'incontro con il tuo sponsor». 059: `partners.incontro_sponsor`, `partenza_completata_il` (solo la propria riga):
da applicare su Supabase con l'ok di Stefano. Nei test e2e chi entra ha la partenza già completata, salvo `conPercorso`.
Consegna 7 unita (PR #166), 059 applicata il 4 novembre; la festa ha un solo pulsante «Vai al cruscotto» e il Seguimi si
accende da solo (scelta di Stefano).
Consegna 8 (Gruppo per lo sponsor, migrazione **060**) in PR, app v94: in cima al Gruppo «I tuoi nuovi in partenza»
(solo chi ho invitato e usa l'app, finché non ha finito: nuovi «Fase N di 5» con barra e «Manca: …», avviati «Per
iniziare N di M»), × con Annulla, tornano se vanno avanti di fase; «Nuovo · N gg» / «Nuovo · ordine ✓» nella struttura
e filtro Nuovi = iscritti da meno di 30 giorni; scheda del nuovo con l'app (percorso, solo numeri) e senza app (primo
ordine dalla mappa, «Invitalo in Growup»). 060: `partenza_tolti` (righe solo mie), `partenze(p_partner)` (solo numeri e
date: mai nomi della Lista, mai il testo del perché), `invitato_da_me(uuid)`: da applicare con l'ok di Stefano.
Consegna 8 unita (PR #167), 060 applicata il 4 novembre (dopo l'unione: nel frattempo il Gruppo era come prima).
Consegna 9 (Ingresso che accoglie e traguardi a tutto schermo) in PR, app v95, database non toccato: l'ingresso con chi
invita (iniziali, «Ti ha/hanno invitato»), il saluto per tutti «Ciao Nome, ti diamo il benvenuto in Growup», tre righe su
cosa si trova e «Passo 1 di 2 · Da dove parti in Amway» con «Avanti» (il passo 2 è «Da dove parti?»); la privacy dice
«li vediamo io e la mia upline, mai i nomi della mia Lista». Traguardi grandi a tutto schermo con i coriandoli e un solo
«Continua», una volta sola: tappa raggiunta (con VP e la prossima tappa), obiettivo VP del mese, primo cliente, primo
partner, e la serie a 4, 8, 12, 26 e 52 settimane di fila; annuncio piccolo per gli altri record della serie, per la
serie che inizia e (come prima) per contatti e piani della settimana. Con questa il piano «nuova Io» è completo.

## Nuovi iscritti dalla mappa (4 novembre 2026, migrazione 056)

Scelta di Stefano: nella tabella Stabilità (Verifica) e nell'Analisi, «Nuovi iscritti nel gruppo» di un mese sono le
persone del gruppo con la **Data di ingresso della mappa** in quel mese solare (una volta sola, anche con più import nel
mese, anche dal primo import), contate solo se sono in almeno una mappa importata. Prima si contava chi compariva per la
prima volta in una mappa (`in_mappa_dal`), così ottobre restava a 0. «I tuoi nuovi iscritti» (con il tuo link) non
cambia: la persona entrata con il link è «nuova» per 30 giorni, da seguire per primo ordine e primi passi (consegna 8).
056 unita (PR #162) e applicata su Supabase il 4 novembre con l'ok di Stefano.

## Controllo sicurezza e privacy (3 novembre 2026)

**Contatti dopo 24 mesi** (migrazione **055**, app v85, scelta A per i clienti): Lista, Target e Clienti si cancellano 24
mesi dopo l'ultima cosa fatta sulla persona (inserimento, modifica, passo, ordine); ogni passo fa ripartire il conteggio.
30 giorni prima: «si cancella tra N giorni» nella riga e nella scheda. 055 e **055b** (attività della notte, 02:30 UTC)
applicate su Supabase il 3 novembre con l'ok di Stefano: nessun contatto da cancellare (il più vecchio è del 18 ottobre
2026), la prima cancellazione possibile è a ottobre 2028.

Controllo completo con la skill `sicurezza-privacy-app`: sicurezza a posto; font e libreria Supabase portati nell'app
(niente IP a Google e jsDelivr); informativa con conservazione, fornitori, reclamo al Garante e solo maggiorenni, app v84.
In attesa di Stefano: nomi e contatto dei titolari. Prossimo lavoro: cancellazione dei contatti 24 mesi dopo l'ultimo
passo (decisa). Scelte di Stefano: nessuna informativa extra per la mappa, nessun avviso sulle note.
Dettagli in `SICUREZZA.md`.

## Ripartire da qui (fermi la sera del 28 ottobre 2026)

**Dove siamo** (aggiornato il 30 ottobre): migrazioni applicate su Supabase fino alla **046** (044b, 045 e 046 applicate
dal connettore il 30 ottobre); funzione `invia-notifiche` v2 pubblicata. PR unite fino alla **#137** (import mappe). I 7
codici esteri importati prima della regola «solo Italia» sono stati cancellati dal database il 30 ottobre (su ok di Stefano).
Gruppi A–D del controllo di sicurezza fatti e uniti. **Grafica** (skill frontend-design, una PR per punto, schermate
prima/dopo a 360 px chiaro e scuro nella pagina privata «Growup · grafica prima e dopo» di Stefano): punti **1–5 fatti**
(sotto-linguette scure, colori con significato fisso, colori della profondità, Stabilità della tua rete, filtri di Persone).

**Prossimi passi, in quest'ordine** (tutti già decisi con Stefano):
1. **Grafica 6 · Gruppo**: togliere il pulsante/chip «senza app» ripetuto; pallino grigio = senza app, pallino verde = usa
   l'app; spiegarlo nel «?» di «La mia struttura» insieme al significato dei colori della profondità (1 = tu, bianco; dal 2
   blu, viola, petrolio, rosa, nocciola e si riparte).
2. **Grafica 7 · contrasto e a capo**: testi grigi almeno WCAG AA nei due temi (oggi `--ink3` chiaro `#7a8781` non basta:
   3,74 sulla scheda, 3,38 sul fondo); nessun pulsante va a capo a 360 px, compresa la barra in basso e «Importa da Amway»
   nel Gruppo (e «‹ Settimana prima» nelle abitudini della Guida); il × di «Primi passi» arrotondato come gli altri; ricontrollare
   anche l'ambra delle caselle della Stabilità.
3. **«Da riprendere»** (piano approvato, con le correzioni di Stefano): un contatto già avviato (in corso: fase oltre
   «lista», senza esito) senza passi da 14 giorni, contati dall'ultimo passo, va da solo in «Da riprendere» con la riga ambra;
   i nomi in Lista mai contattati non ci vanno mai e non diventano mai ambra. Toccando la riga ferma compaiono due azioni:
   «Ricordamelo più avanti» (toglie l'avviso, torna dopo 30 giorni) e «Chiudi contatto» (va in Chiusi con l'esito nuovo
   «Chiuso senza risposta», separato dai «No» veri). Quando si chiude un contatto l'app chiede «Vuoi che te lo ricordi tra
   6 mesi?»: se sì, dopo 6 mesi torna in «Da riprendere». Dati: colonna nuova su `persone` (data «ricordamelo dal») e il
   nuovo valore di esito; calcolo nell'app dai passi; all'upline solo i numeri; il riepilogo del mattino può contare i
   contatti fermi senza nomi. Migrazione nuova (il numero 045 è stato usato dall'import mappe) con i controlli in
   `tests_rls.sql` e i test e2e.
4. A parte, per Stefano: il compito suggerito sui campi dei fogli che si svuotano quando l'app ridisegna (render).

**Come si lavora alla grafica**: prima/dopo con la stessa API finta dei test, a 360 px; spiegare in due righe cosa cambia
per i partner prima di ogni PR; `sw.js` va alzato a ogni consegna (ora v60).

## Import delle mappe Amway, seconda revisione (30 ottobre 2026)

Principio di Stefano: **la mappa Amway fa fede**, per struttura e dati; Growup legge e mostra, non corregge niente.
- **Codici esteri** (migrazione **047**): le righe estere si scartano e basta, con qualsiasi import. Tolta la regola della
  045 (il database riceveva i codici esteri per cancellarli o nasconderli): l'app non li manda più e `p_esteri` è
  ignorato. Un codice che esce dalla mappa italiana segue la regola di tutti quelli che escono. App v66.
- **Import diretto e chi importa** (migrazione **048**): niente anteprima, niente spunta del consenso (chi importa è
  upline delle persone della sua mappa), niente scelte «nascondi» durante l'import (le persone nascoste a mano dal Gruppo
  restano). Scelto il file, l'import parte subito; alla fine il foglio mostra il riepilogo (nuove, numeri aggiornati,
  spostati, non più nella mappa, cancellati, mesi precedenti salvati come numeri, file con errori). Chi importa è la riga di
  livello 1 (la prima riga di dati): deve avere il mio codice Amway; senza quella riga, o senza codice nell'app, l'import è
  rifiutato (il codice non si prende più dal file: arriva sempre dall'invito). Nessun blocco sui file parziali: chi esce
  per errore rientra con i suoi dati al prossimo import giusto. App v67.
- **Perimetro** (migrazione **049**): una riga vale solo se, di sponsor in sponsor, risale a chi importa (nel file, o a una
  persona già nella sua downline); le altre si ignorano, nell'app (il riepilogo le conta: «N righe ignorate») e nel
  database. Tolta la vecchia `importa_rete` (018), che l'app non usava più e saltava tutte le regole nuove; i controlli
  in `tests_rls.sql` che la usavano ora usano `importa_mappa`. App v68.
- **Chi esce dalla mappa** (migrazioni **050** e **050b**): con qualsiasi import, chi non compare più nella mappa esce dalla
  struttura e non lo vede più nessuno (`struttura_visibile` e `vedo` lo escludono); se usa l'app, l'app gli si blocca
  (`blocco_mappa`, separato dal blocco dell'admin; schermata «App bloccata»). I dati restano: se ricompare in una mappa
  riprende posto e dati e l'app si sblocca da sola. Dopo 12 mesi fuori (da `fuori_mappa_il`, ora del server) li cancella
  `pulisci_fuori_mappa`, ogni notte alle 02:15 UTC (050b, solo su Supabase), con i telefoni che vedono «accesso tolto».
  Tolta la cancellazione «solo con l'import dell'admin» (046). Chi sta sotto un gruppo che la mappa non mostra (Platino)
  non conta come uscito. App v69.
- **Ordine degli import nello stesso mese** (migrazione **051**): riferimento = data e ora di scaricamento della mappa
  (ultima modifica del file; se manca, l'ora dell'import), salvata con l'ora dell'import (`posizione_importata_il`,
  `numeri_mese.aggiornato_il`). La mappa dell'admin, quando viene caricata, fa sempre fede su tutto; dopo, la mappa di un
  partner aggiorna posizioni e numeri della sua parte solo se scaricata dopo quella in vigore. Il riepilogo dice chi ha
  già i dati di una mappa scaricata dopo. Chi rientra nella mappa ritrova l'app solo se non l'ha bloccata un admin;
  `fuori_mappa_da` registra chi ha segnato una persona fuori. App v70.
- Il 30 ottobre: migrazioni 047–051 (e 050b) applicate su Supabase e PR #138–#142 unite (v70 online).
- **Gruppo di un Platino senza app** (migrazione **052**): Platino «nascosto» = senza app e con le linee nascoste nella
  mappa più recente. Solo l'admin, dalla scheda (Azioni, «Gruppo di un Platino senza app»): «Invita una persona del suo
  gruppo» (entra sotto il Platino) e, dalla scheda di chi usa l'app nel gruppo del Platino, «Inserisci lo sponsor sopra»
  (entra tra lui e il suo sponsor); altrove niente inserimenti in mezzo. Chi entra così (`area_platino`) importa subito la
  sua mappa anche se in attesa: lo conferma e lo mette sotto il suo sponsor vero se è già nel gruppo del Platino. Se il
  Platino usa l'app, la sua mappa rimette tutto a posto. I VP di gruppo del Platino restano quelli ufficiali (nessun
  cumulo, test). App v71.
- **Ritocchi a Persone** (30 ottobre): scorrere di lato i filtri di Lista e Clienti non cambia più pagina e non trascina
  la pagina; nella Lista l'ultimo nome inserito sta in cima e sotto il nome si legge «Come lo conosci». App v72.
- **Scheda partner, «Questo mese e il mese prima»** (30 ottobre): per chi non usa l'app ma è nella mappa del mese, i VP
  personali del mese in corso sono quelli della mappa (prima contavano solo gli ordini scritti a mano: 0). Il «?» spiega la
  colonna centrale («set al 30» = il mese prima fino allo stesso giorno). App v73.
- **«Questo mese e il mese prima» a due colonne** (30 ottobre, scelta di Stefano): tolta la colonna «al giorno» del mese prima
  e il ▼ rosso che ne dipendeva; restano il mese in corso fino a oggi e il totale del mese prima. App v74.
- **Filtri del Gruppo** (30 ottobre, scelte di Stefano): si importa tutta la mappa (sempre solo Italia) e nel Gruppo, sotto
  la ricerca, una riga di filtri con i conteggi: Tutti (l'albero), Con VP, Senza VP, Oltre 200 VP, Nuovi (data di ingresso
  nel mese in corso), Usano l'app, Senza app, Percentuale (dalla più alta). Con un filtro l'albero diventa un elenco con
  livello, numeri e «sotto chi»; la ricerca lavora dentro il filtro; le persone nascoste restano fuori. «Nascondi» resta.
  Frontali no (si vedono chiudendo le linee). Il filtro acceso resta in vista anche in Persone. App v75.
- 30 ottobre: tolti dal database i 111 «nascosto» del profilo di Stefano e Alessia (la scelta «Nascondi chi ha 0 VP»
  del primo import): l'import porta tutta la mappa, si nasconde a mano solo dalla scheda («Nascondi dalla mia struttura»).
- **Ricerca nel Gruppo** (scelta C di Stefano): compaiono solo le persone trovate, senza rientro e senza frecce; sotto ognuna
  «Linea di <frontale> › … › <sponsor> (sponsor)» («Tuo frontale» per il livello 2); toccando «…» si apre il percorso
  intero. Il percorso si aggiunge solo durante la ricerca (nessun ridisegno: il campo resta com'è). App v76.
- **«Chiudi ▴» nel percorso** (2 novembre): il percorso intero aperto con «…» si richiude e torna come prima. Reso il test dei
  pagamenti indipendente dalla data (usava luglio 2026 fisso). App v77.
- **Cerchie nella Lista** (2 novembre, migrazione **053**): in Persone → Lista si creano gruppi di nomi («Cerchie»: palestra,
  colleghi, famiglia…). Una persona può stare in più cerchie. Seconda riga di filtri sotto gli stati, combinabile (es.
  Aperti + Palestra); ritoccando la cerchia scelta si torna a tutta la lista. Dentro una cerchia: «Aggiungi nomi» (spunte),
  «Rinomina», «Elimina» (le persone restano). Le cerchie si scelgono anche in «+ Nome» (già spuntata quella aperta), nella
  modifica dei dati (toglierla la fa uscire) e in «Importa». La scheda dice «Cerchie: …». Solo del proprietario, come la
  Lista: l'upline non le vede. App v78.
- **Cerchie nei Clienti** (2 novembre, migrazione **054**): stessa cosa in Persone → Clienti (es. Bellezza, Casa,
  Nutrizione), con cerchie **separate** da quelle della Lista (scelta di Stefano): ogni cerchia ha un tipo, `lista` o
  `clienti`, fisso; il nome è unico per tipo. «Aggiungi clienti», «+ Cliente» con la cerchia aperta già spuntata, la scheda
  del cliente mostra le sue cerchie dei Clienti. Un cliente che veniva dalla Lista tiene le sue cerchie della Lista (non si
  vedono nei Clienti). Niente cerchie già pronte al primo uso (Stefano: no). App v79.
- **Cerchie, ritocco** (2 novembre, dopo la prova di Stefano): la cerchia appena creata non si accende più da sola (si
  vedevano solo zeri e non si trovava la lista). Dopo la creazione si apre «Aggiungi nomi» e poi si torna alla lista
  completa; la cerchia filtra solo quando la si tocca. Primo pulsante della riga: «Tutti i nomi» («Tutti i clienti»).
  Una cerchia scelta vuota lo dice, con «Aggiungi nomi» e «Mostra tutta la lista». App v80.
- **Lista: «Tutti» al posto di «Aperti»** (2 novembre, Stefano: «Aperti» = In lista + In corso, non serviva). La Lista si
  apre su «Tutti» (anche Da riprendere e Chiusi); filtri: Tutti, In lista, In corso, Da riprendere, Chiusi. App v81.
- **Lista: tolto «Tutti i nomi»** dalla riga delle cerchie (Stefano: doppione di «Tutti»); da una cerchia si torna
  ritoccandola. Nei Clienti «Tutti i clienti» resta (compare quando c'è almeno una cerchia dei clienti). App v82.

## Import delle mappe Amway (29 ottobre 2026, una PR per punto)

Regole decise da Stefano: si salvano solo le righe con Paese = Italia (le altre si scartano e i codici esteri già
salvati si cancellano con i loro dati); funzionano entrambi gli export (17 colonne «KPI selezionati» e 26 «tutti i KPI»),
colonne riconosciute dal nome, «Sponsorizzazione» ignorata; telefono, email e indirizzo della mappa mai salvati;
rifà la struttura solo la mappa con il «Mese di competenza» più recente, una mappa di un mese precedente salva solo i
numeri di quel mese; un italiano che esce dalla mappa resta nascosto e si cancella dopo 12 mesi.
- **Punto 6 · livello di profondità**: «Qualifica Amway Partner» contiene il livello (1 = chi ha scaricato il file), non
  la qualifica: serve solo a trovare la riga di chi importa, non si salva. Verificato con un test (riga 1 in fondo al file). App v61.
- **Punto 3 · privacy** (migrazione **044b**): dalla mappa si leggono solo codice, nome, sponsor, **data di ingresso**, VPP,
  VPG, percentuale, dimensioni del gruppo e livello; telefono, email, indirizzo e data di rinnovo non arrivano mai al
  database (test sui dati inviati, anche per i mesi chiusi; scritto nel foglio dell'import). La data di ingresso della
  mappa fa fede: va in `partners.data_iscrizione` per tutti (anche chi importa e chi usa l'app); una data non valida o
  fuori dal 2000-oggi si ignora. Nel database: `partners.email` esiste dal primo schema ma è vuota e l'app non
  la usa; `persone.contatto` viene da Lista e Clienti, non dalla mappa. App v62.
- **Punto 2 · i due formati**: funzionano l'export «KPI selezionati» (17 colonne) e «tutti i KPI» (26), colonne trovate per
  nome in qualsiasi ordine; obbligatorie codice, sponsor, nome e VPP (altrimenti il messaggio dice quale manca);
  «Sponsorizzazione» non si legge; «Utente riservato/non visualizzabile» entra come «Utente riservato». Senza «Dimensioni
  gruppo» (17 colonne) chi non ha nessuno sotto nel file può nascondere un gruppo: chi sta sotto di lui non va «fuori dal
  report». Test: stesse persone nei due formati → al database arrivano esattamente gli stessi dati. App v63.
- **Punto 1 · solo Italia** (migrazione **045**, da applicare): colonna «Paese» obbligatoria; si tengono solo le righe
  «Italia»; delle estere l'app tiene solo il codice e lo manda a `importa_mappa`, che cancella con tutti i dati i codici
  esteri già importati (solo persone senza app nella downline di chi importa, e solo se importa un admin: per gli altri
  restano nascosti e segnati, perché i codici arrivano dal telefono e non si possono verificare). L'import si ferma se un italiano ha come
  sponsor un codice estero presente nel file, o se la riga 1 è estera; lo sponsor della prima riga (fuori dal file) va
  bene. Anteprima: «N persone nel file (più M di altri Paesi, che non si salvano)» e la sezione «Di altri Paesi · si
  cancellano». App v64.
- **Punto 4 · ogni mappa sostituisce la precedente** (migrazione **046**, da applicare dopo la 045): decide il «Mese di
  competenza» del file, non la data del file né il giorno dell'import. `partners.mappa_mese` = mese della mappa che ha messo
  ognuno al suo posto: una mappa dello stesso mese o più recente rifà sempre struttura, VP e percentuali; una di un mese
  precedente salva solo i numeri di quel mese (servono a Stabilità e mesi da Argento). L'app rilegge il proprio
  `mappa_mese` prima di leggere i file (la upline può aver importato da poco); con più file insieme rifà la struttura il
  mese più recente. Chi esce dalla mappa resta nascosto («non più nel report») e se ricompare riprende i suoi dati; dopo 12
  mesi fuori si cancella con i suoi dati (solo con l'import di un admin; anteprima «Fuori dalla mappa da 12 mesi · si
  cancellano»). «Utente riservato» prende il nome vero quando il file lo mostra. Lista, obiettivi, inviti e «perché» di
  chi usa l'app non si toccano. Attenzione, scelta di Stefano: con più importatori nello stesso mese vince l'ultimo file
  importato, anche se scaricato prima. App v65.

## Fermi la sera del 21 ottobre 2026

**Dove siamo**: Target, Lista e Clienti sono dentro Growup (pagina Persone), con conferma dal report Amway, blocco
dell'app da admin e listino Amway nel database. Migrazioni applicate su Supabase fino alla **037** (027 e la parte 2 della 033 — `togli_dalla_struttura` e `importa_mappa` —
incollate da Stefano nell'SQL Editor; 028b: permesso sul codice del listino). PR unite fino alla **#105**, nessuna aperta; il ramo di
lavoro è ricreato da main. Il listino di aprile 2026 è caricato da Stefano dal PDF: funziona.

**Il 21 ottobre in breve** (dettagli sotto): «Come arrivarci» (consigli a richiesta in Obiettivo e nella scheda partner,
anche da Argento a Platino) · qualifiche oltre Argento fino a Diamante Fondatore, prossima qualifica da Platino in su,
Volume Rubino · percorso Argento → Oro → Platino contato sui mesi al 21% dei report mappe, con l'import "solo numeri" dei
report dei mesi chiusi e Platino riconosciuto dall'app.

**22 ottobre — «La tua qualifica oggi» e i mesi del Performance Year**: l'etichetta del menu della qualifica è ora «La tua
qualifica oggi» (Stefano e Alessia: stati Smeraldo, oggi Platino Fondatore → dichiarano Platino Fondatore). Da Platino in su,
in Obiettivo sotto la prossima qualifica: righe con i mesi del Performance Year (da settembre) dai report importati —
Platino Fondatore (mesi da Argento su 12), Rubino Fondatore (mesi Rubino su 12), Zaffiro (mesi Zaffiro su 6/12:
4.000 VPG e 2 linee al 21%, o 3 linee al 21%), Smeraldo (linee al 21% da almeno 6/12 mesi su 3), Diamante (su 6) — più
«Report importati da settembre» e la tabellina «Le tue linee nel Performance Year» (mesi al 21% per frontale). In Io una
riga breve. «Come arrivarci» da Platino in su: non ancora (servono testi).

**22 ottobre — più report insieme**: nella scelta del file del report mappe si possono selezionare più file. I mesi chiusi
si salvano "solo numeri" uno dopo l'altro (anteprima con % e VPG di ogni mese); se c'è anche il mese in corso, dopo si
apre il suo import completo con l'anteprima di sempre; i file sbagliati sono elencati e non fermano gli altri.

**22 ottobre — la cifra porta oltre Argento** (cifre di Stefano dal calcolatore dei guadagni Amway, migrazione 032):
Argento **2.500 €** al mese senza incentivi Bronze (circa 3.750 € se ci si arriva mentre si ricevono ancora) · Platino
3.000 · Rubino 4.000 · Zaffiro 5.000 · Smeraldo 8.000 · Diamante 18.000; i Fondatori hanno la stessa cifra della loro
qualifica e **come obiettivo si propone sempre la qualifica senza "Fondatore"**; Oro si salta. Strutture: linee
qualificate della qualifica più altre linee aperte (ideale 10.000 VP, almeno 4.000 VP). Esempio: 9% e 8.000 € → Smeraldo.
Arrivati a Platino, nella domanda della prossima qualifica è già scelta quella dell'obiettivo. La guida «Guadagnare
con Amway» PY25 è stata letta e scartata (vecchia, solo esempi Fondatori, non coerente).

**23 ottobre — una sola struttura, la mappa Amway** (migrazione 033; decisioni di Stefano): la struttura di Growup è sempre
la copia della mappa ufficiale. Ogni import aggiorna posizioni e numeri di **tutto il gruppo** di chi importa (anche chi usa
l'app, anche se qualcuno sotto aveva già importato). **Vince il report più aggiornato**: il CSV ha solo il mese, quindi conta la
**data e ora del file** scaricato; un file più vecchio non cambia niente di quello che viene da file più recenti (l'anteprima
lo dice). Numeri ufficiali condivisi (`numeri_mese`): li vede la persona e tutta la sua upline (anche quelli importati da un
Platino in downline). Persone senza app: una sola copia, visibile a tutta la upline. **I VP del report vincono** su quelli
scritti a mano ovunque (Io, Obiettivo, gruppo); prima del report contano gli ordini. Chi non è ancora nella mappa è **in attesa**:
usa l'app ma i suoi dati restano suoi, l'upline lo vede solo per nome in «In attesa della mappa»; lo toglie **solo lo sponsor
diretto** (o l'admin); non può importare. Le parti che il report non mostra (gruppo sotto un Platino) non si toccano.

**23 ottobre — i miei ordini restano miei, e la bozza d'ordine** (migrazione 034; decisioni di Stefano dalla tavola «Bozza
ordine e VP»): il partner può sempre scrivere i suoi ordini e correggere il totale, ma **lo vede solo lui**. Sponsor e upline
vedono **solo i numeri del report** Amway, anche nei mesi senza report (lì vedono zero); la RLS non fa leggere a nessun altro gli
ordini e le correzioni di chi ha l'app. Chi non ha l'app resta com'è (valgono i VP scritti da chi lo segue finché non c'è un
report). Per me: **VPP del report + gli ordini scritti da me dopo la data e ora del file**; con un report nuovo il totale torna
al dato ufficiale. Su Io la barra mostra in verde il report e in rame gli ordini scritti dopo, con la riga che lo spiega. Nel
Gruppo i VP di chi ha l'app vengono dal report (preferiti, etichette, confronto col mese prima senza la riga «Ordini»).
Nuove sezioni su Io: **Bozza ordine** (prodotti dal listino; per ogni prodotto e nel totale VP, prezzo Partner e prezzo al
pubblico; una sola bozza, salvata nel database, solo mia) e **I miei ordini** (storico; «Rifai» copia i prodotti in una nuova
bozza; «×» toglie l'ordine dopo la conferma e i suoi VP escono dal mese). Bozza e storico non entrano nella copia dei dati
(come Liste e Clienti, gli admin non li vedono). Idea per il team (fuori dall'app): ogni Platino importa il report una volta a
settimana, così il Gruppo è aggiornato. Stefano conferma: dopo un report contano solo gli ordini scritti dal partner stesso
(quelli scritti da chi lo seguiva prima che entrasse nell'app restano al report). **Prezzi e VP di prodotti e ordini con due
decimali** (96,30 € · 18,20 VP) in bozza, storico, clienti e listino; cifre degli obiettivi e totali del mese come prima.

**27 ottobre — Ottimizzazione 1 di 3: «Il mio giorno» e Ordini** (tavola «Il mio giorno e Ordini», scelte di Stefano;
solo interfaccia, nessuna migrazione, annullabile con «Revert» della PR). «Il mio giorno» in tre blocchi fissi:
**«Da fare oggi»** (solo con il Seguimi attivo: le azioni del Seguimi, sotto «Anche da sentire» con gli altri follow-up in
ritardo o di oggi e i clienti da sentire senza doppioni, e la riga «Altri N in corso nella Lista ›»; senza Seguimi restano i
due riquadri di prima, «Il tuo percorso con la lista» e «I tuoi clienti da sentire») · **«I miei numeri»** (riga
dell'obiettivo, riga della tappa che si apre su requisiti/linee/note, settimana e mese in un solo riquadro) · **«Diario di
oggi»** chiuso di base. **«+ Ordine»** nella barra in basso apre il foglio **«Ordini»**: Ordine veloce · Bozza ordine · I miei
ordini · Aggiorna il totale del mese · Ordini dal sito Amway (lo stesso import di Clienti, che resta anche lì; bozza e storico non sono più nella pagina Io). «Importa dal report Amway» solo in Gruppo;
in Io un promemoria se ho un gruppo, ho già importato e l'ultimo report ha più di 7 giorni. Prossime: PR 2 (C+D, «Primi
passi» con «Scrivi 30 nomi», spiegazioni a richiesta con «?») e PR 3 (E+F+G, Profilo, scheda partner a schede, parole
uniche), ognuna con la sua tavola prima del codice.

**27 ottobre — Ottimizzazione 2 di 3: «Primi passi» e spiegazioni a richiesta** (tavola «Primi passi e spiegazioni»,
scelte di Stefano; solo interfaccia). In cima a Io un solo riquadro **«Primi passi»** al posto di «Salva il link», «Installa
l'app», «Scrivi il tuo obiettivo» e «In attesa della mappa»: voci con ✓, contatore «N su M» e barra; ogni voce si apre lì
sotto (link personale aperto finché non è salvato; installa solo dal telefono, «Non ora» la segna fatta; obiettivo; **Scrivi
30 nomi nella tua Lista** con «12 / 30» e la frase «Senza decidere tu…»; primo import solo per chi ha persone sotto);
«In attesa della mappa» è una riga con «?». Sparisce a tutto fatto; la **×** lo nasconde su quel telefono (non finché il
link non è salvato). Le spiegazioni lunghe di Lista, Clienti, Target, Struttura, Preferiti, In attesa, Storico del gruppo,
scheda partner e Guida sono dietro un **«?»** accanto al titolo; restano visibili note sui guadagni, avvisi prima di
cancellare o bloccare, istruzioni dei fogli. Prossima: PR 3 (Profilo, scheda partner a schede, parole uniche).

**27 ottobre — Il mese da Argento con la linea al 21%** (migrazione 038, regola di Stefano): un mese al 21% conta come
mese da Argento solo senza linee al 21%, con 2 o più linee al 21%, o con una linea al 21% e almeno **4.000 VP di gruppo
rimanenti** fuori da quella linea; altrimenti è solo «21%». Vale per i mesi verso Oro e Platino, il Performance Year e
«Come arrivarci» (il consiglio «linea al 21%» ora conta i VP fuori dalla linea). Nuova funzione `mesi_qualifica`
(al posto di `mesi_report` nell'app). Glossario da correggere nella PR 3: Oro e Platino la prima volta sui 12 mesi dal
primo mese da Argento, poi sull'anno fiscale.

**27 ottobre — Ottimizzazione 3 di 3: Profilo, scheda partner e parole uniche** (tavola «Profilo e scheda partner»,
scelte di Stefano; solo interfaccia). L'**omino in alto a destra** apre «Il mio profilo»: nome, codice d'invito, codice
Amway, punto di partenza, link personale, «Installa l'app» e «Mostra di nuovo i Primi passi» quando servono, **Parole
dell'app** (glossario, con «Mese da Argento» e «Anno fiscale» corretti da Stefano), privacy, Esci e, solo per gli admin, la
sezione **Admin** (copia dei dati, listino, codici Amway tolti, Correggi). Il fondo delle pagine non c'è più. La **scheda
partner** ha due schede: **Numeri** (si apre sempre qui: numeri, linee, Come arrivarci, confronto, Analisi come pulsante,
Seguimi) e **Azioni** (chiamata, numeri da aggiornare, accesso, inviti, struttura, blocco). «VP fatturati» → **«VP
personali»**.

**28 ottobre — Grafica, punto 5 di 7: Persone** (scelte di Stefano): i filtri di Lista e Clienti stanno su una riga sola
che scorre di lato; i pulsanti in alto non vanno mai a capo e si accorciano in «Importa» e «+ Nome» (Lista), «Importa» e
«+ Cliente» (Clienti). Tolto anche il margine in più che spostava le righe di pulsanti con la classe `wrap` (anche nei
filtri dell'import). App v60.

**28 ottobre — Grafica, punto 4 di 7: Stabilità della tua rete** (migrazione 044, decisioni di Stefano): la scheda riproduce
la tabella «Verifica la tua attività - Stabilità» di Cum Laude 21. La percentuale si raggiunge solo con il fatturato; i numeri
della tabella servono a sostenerla nel tempo. I riferimenti stanno nelle impostazioni (`stabilita_cl21`). Mese di riferimento:
l'ultimo mese chiuso con la mappa importata (chi non ne ha guarda il mese in corso), scritto in evidenza; se manca la mappa del
mese appena chiuso, l'avviso «Importa la mappa di … per aggiornare». In cima «Livello raggiunto» (dal fatturato del mese) e
«La tua rete reale» (il livello più alto sostenuto in tutte le righe, altrimenti «in costruzione»); un numero non ancora inserito resta
neutro con «da inserire» e fuori da «Su cosa lavorare» («ne servono M per sostenere il X%»); per riga il numero e
le sette caselle (verde ✓ sostenuto, ambra ! raggiunto ma non sostenuto, neutro sopra, con ✓ se il numero c'è già),
«Questo mese finora» per nuovi iscritti e codici oltre 200 VP (il partner più la sua rete, solo dalle mappe: senza una mappa
del mese «disponibile dopo l'import della mappa», con `con_mappa` in `guida_conteggi`);
in fondo «Su cosa lavorare». Training Day e Convention: l'ultimo evento, scritto a mano. Tutti i numeri nel carattere del
testo. App v59.

**28 ottobre — Grafica, punto 3 di 7: colori della profondità** (palette approvata da Stefano): nel Gruppo il livello 1
(chi guarda) è bianco e non si ripete; dal 2 il ciclo blu, viola, petrolio, rosa, nocciola, poi si riparte. La numerazione
era già relativa a chi guarda. Il test del foglio «Invita» riscrive i campi se un ridisegno li svuota. App v58.

**28 ottobre — Grafica, punto 2 di 7: colori con significato fisso** (scelte di Stefano): pesca = selezione e azione
principale (pulsanti principali, scelte, filtri; i tre pulsanti in basso tutti pesca con icona persona/calendario/carrello,
«416,83 VP · mese» su una riga); verde = fatto e progresso (barre anche di Primi passi, puntini della Lista, tappa attuale,
mesi importati); ambra/terracotta solo per l'attenzione; etichette di sezione in grigio. Variabili `--scelta`, `--progresso`
(GRAFICA.md). App v57.

**28 ottobre — Grafica, punto 1 di 7: sotto-linguette nel tema scuro** (richiesta di Stefano, con la skill frontend-design,
stessa identità e colori): la sotto-linguetta scelta (Il mio giorno/Guida, Target/Lista/Clienti) nel tema scuro è chiara e
piena (avorio, testo smeraldo) come nel chiaro, non più scura delle altre. Variabili `--linguetta` e `--linguetta-ink`.
Schermate prima/dopo nella pagina privata «Growup · grafica prima e dopo». Seguono i punti 2-7 (colori con significato,
profondità, Stabilità, Persone, Gruppo, contrasto e a capo), una PR ciascuno. App v56.

**28 ottobre — Admin nel proprio gruppo e ritocchi** (gruppo D, migrazione **043** e Edge Function `invia-notifiche`
aggiornata, da applicare/pubblicare dopo l'unione): nuovo link personale, blocco, «Togli» e codici tolti solo nel gruppo
dell'admin; impostazioni, tappe e livelli solo con un profilo (l'ingresso riceve le qualifiche con l'invito); il punto di
partenza solo da «Modifica punto di partenza» (punto 6); notifiche solo dai servizi ufficiali e prova al massimo una al
minuto e 10 al giorno; indici sulle chiavi esterne e regole di accesso più veloci; `inizio_py` con search_path fisso.
pg_net resta in public (spostarlo è rischioso e non serve). App v55. Resta il gruppo E (grafica, sessione a parte).

**28 ottobre — Copia di sicurezza e «in attesa»** (gruppo C, migrazione **042**, da applicare su Supabase dopo l'unione):
dalla copia di sicurezza escono il «perché» dell'obiettivo, le email e l'impronta delle chiavi d'accesso; gli ordini e le
correzioni scritti a mano restano (scelta di Stefano: servono a ripristinare). Di chi è in attesa della mappa l'upline
riceve solo il nome; l'anteprima dell'import lo riconosce chiedendo al database (`attesa_nel_report`) chi è nel report
che si sta importando. La 041 è stata applicata per intero al secondo tentativo (al primo si era fermata dopo la tabella).
App v54. 042 applicata su Supabase. Poi **042b** (da applicare): al massimo 30 richieste e 20.000 codici al giorno
per `attesa_nel_report`, una alla volta, perché senza limite si potevano provare codici a caso (revisione automatica).

**28 ottobre — Si entra solo su invito** (gruppo B, migrazione **041**, decisioni di Stefano; **da applicare su Supabase
subito dopo l'unione della PR**): niente più link d'invito generico. In Gruppo la voce **«Invita»**: chi è già nella mappa
(o un admin) scrive nome e codice Amway del nuovo partner e ottiene un link con solo un codice casuale, che vale una volta
e 7 giorni; nella lista «I tuoi inviti» lo annulla o crea un nuovo link. Chi entra sceglie solo qualifica e data (nome e
codice li ha scritti chi invita). Se il codice è già nella mappa l'invito lo crea solo chi sta sopra quella persona, e chi
entra prende subito il suo posto; altrimenti resta «in attesa» sotto chi l'ha invitato finché un import di chi l'ha
invitato o della sua upline non lo mette sotto il suo sponsor vero (`importa_mappa` non cambia). Notifiche senza nomi
(`notifiche_eventi`, al giro dei 15 minuti): a chi ha invitato quando il nuovo entra e quando va al suo posto; allo
sponsor vero, se è un altro e usa l'app. Spariscono l'«invito sopra» e il link personale per chi non è mai entrato.
Dalla Lista, chi ha detto sì come partner ha «Invitalo in Growup» (apre Invita con il nome). Test: permessi (anche sul
riuso, la scadenza, l'annullo, la rigenerazione, gli avvisi) e interfaccia (593 controlli). App v53.

**28 ottobre — Controllo completo e test affidabili** (gruppo A di 4, richiesta di Stefano dopo il controllo di sicurezza,
RLS e interfaccia): i test del database si lanciano con `sh test/db.sh` e **si fermano al primo errore**. Prima, se
l'installazione si fermava a metà (a `stub_supabase.sql` mancava il ruolo `service_role`, quindi tutto dalla 039 in poi
non veniva installato) l'ultima riga di `tests_rls.sql` diceva comunque «TUTTI I CONTROLLI SUPERATI». Ora quella riga
lo dice solo se i controlli sono arrivati in fondo, e lo script controlla che ogni tabella e funzione esista. Il test
dell'interfaccia conta come errore anche un file dell'app che non arriva (404) e, se si blocca, dice perché.
Prossimi gruppi, una PR ciascuno: B) entrare solo con un invito personale (fatto, sopra); C) copia di sicurezza e «in attesa» (fatto, sopra);
D) poteri da admin nel proprio gruppo, tabelle di impostazioni solo con profilo, notifiche di prova, ritocchi tecnici (fatto, sopra);
E) grafica, in una sessione a parte.

**28 ottobre — «Prossima cosa» con la ×** (Stefano, dopo aver provato l'avviso: arriva giusto e apre la scheda): nella scheda della persona una × accanto alla prossima cosa toglie giorno, ora e nota (e quindi anche l'avviso non ancora suonato). App v52.

**28 ottobre — Notifiche, parte 2** (migrazione 040, già applicata): nel prossimo passo, accanto al giorno, l'**ora
facoltativa**; con l'ora arriva un avviso **30 minuti prima** («Growup · alle 18:30 — Hai un passo da fare con una persona
della tua Lista», o «con un tuo cliente»), senza nomi; il tocco apre la sua scheda (`?persona=<id>`). L'ora si vede con il
giorno nella scheda, nella Lista e in Io. App v51.

**28 ottobre — Icona delle notifiche**: nella barra in alto di Android la notifica mostrava un quadratino bianco; ora c'è la sagoma del logo (la «G» con la freccia, `badge-96.png`, bianca su trasparente). Notifiche provate da Stefano: funzionano. App v50.

**28 ottobre — Notifiche, parte 1** (migrazioni 039 e 039b, Edge Function `invia-notifiche`; tavola «Notifiche di Growup»;
costi: zero sul piano gratuito, anche con centinaia di utenti). La domanda «Vuoi un promemoria ogni mattina?» compare una
volta sola per telefono; nel Profilo l'interruttore «Notifiche su questo telefono» e «Manda una notifica di prova». Ogni
mattina alle 8:30 (ora italiana) un riepilogo senza nomi, solo se c'è qualcosa: persone da risentire, clienti da sentire,
azioni del Seguimi, VP mancanti (ultimi 5 giorni del mese), report mappe più vecchio di 7 giorni, chiusura del mese. L'app
salva per i prossimi 14 giorni solo i numeri; il server invia ogni 15 minuti (pg_cron). Chiavi e segreto generati e custoditi
da Supabase. iPhone: solo con l'app sulla Home (iOS 16.4+). Prossimo: parte 2, l'ora del prossimo passo e l'avviso 30 minuti
prima. App v49.

**28 ottobre — «Glossario»**: nel Profilo la voce «Parole dell'app» si chiama ora «Glossario» (Stefano). App v48.

**28 ottobre — Spiegazioni del «?» più chiare** (richiesta di Stefano dal telefono): riscritti tutti i testi dei «?» (cosa
vedi, da dove vengono i numeri, cosa puoi fare), per esempio «Il tuo piano» spiega i numeri di base (1 sì ogni 5 piani,
1 piano ogni 2-3 contatti) e che con 10 piani nella Lista l'app usa i propri; «Le tue abitudini» si apre in alto come gli
altri, non più in fondo. App v47.

**28 ottobre — Import più veloce: un solo «Importa da Amway»** (scelte di Stefano). Automatizzare del tutto non si può:
Amway non ha API né invio dei report per email, l'export sul sito è a richiesta (si chiede, si aspetta «Pronto», si
scarica), una web app non può leggere il sito Amway né la cartella Download del telefono (regole di sicurezza dei browser),
e un programma con la password Amway è escluso (sicurezza, regole Amway). Scartati anche «Condividi → Growup» (vantaggio
minimo) e un'estensione per Firefox su Android (da valutare solo se servirà). Fatto: **un solo pulsante «Importa da
Amway»** (Gruppo, promemoria in Io, «Report da importare», foglio «Ordini», Clienti, Primi passi) che apre subito la scelta
dei file; si scelgono insieme mappa, ordini e clienti, l'app riconosce quale è quale (`tipoFileAmway`), importa prima la
mappa e poi apre da sola l'import di ordini e clienti; i file non riconosciuti sono segnalati con il nome. Scorciatoia
sull'icona su Android (pressione lunga → «Importa da Amway», `?importa=1`). App v46, E2E 568 controlli.

**Dove siamo arrivati (27 ottobre, sera — si riprende il 28)**: tutte le PR sono unite fino alla **#112**, nessuna aperta;
il ramo di lavoro è ricreato da main. Migrazioni applicate su Supabase fino alla **038** (`mesi_qualifica`, mese da Argento con
la linea al 21%). App **v45** (service worker `growup-team-v45`). Fatti oggi, in ordine: PR #107 «Il mio giorno» in tre
blocchi e foglio «Ordini» · #108 «Ordini dal sito Amway» nel foglio · #109 correzione: «Ordine veloce» apriva l'ordine di un
cliente · #110 «Primi passi» (30 nomi) e spiegazioni con «?» · #111 regola del mese da Argento (4.000 VP rimanenti fuori dalla
linea al 21%; sui dati reali 1 mese su 5 al 21% non è più da Argento) · #112 Profilo dall'omino, scheda partner in Numeri e
Azioni, «VP personali», glossario. E2E: **565 controlli**; test RLS: tutti superati. Tavole su claude.ai: «Il mio giorno e
Ordini», «Primi passi e spiegazioni», «Profilo e scheda partner». Lasciato com'è per scelta di Stefano: «I miei ordini» solo
con gli ordini dalla Bozza (gli ordini importati stanno nella scheda di ogni cliente), nessun avviso tra Ordine veloce e
bozza aperta. Lavori possibili dopo, da scegliere con
Stefano: **notifiche vere** (un avviso al giorno, testo senza nomi: persone da risentire, Seguimi, clienti, scadenze; prove su
Android e sull'iPhone di Alessia); **«Come arrivarci» da Platino in su** (Rubino, Zaffiro, Smeraldo, Diamante; prima il foglio
di revisione); la **fase di prova** con 2-3 leader (messaggio d'invito, primo ingresso, primo import, riscontri dopo una
settimana). Pagina di riepilogo per i partner: «Da dove arrivano i dati di Growup» (artifact e PDF mandati a Stefano).

**Aperto, in attesa di Stefano**:
- Provare dal vivo la **v45** sul telefono: «Il mio giorno» (Da fare oggi con il Seguimi, I miei numeri con la tappa che si
  apre, Diario chiuso), foglio «Ordini» (5 scelte), «Primi passi» e la ×, i «?», l'omino e il Profilo (sezione Admin), la
  scheda partner con Numeri e Azioni, il conteggio dei mesi da Argento dopo la regola 038.
- Controllare sul sito Amway che la **%** delle linee frontali nei report importati sia quella giusta (serve a «Come arrivarci»
  da Argento a Platino).
- Provare dal vivo (app v40): bozza ordine → conferma → VP solo nella propria app (l'upline non li vede), «Rifai» e «×»,
  reimport di un report più nuovo che riporta il totale al report, due decimali, un nuovo partner che entra con il link e il
  codice (in attesa → al posto giusto con il primo import).
- Verifica in due passaggi su GitHub: controllare in github.com/settings/security.
- **Copie di sicurezza**: vedi la voce del 21 ottobre più sotto (la copia dall'app non contiene Liste e Clienti).

**24 ottobre — decisioni di Stefano**: il **Volume Rubino** non serve (è il VPG senza le linee qualificate 21%, con la regola
dell'anno fiscale): si conta sempre il **VPG delle mappe**. Report dei mesi passati importati da settembre. Niente pulsante
«Invitala nell'app»: si condivide il proprio link e l'import mette ognuno al posto giusto. Al primo ingresso il codice Amway
si scrive **due volte** («Riscrivi il codice»: se non sono uguali non si entra) con l'avviso di controllarlo bene (si trova sul sito o nell'app Amway, nell'icona del profilo in alto a destra). Ogni mese
copia dei dati e ZIP del codice; il piano Pro di Supabase si valuta **all'inizio della prova** con i Partner.

**27 ottobre — Analisi della persona** (migrazione 037; tavola «Analisi della persona» v3, decisioni di Stefano): pagina a
parte, aperta solo a richiesta, di sé («La mia analisi» nella Guida) e di chi è nel proprio gruppo («Analisi di …» nella
scheda partner). Anno fiscale (da settembre), dai report: riepilogo (mesi con il report, mesi al 21%, VP di gruppo medio, linea
più forte); **andamento delle linee** con nome, VP di gruppo e percentuale mese per mese, **senza calcoli** (niente
differenziale), peso sul gruppo, mesi al 21%, tendenza (ultimi 3 mesi sui 3 prima: oltre +10% in crescita, oltre −10% in calo,
altrimenti stabile); **Stabilità Cum Laude 21 mese per mese** (nuovi iscritti con il link, nuovi nel gruppo, codici oltre 200 VP,
con la soglia del livello del mese; da ottobre 2026) e i numeri scritti a mano. **Un solo interruttore** nella Guida, «Condividi
i tuoi dati con il tuo sponsor e la tua upline» (spento di base, indipendente dal Seguimi): acceso, l'upline vede i numeri del
Seguimi, i numeri scritti a mano e le abitudini; mai i nomi, e i VP restano sempre quelli dei report. Senza interruttore
l'upline vede solo struttura, numeri dei report, obiettivo (cifra e data), prossima qualifica, contatti e piani della
settimana con i suoi obiettivi, i numeri della Lista e l'ultimo aggiornamento.

**26 ottobre — usabilità** (richieste di Stefano): **indietro con il dito**: tra le pagine principali il dito scorre come
prima; chi arriva in una schermata da un collegamento (Lista o Gruppo dalla Guida, una persona da «Oggi per te» o da Io, una
scheda partner) trascinando verso destra torna dove era partito, allo stesso punto della pagina. **Barra fissa in alto**:
le pagine (Obiettivo · Io · Persone · Gruppo) e i pulsanti della sezione (Il mio giorno · Guida, Target · Lista · Clienti)
restano visibili scorrendo; il titolo con il nome scorre via. **Guida**: formazione e chiamata con lo sponsor si spuntano
anche nelle settimane prima («‹ Settimana prima», fino a 8 settimane; mai nel futuro).

**26 ottobre — Seguimi giorno per giorno** (migrazione 036; tavola «Seguimi giorno per giorno» v2): in fondo alla Guida due
interruttori, «Seguimi giorno per giorno» e «Fai vedere al tuo sponsor e alla tua upline cosa fai» (spento di base). Chi lo
attiva trova in cima a «Il mio giorno» **«Oggi per te»**: le azioni del giorno fissate al primo accesso (al massimo 3 contatti
dai primi «In lista», follow-up e piani da risentire oggi o in ritardo, clienti da sentire, i VP che mancano all'obiettivo del
mese, la formazione e la chiamata con lo sponsor se non ancora fatta nella settimana). Si spuntano da sole quando si segna il
passo o l'ordine; formazione e sponsor a mano. Sotto: «Oggi: N su M fatte» e i giorni di fila con almeno metà delle azioni.
Se il partner condivide, nella sua scheda sponsor e upline vedono la settimana **solo con i numeri**, mai i nomi; se no niente.
Niente pulsante «Ricordamelo» (deciso da Stefano). **Notifiche vere (da fare più avanti)**: Web Push (permesso sul telefono;
su iPhone solo con l'app installata e iOS 16.4+), chiavi VAPID (la privata solo su Supabase), tabella degli indirizzi di
notifica, funzione su Supabase con orario programmato; un solo avviso al giorno, testo generico senza nomi; si potranno
usare anche per le persone da risentire (date della Lista), appuntamenti, clienti da sentire, scadenze del mese.

**26 ottobre — la Guida per l'azione** (migrazione 035; tavola «Guida per l'azione» v4, decisioni di Stefano): in cima a Io
due pulsanti, «Il mio giorno» (la pagina di sempre, senza consigli) e «Guida». La Guida ha: **il tuo piano** (dalla cifra e
dalla tappa dell'obiettivo a quanto manca, e in attività: piani e contatti per un sì, con i rapporti della Lista dopo 10 piani,
altrimenti di base 1 piano ogni 2-3 contatti e 1 sì ogni 5 piani); la tabella **Stabilità di Cum Laude 21** (livello del mese e
successivo; i miei nuovi iscritti = entrati con il mio link nel mese, anche se poi vanno in profondità; nuovi nel gruppo = codici
nuovi nella mappa solo dal secondo import di chi importa; codici oltre 200 VP dai report; codici nell'app CumLaude21, al Training
Day e alla Convention scritti dal partner, restano finché non li cambia); **cosa fare adesso** (i passi della tappa, testi di
Stefano); **le abitudini** della settimana (contatti, piani e follow-up dalla Lista; formazione e chiamata con lo sponsor con
obiettivo scelto dal partner e spunta per giorno; eventi e audio: «apri l'app CumLaude21»). Obiettivi, spunte e numeri scritti
sono solo del partner. **Procedura d'ingresso confermata**: il nuovo partner entra con un link del suo gruppo e il suo codice
(scritto due volte); se il codice non è ancora nella mappa resta «in attesa» sotto chi ha mandato il link; il primo import che
lo mostra lo **sposta e lo conferma** da solo: nessuno conferma a mano (lo sponsor diretto può solo toglierlo da «In attesa»).
Prossimi: Fase B «Seguimi giorno per giorno» (il partner sceglie se l'upline vede cosa fa), poi Fase C «Analisi della persona».

**24 ottobre — storico e barra** (dalle prove di Stefano): nello storico personale la qualifica del mese si calcola fino ad
Argento; se nell'anno fiscale (da settembre fino a quel mese, dai report importati) è già raggiunta una qualifica annuale,
vale quella: Oro 3 mesi da Argento, Platino 6, Platino Fondatore 12; da Platino: Rubino (un mese Rubino), Zaffiro 6 mesi,
Smeraldo 3 linee al 21% per 6 mesi, Diamante 6 linee per 6 mesi (Fondatori: 12). Prima mostrava «Diamante Fondatore» per un
errore (le qualifiche annuali non hanno requisiti del mese). La barra di «Il mio mese» oltre l'obiettivo si divide in
proporzione al totale: la parte scritta dopo il report si vede sempre.

**21 ottobre — avviso di Supabase (email "Final notice", grants dal 30 ottobre)**: dal 30 ottobre 2026 Supabase non dà
più in automatico i permessi delle API alle **tabelle nuove** dello schema public (le esistenti non cambiano). Per Growup
non cambia niente: ogni tabella è sempre stata creata con `revoke all` e i `grant` espliciti (anche per colonna) nella
stessa migrazione, più la RLS; controllate tutte le 24 tabelle. Regola che resta: **ogni tabella nuova con i suoi grant
nella stessa migrazione** (vale anche per `installa_tutto.sql` su un progetto nuovo).

**21 ottobre — copie di sicurezza, il punto**: il **codice** è su GitHub e `installa_tutto.sql` ricrea tutto il database
vuoto. I **dati**: Supabase gratuito non fa copie automatiche; la copia dall'app («Scarica la copia dei dati», solo admin,
`copia_dati()`) contiene partner, attività, obiettivi, storico, numeri dei report, impostazioni, ma **non** le Liste, i
passi, il Target, i Clienti e gli ordini (per scelta: gli admin non li vedono) né il listino e i codici tolti. Decisioni
di Stefano: una copia l'ha già scaricata; il **piano Pro** di Supabase (copie automatiche giornaliere, comprese Liste e
Clienti) si attiva **al lancio ai Partner**. Ogni mese, insieme alla copia dei dati, si scarica lo **ZIP del codice** da
GitHub (procedura in `LEGGIMI.md`). Da fare: verifica in due passaggi sull'account GitHub.

**Fatto il 19-20 ottobre** (dettagli più sotto, in ordine di data): import da Amway degli ordini e dell'elenco clienti
(telefono, ultimo ordine, "Mai comprato" in Lista); Modifica dell'ordine e dei dati del cliente; etichette Da consegnare /
Da pagare; "Scrivigli" con tutti i prodotti che finiscono entro 7 giorni; + Contatto e + Piano di Io che aprono il nome e
il passo; scheda della persona (chiusura dopo il follow-up, Non ora con promemoria 2 giorni prima, Nota nei dati, dati
modificabili toccando il nome, anche per i clienti); "+ Un nome" resta nella lista; Target anche su Telegram; "Non ora"
solo in Da riprendere; Da confermare / Togli dalla struttura / Blocca l'app; listino nel database con prezzo Partner e
VP negli ordini e aggiornamento dal PDF.

**Fatto il 20 ottobre**: l'ultimo ordine dell'elenco clienti si somma agli ordini già presenti (anche con un ordine
"fatto da me" più recente), senza doppioni; decisione di Stefano: i partner caricano l'export **Ordini** (lo storico vero),
l'import accetta Clienti e Ordini insieme. **App in movimento**: tavola di prova "Growup Team in movimento" su claude.ai,
scelta **Vivace** con le pagine **Sobria**; coriandoli ai traguardi personali (contatti e piani della settimana, VP del
mese, nuova tappa, primo cliente e primo partner), una volta sola per periodo; "riduci animazioni" rispettato.

**21 ottobre — «Come arrivarci»** (testi dalla tavola "Come arrivarci", versione 2): un riquadro chiuso nella pagina
Obiettivo (per sé, "tu") e nella scheda partner (per sponsor e upline, in terza persona). Una situazione alla volta, la
prima che scatta: primo ordine · primi clienti (solo per sé) · fermo (0 VP personali) · VP personali · nessuna linea ·
manca una linea · linee sotto il VP della tappa · VP di gruppo · tutto a posto. La tappa guardata è la prima dal Path to
Bronze in su non ancora chiusa (qualifica dichiarata o mese chiuso). In cima, dal Path to Bronze in su, la riga fissa
"Ricorda: per X servono anche N VP personali nel mese". Sotto, la tabellina delle linee: VP, persone (chi apre la linea e
chi ha sotto), a 0, sotto 50, 50-99, 100-199, 200+, VP medio di chi fattura, quanto manca. **Mancano persone** se almeno
1 persona su 4 è attiva (100 VP e oltre) nelle linee considerate, altrimenti **fatturato basso**, con le persone tra 50 e
99 nominate a parte. I testi stanno in `CONSIGLI` (app.js): si cambiano lì. Nessun dato nuovo nel database.

**21 ottobre — qualifiche oltre Argento** (dal documento Amway "Livelli di Qualifica" 12-2025, letto e non salvato
nel repository): nel menu della qualifica più alta Oro, Platino, Platino Fondatore, Rubino, Rubino Fondatore, Zaffiro,
Zaffiro Fondatore, Smeraldo, Smeraldo Fondatore, Diamante, Diamante Fondatore. Sono annuali (mesi del Performance
Year, 1° settembre - 31 agosto): **si dichiarano** dal Punto di partenza (Oro e Platino poi sono diventati tappe del
percorso: vedi sotto). Chi dichiara **Platino o più** sceglie la **prossima qualifica** (all'ingresso e in Modifica; in Obiettivo
il riquadro con i requisiti); sponsor e upline la vedono nella scheda. **Volume Rubino** = VPG del report mappe (le linee
al 21% non ci sono, confermato da Stefano): "Volume Rubino questo mese: X su 20.000 VP", solo con il report del mese.
Per dopo: contare i mesi del Performance Year (Oro, Platino, Rubino Fondatore, Zaffiro) e le linee al 21% per mese
(Smeraldo, Diamante); Volume Equivalente ignorato; nessuna cifra in euro oltre Argento.

**21 ottobre — il percorso oltre Argento** (decisione di Stefano: "il percorso non si deve fermare ad Argento"):
… Builder 18% → **Argento → Oro → Platino**. Un **mese da Argento** è un mese in cui il report mappe importato dà la
persona al **21%**. Prima volta (regola Amway): si contano gli **ultimi 12 mesi**; Oro = 3 mesi, Platino = 6 mesi di cui 3
di fila. A Platino l'app lo **riconosce da sola** (la qualifica dichiarata diventa Platino, festa) e chiede la
**prossima qualifica**. Da Platino in su le qualifiche si dichiarano. Chi entra come **Argento o Oro** indica il mese
della prima qualifica Argento e importa i report **da quel mese** (al massimo 12); chi entra come **Platino o più** li
importa **da settembre**. In Io e Obiettivo il riquadro «Report da importare» (✓/○ per mese) finché ne manca uno. I report
dei **mesi chiusi** si importano "solo numeri" (21%, VPG, linee): la struttura e i VP non cambiano. Lo sponsor vede nella
scheda «Mesi da Argento: N su 3/6» (dai report che ha importato lui). Nota: il report ha anche una colonna "VP Rubino":
da verificare con Stefano se usarla al posto del VPG.

**21 ottobre — «Come arrivarci» da Argento a Platino** (tavola "Da Argento a Platino" v2, corretta da Stefano): per le
tappe Oro e Platino, in ordine: report mancanti (solo per sé) · questo mese al 21% · 6 mesi ma non 3 di fila (con la fila
in corso, sul mese in corso: «il mese scorso eri al 21%: questo mese è il secondo dei 3», PR #91) · una linea al 21% e meno di 4.000 VP · vicino al 21% (da **8.000** VPG) ·
una linea vicina al 21% (da 8.000) · lontano dal 21% (mancano persone / fatturato basso, regola di 1 su 4). Riga fissa
«Mesi da Argento negli ultimi 12 mesi: N su 3/6», tabellina con la **%** di ogni linea. Lo sponsor lo vede nella scheda
di chi è tra Argento e Platino (mesi dai report importati da lui).

**Da fare / in sospeso per Stefano**:
- **Importare subito il report mappe**: dalla 027 tutti (tranne gli admin) sono "Da confermare" e chi ha qualcuno sotto
  lo può togliere; il primo import conferma chi è nel report.
- Provare sul telefono le animazioni e i coriandoli (Android e iPhone di Alessia).
- Provare con dati veri Target, Lista, Clienti (import ordini e clienti) e i tempi (preavviso 7 giorni, fermo dopo 45,
  verifica dopo 8).
- Prima del lancio: prova su iPhone con Alessia, copia di sicurezza, pilota con 2-3 leader, messaggio al gruppo.
- Sicurezza: verifica in due passaggi su GitHub, Supabase e Google; privacy dell'email su GitHub; richiesta al supporto
  GitHub di pulire la storia (dati reali di prima e ora anche `catalogo.js`, il listino per l'incaricato).
- In futuro: una sezione "analisi della persona" (bonus per linea), fuori dalle schermate di tutti i giorni.

**20 ottobre — ultimo ordine dall'elenco clienti**: si somma agli ordini già nell'app. Prima, se il cliente aveva un
ordine "fatto da me" più recente, l'ultimo ordine del sito veniva saltato: ora contano solo gli ordini "dal sito" (con la
stessa data o dopo) e l'export Ordini; reimportando lo stesso file non si aggiunge due volte.

**20 ottobre — l'app in movimento** (tavola di prova "Growup Team in movimento" su claude.ai; scelta di Stefano:
**Vivace**, ma tra le pagine **Sobria**): cambio pagina e apertura/chiusura di una scheda scivolano brevi nella direzione del
tocco, con le card che compaiono una dopo l'altra; pulsanti che si premono e tornano su elastici; numeri che saltano e barre
che si riempiono scorrendo; fogli dal basso che salgono e scendono; messaggi che salgono. **Coriandoli** su tutto lo schermo
(disegnati nell'app, senza librerie) con un annuncio al centro e un "tic" del telefono (Android) ai traguardi personali:
piccola festa per gli obiettivi contatti e piani della settimana, grande festa (con due spari dai lati) per l'obiettivo VP
del mese, una nuova tappa del percorso, il primo cliente e il primo partner dalla lista. Solo nel momento in cui succede e
una volta sola per periodo (ricordato sul telefono). Con "riduci animazioni" attivo sul telefono non si muove niente
(l'annuncio del traguardo resta). Solo traguardi personali (decisione di Stefano).

**20 ottobre — il passaggio tra le schede "una sopra l'altra"** (scelta di Stefano dalla tavola di prova, al posto
dello scivolamento "Sobria"): andando avanti la pagina nuova scorre da destra sopra la vecchia, che si sposta un poco e si
scurisce; tornando indietro quella di sopra scivola via. Vale per le schede in alto, le sezioni di Persone e
l'apertura/chiusura di persone, clienti, inviti e partner, anche con il dito.

**21 ottobre**: nell'import dei clienti dal sito Amway, sopra "Nuovi clienti" e "Mai comprato" c'è **Seleziona tutti**
(mette o toglie tutte le spunte della sezione). In Io i **clienti da sentire** si tolgono con la × come le persone della
lista; tornano da soli con un ordine nuovo (a mano o importato) o con "Rimanda", oppure con **Rimetti in Io** dalla
scheda del cliente.

**21 ottobre — scheda partner**: sopra l'elenco delle linee c'è il titolo "Le sue linee frontali · VP di gruppo di ogni
linea, dal report Amway"; chi è nella mia struttura si apre toccando il nome (›). "Scarica il file" in Fissa una chiamata
resta com'è (per chi non usa Google Calendar; su iPhone il pulsante Calendario usa già il file).

**21 ottobre — Preferiti**: sotto le barre di ogni persona (che usa l'app) anche la riga "La sua lista" della scheda
partner (in lista, in corso, piani e sì del mese, clienti), solo numeri.

**21 ottobre — i "sì" divisi** (migrazione `029_si_divisi.sql`, applicata): nella riga "La sua lista" (scheda partner e
Preferiti) al posto di "N piani e N sì" ci sono "N piani, N partner e N clienti nuovi · N clienti in tutto". I clienti
aggiunti con "+ Un cliente" e quelli importati dal sito Amway restano contati tra i clienti nuovi (decisione di Stefano).

**21 ottobre — scendere lungo le linee**: nella scheda partner i VP delle linee frontali sono allineati a destra, con lo
stesso carattere dei nomi. Aprendo una linea da un'altra scheda, in alto ci sono **‹ Indietro** (la scheda di prima) e
**Il mio gruppo** (l'elenco); anche il dito verso destra torna alla scheda di prima, con il passaggio all'indietro.

**21 ottobre — "Solo Admin"**: sotto ogni pulsante che vedono solo gli admin c'è la scritta piccola **Solo Admin** (Scarica la
copia dei dati, Listino, Codici Amway tolti, Correggi il codice Amway, Nuovo link personale, Invita sotto / chi manca sopra,
Blocca/Sblocca l'app). "Togli dalla struttura" no: lo usano anche sponsor e upline.

**21 ottobre — Oggi con i nomi**: in Io → Oggi le attività contate da un passo della lista hanno il nome della persona
("Contatto: Nome", "Piano mostrato: Nome", e allo stesso modo "Nuovo cliente: Nome"); senza nome resta "Contatto".
Si vede solo nella propria pagina Io.

**Nota tecnica per Claude**: il connettore Supabase non applica le istruzioni con cancellazioni (`drop`, `delete`):
va in timeout. Si applicano a pezzi senza `drop` (oggetti nuovi) e il resto lo incolla Stefano nell'SQL Editor.

## Ripartire da qui (fermi la sera del 17 ottobre 2026)

**Fatto oggi**: rete dal report Amway (import sempre completo, nessuno cancella, ognuno nasconde chi vuole: migrazioni
015–018), inviti da admin, numeri ufficiali del report, controllo di sicurezza completo (`SICUREZZA.md`), storia di
GitHub ripulita dai dati reali, codice d'invito della radice rigenerato. Protezioni sugli accessi: **captcha Cloudflare
Turnstile** (nell'app e acceso in Supabase, provato sul telefono), limite 30 accessi anonimi/ora per rete, provider
Email spento in Supabase. Account Cloudflare di Stefano con verifica in due passaggi. Ultime PR unite: #44, #45, #46.

**Confermato da Stefano**: migrazione `018_niente_cancellazioni.sql` applicata; l'app funziona sul telefono con la
Content Security Policy e il captcha.

**18 ottobre**: Alessia non trovava "Aggiungi alla schermata Home" perché aveva aperto il link dentro Telegram.
Su iPhone la guida all'installazione ora riconosce Telegram, WhatsApp, Instagram e Facebook ("Sei dentro Telegram…
Apri in Safari"), dà i passi giusti anche in Chrome e, in Safari, ha la nota per chi è dentro un'altra app.

**18 ottobre — niente conferme** (migrazione `019_partenza_senza_conferma.sql`): decisione di Stefano, ognuno è
responsabile di dichiarare il giusto e i numeri veri arrivano dal report Amway. Tolti il riquadro "Da confermare",
il "!" nella struttura e "Conferma" nella scheda (resta "Punto di partenza dichiarato" come informazione);
`conferma_partenza` chiusa. Ognuno corregge il proprio dal fondo della pagina Io → "Modifica" (`modifica_partenza`).

**18 ottobre — nascondere una persona sola**: dopo l'import di Stefano con "Nascondi chi ha 0 VP" erano spariti
anche i gruppi attivi sotto i frontali a 0 VP (nessun dato perso: 170 importate, 134 nascoste). Ora chi è nascosto
sparisce da solo e chi sta sotto resta visibile. Poi, su richiesta di Stefano: al reimport la scelta **Lascia tutto
com'è** (di base, solo i VP) / **Riapplica i filtri a tutti** (anche chi hai nascosto a mano segue il filtro: poi lo si
rinasconde dall'elenco); struttura con **Mostra anche le nascoste** (albero completo, nascoste in grigio, Mostra /
Nascondi per riga); **Rivedi** = elenco Nascoste · Visibili con livello, sponsor e persone sotto, da cui si nasconde
anche chi è visibile.

**18 ottobre — bonus di performance tolto**: la scheda "Il tuo bonus di …" (PR #54) è stata tolta su richiesta di
Stefano ("non riempiamo le schermate"). Il calcolo (differenza di percentuale per linea, in VP, percentuale effettiva)
tornerà in una **sezione dedicata per analizzare e gestire la situazione di una persona**, da progettare. Il codice
di riferimento è nel commit "il bonus di performance in VP" della storia del repository.

**18 ottobre — Persone → Lista (fase 1 di "dal contatto al cliente")**. Il piano in breve:
Si integrano le mini app Target, Lista e Clienti in Growup, una fase per PR: prima la **Lista** (fatta), poi il
**Target** (porta d'ingresso per chi non conosci, a parte dalla Lista: "Metti in lista" / "Proponi come cliente";
testi del metodo in un riquadro "Il metodo" a richiesta), poi i **Clienti** (ordini, riordini, verifiche,
compleanni, messaggi). Decisioni: dati in Supabase visibili solo a chi li scrive; l'upline vede solo i numeri;
nuova scheda **Persone** (`Obiettivo | Io | Persone | Gruppo`); semplicità prima di tutto.
Fase 1 (migrazione `020_persone.sql`): tabelle `persone` e `passi`; percorso In lista → Contattato → Invitato →
Piano → Follow-up → Chiusura (Partner · Cliente · Non ora · No) con le voci di "Dalla Lista al Sì"; un passo
Contatto / Piano / Chiusura-Cliente **conta da solo** l'attività (trigger), togliendo il passo si toglie;
"Da fare con la tua lista" su Io (in ritardo, oggi, prossimi giorni, ferme da 2 settimane); nella scheda partner
"La sua lista: …" (solo numeri); "Scarica la mia lista" (l'importazione dalla vecchia app, usata solo in prova,
è stata tolta il 18 ottobre); Partner chiuso → "Mandagli il tuo link d'invito". Informativa aggiornata.

**18 ottobre — la Lista su Io** (migrazione `021_persone_io.sql`): su Io, "Il tuo percorso con la lista" mostra come
promemoria **tutte** le persone con cui è iniziato un percorso (da Contattato in poi; non chi è solo "In lista"; non le
chiuse, tranne "Non ora" con una data): prima in ritardo · oggi · prossimi giorni, poi "In corso" (le più avanti nel
percorso in cima). × toglie una persona da Io (colonna `nascosta_io`); torna da sola quando si segna un passo, si
fissa una data o si riapre il percorso, oppure dalla sua scheda con "Rimetti in Io".

**18 ottobre — Persone → Target (fase 2)** (migrazione `022_target.sql`): in Persone due sezioni, **Target · Lista**.
Il Target è per chi non conosci: "+ Nuovo invito" (nome, durata del link: 3 giorni … senza scadenza) → messaggio
WhatsApp con il link alle otto domande (pagina di Growup `#t&…`, senza accesso). Nel link il **numero WhatsApp del
partner** (chiesto nel "Nuovo invito", salvato solo sul suo telefono): "Invia su WhatsApp" del contatto apre
direttamente la sua chat (richiesta di Stefano, 18 ottobre); senza numero il contatto sceglie la chat. Il contatto non scrive nel database: rimanda il codice
`CL21-…` con il link "Apri le risposte" (`#r=…`, si legge appena il partner è dentro) o "Leggi una risposta".
Scheda dell'invito: esito (In target · Con riserve · Da coltivare · Fuori target), punteggio su 28, cosa cerca / cosa lo
trattiene, le risposte; **"Il metodo"** (cosa affrontare, promemoria per l'incontro, cosa dire se è no) si apre a
richiesta. "Metti in lista" → la persona entra in Lista già Contattato, con l'esito del Target nella sua scheda (senza
contare di nuovo il contatto). Blocca / riapri il link, archivia, elimina. Domande, punteggi e testi identici alla
mini app (versione 2026-09-14). La mini app Target resta online per i link già mandati; nessuna importazione.
Poi (023): dalla scheda di una persona della **Lista** "Manda le 8 domande (Target)" — l'invito nasce collegato a lei e
le risposte compaiono nella sua scheda; chi era solo "In lista" diventa **Contattato** (passo Contatto "Target", che conta
il contatto); se una persona arrivata dal Target si toglie dalla lista, l'invito resta e
torna "Metti in lista" (prima restava un "Apri nella lista" che non apriva niente).

**18 ottobre — Persone → Clienti (fase 3)** (migrazione `024_clienti.sql`, file `catalogo.js` con i 370 prodotti del
listino Amway): Persone ha tre sezioni **Target · Lista · Clienti**. Un cliente è una persona della Lista chiusa come
Cliente (una sola scheda); "+ Un cliente" lo crea direttamente (conta come nuovo cliente). Scheda cliente: stato (A posto ·
Sta finendo · Doveva riordinare · Fermo dopo 45 giorni · Mai ordinato · Da risentire · Non compra più), **+ Ordine** dal
catalogo (quantità, prezzo modificabile, quanto dura: 30 giorni di base, si cambia e vale per tutti i miei clienti),
"Dal sito" / "L'ho fatto io" (con Consegnato / Pagato), **Ripeti l'ultimo**, "Riordinato" sul singolo prodotto, ×
"non lo prende più", **Scrivigli** con i messaggi della mini app (Sta finendo · Come ti sei trovato · Auguri e
proposta) che si aprono nella chat WhatsApp del cliente, Rimanda (3 giorni … 1 mese), compleanno. Su Io "I tuoi clienti
da sentire" (sta finendo / in ritardo, come si è trovato 8 giorni dopo un prodotto nuovo, compleanno entro 7 giorni).
Gli ordini **non contano nei VP** (decisione di Stefano). All'upline il numero dei clienti nella scheda partner.
**19 ottobre — ordini dal sito Amway** (migrazione `025_ordini_amway.sql`): in Clienti "Ordini dal sito" carica l'export
"Ordini" del sito Amway (CSV: Nome "Cognome, Nome", Codice Cliente, Data ordine "18 agosto 2026", Numero ordine, VP, VV,
Tipo ordine; senza prodotti; parte sempre da settembre). Anteprima: già tra i clienti (per codice cliente, altrimenti per
nome), nuovi clienti con la spunta (entrano chiusi come Cliente alla data del primo ordine, senza contare oggi). Gli ordini
già importati (stesso numero) si saltano. Senza prodotti vale il **ritmo** (mediana degli intervalli tra gli ordini; con
un ordine solo 30 giorni): "di solito ordina ogni 40 giorni, prossimo atteso il …" e su Io quando è il momento.
"+ Aggiungi i prodotti" su un ordine importato (decisione di Stefano: i prodotti si possono sempre aggiungere a mano).
**19 ottobre — anche l'elenco dei clienti dal sito Amway** (migrazione `026_clienti_da_amway.sql`): il pulsante in
Clienti diventa "Dal sito Amway" e accetta l'export "Ordini", l'export "Clienti" o tutti e due insieme (li riconosce da
solo; si può rifare quante volte si vuole, niente doppioni). Dal file Clienti si tengono solo nome, codice cliente,
telefono (solo se manca, mai sovrascritto) e data dell'ultimo ordine: niente email, niente indirizzo. L'ultimo ordine
entra nello storico senza numero e si unisce all'ordine vero quando arriva l'export Ordini. Chi non ha mai comprato entra
nella **Lista con l'etichetta "Mai comprato"** (con la spunta, si sceglie chi); chi compare con due codici diventa una
persona sola. Nella scheda cliente: **Modifica** su ogni ordine (data, modo, prodotti, prezzi, nota, elimina; il numero
Amway resta), **Modifica i dati** (nome, telefono, come lo conosci, codice cliente, compleanno, note), le etichette
**Da consegnare / Da pagare** per gli ordini fatti dal partner non spuntati (in elenco Clienti e nella scheda; non su Io,
decisione di Stefano). Il report della rete resta un import separato.
**19 ottobre — "Scrivigli" con più prodotti**: il messaggio "Sta finendo" nomina tutti i prodotti che finiscono entro
i 7 giorni di preavviso (anche quelli già finiti), non solo il primo; se nessuno è così vicino, il primo che finisce
(decisione di Stefano).
**19 ottobre — pulsanti rapidi di Io**: **+ Contatto** apre l'inserimento di un nome (come "+ Un nome"): la persona entra
nella Lista già Contattato e il contatto conta nella settimana; se il nome è già nella lista il contatto si segna su di
lei. **+ Piano** chiede con chi (ricerca nella lista o un nome nuovo) e apre il passo Piano da compilare: conta nei piani
della settimana. Tutti e due restano su Io e hanno "Senza nome" per contare solo il numero. **+ Ordine** invariato.
In Clienti il primo filtro, selezionato all'apertura, è **Tutti**.
**19 ottobre — la scheda della persona nella Lista**: dopo il follow-up il passo proposto è la **Chiusura**. Nella
chiusura si vede solo quello che serve all'esito: **Partner** resta nella lista (con la prossima cosa e il link d'invito);
**Cliente** esce dalla Lista (anche dai Chiusi) e si apre la sua scheda nei Clienti; **Non ora** chiede tra quanto
risentirlo (1 mese · 3 mesi · 6 mesi · 1 anno o una data) e mette il promemoria 2 giorni prima, con la nota; **No** solo
la nota. Il passo **Nota** è solo una finestra per scrivere: la nota (con la data) va nelle Note dei dati della persona.
Il pulsante "Modifica i dati" in fondo non c'è più: i dati si modificano **toccando il nome** (✎). Lo stesso nella scheda del cliente.
**19 ottobre — conferma dal report e blocco dell'app** (migrazione `027_conferma_e_blocco.sql`): chi usa l'app è
**Da confermare** finché il suo codice Amway non compare in un report mappe importato (da lui, dal suo sponsor o da un
upline); chi prende il posto di una persona già importata è confermato subito. Decisione di Stefano: anche chi è già
nell'app riparte da confermare (gli admin no). Finché è da confermare, **sponsor, upline e admin** lo possono **togliere
dalla struttura**: si cancellano profilo e dati, il telefono vede "Accesso tolto", chi aveva invitato passa al suo
sponsor e il codice Amway non rientra finché un admin non lo sblocca ("Codici Amway tolti" in fondo alla pagina).
L'**admin blocca e sblocca l'app** di chiunque (non di sé né di un altro admin): il telefono vede "Accesso sospeso", i dati
restano e i VP contano; sponsor e upline vedono l'etichetta "Bloccato" (decisione di Stefano, per trasparenza).
**20 ottobre — il listino nel database** (migrazione `028_listino.sql`, file `listino.js` con la lettura del PDF): il listino
Amway è "per l'incaricato", quindi `catalogo.js` è tolto dal repository pubblico e i prodotti stanno nella tabella `listino`
(la leggono solo gli utenti dell'app; la scrive solo l'admin). Per ogni prodotto prezzo al cliente, prezzo Partner e VP
(decisione di Stefano); nell'ordine del cliente ogni riga li mostra e in fondo ci sono i totali (cliente · Partner · VP);
le righe li tengono. I VP del mese restano quelli dell'import delle mappe. In fondo alla pagina, solo admin, **Listino**:
cerca e correggi un prodotto, **+ Prodotto** (i nuovi, 5-6 volte l'anno), **Aggiorna dal PDF** (il "Listino prezzi per
l'incaricato": letto sul telefono con pdf.js, anteprima di nuovi, prezzi cambiati e usciti con la spunta; gli usciti non si
cancellano, diventano "non nel listino"). Provato sul PDF di aprile 2026: 348 prodotti su 348, con le varianti (colori,
gusti) e le descrizioni che vanno a capo.
**19 ottobre — ritocchi alla Lista e al Target**: con "+ Un nome" si resta nella lista (non si apre la scheda).
Il filtro **Aperti** non comprende più i "Non ora", che stanno solo in **Da riprendere**. La **Nota** compare anche tra i
passi della scheda (oltre che nelle Note dei dati). Nel **Target** l'invito si manda anche su **Telegram**, e il contatto
può rimandare le risposte anche su Telegram (sceglie lui la chat; su WhatsApp si apre direttamente quella del partner).

**Prima del lancio al gruppo** (Stefano sceglie da dove partire):
1. **Prova su iPhone con Alessia**: Claude prepara una lista di ~10 controlli (ingresso, installazione sulla Home,
   import, nascondi, scheda partner).
2. **Copia di sicurezza** dall'app (in fondo alla pagina) in una cartella privata di Google Drive.
3. **Gruppo pilota di 2-3 leader** per una settimana: rete grande, appena partito, poco pratico col telefono.
   Domanda aperta: chi coinvolgere.
4. **Messaggio per il gruppo** (lo scrive Claude): cos'è l'app, perché, tenere pronto il codice Amway.

**Da fare per Stefano (account)**: verifica in due passaggi su GitHub, Supabase e Google; su GitHub "Keep my email
addresses private" e "Block command line pushes that expose my email"; GitHub Support per togliere le vecchie
versioni delle PR chiuse (support.github.com → remove sensitive data / cached views).

## Fatto

**Fase 1 pubblicata** su https://cl21-aes.github.io/growup-team/ (PR CL21-AeS/CL21-AeS.github.io#1, unita a `main`).

- **Database**: progetto Supabase **Growup-Team** (`mxpuvmggexjyieylmfss`), organizzazione "CL21-AeS's Org",
  regione Central EU (Francoforte). Installati schema, RLS, 8 tappe e impostazioni; i controlli dei permessi
  (`supabase/tests_rls.sql`) sono passati sul progetto.
- **Profilo radice**: un solo profilo **"Stefano e Alessia"** (admin). Il codice d'invito non si scrive qui: il repository è pubblico.
  Il link personale è stato salvato da Stefano su WhatsApp (non è in nessun file: nel database c'è solo l'impronta).
- **Accesso anonimo** attivo in Supabase (Authentication → Sign In / Providers).
- `config.js` contiene URL e chiave publishable del progetto.
- Claude ha accesso al progetto tramite il connettore Supabase (MCP). Nota: le istruzioni SQL che contengono
  `delete` richiedono una conferma che dal connettore scade; quelle parti si lanciano dall'SQL Editor.

**Ritocchi dopo il primo collaudo (15 ottobre)**, migrazione `supabase/004_ritocchi.sql` già applicata al progetto:

- marchio **A&S** al posto di CumLaude21; "Due informazioni e iniziamo", pulsante "Inizia";
- tolte le opzioni prima/dopo il 1° giugno 2026: la data di iscrizione è obbligatoria solo per chi sceglie "Inizio";
  il Path to Bronze conta tutte le prime linee (vincolo di data tolto dal database);
- "Qualifica più alta raggiunta": Inizio, pin 3%…21% (campo `percentuale_iniziale`) e qualifiche Bronze/Argento;
  primo ordine e primi clienti non si dichiarano. Un pin senza Bronze fa partire dal Path to Bronze;
- "Entra con il tuo link personale" ora ha il ritorno all'invito;
- **La mia struttura**: albero della downline, **+ Aggiungi persona** (chi non usa l'app, posizione a scelta nella
  propria struttura, conferma del consenso) e **Manda il link** per farle prendere possesso del profilo
  (al primo ingresso accetta la privacy);
- l'iscrizione ora è la funzione `iscrivi_con_codice`; la vecchia `join_with_code` non è più richiamabile
  (si può eliminare dall'SQL Editor, vedi 004).
- Profili di prova nel database: "Prova uno" e "Prova due" (da cancellare a collaudo finito).

**Seconda tornata di ritocchi (15 ottobre)**, solo interfaccia:

- due pagine con selettore **Io / Gruppo** in alto a destra: "Io" = percorso, settimana, mese, oggi;
  "Gruppo" = La mia struttura + Invita un nuovo partner. Il menu ⋯ è sparito: link personale, privacy ed Esci
  stanno in fondo a ogni pagina;
- "Ancora nessuno nel tuo gruppo"; niente più "sotto di te": nell'aggiunta manuale si sceglie "Chi è il suo sponsor?";
- "Il mio mese": pulsanti **+ Ordine** e **Aggiorna il totale** (si scrive il totale VP del mese, per esempio
  dall'ufficio virtuale Amway; l'app registra la differenza come attività `rettifica`, anche negativa).
  Migrazione `supabase/005_totale_mese.sql` già applicata. In Fase 2 lo sponsor userà lo stesso meccanismo
  per i VP di chi non usa l'app.

**Fase 2 — piano approvato** (vedi `FASE2.md`). Profili di prova cancellati il 15 ottobre: nel database
c'è solo "Stefano e Alessia", senza attività.

**Fase 2, blocco 1 — calcoli e pagina Io** (migrazioni `006_fase2_calcoli.sql` e `006b_chiusura_pianificata.sql`
già applicate; attività pianificata `growup-chiusura-mese` attiva):

- soglie delle percentuali in `percent_levels` (3% = 200 … 21% = 10.000);
- `riepilogo_mese(mese)`: VP personali e di gruppo, linee attive, percentuale e qualifica di me e della mia downline;
- storico in `monthly_totals`, congelato da `chiudi_mese` il giorno 5 alle 23:30 UTC (dal 4 dicembre 2026, 075b, l'attività
  pianificata è ferma: lo storico viene dalle mappe);
- il database accetta registrazioni solo nel mese in corso e nel precedente (`mese_chiuso`; fino al 4 dicembre 2026 il
  precedente solo fino al giorno 5, poi 075 in qualsiasi giorno);
- pagina Io: requisiti veri di linee e VP di gruppo, "X% questo mese" separato dalla qualifica
  ("9% raggiunto · Bronze Foundation 9% non qualificato: …"), linee frontali con i loro VP,
  "Linee attive: 2 su 3. Manca 1 linea…" (era "Costruisci la terza linea", tolto il 16 ottobre), pagamenti Foundation/Builder contati dallo storico, Storico,
  "Aggiorna il totale" anche per il mese precedente (allora fino al giorno 5, termine tolto dalla 075).

**Fase 2, blocco 2 — struttura, partner senza app, conferme** (migrazione `007_fase2_gestiti.sql` già applicata):

- struttura: accanto a ogni nome VP del mese, VP di gruppo, linee attive e stato (attivo ≤ 7 giorni,
  rallenta ≤ 14, fermo oltre; "senza app" per i gestiti); "!" per i punti di partenza da confermare;
- scheda partner (si apre toccando un nome): numeri, linee frontali, punto di partenza;
  per chi è senza app + Contatto, + Piano, + Ordine, Aggiorna il totale, + Cliente, con "inserito da";
  per chi usa l'app, solo agli admin, "Nuovo link personale" (`nuova_chiave_per`);
- `posso_gestire`: su un partner gestito scrivono chi l'ha aggiunto e tutta la sua upline;
- riquadro "Da confermare" nella pagina Gruppo: il punto di partenza dichiarato si conferma o si corregge
  (`conferma_partenza`, da sponsor o upline; colonne `partenza_confermata_il/_da`). **Tolto il 18 ottobre** (019).

**Inserisci in mezzo** (migrazione `008_inserisci_in_mezzo.sql` già applicata): nella scheda partner
"Manca qualcuno sopra?" crea una persona senza app tra lo sponsor attuale e il partner (più eventuali "fratelli"
spuntati), che si spostano sotto di lei con tutto il loro gruppo. Lo fa chi sta sopra quel punto della linea.

**Cancellare e spostare** (`009_cancella_e_sposta.sql`: `cambia_sponsor` già applicata; `cancella_partner` da lanciare
dall'SQL Editor perché contiene un `delete`):

- "Cancella dalla struttura" nella scheda (sponsor e upline): per i codici che Amway non rinnova; chi stava nel gruppo
  della persona sale al suo sponsor; i dati della persona vengono cancellati con lei;
- "Cambia sponsor" nella scheda, solo admin: sposta una persona con tutto il suo gruppo (niente giri);
- "Manca qualcuno sopra?" più chiaro: la persona e il suo gruppo passano da soli; i "fratelli" si spuntano solo se serve.

**Fase 2, blocco 3 — imbuto ed elenco per urgenza** (migrazione `010_etichette.sql` già applicata), pagina Gruppo:

- **Imbuto del gruppo** (te escluso, ultime 4 settimane): contatti → piani → ordini, con obiettivo contatti del gruppo,
  % dei contatti che diventano piani, % dei piani che diventano ordini, VP. Il primo
  passaggio sotto soglia, evidenziato in giallo con il dato e la soglia (es. "Contatti: 75 su 240 di obiettivo del gruppo (31%), sotto la soglia
  del 50%"); dal 16 ottobre senza frasi su cosa allenare;
- **Situazione per persona** (era "Chi seguire adesso"): chi usa l'app, ordinato per urgenza, con un'etichetta e il perché
  (PR CL21-AeS/CL21-AeS.github.io#9 unita; poi il ritocco sotto):
  1. *Non aggiorna*: nessun aggiornamento da più di 7 giorni;
  2. *Contatti sotto soglia*: in 4 settimane meno della metà dei contatti dell'obiettivo;
  3. *Piani sotto soglia*: meno di 1 piano ogni 5 contatti;
  4. *VP sotto soglia*: almeno 2 piani ma meno della metà dei VP dell'obiettivo del mese;
  5. *In crescita*: tutto il resto.
  Le soglie si cambiano dal Table editor: `settings` → `soglie_etichette`. Toccando un nome si apre la scheda.
- **Ritocco della sera del 15 ottobre** (decisione di Stefano): chi è **senza app non ha etichetta** (i suoi numeri
  dipendono da quando lo sponsor li inserisce, quindi non sarebbe reale); sotto l'elenco una riga dice quante persone
  senza app ci sono. Restano nella struttura e i loro numeri contano nell'imbuto.
  Confermati: soglia dei piani 1 piano ogni 5 contatti (giusta per chi fa contatti a freddo), soglia misurata sui VP.
- **16 ottobre**: tolti i suggerimenti (vedi il principio); le etichette sono diventate descrizioni del dato
  (Non aggiorna, Contatti / Piani / VP sotto soglia, In crescita), "collo di bottiglia" è diventato "sotto soglia"
  e il riquadro "Chi seguire adesso" si chiama "Situazione per persona".
- I **test** ora stanno nel repository: `test/` (vedi `test/LEGGIMI.md`): 97 controlli dell'interfaccia
  e i controlli dei permessi del database.

## Decisioni prese con Stefano

- **Principio (16 ottobre 2026): l'app non dà suggerimenti.** Rende evidenti i dati, il percorso e le eventuali
  mancanze di quello che viene fatto; come muoversi lo decide ogni partner, da solo. Niente frasi del tipo "allenate…",
  "costruisci…", "lavorate su…", niente azioni suggerite: solo numeri, soglie e cosa manca.
  **Eccezione (21 ottobre)**: il riquadro «Come arrivarci», chiuso finché non lo si tocca, in Obiettivo e nella scheda
  partner. Resta valido tutto il resto: nessun consiglio in Io, Persone, Gruppo, Mese.

- **Niente email**: si entra dal link d'invito dello sponsor (`#CODICE`) e poi dal link personale (`#chiave=…`),
  che il partner si manda da solo su WhatsApp (chat con sé stesso) o Telegram (Messaggi salvati).
  Scelta confermata: niente custodia delle chiavi da parte dello sponsor (rispetta "nessuno modifica un partner attivo").
- **Stefano e Alessia**: un solo profilo e un solo codice per tutti e due.
- **Primi clienti**: valgono i primi 3 in totale, non nello stesso mese. Dopo, solo il conteggio dei nuovi clienti
  del mese, senza obiettivo.
- **Obiettivi**: contatti (10) e piani (3) a settimana; VP solo al mese (100, o di più se la tappa lo chiede).
- **Rimandati alla Fase 2**: inserire i numeri per conto di chi è aggiunto a mano; mostrare numeri (es. VP del mese)
  accanto ai nomi nella struttura.

## Prossimi passi (da qui si riparte)

1. **Copia di sicurezza e skill pubblicate** (PR #36 unita il 17 ottobre). Da fare per Stefano: **prima copia** dei
   dati dall'app e **installare la skill** `metodo-app-stefano` nell'account claude.ai.
   **Import dei VPP: PR #37 unita.** **Rete dal report Amway** (struttura flessibile, vedi la sezione qui sotto):
   PR da unire + migrazione 016 da incollare nell'SQL Editor; poi primo import con il CSV vero.
   Verifica con l'upline: ok per Stefano (l'import mostra gli stessi dati che ognuno vede già sul sito).
2. **Collaudo dal telefono della Fase 2** (pagina Io con i calcoli, struttura con i numeri,
   scheda partner, partner senza app, Da confermare, in mezzo / cancella / cambia sponsor, imbuto ed etichette),
   del confronto col mese prima, di "Fissa una chiamata" e dello storico del gruppo
   (provare il file .ics sia su iPhone sia su Android). **Sull'iPhone di Alessia, dall'icona sulla Home**:
   Fissa una chiamata → Calendario, e tutto il percorso d'installazione (copia link → Aggiungi alla Home →
   Incolla il link personale). Stefano usa Android + Google Calendar; Alessia iPhone.
3. **Blocco 4 della Fase 2** (ultimo, vedi `FASE2.md`):
   - (FATTO il 16 ottobre, da pubblicare/collaudare) scheda partner: riquadro **"Questo mese e il mese prima"**,
     confronto con i **suoi numeri del mese prima** (non con la media del gruppo: scelta di Stefano), fino a oggi /
     mese prima allo stesso giorno / mese prima totale; ▼ in rosso dove è sotto; niente azioni suggerite;
   - (FATTO il 16 ottobre, da pubblicare/collaudare) **"Fissa una chiamata"** nella scheda partner: giorno, ora
     (proposta domani alle 21), durata, promemoria, note → **Calendario** scarica un file .ics da aprire e aggiungere;
     **WhatsApp** apre un messaggio neutro già scritto ("Ciao Marco, ci sentiamo sabato 17 ottobre alle 21:00?")
     e si sceglie a chi mandarlo (l'app non conserva numeri di telefono né le chiamate fissate);
     **Ritocco del 16 ottobre** (Stefano: il file .ics chiedeva ogni volta di essere riscaricato):
     su **Android** "Calendario" apre **Google Calendar** (pagina web) con la chiamata già compilata: si tocca Salva.
     (Collaudo di Stefano: Chrome non permette a una pagina web di aprire la scelta dell'app di calendario;
     l'intent provato con la PR #16 finiva comunque su Google Calendar, ora ci si va direttamente.)
     Il promemoria è quello predefinito di Google Calendar; per altri calendari c'è "Scarica il file"
     (nome del file sempre diverso, così Chrome non chiede di riscaricarlo). Su **iPhone** il file si apre direttamente
     ("Aggiungi al calendario") senza scaricarlo. Sul computer resta il download. Da provare sui telefoni veri;
   - (FATTO il 16 ottobre, da pubblicare/collaudare) **Storico del gruppo** (scelta C): riquadro nella pagina Gruppo
     con gli ultimi 12 mesi chiusi e i propri totali (VP di gruppo, linee, %); toccando un mese si apre il dettaglio
     di ogni persona (VP personali, VP di gruppo, linee, %, qualifica) con ▼ in rosso dove è sotto il mese prima.
     Usa `riepilogo_mese`, nessuna migrazione. Il primo mese chiuso sarà ottobre, il 5 novembre.
   **Con questo la Fase 2 è completa**: resta il collaudo.
- **Cambia sponsor anche verso il proprio gruppo** (16 ottobre, migrazione `011_cambia_sponsor_nel_gruppo.sql`
  già applicata al progetto; solo admin): se il nuovo sponsor scelto sta nel gruppo della persona (errore di
  inserimento, es. Marco risulta sopra Luca ma è Luca lo sponsor di Marco), quella persona con il suo gruppo sale
  al posto di Marco sotto il suo sponsor, poi Marco passa sotto di lei. Nell'elenco è segnata "(nel suo gruppo)".
- **Nuova grafica: stile H · Smeraldo e rame** (16 ottobre, scelto da Stefano tra 10 proposte): testata smeraldo,
  accenti rame e ambra, fondo avorio, titoli e numeri in Cormorant Garamond, tema scuro verde bosco; pulsanti
  + Contatto / + Piano / + Ordine in smeraldo, rame e verde. Dettagli e **alternative tenute per il futuro
  (B + D, E)** in `design/GRAFICA.md`; tavola con tutte le prove in `design/tavola-grafica.html`.
  **Icona nuova: G Smeraldo** (G avorio con la stanghetta che diventa una freccia ambra che sale), `icon.svg`
  e PNG per Android, iPhone e browser. Per vederla sul telefono va reinstallata l'app.
- **Livelli nella struttura** (17 ottobre, richiesta di Stefano: con tante persone non si capiva chi è sotto chi):
  come nei report Amway, accanto al nome un cerchio con il **livello** (1 = diretti, 2 = i loro, …, colore diverso
  per livello), sotto il nome **"sponsor Nome"**, rientro più piccolo; pulsante **▾ N / ▸ N** per richiudere
  o riaprire il gruppo di una persona (N = quante persone ha nel gruppo).
- **Ricerca nella struttura** (17 ottobre): casella "Cerca un nome nel tuo gruppo…" sopra la struttura; filtra mentre
  si scrive (senza badare agli accenti), mostra le persone trovate in rame con la loro linea fino a te, trova anche
  dentro i gruppi richiusi; svuotandola torna tutto com'era. Durante la ricerca **▸ N** sulla persona trovata (o su
  chiunque della sua linea) apre i suoi frontali, e ognuno ha la sua freccia per scendere di un livello alla volta;
  ▾ N richiude.
- **Preferiti al posto dell'imbuto** (17 ottobre, decisione di Stefano: l'imbuto sommava gli obiettivi di tutta la rete,
  ma solo pochi lavorano attivamente, quindi non sarebbe mai stato realistico). Nella scheda partner la stella **☆/★**
  segna una persona come preferita (tabella `preferiti`, migrazione `012_preferiti.sql` già applicata; RLS: solo
  persone del proprio gruppo, ognuno vede solo i suoi). Nella pagina Gruppo la sezione **Preferiti** mostra per ognuno
  contatti e piani delle ultime 4 settimane rispetto al suo obiettivo × 4 e i VP del mese rispetto al suo obiettivo,
  con evidenziata la parte sotto soglia (stessa regola delle etichette; niente etichetta per chi è senza app).
  **"Situazione per persona" tolta** (17 ottobre, decisione di Stefano): si sovrapponeva ai preferiti e con un gruppo
  grande sarebbe diventata una lista lunghissima; chi è fermo si vede già nella struttura ("fermo").
- **Il primo obiettivo, terza pagina** (17 ottobre; migrazione `013_obiettivo.sql` già applicata). Decisioni di Stefano:
  cifra **al mese**; sponsor e upline vedono **cifra, data e tappa, non il perché**; "primi passi" = il percorso come dati;
  terza pagina. Selettore **Obiettivo | Io | Gruppo** (ordine voluto da Stefano) (a tutta larghezza sotto il titolo; il dito passa per le tre pagine).
  - Primo ingresso (dopo l'iscrizione, o dopo la privacy per chi è stato aggiunto): "Il tuo primo obiettivo" — quanto
    al mese, entro quando (mese), perché ("lo vedi solo tu"); "Lo scrivo dopo" per saltare.
  - Pagina Obiettivo: cifra, data, mesi che restano, perché, Modifica; **la tappa che vale la cifra** (prima tappa dal
    Path to Bronze in su con guadagno_mese ≥ cifra; oltre Argento → Argento "e oltre"); **il percorso** dalle tappe fatte
    (✓) alla tappa attuale (con i requisiti veri) fino a quella dell'obiettivo; in fondo la visione Argento.
  - Su Io il riquadro "Il mio obiettivo" sostituisce "La visione"; nella scheda partner e nei Preferiti la riga
    "Obiettivo: 360 €/mese entro giugno 2027 · tappa" (funzione `obiettivi_gruppo()`, senza il perché).
- **Struttura come nei report Amway** (17 ottobre): in cima chi usa l'app (livello **1**, con i suoi numeri e ▾ per
  richiudere tutto), i frontali sono **2**, i loro **3**, e così via; anche negli elenchi a scelta i frontali sono 2.
  Tolta la dicitura "sponsor …" dalle righe della struttura e "Sponsor: …" dalla scheda partner (resta negli elenchi a scelta).
- **Copia di sicurezza** (17 ottobre; migrazione `014_copia_dati.sql` già applicata): funzione `copia_dati()` solo per
  admin, pulsante **Scarica la copia dei dati** in fondo alle pagine (solo admin), file `growup-copia-AAAA-MM-GG.json`
  da tenere su Google Drive; procedura mensile e ripristino in `LEGGIMI.md`.
- **Campi numerici** (17 ottobre): si aprono vuoti con lo 0 grigio (o il valore attuale in grigio, es. obiettivi e
  totale del mese); se non si scrive niente vale quello grigio; dopo un errore il campo torna vuoto.
- **Trascinare il dito** (17 ottobre): verso sinistra da Io a Gruppo, verso destra da Gruppo a Io (e da una scheda
  al gruppo), con un breve scorrimento; non scatta nei campi, nei fogli aperti né nei movimenti verticali.
- **Elenchi a scelta dello sponsor** (Aggiungi persona, Cambia sponsor; 17 ottobre): al posto dei trattini il livello
  e, dal 2 in giù, lo sponsor: "3 · Marcella Peyron (sponsor Elisa)".
1. **Pubblicare i livelli nella struttura** (invito nuovo già unito con la PR #22), approvato da Stefano): anteprima del link su WhatsApp/Telegram (`anteprima.png` + meta
  og: in `index.html`, frase "La tua crescita, settimana dopo settimana."); testo d'invito con il nome di chi invita
  ("Siamo Stefano e Alessia: ti mandiamo…" / "Sono Marco: ti mando…") e i tre passi (entra, salva il link personale,
  installa l'app); nel riquadro "Invita un nuovo partner" i pulsanti **Immagine** (`invito-quadrato.png`) e
  **Per lo stato** (`invito-stato.png`) che aprono la condivisione del telefono. WhatsApp può tenere in memoria la
  vecchia anteprima di un link per qualche giorno.
- **Installare l'app** (16 ottobre, da collaudare soprattutto sull'iPhone di Alessia):
  - pagina Io, dopo "Salva il tuo link personale": riquadro **"Installa Growup sul telefono"**. Android: pulsante
    **Installa** (proposta di Chrome) o istruzioni dal menu ⋮; iPhone: **Copia il mio link** → Condividi →
    Aggiungi alla schermata Home → apri dall'icona e **Incolla il link personale**. "Non ora" lo nasconde;
    in fondo alla pagina resta "Installa l'app". Non compare se l'app è già installata o sul computer;
  - schermata d'ingresso: pulsante **Incolla il link personale** (legge il link copiato); nell'app installata
    spiega che la prima volta serve il link. Perché: su iPhone l'app sulla Home ha una memoria separata da Safari.
  - Ordine giusto per un nuovo partner su iPhone: prima entra dal link d'invito, poi installa.
4. **Prima del lancio a tutto il gruppo**: captcha (Cloudflare Turnstile) nell'app e acceso in Supabase, limite
   "anonymous sign-ins" a 30/ora, provider Email spento (fatto, 17 ottobre). Restano: prova su iPhone con Alessia,
   copia di sicurezza, gruppo pilota di 2-3 leader, messaggio per il gruppo.
5. Dopo la Fase 2: Fase 3 (presa in carico dopo 14 giorni, avvisi) e Fase 4 (diagnosi, serie di settimane, 90 giorni).

## La rete dal report Amway (17 ottobre: import dei VPP con la PR #37; struttura flessibile in questa PR)

Decisioni di Stefano:
- **Niente più inserimenti a mano**: tolti "+ Aggiungi persona", "Manca qualcuno sopra?", "Cambia sponsor" e
  "Manda il suo link personale". La rete rispecchia sempre quella di Amway.
- **Codice Amway obbligatorio** all'ingresso dal link d'invito. Codice già importato da qualcuno sopra → si entra nel
  proprio profilo (posizione e VPP); codice importato in un'altra linea → "chiedi il link al tuo sponsor"; codice di chi
  usa già l'app → "entra con il tuo link personale".
- **Chi usa l'app lo vede tutta la sua upline; le persone importate le vede solo chi le importa.** Così ognuno decide
  se importare tutta la rete (anche chi fa 0) o solo gli attivi.
- Chi usa l'app sta sempre sotto qualcuno che usa l'app: a ogni import va sotto il suo sponsor del report (o il primo
  antenato che usa l'app). Esempio di Stefano: chi è sponsorizzato da lui ma collegato in profondità entra con il suo
  link (sotto di lui) e al primo import va sotto lo sponsor vero.
- **VP di gruppo, linee, percentuale per chi guarda** (chi usa l'app + le proprie importate); storico congelato per chi
  guarda (`monthly_totals.visto_da`).
- Import: chi non è nell'app compare **non spuntato** (pulsanti Spunta chi ha VPP / tutti / Togli tutti, ricerca); chi
  resta senza spunta è **escluso** e non si ripropone ("Escluse · Rivedi"); agli import successivi solo i nuovi.
- **Nascondi dalla mia struttura** (chi usa l'app): solo per me, con il suo gruppo; **i VP contano lo stesso**.
- **Cancella dalla struttura** resta: le mie importate (cancellate ed escluse, anche "non fa più niente e non la voglio
  vedere"); chi usa l'app (per tutti, codici non rinnovati).
- Gli admin vedono come tutti (le importate degli altri solo nella copia di sicurezza).

Com'è fatto: migrazione `016_rete_da_amway.sql` (`vedo()`, `posso_gestire` = importate da me, `entra_con_invito`,
`diventa_attivo`, `importa_rete`, `calcola_mese(mese, radice, chi_guarda)`, tabelle `esclusi_import` e `nascosti`,
funzioni degli inserimenti a mano chiuse). **Da incollare nell'SQL Editor** (il connettore chiede una conferma che
scade, perché le funzioni contengono cancellazioni): subito prima o subito dopo l'unione della PR.
Formato del CSV Amway: UTF-8 con BOM, virgole; riga 1 avviso di riservatezza; riga 2 `"Mese di competenza","AAAAMM"`;
riga 3 le intestazioni; colonne usate "Qualifica Amway Partner" (= livello), "Codice Amway Partner Sponsor",
"Codice Amway Partner", "Nome", "VPP"; numeri "9.500,00" o "20996.38" con l'apostrofo davanti.

## Platino, inviti degli admin e numeri ufficiali (17 ottobre, dopo il primo import vero)

Decisioni di Stefano:
- **Gruppi dei Platino**: il report Amway non mostra chi sta sotto un Platino (per esempio una Platino del gruppo). Solo gli admin
  hanno nella scheda **Invita sotto questa persona** (link d'invito di quella persona, anche se importata) e
  **Invita chi manca sopra** (link speciale monouso: chi entra va tra lo sponsor e la persona, che passa sotto di lui).
- **Numeri ufficiali dal report per tutti gli importati** (e per sé): VPP, VPG, percentuale e i VPG delle linee frontali;
  pagina Io, struttura, scheda e storico usano questi; **la qualifica si calcola sulla struttura del report**.
  Prima un Platino aveva VPG 0 nell'app perché il suo gruppo non è nel report: ora mostra il VPG e la percentuale ufficiali.
- **Codice Amway**: nessuno lo modifica (viene dal report o dall'ingresso); solo gli admin lo **correggono** dalla scheda
  (errore di battitura all'ingresso); l'import lo segnala ("chiedi a Stefano e Alessia di correggerlo").
- Tolti dall'import gli abbinamenti per nome (servivano solo per le persone inserite a mano, cancellate da Stefano).
- Il pulsante di scelta rapida usato resta acceso (PR #39); ricerca per nome o codice anche tra le escluse (PR #40).
- **`ADMIN.md`**: elenco di tutto quello che può fare un admin e come si nomina un nuovo admin.

Com'è fatto: migrazione `017_inviti_e_numeri_report.sql` (tabelle `inviti_admin` e `numeri_report`, `struttura_visibile()`
"ricucita", `calcola_mese` sulla struttura ricucita, `qualifica_report`, `riepilogo_mese` con i numeri del report,
`crea_invito_sopra`, `imposta_codice_amway` solo admin). **Da incollare nell'SQL Editor** insieme all'unione della PR.

## Sicurezza (17 ottobre, sera)

- Controllo completo (`SICUREZZA.md`): RLS ovunque, nessun dato leggibile senza accesso, Content Security Policy
  nell'app, dati reali tolti dai file; **storia di GitHub riscritta** (nessun nome, codice, numero o email nei commit);
  **codice d'invito della radice rigenerato** (il vecchio era finito nella storia pubblica).
- Decisione di Stefano: **nessuno cancella niente** (migrazione `018_niente_cancellazioni.sql`, da incollare nell'SQL
  Editor): l'import è **sempre completo** (nell'anteprima si sceglie solo chi nascondere: *Nascondi chi ha 0 VP ·
  Nascondi tutti · Mostra tutti*); chi non è più nel report resta, segnato "non più nel report" e nascosto; ognuno
  nasconde chi vuole (anche le persone importate) e i VP contano sempre. Gli esclusi di prima diventano nascoste al
  primo import. Cancellazione solo per diritto all'oblio, dall'SQL Editor (`ADMIN.md`).
- **Captcha Cloudflare Turnstile** al primo ingresso di un telefono (account Cloudflare di Stefano, con verifica in
  due passaggi; Site Key in `config.js`, Secret Key solo in Supabase). Provider Email spento in Supabase.
- Captcha acceso anche in Supabase e provato sul telefono (17 ottobre).
- Restano da fare per Stefano: verifica in due passaggi (GitHub, Supabase, Google), email privata su GitHub.

## Proposte in sospeso (Stefano non ha ancora risposto)


## Domande aperte

- (Risolta: il link personale perso lo rigenerano solo Stefano e Alessia.)
- PIN di 4 cifre in più sul link personale? (Proposta: per ora no.)
