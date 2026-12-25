// API finta in memoria, al posto di Supabase: la usano i test (test/e2e) e la versione di prova (prova/).
// window.__DB sono i dati: nei test li prepara il test, nella prova li inventa dati-prova.js. Niente va mai al database.
(function(){
  const db = window.__DB;
  /* nella versione di prova le chiavi sul telefono hanno «prova.» davanti: l'app vera (stesso sito) non si tocca */
  const K_SESSIONE = (window.GROWUP_PROVA ? "prova." : "") + "mock.session";
  let session = null;
  try{ session = JSON.parse(localStorage.getItem(K_SESSIONE)); }catch(e){}
  const uid = () => "id" + Math.random().toString(36).slice(2, 10);
  const codiceInvito = () => Array.from({length:6}, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random()*32)]).join("");
  const hex = () => Array.from({length:32}, () => "0123456789abcdef"[Math.floor(Math.random()*16)]).join("");
  /* come my_partner_id(): un profilo bloccato non risponde */
  const mio = () => { const a = session && db.accessi.find(x => x.user_id === session.user.id); const p = a && db.partners.find(p => p.id === a.partner_id);
    return p && !p.bloccato_il ? p : null; };
  const pub = p => { if(!p) return null; const c = Object.assign({}, p); delete c.chiave; return c; };
  const salva = () => { window.__DBOUT = db; };
  /* 085: l'elenco fisso dei motivi di oggi_fatti (lo stesso controllo del database) */
  const MOTIVI_FATTO = /^(obiettivo|incontro|incontro-oggi|pn-incontro|pn-incontro-oggi|ordine|ordine-non-fatto|ordine-sotto|primo-ordine|primo-ordine-sotto|fermo|partenza|aiuta|traguardo-[0-9]{1,2}-[0-9]{4}-[0-9]{2}|percentuale-[0-9]{1,2}-[0-9]{4}-[0-9]{2}|linea-[0-9]{4}-[0-9]{2})$/;
  /* come nel database (033): vedo me e, nella mia downline, chi è nella mappa: le persone senza app (di chiunque le abbia
     importate) e chi usa l'app confermato da un report. Chi è "in attesa" (confermato_il === null) resta solo suo. */
  const sotto = id => db.partners.filter(p => p.sponsor_id === id).flatMap(p => [p].concat(sotto(p.id)));
  /* 050: chi è fuori dalla mappa non lo vede più nessuno */
  const vedo = (io, p) => p.id === io.id || (sotto(io.id).some(x => x.id === p.id) && !p.fuori_report_dal
    && (p.stato === "gestito" || p.confermato_il !== null || !!p.is_admin));
  /* i numeri ufficiali condivisi: per persona e mese vale il report più aggiornato */
  /* 076: la mappa di chiusura di un mese (scaricata dal 1° del mese dopo, ora italiana) c'è già: il mese non cambia più */
  const giornoRoma = iso => new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome", year:"numeric", month:"2-digit", day:"2-digit" }).format(new Date(iso));
  const meseDopo = m => { const [y, mm] = m.split("-").map(Number); return mm === 12 ? `${y + 1}-01` : `${y}-${String(mm + 1).padStart(2, "0")}`; };
  const eAdmin = id => !!db.partners.find(p => p.id === id && p.is_admin);
  const chiusa = x => !!x && x.mese < giornoRoma(new Date().toISOString()).slice(0, 7) && !!x.dati_al && giornoRoma(x.dati_al) >= meseDopo(x.mese) + "-01";
  /* già presente solo se l'ha importata la persona stessa o un admin (come mappa_chiusura_presente) */
  const chiusuraPresente = (id, m) => (db.numeri || []).some(x => x.partner_id === id && x.mese === m && chiusa(x)
    && (!x.importato_da || x.importato_da === id || eAdmin(x.importato_da)));
  const numeroDi = (id, m) => (db.numeri || []).filter(x => x.partner_id === id && x.mese === m)
    .sort((x, y) => String(x.dati_al || "") < String(y.dati_al || "") ? -1 : 1).pop();
  /* 086: la qualifica di un mese solo dalla mappa, come qualifica_mappa nel database: al 21% «argento» se il mese è da Argento
     (038), al 9-18% la tappa con quella percentuale se ci sono VP personali e linee, altrimenti null (solo la percentuale) */
  const qualificaMappa = n => {
    if(!n || n.percentuale == null) return null;
    const pct = Number(n.percentuale), linee = n.linee || [];
    if(pct >= 21){ const l21 = linee.filter(l => { const q = db.partners.find(p => p.codice_amway === l.codice); const nl = q && numeroDi(q.id, n.mese);
        return nl && Number(nl.percentuale) >= 21; });
      return l21.length !== 1 || (Number(n.vpg) || 0) - (Number(l21[0].vpg) || 0) >= 4000 ? "argento" : null; }
    const t = (db.stages || []).find(s => Number(s.percentuale) === pct && s.ordine > 3 && s.ordine < 8);
    return t && (Number(n.vpp) || 0) >= (Number(t.vp_personali) || 0) && linee.filter(l => (Number(l.vpg) || 0) >= (Number(t.vp_linea) || 0)).length >= (t.linee || 0) ? t.chiave : null; };
  /* 073: il primo ordine, come primi_ordini nel database: la prima mappa con VP dal mese di iscrizione, fissata una volta
     sola. Qui si fissa al salvataggio di una mappa e alla prima lettura (i test mettono le mappe anche direttamente nei
     dati); uno salvato prima del mese di iscrizione non vale (la data di iscrizione è cambiata) */
  const primoOrdine = pid => { db.primi = db.primi || {};
    const p = db.partners.find(x => x.id === pid); if(!p) return null;
    const m0 = String(p.data_iscrizione || "2000-01-01").slice(0, 7);
    if(db.primi[pid] && db.primi[pid].mese.slice(0, 7) < m0) delete db.primi[pid];
    if(!db.primi[pid]){
      const n = [...new Set((db.numeri || []).filter(x => x.partner_id === pid && x.mese >= m0).map(x => x.mese))].sort()
        .map(m => numeroDi(pid, m)).find(x => Number(x.vpp) > 0);
      if(n) db.primi[pid] = { partner_id:pid, mese:n.mese + "-01", vpp:Number(n.vpp), dati_al:n.dati_al || new Date().toISOString() };
    }
    return db.primi[pid] || null; };
  const salvaNumero = (io, pid, m, r, al) => {
    const pp = db.partners.find(y => y.id === pid); if(pp && pp.stato !== "gestito" && !pp.confermato_il) pp.confermato_il = new Date().toISOString();
    if(r.vpg == null) return false;
    /* 051: i numeri dell'admin fanno sempre fede; quelli di un partner solo se il file è stato scaricato dopo */
    const ora = numeroDi(pid, m); if(ora && !io.is_admin && String(ora.dati_al || "") > al) return false;
    /* 076: una mappa di chiusura la cambia l'admin; un partner solo la propria, se non l'ha scritta un admin */
    if(ora && !io.is_admin && chiusa(ora) && !(io.id === pid && ora.importato_da && !eAdmin(ora.importato_da))) return false;
    primoOrdine(pid);   // 073: un primo ordine già nelle mappe resta quello
    db.numeri = (db.numeri || []).filter(x => !(x.partner_id === pid && x.mese === m))
      .concat([{ visto_da:io.id, partner_id:pid, mese:m, vpp:r.vpp, vpg:r.vpg, percentuale:r.percentuale, linee:r.linee || [], nascoste:!!r.nascoste, dati_al:al, importato_da:io.id }]);
    primoOrdine(pid);
    return true; };
  const visibili = io => [io].concat(sotto(io.id).filter(p => vedo(io, p)));
  /* 074: il primo ordine lo vedono la persona e la sua upline; chi l'ha invitata solo se la mappa non l'ha messa altrove */
  const altraLinea = (io, p) => !!p.sponsor_id && p.id !== io.id && !sotto(io.id).some(x => x.id === p.id);
  const vedoPrimoOrdine = (io, p) => vedo(io, p) || (p.invitato_da === io.id && !altraLinea(io, p));
  /* 034: ordini e correzioni di chi ha l'app li legge solo lui (gli altri tipi e chi non ha l'app restano visibili) */
  const leggoAtt = (io, a) => { if(!["ordine", "rettifica"].includes(a.tipo) || a.partner_id === io.id) return true;
    const p = db.partners.find(x => x.id === a.partner_id); return !!p && p.stato === "gestito"; };
  /* struttura "ricucita": ognuno sotto il primo sopra di lui che vedo */
  const sponsorVis = (io, p) => { if(p.id === io.id) return null;
    for(let s = db.partners.find(x => x.id === p.sponsor_id); s; s = db.partners.find(x => x.id === s.sponsor_id)) if(vedo(io, s)) return s.id;
    return null; };
  const visibiliRicuciti = io => visibili(io).map(p => Object.assign({}, p, { sponsor_id:sponsorVis(io, p) }));
  const antenatoConApp = p => { let s = db.partners.find(x => x.id === p.sponsor_id);
    while(s && s.stato === "gestito" && s.sponsor_id) s = db.partners.find(x => x.id === s.sponsor_id); return s ? s.id : p.sponsor_id; };
  const ricalcolaPersona = pe => { if(!pe) return;
    const ps = (db.passi || []).filter(x => x.persona_id === pe.id), ord = { contatto:1, invito:2, piano:3, followup:4 };
    const max = Math.max(0, ...ps.map(x => ord[x.tipo] || 0));
    pe.fase = ["lista", "contattato", "invitato", "piano", "followup"][max];
    const c = ps.filter(x => x.tipo === "chiusura" || x.tipo === "riapri").sort((x, y) => x.data < y.data ? 1 : x.data > y.data ? -1 : x.creato_il < y.creato_il ? 1 : -1)[0];
    pe.esito = c && c.tipo === "chiusura" ? c.esito : null; };
  /* 072: la fotografia della mappa del mese, come salva_fotografia nel database: il gruppo di chi importa dentro il file;
     una riga si sostituisce solo con una mappa scaricata dopo; sotto una persona con una mappa più recente non si scende */
  const meseRoma = () => new Intl.DateTimeFormat("en-CA", { timeZone:"Europe/Rome" }).format(new Date()).slice(0, 7);
  const salvaFoto = (io, m, al, pio, righe) => {
    if(!io || !io.codice_amway || !Array.isArray(righe) || (righe.length && !righe.some(r => "sponsor" in r))) return;
    const mese = m + "-01", radice = io.codice_amway; db.foto = db.foto || [];
    const riga = c => db.foto.find(f => f.mese === mese && f.codice === c), piuNuova = c => { const f = riga(c); return !!f && f.dati_al > al; };
    const perCod = new Map(); for(const r of righe) if(r.codice && r.codice !== radice && !perCod.has(r.codice)) perCod.set(r.codice, r);
    const nuovi = new Set(), coda = [radice];
    while(coda.length){ const c = coda.shift(); if(piuNuova(c)) continue;
      for(const r of perCod.values()) if(r.sponsor === c && !nuovi.has(r.codice)){ nuovi.add(r.codice); coda.push(r.codice); } }
    const metti = (c, r, sponsor, nome) => { const x = riga(c); if(x && x.dati_al > al) return;
      const n = { mese, codice:c, nome:String(r.nome || "").trim().slice(0, 80) || nome || "Senza nome", sponsor, vpp:r.vpp == null ? null : r.vpp,
        vpg:r.vpg == null ? null : r.vpg, percentuale:r.percentuale == null ? null : r.percentuale, linee_nascoste:!!r.nascoste, dati_al:al };
      if(x) Object.assign(x, n); else db.foto.push(n); };
    const ra = riga(radice);
    metti(radice, pio || {}, (pio && pio.sponsor) || (ra && ra.sponsor) || null, (ra && ra.nome) || (io.stato !== "gestito" ? io.nome : ""));
    const sotto = new Set(), q = [radice];
    while(q.length){ const c = q.shift(); for(const f of db.foto) if(f.mese === mese && f.sponsor === c && !sotto.has(f.codice)){ sotto.add(f.codice); q.push(f.codice); } }
    db.foto = db.foto.filter(f => !(f.mese === mese && sotto.has(f.codice) && !nuovi.has(f.codice) && f.dati_al <= al));
    for(const c of nuovi){ const r = perCod.get(c); metti(c, r, r.sponsor || null); }
    /* dopo 12 mesi si cancella da sola */
    const [y, mm] = meseRoma().split("-").map(Number), t = y * 12 + mm - 1 - 12, limite = `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}-01`;
    db.foto = db.foto.filter(f => f.mese >= limite);
  };
  window.GROWUP_API = {
    /* 072: i mesi chiusi con la fotografia (con me dentro) e la fotografia di un mese chiuso: io e la parte sotto di me */
    fotografieMie: async () => { const io = mio(); if(!io || !io.codice_amway) return [];
      return (db.foto || []).filter(f => f.codice === io.codice_amway && f.mese.slice(0, 7) < meseRoma())
        .sort((a, b) => a.mese < b.mese ? 1 : -1).map(f => ({ mese:f.mese, dati_al:f.dati_al })); },
    fotografia: async mese => { const io = mio(); if(!io || !io.codice_amway || mese.slice(0, 7) >= meseRoma()) return [];
      const righe = (db.foto || []).filter(f => f.mese === mese), out = [], radice = righe.find(f => f.codice === io.codice_amway);
      if(!radice) return [];
      const giro = (f, livello) => { out.push(Object.assign({}, f, { livello, sponsor:livello === 1 ? null : f.sponsor }));
        if(livello < 200) for(const x of righe.filter(y => y.sponsor === f.codice)) giro(x, livello + 1); };
      giro(radice, 1);
      return out.sort((a, b) => a.livello - b.livello || a.nome.localeCompare(b.nome)); },
    session: async () => session,
    signInAnon: async token => { if(db.anonDisattivo) throw new Error("Anonymous sign-ins are disabled");
      if(!token) throw new Error("captcha protection: request disallowed (no captcha response)");
      db.captcha = token;
      session = { user:{ id:"anon-" + uid() } }; localStorage.setItem(K_SESSIONE, JSON.stringify(session)); db.anon++; salva(); },
    signOut: async () => { session = null; localStorage.removeItem(K_SESSIONE); },
    /* 041: gli inviti personali (db.invitiP). Senza accesso: solo com'è il link e, se è aperto, i nomi */
    invitoAperto: async c => { const i = (db.invitiP || []).find(x => x.codice === String(c || "").toLowerCase());
      const da = i && db.partners.find(p => p.id === i.creato_da && !p.bloccato_il);
      if(!i || !da) return { stato:"sconosciuto" };
      if(i.usato_il) return { stato:"usato" }; if(i.annullato_il) return { stato:"annullato" };
      if(Date.parse(i.scade_il) <= Date.now()) return { stato:"scaduto" };
      return { stato:"ok", nome:i.nome, da:da.nome.trim(), qualifiche:(db.stages || []).slice() }; },
    inviti: async () => { const io = mio(); if(!io) return [];
      return (db.invitiP || []).filter(x => x.creato_da === io.id).sort((x, y) => x.creato_il < y.creato_il ? 1 : -1)
        .map(x => { const c = Object.assign({}, x); delete c.codice; delete c.persona_id; return c; }); },   // 080: persona_id non si legge
    creaInvito: async (nome, codice, persona) => { const io = mio(); if(!io) throw new Error("non_autenticato");
      if(!io.confermato_il && !io.is_admin) throw new Error("in_attesa");
      if(persona && !(db.persone || []).some(x => x.id === persona && x.proprietario === io.id)) throw new Error("non_autorizzato");
      if(!String(nome || "").trim()) throw new Error("nome_mancante");
      if(!/^\d{4,12}$/.test(codice || "")) throw new Error("codice_amway_non_valido");
      if((db.codiciTolti || []).some(c => c.codice_amway === codice)) throw new Error("codice_tolto");
      if(db.partners.some(p => p.codice_amway === codice && p.stato !== "gestito")) throw new Error("codice_amway_attivo");
      const copie = db.partners.filter(p => p.codice_amway === codice && p.stato === "gestito");
      if(copie.length && !copie.some(c => sotto(io.id).some(x => x.id === c.id))) throw new Error("codice_amway_altra_linea");
      const ora = new Date(), i = { id:uid(), codice:hex(), creato_da:io.id, nome:String(nome).trim(), codice_amway:codice,
        creato_il:ora.toISOString(), scade_il:new Date(ora.getTime() + 7 * 864e5).toISOString(), annullato_il:null, usato_il:null, usato_da:null,
        persona_id:persona || null };
      db.invitiP = (db.invitiP || []).concat([i]); salva(); return { id:i.id, codice:i.codice, scade_il:i.scade_il }; },
    /* 080: i miei contatti della Lista con un mio invito: per l'ultimo invito, la persona della mia downline nella mappa con quel
       codice (vedo, mai io) e la sua data di iscrizione; un codice fuori dalla mia struttura non dà niente */
    listaPartner: async () => { const io = mio(); if(!io) throw new Error("non_autenticato");
      const ultimo = {};
      (db.invitiP || []).filter(i => i.creato_da === io.id && i.persona_id && (db.persone || []).some(x => x.id === i.persona_id && x.proprietario === io.id))
        .forEach(i => { const u = ultimo[i.persona_id]; if(!u || i.creato_il >= u.creato_il) ultimo[i.persona_id] = i; });
      return Object.values(ultimo).flatMap(i => {
        const y = db.partners.filter(p => p.codice_amway === i.codice_amway && p.id !== io.id && p.mappa_mese && vedo(io, p))
          .sort((a, b) => (a.stato === "gestito") - (b.stato === "gestito"))[0];
        return y ? [{ persona_id:i.persona_id, partner_id:y.id, data_iscrizione:y.data_iscrizione || null }] : []; }); },
    /* 052: solo admin, nel gruppo di un Platino senza app con il gruppo nascosto nella mappa */
    creaInvitoPlatino: async (nome, codice, sottoId, sopraDi) => { const io = mio(); if(!io || !io.is_admin) throw new Error("non_autorizzato");
      const nascosto = id => { const p = db.partners.find(x => x.id === id);
        const n = (db.numeri || []).filter(x => x.partner_id === id).sort((a, b) => a.mese < b.mese ? 1 : -1)[0];
        return !!(p && p.stato === "gestito" && !p.fuori_report_dal && n && n.nascoste); };
      let area = null, sottoA = null;
      if(sottoId){ if(!sotto(io.id).some(x => x.id === sottoId) || !nascosto(sottoId)) throw new Error("non_platino_nascosto"); area = sottoA = sottoId; }
      else { const q = db.partners.find(x => x.id === sopraDi); if(!q || q.stato === "gestito") throw new Error("non_autorizzato");
        for(let x = db.partners.find(y => y.id === q.sponsor_id); x; x = db.partners.find(y => y.id === x.sponsor_id)) if(nascosto(x.id)){ area = x.id; break; }
        if(!area) throw new Error("non_platino_nascosto"); sottoA = q.sponsor_id; }
      if(db.partners.some(p => p.codice_amway === codice)) throw new Error("codice_nella_mappa");
      const ora = new Date(), i = { id:uid(), codice:hex(), creato_da:io.id, nome:String(nome).trim(), codice_amway:codice, sotto_id:sottoA,
        sopra_di:sopraDi || null, area_platino:area, creato_il:ora.toISOString(), scade_il:new Date(ora.getTime() + 7 * 864e5).toISOString(),
        annullato_il:null, usato_il:null, usato_da:null };
      db.invitiP = (db.invitiP || []).concat([i]); salva(); return { id:i.id, codice:i.codice, scade_il:i.scade_il }; },
    annullaInvito: async id => { const io = mio(), i = (db.invitiP || []).find(x => x.id === id);
      if(!io || !i || i.creato_da !== io.id || i.usato_il) throw new Error("non_autorizzato");
      i.annullato_il = i.annullato_il || new Date().toISOString(); salva(); },
    rigeneraInvito: async id => { const io = mio(), i = (db.invitiP || []).find(x => x.id === id);
      if(!io || !i || i.creato_da !== io.id) throw new Error("non_autorizzato");
      if(i.usato_il) throw new Error("invito_usato");
      i.codice = hex(); i.annullato_il = null; i.scade_il = new Date(Date.now() + 7 * 864e5).toISOString(); salva();
      return { id:i.id, codice:i.codice, scade_il:i.scade_il }; },
    collega: async () => pub(mio()),
    ingressi: async () => { const io = mio(); if(!io) return [];
      return db.partners.filter(p => vedo(io, p)).map(p => ({ id:p.id, data_iscrizione:p.data_iscrizione || null })); },
    accessiStruttura: async () => { const io = mio(); if(!io) return [];
      return db.partners.filter(p => p.stato !== "gestito" && vedo(io, p)).map(p => ({ id:p.id, confermato_il:p.confermato_il || null, bloccato_il:p.bloccato_il || null, is_admin:!!p.is_admin })); },
    statoAccesso: async () => { if(!session) return null;
      const a = db.accessi.find(x => x.user_id === session.user.id), p = a && db.partners.find(y => y.id === a.partner_id);
      return p && p.bloccato_il ? (p.blocco_mappa ? "fuori_mappa" : "bloccato") : (db.accessiTolti || []).includes(session.user.id) ? "tolto" : null; },
    togliDallaStruttura: async pid => { const io = mio(), t = db.partners.find(p => p.id === pid);
      if(!io || !t || t.stato === "gestito" || t.id === io.id || t.is_admin || !(io.is_admin || t.sponsor_id === io.id)) throw new Error("non_autorizzato");
      if(t.confermato_il) throw new Error("gia_confermato");
      const via = [t.id];
      db.partners.filter(p => via.includes(p.sponsor_id) && !via.includes(p.id)).forEach(p => { p.sponsor_id = t.sponsor_id; });
      if(t.codice_amway) db.codiciTolti = (db.codiciTolti || []).filter(c => c.codice_amway !== t.codice_amway)
        .concat([{ codice_amway:t.codice_amway, nome:t.nome, tolto_il:new Date().toISOString() }]);
      db.accessiTolti = (db.accessiTolti || []).concat(db.accessi.filter(x => x.partner_id === t.id).map(x => x.user_id));
      db.accessi = db.accessi.filter(x => !via.includes(x.partner_id));
      db.activities = db.activities.filter(x => !via.includes(x.partner_id));
      db.partners = db.partners.filter(p => !via.includes(p.id)); salva(); },
    bloccaApp: async (pid, blocca) => { const io = mio(), t = db.partners.find(p => p.id === pid);
      if(!io || !io.is_admin || !t || t.stato === "gestito" || t.id === io.id || t.is_admin) throw new Error("non_autorizzato");
      t.bloccato_il = blocca ? (t.bloccato_il || new Date().toISOString()) : null; salva(); },
    codiciTolti: async () => { const io = mio(); if(!io || !io.is_admin) throw new Error("non_autorizzato"); return (db.codiciTolti || []).slice(); },
    sbloccaCodice: async c => { const io = mio(); if(!io || !io.is_admin) throw new Error("non_autorizzato");
      db.codiciTolti = (db.codiciTolti || []).filter(x => x.codice_amway !== c); salva(); },
    entra: async k => {
      if(!session) throw new Error("non_autenticato");
      const p = db.partners.find(p => p.chiave === k); if(!p || (p.stato === "gestito" && !p.is_admin)) throw new Error("chiave_non_valida");
      db.accessi = db.accessi.filter(a => a.user_id !== session.user.id); db.accessi.push({ user_id:session.user.id, partner_id:p.id });
      p.stato = "attivo"; salva(); return pub(p);
    },
    join: async a => {
      if(!session) throw new Error("non_autenticato");
      if(db.accessi.some(x => x.user_id === session.user.id)) throw new Error("profilo_esistente");
      const invito = (db.invitiP || []).find(x => x.codice === String(a.p_codice || "").toLowerCase());
      const sp = invito && db.partners.find(p => p.id === invito.creato_da && !p.bloccato_il);
      if(!invito || !sp) throw new Error("invito_non_valido");
      if(invito.usato_il) throw new Error("invito_usato");
      if(invito.annullato_il) throw new Error("invito_annullato");
      if(Date.parse(invito.scade_il) <= Date.now()) throw new Error("invito_scaduto");
      const codiceA = invito.codice_amway;
      if(db.partners.some(p => p.codice_amway === codiceA && p.stato !== "gestito")) throw new Error("codice_amway_attivo");
      if((db.codiciTolti || []).some(c => c.codice_amway === codiceA)) throw new Error("codice_tolto");
      /* 079: la data di iscrizione non si chiede: chi è già nella mappa tiene la sua, chi non c'è ancora resta senza */
      const dati = { nome:invito.nome, chiave:hex(), stato:"attivo",
        qualifica_iniziale:a.p_qualifica, qualifica_iniziale_mese:a.p_qualifica_mese, pagamenti_iniziali:a.p_pagamenti,
        percentuale_iniziale:a.p_percentuale, privacy_accettata_il:new Date().toISOString(),
        partenza_confermata_il:(a.p_qualifica || a.p_percentuale) ? null : new Date().toISOString(),
        /* SOLO NEI TEST: i test di prima della consegna 7 guardano il cruscotto, quindi chi entra ha già finito il percorso di
           partenza; il test del percorso (61) mette db.conPercorso. Il database vero non scrive niente qui. */
        partenza_completata_il:db.conPercorso ? null : new Date().toISOString() };
      const copie = db.partners.filter(p => p.codice_amway === codiceA && p.stato === "gestito");
      let p;
      if(copie.length){
        const sotto = copie.filter(c => { for(let x = db.partners.find(y => y.id === c.sponsor_id); x; x = db.partners.find(y => y.id === x.sponsor_id)) if(x.id === sp.id) return true; return false; });
        if(!sotto.length) throw new Error("codice_amway_altra_linea");
        p = sotto.find(c => c.gestore_id === sp.id) || sotto[0];
        for(const c of copie) if(c !== p){ db.partners.filter(x => x.sponsor_id === c.id).forEach(x => { x.sponsor_id = p.id; }); db.partners = db.partners.filter(x => x !== c); }
        /* 066: chi ha invitato resta segnato anche per chi era già nella mappa */
        Object.assign(p, dati, { gestore_id:null, sponsor_id:antenatoConApp(p), confermato_il:new Date().toISOString(),
          invitato_da:sp.id, invitato_il:new Date().toISOString() });
      }else{
        p = Object.assign({ id:uid(), sponsor_id:invito.sotto_id || sp.id, area_platino:invito.area_platino || null, codice_amway:codiceA, confermato_il:null,
          invitato_da:sp.id, invitato_il:new Date().toISOString(),
          codice_invito:"N" + Math.random().toString(36).slice(2,7).toUpperCase(), data_iscrizione:null }, dati);
        db.partners.push(p);
        if(invito.sopra_di){ const q = db.partners.find(x => x.id === invito.sopra_di); if(q && q.sponsor_id === invito.sotto_id) q.sponsor_id = p.id; }
      }
      invito.usato_il = new Date().toISOString(); invito.usato_da = p.id;
      for(const x of db.invitiP) if(x !== invito && x.codice_amway === codiceA && !x.usato_il && !x.annullato_il) x.annullato_il = invito.usato_il;
      db.accessi.push({ user_id:session.user.id, partner_id:p.id }); db.joins.push(a); salva();
      return { profilo:pub(p), chiave:p.chiave };
    },
    /* 058-059: le proprie date (punto con l'upline, primo incontro, partenza completata), solo sulla propria riga */
    aggiornaMio: async (pid, campi) => { const p = db.partners.find(x => x.id === pid && pid === (mio() || {}).id);
      /* 069: anche l'ora e l'avviso dell'incontro con lo sponsor e le scelte predefinite degli avvisi, con i limiti del database */
      const avvisoOk = v => v == null || (Number.isInteger(v) && v >= -1 && v <= 10080);
      if(!avvisoOk(campi.incontro_avviso) || ("avviso_predefinito" in campi && (campi.avviso_predefinito == null || !avvisoOk(campi.avviso_predefinito))))
        throw new Error("violates check constraint");
      if(p) for(const k of ["punto_upline", "punto_upline_fatto", "incontro_sponsor", "partenza_completata_il", "incontro_sponsor_ora", "incontro_avviso",
        "avviso_predefinito", "avviso_piano_ieri"]) if(k in campi) p[k] = campi[k]; salva(); },
    accettaPrivacy: async pid => { const p = db.partners.find(x => x.id === pid); p.privacy_accettata_il = new Date().toISOString(); salva(); },
    obiettivo: async pid => (db.obiettivi || []).find(o => o.partner_id === pid) || null,
    salvaObiettivo: async o => { db.obiettivi = (db.obiettivi || []).filter(x => x.partner_id !== o.partner_id).concat([o]); salva(); },
    obiettiviGruppo2: async () => { const io = mio(); if(!io) return [];
      const sotto = id => db.partners.filter(p => p.sponsor_id === id).flatMap(p => [p.id].concat(sotto(p.id)));
      const ids = sotto(io.id);
      return (db.obiettivi || []).filter(o => ids.includes(o.partner_id)).map(o => ({ partner_id:o.partner_id, cifra_mese:o.cifra_mese, entro:o.entro })); },
    copiaDati: async () => { if(!mio().is_admin) throw new Error("non_autorizzato");
      return { app:"Growup Team", creata_il:new Date().toISOString(), tabelle:{ partners:db.partners, activities:db.activities } }; },
    preferiti: async () => { const io = mio(); return (db.preferiti || []).filter(x => x.partner_id === io.id); },
    aggiungiPreferito: async (io, pid) => { db.preferiti = (db.preferiti || []).concat([{ partner_id:io, preferito_id:pid }]); salva(); },
    togliPreferito: async (io, pid) => { db.preferiti = (db.preferiti || []).filter(x => !(x.partner_id === io && x.preferito_id === pid)); salva(); },
    struttura: async () => { const io = mio(); if(!io) return []; return visibiliRicuciti(io).map(pub); },
    esclusi: async () => (db.esclusi || []).filter(x => x.partner_id === mio().id),
    nascosti: async () => (db.nascosti || []).filter(x => x.partner_id === mio().id),
    nascondi: async (io, pid) => { db.nascosti = (db.nascosti || []).concat([{ partner_id:io, nascosto_id:pid }]); salva(); },
    nascondiTanti: async (io, ids) => { db.nascosti = (db.nascosti || []).concat(ids.map(id => ({ partner_id:io, nascosto_id:id }))); salva(); },
    mostraTanti: async (io, ids) => { db.nascosti = (db.nascosti || []).filter(x => !(x.partner_id === io && ids.includes(x.nascosto_id))); salva(); },
    mostra: async (io, pid) => { db.nascosti = (db.nascosti || []).filter(x => !(x.partner_id === io && x.nascosto_id === pid)); salva(); },
    riepilogo: async mese => { const io = mio(); if(!io) return []; const m = mese.slice(0, 7);
      const ric = visibiliRicuciti(io);
      const figliVis = id => ric.filter(p => p.sponsor_id === id);
      const num = id => numeroDi(id, m);
      /* 063: solo i numeri della mappa del mese; senza mappa nessun numero (null), mai uno zero */
      return ric.map(p => { const n = num(p.id);
        return { partner_id:p.id, sponsor_id:p.sponsor_id || null, vp_personali:n ? Number(n.vpp) || 0 : null, vp_gruppo:n ? Number(n.vpg) || 0 : null,
          linee_attive:n ? (n.linee || []).filter(l => l.vpg >= 100).length : null, percentuale:n ? n.percentuale : null, qualifica:qualificaMappa(n), chiuso:false,
          da_report:!!n, linee_report:n ? n.linee : null, linee_nascoste:n ? !!n.nascoste : false }; }); },
    storico: async pid => (db.storico || []).filter(r => r.partner_id === pid),
    livelli: async () => [[3,200],[6,600],[9,1200],[12,2400],[15,4000],[18,7000],[21,10000]].map(([percentuale, vp_gruppo]) => ({ percentuale, vp_gruppo })),
    modificaPartenza: async a => { const p = mio(); if(!p) throw new Error("non_autenticato");
      const ord = k => (db.stages.find(x => x.chiave === k) || {}).ordine || 0;
      Object.assign(p, { qualifica_iniziale:a.p_qualifica, percentuale_iniziale:a.p_percentuale, qualifica_iniziale_mese:a.p_qualifica_mese,
        pagamenti_iniziali:a.p_pagamenti });
      if(!(ord(p.qualifica_iniziale) >= ord("platino") && ord(p.prossima_qualifica) > ord(p.qualifica_iniziale))) p.prossima_qualifica = null;
      salva(); return pub(p); },
    /* come nel database: solo per sé, da Platino in su, solo una qualifica sopra la propria */
    impostaProssima: async k => { const p = mio(); const ord = c => (db.stages.find(x => x.chiave === c) || {}).ordine || 0;
      if(k && (ord(p.qualifica_iniziale) < ord("platino") || ord(k) <= ord(p.qualifica_iniziale))) throw new Error("qualifica_non_valida");
      p.prossima_qualifica = k || null; salva(); return pub(p); },
    mesiReport: async pid => { const io = mio(); if(!io) throw new Error("non_autorizzato");
      if(!vedo(io, db.partners.find(p => p.id === pid) || {})) throw new Error("non_autorizzato");
      return (db.numeri || []).filter(x => x.partner_id === pid && x === numeroDi(pid, x.mese))
        .map(x => { /* 038: mese da Argento = 21% senza linee al 21%, o con 2+, o con 1 e 4.000 VP rimanenti */
          const l21 = (x.linee || []).filter(l => { const q = db.partners.find(p => p.codice_amway === l.codice); const nl = q && numeroDi(q.id, x.mese);
            return nl && Number(nl.percentuale) >= 21; });
          const argento = Number(x.percentuale) >= 21 && (l21.length !== 1 || (Number(x.vpg) || 0) - (Number(l21[0].vpg) || 0) >= 4000);
          return { mese:x.mese + "-01", percentuale:x.percentuale, vpg:x.vpg, argento }; }).sort((a, b) => a.mese < b.mese ? -1 : 1); },
    /* come nel database: solo numeri, per me e per chi vedo; nessuno si sposta */
    salvaReportPassato: async a => { const io = mio(); const m = a.p_mese.slice(0, 7);
      if(!io.codice_amway) throw new Error("codice_mancante");
      if(a.p_io.codice !== io.codice_amway) throw new Error("import_di_altri");
      const metti = (pid, r) => { db.numeri = (db.numeri || []).filter(x => !(x.visto_da === io.id && x.partner_id === pid && x.mese === m))
        .concat([{ visto_da:io.id, partner_id:pid, mese:m, vpg:r.vpg, percentuale:r.percentuale, linee:r.linee || [], nascoste:!!r.nascoste }]); };
      metti(io.id, a.p_io);
      const vis = visibiliRicuciti(io);
      for(const r of a.p_altri){ const x = vis.find(p => p.id !== io.id && p.codice_amway === r.codice); if(x) metti(x.id, r); }
      salva(); return 1; },
    inAttesa: async () => { const io = mio(); if(!io) return [];
      return sotto(io.id).filter(p => p.stato !== "gestito" && p.confermato_il === null && !p.is_admin)
        .map(p => ({ id:p.id, nome:p.nome, sponsor_id:p.sponsor_id, sponsor_nome:(db.partners.find(x => x.id === p.sponsor_id) || {}).nome || null,
          creato_il:p.creato_il || null, mio:p.sponsor_id === io.id })); },
    /* 042: chi è in attesa nel mio gruppo ed è tra i codici del report */
    attesaNelReport: async codici => { const io = mio(); if(!io) throw new Error("non_autenticato");
      return sotto(io.id).filter(p => p.stato !== "gestito" && p.confermato_il === null && !p.is_admin && (codici || []).includes(p.codice_amway))
        .map(p => ({ id:p.id, nome:p.nome, codice:p.codice_amway })); },
    mioReport: async (pid, dal) => (db.numeri || []).filter(x => x.partner_id === pid && x === numeroDi(pid, x.mese) && x.mese + "-01" >= dal)
      .map(x => ({ mese:x.mese + "-01", vpp:x.vpp, vpg:x.vpg, percentuale:x.percentuale, linee:x.linee || [], dati_al:x.dati_al || "9999-12-31T00:00:00Z", importato_da:x.visto_da })),
    /* i mesi delle mappe di chi vedo dalla percentuale pct in su (vale il report più aggiornato) */
    mesiNove: async pct => { const io = mio(); if(!io) return [];
      return visibili(io).flatMap(p => [...new Set((db.numeri || []).filter(x => x.partner_id === p.id).map(x => x.mese))]
        .map(m => numeroDi(p.id, m)).filter(n => Number(n.percentuale) >= pct)
        .map(n => ({ partner_id:n.partner_id, mese:n.mese + "-01", vpp:n.vpp, vpg:n.vpg, percentuale:n.percentuale, linee:n.linee || [] }))); },
    /* 063: le date delle mappe di chi vedo */
    dateMappe: async dal => { const io = mio(); if(!io) return [];
      return visibili(io).flatMap(p => [...new Set((db.numeri || []).filter(x => x.partner_id === p.id && x.mese + "-01" >= dal).map(x => x.mese))]
        .map(m => { const n = numeroDi(p.id, m); return { partner_id:p.id, mese:m + "-01", dati_al:n.dati_al || "9999-12-31T00:00:00Z" }; })); },
    /* 034: la bozza d'ordine e lo storico, solo miei */
    ordiniMiei: async () => (db.ordiniMiei || []).filter(x => x.proprietario === mio().id).map(x => Object.assign({}, x)),
    righeMie: async () => (db.righeMie || []).filter(x => x.proprietario === mio().id).map(x => Object.assign({}, x)),
    /* 063: anche più bozze, con un nome (max 60) e un cliente (solo persone mie) */
    nuovaBozzaMia: async (id, campi) => { const io = mio(); campi = campi || {};
      if(campi.nome != null && String(campi.nome).length > 60) throw new Error("violates check constraint");
      if(campi.persona_id && !(db.persone || []).some(x => x.id === campi.persona_id && x.proprietario === io.id)) throw new Error("new row violates row-level security policy");
      db.ordiniMiei = (db.ordiniMiei || []).concat([{ id, proprietario:io.id, stato:"bozza", data:new Date().toISOString().slice(0, 10), attivita_id:null, vp:null,
        nome:campi.nome || null, persona_id:campi.persona_id || null, ordine_cliente_id:null, creato_il:new Date().toISOString(), confermato_il:null }]); salva(); },
    aggiornaBozzaMia: async (id, campi) => { const io = mio(), o = (db.ordiniMiei || []).find(x => x.id === id && x.proprietario === io.id && x.stato === "bozza");
      if(!o) return;
      if(campi.nome != null && String(campi.nome).length > 60) throw new Error("violates check constraint");
      if(campi.persona_id && !(db.persone || []).some(x => x.id === campi.persona_id && x.proprietario === io.id)) throw new Error("new row violates row-level security policy");
      for(const k of ["nome", "persona_id"]) if(k in campi) o[k] = campi[k]; salva(); },
    nuovaRigaMia: async r => { const o = (db.ordiniMiei || []).find(x => x.id === r.ordine_id && x.proprietario === mio().id && x.stato === "bozza");
      if(!o) throw new Error("violates row-level security");
      db.righeMie = (db.righeMie || []).concat([Object.assign({ proprietario:mio().id }, r)]); salva(); },
    quantitaMia: async (id, quantita) => { const r = (db.righeMie || []).find(x => x.id === id && x.proprietario === mio().id);
      const o = r && db.ordiniMiei.find(x => x.id === r.ordine_id); if(r && o.stato === "bozza") r.quantita = quantita; salva(); },
    togliRigaMia: async id => { db.righeMie = (db.righeMie || []).filter(x => !(x.id === id && x.proprietario === mio().id)); salva(); },
    togliOrdineMio: async id => { const io = mio(); if(!(db.ordiniMiei || []).some(x => x.id === id && x.proprietario === io.id)) return;
      db.ordiniMiei = db.ordiniMiei.filter(x => x.id !== id); db.righeMie = (db.righeMie || []).filter(x => x.ordine_id !== id); salva(); },
    confermaOrdine: async (id, data) => { const io = mio(); const o = (db.ordiniMiei || []).find(x => x.id === id && x.proprietario === io.id && x.stato === "bozza");
      if(!o) throw new Error("non_autorizzato");
      const righe = (db.righeMie || []).filter(x => x.ordine_id === id); if(!righe.length) throw new Error("ordine_vuoto");
      const tot = Math.round(righe.reduce((t, r) => t + (Number(r.vp) || 0) * r.quantita, 0) * 100) / 100;
      /* 063: confermata va nello storico, senza VP nel mese; con un cliente, l'ordine entra anche nella sua scheda */
      const d = data || new Date().toISOString().slice(0, 10); let oc = null;
      if(o.persona_id && (db.persone || []).some(x => x.id === o.persona_id && x.proprietario === io.id)){
        oc = uid();
        db.ordini = (db.ordini || []).concat([{ id:oc, proprietario:io.id, persona_id:o.persona_id, data:d, modo:"io", vp:tot, consegnato:null, pagato:null,
          verificato:null, nota:null, numero_amway:null, importo:null, creato_il:new Date().toISOString() }]);
        db.righe = (db.righe || []).concat(righe.map(r => ({ id:uid(), ordine_id:oc, proprietario:io.id, codice:r.codice, nome:r.nome, quantita:r.quantita,
          prezzo:r.prezzo_cliente, prezzo_partner:r.prezzo_partner, vp:r.vp })));
      }
      Object.assign(o, { stato:"confermato", data:d, attivita_id:null, vp:tot, confermato_il:new Date().toISOString(), ordine_cliente_id:oc }); salva();
      return Object.assign({}, o); },
    /* 037: Analisi della persona e dati condivisi */
    analisiPersona: async pid => { const io = mio(); const t = db.partners.find(p => p.id === pid);
      if(!t || !vedo(io, t)) throw new Error("non_autorizzato");
      const ora = new Date().toISOString().slice(0, 7), [y, m] = ora.split("-").map(Number), inizio = (m >= 9 ? y : y - 1) + "-09";
      const mesi = []; for(let x = inizio; x <= ora; ){ mesi.push(x); const [a, b] = x.split("-").map(Number); x = b === 12 ? `${a + 1}-01` : `${a}-${String(b + 1).padStart(2, "0")}`; }
      const giu = [pid].concat(sotto(pid).map(x => x.id));
      return mesi.map(mm => { const n = numeroDi(pid, mm);
        return { mese:mm + "-01", vpp:n ? n.vpp : null, vpg:n ? n.vpg : null, percentuale:n ? n.percentuale : null,
          linee:(n ? n.linee || [] : []).map(l => { const q = db.partners.find(x => x.codice_amway === l.codice), nl = q ? numeroDi(q.id, mm) : null;
            return { codice:l.codice, nome:q ? q.nome : null, vpg:l.vpg, percentuale:nl ? nl.percentuale : null }; }),
          personali:db.partners.filter(x => x.invitato_da === pid && String(x.invitato_il || "").slice(0, 7) === mm).length,
          nuovi_gruppo:db.partners.filter(x => x.id !== pid && giu.includes(x.id) && String(x.data_iscrizione || "").slice(0, 7) === mm
            && (db.numeri || []).some(n => n.partner_id === x.id)).length,   // 056: data di ingresso della mappa nel mese
          oltre_200:giu.filter(id => { const q = numeroDi(id, mm); return q && Number(q.vpp) > 200; }).length }; }); },
    datiCondivisi: async pid => { const io = mio(); const t = db.partners.find(p => p.id === pid);
      if(!t || pid === io.id || !vedo(io, t) || !(db.seguimi || []).some(x => x.partner_id === pid && x.condividi)) return null;
      const c = (db.numeriCl21 || []).find(x => x.partner_id === pid);
      return { cl21:c ? { app_cl21:c.app_cl21, training_day:c.training_day, convention:c.convention } : null,
        obiettivi:(db.guidaObiettivi || []).filter(x => x.partner_id === pid).map(x => ({ chiave:x.chiave, a_settimana:x.a_settimana })),
        fatti:(db.guidaFatti || []).filter(x => x.partner_id === pid).map(x => ({ chiave:x.chiave, giorno:x.giorno })) }; },
    /* 039: notifiche (solo numeri, solo propri) */
    chiaveNotifiche: async () => db.chiaveNotifiche === undefined ? "BAbcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJK" : db.chiaveNotifiche,
    salvaTelefono: async t => { const io = mio(); db.telefoni = (db.telefoni || []).filter(x => x.endpoint !== t.endpoint).concat([Object.assign({ partner_id:io.id }, t)]); salva(); },
    togliTelefono: async endpoint => { db.telefoni = (db.telefoni || []).filter(x => x.endpoint !== endpoint); salva(); },
    salvaPreviste: async righe => { const io = mio(); db.previste = (db.previste || []).filter(x => x.partner_id !== io.id)
      .concat(righe.map(r => Object.assign({ partner_id:io.id }, r))); salva(); },
    notificaProva: async () => ({ inviate:(db.telefoni || []).filter(x => x.partner_id === mio().id).length }),
    /* 036: Seguimi giorno per giorno */
    seguimi: async () => (db.seguimi || []).filter(x => x.partner_id === mio().id).map(x => ({ attivo:x.attivo, condividi:x.condividi })),
    salvaSeguimi: async r => { const io = mio(); db.seguimi = (db.seguimi || []).filter(x => x.partner_id !== io.id).concat([Object.assign({ partner_id:io.id }, r)]); salva(); },
    seguimiGiorni: async dal => (db.seguimiGiorni || []).filter(x => x.partner_id === mio().id && x.giorno >= dal).map(x => JSON.parse(JSON.stringify(x))),
    salvaSeguimiGiorno: async r => { const io = mio(); if(r.giorno > new Date().toISOString().slice(0, 10)) throw new Error("violates row-level security");
      db.seguimiGiorni = (db.seguimiGiorni || []).filter(x => !(x.partner_id === io.id && x.giorno === r.giorno)).concat([Object.assign({ partner_id:io.id }, JSON.parse(JSON.stringify(r)))]); salva(); },
    seguimiDi: async pid => { const io = mio(); const t = db.partners.find(p => p.id === pid);
      if(!t || pid === io.id || !vedo(io, t) || !(db.seguimi || []).some(x => x.partner_id === pid && x.attivo && x.condividi)) return [];
      return (db.seguimiGiorni || []).filter(x => x.partner_id === pid).map(x => ({ giorno:x.giorno, proposte:x.proposte, fatte:x.fatte, per_tipo:x.per_tipo })); },
    /* 035: la Guida */
    guidaConteggi: async mese => { const io = mio(); if(!io) throw new Error("non_autenticato"); const m = mese.slice(0, 7);
      return { personali:db.partners.filter(p => p.invitato_da === io.id && String(p.invitato_il || "").slice(0, 7) === m).length,
        nuovi_gruppo:db.partners.filter(p => p.id !== io.id && String(p.data_iscrizione || "").slice(0, 7) === m && vedo(io, p)
          && (db.numeri || []).some(n => n.partner_id === p.id)).length,   // 056: data di ingresso della mappa nel mese
        oltre_200:(db.numeri || []).filter(x => x.mese === m && x === numeroDi(x.partner_id, m) && Number(x.vpp) > 200
          && vedo(io, db.partners.find(p => p.id === x.partner_id) || {})).length,
        con_mappa:(db.numeri || []).some(x => x.mese === m && vedo(io, db.partners.find(p => p.id === x.partner_id) || {})) }; },
    numeriCl21: async () => (db.numeriCl21 || []).filter(x => x.partner_id === mio().id).map(x => Object.assign({}, x)),
    salvaNumeriCl21: async r => { const io = mio(); db.numeriCl21 = (db.numeriCl21 || []).filter(x => x.partner_id !== io.id)
      .concat([Object.assign({ partner_id:io.id }, r)]); salva(); },
    guidaObiettivi: async () => (db.guidaObiettivi || []).filter(x => x.partner_id === mio().id).map(x => Object.assign({}, x)),
    salvaGuidaObiettivo: async (chiave, n) => { const io = mio(); db.guidaObiettivi = (db.guidaObiettivi || [])
      .filter(x => !(x.partner_id === io.id && x.chiave === chiave)).concat([{ partner_id:io.id, chiave, a_settimana:n }]); salva(); },
    guidaFatti: async dal => (db.guidaFatti || []).filter(x => x.partner_id === mio().id && x.giorno >= dal).map(x => Object.assign({}, x)),
    segnaFatto: async (chiave, giorno) => { const io = mio(); if(giorno > new Date().toISOString().slice(0, 10)) throw new Error("violates row-level security");
      db.guidaFatti = (db.guidaFatti || []).concat([{ partner_id:io.id, chiave, giorno }]); salva(); },
    togliFatto: async (chiave, giorno) => { const io = mio(); db.guidaFatti = (db.guidaFatti || [])
      .filter(x => !(x.partner_id === io.id && x.chiave === chiave && x.giorno === giorno)); salva(); },
    datiAl: async (pid, mese) => { const n = numeroDi(pid, mese.slice(0, 7)); return n && n.dati_al ? [{ dati_al:n.dati_al }] : []; },
    salvaMesePassato: async a => { const io = mio(); db.ultimoImport = JSON.parse(JSON.stringify(a)); const m = a.p_mese.slice(0, 7), al = a.p_dati_al || new Date().toISOString();
      if(chiusuraPresente(io.id, m)) throw new Error("mappa_gia_presente");
      if(io.confermato_il === null && !io.is_admin) throw new Error("in_attesa");
      if(!io.codice_amway) throw new Error("codice_mancante");
      if(a.p_io.codice !== io.codice_amway) throw new Error("import_di_altri");
      let n = salvaNumero(io, io.id, m, a.p_io, al) ? 1 : 0;
      for(const r of a.p_altri){ const x = sotto(io.id).find(p => p.codice_amway === r.codice); if(x && salvaNumero(io, x.id, m, r, al)) n++; }
      salvaFoto(io, m, al, a.p_io, a.p_altri);
      salva(); return n; },
    /* come importa_mappa (033): tutto il mio gruppo, vince il report più aggiornato */
    importaMappa: async a => { const io = mio(); if(!io) throw new Error("non_autenticato");
      if(chiusuraPresente(io.id, a.p_mese.slice(0, 7))) throw new Error("mappa_gia_presente");
      db.ultimoImport = JSON.parse(JSON.stringify(a));   // per i controlli sulla privacy: cosa arriva al database
      if(io.confermato_il === null && !io.is_admin && !io.area_platino) throw new Error("in_attesa");
      const m = a.p_mese.slice(0, 7), al = a.p_dati_al && a.p_dati_al < new Date().toISOString() ? a.p_dati_al : new Date().toISOString();
      /* 048: si importa solo la propria mappa; senza codice nell'app non si importa */
      if(!io.codice_amway) throw new Error("codice_mancante");
      if(a.p_io.codice !== io.codice_amway) throw new Error("import_di_altri");
      /* 046: rifà la struttura solo la mappa del mese più recente mai importato */
      const mm = m + "-01";
      if(io.mappa_mese && mm < io.mappa_mese) throw new Error("mappa_vecchia");
      io.mappa_mese = mm;
      /* 052: nel gruppo di un Platino nascosto la mia mappa mi mette sotto il mio sponsor vero, se è nel gruppo del Platino */
      if(io.area_platino && a.p_io.sponsor){ const s2 = db.partners.find(p => p.codice_amway === a.p_io.sponsor && p.id !== io.id
          && (p.id === io.area_platino || sotto(io.area_platino).some(x => x.id === p.id)) && !sotto(io.id).some(x => x.id === p.id));
        if(s2) io.sponsor_id = s2.id; }
      /* 044b: la data di ingresso della mappa fa fede */
      if(a.p_io.ingresso) io.data_iscrizione = a.p_io.ingresso;
      let aggiunte = 0, spostate = 0, fuori = 0, numeri = 0, vecchi = 0;
      /* 035: i codici nuovi contano nel gruppo solo dal secondo import di chi importa */
      const secondo = !!io.primo_import_il; if(!io.primo_import_il) io.primo_import_il = new Date().toISOString();
      if(salvaNumero(io, io.id, m, a.p_io, al)) numeri++; else vecchi++;
      const giu = id => [id].concat(sotto(id).map(x => x.id));
      /* 049: il perimetro: una riga vale solo se il suo sponsor è chi importa, una riga già accettata o uno della mia downline */
      const validi = new Set([io.codice_amway]);
      let ignorate = 0;
      for(const r of a.p_persone){
        const mia = sotto(io.id);
        if(!r.sponsor || !(validi.has(r.sponsor) || mia.some(p => p.codice_amway === r.sponsor))){ ignorate++; continue; }
        validi.add(r.codice);
        const sp = (r.sponsor && r.sponsor !== io.codice_amway && (mia.find(p => p.codice_amway === r.sponsor) || {}).id) || io.id;
        let x = mia.filter(p => p.codice_amway === r.codice).sort((p, q) => (q.stato !== "gestito") - (p.stato !== "gestito"))[0];
        if(!x){
          if(db.partners.some(p => p.codice_amway === r.codice)) continue;
          x = { id:uid(), nome:r.nome, sponsor_id:sp, stato:"gestito", gestore_id:io.id, codice_amway:r.codice, codice_invito:codiceInvito(),
            partenza_confermata_il:new Date().toISOString(), creato_il:new Date().toISOString(), posizione_al:al, mappa_mese:mm,
            in_mappa_dal:secondo ? new Date().toISOString() : null, data_iscrizione:r.ingresso || null };
          db.partners.push(x); aggiunte++;
          if((a.p_nascondi || []).includes(r.codice) || (db.esclusi || []).some(e => e.partner_id === io.id && e.codice === r.codice))
            db.nascosti = (db.nascosti || []).concat([{ partner_id:io.id, nascosto_id:x.id }]);
        } else if(!x.mappa_mese || x.mappa_mese < mm || (x.mappa_mese === mm && (io.is_admin || !x.posizione_al || x.posizione_al <= al))){
          if(x.sponsor_id !== sp && sp !== x.id && !giu(x.id).includes(sp)){ x.sponsor_id = sp; spostate++; }
          x.posizione_al = al; x.mappa_mese = mm; x.fuori_report_dal = null; x.fuori_mappa_il = null; if(x.stato === "gestito") x.gestore_id = io.id;
          /* 050: rientra nella mappa, l'app si sblocca (051: non se l'ha bloccata un admin) */
          if(x.blocco_mappa){ if(!x.bloccato_da) x.bloccato_il = null; x.blocco_mappa = false; }
          if(x.stato === "gestito" && x.nome === "Utente riservato" && r.nome) x.nome = r.nome;
          if(r.ingresso) x.data_iscrizione = r.ingresso;
        }
        db.esclusi = (db.esclusi || []).filter(e => !(e.partner_id === io.id && e.codice === r.codice));
        if(salvaNumero(io, x.id, m, r, al)) numeri++; else vecchi++;
      }
      /* 050: chi non è più nella mappa esce dalla struttura (non lo vede più nessuno); se usa l'app gli si blocca */
      let bloccati = 0;
      for(const pid of a.p_fuori || []){ const x = db.partners.find(y => y.id === pid);
        if(!x || x.id === io.id || !vedo(io, x)) throw new Error("non_autorizzato");
        if(x.is_admin || a.p_persone.some(r => r.codice === x.codice_amway)) continue;
        if(!x.fuori_report_dal && (!x.mappa_mese || x.mappa_mese <= mm)){ x.fuori_report_dal = a.p_mese; x.fuori_mappa_il = new Date().toISOString();
          x.posizione_al = al; x.mappa_mese = mm; fuori++;
          if(x.stato !== "gestito"){ if(!x.bloccato_il){ x.blocco_mappa = true; x.bloccato_il = new Date().toISOString(); } bloccati++; } } }
      salvaFoto(io, m, al, a.p_io, a.p_persone);
      salva();
      return { ignorate, bloccati, aggiunte, spostate, fuori, aggiornati:numeri, piu_vecchi:vecchi }; },
    prossime: async () => { const io = mio(); if(!io) return [];
      return visibiliRicuciti(io).filter(p => p.prossima_qualifica).map(p => ({ partner_id:p.id, prossima_qualifica:p.prossima_qualifica })); },
    nuovaChiavePer: async pid => { if(!mio().is_admin) throw new Error("non_autorizzato"); const p = db.partners.find(x => x.id === pid);
      if(p && p.stato === "gestito" && !p.is_admin) throw new Error("mai_entrato"); p.chiave = hex();
      db.accessi = db.accessi.filter(a => a.partner_id !== pid); salva(); return p.chiave; },
    /* come nel database: il mio codice o quello di una persona che ho importato; unico tra chi usa l'app, e tra le mie importate */
    impostaCodice: async (pid, codice) => { const io = mio();
      const p = db.partners.find(x => x.id === pid);
      if(!p || !io.is_admin) throw new Error("non_autorizzato");
      if(db.partners.some(x => x.id !== pid && x.codice_amway === codice && (p.stato === "gestito" ? x.stato === "gestito" && x.gestore_id === p.gestore_id : x.stato !== "gestito")))
        throw new Error("codice_amway_usato");
      p.codice_amway = codice; salva(); return pub(p); },
    attivitaGruppo: async dal => { const io = mio(); if(!io) return [];
      const ids = new Set(visibili(io).map(p => p.id)); return db.activities.filter(a => ids.has(a.partner_id) && a.data >= dal && leggoAtt(io, a)); },
    obiettiviGruppo: async () => db.goals,
    obiettiviMeseGruppo: async () => db.mgoals,
    cambiaChiave: async () => { const p = mio(); p.chiave = hex();
      db.accessi = db.accessi.filter(a => a.partner_id !== p.id || a.user_id === session.user.id); salva(); return p.chiave; },
    /* 043: come la RLS, senza un profilo tappe e impostazioni non si leggono (l'ingresso le riceve con l'invito) */
    stages: async () => mio() ? db.stages : [],
    settings: async () => mio() ? db.settings : [],
    activities: async (pid, dal) => db.activities.filter(a => a.partner_id === pid && (a.data >= dal || ["ordine","rettifica","cliente"].includes(a.tipo))
      && leggoAtt(mio(), a)),
    /* la Lista: solo mia; i passi contano le attività e aggiornano fase ed esito, come i trigger del database */
    persone: async () => (db.persone || []).filter(x => x.proprietario === mio().id).map(x => Object.assign({}, x)),
    passi: async () => (db.passi || []).filter(x => x.proprietario === mio().id).map(x => Object.assign({}, x)),
    contattiInScadenza: async () => (db.scadenze || []).filter(x => (db.persone || []).some(p => p.id === x.persona_id && p.proprietario === mio().id)),
    nuovePersone: async righe => { db.persone = (db.persone || []).concat(righe.map(r => Object.assign({ fase:"lista", esito:null,
      proprietario:mio().id, creato_il:new Date().toISOString(), prossima_data:null, prossima_nota:null }, r))); salva(); },
    modificaPersona: async (id, campi) => { const x = (db.persone || []).find(y => y.id === id && y.proprietario === mio().id);
      /* 057: per cosa e come solo con i valori ammessi, come il check del database */
      if(campi.prossima_per != null && !["contatto", "contatto_persona", "fissare_piano", "piano", "followup", "consegna", "riordino",
        "come_trovato", "far_provare", "auguri", "altro"].includes(campi.prossima_per)) throw new Error("violates check constraint");
      if(campi.prossima_come != null && !["telefono", "whatsapp", "persona"].includes(campi.prossima_come)) throw new Error("violates check constraint");
      /* 069: l'avviso al massimo 7 giorni prima (-1 = nessun avviso) */
      if(campi.prossima_avviso != null && !(Number.isInteger(campi.prossima_avviso) && campi.prossima_avviso >= -1 && campi.prossima_avviso <= 10080))
        throw new Error("violates check constraint");
      if(x) Object.assign(x, campi); salva(); },
    cancellaPersona: async id => { db.persone = db.persone.filter(y => !(y.id === id && y.proprietario === mio().id));
      db.passi = (db.passi || []).filter(y => y.persona_id !== id);
      (db.inviti || []).forEach(y => { if(y.persona_id === id) y.persona_id = null; });
      const ord = (db.ordini || []).filter(y => y.persona_id === id).map(y => y.id);
      db.ordini = (db.ordini || []).filter(y => y.persona_id !== id); db.righe = (db.righe || []).filter(y => !ord.includes(y.ordine_id)); db.pc = (db.pc || []).filter(y => y.persona_id !== id); salva(); },
    /* le cerchie (053, 054 Lista o Clienti): solo mie, nome unico (senza maiuscole e spazi ai bordi), una persona in più cerchie */
    cerchie: async () => (db.cerchie || []).filter(x => x.proprietario === mio().id).map(x => ({ id:x.id, nome:x.nome, tipo:x.tipo || "lista", creato_il:x.creato_il })),
    personeCerchie: async () => (db.pc || []).filter(x => x.proprietario === mio().id).map(x => ({ persona_id:x.persona_id, cerchia_id:x.cerchia_id })),
    nuovaCerchia: async (id, nome, tipo) => { const k = nome.trim().toLowerCase(); tipo = tipo || "lista";
      if(!["lista", "clienti"].includes(tipo)) throw new Error("violates check constraint");
      if((db.cerchie || []).some(x => x.proprietario === mio().id && (x.tipo || "lista") === tipo && x.nome.trim().toLowerCase() === k)) throw new Error("duplicate key value violates unique constraint");
      db.cerchie = (db.cerchie || []).concat([{ id, nome, tipo, proprietario:mio().id, creato_il:new Date().toISOString() }]); salva(); },
    rinominaCerchia: async (id, nome) => { const x = (db.cerchie || []).find(y => y.id === id && y.proprietario === mio().id);
      if(x) x.nome = nome; salva(); },
    cancellaCerchia: async id => { db.cerchie = (db.cerchie || []).filter(y => !(y.id === id && y.proprietario === mio().id));
      db.pc = (db.pc || []).filter(y => y.cerchia_id !== id); salva(); },
    inCerchia: async righe => { for(const r of righe){
        const pe = (db.persone || []).find(y => y.id === r.persona_id && y.proprietario === mio().id);
        const c = (db.cerchie || []).find(y => y.id === r.cerchia_id && y.proprietario === mio().id);
        if(!pe || !c) throw new Error("new row violates row-level security policy");
        if((db.pc || []).some(y => y.persona_id === r.persona_id && y.cerchia_id === r.cerchia_id)) throw new Error("duplicate key value violates unique constraint"); }
      db.pc = (db.pc || []).concat(righe.map(r => ({ persona_id:r.persona_id, cerchia_id:r.cerchia_id, proprietario:mio().id }))); salva(); },
    fuoriCerchia: async (persona, cerchia) => { db.pc = (db.pc || []).filter(y => !(y.persona_id === persona && y.cerchia_id === cerchia && y.proprietario === mio().id)); salva(); },
    nuoviPassi: async righe => {
      for(const r of righe){
        const pe = (db.persone || []).find(y => y.id === r.persona_id);
        if(!pe || pe.proprietario !== mio().id) throw new Error("non_autorizzato");
        /* come il check del database (061: anche «senza_risposta») */
        if(r.esito != null && !["partner", "cliente", "non_ora", "no", "senza_risposta"].includes(r.esito)) throw new Error("violates check constraint");
        const t = r.tipo === "contatto" ? "contatto" : r.tipo === "piano" ? "piano" : r.tipo === "chiusura" && r.esito === "cliente" ? "cliente" : null;
        const passo = Object.assign({ proprietario:pe.proprietario, creato_il:new Date().toISOString() + Math.random(), attivita_id:null }, r);
        if(t && !r.importato){ const a = { id:uid(), partner_id:pe.proprietario, tipo:t, quantita:1, data:r.data, inserito_da:pe.proprietario, inserito_il:new Date().toISOString() };
          db.activities.push(a); passo.attivita_id = a.id; }
        db.passi = (db.passi || []).concat([passo]);
        /* 070/071: i passi precedenti che mancano si spuntano da soli (invito → contatto; piano → contatto, invito; follow-up e
           chiusura come Partner → contatto, invito, piano), non importati; segnati in automatico, collegati al passo che li crea
           (segnato_con), con la sua data e un istante prima; contatto e piano contano l'attività, l'invito no */
        const prima = r.importato ? null : r.tipo === "invito" ? ["contatto"] : r.tipo === "piano" ? ["contatto", "invito"]
          : r.tipo === "followup" || (r.tipo === "chiusura" && r.esito === "partner") ? ["contatto", "invito", "piano"] : null;
        if(prima){
          const base = Date.parse(passo.creato_il.slice(0, 24)) || Date.now();
          prima.forEach((tipo, k) => {
            if(db.passi.some(y => y.persona_id === pe.id && y.tipo === tipo)) return;
            const auto = { id:uid(), persona_id:pe.id, proprietario:pe.proprietario, tipo, data:r.data, come:null, reazione:null, esito:null, nota:null,
              importato:false, segnato_con:passo.id, attivita_id:null, creato_il:new Date(base - (prima.length - k)).toISOString() + "0" };
            if(tipo !== "invito"){ const a = { id:uid(), partner_id:pe.proprietario, tipo, quantita:1, data:r.data, inserito_da:pe.proprietario, inserito_il:new Date().toISOString() };
              db.activities.push(a); auto.attivita_id = a.id; }
            db.passi.push(auto);
          });
        }
        ricalcolaPersona(pe);
      }
      salva(); },
    cancellaPasso: async id => { const x = (db.passi || []).find(y => y.id === id);
      if(!x) return;
      /* 070/071: con il passo se ne vanno anche i passi automatici collegati, con le loro attività */
      const via = db.passi.filter(y => y.id === id || (y.segnato_con && y.segnato_con === id));
      db.passi = db.passi.filter(y => !via.includes(y));
      const att = via.map(y => y.attivita_id).filter(Boolean);
      if(att.length) db.activities = db.activities.filter(a => !att.includes(a.id));
      ricalcolaPersona(db.persone.find(y => y.id === x.persona_id)); salva(); },
    invitiTarget: async () => (db.inviti || []).filter(x => x.proprietario === mio().id).map(x => Object.assign({}, x)),
    nuovoInvito: async r => { if((db.inviti || []).some(x => x.id === r.id)) throw new Error("duplicate key value violates unique constraint");
      db.inviti = (db.inviti || []).concat([Object.assign({ proprietario:mio().id, bloccato:false, risposte:null, risposto_il:null,
        persona_id:null, archiviato:false, creato_il:new Date().toISOString() }, r)]); salva(); },
    aggiornaInvito: async (id, campi) => { const x = (db.inviti || []).find(y => y.id === id && y.proprietario === mio().id);
      if(!x) return; if(campi.risposte) x.risposto_il = new Date().toISOString(); Object.assign(x, campi); salva(); },
    cancellaInvito: async id => { db.inviti = (db.inviti || []).filter(y => !(y.id === id && y.proprietario === mio().id)); salva(); },
    invitoTargetAperto: async id => { const x = (db.inviti || []).find(y => y.id === id);
      return !x ? "sconosciuto" : x.bloccato ? "bloccato" : x.risposte ? "usato" : x.scade && x.scade < new Date().toISOString().slice(0, 10) ? "scaduto" : "ok"; },
    ordini: async () => (db.ordini || []).filter(x => x.proprietario === mio().id).map(x => Object.assign({}, x)),
    righeOrdini: async () => (db.righe || []).filter(x => x.proprietario === mio().id).map(x => Object.assign({}, x)),
    listino: async () => { if(!mio()) throw new Error("non_autenticato"); return (db.listino || []).map(x => Object.assign({}, x)).sort((a, b) => a.nome < b.nome ? -1 : 1); },
    salvaListino: async righe => { const io = mio(); if(!io || !io.is_admin) throw new Error("new row violates row-level security policy");
      for(const r of righe){ db.listino = (db.listino || []).filter(x => x.codice !== r.codice).concat([Object.assign({}, r)]); } salva(); },
    durate: async () => (db.durate || []).filter(x => x.proprietario === mio().id).map(x => ({ codice:x.codice, giorni:x.giorni })),
    nuovoOrdine: async r => { const pe = (db.persone || []).find(y => y.id === r.persona_id);
      if(!pe || pe.proprietario !== mio().id) throw new Error("non_autorizzato");
      db.ordini = (db.ordini || []).concat([Object.assign({ proprietario:pe.proprietario, consegnato:null, pagato:null, verificato:null, creato_il:new Date().toISOString() + Math.random() }, r)]); salva(); },
    nuoviOrdini: async righe => { for(const r of righe){ const pe = (db.persone || []).find(y => y.id === r.persona_id);
      if(!pe || pe.proprietario !== mio().id) throw new Error("non_autorizzato");
      if(r.numero_amway && (db.ordini || []).some(y => y.proprietario === pe.proprietario && y.numero_amway === r.numero_amway)) throw new Error("duplicate key value");
      db.ordini = (db.ordini || []).concat([Object.assign({ proprietario:pe.proprietario, consegnato:null, pagato:null, verificato:null, creato_il:new Date().toISOString() + Math.random() }, r)]); } salva(); },
    nuoveRighe: async righe => { for(const r of righe){ const o = (db.ordini || []).find(y => y.id === r.ordine_id);
      if(!o || o.proprietario !== mio().id) throw new Error("non_autorizzato");
      db.righe = (db.righe || []).concat([Object.assign({ proprietario:o.proprietario }, r)]); } salva(); },
    aggiornaOrdine: async (id, campi) => { const o = (db.ordini || []).find(y => y.id === id && y.proprietario === mio().id); if(o) Object.assign(o, campi); salva(); },
    cancellaRighe: async ordineId => { db.righe = (db.righe || []).filter(y => y.ordine_id !== ordineId); salva(); },
    cancellaOrdine: async id => { db.ordini = (db.ordini || []).filter(y => y.id !== id); db.righe = (db.righe || []).filter(y => y.ordine_id !== id); salva(); },
    salvaDurata: async (codice, giorni) => { db.durate = (db.durate || []).filter(y => !(y.proprietario === mio().id && y.codice === codice))
      .concat([{ proprietario:mio().id, codice, giorni }]); salva(); },
    /* 060: i numeri della partenza (solo numeri e date) e la × dei nuovi in partenza */
    /* 067: le caselle della strategia, come nel database: solo mie; 3 caselle (20 da Argento in su); «Persona che aiuti»
       solo nella mia downline; «Nuovo in profondità» solo per una mia linea frontale; creato_il riparte se la casella cambia */
    caselle: async () => { const io = mio(); if(!io) throw new Error("non_autenticato"); if(db.senzaCaselle) throw new Error("relation does not exist");
      return (db.caselle || []).filter(x => x.partner_id === io.id).sort((a, b) => a.posizione - b.posizione).map(x => Object.assign({}, x, { partner_id:undefined })); },
    salvaCaselle: async righe => { const io = mio(); if(!io) throw new Error("non_autenticato"); if(db.senzaCaselle) throw new Error("relation does not exist");
      const ord = k => (db.stages.find(x => x.chiave === k) || {}).ordine || 0;
      const max = ord(io.qualifica_iniziale) >= ord("argento") || Number(io.percentuale_iniziale) >= 21
        || (db.numeri || []).some(n => n.partner_id === io.id && Number(n.percentuale) >= 21) ? 20 : 3;
      for(const r of righe){
        const p = r.persona_id && db.partners.find(x => x.id === r.persona_id), l = r.linea_id && db.partners.find(x => x.id === r.linea_id);
        if(!(r.posizione >= 1 && r.posizione <= max)) throw new Error("new row violates row-level security policy");
        if(!["aiuta", "profondita", "nuova_linea", "libera"].includes(r.tipo) || (r.tipo === "aiuta") !== !!r.persona_id || (r.tipo === "profondita") !== !!r.linea_id)
          throw new Error("violates check constraint");
        if(r.tipo === "aiuta" && (!p || p.id === io.id || !vedo(io, p))) throw new Error("new row violates row-level security policy");
        if(r.tipo === "profondita" && (!l || l.sponsor_id !== io.id || !vedo(io, l))) throw new Error("new row violates row-level security policy");
      }
      const ora = new Date().toISOString();
      for(const r of righe){
        const v = (db.caselle || []).find(x => x.partner_id === io.id && x.posizione === r.posizione);
        const nuova = { partner_id:io.id, posizione:r.posizione, tipo:r.tipo, persona_id:r.persona_id || null, linea_id:r.linea_id || null,
          creato_il:v && v.tipo === r.tipo && v.persona_id === (r.persona_id || null) && v.linea_id === (r.linea_id || null) ? v.creato_il : ora };
        db.caselle = (db.caselle || []).filter(x => x !== v).concat([nuova]);
      }
      salva(); return null; },
    togliCaselleDa: async n => { const io = mio(); if(!io) throw new Error("non_autenticato"); if(db.senzaCaselle) throw new Error("relation does not exist");
      db.caselle = (db.caselle || []).filter(x => !(x.partner_id === io.id && x.posizione > n)); salva(); return null; },
    /* 078: le linee nascoste dallo schema «La tua struttura reale», come nel database: solo mie, solo mie linee frontali che
       vedo; la scelta si cancella da sola se la linea esce dalla mappa o cambia sponsor (qui: alla lettura) */
    lineeNascoste: async () => { const io = mio(); if(!io) throw new Error("non_autenticato");
      const prima = (db.lineeNascoste || []).length;
      db.lineeNascoste = (db.lineeNascoste || []).filter(x => { const p = db.partners.find(y => y.id === x.persona_id);
        return p && !p.fuori_report_dal && p.sponsor_id === x.partner_id; });
      if(db.lineeNascoste.length !== prima) salva();
      return db.lineeNascoste.filter(x => x.partner_id === io.id).map(x => ({ persona_id:x.persona_id })); },
    nascondiLinea: async id => { const io = mio(); if(!io) throw new Error("non_autenticato");
      const p = db.partners.find(x => x.id === id);
      if(!p || p.id === io.id || p.sponsor_id !== io.id || p.fuori_report_dal || !vedo(io, p)) throw new Error("new row violates row-level security policy");
      if((db.lineeNascoste || []).some(x => x.partner_id === io.id && x.persona_id === id)) throw new Error("duplicate key value violates unique constraint");
      db.lineeNascoste = (db.lineeNascoste || []).concat([{ partner_id:io.id, persona_id:id, nascosta_il:new Date().toISOString() }]); salva(); return null; },
    mostraLinea: async id => { const io = mio(); if(!io) throw new Error("non_autenticato");
      db.lineeNascoste = (db.lineeNascoste || []).filter(x => !(x.partner_id === io.id && x.persona_id === id)); salva(); return null; },
    partenze: async pid => { const io = mio(); if(!io) throw new Error("non_autenticato");
      if(pid){ const t = db.partners.find(p => p.id === pid); if(!t || (!vedo(io, t) && t.invitato_da !== io.id)) throw new Error("non_autorizzato"); }
      const somma = (id, tipi, campo, dal) => (db.activities || []).filter(a => a.partner_id === id && tipi.includes(a.tipo) && (!dal || a.data >= dal))
        .reduce((t, a) => t + (Number(a[campo]) || 0), 0);
      return db.partners.filter(p => p.stato !== "gestito" && (pid ? p.id === pid : p.invitato_da === io.id)).map(p => ({
        id:p.id, nome:p.nome, stato:p.stato, data_iscrizione:p.data_iscrizione || null, ingresso:String(p.privacy_accettata_il || p.creato_il || "").slice(0, 10),
        incontro_sponsor:p.incontro_sponsor || null, partenza_completata_il:p.partenza_completata_il || null, punto_upline:p.punto_upline || null,
        punto_upline_fatto:p.punto_upline_fatto || null, ha_perche:(db.obiettivi || []).some(o => o.partner_id === p.id && String(o.perche || "").trim()),
        nomi_lista:(db.persone || []).filter(x => x.proprietario === p.id && x.esito !== "cliente").length,
        /* 073: i VP del primo ordine salvato (la prima mappa con VP dal mese di iscrizione) */
        vp_dal_ingresso:vedoPrimoOrdine(io, p) ? (o => o ? Number(o.vpp) : null)(primoOrdine(p.id)) : null, contatti:somma(p.id, ["contatto"], "quantita"),
        invitati:(db.passi || []).filter(x => x.proprietario === p.id && x.tipo === "invito").length, piani:somma(p.id, ["piano"], "quantita"),
        clienti:somma(p.id, ["cliente"], "quantita"), ha_gruppo:db.partners.some(f => f.sponsor_id === p.id),
        mappa_importata:(db.numeri || []).some(n => n.visto_da === p.id), invitato_da_me:p.invitato_da === io.id, altra_linea:altraLinea(io, p),
        /* 079: il percorso lo decide la qualifica dichiarata («Inizio»), come inizia_nuovo nel database */
        inizia_nuovo:!p.is_admin && !(p.qualifica_iniziale && !["primo_ordine", "primi_clienti"].includes(p.qualifica_iniziale)) && !(Number(p.percentuale_iniziale) > 0) })); },
    /* 073/074: il primo ordine salvato: mio, di chi vedo e di chi ho invitato (se la mappa non l'ha messo in un'altra linea) */
    primiOrdini: async () => { const io = mio(); if(!io) return [];
      const ids = new Set(visibili(io).map(p => p.id).concat(db.partners.filter(p => p.invitato_da === io.id && vedoPrimoOrdine(io, p)).map(p => p.id)));
      const out = [...ids].map(primoOrdine).filter(Boolean).map(o => Object.assign({}, o)); salva(); return out; },
    /* 064: solo gli id dei nuovi con il primo ordine confermato che la mappa non mostra ancora */
    ordiniInAttesa: async pid => { const io = mio(); if(!io) throw new Error("non_autenticato");
      if(pid){ const t = db.partners.find(p => p.id === pid); if(!t || (!vedo(io, t) && t.invitato_da !== io.id)) throw new Error("non_autorizzato"); }
      return db.partners.filter(p => p.stato !== "gestito" && (pid ? p.id === pid : p.invitato_da === io.id) && vedoPrimoOrdine(io, p)).filter(p => {
        const dal = String(p.data_iscrizione || "2000-01-01").slice(0, 10);
        return (db.ordiniMiei || []).some(o => o.proprietario === p.id && o.stato === "confermato" && !o.persona_id && String(o.data || "") >= dal)
          && !(db.numeri || []).some(n => n.partner_id === p.id && n.mese >= dal.slice(0, 7) && Number(n.vpp) > 0); }).map(p => ({ id:p.id })); },
    partenzaTolti: async () => (db.partenzaTolti || []).filter(x => x.partner_id === (mio() || {}).id).map(x => ({ nuovo_id:x.nuovo_id, fase:x.fase })),
    togliPartenza: async (nuovo_id, fase) => { const io = mio();
      db.partenzaTolti = (db.partenzaTolti || []).filter(x => !(x.partner_id === io.id && x.nuovo_id === nuovo_id)).concat([{ partner_id:io.id, nuovo_id, fase }]); salva(); },
    rimettiPartenza: async nuovo_id => { const io = mio(); db.partenzaTolti = (db.partenzaTolti || []).filter(x => !(x.partner_id === io.id && x.nuovo_id === nuovo_id)); salva(); },
    /* 082: «I miei nuovi»: righe solo di chi segue; si segue solo la propria downline (o chi si è invitato), mai sé stessi */
    nuoviSeguiti: async () => { const io = mio(); if(!io) throw new Error("non_autenticato");
      return (db.nuoviSeguiti || []).filter(x => x.seguito_da === io.id).map(x => { const c = Object.assign({}, x); delete c.seguito_da; return c; }); },
    seguiNuovo: async partner_id => { const io = mio(); if(!io) throw new Error("non_autenticato");
      const p = db.partners.find(x => x.id === partner_id);
      if(!p || p.id === io.id || !(vedo(io, p) || p.invitato_da === io.id)) throw new Error("non_autorizzato");
      if((db.nuoviSeguiti || []).some(x => x.seguito_da === io.id && x.partner_id === partner_id)) throw new Error("duplicate key");
      db.nuoviSeguiti = (db.nuoviSeguiti || []).concat([{ seguito_da:io.id, partner_id, dal:new Date().toISOString(), tolto_il:null,
        perche:null, perche_nota:null, incontro:null, lista:null, piano:null, cliente:null }]); salva(); },
    aggiornaNuovo: async (partner_id, campi) => { const io = mio(); if(!io) throw new Error("non_autenticato");
      const r = (db.nuoviSeguiti || []).find(x => x.seguito_da === io.id && x.partner_id === partner_id);
      /* 084: la nota del perché, al massimo 300 caratteri e solo con il segno */
      if("perche_nota" in campi && campi.perche_nota != null && String(campi.perche_nota).length > 300) throw new Error("check constraint");
      if(r && ("perche" in campi ? campi.perche : r.perche) == null && ("perche_nota" in campi ? campi.perche_nota : r.perche_nota) != null) throw new Error("check constraint");
      if(r) Object.keys(campi).filter(k => ["tolto_il", "perche", "perche_nota", "incontro", "lista", "piano", "cliente"].includes(k)).forEach(k => { r[k] = campi[k]; });
      salva(); },
    /* 088: Experience è accesa per me? Come nel database: spenta per tutti, salvo chi è in db.experience (id dei partner) o
       con l'interruttore generale (settings «experience_per_tutti») */
    experienceAttiva: async () => { const io = mio();
      return !!io && ((db.experience || []).includes(io.id) || (db.settings || []).some(s => s.chiave === "experience_per_tutti" && s.valore === true)); },
    /* 089: gli inviti di Experience, come nel database: solo miei, uno per persona, 30 al giorno. 094: le persone stanno in
       db.expPersone, mai nella Lista; l'invio segna solo la data */
    experiencePersone: async () => { const io = mio(); if(!io) throw new Error("non_autenticato"); return (db.expPersone || []).filter(x => x.proprietario === io.id).map(x => Object.assign({}, x)); },
    experienceModifica: async (id, campi) => { const io = mio(), x = io && (db.expPersone || []).find(y => y.id === id && y.proprietario === io.id);
      if("nome" in campi && !String(campi.nome || "").trim()) throw new Error("violates check constraint"); if(x) Object.assign(x, campi, { aggiornato_il:new Date().toISOString() }); salva(); },
    experienceTogli: async id => { const io = mio(), inv = (db.expInviti || []).filter(i => i.persona_id === id).map(i => i.id); if(!io || !(db.expPersone || []).some(x => x.id === id && x.proprietario === io.id)) return;
      db.expPersone = db.expPersone.filter(x => x.id !== id); db.expInviti = (db.expInviti || []).filter(i => i.persona_id !== id);
      db.expRisposte = (db.expRisposte || []).filter(r => r.persona_id !== id); db.expRisposte.forEach(r => { if(inv.includes(r.invito_id)) r.invito_id = null; }); salva(); },
    experienceInviti: async () => { const io = mio(); if(!io) throw new Error("non_autenticato");
      return (db.expInviti || []).filter(x => x.proprietario === io.id && (db.expPersone || []).some(p => p.id === x.persona_id)).map(x => { const c = Object.assign({}, x); delete c.proprietario; return c; }); },
    /* 090: chi ha finito, e «L'ho aperto io» finché nessuno ha risposto */
    experienceRisposte: async () => { const io = mio(); if(!io) throw new Error("non_autenticato");
      return (db.expRisposte || []).filter(x => x.proprietario === io.id && (db.expPersone || []).some(p => p.id === x.persona_id)).map(x => Object.assign({ girato:false, visto_il:null }, x,
        { proprietario:undefined, invito_id:(db.expInviti || []).some(i => i.id === x.invito_id && db.expPersone.some(p => p.id === i.persona_id)) ? x.invito_id : null })); },
    /* 093, 094: unire una persona arrivata dal link girato a una che c'era già in Experience */
    experienceUnisci: async (da, a) => { const io = mio(), l = db.expPersone || [], x = io && l.find(p => p.id === da && p.proprietario === io.id), y = io && l.find(p => p.id === a && p.proprietario === io.id);
      if(!x || !y || x === y || !(await window.GROWUP_API.experienceAttiva())) throw new Error("non_autorizzato");
      if(!(db.expRisposte || []).some(r => r.persona_id === da && r.girato && !r.gia_in_lista)) throw new Error("experience_non_si_unisce");
      db.expRisposte.forEach(r => { if(r.persona_id === da){ r.persona_id = a; r.gia_in_lista = true; r.visto_il = r.visto_il || new Date().toISOString(); } }); (db.expInviti || []).forEach(i => { if(i.persona_id === da) i.persona_id = a; });
      for(const k of ["contatto", "social", "origine", "fonte"]) y[k] = y[k] || x[k] || null;
      y.note = [y.note, x.note].filter(Boolean).join("\n") || null; db.expPersone = l.filter(p => p !== x); salva(); },
    /* 091: «Fatto» su chi è arrivato dal link girato */
    experienceVisto: async id => { const io = mio(), x = io && (db.expRisposte || []).find(y => y.id === id && y.proprietario === io.id && y.girato);
      if(!x) throw new Error("non_autorizzato"); x.visto_il = x.visto_il || new Date().toISOString(); salva(); },
    experienceRiapri: async id => { const io = mio(), x = io && (db.expInviti || []).find(y => y.id === id && y.proprietario === io.id);
      if(!x) throw new Error("non_autorizzato"); if((db.expRisposte || []).some(y => y.invito_id === id && !y.girato)) throw new Error("experience_ha_risposto");
      x.aperto_il = null; salva(); },
    experienceCrea: async (persona, nome, firma, numero) => { const io = mio(); if(!io) throw new Error("non_autenticato");
      if(!(await window.GROWUP_API.experienceAttiva())) throw new Error("non_autorizzato");
      if(!String(firma || "").trim() || firma.trim().length > 40) throw new Error("firma_mancante");
      if(numero != null && !/^[1-9]\d{7,14}$/.test(numero)) throw new Error("numero_non_valido");
      let p = null;
      if(persona){ p = (db.expPersone || []).find(x => x.id === persona && x.proprietario === io.id); if(!p) throw new Error("non_autorizzato");
        const gia = (db.expInviti || []).find(x => x.persona_id === persona); if(gia) return gia.id; }
      else if(!String(nome || "").trim()) throw new Error("nome_mancante");
      if((db.expInviti || []).filter(x => x.proprietario === io.id && Date.now() - Date.parse(x.creato_il) < 864e5).length >= 30) throw new Error("experience_troppi_inviti");
      if(!p){ p = { id:crypto.randomUUID(), proprietario:io.id, nome:nome.trim(), contatto:null, social:null, fonte:null, origine:null, note:null, creato_il:new Date().toISOString(), aggiornato_il:new Date().toISOString() }; db.expPersone = (db.expPersone || []).concat([p]); }
      const x = { id:crypto.randomUUID(), proprietario:io.id, persona_id:p.id, codice:hex(), saluto:p.nome.trim().split(/\s+/)[0].slice(0, 40), firma:firma.trim(), numero:numero || null, segno:hex().slice(0, 16),
        creato_il:new Date().toISOString(), inviato_il:null };
      db.expInviti = (db.expInviti || []).concat([x]); salva(); return x.id; },
    /* 095: il numero cambiato o tolto, negli inviti fatti con quello */
    experienceNumero: async (vecchio, nuovo) => { const io = mio(); if(!io || !(await window.GROWUP_API.experienceAttiva())) throw new Error("non_autorizzato");
      if(nuovo != null && !/^[1-9]\d{7,14}$/.test(nuovo)) throw new Error("numero_non_valido");
      (db.expInviti || []).forEach(x => { if(x.proprietario === io.id && x.numero === vecchio) x.numero = nuovo; }); salva(); },
    experienceInviato: async id => { const io = mio(), x = io && (db.expInviti || []).find(y => y.id === id && y.proprietario === io.id);
      if(!x || !(await window.GROWUP_API.experienceAttiva())) throw new Error("non_autorizzato");
      if(x.inviato_il) return;
      x.inviato_il = new Date().toISOString();
      salva(); },
    experienceSaluto: async (id, saluto) => { const io = mio(), x = io && (db.expInviti || []).find(y => y.id === id && y.proprietario === io.id);
      if(!String(saluto || "").trim() || saluto.length > 40) throw new Error("violates check constraint"); if(x) x.saluto = saluto; salva(); },
    /* 083: «Ha pagato l'iscrizione»: la vedono la persona, lo sponsor e l'upline (vedo); la segnano e la tolgono solo sponsor e
       upline (vedo, mai sé stessi); chi e quando li mette il database */
    iscrizioniPagate: async () => { const io = mio(); if(!io) throw new Error("non_autenticato");
      return (db.iscrizioniPagate || []).filter(x => vedo(io, db.partners.find(p => p.id === x.partner_id) || {})).map(x => Object.assign({}, x)); },
    segnaIscrizione: async partner_id => { const io = mio(); if(!io) throw new Error("non_autenticato");
      const p = db.partners.find(x => x.id === partner_id);
      if(!p || p.id === io.id || !vedo(io, p)) throw new Error("new row violates row-level security policy");
      if((db.iscrizioniPagate || []).some(x => x.partner_id === partner_id)) throw new Error("duplicate key");
      db.iscrizioniPagate = (db.iscrizioniPagate || []).concat([{ partner_id, segnata_da:io.id, segnata_il:new Date().toISOString() }]); salva(); },
    annullaIscrizione: async partner_id => { const io = mio(); if(!io) throw new Error("non_autenticato");
      const p = db.partners.find(x => x.id === partner_id);
      if(p && p.id !== io.id && vedo(io, p)) db.iscrizioniPagate = (db.iscrizioniPagate || []).filter(x => x.partner_id !== partner_id); salva(); },
    /* 085: i «Fatto» della scheda Oggi: righe solo di chi segna; si segna solo la propria downline (o chi si è invitato), mai
       sé stessi; il motivo solo dall'elenco fisso; si cambia solo il giorno */
    oggiFatti: async () => { const io = mio(); if(!io) throw new Error("non_autenticato");
      return (db.oggiFatti || []).filter(x => x.segnato_da === io.id).map(x => { const c = Object.assign({}, x); delete c.segnato_da; return c; }); },
    segnaOggiFatto: async r => { const io = mio(); if(!io) throw new Error("non_autenticato");
      const p = db.partners.find(x => x.id === r.partner_id);
      if(!p || p.id === io.id || !(vedo(io, p) || p.invitato_da === io.id)) throw new Error("new row violates row-level security policy");
      if(!MOTIVI_FATTO.test(r.motivo || "") || !["fatto", "visto"].includes(r.cosa) || !/^\d{4}-\d{2}-\d{2}$/.test(r.giorno || "")) throw new Error("check constraint");
      if((db.oggiFatti || []).some(x => x.segnato_da === io.id && x.partner_id === r.partner_id && x.motivo === r.motivo && x.cosa === r.cosa)) throw new Error("duplicate key");
      db.oggiFatti = (db.oggiFatti || []).concat([{ segnato_da:io.id, partner_id:r.partner_id, motivo:r.motivo, cosa:r.cosa, giorno:r.giorno }]); salva(); },
    cambiaOggiFatto: async r => { const io = mio(); if(!io) throw new Error("non_autenticato");
      const x = (db.oggiFatti || []).find(x => x.segnato_da === io.id && x.partner_id === r.partner_id && x.motivo === r.motivo && x.cosa === r.cosa);
      if(x) x.giorno = r.giorno; salva(); },
    togliOggiFatto: async r => { const io = mio(); if(!io) throw new Error("non_autenticato");
      db.oggiFatti = (db.oggiFatti || []).filter(x => !(x.segnato_da === io.id && x.partner_id === r.partner_id && x.motivo === r.motivo && x.cosa === r.cosa)); salva(); },
    numeriPersone: async pid => { const io = mio(), t = db.partners.find(p => p.id === pid);
      if(!t || !vedo(io, t)) throw new Error("non_autorizzato");
      const l = (db.persone || []).filter(x => x.proprietario === pid), m = new Date().toISOString().slice(0, 7);
      return { in_lista:l.filter(x => !x.esito && x.fase === "lista").length, in_corso:l.filter(x => !x.esito && x.fase !== "lista").length,
        piani_mese:(db.passi || []).filter(x => x.proprietario === pid && x.tipo === "piano" && x.data.slice(0, 7) === m).length,
        si_mese:(db.passi || []).filter(x => x.proprietario === pid && x.tipo === "chiusura" && ["partner", "cliente"].includes(x.esito) && x.data.slice(0, 7) === m).length,
        partner_mese:(db.passi || []).filter(x => x.proprietario === pid && x.tipo === "chiusura" && x.esito === "partner" && x.data.slice(0, 7) === m).length,
        clienti_mese:(db.passi || []).filter(x => x.proprietario === pid && x.tipo === "chiusura" && x.esito === "cliente" && x.data.slice(0, 7) === m).length,
        clienti:l.filter(x => x.esito === "cliente" && !x.non_compra).length, totale:l.length }; },
    addActivity: async row => { if(["ordine", "rettifica"].includes(row.tipo)) throw new Error("new row violates row-level security policy");
      const r = Object.assign({ id:uid(), inserito_il:new Date().toISOString(), inserito_da:mio().id }, row); db.activities.push(r); salva(); return r; },
    deleteActivity: async id => { db.activities = db.activities.filter(a => a.id !== id); salva(); },
    lastGoal: async (pid, fino) => db.goals.filter(g => g.partner_id === pid && g.settimana <= fino).sort((a,b) => a.settimana < b.settimana ? 1 : -1).slice(0,1),
    saveGoal: async row => { db.goals = db.goals.filter(g => !(g.partner_id === row.partner_id && g.settimana === row.settimana)); db.goals.push(row); salva(); return row; },
    lastMonthGoal: async (pid, fino) => db.mgoals.filter(g => g.partner_id === pid && g.mese <= fino).sort((a,b) => a.mese < b.mese ? 1 : -1).slice(0,1),
    saveMonthGoal: async row => { db.mgoals = db.mgoals.filter(g => !(g.partner_id === row.partner_id && g.mese === row.mese)); db.mgoals.push(row); salva(); return row; }
  };
})();
