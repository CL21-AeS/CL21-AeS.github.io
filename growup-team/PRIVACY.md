# Growup Team — registro dei trattamenti (bozza)

Bozza preparata con il controllo del 3 novembre 2026. **Non è un parere legale**: va fatta verificare da un consulente
privacy prima del lancio a tutto il gruppo. I punti segnati «da decidere» aspettano una scelta di Stefano e Alessia.

## Chi decide sui dati (titolari)

Stefano e Alessia (A&S), **come persone fisiche, contitolari**. Contatto per la privacy: *email da decidere* (da scrivere
nell'informativa dell'app, non in questo file pubblico se è un indirizzo personale).

Da chiarire con il consulente: i nomi della **Lista, del Target e dei Clienti** li decide e li scrive ogni partner, e
Stefano e Alessia non li vedono. Probabilmente per quei dati il titolare è il partner stesso e A&S forniscono solo lo
strumento: va scritto nelle condizioni d'uso dell'app.

## Cosa si tratta

| Dati | Di chi | Perché | Chi li vede | Per quanto |
|---|---|---|---|---|
| Nome, codice Amway, data di ingresso, qualifica, numeri del mese (VP, percentuale), obiettivi, abitudini, percorso di partenza (date dell'incontro con lo sponsor e del punto con l'upline, numeri del percorso: 058-060) | Partner che usano l'app | Pianificare il proprio lavoro e farsi aiutare dall'upline | La persona; l'upline solo i numeri (le parti private restano sue: il testo del perché e i nomi della Lista mai, vedi `SICUREZZA.md`) | Finché è nella mappa Amway; fuori dalla mappa si cancella dopo 12 mesi (050) |
| Nome, codice Amway, sponsor, data di ingresso, VP, percentuale, dimensione del gruppo | Persone della mappa Amway **senza l'app** | Mostrare all'upline la struttura del suo gruppo | Chi sta sopra di loro nella mappa | Come sopra |
| Nome, telefono, social (062), «come lo conosci» con il dettaglio (058), note, passi, agenda (giorno, ora, per cosa, come: 057), compleanno, ordini e codice cliente | Persone della Lista, del Target e Clienti (esterni) | Ricordarsi chi ricontattare e seguire i clienti | **Solo** il partner che li ha scritti | 24 mesi dall'ultimo passo o ordine, il conteggio riparte a ogni passo (055); avviso 30 giorni prima |
| Le caselle della strategia (067): tipo, posizione, la persona della propria downline che si vuole aiutare o la linea | Partner che usano l'app | Organizzare il proprio lavoro («La tua strategia» in Io) | **Solo** il partner (non la persona scelta, non l'upline, non gli admin); la persona scelta non riceve avvisi | Finché il partner le tiene; si cancellano con il partner o con la persona scelta |
| La fotografia della mappa di ogni mese (072): codice, nome, codice dello sponsor, VP personali e di gruppo, percentuale, solo dal file Amway (niente dati scritti nell'app) | Tutte le persone della mappa Amway, con o senza l'app | Rivedere la struttura dei mesi chiusi com'era | Ognuno solo sé e la parte sotto di sé com'era in quella mappa (mai l'upline né altre linee); non si modifica dall'app | 12 mesi, poi si cancella da sola (072b, ogni notte, e a ogni import) |
| Il primo ordine (073): mese, VP personali e data della prima mappa Amway con dei VP dal mese di iscrizione, solo dal file Amway | Tutte le persone della mappa Amway con una data di iscrizione, con o senza l'app | Dire una volta sola com'è andato il primo ordine (promozione, sotto i 50 VP, non fatto) | La persona e la sua upline nella mappa (chi l'ha invitata solo se nella mappa le sta sopra, 074); non si modifica dall'app | Come i numeri della persona: si cancella con lei (050) |
| «Il suo perché» di chi non usa l'app (084): la data in cui se ne è parlato e una nota facoltativa (al massimo 300 caratteri) | Persone nuove della mappa che non usano l'app, seguite in «I miei nuovi» | Ricordare a chi segue il perché che la persona gli ha detto | Solo chi l'ha scritta (né la persona, né l'upline, né gli altri che la seguono); non va nella copia dei dati né negli avvisi | Finché chi segue toglie il segno; si cancella con la persona o con chi segue (050). Con × («Non lo seguo più») la riga resta e la nota con lei |
| «Ha pagato l'iscrizione» (083): il segno, chi l'ha messo e quando (nessun importo, nessun dato di pagamento) | Persone della mappa Amway, con o senza l'app | Non contare più i 30 giorni del primo ordine per chi ha pagato i 40 € di iscrizione | La persona, il suo sponsor e la sua upline nella mappa; lo cambiano solo sponsor e upline | Finché qualcuno lo annulla; si cancella con la persona (050) |
| I «Fatto» della scheda Oggi (085): chi li segna, la persona, il tipo di motivo da un elenco fisso (es. «primo ordine», «non aggiorna»), «fatto» o «visto» (il giorno in cui l'app ha visto un complimento) e il giorno; niente nomi né testi | Persone della propria downline (o invitate da sé) che compaiono nella scheda Oggi | Non ripresentare un motivo già seguito, su ogni telefono | **Solo** chi li segna (né la persona, né l'upline, né gli admin); non vanno nella copia dei dati | Si cancellano con la persona o con chi li ha segnati (050); prima restavano solo sul telefono |
| Experience, in prova (094): nome, telefono o social, come lo conosci, note, le 6 risposte, quando ha aperto e finito, da quale invito arriva; per chi arriva dal link girato anche il consenso con data e versione | Persone invitate o arrivate da un invito (esterni). Durante la prova solo nomi inventati | Conoscere cosa interessa alla persona e ricontattarla | **Solo** il Partner che ha invitato; mai sponsor, upline o admin; non va nella copia dei dati | 24 mesi dall'ultima novità, poi si cancella da sola; il Partner può toglierla prima («Togli da Experience») |
| Experience: il numero WhatsApp del Partner (095), facoltativo, scritto da lui | Partner che usano Experience | Scambiarsi il numero con chi inquadra il QR | Il Partner e il primo telefono che apre l'invito dal QR; mai chi apre un link, mai un secondo telefono | Finché il Partner lo cambia o lo toglie, o si cancella l'invito. Resta anche sul suo telefono, pure dopo l'uscita dall'app |
| Indirizzo del telefono per le notifiche | Partner che le attivano | Mandare i promemoria | Solo il server | Finché le notifiche restano attive |
| Indirizzo IP al primo ingresso | Chi entra | Captcha contro gli accessi automatici | Cloudflare | Secondo le regole di Cloudflare |

L'app non chiede email, telefono, indirizzo, dati di pagamento né dati sulla salute. Dalla mappa Amway telefono,
email, indirizzo e Paesi esteri non arrivano mai al database.

## Base giuridica (da confermare con il consulente)

- Partner che usano l'app: **consenso** dato al primo ingresso (casella non spuntata, salvato in
  `partners.privacy_accettata_il`).
- Persone della mappa senza app: **interesse legittimo** dell'organizzazione del gruppo. Non ricevono un'informativa
  da Growup: scelta di Stefano (3 novembre), perché chi importa vede già gli stessi dati nel sito Amway.
- Experience: chi arriva dal link girato dà il **consenso** (casella non spuntata). Chi è invitato direttamente oggi legge solo un avviso:
  da decidere prima del rilascio. Il numero di chi tocca «Scambiamoci il numero» arriva al Partner in WhatsApp, inviato dalla persona:
  Growup non lo registra.
- Persone della Lista e Clienti: interesse legittimo del partner a ricontattare chi conosce; niente dati che non
  servono.

## Fornitori (responsabili del trattamento)

| Fornitore | Cosa fa | Dove | Da fare |
|---|---|---|---|
| Supabase | Database e accessi | UE (Francoforte) | Controllare che l'accordo DPA sia accettato (Organization → Legal) |
| GitHub Pages | Ospita il codice dell'app; registra l'indirizzo IP di chi apre la pagina | USA (Data Privacy Framework) | Citato nell'informativa |
| Cloudflare Turnstile | Captcha al primo ingresso | USA (Data Privacy Framework) | Citato nell'informativa |
| WhatsApp (Meta) | Solo se la persona tocca «Scambiamoci il numero» o condivide: il messaggio passa da lì, non dai nostri server | UE / USA | Da citare nell'informativa della landing |
| Google, Apple, Mozilla, Microsoft | Consegnano le notifiche (contenuto cifrato, senza nomi) | USA | Citati nell'informativa |
| jsDelivr | Solo per l'admin che importa il listino Amway (lettore PDF) | CDN mondiale | Nessuno |

Dal 3 novembre 2026 font e libreria Supabase stanno nell'app: aprendo Growup nessun indirizzo IP arriva a Google o a
jsDelivr.

## Diritti delle persone

Vedere, correggere, scaricare e cancellare i propri dati: oggi su richiesta a Stefano e Alessia. La cancellazione la fa
un admin dall'SQL Editor (`ADMIN.md`). La Lista si scarica dall'app («Scarica una copia della mia lista»).

## Se i dati vengono rubati o esposti (violazione)

1. Capire cosa è uscito e di chi (log di Supabase, `SICUREZZA.md`).
2. Fermare la falla: rigenerare le chiavi in Supabase, nuovi link personali (`nuova_chiave_per`), bloccare i profili
   coinvolti (`blocca_app`).
3. Entro **72 ore** valutare la notifica al Garante della Privacy, e avvisare le persone coinvolte se il rischio è alto.
4. Scrivere qui cosa è successo e cosa si è fatto.

## Da fare

- [x] Informativa con conservazione, fornitori, reclamo al Garante e solo maggiorenni (3 novembre, v84).
- [ ] Experience, prima del rilascio: informativa della landing e aggiornamento di quella dell'app (elenco in `EXPERIENCE.md`, «Da fare prima del rilascio»).
- [ ] Nomi e contatto dei titolari nell'informativa (in attesa di Stefano).
- [x] Cancellazione automatica dei contatti e dei clienti 24 mesi dopo l'ultimo passo o ordine, con avviso 30 giorni prima (055).
- [x] Copie di sicurezza: le gestisce Stefano su Drive (cartella privata), compresi i tempi.
- [ ] Verificare con le regole Amway per gli incaricati l'uso dei dati del gruppo e delle mappe.
- [ ] Far rileggere questo file e l'informativa da un consulente privacy.
