-- ============================================================
-- Growup Team — 072: la fotografia dei mesi chiusi (2 dicembre 2026, richiesta di Stefano)
-- Per ogni mese una copia della mappa Amway com'era: chi stava sotto chi, VP personali e di gruppo, percentuale.
-- Scelte di Stefano:
-- * A ogni import (mappa del mese in corso o di un mese passato) si salva la copia della mappa di quel mese, solo con i dati
--   del file Amway: codice, nome, codice dello sponsor, VP personali, VP di gruppo, percentuale (e se il gruppo è nascosto,
--   come per i Platino). Niente dati scritti nell'app.
-- * Vale sempre la mappa più recente per data e ora di scaricamento, anche quella di un partner: la parte sotto di lui si
--   aggiorna con la sua mappa più recente (una riga si sostituisce solo con una mappa scaricata dopo). Dopo la chiusura del
--   mese Amway non cambia più le mappe, quindi non serve un termine: una mappa del mese chiuso importata dopo è uguale.
-- * Si parte dal prossimo import: nessuna ricostruzione dei mesi già passati.
-- * Nessuno la può modificare dall'app, nemmeno l'admin: dal telefono la tabella non si legge né si scrive; la scrive solo
--   l'import (dentro importa_mappa e salva_mese_passato) e un blocco nel database rifiuta ogni altra modifica.
-- * Si cancella da sola dopo 12 mesi (pulisci_fotografie: a ogni import e ogni notte con 072b).
-- * Chi guarda vede solo sé e la parte sotto di sé com'era in quella fotografia (fotografia_mese), solo per i mesi chiusi:
--   mai l'upline (il proprio sponsor non viene restituito) né altre linee.
-- Solo aggiunte e «create or replace»: nessun dato esistente cambiato. Per toglierla: 072_fotografia_mese_togli.sql.
-- ============================================================

-- ---- La fotografia: una riga per mese e codice ----
create table if not exists public.fotografie_mesi (
  mese            date not null check (extract(day from mese) = 1),
  codice          text not null check (codice ~ '^[0-9]{4,12}$'),
  nome            text not null check (length(nome) between 1 and 80),
  sponsor         text check (sponsor is null or sponsor ~ '^[0-9]{4,12}$'),   -- codice dello sponsor nella mappa
  vpp             numeric(12,2),
  vpg             numeric(12,2),
  percentuale     int,
  linee_nascoste  boolean not null default false,   -- la mappa non mostra il suo gruppo (Platino)
  dati_al         timestamptz not null,             -- data e ora di scaricamento della mappa da cui viene la riga
  primary key (mese, codice)
);
create index if not exists fotografie_mesi_sponsor_idx on public.fotografie_mesi (mese, sponsor);
alter table public.fotografie_mesi enable row level security;
-- nessuna regola e nessun permesso: dal telefono non si legge né si scrive (si legge solo con fotografia_mese)
revoke all on public.fotografie_mesi from public, anon, authenticated;

-- ---- Il blocco: si scrive solo dall'import e dalla pulizia dei 12 mesi ----
create or replace function public.fotografie_bloccate()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(current_setting('growup.fotografia', true), '') <> 'si' then
    raise exception 'fotografia_non_modificabile';
  end if;
  return coalesce(new, old);
end;
$$;
drop trigger if exists fotografie_bloccate on public.fotografie_mesi;
create trigger fotografie_bloccate before insert or update or delete on public.fotografie_mesi
for each row execute function public.fotografie_bloccate();
drop trigger if exists fotografie_bloccate_tutte on public.fotografie_mesi;
create trigger fotografie_bloccate_tutte before truncate on public.fotografie_mesi
for each statement execute function public.fotografie_bloccate();

-- ---- Dopo 12 mesi si cancellano da sole: restano i 12 mesi prima di quello in corso ----
create or replace function public.pulisci_fotografie()
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  n int;
begin
  perform set_config('growup.fotografia', 'si', true);
  delete from public.fotografie_mesi
   where mese < (date_trunc('month', (now() at time zone 'Europe/Rome')::date) - interval '12 months')::date;
  get diagnostics n = row_count;
  perform set_config('growup.fotografia', '', true);
  return n;
end;
$$;

-- ---- La copia della mappa, chiamata dall'import (mai dal telefono) ----
-- p_radice: il codice di chi importa (già controllato dall'import: è il suo); p_io: la sua riga; p_righe: le altre righe del
-- file. Entrano solo le righe collegate a chi importa dentro il file (il suo gruppo), come nel perimetro della 049.
create or replace function public.salva_fotografia(p_radice text, p_mese date, p_al timestamptz, p_io jsonb, p_righe jsonb)
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  m      date := date_trunc('month', p_mese)::date;
  al     timestamptz := least(coalesce(p_al, now()), now());
  nuovi  text[];
  n      int := 0;
begin
  if p_radice is null or p_radice !~ '^[0-9]{4,12}$' or jsonb_typeof(p_righe) is distinct from 'array' then
    return 0;
  end if;
  -- una mappa senza sponsor (le versioni dell'app di prima della 072, per i mesi passati) non dice chi sta sotto chi
  if jsonb_array_length(p_righe) > 0 and not exists (select 1 from jsonb_array_elements(p_righe) e where e ? 'sponsor') then
    return 0;
  end if;
  begin
    perform set_config('growup.fotografia', 'si', true);
    -- il gruppo di chi importa dentro il file: chi è collegato a lui di sponsor in sponsor. Sotto una persona che nella
    -- fotografia viene già da una mappa scaricata dopo questa (per esempio la sua) non si scende: quella parte resta com'è
    with recursive righe as (
      select distinct on (codice) codice, e->>'sponsor' sponsor
        from (select nullif(regexp_replace(coalesce(e->>'codice', ''), '[^0-9]', '', 'g'), '') codice, e
                from jsonb_array_elements(p_righe) e) z
       where codice ~ '^[0-9]{4,12}$' and codice <> p_radice
    ), albero(codice) as (
      select p_radice
      union
      select r.codice from righe r join albero a on r.sponsor = a.codice
       where not exists (select 1 from public.fotografie_mesi x where x.mese = m and x.codice = a.codice and x.dati_al > al)
    )
    select coalesce(array_agg(codice), '{}') into nuovi from albero where codice <> p_radice;

    -- chi importa: la sua riga (il suo sponsor è quello del file; se il file non lo dice resta quello già salvato)
    insert into public.fotografie_mesi as f (mese, codice, nome, sponsor, vpp, vpg, percentuale, linee_nascoste, dati_al)
    values (m, p_radice,
            coalesce(nullif(left(btrim(coalesce(p_io->>'nome', '')), 80), ''),
                     (select x.nome from public.fotografie_mesi x where x.mese = m and x.codice = p_radice),
                     (select left(p.nome, 80) from public.partners p where p.codice_amway = p_radice and p.stato <> 'gestito' limit 1),
                     'Senza nome'),
            nullif(regexp_replace(coalesce(p_io->>'sponsor', ''), '[^0-9]', '', 'g'), ''),
            nullif(p_io->>'vpp', '')::numeric, nullif(p_io->>'vpg', '')::numeric, nullif(p_io->>'percentuale', '')::int,
            coalesce((p_io->>'nascoste')::boolean, false), al)
    on conflict (mese, codice) do update
      set nome = excluded.nome, sponsor = coalesce(excluded.sponsor, f.sponsor), vpp = excluded.vpp, vpg = excluded.vpg,
          percentuale = excluded.percentuale, linee_nascoste = excluded.linee_nascoste, dati_al = excluded.dati_al
      where f.dati_al <= excluded.dati_al;

    -- chi stava sotto di me nella fotografia ma non è più nel mio file (se la sua riga viene da una mappa più vecchia)
    with recursive sotto(codice) as (
      select f.codice from public.fotografie_mesi f where f.mese = m and f.sponsor = p_radice
      union
      select f.codice from public.fotografie_mesi f join sotto s on f.sponsor = s.codice where f.mese = m
    )
    delete from public.fotografie_mesi f using sotto s
     where f.mese = m and f.codice = s.codice and not (f.codice = any(nuovi)) and f.dati_al <= al;

    -- le righe del mio gruppo: si sostituiscono solo con una mappa scaricata dopo
    insert into public.fotografie_mesi as f (mese, codice, nome, sponsor, vpp, vpg, percentuale, linee_nascoste, dati_al)
    select m, z.codice, coalesce(nullif(left(btrim(coalesce(z.e->>'nome', '')), 80), ''), 'Senza nome'),
           nullif(regexp_replace(coalesce(z.e->>'sponsor', ''), '[^0-9]', '', 'g'), ''),
           nullif(z.e->>'vpp', '')::numeric, nullif(z.e->>'vpg', '')::numeric, nullif(z.e->>'percentuale', '')::int,
           coalesce((z.e->>'nascoste')::boolean, false), al
      from (select distinct on (codice) codice, e
              from (select nullif(regexp_replace(coalesce(e->>'codice', ''), '[^0-9]', '', 'g'), '') codice, e
                      from jsonb_array_elements(p_righe) e) y
             where codice = any(nuovi)) z
    on conflict (mese, codice) do update
      set nome = excluded.nome, sponsor = excluded.sponsor, vpp = excluded.vpp, vpg = excluded.vpg,
          percentuale = excluded.percentuale, linee_nascoste = excluded.linee_nascoste, dati_al = excluded.dati_al
      where f.dati_al <= excluded.dati_al;
    get diagnostics n = row_count;

    perform set_config('growup.fotografia', '', true);
    perform public.pulisci_fotografie();
  exception when others then
    -- la fotografia non deve mai fermare l'import della mappa (si riprova al prossimo import)
    perform set_config('growup.fotografia', '', true);
    raise warning 'fotografia non salvata: %', sqlerrm;
    return 0;
  end;
  return n + 1;
end;
$$;

-- ---- Quali mesi chiusi hanno la fotografia (con me dentro) ----
create or replace function public.fotografie_mie()
returns table (mese date, dati_al timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select f.mese, f.dati_al
    from public.fotografie_mesi f join public.partners p on p.codice_amway = f.codice
   where p.id = public.my_partner_id()
     and f.mese < date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date
   order by f.mese desc
$$;

-- ---- La fotografia di un mese chiuso: io e la parte sotto di me, com'era (mai l'upline né altre linee) ----
create or replace function public.fotografia_mese(p_mese date)
returns table (codice text, nome text, sponsor text, vpp numeric, vpg numeric, percentuale int, linee_nascoste boolean,
               livello int, dati_al timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  with recursive m as (
    select date_trunc('month', p_mese)::date mese
     where date_trunc('month', p_mese)::date < date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date
  ), io as (
    select p.codice_amway c from public.partners p where p.id = public.my_partner_id() and p.codice_amway is not null
  ), albero(codice, livello) as (
    select f.codice, 1 from public.fotografie_mesi f, m, io where f.mese = m.mese and f.codice = io.c
    union all
    select f.codice, a.livello + 1 from public.fotografie_mesi f join albero a on f.sponsor = a.codice, m
     where f.mese = m.mese and a.livello < 200
  )
  select f.codice, f.nome, case when a.livello = 1 then null else f.sponsor end, f.vpp, f.vpg, f.percentuale, f.linee_nascoste,
         a.livello, f.dati_al
    from albero a, m, public.fotografie_mesi f
   where f.mese = m.mese and f.codice = a.codice
   order by a.livello, f.nome
$$;

revoke execute on function public.fotografie_bloccate(), public.pulisci_fotografie(),
  public.salva_fotografia(text, date, timestamptz, jsonb, jsonb) from public, anon, authenticated;
revoke execute on function public.fotografie_mie(), public.fotografia_mese(date) from public, anon;
grant execute on function public.fotografie_mie(), public.fotografia_mese(date) to authenticated;

-- ---- L'import salva anche la fotografia: importa_mappa e salva_mese_passato (065) le stesse, con una riga in più ----
create or replace function public.importa_mappa(p_mese date, p_dati_al timestamptz, p_io jsonb, p_persone jsonb,
                                                p_nascondi text[], p_fuori uuid[], p_esteri text[] default '{}')
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io        uuid := public.my_partner_id();
  me        public.partners;
  m         date := date_trunc('month', p_mese)::date;
  al        timestamptz := least(coalesce(p_dati_al, now()), now());
  cod       text;
  r         jsonb;
  x         public.partners;
  sp        uuid;
  aggiunte  int := 0;
  spostate  int := 0;
  fuori     int := 0;
  numeri    int := 0;
  vecchi    int := 0;
  bloccati  int := 0;
  validi    text[];
  ignorate  int := 0;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into me from public.partners where id = io;
  -- chi non è ancora nella mappa non può cambiare la struttura degli altri
  -- 052: chi è entrato sotto un Platino che non usa l'app importa la sua mappa anche se è ancora in attesa
  -- (nessuna mappa della upline lo mostrerà mai)
  -- (vale solo finché il Platino è ancora senza app e io sono nel suo gruppo)
  if me.area_platino is not null and not (public.platino_nascosto(me.area_platino) and public.sotto_di(me.area_platino, io)) then
    me.area_platino := null;
  end if;
  if me.confermato_il is null and not me.is_admin and me.area_platino is null then
    raise exception 'in_attesa';
  end if;
  if jsonb_typeof(p_persone) is distinct from 'array' or jsonb_array_length(p_persone) > 5000 then
    raise exception 'import_non_valido';
  end if;
  -- 048: si importa solo la propria mappa. Il codice della riga di livello 1 deve essere il codice Amway di chi importa,
  -- che arriva sempre dall'invito: chi non ce l'ha non importa (il file non lo salva più)
  cod := nullif(regexp_replace(coalesce(p_io->>'codice', ''), '[^0-9]', '', 'g'), '');
  if me.codice_amway is null then
    raise exception 'codice_mancante';
  elsif cod is distinct from me.codice_amway then
    raise exception 'import_di_altri';
  end if;
  -- 046: rifà la struttura solo la mappa con il mese più recente mai importato (per me); una mappa di un mese
  -- precedente salva solo i numeri (salva_mese_passato)
  -- il mese di competenza non può essere futuro né più vecchio di 24 mesi (bloccherebbe le mappe vere)
  if m > date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date
     or m < (date_trunc('month', (now() at time zone 'Europe/Rome')::date) - interval '24 months')::date then
    raise exception 'import_non_valido';
  end if;
  if me.mappa_mese is not null and m < me.mappa_mese then
    raise exception 'mappa_vecchia';
  end if;
  update public.partners set mappa_mese = m where id = io;
  -- 052: nel gruppo di un Platino nascosto, la mia mappa mi mette sotto il mio sponsor vero (prima riga, colonna
  -- «Codice Amway Partner Sponsor»), se è già nell'app nel gruppo del Platino; altrimenti resto sotto il Platino
  if me.area_platino is not null and p_io->>'sponsor' is not null then
    select p.id into sp from public.partners p
     where p.codice_amway = p_io->>'sponsor' and p.id <> io
       and (p.id = me.area_platino or public.sotto_di(me.area_platino, p.id))
       and not public.sotto_di(io, p.id)
     limit 1;
    if sp is not null and sp is distinct from me.sponsor_id then
      update public.partners set sponsor_id = sp where id = io;
    end if;
  end if;
  -- 047: le righe di altri Paesi non arrivano mai (l'app le scarta). p_esteri non si usa più: resta solo per le
  -- versioni dell'app già sui telefoni, e non nasconde né cancella niente.

  -- 044b: la data di ingresso della mappa fa fede, anche per chi importa
  update public.partners set data_iscrizione = coalesce(public.data_ingresso(p_io), data_iscrizione) where id = io;
  if public.salva_numero(io, io, m, p_io, al) then numeri := numeri + 1; else vecchi := vecchi + 1; end if;

  -- copie di persone che ora usano l'app (stesso codice): spariscono, chi sta sotto passa a chi usa l'app
  for x in select g.* from public.partners g
            where g.stato = 'gestito' and g.codice_amway is not null and public.is_in_downline(g.id)
              and exists (select 1 from public.partners a where a.codice_amway = g.codice_amway and a.stato <> 'gestito'
                           and public.is_in_downline(a.id)) loop
    update public.partners set sponsor_id = (select a.id from public.partners a
                                               where a.codice_amway = x.codice_amway and a.stato <> 'gestito')
     where sponsor_id = x.id;
    delete from public.partners where id = x.id;
  end loop;

  -- 049: il perimetro. La mappa di un partner contiene solo lui e la sua downline: come rete di sicurezza una riga vale
  -- solo se il suo sponsor è chi importa, una riga già accettata di questo file o una persona della sua downline;
  -- le altre (un file modificato) si ignorano e non toccano altre linee
  validi := array[me.codice_amway];
  for r in select * from jsonb_array_elements(p_persone) loop
    cod := nullif(regexp_replace(coalesce(r->>'codice', ''), '[^0-9]', '', 'g'), '');
    if cod is null or cod !~ '^[0-9]{4,12}$' or cod = me.codice_amway then
      raise exception 'import_non_valido';
    end if;
    if r->>'sponsor' is null or not (r->>'sponsor' = any(validi) or exists (
         select 1 from public.partners p where p.codice_amway = r->>'sponsor' and public.is_in_downline(p.id))) then
      ignorate := ignorate + 1;
      continue;
    end if;
    -- il primo sopra di lui nel report che è nell'app (io o una persona del mio gruppo)
    sp := null;
    if r->>'sponsor' is not null and r->>'sponsor' <> me.codice_amway then
      select p.id into sp from public.partners p
       where p.codice_amway = r->>'sponsor' and public.is_in_downline(p.id) limit 1;
    end if;
    sp := coalesce(sp, io);
    -- la persona: chi usa l'app nel mio gruppo (anche in attesa) o una persona senza app del mio gruppo
    select * into x from public.partners p
     where p.codice_amway = cod and p.id <> io and public.is_in_downline(p.id)
     order by (p.stato <> 'gestito') desc limit 1;
    if not found then
      if exists (select 1 from public.partners p where p.codice_amway = cod) then
        ignorate := ignorate + 1;
        continue;   -- è in un altro gruppo dell'app: non si sposta da qui
      end if;
      if length(btrim(coalesce(r->>'nome', ''))) = 0 then
        raise exception 'import_non_valido';
      end if;
      insert into public.partners (nome, sponsor_id, stato, gestore_id, codice_amway, consenso_confermato_il, creato_da, posizione_al, mappa_mese,
                                   data_iscrizione, posizione_importata_il)
      values (left(btrim(r->>'nome'), 80), sp, 'gestito', io, cod, now(), io, al, m, public.data_ingresso(r), now())
      returning * into x;
      aggiunte := aggiunte + 1;
      if cod = any(coalesce(p_nascondi, '{}'))
         or exists (select 1 from public.esclusi_import e where e.partner_id = io and e.codice = cod) then
        insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      end if;
    elsif x.mappa_mese is null or x.mappa_mese < m
          or (x.mappa_mese = m and (me.is_admin or x.posizione_al is null or x.posizione_al <= al)) then
      -- 051: nello stesso mese la mappa dell'admin fa sempre fede; quella di un partner aggiorna solo se è stata scaricata
      -- dopo quella in vigore per questa persona (posizione_al = data e ora di scaricamento della mappa in vigore)
      -- la posizione: solo con un report più recente, mai in un giro
      if x.sponsor_id is distinct from sp and sp <> x.id and not exists (
           with recursive giu(id) as (
             select x.id union all select p.id from public.partners p join giu on p.sponsor_id = giu.id)
           select 1 from giu where giu.id = sp) then
        update public.partners set sponsor_id = sp where id = x.id;
        spostate := spostate + 1;
      end if;
      -- chi era «non più nel report» e ricompare riprende il suo posto e i suoi dati; «Utente riservato» prende il nome
      -- vero quando il file lo mostra. 050: se usava l'app e gli si era bloccata perché fuori dalla mappa, si sblocca
      -- (un blocco messo a mano da un admin resta)
      update public.partners set posizione_al = al, posizione_importata_il = now(), mappa_mese = m, fuori_report_dal = null, fuori_mappa_il = null,
             -- 051: al rientro si toglie solo il blocco della mappa, mai uno messo da un admin (bloccato_da)
             bloccato_il = case when blocco_mappa and bloccato_da is null then null else bloccato_il end, blocco_mappa = false,
             fuori_mappa_da = null,
             data_iscrizione = coalesce(public.data_ingresso(r), data_iscrizione),
             gestore_id = case when stato = 'gestito' then io else gestore_id end,
             nome = case when stato = 'gestito' and nome = 'Utente riservato' and length(btrim(coalesce(r->>'nome', ''))) > 0
                         then left(btrim(r->>'nome'), 80) else nome end
       where id = x.id;
    end if;
    validi := validi || cod;
    delete from public.esclusi_import where partner_id = io and codice = cod;
    if public.salva_numero(io, x.id, m, r, al) then numeri := numeri + 1; else vecchi := vecchi + 1; end if;
  end loop;

  -- non più nel report (solo se questo report è il più aggiornato per loro): nessuno si cancella
  -- 050: chi non è più nella mappa esce dalla struttura e non lo vede più nessuno (struttura_visibile e vedo lo
  -- escludono); se usa l'app, l'app gli si blocca. I dati restano: se ricompare in una mappa riprende posto e dati.
  -- Dopo 12 mesi fuori (contati da `fuori_mappa_il`, l'ora del server) li cancella il controllo di ogni notte.
  -- Vale con qualsiasi import (admin o partner), solo per chi è nella mia downline e non è nel file.
  for x in select * from public.partners where id = any(coalesce(p_fuori, '{}')) loop
    if x.id = io or not public.is_in_downline(x.id) or not public.vedo(x.id) then
      raise exception 'non_autorizzato';
    end if;
    -- un admin non si blocca mai; chi è nel file non è uscito
    if x.is_admin or exists (select 1 from jsonb_array_elements(p_persone) j where j->>'codice' = x.codice_amway) then
      continue;
    end if;
    if x.fuori_report_dal is null and (x.mappa_mese is null or x.mappa_mese < m
         or (x.mappa_mese = m and (me.is_admin or x.posizione_al is null or x.posizione_al <= al))) then
      update public.partners set fuori_report_dal = m, fuori_mappa_il = now(), fuori_mappa_da = io,
             posizione_al = al, posizione_importata_il = now(), mappa_mese = m,
             blocco_mappa = case when stato <> 'gestito' and bloccato_il is null then true else blocco_mappa end,
             bloccato_il = case when stato <> 'gestito' then coalesce(bloccato_il, now()) else bloccato_il end
       where id = x.id;
      fuori := fuori + 1;
      if x.stato <> 'gestito' then bloccati := bloccati + 1; end if;
    end if;
  end loop;

  -- 072: la fotografia della mappa del mese (solo i dati Amway del file)
  perform public.salva_fotografia(me.codice_amway, m, al, p_io, p_persone);
  -- 065: una volta sola per import, alla fine: i nuovi nel percorso che ora la mappa mostra con il primo ordine
  perform public.avvisa_primi_ordini();

  return jsonb_build_object('aggiunte', aggiunte, 'spostate', spostate, 'fuori', fuori, 'aggiornati', numeri, 'piu_vecchi', vecchi,
                            'bloccati', bloccati, 'ignorate', ignorate);
end;
$$;

create or replace function public.salva_mese_passato(p_mese date, p_dati_al timestamptz, p_io jsonb, p_altri jsonb)
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io   uuid := public.my_partner_id();
  me   public.partners;
  m    date := date_trunc('month', p_mese)::date;
  al   timestamptz := least(coalesce(p_dati_al, now()), now());
  r    jsonb;
  chi  uuid;
  n    int := 0;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into me from public.partners where id = io;
  if me.confermato_il is null and not me.is_admin then
    raise exception 'in_attesa';
  end if;
  if m >= date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date
     or m < (date_trunc('month', (now() at time zone 'Europe/Rome')::date) - interval '24 months')::date then
    raise exception 'import_non_valido';
  end if;
  if jsonb_typeof(p_altri) is distinct from 'array' or jsonb_array_length(p_altri) > 5000 then
    raise exception 'import_non_valido';
  end if;
  if me.codice_amway is null then
    raise exception 'codice_mancante';
  end if;
  if nullif(regexp_replace(coalesce(p_io->>'codice', ''), '[^0-9]', '', 'g'), '') is distinct from me.codice_amway then
    raise exception 'import_di_altri';
  end if;
  if public.salva_numero(io, io, m, p_io, al) then n := n + 1; end if;
  for r in select * from jsonb_array_elements(p_altri) loop
    select p.id into chi from public.partners p
     where p.codice_amway = r->>'codice' and p.id <> io and public.is_in_downline(p.id) limit 1;
    if chi is not null and public.salva_numero(io, chi, m, r, al) then
      n := n + 1;
    end if;
  end loop;
  -- 072: la fotografia della mappa del mese (solo i dati Amway del file)
  perform public.salva_fotografia(me.codice_amway, m, al, p_io, p_altri);
  -- 065: una volta sola per import, alla fine
  perform public.avvisa_primi_ordini();
  return n;
end;
$$;

revoke execute on function public.importa_mappa(date, timestamptz, jsonb, jsonb, text[], uuid[], text[]),
  public.salva_mese_passato(date, timestamptz, jsonb, jsonb) from public, anon;
grant execute on function public.importa_mappa(date, timestamptz, jsonb, jsonb, text[], uuid[], text[]),
  public.salva_mese_passato(date, timestamptz, jsonb, jsonb) to authenticated;
