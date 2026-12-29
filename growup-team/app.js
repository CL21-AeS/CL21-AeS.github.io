/* ============================================================
   GROWUP TEAM — Fase 1
   Si entra senza email: con il link d'invito dello sponsor la prima volta, poi con il
   proprio LINK PERSONALE (…/#chiave=…), che si tiene su WhatsApp o Telegram.
   "La mia settimana" (contatti e piani), "Il mio mese" (VP e clienti),
   + Contatto / + Piano / + Ordine, il percorso base (visione Argento e tappa attuale)
   e "La mia struttura", dove si aggiungono a mano le persone che non usano l'app.
   I dati stanno in Supabase; la sicurezza sta nella RLS (supabase/002_rls.sql).
   ============================================================ */
(function(){
"use strict";

const CFG = window.GROWUP_CONFIG || {};
const TZ = "Europe/Rome";
const CHIAVE_INVITO = "growup-team.invito";
const CHIAVE_LOCALE = "growup-team.chiave";
const CHIAVE_SALVATA = "growup-team.chiave-salvata";
const CHIAVE_INSTALLA_NO = "growup-team.installa-no";
const CHIAVE_ULTIMA_COPIA = "growup-team.ultima-copia";
const CHIAVE_RISPOSTA_T = "growup-team.risposta-target";
const CHIAVE_MIEI_EXP = "experience.miei";           // i miei inviti di Experience, per l'anteprima della landing (090)
const CHIAVE_LISTINO = "growup-team.listino";          // l'ultimo listino letto, per cercare i prodotti anche con poco segnale
const CHIAVE_WA = "growup-team.whatsapp";              // il mio numero WhatsApp (solo su questo telefono) per le risposte del Target  // risposte Target aperte prima di entrare
const FORMA_CODICE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
const FORMA_CHIAVE = /^[0-9a-f]{32}$/;
const PIN = [3, 6, 9, 12, 15, 18, 21];   // percentuali raggiungibili anche senza qualifica Bronze
const TAPPE_DI_PERCORSO = ["primo_ordine", "primi_clienti"];   // tappe, non qualifiche: non si dichiarano
const PROPOSTA_BASE = { contatti:10, piani:3, vp_mese:100 };

/* ---- 1. Accesso ai dati: tutto passa da qui ----
   I test sostituiscono questo oggetto con window.GROWUP_API. */
function creaApi(){
  if(window.GROWUP_API) return window.GROWUP_API;
  if(!CFG.supabaseUrl || !CFG.supabaseKey || !window.supabase) return null;
  const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {
    auth:{ persistSession:true, autoRefreshToken:true, detectSessionInUrl:false }
  });
  const q = async p => { const { data, error } = await p; if(error) throw error; return data; };
  return {
    session:      async () => (await sb.auth.getSession()).data.session,
    signInAnon:   captchaToken => q(sb.auth.signInAnonymously(captchaToken ? { options:{ captchaToken } } : undefined)),
    signOut:      () => sb.auth.signOut(),
    /* 041: l'invito personale. Senza accesso si chiede solo se il link è aperto (e i nomi, solo se lo è) */
    invitoAperto: codice => q(sb.rpc("invito_aperto", { p_codice:codice })),
    inviti:       () => q(sb.from("inviti").select("id,nome,codice_amway,creato_il,scade_il,annullato_il,usato_il,usato_da").order("creato_il", { ascending:false })),
    creaInvito:   (nome, codice) => q(sb.rpc("crea_invito", { p_nome:nome, p_codice_amway:codice })),
    /* 052: solo admin, nel gruppo di un Platino che non usa l'app: sotto di lui (sotto) o sopra chi usa l'app (sopraDi) */
    creaInvitoPlatino: (nome, codice, sotto, sopraDi) => q(sb.rpc("crea_invito_platino",
      { p_nome:nome, p_codice_amway:codice, p_sotto:sotto || null, p_sopra_di:sopraDi || null })),
    annullaInvito: id => q(sb.rpc("annulla_invito", { p_invito:id })),
    rigeneraInvito: id => q(sb.rpc("rigenera_invito", { p_invito:id })),
    collega:      () => q(sb.rpc("collega_profilo")),
    entra:        chiave => q(sb.rpc("entra_con_chiave", { p_chiave:chiave })),
    join:         args => q(sb.rpc("entra_con_invito", args)),
    cambiaChiave: () => q(sb.rpc("cambia_chiave")),
    accettaPrivacy: pid => q(sb.from("partners").update({ privacy_accettata_il:new Date().toISOString() }).eq("id", pid)),
    /* 059: date del primo incontro con lo sponsor e della partenza completata (solo la propria riga) */
    aggiornaMio: (pid, campi) => q(sb.from("partners").update(campi).eq("id", pid)),
    /* io e tutta la mia downline: la RLS restituisce solo quella */
    /* io e chi vedo, ognuno sotto il primo sopra di lui che vedo (struttura "ricucita" nel database) */
    struttura:    () => q(sb.rpc("struttura_visibile")),
    /* chi è da confermare dal report Amway e chi è bloccato (per chi vedo) */
    accessiStruttura: () => q(sb.rpc("accessi_struttura")),
    /* la data di ingresso (dalla mappa) di chi vedo: serve al filtro «Nuovi» del Gruppo */
    ingressi:     () => q(sb.from("partners").select("id, data_iscrizione")),
    statoAccesso: () => q(sb.rpc("stato_accesso")),
    togliDallaStruttura: pid => q(sb.rpc("togli_dalla_struttura", { p_partner:pid })),
    bloccaApp:    (pid, blocca) => q(sb.rpc("blocca_app", { p_partner:pid, p_blocca:blocca })),
    codiciTolti:  () => q(sb.rpc("codici_tolti_elenco")),
    sbloccaCodice: codice => q(sb.rpc("sblocca_codice", { p_codice:codice })),
    modificaPartenza: args => q(sb.rpc("modifica_partenza", args)),
    impostaProssima: chiave => q(sb.rpc("imposta_prossima_qualifica", { p_chiave:chiave })),
    prossime:     () => q(sb.rpc("prossime_qualifiche")),
    mesiReport:   pid => q(sb.rpc("mesi_qualifica", { p_partner:pid })),
    salvaReportPassato: args => q(sb.rpc("salva_report_passato", args)),
    preferiti:    () => q(sb.from("preferiti").select("preferito_id")),
    copiaDati:    () => q(sb.rpc("copia_dati")),
    /* il primo obiettivo: il proprio per intero; del gruppo solo cifra e data (il perché resta personale) */
    obiettivo:    pid => q(sb.from("obiettivi").select("cifra_mese,entro,perche").eq("partner_id", pid).maybeSingle()),
    salvaObiettivo: o => q(sb.from("obiettivi").upsert(o)),
    obiettiviGruppo2: () => q(sb.rpc("obiettivi_gruppo")),
    aggiungiPreferito: (io, pid) => q(sb.from("preferiti").insert({ partner_id:io, preferito_id:pid })),
    togliPreferito: (io, pid) => q(sb.from("preferiti").delete().eq("partner_id", io).eq("preferito_id", pid)),
    /* ultime 4 settimane di me e della mia downline (la RLS restituisce solo quelle) */
    attivitaGruppo: dal => q(sb.from("activities").select("partner_id,tipo,quantita,vp,data,inserito_il").gte("data", dal)),
    obiettiviGruppo: dal => q(sb.from("goals").select("partner_id,settimana,obiettivo_contatti,obiettivo_piani").gte("settimana", dal)),
    obiettiviMeseGruppo: dal => q(sb.from("monthly_goals").select("partner_id,mese,obiettivo_vp").gte("mese", dal)),
    nuovaChiavePer: pid => q(sb.rpc("nuova_chiave_per", { p_partner:pid })),
    /* codice Amway Partner: il mio o di una persona che ho importato */
    impostaCodice: (pid, codice) => q(sb.rpc("imposta_codice_amway", { p_partner:pid, p_codice:codice })),
    /* import della rete dal report Amway: le persone importate le vede solo chi le importa */
    /* 033: una sola struttura, la mappa Amway: l'import aggiorna tutto il mio gruppo, vince il report più aggiornato */
    importaMappa: a => q(sb.rpc("importa_mappa", a)),
    salvaMesePassato: a => q(sb.rpc("salva_mese_passato", a)),
    /* 072: la fotografia dei mesi chiusi: quali mesi ci sono e la fotografia di un mese (io e la parte sotto di me) */
    fotografieMie: () => q(sb.rpc("fotografie_mie")),
    fotografia: mese => q(sb.rpc("fotografia_mese", { p_mese:mese })),
    inAttesa:     () => q(sb.rpc("in_attesa")),
    /* 042: chi è in attesa ed è nel report che sto importando (il codice torna solo se era già nel file) */
    attesaNelReport: codici => q(sb.rpc("attesa_nel_report", { p_codici:codici })),
    /* 063: i miei numeri ufficiali dalle mappe: gli unici VP dell'app */
    mioReport:    (pid, dal) => q(sb.from("numeri_mese").select("mese,vpp,vpg,percentuale,linee,dati_al,importato_da").eq("partner_id", pid).gte("mese", dal)),
    /* i mesi delle mappe di chi vedo dalla percentuale di Bronze Foundation in su (Path to Bronze e prossima tappa vera) */
    mesiNove:     pct => q(sb.from("numeri_mese").select("partner_id,mese,vpp,vpg,percentuale,linee").gte("percentuale", pct)),
    /* 063: la data della mappa di ogni persona che vedo (solo date, per la scheda partner) */
    dateMappe:    dal => q(sb.from("numeri_mese").select("partner_id,mese,dati_al").gte("mese", dal)),
    /* 073: il primo ordine salvato una volta sola (la prima mappa con VP dal mese di iscrizione), mio e di chi vedo */
    primiOrdini:  () => q(sb.from("primi_ordini").select("partner_id,mese,vpp,dati_al")),
    /* 034 e 063: le bozze d'ordine (anche più di una, con un nome e un cliente) e lo storico dei miei ordini (solo miei, RLS) */
    ordiniMiei:   () => q(sb.from("ordini_personali").select("*").order("creato_il")),
    righeMie:     () => q(sb.from("righe_ordine_personale").select("*")),
    nuovaBozzaMia: (id, campi) => q(sb.from("ordini_personali").insert(Object.assign({ id }, campi || {}))),
    aggiornaBozzaMia: (id, campi) => q(sb.from("ordini_personali").update(campi).eq("id", id)),
    nuovaRigaMia: riga => q(sb.from("righe_ordine_personale").insert(riga)),
    quantitaMia:  (id, quantita) => q(sb.from("righe_ordine_personale").update({ quantita }).eq("id", id)),
    togliRigaMia: id => q(sb.from("righe_ordine_personale").delete().eq("id", id)),
    togliOrdineMio: id => q(sb.from("ordini_personali").delete().eq("id", id)),
    confermaOrdine: (id, data) => q(sb.rpc("conferma_ordine", { p_ordine:id, p_data:data })),
    /* 035: la Guida per l'azione (numeri scritti, obiettivi e spunte: solo miei) */
    guidaConteggi: mese => q(sb.rpc("guida_conteggi", { p_mese:mese })),
    numeriCl21:   () => q(sb.from("numeri_cl21").select("app_cl21,training_day,convention")),
    salvaNumeriCl21: r => q(sb.from("numeri_cl21").upsert(r, { onConflict:"partner_id" })),
    guidaObiettivi: () => q(sb.from("guida_obiettivi").select("chiave,a_settimana")),
    salvaGuidaObiettivo: (chiave, n) => q(sb.from("guida_obiettivi").upsert({ chiave, a_settimana:n }, { onConflict:"partner_id,chiave" })),
    guidaFatti:   dal => q(sb.from("guida_fatti").select("chiave,giorno").gte("giorno", dal)),
    segnaFatto:   (chiave, giorno) => q(sb.from("guida_fatti").insert({ chiave, giorno })),
    togliFatto:   (chiave, giorno) => q(sb.from("guida_fatti").delete().eq("chiave", chiave).eq("giorno", giorno)),
    /* 036: Seguimi giorno per giorno (solo mio; all'upline solo i numeri, se lo condivido) */
    seguimi:      () => q(sb.from("seguimi").select("attivo,condividi")),
    salvaSeguimi: r => q(sb.from("seguimi").upsert(r, { onConflict:"partner_id" })),
    seguimiGiorni: dal => q(sb.from("seguimi_giorni").select("giorno,azioni,proposte,fatte,per_tipo").gte("giorno", dal).order("giorno")),
    salvaSeguimiGiorno: r => q(sb.from("seguimi_giorni").upsert(r, { onConflict:"partner_id,giorno" })),
    /* 039: notifiche */
    chiaveNotifiche: () => q(sb.rpc("chiave_pubblica_notifiche")),
    salvaTelefono: async t => { await q(sb.from("notifiche_telefoni").delete().eq("endpoint", t.endpoint)); return q(sb.from("notifiche_telefoni").insert(t)); },
    togliTelefono: endpoint => q(sb.from("notifiche_telefoni").delete().eq("endpoint", endpoint)),
    salvaPreviste: righe => q(sb.from("notifiche_previste").upsert(righe, { onConflict:"partner_id,giorno" })),
    notificaProva: async () => { const { data, error } = await sb.functions.invoke("invia-notifiche", { body:{ prova:true } }); if(error) throw error; return data; },
    seguimiDi:    pid => q(sb.rpc("seguimi_di", { p_partner:pid })),
    /* 037: l'Analisi della persona (numeri dei report) e i dati che un partner condivide (mai nomi) */
    analisiPersona: pid => q(sb.rpc("analisi_persona", { p_partner:pid })),
    datiCondivisi: pid => q(sb.rpc("dati_condivisi", { p_partner:pid })),
    esclusi:      () => q(sb.from("esclusi_import").select("codice")),
    /* persone nascoste dalla mia struttura (i loro VP contano lo stesso) */
    nascosti:     () => q(sb.from("nascosti").select("nascosto_id")),
    nascondi:     (io, pid) => q(sb.from("nascosti").insert({ partner_id:io, nascosto_id:pid })),
    mostra:       (io, pid) => q(sb.from("nascosti").delete().eq("partner_id", io).eq("nascosto_id", pid)),
    nascondiTanti:(io, ids) => q(sb.from("nascosti").insert(ids.map(id => ({ partner_id:io, nascosto_id:id })))),
    persone:      () => q(sb.from("persone").select("*")),
    passi:        () => q(sb.from("passi").select("*")),
    nuovePersone: righe => q(sb.from("persone").insert(righe)),
    /* 053: le cerchie della Lista (solo mie) */
    cerchie:      () => q(sb.from("cerchie").select("id, nome, tipo, creato_il")),
    personeCerchie: () => q(sb.from("persone_cerchie").select("persona_id, cerchia_id")),
    nuovaCerchia: (id, nome, tipo) => q(sb.from("cerchie").insert({ id, nome, tipo })),
    rinominaCerchia: (id, nome) => q(sb.from("cerchie").update({ nome }).eq("id", id)),
    cancellaCerchia: id => q(sb.from("cerchie").delete().eq("id", id)),
    inCerchia:    righe => q(sb.from("persone_cerchie").insert(righe)),
    fuoriCerchia: (persona, cerchia) => q(sb.from("persone_cerchie").delete().eq("persona_id", persona).eq("cerchia_id", cerchia)),
    modificaPersona: (id, campi) => q(sb.from("persone").update(campi).eq("id", id)),
    cancellaPersona: id => q(sb.from("persone").delete().eq("id", id)),
    nuoviPassi:   righe => q(sb.from("passi").insert(righe)),
    cancellaPasso: id => q(sb.from("passi").delete().eq("id", id)),
    invitiTarget: () => q(sb.from("inviti_target").select("*")),
    nuovoInvito:  riga => q(sb.from("inviti_target").insert(riga)),
    aggiornaInvito: (id, campi) => q(sb.from("inviti_target").update(campi).eq("id", id)),
    cancellaInvito: id => q(sb.from("inviti_target").delete().eq("id", id)),
    invitoTargetAperto: id => q(sb.rpc("invito_target_aperto", { p_id:id })),
    ordini:       () => q(sb.from("ordini").select("*")),
    righeOrdini:  () => q(sb.from("righe_ordine").select("*")),
    durate:       () => q(sb.from("durate").select("codice, giorni")),
    /* il listino Amway: lo leggono gli utenti dell'app, lo scrive solo l'admin (RLS) */
    listino:      () => q(sb.from("listino").select("codice, nome, formato, categoria, prezzo_cliente, prezzo_partner, vp, attivo").order("nome").range(0, 4999)),
    salvaListino: righe => q(sb.from("listino").upsert(righe, { onConflict:"codice" })),
    nuovoOrdine:  riga => q(sb.from("ordini").insert(riga)),
    nuoviOrdini:  righe => q(sb.from("ordini").insert(righe)),
    nuoveRighe:   righe => q(sb.from("righe_ordine").insert(righe)),
    aggiornaOrdine: (id, campi) => q(sb.from("ordini").update(campi).eq("id", id)),
    cancellaOrdine: id => q(sb.from("ordini").delete().eq("id", id)),
    cancellaRighe: ordineId => q(sb.from("righe_ordine").delete().eq("ordine_id", ordineId)),
    salvaDurata:  async (codice, giorni) => {
      const r = await q(sb.from("durate").update({ giorni }).eq("codice", codice).select("codice"));
      if(!r || !r.length) await q(sb.from("durate").insert({ codice, giorni }));
    },
    numeriPersone: pid => q(sb.rpc("numeri_persone", { p_partner:pid })),
    /* 060: i numeri della partenza (senza argomento: chi ho invitato io) e chi ho tolto con la × */
    partenze:     pid => q(sb.rpc("partenze", pid ? { p_partner:pid } : {})),
    /* 067: le caselle della strategia, solo mie (RLS) */
    caselle:      () => q(sb.from("strategia_caselle").select("posizione,tipo,persona_id,linea_id,creato_il").order("posizione")),
    salvaCaselle: righe => q(sb.from("strategia_caselle").upsert(righe, { onConflict:"partner_id,posizione" })),
    togliCaselleDa: n => q(sb.from("strategia_caselle").delete().gt("posizione", n)),
    /* 078: le linee nascoste dallo schema «La tua struttura reale», solo mie (RLS) */
    lineeNascoste: () => q(sb.from("schema_linee_nascoste").select("persona_id")),
    nascondiLinea: id => q(sb.from("schema_linee_nascoste").insert({ persona_id:id })),
    mostraLinea:   id => q(sb.from("schema_linee_nascoste").delete().eq("persona_id", id)),
    /* 064: solo sì/no (gli id) per i nuovi con il primo ordine confermato che la mappa non mostra ancora */
    ordiniInAttesa: pid => q(sb.rpc("ordini_in_attesa", pid ? { p_partner:pid } : {})),
    partenzaTolti: () => q(sb.from("partenza_tolti").select("nuovo_id,fase")),
    togliPartenza: (nuovo_id, fase) => q(sb.from("partenza_tolti").upsert({ nuovo_id, fase }, { onConflict:"partner_id,nuovo_id" })),
    rimettiPartenza: nuovo_id => q(sb.from("partenza_tolti").delete().eq("nuovo_id", nuovo_id)),
    /* 082: «I miei nuovi» (righe solo mie: chi seguo come nuovo e i passi che segno a mano per chi non ha l'app) */
    nuoviSeguiti: () => q(sb.from("nuovi_seguiti").select("partner_id,dal,tolto_il,perche,perche_nota,incontro,lista,piano,cliente")),
    seguiNuovo: partner_id => q(sb.from("nuovi_seguiti").insert({ partner_id })),
    aggiornaNuovo: (partner_id, campi) => q(sb.from("nuovi_seguiti").update(campi).eq("partner_id", partner_id)),
    /* 083: «Ha pagato l'iscrizione»: la vedono la persona, lo sponsor e l'upline; la segnano e la tolgono solo sponsor e upline */
    iscrizioniPagate: () => q(sb.from("iscrizioni_pagate").select("partner_id,segnata_da,segnata_il")),
    segnaIscrizione: partner_id => q(sb.from("iscrizioni_pagate").insert({ partner_id })),
    annullaIscrizione: partner_id => q(sb.from("iscrizioni_pagate").delete().eq("partner_id", partner_id)),
    /* 085: i «Fatto» della scheda Oggi (righe solo mie: la persona, il tipo di motivo, «fatto» o «visto» e il giorno) */
    oggiFatti: () => q(sb.from("oggi_fatti").select("partner_id,motivo,cosa,giorno")),
    segnaOggiFatto: r => q(sb.from("oggi_fatti").insert({ partner_id:r.partner_id, motivo:r.motivo, cosa:r.cosa, giorno:r.giorno })),
    cambiaOggiFatto: r => q(sb.from("oggi_fatti").update({ giorno:r.giorno }).match({ partner_id:r.partner_id, motivo:r.motivo, cosa:r.cosa })),
    togliOggiFatto: r => q(sb.from("oggi_fatti").delete().match({ partner_id:r.partner_id, motivo:r.motivo, cosa:r.cosa })),
    /* 088: Experience è accesa per me? (l'interruttore sta nel database: dal telefono si può solo chiedere) */
    experienceAttiva: () => q(sb.rpc("experience_attiva")),
    /* 089: gli inviti di Experience (righe solo mie); si creano e si segnano solo con le funzioni */
    experienceInviti: () => q(sb.from("experience_inviti").select("id,persona_id,codice,saluto,firma,numero,segno,creato_il,inviato_il,aperto_il")),
    /* 090, 093: chi ha finito le domande, con le risposte, e «L'ho aperto io» */
    experienceRisposte: () => q(sb.from("experience_risposte").select("id,persona_id,invito_id,finito_il,girato,nome_scritto,contatto_scritto,social_scritto,gia_in_lista,visto_il,creato_il,risposte,versione,consenso_il")),
    /* 094: le persone di Experience (righe solo mie), separate dalla Lista */
    experiencePersone: () => q(sb.from("experience_persone").select("id,nome,contatto,social,fonte,origine,note,creato_il,aggiornato_il")),
    experienceModifica: (id, campi) => q(sb.from("experience_persone").update(campi).eq("id", id)),
    experienceTogli: id => q(sb.from("experience_persone").delete().eq("id", id)),
    /* 093, 094: «È una persona che ho già qui»: resta la seconda */
    experienceUnisci: (da, a) => q(sb.rpc("experience_unisci", { p_da:da, p_a:a })),
    /* 091: «Fatto» su una persona nuova arrivata dal link girato */
    experienceVisto: id => q(sb.rpc("experience_visto", { p_risposta:id })),
    experienceRiapri: id => q(sb.rpc("experience_riapri", { p_invito:id })),
    experienceCrea: (persona, nome, firma, numero) => q(sb.rpc("experience_crea", { p_persona:persona, p_nome:nome, p_firma:firma, p_numero:numero })),
    /* 095: il numero cambiato o tolto vale anche per gli inviti già fatti con quello */
    experienceNumero: (vecchio, nuovo) => q(sb.rpc("experience_numero", { p_vecchio:vecchio, p_nuovo:nuovo })),
    experienceInviato: id => q(sb.rpc("experience_inviato", { p_invito:id })),
    experienceSaluto: (id, saluto) => q(sb.from("experience_inviti").update({ saluto }).eq("id", id)),
    contattiInScadenza: () => q(sb.rpc("contatti_in_scadenza")),
    mostraTanti:  (io, ids) => q(sb.from("nascosti").delete().eq("partner_id", io).in("nascosto_id", ids)),
    stages:       () => q(sb.from("stage_requirements").select("*").order("ordine")),
    settings:     () => q(sb.from("settings").select("chiave,valore")),
    /* la settimana e il mese in corso per intero; ordini e clienti di sempre (servono alle tappe) */
    activities:   (pid, dal) => q(sb.from("activities").select("*").eq("partner_id", pid)
                    .or(`data.gte.${dal},tipo.in.(ordine,rettifica,cliente)`).order("inserito_il")),
    addActivity:  row => q(sb.from("activities").insert(row).select().single()),
    deleteActivity: id => q(sb.from("activities").delete().eq("id", id)),
    lastGoal:     (pid, finoA) => q(sb.from("goals").select("*").eq("partner_id", pid)
                    .lte("settimana", finoA).order("settimana", { ascending:false }).limit(1)),
    saveGoal:     row => q(sb.from("goals").upsert(row, { onConflict:"partner_id,settimana" }).select().single()),
    lastMonthGoal: (pid, finoA) => q(sb.from("monthly_goals").select("*").eq("partner_id", pid)
                    .lte("mese", finoA).order("mese", { ascending:false }).limit(1)),
    /* Fase 2: i numeri del mese di me e della mia downline (calcolati nel database) */
    riepilogo:    mese => q(sb.rpc("riepilogo_mese", { p_mese:mese })),
    livelli:      () => q(sb.from("percent_levels").select("*").order("percentuale")),
    saveMonthGoal: row => q(sb.from("monthly_goals").upsert(row, { onConflict:"partner_id,mese" }).select().single())
  };
}
const api = creaApi();

/* ---- 2. Stato ---- */
const st = {
  fase: "avvio",          // avvio | config | benvenuto | chiave_errata | ingresso | home | errore
  profilo: null,
  chiave: null,           // la chiave del link personale, se questo dispositivo la conosce
  stages: [],
  settings: {},
  att: [],
  goal: null,             // settimana: { obiettivo_contatti, obiettivo_piani, salvato }
  goalMese: null,         // mese: { obiettivo_vp, salvato }
  invito: null,           // il codice dell'invito personale dal link (041)
  invitoInfo: null,       // com'è quell'invito: { stato, nome, da }
  invitiMiei: [],         // gli inviti personali che ho creato (041)
  invitoFatto: null,      // { nome, codice, scade_il }: il link appena creato o rigenerato (si vede solo adesso)
  invitaNome: "",         // il nome già scritto nel foglio «Invita» (dalla scheda del Gruppo)
  invitaCodice: null,     // 10 dicembre 2026: il codice Amway dalla mappa (scheda del Gruppo), non si riscrive
  invitoRiserva: null,    // l'invito lasciato per "entra con il tuo link": si può tornare indietro
  struttura: [],          // io e la mia downline
  accessi: new Map(),     // chi è da confermare o bloccato, tra chi vedo
  ingressi: new Map(),    // la data di ingresso di chi vedo (filtro «Nuovi» del Gruppo)
  lineeNascoste: new Set(), // 078: le mie linee frontali nascoste dallo schema «La tua struttura reale» (solo mie)
  filtroGruppo: "tutti",  // il filtro scelto nel Gruppo
  partenze: [], partenzaTolti: new Map(), partenzaScheda: {},   // consegna 8: i nuovi in partenza
  seguiti: new Map(), seguitiOk: false,   // 082: «I miei nuovi» (partner_id → riga); false se la 082 non c'è ancora
  ordiniAttesa: new Set(),   // 064: i nuovi con il primo ordine confermato in attesa della mappa
  primiOrdini: new Map(),    // 073: il primo ordine salvato di ognuno (la prima mappa con VP), per id
  oggiFatti: new Map(),          // 085: i miei «Fatto» della scheda Oggi e i giorni dei complimenti: "id|motivo|cosa" → giorno
  oggiFattiOk: false,            // 085: caricati dal database (senza, si segna solo in memoria fino alla prossima apertura)
  iscrizioniPagate: new Map(),   // 083: chi ha pagato i 40 € di iscrizione (segno a mano di sponsor e upline), per id
  linkGestito: null,      // { nome, chiave }: nuovo link personale creato dall'admin per chi l'ha perso
  nascosti: new Set(),    // persone nascoste dalla mia struttura (solo loro: chi sta sotto resta)
  persone: [], passi: [], // la mia lista (solo mia) e i suoi passi
  cerchie: [], pc: [],     // le mie cerchie (gruppi della lista) e chi ci sta dentro (053)
  cerchiaLista: null,     // la cerchia scelta nei filtri della Lista
  cerchiaClienti: null,   // la cerchia scelta nei filtri dei Clienti (054: cerchie separate)
  cerchiaAggiungi: null,  // la cerchia del foglio «Aggiungi nomi» (anche appena creata, senza sceglierla nei filtri)
  personaId: null, filtroLista: "tutti",  cercaLista: "", passoTipo: null,
  numeriLista: {},
  schedaPila: [],          // le schede aperte scendendo lungo le linee, per "Indietro"
  schedaDa: null,          // da dove si è aperta la scheda partner (statoPagina): ci si torna chiudendola
  consigliAperti: new Set(),
  prossime: new Map(),     // la prossima qualifica di chi vedo (da Platino in su)
  mesiReport: [],          // i miei numeri dei report degli ultimi 13 mesi (percentuale per i mesi da Argento)
  mesiScheda: {},          // gli stessi, per le schede del gruppo
  mesiNove: new Map(),     // i mesi delle mappe di chi vedo dalla percentuale di Bronze Foundation in su (per persona)
  mesiLinee: new Map(),
  inAttesa: [],            // chi usa l'app nella mia downline ma non è ancora nella mappa (solo il nome)
  attesaReport: [],        // 042: di quelli, chi è nel report che sto importando: { id, nome, codice }    // da Platino in su: i mesi dei report delle mie linee frontali (per Smeraldo, Diamante, Zaffiro)  // "Come arrivarci" aperto (per persona), così resta aperto quando la pagina si ridisegna
  expRisposte: [], cercaUnisci:"", unisciA:null,   // 090: chi ha risposto; 093: la ricerca e la scelta di «È una persona che ho già qui»
  expPersone: [], expPersonaId: null, expDoppio: "",   // 094: le persone di Experience, quella aperta, il numero doppio già segnalato
  expInviti: [], expId: null, expNome: "", expGia: null,   // 089: i miei inviti di Experience, quello aperto, il nome che sto scrivendo e chi c'è già
  experience: false,      // 088: la sezione Experience è accesa per me (lo dice il database; senza risposta: spenta)
  inviti: [], sezPersone: "lista", invitoId: null, archiviatiT: false,  // il Target (solo miei)
  ct: null,               // la pagina del contatto (le otto domande)
  listino: [],            // il listino Amway (dal database; una copia sul telefono)
  ordini: [], righe: [], durate: new Map(), filtroClienti: "tutti",   // i Clienti (solo miei)
  impOrdini: null,         // l'import degli ordini dal sito Amway (anteprima)
  bozza: null, cercaProdotto: "", tipoMsg: "finendo", varianteMsg: 0, durataCodice: null, nuovoCliente: false,        // per la scheda partner: solo i numeri della sua lista
  conNascoste: false,     // struttura completa: le nascoste al loro posto, in grigio
  filtroNascoste: "nascoste", // elenco "Chi vedi": nascoste | visibili
  esclusi: new Set(),     // codici esclusi dagli import
  riep: [],               // numeri del mese in corso: io e la mia downline (riepilogo_mese)
  chiusi: new Set(),
  cerca: "",               // ricerca nella struttura
  preferiti: new Set(),    // persone del gruppo da seguire da vicino
  obiettivo: null,         // il mio primo obiettivo { cifra_mese, entro, perche }
  obiettiviGruppo: new Map(), // cifra e data degli obiettivi del mio gruppo
  espansi: new Set(),      // durante la ricerca: persone di cui mostrare anche il gruppo       // nella struttura: persone con il gruppo richiuso
  gruppo4: { att:[], goals:[], mgoals:[] },  // ultime 4 settimane del gruppo: imbuto ed etichette
  riepPrec: [],           // lo stesso per il mese precedente, finché non è chiuso
  storico: [],            // i miei mesi passati dalle mappe (063: storicoMappe)
  livelli: [],            // soglie delle percentuali
  aiuti: new Set(),       // le spiegazioni aperte con il «?» (ottimizzazione 2)
  passoAperto: null,      // la voce aperta di «Primi passi»
  sezIo: "giorno",        // in Io: "giorno" (Il mio giorno) o "guida" (Verifica, ex Guida)
  guida: { conteggi:{}, cl21:{}, obiettivi:new Map(), fatti:[] },
  seguimi: { attivo:false, condividi:false }, seguimiGiorni: [], seguimiScheda: {},
  analisi: {}, condivisi: {}, analisiId: null,
  analisiChiusi: {},       // i mesi chiusi delle mappe di chi apro nell'analisi (anche prima dell'anno fiscale): linea più forte
  vista: "io",            // pagina della home: "io", "gruppo" (struttura, inviti) o "scheda" (un partner)
  schedaId: null,         // partner aperto nella scheda
  attScheda: [],          // le sue attività (mese aperto)
  target: null,           // per chi sto registrando: null = io; un id = partner senza app che gestisco
  sponsorNome: "",
  errore: "",
  occupato: false,
  sheet: null
};

/* ---- 3. Date, sempre nel fuso di Roma ---- */
const fmtGiorno = new Intl.DateTimeFormat("en-CA", { timeZone:TZ, year:"numeric", month:"2-digit", day:"2-digit" });
const fmtOra = new Intl.DateTimeFormat("it-IT", { timeZone:TZ, hour:"2-digit", minute:"2-digit" });
function oggi(){ return fmtGiorno.format(new Date()); }
function piuGiorni(s, n){ const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0,10); }
function lunedi(s){ const d = new Date(s + "T00:00:00Z"); return piuGiorni(s, -((d.getUTCDay() + 6) % 7)); }
function giorniTra(a, b){ return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5); }
function meseDi(s){ return String(s).slice(0,7); }
function mesiTra(a, b){ const [ya,ma] = a.split("-").map(Number), [yb,mb] = b.split("-").map(Number); return (yb-ya)*12 + (mb-ma); }
const MESI = ["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
function dataIt(s){ const [y,m,d] = s.split("-").map(Number); return `${d} ${MESI[m-1]}${y !== Number(oggi().slice(0,4)) ? " " + y : ""}`; }
function nomeMese(m){ const [y,mm] = m.split("-").map(Number); return `${MESI[mm-1]} ${y}`; }

/* ---- 4. Utilità (come in growup/) ---- */
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }
function num(n){ const x = Math.round((Number(n) || 0) * 100) / 100; const [i, d] = String(x).split("."); return i.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (d ? "," + d : ""); }
function euro(n){ return num(n) + " €"; }
/* prezzi e VP di prodotti e ordini: sempre con due decimali, come nel listino Amway (96,30 € · 18,20 VP) */
function num2(n){ const [i, d] = (Math.round((Number(n) || 0) * 100) / 100).toFixed(2).split("."); return i.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + d; }
function prezzo(n){ return num2(n) + " €"; }
function plur(n, uno, molti){ return n === 1 ? `${n} ${uno}` : `${num(n)} ${molti}`; }
function numIt(v){ return Number(String(v).trim().replace(/\./g, "").replace(",", ".")); }
/* nella versione di prova (prova/) ogni chiave ha «prova.» davanti: sullo stesso telefono l'app vera (il link personale,
   le scelte) non si tocca */
const LOCALE_PREFISSO = window.GROWUP_PROVA ? "prova." : "";
function salvaLocale(k, v){ k = LOCALE_PREFISSO + k; try{ v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); }catch(e){} }
function leggiLocale(k){ try{ return localStorage.getItem(LOCALE_PREFISSO + k); }catch(e){ return null; } }
/* "Stefano e Alessia" resta intero; "Anna Bianchi" diventa "Anna" */
function nomeSaluto(n){ n = String(n || "").trim(); return / e /i.test(n) ? n : n.split(" ")[0]; }

let toastT = null, toastAnnulla = null;
function toast(msg, annulla, ms){
  const t = document.getElementById("toast");
  clearTimeout(toastT);
  toastAnnulla = annulla || null;
  t.innerHTML = `<div class="toast" role="status"><span>${esc(msg)}</span>${annulla ? `<button data-act="annulla">Annulla</button>` : ""}</div>`;
  const el = t.firstElementChild;
  anima(el, [{ opacity:0, transform:"translate(-50%, 18px)" }, { opacity:1, transform:"translate(-50%, 0)" }], VIVACE);
  toastT = setTimeout(() => { anima(el, [{ opacity:1 }, { opacity:0 }], { dur:180 }).then(() => { if(t.firstElementChild === el){ t.innerHTML = ""; toastAnnulla = null; } }); },
    annulla ? 5000 : ms || 3000);
}

const MESSAGGI_ERRORE = {
  chiave_non_valida: "Questo link personale non è valido o è stato sostituito con uno nuovo.",
  codice_non_valido: "Il link d'invito non è valido. Chiedi al tuo sponsor di rimandartelo.",
  profilo_esistente: "Questo telefono è già collegato a un profilo: ricarica la pagina.",
  qualifica_non_valida: "Qualifica non riconosciuta.",
  ordine_vuoto: "La bozza è vuota: aggiungi almeno un prodotto.",
  data_non_valida: "La data dell'ordine non può essere nel futuro.",
  in_attesa: "Sei ancora in attesa della mappa: potrai importare dopo che un report della tua upline ti avrà inserito nella struttura.",
  codice_mancante: "Nel tuo profilo manca il codice Amway: chiedi a Stefano e Alessia di inserirlo, poi importa la tua mappa.",
  percentuale_non_valida: "Percentuale non riconosciuta.",
  posizione_non_valida: "Puoi aggiungere persone solo nel tuo gruppo.",
  nome_mancante: "Scrivi il nome della persona.",
  non_gestito: "Questa persona usa già l'app: entra con il suo link personale.",
  non_autorizzato: "Non puoi farlo per questa persona.",
  partner_inesistente: "Questa persona non c'è più nella struttura.",
  mese_chiuso: "Quel mese è già chiuso: si registrano il mese in corso e il mese precedente.",
  mappa_gia_presente: "Mappa già presente: nessuna novità.",
  codice_amway_usato: "Questo codice Amway è già di un'altra persona nell'app.",
  codice_amway_non_valido: "Il codice Amway è fatto di sole cifre (es. 1234567).",
  codice_amway_mancante: "Scrivi il codice Amway Partner della persona.",
  import_non_valido: "Il file non è stato letto bene: scaricalo di nuovo dal sito Amway e riprova.",
  mappa_vecchia: "C'è già una mappa di un mese più recente: di questo mese si salvano solo i numeri. Scegli di nuovo il file.",
  import_di_altri: "Questo report non è il tuo: ognuno importa il report scaricato dal proprio accesso al sito Amway.",
  invito_non_valido: "Questo link d'invito non è valido. Chiedi a chi ti ha invitato di mandartene uno nuovo.",
  invito_usato: "Questo invito è già stato usato. Se sei tu, entra con il tuo link personale.",
  invito_annullato: "Questo invito è stato annullato. Chiedi a chi ti ha invitato di mandartene uno nuovo.",
  invito_scaduto: "Questo invito è scaduto (vale 7 giorni). Chiedi a chi ti ha invitato di mandartene uno nuovo.",
  troppi_inviti: "Hai già 50 inviti aperti: annulla quelli che non servono e riprova.",
  experience_troppi_inviti: "Hai già creato 30 inviti oggi: riprova domani.",
  experience_non_si_unisce: "Si può unire solo una persona appena arrivata dal link.",
  experience_ha_risposto: "Ha già risposto alle domande: l'invito resta così.",
  firma_mancante: "Scrivi la firma.",
  numero_non_valido: "Controlla il numero.",
  troppe_richieste: "Troppi import oggi: riprova domani.",
  mai_entrato: "Questa persona non è mai entrata in Growup: invitala con «Invitalo in Growup» nella sua scheda del Gruppo.",
  codice_amway_attivo: "Con questo codice Amway c'è già qualcuno che usa l'app: entra con il tuo link personale (quello che ti eri salvato).",
  codice_amway_altra_linea: "Questo codice Amway è nella struttura di un altro gruppo: chiedi un invito a chi ti sta sopra.",
  codice_tolto: "Questo codice Amway è stato tolto dalla struttura: per rientrare chiedi a Stefano e Alessia di sbloccarlo.",
  gia_confermato: "È già confermata dal report Amway: non si può più togliere dalla struttura.",
  non_autenticato: "Sessione scaduta: apri di nuovo il tuo link personale."
};
/* 041: gli errori di «Invita» detti dal punto di vista di chi invita */
function messaggioInvita(e){
  const m = (e && (e.message || e.error_description || e.msg)) || String(e || "");
  if(m.includes("codice_amway_attivo")) return "Con questo codice Amway c'è già qualcuno che usa l'app.";
  if(m.includes("codice_amway_altra_linea")) return "Questa persona è già nella mappa, in un altro gruppo: la può invitare solo chi le sta sopra.";
  if(m.includes("in_attesa")) return "Potrai invitare quando una mappa importata ti avrà messo al tuo posto nella struttura.";
  if(m.includes("codice_tolto")) return "Questo codice Amway è stato tolto dalla struttura: lo può sbloccare solo Stefano e Alessia.";
  if(m.includes("codice_nella_mappa")) return "Questa persona è già nella mappa: invitala con «Invitalo in Growup» nella sua scheda del Gruppo.";
  if(m.includes("non_platino_nascosto")) return "Si può fare solo nel gruppo di un Platino che non usa l'app e che la tua mappa non mostra.";
  return messaggio(e);
}
function messaggio(e){
  const m = (e && (e.message || e.error_description || e.msg)) || String(e || "");
  for(const k in MESSAGGI_ERRORE) if(m.includes(k)) return MESSAGGI_ERRORE[k];
  if(/captcha/i.test(m)) return "Il controllo di sicurezza non è riuscito. Ricarica la pagina e riprova.";
  if(/anonymous/i.test(m)) return "L'accesso senza email non è ancora attivo su Supabase (vedi LEGGIMI, punto 3).";
  if(/rate|too many|seconds/i.test(m)) return "Troppi ingressi ravvicinati dalla stessa rete: aspetta qualche minuto e riprova.";
  if(/fetch|network|failed/i.test(m)) return "Sembra che manchi la connessione. Riprova tra poco.";
  return "Qualcosa non è andato: " + m;
}

/* ---- 5. Link: invito, chiave personale ---- */
function base(){ return location.origin + location.pathname; }
function linkPersonale(){ return st.chiave ? base() + "#chiave=" + st.chiave : ""; }
/* 041: il link dell'invito personale: solo un codice casuale (nome e codice Amway restano nel database) */
function linkInvitoPersonale(codice){ return base() + "#invito=" + codice; }

/* Legge un link (o il solo codice) incollato o arrivato nell'indirizzo. */
function leggiLink(testo){
  const t = String(testo || "").trim();
  const k = t.match(/chiave=([0-9a-fA-F]{32})/) || t.match(/^([0-9a-fA-F]{32})$/);
  if(k) return { chiave:k[1].toLowerCase() };
  const i = t.match(/invito=([0-9a-fA-F]{32})/);
  if(i) return { invito:i[1].toLowerCase() };
  /* il vecchio link d'invito generico (6 lettere): non fa più entrare */
  const c = t.replace(/^.*#/, "").trim().toUpperCase();
  if(FORMA_CODICE.test(c)) return { vecchioInvito:true };
  return null;
}
function ricordaChiave(k){ st.chiave = k; salvaLocale(CHIAVE_LOCALE, k); }

/* ---- 6. Percorso: tappe, requisiti, visione ---- */
function cfg(k){ return st.settings[k]; }
function attivita(tipo){ return st.att.filter(a => a.tipo === tipo); }
function somma(lista, campo){ return lista.reduce((t, a) => t + Number(a[campo] || 0), 0); }
function perMese(lista, campo){
  const out = {};
  for(const a of lista) out[meseDi(a.data)] = (out[meseDi(a.data)] || 0) + Number(a[campo] || 0);
  return out;
}
/* I VP (063): solo quelli ufficiali delle mappe Amway importate, anche da chi mi segue (l'import di un upline o
   dell'admin aggiorna tutti quelli sotto). Per ogni mese vale la mappa più recente (numeri_mese, regole della 051).
   Ordini, bozze e correzioni scritte a mano non cambiano i VP. Senza la mappa del mese i VP non ci sono: null. */
function reportMio(m){ return (st.mioReport && st.mioReport.get(m)) || null; }
function vpReport(m){ const r = reportMio(m); return r ? Number(r.vpp) || 0 : null; }
function vpMese(m){ return vpReport(m); }
/* il giorno della mappa: «3 novembre» (ora italiana); con la preposizione: «del 3 novembre», «dell'8 novembre», «del 1° novembre» */
function giornoMappa(datiAl){ return datiAl ? dataIt(fmtGiorno.format(new Date(datiAl))) : ""; }
function delGiorno(datiAl){
  const g = giornoMappa(datiAl), n = parseInt(g, 10);
  return n === 1 ? "del 1°" + g.slice(1) : n === 8 || n === 11 ? "dell'" + g : "del " + g;
}
/* «mappa del 3 novembre» oppure «nessuna mappa di novembre» */
function testoMappa(m, r){
  if(r === undefined) r = reportMio(m);
  return r && r.dati_al ? `mappa ${delGiorno(r.dati_al)}` : `nessuna mappa di ${MESI[Number(m.slice(5, 7)) - 1]}`;
}
/* Le attività su cui sto lavorando: le mie, o quelle del partner senza app aperto nella scheda */
function lista(){ return st.target ? st.attScheda : st.att; }
function clientiMese(m){ return somma(attivita("cliente").filter(a => meseDi(a.data) === m), "quantita"); }
function clientiTotali(){ return somma(attivita("cliente"), "quantita"); }

/* ---- Fase 2: i numeri del gruppo ----
   Il database dà i numeri della mappa di ogni persona (riepilogo_mese): VP personali e di gruppo, linee, percentuale.
   Senza la mappa del mese: null (nessun numero, mai uno zero). */
function soglia(){ return Number(cfg("soglia_linea_attiva")) || 100; }
function mesePrecedente(){ return meseDi(piuGiorni(primoDelMese(), -1)); }
/* 075: si registra nel mese in corso e nel precedente, in qualsiasi giorno (niente più termine del giorno 5) */
function primaDataAperta(){ return mesePrecedente() + "-01"; }
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { primaDataAperta });
function rigaDi(righe, id){ return righe.find(r => r.partner_id === id); }
function nomeDi(id){ const p = st.struttura.find(x => x.id === id); return p ? p.nome : ""; }
/* { personali, gruppo, linee:[{ id, nome, vp }], attive, percentuale } per un mese (m) */
/* le linee frontali di una persona dal report Amway: per chi è nell'app il suo nome, per gli altri il codice */
function lineeReport(r){
  return (r.linee_report || []).map(l => { const p = st.struttura.find(x => x.codice_amway === l.codice);
    return { id:p ? p.id : null, nome:p ? p.nome : `Codice ${l.codice} (non nell'app)`, vp:Number(l.vpg) || 0 }; })
    .sort((a, b) => b.vp - a.vp);
}
function numeriMese(m){
  const rep = reportMio(m);
  if(!rep) return { personali:null, gruppo:null, linee:[], attive:0, percentuale:null, mese:m, mappa:null };
  const righe = m === meseDi(oggi()) ? st.riep : m === mesePrecedente() ? st.riepPrec : [];
  const r = rigaDi(righe, st.profilo.id);
  const linee = lineeReport({ linee_report:(r && r.linee_report) || rep.linee || [] }), gruppo = Number(rep.vpg) || 0;
  return { personali:Number(rep.vpp) || 0, gruppo, linee, attive:linee.filter(l => l.vp >= soglia()).length,
           percentuale:rep.percentuale == null ? percentualeDa(gruppo) : Number(rep.percentuale), daReport:true, mese:m, mappa:rep };
}
function percentualeDa(vpGruppo){
  let pct = null;
  for(const l of st.livelli) if(vpGruppo >= Number(l.vp_gruppo)) pct = l.percentuale;
  return pct;
}
/* Le linee che contano per una tappa. Il Path to Bronze, con la data linee_nuove_dal nella tabella delle tappe (068, scelta
   di Stefano del 20 novembre 2026: dal 1° giugno 2026), conta solo le linee frontali iscritte da quel giorno (data di
   ingresso della mappa, lineaNuova): le più vecchie non contano mai, anche se fatturano. Vale ovunque: Obiettivo, storico,
   «Come arrivarci», strategia e festa. Senza la data contano tutte. */
function lineeTappa(t, linee){ return t && t.linee_nuove_dal ? (linee || []).filter(l => lineaNuova(l, t.linee_nuove_dal)) : (linee || []); }
/* Requisiti di una tappa (dal Path to Bronze in su) nel mese m: cosa manca */
function mancanze(t, n){
  const out = [];
  if(!n.mappa) return [testoMappa(n.mese || meseDi(oggi()), null)];
  if(Number(t.vp_personali) > n.personali) out.push(`mancano ${num(t.vp_personali - n.personali)} VP personali`);
  if(t.vp_gruppo && n.gruppo < t.vp_gruppo) out.push(`mancano ${num(t.vp_gruppo - n.gruppo)} VP di gruppo`);
  if(t.linee){
    const min = Number(t.vp_linea) || soglia(), ok = lineeTappa(t, n.linee).filter(l => l.vp >= min).length, nuove = t.linee_nuove_dal ? " nuova" : "";
    if(ok < t.linee) out.push(t.linee - ok === 1 && t.linee === 3 ? `manca la terza linea${nuove}`
      : `mancano ${t.linee - ok} ${t.linee - ok === 1 ? "linea" + nuove : "linee" + (nuove ? " nuove" : "")} da almeno ${num(min)} VP`);
  }
  return out;
}
function ordineDi(chiave){ const t = st.stages.find(s => s.chiave === chiave); return t ? t.ordine : 0; }
/* Oltre Argento le qualifiche sono annuali (mesi del Performance Year). Oro e Platino sono tappe del percorso,
   contate sui mesi da Argento (21% nel report mappe); da Platino in su si dichiarano. */
function oltreArgento(s){ return !!s && ordineDi("argento") > 0 && s.ordine > ordineDi("argento"); }
function oltrePlatino(s){ return !!s && ordineDi("platino") > 0 && s.ordine > ordineDi("platino"); }
const MESI_ARGENTO = { oro:3, platino:6 };   // la prima volta: in 12 mesi consecutivi; Platino con 3 mesi di fila
/* Un mese da Argento (038, regola di Stefano): al 21% senza linee al 21%, oppure con 2 o più linee al 21%, oppure con una
   linea al 21% e almeno 4.000 VP di gruppo rimanenti (fuori da quella linea). Altrimenti è solo «21%». Il calcolo lo fa il
   database (mesi_qualifica: «argento»); per i numeri del mese in corso c'è argentoDaNumeri. */
const ARGENTO_RIMANENTI = 4000;
function daArgento(x){ return !!x && (x.argento != null ? !!x.argento : Number(x.percentuale) >= 21); }
function argentoDaNumeri(pct, vpg, linee){
  if(!(Number(pct) >= 21)) return false;
  const l21 = (linee || []).filter(l => Number(l.pct) >= 21);
  return l21.length !== 1 || (Number(vpg) || 0) - (Number(l21[0].vp) || 0) >= ARGENTO_RIMANENTI;
}
/* i mesi da Argento negli ultimi 12 mesi (compreso quello in corso): { mesi, fila, conReport } */
function mesiArgento(righe){
  const fine = meseDi(oggi()), inizio = spostaMese(fine, -11);
  const per = new Map((righe || []).map(x => [meseDi(x.mese), daArgento(x)]));
  let mesi = 0, fila = 0, run = 0, conReport = 0;
  for(let m = inizio; m <= fine; m = spostaMese(m, 1)){
    if(per.has(m)) conReport++;
    if(per.get(m)){ mesi++; run++; fila = Math.max(fila, run); } else run = 0;
  }
  return { mesi, fila, conReport };
}
function spostaMese(m, n){ const [y, mm] = m.split("-").map(Number), t = y * 12 + mm - 1 + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; }
function tappaAnnualeFatta(t, righe){
  const x = mesiArgento(righe), min = MESI_ARGENTO[t.chiave];
  return !!min && x.mesi >= min && (t.chiave !== "platino" || x.fila >= 3);
}
/* chi ha dichiarato Platino o più sceglie la prossima qualifica */
function daPlatino(chiave){ return ordineDi("platino") > 0 && ordineDi(chiave) >= ordineDi("platino"); }
const RUBINO_VP = 20000;   // Volume Rubino del mese: il VPG del report mappe (senza le linee al 21%)
function nomeQualifica(chiave){ const t = st.stages.find(s => s.chiave === chiave); return t ? t.nome : ""; }

/* ---- Il primo ordine: la regola unica (073, scelte di Stefano del 4 dicembre 2026) ----
   Conta la PRIMA mappa importata, dal mese di iscrizione in poi, con VP personali maggiori di 0. Il database la salva una
   volta sola (primi_ordini) e da lì nessuna mappa conta più per il primo ordine, nemmeno una più recente dello stesso mese
   o il mese dopo che riparte da 0. Quattro stati, dallo storico delle mappe e non dall'ultima:
   - «promozione»: la prima mappa con VP arriva entro i 30 giorni e ha almeno 50 VP;
   - «sotto»: arriva entro i 30 giorni con meno di 50 VP (anche se le mappe dopo superano i 50);
   - «non_fatto»: 30 giorni passati senza una mappa con VP (anche se il primo ordine arriva dopo: ordine c'è, esito no);
   - «attesa»: nessuna mappa con VP, ancora dentro i 30 giorni (null senza data di iscrizione).
   Il giorno della mappa è quello in cui è stata scaricata, al più tardi l'ultimo giorno del suo mese (la mappa di novembre
   scaricata il 1° dicembre conta il 30 novembre). Il giorno dell'iscrizione è il giorno 0, il giorno 30 l'ultimo.
   La usano scheda, fase 3 del percorso, «Da seguire oggi» e festa; nel database l'avviso allo sponsor (primo_ordine_esito).
   L'ordine confermato in attesa della mappa (064) resta a parte: non è un esito.
   083 (12 dicembre 2026, decisione di Stefano): con il segno «Ha pagato l'iscrizione» lo stato è «pagata» e non c'è più
   nessun conteggio dei 30 giorni (niente restano, finestra, fine, promozione, sotto, non fatto): il primo ordine va fatto
   comunque e arriva dalla mappa come sempre (ordine). Il segno non tocca primi_ordini; annullato, torna tutto come prima. */
const TESTO_PAGATA = "Iscrizione pagata · primo ordine ancora da fare";
function iscrizionePagata(pid){ return !!(st.iscrizioniPagate && st.iscrizioniPagate.has(pid)); }
function regolaPrimoOrdine(){
  const t = (st.stages || []).find(x => x.chiave === "primo_ordine") || {};
  return { min:Number(t.vp_personali) || PRIMO_ORDINE_VP, giorni:Number(t.giorni_scadenza) || GIORNI_NUOVO };
}
function giornoPrimoOrdine(mese, datiAl){
  const fine = piuGiorni(spostaMese(meseDi(mese), 1) + "-01", -1), g = datiAl ? fmtGiorno.format(new Date(datiAl)) : fine;
  return g < fine ? g : fine;
}
/* LA data di iscrizione di una persona, per tutta l'app (conto del primo ordine, «Nuovo» nel Gruppo, linee nuove del Path to
   Bronze): solo partners.data_iscrizione, che arriva solo dalla «Data di ingresso» delle mappe importate (044b, 079) */
function dataIscrizioneDi(pid){
  if(st.profilo && pid === st.profilo.id) return st.profilo.data_iscrizione || null;
  const p = (st.struttura || []).find(y => y.id === pid), x = (st.partenze || []).find(y => y.id === pid);
  return (st.ingressi && st.ingressi.get(pid)) || (p && p.data_iscrizione) || (x && x.data_iscrizione) || null;
}
/* { stato, ordine:{ mese, vp, dati_al, giorno }|null, min, giorni, iscrizione, fine, giorno (di oggi), restano, finestra } */
function esitoPrimoOrdine(pid, giorno){
  giorno = giorno || oggi();
  const R = regolaPrimoOrdine(), r = st.primiOrdini && st.primiOrdini.get(pid);
  const ordine = r ? { mese:meseDi(r.mese), vp:Number(r.vpp) || 0, dati_al:r.dati_al, giorno:giornoPrimoOrdine(r.mese, r.dati_al) } : null;
  const isc = String(dataIscrizioneDi(pid) || "").slice(0, 10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(isc)) return { stato:null, ordine, min:R.min, giorni:R.giorni };
  const g = giorniTra(isc, giorno), fine = piuGiorni(isc, R.giorni);
  if(iscrizionePagata(pid)) return { stato:"pagata", pagata:true, ordine, min:R.min, giorni:R.giorni, iscrizione:isc, fine:null, giorno:g,
    restano:null, finestra:g >= 0 && g <= R.giorni };
  const stato = ordine && giorniTra(isc, ordine.giorno) <= R.giorni ? (ordine.vp >= R.min ? "promozione" : "sotto")
    : g > R.giorni || ordine ? "non_fatto" : "attesa";
  return { stato, ordine, min:R.min, giorni:R.giorni, iscrizione:isc, fine, giorno:g, restano:R.giorni - g, finestra:g >= 0 && g <= R.giorni };
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { esitoPrimoOrdine, giornoPrimoOrdine, percorso, tappePercorso, requisiti });
/* La tappa «Primo ordine» della pagina Obiettivo (4 dicembre 2026, scelte di Stefano), con la regola unica:
   - resta aperta finché non c'è un primo ordine nella mappa: un primo ordine qualsiasi, anche di pochi VP e anche dopo i
     30 giorni, la chiude e il percorso va avanti;
   - ✓ verde e festa «Tappa raggiunta» solo con la promozione (almeno 50 VP entro i 30 giorni); sotto i 50 o dopo i 30
     giorni la tappa si chiude senza ✓ e senza festa;
   - chi all'ingresso ha dichiarato una percentuale o una qualifica (è già in attività, inAttivita) non ha questa tappa: non
     compare (tappePercorso; 079, scelta di Stefano del 10 dicembre 2026: lo decide la qualifica, non la data). */
function senzaTappaOrdine(){ return inAttivita(st.profilo); }
/* le tappe del mio percorso: tutte, senza «Primo ordine» per chi è entrato già iscritto da più di 30 giorni */
function tappePercorso(){ return senzaTappaOrdine() ? st.stages.filter(s => s.chiave !== "primo_ordine") : st.stages; }
function totTappe(){ const S = tappePercorso(); return (S.findIndex(s => s.chiave === "platino") + 1) || S.length; }
/* la tappa «Primo ordine» chiusa senza la promozione: niente ✓ verde, niente festa */
function ordineSenzaPromozione(){ const e = esitoPrimoOrdine(st.profilo.id); return !!e.ordine && e.stato !== "promozione"; }

/* Una tappa è fatta se la qualifica dichiarata la comprende, oppure se i numeri lo dicono. */
function tappaFatta(t){
  if(oltrePlatino(t)) return false;
  if(oltreArgento(t)) return tappaAnnualeFatta(t, st.mesiReport);
  /* Argento: anche un mese al 21% in un report mappe importato (anche di un mese passato) */
  if(t.chiave === "argento" && st.mesiReport.some(daArgento)) return true;
  if(t.chiave === "primo_ordine") return senzaTappaOrdine() || !!esitoPrimoOrdine(st.profilo.id).ordine;
  /* i PRIMI 3 clienti, in totale: chi si iscrive il 29 non ha il tempo di farli nel mese */
  if(t.chiave === "primi_clienti") return clientiTotali() >= (t.clienti || 0);
  /* il Path to Bronze è alle spalle di chi ha già fatto il 9% con 3 linee in un mese delle mappe (ptbObiettivo) */
  if(t.chiave === "path_to_bronze" && !ptbObiettivo(st.profilo.id)) return true;
  /* dal Path to Bronze in su: un mese passato con quella qualifica (o una più alta) nella sua mappa, oppure il mese
     in corso con tutti i requisiti nella mappa */
  if(st.storico.some(r => ordineDi(r.qualifica) >= t.ordine)) return true;
  return !mancanze(t, numeriMese(meseDi(oggi()))).length;
}
/* La qualifica di un mese (13 dicembre 2026, regola F e scelta b di Stefano; come qualifica_mappa nel database, 086): solo
   dalla mappa di quel mese, dalla sua «Percentuale di bonus», mai dalla tabella dei requisiti sui VP di gruppo (nella mappa i
   VP di gruppo non contano le persone al 21%). Al 21% «argento» se il mese è da Argento (038: nessuna linea al 21%, due o
   più, oppure una e 4.000 VP di gruppo rimanenti), altrimenti null (solo «21%»); al 9-18% la tappa con quella percentuale se
   ci sono i suoi parametri di struttura (VP personali, linee frontali con i VP minimi), altrimenti null (solo la percentuale).
   Nello storico, dal mese in cui si raggiunge una qualifica annuale (Oro, Platino…), vale quella (qualificaPY, vStorico). */
function qualificaDa(n){
  if(!n.mappa || n.mappa.percentuale == null) return null;
  const pct = Number(n.mappa.percentuale);
  if(pct >= 21) return argentoDelMese(n) ? "argento" : null;
  const t = st.stages.find(s => Number(s.percentuale) === pct && s.ordine > ordineDi("path_to_bronze") && s.ordine < ordineDi("argento"));
  return t && n.personali >= (Number(t.vp_personali) || 0)
    && n.linee.filter(l => l.vp >= (Number(t.vp_linea) || 0)).length >= (Number(t.linee) || 0) ? t.chiave : null;
}
/* un mese al 21% è da Argento? Dal database (mesi_qualifica, 038) se c'è, altrimenti con la stessa regola sulle linee della
   mappa (la percentuale di ogni linea dalle mappe dal 9% in su, st.mesiNove) */
function argentoDelMese(n){
  const r = (st.mesiReport || []).find(x => meseDi(x.mese) === n.mese);
  if(r && r.argento != null) return !!r.argento;
  const pctDi = id => { const x = ((st.mesiNove && st.mesiNove.get(id)) || []).find(y => meseDi(y.mese) === n.mese); return x ? Number(x.percentuale) || null : null; };
  return argentoDaNumeri(n.mappa.percentuale, n.gruppo, n.linee.map(l => ({ vp:l.vp, pct:l.id ? pctDi(l.id) : null })));
}
/* il testo della qualifica di un mese: il nome della tappa, altrimenti solo la percentuale della mappa («21%») */
function testoQualifica(chiave, pct){ return chiave ? nomeQualifica(chiave) : Number(pct) > 0 ? `${Number(pct)}%` : ""; }
/* I mesi passati (063): dal primo mese con una mappa al mese scorso, con i numeri della mappa (senza: mappa null).
   Le mappe dei mesi passati non cambiano più (Amway le chiude): i totali congelati nel database non si mostrano. */
function storicoMappe(){
  const ora = meseDi(oggi()), mesi = [...(st.mioReport || new Map()).keys()].filter(m => m < ora).sort();
  const out = [];
  for(let m = mesi[0]; m && m < ora; m = spostaMese(m, 1)){
    const n = numeriMese(m);
    out.push({ mese:m + "-01", mappa:n.mappa, vp_personali:n.personali, vp_gruppo:n.gruppo, linee_attive:n.mappa ? n.attive : null,
               percentuale:n.percentuale, qualifica:qualificaDa(n) });
  }
  return out;
}

function percorso(){
  const S = tappePercorso();
  let fatte = st.profilo ? S.findIndex(s => s.chiave === st.profilo.qualifica_iniziale) : -1;
  /* un pin senza qualifica Bronze: primo ordine e primi clienti sono alle spalle */
  if(fatte < 0 && st.profilo && st.profilo.percentuale_iniziale) fatte = S.findIndex(s => s.chiave === "primi_clienti");
  while(fatte + 1 < S.length && tappaFatta(S[fatte + 1])) fatte++;
  const attuale = S[fatte + 1] && !oltrePlatino(S[fatte + 1]) ? S[fatte + 1] : null;
  return { raggiunta: fatte >= 0 ? S[fatte] : null, attuale, indice: fatte + 1 };
}

function requisiti(t){
  const m = meseDi(oggi()), out = [];
  if(oltreArgento(t)){
    const x = mesiArgento(st.mesiReport), min = MESI_ARGENTO[t.chiave] || 0;
    out.push({ ok: x.mesi >= min, txt: "Mesi da Argento (21%) negli ultimi 12 mesi", val: `${Math.min(x.mesi, min)} / ${min}` });
    if(t.chiave === "platino") out.push({ ok: x.fila >= 3, txt: "Di cui 3 mesi di fila", val: `${Math.min(x.fila, 3)} / 3` });
    out.push({ ok: x.conReport >= 12, attesa: x.conReport < 12, txt: "Report mappe importati negli ultimi 12 mesi", val: `${x.conReport} / 12` });
    return out;
  }
  if(t.chiave === "primo_ordine"){
    const e = esitoPrimoOrdine(st.profilo.id);
    /* dopo i 30 giorni senza ordine: la tappa aspetta il primo ordine, senza giorni */
    if(e.stato === "non_fatto") out.push({ ok:false, txt:"Primo ordine non fatto nei 30 giorni", val:"" });
    /* 083: iscrizione pagata: niente 30 giorni né VP / 50, la tappa aspetta il primo ordine dalla mappa */
    else if(e.pagata) out.push({ ok:false, txt:TESTO_PAGATA, val:"" });
    else { const vp = e.stato ? (e.ordine ? e.ordine.vp : 0) : vpMese(m);
      out.push({ ok: vp != null && vp >= t.vp_personali,
        txt: `Almeno ${num(t.vp_personali)} VP personali${e.stato ? " entro il " + dataIt(e.fine) : " nel mese"}`,
        val: vp == null ? "—" : `${num(vp)} / ${num(t.vp_personali)}` }); }
    return out;
  }
  if(t.clienti){
    const c = clientiTotali();
    /* solo il conteggio: un cliente si registra da Persone → Clienti o chiudendo una persona della Lista come Cliente */
    out.push({ ok: c >= t.clienti, txt: `I tuoi primi ${t.clienti} clienti`, val: `${num(Math.min(c, t.clienti))} / ${t.clienti}` });
  }
  const n = numeriMese(m), c = !n.mappa;   // senza la mappa del mese: requisiti da fare, nessuna cifra
  if(Number(t.vp_personali) > 0){
    out.push({ ok: !c && n.personali >= t.vp_personali, txt: `${num(t.vp_personali)} VP personali nel mese`, val: c ? "—" : `${num(n.personali)} / ${num(t.vp_personali)}` });
  }
  if(t.linee){
    const min = Number(t.vp_linea) || soglia(), ok = lineeTappa(t, n.linee).filter(l => l.vp >= min).length;
    out.push({ ok: !c && ok >= t.linee, txt: `${t.linee} linee frontali${t.linee_nuove_dal ? ` nuove (iscritte dal ${dataIt(String(t.linee_nuove_dal).slice(0, 10))})` : ""} da almeno ${num(min)} VP di gruppo`,
      val: c ? "—" : `${Math.min(ok, t.linee)} / ${t.linee}` });
  }
  if(t.vp_gruppo) out.push({ ok: !c && n.gruppo >= t.vp_gruppo, txt: `${num(t.vp_gruppo)} VP di gruppo nel mese`, val: c ? "—" : `${num(n.gruppo)} / ${num(t.vp_gruppo)}` });
  if(c && out.length) out.push({ ok:false, attesa:true, txt:`VP: ${testoMappa(m, null)}`, val:"" });
  return out;
}

/* ---- "Come arrivarci": i consigli, solo a richiesta (pagina Obiettivo e scheda partner) ----
   È l'unica parte dell'app che dà suggerimenti. Una situazione alla volta, la prima che scatta. */
const ATTIVE_MIN = 0.25;   // almeno 1 persona su 4 a 100 VP e oltre: "mancano persone", sotto: "fatturato basso"
const CONSIGLI = {
  primo_ordine:{
    io:["Il primo passo è usare tu i prodotti: scegli quelli che ti servono davvero in casa e arriva ai {manca} VP che mancano entro il {entro}.",
      "Fallo con il tuo sponsor: ti aiuta a scegliere e a capire come ordinare dal sito."] },
  /* 083: iscrizione pagata: niente scadenza dei 30 giorni né VP da raggiungere */
  primo_ordine_pagata:{
    io:["Il primo passo è usare tu i prodotti: scegli quelli che ti servono davvero in casa per il tuo primo ordine.",
      "Fallo con il tuo sponsor: ti aiuta a scegliere e a capire come ordinare dal sito."] },
  primi_clienti:{
    io:["Ti {mancano} {manca_clienti}. Parti da chi ti conosce bene e da chi ha già visto i prodotti in casa tua: amici, parenti, colleghi.",
      "Proponi un prodotto che usi tu e racconta come ti trovi: è il modo più semplice per iniziare."] },
  fermo:{
    io:["Questo mese non ci sono ancora VP personali: si riparte dal tuo ordine e da quelli dei tuoi clienti.",
      "Guarda i clienti da sentire nella scheda Oggi: chi sta finendo un prodotto è il primo da chiamare."],
    lui:["Questo mese non ha ancora VP personali.", "Più che i numeri, conta capire come sta: fissa una chiamata e ascolta prima di proporre."] },
  personali:{
    io:["Per la tappa servono {vp_personali} VP personali: te ne mancano {manca}.",
      "Il fatturato personale si costruisce con i clienti: chi ha già comprato e chi sta finendo un prodotto. Un nuovo cliente al mese cambia la base."],
    lui:["Gli mancano {manca} VP personali per la tappa ({vp_personali}).", "Guardate insieme i suoi clienti: chi sta finendo un prodotto, chi non ha mai comprato."] },
  linee_zero:{
    io:["Per {tappa} servono {linee} frontali con almeno {vp_linea} VP di gruppo ciascuno. Inizia dai primi {linee} frontali.",
      "Parti dalla tua lista: le persone in corso sono le più vicine. Mostra il piano a chi ha detto sì all'incontro."],
    lui:["Non ha ancora linee attive: gli servono i primi {linee} frontali.", "Aiutalo a scegliere dalla sua lista le persone a cui mostrare il piano e affiancalo nei primi incontri."] },
  linee_crescere:{
    io:["Ti {mancano} {manca_linee} da {vp_linea} VP. Hai due strade: far crescere la linea più vicina alla soglia, oppure aprire una linea nuova.",
      "Nella tabella sotto vedi a quanto è ogni linea: la più vicina è quella che si sblocca prima."],
    lui:["Gli {mancano} {manca_linee} da {vp_linea} VP.", "Guardate insieme la linea più vicina alla soglia: lì spesso basta un cliente o un ordine in più. Se nessuna è vicina, serve una linea nuova."] },
  "linea_vp.persone":{
    io:["Le persone nelle tue linee fatturano già bene: quello che manca è il numero di persone.",
      "Aiuta i tuoi frontali a portare nuove persone (clienti e partner) nella loro linea: è l'espansione che fa crescere il gruppo."],
    lui:["Nelle sue linee chi c'è fattura già bene: mancano persone.", "Il lavoro è aiutare i suoi frontali ad allargare la loro linea, con nuovi clienti e nuovi partner."] },
  "linea_vp.fatturato":{
    io:["Nelle tue linee ci sono già persone, ma molte hanno fatturato basso o zero.",
      "Prima di cercare persone nuove, aiuta chi c'è: i loro primi clienti, il loro ordine personale. Ogni persona che arriva a 100 VP sposta la linea.",
      "{vicine} tra 50 e 99 VP: con un cliente in più si arriva a 100. Partirei da lì."],
    lui:["Nelle sue linee ci sono persone, ma tante a 0 o sotto 50 VP.", "Il lavoro è sul fatturato di chi c'è già: clienti e ordine personale delle persone, più che nuovi ingressi.",
      "{vicine} tra 50 e 99 VP: è da lì che conviene partire."] },
  "gruppo.persone":{
    io:["Ti mancano {manca} VP di gruppo. Chi c'è nelle tue linee fattura già bene: serve allargare il gruppo.",
      "Aiuta le tue linee a trovare nuovi clienti e nuovi partner: è il numero di persone che fa la differenza adesso."],
    lui:["Gli mancano {manca} VP di gruppo; nelle sue linee chi c'è fattura già bene.", "Il lavoro è l'espansione: aiutarlo ad allargare le sue linee."] },
  "gruppo.fatturato":{
    io:["Ti mancano {manca} VP di gruppo, e nel tuo gruppo ci sono tante persone a 0 o sotto 50 VP.",
      "La strada più breve è il fatturato di chi c'è già: aiuta ognuno a fare il suo ordine e a trovare i primi clienti. Il VP medio di chi fattura ti dice quanto vale una persona attiva in più.",
      "{vicine} tra 50 e 99 VP: con un cliente in più si arriva a 100. Partirei da lì."],
    lui:["Gli mancano {manca} VP di gruppo; nel suo gruppo tante persone sono a 0 o sotto 50 VP.", "Il lavoro è sul fatturato di chi c'è: ordine personale e clienti delle persone.",
      "{vicine} tra 50 e 99 VP: è da lì che conviene partire."] },
  /* da Argento a Platino: i mesi al 21% (testi approvati da Stefano, tavola "Da Argento a Platino" v2) */
  report_mancanti:{
    io:["Prima di tutto importa {report_di}: finché manca, quei mesi non si contano e potresti essere più avanti di quanto vedi."] },
  mese_ok:{
    io:["Questo mese sei al 21%: con questo mese arrivi a {mesi} su {servono} per {tappa}.",
      "Il lavoro che ti ha portato qui (clienti, ordini, linee che crescono) va ripetuto ogni mese: è la costanza che fa Platino."],
    lui:["Questo mese è al 21%: con questo arriva a {mesi} su {servono} per {tappa}.", "È il momento di riconoscerglielo e di aiutarlo a tenere il ritmo il mese prossimo."] },
  fila:{
    io:["Hai {mesi} mesi da Argento, ma non ancora 3 di fila: per Platino ne servono 3 consecutivi al 21%. {fila_testo}"],
    lui:["Ha {mesi} mesi da Argento ma non ancora 3 di fila. {fila_testo}", "Aiutalo a pianificare i prossimi mesi insieme, mese per mese."] },
  linea_21:{
    io:["La linea di {nome_linea} è al 21%: con una linea al 21% per il tuo mese da Argento servono almeno 4.000 VP di gruppo fuori da quella linea. Ne hai {rimanenti}: ne mancano {manca}.",
      "Guarda le altre linee nella tabella: la più vicina è quella da sentire per prima."],
    lui:["La linea di {nome_linea} è al 21%: gli servono almeno 4.000 VP di gruppo fuori da quella linea. Ne ha {rimanenti}, ne mancano {manca}.", "Guardate insieme le sue altre linee: la più vicina è la prima da aiutare."] },
  mese_vicino:{
    io:["Questo mese sei a {vpg} VP di gruppo: per il 21% ne mancano {manca}. Lavora con le tue linee: un ordine o un cliente in più per linea fa la differenza.",
      "{vicine} tra 50 e 99 VP: con un cliente in più si arriva a 100. Partirei da lì."],
    lui:["Questo mese è a {vpg} VP di gruppo: per il 21% ne mancano {manca}.", "Lavorate insieme con le sue linee: basta poco per linea.",
      "{vicine} tra 50 e 99 VP: è da lì che conviene partire."] },
  linea_verso_21:{
    io:["La linea di {nome_linea} è a {vpg_linea} VP, vicina al 21%. Affiancala: aiutare {nome_linea} a diventare Argento è il traguardo più importante per lei e per tutta la sua linea.",
      "Lavora con le persone della sua linea: i loro clienti e i loro ordini sono i passi che la portano al 21%."],
    lui:["La linea di {nome_linea} è a {vpg_linea} VP, vicina al 21%: al 21% diventa la sua prima linea Argento."] },
  "mese_lontano.persone":{
    io:["Ti mancano {manca} VP di gruppo per il 21%. Chi c'è nelle tue linee fattura già bene: servono persone nuove.",
      "Aiuta i tuoi frontali ad allargare la loro linea, con nuovi clienti e nuovi partner: è il numero di persone che porta ai 10.000."],
    lui:["Gli mancano {manca} VP di gruppo per il 21%; nelle sue linee chi c'è fattura già bene.", "Il lavoro è l'espansione: aiutarlo ad allargare le sue linee."] },
  "mese_lontano.fatturato":{
    io:["Ti mancano {manca} VP di gruppo per il 21%, e nelle tue linee tante persone sono a 0 o sotto 50 VP.",
      "La strada più breve è il fatturato di chi c'è già: il loro ordine personale e i loro primi clienti.",
      "{vicine} tra 50 e 99 VP: con un cliente in più si arriva a 100. Partirei da lì."],
    lui:["Gli mancano {manca} VP di gruppo per il 21%; nel suo gruppo tante persone sono a 0 o sotto 50 VP.", "Il lavoro è sul fatturato di chi c'è: ordine personale e clienti delle persone.",
      "{vicine} tra 50 e 99 VP: è da lì che conviene partire."] },
  pronto:{
    io:["Questo mese i numeri della tappa ci sono tutti. Tienili fino a fine mese: la qualifica conta i numeri di chiusura.",
      "Intanto guarda la tappa dopo, nel percorso qui sopra: ti dice cosa servirà."],
    lui:["Questo mese ha tutti i numeri della tappa.", "È il momento di riconoscerglielo e di guardare insieme la tappa dopo."] }
};
/* i paragrafi con un dato che manca (per esempio nessuna persona tra 50 e 99) non si mostrano */
function riempi(s, dati){
  let manca = false;
  const out = s.replace(/\{(\w+)\}/g, (x, k) => { if(dati[k] == null || dati[k] === "") { manca = true; return ""; } return dati[k]; });
  return manca ? "" : out;
}
/* le linee frontali di una persona: dal report Amway se c'è, altrimenti dai suoi frontali nell'app */
function lineeDi(pid, r){
  return r && r.da_report ? lineeReport(r)
    : st.riep.filter(x => x.sponsor_id === pid).map(x => ({ id:x.partner_id, nome:nomeDi(x.partner_id), vp:Number(x.vp_gruppo) || 0 }))
      .sort((a, b) => b.vp - a.vp);
}
/* { personali, gruppo, linee } del mese in corso dalla mappa (063): per me le mie mappe, per gli altri il riepilogo */
function numeriDi(pid){
  if(pid === st.profilo.id) return numeriMese(meseDi(oggi()));
  const r = rigaDi(st.riep, pid), m = meseDi(oggi());
  if(!r) return null;
  /* 063: senza la mappa del mese i suoi VP non ci sono */
  if(r.vp_personali == null) return { personali:null, gruppo:null, linee:[], mappa:null, mese:m };
  return { personali:Number(r.vp_personali) || 0, gruppo:Number(r.vp_gruppo) || 0, linee:lineeDi(pid, r), mappa:true, mese:m };
}
/* una linea vista persona per persona: chi la apre e tutto il suo gruppo nella mia struttura (VP personali del mese) */
function analisiLinea(l, vpLinea){
  const out = { id:l.id, nome:l.nome, vp:l.vp, manca:Math.max(0, vpLinea - l.vp), persone:null };
  if(!l.id || !st.struttura.some(p => p.id === l.id)) return out;
  const vp = [l.id].concat(alberoSotto(l.id, 0).map(x => x.p.id)).map(id => Number((rigaDi(st.riep, id) || {}).vp_personali) || 0);
  const fatt = vp.filter(v => v > 0);
  return Object.assign(out, { persone:vp.length, zero:vp.length - fatt.length,
    fasce:[vp.filter(v => v > 0 && v < 50).length, vp.filter(v => v >= 50 && v < 100).length,
           vp.filter(v => v >= 100 && v < 200).length, vp.filter(v => v >= 200).length],
    media:fatt.length ? Math.round(totale(fatt) / fatt.length) : null });
}
function totale(n){ return n.reduce((t, x) => t + x, 0); }
/* "mancano persone" o "fatturato basso" nelle linee indicate */
function tipoLinee(linee){
  const conPersone = linee.filter(l => l.persone != null);
  const tot = totale(conPersone.map(l => l.persone));
  const attive = totale(conPersone.map(l => l.fasce[2] + l.fasce[3]));
  const vicine = totale(conPersone.map(l => l.fasce[1]));
  return { tipo: !tot || attive / tot >= ATTIVE_MIN ? "persone" : "fatturato", vicine };
}
/* la tappa da guardare: la prima dal Path to Bronze in su non ancora chiusa (qualifica dichiarata o mesi chiusi) */
function tappaDaGuardare(pid){
  const S = st.stages, p = st.struttura.find(x => x.id === pid) || (pid === st.profilo.id ? st.profilo : {});
  let chiusa = ordineDi(p.qualifica_iniziale);
  if(pid === st.profilo.id) for(const r of st.storico) chiusa = Math.max(chiusa, ordineDi(r.qualifica));
  /* il Path to Bronze non è la tappa di chi ha dichiarato Bronze Foundation o ha già fatto il 9% con 3 linee (ptbObiettivo) */
  return S.find(s => !TAPPE_DI_PERCORSO.includes(s.chiave) && !oltreArgento(s) && s.ordine > chiusa
    && !(s.chiave === "path_to_bronze" && !ptbObiettivo(pid))) || null;
}
/* { chiave, tappa, dati, sintesi, linee, vpLinea } oppure null (percorso finito o numeri non disponibili) */
function situazione(pid){
  const io = pid === st.profilo.id;
  if(io){
    const a = percorso().attuale;
    if(!a) return null;
    if(oltreArgento(a)) return situazioneArgento(pid, a, st.mesiReport);
    if(a.chiave === "primo_ordine"){
      const e = esitoPrimoOrdine(pid), vp = e.stato ? (e.ordine ? e.ordine.vp : 0) : vpMese(meseDi(oggi()));
      if(e.pagata) return { chiave:"primo_ordine", consigli:"primo_ordine_pagata", tappa:a, linee:[], dati:{}, sintesi:TESTO_PAGATA };
      return { chiave:"primo_ordine", tappa:a, linee:[], dati:{ manca:num(Math.max(0, a.vp_personali - (vp || 0))), entro:e.stato && e.restano >= 0 ? dataIt(e.fine) : "fine mese" },
        sintesi:vp == null ? testoMappa(meseDi(oggi()), null) : `${num(vp)} VP personali su ${num(a.vp_personali)}` };
    }
    if(a.chiave === "primi_clienti"){
      const c = clientiTotali(), m = Math.max(0, (a.clienti || 0) - c);
      return { chiave:"primi_clienti", tappa:a, linee:[], dati:{ mancano:m === 1 ? "manca" : "mancano", manca_clienti:plur(m, "cliente", "clienti") },
        sintesi:`${num(Math.min(c, a.clienti))} clienti su ${a.clienti}` };
    }
  }
  if(!io){
    /* nella scheda: chi è tra Argento e Platino (dichiarato o con un mese al 21% nei miei report) */
    const p = st.struttura.find(x => x.id === pid) || {}, righe = st.mesiScheda[pid] || [];
    if(daPlatino(p.qualifica_iniziale)) return null;
    if(ordineDi(p.qualifica_iniziale) >= ordineDi("argento") || righe.some(daArgento)){
      const x = mesiArgento(righe), t = st.stages.find(s => s.chiave === (x.mesi >= MESI_ARGENTO.oro || p.qualifica_iniziale === "oro" ? "platino" : "oro"));
      return t ? situazioneArgento(pid, t, righe) : null;
    }
  }
  const t = tappaDaGuardare(pid), n = numeriDi(pid);
  if(!t || !n) return null;
  /* 063: senza la mappa del mese niente calcoli: solo «nessuna mappa di …» */
  if(!n.mappa) return { chiave:"senza_mappa", tappa:t, linee:[], personali:null, dati:{}, sintesi:testoMappa(meseDi(oggi()), null) };
  const vpLinea = Number(t.vp_linea) || soglia();
  const linee = n.linee.map(l => analisiLinea(l, vpLinea));
  const manc = mancanze(t, n);
  const dati = { tappa:t.nome, linee:t.linee, vp_linea:num(vpLinea), vp_personali:num(t.vp_personali) };
  const s = { tappa:t, linee, vpLinea, personali:n.personali, dati,
    sintesi:manc.length ? manc.join(" · ") : "tutti i numeri del mese ci sono" };
  const lt = lineeTappa(t, n.linee), okSoglia = lt.filter(l => l.vp >= soglia()).length, okLinea = lt.filter(l => l.vp >= vpLinea).length;
  if(!n.personali) s.chiave = "fermo";
  else if(Number(t.vp_personali) > n.personali){ s.chiave = "personali"; dati.manca = num(t.vp_personali - n.personali); }
  else if(t.linee && okSoglia < t.linee){
    const m = t.linee - okLinea;
    s.chiave = lt.some(l => l.vp > 0) ? "linee_crescere" : "linee_zero";
    Object.assign(dati, { mancano:m === 1 ? "manca" : "mancano", manca_linee:plur(m, "linea", "linee") });
  }
  else if(t.linee && okLinea < t.linee){
    const k = tipoLinee(linee.filter(l => l.manca > 0 && lt.some(x => x.id === l.id && x.nome === l.nome)));
    s.chiave = "linea_vp." + k.tipo; dati.vicine = k.vicine ? plur(k.vicine, "persona è", "persone sono") : "";
  }
  else if(t.vp_gruppo && n.gruppo < t.vp_gruppo){
    const k = tipoLinee(linee);
    s.chiave = "gruppo." + k.tipo; dati.manca = num(t.vp_gruppo - n.gruppo); dati.vicine = k.vicine ? plur(k.vicine, "persona è", "persone sono") : "";
  }
  else s.chiave = "pronto";
  return s;
}

/* Foundation e Builder: dal primo mese qualificato, massimo 12 pagamenti entro 18 mesi.
   Conta i pagamenti dichiarati all'ingresso più i mesi chiusi qualificati in quel programma. */
function pagamenti(t){
  const p = st.profilo;
  if(!t || !t.pagamenti_max) return "";
  const famiglia = t.chiave.split("_")[0];                    // foundation | builder
  const qualificati = st.storico.filter(r => String(r.qualifica || "").startsWith(famiglia)).map(r => meseDi(r.mese));
  const dichiarato = String(p.qualifica_iniziale || "").startsWith(famiglia) && p.qualifica_iniziale_mese;
  const inizio = dichiarato ? meseDi(p.qualifica_iniziale_mese) : qualificati[0];
  if(!inizio) return "";
  const finestra = t.mesi_finestra || 18;
  const contati = qualificati.filter(m => (dichiarato ? m > inizio : m >= inizio) && mesiTra(inizio, m) < finestra).length;
  const fatti = Math.min(t.pagamenti_max, (dichiarato ? Number(p.pagamenti_iniziali) || 0 : 0) + contati);
  const restano = Math.max(0, finestra - mesiTra(inizio, meseDi(oggi())));
  return `Pagamenti ${fatti} di ${t.pagamenti_max}, restano ${restano} mesi su ${finestra}`;
}

function notaGuadagni(){
  return `Fonte: ${esc(cfg("fonte_guadagni") || "Simulatore di reddito ufficiale Amway")}. ${esc(cfg("avviso_guadagni") || "Cifre indicative, non garantite.")}`;
}

/* ---- 7. Settimana e mese ---- */
function settimana(){ return lunedi(oggi()); }
function primoDelMese(){ return meseDi(oggi()) + "-01"; }
function nellaSettimana(a){ return a.data >= settimana() && a.data <= piuGiorni(settimana(), 6); }
function fattoSettimana(tipo){ return somma(st.att.filter(a => a.tipo === tipo && nellaSettimana(a)), "quantita"); }
function proposta(){ return Object.assign({}, PROPOSTA_BASE, cfg("obiettivi_proposti") || {}); }
/* VP del mese proposti: quelli della proposta, o di più se la tappa attuale ne chiede di più */
function vpProposti(){
  const { attuale } = percorso();
  return Math.max(Number(proposta().vp_mese) || 0, attuale ? Number(attuale.vp_personali) || 0 : 0);
}

/* ---- 8. Caricamento ---- */
async function caricaTutto(){
  const p = st.profilo;
  const dal = [settimana(), primoDelMese()].sort()[0];
  const [stages, settings, att, goals, mgoals] = await Promise.all([
    api.stages(), api.settings(), api.activities(p.id, dal), api.lastGoal(p.id, settimana()), api.lastMonthGoal(p.id, primoDelMese())
  ]);
  st.stages = stages || [];
  st.settings = {};
  for(const r of settings || []) st.settings[r.chiave] = r.valore;
  st.att = att || [];
  try{ await caricaStruttura(); }catch(e){ st.struttura = []; }
  try{ st.obiettivo = await api.obiettivo(p.id) || null; }catch(e){ st.obiettivo = null; }
  try{ st.obiettiviGruppo = new Map((await api.obiettiviGruppo2() || []).map(o => [o.partner_id, o])); }catch(e){}
  await caricaNumeri();
  await caricaCaselle();
  await caricaLineeNascoste();
  await caricaPersone();
  await caricaInviti();
  await caricaClienti();
  await caricaListino();
  await caricaOrdiniMiei();
  await caricaGuida();
  await caricaOggiFatti();
  await caricaExperience();

  /* nuova settimana / nuovo mese: si riparte dall'ultimo obiettivo scelto */
  const g = (goals || [])[0];
  if(g){
    st.goal = { obiettivo_contatti:g.obiettivo_contatti, obiettivo_piani:g.obiettivo_piani, salvato:true };
    if(g.settimana !== settimana()) api.saveGoal(Object.assign({ partner_id:p.id, settimana:settimana() }, obiettiviSett())).catch(() => {});
  } else {
    const pr = proposta();
    st.goal = { obiettivo_contatti:pr.contatti, obiettivo_piani:pr.piani, salvato:false };
  }
  const mg = (mgoals || [])[0];
  if(mg){
    st.goalMese = { obiettivo_vp:Number(mg.obiettivo_vp), salvato:true };
    if(mg.mese !== primoDelMese()) api.saveMonthGoal({ partner_id:p.id, mese:primoDelMese(), obiettivo_vp:mg.obiettivo_vp }).catch(() => {});
  } else {
    st.goalMese = { obiettivo_vp:vpProposti(), salvato:false };
  }
  await preparaOggi();   // il Seguimi fissa le azioni di oggi quando ci sono gli obiettivi
}
function obiettiviSett(){ return { obiettivo_contatti:st.goal.obiettivo_contatti, obiettivo_piani:st.goal.obiettivo_piani }; }

/* Numeri del gruppo, storico e soglie: se qualcosa non risponde l'app va avanti con i numeri personali. */
async function caricaNumeri(){
  const pid = st.profilo.id;
  const [riep, prec, livelli] = await Promise.all([
    api.riepilogo(primoDelMese()).catch(() => []),
    api.riepilogo(mesePrecedente() + "-01").catch(() => []),  // serve anche al confronto nella scheda partner
    api.livelli().catch(() => [])
  ]);
  st.riep = riep || []; st.riepPrec = prec || []; st.livelli = livelli || [];
  try{ st.mesiReport = await api.mesiReport(pid) || []; }catch(e){ st.mesiReport = []; }
  /* le mie mappe degli ultimi 24 mesi (VP di Io, storico, primo ordine) e le date delle mappe di chi vedo */
  try{ st.mioReport = new Map((await api.mioReport(pid, spostaMese(meseDi(oggi()), -24) + "-01") || []).map(r => [meseDi(r.mese), r])); }
  catch(e){ st.mioReport = new Map(); }
  try{ st.dateMappe = new Map((await api.dateMappe(mesePrecedente() + "-01") || []).map(r => [r.partner_id + "|" + meseDi(r.mese), r.dati_al])); }
  catch(e){ st.dateMappe = new Map(); }
  try{ st.primiOrdini = new Map((await api.primiOrdini() || []).map(r => [r.partner_id, r])); }catch(e){ st.primiOrdini = new Map(); }
  /* 083: senza la migrazione (o senza rete) nessuno ha il segno: tutto come prima */
  try{ st.iscrizioniPagate = new Map((await api.iscrizioniPagate() || []).map(r => [r.partner_id, r])); }catch(e){ st.iscrizioniPagate = new Map(); }
  st.storico = storicoMappe();
  /* i mesi al 9% o più di chi vedo: chi ha già fatto il 9% con 3 linee non ha più il Path to Bronze come obiettivo */
  try{ const f = primaFoundation(), m = new Map();
    for(const r of (f && Number(f.percentuale) ? await api.mesiNove(Number(f.percentuale)) : []) || []) m.set(r.partner_id, (m.get(r.partner_id) || []).concat([r]));
    st.mesiNove = m; }catch(e){ st.mesiNove = new Map(); }
  st.mesiLinee = new Map();
  if(daPlatino(st.profilo.qualifica_iniziale)){
    const frontali = lineeDi(pid, rigaDi(st.riep, pid)).filter(l => l.id && l.id !== pid && st.struttura.some(p => p.id === l.id));
    st.mesiLinee = new Map(await Promise.all(frontali.map(l => api.mesiReport(l.id)
      .then(righe => [l.id, { nome:l.nome, righe:righe || [] }]).catch(() => [l.id, { nome:l.nome, righe:[] }]))));
  }
  const dal = [inizio4(), mesePrecedente() + "-01"].sort()[0];  // 4 settimane e tutto il mese prima
  const [att, goals, mgoals] = await Promise.all([
    api.attivitaGruppo(dal).catch(() => []),
    api.obiettiviGruppo(lunedi(piuGiorni(dal, -7))).catch(() => []),
    api.obiettiviMeseGruppo(meseDi(piuGiorni(dal, -31)) + "-01").catch(() => [])
  ]);
  st.gruppo4 = { att:att || [], goals:goals || [], mgoals:mgoals || [] };
}

async function aggiornaAttivita(){
  if(st.fase !== "home" || !st.profilo) return;
  try{
    st.att = await api.activities(st.profilo.id, [settimana(), primoDelMese()].sort()[0]) || [];
    await caricaNumeri();
    render();
  }catch(e){}
}

async function sessione(){
  const s = await api.session();
  if(s) return s;
  await api.signInAnon(await controlloSicurezza());
  return api.session();
}

/* Captcha Cloudflare Turnstile: solo quando un telefono entra la prima volta (nuovo accesso anonimo).
   Così nessun programma può creare migliaia di accessi finti. Supabase controlla il gettone. */
const TURNSTILE = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let turnstilePronto = null;
function caricaTurnstile(){
  if(window.turnstile) return Promise.resolve(window.turnstile);
  if(!turnstilePronto) turnstilePronto = new Promise((ok, ko) => {
    const s = document.createElement("script");
    s.src = TURNSTILE; s.async = true;
    s.onload = () => window.turnstile ? ok(window.turnstile) : ko(new Error("captcha_non_caricato"));
    s.onerror = () => { turnstilePronto = null; ko(new Error("captcha_non_caricato")); };
    document.head.appendChild(s);
  });
  return turnstilePronto;
}
async function controlloSicurezza(){
  if(!CFG.turnstileSiteKey) return null;
  const ts = await caricaTurnstile();
  return new Promise((ok, ko) => {
    const velo = document.createElement("div");
    velo.className = "captcha";
    velo.innerHTML = '<div class="captcha-box"><b>Un attimo</b><p>Controllo di sicurezza, solo al primo ingresso.</p><div class="captcha-widget"></div></div>';
    document.body.appendChild(velo);
    const fine = (f, v) => { velo.remove(); f(v); };
    ts.render(velo.querySelector(".captcha-widget"), {
      sitekey: CFG.turnstileSiteKey, language: "it", action: "ingresso",
      callback: t => fine(ok, t),
      "error-callback": () => fine(ko, new Error("captcha_non_riuscito")),
      "expired-callback": () => fine(ko, new Error("captcha_scaduto"))
    });
  });
}

async function vaiHome(profilo){
  st.profilo = profilo;
  salvaLocale(CHIAVE_INVITO, null); st.invito = null; st.invitoRiserva = null;
  await caricaTutto();
  /* chi è stato aggiunto a mano, la prima volta che entra, legge e accetta la privacy */
  st.fase = !profilo.privacy_accettata_il ? "privacy_primo" : senzaPerche() ? "obiettivo_primo" : "home";
  if(st.fase === "home") setTimeout(riconosciPlatino, 0);
  if(st.fase === "home") setTimeout(avvisoTuttaApp, 0);
  if(st.fase === "home") statoNotifiche().then(() => { render(); aggiornaPreviste(); });
  /* la scorciatoia sull'icona (pressione lunga): «Importa da Amway» */
  /* il tocco sugli avvisi degli appuntamenti (069): «./?apri=contatto|cliente&id=<id>» apre la scheda della persona, solo
     se è mia; «./?apri=incontro» il percorso di partenza sulla fase dell'incontro con lo sponsor; se non si può aprire, Io
     con la lista di oggi. «./?persona=<id>» (040) vale ancora per gli avvisi partiti prima della 069. */
  const qs = new URLSearchParams(location.search), apri = qs.get("apri") || (qs.has("persona") ? "persona" : "");
  if(apri){
    if(st.fase === "home") apriDaAvviso(apri, qs.get("id") || qs.get("persona"));
    try{ history.replaceState(null, "", location.pathname + location.hash); }catch(e){}
  }
  /* 065: il tocco sugli avvisi del gruppo (nuovo entrato, al suo posto nella mappa, fasi del percorso): «./?partner=<id>»
     (solo l'id interno) apre la scheda di quella persona; se non si può aprire (non la vedo, non è ancora al suo posto,
     o altro) si apre il Gruppo su «I tuoi nuovi in partenza». Se l'app era già aperta, il service worker la ricarica con
     questo indirizzo. */
  const daAvviso = (location.search.match(/[?&]partner=([0-9a-f-]{36})/) || [])[1];
  if(/[?&]partner=/.test(location.search)){
    if(st.fase === "home"){
      st.sheet = null;
      if(daAvviso && (st.struttura || []).some(x => x.id === daAvviso) && daAvviso !== profilo.id)
        setTimeout(() => AZIONI["apri-scheda"]({ dataset:{ id:daAvviso } }), 0);
      else { st.vista = "gruppo"; st.vaiNuoviPartenza = true; }
    }
    try{ history.replaceState(null, "", location.pathname + location.hash); }catch(e){}
  }
  /* «Condividi → Growup» dall'app Contatti: il service worker ha messo da parte nomi e numeri; si apre l'elenco */
  if(/[?&]condivisi=1/.test(location.search)){
    if(st.fase === "home") await prendiCondivisi();
    try{ history.replaceState(null, "", location.pathname + location.hash); }catch(e){}
  }
  if(st.fase === "home" && /[?&]importa=1/.test(location.search)){
    st.sheet = "importa-amway";
    try{ history.replaceState(null, "", location.pathname + location.hash); }catch(e){}
  }
}

async function caricaStruttura(){
  st.struttura = await api.struttura() || [];
  try{ st.accessi = new Map((await api.accessiStruttura() || []).map(r => [r.id, r])); }catch(e){ st.accessi = new Map(); }
  try{ st.ingressi = new Map((await api.ingressi() || []).map(r => [r.id, r.data_iscrizione])); }catch(e){ st.ingressi = new Map(); }
  try{ st.preferiti = new Set((await api.preferiti() || []).map(r => r.preferito_id)); }catch(e){}
  try{ st.nascosti = new Set((await api.nascosti() || []).map(r => r.nascosto_id)); }catch(e){}
  try{ st.prossime = new Map((await api.prossime() || []).map(r => [r.partner_id, r.prossima_qualifica])); }catch(e){ st.prossime = new Map(); }
  try{ st.inAttesa = await api.inAttesa() || []; }catch(e){ st.inAttesa = []; }
  try{ st.partenze = await api.partenze() || []; st.partenzaTolti = new Map((await api.partenzaTolti() || []).map(r => [r.nuovo_id, Number(r.fase)])); }
  catch(e){ st.partenze = st.partenze || []; st.partenzaTolti = st.partenzaTolti || new Map(); }
  await caricaSeguiti();
  try{ st.ordiniAttesa = new Set((await api.ordiniInAttesa() || []).map(r => r.id)); }catch(e){ st.ordiniAttesa = st.ordiniAttesa || new Set(); }
  try{ st.invitiMiei = await api.inviti() || []; }catch(e){ st.invitiMiei = []; }
  try{ st.fotoMesi = await api.fotografieMie() || []; }catch(e){ st.fotoMesi = []; }
}

async function entraConChiave(k){
  st.fase = "avvio"; render();
  try{
    await sessione();
    const p = await api.entra(k);
    ricordaChiave(k);
    await vaiHome(p);
    rispostaInAttesa();
  }catch(e){
    const m = messaggio(e);
    if(m === MESSAGGI_ERRORE.chiave_non_valida){ st.fase = "chiave_errata"; }
    else { st.errore = m; st.fase = "errore"; }
  }
  render();
}

async function apriInvito(codice){
  st.invito = codice; salvaLocale(CHIAVE_INVITO, codice);
  st.sponsorNome = ""; st.invitoInfo = null;
  try{ st.invitoInfo = await api.invitoAperto(codice) || { stato:"sconosciuto" }; }catch(e){ st.invitoInfo = null; }
  if(st.invitoInfo) st.sponsorNome = st.invitoInfo.da || "";
  if(st.invitoInfo && st.invitoInfo.stato !== "ok"){ salvaLocale(CHIAVE_INVITO, null); st.fase = "invito_chiuso"; return; }
  /* 043: senza profilo le tappe non si leggono; arrivano con l'invito aperto */
  if(st.invitoInfo && Array.isArray(st.invitoInfo.qualifiche) && st.invitoInfo.qualifiche.length) st.stages = st.invitoInfo.qualifiche;
  else if(!st.stages.length){
    try{ await sessione(); st.stages = await api.stages() || []; }catch(e){}
  }
  st.fase = "ingresso";
}

async function avvio(){
  /* la pagina ricaricata con un foglio o una scheda aperta: la voce della cronologia torna la base */
  if(history.state && history.state.growup) try{ history.replaceState(null, "", location.href); }catch(e){}
  /* il link del Target per il contatto: le otto domande, senza accesso */
  if(/^#t&/.test(location.hash)){ avviaContatto(location.hash); return; }
  /* le risposte del Target rimandate dal contatto: si leggono appena si è dentro */
  const r = location.hash.match(/^#r=(CL21-[0-9A-Za-z-]+)/);
  if(r){ salvaLocale(CHIAVE_RISPOSTA_T, r[1]); history.replaceState(null, "", location.pathname + location.search); }
  if(!api){ st.fase = "config"; render(); return; }
  const dalLink = leggiLink(location.hash.replace(/^#/, ""));
  /* la chiave non resta nella barra degli indirizzi: non si vede e non finisce negli screenshot */
  if(location.hash) history.replaceState(null, "", location.pathname + location.search);
  st.chiave = leggiLocale(CHIAVE_LOCALE);

  try{
    if(dalLink && dalLink.chiave){ await entraConChiave(dalLink.chiave); return; }
    const s = await api.session();
    if(s){
      const p = await api.collega();
      if(p && p.id){ await vaiHome(p); render(); rispostaInAttesa(); return; }
      /* tolto dalla struttura o bloccato da un admin: il telefono non entra più */
      if(await accessoNegato()) return;
    }
    if(dalLink && dalLink.vecchioInvito){ st.invitoInfo = { stato:"vecchio" }; st.fase = "invito_chiuso"; render(); return; }
    /* l'invito aperto prima di chiudere la pagina; un vecchio codice di 6 lettere rimasto salvato si dimentica */
    const salvato = leggiLocale(CHIAVE_INVITO), invito = (dalLink && dalLink.invito) || (/^[0-9a-f]{32}$/.test(salvato || "") ? salvato : null);
    if(salvato && !invito) salvaLocale(CHIAVE_INVITO, null);
    if(invito) await apriInvito(invito);
    else st.fase = "benvenuto";
  }catch(e){
    st.errore = messaggio(e); st.fase = "errore";
  }
  render();
}

/* ---- 9. Viste ---- */
/* #app si riscrive solo se è cambiato: così aprire un foglio (es. la privacy) non cancella
   quello che si sta scrivendo in un modulo. */
let ultimoApp = "", ultimoFoglio = "", ultimoFoglioNome = null;
/* I campi che si svuotavano: l'app ridisegna lo schermo quando arrivano dati nuovi (per esempio tornando sull'app da
   WhatsApp). Prima di riscrivere una parte si segna quello che la persona ha scritto o spuntato (solo i campi che ha
   toccato: valore diverso da quello proposto) e dove stava il cursore; dopo lo rimette nei campi uguali. */
function chiaveCampo(el){
  if(!el.name && !el.id) return null;
  const f = el.form && el.form.dataset ? el.form.dataset.form || "" : "";
  return [f, el.name || "#" + el.id, el.type === "radio" || el.type === "checkbox" ? el.value : ""].join("|");
}
function fotoCampi(radice){
  const campi = [];
  if(!radice) return { campi, fuoco:null };
  radice.querySelectorAll("input, textarea, select").forEach(el => {
    if(el.type === "file" || el.type === "hidden" || el.type === "submit" || el.type === "button") return;
    const k = chiaveCampo(el); if(!k) return;
    if(el.type === "radio" || el.type === "checkbox"){ if(el.checked !== el.defaultChecked) campi.push({ k, spunta:el.checked }); }
    else if(el.tagName === "SELECT"){ if([...el.options].some(o => o.selected !== o.defaultSelected)) campi.push({ k, valore:el.value }); }
    else if(el.value !== el.defaultValue) campi.push({ k, valore:el.value });
  });
  const a = document.activeElement, fuoco = a && radice.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) ? { k:chiaveCampo(a),
    da:(() => { try{ return a.selectionStart; }catch(e){ return null; } })(), a:(() => { try{ return a.selectionEnd; }catch(e){ return null; } })() } : null;
  return { campi, fuoco };
}
function rimettiCampi(radice, foto){
  if(!radice || !foto || (!foto.campi.length && !foto.fuoco)) return;
  const perChiave = new Map();
  radice.querySelectorAll("input, textarea, select").forEach(el => { const k = chiaveCampo(el); if(k && !perChiave.has(k)) perChiave.set(k, el); });
  /* prima le spunte (con «change», così si riaprono le parti che dipendono dalla scelta), poi i testi */
  for(const c of foto.campi.filter(c => "spunta" in c).sort((x, y) => x.spunta - y.spunta)){
    const el = perChiave.get(c.k); if(!el || el.checked === c.spunta) continue;
    el.checked = c.spunta; el.dispatchEvent(new Event("change", { bubbles:true }));
  }
  for(const c of foto.campi.filter(c => "valore" in c)){ const el = perChiave.get(c.k); if(el && el.value !== c.valore) el.value = c.valore; }
  if(foto.fuoco && foto.fuoco.k){
    const el = perChiave.get(foto.fuoco.k);
    if(el && document.activeElement !== el){ el.focus({ preventScroll:true });
      try{ if(foto.fuoco.da != null) el.setSelectionRange(foto.fuoco.da, foto.fuoco.a); }catch(e){} }
  }
}
/* Ricerca nella struttura: si filtra sulla pagina senza ridisegnarla, così la tastiera resta aperta.
   Restano visibili le persone trovate e la loro linea fino a te. */
function senzaAccenti(s){ return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
/* La ricerca nel Gruppo: compaiono solo le persone trovate, ognuna con la sua linea e il suo sponsor (percorsoHtml).
   Si fa sulle righe già nella pagina, senza ridisegnare (il campo di ricerca resta com'è). */
function applicaRicerca(){
  const ul = document.querySelector(".albero.struttura"), esito = document.getElementById("cerca-esito");
  if(!ul) return;
  const q = senzaAccenti(st.cerca), lis = [...ul.querySelectorAll("li")];
  ul.classList.toggle("in-ricerca", !!q);
  ul.querySelectorAll(".percorso").forEach(x => x.remove());
  if(!q){ lis.forEach(li => li.classList.remove("fuori", "trovato")); if(esito) esito.textContent = ""; etichettePiega(false); return; }
  const trovati = lis.filter(li => !li.classList.contains("io") && li.dataset.nome.includes(q));
  for(const li of lis){ li.classList.toggle("fuori", !trovati.includes(li)); li.classList.toggle("trovato", trovati.includes(li)); }
  /* sotto ogni persona trovata, la sua linea e il suo sponsor (si aggiungono solo durante la ricerca) */
  for(const li of trovati){ const p = st.struttura.find(x => x.id === li.dataset.id), n = li.querySelector(".nome");
    if(p && n) n.insertAdjacentHTML("beforeend", percorsoHtml(p)); }
  if(esito) esito.textContent = !trovati.length ? "Nessuno con questo nome nel tuo gruppo."
    : (trovati.length === 1 ? "1 persona trovata" : `${trovati.length} persone trovate`) + ": sotto ognuna la sua linea e il suo sponsor.";
}
/* L'etichetta ▾ N / ▸ N: fuori dalla ricerca segue i gruppi richiusi, durante la ricerca i gruppi aperti */
function etichettePiega(inRicerca){
  document.querySelectorAll(".albero.struttura .piega").forEach(b => {
    const aperto = inRicerca ? st.espansi.has(b.dataset.id) : !st.chiusi.has(b.dataset.id);
    b.textContent = `${aperto ? "▾" : "▸"} ${b.dataset.quanti}`;
    b.setAttribute("aria-expanded", aperto);
  });
}
let ultimoNav = null;
/* Un dito sullo schermo: la pagina non si ridisegna sotto il dito (12 dicembre 2026, punto 2 di Stefano). Un ridisegno che
   arriva da solo (i dati caricati dopo, come la linea più forte nell'analisi) sostituiva la tabella che si stava scorrendo:
   tornava all'inizio e il resto del gesto non faceva più niente. Ora aspetta che il dito si alzi (al massimo 4 secondi). */
let ditiGiu = 0, ditoDa = 0, renderDopoDito = false;
window.addEventListener("touchstart", e => { ditiGiu = e.touches.length; ditoDa = Date.now(); }, { capture:true, passive:true });
function ditoSu(e){
  ditiGiu = e && e.touches ? e.touches.length : 0;
  if(!ditiGiu && renderDopoDito){ renderDopoDito = false; setTimeout(render, 0); }
}
window.addEventListener("touchend", ditoSu, { capture:true, passive:true });
window.addEventListener("touchcancel", ditoSu, { capture:true, passive:true });
function ditoSulloSchermo(){ return ditiGiu > 0 && Date.now() - ditoDa < 4000; }
/* ridisegnando la stessa pagina, le tabelle e le righe che scorrono di lato restano dove erano (prima tornavano all'inizio) */
const SCORRONO_DI_LATO = "#app .tab-consigli, #app .struttura-riga";
function chiavePagina(){ return [st.fase, st.vista, st.sezPersone, st.sezIo, st.personaId, st.schedaId, st.invitoId, st.analisiId, st.expPersonaId].join("|"); }
function fotoLato(){
  const f = new Map(), conta = new Map();
  document.querySelectorAll(SCORRONO_DI_LATO).forEach(el => { const n = conta.get(el.className.split(" ")[0]) || 0;
    conta.set(el.className.split(" ")[0], n + 1); if(el.scrollLeft > 0) f.set(el.className.split(" ")[0] + "#" + n, el.scrollLeft); });
  return f;
}
function rimettiLato(f){
  if(!f.size) return;
  const conta = new Map();
  document.querySelectorAll(SCORRONO_DI_LATO).forEach(el => { const c = el.className.split(" ")[0], n = conta.get(c) || 0;
    conta.set(c, n + 1); const x = f.get(c + "#" + n); if(x) el.scrollLeft = x; });
}
let paginaDisegnata = null;
/* solo nei test: ridisegnare la pagina da capo, come quando arrivano dati nuovi */
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { ridisegna(){ ultimoApp = null; render(); } });
function render(){
  const app = document.getElementById("app");
  if(st.fase === "home" && ditoSulloSchermo()){
    if(!renderDopoDito){ renderDopoDito = true; setTimeout(() => { if(renderDopoDito){ renderDopoDito = false; render(); } }, 4100); }
    return;
  }
  renderDopoDito = false;
  /* 072: lasciando il Gruppo si torna a questo mese */
  if(st.foto && st.vista !== "gruppo" && st.vista !== "scheda") esciFoto();
  if(st.confronto && st.vista !== "gruppo") st.confronto = null;
  /* 088: senza l'interruttore la sezione Experience non esiste */
  if(st.vista === "experience" && !st.experience) st.vista = "io";
  /* «‹ Oggi» vale solo per la scheda aperta da Oggi, finché resta aperta */
  if(st.vista !== "persone" || !st.personaId) st.personaDa = null;
  /* la riga «perché» resta solo sulla scheda aperta dalla lista di Oggi o da «Prossimi 7 giorni» (vPerche) */
  if(st.perche && !(st.fase === "home" && (st.vista === "persone" && st.personaId === st.perche.id || st.vista === "scheda" && st.schedaId === st.perche.id))) st.perche = null;
  const viste = { avvio:vAvvio, config:vConfig, benvenuto:vBenvenuto, chiave_errata:vChiaveErrata,
                  ingresso:vIngresso, invito_chiuso:vInvitoChiuso, privacy_primo:vPrivacyPrimo, obiettivo_primo:vObiettivoPrimo, home:vHome, errore:vErrore,
                  contatto:vContatto, bloccato:vAccessoNegato, tolto:vAccessoNegato, fuori_mappa:vAccessoNegato };
  const html = (viste[st.fase] || vAvvio)();
  const prima = fotoMovimento();
  prima.pagina = cambioPagina() ? fotoPagina(app) : null;
  if(html !== ultimoApp){ const f = fotoCampi(app), lato = paginaDisegnata === chiavePagina() ? fotoLato() : new Map();
    app.innerHTML = html; ultimoApp = html; rimettiCampi(app, f); rimettiLato(lato); }
  paginaDisegnata = chiavePagina();
  /* la barra in basso (e la striscia delle sotto-schede, dove ci sono) in tutte le pagine dell'app */
  const conNav = st.fase === "home" && !!st.profilo, nav = conNav ? vNav() : "";
  document.body.classList.toggle("con-nav", conNav);
  document.body.classList.toggle("con-sottoschede", conNav && nav.includes("sottoschede"));
  if(nav !== ultimoNav){ document.getElementById("azioni").innerHTML = nav; ultimoNav = nav; }
  const foglio = document.getElementById("sheet");
  if(!st.sheet) chiudiFoglioPiano(foglio);
  /* il foglio aperto si riscrive solo se è cambiato, e quello che si stava scrivendo resta */
  /* in cima a ogni foglio la barretta da afferrare: tirandola giù (o toccandola) il foglio si chiude */
  const fhtml = st.sheet ? `<div class="sheet" data-act="chiudi-fuori"><div class="sheet-box" role="dialog" aria-modal="true"><button type="button" class="sheet-maniglia"
    data-act="sheet-maniglia" aria-label="Chiudi il foglio (o trascinalo giù)"><i aria-hidden="true"></i></button>${vSheet()}</div></div>` : "";
  if(fhtml !== ultimoFoglio || !foglio.firstElementChild !== !fhtml){
    const stesso = !!fhtml && !!ultimoFoglio && st.sheet === ultimoFoglioNome, f = stesso ? fotoCampi(foglio) : null;
    foglio.innerHTML = fhtml; ultimoFoglio = fhtml; ultimoFoglioNome = st.sheet;
    if(f) rimettiCampi(foglio, f);
  }
  applicaRicerca();
  filtroInVista();
  muoviDopo(prima);
  misuraStruttura(); misuraTabelle();
  aggiornaPreviste();
  allineaStoria();
  /* 065: aperto dal tocco su un avviso, la scheda non si poteva aprire: si va a «I tuoi nuovi in partenza» */
  if(st.vaiNuoviPartenza && st.vista === "gruppo"){ st.vaiNuoviPartenza = false;
    const np = document.querySelector(".card.nuovi-partenza"); if(np) np.scrollIntoView({ block:"start" }); }
  /* 069: aperto dal tocco su un avviso: il percorso sulla fase dell'incontro, o la lista di oggi */
  if(st.scorriA && st.vista === "io"){ const q = st.scorriA; st.scorriA = null;
    const el = document.querySelector("#app " + q); if(el) el.scrollIntoView({ block:"start" }); }
  scorriPerche();
}
/* 069: dove porta il tocco su un avviso di appuntamento (solo il tipo e l'id interno nell'indirizzo) */
function apriDaAvviso(tipo, id){
  st.sheet = null; st.invitoId = null; st.target = null;
  if(tipo === "incontro" && percorsoAttivo()){
    st.vista = "io"; st.sezIo = "giorno"; st.personaId = null; st.percorsoFase = "sponsor"; st.scorriA = ".percorso-partenza"; return;
  }
  /* 092: una persona nuova da un invito di Experience */
  if(tipo === "experience" && st.experience){ st.vista = "experience"; st.expPersonaId = null; return; }
  if(["contatto", "cliente", "persona"].includes(tipo) && /^[0-9a-f-]{36}$/.test(id || "")){
    const p = (st.persone || []).find(x => x.id === id && (!x.proprietario || x.proprietario === st.profilo.id));
    if(p){ st.personaDa = null; st.vista = "persone"; st.sezPersone = p.esito === "cliente" ? "clienti" : "lista"; st.personaId = p.id; return; }
  }
  st.vista = "io"; st.sezIo = "giorno"; st.personaId = null; st.scorriA = ".oggi-lista";
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { apriDaAvviso });
/* le righe di filtri che scorrono di lato: il filtro acceso resta sempre in vista (anche dopo un ridisegno) */
function filtroInVista(){
  document.querySelectorAll("#app .filtri").forEach(f => {
    const b = f.querySelector(".btn.on");
    if(!b) return;
    const sx = b.offsetLeft - f.offsetLeft, dx = sx + b.offsetWidth;
    if(sx < f.scrollLeft || dx > f.scrollLeft + f.clientWidth) f.scrollLeft = Math.max(0, dx - f.clientWidth + 16);
  });
}

function vAvvio(){ return `<div class="centro"><p class="muted">Caricamento…</p></div>`; }
function vConfig(){
  return `<div class="centro"><h1>Growup Team</h1>
    <p class="muted">L'app non è ancora collegata al database. Manca l'indirizzo o la chiave pubblica di Supabase in <code>config.js</code> (vedi LEGGIMI.md).</p></div>`;
}
function vErrore(){
  return `<div class="centro"><h1>Ops</h1><p class="muted">${esc(st.errore)}</p>
    <div class="row" style="margin-top:12px"><button class="btn primary" data-act="ricarica">Riprova</button></div></div>`;
}

function marchio(){ return `<div class="eyebrow">A&amp;S · Growup Team</div>`; }

function formIncolla(){
  return `<form data-form="incolla" class="card" novalidate>
    ${navigator.clipboard && navigator.clipboard.readText ? `<button type="button" class="btn primary wide" data-act="incolla-appunti">Incolla il link personale</button>
    <p class="small" style="margin:8px 0 4px">Prima copia il link dal messaggio che ti sei mandato su WhatsApp o Telegram
      (tieni premuto sul messaggio → Copia). Oppure incollalo qui:</p>` : ""}
    <label class="field" style="margin:0"><span>Incolla qui il tuo link personale</span>
      <input name="link" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://…/growup-team/#chiave=…"></label>
    <button class="btn wide${navigator.clipboard && navigator.clipboard.readText ? "" : " primary"}" style="margin-top:12px">Entra</button>
  </form>`;
}

function vBenvenuto(){
  return `<div class="centro">
    ${marchio()}
    <h1 style="margin-top:6px">Entra in Growup</h1>
    ${installata() ? `<p class="muted">Growup è installata: la prima volta entra con il tuo <b>link personale</b>, quello che ti sei
      salvato su WhatsApp o Telegram. Copialo dal messaggio e tocca «Incolla il link personale». Poi resti dentro.</p>` : `<p class="muted">Per entrare apri il tuo <b>link personale</b>: quello che ti sei salvato su WhatsApp o Telegram
      quando sei entrato la prima volta. Toccalo da lì, oppure copialo e incollalo qui sotto.</p>`}
    ${formIncolla()}
    ${st.invitoRiserva ? `<button class="btn ghost wide" data-act="torna-invito">‹ Torna all'invito${st.sponsorNome ? " di " + esc(st.sponsorNome) : ""}</button>`
      : `<p class="small"><b>Sei nuovo?</b> In Growup si entra solo su invito: chiedi a chi ti invita il tuo invito personale.</p>`}
    <p class="small"><b>Hai perso il link?</b> Chiedi a Stefano e Alessia: te ne mandano uno nuovo.</p>
  </div>`;
}

async function accessoNegato(){
  let stato = null;
  try{ stato = await api.statoAccesso(); }catch(e){}
  if(stato !== "bloccato" && stato !== "tolto" && stato !== "fuori_mappa") return false;
  st.fase = stato; st.sheet = null; st.profilo = null; dimenticaExp(); render();
  return true;
}
function vAccessoNegato(){
  /* 050: chi non è più nella mappa Amway del suo gruppo ha l'app bloccata finché non ricompare */
  if(st.fase === "fuori_mappa") return `<div class="centro">
    ${marchio()}
    <h1 style="margin-top:6px">App bloccata</h1>
    <p class="muted">Non sei più nella mappa Amway del tuo gruppo, quindi Growup è bloccata. Se rientri in una mappa si sblocca da
      sola, con tutti i tuoi dati. Dopo 12 mesi fuori dalla mappa i tuoi dati vengono cancellati.</p>
  </div>`;
  const bloccato = st.fase === "bloccato";
  return `<div class="centro">
    ${marchio()}
    <h1 style="margin-top:6px">${bloccato ? "Accesso sospeso" : "Accesso tolto"}</h1>
    <p class="muted">${bloccato ? "Il tuo accesso a Growup è sospeso. Per sapere di più parla con Stefano e Alessia."
      : "Questo accesso a Growup è stato tolto. Parla con chi ti ha invitato."}</p>
  </div>`;
}
/* "Da confermare" (il suo codice Amway non è ancora comparso in un report importato) e "Bloccato" */
function accessoDi(p){ return p && p.stato !== "gestito" && st.accessi ? st.accessi.get(p.id) : null; }
function daConfermare(p){ const a = accessoDi(p); return !!a && !a.confermato_il && !a.is_admin && p.id !== st.profilo.id; }
function bloccato(p){ const a = accessoDi(p); return !!a && !!a.bloccato_il; }
function etichetteAccesso(p){
  return `${bloccato(p) ? `<span class="pill r" title="App bloccata da un admin">Bloccato</span>` : ""}${daConfermare(p) ? `<span class="pill g" title="Il suo codice Amway non è ancora comparso in un report importato">Da confermare</span>` : ""}`;
}
function vChiaveErrata(){
  return `<div class="centro">
    <h1>Link non più valido</h1>
    <p class="muted">Questo link personale non funziona: forse è stato sostituito con uno nuovo.
      Cerca il più recente su WhatsApp o Telegram, oppure chiedi a Stefano e Alessia di mandartene uno nuovo.</p>
    ${formIncolla()}
  </div>`;
}

/* "La tua qualifica attuale" (13 novembre 2026; il significato resta «oggi», come deciso il 22 ottobre): Inizio, i pin
   (3%…21%) e le qualifiche Bronze/Argento. Sotto, quale percentuale e quale qualifica dichiarare.
   Primo ordine e primi clienti sono tappe del percorso, non qualifiche: non si dichiarano. */
function campiQualifica(scelta){
  scelta = scelta || {};
  const sel = v => v === (scelta.valore || "") ? " selected" : "";
  const qual = st.stages.filter(s => !TAPPE_DI_PERCORSO.includes(s.chiave))
    .map(s => `<option value="${esc(s.chiave)}"${sel(s.chiave)}>${esc(s.nome)}</option>`).join("");
  const pin = PIN.map(n => `<option value="pin:${n}"${sel("pin:" + n)}>${n}%</option>`).join("");
  const tappa = st.stages.find(s => s.chiave === scelta.valore);
  return `
      <label class="field"><span>La tua qualifica attuale</span>
        <select name="qualifica"><option value=""${sel("")}>Inizio (nessuna qualifica)</option>
          <optgroup label="Percentuale raggiunta">${pin}</optgroup>
          <optgroup label="Qualifiche">${qual}</optgroup></select>
        <span class="nota-qualifica">Percentuale: del mese scorso. Da Platino in su: dell'ultimo anno fiscale <span class="nowrap">(settembre–agosto).</span></span></label>
      <div data-mostra="prossima" ${daPlatino(scelta.valore) ? "" : "hidden"}>
        <label class="field"><span>Prossima qualifica che vuoi ottenere</span>
          <select name="prossima">${opzioniProssima(scelta.valore, scelta.prossima)}</select></label>
      </div>
      <div data-mostra="mese" ${tappa && (tappa.pagamenti_max || conMeseArgento(tappa.chiave)) ? "" : "hidden"}>
        <label class="field"><span data-etichetta-mese>${etichettaMese(scelta.valore)}</span>
          <input type="month" name="mese" max="${meseDi(oggi())}" value="${esc(scelta.mese || "")}"></label>
      </div>
      <div data-mostra="pagamenti" ${tappa && tappa.pagamenti_max ? "" : "hidden"}>
        <label class="field"><span>Pagamenti già ricevuti (su 12)</span>
          <input type="number" name="pagamenti" min="0" max="12" inputmode="numeric" value="" placeholder="${Number(scelta.pagamenti) || 0}" data-vuoto></label>
      </div>
`;
}
/* Argento e Oro: serve il mese della prima qualifica Argento, da cui si importano i report per contare i mesi */
function conMeseArgento(chiave){ return chiave === "argento" || chiave === "oro"; }
function etichettaMese(chiave){ return conMeseArgento(chiave) ? "Mese della prima qualifica Argento" : "Mese della prima qualifica"; }
/* le qualifiche sopra quella dichiarata (da Platino in su) */
function opzioniProssima(qualifica, scelta){
  const o = ordineDi(qualifica);
  return `<option value="">Non ancora scelta</option>` + st.stages.filter(s => o && s.ordine > o)
    .map(s => `<option value="${esc(s.chiave)}"${s.chiave === scelta ? " selected" : ""}>${esc(s.nome)}</option>`).join("");
}
/* Codice Amway Partner (il numero IBO): solo cifre. Serve ad abbinare le persone del report Amway. */
function campoCodice(obbligatorio, valore){
  return `<label class="field"><span>Codice Amway Partner${obbligatorio ? "" : ` <i>(facoltativo)</i>`}</span>
        <input name="codice_amway" type="text" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="es. 1234567" value="${esc(valore || "")}"></label>`;
}
function soloCifre(v){ return String(v || "").replace(/\D/g, ""); }
function codiceValido(c){ return /^\d{4,12}$/.test(c); }
function valoreQualifica(p){ return p.qualifica_iniziale || (p.percentuale_iniziale ? "pin:" + p.percentuale_iniziale : ""); }
/* chi è già in attività (scheda Oggi semplice, punto 1): all'ingresso ha dichiarato una qualifica diversa da «Inizio» (una
   percentuale o una qualifica, non una tappa del percorso di partenza). Le frasi non sono più da principiante. */
function inAttivita(p){
  return !!p && ((!!p.qualifica_iniziale && !TAPPE_DI_PERCORSO.includes(p.qualifica_iniziale)) || Number(p.percentuale_iniziale) > 0);
}
function testoPartenza(p){
  const t = st.stages.find(x => x.chiave === p.qualifica_iniziale);
  return [t ? t.nome : "", p.percentuale_iniziale ? p.percentuale_iniziale + "%" : ""].filter(Boolean).join(" · ") || "Inizio";
}
/* Dal modulo: { qualifica, percentuale, tappa, mese, pagamenti, data } */
function leggiQualifica(f){
  const v = f.qualifica.value || "";
  const percentuale = v.startsWith("pin:") ? Number(v.slice(4)) : null;
  const qualifica = v && !percentuale ? v : null;
  const t = st.stages.find(s => s.chiave === qualifica);
  const conPagamenti = !!(t && t.pagamenti_max), conMese = conPagamenti || conMeseArgento(qualifica);
  const prossima = daPlatino(qualifica) && f.prossima && f.prossima.value && ordineDi(f.prossima.value) > ordineDi(qualifica) ? f.prossima.value : null;
  return { qualifica, percentuale, tappa:t, prossima,
    mese: conMese && f.mese.value ? f.mese.value + "-01" : null,
    pagamenti: conPagamenti ? Math.max(0, Math.min(12, Number(f.pagamenti.value) || 0)) : 0,
    mancaMese: conMese && !f.mese.value };
}

/* L'ingresso che accoglie (consegna 9): chi ti ha invitato, un saluto con il tuo nome (una forma che va bene per tutti),
   cosa trovi nell'app e poi «Passo 1 di 2»: da dove parti in Amway. Il passo 2 è «Da dove parti?» (obiettivo e perché). */
function inizialiDi(nome){
  const p = String(nome || "").trim().split(/\s+/).filter(x => x && !/^(e|ed|&)$/i.test(x));
  return /\s(e|ed|&)\s/i.test(String(nome)) && p.length >= 2 ? `${p[0][0]}&${p[1][0]}`.toUpperCase() : p.slice(0, 2).map(x => x[0]).join("").toUpperCase();
}
function vIngresso(){
  const chi = st.sponsorNome || "", nome = st.invitoInfo && st.invitoInfo.nome ? nomeSaluto(st.invitoInfo.nome) : "";
  const plurale = /\s(e|ed|&)\s/i.test(chi);
  const punti = [["Il tuo obiettivo e il percorso", "quanto vuoi guadagnare e la strada per arrivarci"],
    ["La tua giornata", "la Lista, i clienti e la prossima cosa da fare"],
    ["Chi ti segue, al tuo fianco", "la tua upline vede solo i numeri, mai i nomi"]];
  return `<div class="ingresso">
    <section class="ingresso-testa">
      ${marchio()}
      ${chi ? `<div class="chi-invita"><span class="iniziali" aria-hidden="true">${esc(inizialiDi(chi))}</span>
        <span>${plurale ? "Ti hanno invitato" : "Ti ha invitato"} <b>${esc(chi)}</b></span></div>` : ""}
      <h1>${nome ? `Ciao ${esc(nome)},<br> ` : ""}ti diamo il benvenuto in Growup</h1>
      <p>L'app del nostro gruppo per crescere con metodo, un giorno alla volta.</p>
      <ul class="ingresso-punti">${punti.map(([t, d], i) => `<li><span class="n" aria-hidden="true">${i + 1}</span><span><b>${t}</b><br><span>${d}</span></span></li>`).join("")}</ul>
    </section>
    <div class="spread passo-ingresso"><span class="eyebrow">Passo 1 di 2 · Da dove parti in Amway</span>
      <span class="passi-mini" aria-hidden="true"><i class="on"></i><i></i></span></div>
    <form data-form="ingresso" class="card" novalidate>
      <p class="small" style="margin-top:0">Il tuo nome e il tuo codice Amway Partner li ha già scritti chi ti ha invitato: l'app li usa
        per metterti al posto giusto nel gruppo.</p>
      ${campiQualifica()}
      <p class="nota">Dichiara il punto giusto: è una tua responsabilità e lo potrai correggere tu dalla scheda Oggi.</p>

      <label class="check"><input type="checkbox" name="privacy" required>
        <span>Ho letto l'<button type="button" class="btn link" data-act="privacy" style="min-height:0;padding:0">informativa privacy</button>
        e accetto che i miei numeri (contatti, piani, VP) li vediamo io e la mia upline, mai i nomi della mia Lista.</span></label>

      <button class="btn primary wide" style="margin-top:16px" ${st.occupato ? "disabled" : ""}>Avanti</button>
      <p class="nota" style="text-align:center">Poi il passo 2: il tuo obiettivo e il tuo perché.</p>
      ${st.errore ? `<p class="errore">${esc(st.errore)}</p>` : ""}
    </form>
    <p class="small" style="text-align:center">Hai già un profilo? <button class="btn link" data-act="ho-gia">Entra con il tuo link personale</button></p>
  </div>`;
}

/* 041: il link d'invito non si può usare (già usato, scaduto, annullato, sconosciuto o il vecchio link generico) */
function vInvitoChiuso(){
  const s = (st.invitoInfo && st.invitoInfo.stato) || "sconosciuto";
  const [titolo, testo] = {
    usato:["Invito già usato", "Questo invito è già stato usato. Se sei tu, entra con il tuo link personale, quello che ti sei salvato su WhatsApp o Telegram."],
    scaduto:["Invito scaduto", "L'invito vale 7 giorni ed è scaduto. Chiedi a chi ti ha invitato di mandartene uno nuovo."],
    annullato:["Invito annullato", "Chi ti ha invitato ha annullato questo link. Chiedigli di mandartene uno nuovo."],
    vecchio:["Ora si entra solo su invito", "Questo link d'invito non vale più: in Growup ora si entra solo con un invito personale. Chiedi a chi ti invita di crearne uno per te."]
  }[s] || ["Link non valido", "Questo link d'invito non è valido. Chiedi a chi ti ha invitato di mandartene uno nuovo."];
  return `<div class="centro">
    ${marchio()}
    <h1 style="margin-top:6px">${titolo}</h1>
    <p class="muted">${testo}</p>
    <p class="small">Hai già un profilo? <button class="btn link" data-act="ho-gia">Entra con il tuo link personale</button></p>
  </div>`;
}

function testoPrivacy(){
  return `<div class="small stack" style="margin-top:10px">
      <p><b>Cosa raccogliamo.</b> Nome, data di iscrizione, qualifica e i tuoi numeri: quanti contatti,
        quanti piani, quanti VP, quanti clienti. Non serve la tua email.</p>
      <p><b>Chi li vede.</b> Tu e chi sta sopra di te nella tua organizzazione (la tua upline). Nessun altro.</p>
      <p><b>La tua lista e i tuoi clienti.</b> I nomi e i dati che scrivi nella pagina Persone (lista, Target, clienti e
        loro ordini) li vedi <b>solo tu</b>: né la tua upline né Stefano e Alessia. A chi ti segue arrivano soltanto i numeri
        (quanti in lista, piani, sì, clienti). Inserisci solo persone
        che conosci, con i dati che servono a ricontattarle; le togli quando vuoi.</p>
      <p><b>Il perché di chi segui.</b> Se segui una persona nuova che non usa l'app, puoi scrivere una nota con il suo perché:
        la vedi solo tu (né la persona, né la sua upline), non va nella copia dei dati e si cancella quando togli il segno o
        quando la persona esce dal gruppo.</p>
      <p><b>I «Fatto» della scheda Oggi.</b> Quando tocchi Fatto su una persona che segui si salvano solo il tipo di motivo e il
        giorno (mai testi): li vedi solo tu, da ogni telefono, e si cancellano con te o con la persona.</p>
      <p><b>Se scegli di condividere.</b> Se lo scegli tu, dal Profilo, il tuo sponsor e la tua upline vedono anche i numeri
        del Seguimi, i numeri che scrivi a mano (app CumLaude21, Training Day, Convention) e le tue abitudini. Mai i nomi.
        Lo spegni quando vuoi.</p>
      <p><b>A cosa servono.</b> A pianificare la tua settimana e a farti aiutare da chi ti segue.</p>
      <p><b>Dove stanno.</b> In un database ospitato nell'Unione Europea (Supabase).</p>
      <p><b>Per quanto.</b> Il tuo profilo resta finché sei nella mappa Amway del gruppo; se ne esci, i tuoi dati si
        cancellano da soli dopo 12 mesi. I nomi della lista e dei clienti si cancellano da soli 24 mesi dopo l'ultimo passo
        o ordine (ogni passo nuovo fa ripartire il conteggio), o prima se li togli tu. Le mappe dei mesi chiusi si conservano
        12 mesi, solo con i dati della mappa Amway (codice, nome, sponsor, VP e percentuale), poi si cancellano da sole.</p>
      <p><b>Chi ci aiuta.</b> Supabase (il database, nell'Unione Europea), GitHub (ospita l'app), Cloudflare (il
        controllo anti-robot al primo ingresso) e, se attivi le notifiche, il servizio del tuo telefono (Google, Apple):
        ognuno riceve solo quello che gli serve, mai i nomi della tua lista. Niente pubblicità e niente statistiche.</p>
      <p><b>I tuoi diritti.</b> Puoi chiedere in qualsiasi momento di vedere, correggere, scaricare o cancellare il tuo
        profilo e tutti i tuoi dati: scrivi a Stefano e Alessia (A&amp;S). Se pensi che i tuoi dati non siano trattati
        bene, puoi fare reclamo al Garante per la protezione dei dati personali (garanteprivacy.it).</p>
      <p><b>Solo maggiorenni.</b> Growup è riservata a chi ha almeno 18 anni.</p>
    </div>`;
}

function vPrivacyPrimo(){
  return `<div>
    ${marchio()}
    <h1 style="margin-top:6px">Ciao ${esc(nomeSaluto(st.profilo.nome))}</h1>
    <p class="muted">Il tuo profilo è già pronto: l'ha preparato chi ti segue. Prima di iniziare, leggi come usiamo i tuoi dati.</p>
    <form data-form="privacy-primo" class="card" novalidate>
      ${testoPrivacy()}
      <label class="check"><input type="checkbox" name="privacy" required>
        <span>Ho letto e accetto che i miei numeri siano visibili a me e alla mia upline.</span></label>
      <button class="btn primary wide" style="margin-top:16px">Inizia</button>
    </form>
  </div>`;
}

/* La barra in basso (11 dicembre 2026, punto 3, scelta di Stefano): Oggi · Persone · Gruppo · Obiettivo, fissa in fondo, con
   icona e nome sempre visibili; quella accesa in pesca, con l'icona piena e il nome in grassetto (si riconosce anche senza
   colore). Sopra, solo dove ci sono, le sotto-schede in una striscia fissa (Il mio giorno · Il mio mese; Lista · Clienti ·
   Target), separata da una linea sottile. In alto resta solo il titolo, che scorre via. Ogni sezione ricorda l'ultima
   sotto-scheda (st.sezIo, st.sezPersone); toccare la sezione accesa riporta in cima. Con la tastiera aperta le due barre
   spariscono (body.tastiera); i fogli le coprono. */
function vSottoschede(){
  /* versione semplificata: «Il mio mese» non c'è (se ci si arriva lo stesso, le linguette tornano per uscirne) */
  return st.vista === "io" ? (versioneSemplice() && st.sezIo !== "guida" ? "" : vSezioniIo())
    : st.vista === "persone" && (st.sezPersone === "target" ? !st.invitoId : !st.personaId) ? vSezioniPersone() : "";
}
function vNav(){
  const sotto = vSottoschede();
  return `<nav class="nav-basso" aria-label="Sezioni">${sotto ? `<div class="sottoschede">${sotto}</div>` : ""}${vSelettore()}</nav>`;
}
/* La scheda partner si apre sopra la sezione da cui si parte (10 dicembre 2026, scelta di Stefano): in alto resta accesa quella
   sezione (Oggi, Obiettivo, Persone o Gruppo) e «‹ Oggi» / «‹ Obiettivo» / «‹ Il mio gruppo» in cima alla scheda, Indietro del
   telefono e lo scorrimento verso destra riportano lì, allo stesso punto della pagina. La partenza (st.schedaDa: lo stato
   della pagina con lo scorrimento) si ricorda quando si apre la prima scheda; da una scheda all'altra resta quella. Aperta da
   altre pagine (Profilo, Analisi) la partenza è il Gruppo, come prima. Solo in memoria. */
const SEZIONI_BASE = ["obiettivo", "io", "persone", "experience", "gruppo"];
const NOMI_SEZIONE = { obiettivo:"Obiettivo", io:"Oggi", persone:"Persone", experience:"Experience", gruppo:"Il mio gruppo" };
function sezioneAccesa(){ return st.vista === "scheda" ? (st.schedaDa ? st.schedaDa.vista : "gruppo") : st.vista; }
function ricordaPartenzaScheda(){
  if(st.vista === "scheda") return;
  st.schedaDa = SEZIONI_BASE.includes(st.vista) ? statoPagina() : null;
}
/* La scheda di una persona della Lista o dei Clienti aperta da Oggi (11 dicembre 2026, punto 3, scelta di Stefano): in cima
   «‹ Oggi», che riporta a Oggi allo stesso punto (come la scheda partner); aperta da Persone resta «‹ La mia lista» /
   «‹ I miei clienti». In basso resta accesa Persone (le schede di Lista e Clienti stanno lì). Solo in memoria. */
function daOggi(){ st.personaDa = st.vista === "io" ? "io" : null; }
function tornaPersona(testo, act){
  return st.personaDa === "io" ? `<button class="btn link" data-act="persona-a-oggi" style="padding:0">‹ Oggi</button>`
    : `<button class="btn link" data-act="${act}" style="padding:0">‹ ${testo}</button>`;
}
function nomePartenza(){ return NOMI_SEZIONE[st.schedaDa ? st.schedaDa.vista : "gruppo"]; }
/* chiude la scheda (e quelle aperte scendendo lungo le linee): si torna alla sezione di partenza, allo stesso punto */
function chiudiScheda(){
  const f = st.schedaDa;
  st.schedaDa = null; st.schedaPila = []; st.versoNav = -1;
  /* la strada per tornare non porta più alla scheda */
  st.ritorni = (st.ritorni || []).filter(r => r.vista !== "scheda" && r.dopo.vista !== "scheda");
  nonRicordare = true;
  if(!f){ AZIONI["vista-gruppo"](); return; }
  for(const k of CAMPI_PAGINA) st[k] = f[k];
  st.schedaId = null; st.fotoSchedaCod = null;
  render(); window.scrollTo(0, f.y);
}
/* le icone della barra in basso: vuote, e piene per la sezione accesa */
const ICONE_NAV = {
  io:on => `<circle cx="12" cy="12" r="4.2"${on ? ` fill="currentColor"` : ""}/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>`,
  persone:on => `<circle cx="9" cy="8" r="3.6"${on ? ` fill="currentColor"` : ""}/><path d="M2.5 20.5c0-3.9 2.9-6.4 6.5-6.4s6.5 2.5 6.5 6.4z"${on ? ` fill="currentColor"` : ""}/><path d="M15.6 4.8a3.4 3.4 0 0 1 0 6.5M18 14.6c2.2.8 3.5 2.9 3.5 5.9"/>`,
  experience:on => `<path d="M10 4.2c.9 4.6 2.7 6.4 7.3 7.3-4.6.9-6.4 2.7-7.3 7.3-.9-4.6-2.7-6.4-7.3-7.3 4.6-.9 6.4-2.7 7.3-7.3z"${on ? ` fill="currentColor"` : ""}/><path d="M18.8 2.6v4.2M16.7 4.7h4.2M18.8 17v4.2M16.7 19.1h4.2"/>`,
  gruppo:on => `<rect x="9" y="2.8" width="6" height="5.4" rx="1.6"${on ? ` fill="currentColor"` : ""}/><rect x="2.8" y="15.8" width="6" height="5.4" rx="1.6"${on ? ` fill="currentColor"` : ""}/><rect x="15.2" y="15.8" width="6" height="5.4" rx="1.6"${on ? ` fill="currentColor"` : ""}/><path d="M12 8.2v3.8M5.8 15.8V12h12.4v3.8"/>`,
  obiettivo:on => `<path d="M5.5 21.5V3"/><path d="M5.5 3.8h12.6l-2.6 4.3 2.6 4.3H5.5"${on ? ` fill="currentColor"` : ""}/>`
};
/* 24 dicembre 2026 (088): per chi ha Experience accesa le voci sono 5, con Experience dopo Persone; per gli altri restano 4 */
const SEZIONI_NAV = [["io", "Oggi"], ["persone", "Persone"], ["experience", "Experience"], ["gruppo", "Gruppo"], ["obiettivo", "Obiettivo"]];
function sezioniNav(){ return SEZIONI_NAV.filter(([k]) => k !== "experience" || st.experience); }
function vSelettore(){
  const acc = sezioneAccesa(), voci = sezioniNav(), nuove = st.experience ? nuoveExp().length : 0;
  return `<div class="schede${voci.length === 5 ? " cinque" : ""}" role="tablist" aria-label="Sezioni">${voci.map(([k, t]) => `<button role="tab" aria-selected="${acc === k}" class="${acc === k ? "on" : ""}" data-act="vista-${k}">
    <span class="nav-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICONE_NAV[k](acc === k)}</svg>${k === "experience" && nuove ? `<b class="nav-num">${nuove > 9 ? "9+" : nuove}</b>` : ""}</span><span class="nav-t">${t}</span>${
      k === "experience" && nuove ? `<span class="visually-hidden">, ${plur(nuove, "persona nuova", "persone nuove")}</span>` : ""}</button>`).join("")}
  </div>`;
}

/* I pulsanti che vedono solo gli admin: sotto, in piccolo, "Solo Admin" (largo: per i pulsanti a tutta larghezza) */
function soloAdmin(html, largo){ return `<span class="solo-admin-box${largo ? " largo" : ""}">${html}<span class="solo-admin">Solo Admin</span></span>`; }
/* In fondo a ogni pagina: link personale, privacy, uscita (prima stavano nel menu ⋯). */
/* Copia di sicurezza (solo admin): un file con tutti i dati, da scaricare una volta al mese e tenere su Google Drive */
function vCopiaDati(){
  const ultima = leggiLocale(CHIAVE_ULTIMA_COPIA), giorni = ultima ? giorniTra(ultima, oggi()) : null;
  return `<div class="copia-dati">
    ${soloAdmin(`<button class="btn small" data-act="copia-dati">Scarica la copia dei dati</button>`)}
    <p class="nota" style="margin:6px 0 0">${ultima ? `Ultima copia da questo telefono: ${dataIt(ultima)}${giorni > 35 ? " · è passato più di un mese" : ""}.`
      : "Nessuna copia scaricata da questo telefono."} Una volta al mese.</p>
  </div>`;
}
/* L'omino in alto a destra (ottimizzazione 3, come nell'app Amway): apre «Il mio profilo» */
function omino(){
  return `<button class="omino${st.vista === "profilo" ? " on" : ""}" data-act="vista-profilo" aria-label="Il mio profilo">
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg></button>`;
}
/* Il glossario (testi approvati da Stefano) */
const GLOSSARIO = [
  ["VP personali (VPP)", "I punti volume dei tuoi ordini e di quelli dei tuoi clienti nel mese."],
  ["VP di gruppo (VPG)", "I tuoi VP personali più quelli di tutte le persone sotto di te."],
  ["Linea / linea attiva", "Una persona che hai sponsorizzato tu, con tutto il suo gruppo. È attiva quando il suo gruppo fa almeno la soglia di VP del mese."],
  ["Mese da Argento", "Un mese al 21%: senza linee al 21%, con due o più linee al 21%, oppure con una linea al 21% e almeno 4.000 VP di gruppo fuori da quella linea. Altrimenti è solo «21%»."],
  ["Report mappe", "Il file CSV della tua linea che scarichi dal sito Amway: da lì l'app prende i numeri ufficiali."],
  ["Follow-up", "Risentire chi ha visto il piano, per rispondere alle sue domande e capire se vuole partire."],
  ["Anno fiscale", "Da settembre ad agosto. Oro e Platino, la prima volta, si contano sui 12 mesi che partono dal primo mese da Argento; dal secondo anno sull'anno fiscale, come le qualifiche sopra."]];
/* «Il mio profilo» (ottimizzazione 3): i dati del profilo, il link, le cose da fare una volta sola, il glossario, privacy ed
   Esci; per gli admin la sezione Admin. Prima stava in fondo a ogni pagina. */
function vProfilo(){
  const p = st.profilo, adm = p.is_admin;
  const voce = (act, testo, extra) => `<button class="voce-profilo" data-act="${act}"${extra || ""}><span class="grow">${testo}</span><span class="fr" aria-hidden="true">›</span></button>`;
  const gloss = st.aiuti.has("glossario");
  return `<button class="btn link" data-act="profilo-indietro" style="padding:0">‹ Indietro</button>
  <div class="card profilo">
    <h2>${esc(p.nome)}</h2>
    <div class="riga-profilo"><span>Codice Amway Partner</span><span>${p.codice_amway ? `<b>${esc(p.codice_amway)}</b>` : "non ancora scritto"}
      ${adm ? soloAdmin(`<button class="btn link small" data-act="codice" data-id="${esc(p.id)}" style="min-height:0;padding:0 4px">Correggi</button>`) : ""}</span></div>
    <div class="riga-profilo"><span>Punto di partenza <b>${esc(testoPartenza(p))}</b></span>
      <button class="btn small ghost" data-act="partenza">Modifica</button></div>
  </div>
  ${vSeguimiProfilo()}
  <div class="card voci-profilo">
    ${vNotificheProfilo()}
    ${vAvvisiProfilo()}
    ${voce("mia-chiave", "Il mio link personale")}
    ${puoInstallare() ? voce("installa-si", "Installa l'app") : ""}
    <button class="voce-profilo" data-act="aiuto" data-k="glossario" aria-expanded="${gloss}"><span class="grow">Glossario</span>
      <span class="fr" aria-hidden="true">${gloss ? "▴" : "▾"}</span></button>
    ${gloss ? `<dl class="glossario">${GLOSSARIO.map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join("")}</dl>` : ""}
    ${voce("privacy", "Privacy")}
  </div>
  ${adm ? `<div class="card admin-profilo">
    <span class="eyebrow">Admin</span>
    ${vCopiaDati()}
    <div class="row" style="margin-top:8px;gap:6px">${soloAdmin(`<button class="btn small ghost" data-act="listino">Listino</button>`)}
      ${soloAdmin(`<button class="btn small ghost" data-act="codici-tolti">Codici Amway tolti</button>`)}</div>
  </div>` : ""}
  <p class="nota" style="text-align:center">Per cancellare il profilo e i tuoi dati scrivi a Stefano e Alessia.</p>
  <div class="row" style="justify-content:center"><button class="btn ghost" data-act="esci">Esci</button></div>`;
}

function vHome(){
  const p = st.profilo;
  const gruppo = st.vista === "gruppo" || st.vista === "scheda";
  const persone = alberoSotto(p.id, 0).length;
  if(st.vista === "persone") return `
  <div class="testata">
    <div>${marchio()}<h1>${st.invitoId ? "Target" : st.personaId ? (st.sezPersone === "clienti" ? "I miei clienti" : "La mia lista") : "Persone"}</h1></div>
    ${omino()}
  </div>
  ${vPersone()}
  `;
  if(st.vista === "experience") return `
  <div class="testata">
    <div>${marchio()}<h1>Experience</h1></div>
    ${omino()}
  </div>
  ${vExperience()}
  `;
  if(st.vista === "analisi") return `
  <div class="testata">
    <div>${marchio()}<h1>${st.analisiId === p.id ? "La mia analisi" : "Analisi"}</h1></div>
    ${omino()}
  </div>
  ${vAnalisi()}
  `;
  if(st.vista === "profilo") return `
  <div class="testata">
    <div>${marchio()}<h1>Il mio profilo</h1></div>
    ${omino()}
  </div>
  ${vProfilo()}`;
  if(st.vista === "obiettivo") return `
  <div class="testata">
    <div>${marchio()}<h1>Il mio obiettivo</h1></div>
    ${omino()}
  </div>
  ${vObiettivo()}
  `;
  return `
  <div class="testata">
    <div>${marchio()}<h1>${st.vista === "scheda" ? "Scheda partner" : gruppo ? "Il mio gruppo" : `Ciao ${esc(nomeSaluto(p.nome))}`}</h1>
      ${st.vista === "gruppo" && st.confronto ? `<p class="small" style="margin:0">Confronto di ${st.confronto.scelti.length === 1 ? "1 mese chiuso" : `${st.confronto.scelti.length} mesi chiusi`}</p>`
        : st.vista === "gruppo" && fotoAttiva() ? `<p class="small" style="margin:0">Fotografia di ${esc(nomeMese(st.foto.mese.slice(0, 7)))}</p>`
        : st.vista === "gruppo" && !gruppoSemplice() ? `<p class="small" style="margin:0"><span>${persone === 1 ? "1 persona" : `${num(persone)} persone`}</span>
        · <span class="mappa-gruppo">VP: ${esc(testoMappa(meseDi(oggi())))}</span></p>` : ""}</div>
    ${omino()}
  </div>
  ${st.vista === "scheda" ? (fotoAttiva() && st.fotoSchedaCod ? vSchedaFoto() : vScheda()) : gruppo && st.confronto ? vConfrontoMesi() : gruppo && fotoAttiva() ? `
  ${vFasciaFoto()}
  ${vStrutturaFoto()}` : gruppo && gruppoSemplice() ? vGruppoSemplice() : gruppo ? `
  ${vNuoviInPartenza()}
  ${vPreferiti()}
  ${vStruttura()}
  ${vInAttesa()}
  ${vStoricoGruppo()}
  ${vInvita()}` : st.sezIo === "guida" ? (percorsoAttivo() ? vGuida() : vIlMioMese()) : percorsoAttivo() ? `
  ${vDomandaCondividi()}
  ${vDomandaNotifiche()}
  ${festaDaFare() ? vFesta() : ""}
  ${vPercorso()}
  ${st.seguimi.attivo && oggiSeguimi() ? vOggiPerTe() : vOggiLista()}
  ${vDaSeguire()}
  ${vSerie()}
  ${vMioMese()}
  ${vPromemoriaChiusura()}
  ${vOggi()}
  ${vAzioni()}` : `
  ${vStrisciaOggi()}
  ${vListaOggi()}
  ${vInFondo()}
  ${vAzioni()}`}
  `;
}

function testoChiave(){ return "La mia chiave per entrare in Growup Team. È personale, non inoltrarla:"; }
function bottoniChiave(){
  return `<div class="condividi">
      <a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(testoChiave() + " " + linkPersonale())}">WhatsApp</a>
      <a class="btn tg" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(linkPersonale())}&text=${encodeURIComponent(testoChiave())}">Telegram</a>
      <button class="btn" data-act="copia-chiave">Copia link</button>
      ${navigator.share ? `<button class="btn" data-act="condividi-chiave">Altro…</button>` : ""}
    </div>`;
}
/* ---- Installare l'app: guida per Android e iPhone ---- */
function installata(){
  try{ return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; }catch(e){ return false; }
}
let promptInstalla = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); promptInstalla = e; if(st.fase === "home") render(); });
window.addEventListener("appinstalled", () => { promptInstalla = null; salvaLocale(CHIAVE_INSTALLA_NO, "1"); if(st.fase === "home") render(); });
function puoInstallare(){ return !installata() && (suAndroid() || suIos()); }
/* Su iPhone "Aggiungi alla schermata Home" c'è solo in Safari (e in Chrome): non nei browser interni delle app
   da cui spesso si aprono i link. Quelli riconoscibili si nominano; per gli altri resta la nota in fondo. */
function browserInterno(){
  const u = navigator.userAgent;
  if(/Instagram/i.test(u)) return "Instagram";
  if(/FBAN|FBAV|FB_IAB/i.test(u)) return "Facebook";
  if(/Telegram/i.test(u)) return "Telegram";
  if(/WhatsApp/i.test(u)) return "WhatsApp";
  return "";
}
/* la guida per installare (dentro «Primi passi») */
function corpoInstalla(){
  const interno = suIos() ? browserInterno() : "", chrome = /CriOS/.test(navigator.userAgent);
  const corpo = suIos() ? `
    ${interno ? `<p class="avviso-interno">Sei dentro <b>${interno}</b>: da qui l'app non si può installare. Copia il link e apri la pagina in <b>Safari</b>.</p>` : ""}
    <ol class="passi">
      <li>Tocca <b>Copia il mio link</b> qui sotto: ti servirà tra un attimo.</li>
      ${interno ? `<li>Tocca <b>•••</b> in alto (o l'icona della bussola) e scegli <b>Apri in Safari</b>.</li>` : ""}
      <li>${chrome ? "In Chrome tocca <b>Condividi</b> (in alto, nella barra dell'indirizzo)" : "In Safari tocca <b>Condividi</b> (il quadrato con la freccia in su)"}, scorri in basso e tocca <b>Aggiungi alla schermata Home</b>.</li>
      <li>Apri Growup dalla nuova icona e tocca <b>Incolla il link personale</b>: sei dentro, una volta per sempre.</li>
    </ol>
    ${interno ? "" : `<p class="nota">Non trovi «Aggiungi alla schermata Home»? Forse hai aperto il link dentro WhatsApp o Telegram:
      tocca <b>•••</b> in alto (o la bussola) e scegli <b>Apri in Safari</b>, poi riprova.</p>`}
    <p class="nota">Su iPhone l'app sulla Home non vede quello che hai fatto in Safari: per questo la prima volta ti chiede il link.</p>
    <div class="row" style="margin-top:10px"><button class="btn primary grow" data-act="copia-chiave">Copia il mio link</button>
      <button class="btn ghost" data-act="installa-no">Non ora</button></div>`
  : `
    ${promptInstalla ? "" : `<ol class="passi">
      <li>Tocca il menu <b>⋮</b> di Chrome in alto a destra.</li>
      <li>Tocca <b>Installa app</b> (o <b>Aggiungi a schermata Home</b> → <b>Installa</b>).</li>
    </ol>`}
    <p class="nota">Si apre a schermo intero, come un'app, ed entri già con il tuo profilo.</p>
    <div class="row" style="margin-top:10px">${promptInstalla ? `<button class="btn primary grow" data-act="installa">Installa</button>` : ""}
      <button class="btn ghost${promptInstalla ? "" : " grow"}" data-act="installa-no">${promptInstalla ? "Non ora" : "Fatto"}</button></div>`;
  return `<p class="small" style="margin:0">Avrai l'icona sulla Home e l'app a schermo intero, senza la barra del browser.</p>${corpo}`;
}

function nomiInLista(){ return (st.persone || []).filter(p => p.esito !== "cliente").length; }
/* ---- 039. Le notifiche: un riepilogo alle 8:30 (e, con la 040, l'avviso del prossimo passo), mai nomi.
   La domanda compare una volta sola per telefono; si accendono e spengono dal Profilo. Il telefono salva la sua
   iscrizione; l'app salva per i prossimi giorni solo dei numeri (notifiche_previste); invia il server. ---- */
const chiaveNotificheChiesto = () => "growup-team.notifiche-chiesto." + st.profilo.id;
function pushSupportato(){ return !!window.GROWUP_PUSH || ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window); }
function permessoNotifiche(){ try{ return window.GROWUP_PUSH ? window.GROWUP_PUSH.permesso() : Notification.permission; }catch(e){ return "default"; } }
function iosSenzaHome(){ return suIos() && !installata(); }
async function registrazionePush(){
  if(window.GROWUP_PUSH) return window.GROWUP_PUSH;
  return Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error("sw")), 8000))]);
}
async function statoNotifiche(){
  if(!pushSupportato() || iosSenzaHome()){ st.pushAttivo = false; return; }
  try{ const r = await registrazionePush(); st.pushAttivo = !!(await r.pushManager.getSubscription()) && permessoNotifiche() === "granted"; }
  catch(e){ st.pushAttivo = false; }
}
function daBase64url(s){ const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); }
async function attivaNotifiche(){
  salvaLocale(chiaveNotificheChiesto(), "1");
  if(iosSenzaHome()){ toast("Prima installa Growup sulla Home: poi le notifiche si attivano dal Profilo"); render(); return; }
  try{
    const permesso = window.GROWUP_PUSH ? await window.GROWUP_PUSH.chiedi() : await Notification.requestPermission();
    if(permesso !== "granted"){ st.pushAttivo = false; render(); toast("Notifiche non permesse: si cambiano dalle impostazioni del telefono"); return; }
    const chiave = await api.chiaveNotifiche();
    if(!chiave){ toast("Le notifiche non sono ancora pronte: riprova tra qualche minuto dal Profilo"); render(); return; }
    const r = await registrazionePush();
    const sub = (await r.pushManager.getSubscription()) || await r.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey:daBase64url(chiave) });
    const j = sub.toJSON ? sub.toJSON() : sub;
    await api.salvaTelefono({ endpoint:j.endpoint, p256dh:j.keys.p256dh, auth:j.keys.auth });
    st.pushAttivo = true; ultimePreviste = ""; aggiornaPreviste(); render(); toast("Notifiche attive: ogni mattina alle 8:30");
  }catch(e){ st.pushAttivo = false; render(); toast("Non riesco ad attivare le notifiche: riprova dal Profilo"); }
}
async function spegniNotifiche(){
  try{
    const r = await registrazionePush(), sub = await r.pushManager.getSubscription();
    if(sub){ const j = sub.toJSON ? sub.toJSON() : sub; await api.togliTelefono(j.endpoint); await sub.unsubscribe(); }
    st.pushAttivo = false; render(); toast("Notifiche spente su questo telefono");
  }catch(e){ toast(messaggio(e)); }
}
function vDomandaNotifiche(){
  if(!pushSupportato() || leggiLocale(chiaveNotificheChiesto()) === "1" || permessoNotifiche() !== "default" || st.pushAttivo) return "";
  return `<div class="card domanda-notifiche">
    <span class="eyebrow">Notifiche</span>
    <h3 style="margin-top:4px">Vuoi un promemoria ogni mattina?</h3>
    <p class="small" style="margin:6px 0 0">${iosSenzaHome()
      ? "Su iPhone le notifiche arrivano solo con Growup installata sulla Home (e iOS 16.4 o più). Installala, poi attivale dal Profilo."
      : "Alle 8:30 ti diciamo cosa c'è da fare oggi, e prima di un passo con l'ora ti avvisiamo (di solito 30 minuti prima: lo scegli tu). Senza nomi. Le spegni quando vuoi dal Profilo."}</p>
    <div class="row" style="gap:8px;margin-top:10px">${iosSenzaHome()
      ? `<button class="btn grow" data-act="notifiche-no">Ho capito</button>`
      : `<button class="btn primary grow" data-act="notifiche-si">Sì, attiva</button><button class="btn grow" data-act="notifiche-no">Non ora</button>`}</div>
  </div>`;
}
/* 13 novembre 2026 (scelta di Stefano): quando il Seguimi si accende (i nuovi alla festa della partenza, gli avviati al primo
   ingresso), una volta sola, in cima a Io la domanda sulla condivisione con lo sponsor e l'upline. Nessuna scelta già fatta:
   «Sì, condividi» accende «condividi» in seguimi; «Non ora» lo lascia spento. Dopo una risposta (o una scelta
   dall'interruttore del Profilo) non torna: è ricordata su questo telefono. Non a chi condivide già, a chi ha il Seguimi
   spento, né nella versione semplificata. */
const chiaveDomandaCondividi = () => "growup-team.domanda-condividi." + st.profilo.id;
function vDomandaCondividi(){
  const s = st.seguimi || {};
  if(!s.attivo || s.condividi || versioneSemplice() || leggiLocale(chiaveDomandaCondividi()) === "1") return "";
  return `<div class="card domanda-condividi">
    <span class="eyebrow">Seguimi</span>
    <h3 style="margin-top:4px">Vuoi che il tuo sponsor e la tua upline vedano come va il tuo Seguimi?</h3>
    <p class="small" style="margin:6px 0 0">Così possono aiutarti quando ti fermi. Vedono i numeri, mai i nomi.</p>
    <div class="row" style="gap:8px;margin-top:10px"><button class="btn primary grow" data-act="condividi-si">Sì, condividi</button>
      <button class="btn grow" data-act="condividi-no">Non ora</button></div>
  </div>`;
}
function vNotificheProfilo(){
  if(!pushSupportato()) return "";
  const negato = permessoNotifiche() === "denied", on = !!st.pushAttivo;
  return `<button class="interruttore notifiche-interruttore" role="switch" aria-checked="${on}" data-act="${on ? "notifiche-spegni" : "notifiche-si"}"${negato || iosSenzaHome() ? " disabled" : ""}>
    <span class="grow" style="text-align:left">Notifiche su questo telefono<br><span class="small">${iosSenzaHome() ? "Su iPhone serve Growup installata sulla Home"
      : negato ? "Bloccate dalle impostazioni del telefono: permettile da lì" : "Ogni mattina alle 8:30 e prima dei passi con l'ora"}</span></span>
    <span class="toggle${on ? " on" : ""}" aria-hidden="true"></span></button>
  ${on ? `<button class="voce-profilo" data-act="notifiche-prova"><span class="grow">Manda una notifica di prova</span><span class="fr" aria-hidden="true">›</span></button>` : ""}`;
}
/* 069: le scelte predefinite degli avvisi degli appuntamenti (partners.avviso_predefinito, avviso_piano_ieri) */
function vAvvisiProfilo(){
  const ieri = pianoIeriPredefinito();
  return `<button class="voce-profilo" data-act="avviso-predefinito"><span class="grow">Avviso predefinito degli appuntamenti<br>
      <span class="small">${esc(testoAvviso(avvisoPredefinito()))}</span></span><span class="fr" aria-hidden="true">›</span></button>
    <button class="interruttore avviso-piano-ieri" role="switch" aria-checked="${ieri}" data-act="avviso-piano-ieri">
      <span class="grow" style="text-align:left">Avviso il giorno prima per i piani<br><span class="small">Alla stessa ora: «Domani hai un piano: conferma l'appuntamento.»</span></span>
      <span class="toggle${ieri ? " on" : ""}" aria-hidden="true"></span></button>`;
}
function vSheetAvvisoPredefinito(s){
  if(s !== "avviso-predefinito") return "";
  return `<h2>Avviso predefinito degli appuntamenti</h2>
    <p class="small">Quando metti l'ora a un appuntamento, l'avviso parte da qui. Puoi cambiarlo ogni volta sotto l'ora.</p>
    <form data-form="avviso-predefinito" novalidate>
      ${campoAvviso({ valore:avvisoPredefinito() })}
      ${st.errore ? `<p class="errore">${esc(st.errore)}</p>` : ""}
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="chiudi">Annulla</button><button class="btn primary grow">Salva</button></div>
    </form>`;
}
/* i numeri dei prossimi 14 giorni per il riepilogo del mattino: solo numeri, mai nomi */
let ultimePreviste = "", previsteT = null;
function calcolaPreviste(){
  /* chi è ancora «In lista» entra solo se l'ho messo in agenda (057) */
  const l = st.persone.filter(p => !p.nascosta_io && (p.fase !== "lista" || p.prossima_data) && (!p.esito || (p.esito === "non_ora" && p.prossima_data)));
  const clientiOggi = clientiDaSentireOggi().length, m = meseDi(oggi());
  /* 063: «mancano X VP» lo calcola il database dalla mappa del mese; qui solo lo stesso numero, senza mappa 0 */
  const v = vpMese(m), manca = v == null ? 0 : Math.max(0, Math.round(((Number(st.goalMese.obiettivo_vp) || 0) - v) * 100) / 100);
  return Array.from({ length:14 }, (_, i) => { const g = piuGiorni(oggi(), i);
    return { giorno:g, persone:l.filter(p => p.prossima_data && p.prossima_data <= g).length, clienti:clientiOggi,
      seguimi:!!st.seguimi.attivo, vp_mancanti:meseDi(g) === m ? manca : 0 }; });
}
function aggiornaPreviste(){
  if(!st.pushAttivo || st.fase !== "home") return;
  clearTimeout(previsteT);
  previsteT = setTimeout(async () => {
    let righe; try{ righe = calcolaPreviste(); }catch(e){ return; }
    const j = JSON.stringify(righe);
    if(j === ultimePreviste) return;
    try{ await api.salvaPreviste(righe); ultimePreviste = j; }catch(e){}
  }, 1500);
}
/* il link personale non ancora salvato: i Primi passi restano in cima (consegna 2) */
/* ---- Le spiegazioni a richiesta (ottimizzazione 2): un «?» accanto al titolo apre e chiude il testo ---- */
function aiutoBtn(k){ const on = st.aiuti.has(k);
  return `<button class="aiuto-btn${on ? " on" : ""}" data-act="aiuto" data-k="${k}" aria-expanded="${on}" aria-label="${on ? "Chiudi la spiegazione" : "Spiegazione"}">?</button>`; }
function aiutoTesto(k, html){ return st.aiuti.has(k) ? `<p class="nota aiuto-testo">${html}</p>` : ""; }
/* il «?» dei VP (063, testo di Stefano): ogni posto ha la sua chiave, così si apre solo lì */
const AIUTO_VP = "I VP sono quelli ufficiali di Amway, dall'ultima mappa importata (anche da chi ti segue). Le bozze ti aiutano a preparare gli ordini e la chiusura del mese, ma non cambiano i VP.";
function aiutoVp(k){ return aiutoTesto(k, esc(AIUTO_VP)); }

/* ---- Il primo obiettivo: cifra al mese, entro quando, perché ---- */
/* la prima tappa dal Path to Bronze in su che vale almeno la cifra (oltre l'ultima con una cifra: l'ultima) */
/* la qualifica che vale la cifra del mio obiettivo, se è oltre Platino (per proporla come prossima) */
function qualificaObiettivo(){
  const t = st.obiettivo ? tappaPerCifra(st.obiettivo.cifra_mese) : null;
  return t && oltrePlatino(t.tappa) ? t.tappa.chiave : null;
}
function tappaPerCifra(cifra){
  /* Oro si salta (stessi riconoscimenti di Argento) e i Fondatori pure: hanno la cifra della loro qualifica, che è
     sempre l'obiettivo proposto (decisioni di Stefano) */
  const t = st.stages.filter(s => s.ordine >= 3 && s.chiave !== "oro" && !s.chiave.endsWith("_fondatore") && Number(s.guadagno_mese) > 0)
    .sort((a, b) => a.ordine - b.ordine);
  if(!t.length) return null;
  const c = t.find(s => Number(s.guadagno_mese) >= Number(cifra));
  return c ? { tappa:c, oltre:false } : { tappa:t[t.length - 1], oltre:true };
}
function mesiAlTraguardo(entro){ return Math.max(0, mesiTra(meseDi(oggi()), meseDi(entro))); }
function testoTraguardo(entro){
  const m = mesiAlTraguardo(entro);
  return `entro ${nomeMese(meseDi(entro))} · ${m === 0 ? "è questo mese" : m === 1 ? "manca 1 mese" : `mancano ${m} mesi`}`;
}
/* la riga "Obiettivo: …" di una persona del gruppo (cifra e data, mai il perché) */
function rigaObiettivoDi(pid){
  const pq = st.prossime.get(pid);
  const prossima = pq ? `Prossima qualifica: <b>${esc(nomeQualifica(pq))}</b>` : "";
  const o = st.obiettiviGruppo.get(pid);
  if(!o) return prossima || "Obiettivo: non ancora scritto";
  const t = tappaPerCifra(o.cifra_mese);
  return `Obiettivo: <b>${euro(o.cifra_mese)}/mese</b> ${esc(testoTraguardo(o.entro))}${t && !prossima ? ` · ${esc(t.tappa.nome)}` : ""}${prossima ? "<br>" + prossima : ""}`;
}
function campiObiettivo(o, primo){
  o = o || {};
  const min = meseDi(oggi());
  return `<label class="field"><span>Quanto vorresti guadagnare al mese? (€)</span>
      <input name="cifra" type="text" inputmode="numeric" autocomplete="off" value="" placeholder="${o.cifra_mese ? esc(String(Number(o.cifra_mese))) : "0"}" data-vuoto></label>
    <label class="field"><span>Entro quando?</span>
      <input name="entro" type="month" min="${min}" value="${o.entro ? meseDi(o.entro) : ""}"></label>
    <label class="field"><span>${primo ? "Perché lo fai?" : "Perché è importante per te?"} <span class="faint">(lo vedi solo tu)</span></span>
      <textarea name="perche" rows="3" maxlength="1000" required>${esc(o.perche || "")}</textarea></label>`;
}
/* «Da dove parti?» (consegna 6): il perché per tutti, blocco vero. Senza obiettivo con il suo perché le altre pagine
   non si aprono; chi è già nell'app senza perché la vede una volta. Sotto, per chi è appena entrato, il link da salvare. */
function senzaPerche(){ return !st.obiettivo || !String(st.obiettivo.perche || "").trim(); }
/* il primo ingresso: privacy accettata negli ultimi 7 giorni (l'ingresso con l'invito, o la privacy per chi è stato aggiunto
   a mano). Chi è nell'app da tempo e vede «Da dove parti?» solo perché manca il perché non è al primo ingresso. */
function primoIngresso(){ const pr = st.profilo && st.profilo.privacy_accettata_il; return !!pr && giorniTra(String(pr).slice(0, 10), oggi()) <= 7; }
function vObiettivoPrimo(){
  /* subito dopo il passo 1: «Passo 2 di 2» */
  const dopoPasso1 = primoIngresso();
  return `<div>
    ${marchio()}
    ${dopoPasso1 ? `<div class="spread passo-ingresso" style="margin-top:12px"><span class="eyebrow">Passo 2 di 2</span>
      <span class="passi-mini" aria-hidden="true"><i class="on"></i><i class="on"></i></span></div>` : ""}
    <h1 style="margin-top:6px">Dove vuoi arrivare?</h1>
    <p class="muted">Tutto parte da qui: cosa vuoi ottenere, per quando e perché. Lo rivedrai ogni giorno e puoi cambiarlo quando vuoi.</p>
    <form data-form="obiettivo" class="card" novalidate>
      ${campiObiettivo(st.obiettivo, true)}
      ${st.chiave && leggiLocale(CHIAVE_SALVATA) !== "1" ? `<div class="link-da-salvare">
        <b>Salva il tuo link personale</b>
        <p class="small" style="margin:2px 0 8px">È la tua chiave per rientrare. Mandalo <b>a te stesso</b>.</p>
        ${bottoniChiave()}</div>` : ""}
      <button class="btn primary wide" style="margin-top:16px">${inAttivita(st.profilo) ? "Entra in Growup" : "Inizia il mio percorso"}</button>
      <p class="nota" style="text-align:center">Le altre pagine si aprono dopo questo passo.</p>
    </form>
  </div>`;
}
/* una tappa futura descritta dai suoi requisiti */
function requisitiTesto(t){
  const r = [];
  if(t.clienti) r.push(`i primi ${t.clienti} clienti`);
  if(Number(t.vp_personali) > 0) r.push(`${num(t.vp_personali)} VP personali`);
  if(t.linee) r.push(`${t.linee} linee da ${num(Number(t.vp_linea) || soglia())} VP`);
  if(t.vp_gruppo) r.push(`${num(t.vp_gruppo)} VP di gruppo`);
  return r.join(" · ");
}
function vObiettivo(){
  const o = st.obiettivo;
  if(!o) return `<div class="card">
    <span class="eyebrow">Il mio obiettivo</span>
    <h2 style="margin-top:4px">Quanto vorresti guadagnare al mese?</h2>
    <p class="small">Scrivi la cifra e per quando: qui vedrai la tappa che la vale e il percorso per arrivarci.</p>
    <button class="btn primary wide" style="margin-top:8px" data-act="obiettivo-modifica">Scrivi il tuo obiettivo</button>
  </div>${versioneSemplice() ? `${vProssimaTappa()}${vStrategia()}${vModelloDuplicare()}${vStrutturaReale()}${vVediTutto(vComeArrivarci(st.profilo.id, "io"))}`
    : `${vStrategia()}${vModelloDuplicare()}${vStrutturaReale()}${vProssimaQualifica()}${vReportDaImportare()}${vComeArrivarci(st.profilo.id, "io")}`}`;
  const t = tappaPerCifra(o.cifra_mese), S = tappePercorso(), { indice, attuale } = percorso();
  const fino = t ? S.findIndex(s => s.chiave === t.tappa.chiave) : -1;
  const giaFatto = fino >= 0 && indice > fino;
  const mancano = fino >= indice ? fino - indice + 1 : 0;
  return `<div class="card tight visione">
    <span class="eyebrow">Il mio obiettivo</span>
    <h2 style="margin-top:2px"><span class="num">${euro(o.cifra_mese)}</span> al mese</h2>
    <p class="small" style="margin:2px 0 0">${esc(testoTraguardo(o.entro))}</p>
    ${o.perche ? `<p class="perche">«${esc(o.perche)}»</p><p class="nota" style="margin-top:2px">Il perché lo vedi solo tu.</p>` : ""}
    <button class="btn" style="margin-top:10px;min-height:38px" data-act="obiettivo-modifica">Modifica</button>
  </div>
  ${versioneSemplice() ? `${t ? `<div class="card tight tappa-cifra">
    <div class="spread"><span><span class="small">La tappa che vale la tua cifra</span><br><b>${esc(t.tappa.nome)}</b></span>
      <span class="num">${euro(t.tappa.guadagno_mese)}<span class="small"> /mese*</span></span></div>
    <p class="nota" style="margin-top:6px">* ${notaGuadagni()}</p>
  </div>` : ""}${vProssimaTappa()}${vStrategia()}${vModelloDuplicare()}${vStrutturaReale()}${vVediTutto(`${t ? vPercorsoDiamante(t) : ""}${vComeArrivarci(st.profilo.id, "io")}`)}` : `
  ${t ? `<div class="card">
    <span class="eyebrow">La tappa che vale la tua cifra</span>
    <div class="spread" style="margin-top:4px"><h2>${esc(t.tappa.nome)}</h2><span class="num">${euro(t.tappa.guadagno_mese)}<span class="small"> /mese*</span></span></div>
    ${t.oltre ? `<p class="small" style="margin:4px 0 0">La tua cifra è oltre ${esc(t.tappa.nome)}: ${esc(t.tappa.nome)} vale circa ${euro(t.tappa.guadagno_mese)} al mese.</p>` : ""}
    ${t.tappa.struttura_calcolo ? `<p class="small" style="margin:4px 0 0">Calcolato su: ${esc(t.tappa.struttura_calcolo)}</p>` : ""}
    <p class="small" style="margin:8px 0 0">${giaFatto ? "Hai già raggiunto questa tappa." : !attuale ? `Da qui: ${plur(mancano, "qualifica", "qualifiche")} da raggiungere.`
      : mancano === 1 ? "È la tua tappa attuale." : `Da qui: ${mancano} tappe, compresa quella attuale.`}</p>
    <p class="nota">* ${notaGuadagni()}</p>
  </div>
  ${vStrategia()}${vModelloDuplicare()}${vStrutturaReale()}
  ${vPercorsoDiamante(t)}` : vModelloDuplicare() + vStrutturaReale()}
  ${vProssimaQualifica()}
  ${vReportDaImportare()}
  ${vComeArrivarci(st.profilo.id, "io")}`}`;
}
/* «Il modello da duplicare» (29 novembre 2026, scelta di Stefano): il disegno fisso del Path to Bronze, subito prima di «Il tuo
   percorso fino a Diamante» (senza percorso, nello stesso punto). Nella versione semplificata resta in vista, subito prima di
   «Vedi tutto il percorso» (anche a percorso chiuso). «Tu» in alto e tre persone sotto, ciascuno con la soglia del
   Path to Bronze (soglia(), oggi 100 VP). È un modello e non uno stato: colori neutri (--modello-*), niente dati della persona,
   niente cifre in euro, niente pulsanti né animazioni. La frase è un'eccezione voluta alla regola «niente suggerimenti»
   (vedi CLAUDE.md). SVG con viewBox: si stringe con lo schermo e i testi nei cerchi non vanno mai a capo. */
function vModelloDuplicare(){
  const vp = `${num(soglia())} VP`, sotto = [48, 140, 232];
  return `<div class="card modello-duplicare">
    <span class="eyebrow">Il modello da duplicare</span>
    <svg class="modello" viewBox="0 0 280 178" role="img" aria-label="Tu e tre linee, ${vp} ciascuno" focusable="false">
      ${sotto.map(x => `<line x1="140" y1="40" x2="${x}" y2="142"/>`).join("")}
      <circle cx="140" cy="40" r="36"/><text x="140" y="31" class="tu">Tu</text><text x="140" y="53">${vp}</text>
      ${sotto.map(x => `<circle cx="${x}" cy="142" r="33"/><text x="${x}" y="142">${vp}</text>`).join("")}
    </svg>
    <p class="modello-testo">Tu e 3 persone, ${vp} ciascuno: è il Path to Bronze. Insegnalo alle tue 3 e loro alle loro: duplicando questo modello costruisci la strada verso ciò che vuoi.</p>
  </div>`;
}
/* «La tua struttura reale» (9 dicembre 2026, scelta di Stefano; disegno a gerarchia che scorre, stesso giorno): subito sotto
   «Il modello da duplicare», lo stesso schema con i numeri veri, solo dalla mappa del mese in corso (data sotto il titolo).
   In alto, al centro e fermo, «Tu» con i VP personali; una linea scende fino alla barra orizzontale. Sotto, una riga sola che
   scorre di lato con il dito (la barra scorre con i frontali, così sotto «Tu» c'è sempre): un pallino neutro per ogni linea
   frontale della mappa, con dentro i VP di gruppo della linea con due decimali (VP veri: con le linee al 21% dentro,
   vpLineaVeri) e sotto il nome intero su due righe. Dal più alto a sinistra; le linee a 0 VP in fondo, più chiare. Con poche
   linee che stanno nello schermo, niente scorrimento e frontali centrati. Niente euro, premi o animazioni. Un pallino apre la
   scheda; «Scegli le linee» apre il foglio con un interruttore «Mostra nello schema» per ogni linea (078, solo del partner:
   la linea resta in tutto il resto dell'app). Senza la mappa del mese in corso, o senza linee, la card non c'è.
   Trascinare il dito sulla riga dei frontali la fa scorrere e basta: non cambia scheda (data-no-swipe, scelta di Stefano). */
function lineeStrutturaReale(){
  const m = meseDi(oggi()), n = numeriMese(m);
  if(!n.mappa || n.personali == null) return null;
  const tutte = n.linee.map(l => { const p = l.id ? st.struttura.find(x => x.id === l.id) : null;
    return { id:l.id, nome:l.nome, vp:Math.round((p && p.codice_amway ? vpLineaVeri(p.codice_amway, l.vp, m) : l.vp) * 100) / 100, apri:!!p,
      pct:pctLinea(l.vp), qualificata:lineaQualificata(l.vp) }; })
    .sort((a, b) => b.vp - a.vp || a.nome.localeCompare(b.nome, "it"));
  const nasc = st.lineeNascoste || new Set(), nascosta = l => !!(l.id && nasc.has(l.id));
  return { n, tutte, linee:tutte.filter(l => !nascosta(l)), nascoste:tutte.filter(nascosta) };
}
/* La percentuale di una linea nello schema (10 dicembre 2026, scelta di Stefano): con la tabella delle percentuali che l'app usa
   già (st.livelli, percentualeDa), sui VP di gruppo della linea nella mappa: senza le persone al 21% più in basso, come fa
   Amway (il numero nel pallino invece le comprende, vpLineaVeri). Sotto la prima soglia, o a 0 VP: 0%. Qualificata: dalla
   soglia più alta della tabella in su (oggi 10.000 VP, 21%). Nessuna soglia scritta qui. */
function pctLinea(vp){ return Number(percentualeDa(Number(vp) || 0)) || 0; }
function lineaQualificata(vp){
  const soglie = (st.livelli || []).map(l => Number(l.vp_gruppo)).filter(x => x > 0);
  return soglie.length > 0 && (Number(vp) || 0) >= Math.max(...soglie);
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { pctLinea, lineaQualificata });
/* il nome su due righe: il taglio tra le parole che rende le due righe più pari (con due parole: nome sopra, cognome sotto) */
function nomeDueRighe(nome){
  const p = String(nome || "").trim().split(/\s+/).filter(Boolean);
  if(p.length < 2) return [p.join(" "), ""];
  let meglio = 1, peggio = Infinity;
  for(let i = 1; i < p.length; i++){ const a = p.slice(0, i).join(" ").length, b = p.slice(i).join(" ").length, x = Math.max(a, b);
    if(x < peggio){ peggio = x; meglio = i; } }
  return [p.slice(0, meglio).join(" "), p.slice(meglio).join(" ")];
}
/* il numero sta sempre nel pallino su una riga: da 10.000 in su il carattere si riduce (mai sotto gli 11 px) */
function classeVp(testo){ const n = String(testo).length; return n <= 8 ? "" : n === 9 ? " vp-9" : n === 10 ? " vp-10" : " vp-11"; }
function vStrutturaReale(){
  if(!st.profilo) return "";
  let x;
  try{ x = lineeStrutturaReale(); }catch(e){ return ""; }
  if(!x || !x.tutte.length) return "";
  const pallino = l => { const vp = num2(l.vp), [r1, r2] = nomeDueRighe(l.nome), zero = !(l.vp > 0);
    /* dentro il pallino i VP di gruppo con i decimali e, sotto, la percentuale raggiunta dalla linea («21% ✓» in verde se qualificata) */
    const pct = `${num(l.pct)}%${l.qualificata ? " ✓" : ""}`;
    const dentro = `<span class="pallino-vp num${classeVp(vp)}${l.qualificata ? " qualificata" : ""}" aria-hidden="true"><span class="pallino-numero">${vp}</span><span class="pallino-pct">${pct}</span></span><span class="pallino-nome" aria-hidden="true"><span>${esc(r1)}</span>${r2 ? `<span>${esc(r2)}</span>` : ""}</span>`;
    const etichetta = `${esc(l.nome)}, ${vp} VP di gruppo, ${num(l.pct)}%${l.qualificata ? ", linea qualificata" : ""}`;
    return `<li class="pallino-linea${zero ? " zero" : ""}">${l.apri ? `<button class="pallino-apri" data-act="apri-scheda" data-id="${esc(l.id)}" aria-label="${etichetta}">${dentro}</button>`
      : `<span class="pallino-apri" role="img" aria-label="${etichetta}">${dentro}</span>`}</li>`; };
  const quante = x.linee.length;
  /* in alto a destra: i VP di gruppo totali (personali + tutte le linee) e la percentuale, gli stessi numeri della striscia in cima
     a Oggi (numeriMese: VP di gruppo e percentuale della mappa), con i decimali come tutti i VP di questa card */
  const totale = `${num2(x.n.gruppo)} VP · ${num(Number(x.n.percentuale) || 0)}%`;
  return `<div class="card struttura-reale">
    <div class="struttura-testa">
      <span class="eyebrow">La tua struttura reale</span>
      <p class="struttura-totale"><b class="num"><span class="visually-hidden">VP di gruppo: </span>${totale}</b><span class="small struttura-mappa">${esc(testoMappa(x.n.mese, x.n.mappa))}</span></p>
    </div>
    <div class="struttura-schema">
      <div class="struttura-tu${quante ? " con-linee" : ""}" role="img" aria-label="Tu, ${num2(x.n.personali)} VP personali"><b>Tu</b><span class="num${classeVp(num2(x.n.personali))}">${num2(x.n.personali)} VP</span></div>
      ${quante ? `<div class="struttura-riga" data-no-swipe>
        <ul class="struttura-linee${quante === 1 ? " una" : ""}" role="list" aria-label="Le tue ${quante === 1 ? "linea frontale" : `${num(quante)} linee frontali`}, dal più alto">${x.linee.map(pallino).join("")}</ul>
      </div>` : `<p class="small struttura-vuota">Tutte le linee sono nascoste dallo schema.</p>`}
    </div>
    <div class="struttura-piede">
      ${quante ? `<p class="struttura-scorri" aria-hidden="true">${num(quante)} ${quante === 1 ? "linea frontale" : "linee frontali"} · scorri →</p>` : ""}
      <button class="btn ghost small" data-act="scegli-linee">Scegli le linee</button>
    </div>
  </div>`;
}
/* La tabella di «Come arrivarci» (10 dicembre 2026, scelta di Stefano): se scorre di lato, il bordo destro sfuma finché la
   tabella continua (.scorre, tolta .in-fondo) e, scorsa, la colonna «Linea» ferma ha un'ombra leggera sul bordo (.scorsa).
   Dopo ogni disegno, aprendo «Come arrivarci», scorrendo e girando lo schermo. */
function misuraTabella(t){
  const fine = t.scrollLeft + t.clientWidth >= t.scrollWidth - 2;
  t.classList.toggle("scorre", t.scrollWidth > t.clientWidth + 1);
  t.classList.toggle("in-fondo", fine);
  t.classList.toggle("scorsa", t.scrollLeft > 1);
}
function misuraTabelle(){
  for(const t of document.querySelectorAll("#app .tab-consigli.arrivarci")){
    if(!t.dataset.ascolta){ t.dataset.ascolta = "1"; t.addEventListener("scroll", () => misuraTabella(t), { passive:true }); }
    misuraTabella(t);
  }
}
window.addEventListener("resize", () => misuraTabelle());
/* dopo ogni disegno: la riga scorre solo se le linee non stanno nello schermo (allora il bordo destro sfuma e sotto c'è
   «N linee frontali · scorri →»); arrivati in fondo il bordo non sfuma più. Parte sempre da sinistra. */
function misuraStruttura(){
  for(const s of document.querySelectorAll("#app .struttura-schema")){
    const r = s.querySelector(".struttura-riga");
    const scorre = !!r && r.scrollWidth > r.clientWidth + 1;
    s.classList.toggle("scorre", scorre);
    s.closest(".struttura-reale").classList.toggle("scorre", scorre);
    if(r && !r.dataset.ascolta){ r.dataset.ascolta = "1";
      r.addEventListener("scroll", () => r.classList.toggle("in-fondo", r.scrollLeft + r.clientWidth >= r.scrollWidth - 2), { passive:true }); }
    if(r) r.classList.toggle("in-fondo", r.scrollLeft + r.clientWidth >= r.scrollWidth - 2);
  }
}
window.addEventListener("resize", () => misuraStruttura());
async function caricaLineeNascoste(){
  try{ st.lineeNascoste = new Set(((await api.lineeNascoste()) || []).map(r => r.persona_id)); }catch(e){ st.lineeNascoste = new Set(); }
}
/* il foglio «Scegli le linee»: tutte le linee frontali della mappa del mese, ognuna con l'interruttore «Mostra nello schema».
   Si salva subito (078). */
function vSheetStruttura(s){
  if(s !== "scegli-linee") return "";
  let x = null;
  try{ x = lineeStrutturaReale(); }catch(e){ x = null; }
  const tutte = x ? x.tutte : [], nasc = st.lineeNascoste || new Set();
  return `<h2>Scegli le linee</h2>
    <p class="small">Le linee spente non compaiono nello schema «La tua struttura reale». Restano nel Gruppo e in tutto il resto dell'app.</p>
    ${tutte.length ? `<p class="small scegli-linee-testa" aria-hidden="true">Mostra nello schema</p>
    <ul class="scegli-linee">${tutte.map(l => { const on = !(l.id && nasc.has(l.id)), vp = num2(l.vp);
      return `<li><button class="interruttore" role="switch" aria-checked="${on}" data-act="linea-schema" data-id="${esc(l.id || "")}"${l.id ? "" : " disabled"}
        aria-label="Mostra nello schema: ${esc(l.nome)}, ${vp} VP di gruppo"><span class="grow"><b>${esc(l.nome)}</b><span class="small">${vp} VP di gruppo</span></span>
        <span class="toggle${on ? " on" : ""}" aria-hidden="true"></span></button></li>`; }).join("")}</ul>`
      : `<p class="muted">Nessuna linea frontale nella mappa del mese.</p>`}
    <button class="btn ghost wide" style="margin-top:12px" data-act="chiudi">Chiudi</button>`;
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { lineeStrutturaReale, nomeDueRighe });
/* «Il tuo percorso fino a Diamante», con la tappa dell'obiettivo evidenziata (t = tappaPerCifra) */
function vPercorsoDiamante(t){
  const S = tappePercorso(), { indice, attuale } = percorso();
  const fino = S.findIndex(s => s.chiave === t.tappa.chiave);
  /* il percorso si vede tutto, fino a Diamante (le qualifiche «Fondatore» valgono come la stessa senza) */
  const finoDiamante = Math.max(fino, S.findIndex(s => s.chiave === "diamante") >= 0 ? S.findIndex(s => s.chiave === "diamante") : S.length - 1);
  return `<div class="card">
    <span class="eyebrow">Il tuo percorso fino a Diamante</span>
    <p class="small" style="margin:4px 0 0">Tutto il percorso, con la tappa del tuo obiettivo evidenziata.</p>
    <ol class="percorso">${S.map((s, i) => ({ s, i })).filter(({ s, i }) => i <= finoDiamante && !/_fondatore$/.test(s.chiave)).map(({ s, i }, n) => {
      /* oltre Platino non c'è una tappa "attuale": le qualifiche si dichiarano */
      const stato = i < indice ? "fatta" : i === indice && attuale ? "attuale" : "dopo";
      const req = stato === "attuale" ? requisiti(s) : [];
      /* il primo ordine senza la promozione: la tappa è chiusa, ma senza ✓ verde */
      const neutra = stato === "fatta" && s.chiave === "primo_ordine" && ordineSenzaPromozione();
      return `<li class="${stato}${neutra ? " neutra" : ""}${i === fino ? " meta" : ""}">
        <span class="mark">${stato === "fatta" && !neutra ? "✓" : n + 1}</span>
        <div class="grow"><b>${esc(s.nome)}</b>${i === fino ? ` <span class="pill s">obiettivo</span>` : ""}
          ${stato === "attuale" ? `<span class="pill">tappa attuale</span>` : ""}
          ${s.guadagno_mese ? `<span class="small"> · ${euro(s.guadagno_mese)}/mese*</span>` : ""}
          ${stato === "attuale" ? `<ul class="req">${req.map(r => `<li class="${r.ok ? "ok" : ""}"><span class="mark">${r.ok ? "✓" : "○"}</span>
              <span class="grow">${esc(r.txt)}</span>${r.val ? `<span class="num">${esc(r.val)}</span>` : ""}</li>`).join("")}</ul>`
            : stato === "dopo" ? `<p class="small" style="margin:2px 0 0">${esc(requisitiTesto(s) || s.descrizione || "")}</p>` : ""}</div></li>`; }).join("")}</ol>
  </div>`;
}
/* ---- Versione semplificata (punto 2): in Obiettivo restano l'obiettivo, una riga con la tappa che vale la cifra e
   «La prossima tappa» (quella a cui sta lavorando, con i requisiti). Il percorso fino a Diamante e «Come arrivarci» stanno
   dietro «Vedi tutto il percorso»; prossima qualifica e report da importare non riguardano chi inizia e non si vedono. ---- */
function vProssimaTappa(){
  const { attuale, indice } = percorso();
  if(!attuale) return "";
  const tot = totTappe(), req = requisiti(attuale);
  return `<div class="card prossima-tappa">
    <div class="spread"><span class="eyebrow">La prossima tappa</span><span class="small">Tappa ${indice + 1} di ${tot}</span></div>
    <h2 style="margin-top:4px">${esc(attuale.nome)}</h2>
    <ul class="req">${req.map(r => `<li class="${r.ok ? "ok" : ""}"><span class="mark">${r.ok ? "✓" : "○"}</span>
      <span class="grow">${esc(r.txt)}</span>${r.val ? `<span class="num">${esc(r.val)}</span>` : ""}</li>`).join("")}</ul>
  </div>`;
}
function vVediTutto(dentro){
  const aperto = !!st.percorsoTutto;
  return `<button class="btn wide vedi-tutto" data-act="percorso-tutto" aria-expanded="${aperto}">${aperto ? "Chiudi il percorso ▴" : "Vedi tutto il percorso ▾"}</button>
  ${aperto ? dentro : ""}`;
}

/* Volume Rubino del mese (da Platino in su): il VPG del report mappe importato, che non conta le linee al 21% */
function vRubino(pid){
  const p = pid === st.profilo.id ? st.profilo : st.struttura.find(x => x.id === pid);
  if(!p || !daPlatino(p.qualifica_iniziale)) return "";
  const r = rigaDi(st.riep, pid);
  if(!r || !r.da_report) return `<p class="small rubino" style="margin:6px 0 0">Volume Rubino questo mese: ${pid === st.profilo.id
    ? "importa il report mappe per vederlo" : "si vede quando importi il report mappe"}.</p>`;
  const v = Number(r.vp_gruppo) || 0;
  return `<p class="small rubino" style="margin:6px 0 0">Volume Rubino questo mese: <b class="num">${num(v)}</b> su ${num(RUBINO_VP)} VP${v >= RUBINO_VP ? " ✓" : ""}</p>`;
}
/* nella scheda partner, per chi è tra Argento e Platino: i mesi da Argento dai report che ho importato io */
function vMesiArgentoScheda(p){
  const righe = st.mesiScheda[p.id];
  if(!righe || daPlatino(p.qualifica_iniziale)) return "";
  const x = mesiArgento(righe);
  if(!x.mesi && !conMeseArgento(p.qualifica_iniziale)) return "";
  const prossima = x.mesi >= MESI_ARGENTO.oro ? "Platino" : "Oro", min = MESI_ARGENTO[prossima.toLowerCase()];
  return `<p class="small mesi-argento" style="margin:6px 0 0">Mesi da Argento: <b>${x.mesi} su ${min}</b> per ${prossima}
    <span class="faint">(ultimi 12 mesi, dai report che hai importato)</span></p>`;
}
/* Il Performance Year in corso: da settembre al mese in corso (o fino al mese indicato) */
function annoPY(fino){
  const ora = fino || meseDi(oggi()), out = [];
  for(let m = `${Number(ora.slice(5)) >= 9 ? ora.slice(0, 4) : Number(ora.slice(0, 4)) - 1}-09`; m <= ora; m = spostaMese(m, 1)) out.push(m);
  return out;
}
/* I mesi del Performance Year dai report importati: mesi da Argento (21%), Rubino (VPG ≥ 20.000), Zaffiro (VPG ≥ 4.000
   e 2 linee al 21%, oppure 3 linee al 21%) e, per ogni linea frontale, i mesi al 21% */
function contaPY(fino, pid){
  if(pid && st.profilo && pid !== st.profilo.id) return contaPYDi(pid, fino);
  const mesi = annoPY(fino), mio = new Map(st.mesiReport.map(x => [meseDi(x.mese), x]));
  const linee = [...st.mesiLinee.values()].map(l => {
    const per = new Map(l.righe.map(x => [meseDi(x.mese), Number(x.percentuale) || 0]));
    return { nome:l.nome, per, mesi21:mesi.filter(m => (per.get(m) || 0) >= 21).length, ora:per.get(meseDi(oggi())) };
  }).sort((a, b) => b.mesi21 - a.mesi21);
  let argento = 0, rubino = 0, zaffiro = 0;
  for(const m of mesi){
    const x = mio.get(m); if(!x) continue;
    const vpg = Number(x.vpg) || 0, l21 = linee.filter(l => (l.per.get(m) || 0) >= 21).length;
    if(daArgento(x)) argento++;
    if(vpg >= RUBINO_VP) rubino++;
    if((vpg >= 4000 && l21 >= 2) || l21 >= 3) zaffiro++;
  }
  return { mesi:mesi.length, report:mesi.filter(m => mio.has(m)).length, argento, rubino, zaffiro, linee };
}
/* Gli stessi conti per un'altra persona della mia struttura (13 dicembre 2026, Stefano: la qualifica annuale anche nello
   storico del gruppo), dalle sue mappe dal 9% in su (st.mesiNove): mese da Argento con la regola della 038 sulle linee della
   sua mappa (la percentuale di ogni linea dalla sua mappa di quel mese), Rubino e Zaffiro dal suo VPG, le linee al 21% dai
   codici delle linee nelle sue mappe. */
function contaPYDi(pid, fino){
  const mesi = annoPY(fino), righe = new Map(mesiMappaDi(pid).map(r => [meseDi(r.mese), r]));
  const idDi = cod => (st.struttura.find(x => x.codice_amway === cod) || {}).id;
  const pctDi = (cod, m) => { const id = idDi(cod), r = id && mesiMappaDi(id).find(x => meseDi(x.mese) === m); return r ? Number(r.percentuale) || 0 : 0; };
  const lineeDi = r => Array.isArray(r.linee) ? r.linee : [];
  const per = new Map();
  for(const m of mesi){ const r = righe.get(m); if(!r) continue;
    for(const l of lineeDi(r)){ if(!per.has(l.codice)) per.set(l.codice, new Map()); per.get(l.codice).set(m, pctDi(l.codice, m)); } }
  const linee = [...per.entries()].map(([codice, p]) => ({ nome:codice, per:p, mesi21:mesi.filter(m => (p.get(m) || 0) >= 21).length, ora:null }))
    .sort((a, b) => b.mesi21 - a.mesi21);
  let argento = 0, rubino = 0, zaffiro = 0;
  for(const m of mesi){
    const r = righe.get(m); if(!r) continue;
    const vpg = Number(r.vpg) || 0, conPct = lineeDi(r).map(l => ({ vp:Number(l.vpg) || 0, pct:(per.get(l.codice) || new Map()).get(m) || 0 }));
    const l21 = conPct.filter(l => l.pct >= 21).length;
    if(argentoDaNumeri(r.percentuale, vpg, conPct)) argento++;
    if(Number(r.percentuale) >= 21 && vpg >= RUBINO_VP) rubino++;
    if((vpg >= 4000 && l21 >= 2) || l21 >= 3) zaffiro++;
  }
  return { mesi:mesi.length, report:mesi.filter(m => righe.has(m)).length, argento, rubino, zaffiro, linee };
}
/* La qualifica dell'anno fiscale raggiunta fino al mese m (dai report importati da settembre): Oro 3 mesi da Argento,
   Platino 6, Platino Fondatore 12; da Platino: Rubino (un mese Rubino; 12 Fondatore), Zaffiro 6 (12), Smeraldo 3 linee
   al 21% per 6 mesi (12), Diamante 6 linee per 6 mesi (12). Null se non ne ha ancora nessuna. pid: un'altra persona della
   mia struttura (con la sua qualifica dichiarata), altrimenti io. */
function qualificaPY(m, pid){
  const altro = pid && st.profilo && pid !== st.profilo.id, p = altro ? st.struttura.find(x => x.id === pid) || {} : st.profilo;
  const c = contaPY(m, altro ? pid : null), lineeDa = min => c.linee.filter(l => l.mesi21 >= min).length;
  const platino = c.argento >= MESI_ARGENTO.platino || daPlatino(p.qualifica_iniziale);
  const regole = [
    ["diamante_fondatore", platino && lineeDa(12) >= 6], ["diamante", platino && lineeDa(6) >= 6],
    ["smeraldo_fondatore", platino && lineeDa(12) >= 3], ["smeraldo", platino && lineeDa(6) >= 3],
    ["zaffiro_fondatore", platino && c.zaffiro >= 12], ["zaffiro", platino && c.zaffiro >= 6],
    ["rubino_fondatore", platino && c.rubino >= 12], ["rubino", platino && c.rubino >= 1],
    ["platino_fondatore", c.argento >= 12], ["platino", c.argento >= MESI_ARGENTO.platino], ["oro", c.argento >= MESI_ARGENTO.oro]];
  const x = regole.find(([k, ok]) => ok && ordineDi(k) > 0);
  return x ? x[0] : null;
}
/* l'avanzamento verso la prossima qualifica: righe { ok, txt, val } */
function avanzamentoPY(chiave){
  const c = contaPY(), out = [];
  const lineeDa = min => c.linee.filter(l => l.mesi21 >= min).length;
  const riga = (n, su, txt) => out.push({ ok:n >= su, txt, val:`${Math.min(n, su)} / ${su}` });
  if(chiave === "platino_fondatore") riga(c.argento, 12, "Mesi da Argento nel Performance Year");
  if(chiave === "rubino_fondatore") riga(c.rubino, 12, "Mesi Rubino (20.000 VP di Volume Rubino)");
  if(chiave === "zaffiro") riga(c.zaffiro, 6, "Mesi Zaffiro nel Performance Year");
  if(chiave === "zaffiro_fondatore") riga(c.zaffiro, 12, "Mesi Zaffiro nel Performance Year");
  if(chiave === "smeraldo") riga(lineeDa(6), 3, "Linee al 21% per almeno 6 mesi");
  if(chiave === "smeraldo_fondatore") riga(lineeDa(12), 3, "Linee al 21% per 12 mesi");
  if(chiave === "diamante") riga(lineeDa(6), 6, "Linee al 21% per almeno 6 mesi");
  if(chiave === "diamante_fondatore") riga(lineeDa(12), 6, "Linee al 21% per 12 mesi");
  if(out.length) out.push({ ok:c.report >= c.mesi, attesa:c.report < c.mesi, txt:"Report mappe importati da settembre", val:`${c.report} / ${c.mesi}` });
  return { righe:out, c };
}
function vAvanzamentoPY(chiave){
  const { righe, c } = avanzamentoPY(chiave);
  const lista = righe.length ? `<ul class="req">${righe.map(r => `<li class="${r.ok ? "ok" : ""} ${r.attesa ? "attesa" : ""}">
      <span class="mark">${r.ok ? "✓" : r.attesa ? "·" : "○"}</span><span class="grow">${esc(r.txt)}</span><span class="num">${esc(r.val)}</span></li>`).join("")}</ul>` : "";
  const tabella = c.linee.length ? `<p class="small" style="margin:12px 0 0"><b>Le tue linee nel Performance Year</b> · mesi al 21% da settembre</p>
    <div class="tab-consigli linee-py"><table><thead><tr><th>Linea</th><th>mesi al 21%</th><th>questo mese</th></tr></thead>
      <tbody>${c.linee.map(l => `<tr><td>${esc(l.nome)}</td><td class="num">${l.mesi21}</td><td class="num">${l.ora != null ? l.ora + "%" : "–"}</td></tr>`).join("")}</tbody></table></div>` : "";
  return lista + tabella + (righe.length || c.linee.length ? `<p class="nota">Dai report mappe che hai importato: un mese senza report non si conta.</p>` : "");
}
/* la prossima qualifica (da Platino in su): nome, requisiti, Volume Rubino */
function vProssimaQualifica(){
  const p = st.profilo;
  if(!daPlatino(p.qualifica_iniziale)) return "";
  const t = st.stages.find(s => s.chiave === p.prossima_qualifica);
  return `<div class="card prossima-qualifica">
    <span class="eyebrow">La prossima qualifica</span>
    ${t ? `<h2 style="margin-top:4px">${esc(t.nome)}</h2>${t.descrizione ? `<p class="small" style="margin:4px 0 0">${esc(t.descrizione)}</p>` : ""}`
      : `<p class="small" style="margin:6px 0 0">Non l'hai ancora scelta.</p>`}
    ${vRubino(p.id)}
    ${t ? vAvanzamentoPY(t.chiave) : ""}
    <p class="nota">Hai dichiarato: ${esc(testoPartenza(p))}. Le qualifiche oltre Argento si aggiornano da qui quando le raggiungi.</p>
    <button class="btn" style="margin-top:10px;min-height:38px" data-act="partenza">${t ? "Modifica" : "Scegli la prossima qualifica"}</button>
  </div>`;
}

/* "Come arrivarci": chiuso finché non lo si tocca. chi: "io" (per me, in Obiettivo) o "lui" (per lo sponsor, nella scheda) */
/* Da Argento a Platino: un mese da Argento = 21% nel report (10.000 VP di gruppo, o 1 linea al 21% e 4.000 VP,
   o 2 linee al 21%). Vince la prima situazione che scatta. */
const ARGENTO_VPG = 10000, ARGENTO_VICINO = 8000;
function filaInCorso(righe){
  const per = new Map((righe || []).map(x => [meseDi(x.mese), daArgento(x)]));
  let n = 0;
  for(let m = spostaMese(meseDi(oggi()), -1); per.get(m) && n < 12; m = spostaMese(m, -1)) n++;
  return n;
}
function situazioneArgento(pid, t, righe){
  const io = pid === st.profilo.id, n = numeriDi(pid);
  if(!n) return null;
  const r = rigaDi(st.riep, pid) || {};
  const x = mesiArgento(righe), servono = MESI_ARGENTO[t.chiave] || 0;
  const pct = Math.max(Number(io ? n.percentuale : r.percentuale) || 0,
    Number(((righe || []).find(y => meseDi(y.mese) === meseDi(oggi())) || {}).percentuale) || 0);
  const linee = n.linee.map(l => Object.assign(analisiLinea(l, 0), { pct:l.id ? Number((rigaDi(st.riep, l.id) || {}).percentuale) || null : null }));
  const dati = { tappa:t.nome, mesi:x.mesi, servono, vpg:num(n.gruppo) };
  const s = { tappa:t, linee, annuale:true, personali:n.personali, dati, mesi:x,
    sintesi:n.mappa ? `questo mese ${num(n.gruppo)} VP di gruppo${pct ? ` (${pct}%)` : ""}` : `questo mese: ${testoMappa(meseDi(oggi()), null)}` };
  const mancanti = io ? mesiDaImportare().filter(m => !m.fatto) : [];
  if(!n.mappa && !mancanti.length){ s.chiave = "senza_mappa"; return s; }
  const l21 = linee.find(l => l.pct >= 21), verso = linee.find(l => l.vp >= ARGENTO_VICINO && !(l.pct >= 21));
  const vicine = k => k.vicine ? plur(k.vicine, "persona è", "persone sono") : "";
  if(mancanti.length){
    s.chiave = "report_mancanti";
    dati.report_di = (mancanti.length === 1 ? "il report di " : "i report di ") + mancanti.map(m => nomeMese(m.mese)).join(", ");
  }
  else if(argentoDaNumeri(pct, n.gruppo, linee)){
    /* il mese in corso conta già se il suo report da Argento è importato, altrimenti si aggiunge */
    const giaContato = (righe || []).some(y => meseDi(y.mese) === meseDi(oggi()) && daArgento(y));
    s.chiave = "mese_ok"; dati.mesi = Math.min(x.mesi + (giaContato ? 0 : 1), servono);
  }
  else if(t.chiave === "platino" && x.mesi >= servono && x.fila < 3){
    /* conta il mese in corso (ancora aperto): è il primo, il secondo o il terzo della fila */
    const f = Math.min(filaInCorso(righe), 2), eri = io ? "eri" : "era", arrivi = io ? "arrivi" : "arriva";
    s.chiave = "fila";
    dati.fila_testo = f === 0 ? `Il mese scorso non ${eri} al 21%: questo mese, se ${arrivi} al 21%, è il primo dei 3.`
      : f === 1 ? `Il mese scorso ${eri} al 21%: questo mese è il secondo dei 3.` : `Gli ultimi 2 mesi ${eri} al 21%: questo mese è il terzo, quello che fa Platino.`;
  }
  else if(l21 && linee.filter(l => l.pct >= 21).length === 1 && n.gruppo - l21.vp < ARGENTO_RIMANENTI){
    const rimanenti = Math.max(0, n.gruppo - l21.vp);
    s.chiave = "linea_21"; Object.assign(dati, { nome_linea:l21.nome, rimanenti:num(rimanenti), manca:num(ARGENTO_RIMANENTI - rimanenti) });
  }
  else if(n.gruppo >= ARGENTO_VICINO){
    s.chiave = "mese_vicino"; Object.assign(dati, { manca:num(ARGENTO_VPG - n.gruppo), vicine:vicine(tipoLinee(linee)) });
  }
  else if(verso){ s.chiave = "linea_verso_21"; Object.assign(dati, { nome_linea:verso.nome, vpg_linea:num(verso.vp) }); }
  else{
    const k = tipoLinee(linee);
    s.chiave = "mese_lontano." + k.tipo; Object.assign(dati, { manca:num(ARGENTO_VPG - n.gruppo), vicine:vicine(k) });
  }
  return s;
}
function vComeArrivarci(pid, chi){
  const s = situazione(pid);
  if(!s) return "";
  const testi = (CONSIGLI[s.consigli || s.chiave] || {})[chi] || [];
  const t = s.tappa, vpp = Number(t.vp_personali) || 0;
  const promemoria = s.annuale
    ? `<p class="promemoria">Mesi da Argento negli ultimi 12 mesi: ${s.mesi.mesi} su ${s.dati.servono} per ${esc(t.nome)}${s.mesi.mesi >= s.dati.servono ? " ✓" : ""}${
        t.chiave === "platino" ? ` · 3 di fila ${s.mesi.fila >= 3 ? "✓" : `○ (${Math.min(s.mesi.fila, 3)} su 3)`}` : ""}</p>`
    : !TAPPE_DI_PERCORSO.includes(t.chiave) && vpp > 0 && s.personali != null
    ? `<p class="promemoria">Ricorda: per ${esc(t.nome)} servono anche ${num(vpp)} VP personali nel mese ·
        ${chi === "io" ? "ne hai" : "ne ha"} ${num(s.personali)}${s.personali >= vpp ? " ✓" : `, mancano ${num(vpp - s.personali)}`}</p>` : "";
  const cella = v => `<td class="num">${v == null ? "–" : num(v)}</td>`;
  const an = !!s.annuale;   // da Argento a Platino: la % della linea al posto di "manca"
  /* la tabella scorre di lato: «Linea» resta ferma, colonne numeriche centrate, «manca» in ambra (misuraTabelle, 10 dicembre 2026) */
  const tabella = s.linee.length ? `<div class="tab-consigli arrivarci"><table>
      <thead><tr><th>Linea</th>${an ? "<th>%</th>" : ""}<th>VP</th><th>persone</th><th>a 0</th><th>&lt; 50</th><th>50-99</th><th>100-199</th><th>200+</th><th>VP medio</th>${an ? "" : "<th>manca</th>"}</tr></thead>
      <tbody>${s.linee.map(l => { const f = l.fasce || [];
        return `<tr><td><span class="arrivarci-nome">${esc(l.nome)}</span></td>${an ? `<td class="num">${l.pct ? l.pct + "%" : "–"}</td>` : ""}${cella(l.vp)}${cella(l.persone)}${cella(l.zero)}${cella(f[0])}${cella(f[1])}${cella(f[2])}${cella(f[3])}${cella(l.media)}
        ${an ? "" : `<td class="num${l.manca ? " sotto" : ""}">${l.manca ? num(l.manca) + " VP" : "✓"}</td>`}</tr>`; }).join("")}</tbody>
    </table></div>` : "";
  const aperto = st.consigliAperti.has(pid);
  return `<details class="card metodo consigli" data-chiave="${esc(s.chiave)}" data-id="${esc(pid)}"${aperto ? " open" : ""}>
    <summary><span class="eyebrow">Come arrivarci</span></summary>
    ${promemoria}
    <p class="small" style="margin:8px 0 0">${TAPPE_DI_PERCORSO.includes(t.chiave) ? "Tappa" : "Prossima tappa"}: <b>${esc(t.nome)}</b> · ${esc(s.sintesi)}</p>
    ${testi.map(x => riempi(x, s.dati)).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join("")}
    ${tabella}
    <p class="nota">Calcolato sui numeri della mappa del mese. Sono spunti: la strada la decidete voi.</p>
  </details>`;
}

/* La tappa del percorso, dentro «I miei numeri»: una riga (nome e requisiti fatti) che si apre su tutto il dettaglio */
function datiTappa(){
  const { raggiunta, attuale, indice } = percorso();
  const pag = pagamenti(raggiunta);
  if(!attuale){
    const pq = st.profilo.prossima_qualifica;
    return { riga:`<b>${esc(raggiunta ? raggiunta.nome : "Argento")}</b> raggiunto 🎉`, sempre:"", corpo:`
      ${pq ? `<p class="small" style="margin:4px 0 0">Prossima qualifica: <b>${esc(nomeQualifica(pq))}</b>${(() => {
          const x = avanzamentoPY(pq).righe[0]; return x && !x.attesa ? ` · ${esc(x.txt.toLowerCase())}: ${esc(x.val)}` : ""; })()}</p>`
        : `<button class="btn" style="margin-top:10px;min-height:38px" data-act="scegli-prossima">Scegli la prossima qualifica</button>`}
      ${vRubino(st.profilo.id)}
      <p class="muted">Hai completato il percorso fino a Platino. Ora l'obiettivo è aiutare le tue linee a fare lo stesso.</p>` };
  }
  const req = requisiti(attuale);
  let scadenza = "";
  if(attuale.chiave === "primo_ordine"){
    const e = esitoPrimoOrdine(st.profilo.id);
    if(e.stato === "attesa" && e.restano >= 0) scadenza = `<p class="pill g" style="margin:8px 0 0">${e.restano === 0 ? "Ultimo giorno" : `Mancano ${plur(e.restano, "giorno", "giorni")}`} per non pagare i 40 € di iscrizione</p>`;
    else if(!st.profilo.data_iscrizione) scadenza = `<p class="small">${SENZA_DATA_MAPPA}</p>`;
  }
  const nelMese = Number(attuale.vp_personali) > 0 && attuale.chiave !== "primo_ordine";
  const n = numeriMese(meseDi(oggi()));
  const conLinee = attuale.ordine >= 3 && !oltreArgento(attuale) && !!n.mappa;
  /* percentuale e qualifica sono due cose distinte */
  const manca = conLinee ? mancanze(attuale, n) : [];
  const pinMax = Math.max(Number(st.profilo.percentuale_iniziale) || 0, ...st.storico.map(r => Number(r.percentuale) || 0));
  const distinti = conLinee && n.percentuale && attuale.percentuale && n.percentuale >= attuale.percentuale && manca.length
    ? `<p class="avviso">${n.percentuale}% raggiunto · ${esc(attuale.nome)} non qualificato: ${esc(manca.join(", "))}.</p>` : "";
  /* solo il dato: come muoversi lo decide il partner */
  const terza = conLinee && n.attive < 3
    ? `<div class="spinta"><b>Linee attive: ${n.attive} su 3.</b> ${3 - n.attive === 1 ? "Manca 1 linea" : `Mancano ${3 - n.attive} linee`}
        da ${num(soglia())} VP per il Path to Bronze.</div>` : "";
  const linee = conLinee && n.linee.length
    ? `<ul class="linee">${n.linee.map(l => `<li><span class="grow">${esc(l.nome)}</span>
        <span class="num ${l.vp >= soglia() ? "" : "faint"}">${num(l.vp)} VP</span></li>`).join("")}</ul>
       <p class="nota" style="margin-top:4px">Le tue linee frontali questo mese, con i VP di tutto il loro gruppo. Attiva da ${num(soglia())} VP.</p>` : "";
  const fatti = req.filter(r => r.ok).length;
  return { riga:`Tappa ${indice + 1} di ${totTappe()} · <b>${esc(attuale.nome)}</b>
      <span class="small">· ${fatti} su ${req.length} requisiti</span>`, sempre:scadenza, corpo:`
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">
      ${n.percentuale ? `<span class="pill s">${n.percentuale}% questo mese</span>` : ""}
      <span class="pill">${esc(testoMappa(meseDi(oggi()), n.mappa))}</span>
      ${pinMax && pinMax > (n.percentuale || 0) ? `<span class="pill">${pinMax}% raggiunto</span>` : ""}
      ${raggiunta && !(raggiunta.chiave === "primo_ordine" && ordineSenzaPromozione()) ? `<span class="pill v">✓ ${esc(raggiunta.nome)}</span>` : ""}</div>
    ${attuale.guadagno_mese ? `<p class="small" style="margin:6px 0 0">Circa ${euro(attuale.guadagno_mese)} al mese* con ${esc(attuale.struttura_calcolo || "")}</p>` : ""}
    <ul class="req">${req.map(r => `<li class="${r.ok ? "ok" : ""} ${r.attesa ? "attesa" : ""}">
      <span class="mark">${r.ok ? "✓" : r.attesa ? "·" : "○"}</span>
      <span class="grow">${esc(r.txt)}</span>
      ${r.val ? `<span class="num">${esc(r.val)}</span>` : ""}</li>`).join("")}</ul>
    ${distinti}
    ${linee}
    ${terza}
    ${pag ? `<p class="small" style="margin-top:8px">${esc(raggiunta.nome)}: ${esc(pag)}</p>` : ""}
    ${nelMese ? `<p class="nota">Tutti i requisiti valgono nello stesso mese di calendario (${nomeMese(meseDi(oggi()))}).</p>` : ""}
    ${oltreArgento(attuale) ? `<p class="nota">Un mese da Argento è un mese in cui il report mappe importato ti dà al 21%.
      La prima volta Oro e Platino si contano su 12 mesi consecutivi.</p>` : ""}
    ${attuale.guadagno_mese ? `<p class="nota">* ${notaGuadagni()}</p>` : ""}` };
}

/* ---- Consegna 2 (4 novembre 2026): «Il mio giorno» nuova (PIANO_IO.md, proposta D) ----
   In cima il cruscotto (scuro, la classe resta «miei-numeri»): obiettivo, VP personali del mese nell'anello, la tappa
   con i requisiti, contatti e piani della settimana. Sotto «La prossima cosa» con la lista unica di oggi (Lista e
   Clienti), poi le righe che si aprono: Primi passi, Il mio mese, il promemoria dell'import, il diario. */
const GIRO_ANELLO = 2 * Math.PI * 46;
/* ---- Avviati (consegna 6): iscritti da più di 30 giorni. «Per iniziare» senza scadenze: il perché e l'import della mappa
   se ha un gruppo. Sparisce quando è fatto. I nuovi (30 giorni o meno) hanno il loro percorso di partenza (consegna 7).
   Il punto con l'upline non c'è più (scelta di Stefano, 12 novembre 2026): le colonne punto_upline e punto_upline_fatto
   restano nel database con i dati già salvati, l'app non le mostra più. ---- */
const GIORNI_NUOVO = 30;
function avviato(){ const p = st.profilo; return !!p && !percorsoAttivo() && !p.partenza_completata_il; }
/* il giorno di un incontro: nel futuro è «fissato per …», da oggi in poi è fatto («fatto 10 novembre») */
function giornoFatto(d){ return !!d && String(d).slice(0, 10) <= oggi(); }
/* «Per iniziare» (scheda Oggi semplice, punto 1, 5 dicembre 2026): UN solo elenco per tutti fuori dal percorso di partenza,
   al posto di «Primi passi» e del vecchio «Per iniziare» (che si ripetevano: il perché e l'obiettivo si scrivono già al passo 2
   dell'ingresso). Tre cose: salva il tuo link personale, importa la tua mappa (se nella mappa hai qualcuno sotto), scegli come
   lavorare (la strategia: si sceglie quando arriva la mappa). Sparisce quando è fatto. «Installa l'app» è diventata la prima
   delle domande di una volta sola (domandaDelGiorno). */
function perIniziare(){
  const io = st.profilo.id, l = [];
  if(st.chiave) l.push({ k:"link", nome:"Salva il tuo link personale", fatto:leggiLocale(CHIAVE_SALVATA) === "1",
    sotto:"La tua chiave per rientrare da qualsiasi telefono o computer", apri:true });
  if(figli(io).length) l.push({ k:"mappa", nome:"Importa la tua mappa", fatto:[...(st.mioReport || new Map()).values()].some(r => r.importato_da === io),
    sotto:"Il report mappe dal sito Amway", azione:btnAmway("Importa ›", "small") });
  let x = null;
  try{ x = strategiaAttuale(); }catch(e){}
  const pronta = !!(x && x.s && x.s.pronta);
  l.push({ k:"strategia", nome:"Scegli come lavorare", fatto:pronta && !x.daScegliere,
    sotto:pronta ? "La tua strategia, dalla tua mappa" : "Si sceglie quando arriva la mappa",
    azione:pronta ? `<button class="btn small" data-act="strategia-apri">Scegli ›</button>` : "" });
  return l;
}
function linkDaSalvare(){ return !!st.chiave && leggiLocale(CHIAVE_SALVATA) !== "1"; }
function vPerIniziare(){
  if(percorsoAttivo()) return "";
  const l = perIniziare(), fatti = l.filter(x => x.fatto).length;
  if(fatti === l.length) return "";
  const aperto = k => k === "link" && st.passoAperto !== "nessuno";
  return `<div class="card per-iniziare">
    <div class="spread"><span class="eyebrow">Per iniziare · ${fatti} di ${l.length}</span><span class="small">sparisce quando è fatto</span></div>
    <ul class="per-iniziare-l">${l.map(x => `<li class="${x.fatto ? "fatto" : ""}" data-k="${x.k}"><span class="segno" aria-hidden="true">${x.fatto ? "✓" : ""}</span>
      <span class="grow"><b>${esc(x.nome)}</b>${x.sotto && !x.fatto ? `<br><span class="small">${esc(x.sotto)}</span>` : ""}</span>${x.fatto ? "" : x.azione || ""}</li>
      ${x.apri && !x.fatto && aperto(x.k) ? `<li class="passo-aperto per-iniziare-corpo"><p class="small" style="margin:0">Mandalo <b>a te stesso</b>:
        su WhatsApp scegli la chat con te stesso, su Telegram i «Messaggi salvati». Non inoltrarlo a nessuno.</p>
        ${bottoniChiave()}
        <button class="btn wide primary" style="margin-top:10px" data-act="chiave-salvata">Fatto, l'ho salvato</button></li>` : ""}`).join("")}</ul>
  </div>`;
}
/* chi non è ancora in un report mappe importato (prima stava dentro «Primi passi») */
function vAttesaMappa(){
  const p = st.profilo;
  if(!p || p.is_admin || p.confermato_il || percorsoAttivo()) return "";
  return `<div class="card tight avviso-attesa">
    <div class="stato-attesa"><span class="grow">${p.area_platino ? "In attesa della mappa: importa la tua mappa dal Gruppo."
      : "In attesa della mappa: i tuoi numeri restano solo tuoi."}</span>${aiutoBtn("attesa-io")}</div>
    ${aiutoTesto("attesa-io", p.area_platino ? `Sei nel gruppo di un Platino che non usa l'app: nessuna mappa della tua upline ti mostrerà.
      Importa tu la tua mappa (Gruppo → Importa da Amway): ti mette al tuo posto nella struttura, con il tuo gruppo.`
      : `Non sei ancora nel report mappe importato dalla tua upline. Puoi già usare tutta l'app, ma i tuoi numeri li
      vedi solo tu. Quando la tua upline importa una mappa in cui ci sei, entri nella struttura al tuo posto.`)}
  </div>`;
}
/* ---- Le domande di una volta sola (scheda Oggi semplice, punto 1): mai impilate, UNA al giorno, in quest'ordine: installa
   l'app, le notifiche, la condivisione del Seguimi, gli obiettivi della settimana («Sì, confermo»). Dopo una risposta la
   prossima arriva il giorno dopo (il giorno della risposta si ricorda su questo telefono). Fuori dal percorso di partenza;
   durante il percorso la scheda Oggi resta com'era. ---- */
const chiaveDomandaGiorno = () => "growup-team.domanda-giorno." + st.profilo.id;
function rispostaDomanda(){ salvaLocale(chiaveDomandaGiorno(), oggi()); }
function domandaDelGiorno(){
  if(!st.profilo || percorsoAttivo() || leggiLocale(chiaveDomandaGiorno()) === oggi()) return "";
  const l = [vDomandaInstalla, vDomandaNotifiche, vDomandaCondividi, vDomandaObiettivi];
  for(const f of l){ const h = f(); if(h) return h; }
  return "";
}
function vDomandaInstalla(){
  if(!puoInstallare() || leggiLocale(CHIAVE_INSTALLA_NO) === "1") return "";
  return `<div class="card domanda-installa">
    <span class="eyebrow">L'app sul telefono</span>
    <h3 style="margin-top:4px">Vuoi Growup sulla Home, come le altre app?</h3>
    ${corpoInstalla()}
  </div>`;
}
function vDomandaObiettivi(){
  const g = st.goal || {}, gm = st.goalMese || {};
  if(g.salvato && gm.salvato) return "";
  return `<div class="card domanda-obiettivi">
    <span class="eyebrow">I tuoi obiettivi</span>
    <h3 style="margin-top:4px">Ti proponiamo questi obiettivi per iniziare. Vanno bene?</h3>
    <p class="small" style="margin:6px 0 0">${num(Number(g.obiettivo_contatti) || 0)} nuovi contatti e ${num(Number(g.obiettivo_piani) || 0)} piani a settimana,
      ${num(Number(gm.obiettivo_vp) || 0)} VP personali al mese.</p>
    <div class="row" style="gap:8px;margin-top:10px"><button class="btn primary grow" data-act="conferma-obiettivi">Sì, confermo</button>
      <button class="btn grow" data-act="obiettivi">Modifica</button></div>
  </div>`;
}
/* il posto in fondo alla scheda Oggi: UNA cosa sola alla volta. Finché il link non è salvato «Per iniziare»; poi la domanda
   del giorno, se oggi ce n'è una; altrimenti «Per iniziare» (se non è finito). Se non c'è niente, niente. */
function vInFondo(){
  if(percorsoAttivo()) return "";
  if(linkDaSalvare()) return vPerIniziare();
  return domandaDelGiorno() || vPerIniziare();
}
/* ---- Il percorso di partenza (consegna 7): chi entra nell'app da nuovo lo segue finché non lo finisce, anche oltre i 30
   giorni. Nuovo = all'ingresso ha scelto «Inizio» (nessuna qualifica né percentuale: !inAttivita); chi dichiara una
   percentuale o una qualifica ha subito l'app per chi è già in attività (079, scelta di Stefano del 10 dicembre 2026: la
   data di iscrizione arriva solo dalla mappa e non decide il percorso; nel database in_percorso). L'admin (la radice) non è
   mai nel percorso. Le fasi si spuntano dai dati; solo il perché è un blocco vero (consegna 6),
   le fasi dopo quella in corso si vedono con il lucchetto ma il resto dell'app resta usabile. Finita la fase 4, una volta
   sola, la festa; da lì Io è il cruscotto di tutti. ---- */
const NOMI_PARTENZA = 30, ORE_NOMI = 48;
function percorsoAttivo(){ const p = st.profilo; return !!p && !p.is_admin && !p.partenza_completata_il && !inAttivita(p); }
/* ---- Versione semplificata per chi inizia (12 novembre 2026). UNA sola regola, usata da tutte le pagine: è attiva quando
   il percorso di partenza è attivo e non sono passati 30 giorni dal primo ingresso (privacy_accettata_il, altrimenti
   creato_il). Gli admin vedono sempre tutto; gli avviati non sono mai in percorso. Si nasconde e basta: niente lucchetti,
   nessun dato cambiato, niente nel database. Dopo i 30 giorni l'app si apre tutta anche col percorso non finito.
   L'interruttore «Mostra tutta l'app» (per chi era nel percorso dichiarando almeno il 3%) non c'è più dalla 079: chi
   dichiara una percentuale o una qualifica ha già tutta l'app. ---- */
const GIORNI_SEMPLICE = 30;
function giorniDaIngresso(){ const p = st.profilo;
  return giorniTra(String(p.privacy_accettata_il || p.creato_il || oggi()).slice(0, 10), oggi()); }
/* nei primi 30 giorni del percorso */
function inPartenzaSemplice(){ const p = st.profilo; return !!p && !p.is_admin && percorsoAttivo() && giorniDaIngresso() < GIORNI_SEMPLICE; }
function versioneSemplice(){ return inPartenzaSemplice(); }
/* finiti i 30 giorni con il percorso non finito, una volta sola (su questo telefono): «Da oggi vedi tutta l'app.». */
const chiaveAvvisoTuttaApp = () => "growup-team.tutta-app-avviso." + st.profilo.id;
function avvisoTuttaApp(){
  const p = st.profilo;
  if(st.fase !== "home" || !p || p.is_admin || !percorsoAttivo() || giorniDaIngresso() < GIORNI_SEMPLICE) return;
  if(leggiLocale(chiaveAvvisoTuttaApp()) === "1") return;
  salvaLocale(chiaveAvvisoTuttaApp(), "1");
  toast("Da oggi vedi tutta l'app.", null, 6000);
}
/* le attività di sempre (fino a un anno), senza doppioni */
function attivitaTutte(tipo){ const v = new Map(); (st.attSerie || []).concat(st.att || []).forEach(a => { if(a.tipo === tipo) v.set(a.id || JSON.stringify(a), a); });
  return [...v.values()].sort((a, b) => a.data < b.data ? -1 : 1); }
function primoOrdinePercorso(){
  const p = st.profilo, t = st.stages.find(x => x.chiave === "primo_ordine");
  const dal = String(p.data_iscrizione || "").slice(0, 10), e = esitoPrimoOrdine(p.id), o = e.ordine;
  /* 4 dicembre 2026 (punto 6 di Stefano), con la regola unica (esitoPrimoOrdine): la fase 3 si chiude con il primo ordine
     salvato, la prima mappa con VP dal mese di iscrizione, con la promozione, sotto i 50 VP e anche dopo i 30 giorni (l'esito
     resta «non fatto»: niente complimento). Da lì niente più conto dei 30 giorni; dopo il 30° giorno senza ordine nemmeno.
     Una bozza confermata che la mappa non mostra ancora: «in attesa della mappa», non spuntato. */
  const dichiarato = t && p.qualifica_iniziale && tappaFatta(t);
  const attesa = !o && !dichiarato && (st.mieiOrdini || []).some(x => x.stato === "confermato" && !x.persona_id && String(x.data || "") >= dal);
  /* 079: senza la data della mappa niente conto dei giorni (senzaData): «I 30 giorni partono dalla data di iscrizione della mappa» */
  return { min:e.min, vp:o ? o.vp : 0, fatto:!!o || !!dichiarato, esito:e.stato, sotto:e.stato === "sotto", tardi:!!o && e.stato === "non_fatto",
           scaduto:!o && e.stato === "non_fatto", attesa, quando:null, mappa:o ? { dati_al:o.dati_al } : null, fine:e.fine || null,
           restano:e.restano != null ? e.restano : null, senzaData:!e.iscrizione, pagata:!!e.pagata };
}
/* 079: chi non è ancora in una mappa non ha la data di iscrizione (arriva solo dalla mappa): niente conto alla rovescia */
const SENZA_DATA_MAPPA = "I 30 giorni partono dalla data di iscrizione della tua mappa Amway: compare quando sei in una mappa importata.";
/* «sotto i 50 VP della promozione» / «dopo i 30 giorni»: la nota del primo ordine fatto (vuota con la promozione) */
function notaPrimoOrdine(o){ return o.sotto ? `sotto i ${num(o.min)} VP della promozione` : o.tardi ? "dopo i 30 giorni" : ""; }
function fasiPercorso(){
  const p = st.profilo, nomi = nomiInLista(), ord = primoOrdinePercorso();
  const piani = attivitaTutte("piano"), clienti = attivitaTutte("cliente");
  const fasi = [
    { k:"perche", nome:"Perché", titolo:"Il mio perché", fatto:!senzaPerche() },
    { k:"sponsor", nome:"Sponsor", titolo:"Partenza con lo sponsor", fatto:!!p.incontro_sponsor && nomi >= NOMI_PARTENZA },
    { k:"ordine", nome:"Ordine", titolo:"Il primo ordine", fatto:ord.fatto, attesa:!ord.fatto && ord.attesa },
    { k:"binari", nome:"Binari", titolo:"I due binari", fatto:piani.length > 0 && clienti.length > 0 },
    { k:"via", nome:"Via!", titolo:"Via!", fatto:!!p.partenza_completata_il }];
  return { fasi, qui:faseInCorso(fasi), nomi, ord, piani, clienti };
}
/* la fase in corso (13 novembre 2026, scelta di Stefano): il primo ordine confermato in attesa della mappa non ferma il
   ritmo. La fase resta non fatta, con «!», e si va avanti alla prima fase che manca; se manca solo la mappa, la fase in
   corso è quella del primo ordine («Manca solo la mappa del primo ordine»). Vale per il nuovo e per lo sponsor. */
function faseInCorso(fasi){
  const primi = fasi.slice(0, 4);
  let qui = primi.findIndex(f => !f.fatto && !f.attesa);
  if(qui < 0) qui = primi.findIndex(f => !f.fatto);
  if(qui < 0) qui = fasi.findIndex(f => !f.fatto);
  return qui < 0 ? fasi.length - 1 : qui;
}
const SOLO_MAPPA = "Manca solo la mappa del primo ordine";
const rigaAttesa = () => `<p class="ordine-attesa"><span class="segno-attesa" aria-hidden="true">!</span><span><b>Ordine confermato</b> · in attesa della mappa</span></p>`;
function vPercorso(){
  const x = fasiPercorso(), p = st.profilo;
  /* 069: dal tocco sull'avviso dell'incontro si vede la fase dell'incontro, anche se quella in corso è un'altra */
  const vista = st.percorsoFase ? x.fasi.findIndex(y => y.k === st.percorsoFase) : -1;
  const f = x.fasi[vista >= 0 ? vista : x.qui], altra = vista >= 0 && vista !== x.qui;
  const riga = (ok, titolo, sotto, extra) => `<li class="${ok ? "fatto" : ""}"><span class="segno" aria-hidden="true">${ok ? "✓" : ""}</span>
    <span class="grow"><b>${titolo}</b>${sotto ? `<br><span class="small">${sotto}</span>` : ""}</span>${extra || ""}</li>`;
  const entro = piuGiorni(String(p.privacy_accettata_il || p.creato_il || oggi()).slice(0, 10), ORE_NOMI / 24);
  let corpo = "";
  if(f.k === "sponsor") corpo = `<ul class="percorso-l">
      ${(() => { const d = p.incontro_sponsor ? String(p.incontro_sponsor).slice(0, 10) : "", fatto = giornoFatto(d);
        const ora = p.incontro_sponsor_ora ? String(p.incontro_sponsor_ora).slice(0, 5) : null;
        return riga(fatto, "Primo incontro con il tuo sponsor", fatto ? `fatto ${esc(dataIt(d))}` : d ? `fissato per ${esc(riassuntoAgenda(d, ora))}` : "data da fissare",
          fatto ? "" : `<button class="btn small" data-act="incontro-fissa">${d ? "Cambia" : "Fissa ›"}</button>`); })()}
      ${riga(x.nomi >= NOMI_PARTENZA, `${NOMI_PARTENZA} nomi nella Lista`, `${num(Math.min(x.nomi, NOMI_PARTENZA))} / ${NOMI_PARTENZA}${x.nomi < NOMI_PARTENZA ? ` · entro ${esc(riassuntoAgenda(entro < oggi() ? oggi() : entro))}` : ""}`,
        x.nomi < NOMI_PARTENZA ? `<button class="btn small" data-act="guida-vai" data-dove="lista">Lista ›</button>` : "")}</ul>`;
  else if(f.k === "ordine" && f.attesa) corpo = `${rigaAttesa()}<p class="solo-mappa"><b>${SOLO_MAPPA}</b></p>
      <p class="small" style="margin:0">Primo piano e primo cliente fatti. I VP sono quelli della mappa Amway.</p>`;
  /* 083: iscrizione pagata: niente VP / 50, giorni o barra; il percorso aspetta il primo ordine dalla mappa */
  else if(f.k === "ordine" && x.ord.pagata) corpo = `<p class="solo-mappa"><b>${TESTO_PAGATA}</b></p>
      <p class="small" style="margin:0">Il percorso aspetta il tuo primo ordine. I VP sono quelli della mappa Amway.</p>`;
  else if(f.k === "ordine" && x.ord.scaduto) corpo = `<p class="solo-mappa"><b>Primo ordine non fatto nei 30 giorni</b></p>
      <p class="small" style="margin:0">Il percorso aspetta il tuo primo ordine. I VP sono quelli della mappa Amway.</p>`;
  else if(f.k === "ordine"){ const o = x.ord, pct = pctOk(Math.round(o.vp / o.min * 100));
    corpo = `<div class="percorso-ordine"><b class="num">${num(o.vp)}<small> / ${num(o.min)} VP</small></b>
      <span class="small">${o.senzaData ? "i 30 giorni partono dalla data della mappa" : o.restano >= 0 ? `restano ${o.restano === 1 ? "1 giorno" : `${o.restano} giorni`} (entro il ${dataIt(o.fine)})` : "oltre i 30 giorni: il percorso aspetta il tuo primo ordine"}</span></div>
      <div class="bar" role="progressbar" aria-label="VP del primo ordine" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
      <p class="small" style="margin:0">Scegli con il tuo sponsor i prodotti che ti servono in casa: almeno ${num(o.min)} VP entro 30 giorni dall'iscrizione.
        I VP sono quelli della mappa Amway.</p>`; }
  else if(f.k === "binari"){ const conta = t => attivitaTutte(t).reduce((n, a) => n + (Number(a.quantita) || 1), 0);
    const invitati = (st.passi || []).filter(s => !s.importato && s.tipo === "invito").length;
    corpo = `${x.fasi[2].attesa ? rigaAttesa() : ""}<div class="binari">
      <div><span class="eyebrow">Contatti</span><span class="small">Contattati <b>${num(conta("contatto"))}</b><br>Invitati <b>${num(invitati)}</b><br>Piani <b>${num(conta("piano"))}</b></span>
        <span class="binario${x.piani.length ? " ok" : ""}">${x.piani.length ? "✓ " : ""}Primo piano</span></div>
      <div><span class="eyebrow">Prodotto</span><span class="small">Clienti <b>${num(conta("cliente"))}</b></span>
        <span class="binario${x.clienti.length ? " ok" : ""}">${x.clienti.length ? "✓ " : ""}Primo cliente</span></div></div>`; }
  /* la nota (sotto i 50, dopo i 30 giorni) su una riga sua: a 360 px niente va a capo */
  const nota = notaPrimoOrdine(x.ord), fatto = x.fasi[2].fatto ? `<span class="ordine-fatto"><span class="small">✓ primo ordine · ${num(x.ord.vp)} VP</span>${nota
    ? `<span class="small">${nota}</span>` : ""}</span>` : "";
  return `<div class="card cruscotto percorso-partenza">
    <div class="spread"><span class="eyebrow">Percorso di partenza</span><span class="small">Fase ${x.qui + 1} di ${x.fasi.length}</span></div>
    <ol class="fasi" aria-label="Le fasi del percorso">${x.fasi.map((y, i) => `<li class="${y.fatto ? "fatta" : i === x.qui ? "qui" : y.attesa ? "attesa" : "poi"}${!y.fatto && y.attesa ? " con-attesa" : ""}"><i></i>
      <span>${!y.fatto && y.attesa ? `<span class="segno-attesa piccolo" aria-label="in attesa della mappa">!</span> ` : i > x.qui && !y.fatto ? `<span class="lucchetto" aria-label="non ancora">🔒</span> ` : ""}${esc(y.nome)}</span></li>`).join("")}</ol>
    <div class="spread"><h3 class="fase-titolo">${esc(f.titolo)}</h3>${f.k === "binari" ? fatto : ""}${altra
      ? `<button class="btn link small" data-act="percorso-fase-corso">Fase in corso ›</button>` : ""}</div>
    ${corpo}
  </div>`;
}
/* la prossima cosa del percorso, prima della lista di oggi: sempre quello che manca nella fase in corso (13 novembre 2026,
   scelta di Stefano), con i dati del percorso (quanto manca, la scadenza), senza dire come farlo. Il primo ordine
   confermato in attesa della mappa non ferma il ritmo: si passa al primo piano o al primo cliente; se manca solo la mappa,
   «Manca solo la mappa del primo ordine», senza pulsante. Niente alla festa. */
function prossimaPercorso(){
  if(!percorsoAttivo()) return null;
  const x = fasiPercorso(), f = x.fasi[x.qui], p = st.profilo;
  if(f.k === "sponsor" && !p.incontro_sponsor) return { titolo:"Fissa l'incontro con il tuo sponsor",
    motivo:"Insieme scegliete i prodotti del primo ordine e preparate i primi contatti.", act:"incontro-fissa", btn:"Scegli il giorno" };
  if(f.k === "sponsor" && x.nomi < NOMI_PARTENZA){
    const entro = piuGiorni(String(p.privacy_accettata_il || p.creato_il || oggi()).slice(0, 10), ORE_NOMI / 24);
    return { titolo:"Scrivi i prossimi nomi nella Lista", motivo:`${num(x.nomi)} di ${NOMI_PARTENZA} nomi · entro ${riassuntoAgenda(entro < oggi() ? oggi() : entro)}`,
      act:"guida-vai", dove:"lista", btn:"Lista ›" };
  }
  if(f.k === "ordine" && f.attesa) return { titolo:SOLO_MAPPA, motivo:"Ordine confermato · in attesa della mappa" };
  if(f.k === "ordine" && !x.ord.attesa) return { titolo:"Il tuo primo ordine",
    motivo:x.ord.pagata ? TESTO_PAGATA : x.ord.scaduto ? "Non fatto nei 30 giorni · il percorso lo aspetta"
      : `${num(x.ord.vp)} di ${num(x.ord.min)} VP · ${x.ord.senzaData ? "i 30 giorni partono dalla data della mappa" : x.ord.restano >= 0 ? `restano ${x.ord.restano === 1 ? "1 giorno" : `${x.ord.restano} giorni`}` : "oltre i 30 giorni"}`,
    act:"ordini", btn:"Ordini ›" };
  if(f.k === "binari"){ const piano = !x.piani.length, cliente = !x.clienti.length;
    if(piano) return { titolo:"Il tuo primo piano", motivo:`I due binari · ${cliente ? "mancano il primo piano e il primo cliente" : "manca solo il primo piano"}`,
      act:"piano-rapido", btn:"+ Piano" };
    if(cliente) return { titolo:"Il tuo primo cliente", motivo:"I due binari · manca solo il primo cliente", act:"guida-vai", dove:"clienti", btn:"Clienti ›" };
  }
  return null;
}
/* finita la fase 4 la festa, una volta sola */
function festaDaFare(){ if(!percorsoAttivo()) return false; const x = fasiPercorso(); return x.fasi.slice(0, 4).every(f => f.fatto); }
function vFesta(){
  const x = fasiPercorso(), p = st.profilo, dal = String(p.data_iscrizione || p.privacy_accettata_il || p.creato_il || oggi()).slice(0, 10);
  const giorni = giorniTra(dal, oggi());
  const primo = l => l[0] ? dataIt(String(l[0].data).slice(0, 10)) : "";
  const voci = [["Il primo ordine", `${num(x.ord.vp)} VP${x.ord.sotto ? ` (sotto i ${num(x.ord.min)})` : x.ord.tardi ? " (dopo i 30 giorni)" : ""}${x.ord.mappa ? `, mappa ${delGiorno(x.ord.mappa.dati_al)}` : ""}`],
    ["Il primo cliente", x.clienti[0] ? `il ${primo(x.clienti)}` : ""], ["Il primo piano mostrato", x.piani[0] ? `il ${primo(x.piani)}` : ""]];
  return `<div class="festa" role="dialog" aria-modal="true" aria-labelledby="festa-titolo">
    <span class="eyebrow">Percorso di partenza</span>
    <h1 id="festa-titolo">Si parte,<br>${esc(nomeSaluto(p.nome))}!</h1>
    <p>In ${giorni === 1 ? "1 giorno" : `${num(giorni)} giorni`} hai fatto i tre passi che contano.</p>
    ${versioneSemplice() ? `<p class="festa-tutta-app"><b>Ora hai tutta l'app.</b></p>` : ""}
    <ul class="festa-l">${voci.map(([t, d]) => `<li><span class="segno" aria-hidden="true">✓</span><span><b>${t}</b>${d ? `<br><span class="small">${esc(d)}</span>` : ""}</span></li>`).join("")}</ul>
    ${vStrategiaFesta()}
    <p class="small">Da adesso la scheda Oggi ti dice chi sentire ogni giorno, i tuoi numeri sono in «Il mio mese» e il Seguimi ti
      accompagna giorno per giorno. Se non lo vuoi, lo togli dal Profilo.</p>
    <button class="btn primary wide" data-act="festa-fine">Vai alla scheda Oggi</button>
  </div>`;
}
/* «Come lo conosci?»: la fonte del nome (058), facoltativa, con le parole per il modulo e per il conteggio nel cruscotto
   (i nomi nuovi della settimana, solo avviati: i nomi messi in Lista da lunedì). Il dettaglio scritto a mano sta in origine. */
const FONTI = [["conoscenza", "Lo conoscevo", "lo conoscevi già", "lo conoscevi già"],
  ["dal_vivo", "Di recente", "incontrato di recente", "incontrati di recente"],
  ["social", "Dai social", "dai social", "dai social"]];
/* la scritta della scelta di «Come lo conosci?» («Lo conoscevo», «Di recente», «Dai social»), vuota se non è compilata:
   nella riga dei dati sotto il nome, prima del Dettaglio (19 dicembre 2026, scelta di Stefano) */
function nomeFonte(k){ const f = FONTI.find(x => x[0] === k); return f ? f[1] : ""; }
function nomiNuoviSettimana(){
  const l = st.persone.filter(p => p.esito !== "cliente" && String(p.creato_il || "").slice(0, 10) >= settimana());
  return { n:l.length, fonti:FONTI.map(([k, , uno, tanti]) => { const n = l.filter(p => p.fonte === k).length; return [n === 1 ? uno : tanti, n]; }).filter(x => x[1]) };
}
function vCruscotto(){
  const o = st.obiettivo, t = datiTappa(), aperta = !!st.tappaAperta, g = st.goal;
  const m = meseDi(oggi()), fatto = vpMese(m), obj = Number(st.goalMese.obiettivo_vp) || 0;
  const pct = obj && fatto != null ? pctOk(Math.round(fatto / obj * 100)) : 0;
  const [aa, mm] = m.split("-").map(Number), giorni = new Date(aa, mm, 0).getDate();
  const { attuale, indice } = percorso();
  const tot = totTappe();
  const req = attuale ? requisiti(attuale) : [];
  const riga = attuale ? `<span class="small">Tappa ${indice + 1} di ${tot}</span><b>${esc(attuale.nome)}</b>
      <span class="small">${req.filter(r => r.ok).length} su ${req.length} ${req.length === 1 ? "requisito" : "requisiti"}</span>` : t.riga;
  const tessera = (nome, f, ob) => { ob = Number(ob) || 0; const x = ob ? pctOk(Math.round(f / ob * 100)) : 0;
    return `<div class="tessera"><span>${nome}</span><b class="num">${num(f)}<small> / ${num(ob)}</small></b>
      <div class="bar${ob && f >= ob ? " fatto" : ""}" role="progressbar" aria-label="${nome}" aria-valuenow="${x}" aria-valuemin="0" aria-valuemax="100"><i style="width:${x}%"></i></div></div>`; };
  return `<div class="card miei-numeri cruscotto">
    <span class="eyebrow">${esc(nomeMese(m).split(" ")[0].toUpperCase())} · GIORNO ${Number(oggi().slice(8))} DI ${giorni}</span>
    ${o ? `<button class="riga-apri prima obiettivo-riga" data-act="obiettivo-da-io"><span class="grow"><b class="num">${euro(o.cifra_mese)}</b> al mese
      <span class="small">· ${esc(testoTraguardo(o.entro))}</span></span><span class="fr" aria-hidden="true">›</span></button>` : ""}
    <div class="cruscotto-cima">
      <div class="anello" role="img" aria-label="VP personali: ${fatto == null ? esc(testoMappa(m)) : `${num(fatto)} su ${num(obj)}, ${esc(testoMappa(m))}`}">
        <svg viewBox="0 0 112 112" aria-hidden="true"><circle cx="56" cy="56" r="46" class="traccia"></circle>
          ${pct ? `<circle cx="56" cy="56" r="46" class="pieno" stroke-dasharray="${(GIRO_ANELLO * pct / 100).toFixed(1)} ${GIRO_ANELLO.toFixed(1)}"></circle>` : ""}</svg>
        <span><b class="num">${fatto == null ? "—" : num(fatto)}</b><small>di ${num(obj)} VP</small></span>
      </div>
      <button class="riga-apri tappa-riga" data-act="apri-tappa" aria-expanded="${aperta}"><span class="grow">${riga}</span>
        <span class="fr" aria-hidden="true">${aperta ? "▴" : "▾"}</span></button>
    </div>
    <p class="small mappa-riga con-aiuto"><span>VP: ${esc(testoMappa(m))}</span>${aiutoBtn("vp-io")}</p>
    ${aiutoVp("vp-io")}
    ${t.sempre}
    ${aperta ? `<div class="tappa-aperta">${t.corpo}</div>` : ""}
    ${(() => { const nn = avviato() ? nomiNuoviSettimana() : null;
      return `<div class="tessere${nn ? " tre" : ""}">${tessera("Nuovi contatti", fattoSettimana("contatto"), g.obiettivo_contatti)}${tessera("Piani mostrati", fattoSettimana("piano"), g.obiettivo_piani)}${
        nn ? `<div class="tessera nomi-nuovi"><span>Nomi nuovi</span><b class="num">${num(nn.n)}</b><small>questa settimana</small></div>` : ""}</div>
      ${nn && nn.fonti.length ? `<p class="small fonti-riga">Nomi nuovi questa settimana: ${nn.fonti.map(([t, n]) => `${num(n)} ${t}`).join(" · ")}</p>` : ""}`; })()}
    <p class="small settimana-riga">Settimana ${dataIt(settimana())} – ${dataIt(piuGiorni(settimana(), 6))} ·
      <button class="btn link small" data-act="obiettivi">Modifica gli obiettivi</button></p>
  </div>`;
}

/* «Il mio mese»: una riga che si apre, con i VP della mappa, il gruppo, i nuovi clienti, storico e obiettivo.
   I nuovi clienti sono solo un numero: un cliente si registra da Persone → Clienti o chiudendo una persona della Lista
   come Cliente (il passo lo conta il database). */
function vMioMese(dentro){
  const m = meseDi(oggi()), c = clientiMese(m), nm = numeriMese(m), aperto = dentro || !!st.meseAperto;
  /* scheda Oggi semplice, punto 2: dentro «Il mio mese» il riquadro è sempre aperto e si chiama «Gruppo e clienti» (i VP
     personali e la data della mappa sono già nell'anello, subito sopra); «Report da importare» sta in cima alla sezione */
  if(dentro) return `<div class="card mio-mese gruppo-clienti">
    <div class="spread"><span class="eyebrow">Gruppo e clienti</span>
      <div class="row" style="gap:6px">${versioneSemplice() ? "" : `<button class="btn small ghost" data-act="storico">Storico</button>`}
        <button class="btn small ghost" data-act="obiettivo-mese">Obiettivo</button></div></div>
    <div class="blocco-numeri">
      ${nm.mappa && (nm.gruppo > nm.personali || nm.linee.length)
        ? `<div class="spread"><span>VP di gruppo</span><b class="num">${num(nm.gruppo)}</b></div>` : !nm.mappa ? `<p class="small" style="margin:0">VP di gruppo: ${esc(testoMappa(m, null))}</p>` : ""}
      ${vLineeQualificate(m)}
      <div class="spread" style="margin-top:10px"><span>Nuovi clienti nel mese</span><b class="num">${num(c)}</b></div>
      ${clientiTotali() >= 3 ? "" : `<p class="small" style="margin:4px 0 0">I tuoi primi 3 clienti (anche in mesi diversi) completano la tappa «Primi clienti»: ${num(clientiTotali())} su 3.</p>`}
    </div>
  </div>`;
  const riassunto = [!nm.mappa ? testoMappa(m, null) : nm.gruppo > nm.personali || nm.linee.length ? `VP di gruppo ${num(nm.gruppo)}` : "",
    `nuovi clienti ${num(c)}`].filter(Boolean).join(" · ");
  return `<div class="card mio-mese">
    <button class="riga-apri prima" data-act="apri-mese" aria-expanded="${aperto}"><span class="grow"><span class="eyebrow">Il mio mese</span>
      <span class="small">${esc(nomeMese(m).replace(/^./, x => x.toUpperCase()))} · ${riassunto}</span></span><span class="fr" aria-hidden="true">${aperto ? "▴" : "▾"}</span></button>
    ${aperto ? `<div class="blocco-numeri">
      <div class="row" style="gap:6px;justify-content:flex-end">${versioneSemplice() ? "" : `<button class="btn small ghost" data-act="storico">Storico</button>`}
        <button class="btn small ghost" data-act="obiettivo-mese">Obiettivo</button></div>
      ${barraVp(m)}
      ${rigaVp(m)}
      ${nm.mappa && (nm.gruppo > nm.personali || nm.linee.length)
        ? `<div class="spread" style="margin-top:10px"><span>VP di gruppo</span><b class="num">${num(nm.gruppo)}</b></div>` : ""}
      ${vLineeQualificate(m)}
      <div class="spread" style="margin-top:10px"><span>Nuovi clienti nel mese</span><b class="num">${num(c)}</b></div>
      ${clientiTotali() >= 3 ? "" : `<p class="small" style="margin:4px 0 0">I tuoi primi 3 clienti (anche in mesi diversi) completano la tappa «Primi clienti»: ${num(clientiTotali())} su 3.</p>`}
    </div>` : ""}
  </div>
  ${vReportDaImportare()}`;
}

/* «Linee qualificate» in «Il mio mese» (26 novembre 2026, definizione di Stefano): una linea frontale è qualificata quando,
   nel mese in corso, il volume di tutta la linea arriva ad almeno 10.000 VP, chiunque sia qualificato dentro (frontale o in
   profondità). I VP sono quelli veri della linea (vpLineaVeri, lo stesso calcolo della «Linea più forte»: la VPG della linea
   più la VPG di ogni persona al 21% dentro, da st.mesiNove), perché nella mappa Amway una linea con una persona
   qualificata risulta quasi a 0. Solo il mese in corso, dall'ultima mappa importata del mese; mai da ordini o numeri
   scritti a mano. Solo per chi ha almeno una linea frontale nella mappa, non nella versione semplificata. */
const VP_LINEA_QUALIFICATA = 10000;
function lineeQualificate(m){
  m = m || meseDi(oggi());
  const rep = reportMio(m);
  if(!rep || rep.vpg == null) return { mappa:null, linee:[] };
  const giu = new Map(), sotto = id => { if(!giu.has(id)) giu.set(id, alberoSotto(id, 0).map(y => y.p.id)); return giu.get(id); };
  const linee = (Array.isArray(rep.linee) ? rep.linee : []).map(l => {
    const p = st.struttura.find(x => x.codice_amway === l.codice);
    return { codice:l.codice, id:p ? p.id : null, nome:p ? p.nome : l.nome || `Codice ${l.codice}`, vp:vpLineaVeri(l.codice, Number(l.vpg) || 0, m, sotto) };
  });
  return { mappa:rep, linee:linee.filter(l => l.vp >= VP_LINEA_QUALIFICATA).sort((a, b) => b.vp - a.vp) };
}
/* ha almeno una linea frontale in una mappa importata */
function haLineeInMappa(){ return [...(st.mioReport || new Map()).values()].some(r => Array.isArray(r.linee) && r.linee.length); }
function vLineeQualificate(m){
  if(versioneSemplice() || !haLineeInMappa()) return "";
  const q = lineeQualificate(m), aperto = !!st.qualificateAperte && !!q.mappa;
  const aiuto = aiutoTesto("linee-qualificate", "Una linea è qualificata quando arriva a 10.000 VP nel mese, contando tutte le persone della linea. "
    + "Dall'ultima mappa importata: può cambiare fino alla chiusura del mese.");
  if(!q.mappa) return `<div class="linee-qualificate"><div class="spread" style="margin-top:10px"><span class="con-aiuto"><span>Linee qualificate</span>${aiutoBtn("linee-qualificate")}</span>
      <span class="small">disponibile dopo l'import della mappa</span></div>${aiuto}</div>`;
  return `<div class="linee-qualificate"><div class="spread" style="margin-top:10px;gap:6px">
      <button class="riga-apri qualificate-apri" data-act="apri-qualificate" aria-expanded="${aperto}"><span class="grow"><span>Linee qualificate</span>
        <span class="small">${esc(testoMappa(m, q.mappa))}</span></span><b class="num">${num(q.linee.length)}</b>
        <span class="fr" aria-hidden="true">${aperto ? "▴" : "▾"}</span></button>${aiutoBtn("linee-qualificate")}</div>
    ${aiuto}
    ${aperto ? q.linee.length ? `<ul class="qualificate-l">${q.linee.map(l => `<li>${l.id
        ? `<button class="persona" data-act="apri-scheda" data-id="${esc(l.id)}"><span class="grow">${esc(l.nome)}</span><b class="num">${num(l.vp)} VP</b><b aria-hidden="true">›</b></button>`
        : `<span class="persona"><span class="grow">${esc(l.nome)}</span><b class="num">${num(l.vp)} VP</b></span>`}</li>`).join("")}</ul>`
      : `<p class="small" style="margin:4px 0 0">Nessuna linea frontale a 10.000 VP in questa mappa.</p>` : ""}</div>`;
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { lineeQualificate, versioneSemplice });
/* La lista unica di oggi: dalla Lista chi è in ritardo o ha la data oggi, poi i clienti da sentire. Chi ha la data nei
   prossimi giorni o è in corso senza data sta sotto, in una riga che si apre. La prima è «La prossima cosa». */
function vociOggi(){
  const d = daFare();
  /* i clienti messi in agenda per oggi (o rimasti indietro) entrano con il loro «per cosa»; gli altri da sentire come prima */
  const cliAgenda = clientiTutti().filter(p => !p.nascosta_io && inAgenda(p) && p.prossima_data <= oggi())
    .sort(perGiornoEOra).map(p => ({ k:"cliente", p, motivo:testoProssima(p, true), nota:notaDi(p) }));
  const gia = new Set(cliAgenda.map(x => x.p.id));
  return { oggi:d.ritardo.concat(d.oggi).map(p => ({ k:"lista", p })).concat(cliAgenda)
      .concat(clientiDaSentireOggi().filter(x => !gia.has(x.p.id)).map(x => ({ k:"cliente", p:x.p, motivo:x.motivo }))),
    presto:d.presto, corso:d.corso };
}
function motivoVoce(x){
  if(x.k === "cliente") return x.motivo;
  if(inAgenda(x.p)) return esc(testoProssima(x.p, true));   // la nota va sotto (notaDi)
  const p = x.p, ritardo = p.prossima_data < oggi();
  return `${ritardo ? `In ritardo ${prepGiorno(p.prossima_data, "dal")}` : esc(testoProssima(p, true))} · ${azioneDi(p)}`;
}
function rigaCliente(x){
  return `<li class="su-io"><button class="persona" data-act="apri-cliente" data-id="${esc(x.p.id)}">
      <span class="grow"><b>${esc(x.p.nome)}</b> <span class="pill mini tag tag-cliente">Cliente</span><br><span class="small${inAgenda(x.p) ? " agenda-testo" : ""}">${esc(x.motivo)}${vNotaAgenda(x.nota)}</span></span></button>
      <button class="x" data-act="togli-da-io" data-id="${esc(x.p.id)}" aria-label="Togli ${esc(x.p.nome)} dalla scheda Oggi">×</button></li>`;
}
function vOggiLista(){
  const v = vociOggi(), altri = v.presto.length + v.corso.length, aperto = !!st.dopoAperto, percorso = prossimaPercorso();
  if(!v.oggi.length && !altri && !percorso) return "";
  /* l'appuntamento in cima (o la riga grigia) esce dalle righe; con un appuntamento in cima il passo del percorso aspetta (lo si
     vede nella card del percorso, subito sopra); «La prossima cosa» non è mai un appuntamento con l'ora più tardi oggi */
  const ap = appuntamentoOggi(v.oggi), dalPercorso = ap.cima ? null : percorso, restano = v.oggi.filter(x => !ap.ids.has(x.p.id));
  const prima = ap.cima || dalPercorso ? null : restano.find(x => !ap.futuri.has(x.p.id)) || null, poi = restano.filter(x => x !== prima);
  const totale = v.oggi.length + (dalPercorso ? 1 : 0);
  const testa = ap.cima ? vAppuntamentoCima(ap.cima) : dalPercorso ? `<div class="spread"><span class="eyebrow pesca">La prossima cosa</span><span class="small">dal tuo percorso</span></div>
    <span class="prossima-titolo" role="heading" aria-level="3">${esc(dalPercorso.titolo)}</span>
    <p class="small" style="margin:0">${esc(dalPercorso.motivo)}</p>
    ${dalPercorso.act ? `<div class="prossima-azioni"><button class="btn primary" data-act="${dalPercorso.act}"${dalPercorso.dove ? ` data-dove="${dalPercorso.dove}"` : ""}>${esc(dalPercorso.btn)}</button></div>` : ""}`
    : prima ? `<div class="spread"><span class="eyebrow pesca">La prossima cosa</span>
      <span class="row" style="gap:6px;align-items:center"><span class="small">1 di ${totale} oggi</span>
      <button class="x" data-act="togli-da-io" data-id="${esc(prima.p.id)}" aria-label="Togli ${esc(prima.p.nome)} dalla scheda Oggi">×</button></span></div>
    <button class="prossima-titolo" data-act="${prima.k === "cliente" ? "apri-cliente" : "apri-persona"}" data-id="${esc(prima.p.id)}">${esc(prima.p.nome)}
      <span class="pill mini tag tag-${prima.k}">${prima.k === "cliente" ? "Cliente" : "Lista"}</span></button>
    <p class="small${inAgenda(prima.p) ? " agenda-testo" : ""}" style="margin:0">${prima.k === "cliente" ? esc(motivoVoce(prima)) : motivoVoce(prima)}</p>
    <div class="prossima-azioni">
      ${inAgenda(prima.p) ? `<button class="btn primary" data-act="agenda-fatto" data-id="${esc(prima.p.id)}">Fatto</button>`
        : `<button class="btn primary" data-act="prossima-fatto" data-k="${prima.k}" data-id="${esc(prima.p.id)}">${prima.k === "cliente" ? "Apri" : "Segna il passo"}</button>`}
      <button class="btn" data-act="agenda" data-id="${esc(prima.p.id)}" data-dopo="1">Più tardi</button></div>`
    : ap.dopo ? `<span class="eyebrow">Oggi</span>` : `<span class="eyebrow">Oggi</span><p class="small" style="margin:6px 0 0">Niente in programma per oggi.</p>`;
  /* in cima «La prossima cosa» (o l'appuntamento), in un blocco solo come era nei binari */
  const blocco = `<div class="prossima-cosa">${testa}</div>`;
  return `<div class="card oggi-lista">
    ${ap.dopo && !ap.cima && !dalPercorso && !prima ? blocco + vRigaDopo(ap.dopo) : conAppuntamenti(ap, blocco)}
    ${poi.length ? `<ul class="persone oggi-poi">${poi.map(x => x.k === "cliente" ? rigaCliente(x) : rigaPersona(x.p, true, "Lista")).join("")}</ul>` : ""}
    ${altri && percorsoAttivo() /* fuori dal percorso «Prossimi giorni e in corso» sta in «Il mio mese» (punto 2) */ ? `<button class="riga-apri" data-act="apri-dopo" aria-expanded="${aperto}"><span class="grow">Prossimi giorni e in corso · ${num(altri)}</span>
      <span class="fr" aria-hidden="true">${aperto ? "▴" : "▾"}</span></button>
    ${aperto ? [["Prossimi giorni", v.presto], ["In corso", v.corso]].filter(([, l]) => l.length).map(([t, l]) => `<p class="small da-fare-t">${t}</p>
      <ul class="persone">${l.map(p => rigaPersona(p, true)).join("")}</ul>`).join("") : ""}` : ""}
  </div>`;
}

/* ---- La serie (consegna 5): una settimana vale se sei attivo almeno 5 giorni su 7 (da lunedì a domenica).
   Un giorno è attivo se quel giorno hai segnato almeno una cosa: un contatto, un invito, un piano, un follow-up o un altro
   passo, un cliente o un suo ordine scritto da te, la formazione o la chiamata con lo sponsor. Solo dati: niente consigli. */
const SERIE_GIORNI = 5, SERIE_SETTIMANE = 52;
const ICONA_SERIE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-6 1-9.5z"></path></svg>`;
function giorniAttivi(){
  const g = new Set(), d = x => String(x || "").slice(0, 10);
  (st.attSerie || []).concat(st.att || []).forEach(a => { if(["contatto", "piano", "cliente"].includes(a.tipo)) g.add(d(a.data)); });
  (st.passi || []).forEach(x => { if(!x.importato && x.tipo !== "riapri") g.add(d(x.data)); });
  (st.ordini || []).forEach(o => { if(!o.numero_amway) g.add(d(o.data)); });
  /* 063: confermare una bozza conta come attività del giorno (senza VP) */
  (st.mieiOrdini || []).forEach(o => { if(o.stato === "confermato" && o.confermato_il) g.add(fmtGiorno.format(new Date(o.confermato_il))); });
  ((st.guida || {}).fatti || []).forEach(x => g.add(d(x.giorno)));
  return g;
}
function serie(){
  const g = giorniAttivi(), lun = settimana();
  const attiviIn = l => [0, 1, 2, 3, 4, 5, 6].filter(i => g.has(piuGiorni(l, i))).length;
  const valida = l => attiviIn(l) >= SERIE_GIORNI;
  /* le settimane già chiuse di fila fino a quella scorsa; quella in corso conta appena arriva a 5 giorni */
  let chiuse = 0;
  while(chiuse < SERIE_SETTIMANE && valida(piuGiorni(lun, -7 * (chiuse + 1)))) chiuse++;
  const ora = attiviIn(lun), fila = chiuse + (ora >= SERIE_GIORNI ? 1 : 0);
  let record = fila, run = 0, recordPrima = 0;
  for(let k = SERIE_SETTIMANE; k >= 1; k--){ if(valida(piuGiorni(lun, -7 * k))){ run++; record = Math.max(record, run); if(k > chiuse + 1) recordPrima = Math.max(recordPrima, run); } else run = 0; }
  /* le settimane della serie in corso, dalla più vecchia (per il traguardo a tutto schermo) */
  const settimane = [];
  for(let k = (ora >= SERIE_GIORNI ? 0 : 1); k <= chiuse; k++){ const l = piuGiorni(lun, -7 * k); settimane.unshift({ lun:l, giorni:attiviIn(l) }); }
  const giorni = [0, 1, 2, 3, 4, 5, 6].map(i => { const x = piuGiorni(lun, i);
    return { x, n:Number(x.slice(8)), d:"LMMGVSD"[i], nome:GIORNI_SETT[(i + 1) % 7], si:g.has(x), oggi:x === oggi(), dopo:x > oggi() }; });
  return { fila, record, recordPrima, ora, giorni, settimane };
}
function vSerie(){
  const s = serie(), mancano = Math.max(0, SERIE_GIORNI - s.ora);
  const titolo = s.fila ? `${s.fila === 1 ? "1 settimana" : `${s.fila} settimane`} di fila` : "La tua serie";
  return `<div class="card serie">
    <div class="spread"><span class="con-aiuto"><span class="serie-titolo">${ICONA_SERIE}${titolo}</span>${aiutoBtn("serie")}</span>
      ${s.record ? `<span class="small serie-record">record: ${num(s.record)}</span>` : ""}</div>
    ${aiutoTesto("serie", `Una settimana vale se sei attivo almeno 5 giorni su 7, da lunedì a domenica. Un giorno è attivo se quel giorno
      hai segnato almeno una cosa: un contatto, un invito, un piano, un follow-up o un altro passo, un cliente o un suo ordine,
      la formazione o la chiamata con lo sponsor. La serie conta le settimane valide una dopo l'altra; il record è la serie più
      lunga dell'ultimo anno.`)}
    <div class="serie-giorni" role="list" aria-label="I giorni di questa settimana">${s.giorni.map(x => `<span role="listitem" class="${x.si ? "si" : ""}${x.oggi ? " adesso" : ""}${x.dopo ? " dopo" : ""}"
      aria-label="${esc(x.nome)} ${x.n}: ${x.si ? "attivo" : x.dopo ? "deve ancora venire" : "non attivo"}"><b>${x.n}</b><small>${x.d}</small></span>`).join("")}</div>
    <p class="small" style="margin:0">Questa settimana: <b>${s.ora === 1 ? "1 giorno attivo" : `${num(s.ora)} giorni attivi`} su ${SERIE_GIORNI}</b>.
      ${mancano ? (s.fila ? `La serie continua se arrivi a ${SERIE_GIORNI} entro domenica.` : `Con ${SERIE_GIORNI} entro domenica inizia la serie.`) : "Settimana valida."}</p>
  </div>`;
}

/* Il promemoria dell'import (punto 4 di Stefano, 4 dicembre 2026): uno solo, e solo per l'admin. Se per il mese appena
   chiuso manca la mappa di chiusura (mappaChiusura: la mia mappa di quel mese scaricata dal 1° del mese dopo), in ambra
   «! Manca la mappa di chiusura di novembre: importala quando puoi». Nessuna data né scadenza; sparisce appena la mappa
   c'è (il suo import vale per tutto il gruppo). Gli altri partner non vedono nessun promemoria di import. */
function vPromemoriaChiusura(){
  if(!st.profilo.is_admin) return "";
  const m = mesePrecedente();
  if(mappaChiusura(m)) return "";
  return `<div class="card tight promemoria-chiusura" role="status"><div class="spread">
    <span><b class="segno" aria-hidden="true">!</b> Manca la mappa di chiusura di ${MESI[Number(m.slice(5, 7)) - 1]}: importala quando puoi</span>
    ${btnAmway("Importa da Amway", "small")}</div></div>`;
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { vPromemoriaChiusura });

/* I report mappe da importare per contare i mesi: chi ha dichiarato Argento o Oro dal mese della prima qualifica
   Argento (al massimo gli ultimi 12 mesi), chi ha dichiarato Platino o più da settembre (Performance Year).
   Fino al mese scorso: il mese in corso si importa come sempre. */
function mesiDaImportare(){
  const p = st.profilo, q = p.qualifica_iniziale, ora = meseDi(oggi());
  let da = null;
  if(conMeseArgento(q) && p.qualifica_iniziale_mese) da = [meseDi(p.qualifica_iniziale_mese), spostaMese(ora, -11)].sort()[1];
  else if(daPlatino(q)) da = `${Number(ora.slice(5)) >= 9 ? ora.slice(0, 4) : Number(ora.slice(0, 4)) - 1}-09`;
  if(!da) return [];
  const fatti = new Set(st.mesiReport.map(x => meseDi(x.mese)));
  const out = [];
  for(let m = da; m < ora; m = spostaMese(m, 1)) out.push({ mese:m, fatto:fatti.has(m) });
  return out;
}
/* 6 mesi da Argento (3 di fila): l'app riconosce Platino, la qualifica dichiarata diventa Platino e chiede la prossima */
async function riconosciPlatino(){
  const p = st.profilo;
  if(!p || !ordineDi("platino") || ordineDi(p.qualifica_iniziale) >= ordineDi("platino") || (percorso().raggiunta || {}).chiave !== "platino") return;
  try{
    st.profilo = await api.modificaPartenza({ p_qualifica:"platino", p_percentuale:null,
      p_qualifica_mese:p.qualifica_iniziale_mese || null, p_pagamenti:Number(p.pagamenti_iniziali) || 0 });
  }catch(e){ return; }
  const k = `growup-team.festa.${p.id}.tappa.${percorso().indice}`;
  if(!leggiLocale(k)){ salvaLocale(k, "1"); festeggia("grande", "Platino!", "6 mesi da Argento: il percorso è completo"); }
  if(!st.profilo.prossima_qualifica){ st.platinoNuovo = true; st.sheet = "prossima"; }
  render();
}
function vReportDaImportare(){
  const elenco = mesiDaImportare();
  if(!elenco.length || elenco.every(x => x.fatto)) return "";
  return `<div class="card report-da-importare">
    <span class="eyebrow">Report da importare</span>
    <p class="small" style="margin:6px 0 0">Per contare i tuoi mesi da Argento importa il report mappe di ogni mese
      (sul sito Amway scegli il mese, poi scarica il CSV come sempre).</p>
    <ul class="mesi-report">${elenco.map(x => `<li class="${x.fatto ? "ok" : ""}"><span class="mark">${x.fatto ? "✓" : "○"}</span>${esc(nomeMese(x.mese))}</li>`).join("")}</ul>
    ${btnAmway("Importa da Amway", "wide", "margin-top:10px")}
  </div>`;
}

function barra(nome, fatto, obj){
  obj = Number(obj) || 0;
  const pct = obj ? pctOk(Math.round(fatto / obj * 100)) : 0;
  return `<div class="obiettivo"><div class="spread"><span>${nome}</span>
    <span class="num">${num(fatto)} <span class="faint">/ ${num(obj)}</span></span></div>
    <div class="bar ${obj && fatto >= obj ? "fatto" : ""}" role="progressbar" aria-label="${nome}" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div></div>`;
}

/* VP del mese (063): solo dalla mappa Amway; sotto, la data della mappa (o «nessuna mappa di …») */
function barraVp(m){
  const v = vpMese(m), obj = Number(st.goalMese.obiettivo_vp) || 0;
  if(v == null) return `<div class="obiettivo"><div class="spread"><span>VP personali</span>
    <span class="num">— <span class="faint">/ ${num(obj)}</span></span></div>
    <div class="bar" role="progressbar" aria-label="VP personali" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100"><i style="width:0%"></i></div></div>`;
  return barra("VP personali", v, obj);
}
function rigaVp(m){
  return `<p class="small con-aiuto" style="margin:4px 0 0"><span class="vp-report">${esc(testoMappa(m).replace(/^./, c => c.toUpperCase()))}</span>${aiutoBtn("vp-mese")}</p>
    ${aiutoVp("vp-mese")}`;
}

/* Storico (063): i mesi dalle mappe Amway, dal più recente; un mese senza mappa: «nessuna mappa di …» */
function vStorico(){
  const ora = meseDi(oggi()), n = numeriMese(ora);
  const righe = st.storico.map(r => ({ mese:meseDi(r.mese), mappa:r.mappa, personali:r.vp_personali, gruppo:r.vp_gruppo,
    attive:r.linee_attive, pct:r.percentuale, qual:testoQualifica(r.qualifica, r.mappa && r.mappa.percentuale), aperto:false }))
    .concat([{ mese:ora, mappa:n.mappa, personali:n.personali, gruppo:n.gruppo, attive:n.attive, pct:n.percentuale,
      qual:testoQualifica(qualificaDa(n), n.mappa && n.mappa.percentuale), aperto:true }]);
  /* la qualifica del mese viene dalla sua mappa (regola F, 086); ma se nell'anno fiscale, fino a quel mese, è già raggiunta una
     qualifica annuale (Oro con 3 mesi da Argento, Platino con 6, …), vale quella (13 dicembre 2026, Stefano: la percentuale si vede già) */
  for(const r of righe){ const a = r.mappa && qualificaPY(r.mese); if(a) r.qual = nomeQualifica(a); }
  righe.sort((a, b) => a.mese < b.mese ? 1 : -1);
  return `<h2>Il mio storico</h2>
    <p class="small">I numeri di ogni mese sono quelli della mappa Amway importata (anche da chi ti segue).</p>
    <ul class="storico">${righe.map(r => `<li>
      <div class="spread"><b>${nomeMese(r.mese).replace(/^./, c => c.toUpperCase())}</b>
        <span class="pill ${r.aperto ? "g" : ""}">${r.aperto ? "in corso" : "chiuso"}</span></div>
      ${r.mappa ? `<div class="dati">
        <span>VP personali <b class="num">${num(r.personali)}</b></span>
        <span>VP di gruppo <b class="num">${num(r.gruppo)}</b></span>
        <span>Linee attive <b class="num">${r.attive}</b></span>
        <span>Percentuale <b class="num">${r.pct ? r.pct + "%" : "–"}</b></span>
      </div>
      <p class="small" style="margin:4px 0 0">${esc(testoMappa(r.mese, r.mappa).replace(/^./, c => c.toUpperCase()))}${r.qual ? ` · Qualifica: <b>${esc(r.qual)}</b>` : ""}</p>`
      : `<p class="small muted" style="margin:4px 0 0">${esc(testoMappa(r.mese, null).replace(/^./, c => c.toUpperCase()))}</p>`}</li>`).join("")}</ul>
    <button class="btn wide ghost" style="margin-top:12px" data-act="chiudi">Chiudi</button>`;
}

/* ---- Storico del gruppo: i mesi chiusi; toccando un mese, il dettaglio per persona ---- */
function meseAvanti(m, n){ const [y, mm] = m.split("-").map(Number), d = new Date(Date.UTC(y, mm - 1 + n, 1)); return d.toISOString().slice(0, 7); }
function vStoricoGruppo(){
  if(!figli(st.profilo.id).length) return "";
  const righe = st.storico.map(r => ({ mese:meseDi(r.mese), mappa:r.mappa, gruppo:r.vp_gruppo, attive:r.linee_attive, pct:r.percentuale }))
    .sort((a, b) => a.mese < b.mese ? 1 : -1).slice(0, 12);
  return `<div class="card">
    <span class="con-aiuto"><span class="eyebrow">Storico del gruppo</span>${righe.length ? aiutoBtn("storico-gruppo") : ""}</span>
    ${aiutoTesto("storico-gruppo", `Ogni riga è un mese passato con i totali del tuo gruppo dalla mappa Amway di quel mese.
      Tocca un mese per vedere i numeri di ogni persona.`)}
    ${righe.length ? `<table class="confronto mesi">
      <thead><tr><th></th><th>VP di gruppo</th><th>Linee</th><th>%</th></tr></thead>
      <tbody>${righe.map(r => `<tr data-act="mese-gruppo" data-mese="${r.mese}"><td><button class="btn link" data-act="mese-gruppo" data-mese="${r.mese}">${nomeMese(r.mese).replace(/^./, c => c.toUpperCase())}</button></td>
        ${r.mappa ? `<td class="num">${num(r.gruppo)}</td><td class="num">${r.attive}</td><td class="num">${r.pct ? r.pct + "%" : "–"}</td>`
          : `<td colspan="3" class="small muted">${esc(testoMappa(r.mese, null))}</td>`}</tr>`).join("")}</tbody>
    </table>`
    : `<p class="muted" style="margin:8px 0 0">Ancora nessuna mappa di un mese passato.</p>`}
  </div>`;
}
/* la qualifica di una persona in un mese dello storico del gruppo: quella annuale raggiunta nell'anno fiscale fino a quel mese
   (Oro, Platino…, qualificaPY), altrimenti quella del mese dalla mappa (086: «Argento 21%» / «21%», …) */
function qualificaNelMese(r, mese){
  const a = r.vp_gruppo != null && qualificaPY(mese, r.partner_id);
  return a ? nomeQualifica(a) : testoQualifica(r.qualifica, r.percentuale);
}
function vMeseGruppo(){
  const g = st.meseGruppo;
  if(!g) return "";
  const titolo = `<h2>${nomeMese(g.mese).replace(/^./, c => c.toUpperCase())}</h2>`;
  const chiudi = `<button class="btn wide ghost" style="margin-top:12px" data-act="chiudi">Chiudi</button>`;
  if(g.errore) return `${titolo}<p class="errore">${esc(g.errore)}</p>${chiudi}`;
  if(!g.righe) return `${titolo}<p class="muted">Carico i numeri…</p>${chiudi}`;
  const prima = new Map((g.prima || []).map(r => [r.partner_id, r]));
  const persone = g.righe.filter(r => r.partner_id !== st.profilo.id && nomeDi(r.partner_id))
    .sort((a, b) => Number(b.vp_gruppo) - Number(a.vp_gruppo) || nomeDi(a.partner_id).localeCompare(nomeDi(b.partner_id)));
  /* 063: senza la mappa di quel mese, nessun numero (—) */
  const freccia = (v, rif) => v == null ? `<b class="num">—</b>` : rif != null && Number(v) < Number(rif) ? `<b class="num sotto">▼ ${num(v)}</b>` : `<b class="num">${num(v)}</b>`;
  return `${titolo}
    <p class="small">Ogni persona del gruppo in ${nomeMese(g.mese)}. ▼ in rosso: sotto il mese prima.</p>
    ${persone.length ? `<ul class="storico">${persone.map(r => { const p = prima.get(r.partner_id) || {}; return `<li>
      <div class="spread"><b>${esc(nomeDi(r.partner_id))}</b>${r.percentuale ? `<span class="pill">${r.percentuale}%</span>` : ""}</div>
      <div class="dati">
        <span>VP personali ${freccia(r.vp_personali, p.vp_personali)}</span>
        <span>VP di gruppo ${freccia(r.vp_gruppo, p.vp_gruppo)}</span>
        <span>Linee attive ${freccia(r.linee_attive, p.linee_attive)}</span>
        <span>${MESI[Number(meseAvanti(g.mese, -1).slice(5)) - 1].replace(/^./, c => c.toUpperCase())} <b class="num faint">${p.vp_gruppo != null ? num(p.vp_gruppo) + " VP" : "–"}</b></span>
      </div>
      ${qualificaNelMese(r, g.mese) ? `<p class="small" style="margin:4px 0 0">Qualifica: <b>${esc(qualificaNelMese(r, g.mese))}</b></p>` : ""}</li>`; }).join("")}</ul>`
      : `<p class="muted">Nessuno nel gruppo quel mese.</p>`}
    ${chiudi}`;
}

const ETICHETTE = { contatto:"Contatto", piano:"Piano mostrato", ordine:"Ordine", cliente:"Nuovo cliente", rettifica:"Totale del mese aggiornato" };
function vpFirmati(v){ return (v > 0 ? "+" : "") + num(v); }
/* l'attività contata da un passo della lista: il nome della persona (solo nella mia pagina Io) */
function nomeDiAttivita(a){
  const s = (st.passi || []).find(x => x.attivita_id && x.attivita_id === a.id), p = s && (st.persone || []).find(x => x.id === s.persona_id);
  return p ? p.nome : "";
}
/* Diario di oggi: chiuso di base, si apre toccandolo (resta aperto finché non lo richiudi) */
function vOggi(){
  const l = st.att.filter(a => a.data === oggi()).slice().reverse(), aperto = !!st.diarioAperto;
  return `<div class="card diario">
    <button class="riga-apri prima" data-act="apri-diario" aria-expanded="${aperto}"><span class="grow"><span class="eyebrow">Diario di oggi · ${l.length}</span>
      <span class="small">${dataIt(oggi())}</span></span><span class="fr" aria-hidden="true">${aperto ? "▴" : "▾"}</span></button>
    ${!aperto ? "" : l.length ? `<ul class="oggi">${l.map(a => `<li>
      <span class="grow">${ETICHETTE[a.tipo]}${nomeDiAttivita(a) ? `: <b>${esc(nomeDiAttivita(a))}</b>` : ""}${a.tipo === "ordine" ? ` · <b>${num(a.vp)} VP</b>` : a.tipo === "rettifica" ? ` · <b>${vpFirmati(a.vp)} VP</b>` : a.quantita > 1 ? ` × ${a.quantita}` : ""}</span>
      <span class="small">${a.inserito_il ? fmtOra.format(new Date(a.inserito_il)) : ""}</span>
      ${String(a.id).startsWith("tmp") ? "" : `<button class="x" data-act="elimina" data-id="${esc(a.id)}" aria-label="Elimina">×</button>`}</li>`).join("")}</ul>`
      : `<p class="muted" style="margin:8px 0 0">Ancora niente oggi. Un contatto, un piano, un ordine: si registra con un tocco qui sotto.</p>`}
  </div>`;
}

/* ---- La mia struttura: l'albero del mio gruppo ---- */
function figli(id){ return st.struttura.filter(p => p.sponsor_id === id); }
/* [{ p, livello }] in ordine di albero, me escluso */
function alberoSotto(id, livello, out){
  out = out || [];
  for(const p of figli(id)){ out.push({ p, livello }); alberoSotto(p.id, livello + 1, out); }
  return out;
}
/* attivo / rallenta / fermo: giorni dall'ultimo aggiornamento fatto dal partner stesso (7 e 14) */
function statoDi(p){
  if(p.stato === "gestito") return { txt:"senza app", cl:"" };
  const g = giorniTra(String(p.ultimo_aggiornamento || p.creato_il || oggi()).slice(0, 10), oggi());
  return g <= 7 ? { txt:"attivo", cl:"v", g } : g <= 14 ? { txt:"rallenta", cl:"g", g } : { txt:"fermo", cl:"r", g };
}
/* Grafica 6: accanto al nome un pallino, verde se usa l'app e grigio se no (al posto della scritta «senza app»);
   «attivo / rallenta / fermo» solo per chi usa l'app */
function pallinoApp(p){ const no = p.stato === "gestito";
  return `<i class="pallino-app${no ? " no" : ""}" role="img" aria-label="${no ? "senza app" : "usa l'app"}" title="${no ? "Senza app" : "Usa l'app"}"></i>`; }
function pillStato(p){ if(p.stato === "gestito") return ""; const sp = statoDi(p); return `<span class="pill ${sp.cl}">${sp.txt}</span>`; }
/* i colori dei livelli, per il «?» */
const COLORI_LIVELLI = ["blu", "viola", "petrolio", "rosa", "nocciola"];
/* Dove sta una persona nella mia struttura: livello del report, sponsor e quante persone ha sotto */
function posizioni(){
  const m = new Map(), perId = new Map(st.struttura.map(p => [p.id, p]));
  for(const { p, livello } of alberoSotto(st.profilo.id, 0))
    m.set(p.id, { livello:livello + 2, sponsor:p.sponsor_id === st.profilo.id ? "te" : nomeDi(p.sponsor_id), sotto:0 });
  for(const id of m.keys()){
    let s = (perId.get(id) || {}).sponsor_id;
    for(let n = 0; s && m.has(s) && n < 200; n++){ m.get(s).sotto++; s = (perId.get(s) || {}).sponsor_id; }
  }
  return m;
}
function testoPosizione(x){
  return x ? `Livello ${x.livello} · sotto ${esc(x.sponsor)}${x.sotto ? ` · ${plur(x.sotto, "persona sotto", "persone sotto")}` : ""}` : "";
}
/* Chi usa l'app nel mio gruppo ma non è ancora nella mappa Amway: solo il nome, nessun dato.
   Lo può togliere solo il suo sponsor diretto (o un admin). */
function vInAttesa(){
  const l = st.inAttesa || [];
  if(!l.length) return "";
  return `<div class="card in-attesa">
    <span class="con-aiuto"><span class="eyebrow">In attesa della mappa · ${l.length}</span>${aiutoBtn("in-attesa")}</span>
    ${aiutoTesto("in-attesa", `Persone entrate nell'app con un link ma che non sono ancora nel report Amway che hai importato. Finché non ci
      sono, i loro numeri restano solo nella loro app e non contano nel tuo gruppo. Entrano al loro posto con il primo import
      che le contiene.`)}
    <ul class="oggi">${l.map(x => `<li><span class="grow"><b>${esc(x.nome)}</b><br>
      <span class="small">${x.mio ? "invitata da te" : `sponsor indicato: ${esc(x.sponsor_nome || "–")}`}</span></span>
      ${x.mio || st.profilo.is_admin ? `<button class="btn small" data-act="togli-attesa" data-id="${esc(x.id)}">Togli</button>` : ""}</li>`).join("")}</ul>
  </div>`;
}
/* io in attesa: avviso in Io */
function vAttesaIo(){
  const p = st.profilo;
  if(!p || p.is_admin || p.confermato_il) return "";
  return `<div class="card tight avviso-attesa">
    <span class="eyebrow">In attesa della mappa</span>
    <p class="small" style="margin:6px 0 0">Non sei ancora in un report mappe importato. Puoi usare l'app (obiettivi, lista, clienti,
      ordini), ma i tuoi dati restano solo tuoi finché la mappa Amway non ti mostra: al primo import della tua upline entri nella struttura.</p>
  </div>`;
}
/* I filtri del Gruppo: si importa tutta la mappa e qui si sceglie chi vedere. «Tutti» è l'albero; gli altri un elenco
   (con livello e sponsor) delle persone che corrispondono, me escluso. Le persone nascoste restano fuori anche dai filtri. */
const FILTRI_GRUPPO = [
  { id:"tutti", nome:"Tutti" },
  { id:"con-vp", nome:"Con VP", ok:(p, r) => Number(r.vp_personali) > 0 },
  { id:"senza-vp", nome:"Senza VP", ok:(p, r) => !(Number(r.vp_personali) > 0) },
  { id:"oltre-200", nome:"Oltre 200 VP", ok:(p, r) => Number(r.vp_personali) > 200 },
  { id:"nuovi", nome:"Nuovi", ok:p => !!nuovoDa(p.id) },
  { id:"app", nome:"Usano l'app", ok:p => p.stato !== "gestito" },
  { id:"senza-app", nome:"Senza app", ok:p => p.stato === "gestito" },
  { id:"percentuale", nome:"Percentuale", ok:(p, r) => Number(r.percentuale) > 0 }
];
function vStruttura(){
  /* Come nei report Amway: in cima chi usa l'app (livello 1), poi i suoi frontali (2), i loro (3) e così via;
     il gruppo di una persona si può richiudere. Tutte le righe sono nella pagina: quelle dei gruppi richiusi
     sono solo nascoste, così la ricerca le trova. */
  const io = st.profilo.id;
  const tutte = alberoSotto(io, 0), sopra = [io];
  for(const r of tutte){ sopra.length = r.livello + 1; r.path = sopra.slice(); sopra.push(r.p.id); }
  /* una persona nascosta sparisce da sola (solo per me): chi sta sotto di lei resta, sotto il primo sponsor
     visibile. Il numero resta il livello vero del report; il rientro e il percorso seguono le righe visibili. */
  const nascoste = [...st.nascosti].filter(id => nomeDi(id)).length;
  /* "Mostra anche le nascoste": l'albero completo come nel report, le nascoste in grigio al loro posto */
  const completa = st.conNascoste && nascoste;
  const righe = completa ? tutte : tutte.filter(r => !st.nascosti.has(r.p.id));
  if(!completa) for(const r of righe) r.path = r.path.filter(id => !st.nascosti.has(id));
  const rIo = rigaDi(st.riep, io) || {}, chiusoIo = st.chiusi.has(io);
  const filtro = !completa && FILTRI_GRUPPO.find(f => f.id === st.filtroGruppo && f.ok) || null;
  const conta = f => righe.filter(({ p }) => f.ok(p, rigaDi(st.riep, p.id) || {})).length;
  const rigaIo = `<li class="liv io" style="--rientro:0px" data-id="${esc(io)}" data-path="" data-nome="${esc(senzaAccenti(st.profilo.nome))}">
      <span class="livello l0" title="Livello 1">1</span>
      <div class="nome"><span>${esc(st.profilo.nome)}</span>
        <span class="small">${numeriRiga(rIo)}</span></div>
      <button class="piega" data-act="piega" data-id="${esc(io)}" data-quanti="${righe.length}" aria-expanded="${!chiusoIo}"
        aria-label="${chiusoIo ? "Mostra" : "Nascondi"} il tuo gruppo">${chiusoIo ? "▸" : "▾"} ${righe.length}</button></li>`;
  /* «Contrai tutto» / «Espandi tutto» (26 novembre 2026, scelta di Stefano): un solo pulsante accanto al titolo, sui rami
     chiusi di sempre (st.chiusi). Contratto = restano solo le linee frontali (io aperto, ogni frontale con un gruppo chiuso). */
  const frontaliConGruppo = righe.filter(r => !r.path.slice(1).length && righe.some(x => x.path.includes(r.p.id))).map(r => r.p.id);
  const contratto = frontaliConGruppo.length > 0 && !chiusoIo && frontaliConGruppo.every(id => st.chiusi.has(id));
  const btnTutto = frontaliConGruppo.length && !filtro ? `<button class="btn small ghost tutto-struttura" data-act="struttura-tutto"
      data-ids="${esc(frontaliConGruppo.join(" "))}" aria-pressed="${contratto}">${contratto ? "Espandi tutto" : "Contrai tutto"}</button>` : "";
  /* 072: con le fotografie dei mesi chiusi, accanto al titolo il mese e «Contrai tutto» scende accanto a «Importa da Amway» */
  const sceltaMese = vSceltaMese();
  return `<div class="card">
    <div class="spread titolo-struttura"><span class="con-aiuto"><span class="eyebrow">La mia struttura</span>${tutte.length ? aiutoBtn("struttura") : ""}</span>
      ${sceltaMese || btnTutto}</div>
    <div class="importa-struttura${sceltaMese ? " spread" : ""}">${btnAmway("Importa da Amway", "small")}${sceltaMese ? btnTutto : ""}</div>
    ${tutte.length ? aiutoTesto("struttura", `Il tuo gruppo come nel report Amway. Il numero a sinistra è il livello: 1 sei tu, 2 chi hai sponsorizzato tu,
      3 chi hanno sponsorizzato loro, e così via. Ogni livello ha il suo colore:
      <span class="legenda-livelli"><span><span class="livello l0">1</span>tu</span>${COLORI_LIVELLI.map((c, i) =>
        `<span><span class="livello l${i + 1}">${i + 2}</span>${c}</span>`).join("")}</span>
      dopo il nocciola si riparte dal blu. Il pallino accanto al nome: <span class="legenda-app"><i class="pallino-app"></i>usa l'app</span>
      <span class="legenda-app"><i class="pallino-app no"></i>senza app</span>. Per chi usa l'app, «attivo», «rallenta» e «fermo» dicono
      quando ha aggiornato i suoi numeri: entro 7 giorni, entro 14, oltre. ▾ chiude o apre il gruppo di una persona; tocca un nome
      per aprire la sua scheda. «Contrai tutto» lascia solo le tue linee frontali, con i loro gruppi chiusi; «Espandi tutto» riapre
      tutto il gruppo.${completa ? " In grigio le persone nascoste, al loro posto: Mostra o Nascondi su ogni riga." : ""}`) : ""}
    ${righe.length > 1 ? `<input type="search" id="cerca-struttura" class="cerca" placeholder="Cerca un nome nel tuo gruppo…"
        autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Cerca un nome nel tuo gruppo" value="${esc(st.cerca || "")}">
      <p class="small" id="cerca-esito" aria-live="polite" style="margin:6px 0 0"></p>` : ""}
    ${righe.length && !completa ? `<div class="row filtri scelte-rapide filtri-gruppo" style="gap:6px;margin-top:8px">${FILTRI_GRUPPO.map(f => {
      const on = (filtro ? filtro.id : "tutti") === f.id;
      return `<button class="btn small${on ? " on" : ""}" data-act="filtro-gruppo" data-filtro="${f.id}" aria-pressed="${on}">${f.nome}${f.ok ? ` · ${conta(f)}` : ""}</button>`; }).join("")}</div>` : ""}
    ${tutte.length && filtro ? vElencoFiltrato(righe, filtro) : ""}
    ${tutte.length && !filtro ? `<ul class="albero struttura">${rigaIo}${righe.map(({ p, livello, path }) => {
      const r = rigaDi(st.riep, p.id) || {};
      const quanti = righe.filter(x => x.path.includes(p.id)).length, chiuso = st.chiusi.has(p.id);
      const piegato = path.some(id => st.chiusi.has(id)), nascosta = st.nascosti.has(p.id);
      return `<li class="liv${piegato ? " piegato" : ""}${nascosta ? " nascosta" : ""}" style="--rientro:${Math.min(path.length, 4) * 10}px"
        data-id="${esc(p.id)}" data-path="${esc(path.join(" "))}" data-nome="${esc(senzaAccenti(p.nome))}">
      <span class="livello l${livello % 5 + 1}" title="Livello ${livello + 2}">${livello + 2}</span>
      <div class="nome"><button class="nome-apri" data-act="apri-scheda" data-id="${esc(p.id)}">
        <span>${esc(p.nome)}${pallinoApp(p)}</span>
        <span class="small">${numeriRiga(r)}</span>
      </button></div>
      ${quanti ? `<button class="piega" data-act="piega" data-id="${esc(p.id)}" data-quanti="${quanti}" aria-expanded="${!chiuso}"
        aria-label="${chiuso ? "Mostra" : "Nascondi"} il gruppo di ${esc(p.nome)}">${chiuso ? "▸" : "▾"} ${quanti}</button>` : ""}
      ${p.fuori_report_dal ? `<span class="pill g" title="Non più nel report Amway">fuori</span>` : ""}
      ${etichettaNuovo(p.id)}
      ${etichetteAccesso(p)}
      ${completa ? (nascosta ? `<button class="btn small" data-act="mostra" data-id="${esc(p.id)}">Mostra</button>`
        : `<button class="btn small ghost" data-act="nascondi-qui" data-id="${esc(p.id)}">Nascondi</button>`)
        : pillStato(p)}</li>`; }).join("")}</ul>
      <p class="small" style="margin:6px 0 0">${nascoste ? plur(nascoste, "persona nascosta", "persone nascoste") : "Nessuna persona nascosta"}
        <button class="btn link small" data-act="nascoste" style="min-height:0;padding:0 4px">${nascoste ? "Rivedi" : "Scegli chi nascondere"}</button></p>
      ${nascoste ? `<button class="btn small ghost${completa ? " on" : ""}" data-act="con-nascoste" aria-pressed="${!!completa}" style="margin-top:8px">
        ${completa ? "Torna alla mia struttura" : "Mostra anche le nascoste"}</button>` : ""}`
      : tutte.length ? "" : `<p class="muted" style="margin:8px 0 0">Ancora nessuno nel tuo gruppo. Invita chi vuole usare l'app con il link qui sotto,
          oppure importa il report Amway per vedere anche chi non la usa.</p>`}
  </div>`;
}
/* Dove sta una persona, per la ricerca: «Linea di <frontale> › … › <sponsor> (sponsor)». Il percorso intero (tutti gli
   sponsor tra il frontale e lo sponsor diretto) si apre toccando «…». Conta la struttura vera, anche con le nascoste. */
function percorsoHtml(p){
  const catena = [];   // dallo sponsor diretto in su, fino al mio frontale (me escluso)
  for(let s = st.struttura.find(x => x.id === p.sponsor_id), n = 0; s && s.id !== st.profilo.id && n < 200; s = st.struttura.find(x => x.id === s.sponsor_id), n++)
    catena.push(s.nome);
  if(!catena.length) return `<span class="small percorso">Tuo frontale</span>`;
  catena.reverse();
  const frontale = esc(catena[0]), sponsor = esc(catena[catena.length - 1]), mezzo = catena.slice(1, -1).map(esc);
  if(catena.length === 1) return `<span class="small percorso">Linea di ${frontale} (sponsor)</span>`;
  if(!mezzo.length) return `<span class="small percorso">Linea di ${frontale} › ${sponsor} (sponsor)</span>`;
  return `<span class="small percorso">Linea di ${frontale} › <button class="puntini" data-act="percorso-intero" aria-label="Mostra tutto il percorso">…</button><span class="intero">${mezzo.join(" › ")}</span> › ${sponsor} (sponsor)<button class="chiudi-percorso" data-act="percorso-corto" aria-label="Richiudi il percorso">Chiudi ▴</button></span>`;
}

/* ---- Consegna 8: lo sponsor e i suoi nuovi. «I tuoi nuovi in partenza» (solo chi ho invitato io e usa l'app, finché
   non ha finito): i nuovi con la fase del percorso, gli avviati con «Per iniziare». La × li toglie solo da qui; tornano
   se vanno avanti di fase. Nella struttura «Nuovo · restano N gg» (i giorni per il primo ordine, «!» e ambra a 7 o meno) o «ordine ✓». Solo numeri. ---- */
/* un nuovo nella struttura: dentro i 30 giorni del primo ordine, con la regola unica (esitoPrimoOrdine, 073) e la data di
   iscrizione della mappa (079): i giorni che restano (0 = l'ultimo giorno) e se il primo ordine è fatto */
function nuovoDa(id){
  const e = esitoPrimoOrdine(id);
  /* 083: iscrizione pagata: «Nuovo» finché non c'è il primo ordine nella mappa (niente giorni); con l'ordine, come oggi,
     solo nei 30 giorni dall'iscrizione */
  if(e.pagata && (!e.ordine || e.finestra)) return { pagata:true, ordine:!!e.ordine, sotto:false, vp:e.ordine ? e.ordine.vp : 0, restano:null };
  if(!e.stato || !e.finestra) return null;
  const x = (st.partenze || []).find(y => y.id === id), r = rigaDi(st.riep, id) || {};
  /* il primo ordine salvato (regola unica), anche del mese prima; «sotto i 50» senza la ✓ (scelta di Stefano) */
  const vp = e.ordine ? e.ordine.vp : x ? Number(x.vp_dal_ingresso) || 0 : Number(r.vp_personali) || 0;
  return { restano:e.restano, ordine:vp > 0, sotto:vp > 0 && (e.ordine ? e.stato !== "promozione" : vp < e.min), vp };
}
const PRIMO_ORDINE_VP = 50;
/* l'etichetta del Gruppo (punto 5 di Stefano, 10 dicembre 2026): «Nuovo · restano N gg»; a 7 giorni o meno «!» davanti e in
   ambra («! Nuovo · resta 1 giorno», «! Nuovo · ultimo giorno»); «Nuovo · ordine ✓» in verde; «Nuovo · sotto i 50» neutra. Niente
   pesca (resta solo per la selezione e l'azione principale): ogni stato si capisce anche senza colori. Sempre su una riga. */
function etichettaNuovo(id){
  const n = nuovoDa(id);
  if(!n) return "";
  /* 083: iscrizione pagata, neutra: niente giorni, niente ambra né «!», niente ✓ verde */
  if(n.pagata) return `<span class="pill nuovo">Nuovo · ${n.ordine ? "ordine fatto" : "iscrizione pagata"}</span>`;
  if(n.sotto) return `<span class="pill nuovo">Nuovo · sotto i ${num(regolaPrimoOrdine().min)}</span>`;
  if(n.ordine) return `<span class="pill nuovo v">Nuovo · ordine ✓</span>`;
  const r = n.restano, presto = r <= 7;
  const t = r === 0 ? "ultimo giorno" : r === 1 ? "resta 1 giorno" : `restano ${r} gg`;
  return `<span class="pill nuovo${presto ? " g" : ""}">${presto ? `<span aria-hidden="true">! </span>` : ""}Nuovo · ${t}</span>`;
}
/* le fasi di una partenza vista dallo sponsor: dai soli numeri */
function partenzaDi(x){
  /* 079: nuovo = ha scelto «Inizio» all'ingresso (inizia_nuovo, come percorsoAttivo); la data solo dalla mappa */
  const nuovo = !!x.inizia_nuovo;
  if(nuovo){
    if(x.partenza_completata_il) return null;
    const nomi = Number(x.nomi_lista) || 0, e = esitoPrimoOrdine(x.id), vp = e.ordine ? e.ordine.vp : Number(x.vp_dal_ingresso) || 0;
    const restano = e.restano;   // null senza la data della mappa
    const attesa = !(vp > 0) && st.ordiniAttesa.has(x.id);   // 064: confermato, la mappa non lo mostra ancora
    /* il primo ordine con la regola unica (punto 6): lo sponsor vede lo stesso stato del nuovo */
    const ord = { sotto:e.stato === "sotto", tardi:vp > 0 && e.stato === "non_fatto", min:e.min };
    const fasi = [
      { nome:"Il suo perché", fatto:!!x.ha_perche, sotto:x.ha_perche ? "obiettivo scritto" : "obiettivo da scrivere" },
      { nome:"Partenza con te", fatto:!!x.incontro_sponsor && nomi >= NOMI_PARTENZA,
        sotto:`${!x.incontro_sponsor ? "Incontro: data da fissare" : giornoFatto(x.incontro_sponsor) ? `Incontro fatto ${dataIt(String(x.incontro_sponsor).slice(0, 10))}`
          : `Incontro fissato per ${riassuntoAgenda(String(x.incontro_sponsor).slice(0, 10))}`} · Lista ${num(Math.min(nomi, NOMI_PARTENZA))} / ${NOMI_PARTENZA}` },
      { nome:"Il primo ordine", fatto:vp > 0, attesa, pagata:!!e.pagata,
        sotto:vp > 0 ? `fatto · ${num(vp)} VP${notaPrimoOrdine(ord) ? `, ${notaPrimoOrdine(ord)}` : ""}`
          : attesa ? "Ordine confermato · in attesa della mappa" : e.pagata ? TESTO_PAGATA : restano == null ? `0 / ${num(e.min)} VP · i 30 giorni partono dalla data della mappa`
          : restano >= 0 ? `0 / ${num(e.min)} VP · restano ${restano} giorni` : "non fatto nei 30 giorni" },
      { nome:"I due binari", fatto:Number(x.piani) > 0 && Number(x.clienti) > 0,
        sotto:`${Number(x.piani) > 0 ? "primo piano fatto" : "primo piano"} · ${Number(x.clienti) > 0 ? "primo cliente fatto" : "primo cliente"}` },
      { nome:"Partenza completata", fatto:false, sotto:"poi il Seguimi" }];
    /* 074: se la mappa l'ha messo in un'altra linea, il primo ordine lo segue la sua upline: qui non compare */
    if(x.altra_linea) fasi.splice(2, 1);
    const qui = faseInCorso(fasi);
    const manca = fasi.slice(0, -1).filter(f => !f.fatto && !f.attesa);
    return { tipo:"nuovo", fase:qui + 1, tot:fasi.length, fasi, qui, attesa,
      manca:!manca.length && attesa ? SOLO_MAPPA : manca.length ? `Manca: ${manca[0].pagata ? "primo ordine" : manca[0].nome === "Partenza con te" ? (x.incontro_sponsor ? "" : "la data del vostro primo incontro · ") + `Lista ${num(Math.min(nomi, NOMI_PARTENZA))} / ${NOMI_PARTENZA}`
        : manca[0].nome === "I due binari" ? fasi.find(f => f.nome === "I due binari").sotto : manca[0].sotto}` : "" };
  }
  /* avviato: «Per iniziare» (il perché e la mappa se ha un gruppo; il punto con l'upline non c'è più) */
  const fasi = [{ nome:"Il suo perché", fatto:!!x.ha_perche, sotto:"" }];
  if(x.ha_gruppo) fasi.push({ nome:"Importa la sua mappa", fatto:!!x.mappa_importata, sotto:"" });
  const fatti = fasi.filter(f => f.fatto).length;
  if(fatti === fasi.length) return null;
  return { tipo:"avviato", fase:fatti, tot:fasi.length, fasi, qui:fasi.findIndex(f => !f.fatto),
    manca:`Manca: ${fasi.filter(f => !f.fatto).map(f => f.nome.toLowerCase()).join(" · ")}` };
}
/* ---- «I miei nuovi» (10 dicembre 2026, scelta di Stefano, 082) ----
   Chi inizia l'attività si segue nel Gruppo, non nella Lista. Entrano da soli chi ho sponsorizzato (la mappa lo mostra nella
   mia prima linea, iscritto da al massimo NUOVO_GIORNI giorni) e chi ho invitato con «Inizio»; più in profondità si aggiunge
   dalla scheda (Azioni → «Seguilo come nuovo»). Restano finché non tocco × («Non lo seguo più»): niente scadenze. I passi
   sono quelli di sempre (partenzaDi); per chi non usa ancora l'app li segno io (partenzaManuale), il primo ordine arriva
   solo dalla mappa. Le righe sono solo mie (RLS). Senza la 082 la card resta quella di prima («I tuoi nuovi in partenza»). */
const NUOVO_GIORNI = 30;
async function caricaSeguiti(){
  try{ st.seguiti = new Map((await api.nuoviSeguiti() || []).map(r => [r.partner_id, r])); st.seguitiOk = true; }
  catch(e){ st.seguiti = new Map(); st.seguitiOk = false; return; }
  for(const id of candidatiNuovi()) if(!st.seguiti.has(id)){
    try{ await api.seguiNuovo(id); st.seguiti.set(id, { partner_id:id, dal:new Date().toISOString(), tolto_il:null }); }catch(e){}
  }
  /* chi seguo e usa l'app (anche se non l'ho invitato io): le sue fasi, come nella scheda */
  for(const [id, r] of st.seguiti){
    if(r.tolto_il || (st.partenze || []).some(x => x.id === id) || id in st.partenzaScheda) continue;
    const p = st.struttura.find(y => y.id === id);
    if(p && p.stato !== "gestito") api.partenze(id).then(l => { st.partenzaScheda[id] = (l || [])[0] || null; render(); }).catch(() => {});
  }
}
function candidatiNuovi(){
  const io = st.profilo.id, out = new Set();
  for(const x of st.partenze || []) if(x.invitato_da_me !== false && x.id !== io && x.inizia_nuovo && !x.partenza_completata_il) out.add(x.id);
  for(const p of figli(io)){
    const d = (st.ingressi && st.ingressi.get(p.id)) || p.data_iscrizione, g = d ? giorniTra(String(d).slice(0, 10), oggi()) : null;
    if(!p.fuori_report_dal && g != null && g >= 0 && g <= NUOVO_GIORNI) out.add(p.id);
  }
  return [...out];
}
function seguito(id){ const r = st.seguitiOk && st.seguiti.get(id); return r && !r.tolto_il ? r : null; }
/* il percorso di chi non usa l'app: gli stessi 5 passi, segnati da chi lo segue; il primo ordine dalla mappa */
function partenzaManuale(id, r){
  const e = esitoPrimoOrdine(id), vp = e.ordine ? e.ordine.vp : 0, restano = e.restano;
  const attesa = !(vp > 0) && !!(st.ordiniAttesa && st.ordiniAttesa.has(id));
  const ord = { sotto:e.stato === "sotto", tardi:vp > 0 && e.stato === "non_fatto", min:e.min };
  const inc = r.incontro, incFatto = giornoFatto(inc);
  const fasi = [
    { nome:"Il suo perché", fatto:!!r.perche, sotto:r.perche ? `fatto il ${dataIt(r.perche)}` : "da fare" },
    { nome:"Partenza con te", fatto:incFatto && !!r.lista,
      sotto:`${!inc ? "Incontro: data da fissare" : incFatto ? `Incontro fatto ${dataIt(inc)}` : `Incontro fissato per ${riassuntoAgenda(inc)}`} · Lista ${r.lista ? "fatta" : `da ${NOMI_PARTENZA} nomi da fare`}` },
    { nome:"Il primo ordine", fatto:vp > 0, attesa, pagata:!!e.pagata,
      sotto:vp > 0 ? `fatto · ${num(vp)} VP${notaPrimoOrdine(ord) ? `, ${notaPrimoOrdine(ord)}` : ""}`
        : attesa ? "Ordine confermato · in attesa della mappa" : e.pagata ? TESTO_PAGATA : restano == null ? `0 / ${num(e.min)} VP · i 30 giorni partono dalla data della mappa`
        : restano >= 0 ? `0 / ${num(e.min)} VP · restano ${restano} giorni` : "non fatto nei 30 giorni" },
    { nome:"I due binari", fatto:!!r.piano && !!r.cliente,
      sotto:`${r.piano ? "primo piano fatto" : "primo piano"} · ${r.cliente ? "primo cliente fatto" : "primo cliente"}` },
    { nome:"Partenza completata", fatto:false, sotto:"" }];
  const completata = fasi.slice(0, 4).every(f => f.fatto);
  if(completata) fasi[4].fatto = true;
  const qui = completata ? 4 : faseInCorso(fasi), manca = fasi.slice(0, 4).find(f => !f.fatto && !f.attesa);
  return { tipo:"nuovo", manuale:true, completata, fase:qui + 1, tot:fasi.length, fasi, qui, attesa, inc, incFatto,
    manca:completata ? "" : manca ? `Manca: ${manca.nome === "Il suo perché" ? "il suo perché" : manca.pagata ? "primo ordine" : manca.sotto}` : attesa ? SOLO_MAPPA : "" };
}
/* le righe di «I miei nuovi»: chi seguo (082) e, come prima, gli avviati che ho invitato con «Per iniziare» da finire */
function righeNuovi(){
  const out = [];
  if(st.seguitiOk) for(const [id, r] of st.seguiti){
    if(r.tolto_il) continue;
    const p = st.struttura.find(y => y.id === id), x = (st.partenze || []).find(y => y.id === id) || st.partenzaScheda[id];
    if(!p && !x) continue;
    const app = p ? p.stato !== "gestito" : true;
    const z = app ? (x ? partenzaDi(x) : null) : partenzaManuale(id, r);
    const completata = app ? !!(x && x.partenza_completata_il) : z.completata;
    const d = (st.ingressi && st.ingressi.get(id)) || (p && p.data_iscrizione) || (x && x.ingresso) || null;
    out.push({ id, nome:(p || x).nome, apri:!!p, z:z && !z.completata ? z : null, completata, d, seguito:true, usaApp:app && !!x && !x.inizia_nuovo });
  }
  for(const x of st.partenze || []){
    if(out.some(o => o.id === x.id) || (st.seguitiOk && (x.inizia_nuovo || st.seguiti.has(x.id)))) continue;
    const z = partenzaDi(x);
    if(!z || (st.partenzaTolti.has(x.id) && st.partenzaTolti.get(x.id) >= z.fase)) continue;
    out.push({ id:x.id, nome:x.nome, apri:st.struttura.some(y => y.id === x.id), z, d:x.ingresso, seguito:false });
  }
  return out;
}
function vNuoviInPartenza(){
  const l = righeNuovi();
  if(!l.length) return "";
  return `<div class="card nuovi-partenza">
    <div class="spread"><span class="eyebrow">${st.seguitiOk ? "I miei nuovi" : "I tuoi nuovi in partenza"}</span><span class="small">${st.seguitiOk ? "× per non seguirlo più" : "invitati da te · × per toglierli"}</span></div>
    <ul class="partenze-l">${l.map(n => { const z = n.z, g = n.d ? giorniTra(String(n.d).slice(0, 10), oggi()) : null;
      const fase = n.completata ? "✓ Partenza completata" : !z ? (n.usaApp ? "Usa Growup" : "") : z.tipo === "nuovo" ? `Fase ${z.fase} di ${z.tot}` : `Per iniziare ${z.fase} di ${z.tot}`;
      const x = n.seguito ? `<button class="x" data-act="non-seguire" data-id="${esc(n.id)}" aria-label="Non seguire più ${esc(n.nome)} come nuovo">×</button>`
        : `<button class="x" data-act="togli-partenza" data-id="${esc(n.id)}" data-fase="${z.fase}" aria-label="Togli ${esc(n.nome)} dai nuovi in partenza">×</button>`;
      return `<li data-id="${esc(n.id)}">
        <div class="spread"><span><b>${esc(n.nome)}</b>${g == null ? "" : ` <span class="small">· ${g <= 0 ? "da oggi" : g === 1 ? "da 1 giorno" : `da ${num(g)} giorni`}</span>`}</span>
          <span class="row" style="gap:4px;align-items:center">${n.apri ? `<button class="btn link small${n.completata ? " ok" : ""}" data-act="apri-scheda" data-id="${esc(n.id)}">${fase} ›</button>` : `<span class="small">${fase}</span>`}
            ${x}</span></div>
        ${z ? `<div class="barre-partenza" aria-hidden="true">${z.fasi.map((f, i) => `<i class="${f.fatto ? "fatta" : i === z.qui ? "qui" : f.attesa ? "attesa" : ""}"></i>`).join("")}</div>
        ${z.attesa ? rigaAttesa() : ""}${z.manca ? `<span class="small">${esc(z.manca)}</span>` : ""}` : ""}</li>`; }).join("")}</ul>
  </div>`;
}
/* nella scheda (Numeri) di chi seguo e non usa l'app: i passi del percorso, da segnare con un tocco; l'incontro con la data */
function vPercorsoManuale(p){
  const r = p && p.stato === "gestito" && seguito(p.id);
  if(!r) return "";
  const z = partenzaManuale(p.id, r), f = z.fasi;
  const riga = (k, nome, fatto, sotto) => `<li class="${fatto ? "fatto" : ""}"><span class="grow"><b>${fatto ? `<span class="segno" aria-hidden="true">✓ </span>` : ""}${nome}</b>${sotto ? `<br><span class="small">${esc(sotto)}</span>` : ""}</span>
      ${k ? `<button class="btn small${fatto ? " ghost" : ""}" data-act="passo-nuovo" data-id="${esc(p.id)}" data-k="${k}" aria-label="${fatto ? "Togli il segno a" : "Segna fatto"}: ${esc(nome)}">${fatto ? "Annulla" : "Fatto"}</button>` : ""}</li>`;
  return `<div class="card percorso-nuovo">
    <span class="eyebrow">Il suo percorso · ${z.completata ? "partenza completata" : `fase ${z.fase} di ${z.tot}`}</span>
    <p class="small" style="margin:4px 0 0">Non usa Growup: i passi li segni tu. Il primo ordine arriva dalla mappa.</p>
    <ul class="passi-nuovo">
      ${vPercheNuovo(p, r)}
      <li class="${z.incFatto ? "fatto" : ""}"><span class="grow"><b>${z.incFatto ? `<span class="segno" aria-hidden="true">✓ </span>` : ""}Incontro «Partenza con te»</b><br><span class="small">${esc(!z.inc ? "data da fissare" : z.incFatto ? `fatto il ${dataIt(z.inc)}` : `fissato per ${riassuntoAgenda(z.inc)}`)}</span></span>
        <button class="btn small" data-act="incontro-nuovo" data-id="${esc(p.id)}">${z.inc ? "Cambia" : "Fissa"}</button></li>
      ${riga("lista", `La sua Lista da ${NOMI_PARTENZA} nomi`, !!r.lista, r.lista ? `fatta il ${dataIt(r.lista)}` : "")}
      ${riga("", "Il primo ordine", f[2].fatto, f[2].sotto)}
      ${riga("piano", "Il primo piano", !!r.piano, r.piano ? `fatto il ${dataIt(r.piano)}` : "")}
      ${riga("cliente", "Il primo cliente", !!r.cliente, r.cliente ? `fatto il ${dataIt(r.cliente)}` : "")}
    </ul>
  </div>`;
}
/* 084 (12 dicembre 2026, punto 3 di Stefano, decisione D): «Il suo perché» di chi non usa l'app. Chi lo segue segna
   «Ne avete parlato» con la data e, se vuole, una nota (al massimo 300 caratteri) con il perché che la persona gli ha detto.
   La nota sta nella sua riga di «I miei nuovi»: la vede solo lui (né la persona, né l'upline, né gli altri che la seguono);
   non va nella copia dei dati né negli avvisi. Quando la persona entra nell'app, il suo perché lo scrive lei. */
function vPercheNuovo(p, r){
  const fatto = !!r.perche;
  return `<li class="${fatto ? "fatto" : ""}"><span class="grow"><b>${fatto ? `<span class="segno" aria-hidden="true">✓ </span>` : ""}Il suo perché</b>
      <br><span class="small">${fatto ? `Ne avete parlato il ${esc(dataIt(r.perche))}` : "da fare"}</span>
      ${fatto && r.perche_nota ? `<span class="perche-nota small">${esc(r.perche_nota)}</span><span class="small vedi-solo">La vedi solo tu.</span>` : ""}</span>
    <button class="btn small${fatto ? " ghost" : ""}" data-act="perche-nuovo" data-id="${esc(p.id)}">${fatto ? "Cambia" : "Ne avete parlato"}</button></li>`;
}
const PERCHE_NOTA_MAX = 300;
/* Azioni della scheda: «Seguilo come nuovo» / «Non seguirlo più come nuovo» (persone della mia struttura, mai io) */
function vSeguiNuovo(p){
  if(!st.seguitiOk || !p || p.id === st.profilo.id || p.fuori_report_dal || fotoAttiva()) return "";
  const si = !!seguito(p.id);
  return `<div class="card segui-nuovo">
    <span class="eyebrow">I miei nuovi</span>
    <p class="small" style="margin:4px 0 0">${si ? `Segui ${esc(nomeSaluto(p.nome))} come nuovo: è in «I miei nuovi», in cima al Gruppo.`
      : `Sta iniziando l'attività? Seguilo come nuovo: lo trovi in cima al Gruppo, con il suo percorso, e le sue date in «Oggi».`}</p>
    <button class="btn wide${si ? "" : " primary"}" style="margin-top:10px" data-act="${si ? "non-seguire" : "segui-nuovo"}" data-id="${esc(p.id)}">${si ? "Non seguirlo più come nuovo" : "Seguilo come nuovo"}</button>
  </div>`;
}
/* 083 (12 dicembre 2026, decisione di Stefano): Azioni della scheda, «Ha pagato l'iscrizione» / «Annulla iscrizione pagata».
   Lo segnano lo sponsor e chiunque della upline (mai la persona stessa, mai altre linee: RLS); si vede chi l'ha segnato e
   quando. C'è finché non è segnato e la mappa non ha ancora il primo ordine, o quando è segnato (per annullarlo). */
function vIscrizionePagata(p){
  if(!p || p.id === st.profilo.id || p.fuori_report_dal || fotoAttiva() || !st.struttura.some(y => y.id === p.id)) return "";
  const r = st.iscrizioniPagate.get(p.id), e = esitoPrimoOrdine(p.id);
  if(!r && (e.ordine || !e.stato)) return "";
  const chi = r && (r.segnata_da === st.profilo.id ? "da te" : (y => y ? `da ${nomeSaluto(y.nome)}` : "dalla tua upline")(st.struttura.find(z => z.id === r.segnata_da)));
  return `<div class="card iscrizione-pagata">
    <span class="eyebrow">Iscrizione</span>
    <p class="small" style="margin:4px 0 0">${r ? `<b>Iscrizione pagata</b><br>segnata ${esc(chi)} il ${esc(dataIt(fmtGiorno.format(new Date(r.segnata_il))))}`
      : "Ha pagato i 40 € di iscrizione? Segnalo qui: niente più conteggio dei 30 giorni. Il primo ordine resta da fare."}</p>
    <button class="btn wide${r ? " ghost" : ""}" style="margin-top:10px" data-act="${r ? "iscrizione-annulla" : "iscrizione-pagata"}" data-id="${esc(p.id)}">${r ? "Annulla iscrizione pagata" : "Ha pagato l'iscrizione"}</button>
  </div>`;
}
/* nella scheda: il percorso del nuovo (con l'app) o il primo ordine dalla mappa (senza app).
   Il primo ordine (4 dicembre 2026, punto 4 di Stefano) segue la regola unica (esitoPrimoOrdine): la card resta dal giorno
   dell'iscrizione al giorno 30 compreso, poi sparisce. In attesa come prima (VP / 50, barra, i giorni che restano); fatto con
   la promozione in verde «✓ Fatto · VP · mappa del …»; sotto i 50 neutra «Primo ordine · VP · mappa del … · sotto i 50 VP
   della promozione». Fatto o sotto: niente giorni né barra (il conto lo tiene l'app). Non fatto: niente card. Ogni pezzo
   su una riga sua, così a 360 px niente va a capo. I numeri della scheda restano quelli del mese in corso. */
function vPartenzaScheda(p){
  if(p.stato === "gestito"){
    const e = esitoPrimoOrdine(p.id);
    const nota = `<p class="small" style="margin:0">Non usa Growup: il suo percorso si vede quando entra con il suo invito.</p>`;
    /* 083: iscrizione pagata, neutra: finché non c'è il primo ordine nella mappa «Iscrizione pagata · primo ordine ancora da
       fare» (sempre, niente giorni né barra); con il primo ordine «Primo ordine · VP · mappa del …» fino al giorno 30, come oggi */
    if(e.pagata && !e.ordine) return `<div class="card partenza-scheda ordine-pagata">
        <span class="eyebrow">Il primo ordine</span>
        <div class="esito-ordine"><b>Iscrizione pagata</b><span class="small">primo ordine ancora da fare</span></div>
        ${nota}
      </div>`;
    if(e.pagata) return e.finestra ? `<div class="card partenza-scheda ordine-pagata">
        <span class="eyebrow">Il primo ordine</span>
        <div class="esito-ordine"><b>Primo ordine · ${num(e.ordine.vp)} VP</b><span class="small">mappa ${esc(delGiorno(e.ordine.dati_al))}</span></div>
        ${nota}
      </div>` : "";
    if(!e.stato || !e.finestra || e.stato === "non_fatto") return "";
    if(e.stato === "promozione" || e.stato === "sotto"){
      const o = e.ordine, promo = e.stato === "promozione";
      return `<div class="card partenza-scheda ordine-${promo ? "fatto" : "sotto"}">
        <span class="eyebrow">Il primo ordine</span>
        <div class="esito-ordine"><b class="${promo ? "ok" : ""}">${promo ? "✓ Fatto" : "Primo ordine"} · ${num(o.vp)} VP</b>
          <span class="small">mappa ${esc(delGiorno(o.dati_al))}</span>${promo ? "" : `<span class="small">sotto i ${num(e.min)} VP della promozione</span>`}</div>
        ${nota}
      </div>`;
    }
    const r = rigaDi(st.riep, p.id) || {}, sm = r.vp_personali == null, vp = sm ? 0 : Number(r.vp_personali) || 0;
    const pct = pctOk(Math.round(vp / e.min * 100));
    return `<div class="card partenza-scheda">
      <span class="eyebrow">Il primo ordine</span>
      <div class="spread" style="align-items:baseline"><b class="num grande">${sm ? "—" : num(vp)}<small> / ${num(e.min)} VP</small></b>
        <b class="giorni-ordine${e.restano <= 7 ? " g" : ""}">${e.restano <= 7 ? `<span aria-hidden="true">! </span>` : ""}${e.restano === 0 ? "oggi è l'ultimo giorno" : e.restano === 1 ? "resta 1 giorno" : `restano ${e.restano} giorni`}</b></div>
      <div class="bar" role="progressbar" aria-label="VP del primo ordine" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
      <p class="small" style="margin:0">${sm ? `${esc(testoMappa(meseDi(oggi()), null).replace(/^./, c => c.toUpperCase()))}. ` : "Dalla mappa importata. "}Non usa Growup: il suo percorso si vede quando entra con il suo invito.</p>
    </div>`;
  }
  const x = st.partenzaScheda[p.id], z = x && partenzaDi(x);
  if(!z) return "";
  return `<div class="card partenza-scheda">
    <span class="eyebrow">${z.tipo === "nuovo" ? `Percorso di partenza · fase ${z.fase} di ${z.tot}` : `Per iniziare · ${z.fase} di ${z.tot}`}</span>
    <ul class="percorso-scheda">${z.fasi.map((f, i) => `<li class="${f.fatto ? "fatto" : f.attesa ? "attesa" : i === z.qui ? "qui" : ""}"><span class="segno" aria-hidden="true">${f.fatto ? "✓" : f.attesa ? "!" : ""}</span>
      <span class="grow"><b>${esc(f.nome)}</b>${f.sotto ? `<br><span class="small">${esc(f.sotto)}</span>` : ""}</span></li>`).join("")}</ul>
    <p class="nota" style="margin:0">Vedi solo i numeri della sua Lista, mai i nomi.</p>
  </div>`;
}

/* l'elenco di un filtro: una riga per persona, con livello e sponsor; «Percentuale» va dalla più alta */
function vElencoFiltrato(righe, filtro){
  const pos = posizioni();
  let l = righe.filter(({ p }) => filtro.ok(p, rigaDi(st.riep, p.id) || {}));
  if(filtro.id === "percentuale") l = l.slice().sort((a, b) => (Number((rigaDi(st.riep, b.p.id) || {}).percentuale) || 0)
    - (Number((rigaDi(st.riep, a.p.id) || {}).percentuale) || 0) || a.p.nome.localeCompare(b.p.nome, "it"));
  if(!l.length) return `<p class="muted" style="margin:10px 0 0">Nessuno qui.</p>`;
  return `<ul class="albero struttura elenco-filtro">${l.map(({ p, livello }) => {
    const r = rigaDi(st.riep, p.id) || {}, x = pos.get(p.id);
    const ingresso = filtro.id === "nuovi" && st.ingressi.get(p.id) ? ` · entrato il ${dataIt(String(st.ingressi.get(p.id)).slice(0, 10))}` : "";
    return `<li class="liv" style="--rientro:0px" data-id="${esc(p.id)}" data-path="" data-nome="${esc(senzaAccenti(p.nome))}">
      <span class="livello l${livello % 5 + 1}" title="Livello ${livello + 2}">${livello + 2}</span>
      <div class="nome"><button class="nome-apri" data-act="apri-scheda" data-id="${esc(p.id)}">
        <span>${esc(p.nome)}${pallinoApp(p)}</span>
        <span class="small">${r.vp_personali == null ? "nessuna mappa" : `${testoVp(r.vp_personali)} · gruppo ${num(r.vp_gruppo)}`}${x ? ` · sotto ${esc(x.sponsor)}` : ""}${ingresso}</span>
      </button></div>
      ${etichettaNuovo(p.id)}${filtro.id === "percentuale" ? `<span class="pill v">${r.percentuale == null ? "—" : `${Number(r.percentuale) || 0}%`}</span>` : pillStato(p)}</li>`; }).join("")}</ul>
    ${filtro.id === "nuovi" ? `<p class="small" style="margin:6px 0 0">Nuovi = iscritti da meno di 30 giorni, il tempo per il primo ordine. Sull'etichetta i giorni che restano (con ! a 7 giorni o meno), o ✓ se il primo ordine è fatto.</p>` : ""}`;
}

/* ---- Blocco 3: imbuto del gruppo ed etichette (ultime 4 settimane) ---- */
const SOGLIE_BASE = { giorni_da_chiamare:7, quota_contatti:0.5, piani_per_contatti:0.2, piani_min_followup:2,
                      quota_vp_followup:0.5, ordini_per_piani:0.3 };
function soglieEtichette(){ return Object.assign({}, SOGLIE_BASE, cfg("soglie_etichette") || {}); }
function inizio4(){ return piuGiorni(oggi(), -27); }
const ETICHETTE_GRUPPO = {
  chiamare: { nome:"Non aggiorna", cl:"r", ordine:1 },
  lista:    { nome:"Contatti sotto soglia", cl:"g", ordine:2 },
  invito:   { nome:"Piani sotto soglia", cl:"g", ordine:3 },
  followup: { nome:"VP sotto soglia", cl:"g", ordine:4 },
  crescita: { nome:"In crescita", cl:"v", ordine:5 }
};
/* chi usa l'app (non io) */
function soloReport(pid){ const p = st.struttura.find(x => x.id === pid); return pid !== st.profilo.id && !!p && p.stato !== "gestito"; }
/* I numeri di una persona nelle ultime 4 settimane (i VP: quelli della mappa del mese, per tutti) */
function numeri4(pid){
  const dal = inizio4();
  const l = st.gruppo4.att.filter(a => a.partner_id === pid && a.data >= dal);
  const q = tipo => somma(l.filter(a => a.tipo === tipo), "quantita");
  const ultima = l.reduce((m, a) => a.data > m ? a.data : m, "");
  /* 063: i VP del mese sono quelli della mappa, per tutti (null senza mappa) */
  const v = (rigaDi(st.riep, pid) || {}).vp_personali;
  return { contatti:q("contatto"), piani:q("piano"), ordini:q("ordine"), vp:v == null ? null : Number(v) || 0, ultima };
}
function obiettiviDi(pid){
  const pr = proposta();
  const g = st.gruppo4.goals.filter(x => x.partner_id === pid).sort((a, b) => a.settimana < b.settimana ? 1 : -1)[0];
  const m = st.gruppo4.mgoals.filter(x => x.partner_id === pid).sort((a, b) => a.mese < b.mese ? 1 : -1)[0];
  return { contatti: g ? Number(g.obiettivo_contatti) : pr.contatti, piani: g ? Number(g.obiettivo_piani) : Number(pr.piani) || 3,
           vp: m ? Number(m.obiettivo_vp) : Number(pr.vp_mese) || 100 };
}
/* L'etichetta dice chi ha bisogno di te adesso e che tipo di aiuto serve */
function etichettaDi(p){
  const s = soglieEtichette(), n = numeri4(p.id), o = obiettiviDi(p.id);
  const rif = String(p.ultimo_aggiornamento || p.creato_il || "").slice(0, 10);
  const giorni = rif ? giorniTra(rif, oggi()) : 99;
  const minContatti = Math.ceil(o.contatti * 4 * s.quota_contatti);
  let k, perche;
  if(giorni > s.giorni_da_chiamare){
    k = "chiamare"; perche = `ultimo aggiornamento ${plur(giorni, "giorno", "giorni")} fa`;
  } else if(n.contatti < minContatti){
    k = "lista"; perche = `${plur(n.contatti, "contatto", "contatti")} in 4 settimane (obiettivo ${o.contatti} a settimana)`;
  } else if(n.piani < n.contatti * s.piani_per_contatti){
    k = "invito"; perche = `${plur(n.contatti, "contatto", "contatti")}, ${plur(n.piani, "piano", "piani")}: 1 piano ogni ${Math.round(n.contatti / Math.max(n.piani, 1))} contatti`;
  } else if(n.vp != null && n.piani >= s.piani_min_followup && n.vp < o.vp * s.quota_vp_followup){
    k = "followup"; perche = `${plur(n.piani, "piano", "piani")} mostrati, ${num(n.vp)} VP su ${num(o.vp)} di obiettivo`;
  } else {
    k = "crescita"; perche = `${plur(n.contatti, "contatto", "contatti")}, ${plur(n.piani, "piano", "piani")}, ${n.vp == null ? "nessuna mappa" : `${num(n.vp)} VP`}`;
  }
  return Object.assign({ k, perche, giorni, n }, ETICHETTE_GRUPPO[k]);
}
/* ---- Da seguire oggi (13 novembre 2026, per gli upline): le persone che seguo e che oggi hanno un motivo ----
   Chi seguo: la mia prima linea e chi ho invitato io; più in profondità chi ha sopra uno sponsor non attivo (non usa l'app
   o non aggiorna da più di «giorni_presa_in_carico» giorni, 14): risalendo gli sponsor, il primo upline attivo sono io.
   Solo dati già caricati all'apertura (struttura, mappe del mese e del mese prima, partenze, ordini in attesa): mai i nomi
   della Lista o dei Clienti, mai il testo del perché (solo se c'è). Nessun limite di persone, nell'ordine dei criteri:
   1 nuovo in partenza invitato da me che si è fermato (obiettivo o incontro da 3 giorni); il primo ordine (4 dicembre 2026,
     punto 5 di Stefano, regola unica esitoPrimoOrdine, per tutte le persone che seguo): non ancora fatto a 7 giorni o meno
     dalla fine dei 30 (senza ordine confermato in attesa della mappa), sotto i 50 VP (per 7 giorni, mai un complimento), non
     fatto nei 30 giorni (per 7 giorni dalla scadenza);
   2 «Non aggiorna» (la regola dell'etichetta rossa del Gruppo, soglia dalle impostazioni);
   3 negli ultimi 10 giorni del mese, meno del 10% dei VP di gruppo che servono per la percentuale successiva (con la mappa
     del mese; dal 21% in su niente);
   4 un complimento: partenza completata, primo ordine nella mappa con la promozione (almeno 50 VP entro i 30 giorni, anche
     se la mappa è del mese prima), percentuale più alta del mese prima (senza la mappa del mese prima: di quella dichiarata
     all'ingresso), negli ultimi 7 giorni.
   Una riga per persona, con il motivo più importante; un complimento della stessa persona resta accanto («anche»).
   «Fatto» e il giorno in cui l'app ha visto un complimento la prima volta (la mappa non dice quando) stanno nel database
   (085, `oggi_fatti`: righe solo di chi segna, con la persona, il tipo di motivo e il giorno; niente nomi né testi), così
   valgono su ogni telefono (decisione B di Stefano, 12 dicembre 2026; prima restavano solo sul telefono). ---- */
const DA_SEGUIRE = { giorniFermo:3, giorniOrdine:7, giorniFineMese:10, quotaTraguardo:0.1, giorniFatto:7, giorniComplimento:7 };
/* ---- Quando torna un motivo dopo «Fatto» (12 dicembre 2026, punto 4b di Stefano) ----
   - «mai»: i fatti già accaduti (tutti i complimenti, «sotto i 50», «non fatto nei 30 giorni»): con Fatto spariscono per
     sempre per quella persona e quel fatto (una percentuale più alta in un altro mese è un fatto nuovo: il mese è nella
     chiave). Messaggio: «Fatto.»;
   - «scadenza»: i motivi con un ultimo giorno (il primo ordine nei 30 giorni, l'incontro di oggi, e negli ultimi 10 giorni
     del mese «vicino alla soglia»: la percentuale successiva e le linee «! Vicina», fino all'ultimo del mese): tornano
     l'ultimo giorno, o prima se una mappa nuova cambia l'esito (allora è un motivo diverso, che non è segnato); Fatto
     l'ultimo giorno non torna più; dopo l'ultimo giorno il motivo non c'è più. Messaggio con la data vera;
   - «giorni»: i motivi che durano («Non aggiorna», obiettivo non scritto, incontro non ancora fissato): come prima, 7
     giorni, salvo una novità;
   - «domani»: «La aiuti» (le persone che aiuti nella strategia): per oggi. ---- */
const MOTIVI_FATTO = /^(obiettivo|incontro|incontro-oggi|pn-incontro|pn-incontro-oggi|ordine|ordine-non-fatto|ordine-sotto|primo-ordine|primo-ordine-sotto|fermo|partenza|aiuta|traguardo-[0-9]{1,2}-[0-9]{4}-[0-9]{2}|percentuale-[0-9]{1,2}-[0-9]{4}-[0-9]{2}|linea-[0-9]{4}-[0-9]{2})$/;   // lo stesso elenco del database (085)
function ritornoFatto(k){
  if(/^(partenza|primo-ordine|primo-ordine-sotto|ordine-sotto|ordine-non-fatto|percentuale-.+)$/.test(k)) return "mai";
  if(/^(ordine|incontro-oggi|pn-incontro-oggi|traguardo-.+|linea-.+)$/.test(k)) return "scadenza";
  if(k === "aiuta") return "domani";
  return "giorni";
}
function ultimoDelMese(giorno){ return piuGiorni(spostaMese(meseDi(giorno), 1) + "-01", -1); }
const chiaveFatto = (pid, k, cosa) => pid + "|" + k + "|" + (cosa || "fatto");
function giornoOggiFatto(pid, k, cosa){ return (st.oggiFatti && st.oggiFatti.get(chiaveFatto(pid, k, cosa))) || null; }
/* il motivo k della persona è nascosto da un Fatto? scade: l'ultimo giorno dei motivi «scadenza» */
function nascostoDaFatto(pid, k, scade, giorno){
  const f = giornoOggiFatto(pid, k);
  if(!f) return false;
  const t = ritornoFatto(k);
  if(t === "mai") return true;
  if(t === "scadenza") return !scade || giorno < scade || f >= scade;
  if(t === "domani") return f === giorno;
  const g = giorniTra(f, giorno);
  return g >= 0 && g < DA_SEGUIRE.giorniFatto;
}
/* il giorno in cui torna (null: non torna più), per il messaggio di Fatto */
function quandoTorna(m, giorno){
  const t = ritornoFatto(m.k);
  if(t === "mai") return null;
  if(t === "scadenza") return m.scade && giorno < m.scade ? m.scade : null;
  return piuGiorni(giorno, t === "domani" ? 1 : DA_SEGUIRE.giorniFatto);
}
/* il messaggio di Fatto: quando torna il primo dei motivi segnati */
function testoFatto(motivi, giorno){
  const l = motivi.map(m => ({ m, d:quandoTorna(m, giorno) })).filter(x => x.d).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
  if(!l.length) return "Fatto.";
  const { m, d } = l[0], t = ritornoFatto(m.k);
  if(t === "domani") return "Fatto per oggi.";
  if(t === "giorni") return "Fatto. Torna tra 7 giorni, o prima se c'è una novità.";
  return `Fatto. Te lo ricordo l'ultimo giorno${/^(traguardo|linea)-/.test(m.k) ? " del mese" : ""}, il ${dataIt(d)}, o prima se arriva una mappa nuova.`;
}
/* scrive una riga di oggi_fatti (nuova, o con il giorno cambiato); senza la tabella resta solo in memoria fino alla prossima
   apertura. Se un altro telefono l'ha già scritta, si cambia il giorno. */
async function scriviFatto(pid, k, cosa, giorno){
  const c = chiaveFatto(pid, k, cosa), cera = st.oggiFatti.has(c);
  st.oggiFatti.set(c, giorno);
  if(!st.oggiFattiOk || !MOTIVI_FATTO.test(k)) return;
  const r = { partner_id:pid, motivo:k, cosa:cosa || "fatto", giorno };
  if(cera) return api.cambiaOggiFatto(r);
  try{ await api.segnaOggiFatto(r); }catch(e){ await api.cambiaOggiFatto(r); }
}
async function togliFatto(pid, k, cosa){
  st.oggiFatti.delete(chiaveFatto(pid, k, cosa));
  if(st.oggiFattiOk && MOTIVI_FATTO.test(k)) await api.togliOggiFatto({ partner_id:pid, motivo:k, cosa:cosa || "fatto" });
}
/* «Fatto» su una riga: si segnano tutti i motivi che la persona ha oggi in vista (motivi: [{ k, scade }]). Restituisce
   com'era prima (per Annulla), la scrittura nel database e il messaggio. */
function segnaFatto(pid, motivi, giorno){
  giorno = giorno || oggi();
  const prima = motivi.map(m => ({ k:m.k, d:giornoOggiFatto(pid, m.k) }));
  const scritti = Promise.all(motivi.map(m => scriviFatto(pid, m.k, "fatto", giorno)));
  return { prima, scritti, testo:testoFatto(motivi, giorno) };
}
function segnaFattoDaSeguire(riga, giorno){
  return segnaFatto(riga.id, riga.fatti || (riga.chiavi || [riga.k]).map(k => ({ k, scade:null })), giorno);
}
/* Fatto dalla lista di Oggi: la riga sparisce subito; Annulla la rimette; se il database non risponde torna com'era */
function fattoConAnnulla(pid, motivi){
  const f = segnaFatto(pid, motivi), com = () => { for(const x of f.prima){ const c = chiaveFatto(pid, x.k); if(x.d) st.oggiFatti.set(c, x.d); else st.oggiFatti.delete(c); } };
  render();
  toast(f.testo, () => { Promise.all(f.prima.map(x => x.d ? scriviFatto(pid, x.k, "fatto", x.d) : togliFatto(pid, x.k))).catch(() => {}); render(); });
  f.scritti.catch(() => { com(); render(); toast("Non sono riuscito a salvarlo: controlla la connessione e riprova."); });
}
/* 085: i miei «Fatto» dal database. La prima volta dopo l'aggiornamento porta nel database quelli rimasti su questo telefono
   (la memoria di «Da seguire oggi» e i «Fatto per oggi» della strategia) e poi li cancella dal telefono. */
async function caricaOggiFatti(){
  try{ st.oggiFatti = new Map((await api.oggiFatti() || []).map(r => [chiaveFatto(r.partner_id, r.motivo, r.cosa), String(r.giorno).slice(0, 10)]));
    st.oggiFattiOk = true; }
  catch(e){ st.oggiFatti = new Map(); st.oggiFattiOk = false; return; }
  try{ await portaFattiDalTelefono(); }catch(e){}
}
const chiaveDaSeguire = () => "growup-team.da-seguire." + st.profilo.id;
const chiaveOggiStrategia = () => "growup-team.strategia-oggi." + st.profilo.id;
async function portaFattiDalTelefono(){
  const ds = leggiLocale(chiaveDaSeguire()), sg = leggiLocale(chiaveOggiStrategia());
  if(ds == null && sg == null) return;
  const righe = [], giornoDi = d => String(d || "").slice(0, 10);
  /* le chiavi di prima senza il mese: il mese è quello del giorno salvato */
  const nuova = (k, d) => /^(percentuale|traguardo)-\d{1,2}$/.test(k) ? `${k}-${meseDi(d)}` : k;
  try{ const m = JSON.parse(ds || "null") || {};
    for(const [id, f] of Object.entries(m.fatti || {})) if(f && f.il) for(const k of f.chiavi || []) righe.push({ id, k:nuova(k, giornoDi(f.il)), cosa:"fatto", d:giornoDi(f.il) });
    for(const [c, d] of Object.entries(m.visti || {})){ const [id, k] = c.split("|"); if(id && k && d) righe.push({ id, k:nuova(k, giornoDi(d)), cosa:"visto", d:giornoDi(d) }); }
  }catch(e){}
  try{ const m = JSON.parse(sg || "null");
    if(m && m.giorno === oggi() && (m.fatti || []).length){
      /* «Fatto per oggi» della strategia: una linea «! Vicina» o una persona che aiuti */
      let linee = new Set();
      try{ linee = new Set(binariOggi().fatturato.filter(x => x.k === "linea").map(x => x.l.id)); }catch(e){}
      for(const id of m.fatti) righe.push({ id, k:linee.has(id) ? `linea-${meseDi(oggi())}` : "aiuta", cosa:"fatto", d:oggi() });
    }
  }catch(e){}
  let rete = false;
  for(const r of righe){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(r.d) || !MOTIVI_FATTO.test(r.k) || giornoOggiFatto(r.id, r.k, r.cosa)) continue;   // c'è già nel database: vale quello
    try{ await scriviFatto(r.id, r.k, r.cosa, r.d); }
    catch(e){ if(/fetch|network|load failed/i.test(String(e && e.message))) rete = true; st.oggiFatti.delete(chiaveFatto(r.id, r.k, r.cosa)); }
  }
  /* senza rete si riprova alla prossima apertura; altrimenti (anche se una persona non si vede più) il telefono si svuota */
  if(!rete){ salvaLocale(chiaveDaSeguire(), null); salvaLocale(chiaveOggiStrategia(), null); }
}
function giorniPresaInCarico(){ return Number(cfg("giorni_presa_in_carico")) || 14; }
/* uno sponsor è attivo se usa l'app e ha aggiornato negli ultimi 14 giorni */
function sponsorAttivo(p, giorno){
  if(!p || p.stato === "gestito") return false;
  const rif = String(p.ultimo_aggiornamento || p.creato_il || "").slice(0, 10);
  return !!rif && giorniTra(rif, giorno) <= giorniPresaInCarico();
}
/* il primo upline attivo di una persona della struttura, risalendo gli sponsor (io conto sempre); null se non c'è */
function primoUplineAttivo(p, giorno){
  const io = st.profilo.id, visti = new Set();
  for(let s = st.struttura.find(x => x.id === p.sponsor_id); s && !visti.has(s.id); s = st.struttura.find(x => x.id === s.sponsor_id)){
    if(s.id === io || sponsorAttivo(s, giorno)) return s.id;
    visti.add(s.id);
  }
  return null;
}
/* la percentuale dichiarata all'ingresso («La tua qualifica attuale»: la percentuale del mese scorso); null per chi non
   usa l'app (non ha dichiarato niente) */
function percentualeDichiarata(p){
  if(!p || p.stato === "gestito") return null;
  if(p.percentuale_iniziale != null && p.percentuale_iniziale !== "") return Number(p.percentuale_iniziale) || 0;
  const t = st.stages.find(s => s.chiave === p.qualifica_iniziale);
  if(!t) return 0;   // «Inizio»
  /* senza la percentuale nella tappa, quella scritta nel nome («Bronze Builder 15%») */
  return Number(t.percentuale) || (t.ordine >= ordineDi("argento") && ordineDi("argento") ? 21 : Number((/(\d+)\s*%/.exec(t.nome || "") || [])[1]) || 0);
}
function daSeguireOggi(giorno){
  giorno = giorno || oggi();
  const io = st.profilo.id, mese = meseDi(giorno), mPrec = spostaMese(mese, -1);
  const persone = new Map();
  const aggiungi = (p, scheda) => { if(!persone.has(p.id)) persone.set(p.id, { id:p.id, nome:p.nome, scheda, motivi:[] }); };
  /* scade: l'ultimo giorno dei motivi con una scadenza (ritornoFatto) */
  const motivo = (id, criterio, k, testo, scade) => persone.get(id).motivi.push({ criterio, k, motivo:testo, scade:scade || null, n:persone.get(id).motivi.length });
  for(const p of st.struttura) if(p.id !== io && !st.nascosti.has(p.id) && primoUplineAttivo(p, giorno) === io) aggiungi(p, true);
  const partenze = (st.partenze || []).filter(x => x.invitato_da_me !== false && x.id !== io && !st.nascosti.has(x.id));
  for(const x of partenze) aggiungi(x, st.struttura.some(p => p.id === x.id));
  /* 082: «I miei nuovi», anche più in profondità */
  const miei = st.seguitiOk ? [...st.seguiti.values()].filter(r => !r.tolto_il && r.partner_id !== io && !st.nascosti.has(r.partner_id)) : [];
  for(const r of miei){ const p = st.struttura.find(y => y.id === r.partner_id); if(p) aggiungi(p, true); }
  const nellApp = g => g <= 0 ? "nell'app da oggi" : `nell'app da ${plur(g, "giorno", "giorni")}`;

  /* 1. il nuovo in partenza che si è fermato */
  for(const x of partenze){
    const ing = String(x.ingresso || "").slice(0, 10);
    if(!x.inizia_nuovo || !ing || x.partenza_completata_il) continue;   // 079: il nuovo lo decide la qualifica dichiarata
    const g = giorniTra(ing, giorno);
    if(!x.ha_perche && g >= DA_SEGUIRE.giorniFermo) motivo(x.id, 1, "obiettivo", `Obiettivo non ancora scritto · ${nellApp(g)}`);
    if(!x.incontro_sponsor && g >= DA_SEGUIRE.giorniFermo) motivo(x.id, 1, "incontro", `Incontro con lo sponsor non ancora fissato · ${nellApp(g)}`);
  }
  /* 1. 082: l'incontro «Partenza con te» di un mio nuovo: il giorno dell'incontro; per chi non usa l'app (i passi li segno io)
     anche l'incontro non ancora fissato dopo 3 giorni (dopo il primo ordine, che ha una scadenza) */
  const nonFissato = [];
  for(const r of miei){
    const p = st.struttura.find(y => y.id === r.partner_id), x = partenze.find(y => y.id === r.partner_id) || st.partenzaScheda[r.partner_id];
    if(!p) continue;
    if(p.stato === "gestito"){
      if(r.incontro === giorno) motivo(p.id, 1, "pn-incontro-oggi", "Incontro «Partenza con te» oggi", giorno);
      else if(!r.incontro && !partenzaManuale(p.id, r).completata){
        const g = giorniTra(String(r.dal).slice(0, 10), giorno);
        if(g >= DA_SEGUIRE.giorniFermo) nonFissato.push(() => motivo(p.id, 1, "pn-incontro", `Incontro «Partenza con te» non ancora fissato · tra i tuoi nuovi da ${plur(g, "giorno", "giorni")}`));
      }
    }
    else if(x && x.incontro_sponsor && String(x.incontro_sponsor).slice(0, 10) === giorno) motivo(p.id, 1, "incontro-oggi", "Incontro «Partenza con te» oggi", giorno);
  }
  /* 1. il primo ordine, con la regola unica, per tutte le persone che seguo (anche chi non usa l'app) */
  /* il giorno in cui l'app ha visto il complimento la prima volta (085: nel database, «visto») */
  const visto = (id, k) => { let d = giornoOggiFatto(id, k, "visto"); if(!d){ d = giorno; scriviFatto(id, k, "visto", giorno).catch(() => {}); } return d; };
  const recente = d => { const g = giorniTra(String(d).slice(0, 10), giorno); return g >= 0 && g < DA_SEGUIRE.giorniComplimento; };
  /* i 7 giorni del complimento (e di «sotto i 50») partono solo con una mappa scaricata da poco: chi ha fatto il primo
     ordine mesi fa non compare la prima volta che si apre l'app */
  const ordineNuovo = (id, k, o) => { const scaricata = o.dati_al ? fmtGiorno.format(new Date(o.dati_al)) : o.giorno;
    return (giornoOggiFatto(id, k, "visto") || recente(scaricata)) && recente(visto(id, k)); };
  const ordini = new Map();   // il primo ordine con la promozione: il complimento, più sotto
  for(const x of persone.values()){
    const e = esitoPrimoOrdine(x.id, giorno), o = e.ordine;
    if(e.stato === "attesa"){
      const dp = partenze.find(y => y.id === x.id), confermato = !!(st.ordiniAttesa && st.ordiniAttesa.has(x.id));
      if(!confermato && !(dp && dp.partenza_completata_il) && e.restano >= 0 && e.restano <= DA_SEGUIRE.giorniOrdine)
        motivo(x.id, 1, "ordine", `Primo ordine non ancora fatto · ${e.restano === 0 ? "oggi è l'ultimo giorno" : e.restano === 1 ? "resta 1 giorno" : `restano ${e.restano} giorni`}`,
          piuGiorni(giorno, e.restano));
    }
    else if(e.stato === "non_fatto"){
      if(e.giorno - e.giorni <= DA_SEGUIRE.giorniOrdine) motivo(x.id, 1, "ordine-non-fatto", "Primo ordine non fatto nei 30 giorni");
    }
    else if(e.stato === "sotto"){
      if(ordineNuovo(x.id, "primo-ordine-sotto", o))
        motivo(x.id, 1, "ordine-sotto", `Primo ordine sotto i ${num(e.min)} VP · ${num(o.vp)} VP · mappa ${delGiorno(o.dati_al)}`);
    }
    else if(e.stato === "promozione") ordini.set(x.id, e);
  }
  for(const f of nonFissato) f();
  /* 2. «Non aggiorna»: chi usa l'app, fermo da più dei giorni dell'etichetta rossa */
  const soglia = soglieEtichette().giorni_da_chiamare;
  for(const p of st.struttura) if(persone.has(p.id) && p.stato !== "gestito"){
    const rif = String(p.ultimo_aggiornamento || p.creato_il || "").slice(0, 10), g = rif ? giorniTra(rif, giorno) : null;
    if(g != null && g > soglia) motivo(p.id, 2, "fermo", `Non aggiorna da ${plur(g, "giorno", "giorni")}`);
  }
  /* i numeri della mappa (riepilogo del mese in corso e del mese prima): solo se il giorno è nel mese caricato */
  const caricato = mese === meseDi(oggi());
  const conMappa = r => !!r && r.vp_personali != null;
  const pctDi = r => r.percentuale == null ? Number(percentualeDa(Number(r.vp_gruppo) || 0)) || 0 : Number(r.percentuale) || 0;
  /* 3. vicino alla percentuale successiva, negli ultimi 10 giorni del mese */
  const ultimo = piuGiorni(spostaMese(mese, 1) + "-01", -1);
  if(caricato && giorniTra(giorno, ultimo) < DA_SEGUIRE.giorniFineMese){
    const livelli = (st.livelli || []).map(l => ({ pct:Number(l.percentuale), vp:Number(l.vp_gruppo) })).sort((a, b) => a.pct - b.pct);
    for(const x of persone.values()){
      const r = rigaDi(st.riep, x.id);
      if(!conMappa(r)) continue;
      const vpg = Number(r.vp_gruppo) || 0, dopo = livelli.find(l => l.pct > pctDi(r));
      const manca = dopo ? dopo.vp - vpg : 0;
      if(dopo && manca > 0 && manca < dopo.vp * DA_SEGUIRE.quotaTraguardo)
        motivo(x.id, 3, `traguardo-${dopo.pct}-${mese}`, `Mancano ${num(manca)} VP di gruppo per il ${dopo.pct}% · ${testoMappaDi(x.id, mese)}`, ultimo);
    }
  }
  /* 4. i complimenti: il giorno in cui l'app li vede la prima volta (la mappa non dice da quando), per 7 giorni */
  for(const x of partenze) if(x.partenza_completata_il){
    const d = fmtGiorno.format(new Date(x.partenza_completata_il));
    if(recente(d)) motivo(x.id, 4, "partenza", `Ha completato la partenza · ${dataIt(d)}`);
  }
  /* il primo ordine con la promozione: anche se la mappa è del mese prima (o di prima ancora) */
  for(const [id, e] of ordini) if(ordineNuovo(id, "primo-ordine", e.ordine))
    motivo(id, 4, "primo-ordine", `Primo ordine nella mappa · ${num(e.ordine.vp)} VP · mappa ${delGiorno(e.ordine.dati_al)}`);
  if(caricato) for(const x of persone.values()){
    const ora = rigaDi(st.riep, x.id), prima = rigaDi(st.riepPrec, x.id);
    /* la percentuale più alta del mese prima (senza la sua mappa: di quella dichiarata all'ingresso) */
    if(conMappa(ora) && pctDi(ora) > 0){
      const p = st.struttura.find(y => y.id === x.id), cur = pctDi(ora);
      const rif = conMappa(prima) ? pctDi(prima) : percentualeDichiarata(p);
      if(rif != null && cur > rif && recente(visto(x.id, `percentuale-${cur}-${mese}`)))
        motivo(x.id, 4, `percentuale-${cur}-${mese}`, `Al ${cur}% questo mese · ${conMappa(prima) ? `a ${MESI[Number(mPrec.slice(5, 7)) - 1]} ${rif}%` : `all'ingresso ${rif}%`} · ${testoMappaDi(x.id, mese)}`);
    }
  }

  /* «Fatto»: ogni motivo torna secondo la sua regola (ritornoFatto); un motivo nuovo non è segnato e si vede subito */
  const out = [];
  for(const x of persone.values()){
    if(!x.motivi.length) continue;
    const restano = x.motivi.filter(m => !nascostoDaFatto(x.id, m.k, m.scade, giorno)).sort((a, b) => a.criterio - b.criterio || a.n - b.n);
    if(!restano.length) continue;
    const m = restano[0], anche = m.criterio < 4 ? restano.find(y => y.criterio === 4) : null;
    out.push({ id:x.id, nome:x.nome, scheda:x.scheda, criterio:m.criterio, k:m.k, tipo:m.criterio === 4 ? "complimento" : "aiuto",
      motivo:m.motivo, anche:anche ? anche.motivo : null, chiavi:x.motivi.map(y => y.k), fatti:restano.map(y => ({ k:y.k, scade:y.scade })), n:m.n });
  }
  out.sort((a, b) => a.criterio - b.criterio || a.n - b.n || a.nome.localeCompare(b.nome, "it"));
  return out.map(({ n, ...r }) => r);
}

/* Il riquadro in Io → Il mio giorno, sotto la lista di oggi: solo per chi ha almeno una persona sotto (haPartnerSotto, anche
   nella versione semplificata); senza nomi non c'è. Ambra «! Da sentire» per chi ha bisogno, verde «✓ Complimento»: sempre
   la parola e il segno oltre al colore. «Apri scheda» come il tocco sulle notifiche; WhatsApp no (il numero di un partner
   non è mai visibile all'upline). */
/* il «?»: chi compare e perché, in parole semplici (le soglie sono quelle delle impostazioni) */
function testoAiutoDaSeguire(){
  return `Le persone che segui e che oggi hanno un motivo. Segui la tua prima linea e chi hai invitato tu; più in profondità,
    chi ha sopra uno sponsor che non usa l'app o non aggiorna da più di ${giorniPresaInCarico()} giorni.<br>
    I motivi, in quest'ordine:<br>
    • un nuovo che hai invitato si è fermato: obiettivo non scritto o incontro con lo sponsor non fissato da 3 giorni;<br>
    • uno dei tuoi nuovi (in cima al Gruppo): il giorno dell'incontro «Partenza con te», o per chi non usa l'app l'incontro
      non ancora fissato da 3 giorni;<br>
    • il primo ordine: non ancora fatto a 7 giorni o meno dalla fine dei 30, sotto i 50 VP della promozione, oppure non fatto
      nei 30 giorni;<br>
    • non aggiorna da più di ${soglieEtichette().giorni_da_chiamare} giorni;<br>
    • negli ultimi 10 giorni del mese, la mappa dice che gli manca meno del 10% dei VP di gruppo per la percentuale successiva;<br>
    • un complimento: primo ordine nella mappa con almeno 50 VP, percentuale più alta del mese prima, partenza completata.<br>
    Vedi solo numeri e date che vedi già, mai i nomi della sua Lista o dei suoi Clienti. «Fatto» vale su ogni telefono:
    un complimento o un fatto già accaduto non torna più; il primo ordine e chi è vicino alla soglia tornano l'ultimo giorno
    (o prima se arriva una mappa nuova); gli altri motivi tornano tra 7 giorni, salvo una novità.`;
}
function vDaSeguire(){
  if(!haPartnerSotto()) return "";
  let l;
  try{ l = daSeguireOggi(); }catch(e){ l = []; }
  if(!l.length) return "";
  return `<div class="card da-seguire">
    <div class="spread"><span class="con-aiuto"><span class="eyebrow">Da seguire oggi</span>${aiutoBtn("da-seguire")}</span>
      <span class="small">${l.length === 1 ? "1 persona" : `${num(l.length)} persone`}</span></div>
    ${aiutoTesto("da-seguire", testoAiutoDaSeguire())}
    <ul class="da-seguire-l">${l.map(r => `<li class="ds-${r.tipo}" data-id="${esc(r.id)}">
      <div class="ds-testa"><b class="ds-nome">${esc(r.nome)}</b>
        <span class="pill ${r.tipo === "complimento" ? "v" : "g"} ds-tag">${r.tipo === "complimento" ? "✓ Complimento" : "! Da sentire"}</span></div>
      <span class="small ds-motivo">${esc(r.motivo)}</span>
      ${r.anche ? `<span class="small ds-anche"><span class="ds-segno" aria-hidden="true">✓</span> Complimento: ${esc(r.anche)}</span>` : ""}
      <div class="ds-azioni"><button class="btn small" data-act="ds-apri" data-id="${esc(r.id)}" aria-label="Apri la scheda di ${esc(r.nome)}">Apri scheda</button>
        <button class="btn small" data-act="ds-fatto" data-id="${esc(r.id)}" aria-label="Fatto: ${esc(r.nome)}">Fatto</button></div></li>`).join("")}</ul>
  </div>`;
}

/* chi è senza app non ha etichetta: i suoi numeri dipendono da quando lo sponsor li inserisce */
/* ---- Preferiti: le persone da seguire da vicino, con i loro numeri rispetto ai loro obiettivi ---- */
function vPreferiti(){
  const l = alberoSotto(st.profilo.id, 0).map(x => x.p).filter(p => st.preferiti.has(p.id));
  /* consegna 1 (3 novembre): una riga in vista, la spiegazione nel «?» */
  const vuoto = `<p class="small" style="margin:6px 0 0">Segna le persone che vuoi seguire da vicino con <b>☆</b> nella loro scheda.</p>
    ${aiutoTesto("preferiti", `Apri la scheda di una persona del tuo gruppo e tocca ☆ accanto al nome. Qui vedi i suoi numeri delle
      ultime 4 settimane rispetto ai suoi obiettivi.`)}`;
  if(!l.length) return `<div class="card"><span class="con-aiuto"><span class="eyebrow">Preferiti</span>${aiutoBtn("preferiti")}</span>${vuoto}</div>`;
  const schede = l.map(p => {
    const n = numeri4(p.id), o = obiettiviDi(p.id), sp = statoDi(p), r = rigaDi(st.riep, p.id) || {};
    const e = p.stato === "gestito" ? null : etichettaDi(p);
    const vp = r.vp_personali == null ? null : Number(r.vp_personali) || 0;
    /* la riga dove sta sotto la soglia è evidenziata, come le etichette (solo per chi usa l'app) */
    const debole = e ? { lista:"contatti", invito:"piani", followup:"vp" }[e.k] : null;
    const righe = [
      { k:"contatti", nome:"Contatti", v:n.contatti, ob:o.contatti * 4, nota:"4 settimane" },
      { k:"piani", nome:"Piani", v:n.piani, ob:o.piani * 4, nota:"4 settimane" },
      { k:"vp", nome:"VP del mese", v:vp, ob:o.vp, nota:vp == null ? "nessuna mappa" : nomeMese(meseDi(oggi())).split(" ")[0] }
    ];
    return { p, e, ordine: e ? e.ordine : 9, html:`<li class="preferito">
      <div class="spread"><button class="nome" data-act="apri-scheda" data-id="${esc(p.id)}"><span>${esc(p.nome)}</span>
        <span class="small">${p.stato === "gestito" ? "senza app · VP dalla mappa" : sp.g === 0 ? "ha aggiornato oggi" : `ultimo aggiornamento ${plur(sp.g, "giorno", "giorni")} fa`}</span></button>
        ${e ? `<span class="pill ${e.cl}">${e.nome}</span>` : `<span class="pill ${sp.cl}">${sp.txt}</span>`}</div>
      ${p.stato === "gestito" ? "" : `<p class="small" style="margin:2px 0 0">${rigaObiettivoDi(p.id)}</p>`}
      ${righe.map(x => `<div class="obiettivo${debole === x.k ? " debole" : ""}"><div class="spread"><span>${x.nome} <span class="small">${x.nota}</span></span>
        <span class="num">${x.v == null ? "—" : num(x.v)} / ${num(x.ob)}</span></div>
        <div class="bar${x.v != null && x.v >= x.ob ? " fatto" : ""}"><i style="width:${Math.min(100, x.ob && x.v ? Math.round(x.v / x.ob * 100) : 0)}%"></i></div></div>`).join("")}
      ${p.stato === "gestito" ? "" : vNumeriLista(chiediNumeriLista(p.id))}
    </li>` };
  }).sort((a, b) => a.ordine - b.ordine || a.p.nome.localeCompare(b.p.nome));
  return `<div class="card">
    <div class="spread"><span class="con-aiuto"><span class="eyebrow">Preferiti</span>${aiutoBtn("preferiti")}</span><span class="small">${l.length === 1 ? "1 persona" : `${l.length} persone`}</span></div>
    ${aiutoTesto("preferiti", `Le persone che segui da vicino (le aggiungi o togli con ★ nella loro scheda). Per ognuna: contatti e piani delle
      ultime 4 settimane rispetto al suo obiettivo, e VP del mese rispetto al suo obiettivo del mese. In colore la parte che
      manca.`)}
    <ul class="preferiti">${schede.map(x => x.html).join("")}</ul>
  </div>`;
}

/* ---- Scheda partner ---- */
function inseritoDa(a, p){
  if(!a.inserito_da || a.inserito_da === p.id) return "";
  if(a.inserito_da === st.profilo.id) return "inserito da te";
  const n = nomeDi(a.inserito_da);
  return n ? `inserito da ${n}` : "inserito dalla sua upline";
}
/* ---- Fissa una chiamata: evento di calendario (.ics) e messaggio WhatsApp neutro ---- */
const GIORNI_SETT = ["domenica","lunedì","martedì","mercoledì","giovedì","venerdì","sabato"];
function quandoIt(d, ora){
  const g = new Date(d + "T00:00:00Z").getUTCDay();
  return `${GIORNI_SETT[g]} ${dataIt(d)} alle ${ora}`;
}
function testoChiamata(nome, d, ora){ return `Ciao ${nomeSaluto(nome)}, ci sentiamo ${quandoIt(d, ora)}?`; }
function icsTesto(t){ return String(t || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
function icsUtc(dt){ return dt.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }
/* L'ora è quella del telefono: chi la fissa e il calendario stanno sullo stesso telefono. */
function creaIcs({ nome, data, ora, minuti, avviso, note }){
  const inizio = new Date(`${data}T${ora}:00`), fine = new Date(inizio.getTime() + minuti * 60000);
  const titolo = `Chiamata con ${nome}`;
  const righe = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//A&S//Growup Team//IT", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", `UID:${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}@growup-team`,
    `DTSTAMP:${icsUtc(new Date())}`, `DTSTART:${icsUtc(inizio)}`, `DTEND:${icsUtc(fine)}`,
    `SUMMARY:${icsTesto(titolo)}`].concat(note ? [`DESCRIPTION:${icsTesto(note)}`] : [],
    avviso ? ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsTesto(titolo)}`, `TRIGGER:-PT${avviso}M`, "END:VALARM"] : [],
    ["END:VEVENT", "END:VCALENDAR"]);
  return righe.join("\r\n") + "\r\n";
}
function scaricaIcs(testo, nome){
  const url = URL.createObjectURL(new Blob([testo], { type:"text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = "chiamata-" + String(nome).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString(36).slice(-5) + ".ics";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
/* Su Android Chrome non lascia aprire da una pagina web la scelta dell'app di calendario: si apre Google Calendar
   con la chiamata già compilata (basta "Salva"); per gli altri calendari c'è il file .ics. */
function suAndroid(){ return /Android/i.test(navigator.userAgent); }
function suIos(){ return /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); }
function vaiA(u, nuova){ (window.GROWUP_VAI || (x => { if(nuova) window.open(x, "_blank", "noopener"); else location.href = x; }))(u); }
function googleCalendar({ nome, data, ora, minuti, note }){
  const inizio = new Date(`${data}T${ora}:00`), fine = new Date(inizio.getTime() + minuti * 60000);
  return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(`Chiamata con ${nome}`)
    + "&dates=" + icsUtc(inizio) + "/" + icsUtc(fine) + (note ? "&details=" + encodeURIComponent(note) : "");
}
/* Su iPhone il file si apre direttamente nella schermata "Aggiungi al calendario", senza scaricarlo */
function apriIcs(testo, nome){
  if(!suIos()) return scaricaIcs(testo, nome);
  vaiA(URL.createObjectURL(new Blob([testo], { type:"text/calendar;charset=utf-8" })));
}
function datiChiamata(f){
  return { data:f.data.value, ora:f.ora.value, minuti:Number(f.durata.value) || 30, avviso:f.avviso ? Number(f.avviso.value) || 0 : 30, note:f.note.value.trim() };
}
function erroreChiamata(c){
  if(!c.data || !c.ora) return "Scegli giorno e ora.";
  if(new Date(`${c.data}T${c.ora}:00`).getTime() < Date.now() - 60000) return "Il giorno e l'ora sono già passati.";
  return "";
}

/* Questo mese fino a oggi e il mese prima intero, uno accanto all'altro. Solo i dati, nessun confronto «allo stesso giorno». */
function confrontoMese(pid){
  const m = meseDi(oggi()), mp = mesePrecedente();
  const att = st.gruppo4.att.filter(a => a.partner_id === pid);
  const conta = (dal, al) => {
    const l = att.filter(a => a.data >= dal && a.data <= al);
    const q = tipo => somma(l.filter(a => a.tipo === tipo), "quantita");
    return { contatti:q("contatto"), piani:q("piano"), clienti:q("cliente") };
  };
  const ora = conta(m + "-01", oggi()), prima = conta(mp + "-01", mp + "-31");
  const r = rigaDi(st.riep, pid) || {}, rp = rigaDi(st.riepPrec, pid) || {};
  return { m, mp, righe: [
    { nome:"Contatti", ora:ora.contatti, prima:prima.contatti },
    { nome:"Piani", ora:ora.piani, prima:prima.piani },
    { nome:"Nuovi clienti", ora:ora.clienti, prima:prima.clienti },
    /* 063: i VP sono quelli della mappa del mese, per tutti (senza mappa: —) */
    { nome:"VP personali", ora:nOnull(r.vp_personali), prima:nOnull(rp.vp_personali) },
    { nome:"VP di gruppo", ora:nOnull(r.vp_gruppo), prima:nOnull(rp.vp_gruppo) },
    { nome:"Linee attive", ora:nOnull(r.linee_attive), prima:nOnull(rp.linee_attive) }
  ]};
}
function nOnull(v){ return v == null ? null : Number(v) || 0; }
/* la data della mappa del mese di una persona che vedo (la mappa che vale in quel momento, anche importata da sopra) */
function testoMappaDi(pid, m){
  m = m || meseDi(oggi());
  if(pid === st.profilo.id) return testoMappa(m);
  const d = st.dateMappe && st.dateMappe.get(pid + "|" + m);
  return testoMappa(m, d ? { dati_al:d } : null);
}
function vConfronto(p){
  const c = confrontoMese(p.id);
  const breve = m => MESI[Number(m.slice(5, 7)) - 1].slice(0, 3);
  return `<div class="card">
    <span class="con-aiuto"><span class="eyebrow">Questo mese e il mese prima</span>${aiutoBtn("confronto")}</span>
    ${aiutoTesto("confronto", `Questo mese fino a oggi e, accanto, il totale di tutto il mese prima. I VP sono quelli della mappa Amway di ogni mese.`)}
    <table class="confronto">
      <thead><tr><th></th><th>${breve(c.m)}<br><span>fino a oggi</span></th><th>${breve(c.mp)}<br><span>totale</span></th></tr></thead>
      <tbody>${c.righe.map(x => `<tr><td>${x.nome}</td><td class="num">${x.ora == null ? "—" : num(x.ora)}</td><td class="num faint">${x.prima == null ? "—" : num(x.prima)}</td></tr>`).join("")}</tbody>
    </table>
  </div>`;
}
/* ---- 072: la fotografia dei mesi chiusi (2 dicembre 2026, richiesta di Stefano) ----
   In Gruppo → La mia struttura, accanto al titolo, un selettore: «Questo mese» e i mesi chiusi che hanno la fotografia
   (fotografie_mie). In un mese chiuso la struttura com'era nella mappa Amway (fotografia_mese: io e la parte sotto di me, mai
   l'upline né altre linee), con la fascia neutra in cima. Tutto in sola lettura: niente Invita, Importa, numeri a mano o
   azioni; le schede si aprono con i dati della fotografia. Contrai/Espandi tutto, la ricerca e i colori della profondità come
   nella vista di sempre; i gruppi chiusi della fotografia non toccano quelli di questo mese. */
function fotoAttiva(){ return !!(st.foto && st.foto.mese); }
function meseFotoTesto(mese){ const t = nomeMese(String(mese).slice(0, 7)); return t.charAt(0).toUpperCase() + t.slice(1); }
function vSceltaMese(){
  const l = st.fotoMesi || [];
  if(!l.length) return "";
  const scelto = st.confronto ? "confronta" : fotoAttiva() ? st.foto.mese : "";
  return `<select id="mese-struttura" class="mese-struttura" aria-label="Il mese della struttura">
      <option value=""${scelto ? "" : " selected"}>Questo mese</option>${l.map(x =>
      `<option value="${esc(x.mese)}"${x.mese === scelto ? " selected" : ""}>${esc(meseFotoTesto(x.mese))}</option>`).join("")}${l.length > 1
      ? `<option value="confronta"${scelto === "confronta" ? " selected" : ""}>Confronta mesi…</option>` : ""}</select>`;
}
function vFasciaFoto(){
  const f = st.foto;
  return `<div class="fascia-foto" role="status"><span class="fascia-testo"><span aria-hidden="true">🕘</span> ${esc(meseFotoTesto(f.mese))}${f.dati_al
      ? ` · mappa ${esc(delGiorno(f.dati_al))}` : ""} · non modificabile</span>
    <button class="btn small" data-act="foto-esci">Torna a questo mese</button></div>`;
}
/* i numeri di una riga della fotografia, come numeriRiga; le linee attive sono le frontali con i VP della soglia */
function figliFoto(cod){ return ((st.foto && st.foto.righe) || []).filter(x => x.sponsor === cod); }
function lineeAttiveFoto(r){ return figliFoto(r.codice).filter(x => Number(x.vpg) >= soglia()).length; }
function numeriFoto(r){
  if(r.vpp == null && r.vpg == null) return "senza numeri nella mappa";
  return numeriRiga({ vp_personali:Number(r.vpp) || 0, vp_gruppo:Number(r.vpg) || 0, linee_attive:lineeAttiveFoto(r) });
}
function vStrutturaFoto(){
  const f = st.foto, righe = f.righe || [], io = righe.find(r => r.livello === 1);
  const testa = `<div class="spread titolo-struttura"><span class="eyebrow">La mia struttura</span>${vSceltaMese()}</div>`;
  if(f.caricamento) return `<div class="card">${testa}<p class="muted" style="margin:8px 0 0">Carico la fotografia…</p></div>`;
  if(!io) return `<div class="card">${testa}<p class="muted" style="margin:8px 0 0">${f.errore ? esc(f.errore) : "In questa fotografia non ci sei."}</p></div>`;
  /* l'albero in ordine, come alberoSotto: path = chi sta sopra (io compreso) */
  const tutte = [];
  const giro = (cod, path) => { for(const r of figliFoto(cod)){ tutte.push({ r, path }); giro(r.codice, path.concat([r.codice])); } };
  giro(io.codice, [io.codice]);
  const chiusoIo = st.chiusi.has(io.codice);
  const frontaliConGruppo = tutte.filter(x => x.path.length === 1 && tutte.some(y => y.path.includes(x.r.codice))).map(x => x.r.codice);
  const contratto = frontaliConGruppo.length > 0 && !chiusoIo && frontaliConGruppo.every(c => st.chiusi.has(c));
  const btnTutto = frontaliConGruppo.length ? `<button class="btn small ghost tutto-struttura" data-act="struttura-tutto"
      data-ids="${esc(frontaliConGruppo.join(" "))}" aria-pressed="${contratto}">${contratto ? "Espandi tutto" : "Contrai tutto"}</button>` : "";
  return `<div class="card struttura-foto">
    ${testa}
    ${btnTutto ? `<div class="importa-struttura">${btnTutto}</div>` : ""}
    ${tutte.length > 1 ? `<input type="search" id="cerca-struttura" class="cerca" placeholder="Cerca un nome in questa fotografia…"
        autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Cerca un nome in questa fotografia" value="${esc(st.cerca || "")}">
      <p class="small" id="cerca-esito" aria-live="polite" style="margin:6px 0 0"></p>` : ""}
    <ul class="albero struttura">
      <li class="liv io" style="--rientro:0px" data-id="${esc(io.codice)}" data-path="" data-nome="${esc(senzaAccenti(io.nome))}">
        <span class="livello l0" title="Livello 1">1</span>
        <div class="nome"><span>${esc(io.nome)}</span><span class="small">${numeriFoto(io)}</span></div>
        ${tutte.length ? `<button class="piega" data-act="piega" data-id="${esc(io.codice)}" data-quanti="${tutte.length}" aria-expanded="${!chiusoIo}"
          aria-label="${chiusoIo ? "Mostra" : "Nascondi"} il tuo gruppo">${chiusoIo ? "▸" : "▾"} ${tutte.length}</button>` : ""}</li>
      ${tutte.map(({ r, path }) => {
        const quanti = tutte.filter(x => x.path.includes(r.codice)).length, chiuso = st.chiusi.has(r.codice), piegato = path.some(c => st.chiusi.has(c));
        return `<li class="liv${piegato ? " piegato" : ""}" style="--rientro:${Math.min(path.length, 4) * 10}px"
          data-id="${esc(r.codice)}" data-path="${esc(path.join(" "))}" data-nome="${esc(senzaAccenti(r.nome))}">
        <span class="livello l${(r.livello - 2) % 5 + 1}" title="Livello ${r.livello}">${r.livello}</span>
        <div class="nome"><button class="nome-apri" data-act="apri-scheda-foto" data-id="${esc(r.codice)}">
          <span>${esc(r.nome)}</span><span class="small">${numeriFoto(r)}</span></button></div>
        ${quanti ? `<button class="piega" data-act="piega" data-id="${esc(r.codice)}" data-quanti="${quanti}" aria-expanded="${!chiuso}"
          aria-label="${chiuso ? "Mostra" : "Nascondi"} il gruppo di ${esc(r.nome)}">${chiuso ? "▸" : "▾"} ${quanti}</button>` : ""}</li>`; }).join("")}
    </ul>
    ${tutte.length ? "" : `<p class="muted" style="margin:8px 0 0">In questa fotografia nessuno sotto di te.</p>`}
  </div>`;
}
/* la scheda di una persona nel mese chiuso: solo i dati della fotografia, in sola lettura */
function vSchedaFoto(){
  const righe = st.foto.righe || [], perCod = new Map(righe.map(x => [x.codice, x])), r = perCod.get(st.fotoSchedaCod);
  const nav = st.schedaPila.length ? `<div class="spread"><button class="btn link" data-act="scheda-indietro" style="padding:0">‹ Indietro</button>
    <button class="btn link" data-act="scheda-chiudi" style="padding:0">${nomePartenza()}</button></div>`
    : `<button class="btn link" data-act="scheda-chiudi" style="padding:0">‹ ${nomePartenza()}</button>`;
  if(!r) return `${nav}${vFasciaFoto()}<p class="muted">Non è in questa fotografia.</p>`;
  const catena = [];
  for(let x = r, n = 0; x && x.livello > 1 && n < 200; x = perCod.get(x.sponsor), n++) catena.unshift({ id:x.codice, nome:x.nome });
  const figli = figliFoto(r.codice);
  return `${nav}
  ${vFasciaFoto()}
  <div class="card scheda-foto">
    <h2>${esc(r.nome)}</h2>
    ${vPosizione(r.codice, catena.length ? catena : null, "apri-scheda-foto")}
    <p class="small" style="margin:6px 0 0">Codice Amway <b>${esc(r.codice)}</b></p>
    <div class="dati-scheda">
      <div><span class="small">VP personali</span><b class="num">${r.vpp == null ? "—" : num(r.vpp)}</b></div>
      <div><span class="small">VP di gruppo</span><b class="num">${r.vpg == null ? "—" : num(r.vpg)}</b></div>
      <div><span class="small">Linee attive</span><b class="num">${lineeAttiveFoto(r)}</b></div>
      <div><span class="small">Percentuale</span><b class="num">${r.percentuale ? r.percentuale + "%" : "–"}</b></div>
    </div>
    <p class="nota mappa-scheda" style="margin:6px 0 0">VP: mappa ${esc(delGiorno(r.dati_al))}${r.linee_nascoste
      ? ". Linee non visibili nella mappa (il suo gruppo Amway non lo mostra)" : ""}.</p>
    ${figli.length ? `<p class="small" style="margin:12px 0 0"><b>Le sue linee frontali</b> · VP di gruppo di ogni linea, dalla mappa Amway</p>
    <ul class="linee">${figli.map(x => `<li><button class="grow nome-linea" data-act="apri-scheda-foto" data-id="${esc(x.codice)}">${esc(x.nome)} ›</button>
      <span class="num ${Number(x.vpg) >= soglia() ? "" : "faint"}">${num(Number(x.vpg) || 0)} VP</span></li>`).join("")}</ul>` : ""}
  </div>`;
}
/* ---- Il confronto dei mesi chiusi (2 dicembre 2026, scelta di Stefano: proposta A) ----
   Dal selettore del mese, «Confronta mesi…»: si scelgono fino a 3 mesi chiusi con la fotografia (all'inizio gli ultimi 3).
   Una tabella: ogni persona una riga (io in cima, poi nell'ordine della struttura del mese più recente), ogni mese una colonna
   con VP di gruppo (▲▼ rispetto al mese prima scelto), VP personali e percentuale. «—» = non era in quella mappa. Sotto il nome
   «nuovo a …», «a … sotto …» (se lo sponsor era un altro) o «non c'è a …». Solo dati delle fotografie (fotografia_mese: io e la
   parte sotto di me): mai l'upline, sola lettura, nessuna lettura in più oltre alle fotografie scelte. */
const CONFRONTO_MAX = 3;
async function apriConfronto(){
  const l = (st.fotoMesi || []).map(x => x.mese).sort();
  if(l.length < 2) return;
  esciFoto();
  st.confronto = { scelti:l.slice(-CONFRONTO_MAX), cache:{}, errore:"" };
  render(); await caricaConfronto();
}
async function caricaConfronto(){
  const c = st.confronto;
  if(!c) return;
  for(const m of c.scelti) if(!c.cache[m]){
    try{ c.cache[m] = await api.fotografia(m) || []; }
    catch(e){ c.errore = messaggio(e); }
    if(st.confronto !== c) return;
  }
  render();
}
function vConfrontoMesi(){
  const c = st.confronto, l = (st.fotoMesi || []).map(x => x.mese).sort(), scelti = c.scelti;
  const breve = m => MESI[Number(m.slice(5, 7)) - 1].slice(0, 3).replace(/^./, x => x.toUpperCase());
  const lungo = m => MESI[Number(m.slice(5, 7)) - 1];
  const fascia = `<div class="fascia-foto" role="status"><span class="fascia-testo"><span aria-hidden="true">🕘</span> Confronto · mappe dei mesi chiusi · non modificabili</span>
    <button class="btn small" data-act="foto-esci">Torna a questo mese</button></div>`;
  const chips = `<div class="row filtri scelte-rapide confronto-mesi" style="gap:6px">${l.map(m => { const on = scelti.includes(m), pieno = !on && scelti.length >= CONFRONTO_MAX;
      return `<button class="btn small${on ? " on" : ""}" data-act="confronto-mese" data-mese="${esc(m)}" aria-pressed="${on}"${pieno ? " disabled" : ""}>${esc(meseFotoTesto(m))}</button>`; }).join("")}</div>`;
  const testa = `<div class="card confronto">
    <div class="spread titolo-struttura"><span class="eyebrow">La mia struttura</span>${vSceltaMese()}</div>
    ${chips}
    <p class="small" style="margin:6px 0 0">Scegli fino a 3 mesi chiusi.${scelti.length >= CONFRONTO_MAX ? " Per sceglierne un altro, togline uno." : ""}
      In ogni colonna: VP di gruppo, VP personali e percentuale.</p>`;
  if(scelti.some(m => !c.cache[m])) return `${fascia}${testa}<p class="muted" style="margin:10px 0 0">${c.errore ? esc(c.errore) : "Carico le fotografie…"}</p></div>`;
  /* le persone: l'ordine dell'albero di ogni mese, dal più recente; chi c'era solo prima va in fondo */
  const ordine = [], visti = new Set(), dati = new Map();
  for(const m of scelti){ const per = new Map(); for(const x of c.cache[m]) per.set(x.codice, x); dati.set(m, per); }
  for(const m of scelti.slice().reverse()){
    const righe = c.cache[m], io = righe.find(x => x.livello === 1);
    const giro = (cod, n) => { if(n > 200) return; for(const x of righe.filter(y => y.sponsor === cod)){ if(!visti.has(x.codice)){ visti.add(x.codice); ordine.push(x.codice); } giro(x.codice, n + 1); } };
    if(io && !visti.has(io.codice)){ visti.add(io.codice); ordine.unshift(io.codice); }
    if(io) giro(io.codice, 0);
  }
  const nomeDiCod = cod => { for(const m of scelti.slice().reverse()){ const x = dati.get(m).get(cod); if(x) return x.nome; } return ""; };
  const ultimo = scelti[scelti.length - 1];
  const righe = ordine.map(cod => {
    const per = scelti.map(m => dati.get(m).get(cod) || null), ultima = per.slice().reverse().find(Boolean);
    const note = [];
    const primo = per.findIndex(Boolean);
    if(primo > 0) note.push(`nuovo a ${lungo(scelti[primo])}`);
    if(!per[per.length - 1]) note.push(`non c'è a ${lungo(ultimo)}`);
    const spUltimo = ultima.sponsor;
    per.forEach((x, i) => { if(x && x.livello > 1 && ultima.livello > 1 && x.sponsor !== spUltimo && note.length < 2)
      note.push(`a ${lungo(scelti[i])} sotto ${nomeDiCod(x.sponsor) || "un altro"}`); });
    const celle = per.map((x, i) => {
      if(!x) return `<span class="cella vuota" aria-label="non era nella mappa">—</span>`;
      const prima = per[i - 1], d = prima && x.vpg != null && prima.vpg != null ? Number(x.vpg) - Number(prima.vpg) : 0;
      return `<span class="cella"><b class="num">${x.vpg == null ? "—" : num(x.vpg)}${d ? ` <i class="${d > 0 ? "su" : "giu"}" aria-label="${d > 0 ? "salito" : "sceso"} di ${num(Math.abs(d))}">${d > 0 ? "▲" : "▼"}</i>` : ""}</b>
        <span class="small">pers. ${x.vpp == null ? "—" : num(x.vpp)}</span><span class="small">${x.percentuale ? x.percentuale + "%" : "0%"}</span></span>`; });
    return `<li class="riga-confronto" style="--rientro:${Math.min(ultima.livello - 1, 3) * 8}px">
      <span class="chi"><span class="livello ${ultima.livello === 1 ? "l0" : "l" + ((ultima.livello - 2) % 5 + 1)}" title="Livello ${ultima.livello}">${ultima.livello}</span>
        <span class="chi-nome"><b>${ultima.livello === 1 ? "Tu" : esc(ultima.nome)}</b>${note.length ? `<span class="small">${esc(note.join(" · "))}</span>` : ""}</span></span>
      <span class="celle">${celle.join("")}</span></li>`; });
  return `${fascia}${testa}
    <div class="tabella-confronto" style="--mesi:${scelti.length}">
      <div class="testa-confronto">${scelti.map(m => `<span>${esc(breve(m))} ${esc(m.slice(2, 4))}</span>`).join("")}</div>
      <ul class="confronto-l">${righe.join("")}</ul>
    </div>
    <p class="nota" style="margin:8px 0 0">In ogni mese: VP di gruppo (▲▼ rispetto al mese prima scelto), VP personali e percentuale. «—» = non era nella mappa di quel mese.</p>
  </div>`;
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { CONFRONTO_MAX });
async function scegliMeseFoto(mese){
  if(!mese){ esciFoto(); render(); return; }
  const x = (st.fotoMesi || []).find(y => y.mese === mese);
  if(!x) return;
  /* i gruppi chiusi della fotografia stanno a parte: tornando a questo mese tornano quelli di prima */
  if(!fotoAttiva()){ st.chiusiPrimaFoto = st.chiusi; st.espansiPrimaFoto = st.espansi; st.cercaPrimaFoto = st.cerca; }
  st.chiusi = new Set(); st.espansi = new Set(); st.cerca = "";
  st.foto = { mese, dati_al:x.dati_al, righe:[], caricamento:true }; st.fotoSchedaCod = null; st.schedaPila = [];
  render();
  try{
    const righe = await api.fotografia(mese) || [];
    if(!st.foto || st.foto.mese !== mese) return;
    const io = righe.find(r => r.livello === 1);
    Object.assign(st.foto, { righe, caricamento:false, dati_al:io ? io.dati_al : st.foto.dati_al });
  }catch(e){ if(st.foto && st.foto.mese === mese) Object.assign(st.foto, { caricamento:false, errore:messaggio(e) }); }
  render();
}
function esciFoto(){
  if(!st.foto) return;
  st.chiusi = st.chiusiPrimaFoto || new Set(); st.espansi = st.espansiPrimaFoto || new Set(); st.cerca = st.cercaPrimaFoto || "";
  st.chiusiPrimaFoto = st.espansiPrimaFoto = st.cercaPrimaFoto = null;
  st.foto = null; st.fotoSchedaCod = null;
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { fotoAttiva });

/* La scheda del partner: in che linea è (2 dicembre 2026, richiesta di Stefano). Tutto dalla struttura già caricata
   (st.struttura, la stessa di «La mia struttura»): nessuna lettura nuova dal database. Si parte sempre da chi guarda:
   la catena si ferma a me, quindi l'upline non compare mai. */
/* [frontale, …, p]: la strada da me a p; null se p non ha un posto sotto di me */
function catenaDaMe(p){
  const perId = new Map(st.struttura.map(x => [x.id, x])), c = [p];
  if(!p || p.id === st.profilo.id) return null;
  for(let s = p.sponsor_id, n = 0; s && n < 200; n++){
    if(s === st.profilo.id) return c.reverse();
    const x = perId.get(s);
    if(!x) return null;
    c.push(x); s = x.sponsor_id;
  }
  return null;
}
/* più di 3 nomi dopo «Tu»: Tu › frontale › … › ultimi due (sta su una riga a 360 px) */
const PERCORSO_MAX = 3;
function vPosizioneScheda(p){ return vPosizione(p.id, catenaDaMe(p), "apri-scheda"); }
/* la riga della posizione e la strada da «Tu»: c = [frontale, …, la persona] ({ id, nome }); act = l'azione dei nomi
   (apri-scheda, o apri-scheda-foto nei mesi chiusi) */
function vPosizione(pid, c, act){
  if(!c) return `<p class="posizione-scheda small">In attesa della mappa · ancora senza posto</p>`;
  const p = { id:pid };
  const livello = c.length + 1;   // 1 sei tu, 2 i tuoi frontali: come in «La mia struttura»
  const cerchio = `<span class="livello l${(livello - 2) % 5 + 1}" title="Livello ${livello}" aria-hidden="true">${livello}</span>`;
  const testo = c.length === 1 ? "Prima linea" : `Linea di ${esc(c[0].nome)} · ${livello}° livello`;
  const nome = x => x.id === p.id ? `<b class="qui" aria-current="page">${esc(x.nome)}</b>`
    : `<button class="nome-percorso" data-act="${act}" data-id="${esc(x.id)}">${esc(x.nome)}</button>`;
  const sep = `<span class="sep" aria-hidden="true">›</span>`;
  const corto = c.length > PERCORSO_MAX;
  const pezzi = [`<span class="tu">Tu</span>`].concat(corto
    ? [nome(c[0]), `<span class="puntini-percorso" aria-hidden="true">…</span><span class="visually-hidden">${c.slice(1, -2).map(x => esc(x.nome)).join(", ")}</span>`,
       nome(c[c.length - 2]), nome(c[c.length - 1])]
    : c.map(nome));
  return `<p class="posizione-scheda small">${cerchio}<span>${testo}</span></p>
    <nav class="strada-scheda small" aria-label="La sua strada nella tua struttura">${pezzi.join(sep)}</nav>`;
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { catenaDaMe, vPosizioneScheda });
function vScheda(){
  const p = st.struttura.find(x => x.id === st.schedaId);
  if(!p) return `<p class="muted">Partner non trovato.</p>`;
  const r = rigaDi(st.riep, p.id) || {}, sp = statoDi(p);
  const sponsor = p.sponsor_id === st.profilo.id ? "te" : nomeDi(p.sponsor_id);
  const gestito = p.stato === "gestito";
  const m = meseDi(oggi());
  const recenti = st.attScheda.slice().sort((a, b) => a.inserito_il < b.inserito_il ? 1 : -1).slice(0, 12);
  const azioni = st.schedaTab === "azioni";   // ottimizzazione 3: la scheda si apre su «Numeri»
  /* scendendo lungo le linee: "‹ Indietro" torna alla scheda di prima, «‹ Oggi» (la sezione di partenza) chiude la scheda */
  return `${st.schedaPila.length ? `<div class="spread"><button class="btn link" data-act="scheda-indietro" style="padding:0">‹ Indietro</button>
    <button class="btn link" data-act="scheda-chiudi" style="padding:0">${nomePartenza()}</button></div>`
    : `<button class="btn link" data-act="scheda-chiudi" style="padding:0">‹ ${nomePartenza()}</button>`}
  ${vPerche(p.id)}
  <div class="card">
    <div class="spread"><h2>${esc(p.nome)}</h2><span class="row" style="gap:8px">
      <button class="stella${st.preferiti.has(p.id) ? " on" : ""}" data-act="preferito" data-id="${esc(p.id)}" aria-pressed="${st.preferiti.has(p.id)}"
        aria-label="${st.preferiti.has(p.id) ? "Togli dai preferiti" : "Aggiungi ai preferiti"}" title="Preferiti">${st.preferiti.has(p.id) ? "★" : "☆"}</button>
      ${etichetteAccesso(p)}<span class="pill ${sp.cl}">${sp.txt}</span></span></div>
    ${vPosizioneScheda(p)}
    <p class="small" style="margin:2px 0 0">${gestito ? "importata da te dal report Amway: la vedi solo tu; i suoi VP arrivano dalla mappa"
      : sp.g === 0 ? "ha aggiornato oggi" : `ultimo aggiornamento ${plur(sp.g, "giorno", "giorni")} fa`}</p>
    ${invitabile(p) ? `<button class="btn primary wide" style="margin-top:12px" data-act="invita-partner" data-id="${esc(p.id)}">Invitalo in Growup</button>` : ""}
    <div class="schede-scheda" role="tablist" aria-label="Scheda">
      <button role="tab" class="${azioni ? "" : "on"}" aria-selected="${!azioni}" data-act="scheda-tab" data-tab="numeri">Numeri</button>
      <button role="tab" class="${azioni ? "on" : ""}" aria-selected="${azioni}" data-act="scheda-tab" data-tab="azioni">Azioni</button></div>
  </div>
  ${azioni ? "" : `<div class="card">
    ${p.stato === "gestito" ? "" : `<p class="small" style="margin:0">${rigaObiettivoDi(p.id)}</p>`}
    ${vRubino(p.id)}
    ${vMesiArgentoScheda(p)}
    <p class="small" style="margin:6px 0 0">${p.codice_amway ? `Codice Amway <b>${esc(p.codice_amway)}</b>` : "Codice Amway non scritto"}
      ${st.profilo.is_admin && !gestito ? soloAdmin(`<button class="btn link small" data-act="codice" data-id="${esc(p.id)}" style="min-height:0;padding:0 4px">Correggi</button>`) : ""}</p>
    <div class="dati-scheda">
      <div><span class="small">VP personali</span><b class="num">${r.vp_personali == null ? "—" : num(r.vp_personali)}</b></div>
      <div><span class="small">VP di gruppo</span><b class="num">${r.vp_gruppo == null ? "—" : num(r.vp_gruppo)}</b></div>
      <div><span class="small">Linee attive</span><b class="num">${r.linee_attive == null ? "—" : r.linee_attive}</b></div>
      <div><span class="small">Percentuale</span><b class="num">${r.percentuale ? r.percentuale + "%" : "–"}</b></div>
    </div>
    <p class="nota mappa-scheda" style="margin:6px 0 0">VP: ${esc(testoMappaDi(p.id))}${r.linee_nascoste
      ? ". Linee non visibili nella mappa (il suo gruppo Amway non lo mostra): la qualifica non può contarle" : ""}.</p>
    ${(() => { const l = lineeDi(p.id, r);
      /* le linee frontali: chi è nella mia struttura si apre toccando il nome */
      return l.length ? `<p class="small" style="margin:12px 0 0"><b>Le sue linee frontali</b> · VP di gruppo di ogni linea${r.da_report ? ", dalla mappa Amway" : ""}</p>
      <ul class="linee">${l.map(x => { const apri = x.id && x.id !== p.id && st.struttura.some(y => y.id === x.id);
        return `<li>${apri ? `<button class="grow nome-linea" data-act="apri-scheda" data-id="${esc(x.id)}">${esc(x.nome)} ›</button>` : `<span class="grow">${esc(x.nome)}</span>`}
      <span class="num ${x.vp >= soglia() ? "" : "faint"}">${num(x.vp)} VP</span></li>`; }).join("")}</ul>` : ""; })()}
    <p class="small" style="margin:10px 0 0">Punto di partenza dichiarato: <b>${esc(testoPartenza(p))}</b></p>
    ${gestito ? "" : vNumeriLista(p.id)}
  </div>
  ${vPartenzaScheda(p)}
  ${vPercorsoManuale(p)}
  ${vAiutaQualificare(p)}
  ${vComeArrivarci(p.id, "lui")}
  ${vConfronto(p)}
  <button class="btn wide" style="margin-top:4px" data-act="apri-analisi" data-id="${esc(p.id)}">Analisi di ${esc(nomeSaluto(p.nome))} ›</button>
  ${vSeguimiScheda(p)}`}
  ${!azioni ? "" : `<button class="btn wide primary" style="margin:4px 0 12px" data-act="chiamata" data-id="${esc(p.id)}">Fissa una chiamata</button>
  ${gestito ? `<div class="card">
    <span class="con-aiuto"><span class="eyebrow">I suoi numeri · ${nomeMese(m)}</span>${aiutoBtn("gestito")}</span>
    ${aiutoTesto("gestito", `Questa persona non usa l'app: contatti, piani e clienti li scrivi tu con i pulsanti qui sotto. I suoi VP sono
      quelli della mappa Amway. Se vuole usare l'app, mandale il tuo link d'invito: entrando con il suo codice Amway ritrova il suo profilo.`)}
    <div class="griglia-azioni">
      <button class="btn" data-act="contatto">+ Contatto</button>
      <button class="btn" data-act="piano">+ Piano</button>
      <button class="btn" data-act="cliente">+ Cliente</button>
    </div>
    ${recenti.length ? `<ul class="oggi">${recenti.map(a => `<li>
      <span class="grow">${ETICHETTE[a.tipo]}${a.vp != null ? ` · <b>${a.tipo === "rettifica" ? vpFirmati(a.vp) : num(a.vp)} VP</b>` : ""}
        <br><span class="small">${dataIt(a.data)}${inseritoDa(a, p) ? " · " + esc(inseritoDa(a, p)) : ""}</span></span>
      ${String(a.id).startsWith("tmp") ? "" : `<button class="x" data-act="elimina" data-id="${esc(a.id)}" aria-label="Elimina">×</button>`}</li>`).join("")}</ul>`
      : `<p class="muted" style="margin:8px 0 0">Ancora niente questo mese.</p>`}
  </div>` : `<div class="card">
    <p class="small" style="margin:0">Usa l'app: contatti e piani li aggiorna lui; i VP arrivano dalla mappa.</p>
    ${st.profilo.is_admin ? `<div style="margin-top:12px">${soloAdmin(`<button class="btn wide" data-act="nuovo-link" data-id="${esc(p.id)}">Nuovo link personale</button>`, true)}</div>
      <p class="nota">Solo per chi ha perso il suo link: quello vecchio smette di funzionare e i suoi telefoni vanno ricollegati.</p>` : ""}
  </div>`}
  ${vSeguiNuovo(p)}
  ${vIscrizionePagata(p)}
  ${vAccessoScheda(p)}
  ${vPlatinoScheda(p)}
  <div class="card">
    <span class="con-aiuto"><span class="eyebrow">Struttura</span>${aiutoBtn("nascondi")}</span>
    ${aiutoTesto("nascondi", `Nascosta sparisce solo per te, e solo lei: chi sta sotto di lei resta visibile. I suoi VP contano lo stesso
      nei numeri personali e di gruppo. La rimetti quando vuoi da «Nascoste». Nell'app nessuno si cancella: la struttura
      rispecchia il report Amway.`)}
    ${p.fuori_report_dal ? `<p class="small" style="margin:6px 0 0"><span class="pill g">non più nel report</span> da ${nomeMese(meseDi(p.fuori_report_dal))}</p>` : ""}
    ${st.nascosti.has(p.id)
      ? `<button class="btn wide" style="margin-top:10px" data-act="mostra" data-id="${esc(p.id)}">Mostra di nuovo nella mia struttura</button>`
      : `<button class="btn wide" style="margin-top:10px" data-act="nascondi" data-id="${esc(p.id)}">Nascondi dalla mia struttura</button>`}
  </div>`}`;
}

/* 052: un Platino «nascosto» non usa l'app (quindi non importa) e la mappa non mostra il suo gruppo (linee nascoste);
   il suo gruppo è la parte di struttura sotto di lui */
function platinoNascosto(p){ const r = p && rigaDi(st.riep, p.id); return !!(p && p.stato === "gestito" && !p.fuori_report_dal && r && r.linee_nascoste); }
function areaPlatino(p){
  for(let s = p && st.struttura.find(x => x.id === p.sponsor_id), n = 0; s && n < 200; s = st.struttura.find(x => x.id === s.sponsor_id), n++)
    if(platinoNascosto(s)) return s;
  return null;
}
/* solo l'admin, e solo nel gruppo di un Platino nascosto: invitare sotto il Platino o inserire qualcuno sopra chi usa l'app */
function vPlatinoScheda(p){
  if(!st.profilo.is_admin || p.id === st.profilo.id) return "";
  if(platinoNascosto(p)) return `<div class="card platino-scheda">
    <span class="eyebrow">Gruppo di un Platino senza app</span>
    <p class="small" style="margin:6px 0 0">La tua mappa non mostra il gruppo di ${esc(nomeSaluto(p.nome))} e ${esc(nomeSaluto(p.nome))} non usa l'app.
      Puoi invitare una persona del suo gruppo: entra sotto di lui e importa subito la sua mappa.</p>
    <div style="margin-top:10px">${soloAdmin(`<button class="btn wide" data-act="invita-platino" data-sotto="${esc(p.id)}" data-titolo="${esc("sotto " + p.nome)}">Invita una persona del suo gruppo</button>`, true)}</div>
  </div>`;
  const pl = p.stato !== "gestito" ? areaPlatino(p) : null;
  if(pl) return `<div class="card platino-scheda">
    <span class="eyebrow">Gruppo di ${esc(pl.nome)} (Platino senza app)</span>
    <p class="small" style="margin:6px 0 0">Se tra ${esc(nomeSaluto(p.nome))} e ${p.sponsor_id === pl.id ? esc(nomeSaluto(pl.nome)) : "il suo sponsor"} c'è uno sponsor che vuole usare
      l'app, invitalo da qui: entra in mezzo e importa la sua mappa.</p>
    <div style="margin-top:10px">${soloAdmin(`<button class="btn wide" data-act="invita-platino" data-sopra="${esc(p.id)}" data-titolo="${esc("sopra " + p.nome)}">Inserisci lo sponsor sopra</button>`, true)}</div>
  </div>`;
  return "";
}

/* Da confermare: sponsor, upline e admin la possono togliere. Bloccare l'app: solo admin. */
function vAccessoScheda(p){
  const a = accessoDi(p);
  if(!a || p.id === st.profilo.id) return "";
  const togli = daConfermare(p), blocca = st.profilo.is_admin && !a.is_admin;
  if(!togli && !blocca && !a.bloccato_il) return "";
  return `<div class="card">
    <span class="eyebrow">Accesso all'app</span>
    ${togli ? `<p class="small" style="margin:6px 0 0"><span class="pill g">Da confermare</span> il suo codice Amway non è ancora comparso in un
      report mappe importato. Finché non lo è, puoi toglierla dalla struttura.</p>
      <button class="btn wide" style="margin-top:10px" data-act="togli-struttura" data-id="${esc(p.id)}">Togli dalla struttura</button>
      <p class="nota">Si cancellano il suo profilo e tutti i suoi dati, l'app sul suo telefono si blocca e con lo stesso codice Amway non può
        rientrare finché un admin non lo sblocca. Chi ha invitato passa sotto ${p.sponsor_id === st.profilo.id ? "di te" : "il suo sponsor"}.</p>` : ""}
    ${a.bloccato_il ? `<p class="small" style="margin:8px 0 0"><span class="pill r">Bloccato</span> l'app è bloccata dal ${dataIt(String(a.bloccato_il).slice(0, 10))}.</p>` : ""}
    ${blocca ? `<div style="margin-top:10px">${soloAdmin(`<button class="btn wide${a.bloccato_il ? "" : " ghost"}" data-act="blocca-app" data-id="${esc(p.id)}" data-blocca="${a.bloccato_il ? "" : "1"}">${a.bloccato_il ? "Sblocca l'app" : "Blocca l'app"}</button>`, true)}</div>
      <p class="nota">Chi è bloccato non vede più niente; i suoi dati restano e i suoi VP contano. Sponsor e upline vedono "Bloccato".</p>` : ""}
  </div>`;
}

/* I pulsanti per mandare un link: WhatsApp, Telegram e Copia */
function bottoniLink(link, testo){
  return `<div class="condividi">
      <a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(testo + "\n\n" + link)}">WhatsApp</a>
      <a class="btn tg" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(testo)}">Telegram</a>
      <button class="btn" data-act="copia-link" data-link="${esc(link)}">Copia link</button>
      ${navigator.share ? `<button class="btn" data-act="condividi">Altro…</button>` : ""}
    </div>
    <div class="linkbox">${esc(link)}</div>`;
}

/* Il messaggio d'invito: con il nome di chi invita e i tre passi per entrare, salvare il link e installare l'app */
function testoInvito(perChi){
  const n = nomeSaluto(st.profilo && st.profilo.nome), noi = / e /i.test(n);
  return `Ciao${perChi ? " " + nomeSaluto(perChi) : ""}! ${n ? `${noi ? "Siamo" : "Sono"} ${n}: ` : ""}${noi ? "ti mandiamo" : "ti mando"} Growup, l'app del nostro gruppo A&S `
       + `per pianificare la settimana e seguire il percorso fino ad Argento.\n\n`
       + `1. Apri il link qui sotto: è solo per te e vale 7 giorni. Scegli la tua qualifica: in un minuto sei dentro, senza registrazione.\n`
       + `2. L'app ti dà il tuo link personale: mandalo a te stesso su WhatsApp e tienilo, è la tua chiave.\n`
       + `3. Installa l'app: su Android menu ⋮ → Installa app; su iPhone Condividi → Aggiungi alla schermata Home.`;
}
/* 041: invita chi è nella mappa (o un admin); chi è ancora in attesa no */
/* 10 dicembre 2026 (scelta di Stefano): si invita in Growup solo dalla scheda del Gruppo di una persona della propria mappa
   che non usa l'app, con il nome e il codice Amway della mappa. Così chi sponsorizza deve importare le mappe per invitare.
   (Restano solo per l'admin gli inviti nel gruppo di un Platino senza app, vPlatinoScheda.) */
function invitabile(p){ return !!(p && p.stato === "gestito" && !p.fuori_report_dal && p.codice_amway && p.id !== st.profilo.id && possoInvitare()); }
function possoInvitare(){
  const p = st.profilo, a = p && st.accessi ? st.accessi.get(p.id) : null;   // la conferma può arrivare dopo l'ingresso (import)
  return !!(p && (p.is_admin || p.confermato_il || (a && a.confermato_il)));
}
function giornoDi(iso){ return fmtGiorno.format(new Date(iso)); }
/* «I tuoi inviti» (11 dicembre 2026, scelta di Stefano): solo gli inviti che servono ancora. Gli aperti; gli scaduti per 7
   giorni dopo la scadenza (con «Rigenera» e la × che li toglie), poi spariscono da soli. Annullati e usati non si vedono più
   (nel database restano: un link annullato continua a essere rifiutato; chi è entrato rientra con il suo link personale).
   Uno scaduto non si vede se per la stessa persona (stesso codice Amway) c'è un invito più recente, in qualsiasi stato: così,
   annullando quello nuovo, il nome sparisce davvero e non torna fuori lo scaduto di prima. */
const INVITO_SCADUTO_GIORNI = 7;
function invitoAperto(x){ return !!x && !x.usato_il && !x.annullato_il && Date.parse(x.scade_il) > Date.now(); }
function invitoScadutoDaMostrare(x){
  return !!x && !x.usato_il && !x.annullato_il && Date.parse(x.scade_il) <= Date.now()
    && Date.now() - Date.parse(x.scade_il) < INVITO_SCADUTO_GIORNI * 864e5;
}
function invitiDaMostrare(){
  const miei = st.invitiMiei || [];
  return miei.filter(x => invitoAperto(x) || (invitoScadutoDaMostrare(x)
    && !miei.some(y => y !== x && y.codice_amway === x.codice_amway && Date.parse(y.creato_il) > Date.parse(x.creato_il))));
}
/* l'invito aperto che ho già fatto a questo codice Amway (B+: «Invitalo in Growup» lo rigenera invece di farne un altro) */
/* «al 15 dicembre», «all'8 dicembre», «al 1° dicembre»; «il 15 dicembre», «l'8 dicembre», «il 1° dicembre»; «dal 9 dicembre»,
   «dall'8 dicembre», «dal 1° dicembre» */
function prepGiorno(d, art){ const t = dataIt(d), n = parseInt(t, 10);
  return n === 1 ? `${art} 1°${t.slice(1)}` : n === 8 || n === 11 ? `${{ il:"l", al:"all", dal:"dall" }[art]}'${t}` : `${art} ${t}`; }
function mioInvitoAperto(codice){ return codice ? (st.invitiMiei || []).find(x => x.codice_amway === codice && invitoAperto(x)) || null : null; }
async function togliInvito(x, msg){
  const prima = x.annullato_il;
  x.annullato_il = new Date().toISOString(); render();
  try{ await api.annullaInvito(x.id); toast(msg); }
  catch(e){ x.annullato_il = prima; render(); toast(messaggio(e)); return; }
  try{ st.invitiMiei = await api.inviti() || []; render(); }catch(e){}
}
async function rigeneraInvito(x){
  if(!confirm(`Creare un link nuovo per ${x.nome}? Quello vecchio smette di funzionare; il nuovo vale 7 giorni.`)) return;
  try{
    const r = await api.rigeneraInvito(x.id);
    st.invitoFatto = { nome:x.nome, codice:r.codice, scade_il:r.scade_il }; st.sheet = "invito-link";
    st.invitiMiei = await api.inviti() || []; render();
  }catch(e){ toast(messaggioInvita(e)); }
}
function rigaInvito(x){
  const aperto = invitoAperto(x);
  return `<li class="riga-invito"><span class="grow"><b>${esc(x.nome)}</b><br><span class="small">${esc(x.codice_amway)} · ${aperto
      ? esc(`Aperto fino ${prepGiorno(giornoDi(x.scade_il), "al")}`) : esc(`Scaduto ${prepGiorno(giornoDi(x.scade_il), "il")}`)}</span></span>
    <span class="invito-azioni">${aperto ? `<button class="btn small" data-act="rigenera-invito" data-id="${esc(x.id)}">Nuovo link</button>
      <button class="btn small ghost" data-act="annulla-invito" data-id="${esc(x.id)}">Annulla</button>`
    : `<button class="btn small" data-act="rigenera-invito" data-id="${esc(x.id)}">Rigenera</button>
      <button class="x" data-act="togli-invito" data-id="${esc(x.id)}" aria-label="Togli l'invito scaduto di ${esc(x.nome)}">×</button>`}</span></li>`;
}
/* ---- Versione semplificata (punto 3): nel Gruppo restano gli inviti e una frase (dal 10 dicembre 2026 si invita dalla scheda); struttura, preferiti, in attesa e storico
   del gruppo non si vedono. Con almeno un partner sotto (nella mappa, in attesa della mappa o un suo nuovo in partenza) il
   Gruppo si vede intero. ---- */
function haPartnerSotto(){ return figli(st.profilo.id).length > 0 || (st.inAttesa || []).length > 0 || (st.partenze || []).length > 0; }
function gruppoSemplice(){ return versioneSemplice() && !haPartnerSotto(); }
function vGruppoSemplice(){
  return `<div class="card tight gruppo-semplice"><p style="margin:0">Qui vedrai le persone del tuo gruppo quando importi la tua mappa:
    le inviti in Growup dalla loro scheda.</p></div>
  ${vInvita()}`;
}
function vInvita(){
  const miei = invitiDaMostrare();
  return `<div class="card invita">
    <span class="con-aiuto"><span class="eyebrow">Inviti in Growup</span>${aiutoBtn("invita")}</span>
    ${aiutoTesto("invita", `In Growup si entra solo su invito, e si invita solo chi è nella tua mappa importata: apri la sua scheda
      nel Gruppo e tocca «Invitalo in Growup». L'app ti dà un link solo per lei, che vale una volta e per 7 giorni.`)}
    <p class="small" style="margin:4px 0 0">${possoInvitare() ? "Per invitare una persona apri la sua scheda qui nel Gruppo e tocca «Invitalo in Growup»."
      : "Potrai invitare quando una mappa importata ti avrà messo al tuo posto nella struttura."}</p>
    ${miei.length ? `<h3 style="margin:16px 0 4px">I tuoi inviti</h3><ul class="oggi inviti">${miei.slice(0, 30).map(rigaInvito).join("")}</ul>` : ""}
    <p class="small" style="margin:14px 0 0"><b>Immagini da inviare</b>: mandale prima del link quando presenti l'app,
      o mettile nello stato di WhatsApp.</p>
    <div class="immagini-invito">
      <button data-act="condividi-immagine" data-file="invito-quadrato.png"><img src="invito-quadrato.png" alt="">Immagine</button>
      <button class="stato" data-act="condividi-immagine" data-file="invito-stato.png"><img src="invito-stato.png" alt="">Per lo stato</button>
    </div>
  </div>`;
}

/* le icone dei tre pulsanti in basso (tratto, colore del testo): persona, calendario, carrello */
const ICONE_AZIONI = {
  contatto:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>`,
  piano:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`,
  ordine:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2"/><circle cx="10" cy="20.5" r="1.2"/><circle cx="17" cy="20.5" r="1.2"/></svg>`
};
/* + Contatto, + Piano, + Ordine (11 dicembre 2026, punto 3): non più fissi in basso (lì c'è la barra delle sezioni) ma in fondo a
   «Il mio giorno», con lo stesso aspetto */
function vAzioni(){
  return `<div class="azioni"><div class="in">
    <button class="btn primary c1" data-act="contatto-rapido"><span class="ico">${ICONE_AZIONI.contatto}+ Contatto</span><b>${num(fattoSettimana("contatto"))} questa sett.</b></button>
    <button class="btn primary c2" data-act="piano-rapido"><span class="ico">${ICONE_AZIONI.piano}+ Piano</span><b>${num(fattoSettimana("piano"))} questa sett.</b></button>
    <button class="btn primary c3" data-act="ordini"><span class="ico">${ICONE_AZIONI.ordine}+ Ordine</span><b>${vpMese(meseDi(oggi())) == null ? "nessuna mappa" : `${num(vpMese(meseDi(oggi())))} VP · mese`}</b></button>
  </div></div>`;
}

/* ---- 9b. Import dal report Amway ----
   Ognuno importa il CSV della propria linea (Business Centre → Linea di Sponsorizzazione → Esporta →
   "Intera Linea di Sponsorizzazione", con tutti i KPI o con i KPI selezionati, senza filtri). Il file si legge qui, sul telefono:
   al database arrivano solo persona e VPP, per me e per le persone senza app che gestisco.
   Chi usa l'app non viene mai toccato. */
function righeCsv(testo){
  const righe = []; let riga = [], campo = "", virg = false;
  testo = String(testo || "").replace(/^﻿/, "");
  for(let i = 0; i < testo.length; i++){
    const c = testo[i];
    if(virg){
      if(c === '"' && testo[i + 1] === '"'){ campo += '"'; i++; }
      else if(c === '"') virg = false;
      else campo += c;
    }else if(c === '"') virg = true;
    else if(c === "," || c === ";"){ riga.push(campo); campo = ""; }
    else if(c === "\n" || c === "\r"){
      if(c === "\r" && testo[i + 1] === "\n") i++;
      riga.push(campo); righe.push(riga); riga = []; campo = "";
    }else campo += c;
  }
  if(campo || riga.length){ riga.push(campo); righe.push(riga); }
  return righe;
}
/* i valori del report hanno spesso un apostrofo davanti; i numeri sono "9.500,00" oppure "20996.38" */
function pulito(v){ return String(v == null ? "" : v).trim().replace(/^'/, "").trim(); }
/* una percentuale per le barre: mai sotto 0 (VP negativi dalla mappa) né sopra 100 */
/* «-489,17 VP da recuperare»: i VP negativi del mese dopo una chiusura con la tolleranza */
function testoVp(v){ v = Number(v) || 0; return v < 0 ? `${num(v)} VP da recuperare` : `${num(v)} VP`; }
/* i numeri di una riga del riepilogo, nella struttura (063: senza la mappa del mese, nessun numero) */
function numeriRiga(r){
  if(!r || r.vp_personali == null) return "nessuna mappa";
  return `${testoVp(r.vp_personali)} · gruppo ${num(r.vp_gruppo)}${r.linee_attive ? ` · ${r.linee_attive} ${r.linee_attive === 1 ? "linea" : "linee"}` : ""}`;
}
function pctOk(v){ return Math.max(0, Math.min(100, Number(v) || 0)); }
function numReport(v){
  /* il meno può essere «−» (segno tipografico); un trattino da solo o «N/D» vuol dire nessun valore */
  v = pulito(v).replace(/\s/g, "").replace(/\u2212/g, "-");
  if(!v || /^(-|–|n\/?d)$/i.test(v)) return 0;
  if(v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
  const n = Number(v);
  return isFinite(n) ? n : NaN;
}
function maiuscole(n){ return n.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (x, a, b) => a + b.toUpperCase()); }
/* "COGNOME, NOME" → "Nome Cognome"; chi ha chiesto di non mostrarsi ("Utente riservato/non visualizzabile") resta così */
const UTENTE_RISERVATO = "Utente riservato";
function nomeReport(n){
  if(/utente riservato|non visualizzabile/i.test(pulito(n))) return UTENTE_RISERVATO;
  const [cognome, nome] = pulito(n).split(/,\s*/); return maiuscole(nome ? `${nome} ${cognome}` : cognome);
}

/* Le colonne si cercano per nome, mai per posizione.
   Attenzione: la colonna «Qualifica Amway Partner» NON contiene la qualifica ma il livello di profondità nella mappa
   (1 = chi ha scaricato il file, 2 = i suoi frontali, 3 = i loro, …). Serve solo a trovare la riga di chi importa e
   non si salva. La qualifica l'app la ricava dalla «Percentuale di bonus» e dai VP. */
/* Due formati, stesse persone: «KPI selezionati» (17 colonne) e «tutti i KPI» (26 colonne); le colonne si trovano
   per nome, in qualsiasi ordine. «Sponsorizzazione» è un codice interno Amway: non si legge. «Dimensioni gruppo» c'è solo
   nel file con tutti i KPI: senza, non si sa se il file nasconde il gruppo di qualcuno (per esempio di un Platino).
   Privacy: dalla mappa si leggono SOLO codice, nome, codice dello sponsor, data di ingresso, VPP, VPG, percentuale,
   dimensioni del gruppo e il livello. Telefono, Email, Indirizzo, Data di rinnovo e le altre colonne non si leggono mai:
   non arrivano al database. La data di ingresso serve (nuovi iscritti, Path to Bronze, 30 giorni del primo ordine). */
function leggiReport(testo){
  const tutte = righeCsv(testo);
  const iMese = tutte.findIndex(r => /mese di competenza/i.test(pulito(r[0])));
  const mm = iMese >= 0 ? pulito(tutte[iMese][1]).match(/^(\d{4})(\d{2})$/) : null;
  const iTesta = tutte.findIndex(r => r.some(x => pulito(x) === "Codice Amway Partner"));
  if(iTesta < 0) return { errore:"Questo file non sembra il report della Linea di Sponsorizzazione di Amway. Scegli il file CSV esportato con «Intera Linea di Sponsorizzazione» (con tutti i KPI o con i KPI selezionati)." };
  if(!mm) return { errore:"Nel file non c'è il mese di competenza: scaricalo di nuovo dal sito Amway." };
  const testa = tutte[iTesta].map(pulito), col = n => testa.indexOf(n);
  const c = { livello:col("Qualifica Amway Partner"), sponsor:col("Codice Amway Partner Sponsor"),
              codice:col("Codice Amway Partner"), nome:col("Nome"), vpp:col("VPP"), vpg:col("VPG"),
              perc:col("Percentuale di bonus"), dimensione:col("Dimensioni gruppo"), ingresso:col("Data di ingresso"), paese:col("Paese") };
  const manca = [["codice", "Codice Amway Partner"], ["sponsor", "Codice Amway Partner Sponsor"], ["nome", "Nome"], ["vpp", "VPP"], ["paese", "Paese"]]
    .filter(([k]) => c[k] < 0).map(([, n]) => `«${n}»`);
  if(manca.length) return { errore:`Nel file manca${manca.length > 1 ? "no le colonne" : " la colonna"} ${manca.join(", ")}: scaricalo di nuovo dal sito Amway.` };
  /* solo Paese = Italia: le righe di altri Paesi si scartano e non arrivano mai al database; qui se ne tengono solo
     codice e sponsor, per il controllo qui sotto (un italiano non sta mai sotto un codice estero) */
  const righe = [], esteri = [];
  for(const r of tutte.slice(iTesta + 1)){
    const codice = soloCifre(pulito(r[c.codice]));
    if(!codice) continue;
    if(!/^(italia|italy|it)$/i.test(pulito(r[c.paese]))){
      esteri.push({ codice, sponsor:soloCifre(pulito(r[c.sponsor])), livello:c.livello >= 0 ? Number(pulito(r[c.livello])) || 0 : 0 }); continue; }
    /* i VPP possono essere negativi: dopo un mese chiuso con la tolleranza (per esempio Argento a 9.500 VPG invece di
       10.000) Amway fa partire il mese dopo da meno i VP che mancavano. Si salvano così come sono: la mappa fa fede. */
    const vpp = numReport(r[c.vpp]);
    if(!isFinite(vpp)) return { errore:`Nel file i VPP di ${nomeReport(r[c.nome])} sono «${pulito(r[c.vpp]).slice(0, 20)}»: non è un numero. Scarica di nuovo il file.` };
    const vpg = c.vpg >= 0 ? numReport(r[c.vpg]) : NaN, perc = c.perc >= 0 ? parseInt(soloCifre(pulito(r[c.perc])), 10) : NaN;
    const ingresso = c.ingresso >= 0 ? dataLunga(r[c.ingresso]) : null;
    righe.push({ codice, livello:c.livello >= 0 ? Number(pulito(r[c.livello])) || 0 : 0,
      ingresso:ingresso && ingresso >= "2000-01-01" && ingresso <= oggi() ? ingresso : null,
      sponsor:c.sponsor >= 0 ? soloCifre(pulito(r[c.sponsor])) : "", nome:nomeReport(r[c.nome]), vpp:Math.round(vpp * 100) / 100,
      vpg:isFinite(vpg) ? Math.round(vpg * 100) / 100 : null, perc:isFinite(perc) ? perc : null,
      dimensione:c.dimensione >= 0 ? Number(soloCifre(pulito(r[c.dimensione]))) || 0 : null });
  }
  if(esteri.some(r => r.livello === 1)) return { errore:"Questo file è di un codice di un altro Paese: si importano solo le mappe italiane." };
  /* un codice italiano non sta mai sotto un codice estero: se il file lo dice, l'import si ferma */
  const codiciEsteri = new Set(esteri.map(r => r.codice));
  const sottoEstero = righe.find(r => r.sponsor && codiciEsteri.has(r.sponsor));
  if(sottoEstero) return { errore:`${sottoEstero.nome} (${sottoEstero.codice}) è in Italia, ma nel file il suo sponsor (${sottoEstero.sponsor}) è di un altro Paese. `
    + "Un codice italiano non può stare sotto un codice estero: l'import si ferma. Controlla il file sul sito Amway." };
  if(!righe.length) return { errore:"Nel file non c'è nessuna persona con Paese Italia." };
  return { mese:`${mm[1]}-${mm[2]}`, righe, esteri:[...codiciEsteri] };
}

/* Confronta il report con la struttura dell'app e prepara l'anteprima.
   Nell'app: io, chi usa l'app nel mio gruppo, le persone che ho importato io. */
/* 042: prima dell'anteprima, chi è in attesa ed è nel report (se nel mio gruppo c'è qualcuno in attesa) */
async function attesaNelReport(rep){
  st.attesaReport = [];
  if(!rep || rep.errore || !(st.inAttesa || []).length) return;
  try{ st.attesaReport = await api.attesaNelReport(rep.righe.map(r => r.codice)) || []; }catch(e){ st.attesaReport = []; }
}
/* 076: la mappa di chiusura di un mese chiuso: la mia mappa di quel mese scaricata dal 1° del mese dopo (anche importata dalla
   mia upline). Amway non cambia le mappe dopo la chiusura: un mese chiuso con la mappa di chiusura non cambia più. */
function mappaChiusura(m){
  const r = reportMio(m);
  return m < meseDi(oggi()) && !!r && !!r.dati_al && giornoDi(r.dati_al) >= spostaMese(m, 1) + "-01";
}
/* l'import non chiama nemmeno il database se la mappa di chiusura l'ho importata io; negli altri casi decide il database
   (già presente se l'ha importata un admin; quella salvata su di me da un altro partner la posso sostituire) */
function chiusuraPresente(m){ return mappaChiusura(m) && reportMio(m).importato_da === st.profilo.id; }
function testoGiaPresente(m){ return `Mappa di ${MESI[Number(m.slice(5, 7)) - 1]} già presente: nessuna novità`; }
const giaPresente = e => /mappa_gia_presente/.test(String((e && e.message) || e || ""));
/* 046: rifà la struttura solo la mappa con il «Mese di competenza» più recente mai importato (il mio `mappa_mese`, o il
   mese più recente tra i file scelti insieme); una mappa di un mese precedente salva solo i numeri di quel mese */
function analizzaReport(rep, piuRecente){
  const io = st.profilo, m = rep.mese;
  const ultima = [io.mappa_mese ? meseDi(io.mappa_mese) : "", piuRecente || ""].sort().pop();
  const passato = !!ultima && m < ultima;
  if(m > meseDi(oggi())) return { errore:`Il report è di ${nomeMese(m)}, un mese che non è ancora iniziato.` };
  if(passato && m < spostaMese(meseDi(oggi()), -24)) return { errore:`Il report è di ${nomeMese(m)}: troppo vecchio, servono solo gli ultimi 12 mesi.` };
  /* chi importa è la riga di livello 1 (profondità): nei file veri è la prima riga di dati. Si importa solo la propria
     mappa: il codice di quella riga deve essere il mio codice Amway nell'app (che arriva sempre dall'invito) */
  const prima = rep.righe.find(r => r.livello === 1);
  if(!prima) return { errore:"Nel file non c'è la riga di livello 1 (chi ha scaricato la mappa): scaricalo di nuovo dal sito Amway." };
  if(!io.codice_amway) return { errore:MESSAGGI_ERRORE.codice_mancante };
  if(io.codice_amway !== prima.codice)
    return { errore:`Questo report è di ${prima.nome} (${prima.codice}), ma il tuo codice nell'app è ${io.codice_amway}. `
      + `Ognuno importa il report scaricato dal proprio accesso al sito Amway. Se il report è tuo, il codice nell'app è sbagliato: `
      + (io.is_admin ? "correggilo in fondo alla scheda Oggi." : "chiedi a Stefano e Alessia di correggerlo.") };
  /* 049: il perimetro. Valgono solo le righe che, di sponsor in sponsor nel file, risalgono a chi importa: la mia mappa
     contiene solo me e la mia downline, una riga che non ci arriva (file modificato) si ignora. Il database fa lo stesso. */
  const collegati = new Set([prima.codice]);
  for(let cambiato = true; cambiato;){
    cambiato = false;
    for(const r of rep.righe) if(!collegati.has(r.codice) && collegati.has(r.sponsor)){ collegati.add(r.codice); cambiato = true; }
  }
  const fuoriPerimetro = rep.righe.filter(r => !collegati.has(r.codice)).length;
  rep = Object.assign({}, rep, { righe:rep.righe.filter(r => collegati.has(r.codice)) });
  const perCodice = new Map(rep.righe.map(r => [r.codice, r]));
  /* un mese chiuso: si salvano solo i numeri (21%, VPG, linee) per contare i mesi da Argento */
  if(passato){
    return { passato:true, mese:m, prima, perCodice, totale:rep.righe.length };
  }
  /* 033: anche chi è in attesa della mappa (usa l'app ma non è nella struttura): l'import lo trova e lo conferma.
     042: il suo codice non arriva all'app; il database dice chi di loro è nel report (attesaNelReport, prima dell'anteprima) */
  const altri = alberoSotto(io.id, 0).map(x => x.p)
    .concat((st.attesaReport || []).map(x => ({ id:x.id, nome:x.nome, stato:"attivo", codice_amway:x.codice,
      sponsor_id:((st.inAttesa || []).find(y => y.id === x.id) || {}).sponsor_id || null })));
  const attivi = new Map(altri.filter(p => p.stato !== "gestito" && p.codice_amway).map(p => [p.codice_amway, p]));
  const mie = altri.filter(p => p.stato === "gestito");
  const a = { mese:m, prima, perCodice, aggiorna:[], mancanti:[], usanoApp:[],
              spostati:[], nuovi:[], totale:rep.righe.length, esteri:rep.esteri || [], fuoriPerimetro };
  /* chi sta sotto un gruppo che il report non mostra (per esempio un Platino) non è "fuori dal report" */
  /* senza «Dimensioni gruppo» (file con i KPI selezionati) ogni persona senza nessuno sotto nel file può nascondere un gruppo */
  const nascostiReport = new Set(rep.righe.filter(r => (r.dimensione == null || r.dimensione > 1) && !rep.righe.some(x => x.sponsor === r.codice)).map(r => r.codice));
  const sottoNascosto = p => { for(let s = st.struttura.find(x => x.id === p.sponsor_id), n = 0; s && n < 200; s = st.struttura.find(x => x.id === s.sponsor_id), n++)
    if(s.codice_amway && nascostiReport.has(s.codice_amway)) return true; return false; };
  const usati = new Set([prima.codice]);
  /* 050: anche chi usa l'app e non è più nella mappa esce dalla struttura (e l'app gli si blocca) */
  for(const p of altri.filter(p => p.stato !== "gestito")){
    const r = p.codice_amway ? perCodice.get(p.codice_amway) : null;
    if(r){ a.usanoApp.push({ p, r }); usati.add(r.codice); }
    else if(p.codice_amway && !sottoNascosto(p)) a.mancanti.push(p);
  }
  /* le mie persone importate: il codice viene dal report, quindi si abbinano sempre per codice */
  for(const p of mie){
    const r = p.codice_amway ? perCodice.get(p.codice_amway) : null;
    if(r){ a.aggiorna.push({ p, r }); usati.add(r.codice); }
    else if(p.codice_amway && !p.fuori_report_dal && !sottoNascosto(p)) a.mancanti.push(p);
  }
  /* l'import è sempre completo: tutte le persone del report entrano nella mia struttura */
  for(const r of rep.righe) if(!usati.has(r.codice)) a.nuovi.push(r);
  /* chi usa l'app va sotto il primo antenato del report che usa l'app (o sotto di me) */
  for(const { p, r } of a.usanoApp){
    const sopra = antenatoNelReport(r, perCodice, c => c === prima.codice || attivi.has(c));
    const nuovo = !sopra || sopra === prima.codice ? io.id : attivi.get(sopra).id;
    if(nuovo !== p.sponsor_id && !alberoSotto(p.id, 0).some(x => x.p.id === nuovo))
      a.spostati.push({ p, da:p.sponsor_id === io.id ? "te" : nomeDi(p.sponsor_id) || (altri.find(x => x.id === p.sponsor_id) || {}).nome || "",
        a:nuovo === io.id ? "te" : nomeDi(nuovo) || (altri.find(x => x.id === nuovo) || {}).nome || "" });
  }
  return a;
}
/* risale la catena degli sponsor del report fino al primo codice che soddisfa la condizione */
function antenatoNelReport(r, perCodice, va){
  const visti = new Set();
  for(let c = r.sponsor; c && !visti.has(c); c = perCodice.has(c) ? perCodice.get(c).sponsor : null){
    if(va(c)) return c;
    visti.add(c);
  }
  return null;
}

/* Il foglio dell'import (30 ottobre: niente anteprima, niente spunte). Scelto il file, l'import parte subito: qui si
   vedono solo le istruzioni, gli errori, l'attesa e alla fine il riepilogo di cosa è cambiato. */
function vImporta(){
  const a = st.imp;
  const chiudi = `<button type="button" class="btn ghost wide" style="margin-top:12px" data-act="chiudi">Chiudi</button>`;
  if(a && a.inCorso) return `<h2>Importo la mappa…</h2><p class="small">Un momento: aggiorno la struttura e i numeri.</p>`;
  if(a && a.fatto) return vRiepilogoImport(a.esito) + chiudi;
  return `<h2>Importa dal report Amway</h2>
    <p class="small">Sul sito Amway: <b>Linea di Sponsorizzazione (LOS)</b> → pulsante di download →
      <b>Intera Linea di Sponsorizzazione</b> (con tutti i KPI o con i KPI selezionati), formato <b>CSV</b>. Prima togli i filtri.</p>
    <p class="small">La mappa Amway fa fede: l'import parte appena scegli il file e aggiorna posizioni e numeri di tutto il tuo
      gruppo (anche di chi usa l'app); li vede anche la tua upline. Rifà la struttura la mappa del mese più recente (il «Mese di
      competenza» del file); di un mese precedente si salvano solo i numeri.
      Il file resta sul telefono: si salvano solo nome, codice, data di ingresso e numeri. Telefono, email, indirizzo e data di rinnovo non si salvano mai.</p>
    <label class="btn primary wide" style="margin-top:12px">Scegli il file CSV
      <input type="file" id="file-report" accept=".csv,text/csv,text/comma-separated-values" multiple hidden></label>
    <p class="nota">Puoi scegliere più file insieme (per esempio i mesi passati): dei mesi precedenti si salvano solo i numeri.</p>
    ${a && a.errore ? `<p class="errore">${esc(a.errore)}</p>` : ""}
    ${chiudi}`;
}
/* il riepilogo dopo l'import: la mappa (se c'era), i mesi precedenti salvati come numeri, i file con un errore */
function vRiepilogoImport(e){
  const sezione = (titolo, corpo, cl) => `<div class="imp-sezione${cl ? " " + cl : ""}"><h3>${titolo}</h3>${corpo}</div>`;
  const nomi = l => `<p class="small">${l.map(p => `${esc(p.nome)} (${esc(p.codice_amway || p.codice)})`).join(", ")}</p>`;
  const a = e.mappa;
  let h = a ? `<h2>Mappa di ${nomeMese(a.mese)} importata</h2>${a.datiAl ? rigaDataReport(a) : ""}
    <p class="small">${plur(a.totale, "persona", "persone")} nel file${a.esteri.length ? ` (più ${a.esteri.length} di altri Paesi, che non si salvano)` : ""}.</p>
    ${a.fuoriPerimetro ? `<p class="avviso imp-ignorate">${plur(a.fuoriPerimetro, "riga ignorata", "righe ignorate")}: non risal${a.fuoriPerimetro > 1 ? "gono" : "e"} a te di sponsor in sponsor, quindi non ${a.fuoriPerimetro > 1 ? "sono" : "è"} nella tua downline.</p>` : ""}`
    : `<h2>${e.numeri.length ? "Numeri salvati" : (e.giaPresenti || []).length === 1 ? esc(testoGiaPresente(e.giaPresenti[0]))
      : (e.giaPresenti || []).length ? "Nessuna novità" : "Import non fatto"}</h2>`;
  /* 076: i mesi chiusi già presenti (con un solo mese e nient'altro il messaggio è il titolo) */
  const gia = e.giaPresenti || [];
  if(gia.length && (a || e.numeri.length || gia.length > 1))
    h += gia.map(m => `<p class="small imp-gia-presente">${esc(testoGiaPresente(m))}</p>`).join("");
  if(a){
    /* 051: nello stesso mese una mappa scaricata prima non cambia chi ha già i dati di una mappa scaricata dopo
       (quella dell'admin, invece, fa sempre fede) */
    const piuVecchi = Number((a.risultato || {}).piu_vecchi) || 0;
    if(piuVecchi) h += `<p class="avviso imp-piu-vecchi">${plur(piuVecchi, "persona ha", "persone hanno")} già i dati di una mappa di
      ${nomeMese(a.mese)} scaricata dopo questa: per ${piuVecchi > 1 ? "loro" : "lei"} non cambia niente.</p>`;
    const aggiorna = [{ p:{ nome:`${st.profilo.nome} (tu)` }, r:a.prima }].concat(a.aggiorna, a.usanoApp);
    if(a.nuovi.length) h += sezione(`Nuove nella tua struttura · ${a.nuovi.length}`, nomi(a.nuovi), "imp-nuovi");
    h += sezione(`Numeri aggiornati · ${aggiorna.length}`, `<ul class="imp">${aggiorna.map(x =>
      `<li><span class="grow">${esc(x.p.nome)}</span><b class="num">${num(x.r.vpp)} VP</b></li>`).join("")}</ul>`, "imp-aggiornati");
    if(a.spostati.length) h += sezione("Usano l'app: spostati sotto il loro sponsor della mappa",
      `<p class="small">${a.spostati.map(x => `<b>${esc(x.p.nome)}</b> (da ${esc(x.da)} a ${esc(x.a)})`).join(", ")}</p>`, "imp-spostati");
    if(a.mancanti.length) h += sezione(`Non più nella mappa · ${a.mancanti.length}`,
      `<p class="small">${a.mancanti.map(p => `${esc(p.nome)} (${esc(p.codice_amway)})${p.stato !== "gestito" ? " · app bloccata" : ""}`).join(", ")}</p>
      <p class="nota">Escono dalla struttura e non li vede più nessuno; chi usa l'app la trova bloccata. Se ricompaiono in una mappa
        riprendono posto e dati; dopo 12 mesi fuori dalla mappa i loro dati si cancellano da soli.</p>`, "imp-mancanti");
  }
  if(e.numeri.length) h += sezione(a ? "Mesi precedenti: salvati solo i numeri" : "Mappe di mesi precedenti: salvati solo i numeri, la struttura non cambia",
    `<ul class="imp">${e.numeri.map(x => `<li><span class="grow">${esc(nomeMese(x.mese))}</span>
      <b class="num">${x.prima.perc != null ? x.prima.perc + "%" : "–"} · ${num(x.prima.vpg)} VPG</b></li>`).join("")}</ul>`, "imp-numeri");
  if(e.errori.length) h += `<div class="avviso">${e.errori.map(x => `<p style="margin:2px 0">${esc(x)}</p>`).join("")}</div>`;
  return h;
}

/* Più file insieme: i mesi chiusi si salvano solo come numeri, uno dopo l'altro; il mese in corso (al massimo uno)
   resta l'import completo, con la sua anteprima, dopo i mesi chiusi. */
/* ---- «Importa da Amway» (un solo pulsante): si scelgono insieme i file scaricati dal sito Amway e l'app riconosce
   quale è quale. Prima la mappa (Linea di Sponsorizzazione), poi da sola l'import di ordini e clienti. Il file si sceglie
   sempre a mano: una pagina web non può leggere da sola la cartella Download del telefono. ---- */
function tipoFileAmway(testo){
  const righe = righeCsv(testo).slice(0, 40);
  if(righe.some(r => r.some(x => pulito(x) === "Codice Amway Partner"))) return "mappa";
  if(righe.some(r => r.some(x => /codice cliente/i.test(x)))) return "ordini";
  return null;
}
async function smistaFileAmway(files){
  if(!files || !files.length) return;
  const mappe = [], ordini = [], errori = [];
  for(const file of files){
    if(/\.xlsx?$/i.test(file.name)){ errori.push(`${file.name}: è il file Excel, sul sito Amway scegli il formato CSV.`); continue; }
    let tipo = null;
    try{ tipo = tipoFileAmway(await file.text()); }catch(e){}
    if(tipo === "mappa") mappe.push(file);
    else if(tipo === "ordini") ordini.push(file);
    else errori.push(`${file.name}: non sembra un export Amway (mappa, ordini o clienti). Sul sito scegli il formato CSV.`);
  }
  st.erroriAmway = errori;
  if(errori.length && (mappe.length || ordini.length)) toast(errori.join(" · "));
  if(mappe.length){
    st.ordiniInAttesa = ordini.length ? ordini : null;
    st.imp = null; st.errore = ""; st.sheet = "importa"; render();
    return leggiFileReport(mappe, errori);
  }
  if(ordini.length){ st.ordiniInAttesa = null; return apriImportOrdini(ordini); }
  st.sheet = "importa-amway"; render();
}
/* il pulsante «Importa da Amway»: il tocco apre subito la scelta dei file del telefono */
function btnAmway(testo, cls, stile){
  return `<label class="btn ${cls || ""}"${stile ? ` style="${stile}"` : ""}>${testo}<input type="file" class="file-amway"
    accept=".csv,text/csv,text/comma-separated-values" multiple hidden></label>`;
}
function apriImportOrdini(files, dopoMappa){
  st.impOrdini = null; st.errore = ""; st.ordiniDopoMappa = !!dopoMappa; st.sheet = "importa-ordini"; render();
  return leggiFileOrdini(files);
}
/* salvata la mappa: se c'erano anche ordini o clienti, si apre il loro import */
function poiOrdini(){
  const f = st.ordiniInAttesa;
  if(!f) return;
  st.ordiniInAttesa = null;
  apriImportOrdini(f, true);
}
function vImportaAmway(){
  const e = st.erroriAmway || [];
  return `<h2>Importa da Amway</h2>
    <p class="small">Scegli i file CSV che hai scaricato dal sito Amway: la mappa (Intera Linea di Sponsorizzazione, con tutti i
      KPI o con i KPI selezionati), gli Ordini e i Clienti. Anche tutti insieme: l'app riconosce quale è quale.</p>
    ${e.length ? `<div class="avviso">${e.map(x => `<p style="margin:2px 0">${esc(x)}</p>`).join("")}</div>` : ""}
    ${btnAmway("Scegli i file", "primary wide", "margin-top:12px")}
    <button type="button" class="btn ghost wide" style="margin-top:8px" data-act="chiudi">Chiudi</button>`;
}
/* il mese dell'ultima mappa che mi ha messo al mio posto (046): può averla importata da poco la mia upline */
async function aggiornaMeseMappa(){
  try{ const p = await api.collega(); if(p) st.profilo = Object.assign({}, st.profilo, { mappa_mese:p.mappa_mese || null }); }catch(e){}
}
/* L'import è diretto: si leggono i file, si salvano i numeri dei mesi precedenti (dal più vecchio) e poi si importa la
   mappa del mese più recente, se c'è. Un file sbagliato non ferma gli altri. Con un file solo, un errore resta nel foglio. */
async function leggiFileReport(files, erroriPrima){
  if(!files || !files.length) return;
  st.imp = { inCorso:true }; st.errore = ""; render();
  await aggiornaMeseMappa();
  const uno = files.length === 1 && !(erroriPrima || []).length;
  const letti = [];
  for(const file of files){
    let rep;
    if(/\.xlsx?$/i.test(file.name)) rep = { errore:"Questo è il file Excel: sul sito Amway scegli il formato CSV." };
    else try{ rep = leggiReport(await file.text()); }catch(e){ rep = { errore:"Non riesco a leggere il file: scaricalo di nuovo dal sito Amway." }; }
    letti.push({ file, rep });
  }
  /* la struttura la rifà solo la mappa del mese più recente tra quelle scelte (e mai più vecchia della mia ultima) */
  const piuRecente = letti.filter(x => !x.rep.errore).map(x => x.rep.mese).sort().pop();
  /* i file che non sono una mappa (scelti insieme) restano nel riepilogo */
  const esito = { mappa:null, numeri:[], giaPresenti:[], errori:(erroriPrima || []).slice() }, passati = [];
  const gia = m => { if(!esito.giaPresenti.includes(m)) esito.giaPresenti.push(m); };
  let corrente = null;
  const errore = (file, testo) => esito.errori.push(uno ? testo : `${file.name}: ${testo.charAt(0).toLowerCase() + testo.slice(1)}`);
  for(const { file, rep } of letti){
    let a = rep;
    /* 076: la mappa di un mese chiuso già presente: niente da salvare, nessun avviso */
    if(!rep.errore && chiusuraPresente(rep.mese)){ gia(rep.mese); continue; }
    if(!rep.errore) try{ await attesaNelReport(rep); a = conData(analizzaReport(rep, piuRecente), file); }
      catch(e){ a = { errore:"Non riesco a leggere il file: scaricalo di nuovo dal sito Amway." }; }
    if(a.errore) errore(file, a.errore);
    else if(a.passato){ if(!passati.some(x => x.mese === a.mese)) passati.push(a); }
    else if(corrente) errore(file, `C'è già una mappa di ${nomeMese(a.mese)}: si importa una alla volta.`);
    else corrente = a;
  }
  passati.sort((x, y) => x.mese < y.mese ? -1 : 1);
  for(const a of passati){
    try{ await api.salvaMesePassato(argomentiPassato(a)); esito.numeri.push(a); }
    catch(e){ if(giaPresente(e)) gia(a.mese); else esito.errori.push(`${nomeMese(a.mese)}: ${messaggio(e)}`); }
  }
  if(corrente) try{ await importaMappa(corrente); esito.mappa = corrente; }
    catch(e){ if(giaPresente(e)) gia(corrente.mese);
      else { esito.errori.push(uno ? messaggio(e) : `${nomeMese(corrente.mese)}: ${messaggio(e)}`); try{ await caricaStruttura(); }catch(x){} } }
  if(esito.numeri.length || esito.mappa) await caricaNumeri();
  /* un file solo con un errore: il foglio resta quello di partenza, con l'errore */
  if(!esito.mappa && !esito.numeri.length && !esito.giaPresenti.length && uno){ st.imp = { errore:esito.errori[0] }; render(); return; }
  st.imp = { fatto:true, esito }; render();
  toastImport(esito);
  riconosciPlatino();
  if(!esito.errori.length) setTimeout(poiOrdini, 50);
}
/* La data e ora in cui la mappa è stata scaricata (la data di ultima modifica del file, mai nel futuro; se il telefono non
   la dà, l'ora dell'import). Decide il «Mese di competenza» (046); dentro lo stesso mese la mappa dell'admin fa sempre
   fede, quella di un partner solo se è stata scaricata dopo quella in vigore (051). Serve anche agli ordini: quelli
   scritti dopo il file si sommano ai VP del report. */
function conData(a, file){
  if(!a || a.errore) return a;
  const t = Number(file && file.lastModified) || Date.now();
  a.datiAl = new Date(Math.min(t, Date.now())).toISOString();
  return a;
}
const fmtDataOra = new Intl.DateTimeFormat("it-IT", { timeZone:TZ, day:"numeric", month:"long", hour:"2-digit", minute:"2-digit" });
function rigaDataReport(a){
  return `<p class="small data-report" style="margin:4px 0 0">File del ${esc(fmtDataOra.format(new Date(a.datiAl)))}</p>`;
}

/* i numeri ufficiali di ognuno: VPP, VPG, percentuale e i VPG delle sue linee frontali del report
   (se il report non mostra il suo gruppo, come per i Platino, le linee sono "nascoste") */
function numeriDelReport(perCodice){
  const figliReport = new Map();
  for(const r of perCodice.values()) if(r.sponsor) figliReport.set(r.sponsor, (figliReport.get(r.sponsor) || []).concat([r]));
  return r => r.vpg == null ? {} : { vpg:r.vpg, percentuale:r.perc,
    linee:(figliReport.get(r.codice) || []).map(x => ({ codice:x.codice, vpg:x.vpg || 0 })),
    nascoste:!figliReport.has(r.codice) && r.dimensione > 1 };
}
function argomentiPassato(a){
  const numeri = numeriDelReport(a.perCodice);
  /* 072: anche nome e sponsor di ognuno, per la fotografia del mese (chi stava sotto chi); i numeri come prima */
  const altri = [...a.perCodice.values()].filter(r => r.codice !== a.prima.codice)
    .map(r => Object.assign({ codice:r.codice, nome:r.nome, sponsor:r.sponsor || null, vpp:r.vpp }, numeri(r)));
  return { p_mese:a.mese + "-01", p_dati_al:a.datiAl || new Date().toISOString(),
    p_io:Object.assign({ codice:a.prima.codice, nome:a.prima.nome, sponsor:a.prima.sponsor || null, vpp:a.prima.vpp }, numeri(a.prima)), p_altri:altri };
}
/* la mappa del mese più recente: posizione e numeri di tutto il mio gruppo, chi usa l'app e chi no (033) */
async function importaMappa(a){
  const io = st.profilo;
  const numeri = numeriDelReport(a.perCodice);
  const profondita = r => { let n = 0; for(let c = r.sponsor; c && a.perCodice.has(c) && n < 200; c = a.perCodice.get(c).sponsor) n++; return n; };
  const persone = [...a.perCodice.values()].filter(r => r.codice !== a.prima.codice)
    .sort((x, y) => profondita(x) - profondita(y))
    .map(r => Object.assign({ codice:r.codice, nome:r.nome, vpp:r.vpp, sponsor:r.sponsor || null, ingresso:r.ingresso }, numeri(r)));
  a.risultato = await api.importaMappa({ p_mese:a.mese + "-01", p_dati_al:a.datiAl || new Date().toISOString(),
    p_io:Object.assign({ codice:a.prima.codice, nome:a.prima.nome, sponsor:a.prima.sponsor || null, vpp:a.prima.vpp, ingresso:a.prima.ingresso }, numeri(a.prima)), p_persone:persone,
    p_nascondi:[], p_fuori:a.mancanti.map(p => p.id) }) || {};
  st.profilo = Object.assign({}, st.profilo, { mappa_mese:a.mese + "-01" });
  /* 052: chi era in attesa nel gruppo di un Platino ora è confermato dalla sua mappa (e forse sotto il suo sponsor vero) */
  try{ const p = await api.collega(); if(p) st.profilo = Object.assign({}, st.profilo, { confermato_il:p.confermato_il, sponsor_id:p.sponsor_id }); }catch(e){}
  await caricaStruttura();
  st.att = await api.activities(io.id, [settimana(), primoDelMese()].sort()[0]) || [];
}
function toastImport(e){
  const a = e.mappa, n = k => a ? Number((a.risultato || {})[k]) || 0 : 0;
  const parti = a ? [n("aggiunte") ? plur(n("aggiunte"), "persona aggiunta", "persone aggiunte") : "",
    plur(n("aggiornati"), "persona aggiornata", "persone aggiornate"), n("spostate") ? plur(n("spostate"), "spostata", "spostate") : "",
    n("piu_vecchi") ? `${plur(n("piu_vecchi"), "già aggiornata", "già aggiornate")} da una mappa scaricata dopo` : "",
    n("fuori") ? plur(n("fuori"), "persona non più nella mappa", "persone non più nella mappa") : "",
    n("bloccati") ? plur(n("bloccati"), "app bloccata", "app bloccate") : ""] : [];
  if(e.numeri.length) parti.push(`numeri di ${e.numeri.map(x => nomeMese(x.mese)).join(", ")} salvati`);
  if(a || e.numeri.length) toast(`${a ? `Import di ${nomeMese(a.mese).split(" ")[0]}: ` : ""}${parti.filter(Boolean).join(", ")}`);
}

/* ---- 10. Fogli in basso ---- */
function vSheet(){
  const s = st.sheet;
  const sp = vSheetAgenda(s) || vSheetIncontro(s) || vSheetAvvisoPredefinito(s) || vSheetPersone(s) || vSheetTarget(s) || vSheetClienti(s) || vSheetOrdiniAmway(s) || vSheetListino(s) || vSheetMiei(s) || vSheetGuida(s) || vSheetStrategia(s) || vSheetStruttura(s) || vSheetExperience(s);
  if(sp) return sp;
  if(s === "installa") return `<h2>Installa l'app</h2>${corpoInstalla()}`;
  if(s === "codici-tolti") return `<h2>Codici Amway tolti</h2>
    <p class="small">Le persone tolte dalla struttura prima della conferma: con questi codici non si entra finché non li sblocchi.</p>
    ${(st.codiciTolti || []).length ? `<ul class="oggi">${st.codiciTolti.map(c => `<li><span class="grow"><b>${esc(c.nome || "")}</b><br>
      <span class="small">${esc(c.codice_amway)} · tolto il ${dataIt(String(c.tolto_il).slice(0, 10))}</span></span>
      <button class="btn small" data-act="sblocca-codice" data-codice="${esc(c.codice_amway)}">Sblocca</button></li>`).join("")}</ul>`
      : `<p class="muted">Nessun codice tolto.</p>`}
    <button class="btn ghost wide" style="margin-top:8px" data-act="chiudi">Chiudi</button>`;
  const err = st.errore ? `<p class="errore">${esc(st.errore)}</p>` : "";
  const piede = `<div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="chiudi">Annulla</button>
        <button class="btn primary grow">Salva</button></div>`;
  if(s === "obiettivi") return `<h2>Obiettivi della settimana</h2>
    <p class="small">Valgono da lunedì ${dataIt(settimana())}. La settimana prossima ripartono da questi.</p>
    <form data-form="obiettivi" novalidate>
      <label class="field"><span>Nuovi contatti</span><input name="contatti" type="number" inputmode="numeric" min="0" max="1000" value="" placeholder="${Number(st.goal.obiettivo_contatti) || 0}" data-vuoto></label>
      <label class="field"><span>Piani mostrati</span><input name="piani" type="number" inputmode="numeric" min="0" max="1000" value="" placeholder="${Number(st.goal.obiettivo_piani) || 0}" data-vuoto></label>
      ${piede}${err}
    </form>`;
  if(s === "storico") return vStorico();
  if(s === "perche-nuovo"){
    const p = st.struttura.find(y => y.id === st.percheNuovo), r = p && seguito(p.id);
    if(!r) return "";
    return `<h2>Il suo perché · ${esc(nomeSaluto(p.nome))}</h2>
    <p class="small">Non usa Growup: segna che ne avete parlato. Quando entrerà nell'app, scriverà il suo perché.</p>
    <form data-form="perche-nuovo" novalidate>
      <label class="field"><span>Quando ne avete parlato</span><input name="data" type="date" max="${oggi()}" value="${esc(r.perche || oggi())}"></label>
      <label class="field"><span>Il suo perché (se vuoi)</span><textarea name="nota" rows="3" maxlength="${PERCHE_NOTA_MAX}">${esc(r.perche_nota || "")}</textarea>
        <span class="small">La vedi solo tu.</span></label>
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="chiudi">Annulla</button>
        <button class="btn primary grow">Ne avete parlato</button></div>
      ${r.perche ? `<button type="button" class="btn link small" style="margin-top:10px" data-act="perche-nuovo-togli">Togli il segno</button>` : ""}${err}
    </form>`;
  }
  if(s === "incontro-nuovo"){
    const p = st.struttura.find(y => y.id === st.incontroNuovo), r = p && seguito(p.id);
    if(!r) return "";
    return `<h2>Incontro con ${esc(nomeSaluto(p.nome))}</h2>
    <p class="small">«Partenza con te»: il giorno del vostro primo incontro. Lo vedi in «Oggi» quel giorno e nei «Prossimi 7 giorni».</p>
    <form data-form="incontro-nuovo" novalidate>
      <label class="field"><span>Giorno</span><input name="data" type="date" value="${esc(r.incontro || oggi())}"></label>
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="chiudi">Annulla</button>
        <button class="btn primary grow">Salva</button></div>
      ${r.incontro ? `<button type="button" class="btn link small" style="margin-top:10px" data-act="incontro-nuovo-togli">Togli la data</button>` : ""}${err}
    </form>`;
  }
  if(s === "importa") return vImporta();
  if(s === "invita") return `<h2>${st.invitaPlatino ? `Invita ${esc(st.invitaPlatino.titolo)}` : st.invitaCodice ? `Invita ${esc(st.invitaNome)}` : "Invita un nuovo partner"}</h2>
    ${st.invitaPlatino ? `<p class="small">Nel gruppo di un Platino che non usa l'app: chi entra con questo link può importare subito la sua mappa,
      che lo mette al posto giusto.</p>` : ""}
    ${st.invitaCodice ? `<p class="small">Il codice Amway arriva dalla tua mappa: <b>${esc(st.invitaCodice)}</b>. Nome e codice restano nel
      database: nel link non si vedono e non si possono cambiare.</p>` : `<p class="small">Scrivi nome e codice Amway Partner della persona: restano nel database, nel link non si vedono e non si
      possono cambiare. Se il codice è sbagliato, la persona resta «in attesa della mappa».</p>`}
    <form data-form="invita" novalidate>
      <label class="field"><span>Nome e cognome</span>
        <input name="nome" autocomplete="off" maxlength="80" value="${esc(st.invitaNome || "")}"></label>
      ${st.invitaCodice ? `<input type="hidden" name="codice_amway" value="${esc(st.invitaCodice)}"><input type="hidden" name="codice_amway2" value="${esc(st.invitaCodice)}">` : `${campoCodice(true)}
      <label class="field"><span>Riscrivi il codice</span>
        <input name="codice_amway2" type="text" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="es. 1234567"></label>`}
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="chiudi">Annulla</button>
        <button class="btn primary grow">Crea il link</button></div>${err}
    </form>`;
  if(s === "invito-link"){
    const x = st.invitoFatto;
    if(!x) return "";
    return `<h2>Il link per ${esc(x.nome)}</h2>
    <p class="small">Mandalo <b>solo a ${esc(nomeSaluto(x.nome))}</b>: vale una volta, fino al ${esc(dataIt(giornoDi(x.scade_il)))}.
      Il link si vede solo adesso; se lo perdi, crea un nuovo link dai tuoi inviti. Quando entra ti arriva una notifica.</p>
    ${bottoniLink(linkInvitoPersonale(x.codice), testoInvito(x.nome))}
    <button class="btn ghost wide" style="margin-top:12px" data-act="chiudi">Chiudi</button>`;
  }
  if(s === "nascoste"){
    /* tutta la mia struttura in ordine di report, con dove sta ognuno: si nasconde o si rimette da qui */
    const pos = posizioni(), nasc = st.filtroNascoste === "nascoste";
    const tutte = alberoSotto(st.profilo.id, 0).map(x => x.p), quanteN = tutte.filter(p => st.nascosti.has(p.id)).length;
    const l = tutte.filter(p => st.nascosti.has(p.id) === nasc);
    return `<h2>Chi vedi nella struttura</h2>
    <p class="small">Le nascoste le vedi solo tu così: per gli altri non cambia niente, e i loro VP contano nei tuoi numeri.
      Tocca un nome per aprire la scheda.</p>
    <div class="row scelte-rapide" style="gap:6px;margin:8px 0">
      <button class="btn small${nasc ? " on" : ""}" data-act="filtro-nascoste" data-filtro="nascoste" aria-pressed="${nasc}">Nascoste · ${quanteN}</button>
      <button class="btn small${nasc ? "" : " on"}" data-act="filtro-nascoste" data-filtro="visibili" aria-pressed="${!nasc}">Visibili · ${tutte.length - quanteN}</button></div>
    ${l.length > 8 ? `<input type="search" class="cerca" data-cerca=".imp-nascoste" placeholder="Cerca per nome o codice…" autocomplete="off" aria-label="Cerca per nome o codice">` : ""}
    ${l.length ? `<ul class="imp imp-nascoste">${l.map(p => `<li data-nome="${esc(senzaAccenti(p.nome) + " " + (p.codice_amway || ""))}">
      <span class="grow"><button class="btn link" style="text-align:left;padding:0;min-height:0" data-act="apri-nascosta" data-id="${esc(p.id)}">${esc(p.nome)}${p.fuori_report_dal ? ` <span class="pill g">fuori</span>` : ""}</button>
        <br><span class="small">${testoPosizione(pos.get(p.id))}</span></span>
      ${nasc ? `<button class="btn small" data-act="mostra" data-id="${esc(p.id)}">Mostra</button>`
        : `<button class="btn small ghost" data-act="nascondi-qui" data-id="${esc(p.id)}">Nascondi</button>`}</li>`).join("")}</ul>`
      : `<p class="muted">${nasc ? "Nessuna persona nascosta." : "Nessuna persona visibile."}</p>`}
    <button class="btn ghost wide" style="margin-top:12px" data-act="chiudi">Chiudi</button>`;
  }
  if(s === "codice"){
    const p = st.codiceId === st.profilo.id ? st.profilo : st.struttura.find(x => x.id === st.codiceId);
    if(!p) return "";
    const mio = p.id === st.profilo.id;
    return `<h2>Correggi il codice Amway${mio ? "" : ` di ${esc(nomeSaluto(p.nome))}`}</h2>
    <p class="small">Solo per un errore di battitura all'ingresso: il codice giusto è quello del report della
      Linea di Sponsorizzazione sul sito Amway. Serve ad abbinare le persone quando si importa il report.</p>
    <form data-form="codice" novalidate>
      ${campoCodice(true, p.codice_amway)}
      ${piede}${err}
    </form>`;
  }
  if(s === "mese-gruppo") return vMeseGruppo();
  if(s === "obiettivo-mese") return `<h2>Obiettivo del mese</h2>
    <p class="small">VP personali di ${nomeMese(meseDi(oggi()))}. Il mese prossimo riparte da questo.</p>
    <form data-form="obiettivo-mese" novalidate>
      <label class="field"><span>VP personali del mese</span><input name="vp" type="text" inputmode="decimal" autocomplete="off" value="" placeholder="${num(st.goalMese.obiettivo_vp)}" data-vuoto></label>
      ${piede}${err}
    </form>`;
  if(s === "mia-chiave") return `<h2>Il mio link personale</h2>
    ${st.chiave ? `<p class="small">Con questo link entri da qualsiasi telefono o computer. È personale: tienilo per te
      (WhatsApp: chat con te stesso · Telegram: Messaggi salvati).</p>
      ${bottoniChiave()}
      <div class="linkbox">${esc(linkPersonale())}</div>`
    : `<p class="small">Questo telefono non conosce il tuo link personale. Puoi crearne uno nuovo qui sotto.</p>`}
    <div class="stack" style="margin-top:14px">
      <button class="btn wide" data-act="cambia-chiave">Crea un link nuovo</button>
      <button class="btn wide ghost" data-act="chiudi">Chiudi</button>
    </div>
    <p class="nota">Crea un link nuovo se pensi che il tuo sia finito a qualcun altro: quello vecchio smette di funzionare
      e gli altri telefoni dovranno rientrare con il nuovo.</p>`;
  if(s === "obiettivo") return `<h2>Il mio obiettivo</h2>
    <form data-form="obiettivo" novalidate>${campiObiettivo(st.obiettivo)}${piede}${err}</form>`;
  if(s === "chiamata"){
    const x = st.struttura.find(y => y.id === st.chiamataId);
    if(!x) return "";
    return `<h2>Chiamata con ${esc(nomeSaluto(x.nome))}</h2>
    <form data-form="chiamata" novalidate>
      <div class="row">
        <label class="field grow"><span>Giorno</span><input name="data" type="date" value="${piuGiorni(oggi(), 1)}" min="${oggi()}"></label>
        <label class="field grow"><span>Ora</span><input name="ora" type="time" value="21:00" step="300"></label>
      </div>
      <div class="row">
        <label class="field grow"><span>Durata</span><select name="durata">
          ${[15, 30, 45, 60].map(m => `<option value="${m}"${m === 30 ? " selected" : ""}>${m} minuti</option>`).join("")}</select></label>
        ${suAndroid() ? "" : `<label class="field grow"><span>Promemoria</span><select name="avviso">
          <option value="10">10 minuti prima</option><option value="30" selected>30 minuti prima</option>
          <option value="60">1 ora prima</option><option value="1440">1 giorno prima</option><option value="0">nessuno</option></select></label>`}
      </div>
      ${suAndroid() ? `<p class="nota">Il promemoria è quello che usi di solito in Google Calendar: puoi cambiarlo prima di salvare.</p>` : ""}
      <label class="field"><span>Note (restano solo nel tuo calendario)</span><textarea name="note" rows="3" maxlength="1000"></textarea></label>
      <div class="condividi" style="margin-top:16px">
        <button class="btn primary">Calendario</button>
        <button type="button" class="btn wa" data-act="chiamata-wa">WhatsApp</button>
      </div>
      ${suAndroid() ? `<p class="nota">"Calendario" apre Google Calendar con la chiamata già compilata: tocca Salva.
        Usi un altro calendario? <button type="button" class="btn link small" data-act="chiamata-ics">Scarica il file</button> e aprilo.</p>` : ""}
      <p class="nota">Su WhatsApp parte un messaggio già scritto, per esempio: "${esc(testoChiamata(x.nome, piuGiorni(oggi(), 1), "21:00"))}".
        Scegli tu a chi mandarlo.</p>
      <button type="button" class="btn ghost wide" style="margin-top:8px" data-act="chiudi">Chiudi</button>${err}
    </form>`;
  }
  if(s === "prossima"){
    const q = st.profilo.qualifica_iniziale;
    return `<h2>${st.platinoNuovo ? "Platino! Qual è la tua prossima qualifica?" : "La tua prossima qualifica"}</h2>
    ${st.platinoNuovo ? `<p class="small">Sei arrivato a 6 mesi da Argento: il percorso è completo. Scegli la prossima qualifica che vuoi ottenere:
      la vedono anche il tuo sponsor e la tua upline.</p>` : ""}
    <form data-form="prossima-qualifica" novalidate>
      <label class="field"><span>Prossima qualifica che vuoi ottenere</span>
        <select name="prossima">${opzioniProssima(q, st.profilo.prossima_qualifica || qualificaObiettivo())}</select></label>
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="chiudi">Dopo</button>
        <button class="btn primary grow">Salva</button></div>
    </form>`;
  }
  if(s === "partenza"){
    const p = st.profilo;
    return `<h2>Il mio punto di partenza</h2>
    <p class="small">Hai dichiarato: <b>${esc(testoPartenza(p))}</b>. Se non è giusto, correggilo: è una tua responsabilità
      e nessuno lo conferma al posto tuo. I VP del mese arrivano dalla mappa Amway.</p>
    <form data-form="partenza" novalidate>
      ${campiQualifica({ valore:valoreQualifica(p), mese:p.qualifica_iniziale_mese ? meseDi(p.qualifica_iniziale_mese) : "",
                         pagamenti:p.pagamenti_iniziali, prossima:p.prossima_qualifica })}
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="chiudi">Annulla</button>
        <button class="btn primary grow">Salva</button></div>
    </form>`;
  }
  if(s === "link-gestito"){
    const g = st.linkGestito, link = base() + "#chiave=" + g.chiave;
    const testo = `Ciao ${nomeSaluto(g.nome)}! Ti ho preparato il profilo su Growup, l'app del nostro gruppo. `
      + `Apri questo link: è la tua chiave personale, salvala nella chat con te stesso e non inoltrarla.`;
    return `<h2>Il link di ${esc(g.nome)}</h2>
    <p class="small">Mandalo <b>a ${esc(nomeSaluto(g.nome))}</b>: ${g.nuovo ? "il link vecchio non funziona più; con questo rientra nel suo profilo, con tutti i suoi dati."
      : "aprendolo entra nell'app e trova il suo profilo già pronto. Da quel momento i suoi dati li aggiorna lui."}</p>
    <div class="condividi">
      <a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(testo + " " + link)}">WhatsApp</a>
      <a class="btn tg" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(testo)}">Telegram</a>
      <button class="btn" data-act="copia-gestito">Copia link</button>
    </div>
    <div class="linkbox">${esc(link)}</div>
    <p class="nota">Se crei un altro link per ${esc(nomeSaluto(g.nome))}, questo smette di funzionare.</p>
    <button class="btn wide ghost" style="margin-top:12px" data-act="chiudi">Chiudi</button>`;
  }
  if(s === "privacy") return `<h2>Informativa privacy (breve)</h2>
    ${testoPrivacy()}
    <button class="btn wide" style="margin-top:14px" data-act="chiudi">Ho capito</button>`;
  return "";
}

/* ---- 11. Azioni ---- */
/* Registra per me o, se st.target è impostato, per il partner senza app aperto nella scheda. */
async function registra(tipo, extra){
  const perAltri = !!st.target;
  const pid = st.target || st.profilo.id;
  const prendi = () => perAltri ? st.attScheda : st.att;
  const metti = l => { if(perAltri) st.attScheda = l; else st.att = l; };
  const riga = Object.assign({ partner_id:pid, tipo, quantita:1, data:oggi() }, extra || {});
  const tmp = Object.assign({ id:"tmp" + Math.random().toString(36).slice(2), inserito_il:new Date().toISOString(),
                              inserito_da:st.profilo.id }, riga);
  metti(prendi().concat([tmp])); render();
  const promessa = api.addActivity(riga);
  const per = perAltri ? ` per ${nomeSaluto(nomeDi(pid))}` : "";
  /* 063: niente più ordini né correzioni dei VP scritti a mano */
  const msg = `${ETICHETTE[tipo]} registrato${per}`;
  const dopo = () => { if(perAltri) caricaNumeri().then(render).catch(() => {}); };
  toast(msg, async () => {
    try{
      const vero = await promessa;
      await api.deleteActivity(vero.id);
      metti(prendi().filter(a => a.id !== vero.id && a.id !== tmp.id));
      render(); toast("Annullato"); dopo();
    }catch(e){ toast(messaggio(e)); }
  });
  try{
    const vero = await promessa;
    metti(prendi().map(a => a.id === tmp.id ? vero : a));
    render(); dopo();
  }catch(e){
    metti(prendi().filter(a => a.id !== tmp.id)); render();
    toast(messaggio(e));
  }
}

async function salvaObiettivi(c, pi){
  await api.saveGoal({ partner_id:st.profilo.id, settimana:settimana(), obiettivo_contatti:c, obiettivo_piani:pi });
  st.goal = { obiettivo_contatti:c, obiettivo_piani:pi, salvato:true };
}
async function salvaObiettivoMese(vp){
  await api.saveMonthGoal({ partner_id:st.profilo.id, mese:primoDelMese(), obiettivo_vp:vp });
  st.goalMese = { obiettivo_vp:vp, salvato:true };
}

async function copiaTesto(t, ok){
  try{ await navigator.clipboard.writeText(t); toast(ok); }
  catch(e){ toast("Tieni premuto sul link per copiarlo"); }
}

const AZIONI = {
  async contatto(){ await registra("contatto"); },
  async piano(){ await registra("piano"); },
  async cliente(){ await registra("cliente"); },
  obiettivi(){ st.errore = ""; st.sheet = "obiettivi"; render(); },
  "obiettivo-mese"(){ st.errore = ""; st.sheet = "obiettivo-mese"; render(); },
  importa(){ st.imp = null; st.errore = ""; st.sheet = "importa"; render(); },
  "invita-partner"(el){ const p = st.struttura.find(x => x.id === el.dataset.id); if(!invitabile(p)) return;
    /* B+ (11 dicembre 2026, scelta di Stefano): con un mio invito ancora aperto per questa persona, un link nuovo al posto del
       vecchio (che smette subito di funzionare): sempre un solo link valido e una riga sola in «I tuoi inviti» */
    const aperto = mioInvitoAperto(p.codice_amway);
    if(aperto){ rigeneraInvito(aperto); return; }
    st.invitaNome = p.nome; st.invitaCodice = p.codice_amway; st.invitaPlatino = null; st.errore = ""; st.sheet = "invita"; render(); focusSheet(); },
  "invita-platino"(el){ st.invitaNome = ""; st.invitaCodice = null; st.errore = ""; st.sheet = "invita";
    st.invitaPlatino = { sotto:el.dataset.sotto || null, sopra:el.dataset.sopra || null, titolo:el.dataset.titolo || "" }; render(); focusSheet(); },
  /* annullato, l'invito sparisce subito dall'elenco (nome compreso); nel database resta annullato e il link è rifiutato */
  async "annulla-invito"(el){
    const x = (st.invitiMiei || []).find(y => y.id === el.dataset.id);
    if(!x || !confirm(`Annullare l'invito di ${x.nome}? Il suo link smette di funzionare.`)) return;
    togliInvito(x, "Invito annullato");
  },
  /* la × di un invito scaduto: il link non vale già più, si toglie dall'elenco senza chiedere */
  "togli-invito"(el){
    const x = (st.invitiMiei || []).find(y => y.id === el.dataset.id);
    if(x) togliInvito(x, "Invito tolto dall'elenco");
  },
  "rigenera-invito"(el){
    const x = (st.invitiMiei || []).find(y => y.id === el.dataset.id);
    if(x) rigeneraInvito(x);
  },
  "copia-link"(el){ copiaTesto(el.dataset.link, "Link copiato"); },
  /* pulsanti rapidi dell'import: agiscono sulle caselle "Non ancora nell'app" senza ridisegnare il foglio;
     il pulsante usato resta acceso finché non si cambia una casella a mano */
  codice(el){ st.codiceId = el.dataset.id; st.errore = ""; st.sheet = "codice"; render(); focusSheet(); },
  storico(){ st.sheet = "storico"; render(); },
  async "mese-gruppo"(el){
    const mese = el.dataset.mese;
    if(st.sheet === "mese-gruppo" && st.meseGruppo && st.meseGruppo.mese === mese) return;
    st.meseGruppo = { mese, righe:null }; st.sheet = "mese-gruppo"; render();
    try{
      const [righe, prima] = await Promise.all([api.riepilogo(mese + "-01"), api.riepilogo(meseAvanti(mese, -1) + "-01").catch(() => [])]);
      if(st.meseGruppo && st.meseGruppo.mese === mese){ st.meseGruppo.righe = righe || []; st.meseGruppo.prima = prima || []; render(); }
    }catch(e){ if(st.meseGruppo && st.meseGruppo.mese === mese){ st.meseGruppo.errore = messaggio(e); render(); } }
  },
  "vista-io"(){ st.vista = "io"; st.target = null; render(); window.scrollTo(0, 0); },
  "vista-gruppo"(){ st.vista = "gruppo"; st.target = null; st.schedaId = null; st.fotoSchedaCod = null; st.schedaPila = []; render(); window.scrollTo(0, 0); },
  /* «Da seguire oggi»: la scheda come dal tocco su una notifica; chi non ha ancora la scheda (in attesa della mappa): il Gruppo
     su «I tuoi nuovi in partenza» */
  "ds-apri"(el){
    const id = el.dataset.id;
    ricordaPerche(el, id);
    if(id && id !== st.profilo.id && st.struttura.some(p => p.id === id)) return AZIONI["apri-scheda"]({ dataset:{ id, perche:st.perche ? "1" : "" } });
    st.vista = "gruppo"; st.target = null; st.schedaId = null; st.schedaPila = []; st.vaiNuoviPartenza = true; render(); window.scrollTo(0, 0);
  },
  /* «Fatto»: ogni motivo torna secondo la sua regola (ritornoFatto), nel database (085); Annulla lo rimette */
  "ds-fatto"(el){
    const r = daSeguireOggi().find(x => x.id === el.dataset.id);
    if(r) fattoConAnnulla(r.id, r.fatti);
  },
  "scheda-indietro"(){
    const id = st.schedaPila.pop();
    if(!id){ chiudiScheda(); return; }
    st.versoNav = -1;
    if(fotoAttiva() && st.fotoSchedaCod){ AZIONI["apri-scheda-foto"]({ dataset:{ id, indietro:"1" } }); return; }
    AZIONI["apri-scheda"]({ dataset:{ id, indietro:"1" } });
  },
  "scheda-chiudi"(){ chiudiScheda(); },
  "vista-obiettivo"(){ st.vista = "obiettivo"; st.sotto = null; st.target = null; render(); window.scrollTo(0, 0); },
  /* dal cruscotto di Io: la stessa pagina, ma come sotto-pagina (Indietro torna a Io) */
  "percorso-tutto"(){ st.percorsoTutto = !st.percorsoTutto; render(); },
  "obiettivo-da-io"(){ st.sotto = livelloDi(st); st.vista = "obiettivo"; st.target = null; render(); window.scrollTo(0, 0); },
  "scheda-tab"(el){ st.schedaTab = el.dataset.tab; render(); },
  "vista-profilo"(){ if(st.vista === "profilo") return; st.sotto = livelloDi(st); st.vista = "profilo"; st.target = null; render(); window.scrollTo(0, 0); },
  "profilo-indietro"(){ if(!tornaIndietro()){ st.vista = "io"; render(); window.scrollTo(0, 0); } },
  "obiettivo-modifica"(){ st.errore = ""; st.sheet = "obiettivo"; render(); },
  async "copia-dati"(){
    try{
      const dati = await api.copiaDati();
      const url = URL.createObjectURL(new Blob([JSON.stringify(dati, null, 1)], { type:"application/json" }));
      const a = document.createElement("a");
      a.href = url; a.download = `growup-copia-${oggi()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      salvaLocale(CHIAVE_ULTIMA_COPIA, oggi()); render();
      toast("Copia scaricata: salvala su Google Drive");
    }catch(e){ toast(messaggio(e)); }
  },
  async preferito(el){
    const id = el.dataset.id, era = st.preferiti.has(id), nome = nomeDi(id);
    if(era) st.preferiti.delete(id); else st.preferiti.add(id);
    render();
    try{
      if(era) await api.togliPreferito(st.profilo.id, id); else await api.aggiungiPreferito(st.profilo.id, id);
      toast(era ? `${nome} tolto dai preferiti` : `${nome} nei preferiti: lo trovi nella pagina Gruppo`);
    }catch(e){
      if(era) st.preferiti.add(id); else st.preferiti.delete(id);
      render(); toast(messaggio(e));
    }
  },
  /* un solo pulsante: contrae tutto (restano le linee frontali) o espande tutto */
  "struttura-tutto"(el){
    /* le linee frontali come si vedono (con le persone nascoste tolte), dal pulsante stesso */
    if(el.getAttribute("aria-pressed") === "true") st.chiusi = new Set();
    else st.chiusi = new Set((el.dataset.ids || "").split(" ").filter(Boolean));
    st.espansi = new Set();
    render();
  },
  piega(el){
    const id = el.dataset.id, insieme = senzaAccenti(st.cerca) ? st.espansi : st.chiusi;
    if(insieme.has(id)) insieme.delete(id); else insieme.add(id);
    render();
  },
  async "apri-scheda"(el){
    const p = st.struttura.find(x => x.id === el.dataset.id);
    if(!p) return;
    if(!el.dataset.perche) st.perche = null;   // aperta dal Gruppo, da un'altra scheda o da un avviso: niente riga «perché»
    ricordaPartenzaScheda();
    if(fotoAttiva()){ esciFoto(); st.schedaPila = []; }   // una scheda di oggi (per esempio da un avviso): si torna a questo mese
    /* da una scheda a un'altra (le linee frontali): si ricorda la strada per tornare indietro */
    if(el.dataset.indietro){}
    else if(st.vista === "scheda" && st.schedaId && st.schedaId !== p.id) st.schedaPila.push(st.schedaId);
    else st.schedaPila = [];
    st.schedaId = p.id; st.schedaTab = "numeri"; st.target = p.stato === "gestito" ? p.id : null; st.attScheda = [];
    st.vista = "scheda"; render(); window.scrollTo(0, 0); avviaScorriPerche();
    try{ st.attScheda = (await api.activities(p.id, primaDataAperta()) || []).filter(a => a.data >= primaDataAperta()); render(); }
    catch(e){ toast(messaggio(e)); }
    if(p.stato !== "gestito") api.numeriPersone(p.id).then(n => { st.numeriLista[p.id] = n; render(); }).catch(() => {});
    if(p.stato !== "gestito") api.partenze(p.id).then(l => { st.partenzaScheda[p.id] = (l || [])[0] || null; render(); }).catch(() => {});
    if(p.stato !== "gestito") api.ordiniInAttesa(p.id).then(l => { if((l || []).length) st.ordiniAttesa.add(p.id); else st.ordiniAttesa.delete(p.id); render(); }).catch(() => {});
    if(p.stato !== "gestito") api.seguimiDi(p.id).then(g => { st.seguimiScheda[p.id] = g || []; render(); }).catch(() => {});
    api.mesiReport(p.id).then(m => { st.mesiScheda[p.id] = m || []; render(); }).catch(() => {});
  },
  partenza(){ st.sheet = "partenza"; render(); },
  "scegli-prossima"(){ st.platinoNuovo = false; st.sheet = "prossima"; render(); },
  chiamata(el){ st.chiamataId = el.dataset.id; st.errore = ""; st.sheet = "chiamata"; render(); },
  "chiamata-ics"(el){
    const f = el.form, x = st.struttura.find(y => y.id === st.chiamataId);
    if(!f || !x) return;
    const c = datiChiamata(f), err = erroreChiamata(c);
    if(err){ mostraErroreForm(f, err); return; }
    scaricaIcs(creaIcs(Object.assign({ nome:x.nome }, c)), x.nome);
  },
  "chiamata-wa"(el){
    const f = el.form, x = st.struttura.find(y => y.id === st.chiamataId);
    if(!f || !x) return;
    const c = datiChiamata(f), err = erroreChiamata(c);
    if(err){ mostraErroreForm(f, err); return; }
    window.open("https://wa.me/?text=" + encodeURIComponent(testoChiamata(x.nome, c.data, c.ora)), "_blank", "noopener");
  },
  async nascondi(el){
    const p = st.struttura.find(x => x.id === el.dataset.id);
    if(!p) return;
    try{
      await api.nascondi(st.profilo.id, p.id);
      st.nascosti.add(p.id);
      st.vista = "gruppo"; st.schedaId = null; st.target = null; render(); window.scrollTo(0, 0);
      toast(`${p.nome} nascosto dalla tua struttura`);
    }catch(e){ toast(messaggio(e)); }
  },
  nascoste(){ st.filtroNascoste = st.nascosti.size ? "nascoste" : "visibili"; st.sheet = "nascoste"; render(); },
  "filtro-nascoste"(el){ st.filtroNascoste = el.dataset.filtro; render(); },
  /* la struttura completa parte con i gruppi chiusi (si vedono i frontali, ▸ apre un gruppo);
     tornando alla mia struttura, i gruppi tornano aperti o chiusi come prima */
  "con-nascoste"(){
    st.conNascoste = !st.conNascoste;
    if(st.conNascoste){
      st.chiusiPrima = new Set(st.chiusi);
      st.chiusi = new Set(st.struttura.filter(p => p.id !== st.profilo.id && figli(p.id).length).map(p => p.id));
    }else if(st.chiusiPrima){ st.chiusi = st.chiusiPrima; st.chiusiPrima = null; }
    render();
  },
  async "nascondi-qui"(el){
    try{
      await api.nascondi(st.profilo.id, el.dataset.id);
      st.nascosti.add(el.dataset.id);
      render(); toast(`${nomeDi(el.dataset.id)} nascosto dalla tua struttura`);
    }catch(e){ toast(messaggio(e)); }
  },
  "apri-nascosta"(el){ st.sheet = null; AZIONI["apri-scheda"](el); },
  async mostra(el){
    try{
      await api.mostra(st.profilo.id, el.dataset.id);
      st.nascosti.delete(el.dataset.id);
      if(!st.nascosti.size && st.conNascoste){ st.conNascoste = false; if(st.chiusiPrima){ st.chiusi = st.chiusiPrima; st.chiusiPrima = null; } }
      render(); toast(`${nomeDi(el.dataset.id)} di nuovo nella tua struttura`);
    }catch(e){ toast(messaggio(e)); }
  },
  async "nuovo-link"(el){
    const p = st.struttura.find(x => x.id === el.dataset.id);
    if(!p || !confirm(`Creare un nuovo link personale per ${p.nome}? Quello vecchio smetterà di funzionare.`)) return;
    try{ st.linkGestito = { nome:p.nome, chiave: await api.nuovaChiavePer(p.id), nuovo:true }; st.sheet = "link-gestito"; render(); }
    catch(e){ toast(messaggio(e)); }
  },
  async "togli-attesa"(el){
    const p = (st.inAttesa || []).find(x => x.id === el.dataset.id);
    if(!p || !confirm(`Togliere ${p.nome}?\n\nNon è nella mappa Amway: si cancellano il suo profilo e i suoi dati e l'app sul suo telefono si blocca. Non si può annullare.`)) return;
    try{ await api.togliDallaStruttura(p.id); await caricaStruttura(); render(); toast(`${p.nome} tolta`); }
    catch(e){ toast(messaggio(e)); }
  },
  async "togli-struttura"(el){
    const p = st.struttura.find(x => x.id === el.dataset.id);
    if(!p || !confirm(`Togliere ${p.nome} dalla struttura?\n\nSi cancellano il suo profilo e tutti i suoi dati e l'app sul suo telefono si blocca. Non si può annullare.`)) return;
    try{
      await api.togliDallaStruttura(p.id);
      st.schedaId = null; st.vista = "gruppo";
      await caricaTutto(); render(); toast(`${p.nome} tolta dalla struttura`);
    }catch(e){ toast(messaggio(e)); }
  },
  async "blocca-app"(el){
    const p = st.struttura.find(x => x.id === el.dataset.id), blocca = !!el.dataset.blocca;
    if(!p || (blocca && !confirm(`Bloccare l'app di ${p.nome}? Non vedrà più niente finché non la sblocchi.`))) return;
    try{ await api.bloccaApp(p.id, blocca); await caricaStruttura(); render(); toast(blocca ? `App di ${p.nome} bloccata` : `App di ${p.nome} sbloccata`); }
    catch(e){ toast(messaggio(e)); }
  },
  async "codici-tolti"(){
    try{ st.codiciTolti = await api.codiciTolti() || []; st.sheet = "codici-tolti"; render(); }catch(e){ toast(messaggio(e)); }
  },
  async "sblocca-codice"(el){
    if(!confirm(`Sbloccare il codice ${el.dataset.codice}? Con questo codice si potrà di nuovo entrare con un invito.`)) return;
    try{ await api.sbloccaCodice(el.dataset.codice); st.codiciTolti = await api.codiciTolti() || []; render(); toast("Codice sbloccato"); }
    catch(e){ toast(messaggio(e)); }
  },
  "mia-chiave"(){ st.sheet = "mia-chiave"; render(); },
  privacy(){ st.sheet = "privacy"; render(); },
  chiudi(){ chiudiSheet(); render(); },
  "traguardo-chiudi"(){ document.querySelectorAll(".traguardo").forEach(x => x.remove()); },
  "ho-gia"(){ st.invitoRiserva = st.fase === "ingresso" ? st.invito : null; st.invito = null; st.fase = "benvenuto"; render(); },
  "torna-invito"(){ st.invito = st.invitoRiserva; st.invitoRiserva = null; st.fase = "ingresso"; render(); },
  "copia-gestito"(){ copiaTesto(base() + "#chiave=" + st.linkGestito.chiave, "Link copiato"); },
  async installa(){
    if(!promptInstalla) return;
    const e = promptInstalla; promptInstalla = null;
    try{ e.prompt(); const r = await e.userChoice; if(r && r.outcome === "accepted"){ salvaLocale(CHIAVE_INSTALLA_NO, "1"); rispostaDomanda(); } }catch(x){}
    if(st.sheet === "installa" && leggiLocale(CHIAVE_INSTALLA_NO) === "1") st.sheet = null;
    render();
  },
  "installa-no"(){ salvaLocale(CHIAVE_INSTALLA_NO, "1"); rispostaDomanda(); if(st.sheet === "installa") st.sheet = null; render(); },
  /* dal Profilo: la guida per installare in un foglio (prima riapriva il passo dei «Primi passi») */
  "installa-si"(){ st.sheet = "installa"; render(); },
  "notifiche-si"(){ rispostaDomanda(); attivaNotifiche(); },
  "notifiche-no"(){ salvaLocale(chiaveNotificheChiesto(), "1"); rispostaDomanda(); render(); },
  "notifiche-spegni"(){ spegniNotifiche(); },
  async "notifiche-prova"(){ try{ const r = await api.notificaProva();
      toast(r && r.troppe ? "Hai appena mandato una prova: riprova tra un minuto (al massimo 10 al giorno)"
        : r && r.inviate ? "Notifica di prova inviata" : "Nessun telefono attivo: riattiva le notifiche"); }
    catch(e){ toast("Non riesco a mandare la prova: riprova tra poco"); } },
  "passo-apri"(el){ st.passoAperto = el.getAttribute("aria-expanded") === "true" ? "nessuno" : el.dataset.k; render(); },
  aiuto(el){ const k = el.dataset.k; if(st.aiuti.has(k)) st.aiuti.delete(k); else st.aiuti.add(k); render(); },
  "copia-chiave"(){ copiaTesto(linkPersonale(), "Link copiato: ora aggiungi Growup alla schermata Home"); },
  async "incolla-appunti"(el){
    const f = el.closest("form");
    let t = "";
    try{ t = await navigator.clipboard.readText(); }
    catch(e){ mostraErroreForm(f, "Non riesco a leggere il link copiato: tienilo premuto nel campo qui sotto e scegli Incolla."); return; }
    const l = leggiLink(t);
    if(!l || !l.chiave){ if(f.link) f.link.value = t.slice(0, 300); mostraErroreForm(f, "Quello che hai copiato non è il tuo link personale. Copia il messaggio con il link e riprova."); return; }
    salvaLocale(CHIAVE_SALVATA, "1");
    await entraConChiave(l.chiave);
  },
  "chiave-salvata"(){ salvaLocale(CHIAVE_SALVATA, "1"); render(); toast("Perfetto: ora puoi entrare da qualsiasi telefono"); },
  async "conferma-obiettivi"(){
    try{
      if(!st.goal.salvato) await salvaObiettivi(st.goal.obiettivo_contatti, st.goal.obiettivo_piani);
      if(!st.goalMese.salvato) await salvaObiettivoMese(st.goalMese.obiettivo_vp);
      rispostaDomanda(); render(); toast("Obiettivi confermati");
    }catch(e){ toast(messaggio(e)); }
  },
  async elimina(el){
    const id = el.dataset.id;
    const a = lista().find(x => x.id === id);
    if(!a || !confirm(`Eliminare "${ETICHETTE[a.tipo]}${a.vp != null ? " " + num(a.vp) + " VP" : ""}"?`)) return;
    try{
      await api.deleteActivity(id);
      if(st.target){ st.attScheda = st.attScheda.filter(x => x.id !== id); caricaNumeri().then(render).catch(() => {}); }
      else st.att = st.att.filter(x => x.id !== id);
      render(); toast("Eliminato");
    }
    catch(e){ toast(messaggio(e)); }
  },
  "copia-chiave"(){ copiaTesto(linkPersonale(), "Link personale copiato"); },
  /* l'immagine va nella condivisione del telefono (WhatsApp, Telegram…); se non si può, si apre per salvarla */
  async "condividi-immagine"(el){
    const nome = el.dataset.file;
    try{
      const blob = await (await fetch(nome)).blob();
      const file = new File([blob], nome, { type:"image/png" });
      if(navigator.canShare && navigator.canShare({ files:[file] })){ await navigator.share({ files:[file] }); return; }
    }catch(e){ if(e && e.name === "AbortError") return; }
    window.open(nome, "_blank", "noopener");
    toast("Tieni premuto sull'immagine per salvarla");
  },
  async condividi(){
    const x = st.invitoFatto; if(!x) return;
    try{ await navigator.share({ title:"Growup", text:testoInvito(x.nome), url:linkInvitoPersonale(x.codice) }); }catch(e){}
  },
  async "condividi-chiave"(){ try{ await navigator.share({ title:"La mia chiave Growup", text:testoChiave(), url:linkPersonale() }); }catch(e){} },
  async "cambia-chiave"(){
    if(!confirm("Creare un link personale nuovo? Quello vecchio smetterà di funzionare e gli altri telefoni dovranno rientrare con il nuovo.")) return;
    try{
      ricordaChiave(await api.cambiaChiave());
      salvaLocale(CHIAVE_SALVATA, null);
      st.sheet = "mia-chiave"; render(); toast("Link nuovo creato: salvalo su WhatsApp o Telegram");
    }catch(e){ toast(messaggio(e)); }
  },
  async esci(){
    const msg = st.chiave
      ? "Uscire da questo telefono? Per rientrare ti servirà il tuo link personale."
      : "Uscire da questo telefono? Questo telefono non ha il tuo link personale: senza, per rientrare dovrai chiederne uno nuovo a Stefano e Alessia.";
    if(!confirm(msg)) return;
    st.sheet = null;
    try{ await api.signOut(); }catch(e){}
    salvaLocale(CHIAVE_LOCALE, null); salvaLocale(CHIAVE_SALVATA, null); dimenticaExp();
    st.profilo = null; st.chiave = null; st.fase = "benvenuto"; render();
  },
  ricarica(){ location.reload(); },
  annulla(){ const f = toastAnnulla; document.getElementById("toast").innerHTML = ""; toastAnnulla = null; if(f) f(); }
};

function focusSheet(){ const i = document.querySelector(".sheet input"); if(i) setTimeout(() => i.focus(), 30); }

const MODULI = {
  async "perche-nuovo"(f){
    const id = st.percheNuovo, r = seguito(id), d = f.data.value, nota = f.nota.value.trim();
    if(!r) return;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(d) || d > oggi()){ st.errore = "Scegli il giorno in cui ne avete parlato (oggi o prima)."; render(); return; }
    if(nota.length > PERCHE_NOTA_MAX){ st.errore = `La nota può avere al massimo ${PERCHE_NOTA_MAX} caratteri.`; render(); return; }
    try{ await api.aggiornaNuovo(id, { perche:d, perche_nota:nota || null }); r.perche = d; r.perche_nota = nota || null; st.sheet = null; render();
      toast("Il suo perché: ne avete parlato"); }
    catch(e){ st.errore = messaggio(e); render(); }
  },
  async "incontro-nuovo"(f){
    const id = st.incontroNuovo, r = seguito(id), d = f.data.value;
    if(!r) return;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(d)){ st.errore = "Scegli il giorno dell'incontro."; render(); return; }
    try{ await api.aggiornaNuovo(id, { incontro:d }); r.incontro = d; st.sheet = null; render(); toast(`Incontro: ${riassuntoAgenda(d)}`); }
    catch(e){ st.errore = messaggio(e); render(); }
  },
  async invita(f){
    const nome = f.nome.value.trim(), codice = soloCifre(f.codice_amway.value);
    let err = "";
    if(!nome) err = "Scrivi nome e cognome della persona.";
    else if(!codice) err = "Scrivi il codice Amway Partner della persona.";
    else if(!codiceValido(codice)) err = MESSAGGI_ERRORE.codice_amway_non_valido;
    else if(soloCifre(f.codice_amway2.value) !== codice) err = "I due codici non sono uguali: controllali.";
    if(err){ mostraErroreForm(f, err); return; }
    try{
      const x = st.invitaPlatino;
      const r = x ? await api.creaInvitoPlatino(nome, codice, x.sotto, x.sopra) : await api.creaInvito(nome, codice);
      st.invitaPlatino = null; st.invitaCodice = null;
      st.invitoFatto = { nome, codice:r.codice, scade_il:r.scade_il }; st.invitaNome = ""; st.errore = ""; st.sheet = "invito-link";
      st.invitiMiei = await api.inviti() || []; render();
    }catch(e){ mostraErroreForm(f, messaggioInvita(e)); }
  },
  async codice(f){
    const codice = soloCifre(f.codice_amway.value);
    if(!codiceValido(codice)){ mostraErroreForm(f, codice ? MESSAGGI_ERRORE.codice_amway_non_valido : MESSAGGI_ERRORE.codice_amway_mancante); return; }
    try{
      const p = await api.impostaCodice(st.codiceId, codice);
      if(st.codiceId === st.profilo.id) st.profilo = Object.assign({}, st.profilo, { codice_amway:p.codice_amway });
      await caricaStruttura();
      st.sheet = null; render(); toast("Codice Amway salvato");
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async incolla(f){
    const l = leggiLink(f.link.value);
    if(!l){ mostraErroreForm(f, "Non sembra un link di Growup. Copia tutto il messaggio con il link e riprova."); return; }
    if(l.chiave){ salvaLocale(CHIAVE_SALVATA, "1"); await entraConChiave(l.chiave); return; }
    await apriInvito(l.invito); render();
  },
  async obiettivo(f){
    const cifra = Number(String(f.cifra.value).replace(/[^\d,.]/g, "").replace(/\./g, "").replace(",", "."));
    const entro = f.entro.value, perche = f.perche.value.trim();
    if(!(cifra > 0)) return mostraErroreForm(f, "Scrivi quanto vorresti guadagnare al mese, per esempio 400.");
    if(!/^\d{4}-\d{2}$/.test(entro)) return mostraErroreForm(f, "Scegli il mese entro cui vuoi arrivarci.");
    if(entro < meseDi(oggi())) return mostraErroreForm(f, "Il mese è già passato: scegline uno da adesso in avanti.");
    if(!perche) return mostraErroreForm(f, "Scrivi perché lo fai: è quello che ti fa andare avanti.");
    const o = { partner_id:st.profilo.id, cifra_mese:cifra, entro:entro + "-01", perche:perche || null, aggiornato_il:new Date().toISOString() };
    try{
      await api.salvaObiettivo(o);
      st.obiettivo = { cifra_mese:cifra, entro:o.entro, perche:o.perche };
      const primo = st.fase === "obiettivo_primo";
      if(primo) await seguimiAlPrimoIngresso();
      if(primo){ st.fase = "home"; setTimeout(riconosciPlatino, 0); }
      st.sheet = null; st.vista = primo ? "io" : "obiettivo"; if(primo) st.sezIo = "giorno"; render(); window.scrollTo(0, 0);
      /* al primo ingresso niente avviso a comparsa (scheda Oggi semplice, punto 1): le domande arrivano una al giorno */
      if(!primo) toast("Obiettivo salvato");
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async "privacy-primo"(f){
    if(!f.privacy.checked){ mostraErroreForm(f, "Per iniziare serve accettare l'informativa privacy."); return; }
    try{
      await api.accettaPrivacy(st.profilo.id);
      st.profilo.privacy_accettata_il = new Date().toISOString();
      st.fase = senzaPerche() ? "obiettivo_primo" : "home"; render();
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  chiamata(f){
    const x = st.struttura.find(y => y.id === st.chiamataId);
    if(!x) return;
    const c = datiChiamata(f), err = erroreChiamata(c);
    if(err){ mostraErroreForm(f, err); return; }
    const dati = Object.assign({ nome:x.nome }, c);
    if(suAndroid()){ vaiA(googleCalendar(dati), true); return; }
    apriIcs(creaIcs(dati), x.nome);
    if(!suIos()) toast("Apri il file per aggiungere la chiamata al calendario");
  },
  async "prossima-qualifica"(f){
    if(!f.prossima.value){ mostraErroreForm(f, "Scegli una qualifica."); return; }
    try{
      st.profilo = await api.impostaProssima(f.prossima.value);
      await caricaStruttura();
      st.sheet = null; st.platinoNuovo = false; render(); toast("Prossima qualifica salvata");
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async partenza(f){
    const q = leggiQualifica(f);
    if(q.mancaMese){ mostraErroreForm(f, `Indica il ${etichettaMese(q.qualifica).toLowerCase()}.`); return; }
    try{
      st.profilo = await api.modificaPartenza({ p_qualifica:q.qualifica, p_percentuale:q.percentuale,
                           p_qualifica_mese:q.mese, p_pagamenti:q.pagamenti });
      if((q.prossima || null) !== (st.profilo.prossima_qualifica || null)) st.profilo = await api.impostaProssima(q.prossima);
      await caricaStruttura();
      await caricaNumeri();
      st.sheet = null; render(); toast("Punto di partenza aggiornato");
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async ingresso(f){
    const q = leggiQualifica(f);
    const qual = q.qualifica;
    let err = "";
    if(q.mancaMese) err = `Indica il ${etichettaMese(q.qualifica).toLowerCase()}.`;
    else if(!f.privacy.checked) err = "Per iniziare serve accettare l'informativa privacy.";
    if(err){ mostraErroreForm(f, err); return; }
    st.occupato = true; f.querySelector("button.primary").disabled = true;
    try{
      await sessione();
      const r = await api.join({
        p_codice: st.invito, p_qualifica: qual,
        p_qualifica_mese: q.mese, p_pagamenti: q.pagamenti, p_percentuale: q.percentuale
      });
      ricordaChiave(r.chiave);
      salvaLocale(CHIAVE_SALVATA, null);
      if(q.prossima){ try{ r.profilo = await api.impostaProssima(q.prossima); }catch(e){} }
      await vaiHome(r.profilo);
      if(st.fase === "home" && senzaPerche()) st.fase = "obiettivo_primo";
      st.occupato = false; render();
    }catch(e){
      st.occupato = false; f.querySelector("button.primary").disabled = false;
      mostraErroreForm(f, messaggio(e));
    }
  },
  async obiettivi(f){
    const n = v => Math.max(0, Math.min(1000, Math.round(numIt(v) || 0)));
    try{ await salvaObiettivi(n(f.contatti.value), n(f.piani.value)); st.sheet = null; render(); toast("Obiettivi salvati"); }
    catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async "obiettivo-mese"(f){
    const vp = Math.max(0, Math.min(100000, Math.round((numIt(f.vp.value) || 0) * 100) / 100));
    try{ await salvaObiettivoMese(vp); st.sheet = null; render(); toast("Obiettivo del mese salvato"); }
    catch(e){ mostraErroreForm(f, messaggio(e)); }
  }
};

/* L'errore si mostra senza ridisegnare, così non si perde quel che è scritto. */
function mostraErroreForm(f, msg){
  let p = f.querySelector(".errore");
  if(!p){ p = document.createElement("p"); p.className = "errore"; f.appendChild(p); }
  p.textContent = msg;
}

/* ---- 11b. Persone: la Lista (dalla mini app "Dalla Lista al Sì") ----
   Ognuno ha qui i nomi della sua lista e il percorso fino al sì. Nomi e dettagli li vede solo lui (RLS "solo mio");
   allo sponsor e all'upline arrivano soltanto i numeri. Segnare un passo conta da solo l'attività
   (Contatto, Piano, Chiusura "Cliente"): lo fa il database. */
const FASI = [
  { id:"lista", nome:"In lista" }, { id:"contattato", nome:"Contattato" }, { id:"invitato", nome:"Invitato" },
  { id:"piano", nome:"Piano fatto" }, { id:"followup", nome:"Follow-up" }];
const ESITI = { partner:"Partner", cliente:"Cliente", non_ora:"Non ora", no:"No", senza_risposta:"Chiuso senza risposta" };
/* «Da riprendere» (061): un contatto avviato (da Contattato in poi, senza esito) senza passi da 14 giorni e senza una data
   in agenda da oggi in avanti è fermo; i nomi mai contattati non lo sono mai. «Ricordamelo» e il promemoria dopo la
   chiusura senza risposta usano l'agenda (057): niente colonne nuove. */
const FERMO_LISTA = 14, RICORDA_GIORNI = 30, RICORDA_CHIUSO_MESI = 6;
function giorniFermo(p){
  if(!p || p.esito || p.fase === "lista" || (p.prossima_data && p.prossima_data >= oggi())) return 0;
  const g = giorniTra(ultimoPasso(p), oggi());
  return g >= FERMO_LISTA ? g : 0;
}
/* chiuso senza risposta con il promemoria arrivato: torna in «Da riprendere» */
function daRisentire(p){ return p.esito === "senza_risposta" && !!p.prossima_data && p.prossima_data <= oggi(); }
const TIPI_PASSO = {
  contatto: { nome:"Contatto", come:["Telefono", "Messaggio", "Di persona", "Social"],
    reazione:["Aperto, incuriosito", "Gentile ma tiepido", "Dice che ha poco tempo", "Non ha risposto"] },
  invito: { nome:"Invito", come:["Piano a casa", "Videochiamata", "Uno-a-uno al bar", "Evento"],
    reazione:["Sì, appuntamento fissato", "Deve confermare", "Ha rimandato", "No"] },
  piano: { nome:"Piano", come:["A casa sua", "A casa mia", "Videochiamata", "Al bar", "Evento"],
    reazione:["Molto interessato", "Interessato", "Deve pensarci", "Poco interessato", "Non si è presentato"] },
  followup: { nome:"Follow-up", come:["Telefono", "Messaggio", "Di persona", "Videochiamata"],
    reazione:["Vuole partire", "Ha ancora dubbi", "Deve parlarne in famiglia", "Ha rimandato", "Non ha risposto"] },
  chiusura: { nome:"Chiusura" },
  nota: { nome:"Nota" }
};
/* chiuso come Partner, la nota già scritta nella prossima cosa (si cambia) */
const NOTA_DOPO_PARTNER = "Primo passo insieme";
/* "Non ora": tra quanti mesi risentirlo (il promemoria arriva 2 giorni prima) */
const RISENTI = [["1", "1 mese"], ["3", "3 mesi"], ["6", "6 mesi"], ["12", "1 anno"]], RISENTI_PRIMA = 2;
/* L'agenda (057, consegna 4): per cosa e come si sente la persona il giorno scelto. Giorno, ora e nota sono quelli della
   prossima cosa (prossima_data, prossima_ora, prossima_nota). «Fatto» chiede com'è andata: solo la risposta segna il passo. */
const AGENDA_PER = {
  lista:[["contatto", "Contatto"], ["contatto_persona", "Contatto di persona"], ["fissare_piano", "Fissare il piano"], ["piano", "Piano"],
    ["followup", "Follow-up"], ["altro", "Altro"]],
  cliente:[["consegna", "Consegna"], ["riordino", "Riordino"], ["come_trovato", "Come si è trovato"], ["far_provare", "Far provare"],
    ["auguri", "Auguri"], ["altro", "Altro"]] };
const AGENDA_COME = [["telefono", "Telefono"], ["whatsapp", "WhatsApp"], ["persona", "Di persona"]];
/* le risposte a «com'è andata»: di_nuovo riapre l'agenda per scegliere un altro giorno */
const RISPOSTE_AGENDA = {
  contatto:[["contattato", "Contattato"], ["di_nuovo", "Non risponde"]],
  contatto_persona:[["contattato", "Contattato"], ["di_nuovo", "Non l'ho visto"]],
  fissare_piano:[["piano_fissato", "Piano fissato"], ["non_ora_piano", "Non ora"], ["di_nuovo", "Non risponde"]],
  piano:[["piano_mostrato", "Piano mostrato"], ["di_nuovo", "Rimandato"]],
  followup:[["followup", "Fatto"], ["di_nuovo", "Non risponde"]],
  consegna:[["fatto", "Consegnato"], ["di_nuovo", "Rimando"]],
  riordino:[["riordinato", "Ha riordinato"], ["non_ora_riordino", "Non ora"], ["di_nuovo", "Non risponde"]],
  come_trovato:[["come_trovato", "Fatto"], ["di_nuovo", "Non risponde"]],
  far_provare:[["fatto", "Fatto"], ["di_nuovo", "Rimando"]],
  auguri:[["auguri", "Fatti"]],
  altro:[["fatto", "Fatto"], ["di_nuovo", "Rimando"]] };
const MSG_AGENDA = { contattato:"Contatto segnato", piano_fissato:"Piano fissato: un invito in più", non_ora_piano:"Segnato: per ora no",
  piano_mostrato:"Piano mostrato: un piano in più", followup:"Follow-up segnato", come_trovato:"Fatto: gli hai chiesto come si è trovato",
  auguri:"Auguri fatti", riordinato:"Ha riordinato: segna l'ordine", fatto:"Fatto" };
/* «Non ora» sul riordino (2 dicembre 2026, scelta di Stefano): vale come «Rimanda» di 7 giorni. Senza, il cliente tornava subito
   in Io tra quelli da sentire, perché il riordino era ancora atteso */
const GIORNI_NON_ORA_RIORDINO = 7;
const COME_PASSO = { telefono:"Telefono", whatsapp:"Messaggio", persona:"Di persona" };
function nomePer(k){ const x = AGENDA_PER.lista.concat(AGENDA_PER.cliente).find(y => y[0] === k); return x ? x[1] : ""; }
function nomeCome(k){ const x = AGENDA_COME.find(y => y[0] === k); return x ? x[1] : ""; }
function inAgenda(p){ return !!(p && p.prossima_data && p.prossima_per); }
/* per cosa, se non è ancora scelto: dal prossimo passo (Lista) o dal motivo per cui è da sentire (Clienti) */
function perProposto(p){
  if(p.esito === "cliente"){
    const c = compleannoDi(p);
    return c && !c.fatto && c.tra <= COMPLEANNO_PRIMA ? "auguri" : verificaDi(p) ? "come_trovato" : "riordino";
  }
  return { contatto:"contatto", invito:"fissare_piano", piano:"piano", followup:"followup", chiusura:"followup" }[passoProposto(p)] || "altro";
}
/* «domani alle 18:30, telefono» */
function riassuntoAgenda(d, ora, come){
  const g = giorniTra(oggi(), d);
  return [`${g === 0 ? "oggi" : g === 1 ? "domani" : `${GIORNI_SETT[new Date(d + "T12:00:00").getDay()]} ${Number(d.slice(8))}`}${ora ? " alle " + ora : ""}`,
    come ? nomeCome(come).toLowerCase() : ""].filter(Boolean).join(", ");
}
const ICONA_CAL = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M3 10h18M8 3v4M16 3v4"></path></svg>`;
function btnAgenda(p){ return `<button class="cal${inAgenda(p) ? " on" : ""}" data-act="agenda" data-id="${esc(p.id)}" aria-label="${inAgenda(p) ? "Cambia l'agenda di" : "Metti in agenda"} ${esc(p.nome)}">${ICONA_CAL}</button>`; }
function piuMesi(d, m){ const x = new Date(d + "T00:00:00Z"); x.setUTCMonth(x.getUTCMonth() + m); return x.toISOString().slice(0, 10); }
/* 10 dicembre 2026 (scelta di Stefano): chi è chiuso come Partner non si vede più di default (né in «Tutti» né in «Chiusi»):
   chi inizia l'attività si segue nel Gruppo. Si vede solo con il filtro «Partner», in fondo. */
const FILTRI_LISTA = [
  { id:"tutti", nome:"Tutti", ok:p => p.esito !== "partner" },
  { id:"lista", nome:"In lista", ok:p => !p.esito && p.fase === "lista" },
  { id:"corso", nome:"In corso", ok:p => !p.esito && p.fase !== "lista" },
  { id:"riprendere", nome:"Da riprendere", ok:p => p.esito === "non_ora" || giorniFermo(p) > 0 || daRisentire(p) },
  { id:"chiusi", nome:"Chiusi", ok:p => p.esito && p.esito !== "non_ora" && p.esito !== "partner" },
  { id:"partner", nome:"Partner", ok:p => p.esito === "partner" }];

function uuid(){ return crypto.randomUUID ? crypto.randomUUID()
  : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)); }
async function caricaPersone(){
  try{
    const [persone, passi] = await Promise.all([api.persone(), api.passi()]);
    st.persone = persone || []; st.passi = passi || [];
  }catch(e){ st.persone = st.persone || []; st.passi = st.passi || []; }
  /* 055: chi si cancella entro 30 giorni (24 mesi senza passi né ordini); lo calcola il database */
  try{ st.scadenze = Object.fromEntries((await api.contattiInScadenza() || []).map(x => [x.persona_id, x.si_cancella_il])); }
  catch(e){ st.scadenze = st.scadenze || {}; }
  try{
    const [c, pc] = await Promise.all([api.cerchie(), api.personeCerchie()]);
    st.cerchie = (c || []).sort((a, b) => a.nome.localeCompare(b.nome, "it")); st.pc = pc || [];
  }catch(e){ st.cerchie = st.cerchie || []; st.pc = st.pc || []; }
  if(st.cerchiaLista && !st.cerchie.some(c => c.id === st.cerchiaLista)) st.cerchiaLista = null;
  if(st.cerchiaClienti && !st.cerchie.some(c => c.id === st.cerchiaClienti)) st.cerchiaClienti = null;
}
/* 055: «si cancella tra N giorni» per chi è fermo da quasi 24 mesi (null se non scade entro 30 giorni) */
function scadenzaDi(pid){ const d = (st.scadenze || {})[pid]; return d ? Math.max(0, giorniTra(oggi(), d)) : null; }
function testoScadenza(n){ return n === 0 ? "si cancella stanotte" : n === 1 ? "si cancella domani" : `si cancella tra ${n} giorni`; }
function avvisoScadenza(p){ const n = scadenzaDi(p.id); return n === null ? "" :
  `<p class="small scade" style="margin:6px 0 0">${testoScadenza(n).replace(/^s/, "S")}: nessun passo né ordine da quasi 24 mesi. Un passo o un ordine nuovo la tiene.</p>`; }
/* le cerchie di una persona (id) e chi sta in una cerchia */
function cerchieDi(pid){ return (st.pc || []).filter(x => x.persona_id === pid).map(x => x.cerchia_id); }
function inCerchia(pid, cid){ return (st.pc || []).some(x => x.persona_id === pid && x.cerchia_id === cid); }
/* le cerchie della Lista e quelle dei Clienti sono separate (054): ognuna vale nella sua sezione */
function tipoCerchie(){ return st.sezPersone === "clienti" ? "clienti" : "lista"; }
function cerchieTipo(t){ return (st.cerchie || []).filter(c => (c.tipo || "lista") === t); }
function idCerchia(){ return tipoCerchie() === "clienti" ? st.cerchiaClienti : st.cerchiaLista; }
function scegliCerchia(id){ if(tipoCerchie() === "clienti") st.cerchiaClienti = id; else st.cerchiaLista = id; }
function cerchiaScelta(){ const id = idCerchia(); return id ? cerchieTipo(tipoCerchie()).find(c => c.id === id) || null : null; }
/* chi può stare nelle cerchie della sezione: i nomi della Lista o i clienti */
function personeSezione(){ return tipoCerchie() === "clienti" ? clientiTutti() : st.persone.filter(p => p.esito !== "cliente"); }
/* la riga delle cerchie sotto i filtri e, con una cerchia scelta, i suoi pulsanti */
function rigaCerchie(base){
  const t = tipoCerchie(), cerchia = cerchiaScelta();
  /* nei Clienti il primo pulsante è «Tutti i clienti»; nella Lista no (Stefano): da una cerchia si torna ritoccandola */
  const tutti = t === "clienti" && cerchieTipo(t).length ? `<button class="btn small cerchia${cerchia ? "" : " on"}" data-act="filtro-cerchia" data-id="" aria-pressed="${!cerchia}">Tutti i clienti · ${base.length}</button>` : "";
  return `<div class="row filtri cerchie-lista" style="gap:6px;margin-top:6px">${tutti}${cerchieTipo(t).map(c => { const on = cerchia && cerchia.id === c.id;
      return `<button class="btn small cerchia${on ? " on" : ""}" data-act="filtro-cerchia" data-id="${esc(c.id)}" aria-pressed="${!!on}">${esc(c.nome)} · ${base.filter(p => inCerchia(p.id, c.id)).length}</button>`; }).join("")}
      <button class="btn small ghost" data-act="cerchia-nuova">+ Cerchia</button></div>
    ${cerchia ? `<div class="cerchia-barra"><span class="small">Cerchia <b>${esc(cerchia.nome)}</b></span>
      <span class="row" style="gap:4px"><button class="btn link small" data-act="cerchia-aggiungi">${t === "clienti" ? "Aggiungi clienti" : "Aggiungi nomi"}</button>
      <button class="btn link small" data-act="cerchia-rinomina">Rinomina</button>
      <button class="btn link small" data-act="cerchia-elimina">Elimina</button></span></div>` : ""}`;
}
/* una cerchia scelta ancora vuota: lo si dice, invece di mostrare solo zeri */
function cerchiaVuota(base){
  const c = cerchiaScelta();
  if(!c || base.some(p => inCerchia(p.id, c.id))) return "";
  return `<div class="cerchia-vuota"><p class="small" style="margin:10px 0 6px">La cerchia «${esc(c.nome)}» è ancora vuota.</p>
    <div class="row" style="gap:6px"><button class="btn small primary" data-act="cerchia-aggiungi">${tipoCerchie() === "clienti" ? "Aggiungi clienti" : "Aggiungi nomi"}</button>
    <button class="btn small ghost" data-act="filtro-cerchia" data-id="">${tipoCerchie() === "clienti" ? "Mostra tutti i clienti" : "Mostra tutta la lista"}</button></div></div>`;
}
/* «Cerchie: …» nella scheda (solo quelle della sezione), con il pulsante per metterla in una cerchia o crearne una */
function cerchiePersona(p, t){
  const l = cerchieTipo(t).filter(c => inCerchia(p.id, c.id));
  return `<p class="small cerchie-persona" style="margin:6px 0 0">${l.length ? `Cerchie: ${l.map(c => `<span class="pill">${esc(c.nome)}</span>`).join(" ")} ` : ""}<button
    class="btn link small" data-act="persona-cerchie" data-t="${t}" style="min-height:0;padding:0 4px">${l.length ? "Cambia le cerchie" : "+ Aggiungi a una cerchia"}</button></p>`;
}
/* le caselle delle cerchie nei fogli di una persona */
function campoCerchie(t, scelte){
  const cc = cerchieTipo(t);
  if(!cc.length) return "";
  return `<fieldset class="field cerchie-scelta"><span>Cerchie <i>(facoltativo)</i></span>
    <div class="row wrap" style="gap:6px;margin-top:4px">${cc.map(c => `<label class="chip"><input type="checkbox" name="cerchia" value="${esc(c.id)}"${scelte.includes(c.id) ? " checked" : ""}><span>${esc(c.nome)}</span></label>`).join("")}</div></fieldset>`;
}
/* 070/071 (27 novembre 2026, regole di Stefano): segnando un passo il database spunta da solo i passi precedenti che mancano
   (invito → contatto; piano → contatto, invito; follow-up e chiusura come Partner → contatto, invito, piano; mai il follow-up).
   Nel modulo lo si dice prima: «Segna anche il contatto.», «Segna anche contatto e invito.»…; niente se non manca niente. */
const PASSI_PRIMA = { invito:["contatto"], piano:["contatto", "invito"], followup:["contatto", "invito", "piano"], chiusura:["contatto", "invito", "piano"] };
function mancanoPrima(p, tipo){
  const ci = new Set(passiDi(p.id).map(s => s.tipo)), m = (PASSI_PRIMA[tipo] || []).filter(t => !ci.has(t));
  if(!m.length) return "";
  if(m.length === 1) return `Segna anche ${{ contatto:"il contatto", invito:"l'invito", piano:"il piano" }[m[0]]}.`;
  return `Segna anche ${m.slice(0, -1).join(", ")} e ${m[m.length - 1]}.`;
}
/* la chiusura solo con l'esito Partner */
function mancanoPerPartner(p){ return mancanoPrima(p, "chiusura"); }
function passiDi(id){ return st.passi.filter(s => s.persona_id === id).sort((a, b) => a.data < b.data ? 1 : a.data > b.data ? -1 : a.creato_il < b.creato_il ? 1 : -1); }
function indiceFase(f){ return Math.max(0, FASI.findIndex(x => x.id === f)); }
function aperta(p){ return !p.esito || p.esito === "non_ora"; }
function passoProposto(p){
  return p.esito ? "nota" : { lista:"contatto", contattato:"invito", invitato:"piano", piano:"followup", followup:"chiusura" }[p.fase] || "contatto";
}
/* senzaNota: la nota va sotto, intera (punto 6, 12 dicembre 2026: notaDi e .nota-agenda) */
function testoProssima(p, senzaNota){
  if(!p.prossima_data) return "";
  const g = giorniTra(oggi(), p.prossima_data);
  /* «Oggi» e «Domani» bastano, senza la data (27 novembre 2026, scelta di Stefano: il testo stava su due righe a 360 px) */
  return `${g < 0 ? "In ritardo · " + dataIt(p.prossima_data) : g === 0 ? "Oggi" : g === 1 ? "Domani" : dataIt(p.prossima_data)}${p.prossima_ora ? " · " + String(p.prossima_ora).slice(0, 5) : ""}${
    p.prossima_come ? " · " + nomeCome(p.prossima_come).toLowerCase() : ""}${p.prossima_per ? " · " + nomePer(p.prossima_per).toLowerCase() : ""}${p.prossima_nota && !senzaNota ? " · " + p.prossima_nota : ""}`;
}
/* Il motivo dell'appuntamento si legge sempre tutto (12 dicembre 2026, punto 6 e decisione E di Stefano; «motivo sempre
   leggibile» del 9 dicembre): ovunque compare un appuntamento (schede di Lista e Clienti, Oggi, l'appuntamento in cima,
   «Prossimi 7 giorni») sulla prima riga tipo e scopo, sotto la nota intera, che va a capo su più righe: mai tagliata. */
function notaDi(p){ return p && p.prossima_data && p.prossima_nota ? String(p.prossima_nota) : ""; }
function vNotaAgenda(nota){ return nota ? `<span class="nota-agenda">${esc(nota)}</span>` : ""; }
/* A 360 px il testo intero dell'appuntamento andava a capo (27 novembre 2026, scelta di Stefano): nella riga della Lista e dei
   Clienti solo quando e per cosa; nella scheda, in grassetto quando e sotto, piccolo, come, per cosa e nota. Se non ci sta,
   i puntini (classe .una-riga). «Oggi», «Domani», «2 dicembre», con l'ora se c'è; «In ritardo · 24 novembre» senza l'ora. */
function quandoAgenda(p){
  if(!p.prossima_data) return "";
  const g = giorniTra(oggi(), p.prossima_data);
  /* in ritardo l'ora non serve più (e con la data non ci starebbe) */
  return g < 0 ? "In ritardo · " + dataIt(p.prossima_data)
    : `${g === 0 ? "Oggi" : g === 1 ? "Domani" : dataIt(p.prossima_data)}${p.prossima_ora ? " · " + String(p.prossima_ora).slice(0, 5) : ""}`;
}
/* «Domani · 18:30 · fissare il piano» (la riga); in ritardo «In ritardo · follow-up» (la data è nella scheda) */
function rigaAgenda(p){ return [p.prossima_data && p.prossima_data < oggi() ? "In ritardo" : quandoAgenda(p),
  p.prossima_per ? nomePer(p.prossima_per).toLowerCase() : ""].filter(Boolean).join(" · "); }
/* «WhatsApp · fissare il piano» (tipo e scopo, sotto il quando, nella scheda); la nota va sotto, intera */
function dettagliAgenda(p){ return [p.prossima_come ? nomeCome(p.prossima_come) : "", p.prossima_per ? nomePer(p.prossima_per).toLowerCase() : ""].filter(Boolean).join(" · "); }
/* «Non ora · 25 febbraio»: il giorno in cui risentirlo (scelto chiudendo), se no la data in agenda */
function risentiDi(p){ const m = /^da risentire il (.+)$/.exec(p.prossima_nota || ""); return m ? m[1] : p.prossima_data ? dataIt(p.prossima_data) : ""; }
/* il riquadro «In agenda» della scheda (Lista e Clienti): quando in grassetto; sotto tipo e scopo, e sotto ancora la nota
   intera, che va a capo (punto 6); la × lo toglie */
function testoAgendaScheda(p, togli){
  const d = dettagliAgenda(p), n = notaDi(p);
  return `<span class="row prossima-testo" style="gap:6px;align-items:center"><b class="grow una-riga${inAgenda(p) ? " agenda-testo" : ""}">${esc(quandoAgenda(p))}</b>
        ${togli}</span>${d ? `<span class="small prossima-dettagli">${esc(d)}</span>` : ""}${n ? `<span class="small prossima-nota">${esc(n)}</span>` : ""}`;
}
/* Su Io, come promemoria: tutte le persone con cui è iniziato un percorso (da Contattato in poi), aperte o "Non ora"
   con una data, tranne quelle che ho tolto da Io. Prima chi ha una data (in ritardo, oggi, prossimi giorni), poi le altre. */
function ultimoPasso(p){ const s = passiDi(p.id)[0]; return s ? s.data : String(p.creato_il || oggi()).slice(0, 10); }
/* le persone della Lista in corso o in agenda (tranne chi ho tolto da Io): la base di daFare e di «Prossimi 7 giorni» */
function personeInCorso(){
  /* chi è ancora «In lista» entra solo se l'ho messo in agenda (057) */
  return st.persone.filter(p => !p.nascosta_io && (p.fase !== "lista" || p.prossima_data) && (!p.esito || ((p.esito === "non_ora" || p.esito === "senza_risposta") && p.prossima_data)));
}
function daFare(){
  const l = personeInCorso();
  const conData = l.filter(p => p.prossima_data).sort(perGiornoEOra);
  return {
    ritardo: conData.filter(p => p.prossima_data < oggi()),
    oggi: conData.filter(p => p.prossima_data === oggi()),
    presto: conData.filter(p => p.prossima_data > oggi() && p.prossima_data <= piuGiorni(oggi(), 4)),
    corso: l.filter(p => !p.prossima_data || p.prossima_data > piuGiorni(oggi(), 4))
      .sort((a, b) => indiceFase(b.fase) - indiceFase(a.fase) || (ultimoPasso(a) < ultimoPasso(b) ? -1 : 1))
  };
}
/* a parità di giorno: prima chi non ha l'ora, poi in ordine di ora (4 dicembre 2026) */
function perGiornoEOra(a, b){
  if(a.prossima_data !== b.prossima_data) return a.prossima_data < b.prossima_data ? -1 : 1;
  return (a.prossima_ora ? minutiDi(a.prossima_ora) : -1) - (b.prossima_ora ? minutiDi(b.prossima_ora) : -1);
}

/* ---- L'appuntamento in cima a Io (4 dicembre 2026, scelte di Stefano) ----
   Solo gli appuntamenti di OGGI con l'ora, della Lista e dei Clienti insieme (quelli della lista di oggi: chi è tolto da Io
   non c'è). Uno sale in cima quando parte il suo promemoria: l'anticipo scelto (prossima_avviso, vuoto = 30 minuti), ma
   almeno 30 minuti e al massimo 2 ore; «Il giorno prima» (o più) e «Nessun avviso» valgono 30 minuti. Non dipende dalla
   notifica: l'app fa il conto da sola. «Tra 10 minuti», poi «Adesso» per 15 minuti, poi «Era alle 10»: resta in cima finché
   non si tocca Fatto o Più tardi, ma un appuntamento che entra nel suo promemoria gli passa davanti. Negli altri momenti una
   riga grigia con il prossimo appuntamento di oggi («Alle 18 chiama Anna») e «La prossima cosa» resta quella di sempre.
   Lo stesso appuntamento non si vede mai in due punti: chi è in cima o nella riga grigia esce dalle righe sotto.
   Solo i dati dell'agenda, niente database. Usato da vListaOggi e, nel percorso di partenza, da vOggiLista e vOggiPerTe. */
const CIMA_MIN = 30, CIMA_MAX = 120, CIMA_ADESSO = 15;
function minutiDi(t){ const [h, m] = String(t).slice(0, 5).split(":").map(Number); return h * 60 + (m || 0); }
function minutiAdesso(){ return minutiDi(fmtOra.format(new Date())); }
function anticipoCima(p){
  const a = p.prossima_avviso == null ? AVVISO_PREDEFINITO : Number(p.prossima_avviso);
  return a < 0 || a >= GIORNO ? CIMA_MIN : Math.min(CIMA_MAX, Math.max(CIMA_MIN, a));
}
/* gli appuntamenti di oggi con l'ora, in ordine di ora, con lo stato: dopo (prima del promemoria), arrivo, adesso, passato */
function appuntamentiConOra(voci){
  const g = oggi(), ora = minutiAdesso();
  return (voci || vociOggi().oggi).filter(x => x.p.prossima_data === g && x.p.prossima_ora).map(x => {
    const t = minutiDi(x.p.prossima_ora), tra = t - ora;
    return { p:x.p, t, tra, stato:tra > anticipoCima(x.p) ? "dopo" : tra > 0 ? "arrivo" : -tra < CIMA_ADESSO ? "adesso" : "passato" };
  }).sort((a, b) => a.t - b.t || String(a.p.nome).localeCompare(String(b.p.nome), "it"));
}
/* cima: l'appuntamento in cima (in arrivo o adesso, se no il primo passato); dopo: la riga grigia; ids: chi non si ripete
   sotto; futuri: chi ha un appuntamento più tardi oggi (non è «La prossima cosa», resta nelle righe con la sua ora) */
function appuntamentoOggi(voci){
  const l = appuntamentiConOra(voci);
  const cima = l.find(x => x.stato === "arrivo" || x.stato === "adesso") || l.find(x => x.stato === "passato") || null;
  const dopo = l.find(x => x.stato === "dopo") || null;
  return { cima, dopo, ids:new Set([cima, dopo].filter(Boolean).map(x => x.p.id)), futuri:new Set(l.filter(x => x.stato === "dopo").map(x => x.p.id)) };
}
const NESSUN_APPUNTAMENTO = { cima:null, dopo:null, ids:new Set(), futuri:new Set() };
/* «Alle 10», «Alle 10:30», «All'1» */
function alleOra(t){ const [h, m] = String(t).slice(0, 5).split(":").map(Number); return `${h === 1 ? "All'" : "Alle "}${h}${m ? ":" + String(m).padStart(2, "0") : ""}`; }
/* il verbo dal «Come» scelto (senza, «senti»): «chiama Anna», «scrivi ad Anna», «vedi Anna», «senti Anna» */
const VERBO_COME = { telefono:"chiama", whatsapp:"scrivi a", persona:"vedi" };
function azioneAppuntamento(p){
  const v = VERBO_COME[p.prossima_per === "contatto_persona" ? "persona" : p.prossima_come] || "senti", n = nomeSaluto(p.nome);
  return v === "scrivi a" && /^a/i.test(n) ? `scrivi ad ${n}` : `${v} ${n}`;
}
/* il motivo, neutro (l'app non sa se è un uomo o una donna), solo se è stato scelto; la nota dopo, se c'è */
const MOTIVO_CIMA = { contatto:"Per il contatto", contatto_persona:"Per il contatto di persona", fissare_piano:"Per fissare il piano",
  piano:"Per il piano", followup:"Per il follow-up", consegna:"Per la consegna", riordino:"Per il riordino",
  come_trovato:"Per sapere come va con il prodotto", far_provare:"Per far provare un prodotto", auguri:"Per gli auguri" };
/* lo scopo da solo («Per fissare il piano»); nel blocco in cima la nota va sotto, intera (punto 6) */
function scopoAppuntamento(p){
  let m = MOTIVO_CIMA[p.prossima_per] || "";
  if(p.prossima_per === "come_trovato" && p.esito === "cliente"){ const v = verificaDi(p); if(v && v.nuovi[0]) m = `Per sapere come va con ${v.nuovi[0].nome}`; }
  return m;
}
function motivoAppuntamento(p){ return [scopoAppuntamento(p), p.prossima_nota || ""].filter(Boolean).join(" · "); }
/* «Tra 10 minuti», «Tra 1 ora e 20 minuti», «Adesso», «Era alle 10» */
function quandoCima(c){
  if(c.stato === "adesso") return "Adesso";
  if(c.stato === "passato") return alleOra(c.p.prossima_ora).replace(/^A/, "Era a");
  const ore = Math.floor(c.tra / 60), min = c.tra % 60;
  return "Tra " + [ore ? (ore === 1 ? "1 ora" : `${ore} ore`) : "", min ? (min === 1 ? "1 minuto" : `${min} minuti`) : ""].filter(Boolean).join(" e ");
}
/* il blocco in cima: quando, «Alle 10 chiama Anna» (passata l'ora «Chiama Anna»), il motivo, Fatto e Più tardi */
function vAppuntamentoCima(c){
  const p = c.p, kc = p.esito === "cliente", motivo = motivoAppuntamento(p);
  const titolo = c.stato === "passato" ? azioneAppuntamento(p).replace(/^./, x => x.toUpperCase()) : `${alleOra(p.prossima_ora)} ${azioneAppuntamento(p)}`;
  return `<div class="appuntamento-cima" data-stato="${c.stato}">
    <div class="spread"><span class="eyebrow pesca">${esc(quandoCima(c))}</span>
      <button class="x" data-act="togli-da-io" data-id="${esc(p.id)}" aria-label="Togli ${esc(p.nome)} dalla scheda Oggi">×</button></div>
    <button class="prossima-titolo" data-act="${kc ? "apri-cliente" : "apri-persona"}" data-id="${esc(p.id)}"${attrPerche("Oggi", "", esc([alleOra(p.prossima_ora), motivo].filter(Boolean).join(" · ")), "agenda")}>${esc(titolo)}
      <span class="pill mini tag tag-${kc ? "cliente" : "lista"}">${kc ? "Cliente" : "Lista"}</span></button>
    ${motivo ? `<p class="small motivo-cima" style="margin:0">${esc(scopoAppuntamento(p))}${scopoAppuntamento(p) ? vNotaAgenda(notaDi(p)) : esc(notaDi(p))}</p>` : ""}
    <div class="prossima-azioni">
      ${inAgenda(p) ? `<button class="btn primary" data-act="agenda-fatto" data-id="${esc(p.id)}">Fatto</button>`
        : `<button class="btn primary" data-act="prossima-fatto" data-k="${kc ? "cliente" : "lista"}" data-id="${esc(p.id)}">${kc ? "Apri" : "Segna il passo"}</button>`}
      <button class="btn" data-act="agenda" data-id="${esc(p.id)}" data-dopo="ora">Più tardi</button></div>
  </div>`;
}
const ICONA_ORA = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>`;
/* la riga grigia: il prossimo impegno di oggi, che non è ancora il momento di fare */
function vRigaDopo(d){
  if(!d) return "";
  const p = d.p, kc = p.esito === "cliente";
  return `<button class="riga-appuntamento" data-act="${kc ? "apri-cliente" : "apri-persona"}" data-id="${esc(p.id)}"${attrPerche("Oggi", "",
    esc([alleOra(p.prossima_ora), motivoAppuntamento(p)].filter(Boolean).join(" · ")), "agenda")}>${ICONA_ORA}
    <span class="grow">${esc(`${alleOra(p.prossima_ora)} ${azioneAppuntamento(p)}`)}</span><span class="fr" aria-hidden="true">›</span></button>`;
}
/* in cima a una card: la riga grigia sopra «La prossima cosa»; con un appuntamento in cima, la riga grigia sotto di lui */
function conAppuntamenti(ap, testa){
  return ap.cima ? `${testa}${vRigaDopo(ap.dopo)}` : `${vRigaDopo(ap.dopo)}${testa}`;
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { anticipoCima, alleOra, azioneAppuntamento, quandoCima });
/* ogni minuto, con Io aperta e un appuntamento con l'ora oggi: «Tra 10 minuti» diventa «Tra 9 minuti», poi «Adesso»
   (render riscrive la pagina solo se è cambiata) */
setInterval(() => {
  try{
    if(document.visibilityState === "visible" && st.fase === "home" && st.vista === "io" && !st.sheet && st.profilo
      && (st.persone || []).some(p => p.prossima_data === oggi() && p.prossima_ora)) render();
  }catch(e){}
}, 60000);

/* da quando è nella Lista (giorno di creato_il, ora italiana): «dal 5 ottobre (37 giorni)», «da oggi» */
/* «Prossima azione» (11 dicembre 2026, scelta A di Stefano) al posto di «In lista dal … (N giorni)», per chi non è chiuso.
   Riga 1: «Prossima azione: …», con la stessa catena dei suggerimenti di «Per cosa» (perProposto): nessun passo → contattare;
   contatto → fissare il piano; invito → fare il piano; piano → follow-up; follow-up → follow-up. Con un appuntamento in agenda
   vale il suo «Per cosa» («piano», «fissare il piano»…). Riga 2, sotto, solo se serve e su una riga sua (a 360 px niente va a capo): fermo da 14 giorni
   («! Fermo da N giorni», ambra), altrimenti l'agenda in verde («Mar 15 dic, 18:30», «Oggi, 18:30»), «In ritardo dal 9 dic». */
const AZIONE_DA_FASE = { lista:"contattare", contattato:"fissare il piano", invitato:"fare il piano", piano:"follow-up", followup:"follow-up" };
/* in agenda il suo «Per cosa» (11 dicembre 2026: «Prossima azione: piano», con il giorno sotto); «Contatto di persona» non ci
   starebbe a 360 px: «contatto» e sotto «… · di persona» */
const AZIONE_DA_PER = { contatto:"contatto", contatto_persona:"contatto", fissare_piano:"fissare il piano", piano:"piano",
  followup:"follow-up", altro:"altro" };
/* l'azione da fare per chi è nella Lista: la stessa parola nella Lista, nel motivo della scheda Oggi e in «Prossimi 7 giorni»
   (11 dicembre 2026, punto 2f: prima Oggi diceva «Invito», «Piano», il nome del passo da segnare) */
function azioneDi(p){ return (inAgenda(p) && AZIONE_DA_PER[p.prossima_per]) || AZIONE_DA_FASE[p.fase] || "contattare"; }
function prossimaAzione(p){
  if(!p || p.esito) return null;
  const azione = azioneDi(p);
  const fermo = giorniFermo(p);
  if(fermo) return { azione, sotto:`! Fermo da ${fermo} giorni`, cl:"fermo-testo" };
  if(!p.prossima_data) return { azione, sotto:"", cl:"" };
  const g = giorniTra(oggi(), p.prossima_data), ora = p.prossima_ora ? String(p.prossima_ora).slice(0, 5) : "";
  const gb = giornoBreve(p.prossima_data), n = parseInt(gb, 10);
  const quando = g < 0 ? `In ritardo ${n === 1 ? "dal 1°" + gb.slice(1) : n === 8 || n === 11 ? "dall'" + gb : "dal " + gb}`
    : `${g === 0 ? "Oggi" : g === 1 ? "Domani" : giornoCorto(p.prossima_data)}${ora ? ", " + ora : ""}`;
  return { azione, sotto:quando + (inAgenda(p) && p.prossima_per === "contatto_persona" ? " · di persona" : ""), cl:inAgenda(p) ? "agenda-testo" : "" };
}
/* registrato come cliente sul sito Amway (ha il codice cliente) ma senza nessun ordine */
function maiComprato(p){ return !!p.codice_cliente && p.esito !== "cliente" && !st.ordini.some(o => o.persona_id === p.id); }
/* riga della Lista: i 5 pallini delle fasi solo per chi è ancora in percorso; chiusa come Partner o Cliente un piccolo ✓
   verde, con gli altri esiti niente (27 novembre 2026, scelta di Stefano). Il testo sotto il nome non cambia. */
function rigaPersona(p, suIo, tag){
  const fermo = giorniFermo(p), pa = prossimaAzione(p);
  return `<li class="${suIo ? "su-io" : "con-cal"}${fermo ? " fermo" : ""}"><button class="persona" data-act="apri-persona" data-id="${esc(p.id)}">
      <span class="grow"><b>${esc(p.nome)}</b>${tag ? ` <span class="pill mini tag tag-lista">${esc(tag)}</span>` : ""}${maiComprato(p) ? ` <span class="pill g mini">Mai comprato</span>` : ""}${p.origine
        ? `<br><span class="small origine">${esc(p.origine)}</span>` : ""}${pa ? `<br><span class="small prossima-azione">Prossima azione: ${esc(pa.azione)}</span>${
          pa.sotto ? `<br><span class="small sotto-azione ${pa.cl}">${esc(pa.sotto)}</span>` : ""}${scadenzaDi(p.id) !== null ? `<br><span class="small scade">${testoScadenza(scadenzaDi(p.id))}</span>` : ""}`
        : `<br><span class="small">${p.esito === "non_ora" ? esc(`Non ora${risentiDi(p) ? " · " + risentiDi(p) : ""}`)
        : `${ESITI[p.esito]}${p.prossima_data ? ` · <span class="${inAgenda(p) ? "agenda-testo" : ""}">${esc(quandoAgenda(p))}</span>` : ""}`}${
          scadenzaDi(p.id) !== null ? ` · <span class="scade">${testoScadenza(scadenzaDi(p.id))}</span>` : ""}</span>`}</span>
      ${p.esito ? (p.esito === "partner" || p.esito === "cliente" ? `<span class="esito-si" role="img" aria-label="${ESITI[p.esito]}">✓</span>` : "")
        : `<span class="punti" aria-hidden="true">${FASI.map((x, i) => `<i class="${i <= indiceFase(p.fase) ? "on" : ""}"></i>`).join("")}</span>`}
    </button>${suIo ? `<button class="x" data-act="togli-da-io" data-id="${esc(p.id)}" aria-label="Togli ${esc(p.nome)} dalla scheda Oggi">×</button>` : btnAgenda(p)}</li>`;
}

function vPersone(){
  if(st.sezPersone === "clienti") return vClienti();
  if(st.sezPersone === "target") return vTarget();
  if(st.personaId) return vPersona();
  const filtro = FILTRI_LISTA.find(x => x.id === st.filtroLista) || FILTRI_LISTA[0];
  const q = senzaAccenti(st.cercaLista || "");
  /* i clienti stanno in Clienti, non nella lista */
  const nellaLista = st.persone.filter(p => p.esito !== "cliente");
  /* l'ultimo nome inserito sta in cima */
  const cerchia = cerchiaScelta();
  const l = nellaLista.filter(filtro.ok).filter(p => !cerchia || inCerchia(p.id, cerchia.id))
    .filter(p => !q || senzaAccenti(p.nome + " " + (p.origine || "")).includes(q))
    .sort((a, b) => String(b.creato_il || "").localeCompare(String(a.creato_il || "")) || a.nome.localeCompare(b.nome, "it"));
  return `${vMotivoLista()}<div class="card">
    <div class="spread testa-sezione"><span class="con-aiuto"><span class="eyebrow">La mia lista</span>${aiutoBtn("lista")}</span>
      <span class="pulsanti"><button class="btn small" data-act="persone-tante">Importa</button>
      <button class="btn small primary" data-act="persona-nuova">+ Nome</button></span></div>
    ${aiutoTesto("lista", `Qui scrivi i nomi delle persone che conosci e segui ogni contatto passo per passo. I nomi li vedi solo tu:
      alla tua upline arrivano solo i numeri (quanti contatti, quanti piani). Un nome senza passi da 24 mesi si cancella da solo:
      30 giorni prima lo trovi segnato «si cancella tra…», e un passo nuovo lo tiene.`)}
    ${st.persone.length ? `
    <input type="search" id="cerca-lista" class="cerca" placeholder="Cerca un nome…" autocomplete="off" aria-label="Cerca un nome" value="${esc(st.cercaLista || "")}">
    <div class="row filtri scelte-rapide" style="gap:6px;margin-top:8px">${FILTRI_LISTA.map(x => {
      const n = nellaLista.filter(x.ok).filter(p => !cerchia || inCerchia(p.id, cerchia.id)).length;
      return `<button class="btn small${x.id === filtro.id ? " on" : ""}" data-act="filtro-lista" data-filtro="${x.id}" aria-pressed="${x.id === filtro.id}">${x.nome} · ${n}</button>`; }).join("")}</div>
    ${rigaCerchie(nellaLista)}
    ${cerchiaVuota(nellaLista) || (l.length ? `<ul class="persone">${l.map(p => rigaPersona(p)).join("")}</ul>` : `<p class="muted" style="margin:10px 0 0">Nessun nome qui.</p>`)}`
    : `<p class="muted" style="margin:8px 0 0">La tua lista è vuota. Scrivi i nomi delle persone che conosci: amici, parenti,
        colleghi, vicini. Basta il nome; il resto lo aggiungi quando serve.</p>`}
    ${st.persone.length ? `<p class="nota"><button class="btn link small" data-act="scarica-persone" style="min-height:0;padding:0">Scarica una copia della mia lista</button></p>` : ""}
  </div>`;
}

/* «dal 27 novembre», «dall'8 novembre», «dal 1° dicembre» */
function dalGiorno(d){ const t = dataIt(d), n = parseInt(t, 10); return n === 1 ? "dal 1°" + t.slice(1) : n === 8 || n === 11 ? "dall'" + t : "dal " + t; }
/* Scheda di una persona chiusa (27 novembre 2026, scelta di Stefano): al posto della barra delle fasi una sola riga, con la
   data del passo di chiusura più recente. Solo visualizzazione: fase ed esito restano quelli calcolati dal database.
   Partner e Cliente in verde; No, Chiuso senza risposta e Non ora neutri (Non ora con il giorno in cui risentirlo). */
function rigaChiusura(p){
  const c = passiDi(p.id).find(s => s.tipo === "chiusura"), quando = c ? c.data : null;
  let t;
  /* Partner: solo «✓ Partner» (la data di iscrizione viene solo dalla mappa: il nuovo si segue nel Gruppo) */
  if(p.esito === "partner") t = "✓ Partner";
  else if(p.esito === "cliente") t = `✓ ${ESITI[p.esito]}${quando ? " " + dalGiorno(quando) : ""}`;
  else if(p.esito === "non_ora"){
    const m = /^da risentire il (.+)$/.exec(p.prossima_nota || "");
    t = `Non ora${m ? " · da risentire il " + m[1] : p.prossima_data ? " · da risentire il " + dataIt(p.prossima_data) : quando ? " · " + dataIt(quando) : ""}`;
  }
  else t = `${p.esito === "no" ? "Percorso chiuso · No" : ESITI[p.esito]}${quando ? " · " + dataIt(quando) : ""}`;
  return `<p class="chiusura-persona${p.esito === "partner" || p.esito === "cliente" ? " ok" : ""}">${esc(t)}</p>`;
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { rigaChiusura, rigaPersona, mancanoPerPartner, mancanoPrima, rigaAgenda, quandoAgenda, dettagliAgenda, testoAgendaScheda });
function vPersona(){
  const p = st.persone.find(x => x.id === st.personaId);
  if(!p) return `${tornaPersona("La mia lista", "torna-lista")}<p class="muted">Nome non trovato.</p>`;
  const i = indiceFase(p.fase), passi = passiDi(p.id), tel = String(p.contatto || "").replace(/[^\d+]/g, "");
  const telefono = tel.replace(/\D/g, "").length >= 6;
  /* a Partner e Cliente non si mandano le 8 domande (se l'invito Target c'è già, la sua riga resta). Dal 10 dicembre 2026
     (scelta di Stefano) qui non si invita in Growup: si invita solo dalla scheda del Gruppo, con il codice della mappa */
  return `${tornaPersona("La mia lista", "torna-lista")}
  ${vPerche(p.id)}
  <div class="card">
    <div class="spread"><h2><button class="nome-modifica" data-act="persona-modifica" aria-label="Modifica i dati di ${esc(p.nome)}">${esc(p.nome)} <span aria-hidden="true">✎</span></button></h2>${maiComprato(p) ? `<span class="pill g">Mai comprato</span>` : ""}${p.esito ? `<span class="pill ${p.esito === "partner" || p.esito === "cliente" ? "v" : p.esito === "no" ? "r" : "g"}">${ESITI[p.esito]}</span>` : ""}</div>
    ${p.contatto || p.social || nomeFonte(p.fonte) || p.origine ? `<p class="small dati-persona" style="margin:2px 0 0">${[p.contatto, p.social, nomeFonte(p.fonte), p.origine].filter(Boolean).map(esc).join(" · ")}</p>` : ""}
    ${cerchiePersona(p, "lista")}
    ${avvisoScadenza(p)}
    ${vFermo(p)}
    ${(() => { const x = p.invito_target_id && st.inviti.find(y => y.id === p.invito_target_id);
      return x ? `<p class="small" style="margin:6px 0 0">Target: <b>${esc(statoInvito(x).txt)}</b>
        <button class="btn link small" data-act="apri-invito" data-id="${esc(x.id)}" style="min-height:0;padding:0 4px">${x.risposte ? "Vedi le risposte" : "Apri l'invito"}</button></p>`
        : p.esito === "partner" || p.esito === "cliente" ? ""
        : `<button class="btn small ghost" style="margin-top:8px" data-act="target-da-persona">Manda le 8 domande (Target)</button>`; })()}
    ${telefono ? `<div class="row" style="gap:6px;margin-top:8px">
      <a class="btn small" href="tel:${esc(tel)}">Chiama</a>
      <a class="btn small wa" target="_blank" rel="noopener" href="https://wa.me/${esc(tel.replace(/^\+/, "").replace(/^(?=3)/, "39"))}">WhatsApp</a></div>` : ""}
    ${p.esito ? rigaChiusura(p) : `<ol class="percorso-persona" aria-label="Percorso">${FASI.map((x, k) => `<li class="${k < i ? "fatta" : k === i ? "qui" : ""}"><i></i><span>${x.nome}</span></li>`).join("")}</ol>`}
    <div class="prossima">
      <span class="small">In agenda</span>
      ${p.prossima_data ? testoAgendaScheda(p, `<button class="x" data-act="togli-prossima" aria-label="Togli dall'agenda">×</button>`) : `<b>Nessun giorno</b>`}
      <span class="row" style="gap:6px;margin-top:6px">
        ${inAgenda(p) ? `<button class="btn small primary" data-act="agenda-fatto" data-id="${esc(p.id)}">Fatto</button>` : ""}
        <button class="btn small" data-act="agenda" data-id="${esc(p.id)}">${p.prossima_data ? "Cambia" : "Metti in agenda"}</button>
        ${p.prossima_data ? `<button class="btn small ghost" data-act="persona-calendario">Nel calendario</button>` : ""}</span>
    </div>
    <button class="btn primary wide" style="margin-top:12px" data-act="passo">Segna un passo · ${TIPI_PASSO[passoProposto(p)].nome}</button>
    ${p.esito === "cliente" ? `<button class="btn wide" style="margin-top:8px" data-act="apri-cliente" data-id="${esc(p.id)}">Apri nei Clienti</button>` : ""}
    ${p.esito ? `<button class="btn ghost wide" style="margin-top:8px" data-act="riapri-persona">Riapri il percorso</button>` : ""}
    ${p.note ? `<p class="small" style="margin:10px 0 0;white-space:pre-wrap">${esc(p.note)}</p>` : ""}
  </div>
  <div class="card">
    <span class="eyebrow">I passi</span>
    ${passi.length ? `<ul class="oggi">${passi.map(s => `<li>
      <span class="grow"><b>${s.tipo === "chiusura" ? `Chiusura · ${ESITI[s.esito]}` : s.tipo === "riapri" ? "Percorso riaperto" : TIPI_PASSO[s.tipo].nome}</b>${s.segnato_con
        ? `<span class="visually-hidden"> · </span><br><span class="small segnato-auto">segnato in automatico</span>` : ""}
        ${[s.come, s.reazione].filter(Boolean).length ? `<br><span class="small">${[s.come, s.reazione].filter(Boolean).map(esc).join(" · ")}</span>` : ""}
        ${s.nota ? `<br><span class="small">${esc(s.nota)}</span>` : ""}</span>
      <span class="small">${dataIt(s.data)}</span>
      <button class="x" data-act="togli-passo" data-id="${esc(s.id)}" aria-label="Togli il passo">×</button></li>`).join("")}</ul>`
      : `<p class="muted" style="margin:6px 0 0">Ancora nessun passo. Il primo è il contatto.</p>`}
  </div>
  <div class="row wrap" style="gap:6px;justify-content:center">
    ${p.fase !== "lista" ? `<button class="btn small ghost" data-act="${p.nascosta_io ? "rimetti-in-io" : "togli-da-io"}" data-id="${esc(p.id)}">${p.nascosta_io ? "Rimetti nella scheda Oggi" : "Togli dalla scheda Oggi"}</button>` : ""}
    <button class="btn small ghost" data-act="persona-cancella">Togli dalla lista</button>
  </div>`;
}

/* il riquadro ambra nella scheda di un contatto fermo: ricordamelo più avanti o chiudi */
function campoRicordaChiuso(){
  const quando = piuMesi(oggi(), RICORDA_CHIUSO_MESI);
  return `<fieldset class="field"><legend>Te lo ricordo tra ${RICORDA_CHIUSO_MESI} mesi?</legend>
    <div class="opzioni"><label class="chip"><input type="radio" name="ricorda" value="si" checked><span>Sì, ${esc(MESI[Number(quando.slice(5, 7)) - 1])}</span></label>
      <label class="chip"><input type="radio" name="ricorda" value="no"><span>Non serve</span></label></div>
    <p class="nota">Il ${esc(dataIt(quando))} te lo trovi in agenda e torna in «Da riprendere».</p></fieldset>`;
}
/* chiudere senza risposta: il passo di chiusura e, se lo voglio, il promemoria tra 6 mesi in agenda */
function prossimaChiuso(ricorda){
  return ricorda ? Object.assign({}, AGENDA_VUOTA, { prossima_data:piuMesi(oggi(), RICORDA_CHIUSO_MESI), prossima_per:"contatto" }) : Object.assign({}, AGENDA_VUOTA);
}
function vFermo(p){
  const g = giorniFermo(p);
  if(!g) return "";
  const u = passiDi(p.id).find(s => TIPI_PASSO[s.tipo] && s.tipo !== "nota");
  return `<div class="fermo-box"><p class="small" style="margin:0"><b>Nessun passo da ${g} giorni.</b>${u
      ? ` L'ultimo è «${esc(TIPI_PASSO[u.tipo].nome)}» del ${esc(dataIt(u.data))}.` : ""}</p>
    <div class="row" style="gap:8px;margin-top:10px">
      <button class="btn small grow" data-act="ricordamelo">Ricordamelo tra ${RICORDA_GIORNI} giorni</button>
      <button class="btn small grow" data-act="chiudi-contatto">Chiudi contatto</button></div></div>`;
}
/* I numeri della lista di chi è nei Preferiti: si chiedono una volta sola, poi si ridisegna */
const numeriChiesti = new Set();
function chiediNumeriLista(pid){
  if(!numeriChiesti.has(pid)){
    numeriChiesti.add(pid);
    api.numeriPersone(pid).then(n => { st.numeriLista[pid] = n; render(); }).catch(() => {});
  }
  return pid;
}
/* Il numero della lista di una persona del gruppo (per sponsor e upline: mai i nomi) */
function vNumeriLista(pid){
  const n = st.numeriLista[pid];
  if(!n || !Number(n.totale)) return "";
  return `<p class="small" style="margin:8px 0 0">La sua lista: <b>${num(n.in_lista)}</b> in lista · <b>${num(n.in_corso)}</b> in corso ·
    questo mese <b>${num(n.piani_mese)}</b> ${Number(n.piani_mese) === 1 ? "piano" : "piani"}${n.partner_mese != null
      ? `, <b>${num(n.partner_mese)}</b> partner e <b>${num(n.clienti_mese)}</b> ${Number(n.clienti_mese) === 1 ? "cliente nuovo" : "clienti nuovi"}`
      : ` e <b>${num(n.si_mese)}</b> sì`}${n.clienti != null ? ` · <b>${num(n.clienti)}</b> ${Number(n.clienti) === 1 ? "cliente" : "clienti"} in tutto` : ""}</p>`;
}

function opzioni(nome, valori, scelto){
  return `<div class="opzioni">${valori.map(v => `<label class="chip"><input type="radio" name="${nome}" value="${esc(v)}"${v === scelto ? " checked" : ""}><span>${esc(v)}</span></label>`).join("")}</div>`;
}
/* ---- «Avvisami» (069, 26 novembre 2026, scelta di Stefano): sotto l'ora di un appuntamento si sceglie quando arriva la
   notifica. Le scelte si salvano con l'appuntamento (persone.prossima_avviso, partners.incontro_avviso: minuti prima,
   0 = all'ora, -1 = nessun avviso, al massimo 7 giorni). Predefinito: quello del Profilo (partners.avviso_predefinito,
   all'inizio 30 minuti). Solo per il piano, «Avvisami anche il giorno prima» (predefinito: avviso_piano_ieri, acceso).
   Gli appuntamenti salvati prima (colonna vuota) restano a 30 minuti, senza secondo avviso. ---- */
const AVVISO_PREDEFINITO = 30, AVVISO_MAX = 7 * 1440, GIORNO = 1440;
const AVVISI_PRIMI = [[0, "All'ora"], [15, "15 min"], [30, "30 min"], [60, "1 ora"]];
const AVVISI_ALTRI = [[5, "5 min"], [120, "2 ore"], [GIORNO, "Il giorno prima"], [-1, "Nessun avviso"]];
const UNITA_AVVISO = [[1, "minuti"], [60, "ore"], [GIORNO, "giorni"]];
function avvisoPredefinito(){ const v = st.profilo && st.profilo.avviso_predefinito; return v == null ? AVVISO_PREDEFINITO : Number(v); }
function pianoIeriPredefinito(){ const v = st.profilo && st.profilo.avviso_piano_ieri; return v == null ? true : !!v; }
/* l'avviso di un appuntamento già salvato con l'ora (vuoto = 30, come prima della 069), altrimenti il predefinito */
function avvisoDi(p){ return p && p.prossima_ora ? (p.prossima_avviso == null ? AVVISO_PREDEFINITO : Number(p.prossima_avviso)) : avvisoPredefinito(); }
function pianoIeriDi(p){ return p && p.prossima_ora && p.prossima_per === "piano" ? !!p.prossima_giorno_prima : pianoIeriPredefinito(); }
/* «30 minuti prima», «All'ora», «Il giorno prima», «3 giorni prima», «Nessun avviso» */
function testoAvviso(m){
  m = Number(m);
  if(m < 0) return "Nessun avviso";
  if(m === 0) return "All'ora";
  if(m === GIORNO) return "Il giorno prima";
  const [u, nome, uno] = m % GIORNO === 0 ? [GIORNO, "giorni", "1 giorno"] : m % 60 === 0 ? [60, "ore", "1 ora"] : [1, "minuti", "1 minuto"];
  return `${m / u === 1 ? uno : `${m / u} ${nome}`} prima`;
}
/* il campo «Avvisami». o: { valore, piano (mostra l'interruttore del giorno prima), ieri, nascosto (finché non c'è l'ora),
   prefisso (per i nomi dei campi, se nello stesso modulo ce ne fosse più d'uno) } */
function campoAvviso(o){
  const v = Number(o.valore), n = (o.prefisso || "") + "avviso";
  const noti = AVVISI_PRIMI.concat(AVVISI_ALTRI).map(x => x[0]), pers = !noti.includes(v), altro = pers || AVVISI_ALTRI.some(x => x[0] === v);
  const [u] = UNITA_AVVISO.slice().reverse().find(([k]) => v > 0 && v % k === 0) || [1];
  const chip = (val, t) => `<label class="chip"><input type="radio" name="${n}" value="${val}"${!pers && val === v ? " checked" : ""}><span>${esc(t)}</span></label>`;
  return `<fieldset class="field avvisami" data-avvisami data-piano="${o.piano ? 1 : 0}"${o.nascosto ? " hidden" : ""}><legend>Avvisami</legend>
    <div class="avvisi-primi">${AVVISI_PRIMI.map(([val, t]) => chip(val, t)).join("")}
      <button type="button" class="avviso-altro${altro ? " on" : ""}" data-act="avviso-altro" aria-expanded="${altro}">Altro</button></div>
    <div class="avvisi-altri"${altro ? "" : " hidden"}>${AVVISI_ALTRI.map(([val, t]) => chip(val, t)).join("")}
      <label class="chip"><input type="radio" name="${n}" value="pers"${pers ? " checked" : ""}><span>Personalizza</span></label></div>
    <div class="avviso-pers"${pers ? "" : " hidden"}><input type="number" name="${n}_n" min="1" max="${AVVISO_MAX}" inputmode="numeric"
        value="${pers && v > 0 ? v / u : ""}" aria-label="Quanto prima">
      <select name="${n}_u" aria-label="Minuti, ore o giorni">${UNITA_AVVISO.map(([k, t]) => `<option value="${k}"${k === u ? " selected" : ""}>${t}</option>`).join("")}</select>
      <span class="small">prima · al massimo 7 giorni</span></div>
    ${o.piano === undefined ? "" : `<label class="interruttore avviso-ieri"${o.piano && v !== GIORNO ? "" : " hidden"}>
      <span class="grow">Avvisami anche il giorno prima<br><span class="small">alla stessa ora, per confermare il piano</span></span>
      <input type="checkbox" name="${(o.prefisso || "")}avviso_ieri" role="switch"${o.ieri ? " checked" : ""}><span class="toggle" aria-hidden="true"></span></label>`}
  </fieldset>`;
}
/* legge «Avvisami»: { avviso, ieri } oppure { errore } */
function leggiAvviso(f, prefisso){
  const n = (prefisso || "") + "avviso", s = (f.querySelector(`input[name=${n}]:checked`) || {}).value;
  const ieri = !!(f.querySelector(`input[name=${(prefisso || "")}avviso_ieri]`) || {}).checked;
  if(s == null || s === "") return { avviso:avvisoPredefinito(), ieri };
  if(s !== "pers") return { avviso:Number(s), ieri };
  const q = Number((f.querySelector(`input[name=${n}_n]`) || {}).value), u = Number((f.querySelector(`select[name=${n}_u]`) || {}).value) || 1;
  if(!q || q < 1 || !Number.isInteger(q)) return { errore:"Scrivi quanti minuti, ore o giorni prima vuoi l'avviso." };
  if(q * u > AVVISO_MAX) return { errore:"L'avviso può arrivare al massimo 7 giorni prima." };
  return { avviso:q * u, ieri };
}
/* mostra o nasconde le parti di «Avvisami» senza ridisegnare il foglio (i campi scritti restano) */
function aggiornaAvvisami(f){
  if(!f) return;
  f.querySelectorAll("[data-avvisami]").forEach(box => {
    const ora = f.querySelector("input[type=time]");  // una sola ora per modulo
    if(ora) box.hidden = !ora.value;
    const s = (box.querySelector("input[type=radio]:checked") || {}).value;
    const pers = box.querySelector(".avviso-pers"); if(pers) pers.hidden = s !== "pers";
    const altri = box.querySelector(".avvisi-altri"), btn = box.querySelector(".avviso-altro");
    const inAltri = !!box.querySelector(".avvisi-altri input:checked");
    if(btn) btn.classList.toggle("on", inAltri || (altri && !altri.hidden));
    const ieri = box.querySelector(".avviso-ieri");
    if(ieri){ const per = (f.querySelector("input[data-agenda-per]:checked") || {}).value;
      const piano = per !== undefined ? per === "piano" : box.dataset.piano === "1";
      ieri.hidden = !piano || Number(s) === GIORNO || (s === "pers" && Number((box.querySelector(".avviso-pers input") || {}).value) *
        Number((box.querySelector(".avviso-pers select") || {}).value) === GIORNO); }
  });
}
Object.assign(AZIONI, {
  "avviso-altro"(el){
    const box = el.closest("[data-avvisami]"), altri = box && box.querySelector(".avvisi-altri");
    if(!altri) return;
    altri.hidden = !altri.hidden; el.setAttribute("aria-expanded", String(!altri.hidden)); aggiornaAvvisami(el.form || el.closest("form"));
  }
});
document.addEventListener("change", e => { const f = e.target && e.target.closest && e.target.closest("form"); if(f && f.querySelector("[data-avvisami]")) aggiornaAvvisami(f); });
document.addEventListener("input", e => { const f = e.target && e.target.closest && e.target.closest("form"); if(f && f.querySelector("[data-avvisami]")) aggiornaAvvisami(f); });
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { testoAvviso, leggiAvviso });
Object.assign(AZIONI, {
  "avviso-predefinito"(){ st.errore = ""; st.sheet = "avviso-predefinito"; render(); },
  async "avviso-piano-ieri"(){
    const v = !pianoIeriPredefinito();
    try{ await api.aggiornaMio(st.profilo.id, { avviso_piano_ieri:v }); st.profilo = Object.assign({}, st.profilo, { avviso_piano_ieri:v }); render();
      toast(v ? "Per i piani anche l'avviso il giorno prima" : "Per i piani niente avviso il giorno prima"); }
    catch(e){ toast(messaggio(e)); }
  }
});
Object.assign(MODULI, {
  async "avviso-predefinito"(f){
    const a = leggiAvviso(f);
    if(a.errore){ mostraErroreForm(f, a.errore); return; }
    try{ await salvaPunto({ avviso_predefinito:a.avviso }, `Avviso predefinito: ${testoAvviso(a.avviso).toLowerCase()}`); }
    catch(e){ mostraErroreForm(f, messaggio(e)); }
  }
});
/* ---- La parte del form «agenda» che si usa anche in «Segna un passo» (27 novembre 2026, richiesta di Stefano): Per cosa,
   Quando, Come, Ora facoltativa, Avvisami e Nota. Le due strade danno lo stesso risultato: un vero appuntamento in agenda
   (inAgenda), con l'icona del calendario accesa, «Fatto» e «Com'è andata?».
   o: { p (la persona), per (già scelto), nota (già scritta), px (prefisso dei nomi dei campi, se nello stesso modulo ci sono
   altri campi con lo stesso nome), nessuna (c'è la scelta «Nessuna», scelta all'inizio) } ---- */
function campiAgenda(o){
  const p = o.p, px = o.px || "", cli = p.esito === "cliente", per = o.per || perProposto(p);
  const giorni = [0, 1, 2].map(i => piuGiorni(oggi(), i));
  const etichetta = (d, i) => i === 0 ? "Oggi" : i === 1 ? "Domani" : GIORNI_SETT[new Date(d + "T12:00:00").getDay()].replace(/^./, x => x.toUpperCase());
  const scelto = o.nessuna ? "" : p.prossima_data && p.prossima_data >= oggi() ? p.prossima_data : "";
  const come = o.nessuna ? "" : p.prossima_come || "", ora = o.nessuna || o.senzaOra || !p.prossima_ora ? "" : String(p.prossima_ora).slice(0, 5);
  const nota = o.nota !== undefined ? o.nota : o.nessuna ? "" : p.prossima_nota || "";
  const chip = (nome, v, t, on, extra) => `<label class="chip"><input type="radio" name="${px}${nome}" value="${esc(v)}"${on ? " checked" : ""}${extra || ""}><span>${esc(t)}</span></label>`;
  return `<fieldset class="field"><legend>Per cosa</legend><div class="opzioni">${AGENDA_PER[cli ? "cliente" : "lista"].map(([k, t]) => chip("per", k, t, k === per, " data-agenda-per")).join("")}</div></fieldset>
      <fieldset class="field" data-agenda-quando="${px}"><legend>Quando</legend><div class="opzioni">${o.nessuna ? chip("quando", "", "Nessuna", true) : ""}${
        giorni.map((d, i) => chip("quando", d, etichetta(d, i), d === scelto)).join("")}</div>
        <label class="giorno-scelto"><span class="small">Oppure scegli il giorno</span><input type="date" name="${px}giorno" min="${oggi()}" value="${giorni.includes(scelto) ? "" : esc(scelto)}"></label></fieldset>
      <div class="agenda-dettagli"${o.nessuna ? " hidden" : ""}>
      <fieldset class="field"><legend>Come</legend><div class="opzioni">${AGENDA_COME.map(([k, t]) => chip("come", k, t, k === come)).join("")}</div></fieldset>
      <label class="field agenda-ora"><span>Ora <i>(facoltativa)</i></span>
        <input type="time" name="${px}ora" value="${esc(ora)}"></label>
      ${campoAvviso({ valore:o.nessuna ? avvisoPredefinito() : avvisoDi(p), piano:per === "piano", ieri:o.nessuna ? pianoIeriPredefinito() : pianoIeriDi(p), nascosto:!ora, prefisso:px })}
      <label class="field"><span>Nota <i>(facoltativa)</i></span><input name="${px}nota" maxlength="200" value="${esc(nota)}"></label></div>`;
}
/* legge la parte «agenda» del modulo, con gli stessi controlli per tutte e due le strade: { campi } oppure { errore }.
   Con «Nessuna» (solo dove c'è) l'agenda si svuota del tutto: mai un prossima_per vecchio. */
function leggiAgenda(f, p, o){
  o = o || {};
  const px = o.px || "", campo = n => f.querySelector(`[name=${px}${n}]`);
  const v = n => (f.querySelector(`input[name=${px}${n}]:checked`) || {}).value || null;
  const giorno = (campo("giorno") && campo("giorno").value) || v("quando");
  if(!giorno) return o.nessuna ? { campi:Object.assign({}, AGENDA_VUOTA) } : { errore:"Scegli quando." };
  if(giorno < oggi()) return { errore:"Scegli oggi o un giorno che deve ancora venire." };
  const ora = campo("ora") && campo("ora").value ? campo("ora").value.slice(0, 5) : null, come = v("come"), per = v("per") || perProposto(p);
  /* 069: l'avviso scelto; il giorno prima solo per il piano; senza ora nessun avviso */
  const a = ora ? leggiAvviso(f, px) : { avviso:null, ieri:false };
  if(a.errore) return { errore:a.errore };
  return { campi:{ prossima_data:giorno, prossima_ora:ora, prossima_nota:(campo("nota") && campo("nota").value.trim()) || null,
    prossima_per:per, prossima_come:come, prossima_avviso:a.avviso, prossima_giorno_prima:!!(ora && per === "piano" && a.ieri) } };
}
/* Quando: toccando un giorno la data scritta a mano si svuota, scrivendo una data i giorni si spengono; con un giorno scelto
   compaiono Come, Ora, Avvisami e Nota (dove c'è «Nessuna» restano nascosti finché non si sceglie un giorno) */
document.addEventListener("change", e => {
  const t = e.target, q = t && t.closest && t.closest("[data-agenda-quando]");
  if(!q) return;
  const px = q.dataset.agendaQuando, data = q.querySelector(`input[name=${px}giorno]`);
  if(t.name === px + "quando" && data) data.value = "";
  if(t.name === px + "giorno" && t.value) q.querySelectorAll(`input[name=${px}quando]`).forEach(r => { r.checked = false; });
  const nessuna = q.querySelector(`input[name=${px}quando][value=""]`), d = q.parentElement.querySelector(".agenda-dettagli");
  if(!nessuna || !d) return;
  const giorno = (data && data.value) || (q.querySelector(`input[name=${px}quando]:checked`) || {}).value;
  if(!giorno) nessuna.checked = true;
  d.hidden = !giorno;
});
/* «Segna un passo»: «Per cosa» arriva già scelto dal passo appena segnato (solo un suggerimento: si cambia, e si può saltare
   una fase). Chiusura come Partner: «Altro», con la nota «Primo passo insieme». */
const PER_DOPO_PASSO = { contatto:"fissare_piano", invito:"piano", piano:"followup", followup:"followup", chiusura:"altro" };
/* il blocco «E adesso?» in fondo a «Segna un passo» */
function agendaDopoPasso(p, tipo){
  return `<div class="agenda-dopo"><p class="agenda-dopo-titolo">E adesso? Metti in agenda la prossima cosa</p>
    ${campiAgenda({ p, px:"ag_", nessuna:true, per:PER_DOPO_PASSO[tipo] || perProposto(p), nota:tipo === "chiusura" ? NOTA_DOPO_PARTNER : "" })}</div>`;
}
/* salva l'appuntamento: la funzione sola usata da tutte le strade che scrivono l'agenda (il calendario, «E adesso?» di
   «Segna un passo», «Quando è il piano?» dopo «Com'è andata?»).
   Un Piano in calendario segna subito l'invito (27 novembre 2026, regola di Stefano): l'appuntamento è fissato davvero.
   Solo per una persona della Lista senza esito che non ha ancora un invito: un passo «invito» di oggi, «Sì, appuntamento
   fissato»; il contatto, se manca, lo aggiunge il database (071). Mai due inviti: si guarda dopo aver ricaricato i passi
   (anche quello appena segnato). Spostando o togliendo l'appuntamento l'invito resta. Lo fa l'app, non un trigger su
   persone: così non ci sono aggiornamenti in cerchio tra persone e passi. */
async function salvaAgenda(p, campi){
  await api.modificaPersona(p.id, campi);
  if(campi.prossima_per !== "piano" || !campi.prossima_data) return;
  const [persone, passi] = await Promise.all([api.persone(), api.passi()]);   // i dati di adesso (un errore qui non segna niente)
  const ora = (persone || []).find(x => x.id === p.id);
  if(!ora || ora.esito || (passi || []).some(s => s.persona_id === p.id && s.tipo === "invito")) return;
  await api.nuoviPassi([{ id:uuid(), persona_id:p.id, tipo:"invito", data:oggi(), reazione:"Sì, appuntamento fissato" }]);
}

/* ---- L'agenda (057): «In agenda · nome» e «Com'è andata?». Vale per Lista e Clienti (sono tutti in persone). ---- */
function vSheetAgenda(s){
  const p = st.persone.find(x => x.id === st.agendaId);
  if(!p || (s !== "agenda" && s !== "agenda-fatto")) return "";
  const annulla = `<button type="button" class="btn ghost grow" data-act="chiudi">Annulla</button>`;
  const err = st.errore ? `<p class="errore">${esc(st.errore)}</p>` : "";
  if(s === "agenda-fatto"){
    const r = RISPOSTE_AGENDA[p.prossima_per] || RISPOSTE_AGENDA.altro;
    return `<h2>Com'è andata con ${esc(nomeSaluto(p.nome))}?</h2>
    <p class="small agenda-testo">${esc(testoProssima(p))}</p>
    <div class="risposte-agenda">${r.map(([k, t], i) => `<button class="btn wide${i === 0 ? " primary" : ""}" data-act="agenda-risposta" data-r="${k}">${esc(t)}</button>`).join("")}</div>
    <p class="nota">Solo la risposta segna il passo: una telefonata per fissare il piano non è ancora un piano.</p>${err}
    <button class="btn ghost wide" style="margin-top:8px" data-act="chiudi">Annulla</button>`;
  }
  return `<h2>${esc(st.agendaTitolo || `In agenda · ${nomeSaluto(p.nome)}`)}</h2>
    <form data-form="agenda" novalidate>
      ${campiAgenda({ p, per:st.agendaPer || p.prossima_per || perProposto(p), senzaOra:!!st.agendaSenzaOra })}
      ${err}
      <div class="row" style="margin-top:16px">${annulla}<button class="btn primary grow">Salva</button></div>
      ${p.prossima_data ? `<button type="button" class="btn ghost wide" style="margin-top:8px" data-act="agenda-togli" data-id="${esc(p.id)}">Togli dall'agenda</button>` : ""}
    </form>`;
}
/* il primo incontro con lo sponsor (percorso di partenza, fase 2): il giorno e, dalla 069, l'ora facoltativa con «Avvisami» */
function vSheetIncontro(s){
  if(s !== "incontro-sponsor") return "";
  const p = st.profilo, d = p.incontro_sponsor ? String(p.incontro_sponsor).slice(0, 10) : "", scelto = d >= oggi() ? d : "";
  const giorni = [0, 1, 2].map(i => piuGiorni(oggi(), i));
  const etichetta = (d, i) => i === 0 ? "Oggi" : i === 1 ? "Domani" : GIORNI_SETT[new Date(d + "T12:00:00").getDay()].replace(/^./, x => x.toUpperCase());
  return `<h2>Il primo incontro con il tuo sponsor</h2>
    <p class="small">Insieme scegliete i prodotti del primo ordine e preparate i primi contatti. Qui segni il giorno e, se vuoi, l'ora.</p>
    <form data-form="incontro" novalidate>
      <fieldset class="field"><legend>Quando</legend><div class="opzioni">${giorni.map((d, i) =>
        `<label class="chip"><input type="radio" name="quando" value="${d}"${d === scelto ? " checked" : ""}><span>${etichetta(d, i)}</span></label>`).join("")}</div>
        <label class="giorno-scelto"><span class="small">Oppure scegli il giorno</span><input type="date" name="giorno" min="${oggi()}" value="${giorni.includes(scelto) ? "" : esc(scelto)}"></label></fieldset>
      <label class="field agenda-ora"><span>Ora <i>(facoltativa)</i></span>
        <input type="time" name="ora" value="${esc(scelto && p.incontro_sponsor_ora ? String(p.incontro_sponsor_ora).slice(0, 5) : "")}"></label>
      ${campoAvviso({ valore:scelto && p.incontro_sponsor_ora ? (p.incontro_avviso == null ? AVVISO_PREDEFINITO : Number(p.incontro_avviso)) : avvisoPredefinito(),
                      nascosto:!(scelto && p.incontro_sponsor_ora) })}
      ${st.errore ? `<p class="errore">${esc(st.errore)}</p>` : ""}
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="chiudi">Annulla</button><button class="btn primary grow">Salva</button></div>
    </form>`;
}
async function salvaPunto(campi, msg){
  await api.aggiornaMio(st.profilo.id, campi);
  st.profilo = Object.assign({}, st.profilo, campi);
  st.sheet = null; render(); toast(msg);
}
Object.assign(AZIONI, {
  "incontro-fissa"(){ st.errore = ""; st.sheet = "incontro-sponsor"; render(); },
  "percorso-fase-corso"(){ st.percorsoFase = null; render(); }
});
Object.assign(MODULI, {
  async incontro(f){
    const giorno = f.giorno.value || (f.querySelector("input[name=quando]:checked") || {}).value;
    if(!giorno){ mostraErroreForm(f, "Scegli il giorno."); return; }
    if(giorno < oggi()){ mostraErroreForm(f, "Scegli oggi o un giorno che deve ancora venire."); return; }
    const ora = f.ora && f.ora.value ? f.ora.value.slice(0, 5) : null, a = ora ? leggiAvviso(f) : { avviso:null };
    if(a.errore){ mostraErroreForm(f, a.errore); return; }
    try{ await salvaPunto({ incontro_sponsor:giorno, incontro_sponsor_ora:ora, incontro_avviso:a.avviso },
      `Primo incontro con lo sponsor: ${riassuntoAgenda(giorno, ora)}`); }
    catch(e){ mostraErroreForm(f, messaggio(e)); }
  }
});
Object.assign(AZIONI, {
  /* un solo pulsante (scelta di Stefano): la partenza è completata e il Seguimi si accende da solo; si toglie dal Profilo */
  async "festa-fine"(){
    try{ await salvaPunto({ partenza_completata_il:new Date().toISOString() }, "Partenza completata!"); festeggia("grande", "Si parte!", "Partenza completata");
      if(!st.seguimi.attivo) await AZIONI["seguimi-attivo"](); window.scrollTo(0, 0); }catch(e){ toast(messaggio(e)); }
  }
});
Object.assign(AZIONI, {
  /* 082: «I miei nuovi» */
  async "segui-nuovo"(el){
    const id = el.dataset.id, r = st.seguiti.get(id), p = st.struttura.find(y => y.id === id);
    try{
      if(r){ await api.aggiornaNuovo(id, { tolto_il:null }); r.tolto_il = null; }
      else { await api.seguiNuovo(id); st.seguiti.set(id, { partner_id:id, dal:new Date().toISOString(), tolto_il:null }); }
      await caricaSeguiti(); render(); toast(`${p ? nomeSaluto(p.nome) : "Aggiunto"} è tra i tuoi nuovi`);
    }catch(e){ toast(messaggio(e)); }
  },
  async "non-seguire"(el){
    const id = el.dataset.id, r = st.seguiti.get(id), p = st.struttura.find(y => y.id === id) || (st.partenze || []).find(y => y.id === id);
    if(!r) return;
    const ora = new Date().toISOString();
    try{
      await api.aggiornaNuovo(id, { tolto_il:ora }); r.tolto_il = ora; render();
      toast(`${p ? nomeSaluto(p.nome) : "Tolto"} non è più tra i tuoi nuovi`, async () => {
        try{ await api.aggiornaNuovo(id, { tolto_il:null }); r.tolto_il = null; render(); }catch(e){ toast(messaggio(e)); } });
    }catch(e){ toast(messaggio(e)); }
  },
  /* 083: «Ha pagato l'iscrizione» / «Annulla iscrizione pagata» */
  async "iscrizione-pagata"(el){
    const id = el.dataset.id;
    try{ await api.segnaIscrizione(id); st.iscrizioniPagate.set(id, { partner_id:id, segnata_da:st.profilo.id, segnata_il:new Date().toISOString() });
      render(); toast("Iscrizione pagata: niente più conteggio dei 30 giorni"); }
    catch(e){ toast(messaggio(e)); }
  },
  async "iscrizione-annulla"(el){
    const id = el.dataset.id;
    try{ await api.annullaIscrizione(id); st.iscrizioniPagate.delete(id); render(); toast("Iscrizione pagata annullata"); }
    catch(e){ toast(messaggio(e)); }
  },
  "perche-nuovo"(el){ st.percheNuovo = el.dataset.id; st.errore = ""; st.sheet = "perche-nuovo"; render(); focusSheet(); },
  async "perche-nuovo-togli"(){
    const id = st.percheNuovo, r = seguito(id);
    if(!r) return;
    try{ await api.aggiornaNuovo(id, { perche:null, perche_nota:null }); r.perche = null; r.perche_nota = null; st.sheet = null; render(); toast("Segno tolto"); }
    catch(e){ toast(messaggio(e)); }
  },
  async "passo-nuovo"(el){
    const id = el.dataset.id, k = el.dataset.k, r = seguito(id);
    if(!r || !["lista", "piano", "cliente"].includes(k)) return;
    const prima = r[k], dopo = prima ? null : oggi();
    r[k] = dopo; render();
    try{ await api.aggiornaNuovo(id, { [k]:dopo }); }catch(e){ r[k] = prima; render(); toast(messaggio(e)); }
  },
  "incontro-nuovo"(el){ st.incontroNuovo = el.dataset.id; st.errore = ""; st.sheet = "incontro-nuovo"; render(); focusSheet(); },
  async "incontro-nuovo-togli"(){
    const id = st.incontroNuovo, r = seguito(id);
    if(!r) return;
    try{ await api.aggiornaNuovo(id, { incontro:null }); r.incontro = null; st.sheet = null; render(); toast("Data dell'incontro tolta"); }catch(e){ toast(messaggio(e)); }
  },
  async "togli-partenza"(el){
    const id = el.dataset.id, fase = Number(el.dataset.fase) || 1, x = (st.partenze || []).find(y => y.id === id);
    try{
      await api.togliPartenza(id, Math.min(5, Math.max(1, fase)));
      st.partenzaTolti.set(id, fase); render();
      toast(`${x ? nomeSaluto(x.nome) : "Tolto"} non è più tra i nuovi in partenza`, async () => {
        try{ await api.rimettiPartenza(id); st.partenzaTolti.delete(id); render(); }catch(e){ toast(messaggio(e)); } });
    }catch(e){ toast(messaggio(e)); }
  }
});
const AGENDA_VUOTA = { prossima_data:null, prossima_ora:null, prossima_nota:null, prossima_per:null, prossima_come:null, prossima_avviso:null, prossima_giorno_prima:false };
/* «Togli» di un appuntamento (2 dicembre 2026, difetto segnalato da Stefano): una funzione sola per tutte le strade (in fondo al
   foglio «In agenda», la × del riquadro «In agenda» di Lista e Clienti, la × delle righe di Io e «Togli da Io» in fondo alla
   scheda). Chiede conferma, svuota l'agenda nel database e toglie la persona dalle azioni di oggi del Seguimi (salvate anche
   loro nel database), poi Annulla per qualche secondo. La persona resta nella Lista (o tra i Clienti) con i suoi passi: si
   toglie solo l'appuntamento. Con daIo (la × di Io e «Togli da Io») la persona esce anche da Io, come prima. */
async function togliAppuntamento(p, daIo){
  if(!p || !p.prossima_data) return;
  const nome = nomeSaluto(p.nome), cliente = p.esito === "cliente";
  if(!confirm(`Togliere l'appuntamento con ${nome}?\n\n${cliente ? `${nome} resta tra i tuoi clienti con i suoi ordini` : `${nome} resta nella Lista con i suoi passi`}: si toglie solo l'appuntamento.`)) return;
  const prima = {};
  for(const k of Object.keys(AGENDA_VUOTA)) prima[k] = p[k] == null ? AGENDA_VUOTA[k] : p[k];
  prima.nascosta_io = !!p.nascosta_io;
  const g = st.seguimi && st.seguimi.attivo ? oggiSeguimi() : null;
  const azioniPrima = g ? (g.azioni || []).slice() : null;
  try{
    await api.modificaPersona(p.id, Object.assign({}, AGENDA_VUOTA, daIo ? { nascosta_io:true } : {}));
    if(g) await salvaAzioniOggi(g, (g.azioni || []).filter(a => !(a.tipo === "followup" && a.id === p.id)));
    await dopoPersone();
    toast(daIo ? `Appuntamento con ${nome} tolto dalla scheda Oggi` : "Tolto dall'agenda", async () => {
      try{
        await api.modificaPersona(p.id, prima);
        if(g && azioniPrima) await salvaAzioniOggi(g, azioniPrima);
        await dopoPersone(`Appuntamento con ${nome} rimesso`);
      }catch(e){ toast(messaggio(e)); }
    });
  }catch(e){ st.errore = messaggio(e); render(); toast(messaggio(e)); }
}
/* le azioni di oggi del Seguimi, cambiate e salvate (le proposte seguono: «fatte su proposte» resta giusto) */
async function salvaAzioniOggi(g, azioni){
  const r = { giorno:g.giorno, azioni, proposte:Math.max(0, (Number(g.proposte) || 0) + azioni.length - (g.azioni || []).length), fatte:g.fatte || 0, per_tipo:g.per_tipo || {} };
  await api.salvaSeguimiGiorno(r);
  Object.assign(g, r);
}
Object.assign(AZIONI, {
  /* «Più tardi» dall'appuntamento in cima (data-dopo="ora"): il foglio con l'ora vuota, per sceglierne un'altra */
  "agenda"(el){ st.agendaId = el.dataset.id || st.personaId; st.agendaPer = null; st.agendaTitolo = null; st.agendaSenzaOra = el.dataset.dopo === "ora";
    st.errore = ""; st.sheet = "agenda"; render(); },
  "agenda-fatto"(el){ st.agendaId = el.dataset.id || st.personaId; st.errore = ""; st.sheet = "agenda-fatto"; render(); },
  "agenda-togli"(el){ return togliAppuntamento(st.persone.find(x => x.id === (el.dataset.id || st.agendaId))); },
  /* la risposta a «com'è andata»: segna il passo che è davvero successo, libera l'agenda e, se serve, chiede il seguito */
  async "agenda-risposta"(el){
    const p = st.persone.find(x => x.id === st.agendaId), r = el.dataset.r;
    if(!p) return;
    const per = p.prossima_per;
    if(r === "di_nuovo"){ st.agendaPer = per; st.agendaTitolo = `Quando lo risenti? · ${nomeSaluto(p.nome)}`; st.agendaSenzaOra = p.prossima_data === oggi();
      st.errore = ""; st.sheet = "agenda"; render(); return; }
    const passo = (tipo, extra) => api.nuoviPassi([Object.assign({ id:uuid(), persona_id:p.id, tipo, data:oggi() }, extra || {})]);
    const come = per === "contatto_persona" ? "Di persona" : COME_PASSO[p.prossima_come] || null;
    try{
      if(r === "contattato") await passo("contatto", { come });
      if(r === "piano_fissato") await passo("invito", { reazione:"Sì, appuntamento fissato" });
      if(r === "non_ora_piano") await passo("invito", { reazione:"Ha rimandato" });
      if(r === "piano_mostrato") await passo("piano");
      if(r === "followup") await passo("followup", { come:COME_PASSO[p.prossima_come] || null });
      if(r === "come_trovato"){ const v = verificaDi(p); if(v) await api.aggiornaOrdine(v.o.id, { verificato:oggi() }); }
      if(r === "auguri"){ const c = compleannoDi(p); await api.modificaPersona(p.id, { auguri_anno:c ? c.anno : Number(oggi().slice(0, 4)) }); }
      if(r === "non_ora_riordino"){
        const quando = piuGiorni(oggi(), GIORNI_NON_ORA_RIORDINO);
        await salvaAgenda(p, Object.assign({}, AGENDA_VUOTA, { prossima_data:quando, prossima_per:"riordino", nascosta_io:false }));
        await dopoPersone(`Rimandato al ${dataIt(quando)}: quel giorno lo trovi in agenda`);
        return;
      }
      await api.modificaPersona(p.id, Object.assign({}, AGENDA_VUOTA, { nascosta_io:false }));
      await dopoPersone(MSG_AGENDA[r] || "Fatto");
      /* il seguito: fissato il piano, quando è il piano; mostrato il piano, quando lo risenti; riordinato, l'ordine */
      const seguito = { piano_fissato:["piano", "Quando è il piano?"], piano_mostrato:["followup", "Quando lo risenti?"] }[r];
      if(seguito){ st.agendaId = p.id; st.agendaPer = seguito[0]; st.agendaTitolo = `${seguito[1]} · ${nomeSaluto(p.nome)}`; st.agendaSenzaOra = false; st.sheet = "agenda"; render(); }
      if(r === "riordinato"){ daOggi(); st.vista = "persone"; st.sezPersone = "clienti"; st.invitoId = null; st.personaId = p.id; AZIONI["ordine-nuovo"](); window.scrollTo(0, 0); }
    }catch(e){ st.errore = messaggio(e); render(); }
  }
});
Object.assign(MODULI, {
  async agenda(f){
    const p = st.persone.find(x => x.id === st.agendaId);
    if(!p) return;
    const r = leggiAgenda(f, p);
    if(r.errore){ mostraErroreForm(f, r.errore); return; }
    const a = r.campi;
    try{
      await salvaAgenda(p, Object.assign(a, { nascosta_io:false }));
      st.agendaTitolo = null; st.agendaPer = null; st.agendaSenzaOra = false;
      await dopoPersone(`In agenda: ${riassuntoAgenda(a.prossima_data, a.prossima_ora, a.prossima_come)}`);
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  }
});

/* 072: il mese della struttura e le schede della fotografia (le viste stanno accanto alla scheda partner) */
document.addEventListener("change", e => { if(!e.target || e.target.id !== "mese-struttura") return;
  if(e.target.value === "confronta") apriConfronto(); else { st.confronto = null; scegliMeseFoto(e.target.value); } });
Object.assign(AZIONI, {
  "foto-esci"(){ esciFoto(); st.confronto = null; st.vista = "gruppo"; st.schedaPila = []; render(); window.scrollTo(0, 0); },
  /* il confronto: un mese in più o in meno (almeno 1, al massimo 3) */
  "confronto-mese"(el){
    const c = st.confronto, m = el.dataset.mese;
    if(!c) return;
    if(c.scelti.includes(m)){ if(c.scelti.length > 1) c.scelti = c.scelti.filter(x => x !== m); }
    else if(c.scelti.length < CONFRONTO_MAX) c.scelti = c.scelti.concat([m]).sort();
    render(); caricaConfronto();
  },
  "apri-scheda-foto"(el){
    const cod = el.dataset.id;
    if(!fotoAttiva() || !(st.foto.righe || []).some(x => x.codice === cod)) return;
    ricordaPartenzaScheda();
    if(el.dataset.indietro){}
    else if(st.vista === "scheda" && st.fotoSchedaCod && st.fotoSchedaCod !== cod) st.schedaPila.push(st.fotoSchedaCod);
    else st.schedaPila = [];
    st.fotoSchedaCod = cod; st.schedaId = null; st.vista = "scheda"; render(); window.scrollTo(0, 0);
  }
});

/* il contatto di oggi segnato su una persona (nuova o già nella lista): torna anche su Io se era stata tolta */
async function contattoSu(p, nome){
  await api.nuoviPassi([{ id:uuid(), persona_id:p.id, tipo:"contatto", data:oggi() }]);
  if(p.nascosta_io) await api.modificaPersona(p.id, { nascosta_io:false });
  st.rapido = null;
  await dopoPersone(`Contatto con ${nomeSaluto(nome)} registrato`);
}
/* il nome confrontato senza accenti, maiuscole e spazi doppi */
function chiaveNome(n){ return senzaAccenti(n).replace(/\s+/g, " "); }
function stessoNome(nome, tranne){ const k = chiaveNome(nome); return k ? st.persone.find(p => p.id !== tranne && chiaveNome(p.nome) === k) || null : null; }
/* nella Lista e nei Clienti, chi ha un nome che contiene tutte le parole scritte (anche solo il nome o il cognome) */
function nomiCome(q, l){
  const parole = chiaveNome(q).split(" ").filter(Boolean);
  return parole.length ? l.filter(p => { const n = chiaveNome(p.nome); return parole.every(w => n.includes(w)); }) : l;
}
/* la fase in breve, come nei filtri della Lista: «in lista», «in corso», «cliente», «non ora»… */
function faseBreve(p){ return p.esito ? ESITI[p.esito].toLowerCase() : p.fase === "lista" ? "in lista" : "in corso"; }
/* + Contatto: mentre si scrive il nome, fino a 5 nomi già nella Lista o tra i Clienti (prima chi inizia così, poi per nome) */
const SUGGERITI_CONTATTO = 5;
function personeContatto(q){
  const k = chiaveNome(q);
  if(!k) return "";
  const inizia = p => chiaveNome(p.nome).split(" ").some(w => w.startsWith(k.split(" ")[0])) ? 0 : 1;
  return nomiCome(q, st.persone).sort((a, b) => inizia(a) - inizia(b) || a.nome.localeCompare(b.nome, "it")).slice(0, SUGGERITI_CONTATTO)
    .map(p => `<li><button type="button" class="persona" data-act="contatto-su" data-id="${esc(p.id)}">
      <span class="grow"><b>${esc(p.nome)}</b> <span class="small">· ${esc(faseBreve(p))}</span></span><b aria-hidden="true">›</b></button></li>`).join("");
}
document.addEventListener("input", e => {
  const t = e.target, f = t && t.form;
  if(t && t.name === "nome" && f && f.dataset.form === "persona-nuova" && st.rapido === "contatto"){
    st.cercaContatto = t.value; const u = document.getElementById("suggerimenti-contatto"); if(u) u.innerHTML = personeContatto(t.value); }
});
/* per + Piano: le persone ancora in percorso, prima quelle più avanti (invitate), poi per nome */
function personePiano(q){
  const t = senzaAccenti(q || "");
  const l = st.persone.filter(p => aperta(p) && (!t || senzaAccenti(p.nome).includes(t)))
    .sort((a, b) => indiceFase(b.fase) - indiceFase(a.fase) || a.nome.localeCompare(b.nome, "it")).slice(0, 8);
  return l.length ? l.map(p => `<li><button type="button" class="persona" data-act="piano-con" data-id="${esc(p.id)}">
      <span class="grow"><b>${esc(p.nome)}</b><br><span class="small">${FASI[indiceFase(p.fase)].nome}</span></span><b>›</b></button></li>`).join("")
    : `<li class="muted small">${t ? "Nessun nome così nella lista." : "La lista è vuota."}</li>`;
}
/* Un numero preso dalla rubrica (o incollato): via spazi, trattini, parentesi, punti e barre; 00 iniziale → +; senza
   prefisso internazionale si aggiunge +39. Se non resta un numero di telefono (da 6 a 15 cifre) → null.
   Vale solo per quello che arriva da fuori: quello che si scrive a mano nel campo resta com'è. */
function numeroPulito(t){
  let n = String(t || "").replace(/[\s\u200e\u200f\u202a-\u202e\-().\/]/g, "");
  if(n.startsWith("00")) n = "+" + n.slice(2);
  if(!/^\+?\d{6,15}$/.test(n)) return null;
  return n.startsWith("+") ? n : "+39" + n;
}
/* La rubrica del telefono (Contact Picker API: per ora Chrome su Android): si chiedono solo nome e telefono */
const rubricaOk = () => "contacts" in navigator && "ContactsManager" in window;
const ICONA_RUBRICA = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="15" height="18" rx="2"/><path d="M3 7h3M3 12h3M3 17h3"/><circle cx="12.5" cy="10" r="2.5"/><path d="M8.5 16.5c.6-2 2.1-3 4-3s3.4 1 4 3"/></svg>`;
/* «Incolla»: c'è solo se il browser lascia leggere gli appunti (e li legge solo al tocco) */
const incollaOk = () => !!(navigator.clipboard && typeof navigator.clipboard.readText === "function");
/* il primo numero di telefono in un testo (es. un messaggio copiato), pulito come quello della rubrica; le date no */
function numeroNelTesto(t){
  const pezzi = String(t || "").slice(0, 2000).match(/(?:\+|00)?\(?\d[\d\s\u200e\u200f\u202a-\u202e\-().\/]{4,}\d/g) || [];
  for(const x of pezzi){
    if(/^\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}$/.test(x.trim())) continue;
    const n = numeroPulito(x);
    if(n) return n;
  }
  return null;
}
/* Doppioni: lo stesso numero è già nella mia lista (o tra i clienti)? Si confrontano solo le cifre, senza +39 (o 0039);
   un prefisso estero resta, così +41 79… non si confonde con un numero italiano. Meno di 6 cifre non si confronta. */
function cifreTelefono(t){
  const s = String(t || "").replace(/[^\d+]/g, "");
  let d = s.replace(/\+/g, "");
  const estero = s.startsWith("+") || s.startsWith("00");
  if(s.startsWith("00")) d = d.slice(2);
  if(estero) d = d.startsWith("39") ? d.slice(2) : "00" + d;
  return d.length >= 6 ? d : "";
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { cifreTelefono });
function doppioneDi(f){
  if(!f || !f.contatto) return null;
  const io = f.dataset.form === "persona-modifica" ? st.personaId : null;
  /* in «Modifica i dati» si controlla solo un numero cambiato */
  if(io && f.contatto.value === f.contatto.defaultValue) return null;
  const c = cifreTelefono(f.contatto.value);
  if(!c) return null;
  /* nel contatto rapido, se il nome è già nella lista il contatto si segna su di lei: lei non è un doppione */
  const stesso = f.dataset.form === "persona-nuova" && st.rapido === "contatto" ? chiaveNome(f.nome.value) : null;
  return st.persone.find(p => p.id !== io && !(stesso && chiaveNome(p.nome) === stesso) && cifreTelefono(p.contatto) === c) || null;
}
/* «+ Nome» (Lista e Clienti, anche dalla Rubrica): lo stesso numero, oppure lo stesso nome (senza accenti e maiuscole).
   Un solo avviso anche se coincidono tutti e due; gli omonimi si possono salvare lo stesso. */
function nomeControllato(f){ return !!f && f.dataset.form === "persona-nuova" && st.rapido !== "contatto" && !!f.nome; }
function doppioneNuovo(f){ return doppioneDi(f) || (nomeControllato(f) ? stessoNome(f.nome.value) : null); }
function chiaveDoppione(f){ return cifreTelefono(f.contatto ? f.contatto.value : "") + "|" + (nomeControllato(f) ? chiaveNome(f.nome.value) : ""); }
/* chi nella mia lista ha già uno di questi numeri (per l'elenco «Dalla rubrica») */
function giaInLista(numeri, nome){
  const cc = new Set((numeri || []).map(cifreTelefono).filter(Boolean));
  return (cc.size ? st.persone.find(p => cc.has(cifreTelefono(p.contatto))) : null) || stessoNome(nome);
}
/* «Rubrica» con più contatti scelti: l'elenco da controllare (spunte, nome e numero modificabili, doppioni in ambra);
   «Come lo conosci?», il dettaglio e le cerchie valgono per tutti. Poi «Aggiungi N nomi». */
const RUBRICA_MAX = 50;
function vRubricaMolti(annulla){
  const l = st.rubricaMolti, cl = st.nuovoCliente, n = l.length;
  return `<h2>${cl ? "Nuovi clienti dalla rubrica" : "Nomi dalla rubrica"}</h2>
    <p class="small">Togli la spunta a chi non vuoi aggiungere. Nomi e numeri si possono correggere.</p>
    <form data-form="persona-nuova" novalidate>
      <ul class="rubrica-molti">${l.map((c, i) => { const d = giaInLista(c.numeri, c.nome);
        return `<li class="${d ? "doppione" : ""}"><input type="checkbox" name="r-sel" value="${i}" checked aria-label="Aggiungi ${esc(c.nome || "questo contatto")}">
          <div class="grow">
            <input name="r-nome-${i}" maxlength="80" value="${esc(c.nome)}" placeholder="Nome" aria-label="Nome" autocomplete="off">
            <input name="r-tel-${i}" type="tel" maxlength="80" value="${esc(c.numeri[0] || "")}" placeholder="Telefono" aria-label="Telefono">
            ${c.numeri.length > 1 ? `<div class="opzioni">${c.numeri.map(x => `<button type="button" class="btn small" data-act="rubrica-altro-numero" data-i="${i}" data-numero="${esc(x)}">${esc(x)}</button>`).join("")}</div>` : ""}
            ${d ? `<p class="small fermo-testo">È già nella tua lista: ${esc(d.nome)}</p>` : ""}
          </div></li>`; }).join("")}</ul>
      <fieldset class="field come-conosci"><legend>Come li conosci? <i>(facoltativo, vale per tutti)</i></legend><div class="opzioni">${FONTI.map(([k, t]) =>
        `<label class="chip"><input type="radio" name="fonte" value="${k}"><span>${t}</span></label>`).join("")}</div></fieldset>
      <label class="field"><span>Dettaglio <i>(facoltativo, vale per tutti)</i></span><input name="origine" maxlength="80" placeholder="es. colleghi, palestra, cugini"></label>
      ${campoCerchie(cl ? "clienti" : "lista", (cl ? st.cerchiaClienti : st.cerchiaLista) ? [cl ? st.cerchiaClienti : st.cerchiaLista] : [])}
      <div class="row" style="margin-top:16px">${annulla}<button class="btn primary grow aggiungi-molti">${testoAggiungi(n, cl)}</button></div>
    </form>`;
}
const testoAggiungi = (n, cl) => n === 1 ? (cl ? "Aggiungi 1 cliente" : "Aggiungi 1 nome") : `Aggiungi ${n} ${cl ? "clienti" : "nomi"}`;
/* il numero sul pulsante segue le spunte (senza ridisegnare) */
document.addEventListener("change", e => {
  const t = e.target, f = t && t.form;
  if(t && t.name === "r-sel" && f){ const b = f.querySelector(".aggiungi-molti");
    if(b) b.textContent = testoAggiungi(f.querySelectorAll("input[name=r-sel]:checked").length, st.nuovoCliente); }
});

/* l'avviso ambra sotto il telefono, con il pulsante per aprire la scheda (si può comunque salvare).
   Il numero già avvisato resta solo in memoria (non nella pagina): cifre e momento dell'avviso, per ogni modulo */
const doppioniVisti = new WeakMap();
function mostraDoppione(f){
  const box = f && f.querySelector(".avviso-doppione");
  if(!box) return null;
  const p = doppioneNuovo(f);
  box.innerHTML = p ? `<p class="small">È già nella tua lista: <b>${esc(p.nome)}</b></p>
    <button type="button" class="btn small" data-act="apri-doppione" data-id="${esc(p.id)}">Apri la sua scheda</button>` : "";
  box.hidden = !p;
  if(p) doppioniVisti.set(f, { c:chiaveDoppione(f), t:Date.now() }); else doppioniVisti.delete(f);
  return p;
}
/* al salvataggio: se c'è un doppione che non si è ancora visto, prima l'avviso; toccando di nuovo «Salva» si salva.
   (l'avviso appena comparso, uscendo dal campo con il tocco su «Salva», non conta come visto) */
function fermaPerDoppione(f){
  if(!doppioneNuovo(f)) return false;
  const v = doppioniVisti.get(f);
  if(v && v.c === chiaveDoppione(f) && Date.now() - v.t > 700) return false;
  mostraDoppione(f);
  return true;
}
document.addEventListener("change", e => {
  const t = e.target;
  if(t && t.name === "contatto" && t.form && /^persona-(nuova|modifica)$/.test(t.form.dataset.form || "")) mostraDoppione(t.form);
  if(t && t.name === "nome" && nomeControllato(t.form)) mostraDoppione(t.form);
});
document.addEventListener("input", e => {
  const t = e.target, f = t && t.form;
  /* cambiando il numero (o il nome) l'avviso di prima sparisce (torna uscendo dal campo, se serve) */
  if(t && (t.name === "contatto" || t.name === "nome") && f && doppioniVisti.has(f) && doppioniVisti.get(f).c !== chiaveDoppione(f)){
    const box = f.querySelector(".avviso-doppione"); if(box){ box.innerHTML = ""; box.hidden = true; } doppioniVisti.delete(f); }
});
/* scrive nel campo un numero scelto (dalla rubrica o dagli appunti): il campo resta modificabile a mano */
function mettiNumero(f, n){
  if(!f || !f.contatto) return;
  f.contatto.value = n;
  f.contatto.dispatchEvent(new Event("input", { bubbles:true }));
  mostraDoppione(f);
}
/* «Rubrica» → «Quale numero?»: l'elenco dei numeri del contatto, sotto il pulsante (non passa da render) */
function htmlNumeri(numeri){
  return `<p class="small">Quale numero?</p><div class="opzioni">${numeri.map(n =>
    `<button type="button" class="btn small" data-act="rubrica-numero" data-numero="${esc(n)}">${esc(n)}</button>`).join("")}</div>`;
}
/* il contatto scelto nella rubrica va nel modulo di adesso: nello stato (così resta anche se l'app ridisegna) e nei campi
   (così prende il posto di quello che c'era scritto). I campi restano modificabili. */
function mettiDallaRubrica(){
  render();
  const f = document.querySelector('#sheet form[data-form="persona-nuova"]'), ru = st.rubricaUno;
  if(!f || !ru) return;
  if(ru.nome) f.nome.value = ru.nome;
  if(ru.numero) mettiNumero(f, ru.numero);
  else mostraDoppione(f);
}
/* Quello che arriva dalla rubrica, detto in parole semplici (solo quanti, mai nomi o numeri): se non entra niente si sa
   perché. Se dopo il ritorno all'app la rubrica non ha ancora risposto, lo si dice. */
let rubricaInAttesa = false;
document.addEventListener("visibilitychange", () => {
  if(document.visibilityState !== "visible" || !rubricaInAttesa) return;
  setTimeout(() => { if(rubricaInAttesa) toast("La rubrica non ha ancora risposto: riprova"); }, 4000);
});
/* I contatti condivisi con Growup dall'app Contatti (share_target): il service worker li ha letti dal file vCard e ha
   tenuto solo nomi e numeri, in una cache del telefono. Si leggono una volta e si cancellano subito; poi l'elenco
   «Nomi dalla rubrica» (o il modulo di un nome, se è uno solo), come con il pulsante Rubrica. */
const CACHE_CONDIVISI = "growup-condivisi";
async function prendiCondivisi(){
  let dati = [];
  try{
    const c = await caches.open(CACHE_CONDIVISI), dove = new URL("condivisi", location.href.replace(/[?#].*$/, "")).href;
    const r = await c.match(dove);
    await c.delete(dove);
    dati = r ? await r.json() : [];
  }catch(e){ dati = []; }
  const lista = (Array.isArray(dati) ? dati : []).map(c => ({ nome:String(c && c.nome || "").trim().slice(0, 80),
    numeri:[...new Set((Array.isArray(c && c.tel) ? c.tel : []).map(numeroPulito).filter(Boolean))] })).filter(c => c.nome || c.numeri.length);
  dati = null;
  if(!lista.length){ setTimeout(() => toast("In quello che hai condiviso non ho trovato contatti"), 300); return; }
  if(lista.length > RUBRICA_MAX){ lista.length = RUBRICA_MAX; setTimeout(() => toast(`Al massimo ${RUBRICA_MAX} alla volta: ho preso i primi ${RUBRICA_MAX}`), 300); }
  Object.assign(st, { vista:"persone", sezPersone:"lista", personaId:null, invitoId:null, nuovoCliente:false, rapido:null, rubricaGuida:false });
  if(lista.length > 1){ st.rubricaUno = null; st.rubricaMolti = lista; }
  else { const c = lista[0]; st.rubricaMolti = null; st.rubricaUno = { nome:c.nome, numeri:c.numeri, numero:c.numeri.length === 1 ? c.numeri[0] : "" }; }
  st.sheet = "persona-nuova";
}

/* Android 17 (novembre 2026): Chrome apre la nuova rubrica di sistema e risponde subito «0 contatti», prima della scelta.
   Se la risposta vuota arriva così in fretta, nel modulo compare il riquadro che spiega l'altra strada: dall'app Contatti,
   «Condividi» → Growup (share_target nel manifest, letto dal service worker: vedi prendiCondivisi). */
const RUBRICA_SUBITO_MS = 2000;

/* «Come lo conosci?» → «Dai social»: il cursore va al campo Social, per scriverlo subito */
document.addEventListener("change", e => {
  const t = e.target, f = t && t.form;
  if(t.name === "fonte" && t.value === "social" && t.checked && f && f.social) f.social.focus();
});
document.addEventListener("input", e => {
  if(e.target && e.target.id === "cerca-piano"){ st.cercaPiano = e.target.value; const u = document.getElementById("risultati-piano"); if(u) u.innerHTML = personePiano(e.target.value); }
});
function vSheetPersone(s){
  const p = st.persone.find(x => x.id === st.personaId);
  const annulla = `<button type="button" class="btn ghost grow" data-act="chiudi">Annulla</button>`;
  if(s === "persona-nuova" || (s === "persona-modifica" && p)){
    const m = s === "persona-modifica" ? p : {};
    /* «+ Contatto» da Io: sempre con una persona (scelta tra i suggerimenti o scritta qui; niente più contatti «senza nome») */
    const rapido = !m.id && st.rapido === "contatto";
    if(!m.id && !rapido && st.rubricaMolti && st.rubricaMolti.length) return vRubricaMolti(annulla);
    /* il contatto preso dalla rubrica sta nello stato: il modulo lo mostra anche se l'app lo ridisegna */
    const ru = !m.id && !rapido ? st.rubricaUno : null;
    return `<h2>${m.id ? "Modifica i dati" : st.nuovoCliente ? "Un nuovo cliente" : rapido ? "Un contatto" : "Un nome nella tua lista"}</h2>
    ${rapido ? `<p class="small">Entra nella tua lista già come Contattato e conta nei contatti della settimana.</p>` : ""}
    <form data-form="${s}" novalidate>
      ${!m.id && !rapido && rubricaOk() ? `<button type="button" class="btn wide rubrica" data-act="rubrica">${ICONA_RUBRICA}Rubrica</button>
        ${st.rubricaGuida ? `<div class="fermo-box rubrica-guida" role="status"><p><b>Su questo telefono la rubrica non passa i contatti a Growup.</b></p>
          <p class="small">Fai così: apri l'app <b>Contatti</b>, spunta uno o più nomi, tocca <b>Condividi</b> e scegli <b>Growup</b>.
          Qui si apre l'elenco pronto, da controllare e aggiungere.</p></div>` : ""}
        <div class="scegli-numero" aria-live="polite">${ru && !ru.numero && ru.numeri.length > 1 ? htmlNumeri(ru.numeri) : ""}</div>` : ""}
      <label class="field"><span>Nome</span><input name="nome" maxlength="80" required value="${esc((ru && ru.nome) || m.nome || "")}" autocomplete="name"></label>
      ${rapido ? `<ul class="persone suggerimenti" id="suggerimenti-contatto" aria-live="polite" aria-label="Già nella tua lista">${personeContatto(st.cercaContatto)}</ul>` : ""}
      <label class="field"><span>Telefono <i>(facoltativo)</i></span>${!m.id && !rapido && incollaOk() ? `<span class="con-incolla"><input name="contatto" type="tel" autocomplete="tel" maxlength="80" value="${esc((ru && ru.numero) || m.contatto || "")}">
        <button type="button" class="btn small" data-act="incolla-numero">Incolla</button></span>`
        : `<input name="contatto" type="tel" autocomplete="tel" maxlength="80" value="${esc((ru && ru.numero) || m.contatto || "")}">`}</label>
      <div class="fermo-box avviso-doppione" aria-live="polite" hidden></div>
      <label class="field"><span>Social <i>(facoltativo)</i></span><input name="social" maxlength="80" placeholder="es. @nome su Instagram" autocomplete="off" autocapitalize="off" value="${esc(m.social || "")}"></label>
      <fieldset class="field come-conosci"><legend>Come lo conosci? <i>(facoltativo)</i></legend><div class="opzioni">${FONTI.map(([k, t]) =>
        `<label class="chip"><input type="radio" name="fonte" value="${k}"${m.fonte === k ? " checked" : ""}><span>${t}</span></label>`).join("")}</div></fieldset>
      <label class="field"><span>Dettaglio <i>(facoltativo)</i></span><input name="origine" maxlength="80" placeholder="es. collega, palestra, cugino" value="${esc(m.origine || "")}"></label>
      ${m.id && (m.esito === "cliente" || m.codice_cliente) ? (() => { const [mm, gg] = (m.compleanno || "-").split("-");
        return `<label class="field"><span>Codice cliente Amway <i>(facoltativo)</i></span><input name="codice_cliente" inputmode="numeric" maxlength="15" value="${esc(m.codice_cliente || "")}"></label>
        <div class="row" style="gap:8px">
          <label class="field grow"><span>Compleanno: giorno</span><input name="giorno" type="number" min="1" max="31" inputmode="numeric" value="${esc(gg ? Number(gg) : "")}"></label>
          <label class="field grow"><span>Mese</span><select name="mese"><option value=""></option>${MESI_LUNGHI.map((x, i) => `<option value="${i + 1}"${Number(mm) === i + 1 ? " selected" : ""}>${x}</option>`).join("")}</select></label></div>`; })() : ""}
      ${m.id ? `<label class="field"><span>Note</span><textarea name="note" rows="3" maxlength="2000">${esc(m.note || "")}</textarea></label>` : ""}
      ${rapido ? "" : (() => { const t = st.nuovoCliente || m.esito === "cliente" ? "clienti" : "lista", sc = t === "clienti" ? st.cerchiaClienti : st.cerchiaLista;
        return campoCerchie(t, m.id ? cerchieDi(m.id) : sc ? [sc] : []); })()}
      <div class="row" style="margin-top:16px">${annulla}<button class="btn primary grow">Salva</button></div>
    </form>`;
  }
  /* un piano sempre con una persona: della lista o scritta qui (niente più piani «senza nome») */
  if(s === "piano-chi") return `<h2>Un piano: con chi?</h2>
    <p class="small">Scegli la persona e compila il piano: conta nei piani della settimana.</p>
    <input type="search" id="cerca-piano" class="cerca" placeholder="Cerca nella tua lista…" autocomplete="off" value="${esc(st.cercaPiano || "")}">
    <ul class="persone" id="risultati-piano">${personePiano(st.cercaPiano)}</ul>
    <form data-form="piano-nuovo" novalidate style="margin-top:10px">
      <label class="field"><span>Non è nella lista? Scrivi il nome</span><input name="nome" maxlength="80" autocomplete="off"></label>
      <div class="row" style="margin-top:8px">${annulla}<button class="btn primary grow">Avanti</button></div>
    </form>`;
  if(s === "cerchia-nuova" || s === "cerchia-rinomina"){
    const c = s === "cerchia-rinomina" ? cerchiaScelta() : null, cl = tipoCerchie() === "clienti";
    return `<h2>${c ? "Rinomina la cerchia" : cl ? "Una nuova cerchia di clienti" : "Una nuova cerchia"}</h2>
    <p class="small">${cl ? `Una cerchia raccoglie i clienti con lo stesso interesse: bellezza, casa, nutrizione… Così proponi le novità
      a chi interessano. Un cliente può stare in più cerchie. Le vedi solo tu.` : `Una cerchia raccoglie i nomi della tua lista che conosci
      nello stesso ambiente: palestra, colleghi, famiglia… Una persona può stare in più cerchie. Le vedi solo tu.`}</p>
    <form data-form="cerchia" novalidate>
      <label class="field"><span>Nome della cerchia</span><input name="nome" maxlength="40" required autocomplete="off" value="${esc(c ? c.nome : "")}" placeholder="${cl ? "es. Bellezza" : "es. Palestra"}"></label>
      <div class="row" style="margin-top:16px">${annulla}<button class="btn primary grow">Salva</button></div>
    </form>`;
  }
  if(s === "cerchia-aggiungi"){
    const cl = tipoCerchie() === "clienti", c = cerchieTipo(tipoCerchie()).find(x => x.id === st.cerchiaAggiungi);
    if(!c) return "";
    const fuori = personeSezione().filter(p => !inCerchia(p.id, c.id)).sort((a, b) => a.nome.localeCompare(b.nome, "it"));
    return `<h2>Aggiungi a «${esc(c.nome)}»</h2>
    ${fuori.length ? `<p class="small">Spunta ${cl ? "i clienti" : "i nomi della tua lista"} da mettere in questa cerchia.</p>
    ${fuori.length > 8 ? `<input type="search" class="cerca" data-cerca=".scelte-cerchia" placeholder="Cerca un nome…" autocomplete="off" aria-label="Cerca un nome">` : ""}
    <form data-form="cerchia-aggiungi" novalidate>
      <div class="scelte scelte-cerchia">${fuori.map(p => `<label data-nome="${esc(senzaAccenti(p.nome + " " + (p.origine || "")))}"><input type="checkbox" name="persona" value="${esc(p.id)}">
        <span>${esc(p.nome)}${p.origine ? `<br><span class="small">${esc(p.origine)}</span>` : ""}</span></label>`).join("")}</div>
      <div class="row" style="margin-top:16px">${annulla}<button class="btn primary grow">Aggiungi</button></div>
    </form>` : `<p class="muted">${cl ? "Tutti i tuoi clienti sono già" : "Tutti i nomi della tua lista sono già"} in questa cerchia.</p>
    <button class="btn ghost wide" style="margin-top:12px" data-act="chiudi">Chiudi</button>`}`;
  }
  if(s === "persona-cerchie" && p){
    const t = st.cerchieScheda === "clienti" ? "clienti" : "lista", cc = cerchieTipo(t), mie = cerchieDi(p.id);
    return `<h2>Le cerchie di ${esc(p.nome)}</h2>
    <p class="small">${cc.length ? "Spunta le cerchie in cui metterla, oppure creane una nuova." : `Non hai ancora cerchie ${t === "clienti" ? "di clienti" : "nella Lista"}: creane una.`}
      Una persona può stare in più cerchie. Le vedi solo tu.</p>
    <form data-form="persona-cerchie" novalidate>
      ${cc.length ? `<div class="row wrap" style="gap:6px;margin-top:4px">${cc.map(c => `<label class="chip"><input type="checkbox" name="cerchia" value="${esc(c.id)}"${mie.includes(c.id) ? " checked" : ""}><span>${esc(c.nome)}</span></label>`).join("")}</div>` : ""}
      <label class="field" style="margin-top:12px"><span>${cc.length ? "Nuova cerchia <i>(facoltativo)</i>" : "Nome della nuova cerchia"}</span><input name="nuova" maxlength="40" autocomplete="off" placeholder="${t === "clienti" ? "es. Bellezza" : "es. Palestra"}"></label>
      <div class="row" style="margin-top:16px">${annulla}<button class="btn primary grow">Salva</button></div>
    </form>`;
  }
  if(s === "persone-tante") return `<h2>Più nomi insieme</h2>
    <p class="small">Uno per riga. Se vuoi, dopo una virgola il telefono e come lo conosci: <i>Mario Rossi, 333 1234567, collega</i></p>
    <form data-form="persone-tante" novalidate>
      <textarea name="righe" rows="8" maxlength="20000" aria-label="Nomi, uno per riga"></textarea>
      ${cerchieTipo("lista").length ? `<label class="field"><span>Mettili nella cerchia <i>(facoltativo)</i></span><select name="cerchia"><option value="">Nessuna</option>
        ${cerchieTipo("lista").map(c => `<option value="${esc(c.id)}"${c.id === st.cerchiaLista ? " selected" : ""}>${esc(c.nome)}</option>`).join("")}</select></label>` : ""}
      <div class="row" style="margin-top:16px">${annulla}<button class="btn primary grow">Aggiungi</button></div>
    </form>`;
  if(s === "passo" && p){
    const tipo = st.passoTipo || passoProposto(p), t = TIPI_PASSO[tipo];
    return `<h2>${esc(nomeSaluto(p.nome))}: segna un passo</h2>
    <div class="opzioni tipi">${Object.keys(TIPI_PASSO).map(k => `<button type="button" class="btn small${k === tipo ? " on" : ""}" data-act="tipo-passo" data-tipo="${k}" aria-pressed="${k === tipo}">${TIPI_PASSO[k].nome}</button>`).join("")}</div>
    ${tipo !== "chiusura" && mancanoPrima(p, tipo) ? `<p class="nota passi-prima">${esc(mancanoPrima(p, tipo))}</p>` : ""}
    ${tipo === "nota" ? `<form data-form="passo" novalidate>
      <label class="field"><span>La nota</span><textarea name="nota" rows="5" maxlength="1000" aria-label="La nota"></textarea></label>
      <p class="nota">La nota compare tra i passi della scheda e nelle Note dei suoi dati (toccando il nome).</p>
      <div class="row" style="margin-top:16px">${annulla}<button class="btn primary grow">Salva</button></div>
    </form>` : `<form data-form="passo" novalidate>
      <label class="field"><span>Quando</span><input type="date" name="data" max="${oggi()}" value="${oggi()}"></label>
      ${t.come ? `<fieldset class="field"><legend>Come</legend>${opzioni("come", t.come)}</fieldset>
        <fieldset class="field"><legend>${tipo === "piano" ? "Com'è andato" : "Come ha reagito"}</legend>${opzioni("reazione", t.reazione)}</fieldset>` : ""}
      ${tipo === "chiusura" ? `<fieldset class="field"><legend>Com'è finita</legend>${opzioni("esito", Object.values(ESITI))}</fieldset>${
        mancanoPerPartner(p) ? `<p class="nota" data-per-esito="partner" hidden>${esc(mancanoPerPartner(p))}</p>` : ""}` : ""}
      <label class="field"><span>Nota <i>(facoltativa)</i></span><input name="nota" maxlength="1000"></label>
      ${tipo === "chiusura" ? `<div data-per-esito="partner" hidden>${agendaDopoPasso(p, tipo)}</div>
        <fieldset class="field" data-per-esito="non_ora" hidden><legend>Tra quanto lo risenti</legend>
          <div class="opzioni">${RISENTI.map(([v, t]) => `<label class="chip"><input type="radio" name="risenti" value="${v}"${v === "3" ? " checked" : ""}><span>${t}</span></label>`).join("")}</div>
          <input type="date" name="risenti_data" min="${piuGiorni(oggi(), 3)}" aria-label="Oppure scegli il giorno">
          <p class="nota">Te lo ricordo 2 giorni prima.</p></fieldset>
        <div data-per-esito="senza_risposta" hidden>${campoRicordaChiuso()}</div>`
        : agendaDopoPasso(p, tipo)}
      <div class="row" style="margin-top:16px">${annulla}<button class="btn primary grow">Salva</button></div>
    </form>`}`;
  }
  if(s === "chiudi-contatto" && p) return `<h2>Chiudi il contatto con ${esc(nomeSaluto(p.nome))}</h2>
    <p class="small">Va in «Chiusi» come <b>Chiuso senza risposta</b>: non è un «No» e non conta tra i no. I suoi passi restano.</p>
    <form data-form="chiudi-contatto" novalidate>
      ${campoRicordaChiuso()}
      <div class="row" style="margin-top:16px">${annulla}<button class="btn primary grow">Chiudi contatto</button></div>
    </form>`;
  return "";
}

/* chiudendo un foglio aperto dai pulsanti rapidi di Io non resta niente di mezzo */
function chiudiSheet(){ st.sheet = null; st.rubricaMolti = null; st.rubricaUno = null; st.rubricaGuida = false; st.ordiniInAttesa = null; st.erroriAmway = []; if(st.rapido === "piano"){ st.personaId = null; st.passoTipo = null; } st.rapido = null; }
async function dopoPersone(msg){
  /* + Piano da Io: finito il passo si resta su Io, senza una scheda aperta in Persone */
  if(st.rapido === "piano"){ st.rapido = null; st.personaId = null; }
  await caricaPersone();
  aggiornaAttivita();     // i passi contano contatti e piani della settimana
  await caricaInviti();   // togliendo una persona, il suo invito Target si scollega
  await caricaClienti();  // e i suoi ordini
  st.sheet = null; st.passoTipo = null; st.rubricaUno = null; st.rubricaMolti = null; render();
  if(msg) toast(msg);
  aggiornaAttivita();  // i passi contano contatti, piani e clienti: si aggiornano anche i numeri di Io
}

Object.assign(AZIONI, {
  "vista-persone"(){ st.vista = "persone"; st.personaId = null; st.invitoId = null; st.target = null; render(); window.scrollTo(0, 0); },
  "apri-persona"(el){ ricordaPerche(el, el.dataset.id); daOggi(); st.vista = "persone"; st.sezPersone = "lista"; st.invitoId = null; st.personaId = el.dataset.id; render(); window.scrollTo(0, 0); avviaScorriPerche(); },
  "torna-lista"(){ st.personaId = null; st.personaDa = null; render(); window.scrollTo(0, 0); },
  /* «‹ Oggi»: la scheda era stata aperta da Oggi, si torna lì allo stesso punto */
  "persona-a-oggi"(){ st.personaDa = null; nonRicordare = true; if(!tornaIndietro()){ st.vista = "io"; st.personaId = null; render(); window.scrollTo(0, 0); } },
  "filtro-lista"(el){ st.filtroLista = el.dataset.filtro; render(); },
  /* «…» nel percorso: si apre il percorso intero di quella persona (senza ridisegnare) */
  "percorso-intero"(el){ const p = el.closest(".percorso"); if(p) p.classList.add("aperto"); },
  "percorso-corto"(el){ const p = el.closest(".percorso"); if(p) p.classList.remove("aperto"); },
  "filtro-gruppo"(el){ st.filtroGruppo = el.dataset.filtro; render(); applicaRicerca(); },
  "persona-nuova"(){ st.errore = ""; st.nuovoCliente = false; st.rapido = null; st.rubricaMolti = null; st.rubricaUno = null; st.rubricaGuida = false; st.sheet = "persona-nuova"; render(); },
  /* i pulsanti rapidi di Io: + Contatto apre "un nome", + Piano apre il passo Piano di una persona */
  /* «Rubrica»: si sceglie un contatto del telefono; nome e numero vanno nei campi (modificabili). Se si annulla, niente */
  async rubrica(){
    let scelti;
    rubricaInAttesa = true;
    const inizio = Date.now();
    try{ scelti = await navigator.contacts.select(["name", "tel"], { multiple:true }); }
    catch(e){ rubricaInAttesa = false; toast(`La rubrica non ha risposto (${String(e && e.name || "errore").slice(0, 40)})`); return; }
    rubricaInAttesa = false;
    if(!scelti || !scelti.length){
      /* risposta vuota subito, prima che si potesse scegliere: è Chrome su Android 17 → il riquadro con l'altra strada */
      if(Date.now() - inizio < RUBRICA_SUBITO_MS && st.sheet === "persona-nuova"){ st.rubricaGuida = true; render(); return; }
      toast("Dalla rubrica non è arrivato nessun contatto"); return;
    }
    st.rubricaGuida = false;
    /* di ogni contatto solo il nome e i numeri (puliti, senza ripetizioni); nome e numeri possono arrivare come elenco o no */
    const elenco = x => Array.isArray(x) ? x : x == null ? [] : typeof x === "string" ? [x] : [...x];
    const lista = [...scelti].map(c => ({ nome:String(elenco(c && c.name).find(x => String(x || "").trim()) || "").trim().slice(0, 80),
      numeri:[...new Set(elenco(c && c.tel).map(numeroPulito).filter(Boolean))] })).filter(c => c.nome || c.numeri.length);
    const arrivati = scelti.length;
    scelti = null;
    if(!lista.length){ toast(arrivati === 1 ? "Il contatto è arrivato senza nome e senza numero" : `${arrivati} contatti arrivati senza nome e senza numero`); return; }
    if(st.sheet !== "persona-nuova"){ toast("Il modulo si è chiuso: riapri «+ Nome» e riprova"); return; }
    if(lista.length > RUBRICA_MAX){ lista.length = RUBRICA_MAX; toast(`Al massimo ${RUBRICA_MAX} alla volta: ho preso i primi ${RUBRICA_MAX}`); }
    if(lista.length > 1){ st.rubricaUno = null; st.rubricaMolti = lista; render(); return; }
    const c = lista[0];
    st.rubricaUno = { nome:c.nome, numeri:c.numeri, numero:c.numeri.length === 1 ? c.numeri[0] : "" };
    mettiDallaRubrica();
  },
  "rubrica-altro-numero"(el){
    const i = el.closest("form") && el.closest("form").elements["r-tel-" + el.dataset.i];
    if(i) i.value = el.dataset.numero;
  },
  /* «Incolla»: legge gli appunti solo adesso; se c'è un numero va nel campo, altrimenti non scrive nulla */
  async "incolla-numero"(el){
    const f = el.closest("form");
    let testo;
    try{ testo = await navigator.clipboard.readText(); }
    catch(e){ toast("Non riesco a leggere gli appunti"); return; }
    const n = numeroNelTesto(testo);
    testo = null;
    if(!n){ toast("Negli appunti non c'è un numero"); return; }
    if(document.body.contains(f)) mettiNumero(f, n);
  },
  /* dall'avviso dei doppioni: si chiude il modulo e si apre la scheda di chi ha già quel numero */
  "apri-doppione"(el){
    const p = st.persone.find(x => x.id === el.dataset.id);
    if(!p) return;
    chiudiSheet(); st.nuovoCliente = false;
    AZIONI[p.esito === "cliente" ? "apri-cliente" : "apri-persona"]({ dataset:{ id:p.id } });
  },
  "rubrica-numero"(el){
    if(st.rubricaUno) st.rubricaUno.numero = el.dataset.numero;
    render();
    const f = document.querySelector('#sheet form[data-form="persona-nuova"]');
    if(f) mettiNumero(f, el.dataset.numero);
  },
  "contatto-rapido"(){ st.errore = ""; st.nuovoCliente = false; st.rapido = "contatto"; st.cercaContatto = ""; st.sheet = "persona-nuova"; render(); },
  /* + Contatto: toccando un nome suggerito il contatto si segna su quella persona */
  async "contatto-su"(el){
    const p = st.persone.find(x => x.id === el.dataset.id);
    if(!p || st.occupato) return;
    st.occupato = true;
    try{ await contattoSu(p, p.nome); }
    catch(e){ toast(messaggio(e)); }
    finally{ st.occupato = false; }
  },
  "piano-rapido"(){ st.errore = ""; st.rapido = "piano"; st.cercaPiano = ""; st.sheet = "piano-chi"; render(); },
  "piano-con"(el){ st.personaId = el.dataset.id; st.passoTipo = "piano"; st.sheet = "passo"; render(); },
  "persone-tante"(){ st.errore = ""; st.sheet = "persone-tante"; render(); },
  /* 053: le cerchie della Lista */
  "filtro-cerchia"(el){ scegliCerchia(!el.dataset.id || idCerchia() === el.dataset.id ? null : el.dataset.id); render(); },
  "cerchia-nuova"(){ st.errore = ""; st.sheet = "cerchia-nuova"; render(); focusSheet(); },
  "cerchia-rinomina"(){ st.errore = ""; st.sheet = "cerchia-rinomina"; render(); focusSheet(); },
  "cerchia-aggiungi"(){ st.errore = ""; st.cerchiaAggiungi = idCerchia(); st.sheet = "cerchia-aggiungi"; render(); },
  /* «Da riprendere»: il contatto fermo va in agenda tra 30 giorni, oppure si chiude senza risposta */
  async ricordamelo(){
    const p = st.persone.find(x => x.id === st.personaId); if(!p) return;
    const quando = piuGiorni(oggi(), RICORDA_GIORNI);
    try{
      await api.modificaPersona(p.id, { prossima_data:quando, prossima_per:perProposto(p), prossima_come:null, prossima_ora:null, prossima_nota:null, nascosta_io:false });
      await dopoPersone(`Te lo ricordo il ${dataIt(quando)}: è in agenda`);
    }catch(e){ toast(messaggio(e)); }
  },
  "chiudi-contatto"(){ st.errore = ""; st.sheet = "chiudi-contatto"; render(); },
  /* dalla scheda di una persona (Lista o Clienti): in quali cerchie sta, e una nuova */
  "persona-cerchie"(el){ st.errore = ""; st.cerchieScheda = el.dataset.t === "clienti" ? "clienti" : "lista"; st.sheet = "persona-cerchie"; render(); },
  async "cerchia-elimina"(){
    const c = cerchiaScelta();
    if(!c || !confirm(`Eliminare la cerchia «${c.nome}»?\n\nLe persone restano nella tua lista: escono solo da questa cerchia.`)) return;
    try{ await api.cancellaCerchia(c.id); scegliCerchia(null); await dopoPersone(`Cerchia «${c.nome}» eliminata`); }
    catch(e){ toast(messaggio(e)); }
  },
  "persona-modifica"(){ st.errore = ""; st.sheet = "persona-modifica"; render(); },
  passo(){ st.passoTipo = null; st.errore = ""; st.sheet = "passo"; render(); },
  "tipo-passo"(el){ st.passoTipo = el.dataset.tipo; render(); },
  async "togli-da-io"(el){
    /* con un appuntamento in agenda: si toglie davvero (agenda e Io), con conferma e Annulla */
    const p = st.persone.find(x => x.id === el.dataset.id);
    if(p && p.prossima_data) return togliAppuntamento(p, true);
    try{ await api.modificaPersona(el.dataset.id, { nascosta_io:true }); await dopoPersone(`${nomeSaluto((st.persone.find(x => x.id === el.dataset.id) || {}).nome || "")} tolto dalla scheda Oggi`); }
    catch(e){ toast(messaggio(e)); }
  },
  async "rimetti-in-io"(el){
    try{ await api.modificaPersona(el.dataset.id, { nascosta_io:false }); await dopoPersone("Di nuovo nella scheda Oggi"); }
    catch(e){ toast(messaggio(e)); }
  },
  async "persona-cancella"(){
    const p = st.persone.find(x => x.id === st.personaId);
    if(!p || !confirm(`Togliere ${p.nome} dalla tua lista? Si cancellano anche i suoi passi (i numeri già contati restano).`)) return;
    try{ await api.cancellaPersona(p.id); st.personaId = null; await dopoPersone(`${p.nome} tolto dalla lista`); }catch(e){ toast(messaggio(e)); }
  },
  async "togli-passo"(el){
    if(!confirm("Togliere questo passo? Se aveva contato un contatto, un piano o un cliente, si toglie anche quello.")) return;
    try{ await api.cancellaPasso(el.dataset.id); await dopoPersone("Passo tolto"); }catch(e){ toast(messaggio(e)); }
  },
  async "riapri-persona"(){
    try{
      await api.nuoviPassi([{ id:uuid(), persona_id:st.personaId, tipo:"riapri", data:oggi() }]);
      await api.modificaPersona(st.personaId, { nascosta_io:false });
      await dopoPersone("Percorso riaperto");
    }
    catch(e){ toast(messaggio(e)); }
  },
  "togli-prossima"(){ return togliAppuntamento(st.persone.find(x => x.id === st.personaId)); },
  "persona-calendario"(){
    const p = st.persone.find(x => x.id === st.personaId);
    if(!p || !p.prossima_data) return;
    const dati = { nome:p.nome, data:p.prossima_data, ora:"10:00", minuti:15, avviso:15, note:p.prossima_nota || "" };
    if(suAndroid()){ vaiA(googleCalendar(dati), true); return; }
    apriIcs(creaIcs(dati), p.nome);
  },
  "scarica-persone"(){
    const dati = JSON.stringify({ app:"Growup Team · la mia lista", creata_il:new Date().toISOString(), persone:st.persone, passi:st.passi,
      cerchie:st.cerchie || [], persone_cerchie:st.pc || [] }, null, 2);
    const url = URL.createObjectURL(new Blob([dati], { type:"application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = `growup-lista-${oggi()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
});

/* «Aggiungi N nomi» dalla rubrica: tutti insieme, con la stessa risposta a «Come li conosci?», dettaglio e cerchie.
   I nuovi clienti entrano chiusi come Cliente (come uno alla volta). */
async function salvaRubricaMolti(f, fonte){
  const sel = [...f.querySelectorAll("input[name=r-sel]:checked")].map(i => i.value);
  if(!sel.length){ mostraErroreForm(f, "Spunta almeno un nome."); return; }
  const righe = sel.map(i => ({ id:uuid(), nome:f.elements["r-nome-" + i].value.trim().slice(0, 80),
    contatto:f.elements["r-tel-" + i].value.trim().slice(0, 80) || null, origine:f.origine.value.trim() || null, fonte }));
  if(righe.some(r => !r.nome)){ mostraErroreForm(f, "Scrivi il nome di tutti quelli spuntati."); return; }
  const cl = st.nuovoCliente;
  try{
    await api.nuovePersone(righe);
    const scelte = [...f.querySelectorAll("input[name=cerchia]:checked")].map(i => i.value);
    if(scelte.length) await api.inCerchia(righe.flatMap(r => scelte.map(c => ({ persona_id:r.id, cerchia_id:c }))));
    if(cl) await api.nuoviPassi(righe.map(r => ({ id:uuid(), persona_id:r.id, tipo:"chiusura", esito:"cliente", data:oggi() })));
    st.rubricaMolti = null; st.nuovoCliente = false; st.vista = "persone"; st.personaId = null;
    if(cl) st.sezPersone = "clienti";
    const n = righe.length;
    await dopoPersone(cl ? (n === 1 ? "1 nuovo cliente" : `${n} nuovi clienti`) : (n === 1 ? "1 nome nella tua lista" : `${n} nomi nella tua lista`));
  }catch(e){ mostraErroreForm(f, messaggio(e)); }
}

Object.assign(MODULI, {
  async "persona-nuova"(f){
    const fonteScelta = x => (x.querySelector("input[name=fonte]:checked") || {}).value || null;
    if(st.rubricaMolti){ await salvaRubricaMolti(f, fonteScelta(f)); return; }
    const nome = f.nome.value.trim();
    if(!nome){ mostraErroreForm(f, "Scrivi il nome."); return; }
    if(fermaPerDoppione(f)) return;
    try{
      /* + Contatto da Io: la persona entra già contattata (il passo conta il contatto della settimana) e si resta su Io;
         se il nome è già nella lista il contatto si segna su di lei */
      if(st.rapido === "contatto"){
        const gia = stessoNome(nome);
        if(gia){ await contattoSu(gia, nome); return; }
        const pid = uuid();
        await api.nuovePersone([{ id:pid, nome, contatto:f.contatto.value.trim() || null, social:f.social.value.trim() || null, origine:f.origine.value.trim() || null, fonte:fonteScelta(f) }]);
        await contattoSu({ id:pid }, nome);
        return;
      }
      const id = uuid();
      await api.nuovePersone([{ id, nome, contatto:f.contatto.value.trim() || null, social:f.social.value.trim() || null, origine:f.origine.value.trim() || null, fonte:fonteScelta(f) }]);
      const scelte = [...f.querySelectorAll("input[name=cerchia]:checked")].map(i => i.value);
      if(scelte.length) await api.inCerchia(scelte.map(c => ({ persona_id:id, cerchia_id:c })));
      st.vista = "persone";
      if(st.nuovoCliente){
        st.personaId = id;
        /* un cliente nuovo: nella lista è chiuso come Cliente (e conta nei nuovi clienti del mese) */
        await api.nuoviPassi([{ id:uuid(), persona_id:id, tipo:"chiusura", esito:"cliente", data:oggi() }]);
        st.nuovoCliente = false; st.sezPersone = "clienti";
        await dopoPersone(`${nome} tra i tuoi clienti`);
        return;
      }
      await dopoPersone(`${nome} nella tua lista`);
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async cerchia(f){
    const nome = f.nome.value.trim().slice(0, 40);
    if(!nome){ mostraErroreForm(f, "Scrivi il nome della cerchia."); return; }
    const ora = st.sheet === "cerchia-rinomina" ? idCerchia() : null, t = tipoCerchie();
    if(cerchieTipo(t).some(c => c.id !== ora && senzaAccenti(c.nome) === senzaAccenti(nome))){ mostraErroreForm(f, "Hai già una cerchia con questo nome."); return; }
    try{
      if(ora) await api.rinominaCerchia(ora, nome);
      else { const id = uuid(); await api.nuovaCerchia(id, nome, t); st.cerchiaAggiungi = id; }
      await dopoPersone(ora ? "Cerchia rinominata" : `Cerchia «${nome}» creata`);
      /* una cerchia nuova è vuota: si apre subito la scelta dei nomi; la lista resta completa (la cerchia si sceglie toccandola) */
      if(!ora && personeSezione().length){ st.sheet = "cerchia-aggiungi"; render(); }
    }catch(e){ mostraErroreForm(f, /duplicate|unique/i.test(messaggio(e)) ? "Hai già una cerchia con questo nome." : messaggio(e)); }
  },
  async "chiudi-contatto"(f){
    const p = st.persone.find(x => x.id === st.personaId); if(!p) return;
    const ricorda = ((f.querySelector("input[name=ricorda]:checked") || {}).value || "si") !== "no";
    try{
      await api.nuoviPassi([{ id:uuid(), persona_id:p.id, tipo:"chiusura", data:oggi(), esito:"senza_risposta" }]);
      await api.modificaPersona(p.id, prossimaChiuso(ricorda));
      await dopoPersone(ricorda ? `Chiuso senza risposta: te lo ricordo il ${dataIt(piuMesi(oggi(), RICORDA_CHIUSO_MESI))}` : "Chiuso senza risposta");
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async "persona-cerchie"(f){
    const pid = st.personaId, t = st.cerchieScheda === "clienti" ? "clienti" : "lista", nome = f.nuova.value.trim().slice(0, 40);
    const scelte = [...f.querySelectorAll("input[name=cerchia]:checked")].map(i => i.value), prima = cerchieDi(pid).filter(id => cerchieTipo(t).some(c => c.id === id));
    if(!pid) return;
    if(nome && cerchieTipo(t).some(c => senzaAccenti(c.nome) === senzaAccenti(nome))){ mostraErroreForm(f, "Hai già una cerchia con questo nome: spuntala qui sopra."); return; }
    if(!nome && !cerchieTipo(t).length){ mostraErroreForm(f, "Scrivi il nome della cerchia."); return; }
    try{
      if(nome){ const id = uuid(); await api.nuovaCerchia(id, nome, t); scelte.push(id); }
      const dentro = scelte.filter(id => !prima.includes(id)), fuori = prima.filter(id => !scelte.includes(id));
      if(dentro.length) await api.inCerchia(dentro.map(id => ({ persona_id:pid, cerchia_id:id })));
      for(const id of fuori) await api.fuoriCerchia(pid, id);
      await dopoPersone(nome ? `Cerchia «${nome}» creata` : dentro.length || fuori.length ? "Cerchie aggiornate" : "Nessuna modifica");
    }catch(e){ mostraErroreForm(f, /duplicate|unique/i.test(messaggio(e)) ? "Hai già una cerchia con questo nome." : messaggio(e)); }
  },
  async "cerchia-aggiungi"(f){
    const scelti = [...f.querySelectorAll("input[name=persona]:checked")].map(i => i.value);
    if(!scelti.length){ mostraErroreForm(f, "Spunta almeno un nome."); return; }
    try{
      for(let i = 0; i < scelti.length; i += 200) await api.inCerchia(scelti.slice(i, i + 200).map(p => ({ persona_id:p, cerchia_id:st.cerchiaAggiungi })));
      await dopoPersone(tipoCerchie() === "clienti" ? plur(scelti.length, "cliente aggiunto alla cerchia", "clienti aggiunti alla cerchia")
        : plur(scelti.length, "nome aggiunto alla cerchia", "nomi aggiunti alla cerchia"));
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async "piano-nuovo"(f){
    const nome = f.nome.value.trim();
    if(!nome){ mostraErroreForm(f, "Scrivi il nome, oppure scegli una persona qui sopra."); return; }
    try{
      const gia = st.persone.find(p => senzaAccenti(p.nome) === senzaAccenti(nome)), id = gia ? gia.id : uuid();
      if(!gia){ await api.nuovePersone([{ id, nome }]); await caricaPersone(); }
      st.personaId = id; st.passoTipo = "piano"; st.sheet = "passo"; render();
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async "persona-modifica"(f){
    const nome = f.nome.value.trim();
    if(!nome){ mostraErroreForm(f, "Scrivi il nome."); return; }
    if(fermaPerDoppione(f)) return;
    const campi = { nome, contatto:f.contatto.value.trim() || null, social:f.social.value.trim() || null, origine:f.origine.value.trim() || null, note:f.note.value.trim() || null };
    campi.fonte = (f.querySelector("input[name=fonte]:checked") || {}).value || null;
    if(f.codice_cliente){
      const cod = f.codice_cliente.value.replace(/\D/g, "");
      if(cod && !/^\d{4,15}$/.test(cod)){ mostraErroreForm(f, "Il codice cliente sono solo cifre (da 4 a 15)."); return; }
      const g = Number(f.giorno.value), m = Number(f.mese.value);
      if((g || m) && !(g >= 1 && g <= 31 && m >= 1 && m <= 12)){ mostraErroreForm(f, "Per il compleanno scegli giorno e mese."); return; }
      Object.assign(campi, { codice_cliente:cod || null, compleanno:g && m ? `${String(m).padStart(2, "0")}-${String(g).padStart(2, "0")}` : null });
    }
    try{
      await api.modificaPersona(st.personaId, campi);
      /* le cerchie: si aggiungono quelle spuntate e si tolgono quelle tolte */
      if(f.querySelector("input[name=cerchia]")){
        /* solo le cerchie del foglio (Lista o Clienti): le altre restano come sono */
        const offerte = [...f.querySelectorAll("input[name=cerchia]")].map(i => i.value);
        const prima = cerchieDi(st.personaId).filter(c => offerte.includes(c)), dopo = [...f.querySelectorAll("input[name=cerchia]:checked")].map(i => i.value);
        const nuove = dopo.filter(c => !prima.includes(c)), via = prima.filter(c => !dopo.includes(c));
        if(nuove.length) await api.inCerchia(nuove.map(c => ({ persona_id:st.personaId, cerchia_id:c })));
        for(const c of via) await api.fuoriCerchia(st.personaId, c);
      }
      await dopoPersone("Dati salvati");
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async "persone-tante"(f){
    const presenti = new Set(st.persone.map(p => senzaAccenti(p.nome)));
    const righe = f.righe.value.split(/\r?\n/).map(r => r.split(",").map(x => x.trim())).filter(r => r[0]);
    const nuove = [];
    for(const [nome, contatto, ...resto] of righe){
      const k = senzaAccenti(nome);
      if(presenti.has(k)) continue;
      presenti.add(k);
      nuove.push({ id:uuid(), nome:nome.slice(0, 80), contatto:(contatto || "").slice(0, 80) || null, origine:resto.join(", ").slice(0, 80) || null });
    }
    if(!nuove.length){ mostraErroreForm(f, righe.length ? "Questi nomi sono già nella tua lista." : "Scrivi almeno un nome."); return; }
    try{
      for(let i = 0; i < nuove.length; i += 200) await api.nuovePersone(nuove.slice(i, i + 200));
      const cid = f.cerchia ? f.cerchia.value : "";
      if(cid) for(let i = 0; i < nuove.length; i += 200) await api.inCerchia(nuove.slice(i, i + 200).map(p => ({ persona_id:p.id, cerchia_id:cid })));
      await dopoPersone(plur(nuove.length, "nome aggiunto", "nomi aggiunti"));
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async passo(f){
    const p = st.persone.find(x => x.id === st.personaId);
    if(!p) return;
    const tipo = st.passoTipo || passoProposto(p);
    /* la nota va nei dati della persona (con la data davanti), non tra i passi */
    if(tipo === "nota"){
      const t = f.nota.value.trim();
      if(!t){ mostraErroreForm(f, "Scrivi la nota."); return; }
      try{
        /* la nota compare tra i passi della scheda e nelle Note dei dati */
        await api.nuoviPassi([{ id:uuid(), persona_id:p.id, tipo:"nota", data:oggi(), nota:t }]);
        await api.modificaPersona(p.id, { note:(`${dataIt(oggi())}: ${t}` + (p.note ? "\n" + p.note : "")).slice(0, 2000) });
        await dopoPersone("Nota salvata");
      }catch(e){ mostraErroreForm(f, messaggio(e)); }
      return;
    }
    const scelto = n => (f.querySelector(`input[name=${n}]:checked`) || {}).value || null;
    const esitoTesto = scelto("esito"), esito = esitoTesto ? Object.keys(ESITI).find(k => ESITI[k] === esitoTesto) : null;
    if(tipo === "chiusura" && !esito){ mostraErroreForm(f, "Scegli com'è finita."); return; }
    const data = f.data.value || oggi();
    if(data > oggi()){ mostraErroreForm(f, "Il passo non può essere nel futuro: per quello c'è la prossima cosa."); return; }
    /* «E adesso?»: un vero appuntamento in agenda, con gli stessi controlli del form «agenda»; «Nessuna» la svuota */
    let pr = Object.assign({}, AGENDA_VUOTA);
    if(tipo !== "chiusura" || esito === "partner"){ const r = leggiAgenda(f, p, { px:"ag_", nessuna:true });
      if(r.errore){ mostraErroreForm(f, r.errore); return; } pr = r.campi; }
    if(tipo === "chiusura" && esito === "senza_risposta") pr = prossimaChiuso(scelto("ricorda") !== "no");
    if(tipo === "chiusura" && esito === "non_ora"){
      const quando = f.risenti_data.value || piuMesi(oggi(), Number(scelto("risenti") || 3));
      if(quando <= oggi()){ mostraErroreForm(f, "Scegli un giorno nel futuro."); return; }
      const ricordo = piuGiorni(quando, -RISENTI_PRIMA);
      pr = Object.assign({}, AGENDA_VUOTA, { prossima_data:ricordo > oggi() ? ricordo : oggi(), prossima_per:"contatto", prossima_nota:`da risentire il ${dataIt(quando)}` });
    }
    try{
      await api.nuoviPassi([{ id:uuid(), persona_id:p.id, tipo, data, come:scelto("come"), reazione:scelto("reazione"),
        esito:tipo === "chiusura" ? esito : null, nota:f.nota.value.trim() || null }]);
      /* un passo nuovo riporta la persona su Io, se l'avevo tolta */
      await salvaAgenda(p, Object.assign(pr, { nascosta_io:false }));
      /* chiuso come Cliente: esce dalla lista ed entra nei Clienti, con la sua scheda */
      if(tipo === "chiusura" && esito === "cliente"){ st.vista = "persone"; st.sezPersone = "clienti"; st.filtroClienti = "tutti"; }
      await dopoPersone(tipo === "chiusura" && esito === "cliente" ? `${nomeSaluto(p.nome)} è tra i tuoi clienti`
        : `${TIPI_PASSO[tipo].nome}${tipo === "chiusura" ? " · " + ESITI[esito] : ""} segnato`);
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  }
});

document.addEventListener("change", e => {
  /* nella chiusura si vede solo quello che serve all'esito scelto */
  if(e.target && e.target.name === "esito" && e.target.form){
    const k = Object.keys(ESITI).find(x => ESITI[x] === e.target.value);
    e.target.form.querySelectorAll("[data-per-esito]").forEach(d => { d.hidden = d.dataset.perEsito !== k; });
  }
  if(e.target && e.target.name === "risenti" && e.target.form) e.target.form.risenti_data.value = "";
  if(e.target && e.target.name === "risenti_data" && e.target.value && e.target.form)
    e.target.form.querySelectorAll("input[name=risenti]").forEach(r => { r.checked = false; });
});
document.addEventListener("input", e => {
  if(e.target && e.target.id === "cerca-lista"){
    st.cercaLista = e.target.value;
    const q = senzaAccenti(st.cercaLista);
    document.querySelectorAll(".persone li").forEach(li => { li.style.display = !q || senzaAccenti(li.textContent).includes(q) ? "" : "none"; });
  }
});

/* ---- 11c. Persone: il Target (dalla mini app "Target") ----
   Le otto domande per chi NON conosci: lo incontri, ti sembra in gamba, e prima di parlargli dell'attività vedi se
   è in linea. Il partner crea un invito e lo manda su WhatsApp; il contatto risponde da una pagina di Growup senza
   accesso (#t&…) e rimanda il codice delle risposte su WhatsApp; aprendolo, le risposte si attaccano all'invito.
   Il contatto non scrive niente nel database. Gli inviti li vede solo chi li crea. */
const VERSIONE_DOMANDE = "2026-09-14";
/* p = punti (0-4); ko = la condizione di base che quella risposta fa cadere. La prima domanda non dà punti. */
const DOMANDE = [
  { tema:"La priorità", senzaPunti:true,
    t:"Se nei prossimi due anni potessi cambiare una di queste due situazioni — soldi o tempo — quale avrebbe la priorità?",
    o:[{ t:"Un'entrata economica maggiore", p:0, s:"più soldi" },
       { t:"Non cambierei niente, va bene così", p:0, s:"nessun motivo", ko:"motivo" },
       { t:"Avere più tempo a mia disposizione", p:0, s:"più tempo" }] },
  { tema:"Il tempo", t:"Quanto tempo potresti dedicare a migliorare quella situazione?",
    o:[{ t:"Dedicare 8-10 ore alla settimana", p:4 }, { t:"Tutti i giorni, nei ritagli che riesco a trovare", p:2 },
       { t:"Niente: non ho tempo", p:0, ko:"tempo" }] },
  { tema:"Le aspettative", t:"Quando inizi qualcosa di nuovo, quale di queste situazioni ti rappresenta meglio?",
    o:[{ t:"Preferisco sapere fin dall'inizio cosa otterrò e avere risultati sicuri nel breve periodo", p:0, ko:"aspettative" },
       { t:"Sono disposto a costruire qualcosa che possa crescere nel tempo, anche se all'inizio i risultati sono graduali", p:4 },
       { t:"Voglio una base sicura e allo stesso tempo valuto opportunità di crescita", p:2 }] },
  { tema:"I no", t:"Quanto ti pesa sentirti dire no? Pensa a quando proponi qualcosa ad amici o al lavoro.",
    o:[{ t:"Niente: è un loro diritto, io vado avanti", p:4 }, { t:"Tanto: mi dispiace e la prendo sul personale", p:0 },
       { t:"Mi pesa lì per lì, poi mi passa e riprovo", p:2 }] },
  { tema:"Squadra e metodo", t:"Quanto ti va di lavorare in squadra e seguire un metodo condiviso?",
    o:[{ t:"Bene, se capisco il perché di quello che mi viene chiesto", p:2 }, { t:"Poco: preferisco fare a modo mio", p:0 },
       { t:"Molto: se una strada funziona per altri, la seguo volentieri", p:4 }] },
  { tema:"Un'attività basata sulle relazioni",
    t:"L'attività si costruisce parlando con le persone che conosci — familiari e amici — e conoscendone di nuove nel tempo.",
    o:[{ t:"È la cosa che meno mi va di fare", p:0 }, { t:"Sono estroverso: stare con le persone mi viene naturale", p:4 },
       { t:"Non sono molto estroverso, ma posso imparare a gestirlo", p:2 }] },
  { tema:"Le opinioni degli altri",
    t:"Se decidessi di intraprendere qualcosa di nuovo e le persone intorno a te non ti appoggiassero, come la vivresti?",
    o:[{ t:"Mi dispiacerebbe, ma andrei avanti: le scelte le faccio io", p:4 },
       { t:"Ci proverei lo stesso, ma senza il loro appoggio farei fatica", p:2 },
       { t:"Mi fermerei: se chi mi sta intorno non ci crede, non me la sentirei", p:0 }] },
  { tema:"L'avvio", t:"Quanto saresti disposto a investire per iniziare una tua attività?",
    o:[{ t:"Meno di 55 €", p:0 }, { t:"Da 55 € a 150 €", p:2 }, { t:"Oltre 150 €", p:4 }] }
];
/* Cosa affrontare, punto per punto, quando una risposta vale 0 (il metodo di A&S). */
const SCOPERTI = [
  "Nessuna priorità da cambiare. Senza un perché suo, nessun piano regge: prima di parlare di attività, fallo raccontare (cosa vorrebbe, cosa gli manca). Se non emerge nulla, non forzare.",
  "Ritagli quotidiani, ma poche ore in tutto. Il ritmo è quello giusto — è il monte ore a essere sottile. Prima del piano metti in chiaro quanto serve davvero: circa un'ora al giorno vera, non cinque minuti fra una cosa e l'altra. Se dichiara zero, non è il momento suo.",
  "Cerca sicurezza e risultati certi nel breve. È l'aspettativa che rompe al terzo mese. Metti in chiaro i numeri veri dei primi mesi prima del piano: se quello che cerca è una certezza immediata, è più onesto dirglielo che venderglielo.",
  "Il no lo prende sul personale. Va preparato: il no è statistica, non giudizio. Da seguire da vicino nelle prime settimane, o non parte.",
  "Vuole fare a modo suo. Qui il valore sono la squadra e il metodo: chi va per conto proprio brucia la lista e si ferma. Verifica quanto è disposto a farsi affiancare, prima di aprire il piano.",
  "Chiuso o riservato sul contatto con le persone. Non è squalificante di per sé — si impara — ma serve accertarsi che sia disposto a imparare, non solo a evitare.",
  "Le opinioni intorno a lui lo condizionano. Chiarisci presto la posizione di partner e famiglia: se una persona vicina lo frena, si ferma dopo poche settimane.",
  "Oggi metterebbe meno di quanto serve per partire. Non è un giudizio sulla persona, è il momento — e spesso è una cifra detta al buio, senza sapere cosa riceve in cambio. Affrontalo prima del piano: se il resto regge, spiegagli com'è fatta la partenza; se la cifra resta un problema, fallo partire da cliente e riparlane più avanti."
];
const MASSIMO_TARGET = DOMANDE.reduce((n, q) => n + (q.senzaPunti ? 0 : 4), 0);
const ALFABETO_T = "ACDEFGHJKLMNPQRTUVWXY2346789";   // niente caratteri che si confondono
const DURATE_T = [["3", "3 giorni"], ["7", "1 settimana"], ["14", "2 settimane"], ["30", "1 mese"], ["", "Senza scadenza"]];

function valutaTarget(a){
  let tot = 0;
  const ko = [], zeri = [], riserve = [];
  a.forEach((k, qi) => {
    const o = DOMANDE[qi].o[k];
    if(o.ko) ko.push(o.ko);
    if(DOMANDE[qi].senzaPunti){ if(o.ko) zeri.push(qi); return; }
    tot += o.p;
    if(o.p === 0) zeri.push(qi); else if(o.p === 2) riserve.push(qi);
  });
  /* il punteggio dà la fascia, ma un "no" secco la abbassa; una condizione di base che manca mette fuori target */
  let livello = tot >= 23 ? 3 : tot >= 16 ? 2 : tot >= 10 ? 1 : 0;
  if(zeri.length >= 3) livello = 0; else if(zeri.length === 2) livello = Math.min(livello, 1); else if(zeri.length === 1) livello = Math.min(livello, 2);
  let band, titolo, breve, azione;
  if(ko.length){
    band = "no"; titolo = breve = "Fuori target";
    azione = `Non dare il piano. Manca una condizione di base (${ko.join(", ")}): un piano qui non convince, e se convince porta dentro una persona che si ferma in poche settimane. Chiudi con onestà — «guarda, per come me l'hai raccontata questa cosa non fa per te» — e, se i prodotti gli possono servire, proponigli di restare come cliente. Il rapporto resta intatto, e fra un anno la situazione può essere diversa.`;
  } else if(livello === 3){
    band = "go"; titolo = "In target — dagli il piano"; breve = "In target";
    azione = "Fissa l'incontro entro pochi giorni, mentre l'interesse è caldo. Parti dal suo motivo, poi il metodo, poi i numeri. Non gonfiare niente: con questo profilo l'onestà è il tuo argomento migliore.";
  } else if(livello === 2){
    band = "go"; titolo = "In target, con riserve — dagli il piano, ma prima chiarisci"; breve = "In target, con riserve";
    azione = "Vale l'incontro. Prima di aprire il piano, però, affronta i punti qui sotto: se li lasci lì, tornano fuori dopo l'iscrizione, quando costano di più.";
  } else if(livello === 1){
    band = "care"; titolo = "Da coltivare — piano non ancora"; breve = "Da coltivare";
    azione = "Troppe cose in sospeso per un piano che regga. Non chiudere: fallo provare come cliente, mandagli qualcosa da ascoltare, risentitevi fra qualche settimana. Le persone cambiano quando cambia la loro situazione, non quando insisti.";
  } else {
    band = "no"; titolo = breve = "Fuori target";
    azione = "Non dare il piano. Il quadro complessivo dice che questa attività non è cosa sua: più rifiuti secchi su punti che non si aggirano. Dillo chiaramente — è la cosa che ti farà rispettare — e proponigli il ruolo di cliente se i prodotti gli interessano.";
  }
  return { tot, band, titolo, breve, azione, zeri, riserve };
}
/* Il codice delle risposte: CL21-<8 cifre 1..3>-<controllo>-<id invito> (lo stesso della mini app) */
function controlloT(cifre){ let s = 0; for(let k = 0; k < cifre.length; k++) s += (cifre.charCodeAt(k) - 48) * (k + 1); return String(s % 9 + 1); }
function codificaT(risposte, id){ const d = risposte.map(x => x + 1).join(""); return `CL21-${d}-${controlloT(d)}${id ? "-" + id : ""}`; }
function decodificaT(txt){
  const m = String(txt || "").toUpperCase().match(/CL21-([1-3]{8})-([1-9])(?:-([A-Z0-9]{4,8}))?/);
  if(!m || controlloT(m[1]) !== m[2]) return null;
  return { risposte:m[1].split("").map(c => Number(c) - 1), id:m[3] || null };
}
function compattaT(iso){ return String(iso || "").slice(0, 10).replace(/-/g, ""); }
function firmaT(id, aaaammgg){
  const s = String(id) + "|" + String(aaaammgg); let n = 7;
  for(let k = 0; k < s.length; k++) n = (n * 31 + s.charCodeAt(k)) % 99991;
  return ALFABETO_T.charAt(n % 28) + ALFABETO_T.charAt(Math.floor(n / 28) % 28);
}
function nuovoIdT(){ let s = ""; for(let k = 0; k < 6; k++) s += ALFABETO_T.charAt(Math.floor(Math.random() * ALFABETO_T.length)); return s; }
/* Il numero WhatsApp per wa.me: solo cifre, con il prefisso (un cellulare italiano scritto senza prende il 39) */
function numeroWa(v){
  let n = String(v || "").replace(/[^\d+]/g, "").replace(/^\+/, "").replace(/^00/, "");
  if(/^3\d{8,9}$/.test(n)) n = "39" + n;
  return /^\d{8,15}$/.test(n) ? n : "";
}
function linkTarget(inv){
  const p = ["c=" + encodeURIComponent(inv.nome), "s=" + encodeURIComponent(nomeSaluto(st.profilo.nome)), "i=" + inv.id];
  /* il mio numero: la risposta del contatto si apre direttamente nella mia chat */
  const tel = numeroWa(leggiLocale(CHIAVE_WA));
  if(tel) p.push("t=" + tel);
  if(inv.scade){ const e = compattaT(inv.scade); p.push("e=" + e, "k=" + firmaT(inv.id, e)); }
  return base() + "#t&" + p.join("&");
}
function messaggioTarget(inv, link = linkTarget(inv)){
  return `Ciao ${inv.nome.split(" ")[0]}, come ci siamo detti.\n\n`
    + "Prima di vederci, ti mando otto domande: tre minuti. Servono a capire se quello che cerchi e quello che questa attività può darti coincidono.\n\n"
    + "Non c'è una risposta giusta e non devi dimostrare di essere adatto: rispondi di istinto. Se viene fuori che non fa per te lo vediamo subito e ci siamo risparmiati del tempo tutti e due.\n\n"
    + (link ? link + "\n\n" : "") + "Alla fine ti compare un pulsante che mi rimanda le risposte. A dopo,\n" + nomeSaluto(st.profilo.nome);
}
/* Telegram: il link va a parte (lo mette in cima al messaggio), il testo senza il link */
function telegram(link, testo){ return `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(testo)}`; }
function statoInvito(inv){
  if(inv.risposte){ const v = valutaTarget(inv.risposte); return { cl:v.band === "go" ? "v" : v.band === "care" ? "g" : "r", txt:`${v.breve} · ${v.tot}/${MASSIMO_TARGET}`, v }; }
  if(inv.bloccato) return { cl:"r", txt:"link bloccato" };
  if(inv.scade && inv.scade < oggi()) return { cl:"r", txt:"scaduto" };
  return { cl:"", txt:"in attesa" };
}

/* ---- Il contatto: la pagina delle otto domande (senza accesso, niente dati nel database) ---- */
function leggiLinkTarget(h){
  const q = new URLSearchParams(h.replace(/^#?t&/, ""));
  return { nome:(q.get("c") || "").slice(0, 80), sponsor:(q.get("s") || "").slice(0, 80), id:(q.get("i") || "").toUpperCase(), tel:numeroWa(q.get("t")),
           scade:q.get("e") || "", firma:q.get("k") || "", passo:"intro", i:0, ans:[], libero:"" };
}
function avviaContatto(h){
  const c = leggiLinkTarget(h);
  st.ct = c; st.fase = "contatto";
  if(!/^[A-Z0-9]{4,8}$/.test(c.id)) c.passo = "chiuso", c.motivo = "manomesso";
  else if(c.scade && (!/^\d{8}$/.test(c.scade) || c.firma !== firmaT(c.id, c.scade))) c.passo = "chiuso", c.motivo = "manomesso";
  else if(c.scade && compattaT(oggi()) > c.scade) c.passo = "chiuso", c.motivo = "scaduto";
  render();
  /* il link è ancora aperto? (bloccato dal partner, già usato, scaduto) — non ferma chi ha già cominciato */
  if(api && c.passo === "intro") api.invitoTargetAperto(c.id).then(r => {
    if(r && r !== "ok" && st.ct.passo === "intro"){ st.ct.passo = "chiuso"; st.ct.motivo = r; render(); }
  }).catch(() => {});
}
function messaggioContatto(){
  const c = st.ct, codice = codificaT(c.ans, c.id);
  return [`Ciao${c.sponsor ? " " + c.sponsor : ""}, ho risposto alle otto domande.`, "", c.nome, ""]
    .concat(c.ans.map((k, qi) => `${qi + 1}. ${DOMANDE[qi].tema}: ${DOMANDE[qi].o[k].t}`))
    .concat(c.libero.trim() ? ["", "Nota: " + c.libero.trim()] : [])
    .concat(["", "Apri le risposte: " + base() + "#r=" + codice]).join("\n");
}
function vContatto(){
  const c = st.ct;
  if(c.passo === "chiuso"){
    const t = { scaduto:["Questo link è scaduto", "Le domande non sono più aperte."], usato:["Hai già risposto", "Le tue risposte sono già arrivate. Grazie!"],
      bloccato:["Questo link è stato chiuso", "Le domande non sono più aperte."], sconosciuto:["Link non trovato", "Il link non è valido."],
      manomesso:["Link non valido", "Il link sembra modificato o incompleto."] }[c.motivo] || ["Link non valido", ""];
    return `<div class="centro"><h1>${t[0]}</h1><p class="muted">${t[1]}</p>
      <p class="muted">${c.motivo === "usato" ? (c.sponsor ? `Se qualcosa non ti torna, scrivi a ${esc(c.sponsor)}.` : "")
        : `Se vuoi rispondere, chiedi a ${c.sponsor ? esc(c.sponsor) : "chi te l'ha mandato"} di rimandartelo.`}</p></div>`;
  }
  if(c.passo === "intro") return `<div class="contatto">
    <p class="eyebrow">Otto domande · circa 3 minuti</p>
    <h1>${c.nome ? `Ciao ${esc(c.nome.split(" ")[0])}` : "Prima di parlarne davvero"}</h1>
    ${c.sponsor ? `<p class="muted">Te le manda ${esc(c.sponsor)}.</p>` : ""}
    <div class="card">
      <p>Queste otto domande non servono a valutarti: servono a capire se c'è un incastro reale fra quello che cerchi e quello che questa attività può offrirti.</p>
      <p>Per questo non cercare la risposta giusta, e non cercare di compiacere nessuno — più sei diretto, più è facile capirlo.</p>
      <p>Se emerge che non fa al caso tuo lo capiamo subito e ci siamo risparmiati del tempo entrambi. Se invece l'incastro c'è, abbiamo una base concreta da cui partire.</p>
      <button class="btn primary wide" data-act="ct-via">Comincia</button>
      <p class="nota">Le risposte restano su questo telefono finché non le invii tu.</p>
    </div></div>`;
  if(c.passo === "quiz"){
    const q = DOMANDE[c.i];
    return `<div class="contatto">
      <div class="avanzamento" aria-hidden="true"><i style="width:${Math.round(c.i / DOMANDE.length * 100)}%"></i></div>
      <div class="card">
        <p class="eyebrow">Domanda ${c.i + 1} di ${DOMANDE.length}</p>
        <h2>${esc(q.t)}</h2>
        <div class="risposte-ct">${q.o.map((o, k) => `<button class="btn wide${c.ans[c.i] === k ? " on" : ""}" data-act="ct-risposta" data-k="${k}">${esc(o.t)}</button>`).join("")}</div>
        ${c.i > 0 ? `<button class="btn ghost" style="margin-top:12px" data-act="ct-indietro">Indietro</button>` : ""}
      </div></div>`;
  }
  const codice = codificaT(c.ans, c.id);
  return `<div class="contatto">
    <p class="eyebrow">Fatto</p>
    <h1>${c.nome ? `Grazie, ${esc(c.nome.split(" ")[0])}.` : "Grazie."}</h1>
    <div class="card">
      <p class="muted">Le tue risposte sono pronte. Mandamele e ci sentiamo: se ha senso vederci, ti spiego come funziona nel dettaglio; se secondo me non è cosa tua, te lo dico con la stessa sincerità con cui hai risposto.</p>
      <label class="field"><span>C'è qualcosa che vorresti cambiare nella tua situazione, o una domanda che ti porti dietro? <i>(facoltativo)</i></span>
        <textarea id="ct-libero" rows="3" maxlength="600" placeholder="Due righe, se ti va">${esc(c.libero)}</textarea></label>
      <div class="row" style="gap:8px;margin-top:12px">
        <button class="btn wa grow" data-act="ct-invia">Invia su WhatsApp</button>
        <button class="btn tg grow" data-act="ct-invia-tg">Invia su Telegram</button></div>
      <button class="btn ghost wide" style="margin-top:8px" data-act="ct-copia">Copia le risposte</button>
      <p class="nota">${c.tel ? `Su WhatsApp il messaggio si apre nella chat di ${c.sponsor ? esc(c.sponsor) : "chi ti ha mandato il link"}: basta inviarlo.`
        : `Su WhatsApp scegli la chat di ${c.sponsor ? esc(c.sponsor) : "chi ti ha mandato il link"}.`} Su Telegram scegli la sua chat. Codice: <b>${codice}</b></p>
    </div>
    <div class="card">
      <h2>Una cosa sola, prima di lasciarti</h2>
      <p class="muted">Questa è un'attività: non è un premio, non è un passatempo e soprattutto non è qualcosa che funziona da sola. I soldi non li regala nessuno, né qui né in qualsiasi altro lavoro.</p>
      <p class="muted">Quello che cambia è una cosa sola: qui hai la possibilità di costruire un risultato tuo. Ma per farlo servono tempo, costanza e responsabilità.</p>
      <p class="muted">Non devi fare tutto subito, non devi essere perfetto e non devi avere tutto sotto controllo. Devi solo decidere di esserci e fare la tua parte, anche un piccolo passo alla volta. Perché alla fine non conta quanto sei motivato il primo giorno: conta quello che fai giorno per giorno, con costanza.</p>
    </div></div>`;
}

/* ---- Il partner: Persone → Target ---- */
async function caricaInviti(){ try{ st.inviti = await api.invitiTarget() || []; }catch(e){ st.inviti = st.inviti || []; } }
function vSezioniPersone(){
  return `<div class="row scelte-rapide sezioni-persone" style="gap:6px">
    <button class="btn small${st.sezPersone === "lista" ? " on" : ""}" data-act="sez-persone" data-sez="lista" aria-pressed="${st.sezPersone === "lista"}">Lista</button>
    <button class="btn small${st.sezPersone === "clienti" ? " on" : ""}" data-act="sez-persone" data-sez="clienti" aria-pressed="${st.sezPersone === "clienti"}">Clienti</button>
    <button class="btn small${st.sezPersone === "target" ? " on" : ""}" data-act="sez-persone" data-sez="target" aria-pressed="${st.sezPersone === "target"}">Target</button></div>`;
}
function vTarget(){
  if(st.invitoId) return vInvito();
  const tutti = st.inviti.slice().sort((a, b) => (a.risposto_il || a.creato_il) < (b.risposto_il || b.creato_il) ? 1 : -1);
  const l = tutti.filter(x => !!x.archiviato === !!st.archiviatiT), archiviati = tutti.filter(x => x.archiviato).length;
  return `<div class="card">
    <div class="spread"><span class="eyebrow">Target</span>
      <span class="row" style="gap:6px"><button class="btn small" data-act="target-leggi">Leggi una risposta</button>
      <button class="btn small primary" data-act="target-nuovo">+ Nuovo invito</button></span></div>
    <p class="small" style="margin:6px 0 0">Le otto domande per chi non conosci: prima di parlargli dell'attività, vedi se è in linea.</p>
    ${l.length ? `<ul class="persone">${l.map(x => { const s = statoInvito(x);
      return `<li><button class="persona" data-act="apri-invito" data-id="${esc(x.id)}">
        <span class="grow"><b>${esc(x.nome)}</b><br><span class="small">${x.risposte ? "ha risposto il " + dataIt(String(x.risposto_il).slice(0, 10)) : "invito del " + dataIt(String(x.creato_il).slice(0, 10))}${x.persona_id && st.persone.some(p => p.id === x.persona_id) ? " · in lista" : ""}</span></span>
        <span class="pill ${s.cl}">${esc(s.txt)}</span></button></li>`; }).join("")}</ul>`
      : `<p class="muted" style="margin:10px 0 0">${st.archiviatiT ? "Nessun invito archiviato." : "Ancora nessun invito."}</p>`}
    ${archiviati || st.archiviatiT ? `<button class="btn link small" data-act="target-archiviati" style="min-height:0;padding:0;margin-top:8px">${st.archiviatiT ? "‹ Gli inviti in corso" : `Archiviati · ${archiviati}`}</button>` : ""}
    <p class="nota">Gli inviti e le risposte li vedi solo tu.</p>
  </div>`;
}
function vInvito(){
  const x = st.inviti.find(y => y.id === st.invitoId);
  if(!x) return `<button class="btn link" data-act="torna-target" style="padding:0">‹ Target</button><p class="muted">Invito non trovato.</p>`;
  const s = statoInvito(x);
  const indietro = `<button class="btn link" data-act="torna-target" style="padding:0">‹ Target</button>`;
  if(!x.risposte) return `${indietro}
  <div class="card">
    <div class="spread"><span class="con-aiuto"><h2>${esc(x.nome)}</h2>${aiutoBtn("target-attesa")}</span><span class="pill ${s.cl}">${esc(s.txt)}</span></div>
    ${aiutoTesto("target-attesa", `Hai mandato l'invito: ora aspetti le risposte. Quando risponde ti arriva un messaggio con il link «Apri le
      risposte»: aprilo da qui, oppure usa «Leggi una risposta».`)}
    <p class="small" style="margin:4px 0 0">Invito del ${dataIt(String(x.creato_il).slice(0, 10))} · ${x.scade ? `il link vale fino al ${dataIt(x.scade)}` : "il link non scade"}</p>
    <div class="row" style="gap:8px;margin-top:12px">
      <a class="btn wa grow" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(messaggioTarget(x))}">WhatsApp</a>
      <a class="btn tg grow" target="_blank" rel="noopener" href="${esc(telegram(linkTarget(x), messaggioTarget(x, "")))}">Telegram</a>
      <button class="btn grow" data-act="target-copia">Copia</button></div>
  </div>
  <div class="row" style="gap:6px;justify-content:center">
    <button class="btn small ghost" data-act="target-blocca">${x.bloccato ? "Riapri il link" : "Blocca il link"}</button>
    <button class="btn small ghost" data-act="target-elimina">Elimina</button></div>`;
  const v = s.v, a = x.risposte, fuori = v.band === "no";
  return `${indietro}
  <div class="card">
    <div class="spread"><h2>${esc(x.nome)}</h2><span class="pill ${s.cl}">${esc(v.breve)}</span></div>
    <p class="small" style="margin:2px 0 0">Ha risposto il ${dataIt(String(x.risposto_il).slice(0, 10))}</p>
    <div class="esito-t ${v.band}"><b>${esc(v.titolo)}</b>
      <span class="num">${v.tot}<span class="small"> su ${MASSIMO_TARGET} punti</span></span>
      <div class="barra-t"><i style="width:${Math.round(v.tot / MASSIMO_TARGET * 100)}%"></i></div></div>
    <p class="small" style="margin:10px 0 0"><b>Cosa cerca:</b> ${esc(DOMANDE[0].o[a[0]].s)}</p>
    <p class="small" style="margin:4px 0 0"><b>Cosa lo trattiene:</b> ${esc(v.zeri.length ? v.zeri.map(qi => DOMANDE[qi].tema).join(" · ")
      : v.riserve.length ? "nessun no secco; riserve su " + v.riserve.map(qi => DOMANDE[qi].tema).join(" · ") : "niente di evidente dalle risposte")}</p>
    ${x.persona_id && st.persone.some(p => p.id === x.persona_id) ? `<button class="btn wide" style="margin-top:12px" data-act="apri-persona" data-id="${esc(x.persona_id)}">Apri nella lista</button>`
      : `<button class="btn primary wide" style="margin-top:12px" data-act="target-in-lista">Metti in lista</button>`}
  </div>
  <div class="card">
    <span class="con-aiuto"><span class="eyebrow">Le risposte</span>${aiutoBtn("target-punti")}</span>
    ${aiutoTesto("target-punti", `Ogni risposta vale da 0 a 4 punti: 0 è un no secco, 2 un sì con riserva, 4 un sì pieno. La prima domanda serve
      a conoscere la persona e non dà punti.`)}
    <ul class="risposte-t">${a.map((k, qi) => { const o = DOMANDE[qi].o[k], senza = DOMANDE[qi].senzaPunti;
      return `<li><span class="grow"><b>${esc(DOMANDE[qi].tema)}</b><br><span class="small">${esc(o.t)}</span></span>
        <span class="num${!senza && o.p === 0 ? " zero" : ""}">${senza ? "–" : o.p}</span></li>`; }).join("")}</ul>
  </div>
  <details class="card metodo"><summary><span class="eyebrow">Il metodo</span></summary>
    <p class="small">${esc(v.azione)}</p>
    <h3>${fuori ? "Cosa manca" : "Cosa affrontare prima del piano"}</h3>
    ${v.zeri.length ? `<ul class="small">${v.zeri.map(qi => `<li><b>${esc(DOMANDE[qi].tema)}.</b> ${esc(fuori ? (SCOPERTI[qi].match(/^[^.]+\./) || [SCOPERTI[qi]])[0] : SCOPERTI[qi])}</li>`).join("")}</ul>`
      : `<p class="small">Nessun no secco. ${v.riserve.length ? "Le riserve si sciolgono parlando, non sono ostacoli." : "Profilo pulito: vai di piano, e non riempirlo di entusiasmo — a questa persona serve sostanza."}</p>`}
    ${fuori ? "" : `<h3>Promemoria per l'incontro</h3>
    <p class="small"><b>Cosa si fa davvero.</b> Si usano i prodotti (il consumo personale è la base). Si costruisce una base di clienti che riordinano da soli sull'e-commerce, senza magazzino. Si parla con le persone, circa un'ora al giorno presa dai ritagli. Si segue il metodo e la formazione (app CumLaude21, i tre incontri iniziali con lo sponsor, gli audio). Si aiutano gli altri a fare le stesse cose: il bonus differenziale premia chi fa crescere i suoi.</p>
    <p class="small"><b>Cosa si può ottenere, con che tempi.</b> Primi mesi: margine del 20% lordo (circa 16% netto) sulla vendita diretta. Il mattone base: 10 clienti da circa 50 € al mese fanno 500 € di fatturato ricorrente. Il bonus sale col volume del gruppo, dal 3% (200 VP) al 21% (10.000 VP). Quando un gruppo raggiunge il 21% scatta un 6% fisso sul suo fatturato. L'attività si può trasmettere agli eredi.</p>
    <p class="nota">Cifre indicative, di riferimento per te: non sono una promessa di guadagno e non vanno presentate come tale.</p>`}
    <h3>Cosa dire se l'esito è no</h3>
    <p class="small">«Ti ringrazio di aver risposto con sincerità. Da quello che mi hai detto, secondo me questa attività adesso non fa per te: chiede tempo ogni giorno e mesi di costanza prima di dare qualcosa di serio, e non voglio venderti un'illusione. Se invece i prodotti ti incuriosiscono, quelli te li faccio provare volentieri.»</p>
  </details>
  <div class="row" style="gap:6px;justify-content:center">
    <button class="btn small ghost" data-act="target-archivia">${x.archiviato ? "Riporta tra gli inviti" : "Archivia"}</button>
    <button class="btn small ghost" data-act="target-elimina">Elimina</button></div>`;
}

function vSheetTarget(s){
  const annulla = `<button type="button" class="btn ghost grow" data-act="chiudi">Annulla</button>`;
  if(s === "target-nuovo"){ const pl = st.targetPersona && st.persone.find(p => p.id === st.targetPersona);
    return `<h2>${pl ? `Le 8 domande a ${esc(nomeSaluto(pl.nome))}` : "Nuovo invito Target"}</h2>
    <p class="small">${pl ? "Le risposte arriveranno nella sua scheda della lista." : "Per chi non conosci bene: gli mandi le otto domande su WhatsApp e ti rimanda le risposte."}</p>
    <form data-form="target-nuovo" novalidate>
      <label class="field"><span>Nome e cognome del contatto</span><input name="nome" maxlength="80" required autocomplete="off" value="${esc(pl ? pl.nome : "")}"></label>
      <label class="field"><span>Il tuo numero WhatsApp <i>(per ricevere le risposte direttamente nella tua chat)</i></span>
        <input name="whatsapp" type="tel" inputmode="tel" maxlength="20" placeholder="es. 333 1234567" value="${esc(leggiLocale(CHIAVE_WA) || "")}"></label>
      <p class="nota" style="margin-top:4px">Resta solo su questo telefono e va nel link che mandi al contatto. Senza numero, il contatto sceglie la chat da solo.</p>
      <fieldset class="field"><legend>Il link vale</legend>
        <div class="opzioni">${DURATE_T.map(([v, t]) => `<label class="chip"><input type="radio" name="durata" value="${v}"${v === "14" ? " checked" : ""}><span>${t}</span></label>`).join("")}</div></fieldset>
      <div class="row" style="margin-top:16px">${annulla}<button class="btn primary grow">Crea l'invito</button></div>
    </form>`; }
  if(s === "target-leggi") return `<h2>Leggi una risposta</h2>
    <p class="small">Su WhatsApp tieni premuto sul messaggio del contatto, «Copia», e incollalo qui: il codice lo trovo io.</p>
    <form data-form="target-leggi" novalidate>
      <textarea name="testo" rows="4" aria-label="Il messaggio del contatto"></textarea>
      <div class="row" style="margin-top:16px">${annulla}<button class="btn primary grow">Leggi</button></div>
    </form>`;
  return "";
}

/* Le risposte arrivate (dal link "Apri le risposte" o incollate): si attaccano all'invito */
async function applicaRispostaTarget(testo){
  const d = decodificaT(testo);
  if(!d) return "Non trovo il codice delle risposte (CL21-…) in questo testo.";
  const x = d.id && st.inviti.find(y => y.id === d.id);
  if(!x) return "Questa risposta non corrisponde a nessuno dei tuoi inviti (forse è di un invito fatto con la vecchia app Target).";
  if(!x.risposte) await api.aggiornaInvito(x.id, { risposte:d.risposte, versione:VERSIONE_DOMANDE });
  await caricaInviti();
  st.vista = "persone"; st.sezPersone = "target"; st.invitoId = x.id; st.personaId = null;
  return "";
}
async function rispostaInAttesa(){
  const r = leggiLocale(CHIAVE_RISPOSTA_T);
  if(!r) return;
  salvaLocale(CHIAVE_RISPOSTA_T, null);
  try{ const err = await applicaRispostaTarget(r); if(err) toast(err); else { render(); window.scrollTo(0, 0); } }catch(e){ toast(messaggio(e)); }
}

Object.assign(AZIONI, {
  "ct-via"(){ st.ct.passo = "quiz"; st.ct.i = 0; render(); window.scrollTo(0, 0); },
  "ct-risposta"(el){
    const c = st.ct; c.ans[c.i] = Number(el.dataset.k);
    if(c.i < DOMANDE.length - 1) c.i++; else { c.ans = c.ans.slice(0, DOMANDE.length); c.passo = "fine"; }
    render(); window.scrollTo(0, 0);
  },
  "ct-indietro"(){ if(st.ct.i > 0){ st.ct.i--; render(); } },
  "ct-invia"(){ window.open(`https://wa.me/${st.ct.tel || ""}?text=` + encodeURIComponent(messaggioContatto()), "_blank", "noopener"); },
  "ct-invia-tg"(){ const m = messaggioContatto(), i = m.lastIndexOf("\n\nApri le risposte: ");
    window.open(telegram(base() + "#r=" + codificaT(st.ct.ans, st.ct.id), m.slice(0, i) + "\n\nApri le risposte dal link qui sopra."), "_blank", "noopener"); },
  async "ct-copia"(){ try{ await navigator.clipboard.writeText(messaggioContatto()); toast("Copiato: incollalo nella chat"); }catch(e){ toast("Non riesco a copiare: usa Invia su WhatsApp"); } },
  "sez-persone"(el){ st.sezPersone = el.dataset.sez; st.personaId = null; st.invitoId = null; render(); },
  "apri-invito"(el){ st.vista = "persone"; st.sezPersone = "target"; st.invitoId = el.dataset.id; render(); window.scrollTo(0, 0); },
  "torna-target"(){ st.invitoId = null; render(); window.scrollTo(0, 0); },
  "target-archiviati"(){ st.archiviatiT = !st.archiviatiT; render(); },
  "target-nuovo"(){ st.errore = ""; st.targetPersona = null; st.sheet = "target-nuovo"; render(); },
  /* dalla scheda di una persona della lista: l'invito nasce già collegato a lei */
  "target-da-persona"(){ st.errore = ""; st.targetPersona = st.personaId; st.sheet = "target-nuovo"; render(); },
  "target-leggi"(){ st.errore = ""; st.sheet = "target-leggi"; render(); },
  async "target-copia"(){
    const x = st.inviti.find(y => y.id === st.invitoId);
    try{ await navigator.clipboard.writeText(messaggioTarget(x)); toast("Messaggio copiato"); }catch(e){ toast(messaggio(e)); }
  },
  async "target-blocca"(){
    const x = st.inviti.find(y => y.id === st.invitoId);
    try{ await api.aggiornaInvito(x.id, { bloccato:!x.bloccato }); await caricaInviti(); render(); toast(x.bloccato ? "Link riaperto" : "Link bloccato: al contatto non si apre più"); }
    catch(e){ toast(messaggio(e)); }
  },
  async "target-archivia"(){
    const x = st.inviti.find(y => y.id === st.invitoId);
    try{ await api.aggiornaInvito(x.id, { archiviato:!x.archiviato }); await caricaInviti(); st.invitoId = null; render(); toast(x.archiviato ? "Di nuovo tra gli inviti" : "Archiviato"); }
    catch(e){ toast(messaggio(e)); }
  },
  async "target-elimina"(){
    const x = st.inviti.find(y => y.id === st.invitoId);
    if(!x || !confirm(`Eliminare l'invito di ${x.nome} e le sue risposte?`)) return;
    try{ await api.cancellaInvito(x.id); await caricaInviti(); st.invitoId = null; render(); toast("Invito eliminato"); }catch(e){ toast(messaggio(e)); }
  },
  async "target-in-lista"(){
    const x = st.inviti.find(y => y.id === st.invitoId);
    if(!x) return;
    try{
      const id = uuid(), v = valutaTarget(x.risposte);
      await api.nuovePersone([{ id, nome:x.nome, invito_target_id:x.id, origine:"Target" }]);
      /* le otto domande sono già un contatto: la persona entra "Contattato" (senza contare di nuovo l'attività) */
      await api.nuoviPassi([{ id:uuid(), persona_id:id, tipo:"contatto", data:String(x.risposto_il || oggi()).slice(0, 10), importato:true,
        come:"Target", reazione:v.breve.slice(0, 80) }]);
      await api.aggiornaInvito(x.id, { persona_id:id });
      await caricaInviti();
      st.sezPersone = "lista"; st.invitoId = null; st.personaId = id;
      await dopoPersone(`${x.nome} nella tua lista`);
    }catch(e){ toast(messaggio(e)); }
  }
});

Object.assign(MODULI, {
  async "target-nuovo"(f){
    const nome = f.nome.value.trim();
    if(!nome){ mostraErroreForm(f, "Scrivi il nome del contatto."); return; }
    const wa = f.whatsapp.value.trim();
    if(wa && !numeroWa(wa)){ mostraErroreForm(f, "Il numero WhatsApp non sembra giusto: scrivilo con il prefisso, per esempio +39 333 1234567."); return; }
    salvaLocale(CHIAVE_WA, wa ? numeroWa(wa) : null);
    const durata = (f.querySelector("input[name=durata]:checked") || {}).value || "";
    const scade = durata ? piuGiorni(oggi(), Number(durata)) : null;
    try{
      let id = null;
      for(let t = 0; t < 4 && !id; t++){
        const prova = nuovoIdT();
        try{ await api.nuovoInvito({ id:prova, nome, scade }); id = prova; }
        catch(e){ if(!/duplicate|unique|23505/i.test(e.message || e.code || "")) throw e; }
      }
      const pl = st.targetPersona && st.persone.find(p => p.id === st.targetPersona);
      if(pl){
        await api.aggiornaInvito(id, { persona_id:pl.id });
        await api.modificaPersona(pl.id, { invito_target_id:id, nascosta_io:false });
        /* mandare le otto domande è il primo contatto: chi era solo "In lista" diventa Contattato (e conta il contatto) */
        if(pl.fase === "lista" && !pl.esito)
          await api.nuoviPassi([{ id:uuid(), persona_id:pl.id, tipo:"contatto", data:oggi(), come:"Target", reazione:"Gli ho mandato le 8 domande" }]);
        await caricaPersone();
        aggiornaAttivita();
      }
      st.targetPersona = null;
      await caricaInviti();
      st.sheet = null; st.vista = "persone"; st.sezPersone = "target"; st.invitoId = id; render(); window.scrollTo(0, 0);
      toast("Invito pronto: mandalo su WhatsApp");
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async "target-leggi"(f){
    try{
      const err = await applicaRispostaTarget(f.testo.value);
      if(err){ mostraErroreForm(f, err); return; }
      st.sheet = null; render(); window.scrollTo(0, 0); toast("Risposte lette");
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  }
});

/* "Come arrivarci" aperto o chiuso: lo ricordo, perché la pagina si ridisegna */
document.addEventListener("toggle", e => { const d = e.target;
  if(d && d.classList && d.classList.contains("consigli")){ d.open ? st.consigliAperti.add(d.dataset.id) : st.consigliAperti.delete(d.dataset.id); if(d.open) misuraTabelle(); } }, true);
document.addEventListener("input", e => { if(e.target && e.target.id === "ct-libero" && st.ct) st.ct.libero = e.target.value; });

/* ---- 11d. Persone: i Clienti (dalla mini app "Clienti e Riordini") ----
   Un cliente è una persona della lista chiusa come "Cliente": una sola scheda per tutto il percorso.
   Si segna cosa ha preso e quando; l'app calcola quando finisce e chi è da sentire (riordino, "come ti sei trovato",
   compleanno). Gli ordini non contano nei VP del mese: quelli arrivano dal report Amway. Tutto visibile solo a me. */
const DURATA_BASE = 30, PREAVVISO = 7, FERMO_DOPO = 45, VERIFICA_DOPO = 8, FINESTRA_VERIFICA = 30, COMPLEANNO_PRIMA = 7;
const MESI_LUNGHI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const FILTRI_CLIENTI = [
  { id:"tutti", nome:"Tutti", ok:p => !p.non_compra },
  { id:"sentire", nome:"Da sentire", ok:p => !p.non_compra && ["ritardo", "ora", "fermo", "mai"].includes(statoCliente(p).key) },
  { id:"fermi", nome:"Fermi", ok:p => !p.non_compra && statoCliente(p).key === "fermo" },
  { id:"mai", nome:"Mai ordinato", ok:p => !p.non_compra && statoCliente(p).key === "mai" },
  { id:"persi", nome:"Non comprano più", ok:p => p.non_compra }];

async function caricaListino(){
  try{ st.listino = await api.listino() || []; salvaLocale(CHIAVE_LISTINO, JSON.stringify(st.listino)); }
  catch(e){ try{ st.listino = JSON.parse(leggiLocale(CHIAVE_LISTINO) || "[]"); }catch(x){ st.listino = []; } }
}
async function caricaClienti(){
  try{
    const [ordini, righe, durate] = await Promise.all([api.ordini(), api.righeOrdini(), api.durate()]);
    st.ordini = ordini || []; st.righe = righe || [];
    st.durate = new Map((durate || []).map(d => [d.codice, Number(d.giorni)]));
  }catch(e){ st.ordini = st.ordini || []; st.righe = st.righe || []; st.durate = st.durate || new Map(); }
}
function clientiTutti(){ return st.persone.filter(p => p.esito === "cliente"); }
function ordiniDi(pid){ return st.ordini.filter(o => o.persona_id === pid).sort((a, b) => a.data < b.data ? 1 : a.data > b.data ? -1 : a.creato_il < b.creato_il ? 1 : -1); }
function righeDi(oid){ return st.righe.filter(r => r.ordine_id === oid); }
function giorniDi(codice){ return st.durate.get(codice) || DURATA_BASE; }
function prodottoCatalogo(codice){ const r = st.listino.find(x => x.codice === codice);
  return r ? { codice:r.codice, nome:r.nome, formato:r.formato, prezzo:numOrNull(r.prezzo_cliente), prezzo_partner:numOrNull(r.prezzo_partner), vp:numOrNull(r.vp) } : null; }
function numOrNull(v){ return v == null || v === "" || isNaN(Number(v)) ? null : Number(v); }
/* i totali di un ordine: al cliente, Partner e VP (VP e prezzo Partner dal listino: informazione, i VP del mese restano quelli del report) */
function totaliRighe(righe){
  const t = { cliente:0, partner:0, vp:0, conPartner:false, conVp:false };
  for(const r of righe){ const q = Number(r.quantita) || 0;
    t.cliente += (numOrNull(r.prezzo) || 0) * q;
    if(numOrNull(r.prezzo_partner) != null){ t.partner += Number(r.prezzo_partner) * q; t.conPartner = true; }
    if(numOrNull(r.vp) != null){ t.vp += Number(r.vp) * q; t.conVp = true; } }
  return t;
}
function testoTotali(t){ return [`Cliente <b>${prezzo(t.cliente)}</b>`, t.conPartner ? `Partner <b>${prezzo(t.partner)}</b>` : "", t.conVp ? `<b>${num2(t.vp)}</b> VP` : ""].filter(Boolean).join(" · "); }
/* i prodotti che segue: per ognuno l'ultimo acquisto, e quando finisce (giorni × quantità) */
function scaffale(p){
  const ultimo = new Map();
  for(const o of ordiniDi(p.id).slice().reverse()) for(const r of righeDi(o.id)) ultimo.set(r.codice, { r, data:o.data });
  const lasciati = new Set(p.lasciati || []);
  return [...ultimo.values()].filter(x => !lasciati.has(x.r.codice)).map(({ r, data }) => {
    const finisce = piuGiorni(data, giorniDi(r.codice) * r.quantita);
    return { codice:r.codice, nome:r.nome, quantita:r.quantita, prezzo:r.prezzo, data, finisce, tra:giorniTra(oggi(), finisce) };
  }).sort((a, b) => a.finisce < b.finisce ? -1 : 1);
}
/* Senza prodotti segnati (ordini importati dal sito Amway): ogni quanto ordina. È la mediana degli intervalli tra
   un ordine e l'altro; con un ordine solo vale la durata di base. Il prossimo è atteso dopo l'ultimo + il ritmo. */
function ritmoDi(p){
  const date = [...new Set(ordiniDi(p.id).map(o => o.data))].sort();
  if(!date.length) return null;
  const salti = date.slice(1).map((d, i) => giorniTra(date[i], d)).filter(g => g > 0).sort((a, b) => a - b);
  const giorni = salti.length ? salti[Math.floor((salti.length - 1) / 2)] : DURATA_BASE;
  const finisce = piuGiorni(date[date.length - 1], giorni);
  return { giorni, stimato:!salti.length, finisce, tra:giorniTra(oggi(), finisce), nome:"il solito ordine", codice:"" };
}
/* lo stato in una parola: chi non compra più, chi non ha mai ordinato, chi è rimandato, fermo, in ritardo, sta finendo, a posto */
function statoCliente(p){
  if(p.non_compra) return { key:"perso", txt:"Non compra più", cl:"" };
  const o = ordiniDi(p.id);
  if(!o.length) return { key:"mai", txt:"Mai ordinato", cl:"g" };
  let s = scaffale(p);
  /* nessun prodotto segnato: vale il ritmo degli ordini */
  if(!s.length && !o.some(x => righeDi(x.id).length)) s = [ritmoDi(p)];
  if(!s.length) return { key:"senza", txt:"Nessun prodotto seguito", cl:"" };
  if(p.prossima_data && p.prossima_data > oggi()) return { key:"rinviato", txt:`Da risentire il ${dataIt(p.prossima_data)}`, cl:"", primo:s[0] };
  const ultima = s.reduce((m, x) => x.finisce > m ? x.finisce : m, s[0].finisce);
  if(giorniTra(ultima, oggi()) > FERMO_DOPO) return { key:"fermo", txt:"Fermo", cl:"r", primo:s[0] };
  if(s[0].tra < 0) return { key:"ritardo", txt:"Doveva riordinare", cl:"r", primo:s[0] };
  if(s[0].tra <= PREAVVISO) return { key:"ora", txt:"Sta finendo", cl:"g", primo:s[0] };
  return { key:"ok", txt:"A posto", cl:"v", primo:s[0] };
}
/* gli ordini fatti da me ancora da consegnare o da pagare: un'etichetta finché non si spunta */
function etichetteOrdini(p){
  const io = ordiniDi(p.id).filter(o => o.modo === "io");
  return [io.some(o => !o.consegnato) ? "Da consegnare" : "", io.some(o => !o.pagato) ? "Da pagare" : ""].filter(Boolean)
    .map(t => `<span class="pill g">${t}</span>`).join("");
}
function abitudine(p){ const n = ordiniDi(p.id).length; return n === 1 ? "Ha provato" : n > 1 ? "Ricompra" : ""; }
/* "come ti sei trovato": qualche giorno dopo un ordine con un prodotto mai preso prima, per 30 giorni */
function verificaDi(p){
  if(p.non_compra) return null;
  const visti = new Set();
  let trovata = null;
  for(const o of ordiniDi(p.id).slice().reverse()){
    const nuovi = righeDi(o.id).filter(r => !visti.has(r.codice));
    righeDi(o.id).forEach(r => visti.add(r.codice));
    if(!nuovi.length || o.verificato) continue;
    const quando = piuGiorni(o.data, VERIFICA_DOPO), tra = giorniTra(oggi(), quando);
    if(tra <= 0 && tra >= -FINESTRA_VERIFICA) trovata = { o, nuovi, giorni:giorniTra(o.data, oggi()) };
  }
  return trovata;
}
function compleannoDi(p){
  if(!p.compleanno || p.non_compra) return null;
  const [mm, gg] = p.compleanno.split("-").map(Number), anno = Number(oggi().slice(0, 4));
  let quando = `${anno}-${p.compleanno}`, festa = anno;
  if(quando < oggi()){ festa = anno + 1; quando = `${festa}-${p.compleanno}`; }
  return { quando, tra:giorniTra(oggi(), quando), anno:festa, testo:`${gg} ${MESI_LUNGHI[mm - 1]}`, fatto:Number(p.auguri_anno) === festa };
}
/* su Io: i clienti da sentire, con il perché */
/* i clienti da sentire oggi in Io (lista di oggi, binari, «Da fare oggi», riepilogo del mattino): senza chi ha già un
   appuntamento in un giorno che deve ancora venire, per esempio un rinvio o «Non ora» sul riordino (2 dicembre 2026) */
function clientiDaSentireOggi(){ return clientiDaSentire().filter(x => !(x.p.prossima_data > oggi() && inAgenda(x.p))); }
function clientiDaSentire(){
  const out = [];
  for(const p of clientiTutti()){
    if(p.non_compra || p.nascosta_io) continue;
    const s = statoCliente(p), v = verificaDi(p), c = compleannoDi(p);
    if(c && !c.fatto && c.tra <= COMPLEANNO_PRIMA) out.push({ p, ordine:c.tra, motivo:c.tra === 0 ? "Compleanno oggi" : `Compleanno il ${c.testo}` });
    else if(v) out.push({ p, ordine:1, motivo:`Come si è trovato con ${v.nuovi[0].nome}` });
    else if(s.key === "ritardo" || s.key === "ora") out.push({ p, ordine:s.primo.tra,
      motivo:s.primo.codice ? `${s.txt}: ${s.primo.nome}` : `${s.key === "ritardo" ? "Doveva riordinare" : "Riordino atteso"}: di solito ordina ogni ${s.primo.giorni} giorni` });
  }
  return out.sort((a, b) => a.ordine - b.ordine);
}
function vClienti(){
  if(st.personaId) return vCliente();
  const filtro = FILTRI_CLIENTI.find(x => x.id === st.filtroClienti) || FILTRI_CLIENTI[0];
  const cerchia = cerchiaScelta();
  const tutti = clientiTutti(), inC = p => !cerchia || inCerchia(p.id, cerchia.id), l = tutti.filter(filtro.ok).filter(inC).sort((a, b) => {
    const sa = statoCliente(a), sb = statoCliente(b);
    return (sa.primo ? sa.primo.finisce : "9999") < (sb.primo ? sb.primo.finisce : "9999") ? -1 : 1; });
  return `<div class="card">
    <div class="spread testa-sezione"><span class="con-aiuto"><span class="eyebrow">I miei clienti</span>${aiutoBtn("clienti")}</span>
      <span class="pulsanti">${btnAmway("Importa", "small")}
      <button class="btn small primary" data-act="cliente-nuovo">+ Cliente</button></span></div>
    ${aiutoTesto("clienti", `I tuoi clienti e i loro ordini: l'app ti avvisa quando un prodotto sta per finire o è ora di risentirli. Li vedi
      solo tu. Gli ordini scritti qui servono per i riordini e non cambiano i tuoi VP: i VP arrivano dalla mappa Amway. Un cliente
      senza ordini né passi da 24 mesi si cancella da solo (30 giorni prima lo trovi segnato).`)}
    ${tutti.length ? `<div class="row filtri scelte-rapide" style="gap:6px;margin-top:10px">${FILTRI_CLIENTI.map(x =>
      `<button class="btn small${x.id === filtro.id ? " on" : ""}" data-act="filtro-clienti" data-filtro="${x.id}" aria-pressed="${x.id === filtro.id}">${x.nome} · ${tutti.filter(x.ok).filter(inC).length}</button>`).join("")}</div>
    ${rigaCerchie(tutti)}
    ${cerchiaVuota(tutti) || (l.length ? `<ul class="persone">${l.map(p => { const s = statoCliente(p);
      return `<li class="con-cal"><button class="persona" data-act="apri-cliente" data-id="${esc(p.id)}">
        <span class="grow"><b>${esc(p.nome)}</b><br><span class="small">${inAgenda(p) ? `<span class="agenda-testo una-riga">${esc(rigaAgenda(p))}</span>` : s.primo && s.key !== "fermo" ? (s.primo.codice ? `${esc(s.primo.nome)} · finisce il ${dataIt(s.primo.finisce)}` : `prossimo ordine atteso il ${dataIt(s.primo.finisce)}`) : esc(abitudine(p) || "nessun ordine")}${scadenzaDi(p.id) !== null ? ` · <span class="scade">${testoScadenza(scadenzaDi(p.id))}</span>` : ""}</span></span>
        <span class="etichette">${etichetteOrdini(p)}<span class="pill ${s.cl}">${esc(s.txt)}</span></span></button>${btnAgenda(p)}</li>`; }).join("")}</ul>`
      : `<p class="muted" style="margin:10px 0 0">${filtro.id === "sentire" && !cerchia ? "Nessuno da sentire adesso." : "Nessun cliente qui."}</p>`)}`
    : `<p class="muted" style="margin:8px 0 0">Ancora nessun cliente. Entrano da qui con "+ Cliente", oppure dalla Lista quando chiudi una persona come Cliente.</p>`}
  </div>`;
}

function vCliente(){
  const p = st.persone.find(x => x.id === st.personaId);
  const indietro = tornaPersona("I miei clienti", "torna-clienti");
  if(!p) return `${indietro}<p class="muted">Cliente non trovato.</p>`;
  const s = statoCliente(p), sc = scaffale(p), ord = ordiniDi(p.id), v = verificaDi(p), c = compleannoDi(p);
  const tel = numeroWa(p.contatto);
  return `${indietro}
  ${vPerche(p.id)}
  <div class="card">
    <div class="spread"><h2><button class="nome-modifica" data-act="persona-modifica" aria-label="Modifica i dati di ${esc(p.nome)}">${esc(p.nome)} <span aria-hidden="true">✎</span></button></h2><span class="etichette">${etichetteOrdini(p)}<span class="pill ${s.cl}">${esc(s.txt)}</span></span></div>
    <p class="small dati-persona" style="margin:2px 0 0">${[p.contatto, p.social, nomeFonte(p.fonte), p.origine, abitudine(p), c ? `compleanno ${c.testo}` : "", p.codice_cliente ? `codice cliente ${p.codice_cliente}` : ""].filter(Boolean).map(esc).join(" · ")}</p>
    ${cerchiePersona(p, "clienti")}
    ${avvisoScadenza(p)}
    ${tel ? `<div class="row" style="gap:6px;margin-top:8px">
      <a class="btn small" href="tel:+${esc(tel)}">Chiama</a>
      <a class="btn small wa" target="_blank" rel="noopener" href="https://wa.me/${esc(tel)}">WhatsApp</a></div>` : ""}
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn primary grow" data-act="ordine-nuovo">+ Ordine</button>
      ${ord.length ? `<button class="btn grow" data-act="ordine-ripeti">Ripeti l'ultimo</button>` : ""}</div>
    ${inAgenda(p) ? `<div class="prossima" style="margin-top:12px"><span class="small">In agenda</span>
      ${testoAgendaScheda(p, `<button class="x" data-act="agenda-togli" data-id="${esc(p.id)}" aria-label="Togli dall'agenda">×</button>`)}
      <span class="row" style="gap:6px;margin-top:6px"><button class="btn small primary" data-act="agenda-fatto" data-id="${esc(p.id)}">Fatto</button>
        <button class="btn small" data-act="agenda" data-id="${esc(p.id)}">Cambia</button></span></div>` : ""}
    <div class="row wrap" style="gap:6px;margin-top:8px">
      ${inAgenda(p) ? "" : `<button class="btn small" data-act="agenda" data-id="${esc(p.id)}">Metti in agenda</button>`}
      <button class="btn small" data-act="messaggio-cliente">Scrivigli</button>
      <button class="btn small ghost" data-act="rimanda-cliente">Rimanda</button>
      <button class="btn small ghost" data-act="compleanno-cliente">${p.compleanno ? "Compleanno" : "+ Compleanno"}</button></div>
    ${p.note ? `<p class="small" style="margin:10px 0 0;white-space:pre-wrap">${esc(p.note)}</p>` : ""}
  </div>
  ${v ? `<div class="card avviso-cliente verifica-cliente"><b>Come si è trovato?</b>
    <p class="small" style="margin:4px 0 8px">Sono passati ${v.giorni} giorni da quando ha preso ${esc(v.nuovi.map(r => r.nome).join(" e "))}: è il momento di chiederglielo.</p>
    <div class="row" style="gap:6px"><button class="btn small" data-act="messaggio-cliente" data-tipo="checkin">Scrivigli</button>
      <button class="btn small ghost" data-act="verifica-fatta" data-id="${esc(v.o.id)}">Fatto, gliel'ho chiesto</button></div></div>` : ""}
  ${c && !c.fatto && c.tra <= COMPLEANNO_PRIMA ? `<div class="card avviso-cliente compleanno-cliente"><b>${c.tra === 0 ? "Oggi è il suo compleanno" : `Compleanno il ${c.testo}`}</b>
    <div class="row" style="gap:6px;margin-top:8px"><button class="btn small" data-act="messaggio-cliente" data-tipo="auguri">Auguri</button>
      <button class="btn small ghost" data-act="auguri-fatti">Fatti</button></div></div>` : ""}
  <div class="card cosa-usa">
    <span class="eyebrow">Cosa usa</span>
    ${sc.length ? `<ul class="oggi">${sc.map(x => `<li>
      <span class="grow"><b>${esc(x.nome)}</b>${x.quantita > 1 ? ` × ${x.quantita}` : ""}<br>
        <span class="small">${x.tra < 0 ? `finito ${-x.tra === 1 ? "ieri" : `${-x.tra} giorni fa`}` : x.tra === 0 ? "finisce oggi" : `finisce il ${dataIt(x.finisce)}`} · dura ${giorniDi(x.codice)} giorni
          <button class="btn link small" data-act="durata-prodotto" data-codice="${esc(x.codice)}" style="min-height:0;padding:0 2px">cambia</button></span></span>
      <button class="btn small" data-act="riordinato" data-codice="${esc(x.codice)}">Riordinato</button>
      <button class="x" data-act="lascia-prodotto" data-codice="${esc(x.codice)}" aria-label="Non lo prende più">×</button></li>`).join("")}</ul>`
      : ord.length && !ord.some(o => righeDi(o.id).length) ? (() => { const r = ritmoDi(p);
          return `<p class="small" style="margin:6px 0 0">${r.stimato ? "Un ordine solo: il prossimo lo aspetto dopo" : "Di solito ordina ogni"} <b>${r.giorni} giorni</b>:
            prossimo atteso il <b>${dataIt(r.finisce)}</b>.</p><p class="nota">Gli ordini dal sito Amway non hanno i prodotti: se li aggiungi, l'app ti dice anche cosa finisce.</p>`; })()
      : `<p class="muted" style="margin:6px 0 0">${ord.length ? "Nessun prodotto seguito." : "Ancora nessun ordine: segna il primo con + Ordine."}</p>`}
  </div>
  ${ord.length ? `<div class="card">
    <span class="eyebrow">Ordini</span>
    <ul class="oggi">${ord.map(o => { const rr = righeDi(o.id), tr = totaliRighe(rr);
      /* con i prodotti: i totali dalle righe (i VP dell'ordine importato restano quelli di Amway); senza: valore e VP del sito */
      const totali = rr.length ? ` · ${prezzo(tr.cliente)}${tr.conPartner ? ` · Partner ${prezzo(tr.partner)}` : ""}${o.vp ? ` · ${num2(o.vp)} VP` : tr.conVp ? ` · ${num2(tr.vp)} VP` : ""}`
        : `${Number(o.importo) ? ` · ${prezzo(o.importo)}` : ""}${o.vp ? ` · ${num2(o.vp)} VP` : ""}`;
      return `<li><span class="grow"><b>${dataIt(o.data)}</b> · ${o.modo === "io" ? "fatto da me" : "dal sito"}${totali}<br>
        <span class="small">${rr.length ? rr.map(r => esc(r.nome) + (r.quantita > 1 ? ` × ${r.quantita}` : "")).join(", ")
          : `<button class="btn link small" data-act="ordine-modifica" data-id="${esc(o.id)}" style="min-height:0;padding:0">+ Aggiungi i prodotti</button>`}
          ${o.nota ? `<br>${esc(o.nota)}` : ""}</span>
        ${o.modo === "io" ? `<br><span class="row" style="gap:6px;margin-top:4px">
          <button class="btn small${o.consegnato ? " on" : " ghost"}" data-act="ordine-consegnato" data-id="${esc(o.id)}">${o.consegnato ? "✓ Consegnato" : "Consegnato?"}</button>
          <button class="btn small${o.pagato ? " on" : " ghost"}" data-act="ordine-pagato" data-id="${esc(o.id)}">${o.pagato ? "✓ Pagato" : "Pagato?"}</button></span>` : ""}</span>
        <button class="btn small ghost" data-act="ordine-modifica" data-id="${esc(o.id)}">Modifica</button></li>`; }).join("")}</ul>
  </div>` : ""}
  <div class="row wrap" style="gap:6px;justify-content:center">
    <button class="btn small ghost" data-act="apri-persona" data-id="${esc(p.id)}">Il suo percorso nella lista</button>
    <button class="btn small ghost" data-act="${p.nascosta_io ? "rimetti-in-io" : "togli-da-io"}" data-id="${esc(p.id)}">${p.nascosta_io ? "Rimetti nella scheda Oggi" : "Togli dalla scheda Oggi"}</button>
    <button class="btn small ghost" data-act="cliente-non-compra">${p.non_compra ? "Torna cliente" : "Non compra più"}</button>
  </div>`;
}

/* ---- I messaggi pronti (come nella mini app) ---- */
function messaggiCliente(p, tipo){
  const n = p.nome.split(" ")[0], sc = scaffale(p);
  if(tipo === "checkin"){
    const v = verificaDi(p), prod = v ? v.nuovi.map(r => r.nome).join(" e ") : "quello che hai preso", gg = v ? v.giorni : VERIFICA_DOPO;
    return { titolo:"Come ti sei trovato", fatto:v ? "verifica" : "",
      guida:"Questo messaggio non chiede niente — ed è per questo che funziona: è il punto in cui uno che ha provato diventa uno che ricompra.",
      varianti:[{ label:"Aperto", testo:`Ciao ${n}, sono passati ${gg} giorni da quando hai preso ${prod}: come ti stai trovando?\n\nSe c'è qualcosa che non ti torna dimmelo pure — mi interessa più sapere com'è andata che venderti altro.` },
        { label:"Pratico", testo:`Ciao ${n}, ti scrivo per sapere come va con ${prod}. Riesci a usarlo tutti i giorni? Se hai dubbi su quanto prenderne o su quando, chiedimi: sono due minuti.` },
        { label:"Corto", testo:`Ciao ${n}, tutto bene con ${prod}?` }] };
  }
  if(tipo === "auguri"){
    const suggerito = sc.length ? sc[0].nome : "quello che usi di solito";
    return { titolo:"Auguri", fatto:"auguri",
      guida:"Gli auguri restano auguri: la proposta, se vuoi farla, va qualche giorno dopo (Il regalo · Sul prodotto).",
      varianti:[{ label:"Semplice", testo:`Buon compleanno ${n}! Ti auguro una giornata come la vuoi tu.` },
        { label:"Caldo", testo:`Tanti auguri ${n}! Spero che oggi ti facciano festeggiare come si deve. Un abbraccio.` },
        { label:"Il regalo (dopo)", testo:`Ciao ${n}, ti devo ancora il regalo di compleanno. Ho pensato a [scrivi cosa: un campione, un prodotto in omaggio, lo sconto che puoi fare]: se ti va te lo porto con il prossimo ordine.` },
        { label:"Sul prodotto (dopo)", testo:`Ciao ${n}, per il tuo compleanno volevo farti un pensiero: su ${suggerito} posso lasciarti [scrivi cosa] fino a [data]. Dimmi se ti interessa e te lo metto da parte.` }] };
  }
  /* tutti i prodotti che finiscono entro il preavviso (anche quelli già finiti); se nessuno, il primo che finisce */
  const vicini = sc.filter(x => x.tra <= PREAVVISO), l = vicini.length ? vicini : sc.slice(0, 1), tanti = l.length > 1;
  const elenco = l.map(x => x.nome), prod = l.length ? (tanti ? elenco.slice(0, -1).join(", ") + " e " + elenco[elenco.length - 1] : elenco[0]) : "quello che prendi di solito";
  const quanti = !tanti && l[0] && l[0].quantita > 1 ? ` Te ne riporto ${l[0].quantita} come l'altra volta?`
    : tanti && l.some(x => x.quantita > 1) ? " Te li riporto nelle stesse quantità dell'altra volta?" : "";
  return { titolo:"Sta finendo", fatto:"",
    guida:"Chiedere non è insistere: se dice che ne ha ancora, usa «Rimanda» e la data si sposta senza perdere niente.",
    varianti:[{ label:"Diretto", testo:`Ciao ${n}, se non ho sbagliato i conti ${prod} ${tanti ? "ti stanno finendo" : "ti sta finendo"} in questi giorni. ${tanti ? "Ti servono" : "Te ne serve"} ancora?${quanti}` },
      { label:"Con l'ordine", testo:`Ciao ${n}, sto per fare un ordine: ti aggiungo ${prod}? Dovrebbe essere più o meno il momento in cui ${tanti ? "finiscono" : "finisce"}.` },
      { label:"Dopo un silenzio", testo:`Ciao ${n}, mi sono accorto che non ci sentiamo da un po'. Come stai?\n\n${tanti ? `${prod}: li hai finiti o hai deciso di lasciarli?` : `Il ${prod} l'hai finito o hai deciso di lasciarlo?`} Dimmelo tranquillamente, non me la prendo — mi serve solo per non farti telefonate a vuoto.` }] };
}
function tipoMessaggio(p){
  const c = compleannoDi(p);
  if(c && !c.fatto && c.tra <= COMPLEANNO_PRIMA) return "auguri";
  if(verificaDi(p)) return "checkin";
  return "finendo";
}

function vSheetClienti(s){
  const p = st.persone.find(x => x.id === st.personaId);
  const annulla = `<button type="button" class="btn ghost grow" data-act="chiudi">Annulla</button>`;
  if(s === "ordine-cliente" && p){
    const b = st.bozza;
    return `<h2>${b.ordineId ? "Modifica l'ordine" : `Ordine di ${esc(nomeSaluto(p.nome))}`}</h2>
    <form data-form="ordine-cliente" novalidate>
      ${b.numero ? `<p class="small">Ordine n. ${esc(b.numero)} dal sito Amway${b.vp ? ` · ${num(b.vp)} VP` : ""}: il numero resta quello.
        Aggiungi cosa ha preso, così l'app sa quando finisce.</p>` : ""}
      <label class="field"><span>Quando</span><input type="date" name="data" max="${oggi()}" value="${esc(b.data)}" data-bozza="data"></label>
      <fieldset class="field"><legend>Come ha ordinato</legend>
        <div class="opzioni">${[["sito", "Da solo, dal sito Amway"], ["io", "L'ho fatto io"]].map(([v, t]) =>
          `<label class="chip"><input type="radio" name="modo" value="${v}" data-bozza="modo"${b.modo === v ? " checked" : ""}><span>${t}</span></label>`).join("")}</div></fieldset>
      <fieldset class="field"><legend>Prodotti</legend>
        ${b.righe.length ? `<ul class="righe-ordine">${b.righe.map((r, i) => `<li>
          <span class="grow"><b>${esc(r.nome)}</b>${r.prezzo_partner != null || r.vp != null ? `<br><span class="small">${[r.prezzo_partner != null ? "Partner " + prezzo(r.prezzo_partner) : "",
            r.vp != null ? num2(r.vp) + " VP" : ""].filter(Boolean).join(" · ")}</span>` : ""}<br><span class="small">dura <input class="mini" type="number" min="1" max="3650" inputmode="numeric" value="${r.giorni}" data-riga="${i}" data-campo="giorni" aria-label="Giorni che dura"> giorni</span></span>
          <span class="qta"><button type="button" class="btn small ghost" data-act="riga-meno" data-i="${i}" aria-label="Uno in meno">−</button><b>${r.quantita}</b>
            <button type="button" class="btn small ghost" data-act="riga-piu" data-i="${i}" aria-label="Uno in più">+</button></span>
          <input class="mini prezzo" type="text" inputmode="decimal" value="${r.prezzo != null ? String(r.prezzo).replace(".", ",") : ""}" placeholder="€" data-riga="${i}" data-campo="prezzo" aria-label="Prezzo"></li>`).join("")}</ul>
          <p class="small" style="margin:6px 0 0" id="totale-ordine">Totale · ${testoTotali(totaliRighe(b.righe))}</p>` : `<p class="small muted">Cerca i prodotti qui sotto.</p>`}
        <input type="search" id="cerca-prodotto" class="cerca" placeholder="Cerca un prodotto Amway (nome o codice)…" autocomplete="off" value="${esc(st.cercaProdotto || "")}">
        <ul class="risultati-prodotto" id="risultati-prodotto">${risultatiProdotto(st.cercaProdotto)}</ul>
      </fieldset>
      <label class="field"><span>Nota <i>(facoltativa)</i></span><input name="nota" maxlength="500" value="${esc(b.nota || "")}" data-bozza="nota"></label>
      <div class="row" style="margin-top:16px">${annulla}<button class="btn primary grow">Salva l'ordine</button></div>
      ${b.ordineId ? `<button type="button" class="btn ghost wide" style="margin-top:8px" data-act="ordine-togli" data-id="${esc(b.ordineId)}">Elimina l'ordine</button>` : ""}
    </form>`;
  }
  if(s === "messaggio-cliente" && p){
    const m = messaggiCliente(p, st.tipoMsg), v = m.varianti[st.varianteMsg] || m.varianti[0], tel = numeroWa(p.contatto);
    return `<h2>${esc(m.titolo)}</h2>
    <div class="opzioni tipi">${[["finendo", "Sta finendo"], ["checkin", "Come ti sei trovato"], ["auguri", "Auguri"]].map(([k, t]) =>
      `<button type="button" class="btn small${k === st.tipoMsg ? " on" : ""}" data-act="tipo-msg" data-tipo="${k}">${t}</button>`).join("")}</div>
    <p class="small">${esc(m.guida)}</p>
    <div class="opzioni">${m.varianti.map((x, i) => `<button type="button" class="btn small${x === v ? " on" : " ghost"}" data-act="variante-msg" data-i="${i}">${esc(x.label)}</button>`).join("")}</div>
    <textarea id="testo-msg" rows="7" style="margin-top:10px">${esc(v.testo)}</textarea>
    <div class="row" style="gap:8px;margin-top:10px">
      <button class="btn wa grow" data-act="manda-msg" data-tel="${esc(tel)}">${tel ? "Apri la sua chat WhatsApp" : "WhatsApp"}</button>
      <button class="btn grow" data-act="copia-msg">Copia</button></div>
    ${m.fatto ? `<button class="btn ghost wide" style="margin-top:8px" data-act="${m.fatto === "auguri" ? "auguri-fatti" : "verifica-fatta"}"${m.fatto === "verifica" ? ` data-id="${esc(verificaDi(p).o.id)}"` : ""}>Fatto</button>` : ""}
    <button class="btn ghost wide" style="margin-top:8px" data-act="chiudi">Chiudi</button>`;
  }
  if(s === "rimanda-cliente" && p) return `<h2>Rimanda ${esc(nomeSaluto(p.nome))}</h2>
    <p class="small">Se ne ha ancora: fino a quella data non compare tra quelli da sentire. Quel giorno lo trovi in agenda.</p>
    <form data-form="rimanda-cliente" novalidate>
      <div class="opzioni">${[["3", "3 giorni"], ["7", "1 settimana"], ["14", "2 settimane"], ["30", "1 mese"]].map(([v, t]) =>
        `<label class="chip"><input type="radio" name="giorni" value="${v}"${v === "7" ? " checked" : ""}><span>${t}</span></label>`).join("")}</div>
      <label class="field"><span>Perché <i>(facoltativo)</i></span><input name="nota" maxlength="200" placeholder="es. ne ha ancora mezzo flacone"></label>
      ${p.prossima_data && p.prossima_data > oggi() ? `<button type="button" class="btn ghost wide" style="margin-top:8px" data-act="rimanda-togli">Togli il rinvio del ${dataIt(p.prossima_data)}</button>` : ""}
      <div class="row" style="margin-top:16px">${annulla}<button class="btn primary grow">Rimanda</button></div>
    </form>`;
  if(s === "compleanno-cliente" && p){ const [mm, gg] = (p.compleanno || "-").split("-");
    return `<h2>Il compleanno di ${esc(nomeSaluto(p.nome))}</h2>
    <form data-form="compleanno-cliente" novalidate>
      <div class="row" style="gap:8px">
        <label class="field grow"><span>Giorno</span><input name="giorno" type="number" min="1" max="31" inputmode="numeric" value="${esc(gg ? Number(gg) : "")}"></label>
        <label class="field grow"><span>Mese</span><select name="mese"><option value=""></option>${MESI_LUNGHI.map((x, i) => `<option value="${i + 1}"${Number(mm) === i + 1 ? " selected" : ""}>${x}</option>`).join("")}</select></label></div>
      <p class="nota">Senza anno. Qualche giorno prima te lo ricordo nella scheda Oggi, con gli auguri pronti.</p>
      <div class="row" style="margin-top:16px">${annulla}<button class="btn primary grow">Salva</button></div>
    </form>`; }
  if(s === "durata" && st.durataCodice){ const nome = (st.righe.find(r => r.codice === st.durataCodice) || {}).nome || st.durataCodice;
    return `<h2>Quanto dura</h2><p class="small">${esc(nome)}: vale per tutti i tuoi clienti.</p>
    <form data-form="durata" novalidate>
      <label class="field"><span>Giorni (una confezione)</span><input name="giorni" type="number" min="1" max="3650" inputmode="numeric" value="${giorniDi(st.durataCodice)}"></label>
      <div class="row" style="margin-top:16px">${annulla}<button class="btn primary grow">Salva</button></div>
    </form>`; }
  return "";
}
function risultatiProdotto(q){
  const t = senzaAccenti(q || "");
  if(t.length < 2) return "";
  const cat = st.listino.filter(r => r.attivo !== false && senzaAccenti(r.codice + " " + r.nome).includes(t)).slice(0, 8);
  return cat.map(r => `<li><button type="button" class="persona" data-act="aggiungi-prodotto" data-codice="${esc(r.codice)}">
      <span class="grow">${esc(r.nome)}<br><span class="small">${esc([r.codice, r.formato, r.prezzo_cliente != null ? prezzo(r.prezzo_cliente) : "",
        r.prezzo_partner != null ? "Partner " + prezzo(r.prezzo_partner) : "", r.vp != null ? num2(r.vp) + " VP" : ""].filter(Boolean).join(" · "))}</span></span><b>+</b></button></li>`).join("")
    + `<li><button type="button" class="persona" data-act="aggiungi-libero"><span class="grow"><i>Non c'è: aggiungi "${esc(q.trim())}"</i></span><b>+</b></button></li>`;
}
function nuovaBozza(righe){
  return { data:oggi(), modo:"sito", nota:"", righe:(righe || []).map(r => { const c = prodottoCatalogo(r.codice) || {};
    return { codice:r.codice, nome:r.nome, quantita:r.quantita || 1,
      prezzo:r.prezzo != null ? Number(r.prezzo) : c.prezzo ?? null,
      prezzo_partner:r.prezzo_partner != null ? Number(r.prezzo_partner) : c.prezzo_partner ?? null,
      vp:r.vp != null ? Number(r.vp) : c.vp ?? null, giorni:giorniDi(r.codice) }; }) };
}
async function salvaOrdine(pid, b){
  /* un ordine che c'è già (anche importato dal sito): si cambiano data, modo e nota, e i prodotti si riscrivono */
  const id = b.ordineId || uuid(), campi = { data:b.data, modo:b.modo, nota:(b.nota || "").trim() || null };
  if(b.ordineId){ await api.aggiornaOrdine(id, campi); await api.cancellaRighe(id); }
  else await api.nuovoOrdine(Object.assign({ id, persona_id:pid }, campi));
  if(b.righe.length) await api.nuoveRighe(b.righe.map(r => ({ id:uuid(), ordine_id:id, codice:r.codice, nome:r.nome.slice(0, 160), quantita:r.quantita,
    prezzo:numOrNull(r.prezzo), prezzo_partner:numOrNull(r.prezzo_partner), vp:numOrNull(r.vp) })));
  /* la durata scelta vale per tutti i miei clienti */
  for(const r of b.righe){ const g = Math.max(1, Math.min(3650, Number(r.giorni) || DURATA_BASE));
    if(g !== giorniDi(r.codice)) await api.salvaDurata(r.codice, g); }
  /* un ordine nuovo: niente più rinvio */
  if(!b.ordineId) await api.modificaPersona(pid, Object.assign({}, AGENDA_VUOTA, { nascosta_io:false }));   // un ordine nuovo la riporta su Io (e l'agenda si svuota del tutto)
}
async function dopoClienti(msg){ await caricaClienti(); await caricaPersone(); st.sheet = null; render(); if(msg) toast(msg); }
function apriWa(tel, testo){ window.open(`https://wa.me/${tel || ""}?text=` + encodeURIComponent(testo), "_blank", "noopener"); }

Object.assign(AZIONI, {
  "apri-cliente"(el){ ricordaPerche(el, el.dataset.id); daOggi(); st.vista = "persone"; st.sezPersone = "clienti"; st.invitoId = null; st.personaId = el.dataset.id; render(); window.scrollTo(0, 0); avviaScorriPerche(); },
  "torna-clienti"(){ st.personaId = null; st.personaDa = null; render(); window.scrollTo(0, 0); },
  "filtro-clienti"(el){ st.filtroClienti = el.dataset.filtro; render(); },
  "cliente-nuovo"(){ st.errore = ""; st.nuovoCliente = true; st.rubricaMolti = null; st.rubricaUno = null; st.rubricaGuida = false; st.sheet = "persona-nuova"; render(); },
  "ordine-nuovo"(){ st.bozza = nuovaBozza([]); st.cercaProdotto = ""; st.sheet = "ordine-cliente"; render(); },
  "ordine-modifica"(el){
    const o = st.ordini.find(x => x.id === el.dataset.id);
    if(!o) return;
    st.bozza = Object.assign(nuovaBozza(righeDi(o.id)), { ordineId:o.id, data:o.data, modo:o.modo, nota:o.nota || "", numero:o.numero_amway, vp:o.vp });
    st.cercaProdotto = ""; st.sheet = "ordine-cliente"; render();
  },
  "importa-ordini"(){ st.errore = ""; st.impOrdini = null; st.sheet = "importa-ordini"; render(); },
  "ordine-ripeti"(){
    const o = ordiniDi(st.personaId)[0];
    st.bozza = nuovaBozza(righeDi(o.id)); st.bozza.modo = o.modo; st.cercaProdotto = ""; st.sheet = "ordine-cliente"; render();
  },
  async riordinato(el){
    const x = scaffale(st.persone.find(p => p.id === st.personaId)).find(y => y.codice === el.dataset.codice);
    if(!x) return;
    const b = nuovaBozza([x]); b.modo = (ordiniDi(st.personaId)[0] || {}).modo || "sito";
    try{ await salvaOrdine(st.personaId, b); await dopoClienti(`${x.nome}: riordinato oggi`); }catch(e){ toast(messaggio(e)); }
  },
  "aggiungi-prodotto"(el){
    const c = prodottoCatalogo(el.dataset.codice);
    if(!c) return;
    const r = st.bozza.righe.find(y => y.codice === c.codice);
    if(r) r.quantita = Math.min(99, r.quantita + 1);
    else st.bozza.righe.push({ codice:c.codice, nome:c.nome + (c.formato ? ` (${c.formato})` : ""), quantita:1, prezzo:c.prezzo,
      prezzo_partner:c.prezzo_partner, vp:c.vp, giorni:giorniDi(c.codice) });
    st.cercaProdotto = ""; render();
  },
  "aggiungi-libero"(){
    const nome = (st.cercaProdotto || "").trim();
    if(!nome) return;
    const codice = "P-" + senzaAccenti(nome).replace(/[^a-z0-9]+/g, "").slice(0, 18);
    st.bozza.righe.push({ codice, nome:nome.slice(0, 160), quantita:1, prezzo:null, prezzo_partner:null, vp:null, giorni:giorniDi(codice) });
    st.cercaProdotto = ""; render();
  },
  "riga-piu"(el){ const r = st.bozza.righe[Number(el.dataset.i)]; r.quantita = Math.min(99, r.quantita + 1); render(); },
  "riga-meno"(el){ const i = Number(el.dataset.i), r = st.bozza.righe[i]; if(r.quantita > 1) r.quantita--; else st.bozza.righe.splice(i, 1); render(); },
  async "ordine-consegnato"(el){ const o = st.ordini.find(x => x.id === el.dataset.id);
    try{ await api.aggiornaOrdine(o.id, { consegnato:o.consegnato ? null : oggi() }); await dopoClienti(); }catch(e){ toast(messaggio(e)); } },
  async "ordine-pagato"(el){ const o = st.ordini.find(x => x.id === el.dataset.id);
    try{ await api.aggiornaOrdine(o.id, { pagato:o.pagato ? null : oggi() }); await dopoClienti(); }catch(e){ toast(messaggio(e)); } },
  async "ordine-togli"(el){
    if(!confirm("Togliere questo ordine?")) return;
    try{ await api.cancellaOrdine(el.dataset.id); await dopoClienti("Ordine tolto"); }catch(e){ toast(messaggio(e)); }
  },
  async "lascia-prodotto"(el){
    const p = st.persone.find(x => x.id === st.personaId);
    if(!confirm("Non lo prende più? Smetto di ricordartelo (resta nello storico degli ordini).")) return;
    try{ await api.modificaPersona(p.id, { lasciati:(p.lasciati || []).concat([el.dataset.codice]) }); await dopoClienti("Non lo segue più"); }catch(e){ toast(messaggio(e)); }
  },
  "durata-prodotto"(el){ st.durataCodice = el.dataset.codice; st.sheet = "durata"; render(); },
  "messaggio-cliente"(el){
    const p = st.persone.find(x => x.id === st.personaId);
    st.tipoMsg = el.dataset.tipo || tipoMessaggio(p); st.varianteMsg = 0; st.sheet = "messaggio-cliente"; render();
  },
  "tipo-msg"(el){ st.tipoMsg = el.dataset.tipo; st.varianteMsg = 0; render(); },
  "variante-msg"(el){ st.varianteMsg = Number(el.dataset.i); render(); },
  "manda-msg"(el){ apriWa(el.dataset.tel, document.getElementById("testo-msg").value); },
  async "copia-msg"(){ try{ await navigator.clipboard.writeText(document.getElementById("testo-msg").value); toast("Messaggio copiato"); }catch(e){ toast(messaggio(e)); } },
  async "verifica-fatta"(el){ try{ await api.aggiornaOrdine(el.dataset.id, { verificato:oggi() }); await dopoClienti("Fatto: gli hai chiesto come si è trovato"); }catch(e){ toast(messaggio(e)); } },
  async "auguri-fatti"(){ const p = st.persone.find(x => x.id === st.personaId), c = compleannoDi(p);
    try{ await api.modificaPersona(p.id, { auguri_anno:c ? c.anno : Number(oggi().slice(0, 4)) }); await dopoClienti("Auguri fatti"); }catch(e){ toast(messaggio(e)); } },
  "rimanda-cliente"(){ st.sheet = "rimanda-cliente"; render(); },
  async "rimanda-togli"(){ try{ await api.modificaPersona(st.personaId, AGENDA_VUOTA); await dopoClienti("Rinvio tolto"); }catch(e){ toast(messaggio(e)); } },
  "compleanno-cliente"(){ st.sheet = "compleanno-cliente"; render(); },
  async "cliente-non-compra"(){ const p = st.persone.find(x => x.id === st.personaId);
    try{ await api.modificaPersona(p.id, { non_compra:!p.non_compra }); await dopoClienti(p.non_compra ? "Di nuovo tra i clienti" : "Segnato: non compra più"); }catch(e){ toast(messaggio(e)); } }
});

Object.assign(MODULI, {
  async "ordine-cliente"(f){
    const b = st.bozza;
    if(!b.righe.length && !b.ordineId){ mostraErroreForm(f, "Aggiungi almeno un prodotto."); return; }
    if(!b.data || b.data > oggi()){ mostraErroreForm(f, "Scegli il giorno dell'ordine (non nel futuro)."); return; }
    try{ await salvaOrdine(st.personaId, b); st.bozza = null; await dopoClienti(b.ordineId ? "Ordine modificato" : "Ordine salvato"); }catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async "rimanda-cliente"(f){
    const g = Number((f.querySelector("input[name=giorni]:checked") || {}).value || 7);
    /* il rinvio è un vero appuntamento (27 novembre 2026, scelta di Stefano): con il suo «per cosa» (riordino, come si è trovato
       o auguri, come nel calendario), così quel giorno ha l'icona accesa, «Fatto» e «Com'è andata?» */
    const p = st.persone.find(x => x.id === st.personaId);
    if(!p) return;
    try{ await salvaAgenda(p, Object.assign({}, AGENDA_VUOTA, { prossima_data:piuGiorni(oggi(), g), prossima_per:perProposto(p),
      prossima_nota:f.nota.value.trim() || null, nascosta_io:false })); await dopoClienti("Rimandato"); }
    catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async "compleanno-cliente"(f){
    const g = Number(f.giorno.value), m = Number(f.mese.value);
    const v = !g && !m ? null : (g >= 1 && g <= 31 && m >= 1 && m <= 12) ? `${String(m).padStart(2, "0")}-${String(g).padStart(2, "0")}` : "x";
    if(v === "x"){ mostraErroreForm(f, "Scegli giorno e mese."); return; }
    try{ await api.modificaPersona(st.personaId, { compleanno:v }); await dopoClienti("Compleanno salvato"); }catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async durata(f){
    const g = Number(f.giorni.value);
    if(!(g >= 1 && g <= 3650)){ mostraErroreForm(f, "Scrivi i giorni (da 1 a 3650)."); return; }
    try{ await api.salvaDurata(st.durataCodice, g); await dopoClienti("Durata salvata"); }catch(e){ mostraErroreForm(f, messaggio(e)); }
  }
});

document.addEventListener("input", e => {
  const t = e.target;
  if(!t || !st.bozza) return;
  if(t.id === "cerca-prodotto"){ st.cercaProdotto = t.value; const u = document.getElementById("risultati-prodotto"); if(u) u.innerHTML = risultatiProdotto(t.value); return; }
  if(t.dataset && t.dataset.bozza) st.bozza[t.dataset.bozza] = t.value;
  if(t.dataset && t.dataset.riga != null){
    const r = st.bozza.righe[Number(t.dataset.riga)];
    if(t.dataset.campo === "prezzo") r.prezzo = t.value.trim() ? numIt(t.value) : null; else r.giorni = Number(t.value) || DURATA_BASE;
    const tot = document.getElementById("totale-ordine");
    if(tot) tot.innerHTML = "Totale · " + testoTotali(totaliRighe(st.bozza.righe));
  }
});
document.addEventListener("change", e => { const t = e.target; if(t && st.bozza && t.dataset && t.dataset.bozza) st.bozza[t.dataset.bozza] = t.value; });

/* ---- 11e. Clienti dal sito Amway: l'export "Ordini" e l'export "Clienti" (letti solo sul telefono) ----
   Ordini: Nome ("Cognome, Nome"), Codice Cliente, Data ordine ("18 agosto 2026"), Numero ordine, VP, VV, Tipo ordine.
   L'export parte sempre da settembre: gli ordini già importati (stesso numero d'ordine) si saltano.
   Clienti: Nome, Codice Cliente, Data di ingresso, Telefono ("Principale: +39 …"), Data ultimo ordine ("--" se mai).
   Del file Clienti si tengono solo nome, codice, telefono (se manca) e ultimo ordine: niente email, niente indirizzo.
   Si possono scegliere i due file insieme, e rifarlo quante volte si vuole: niente doppioni. */
function dataLunga(v){
  const m = pulito(v).toLowerCase().match(/^(\d{1,2})\s+([a-zà]+)\s+(\d{4})$/);
  if(!m) return null;
  const mese = MESI_LUNGHI.indexOf(m[2]);
  return mese < 0 ? null : `${m[3]}-${String(mese + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}
function nomeAmway(v){ const t = pulito(v); const [cognome, nome] = t.split(",").map(x => x.trim()); return nome ? `${nome} ${cognome}` : t; }
function maiuscole(t){ return t.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()); }
function telefonoAmway(v){ const m = pulito(v).match(/\+?\d[\d\s./-]{5,}\d/); return m ? m[0].replace(/[^\d+]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) : ""; }
/* riconosce da solo che file è (ordini o clienti) */
function leggiFileAmway(testo){
  const righe = righeCsv(testo);
  const h = righe.findIndex(r => r.some(c => /codice cliente/i.test(c)));
  if(h < 0) return { errore:"Questo file non sembra un export del sito Amway (manca il Codice Cliente)." };
  const col = n => righe[h].findIndex(c => c.trim().toLowerCase() === n);
  const corpo = righe.slice(h + 1);
  if(col("numero ordine") >= 0){
    const c = { nome:col("nome"), codice:col("codice cliente"), data:col("data ordine"), numero:col("numero ordine"), vp:col("vp"), vv:col("vv") };
    if(Object.values(c).slice(0, 4).some(i => i < 0)) return { errore:"Nel file degli ordini mancano alcune colonne (Nome, Codice Cliente, Data ordine, Numero ordine)." };
    const ordini = [];
    for(const r of corpo){
      const codice = pulito(r[c.codice]).replace(/\D/g, ""), numero = pulito(r[c.numero]).replace(/\D/g, ""), data = dataLunga(r[c.data]);
      if(!codice || !numero || !data) continue;
      ordini.push({ nome:maiuscole(nomeAmway(r[c.nome])), codice, numero, data,
        vp:c.vp >= 0 ? numReport(r[c.vp]) || 0 : 0, vv:c.vv >= 0 ? numReport(r[c.vv]) || 0 : 0 });
    }
    return ordini.length ? { ordini, anagrafica:[] } : { errore:"Nel file non ci sono ordini." };
  }
  const c = { nome:col("nome"), codice:col("codice cliente"), ingresso:col("data di ingresso"), tel:col("telefono"), ultimo:col("data ultimo ordine") };
  if(c.nome < 0 || c.ultimo < 0) return { errore:"Questo file non sembra l'export degli ordini né quello dei clienti del sito Amway." };
  const anagrafica = [];
  for(const r of corpo){
    const codice = pulito(r[c.codice]).replace(/\D/g, "");
    if(!codice || !pulito(r[c.nome])) continue;
    anagrafica.push({ nome:maiuscole(nomeAmway(r[c.nome])), codice, ingresso:c.ingresso >= 0 ? dataLunga(r[c.ingresso]) : null,
      tel:c.tel >= 0 ? telefonoAmway(r[c.tel]) : "", ultimo:dataLunga(r[c.ultimo]) });
  }
  return anagrafica.length ? { ordini:[], anagrafica } : { errore:"Nel file non ci sono clienti." };
}
/* Per ogni cliente del file (una persona sola anche se compare con più codici): chi è già in Growup (per codice,
   altrimenti per nome), cosa manca (ordini, ultimo ordine, telefono, codice), chi è nuovo e chi non ha mai comprato. */
function analizzaAmway(r){
  const gia = new Set(st.ordini.map(o => o.numero_amway).filter(Boolean));
  const gruppi = new Map(), perNome = new Map();
  const gruppo = (codice, nome) => {
    if(gruppi.has(codice)) return gruppi.get(codice);
    const k = senzaAccenti(nome);
    let g = perNome.get(k);
    if(!g){ g = { nome, codici:[], ordini:[], tel:"", ingresso:null, ultimo:null }; perNome.set(k, g); }
    if(!g.codici.includes(codice)) g.codici.push(codice);
    gruppi.set(codice, g);
    return g;
  };
  for(const o of r.ordini) gruppo(o.codice, o.nome).ordini.push(o);
  for(const a of r.anagrafica){
    const g = gruppo(a.codice, a.nome);
    g.tel = g.tel || a.tel;
    if(a.ingresso && (!g.ingresso || a.ingresso < g.ingresso)) g.ingresso = a.ingresso;
    if(a.ultimo && (!g.ultimo || a.ultimo > g.ultimo)){ g.ultimo = a.ultimo; g.codiceUltimo = a.codice; }
  }
  const trovati = [], nuovi = [], mai = [];
  let ordiniNuovi = 0;
  for(const g of perNome.values()){
    /* il codice da tenere: quello dell'ultimo ordine */
    const recente = g.ordini.slice().sort((a, b) => a.data < b.data ? 1 : -1)[0];
    g.codice = recente ? recente.codice : g.codiceUltimo || g.codici[0];
    g.doppio = g.codici.length > 1;
    g.daImportare = g.ordini.filter(o => !gia.has(o.numero));
    const k = senzaAccenti(g.nome);
    let p = st.persone.find(y => y.codice_cliente && g.codici.includes(y.codice_cliente)), dalNome = false;
    if(!p){ p = st.persone.find(y => senzaAccenti(y.nome) === k && !y.codice_cliente) || st.persone.find(y => senzaAccenti(y.nome) === k); dalNome = !!p; }
    const date = g.ordini.map(o => o.data);
    if(g.ultimo) date.push(g.ultimo);
    g.primo = date.sort()[0] || null;
    g.compra = !!date.length;
    /* l'ultimo ordine dall'elenco clienti entra nello storico se non c'è già un ordine da quella data in poi */
    /* si guardano solo gli ordini fatti sul sito: quelli "fatti da me" non sono nell'elenco Amway del cliente e non lo sostituiscono */
    const giaDopo = (p ? ordiniDi(p.id).filter(o => o.modo === "sito").map(o => o.data) : []).concat(g.ordini.map(o => o.data)).some(d => d >= g.ultimo);
    g.ultimoDaAggiungere = g.ultimo && !giaDopo ? g.ultimo : null;
    ordiniNuovi += g.daImportare.length + (g.ultimoDaAggiungere ? 1 : 0);
    if(p){
      g.p = p; g.dalNome = dalNome;
      g.telDaAggiungere = !p.contatto && g.tel ? g.tel : "";
      g.diventaCliente = g.compra && p.esito !== "cliente";
      g.cambia = !!(g.daImportare.length || g.ultimoDaAggiungere || g.telDaAggiungere || !p.codice_cliente || g.diventaCliente);
      trovati.push(g);
    } else (g.compra ? nuovi : mai).push(g);
  }
  return { trovati, nuovi, mai, ordini:r.ordini.length, clienti:r.anagrafica.length, ordiniNuovi,
    cambi:trovati.filter(g => g.cambia).length + nuovi.length + mai.length };
}
function vSheetOrdiniAmway(s){
  if(s !== "importa-ordini") return "";
  const a = st.impOrdini;
  if(!a) return `<h2>Clienti e ordini dal sito Amway</h2>
    <p class="small">Sul sito Amway scarica in CSV l'export degli <b>Ordini</b>, quello dei <b>Clienti</b>, o tutti e due, e sceglili qui
      (anche insieme). I file restano sul telefono: si salvano solo nome, codice cliente, telefono e gli ordini (data, numero, valore, VP).
      Email e indirizzo no. Quello che c'è già si salta: puoi rifarlo quando vuoi.</p>
    <label class="btn primary wide" style="margin-top:12px">Scegli i file CSV
      <input type="file" id="file-ordini" accept=".csv,text/csv,text/comma-separated-values" multiple hidden></label>
    ${st.errore ? `<p class="errore">${esc(st.errore)}</p>` : ""}
    <button class="btn ghost wide" style="margin-top:8px" data-act="chiudi">Chiudi</button>`;
  const riga = g => `${g.doppio ? `<br><span class="small">compare con ${g.codici.length} codici cliente: una scheda sola</span>` : ""}`;
  const scelta = (nome, g, extra) => `<label><input type="checkbox" name="${nome}" value="${esc(g.codice)}" checked>
    <span>${esc(g.nome)}<br><span class="small">${esc(extra)}</span>${riga(g)}</span></label>`;
  const cosa = g => [g.daImportare.length ? plur(g.daImportare.length, "ordine nuovo", "ordini nuovi") : "", g.ultimoDaAggiungere ? "ultimo ordine" : "",
    g.telDaAggiungere ? "telefono" : "", g.diventaCliente ? "diventa cliente" : ""].filter(Boolean).join(", ");
  const cambiano = a.trovati.filter(g => g.cambia);
  /* una spunta sola per mettere o togliere tutte le spunte della sezione */
  const tutti = nome => `<label class="check tutti"><input type="checkbox" data-tutti="${nome}" checked> Seleziona tutti</label>`;
  return `${st.ordiniDopoMappa ? `<p class="avviso" style="margin:0 0 8px">Mappa importata. Ora gli ordini e i clienti.</p>` : ""}<h2>Dal sito Amway</h2>
    <p class="small">${[a.ordini ? plur(a.ordini, "ordine", "ordini") : "", a.clienti ? plur(a.clienti, "cliente", "clienti") : ""].filter(Boolean).join(" e ")} nei file ·
      <b>${plur(a.ordiniNuovi, "ordine nuovo", "ordini nuovi")}</b> da aggiungere allo storico.</p>
    <form data-form="importa-ordini" novalidate>
      ${a.trovati.length ? `<div class="imp-sezione"><h3>Già in Growup · ${a.trovati.length}</h3>
        <p class="small">${cambiano.length ? cambiano.map(g => `${esc(g.p.nome)}${g.dalNome ? " <i>(riconosciuto dal nome)</i>" : ""}${cosa(g) ? ` · ${esc(cosa(g))}` : ""}`).join("; ")
          : "Per loro non c'è niente di nuovo."}</p></div>` : ""}
      ${a.nuovi.length ? `<div class="imp-sezione"><h3>Nuovi clienti · ${a.nuovi.length}</h3>
        <p class="small">Hanno ordinato con il tuo link ma non sono in Growup. Togli la spunta a chi non vuoi aggiungere.</p>
        ${tutti("nuovo")}<div class="scelte">${a.nuovi.map(g => scelta("nuovo", g, `${g.ordini.length ? plur(g.ordini.length, "ordine", "ordini") + " · " : ""}l'ultimo il ${dataIt([g.ultimo, ...g.ordini.map(o => o.data)].filter(Boolean).sort().pop())}`)).join("")}</div></div>` : ""}
      ${a.mai.length ? `<div class="imp-sezione"><h3>Mai comprato · ${a.mai.length}</h3>
        <p class="small">Registrati come tuoi clienti ma senza nessun ordine: entrano nella Lista con l'etichetta "Mai comprato". Togli la spunta a chi non vuoi.</p>
        ${tutti("mai")}<div class="scelte">${a.mai.map(g => scelta("mai", g, g.ingresso ? `registrato il ${dataIt(g.ingresso)}` : "")).join("")}</div></div>` : ""}
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="chiudi">Annulla</button>
        <button class="btn primary grow"${a.cambi ? "" : " disabled"}>Importa</button></div>
      ${a.cambi ? "" : `<p class="nota">Niente di nuovo: è già tutto in Growup.</p>`}
    </form>`;
}
async function leggiFileOrdini(files){
  if(!files || !files.length) return;
  const tutto = { ordini:[], anagrafica:[] };
  for(const file of files){
    let r;
    try{ r = /\.xlsx?$/i.test(file.name) ? { errore:"Questo è il file Excel: sul sito Amway scegli il formato CSV." } : leggiFileAmway(await file.text()); }
    catch(e){ r = { errore:"Non riesco a leggere il file." }; }
    if(r.errore){ st.errore = files.length > 1 ? `${file.name}: ${r.errore}` : r.errore; st.impOrdini = null; render(); return; }
    tutto.ordini.push(...r.ordini); tutto.anagrafica.push(...r.anagrafica);
  }
  st.errore = ""; st.impOrdini = analizzaAmway(tutto); render();
}

Object.assign(MODULI, {
  async "importa-ordini"(f){
    const a = st.impOrdini, spunte = n => new Set([...f.querySelectorAll(`input[name=${n}]:checked`)].map(i => i.value));
    const sNuovi = spunte("nuovo"), sMai = spunte("mai");
    const passo = (id, data) => ({ id:uuid(), persona_id:id, tipo:"chiusura", esito:"cliente", importato:true, data, come:"Sito Amway" });
    st.occupato = true;
    try{
      /* i nuovi: chi ha comprato è cliente dal primo ordine (passo importato: non conta oggi), chi non ha mai comprato va in Lista */
      const nuovi = a.nuovi.filter(g => sNuovi.has(g.codice)).concat(a.mai.filter(g => sMai.has(g.codice))).map(g => Object.assign(g, { id:uuid() }));
      for(let i = 0; i < nuovi.length; i += 200)
        await api.nuovePersone(nuovi.slice(i, i + 200).map(g => ({ id:g.id, nome:g.nome.slice(0, 80), contatto:g.tel || null, codice_cliente:g.codice, origine:"Sito Amway" })));
      const passi = nuovi.filter(g => g.compra).map(g => passo(g.id, g.ingresso && g.ingresso < g.primo ? g.ingresso : g.primo));
      for(const g of a.trovati){
        const campi = {};
        if(!g.p.codice_cliente) campi.codice_cliente = g.codice;
        if(g.telDaAggiungere) campi.contatto = g.telDaAggiungere;
        if(g.p.nascosta_io && (g.daImportare.length || g.ultimoDaAggiungere)) campi.nascosta_io = false;   // ordini nuovi: di nuovo su Io
        if(Object.keys(campi).length) await api.modificaPersona(g.p.id, campi);
        /* era nella lista ma non ancora cliente: ha comprato, quindi è cliente (dalla data del primo ordine) */
        if(g.diventaCliente) passi.push(passo(g.p.id, g.primo));
      }
      if(passi.length) await api.nuoviPassi(passi);
      /* gli ordini: quello che era l'ultimo ordine dell'elenco clienti (senza numero) prende numero, valore e VP */
      const ordini = [];
      let uniti = 0;
      for(const g of a.trovati.concat(nuovi)){
        const pid = g.p ? g.p.id : g.id;
        const senzaNumero = g.p ? ordiniDi(pid).filter(o => !o.numero_amway && o.modo === "sito") : [];
        for(const o of g.daImportare){
          const x = senzaNumero.find(y => y.data === o.data);
          if(x){ senzaNumero.splice(senzaNumero.indexOf(x), 1);
            await api.aggiornaOrdine(x.id, { numero_amway:o.numero, importo:o.vv || null, vp:o.vp || null }); uniti++; }
          else ordini.push({ id:uuid(), persona_id:pid, data:o.data, modo:"sito", numero_amway:o.numero, importo:o.vv || null, vp:o.vp || null });
        }
        if(g.ultimoDaAggiungere) ordini.push({ id:uuid(), persona_id:pid, data:g.ultimoDaAggiungere, modo:"sito" });
      }
      for(let i = 0; i < ordini.length; i += 200) await api.nuoviOrdini(ordini.slice(i, i + 200));
      st.occupato = false; st.impOrdini = null;
      await caricaPersone(); await caricaClienti();
      st.sheet = null; st.vista = "persone"; st.sezPersone = "clienti"; st.personaId = null; render();
      const nc = nuovi.filter(g => g.compra).length, nm = nuovi.length - nc;
      toast([plur(ordini.length + uniti, "ordine", "ordini") + " nello storico", nc ? plur(nc, "nuovo cliente", "nuovi clienti") : "",
        nm ? `${nm} in Lista (mai comprato)` : ""].filter(Boolean).join(", "));
    }catch(e){ st.occupato = false; mostraErroreForm(f, messaggio(e)); }
  }
});
document.addEventListener("change", e => {
  const t = e.target;
  if(!t || !t.form) return;
  if(t.dataset.tutti) t.form.querySelectorAll(`input[name=${t.dataset.tutti}]`).forEach(i => { i.checked = t.checked; });
  else if(t.name === "nuovo" || t.name === "mai"){
    const tutte = [...t.form.querySelectorAll(`input[name=${t.name}]`)], capo = t.form.querySelector(`input[data-tutti=${t.name}]`);
    if(capo){ const n = tutte.filter(i => i.checked).length; capo.checked = n === tutte.length; capo.indeterminate = n > 0 && n < tutte.length; }
  }
});
document.addEventListener("change", e => { if(e.target && e.target.id === "file-ordini") smistaFileAmway(e.target.files ? [...e.target.files] : []); });

/* ---- 11f. Il listino Amway (solo admin): prodotti a mano e aggiornamento dal PDF ----
   Il PDF si legge sul telefono con pdf.js (caricato solo qui, con il controllo d'integrità); non si salva.
   I prodotti usciti dal listino non si cancellano: diventano "non nel listino" e spariscono dalla ricerca. */
const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/";
const PDFJS_FILE = [["pdf.min.js", "sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e"],
                    ["pdf.worker.min.js", "sha384-SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2"]];
function caricaScript(src, integrity){
  return new Promise((ok, ko) => { const el = document.createElement("script");
    el.src = src; el.integrity = integrity; el.crossOrigin = "anonymous"; el.onload = ok; el.onerror = () => ko(new Error("pdfjs"));
    document.head.appendChild(el); });
}
/* il lettore e il suo "worker" nella pagina stessa (niente worker separati: la sicurezza della pagina non li permette) */
async function caricaPdfJs(){
  if(window.pdfjsLib && window.pdfjsWorker) return;
  for(const [f, h] of PDFJS_FILE) await caricaScript(PDFJS + f, h);
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.js";
}
const PREZZI_LISTINO = ["prezzo_cliente", "prezzo_partner", "vp"];
function rigaListino(p, attivo){ return { codice:p.codice, nome:String(p.nome).slice(0, 200), formato:(p.formato || "").slice(0, 80) || null,
  categoria:(p.categoria || "").slice(0, 120) || null, prezzo_cliente:numOrNull(p.prezzo_cliente), prezzo_partner:numOrNull(p.prezzo_partner),
  vp:numOrNull(p.vp), attivo }; }
function confrontaListino(prodotti){
  const ora = new Map(st.listino.map(x => [x.codice, x])), nelPdf = new Set(prodotti.map(p => p.codice));
  const nuovi = prodotti.filter(p => !ora.has(p.codice) || ora.get(p.codice).attivo === false);
  const cambiati = prodotti.filter(p => { const x = ora.get(p.codice);
    return x && x.attivo !== false && PREZZI_LISTINO.some(k => numOrNull(x[k]) !== numOrNull(p[k])); });
  const usciti = st.listino.filter(x => x.attivo !== false && !nelPdf.has(x.codice));
  return { prodotti, nuovi, cambiati, usciti };
}
async function leggiPdfListino(file){
  if(!file) return;
  st.errore = ""; st.occupato = true; render();
  try{
    await caricaPdfJs();
    const doc = await window.pdfjsLib.getDocument({ data:new Uint8Array(await file.arrayBuffer()), isEvalSupported:false, disableFontFace:true }).promise;
    const righe = [];
    for(let i = 1; i <= doc.numPages; i++){ const c = await (await doc.getPage(i)).getTextContent(); righe.push(...righePdf(c.items)); }
    const r = leggiListino(righe);
    if(r.prodotti.length < 50) throw new Error("non_listino");
    st.impListino = Object.assign(confrontaListino(r.prodotti), { dubbi:r.dubbi });
    st.sheet = "listino-pdf";
  }catch(e){
    st.errore = /pdfjs/.test(e.message) ? "Non riesco a caricare il lettore dei PDF: controlla la connessione e riprova."
      : e.message === "non_listino" ? "Questo PDF non sembra il listino prezzi Amway (non trovo le righe dei prodotti)."
      : "Non riesco a leggere il PDF.";
  }
  st.occupato = false; render();
}
function rigaProdotto(x){
  return `<li><button type="button" class="persona" data-act="prodotto-apri" data-codice="${esc(x.codice)}">
    <span class="grow"><b>${esc(x.nome)}</b>${x.attivo === false ? ` <span class="pill mini">non nel listino</span>` : ""}<br>
      <span class="small">${esc([x.codice, x.formato, x.prezzo_cliente != null ? prezzo(x.prezzo_cliente) : "", x.prezzo_partner != null ? "Partner " + prezzo(x.prezzo_partner) : "",
        x.vp != null ? num2(x.vp) + " VP" : ""].filter(Boolean).join(" · "))}</span></span><b>›</b></button></li>`;
}
function risultatiListino(q){
  const t = senzaAccenti(q || "");
  if(t.length < 2) return "";
  const l = st.listino.filter(x => senzaAccenti(x.codice + " " + x.nome).includes(t)).slice(0, 12);
  return l.length ? l.map(rigaProdotto).join("") : `<li class="muted small">Nessun prodotto così.</li>`;
}
function vSheetListino(s){
  if(s === "listino") return `<h2>Listino Amway</h2>
    <p class="small">${plur(st.listino.filter(x => x.attivo !== false).length, "prodotto", "prodotti")} nel listino. Lo vedono solo gli utenti dell'app;
      lo cambi solo tu. Prezzo al cliente, prezzo Partner e VP finiscono negli ordini dei clienti.</p>
    <input type="search" id="cerca-listino" class="cerca" placeholder="Cerca un prodotto (nome o codice)…" autocomplete="off" value="${esc(st.cercaListino || "")}">
    <ul class="persone" id="risultati-listino">${risultatiListino(st.cercaListino)}</ul>
    <div class="row" style="gap:8px;margin-top:12px">
      <button class="btn grow" data-act="prodotto-nuovo">+ Prodotto</button>
      <label class="btn primary grow">${st.occupato ? "Leggo il PDF…" : "Aggiorna dal PDF"}<input type="file" id="file-listino" accept=".pdf,application/pdf" hidden></label></div>
    <p class="nota">Aggiorna dal PDF: scegli il "Listino prezzi per l'incaricato" di Amway. Il file resta sul telefono; prima di cambiare
      qualcosa vedi cosa cambia.</p>
    ${st.errore ? `<p class="errore">${esc(st.errore)}</p>` : ""}
    <button class="btn ghost wide" style="margin-top:8px" data-act="chiudi">Chiudi</button>`;
  if(s === "prodotto"){
    const x = st.listino.find(y => y.codice === st.prodottoCodice) || {}, nuovo = !x.codice;
    const campo = (n, t, v, extra) => `<label class="field grow"><span>${t}</span><input name="${n}" value="${esc(v == null ? "" : String(v).replace(".", ","))}" ${extra || ""}></label>`;
    return `<h2>${nuovo ? "Un prodotto nuovo" : "Il prodotto"}</h2>
    <form data-form="prodotto" novalidate>
      ${campo("codice", "Codice Amway", x.codice, `inputmode="numeric" maxlength="10"${nuovo ? "" : " readonly"}`)}
      ${campo("nome", "Nome", x.nome, `maxlength="200"`)}
      <div class="row" style="gap:8px">${campo("formato", "Contenuto", x.formato, `maxlength="80" placeholder="es. 140 g"`)}
        ${campo("categoria", "Categoria", x.categoria, `maxlength="120"`)}</div>
      <div class="row" style="gap:8px">${campo("prezzo_cliente", "Prezzo al cliente €", x.prezzo_cliente, `inputmode="decimal"`)}
        ${campo("prezzo_partner", "Prezzo Partner €", x.prezzo_partner, `inputmode="decimal"`)}
        ${campo("vp", "VP", x.vp, `inputmode="decimal"`)}</div>
      <label class="check"><input type="checkbox" name="attivo"${x.attivo === false ? "" : " checked"}> Nel listino (si trova negli ordini)</label>
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="listino">Indietro</button><button class="btn primary grow">Salva</button></div>
    </form>`;
  }
  if(s === "listino-pdf" && st.impListino){
    const a = st.impListino, quanti = (l, n) => l.slice(0, n).map(p => esc(p.nome)).join(", ") + (l.length > n ? ` e altri ${l.length - n}` : "");
    const prima = new Map(st.listino.map(x => [x.codice, x]));
    return `<h2>Listino dal PDF</h2>
    <p class="small">${plur(a.prodotti.length, "prodotto letto", "prodotti letti")} nel PDF.</p>
    <form data-form="listino-pdf" novalidate>
      <div class="imp-sezione"><h3>Nuovi · ${a.nuovi.length}</h3>${a.nuovi.length ? `<p class="small">${quanti(a.nuovi, 12)}</p>` : ""}</div>
      <div class="imp-sezione"><h3>Prezzi cambiati · ${a.cambiati.length}</h3>${a.cambiati.length ? `<ul class="oggi">${a.cambiati.slice(0, 8).map(p => { const x = prima.get(p.codice);
        return `<li><span class="grow">${esc(p.nome)}<br><span class="small">${PREZZI_LISTINO.filter(k => numOrNull(x[k]) !== numOrNull(p[k])).map(k =>
          `${{ prezzo_cliente:"cliente", prezzo_partner:"Partner", vp:"VP" }[k]} ${x[k] != null ? (k === "vp" ? num2(x[k]) : prezzo(x[k])) : "–"} → ${p[k] != null ? (k === "vp" ? num2(p[k]) : prezzo(p[k])) : "–"}`).join(" · ")}</span></span></li>`; }).join("")}</ul>
        ${a.cambiati.length > 8 ? `<p class="small">e altri ${a.cambiati.length - 8}</p>` : ""}` : ""}</div>
      ${a.usciti.length ? `<div class="imp-sezione"><h3>Non più nel listino · ${a.usciti.length}</h3>
        <p class="small">Spariscono dalla ricerca dei nuovi ordini (restano negli ordini già fatti). Togli la spunta a chi vuoi tenere.</p>
        <div class="scelte">${a.usciti.map(x => `<label><input type="checkbox" name="esce" value="${esc(x.codice)}" checked><span>${esc(x.nome)}<br><span class="small">${esc(x.codice)}</span></span></label>`).join("")}</div></div>` : ""}
      ${a.dubbi.length ? `<p class="nota">${plur(a.dubbi.length, "riga non letta", "righe non lette")} (senza prezzi): controllale nel PDF.</p>` : ""}
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="listino">Annulla</button>
        <button class="btn primary grow">Aggiorna il listino</button></div>
    </form>`;
  }
  return "";
}

Object.assign(AZIONI, {
  listino(){ st.errore = ""; st.impListino = null; st.sheet = "listino"; render(); },
  "prodotto-nuovo"(){ st.prodottoCodice = null; st.errore = ""; st.sheet = "prodotto"; render(); },
  "prodotto-apri"(el){ st.prodottoCodice = el.dataset.codice; st.errore = ""; st.sheet = "prodotto"; render(); }
});
Object.assign(MODULI, {
  async prodotto(f){
    const prezzo = n => { const v = f[n].value.trim(); return v ? numIt(v) : null; };
    const x = { codice:f.codice.value.replace(/\D/g, ""), nome:f.nome.value.trim(), formato:f.formato.value.trim(), categoria:f.categoria.value.trim(),
      prezzo_cliente:prezzo("prezzo_cliente"), prezzo_partner:prezzo("prezzo_partner"), vp:prezzo("vp") };
    if(!/^\d{4,10}$/.test(x.codice)){ mostraErroreForm(f, "Il codice Amway è fatto di cifre (es. 121576)."); return; }
    if(!x.nome){ mostraErroreForm(f, "Scrivi il nome del prodotto."); return; }
    if(PREZZI_LISTINO.some(k => x[k] != null && !(x[k] >= 0))){ mostraErroreForm(f, "Controlla i prezzi e i VP (es. 87,66)."); return; }
    if(!st.prodottoCodice && st.listino.some(y => y.codice === x.codice)){ mostraErroreForm(f, "Questo codice è già nel listino: cercalo e modificalo."); return; }
    try{
      await api.salvaListino([rigaListino(x, f.attivo.checked)]);
      await caricaListino(); st.cercaListino = x.nome; st.sheet = "listino"; render(); toast("Prodotto salvato");
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async "listino-pdf"(f){
    const a = st.impListino, escono = new Set([...f.querySelectorAll("input[name=esce]:checked")].map(i => i.value));
    const righe = a.prodotti.map(p => rigaListino(p, true)).concat(a.usciti.filter(x => escono.has(x.codice)).map(x => rigaListino(x, false)));
    st.occupato = true;
    try{
      for(let i = 0; i < righe.length; i += 500) await api.salvaListino(righe.slice(i, i + 500));
      st.occupato = false; st.impListino = null;
      await caricaListino(); st.sheet = "listino"; render();
      toast(`Listino aggiornato: ${plur(a.nuovi.length, "nuovo", "nuovi")}, ${plur(a.cambiati.length, "prezzo cambiato", "prezzi cambiati")}`);
    }catch(e){ st.occupato = false; mostraErroreForm(f, messaggio(e)); }
  }
});
document.addEventListener("change", e => { if(e.target && e.target.id === "file-listino") leggiPdfListino(e.target.files && e.target.files[0]); });
document.addEventListener("input", e => {
  if(e.target && e.target.id === "cerca-listino"){ st.cercaListino = e.target.value; const u = document.getElementById("risultati-listino"); if(u) u.innerHTML = risultatiListino(e.target.value); }
});

/* ---- 11h. I miei ordini (034, 063): le bozze d'ordine e lo storico, solo miei ----
   Le bozze (anche più di una, con un nome e un cliente facoltativi) restano nel database finché non le confermo: allora
   passano nello storico «I miei ordini» con la data, senza VP nel mese (i VP sono solo quelli della mappa Amway). Con un
   cliente, l'ordine entra anche nella sua scheda. Dallo storico si rifà un ordine (in una bozza nuova) o lo si toglie. */
async function caricaOrdiniMiei(){
  try{
    const [ordini, righe] = await Promise.all([api.ordiniMiei(), api.righeMie()]);
    st.mieiOrdini = ordini || []; st.mieRighe = righe || [];
  }catch(e){ st.mieiOrdini = st.mieiOrdini || []; st.mieRighe = st.mieRighe || []; }
}
function bozze(){ return (st.mieiOrdini || []).filter(o => o.stato === "bozza")
  .sort((a, b) => String(a.creato_il || "") < String(b.creato_il || "") ? 1 : -1); }
/* la bozza aperta */
function bozzaMia(){ return bozze().find(o => o.id === st.bozzaId) || null; }
function nomeBozza(o){ return o.nome || `Bozza del ${dataIt(fmtGiorno.format(new Date(o.creato_il || Date.now())))}`; }
function nomePersona(id){ const p = id && (st.persone || []).find(x => x.id === id); return p ? p.nome : ""; }
function clientiPerBozza(){ return (st.persone || []).filter(p => p.esito === "cliente").sort((a, b) => a.nome.localeCompare(b.nome)); }
/* la stima per la chiusura del mese: VP della mappa + VP della bozza (non conta finché non arriva la mappa) */
function stimaBozza(t){
  const m = meseDi(oggi()), v = vpMese(m), obj = Number(st.goalMese.obiettivo_vp) || 0, nota = `<p class="small">stima: non conta finché non arriva la mappa</p>`;
  if(v == null) return `<div class="stima-bozza"><p>Con questa bozza: <b>${num2(t.vp)} VP</b></p>
    <p class="small">${esc(testoMappa(m, null).replace(/^./, c => c.toUpperCase()))}</p>${nota}</div>`;
  const tot = Math.round((v + t.vp) * 100) / 100, manca = Math.round((obj - tot) * 100) / 100;
  return `<div class="stima-bozza"><p>Con questa bozza arriveresti a <b>${num(tot)} VP</b></p>
    <p class="small">${num(v)} VP della ${esc(testoMappa(m))} + ${num2(t.vp)} VP della bozza</p>
    ${obj ? `<p>${manca > 0 ? `ti mancherebbero <b>${num(manca)} VP</b>` : "obiettivo del mese raggiunto ✓"}</p>` : ""}${nota}</div>`;
}
function righeMie(oid){ return (st.mieRighe || []).filter(r => r.ordine_id === oid).sort((a, b) => a.nome < b.nome ? -1 : 1); }
function storicoMio(){ return (st.mieiOrdini || []).filter(o => o.stato === "confermato")
  .sort((a, b) => a.data < b.data ? 1 : a.data > b.data ? -1 : a.confermato_il < b.confermato_il ? 1 : -1); }
function totaliMiei(righe){
  const t = { vp:0, partner:0, pubblico:0 };
  for(const r of righe){ const q = Number(r.quantita) || 0;
    t.vp += (Number(r.vp) || 0) * q; t.partner += (Number(r.prezzo_partner) || 0) * q; t.pubblico += (Number(r.prezzo_cliente) || 0) * q; }
  return t;
}
function testoPrezzi(x){ return `${num2(x.vp)} VP · Partner ${prezzo(x.partner)} · Pubblico ${prezzo(x.pubblico)}`; }
function testoTotaliMiei(t){ return `<b>${num2(t.vp)}</b> VP · Partner <b>${prezzo(t.partner)}</b> · Pubblico <b>${prezzo(t.pubblico)}</b>`; }
function prezziRiga(r){ return { vp:Number(r.vp) || 0, partner:Number(r.prezzo_partner) || 0, pubblico:Number(r.prezzo_cliente) || 0 }; }
function prodotti(n){ return plur(n, "prodotto", "prodotti"); }

/* «Le mie bozze» (063): l'elenco, con nome, cliente, totale VP e prezzo; «+ Nuova bozza» */
function vBozze(){
  const l = bozze();
  return `<div id="le-mie-bozze">
    <h2>Le mie bozze</h2>
    <p class="small con-aiuto" style="margin:2px 0 10px"><span>Preparano gli ordini e la chiusura del mese. Non cambiano i VP: arrivano dalla mappa Amway.</span>${aiutoBtn("vp-bozze")}</p>
    ${aiutoVp("vp-bozze")}
    <button class="btn primary wide" data-act="bozza-nuova">+ Nuova bozza</button>
    ${l.length ? `<ul class="righe-ordine elenco-bozze" style="margin-top:8px">${l.map(o => { const r = righeMie(o.id), t = totaliMiei(r);
      return `<li><button type="button" class="apri-mio" data-act="bozza-apri" data-id="${esc(o.id)}"><b>${esc(nomeBozza(o))}</b><br>
        <span class="small">${[nomePersona(o.persona_id) ? esc(nomePersona(o.persona_id)) : "", r.length ? `${prodotti(r.length)} · ${num2(t.vp)} VP · Partner ${prezzo(t.partner)}` : "vuota"]
          .filter(Boolean).join(" · ")}</span></button><span class="fr" aria-hidden="true">›</span></li>`; }).join("")}</ul>`
      : `<p class="muted" style="margin:10px 0 0">Ancora nessuna bozza.</p>`}
    <p class="small" style="margin:8px 0 0">Le bozze le vedi solo tu.</p>
    <button class="btn ghost wide" style="margin-top:12px" data-act="ordini">Indietro</button>
  </div>`;
}
/* una bozza aperta: nome e cliente (facoltativi), i prodotti, la stima del mese, Togli e Conferma */
function vBozzaOrdine(){
  const b = bozzaMia();
  if(!b) return vBozze();
  const righe = righeMie(b.id), t = totaliMiei(righe), clienti = clientiPerBozza();
  return `<div id="bozza-ordine">
    <div class="spread"><div><h2>${esc(nomeBozza(b))}</h2>
      <p class="small" style="margin:2px 0 0">${righe.length ? prodotti(righe.length) : "Vuota"}</p></div>
      ${righe.length ? `<span class="pill">Salvata</span>` : ""}</div>
    <label class="field"><span>Nome (facoltativo)</span><input id="bozza-nome" type="text" maxlength="60" autocomplete="off" value="${esc(b.nome || "")}" placeholder="es. Ordine di fine mese"></label>
    <label class="field"><span>Per un cliente (facoltativo)</span><select id="bozza-cliente">
      <option value="">Nessuno: è per me</option>
      ${clienti.map(c => `<option value="${esc(c.id)}"${c.id === b.persona_id ? " selected" : ""}>${esc(c.nome)}</option>`).join("")}</select></label>
    <input type="search" id="cerca-mio" class="cerca" style="margin-top:10px" placeholder="Cerca un prodotto (nome o codice)…" autocomplete="off" value="${esc(st.cercaMio || "")}">
    <ul class="risultati-prodotto" id="risultati-mio">${risultatiMio(st.cercaMio)}</ul>
    ${righe.length ? `<ul class="righe-ordine" style="margin-top:6px">${righe.map(r => `<li>
      <span class="grow"><b>${esc(r.nome)}</b><br><span class="small">${testoPrezzi(prezziRiga(r))}</span></span>
      <span class="qta"><button type="button" class="btn small ghost" data-act="mio-meno" data-id="${esc(r.id)}" aria-label="Uno in meno">−</button><b>${r.quantita}</b>
        <button type="button" class="btn small ghost" data-act="mio-piu" data-id="${esc(r.id)}" aria-label="Uno in più">+</button></span></li>`).join("")}</ul>
    <p class="tot-mio" style="margin:8px 0 0">${testoTotaliMiei(t)}</p>
    ${stimaBozza(t)}` : ""}
    <div class="row" style="margin-top:10px;gap:8px"><button class="btn small grow" data-act="mio-svuota">Togli la bozza</button>
      ${righe.length ? `<button class="btn small primary grow" data-act="mio-conferma">Conferma ordine</button>` : ""}</div>
    <p class="small" style="margin:8px 0 0">La bozza la vedi solo tu.</p>
    <button class="btn ghost wide" style="margin-top:12px" data-act="apri-bozze">Le mie bozze</button>
  </div>`;
}
function risultatiMio(q){
  const t = senzaAccenti(q || "");
  if(t.length < 2) return "";
  const cat = st.listino.filter(r => r.attivo !== false && senzaAccenti(r.codice + " " + r.nome).includes(t)).slice(0, 8);
  if(!cat.length) return `<li class="small muted">Nessun prodotto del listino con «${esc(q.trim())}».</li>`;
  return cat.map(r => `<li><button type="button" class="persona" data-act="mio-aggiungi" data-codice="${esc(r.codice)}">
      <span class="grow">${esc(r.nome)}${r.formato ? ` (${esc(r.formato)})` : ""}<br><span class="small">${esc(r.codice)} · ${testoPrezzi({ vp:Number(r.vp) || 0,
        partner:Number(r.prezzo_partner) || 0, pubblico:Number(r.prezzo_cliente) || 0 })}</span></span><b>+</b></button></li>`).join("");
}
function vMieiOrdini(){
  const lista = storicoMio();
  const tutti = st.mieiTutti || lista.length <= 5, vedi = tutti ? lista : lista.slice(0, 5);
  const indietro = `<button class="btn ghost wide" style="margin-top:12px" data-act="ordini">Indietro</button>`;
  if(!lista.length) return `<div id="miei-ordini"><h2>I miei ordini</h2>
    <p class="muted">Ancora nessun ordine confermato dalle tue bozze.</p>${indietro}</div>`;
  return `<div id="miei-ordini">
    <h2>I miei ordini</h2>
    <ul class="righe-ordine" style="margin-top:6px">${vedi.map(o => { const righe = righeMie(o.id), t = totaliMiei(righe), aperto = st.mioAperto === o.id;
      return `<li style="flex-wrap:wrap">
      <button type="button" class="apri-mio" data-act="mio-apri" data-id="${esc(o.id)}" aria-expanded="${aperto}">
        <b>${esc(dataIt(o.data))}</b>${o.nome ? ` · ${esc(o.nome)}` : ""} · <b class="num">${num2(o.vp != null ? o.vp : t.vp)} VP</b><br>
        <span class="small">${nomePersona(o.persona_id) ? `${esc(nomePersona(o.persona_id))} · ` : ""}${prodotti(righe.length)} · Partner ${prezzo(t.partner)} · Pubblico ${prezzo(t.pubblico)}</span></button>
      <button type="button" class="btn small ghost" data-act="mio-rifai" data-id="${esc(o.id)}">Rifai</button>
      <button type="button" class="btn small ghost" data-act="mio-togli" data-id="${esc(o.id)}" aria-label="Togli l'ordine del ${esc(dataIt(o.data))}">×</button>
      ${aperto ? `<ul class="small" style="flex-basis:100%;margin:4px 0 0;padding-left:18px">${righe.map(r =>
        `<li style="display:list-item;border:0;padding:2px 0">${r.quantita} × ${esc(r.nome)} · ${testoPrezzi(prezziRiga(r))}</li>`).join("")}</ul>` : ""}
    </li>`; }).join("")}</ul>
    ${tutti ? "" : `<button class="btn small ghost wide" style="margin-top:8px" data-act="miei-tutti">Tutti gli ordini (${lista.length})</button>`}
    ${indietro}
  </div>`;
}
/* Il foglio «Ordini» (+ Ordine nella barra in basso, 063): le mie bozze, i miei ordini e gli ordini dal sito Amway.
   Nessun modo di scrivere i VP a mano: i VP del mese sono quelli della mappa. */
function vOrdini(){
  const m = meseDi(oggi()), v = vpMese(m), nb = bozze().length, lista = storicoMio();
  const scelta = (act, titolo, sotto) => `<button class="scelta-ordini" data-act="${act}"><span class="grow"><b>${titolo}</b>
    <span class="small">${sotto}</span></span><span class="fr" aria-hidden="true">›</span></button>`;
  return `<h2>Ordini</h2>
    <p class="small con-aiuto" style="margin:2px 0 0"><span>${nomeMese(m).replace(/^./, x => x.toUpperCase())} · ${v == null ? esc(testoMappa(m)) : `${num(v)} VP · ${esc(testoMappa(m))}`}</span>${aiutoBtn("vp-ordini")}</p>
    ${aiutoVp("vp-ordini")}
    <div class="scelte-ordini">
      ${scelta("apri-bozze", "Le mie bozze", nb ? plur(nb, "bozza", "bozze") : "Prepara gli ordini con i prodotti del listino")}
      ${scelta("apri-miei", "I miei ordini", lista.length ? `${plur(lista.length, "ordine", "ordini")} · l'ultimo il ${dataIt(lista[0].data)}` : "Ancora nessuno")}
      <label class="scelta-ordini"><span class="grow"><b>Ordini dal sito Amway</b>
        <span class="small">Mappa, ordini e clienti: i file CSV scaricati dal sito Amway</span></span><span class="fr" aria-hidden="true">›</span>
        <input type="file" class="file-amway" accept=".csv,text/csv,text/comma-separated-values" multiple hidden></label>
    </div>
    <button class="btn ghost wide" style="margin-top:12px" data-act="chiudi">Chiudi</button>`;
}
/* 063: confermato, l'ordine va nello storico; i VP arrivano solo dalla mappa */
const TESTO_CONFERMA_MIO = "L'ordine va nello storico «I miei ordini». Non cambia i VP del mese: arrivano con la mappa Amway.";
function vSheetMiei(s){
  if(s === "importa-amway") return vImportaAmway();
  if(s === "ordini") return vOrdini();
  if(s === "bozza") return vBozzaOrdine();
  if(s === "bozze") return vBozze();
  if(s === "miei") return vMieiOrdini();
  if(s === "conferma-mio"){
    const b = bozzaMia(); if(!b) return "";
    const righe = righeMie(b.id), t = totaliMiei(righe), cli = nomePersona(b.persona_id);
    return `<h2>Confermi l'ordine?</h2>
    <p class="small"><b>${esc(nomeBozza(b))}</b> · ${prodotti(righe.length)} · ${testoTotaliMiei(t)}</p>
    <form data-form="conferma-mio" novalidate>
      <label class="field"><span>Data dell'ordine</span><input type="date" name="data" max="${oggi()}" value="${esc(st.dataMio || oggi())}"></label>
      <p class="small" id="testo-conferma-mio">${TESTO_CONFERMA_MIO}${cli ? ` Entra anche nella scheda di ${esc(cli)}.` : ""}</p>
      ${st.errore ? `<p class="errore">${esc(st.errore)}</p>` : ""}
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="bozza-apri" data-id="${esc(b.id)}">Indietro</button><button class="btn primary grow">Conferma</button></div>
    </form>`;
  }
  if(s === "togli-mio"){
    const o = (st.mieiOrdini || []).find(x => x.id === st.mioDaTogliere); if(!o) return "";
    const righe = righeMie(o.id), vp = o.vp != null ? Number(o.vp) : totaliMiei(righe).vp;
    return `<h2>Togli l'ordine del ${esc(dataIt(o.data))}?</h2>
    <p class="small">${prodotti(righe.length)} · ${num2(vp)} VP. I VP del mese non cambiano: sono quelli della mappa Amway.${o.ordine_cliente_id && nomePersona(o.persona_id)
      ? ` Lo togli anche dalla scheda di ${esc(nomePersona(o.persona_id))}.` : ""}</p>
    ${st.errore ? `<p class="errore">${esc(st.errore)}</p>` : ""}
    <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="apri-miei">Indietro</button>
      <button class="btn primary grow" data-act="mio-togli-ok">Togli</button></div>`;
  }
  return "";
}
/* aggiungo un prodotto (o ne aumento la quantità) nella bozza, creandola se non c'è */
/* una bozza nuova, vuota, che diventa quella aperta */
async function nuovaBozzaMia(campi){
  const id = uuid(); await api.nuovaBozzaMia(id, campi);
  const b = Object.assign({ id, stato:"bozza", data:oggi(), nome:null, persona_id:null, creato_il:new Date().toISOString() }, campi || {});
  st.mieiOrdini.push(b); st.bozzaId = id; return b;
}
async function aggiungiMio(c, quantita){
  let b = bozzaMia();
  if(!b) b = await nuovaBozzaMia();
  const r = righeMie(b.id).find(x => x.codice === c.codice);
  if(r){ const qn = Math.min(99, r.quantita + quantita); await api.quantitaMia(r.id, qn); r.quantita = qn; return; }
  const riga = { id:uuid(), ordine_id:b.id, codice:c.codice, nome:String(c.nome).slice(0, 160), quantita:Math.min(99, quantita),
    vp:numOrNull(c.vp), prezzo_partner:numOrNull(c.prezzo_partner), prezzo_cliente:numOrNull(c.prezzo_cliente) };
  await api.nuovaRigaMia(riga);
  st.mieRighe.push(riga);
}
Object.assign(AZIONI, {
  ordini(){ st.errore = null; st.sheet = "ordini"; render(); },
  "apri-bozze"(){ st.errore = null; st.cercaMio = ""; st.sheet = "bozze"; render(); },
  "apri-bozza"(){ st.errore = null; st.sheet = "bozze"; render(); },
  "bozza-apri"(el){ st.errore = null; st.bozzaId = el.dataset.id; st.cercaMio = ""; st.sheet = "bozza"; render(); },
  async "bozza-nuova"(){
    try{ await nuovaBozzaMia(); st.cercaMio = ""; st.sheet = "bozza"; render(); }catch(e){ toast(messaggio(e)); } },
  "apri-miei"(){ st.errore = null; st.sheet = "miei"; render(); },
  "apri-tappa"(){ st.tappaAperta = !st.tappaAperta; render(); },
  "apri-diario"(){ st.diarioAperto = !st.diarioAperto; render(); },
  "apri-mese"(){ st.meseAperto = !st.meseAperto; render(); },
  "apri-qualificate"(){ st.qualificateAperte = !st.qualificateAperte; render(); },
  "apri-dopo"(){ st.dopoAperto = !st.dopoAperto; render(); },
  /* «La prossima cosa»: Lista → la scheda con «Segna un passo» aperto; cliente → la sua scheda. «Più tardi» → nuova data */
  "prossima-fatto"(el){ const cli = el.dataset.k === "cliente";
    daOggi(); st.vista = "persone"; st.sezPersone = cli ? "clienti" : "lista"; st.invitoId = null; st.personaId = el.dataset.id;
    if(!cli){ st.passoTipo = null; st.errore = ""; st.sheet = "passo"; }
    render(); window.scrollTo(0, 0); },
  async "mio-aggiungi"(el){
    const r = st.listino.find(x => x.codice === el.dataset.codice);
    if(!r) return;
    try{ await aggiungiMio({ codice:r.codice, nome:r.nome + (r.formato ? ` (${r.formato})` : ""), vp:r.vp, prezzo_partner:r.prezzo_partner,
      prezzo_cliente:r.prezzo_cliente }, 1); st.cercaMio = ""; render(); }
    catch(e){ toast(messaggio(e)); }
  },
  async "mio-piu"(el){ const r = st.mieRighe.find(x => x.id === el.dataset.id); if(!r || r.quantita >= 99) return;
    try{ await api.quantitaMia(r.id, r.quantita + 1); r.quantita++; render(); }catch(e){ toast(messaggio(e)); } },
  async "mio-meno"(el){ const r = st.mieRighe.find(x => x.id === el.dataset.id); if(!r) return;
    try{
      if(r.quantita > 1){ await api.quantitaMia(r.id, r.quantita - 1); r.quantita--; }
      else { await api.togliRigaMia(r.id); st.mieRighe = st.mieRighe.filter(x => x.id !== r.id); }
      render();
    }catch(e){ toast(messaggio(e)); } },
  async "mio-svuota"(){ const b = bozzaMia(); if(!b) return;
    try{ await api.togliOrdineMio(b.id); st.mieiOrdini = st.mieiOrdini.filter(x => x.id !== b.id); st.mieRighe = st.mieRighe.filter(x => x.ordine_id !== b.id);
      st.bozzaId = null; st.sheet = "bozze"; render(); toast("Bozza tolta"); }catch(e){ toast(messaggio(e)); } },
  "mio-conferma"(){ st.dataMio = oggi(); st.errore = null; st.sheet = "conferma-mio"; render(); },
  "mio-apri"(el){ st.mioAperto = st.mioAperto === el.dataset.id ? null : el.dataset.id; render(); },
  "miei-tutti"(){ st.mieiTutti = true; render(); },
  /* «Rifai»: una bozza nuova con gli stessi prodotti e quantità */
  async "mio-rifai"(el){
    try{ const righe = righeMie(el.dataset.id); await nuovaBozzaMia();
      for(const r of righe) await aggiungiMio(r, r.quantita);
      st.cercaMio = ""; st.sheet = "bozza"; render(); toast("Nuova bozza con gli stessi prodotti"); }
    catch(e){ await caricaOrdiniMiei(); render(); toast(messaggio(e)); }
  },
  "mio-togli"(el){ st.mioDaTogliere = el.dataset.id; st.errore = null; st.sheet = "togli-mio"; render(); },
  async "mio-togli-ok"(){
    const o = st.mieiOrdini.find(x => x.id === st.mioDaTogliere); if(!o) return;
    try{
      /* 063: l'ordine non ha VP nel mese; se è anche nella scheda di un cliente, si toglie anche da lì */
      if(o.ordine_cliente_id){ await api.cancellaOrdine(o.ordine_cliente_id);
        st.ordini = (st.ordini || []).filter(x => x.id !== o.ordine_cliente_id); st.righe = (st.righe || []).filter(x => x.ordine_id !== o.ordine_cliente_id); }
      await api.togliOrdineMio(o.id);
      st.mieiOrdini = st.mieiOrdini.filter(x => x.id !== o.id); st.mieRighe = st.mieRighe.filter(x => x.ordine_id !== o.id);
      st.sheet = "miei"; render(); toast("Ordine tolto");
    }catch(e){ st.errore = messaggio(e); render(); }
  }
});
Object.assign(MODULI, {
  async "conferma-mio"(f){
    const b = bozzaMia(); if(!b) return;
    const data = f.data.value || oggi();
    /* 063: nessun limite di mese chiuso (le mappe dei mesi passati non cambiano); solo non nel futuro */
    if(data > oggi()){ mostraErroreForm(f, MESSAGGI_ERRORE.data_non_valida); return; }
    try{
      const o = await api.confermaOrdine(b.id, data);
      Object.assign(b, o); st.bozzaId = null;
      /* con un cliente l'ordine è anche nella sua scheda (vale per il promemoria del riordino) */
      if(o.ordine_cliente_id) await caricaClienti();
      const cli = o.ordine_cliente_id ? nomePersona(o.persona_id) : "";
      st.sheet = "miei"; render(); toast(cli ? `Ordine confermato: nello storico e nella scheda di ${nomeSaluto(cli)}` : "Ordine confermato: è nello storico");
    }catch(e){ mostraErroreForm(f, messaggio(e)); }
  }
});
/* nome e cliente della bozza aperta: si salvano appena cambiano */
document.addEventListener("change", async e => {
  const t = e.target, b = bozzaMia();
  if(!t || !b || (t.id !== "bozza-nome" && t.id !== "bozza-cliente")) return;
  const campi = t.id === "bozza-nome" ? { nome:t.value.trim().slice(0, 60) || null } : { persona_id:t.value || null };
  try{ await api.aggiornaBozzaMia(b.id, campi); Object.assign(b, campi); render(); toast(t.id === "bozza-nome" ? "Nome della bozza salvato" : "Cliente della bozza salvato"); }
  catch(e2){ toast(messaggio(e2)); }
});
document.addEventListener("input", e => {
  const t = e.target;
  if(t && t.id === "cerca-mio"){ st.cercaMio = t.value; const u = document.getElementById("risultati-mio"); if(u) u.innerHTML = risultatiMio(t.value); }
  if(t && t.name === "data" && t.closest && t.closest('[data-form="conferma-mio"]')){
    st.dataMio = t.value; const b = bozzaMia(), p = document.getElementById("testo-conferma-mio");
    if(b && p && t.value) p.textContent = TESTO_CONFERMA_MIO + (nomePersona(b.persona_id) ? ` Entra anche nella scheda di ${nomePersona(b.persona_id)}.` : "");
  }
});

/* ---- 11i. Verifica (ex Guida per l'azione, 035): la tabella «Stabilità» di Cum Laude 21 e le abitudini, con «La mia
   analisi» in fondo. Sta in «Verifica», in cima a Io: la pagina di tutti i giorni resta senza consigli. «Il tuo piano» e
   «Cosa fare adesso» sono stati tolti (consegna 3 del piano Io); Seguimi e Condividi sono nel Profilo.
   I numeri vengono da quello che il partner compila nell'app; obiettivi delle abitudini e spunte sono solo suoi. */
/* la tabella «Verifica la tua attività - Stabilità» di Cum Laude 21 (044): livelli e soglie stanno nelle impostazioni
   (chiave stabilita_cl21), così si aggiornano se Cum Laude 21 li cambia. Le ultime tre righe le scrive il partner. */
const STABILITA_SCRITTI = ["app_cl21", "training_day", "convention"];
function stabilitaCl21(){
  const v = cfg("stabilita_cl21");
  if(!v || !Array.isArray(v.livelli) || !Array.isArray(v.righe) || !v.livelli.length) return null;
  return { livelli:v.livelli.map(Number), righe:v.righe.map(r => ({ k:r.k, nome:r.nome, soglie:(r.soglie || []).map(Number),
    scritto:STABILITA_SCRITTI.includes(r.k) })) };
}
const ABITUDINI = {
  followup:{ nome:"Follow-up", base:5, spiega:"(risentire chi ha visto il piano, per rispondere alle sue domande e capire se vuole partire)" },
  formazione:{ nome:"Formazione", base:5, spiega:"15 minuti, un audio o 10 pagine di un libro. Eventi e audio consigliati: apri l'app CumLaude21.", giorni:true },
  sponsor:{ nome:"Chiamata con il tuo sponsor", base:1, spiega:"", giorni:true } };
async function caricaGuida(){
  /* la serie (consegna 5) guarda fino a un anno indietro: le attività di prima della settimana in corso si chiedono una volta */
  try{ st.attSerie = await api.activities(st.profilo.id, piuGiorni(settimana(), -7 * SERIE_SETTIMANE)) || []; }catch(e){ st.attSerie = st.attSerie || []; }
  st.guida = st.guida || { conteggi:{}, cl21:{}, obiettivi:new Map(), fatti:[] };
  try{
    const [c, n, o, f, mesi] = await Promise.all([api.guidaConteggi(primoDelMese()), api.numeriCl21(), api.guidaObiettivi(),
      api.guidaFatti(piuGiorni(settimana(), -7 * Math.max(SETTIMANE_INDIETRO, SERIE_SETTIMANE))), api.mioReport(st.profilo.id, piuMesi(primoDelMese(), -24))]);
    /* la Stabilità parte dal mese in corso; i mesi prima si scelgono con le frecce (i loro conteggi si chiedono allora) */
    const m0 = meseDi(oggi()); st.verificaMese = null;
    st.guida = { conteggi:c || {}, conteggiMesi:{ [m0]:c || {} }, reportMesi:new Map((mesi || []).map(r => [meseDi(r.mese), r])),
      cl21:(n || [])[0] || {}, obiettivi:new Map((o || []).map(x => [x.chiave, Number(x.a_settimana)])), fatti:f || [] };
  }catch(e){}
  try{
    const [sg, gg] = await Promise.all([api.seguimi(), api.seguimiGiorni(piuGiorni(oggi(), -30))]);
    st.seguimi = (sg || [])[0] || { attivo:false, condividi:false }; st.seguimiGiorni = gg || [];
  }catch(e){}
}
function obiettivoAbitudine(k){ const v = st.guida.obiettivi.get(k); return v != null ? v : abitudineSpenta(k) ? 0 : ABITUDINI[k].base; }
/* scheda Oggi semplice, punto 1: chi all'ingresso ha dichiarato dal 15% in su (compreso) parte con formazione e chiamata con
   lo sponsor spente (obiettivo 0) finché non le riaccende dal Profilo. Nessun dato nel database: è il valore di partenza;
   l'interruttore del Profilo salva gli obiettivi come sempre (guida_obiettivi). */
const ABITUDINI_SEGUIMI = ["formazione", "sponsor"];
function abitudineSpenta(k){ return ABITUDINI_SEGUIMI.includes(k) && (percentualeDichiarata(st.profilo) || 0) >= 15; }
function abitudiniAccese(){ return ABITUDINI_SEGUIMI.some(k => obiettivoAbitudine(k) > 0); }
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { obiettivoAbitudine });
function fattoIl(k, g){ return st.guida.fatti.some(x => x.chiave === k && x.giorno === g); }
function settimanaGiorni(spost){ const l = piuGiorni(settimana(), 7 * (spost || 0)); return [0, 1, 2, 3, 4, 5, 6].map(i => piuGiorni(l, i)); }
const SETTIMANE_INDIETRO = 8;   // formazione e sponsor si possono spuntare anche nelle settimane prima (mai nel futuro)
function vSezioniIo(){
  const b = (k, t) => `<button class="btn small${(st.sezIo || "giorno") === k ? " on" : ""}" data-act="sez-io" data-sez="${k}" aria-pressed="${(st.sezIo || "giorno") === k}">${t}</button>`;
  return `<div class="row scelte-rapide sezioni-io" style="gap:6px">${b("giorno", "Il mio giorno")}${b("guida", "Il mio mese")}</div>`;
}
const STAB_MESI_INDIETRO = 12;
function vGuidaStabilita(){
  const t = stabilitaCl21(), g = st.guida, m0 = meseDi(oggi()), mese = st.verificaMese || m0, inCorso = mese === m0;
  const testa = `<span class="con-aiuto"><span class="eyebrow">Stabilità della tua rete · tabella CL21</span>${aiutoBtn("stabilita")}</span>
    ${aiutoTesto("stabilita", `La percentuale la raggiungi con il fatturato (i VP). Questa è la tabella «Verifica la tua attività -
      Stabilità» di Cum Laude 21: numeri frutto di 40 anni di esperienza, che per ogni livello dicono cosa serve per mantenere
      nel tempo la qualifica raggiunta. Non fanno arrivare alla percentuale: dicono se la rete la regge. Si parte dal mese in corso, con i numeri di adesso; con le frecce accanto al mese guardi i mesi prima (il riepilogo di tutto l'anno è in «La mia analisi»). Verde: il livello è sostenuto. Pesca: il livello l'hai raggiunto con il fatturato, ma la rete non lo sostiene
      ancora. Chiaro: i livelli sopra quello raggiunto. Nuovi iscritti e codici oltre 200 VP vengono dalle mappe importate; app
      CumLaude21, Training Day e Convention li scrivi tu (tocca il numero): per Training Day e Convention vale l'ultimo evento.`)}`;
  if(!t) return `<div class="card guida-stabilita">${testa}<p class="small muted" style="margin:0">I riferimenti della tabella non sono ancora caricati.</p></div>`;
  const L = t.livelli, c = (g.conteggiMesi || {})[mese] || (inCorso ? g.conteggi : null) || {}, w = g.cl21 || {};
  /* la percentuale del mese: dalla mappa del mese, se c'è */
  const rep = (g.reportMesi || new Map()).get(mese);
  const pct = rep ? (rep.percentuale != null ? Number(rep.percentuale) : percentualeDa(Number(rep.vpg) || 0)) : inCorso ? Number(numeriMese(mese).percentuale) || 0 : 0;
  const raggiunto = L.reduce((x, l, j) => pct >= l ? j : x, -1);
  const val = r => Number(r.scritto ? w[r.k] : c[r.k]) || 0;
  /* i codici oltre 200 VP vengono solo dalle mappe: senza una mappa del mese non si contano */
  const senzaMappa = (r, x) => r.k === "oltre_200" && x.con_mappa === false;
  const ATTESA_MAPPA = "disponibile dopo l'import della mappa";
  /* un numero che manca (mappa non ancora importata, o da scrivere a mano) resta neutro e non entra in «Per sostenere» */
  const daInserire = r => r.scritto && w[r.k] == null;
  const ignoto = r => senzaMappa(r, c) || daInserire(r);
  /* la rete è solida fino al livello più alto sostenuto in tutte le righe (e in tutti i livelli sotto) */
  const solida = L.reduce((x, l, j) => x === j - 1 && t.righe.every(r => val(r) >= r.soglie[j]) ? j : x, -1);
  const regge = raggiunto >= 0 && solida >= raggiunto;
  const nomeMese = m => { const s = MESI[Number(m.slice(5)) - 1]; return s[0].toUpperCase() + s.slice(1) + " " + m.slice(0, 4); };
  /* verde ✓ sostenuto, pesca ! raggiunto col fatturato ma non sostenuto; sopra il livello raggiunto chiaro (✓ se il numero c'è già) */
  const stato = (r, j) => ignoto(r) ? "" : j > raggiunto ? (val(r) >= r.soglie[j] ? "sopra" : "") : val(r) >= r.soglie[j] ? "ok" : "att";
  const segno = { ok:"✓", att:"!", sopra:"✓" };
  const tuo = r => r.scritto ? `<button class="campo-cl21" data-act="guida-cl21" aria-label="${esc(r.nome)}: scrivi il numero">${w[r.k] != null ? num(w[r.k]) : "–"}</button>`
    : senzaMappa(r, c) ? "<b>–</b>" : `<b>${num(val(r))}</b>`;
  /* sotto il nome: da dove viene il numero; nei mesi prima, i numeri scritti a mano sono quelli di oggi */
  const sotto = r => [r.k === "nuovi_gruppo" ? "del mese" : "", r.k === "training_day" || r.k === "convention" ? "ultimo evento" : "",
    senzaMappa(r, c) ? ATTESA_MAPPA : daInserire(r) ? "da inserire" : "", r.scritto && !inCorso && !daInserire(r) ? "il numero di oggi" : ""]
    .filter(Boolean).join(" · ");
  const riga = r => `<li data-k="${esc(r.k)}"><div class="voce"><span class="nome">${esc(r.nome)}${sotto(r) ? `<small>${sotto(r)}</small>` : ""}</span>
      <span class="tuo">tu ${tuo(r)}</span></div>
      <div class="celle">${L.map((l, j) => `<span class="cella ${stato(r, j)}${j === raggiunto ? " liv" : ""}">${num(r.soglie[j])}${
        segno[stato(r, j)] ? `<i aria-hidden="true">${segno[stato(r, j)]}</i>` : ""}</span>`).join("")}</div></li>`;
  const lavoro = raggiunto < 0 ? [] : t.righe.filter(r => !ignoto(r) && val(r) < r.soglie[raggiunto]);
  const primo = meseDi(piuMesi(m0 + "-01", -STAB_MESI_INDIETRO));
  return `<div class="card guida-stabilita">${testa}
    <div class="stab-mese">
      <button class="freccia-mese" data-act="verifica-mese" data-d="-1" aria-label="Il mese prima"${mese <= primo ? " disabled" : ""}>‹</button>
      <b>${nomeMese(mese)} · ${inCorso ? "mese in corso" : rep ? "dalla mappa" : "senza mappa importata"}</b>
      <button class="freccia-mese" data-act="verifica-mese" data-d="1" aria-label="Il mese dopo"${inCorso ? " disabled" : ""}>›</button></div>
    <div class="stab-dati">
      <div class="liv"><span>Livello raggiunto</span><b class="num">${raggiunto >= 0 ? L[raggiunto] + "%" : "–"}</b><small>con il fatturato</small></div>
      <div class="rete${regge ? "" : " costruzione"}"><span>La tua rete reale</span><b class="num${solida >= 0 ? "" : " costruzione"}">${solida >= 0 ? L[solida] + "%" : "in costruzione"}</b>
        <small>${raggiunto < 0 ? "sostiene il livello quando lo raggiungi" : `sostiene il livello? ${regge ? "sì" : "non ancora"}`}</small></div>
    </div>
    <div class="stab-personali"><span><b>I tuoi nuovi iscritti · ${MESI[Number(mese.slice(5)) - 1]}</b><small>entrati con il tuo link</small></span><b class="num">${num(Number(c.personali) || 0)}</b></div>
    <div>
      <div class="celle livelli">${L.map((l, j) => `<span class="cella${j === raggiunto ? " liv" : ""}">${l}%</span>`).join("")}</div>
      <ul class="stabilita">${t.righe.map(riga).join("")}</ul>
    </div>
    <div class="stab-legenda"><span><i class="l-ok"></i>sostenuto</span><span><i class="l-att"></i>da rinforzare</span><span><i class="l-liv"></i>il tuo livello</span></div>
    ${lavoro.length ? `<div class="stab-lavoro"><span class="eyebrow">Per sostenere il ${L[raggiunto]}%</span>${lavoro.map(r =>
      `<p><b>${esc(r.nome)}</b>: hai ${num(val(r))}, ne servono ${num(r.soglie[raggiunto])}</p>`).join("")}</div>` : ""}
  </div>`;
}
function vGuidaAbitudini(senzaContatti){
  const sp = st.guidaSett || 0, sett = settimanaGiorni(sp), pp = (st.passi || []).filter(x => !x.importato && x.tipo === "followup" && x.data >= settimana());
  /* contatti, piani e follow-up vengono dalla Lista (barra pesca); formazione e sponsor li spunti tu (barra verde) */
  const riga = (nome, fatto, obj, spiega, extra, k) => { obj = Number(obj) || 0; const x = obj ? pctOk(Math.round(fatto / obj * 100)) : 0;
    const daLista = k === "contatti" || k === "piani" || k === "followup";
    return `<div class="abitudine" data-k="${esc(k)}">
      <div class="spread"><span>${esc(nome)}</span><b class="num">${num(fatto)}<small> / ${k === "contatti" || k === "piani"
        ? num(obj) : `<button class="campo-cl21" data-act="guida-obiettivo" data-k="${esc(k)}" aria-label="${esc(nome)}: il tuo obiettivo">${num(obj)}</button>`}${
        k === "formazione" ? " giorni" : ""}</small></b></div>
      <div class="bar${daLista ? " lista" : ""}${obj && fatto >= obj ? " fatto" : ""}" role="progressbar" aria-label="${esc(nome)}" aria-valuenow="${x}" aria-valuemin="0" aria-valuemax="100"><i style="width:${x}%"></i></div>
      ${spiega ? `<p class="small">${esc(spiega)}</p>` : ""}${extra || ""}</div>`; };
  const giorni = k => `<div class="giorni-guida">${sett.map((g, i) => `<button class="${fattoIl(k, g) ? "si" : ""}${g === oggi() ? " adesso" : ""}" data-act="guida-spunta" data-k="${k}" data-giorno="${g}"
      ${g > oggi() ? "disabled" : ""} aria-pressed="${fattoIl(k, g)}" aria-label="${esc(GIORNI_SETT[(i + 1) % 7])}">${"LMMGVSD"[i]}</button>`).join("")}</div>`;
  const fatti = k => sett.filter(g => fattoIl(k, g)).length;
  return `<div class="card guida-abitudini">
    <div class="spread"><span class="con-aiuto"><span class="eyebrow">Le tue abitudini · ${sp ? `settimana dal ${esc(dataIt(sett[0]))}` : "questa settimana"}</span>${aiutoBtn("abitudini")}</span>
      <span class="row" style="gap:4px">${sp > -SETTIMANE_INDIETRO ? `<button class="btn small ghost" data-act="guida-sett" data-d="-1" aria-label="Settimana prima">‹ Prima</button>` : ""}${
        sp < 0 ? `<button class="btn small ghost" data-act="guida-sett" data-d="1" aria-label="Settimana dopo">Dopo ›</button>` : ""}</span></div>
    ${aiutoTesto("abitudini", `Quante volte hai fatto ogni abitudine questa settimana, rispetto al tuo obiettivo. Contatti, piani e follow-up si
      contano da soli da quello che segni nella Lista (barra pesca). Formazione e chiamata con lo sponsor le segni tu toccando il
      giorno (barra verde). Per cambiare un obiettivo tocca il numero${senzaContatti ? "" : " (contatti e piani: «Modifica gli obiettivi»)"}.
      Meglio un obiettivo piccolo che rispetti. Lo vedi solo tu, a meno che tu non scelga di condividerlo dal Profilo.`)}
    ${sp ? `<p class="small" style="margin:6px 0 0">Contatti, piani e follow-up si vedono nella settimana in corso. Qui puoi spuntare
      formazione e chiamata con lo sponsor dei giorni che ti eri dimenticato.</p>` : `
    ${senzaContatti ? "" : `${riga("Contatti nuovi", fattoSettimana("contatto"), st.goal.obiettivo_contatti, "Dalla tua Lista · consigliato 2 al giorno", "", "contatti")}
    ${riga("Piani", fattoSettimana("piano"), st.goal.obiettivo_piani, "Dalla tua Lista · consigliato 3 a settimana", "", "piani")}`}
    ${riga("Follow-up", pp.length, obiettivoAbitudine("followup"), "Risentire chi ha visto il piano · dalla tua Lista · consigliato 1 al giorno", "", "followup")}`}
    ${riga("Formazione", fatti("formazione"), obiettivoAbitudine("formazione"), ABITUDINI.formazione.spiega, giorni("formazione"), "formazione")}
    ${riga("Chiamata con il tuo sponsor", fatti("sponsor"), obiettivoAbitudine("sponsor"), "Consigliato 1 a settimana", giorni("sponsor"), "sponsor")}
  </div>`;
}
/* Verifica (ex Guida): la stabilità della rete, le abitudini e, in fondo, «La mia analisi». Dalla scheda Oggi semplice (punto 2)
   è il contenuto di «Il mio mese» solo durante il percorso di partenza; fuori dal percorso «Il mio mese» è vIlMioMese. */
function vGuida(){ return `${vGuidaStabilita()}${vGuidaAbitudini()}
  <button class="analisi-link" data-act="apri-analisi" data-id="${esc(st.profilo.id)}">La mia analisi <span aria-hidden="true">›</span></button>`; }
/* «Il mio mese» (scheda Oggi semplice, punto 2, 5 dicembre 2026): al posto di «Verifica», fuori dal percorso di partenza.
   In cima i promemoria (mappa di chiusura per l'admin, in attesa della mappa, report da importare); poi, in quest'ordine:
   l'anello dei VP con la tappa e i numeri della settimana, gruppo e clienti, le abitudini della settimana, la serie, la tabella
   Stabilità, il diario, chi è in corso (dal 9 dicembre 2026 i prossimi giorni sono in «Prossimi 7 giorni» di Oggi),
   «La mia analisi». Tutto questo è uscito dalla parte «Oggi». */
function vIlMioMese(){
  return `${vPromemoriaChiusura()}${vAttesaMappa()}${vReportDaImportare()}
  ${vCruscotto()}
  ${vMioMese(true)}
  ${vGuidaAbitudini(true)}
  ${vSerie()}
  ${vGuidaStabilita()}
  ${vOggi()}
  ${vInCorso()}
  <button class="analisi-link" data-act="apri-analisi" data-id="${esc(st.profilo.id)}">La mia analisi <span aria-hidden="true">›</span></button>`;
}
/* chi è in corso nella Lista senza un giorno nei prossimi 7 (chi ha una data in ritardo o oggi è nella lista di Oggi, chi l'ha
   nei prossimi 7 giorni in «Prossimi 7 giorni»), in una riga che si apre. Fino al 9 dicembre 2026 qui c'erano anche i
   «Prossimi giorni» (i prossimi 4): tolti per scelta di Stefano, erano un doppione di «Prossimi 7 giorni». */
function vInCorso(){
  const limite = piuGiorni(oggi(), 7), aperto = !!st.dopoAperto;
  const l = personeInCorso().filter(p => !p.prossima_data || p.prossima_data > limite)
    .sort((a, b) => indiceFase(b.fase) - indiceFase(a.fase) || (ultimoPasso(a) < ultimoPasso(b) ? -1 : 1));
  if(!l.length) return "";
  return `<div class="card in-corso">
    <button class="riga-apri prima" data-act="apri-dopo" aria-expanded="${aperto}"><span class="grow"><span class="eyebrow">In corso · ${num(l.length)}</span></span>
      <span class="fr" aria-hidden="true">${aperto ? "▴" : "▾"}</span></button>
    ${aperto ? `<ul class="persone">${l.map(p => rigaPersona(p, true)).join("")}</ul>` : ""}
  </div>`;
}
function vSheetGuida(s){
  if(s === "guida-cl21"){ const w = st.guida.cl21 || {};
    const campo = (k, t) => `<label class="field"><span>${t}</span><input name="${k}" type="number" min="0" max="100000" inputmode="numeric" value="${w[k] != null ? w[k] : ""}"></label>`;
    return `<h2>I tuoi numeri Cum Laude 21</h2>
    <p class="small">Quanti codici del tuo gruppo: il numero resta finché non lo cambi.</p>
    <form data-form="guida-cl21" novalidate>
      ${campo("app_cl21", "Codici nell'app CumLaude21")}${campo("training_day", "Codici all'ultimo Training Day")}${campo("convention", "Codici all'ultima Convention")}
      ${st.errore ? `<p class="errore">${esc(st.errore)}</p>` : ""}
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="chiudi">Annulla</button><button class="btn primary grow">Salva</button></div>
    </form>`; }
  if(s === "guida-obiettivo" && ABITUDINI[st.guidaK]){ const a = ABITUDINI[st.guidaK];
    return `<h2>${esc(a.nome)}</h2>
    <p class="small">Il tuo obiettivo per la settimana${a.giorni ? " (giorni)" : ""}. Consigliato: ${a.base}. Meglio un obiettivo più basso, scelto da te e rispettato.</p>
    <form data-form="guida-obiettivo" novalidate>
      <label class="field"><span>Ogni settimana</span><input name="n" type="number" min="0" max="${a.giorni ? 7 : 50}" inputmode="numeric" value="${obiettivoAbitudine(st.guidaK)}"></label>
      ${st.errore ? `<p class="errore">${esc(st.errore)}</p>` : ""}
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="chiudi">Annulla</button><button class="btn primary grow">Salva</button></div>
    </form>`; }
  return "";
}
Object.assign(AZIONI, {
  async "verifica-mese"(el){
    const m0 = meseDi(oggi()), ora = st.verificaMese || m0, nuovo = meseDi(piuMesi(ora + "-01", Number(el.dataset.d) || 0));
    if(nuovo > m0 || nuovo < meseDi(piuMesi(m0 + "-01", -STAB_MESI_INDIETRO))) return;
    const g = st.guida; g.conteggiMesi = g.conteggiMesi || {};
    if(!g.conteggiMesi[nuovo]){ try{ g.conteggiMesi[nuovo] = await api.guidaConteggi(nuovo + "-01") || {}; }catch(e){ toast(messaggio(e)); return; } }
    st.verificaMese = nuovo === m0 ? null : nuovo; render(); },
  "guida-sett"(el){ st.guidaSett = Math.max(-SETTIMANE_INDIETRO, Math.min(0, (st.guidaSett || 0) + Number(el.dataset.d))); render(); },
  "sez-io"(el){ st.sezIo = el.dataset.sez; render(); window.scrollTo(0, 0); },
  /* la striscia dei numeri in cima alla scheda Oggi apre «Il mio mese» */
  "striscia-mese"(){ st.sezIo = "guida"; render(); window.scrollTo(0, 0); },
  "guida-vai"(el){ const d = el.dataset.dove;
    if(d === "lista" || d === "clienti"){ st.vista = "persone"; st.sezPersone = d; st.personaId = null; st.invitoId = null; }
    else if(d === "gruppo") st.vista = "gruppo";
    else { st.sotto = livelloDi(st); st.vista = "obiettivo"; }
    render(); window.scrollTo(0, 0); },
  "guida-cl21"(){ st.errore = null; st.sheet = "guida-cl21"; render(); },
  "guida-obiettivo"(el){ st.guidaK = el.dataset.k; st.errore = null; st.sheet = "guida-obiettivo"; render(); },
  async "guida-spunta"(el){ const k = el.dataset.k, g = el.dataset.giorno;
    if(g > oggi()) return;
    try{
      if(fattoIl(k, g)){ await api.togliFatto(k, g); st.guida.fatti = st.guida.fatti.filter(x => !(x.chiave === k && x.giorno === g)); }
      else { await api.segnaFatto(k, g); st.guida.fatti.push({ chiave:k, giorno:g }); }
      render();
    }catch(e){ toast(messaggio(e)); } }
});
Object.assign(MODULI, {
  async "guida-cl21"(f){
    const v = x => { const t = String(x.value).trim(); if(t === "") return null; const n = Math.round(Number(t)); return n >= 0 && n <= 100000 ? n : NaN; };
    const r = { app_cl21:v(f.app_cl21), training_day:v(f.training_day), convention:v(f.convention) };
    if(Object.values(r).some(x => Number.isNaN(x))){ mostraErroreForm(f, "Scrivi dei numeri interi (anche 0)."); return; }
    try{ await api.salvaNumeriCl21(r); st.guida.cl21 = r; st.sheet = null; render(); toast("Numeri salvati"); }catch(e){ mostraErroreForm(f, messaggio(e)); }
  },
  async "guida-obiettivo"(f){
    const k = st.guidaK, max = ABITUDINI[k].giorni ? 7 : 50, n = Math.round(Number(f.n.value));
    if(!(n >= 0 && n <= max)){ mostraErroreForm(f, `Scrivi un numero da 0 a ${max}.`); return; }
    try{ await api.salvaGuidaObiettivo(k, n); st.guida.obiettivi.set(k, n); st.sheet = null; render(); toast("Obiettivo salvato"); }catch(e){ mostraErroreForm(f, messaggio(e)); }
  }
});

/* ---- 11j. Seguimi giorno per giorno (036): chi lo attiva trova in «Il mio giorno» le azioni del giorno, prese dai suoi
   dati e fissate al mattino (al massimo 3 contatti, 3 follow-up e piani, 3 clienti, i VP del mese, formazione e sponsor).
   Si spuntano da sole quando segna il passo o l'ordine; formazione e sponsor a mano. All'upline solo i numeri, se lo sceglie. */
const SEGUIMI_TIPI = { contatto:"Contatto", followup:"Follow-up", cliente:"Cliente", vp:"VP del mese", formazione:"Formazione", sponsor:"Chiamata con il tuo sponsor" };
const SEGUIMI_GRUPPO = { contatto:"contatti", followup:"followup", cliente:"clienti", vp:"vp", formazione:"crescita", sponsor:"crescita" };
function oggiSeguimi(){ return st.seguimiGiorni.find(g => g.giorno === oggi()) || null; }
function azioniDelGiorno(){
  const out = [], sett = settimanaGiorni(), restano = sett.filter(g => g >= oggi()).length || 1;
  const manca = Math.max(0, (Number(st.goal.obiettivo_contatti) || 0) - fattoSettimana("contatto"));
  const n = Math.min(3, Math.ceil(manca / restano));
  (st.persone || []).filter(p => p.fase === "lista" && !p.esito && !p.nascosta_io)
    .sort((a, b) => String(a.creato_il || "") < String(b.creato_il || "") ? -1 : 1).slice(0, n)
    .forEach(p => out.push({ tipo:"contatto", id:p.id }));
  const d = daFare(), gia = new Set(out.map(a => a.id));
  /* chi è già tra i contatti non torna come follow-up (4 dicembre 2026: mai la stessa persona due volte) */
  d.ritardo.concat(d.oggi).filter(p => !gia.has(p.id)).slice(0, 3).forEach(p => out.push({ tipo:"followup", id:p.id }));
  clientiDaSentireOggi().slice(0, 3).forEach(x => out.push({ tipo:"cliente", id:x.p.id }));
  /* 063: solo con la mappa del mese (senza, i VP non si sanno) */
  const vpOra = vpMese(meseDi(oggi())), vpManca = vpOra == null ? 0 : (Number(st.goalMese.obiettivo_vp) || 0) - vpOra;
  if(vpManca > 0) out.push({ tipo:"vp", manca:Math.round(vpManca * 100) / 100, mappa:(reportMio(meseDi(oggi())) || {}).dati_al || null });
  if(obiettivoAbitudine("formazione") > 0) out.push({ tipo:"formazione" });
  if(obiettivoAbitudine("sponsor") > sett.filter(g => fattoIl("sponsor", g)).length) out.push({ tipo:"sponsor" });
  return out;
}
/* il primo accesso del giorno fissa le azioni di oggi */
async function preparaOggi(){
  if(!st.seguimi.attivo || oggiSeguimi()) return;
  const azioni = azioniDelGiorno();
  const r = { giorno:oggi(), azioni, proposte:azioni.length, fatte:0, per_tipo:{} };
  try{ await api.salvaSeguimiGiorno(r); st.seguimiGiorni = st.seguimiGiorni.filter(g => g.giorno !== oggi()).concat([r]); }catch(e){}
}
function passoOggi(id){ return (st.passi || []).some(x => x.persona_id === id && x.data === oggi()); }
function azioneFatta(a){
  if(a.tipo === "contatto" || a.tipo === "followup") return passoOggi(a.id);
  if(a.tipo === "cliente") return passoOggi(a.id) || (st.ordini || []).some(o => o.persona_id === a.id && o.data === oggi())
    || !clientiDaSentireOggi().some(x => x.p.id === a.id);
  /* fatta: la mappa mostra l'obiettivo raggiunto, oppure oggi ho confermato un ordine */
  if(a.tipo === "vp") return (vpMese(meseDi(oggi())) || 0) >= (Number(st.goalMese.obiettivo_vp) || 0)
    || (st.mieiOrdini || []).some(o => o.stato === "confermato" && o.confermato_il && fmtGiorno.format(new Date(o.confermato_il)) === oggi());
  return fattoIl(a.tipo, oggi());
}
function riepilogoOggi(g){
  const per = {}; let fatte = 0;
  for(const a of g.azioni || []){ if(azioneFatta(a)){ fatte++; const k = SEGUIMI_GRUPPO[a.tipo]; per[k] = (per[k] || 0) + 1; } }
  return { fatte, per };
}
/* giorni di fila (fino a oggi) con almeno metà delle azioni fatte */
function serieSeguimi(fatteOggi){
  let n = 0;
  const g0 = oggiSeguimi();
  if(g0 && g0.proposte && fatteOggi * 2 >= g0.proposte) n++;
  for(let d = piuGiorni(oggi(), -1); ; d = piuGiorni(d, -1)){
    const g = st.seguimiGiorni.find(x => x.giorno === d);
    if(!g || !g.proposte || g.fatte * 2 < g.proposte) break;
    n++;
  }
  return n;
}
/* il perché di un'azione con una persona, sotto il nome. Si calcola quando si disegna la riga (nelle azioni salvate c'è
   solo l'id): si vede sempre quello di adesso; se oggi non c'è più un motivo, solo il nome. Restituisce testo già con esc(). */
function motivoAzione(a, p){
  if(a.tipo === "contatto"){
    if(p.fase !== "lista" || p.esito) return "";
    /* solo l'azione da fare (scelta di Stefano): in agenda l'appuntamento, altrimenti «Da contattare»; niente data né
       giorni in lista (quelli stanno nella Lista) */
    return p.prossima_data ? esc(testoProssima(p, true)) : "Da contattare";   // la nota va sotto (notaDi)
  }
  if(a.tipo === "followup"){
    /* lo stesso testo della lista di oggi (motivoVoce); in agenda il suo «per cosa» */
    if(!p.prossima_data || !(inAgenda(p) || !p.esito || p.esito === "non_ora" || p.esito === "senza_risposta")) return "";
    return motivoVoce({ k:"lista", p });
  }
  /* cliente: lo stesso motivo di «clienti da sentire» */
  const x = clientiDaSentire().find(y => y.p.id === p.id);
  return x ? esc(x.motivo) : "";
}
let salvaOggiT = null;
function vOggiPerTe(){
  const g = st.seguimi.attivo ? oggiSeguimi() : null;
  if(!g) return "";
  const r = riepilogoOggi(g);
  if(r.fatte !== g.fatte || JSON.stringify(r.per) !== JSON.stringify(g.per_tipo || {})){
    g.fatte = r.fatte; g.per_tipo = r.per;
    clearTimeout(salvaOggiT);
    salvaOggiT = setTimeout(() => api.salvaSeguimiGiorno({ giorno:g.giorno, azioni:g.azioni, proposte:g.proposte, fatte:g.fatte, per_tipo:g.per_tipo }).catch(() => {}), 300);
  }
  const persona = id => (st.persone || []).find(x => x.id === id) || null;
  const riga = a => {
    const fatta = azioneFatta(a), manuale = a.tipo === "formazione" || a.tipo === "sponsor";
    const segno = manuale
      ? `<button class="spunta-oggi${fatta ? " si" : ""}" data-act="guida-spunta" data-k="${a.tipo}" data-giorno="${oggi()}" aria-pressed="${fatta}" aria-label="Fatto">${fatta ? "✓" : ""}</button>`
      : `<span class="spunta-oggi${fatta ? " si" : ""}" aria-label="${fatta ? "Fatto" : "Da fare"}">${fatta ? "✓" : ""}</span>`;
    let testo = "";
    if(a.tipo === "contatto" || a.tipo === "followup" || a.tipo === "cliente"){
      const p = persona(a.id); if(!p || !p.nome) return "";
      const m = motivoAzione(a, p);
      testo = `<button class="btn link" style="padding:0;min-height:0" data-act="${a.tipo === "cliente" ? "apri-cliente" : "apri-persona"}" data-id="${esc(a.id)}">${esc(p.nome)}</button>${
        m ? `<br><span class="small motivo-oggi">${m}${a.tipo !== "cliente" ? vNotaAgenda(notaDi(p)) : ""}</span>` : ""}`;
    } else if(a.tipo === "vp") testo = `Mancano ${num(a.manca)} VP al tuo obiettivo del mese${a.mappa ? ` (mappa ${esc(delGiorno(a.mappa))})` : ""} ·
      <button class="btn link" style="padding:0;min-height:0" data-act="apri-bozze">apri Le mie bozze</button>`;
    else if(a.tipo === "formazione") testo = "15 minuti: un audio o 10 pagine di un libro";
    else testo = "Una chiamata questa settimana";
    return `<li class="${fatta ? "fatta" : ""}">${segno}<span class="grow"><span class="tipo-oggi">${SEGUIMI_TIPI[a.tipo]}</span><br>${testo}</span></li>`;
  };
  const serie = serieSeguimi(r.fatte);
  /* le altre persone da sentire oggi (in ritardo, con la data di oggi, clienti, anche quelli con il solo appuntamento) senza
     ripetere chi è già nelle azioni, in cima o nella riga grigia (4 dicembre 2026: l'appuntamento in cima, vAppuntamentoCima) */
  const v = vociOggi(), ap = appuntamentoOggi(v.oggi), d = daFare();
  const gia = new Set((g.azioni || []).filter(a => a.id).map(a => a.id).concat([...ap.ids]));
  const anche = v.oggi.filter(x => !gia.has(x.p.id)).map(x => x.k === "cliente" ? { p:x.p, cliente:true, etichetta:"Cliente", motivo:x.motivo, nota:x.nota || "" }
    : { p:x.p, tipo:"followup", cliente:false, etichetta:x.p.prossima_data < oggi() ? "Follow-up · in ritardo" : "Follow-up · oggi", motivo:testoProssima(x.p, true), nota:notaDi(x.p) });
  /* le azioni: chi è in cima o nella riga grigia non si ripete (torna con ✓ quando è fatto), e una persona una volta sola */
  const viste = new Set(), azioni = (g.azioni || []).filter(a => !a.id || (!ap.ids.has(a.id) && !viste.has(a.id) && viste.add(a.id)));
  const altri = d.presto.length + d.corso.length;
  return `<div class="card oggi-per-te da-fare-oggi">
    <div class="spread"><span class="eyebrow">Da fare oggi · ${esc(GIORNI_SETT[new Date(oggi() + "T12:00:00Z").getUTCDay()])} ${esc(dataIt(oggi()))}</span>
      <span class="pill">${r.fatte} su ${g.proposte}</span></div>
    ${conAppuntamenti(ap, ap.cima ? vAppuntamentoCima(ap.cima) : "")}
    <ul>${azioni.map(riga).join("")}</ul>
    <p class="small" style="margin:8px 0 0"><b>Oggi: ${r.fatte} su ${g.proposte} fatte</b>${serie >= 2 ? ` · da ${serie} giorni di fila almeno metà delle azioni` : ""}</p>
    ${anche.length ? `<div class="blocco-numeri anche"><h3>Anche da sentire</h3>
      <ul class="persone">${anche.map(x => `<li class="su-io"><button class="persona" data-act="${x.cliente ? "apri-cliente" : "apri-persona"}" data-id="${esc(x.p.id)}">
        <span class="grow"><span class="tipo-oggi">${esc(x.etichetta)}</span><br><b>${esc(x.p.nome)}</b>${x.motivo ? `<br><span class="small">${esc(x.motivo)}${vNotaAgenda(x.nota)}</span>` : ""}</span></button>
        <button class="x" data-act="togli-da-io" data-id="${esc(x.p.id)}" aria-label="Togli ${esc(x.p.nome)} dalla scheda Oggi">×</button></li>`).join("")}</ul></div>` : ""}
    ${altri ? `<button class="riga-apri" data-act="guida-vai" data-dove="lista"><span class="grow">${altri === 1 ? "Un'altra persona in corso" : `Altri ${altri} in corso`} nella Lista</span>
      <span class="fr" aria-hidden="true">›</span></button>` : ""}
  </div>`;
}
/* ==== Scheda Oggi semplice, punto 5 (5 dicembre 2026, scelta di Stefano) ====
   Fuori dal percorso di partenza la scheda Oggi risponde a una sola domanda: «chi sento oggi e perché». Tre parti:
   a) una striscia sottile in cima (VP del mese con la data della mappa, contatti e piani della settimana con l'obiettivo, la
      serie in settimane; per chi ha dichiarato il 21% VP di gruppo e percentuale): toccandola si apre «Il mio mese»;
   b) UNA lista senza titolo: in cima, grande, l'appuntamento con l'ora (come prima: vAppuntamentoCima e la riga grigia), poi al
      massimo 5 righe e «Altre N ›». Ordine: 1. appuntamenti in ritardo, 2. persone del gruppo da sentire (i motivi di «Da
      seguire oggi», le persone che aiuti e le linee vicine alla soglia), 3. clienti da sentire, 4. contatti della Lista (le
      azioni del Seguimi, o senza Seguimi chi ha la data di oggi), 5. complimenti. Ogni persona UNA volta: vince il primo motivo.
      Le abitudini del Seguimi in una riga a parte (non conta nelle 5); in fondo «N su M fatte»;
   c) in fondo UNA cosa sola: la domanda del giorno o «Per iniziare» (vInFondo).
   Prende il posto di «Da fare oggi», «Anche da sentire», «Altri N in corso nella Lista», dei binari e di «Da seguire oggi»:
   i dati e le azioni sono gli stessi di prima (stesse funzioni, stessi data-act). */
const RIGHE_OGGI = 5;
function giornoBreve(d){ const g = String(d).slice(0, 10); return `${Number(g.slice(8))} ${MESI[Number(g.slice(5, 7)) - 1].slice(0, 3)}`; }
function vStrisciaOggi(){
  const m = meseDi(oggi()), n = numeriMese(m), g = st.goal || {}, s = serie(), leader = vistaLeader();
  const al = n.mappa && n.mappa.dati_al ? giornoBreve(fmtGiorno.format(new Date(n.mappa.dati_al))) : "";
  const quando = al ? (leader ? `di gruppo · ${al}` : `mappa ${al}`) : "nessuna mappa";
  const cella = (v, sotto, extra) => `<span class="striscia-c${extra || ""}"><b class="num">${v}</b><small>${sotto}</small></span>`;
  const vp = n.mappa ? (leader ? `${num(Math.round(n.gruppo))}${n.percentuale != null ? ` · ${num(n.percentuale)}%` : ""}` : num(n.personali)) : "—";
  const conObj = (f, ob) => `${num(f)}<small class="su">/${num(Number(ob) || 0)}</small>`;
  return `<button class="striscia-oggi" data-act="striscia-mese" aria-label="Apri Il mio mese">
    ${cella(vp, `VP ${esc(quando)}`, " vp")}
    ${cella(conObj(fattoSettimana("contatto"), g.obiettivo_contatti), "contatti")}
    ${cella(conObj(fattoSettimana("piano"), g.obiettivo_piani), "piani")}
    ${cella(num(s.fila || 0), s.fila === 1 ? "settimana" : "settimane")}
    <span class="fr" aria-hidden="true">›</span></button>`;
}
/* le righe della lista di oggi: { id, cat, nome, tag, motivo, apri:{ act, id }, azione, fatta } (azione: HTML del pulsante) */
function righeOggi(){
  const v = vociOggi(), ap = appuntamentoOggi(v.oggi), g = st.seguimi && st.seguimi.attivo ? oggiSeguimi() : null;
  const out = [], viste = new Set([...ap.ids]);
  const metti = r => { if(!r.id || viste.has(r.id)) return; viste.add(r.id); out.push(r); };
  const spunta = (p, k) => `<button class="spunta-oggi" data-act="${inAgenda(p) ? "agenda-fatto" : "prossima-fatto"}" data-k="${k}" data-id="${esc(p.id)}" aria-label="Fatto: ${esc(p.nome)}"></button>`;
  /* le azioni di sempre: Fatto (o Segna il passo / Apri per i clienti) e la × «Togli dalla scheda Oggi» */
  const togli = p => `<button class="x" data-act="togli-da-io" data-id="${esc(p.id)}" aria-label="Togli ${esc(p.nome)} dalla scheda Oggi">×</button>`;
  const lista = (p, cat, motivo) => ({ id:p.id, cat, nome:p.nome, tag:["Lista", "tag tag-lista"], motivo, nota:notaDi(p), apri:{ act:"apri-persona", id:p.id }, card:p.prossima_data ? "agenda" : "",
    azione:spunta(p, "lista") + togli(p) });
  const cliente = (x, cat, motivo) => ({ id:x.p.id, cat, nome:x.p.nome, tag:["Cliente", "tag tag-cliente"], motivo, nota:x.nota || "", apri:{ act:"apri-cliente", id:x.p.id }, card:cardCliente(x.p),
    azione:spunta(x.p, "cliente") + togli(x.p) });
  /* 1. in ritardo: chi ha una data passata, e gli appuntamenti di oggi con l'ora già passata che non sono in cima */
  const passati = new Set(appuntamentiConOra(v.oggi).filter(x => x.stato === "passato").map(x => x.p.id));
  for(const x of v.oggi){
    const p = x.p, ritardo = p.prossima_data && p.prossima_data < oggi(), oraPassata = passati.has(p.id);
    if(!ritardo && !oraPassata) continue;
    const quando = ritardo ? `In ritardo ${prepGiorno(p.prossima_data, "dal")}` : alleOra(p.prossima_ora).replace(/^A/, "Era a");
    metti(x.k === "cliente" ? cliente(x, 1, esc([quando, x.motivo].filter(Boolean).join(" · "))) : lista(p, 1, `${esc(quando)} · ${esc(azioneDi(p))}`));
  }
  /* 2. il gruppo: i motivi di «Da seguire oggi» (non i complimenti), le persone che aiuti, le linee vicine alla soglia */
  let ds = [], b = null;
  try{ ds = haPartnerSotto() ? daSeguireOggi() : []; }catch(e){}
  try{ b = binariOggi(); }catch(e){}
  const gruppo = r => ({ id:r.id, cat:2, nome:r.nome, tag:r.tipo === "complimento" ? ["✓ Complimento", "v"] : ["! Da sentire", "g"],
    motivo:esc(r.motivo) + (r.anche ? ` · ✓ Complimento: ${esc(r.anche)}` : ""), apri:{ act:"ds-apri", id:r.id }, ds:true, card:cardDaSeguire(r.k),
    azione:`<button class="btn small" data-act="ds-fatto" data-id="${esc(r.id)}" aria-label="Fatto: ${esc(r.nome)}">Fatto</button>` });
  for(const r of ds) if(r.tipo !== "complimento") metti(gruppo(r));
  for(const x of (b ? b.persone.concat(b.fatturato) : [])){
    if(x.k === "aiuta" && !nascostoDaFatto(x.p.id, "aiuta", null, oggi())) metti({ id:x.p.id, cat:2, nome:x.p.nome, tag:["La aiuti", "s"],
      motivo:`${x.n ? `Linea ${x.n} · ` : ""}${esc(ptbObiettivo(x.p.id) ? ptbCorto(x.ptb) : testoVersoTappa(versoTappa(x.p.id)))}`, apri:{ act:"ds-apri", id:x.p.id }, card:"aiuta",
      azione:`<button class="btn small" data-act="strategia-oggi-fatto" data-k="aiuta" data-id="${esc(x.p.id)}" aria-label="Fatto: ${esc(x.p.nome)}">Fatto</button>` });
    if(x.k === "linea" && x.l.id && !nascostoDaFatto(x.l.id, `linea-${meseDi(oggi())}`, ultimoDelMese(oggi()), oggi())) metti({ id:x.l.id, cat:2, nome:x.l.nome, tag:["! Vicina", "g"],
      motivo:`Linea ${x.l.n || ""} · mancano ${num(x.l.manca)} VP per ${num(x.l.soglia)}`, apri:{ act:"ds-apri", id:x.l.id },
      azione:`<button class="btn small" data-act="strategia-oggi-fatto" data-k="linea-${meseDi(oggi())}" data-id="${esc(x.l.id)}" aria-label="Fatto: ${esc(x.l.nome)}">Fatto</button>` });
  }
  /* 3 e 4. con il Seguimi le sue azioni (clienti, poi contatti e follow-up: la spunta si mette da sola); senza, la lista di oggi */
  if(g){
    const persona = id => (st.persone || []).find(x => x.id === id) || null;
    const azioni = (g.azioni || []).filter(a => a.id && (a.tipo === "cliente" || a.tipo === "contatto" || a.tipo === "followup"));
    const riga = a => { const p = persona(a.id); if(!p || !p.nome) return null; const fatta = azioneFatta(a), cl = a.tipo === "cliente";
      return { id:p.id, cat:cl ? 3 : 4, nome:p.nome, tag:cl ? ["Cliente", "tag tag-cliente"] : [SEGUIMI_TIPI[a.tipo], "tag tag-lista"], motivo:motivoAzione(a, p), nota:cl ? "" : notaDi(p),
        apri:{ act:cl ? "apri-cliente" : "apri-persona", id:p.id }, fatta, card:cl ? cardCliente(p) : p.prossima_data ? "agenda" : "",
        azione:`<span class="spunta-oggi${fatta ? " si" : ""}" aria-label="${fatta ? "Fatto" : "Da fare"}">${fatta ? "✓" : ""}</span>` }; };
    for(const a of azioni.filter(a => a.tipo === "cliente")){ const r = riga(a); if(r) metti(r); }
    for(const x of v.oggi.filter(x => x.k === "cliente")) metti(cliente(x, 3, esc(x.motivo)));
    for(const a of azioni.filter(a => a.tipo !== "cliente")){ const r = riga(a); if(r) metti(r); }
    for(const x of v.oggi.filter(x => x.k === "lista")) metti(lista(x.p, 4, motivoVoce(x)));
  } else {
    for(const x of v.oggi.filter(x => x.k === "cliente")) metti(cliente(x, 3, esc(x.motivo)));
    for(const x of v.oggi.filter(x => x.k === "lista")) metti(lista(x.p, 4, motivoVoce(x)));
  }
  /* 5. i complimenti */
  for(const r of ds) if(r.tipo === "complimento") metti(Object.assign(gruppo(r), { cat:5 }));
  /* da fare prima, poi le azioni del Seguimi già fatte (con la spunta); dentro, l'ordine dei motivi */
  return { ap, g, righe:out.filter(r => !r.fatta).concat(out.filter(r => r.fatta)) };
}
/* il Path to Bronze in breve, per una riga della lista di oggi (la data della mappa è nella striscia) */
function ptbCorto(ptb){
  if(!ptb) return "";
  if(ptb.completo) return "✓ Path to Bronze fatto";
  if(ptb.personali == null) return "Path to Bronze";
  return `${num(ptb.personali)}/${num(ptb.vpPersonali)} VP · ${Math.min(ptb.fatte, ptb.richieste)}/${ptb.richieste} linee nuove`;
}
/* «N su M fatte»: le persone della lista di oggi viste su questo telefono (chi esce dalla lista perché fatto resta contato) */
const chiaveOggiVisti = () => "growup-team.oggi-visti." + st.profilo.id;
function contaFatteOggi(daFareIds, fatteIds){
  let m = null;
  try{ m = JSON.parse(leggiLocale(chiaveOggiVisti()) || "null"); }catch(e){}
  const visti = new Set(m && m.giorno === oggi() ? m.ids || [] : []), n0 = visti.size;
  for(const id of daFareIds.concat(fatteIds)) visti.add(id);
  /* chi è tolto dalla scheda Oggi (×) non conta */
  for(const p of (st.persone || []).concat(clientiTutti())) if(p.nascosta_io) visti.delete(p.id);
  if(visti.size !== n0 || !m || m.giorno !== oggi()) salvaLocale(chiaveOggiVisti(), JSON.stringify({ giorno:oggi(), ids:[...visti] }));
  return { fatte:visti.size - daFareIds.filter(id => visti.has(id)).length, tot:visti.size };
}
/* le abitudini del Seguimi, in una riga: la formazione sparisce per il giorno, la chiamata con lo sponsor per la settimana */
function vAbitudiniOggi(){
  if(!st.profilo) return "";
  const sett = [0, 1, 2, 3, 4, 5, 6].map(i => piuGiorni(settimana(), i)).filter(d => d <= oggi());
  const l = [["formazione", "Formazione", obiettivoAbitudine("formazione") > 0 && !fattoIl("formazione", oggi())],
    ["sponsor", "Chiamata con lo sponsor", obiettivoAbitudine("sponsor") > 0 && !sett.some(d => fattoIl("sponsor", d))]].filter(x => x[2]);
  if(!l.length) return "";
  return `<li class="oggi-abitudini"><span class="small">Abitudini:</span>${l.map(([k, nome], i) => `${i ? `<span class="small" aria-hidden="true">·</span>` : ""}
    <button class="abitudine-oggi" data-act="guida-spunta" data-k="${k}" data-giorno="${oggi()}" aria-pressed="false" aria-label="Fatto: ${esc(nome)}">${esc(nome)} <span aria-hidden="true">○</span></button>`).join("")}</li>`;
}
/* La scheda dice perché è stata aperta (9 dicembre 2026, scelta di Stefano). Toccando una riga della lista di Oggi o una cosa di
   «Prossimi 7 giorni», in cima alla scheda della persona compare una riga con il giorno e il motivo, la stessa da cui si è
   arrivati («Oggi · …», «Dom 13 dic · …»), con gli stessi segni della lista: ! in ambra per le cose da sentire, ✓ in verde per i
   complimenti, niente segno per gli appuntamenti e il resto. Se il motivo ha una sua card nella scheda (il primo ordine, l'agenda,
   un cliente da sentire, «Come aiutarlo a qualificare»), la scheda si apre già scorsa su quella card. Aperta in altri modi
   (Persone, Gruppo, un avviso) la riga non c'è. Resta solo su questo telefono, nella memoria della pagina: niente database. */
const CARD_PERCHE = { agenda:".prossima", verifica:".verifica-cliente", compleanno:".compleanno-cliente", usa:".cosa-usa",
  ordine:".partenza-scheda", aiuta:".aiuta-qualificare", percorso:".percorso-nuovo" };
/* la card del motivo di un cliente da sentire: le stesse regole di clientiDaSentire (e l'agenda prima di tutto) */
function cardCliente(p){
  if(inAgenda(p) && p.prossima_data <= oggi()) return "agenda";
  const c = compleannoDi(p);
  if(c && !c.fatto && c.tra <= COMPLEANNO_PRIMA) return "compleanno";
  return verificaDi(p) ? "verifica" : "usa";
}
/* la card di un motivo di «Da seguire oggi» (le chiavi di daSeguireOggi) */
function cardDaSeguire(k){
  return /^pn-/.test(k || "") ? "percorso" : /^(ordine|primo-ordine|obiettivo|incontro|partenza)/.test(k || "") ? "ordine" : "";
}
/* gli attributi da mettere sul pulsante che apre la scheda: data-perche-* (il motivo è già testo con esc()) */
function attrPerche(giorno, segno, motivo, card){
  return ` data-perche="1" data-perche-giorno="${esc(giorno)}" data-perche-segno="${esc(segno || "")}" data-perche-motivo="${motivo}" data-perche-card="${esc(card || "")}"`;
}
function ricordaPerche(el, id){
  const d = el && el.dataset;
  st.perche = d && d.perche ? { id, giorno:d.percheGiorno, segno:d.percheSegno || "", motivo:d.percheMotivo || "", card:d.percheCard || "" } : null;
  st.percheScorri = 0;
}
/* dopo che l'azione ha riportato la pagina in cima: si scorre sulla card del motivo; se la card arriva dopo (i dati della scheda
   partner si caricano dopo il primo disegno) si riprova a ogni disegno, per 3 secondi al massimo */
function avviaScorriPerche(){
  st.percheScorri = st.perche && st.perche.card ? Date.now() + 3000 : 0;
  scorriPerche();
}
/* la riga in cima alla scheda, solo per la persona da cui si è arrivati */
function vPerche(id){
  const x = st.perche;
  if(!x || x.id !== id) return "";
  const segno = x.segno === "!" ? `<b class="perche-segno g" aria-hidden="true">!</b>` : x.segno === "✓" ? `<b class="perche-segno v" aria-hidden="true">✓</b>` : "";
  return `<p class="perche-scheda${x.segno ? " con-segno" : ""}">${segno}<span>${esc(x.giorno)} · ${esc(x.motivo)}</span></p>`;
}
/* dopo il disegno: la card del motivo sotto la barra in alto, se non si vede già tutta */
/* l'altezza della fascia della barra di stato (iPhone): lì sopra resta il colore della testata */
function altoSicuro(){ const d = document.createElement("div"); d.style.cssText = "position:fixed;top:0;height:env(safe-area-inset-top, 0px);visibility:hidden";
  document.body.appendChild(d); const h = d.offsetHeight; d.remove(); return h; }
function scorriPerche(){
  if(!st.percheScorri) return;
  if(Date.now() > st.percheScorri || !st.perche){ st.percheScorri = 0; return; }
  const q = CARD_PERCHE[st.perche.card], el = q && document.querySelector("#app " + q);
  if(!el) return;
  st.percheScorri = 0;
  /* in alto niente resta fisso (la fascia della barra di stato a parte); in basso la barra delle sezioni */
  const barra = () => altoSicuro();
  const nav = document.querySelector(".nav-basso"), sotto = nav ? nav.getBoundingClientRect().top : innerHeight;
  const r = el.getBoundingClientRect();
  if(r.top >= barra() && r.bottom <= sotto) return;
  window.scrollTo(0, Math.max(0, scrollY + r.top - barra() - 12));
  /* scorrendo la barra in alto si fa più bassa: una seconda misura rimette la card subito sotto */
  requestAnimationFrame(() => requestAnimationFrame(() => { if(!el.isConnected) return;
    const d = el.getBoundingClientRect().top - barra() - 12; if(Math.abs(d) > 4) window.scrollBy(0, d); }));
}
function rigaOggi(r){
  return `<li class="oggi-riga${r.fatta ? " fatta" : ""}" data-cat="${r.cat}" data-id="${esc(r.id)}">
    <button class="oggi-apri" data-act="${r.apri.act}" data-id="${esc(r.apri.id)}"${r.motivo ? attrPerche("Oggi", r.tag && r.tag[1] === "g" ? "!" : r.tag && r.tag[1] === "v" ? "✓" : "", r.motivo + (r.nota ? " · " + esc(r.nota) : ""), r.card) : ""}><span class="oggi-nome"><b>${esc(r.nome)}</b>
      ${r.tag ? `<span class="pill mini ${r.tag[1]}">${esc(r.tag[0])}</span>` : ""}</span>
      ${r.motivo ? `<span class="small oggi-motivo">${r.motivo}${vNotaAgenda(r.nota)}</span>` : ""}</button>
    ${r.azione || ""}</li>`;
}
/* Le caselle della strategia da costruire («Nuovo in profondità», «Nuova linea frontale»: 9 dicembre 2026, scelta di
   Stefano) nella lista di Oggi, ogni giorno finché la casella non è riempita: lo stesso riquadro della card «La tua
   strategia» (vCasella, con «Lista ›»), una riga per casella, subito dopo gli appuntamenti in ritardo. Non contano nelle 5
   righe e non finiscono mai in «Altre N». Solo fuori dal percorso di partenza (la lista unica c'è solo lì). */
function caselleOggi(){
  if(percorsoAttivo()) return "";
  let x;
  try{ x = strategiaAttuale(); }catch(e){ return ""; }
  if(!x || !x.s.pronta || x.daScegliere) return "";
  const da = x.caselle.map((c, i) => ({ c, i })).filter(y => y.c.tipo === "nuova_linea" || y.c.tipo === "profondita");
  return da.map((y, k) => vCasella(y.c, x.s, y.i, k === 0)).join("");
}
function vListaOggi(){
  const { ap, g, righe } = righeOggi(), caselle = caselleOggi();
  /* il Seguimi: quante azioni fatte si salvano come prima (l'upline vede i numeri se la persona lo condivide) */
  if(g){ const r = riepilogoOggi(g);
    if(r.fatte !== g.fatte || JSON.stringify(r.per) !== JSON.stringify(g.per_tipo || {})){
      g.fatte = r.fatte; g.per_tipo = r.per; clearTimeout(salvaOggiT);
      salvaOggiT = setTimeout(() => api.salvaSeguimiGiorno({ giorno:g.giorno, azioni:g.azioni, proposte:g.proposte, fatte:g.fatte, per_tipo:g.per_tipo }).catch(() => {}), 300); } }
  const tutte = !!st.oggiTutte, viste = tutte ? righe : righe.slice(0, RIGHE_OGGI), altre = righe.length - viste.length;
  const daFareIds = righe.filter(r => !r.fatta).map(r => r.id).concat([...ap.ids]), conto = contaFatteOggi(daFareIds, righe.filter(r => r.fatta).map(r => r.id));
  const abitudini = vAbitudiniOggi(), cima = conAppuntamenti(ap, ap.cima ? vAppuntamentoCima(ap.cima) : "");
  const vuota = !righe.length && !ap.cima && !ap.dopo && !caselle;
  /* le caselle da costruire subito dopo gli appuntamenti in ritardo (cat 1) */
  const ritardo = viste.filter(r => r.cat === 1 && !r.fatta).length;
  /* il «?» di «Da seguire oggi» (chi compare e perché) resta, accanto al conto, quando nella lista c'è qualcuno del gruppo */
  const ds = righe.some(r => r.ds);
  return `<div class="card oggi-lista lista-oggi">
    ${cima}
    ${vuota ? `<button class="riga-apri oggi-vuota" data-act="guida-vai" data-dove="lista"><span class="grow">Oggi nessuno da sentire. Scegli qualcuno dalla tua Lista</span>
      <span class="fr" aria-hidden="true">›</span></button>` : ""}
    ${viste.length || abitudini || caselle ? `<ul class="oggi-righe">${viste.slice(0, ritardo).map(rigaOggi).join("")}${caselle}${viste.slice(ritardo).map(rigaOggi).join("")}${abitudini}</ul>` : ""}
    ${altre > 0 ? `<button class="riga-apri oggi-altre" data-act="oggi-tutte" aria-expanded="false"><span class="grow">Altre ${num(altre)}</span><span class="fr" aria-hidden="true">›</span></button>`
      : tutte && righe.length > RIGHE_OGGI ? `<button class="riga-apri oggi-altre" data-act="oggi-tutte" aria-expanded="true"><span class="grow">Mostra meno</span><span class="fr" aria-hidden="true">▴</span></button>` : ""}
    ${conto.tot || ds ? `<p class="small oggi-conto con-aiuto">${conto.tot ? `${num(conto.fatte)} su ${num(conto.tot)} fatte` : ""}${
      ds ? `${conto.tot ? " · " : ""}Da seguire oggi ${aiutoBtn("da-seguire")}` : ""}</p>` : ""}
    ${ds ? aiutoTesto("da-seguire", testoAiutoDaSeguire()) : ""}
    ${vProssimiSette()}
  </div>`;
}
Object.assign(AZIONI, { "oggi-tutte"(){ st.oggiTutte = !st.oggiTutte; render(); } });
/* «Prossimi 7 giorni» (9 dicembre 2026, scelta di Stefano), in fondo alla lista di Oggi: una riga sola che si apre su 7 righe
   chiuse, una per giorno da domani («Gio 10 dic · 2 cose», «… · niente in agenda»). Toccando un giorno si vedono le cose da
   fare quel giorno, ognuna apre la scheda della persona: gli appuntamenti e i passi in agenda della Lista (con l'ora, il nome
   e per cosa: la stessa base dei «Prossimi giorni» di «Il mio mese», personeInCorso, per 7 giorni), i clienti in agenda, i
   clienti che quel giorno entrano tra quelli da sentire (con le stesse regole di clientiDaSentire: compleanno, «come si è
   trovato», prodotto che sta finendo) e l'ultimo giorno per il primo ordine di un nuovo che segui. Niente numeri, obiettivi o
   riepiloghi. Solo fuori dal percorso di partenza (come la lista unica). */
const GIORNI_CORTI = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];
function giornoCorto(d){ return `${GIORNI_CORTI[new Date(d + "T12:00:00").getDay()]} ${giornoBreve(d)}`; }
/* tipo e scopo di un appuntamento, per la prima riga del motivo: «WhatsApp · fissare il piano» (senza il tipo: «Fissare il piano») */
function tipoScopo(p){ const t = dettagliAgenda(p); return t ? t.replace(/^./, c => c.toUpperCase()) : ""; }
function cosePrevisteIl(d){
  const out = [], ora = t => t ? alleOra(t).replace(/^A/, "a") : "";
  for(const p of personeInCorso()) if(p.prossima_data === d)
    out.push({ ora:p.prossima_ora || "", quando:ora(p.prossima_ora), nome:p.nome, per:inAgenda(p) ? tipoScopo(p) : azioneDi(p).replace(/^./, c => c.toUpperCase()), nota:notaDi(p), act:"apri-persona", id:p.id, card:"agenda" });
  for(const p of clientiTutti()){
    if(p.nascosta_io) continue;
    if(inAgenda(p)){ if(p.prossima_data === d) out.push({ ora:p.prossima_ora || "", quando:ora(p.prossima_ora), nome:p.nome, per:tipoScopo(p), nota:notaDi(p), act:"apri-cliente", id:p.id, card:"agenda" }); continue; }
    if(p.non_compra || p.prossima_data > oggi()) continue;
    /* il giorno in cui entra tra i clienti da sentire (prima no: oggi c'è già, e non si ripete) */
    const c = compleannoDi(p), s = statoCliente(p);
    let per = "", card = "usa";
    if(c && !c.fatto && c.tra > COMPLEANNO_PRIMA && piuGiorni(c.quando, -COMPLEANNO_PRIMA) === d){ per = `Compleanno il ${c.testo}`; card = "compleanno"; }
    if(!per && !verificaDi(p)){ const visti = new Set();
      for(const o of ordiniDi(p.id).slice().reverse()){ const nuovi = righeDi(o.id).filter(r => !visti.has(r.codice)); righeDi(o.id).forEach(r => visti.add(r.codice));
        if(nuovi.length && !o.verificato && piuGiorni(o.data, VERIFICA_DOPO) === d){ per = `Come si è trovato con ${nuovi[0].nome}`; card = "verifica"; } } }
    if(!per && s.key === "ok" && s.primo && piuGiorni(s.primo.finisce, -PREAVVISO) === d) per = s.primo.codice ? `Sta finendo: ${s.primo.nome}` : "Riordino atteso";
    if(per) out.push({ ora:"", quando:"", nome:p.nome, per, act:"apri-cliente", id:p.id, card });
  }
  /* l'ultimo giorno per il primo ordine di un nuovo che seguo (le persone di «Da seguire oggi») */
  const io = st.profilo.id, segui = new Map();
  for(const p of st.struttura) if(p.id !== io && !st.nascosti.has(p.id) && primoUplineAttivo(p, oggi()) === io) segui.set(p.id, p.nome);
  for(const x of st.partenze || []) if(x.invitato_da_me !== false && x.id !== io && !st.nascosti.has(x.id) && !x.partenza_completata_il) segui.set(x.id, x.nome);
  /* 082: anche i miei nuovi più in profondità, e il giorno dell'incontro «Partenza con te» */
  if(st.seguitiOk) for(const r of st.seguiti.values()){
    if(r.tolto_il || r.partner_id === io || st.nascosti.has(r.partner_id)) continue;
    const p = st.struttura.find(y => y.id === r.partner_id);
    if(!p) continue;
    if(!(st.partenze || []).some(x => x.id === p.id && x.partenza_completata_il)) segui.set(p.id, p.nome);
    const x = (st.partenze || []).find(y => y.id === p.id) || st.partenzaScheda[p.id];
    const inc = p.stato === "gestito" ? r.incontro : x && x.incontro_sponsor ? String(x.incontro_sponsor).slice(0, 10) : null;
    if(inc === d) out.push({ ora:"", quando:"", nome:p.nome, per:"Incontro «Partenza con te»", act:"ds-apri", id:p.id, card:p.stato === "gestito" ? "percorso" : "ordine" });
  }
  for(const [id, nome] of segui){ const e = esitoPrimoOrdine(id);
    if(e.stato === "attesa" && e.fine === d && !(st.ordiniAttesa && st.ordiniAttesa.has(id))) out.push({ ora:"", quando:"", nome, per:"Ultimo giorno per il primo ordine", act:"ds-apri", id, card:"ordine", segno:"!" }); }
  return out.sort((a, b) => (a.ora ? minutiDi(a.ora) : 9999) - (b.ora ? minutiDi(b.ora) : 9999));
}
function vProssimiSette(){
  const aperto = !!st.setteAperti;
  const giorni = aperto ? [1, 2, 3, 4, 5, 6, 7].map(i => piuGiorni(oggi(), i)) : [];
  return `<button class="riga-apri sette-apri" data-act="sette-apri" aria-expanded="${aperto}"><span class="grow">Prossimi 7 giorni</span>
      <span class="fr" aria-hidden="true">${aperto ? "▴" : "▾"}</span></button>
    ${aperto ? `<ul class="sette-giorni">${giorni.map(d => { const l = cosePrevisteIl(d), su = st.setteGiorno === d && l.length;
      const testo = `${esc(giornoCorto(d))} · ${l.length ? plur(l.length, "cosa", "cose") : "niente in agenda"}`;
      return `<li${l.length ? "" : ` class="vuoto"`}>${l.length ? `<button class="sette-giorno" data-act="sette-giorno" data-d="${d}" aria-expanded="${!!su}"><span class="grow">${testo}</span>
        <span class="fr" aria-hidden="true">${su ? "▴" : "▾"}</span></button>` : `<span class="sette-giorno vuoto">${testo}</span>`}
        ${su ? `<ul class="sette-cose">${l.map(x => `<li><button class="sette-cosa" data-act="${x.act}" data-id="${esc(x.id)}"${attrPerche(giornoCorto(d), x.segno, esc([x.quando, x.per, x.nota].filter(Boolean).join(" · ")), x.card)}><span class="sette-nome">${x.quando ? `<span class="sette-ora">${esc(x.quando)}</span>` : ""}<b>${esc(x.nome)}</b></span>
          <span class="small sette-motivo">${esc(x.per)}${vNotaAgenda(x.nota)}</span></button></li>`).join("")}</ul>` : ""}</li>`; }).join("")}</ul>` : ""}`;
}
Object.assign(AZIONI, {
  "sette-apri"(){ st.setteAperti = !st.setteAperti; st.setteGiorno = null; render(); },
  "sette-giorno"(el){ st.setteGiorno = st.setteGiorno === el.dataset.d ? null : el.dataset.d; render(); }
});
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { cosePrevisteIl });
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { righeOggi });
/* Seguimi e condivisione con l'upline: stanno nel Profilo (dalla consegna 3 del piano Io) */
function vSeguimiProfilo(){
  const s = st.seguimi, sw = (act, on, testo, sotto) => `<button class="interruttore" data-act="${act}" role="switch" aria-checked="${on}">
      <span class="grow" style="text-align:left">${testo}${sotto ? `<br><span class="small">${sotto}</span>` : ""}</span><span class="toggle${on ? " on" : ""}"></span></button>`;
  return `<div class="card guida-seguimi">
    <span class="eyebrow">Fatti seguire giorno per giorno</span>
    <p class="small" style="margin:4px 0 0">Ogni mattina, nella scheda Oggi, le azioni del giorno prese dai tuoi dati. Lo togli quando vuoi.</p>
    ${sw("seguimi-attivo", !!s.attivo, "Seguimi giorno per giorno", "")}
    ${sw("abitudini-seguimi", abitudiniAccese(), "Formazione e chiamata con lo sponsor", "Le abitudini della settimana: formazione 15 minuti e una chiamata con il tuo sponsor")}
  </div>
  <div class="card guida-condividi">
    <span class="eyebrow">Condividere con la tua upline</span>
    ${sw("seguimi-condividi", !!s.condividi, "Condividi i tuoi dati con il tuo sponsor e la tua upline",
      "Vedono i numeri del Seguimi, i numeri che scrivi a mano e le tue abitudini. Mai i nomi, e i VP restano quelli dei report.")}
  </div>`;
}
function vSeguimiScheda(p){
  const g = st.seguimiScheda[p.id];
  if(!g || !g.length) return "";
  const sett = settimanaGiorni(), di = d => g.find(x => x.giorno === d);
  const cella = (d, f) => { const x = di(d); return `<td class="num">${x ? f(x) : d > oggi() ? "" : "–"}</td>`; };
  const tipo = k => x => num(Number((x.per_tipo || {})[k]) || 0);
  return `<div class="card seguimi-scheda">
    <span class="eyebrow">Si fa seguire giorno per giorno</span>
    <div class="tab-consigli"><table class="sette">
      <thead><tr><th></th>${sett.map((d, i) => `<th>${"LMMGVSD"[i]}</th>`).join("")}</tr></thead>
      <tbody>
        <tr><td>Fatte / proposte</td>${sett.map(d => cella(d, x => `${x.fatte}/${x.proposte}`)).join("")}</tr>
        <tr><td>Contatti</td>${sett.map(d => cella(d, tipo("contatti"))).join("")}</tr>
        <tr><td>Follow-up e piani</td>${sett.map(d => cella(d, tipo("followup"))).join("")}</tr>
        <tr><td>Clienti e VP</td>${sett.map(d => cella(d, x => num((Number((x.per_tipo || {}).clienti) || 0) + (Number((x.per_tipo || {}).vp) || 0)))).join("")}</tr>
        <tr><td>Formazione e sponsor</td>${sett.map(d => cella(d, tipo("crescita"))).join("")}</tr>
      </tbody></table></div>
    <p class="nota">Questa settimana. Solo i numeri: i nomi della sua Lista e dei suoi clienti restano suoi.</p>
  </div>`;
}
/* 12 novembre 2026 (scelta di Stefano): l'avviato, al primo ingresso, dopo «Da dove parti?» trova il Seguimi già acceso,
   ma solo se non ha mai avuto una riga in «seguimi» (mai acceso né spento: chi l'ha spento resta spento). «Condividi»
   resta spento. Si guarda il database in quel momento; se la lettura non riesce, non si accende niente. I nuovi lo
   trovano acceso alla festa della partenza, come prima. */
async function seguimiAlPrimoIngresso(){
  if(!avviato() || !primoIngresso()) return false;
  try{
    if(((await api.seguimi()) || []).length) return false;
    const r = { attivo:true, condividi:false };
    await api.salvaSeguimi(r); st.seguimi = r; await preparaOggi();
    return true;
  }catch(e){ return false; }
}
Object.assign(AZIONI, {
  async "seguimi-attivo"(){
    const r = { attivo:!st.seguimi.attivo, condividi:!!st.seguimi.condividi };
    try{ await api.salvaSeguimi(r); st.seguimi = r; if(r.attivo) await preparaOggi(); render();
      toast(r.attivo ? "Seguimi attivo: trovi le azioni di oggi nella scheda Oggi" : "Seguimi tolto"); }catch(e){ toast(messaggio(e)); }
  },
  /* scheda Oggi semplice, punto 1: formazione e chiamata con lo sponsor insieme. Accese: gli obiettivi consigliati (5 giorni,
     1 chiamata); spente: 0. Si salvano come gli obiettivi delle abitudini (guida_obiettivi). */
  async "abitudini-seguimi"(){
    const accendi = !abitudiniAccese();
    try{
      for(const k of ABITUDINI_SEGUIMI){ const n = accendi ? ABITUDINI[k].base : 0; await api.salvaGuidaObiettivo(k, n); st.guida.obiettivi.set(k, n); }
      render(); toast(accendi ? "Formazione e chiamata con lo sponsor accese" : "Formazione e chiamata con lo sponsor spente");
    }catch(e){ toast(messaggio(e)); }
  },
  async "seguimi-condividi"(){
    const r = { attivo:!!st.seguimi.attivo, condividi:!st.seguimi.condividi };
    try{ await api.salvaSeguimi(r); st.seguimi = r; salvaLocale(chiaveDomandaCondividi(), "1"); render();
      toast(r.condividi ? "Il tuo sponsor e la tua upline vedono i tuoi dati (mai i nomi)" : "I tuoi dati li vedi solo tu"); }catch(e){ toast(messaggio(e)); }
  },
  /* la domanda in cima a Io: la risposta si ricorda su questo telefono solo quando è salvata */
  async "condividi-si"(){
    const r = { attivo:!!st.seguimi.attivo, condividi:true };
    try{ await api.salvaSeguimi(r); st.seguimi = r; salvaLocale(chiaveDomandaCondividi(), "1"); rispostaDomanda(); render();
      toast("Il tuo sponsor e la tua upline vedono i numeri del tuo Seguimi, mai i nomi. Lo cambi dal Profilo.", null, 6000); }catch(e){ toast(messaggio(e)); }
  },
  "condividi-no"(){ salvaLocale(chiaveDomandaCondividi(), "1"); rispostaDomanda(); render(); toast("Va bene: i tuoi numeri li vedi solo tu. Lo cambi dal Profilo."); }
});

/* ---- 11k. Analisi della persona (037): di sé (dalla Verifica) e di chi è nel gruppo (dalla scheda partner). Pagina a parte,
   aperta solo a richiesta. Numeri dei report dell'anno fiscale: per ogni linea solo percentuale e volume VP, mese per mese
   (senza calcoli), peso sul gruppo, mesi al 21% e tendenza; poi la Stabilità Cum Laude 21 mese per mese. I numeri scritti
   a mano e le abitudini di un altro si vedono solo se li ha condivisi. */
async function apriAnalisi(pid){
  if(st.vista !== "analisi") st.sotto = livelloDi(st);
  st.analisiId = pid; st.vista = "analisi"; render(); window.scrollTo(0, 0);
  try{
    const [righe, cond] = await Promise.all([api.analisiPersona(pid), pid === st.profilo.id ? Promise.resolve(null) : api.datiCondivisi(pid)]);
    st.analisi[pid] = righe || []; st.condivisi[pid] = cond || null; render();
  }catch(e){ st.analisi[pid] = []; toast(messaggio(e)); render(); }
  /* la linea più forte: i mesi chiusi già salvati, anche prima dell'anno fiscale (le mappe degli ultimi 24 mesi) */
  try{ st.analisiChiusi[pid] = await api.mioReport(pid, spostaMese(meseDi(oggi()), -24) + "-01") || []; }catch(e){ st.analisiChiusi[pid] = []; }
  render();
}
/* I VP veri di una linea frontale in un mese (scelta di Stefano, 20 novembre 2026). Amway toglie dalla VPG di chi sta sopra
   i VP delle persone al 21% (o più): nella mappa una linea con una persona qualificata dentro risulta quasi a 0. I VP veri
   sono la VPG della linea più la VPG di ogni persona al 21% in quel mese dentro la linea (a ogni profondità: la VPG di una
   qualificata non comprende le qualificate sotto di lei). Le VPG al 21% arrivano da st.mesiNove (mappe dal 9% in su). */
function vpg21(pid, m){
  const r = ((st.mesiNove && st.mesiNove.get(pid)) || []).find(x => meseDi(x.mese) === m);
  return r && Number(r.percentuale) >= 21 ? Number(r.vpg) || 0 : 0;
}
function vpLineaVeri(codice, vpg, m, sotto){
  const p = st.struttura.find(x => x.codice_amway === codice);
  if(!p) return vpg;
  return vpg + (sotto ? sotto(p.id) : alberoSotto(p.id, 0).map(y => y.p.id)).reduce((t, id) => t + vpg21(id, m), 0);
}
/* La linea più forte: la linea frontale con la somma di VP (veri, comprese le qualificate) più alta negli ultimi 12 mesi
   chiusi disponibili, mai il mese in corso. { nome, vp, mesi } (mesi = mesi chiusi usati; 0 = nessun mese chiuso) */
function lineaPiuForte(pid){
  const ora = meseDi(oggi()), giu = new Map();
  const sotto = id => { if(!giu.has(id)) giu.set(id, alberoSotto(id, 0).map(y => y.p.id)); return giu.get(id); };
  const mesi = (st.analisiChiusi[pid] || []).filter(r => r.vpg != null && meseDi(r.mese) < ora)
    .sort((a, b) => a.mese < b.mese ? 1 : -1).slice(0, 12);
  const somme = new Map();
  for(const r of mesi) for(const l of (Array.isArray(r.linee) ? r.linee : []))
    somme.set(l.codice, (somme.get(l.codice) || 0) + vpLineaVeri(l.codice, Number(l.vpg) || 0, meseDi(r.mese), sotto));
  const [codice, vp] = [...somme.entries()].sort((a, b) => b[1] - a[1])[0] || [];
  if(codice == null) return { nome:null, vp:0, mesi:mesi.length };
  const p = st.struttura.find(x => x.codice_amway === codice);
  return { nome:p ? p.nome : `Codice ${codice}`, vp, mesi:mesi.length };
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { lineaPiuForte, vpLineaVeri });
function tendenzaDi(valori){
  const v = valori.filter(x => x != null);
  if(v.length < 4) return null;
  const ultimi = v.slice(-3), prima = v.slice(-6, -3);
  const a = somma(ultimi.map(x => ({ x })), "x") / ultimi.length, b = somma(prima.map(x => ({ x })), "x") / prima.length;
  if(!b) return a > 0 ? "in crescita" : "stabile";
  return a > b * 1.1 ? "in crescita" : a < b * 0.9 ? "in calo" : "stabile";
}
const INIZIO_STABILITA = "2026-10";
function sogliaCl21(r, pct, livelli){ const i = livelli.reduce((x, l, j) => (Number(pct) || 0) >= l ? j : x, 0); return r.soglie[i]; }
function vAnalisi(){
  const pid = st.analisiId, mio = pid === st.profilo.id, righe = st.analisi[pid];
  const indietro = `<button class="btn link" data-act="analisi-indietro" style="padding:0">‹ Indietro</button>`;
  if(!righe) return `${indietro}<p class="muted">Carico i numeri…</p>`;
  const nome = mio ? "" : nomeDi(pid);
  const breve = m => MESI[Number(meseDi(m).slice(5)) - 1].slice(0, 3);
  const conReport = righe.filter(r => r.vpg != null);
  if(!conReport.length) return `${indietro}<div class="card"><span class="eyebrow">${mio ? "La mia analisi" : `Analisi di ${esc(nome)}`}</span>
    <p class="small" style="margin:6px 0 0">Ancora nessun report importato in questo anno fiscale (da settembre).</p></div>`;
  /* le linee frontali: per codice, con nome, VP di gruppo e percentuale di ogni mese */
  /* i VP di ogni linea sono quelli veri: comprese le persone al 21% dentro la linea (vpLineaVeri); la percentuale resta
     quella della mappa. aggiunti[i] = i VP delle qualificate aggiunti nel mese i (per il peso sul gruppo) */
  const linee = new Map(), aggiunti = righe.map(() => 0), giu = new Map();
  const sotto = id => { if(!giu.has(id)) giu.set(id, alberoSotto(id, 0).map(y => y.p.id)); return giu.get(id); };
  righe.forEach((r, i) => (r.linee || []).forEach(l => {
    const k = l.codice; if(!linee.has(k)) linee.set(k, { nome:l.nome || `Codice ${l.codice}`, mesi:righe.map(() => null) });
    const vpg = Number(l.vpg) || 0, vp = vpLineaVeri(l.codice, vpg, meseDi(r.mese), sotto);
    aggiunti[i] += vp - vpg;
    linee.get(k).mesi[i] = { vp, pct:l.percentuale != null ? Number(l.percentuale) : percentualeDa(vpg) };
  }));
  const ultimo = righe.length - 1 - [...righe].reverse().findIndex(r => r.vpg != null);
  const gruppoUltimo = (Number(righe[ultimo].vpg) || 0) + aggiunti[ultimo];
  const lista = [...linee.values()].sort((a, b) => ((b.mesi[ultimo] || {}).vp || 0) - ((a.mesi[ultimo] || {}).vp || 0));
  const forte = lineaPiuForte(pid), caricati = !!st.analisiChiusi[pid];
  const mesi21 = conReport.filter(r => Number(r.percentuale) >= 21).length;
  const media = somma(conReport.map(r => ({ v:Number(r.vpg) || 0 })), "v") / conReport.length;
  const cella = x => x ? `<td class="num p${x.pct || 0}"><b>${num(x.vp)}</b><br><span>${x.pct ? x.pct + "%" : "–"}</span></td>` : `<td class="num faint">–</td>`;
  const tend = t => t ? `<td class="t-${t.split(" ").pop()}">${{ "in crescita":"↗", "in calo":"↘", stabile:"→" }[t]} ${t}</td>` : "<td>–</td>";
  const testa = `<tr><th class="nome"></th>${righe.map(r => `<th>${breve(r.mese)}</th>`).join("")}`;
  const tabLinee = `<div class="tab-consigli"><table class="analisi">
      <thead>${testa}<th>peso</th><th>mesi 21%</th><th>tendenza</th></tr></thead>
      <tbody>${lista.map(l => `<tr><td class="nome">${esc(l.nome)}</td>${l.mesi.map(cella).join("")}
        <td class="num">${gruppoUltimo && l.mesi[ultimo] ? Math.round(l.mesi[ultimo].vp / gruppoUltimo * 100) + "%" : "–"}</td>
        <td class="num">${l.mesi.filter(x => x && x.pct >= 21).length}</td>${tend(tendenzaDi(l.mesi.map(x => x ? x.vp : null)))}</tr>`).join("")}
        <tr class="totale"><td class="nome">${mio ? "Tutto il tuo gruppo" : "Tutto il gruppo"}</td>${righe.map(r => cella(r.vpg != null
          ? { vp:Number(r.vpg) || 0, pct:r.percentuale != null ? Number(r.percentuale) : percentualeDa(Number(r.vpg) || 0) } : null)).join("")}
          <td class="num">100%</td><td class="num">${mesi21}</td>${tend(tendenzaDi(righe.map(r => r.vpg != null ? Number(r.vpg) : null)))}</tr></tbody>
    </table></div>`;
  const tabCl21 = stabilitaCl21() || { livelli:[], righe:[] };
  const stab = [{ k:"personali", nome:mio ? "I tuoi nuovi iscritti (con il tuo link)" : "Nuovi iscritti con il suo link" }]
    .concat(tabCl21.righe.filter(r => !r.scritto));
  const tabStab = `<div class="tab-consigli"><table class="analisi">
      <thead>${testa}</tr></thead>
      <tbody>${stab.map(r => `<tr><td class="nome">${esc(r.nome)}</td>${righe.map(x => { const v = Number(x[r.k]) || 0;
        /* i conteggi ci sono da quando c'è la Guida (fine ottobre 2026); senza report del mese niente soglia */
        if(meseDi(x.mese) < INIZIO_STABILITA || (r.soglie && x.vpg == null)) return `<td class="num faint">–</td>`;
        if(!r.soglie) return `<td class="num">${num(v)}</td>`;
        const s = sogliaCl21(r, x.percentuale, tabCl21.livelli);
        return `<td class="num ${v >= s ? "ok" : "manca"}">${num(v)}<br><span>su ${num(s)}</span></td>`; }).join("")}</tr>`).join("")}</tbody>
    </table></div>`;
  const cond = mio ? { cl21:st.guida.cl21, obiettivi:[...st.guida.obiettivi].map(([chiave, a_settimana]) => ({ chiave, a_settimana })), fatti:st.guida.fatti } : st.condivisi[pid];
  const scritti = tabCl21.righe.filter(r => r.scritto);
  const blocco = cond ? `<ul class="req">${scritti.map(r => `<li><span class="grow">${esc(r.nome)}</span><span class="num">${
      cond.cl21 && cond.cl21[r.k] != null ? num(cond.cl21[r.k]) : "–"}</span></li>`).join("")}</ul>
    ${mio ? "" : `<p class="small" style="margin:8px 0 0"><b>Abitudini di questa settimana</b>: ${["formazione", "sponsor"].map(k => {
      const o = (cond.obiettivi || []).find(x => x.chiave === k), f = (cond.fatti || []).filter(x => x.chiave === k && x.giorno >= settimana()).length;
      return `${ABITUDINI[k].nome.toLowerCase()} ${f} su ${o ? o.a_settimana : ABITUDINI[k].base}`; }).join(" · ")}</p>`}`
    : `<p class="small" style="margin:6px 0 0">Non li ha condivisi: li vede solo ${esc(nome)}.</p>`;
  return `${indietro}
  <div class="card analisi-riep">
    <span class="eyebrow">${mio ? "La mia analisi" : `Analisi di ${esc(nome)}`} · anno fiscale</span>
    <div class="numeri-guida analisi-numeri">
      <div><b class="num">${conReport.length} su ${righe.length}</b><span>mesi con il report</span></div>
      <div><b class="num">${mesi21}</b><span>mesi al 21%</span></div>
      <div><b class="num">${num(Math.round(media))}</b><span>VP di gruppo medio</span></div>
      <div class="linea-forte"><b style="font-size:16px">${forte.nome ? esc(forte.nome) : "–"}</b><span>linea più forte · ${!caricati ? "…"
        : forte.mesi === 1 ? "ultimo mese chiuso" : forte.mesi ? `ultimi ${num(forte.mesi)} mesi chiusi` : "dopo la chiusura del primo mese"}</span></div>
    </div>
  </div>
  <div class="card analisi-linee">
    <span class="eyebrow">Andamento delle linee</span>
    <p class="small" style="margin:4px 0 0">VP di gruppo e percentuale di ogni linea frontale, mese per mese, comprese le persone qualificate
      (21% e oltre) dentro la linea. Peso: quanto conta la linea sul gruppo nell'ultimo mese. Tendenza: ultimi 3 mesi rispetto ai 3 prima.</p>
    ${lista.length ? tabLinee : `<p class="muted" style="margin:8px 0 0">Nei report non ci sono linee frontali.</p>`}
  </div>
  <div class="card analisi-stabilita">
    <span class="eyebrow">Stabilità Cum Laude 21 mese per mese</span>
    <p class="small" style="margin:4px 0 0">Sotto ogni numero, quello che serve per una qualifica solida alla percentuale di quel mese.</p>
    ${tabStab}
    <p class="small" style="margin:10px 0 0"><b>Scritti a mano</b> (il valore di oggi)</p>
    ${blocco}
  </div>`;
}
Object.assign(AZIONI, {
  "apri-analisi"(el){ apriAnalisi(el.dataset.id || st.profilo.id); },
  "analisi-indietro"(){ if(tornaIndietro()) return;
    st.vista = st.analisiId === st.profilo.id ? "io" : "scheda"; render(); window.scrollTo(0, 0); }
});

/* ---- 11g. Il movimento (scelte di Stefano dalla tavola di prova: "Vivace"; tra le schede "Una sopra l'altra") ----
   Tra le pagine e le schede: andando avanti la nuova scorre da destra sopra la vecchia, che si sposta un poco e si
   scurisce; tornando indietro quella di sopra scivola via e lascia vedere quella sotto. Tutto il resto (pulsanti, numeri, barre,
   finestre dal basso, messaggi) ha un leggero rimbalzo. Ai traguardi personali i coriandoli, una volta sola per periodo.
   Con "riduci animazioni" attivo sul telefono non si muove niente (il traguardo si scrive e basta). */
const SOBRIA = { dur:180, ease:"cubic-bezier(.2,.7,.2,1)" };
const SCORRE = { dur:340, ease:"cubic-bezier(.32,.72,0,1)" };
const VIVACE = { dur:280, ease:"cubic-bezier(.34,1.56,.64,1)", salto:1.32 };
const FESTE = { piccola:{ pezzi:130, misura:[7, 12], tempo:1900, cannoni:false }, grande:{ pezzi:240, misura:[7, 13], tempo:2600, cannoni:true } };
const ORDINE_PAGINE = ["io", "persone", "experience", "gruppo", "obiettivo", "scheda"], ORDINE_SEZIONI = ["target", "lista", "clienti"];
const fermo = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
function anima(el, frame, m, opz){
  if(!el || !el.animate || fermo()) return Promise.resolve();
  m = m || SOBRIA;
  return el.animate(frame, Object.assign({ duration:m.dur, easing:m.ease || "ease-out" }, opz)).finished.catch(() => {});
}
/* prima di ridisegnare: dove eravamo, le barre e i numeri, il foglio aperto */
function fotoMovimento(){
  const f = { barre:new Map(), numeri:new Map(), foglio:st.foglioPrima || null };
  document.querySelectorAll("#app .bar[aria-label]").forEach(b => f.barre.set(b.getAttribute("aria-label"), Number(b.getAttribute("aria-valuenow"))));
  document.querySelectorAll("#app .obiettivo, #azioni button[data-act]").forEach(el => {
    const k = el.dataset.act || (el.querySelector(".bar") || {}).getAttribute?.("aria-label"), n = el.querySelector(".num, b");
    if(k && n) f.numeri.set(k, n.textContent); });
  return f;
}
/* dove eravamo all'ultimo disegno (lo stato cambia prima di render, quindi si confronta con questo) */
let vistaPrima = null;
function muoviDopo(prima){
  const dettaglio = !!(st.personaId || st.invitoId || st.schedaId || st.vista === "experience" && st.expPersonaId);
  const ora = { chiave:[st.fase, st.vista, st.sezPersone, st.personaId, st.schedaId, st.invitoId, st.expPersonaId].join("|"), pagina:st.vista, sez:st.sezPersone, dettaglio };
  const app = document.getElementById("app"), v = vistaPrima;
  if(v && v.chiave !== ora.chiave && st.fase === "home" && v.chiave.startsWith("home|")){
    /* la direzione: verso destra si va avanti (pagina dopo, una scheda che si apre), verso sinistra si torna */
    let verso = ORDINE_PAGINE.indexOf(st.vista) - ORDINE_PAGINE.indexOf(v.pagina);
    if(!verso && st.vista === "experience") verso = dettaglio === v.dettaglio ? 0 : dettaglio ? 1 : -1;
    if(!verso && st.vista === "persone") verso = dettaglio !== v.dettaglio ? (dettaglio ? 1 : -1) : ORDINE_SEZIONI.indexOf(st.sezPersone) - ORDINE_SEZIONI.indexOf(v.sez);
    if(prima.pagina) unaSopraLAltra(app, prima.pagina, Math.sign(verso) || st.versoNav || 1);
  }
  /* le barre si riempiono scorrendo (anche quando si apre la pagina), i numeri cambiati fanno un salto */
  document.querySelectorAll("#app .bar[aria-label]").forEach(b => {
    const k = b.getAttribute("aria-label"), adesso = Number(b.getAttribute("aria-valuenow")), dPrima = prima.barre.has(k) ? prima.barre.get(k) : 0;
    if(dPrima !== adesso) anima(b.firstElementChild, [{ width:dPrima + "%" }, { width:adesso + "%" }], { dur:VIVACE.dur * 2.4, ease:VIVACE.ease });
  });
  document.querySelectorAll("#app .obiettivo, #azioni button[data-act]").forEach(el => {
    const k = el.dataset.act || (el.querySelector(".bar") || {}).getAttribute?.("aria-label"), n = el.querySelector(".num, b");
    if(k && n && prima.numeri.has(k) && prima.numeri.get(k) !== n.textContent)
      anima(n, [{ transform:"scale(1)" }, { transform:`scale(${VIVACE.salto})`, offset:.4 }, { transform:"scale(1)" }], { dur:VIVACE.dur * 2.2, ease:VIVACE.ease });
  });
  /* il foglio dal basso: sale quando si apre */
  const box = document.querySelector("#sheet .sheet-box");
  if(st.sheet && !prima.foglio && box){
    anima(box.parentNode, [{ opacity:0 }, { opacity:1 }], { dur:200 });
    anima(box, [{ transform:"translateY(100%)" }, { transform:"none" }], { dur:VIVACE.dur * 1.5, ease:"cubic-bezier(.34,1.25,.64,1)" });
  }
  st.foglioPrima = st.sheet || null;
  st.versoNav = null;
  vistaPrima = ora;
  controllaTraguardi();
}
/* la pagina di prima: se ne tiene una copia ferma dove era (con lo scorrimento), per farle passare sopra la nuova */
function cambioPagina(){
  const v = vistaPrima;
  return !!v && st.fase === "home" && v.chiave.startsWith("home|") && !fermo()
    && v.chiave !== [st.fase, st.vista, st.sezPersone, st.personaId, st.schedaId, st.invitoId, st.expPersonaId].join("|");
}
function fotoPagina(app){
  document.querySelectorAll(".pagina-prima").forEach(x => x.remove());
  const copia = document.createElement("div");
  copia.className = "pagina-prima"; copia.setAttribute("aria-hidden", "true");
  const dentro = app.cloneNode(true); dentro.removeAttribute("id"); dentro.style.marginTop = -window.scrollY + "px";
  dentro.querySelectorAll("[id]").forEach(x => x.removeAttribute("id"));
  copia.appendChild(dentro);
  return copia;
}
function unaSopraLAltra(app, copia, verso){
  document.body.appendChild(copia);
  const fine = () => { copia.remove(); app.classList.remove("in-cima", "sotto"); };
  if(verso > 0){
    /* avanti: la nuova scorre sopra */
    app.classList.add("in-cima");
    anima(app, [{ transform:"translateX(100%)" }, { transform:"none" }], SCORRE);
    anima(copia, [{ transform:"none", filter:"brightness(1)" }, { transform:"translateX(-25%)", filter:"brightness(.8)" }], SCORRE).then(fine);
  } else {
    /* indietro: quella di sopra scivola via */
    copia.classList.add("sopra"); app.classList.add("sotto");
    anima(app, [{ transform:"translateX(-25%)", filter:"brightness(.8)" }, { transform:"none", filter:"brightness(1)" }], SCORRE);
    anima(copia, [{ transform:"none" }, { transform:"translateX(100%)" }], SCORRE).then(fine);
  }
}
/* il foglio chiuso scende: se ne fa una copia che scivola via mentre l'app va avanti */
function chiudiFoglioPiano(contenitore){
  const vecchio = contenitore.firstElementChild;
  if(!vecchio || fermo()) return;
  const copia = vecchio.cloneNode(true);
  copia.removeAttribute("data-act"); copia.style.pointerEvents = "none"; copia.setAttribute("aria-hidden", "true");
  document.body.appendChild(copia);
  /* chiuso tirando giù: scende da dove l'ha lasciato il dito */
  const da = (vecchio.firstElementChild && vecchio.firstElementChild.style.transform) || "none";
  copia.style.background = ""; copia.style.opacity = "";
  anima(copia.firstElementChild, [{ transform:da }, { transform:"translateY(100%)" }], { dur:220, ease:"cubic-bezier(.4,0,1,1)" });
  anima(copia, [{ opacity:1 }, { opacity:0 }], { dur:240 }).then(() => copia.remove());
}

/* I traguardi personali: obiettivo contatti e piani della settimana (piccola festa), VP del mese, nuova tappa del
   percorso, primo cliente e primo partner dalla lista (grande festa). Si festeggia solo nel momento in cui succede. */
let traguardiPrima = null;
function valoriTraguardi(){
  const p = percorso(), m = meseDi(oggi());
  const sr = serie();
  return { fila:sr.fila, recordPrima:sr.recordPrima, contatti:fattoSettimana("contatto"), piani:fattoSettimana("piano"), vp:vpMese(m) || 0, tappa:p.indice, nomeTappa:(p.raggiunta || {}).nome,
    tappaSenzaFesta:!!p.raggiunta && p.raggiunta.chiave === "primo_ordine" && ordineSenzaPromozione(),
    clienti:st.persone.filter(x => x.esito === "cliente").length, partner:st.persone.filter(x => x.esito === "partner").length,
    obContatti:Number(st.goal.obiettivo_contatti) || 0, obPiani:Number(st.goal.obiettivo_piani) || 0, obVp:Number(st.goalMese.obiettivo_vp) || 0, settimana:settimana(), mese:m };
}
function controllaTraguardi(){
  if(st.fase !== "home" || !st.profilo || !st.goal || !st.goalMese){ traguardiPrima = null; return; }
  /* la festa a fine fase 2 e fase 3 del percorso: anche all'apertura (la mappa del primo ordine arriva da un import) */
  const ff = festaFaseDaFare();
  if(ff){ for(const k of ff.segna) salvaLocale(k, "1"); mostraTraguardo({ tipo:"fase", n:ff.n, poi:ff.poi }); }
  /* la festa del Path to Bronze (strategia, punto 5): anche all'apertura (arriva con la mappa), una volta sola per persona */
  const fp = ff ? null : festaPtbDaFare();
  if(fp){ salvaLocale(chiaveFestaPtb(fp.id), "1"); mostraTraguardo(Object.assign({ tipo:"ptb" }, fp)); }
  const v = valoriTraguardi(), a = traguardiPrima;
  traguardiPrima = v;
  if(!a || a.settimana !== v.settimana && a.mese !== v.mese) return;
  const una = (chiave, tipo, titolo, sotto) => {
    const k = `growup-team.festa.${st.profilo.id}.${chiave}`;
    if(leggiLocale(k)) return;
    salvaLocale(k, "1"); festeggia(tipo, titolo, sotto);
  };
  const passato = (x, y, ob) => ob > 0 && x < ob && y >= ob;
  /* consegna 9: i traguardi grandi a tutto schermo (con i coriandoli), i piccoli restano l'annuncio */
  const grande = (chiave, t) => { const k = `growup-team.festa.${st.profilo.id}.${chiave}`; if(leggiLocale(k)) return; salvaLocale(k, "1"); mostraTraguardo(t); };
  const nuovoDi = esito => st.persone.filter(x => x.esito === esito).sort((x, y) => String(x.creato_il) < String(y.creato_il) ? 1 : -1)[0];
  if(ff) return;
  if(passato(a.vp, v.vp, v.obVp) && a.mese === v.mese) grande(`vp.${v.mese}`, { tipo:"vp", v });
  else if(v.tappa > a.tappa && v.nomeTappa && !v.tappaSenzaFesta) grande(`tappa.${v.tappa}`, { tipo:"tappa", v });
  else if(a.clienti === 0 && v.clienti > 0) grande("primo-cliente", { tipo:"cliente", p:nuovoDi("cliente") });
  else if(a.partner === 0 && v.partner > 0) grande("primo-partner", { tipo:"partner", p:nuovoDi("partner") });
  /* la serie: a 4, 8, 12, 26 e 52 settimane di fila a tutto schermo; gli altri record e l'inizio con l'annuncio */
  else if(v.fila > a.fila && SERIE_TAPPE.includes(v.fila)) grande(`serie.${v.fila}.${v.settimana}`, { tipo:"serie", v });
  else if(v.fila > a.fila && v.fila >= 2 && v.fila > v.recordPrima) una(`serie-record.${v.fila}.${v.settimana}`, "piccola", `Nuovo record: ${v.fila} settimane di fila!`, "La tua serie continua");
  else if(a.fila === 0 && v.fila === 1) una(`serie-inizio.${v.settimana}`, "piccola", "La tua serie è iniziata!", "5 giorni attivi questa settimana");
  else if(passato(a.contatti, v.contatti, v.obContatti) && a.settimana === v.settimana)
    una(`contatti.${v.settimana}`, "piccola", "Obiettivo contatti raggiunto!", `${plur(v.contatti, "contatto", "contatti")} questa settimana`);
  else if(passato(a.piani, v.piani, v.obPiani) && a.settimana === v.settimana)
    una(`piani.${v.settimana}`, "piccola", "Obiettivo piani raggiunto!", `${plur(v.piani, "piano", "piani")} questa settimana`);
}

/* La festa a fine fase (13 novembre 2026, scelta di Stefano): quando il nuovo chiude la fase 2 (incontro con lo sponsor
   fissato e 30 nomi nella Lista, qualunque dei due arrivi per ultimo) e la fase 3 (il primo ordine nella mappa), un
   traguardo a tutto schermo come gli altri. Una volta sola per fase, ricordata su questo telefono. Vale anche nella
   versione semplificata. La fase 4 ha già la sua festa (vFesta): se è dovuta quella, niente festa di fase.
   - Fase 2: «Ora …» dice la fase che viene dopo davvero: di solito il primo ordine; se il primo ordine c'è già (o è in
     attesa della mappa), i due binari. Se il primo ordine era già nella mappa, la festa della fase 3 non si ripete.
   - Fase 3: solo quando il primo ordine lo mostra la mappa (non con la qualifica dichiarata all'ingresso) e la fase 2 è
     chiusa: se la mappa arriva prima dei 30 nomi, la festa è una sola, quella della fase 2. */
const chiaveFestaFase = n => `growup-team.festa.${st.profilo.id}.fase.${n}`;
const POI_ORDINE = "Ora il primo ordine.", POI_BINARI = "Ora i due binari: il primo piano e il primo cliente.";
function festaFaseDaFare(){
  if(!percorsoAttivo() || festaDaFare()) return null;
  const x = fasiPercorso(), f = x.fasi;
  if(!f[0].fatto || !f[1].fatto) return null;
  const k2 = chiaveFestaFase(2), k3 = chiaveFestaFase(3), ordineMappa = f[2].fatto && !!x.ord.mappa;
  if(leggiLocale(k2) !== "1") return { n:2, poi:f[x.qui].k === "ordine" ? POI_ORDINE : POI_BINARI, segna:ordineMappa ? [k2, k3] : [k2] };
  if(ordineMappa && leggiLocale(k3) !== "1") return { n:3, poi:POI_BINARI, segna:[k3] };
  return null;
}
/* ==== La tua strategia, punto 5: la festa del Path to Bronze ====
   Quando il partner (se la sua qualifica dichiarata è sotto Bronze Foundation) o una persona che aiuta (in una sua
   casella) ha il Path to Bronze completo nella mappa: un traguardo a tutto schermo, «Giada ha fatto il suo Path to Bronze:
   ora aiuta le sue 3». Una volta sola per persona, ricordata su questo telefono (growup-team.festa.<id>.ptb.<persona>);
   coriandoli solo senza «riduci animazioni» (come tutti i traguardi). Nessuna notifica allo sponsor.
   Da lì le sue linee nuove diventano i suggerimenti: in cima alla strategia «Scegli chi aiutare» le mette nelle caselle. */
const chiaveFestaPtb = pid => `growup-team.festa.${st.profilo.id}.ptb.${pid}`;
const chiavePtbNo = pid => `growup-team.strategia-ptb-no.${st.profilo.id}.${pid}`;
/* chi ha il Path to Bronze completo e conta: io e le persone nelle mie caselle, solo se il Path to Bronze è il loro
   obiettivo (ptbObiettivo: sotto Bronze Foundation e mai al 9% con 3 linee in una mappa) */
function ptbCompleti(){
  if(!st.profilo || percorsoAttivo()) return [];
  let x;
  try{ x = strategiaAttuale(); }catch(e){ return []; }
  const out = [];
  const io = st.profilo.id, mio = ptbObiettivo(io) ? pathToBronze(io) : null;
  if(mio && mio.completo) out.push({ id:io, nome:st.profilo.nome, io:true, ptb:mio });
  for(const c of x.caselle || []) if(c.tipo === "aiuta" && !out.some(y => y.id === c.persona_id)){
    const p = st.struttura.find(y => y.id === c.persona_id), ptb = p && ptbObiettivo(p.id) && pathToBronze(p.id);
    if(ptb && ptb.completo) out.push({ id:p.id, nome:p.nome, io:false, ptb });
  }
  return out;
}
function festaPtbDaFare(){ return ptbCompleti().find(y => leggiLocale(chiaveFestaPtb(y.id)) !== "1") || null; }
function htmlTraguardoPtb(t){
  const linee = t.ptb.linee.filter(l => l.ok), quante = t.ptb.richieste;
  return `<span class="eyebrow">La tua strategia · Path to Bronze</span>
    <h1 id="traguardo-titolo">${t.io ? "Hai fatto il tuo Path&nbsp;to&nbsp;Bronze!" : `${esc(nomeSaluto(t.nome))} ha fatto il suo Path&nbsp;to&nbsp;Bronze!`}</h1>
    <p><b>${t.io ? `Ora aiuta le tue ${num(quante)}.` : `Ora aiuta le sue ${num(quante)}.`}</b></p>
    <ul class="festa-l">
      <li><span class="segno" aria-hidden="true">✓</span><span><b>${num(t.ptb.personali)} VP personali</b><br><span class="small">su ${num(t.ptb.vpPersonali)}</span></span></li>
      ${linee.map(l => `<li><span class="segno" aria-hidden="true">✓</span><span><b>${esc(l.nome)}</b><br><span class="small">${num(l.vp)} VP · linea nuova</span></span></li>`).join("")}
    </ul>
    <p class="small">VP: ${esc(testoMappaStrategia(t.ptb.mese, t.ptb.datiAl))}</p>`;
}
/* dopo la festa: le sue linee nuove (chi è nell'app) che non sono ancora in una casella */
function lineeDopoPtb(caselle){
  const gia = new Set((caselle || []).filter(c => c.tipo === "aiuta").map(c => c.persona_id)), out = [];
  for(const y of ptbCompleti()){
    if(leggiLocale(chiaveFestaPtb(y.id)) !== "1" || leggiLocale(chiavePtbNo(y.id)) === "1") continue;
    const l = y.ptb.linee.filter(z => z.id && z.id !== st.profilo.id && !gia.has(z.id) && st.struttura.some(p => p.id === z.id));
    if(l.length) out.push({ chi:y, linee:l });
  }
  return out;
}
function vDopoPtb(caselle){
  const d = lineeDopoPtb(caselle)[0];
  if(!d) return "";
  const chi = d.chi.io ? "Hai fatto il tuo Path to Bronze" : `${esc(nomeSaluto(d.chi.nome))} ha fatto il suo Path to Bronze`;
  return `<div class="dopo-ptb"><p class="small" style="margin:0"><span class="segno-ok" aria-hidden="true">✓</span> ${chi}: ${d.chi.io ? "le tue" : "le sue"} linee nuove
    sono ${d.linee.map(l => `<b>${esc(l.nome)}</b>`).join(", ")}.</p>
    <div class="row"><button class="btn small" data-act="ptb-scegli" data-id="${esc(d.chi.id)}">Scegli chi aiutare</button>
      <button class="btn small" data-act="ptb-no" data-id="${esc(d.chi.id)}">Non ora</button></div></div>`;
}
Object.assign(AZIONI, {
  /* «Cambia» con le sue linee nuove: al posto della sua casella (se è una persona che aiuto) e nelle caselle libere o da trovare */
  "ptb-scegli"(el){
    const x = strategiaAttuale(), d = lineeDopoPtb(x.caselle).find(y => y.chi.id === el.dataset.id);
    if(!d) return;
    const c = x.caselle.slice(), l = d.linee.slice();
    const posti = c.map((y, i) => y.tipo === "aiuta" && y.persona_id === d.chi.id ? i : -1).filter(i => i >= 0)
      .concat(c.map((y, i) => !y.tipo ? i : -1).filter(i => i >= 0), c.map((y, i) => y.tipo === "nuova_linea" || y.tipo === "profondita" ? i : -1).filter(i => i >= 0));
    for(const i of posti){ const z = l.shift(); if(!z) break; c[i] = { tipo:"aiuta", persona_id:z.id, linea_id:lineaDiPersona(z.id) }; }
    st.strategiaBozza = { n:c.length, caselle:c }; st.strategiaModifica = true; st.sheet = "strategia"; render();
  },
  "ptb-no"(el){ salvaLocale(chiavePtbNo(el.dataset.id), "1"); render(); }
});
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { festaPtbDaFare, ptbCompleti });

const SERIE_TAPPE = [4, 8, 12, 26, 52];
/* Un traguardo grande a tutto schermo (consegna 9): sopra la pagina, una volta sola, con un solo pulsante «Continua» */
function htmlTraguardo(t){
  if(t.tipo === "ptb") return htmlTraguardoPtb(t);
  const nome = esc(nomeSaluto(st.profilo.nome)), m = meseDi(oggi());
  if(t.tipo === "tappa"){
    const { indice, attuale } = percorso(), tot = totTappe(), n = numeriMese(m);
    return `<span class="eyebrow">Tappa raggiunta · ${indice} di ${tot}</span>
      <h1 id="traguardo-titolo">${esc(t.v.nomeTappa)}</h1>
      <p>Il tuo percorso va avanti, ${nome}.</p>
      ${n.mappa ? `<div class="numeri-traguardo"><div><span>VP personali</span><b>${num(n.personali)}</b></div><div><span>VP di gruppo</span><b>${num(n.gruppo)}</b></div></div>
      <p class="small">${esc(testoMappa(m).replace(/^./, c => c.toUpperCase()))}</p>` : ""}
      ${attuale ? `<div class="riquadro"><span class="eyebrow">La prossima tappa</span><span><b>${esc(attuale.nome)}</b>${requisitiTesto(attuale) ? ` · ${esc(requisitiTesto(attuale))}` : ""}</span></div>` : ""}`;
  }
  if(t.tipo === "fase") return `<span class="eyebrow">Percorso di partenza · fase ${t.n} di 5</span>
      <h1 id="traguardo-titolo">Fase ${t.n}<br>completata!</h1>
      <p>${t.n === 2 ? `${NOMI_PARTENZA} nomi nella Lista e l'incontro con il tuo sponsor fissato.` : "Il tuo primo ordine è nella mappa."}</p>
      <p><b>${esc(t.poi)}</b></p>`;
  if(t.tipo === "vp") return `<span class="eyebrow">Obiettivo del mese</span>
      <h1 id="traguardo-titolo">Obiettivo VP<br>raggiunto!</h1>
      <div class="numeri-traguardo"><div><span>VP personali a ${esc(nomeMese(m).split(" ")[0])}</span><b>${num(t.v.vp)}</b></div><div><span>Il tuo obiettivo</span><b>${num(t.v.obVp)}</b></div></div>
      <p>Ce l'hai fatta, ${nome}.</p>`;
  if(t.tipo === "cliente" || t.tipo === "partner"){
    const cli = t.tipo === "cliente";
    return `<span class="eyebrow">Traguardo</span>
      <h1 id="traguardo-titolo">Il tuo primo<br>${cli ? "cliente" : "partner"}!</h1>
      ${t.p ? `<ul class="festa-l"><li><span class="segno" aria-hidden="true">✓</span><span><b>${esc(t.p.nome)}</b><br><span class="small">dalla tua Lista · il ${dataIt(oggi())}</span></span></li></ul>` : ""}
      <p>${cli ? "Da qui l'app ti ricorda quando un suo prodotto sta per finire e quando chiedere un parere."
        : "Quando sarà nella tua mappa importata, invitalo in Growup dalla sua scheda del Gruppo: avrà il suo percorso di partenza."}</p>`;
  }
  if(t.tipo === "serie"){
    const s = serie(), ultime = s.settimane.slice(-4), prima = t.v.recordPrima;
    return `<span class="eyebrow fuoco">${ICONA_SERIE} La tua serie${t.v.fila > prima ? " · nuovo record" : ""}</span>
      <h1 id="traguardo-titolo">${num(t.v.fila)} settimane<br>di fila</h1>
      <p>${t.v.fila === 4 ? "Un mese intero di costanza." : t.v.fila === 52 ? "Un anno intero di costanza." : "La costanza fa la differenza."}${prima ? ` Il record di prima era ${num(prima)}.` : ""}</p>
      <div class="settimane-serie">${ultime.map(w => `<div><i aria-hidden="true">✓</i>${esc(dataIt(w.lun).split(" ").slice(0, 2).join(" "))}<br>${w.giorni} giorni</div>`).join("")}</div>
      ${s.settimane.length > 4 ? `<p class="small">e altre ${s.settimane.length - 4} settimane prima</p>` : ""}
      <p class="small">Una settimana vale con almeno 5 giorni attivi su 7.</p>`;
  }
  return "";
}
function mostraTraguardo(t){
  const corpo = htmlTraguardo(t);
  if(!corpo) return;
  document.querySelectorAll(".traguardo").forEach(x => x.remove());
  const el = document.createElement("div");
  el.className = "festa traguardo"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "traguardo-titolo");
  el.innerHTML = `${corpo}<button class="btn primary wide" data-act="traguardo-chiudi">Continua</button>`;
  document.body.appendChild(el);
  festeggia("grande", "", "", true);
  const b = el.querySelector("button"); if(b) b.focus();
}

/* I coriandoli: disegnati qui, senza librerie, nei colori dell'app; con un "tic" del telefono (Android) */
const COLORI_FESTA = ["#13795b", "#34c08f", "#c26a3d", "#e08a5a", "#f08a4b", "#f3d9a8", "#0a3a2c"];
function festeggia(tipo, titolo, sotto, soloCoriandoli){
  const f = FESTE[tipo] || FESTE.piccola;
  if(!soloCoriandoli){
  const avviso = document.createElement("div");
  avviso.className = "annuncio-festa"; avviso.setAttribute("role", "status");
  avviso.innerHTML = `<b>${esc(titolo)}</b><span>${esc(sotto || "")}</span>`;
  document.body.appendChild(avviso);
  anima(avviso, [{ opacity:0, transform:`translate(-50%, -50%) scale(${tipo === "grande" ? .8 : .9})` }, { opacity:1, transform:"translate(-50%, -50%) scale(1)" }],
    { dur:VIVACE.dur * 1.8, ease:VIVACE.ease });
  setTimeout(() => anima(avviso, [{ opacity:1 }, { opacity:0 }], { dur:220 }).then(() => avviso.remove()), f.tempo);
  }
  /* la vibrazione solo dopo un tocco (il Platino si può riconoscere all'apertura dell'app) */
  try{ if(navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(tipo === "grande" ? [30, 40, 30] : 25); }catch(e){}
  if(fermo()) return;
  const cv = document.createElement("canvas"), k = window.devicePixelRatio || 1;
  cv.className = "coriandoli"; cv.setAttribute("aria-hidden", "true"); document.body.appendChild(cv);
  const W = cv.width = innerWidth * k, H = cv.height = innerHeight * k, ctx = cv.getContext("2d"), pezzi = [], rnd = (a, b) => a + Math.random() * (b - a);
  if(!ctx){ cv.remove(); return; }
  const spara = (x, y, n, ang, apertura, forza) => { for(let i = 0; i < n; i++){ const a = ang + rnd(-apertura, apertura), v = rnd(.55, 1) * forza * k;
    pezzi.push({ x, y, vx:Math.cos(a) * v, vy:Math.sin(a) * v, r:rnd(0, 6.28), vr:rnd(-.25, .25), m:rnd(f.misura[0], f.misura[1]) * k,
      c:COLORI_FESTA[i % COLORI_FESTA.length], forma:Math.random() < .25 ? "nastro" : Math.random() < .3 ? "tondo" : "foglio", oscilla:rnd(0, 6.28) }); } };
  spara(W / 2, H * .36, f.pezzi, -Math.PI / 2, Math.PI, 15);
  if(f.cannoni){ spara(0, H * .8, 70, -Math.PI / 3.2, .35, 21); spara(W, H * .8, 70, -Math.PI + Math.PI / 3.2, .35, 21); }
  const inizio = performance.now();
  (function giro(t){
    const p = (t - inizio) / f.tempo;
    ctx.clearRect(0, 0, W, H);
    for(const q of pezzi){
      q.vx *= .985; q.vy = q.vy * .985 + .32 * k; q.oscilla += .12; q.x += q.vx + Math.sin(q.oscilla) * .6 * k; q.y += q.vy; q.r += q.vr;
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, (1 - p) * 2.2)); ctx.translate(q.x, q.y); ctx.rotate(q.r); ctx.fillStyle = q.c;
      if(q.forma === "tondo"){ ctx.beginPath(); ctx.arc(0, 0, q.m * .4, 0, 6.28); ctx.fill(); }
      else if(q.forma === "nastro") ctx.fillRect(-q.m * .15, -q.m * 1.2, q.m * .3, q.m * 2.4);
      else ctx.fillRect(-q.m / 2, -q.m * .3 * Math.abs(Math.cos(q.oscilla)) - .5, q.m, q.m * .6 * Math.abs(Math.cos(q.oscilla)) + 1);
      ctx.restore();
    }
    if(p < 1) requestAnimationFrame(giro); else cv.remove();
  })(inizio);
}

/* ---- 12. Eventi ---- */
document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if(!el) return;
  const act = el.dataset.act;
  if(act === "chiudi-fuori"){ if(e.target === el){ chiudiSheet(); render(); } return; }
  if(AZIONI[act]){ e.preventDefault(); nonRicordare = false; const prima = statoPagina(); AZIONI[act](el); ricordaRitorno(act, prima); }
});
/* Tornare indietro con il dito: chi arriva in una schermata da un collegamento (la Lista dalla Verifica, una persona da
   «Oggi per te», una scheda partner) trascinando verso destra torna da dove era partito, allo stesso punto della pagina.
   Le schede principali e i pulsanti di sezione (Il mio giorno · Verifica, Lista · Clienti · Target) azzerano la strada. */
const AZIONI_MENU = new Set(["vista-obiettivo", "vista-io", "vista-persone", "vista-experience", "vista-gruppo", "sez-io", "sez-persone"]);
const CAMPI_PAGINA = ["vista", "sezIo", "sezPersone", "personaId", "invitoId", "expPersonaId", "schedaId", "fotoSchedaCod", "target", "sotto"];
function statoPagina(){ const f = { y:window.scrollY, schedaPila:(st.schedaPila || []).slice() }; for(const k of CAMPI_PAGINA) f[k] = st[k]; return f; }
/* chiudendo una scheda si torna alla partenza: quel passo non è una strada da ripercorrere (chiudiScheda) */
let nonRicordare = false;
function ricordaRitorno(act, prima){
  st.ritorni = st.ritorni || [];
  if(nonRicordare){ nonRicordare = false; return; }
  if(AZIONI_MENU.has(act)){ st.ritorni = []; return; }
  if(CAMPI_PAGINA.some(k => st[k] !== prima[k])){ prima.dopo = statoPagina(); st.ritorni.push(prima); if(st.ritorni.length > 20) st.ritorni.shift(); }
}
/* si torna indietro solo se si è ancora nella schermata a cui aveva portato il collegamento */
function tornaIndietro(){
  const f = (st.ritorni || [])[st.ritorni.length - 1];
  if(!f || CAMPI_PAGINA.some(k => st[k] !== f.dopo[k])){ st.ritorni = []; return false; }
  st.ritorni.pop();
  for(const k of CAMPI_PAGINA) st[k] = f[k];
  st.schedaPila = f.schedaPila;
  render(); window.scrollTo(0, f.y);
  return true;
}

/* Il tasto (o il gesto) Indietro del telefono. Ogni foglio aperto e ogni sotto-pagina (la scheda di una persona, di un
   cliente, di un invito del Target o di un partner, il Profilo, l'Analisi, l'Obiettivo aperto da Io) ha una voce nella
   cronologia del browser: Indietro chiude il foglio o torna alla schermata di prima, senza uscire dall'app. Le schede
   principali (Obiettivo · Io · Persone · Gruppo) sono la base: da lì Indietro fa come prima.
   Il numero di voci si ricava dallo stato (livelloApp) e dopo ogni ridisegno la cronologia si allinea (allineaStoria):
   un foglio o una scheda che si apre aggiunge la voce, un pulsante dell'app che chiude o torna indietro la toglie. */
function livelloDi(s){
  if(s.vista === "persone") return s.personaId || s.invitoId ? 1 : 0;
  if(s.vista === "experience") return s.expPersonaId ? 1 : 0;
  if(s.vista === "scheda") return 1 + (s.schedaPila || []).length;
  if(s.vista === "profilo" || s.vista === "analisi" || s.vista === "obiettivo") return s.sotto == null ? 0 : s.sotto + 1;
  return 0;
}
function livelloApp(){ return (st.fase === "home" && st.profilo ? livelloDi(st) : 0) + (st.sheet ? 1 : 0); }
function livelloStoria(){ const s = history.state; return s && typeof s.growup === "number" ? s.growup : 0; }
let storiaInViaggio = false, storiaFerma = false, storiaInAttesa = false, domandaUscita = null;
/* Chrome su Android salta con Indietro le voci aggiunte senza un tocco della persona (e con loro la schermata da cui sono
   state aggiunte: così si usciva dall'app). Una voce si aggiunge solo subito dopo un tocco o un tasto; se non c'è, si
   aspetta il prossimo. */
function conTocco(){ try{ return !navigator.userActivation || navigator.userActivation.isActive; }catch(e){ return true; } }
/* un foglio compilato ha una voce in più (la «guardia»): il primo Indietro chiede «Uscire senza salvare?» e lascia ancora
   una voce, così anche un secondo Indietro resta nell'app */
function livelloVoluto(){ return livelloApp() + (st.sheet && foglioCompilato() ? 1 : 0); }
function allineaStoria(){
  if(storiaInViaggio || storiaFerma || domandaUscita) return;
  const voglio = livelloVoluto(), ora = livelloStoria();
  try{
    if(voglio > ora){
      if(!conTocco()){ storiaInAttesa = true; return; }
      storiaInAttesa = false;
      for(let k = ora + 1; k <= voglio; k++) history.pushState({ growup:k }, "");
    }
    /* tolte dall'app (pulsante, salvataggio, scheda principale): si tolgono anche dalla cronologia; il popstate che
       arriva dopo è il nostro e non chiude niente */
    else if(voglio < ora){ storiaInViaggio = true; history.go(voglio - ora); }
  }catch(e){ storiaInViaggio = false; }
}
/* un foglio con qualcosa di scritto o scelto (le ricerche no) */
function foglioCompilato(){
  if(st.rubricaUno || (st.rubricaMolti && st.rubricaMolti.length)) return true;
  const f = document.getElementById("sheet");
  const cambiato = el => el.type === "radio" || el.type === "checkbox" ? el.checked !== el.defaultChecked
    : el.tagName === "SELECT" ? [...el.options].some(o => o.selected !== o.defaultSelected) : el.value !== el.defaultValue;
  return !!f && [...f.querySelectorAll("input, textarea, select")].some(el => !/^(file|hidden|submit|button|search)$/.test(el.type) && cambiato(el));
}
/* la schermata di prima, come il «‹» della pagina (o lo scorrimento verso destra) */
function indietroPagina(){
  const r = st.ritorni || [], f = r[r.length - 1];
  if(f && livelloDi(f) < livelloDi(st) && tornaIndietro()) return;
  if(st.vista === "experience" && st.expPersonaId) AZIONI["experience-elenco"]();
  else if(st.vista === "persone" && st.invitoId) AZIONI["torna-target"]();
  else if(st.vista === "persone" && st.personaId) AZIONI[st.personaDa === "io" ? "persona-a-oggi" : st.sezPersone === "clienti" ? "torna-clienti" : "torna-lista"]();
  else if(st.vista === "scheda") AZIONI["scheda-indietro"]();
  else if(st.vista === "analisi" && st.analisiId !== st.profilo.id){ st.vista = "scheda"; render(); window.scrollTo(0, 0); }
  else { st.vista = "io"; st.sotto = null; render(); window.scrollTo(0, 0); }
}
/* il prossimo tocco o tasto rimette le voci che aspettavano */
["pointerup", "touchend", "click", "keydown", "input", "change"].forEach(t => document.addEventListener(t, () => {
  if(storiaInAttesa || (st.sheet && document.getElementById("sheet").contains(document.activeElement))) allineaStoria();
}, { capture:true, passive:true }));
/* «Vuoi uscire senza salvare?»: una finestra dell'app (quella del telefono non conta come tocco sulla pagina) */
function chiediUscita(){
  if(domandaUscita) return;
  domandaUscita = document.createElement("div");
  domandaUscita.className = "domanda-uscita";
  domandaUscita.innerHTML = `<div class="domanda-uscita-box" role="alertdialog" aria-modal="true" aria-labelledby="domanda-uscita-t">
    <p id="domanda-uscita-t"><b>Vuoi uscire senza salvare?</b></p><p class="small">Quello che hai scritto in questo foglio si perde.</p>
    <div class="row"><button type="button" class="btn ghost grow" data-act="uscita-annulla">Annulla</button>
      <button type="button" class="btn primary grow" data-act="uscita-esci">Esci</button></div></div>`;
  document.body.appendChild(domandaUscita);
  domandaUscita.querySelector("[data-act=uscita-annulla]").focus({ preventScroll:true });
}
function chiudiDomanda(){ if(domandaUscita){ domandaUscita.remove(); domandaUscita = null; } }
Object.assign(AZIONI, {
  /* resta nel foglio: con questo tocco la voce torna nella cronologia */
  "uscita-annulla"(){ chiudiDomanda(); allineaStoria(); },
  "uscita-esci"(){ chiudiDomanda(); chiudiSheet(); render(); }
});
window.addEventListener("popstate", () => {
  if(storiaInViaggio){ storiaInViaggio = false; allineaStoria(); return; }
  /* un altro Indietro mentre c'è la domanda: si esce dal foglio (senza salvare), ma si resta nell'app */
  if(domandaUscita){ chiudiDomanda(); chiudiSheet(); render(); return; }
  const verso = livelloStoria();
  /* campi già compilati: si chiede prima di perderli (Indietro ha tolto la voce di guardia, il foglio ha ancora la sua) */
  if(st.sheet && foglioCompilato() && verso < livelloVoluto()){ chiediUscita(); return; }
  storiaFerma = true;
  try{
    for(let giri = 0; livelloApp() > verso && giri < 12; giri++){
      const prima = livelloApp();
      if(st.sheet){
        chiudiSheet(); render();
      }else if(st.fase === "home") indietroPagina();
      else break;
      if(livelloApp() >= prima) break;
    }
  }finally{ storiaFerma = false; }
  allineaStoria();
});
try{ history.scrollRestoration = "manual"; }catch(e){}

/* ---- I fogli dal basso si chiudono tirando giù (26 novembre 2026, richiesta di Stefano) ----
   Vale per tutti i fogli (.sheet-box). Si afferra la barretta in cima, oppure il contenuto quando è già in cima: il foglio
   segue il dito; lasciato oltre un terzo della sua altezza, o con un gesto veloce verso il basso, si chiude, altrimenti
   torna su. Toccare la barretta chiude. Con qualcosa di scritto nel foglio prima si chiede «Vuoi uscire senza salvare?»
   (la stessa finestra del tasto Indietro). Non tocca lo scorrimento normale (il contenuto non in cima scorre e basta, i
   movimenti di lato non contano), né il gesto Indietro dai bordi dello schermo (Android e iPhone). Con «riduci
   animazioni» niente animazioni: il foglio si chiude o torna su di colpo. Con il dito: eventi touch (su iPhone il
   contenuto si trascina solo così); con il mouse: la barretta (pointer). */
const TIRA_SOGLIA = 1 / 3, TIRA_VELOCE = 0.6, TIRA_BORDO = 20, TIRA_AVVIO = 8;
let tira = null;
function tiraInizio(box, x, y, maniglia){
  tira = { box, x, y, maniglia, attivo:false, dy:0, campioni:[[performance.now(), y]] };
}
function tiraSegui(dy){
  const b = tira.box, h = b.offsetHeight || 1;
  tira.dy = Math.max(0, dy);
  b.style.transition = "none"; b.style.transform = tira.dy ? `translateY(${tira.dy}px)` : "";
  if(b.parentNode) b.parentNode.style.background = `rgba(8,10,14,${(.5 * (1 - Math.min(1, tira.dy / h))).toFixed(3)})`;
}
/* quando il dito si muove: decide se il gesto è nostro, poi il foglio segue. true = il movimento è del foglio */
function tiraMuovi(x, y){
  if(!tira) return false;
  const dx = x - tira.x, dy = y - tira.y;
  if(!tira.attivo){
    if(Math.abs(dx) > TIRA_AVVIO && Math.abs(dx) > Math.abs(dy)){ tira = null; return false; }   // di lato: non è nostro
    if(dy < 0 && !tira.maniglia){ tira = null; return false; }                                   // verso l'alto: si scorre
    if(dy < TIRA_AVVIO) return false;
    if(!tira.maniglia && tira.box.scrollTop > 0){ tira = null; return false; }
    tira.attivo = true; tira.y += TIRA_AVVIO;
  }
  tira.campioni.push([performance.now(), y]); if(tira.campioni.length > 6) tira.campioni.shift();
  tiraSegui(y - tira.y);
  return true;
}
function tiraRimetti(b){
  const da = b.style.transform;
  b.style.transform = ""; b.style.transition = "";
  if(b.parentNode) b.parentNode.style.background = "";
  if(da) anima(b, [{ transform:da }, { transform:"none" }], { dur:220, ease:"cubic-bezier(.2,.9,.3,1)" });
}
/* chiudere il foglio dall'app (barretta o gesto): con qualcosa di scritto prima la domanda, e il foglio resta su */
function chiudiFoglioChiedendo(b){
  if(st.sheet && foglioCompilato()){ if(b) tiraRimetti(b); chiediUscita(); return; }
  chiudiSheet(); render();
}
function tiraFine(y){
  const t = tira; tira = null;
  if(!t || !t.attivo) return;
  const h = t.box.offsetHeight || 1, [t0, y0] = t.campioni[0], ms = performance.now() - t0, v = ms > 0 ? (y - y0) / ms : 0;
  if(t.dy > h * TIRA_SOGLIA || (v > TIRA_VELOCE && t.dy > 30)) chiudiFoglioChiedendo(t.box);
  else tiraRimetti(t.box);
}
document.addEventListener("touchstart", e => {
  tira = null;
  if(!st.sheet || domandaUscita || e.touches.length !== 1) return;
  const box = e.target.closest && e.target.closest("#sheet .sheet-box");
  if(!box) return;
  const t = e.touches[0], maniglia = !!e.target.closest(".sheet-maniglia");
  /* dai bordi dello schermo è il gesto Indietro del telefono: non lo tocchiamo */
  if(t.clientX < TIRA_BORDO || t.clientX > innerWidth - TIRA_BORDO) return;
  if(!maniglia){
    if(box.scrollTop > 0 || e.target.closest("input, textarea, select, [contenteditable], [data-no-swipe], .filtri") || scorreDiLato(e.target, box)) return;
    /* dentro un riquadro che scorre per conto suo e non è in cima: si scorre quello */
    for(let n = e.target; n && n !== box; n = n.parentElement) if(n.scrollTop > 0) return;
  }
  tiraInizio(box, t.clientX, t.clientY, maniglia);
}, { passive:true });
document.addEventListener("touchmove", e => {
  if(!tira || e.touches.length !== 1) return;
  const t = e.touches[0];
  if(tiraMuovi(t.clientX, t.clientY) && e.cancelable) e.preventDefault();
}, { passive:false });
document.addEventListener("touchend", e => { if(tira) tiraFine(e.changedTouches && e.changedTouches.length ? e.changedTouches[0].clientY : tira.y); }, { passive:true });
document.addEventListener("touchcancel", () => { const t = tira; tira = null; if(t && t.attivo) tiraRimetti(t.box); }, { passive:true });
/* con il mouse (computer): si trascina la barretta */
document.addEventListener("pointerdown", e => {
  if(e.pointerType !== "mouse" || e.button !== 0 || !st.sheet || domandaUscita) return;
  const m = e.target.closest && e.target.closest("#sheet .sheet-maniglia");
  if(m) tiraInizio(m.closest(".sheet-box"), e.clientX, e.clientY, true);
});
document.addEventListener("pointermove", e => { if(tira && e.pointerType === "mouse") tiraMuovi(e.clientX, e.clientY); });
document.addEventListener("pointerup", e => { if(tira && e.pointerType === "mouse"){ const att = tira.attivo; tiraFine(e.clientY); if(att) tiraClickNo = true; } });
/* dopo un trascinamento con il mouse il clic sulla barretta non conta (non chiude due volte) */
let tiraClickNo = false;
document.addEventListener("click", e => { if(tiraClickNo){ tiraClickNo = false; if(e.target.closest && e.target.closest(".sheet-maniglia")){ e.stopPropagation(); e.preventDefault(); } } }, true);
Object.assign(AZIONI, {
  /* toccare la barretta chiude il foglio */
  "sheet-maniglia"(el){ chiudiFoglioChiedendo(el.closest(".sheet-box")); }
});

document.addEventListener("submit", e => {
  const f = e.target.closest("form[data-form]");
  if(!f) return;
  e.preventDefault();
  if(st.occupato) return;
  /* nei campi numerici il valore grigio (0 o quello attuale) vale se non si scrive niente;
     se il modulo dà un errore, il campo torna vuoto con il grigio */
  const riempiti = [...f.querySelectorAll("input[data-vuoto]")].filter(i => !i.value.trim());
  riempiti.forEach(i => { i.value = i.placeholder; });
  const fn = MODULI[f.dataset.form];
  if(fn) Promise.resolve(fn(f)).finally(() => {
    if(f.isConnected && f.querySelector(".errore")) riempiti.forEach(i => { if(i.value === i.placeholder) i.value = ""; });
  });
});

/* Qualifica scelta: mostra mese e pagamenti per Foundation e Builder. La data di iscrizione non si chiede mai: arriva
   solo dalla mappa (079). */
document.addEventListener("change", e => {
  if(e.target.id === "file-report" || e.target.classList.contains("file-amway")){ smistaFileAmway(e.target.files ? [...e.target.files] : []); return; }
  if(e.target.name !== "qualifica") return;
  const f = e.target.form;
  const t = st.stages.find(s => s.chiave === f.qualifica.value);
  f.querySelector("[data-mostra=pagamenti]").hidden = !(t && t.pagamenti_max);
  f.querySelector("[data-mostra=mese]").hidden = !(t && (t.pagamenti_max || conMeseArgento(t.chiave)));
  f.querySelector("[data-etichetta-mese]").textContent = etichettaMese(f.qualifica.value);
  const pr = f.querySelector("[data-mostra=prossima]");
  if(pr){ const prima = f.prossima.value; pr.hidden = !daPlatino(f.qualifica.value);
    f.prossima.innerHTML = opzioniProssima(f.qualifica.value, prima); }
});

/* Appena si corregge un campo, l'errore del modulo sparisce. */
document.addEventListener("input", e => {
  if(e.target.id === "cerca-struttura"){ st.cerca = e.target.value; applicaRicerca(); return; }
  /* ricerca nell'import: per nome o per codice, tra i nuovi o tra le escluse */
  if(e.target.dataset && e.target.dataset.cerca){
    const q = senzaAccenti(e.target.value);
    document.querySelectorAll(e.target.dataset.cerca + " [data-nome]").forEach(l => { l.style.display = q && !l.dataset.nome.includes(q) ? "none" : ""; });
    return;
  }
  const err = e.target.form && e.target.form.querySelector(".errore");
  if(err) err.remove();
});

document.addEventListener("keydown", e => {
  if(e.key === "Escape" && domandaUscita){ AZIONI["uscita-annulla"](); return; }
  if(e.key === "Escape" && st.sheet){ st.sheet = null; render(); }
});

/* Trascinando il dito: verso sinistra da Io a Gruppo, verso destra da Gruppo (o da una scheda) a Io / al gruppo.
   Non scatta nei campi da scrivere, nei fogli aperti, nelle tabelle che scorrono di lato e nei movimenti in verticale. */
let tocco = null;
/* Dentro un elemento che scorre di lato (le tabelle di «Come arrivarci», dell'analisi e dei mesi, lo schema dei frontali, le
   righe di filtri…) il dito fa scorrere quello e basta, anche quando arriva al bordo: niente cambio di sezione, niente
   foglio che si chiude, niente Indietro (10 dicembre 2026). Vale per ogni elemento che scorre davvero, senza elencarli. */
function scorreDiLato(el, fino){
  for(let n = el; n && n.nodeType === 1 && n !== fino && n !== document.body && n !== document.documentElement; n = n.parentElement){
    if(n.scrollWidth > n.clientWidth + 1){ const o = getComputedStyle(n).overflowX; if(o === "auto" || o === "scroll") return true; }
  }
  return false;
}
document.addEventListener("touchstart", e => {
  tocco = null;
  if(st.fase !== "home" || st.sheet || e.touches.length !== 1) return;
  /* anche le righe di filtri che scorrono di lato (Persone, Clienti, …): scorrerle non cambia pagina */
  if(e.target.closest("input, select, textarea, .sheet, [data-no-swipe], .filtri") || scorreDiLato(e.target)) return;
  const t = e.touches[0];
  /* dal bordo sinistro è il gesto Indietro del telefono (Safari, Android): lo gestisce la cronologia, non lo scorrimento */
  if(t.clientX < 20 && livelloApp() > 0) return;
  tocco = { x:t.clientX, y:t.clientY, quando:Date.now() };
}, { passive:true });
document.addEventListener("touchcancel", () => { tocco = null; }, { passive:true });
document.addEventListener("touchend", e => {
  if(!tocco || !e.changedTouches.length) return;
  const t = e.changedTouches[0], dx = t.clientX - tocco.x, dy = t.clientY - tocco.y, ms = Date.now() - tocco.quando;
  tocco = null;
  if(Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.8 || ms > 800) return;
  /* arrivato da un collegamento: si torna da dove si era partiti */
  if(dx > 0 && (st.ritorni || []).length && tornaIndietro()) return;
  if(dx < 0) st.ritorni = [];
  /* ordine delle pagine, come nella barra in basso (11 dicembre 2026): Oggi | Persone | (Experience) | Gruppo | Obiettivo */
  if(dx < 0 && st.vista === "io") scorri("vista-persone");
  else if(dx < 0 && st.vista === "persone" && !st.personaId && !st.invitoId) scorri(st.experience ? "vista-experience" : "vista-gruppo");
  else if(dx < 0 && st.vista === "experience" && !st.expPersonaId) scorri("vista-gruppo");
  else if(dx < 0 && st.vista === "gruppo") scorri("vista-obiettivo");
  else if(dx > 0 && st.vista === "persone" && st.invitoId) scorri("torna-target");
  else if(dx > 0 && st.vista === "persone" && st.personaId) scorri(st.personaDa === "io" ? "persona-a-oggi" : st.sezPersone === "clienti" ? "torna-clienti" : "torna-lista");
  else if(dx > 0 && st.vista === "persone") scorri("vista-io");
  else if(dx > 0 && st.vista === "obiettivo") scorri("vista-gruppo");
  else if(dx > 0 && st.vista === "gruppo") scorri(st.experience ? "vista-experience" : "vista-persone");
  else if(dx > 0 && st.vista === "experience") scorri(st.expPersonaId ? "experience-elenco" : "vista-persone");
  else if(dx > 0 && st.vista === "scheda") scorri("scheda-indietro");
  else if(dx > 0 && st.vista === "profilo") scorri("profilo-indietro");   // alla scheda di prima, o al gruppo
}, { passive:true });
function scorri(azione){ AZIONI[azione](); }
/* Con la tastiera aperta (si scrive in un campo) la barra in basso e le sotto-schede spariscono, così il campo e quello che si
   scrive restano in vista (11 dicembre 2026, punto 3). Tornano appena si esce dal campo. */
const CAMPO_TASTIERA = "textarea, [contenteditable], input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=reset]):not([type=range]):not([type=file]):not([type=color]):not([type=date]):not([type=time]):not([type=month]):not([type=hidden])";
function aggiornaTastiera(){ const a = document.activeElement; document.body.classList.toggle("tastiera", !!a && a !== document.body && !!a.matches && a.matches(CAMPO_TASTIERA)); }
document.addEventListener("focusin", aggiornaTastiera);
document.addEventListener("focusout", () => setTimeout(aggiornaTastiera, 0));   // il movimento della pagina lo fa render (muoviDopo)

/* Tornando sull'app (da un altro dispositivo si è magari scritto qualcosa) si ricarica. */
document.addEventListener("visibilitychange", async () => {
  if(document.visibilityState !== "visible") return;
  /* tornando sull'app: se nel frattempo l'accesso è stato tolto o bloccato, si vede subito */
  if(st.fase === "home" && st.profilo){ try{ if(!(await api.collega()) && await accessoNegato()) return; }catch(e){} }
  aggiornaAttivita();
  aggiornaExp();
});

/* ==== Experience (24 dicembre 2026, 088, fase 1) ====
   Gli inviti con la landing e le 6 domande. Per ora la vede solo chi ha l'interruttore acceso nel database
   (experience_attiva): senza, la voce nella barra e la pagina non esistono. Se la 088 non c'è o manca la rete: spenta.
   La firma («Un invito da …») si scrive una volta su ogni telefono: un profilo può essere di una coppia, e chi viene invitato
   legge il nome di chi l'ha invitato. Resta su questo telefono; ogni invito conserva la sua.
   EXPERIENCE A SÉ (094, scelta di Stefano): le persone di Experience stanno solo qui (st.expPersone), mai nella Lista: niente passi,
   contatti della settimana, agenda o numeri per l'upline. L'integrazione con il resto dell'app si studierà dopo. */
async function caricaExperience(){
  const chi = st.profilo && st.profilo.id;
  dimenticaExp();   // si riparte da zero: su questo telefono prima poteva esserci un altro profilo
  let si = false;
  try{ si = await api.experienceAttiva() === true; }catch(e){}
  if(!chi || !st.profilo || st.profilo.id !== chi) return;   // nel frattempo si è usciti o è entrato un altro
  if(si){ st.experience = true; await caricaInvitiExp(); }
}
/* fine della sessione (uscita, accesso tolto o bloccato) o interruttore spento: gli inviti non restano né in memoria né sul telefono */
function dimenticaExp(){
  Object.assign(st, { experience:false, expPersone:[], expPersonaId:null, expInviti:[], expRisposte:[], expId:null, expNome:"", expGia:null, expDoppio:"", unisciA:null, cercaUnisci:"" });
  salvaLocale(CHIAVE_MIEI_EXP, null);
}
async function caricaInvitiExp(){
  const chi = st.profilo && st.profilo.id;
  const [persone, inviti, risposte] = await Promise.all([api.experiencePersone, api.experienceInviti, api.experienceRisposte].map(f => Promise.resolve().then(f).then(x => x || [], () => null)));
  if(!chi || !st.profilo || st.profilo.id !== chi || !st.experience) return;
  if(persone) st.expPersone = persone;
  if(risposte) st.expRisposte = risposte;
  if(!inviti) return;   // senza rete resta quello che c'era, e sul telefono non si riscrive niente
  st.expInviti = inviti;
  /* (l'1 in fondo: l'invito ha il numero, così l'anteprima mostra «Scambiamoci il numero»; il numero non si scrive)
     per la landing, che sta sullo stesso sito: aprendo un mio invito da questo telefono si vede un'anteprima e non si segna
     «aperto». Solo i miei inviti, solo su questo telefono (dimenticaExp li cancella) */
  salvaLocale(CHIAVE_MIEI_EXP, JSON.stringify(Object.fromEntries(inviti.map(x => [x.codice, [x.saluto, x.firma].concat(x.numero ? [1] : [])]))));
}
/* tornando su Experience (o sull'app) si guarda se qualcuno ha aperto o finito; si ridisegna solo se è cambiato qualcosa */
async function aggiornaExp(){
  if(!st.experience || st.fase !== "home") return;
  const prima = JSON.stringify([st.expPersone, st.expInviti, st.expRisposte]);
  await caricaInvitiExp();
  if(prima !== JSON.stringify([st.expPersone, st.expInviti, st.expRisposte])) render();
}
const FIRMA_MAX = 40;
const chiaveFirma = () => "growup-team.experience-firma." + st.profilo.id;
/* si parte dalla prima parola del nome del profilo */
function firmaExperience(){ return leggiLocale(chiaveFirma()) || String(st.profilo.nome || "").trim().split(/\s+/)[0].slice(0, FIRMA_MAX); }
/* 095: il mio numero WhatsApp, scritto a mano su ogni telefono come la firma (solo cifre, con il prefisso); vuoto: niente «Scambiamoci il numero» */
const chiaveNumeroExp = () => "growup-team.experience-numero." + st.profilo.id;
function numeroExperience(){ return numeroWa(leggiLocale(chiaveNumeroExp())); }
/* ---- 089, fase 3: gli inviti. Ognuno ha una persona di Experience; tolta la persona, l'invito non c'è più ---- */
function invitoExp(id){ return st.expInviti.find(x => x.id === (id || st.expId)) || null; }
function personaExp(x){ return x && st.expPersone.find(p => p.id === x.persona_id) || null; }
function stessoNomeExp(nome){ const k = chiaveNome(nome); return k ? st.expPersone.find(p => chiaveNome(p.nome) === k) || null : null; }
/* il link: solo il codice, dopo #, mai il nome. invito/ sta accanto a growup-team/ (o a growup-team/prova/) */
function linkExp(x){ return location.origin + location.pathname.replace(/growup-team\/.*$/, "") + "invito/#" + x.codice; }
/* 095: nel QR lo stesso link con in più il segno dell'invito: così il database sa chi è arrivato inquadrandolo. Il segno sta solo qui, mai nel
   link che si manda, si copia o si legge sotto il QR */
function linkQrExp(x){ return linkExp(x) + (x.segno ? "." + x.segno : ""); }
/* il testo di WhatsApp e Condividi (scelto da Stefano il 24 dicembre 2026): di solito va a una persona appena conosciuta, quindi dice chi
   scrive (la firma dell'invito) e non dà confidenza. Mai il nome di chi lo riceve: il messaggio si può girare */
function messaggioExp(x){ return `Ciao, sono ${x.firma}. Come d'accordo ti mando il link: 2 minuti, quando ti è comodo. ${linkExp(x)}`; }
function finitoExp(x){ return st.expRisposte.some(r => r.invito_id === x.id && r.persona_id === x.persona_id && r.finito_il); }
function statoExp(x){ return finitoExp(x) ? { cl:"v", txt:"Ha finito le domande" } : x.aperto_il ? { cl:"g", txt:"Aperto" } : x.inviato_il ? { cl:"g", txt:"Inviato" } : { cl:"", txt:"Da inviare" }; }
function quandoExp(x){ const g = giornoExp(x.creato_il); return g === oggi() ? "Invito di oggi" : `Invito ${delGiornoExp(g)}`; }
/* il giorno italiano di un orario, e «del 22 dicembre», «dell'8 dicembre», «del 1° dicembre» */
function giornoExp(t){ return new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome" }).format(new Date(t)); }
function delGiornoExp(g){ const n = Number(g.slice(8, 10)), m = MESI_LUNGHI[Number(g.slice(5, 7)) - 1].toLowerCase(), a = g.slice(0, 4) !== oggi().slice(0, 4) ? " " + g.slice(0, 4) : "";
  return `${n === 8 || n === 11 ? "dell'" : "del "}${n === 1 ? "1°" : n} ${m}${a}`; }
/* ---- 091, fase 5: chi arriva dal link girato. Finché non si tocca «Fatto» sta in cima e conta nel numero sulla barra ---- */
function nuoveExp(){ return st.expRisposte.filter(r => r.girato && !r.visto_il && st.expPersone.some(p => p.id === r.persona_id)).sort((a, b) => a.creato_il < b.creato_il ? 1 : -1); }
function motivoExp(r){
  const x = r.invito_id && st.expInviti.find(y => y.id === r.invito_id), da = personaExp(x);
  const dove = da ? `Dall'invito di ${da.nome}` : "Da un invito che hai tolto";
  if(r.gia_in_lista) return `${dove}. Il numero è già in Experience. Ha scritto: ${[r.nome_scritto, r.contatto_scritto, r.social_scritto].filter(Boolean).join(", ")}. La scheda non è cambiata.`;
  return `${dove} · ha lasciato i suoi contatti${r.finito_il ? " e ha finito le domande" : ""}`;
}
function vNuoveExp(){
  const l = nuoveExp();
  return l.length ? `<div class="card"><span class="eyebrow">Persone nuove · ${l.length}</span>
    <ul class="persone">${l.map(r => { const p = st.expPersone.find(y => y.id === r.persona_id); return `<li class="nuova-exp"><button class="persona" data-act="experience-persona" data-id="${esc(p.id)}">
      <span class="grow"><b>${esc(p.nome)}</b><br><span class="small">${esc(motivoExp(r))}</span></span></button>
      <button class="btn small" data-act="experience-visto" data-id="${esc(r.id)}" aria-label="Fatto: ${esc(p.nome)}">Fatto</button></li>`; }).join("")}</ul></div>` : "";
}
/* lo stato di una persona: se ha finito le domande (da qualunque telefono), altrimenti il suo invito; chi è arrivato dal link: i contatti */
function invitoDi(p){ return st.expInviti.filter(x => x.persona_id === p.id).sort((a, b) => a.creato_il < b.creato_il ? 1 : -1)[0] || null; }
function statoPersonaExp(p){ const x = invitoDi(p);
  return arriviExp(p).some(r => r.finito_il) ? { cl:"v", txt:"Ha finito le domande" } : x ? statoExp(x) : { cl:"g", txt:"Ha lasciato i contatti" }; }
function daChiExp(p){ const x = invitoDi(p); if(x) return quandoExp(x);
  const r = arriviExp(p).find(y => y.girato), y = r && r.invito_id && st.expInviti.find(z => z.id === r.invito_id), da = personaExp(y); return da ? `Dall'invito di ${da.nome}` : "Da un invito che hai tolto"; }
/* l'elenco: tutte le persone, chi ho invitato e chi è arrivato dal link girato, le più recenti in cima */
function vExperience(){
  if(st.expPersonaId && st.expPersone.some(p => p.id === st.expPersonaId)) return vPersonaExp();
  const l = st.expPersone.slice().sort((a, b) => a.creato_il < b.creato_il ? 1 : -1);
  return `${vNuoveExp()}<div class="card">
    <div class="spread"><span class="eyebrow">Le persone</span><button class="btn small primary" data-act="experience-nuovo">+ Nuovo invito</button></div>
    ${l.length ? `<ul class="persone le-persone-exp">${l.map(p => { const s = statoPersonaExp(p); return `<li><button class="persona" data-act="experience-persona" data-id="${esc(p.id)}">
      <span class="grow"><b>${esc(p.nome)}</b><br><span class="small">${esc(daChiExp(p))}</span></span><span class="pill ${s.cl}">${s.txt}</span></button></li>`; }).join("")}</ul>`
      : `<p class="muted" style="margin:8px 0 0">Ancora nessun invito.</p>`}
  </div>
  <div class="card tight spread">
    <span class="grow firma-experience">Un invito da <b>${esc(firmaExperience())}</b><br><span class="small">${numeroExperience() ? `Il tuo WhatsApp: +${esc(numeroExperience())}` : "Il tuo WhatsApp: non scritto"}</span></span>
    <button class="btn small" data-act="experience-firma" aria-label="Cambia la firma e il numero">Cambia</button>
  </div>`;
}
/* la pagina di una persona, dentro Experience: contatti, provenienza, consenso, «Come muoverti» e le sue risposte */
function vPersonaExp(){
  const p = st.expPersone.find(y => y.id === st.expPersonaId), s = statoPersonaExp(p), x = invitoDi(p), tel = numeroWa(p.contatto), n = scadeExp(p);
  const arrivati = x ? new Set(st.expRisposte.filter(r => r.invito_id === x.id && r.girato && r.persona_id !== p.id).map(r => r.persona_id)).size : 0;
  const dati = [p.contatto, p.social, nomeFonte(p.fonte), p.origine].filter(Boolean);
  return `<button class="btn link" data-act="experience-elenco" style="padding:0">‹ Experience</button>
  <div class="card persona-exp">
    <div class="spread"><h2><button class="nome-modifica" data-act="experience-modifica" aria-label="Modifica i dati di ${esc(p.nome)}">${esc(p.nome)} <span aria-hidden="true">✎</span></button></h2><span class="pill ${s.cl}">${s.txt}</span></div>
    ${dati.length ? `<p class="small dati-persona" style="margin:2px 0 0">${dati.map(esc).join(" · ")}</p>` : ""}
    ${x ? `<p class="small" style="margin:8px 0 0">${esc(quandoExp(x))}${arrivati ? ` · <b>${plur(arrivati, "persona arrivata", "persone arrivate")}</b> dal suo link` : ""}</p>` : ""}
    ${vArrivoExp(p)}
    ${n !== null ? `<p class="small scade" style="margin:6px 0 0">${testoScadenza(n).replace(/^s/, "S")}: 24 mesi senza novità. Modificare i dati la tiene.</p>` : ""}
    ${tel || x ? `<div class="row wrap" style="gap:6px;margin-top:12px">${tel ? `<a class="btn small" href="tel:+${esc(tel)}">Chiama</a>
      <a class="btn small wa" target="_blank" rel="noopener" href="https://wa.me/${esc(tel)}">WhatsApp</a>` : ""}${x ? `<button class="btn small" data-act="experience-apri" data-id="${esc(x.id)}">QR e link</button>` : ""}</div>` : ""}
    ${unibileExp(p) ? `<button class="btn small" style="margin-top:8px" data-act="experience-unisci">È una persona che ho già qui</button>` : ""}
    ${p.note ? `<p class="small" style="margin:10px 0 0;white-space:pre-wrap">${esc(p.note)}</p>` : ""}
  </div>
  ${vSuggerimentiExp(p)}
  ${vRisposteExp(p)}
  <div class="row" style="justify-content:center"><button class="btn small ghost" data-act="experience-togli">Togli da Experience</button></div>`;
}
/* quanti giorni mancano alla cancellazione dopo 24 mesi (094, pulisci_contatti_scaduti), solo negli ultimi 30 */
function scadeExp(p){
  const t = [p.creato_il, p.aggiornato_il].concat(st.expInviti.filter(x => x.persona_id === p.id).flatMap(x => [x.creato_il, x.inviato_il, x.aperto_il]), arriviExp(p).flatMap(r => [r.creato_il, r.finito_il])).filter(Boolean).map(x => Date.parse(x));
  const n = giorniTra(oggi(), piuMesi(giornoExp(Math.max(...t)), 24));
  return n <= 30 ? Math.max(0, n) : null;
}
/* ---- 093, fase 7: le risposte e la provenienza, nella pagina della persona ---- */
/* le domande della landing (invito/invito.js, identiche: lo controlla la sezione 176 dei test), per versione. Quelle vecchie non si tolgono: servono
   a leggere le risposte già date. I titoletti, uguali nelle due versioni, dicono di cosa parla la domanda (alcune da sole non si capiscono) */
const TITOLETTI_EXP = ["Le tue scelte quotidiane", "Dietro ogni prodotto", "Le tue esigenze", "Il consumo intelligente", "Un modo diverso di consumare", "La libertà di scegliere"];
const DOMANDE_EXP = { 1:[
  { d:"Quando acquisti i prodotti che utilizzi ogni giorno, quanto sei aperto a valutare nuove alternative?",
    s:["Sono abituato ai prodotti che utilizzo.", "Ogni tanto mi piace provare qualcosa di nuovo.", "Sono sempre interessato a conoscere alternative migliori.", "Sto cercando un modo per migliorare i miei acquisti."] },
  { d:"Quando scegli un prodotto, quali aspetti sono più importanti per te?",
    s:["La qualità", "L’efficacia e i risultati", "Il prezzo", "Gli ingredienti e la composizione", "La fiducia in chi lo produce", "La durata del prodotto"] },
  { d:"In quali ambiti della tua quotidianità ti piacerebbe scoprire qualcosa di nuovo?",
    s:["Nutrizione e benessere", "Bellezza", "Cura della persona", "Cura della casa"] },
  { d:"Se due prodotti soddisfano la stessa esigenza, come scegli quale acquistare?",
    s:["Scelgo quello che costa meno al momento dell’acquisto.", "Cerco il miglior rapporto tra qualità e prezzo.", "Valuto anche quanto dura e quanto mi costa utilizzarlo.", "Preferisco quello che mi offre i risultati migliori."] },
  { d:"Se scoprissi prodotti in grado di soddisfare meglio le tue esigenze, come preferiresti iniziare?",
    s:["Provando un singolo prodotto.", "Provando alcuni prodotti che mi interessano.", "Sostituendo gradualmente alcuni prodotti che utilizzo abitualmente.", "Valutando un nuovo modo di gestire i miei acquisti quotidiani."] },
  { d:"Se esistesse una modalità di acquisto con vantaggi dedicati a chi utilizza abitualmente questi prodotti, quanto ti interesserebbe conoscerla?",
    s:["Per il momento mi interessa solamente conoscere i prodotti.", "Potrebbe interessarmi dopo averli provati.", "Mi piacerebbe capire quali vantaggi potrei avere.", "Vorrei approfondire questa possibilità."] }
], 2:[   // 29 dicembre 2026
  { d:"E tu, come scegli?", s:["Uso quasi sempre gli stessi prodotti.", "Ogni tanto mi piace provare qualcosa di nuovo.", "Cerco spesso alternative migliori."] },
  { d:"Quale aspetto è più importante per te?", s:["La qualità", "L’efficacia e i risultati", "Il prezzo"] },
  { d:"In quali ambiti della tua quotidianità ti piacerebbe scoprire qualcosa di nuovo?",
    s:["Nutrizione e benessere", "Bellezza", "Cura della persona", "Cura della casa"] },
  { d:"Come scegli quale acquistare?",
    s:["Scelgo quello che costa meno al momento dell’acquisto.", "Cerco il miglior rapporto tra qualità e prezzo.", "Preferisco quello che mi offre i risultati migliori."] },
  { d:"Come preferiresti iniziare?",
    s:["Provando un singolo prodotto.", "Provando alcuni prodotti che mi interessano.", "Sostituendo gradualmente alcuni prodotti che utilizzo abitualmente."] },
  { d:"Se esistesse una modalità di acquisto con vantaggi dedicati a chi utilizza abitualmente questi prodotti, quanto ti interesserebbe conoscerla?",
    s:["Per il momento mi interessa solamente conoscere i prodotti.", "Potrebbe interessarmi dopo averli provati.", "Mi piacerebbe capire quali vantaggi potrei avere."] }
] };
function arriviExp(p){ return st.expRisposte.filter(r => r.persona_id === p.id).sort((a, b) => a.creato_il < b.creato_il ? 1 : -1); }
/* quello che ha scritto, solo se è diverso da quello che c'è nella scheda (chi scrive potrebbe essere un altro) */
function scrittoExp(r, p){
  const uguale = (a, b) => chiaveNome(a || "") === chiaveNome(b || ""), num1 = cifreTelefono(r.contatto_scritto), stesso = uguale(r.nome_scritto, p.nome)
    && (!r.contatto_scritto || (num1 ? num1 === cifreTelefono(p.contatto) : uguale(r.contatto_scritto, p.contatto))) && (!r.social_scritto || uguale(r.social_scritto, p.social));
  return stesso ? "" : [r.nome_scritto, r.contatto_scritto, r.social_scritto].filter(Boolean).join(", ");
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { DOMANDE_EXP, TITOLETTI_EXP });
/* da quale invito arriva e il consenso */
function vArrivoExp(p){
  return arriviExp(p).filter(r => r.girato).map(r => { const x = r.invito_id && st.expInviti.find(y => y.id === r.invito_id), da = personaExp(x), scritto = scrittoExp(r, p);
    return `<div class="arrivo-exp small"><p>${!da ? "Da un invito che hai tolto" : da.id === p.id ? "Dal suo invito, da un altro telefono" : `Dall'invito di <b>${esc(da.nome)}</b>
        <button class="btn link small" data-act="experience-persona" data-id="${esc(da.id)}">Apri ${esc(x.saluto)}</button>`}</p>
      ${r.consenso_il ? `<p>✓ Consenso a essere ricontattato/a: ${esc(dataIt(giornoExp(r.consenso_il)))}</p>` : ""}
      ${scritto ? `<p>Ha scritto: ${esc(scritto)}</p>` : ""}</div>`; }).join("");
}
/* «È una persona che ho già qui»: solo chi è arrivato dal link girato come persona nuova */
function unibileExp(p){ return arriviExp(p).some(r => r.girato && !r.gia_in_lista) && st.expPersone.length > 1; }
/* «Le sue risposte»: la domanda e quello che ha scelto, senza consigli */
function vRisposteExp(p){
  return arriviExp(p).filter(r => r.finito_il && Array.isArray(r.risposte) && DOMANDE_EXP[r.versione]).map(r => `<div class="card risposte-exp">
    <div class="spread"><span class="eyebrow">Le sue risposte</span><span class="small">${esc(dataIt(giornoExp(r.finito_il)))}</span></div>
    <dl>${DOMANDE_EXP[r.versione].map((x, k) => `<dt><span class="eyebrow">${esc(TITOLETTI_EXP[k])}</span> ${esc(x.d)}</dt>${(Array.isArray(r.risposte[k]) ? r.risposte[k] : []).filter(n => x.s[n]).map(n => `<dd>${esc(x.s[n])}</dd>`).join("")}`).join("")}</dl></div>`).join("");
}
/* «Come muoverti» (24 dicembre 2026): i suggerimenti, con i testi approvati da Stefano (EXPERIENCE.md: si cambiano solo con il suo ok),
   scelti dalle risposte, per versione delle domande come DOMANDE_EXP. Tre righe: da cosa partire (domande 3 e 5), come parlarne (2 e 4),
   il prossimo passo (6). La domanda 1 non si usa. Pensati per una persona appena conosciuta; niente salute, niente guadagni */
const SUGGERIMENTI_EXP = { 1:{
  ambiti:[["Nutrizione e benessere", "chiedi come si prende cura di sé ogni giorno."], ["Bellezza", "chiedi com'è la sua routine e cosa cambierebbe."],
    ["Cura della persona", "chiedi quali prodotti usa tutti i giorni."], ["Cura della casa", "chiedi cosa usa per le pulizie e cosa non la convince."]],
  piuAmbiti:"Ha scelto più ambiti: chiedi da quale vorrebbe iniziare.",
  inizio:["Proponi un prodotto solo.", "Proponi due o tre prodotti dello stesso ambito.", "Parti da un prodotto che sta per finire.", "Guardate insieme cosa compra in un mese."],
  conta:["Racconta un dettaglio concreto di come è fatto il prodotto.", "Fai provare, invece di descrivere.", "Parla di costo per utilizzo, non solo di prezzo.",
    "Guardate insieme l'etichetta.", "Racconta l'azienda e da quanto usi i prodotti.", "Di' quanto dura una confezione."],
  sceglie:["Porta un conto semplice sul costo per utilizzo.", "Confronta con quello che usa già.", "Ragiona già sui numeri: portali.", "Lascia che giudichi dopo la prova."],
  passo:["Resta sui prodotti. Della modalità di acquisto parla solo se te lo chiede.", "Prima la prova. Risentitevi dopo che l'ha usato e riparti da com'è andata.",
    "Proponi una chiacchierata breve e spiega i vantaggi con un esempio.", "Proponi un giorno e un'ora, entro un paio di giorni."] } };
/* versione 2 (29 dicembre 2026): gli stessi testi per le risposte rimaste. Attenzione alla domanda 4, dove «i risultati migliori» è passata da quarta a
   terza; nella 6 l'ultimo testo è nuovo, scritto da Stefano */
SUGGERIMENTI_EXP[2] = { ambiti:SUGGERIMENTI_EXP[1].ambiti, piuAmbiti:SUGGERIMENTI_EXP[1].piuAmbiti,
  inizio:["Proponi un prodotto solo.", "Proponi due o tre prodotti dello stesso ambito.", "Parti da un prodotto che sta per finire."],
  conta:["Racconta un dettaglio concreto di come è fatto il prodotto.", "Fai provare, invece di descrivere.", "Parla di costo per utilizzo, non solo di prezzo."],
  sceglie:["Porta un conto semplice sul costo per utilizzo.", "Confronta con quello che usa già.", "Lascia che giudichi dopo la prova."],
  passo:["Resta sui prodotti. Della modalità di acquisto parla solo se te lo chiede.", "Prima la prova. Risentitevi dopo che l'ha usato e riparti da com'è andata.",
    "Proponi una chiacchierata breve, entro un paio di giorni, e spiega i vantaggi sugli acquisti con un esempio."] };
function suggerimentiExp(r){
  const s = r && SUGGERIMENTI_EXP[r.versione], ris = k => r && Array.isArray(r.risposte) && Array.isArray(r.risposte[k]) ? r.risposte[k] : [];
  if(!s) return [];
  const uno = (l, k) => ris(k).map(n => l[n]).filter(Boolean), a = uno(s.ambiti, 2), conta = uno(s.conta, 1);
  /* il prezzo e «costa meno» direbbero due volte il costo per utilizzo: basta la prima */
  const sceglie = ris(1).includes(2) && ris(3).includes(0) ? [] : uno(s.sceglie, 3);
  return [["Da cosa partire", [a.length > 1 ? s.piuAmbiti : a.length ? `${a[0][0]}: ${a[0][1]}` : ""].concat(uno(s.inizio, 4))], ["Come parlarne", conta.concat(sceglie)], ["Il prossimo passo", uno(s.passo, 5)]]
    .map(([t, l]) => [t, l.filter(Boolean).join(" ")]).filter(x => x[1]);
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { suggerimentiExp });
/* se ha risposto più volte (da due telefoni) valgono le ultime risposte */
function vSuggerimentiExp(p){
  const r = arriviExp(p).filter(x => x.finito_il).sort((a, b) => a.finito_il < b.finito_il ? 1 : -1)[0], l = suggerimentiExp(r);
  return l.length ? `<div class="card suggerimenti-exp"><span class="eyebrow">Come muoverti</span>${l.map(([t, x]) => `<p><b>${t}.</b> ${esc(x)}</p>`).join("")}</div>` : "";
}
/* a chi unirla: prima chi ha la stessa prima parola del nome, poi in ordine; con la ricerca */
function personeUnisci(q){
  const io = st.expPersone.find(p => p.id === st.expPersonaId); if(!io) return "";
  const k = chiaveNome(io.nome).split(" ")[0], simile = p => chiaveNome(p.nome).split(" ").includes(k) ? 0 : 1;
  const l = nomiCome(q || "", st.expPersone.filter(p => p.id !== io.id)).sort((a, b) => simile(a) - simile(b) || a.nome.localeCompare(b.nome, "it")).slice(0, 8);
  return l.length ? l.map(p => `<li><button type="button" class="persona" data-act="experience-unisci-a" data-id="${esc(p.id)}"><span class="grow"><b>${esc(p.nome)}</b><br>
    <span class="small">${esc([statoPersonaExp(p).txt, p.contatto, p.social].filter(Boolean).join(" · "))}</span></span><b aria-hidden="true">›</b></button></li>`).join("") : `<li class="muted small">Nessun nome così in Experience.</li>`;
}
document.addEventListener("input", e => { if(e.target && e.target.id === "cerca-unisci"){ st.cercaUnisci = e.target.value; const u = document.getElementById("risultati-unisci"); if(u) u.innerHTML = personeUnisci(e.target.value); } });
/* il QR si disegna sul telefono (lib/qrcode-2.0.4.js, caricata solo quando serve): il codice non va a nessun servizio.
   Sempre scuro su bianco, anche con il tema scuro, con il bordo bianco che serve per leggerlo */
let qrInArrivo = null;
function caricaQr(){
  if(window.qrcode) return Promise.resolve();
  return qrInArrivo || (qrInArrivo = new Promise((ok, ko) => { const s = document.createElement("script");
    s.src = new URL("lib/qrcode-2.0.4.js", document.querySelector("script[src*='app.js']").src).href;
    s.onload = ok; s.onerror = () => { qrInArrivo = null; s.remove(); ko(new Error("qr")); }; document.head.appendChild(s); }));
}
function svgQr(testo){
  if(!window.qrcode) return "";
  const q = window.qrcode(0, "M"); q.addData(testo); q.make();
  const n = q.getModuleCount(), m = 4; let d = "";
  for(let r = 0; r < n; r++) for(let c = 0; c < n; c++) if(q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" role="img" aria-label="QR dell'invito" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 2 * m}v${n + 2 * m}H0z"/><path fill="#0a3a2c" d="${d}"/></svg>`;
}
function vSheetExperience(s){
  const err = st.errore ? `<p class="errore">${esc(st.errore)}</p>` : "";
  const piede = si => `<div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="chiudi">Annulla</button><button class="btn primary grow">${si}</button></div>`;
  const bozza = st.errore && st.expBozza;   // dopo un errore resta quello che si è scritto
  if(s === "experience-firma") return `<h2>Come ti firmi negli inviti</h2>
    <p class="small">Chi apre legge: «Un invito da ${esc(firmaExperience())}». Vale per gli inviti fatti da questo telefono.</p>
    <form data-form="experience-firma" novalidate>
      <label class="field"><span>Firma</span><input name="firma" maxlength="${FIRMA_MAX}" required autocomplete="off" value="${esc(bozza ? bozza[0] : firmaExperience())}"></label>
      <label class="field"><span>Il tuo WhatsApp <i>(facoltativo)</i></span><input name="numero" type="tel" maxlength="30" autocomplete="off" value="${esc(bozza ? bozza[1] : numeroExperience() ? "+" + numeroExperience() : "")}"></label>
      <p class="small">Lo riceve solo chi inquadra il tuo QR e apre l'invito per primo, per scambiarvi il numero. Chi apre un link non lo vede. Se lo cambi o lo togli, vale anche per gli inviti già fatti con questo numero.</p>
      ${piede("Salva")}${err}
    </form>`;
  if(s === "experience-nuovo"){
    const gia = st.expGia && st.expPersone.find(p => p.id === st.expGia);
    return `<h2>Un nuovo invito</h2>
    <p class="small">Scrivi il nome: creo il QR e il link.</p>
    <form data-form="experience-nuovo" novalidate>
      <label class="field"><span>Nome</span><input name="nome" maxlength="80" required autocomplete="off" value="${esc(st.expNome)}"></label>
      ${gia ? `<div class="fermo-box" role="status"><p><b>${esc(gia.nome)}</b> è già in Experience.</p>
        <div class="row wrap" style="gap:8px;margin-top:8px"><button type="button" class="btn small primary" data-act="experience-invita-lei">Invita questa persona</button>
        <button type="button" class="btn small" data-act="experience-altra">È un'altra persona</button></div></div>` : ""}
      ${gia ? "" : piede("Crea l'invito")}${err}
    </form>`;
  }
  if(s === "experience-unisci"){
    const io = st.expPersone.find(y => y.id === st.expPersonaId), a = st.unisciA && st.expPersone.find(y => y.id === st.unisciA);
    if(!io) return "";
    if(a) return `<h2>Unire ${esc(io.nome)} a ${esc(a.nome)}?</h2>
      <p>Resta la scheda di <b>${esc(a.nome)}</b>, con le risposte e il consenso di ${esc(io.nome)}. Si riempiono solo i campi vuoti e le note si aggiungono in fondo. Non si può annullare.</p>${err}
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="experience-unisci">Indietro</button><button type="button" class="btn primary grow" data-act="experience-unisci-si">Unisci</button></div>`;
    return `<h2>È una persona che ho già qui</h2>
      <p class="small">Scegli chi è: resta la sua scheda.</p>
      <input type="search" id="cerca-unisci" class="cerca" placeholder="Cerca in Experience…" autocomplete="off" value="${esc(st.cercaUnisci)}">
      <ul class="persone" id="risultati-unisci">${personeUnisci(st.cercaUnisci)}</ul>
      <button type="button" class="btn ghost wide" style="margin-top:8px" data-act="chiudi">Annulla</button>`;
  }
  const x = invitoExp(), p = personaExp(x);
  if(s === "experience-qr" && p){
    const link = linkExp(x);
    return `<h2>L'invito per ${esc(p.nome)}</h2>
    <p class="small">Fai inquadrare il QR adesso, oppure manda il link.</p>
    <div class="qr-exp">${svgQr(linkQrExp(x))}</div>
    <p class="qr-link">${esc(link.replace(/^https?:\/\//, ""))}</p>
    <p class="small qr-saluto">Leggerà: <b>Ciao ${esc(x.saluto)}!</b> <button type="button" class="btn link small" data-act="experience-saluto">Cambia</button></p>
    <div class="tre-exp"><button type="button" class="btn wa" data-act="experience-wa">WhatsApp</button>
      ${navigator.share ? `<button type="button" class="btn" data-act="experience-condividi">Condividi</button>` : ""}
      <button type="button" class="btn" data-act="experience-copia">Copia</button></div>
    <button type="button" class="btn primary wide" style="margin-top:12px" data-act="experience-fatto">Fatto</button>
    ${x.aperto_il && !finitoExp(x) ? `<button type="button" class="btn link small wide" style="margin-top:6px" data-act="experience-riapri">L'ho aperto io</button>` : ""}`;
  }
  if(s === "experience-saluto" && p) return `<h2>Come lo saluta la pagina</h2>
    <form data-form="experience-saluto" novalidate>
      <label class="field"><span>Ciao…</span><input name="saluto" maxlength="40" required autocomplete="off" value="${esc(x.saluto)}"></label>
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="experience-torna-qr">Annulla</button><button class="btn primary grow">Salva</button></div>${err}
    </form>`;
  /* dopo la condivisione («Vuoi aggiungere altro…?») e da ✎ nella pagina della persona: gli stessi campi */
  const mod = s === "experience-modifica" ? st.expPersone.find(y => y.id === st.expPersonaId) : s === "experience-dettagli" ? p : null;
  if(mod){ const m = s === "experience-modifica"; return `<h2>${m ? "Modifica i dati" : `Vuoi aggiungere altro su ${esc(mod.nome)}?`}</h2>
    ${m ? "" : `<p class="small">Se vuoi, scrivilo adesso che te lo ricordi.</p>`}
    <form data-form="experience-dettagli" data-id="${esc(mod.id)}" novalidate>
      ${m ? `<label class="field"><span>Nome</span><input name="nome" maxlength="80" required autocomplete="off" value="${esc(mod.nome)}"></label>` : ""}
      <label class="field"><span>Telefono <i>(facoltativo)</i></span><input name="contatto" type="tel" autocomplete="off" maxlength="80" value="${esc(mod.contatto || "")}"></label>
      <label class="field"><span>Social <i>(facoltativo)</i></span><input name="social" maxlength="80" placeholder="es. @nome su Instagram" autocomplete="off" autocapitalize="off" value="${esc(mod.social || "")}"></label>
      <fieldset class="field come-conosci"><legend>Come lo conosci? <i>(facoltativo)</i></legend><div class="opzioni">${FONTI.map(([k, t]) =>
        `<label class="chip"><input type="radio" name="fonte" value="${k}"${mod.fonte === k ? " checked" : ""}><span>${t}</span></label>`).join("")}</div></fieldset>
      <label class="field"><span>Dettaglio <i>(facoltativo)</i></span><input name="origine" maxlength="80" placeholder="es. collega, palestra, cugino" value="${esc(mod.origine || "")}"></label>
      ${m ? `<label class="field"><span>Note</span><textarea name="note" rows="3" maxlength="2000">${esc(mod.note || "")}</textarea></label>` : ""}
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="chiudi">${m ? "Annulla" : "Non ora"}</button><button class="btn primary grow">Salva</button></div>
    </form>`; }
  return "";
}
/* appena compare il foglio del QR i suoi pulsanti aspettano un attimo: il secondo tocco di un doppio tocco su «Crea l'invito»
   cadrebbe su «Fatto» e segnerebbe un invio mai fatto */
let qrExpDal = 0;
const qrExpPronto = () => Date.now() - qrExpDal > 600;
async function apriQrExp(id){
  qrExpDal = Date.now();
  st.expId = id; st.errore = ""; st.sheet = "experience-qr"; render();
  if(!window.qrcode){ try{ await caricaQr(); if(st.sheet === "experience-qr") render(); }catch(e){ toast("Il QR non si è caricato: usa il link"); } }
}
/* crea (o riapre) l'invito; un tocco doppio non ne crea due */
let expCreo = false;
async function creaExp(persona, nome){
  if(expCreo) return; expCreo = true;
  try{
    const id = await api.experienceCrea(persona, nome, firmaExperience(), numeroExperience() || null);
    await caricaInvitiExp();
    st.expNome = ""; st.expGia = null;
    await apriQrExp(id);
  }catch(e){ st.errore = messaggio(e); render(); }
  finally{ expCreo = false; }
}
/* il primo tocco su WhatsApp, Condividi, Copia o «Fatto»: il database segna l'invio (nessun passo né contatto, 094); poi, solo quella
   volta, si chiede se aggiungere altro. Dalle volte dopo l'invito resta aperto (e «Fatto» lo chiude) */
async function inviatoExp(chiudi){
  const x = invitoExp();
  if(!x) return;
  if(x.inviato_il){ if(chiudi){ st.sheet = null; render(); } return; }
  if(x.inInvio) return; x.inInvio = true;
  try{
    await api.experienceInviato(x.id);
    await caricaInvitiExp(); st.expDoppio = "";
    st.sheet = "experience-dettagli"; render();
  }catch(e){ x.inInvio = false; toast(messaggio(e)); }
}
Object.assign(AZIONI, {
  "vista-experience"(){ if(!st.experience) return; st.vista = "experience"; st.expPersonaId = null; st.personaId = null; st.invitoId = null; st.target = null; render(); window.scrollTo(0, 0); aggiornaExp(); },
  "experience-persona"(el){ st.expPersonaId = el.dataset.id; render(); window.scrollTo(0, 0); },
  /* «‹ Experience»: all'elenco, allo stesso punto, anche passando da più persone («Apri Massimo») */
  "experience-elenco"(){ const f = (st.ritorni || []).slice().reverse().find(r => r.vista === "experience" && !r.expPersonaId);
    st.ritorni = []; nonRicordare = true; st.expPersonaId = null; render(); window.scrollTo(0, f ? f.y : 0); },
  "experience-modifica"(){ st.errore = ""; st.expDoppio = ""; st.sheet = "experience-modifica"; render(); },
  async "experience-togli"(){ const p = st.expPersone.find(y => y.id === st.expPersonaId);
    if(!p || !confirm(`Togliere ${p.nome} da Experience? Si cancellano anche il suo invito, le risposte e il consenso.`)) return;
    try{ await api.experienceTogli(p.id); await caricaInvitiExp(); AZIONI["experience-elenco"](); toast(`${p.nome} tolto da Experience`); }catch(e){ toast(messaggio(e)); } },
  "experience-firma"(){ st.errore = ""; st.sheet = "experience-firma"; render(); focusSheet(); },
  "experience-nuovo"(){ st.errore = ""; st.expNome = ""; st.expGia = null; st.sheet = "experience-nuovo"; render(); focusSheet(); },
  "experience-apri"(el){ return apriQrExp(el.dataset.id); },
  "experience-unisci"(){ st.errore = ""; st.unisciA = null; if(st.sheet !== "experience-unisci") st.cercaUnisci = ""; st.sheet = "experience-unisci"; render(); },
  "experience-unisci-a"(el){ st.errore = ""; st.unisciA = el.dataset.id; render(); },
  async "experience-unisci-si"(el){ if(el.disabled) return; el.disabled = true;
    const a = st.expPersone.find(p => p.id === st.unisciA); if(!a) return;
    try{ await api.experienceUnisci(st.expPersonaId, a.id); st.expPersonaId = a.id; st.unisciA = null; await caricaInvitiExp(); st.sheet = null; render(); window.scrollTo(0, 0); toast(`Unite: resta la scheda di ${a.nome}`); }
    catch(e){ st.errore = messaggio(e); render(); } },
  async "experience-visto"(el){ if(el.disabled) return; el.disabled = true;
    try{ await api.experienceVisto(el.dataset.id); await caricaInvitiExp(); render(); }catch(e){ el.disabled = false; toast(messaggio(e)); } },
  "experience-invita-lei"(){ return creaExp(st.expGia, null); },
  "experience-altra"(){ const n = st.expNome; return creaExp(null, n); },
  /* WhatsApp si apre subito, nello stesso tocco (dopo un'attesa il telefono lo bloccherebbe) */
  "experience-wa"(){ const x = invitoExp(), p = personaExp(x); if(!p || !qrExpPronto()) return; apriWa(numeroWa(p.contatto), messaggioExp(x)); return inviatoExp(); },
  async "experience-condividi"(){ const x = invitoExp(); if(!x || !qrExpPronto()) return;
    /* condivisione annullata: non è partito niente e non si segna */
    try{ await navigator.share({ text:messaggioExp(x) }); }catch(e){ return; }
    await inviatoExp(); },
  async "experience-copia"(){ const x = invitoExp(); if(!x || !qrExpPronto()) return;
    try{ await navigator.clipboard.writeText(linkExp(x)); }catch(e){ toast("Tieni premuto sul link per copiarlo"); return; }
    toast("Link copiato"); await inviatoExp(); },
  "experience-fatto"(){ if(qrExpPronto()) return inviatoExp(true); },
  async "experience-riapri"(){ const x = invitoExp(); if(!x || !qrExpPronto()) return;
    try{ await api.experienceRiapri(x.id); await caricaInvitiExp(); render(); toast("L'invito è di nuovo da aprire"); }
    catch(e){ await caricaInvitiExp(); render(); toast(messaggio(e)); } },
  "experience-saluto"(){ st.errore = ""; st.sheet = "experience-saluto"; render(); focusSheet(); },
  "experience-torna-qr"(){ st.errore = ""; st.sheet = "experience-qr"; render(); }
});
Object.assign(MODULI, {
  async "experience-firma"(f){
    const firma = f.firma.value.replace(/\s+/g, " ").trim(); st.expBozza = [f.firma.value, f.numero.value];
    if(!firma){ st.errore = "Scrivi la firma."; render(); return; }
    const scritto = f.numero.value.trim(), numero = numeroWa(scritto), prima = numeroExperience();
    if(scritto && !/^[1-9]/.test(numero)){ st.errore = "Controlla il numero."; render(); return; }
    /* prima il database, poi il telefono: senza rete non resta un numero diverso da quello degli inviti */
    if(prima && prima !== numero){
      try{ await api.experienceNumero(prima, numero || null); }catch(e){ st.errore = messaggio(e); render(); return; }
      await caricaInvitiExp();
    }
    salvaLocale(chiaveFirma(), firma.slice(0, FIRMA_MAX)); salvaLocale(chiaveNumeroExp(), numero || null);
    st.errore = ""; st.expBozza = null; st.sheet = null; render(); toast("Salvato");
  },
  async "experience-nuovo"(f){
    const nome = f.nome.value.replace(/\s+/g, " ").trim();
    if(!nome){ st.errore = "Scrivi il nome."; render(); return; }
    st.errore = ""; st.expNome = nome;
    const gia = stessoNomeExp(nome);
    if(gia){ st.expGia = gia.id; render(); return; }
    await creaExp(null, nome);
  },
  async "experience-saluto"(f){
    const saluto = f.saluto.value.replace(/\s+/g, " ").trim(), x = invitoExp();
    if(!saluto){ st.errore = "Scrivi il nome."; render(); return; }
    try{ await api.experienceSaluto(x.id, saluto); await caricaInvitiExp(); st.errore = ""; st.sheet = "experience-qr"; render(); }
    catch(e){ st.errore = messaggio(e); render(); }
  },
  async "experience-dettagli"(f){
    const id = f.dataset.id, campi = { contatto:f.contatto.value.trim() || null, social:f.social.value.trim() || null, origine:f.origine.value.trim() || null, fonte:(f.querySelector("input[name=fonte]:checked") || {}).value || null };
    if(f.nome){ campi.nome = f.nome.value.replace(/\s+/g, " ").trim(); campi.note = f.note.value.trim() || null; if(!campi.nome){ mostraErroreForm(f, "Scrivi il nome."); return; } }
    /* lo stesso numero è già di un'altra persona di Experience: si dice una volta, toccando di nuovo «Salva» si salva */
    const c = cifreTelefono(campi.contatto), altra = c && st.expPersone.find(p => p.id !== id && cifreTelefono(p.contatto) === c);
    if(altra && st.expDoppio !== c){ st.expDoppio = c; mostraErroreForm(f, `Questo numero è già in Experience: ${altra.nome}. Per salvarlo lo stesso tocca ancora «Salva».`); return; }
    try{ await api.experienceModifica(id, campi); await caricaInvitiExp(); st.expDoppio = ""; st.sheet = null; render(); toast("Salvato"); }
    catch(e){ mostraErroreForm(f, messaggio(e)); }
  }
});
/* cambiando il nome, l'avviso «è già in Experience» non vale più */
document.addEventListener("input", e => { const t = e.target;
  if(t && t.name === "nome" && t.form && t.form.dataset.form === "experience-nuovo"){ st.expNome = t.value; if(st.expGia){ st.expGia = null; render(); } } });

/* ==== La tua strategia, punto 4: i motivi dei due binari (binariOggi), oggi nella lista unica della scheda Oggi ====
   Solo a partenza completata (con il percorso di partenza, e nei primi 30 giorni semplificati, tutto resta com'è).
   PERSONE (Lista): le caselle vuote portano alla Lista con il motivo («per una nuova linea», «per la linea 2»); per le
   persone che aiuti «Senti…» con il loro Path to Bronze; gli appuntamenti della Lista; i motivi di «Da seguire oggi».
   FATTURATO (clienti e VP): i propri clienti (appuntamenti e da sentire); negli ultimi 10 giorni del mese anche le linee
   vicine alla soglia della tappa (meno del 10% che manca, come in «Da seguire oggi») e chi è vicino alla percentuale.
   Il riquadro dei binari non c'è più (5 dicembre 2026): righeOggi prende da qui le persone che aiuti e le linee vicine. */
function binariOggi(giorno){
  giorno = giorno || oggi();
  const persone = [], fatturato = [];
  let x = null;
  try{ x = strategiaAttuale(); }catch(e){}
  let ds = [];
  try{ ds = haPartnerSotto() ? daSeguireOggi() : []; }catch(e){}
  const dsId = new Set(ds.map(r => r.id));
  if(x && x.s.pronta){
    const s = x.s;
    if(x.daScegliere) persone.push({ k:"scegli" });
    /* le caselle vuote: una riga per tipo (e per linea), con quante ne mancano */
    const vuote = new Map();
    for(const c of x.caselle){
      if(c.tipo !== "nuova_linea" && c.tipo !== "profondita" && c.tipo) continue;
      const n = c.tipo === "profondita" ? numeroLinea(s, c.linea_id) : null;
      const k = c.tipo ? c.tipo + "|" + (c.linea_id || "") : "libera";
      const v = vuote.get(k) || { k:"casella", tipo:c.tipo || "libera", quante:0, n, nome:c.tipo === "profondita" ? nomeLinea(s, c.linea_id) : "",
        motivo:c.tipo === "nuova_linea" ? "per una nuova linea" : c.tipo === "profondita" ? `per la linea ${n || ""}`.trim() : "" };
      v.quante++; vuote.set(k, v);
    }
    persone.push(...vuote.values());
    /* le persone che aiuti: «Senti…» con il loro Path to Bronze (se hanno anche un motivo di «Da seguire oggi», vale quello) */
    for(const c of x.caselle) if(c.tipo === "aiuta" && !dsId.has(c.persona_id) && !nascostoDaFatto(c.persona_id, "aiuta", null, giorno)){
      const p = st.struttura.find(y => y.id === c.persona_id);
      if(p) persone.push({ k:"aiuta", p, n:numeroLinea(s, c.linea_id), ptb:pathToBronze(p.id) });
    }
    /* negli ultimi 10 giorni del mese: le linee vicine alla soglia della tappa */
    const ultimo = piuGiorni(spostaMese(meseDi(giorno), 1) + "-01", -1);
    if(s.recente && s.recente.mese === meseDi(giorno) && giorniTra(giorno, ultimo) < DA_SEGUIRE.giorniFineMese)
      for(const l of s.linee) if(!l.ok && l.manca > 0 && l.manca < l.soglia * DA_SEGUIRE.quotaTraguardo) fatturato.push({ k:"linea", l, s });
  }
  /* «Da seguire oggi»: i motivi entrano qui (chi è vicino alla percentuale va nel Fatturato) */
  for(const r of ds) (r.criterio === 3 ? fatturato : persone).push({ k:"seguire", r });
  /* gli appuntamenti della Lista e i clienti, come nella lista di oggi (con il Seguimi stanno già in «Da fare oggi») */
  const v = vociOggi(), seguimi = !!(st.seguimi && st.seguimi.attivo && oggiSeguimi());
  if(!seguimi){
    for(const y of v.oggi) (y.k === "cliente" ? fatturato : persone).push(y.k === "cliente" ? { k:"cliente", y } : { k:"lista", p:y.p });
  }
  return { persone, fatturato, seguimi, oggi:v.oggi, altri:seguimi ? 0 : v.presto.length + v.corso.length, presto:v.presto, corso:v.corso };
}
function testoPtbBreve(ptb){
  if(!ptb) return "";
  if(ptb.completo) return "✓ Path to Bronze fatto";
  if(ptb.personali == null) return `Path to Bronze · ${testoMappa(meseDi(oggi()), null)}`;
  return `${num(ptb.personali)} / ${num(ptb.vpPersonali)} VP personali${ptb.personali >= ptb.vpPersonali ? " ✓" : ""} · ${Math.min(ptb.fatte, ptb.richieste)} su ${ptb.richieste} linee nuove · ${testoMappaStrategia(ptb.mese, ptb.datiAl)}`;
}
/* chi non ha il Path to Bronze come obiettivo: la prossima tappa vera e cosa manca, con la data della mappa */
function testoTappaBreve(pid){
  const v = versoTappa(pid);
  return `${testoVersoTappa(v)} · ${v.mappa ? testoMappaStrategia(v.mese, v.datiAl) : testoMappa(meseDi(oggi()), null)}`;
}
/* «Oggi per la tua strategia» (i binari Persone e Fatturato) non c'è più (5 dicembre 2026, scelta di Stefano): «La tua
   strategia» sta nella scheda Obiettivo e i motivi dei binari (binariOggi) finiscono nella lista unica della scheda Oggi. */
/* nella Lista, il motivo per cui ci si arriva dalla strategia */
function vMotivoLista(){
  if(!st.motivoLista || st.sezPersone !== "lista" || st.personaId) return "";
  return `<div class="card motivo-lista"><span class="grow"><span class="eyebrow">Per la tua strategia</span><br><b>Un nome ${esc(st.motivoLista)}</b></span>
    <button class="x" data-act="motivo-lista-chiudi" aria-label="Chiudi">×</button></div>`;
}
Object.assign(AZIONI, {
  "motivo-lista-chiudi"(){ st.motivoLista = null; render(); },
  /* «Fatto» su una persona che aiuti (per oggi) o su una linea «! Vicina» (fino all'ultimo giorno del mese), nel database (085) */
  "strategia-oggi-fatto"(el){ const k = el.dataset.k || "aiuta";
    fattoConAnnulla(el.dataset.id, [{ k, scade:/^linea-/.test(k) ? ultimoDelMese(oggi()) : null }]); }
});
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { binariOggi });

/* Un link aperto mentre l'app è già aperta (es. il link personale toccato in WhatsApp). */
window.addEventListener("hashchange", () => {
  const l = leggiLink(location.hash.replace(/^#/, ""));
  if(!l) return;
  history.replaceState(null, "", location.pathname + location.search);
  if(l.chiave) entraConChiave(l.chiave);
  else if(st.fase !== "home") apriInvito(l.invito).then(render);
});

if("serviceWorker" in navigator && location.protocol === "https:"){
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

/* ==== La tua strategia (novembre 2026, punto 1): il calcolo, in una sola funzione (strategia) ====
   Solo dati della mappa importata (VP personali e di gruppo, linee frontali, data di ingresso) e degli inviti. I requisiti
   vengono dalla tabella delle tappe (stage_requirements), mai scritti qui. Il modo di lavorare lo propone la MAPPA:
   - situazione dalle linee frontali attive (almeno soglia_linea_attiva VP di gruppo) nell'ultimo mese chiuso (il mese
     scorso): A nessuna, B una o due, C tre o più. Chi si è iscritto da quel mese in poi e non è nella sua mappa parte da A, con la mappa di adesso.
   - la qualifica dichiarata serve solo a: capire se è nuovo, il punto di partenza delle tappe, il titolo, le caselle da
     Argento in su (da 3 a CASELLE_MAX, scelte dal partner; restano anche se per qualche mese scende sotto il 21%).
   Una linea conta quando fattura, mai solo perché c'è una persona iscritta. Niente premi, cifre in euro o proiezioni. */
const CASELLE_MIN = 3, CASELLE_MAX = 20;   // tetto tecnico, controllato anche nel database (067)
const TAPPE_STRATEGIA = [["path_to_bronze", "Path to Bronze", "Path to Bronze"], ["foundation", "Bronze Foundation", "Foundation"],
  ["builder", "Bronze Builder", "Builder"], ["argento", "Argento", "Argento"]];
function tappaStrategia(chiave){ return st.stages.find(s => s.chiave === chiave) || null; }
/* le tappe della strategia, dal Path to Bronze ad Argento compresi, in ordine */
function tappeStrategia(){
  const da = ordineDi("path_to_bronze"), a = ordineDi("argento");
  return da && a ? st.stages.filter(s => s.ordine >= da && s.ordine <= a).sort((x, y) => x.ordine - y.ordine) : [];
}
/* da Argento in su: la qualifica dichiarata (anche una percentuale del 21%) o un mese da Argento nelle mappe */
function strategiaDaArgento(p){
  p = p || st.profilo;
  return ordineDi(p.qualifica_iniziale) >= ordineDi("argento") && ordineDi("argento") > 0
    || Number(p.percentuale_iniziale) >= 21 || (st.mesiReport || []).some(daArgento);
}
/* la qualifica dichiarata è sotto Bronze Foundation (per il titolo «Fai il tuo Path to Bronze») */
function sottoFoundation(p){
  p = p || st.profilo;
  const f = st.stages.filter(s => String(s.chiave).startsWith("foundation")).sort((a, b) => a.ordine - b.ordine)[0];
  if(!f) return true;
  return ordineDi(p.qualifica_iniziale) < f.ordine && !(Number(p.percentuale_iniziale) >= (Number(f.percentuale) || Infinity));
}
/* i numeri di una persona in un mese (mese in corso o mese scorso, quelli caricati): null senza la sua mappa */
function numeriPersona(pid, m){
  if(pid === st.profilo.id){ const n = numeriMese(m); return n.mappa ? { personali:n.personali, gruppo:n.gruppo, linee:n.linee, datiAl:n.mappa.dati_al || null } : null; }
  const righe = m === meseDi(oggi()) ? st.riep : m === mesePrecedente() ? st.riepPrec : [];
  const r = rigaDi(righe, pid);
  if(!r || r.vp_personali == null) return null;
  const linee = r.da_report ? lineeReport(r)
    : righe.filter(x => x.sponsor_id === pid).map(x => ({ id:x.partner_id, nome:nomeDi(x.partner_id), vp:Number(x.vp_gruppo) || 0 })).sort((a, b) => b.vp - a.vp);
  return { personali:Number(r.vp_personali) || 0, gruppo:Number(r.vp_gruppo) || 0, linee, datiAl:(st.dateMappe && st.dateMappe.get(pid + "|" + m)) || null };
}
/* la mappa più recente di una persona: quella di questo mese, altrimenti quella del mese scorso */
function mappaRecente(pid){
  for(const m of [meseDi(oggi()), mesePrecedente()]){ const n = numeriPersona(pid, m); if(n) return Object.assign({ mese:m }, n); }
  return null;
}
function dataIngressoDi(id){ const d = dataIscrizioneDi(id); return d ? String(d).slice(0, 10) : null; }
/* «Linee nuove» del Path to Bronze: iscritte dalla data della tabella delle tappe (linee_nuove_dal: dal 1° giugno 2026 con
   la 068, scelta di Stefano del 20 novembre 2026); se è vuota contano tutte le linee frontali. Senza la data di ingresso
   non si sa: non è nuova. */
function lineaNuova(l, dal){
  if(!dal) return true;
  const d = l.id ? dataIngressoDi(l.id) : null;
  return !!d && d >= String(dal).slice(0, 10);
}
/* Il Path to Bronze di una persona (io o chiunque della mia downline), dalla sua mappa più recente:
   { personali, vpPersonali, linee:[{ id, nome, vp, ok }] (solo le nuove), fatte, richieste, vpLinea, valore, completo, mese, datiAl }
   valore = i VP che il suo Path to Bronze porta almeno nella linea (VP personali + linee × VP di linea della tabella). */
function pathToBronze(pid){
  const t = tappaStrategia("path_to_bronze");
  if(!t) return null;
  const richieste = Number(t.linee) || 0, vpLinea = Number(t.vp_linea) || soglia(), vpPersonali = Number(t.vp_personali) || 0;
  const valore = vpPersonali + richieste * vpLinea, n = mappaRecente(pid);
  if(!n) return { personali:null, vpPersonali, linee:[], fatte:0, richieste, vpLinea, valore, completo:false, mese:null, datiAl:null };
  const linee = n.linee.filter(l => lineaNuova(l, t.linee_nuove_dal)).map(l => ({ id:l.id, nome:l.nome, vp:l.vp, ok:l.vp >= vpLinea }));
  const fatte = linee.filter(l => l.ok).length;
  return { personali:n.personali, vpPersonali, linee, fatte, richieste, vpLinea, valore,
           completo:n.personali >= vpPersonali && fatte >= richieste, mese:n.mese, datiAl:n.datiAl };
}
/* Il Path to Bronze come obiettivo (scelta di Stefano, 20 novembre 2026). NON lo è per chi ha dichiarato Bronze Foundation
   o più (anche solo la percentuale: sottoFoundation) né per chi ha già raggiunto la percentuale di Bronze Foundation (9%)
   con le sue linee (3, almeno soglia_linea_attiva VP ciascuna, anche vecchie) in un mese di una mappa importata. Per loro
   la strategia, la casella e la scheda mostrano la prossima tappa vera (prossimaTappaDi), mai «ha fatto il suo Path to
   Bronze», e non parte la festa. Percentuale e linee vengono dalla tabella delle tappe (la prima Bronze Foundation). */
function primaFoundation(){ return st.stages.filter(s => String(s.chiave).startsWith("foundation")).sort((a, b) => a.ordine - b.ordine)[0] || null; }
/* i mesi delle mappe di una persona { mese, vpp, vpg, percentuale, linee:[{ codice, vpg }] }: i miei tutti (ultimi 24
   mesi), degli altri quelli dalla percentuale di Bronze Foundation in su (st.mesiNove, caricati in caricaNumeri) */
function mesiMappaDi(pid){
  if(st.profilo && pid === st.profilo.id) return [...(st.mioReport || new Map()).values()];
  return (st.mesiNove && st.mesiNove.get(pid)) || [];
}
function noveConTreLinee(pid){
  const f = primaFoundation();
  if(!f || !Number(f.percentuale)) return false;
  const min = soglia(), quante = Number(f.linee) || 0;
  return mesiMappaDi(pid).some(r => Number(r.percentuale) >= Number(f.percentuale)
    && (Array.isArray(r.linee) ? r.linee : []).filter(l => Number(l.vpg) >= min).length >= quante);
}
function ptbObiettivo(pid){
  const p = st.profilo && pid === st.profilo.id ? st.profilo : st.struttura.find(x => x.id === pid);
  return !!p && sottoFoundation(p) && !noveConTreLinee(pid);
}
/* da Argento in su: io (strategiaDaArgento) o una persona della downline (dichiarata, 21% dichiarato o un mese al 21%) */
function daArgentoDi(pid){
  if(pid === st.profilo.id) return strategiaDaArgento();
  const p = st.struttura.find(x => x.id === pid) || {};
  return ordineDi("argento") > 0 && ordineDi(p.qualifica_iniziale) >= ordineDi("argento") || Number(p.percentuale_iniziale) >= 21
    || mesiMappaDi(pid).some(r => Number(r.percentuale) >= 21);
}
/* i numeri di un mese di una mappa (una riga di numeri_mese) nella forma di mancanze() */
function numeriDaRiga(r){ return { mappa:true, mese:meseDi(r.mese), personali:Number(r.vpp) || 0, gruppo:Number(r.vpg) || 0, linee:lineeReport({ linee_report:r.linee || [] }) }; }
/* La prossima tappa vera di una persona (io o della mia downline), dal Path to Bronze ad Argento compresi: la prima non
   fatta. Fatta: la qualifica dichiarata la comprende; il Path to Bronze anche quando non è il suo obiettivo o è completo;
   le altre quando un mese delle sue mappe (o la mappa più recente) ha tutti i requisiti della tabella. null da Argento in su. */
function prossimaTappaDi(pid){
  const T = tappeStrategia();
  if(daArgentoDi(pid)) return null;
  if(pid === st.profilo.id){ const da = ordineDi(st.profilo.qualifica_iniziale); return T.find(t => !(t.ordine <= da || tappaFatta(t))) || null; }
  const p = st.struttura.find(x => x.id === pid);
  if(!p) return null;
  const da = ordineDi(p.qualifica_iniziale), rec = mappaRecente(pid);
  const mesi = mesiMappaDi(pid).map(numeriDaRiga).concat(rec ? [{ mappa:true, mese:rec.mese, personali:rec.personali, gruppo:rec.gruppo, linee:rec.linee }] : []);
  return T.find(t => {
    if(t.ordine <= da) return false;
    if(t.chiave === "path_to_bronze") return ptbObiettivo(pid) && !(pathToBronze(pid) || {}).completo;
    return !mesi.some(n => !mancanze(t, n).length);
  }) || null;
}
/* la prossima tappa vera e cosa manca, dalla mappa più recente: { tappa, manca:[…], mese, datiAl } */
function versoTappa(pid){
  const tappa = prossimaTappaDi(pid), n = mappaRecente(pid);
  return { tappa, manca:tappa && n ? mancanze(tappa, Object.assign({ mappa:true }, n)) : [], mese:n ? n.mese : null, datiAl:n ? n.datiAl : null, mappa:!!n };
}
function testoVersoTappa(v){
  if(!v.tappa) return "Da Argento in su";
  return `Prossima tappa: ${v.tappa.nome}${!v.mappa ? "" : v.manca.length ? " · " + v.manca.join(" · ") : " · tutti i numeri del mese ci sono"}`;
}
/* la mia linea frontale in cui sta una persona della mia downline (null se non è sotto di me) */
function lineaDiPersona(pid){
  const io = st.profilo.id;
  let p = st.struttura.find(x => x.id === pid), giri = 0;
  while(p && p.sponsor_id !== io && giri++ < 100) p = st.struttura.find(x => x.id === p.sponsor_id);
  return p && p.sponsor_id === io ? p.id : null;
}
/* le mie linee frontali numerate: il numero è la posizione per VP nell'ultimo mese chiuso (fermo per tutto il mese),
   poi chi in quel mese non c'era, per nome */
function lineeNumerate(chiuso, recente, pid){
  const viste = new Map();
  for(const l of (chiuso ? chiuso.linee : []).concat(recente ? recente.linee : [])) if(!viste.has(l.id || l.nome)) viste.set(l.id || l.nome, l);
  for(const p of figli(pid || st.profilo.id)) if(!viste.has(p.id)) viste.set(p.id, { id:p.id, nome:p.nome, vp:0 });
  const vpChiuso = l => { const x = chiuso && chiuso.linee.find(y => (y.id || y.nome) === (l.id || l.nome)); return x ? x.vp : -1; };
  return [...viste.values()].sort((a, b) => vpChiuso(b) - vpChiuso(a) || String(a.nome).localeCompare(String(b.nome), "it"))
    .map((l, i) => ({ id:l.id, nome:l.nome, n:i + 1 }));
}
/* Le caselle proposte dalla mappa, per n caselle:
   A → «Nuova linea frontale»; B → prima «Nuova linea frontale» per quelle che mancano, poi per ogni linea attiva «Persona
   che aiuti» (chi la apre, se costruisce) o «Nuovo in profondità»; C → nessuna proposta (sceglie il partner, con proposteModo). */
function proposteStrategia(s, n){
  if(s.situazione === "A") return Array.from({ length:n }, () => ({ tipo:"nuova_linea" }));
  /* B, con il metodo Cum Laude 21 (scelta di Stefano, 18 novembre 2026): prima le nuove linee frontali che mancano; poi,
     per ogni linea attiva, «Persona che aiuti» se chi la apre costruisce, altrimenti «Nuovo in profondità» in quella linea */
  if(s.situazione === "B"){
    const linee = s.linee.filter(l => l.attiva).map(l => l.id && st.struttura.some(p => p.id === l.id) && costruisce(l.id)
      ? { tipo:"aiuta", persona_id:l.id, linea_id:l.id } : { tipo:"profondita", linea_id:l.id || null });
    const nuove = Math.max(0, n - linee.length);
    return Array.from({ length:nuove }, () => ({ tipo:"nuova_linea" })).concat(linee).slice(0, n);
  }
  return [];
}
/* Il metodo Cum Laude 21 (Stefano, 18 novembre 2026): si sponsorizzano prima i tre frontali; poi si valuta se lavorare
   con le persone sponsorizzate o se mettere altre persone in profondità nella loro linea, finché non si trova la persona
   che vuole costruire. Dalla mappa (Stefano, 18 novembre 2026): chi apre una linea «costruisce» se ha nuovi iscritti nel
   suo gruppo negli ultimi 2 mesi (data di ingresso della mappa) oppure una sua linea nuova con i VP del Path to Bronze,
   E ha fatturato personale (VP personali nella mappa di questo mese o del mese scorso). */
function costruisce(pid){
  const ptb = pathToBronze(pid), dal = spostaMese(meseDi(oggi()), -2) + "-01";
  const fattura = [meseDi(oggi()), mesePrecedente()].some(m => { const n = numeriPersona(pid, m); return !!n && n.personali > 0; });
  return fattura && (!!(ptb && ptb.fatte > 0) || alberoSotto(pid, 0).some(y => (dataIngressoDi(y.p.id) || "") >= dal));
}
/* Situazione C, «Come vuoi lavorare?»: le caselle di ogni modo. «Personalizza» parte da caselle vuote. */
function proposteModo(s, modo, n){
  n = n || s.caselle;
  const conPersona = s.linee.filter(l => l.id && st.struttura.some(p => p.id === l.id));
  if(modo === "nuove_linee") return Array.from({ length:n }, () => ({ tipo:"nuova_linea" }));
  if(modo === "aiuta"){
    /* prima chi costruisce; poi le linee sotto la soglia della tappa, dalla più vicina; poi le altre */
    const l = conPersona.filter(x => costruisce(x.id)).concat(conPersona.filter(x => !costruisce(x.id) && !x.ok), conPersona.filter(x => !costruisce(x.id) && x.ok));
    return l.slice(0, n).map(x => ({ tipo:"aiuta", persona_id:x.id, linea_id:x.id }));
  }
  /* in profondità: prima le linee in cui chi le apre non costruisce */
  if(modo === "profondita") return conPersona.filter(x => !costruisce(x.id)).concat(conPersona.filter(x => costruisce(x.id)))
    .slice(0, n).map(x => ({ tipo:"profondita", linea_id:x.id }));
  return Array.from({ length:n }, () => ({ tipo:null }));
}
/* il modo che si adatta ai numeri (solo un segno, mai preselezionato), con il metodo Cum Laude 21: i tre frontali ci sono
   (situazione C); tra le tre linee con più VP, se almeno due persone che le aprono costruiscono → «Aiuta le persone che
   hai», altrimenti → «Sponsorizza in profondità» (fino a trovare chi vuole costruire) */
function modoAdatto(s){
  const tre = s.linee.filter(l => l.id && st.struttura.some(p => p.id === l.id)).slice(0, 3);
  return tre.length && tre.filter(l => costruisce(l.id)).length * 2 > tre.length ? "aiuta" : "profondita";
}
/* La strategia di chi usa l'app (io). n: quante caselle (da Argento in su il partner ne sceglie da 3 a 20).
   { pronta, motivo?, situazione, attive, chiuso:{ mese, datiAl }, recente:{ mese, datiAl, gruppo }, tappa, tappe4, linee,
     argento, caselle, caselleMax, proposte, modoAdatto, ptb } */
/* Con pid (una persona della mia downline, punto 2 del 20 novembre 2026) è la stessa strategia calcolata per lei, solo
   dai dati della mappa: la sua situazione, la sua prossima tappa vera (prossimaTappaDi), le sue linee e la strada proposta.
   Le caselle che quella persona ha salvato non si leggono mai (restano solo sue). */
function strategia(n, pid){
  const io = !pid || pid === st.profilo.id;
  const p = io ? st.profilo : st.struttura.find(x => x.id === pid), chiusoM = mesePrecedente();
  if(!p) return { pronta:false, motivo:"persona" };
  const argento = io ? strategiaDaArgento(p) : daArgentoDi(p.id), caselleMax = argento ? CASELLE_MAX : CASELLE_MIN;
  const caselle = Math.max(CASELLE_MIN, Math.min(caselleMax, Number(n) || CASELLE_MIN));
  const base = { argento, caselle, caselleMax, nuovo:io ? percorsoAttivo() : false, pid:p.id };
  let chiuso = numeriPersona(p.id, chiusoM);
  const recenteN = mappaRecente(p.id);
  const isc = dataIngressoDi(p.id);
  /* iscritto nel mese chiuso o dopo, e non ancora nella sua mappa: non aveva linee (situazione A), vale la mappa di adesso */
  const dopoChiuso = !chiuso && isc && meseDi(isc) >= chiusoM && recenteN;
  if(!chiuso && !dopoChiuso) return Object.assign(base, { pronta:false, motivo:"mappa" });
  const soglia1 = soglia();
  const attive = chiuso ? chiuso.linee.filter(l => l.vp >= soglia1).length : 0;
  const situazione = attive === 0 ? "A" : attive < 3 ? "B" : "C";
  /* la prossima tappa: la prima dal Path to Bronze ad Argento non ancora fatta (punto di partenza: la qualifica dichiarata) */
  const T = tappeStrategia(), partenza = ordineDi(p.qualifica_iniziale);
  /* per un'altra persona: la sua prossima tappa vera; le tappe prima di quella sono fatte */
  const tappaAltro = io ? null : prossimaTappaDi(p.id);
  const fatta = io ? t => t.ordine <= partenza || tappaFatta(t) : t => !tappaAltro || t.ordine < tappaAltro.ordine;
  const tappa = argento ? null : io ? T.find(t => !fatta(t)) || null : tappaAltro;
  const tappe4 = argento ? null : TAPPE_STRATEGIA.map(([k, nome, breve]) => {
    const membri = T.filter(t => t.chiave === k || String(t.chiave).startsWith(k + "_"));
    const tutte = membri.length && membri.every(fatta), corso = !tutte && tappa && membri.some(t => t.chiave === tappa.chiave);
    return { chiave:k, nome, breve, stato:tutte ? "fatta" : corso ? "corso" : "da_fare", tappa:corso ? tappa : null };
  });
  const vpLinea = tappa ? Number(tappa.vp_linea) || soglia1 : soglia1;
  const numerate = lineeNumerate(chiuso, recenteN, p.id);
  const nDi = l => { const x = numerate.find(y => (y.id || y.nome) === (l.id || l.nome)); return x ? x.n : null; };
  const vpChiuso = l => { const x = chiuso && chiuso.linee.find(y => (y.id || y.nome) === (l.id || l.nome)); return x ? x.vp : 0; };
  /* le linee con i VP della mappa più recente rispetto alla soglia della tappa (attiva: nel mese chiuso) */
  const linee = (recenteN ? recenteN.linee : []).map(l => ({ id:l.id, nome:l.nome, vp:l.vp, n:nDi(l), soglia:vpLinea,
    ok:l.vp >= vpLinea, manca:Math.max(0, vpLinea - l.vp), attiva:vpChiuso(l) >= soglia1 }));
  /* le linee attive nel mese chiuso che questo mese non sono ancora nella mappa restano (con 0 VP) */
  if(chiuso) for(const l of chiuso.linee) if(l.vp >= soglia1 && !linee.some(x => (x.id || x.nome) === (l.id || l.nome)))
    linee.push({ id:l.id, nome:l.nome, vp:0, n:nDi(l), soglia:vpLinea, ok:false, manca:vpLinea, attiva:true });
  linee.sort((a, b) => b.vp - a.vp || (a.n || 99) - (b.n || 99));
  const s = Object.assign(base, { pronta:true, situazione, attive, tappa, tappe4, linee, numerate,
    chiuso:{ mese:chiuso ? chiusoM : null, datiAl:chiuso ? chiuso.datiAl : null },
    recente:recenteN ? { mese:recenteN.mese, datiAl:recenteN.datiAl, gruppo:recenteN.gruppo, personali:recenteN.personali } : null,
    ptb:pathToBronze(p.id) });
  s.proposte = proposteStrategia(s, caselle);
  s.modoAdatto = situazione === "C" ? modoAdatto(s) : null;
  return s;
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { strategia, pathToBronze, proposteModo, lineaDiPersona, ptbObiettivo, prossimaTappaDi, versoTappa, requisiti, tappaFatta });

/* ==== La tua strategia, punto 2: la card in cima a Io e la schermata intera ====
   Le caselle scelte con «Cambia» si ricordano su questo telefono (growup-team.strategia.<id>, con try/catch); senza una
   scelta valgono quelle proposte dalla mappa. Il nuovo vede la card solo a partenza completata (e nella festa della
   partenza, «Ecco la tua strategia»); prima tutto resta com'è. Colori: pesca solo per l'azione principale, verde = fatto
   (sempre con ✓), ambra = attenzione (sempre con !). */
const chiaveStrategia = () => "growup-team.strategia." + st.profilo.id;
function sceltaLocale(){
  try{ const x = JSON.parse(leggiLocale(chiaveStrategia()) || "null"); return x && Array.isArray(x.caselle) ? x : null; }catch(e){ return null; }
}
/* 067: con la tabella delle caselle la scelta sta nel database; se non risponde (o non c'è), su questo telefono */
function sceltaStrategia(){ return Array.isArray(st.caselleDb) ? sceltaDaRighe(st.caselleDb) : sceltaLocale(); }
/* salva (null = torna alla proposta della mappa); true se è andata */
async function salvaSceltaStrategia(x){
  if(Array.isArray(st.caselleDb)){
    try{
      if(!x) await api.togliCaselleDa(0);
      else{ await api.salvaCaselle(righeDaScelta(x)); await api.togliCaselleDa(x.n); }
      st.caselleDb = await api.caselle() || [];
      return true;
    }catch(e){ toast("Non riesco a salvare le caselle: riprova tra poco"); return false; }
  }
  salvaLocale(chiaveStrategia(), x ? JSON.stringify(x) : null);
  return true;
}
const TIPI_CASELLA = { aiuta:"Persona che aiuti", profondita:"Nuovo in profondità", nuova_linea:"Nuova linea frontale" };
/* una casella salvata vale solo se la persona è ancora nella mia downline e la linea è ancora una mia linea frontale */
function casellaValida(c){
  if(!c || !TIPI_CASELLA[c.tipo]) return { tipo:null };
  if(c.tipo === "aiuta") return c.persona_id && c.persona_id !== st.profilo.id && lineaDiPersona(c.persona_id)
    ? { tipo:"aiuta", persona_id:c.persona_id, linea_id:lineaDiPersona(c.persona_id) } : { tipo:null };
  if(c.tipo === "profondita") return c.linea_id && figli(st.profilo.id).some(p => p.id === c.linea_id) ? { tipo:"profondita", linea_id:c.linea_id } : { tipo:null };
  return { tipo:"nuova_linea" };
}
/* la strategia con le caselle di adesso: { s, caselle, scelta, daScegliere } */
function strategiaAttuale(){
  const scelta = sceltaStrategia(), s = strategia(scelta && scelta.n);
  if(!s.pronta) return { s, caselle:[], scelta, daScegliere:false };
  const daScegliere = s.situazione === "C" && !scelta;
  const caselle = (scelta ? scelta.caselle.map(casellaValida) : s.proposte).slice(0, s.caselle);
  while(caselle.length < s.caselle) caselle.push(scelta || s.situazione === "C" ? { tipo:null } : proposteStrategia(s, s.caselle)[caselle.length] || { tipo:null });
  return { s, caselle, scelta, daScegliere };
}
/* il titolo: «Fai il tuo Path to Bronze» solo se è la mia prossima tappa vera (sotto Bronze Foundation, senza un mese al 9%
   con 3 linee, Path to Bronze non ancora fatto); poi secondo le caselle */
function titoloStrategia(caselle, s){
  if(s && s.tappa && s.tappa.chiave === "path_to_bronze") return "Fai il tuo Path to Bronze";
  const t = caselle.map(c => c.tipo).filter(Boolean);
  if(!t.length) return "La tua strategia";
  if(t.every(x => x === "nuova_linea")) return "Apri nuove linee frontali";
  if(t.every(x => x !== "nuova_linea")) return "Aiuta le tue persone a fare il Path to Bronze";
  return "La tua strategia · ibrida";
}
function testoMappaStrategia(m, datiAl){ return m ? testoMappa(m, datiAl ? { dati_al:datiAl } : null) : ""; }
function numeroLinea(s, id){ const l = (s.numerate || []).find(x => x.id === id); return l ? l.n : null; }
function nomeLinea(s, id){ const l = (s.numerate || []).find(x => x.id === id); return l ? l.nome : ""; }
/* i tre pallini delle sue linee nuove: pieno con ✓ = linea nuova da almeno 100 VP */
function pallini(ptb){
  const ok = Math.min(ptb.fatte, ptb.richieste);
  return `<span class="pallini" role="img" aria-label="Linee nuove da ${num(ptb.vpLinea)} VP: ${ok} su ${ptb.richieste}">${
    Array.from({ length:ptb.richieste }, (_, i) => `<i class="${i < ok ? "si" : ""}" aria-hidden="true">${i < ok ? "✓" : ""}</i>`).join("")}</span>`;
}
function vCasella(c, s, i, primaVuota){
  const lista = (motivo, prima) => `<button class="btn small${prima ? " primary" : ""}" data-act="strategia-lista" data-motivo="${esc(motivo)}">Lista ›</button>`;
  if(c.tipo === "aiuta"){
    const p = st.struttura.find(x => x.id === c.persona_id) || {}, n = numeroLinea(s, c.linea_id), ptb = pathToBronze(c.persona_id);
    const mappa = ptb && ptb.mese ? testoMappaStrategia(ptb.mese, ptb.datiAl) : testoMappa(meseDi(oggi()), null);
    /* toccando la casella si apre la scheda partner della persona (20 novembre 2026: prima il tocco passava alla card e
       riapriva la strategia) */
    const apri = !!p.id && p.id !== st.profilo.id ? ` data-act="strategia-scheda" data-id="${esc(p.id)}" role="button" tabindex="0" aria-label="Apri la scheda di ${esc(p.nome || "")}"` : "";
    /* il Path to Bronze non è il suo obiettivo (Bronze Foundation dichiarata o un mese al 9% con 3 linee): la prossima tappa vera */
    if(!ptbObiettivo(c.persona_id)){
      const v = versoTappa(c.persona_id);
      return `<li class="casella c-aiuta c-tappa${apri ? " c-apri" : ""}" data-i="${i}"${apri}>
      <span class="casella-tipo">${TIPI_CASELLA.aiuta}${n ? ` · linea ${n}` : ""}</span>
      <b class="casella-nome">${esc(p.nome || "")}</b>
      <span class="pill">${v.tappa ? `Prossima tappa · ${esc(v.tappa.nome)}` : "Da Argento in su"}</span>
      ${v.tappa && v.mappa ? `<span class="small">${esc(v.manca.length ? v.manca.join(" · ") : "tutti i numeri del mese ci sono")}</span>` : ""}
      <span class="small casella-mappa">${!v.mappa ? `<span class="segno-att" aria-hidden="true">!</span> ` : ""}VP: ${esc(v.mappa ? testoMappaStrategia(v.mese, v.datiAl) : testoMappa(meseDi(oggi()), null))}</span>
    </li>`;
    }
    return `<li class="casella c-aiuta${apri ? " c-apri" : ""}" data-i="${i}"${apri}>
      <span class="casella-tipo">${TIPI_CASELLA.aiuta}${n ? ` · linea ${n}` : ""}</span>
      <b class="casella-nome">${esc(p.nome || "")}</b>
      ${ptb && ptb.completo ? `<span class="pill v">✓ Path to Bronze fatto</span>`
        : `<span class="ptb-riga"><span class="ptb-vp"><b class="num">${ptb && ptb.personali != null ? num(ptb.personali) : "—"}</b><small> / ${num(ptb ? ptb.vpPersonali : 0)} VP personali</small>${ptb && ptb.personali != null && ptb.personali >= ptb.vpPersonali ? ` <span class="segno-ok" aria-label="fatto">✓</span>` : ""}</span>${ptb ? pallini(ptb) : ""}</span>`}
      ${ptb ? `<span class="small">Il suo Path to Bronze vale almeno ${num(ptb.valore)} VP nella tua linea${n ? ` ${n}` : ""}</span>` : ""}
      <span class="small casella-mappa">${ptb && ptb.personali == null ? `<span class="segno-att" aria-hidden="true">!</span> ` : ""}VP: ${esc(mappa)}</span>
    </li>`;
  }
  if(c.tipo === "profondita"){
    const n = numeroLinea(s, c.linea_id), nome = nomeLinea(s, c.linea_id);
    return `<li class="casella vuota c-profondita" data-i="${i}" data-act="casella-ferma"><span class="grow"><span class="casella-tipo">${TIPI_CASELLA.profondita}</span>
      <b class="casella-nome">da trovare</b><span class="small">per la linea ${n || ""}${nome ? ` (${esc(nome)})` : ""}</span></span>
      ${lista(n ? `per la linea ${n}` : "in profondità", primaVuota)}</li>`;
  }
  if(c.tipo === "nuova_linea") return `<li class="casella vuota c-nuova" data-i="${i}" data-act="casella-ferma"><span class="grow"><span class="casella-tipo">${TIPI_CASELLA.nuova_linea}</span>
      <b class="casella-nome">da trovare</b></span>${lista("per una nuova linea", primaVuota)}</li>`;
  return `<li class="casella vuota c-scegli" data-i="${i}" data-act="casella-ferma"><span class="grow"><span class="casella-tipo">Casella libera</span>
      <b class="casella-nome">da scegliere</b></span><button class="btn small" data-act="strategia-cambia">Scegli</button></li>`;
}
function vCaselle(caselle, s){
  const vuote = caselle.map((c, i) => c.tipo === "nuova_linea" || c.tipo === "profondita" ? i : -1).filter(i => i >= 0);
  return `<ul class="caselle">${caselle.map((c, i) => vCasella(c, s, i, i === vuote[0])).join("")}</ul>`;
}
/* la barra delle 4 tappe (fino ad Argento); ogni stato anche senza colore: ✓ fatta, ● in corso */
function vTappe4(s){
  if(!s.tappe4) return "";
  const qui = s.tappe4.findIndex(t => t.stato === "corso");
  return `<div class="tappe4" role="list" aria-label="Le tappe fino ad Argento">${s.tappe4.map(t =>
    `<span role="listitem" class="t4 ${t.stato}" aria-label="${esc(t.nome)}: ${t.stato === "fatta" ? "fatta" : t.stato === "corso" ? "in corso" : "da fare"}"><i aria-hidden="true"></i>
      <span aria-hidden="true">${t.stato === "fatta" ? "✓ " : t.stato === "corso" ? "● " : ""}${esc(t.breve)}</span></span>`).join("")}</div>
    ${s.tappa ? `<p class="small tappe4-ora">Ora: <b>${esc(s.tappa.nome)}</b>${qui >= 0 ? ` · tappa ${qui + 1} di 4` : ""}</p>` : ""}`;
}
/* Tutte le linee che seguo (scelta di Stefano, 20 novembre 2026): tutte le mie linee frontali e le persone in profondità
   che ho scelto nelle caselle («Persona che aiuti» fuori dalle frontali). Prima chi fattura (VP nella mappa più recente),
   dal più alto; poi «altre N senza fatturato», chiuse finché non si toccano. Toccando una persona si apre la sua scheda
   partner, con «Come aiutarlo a qualificare». { id, nome, n, vp, soglia, ok, profondita, apri } */
function lineeSeguite(s, caselle){
  const vpLinea = s.tappa ? Number(s.tappa.vp_linea) || soglia() : soglia();
  const apri = id => !!id && id !== st.profilo.id && st.struttura.some(p => p.id === id);
  const frontali = (s.numerate || []).map(l => { const x = s.linee.find(y => (y.id || y.nome) === (l.id || l.nome)), vp = x ? x.vp : 0;
    return { id:l.id, nome:l.nome, n:l.n, vp, soglia:x ? x.soglia : vpLinea, ok:vp >= (x ? x.soglia : vpLinea), profondita:false, apri:apri(l.id) }; });
  const prof = [];
  for(const c of caselle || []) if(c.tipo === "aiuta" && apri(c.persona_id) && !frontali.some(f => f.id === c.persona_id) && !prof.some(f => f.id === c.persona_id)){
    const r = mappaRecente(c.persona_id), p = st.struttura.find(x => x.id === c.persona_id);
    prof.push({ id:p.id, nome:p.nome, n:numeroLinea(s, lineaDiPersona(p.id)), vp:r ? r.gruppo : 0, profondita:true, apri:true });
  }
  const tutte = frontali.concat(prof);
  return { fatturano:tutte.filter(x => x.vp > 0).sort((a, b) => b.vp - a.vp), senza:tutte.filter(x => !(x.vp > 0)) };
}
/* Scheda Oggi semplice, punto 4 (5 dicembre 2026, scelta di Stefano): la vista da leader. Per chi ha dichiarato il 21% o
   più (Argento e oltre: conta la qualifica dichiarata, non la mappa) le linee frontali non si misurano sulla soglia del Path
   to Bronze («/ 100 VP») ma sui 10.000 VP della linea qualificata: i VP veri della linea (vpLineaVeri, con le qualificate
   dentro), la percentuale della persona frontale in quella mappa e i suoi mesi al 21% nel Performance Year (settembre–agosto,
   da st.mesiNove). Solo dati della mappa, niente euro. */
function vistaLeader(){ return (percentualeDichiarata(st.profilo) || 0) >= 21; }
function lineaLeader(x, m){
  const p = x.id ? st.struttura.find(y => y.id === x.id) : null;
  const vp = p && p.codice_amway && m ? vpLineaVeri(p.codice_amway, Number(x.vp) || 0, m) : Number(x.vp) || 0;
  const r = x.id && m ? rigaDi(m === meseDi(oggi()) ? st.riep : m === mesePrecedente() ? st.riepPrec : [], x.id) : null;
  const pct = r && r.percentuale != null && r.percentuale !== "" ? Number(r.percentuale) : null;
  const py = new Set(annoPY());
  const mesi21 = x.id ? new Set(((st.mesiNove && st.mesiNove.get(x.id)) || []).filter(y => py.has(meseDi(y.mese)) && Number(y.percentuale) >= 21)
    .map(y => meseDi(y.mese))).size : 0;
  return Object.assign({}, x, { vp, soglia:VP_LINEA_QUALIFICATA, ok:vp >= VP_LINEA_QUALIFICATA, pct, mesi21 });
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { vistaLeader, lineaLeader });
function vLineeStrategia(s, caselle){
  let { fatturano, senza } = lineeSeguite(s, caselle);
  if(!fatturano.length && !senza.length) return "";
  const leader = vistaLeader(), m = s.recente && s.recente.mese;
  if(leader){ const tutte = fatturano.concat(senza).map(x => x.profondita ? x : lineaLeader(x, m));
    fatturano = tutte.filter(x => x.vp > 0).sort((a, b) => b.vp - a.vp); senza = tutte.filter(x => !(x.vp > 0)); }
  const verso = s.tappa ? `verso ${esc(s.tappa.nome)}` : "linee attive", aperte = !!st.lineeSenzaAperte;
  const sottoLeader = x => leader && !x.profondita ? `<span class="linea-pct">${x.pct != null ? `${num(x.pct)}%` : "—"} · ${x.mesi21 === 1 ? "1 mese" : `${num(x.mesi21)} mesi`} al 21% nel Performance Year</span>` : "";
  const riga = x => { const testo = `<span class="linea-nome">${x.profondita ? "" : x.n ? `Linea ${x.n} · ` : ""}${esc(x.nome)}${x.profondita
      ? `<span class="linea-dove"> · in profondità${x.n ? `, linea ${x.n}` : ""}</span>` : ""}</span>
      <span class="linea-vp">${x.profondita ? `<b class="num">${num(x.vp)}</b> VP` : `<b class="num">${num(leader ? Math.round(x.vp) : x.vp)}</b> / ${num(x.soglia)} VP${x.ok ? ` <span class="segno-ok" aria-label="fatto">✓</span>` : ""}`}</span>` + sottoLeader(x);
    return `<li class="${x.ok ? "ok" : ""}">${x.apri ? `<button class="linea-apri" data-act="strategia-scheda" data-id="${esc(x.id)}" aria-label="Apri la scheda di ${esc(x.nome)}">${testo}<span class="fr" aria-hidden="true">›</span></button>` : testo}</li>`; };
  return `<div class="linee-strategia">
    <p class="small linee-testa"><b>Le tue linee</b> · ${verso}</p>
    ${fatturano.length ? `<ul>${fatturano.map(riga).join("")}</ul>` : ""}
    ${senza.length ? `<button class="riga-apri linee-senza" data-act="linee-senza" aria-expanded="${aperte}"><span class="grow">altre ${num(senza.length)} senza fatturato</span>
      <span class="fr" aria-hidden="true">${aperte ? "▴" : "▾"}</span></button>
    ${aperte ? `<ul class="linee-senza-l">${senza.map(riga).join("")}</ul>` : ""}` : ""}
    <p class="small linee-mappa">VP: ${esc(testoMappaStrategia(s.recente && s.recente.mese, s.recente && s.recente.datiAl))}</p>
  </div>`;
}
/* «La tua struttura reale»: il foglio «Scegli le linee» e i suoi interruttori (si salva subito, 078) */
Object.assign(AZIONI, {
  "scegli-linee"(){ st.errore = ""; st.sheet = "scegli-linee"; render(); },
  async "linea-schema"(el){
    const id = el.dataset.id; if(!id) return;
    const nasc = st.lineeNascoste || (st.lineeNascoste = new Set()), mostra = nasc.has(id);
    if(mostra) nasc.delete(id); else nasc.add(id);
    render();
    try{ await (mostra ? api.mostraLinea(id) : api.nascondiLinea(id)); }
    catch(e){ if(mostra) nasc.add(id); else nasc.delete(id); render(); toast("Non riesco a salvare: riprova tra poco"); return; }
    await caricaLineeNascoste(); render();
  }
});
Object.assign(AZIONI, {
  "linee-senza"(){ st.lineeSenzaAperte = !st.lineeSenzaAperte; render(); },
  /* le caselle da trovare o da scegliere (Nuovo in profondità, Nuova linea frontale, Casella libera): toccandole non si
     apre niente, funziona solo il loro pulsante (Lista › o Scegli). Scelta di Stefano, 20 novembre 2026: prima il tocco
     passava alla card e apriva la strategia a schermo intero. */
  "casella-ferma"(){},
  /* dalla card: la scheda partner della persona */
  "strategia-scheda"(el){ st.sheet = null; st.strategiaModifica = false; AZIONI["apri-scheda"](el); }
});
/* ==== «Come aiutarlo a qualificare» nella scheda partner (scelta di Stefano, 20 novembre 2026) ====
   La strategia calcolata per quella persona con la stessa funzione (strategia(null, pid)), solo dai dati della mappa: la
   sua situazione (linee attive nel mese chiuso), la sua prossima tappa vera (prossimaTappaDi: mai il Path to Bronze per chi
   è già oltre), cosa manca con i numeri («linea 2: 150 su 200 VP», «manca la terza linea») e la strada consigliata con la
   stessa logica delle caselle. Le caselle salvate da quella persona non si leggono mai. Niente euro, niente proiezioni. */
const ORDINALI = ["prima", "seconda", "terza", "quarta", "quinta"];
function mancaQualifica(s){
  const t = s.tappa, n = mappaRecente(s.pid);
  if(!t || !n) return [];
  const out = [], ok = (v, min) => v >= min;
  if(Number(t.vp_personali) > 0) out.push({ ok:ok(n.personali, t.vp_personali), txt:`VP personali: ${num(n.personali)} su ${num(t.vp_personali)}` });
  if(Number(t.vp_gruppo) > 0) out.push({ ok:ok(n.gruppo, t.vp_gruppo), txt:`VP di gruppo: ${num(n.gruppo)} su ${num(t.vp_gruppo)}` });
  if(Number(t.linee) > 0){
    const min = Number(t.vp_linea) || soglia(), nuove = t.linee_nuove_dal ? " nuova" : "";
    const lt = lineeTappa(t, n.linee).slice().sort((a, b) => b.vp - a.vp).slice(0, t.linee);
    lt.forEach(l => { const k = numeroLinea(s, l.id); out.push({ ok:ok(l.vp, min), txt:`linea${nuove}${k ? " " + k : ""} (${l.nome}): ${num(l.vp)} su ${num(min)} VP` }); });
    const mancano = t.linee - lt.length;
    if(mancano === 1) out.push({ ok:false, txt:`manca la ${ORDINALI[lt.length] || (lt.length + 1) + "ª"} linea${nuove}` });
    else if(mancano > 1) out.push({ ok:false, txt:`mancano ${mancano} linee${nuove ? " nuove" : ""}` });
  }
  return out;
}
/* la strada consigliata, con la stessa logica delle caselle: A nuove linee; B prima le nuove linee che mancano, poi per ogni
   linea attiva aiutare chi la apre (se costruisce) o sponsorizzare in profondità; C il modo che si adatta ai suoi numeri */
function stradaQualifica(s, nome){
  const caselle = s.situazione === "C" ? proposteModo(s, s.modoAdatto) : s.proposte, out = [];
  const nuove = caselle.filter(c => c.tipo === "nuova_linea").length;
  if(nuove) out.push(nuove === 1 ? `Aprire con ${nome} una linea nuova frontale` : `Aprire con ${nome} ${num(nuove)} linee nuove frontali`);
  for(const c of caselle){
    const k = numeroLinea(s, c.linea_id), chi = c.linea_id ? nomeLinea(s, c.linea_id) : "";
    if(c.tipo === "aiuta") out.push(`Aiutare ${(st.struttura.find(p => p.id === c.persona_id) || {}).nome || chi} dentro la sua linea${k ? " " + k : ""}`);
    if(c.tipo === "profondita") out.push(`Sponsorizzare in profondità nella sua linea${k ? " " + k : ""}${chi ? ` (${chi})` : ""}`);
  }
  return out;
}
function vAiutaQualificare(p){
  if(!p || p.id === st.profilo.id) return "";
  let s;
  try{ s = strategia(null, p.id); }catch(e){ return ""; }
  const nome = nomeSaluto(p.nome);
  const testa = `<span class="eyebrow">Come aiutarlo a qualificare</span>`;
  if(!s.pronta) return `<div class="card aiuta-qualificare">${testa}
    <p class="small" style="margin:6px 0 0">Compare quando arriva la sua mappa: ${esc(testoMappa(mesePrecedente(), null))}.</p></div>`;
  const situazione = s.attive ? `${plur(s.attive, "linea attiva", "linee attive")} (almeno ${num(soglia())} VP)` : "nessuna linea attiva";
  const manca = mancaQualifica(s), strada = stradaQualifica(s, nome);
  return `<div class="card aiuta-qualificare">${testa}
    <p class="small" style="margin:4px 0 0">Dalla mappa: la situazione di ${esc(nome)}, la prossima tappa e la strada con la logica della strategia.</p>
    <dl class="aq">
      <dt>La sua situazione</dt><dd>${esc(situazione)}${s.chiuso.mese ? ` · ${esc(nomeMese(s.chiuso.mese))}` : ""}</dd>
      <dt>Prossima tappa</dt><dd><b>${s.tappa ? esc(s.tappa.nome) : "Da Argento in su"}</b></dd>
    </dl>
    ${s.tappa ? manca.length ? `<p class="small aq-t"><b>Cosa manca</b></p>
      <ul class="aq-l">${manca.map(x => `<li class="${x.ok ? "ok" : ""}"><span class="segno" aria-hidden="true">${x.ok ? "✓" : "○"}</span><span>${esc(x.txt)}</span></li>`).join("")}</ul>`
      : `<p class="small aq-t">${esc(testoMappa(meseDi(oggi()), null))}</p>` : ""}
    ${strada.length ? `<p class="small aq-t"><b>La strada consigliata</b></p>
      <ul class="aq-l strada">${strada.map(x => `<li><span class="segno" aria-hidden="true">›</span><span>${esc(x)}</span></li>`).join("")}</ul>`
      : ""}
    <p class="small linee-mappa" style="margin:8px 0 0">VP: ${esc(testoMappaStrategia(s.recente && s.recente.mese, s.recente && s.recente.datiAl) || testoMappa(meseDi(oggi()), null))}</p>
  </div>`;
}
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { lineeSeguite, mancaQualifica, stradaQualifica });
/* Situazione C: «Come vuoi lavorare?», quattro scelte con lo stesso peso; «Adatta ai tuoi numeri» su una, mai preselezionata */
const MODI_STRATEGIA = [["nuove_linee", n => `Apri ${n} nuove linee frontali`], ["aiuta", () => "Aiuta le persone che hai"],
  ["profondita", () => "Sponsorizza in profondità"], ["personalizza", () => "Personalizza"]];
function vModi(s, act){
  return `<div class="modi" role="group" aria-label="Come vuoi lavorare?">${MODI_STRATEGIA.map(([k, t]) =>
    `<button class="btn modo" data-act="${act}" data-modo="${k}"><span class="grow">${esc(t(s.caselle))}${k === "personalizza" ? `<span class="small"> · ogni casella a mano</span>` : ""}${
      s.modoAdatto === k ? `<br><span class="small adatta">Adatta ai tuoi numeri</span>` : ""}</span></button>`).join("")}</div>`;
}
/* in Io solo a partenza completata (nella festa della partenza la strategia sta nella festa) */
function vStrategia(){
  if(!st.profilo || percorsoAttivo() || st.vista !== "obiettivo") return "";
  let x;
  try{ x = strategiaAttuale(); }catch(e){ return ""; }
  const { s, caselle } = x;
  if(!s.pronta) return `<div class="card strategia senza-mappa" id="strategia"><span class="eyebrow">La tua strategia</span>
    <p class="strategia-vuota">La tua strategia compare quando arriva la mappa.</p>
    <p class="small" style="margin:0">${esc(testoMappa(mesePrecedente(), null))}</p></div>`;
  if(x.daScegliere) return `<div class="card strategia scegli" id="strategia">
    <span class="eyebrow">La tua strategia</span>
    <h2 class="strategia-titolo">Come vuoi lavorare?</h2>
    <p class="small" style="margin:0">${num(s.attive)} linee frontali attive · ${esc(testoMappaStrategia(s.chiuso.mese, s.chiuso.datiAl))}</p>
    ${vModi(s, "strategia-modo")}
    ${vLineeStrategia(s, [])}
  </div>`;
  /* tutte le caselle stanno nella card (9 dicembre 2026, scelta di Stefano: «Vedi tutto ›» e la schermata intera, che
     mostrava le stesse cose, non ci sono più). Toccando la card non si apre niente; le righe delle persone aprono la loro
     scheda, le caselle da trovare solo il loro pulsante; «Cambia» apre il foglio per cambiare le caselle */
  return `<div class="card strategia" id="strategia">
    <div class="spread"><span class="eyebrow">La tua strategia</span><span class="small">${num(caselle.length)} caselle</span></div>
    ${vDopoPtb(caselle)}
    <h2 class="strategia-titolo">${esc(titoloStrategia(caselle, s))}</h2>
    ${vTappe4(s)}
    ${vCaselle(caselle, s)}
    ${vInvitatoDaAiutare(caselle)}
    ${vLineeStrategia(s, caselle)}
    <div class="strategia-piede"><button class="btn small" data-act="strategia-cambia">Cambia</button></div>
  </div>`;
}
/* nella festa della partenza: «Ecco la tua strategia» */
function vStrategiaFesta(){
  let x;
  try{ x = strategiaAttuale(); }catch(e){ return ""; }
  if(!x.s.pronta) return "";
  return `<div class="strategia-festa"><span class="eyebrow">Ecco la tua strategia</span>
    <h2 class="strategia-titolo">${esc(titoloStrategia(x.caselle, x.s))}</h2>
    <ul class="festa-caselle">${x.caselle.slice(0, 3).map(c => `<li><span class="casella-tipo">${esc(TIPI_CASELLA[c.tipo] || "Casella libera")}</span>
      <b>${c.tipo === "aiuta" ? esc((st.struttura.find(p => p.id === c.persona_id) || {}).nome || "") : "da trovare"}</b></li>`).join("")}</ul></div>`;
}
/* il foglio della strategia serve solo a «Cambia» (a tutta altezza: Indietro lo chiude). La schermata intera con le caselle
   non c'è più (9 dicembre 2026): mostrava le stesse cose della card, che ora ha tutte le caselle. */
function vSheetStrategia(sh){
  if(sh !== "strategia") return "";
  const x = strategiaAttuale();
  if(!x.s.pronta || !st.strategiaModifica) return "";
  return vStrategiaModifica(x);
}
/* «Cambia»: ogni casella si sceglie da un elenco; da Argento in su anche quante caselle (da 3 a 20) */
/* «Cambia», una casella alla volta in due scelte (Stefano, 19 novembre 2026): prima la LINEA (nuova linea frontale o una mia
   linea), poi CHI AIUTI, solo tra le persone di quella linea (chi la apre, poi gli altri dal più vicino al più profondo,
   con il motivo dei suggerimenti), oppure «Nuovo in profondità · da trovare» in quella linea. */
function lineaCasella(c){
  if(!c || !c.tipo) return "";
  if(c.tipo === "nuova_linea") return "nuova";
  return (c.tipo === "profondita" ? c.linea_id : lineaDiPersona(c.persona_id)) || "";
}
function casellaDaScelta(linea, chi){
  if(!linea) return { tipo:null };
  if(linea === "nuova") return { tipo:"nuova_linea" };
  if(!chi || chi === "prof") return casellaValida({ tipo:"profondita", linea_id:linea });
  const c = casellaValida({ tipo:"aiuta", persona_id:chi });
  return c.tipo === "aiuta" && c.linea_id === linea ? c : casellaValida({ tipo:"profondita", linea_id:linea });
}
/* scelta una linea, la casella parte dal metodo CL21: chi la apre se costruisce, altrimenti un nuovo in profondità */
function casellaPerLinea(linea){
  if(!linea || linea === "nuova") return casellaDaScelta(linea);
  return costruisce(linea) ? casellaDaScelta(linea, linea) : casellaDaScelta(linea, "prof");
}
/* le persone di una linea: chi la apre (sempre per primo), poi gli altri dal più vicino al più profondo; i suggeriti con il motivo */
function personeDellaLinea(lineaId){
  const apre = st.struttura.find(p => p.id === lineaId);
  if(!apre) return [];
  let motivi = new Map();
  try{ motivi = new Map(suggerimentiAiuta([]).map(x => [x.p.id, x.perche])); }catch(e){}
  const sotto = alberoSotto(lineaId, 1).filter(y => !st.nascosti.has(y.p.id))
    .sort((a, b) => a.livello - b.livello || a.p.nome.localeCompare(b.p.nome, "it"));
  return [{ p:apre, livello:0, apre:true }].concat(sotto).map(y => Object.assign({ perche:motivi.get(y.p.id) || "" }, y));
}
function caselleDalForm(f){
  return [...f.querySelectorAll("fieldset.casella-scelta")].map(fs => {
    const l = fs.querySelector("select.sel-linea"), c = fs.querySelector("select.sel-chi");
    return casellaDaScelta(l ? l.value : "", c && c.dataset.linea === (l && l.value) ? c.value : "prof");
  });
}
function vStrategiaModifica(x){
  const { s } = x, b = st.strategiaBozza || { n:x.caselle.length, caselle:x.caselle };
  const io = st.profilo.id, linee = (s.numerate || []).filter(l => l.id && figli(io).some(p => p.id === l.id));
  const sel = (a, b) => a === b ? " selected" : "";
  const sceltaLinea = v => `<option value=""${sel(v, "")}>Da scegliere</option>
    <option value="nuova"${sel(v, "nuova")}>Nuova linea frontale · da trovare</option>
    ${linee.map(l => `<option value="${esc(l.id)}"${sel(v, l.id)}>Linea ${l.n} · ${esc(l.nome)}</option>`).join("")}`;
  const sceltaChi = (linea, v) => `${personeDellaLinea(linea).map(y => `<option value="${esc(y.p.id)}"${sel(v, y.p.id)}>${esc(y.p.nome)}${y.perche ? ` · ${esc(y.perche)}` : ""}</option>`).join("")}
    <option value="prof"${sel(v, "prof")}>Nuovo in profondità · da trovare</option>`;
  const caselle = b.caselle.slice(0, b.n);
  while(caselle.length < b.n) caselle.push({ tipo:null });
  return `<div class="strategia-intera">
    <h2>Cambia le tue caselle</h2>
    <p class="small">Scegli tu, oppure parti da un modo e poi ritocca.</p>
    ${vModi(s, "strategia-bozza-modo")}
    <form data-form="strategia" novalidate>
      ${s.argento ? `<div class="spread quante-caselle"><span>Quante caselle</span><span class="row" style="gap:6px;align-items:center">
        <button type="button" class="btn small" data-act="strategia-meno" aria-label="Una casella in meno"${b.n <= CASELLE_MIN ? " disabled" : ""}>−</button>
        <b class="num" aria-live="polite">${num(b.n)}</b>
        <button type="button" class="btn small" data-act="strategia-piu" aria-label="Una casella in più"${b.n >= s.caselleMax ? " disabled" : ""}>+</button></span></div>` : ""}
      ${caselle.map((c, i) => { const linea = lineaCasella(c), chi = c.tipo === "aiuta" ? c.persona_id : "prof";
        return `<fieldset class="casella-scelta" data-i="${i}"><legend>Casella ${i + 1}</legend>
        <label class="field"><span>Linea</span><select class="sel-linea" name="linea-${i}">${sceltaLinea(linea)}</select></label>
        ${linea && linea !== "nuova" ? `<label class="field"><span>Chi aiuti nella linea</span><select class="sel-chi" name="chi-${i}" data-linea="${esc(linea)}">${sceltaChi(linea, chi)}</select></label>` : ""}
        </fieldset>`; }).join("")}
      ${x.scelta ? `<button type="button" class="btn link small" data-act="strategia-proposta">Torna alla proposta della mappa</button>` : ""}
      <div class="row" style="margin-top:16px"><button type="button" class="btn ghost grow" data-act="strategia-annulla">Annulla</button>
        <button class="btn primary grow">Salva</button></div>
    </form>
  </div>`;
}
/* legge le scelte nella bozza e le prende come punto di partenza: il foglio ridisegnato non rimette valori vecchi */
function leggiBozzaStrategia(){
  const f = document.querySelector("form[data-form=strategia]");
  if(!f || !st.strategiaBozza) return;
  st.strategiaBozza.caselle = caselleDalForm(f);
  f.querySelectorAll("select").forEach(sel => [...sel.options].forEach(o => { o.defaultSelected = o.selected; }));
}
/* cambiata la linea di una casella: «Chi aiuti» si rifà con le persone di quella linea */
document.addEventListener("change", e => {
  const el = e.target;
  if(!el.matches || !el.matches("form[data-form=strategia] select.sel-linea") || !st.strategiaBozza) return;
  const i = Number(el.closest("fieldset").dataset.i);
  leggiBozzaStrategia();
  st.strategiaBozza.caselle[i] = casellaPerLinea(el.value);
  render();
  const nuovo = document.querySelector(`form[data-form=strategia] fieldset[data-i="${i}"] select.${el.value && el.value !== "nuova" ? "sel-chi" : "sel-linea"}`);
  if(nuovo) nuovo.focus({ preventScroll:true });
});
Object.assign(AZIONI, {
  /* la strategia sta nella scheda Obiettivo (5 dicembre 2026): da qualsiasi posto la si apra si va lì, alla card (dal 9
     dicembre 2026 non c'è più la schermata intera) */
  "strategia-apri"(){ if(st.vista !== "obiettivo"){ st.vista = "obiettivo"; st.sotto = null; st.target = null; }
    st.strategiaModifica = false; st.strategiaBozza = null; if(st.sheet === "strategia") st.sheet = null; render();
    const c = document.getElementById("strategia"); if(c) c.scrollIntoView({ block:"start" }); },
  "strategia-cambia"(){ const x = strategiaAttuale();
    st.strategiaBozza = { n:x.caselle.length || x.s.caselle, caselle:x.caselle.slice() }; st.strategiaModifica = true; st.sheet = "strategia"; render(); },
  "strategia-annulla"(){ st.strategiaModifica = false; st.strategiaBozza = null; st.sheet = null; render(); },
  async "strategia-modo"(el){ const x = strategiaAttuale(), m = el.dataset.modo;
    if(m === "personalizza"){ st.strategiaBozza = { n:x.s.caselle, caselle:proposteModo(x.s, m) }; st.strategiaModifica = true; st.sheet = "strategia"; render(); return; }
    if(await salvaSceltaStrategia({ n:x.s.caselle, modo:m, caselle:proposteModo(x.s, m) })){ render(); toast("Strategia scelta: la cambi quando vuoi con «Cambia»"); } },
  "strategia-bozza-modo"(el){ const x = strategiaAttuale(), b = st.strategiaBozza; leggiBozzaStrategia();
    b.caselle = proposteModo(x.s, el.dataset.modo, b.n); b.modo = el.dataset.modo; render(); },
  "strategia-meno"(){ leggiBozzaStrategia(); const b = st.strategiaBozza; b.n = Math.max(CASELLE_MIN, b.n - 1); render(); },
  "strategia-piu"(){ leggiBozzaStrategia(); const b = st.strategiaBozza, s = strategiaAttuale().s; b.n = Math.min(s.caselleMax, b.n + 1); render(); },
  async "strategia-proposta"(){ if(!(await salvaSceltaStrategia(null))) return; st.strategiaModifica = false; st.strategiaBozza = null; st.sheet = null; render(); toast("Di nuovo le caselle proposte dalla mappa"); },
  "strategia-lista"(el){ st.motivoLista = el.dataset.motivo || null; if(st.sheet) chiudiSheet();
    st.vista = "persone"; st.sezPersone = "lista"; st.personaId = null; st.invitoId = null; render(); window.scrollTo(0, 0); }
});
Object.assign(MODULI, {
  async strategia(f){
    const b = st.strategiaBozza || { n:CASELLE_MIN };
    const caselle = caselleDalForm(f);
    if(!(await salvaSceltaStrategia({ n:b.n, modo:b.modo || null, caselle }))) return;
    st.strategiaModifica = false; st.strategiaBozza = null; st.sheet = null; render(); toast("Caselle salvate");
  }
});
/* la card si apre anche dalla tastiera (Invio o spazio), come un pulsante */
document.addEventListener("keydown", e => {
  if((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("li.casella[data-act=strategia-scheda]")){ e.preventDefault(); e.target.click(); }
});
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { strategiaAttuale, titoloStrategia, personeDellaLinea });

/* ==== La tua strategia, punto 3: le caselle nel database (067), i suggerimenti, gli invitati che arrivano ====
   Le righe della tabella: { posizione, tipo: aiuta | profondita | nuova_linea | libera, persona_id, linea_id, creato_il }.
   La persona scelta non riceve avvisi. Se la tabella non risponde l'app usa il telefono, come prima. */
function sceltaDaRighe(righe){
  if(!righe || !righe.length) return null;
  const n = Math.max(...righe.map(r => Number(r.posizione) || 0));
  const caselle = Array.from({ length:n }, (_, i) => { const r = righe.find(x => Number(x.posizione) === i + 1);
    return !r || r.tipo === "libera" ? { tipo:null, dal:r ? r.creato_il : null }
      : { tipo:r.tipo, persona_id:r.persona_id || undefined, linea_id:r.linea_id || undefined, dal:r.creato_il }; });
  return { n, caselle };
}
function righeDaScelta(x){
  return Array.from({ length:x.n }, (_, i) => { const c = x.caselle[i] || { tipo:null };
    return { posizione:i + 1, tipo:c.tipo || "libera", persona_id:c.tipo === "aiuta" ? c.persona_id : null, linea_id:c.tipo === "profondita" ? c.linea_id : null }; });
}
async function caricaCaselle(){
  try{ st.caselleDb = await api.caselle() || []; }catch(e){ st.caselleDb = null; }
  /* la scelta fatta prima sul telefono passa nel database una volta sola */
  const loc = sceltaLocale();
  if(Array.isArray(st.caselleDb) && !st.caselleDb.length && loc && await salvaSceltaStrategia(loc)) salvaLocale(chiaveStrategia(), null);
  try{ await caselleDaInviti(); }catch(e){}
}
/* chi ho invitato io ed è già nella mappa (nella mia struttura, sotto di me) */
function invitatiInMappa(){
  const io = st.profilo.id;
  return (st.partenze || []).filter(x => x.invitato_da_me !== false && x.id !== io && st.struttura.some(p => p.id === x.id) && lineaDiPersona(x.id))
    .sort((a, b) => String(a.ingresso || "").localeCompare(String(b.ingresso || "")));
}
/* Una casella «da trovare»: quando la persona invitata da allora compare nella mappa, diventa «Persona che aiuti».
   «Nuova linea frontale» ↔ un invitato in prima linea; «Nuovo in profondità» per la linea N ↔ un invitato più in basso in
   quella linea. Una persona per casella. Le caselle proposte dalla mappa (non ancora scelte) contano dal mese scorso. */
async function caselleDaInviti(){
  const io = st.profilo.id, x = strategiaAttuale();
  if(!x.s.pronta || x.daScegliere) return false;
  const salvata = sceltaStrategia();
  const caselle = salvata ? salvata.caselle.slice(0, x.s.caselle) : x.caselle.map(c => Object.assign({ dal:mesePrecedente() + "-01" }, c));
  const usati = new Set(caselle.filter(c => c.tipo === "aiuta").map(c => c.persona_id)), invitati = invitatiInMappa();
  const frontale = id => figli(io).some(p => p.id === id);
  let cambiate = 0;
  const nuove = caselle.map(c => {
    if(c.tipo !== "nuova_linea" && c.tipo !== "profondita") return c;
    const dal = String(c.dal || "").slice(0, 10);
    const y = invitati.find(p => !usati.has(p.id) && (!dal || String(p.ingresso || "").slice(0, 10) >= dal)
      && (c.tipo === "nuova_linea" ? frontale(p.id) : !frontale(p.id) && lineaDiPersona(p.id) === c.linea_id));
    if(!y) return c;
    usati.add(y.id); cambiate++;
    return { tipo:"aiuta", persona_id:y.id, linea_id:lineaDiPersona(y.id) };
  });
  if(!cambiate) return false;
  return salvaSceltaStrategia({ n:x.s.caselle, caselle:nuove });
}
/* I suggerimenti per «Persona che aiuti»: chi ha fatturato o ha iscritti nuovi negli ultimi mesi (mappe di questo mese e
   del mese scorso, date di ingresso degli ultimi 2 mesi) e chi ho invitato io. Non chi è già in una casella. */
function suggerimentiAiuta(caselle){
  const io = st.profilo.id, gia = new Set((caselle || []).filter(c => c.tipo === "aiuta").map(c => c.persona_id));
  const dal = spostaMese(meseDi(oggi()), -2) + "-01", invitati = new Set(invitatiInMappa().map(x => x.id));
  const fatt = id => [st.riep, st.riepPrec].some(l => Number((rigaDi(l || [], id) || {}).vp_personali) > 0);
  const iscritti = id => figli(id).some(f => (dataIngressoDi(f.id) || "") >= dal);
  return alberoSotto(io, 0).map(y => y.p).filter(p => !gia.has(p.id) && !st.nascosti.has(p.id))
    .map(p => ({ p, perche:invitati.has(p.id) ? "invitato da te" : iscritti(p.id) ? "nuovi iscritti" : fatt(p.id) ? "ha fatturato" : "" }))
    .filter(x => x.perche);
}
/* «Hai invitato Luca: vuoi aiutare Luca a fare il Path to Bronze?» (forma neutra: l'app non sa se è un uomo o una donna).
   Una persona alla volta, la più recente; «Non ora» la toglie su questo telefono. */
const chiaveInvitatiNo = () => "growup-team.strategia-invitati-no." + st.profilo.id;
function invitatiNo(){ try{ return new Set(JSON.parse(leggiLocale(chiaveInvitatiNo()) || "[]")); }catch(e){ return new Set(); } }
function invitatoDaAiutare(caselle){
  const gia = new Set((caselle || []).filter(c => c.tipo === "aiuta").map(c => c.persona_id)), no = invitatiNo();
  return invitatiInMappa().filter(x => !gia.has(x.id) && !no.has(x.id)).pop() || null;
}
function vInvitatoDaAiutare(caselle){
  const y = invitatoDaAiutare(caselle);
  if(!y) return "";
  const nome = esc(nomeSaluto(y.nome));
  return `<div class="invitato-aiuta" data-id="${esc(y.id)}"><p class="small" style="margin:0">Hai invitato <b>${nome}</b>: vuoi aiutare ${nome} a fare il Path to Bronze?</p>
    <div class="row"><button class="btn small" data-act="strategia-invitato-si" data-id="${esc(y.id)}">Sì, in una casella</button>
      <button class="btn small" data-act="strategia-invitato-no" data-id="${esc(y.id)}">Non ora</button></div></div>`;
}
Object.assign(AZIONI, {
  /* apre «Cambia» con la persona nella prima casella libera (o da trovare, o l'ultima) */
  "strategia-invitato-si"(el){ const x = strategiaAttuale(), c = x.caselle.slice();
    let i = c.findIndex(y => !y.tipo); if(i < 0) i = c.findIndex(y => y.tipo === "nuova_linea" || y.tipo === "profondita"); if(i < 0) i = c.length - 1;
    c[i] = { tipo:"aiuta", persona_id:el.dataset.id, linea_id:lineaDiPersona(el.dataset.id) };
    st.strategiaBozza = { n:c.length, caselle:c }; st.strategiaModifica = true; st.sheet = "strategia"; render(); },
  "strategia-invitato-no"(el){ const no = invitatiNo(); no.add(el.dataset.id); salvaLocale(chiaveInvitatiNo(), JSON.stringify([...no])); render(); }
});
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { suggerimentiAiuta, caselleDaInviti, sceltaStrategia });

/* solo nei test (window.GROWUP_TEST, come GROWUP_API): il calcolo di «Da seguire oggi» e lo stato, per controllarlo criterio
   per criterio. Nell'app vera window.GROWUP_TEST non c'è e non si espone niente. */
if(window.GROWUP_TEST) Object.assign(window.GROWUP_TEST, { st, oggi, piuGiorni, daSeguireOggi, segnaFattoDaSeguire, nascostoDaFatto, testoFatto, caricaOggiFatti });

avvio();
})();
