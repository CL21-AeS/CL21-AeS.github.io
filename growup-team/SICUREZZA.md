# Growup Team — sicurezza dei dati

Controllo approfondito del 17 ottobre 2026 (app, Supabase, GitHub). Da ripetere dopo ogni modifica importante
al database e prima del lancio a tutto il gruppo.

## Controllo sicurezza e privacy — 3 novembre 2026
Livello: completo (skill `sicurezza-privacy-app`). Fatto su database vero, codice, storia di GitHub e privacy.

### In sintesi
Sicurezza solida: nessun problema grave o medio. Nessuno, da fuori o da un'altra linea, può leggere o modificare dati
che non deve. Le cose da sistemare riguardano la **privacy** (informativa, persone della mappa senza app, cancellazione
dei contatti dopo 24 mesi): servono decisioni di Stefano.

### Problemi trovati
**Scelta di Stefano — Persone della mappa senza app.** Chi importa la mappa porta nel database nome, codice, VP e
percentuale del suo gruppo; chi non usa l'app non riceve l'informativa. Stefano (3 novembre): non si aggiunge niente,
perché chi importa vede già gli stessi dati nel sito Amway e Growup ne è solo una copia. Rischio noto: per la legge la
copia in Growup è un trattamento nuovo, con titolari diversi da Amway; da riconsiderare se cambia l'uso delle mappe.

**🟠 Medio — Informativa incompleta.** **Corretto in parte** (3 novembre, v84, ok di Stefano): aggiunti tempi di
conservazione, fornitori, diritto di scaricare i dati, reclamo al Garante, solo maggiorenni, niente pubblicità né
statistiche (test e2e). **In attesa di Stefano:** nomi dei titolari e contatto.

**🟠 Medio — La regola dei 24 mesi per i contatti non c'era.** **Corretto** (migrazione 055, app v85): un contatto si
cancella 24 mesi dopo l'ultimo passo o ordine (clienti: scelta A di Stefano, chi compra resta), il conteggio riparte a ogni
passo, avviso «si cancella tra…» 30 giorni prima. Attività della notte (055b) accesa il 3 novembre con l'ok di Stefano.

**🟡 Basso — Font da Google e libreria Supabase da jsDelivr.** Ogni apertura dell'app mandava l'indirizzo IP a Google
(in Germania un tribunale ha condannato un sito per questo) e a jsDelivr. **Corretto**: font (`fonti/`, licenza OFL) e libreria
(`lib/supabase-2.117.2.js`, stesso controllo d'integrità SRI) ora stanno nell'app; la CSP non permette più font
esterni. Verificato con i test (697 controlli) e con la CSP vera: nessuna richiesta a Google o jsDelivr. Resta jsDelivr
solo per il lettore PDF del listino, usato dall'admin.

**Scelta di Stefano — Note libere.** Nessun avviso sui dati sulla salute vicino alle note: è una regola già nota in
Amway.

**Fatto da Stefano:** verifica in due passaggi su GitHub, Supabase e Google; copie in una cartella privata di Drive.

### Privacy
| Punto | Stato | Cosa fare |
|---|---|---|
| Titolari | In attesa di Stefano | Stefano e Alessia, persone fisiche: nomi e contatto nell'informativa |
| Fornitori | In linea | Citati nell'informativa; controllare che il DPA di Supabase sia accettato |
| Informativa | Quasi | Mancano solo titolari e contatto |
| Base giuridica e consenso | In linea | Consenso con casella non spuntata e data salvata |
| Dati inseriti da altri | In linea per chi entra; mappa: scelta di Stefano | Vedi sopra |
| Contatti esterni | In linea | Solo del proprietario, nessun dato inutile |
| Minimizzazione | In linea | Niente email, telefono e indirizzo dalla mappa |
| Dati sulla salute | Scelta di Stefano | Regola già nota in Amway |
| Diritti | In linea | Su richiesta; Lista scaricabile |
| Conservazione | In linea | Contatti e clienti: 24 mesi dall'ultimo passo o ordine (055); copie da decidere |
| Cookie | In linea | Solo memoria tecnica, niente statistiche: niente banner |
| Minori | In linea | «Solo maggiorenni» nell'informativa |
| Registro e violazioni | Fatto | `PRIVACY.md` (bozza) |
| Regole Amway | Da verificare | Stefano |

### Cosa è già a posto
- Advisor di Supabase: nessun avviso nuovo; quelli presenti sono voluti (funzioni che controllano chi le chiama) o già
  noti (`pg_net` in public). «Leaked password protection» non serve: niente password, provider Email spento.
- RLS attiva su tutte le tabelle, nessuna regola aperta a tutti, nessuna vista, nessun file caricato; da fuori si
  chiamano solo `invito_aperto` e `invito_target_aperto`; tutte le funzioni hanno `search_path` fisso.
- Tutte le migrazioni fino alla 054 sono sul database vero; `tests_rls.sql`: TUTTI I CONTROLLI SUPERATI.
- Testi degli utenti sempre «sterilizzati», CSP senza script in linea, cache del telefono senza dati.
- Storia di GitHub: nessuna chiave segreta (solo la publishable e la Site Key del captcha, pubbliche).

### Da decidere con Stefano
1. Nomi e contatto dei titolari nell'informativa (Stefano sta valutando).
2. ~~Copie di sicurezza~~: le gestisce Stefano su Drive.

## Come sono protetti i dati

| Dove | Protezione |
|---|---|
| **Supabase (database, UE)** | Row Level Security attiva su **tutte** le tabelle; chi non ha un profilo non legge niente. Ognuno vede sé e, nella propria downline, chi è nella mappa Amway (persone senza app, da chiunque importate, e chi usa l'app confermato da un report); mai chi sta sopra o di lato. Chi è «in attesa della mappa» resta solo suo: l'upline ne vede solo il nome (`in_attesa`). Le scritture delicate passano solo da funzioni che controllano chi le chiama. Nessuna tabella è leggibile senza accesso; le funzioni aperte a chi non è entrato sono `invito_aperto` (com'è un invito personale e, solo se è aperto, il nome dell'invitato e di chi invita, per la pagina d'ingresso) e `invito_target_aperto` (se un link del Target è ancora aperto). Nessun file caricato (storage vuoto). |
| **Captcha** | Cloudflare Turnstile al primo ingresso di un telefono: niente programmi che creano accessi finti a migliaia. La Site Key (pubblica) è in `config.js`; la Secret Key solo in Supabase → Authentication → Attack Protection. Limite di 30 accessi anonimi all'ora per indirizzo; provider Email spento. |
| **Accesso** | Niente password: link personale con una chiave casuale di 128 bit (nel database solo l'impronta sha256, non reversibile). Il link si toglie dalla barra degli indirizzi appena letto. Il link personale serve solo per rientrare: chi non è mai entrato non ne ha uno (041). |
| **Solo su invito (041)** | Si entra solo con un **invito personale**: chi invita (già nella mappa, o un admin) scrive nome e codice Amway del nuovo partner; il link ha solo un codice casuale di 128 bit (nel database l'impronta), quindi nome e codice non si vedono e non si cambiano. Vale **una volta** e **7 giorni**; chi l'ha creato lo annulla o lo rigenera (il vecchio smette di funzionare). Se il codice è già nella mappa l'invito lo crea solo chi sta sopra quella persona, e chi entra prende subito il suo posto; altrimenti resta «in attesa» sotto chi l'ha invitato (vede solo sé stesso) finché una mappa importata da chi l'ha invitato o dalla sua upline non contiene il suo codice. Gli inviti (`inviti`) li legge solo chi li crea; si creano, annullano e rigenerano solo con le funzioni. Il vecchio link generico (codice di 6 lettere), l'«invito sopra» degli admin e il link personale per chi non è mai entrato non esistono più. Gli avvisi (a chi invita quando il nuovo entra e quando va al suo posto; allo sponsor vero se è un altro) sono in `notifiche_eventi`, solo per il server, senza nomi. |
| **App (GitHub Pages)** | Font e libreria Supabase stanno nell'app (3 novembre 2026): aprendo Growup nessun indirizzo IP va a Google o a jsDelivr. Content Security Policy: il browser esegue solo il codice dell'app, la libreria Supabase (con controllo di integrità) e il captcha di Cloudflare, e si collega solo al nostro progetto. Ogni testo che viene dal database è "sterilizzato" prima di essere mostrato (provato con un nome contenente codice HTML). La cache del telefono tiene solo l'app, mai i dati. `no-referrer`: i link non rivelano da dove si arriva. |
| **Report Amway (CSV)** | Si legge sul telefono, non viene caricato da nessuna parte; al database arrivano solo nome, codice e numeri di chi si importa. |
| **GitHub (pubblico)** | Contiene solo codice: nessuna chiave segreta (in `config.js` c'è solo la chiave pubblica, fatta per stare nel browser), nessun dato reale nei file (i test usano nomi e codici inventati). |
| **La Lista (pagina Persone)** | Nomi, telefoni, social (062) e passi delle persone della lista li legge e scrive **solo chi li ha inseriti**: né sponsor, né upline, né admin (RLS "solo mio", controllata in `tests_rls.sql`). All'upline arrivano solo i numeri (`numeri_persone`). La copia degli admin non contiene le liste; ognuno scarica la propria. Dalla rubrica (pulsante «Rubrica» o «Condividi → Growup» dall'app Contatti) arrivano solo nome e telefono: il file vCard si legge nel service worker sul telefono, il resto (email, indirizzi, foto, note) si scarta, e nomi e numeri restano in una cache del telefono solo finché l'app li apre (poi si cancellano). |
| **Il Target (pagina Persone)** | Gli inviti e le risposte li vede solo chi li crea (RLS "solo mio"). Il contatto apre una pagina di Growup **senza accesso** e senza scrivere niente nel database: le risposte tornano al partner su WhatsApp. L'unica cosa che la pagina chiede è se il link è ancora aperto (`invito_target_aperto`: risponde solo ok / scaduto / bloccato / usato, mai nomi o risposte). Nel link c'è, se il partner lo scrive, solo il **suo** numero WhatsApp (per ricevere le risposte nella sua chat): resta salvato solo sul suo telefono, non nel database. |
| **I Clienti (pagina Persone)** | Ordini, prodotti, prezzi, durate e compleanni dei clienti li vede solo chi li scrive (RLS "solo mio"; un trigger rifiuta ordini su persone di altri). All'upline arriva solo quanti clienti ha. Il listino Amway ("per l'incaricato") sta nella tabella `listino`: lo leggono solo gli utenti dell'app (non anon, non chi è bloccato), lo scrive solo l'admin (028); non è più nel repository. L'export "Ordini" del sito Amway si legge solo sul telefono: si salvano nome, codice cliente, data, numero, importo e VP degli ordini, mai il file. Dall'export "Clienti" si tengono solo nome, codice cliente, telefono e data dell'ultimo ordine: email e indirizzo non si salvano. |
| **Una sola struttura (033)** | La struttura è la mappa Amway, la stessa per tutti: ogni import aggiorna posizioni e numeri di tutto il gruppo di chi importa; i numeri ufficiali (`numeri_mese`, una riga per persona e mese) li leggono la persona e la sua upline. Vince il report più aggiornato (data e ora del file): un file più vecchio non cambia niente. Chi è in attesa della mappa non può importare. I VP del report vincono su quelli scritti a mano. |
| **I miei ordini (034)** | Ordini e correzioni del totale scritti a mano da chi ha l'app li legge solo lui (policy `activities_leggo`): sponsor e upline vedono solo i numeri del report. La bozza d'ordine e lo storico (`ordini_personali`, `righe_ordine_personale`) hanno RLS "solo il proprietario"; le righe si aggiungono o cambiano solo nella propria bozza; la conferma passa dalla funzione `conferma_ordine` (solo la propria bozza). Non entrano nella copia dei dati dell'admin. |
| **La Guida (035)** | I numeri Cum Laude 21 scritti dal partner (`numeri_cl21`), gli obiettivi delle abitudini (`guida_obiettivi`) e le spunte (`guida_fatti`, mai un giorno futuro) hanno RLS "solo il proprietario": né l'upline né l'admin li leggono dall'app. I conteggi (miei nuovi iscritti, nuovi nel gruppo, codici oltre 200 VP) li dà solo `guida_conteggi`, con `vedo`; le colonne nuove di `partners` (`invitato_da`, `in_mappa_dal`, `primo_import_il`) non sono leggibili dall'app e le scrivono solo i trigger. |
| **Seguimi (036)** | La scelta (`seguimi`) e le azioni di ogni giorno (`seguimi_giorni`, con i nomi delle persone) hanno RLS "solo il proprietario". Sponsor e upline leggono solo tramite `seguimi_di`, e solo se il partner ha attivo il Seguimi, ha scelto di condividere e lo vedono (`vedo`): ricevono solo giorno, azioni proposte e fatte e i conteggi per tipo, mai le azioni con i nomi. |
| **Analisi e condivisione (037)** | `analisi_persona` restituisce solo i numeri dei report di chi vedo (`vedo`) e i conteggi della Stabilità; un'altra linea e anon sono rifiutati. Un solo interruttore (`seguimi.condividi`, lo cambia solo il partner): acceso, sponsor e upline leggono con `dati_condivisi` i numeri scritti a mano (app CumLaude21, Training Day, Convention) e le abitudini, e con `seguimi_di` i numeri del Seguimi; mai i nomi della Lista e dei clienti, mai i VP degli ordini scritti a mano. |
| **Mese da Argento (038)** | `mesi_qualifica` restituisce mese, percentuale, VP di gruppo e «argento» solo per chi vedo (`vedo`); un'altra linea e anon sono rifiutati. Nessun dato nuovo, nessuna scrittura. |
| **Notifiche (039)** | `notifiche_telefoni` e `notifiche_previste` (solo numeri, mai nomi) li vede e scrive solo il partner; `notifiche_inviate`, `notifiche_chiavi`, `notifiche_eventi` (041) e `notifiche_da_inviare` solo il server (`service_role`). Le chiavi VAPID le genera la Edge Function e restano nel database; il segreto della chiamata pianificata è in Vault: nessuno dei due sta nel repository o passa dalla chat. La funzione accetta solo il segreto giusto (401 altrimenti) o il token di chi è entrato, e la prova va solo ai suoi telefoni. Il contenuto delle notifiche è cifrato fino al telefono. |
| **Avvisi degli appuntamenti (069)** | Le scelte dell'avviso stanno con l'appuntamento (persone: solo il proprietario) o sulla riga del partner (solo lui le scrive; sponsor e upline non le leggono). La data di salvataggio la mette un trigger e non si scrive dal telefono. Gli avvisi vanno solo ai telefoni del proprietario dell'appuntamento; testi senza nomi; l'indirizzo ha solo il tipo e l'id interno, e l'app apre la scheda solo se è del partner, altrimenti Io. |
| **Chiusura come Partner (070)** | I passi aggiunti in automatico (contatto, invito, piano) li crea solo un trigger del database: hanno il proprietario della persona, quindi la RLS di sempre (solo lui li vede e li cancella; sponsor, upline, admin e altre linee no). La colonna `segnato_con` non si scrive né si cambia dal telefono (non è nei permessi di insert e update) e la funzione del trigger non si chiama dall'app. Controllo rapido del 27 novembre 2026: niente segreti nel codice, i testi nuovi passano per `esc`, gli avvisi di Supabase sono quelli già noti. |
| **Passi precedenti (071)** | La regola della 070 allargata a invito, piano e follow-up con una sola funzione (`passi_precedenti`, al posto di `passi_chiusura_partner`): `security definer` con `search_path` fisso, non si chiama dall'app (revoke), scatta solo su passi non importati e non automatici (niente catene). I passi aggiunti hanno il proprietario della persona (passa sempre da `passi_prima`, che controlla chi scrive): solo lui li vede e li cancella; sponsor, admin, altra linea e downline no (provato in `tests_rls.sql`). `segnato_con` resta fuori dai permessi del telefono. Al massimo 3 passi in più per passo segnato. Controllo rapido del 27 novembre 2026: niente segreti nel codice, i testi nuovi sono fissi e passano per `esc`, avvisi di Supabase quelli già noti. |
| **Fotografia dei mesi chiusi (072)** | Tabella `fotografie_mesi` con RLS attiva, nessuna regola e nessun permesso per `anon` e `authenticated`: dal telefono non si legge né si scrive, nemmeno l'admin. La scrive solo `salva_fotografia` (`security definer`, `search_path` fisso, non si chiama dall'app), chiamata da `importa_mappa` e `salva_mese_passato` dopo i loro controlli (solo la propria mappa, 048); entrano solo le righe collegate a chi importa dentro il file (come il perimetro della 049). Un trigger rifiuta insert, update, delete e truncate fuori dall'import e dalla pulizia. Si legge solo con `fotografia_mese` (sé e la parte sotto di sé, dal proprio codice Amway; il proprio sponsor non viene restituito; solo mesi chiusi) e `fotografie_mie`. Cancellazione dopo 12 mesi (`pulisci_fotografie`, a ogni import e ogni notte con la 072b). Provato in `tests_rls.sql`: admin, partner, downline, altra linea, telefono non collegato, senza accesso, blocco, mappa più recente, pulizia. Solo dati della mappa Amway. Applicata al database vero il 4 dicembre 2026: RLS attiva, solo `SELECT` per `authenticated`, funzioni non chiamabili dal telefono (verificato), advisor di Supabase senza avvisi nuovi (resta `partenze`, già chiamabile prima e con i suoi controlli). |
| **Primo ordine (073)** | Tabella `primi_ordini` con RLS attiva: per `authenticated` solo la lettura, con la regola `primi_ordini_leggo` (sé, chi vedo con `vedo`, chi ho invitato con `invitato_da_me`); nessun permesso di scrittura per `anon` e `authenticated`, nemmeno per l'admin. La scrivono solo i trigger `numeri_mese_primo_ordine` (dopo ogni mappa salvata, che passa già dai controlli dell'import) e `partners_primo_ordine` (quando cambia la data di iscrizione), con funzioni `security definer` e `search_path` fisso che non si chiamano dal telefono (`salva_primo_ordine`, `primo_ordine_esito`, `giorno_primo_ordine`). Una riga salvata non si sostituisce con un'altra mappa (`on conflict do nothing`); si toglie solo se la data di iscrizione si sposta dopo il suo mese. L'avviso della fase 3 resta senza nomi né codici. Provato in `tests_rls.sql`: chi legge (A, R) e chi no (C, altra linea), nessuna scrittura dall'app, admin compreso. Solo dati della mappa Amway. |
| **Primo ordine solo alla upline (074)** | Una funzione sola, `vedo_primo_ordine` (`security definer`, `search_path` fisso, niente `anon`, dà solo vero/falso): la persona, chi la vede (`vedo`) e chi l'ha invitata solo se nella mappa la persona sta sotto di lui (o non è ancora in nessuna linea). La usano la regola `primi_ordini_leggo`, i VP in `partenze()`, `ordini_in_attesa()` e l'avviso della fase 3. Prima chi aveva invitato una persona finita in un'altra linea ne vedeva il primo ordine. Provato in `tests_rls.sql`: C (ha invitato, altra linea) non legge, non riceve l'avviso, non sa dell'ordine in attesa; A (sponsor nella mappa) e R sì; B (sotto A, non sopra la persona) no; anon non chiama la funzione. |
| **Niente termine del giorno 5 (075)** | Nessuna tabella e nessun permesso nuovi: `mese_aperto` e `notifiche_da_inviare` cambiano con «create or replace» e la stessa firma, quindi restano i permessi di prima (`notifiche_da_inviare` solo per `service_role`). Il blocco sulle registrazioni resta (mai nel futuro, mai prima del mese precedente). La notifica del mattino resta senza nomi. Si toglie solo la riga `chiusura_mese_giorno` delle impostazioni; la 075b ferma un'attività pianificata. Provato in `tests_rls.sql`. |
| **Mappa di un mese chiuso già presente (076)** | Una sola funzione nuova, `mappa_chiusura_presente`: `security definer`, `search_path` fisso, nessun permesso per `anon` e `authenticated` (non si chiama dal telefono, provato). `importa_mappa` e `salva_mese_passato` cambiano con «create or replace» e la stessa firma (permessi di prima): la guardia nuova sta subito dopo il controllo dell'accesso e prima di ogni scrittura, quindi riduce soltanto quello che si può scrivere. In più `salva_numero`: una mappa di chiusura la sostituisce solo l'import di un admin, mai quello di un partner (trovato dal controllo automatico del 4 dicembre 2026: la data di scaricamento la manda il telefono, e senza questa regola chi sta sopra poteva salvare su un downline numeri finti di un mese chiuso con una data dopo la fine del mese e bloccarli per sempre; l'import dell'admin rimette sempre a posto). Secondo controllo automatico (stesso giorno): il blocco «già presente» vale solo per una mappa di chiusura importata dalla persona stessa o da un admin; quella salvata su di lei da un altro partner (non admin) la può sostituire con la propria mappa, così nessun partner blocca i numeri di un altro. Resta che una data finta su un file proprio vale per la propria parte finché l'admin non importa la mappa di chiusura (il promemoria dell'admin lo ricorda). Provato in `tests_rls.sql`: admin e downline, nessun dato e nessun avviso cambiati, la data finta di un partner non tocca la mappa di chiusura del downline (il test fallisce senza la correzione), il downline corregge una chiusura salvata su di lui da un altro partner e dopo quel partner non la cambia più. |
| **Promemoria dell'import solo admin (077 e app)** | Nessuna tabella e nessun permesso nuovi: `notifiche_da_inviare` cambia con «create or replace» e la stessa firma (solo `service_role`) e perde soltanto una frase. Il promemoria nell'app usa solo i numeri della propria mappa già letti (`numeri_mese` con la RLS di sempre) e il campo `is_admin` del proprio profilo: non mostra dati di altri; testo fisso con il nome del mese. |
| **Piano in agenda = invito (app)** | Nessuna regola nuova nel database: l'invito lo segna l'app con la stessa `nuoviPassi` di sempre, quindi passa per la RLS e per `passi_prima` (solo il proprietario della persona). Testi fissi, niente dati scritti dall'utente nell'HTML nuovo. Controllo rapido del 27 novembre 2026: a posto. |
| **Ora del prossimo passo (040)** | `persone.prossima_ora` si scrive solo sulle proprie persone (stessa regola di `prossima_data`). L'avviso 30 minuti prima lo compone solo il server, senza nome («una persona della tua Lista» / «un tuo cliente»); l'indirizzo ha solo l'id della persona, che si apre solo nell'app del proprietario. |
| **Poteri da admin e ritocchi (043)** | Nuovo link personale, blocco dell'app, «Togli» e codici tolti: l'admin li usa solo nel suo gruppo (sé e la sua downline). Impostazioni, tappe e livelli percentuali si leggono solo con un profilo (la pagina d'ingresso riceve le qualifiche da `invito_aperto`, solo con un invito aperto). Il punto di partenza (qualifica, percentuale, mese, pagamenti) si scrive solo con `modifica_partenza`. Un telefono si iscrive alle notifiche solo con un servizio ufficiale (Google, Apple, Mozilla, Microsoft: vincolo sul database e controllo nella Edge Function, che non manda richieste altrove); la notifica di prova al massimo una volta al minuto e 10 al giorno (`notifiche_prova_ok`, solo per il server). Le regole di accesso calcolano `my_partner_id()` una volta per richiesta; indici su tutte le chiavi esterne. |
| **Conferma e blocco (027, 033)** | Chi entra è "in attesa della mappa" finché il suo codice Amway non compare in un report importato dalla sua upline: i suoi dati non salgono. Solo il suo sponsor diretto e l'admin possono toglierlo (`togli_dalla_struttura`, controllo nel database): si cancellano profilo e dati, il codice non rientra finché un admin non lo sblocca, i suoi telefoni vedono "accesso tolto". L'admin blocca l'app (`blocca_app`): `my_partner_id()` non risponde più per un profilo bloccato, quindi la RLS non restituisce niente e nessuna funzione lavora. Nessuno può scrivere `confermato_il` o `bloccato_il` dall'app. |
| **Listino (028)** | Tabella `listino` con RLS: lettura solo con `my_partner_id()` (utenti dell'app non bloccati), scrittura solo `sono_admin()`, nessuna cancellazione (i prodotti usciti diventano non attivi). Il PDF Amway si legge sul telefono dell'admin con pdf.js (da jsDelivr, versione fissa 3.11.174 con controllo d'integrità SRI, senza eval né worker esterni) e non si salva. `catalogo.js` tolto dal repository pubblico (resta nella storia di GitHub finché non si chiede la pulizia). |
| **Solo Italia (045, 047)** | Dalla mappa si salvano solo le righe con Paese = Italia: l'app scarta le righe estere e al database non arriva niente di loro (047; `p_esteri` resta solo per le app vecchie ed è ignorato, non nasconde e non cancella). Telefono, email, indirizzo e data di rinnovo della mappa non si leggono mai. |
| **La mappa del mese (046)** | `importa_mappa` rifiuta una mappa di un mese futuro, più vecchio di 24 mesi o precedente a quella che ha messo chi importa al suo posto (`mappa_vecchia`): quella si salva solo come numeri. `partners.mappa_mese` è in sola lettura. |
| **Chi esce dalla mappa (050)** | Chi non è più nella mappa non lo vede più nessuno (`vedo`, `struttura_visibile`); se usa l'app, `my_partner_id()` lo blocca (`blocco_mappa`) e `stato_accesso` dice `fuori_mappa`. Si segna fuori solo chi è nella downline di chi importa e non è nel file; un admin mai. La cancellazione dopo 12 mesi la fa solo il server (`pulisci_fuori_mappa`, non chiamabile dall'app), contando dall'ora del server (`fuori_mappa_il`). |
| **Perimetro dell'import (049)** | `importa_mappa` accetta una riga solo se il suo sponsor è chi importa, una riga già accettata dello stesso file o una persona della sua downline: un file modificato non tocca altre linee. Chi importa deve avere il codice Amway della riga di livello 1 (048). La vecchia `importa_rete` non esiste più. |
| **Ordine degli import (051)** | Nello stesso mese i numeri e le posizioni li cambia sempre la mappa dell'admin; quella di un partner solo se scaricata dopo quella in vigore (`salva_numero` confronta `dati_al`). Rientrando nella mappa si toglie solo il blocco della mappa, mai quello di un admin (`bloccato_da`). Chi segna una persona fuori dalla mappa resta scritto (`fuori_mappa_da`). Rischio noto, scelta di Stefano: ogni partner che importa può far uscire (e bloccare) chi usa l'app nella sua downline omettendolo dal file; si rimedia reimportando la mappa giusta entro 12 mesi. |
| **Gruppo di un Platino senza app (052)** | `crea_invito_platino` solo per un admin, solo nella sua downline e solo nel gruppo di un Platino «nascosto» (senza app, linee nascoste nella mappa); chi è già nella mappa usa l'invito di sempre. Chi entra così (`area_platino`) può importare la sua mappa anche se in attesa; la regola del codice della riga 1 (048) e il perimetro (049) valgono anche per lui. Le funzioni di appoggio non si chiamano dall'app. |
| **Cerchie della Lista (053)** | `cerchie` e `persone_cerchie` si vedono e si cambiano solo dal proprietario (RLS su `proprietario = my_partner_id()`); per mettere una persona in una cerchia persona e cerchia devono essere tutte e due mie. Né l'upline né gli admin le vedono. Colonne scrivibili limitate (`nome`; `persona_id`, `cerchia_id`); nome da 1 a 40 caratteri, unico per proprietario. Cancellando la cerchia o la persona si cancella solo il legame. |
| **Cerchie dei Clienti (054)** | Stesse regole della 053. In più la colonna `tipo` (`lista` o `clienti`, controllata nel database) si sceglie solo creando la cerchia: non è tra le colonne aggiornabili. |
| **Contatti dopo 24 mesi (055)** | Le persone di Lista, Target e Clienti si cancellano 24 mesi dopo l'ultima cosa fatta su di loro (inserimento, modifica, passo, ordine: la più recente); ogni passo fa ripartire il conteggio. La cancellazione la fa solo il server ogni notte (`pulisci_contatti_scaduti`, 055b, non chiamabile dall'app); `contatti_scadenze` (le scadenze di tutti) non si legge dall'app; `contatti_in_scadenza` restituisce solo le **mie** persone che scadono entro 30 giorni, per l'avviso nella Lista. I numeri già contati restano. |
| **Niente cancellazioni** | Dall'app nessuno può cancellare persone (neanche gli admin): si possono solo nascondere. Eccezione: la pulizia della notte cancella chi è fuori dalla mappa da 12 mesi (050). La cancellazione per diritto all'oblio si fa dall'SQL Editor (`ADMIN.md`). |
| **GitHub, storia** | 17 ottobre 2026: la storia del repository è stata riscritta per togliere ogni dato reale (nomi, codici Amway, numeri, codice d'invito, email dell'autore dei commit). |
| **Tabelle nuove** | Da ottobre 2026 Supabase non dà più permessi automatici alle tabelle nuove: in Growup ogni tabella nasce con `revoke all` e i `grant` espliciti nella stessa migrazione, più la RLS. |
| **Copia di sicurezza** | La scarica solo un admin; contiene i dati per ripristinare tutto (compresi gli ordini e le correzioni scritti a mano), ma **non** il «perché» dell'obiettivo, le email né l'impronta delle chiavi d'accesso (042); mai le liste, il Target, i clienti, la Guida, il Seguimi e gli ordini della bozza. Va tenuta in una cartella privata di Google Drive. |
| **Chi è in attesa (042)** | Di chi usa l'app ma non è ancora nella mappa, l'upline riceve solo il nome (`in_attesa`), non il codice Amway. L'anteprima dell'import lo riconosce con `attesa_nel_report`: l'app manda i codici del report che si sta importando e il database risponde solo per le persone in attesa del proprio gruppo che sono in quel report; al massimo 30 richieste e 20.000 codici al giorno per partner, una richiesta alla volta (`attesa_richieste`, solo per il server), così i codici non si possono provare a caso. |

## Controlli fatti

- 3 novembre 2026: terzo controllo completo, con la privacy (vedi in cima). Font e libreria Supabase portati nell'app.
- 28 ottobre 2026: secondo controllo completo (codice, RLS sul database vero, interfaccia) e gruppi A-D di correzioni (041-043).
  Resta l'avviso «pg_net nello schema public»: spostarlo vuol dire toglierlo e rimetterlo, con il rischio di fermare le
  notifiche, e non espone niente.
- Supabase Security Advisor: nessun problema reale (gli avvisi sulle funzioni sono voluti: ognuna controlla chi la
  chiama; quelli su `cron` riguardano tabelle interne non esposte).
- Permessi di ogni tabella e funzione per "anon" (chi non è entrato) e "authenticated": vedi la query in fondo.
- `supabase/tests_rls.sql`: visibilità, scritture, funzioni da admin, import, inviti → TUTTI I CONTROLLI SUPERATI.
- Test dell'interfaccia: nome con codice HTML mostrato come testo, Content Security Policy presente.
- Repository: nessun file CSV/Excel/JSON di dati nella storia; dati reali tolti dai file (sostituiti con dati inventati).

## Da fare (decisioni e impostazioni)

- [x] Limite "anonymous sign-ins" (30/ora per indirizzo) e provider Email spento in Supabase.
- [x] Captcha nell'app; account Cloudflare con verifica in due passaggi.
- [x] Captcha acceso in Supabase → Authentication → Attack Protection (Turnstile + Secret Key), provato sul
      telefono in incognito il 17 ottobre 2026.
- [ ] **Verifica in due passaggi** sugli account GitHub, Supabase e Google (Drive delle copie).
- [ ] Copie di sicurezza in una cartella **privata** di Google Drive.
- ~~Rischio residuo noto: chi ha un link d'invito di qualcuno sopra una persona importata e conosce il suo codice Amway
  potrebbe entrare al suo posto.~~ Chiuso il 28 ottobre 2026 (041): il controllo del 28 ottobre ha mostrato che l'impostore
  sarebbe stato subito confermato e avrebbe visto tutto il gruppo di quella persona. Ora si entra solo con un invito
  personale, creato da chi sta sopra, con nome e codice fissati da lui.

## Query di controllo dei permessi (SQL Editor)

```sql
select p.proname, has_function_privilege('anon', p.oid, 'execute') as anon,
       has_function_privilege('authenticated', p.oid, 'execute') as utenti
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' order by anon desc, utenti desc, proname;

select c.relname, c.relrowsecurity as rls, has_table_privilege('anon', c.oid, 'select') as anon_legge
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' order by c.relname;
```
Risultato atteso: `anon` solo su `invito_aperto` e `invito_target_aperto`; `rls` vero e `anon_legge` falso su tutte le tabelle.
