/* Experience: la pagina di chi riceve l'invito.
   L'indirizzo ha solo un codice: …/invito/#<32 caratteri>; nel QR c'è in più il segno (095), …#<codice>.<16 caratteri>, che la pagina toglie. La pagina parla con il database senza accesso, con la sola chiave
   pubblica e solo con tre funzioni (migrazioni 090 e 091): experience_apri, experience_entra (nome e contatti di chi ha
   ricevuto il link da un'altra persona, con il consenso) e experience_rispondi. Le risposte partono solo con «Concludi»; prima restano su questo telefono, così riaprendo si continua da dove si era.
   Senza salvare niente si guarda ancora con …/invito/#prova (chi è stato invitato) e …/invito/#prova-girato (chi ha ricevuto il
   link da un'altra persona), con nomi di esempio.
   Regole: ogni testo entra come testo (textContent), mai come HTML; questa pagina sta sullo stesso sito dell'app e non legge né
   scrive le sue chiavi «growup-team.*» né la sua sessione. Usa solo «experience.miei» (la scrive l'app: gli inviti di chi usa
   questo telefono, per mostrare un'anteprima senza segnare «aperto») e «experience.invito.<codice>» (il percorso di chi risponde).
   I testi delle domande sono quelli del PDF, identici. */
"use strict";
(function(){

const DOMANDE = [
  { foto:1, sopra:"Le tue scelte quotidiane", titolo:"Quanto valore dai alle tue scelte?",
    testo:"Dal risveglio alla sera, ci prendiamo cura di noi, delle persone che amiamo e della casa. Sono piccoli gesti che si ripetono ogni giorno. E se potessimo scegliere con maggiore consapevolezza?",
    chiedo:"Quando acquisti i prodotti che utilizzi ogni giorno, quanto sei aperto a valutare nuove alternative?",
    aiuto:"Scegli la risposta che senti più vicina a te.", max:1,
    scelte:["Sono abituato ai prodotti che utilizzo.", "Ogni tanto mi piace provare qualcosa di nuovo.",
      "Sono sempre interessato a conoscere alternative migliori.", "Sto cercando un modo per migliorare i miei acquisti."] },
  { foto:2, sopra:"Dietro ogni prodotto", titolo:"La qualità fa la differenza.",
    testo:"L’azienda che ti invito a conoscere sviluppa prodotti per le esigenze quotidiane, con attenzione alla ricerca, alla qualità e al loro utilizzo. Comprendere ciò che scegliamo ci aiuta a valutare meglio il suo valore.",
    chiedo:"Quando scegli un prodotto, quali aspetti sono più importanti per te?",
    aiuto:"Scegli al massimo due risposte.", max:2,
    scelte:["La qualità", "L’efficacia e i risultati", "Il prezzo", "Gli ingredienti e la composizione", "La fiducia in chi lo produce", "La durata del prodotto"] },
  { foto:3, sopra:"Le tue esigenze", titolo:"Tutto ciò di cui hai già bisogno.",
    testo:"Dal benessere alla cura di sé, dai gesti di bellezza alla casa: esistono alternative da esplorare nelle categorie che fanno già parte della nostra vita.",
    chiedo:"In quali ambiti della tua quotidianità ti piacerebbe scoprire qualcosa di nuovo?",
    aiuto:"Puoi scegliere più risposte.", max:4,
    scelte:["Nutrizione e benessere", "Bellezza", "Cura della persona", "Cura della casa"] },
  { foto:4, sopra:"Il consumo intelligente", titolo:"Oltre il prezzo, il valore.",
    testo:"Due prodotti possono avere prezzi diversi e durate diverse. Guardare al dosaggio, al costo per utilizzo e ai risultati aiuta a capire quale sia davvero più adatto alle proprie esigenze.",
    chiedo:"Se due prodotti soddisfano la stessa esigenza, come scegli quale acquistare?",
    aiuto:"Scegli la risposta che senti più vicina a te.", max:1,
    scelte:["Scelgo quello che costa meno al momento dell’acquisto.", "Cerco il miglior rapporto tra qualità e prezzo.",
      "Valuto anche quanto dura e quanto mi costa utilizzarlo.", "Preferisco quello che mi offre i risultati migliori."] },
  { foto:5, sopra:"Un modo diverso di consumare", titolo:"Il cambiamento può iniziare da poco.",
    testo:"Non serve cambiare tutto. Si può provare un prodotto, valutarne l’esperienza e, se si è soddisfatti, sostituire progressivamente ciò che si usa già. Senza acquistare più del necessario.",
    chiedo:"Se scoprissi prodotti in grado di soddisfare meglio le tue esigenze, come preferiresti iniziare?",
    aiuto:"Scegli la risposta che senti più vicina a te.", max:1,
    scelte:["Provando un singolo prodotto.", "Provando alcuni prodotti che mi interessano.",
      "Sostituendo gradualmente alcuni prodotti che utilizzo abitualmente.", "Valutando un nuovo modo di gestire i miei acquisti quotidiani."] },
  { foto:6, sopra:"La libertà di scegliere", titolo:"Una possibilità da conoscere.",
    testo:"C’è chi preferisce provare qualcosa di nuovo, chi desidera conoscere più prodotti e chi vuole valutare una modalità di acquisto continuativa. Il punto di partenza è ciò che interessa a te.",
    chiedo:"Se esistesse una modalità di acquisto con vantaggi dedicati a chi utilizza abitualmente questi prodotti, quanto ti interesserebbe conoscerla?",
    aiuto:"Scegli la risposta che senti più vicina a te.", max:1,
    scelte:["Per il momento mi interessa solamente conoscere i prodotti.", "Potrebbe interessarmi dopo averli provati.",
      "Mi piacerebbe capire quali vantaggi potrei avere.", "Vorrei approfondire questa possibilità."] }
];
const FINE = DOMANDE.length + 1;   // le pagine: 0 copertina, 1-6 domande, 7 fine

const CONSENSO = 1;                // versione dei testi su dati e consenso (EXPERIENCE.md): cambiandoli va alzata qui e in experience_entra
const VERSIONE = 1;                // delle domande: cambiandole va cambiata anche nel database (experience_risposte_valide)
const SUPABASE = "https://mxpuvmggexjyieylmfss.supabase.co", CHIAVE = "sb_publishable_4OGHTbJBMGDoonaKsDp_HQ_b3eCkAfo";   // chiave pubblica, come in config.js

/* gli esempi, senza salvare niente */
const ESEMPI = { "#prova":{ nome:"Massimo", firma:"Stefano", scambio:true }, "#prova-girato":{ nome:"", firma:"Stefano", girato:true } };

/* invito: { nome, firma, codice, telefono, numero, scambio, girato, entrato, chi, anteprima } (numero: del Partner, solo se lo manda il database; scambio: nell'anteprima, il numero c'è) (chi: come ha scritto di chiamarsi chi è entrato); caso: "" | attesa | rete | limite (senza invito: non disponibile) */
const st = { invito:null, caso:"", pagina:0, tardi:false, inviate:"", risposte:DOMANDE.map(() => []), dati:{ nome:"", whatsapp:"", social:"", consenso:false } };

/* ---- il telefono: se la memoria è chiusa (navigazione privata) si va avanti lo stesso, senza ripresa ---- */
const leggi = k => { try{ return JSON.parse(localStorage.getItem(k)); }catch(e){ return null; } };
const scrivi = (k, v) => { try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} };
const chiavePercorso = c => "experience.invito." + c;
function salvaPercorso(){ const i = st.invito; if(i && i.codice && !i.anteprima) scrivi(chiavePercorso(i.codice), { t:i.telefono, p:st.pagina, r:st.risposte, i:st.inviate, n:i.chi || "" }); }
/* quello che c'è sul telefono si controlla: solo scelte che esistono */
function risposteBuone(r){ return DOMANDE.map((d, k) => { const l = Array.isArray(r) && Array.isArray(r[k]) ? r[k] : [];
  return [...new Set(l.filter(x => Number.isInteger(x) && x >= 0 && x < d.scelte.length))].sort().slice(0, d.max); }); }
function casuale(){ return [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join(""); }

/* ---- il database: solo le tre funzioni pubbliche, senza sessione ---- */
async function chiama(funzione, dati){
  const fine = new AbortController(), t = setTimeout(() => fine.abort(), 15000);
  try{
    const r = await fetch(`${SUPABASE}/rest/v1/rpc/${funzione}`, { method:"POST", credentials:"omit", cache:"no-store", signal:fine.signal,
      headers:{ apikey:CHIAVE, "Content-Type":"application/json" }, body:JSON.stringify(dati) });
    if(!r.ok) throw new Error("rete");
    return await r.json();
  }finally{ clearTimeout(t); }
}

/* un elemento: attributi, funzioni (onclick…) e figli; i testi sono sempre nodi di testo */
function el(tag, attr, ...figli){
  const e = document.createElement(tag);
  for(const [k, v] of Object.entries(attr || {})){
    if(v == null || v === false) continue;
    if(k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if(k === "checked" || k === "disabled" || k === "value") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...figli.filter(f => f != null && f !== false));
  return e;
}
const foto = n => el("img", { class:"foto" + (n === 2 || n === 6 ? " alta" : ""), src:`img/foto-${n}.webp`, alt:"", width:510, height:510 });
const testa = destra => el("header", { class:"testa" }, el("span", { class:"marca" }, "growup."), destra);
const personale = () => el("span", {}, "Un invito personale");
const piede = () => el("footer", { class:"piede" }, el("span", { class:"marca" }, "growup."), el("span", {}, "Scopri. Valuta. Scegli."));
const titolone = () => el("h1", {}, "Le piccole scelte.", " ", el("em", {}, "Il grande valore."));
const pulsante = (testo, classe, onclick, altro) => el("button", Object.assign({ type:"button", class:classe, onclick }, altro), testo);

/* ---- le pagine ---- */
function vCopertina(){
  const i = st.invito;
  return [testa(personale()), el("main", { tabindex:-1 }, el("div", { class:"copertina" }, foto(1), el("div", { class:"dentro" },
    el("p", { class:"etichetta" }, "Il consumo intelligente"),
    el("p", { class:"saluto" }, `Ciao ${i.nome}!`),
    el("p", { class:"da" }, `Un invito da ${i.firma}, pensato per te.`),
    titolone(),
    el("p", { class:"grande" }, "Ogni giorno scegli qualcosa per te, per chi ami e per la tua casa. E se da quelle stesse scelte potessi ottenere qualcosa in più?"),
    el("p", { class:"piccolo" }, "Un percorso di 6 domande, fatto per te. Scopri cosa conta davvero nei tuoi acquisti."),
    pulsante("Inizia a scoprire", "btn inizia", () => vai(1)),
    el("p", { class:"nota" }, `Il tuo nome e le tue risposte arrivano solo a ${i.firma}, che ti ha invitato.`),
    el("p", { class:"nota" }, "Circa 3 minuti · Nessun impegno"))),
    vScambio("btn cambio blu"),
    el("div", { class:"altro" }, st.tardi ? null : pulsante("Guarda più tardi", "testuale", () => { st.tardi = true; disegna(); document.querySelector(".tardi").focus(); }),
      pulsanteGira("testuale")),
    st.tardi ? vTardi() : null), piede()];
}
/* chi ha inquadrato il QR non ha un messaggio da riaprire: il link se lo salva da qui */
function vTardi(){
  const copia = pulsante("Copia", "btn azzurro", async () => {
    try{ await navigator.clipboard.writeText(location.href); copia.textContent = "Copiato"; }
    catch(e){ window.prompt("Copia", location.href); }
  });
  return el("div", { class:"tardi", tabindex:-1, role:"status" }, el("p", {}, "Va bene. Salva il link per riaprirlo quando vuoi."),
    el("div", { class:"due" }, navigator.share ? pulsante("Salva il link", "btn azzurro", () => { navigator.share({ url:location.href }).catch(() => {}); }) : null, copia));
}

/* «Scambiamoci il numero»: solo sul primo telefono arrivato dal QR, perché solo lì il database manda il numero del Partner. È un link alla sua
   chat con il testo già scritto: lo invia la persona, mai da solo. Si apre in questa scheda, così tornando da WhatsApp l'invito è ancora qui.
   Lo scambio del numero va detto per primo: mai presentarlo come un modo per salvare l'invito.
   In copertina il pulsante è blu, perché il rosso è di «Inizia a scoprire»; nella pagina finale è rosso */
function vScambio(classe){
  const i = st.invito;
  if(!i.numero && !i.scambio) return null;
  const testo = `Ciao ${i.firma}, sono ${i.nome}. Ti lascio il mio numero. Qui resta anche il link dell'invito: ${linkNormale(i)}`;
  const dentro = [simboloChat(), el("span", {}, "Scambiamoci il numero")];
  const b = i.numero && !i.anteprima ? el("a", { class:classe, href:`https://wa.me/${i.numero}?text=${encodeURIComponent(testo)}`, rel:"noopener noreferrer" }, ...dentro)
    : el("button", { type:"button", class:classe, "aria-live":"polite", onclick:() => { b.textContent = "Anteprima: non invia niente"; } }, ...dentro);
  return el("div", { class:"scambio" }, el("p", {}, `Scrivi a ${i.firma} su WhatsApp: vi scambiate il numero e nella chat ti resta anche questo invito.`), b);
}
function simboloChat(){
  const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), p = document.createElementNS(NS, "path");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", "M4 20l1.4-4.2A8 8 0 1 1 8.6 19zM8.5 12h7M8.5 9h7"); s.append(p); return s;
}
/* il link dell'invito, sempre senza il segno del QR */
const linkNormale = i => `${location.origin}${location.pathname}#${i.codice}`;

/* «Invia a un'altra persona»: lo stesso link per tutti, con un testo fisso. Mai il nome di chi è stato invitato per primo.
   Il link sta nel testo, perché alcune app tengono solo una delle due cose. Se la condivisione non c'è o non parte, si copia */
function pulsanteGira(classe){
  const b = pulsante("Invia a un'altra persona", classe, async () => {
    const i = st.invito;
    if(i.anteprima || !i.codice){ b.textContent = "Anteprima: non invia niente"; return; }
    const testo = `Ti giro questo invito: 6 domande, circa 3 minuti. ${linkNormale(i)}`;
    if(navigator.share){
      try{ await navigator.share({ text:testo }); return; }
      catch(e){ if(e && e.name === "AbortError") return; }   // ha chiuso senza scegliere
    }
    try{ await navigator.clipboard.writeText(testo); b.textContent = "Copiato"; }
    catch(e){ window.prompt("Copia", testo); }
  }, { "aria-live":"polite" });
  return b;
}

/* chi arriva dal link girato: il nome di chi l'ha ricevuto per primo non compare mai */
function vContatti(){
  const f = st.invito.firma, d = st.dati;
  const errore = el("p", { class:"errore", role:"alert" });
  const campo = (nome, testo, altro) => el("label", { class:"campo" }, el("span", {}, testo),
    el("input", Object.assign({ name:nome, maxlength:80, value:d[nome], oninput:e => { d[nome] = e.target.value; e.target.removeAttribute("aria-invalid"); } }, altro)));
  const invia = async e => {
    e.preventDefault();
    const m = e.target, no = (testo, ...campi) => { errore.textContent = testo; campi.forEach(c => c.setAttribute("aria-invalid", "true")); campi[0].focus(); };
    m.querySelectorAll("[aria-invalid]").forEach(x => x.removeAttribute("aria-invalid")); errore.textContent = "";
    const tel = d.whatsapp.trim();
    if(!d.nome.trim()) return no("Scrivi il tuo nome.", m.elements.nome);
    if(!tel && !d.social.trim()) return no("Lascia almeno un contatto.", m.elements.whatsapp, m.elements.social);
    if(tel && !numeroOk(tel)) return no("Controlla il numero.", m.elements.whatsapp);
    if(!d.consenso) return no("Per continuare serve il tuo consenso.", m.elements.consenso);
    const i = st.invito;
    if(!i.codice){ vai(1); return; }   // l'esempio
    const b = m.querySelector("button.btn"), pulito = t => t.replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "").trim();
    if(b.disabled) return;
    b.disabled = true;
    let x = null;
    try{ x = await chiama("experience_entra", { p_codice:i.codice, p_telefono:i.telefono, p_nome:pulito(d.nome), p_whatsapp:pulito(d.whatsapp), p_social:pulito(d.social), p_consenso:d.consenso, p_versione:CONSENSO }); }catch(e){}
    if(st.invito !== i) return;
    b.disabled = false;
    if(x && x.stato === "ok"){
      /* da qui il modulo non torna più: i contatti sono partiti */
      i.entrato = true; i.chi = primaParola(pulito(d.nome)).slice(0, 40);
      history.replaceState({ pagina:1 }, ""); mostra(1); return;
    }
    if(x && x.stato === "sconosciuto"){ st.invito = null; disegna(); return; }
    errore.textContent = !x ? "Non riesco a inviare. Controlla la connessione e riprova." : x.stato === "non_valido" ? "Controlla i dati che hai scritto." : "Per ora non è possibile continuare. Riprova più tardi.";
  };
  return [testa(personale()), el("main", { tabindex:-1 }, el("div", { class:"copertina breve" }, foto(1), el("div", { class:"dentro" },
      el("p", { class:"etichetta" }, "Il consumo intelligente"), titolone(),
      el("p", { class:"grande" }, `Hai ricevuto un invito da ${f}. Scrivi chi sei e inizia: sono 6 domande.`))),
    el("form", { class:"modulo", novalidate:true, onsubmit:invia },
      campo("nome", "Il tuo nome", { autocomplete:"name", required:true }),
      campo("whatsapp", "WhatsApp", { type:"tel", autocomplete:"tel", placeholder:"es. 333 1234567", maxlength:30 }),
      campo("social", "Instagram o altro contatto social", { autocomplete:"off", autocapitalize:"off", spellcheck:"false" }),
      el("p", { class:"info" }, "Basta uno dei due contatti."),
      el("p", { class:"info" }, `Nome, contatti e risposte arrivano solo a ${f}, che ti ha fatto avere questo invito e vedrà da quale invito arrivi. Puoi chiedere di cancellarli quando vuoi.`),
      el("label", { class:"consenso" }, el("input", { type:"checkbox", name:"consenso", checked:d.consenso,
        onchange:e => { d.consenso = e.target.checked; e.target.removeAttribute("aria-invalid"); } }), el("span", {}, `Acconsento a essere ricontattato/a da ${f}.`)),
      errore,
      el("button", { class:"btn" }, "Inizia a scoprire"),
      el("p", { class:"nota" }, "Circa 3 minuti · Nessun impegno"),
      el("div", { class:"altro" }, pulsanteGira("testuale")))), piede()];
}
/* un numero di telefono plausibile: solo cifre (con spazi, trattini, punti, barre, parentesi e + o 00 davanti), da 6 a 15 */
function numeroOk(t){ return /^\+?\d{6,15}$/.test(t.replace(/[\s\u200e\u200f\u202a-\u202e\-().\/]/g, "").replace(/^00/, "+")); }

function vDomanda(n){
  const d = DOMANDE[n - 1], scelte = st.risposte[n - 1];
  const avanti = pulsante(n === DOMANDE.length ? "Concludi" : "Continua", "btn", () => n === DOMANDE.length ? concludi(avanti) : vai(n + 1), { disabled:!scelte.length });
  /* con più risposte possibili, arrivati al massimo le altre si fermano finché non se ne toglie una */
  const aggiorna = () => { avanti.disabled = !scelte.length;
    if(d.max > 1) righe.forEach((r, k) => { const no = scelte.length >= d.max && !scelte.includes(k); r.firstChild.disabled = no; r.classList.toggle("ferma", no); }); };
  const righe = d.scelte.map((t, k) => el("label", { class:"scelta" }, el("input", { type:d.max > 1 ? "checkbox" : "radio", name:"r" + n, checked:scelte.includes(k),
    onchange:e => { if(d.max === 1) scelte.splice(0, 9, k); else if(e.target.checked) scelte.push(k); else scelte.splice(scelte.indexOf(k), 1); scelte.sort(); aggiorna(); salvaPercorso(); } }), el("span", {}, t)));
  aggiorna();
  const barra = el("i"); barra.style.width = n / DOMANDE.length * 100 + "%";
  return [testa(el("span", { class:"passo" }, `${n} di ${DOMANDE.length}`)), el("div", { class:"barra", "aria-hidden":"true" }, barra),
    el("main", { class:"domanda", tabindex:-1 }, foto(d.foto),
      el("div", { class:"scheda" }, el("p", { class:"etichetta" }, d.sopra), el("h1", {}, d.titolo), el("p", {}, d.testo)),
      el("div", { class:"punto", role:"group", "aria-labelledby":"chiedo", "aria-describedby":"aiuto" }, el("p", { class:"etichetta" }, "Il tuo punto di vista"),
        el("h2", { id:"chiedo" }, d.chiedo), el("p", { class:"aiuto", id:"aiuto" }, d.aiuto), ...righe),
      el("div", { class:"comandi" }, el("p", { class:"errore avviso-invio", role:"alert" }), n === 1 && st.invito.entrato ? null : pulsante("Indietro", "btn azzurro", () => history.back()), avanti)), piede()];
}

function vFine(){
  return [testa(personale()), el("main", { class:"fine", tabindex:-1 }, foto(6),
    el("p", { class:"etichetta" }, "Il prossimo passo"),
    el("h1", {}, (c => c ? `Grazie, ${c}.` : "Grazie.")(st.invito.nome || st.invito.chi || primaParola(st.dati.nome))),
    el("p", { class:"testo" }, "Le scelte migliori iniziano da ciò che conta per te. Ora puoi approfondire con la persona che ti ha invitato e scoprire insieme a lei quali soluzioni sono adatte alle tue esigenze."),
    el("div", { class:"chi" }, el("b", {}, st.invito.firma), el("span", {}, "La persona che ti ha invitato")),
    vScambio("btn cambio"),
    pulsanteGira("btn azzurro gira"),
    pulsante("Rivedi le risposte", "testuale", () => vai(1))), piede()];
}
function primaParola(n){ return n.trim().split(/\s+/)[0]; }

/* «Concludi»: le risposte partono adesso. Riguardandole senza cambiarle non si rimandano */
async function concludi(b){
  const i = st.invito, ora = JSON.stringify(st.risposte), avviso = document.querySelector(".avviso-invio");
  if(!i.codice || i.anteprima || st.inviate === ora){ vai(FINE); return; }
  b.disabled = true; avviso.textContent = "";
  let x = null;
  try{ x = await chiama("experience_rispondi", { p_codice:i.codice, p_telefono:i.telefono, p_risposte:st.risposte, p_versione:VERSIONE }); }catch(e){}
  if(st.invito !== i || st.pagina !== DOMANDE.length) return;   // nel frattempo si è girata pagina
  b.disabled = false;
  if(x && x.stato === "ok"){ st.inviate = ora; vai(FINE); return; }
  if(x && x.stato === "sconosciuto"){ st.invito = null; disegna(); return; }
  avviso.textContent = x ? "Per ora non è possibile continuare. Riprova più tardi." : "Non riesco a inviare. Controlla la connessione e riprova: le tue risposte sono ancora qui.";
}

function vAttesa(){ return [testa(personale()), el("main", { class:"vuota", tabindex:-1, "aria-busy":"true" }), piede()]; }
function vRete(){ return [testa(personale()), el("main", { class:"vuota", tabindex:-1 }, el("p", {}, "Non riesco ad aprire l'invito. Controlla la connessione e riprova."), pulsante("Riprova", "btn", parti)), piede()]; }
function vNonDisponibile(){
  return [testa(personale()), el("main", { class:"vuota", tabindex:-1 }, el("p", {}, "Questo invito non è disponibile. Chiedi un nuovo link a chi te l'ha mandato.")), piede()];
}

/* ---- girare le pagine: ogni pagina è un passo della cronologia, così Indietro del telefono torna alla domanda prima ---- */
function disegna(){
  const i = st.invito, n = st.pagina;
  document.querySelector(".prova").textContent = i && i.anteprima ? "Anteprima: la vedi così perché sei tu a invitare. Non viene salvato niente." : "Versione di prova";
  document.getElementById("pagina").replaceChildren(...(st.caso === "attesa" ? vAttesa() : st.caso === "rete" ? vRete() : !i ? vNonDisponibile() : n === 0 ? (i.girato ? vContatti() : vCopertina()) : n === FINE ? vFine() : vDomanda(n)));
}
function mostra(n){ st.pagina = n; st.tardi = false; salvaPercorso(); disegna(); window.scrollTo(0, 0); document.querySelector("main").focus({ preventScroll:true }); }
function vai(n){ history.pushState({ pagina:n }, ""); mostra(n); }
let giro = 0;
async function parti(){
  const io = ++giro, [codice, segno] = location.hash.slice(1).split(".");
  /* il segno del QR (095) si usa una volta e si toglie dall'indirizzo: da qui in poi ogni link che esce è quello normale */
  const togliSegno = () => { if(segno !== undefined) history.replaceState(history.state, "", "#" + codice); };
  Object.assign(st, { invito:ESEMPI[location.hash] || null, caso:"", pagina:0, tardi:false, inviate:"", risposte:DOMANDE.map(() => []), dati:{ nome:"", whatsapp:"", social:"", consenso:false } });
  history.replaceState({ pagina:0 }, "");
  if(!/^[0-9a-f]{32}$/.test(codice)){ disegna(); return; }
  /* il telefono di chi ha fatto l'invito: anteprima, senza chiedere niente al database e senza segnare «aperto» */
  const miei = leggi("experience.miei"), mio = miei && Object.prototype.hasOwnProperty.call(miei, codice) && miei[codice];
  if(Array.isArray(mio)){ togliSegno(); st.invito = { nome:String(mio[0]), firma:String(mio[1]), codice, anteprima:true, scambio:mio[2] === 1 }; disegna(); return; }
  /* il numero di questo telefono si scrive prima di aprire: se la risposta si perde, riaprendo si è ancora «il primo» */
  const c = leggi(chiavePercorso(codice)) || {}, telefono = /^[0-9a-f]{32}$/.test(c.t) ? c.t : casuale();
  if(c.t !== telefono) scrivi(chiavePercorso(codice), { t:telefono, p:0, r:[], i:"" });
  st.caso = "attesa"; disegna();
  let x = null;
  try{ x = await chiama("experience_apri", Object.assign({ p_codice:codice, p_telefono:telefono }, /^[0-9a-f]{16}$/.test(segno) ? { p_segno:segno } : null)); }catch(e){}
  if(io !== giro) return;
  if(x) togliSegno();   // senza risposta resta, per «Riprova»
  st.caso = x ? "" : "rete";
  /* un altro telefono: il nome del primo invitato non arriva nemmeno. Se è già entrato si salta il modulo */
  if(x && x.stato === "altro" && x.entrato !== true) st.invito = { nome:"", firma:String(x.firma), codice, telefono, girato:true };
  if(x && (x.stato === "primo" || x.stato === "altro" && x.entrato === true)){
    st.invito = x.stato === "primo" ? { nome:String(x.saluto), firma:String(x.firma), codice, telefono, numero:/^[1-9]\d{7,14}$/.test(x.numero) ? String(x.numero) : "" }
      : { nome:"", firma:String(x.firma), codice, telefono, girato:true, entrato:true, chi:typeof c.n === "string" ? c.n.slice(0, 40) : "" };
    st.risposte = risposteBuone(c.r); st.inviate = typeof c.i === "string" ? c.i : "";
    /* si riprende da dove si era: al massimo alla prima domanda senza risposta, e alla fine solo se le risposte sono partite */
    const senza = st.risposte.findIndex(r => !r.length), ultima = senza < 0 ? (st.inviate === JSON.stringify(st.risposte) ? FINE : DOMANDE.length) : senza + 1;
    const min = st.invito.entrato ? 1 : 0, p = Math.max(min, Math.min(Number.isInteger(c.p) && c.p > 0 ? c.p : 0, ultima));
    history.replaceState({ pagina:min }, "");
    /* tutte le pagine prima nella cronologia: «Indietro» torna alla domanda prima, come se non si fosse mai usciti */
    if(p > min){ for(let k = min + 1; k < p; k++) history.pushState({ pagina:k }, ""); vai(p); return; }
    if(p){ mostra(p); return; }
  }
  disegna();
}
/* si torna solo a una pagina a cui si può arrivare: le domande prima devono avere una risposta */
window.addEventListener("popstate", e => {
  if(!e.state) return;
  let n = e.state.pagina;
  for(let k = 1; k < n; k++) if(!st.risposte[k - 1].length){ n = 0; break; }
  if(!n && st.invito && st.invito.entrato) n = 1;
  mostra(n);
});
window.addEventListener("hashchange", parti);
parti();

})();
