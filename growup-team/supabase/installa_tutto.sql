-- ============================================================
-- Growup Team — INSTALLAZIONE COMPLETA (001 + 002 + 003 + 006 + 007 + 008 + 009 + 010 + 011 + 012 + 013 + 014 in un file solo)
-- Incolla tutto nell'SQL Editor di Supabase e premi Run, una volta sola.
-- Alla fine compare il LINK PERSONALE: copialo subito (si vede solo ora).
-- Generato da 001_schema.sql, 002_rls.sql, 003_seed.sql, 006_fase2_calcoli.sql, 007_fase2_gestiti.sql, 008_inserisci_in_mezzo.sql, 009_cancella_e_sposta.sql, 010_etichette.sql, 011_cambia_sponsor_nel_gruppo.sql, 012_preferiti.sql, 013_obiettivo.sql, 014_copia_dati.sql: si modificano quelli.
-- ============================================================

-- ============================================================
-- Growup Team — schema (Fase 1)
-- Si lancia una volta sola nell'SQL editor di Supabase, prima di 002 e 003.
-- I nomi sono in italiano come nel brief; l'albero sta tutto in partners.sponsor_id.
--
-- ACCESSO SENZA EMAIL. Ogni partner ha una CHIAVE segreta che viaggia in un link
-- (…/growup-team/#chiave=…) mandato su WhatsApp o Telegram. Ogni telefono entra in
-- Supabase con un accesso anonimo e, presentando la chiave, viene collegato al profilo
-- (tabella accessi). Nel database c'è solo l'impronta della chiave, mai la chiave.
-- ============================================================

-- ---- Amministrazione: requisiti delle tappe e impostazioni ----
-- Stefano e Alessia li aggiornano dal Table editor di Supabase, senza toccare il codice.

create table public.stage_requirements (
  ordine               int primary key,
  chiave               text not null unique,
  nome                 text not null,
  percentuale          numeric,              -- 9, 12, 15, 18, 21 (null per le prime tappe)
  vp_personali         numeric not null default 0,
  vp_gruppo            numeric,
  linee                int,                  -- linee frontali richieste
  vp_linea             numeric,              -- VP minimi per ciascuna di quelle linee
  linee_obiettivo      int,                  -- obiettivo CL21 (Argento: 3 linee attive)
  clienti              int,                  -- i PRIMI N clienti in totale, non nel mese
  giorni_scadenza      int,                  -- solo il primo ordine: 30 giorni dall'iscrizione
  linee_nuove_dal      date,                 -- Path to Bronze: contano le prime linee iscritte da questa data
  pagamenti_max        int,                  -- Foundation e Builder: 12 pagamenti...
  mesi_finestra        int,                  -- ...entro 18 mesi
  guadagno_mese        numeric,              -- dal simulatore di reddito ufficiale Amway
  struttura_calcolo    text,                 -- la struttura con cui è calcolato il guadagno
  descrizione          text
);

create table public.settings (
  chiave  text primary key,
  valore  jsonb not null,
  nota    text
);

-- ---- Codici d'invito: 6 caratteri leggibili, senza 0/O/1/I ----

create or replace function public.nuovo_codice()
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(alfabeto, 1 + floor(random() * length(alfabeto))::int, 1);
    end loop;
    exit when not exists (select 1 from public.partners where codice_invito = c);
  end loop;
  return c;
end;
$$;

-- Chiave d'accesso: 32 caratteri esadecimali da gen_random_uuid (casualità crittografica).
create or replace function public.nuova_chiave_segreta()
returns text
language sql
volatile
set search_path = public
as $$ select replace(gen_random_uuid()::text, '-', '') $$;

create or replace function public.impronta(p_chiave text)
returns text
language sql
immutable
set search_path = public
as $$ select encode(sha256(convert_to(lower(btrim(p_chiave)), 'UTF8')), 'hex') $$;

-- ---- Partner: un nodo per persona (o per coppia), un solo sponsor ----

create table public.partners (
  id                       uuid primary key default gen_random_uuid(),
  nome                     text not null check (length(btrim(nome)) between 1 and 80),
  email                    text,               -- facoltativa, non serve per entrare
  sponsor_id               uuid references public.partners(id),
  codice_invito            text not null unique default public.nuovo_codice(),
  chiave_hash              text unique,        -- impronta della chiave d'accesso
  stato                    text not null default 'attivo'
                             check (stato in ('attivo','gestito','preso_in_carico')),
  gestore_id               uuid references public.partners(id),
  data_iscrizione          date check (data_iscrizione between date '2000-01-01' and date '2100-01-01'),
  qualifica_iniziale       text references public.stage_requirements(chiave),
  percentuale_iniziale     int check (percentuale_iniziale in (3, 6, 9, 12, 15, 18, 21)),  -- pin raggiunto anche senza qualifica Bronze
  qualifica_iniziale_mese  date,               -- primo giorno del mese della prima qualifica
  pagamenti_iniziali       int not null default 0 check (pagamenti_iniziali between 0 and 12),
  privacy_accettata_il     timestamptz,
  consenso_confermato_il   timestamptz,        -- per chi è aggiunto a mano: lo sponsor conferma di avere il consenso
  is_admin                 boolean not null default false,
  ultimo_aggiornamento     timestamptz,
  creato_da                uuid references public.partners(id),
  creato_il                timestamptz not null default now(),
  check (sponsor_id is null or sponsor_id <> id)
);
create index partners_sponsor_idx on public.partners (sponsor_id);

-- ---- Accessi: quali telefoni (utenti anonimi di Supabase) entrano in quale profilo ----
-- Più telefoni per lo stesso profilo: Stefano e Alessia, o lo stesso partner su telefono e computer.

create table public.accessi (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  partner_id   uuid not null references public.partners(id) on delete cascade,
  creato_il    timestamptz not null default now()
);
create index accessi_partner_idx on public.accessi (partner_id);

-- ---- Attività: i contatti sono numeri, mai anagrafiche ----

create table public.activities (
  id           uuid primary key default gen_random_uuid(),
  partner_id   uuid not null references public.partners(id) on delete cascade,
  tipo         text not null check (tipo in ('contatto','piano','ordine','cliente','rettifica')),
  quantita     int not null default 1 check (quantita between 1 and 100),
  vp           numeric(10,2),
  data         date not null default (now() at time zone 'Europe/Rome')::date
                 check (data >= date '2020-01-01'),
  inserito_da  uuid references public.partners(id) on delete set null,
  inserito_il  timestamptz not null default now(),
  -- ordine: VP positivi; rettifica: "aggiorna il totale del mese", la differenza (anche negativa)
  constraint activities_vp_check check (
    (tipo = 'ordine' and vp is not null and vp > 0 and vp <= 100000) or
    (tipo = 'rettifica' and vp is not null and vp <> 0 and vp between -100000 and 100000) or
    (tipo not in ('ordine', 'rettifica') and vp is null))
);
create index activities_partner_data_idx on public.activities (partner_id, data);

-- ---- Obiettivi: contatti e piani a settimana (lunedì), fatturato a mese ----

create table public.goals (
  partner_id          uuid not null references public.partners(id) on delete cascade,
  settimana           date not null check (extract(isodow from settimana) = 1),
  obiettivo_contatti  int not null default 0 check (obiettivo_contatti between 0 and 1000),
  obiettivo_piani     int not null default 0 check (obiettivo_piani between 0 and 1000),
  aggiornato_il       timestamptz not null default now(),
  primary key (partner_id, settimana)
);

create table public.monthly_goals (
  partner_id     uuid not null references public.partners(id) on delete cascade,
  mese           date not null check (extract(day from mese) = 1),
  obiettivo_vp   numeric(10,2) not null default 0 check (obiettivo_vp between 0 and 100000),
  aggiornato_il  timestamptz not null default now(),
  primary key (partner_id, mese)
);

-- ============================================================
-- Funzioni di supporto (security definer: leggono partners e accessi senza passare
-- dalla RLS, così le policy non si richiamano a vicenda)
-- ============================================================

create or replace function public.my_partner_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select partner_id from public.accessi where user_id = auth.uid()
$$;

-- true se target sono io o sta sotto di me, a qualsiasi profondità.
-- Si sale da target verso la radice: il percorso è uno solo, quindi costa poco.
create or replace function public.is_in_downline(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  with recursive su(id, sponsor_id, livello) as (
    select p.id, p.sponsor_id, 0 from public.partners p where p.id = target
    union all
    select p.id, p.sponsor_id, su.livello + 1
    from public.partners p join su on p.id = su.sponsor_id
    where su.livello < 200
  )
  select exists (select 1 from su where su.id = public.my_partner_id())
$$;

create or replace function public.sono_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_admin from public.partners where id = public.my_partner_id()), false)
$$;

-- Prima di entrare: il nome di chi ha mandato il link d'invito.
create or replace function public.sponsor_da_codice(p_codice text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select btrim(nome) from public.partners where codice_invito = upper(btrim(p_codice))
$$;

-- Il mio profilo, se questo telefono è già collegato.
create or replace function public.collega_profilo()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select to_jsonb(p) - 'chiave_hash' from public.partners p where p.id = public.my_partner_id()
$$;

-- Entrare con la chiave del link personale: collega questo telefono al profilo.
-- Vale anche per i profili creati da altri (Stefano e Alessia all'avvio, i partner
-- gestiti in Fase 3): chi entra con la chiave ne prende possesso e diventa Attivo,
-- con tutto il suo storico, senza duplicati.
create or replace function public.entra_con_chiave(p_chiave text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  p   public.partners;
begin
  if uid is null then
    raise exception 'non_autenticato';
  end if;
  select * into p from public.partners where chiave_hash = public.impronta(p_chiave);
  if not found then
    raise exception 'chiave_non_valida';
  end if;

  insert into public.accessi (user_id, partner_id) values (uid, p.id)
  on conflict (user_id) do update set partner_id = excluded.partner_id, creato_il = now();

  if p.stato <> 'attivo' then
    update public.partners set stato = 'attivo', gestore_id = null where id = p.id returning * into p;
  end if;
  return to_jsonb(p) - 'chiave_hash';
end;
$$;

-- Primo accesso dal link dello sponsor: crea il profilo agganciato a lui e
-- restituisce, UNA volta sola, la chiave del link personale.
create or replace function public.iscrivi_con_codice(
  p_codice             text,
  p_nome               text,
  p_data_iscrizione    date,
  p_qualifica          text default null,
  p_qualifica_mese     date default null,
  p_pagamenti          int  default 0,
  p_percentuale        int  default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  uid     uuid := auth.uid();
  sponsor uuid;
  chiave  text := public.nuova_chiave_segreta();
  p       public.partners;
begin
  if uid is null then
    raise exception 'non_autenticato';
  end if;
  if exists (select 1 from public.accessi where user_id = uid) then
    raise exception 'profilo_esistente';
  end if;

  select id into sponsor from public.partners where codice_invito = upper(btrim(p_codice));
  if sponsor is null then
    raise exception 'codice_non_valido';
  end if;

  if p_data_iscrizione is not null and p_data_iscrizione > (now() at time zone 'Europe/Rome')::date then
    raise exception 'data_futura';
  end if;
  if p_qualifica is not null
     and not exists (select 1 from public.stage_requirements s where s.chiave = p_qualifica) then
    raise exception 'qualifica_non_valida';
  end if;
  if p_percentuale is not null and p_percentuale not in (3, 6, 9, 12, 15, 18, 21) then
    raise exception 'percentuale_non_valida';
  end if;

  insert into public.partners (nome, sponsor_id, stato, chiave_hash, data_iscrizione,
                               qualifica_iniziale, percentuale_iniziale, qualifica_iniziale_mese, pagamenti_iniziali,
                               privacy_accettata_il, ultimo_aggiornamento)
  values (btrim(p_nome), sponsor, 'attivo', public.impronta(chiave), p_data_iscrizione,
          p_qualifica, p_percentuale, date_trunc('month', p_qualifica_mese)::date, coalesce(p_pagamenti, 0),
          now(), now())
  returning * into p;

  update public.partners set creato_da = p.id where id = p.id returning * into p;
  insert into public.accessi (user_id, partner_id) values (uid, p.id);

  return jsonb_build_object('profilo', to_jsonb(p) - 'chiave_hash', 'chiave', chiave);
end;
$$;

-- Aggiungere a mano una persona che non usa l'app, sotto di me o sotto chiunque della mia
-- downline. Diventa "gestita": chi la inserisce ne è il gestore. Chi la inserisce conferma
-- di avere il suo consenso (a voce o per messaggio).
create or replace function public.aggiungi_partner(
  p_nome               text,
  p_sponsor            uuid,
  p_data_iscrizione    date default null,
  p_qualifica          text default null,
  p_percentuale        int  default null,
  p_qualifica_mese     date default null,
  p_pagamenti          int  default 0
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  p  public.partners;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if p_sponsor is null or not public.is_in_downline(p_sponsor) then
    raise exception 'posizione_non_valida';
  end if;
  if length(btrim(coalesce(p_nome, ''))) = 0 then
    raise exception 'nome_mancante';
  end if;
  if p_data_iscrizione is not null and p_data_iscrizione > (now() at time zone 'Europe/Rome')::date then
    raise exception 'data_futura';
  end if;
  if p_qualifica is not null
     and not exists (select 1 from public.stage_requirements s where s.chiave = p_qualifica) then
    raise exception 'qualifica_non_valida';
  end if;
  if p_percentuale is not null and p_percentuale not in (3, 6, 9, 12, 15, 18, 21) then
    raise exception 'percentuale_non_valida';
  end if;

  insert into public.partners (nome, sponsor_id, stato, gestore_id, data_iscrizione,
                               qualifica_iniziale, percentuale_iniziale, qualifica_iniziale_mese,
                               pagamenti_iniziali, consenso_confermato_il, creato_da)
  values (btrim(p_nome), p_sponsor, 'gestito', io, p_data_iscrizione,
          p_qualifica, p_percentuale, date_trunc('month', p_qualifica_mese)::date,
          coalesce(p_pagamenti, 0), now(), io)
  returning * into p;
  return to_jsonb(p) - 'chiave_hash';
end;
$$;

-- Il link personale per una persona aggiunta a mano, da mandarle su WhatsApp o Telegram
-- quando vuole iniziare a usare l'app: aprendolo prende possesso del suo profilo.
-- Lo genera il suo gestore o chiunque le stia sopra. Solo per chi non ha mai usato l'app.
create or replace function public.link_per_gestito(p_partner uuid)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io     uuid := public.my_partner_id();
  t      public.partners;
  chiave text := public.nuova_chiave_segreta();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into t from public.partners where id = p_partner;
  if not found or t.stato <> 'gestito' then
    raise exception 'non_gestito';
  end if;
  if not (t.gestore_id = io or (t.id <> io and public.is_in_downline(t.id))) then
    raise exception 'non_autorizzato';
  end if;
  update public.partners set chiave_hash = public.impronta(chiave) where id = p_partner;
  return chiave;
end;
$$;

-- Cambiare la propria chiave (link finito in mani sbagliate): il vecchio link smette
-- di funzionare e gli altri telefoni collegati vengono scollegati. Questo resta dentro.
create or replace function public.cambia_chiave()
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  uid    uuid := auth.uid();
  pid    uuid := public.my_partner_id();
  chiave text := public.nuova_chiave_segreta();
begin
  if pid is null then
    raise exception 'non_autenticato';
  end if;
  update public.partners set chiave_hash = public.impronta(chiave) where id = pid;
  delete from public.accessi where partner_id = pid and user_id <> uid;
  return chiave;
end;
$$;

-- Chiave persa: un admin (o l'SQL editor) ne genera una nuova per quel partner e
-- scollega tutti i suoi telefoni. Il nuovo link si manda su WhatsApp o Telegram.
create or replace function public.nuova_chiave_per(p_partner uuid)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  chiave text := public.nuova_chiave_segreta();
begin
  if auth.uid() is not null and not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  update public.partners set chiave_hash = public.impronta(chiave) where id = p_partner;
  if not found then
    raise exception 'partner_inesistente';
  end if;
  delete from public.accessi where partner_id = p_partner;
  return chiave;
end;
$$;

-- ---- Tracciabilità: chi ha scritto il dato lo decide il server, non il telefono ----

create or replace function public.attivita_prima()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.inserito_da := coalesce(public.my_partner_id(), new.inserito_da);
    new.inserito_il := now();
  else
    new.partner_id  := old.partner_id;
    new.inserito_da := old.inserito_da;
    new.inserito_il := old.inserito_il;
  end if;
  return new;
end;
$$;

create trigger activities_prima
before insert or update on public.activities
for each row execute function public.attivita_prima();

-- L'ultimo aggiornamento conta solo quando è il partner stesso a scrivere:
-- è il dato su cui, in Fase 3, scatta la soglia dei 14 giorni.
create or replace function public.attivita_dopo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  pid uuid := coalesce(new.partner_id, old.partner_id);
begin
  if pid = public.my_partner_id() then
    update public.partners set ultimo_aggiornamento = now() where id = pid;
  end if;
  return null;
end;
$$;

create trigger activities_dopo
after insert or update or delete on public.activities
for each row execute function public.attivita_dopo();

create or replace function public.obiettivi_prima()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.aggiornato_il := now();
  if tg_op = 'UPDATE' then
    new.partner_id := old.partner_id;
    new.settimana  := old.settimana;
  end if;
  return new;
end;
$$;

create trigger goals_prima
before insert or update on public.goals
for each row execute function public.obiettivi_prima();

create or replace function public.obiettivi_mese_prima()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.aggiornato_il := now();
  if tg_op = 'UPDATE' then
    new.partner_id := old.partner_id;
    new.mese := old.mese;
  end if;
  return new;
end;
$$;

create trigger monthly_goals_prima
before insert or update on public.monthly_goals
for each row execute function public.obiettivi_mese_prima();

-- ============================================================
-- Growup Team — Row Level Security (Fase 1)
-- Il repository è pubblico e la chiave pubblica di Supabase sta nel codice:
-- è sicura SOLO perché ogni tabella qui sotto ha la RLS attiva.
-- Gli accessi anonimi di Supabase hanno il ruolo "authenticated": vedono qualcosa
-- solo dopo che entra_con_chiave o iscrivi_con_codice li ha collegati a un profilo.
-- ============================================================

alter table public.partners           enable row level security;
alter table public.accessi            enable row level security;
alter table public.activities         enable row level security;
alter table public.goals              enable row level security;
alter table public.monthly_goals      enable row level security;
alter table public.stage_requirements enable row level security;
alter table public.settings           enable row level security;

-- ---- Permessi di base: chi non è collegato a un profilo non legge niente ----

revoke all on public.partners, public.accessi, public.activities, public.goals, public.monthly_goals,
              public.stage_requirements, public.settings from anon, authenticated;

grant select on public.stage_requirements, public.settings to authenticated;
grant insert, update, delete on public.stage_requirements, public.settings to authenticated; -- filtrati dalle policy admin

-- Sul profilo si possono cambiare solo i campi propri: sponsor, stato, gestore,
-- chiave, admin e codice d'invito non si toccano dal telefono.
grant select (id, nome, email, sponsor_id, codice_invito, stato, gestore_id, data_iscrizione,
              qualifica_iniziale, percentuale_iniziale, qualifica_iniziale_mese, pagamenti_iniziali,
              privacy_accettata_il, consenso_confermato_il, is_admin, ultimo_aggiornamento, creato_da, creato_il)
  on public.partners to authenticated;                      -- chiave_hash resta fuori
grant update (nome, email, data_iscrizione, qualifica_iniziale, percentuale_iniziale, qualifica_iniziale_mese,
              pagamenti_iniziali, privacy_accettata_il)
  on public.partners to authenticated;

-- accessi: nessun permesso diretto, si passa solo dalle funzioni.

grant select, delete on public.activities to authenticated;
grant insert (partner_id, tipo, quantita, vp, data) on public.activities to authenticated;
grant update (quantita, vp, data) on public.activities to authenticated;

-- partner_id, settimana e mese servono all'upsert dell'app; i trigger li bloccano comunque.
grant select, delete on public.goals, public.monthly_goals to authenticated;
grant insert (partner_id, settimana, obiettivo_contatti, obiettivo_piani) on public.goals to authenticated;
grant update (partner_id, settimana, obiettivo_contatti, obiettivo_piani) on public.goals to authenticated;
grant insert (partner_id, mese, obiettivo_vp) on public.monthly_goals to authenticated;
grant update (partner_id, mese, obiettivo_vp) on public.monthly_goals to authenticated;

-- ---- Funzioni ----

revoke execute on function public.my_partner_id(), public.is_in_downline(uuid), public.sono_admin(),
  public.collega_profilo(), public.entra_con_chiave(text),
  public.iscrivi_con_codice(text, text, date, text, date, int, int),
  public.aggiungi_partner(text, uuid, date, text, int, date, int), public.link_per_gestito(uuid),
  public.cambia_chiave(), public.nuova_chiave_per(uuid),
  public.sponsor_da_codice(text), public.nuovo_codice(), public.nuova_chiave_segreta(), public.impronta(text)
  from public, anon, authenticated;

-- le funzioni dei trigger girano da sole: nessuno le chiama a mano
revoke execute on function public.attivita_prima(), public.attivita_dopo(),
  public.obiettivi_prima(), public.obiettivi_mese_prima()
  from public, anon, authenticated;

grant execute on function public.sponsor_da_codice(text) to anon, authenticated;
grant execute on function public.my_partner_id(), public.is_in_downline(uuid), public.sono_admin(),
  public.collega_profilo(), public.entra_con_chiave(text),
  public.iscrivi_con_codice(text, text, date, text, date, int, int),
  public.aggiungi_partner(text, uuid, date, text, int, date, int), public.link_per_gestito(uuid),
  public.cambia_chiave(), public.nuova_chiave_per(uuid)
  to authenticated;

-- ---- partners: io e la mia downline, a qualsiasi profondità. Mai chi sta sopra. ----

create policy partners_leggo_me_e_downline on public.partners
  for select to authenticated
  using (public.is_in_downline(id));

create policy partners_modifico_me on public.partners
  for update to authenticated
  using (id = public.my_partner_id())
  with check (id = public.my_partner_id());
-- Nessuna policy di insert/delete: il profilo nasce solo da iscrivi_con_codice.

-- ---- activities: scrivo solo le mie; leggo le mie e quelle della mia downline ----

create policy activities_leggo on public.activities
  for select to authenticated
  using (public.is_in_downline(partner_id));

create policy activities_inserisco_mie on public.activities
  for insert to authenticated
  with check (partner_id = public.my_partner_id());

create policy activities_modifico_mie on public.activities
  for update to authenticated
  using (partner_id = public.my_partner_id())
  with check (partner_id = public.my_partner_id());

create policy activities_cancello_mie on public.activities
  for delete to authenticated
  using (partner_id = public.my_partner_id());

-- ---- goals e monthly_goals: come le attività ----

create policy goals_leggo on public.goals
  for select to authenticated using (public.is_in_downline(partner_id));
create policy goals_inserisco_miei on public.goals
  for insert to authenticated with check (partner_id = public.my_partner_id());
create policy goals_modifico_miei on public.goals
  for update to authenticated
  using (partner_id = public.my_partner_id()) with check (partner_id = public.my_partner_id());
create policy goals_cancello_miei on public.goals
  for delete to authenticated using (partner_id = public.my_partner_id());

create policy mgoals_leggo on public.monthly_goals
  for select to authenticated using (public.is_in_downline(partner_id));
create policy mgoals_inserisco_miei on public.monthly_goals
  for insert to authenticated with check (partner_id = public.my_partner_id());
create policy mgoals_modifico_miei on public.monthly_goals
  for update to authenticated
  using (partner_id = public.my_partner_id()) with check (partner_id = public.my_partner_id());
create policy mgoals_cancello_miei on public.monthly_goals
  for delete to authenticated using (partner_id = public.my_partner_id());

-- ---- Amministrazione: tutti leggono, solo gli admin scrivono ----

create policy stage_leggo on public.stage_requirements
  for select to authenticated using (true);
create policy stage_admin_ins on public.stage_requirements
  for insert to authenticated with check (public.sono_admin());
create policy stage_admin_upd on public.stage_requirements
  for update to authenticated using (public.sono_admin()) with check (public.sono_admin());
create policy stage_admin_del on public.stage_requirements
  for delete to authenticated using (public.sono_admin());

create policy settings_leggo on public.settings
  for select to authenticated using (true);
create policy settings_admin_ins on public.settings
  for insert to authenticated with check (public.sono_admin());
create policy settings_admin_upd on public.settings
  for update to authenticated using (public.sono_admin()) with check (public.sono_admin());
create policy settings_admin_del on public.settings
  for delete to authenticated using (public.sono_admin());

-- ============================================================
-- Growup Team — 006: Fase 2, blocco 1 — i calcoli del mese
-- Si lancia dopo 001, 002 e 003 (anche in un'installazione da zero).
--   - percent_levels: le soglie delle percentuali (amministrazione)
--   - calcola_mese: VP personali e di gruppo, linee attive, percentuale e qualifica
--     di un partner e di tutta la sua downline, per un mese
--   - riepilogo_mese: lo stesso per "io e la mia downline", dal vivo o dai totali congelati
--   - monthly_totals + chiudi_mese: lo storico, congelato il giorno 5 del mese successivo
--   - mese aperto: si registra solo nel mese in corso e, fino al giorno 5, nel precedente
-- ============================================================

-- ---- Soglie delle percentuali: VP di gruppo nel mese (Stefano, 15 ottobre 2026) ----

create table public.percent_levels (
  percentuale  int primary key check (percentuale between 1 and 30),
  vp_gruppo    numeric not null check (vp_gruppo >= 0)
);
insert into public.percent_levels (percentuale, vp_gruppo) values
  (3, 200), (6, 600), (9, 1200), (12, 2400), (15, 4000), (18, 7000), (21, 10000);

insert into public.settings (chiave, valore, nota) values
  ('chiusura_mese_giorno', '5',
   'Fino a questo giorno del mese si possono ancora correggere i numeri del mese precedente; poi il mese viene congelato')
on conflict (chiave) do nothing;

-- ---- Storico: i totali di ogni mese chiuso, per partner ----

create table public.monthly_totals (
  partner_id    uuid not null references public.partners(id) on delete cascade,
  mese          date not null check (extract(day from mese) = 1),
  vp_personali  numeric(12,2) not null default 0,
  vp_gruppo     numeric(12,2) not null default 0,
  linee_attive  int not null default 0,
  percentuale   int,
  qualifica     text references public.stage_requirements(chiave),
  chiuso_il     timestamptz not null default now(),
  primary key (partner_id, mese)
);

-- ---- Il calcolo: un sottoalbero, un mese ----
-- Per ogni partner del sottoalbero di p_radice: VP personali (ordini + rettifiche del mese),
-- VP di gruppo (i suoi più quelli di tutta la sua downline), linee attive (prime linee con
-- almeno "soglia_linea_attiva" VP di gruppo), percentuale (soglia più alta raggiunta con i VP
-- di gruppo) e qualifica (la tappa più alta, dal Path to Bronze in su, con tutti i requisiti
-- soddisfatti nel mese). Percentuale e qualifica sono distinte: si può avere il 9% senza
-- essere Bronze Foundation.
create or replace function public.calcola_mese(p_mese date, p_radice uuid)
returns table (partner_id uuid, sponsor_id uuid, vp_personali numeric, vp_gruppo numeric,
               linee_attive int, percentuale int, qualifica text)
language sql
stable
security definer
set search_path = public
as $$
  with recursive
  albero(id, sponsor_id) as (
    select p.id, p.sponsor_id from public.partners p where p.id = p_radice
    union all
    select p.id, p.sponsor_id from public.partners p join albero a on p.sponsor_id = a.id
  ),
  -- ogni partner con sé stesso e tutti i suoi discendenti
  sotto(antenato, discendente) as (
    select id, id from albero
    union all
    select s.antenato, a.id from sotto s join albero a on a.sponsor_id = s.discendente
  ),
  personali as (
    select a.id, a.sponsor_id,
           coalesce((select sum(x.vp) from public.activities x
                      where x.partner_id = a.id and x.tipo in ('ordine', 'rettifica')
                        and x.data >= date_trunc('month', p_mese)::date
                        and x.data < (date_trunc('month', p_mese) + interval '1 month')::date), 0) as vp
    from albero a
  ),
  gruppo as (
    select s.antenato as id, sum(p.vp) as vp
    from sotto s join personali p on p.id = s.discendente
    group by s.antenato
  ),
  soglia as (
    select coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100) as v
  ),
  base as (
    select p.id, p.sponsor_id, p.vp as vp_personali, g.vp as vp_gruppo
    from personali p join gruppo g on g.id = p.id
  )
  select b.id, b.sponsor_id, b.vp_personali, b.vp_gruppo,
         (select count(*)::int from base f, soglia where f.sponsor_id = b.id and f.vp_gruppo >= soglia.v),
         (select max(l.percentuale) from public.percent_levels l where l.vp_gruppo <= b.vp_gruppo),
         (select s.chiave from public.stage_requirements s, soglia
           where s.ordine >= 3
             and b.vp_personali >= s.vp_personali
             and (s.vp_gruppo is null or b.vp_gruppo >= s.vp_gruppo)
             and (s.linee is null or
                  (select count(*) from base f where f.sponsor_id = b.id
                     and f.vp_gruppo >= coalesce(s.vp_linea, soglia.v)) >= s.linee)
           order by s.ordine desc limit 1)
  from base b
$$;

-- ---- Io e la mia downline, per un mese: congelato se il mese è chiuso, dal vivo altrimenti ----

create or replace function public.riepilogo_mese(p_mese date)
returns table (partner_id uuid, sponsor_id uuid, vp_personali numeric, vp_gruppo numeric,
               linee_attive int, percentuale int, qualifica text, chiuso boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  m  date := date_trunc('month', p_mese)::date;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if exists (select 1 from public.monthly_totals t where t.partner_id = io and t.mese = m) then
    return query
      select t.partner_id, p.sponsor_id, t.vp_personali, t.vp_gruppo, t.linee_attive,
             t.percentuale, t.qualifica, true
      from public.monthly_totals t join public.partners p on p.id = t.partner_id
      where t.mese = m and public.is_in_downline(t.partner_id);
  else
    return query
      select c.partner_id, c.sponsor_id, c.vp_personali, c.vp_gruppo, c.linee_attive,
             c.percentuale, c.qualifica, false
      from public.calcola_mese(m, io) c;
  end if;
end;
$$;

-- ---- Chiusura del mese: congela i totali di tutti (la lancia l'attività pianificata) ----

create or replace function public.chiudi_mese(p_mese date)
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  m date := date_trunc('month', p_mese)::date;
  n int;
begin
  insert into public.monthly_totals (partner_id, mese, vp_personali, vp_gruppo, linee_attive, percentuale, qualifica)
  select c.partner_id, m, c.vp_personali, c.vp_gruppo, c.linee_attive, c.percentuale, c.qualifica
  from public.partners r
  cross join lateral public.calcola_mese(m, r.id) c
  where r.sponsor_id is null
  on conflict (partner_id, mese) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- ---- Mese aperto: si registra solo nel mese in corso e, fino al giorno di chiusura, nel precedente ----

create or replace function public.mese_aperto(p_data date)
returns boolean
language sql
stable
set search_path = public
as $$
  with oggi as (select (now() at time zone 'Europe/Rome')::date as d),
       giorno as (select coalesce((select (valore #>> '{}')::int from public.settings
                                    where chiave = 'chiusura_mese_giorno'), 5) as g)
  select p_data <= oggi.d
     and (date_trunc('month', p_data) = date_trunc('month', oggi.d)
          or (date_trunc('month', p_data) = date_trunc('month', oggi.d) - interval '1 month'
              and extract(day from oggi.d) <= giorno.g))
  from oggi, giorno
$$;

create or replace function public.attivita_mese_aperto()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- l'amministratore del database (attività pianificate, correzioni dall'SQL editor) non ha limiti
  if auth.uid() is null then
    return coalesce(new, old);
  end if;
  if tg_op in ('UPDATE', 'DELETE') and not public.mese_aperto(old.data) then
    raise exception 'mese_chiuso';
  end if;
  if tg_op in ('INSERT', 'UPDATE') and not public.mese_aperto(new.data) then
    raise exception 'mese_chiuso';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger activities_mese_aperto
before insert or update or delete on public.activities
for each row execute function public.attivita_mese_aperto();

-- ---- Permessi ----

alter table public.percent_levels enable row level security;
alter table public.monthly_totals enable row level security;
revoke all on public.percent_levels, public.monthly_totals from anon, authenticated;

grant select on public.percent_levels to authenticated;
grant insert, update, delete on public.percent_levels to authenticated;   -- filtrati dalle policy admin
create policy livelli_leggo on public.percent_levels for select to authenticated using (true);
create policy livelli_admin_ins on public.percent_levels for insert to authenticated with check (public.sono_admin());
create policy livelli_admin_upd on public.percent_levels for update to authenticated
  using (public.sono_admin()) with check (public.sono_admin());
create policy livelli_admin_del on public.percent_levels for delete to authenticated using (public.sono_admin());

-- lo storico si legge (io e la mia downline) ma non si scrive dal telefono
grant select on public.monthly_totals to authenticated;
create policy totali_leggo on public.monthly_totals for select to authenticated
  using (public.is_in_downline(partner_id));

revoke execute on function public.calcola_mese(date, uuid), public.riepilogo_mese(date),
  public.chiudi_mese(date), public.mese_aperto(date), public.attivita_mese_aperto()
  from public, anon, authenticated;
grant execute on function public.riepilogo_mese(date), public.mese_aperto(date) to authenticated;

-- ============================================================
-- Growup Team — 007: Fase 2, blocco 2 — partner senza app e conferma del punto di partenza
-- Si lancia dopo 006 (anche in un'installazione da zero).
--   - chi non usa l'app (stato "gestito"): i suoi numeri li inseriscono chi l'ha aggiunto e
--     tutta la sua upline; appena prende possesso del profilo (stato "attivo") nessun upline
--     scrive più per lui
--   - punto di partenza (qualifica e pin dichiarati all'ingresso): lo conferma o lo corregge
--     lo sponsor, o chiunque gli stia sopra
-- ============================================================

-- ---- Chi può scrivere per un altro: solo per i partner gestiti della mia downline ----

create or replace function public.posso_gestire(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.partners p
    where p.id = target
      and p.stato = 'gestito'
      and p.id <> coalesce(public.my_partner_id(), '00000000-0000-0000-0000-000000000000'::uuid)
      and public.is_in_downline(p.id)
  )
$$;

alter policy activities_inserisco_mie on public.activities
  with check (partner_id = public.my_partner_id() or public.posso_gestire(partner_id));
alter policy activities_modifico_mie on public.activities
  using (partner_id = public.my_partner_id() or public.posso_gestire(partner_id))
  with check (partner_id = public.my_partner_id() or public.posso_gestire(partner_id));
alter policy activities_cancello_mie on public.activities
  using (partner_id = public.my_partner_id() or public.posso_gestire(partner_id));

alter policy goals_inserisco_miei on public.goals
  with check (partner_id = public.my_partner_id() or public.posso_gestire(partner_id));
alter policy goals_modifico_miei on public.goals
  using (partner_id = public.my_partner_id() or public.posso_gestire(partner_id))
  with check (partner_id = public.my_partner_id() or public.posso_gestire(partner_id));
alter policy goals_cancello_miei on public.goals
  using (partner_id = public.my_partner_id() or public.posso_gestire(partner_id));

alter policy mgoals_inserisco_miei on public.monthly_goals
  with check (partner_id = public.my_partner_id() or public.posso_gestire(partner_id));
alter policy mgoals_modifico_miei on public.monthly_goals
  using (partner_id = public.my_partner_id() or public.posso_gestire(partner_id))
  with check (partner_id = public.my_partner_id() or public.posso_gestire(partner_id));
alter policy mgoals_cancello_miei on public.monthly_goals
  using (partner_id = public.my_partner_id() or public.posso_gestire(partner_id));

-- ---- Conferma del punto di partenza ----

alter table public.partners
  add column if not exists partenza_confermata_il timestamptz,
  add column if not exists partenza_confermata_da uuid references public.partners(id) on delete set null;

-- Non c'è niente da confermare per chi parte da zero, per la radice e per chi è stato
-- aggiunto a mano (l'ha inserito la sua upline).
create or replace function public.partenza_da_confermare()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.partenza_confermata_il is null
     and ((new.qualifica_iniziale is null and new.percentuale_iniziale is null)
          or new.sponsor_id is null or new.stato = 'gestito') then
    new.partenza_confermata_il := now();
    if new.stato = 'gestito' then new.partenza_confermata_da := new.creato_da; end if;
  end if;
  return new;
end;
$$;

create trigger partners_partenza
before insert on public.partners
for each row execute function public.partenza_da_confermare();

update public.partners
   set partenza_confermata_il = coalesce(partenza_confermata_il, creato_il)
 where partenza_confermata_il is null
   and ((qualifica_iniziale is null and percentuale_iniziale is null) or sponsor_id is null or stato = 'gestito');

-- Lo sponsor (o chi sta sopra) conferma o corregge il punto di partenza dichiarato.
create or replace function public.conferma_partenza(
  p_partner          uuid,
  p_qualifica        text default null,
  p_percentuale      int  default null,
  p_qualifica_mese   date default null,
  p_pagamenti        int  default 0
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  p  public.partners;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if p_partner = io or not public.is_in_downline(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  if p_qualifica is not null
     and not exists (select 1 from public.stage_requirements s where s.chiave = p_qualifica) then
    raise exception 'qualifica_non_valida';
  end if;
  if p_percentuale is not null and p_percentuale not in (3, 6, 9, 12, 15, 18, 21) then
    raise exception 'percentuale_non_valida';
  end if;
  update public.partners
     set qualifica_iniziale = p_qualifica,
         percentuale_iniziale = p_percentuale,
         qualifica_iniziale_mese = date_trunc('month', p_qualifica_mese)::date,
         pagamenti_iniziali = coalesce(p_pagamenti, 0),
         partenza_confermata_il = now(),
         partenza_confermata_da = io
   where id = p_partner
  returning * into p;
  return to_jsonb(p) - 'chiave_hash';
end;
$$;

-- ---- Permessi ----

grant select (partenza_confermata_il, partenza_confermata_da) on public.partners to authenticated;

revoke execute on function public.posso_gestire(uuid), public.conferma_partenza(uuid, text, int, date, int),
  public.partenza_da_confermare() from public, anon, authenticated;
grant execute on function public.posso_gestire(uuid), public.conferma_partenza(uuid, text, int, date, int)
  to authenticated;

-- ============================================================
-- Growup Team — 008: inserire una persona "in mezzo" alla linea
-- Esempio: nell'app risulta Anna → Giulia, ma lo sponsor vero di Giulia è Paolo, che manca.
-- Si crea Paolo (senza app, gestito da chi lo inserisce) sotto Anna e si spostano sotto di lui
-- Giulia ed eventualmente altri che stavano sotto Anna, con tutto il loro gruppo.
-- Lo può fare chi sta sopra quel punto della linea. Lo storico dei mesi chiusi non cambia.
-- ============================================================

create or replace function public.inserisci_in_mezzo(
  p_nome               text,
  p_sotto              uuid[],
  p_data_iscrizione    date default null,
  p_qualifica          text default null,
  p_percentuale        int  default null,
  p_qualifica_mese     date default null,
  p_pagamenti          int  default 0
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io      uuid := public.my_partner_id();
  sponsor uuid;
  quanti  int;
  p       public.partners;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if length(btrim(coalesce(p_nome, ''))) = 0 then
    raise exception 'nome_mancante';
  end if;
  if p_sotto is null or cardinality(p_sotto) = 0 then
    raise exception 'posizione_non_valida';
  end if;
  -- tutti devono avere lo stesso sponsor, e quello sponsor devo essere io o qualcuno del mio gruppo
  select count(distinct x.sponsor_id), min(x.sponsor_id::text)::uuid into quanti, sponsor
    from public.partners x where x.id = any(p_sotto);
  if quanti <> 1 or sponsor is null or (select count(*) from public.partners x where x.id = any(p_sotto)) <> cardinality(p_sotto)
     or io = any(p_sotto) or not public.is_in_downline(sponsor) then
    raise exception 'posizione_non_valida';
  end if;
  if p_data_iscrizione is not null and p_data_iscrizione > (now() at time zone 'Europe/Rome')::date then
    raise exception 'data_futura';
  end if;
  if p_qualifica is not null
     and not exists (select 1 from public.stage_requirements s where s.chiave = p_qualifica) then
    raise exception 'qualifica_non_valida';
  end if;
  if p_percentuale is not null and p_percentuale not in (3, 6, 9, 12, 15, 18, 21) then
    raise exception 'percentuale_non_valida';
  end if;

  insert into public.partners (nome, sponsor_id, stato, gestore_id, data_iscrizione,
                               qualifica_iniziale, percentuale_iniziale, qualifica_iniziale_mese,
                               pagamenti_iniziali, consenso_confermato_il, creato_da)
  values (btrim(p_nome), sponsor, 'gestito', io, p_data_iscrizione,
          p_qualifica, p_percentuale, date_trunc('month', p_qualifica_mese)::date,
          coalesce(p_pagamenti, 0), now(), io)
  returning * into p;

  update public.partners set sponsor_id = p.id where id = any(p_sotto);
  return to_jsonb(p) - 'chiave_hash';
end;
$$;

revoke execute on function public.inserisci_in_mezzo(text, uuid[], date, text, int, date, int) from public, anon, authenticated;
grant execute on function public.inserisci_in_mezzo(text, uuid[], date, text, int, date, int) to authenticated;

-- ============================================================
-- Growup Team — 009: cancellare una persona e cambiare sponsor
--   - cancella_partner: per i codici che Amway cancella a fine anno (o una richiesta di
--     cancellazione dei dati). Lo fanno lo sponsor e tutta l'upline. Chi stava sotto la
--     persona cancellata sale al suo sponsor, con tutto il suo gruppo; i dati della persona
--     (attività, obiettivi, storico, telefoni collegati) vengono cancellati con lei.
--   - cambia_sponsor: sposta una persona (con tutto il suo gruppo) sotto un altro sponsor.
--     Solo Stefano e Alessia (admin).
-- ============================================================

create or replace function public.cancella_partner(p_partner uuid)
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io    uuid := public.my_partner_id();
  t     public.partners;
  saliti int;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into t from public.partners where id = p_partner;
  if not found then
    raise exception 'partner_inesistente';
  end if;
  if t.sponsor_id is null or t.id = io or not public.is_in_downline(t.id) then
    raise exception 'non_autorizzato';
  end if;

  -- chi stava sotto sale al suo sponsor
  update public.partners set sponsor_id = t.sponsor_id where sponsor_id = t.id;
  get diagnostics saliti = row_count;
  -- i riferimenti alla persona cancellata passano a chi cancella o si svuotano
  update public.partners set gestore_id = io where gestore_id = t.id;
  update public.partners set creato_da = null where creato_da = t.id;

  delete from public.partners where id = t.id;
  return saliti;
end;
$$;

create or replace function public.cambia_sponsor(p_partner uuid, p_sponsor uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  p public.partners;
begin
  if not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  if p_partner = p_sponsor
     or not exists (select 1 from public.partners where id = p_sponsor)
     or (select sponsor_id from public.partners where id = p_partner) is null then
    raise exception 'posizione_non_valida';
  end if;
  -- il nuovo sponsor non può stare nel gruppo della persona che sposto
  if exists (
    with recursive su(id, sponsor_id, livello) as (
      select x.id, x.sponsor_id, 0 from public.partners x where x.id = p_sponsor
      union all
      select x.id, x.sponsor_id, su.livello + 1 from public.partners x join su on x.id = su.sponsor_id
      where su.livello < 200
    )
    select 1 from su where su.id = p_partner
  ) then
    raise exception 'posizione_non_valida';
  end if;

  update public.partners set sponsor_id = p_sponsor where id = p_partner returning * into p;
  return to_jsonb(p) - 'chiave_hash';
end;
$$;

revoke execute on function public.cancella_partner(uuid), public.cambia_sponsor(uuid, uuid) from public, anon, authenticated;
grant execute on function public.cancella_partner(uuid), public.cambia_sponsor(uuid, uuid) to authenticated;

-- ============================================================
-- Growup Team — 011: cambiare sponsor anche verso qualcuno del proprio gruppo
-- Caso: per errore Marco risulta sopra Luca, ma è Luca lo sponsor di Marco.
-- "Metti Marco sotto Luca": Luca (con il suo gruppo) sale al posto di Marco, sotto lo sponsor
-- di Marco; poi Marco (con il resto del suo gruppo) passa sotto Luca. Niente giri.
-- Resta solo per Stefano e Alessia (admin). Sostituisce la funzione di 009.
-- ============================================================

create or replace function public.cambia_sponsor(p_partner uuid, p_sponsor uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  p          public.partners;
  vecchio    uuid;
begin
  if not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  select sponsor_id into vecchio from public.partners where id = p_partner;
  if p_partner = p_sponsor
     or not exists (select 1 from public.partners where id = p_sponsor)
     or vecchio is null then
    raise exception 'posizione_non_valida';
  end if;
  -- il nuovo sponsor sta nel gruppo della persona che sposto: prima sale lui al suo posto
  if exists (
    with recursive su(id, sponsor_id, livello) as (
      select x.id, x.sponsor_id, 0 from public.partners x where x.id = p_sponsor
      union all
      select x.id, x.sponsor_id, su.livello + 1 from public.partners x join su on x.id = su.sponsor_id
      where su.livello < 200
    )
    select 1 from su where su.id = p_partner
  ) then
    update public.partners set sponsor_id = vecchio where id = p_sponsor;
  end if;

  update public.partners set sponsor_id = p_sponsor where id = p_partner returning * into p;
  return to_jsonb(p) - 'chiave_hash';
end;
$$;

revoke execute on function public.cambia_sponsor(uuid, uuid) from public, anon, authenticated;
grant execute on function public.cambia_sponsor(uuid, uuid) to authenticated;

-- ============================================================
-- Growup Team — 012: preferiti
-- Ognuno segna come preferite alcune persone del proprio gruppo, per seguirle da vicino: compaiono nella
-- sezione "Preferiti" della pagina Gruppo (al posto dell'imbuto). Sono del profilo, quindi uguali su tutti
-- i telefoni collegati (Stefano e Alessia vedono gli stessi). Nessuno vede i preferiti degli altri.
-- ============================================================

create table if not exists public.preferiti (
  partner_id   uuid not null references public.partners(id) on delete cascade,
  preferito_id uuid not null references public.partners(id) on delete cascade,
  creato_il    timestamptz not null default now(),
  primary key (partner_id, preferito_id),
  check (partner_id <> preferito_id)
);

alter table public.preferiti enable row level security;

drop policy if exists preferiti_leggi on public.preferiti;
create policy preferiti_leggi on public.preferiti for select to authenticated
  using (partner_id = public.my_partner_id());

drop policy if exists preferiti_aggiungi on public.preferiti;
create policy preferiti_aggiungi on public.preferiti for insert to authenticated
  with check (partner_id = public.my_partner_id() and preferito_id <> partner_id and public.is_in_downline(preferito_id));

drop policy if exists preferiti_togli on public.preferiti;
create policy preferiti_togli on public.preferiti for delete to authenticated
  using (partner_id = public.my_partner_id());

revoke all on public.preferiti from anon, authenticated;
grant select, insert, delete on public.preferiti to authenticated;

-- ============================================================
-- Growup Team — 013: il primo obiettivo
-- Ogni partner scrive quanto vuole guadagnare al mese, entro quando e perché. L'app traduce la cifra nella
-- prima tappa che la vale (guadagno_mese di stage_requirements) e mostra il percorso per arrivarci.
-- Il "perché" lo vede solo la persona: sponsor e upline leggono cifra e data con obiettivi_gruppo().
-- ============================================================

create table if not exists public.obiettivi (
  partner_id    uuid primary key references public.partners(id) on delete cascade,
  cifra_mese    numeric not null check (cifra_mese > 0 and cifra_mese < 1000000),
  entro         date not null,
  perche        text check (perche is null or length(perche) <= 1000),
  creato_il     timestamptz not null default now(),
  aggiornato_il timestamptz not null default now()
);

alter table public.obiettivi enable row level security;

drop policy if exists obiettivi_leggi on public.obiettivi;
create policy obiettivi_leggi on public.obiettivi for select to authenticated
  using (partner_id = public.my_partner_id());
drop policy if exists obiettivi_scrivi on public.obiettivi;
create policy obiettivi_scrivi on public.obiettivi for insert to authenticated
  with check (partner_id = public.my_partner_id());
drop policy if exists obiettivi_aggiorna on public.obiettivi;
create policy obiettivi_aggiorna on public.obiettivi for update to authenticated
  using (partner_id = public.my_partner_id()) with check (partner_id = public.my_partner_id());

revoke all on public.obiettivi from anon, authenticated;
grant select, insert, update on public.obiettivi to authenticated;

-- sponsor e upline: cifra e data di chi è nel loro gruppo, senza il perché
create or replace function public.obiettivi_gruppo()
returns table (partner_id uuid, cifra_mese numeric, entro date)
language sql
stable
security definer
set search_path = public
as $$
  select o.partner_id, o.cifra_mese, o.entro
  from public.obiettivi o
  where o.partner_id <> public.my_partner_id() and public.is_in_downline(o.partner_id)
$$;

revoke execute on function public.obiettivi_gruppo() from public, anon, authenticated;
grant execute on function public.obiettivi_gruppo() to authenticated;

-- ============================================================
-- Growup Team — 014: copia di sicurezza dei dati
-- Il piano gratuito di Supabase non fa copie automatiche. copia_dati() restituisce in un solo file (JSON)
-- tutte le tabelle dell'app: dall'app, Stefano e Alessia (admin) la scaricano con "Copia dei dati" una volta
-- al mese e la conservano (Google Drive). I collegamenti dei telefoni (accessi) non servono: si rientra con i link.
-- ============================================================

create or replace function public.copia_dati()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  return jsonb_build_object(
    'app', 'Growup Team',
    'creata_il', now(),
    'tabelle', jsonb_build_object(
      'partners',           coalesce((select jsonb_agg(to_jsonb(t) order by t.creato_il) from public.partners t), '[]'),
      'activities',         coalesce((select jsonb_agg(to_jsonb(t)) from public.activities t), '[]'),
      'goals',              coalesce((select jsonb_agg(to_jsonb(t)) from public.goals t), '[]'),
      'monthly_goals',      coalesce((select jsonb_agg(to_jsonb(t)) from public.monthly_goals t), '[]'),
      'monthly_totals',     coalesce((select jsonb_agg(to_jsonb(t)) from public.monthly_totals t), '[]'),
      'obiettivi',          coalesce((select jsonb_agg(to_jsonb(t)) from public.obiettivi t), '[]'),
      'preferiti',          coalesce((select jsonb_agg(to_jsonb(t)) from public.preferiti t), '[]'),
      'settings',           coalesce((select jsonb_agg(to_jsonb(t)) from public.settings t), '[]'),
      'stage_requirements', coalesce((select jsonb_agg(to_jsonb(t) order by t.ordine) from public.stage_requirements t), '[]'),
      'percent_levels',     coalesce((select jsonb_agg(to_jsonb(t)) from public.percent_levels t), '[]')
    )
  );
end;
$$;

revoke execute on function public.copia_dati() from public, anon, authenticated;
grant execute on function public.copia_dati() to authenticated;

-- ============================================================
-- Growup Team — 015: codice Amway Partner e import dei VPP dal report Amway (CSV)
-- Si lancia dopo 014 (anche in un'installazione da zero).
--   - codice_amway: il numero IBO di ogni persona (solo cifre, uno per persona). Chi aggiunge
--     a mano una persona lo scrive (obbligatorio); chi entra dal link d'invito può scriverlo dopo.
--   - imposta_codice_amway: il proprio codice, o quello di una persona senza app che gestisco.
--   - aggiungi_con_codice / inserisci_in_mezzo_con_codice: come aggiungi_partner e
--     inserisci_in_mezzo, con il codice obbligatorio, tutto in un colpo (se il codice è già
--     usato non si crea niente).
--   - importa_vpp: ognuno importa il CSV della propria linea, scaricato dal sito Amway; il file
--     resta sul telefono, arrivano solo persona e VPP. Aggiorna i VPP del mese per me e per le
--     persone senza app che gestisco (posso_gestire): chi usa l'app non viene mai toccato.
--     Registra la differenza come "Aggiorna il totale" (attività rettifica), come a mano.
-- ============================================================

alter table public.partners
  add column if not exists codice_amway text check (codice_amway ~ '^[0-9]{4,12}$');
create unique index if not exists partners_codice_amway_idx on public.partners (codice_amway);

grant select (codice_amway) on public.partners to authenticated;

create or replace function public.imposta_codice_amway(p_partner uuid, p_codice text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io     uuid := public.my_partner_id();
  codice text := nullif(regexp_replace(coalesce(p_codice, ''), '[^0-9]', '', 'g'), '');
  p      public.partners;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if p_partner is distinct from io and not public.posso_gestire(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  if codice is not null and codice !~ '^[0-9]{4,12}$' then
    raise exception 'codice_amway_non_valido';
  end if;
  begin
    update public.partners set codice_amway = codice where id = p_partner returning * into p;
  exception when unique_violation then
    raise exception 'codice_amway_usato';
  end;
  return to_jsonb(p) - 'chiave_hash';
end;
$$;

create or replace function public.aggiungi_con_codice(
  p_nome               text,
  p_sponsor            uuid,
  p_codice_amway       text,
  p_data_iscrizione    date default null,
  p_qualifica          text default null,
  p_percentuale        int  default null,
  p_qualifica_mese     date default null,
  p_pagamenti          int  default 0
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  p jsonb;
begin
  if nullif(regexp_replace(coalesce(p_codice_amway, ''), '[^0-9]', '', 'g'), '') is null then
    raise exception 'codice_amway_mancante';
  end if;
  p := public.aggiungi_partner(p_nome, p_sponsor, p_data_iscrizione, p_qualifica, p_percentuale,
                               p_qualifica_mese, p_pagamenti);
  return public.imposta_codice_amway((p->>'id')::uuid, p_codice_amway);
end;
$$;

create or replace function public.inserisci_in_mezzo_con_codice(
  p_nome               text,
  p_sotto              uuid[],
  p_codice_amway       text,
  p_data_iscrizione    date default null,
  p_qualifica          text default null,
  p_percentuale        int  default null,
  p_qualifica_mese     date default null,
  p_pagamenti          int  default 0
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  p jsonb;
begin
  if nullif(regexp_replace(coalesce(p_codice_amway, ''), '[^0-9]', '', 'g'), '') is null then
    raise exception 'codice_amway_mancante';
  end if;
  p := public.inserisci_in_mezzo(p_nome, p_sotto, p_data_iscrizione, p_qualifica, p_percentuale,
                                 p_qualifica_mese, p_pagamenti);
  return public.imposta_codice_amway((p->>'id')::uuid, p_codice_amway);
end;
$$;

-- p_righe: [{ "partner_id": "…", "vpp": 123.45 }, …]. Il mese è quello scritto nel file:
-- il mese in corso, o il precedente fino al giorno di chiusura (dopo è congelato).
-- Reimportare lo stesso mese sostituisce il valore: si registra solo la differenza.
create or replace function public.importa_vpp(p_mese date, p_righe jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io        uuid := public.my_partner_id();
  mese      date := date_trunc('month', p_mese)::date;
  oggi      date := (now() at time zone 'Europe/Rome')::date;
  giorno    date;
  r         jsonb;
  pid       uuid;
  vpp       numeric;
  attuale   numeric;
  diff      numeric;
  aggiornati int := 0;
  invariati  int := 0;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if p_mese is null or jsonb_typeof(p_righe) is distinct from 'array' or jsonb_array_length(p_righe) > 5000 then
    raise exception 'import_non_valido';
  end if;
  giorno := case when mese = date_trunc('month', oggi)::date then oggi
                 else (mese + interval '1 month' - interval '1 day')::date end;
  if not public.mese_aperto(giorno) then
    raise exception 'mese_chiuso';
  end if;

  for r in select * from jsonb_array_elements(p_righe) loop
    pid := (r->>'partner_id')::uuid;
    vpp := round((r->>'vpp')::numeric, 2);
    if vpp is null or vpp < 0 or vpp > 100000 then
      raise exception 'import_non_valido';
    end if;
    if pid is distinct from io and not public.posso_gestire(pid) then
      raise exception 'non_autorizzato';
    end if;
    select coalesce(sum(a.vp), 0) into attuale from public.activities a
     where a.partner_id = pid and a.tipo in ('ordine', 'rettifica')
       and a.data >= mese and a.data < (mese + interval '1 month')::date;
    diff := vpp - attuale;
    if diff = 0 then
      invariati := invariati + 1;
    else
      insert into public.activities (partner_id, tipo, vp, data) values (pid, 'rettifica', diff, giorno);
      aggiornati := aggiornati + 1;
    end if;
  end loop;
  return jsonb_build_object('aggiornati', aggiornati, 'invariati', invariati);
end;
$$;

revoke execute on function public.imposta_codice_amway(uuid, text),
  public.aggiungi_con_codice(text, uuid, text, date, text, int, date, int),
  public.inserisci_in_mezzo_con_codice(text, uuid[], text, date, text, int, date, int),
  public.importa_vpp(date, jsonb) from public, anon, authenticated;
grant execute on function public.imposta_codice_amway(uuid, text),
  public.aggiungi_con_codice(text, uuid, text, date, text, int, date, int),
  public.inserisci_in_mezzo_con_codice(text, uuid[], text, date, text, int, date, int),
  public.importa_vpp(date, jsonb) to authenticated;

-- ============================================================
-- Growup Team — 016: la rete dal report Amway (struttura flessibile)
-- Si lancia dopo 015 (anche in un'installazione da zero).
--   - Le persone senza app ("gestito") arrivano solo dall'import del report Amway e le vede
--     SOLO chi le ha importate (gestore_id). Chi usa l'app lo vede tutta la sua upline.
--   - Chi usa l'app sta sempre sotto qualcuno che usa l'app (o la radice): la parte condivisa
--     della struttura è uguale per tutti; ognuno ci aggiunge le proprie persone importate.
--   - Si entra dal link d'invito con il codice Amway obbligatorio: se il codice è già stato
--     importato da qualcuno sopra, si prende quel profilo (diventa "usa l'app").
--   - VP di gruppo, linee e percentuale si calcolano per chi guarda; lo storico si congela
--     per chi guarda (monthly_totals.visto_da).
--   - Niente più inserimenti a mano, "in mezzo", cambia sponsor e link per i gestiti.
--   - Esclusi dell'import (solo codici) e persone nascoste: di ognuno, privati.
-- ============================================================

-- ---- Codici: unici tra chi usa l'app; tra le persone importate, unici per chi le importa ----

drop index if exists public.partners_codice_amway_idx;
create unique index if not exists partners_codice_condiviso_idx on public.partners (codice_amway)
  where stato <> 'gestito';
create unique index if not exists partners_codice_importato_idx on public.partners (gestore_id, codice_amway)
  where stato = 'gestito';

-- ---- Chi vedo: io; chi usa l'app nella mia downline; le persone che ho importato io ----

create or replace function public.vedo(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select target = public.my_partner_id()
      or (public.is_in_downline(target)
          and exists (select 1 from public.partners p
                       where p.id = target and (p.stato <> 'gestito' or p.gestore_id = public.my_partner_id())))
$$;

-- Scrivo per un altro solo per le persone senza app che ho importato io.
create or replace function public.posso_gestire(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.partners p
    where p.id = target
      and p.stato = 'gestito'
      and p.gestore_id = public.my_partner_id()
      and p.id <> public.my_partner_id()
  )
$$;

alter policy partners_leggo_me_e_downline on public.partners using (public.vedo(id));
alter policy activities_leggo on public.activities using (public.vedo(partner_id));
alter policy goals_leggo on public.goals using (public.vedo(partner_id));
alter policy mgoals_leggo on public.monthly_goals using (public.vedo(partner_id));
alter policy preferiti_aggiungi on public.preferiti
  with check (partner_id = public.my_partner_id() and preferito_id <> partner_id and public.vedo(preferito_id));

create or replace function public.obiettivi_gruppo()
returns table (partner_id uuid, cifra_mese numeric, entro date)
language sql
stable
security definer
set search_path = public
as $$
  select o.partner_id, o.cifra_mese, o.entro
  from public.obiettivi o
  where o.partner_id <> public.my_partner_id() and public.vedo(o.partner_id)
$$;

-- ---- Il primo antenato che usa l'app (o la radice) ----

create or replace function public.antenato_con_app(p_partner uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  with recursive su(id, sponsor_id, stato, livello) as (
    select p.id, p.sponsor_id, p.stato, 0 from public.partners p
     where p.id = (select sponsor_id from public.partners where id = p_partner)
    union all
    select p.id, p.sponsor_id, p.stato, su.livello + 1
    from public.partners p join su on p.id = su.sponsor_id
    where su.stato = 'gestito' and su.livello < 200
  )
  select id from su where stato <> 'gestito' or sponsor_id is null order by livello limit 1
$$;

-- Un profilo importato diventa "usa l'app": sale sotto il primo antenato che usa l'app;
-- le copie dello stesso codice importate da altri spariscono e le loro persone passano sotto di lui.
create or replace function public.diventa_attivo(p_partner uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  t public.partners;
  c record;
begin
  select * into t from public.partners where id = p_partner;
  if t.stato <> 'gestito' then
    return;
  end if;
  if t.codice_amway is not null then
    for c in select id from public.partners
              where stato = 'gestito' and codice_amway = t.codice_amway and id <> t.id loop
      update public.partners set sponsor_id = t.id where sponsor_id = c.id;
      update public.partners set gestore_id = null where gestore_id = c.id;
      delete from public.partners where id = c.id;
    end loop;
  end if;
  begin
    update public.partners
       set stato = 'attivo', gestore_id = null,
           sponsor_id = coalesce(public.antenato_con_app(t.id), t.sponsor_id)
     where id = t.id;
  exception when unique_violation then
    raise exception 'codice_amway_attivo';
  end;
end;
$$;

-- Quanti livelli sopra una persona (la radice è 0): tra più copie importate vale quella di chi è più vicino.
create or replace function public.profondita(p_partner uuid)
returns int
language sql
stable
security definer
set search_path = public
as $$
  with recursive su(id, sponsor_id, livello) as (
    select p.id, p.sponsor_id, 0 from public.partners p where p.id = p_partner
    union all
    select p.id, p.sponsor_id, su.livello + 1 from public.partners p join su on p.id = su.sponsor_id
    where su.livello < 200
  )
  select coalesce(max(livello), 0) from su
$$;

-- ---- Si entra dal link d'invito, con il codice Amway obbligatorio ----

create or replace function public.entra_con_invito(
  p_codice             text,
  p_nome               text,
  p_codice_amway       text,
  p_data_iscrizione    date default null,
  p_qualifica          text default null,
  p_qualifica_mese     date default null,
  p_pagamenti          int  default 0,
  p_percentuale        int  default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  uid     uuid := auth.uid();
  sponsor uuid;
  codice  text := nullif(regexp_replace(coalesce(p_codice_amway, ''), '[^0-9]', '', 'g'), '');
  chiave  text := public.nuova_chiave_segreta();
  copia   uuid;
  p       public.partners;
begin
  if uid is null then
    raise exception 'non_autenticato';
  end if;
  if exists (select 1 from public.accessi where user_id = uid) then
    raise exception 'profilo_esistente';
  end if;
  select id into sponsor from public.partners where codice_invito = upper(btrim(p_codice));
  if sponsor is null then
    raise exception 'codice_non_valido';
  end if;
  if length(btrim(coalesce(p_nome, ''))) = 0 then
    raise exception 'nome_mancante';
  end if;
  if codice is null then
    raise exception 'codice_amway_mancante';
  end if;
  if codice !~ '^[0-9]{4,12}$' then
    raise exception 'codice_amway_non_valido';
  end if;
  if exists (select 1 from public.partners where codice_amway = codice and stato <> 'gestito') then
    raise exception 'codice_amway_attivo';
  end if;
  if p_data_iscrizione is not null and p_data_iscrizione > (now() at time zone 'Europe/Rome')::date then
    raise exception 'data_futura';
  end if;
  if p_qualifica is not null
     and not exists (select 1 from public.stage_requirements s where s.chiave = p_qualifica) then
    raise exception 'qualifica_non_valida';
  end if;
  if p_percentuale is not null and p_percentuale not in (3, 6, 9, 12, 15, 18, 21) then
    raise exception 'percentuale_non_valida';
  end if;

  -- il codice è già stato importato: si prende il profilo, solo se chi invita gli sta sopra
  if exists (select 1 from public.partners where codice_amway = codice and stato = 'gestito') then
    select x.id into copia from public.partners x
     where x.codice_amway = codice and x.stato = 'gestito'
       and exists (
         with recursive su(id, sponsor_id, livello) as (
           select y.id, y.sponsor_id, 0 from public.partners y where y.id = x.sponsor_id
           union all
           select y.id, y.sponsor_id, su.livello + 1 from public.partners y join su on y.id = su.sponsor_id
           where su.livello < 200
         )
         select 1 from su where su.id = sponsor)
     order by (x.gestore_id = sponsor) desc, public.profondita(x.gestore_id) desc, x.creato_il, x.id
     limit 1;
    if copia is null then
      raise exception 'codice_amway_altra_linea';
    end if;
    update public.partners
       set nome = btrim(p_nome), chiave_hash = public.impronta(chiave), data_iscrizione = p_data_iscrizione,
           qualifica_iniziale = p_qualifica, percentuale_iniziale = p_percentuale,
           qualifica_iniziale_mese = date_trunc('month', p_qualifica_mese)::date,
           pagamenti_iniziali = coalesce(p_pagamenti, 0), privacy_accettata_il = now(), ultimo_aggiornamento = now(),
           partenza_confermata_il = case when p_qualifica is null and p_percentuale is null then now() end,
           partenza_confermata_da = null
     where id = copia;
    perform public.diventa_attivo(copia);
    select * into p from public.partners where id = copia;
  else
    insert into public.partners (nome, sponsor_id, stato, chiave_hash, codice_amway, data_iscrizione,
                                 qualifica_iniziale, percentuale_iniziale, qualifica_iniziale_mese, pagamenti_iniziali,
                                 privacy_accettata_il, ultimo_aggiornamento)
    values (btrim(p_nome), sponsor, 'attivo', public.impronta(chiave), codice, p_data_iscrizione,
            p_qualifica, p_percentuale, date_trunc('month', p_qualifica_mese)::date, coalesce(p_pagamenti, 0),
            now(), now())
    returning * into p;
    update public.partners set creato_da = p.id where id = p.id returning * into p;
  end if;

  insert into public.accessi (user_id, partner_id) values (uid, p.id);
  return jsonb_build_object('profilo', to_jsonb(p) - 'chiave_hash', 'chiave', chiave);
end;
$$;

-- Con la chiave personale di un profilo importato (link mandati prima di questa versione):
-- diventa "usa l'app" con le stesse regole.
create or replace function public.entra_con_chiave(p_chiave text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  p   public.partners;
begin
  if uid is null then
    raise exception 'non_autenticato';
  end if;
  select * into p from public.partners where chiave_hash = public.impronta(p_chiave);
  if not found then
    raise exception 'chiave_non_valida';
  end if;

  insert into public.accessi (user_id, partner_id) values (uid, p.id)
  on conflict (user_id) do update set partner_id = excluded.partner_id, creato_il = now();

  if p.stato = 'gestito' then
    perform public.diventa_attivo(p.id);
  elsif p.stato <> 'attivo' then
    update public.partners set stato = 'attivo', gestore_id = null where id = p.id;
  end if;
  select * into p from public.partners where id = p.id;
  return to_jsonb(p) - 'chiave_hash';
end;
$$;

-- Chi ha scritto il dato non si cambia, ma se quella persona viene cancellata il riferimento si svuota
-- (prima il trigger lo rimetteva e la cancellazione falliva).
create or replace function public.attivita_prima()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.inserito_da := coalesce(public.my_partner_id(), new.inserito_da);
    new.inserito_il := now();
  else
    new.partner_id  := old.partner_id;
    new.inserito_da := case when new.inserito_da is null then null else old.inserito_da end;
    new.inserito_il := old.inserito_il;
  end if;
  return new;
end;
$$;

-- ---- Esclusi dell'import (solo i codici) e persone nascoste: di ognuno, privati ----

create table if not exists public.esclusi_import (
  partner_id  uuid not null references public.partners(id) on delete cascade,
  codice      text not null check (codice ~ '^[0-9]{4,12}$'),
  creato_il   timestamptz not null default now(),
  primary key (partner_id, codice)
);
alter table public.esclusi_import enable row level security;
drop policy if exists esclusi_leggi on public.esclusi_import;
create policy esclusi_leggi on public.esclusi_import for select to authenticated
  using (partner_id = public.my_partner_id());
drop policy if exists esclusi_togli on public.esclusi_import;
create policy esclusi_togli on public.esclusi_import for delete to authenticated
  using (partner_id = public.my_partner_id());
revoke all on public.esclusi_import from anon, authenticated;
grant select, delete on public.esclusi_import to authenticated;

-- Nascosta: sparisce dalla mia struttura (con il suo gruppo) ma i suoi VP contano lo stesso.
create table if not exists public.nascosti (
  partner_id   uuid not null references public.partners(id) on delete cascade,
  nascosto_id  uuid not null references public.partners(id) on delete cascade,
  creato_il    timestamptz not null default now(),
  primary key (partner_id, nascosto_id),
  check (partner_id <> nascosto_id)
);
alter table public.nascosti enable row level security;
drop policy if exists nascosti_leggi on public.nascosti;
create policy nascosti_leggi on public.nascosti for select to authenticated
  using (partner_id = public.my_partner_id());
drop policy if exists nascosti_aggiungi on public.nascosti;
create policy nascosti_aggiungi on public.nascosti for insert to authenticated
  with check (partner_id = public.my_partner_id() and nascosto_id <> partner_id and public.vedo(nascosto_id));
drop policy if exists nascosti_togli on public.nascosti;
create policy nascosti_togli on public.nascosti for delete to authenticated
  using (partner_id = public.my_partner_id());
revoke all on public.nascosti from anon, authenticated;
grant select, insert, delete on public.nascosti to authenticated;

-- ---- Cancellare: le mie persone importate (diventano escluse) o chi usa l'app (codice non rinnovato) ----

create or replace function public.cancella_partner(p_partner uuid)
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io    uuid := public.my_partner_id();
  t     public.partners;
  saliti int;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into t from public.partners where id = p_partner;
  if not found then
    raise exception 'partner_inesistente';
  end if;
  if t.sponsor_id is null or t.id = io or not public.vedo(t.id) then
    raise exception 'non_autorizzato';
  end if;

  -- chi stava sotto sale al suo sponsor (sotto chi usa l'app ci sono solo persone che usano l'app
  -- o persone importate, quindi la regola "chi usa l'app sta sotto chi usa l'app" resta vera)
  update public.partners set sponsor_id = t.sponsor_id where sponsor_id = t.id;
  get diagnostics saliti = row_count;
  update public.partners set gestore_id = null where gestore_id = t.id and stato <> 'gestito';
  -- le persone importate da chi viene cancellato non le vede più nessuno: si cancellano con lui
  delete from public.partners where gestore_id = t.id and stato = 'gestito';
  update public.partners set creato_da = null where creato_da = t.id;
  if t.stato = 'gestito' and t.codice_amway is not null then
    insert into public.esclusi_import (partner_id, codice) values (io, t.codice_amway) on conflict do nothing;
  end if;

  delete from public.partners where id = t.id;
  return saliti;
end;
$$;

-- ---- Import della rete dal report Amway ----
-- p_io:       { "codice": "1234567", "vpp": 400 }       (il mio codice si salva se non c'è)
-- p_persone:  [{ "codice", "nome", "sponsor", "vpp" }]     le mie persone importate (nuove o già presenti),
--             nell'ordine del report (prima lo sponsor); "sponsor" = codice della prima persona sopra di lei
--             presente nell'app (io, chi usa l'app, mie importate); null = sotto di me
-- p_attivi:   [{ "codice", "sponsor" }]                    chi usa l'app: il suo sponsor secondo il report
--             (codice del primo antenato che usa l'app)
-- p_esclusi:  codici da non riproporre;  p_cancella: mie persone importate non più nel report
create or replace function public.importa_rete(p_mese date, p_io jsonb, p_persone jsonb, p_attivi jsonb,
                                               p_esclusi text[], p_cancella uuid[])
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io        uuid := public.my_partner_id();
  mio       text;
  r         jsonb;
  cod       text;
  sp        uuid;
  x         public.partners;
  righe     jsonb := '[]'::jsonb;
  aggiunte  int := 0;
  spostate  int := 0;
  cancellate int := 0;
  esito     jsonb;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if jsonb_typeof(p_persone) is distinct from 'array' or jsonb_typeof(p_attivi) is distinct from 'array'
     or jsonb_array_length(p_persone) > 5000 then
    raise exception 'import_non_valido';
  end if;

  -- il mio codice
  select codice_amway into mio from public.partners where id = io;
  cod := nullif(regexp_replace(coalesce(p_io->>'codice', ''), '[^0-9]', '', 'g'), '');
  if mio is null and cod is not null then
    perform public.imposta_codice_amway(io, cod);
    mio := cod;
  elsif cod is distinct from mio then
    raise exception 'import_di_altri';
  end if;
  righe := righe || jsonb_build_object('partner_id', io, 'vpp', p_io->'vpp');

  -- le mie copie di persone che ora usano l'app: spariscono, le mie persone sotto di loro passano a chi usa l'app
  for x in select g.* from public.partners g
            where g.stato = 'gestito' and g.gestore_id = io and g.codice_amway is not null
              and exists (select 1 from public.partners a where a.codice_amway = g.codice_amway
                           and a.stato <> 'gestito' and public.vedo(a.id)) loop
    update public.partners set sponsor_id = (select a.id from public.partners a
                                               where a.codice_amway = x.codice_amway and a.stato <> 'gestito')
     where sponsor_id = x.id;
    delete from public.partners where id = x.id;
  end loop;

  -- le mie persone importate: si creano o si spostano nella posizione del report
  for r in select * from jsonb_array_elements(p_persone) loop
    cod := nullif(regexp_replace(coalesce(r->>'codice', ''), '[^0-9]', '', 'g'), '');
    if cod is null or cod !~ '^[0-9]{4,12}$' or cod = mio then
      raise exception 'import_non_valido';
    end if;
    sp := null;
    if r->>'sponsor' is not null and r->>'sponsor' <> mio then
      select a.id into sp from public.partners a
       where a.codice_amway = r->>'sponsor' and a.stato <> 'gestito' and public.vedo(a.id);
      if sp is null then
        select g.id into sp from public.partners g
         where g.codice_amway = r->>'sponsor' and g.stato = 'gestito' and g.gestore_id = io;
      end if;
    end if;
    sp := coalesce(sp, io);
    select * into x from public.partners g where g.codice_amway = cod and g.stato = 'gestito' and g.gestore_id = io;
    if found then
      if x.sponsor_id is distinct from sp and sp <> x.id and not exists (
           with recursive giu(id) as (
             select x.id union all select p.id from public.partners p join giu on p.sponsor_id = giu.id)
           select 1 from giu where giu.id = sp) then
        update public.partners set sponsor_id = sp where id = x.id;
        spostate := spostate + 1;
      end if;
    else
      if exists (select 1 from public.partners a where a.codice_amway = cod and a.stato <> 'gestito' and public.vedo(a.id)) then
        continue;   -- usa già l'app: non si importa
      end if;
      if length(btrim(coalesce(r->>'nome', ''))) = 0 then
        raise exception 'import_non_valido';
      end if;
      insert into public.partners (nome, sponsor_id, stato, gestore_id, codice_amway, consenso_confermato_il, creato_da)
      values (left(btrim(r->>'nome'), 80), sp, 'gestito', io, cod, now(), io)
      returning * into x;
      aggiunte := aggiunte + 1;
    end if;
    delete from public.esclusi_import where partner_id = io and codice = cod;
    if r ? 'vpp' then
      righe := righe || jsonb_build_object('partner_id', x.id, 'vpp', r->'vpp');
    end if;
  end loop;

  -- chi usa l'app: sotto il suo sponsor secondo il report (solo nel mio gruppo, mai in un giro)
  for r in select * from jsonb_array_elements(p_attivi) loop
    select * into x from public.partners a
     where a.codice_amway = r->>'codice' and a.stato <> 'gestito' and a.id <> io and public.vedo(a.id);
    if not found then
      continue;
    end if;
    sp := null;
    if r->>'sponsor' is null or r->>'sponsor' = mio then
      sp := io;
    else
      select a.id into sp from public.partners a
       where a.codice_amway = r->>'sponsor' and a.stato <> 'gestito' and public.vedo(a.id);
    end if;
    if sp is null or sp = x.sponsor_id or sp = x.id then
      continue;
    end if;
    if exists (with recursive giu(id) as (
                 select x.id union all select p.id from public.partners p join giu on p.sponsor_id = giu.id)
               select 1 from giu where giu.id = sp) then
      continue;
    end if;
    update public.partners set sponsor_id = sp where id = x.id;
    spostate := spostate + 1;
  end loop;

  -- non più nel report: solo le mie persone importate
  for x in select * from public.partners where id = any(coalesce(p_cancella, '{}')) loop
    if not public.posso_gestire(x.id) then
      raise exception 'non_autorizzato';
    end if;
    perform public.cancella_partner(x.id);
    cancellate := cancellate + 1;
  end loop;

  -- esclusi: non si ripropongono
  insert into public.esclusi_import (partner_id, codice)
  select io, c from unnest(coalesce(p_esclusi, '{}')) c where c ~ '^[0-9]{4,12}$'
  on conflict do nothing;

  esito := public.importa_vpp(p_mese, righe);
  return esito || jsonb_build_object('aggiunte', aggiunte, 'spostate', spostate, 'cancellate', cancellate);
end;
$$;

-- ---- Calcoli per chi guarda: chi usa l'app più le persone importate da chi guarda ----

create or replace function public.calcola_mese(p_mese date, p_radice uuid, p_chi uuid)
returns table (partner_id uuid, sponsor_id uuid, vp_personali numeric, vp_gruppo numeric,
               linee_attive int, percentuale int, qualifica text)
language sql
stable
security definer
set search_path = public
as $$
  with recursive
  albero(id, sponsor_id) as (
    select p.id, p.sponsor_id from public.partners p where p.id = p_radice
    union all
    select p.id, p.sponsor_id from public.partners p join albero a on p.sponsor_id = a.id
    where p.stato <> 'gestito' or p.gestore_id = p_chi
  ),
  sotto(antenato, discendente) as (
    select id, id from albero
    union all
    select s.antenato, a.id from sotto s join albero a on a.sponsor_id = s.discendente
  ),
  personali as (
    select a.id, a.sponsor_id,
           coalesce((select sum(x.vp) from public.activities x
                      where x.partner_id = a.id and x.tipo in ('ordine', 'rettifica')
                        and x.data >= date_trunc('month', p_mese)::date
                        and x.data < (date_trunc('month', p_mese) + interval '1 month')::date), 0) as vp
    from albero a
  ),
  gruppo as (
    select s.antenato as id, sum(p.vp) as vp
    from sotto s join personali p on p.id = s.discendente
    group by s.antenato
  ),
  soglia as (
    select coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100) as v
  ),
  base as (
    select p.id, p.sponsor_id, p.vp as vp_personali, g.vp as vp_gruppo
    from personali p join gruppo g on g.id = p.id
  )
  select b.id, b.sponsor_id, b.vp_personali, b.vp_gruppo,
         (select count(*)::int from base f, soglia where f.sponsor_id = b.id and f.vp_gruppo >= soglia.v),
         (select max(l.percentuale) from public.percent_levels l where l.vp_gruppo <= b.vp_gruppo),
         (select s.chiave from public.stage_requirements s, soglia
           where s.ordine >= 3
             and b.vp_personali >= s.vp_personali
             and (s.vp_gruppo is null or b.vp_gruppo >= s.vp_gruppo)
             and (s.linee is null or
                  (select count(*) from base f where f.sponsor_id = b.id
                     and f.vp_gruppo >= coalesce(s.vp_linea, soglia.v)) >= s.linee)
           order by s.ordine desc limit 1)
  from base b
$$;

-- lo storico si congela per chi guarda: ognuno ritrova i suoi numeri di allora
alter table public.monthly_totals add column if not exists visto_da uuid references public.partners(id) on delete cascade;
update public.monthly_totals set visto_da = partner_id where visto_da is null;
alter table public.monthly_totals alter column visto_da set not null;
alter table public.monthly_totals drop constraint if exists monthly_totals_pkey;
alter table public.monthly_totals add primary key (visto_da, partner_id, mese);
alter policy totali_leggo on public.monthly_totals using (visto_da = public.my_partner_id());

create or replace function public.riepilogo_mese(p_mese date)
returns table (partner_id uuid, sponsor_id uuid, vp_personali numeric, vp_gruppo numeric,
               linee_attive int, percentuale int, qualifica text, chiuso boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  m  date := date_trunc('month', p_mese)::date;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if exists (select 1 from public.monthly_totals t where t.visto_da = io and t.partner_id = io and t.mese = m) then
    return query
      select t.partner_id, p.sponsor_id, t.vp_personali, t.vp_gruppo, t.linee_attive,
             t.percentuale, t.qualifica, true
      from public.monthly_totals t join public.partners p on p.id = t.partner_id
      where t.visto_da = io and t.mese = m and public.vedo(t.partner_id);
  else
    return query
      select c.partner_id, c.sponsor_id, c.vp_personali, c.vp_gruppo, c.linee_attive,
             c.percentuale, c.qualifica, false
      from public.calcola_mese(m, io, io) c;
  end if;
end;
$$;

create or replace function public.chiudi_mese(p_mese date)
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  m date := date_trunc('month', p_mese)::date;
  n int;
begin
  insert into public.monthly_totals (visto_da, partner_id, mese, vp_personali, vp_gruppo, linee_attive, percentuale, qualifica)
  select v.id, c.partner_id, m, c.vp_personali, c.vp_gruppo, c.linee_attive, c.percentuale, c.qualifica
  from public.partners v
  cross join lateral public.calcola_mese(m, v.id, v.id) c
  where v.stato <> 'gestito'
  on conflict (visto_da, partner_id, mese) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- ---- Copia di sicurezza: anche le tabelle nuove ----

create or replace function public.copia_dati()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  return jsonb_build_object(
    'app', 'Growup Team',
    'creata_il', now(),
    'tabelle', jsonb_build_object(
      'partners',           coalesce((select jsonb_agg(to_jsonb(t) order by t.creato_il) from public.partners t), '[]'),
      'activities',         coalesce((select jsonb_agg(to_jsonb(t)) from public.activities t), '[]'),
      'goals',              coalesce((select jsonb_agg(to_jsonb(t)) from public.goals t), '[]'),
      'monthly_goals',      coalesce((select jsonb_agg(to_jsonb(t)) from public.monthly_goals t), '[]'),
      'monthly_totals',     coalesce((select jsonb_agg(to_jsonb(t)) from public.monthly_totals t), '[]'),
      'obiettivi',          coalesce((select jsonb_agg(to_jsonb(t)) from public.obiettivi t), '[]'),
      'preferiti',          coalesce((select jsonb_agg(to_jsonb(t)) from public.preferiti t), '[]'),
      'esclusi_import',     coalesce((select jsonb_agg(to_jsonb(t)) from public.esclusi_import t), '[]'),
      'nascosti',           coalesce((select jsonb_agg(to_jsonb(t)) from public.nascosti t), '[]'),
      'settings',           coalesce((select jsonb_agg(to_jsonb(t)) from public.settings t), '[]'),
      'stage_requirements', coalesce((select jsonb_agg(to_jsonb(t) order by t.ordine) from public.stage_requirements t), '[]'),
      'percent_levels',     coalesce((select jsonb_agg(to_jsonb(t)) from public.percent_levels t), '[]')
    )
  );
end;
$$;

-- ---- Chi usa l'app e oggi sta sotto una persona senza app sale sotto il primo antenato che usa l'app ----

update public.partners p set sponsor_id = public.antenato_con_app(p.id)
 where p.stato <> 'gestito'
   and exists (select 1 from public.partners s where s.id = p.sponsor_id and s.stato = 'gestito');

-- ---- Permessi: funzioni nuove; chiuse quelle degli inserimenti a mano ----

revoke execute on function public.vedo(uuid), public.antenato_con_app(uuid), public.diventa_attivo(uuid), public.profondita(uuid),
  public.entra_con_invito(text, text, text, date, text, date, int, int),
  public.importa_rete(date, jsonb, jsonb, jsonb, text[], uuid[]),
  public.calcola_mese(date, uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.vedo(uuid), public.entra_con_invito(text, text, text, date, text, date, int, int),
  public.importa_rete(date, jsonb, jsonb, jsonb, text[], uuid[])
  to authenticated;

revoke execute on function public.iscrivi_con_codice(text, text, date, text, date, int, int),
  public.aggiungi_partner(text, uuid, date, text, int, date, int),
  public.aggiungi_con_codice(text, uuid, text, date, text, int, date, int),
  public.inserisci_in_mezzo(text, uuid[], date, text, int, date, int),
  public.inserisci_in_mezzo_con_codice(text, uuid[], text, date, text, int, date, int),
  public.cambia_sponsor(uuid, uuid), public.link_per_gestito(uuid)
  from public, anon, authenticated;

-- ============================================================
-- Growup Team — 017: inviti degli admin, struttura "ricucita", numeri ufficiali dal report Amway
-- Si lancia dopo 016 (anche in un'installazione da zero). Va incollata nell'SQL Editor.
--   - Inviti degli admin: "Invita sotto questa persona" (il codice d'invito di chiunque, anche di
--     una persona importata, per i gruppi dei Platino che il report non mostra) e "Invita chi manca
--     sopra" (link speciale, valido una volta: chi entra va tra lo sponsor e la persona).
--   - Struttura "ricucita": chi ha lo sponsor che io non vedo (per esempio sotto una persona
--     importata da altri) compare sotto il primo sopra di lui che vedo; i calcoli seguono la stessa regola.
--   - Numeri ufficiali dal report: chi importa salva VPP, VPG, percentuale e i VPG delle linee
--     frontali (solo numeri e codici) di sé e delle persone del report che ha nell'app. Il riepilogo
--     del mese e la chiusura usano questi numeri; la qualifica si calcola sulla struttura del report.
--   - Il codice Amway lo corregge solo un admin (errore di battitura all'ingresso).
-- ============================================================

-- ---- Inviti speciali degli admin ----

create table if not exists public.inviti_admin (
  codice      text primary key,
  sponsor_id  uuid not null references public.partners(id) on delete cascade,
  sopra_di    uuid[] not null,
  creato_da   uuid references public.partners(id) on delete set null,
  creato_il   timestamptz not null default now(),
  usato_il    timestamptz,
  usato_da    uuid references public.partners(id) on delete set null
);
alter table public.inviti_admin enable row level security;
revoke all on public.inviti_admin from anon, authenticated;   -- solo dalle funzioni

-- i codici d'invito non si ripetono neanche tra i link speciali
create or replace function public.nuovo_codice()
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(alfabeto, 1 + floor(random() * length(alfabeto))::int, 1);
    end loop;
    exit when not exists (select 1 from public.partners where codice_invito = c)
          and not exists (select 1 from public.inviti_admin where codice = c);
  end loop;
  return c;
end;
$$;

-- "Invita chi manca sopra": la persona (e gli altri frontali spuntati dello stesso sponsor) passerà
-- sotto chi entra con questo link. Solo admin.
create or replace function public.crea_invito_sopra(p_partner uuid, p_altri uuid[] default '{}')
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  t public.partners;
  c text := public.nuovo_codice();
begin
  if not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  select * into t from public.partners where id = p_partner;
  if not found or t.sponsor_id is null or not public.vedo(t.id) then
    raise exception 'posizione_non_valida';
  end if;
  if exists (select 1 from unnest(coalesce(p_altri, '{}')) a
              where not exists (select 1 from public.partners x where x.id = a and x.sponsor_id = t.sponsor_id)) then
    raise exception 'posizione_non_valida';
  end if;
  insert into public.inviti_admin (codice, sponsor_id, sopra_di, creato_da)
  values (c, t.sponsor_id, array[t.id] || coalesce(p_altri, '{}'), public.my_partner_id());
  return c;
end;
$$;

-- Prima di entrare: il nome dello sponsor, anche per i link speciali.
create or replace function public.sponsor_da_codice(p_codice text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select btrim(nome) from public.partners where codice_invito = upper(btrim(p_codice))),
    (select btrim(p.nome) from public.inviti_admin i join public.partners p on p.id = i.sponsor_id
      where i.codice = upper(btrim(p_codice)) and i.usato_il is null))
$$;

create or replace function public.entra_con_invito(
  p_codice             text,
  p_nome               text,
  p_codice_amway       text,
  p_data_iscrizione    date default null,
  p_qualifica          text default null,
  p_qualifica_mese     date default null,
  p_pagamenti          int  default 0,
  p_percentuale        int  default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  uid     uuid := auth.uid();
  sponsor uuid;
  codice  text := nullif(regexp_replace(coalesce(p_codice_amway, ''), '[^0-9]', '', 'g'), '');
  chiave  text := public.nuova_chiave_segreta();
  copia   uuid;
  invito  public.inviti_admin;
  p       public.partners;
begin
  if uid is null then
    raise exception 'non_autenticato';
  end if;
  if exists (select 1 from public.accessi where user_id = uid) then
    raise exception 'profilo_esistente';
  end if;
  select id into sponsor from public.partners where codice_invito = upper(btrim(p_codice));
  if sponsor is null then
    -- link speciale degli admin: "chi manca sopra", valido una volta sola
    select * into invito from public.inviti_admin ia where ia.codice = upper(btrim(p_codice)) and ia.usato_il is null;
    sponsor := invito.sponsor_id;
  end if;
  if sponsor is null then
    raise exception 'codice_non_valido';
  end if;
  if length(btrim(coalesce(p_nome, ''))) = 0 then
    raise exception 'nome_mancante';
  end if;
  if codice is null then
    raise exception 'codice_amway_mancante';
  end if;
  if codice !~ '^[0-9]{4,12}$' then
    raise exception 'codice_amway_non_valido';
  end if;
  if exists (select 1 from public.partners where codice_amway = codice and stato <> 'gestito') then
    raise exception 'codice_amway_attivo';
  end if;
  if p_data_iscrizione is not null and p_data_iscrizione > (now() at time zone 'Europe/Rome')::date then
    raise exception 'data_futura';
  end if;
  if p_qualifica is not null
     and not exists (select 1 from public.stage_requirements s where s.chiave = p_qualifica) then
    raise exception 'qualifica_non_valida';
  end if;
  if p_percentuale is not null and p_percentuale not in (3, 6, 9, 12, 15, 18, 21) then
    raise exception 'percentuale_non_valida';
  end if;

  -- il codice è già stato importato: si prende il profilo, solo se chi invita gli sta sopra
  if exists (select 1 from public.partners where codice_amway = codice and stato = 'gestito') then
    select x.id into copia from public.partners x
     where x.codice_amway = codice and x.stato = 'gestito'
       and exists (
         with recursive su(id, sponsor_id, livello) as (
           select y.id, y.sponsor_id, 0 from public.partners y where y.id = x.sponsor_id
           union all
           select y.id, y.sponsor_id, su.livello + 1 from public.partners y join su on y.id = su.sponsor_id
           where su.livello < 200
         )
         select 1 from su where su.id = sponsor)
     order by (x.gestore_id = sponsor) desc, public.profondita(x.gestore_id) desc, x.creato_il, x.id
     limit 1;
    if copia is null then
      raise exception 'codice_amway_altra_linea';
    end if;
    update public.partners
       set nome = btrim(p_nome), chiave_hash = public.impronta(chiave), data_iscrizione = p_data_iscrizione,
           qualifica_iniziale = p_qualifica, percentuale_iniziale = p_percentuale,
           qualifica_iniziale_mese = date_trunc('month', p_qualifica_mese)::date,
           pagamenti_iniziali = coalesce(p_pagamenti, 0), privacy_accettata_il = now(), ultimo_aggiornamento = now(),
           partenza_confermata_il = case when p_qualifica is null and p_percentuale is null then now() end,
           partenza_confermata_da = null
     where id = copia;
    perform public.diventa_attivo(copia);
    select * into p from public.partners where id = copia;
  else
    insert into public.partners (nome, sponsor_id, stato, chiave_hash, codice_amway, data_iscrizione,
                                 qualifica_iniziale, percentuale_iniziale, qualifica_iniziale_mese, pagamenti_iniziali,
                                 privacy_accettata_il, ultimo_aggiornamento)
    values (btrim(p_nome), sponsor, 'attivo', public.impronta(chiave), codice, p_data_iscrizione,
            p_qualifica, p_percentuale, date_trunc('month', p_qualifica_mese)::date, coalesce(p_pagamenti, 0),
            now(), now())
    returning * into p;
    update public.partners set creato_da = p.id where id = p.id returning * into p;
  end if;

  if invito.codice is not null then
    update public.partners set sponsor_id = p.id
     where id = any(invito.sopra_di) and sponsor_id = invito.sponsor_id and id <> p.id;
    update public.inviti_admin ia set usato_il = now(), usato_da = p.id where ia.codice = invito.codice;
  end if;

  insert into public.accessi (user_id, partner_id) values (uid, p.id);
  return jsonb_build_object('profilo', to_jsonb(p) - 'chiave_hash', 'chiave', chiave);
end;
$$;

-- ---- Il codice Amway lo corregge solo un admin ----

create or replace function public.imposta_codice_amway(p_partner uuid, p_codice text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  codice text := nullif(regexp_replace(coalesce(p_codice, ''), '[^0-9]', '', 'g'), '');
  p      public.partners;
begin
  if public.my_partner_id() is null then
    raise exception 'non_autenticato';
  end if;
  if not public.sono_admin() or not public.vedo(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  if codice is null or codice !~ '^[0-9]{4,12}$' then
    raise exception 'codice_amway_non_valido';
  end if;
  begin
    update public.partners set codice_amway = codice where id = p_partner returning * into p;
  exception when unique_violation then
    raise exception 'codice_amway_usato';
  end;
  return to_jsonb(p) - 'chiave_hash';
end;
$$;

-- ---- Struttura "ricucita": io e chi vedo, ognuno sotto il primo sopra di lui che vedo ----

create or replace function public.struttura_visibile()
returns table (id uuid, nome text, sponsor_id uuid, stato text, gestore_id uuid, creato_il timestamptz,
               ultimo_aggiornamento timestamptz, codice_amway text, codice_invito text,
               qualifica_iniziale text, percentuale_iniziale int, qualifica_iniziale_mese date,
               pagamenti_iniziali int, partenza_confermata_il timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  with recursive albero(id, visibile, sponsor_visibile) as (
    select p.id, true, null::uuid from public.partners p where p.id = public.my_partner_id()
    union all
    select p.id, (p.stato <> 'gestito' or p.gestore_id = public.my_partner_id()),
           case when a.visibile then a.id else a.sponsor_visibile end
    from public.partners p join albero a on p.sponsor_id = a.id
  )
  select p.id, p.nome, a.sponsor_visibile, p.stato, p.gestore_id, p.creato_il, p.ultimo_aggiornamento,
         p.codice_amway, p.codice_invito, p.qualifica_iniziale, p.percentuale_iniziale, p.qualifica_iniziale_mese,
         p.pagamenti_iniziali, p.partenza_confermata_il
  from albero a join public.partners p on p.id = a.id
  where a.visibile
  order by p.creato_il
$$;

-- ---- Calcoli per chi guarda, sulla struttura "ricucita" ----

create or replace function public.calcola_mese(p_mese date, p_radice uuid, p_chi uuid)
returns table (partner_id uuid, sponsor_id uuid, vp_personali numeric, vp_gruppo numeric,
               linee_attive int, percentuale int, qualifica text)
language sql
stable
security definer
set search_path = public
as $$
  with recursive
  tutto(id, visibile, sponsor_visibile) as (
    select p.id, true, null::uuid from public.partners p where p.id = p_radice
    union all
    select p.id, (p.stato <> 'gestito' or p.gestore_id = p_chi),
           case when t.visibile then t.id else t.sponsor_visibile end
    from public.partners p join tutto t on p.sponsor_id = t.id
  ),
  albero(id, sponsor_id) as (
    select id, sponsor_visibile from tutto where visibile
  ),
  sotto(antenato, discendente) as (
    select id, id from albero
    union all
    select s.antenato, a.id from sotto s join albero a on a.sponsor_id = s.discendente
  ),
  personali as (
    select a.id, a.sponsor_id,
           coalesce((select sum(x.vp) from public.activities x
                      where x.partner_id = a.id and x.tipo in ('ordine', 'rettifica')
                        and x.data >= date_trunc('month', p_mese)::date
                        and x.data < (date_trunc('month', p_mese) + interval '1 month')::date), 0) as vp
    from albero a
  ),
  gruppo as (
    select s.antenato as id, sum(p.vp) as vp
    from sotto s join personali p on p.id = s.discendente
    group by s.antenato
  ),
  soglia as (
    select coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100) as v
  ),
  base as (
    select p.id, p.sponsor_id, p.vp as vp_personali, g.vp as vp_gruppo
    from personali p join gruppo g on g.id = p.id
  )
  select b.id, b.sponsor_id, b.vp_personali, b.vp_gruppo,
         (select count(*)::int from base f, soglia where f.sponsor_id = b.id and f.vp_gruppo >= soglia.v),
         (select max(l.percentuale) from public.percent_levels l where l.vp_gruppo <= b.vp_gruppo),
         (select s.chiave from public.stage_requirements s, soglia
           where s.ordine >= 3
             and b.vp_personali >= s.vp_personali
             and (s.vp_gruppo is null or b.vp_gruppo >= s.vp_gruppo)
             and (s.linee is null or
                  (select count(*) from base f where f.sponsor_id = b.id
                     and f.vp_gruppo >= coalesce(s.vp_linea, soglia.v)) >= s.linee)
           order by s.ordine desc limit 1)
  from base b
$$;

-- ---- Numeri ufficiali dal report Amway (per chi importa) ----

create table if not exists public.numeri_report (
  visto_da        uuid not null references public.partners(id) on delete cascade,
  partner_id      uuid not null references public.partners(id) on delete cascade,
  mese            date not null check (extract(day from mese) = 1),
  vpp             numeric(12,2) not null default 0,
  vpg             numeric(12,2) not null default 0,
  percentuale     int,
  linee           jsonb not null default '[]',   -- [{ "codice": "…", "vpg": 123.4 }]: le linee frontali del report
  linee_nascoste  boolean not null default false, -- il report non mostra il gruppo (Platino)
  aggiornato_il   timestamptz not null default now(),
  primary key (visto_da, partner_id, mese)
);
alter table public.numeri_report enable row level security;
create policy numeri_report_leggo on public.numeri_report for select to authenticated
  using (visto_da = public.my_partner_id());
revoke all on public.numeri_report from anon, authenticated;
grant select on public.numeri_report to authenticated;

-- r: { "vpp", "vpg", "percentuale", "linee": [{codice, vpg}], "nascoste" }
create or replace function public.salva_numeri_report(p_chi uuid, p_partner uuid, p_mese date, r jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if r ? 'vpg' then
    insert into public.numeri_report (visto_da, partner_id, mese, vpp, vpg, percentuale, linee, linee_nascoste)
    values (p_chi, p_partner, date_trunc('month', p_mese)::date, coalesce((r->>'vpp')::numeric, 0),
            coalesce((r->>'vpg')::numeric, 0), nullif(r->>'percentuale', '')::int,
            case when jsonb_typeof(r->'linee') = 'array' then r->'linee' else '[]' end,
            coalesce((r->>'nascoste')::boolean, false))
    on conflict (visto_da, partner_id, mese) do update
      set vpp = excluded.vpp, vpg = excluded.vpg, percentuale = excluded.percentuale,
          linee = excluded.linee, linee_nascoste = excluded.linee_nascoste, aggiornato_il = now();
  end if;
end;
$$;

-- la qualifica del mese sui numeri del report: VPP, VPG e linee frontali del report
create or replace function public.qualifica_report(p_vpp numeric, p_vpg numeric, p_linee jsonb)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select s.chiave from public.stage_requirements s,
         (select coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100) as v) soglia
   where s.ordine >= 3
     and p_vpp >= s.vp_personali
     and (s.vp_gruppo is null or p_vpg >= s.vp_gruppo)
     and (s.linee is null or
          (select count(*) from jsonb_array_elements(p_linee) l
            where (l->>'vpg')::numeric >= coalesce(s.vp_linea, soglia.v)) >= s.linee)
   order by s.ordine desc limit 1
$$;

-- il riepilogo del mese: dal vivo, con i numeri del report dove ci sono
drop function if exists public.riepilogo_mese(date);
create or replace function public.riepilogo_mese(p_mese date)
returns table (partner_id uuid, sponsor_id uuid, vp_personali numeric, vp_gruppo numeric,
               linee_attive int, percentuale int, qualifica text, chiuso boolean,
               da_report boolean, linee_report jsonb, linee_nascoste boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  m  date := date_trunc('month', p_mese)::date;
  soglia numeric := coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100);
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if exists (select 1 from public.monthly_totals t where t.visto_da = io and t.partner_id = io and t.mese = m) then
    return query
      select t.partner_id, s.sponsor_id, t.vp_personali, t.vp_gruppo, t.linee_attive,
             t.percentuale, t.qualifica, true, n.partner_id is not null, n.linee, coalesce(n.linee_nascoste, false)
      from public.monthly_totals t
      join public.struttura_visibile() s on s.id = t.partner_id
      left join public.numeri_report n on n.visto_da = io and n.partner_id = t.partner_id and n.mese = m
      where t.visto_da = io and t.mese = m;
  else
    return query
      select c.partner_id, c.sponsor_id, c.vp_personali,
             coalesce(n.vpg, c.vp_gruppo),
             case when n.partner_id is null then c.linee_attive
                  else (select count(*)::int from jsonb_array_elements(n.linee) l where (l->>'vpg')::numeric >= soglia) end,
             coalesce(n.percentuale, c.percentuale),
             case when n.partner_id is null then c.qualifica else public.qualifica_report(c.vp_personali, n.vpg, n.linee) end,
             false, n.partner_id is not null, n.linee, coalesce(n.linee_nascoste, false)
      from public.calcola_mese(m, io, io) c
      left join public.numeri_report n on n.visto_da = io and n.partner_id = c.partner_id and n.mese = m;
  end if;
end;
$$;

-- la chiusura del mese congela gli stessi numeri che ognuno vede
create or replace function public.chiudi_mese(p_mese date)
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  m date := date_trunc('month', p_mese)::date;
  soglia numeric := coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100);
  n int;
begin
  insert into public.monthly_totals (visto_da, partner_id, mese, vp_personali, vp_gruppo, linee_attive, percentuale, qualifica)
  select v.id, c.partner_id, m, c.vp_personali,
         coalesce(r.vpg, c.vp_gruppo),
         case when r.partner_id is null then c.linee_attive
              else (select count(*)::int from jsonb_array_elements(r.linee) l where (l->>'vpg')::numeric >= soglia) end,
         coalesce(r.percentuale, c.percentuale),
         case when r.partner_id is null then c.qualifica else public.qualifica_report(c.vp_personali, r.vpg, r.linee) end
  from public.partners v
  cross join lateral public.calcola_mese(m, v.id, v.id) c
  left join public.numeri_report r on r.visto_da = v.id and r.partner_id = c.partner_id and r.mese = m
  where v.stato <> 'gestito'
  on conflict (visto_da, partner_id, mese) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

create or replace function public.importa_rete(p_mese date, p_io jsonb, p_persone jsonb, p_attivi jsonb,
                                               p_esclusi text[], p_cancella uuid[])
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io        uuid := public.my_partner_id();
  mio       text;
  r         jsonb;
  cod       text;
  sp        uuid;
  x         public.partners;
  righe     jsonb := '[]'::jsonb;
  aggiunte  int := 0;
  spostate  int := 0;
  cancellate int := 0;
  esito     jsonb;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if jsonb_typeof(p_persone) is distinct from 'array' or jsonb_typeof(p_attivi) is distinct from 'array'
     or jsonb_array_length(p_persone) > 5000 then
    raise exception 'import_non_valido';
  end if;

  -- il mio codice
  select codice_amway into mio from public.partners where id = io;
  cod := nullif(regexp_replace(coalesce(p_io->>'codice', ''), '[^0-9]', '', 'g'), '');
  if mio is null and cod is not null then
    begin
      update public.partners set codice_amway = cod where id = io;
    exception when unique_violation then
      raise exception 'codice_amway_usato';
    end;
    mio := cod;
  elsif cod is distinct from mio then
    raise exception 'import_di_altri';
  end if;
  righe := righe || jsonb_build_object('partner_id', io, 'vpp', p_io->'vpp');
  perform public.salva_numeri_report(io, io, p_mese, p_io);

  -- le mie copie di persone che ora usano l'app: spariscono, le mie persone sotto di loro passano a chi usa l'app
  for x in select g.* from public.partners g
            where g.stato = 'gestito' and g.gestore_id = io and g.codice_amway is not null
              and exists (select 1 from public.partners a where a.codice_amway = g.codice_amway
                           and a.stato <> 'gestito' and public.vedo(a.id)) loop
    update public.partners set sponsor_id = (select a.id from public.partners a
                                               where a.codice_amway = x.codice_amway and a.stato <> 'gestito')
     where sponsor_id = x.id;
    delete from public.partners where id = x.id;
  end loop;

  -- le mie persone importate: si creano o si spostano nella posizione del report
  for r in select * from jsonb_array_elements(p_persone) loop
    cod := nullif(regexp_replace(coalesce(r->>'codice', ''), '[^0-9]', '', 'g'), '');
    if cod is null or cod !~ '^[0-9]{4,12}$' or cod = mio then
      raise exception 'import_non_valido';
    end if;
    sp := null;
    if r->>'sponsor' is not null and r->>'sponsor' <> mio then
      select a.id into sp from public.partners a
       where a.codice_amway = r->>'sponsor' and a.stato <> 'gestito' and public.vedo(a.id);
      if sp is null then
        select g.id into sp from public.partners g
         where g.codice_amway = r->>'sponsor' and g.stato = 'gestito' and g.gestore_id = io;
      end if;
    end if;
    sp := coalesce(sp, io);
    select * into x from public.partners g where g.codice_amway = cod and g.stato = 'gestito' and g.gestore_id = io;
    if found then
      if x.sponsor_id is distinct from sp and sp <> x.id and not exists (
           with recursive giu(id) as (
             select x.id union all select p.id from public.partners p join giu on p.sponsor_id = giu.id)
           select 1 from giu where giu.id = sp) then
        update public.partners set sponsor_id = sp where id = x.id;
        spostate := spostate + 1;
      end if;
    else
      if exists (select 1 from public.partners a where a.codice_amway = cod and a.stato <> 'gestito' and public.vedo(a.id)) then
        continue;   -- usa già l'app: non si importa
      end if;
      if length(btrim(coalesce(r->>'nome', ''))) = 0 then
        raise exception 'import_non_valido';
      end if;
      insert into public.partners (nome, sponsor_id, stato, gestore_id, codice_amway, consenso_confermato_il, creato_da)
      values (left(btrim(r->>'nome'), 80), sp, 'gestito', io, cod, now(), io)
      returning * into x;
      aggiunte := aggiunte + 1;
    end if;
    delete from public.esclusi_import where partner_id = io and codice = cod;
    if r ? 'vpp' then
      righe := righe || jsonb_build_object('partner_id', x.id, 'vpp', r->'vpp');
    end if;
    perform public.salva_numeri_report(io, x.id, p_mese, r);
  end loop;

  -- chi usa l'app: sotto il suo sponsor secondo il report (solo nel mio gruppo, mai in un giro)
  for r in select * from jsonb_array_elements(p_attivi) loop
    select * into x from public.partners a
     where a.codice_amway = r->>'codice' and a.stato <> 'gestito' and a.id <> io and public.vedo(a.id);
    if not found then
      continue;
    end if;
    perform public.salva_numeri_report(io, x.id, p_mese, r);
    sp := null;
    if r->>'sponsor' is null or r->>'sponsor' = mio then
      sp := io;
    else
      select a.id into sp from public.partners a
       where a.codice_amway = r->>'sponsor' and a.stato <> 'gestito' and public.vedo(a.id);
    end if;
    if sp is null or sp = x.sponsor_id or sp = x.id then
      continue;
    end if;
    if exists (with recursive giu(id) as (
                 select x.id union all select p.id from public.partners p join giu on p.sponsor_id = giu.id)
               select 1 from giu where giu.id = sp) then
      continue;
    end if;
    update public.partners set sponsor_id = sp where id = x.id;
    spostate := spostate + 1;
  end loop;

  -- non più nel report: solo le mie persone importate
  for x in select * from public.partners where id = any(coalesce(p_cancella, '{}')) loop
    if not public.posso_gestire(x.id) then
      raise exception 'non_autorizzato';
    end if;
    perform public.cancella_partner(x.id);
    cancellate := cancellate + 1;
  end loop;

  -- esclusi: non si ripropongono
  insert into public.esclusi_import (partner_id, codice)
  select io, c from unnest(coalesce(p_esclusi, '{}')) c where c ~ '^[0-9]{4,12}$'
  on conflict do nothing;

  esito := public.importa_vpp(p_mese, righe);
  return esito || jsonb_build_object('aggiunte', aggiunte, 'spostate', spostate, 'cancellate', cancellate);
end;
$$;

-- ---- Copia di sicurezza: anche le tabelle nuove ----

create or replace function public.copia_dati()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  return jsonb_build_object(
    'app', 'Growup Team',
    'creata_il', now(),
    'tabelle', jsonb_build_object(
      'partners',           coalesce((select jsonb_agg(to_jsonb(t) order by t.creato_il) from public.partners t), '[]'),
      'activities',         coalesce((select jsonb_agg(to_jsonb(t)) from public.activities t), '[]'),
      'goals',              coalesce((select jsonb_agg(to_jsonb(t)) from public.goals t), '[]'),
      'monthly_goals',      coalesce((select jsonb_agg(to_jsonb(t)) from public.monthly_goals t), '[]'),
      'monthly_totals',     coalesce((select jsonb_agg(to_jsonb(t)) from public.monthly_totals t), '[]'),
      'numeri_report',      coalesce((select jsonb_agg(to_jsonb(t)) from public.numeri_report t), '[]'),
      'obiettivi',          coalesce((select jsonb_agg(to_jsonb(t)) from public.obiettivi t), '[]'),
      'preferiti',          coalesce((select jsonb_agg(to_jsonb(t)) from public.preferiti t), '[]'),
      'esclusi_import',     coalesce((select jsonb_agg(to_jsonb(t)) from public.esclusi_import t), '[]'),
      'nascosti',           coalesce((select jsonb_agg(to_jsonb(t)) from public.nascosti t), '[]'),
      'inviti_admin',       coalesce((select jsonb_agg(to_jsonb(t)) from public.inviti_admin t), '[]'),
      'settings',           coalesce((select jsonb_agg(to_jsonb(t)) from public.settings t), '[]'),
      'stage_requirements', coalesce((select jsonb_agg(to_jsonb(t) order by t.ordine) from public.stage_requirements t), '[]'),
      'percent_levels',     coalesce((select jsonb_agg(to_jsonb(t)) from public.percent_levels t), '[]')
    )
  );
end;
$$;

-- ---- Permessi ----

revoke execute on function public.crea_invito_sopra(uuid, uuid[]), public.struttura_visibile(),
  public.salva_numeri_report(uuid, uuid, date, jsonb), public.qualifica_report(numeric, numeric, jsonb),
  public.riepilogo_mese(date)
  from public, anon, authenticated;
grant execute on function public.crea_invito_sopra(uuid, uuid[]), public.struttura_visibile(), public.riepilogo_mese(date)
  to authenticated;

-- ============================================================
-- Growup Team — 018: nessuno cancella, import sempre completo, ognuno nasconde chi vuole
-- Si lancia dopo 017 (anche in un'installazione da zero). Va incollata nell'SQL Editor.
--   - Nessuno cancella persone dall'app (neanche gli admin): "Cancella dalla struttura" è chiusa.
--   - L'import è sempre completo: tutte le persone del report entrano nella struttura di chi importa.
--     Chi importa può nascondere le nuove persone (per esempio chi ha 0 VP) già nell'anteprima.
--   - Chi non è più nel report resta, segnato "non più nel report" e nascosto (si può rivedere).
--   - Le persone nascoste contano sempre nei VP personali e di gruppo.
--   - Gli esclusi della versione precedente diventano persone nascoste al primo import.
-- ============================================================

alter table public.partners add column if not exists fuori_report_dal date;
grant select (fuori_report_dal) on public.partners to authenticated;

-- nessuno cancella
revoke execute on function public.cancella_partner(uuid) from public, anon, authenticated;

-- l'import con le regole nuove (cambiano i nomi degli ultimi due parametri)
drop function if exists public.importa_rete(date, jsonb, jsonb, jsonb, text[], uuid[]);
create or replace function public.importa_rete(p_mese date, p_io jsonb, p_persone jsonb, p_attivi jsonb,
                                               p_nascondi text[], p_fuori uuid[])
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io        uuid := public.my_partner_id();
  mio       text;
  r         jsonb;
  cod       text;
  sp        uuid;
  x         public.partners;
  righe     jsonb := '[]'::jsonb;
  aggiunte  int := 0;
  spostate  int := 0;
  fuori     int := 0;
  esito     jsonb;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if jsonb_typeof(p_persone) is distinct from 'array' or jsonb_typeof(p_attivi) is distinct from 'array'
     or jsonb_array_length(p_persone) > 5000 then
    raise exception 'import_non_valido';
  end if;

  -- il mio codice
  select codice_amway into mio from public.partners where id = io;
  cod := nullif(regexp_replace(coalesce(p_io->>'codice', ''), '[^0-9]', '', 'g'), '');
  if mio is null and cod is not null then
    begin
      update public.partners set codice_amway = cod where id = io;
    exception when unique_violation then
      raise exception 'codice_amway_usato';
    end;
    mio := cod;
  elsif cod is distinct from mio then
    raise exception 'import_di_altri';
  end if;
  righe := righe || jsonb_build_object('partner_id', io, 'vpp', p_io->'vpp');
  perform public.salva_numeri_report(io, io, p_mese, p_io);

  -- le mie copie di persone che ora usano l'app: spariscono, le mie persone sotto di loro passano a chi usa l'app
  for x in select g.* from public.partners g
            where g.stato = 'gestito' and g.gestore_id = io and g.codice_amway is not null
              and exists (select 1 from public.partners a where a.codice_amway = g.codice_amway
                           and a.stato <> 'gestito' and public.vedo(a.id)) loop
    update public.partners set sponsor_id = (select a.id from public.partners a
                                               where a.codice_amway = x.codice_amway and a.stato <> 'gestito')
     where sponsor_id = x.id;
    delete from public.partners where id = x.id;
  end loop;

  -- le mie persone importate: si creano o si spostano nella posizione del report
  for r in select * from jsonb_array_elements(p_persone) loop
    cod := nullif(regexp_replace(coalesce(r->>'codice', ''), '[^0-9]', '', 'g'), '');
    if cod is null or cod !~ '^[0-9]{4,12}$' or cod = mio then
      raise exception 'import_non_valido';
    end if;
    sp := null;
    if r->>'sponsor' is not null and r->>'sponsor' <> mio then
      select a.id into sp from public.partners a
       where a.codice_amway = r->>'sponsor' and a.stato <> 'gestito' and public.vedo(a.id);
      if sp is null then
        select g.id into sp from public.partners g
         where g.codice_amway = r->>'sponsor' and g.stato = 'gestito' and g.gestore_id = io;
      end if;
    end if;
    sp := coalesce(sp, io);
    select * into x from public.partners g where g.codice_amway = cod and g.stato = 'gestito' and g.gestore_id = io;
    if found then
      if x.sponsor_id is distinct from sp and sp <> x.id and not exists (
           with recursive giu(id) as (
             select x.id union all select p.id from public.partners p join giu on p.sponsor_id = giu.id)
           select 1 from giu where giu.id = sp) then
        update public.partners set sponsor_id = sp where id = x.id;
        spostate := spostate + 1;
      end if;
    else
      if exists (select 1 from public.partners a where a.codice_amway = cod and a.stato <> 'gestito' and public.vedo(a.id)) then
        continue;   -- usa già l'app: non si importa
      end if;
      if length(btrim(coalesce(r->>'nome', ''))) = 0 then
        raise exception 'import_non_valido';
      end if;
      insert into public.partners (nome, sponsor_id, stato, gestore_id, codice_amway, consenso_confermato_il, creato_da)
      values (left(btrim(r->>'nome'), 80), sp, 'gestito', io, cod, now(), io)
      returning * into x;
      aggiunte := aggiunte + 1;
      -- nuova persona: nascosta se chi importa l'ha scelto (o l'aveva esclusa con la versione precedente)
      if cod = any(coalesce(p_nascondi, '{}'))
         or exists (select 1 from public.esclusi_import e where e.partner_id = io and e.codice = cod) then
        insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      end if;
    end if;
    delete from public.esclusi_import where partner_id = io and codice = cod;
    -- è (di nuovo) nel report
    update public.partners set fuori_report_dal = null where id = x.id and fuori_report_dal is not null;
    if r ? 'vpp' then
      righe := righe || jsonb_build_object('partner_id', x.id, 'vpp', r->'vpp');
    end if;
    perform public.salva_numeri_report(io, x.id, p_mese, r);
  end loop;

  -- chi usa l'app: sotto il suo sponsor secondo il report (solo nel mio gruppo, mai in un giro)
  for r in select * from jsonb_array_elements(p_attivi) loop
    select * into x from public.partners a
     where a.codice_amway = r->>'codice' and a.stato <> 'gestito' and a.id <> io and public.vedo(a.id);
    if not found then
      continue;
    end if;
    perform public.salva_numeri_report(io, x.id, p_mese, r);
    sp := null;
    if r->>'sponsor' is null or r->>'sponsor' = mio then
      sp := io;
    else
      select a.id into sp from public.partners a
       where a.codice_amway = r->>'sponsor' and a.stato <> 'gestito' and public.vedo(a.id);
    end if;
    if sp is null or sp = x.sponsor_id or sp = x.id then
      continue;
    end if;
    if exists (with recursive giu(id) as (
                 select x.id union all select p.id from public.partners p join giu on p.sponsor_id = giu.id)
               select 1 from giu where giu.id = sp) then
      continue;
    end if;
    update public.partners set sponsor_id = sp where id = x.id;
    spostate := spostate + 1;
  end loop;

  -- non più nel report: nessuno si cancella; restano segnate e nascoste (si possono rivedere)
  for x in select * from public.partners where id = any(coalesce(p_fuori, '{}')) loop
    if not public.posso_gestire(x.id) then
      raise exception 'non_autorizzato';
    end if;
    if x.fuori_report_dal is null then
      update public.partners set fuori_report_dal = date_trunc('month', p_mese)::date where id = x.id;
      insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      fuori := fuori + 1;
    end if;
  end loop;

  esito := public.importa_vpp(p_mese, righe);
  return esito || jsonb_build_object('aggiunte', aggiunte, 'spostate', spostate, 'fuori', fuori);
end;
$$;

-- la struttura con il segno "non più nel report" (cambia il risultato: si ricrea, e con lei il riepilogo che la usa)
drop function if exists public.riepilogo_mese(date);
drop function if exists public.struttura_visibile();
create or replace function public.struttura_visibile()
returns table (id uuid, nome text, sponsor_id uuid, stato text, gestore_id uuid, creato_il timestamptz,
               ultimo_aggiornamento timestamptz, codice_amway text, codice_invito text,
               qualifica_iniziale text, percentuale_iniziale int, qualifica_iniziale_mese date,
               pagamenti_iniziali int, partenza_confermata_il timestamptz, fuori_report_dal date)
language sql
stable
security definer
set search_path = public
as $$
  with recursive albero(id, visibile, sponsor_visibile) as (
    select p.id, true, null::uuid from public.partners p where p.id = public.my_partner_id()
    union all
    select p.id, (p.stato <> 'gestito' or p.gestore_id = public.my_partner_id()),
           case when a.visibile then a.id else a.sponsor_visibile end
    from public.partners p join albero a on p.sponsor_id = a.id
  )
  select p.id, p.nome, a.sponsor_visibile, p.stato, p.gestore_id, p.creato_il, p.ultimo_aggiornamento,
         p.codice_amway, p.codice_invito, p.qualifica_iniziale, p.percentuale_iniziale, p.qualifica_iniziale_mese,
         p.pagamenti_iniziali, p.partenza_confermata_il, p.fuori_report_dal
  from albero a join public.partners p on p.id = a.id
  where a.visibile
  order by p.creato_il
$$;

create or replace function public.riepilogo_mese(p_mese date)
returns table (partner_id uuid, sponsor_id uuid, vp_personali numeric, vp_gruppo numeric,
               linee_attive int, percentuale int, qualifica text, chiuso boolean,
               da_report boolean, linee_report jsonb, linee_nascoste boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  m  date := date_trunc('month', p_mese)::date;
  soglia numeric := coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100);
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if exists (select 1 from public.monthly_totals t where t.visto_da = io and t.partner_id = io and t.mese = m) then
    return query
      select t.partner_id, s.sponsor_id, t.vp_personali, t.vp_gruppo, t.linee_attive,
             t.percentuale, t.qualifica, true, n.partner_id is not null, n.linee, coalesce(n.linee_nascoste, false)
      from public.monthly_totals t
      join public.struttura_visibile() s on s.id = t.partner_id
      left join public.numeri_report n on n.visto_da = io and n.partner_id = t.partner_id and n.mese = m
      where t.visto_da = io and t.mese = m;
  else
    return query
      select c.partner_id, c.sponsor_id, c.vp_personali,
             coalesce(n.vpg, c.vp_gruppo),
             case when n.partner_id is null then c.linee_attive
                  else (select count(*)::int from jsonb_array_elements(n.linee) l where (l->>'vpg')::numeric >= soglia) end,
             coalesce(n.percentuale, c.percentuale),
             case when n.partner_id is null then c.qualifica else public.qualifica_report(c.vp_personali, n.vpg, n.linee) end,
             false, n.partner_id is not null, n.linee, coalesce(n.linee_nascoste, false)
      from public.calcola_mese(m, io, io) c
      left join public.numeri_report n on n.visto_da = io and n.partner_id = c.partner_id and n.mese = m;
  end if;
end;
$$;

revoke execute on function public.importa_rete(date, jsonb, jsonb, jsonb, text[], uuid[]), public.struttura_visibile(),
  public.riepilogo_mese(date)
  from public, anon, authenticated;
grant execute on function public.importa_rete(date, jsonb, jsonb, jsonb, text[], uuid[]), public.struttura_visibile(),
  public.riepilogo_mese(date)
  to authenticated;

-- ============================================================
-- Growup Team — 019: il punto di partenza non lo conferma più nessuno (18 ottobre 2026).
-- Decisione di Stefano: ognuno è responsabile di dichiarare il giusto; i numeri veri arrivano dal report Amway.
-- Lo sponsor e l'upline non confermano né correggono più; ognuno può correggere solo il proprio.
-- Le colonne partenza_confermata_il / partenza_confermata_da restano (ferme): niente cancellazioni.

revoke execute on function public.conferma_partenza(uuid, text, int, date, int) from public, anon, authenticated;

create or replace function public.modifica_partenza(
  p_qualifica        text default null,
  p_percentuale      int  default null,
  p_qualifica_mese   date default null,
  p_pagamenti        int  default 0
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  p  public.partners;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if p_qualifica is not null
     and not exists (select 1 from public.stage_requirements s where s.chiave = p_qualifica) then
    raise exception 'qualifica_non_valida';
  end if;
  if p_percentuale is not null and p_percentuale not in (3, 6, 9, 12, 15, 18, 21) then
    raise exception 'percentuale_non_valida';
  end if;
  update public.partners
     set qualifica_iniziale = p_qualifica,
         percentuale_iniziale = p_percentuale,
         qualifica_iniziale_mese = date_trunc('month', p_qualifica_mese)::date,
         pagamenti_iniziali = least(greatest(coalesce(p_pagamenti, 0), 0), 12)
   where id = io
  returning * into p;
  return to_jsonb(p) - 'chiave_hash';
end;
$$;

revoke execute on function public.modifica_partenza(text, int, date, int) from public, anon, authenticated;
grant execute on function public.modifica_partenza(text, int, date, int) to authenticated;

-- ============================================================
-- Growup Team — 020: la Lista dentro Growup (18 ottobre 2026).
-- Ognuno tiene qui le persone della sua lista e il percorso fino al sì (In lista → Contattato → Invitato → Piano →
-- Follow-up → Chiusura), come nella mini app "Dalla Lista al Sì".
-- Decisione di Stefano: nomi e dettagli li vede SOLO chi li inserisce (né sponsor, né upline, né admin);
-- l'upline vede soltanto i numeri (numeri_persone). La copia degli admin (copia_dati) non contiene queste tabelle.
-- Segnare un passo conta da solo l'attività: Contatto → contatto, Piano → piano, Chiusura "Cliente" → cliente.

create table if not exists public.persone (
  id             uuid primary key default gen_random_uuid(),
  proprietario   uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  nome           text not null check (length(btrim(nome)) between 1 and 80),
  contatto       text check (length(contatto) <= 80),
  origine        text check (length(origine) <= 80),
  note           text check (length(note) <= 2000),
  -- il punto più avanti raggiunto nel percorso e, se chiusa, com'è finita: li calcola persona_ricalcola dai passi
  fase           text not null default 'lista' check (fase in ('lista', 'contattato', 'invitato', 'piano', 'followup')),
  esito          text check (esito in ('partner', 'cliente', 'non_ora', 'no')),
  prossima_data  date,
  prossima_nota  text check (length(prossima_nota) <= 200),
  creato_il      timestamptz not null default now(),
  aggiornato_il  timestamptz not null default now()
);
create index if not exists persone_proprietario_idx on public.persone (proprietario);

create table if not exists public.passi (
  id            uuid primary key default gen_random_uuid(),
  persona_id    uuid not null references public.persone(id) on delete cascade,
  proprietario  uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  tipo          text not null check (tipo in ('contatto', 'invito', 'piano', 'followup', 'chiusura', 'riapri', 'nota')),
  data          date not null default (now() at time zone 'Europe/Rome')::date check (data >= date '2000-01-01'),
  come          text check (length(come) <= 60),
  reazione      text check (length(reazione) <= 80),
  esito         text check (esito in ('partner', 'cliente', 'non_ora', 'no')),
  nota          text check (length(nota) <= 1000),
  -- passi portati dalla vecchia app: raccontano il passato, non contano attività
  importato     boolean not null default false,
  attivita_id   uuid references public.activities(id) on delete set null,
  creato_il     timestamptz not null default now(),
  constraint passi_chiusura_check check ((tipo = 'chiusura') = (esito is not null))
);
create index if not exists passi_persona_idx on public.passi (persona_id, data);

-- ---- Il punto del percorso e l'esito si ricavano dai passi ----
create or replace function public.persona_ricalcola(p_persona uuid)
returns void
language sql
volatile
security definer
set search_path = public
as $$
  update public.persone p
     set fase = coalesce((select (array['contattato', 'invitato', 'piano', 'followup'])[max(case s.tipo
                            when 'contatto' then 1 when 'invito' then 2 when 'piano' then 3 when 'followup' then 4 end)]
                          from public.passi s where s.persona_id = p.id), 'lista'),
         esito = (select s.esito from public.passi s
                   where s.persona_id = p.id and s.tipo in ('chiusura', 'riapri')
                   order by s.data desc, s.creato_il desc limit 1),
         aggiornato_il = now()
   where p.id = p_persona
$$;

create or replace function public.persone_prima()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.fase := 'lista'; new.esito := null;
    new.creato_il := now();
  else
    new.proprietario := old.proprietario;
    new.creato_il := old.creato_il;
  end if;
  new.aggiornato_il := now();
  return new;
end;
$$;
drop trigger if exists persone_prima on public.persone;
create trigger persone_prima before insert or update on public.persone
for each row execute function public.persone_prima();

create or replace function public.passi_prima()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  pr uuid;
  t  text;
begin
  select proprietario into pr from public.persone where id = new.persona_id;
  if pr is null or (auth.uid() is not null and pr is distinct from public.my_partner_id()) then
    raise exception 'non_autorizzato';
  end if;
  new.proprietario := pr;
  new.creato_il := clock_timestamp();  -- l'ordine dei passi dello stesso giorno
  -- il passo conta l'attività del giorno (mai per i passi importati)
  t := case new.tipo when 'contatto' then 'contatto' when 'piano' then 'piano'
         when 'chiusura' then case when new.esito = 'cliente' then 'cliente' end end;
  new.attivita_id := null;
  if t is not null and not new.importato then
    insert into public.activities (partner_id, tipo, data) values (pr, t, new.data) returning id into new.attivita_id;
  end if;
  return new;
end;
$$;
drop trigger if exists passi_prima on public.passi;
create trigger passi_prima before insert on public.passi
for each row execute function public.passi_prima();

create or replace function public.passi_dopo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- togliendo il passo si toglie l'attività contata; in un mese già chiuso resta (lo storico non cambia).
  -- Togliendo la persona dalla lista, invece, i numeri già contati restano.
  if tg_op = 'DELETE' and old.attivita_id is not null
     and exists (select 1 from public.persone where id = old.persona_id) then
    begin
      delete from public.activities where id = old.attivita_id;
    exception when others then null;
    end;
  end if;
  perform public.persona_ricalcola(coalesce(new.persona_id, old.persona_id));
  return null;
end;
$$;
drop trigger if exists passi_dopo on public.passi;
create trigger passi_dopo after insert or update or delete on public.passi
for each row execute function public.passi_dopo();

-- ---- Solo il proprietario ----
alter table public.persone enable row level security;
alter table public.passi enable row level security;

revoke all on public.persone, public.passi from anon, authenticated;
grant select, delete on public.persone to authenticated;
grant insert (id, nome, contatto, origine, note, prossima_data, prossima_nota) on public.persone to authenticated;
grant update (nome, contatto, origine, note, prossima_data, prossima_nota) on public.persone to authenticated;
grant select, delete on public.passi to authenticated;
grant insert (id, persona_id, tipo, data, come, reazione, esito, nota, importato) on public.passi to authenticated;
grant update (come, reazione, nota) on public.passi to authenticated;

drop policy if exists persone_mie on public.persone;
create policy persone_mie on public.persone for all to authenticated
  using (proprietario = public.my_partner_id()) with check (proprietario = public.my_partner_id());
drop policy if exists passi_miei on public.passi;
create policy passi_miei on public.passi for all to authenticated
  using (proprietario = public.my_partner_id()) with check (proprietario = public.my_partner_id());

-- ---- Per lo sponsor e l'upline: solo i numeri, mai i nomi ----
create or replace function public.numeri_persone(p_partner uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  m date := date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date;
begin
  if public.my_partner_id() is null or not public.vedo(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return jsonb_build_object(
    'in_lista',  (select count(*) from public.persone where proprietario = p_partner and esito is null and fase = 'lista'),
    'in_corso',  (select count(*) from public.persone where proprietario = p_partner and esito is null and fase <> 'lista'),
    'piani_mese', (select count(*) from public.passi where proprietario = p_partner and tipo = 'piano' and data >= m),
    'si_mese',   (select count(*) from public.passi where proprietario = p_partner and tipo = 'chiusura'
                    and esito in ('partner', 'cliente') and data >= m),
    'totale',    (select count(*) from public.persone where proprietario = p_partner));
end;
$$;

revoke execute on function public.persona_ricalcola(uuid), public.passi_prima(), public.passi_dopo(),
  public.numeri_persone(uuid) from public, anon, authenticated;
grant execute on function public.numeri_persone(uuid) to authenticated;

-- ============================================================
-- Growup Team — 021: la Lista su Io (18 ottobre 2026).
-- Su Io compaiono come promemoria tutte le persone con cui è iniziato un percorso (da Contattato in poi).
-- Ognuno può toglierne una da Io e rimetterla dalla sua scheda: è solo una sua scelta di vista.

alter table public.persone add column if not exists nascosta_io boolean not null default false;
grant update (nascosta_io) on public.persone to authenticated;

-- ============================================================
-- Growup Team — 022: il Target dentro Growup (18 ottobre 2026).
-- Le otto domande per chi non conosci (dalla mini app "Target"): il partner crea un invito, lo manda su WhatsApp,
-- il contatto risponde da una pagina di Growup senza accesso e rimanda il codice delle risposte su WhatsApp.
-- Gli inviti li vede solo chi li crea (come la Lista). Il contatto non scrive niente nel database: può solo chiedere
-- se il suo link è ancora aperto (invito_target_aperto), con un identificativo casuale di 6 caratteri.

create table if not exists public.inviti_target (
  id            text primary key check (id ~ '^[A-Z0-9]{6}$'),
  proprietario  uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  nome          text not null check (length(btrim(nome)) between 1 and 80),
  scade         date,
  bloccato      boolean not null default false,
  -- le otto risposte (0, 1 o 2 per domanda), quando il partner apre il codice ricevuto
  risposte      smallint[] check (risposte is null or (array_length(risposte, 1) = 8 and 0 <= all(risposte) and 2 >= all(risposte))),
  risposto_il   timestamptz,
  versione      text check (length(versione) <= 20),
  persona_id    uuid references public.persone(id) on delete set null,
  archiviato    boolean not null default false,
  creato_il     timestamptz not null default now()
);
create index if not exists inviti_target_proprietario_idx on public.inviti_target (proprietario);

alter table public.persone add column if not exists invito_target_id text references public.inviti_target(id) on delete set null;
grant insert (invito_target_id) on public.persone to authenticated;

create or replace function public.inviti_target_prima()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.creato_il := now();
    new.risposte := null; new.risposto_il := null; new.persona_id := null;
  else
    new.id := old.id;
    new.proprietario := old.proprietario;
    new.creato_il := old.creato_il;
    if new.risposte is distinct from old.risposte then new.risposto_il := now(); end if;
  end if;
  return new;
end;
$$;
drop trigger if exists inviti_target_prima on public.inviti_target;
create trigger inviti_target_prima before insert or update on public.inviti_target
for each row execute function public.inviti_target_prima();

alter table public.inviti_target enable row level security;
revoke all on public.inviti_target from anon, authenticated;
grant select, delete on public.inviti_target to authenticated;
grant insert (id, nome, scade) on public.inviti_target to authenticated;
grant update (nome, scade, bloccato, risposte, versione, persona_id, archiviato) on public.inviti_target to authenticated;
drop policy if exists inviti_target_miei on public.inviti_target;
create policy inviti_target_miei on public.inviti_target for all to authenticated
  using (proprietario = public.my_partner_id()) with check (proprietario = public.my_partner_id());

-- Per la pagina del contatto: il link è ancora aperto? (niente nomi, niente risposte)
create or replace function public.invito_target_aperto(p_id text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select case when i.bloccato then 'bloccato'
                               when i.risposte is not null then 'usato'
                               when i.scade < (now() at time zone 'Europe/Rome')::date then 'scaduto'
                               else 'ok' end
                     from public.inviti_target i where i.id = upper(p_id)), 'sconosciuto')
$$;
revoke execute on function public.invito_target_aperto(text), public.inviti_target_prima(),
  public.persone_prima() from public, anon, authenticated;  -- persone_prima: la funzione del trigger della Lista (020)
grant execute on function public.invito_target_aperto(text) to anon, authenticated;

-- ============================================================
-- Growup Team — 023: il Target anche per chi è già nella Lista (18 ottobre 2026).
-- Dalla scheda di una persona della lista si può mandarle le otto domande: l'invito si collega alla persona.

grant update (invito_target_id) on public.persone to authenticated;

-- ============================================================
-- Growup Team — 024: i Clienti dentro Growup (18 ottobre 2026).
-- Dalla mini app "Clienti e Riordini": chi ha preso cosa e quando, quando finisce, chi è da sentire.
-- Un cliente è una persona della Lista chiusa come "Cliente" (una sola scheda per tutto il percorso).
-- Gli ordini NON contano nei VP del mese (decisione di Stefano: i VP arrivano dal report Amway o da "+ Ordine").
-- Tutto visibile solo a chi lo scrive, come la Lista.

alter table public.persone add column if not exists compleanno text check (compleanno ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
alter table public.persone add column if not exists auguri_anno int check (auguri_anno between 2020 and 2100);
alter table public.persone add column if not exists non_compra boolean not null default false;
alter table public.persone add column if not exists lasciati text[] not null default '{}';  -- prodotti che non segue più
grant insert (compleanno) on public.persone to authenticated;
grant update (compleanno, auguri_anno, non_compra, lasciati) on public.persone to authenticated;

create table if not exists public.ordini (
  id            uuid primary key default gen_random_uuid(),
  proprietario  uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  persona_id    uuid not null references public.persone(id) on delete cascade,
  data          date not null default (now() at time zone 'Europe/Rome')::date check (data >= date '2000-01-01'),
  modo          text not null default 'sito' check (modo in ('sito', 'io')),   -- dal sito Amway da solo, o fatto da me
  consegnato    date,
  pagato        date,
  verificato    date,   -- "come ti sei trovato" fatto
  nota          text check (length(nota) <= 500),
  creato_il     timestamptz not null default now()
);
create index if not exists ordini_persona_idx on public.ordini (persona_id, data);

create table if not exists public.righe_ordine (
  id            uuid primary key default gen_random_uuid(),
  ordine_id     uuid not null references public.ordini(id) on delete cascade,
  proprietario  uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  codice        text not null check (length(codice) between 1 and 20),
  nome          text not null check (length(nome) between 1 and 160),
  quantita      int not null default 1 check (quantita between 1 and 99),
  prezzo        numeric(10,2) check (prezzo >= 0 and prezzo <= 100000)
);
create index if not exists righe_ordine_idx on public.righe_ordine (ordine_id);

-- quanto dura un prodotto per me (di base 30 giorni): vale per tutti i miei clienti
create table if not exists public.durate (
  proprietario  uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  codice        text not null check (length(codice) between 1 and 20),
  giorni        int not null check (giorni between 1 and 3650),
  primary key (proprietario, codice)
);

-- l'ordine e le righe sono di chi ha la persona; nessuno scrive sulle persone degli altri
create or replace function public.ordini_prima()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  pr uuid;
begin
  if tg_table_name = 'ordini' then
    select proprietario into pr from public.persone where id = new.persona_id;
  else
    select proprietario into pr from public.ordini where id = new.ordine_id;
  end if;
  if pr is null or (auth.uid() is not null and pr is distinct from public.my_partner_id()) then
    raise exception 'non_autorizzato';
  end if;
  new.proprietario := pr;
  return new;
end;
$$;
drop trigger if exists ordini_prima on public.ordini;
create trigger ordini_prima before insert on public.ordini for each row execute function public.ordini_prima();
drop trigger if exists righe_ordine_prima on public.righe_ordine;
create trigger righe_ordine_prima before insert on public.righe_ordine for each row execute function public.ordini_prima();

alter table public.ordini enable row level security;
alter table public.righe_ordine enable row level security;
alter table public.durate enable row level security;
revoke all on public.ordini, public.righe_ordine, public.durate from anon, authenticated;
grant select, delete on public.ordini, public.righe_ordine, public.durate to authenticated;
grant insert (id, persona_id, data, modo, consegnato, pagato, nota) on public.ordini to authenticated;
grant update (data, modo, consegnato, pagato, verificato, nota) on public.ordini to authenticated;
grant insert (id, ordine_id, codice, nome, quantita, prezzo) on public.righe_ordine to authenticated;
grant update (quantita, prezzo) on public.righe_ordine to authenticated;
grant insert (codice, giorni) on public.durate to authenticated;
grant update (giorni) on public.durate to authenticated;

drop policy if exists ordini_miei on public.ordini;
create policy ordini_miei on public.ordini for all to authenticated
  using (proprietario = public.my_partner_id()) with check (proprietario = public.my_partner_id());
drop policy if exists righe_ordine_mie on public.righe_ordine;
create policy righe_ordine_mie on public.righe_ordine for all to authenticated
  using (proprietario = public.my_partner_id()) with check (proprietario = public.my_partner_id());
drop policy if exists durate_mie on public.durate;
create policy durate_mie on public.durate for all to authenticated
  using (proprietario = public.my_partner_id()) with check (proprietario = public.my_partner_id());

revoke execute on function public.ordini_prima() from public, anon, authenticated;

-- I numeri per sponsor e upline: anche quanti clienti (mai i nomi)
create or replace function public.numeri_persone(p_partner uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  m date := date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date;
begin
  if public.my_partner_id() is null or not public.vedo(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return jsonb_build_object(
    'in_lista',  (select count(*) from public.persone where proprietario = p_partner and esito is null and fase = 'lista'),
    'in_corso',  (select count(*) from public.persone where proprietario = p_partner and esito is null and fase <> 'lista'),
    'piani_mese', (select count(*) from public.passi where proprietario = p_partner and tipo = 'piano' and data >= m),
    'si_mese',   (select count(*) from public.passi where proprietario = p_partner and tipo = 'chiusura'
                    and esito in ('partner', 'cliente') and data >= m),
    'clienti',   (select count(*) from public.persone where proprietario = p_partner and esito = 'cliente' and not non_compra),
    'totale',    (select count(*) from public.persone where proprietario = p_partner));
end;
$$;

-- ============================================================
-- Growup Team — 025: gli ordini dei clienti dal sito Amway (19 ottobre 2026).
-- Il partner carica l'export "Ordini" del sito Amway (letto solo sul telefono): per ogni ordine nome, codice cliente,
-- data, numero d'ordine, VP e valore. I prodotti non ci sono: il partner li aggiunge a mano se vuole.
-- Il numero d'ordine evita di importare due volte lo stesso ordine (l'export parte sempre da settembre).

alter table public.persone add column if not exists codice_cliente text check (codice_cliente ~ '^[0-9]{4,15}$');
grant insert (codice_cliente) on public.persone to authenticated;
grant update (codice_cliente) on public.persone to authenticated;

alter table public.ordini add column if not exists numero_amway text check (numero_amway ~ '^[0-9]{4,20}$');
alter table public.ordini add column if not exists importo numeric(10,2) check (importo >= 0 and importo <= 100000);
alter table public.ordini add column if not exists vp numeric(10,2) check (vp >= 0 and vp <= 100000);
create unique index if not exists ordini_numero_amway_idx on public.ordini (proprietario, numero_amway) where numero_amway is not null;
grant insert (numero_amway, importo, vp) on public.ordini to authenticated;

-- Growup Team — 026: l'elenco dei clienti dal sito Amway (19 ottobre 2026).
-- Oltre all'export "Ordini", il partner può caricare l'export "Clienti" (letto solo sul telefono): si prendono solo nome,
-- codice cliente, telefono e data dell'ultimo ordine (niente email, niente indirizzo). L'ultimo ordine entra nello storico
-- senza numero; quando poi arriva l'export "Ordini" con lo stesso ordine, l'app ci scrive numero, valore e VP invece di
-- crearne un secondo: per questo servono i permessi di modifica su quelle tre colonne (sempre e solo sui propri ordini).

grant update (numero_amway, importo, vp) on public.ordini to authenticated;

-- Growup Team — 027: chi entra va confermato dal report Amway; si può togliere finché non lo è; l'admin blocca l'app (19 ottobre 2026).
--   - Chi usa l'app è "Da confermare" finché il suo codice Amway non compare in un report mappe importato (da lui stesso,
--     dal suo sponsor o da un upline). Chi prende il posto di una persona già importata è confermato subito.
--     Decisione di Stefano: anche chi è già nell'app riparte "Da confermare" (gli admin no).
--   - Finché è da confermare, sponsor, upline e admin possono toglierlo dalla struttura: il profilo e tutti i suoi dati
--     si cancellano, i suoi telefoni vedono "accesso tolto", il suo codice Amway non può rientrare finché un admin non
--     lo sblocca, e chi aveva già invitato passa sotto il suo sponsor. Dopo la conferma vale di nuovo "nessuno cancella".
--   - L'admin blocca e sblocca l'app di chiunque (non di sé né di un altro admin): il blocco è nel database
--     (my_partner_id non risponde più), i dati restano e i VP contano. Sponsor e upline vedono "Bloccato".

alter table public.partners add column if not exists confermato_il timestamptz;
alter table public.partners add column if not exists bloccato_il timestamptz;
alter table public.partners add column if not exists bloccato_da uuid references public.partners(id) on delete set null;
update public.partners set confermato_il = coalesce(confermato_il, now()) where is_admin;

-- i codici tolti (non rientrano) e i telefoni a cui è stato tolto l'accesso: li leggono solo le funzioni qui sotto
create table if not exists public.codici_tolti (
  codice_amway  text primary key,
  nome          text,
  tolto_il      timestamptz not null default now(),
  tolto_da      uuid references public.partners(id) on delete set null
);
create table if not exists public.accessi_tolti (
  user_id   uuid primary key,
  tolto_il  timestamptz not null default now()
);
alter table public.codici_tolti enable row level security;
alter table public.accessi_tolti enable row level security;
revoke all on public.codici_tolti, public.accessi_tolti from anon, authenticated;

-- un profilo bloccato non risponde più: niente dati, niente funzioni
create or replace function public.my_partner_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select a.partner_id from public.accessi a join public.partners p on p.id = a.partner_id
   where a.user_id = auth.uid() and p.bloccato_il is null
$$;

-- confermato dal report: ogni volta che l'import salva i numeri di chi usa l'app
create or replace function public.salva_numeri_report(p_chi uuid, p_partner uuid, p_mese date, r jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  update public.partners set confermato_il = now()
   where id = p_partner and stato <> 'gestito' and confermato_il is null;
  if r ? 'vpg' then
    insert into public.numeri_report (visto_da, partner_id, mese, vpp, vpg, percentuale, linee, linee_nascoste)
    values (p_chi, p_partner, date_trunc('month', p_mese)::date, coalesce((r->>'vpp')::numeric, 0),
            coalesce((r->>'vpg')::numeric, 0), nullif(r->>'percentuale', '')::int,
            case when jsonb_typeof(r->'linee') = 'array' then r->'linee' else '[]' end,
            coalesce((r->>'nascoste')::boolean, false))
    on conflict (visto_da, partner_id, mese) do update
      set vpp = excluded.vpp, vpg = excluded.vpg, percentuale = excluded.percentuale,
          linee = excluded.linee, linee_nascoste = excluded.linee_nascoste, aggiornato_il = now();
  end if;
end;
$$;

-- chi prende il posto di una persona già importata è confermato; un codice tolto non rientra
create or replace function public.partners_conferma()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and old.stato = 'gestito' and new.stato <> 'gestito' then
    new.confermato_il := coalesce(new.confermato_il, now());
  end if;
  if new.stato <> 'gestito' and new.codice_amway is not null
     and (tg_op = 'INSERT' or new.codice_amway is distinct from old.codice_amway or old.stato = 'gestito')
     and exists (select 1 from public.codici_tolti where codice_amway = new.codice_amway) then
    raise exception 'codice_tolto';
  end if;
  return new;
end;
$$;
drop trigger if exists partners_conferma on public.partners;
create trigger partners_conferma before insert or update on public.partners
for each row execute function public.partners_conferma();

-- conferma e blocco di chi vedo nella struttura (le etichette "Da confermare" e "Bloccato")
create or replace function public.accessi_struttura()
returns table (id uuid, confermato_il timestamptz, bloccato_il timestamptz, is_admin boolean)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.confermato_il, p.bloccato_il, p.is_admin from public.partners p
   where p.stato <> 'gestito' and public.vedo(p.id)
$$;

-- il telefono: perché non c'è più un profilo (tolto dalla struttura o bloccato)
create or replace function public.stato_accesso()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when exists (select 1 from public.accessi a join public.partners p on p.id = a.partner_id
                  where a.user_id = auth.uid() and p.bloccato_il is not null) then 'bloccato'
    when exists (select 1 from public.accessi_tolti where user_id = auth.uid()) then 'tolto'
    else null end
$$;

-- togliere dalla struttura chi non è ancora confermato: sponsor, upline e admin
create or replace function public.togli_dalla_struttura(p_partner uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io  uuid := public.my_partner_id();
  t   public.partners;
  via uuid[];
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into t from public.partners where id = p_partner;
  if not found or t.stato = 'gestito' or t.id = io or t.is_admin then
    raise exception 'non_autorizzato';
  end if;
  if not (public.sono_admin() or public.is_in_downline(t.id)) then
    raise exception 'non_autorizzato';
  end if;
  if t.confermato_il is not null then
    raise exception 'gia_confermato';
  end if;
  -- le persone importate da lui (solo sue) se ne vanno con lui; chi aveva invitato passa al suo sponsor
  via := array(select id from public.partners where gestore_id = t.id and stato = 'gestito') || t.id;
  update public.partners set sponsor_id = t.sponsor_id where sponsor_id = any(via) and not (id = any(via));
  update public.partners set gestore_id = null where gestore_id = any(via) and not (id = any(via));
  update public.partners set creato_da = null where creato_da = any(via) and not (id = any(via));
  update public.partners set bloccato_da = null where bloccato_da = any(via);
  if t.codice_amway is not null then
    insert into public.codici_tolti (codice_amway, nome, tolto_da) values (t.codice_amway, t.nome, io)
    on conflict (codice_amway) do update set nome = excluded.nome, tolto_il = now(), tolto_da = excluded.tolto_da;
  end if;
  insert into public.accessi_tolti (user_id) select user_id from public.accessi where partner_id = t.id
  on conflict (user_id) do update set tolto_il = now();
  delete from public.partners where id = any(via);
end;
$$;

-- l'admin blocca o sblocca l'app di qualcuno
create or replace function public.blocca_app(p_partner uuid, p_blocca boolean)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  t  public.partners;
begin
  if io is null or not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  select * into t from public.partners where id = p_partner;
  if not found or t.stato = 'gestito' or t.id = io or t.is_admin then
    raise exception 'non_autorizzato';
  end if;
  update public.partners
     set bloccato_il = case when p_blocca then coalesce(bloccato_il, now()) end,
         bloccato_da = case when p_blocca then io end
   where id = t.id;
end;
$$;

-- i codici tolti: l'admin li vede e li sblocca
create or replace function public.codici_tolti_elenco()
returns table (codice_amway text, nome text, tolto_il timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  return query select c.codice_amway, c.nome, c.tolto_il from public.codici_tolti c order by c.tolto_il desc;
end;
$$;
create or replace function public.sblocca_codice(p_codice text)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  delete from public.codici_tolti where codice_amway = p_codice;
end;
$$;

grant select (confermato_il, bloccato_il) on public.partners to authenticated;
revoke execute on function public.partners_conferma(), public.accessi_struttura(), public.stato_accesso(),
  public.togli_dalla_struttura(uuid), public.blocca_app(uuid, boolean), public.codici_tolti_elenco(),
  public.sblocca_codice(text), public.salva_numeri_report(uuid, uuid, date, jsonb) from public, anon, authenticated;
grant execute on function public.accessi_struttura(), public.stato_accesso(), public.togli_dalla_struttura(uuid),
  public.blocca_app(uuid, boolean), public.codici_tolti_elenco(), public.sblocca_codice(text) to authenticated;

-- Growup Team — 028: il listino Amway nel database (20 ottobre 2026).
-- Il listino è "per l'incaricato": non sta più nel repository pubblico (catalogo.js tolto), ma qui, leggibile solo da chi
-- usa l'app (chi è bloccato no). Lo scrive solo l'admin: a mano (prodotti nuovi) o dal PDF Amway letto sul telefono.
-- Per ogni prodotto: prezzo al cliente, prezzo Partner e VP. I prodotti usciti dal listino non si cancellano: "attivo"
-- diventa falso (spariscono dalla ricerca, restano negli ordini già fatti).
-- Le righe degli ordini tengono anche prezzo Partner e VP del momento (i VP del mese restano quelli del report Amway).

create table if not exists public.listino (
  codice          text primary key check (codice ~ '^[0-9]{4,10}$'),
  nome            text not null check (length(btrim(nome)) between 1 and 200),
  formato         text check (length(formato) <= 80),
  categoria       text check (length(categoria) <= 120),
  prezzo_cliente  numeric(10,2) check (prezzo_cliente >= 0 and prezzo_cliente <= 100000),
  prezzo_partner  numeric(10,2) check (prezzo_partner >= 0 and prezzo_partner <= 100000),
  vp              numeric(10,2) check (vp >= 0 and vp <= 100000),
  attivo          boolean not null default true,
  aggiornato_il   timestamptz not null default now()
);

create or replace function public.listino_prima()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.aggiornato_il := now();
  return new;
end;
$$;
drop trigger if exists listino_prima on public.listino;
create trigger listino_prima before insert or update on public.listino
for each row execute function public.listino_prima();

alter table public.listino enable row level security;
revoke all on public.listino from anon, authenticated;
grant select on public.listino to authenticated;
grant insert (codice, nome, formato, categoria, prezzo_cliente, prezzo_partner, vp, attivo) on public.listino to authenticated;
-- anche codice: il salvataggio dall'app è un "inserisci o aggiorna" (upsert) che riscrive tutte le colonne
grant update (codice, nome, formato, categoria, prezzo_cliente, prezzo_partner, vp, attivo) on public.listino to authenticated;
drop policy if exists listino_leggo on public.listino;
create policy listino_leggo on public.listino for select to authenticated using (public.my_partner_id() is not null);
drop policy if exists listino_admin_nuovo on public.listino;
create policy listino_admin_nuovo on public.listino for insert to authenticated with check (public.sono_admin());
drop policy if exists listino_admin_cambia on public.listino;
create policy listino_admin_cambia on public.listino for update to authenticated
  using (public.sono_admin()) with check (public.sono_admin());
revoke execute on function public.listino_prima() from public, anon, authenticated;

-- le righe degli ordini: anche prezzo Partner e VP (per unità), per i totali dell'ordine
alter table public.righe_ordine add column if not exists prezzo_partner numeric(10,2) check (prezzo_partner >= 0 and prezzo_partner <= 100000);
alter table public.righe_ordine add column if not exists vp numeric(10,2) check (vp >= 0 and vp <= 100000);
grant insert (prezzo_partner, vp) on public.righe_ordine to authenticated;
grant update (prezzo_partner, vp) on public.righe_ordine to authenticated;

-- Growup Team — 029: i "sì" del mese divisi in partner e clienti (21 ottobre 2026).
-- Decisione di Stefano: "1 piano e 3 sì" confondeva (i sì contano anche i clienti aggiunti con "+ Un cliente" e quelli
-- importati dal sito Amway). Ora sponsor e upline vedono quanti nuovi partner e quanti nuovi clienti nel mese.
-- Si aggiungono due numeri; "si_mese" resta (la somma) per le versioni vecchie dell'app.

create or replace function public.numeri_persone(p_partner uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  m date := date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date;
begin
  if public.my_partner_id() is null or not public.vedo(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return jsonb_build_object(
    'in_lista',  (select count(*) from public.persone where proprietario = p_partner and esito is null and fase = 'lista'),
    'in_corso',  (select count(*) from public.persone where proprietario = p_partner and esito is null and fase <> 'lista'),
    'piani_mese', (select count(*) from public.passi where proprietario = p_partner and tipo = 'piano' and data >= m),
    'si_mese',   (select count(*) from public.passi where proprietario = p_partner and tipo = 'chiusura'
                    and esito in ('partner', 'cliente') and data >= m),
    'partner_mese', (select count(*) from public.passi where proprietario = p_partner and tipo = 'chiusura'
                    and esito = 'partner' and data >= m),
    'clienti_mese', (select count(*) from public.passi where proprietario = p_partner and tipo = 'chiusura'
                    and esito = 'cliente' and data >= m),
    'clienti',   (select count(*) from public.persone where proprietario = p_partner and esito = 'cliente' and not non_compra),
    'totale',    (select count(*) from public.persone where proprietario = p_partner));
end;
$$;

-- Growup Team — 030: le qualifiche annuali oltre Argento e la prossima qualifica (21 ottobre 2026).
-- Dal documento Amway "Livelli di Qualifica" (dicembre 2025): da Oro a Diamante Fondatore. Si dichiarano (non si
-- calcolano dai numeri del mese: contano i mesi del Performance Year, 1° settembre - 31 agosto).
-- Chi dichiara Platino o più sceglie la prossima qualifica che vuole ottenere: la vedono anche sponsor e upline.
-- Solo aggiunte: nessun drop, nessuna cancellazione.

insert into public.stage_requirements (ordine, chiave, nome, descrizione) values
  (9,  'oro',                'Oro',                '3 mesi da Argento nel Performance Year, anche non consecutivi (la prima volta: in 12 mesi consecutivi)'),
  (10, 'platino',            'Platino',            '6 mesi da Argento nel Performance Year (la prima volta: in 12 mesi consecutivi, 3 dei quali consecutivi)'),
  (11, 'platino_fondatore',  'Platino Fondatore',  '12 mesi da Argento nel Performance Year, oppure 10-11 mesi e 144.000 VP di Volume Equivalente'),
  (12, 'rubino',             'Rubino',             'Da Platino: almeno 20.000 VP di Volume Rubino in un mese'),
  (13, 'rubino_fondatore',   'Rubino Fondatore',   'Da Platino: Rubino in tutti i 12 mesi del Performance Year'),
  (14, 'zaffiro',            'Zaffiro',            '6 mesi Zaffiro nel Performance Year: 4.000 VP di gruppo e 2 linee al 21%, oppure 3 linee al 21%'),
  (15, 'zaffiro_fondatore',  'Zaffiro Fondatore',  '12 mesi Zaffiro nel Performance Year, oppure 10-11 mesi e 345.600 VP di Volume Equivalente'),
  (16, 'smeraldo',           'Smeraldo',           'Da Platino: 3 linee frontali al 21% per almeno 6 mesi del Performance Year'),
  (17, 'smeraldo_fondatore', 'Smeraldo Fondatore', 'Da Platino: 3 linee frontali al 21% per tutti i 12 mesi del Performance Year'),
  (18, 'diamante',           'Diamante',           'Da Smeraldo: 6 linee frontali al 21% per almeno 6 mesi del Performance Year'),
  (19, 'diamante_fondatore', 'Diamante Fondatore', 'Da Smeraldo: 6 linee frontali al 21% per tutti i 12 mesi del Performance Year')
on conflict (chiave) do nothing;

-- La qualifica del mese (dai numeri dell'app o dal report) si calcola solo fino ad Argento: le qualifiche annuali
-- non hanno requisiti del mese e si dichiarano. Stesse funzioni della 017, con un limite in più.
create or replace function public.calcola_mese(p_mese date, p_radice uuid, p_chi uuid)
returns table (partner_id uuid, sponsor_id uuid, vp_personali numeric, vp_gruppo numeric,
               linee_attive int, percentuale int, qualifica text)
language sql
stable
security definer
set search_path = public
as $$
  with recursive
  tutto(id, visibile, sponsor_visibile) as (
    select p.id, true, null::uuid from public.partners p where p.id = p_radice
    union all
    select p.id, (p.stato <> 'gestito' or p.gestore_id = p_chi),
           case when t.visibile then t.id else t.sponsor_visibile end
    from public.partners p join tutto t on p.sponsor_id = t.id
  ),
  albero(id, sponsor_id) as (
    select id, sponsor_visibile from tutto where visibile
  ),
  sotto(antenato, discendente) as (
    select id, id from albero
    union all
    select s.antenato, a.id from sotto s join albero a on a.sponsor_id = s.discendente
  ),
  personali as (
    select a.id, a.sponsor_id,
           coalesce((select sum(x.vp) from public.activities x
                      where x.partner_id = a.id and x.tipo in ('ordine', 'rettifica')
                        and x.data >= date_trunc('month', p_mese)::date
                        and x.data < (date_trunc('month', p_mese) + interval '1 month')::date), 0) as vp
    from albero a
  ),
  gruppo as (
    select s.antenato as id, sum(p.vp) as vp
    from sotto s join personali p on p.id = s.discendente
    group by s.antenato
  ),
  soglia as (
    select coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100) as v
  ),
  base as (
    select p.id, p.sponsor_id, p.vp as vp_personali, g.vp as vp_gruppo
    from personali p join gruppo g on g.id = p.id
  )
  select b.id, b.sponsor_id, b.vp_personali, b.vp_gruppo,
         (select count(*)::int from base f, soglia where f.sponsor_id = b.id and f.vp_gruppo >= soglia.v),
         (select max(l.percentuale) from public.percent_levels l where l.vp_gruppo <= b.vp_gruppo),
         (select s.chiave from public.stage_requirements s, soglia
           where s.ordine >= 3
             and s.ordine <= (select x.ordine from public.stage_requirements x where x.chiave = 'argento')
             and b.vp_personali >= s.vp_personali
             and (s.vp_gruppo is null or b.vp_gruppo >= s.vp_gruppo)
             and (s.linee is null or
                  (select count(*) from base f where f.sponsor_id = b.id
                     and f.vp_gruppo >= coalesce(s.vp_linea, soglia.v)) >= s.linee)
           order by s.ordine desc limit 1)
  from base b
$$;

create or replace function public.qualifica_report(p_vpp numeric, p_vpg numeric, p_linee jsonb)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select s.chiave from public.stage_requirements s,
         (select coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100) as v) soglia
   where s.ordine >= 3
     and s.ordine <= (select x.ordine from public.stage_requirements x where x.chiave = 'argento')
     and p_vpp >= s.vp_personali
     and (s.vp_gruppo is null or p_vpg >= s.vp_gruppo)
     and (s.linee is null or
          (select count(*) from jsonb_array_elements(p_linee) l
            where (l->>'vpg')::numeric >= coalesce(s.vp_linea, soglia.v)) >= s.linee)
   order by s.ordine desc limit 1
$$;

alter table public.partners add column if not exists prossima_qualifica text references public.stage_requirements(chiave);
grant select (prossima_qualifica) on public.partners to authenticated;

/* la prossima qualifica: solo per sé, solo da Platino in su e solo una qualifica sopra quella dichiarata (null la toglie) */
create or replace function public.imposta_prossima_qualifica(p_chiave text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io  uuid := public.my_partner_id();
  p   public.partners;
  mia int;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select s.ordine into mia from public.partners x join public.stage_requirements s on s.chiave = x.qualifica_iniziale where x.id = io;
  if p_chiave is not null and (coalesce(mia, 0) < (select ordine from public.stage_requirements where chiave = 'platino')
     or not exists (select 1 from public.stage_requirements s where s.chiave = p_chiave and s.ordine > mia)) then
    raise exception 'qualifica_non_valida';
  end if;
  update public.partners set prossima_qualifica = p_chiave where id = io returning * into p;
  return to_jsonb(p) - 'chiave_hash';
end;
$$;

/* cambiando il punto di partenza, la prossima qualifica resta solo se è ancora valida */
create or replace function public.modifica_partenza(
  p_qualifica        text default null,
  p_percentuale      int  default null,
  p_qualifica_mese   date default null,
  p_pagamenti        int  default 0
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  p  public.partners;
  ord int;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if p_qualifica is not null
     and not exists (select 1 from public.stage_requirements s where s.chiave = p_qualifica) then
    raise exception 'qualifica_non_valida';
  end if;
  if p_percentuale is not null and p_percentuale not in (3, 6, 9, 12, 15, 18, 21) then
    raise exception 'percentuale_non_valida';
  end if;
  ord := (select ordine from public.stage_requirements where chiave = p_qualifica);
  update public.partners
     set qualifica_iniziale = p_qualifica,
         percentuale_iniziale = p_percentuale,
         qualifica_iniziale_mese = date_trunc('month', p_qualifica_mese)::date,
         pagamenti_iniziali = least(greatest(coalesce(p_pagamenti, 0), 0), 12),
         prossima_qualifica = case
           when coalesce(ord, 0) >= (select ordine from public.stage_requirements where chiave = 'platino')
                and (select ordine from public.stage_requirements where chiave = prossima_qualifica) > ord
           then prossima_qualifica end
   where id = io
  returning * into p;
  return to_jsonb(p) - 'chiave_hash';
end;
$$;

/* la prossima qualifica di chi vedo (io, la mia downline): sponsor e upline la leggono */
create or replace function public.prossime_qualifiche()
returns table (partner_id uuid, prossima_qualifica text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.prossima_qualifica
  from public.struttura_visibile() s join public.partners p on p.id = s.id
  where p.prossima_qualifica is not null
$$;

revoke execute on function public.imposta_prossima_qualifica(text), public.prossime_qualifiche() from public, anon, authenticated;
grant execute on function public.imposta_prossima_qualifica(text), public.prossime_qualifiche() to authenticated;
revoke execute on function public.modifica_partenza(text, int, date, int) from public, anon, authenticated;
grant execute on function public.modifica_partenza(text, int, date, int) to authenticated;

-- Growup Team — 031: i mesi da Argento dai report mappe, anche dei mesi passati (21 ottobre 2026).
-- Decisione di Stefano: il percorso prosegue Argento → Oro (3 mesi al 21%) → Platino (6 mesi, 3 di fila), contando
-- i mesi in cui il report mappe importato dà la persona al 21%. I report dei mesi chiusi si importano "solo numeri":
-- non spostano persone, non ne creano, non segnano "fuori report", non toccano i VPP.
-- Solo aggiunte: nessun drop, nessuna cancellazione.

/* i numeri del report degli ultimi 13 mesi di una persona che vedo (quelli importati da me) */
create or replace function public.mesi_report(p_partner uuid)
returns table (mese date, percentuale int, vpg numeric)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null or not public.vedo(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return query
    select n.mese, n.percentuale, n.vpg from public.numeri_report n
     where n.visto_da = io and n.partner_id = p_partner
       and n.mese >= (date_trunc('month', (now() at time zone 'Europe/Rome')::date) - interval '13 months')::date
     order by n.mese;
end;
$$;

/* il report di un mese chiuso: si salvano solo i numeri (21%, VPG, linee) per me e per chi vedo, per codice Amway.
   p_io: { codice, vpp, vpg, percentuale, linee, nascoste }; p_altri: [ { codice, vpp, vpg, percentuale, linee, nascoste } ] */
create or replace function public.salva_report_passato(p_mese date, p_io jsonb, p_altri jsonb)
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io   uuid := public.my_partner_id();
  m    date := date_trunc('month', p_mese)::date;
  mio  text;
  r    jsonb;
  chi  uuid;
  n    int := 0;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if m >= date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date
     or m < (date_trunc('month', (now() at time zone 'Europe/Rome')::date) - interval '24 months')::date then
    raise exception 'import_non_valido';
  end if;
  if jsonb_typeof(p_altri) is distinct from 'array' or jsonb_array_length(p_altri) > 5000 then
    raise exception 'import_non_valido';
  end if;
  select codice_amway into mio from public.partners where id = io;
  if mio is null then
    raise exception 'codice_mancante';
  end if;
  if nullif(regexp_replace(coalesce(p_io->>'codice', ''), '[^0-9]', '', 'g'), '') is distinct from mio then
    raise exception 'import_di_altri';
  end if;
  perform public.salva_numeri_report(io, io, m, p_io);
  n := 1;
  for r in select * from jsonb_array_elements(p_altri) loop
    chi := null;
    select p.id into chi from public.partners p
     where p.codice_amway = r->>'codice' and p.id <> io
       and ((p.stato <> 'gestito' and public.vedo(p.id)) or (p.stato = 'gestito' and p.gestore_id = io))
     limit 1;
    if chi is not null then
      perform public.salva_numeri_report(io, chi, m, r);
      n := n + 1;
    end if;
  end loop;
  return n;
end;
$$;

revoke execute on function public.mesi_report(uuid), public.salva_report_passato(date, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.mesi_report(uuid), public.salva_report_passato(date, jsonb, jsonb) to authenticated;

-- Growup Team — 032: le cifre al mese da Platino in su, e Argento senza incentivi Bronze (22 ottobre 2026).
-- Cifre indicative date da Stefano dal calcolatore dei guadagni Amway, calcolate con le linee qualificate che servono
-- alla qualifica più altre linee aperte (ideale 10.000 VP, almeno 4.000 VP). Le qualifiche Fondatori hanno la stessa
-- cifra della qualifica (è un mantenimento nel tempo): come obiettivo per la cifra l'app propone sempre quella senza
-- "Fondatore". Argento: 2.500 € al mese senza gli incentivi Bronze (circa 3.750 € se si arriva ad Argento mentre si
-- ricevono ancora). Solo aggiornamenti dei dati: nessun drop, nessuna cancellazione.

update public.stage_requirements set guadagno_mese = 2500,
  struttura_calcolo = '200 VP personali + 3 linee da 4.100 VP, senza incentivi Bronze (circa 3.750 € se arrivi ad Argento mentre ricevi ancora gli incentivi Bronze)'
 where chiave = 'argento';
update public.stage_requirements set guadagno_mese = 3000,
  struttura_calcolo = 'Argento ogni mese più altre linee aperte (ideale 10.000 VP, almeno 4.000 VP)'
 where chiave in ('platino', 'platino_fondatore');
update public.stage_requirements set guadagno_mese = 4000,
  struttura_calcolo = '20.000 VP di Volume Rubino al mese più altre linee aperte (ideale 10.000 VP, almeno 4.000 VP)'
 where chiave in ('rubino', 'rubino_fondatore');
update public.stage_requirements set guadagno_mese = 5000,
  struttura_calcolo = '2 linee al 21% più altre linee aperte (ideale 10.000 VP, almeno 4.000 VP)'
 where chiave in ('zaffiro', 'zaffiro_fondatore');
update public.stage_requirements set guadagno_mese = 8000,
  struttura_calcolo = '3 linee al 21% più altre linee aperte (ideale 10.000 VP, almeno 4.000 VP)'
 where chiave in ('smeraldo', 'smeraldo_fondatore');
update public.stage_requirements set guadagno_mese = 18000,
  struttura_calcolo = '6 linee al 21% più altre linee aperte (ideale 10.000 VP, almeno 4.000 VP)'
 where chiave in ('diamante', 'diamante_fondatore');

-- Growup Team — 033: una sola struttura, la mappa Amway (23 ottobre 2026).
-- Decisioni di Stefano: la struttura di Growup è sempre la copia della mappa ufficiale Amway, la stessa per tutti.
-- * Chi importa aggiorna posizioni e numeri di tutto il suo gruppo, anche se qualcuno sotto ha già importato.
-- * Vince il report più aggiornato: la data dei dati è la data e ora del file scaricato ("dati al"); un report più
--   vecchio di quello già salvato non cambia niente per quella persona (posizione) o per quel mese (numeri).
-- * Numeri ufficiali condivisi: una riga per persona e mese, li vedono la persona e tutta la sua upline.
-- * Persone senza app condivise: le vede tutta la upline (prima solo chi le aveva importate).
-- * Chi usa l'app ma non è ancora nella mappa ("in attesa") resta solo suo: l'upline non vede né lui né i suoi dati,
--   solo il nome nell'elenco "In attesa della mappa". Toglierlo può solo il suo sponsor diretto (o un admin).
-- * I VP personali: vale il report del mese, quando c'è; prima contano gli ordini dell'app.
-- Solo aggiunte e "create or replace": nessun drop, nessuna cancellazione. La tabella numeri_report resta (non si
-- scrive più); i numeri passano nella nuova numeri_mese.

-- ---- I numeri ufficiali: una riga per persona e mese ----
create table if not exists public.numeri_mese (
  partner_id      uuid not null references public.partners(id) on delete cascade,
  mese            date not null check (extract(day from mese) = 1),
  vpp             numeric(12,2) not null default 0,
  vpg             numeric(12,2) not null default 0,
  percentuale     int,
  linee           jsonb not null default '[]',
  linee_nascoste  boolean not null default false,
  dati_al         timestamptz not null,               -- data e ora del file del report
  importato_da    uuid references public.partners(id) on delete set null,
  aggiornato_il   timestamptz not null default now(),
  primary key (partner_id, mese)
);
alter table public.numeri_mese enable row level security;
revoke all on public.numeri_mese from anon, authenticated;
grant select on public.numeri_mese to authenticated;
create policy numeri_mese_leggo on public.numeri_mese for select to authenticated
  using (public.vedo(partner_id));

-- i numeri già importati (oggi di un solo importatore): si tiene il più recente per persona e mese
insert into public.numeri_mese (partner_id, mese, vpp, vpg, percentuale, linee, linee_nascoste, dati_al, importato_da, aggiornato_il)
select distinct on (n.partner_id, n.mese) n.partner_id, n.mese, n.vpp, n.vpg, n.percentuale, n.linee, n.linee_nascoste,
       n.aggiornato_il, n.visto_da, n.aggiornato_il
  from public.numeri_report n
 order by n.partner_id, n.mese, n.aggiornato_il desc
on conflict (partner_id, mese) do nothing;

-- la posizione nella struttura: da quale report viene (si sposta solo con un report più recente)
alter table public.partners add column if not exists posizione_al timestamptz;

/* salva i numeri di una persona per un mese, solo se il report è più recente di quello già salvato */
create or replace function public.salva_numero(p_chi uuid, p_partner uuid, p_mese date, r jsonb, p_dati_al timestamptz)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  m date := date_trunc('month', p_mese)::date;
  n int;
begin
  update public.partners set confermato_il = now()
   where id = p_partner and stato <> 'gestito' and confermato_il is null;
  if not (r ? 'vpg') then
    return false;
  end if;
  insert into public.numeri_mese (partner_id, mese, vpp, vpg, percentuale, linee, linee_nascoste, dati_al, importato_da)
  values (p_partner, m, coalesce((r->>'vpp')::numeric, 0), coalesce((r->>'vpg')::numeric, 0), nullif(r->>'percentuale', '')::int,
          case when jsonb_typeof(r->'linee') = 'array' then r->'linee' else '[]' end,
          coalesce((r->>'nascoste')::boolean, false), p_dati_al, p_chi)
  on conflict (partner_id, mese) do update
    set vpp = excluded.vpp, vpg = excluded.vpg, percentuale = excluded.percentuale, linee = excluded.linee,
        linee_nascoste = excluded.linee_nascoste, dati_al = excluded.dati_al, importato_da = excluded.importato_da,
        aggiornato_il = now()
    where public.numeri_mese.dati_al <= excluded.dati_al;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

/* la vecchia funzione (usata dalle versioni precedenti dell'app) scrive ora nei numeri condivisi */
create or replace function public.salva_numeri_report(p_chi uuid, p_partner uuid, p_mese date, r jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  perform public.salva_numero(p_chi, p_partner, p_mese, r, now());
end;
$$;

-- ---- Chi vedo: io, e nella mia downline chi è nella mappa (persone senza app e chi usa l'app confermato) ----
create or replace function public.vedo(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select target = public.my_partner_id()
      or (public.is_in_downline(target)
          and exists (select 1 from public.partners p
                       where p.id = target and (p.stato = 'gestito' or p.confermato_il is not null or p.is_admin)))
$$;

/* le persone senza app le gestisce (contatti, piani, ordini a mano) chi le vede */
create or replace function public.posso_gestire(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select target <> public.my_partner_id()
     and exists (select 1 from public.partners p where p.id = target and p.stato = 'gestito')
     and public.vedo(target)
$$;

create or replace function public.struttura_visibile()
returns table (id uuid, nome text, sponsor_id uuid, stato text, gestore_id uuid, creato_il timestamptz,
               ultimo_aggiornamento timestamptz, codice_amway text, codice_invito text,
               qualifica_iniziale text, percentuale_iniziale int, qualifica_iniziale_mese date,
               pagamenti_iniziali int, partenza_confermata_il timestamptz, fuori_report_dal date)
language sql
stable
security definer
set search_path = public
as $$
  with recursive albero(id, visibile, sponsor_visibile) as (
    select p.id, true, null::uuid from public.partners p where p.id = public.my_partner_id()
    union all
    select p.id, (p.stato = 'gestito' or p.confermato_il is not null or p.is_admin),
           case when a.visibile then a.id else a.sponsor_visibile end
    from public.partners p join albero a on p.sponsor_id = a.id
  )
  select p.id, p.nome, a.sponsor_visibile, p.stato, p.gestore_id, p.creato_il, p.ultimo_aggiornamento,
         p.codice_amway, p.codice_invito, p.qualifica_iniziale, p.percentuale_iniziale, p.qualifica_iniziale_mese,
         p.pagamenti_iniziali, p.partenza_confermata_il, p.fuori_report_dal
  from albero a join public.partners p on p.id = a.id
  where a.visibile
  order by p.creato_il
$$;

/* "In attesa della mappa": chi usa l'app nella mia downline ma non è ancora in un report importato (solo il nome) */
create or replace function public.in_attesa()
returns table (id uuid, nome text, sponsor_id uuid, sponsor_nome text, creato_il timestamptz, mio boolean, codice_amway text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.nome, p.sponsor_id, s.nome, p.creato_il, p.sponsor_id = public.my_partner_id(), p.codice_amway
    from public.partners p left join public.partners s on s.id = p.sponsor_id
   where p.stato <> 'gestito' and p.confermato_il is null and not p.is_admin
     and p.id <> public.my_partner_id() and public.is_in_downline(p.id)
   order by p.creato_il
$$;

/* togliere chi è in attesa: solo il suo sponsor diretto (o un admin) */
create or replace function public.togli_dalla_struttura(p_partner uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io  uuid := public.my_partner_id();
  t   public.partners;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into t from public.partners where id = p_partner;
  if not found or t.stato = 'gestito' or t.id = io or t.is_admin then
    raise exception 'non_autorizzato';
  end if;
  if not (public.sono_admin() or t.sponsor_id = io) then
    raise exception 'non_autorizzato';
  end if;
  if t.confermato_il is not null then
    raise exception 'gia_confermato';
  end if;
  -- chi aveva invitato passa al suo sponsor; le persone senza app restano nella struttura (sono della mappa)
  update public.partners set sponsor_id = t.sponsor_id where sponsor_id = t.id;
  update public.partners set gestore_id = null where gestore_id = t.id;
  update public.partners set creato_da = null where creato_da = t.id;
  update public.partners set bloccato_da = null where bloccato_da = t.id;
  if t.codice_amway is not null then
    insert into public.codici_tolti (codice_amway, nome, tolto_da) values (t.codice_amway, t.nome, io)
    on conflict (codice_amway) do update set nome = excluded.nome, tolto_il = now(), tolto_da = excluded.tolto_da;
  end if;
  insert into public.accessi_tolti (user_id) select user_id from public.accessi where partner_id = t.id
  on conflict (user_id) do update set tolto_il = now();
  delete from public.partners where id = t.id;
end;
$$;

-- ---- L'import della mappa: aggiorna tutto il mio gruppo, vince il report più aggiornato ----
/* p_io: { codice, vpp, vpg, percentuale, linee, nascoste }
   p_persone: [{ codice, nome, sponsor, vpp, vpg, percentuale, linee, nascoste }] in ordine dal più vicino a me
   (sponsor = codice del primo sopra di lui nel report: io o una persona già nella lista)
   p_nascondi: codici delle persone nuove da nascondere per me; p_fuori: persone mie non più nel report */
create or replace function public.importa_mappa(p_mese date, p_dati_al timestamptz, p_io jsonb, p_persone jsonb,
                                                p_nascondi text[], p_fuori uuid[])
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
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into me from public.partners where id = io;
  -- chi non è ancora nella mappa non può cambiare la struttura degli altri
  if me.confermato_il is null and not me.is_admin then
    raise exception 'in_attesa';
  end if;
  if jsonb_typeof(p_persone) is distinct from 'array' or jsonb_array_length(p_persone) > 5000 then
    raise exception 'import_non_valido';
  end if;
  cod := nullif(regexp_replace(coalesce(p_io->>'codice', ''), '[^0-9]', '', 'g'), '');
  if me.codice_amway is null and cod is not null then
    begin
      update public.partners set codice_amway = cod where id = io;
    exception when unique_violation then
      raise exception 'codice_amway_usato';
    end;
    me.codice_amway := cod;
  elsif cod is distinct from me.codice_amway then
    raise exception 'import_di_altri';
  end if;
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

  for r in select * from jsonb_array_elements(p_persone) loop
    cod := nullif(regexp_replace(coalesce(r->>'codice', ''), '[^0-9]', '', 'g'), '');
    if cod is null or cod !~ '^[0-9]{4,12}$' or cod = me.codice_amway then
      raise exception 'import_non_valido';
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
        continue;   -- è in un altro gruppo dell'app: non si sposta da qui
      end if;
      if length(btrim(coalesce(r->>'nome', ''))) = 0 then
        raise exception 'import_non_valido';
      end if;
      insert into public.partners (nome, sponsor_id, stato, gestore_id, codice_amway, consenso_confermato_il, creato_da, posizione_al)
      values (left(btrim(r->>'nome'), 80), sp, 'gestito', io, cod, now(), io, al)
      returning * into x;
      aggiunte := aggiunte + 1;
      if cod = any(coalesce(p_nascondi, '{}'))
         or exists (select 1 from public.esclusi_import e where e.partner_id = io and e.codice = cod) then
        insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      end if;
    elsif x.posizione_al is null or x.posizione_al <= al then
      -- la posizione: solo con un report più recente, mai in un giro
      if x.sponsor_id is distinct from sp and sp <> x.id and not exists (
           with recursive giu(id) as (
             select x.id union all select p.id from public.partners p join giu on p.sponsor_id = giu.id)
           select 1 from giu where giu.id = sp) then
        update public.partners set sponsor_id = sp where id = x.id;
        spostate := spostate + 1;
      end if;
      update public.partners set posizione_al = al, fuori_report_dal = null,
             gestore_id = case when stato = 'gestito' then io else gestore_id end
       where id = x.id;
    end if;
    delete from public.esclusi_import where partner_id = io and codice = cod;
    if public.salva_numero(io, x.id, m, r, al) then numeri := numeri + 1; else vecchi := vecchi + 1; end if;
  end loop;

  -- non più nel report (solo se questo report è il più aggiornato per loro): nessuno si cancella
  for x in select * from public.partners where id = any(coalesce(p_fuori, '{}')) loop
    if not (x.stato = 'gestito' and public.vedo(x.id)) then
      raise exception 'non_autorizzato';
    end if;
    if x.fuori_report_dal is null and (x.posizione_al is null or x.posizione_al <= al) then
      update public.partners set fuori_report_dal = m, posizione_al = al where id = x.id;
      insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      fuori := fuori + 1;
    end if;
  end loop;

  return jsonb_build_object('aggiunte', aggiunte, 'spostate', spostate, 'fuori', fuori, 'aggiornati', numeri, 'piu_vecchi', vecchi);
end;
$$;

/* il report di un mese chiuso: solo numeri, per me e per il mio gruppo (vince il più aggiornato) */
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
  return n;
end;
$$;

/* i mesi dei numeri ufficiali di una persona che vedo (da chiunque importati) */
create or replace function public.mesi_report(p_partner uuid)
returns table (mese date, percentuale int, vpg numeric)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if public.my_partner_id() is null or not public.vedo(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return query
    select n.mese, n.percentuale, n.vpg from public.numeri_mese n
     where n.partner_id = p_partner
       and n.mese >= (date_trunc('month', (now() at time zone 'Europe/Rome')::date) - interval '13 months')::date
     order by n.mese;
end;
$$;

-- ---- I numeri del mese: chi vedo, con i numeri ufficiali dove ci sono (VPP compresi: il report vince) ----
create or replace function public.calcola_mese(p_mese date, p_radice uuid, p_chi uuid)
returns table (partner_id uuid, sponsor_id uuid, vp_personali numeric, vp_gruppo numeric,
               linee_attive int, percentuale int, qualifica text)
language sql
stable
security definer
set search_path = public
as $$
  with recursive
  tutto(id, visibile, sponsor_visibile) as (
    select p.id, true, null::uuid from public.partners p where p.id = p_radice
    union all
    select p.id, (p.stato = 'gestito' or p.confermato_il is not null or p.is_admin),
           case when t.visibile then t.id else t.sponsor_visibile end
    from public.partners p join tutto t on p.sponsor_id = t.id
  ),
  albero(id, sponsor_id) as (
    select id, sponsor_visibile from tutto where visibile
  ),
  sotto(antenato, discendente) as (
    select id, id from albero
    union all
    select s.antenato, a.id from sotto s join albero a on a.sponsor_id = s.discendente
  ),
  personali as (
    select a.id, a.sponsor_id,
           coalesce((select n.vpp from public.numeri_mese n where n.partner_id = a.id and n.mese = date_trunc('month', p_mese)::date),
             (select sum(x.vp) from public.activities x
               where x.partner_id = a.id and x.tipo in ('ordine', 'rettifica')
                 and x.data >= date_trunc('month', p_mese)::date
                 and x.data < (date_trunc('month', p_mese) + interval '1 month')::date), 0) as vp
    from albero a
  ),
  gruppo as (
    select s.antenato as id, sum(p.vp) as vp
    from sotto s join personali p on p.id = s.discendente
    group by s.antenato
  ),
  soglia as (
    select coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100) as v
  ),
  base as (
    select p.id, p.sponsor_id, p.vp as vp_personali, g.vp as vp_gruppo
    from personali p join gruppo g on g.id = p.id
  )
  select b.id, b.sponsor_id, b.vp_personali, b.vp_gruppo,
         (select count(*)::int from base f, soglia where f.sponsor_id = b.id and f.vp_gruppo >= soglia.v),
         (select max(l.percentuale) from public.percent_levels l where l.vp_gruppo <= b.vp_gruppo),
         (select s.chiave from public.stage_requirements s, soglia
           where s.ordine >= 3
             and s.ordine <= (select x.ordine from public.stage_requirements x where x.chiave = 'argento')
             and b.vp_personali >= s.vp_personali
             and (s.vp_gruppo is null or b.vp_gruppo >= s.vp_gruppo)
             and (s.linee is null or
                  (select count(*) from base f where f.sponsor_id = b.id
                     and f.vp_gruppo >= coalesce(s.vp_linea, soglia.v)) >= s.linee)
           order by s.ordine desc limit 1)
  from base b
$$;

create or replace function public.riepilogo_mese(p_mese date)
returns table (partner_id uuid, sponsor_id uuid, vp_personali numeric, vp_gruppo numeric,
               linee_attive int, percentuale int, qualifica text, chiuso boolean,
               da_report boolean, linee_report jsonb, linee_nascoste boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  m  date := date_trunc('month', p_mese)::date;
  soglia numeric := coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100);
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if exists (select 1 from public.monthly_totals t where t.visto_da = io and t.partner_id = io and t.mese = m) then
    return query
      select t.partner_id, s.sponsor_id, t.vp_personali, t.vp_gruppo, t.linee_attive,
             t.percentuale, t.qualifica, true, n.partner_id is not null, n.linee, coalesce(n.linee_nascoste, false)
      from public.monthly_totals t
      join public.struttura_visibile() s on s.id = t.partner_id
      left join public.numeri_mese n on n.partner_id = t.partner_id and n.mese = m
      where t.visto_da = io and t.mese = m;
  else
    return query
      select c.partner_id, c.sponsor_id, c.vp_personali,
             coalesce(n.vpg, c.vp_gruppo),
             case when n.partner_id is null then c.linee_attive
                  else (select count(*)::int from jsonb_array_elements(n.linee) l where (l->>'vpg')::numeric >= soglia) end,
             coalesce(n.percentuale, c.percentuale),
             case when n.partner_id is null then c.qualifica else public.qualifica_report(c.vp_personali, n.vpg, n.linee) end,
             false, n.partner_id is not null, n.linee, coalesce(n.linee_nascoste, false)
      from public.calcola_mese(m, io, io) c
      left join public.numeri_mese n on n.partner_id = c.partner_id and n.mese = m;
  end if;
end;
$$;

create or replace function public.chiudi_mese(p_mese date)
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  m date := date_trunc('month', p_mese)::date;
  soglia numeric := coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100);
  n int;
begin
  insert into public.monthly_totals (visto_da, partner_id, mese, vp_personali, vp_gruppo, linee_attive, percentuale, qualifica)
  select v.id, c.partner_id, m, c.vp_personali,
         coalesce(r.vpg, c.vp_gruppo),
         case when r.partner_id is null then c.linee_attive
              else (select count(*)::int from jsonb_array_elements(r.linee) l where (l->>'vpg')::numeric >= soglia) end,
         coalesce(r.percentuale, c.percentuale),
         case when r.partner_id is null then c.qualifica else public.qualifica_report(c.vp_personali, r.vpg, r.linee) end
  from public.partners v
  cross join lateral public.calcola_mese(m, v.id, v.id) c
  left join public.numeri_mese r on r.partner_id = c.partner_id and r.mese = m
  where v.stato <> 'gestito'
  on conflict (visto_da, partner_id, mese) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

create or replace function public.copia_dati()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  return jsonb_build_object(
    'app', 'Growup Team',
    'creata_il', now(),
    'tabelle', jsonb_build_object(
      'partners',           coalesce((select jsonb_agg(to_jsonb(t) order by t.creato_il) from public.partners t), '[]'),
      'activities',         coalesce((select jsonb_agg(to_jsonb(t)) from public.activities t), '[]'),
      'goals',              coalesce((select jsonb_agg(to_jsonb(t)) from public.goals t), '[]'),
      'monthly_goals',      coalesce((select jsonb_agg(to_jsonb(t)) from public.monthly_goals t), '[]'),
      'monthly_totals',     coalesce((select jsonb_agg(to_jsonb(t)) from public.monthly_totals t), '[]'),
      'numeri_report',      coalesce((select jsonb_agg(to_jsonb(t)) from public.numeri_report t), '[]'),
      'numeri_mese',        coalesce((select jsonb_agg(to_jsonb(t)) from public.numeri_mese t), '[]'),
      'obiettivi',          coalesce((select jsonb_agg(to_jsonb(t)) from public.obiettivi t), '[]'),
      'preferiti',          coalesce((select jsonb_agg(to_jsonb(t)) from public.preferiti t), '[]'),
      'esclusi_import',     coalesce((select jsonb_agg(to_jsonb(t)) from public.esclusi_import t), '[]'),
      'nascosti',           coalesce((select jsonb_agg(to_jsonb(t)) from public.nascosti t), '[]'),
      'inviti_admin',       coalesce((select jsonb_agg(to_jsonb(t)) from public.inviti_admin t), '[]'),
      'settings',           coalesce((select jsonb_agg(to_jsonb(t)) from public.settings t), '[]'),
      'stage_requirements', coalesce((select jsonb_agg(to_jsonb(t) order by t.ordine) from public.stage_requirements t), '[]'),
      'percent_levels',     coalesce((select jsonb_agg(to_jsonb(t)) from public.percent_levels t), '[]')
    )
  );
end;
$$;

revoke execute on function public.salva_numero(uuid, uuid, date, jsonb, timestamptz) from public, anon, authenticated;
revoke execute on function public.importa_mappa(date, timestamptz, jsonb, jsonb, text[], uuid[]), public.salva_mese_passato(date, timestamptz, jsonb, jsonb),
  public.in_attesa() from public, anon, authenticated;
grant execute on function public.importa_mappa(date, timestamptz, jsonb, jsonb, text[], uuid[]), public.salva_mese_passato(date, timestamptz, jsonb, jsonb),
  public.in_attesa() to authenticated;

-- ============================================================
-- Growup Team — 034: i miei ordini restano miei, e la bozza d'ordine (23 ottobre 2026).
-- Decisioni di Stefano:
-- * Gli ordini e le correzioni del totale scritti a mano da chi usa l'app li vede solo lui: sponsor e upline vedono solo
--   i numeri del report Amway (senza report: zero). Chi non ha l'app (gestito) resta com'è: valgono i VP scritti da chi
--   lo segue finché non c'è un report.
-- * Per me: VPP del report + gli ordini scritti da me dopo la data e ora del file del report (quelli prima sono già
--   dentro; quelli scritti da chi mi seguiva prima che entrassi nell'app restano al report).
--   Un report nuovo sposta la data in avanti: il totale torna al dato ufficiale.
-- * La bozza d'ordine e lo storico dei miei ordini: tabelle solo mie (RLS), una sola bozza aperta. Confermando, il totale
--   VP diventa un ordine del mese. Togliere un ordine si fa dall'app (righe, ordine e attività sono miei).
-- Solo aggiunte, "alter policy" e "create or replace": nessun drop, nessuna cancellazione.

-- ---- Ordini e correzioni di chi ha l'app: li legge solo lui ----
alter policy activities_leggo on public.activities using (
  public.vedo(partner_id)
  and (tipo not in ('ordine', 'rettifica')
       or partner_id = public.my_partner_id()
       or exists (select 1 from public.partners p where p.id = partner_id and p.stato = 'gestito'))
);

-- ---- I numeri del mese ----
-- VP personali: per me il report + i miei ordini dopo il report (senza report: i miei ordini); per chi ha l'app solo il
-- report (senza report: 0); per chi non ha l'app il report, altrimenti i VP scritti da chi lo segue.
create or replace function public.calcola_mese(p_mese date, p_radice uuid, p_chi uuid)
returns table (partner_id uuid, sponsor_id uuid, vp_personali numeric, vp_gruppo numeric,
               linee_attive int, percentuale int, qualifica text)
language sql
stable
security definer
set search_path = public
as $$
  with recursive
  tutto(id, visibile, sponsor_visibile) as (
    select p.id, true, null::uuid from public.partners p where p.id = p_radice
    union all
    select p.id, (p.stato = 'gestito' or p.confermato_il is not null or p.is_admin),
           case when t.visibile then t.id else t.sponsor_visibile end
    from public.partners p join tutto t on p.sponsor_id = t.id
  ),
  albero(id, sponsor_id) as (
    select id, sponsor_visibile from tutto where visibile
  ),
  sotto(antenato, discendente) as (
    select id, id from albero
    union all
    select s.antenato, a.id from sotto s join albero a on a.sponsor_id = s.discendente
  ),
  personali as (
    select a.id, a.sponsor_id,
           case
             when a.id = p_chi then coalesce(n.vpp, 0) + coalesce((select sum(x.vp) from public.activities x
                  where x.partner_id = a.id and x.tipo in ('ordine', 'rettifica')
                    and x.data >= date_trunc('month', p_mese)::date
                    and x.data < (date_trunc('month', p_mese) + interval '1 month')::date
                    and (n.dati_al is null or (x.inserito_il > n.dati_al and x.inserito_da = a.id))), 0)
             when n.partner_id is not null then n.vpp
             when p.stato = 'gestito' then coalesce((select sum(x.vp) from public.activities x
                  where x.partner_id = a.id and x.tipo in ('ordine', 'rettifica')
                    and x.data >= date_trunc('month', p_mese)::date
                    and x.data < (date_trunc('month', p_mese) + interval '1 month')::date), 0)
             else 0
           end as vp
    from albero a
    join public.partners p on p.id = a.id
    left join public.numeri_mese n on n.partner_id = a.id and n.mese = date_trunc('month', p_mese)::date
  ),
  gruppo as (
    select s.antenato as id, sum(p.vp) as vp
    from sotto s join personali p on p.id = s.discendente
    group by s.antenato
  ),
  soglia as (
    select coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100) as v
  ),
  base as (
    select p.id, p.sponsor_id, p.vp as vp_personali, g.vp as vp_gruppo
    from personali p join gruppo g on g.id = p.id
  )
  select b.id, b.sponsor_id, b.vp_personali, b.vp_gruppo,
         (select count(*)::int from base f, soglia where f.sponsor_id = b.id and f.vp_gruppo >= soglia.v),
         (select max(l.percentuale) from public.percent_levels l where l.vp_gruppo <= b.vp_gruppo),
         (select s.chiave from public.stage_requirements s, soglia
           where s.ordine >= 3
             and s.ordine <= (select x.ordine from public.stage_requirements x where x.chiave = 'argento')
             and b.vp_personali >= s.vp_personali
             and (s.vp_gruppo is null or b.vp_gruppo >= s.vp_gruppo)
             and (s.linee is null or
                  (select count(*) from base f where f.sponsor_id = b.id
                     and f.vp_gruppo >= coalesce(s.vp_linea, soglia.v)) >= s.linee)
           order by s.ordine desc limit 1)
  from base b
$$;

-- Nella mia riga, con il report: VPG del report + i miei ordini dopo il report; percentuale e qualifica ricalcolate.
create or replace function public.riepilogo_mese(p_mese date)
returns table (partner_id uuid, sponsor_id uuid, vp_personali numeric, vp_gruppo numeric,
               linee_attive int, percentuale int, qualifica text, chiuso boolean,
               da_report boolean, linee_report jsonb, linee_nascoste boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  m  date := date_trunc('month', p_mese)::date;
  soglia numeric := coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100);
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if exists (select 1 from public.monthly_totals t where t.visto_da = io and t.partner_id = io and t.mese = m) then
    return query
      select t.partner_id, s.sponsor_id, t.vp_personali, t.vp_gruppo, t.linee_attive,
             t.percentuale, t.qualifica, true, n.partner_id is not null, n.linee, coalesce(n.linee_nascoste, false)
      from public.monthly_totals t
      join public.struttura_visibile() s on s.id = t.partner_id
      left join public.numeri_mese n on n.partner_id = t.partner_id and n.mese = m
      where t.visto_da = io and t.mese = m;
  else
    return query
      select x.partner_id, x.sponsor_id, x.vp_personali, x.vpg,
             case when x.n_id is null then x.linee_attive
                  else (select count(*)::int from jsonb_array_elements(x.linee) l where (l->>'vpg')::numeric >= soglia) end,
             case when x.n_id is null then x.percentuale
                  when x.extra = 0 then coalesce(x.n_perc, x.percentuale)
                  else (select max(l.percentuale) from public.percent_levels l where l.vp_gruppo <= x.vpg) end,
             case when x.n_id is null then x.qualifica else public.qualifica_report(x.vp_personali, x.vpg, x.linee) end,
             false, x.n_id is not null, x.linee, coalesce(x.nascoste, false)
      from (
        select c.partner_id, c.sponsor_id, c.vp_personali, c.linee_attive, c.percentuale, c.qualifica,
               n.partner_id as n_id, n.linee, n.linee_nascoste as nascoste, n.percentuale as n_perc,
               case when n.partner_id is not null and c.partner_id = io then c.vp_personali - n.vpp else 0 end as extra,
               case when n.partner_id is null then c.vp_gruppo
                    else n.vpg + case when c.partner_id = io then c.vp_personali - n.vpp else 0 end end as vpg
        from public.calcola_mese(m, io, io) c
        left join public.numeri_mese n on n.partner_id = c.partner_id and n.mese = m
      ) x;
  end if;
end;
$$;

create or replace function public.chiudi_mese(p_mese date)
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  m date := date_trunc('month', p_mese)::date;
  soglia numeric := coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100);
  n int;
begin
  insert into public.monthly_totals (visto_da, partner_id, mese, vp_personali, vp_gruppo, linee_attive, percentuale, qualifica)
  select x.visto_da, x.partner_id, m, x.vp_personali, x.vpg,
         case when x.n_id is null then x.linee_attive
              else (select count(*)::int from jsonb_array_elements(x.linee) l where (l->>'vpg')::numeric >= soglia) end,
         case when x.n_id is null then x.percentuale
              when x.extra = 0 then coalesce(x.n_perc, x.percentuale)
              else (select max(l.percentuale) from public.percent_levels l where l.vp_gruppo <= x.vpg) end,
         case when x.n_id is null then x.qualifica else public.qualifica_report(x.vp_personali, x.vpg, x.linee) end
  from (
    select v.id as visto_da, c.partner_id, c.vp_personali, c.linee_attive, c.percentuale, c.qualifica,
           r.partner_id as n_id, r.linee, r.percentuale as n_perc,
           case when r.partner_id is not null and c.partner_id = v.id then c.vp_personali - r.vpp else 0 end as extra,
           case when r.partner_id is null then c.vp_gruppo
                else r.vpg + case when c.partner_id = v.id then c.vp_personali - r.vpp else 0 end end as vpg
    from public.partners v
    cross join lateral public.calcola_mese(m, v.id, v.id) c
    left join public.numeri_mese r on r.partner_id = c.partner_id and r.mese = m
    where v.stato <> 'gestito'
  ) x
  on conflict (visto_da, partner_id, mese) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- ---- La bozza d'ordine e lo storico dei miei ordini: solo miei ----
create table if not exists public.ordini_personali (
  id             uuid primary key default gen_random_uuid(),
  proprietario   uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  stato          text not null default 'bozza' check (stato in ('bozza', 'confermato')),
  data           date not null default (now() at time zone 'Europe/Rome')::date check (data >= date '2020-01-01'),
  attivita_id    uuid references public.activities(id) on delete set null,
  vp             numeric(10,2),
  creato_il      timestamptz not null default now(),
  confermato_il  timestamptz
);
create unique index if not exists ordini_personali_una_bozza on public.ordini_personali (proprietario) where stato = 'bozza';
create index if not exists ordini_personali_idx on public.ordini_personali (proprietario, data);

create table if not exists public.righe_ordine_personale (
  id              uuid primary key default gen_random_uuid(),
  ordine_id       uuid not null references public.ordini_personali(id) on delete cascade,
  proprietario    uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  codice          text not null check (length(codice) between 1 and 20),
  nome            text not null check (length(nome) between 1 and 160),
  quantita        int not null default 1 check (quantita between 1 and 99),
  vp              numeric(10,2) check (vp >= 0 and vp <= 100000),
  prezzo_partner  numeric(10,2) check (prezzo_partner >= 0 and prezzo_partner <= 100000),
  prezzo_cliente  numeric(10,2) check (prezzo_cliente >= 0 and prezzo_cliente <= 100000),
  unique (ordine_id, codice)
);
create index if not exists righe_ordine_personale_idx on public.righe_ordine_personale (ordine_id);

alter table public.ordini_personali enable row level security;
alter table public.righe_ordine_personale enable row level security;
revoke all on public.ordini_personali, public.righe_ordine_personale from anon, authenticated;
grant select, delete on public.ordini_personali, public.righe_ordine_personale to authenticated;
grant insert (id) on public.ordini_personali to authenticated;
grant insert (id, ordine_id, codice, nome, quantita, vp, prezzo_partner, prezzo_cliente) on public.righe_ordine_personale to authenticated;
grant update (quantita) on public.righe_ordine_personale to authenticated;

create policy ordini_personali_leggo on public.ordini_personali for select to authenticated
  using (proprietario = public.my_partner_id());
create policy ordini_personali_creo on public.ordini_personali for insert to authenticated
  with check (proprietario = public.my_partner_id() and stato = 'bozza');
create policy ordini_personali_tolgo on public.ordini_personali for delete to authenticated
  using (proprietario = public.my_partner_id());
create policy righe_personali_leggo on public.righe_ordine_personale for select to authenticated
  using (proprietario = public.my_partner_id());
create policy righe_personali_tolgo on public.righe_ordine_personale for delete to authenticated
  using (proprietario = public.my_partner_id());
-- le righe si aggiungono e si cambiano solo nella mia bozza
create policy righe_personali_creo on public.righe_ordine_personale for insert to authenticated
  with check (proprietario = public.my_partner_id() and exists (select 1 from public.ordini_personali o
    where o.id = ordine_id and o.proprietario = public.my_partner_id() and o.stato = 'bozza'));
create policy righe_personali_cambio on public.righe_ordine_personale for update to authenticated
  using (proprietario = public.my_partner_id() and exists (select 1 from public.ordini_personali o
    where o.id = ordine_id and o.proprietario = public.my_partner_id() and o.stato = 'bozza'))
  with check (proprietario = public.my_partner_id());

/* confermo la mia bozza: il totale VP diventa un ordine del mese (solo mio) e la bozza passa nello storico */
create or replace function public.conferma_ordine(p_ordine uuid, p_data date)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io   uuid := public.my_partner_id();
  o    public.ordini_personali;
  d    date := coalesce(p_data, (now() at time zone 'Europe/Rome')::date);
  tot  numeric;
  att  uuid;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into o from public.ordini_personali where id = p_ordine and proprietario = io and stato = 'bozza' for update;
  if o.id is null then
    raise exception 'non_autorizzato';
  end if;
  if not exists (select 1 from public.righe_ordine_personale where ordine_id = o.id) then
    raise exception 'ordine_vuoto';
  end if;
  if d < date '2020-01-01' or d > (now() at time zone 'Europe/Rome')::date then
    raise exception 'data_non_valida';
  end if;
  select round(coalesce(sum(coalesce(r.vp, 0) * r.quantita), 0), 2) into tot
    from public.righe_ordine_personale r where r.ordine_id = o.id;
  if tot > 0 then
    insert into public.activities (partner_id, tipo, vp, data, inserito_da)
    values (io, 'ordine', least(tot, 100000), d, io) returning id into att;
  end if;
  update public.ordini_personali
     set stato = 'confermato', data = d, attivita_id = att, vp = tot, confermato_il = now()
   where id = o.id returning * into o;
  return to_jsonb(o);
end;
$$;

revoke execute on function public.conferma_ordine(uuid, date) from public, anon, authenticated;
grant execute on function public.conferma_ordine(uuid, date) to authenticated;

-- Growup Team — 035: la Guida per l'azione (26 ottobre 2026).
-- Decisioni di Stefano (tavola «Guida per l'azione» v4):
-- * Tabella «Stabilità» Cum Laude 21 con i numeri del partner:
--   - i suoi nuovi iscritti del mese = chi entra nell'app con il suo link (conta anche se poi l'import lo mette in
--     profondità): si segna all'ingresso (`invitato_da`, `invitato_il`);
--   - i nuovi nel gruppo del mese = codici comparsi nella mappa per la prima volta, solo dal secondo import in avanti
--     (il primo import di ognuno carica la struttura che c'era già): `in_mappa_dal`, con `primo_import_il` di chi importa;
--   - codici oltre 200 VP dai numeri ufficiali del mese;
--   - codici nell'app CumLaude21, al Training Day e alla Convention li scrive il partner (`numeri_cl21`, solo suoi).
-- * Abitudini: obiettivo a settimana scelto dal partner (`guida_obiettivi`) e spunte per giorno (`guida_fatti`), solo sue.
-- Solo aggiunte e "create or replace": nessun drop, nessuna cancellazione.

alter table public.partners add column if not exists invitato_da uuid references public.partners(id) on delete set null;
alter table public.partners add column if not exists invitato_il timestamptz;
alter table public.partners add column if not exists in_mappa_dal timestamptz;
alter table public.partners add column if not exists primo_import_il timestamptz;

-- chi ha già importato (prima di oggi) ha fatto il suo primo import: dal prossimo i codici nuovi contano
update public.partners p
   set primo_import_il = x.primo
  from (select importato_da as id, min(aggiornato_il) as primo from public.numeri_mese where importato_da is not null group by importato_da
        union all
        select visto_da, min(aggiornato_il) from public.numeri_report group by visto_da) x
 where p.id = x.id and (p.primo_import_il is null or x.primo < p.primo_import_il);

/* il primo import di ognuno: lo segna il primo numero ufficiale che salva */
create or replace function public.numeri_mese_import()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.importato_da is not null then
    update public.partners set primo_import_il = now() where id = new.importato_da and primo_import_il is null;
  end if;
  return null;
end;
$$;
create trigger numeri_mese_import
after insert or update on public.numeri_mese
for each row execute function public.numeri_mese_import();

/* chi entra con il link di qualcuno: il link resta segnato anche se l'import lo sposta. Un codice nuovo creato da un
   import (posizione_al) o confermato da un import è "nuovo nel gruppo" se chi importa aveva già fatto il primo import */
create or replace function public.partners_guida()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  chi uuid;
begin
  if tg_op = 'INSERT' then
    if new.stato <> 'gestito' and new.sponsor_id is not null then
      new.invitato_da := new.sponsor_id;
      new.invitato_il := now();
    end if;
    if new.stato = 'gestito' and new.posizione_al is not null and new.creato_da is not null
       and exists (select 1 from public.partners x where x.id = new.creato_da and x.primo_import_il < now()) then
      new.in_mappa_dal := now();
    end if;
  elsif old.confermato_il is null and new.confermato_il is not null and new.stato <> 'gestito' and old.stato <> 'gestito'
        and new.in_mappa_dal is null then
    chi := public.my_partner_id();
    if chi is not null and chi <> new.id
       and exists (select 1 from public.partners x where x.id = chi and x.primo_import_il < now()) then
      new.in_mappa_dal := now();
    end if;
  end if;
  return new;
end;
$$;
create trigger partners_guida
before insert or update on public.partners
for each row execute function public.partners_guida();

-- ---- I numeri scritti dal partner e le abitudini: solo suoi ----
create table if not exists public.numeri_cl21 (
  partner_id     uuid primary key default public.my_partner_id() references public.partners(id) on delete cascade,
  app_cl21       int check (app_cl21 between 0 and 100000),
  training_day   int check (training_day between 0 and 100000),
  convention     int check (convention between 0 and 100000),
  aggiornato_il  timestamptz not null default now()
);
create table if not exists public.guida_obiettivi (
  partner_id     uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  chiave         text not null check (chiave in ('followup', 'formazione', 'sponsor')),
  a_settimana    int not null check (a_settimana between 0 and 50),
  primary key (partner_id, chiave)
);
create table if not exists public.guida_fatti (
  partner_id     uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  chiave         text not null check (chiave in ('formazione', 'sponsor')),
  giorno         date not null check (giorno >= date '2026-01-01'),
  primary key (partner_id, chiave, giorno)
);

alter table public.numeri_cl21 enable row level security;
alter table public.guida_obiettivi enable row level security;
alter table public.guida_fatti enable row level security;
revoke all on public.numeri_cl21, public.guida_obiettivi, public.guida_fatti from anon, authenticated;
grant select, delete on public.numeri_cl21, public.guida_obiettivi, public.guida_fatti to authenticated;
grant insert (app_cl21, training_day, convention) on public.numeri_cl21 to authenticated;
grant update (app_cl21, training_day, convention) on public.numeri_cl21 to authenticated;
grant insert (chiave, a_settimana) on public.guida_obiettivi to authenticated;
grant update (a_settimana) on public.guida_obiettivi to authenticated;
grant insert (chiave, giorno) on public.guida_fatti to authenticated;

create policy numeri_cl21_miei on public.numeri_cl21 for all to authenticated
  using (partner_id = public.my_partner_id()) with check (partner_id = public.my_partner_id());
create policy guida_obiettivi_miei on public.guida_obiettivi for all to authenticated
  using (partner_id = public.my_partner_id()) with check (partner_id = public.my_partner_id());
create policy guida_fatti_miei on public.guida_fatti for all to authenticated
  using (partner_id = public.my_partner_id())
  with check (partner_id = public.my_partner_id() and giorno <= (now() at time zone 'Europe/Rome')::date);

/* i numeri della tabella «Stabilità» che l'app ricava: i miei nuovi iscritti del mese (entrati con il mio link), i
   nuovi codici nel mio gruppo (dal secondo import) e i codici del mio gruppo oltre 200 VP nel mese */
create or replace function public.guida_conteggi(p_mese date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  m  date := date_trunc('month', p_mese)::date;
  f  timestamptz;
  t  timestamptz;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  f := m::timestamp at time zone 'Europe/Rome';
  t := (m + interval '1 month')::timestamp at time zone 'Europe/Rome';
  return jsonb_build_object(
    'personali', (select count(*) from public.partners p where p.invitato_da = io and p.invitato_il >= f and p.invitato_il < t),
    'nuovi_gruppo', (select count(*) from public.partners p where p.in_mappa_dal >= f and p.in_mappa_dal < t
                       and p.id <> io and public.vedo(p.id)),
    'oltre_200', (select count(*) from public.numeri_mese n where n.mese = m and n.vpp > 200 and public.vedo(n.partner_id))
  );
end;
$$;

revoke execute on function public.guida_conteggi(date) from public, anon, authenticated;
grant execute on function public.guida_conteggi(date) to authenticated;
revoke execute on function public.numeri_mese_import(), public.partners_guida() from public, anon, authenticated;

-- Growup Team — 036: «Seguimi giorno per giorno» (26 ottobre 2026).
-- Decisioni di Stefano (tavola «Seguimi giorno per giorno» v2):
-- * chi lo attiva trova ogni giorno in «Il mio giorno» le azioni del giorno (al massimo 3 contatti, follow-up e piani,
--   clienti, VP del mese, formazione e chiamata con lo sponsor); le azioni del giorno restano quelle scelte al mattino;
-- * il partner sceglie se far vedere a sponsor e upline cosa fa: **solo i numeri** (proposte e fatte, per tipo, degli
--   ultimi 7 giorni), mai i nomi; se non lo sceglie l'upline non vede niente, neanche che l'ha attivato.
-- Solo aggiunte e "create or replace": nessun drop, nessuna cancellazione.

create table if not exists public.seguimi (
  partner_id     uuid primary key default public.my_partner_id() references public.partners(id) on delete cascade,
  attivo         boolean not null default true,
  condividi      boolean not null default false,
  aggiornato_il  timestamptz not null default now()
);
create table if not exists public.seguimi_giorni (
  partner_id     uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  giorno         date not null check (giorno >= date '2026-01-01'),
  azioni         jsonb not null default '[]' check (jsonb_typeof(azioni) = 'array' and jsonb_array_length(azioni) <= 30),
  proposte       int not null default 0 check (proposte between 0 and 30),
  fatte          int not null default 0 check (fatte between 0 and 30),
  per_tipo       jsonb not null default '{}' check (jsonb_typeof(per_tipo) = 'object'),
  primary key (partner_id, giorno)
);

alter table public.seguimi enable row level security;
alter table public.seguimi_giorni enable row level security;
revoke all on public.seguimi, public.seguimi_giorni from anon, authenticated;
grant select on public.seguimi, public.seguimi_giorni to authenticated;
grant insert (attivo, condividi) on public.seguimi to authenticated;
grant update (attivo, condividi) on public.seguimi to authenticated;
grant insert (giorno, azioni, proposte, fatte, per_tipo) on public.seguimi_giorni to authenticated;
grant update (azioni, proposte, fatte, per_tipo) on public.seguimi_giorni to authenticated;

create policy seguimi_mio on public.seguimi for all to authenticated
  using (partner_id = public.my_partner_id()) with check (partner_id = public.my_partner_id());
create policy seguimi_giorni_miei on public.seguimi_giorni for all to authenticated
  using (partner_id = public.my_partner_id())
  with check (partner_id = public.my_partner_id() and giorno <= (now() at time zone 'Europe/Rome')::date);

/* per sponsor e upline: gli ultimi 7 giorni di un partner che ha scelto di condividerli, solo i numeri (mai le azioni
   con i nomi). Niente se non lo condivide, se non lo ha attivo o se non lo vedo. */
create or replace function public.seguimi_di(p_partner uuid)
returns table (giorno date, proposte int, fatte int, per_tipo jsonb)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if p_partner = io or not public.vedo(p_partner)
     or not exists (select 1 from public.seguimi s where s.partner_id = p_partner and s.attivo and s.condividi) then
    return;
  end if;
  return query
    select g.giorno, g.proposte, g.fatte, g.per_tipo from public.seguimi_giorni g
     where g.partner_id = p_partner and g.giorno > (now() at time zone 'Europe/Rome')::date - 7
     order by g.giorno;
end;
$$;

revoke execute on function public.seguimi_di(uuid) from public, anon, authenticated;
grant execute on function public.seguimi_di(uuid) to authenticated;

-- Growup Team — 037: l'Analisi della persona e un solo interruttore per condividere (27 ottobre 2026).
-- Decisioni di Stefano (tavola «Analisi della persona» v3):
-- * l'Analisi si apre di sé e di chi è nel proprio gruppo; usa i numeri dei report dell'anno fiscale (da settembre):
--   per ogni linea solo percentuale e volume VP, mese per mese, senza calcoli; e la Stabilità Cum Laude 21 mese per mese
--   (i miei nuovi iscritti, i nuovi nel gruppo, i codici oltre 200 VP);
-- * un solo interruttore «Condividi i tuoi dati con il tuo sponsor e la tua upline» (colonna `condividi` di `seguimi`,
--   ora indipendente dal Seguimi): acceso, l'upline vede anche i numeri del Seguimi, i numeri scritti a mano (app
--   CumLaude21, Training Day, Convention) e le abitudini; mai i nomi, mai i VP degli ordini scritti a mano.
-- Solo "create or replace": nessuna tabella nuova, nessun drop, nessuna cancellazione.

/* l'inizio dell'anno fiscale (1° settembre) di un mese */
create or replace function public.inizio_py(p_mese date)
returns date
language sql
immutable
as $$
  select make_date(extract(year from p_mese)::int - case when extract(month from p_mese) >= 9 then 0 else 1 end, 9, 1)
$$;

/* L'analisi di una persona che vedo (o di me): un rigo per mese dell'anno fiscale con i numeri ufficiali, le linee
   (nome, VP di gruppo e percentuale della linea) e i conteggi della Stabilità. */
create or replace function public.analisi_persona(p_partner uuid)
returns table (mese date, vpp numeric, vpg numeric, percentuale int, linee jsonb,
               personali int, nuovi_gruppo int, oltre_200 int)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io  uuid := public.my_partner_id();
  ora date := date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.vedo(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return query
  with recursive giu(id) as (
    select p_partner
    union all
    select p.id from public.partners p join giu on p.sponsor_id = giu.id
  ),
  mesi(m) as (
    select generate_series(public.inizio_py(ora), ora, interval '1 month')::date
  )
  select x.m, n.vpp, n.vpg, n.percentuale,
         coalesce((select jsonb_agg(jsonb_build_object(
                     'codice', l->>'codice',
                     'nome', (select q.nome from public.partners q where q.codice_amway = l->>'codice' limit 1),
                     'vpg', (l->>'vpg')::numeric,
                     'percentuale', (select nl.percentuale from public.numeri_mese nl
                                      join public.partners q on q.id = nl.partner_id
                                     where q.codice_amway = l->>'codice' and nl.mese = x.m limit 1)))
                     from jsonb_array_elements(case when n.linee is null then '[]'::jsonb else n.linee end) l), '[]'::jsonb),
         (select count(*)::int from public.partners p where p.invitato_da = p_partner
            and p.invitato_il >= x.m::timestamp at time zone 'Europe/Rome'
            and p.invitato_il < (x.m + interval '1 month')::timestamp at time zone 'Europe/Rome'),
         (select count(*)::int from public.partners p join giu on giu.id = p.id where p.id <> p_partner
            and p.in_mappa_dal >= x.m::timestamp at time zone 'Europe/Rome'
            and p.in_mappa_dal < (x.m + interval '1 month')::timestamp at time zone 'Europe/Rome'),
         (select count(*)::int from public.numeri_mese q join giu on giu.id = q.partner_id where q.mese = x.m and q.vpp > 200)
    from mesi x
    left join public.numeri_mese n on n.partner_id = p_partner and n.mese = x.m
   order by x.m;
end;
$$;

/* i dati che un partner ha scelto di condividere con sponsor e upline: numeri scritti a mano e abitudini (mai nomi) */
create or replace function public.dati_condivisi(p_partner uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if p_partner = io or not public.vedo(p_partner)
     or not exists (select 1 from public.seguimi s where s.partner_id = p_partner and s.condividi) then
    return null;
  end if;
  return jsonb_build_object(
    'cl21', (select jsonb_build_object('app_cl21', c.app_cl21, 'training_day', c.training_day, 'convention', c.convention)
               from public.numeri_cl21 c where c.partner_id = p_partner),
    'obiettivi', coalesce((select jsonb_agg(jsonb_build_object('chiave', o.chiave, 'a_settimana', o.a_settimana))
                            from public.guida_obiettivi o where o.partner_id = p_partner), '[]'::jsonb),
    'fatti', coalesce((select jsonb_agg(jsonb_build_object('chiave', f.chiave, 'giorno', f.giorno) order by f.giorno)
                        from public.guida_fatti f where f.partner_id = p_partner
                         and f.giorno > (now() at time zone 'Europe/Rome')::date - 56), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.inizio_py(date), public.analisi_persona(uuid), public.dati_condivisi(uuid) from public, anon, authenticated;
grant execute on function public.inizio_py(date), public.analisi_persona(uuid), public.dati_condivisi(uuid) to authenticated;

-- Growup Team — 038: il mese da Argento con la linea al 21% (27 ottobre 2026).
-- Regola di Stefano: un mese conta come mese da Argento solo se, al 21%,
--   * nessuna linea frontale è al 21% (10.000 VP di gruppo propri), oppure
--   * due o più linee frontali sono al 21%, oppure
--   * una linea frontale è al 21% e i VP di gruppo rimanenti (VP di gruppo meno i VP di quella linea) sono almeno 4.000.
-- Altrimenti il mese è solo «21%». La percentuale di ogni linea viene dai numeri ufficiali del suo report (come
-- nell'Analisi, 037); se non c'è, la linea non conta come linea al 21%.
-- Solo "create or replace" di una funzione nuova: nessuna tabella, nessun drop, nessuna cancellazione.

create or replace function public.mesi_qualifica(p_partner uuid)
returns table (mese date, percentuale int, vpg numeric, argento boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if public.my_partner_id() is null or not public.vedo(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return query
    select n.mese, n.percentuale, n.vpg,
           coalesce(n.percentuale, 0) >= 21
             and (l.al21 = 0 or l.al21 >= 2 or coalesce(n.vpg, 0) - l.vp21 >= 4000)
      from public.numeri_mese n
      cross join lateral (
        select count(*)::int as al21, coalesce(sum((x->>'vpg')::numeric), 0) as vp21
          from jsonb_array_elements(case when jsonb_typeof(n.linee) = 'array' then n.linee else '[]'::jsonb end) x
         where (select nl.percentuale from public.numeri_mese nl
                  join public.partners q on q.id = nl.partner_id
                 where q.codice_amway = x->>'codice' and nl.mese = n.mese limit 1) >= 21
      ) l
     where n.partner_id = p_partner
       and n.mese >= (date_trunc('month', (now() at time zone 'Europe/Rome')::date) - interval '13 months')::date
     order by n.mese;
end;
$$;

revoke execute on function public.mesi_qualifica(uuid) from public, anon, authenticated;
grant execute on function public.mesi_qualifica(uuid) to authenticated;

-- Growup Team — 039: le notifiche (Web Push), parte 1: il riepilogo del mattino (28 ottobre 2026).
-- Decisioni di Stefano (tavola «Notifiche di Growup»):
-- * un riepilogo ogni mattina alle 8:30 (ora italiana), solo se c'è qualcosa: persone da risentire, azioni del Seguimi,
--   clienti da sentire, VP che mancano all'obiettivo (solo negli ultimi 5 giorni del mese), report mappe più vecchio di
--   7 giorni (chi ha un gruppo e ha già importato), dal giorno 1 alla chiusura «il mese di … si chiude il 5»;
-- * mai nomi nelle notifiche; la domanda per attivarle una volta per telefono; si spengono dal Profilo.
-- Come funziona: il telefono salva la sua «iscrizione» (notifiche_telefoni); l'app salva per i prossimi giorni solo dei
-- numeri (notifiche_previste); ogni 15 minuti la Edge Function «invia-notifiche» (039b, pg_cron) chiede al database cosa
-- inviare (notifiche_da_inviare, solo per il server) e segna gli invii (notifiche_inviate) per non ripeterli.
-- Le chiavi VAPID le genera e le custodisce la funzione stessa (notifiche_chiavi, senza permessi per nessun utente):
-- nessuno le vede e non stanno nel repository.
-- Solo aggiunte e "create or replace": nessun drop, nessuna cancellazione di dati.

create table if not exists public.notifiche_telefoni (
  id             uuid primary key default gen_random_uuid(),
  partner_id     uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  endpoint       text not null unique check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh         text not null check (length(p256dh) <= 200),
  auth           text not null check (length(auth) <= 100),
  creato_il      timestamptz not null default now(),
  ultimo_errore  text
);
create table if not exists public.notifiche_previste (
  partner_id     uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  giorno         date not null,
  persone        int not null default 0 check (persone between 0 and 10000),
  clienti        int not null default 0 check (clienti between 0 and 10000),
  seguimi        boolean not null default false,
  vp_mancanti    numeric(10,2) not null default 0 check (vp_mancanti between 0 and 100000),
  primary key (partner_id, giorno)
);
create table if not exists public.notifiche_inviate (
  partner_id     uuid not null references public.partners(id) on delete cascade,
  chiave         text not null,
  inviata_il     timestamptz not null default now(),
  primary key (partner_id, chiave)
);
create table if not exists public.notifiche_chiavi (
  id             int primary key default 1 check (id = 1),
  pubblica       text not null,
  privata        text not null,
  creata_il      timestamptz not null default now()
);

alter table public.notifiche_telefoni enable row level security;
alter table public.notifiche_previste enable row level security;
alter table public.notifiche_inviate enable row level security;
alter table public.notifiche_chiavi enable row level security;
revoke all on public.notifiche_telefoni, public.notifiche_previste, public.notifiche_inviate, public.notifiche_chiavi
  from anon, authenticated;
grant select, delete on public.notifiche_telefoni, public.notifiche_previste to authenticated;
grant insert (endpoint, p256dh, auth) on public.notifiche_telefoni to authenticated;
grant insert (giorno, persone, clienti, seguimi, vp_mancanti) on public.notifiche_previste to authenticated;
grant update (giorno, persone, clienti, seguimi, vp_mancanti) on public.notifiche_previste to authenticated;

create policy notifiche_telefoni_miei on public.notifiche_telefoni for all to authenticated
  using (partner_id = public.my_partner_id()) with check (partner_id = public.my_partner_id());
create policy notifiche_previste_mie on public.notifiche_previste for all to authenticated
  using (partner_id = public.my_partner_id())
  with check (partner_id = public.my_partner_id()
              and giorno between (now() at time zone 'Europe/Rome')::date - 1 and (now() at time zone 'Europe/Rome')::date + 31);

/* la chiave pubblica VAPID, che serve al telefono per iscriversi (null finché la funzione non l'ha generata) */
create or replace function public.chiave_pubblica_notifiche()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select pubblica from public.notifiche_chiavi where id = 1
$$;

/* Cosa inviare adesso (solo per il server). p_ora: l'istante del controllo (di solito now()). */
create or replace function public.notifiche_da_inviare(p_ora timestamptz default now())
returns table (telefono_id uuid, partner_id uuid, chiave text, endpoint text, p256dh text, auth text,
               titolo text, corpo text, url text)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  locale    timestamp := p_ora at time zone 'Europe/Rome';
  oggi      date := locale::date;
  chiusura  int := coalesce((select (valore #>> '{}')::int from public.settings where chiave = 'chiusura_mese_giorno'), 5);
  mesi      text[] := array['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre',
                            'novembre','dicembre'];
  fine_mese date := (date_trunc('month', oggi) + interval '1 month - 1 day')::date;
begin
  /* il riepilogo del mattino: dalle 8:30 alle 8:44 */
  if locale::time >= time '08:30' and locale::time < time '08:45' then
    return query
    with chi as (
      select distinct t.partner_id as id from public.notifiche_telefoni t
       where not exists (select 1 from public.notifiche_inviate i
                          where i.partner_id = t.partner_id and i.chiave = 'mattino-' || oggi)
    ),
    parti as (
      select c.id,
             array_remove(array[
               case when coalesce(pv.persone, 0) = 1 then '1 persona da risentire'
                    when coalesce(pv.persone, 0) > 1 then pv.persone || ' persone da risentire' end,
               case when coalesce(pv.clienti, 0) = 1 then '1 cliente da sentire'
                    when coalesce(pv.clienti, 0) > 1 then pv.clienti || ' clienti da sentire' end,
               case when pv.seguimi then 'le azioni del Seguimi sono pronte' end,
               case when coalesce(pv.vp_mancanti, 0) > 0 and oggi > fine_mese - 5
                    then 'mancano ' || replace(trim(to_char(pv.vp_mancanti, 'FM999990D99')), '.', ',')
                         || ' VP al tuo obiettivo' end,
               case when exists (select 1 from public.partners f where f.sponsor_id = c.id)
                     and exists (select 1 from public.numeri_mese n where n.importato_da = c.id)
                     and (select max(n.dati_al) from public.numeri_mese n where n.partner_id = c.id)
                         < p_ora - interval '7 days'
                    then 'il report mappe ha ' || (oggi - (select max(n.dati_al) from public.numeri_mese n
                                                             where n.partner_id = c.id)::date) || ' giorni' end,
               case when extract(day from oggi) <= chiusura
                    then 'il mese di ' || mesi[extract(month from oggi - interval '1 month')::int]
                         || ' si chiude il ' || chiusura end
             ], null) as p
        from chi c
        left join public.notifiche_previste pv on pv.partner_id = c.id and pv.giorno = oggi
    )
    select t.id, t.partner_id, 'mattino-' || oggi, t.endpoint, t.p256dh, t.auth,
           'Growup · oggi', array_to_string(x.p, ' · '), './'
      from parti x join public.notifiche_telefoni t on t.partner_id = x.id
     where cardinality(x.p) > 0
     order by t.partner_id;
  end if;
end;
$$;

/* il segno degli invii fatti (solo per il server) */
create or replace function public.notifiche_segna(p_partner uuid, p_chiave text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.notifiche_inviate (partner_id, chiave) values (p_partner, p_chiave) on conflict do nothing
$$;

revoke execute on function public.chiave_pubblica_notifiche(), public.notifiche_da_inviare(timestamptz),
  public.notifiche_segna(uuid, text) from public, anon, authenticated;
grant execute on function public.chiave_pubblica_notifiche() to authenticated;
grant execute on function public.notifiche_da_inviare(timestamptz), public.notifiche_segna(uuid, text) to service_role;
grant select, insert, update, delete on public.notifiche_telefoni, public.notifiche_previste, public.notifiche_inviate,
  public.notifiche_chiavi to service_role;

-- Growup Team — 040: le notifiche, parte 2: l'ora del prossimo passo e l'avviso 30 minuti prima (28 ottobre 2026).
-- Decisioni di Stefano (tavola «Notifiche di Growup»): quando si segna il prossimo passo con una persona o un cliente si
-- può scrivere anche l'ora (facoltativa); con l'ora la notifica arriva 30 minuti prima, senza nomi («Hai un passo da fare
-- con una persona della tua Lista» / «con un tuo cliente»), e il tocco apre la sua scheda (l'indirizzo ha solo l'id).
-- Senza ora la persona resta nel riepilogo delle 8:30. Solo una colonna nuova e "create or replace".

alter table public.persone add column if not exists prossima_ora time;
grant insert (prossima_ora), update (prossima_ora) on public.persone to authenticated;

create or replace function public.notifiche_da_inviare(p_ora timestamptz default now())
returns table (telefono_id uuid, partner_id uuid, chiave text, endpoint text, p256dh text, auth text,
               titolo text, corpo text, url text)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  locale    timestamp := p_ora at time zone 'Europe/Rome';
  oggi      date := locale::date;
  chiusura  int := coalesce((select (valore #>> '{}')::int from public.settings where chiave = 'chiusura_mese_giorno'), 5);
  mesi      text[] := array['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre',
                            'novembre','dicembre'];
  fine_mese date := (date_trunc('month', oggi) + interval '1 month - 1 day')::date;
begin
  /* il riepilogo del mattino: dalle 8:30 alle 8:44 */
  if locale::time >= time '08:30' and locale::time < time '08:45' then
    return query
    with chi as (
      select distinct t.partner_id as id from public.notifiche_telefoni t
       where not exists (select 1 from public.notifiche_inviate i
                          where i.partner_id = t.partner_id and i.chiave = 'mattino-' || oggi)
    ),
    parti as (
      select c.id,
             array_remove(array[
               case when coalesce(pv.persone, 0) = 1 then '1 persona da risentire'
                    when coalesce(pv.persone, 0) > 1 then pv.persone || ' persone da risentire' end,
               case when coalesce(pv.clienti, 0) = 1 then '1 cliente da sentire'
                    when coalesce(pv.clienti, 0) > 1 then pv.clienti || ' clienti da sentire' end,
               case when pv.seguimi then 'le azioni del Seguimi sono pronte' end,
               case when coalesce(pv.vp_mancanti, 0) > 0 and oggi > fine_mese - 5
                    then 'mancano ' || replace(trim(to_char(pv.vp_mancanti, 'FM999990D99')), '.', ',')
                         || ' VP al tuo obiettivo' end,
               case when exists (select 1 from public.partners f where f.sponsor_id = c.id)
                     and exists (select 1 from public.numeri_mese n where n.importato_da = c.id)
                     and (select max(n.dati_al) from public.numeri_mese n where n.partner_id = c.id)
                         < p_ora - interval '7 days'
                    then 'il report mappe ha ' || (oggi - (select max(n.dati_al) from public.numeri_mese n
                                                             where n.partner_id = c.id)::date) || ' giorni' end,
               case when extract(day from oggi) <= chiusura
                    then 'il mese di ' || mesi[extract(month from oggi - interval '1 month')::int]
                         || ' si chiude il ' || chiusura end
             ], null) as p
        from chi c
        left join public.notifiche_previste pv on pv.partner_id = c.id and pv.giorno = oggi
    )
    select t.id, t.partner_id, 'mattino-' || oggi, t.endpoint, t.p256dh, t.auth,
           'Growup · oggi', array_to_string(x.p, ' · '), './'
      from parti x join public.notifiche_telefoni t on t.partner_id = x.id
     where cardinality(x.p) > 0
     order by t.partner_id;
  end if;
  /* 040: l'avviso del prossimo passo con l'ora, 30 minuti prima (finestra di 15 minuti come il pianificatore) */
  return query
  select t.id, t.partner_id, 'passo-' || p.id || '-' || p.prossima_data || '-' || to_char(p.prossima_ora, 'HH24:MI'),
         t.endpoint, t.p256dh, t.auth,
         'Growup · alle ' || to_char(p.prossima_ora, 'HH24:MI'),
         case when p.esito = 'cliente' then 'Hai un passo da fare con un tuo cliente. Tocca per aprire la sua scheda.'
              else 'Hai un passo da fare con una persona della tua Lista. Tocca per aprire la sua scheda.' end,
         './?persona=' || p.id
    from public.persone p
    join public.notifiche_telefoni t on t.partner_id = p.proprietario
   where p.prossima_data = oggi and p.prossima_ora is not null
     and (oggi + p.prossima_ora) >  locale + interval '25 minutes'
     and (oggi + p.prossima_ora) <= locale + interval '40 minutes'
     and not exists (select 1 from public.notifiche_inviate i where i.partner_id = p.proprietario
                      and i.chiave = 'passo-' || p.id || '-' || p.prossima_data || '-' || to_char(p.prossima_ora, 'HH24:MI'))
   order by t.partner_id;
end;
$$;

revoke execute on function public.notifiche_da_inviare(timestamptz) from public, anon, authenticated;
grant execute on function public.notifiche_da_inviare(timestamptz) to service_role;

-- ============================================================
-- Growup Team — 041: si entra solo con un invito personale (28 ottobre 2026).
-- Decisioni di Stefano, dopo il controllo di sicurezza del 28 ottobre:
-- * niente più link d'invito generico (il codice d'invito di 6 lettere): chi invita tocca «Invita», scrive nome e codice
--   Amway del nuovo partner e ottiene un link con solo un codice casuale (128 bit; nel database c'è solo l'impronta).
--   Nome e codice Amway restano nel database: nel link non si vedono e non si possono cambiare;
-- * il link vale una volta sola e scade dopo 7 giorni; chi l'ha creato lo annulla o lo rigenera (link nuovo, altri 7 giorni);
-- * può invitare solo chi è già nella mappa (confermato da un report) o un admin;
-- * se il codice Amway è già nella mappa (persona importata senza app), l'invito lo crea solo chi le sta sopra e chi entra
--   prende subito il suo posto, già confermato; altrimenti chi entra resta «in attesa» (vede solo sé stesso) sotto chi l'ha
--   invitato, finché una mappa importata da chi l'ha invitato o dalla sua upline non contiene il suo codice: allora va al suo
--   posto, sotto il suo sponsor vero (importa_mappa, invariata);
-- * notifiche (mai nomi): a chi ha invitato quando il nuovo entra e quando la mappa lo mette al suo posto; al suo sponsor
--   vero, se è un altro e usa l'app, quando la mappa lo mette al suo posto;
-- * spariscono anche l'«invito sopra» degli admin e il link personale per chi non è mai entrato: il link personale serve
--   solo per rientrare.
-- I vecchi link smettono di funzionare perché le funzioni che li leggevano non ci sono più.

-- ---- Gli inviti personali ----
create table if not exists public.inviti (
  id            uuid primary key default gen_random_uuid(),
  codice_hash   text not null unique,
  creato_da     uuid not null references public.partners(id) on delete cascade,
  nome          text not null check (length(btrim(nome)) between 1 and 80),
  codice_amway  text not null check (codice_amway ~ '^[0-9]{4,12}$'),
  creato_il     timestamptz not null default now(),
  scade_il      timestamptz not null,
  annullato_il  timestamptz,
  usato_il      timestamptz,
  usato_da      uuid references public.partners(id) on delete set null
);
create index if not exists inviti_creato_da on public.inviti (creato_da);
create index if not exists inviti_codice_amway on public.inviti (codice_amway);
create index if not exists inviti_usato_da on public.inviti (usato_da);

alter table public.inviti enable row level security;
revoke all on public.inviti from anon, authenticated;
-- chi invita legge i suoi inviti (mai l'impronta); si creano, annullano e rigenerano solo con le funzioni qui sotto
grant select (id, creato_da, nome, codice_amway, creato_il, scade_il, annullato_il, usato_il, usato_da)
  on public.inviti to authenticated;
drop policy if exists inviti_miei on public.inviti;
create policy inviti_miei on public.inviti for select to authenticated using (creato_da = public.my_partner_id());

-- ---- Gli avvisi per gli eventi (solo per il server; mai nomi) ----
create table if not exists public.notifiche_eventi (
  id          bigint generated always as identity primary key,
  partner_id  uuid not null references public.partners(id) on delete cascade,
  chiave      text not null,
  titolo      text not null,
  corpo       text not null,
  url         text not null default './',
  creato_il   timestamptz not null default now(),
  unique (partner_id, chiave)
);
alter table public.notifiche_eventi enable row level security;
revoke all on public.notifiche_eventi from anon, authenticated;
grant select, insert, update, delete on public.notifiche_eventi to service_role;

create or replace function public.avvisa(p_partner uuid, p_chiave text, p_corpo text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.notifiche_eventi (partner_id, chiave, titolo, corpo)
  select p_partner, p_chiave, 'Growup · il tuo gruppo', p_corpo
   where p_partner is not null
  on conflict (partner_id, chiave) do nothing
$$;

-- ---- Creare, annullare e rigenerare un invito ----
create or replace function public.crea_invito(p_nome text, p_codice_amway text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  io     uuid := public.my_partner_id();
  me     public.partners;
  codice text := nullif(regexp_replace(coalesce(p_codice_amway, ''), '[^0-9]', '', 'g'), '');
  chiave text := public.nuova_chiave_segreta();
  i      public.inviti;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into me from public.partners where id = io;
  if me.confermato_il is null and not me.is_admin then
    raise exception 'in_attesa';
  end if;
  if length(btrim(coalesce(p_nome, ''))) = 0 then
    raise exception 'nome_mancante';
  end if;
  if codice is null then
    raise exception 'codice_amway_mancante';
  end if;
  if codice !~ '^[0-9]{4,12}$' then
    raise exception 'codice_amway_non_valido';
  end if;
  if exists (select 1 from public.codici_tolti where codice_amway = codice) then
    raise exception 'codice_tolto';
  end if;
  if exists (select 1 from public.partners where codice_amway = codice and stato <> 'gestito') then
    raise exception 'codice_amway_attivo';
  end if;
  -- già nella mappa: l'invito lo crea solo chi le sta sopra
  if exists (select 1 from public.partners where codice_amway = codice and stato = 'gestito')
     and not exists (select 1 from public.partners x where x.codice_amway = codice and x.stato = 'gestito'
                      and x.id <> io and public.is_in_downline(x.id)) then
    raise exception 'codice_amway_altra_linea';
  end if;
  if (select count(*) from public.inviti where creato_da = io and usato_il is null and annullato_il is null
        and scade_il > now()) >= 50 then
    raise exception 'troppi_inviti';
  end if;
  insert into public.inviti (codice_hash, creato_da, nome, codice_amway, scade_il)
  values (public.impronta(chiave), io, left(btrim(p_nome), 80), codice, now() + interval '7 days')
  returning * into i;
  return jsonb_build_object('id', i.id, 'codice', chiave, 'scade_il', i.scade_il);
end;
$$;

create or replace function public.annulla_invito(p_invito uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.my_partner_id() is null then
    raise exception 'non_autenticato';
  end if;
  update public.inviti set annullato_il = coalesce(annullato_il, now())
   where id = p_invito and creato_da = public.my_partner_id() and usato_il is null;
  if not found then
    raise exception 'non_autorizzato';
  end if;
end;
$$;

-- un link nuovo per lo stesso invito: il vecchio smette di funzionare e si riparte con 7 giorni
create or replace function public.rigenera_invito(p_invito uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  io     uuid := public.my_partner_id();
  chiave text := public.nuova_chiave_segreta();
  i      public.inviti;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into i from public.inviti where id = p_invito and creato_da = io for update;
  if not found then
    raise exception 'non_autorizzato';
  end if;
  if i.usato_il is not null then
    raise exception 'invito_usato';
  end if;
  if exists (select 1 from public.partners where codice_amway = i.codice_amway and stato <> 'gestito') then
    raise exception 'codice_amway_attivo';
  end if;
  update public.inviti set codice_hash = public.impronta(chiave), scade_il = now() + interval '7 days', annullato_il = null
   where id = i.id returning * into i;
  return jsonb_build_object('id', i.id, 'codice', chiave, 'scade_il', i.scade_il);
end;
$$;

-- per la pagina d'ingresso, anche senza accesso: com'è il link e, solo se è aperto, il nome dell'invitato e di chi invita
create or replace function public.invito_aperto(p_codice text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  i public.inviti;
begin
  if coalesce(p_codice, '') !~* '^[0-9a-f]{32}$' then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  select * into i from public.inviti where codice_hash = public.impronta(p_codice);
  if not found or not exists (select 1 from public.partners s where s.id = i.creato_da and s.bloccato_il is null) then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  if i.usato_il is not null then return jsonb_build_object('stato', 'usato'); end if;
  if i.annullato_il is not null then return jsonb_build_object('stato', 'annullato'); end if;
  if i.scade_il <= now() then return jsonb_build_object('stato', 'scaduto'); end if;
  return jsonb_build_object('stato', 'ok', 'nome', i.nome,
                            'da', (select btrim(s.nome) from public.partners s where s.id = i.creato_da));
end;
$$;

-- ---- Entrare con l'invito ----
drop function if exists public.entra_con_invito(text, text, text, date, text, date, integer, integer);
create or replace function public.entra_con_invito(p_codice text, p_data_iscrizione date default null,
  p_qualifica text default null, p_qualifica_mese date default null, p_pagamenti integer default 0,
  p_percentuale integer default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid     uuid := auth.uid();
  chiave  text := public.nuova_chiave_segreta();
  i       public.inviti;
  copia   uuid;
  p       public.partners;
begin
  if uid is null then
    raise exception 'non_autenticato';
  end if;
  if exists (select 1 from public.accessi where user_id = uid) then
    raise exception 'profilo_esistente';
  end if;
  if coalesce(p_codice, '') !~* '^[0-9a-f]{32}$' then
    raise exception 'invito_non_valido';
  end if;
  select * into i from public.inviti where codice_hash = public.impronta(p_codice) for update;
  if not found or not exists (select 1 from public.partners s where s.id = i.creato_da and s.bloccato_il is null) then
    raise exception 'invito_non_valido';
  end if;
  if i.usato_il is not null then raise exception 'invito_usato'; end if;
  if i.annullato_il is not null then raise exception 'invito_annullato'; end if;
  if i.scade_il <= now() then raise exception 'invito_scaduto'; end if;
  if p_data_iscrizione is not null and p_data_iscrizione > (now() at time zone 'Europe/Rome')::date then
    raise exception 'data_futura';
  end if;
  if p_qualifica is not null
     and not exists (select 1 from public.stage_requirements s where s.chiave = p_qualifica) then
    raise exception 'qualifica_non_valida';
  end if;
  if p_percentuale is not null and p_percentuale not in (3, 6, 9, 12, 15, 18, 21) then
    raise exception 'percentuale_non_valida';
  end if;
  if exists (select 1 from public.partners where codice_amway = i.codice_amway and stato <> 'gestito') then
    raise exception 'codice_amway_attivo';
  end if;

  if exists (select 1 from public.partners where codice_amway = i.codice_amway and stato = 'gestito') then
    -- già nella mappa: prende il suo posto, solo se chi ha invitato le sta sopra
    select x.id into copia from public.partners x
     where x.codice_amway = i.codice_amway and x.stato = 'gestito'
       and exists (
         with recursive su(id, sponsor_id, livello) as (
           select y.id, y.sponsor_id, 0 from public.partners y where y.id = x.sponsor_id
           union all
           select y.id, y.sponsor_id, su.livello + 1 from public.partners y join su on y.id = su.sponsor_id
           where su.livello < 200
         )
         select 1 from su where su.id = i.creato_da)
     order by (x.gestore_id = i.creato_da) desc, public.profondita(x.gestore_id) desc, x.creato_il, x.id
     limit 1;
    if copia is null then
      raise exception 'codice_amway_altra_linea';
    end if;
    -- l'invito si segna prima: partners_avvisi lo legge per avvisare chi ha invitato
    update public.inviti set usato_il = now(), usato_da = copia where id = i.id;
    update public.partners
       set nome = i.nome, chiave_hash = public.impronta(chiave), data_iscrizione = p_data_iscrizione,
           qualifica_iniziale = p_qualifica, percentuale_iniziale = p_percentuale,
           qualifica_iniziale_mese = date_trunc('month', p_qualifica_mese)::date,
           pagamenti_iniziali = coalesce(p_pagamenti, 0), privacy_accettata_il = now(), ultimo_aggiornamento = now(),
           partenza_confermata_il = case when p_qualifica is null and p_percentuale is null then now() end,
           partenza_confermata_da = null
     where id = copia;
    perform public.diventa_attivo(copia);   -- confermato subito; l'avviso «al suo posto» parte da partners_avvisi
    select * into p from public.partners where id = copia;
  else
    -- non ancora nella mappa: resta in attesa sotto chi l'ha invitato
    insert into public.partners (nome, sponsor_id, stato, chiave_hash, codice_amway, data_iscrizione,
                                 qualifica_iniziale, percentuale_iniziale, qualifica_iniziale_mese, pagamenti_iniziali,
                                 privacy_accettata_il, ultimo_aggiornamento)
    values (i.nome, i.creato_da, 'attivo', public.impronta(chiave), i.codice_amway, p_data_iscrizione,
            p_qualifica, p_percentuale, date_trunc('month', p_qualifica_mese)::date, coalesce(p_pagamenti, 0),
            now(), now())
    returning * into p;
    update public.partners set creato_da = p.id where id = p.id returning * into p;
    perform public.avvisa(i.creato_da, 'entrato-' || p.id,
      'Una persona che hai invitato è entrata in Growup. Resta in attesa finché una mappa importata non la mette al suo posto.');
  end if;

  update public.inviti set usato_il = now(), usato_da = p.id where id = i.id;
  -- gli altri inviti aperti con lo stesso codice non servono più
  update public.inviti set annullato_il = now()
   where codice_amway = i.codice_amway and id <> i.id and usato_il is null and annullato_il is null;
  insert into public.accessi (user_id, partner_id) values (uid, p.id);
  return jsonb_build_object('profilo', to_jsonb(p) - 'chiave_hash', 'chiave', chiave);
end;
$$;

-- ---- Quando la mappa mette qualcuno al suo posto: gli avvisi ----
create or replace function public.partners_avvisi()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  -- chi ha invitato: dall'invito usato (041) o, per chi è entrato prima, da invitato_da (035)
  chi uuid := coalesce((select i.creato_da from public.inviti i where i.usato_da = new.id order by i.usato_il desc limit 1),
                       new.invitato_da);
begin
  if old.confermato_il is null and new.confermato_il is not null and new.stato <> 'gestito' then
    perform public.avvisa(chi, 'al-posto-' || new.id,
      'Una persona che hai invitato è ora al suo posto nella mappa.');
    if new.sponsor_id is distinct from chi
       and exists (select 1 from public.partners s where s.id = new.sponsor_id and s.stato <> 'gestito') then
      perform public.avvisa(new.sponsor_id, 'al-posto-' || new.id,
        'Un nuovo partner del tuo gruppo è entrato in Growup ed è al suo posto nella mappa, sotto di te.');
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists partners_avvisi on public.partners;
-- senza «of confermato_il»: la conferma la scrive anche il trigger partners_conferma (persona importata che entra)
create trigger partners_avvisi after update on public.partners
  for each row when (old.confermato_il is null and new.confermato_il is not null)
  execute function public.partners_avvisi();

-- ---- Il link personale serve solo per rientrare ----
-- chi non è mai entrato (persona importata senza app) non ha un link personale: entra con un invito
create or replace function public.entra_con_chiave(p_chiave text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  p   public.partners;
begin
  if uid is null then
    raise exception 'non_autenticato';
  end if;
  select * into p from public.partners where chiave_hash = public.impronta(p_chiave);
  if not found or (p.stato = 'gestito' and not p.is_admin) then
    raise exception 'chiave_non_valida';
  end if;

  insert into public.accessi (user_id, partner_id) values (uid, p.id)
  on conflict (user_id) do update set partner_id = excluded.partner_id, creato_il = now();

  if p.stato = 'gestito' then
    perform public.diventa_attivo(p.id);
  elsif p.stato <> 'attivo' then
    update public.partners set stato = 'attivo', gestore_id = null where id = p.id;
  end if;
  select * into p from public.partners where id = p.id;
  return to_jsonb(p) - 'chiave_hash';
end;
$$;

create or replace function public.nuova_chiave_per(p_partner uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  chiave text := public.nuova_chiave_segreta();
begin
  if auth.uid() is not null and not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  if exists (select 1 from public.partners where id = p_partner and stato = 'gestito' and not is_admin) then
    raise exception 'mai_entrato';
  end if;
  update public.partners set chiave_hash = public.impronta(chiave) where id = p_partner;
  if not found then
    raise exception 'partner_inesistente';
  end if;
  delete from public.accessi where partner_id = p_partner;
  return chiave;
end;
$$;
-- nessuna persona senza app conserva un link personale (la radice dell'installazione sì: entra così la prima volta)
update public.partners set chiave_hash = null where stato = 'gestito' and not is_admin and chiave_hash is not null;

-- ---- Via i vecchi ingressi ----
drop function if exists public.sponsor_da_codice(text);
drop function if exists public.crea_invito_sopra(uuid, uuid[]);
drop function if exists public.iscrivi_con_codice(text, text, date, text, date, integer, integer);
drop function if exists public.link_per_gestito(uuid);
update public.inviti_admin set usato_il = now() where usato_il is null;   -- gli inviti speciali ancora aperti non valgono più

-- ---- Permessi delle funzioni ----
revoke execute on function public.avvisa(uuid, text, text), public.partners_avvisi() from public, anon, authenticated;
revoke execute on function public.crea_invito(text, text), public.annulla_invito(uuid), public.rigenera_invito(uuid),
  public.invito_aperto(text), public.entra_con_invito(text, date, text, date, integer, integer),
  public.entra_con_chiave(text), public.nuova_chiave_per(uuid) from public, anon;
grant execute on function public.crea_invito(text, text), public.annulla_invito(uuid), public.rigenera_invito(uuid),
  public.entra_con_invito(text, date, text, date, integer, integer), public.entra_con_chiave(text),
  public.nuova_chiave_per(uuid) to authenticated;
grant execute on function public.invito_aperto(text) to anon, authenticated;

-- ---- Le notifiche: anche gli avvisi degli eventi (039, 040 + questo) ----
create or replace function public.notifiche_da_inviare(p_ora timestamptz default now())
returns table (telefono_id uuid, partner_id uuid, chiave text, endpoint text, p256dh text, auth text,
               titolo text, corpo text, url text)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  locale    timestamp := p_ora at time zone 'Europe/Rome';
  oggi      date := locale::date;
  chiusura  int := coalesce((select (valore #>> '{}')::int from public.settings where chiave = 'chiusura_mese_giorno'), 5);
  mesi      text[] := array['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre',
                            'novembre','dicembre'];
  fine_mese date := (date_trunc('month', oggi) + interval '1 month - 1 day')::date;
begin
  /* il riepilogo del mattino: dalle 8:30 alle 8:44 */
  if locale::time >= time '08:30' and locale::time < time '08:45' then
    return query
    with chi as (
      select distinct t.partner_id as id from public.notifiche_telefoni t
       where not exists (select 1 from public.notifiche_inviate i
                          where i.partner_id = t.partner_id and i.chiave = 'mattino-' || oggi)
    ),
    parti as (
      select c.id,
             array_remove(array[
               case when coalesce(pv.persone, 0) = 1 then '1 persona da risentire'
                    when coalesce(pv.persone, 0) > 1 then pv.persone || ' persone da risentire' end,
               case when coalesce(pv.clienti, 0) = 1 then '1 cliente da sentire'
                    when coalesce(pv.clienti, 0) > 1 then pv.clienti || ' clienti da sentire' end,
               case when pv.seguimi then 'le azioni del Seguimi sono pronte' end,
               case when coalesce(pv.vp_mancanti, 0) > 0 and oggi > fine_mese - 5
                    then 'mancano ' || replace(trim(to_char(pv.vp_mancanti, 'FM999990D99')), '.', ',')
                         || ' VP al tuo obiettivo' end,
               case when exists (select 1 from public.partners f where f.sponsor_id = c.id)
                     and exists (select 1 from public.numeri_mese n where n.importato_da = c.id)
                     and (select max(n.dati_al) from public.numeri_mese n where n.partner_id = c.id)
                         < p_ora - interval '7 days'
                    then 'il report mappe ha ' || (oggi - (select max(n.dati_al) from public.numeri_mese n
                                                             where n.partner_id = c.id)::date) || ' giorni' end,
               case when extract(day from oggi) <= chiusura
                    then 'il mese di ' || mesi[extract(month from oggi - interval '1 month')::int]
                         || ' si chiude il ' || chiusura end
             ], null) as p
        from chi c
        left join public.notifiche_previste pv on pv.partner_id = c.id and pv.giorno = oggi
    )
    select t.id, t.partner_id, 'mattino-' || oggi, t.endpoint, t.p256dh, t.auth,
           'Growup · oggi', array_to_string(x.p, ' · '), './'
      from parti x join public.notifiche_telefoni t on t.partner_id = x.id
     where cardinality(x.p) > 0
     order by t.partner_id;
  end if;
  /* 040: l'avviso del prossimo passo con l'ora, 30 minuti prima (finestra di 15 minuti come il pianificatore) */
  return query
  select t.id, t.partner_id, 'passo-' || p.id || '-' || p.prossima_data || '-' || to_char(p.prossima_ora, 'HH24:MI'),
         t.endpoint, t.p256dh, t.auth,
         'Growup · alle ' || to_char(p.prossima_ora, 'HH24:MI'),
         case when p.esito = 'cliente' then 'Hai un passo da fare con un tuo cliente. Tocca per aprire la sua scheda.'
              else 'Hai un passo da fare con una persona della tua Lista. Tocca per aprire la sua scheda.' end,
         './?persona=' || p.id
    from public.persone p
    join public.notifiche_telefoni t on t.partner_id = p.proprietario
   where p.prossima_data = oggi and p.prossima_ora is not null
     and (oggi + p.prossima_ora) >  locale + interval '25 minutes'
     and (oggi + p.prossima_ora) <= locale + interval '40 minutes'
     and not exists (select 1 from public.notifiche_inviate i where i.partner_id = p.proprietario
                      and i.chiave = 'passo-' || p.id || '-' || p.prossima_data || '-' || to_char(p.prossima_ora, 'HH24:MI'))
   order by t.partner_id;
  /* 041: gli avvisi degli eventi (inviti usati, persone messe al loro posto), al primo giro dopo l'evento */
  return query
  select t.id, t.partner_id, 'evento-' || e.chiave, t.endpoint, t.p256dh, t.auth, e.titolo, e.corpo, e.url
    from public.notifiche_eventi e
    join public.notifiche_telefoni t on t.partner_id = e.partner_id
   where e.creato_il > p_ora - interval '2 days'
     and not exists (select 1 from public.notifiche_inviate i where i.partner_id = e.partner_id
                      and i.chiave = 'evento-' || e.chiave)
   order by t.partner_id;
end;
$$;
revoke execute on function public.notifiche_da_inviare(timestamptz) from public, anon, authenticated;
grant execute on function public.notifiche_da_inviare(timestamptz) to service_role;


-- ============================================================
-- Growup Team — 042: copia di sicurezza senza dati intimi, e di chi è in attesa l'upline vede solo il nome (28 ottobre 2026).
-- Decisioni di Stefano dopo il controllo di sicurezza del 28 ottobre:
-- * dalla copia di sicurezza escono il «perché» dell'obiettivo, l'email e l'impronta delle chiavi d'accesso; gli ordini e
--   le correzioni del totale scritti a mano restano (servono a ripristinare tutto);
-- * di chi è «in attesa della mappa» l'upline riceve solo il nome (non più il codice Amway). L'anteprima dell'import lo
--   riconosce chiedendo al database quali persone in attesa sono nel report che si sta importando (`attesa_nel_report`):
--   il codice torna all'app solo se era già nel file di chi importa.

-- ---- La copia di sicurezza ----
create or replace function public.copia_dati()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  return jsonb_build_object(
    'app', 'Growup Team',
    'creata_il', now(),
    'tabelle', jsonb_build_object(
      -- senza l'impronta delle chiavi d'accesso e senza email
      'partners',           coalesce((select jsonb_agg(to_jsonb(t) - 'chiave_hash' - 'email' order by t.creato_il) from public.partners t), '[]'),
      'activities',         coalesce((select jsonb_agg(to_jsonb(t)) from public.activities t), '[]'),
      'goals',              coalesce((select jsonb_agg(to_jsonb(t)) from public.goals t), '[]'),
      'monthly_goals',      coalesce((select jsonb_agg(to_jsonb(t)) from public.monthly_goals t), '[]'),
      'monthly_totals',     coalesce((select jsonb_agg(to_jsonb(t)) from public.monthly_totals t), '[]'),
      'numeri_report',      coalesce((select jsonb_agg(to_jsonb(t)) from public.numeri_report t), '[]'),
      'numeri_mese',        coalesce((select jsonb_agg(to_jsonb(t)) from public.numeri_mese t), '[]'),
      -- il «perché» resta solo della persona
      'obiettivi',          coalesce((select jsonb_agg(to_jsonb(t) - 'perche') from public.obiettivi t), '[]'),
      'preferiti',          coalesce((select jsonb_agg(to_jsonb(t)) from public.preferiti t), '[]'),
      'esclusi_import',     coalesce((select jsonb_agg(to_jsonb(t)) from public.esclusi_import t), '[]'),
      'nascosti',           coalesce((select jsonb_agg(to_jsonb(t)) from public.nascosti t), '[]'),
      'inviti_admin',       coalesce((select jsonb_agg(to_jsonb(t)) from public.inviti_admin t), '[]'),
      'settings',           coalesce((select jsonb_agg(to_jsonb(t)) from public.settings t), '[]'),
      'stage_requirements', coalesce((select jsonb_agg(to_jsonb(t) order by t.ordine) from public.stage_requirements t), '[]'),
      'percent_levels',     coalesce((select jsonb_agg(to_jsonb(t)) from public.percent_levels t), '[]')
    )
  );
end;
$$;

-- ---- Chi è in attesa: per l'upline solo il nome ----
drop function if exists public.in_attesa();
create function public.in_attesa()
returns table (id uuid, nome text, sponsor_id uuid, sponsor_nome text, creato_il timestamptz, mio boolean)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.nome, p.sponsor_id, s.nome, p.creato_il, p.sponsor_id = public.my_partner_id()
    from public.partners p left join public.partners s on s.id = p.sponsor_id
   where p.stato <> 'gestito' and p.confermato_il is null and not p.is_admin
     and p.id <> public.my_partner_id() and public.is_in_downline(p.id)
   order by p.creato_il
$$;

-- per l'anteprima dell'import: quali persone in attesa del mio gruppo sono nel report che sto importando
create or replace function public.attesa_nel_report(p_codici text[])
returns table (id uuid, nome text, codice text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if cardinality(coalesce(p_codici, '{}')) > 5000 then
    raise exception 'import_non_valido';
  end if;
  return query
    select p.id, p.nome, p.codice_amway
      from public.partners p
     where p.codice_amway = any(p_codici)
       and p.stato <> 'gestito' and p.confermato_il is null and not p.is_admin
       and p.id <> io and public.is_in_downline(p.id);
end;
$$;

revoke execute on function public.in_attesa(), public.attesa_nel_report(text[]) from public, anon, authenticated;
grant execute on function public.in_attesa(), public.attesa_nel_report(text[]) to authenticated;

-- ============================================================
-- Growup Team — 042b: un limite alle richieste di attesa_nel_report (28 ottobre 2026).
-- Dopo la 042 la revisione di sicurezza automatica ha notato che, senza un limite, un'upline poteva mandare migliaia di
-- codici e scoprire il codice Amway di chi è in attesa (aggirando «solo il nome»). Ora al massimo 30 richieste e
-- 20.000 codici al giorno per partner (un import ne usa una per file), contate in attesa_richieste (solo per il server);
-- le richieste della stessa persona passano una alla volta. Si può rilanciare.

create table if not exists public.attesa_richieste (
  partner_id  uuid not null references public.partners(id) on delete cascade,
  il          timestamptz not null default now(),
  codici      int not null
);
create index if not exists attesa_richieste_partner on public.attesa_richieste (partner_id, il);
alter table public.attesa_richieste enable row level security;
revoke all on public.attesa_richieste from anon, authenticated;

create or replace function public.attesa_nel_report(p_codici text[])
returns table (id uuid, nome text, codice text)
language plpgsql
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if cardinality(coalesce(p_codici, '{}')) > 5000 then
    raise exception 'import_non_valido';
  end if;
  perform pg_advisory_xact_lock(hashtext('attesa_richieste:' || io::text));
  if (select count(*) >= 30 or coalesce(sum(r.codici), 0) + cardinality(coalesce(p_codici, '{}')) > 20000
        from public.attesa_richieste r where r.partner_id = io and r.il > now() - interval '1 day') then
    raise exception 'troppe_richieste';
  end if;
  insert into public.attesa_richieste (partner_id, codici) values (io, cardinality(coalesce(p_codici, '{}')));
  return query
    select p.id, p.nome, p.codice_amway
      from public.partners p
     where p.codice_amway = any(p_codici)
       and p.stato <> 'gestito' and p.confermato_il is null and not p.is_admin
       and p.id <> io and public.is_in_downline(p.id);
end;
$$;

revoke execute on function public.attesa_nel_report(text[]) from public, anon, authenticated;
grant execute on function public.attesa_nel_report(text[]) to authenticated;


-- ============================================================
-- Growup Team — 043: poteri da admin nel proprio gruppo, impostazioni solo con un profilo, notifica di prova limitata,
-- punto di partenza solo dalla sua funzione e ritocchi tecnici (28 ottobre 2026).
-- Decisioni di Stefano dopo il controllo di sicurezza del 28 ottobre (punti 4, 5, 6, 8 e 9):
-- * 4: nuovo link personale, blocco dell'app, togliere chi è in attesa e i codici tolti: l'admin li usa solo nel suo
--   gruppo (sé stesso e la sua downline), non più su tutta la struttura. La copia di sicurezza resta di tutto;
-- * 5: impostazioni, tappe e livelli percentuali si leggono solo con un profilo. La pagina d'ingresso, che non ha ancora un
--   profilo, riceve le qualifiche da invito_aperto, solo se l'invito è aperto;
-- * 6: il punto di partenza (qualifica, percentuale, mese, pagamenti) si cambia solo con modifica_partenza;
-- * 8: un telefono si iscrive alle notifiche solo con un servizio ufficiale (Google, Apple, Mozilla, Microsoft) e la notifica
--   di prova si manda al massimo una volta al minuto e 10 volte al giorno (notifiche_prova_ok, per la Edge Function);
-- * 9: search_path fisso in inizio_py, indici sulle chiavi esterne, regole di accesso con (select my_partner_id()) che si
--   calcola una volta per richiesta invece che per ogni riga. pg_net resta nello schema public: spostarlo vuol dire
--   toglierlo e rimetterlo, con il rischio di fermare le notifiche, per un avviso che non espone niente.
-- Si può rilanciare.

-- ---- 4: i poteri da admin nel proprio gruppo ----
create or replace function public.nuova_chiave_per(p_partner uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  chiave text := public.nuova_chiave_segreta();
begin
  -- dall'app: solo un admin e solo per sé o per il suo gruppo (dall'SQL Editor, senza utente, per chiunque)
  if auth.uid() is not null and (not public.sono_admin()
     or not (p_partner = public.my_partner_id() or public.is_in_downline(p_partner))) then
    raise exception 'non_autorizzato';
  end if;
  if exists (select 1 from public.partners where id = p_partner and stato = 'gestito' and not is_admin) then
    raise exception 'mai_entrato';
  end if;
  update public.partners set chiave_hash = public.impronta(chiave) where id = p_partner;
  if not found then
    raise exception 'partner_inesistente';
  end if;
  delete from public.accessi where partner_id = p_partner;
  return chiave;
end;
$$;

create or replace function public.blocca_app(p_partner uuid, p_blocca boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  t  public.partners;
begin
  if io is null or not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  select * into t from public.partners where id = p_partner;
  if not found or t.stato = 'gestito' or t.id = io or t.is_admin or not public.is_in_downline(t.id) then
    raise exception 'non_autorizzato';
  end if;
  update public.partners
     set bloccato_il = case when p_blocca then coalesce(bloccato_il, now()) end,
         bloccato_da = case when p_blocca then io end
   where id = t.id;
end;
$$;

create or replace function public.togli_dalla_struttura(p_partner uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  io  uuid := public.my_partner_id();
  t   public.partners;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into t from public.partners where id = p_partner;
  if not found or t.stato = 'gestito' or t.id = io or t.is_admin then
    raise exception 'non_autorizzato';
  end if;
  -- lo sponsor diretto, o un admin che gli sta sopra
  if not (t.sponsor_id = io or (public.sono_admin() and public.is_in_downline(t.id))) then
    raise exception 'non_autorizzato';
  end if;
  if t.confermato_il is not null then
    raise exception 'gia_confermato';
  end if;
  -- chi aveva invitato passa al suo sponsor; le persone senza app restano nella struttura (sono della mappa)
  update public.partners set sponsor_id = t.sponsor_id where sponsor_id = t.id;
  update public.partners set gestore_id = null where gestore_id = t.id;
  update public.partners set creato_da = null where creato_da = t.id;
  update public.partners set bloccato_da = null where bloccato_da = t.id;
  if t.codice_amway is not null then
    insert into public.codici_tolti (codice_amway, nome, tolto_da) values (t.codice_amway, t.nome, io)
    on conflict (codice_amway) do update set nome = excluded.nome, tolto_il = now(), tolto_da = excluded.tolto_da;
  end if;
  insert into public.accessi_tolti (user_id) select user_id from public.accessi where partner_id = t.id
  on conflict (user_id) do update set tolto_il = now();
  delete from public.partners where id = t.id;
end;
$$;

-- i codici tolti: l'admin vede e sblocca quelli tolti da sé o da qualcuno del suo gruppo
create or replace function public.codici_tolti_elenco()
returns table (codice_amway text, nome text, tolto_il timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  return query select c.codice_amway, c.nome, c.tolto_il from public.codici_tolti c
   where c.tolto_da is null or c.tolto_da = io or public.is_in_downline(c.tolto_da)
   order by c.tolto_il desc;
end;
$$;

create or replace function public.sblocca_codice(p_codice text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  delete from public.codici_tolti c
   where c.codice_amway = p_codice and (c.tolto_da is null or c.tolto_da = io or public.is_in_downline(c.tolto_da));
end;
$$;

-- ---- 5: impostazioni, tappe e livelli solo con un profilo ----
alter policy settings_leggo on public.settings using ((select public.my_partner_id()) is not null);
alter policy stage_leggo on public.stage_requirements using ((select public.my_partner_id()) is not null);
alter policy livelli_leggo on public.percent_levels using ((select public.my_partner_id()) is not null);

-- la pagina d'ingresso riceve le qualifiche con l'invito, solo se è aperto
create or replace function public.invito_aperto(p_codice text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  i public.inviti;
begin
  if coalesce(p_codice, '') !~* '^[0-9a-f]{32}$' then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  select * into i from public.inviti where codice_hash = public.impronta(p_codice);
  if not found or not exists (select 1 from public.partners s where s.id = i.creato_da and s.bloccato_il is null) then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  if i.usato_il is not null then return jsonb_build_object('stato', 'usato'); end if;
  if i.annullato_il is not null then return jsonb_build_object('stato', 'annullato'); end if;
  if i.scade_il <= now() then return jsonb_build_object('stato', 'scaduto'); end if;
  return jsonb_build_object('stato', 'ok', 'nome', i.nome,
                            'da', (select btrim(s.nome) from public.partners s where s.id = i.creato_da),
                            'qualifiche', coalesce((select jsonb_agg(to_jsonb(q) order by q.ordine) from public.stage_requirements q), '[]'));
end;
$$;

-- ---- 6: il punto di partenza solo da modifica_partenza (che controlla i valori) ----
revoke update (qualifica_iniziale, percentuale_iniziale, qualifica_iniziale_mese, pagamenti_iniziali)
  on public.partners from authenticated;

-- ---- 8: notifiche solo dai servizi ufficiali; la prova con un limite ----
alter table public.notifiche_telefoni drop constraint if exists notifiche_telefoni_servizio_check;
alter table public.notifiche_telefoni add constraint notifiche_telefoni_servizio_check check (endpoint ~ ('^https://(fcm\.googleapis\.com'
  || '|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'));

-- per la Edge Function: si può mandare una prova adesso? (al massimo una al minuto e 10 al giorno); se sì la segna
create or replace function public.notifiche_prova_ok(p_partner uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext('notifiche_prova:' || p_partner::text));
  if exists (select 1 from public.notifiche_inviate where partner_id = p_partner and chiave like 'prova-%'
               and inviata_il > now() - interval '1 minute')
     or (select count(*) from public.notifiche_inviate where partner_id = p_partner and chiave like 'prova-%'
           and inviata_il > now() - interval '1 day') >= 10 then
    return false;
  end if;
  insert into public.notifiche_inviate (partner_id, chiave) values (p_partner, 'prova-' || gen_random_uuid());
  return true;
end;
$$;
revoke execute on function public.notifiche_prova_ok(uuid) from public, anon, authenticated;
grant execute on function public.notifiche_prova_ok(uuid) to service_role;

-- ---- 9: ritocchi tecnici ----
alter function public.inizio_py(date) set search_path = public;

create index if not exists activities_inserito_da_idx on public.activities (inserito_da);
create index if not exists codici_tolti_tolto_da_idx on public.codici_tolti (tolto_da);
create index if not exists inviti_admin_creato_da_idx on public.inviti_admin (creato_da);
create index if not exists inviti_admin_sponsor_id_idx on public.inviti_admin (sponsor_id);
create index if not exists inviti_admin_usato_da_idx on public.inviti_admin (usato_da);
create index if not exists inviti_target_persona_id_idx on public.inviti_target (persona_id);
create index if not exists monthly_totals_partner_id_idx on public.monthly_totals (partner_id);
create index if not exists monthly_totals_qualifica_idx on public.monthly_totals (qualifica);
create index if not exists nascosti_nascosto_id_idx on public.nascosti (nascosto_id);
create index if not exists notifiche_telefoni_partner_id_idx on public.notifiche_telefoni (partner_id);
create index if not exists numeri_mese_importato_da_idx on public.numeri_mese (importato_da);
create index if not exists numeri_report_partner_id_idx on public.numeri_report (partner_id);
create index if not exists ordini_personali_attivita_id_idx on public.ordini_personali (attivita_id);
create index if not exists partners_bloccato_da_idx on public.partners (bloccato_da);
create index if not exists partners_creato_da_idx on public.partners (creato_da);
create index if not exists partners_invitato_da_idx on public.partners (invitato_da);
create index if not exists partners_partenza_confermata_da_idx on public.partners (partenza_confermata_da);
create index if not exists partners_prossima_qualifica_idx on public.partners (prossima_qualifica);
create index if not exists partners_qualifica_iniziale_idx on public.partners (qualifica_iniziale);
create index if not exists passi_attivita_id_idx on public.passi (attivita_id);
create index if not exists passi_proprietario_idx on public.passi (proprietario);
create index if not exists persone_invito_target_id_idx on public.persone (invito_target_id);
create index if not exists preferiti_preferito_id_idx on public.preferiti (preferito_id);
create index if not exists righe_ordine_personale_proprietario_idx on public.righe_ordine_personale (proprietario);
create index if not exists righe_ordine_proprietario_idx on public.righe_ordine (proprietario);

-- le regole di accesso: (select my_partner_id()) e (select sono_admin()) si calcolano una volta per richiesta
alter policy activities_cancello_mie on public.activities
  using (((partner_id = (select public.my_partner_id())) OR posso_gestire(partner_id)));
alter policy activities_inserisco_mie on public.activities
  with check (((partner_id = (select public.my_partner_id())) OR posso_gestire(partner_id)));
alter policy activities_leggo on public.activities
  using ((vedo(partner_id) AND ((tipo <> ALL (ARRAY['ordine'::text, 'rettifica'::text])) OR (partner_id = (select public.my_partner_id())) OR (EXISTS ( SELECT 1 FROM partners p WHERE ((p.id = activities.partner_id) AND (p.stato = 'gestito'::text)))))));
alter policy activities_modifico_mie on public.activities
  using (((partner_id = (select public.my_partner_id())) OR posso_gestire(partner_id)))
  with check (((partner_id = (select public.my_partner_id())) OR posso_gestire(partner_id)));
alter policy durate_mie on public.durate
  using ((proprietario = (select public.my_partner_id())))
  with check ((proprietario = (select public.my_partner_id())));
alter policy esclusi_leggi on public.esclusi_import
  using ((partner_id = (select public.my_partner_id())));
alter policy esclusi_togli on public.esclusi_import
  using ((partner_id = (select public.my_partner_id())));
alter policy goals_cancello_miei on public.goals
  using (((partner_id = (select public.my_partner_id())) OR posso_gestire(partner_id)));
alter policy goals_inserisco_miei on public.goals
  with check (((partner_id = (select public.my_partner_id())) OR posso_gestire(partner_id)));
alter policy goals_modifico_miei on public.goals
  using (((partner_id = (select public.my_partner_id())) OR posso_gestire(partner_id)))
  with check (((partner_id = (select public.my_partner_id())) OR posso_gestire(partner_id)));
alter policy guida_fatti_miei on public.guida_fatti
  using ((partner_id = (select public.my_partner_id())))
  with check (((partner_id = (select public.my_partner_id())) AND (giorno <= ((now() AT TIME ZONE 'Europe/Rome'::text))::date)));
alter policy guida_obiettivi_miei on public.guida_obiettivi
  using ((partner_id = (select public.my_partner_id())))
  with check ((partner_id = (select public.my_partner_id())));
alter policy inviti_miei on public.inviti
  using ((creato_da = (select public.my_partner_id())));
alter policy inviti_target_miei on public.inviti_target
  using ((proprietario = (select public.my_partner_id())))
  with check ((proprietario = (select public.my_partner_id())));
alter policy listino_admin_cambia on public.listino
  using ((select public.sono_admin()))
  with check ((select public.sono_admin()));
alter policy listino_admin_nuovo on public.listino
  with check ((select public.sono_admin()));
alter policy listino_leggo on public.listino
  using (((select public.my_partner_id()) IS NOT NULL));
alter policy mgoals_cancello_miei on public.monthly_goals
  using (((partner_id = (select public.my_partner_id())) OR posso_gestire(partner_id)));
alter policy mgoals_inserisco_miei on public.monthly_goals
  with check (((partner_id = (select public.my_partner_id())) OR posso_gestire(partner_id)));
alter policy mgoals_modifico_miei on public.monthly_goals
  using (((partner_id = (select public.my_partner_id())) OR posso_gestire(partner_id)))
  with check (((partner_id = (select public.my_partner_id())) OR posso_gestire(partner_id)));
alter policy totali_leggo on public.monthly_totals
  using ((visto_da = (select public.my_partner_id())));
alter policy nascosti_aggiungi on public.nascosti
  with check (((partner_id = (select public.my_partner_id())) AND (nascosto_id <> partner_id) AND vedo(nascosto_id)));
alter policy nascosti_leggi on public.nascosti
  using ((partner_id = (select public.my_partner_id())));
alter policy nascosti_togli on public.nascosti
  using ((partner_id = (select public.my_partner_id())));
alter policy notifiche_previste_mie on public.notifiche_previste
  using ((partner_id = (select public.my_partner_id())))
  with check (((partner_id = (select public.my_partner_id())) AND ((giorno >= (((now() AT TIME ZONE 'Europe/Rome'::text))::date - 1)) AND (giorno <= (((now() AT TIME ZONE 'Europe/Rome'::text))::date + 31)))));
alter policy notifiche_telefoni_miei on public.notifiche_telefoni
  using ((partner_id = (select public.my_partner_id())))
  with check ((partner_id = (select public.my_partner_id())));
alter policy numeri_cl21_miei on public.numeri_cl21
  using ((partner_id = (select public.my_partner_id())))
  with check ((partner_id = (select public.my_partner_id())));
alter policy numeri_report_leggo on public.numeri_report
  using ((visto_da = (select public.my_partner_id())));
alter policy obiettivi_aggiorna on public.obiettivi
  using ((partner_id = (select public.my_partner_id())))
  with check ((partner_id = (select public.my_partner_id())));
alter policy obiettivi_leggi on public.obiettivi
  using ((partner_id = (select public.my_partner_id())));
alter policy obiettivi_scrivi on public.obiettivi
  with check ((partner_id = (select public.my_partner_id())));
alter policy ordini_miei on public.ordini
  using ((proprietario = (select public.my_partner_id())))
  with check ((proprietario = (select public.my_partner_id())));
alter policy ordini_personali_creo on public.ordini_personali
  with check (((proprietario = (select public.my_partner_id())) AND (stato = 'bozza'::text)));
alter policy ordini_personali_leggo on public.ordini_personali
  using ((proprietario = (select public.my_partner_id())));
alter policy ordini_personali_tolgo on public.ordini_personali
  using ((proprietario = (select public.my_partner_id())));
alter policy partners_modifico_me on public.partners
  using ((id = (select public.my_partner_id())))
  with check ((id = (select public.my_partner_id())));
alter policy passi_miei on public.passi
  using ((proprietario = (select public.my_partner_id())))
  with check ((proprietario = (select public.my_partner_id())));
alter policy livelli_admin_del on public.percent_levels
  using ((select public.sono_admin()));
alter policy livelli_admin_ins on public.percent_levels
  with check ((select public.sono_admin()));
alter policy livelli_admin_upd on public.percent_levels
  using ((select public.sono_admin()))
  with check ((select public.sono_admin()));
alter policy persone_mie on public.persone
  using ((proprietario = (select public.my_partner_id())))
  with check ((proprietario = (select public.my_partner_id())));
alter policy preferiti_aggiungi on public.preferiti
  with check (((partner_id = (select public.my_partner_id())) AND (preferito_id <> partner_id) AND vedo(preferito_id)));
alter policy preferiti_leggi on public.preferiti
  using ((partner_id = (select public.my_partner_id())));
alter policy preferiti_togli on public.preferiti
  using ((partner_id = (select public.my_partner_id())));
alter policy righe_ordine_mie on public.righe_ordine
  using ((proprietario = (select public.my_partner_id())))
  with check ((proprietario = (select public.my_partner_id())));
alter policy righe_personali_cambio on public.righe_ordine_personale
  using (((proprietario = (select public.my_partner_id())) AND (EXISTS ( SELECT 1 FROM ordini_personali o WHERE ((o.id = righe_ordine_personale.ordine_id) AND (o.proprietario = (select public.my_partner_id())) AND (o.stato = 'bozza'::text))))))
  with check ((proprietario = (select public.my_partner_id())));
alter policy righe_personali_creo on public.righe_ordine_personale
  with check (((proprietario = (select public.my_partner_id())) AND (EXISTS ( SELECT 1 FROM ordini_personali o WHERE ((o.id = righe_ordine_personale.ordine_id) AND (o.proprietario = (select public.my_partner_id())) AND (o.stato = 'bozza'::text))))));
alter policy righe_personali_leggo on public.righe_ordine_personale
  using ((proprietario = (select public.my_partner_id())));
alter policy righe_personali_tolgo on public.righe_ordine_personale
  using ((proprietario = (select public.my_partner_id())));
alter policy seguimi_mio on public.seguimi
  using ((partner_id = (select public.my_partner_id())))
  with check ((partner_id = (select public.my_partner_id())));
alter policy seguimi_giorni_miei on public.seguimi_giorni
  using ((partner_id = (select public.my_partner_id())))
  with check (((partner_id = (select public.my_partner_id())) AND (giorno <= ((now() AT TIME ZONE 'Europe/Rome'::text))::date)));
alter policy settings_admin_del on public.settings
  using ((select public.sono_admin()));
alter policy settings_admin_ins on public.settings
  with check ((select public.sono_admin()));
alter policy settings_admin_upd on public.settings
  using ((select public.sono_admin()))
  with check ((select public.sono_admin()));
alter policy stage_admin_del on public.stage_requirements
  using ((select public.sono_admin()));
alter policy stage_admin_ins on public.stage_requirements
  with check ((select public.sono_admin()));
alter policy stage_admin_upd on public.stage_requirements
  using ((select public.sono_admin()))
  with check ((select public.sono_admin()));

revoke execute on function public.nuova_chiave_per(uuid), public.blocca_app(uuid, boolean), public.togli_dalla_struttura(uuid),
  public.codici_tolti_elenco(), public.sblocca_codice(text), public.invito_aperto(text) from public, anon;
grant execute on function public.nuova_chiave_per(uuid), public.blocca_app(uuid, boolean), public.togli_dalla_struttura(uuid),
  public.codici_tolti_elenco(), public.sblocca_codice(text) to authenticated;
grant execute on function public.invito_aperto(text) to anon, authenticated;



-- Growup Team — 010: Fase 2, blocco 3 — soglie delle etichette del gruppo
-- Si tarano dal Table editor (tabella settings), senza toccare il codice.
--   giorni_da_chiamare   oltre questi giorni senza aggiornamenti: "Non aggiorna"
--   quota_contatti       sotto questa quota dell'obiettivo contatti (4 settimane): "Contatti sotto soglia"
--   piani_per_contatti   sotto questo rapporto piani/contatti: "Piani sotto soglia" (0,2 = 1 piano ogni 5 contatti)
--   piani_min_followup   da quanti piani in 4 settimane si guarda il follow-up
--   quota_vp_followup    sotto questa quota dell'obiettivo VP del mese: "VP sotto soglia"
--   ordini_per_piani     sotto questo rapporto ordini/piani l'imbuto segnala gli ordini sotto soglia
-- ============================================================

insert into public.settings (chiave, valore, nota) values
  ('soglie_etichette',
   '{"giorni_da_chiamare": 7, "quota_contatti": 0.5, "piani_per_contatti": 0.2, "piani_min_followup": 2, "quota_vp_followup": 0.5, "ordini_per_piani": 0.3}',
   'Etichette del gruppo (Non aggiorna, Contatti / Piani / VP sotto soglia, In crescita) e passaggi sotto soglia dell''imbuto')
on conflict (chiave) do nothing;

-- ============================================================
-- Growup Team — 044: i riferimenti della tabella «Verifica la tua attività - Stabilità» di Cum Laude 21 (28 ottobre 2026).
-- Sono i numeri che servono per SOSTENERE nel tempo la percentuale raggiunta con il fatturato (non per raggiungerla).
-- Stanno nelle impostazioni: se Cum Laude 21 li cambia si aggiornano dal Table editor (tabella settings, chiave
-- stabilita_cl21), senza toccare il codice. «livelli» sono le colonne; ogni riga ha una soglia per colonna.
-- Le chiavi delle righe dicono all'app da dove prende il numero: nuovi_gruppo e oltre_200 dalle mappe importate,
-- app_cl21, training_day e convention li scrive il partner.
-- ============================================================

insert into public.settings (chiave, valore, nota) values
  ('stabilita_cl21',
   '{"livelli": [3, 6, 9, 12, 15, 18, 21],
     "righe": [
       {"k": "nuovi_gruppo", "nome": "Nuovi iscritti nel gruppo del mese", "soglie": [1, 3, 5, 8, 10, 15, 20]},
       {"k": "oltre_200",    "nome": "Codici che fatturano più di 200 VP", "soglie": [1, 3, 5, 10, 17, 30, 42]},
       {"k": "app_cl21",     "nome": "Codici iscritti all''app CumLaude21", "soglie": [1, 2, 3, 7, 12, 21, 30]},
       {"k": "training_day", "nome": "Codici al Training Day",             "soglie": [1, 3, 5, 10, 17, 30, 42]},
       {"k": "convention",   "nome": "Codici alla Convention",             "soglie": [1, 2, 3, 7, 12, 21, 30]}]}',
   'Tabella «Verifica la tua attività - Stabilità» di Cum Laude 21: per ogni livello (colonne) i numeri che sostengono la qualifica')
on conflict (chiave) do update set valore = excluded.valore, nota = excluded.nota;

-- i conteggi della Stabilità: «con_mappa» dice se per quel mese c'è almeno una mappa importata nella mia rete
-- (senza mappa i codici oltre 200 VP non si contano: l'app scrive «disponibile dopo l'import della mappa»).
-- I codici oltre 200 VP: il mio più quelli della mia rete, ciascuno con più di 200 VP nel mese, solo dalle mappe.
create or replace function public.guida_conteggi(p_mese date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  m  date := date_trunc('month', p_mese)::date;
  f  timestamptz;
  t  timestamptz;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  f := m::timestamp at time zone 'Europe/Rome';
  t := (m + interval '1 month')::timestamp at time zone 'Europe/Rome';
  return jsonb_build_object(
    'personali', (select count(*) from public.partners p where p.invitato_da = io and p.invitato_il >= f and p.invitato_il < t),
    'nuovi_gruppo', (select count(*) from public.partners p where p.in_mappa_dal >= f and p.in_mappa_dal < t
                       and p.id <> io and public.vedo(p.id)),
    'oltre_200', (select count(*) from public.numeri_mese n where n.mese = m and n.vpp > 200 and public.vedo(n.partner_id)),
    'con_mappa', exists (select 1 from public.numeri_mese n where n.mese = m and public.vedo(n.partner_id))
  );
end;
$$;

revoke execute on function public.guida_conteggi(date) from public, anon, authenticated;
grant execute on function public.guida_conteggi(date) to authenticated;

-- ============================================================
-- Growup Team — 044b: la data di ingresso dalla mappa Amway (29 ottobre 2026).
-- Decisione di Stefano: dalla mappa si salva anche la «Data di ingresso» (serve per i nuovi iscritti del mese, il Path to
-- Bronze e i 30 giorni del primo ordine). La mappa fa fede: sostituisce la data di iscrizione scritta all'ingresso.
-- Telefono, email, indirizzo e data di rinnovo non si salvano mai (l'app non li legge).
-- L'app manda la data come «ingresso» (AAAA-MM-GG); una data non valida o fuori dal 2000-oggi si ignora.
-- ============================================================

create or replace function public.data_ingresso(r jsonb)
returns date
language plpgsql
stable
set search_path = public
as $$
declare
  d date;
begin
  if coalesce(r->>'ingresso', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    return null;
  end if;
  begin
    d := (r->>'ingresso')::date;
  exception when others then
    return null;
  end;
  if d < date '2000-01-01' or d > (now() at time zone 'Europe/Rome')::date then
    return null;
  end if;
  return d;
end;
$$;
revoke execute on function public.data_ingresso(jsonb) from public, anon, authenticated;

create or replace function public.importa_mappa(p_mese date, p_dati_al timestamptz, p_io jsonb, p_persone jsonb,
                                                p_nascondi text[], p_fuori uuid[])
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
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into me from public.partners where id = io;
  -- chi non è ancora nella mappa non può cambiare la struttura degli altri
  if me.confermato_il is null and not me.is_admin then
    raise exception 'in_attesa';
  end if;
  if jsonb_typeof(p_persone) is distinct from 'array' or jsonb_array_length(p_persone) > 5000 then
    raise exception 'import_non_valido';
  end if;
  cod := nullif(regexp_replace(coalesce(p_io->>'codice', ''), '[^0-9]', '', 'g'), '');
  if me.codice_amway is null and cod is not null then
    begin
      update public.partners set codice_amway = cod where id = io;
    exception when unique_violation then
      raise exception 'codice_amway_usato';
    end;
    me.codice_amway := cod;
  elsif cod is distinct from me.codice_amway then
    raise exception 'import_di_altri';
  end if;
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

  for r in select * from jsonb_array_elements(p_persone) loop
    cod := nullif(regexp_replace(coalesce(r->>'codice', ''), '[^0-9]', '', 'g'), '');
    if cod is null or cod !~ '^[0-9]{4,12}$' or cod = me.codice_amway then
      raise exception 'import_non_valido';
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
        continue;   -- è in un altro gruppo dell'app: non si sposta da qui
      end if;
      if length(btrim(coalesce(r->>'nome', ''))) = 0 then
        raise exception 'import_non_valido';
      end if;
      insert into public.partners (nome, sponsor_id, stato, gestore_id, codice_amway, consenso_confermato_il, creato_da, posizione_al,
                                   data_iscrizione)
      values (left(btrim(r->>'nome'), 80), sp, 'gestito', io, cod, now(), io, al, public.data_ingresso(r))
      returning * into x;
      aggiunte := aggiunte + 1;
      if cod = any(coalesce(p_nascondi, '{}'))
         or exists (select 1 from public.esclusi_import e where e.partner_id = io and e.codice = cod) then
        insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      end if;
    elsif x.posizione_al is null or x.posizione_al <= al then
      -- la posizione: solo con un report più recente, mai in un giro
      if x.sponsor_id is distinct from sp and sp <> x.id and not exists (
           with recursive giu(id) as (
             select x.id union all select p.id from public.partners p join giu on p.sponsor_id = giu.id)
           select 1 from giu where giu.id = sp) then
        update public.partners set sponsor_id = sp where id = x.id;
        spostate := spostate + 1;
      end if;
      update public.partners set posizione_al = al, fuori_report_dal = null,
             data_iscrizione = coalesce(public.data_ingresso(r), data_iscrizione),
             gestore_id = case when stato = 'gestito' then io else gestore_id end
       where id = x.id;
    end if;
    delete from public.esclusi_import where partner_id = io and codice = cod;
    if public.salva_numero(io, x.id, m, r, al) then numeri := numeri + 1; else vecchi := vecchi + 1; end if;
  end loop;

  -- non più nel report (solo se questo report è il più aggiornato per loro): nessuno si cancella
  for x in select * from public.partners where id = any(coalesce(p_fuori, '{}')) loop
    if not (x.stato = 'gestito' and public.vedo(x.id)) then
      raise exception 'non_autorizzato';
    end if;
    if x.fuori_report_dal is null and (x.posizione_al is null or x.posizione_al <= al) then
      update public.partners set fuori_report_dal = m, posizione_al = al where id = x.id;
      insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      fuori := fuori + 1;
    end if;
  end loop;

  return jsonb_build_object('aggiunte', aggiunte, 'spostate', spostate, 'fuori', fuori, 'aggiornati', numeri, 'piu_vecchi', vecchi);
end;
$$;

-- ============================================================
-- Growup Team — 045: dalla mappa Amway solo le righe con Paese = Italia (29 ottobre 2026).
-- Decisione di Stefano: le righe di altri Paesi si scartano del tutto (l'app le toglie dal file prima di mandare
-- qualcosa al database) e un codice italiano non sta mai sotto un codice estero (l'app ferma l'import).
-- Un codice estero già importato prima di questa regola si cancella al primo import con tutti i suoi dati:
-- l'app manda solo i codici delle righe estere (p_esteri), nient'altro. Si cancellano solo persone senza app
-- (stato 'gestito') nella downline di chi importa, e solo se importa un admin: i codici arrivano dal telefono e non
-- si possono verificare, quindi per gli altri partner restano solo nascosti e segnati «non più nel report».
-- La funzione cambia firma (un parametro in più, facoltativo): la vecchia si toglie.
-- ============================================================

drop function if exists public.importa_mappa(date, timestamptz, jsonb, jsonb, text[], uuid[]);

-- p_esteri: i codici delle righe di altri Paesi del file (solo i codici)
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
  esteri    int := 0;
  esteri_nascosti int := 0;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into me from public.partners where id = io;
  -- chi non è ancora nella mappa non può cambiare la struttura degli altri
  if me.confermato_il is null and not me.is_admin then
    raise exception 'in_attesa';
  end if;
  if jsonb_typeof(p_persone) is distinct from 'array' or jsonb_array_length(p_persone) > 5000 then
    raise exception 'import_non_valido';
  end if;
  cod := nullif(regexp_replace(coalesce(p_io->>'codice', ''), '[^0-9]', '', 'g'), '');
  if me.codice_amway is null and cod is not null then
    begin
      update public.partners set codice_amway = cod where id = io;
    exception when unique_violation then
      raise exception 'codice_amway_usato';
    end;
    me.codice_amway := cod;
  elsif cod is distinct from me.codice_amway then
    raise exception 'import_di_altri';
  end if;
  -- 045: le righe di altri Paesi non arrivano; arrivano solo i loro codici, per cancellare chi era già stato importato
  if coalesce(array_length(p_esteri, 1), 0) > 5000
     or exists (select 1 from jsonb_array_elements(p_persone) j where j->>'codice' = any(coalesce(p_esteri, '{}')))
     or me.codice_amway = any(coalesce(p_esteri, '{}')) then
    raise exception 'import_non_valido';
  end if;
  -- un codice estero già nella mia struttura (persona senza app): se importa un admin si cancella con tutti i suoi
  -- dati (chi stava sotto, non dovrebbe succedere, passa al suo sponsor e la mappa lo rimette al suo posto qui sotto).
  -- Se importa un altro partner non si cancella niente: il codice arriva dal telefono e non si può verificare, quindi
  -- resta segnato «non più nel report» e nascosto finché non importa un admin.
  for x in select g.* from public.partners g
            where g.stato = 'gestito' and g.codice_amway = any(coalesce(p_esteri, '{}')) and g.id <> io
              and public.is_in_downline(g.id) loop
    if me.is_admin then
      update public.partners set sponsor_id = x.sponsor_id where sponsor_id = x.id;
      update public.partners set gestore_id = null where gestore_id = x.id;
      update public.partners set creato_da = null where creato_da = x.id;
      delete from public.partners where id = x.id;
      esteri := esteri + 1;
    else
      update public.partners set fuori_report_dal = coalesce(fuori_report_dal, m) where id = x.id;
      insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      esteri_nascosti := esteri_nascosti + 1;
    end if;
  end loop;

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

  for r in select * from jsonb_array_elements(p_persone) loop
    cod := nullif(regexp_replace(coalesce(r->>'codice', ''), '[^0-9]', '', 'g'), '');
    if cod is null or cod !~ '^[0-9]{4,12}$' or cod = me.codice_amway then
      raise exception 'import_non_valido';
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
        continue;   -- è in un altro gruppo dell'app: non si sposta da qui
      end if;
      if length(btrim(coalesce(r->>'nome', ''))) = 0 then
        raise exception 'import_non_valido';
      end if;
      insert into public.partners (nome, sponsor_id, stato, gestore_id, codice_amway, consenso_confermato_il, creato_da, posizione_al,
                                   data_iscrizione)
      values (left(btrim(r->>'nome'), 80), sp, 'gestito', io, cod, now(), io, al, public.data_ingresso(r))
      returning * into x;
      aggiunte := aggiunte + 1;
      if cod = any(coalesce(p_nascondi, '{}'))
         or exists (select 1 from public.esclusi_import e where e.partner_id = io and e.codice = cod) then
        insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      end if;
    elsif x.posizione_al is null or x.posizione_al <= al then
      -- la posizione: solo con un report più recente, mai in un giro
      if x.sponsor_id is distinct from sp and sp <> x.id and not exists (
           with recursive giu(id) as (
             select x.id union all select p.id from public.partners p join giu on p.sponsor_id = giu.id)
           select 1 from giu where giu.id = sp) then
        update public.partners set sponsor_id = sp where id = x.id;
        spostate := spostate + 1;
      end if;
      update public.partners set posizione_al = al, fuori_report_dal = null,
             data_iscrizione = coalesce(public.data_ingresso(r), data_iscrizione),
             gestore_id = case when stato = 'gestito' then io else gestore_id end
       where id = x.id;
    end if;
    delete from public.esclusi_import where partner_id = io and codice = cod;
    if public.salva_numero(io, x.id, m, r, al) then numeri := numeri + 1; else vecchi := vecchi + 1; end if;
  end loop;

  -- non più nel report (solo se questo report è il più aggiornato per loro): nessuno si cancella
  for x in select * from public.partners where id = any(coalesce(p_fuori, '{}')) loop
    if not (x.stato = 'gestito' and public.vedo(x.id)) then
      raise exception 'non_autorizzato';
    end if;
    if x.fuori_report_dal is null and (x.posizione_al is null or x.posizione_al <= al) then
      update public.partners set fuori_report_dal = m, posizione_al = al where id = x.id;
      insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      fuori := fuori + 1;
    end if;
  end loop;

  return jsonb_build_object('aggiunte', aggiunte, 'spostate', spostate, 'fuori', fuori, 'aggiornati', numeri, 'piu_vecchi', vecchi,
                            'esteri', esteri, 'esteri_nascosti', esteri_nascosti);
end;
$$;

revoke execute on function public.importa_mappa(date, timestamptz, jsonb, jsonb, text[], uuid[], text[]) from public, anon, authenticated;
grant execute on function public.importa_mappa(date, timestamptz, jsonb, jsonb, text[], uuid[], text[]) to authenticated;

-- ============================================================
-- Growup Team — 046: ogni mappa sostituisce la precedente, decide il «Mese di competenza» (29 ottobre 2026).
-- Decisioni di Stefano:
-- * Rifà la struttura solo la mappa con il mese di competenza più recente mai importato (il mese si legge dal file,
--   non dalla data dell'import né dalla data del file). Per ogni persona `mappa_mese` dice il mese della mappa che
--   ha deciso la sua posizione: una mappa dello stesso mese o più recente la sostituisce sempre.
-- * Una mappa di un mese precedente non tocca la struttura ma salva comunque i numeri di quel mese
--   (salva_mese_passato): VP personali e di gruppo, percentuale, linee.
-- * I numeri di un mese si sostituiscono sempre con quelli dell'ultimo file importato di quel mese.
-- * Un italiano che esce dalla mappa resta nascosto («non più nel report») e se ricompare riprende i suoi dati;
--   se non ricompare entro 12 mesi si cancella (solo persone senza app, nella downline di chi importa, e solo con
--   l'import di un admin, come per i codici esteri).
-- * I dati scritti nell'app da chi la usa (lista nomi, obiettivi, inviti, «perché») non si toccano.
-- ============================================================

alter table public.partners add column if not exists mappa_mese date;
grant select (mappa_mese) on public.partners to authenticated;

-- il mese della mappa che ha messo ognuno al suo posto: per chi c'è già, l'ultimo mese dei suoi numeri ufficiali
update public.partners p set mappa_mese = x.mese
  from (select partner_id, max(mese) mese from public.numeri_mese group by partner_id) x
 where x.partner_id = p.id and p.mappa_mese is null and (p.posizione_al is not null or p.primo_import_il is not null);

/* i numeri di una persona per un mese: vale sempre l'ultimo file importato di quel mese */
create or replace function public.salva_numero(p_chi uuid, p_partner uuid, p_mese date, r jsonb, p_dati_al timestamptz)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  m date := date_trunc('month', p_mese)::date;
begin
  update public.partners set confermato_il = now()
   where id = p_partner and stato <> 'gestito' and confermato_il is null;
  if not (r ? 'vpg') then
    return false;
  end if;
  insert into public.numeri_mese (partner_id, mese, vpp, vpg, percentuale, linee, linee_nascoste, dati_al, importato_da)
  values (p_partner, m, coalesce((r->>'vpp')::numeric, 0), coalesce((r->>'vpg')::numeric, 0), nullif(r->>'percentuale', '')::int,
          case when jsonb_typeof(r->'linee') = 'array' then r->'linee' else '[]' end,
          coalesce((r->>'nascoste')::boolean, false), p_dati_al, p_chi)
  on conflict (partner_id, mese) do update
    set vpp = excluded.vpp, vpg = excluded.vpg, percentuale = excluded.percentuale, linee = excluded.linee,
        linee_nascoste = excluded.linee_nascoste, dati_al = excluded.dati_al, importato_da = excluded.importato_da,
        aggiornato_il = now();
  return true;
end;
$$;
revoke execute on function public.salva_numero(uuid, uuid, date, jsonb, timestamptz) from public, anon, authenticated;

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
  esteri    int := 0;
  esteri_nascosti int := 0;
  vecchie   int := 0;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into me from public.partners where id = io;
  -- chi non è ancora nella mappa non può cambiare la struttura degli altri
  if me.confermato_il is null and not me.is_admin then
    raise exception 'in_attesa';
  end if;
  if jsonb_typeof(p_persone) is distinct from 'array' or jsonb_array_length(p_persone) > 5000 then
    raise exception 'import_non_valido';
  end if;
  cod := nullif(regexp_replace(coalesce(p_io->>'codice', ''), '[^0-9]', '', 'g'), '');
  if me.codice_amway is null and cod is not null then
    begin
      update public.partners set codice_amway = cod where id = io;
    exception when unique_violation then
      raise exception 'codice_amway_usato';
    end;
    me.codice_amway := cod;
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
  -- 045: le righe di altri Paesi non arrivano; arrivano solo i loro codici, per cancellare chi era già stato importato
  if coalesce(array_length(p_esteri, 1), 0) > 5000
     or exists (select 1 from jsonb_array_elements(p_persone) j where j->>'codice' = any(coalesce(p_esteri, '{}')))
     or me.codice_amway = any(coalesce(p_esteri, '{}')) then
    raise exception 'import_non_valido';
  end if;
  -- un codice estero già nella mia struttura (persona senza app): se importa un admin si cancella con tutti i suoi
  -- dati (chi stava sotto, non dovrebbe succedere, passa al suo sponsor e la mappa lo rimette al suo posto qui sotto).
  -- Se importa un altro partner non si cancella niente: il codice arriva dal telefono e non si può verificare, quindi
  -- resta segnato «non più nel report» e nascosto finché non importa un admin.
  for x in select g.* from public.partners g
            where g.stato = 'gestito' and g.codice_amway = any(coalesce(p_esteri, '{}')) and g.id <> io
              and public.is_in_downline(g.id) loop
    if me.is_admin then
      update public.partners set sponsor_id = x.sponsor_id where sponsor_id = x.id;
      update public.partners set gestore_id = null where gestore_id = x.id;
      update public.partners set creato_da = null where creato_da = x.id;
      delete from public.partners where id = x.id;
      esteri := esteri + 1;
    else
      update public.partners set fuori_report_dal = coalesce(fuori_report_dal, m) where id = x.id;
      insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      esteri_nascosti := esteri_nascosti + 1;
    end if;
  end loop;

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

  for r in select * from jsonb_array_elements(p_persone) loop
    cod := nullif(regexp_replace(coalesce(r->>'codice', ''), '[^0-9]', '', 'g'), '');
    if cod is null or cod !~ '^[0-9]{4,12}$' or cod = me.codice_amway then
      raise exception 'import_non_valido';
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
        continue;   -- è in un altro gruppo dell'app: non si sposta da qui
      end if;
      if length(btrim(coalesce(r->>'nome', ''))) = 0 then
        raise exception 'import_non_valido';
      end if;
      insert into public.partners (nome, sponsor_id, stato, gestore_id, codice_amway, consenso_confermato_il, creato_da, posizione_al, mappa_mese,
                                   data_iscrizione)
      values (left(btrim(r->>'nome'), 80), sp, 'gestito', io, cod, now(), io, al, m, public.data_ingresso(r))
      returning * into x;
      aggiunte := aggiunte + 1;
      if cod = any(coalesce(p_nascondi, '{}'))
         or exists (select 1 from public.esclusi_import e where e.partner_id = io and e.codice = cod) then
        insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      end if;
    elsif x.mappa_mese is null or x.mappa_mese <= m then
      -- la posizione: solo con un report più recente, mai in un giro
      if x.sponsor_id is distinct from sp and sp <> x.id and not exists (
           with recursive giu(id) as (
             select x.id union all select p.id from public.partners p join giu on p.sponsor_id = giu.id)
           select 1 from giu where giu.id = sp) then
        update public.partners set sponsor_id = sp where id = x.id;
        spostate := spostate + 1;
      end if;
      -- chi era «non più nel report» e ricompare riprende il suo posto e i suoi dati; «Utente riservato» prende il nome
      -- vero quando il file lo mostra
      update public.partners set posizione_al = al, mappa_mese = m, fuori_report_dal = null,
             data_iscrizione = coalesce(public.data_ingresso(r), data_iscrizione),
             gestore_id = case when stato = 'gestito' then io else gestore_id end,
             nome = case when stato = 'gestito' and nome = 'Utente riservato' and length(btrim(coalesce(r->>'nome', ''))) > 0
                         then left(btrim(r->>'nome'), 80) else nome end
       where id = x.id;
    end if;
    delete from public.esclusi_import where partner_id = io and codice = cod;
    if public.salva_numero(io, x.id, m, r, al) then numeri := numeri + 1; else vecchi := vecchi + 1; end if;
  end loop;

  -- non più nel report (solo se questo report è il più aggiornato per loro): nessuno si cancella
  for x in select * from public.partners where id = any(coalesce(p_fuori, '{}')) loop
    if not (x.stato = 'gestito' and public.vedo(x.id)) then
      raise exception 'non_autorizzato';
    end if;
    if x.fuori_report_dal is null and (x.mappa_mese is null or x.mappa_mese <= m) then
      update public.partners set fuori_report_dal = m, posizione_al = al, mappa_mese = m where id = x.id;
      insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      fuori := fuori + 1;
    end if;
  end loop;

  -- 046: un italiano fuori dalla mappa da 12 mesi (persona senza app della mia downline) si cancella con i suoi dati
  -- (chi stava sotto passa al suo sponsor). Come per i codici esteri, cancella solo l'import di un admin: per gli altri
  -- resta nascosto. Mai chi è nel file appena importato o chi ha messo al suo posto una mappa più recente.
  if me.is_admin then
    for x in select g.* from public.partners g
              where g.stato = 'gestito' and g.fuori_report_dal is not null and g.id <> io
                and g.fuori_report_dal <= (m - interval '12 months')::date and public.is_in_downline(g.id)
                and (g.mappa_mese is null or g.mappa_mese <= m)
                and not exists (select 1 from jsonb_array_elements(p_persone) j where j->>'codice' = g.codice_amway) loop
      update public.partners set sponsor_id = x.sponsor_id where sponsor_id = x.id;
      update public.partners set gestore_id = null where gestore_id = x.id;
      update public.partners set creato_da = null where creato_da = x.id;
      delete from public.partners where id = x.id;
      vecchie := vecchie + 1;
    end loop;
  end if;

  return jsonb_build_object('aggiunte', aggiunte, 'spostate', spostate, 'fuori', fuori, 'aggiornati', numeri, 'piu_vecchi', vecchi,
                            'esteri', esteri, 'esteri_nascosti', esteri_nascosti,
                            'cancellati', vecchie);
end;
$$;

revoke execute on function public.importa_mappa(date, timestamptz, jsonb, jsonb, text[], uuid[], text[]) from public, anon, authenticated;
grant execute on function public.importa_mappa(date, timestamptz, jsonb, jsonb, text[], uuid[], text[]) to authenticated;

-- ============================================================
-- Growup Team — 047: i codici esteri si scartano e basta (30 ottobre 2026).
-- Decisione di Stefano: le righe con Paese diverso da Italia non si salvano mai, con qualsiasi import (admin o partner).
-- Via la regola della 045 per cui il database riceveva i codici esteri per cancellarli (admin) o nasconderli (partner):
-- l'app non li manda più e il database ignora `p_esteri`. Un codice che non compare più nella mappa segue la regola di
-- tutti quelli che escono dalla mappa.
-- ============================================================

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
  vecchie   int := 0;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into me from public.partners where id = io;
  -- chi non è ancora nella mappa non può cambiare la struttura degli altri
  if me.confermato_il is null and not me.is_admin then
    raise exception 'in_attesa';
  end if;
  if jsonb_typeof(p_persone) is distinct from 'array' or jsonb_array_length(p_persone) > 5000 then
    raise exception 'import_non_valido';
  end if;
  cod := nullif(regexp_replace(coalesce(p_io->>'codice', ''), '[^0-9]', '', 'g'), '');
  if me.codice_amway is null and cod is not null then
    begin
      update public.partners set codice_amway = cod where id = io;
    exception when unique_violation then
      raise exception 'codice_amway_usato';
    end;
    me.codice_amway := cod;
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

  for r in select * from jsonb_array_elements(p_persone) loop
    cod := nullif(regexp_replace(coalesce(r->>'codice', ''), '[^0-9]', '', 'g'), '');
    if cod is null or cod !~ '^[0-9]{4,12}$' or cod = me.codice_amway then
      raise exception 'import_non_valido';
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
        continue;   -- è in un altro gruppo dell'app: non si sposta da qui
      end if;
      if length(btrim(coalesce(r->>'nome', ''))) = 0 then
        raise exception 'import_non_valido';
      end if;
      insert into public.partners (nome, sponsor_id, stato, gestore_id, codice_amway, consenso_confermato_il, creato_da, posizione_al, mappa_mese,
                                   data_iscrizione)
      values (left(btrim(r->>'nome'), 80), sp, 'gestito', io, cod, now(), io, al, m, public.data_ingresso(r))
      returning * into x;
      aggiunte := aggiunte + 1;
      if cod = any(coalesce(p_nascondi, '{}'))
         or exists (select 1 from public.esclusi_import e where e.partner_id = io and e.codice = cod) then
        insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      end if;
    elsif x.mappa_mese is null or x.mappa_mese <= m then
      -- la posizione: solo con un report più recente, mai in un giro
      if x.sponsor_id is distinct from sp and sp <> x.id and not exists (
           with recursive giu(id) as (
             select x.id union all select p.id from public.partners p join giu on p.sponsor_id = giu.id)
           select 1 from giu where giu.id = sp) then
        update public.partners set sponsor_id = sp where id = x.id;
        spostate := spostate + 1;
      end if;
      -- chi era «non più nel report» e ricompare riprende il suo posto e i suoi dati; «Utente riservato» prende il nome
      -- vero quando il file lo mostra
      update public.partners set posizione_al = al, mappa_mese = m, fuori_report_dal = null,
             data_iscrizione = coalesce(public.data_ingresso(r), data_iscrizione),
             gestore_id = case when stato = 'gestito' then io else gestore_id end,
             nome = case when stato = 'gestito' and nome = 'Utente riservato' and length(btrim(coalesce(r->>'nome', ''))) > 0
                         then left(btrim(r->>'nome'), 80) else nome end
       where id = x.id;
    end if;
    delete from public.esclusi_import where partner_id = io and codice = cod;
    if public.salva_numero(io, x.id, m, r, al) then numeri := numeri + 1; else vecchi := vecchi + 1; end if;
  end loop;

  -- non più nel report (solo se questo report è il più aggiornato per loro): nessuno si cancella
  for x in select * from public.partners where id = any(coalesce(p_fuori, '{}')) loop
    if not (x.stato = 'gestito' and public.vedo(x.id)) then
      raise exception 'non_autorizzato';
    end if;
    if x.fuori_report_dal is null and (x.mappa_mese is null or x.mappa_mese <= m) then
      update public.partners set fuori_report_dal = m, posizione_al = al, mappa_mese = m where id = x.id;
      insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      fuori := fuori + 1;
    end if;
  end loop;

  -- 046: un italiano fuori dalla mappa da 12 mesi (persona senza app della mia downline) si cancella con i suoi dati
  -- (chi stava sotto passa al suo sponsor). Come per i codici esteri, cancella solo l'import di un admin: per gli altri
  -- resta nascosto. Mai chi è nel file appena importato o chi ha messo al suo posto una mappa più recente.
  if me.is_admin then
    for x in select g.* from public.partners g
              where g.stato = 'gestito' and g.fuori_report_dal is not null and g.id <> io
                and g.fuori_report_dal <= (m - interval '12 months')::date and public.is_in_downline(g.id)
                and (g.mappa_mese is null or g.mappa_mese <= m)
                and not exists (select 1 from jsonb_array_elements(p_persone) j where j->>'codice' = g.codice_amway) loop
      update public.partners set sponsor_id = x.sponsor_id where sponsor_id = x.id;
      update public.partners set gestore_id = null where gestore_id = x.id;
      update public.partners set creato_da = null where creato_da = x.id;
      delete from public.partners where id = x.id;
      vecchie := vecchie + 1;
    end loop;
  end if;

  return jsonb_build_object('aggiunte', aggiunte, 'spostate', spostate, 'fuori', fuori, 'aggiornati', numeri, 'piu_vecchi', vecchi,
                            'cancellati', vecchie);
end;
$$;

-- ============================================================
-- Growup Team — 048: chi importa (30 ottobre 2026).
-- Decisioni di Stefano: importano tutti i partner (chi è nella mappa), ma solo la propria mappa. Chi importa è la riga
-- di livello 1 del file (la prima riga di dati) nella colonna «Codice Amway Partner»: deve coincidere con il codice
-- Amway di chi importa, altrimenti l'import è rifiutato. Chi non ha un codice nell'app non importa: il codice arriva
-- sempre dall'invito, il file non lo salva più. L'import è diretto, senza anteprima né spunta del consenso
-- (chi importa è upline delle persone della sua mappa): l'app manda sempre `p_nascondi` vuoto.
-- ============================================================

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
  vecchie   int := 0;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into me from public.partners where id = io;
  -- chi non è ancora nella mappa non può cambiare la struttura degli altri
  if me.confermato_il is null and not me.is_admin then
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

  for r in select * from jsonb_array_elements(p_persone) loop
    cod := nullif(regexp_replace(coalesce(r->>'codice', ''), '[^0-9]', '', 'g'), '');
    if cod is null or cod !~ '^[0-9]{4,12}$' or cod = me.codice_amway then
      raise exception 'import_non_valido';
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
        continue;   -- è in un altro gruppo dell'app: non si sposta da qui
      end if;
      if length(btrim(coalesce(r->>'nome', ''))) = 0 then
        raise exception 'import_non_valido';
      end if;
      insert into public.partners (nome, sponsor_id, stato, gestore_id, codice_amway, consenso_confermato_il, creato_da, posizione_al, mappa_mese,
                                   data_iscrizione)
      values (left(btrim(r->>'nome'), 80), sp, 'gestito', io, cod, now(), io, al, m, public.data_ingresso(r))
      returning * into x;
      aggiunte := aggiunte + 1;
      if cod = any(coalesce(p_nascondi, '{}'))
         or exists (select 1 from public.esclusi_import e where e.partner_id = io and e.codice = cod) then
        insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      end if;
    elsif x.mappa_mese is null or x.mappa_mese <= m then
      -- la posizione: solo con un report più recente, mai in un giro
      if x.sponsor_id is distinct from sp and sp <> x.id and not exists (
           with recursive giu(id) as (
             select x.id union all select p.id from public.partners p join giu on p.sponsor_id = giu.id)
           select 1 from giu where giu.id = sp) then
        update public.partners set sponsor_id = sp where id = x.id;
        spostate := spostate + 1;
      end if;
      -- chi era «non più nel report» e ricompare riprende il suo posto e i suoi dati; «Utente riservato» prende il nome
      -- vero quando il file lo mostra
      update public.partners set posizione_al = al, mappa_mese = m, fuori_report_dal = null,
             data_iscrizione = coalesce(public.data_ingresso(r), data_iscrizione),
             gestore_id = case when stato = 'gestito' then io else gestore_id end,
             nome = case when stato = 'gestito' and nome = 'Utente riservato' and length(btrim(coalesce(r->>'nome', ''))) > 0
                         then left(btrim(r->>'nome'), 80) else nome end
       where id = x.id;
    end if;
    delete from public.esclusi_import where partner_id = io and codice = cod;
    if public.salva_numero(io, x.id, m, r, al) then numeri := numeri + 1; else vecchi := vecchi + 1; end if;
  end loop;

  -- non più nel report (solo se questo report è il più aggiornato per loro): nessuno si cancella
  for x in select * from public.partners where id = any(coalesce(p_fuori, '{}')) loop
    if not (x.stato = 'gestito' and public.vedo(x.id)) then
      raise exception 'non_autorizzato';
    end if;
    if x.fuori_report_dal is null and (x.mappa_mese is null or x.mappa_mese <= m) then
      update public.partners set fuori_report_dal = m, posizione_al = al, mappa_mese = m where id = x.id;
      insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      fuori := fuori + 1;
    end if;
  end loop;

  -- 046: un italiano fuori dalla mappa da 12 mesi (persona senza app della mia downline) si cancella con i suoi dati
  -- (chi stava sotto passa al suo sponsor). Come per i codici esteri, cancella solo l'import di un admin: per gli altri
  -- resta nascosto. Mai chi è nel file appena importato o chi ha messo al suo posto una mappa più recente.
  if me.is_admin then
    for x in select g.* from public.partners g
              where g.stato = 'gestito' and g.fuori_report_dal is not null and g.id <> io
                and g.fuori_report_dal <= (m - interval '12 months')::date and public.is_in_downline(g.id)
                and (g.mappa_mese is null or g.mappa_mese <= m)
                and not exists (select 1 from jsonb_array_elements(p_persone) j where j->>'codice' = g.codice_amway) loop
      update public.partners set sponsor_id = x.sponsor_id where sponsor_id = x.id;
      update public.partners set gestore_id = null where gestore_id = x.id;
      update public.partners set creato_da = null where creato_da = x.id;
      delete from public.partners where id = x.id;
      vecchie := vecchie + 1;
    end loop;
  end if;

  return jsonb_build_object('aggiunte', aggiunte, 'spostate', spostate, 'fuori', fuori, 'aggiornati', numeri, 'piu_vecchi', vecchi,
                            'cancellati', vecchie);
end;
$$;

-- ============================================================
-- Growup Team — 049: il perimetro dell'import (30 ottobre 2026).
-- Decisione di Stefano: la mappa di un partner contiene per natura solo lui e la sua downline. Come sola rete di
-- sicurezza il database ignora le righe che non appartengono alla downline di chi importa: una riga vale solo se il suo
-- sponsor è chi importa, una riga già accettata dello stesso file (l'app le manda dalla più vicina) o una persona già
-- nella sua downline. Così un file modificato non può toccare altre linee. Nessun'altra logica in più.
-- Si chiude anche la vecchia porta `importa_rete` (018): l'app non la usa più da ottobre e saltava tutte le regole nuove.
-- ============================================================

drop function if exists public.importa_rete(date, jsonb, jsonb, jsonb, text[], uuid[]);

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
  vecchie   int := 0;
  validi    text[];
  ignorate  int := 0;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into me from public.partners where id = io;
  -- chi non è ancora nella mappa non può cambiare la struttura degli altri
  if me.confermato_il is null and not me.is_admin then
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
                                   data_iscrizione)
      values (left(btrim(r->>'nome'), 80), sp, 'gestito', io, cod, now(), io, al, m, public.data_ingresso(r))
      returning * into x;
      aggiunte := aggiunte + 1;
      if cod = any(coalesce(p_nascondi, '{}'))
         or exists (select 1 from public.esclusi_import e where e.partner_id = io and e.codice = cod) then
        insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      end if;
    elsif x.mappa_mese is null or x.mappa_mese <= m then
      -- la posizione: solo con un report più recente, mai in un giro
      if x.sponsor_id is distinct from sp and sp <> x.id and not exists (
           with recursive giu(id) as (
             select x.id union all select p.id from public.partners p join giu on p.sponsor_id = giu.id)
           select 1 from giu where giu.id = sp) then
        update public.partners set sponsor_id = sp where id = x.id;
        spostate := spostate + 1;
      end if;
      -- chi era «non più nel report» e ricompare riprende il suo posto e i suoi dati; «Utente riservato» prende il nome
      -- vero quando il file lo mostra
      update public.partners set posizione_al = al, mappa_mese = m, fuori_report_dal = null,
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
  for x in select * from public.partners where id = any(coalesce(p_fuori, '{}')) loop
    if not (x.stato = 'gestito' and public.vedo(x.id)) then
      raise exception 'non_autorizzato';
    end if;
    if x.fuori_report_dal is null and (x.mappa_mese is null or x.mappa_mese <= m) then
      update public.partners set fuori_report_dal = m, posizione_al = al, mappa_mese = m where id = x.id;
      insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      fuori := fuori + 1;
    end if;
  end loop;

  -- 046: un italiano fuori dalla mappa da 12 mesi (persona senza app della mia downline) si cancella con i suoi dati
  -- (chi stava sotto passa al suo sponsor). Come per i codici esteri, cancella solo l'import di un admin: per gli altri
  -- resta nascosto. Mai chi è nel file appena importato o chi ha messo al suo posto una mappa più recente.
  if me.is_admin then
    for x in select g.* from public.partners g
              where g.stato = 'gestito' and g.fuori_report_dal is not null and g.id <> io
                and g.fuori_report_dal <= (m - interval '12 months')::date and public.is_in_downline(g.id)
                and (g.mappa_mese is null or g.mappa_mese <= m)
                and not exists (select 1 from jsonb_array_elements(p_persone) j where j->>'codice' = g.codice_amway) loop
      update public.partners set sponsor_id = x.sponsor_id where sponsor_id = x.id;
      update public.partners set gestore_id = null where gestore_id = x.id;
      update public.partners set creato_da = null where creato_da = x.id;
      delete from public.partners where id = x.id;
      vecchie := vecchie + 1;
    end loop;
  end if;

  return jsonb_build_object('aggiunte', aggiunte, 'spostate', spostate, 'fuori', fuori, 'aggiornati', numeri, 'piu_vecchi', vecchi,
                            'cancellati', vecchie, 'ignorate', ignorate);
end;
$$;

-- ============================================================
-- Growup Team — 050: chi esce dalla mappa (30 ottobre 2026).
-- Decisioni di Stefano: la mappa Amway fa fede. Chi non compare più nella mappa, con qualsiasi import (admin o partner):
-- * esce dalla struttura e non lo vede più nessuno (niente stato «nascosto» in attesa di conferme);
-- * se usava l'app, l'app gli si blocca e non può più usarla (`blocco_mappa`, separato dal blocco messo da un admin);
-- * i suoi dati restano conservati solo nel caso rientri: se ricompare in una mappa riprende posto e dati e l'app si
--   sblocca da sola;
-- * dopo 12 mesi senza comparire in nessuna mappa si cancella con tutti i suoi dati, con un controllo pianificato ogni
--   notte (`pulisci_fuori_mappa`, attività in 050b), senza che l'admin debba fare nulla. I 12 mesi si contano da
--   `fuori_mappa_il`, l'ora del server quando è uscito (non dal mese mandato dal telefono).
-- Via la cancellazione «solo con l'import dell'admin» della 046. Chi sta sotto un gruppo che la mappa non mostra
-- (per esempio sotto un Platino) non conta come uscito: l'app non lo manda in `p_fuori`.
-- ============================================================

alter table public.partners add column if not exists fuori_mappa_il timestamptz;
alter table public.partners add column if not exists blocco_mappa boolean not null default false;
grant select (fuori_mappa_il, blocco_mappa) on public.partners to authenticated;
update public.partners set fuori_mappa_il = fuori_report_dal::timestamptz where fuori_report_dal is not null and fuori_mappa_il is null;
-- chi era «non più nel report» non resta più tra le nascoste di chi aveva importato: ora è fuori per tutti
delete from public.nascosti n using public.partners p where p.id = n.nascosto_id and p.fuori_report_dal is not null;

-- ---- Chi è fuori dalla mappa non lo vede più nessuno ----
create or replace function public.vedo(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select target = public.my_partner_id()
      or (public.is_in_downline(target)
          and exists (select 1 from public.partners p
                       where p.id = target and p.fuori_report_dal is null
                         and (p.stato = 'gestito' or p.confermato_il is not null or p.is_admin)))
$$;

create or replace function public.struttura_visibile()
returns table (id uuid, nome text, sponsor_id uuid, stato text, gestore_id uuid, creato_il timestamptz,
               ultimo_aggiornamento timestamptz, codice_amway text, codice_invito text,
               qualifica_iniziale text, percentuale_iniziale int, qualifica_iniziale_mese date,
               pagamenti_iniziali int, partenza_confermata_il timestamptz, fuori_report_dal date)
language sql
stable
security definer
set search_path = public
as $$
  with recursive albero(id, visibile, sponsor_visibile) as (
    select p.id, true, null::uuid from public.partners p where p.id = public.my_partner_id()
    union all
    select p.id, (p.fuori_report_dal is null and (p.stato = 'gestito' or p.confermato_il is not null or p.is_admin)),
           case when a.visibile then a.id else a.sponsor_visibile end
    from public.partners p join albero a on p.sponsor_id = a.id
  )
  select p.id, p.nome, a.sponsor_visibile, p.stato, p.gestore_id, p.creato_il, p.ultimo_aggiornamento,
         p.codice_amway, p.codice_invito, p.qualifica_iniziale, p.percentuale_iniziale, p.qualifica_iniziale_mese,
         p.pagamenti_iniziali, p.partenza_confermata_il, p.fuori_report_dal
  from albero a join public.partners p on p.id = a.id
  where a.visibile
  order by p.creato_il
$$;

-- ---- Chi ha l'app bloccata perché fuori dalla mappa lo sa ----
create or replace function public.stato_accesso()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when exists (select 1 from public.accessi a join public.partners p on p.id = a.partner_id
                  where a.user_id = auth.uid() and p.bloccato_il is not null and p.blocco_mappa) then 'fuori_mappa'
    when exists (select 1 from public.accessi a join public.partners p on p.id = a.partner_id
                  where a.user_id = auth.uid() and p.bloccato_il is not null) then 'bloccato'
    when exists (select 1 from public.accessi_tolti where user_id = auth.uid()) then 'tolto'
    else null end
$$;

-- ---- Il controllo di ogni notte: 12 mesi fuori dalla mappa → si cancella tutto ----
create or replace function public.pulisci_fuori_mappa()
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  x public.partners;
  n int := 0;
begin
  for x in select * from public.partners
            where fuori_mappa_il is not null and fuori_mappa_il <= now() - interval '12 months' and not is_admin loop
    -- chi stava sotto (non dovrebbe succedere: la mappa lo ha già spostato) passa al suo sponsor
    update public.partners set sponsor_id = x.sponsor_id where sponsor_id = x.id;
    update public.partners set gestore_id = null where gestore_id = x.id;
    update public.partners set creato_da = null where creato_da = x.id;
    update public.partners set bloccato_da = null where bloccato_da = x.id;
    -- i suoi telefoni vedono «accesso tolto»
    insert into public.accessi_tolti (user_id) select user_id from public.accessi where partner_id = x.id
    on conflict (user_id) do update set tolto_il = now();
    delete from public.partners where id = x.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke execute on function public.pulisci_fuori_mappa() from public, anon, authenticated;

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
  if me.confermato_il is null and not me.is_admin then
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
                                   data_iscrizione)
      values (left(btrim(r->>'nome'), 80), sp, 'gestito', io, cod, now(), io, al, m, public.data_ingresso(r))
      returning * into x;
      aggiunte := aggiunte + 1;
      if cod = any(coalesce(p_nascondi, '{}'))
         or exists (select 1 from public.esclusi_import e where e.partner_id = io and e.codice = cod) then
        insert into public.nascosti (partner_id, nascosto_id) values (io, x.id) on conflict do nothing;
      end if;
    elsif x.mappa_mese is null or x.mappa_mese <= m then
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
      update public.partners set posizione_al = al, mappa_mese = m, fuori_report_dal = null, fuori_mappa_il = null,
             bloccato_il = case when blocco_mappa then null else bloccato_il end, blocco_mappa = false,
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
    if x.fuori_report_dal is null and (x.mappa_mese is null or x.mappa_mese <= m) then
      update public.partners set fuori_report_dal = m, fuori_mappa_il = now(), posizione_al = al, mappa_mese = m,
             blocco_mappa = case when stato <> 'gestito' and bloccato_il is null then true else blocco_mappa end,
             bloccato_il = case when stato <> 'gestito' then coalesce(bloccato_il, now()) else bloccato_il end
       where id = x.id;
      fuori := fuori + 1;
      if x.stato <> 'gestito' then bloccati := bloccati + 1; end if;
    end if;
  end loop;

  return jsonb_build_object('aggiunte', aggiunte, 'spostate', spostate, 'fuori', fuori, 'aggiornati', numeri, 'piu_vecchi', vecchi,
                            'bloccati', bloccati, 'ignorate', ignorate);
end;
$$;

-- ============================================================
-- Growup Team — 051: l'ordine degli import dentro lo stesso mese (30 ottobre 2026).
-- Decisioni di Stefano:
-- * la data di riferimento di una mappa è la data e ora in cui è stata SCARICATA (la data di ultima modifica del file,
--   letta dall'app; se manca, l'ora dell'import); si salva insieme alla data e ora dell'import;
-- * la mappa dell'admin copre tutta la struttura: quando viene caricata torna a fare fede su tutto (posizioni e numeri),
--   anche se è stata scaricata prima;
-- * dopo, gli import dei partner aggiornano solo la loro parte, e solo con una mappa scaricata dopo quella in vigore per
--   quelle persone (posizione) o per quel mese (numeri).
-- Il mese di competenza decide sempre per primo (046): una mappa di un mese più recente sostituisce quella vecchia.
-- In più (controllo di sicurezza): chi rientra nella mappa ritrova l'app solo se era bloccata dalla mappa, mai se l'ha
-- bloccata un admin; e resta scritto chi ha segnato una persona «fuori dalla mappa» (`fuori_mappa_da`).
-- ============================================================

alter table public.partners add column if not exists posizione_importata_il timestamptz;
grant select (posizione_importata_il) on public.partners to authenticated;
-- chi ha segnato una persona «fuori dalla mappa» (con il suo import): resta scritto, si può sempre ricostruire
alter table public.partners add column if not exists fuori_mappa_da uuid references public.partners(id) on delete set null;
create index if not exists partners_fuori_mappa_da_idx on public.partners (fuori_mappa_da);

/* i numeri di una persona per un mese: quelli dell'admin fanno sempre fede; quelli di un partner sostituiscono solo
   numeri di una mappa scaricata prima (dati_al = data e ora di scaricamento; aggiornato_il = ora dell'import) */
create or replace function public.salva_numero(p_chi uuid, p_partner uuid, p_mese date, r jsonb, p_dati_al timestamptz)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  m     date := date_trunc('month', p_mese)::date;
  admin boolean := coalesce((select is_admin from public.partners where id = p_chi), false);
  n     int;
begin
  update public.partners set confermato_il = now()
   where id = p_partner and stato <> 'gestito' and confermato_il is null;
  if not (r ? 'vpg') then
    return false;
  end if;
  insert into public.numeri_mese (partner_id, mese, vpp, vpg, percentuale, linee, linee_nascoste, dati_al, importato_da)
  values (p_partner, m, coalesce((r->>'vpp')::numeric, 0), coalesce((r->>'vpg')::numeric, 0), nullif(r->>'percentuale', '')::int,
          case when jsonb_typeof(r->'linee') = 'array' then r->'linee' else '[]' end,
          coalesce((r->>'nascoste')::boolean, false), p_dati_al, p_chi)
  on conflict (partner_id, mese) do update
    set vpp = excluded.vpp, vpg = excluded.vpg, percentuale = excluded.percentuale, linee = excluded.linee,
        linee_nascoste = excluded.linee_nascoste, dati_al = excluded.dati_al, importato_da = excluded.importato_da,
        aggiornato_il = now()
    where admin or public.numeri_mese.dati_al <= excluded.dati_al;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;
revoke execute on function public.salva_numero(uuid, uuid, date, jsonb, timestamptz) from public, anon, authenticated;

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
  if me.confermato_il is null and not me.is_admin then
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

  return jsonb_build_object('aggiunte', aggiunte, 'spostate', spostate, 'fuori', fuori, 'aggiornati', numeri, 'piu_vecchi', vecchi,
                            'bloccati', bloccati, 'ignorate', ignorate);
end;
$$;

-- ============================================================
-- Growup Team — 052: il gruppo di un Platino che non usa l'app (30 ottobre 2026).
-- Decisioni di Stefano. La mappa dell'admin non mostra il gruppo di un Platino («linee nascoste»), finché è il Platino
-- a importarla. Se il Platino non usa l'app e non importa:
-- * l'admin può invitare una persona «sotto il Platino»: chi entra così è nel gruppo del Platino (`area_platino`) e
--   può importare subito la propria mappa, anche se è ancora in attesa; la sua mappa lo conferma e lo mette sotto il suo
--   sponsor vero se è già nell'app, altrimenti resta sotto il Platino; poi invita le persone del suo gruppo, che la sua
--   mappa mette al posto giusto;
-- * solo l'admin, e solo nel gruppo di un Platino così, può inserire una persona tra chi usa già l'app e il suo
--   sponsor (l'invito «sopra di»): nessun inserimento a mano nelle altre parti della mappa;
-- * se il Platino comincia a usare l'app, la sua mappa mostra tutti e rimette ognuno al suo posto (normalità);
-- * i VP non fanno cumulo: i VP di gruppo del Platino sono quelli ufficiali della mappa (numeri_mese), già comprensivi
--   di chi gli sta sotto.
-- ============================================================

alter table public.partners add column if not exists area_platino uuid references public.partners(id) on delete set null;
create index if not exists partners_area_platino_idx on public.partners (area_platino);
grant select (area_platino) on public.partners to authenticated;
alter table public.inviti add column if not exists sotto_id uuid references public.partners(id) on delete set null;
alter table public.inviti add column if not exists sopra_di uuid references public.partners(id) on delete set null;
alter table public.inviti add column if not exists area_platino uuid references public.partners(id) on delete set null;
create index if not exists inviti_sotto_id on public.inviti (sotto_id);
create index if not exists inviti_sopra_di on public.inviti (sopra_di);
create index if not exists inviti_area_platino on public.inviti (area_platino);

/* p_persona sta (anche in profondità) sotto p_antenato? */
create or replace function public.sotto_di(p_antenato uuid, p_persona uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  with recursive su(id, sponsor_id, livello) as (
    select p.id, p.sponsor_id, 0 from public.partners p where p.id = p_persona
    union all
    select p.id, p.sponsor_id, su.livello + 1 from public.partners p join su on p.id = su.sponsor_id where su.livello < 200
  )
  select exists (select 1 from su where su.sponsor_id = p_antenato)
$$;

/* un Platino «nascosto»: non usa l'app (quindi non importa) e la mappa più recente non mostra il suo gruppo */
create or replace function public.platino_nascosto(p uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.partners x where x.id = p and x.stato = 'gestito' and x.fuori_report_dal is null)
     and coalesce((select n.linee_nascoste from public.numeri_mese n where n.partner_id = p order by n.mese desc limit 1), false)
$$;

/* il primo Platino nascosto sopra una persona (se c'è) */
create or replace function public.area_platino_di(q uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  with recursive su(id, livello) as (
    select p.sponsor_id, 1 from public.partners p where p.id = q
    union all
    select p.sponsor_id, su.livello + 1 from public.partners p join su on p.id = su.id where su.livello < 200 and p.sponsor_id is not null
  )
  select su.id from su where su.id is not null and public.platino_nascosto(su.id) order by su.livello limit 1
$$;
revoke execute on function public.sotto_di(uuid, uuid), public.platino_nascosto(uuid), public.area_platino_di(uuid)
  from public, anon, authenticated;

/* l'invito nel gruppo di un Platino nascosto, solo per l'admin:
   p_sotto = il Platino (la persona entra sotto di lui), oppure p_sopra_di = chi usa già l'app nel gruppo del Platino
   (la persona entra tra lui e il suo sponsor) */
create or replace function public.crea_invito_platino(p_nome text, p_codice_amway text, p_sotto uuid default null,
                                                      p_sopra_di uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  io     uuid := public.my_partner_id();
  codice text := nullif(regexp_replace(coalesce(p_codice_amway, ''), '[^0-9]', '', 'g'), '');
  chiave text := public.nuova_chiave_segreta();
  q      public.partners;
  sotto  uuid;
  area   uuid;
  i      public.inviti;
begin
  if io is null or not public.sono_admin() then
    raise exception 'non_autorizzato';
  end if;
  if (p_sotto is null) = (p_sopra_di is null) then
    raise exception 'non_autorizzato';
  end if;
  if p_sopra_di is null then
    -- sotto il Platino: deve essere nella mia downline, senza app e con il gruppo nascosto nella mappa
    if not public.is_in_downline(p_sotto) or not public.platino_nascosto(p_sotto) then
      raise exception 'non_platino_nascosto';
    end if;
    sotto := p_sotto; area := p_sotto;
  else
    -- in mezzo: sopra chi usa già l'app, solo nel gruppo di un Platino nascosto
    select * into q from public.partners where id = p_sopra_di;
    if not found or q.stato = 'gestito' or not public.is_in_downline(q.id) then
      raise exception 'non_autorizzato';
    end if;
    area := public.area_platino_di(q.id);
    if area is null then
      raise exception 'non_platino_nascosto';
    end if;
    sotto := q.sponsor_id;
  end if;
  if length(btrim(coalesce(p_nome, ''))) = 0 then
    raise exception 'nome_mancante';
  end if;
  if codice is null then
    raise exception 'codice_amway_mancante';
  end if;
  if codice !~ '^[0-9]{4,12}$' then
    raise exception 'codice_amway_non_valido';
  end if;
  if exists (select 1 from public.codici_tolti where codice_amway = codice) then
    raise exception 'codice_tolto';
  end if;
  if exists (select 1 from public.partners where codice_amway = codice and stato <> 'gestito') then
    raise exception 'codice_amway_attivo';
  end if;
  -- chi è già nella mappa (anche senza app) si invita con l'invito di sempre
  if exists (select 1 from public.partners where codice_amway = codice) then
    raise exception 'codice_nella_mappa';
  end if;
  if (select count(*) from public.inviti where creato_da = io and usato_il is null and annullato_il is null
        and scade_il > now()) >= 50 then
    raise exception 'troppi_inviti';
  end if;
  insert into public.inviti (codice_hash, creato_da, nome, codice_amway, scade_il, sotto_id, sopra_di, area_platino)
  values (public.impronta(chiave), io, left(btrim(p_nome), 80), codice, now() + interval '7 days', sotto, p_sopra_di, area)
  returning * into i;
  return jsonb_build_object('id', i.id, 'codice', chiave, 'scade_il', i.scade_il);
end;
$$;
revoke execute on function public.crea_invito_platino(text, text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.crea_invito_platino(text, text, uuid, uuid) to authenticated;

create or replace function public.entra_con_invito(p_codice text, p_data_iscrizione date default null,
  p_qualifica text default null, p_qualifica_mese date default null, p_pagamenti integer default 0,
  p_percentuale integer default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid     uuid := auth.uid();
  chiave  text := public.nuova_chiave_segreta();
  i       public.inviti;
  copia   uuid;
  p       public.partners;
begin
  if uid is null then
    raise exception 'non_autenticato';
  end if;
  if exists (select 1 from public.accessi where user_id = uid) then
    raise exception 'profilo_esistente';
  end if;
  if coalesce(p_codice, '') !~* '^[0-9a-f]{32}$' then
    raise exception 'invito_non_valido';
  end if;
  select * into i from public.inviti where codice_hash = public.impronta(p_codice) for update;
  if not found or not exists (select 1 from public.partners s where s.id = i.creato_da and s.bloccato_il is null) then
    raise exception 'invito_non_valido';
  end if;
  if i.usato_il is not null then raise exception 'invito_usato'; end if;
  if i.annullato_il is not null then raise exception 'invito_annullato'; end if;
  if i.scade_il <= now() then raise exception 'invito_scaduto'; end if;
  if p_data_iscrizione is not null and p_data_iscrizione > (now() at time zone 'Europe/Rome')::date then
    raise exception 'data_futura';
  end if;
  if p_qualifica is not null
     and not exists (select 1 from public.stage_requirements s where s.chiave = p_qualifica) then
    raise exception 'qualifica_non_valida';
  end if;
  if p_percentuale is not null and p_percentuale not in (3, 6, 9, 12, 15, 18, 21) then
    raise exception 'percentuale_non_valida';
  end if;
  if exists (select 1 from public.partners where codice_amway = i.codice_amway and stato <> 'gestito') then
    raise exception 'codice_amway_attivo';
  end if;

  if exists (select 1 from public.partners where codice_amway = i.codice_amway and stato = 'gestito') then
    -- già nella mappa: prende il suo posto, solo se chi ha invitato le sta sopra
    select x.id into copia from public.partners x
     where x.codice_amway = i.codice_amway and x.stato = 'gestito'
       and exists (
         with recursive su(id, sponsor_id, livello) as (
           select y.id, y.sponsor_id, 0 from public.partners y where y.id = x.sponsor_id
           union all
           select y.id, y.sponsor_id, su.livello + 1 from public.partners y join su on y.id = su.sponsor_id
           where su.livello < 200
         )
         select 1 from su where su.id = i.creato_da)
     order by (x.gestore_id = i.creato_da) desc, public.profondita(x.gestore_id) desc, x.creato_il, x.id
     limit 1;
    if copia is null then
      raise exception 'codice_amway_altra_linea';
    end if;
    -- l'invito si segna prima: partners_avvisi lo legge per avvisare chi ha invitato
    update public.inviti set usato_il = now(), usato_da = copia where id = i.id;
    update public.partners
       set nome = i.nome, chiave_hash = public.impronta(chiave), data_iscrizione = p_data_iscrizione,
           qualifica_iniziale = p_qualifica, percentuale_iniziale = p_percentuale,
           qualifica_iniziale_mese = date_trunc('month', p_qualifica_mese)::date,
           pagamenti_iniziali = coalesce(p_pagamenti, 0), privacy_accettata_il = now(), ultimo_aggiornamento = now(),
           partenza_confermata_il = case when p_qualifica is null and p_percentuale is null then now() end,
           partenza_confermata_da = null
     where id = copia;
    perform public.diventa_attivo(copia);   -- confermato subito; l'avviso «al suo posto» parte da partners_avvisi
    select * into p from public.partners where id = copia;
  else
    -- non ancora nella mappa: resta in attesa sotto chi l'ha invitato
    -- 052: invitato dall'admin nel gruppo di un Platino nascosto: entra sotto il Platino (o tra chi usa l'app e il suo
    -- sponsor) e può importare la sua mappa anche se è in attesa. Si ricontrolla adesso: se nel frattempo il Platino usa
    -- l'app (o il posto non è più nel suo gruppo), l'invito non vale più
    if i.area_platino is not null and (not public.platino_nascosto(i.area_platino)
         or (i.sotto_id is distinct from i.area_platino and not public.sotto_di(i.area_platino, i.sotto_id))) then
      raise exception 'invito_non_valido';
    end if;
    insert into public.partners (nome, sponsor_id, stato, chiave_hash, codice_amway, data_iscrizione,
                                 qualifica_iniziale, percentuale_iniziale, qualifica_iniziale_mese, pagamenti_iniziali,
                                 privacy_accettata_il, ultimo_aggiornamento, area_platino)
    values (i.nome, coalesce(i.sotto_id, i.creato_da), 'attivo', public.impronta(chiave), i.codice_amway, p_data_iscrizione,
            p_qualifica, p_percentuale, date_trunc('month', p_qualifica_mese)::date, coalesce(p_pagamenti, 0),
            now(), now(), i.area_platino)
    returning * into p;
    update public.partners set creato_da = p.id where id = p.id returning * into p;
    if i.sopra_di is not null and public.area_platino_di(i.sopra_di) is not distinct from i.area_platino then
      update public.partners set sponsor_id = p.id where id = i.sopra_di and sponsor_id is not distinct from i.sotto_id;
    end if;
    perform public.avvisa(i.creato_da, 'entrato-' || p.id,
      'Una persona che hai invitato è entrata in Growup. Resta in attesa finché una mappa importata non la mette al suo posto.');
  end if;

  update public.inviti set usato_il = now(), usato_da = p.id where id = i.id;
  -- gli altri inviti aperti con lo stesso codice non servono più
  update public.inviti set annullato_il = now()
   where codice_amway = i.codice_amway and id <> i.id and usato_il is null and annullato_il is null;
  insert into public.accessi (user_id, partner_id) values (uid, p.id);
  return jsonb_build_object('profilo', to_jsonb(p) - 'chiave_hash', 'chiave', chiave);
end;
$$;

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

  return jsonb_build_object('aggiunte', aggiunte, 'spostate', spostate, 'fuori', fuori, 'aggiornati', numeri, 'piu_vecchi', vecchi,
                            'bloccati', bloccati, 'ignorate', ignorate);
end;
$$;

-- ============================================================
-- Growup Team — 053: le cerchie della Lista (2 novembre 2026).
-- Decisioni di Stefano: nella Lista (Persone) ognuno può creare delle «cerchie» (per esempio Palestra, Colleghi,
-- Famiglia), mettere in una cerchia un nome nuovo o quelli già nella Lista, e filtrare la Lista per cerchia (una seconda
-- riga di filtri, che si combina con quella degli stati). Una persona può stare in più cerchie.
-- Come la Lista, le cerchie le vede e le cambia solo chi le crea: né lo sponsor, né l'upline, né gli admin.
-- Cancellare una cerchia non cancella le persone: escono solo dalla cerchia.
-- ============================================================

create table if not exists public.cerchie (
  id            uuid primary key default gen_random_uuid(),
  proprietario  uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  nome          text not null check (length(btrim(nome)) between 1 and 40),
  creato_il     timestamptz not null default now()
);
create unique index if not exists cerchie_nome_unico on public.cerchie (proprietario, lower(btrim(nome)));

create table if not exists public.persone_cerchie (
  persona_id    uuid not null references public.persone(id) on delete cascade,
  cerchia_id    uuid not null references public.cerchie(id) on delete cascade,
  proprietario  uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  primary key (persona_id, cerchia_id)
);
create index if not exists persone_cerchie_cerchia_idx on public.persone_cerchie (cerchia_id);
create index if not exists persone_cerchie_proprietario_idx on public.persone_cerchie (proprietario);

alter table public.cerchie enable row level security;
alter table public.persone_cerchie enable row level security;
revoke all on public.cerchie, public.persone_cerchie from anon, authenticated;
grant select, delete on public.cerchie to authenticated;
grant insert (id, nome) on public.cerchie to authenticated;
grant update (nome) on public.cerchie to authenticated;
grant select, insert (persona_id, cerchia_id), delete on public.persone_cerchie to authenticated;

drop policy if exists cerchie_mie on public.cerchie;
create policy cerchie_mie on public.cerchie for all to authenticated
  using (proprietario = (select public.my_partner_id())) with check (proprietario = (select public.my_partner_id()));
-- si lega solo una mia persona a una mia cerchia
drop policy if exists persone_cerchie_mie on public.persone_cerchie;
create policy persone_cerchie_mie on public.persone_cerchie for all to authenticated
  using (proprietario = (select public.my_partner_id()))
  with check (proprietario = (select public.my_partner_id())
    and exists (select 1 from public.persone p where p.id = persona_id and p.proprietario = (select public.my_partner_id()))
    and exists (select 1 from public.cerchie c where c.id = cerchia_id and c.proprietario = (select public.my_partner_id())));

-- ============================================================
-- Growup Team — 054: le cerchie anche nei Clienti (2 novembre 2026).
-- Decisione di Stefano: le cerchie dei Clienti (per esempio Bellezza, Casa, Nutrizione) sono separate da quelle
-- della Lista: in Clienti si vedono solo le cerchie dei clienti, nella Lista solo quelle della Lista.
-- Una cerchia ha un tipo ('lista' o 'clienti'), scelto quando si crea e poi fisso; il nome è unico per tipo.
-- Le regole di accesso restano quelle della 053: le cerchie le vede e le cambia solo chi le crea.
-- ============================================================

alter table public.cerchie add column if not exists tipo text not null default 'lista';
alter table public.cerchie drop constraint if exists cerchie_tipo_check;
alter table public.cerchie add constraint cerchie_tipo_check check (tipo in ('lista', 'clienti'));

drop index if exists public.cerchie_nome_unico;
create unique index if not exists cerchie_nome_unico on public.cerchie (proprietario, tipo, lower(btrim(nome)));

-- il tipo si sceglie solo creando la cerchia (si rinomina solo il nome)
grant insert (id, nome, tipo) on public.cerchie to authenticated;

-- ============================================================
-- Growup Team — 055: i contatti si cancellano 24 mesi dopo l'ultimo passo (3 novembre 2026, scelte di Stefano)
-- Lista, Target e Clienti: ogni persona si cancella da sola 24 mesi dopo l'ultima cosa fatta su di lei. Conta la più
-- recente tra: inserimento, modifica, passo, ordine (scelta A: chi compra resta). Ogni nuovo passo fa ripartire i 24 mesi.
-- 30 giorni prima l'app avvisa chi l'ha inserita (contatti_in_scadenza): basta un passo per tenerla.
-- Con la persona si cancellano i suoi passi, ordini, cerchie e inviti del Target; i numeri già contati restano
-- (come quando la si toglie a mano). Gli inviti del Target senza persona seguono la stessa regola.
-- La cancellazione la fa solo il server, ogni notte (055b, pg_cron). Solo aggiunte e "create or replace": nessun drop.
-- ============================================================

-- ---- Quando si cancella ogni persona (per tutti: la usano solo le due funzioni qui sotto) ----
create or replace function public.contatti_scadenze()
returns table (persona_id uuid, proprietario uuid, ultima timestamptz, si_cancella_il timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.proprietario, u.ultima, u.ultima + interval '24 months'
    from public.persone p
    cross join lateral (
      select least(now(), greatest(
               p.creato_il, p.aggiornato_il,
               (select max(greatest(s.creato_il, s.data::timestamptz)) from public.passi s where s.persona_id = p.id),
               (select max(greatest(o.creato_il, o.data::timestamptz)) from public.ordini o where o.persona_id = p.id)
             )) as ultima
    ) u
$$;
revoke execute on function public.contatti_scadenze() from public, anon, authenticated;

-- ---- Per l'app: le MIE persone che si cancellano entro 30 giorni ----
create or replace function public.contatti_in_scadenza()
returns table (persona_id uuid, si_cancella_il date)
language sql
stable
security definer
set search_path = public
as $$
  select c.persona_id, (c.si_cancella_il at time zone 'Europe/Rome')::date
    from public.contatti_scadenze() c
   where public.my_partner_id() is not null
     and c.proprietario = public.my_partner_id()
     and c.si_cancella_il <= now() + interval '30 days'
   order by c.si_cancella_il
$$;
revoke execute on function public.contatti_in_scadenza() from public, anon;
grant execute on function public.contatti_in_scadenza() to authenticated;

-- ---- Il controllo di ogni notte: 24 mesi senza niente → si cancella ----
create or replace function public.pulisci_contatti_scaduti()
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  ids uuid[];
begin
  select coalesce(array_agg(persona_id), '{}') into ids
    from public.contatti_scadenze() where si_cancella_il <= now();
  delete from public.inviti_target where persona_id = any(ids);
  delete from public.persone where id = any(ids);
  -- inviti del Target mai collegati a una persona: 24 mesi dalla creazione o dall'ultima risposta
  delete from public.inviti_target
   where persona_id is null and greatest(creato_il, coalesce(risposto_il, creato_il)) <= now() - interval '24 months';
  return coalesce(array_length(ids, 1), 0);
end;
$$;
revoke execute on function public.pulisci_contatti_scaduti() from public, anon, authenticated;

-- ============================================================
-- Growup Team — 056: i nuovi iscritti del mese dalla data di ingresso della mappa (4 novembre 2026, scelta di Stefano)
-- Nella tabella Stabilità (Verifica) e nell'Analisi, «Nuovi iscritti nel gruppo» di un mese sono le persone del mio
-- gruppo che hanno iniziato in quel mese solare secondo la «Data di ingresso» delle mappe importate (044b: la mappa fa
-- fede e sostituisce la data scritta all'ingresso). Ognuno conta una volta sola, anche se nel mese si importa più volte,
-- e conta anche chi è arrivato con il primo import. Prima si contava chi compariva per la prima volta in una mappa
-- (in_mappa_dal), così il primo import non portava nuovi e chi era già entrato restava fuori.
-- Conta solo chi è in almeno una mappa importata: chi è entrato con un link e non è ancora nella mappa no.
-- «I tuoi nuovi iscritti» (entrati con il mio link, invitato_il) non cambia. Solo "create or replace": nessun drop.
-- ============================================================

create or replace function public.guida_conteggi(p_mese date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  m  date := date_trunc('month', p_mese)::date;
  f  timestamptz;
  t  timestamptz;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  f := m::timestamp at time zone 'Europe/Rome';
  t := (m + interval '1 month')::timestamp at time zone 'Europe/Rome';
  return jsonb_build_object(
    'personali', (select count(*) from public.partners p where p.invitato_da = io and p.invitato_il >= f and p.invitato_il < t),
    'nuovi_gruppo', (select count(*) from public.partners p
                      where p.data_iscrizione >= m and p.data_iscrizione < (m + interval '1 month')::date
                        and p.id <> io and public.vedo(p.id)
                        and exists (select 1 from public.numeri_mese n where n.partner_id = p.id)),
    'oltre_200', (select count(*) from public.numeri_mese n where n.mese = m and n.vpp > 200 and public.vedo(n.partner_id)),
    'con_mappa', exists (select 1 from public.numeri_mese n where n.mese = m and public.vedo(n.partner_id))
  );
end;
$$;
revoke execute on function public.guida_conteggi(date) from public, anon, authenticated;
grant execute on function public.guida_conteggi(date) to authenticated;

/* L'analisi di una persona che vedo (o di me): come in 037, con i nuovi nel gruppo dalla data di ingresso della mappa */
create or replace function public.analisi_persona(p_partner uuid)
returns table (mese date, vpp numeric, vpg numeric, percentuale int, linee jsonb,
               personali int, nuovi_gruppo int, oltre_200 int)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io  uuid := public.my_partner_id();
  ora date := date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.vedo(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return query
  with recursive giu(id) as (
    select p_partner
    union all
    select p.id from public.partners p join giu on p.sponsor_id = giu.id
  ),
  mesi(m) as (
    select generate_series(public.inizio_py(ora), ora, interval '1 month')::date
  )
  select x.m, n.vpp, n.vpg, n.percentuale,
         coalesce((select jsonb_agg(jsonb_build_object(
                     'codice', l->>'codice',
                     'nome', (select q.nome from public.partners q where q.codice_amway = l->>'codice' limit 1),
                     'vpg', (l->>'vpg')::numeric,
                     'percentuale', (select nl.percentuale from public.numeri_mese nl
                                      join public.partners q on q.id = nl.partner_id
                                     where q.codice_amway = l->>'codice' and nl.mese = x.m limit 1)))
                     from jsonb_array_elements(case when n.linee is null then '[]'::jsonb else n.linee end) l), '[]'::jsonb),
         (select count(*)::int from public.partners p where p.invitato_da = p_partner
            and p.invitato_il >= x.m::timestamp at time zone 'Europe/Rome'
            and p.invitato_il < (x.m + interval '1 month')::timestamp at time zone 'Europe/Rome'),
         (select count(*)::int from public.partners p join giu on giu.id = p.id where p.id <> p_partner
            and p.data_iscrizione >= x.m and p.data_iscrizione < (x.m + interval '1 month')::date
            and exists (select 1 from public.numeri_mese q where q.partner_id = p.id)),
         (select count(*)::int from public.numeri_mese q join giu on giu.id = q.partner_id where q.mese = x.m and q.vpp > 200)
    from mesi x
    left join public.numeri_mese n on n.partner_id = p_partner and n.mese = x.m
   order by x.m;
end;
$$;
revoke execute on function public.analisi_persona(uuid) from public, anon, authenticated;
grant execute on function public.analisi_persona(uuid) to authenticated;

-- ============================================================
-- Growup Team — 057: l'agenda di Lista e Clienti (4 novembre 2026, consegna 4 del piano «nuova Io»)
-- Decisioni di Stefano (tavola «Growup · pagina Io, prove», PIANO_IO.md): su ogni riga di Lista e Clienti un'icona
-- calendario apre «In agenda · nome» con Per cosa, Quando, Ora (facoltativa, avviso 30 minuti prima come in 040), Come e
-- Nota. Il giorno scelto la persona entra nella lista di oggi. «Fatto» chiede com'è andata e solo la risposta segna il
-- passo. Giorno, ora e nota usano le colonne che ci sono già (prossima_data, prossima_ora, prossima_nota); qui si
-- aggiungono soltanto «per cosa» e «come», con i valori ammessi. Nessuna tabella nuova, nessun drop, nessun dato toccato.
-- ============================================================

alter table public.persone add column if not exists prossima_per text
  check (prossima_per in ('contatto', 'contatto_persona', 'fissare_piano', 'piano', 'followup',
                          'consegna', 'riordino', 'come_trovato', 'far_provare', 'auguri', 'altro'));
alter table public.persone add column if not exists prossima_come text
  check (prossima_come in ('telefono', 'whatsapp', 'persona'));

-- come le altre colonne della prossima cosa: le scrive solo chi ha la persona (RLS di persone, invariata)
grant insert (prossima_per, prossima_come), update (prossima_per, prossima_come) on public.persone to authenticated;

-- ============================================================
-- Growup Team — 058: il punto con l'upline e la fonte dei nomi nuovi (4 novembre 2026, consegna 6 del piano «nuova Io»)
-- Decisioni di Stefano: chi è iscritto da più di 30 giorni (avviato) vede «Per iniziare»: il suo perché, il punto con la
-- sua upline (generico: sceglie lui con chi farlo, si segna solo il giorno e quando è fatto) e l'import della mappa se ha
-- un gruppo. Quando aggiunge un nome alla Lista sceglie la fonte (Conoscenza, Dal vivo, Social), facoltativa; nel
-- cruscotto vede i nomi nuovi della settimana, senza obiettivo.
-- Il punto con l'upline lo scrive solo il partner stesso (policy partners_modifico_me: solo la propria riga); la fonte
-- sta sulla persona della Lista, che resta solo di chi l'ha scritta (RLS di persone, invariata).
-- Solo colonne nuove con i valori ammessi: nessuna tabella nuova, nessun drop, nessun dato toccato.
-- ============================================================

alter table public.partners add column if not exists punto_upline date
  check (punto_upline is null or punto_upline between date '2020-01-01' and date '2100-01-01');
alter table public.partners add column if not exists punto_upline_fatto date
  check (punto_upline_fatto is null or punto_upline_fatto between date '2020-01-01' and date '2100-01-01');
grant select (punto_upline, punto_upline_fatto), update (punto_upline, punto_upline_fatto) on public.partners to authenticated;

alter table public.persone add column if not exists fonte text check (fonte in ('conoscenza', 'dal_vivo', 'social'));
grant insert (fonte), update (fonte) on public.persone to authenticated;

-- ============================================================
-- Growup Team — 059: il percorso di partenza dei nuovi (4 novembre 2026, consegna 7 del piano «nuova Io»)
-- Decisioni di Stefano: chi entra nell'app da nuovo (iscritto da 30 giorni o meno) segue il percorso in 5 fasi
-- (Il mio perché, Partenza con lo sponsor, Il primo ordine, I due binari, Via!) finché non lo finisce, anche oltre i
-- 30 giorni. Le fasi si spuntano dai dati che ci sono già; qui si aggiungono solo il giorno del primo incontro con lo
-- sponsor e quando la partenza è completata (la festa si vede una volta sola; nella consegna 8 lo vede lo sponsor).
-- Li scrive solo il partner stesso (policy partners_modifico_me: solo la propria riga); sponsor e upline li leggono.
-- Solo colonne nuove: nessuna tabella nuova, nessun drop, nessun dato toccato.
-- ============================================================

alter table public.partners add column if not exists incontro_sponsor date
  check (incontro_sponsor is null or incontro_sponsor between date '2020-01-01' and date '2100-01-01');
alter table public.partners add column if not exists partenza_completata_il timestamptz;
grant select (incontro_sponsor, partenza_completata_il), update (incontro_sponsor, partenza_completata_il) on public.partners to authenticated;

-- ============================================================
-- Growup Team — 060: lo sponsor e i suoi nuovi in partenza (4 novembre 2026, consegna 8 del piano «nuova Io»)
-- Decisioni di Stefano: nel Gruppo «I tuoi nuovi in partenza» mostra solo chi ho invitato io e usa l'app, finché non ha
-- finito (nuovi: fase N di 5; avviati: per iniziare). La × li toglie solo da lì, con Annulla, e tornano se riprendono
-- (se vanno avanti di fase). La scheda del nuovo mostra il percorso, solo numeri.
-- * partenze(p_partner): i numeri della partenza. Senza argomento: chi ho invitato io; con un partner: lui, se lo vedo.
--   Solo numeri e date: mai i nomi della Lista, mai il testo del perché (solo se c'è).
-- * partenza_tolti: chi ho tolto con la ×, con la fase in cui era; righe solo mie.
-- Nessun drop, nessun dato toccato.
-- ============================================================

/* chi ho invitato io (anche se è ancora «in attesa della mappa», fuori dalla struttura) */
create or replace function public.invitato_da_me(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.partners x where x.id = target and x.invitato_da = public.my_partner_id())
$$;
revoke execute on function public.invitato_da_me(uuid) from public, anon, authenticated;
grant execute on function public.invitato_da_me(uuid) to authenticated;

create table if not exists public.partenza_tolti (
  partner_id uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  nuovo_id   uuid not null references public.partners(id) on delete cascade,
  fase       int  not null check (fase between 1 and 5),
  tolto_il   timestamptz not null default now(),
  primary key (partner_id, nuovo_id)
);
alter table public.partenza_tolti enable row level security;
drop policy if exists partenza_tolti_mie on public.partenza_tolti;
create policy partenza_tolti_mie on public.partenza_tolti for all to authenticated
  using (partner_id = public.my_partner_id())
  with check (partner_id = public.my_partner_id()
              and (public.vedo(nuovo_id) or public.invitato_da_me(nuovo_id)));
revoke all on public.partenza_tolti from public, anon, authenticated;
grant select, delete on public.partenza_tolti to authenticated;
grant insert (nuovo_id, fase), update (fase, tolto_il) on public.partenza_tolti to authenticated;

create or replace function public.partenze(p_partner uuid default null)
returns table (id uuid, nome text, stato text, data_iscrizione date, ingresso date, incontro_sponsor date,
               partenza_completata_il timestamptz, punto_upline date, punto_upline_fatto date, ha_perche boolean,
               nomi_lista int, vp_dal_ingresso numeric, contatti int, invitati int, piani int, clienti int,
               ha_gruppo boolean, mappa_importata boolean, invitato_da_me boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  /* chi ho invitato lo vedo anche mentre è «in attesa della mappa» (ancora fuori dalla struttura) */
  if p_partner is not null and not public.vedo(p_partner) and not public.invitato_da_me(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return query
  select p.id, p.nome, p.stato, p.data_iscrizione,
         coalesce(p.privacy_accettata_il, p.creato_il)::date,
         p.incontro_sponsor, p.partenza_completata_il, p.punto_upline, p.punto_upline_fatto,
         exists (select 1 from public.obiettivi o where o.partner_id = p.id and length(btrim(coalesce(o.perche, ''))) > 0),
         (select count(*)::int from public.persone x where x.proprietario = p.id and x.esito is distinct from 'cliente'),
         (select coalesce(sum(a.vp), 0) from public.activities a where a.partner_id = p.id and a.tipo in ('ordine', 'rettifica')
            and a.data >= coalesce(p.data_iscrizione, '2000-01-01'::date)),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'contatto'),
         (select count(*)::int from public.passi s where s.proprietario = p.id and s.tipo = 'invito'),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'piano'),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'cliente'),
         exists (select 1 from public.partners f where f.sponsor_id = p.id),
         exists (select 1 from public.numeri_mese n where n.importato_da = p.id),
         p.invitato_da = io
    from public.partners p
   where p.stato <> 'gestito'
     and (case when p_partner is null then p.invitato_da = io else p.id = p_partner end);
end;
$$;
revoke execute on function public.partenze(uuid) from public, anon, authenticated;
grant execute on function public.partenze(uuid) to authenticated;

-- ============================================================
-- Growup Team — 061: «Chiuso senza risposta» (4 novembre 2026, «Da riprendere»)
-- Decisioni di Stefano: un contatto avviato fermo da 14 giorni va in «Da riprendere» (lo calcola l'app dai passi).
-- Dalla scheda si può chiudere con un esito nuovo, «Chiuso senza risposta», separato dai «No» veri (non conta tra i
-- no). I promemoria («Ricordamelo tra 30 giorni», «Te lo ricordo tra 6 mesi») usano l'agenda che c'è già (057).
-- Qui solo il valore nuovo dell'esito, su persone e passi. Nessun drop di tabelle, nessun dato toccato.
-- ============================================================

alter table public.persone drop constraint if exists persone_esito_check;
alter table public.persone add constraint persone_esito_check
  check (esito in ('partner', 'cliente', 'non_ora', 'no', 'senza_risposta'));

alter table public.passi drop constraint if exists passi_esito_check;
alter table public.passi add constraint passi_esito_check
  check (esito in ('partner', 'cliente', 'non_ora', 'no', 'senza_risposta'));

-- ============================================================
-- Growup Team — 062: il campo «Social» delle persone (9 novembre 2026)
-- Decisioni di Stefano: nella scheda di un nome (Lista e clienti) il telefono e il social stanno in due campi separati:
-- «Telefono» resta nella colonna contatto (i valori già salvati restano dove sono), il social (es. @nome su Instagram)
-- va nella colonna nuova social, facoltativa, al massimo 80 caratteri.
-- Nessuna policy nuova: vale persone_mie (solo chi ha scritto la persona la legge e la modifica). Il social non entra in
-- nessuna funzione che l'upline può leggere (numeri_persone conta soltanto; copia_dati non contiene le persone).
-- Solo una colonna nuova: nessuna tabella nuova, nessun drop, nessun dato toccato.
-- ============================================================

alter table public.persone add column if not exists social text check (length(social) <= 80);
grant insert (social), update (social) on public.persone to authenticated;

-- ============================================================
-- Growup Team — 063: i VP solo dalla mappa Amway, e più bozze d'ordine (10 novembre 2026)
-- Decisioni di Stefano:
-- * I VP dell'app (personali, di gruppo, linee, percentuale; per me e per tutti, anche per chi non ha l'app) sono solo
--   quelli ufficiali delle mappe Amway importate (numeri_mese: per ogni persona e mese la mappa che vale, con le regole
--   di ordine della 051). Nessun ordine, bozza o correzione scritta a mano cambia più i VP.
-- * Senza la mappa del mese i VP non sono disponibili: le funzioni danno null («nessuna mappa di …»), mai uno zero.
-- * Gli ordini e le rettifiche già registrati restano nel database e nel diario, ma non contano più; non se ne
--   scrivono di nuovi.
-- * I mesi già chiusi: lo storico mostra i numeri della mappa di quel mese; i totali congelati restano nel database.
--   Da ora si congelano solo i numeri di chi ha la mappa del mese.
-- * Le bozze d'ordine: anche più di una, con un nome (facoltativo, max 60) e un cliente collegato (facoltativo, solo
--   persone mie). Confermata, la bozza va nello storico «I miei ordini» senza VP; se ha un cliente, l'ordine entra anche
--   nella sua scheda. Nessun limite di mese chiuso sulla data (solo: non nel futuro).
-- * Il primo ordine di un nuovo (partenze): i VP della prima mappa, dal mese di iscrizione, che ne mostra (> 0).
-- * La notifica del mattino «mancano X VP» la calcola il database dalla mappa del mese, con la sua data.
-- Solo "create or replace", "alter", colonne e indici nuovi: nessun dato cancellato. L'unico drop è l'indice che
-- permetteva una sola bozza (lo chiede Stefano).
-- ============================================================

-- ---- I numeri del mese: solo dalla mappa ----
-- Per ogni persona della struttura visibile da p_radice: i numeri della mappa del mese (null senza mappa).
-- p_chi resta per compatibilità con le chiamate di prima (non cambia più niente).
create or replace function public.calcola_mese(p_mese date, p_radice uuid, p_chi uuid)
returns table (partner_id uuid, sponsor_id uuid, vp_personali numeric, vp_gruppo numeric,
               linee_attive int, percentuale int, qualifica text)
language sql
stable
security definer
set search_path = public
as $$
  with recursive
  tutto(id, visibile, sponsor_visibile) as (
    select p.id, true, null::uuid from public.partners p where p.id = p_radice
    union all
    select p.id, (p.stato = 'gestito' or p.confermato_il is not null or p.is_admin),
           case when t.visibile then t.id else t.sponsor_visibile end
    from public.partners p join tutto t on p.sponsor_id = t.id
  ),
  albero(id, sponsor_id) as (
    select id, sponsor_visibile from tutto where visibile
  ),
  soglia as (
    select coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100) as v
  )
  select a.id, a.sponsor_id, n.vpp, n.vpg,
         case when n.partner_id is null then null
              else (select count(*)::int from jsonb_array_elements(n.linee) l, soglia where (l->>'vpg')::numeric >= soglia.v) end,
         case when n.partner_id is null then null
              else coalesce(n.percentuale, (select max(l.percentuale) from public.percent_levels l where l.vp_gruppo <= n.vpg)) end,
         case when n.partner_id is null then null else public.qualifica_report(n.vpp, n.vpg, n.linee) end
  from albero a
  left join public.numeri_mese n on n.partner_id = a.id and n.mese = date_trunc('month', p_mese)::date
$$;

-- Il riepilogo di un mese (anche già chiuso): la mia struttura di oggi con i numeri della mappa di quel mese.
-- «chiuso» dice se il mese è già stato congelato per me.
create or replace function public.riepilogo_mese(p_mese date)
returns table (partner_id uuid, sponsor_id uuid, vp_personali numeric, vp_gruppo numeric,
               linee_attive int, percentuale int, qualifica text, chiuso boolean,
               da_report boolean, linee_report jsonb, linee_nascoste boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io     uuid := public.my_partner_id();
  m      date := date_trunc('month', p_mese)::date;
  chiuso boolean;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  chiuso := exists (select 1 from public.monthly_totals t where t.visto_da = io and t.mese = m);
  return query
    select c.partner_id, c.sponsor_id, c.vp_personali, c.vp_gruppo, c.linee_attive, c.percentuale, c.qualifica,
           chiuso, n.partner_id is not null, n.linee, coalesce(n.linee_nascoste, false)
      from public.calcola_mese(m, io, io) c
      left join public.numeri_mese n on n.partner_id = c.partner_id and n.mese = m;
end;
$$;

-- Il congelamento del mese (il giorno 5): solo i numeri di chi ha la mappa di quel mese.
create or replace function public.chiudi_mese(p_mese date)
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  m date := date_trunc('month', p_mese)::date;
  n int;
begin
  insert into public.monthly_totals (visto_da, partner_id, mese, vp_personali, vp_gruppo, linee_attive, percentuale, qualifica)
  select v.id, c.partner_id, m, c.vp_personali, c.vp_gruppo, c.linee_attive, c.percentuale, c.qualifica
    from public.partners v
    cross join lateral public.calcola_mese(m, v.id, v.id) c
   where v.stato <> 'gestito' and c.vp_personali is not null
  on conflict (visto_da, partner_id, mese) do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- ---- Niente più ordini e rettifiche scritti a mano: il database non li accetta (quelli vecchi restano) ----
alter policy activities_inserisco_mie on public.activities
  with check ((((partner_id = (select public.my_partner_id())) OR posso_gestire(partner_id)))
              and tipo <> all (array['ordine'::text, 'rettifica'::text]));
alter policy activities_modifico_mie on public.activities
  using (((partner_id = (select public.my_partner_id())) OR posso_gestire(partner_id)))
  with check ((((partner_id = (select public.my_partner_id())) OR posso_gestire(partner_id)))
              and tipo <> all (array['ordine'::text, 'rettifica'::text]));

-- ---- Il primo ordine di un nuovo: dalla mappa ----
-- vp_dal_ingresso: i VP personali della prima mappa (dal mese di iscrizione) che ne mostra; null finché non c'è.
create or replace function public.partenze(p_partner uuid default null)
returns table (id uuid, nome text, stato text, data_iscrizione date, ingresso date, incontro_sponsor date,
               partenza_completata_il timestamptz, punto_upline date, punto_upline_fatto date, ha_perche boolean,
               nomi_lista int, vp_dal_ingresso numeric, contatti int, invitati int, piani int, clienti int,
               ha_gruppo boolean, mappa_importata boolean, invitato_da_me boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  /* chi ho invitato lo vedo anche mentre è «in attesa della mappa» (ancora fuori dalla struttura) */
  if p_partner is not null and not public.vedo(p_partner) and not public.invitato_da_me(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return query
  select p.id, p.nome, p.stato, p.data_iscrizione,
         coalesce(p.privacy_accettata_il, p.creato_il)::date,
         p.incontro_sponsor, p.partenza_completata_il, p.punto_upline, p.punto_upline_fatto,
         exists (select 1 from public.obiettivi o where o.partner_id = p.id and length(btrim(coalesce(o.perche, ''))) > 0),
         (select count(*)::int from public.persone x where x.proprietario = p.id and x.esito is distinct from 'cliente'),
         (select n.vpp from public.numeri_mese n
           where n.partner_id = p.id and n.vpp > 0
             and n.mese >= date_trunc('month', coalesce(p.data_iscrizione, '2000-01-01'::date))::date
           order by n.mese limit 1),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'contatto'),
         (select count(*)::int from public.passi s where s.proprietario = p.id and s.tipo = 'invito'),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'piano'),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'cliente'),
         exists (select 1 from public.partners f where f.sponsor_id = p.id),
         exists (select 1 from public.numeri_mese n where n.importato_da = p.id),
         p.invitato_da = io
    from public.partners p
   where p.stato <> 'gestito'
     and (case when p_partner is null then p.invitato_da = io else p.id = p_partner end);
end;
$$;
revoke execute on function public.partenze(uuid) from public, anon, authenticated;
grant execute on function public.partenze(uuid) to authenticated;

-- ---- Più bozze d'ordine, con un nome e un cliente ----
drop index if exists public.ordini_personali_una_bozza;
alter table public.ordini_personali add column if not exists nome text check (length(nome) between 1 and 60);
alter table public.ordini_personali add column if not exists persona_id uuid references public.persone(id) on delete set null;
alter table public.ordini_personali add column if not exists ordine_cliente_id uuid references public.ordini(id) on delete set null;
create index if not exists ordini_personali_persona_idx on public.ordini_personali (persona_id);
create index if not exists ordini_personali_ordine_cliente_idx on public.ordini_personali (ordine_cliente_id);

/* la persona collegata a una bozza è sempre una mia persona */
create or replace function public.persona_mia(p_persona uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_persona is null
      or exists (select 1 from public.persone x where x.id = p_persona and x.proprietario = public.my_partner_id())
$$;
revoke execute on function public.persona_mia(uuid) from public, anon, authenticated;
grant execute on function public.persona_mia(uuid) to authenticated;

grant insert (nome, persona_id), update (nome, persona_id) on public.ordini_personali to authenticated;
alter policy ordini_personali_creo on public.ordini_personali
  with check (proprietario = public.my_partner_id() and stato = 'bozza' and public.persona_mia(persona_id));
drop policy if exists ordini_personali_cambio on public.ordini_personali;
create policy ordini_personali_cambio on public.ordini_personali for update to authenticated
  using (proprietario = public.my_partner_id() and stato = 'bozza')
  with check (proprietario = public.my_partner_id() and stato = 'bozza' and public.persona_mia(persona_id));

/* confermo la mia bozza: passa nello storico con la data, senza VP nel mese; con un cliente, l'ordine entra anche
   nella sua scheda (con i prodotti), come gli ordini dei clienti fatti da me */
create or replace function public.conferma_ordine(p_ordine uuid, p_data date)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io   uuid := public.my_partner_id();
  o    public.ordini_personali;
  d    date := coalesce(p_data, (now() at time zone 'Europe/Rome')::date);
  tot  numeric;
  oc   uuid;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into o from public.ordini_personali where id = p_ordine and proprietario = io and stato = 'bozza' for update;
  if o.id is null then
    raise exception 'non_autorizzato';
  end if;
  if not exists (select 1 from public.righe_ordine_personale where ordine_id = o.id) then
    raise exception 'ordine_vuoto';
  end if;
  if d < date '2020-01-01' or d > (now() at time zone 'Europe/Rome')::date then
    raise exception 'data_non_valida';
  end if;
  select round(coalesce(sum(coalesce(r.vp, 0) * r.quantita), 0), 2) into tot
    from public.righe_ordine_personale r where r.ordine_id = o.id;
  if o.persona_id is not null
     and exists (select 1 from public.persone x where x.id = o.persona_id and x.proprietario = io) then
    insert into public.ordini (proprietario, persona_id, data, modo, vp)
    values (io, o.persona_id, d, 'io', least(tot, 100000)) returning id into oc;
    insert into public.righe_ordine (ordine_id, proprietario, codice, nome, quantita, prezzo, prezzo_partner, vp)
    select oc, io, r.codice, r.nome, r.quantita, r.prezzo_cliente, r.prezzo_partner, r.vp
      from public.righe_ordine_personale r where r.ordine_id = o.id;
  end if;
  update public.ordini_personali
     set stato = 'confermato', data = d, vp = tot, confermato_il = now(), ordine_cliente_id = oc
   where id = o.id returning * into o;
  return to_jsonb(o);
end;
$$;
revoke execute on function public.conferma_ordine(uuid, date) from public, anon, authenticated;
grant execute on function public.conferma_ordine(uuid, date) to authenticated;

-- ---- La notifica del mattino: «mancano X VP» dalla mappa del mese, con la sua data ----
create or replace function public.notifiche_da_inviare(p_ora timestamptz default now())
returns table (telefono_id uuid, partner_id uuid, chiave text, endpoint text, p256dh text, auth text,
               titolo text, corpo text, url text)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  locale    timestamp := p_ora at time zone 'Europe/Rome';
  oggi      date := locale::date;
  chiusura  int := coalesce((select (valore #>> '{}')::int from public.settings where chiave = 'chiusura_mese_giorno'), 5);
  mesi      text[] := array['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre',
                            'novembre','dicembre'];
  fine_mese date := (date_trunc('month', oggi) + interval '1 month - 1 day')::date;
begin
  /* il riepilogo del mattino: dalle 8:30 alle 8:44 */
  if locale::time >= time '08:30' and locale::time < time '08:45' then
    return query
    with chi as (
      select distinct t.partner_id as id from public.notifiche_telefoni t
       where not exists (select 1 from public.notifiche_inviate i
                          where i.partner_id = t.partner_id and i.chiave = 'mattino-' || oggi)
    ),
    vp as (
      select c.id,
             g.obiettivo_vp - n.vpp as manca,
             (n.dati_al at time zone 'Europe/Rome')::date as mappa_del
        from chi c
        join public.numeri_mese n on n.partner_id = c.id and n.mese = date_trunc('month', oggi)::date
        join public.monthly_goals g on g.partner_id = c.id and g.mese = date_trunc('month', oggi)::date
    ),
    parti as (
      select c.id,
             array_remove(array[
               case when coalesce(pv.persone, 0) = 1 then '1 persona da risentire'
                    when coalesce(pv.persone, 0) > 1 then pv.persone || ' persone da risentire' end,
               case when coalesce(pv.clienti, 0) = 1 then '1 cliente da sentire'
                    when coalesce(pv.clienti, 0) > 1 then pv.clienti || ' clienti da sentire' end,
               case when pv.seguimi then 'le azioni del Seguimi sono pronte' end,
               case when coalesce(v.manca, 0) > 0 and oggi > fine_mese - 5
                    then 'mancano ' || replace(rtrim(to_char(v.manca, 'FM999990.99'), '.'), '.', ',')
                         || ' VP al tuo obiettivo (mappa '
                         || case extract(day from v.mappa_del)::int when 1 then 'del 1°' when 8 then 'dell''8' when 11 then 'dell''11'
                                 else 'del ' || extract(day from v.mappa_del)::int end
                         || ' ' || mesi[extract(month from v.mappa_del)::int] || ')' end,
               case when exists (select 1 from public.partners f where f.sponsor_id = c.id)
                     and exists (select 1 from public.numeri_mese n where n.importato_da = c.id)
                     and (select max(n.dati_al) from public.numeri_mese n where n.partner_id = c.id)
                         < p_ora - interval '7 days'
                    then 'il report mappe ha ' || (oggi - (select max(n.dati_al) from public.numeri_mese n
                                                             where n.partner_id = c.id)::date) || ' giorni' end,
               case when extract(day from oggi) <= chiusura
                    then 'il mese di ' || mesi[extract(month from oggi - interval '1 month')::int]
                         || ' si chiude il ' || chiusura end
             ], null) as p
        from chi c
        left join public.notifiche_previste pv on pv.partner_id = c.id and pv.giorno = oggi
        left join vp v on v.id = c.id
    )
    select t.id, t.partner_id, 'mattino-' || oggi, t.endpoint, t.p256dh, t.auth,
           'Growup · oggi', array_to_string(x.p, ' · '), './'
      from parti x join public.notifiche_telefoni t on t.partner_id = x.id
     where cardinality(x.p) > 0
     order by t.partner_id;
  end if;
  /* 040: l'avviso del prossimo passo con l'ora, 30 minuti prima (finestra di 15 minuti come il pianificatore) */
  return query
  select t.id, t.partner_id, 'passo-' || p.id || '-' || p.prossima_data || '-' || to_char(p.prossima_ora, 'HH24:MI'),
         t.endpoint, t.p256dh, t.auth,
         'Growup · alle ' || to_char(p.prossima_ora, 'HH24:MI'),
         case when p.esito = 'cliente' then 'Hai un passo da fare con un tuo cliente. Tocca per aprire la sua scheda.'
              else 'Hai un passo da fare con una persona della tua Lista. Tocca per aprire la sua scheda.' end,
         './?persona=' || p.id
    from public.persone p
    join public.notifiche_telefoni t on t.partner_id = p.proprietario
   where p.prossima_data = oggi and p.prossima_ora is not null
     and (oggi + p.prossima_ora) >  locale + interval '25 minutes'
     and (oggi + p.prossima_ora) <= locale + interval '40 minutes'
     and not exists (select 1 from public.notifiche_inviate i where i.partner_id = p.proprietario
                      and i.chiave = 'passo-' || p.id || '-' || p.prossima_data || '-' || to_char(p.prossima_ora, 'HH24:MI'))
   order by t.partner_id;
  /* 041: gli avvisi degli eventi (inviti usati, persone messe al loro posto), al primo giro dopo l'evento */
  return query
  select t.id, t.partner_id, 'evento-' || e.chiave, t.endpoint, t.p256dh, t.auth, e.titolo, e.corpo, e.url
    from public.notifiche_eventi e
    join public.notifiche_telefoni t on t.partner_id = e.partner_id
   where e.creato_il > p_ora - interval '2 days'
     and not exists (select 1 from public.notifiche_inviate i where i.partner_id = e.partner_id
                      and i.chiave = 'evento-' || e.chiave)
   order by t.partner_id;
end;
$$;
revoke execute on function public.notifiche_da_inviare(timestamptz) from public, anon, authenticated;
grant execute on function public.notifiche_da_inviare(timestamptz) to service_role;

-- ============================================================
-- Growup Team — 064: il primo ordine in attesa della mappa, visto dallo sponsor (13 novembre 2026)
-- Scelta di Stefano: il primo ordine confermato che la mappa non mostra ancora non ferma il percorso del nuovo; lo
-- sponsor in «I tuoi nuovi in partenza» vede la stessa fase e lo stesso «!».
-- Gli ordini del nuovo restano privati (RLS di ordini_personali): questa funzione dice soltanto QUALI nuovi hanno un
-- ordine confermato (senza cliente, dalla data di iscrizione) che nessuna mappa, dal mese di iscrizione, mostra ancora.
-- Né VP, né prodotti, né date. Stesse regole di partenze(): i nuovi che ho invitato, oppure uno solo che vedo o che ho
-- invitato (la scheda).
-- Solo aggiunte: una funzione nuova, nessuna tabella o dato toccato, nessun drop.
-- ============================================================

create or replace function public.ordini_in_attesa(p_partner uuid default null)
returns table (id uuid)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if p_partner is not null and not public.vedo(p_partner) and not public.invitato_da_me(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return query
  select p.id
    from public.partners p
   where p.stato <> 'gestito'
     and (case when p_partner is null then p.invitato_da = io else p.id = p_partner end)
     and exists (select 1 from public.ordini_personali o
                  where o.proprietario = p.id and o.stato = 'confermato' and o.persona_id is null
                    and o.data >= coalesce(p.data_iscrizione, '2000-01-01'::date))
     and not exists (select 1 from public.numeri_mese n
                      where n.partner_id = p.id and n.vpp > 0
                        and n.mese >= date_trunc('month', coalesce(p.data_iscrizione, '2000-01-01'::date))::date);
end;
$$;
revoke execute on function public.ordini_in_attesa(uuid) from public, anon, authenticated;
grant execute on function public.ordini_in_attesa(uuid) to authenticated;

-- ============================================================
-- Growup Team — 065: l'avviso allo sponsor quando il nuovo chiude una fase del percorso (13 novembre 2026)
-- Scelte di Stefano:
-- * Una notifica quando il nuovo chiude la fase 2 (incontro fissato e 30 nomi nella Lista), la fase 3 (primo ordine nella
--   mappa) e la fase 4 (primo piano e primo cliente). Ogni fase da sola, in qualunque ordine; una volta sola per fase.
-- * La ricevono chi l'ha invitato e, se lo sponsor reale è un altro e usa l'app, anche lui: la regola degli avvisi di oggi
--   (public.avvisa, notifiche_eventi, partners_avvisi della 041). Senza nomi.
-- * Parte dal server, anche se il nuovo non apre l'app (il primo ordine arriva con l'import di un upline).
-- * Nei trigger, se la persona non è un nuovo nel percorso non ancora finito, si esce subito. Per la mappa il controllo
--   parte una volta sola per import, alla fine di importa_mappa e di salva_mese_passato (non una volta per riga).
-- * Toccando la notifica si apre la scheda della persona: l'indirizzo è «./?partner=<id interno>» (mai nome o codice
--   Amway). Vale anche per gli avvisi che c'erano già («è entrata in Growup», «è ora al suo posto nella mappa»).
-- Solo aggiunte: funzioni, trigger e un indice nuovi; importa_mappa e salva_mese_passato sono quelle di prima (052 e 033)
-- con una riga in più alla fine. Nessuna tabella nuova, nessun dato cancellato o cambiato, nessun oggetto esistente tolto
-- (i «drop trigger if exists» riguardano solo i trigger nuovi e servono a poterla rilanciare).
-- ============================================================

-- ---- Chi è un nuovo nel percorso di partenza (come percorsoAttivo() nell'app) ----
-- usa l'app, non ha finito la partenza, ed è entrato entro 30 giorni dalla data di iscrizione
create or replace function public.in_percorso(p public.partners)
returns boolean
language sql
stable
set search_path = public
as $$
  select p.stato <> 'gestito' and p.partenza_completata_il is null and p.data_iscrizione is not null
     and coalesce(p.privacy_accettata_il, p.creato_il)::date - p.data_iscrizione <= 30
$$;

-- ---- L'indirizzo della notifica: la scheda della persona di cui si parla ----
-- Gli avvisi su una persona hanno la chiave «<tipo>-<id>»: l'indirizzo diventa «./?partner=<id>» (solo l'id interno).
create or replace function public.notifiche_eventi_link()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.url = './' and new.chiave ~ '^(entrato|al-posto|fase[234])-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    new.url := './?partner=' || substring(new.chiave from '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');
  end if;
  return new;
end;
$$;
drop trigger if exists notifiche_eventi_link on public.notifiche_eventi;
create trigger notifiche_eventi_link before insert on public.notifiche_eventi
  for each row execute function public.notifiche_eventi_link();
-- «la fase è già stata annunciata?» si cerca per chiave
create index if not exists notifiche_eventi_chiave_idx on public.notifiche_eventi (chiave);

-- ---- Gli avvisi delle fasi di un nuovo ----
create or replace function public.avvisa_fasi_partenza(p_partner uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  p     public.partners;
  chi   uuid;
  sopra uuid;
  f     text;
  cosa  text;
begin
  select * into p from public.partners where id = p_partner;
  if not found or not public.in_percorso(p) then
    return;   -- non è un nuovo nel percorso: niente da fare
  end if;
  -- chi ha invitato: dall'invito usato (041) o, per chi è entrato prima, da invitato_da (035); lo sponsor reale se è un
  -- altro e usa l'app (come partners_avvisi)
  chi := coalesce((select i.creato_da from public.inviti i where i.usato_da = p.id order by i.usato_il desc limit 1), p.invitato_da);
  sopra := case when p.sponsor_id is distinct from chi
                 and exists (select 1 from public.partners s where s.id = p.sponsor_id and s.stato <> 'gestito')
                then p.sponsor_id end;
  foreach f in array array['2', '3', '4'] loop
    -- una volta sola per fase: se è già stata annunciata (a chiunque) non si ripete, nemmeno a un nuovo sponsor
    continue when exists (select 1 from public.notifiche_eventi e where e.chiave = 'fase' || f || '-' || p.id);
    if f = '2' then
      continue when p.incontro_sponsor is null
        or (select count(*) from public.persone x where x.proprietario = p.id and x.esito is distinct from 'cliente') < 30;
      cosa := 'ha fissato il primo incontro con il suo sponsor e scritto 30 nomi nella Lista.';
    elsif f = '3' then
      continue when not exists (select 1 from public.numeri_mese n
                                 where n.partner_id = p.id and n.vpp > 0
                                   and n.mese >= date_trunc('month', p.data_iscrizione)::date);
      cosa := 'ha fatto il primo ordine: è il momento di un complimento.';
    else
      continue when not exists (select 1 from public.activities a where a.partner_id = p.id and a.tipo = 'piano')
                 or not exists (select 1 from public.activities a where a.partner_id = p.id and a.tipo = 'cliente');
      cosa := 'ha mostrato il primo piano e ha il primo cliente: è il momento di un complimento.';
    end if;
    perform public.avvisa(chi, 'fase' || f || '-' || p.id, 'Una persona che hai invitato ' || cosa);
    if sopra is not null then
      perform public.avvisa(sopra, 'fase' || f || '-' || p.id, 'Un nuovo partner del tuo gruppo, sotto di te, ' || cosa);
    end if;
  end loop;
end;
$$;

-- ---- Fase 2: l'incontro fissato (una riga dei partner) ----
create or replace function public.fasi_da_partners()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.avvisa_fasi_partenza(new.id);
  return null;
end;
$$;
drop trigger if exists partners_fasi on public.partners;
create trigger partners_fasi after update of incontro_sponsor on public.partners
  for each row when (new.incontro_sponsor is not null and old.incontro_sponsor is distinct from new.incontro_sponsor
                     and new.partenza_completata_il is null and new.stato <> 'gestito')
  execute function public.fasi_da_partners();

-- ---- Fase 2: i nomi nella Lista (una volta per istruzione, anche con più nomi insieme) ----
create or replace function public.fasi_da_persone()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  x uuid;
begin
  for x in select distinct n.proprietario from nuove n join public.partners p on p.id = n.proprietario
            where n.esito is distinct from 'cliente' and public.in_percorso(p) loop
    perform public.avvisa_fasi_partenza(x);
  end loop;
  return null;
end;
$$;
drop trigger if exists persone_fasi on public.persone;
create trigger persone_fasi after insert on public.persone
  referencing new table as nuove for each statement execute function public.fasi_da_persone();

-- ---- Fase 4: il primo piano e il primo cliente (una volta per istruzione) ----
create or replace function public.fasi_da_activities()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  x uuid;
begin
  for x in select distinct n.partner_id from nuove n join public.partners p on p.id = n.partner_id
            where n.tipo in ('piano', 'cliente') and public.in_percorso(p) loop
    perform public.avvisa_fasi_partenza(x);
  end loop;
  return null;
end;
$$;
drop trigger if exists activities_fasi on public.activities;
create trigger activities_fasi after insert on public.activities
  referencing new table as nuove for each statement execute function public.fasi_da_activities();

-- ---- Fase 3: il primo ordine nella mappa, una volta per import ----
-- solo i nuovi nel percorso con una mappa (dal mese di iscrizione) che mostra dei VP e la fase 3 non ancora annunciata
create or replace function public.avvisa_primi_ordini()
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  x uuid;
begin
  for x in select p.id from public.partners p
            where p.partenza_completata_il is null and p.data_iscrizione is not null and p.stato <> 'gestito'
              and public.in_percorso(p)
              and exists (select 1 from public.numeri_mese n where n.partner_id = p.id and n.vpp > 0
                            and n.mese >= date_trunc('month', p.data_iscrizione)::date)
              and not exists (select 1 from public.notifiche_eventi e where e.chiave = 'fase3-' || p.id) loop
    perform public.avvisa_fasi_partenza(x);
  end loop;
exception when others then
  null;   -- un avviso che non parte non deve mai fermare l'import della mappa
end;
$$;

-- importa_mappa (052) e salva_mese_passato (033): le stesse, con la chiamata alla fine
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
  -- 065: una volta sola per import, alla fine
  perform public.avvisa_primi_ordini();
  return n;
end;
$$;

revoke execute on function public.in_percorso(public.partners), public.notifiche_eventi_link(), public.avvisa_fasi_partenza(uuid),
  public.fasi_da_partners(), public.fasi_da_persone(), public.fasi_da_activities(), public.avvisa_primi_ordini()
  from public, anon, authenticated;
revoke execute on function public.importa_mappa(date, timestamptz, jsonb, jsonb, text[], uuid[], text[]),
  public.salva_mese_passato(date, timestamptz, jsonb, jsonb) from public, anon;
grant execute on function public.importa_mappa(date, timestamptz, jsonb, jsonb, text[], uuid[], text[]),
  public.salva_mese_passato(date, timestamptz, jsonb, jsonb) to authenticated;

-- ============================================================
-- Growup Team — 066: chi ha invitato, anche per chi era già nella mappa (18 novembre 2026)
-- Difetto trovato preparando la versione di prova (STATO.md, 13 novembre): se un nuovo era già nella mappa importata
-- ed entrava con l'invito, entra_con_invito (052) non segnava invitato_da e invitato_il. Così lo sponsor non lo vedeva
-- in «I tuoi nuovi in partenza» né in «Da seguire oggi», e non contava tra i nuovi iscritti personali della Verifica.
-- Per chi entra prima di essere in una mappa (in attesa) li segnava già il trigger partners_guida (035), all'inserimento.
-- Correzione: la funzione è quella della 052 con due campi in più nell'aggiornamento di chi è già nella mappa
-- (invitato_da = chi ha creato l'invito, invitato_il = adesso). Solo "create or replace": nessuna tabella nuova, nessun
-- dato esistente cambiato, nessun oggetto tolto. Per tornare indietro basta rilanciare la funzione della 052.
-- ============================================================

create or replace function public.entra_con_invito(p_codice text, p_data_iscrizione date default null,
  p_qualifica text default null, p_qualifica_mese date default null, p_pagamenti integer default 0,
  p_percentuale integer default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid     uuid := auth.uid();
  chiave  text := public.nuova_chiave_segreta();
  i       public.inviti;
  copia   uuid;
  p       public.partners;
begin
  if uid is null then
    raise exception 'non_autenticato';
  end if;
  if exists (select 1 from public.accessi where user_id = uid) then
    raise exception 'profilo_esistente';
  end if;
  if coalesce(p_codice, '') !~* '^[0-9a-f]{32}$' then
    raise exception 'invito_non_valido';
  end if;
  select * into i from public.inviti where codice_hash = public.impronta(p_codice) for update;
  if not found or not exists (select 1 from public.partners s where s.id = i.creato_da and s.bloccato_il is null) then
    raise exception 'invito_non_valido';
  end if;
  if i.usato_il is not null then raise exception 'invito_usato'; end if;
  if i.annullato_il is not null then raise exception 'invito_annullato'; end if;
  if i.scade_il <= now() then raise exception 'invito_scaduto'; end if;
  if p_data_iscrizione is not null and p_data_iscrizione > (now() at time zone 'Europe/Rome')::date then
    raise exception 'data_futura';
  end if;
  if p_qualifica is not null
     and not exists (select 1 from public.stage_requirements s where s.chiave = p_qualifica) then
    raise exception 'qualifica_non_valida';
  end if;
  if p_percentuale is not null and p_percentuale not in (3, 6, 9, 12, 15, 18, 21) then
    raise exception 'percentuale_non_valida';
  end if;
  if exists (select 1 from public.partners where codice_amway = i.codice_amway and stato <> 'gestito') then
    raise exception 'codice_amway_attivo';
  end if;

  if exists (select 1 from public.partners where codice_amway = i.codice_amway and stato = 'gestito') then
    -- già nella mappa: prende il suo posto, solo se chi ha invitato le sta sopra
    select x.id into copia from public.partners x
     where x.codice_amway = i.codice_amway and x.stato = 'gestito'
       and exists (
         with recursive su(id, sponsor_id, livello) as (
           select y.id, y.sponsor_id, 0 from public.partners y where y.id = x.sponsor_id
           union all
           select y.id, y.sponsor_id, su.livello + 1 from public.partners y join su on y.id = su.sponsor_id
           where su.livello < 200
         )
         select 1 from su where su.id = i.creato_da)
     order by (x.gestore_id = i.creato_da) desc, public.profondita(x.gestore_id) desc, x.creato_il, x.id
     limit 1;
    if copia is null then
      raise exception 'codice_amway_altra_linea';
    end if;
    -- l'invito si segna prima: partners_avvisi lo legge per avvisare chi ha invitato
    update public.inviti set usato_il = now(), usato_da = copia where id = i.id;
    update public.partners
       set nome = i.nome, chiave_hash = public.impronta(chiave), data_iscrizione = p_data_iscrizione,
           qualifica_iniziale = p_qualifica, percentuale_iniziale = p_percentuale,
           qualifica_iniziale_mese = date_trunc('month', p_qualifica_mese)::date,
           pagamenti_iniziali = coalesce(p_pagamenti, 0), privacy_accettata_il = now(), ultimo_aggiornamento = now(),
           partenza_confermata_il = case when p_qualifica is null and p_percentuale is null then now() end,
           partenza_confermata_da = null,
           -- 066: chi ha invitato si segna anche per chi era già nella mappa (prima solo per chi entrava in attesa)
           invitato_da = i.creato_da, invitato_il = now()
     where id = copia;
    perform public.diventa_attivo(copia);   -- confermato subito; l'avviso «al suo posto» parte da partners_avvisi
    select * into p from public.partners where id = copia;
  else
    -- non ancora nella mappa: resta in attesa sotto chi l'ha invitato
    -- 052: invitato dall'admin nel gruppo di un Platino nascosto: entra sotto il Platino (o tra chi usa l'app e il suo
    -- sponsor) e può importare la sua mappa anche se è in attesa. Si ricontrolla adesso: se nel frattempo il Platino usa
    -- l'app (o il posto non è più nel suo gruppo), l'invito non vale più
    if i.area_platino is not null and (not public.platino_nascosto(i.area_platino)
         or (i.sotto_id is distinct from i.area_platino and not public.sotto_di(i.area_platino, i.sotto_id))) then
      raise exception 'invito_non_valido';
    end if;
    insert into public.partners (nome, sponsor_id, stato, chiave_hash, codice_amway, data_iscrizione,
                                 qualifica_iniziale, percentuale_iniziale, qualifica_iniziale_mese, pagamenti_iniziali,
                                 privacy_accettata_il, ultimo_aggiornamento, area_platino)
    values (i.nome, coalesce(i.sotto_id, i.creato_da), 'attivo', public.impronta(chiave), i.codice_amway, p_data_iscrizione,
            p_qualifica, p_percentuale, date_trunc('month', p_qualifica_mese)::date, coalesce(p_pagamenti, 0),
            now(), now(), i.area_platino)
    returning * into p;
    update public.partners set creato_da = p.id where id = p.id returning * into p;
    if i.sopra_di is not null and public.area_platino_di(i.sopra_di) is not distinct from i.area_platino then
      update public.partners set sponsor_id = p.id where id = i.sopra_di and sponsor_id is not distinct from i.sotto_id;
    end if;
    perform public.avvisa(i.creato_da, 'entrato-' || p.id,
      'Una persona che hai invitato è entrata in Growup. Resta in attesa finché una mappa importata non la mette al suo posto.');
  end if;

  update public.inviti set usato_il = now(), usato_da = p.id where id = i.id;
  -- gli altri inviti aperti con lo stesso codice non servono più
  update public.inviti set annullato_il = now()
   where codice_amway = i.codice_amway and id <> i.id and usato_il is null and annullato_il is null;
  insert into public.accessi (user_id, partner_id) values (uid, p.id);
  return jsonb_build_object('profilo', to_jsonb(p) - 'chiave_hash', 'chiave', chiave);
end;
$$;

-- ============================================================
-- Growup Team — 067: le caselle della strategia (18 novembre 2026, «La tua strategia» in Io, punto 3)
-- Le caselle di lavoro che il partner sceglie con «Cambia» (prima si ricordavano solo sul telefono).
-- Regole di Stefano:
-- * le vede e le modifica SOLO il partner (nessun upline, nessun admin); la persona scelta non riceve avvisi
--   (nessun trigger di notifica, nessuna funzione che la legga per altri);
-- * al massimo 3 caselle sotto Argento, 20 da Argento in su (qualifica dichiarata, 21% dichiarato o un mese al 21% in una
--   mappa importata): controllato anche qui, non solo nell'app;
-- * «Persona che aiuti» solo nella propria downline (una persona che il partner vede, mai sé stesso);
-- * «Nuovo in profondità»: la linea dev'essere una propria linea frontale.
-- SOLO COSE NUOVE: una tabella, due funzioni, un trigger sulla tabella nuova. Nessuna tabella o funzione esistente cambia.
-- Per toglierla: 067_strategia_caselle_togli.sql.
-- ============================================================

/* da Argento in su: la propria qualifica dichiarata, il 21% dichiarato o un mese al 21% in una mappa importata */
create or replace function public.strategia_caselle_max()
returns int
language sql
stable
security definer
set search_path = public
as $$
  select case when exists (
           select 1 from public.partners p
            where p.id = public.my_partner_id()
              and (coalesce((select s.ordine from public.stage_requirements s where s.chiave = p.qualifica_iniziale), 0)
                     >= (select s.ordine from public.stage_requirements s where s.chiave = 'argento')
                   or coalesce(p.percentuale_iniziale, 0) >= 21))
         or exists (select 1 from public.numeri_mese n where n.partner_id = public.my_partner_id() and n.percentuale >= 21)
       then 20 else 3 end
$$;
revoke execute on function public.strategia_caselle_max() from public, anon, authenticated;
grant execute on function public.strategia_caselle_max() to authenticated;

create table if not exists public.strategia_caselle (
  partner_id  uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  posizione   int  not null check (posizione between 1 and 20),
  tipo        text not null check (tipo in ('aiuta', 'profondita', 'nuova_linea', 'libera')),
  persona_id  uuid references public.partners(id) on delete cascade,   -- solo «Persona che aiuti»
  linea_id    uuid references public.partners(id) on delete cascade,   -- solo «Nuovo in profondità»
  creato_il   timestamptz not null default now(),                       -- da quando la casella è così (cambia con il tipo)
  aggiornato_il timestamptz not null default now(),
  primary key (partner_id, posizione),
  check ((tipo = 'aiuta') = (persona_id is not null)),
  check ((tipo = 'profondita') = (linea_id is not null)),
  check (persona_id is null or persona_id <> partner_id)
);
create index if not exists strategia_caselle_persona_idx on public.strategia_caselle (persona_id) where persona_id is not null;
create index if not exists strategia_caselle_linea_idx on public.strategia_caselle (linea_id) where linea_id is not null;

/* creato_il resta quello di prima se la casella non cambia (serve a riconoscere chi è stato invitato «per» quella casella) */
create or replace function public.strategia_caselle_date()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.aggiornato_il := now();
  if tg_op = 'UPDATE' and (new.tipo is distinct from old.tipo or new.persona_id is distinct from old.persona_id
                           or new.linea_id is distinct from old.linea_id) then
    new.creato_il := now();   -- (dal telefono creato_il non si scrive: senza cambiamenti resta quella di prima)
  end if;
  return new;
end;
$$;
drop trigger if exists strategia_caselle_date on public.strategia_caselle;
create trigger strategia_caselle_date before insert or update on public.strategia_caselle
  for each row execute function public.strategia_caselle_date();

alter table public.strategia_caselle enable row level security;
drop policy if exists strategia_caselle_mie on public.strategia_caselle;
create policy strategia_caselle_mie on public.strategia_caselle for all to authenticated
  using (partner_id = (select public.my_partner_id()))
  with check (partner_id = (select public.my_partner_id())
              and posizione <= (select public.strategia_caselle_max())
              and (tipo <> 'aiuta' or public.vedo(persona_id))
              and (tipo <> 'profondita' or exists (select 1 from public.partners f
                                                     where f.id = linea_id and f.sponsor_id = partner_id and public.vedo(f.id))));
revoke all on public.strategia_caselle from public, anon, authenticated;
grant select, delete on public.strategia_caselle to authenticated;
grant insert (posizione, tipo, persona_id, linea_id), update (posizione, tipo, persona_id, linea_id) on public.strategia_caselle to authenticated;

-- ============================================================
-- Growup Team — dati iniziali (Fase 1)
-- Requisiti delle tappe e guadagni come da brief (ottobre 2026).
-- Si aggiornano poi dal Table editor: stage_requirements e settings.
-- ============================================================

insert into public.stage_requirements
  (ordine, chiave, nome, percentuale, vp_personali, vp_gruppo, linee, vp_linea, linee_obiettivo,
   clienti, giorni_scadenza, linee_nuove_dal, pagamenti_max, mesi_finestra,
   guadagno_mese, struttura_calcolo, descrizione)
values
  (1, 'primo_ordine',  'Primo ordine',            null,  50, null, null, null, null,
   null, 30, null, null, null,
   null, null, 'Almeno 50 VP personali entro 30 giorni dall''iscrizione, per non pagare i 40 € di iscrizione'),
  (2, 'primi_clienti', 'Primi clienti',           null,   0, null, null, null, null,
   3, null, null, null, null,
   null, null, 'I primi 3 clienti, in totale e non nello stesso mese: chi si iscrive il 29 non ha il tempo di farli in due giorni'),
  (3, 'path_to_bronze','Path to Bronze',          null, 100, null, 3, 100, null,
   null, null, null, null, null,
   150, '100 VP personali + 3 linee da 100 VP', '3 prime linee da almeno 100 VP ciascuna, più 100 VP personali'),
  (4, 'foundation_9',  'Bronze Foundation 9%',      9, 100, 1200, 3, 200, null,
   null, null, null, 12, 18,
   360, '100 VP personali + 3 linee da 400 VP', '1.200 VP di gruppo, 3 linee frontali da almeno 200 VP, 100 VP personali'),
  (5, 'foundation_12', 'Bronze Foundation 12%',    12, 100, 2400, 3, 200, null,
   null, null, null, 12, 18,
   580, '100 VP personali + 3 linee da 800 VP', '2.400 VP di gruppo, 3 linee frontali da almeno 200 VP, 100 VP personali'),
  (6, 'builder_15',    'Bronze Builder 15%',       15, 200, 4000, 3, 600, null,
   null, null, null, 12, 18,
   1050, '200 VP personali + 3 linee da 1.300 VP', '4.000 VP di gruppo, 3 linee frontali da almeno 600 VP, 200 VP personali'),
  (7, 'builder_18',    'Bronze Builder 18%',       18, 200, 7000, 3, 600, null,
   null, null, null, 12, 18,
   1980, '200 VP personali + 3 linee da 2.600 VP', '7.000 VP di gruppo, 3 linee frontali da almeno 600 VP, 200 VP personali'),
  (8, 'argento',       'Argento 21%',              21,   0, 10000, 2, null, 3,
   null, null, null, null, null,
   3750, '200 VP personali + 3 linee da 4.100 VP', '10.000 VP di gruppo nel mese, su almeno 2 linee (obiettivo CL21: 3 linee attive)');

insert into public.settings (chiave, valore, nota) values
  ('soglia_linea_attiva',     '100',
   'VP di gruppo nel mese perché una linea frontale conti come attiva'),
  ('giorni_presa_in_carico',  '14',
   'Giorni senza aggiornamenti dopo cui compare "Prendi in carico" (Fase 3)'),
  ('obiettivi_proposti',      '{"contatti": 10, "piani": 3, "vp_mese": 100}',
   'Proposti a chi non ne ha ancora scelti: contatti e piani a settimana, VP al mese (se la tappa ne chiede di più, si propone quella)'),
  ('fonte_guadagni',          '"Simulatore di reddito ufficiale Amway, ottobre 2026"',
   'Citata accanto a ogni cifra'),
  ('avviso_guadagni',         '"Cifre indicative: i risultati dipendono dall''impegno di ciascuno e non sono garantiti."',
   'Mostrato sotto ogni cifra');

-- ============================================================
-- Growup Team — 068: il Path to Bronze conta solo le linee nuove (20 novembre 2026, scelta di Stefano)
-- Per il Path to Bronze contano solo le linee frontali iscritte dal 1° giugno 2026 (data di ingresso della mappa), con
-- almeno i VP di linea della tappa (100). Le linee più vecchie non contano mai, anche se fatturano.
-- Cambia SOLO un valore che c'era già: stage_requirements.linee_nuove_dal della riga path_to_bronze (era vuoto dalla 004).
-- Nessuna tabella, colonna o funzione cambia. L'app legge il valore all'apertura.
-- Per rimetterlo vuoto (tutte le linee contano, come prima): 068_linee_nuove_dal_togli.sql.
-- ============================================================

update public.stage_requirements
   set linee_nuove_dal = date '2026-06-01'
 where chiave = 'path_to_bronze';

-- ============================================================
-- Growup Team — 069: gli avvisi degli appuntamenti con l'ora (26 novembre 2026, richiesta di Stefano)
-- Scelte di Stefano:
-- * Sotto l'ora di un appuntamento (agenda di Lista e Clienti, prossima cosa, incontro con lo sponsor) si sceglie
--   «Avvisami»: All'ora · 15 min · 30 min · 1 ora · Altro (5 min · 2 ore · Il giorno prima · Nessun avviso ·
--   Personalizza, al massimo 7 giorni). Predefinito 30 minuti; nel Profilo l'avviso predefinito di ogni partner.
-- * Le scelte si salvano con l'appuntamento. Gli appuntamenti già salvati (colonne vuote) restano a 30 minuti, senza
--   secondo avviso. Senza ora nessun avviso. Se si cambia ora, tipo o avviso vale l'ultima scelta.
-- * Solo per il piano (prossima_per = 'piano'): un secondo avviso il giorno prima alla stessa ora («Domani hai un piano:
--   conferma l'appuntamento.»), se acceso; mai se l'avviso scelto è già il giorno prima.
-- * Un avviso il cui orario è già passato quando si salva non parte mai (scelta di Stefano, 26 novembre 2026).
-- * Il pianificatore passa da 15 a 5 minuti (069b, solo su Supabase): ogni avviso parte una volta sola, mai prima
--   dell'orario scelto e al massimo 5 minuti dopo.
-- * Toccando la notifica si apre la schermata della persona da sentire: l'indirizzo ha solo il tipo e l'id interno
--   («./?apri=contatto&id=…», «./?apri=cliente&id=…», «./?apri=incontro»). Testi sempre senza nomi.
-- Solo aggiunte e «create or replace»: colonne nuove (vuote), un trigger nuovo per tabella, la funzione degli invii.
-- Nessuna tabella nuova, nessun dato cambiato o cancellato, RLS invariata (le colonne nuove seguono le regole di prima:
-- le persone solo il proprietario, la riga del partner solo il partner stesso).
-- Per tornare a com'era: 069_avvisi_appuntamenti_togli.sql.
-- ============================================================

-- ---- Le scelte dell'appuntamento (persone: Lista e Clienti) ----
-- prossima_avviso: minuti prima (0 = all'ora, -1 = nessun avviso, al massimo 7 giorni); vuoto = 30, come prima.
-- prossima_giorno_prima: il secondo avviso del piano, il giorno prima alla stessa ora.
-- prossima_avviso_dal: quando sono stati salvati giorno, ora, tipo o avviso (lo mette il database, non si scrive).
alter table public.persone add column if not exists prossima_avviso int
  check (prossima_avviso is null or prossima_avviso between -1 and 10080);
alter table public.persone add column if not exists prossima_giorno_prima boolean not null default false;
alter table public.persone add column if not exists prossima_avviso_dal timestamptz;
grant insert (prossima_avviso, prossima_giorno_prima), update (prossima_avviso, prossima_giorno_prima)
  on public.persone to authenticated;

-- ---- L'incontro con lo sponsor (partners, solo la propria riga) e le scelte predefinite del Profilo ----
alter table public.partners add column if not exists incontro_sponsor_ora time;
alter table public.partners add column if not exists incontro_avviso int
  check (incontro_avviso is null or incontro_avviso between -1 and 10080);
alter table public.partners add column if not exists incontro_avviso_dal timestamptz;
alter table public.partners add column if not exists avviso_predefinito int not null default 30
  check (avviso_predefinito between -1 and 10080);
alter table public.partners add column if not exists avviso_piano_ieri boolean not null default true;
-- solo scrittura: il profilo arriva intero da collega_profilo / entra_con_chiave; sponsor e upline non le leggono
grant update (incontro_sponsor_ora, incontro_avviso, avviso_predefinito, avviso_piano_ieri) on public.partners to authenticated;

-- ---- Quando è stato salvato l'appuntamento: lo segna il database ----
create or replace function public.persone_avviso_dal()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT'
     or (new.prossima_data, new.prossima_ora, new.prossima_per, new.prossima_avviso, new.prossima_giorno_prima)
        is distinct from (old.prossima_data, old.prossima_ora, old.prossima_per, old.prossima_avviso, old.prossima_giorno_prima) then
    new.prossima_avviso_dal := now();
  end if;
  return new;
end;
$$;
drop trigger if exists persone_avviso_dal on public.persone;
create trigger persone_avviso_dal before insert or update on public.persone
  for each row execute function public.persone_avviso_dal();

create or replace function public.partners_incontro_avviso_dal()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if (new.incontro_sponsor, new.incontro_sponsor_ora, new.incontro_avviso)
     is distinct from (old.incontro_sponsor, old.incontro_sponsor_ora, old.incontro_avviso) then
    new.incontro_avviso_dal := now();
  end if;
  return new;
end;
$$;
drop trigger if exists partners_incontro_avviso_dal on public.partners;
create trigger partners_incontro_avviso_dal before update on public.partners
  for each row execute function public.partners_incontro_avviso_dal();

-- ---- Il titolo della notifica: «alle 10:30», «domani alle 10:30», «il 3 dicembre alle 10:30» ----
create or replace function public.titolo_avviso(p_giorno date, p_ora time, p_oggi date)
returns text
language sql
immutable
set search_path = public
as $$
  select 'Growup · ' || case when p_giorno = p_oggi then ''
                             when p_giorno = p_oggi + 1 then 'domani '
                             else 'il ' || case when extract(day from p_giorno) = 1 then '1°' else extract(day from p_giorno)::int::text end
                                  || ' ' || (array['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre',
                                                   'ottobre','novembre','dicembre'])[extract(month from p_giorno)::int] || ' ' end
         || 'alle ' || to_char(p_ora, 'HH24:MI')
$$;
revoke execute on function public.titolo_avviso(date, time, date) from public, anon, authenticated;

-- ---- Cosa inviare (solo per il server): il riepilogo del mattino, gli avvisi degli appuntamenti, gli eventi ----
create or replace function public.notifiche_da_inviare(p_ora timestamptz default now())
returns table (telefono_id uuid, partner_id uuid, chiave text, endpoint text, p256dh text, auth text,
               titolo text, corpo text, url text)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  locale    timestamp := p_ora at time zone 'Europe/Rome';
  oggi      date := locale::date;
  chiusura  int := coalesce((select (valore #>> '{}')::int from public.settings where chiave = 'chiusura_mese_giorno'), 5);
  mesi      text[] := array['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre',
                            'novembre','dicembre'];
  fine_mese date := (date_trunc('month', oggi) + interval '1 month - 1 day')::date;
begin
  /* il riepilogo del mattino: dalle 8:30 alle 8:34 (069: con il pianificatore ogni 5 minuti c'è un solo giro in questa
     finestra; in più notifiche_inviate impedisce di mandarlo due volte) */
  if locale::time >= time '08:30' and locale::time < time '08:35' then
    return query
    with chi as (
      select distinct t.partner_id as id from public.notifiche_telefoni t
       where not exists (select 1 from public.notifiche_inviate i
                          where i.partner_id = t.partner_id and i.chiave = 'mattino-' || oggi)
    ),
    vp as (
      select c.id,
             g.obiettivo_vp - n.vpp as manca,
             (n.dati_al at time zone 'Europe/Rome')::date as mappa_del
        from chi c
        join public.numeri_mese n on n.partner_id = c.id and n.mese = date_trunc('month', oggi)::date
        join public.monthly_goals g on g.partner_id = c.id and g.mese = date_trunc('month', oggi)::date
    ),
    parti as (
      select c.id,
             array_remove(array[
               case when coalesce(pv.persone, 0) = 1 then '1 persona da risentire'
                    when coalesce(pv.persone, 0) > 1 then pv.persone || ' persone da risentire' end,
               case when coalesce(pv.clienti, 0) = 1 then '1 cliente da sentire'
                    when coalesce(pv.clienti, 0) > 1 then pv.clienti || ' clienti da sentire' end,
               case when pv.seguimi then 'le azioni del Seguimi sono pronte' end,
               case when coalesce(v.manca, 0) > 0 and oggi > fine_mese - 5
                    then 'mancano ' || replace(rtrim(to_char(v.manca, 'FM999990.99'), '.'), '.', ',')
                         || ' VP al tuo obiettivo (mappa '
                         || case extract(day from v.mappa_del)::int when 1 then 'del 1°' when 8 then 'dell''8' when 11 then 'dell''11'
                                 else 'del ' || extract(day from v.mappa_del)::int end
                         || ' ' || mesi[extract(month from v.mappa_del)::int] || ')' end,
               case when exists (select 1 from public.partners f where f.sponsor_id = c.id)
                     and exists (select 1 from public.numeri_mese n where n.importato_da = c.id)
                     and (select max(n.dati_al) from public.numeri_mese n where n.partner_id = c.id)
                         < p_ora - interval '7 days'
                    then 'il report mappe ha ' || (oggi - (select max(n.dati_al) from public.numeri_mese n
                                                             where n.partner_id = c.id)::date) || ' giorni' end,
               case when extract(day from oggi) <= chiusura
                    then 'il mese di ' || mesi[extract(month from oggi - interval '1 month')::int]
                         || ' si chiude il ' || chiusura end
             ], null) as p
        from chi c
        left join public.notifiche_previste pv on pv.partner_id = c.id and pv.giorno = oggi
        left join vp v on v.id = c.id
    )
    select t.id, t.partner_id, 'mattino-' || oggi, t.endpoint, t.p256dh, t.auth,
           'Growup · oggi', array_to_string(x.p, ' · '), './'
      from parti x join public.notifiche_telefoni t on t.partner_id = x.id
     where cardinality(x.p) > 0
     order by t.partner_id;
  end if;

  /* 069: gli avvisi degli appuntamenti con l'ora (Lista, Clienti, incontro con lo sponsor).
     «alle» è l'orario dell'avviso (ora italiana): parte nel primo giro da quell'orario a 5 minuti dopo, mai prima, una
     volta sola (notifiche_inviate), e solo se a quell'orario l'appuntamento era già salvato così («dal»).
     La chiave dell'avviso a 30 minuti resta quella di prima (040): un avviso già partito non riparte. */
  return query
  with app as (
    select p.id, p.proprietario as chi, p.esito, p.prossima_per as per, p.prossima_data as giorno, p.prossima_ora as ora,
           coalesce(p.prossima_avviso, 30) as anticipo, p.prossima_giorno_prima as ieri_ok, p.prossima_avviso_dal as dal
      from public.persone p
     where p.prossima_ora is not null and p.prossima_data between oggi - 1 and oggi + 8
  ),
  avvisi as (
    select a.chi, a.giorno, a.ora,
           'passo-' || a.id || '-' || a.giorno || '-' || to_char(a.ora, 'HH24:MI')
             || case when a.anticipo <> 30 then '-' || a.anticipo else '' end as k,
           (a.giorno + a.ora) - make_interval(mins => a.anticipo) as alle, a.dal,
           case when a.anticipo = 0 then 'È l''ora del tuo appuntamento. Tocca per aprire la sua scheda.'
                when a.esito = 'cliente' then 'Hai un passo da fare con un tuo cliente. Tocca per aprire la sua scheda.'
                else 'Hai un passo da fare con una persona della tua Lista. Tocca per aprire la sua scheda.' end as testo,
           './?apri=' || case when a.esito = 'cliente' then 'cliente' else 'contatto' end || '&id=' || a.id as dove
      from app a
     where a.anticipo >= 0
    union all
    /* il secondo avviso, solo per il piano: il giorno prima alla stessa ora (mai se l'avviso scelto è già il giorno prima) */
    select a.chi, a.giorno, a.ora,
           'piano-ieri-' || a.id || '-' || a.giorno || '-' || to_char(a.ora, 'HH24:MI'),
           (a.giorno + a.ora) - interval '1 day', a.dal,
           'Domani hai un piano: conferma l''appuntamento.',
           './?apri=' || case when a.esito = 'cliente' then 'cliente' else 'contatto' end || '&id=' || a.id
      from app a
     where a.per = 'piano' and a.ieri_ok and a.anticipo <> 1440
    union all
    /* l'incontro con lo sponsor (percorso di partenza): solo il partner stesso */
    select p.id, p.incontro_sponsor, p.incontro_sponsor_ora,
           'incontro-' || p.id || '-' || p.incontro_sponsor || '-' || to_char(p.incontro_sponsor_ora, 'HH24:MI')
             || '-' || coalesce(p.incontro_avviso, 30),
           (p.incontro_sponsor + p.incontro_sponsor_ora) - make_interval(mins => coalesce(p.incontro_avviso, 30)),
           p.incontro_avviso_dal,
           case when coalesce(p.incontro_avviso, 30) = 0 then 'È l''ora del tuo appuntamento. Tocca per aprire il percorso.'
                else 'Hai l''incontro con il tuo sponsor. Tocca per aprire il percorso.' end,
           './?apri=incontro'
      from public.partners p
     where p.incontro_sponsor_ora is not null and p.incontro_sponsor between oggi - 1 and oggi + 8
       and coalesce(p.incontro_avviso, 30) >= 0
  )
  select t.id, t.partner_id, v.k, t.endpoint, t.p256dh, t.auth,
         public.titolo_avviso(v.giorno, v.ora, oggi), v.testo, v.dove
    from avvisi v
    join public.notifiche_telefoni t on t.partner_id = v.chi
   where v.alle <= locale and v.alle >= locale - interval '5 minutes'
     and (v.dal is null or (v.alle at time zone 'Europe/Rome') >= v.dal)
     and not exists (select 1 from public.notifiche_inviate i where i.partner_id = v.chi and i.chiave = v.k)
   order by t.partner_id;

  /* 041: gli avvisi degli eventi (inviti usati, persone messe al loro posto), al primo giro dopo l'evento */
  return query
  select t.id, t.partner_id, 'evento-' || e.chiave, t.endpoint, t.p256dh, t.auth, e.titolo, e.corpo, e.url
    from public.notifiche_eventi e
    join public.notifiche_telefoni t on t.partner_id = e.partner_id
   where e.creato_il > p_ora - interval '2 days'
     and not exists (select 1 from public.notifiche_inviate i where i.partner_id = e.partner_id
                      and i.chiave = 'evento-' || e.chiave)
   order by t.partner_id;
end;
$$;
revoke execute on function public.notifiche_da_inviare(timestamptz) from public, anon, authenticated;
grant execute on function public.notifiche_da_inviare(timestamptz) to service_role;

-- ============================================================
-- Growup Team — 070: chiusura come Partner = contatto, invito e piano fatti (27 novembre 2026, richiesta di Stefano)
-- Regola di Stefano: nessuno diventa Partner senza contatto, invito e piano. Il follow-up invece non è automatico
-- (si può sponsorizzare subito dopo il piano).
-- * Quando si segna un passo «chiusura» con esito «partner», non importato, il database aggiunge da solo i passi che
--   mancano tra «contatto», «invito» e «piano», ciascuno SOLO se la persona non ha già almeno un passo di quel tipo
--   (importati compresi): nessun doppio conteggio. Il follow-up non si aggiunge mai.
-- * Stessa data della chiusura, creati un istante prima (1, 2, 3 millesimi) e in quest'ordine: contatto, invito, piano,
--   poi la chiusura; così nell'elenco dei passi si leggono in sequenza.
-- * Ognuno è segnato come automatico e collegato alla sua chiusura: colonna nuova passi.segnato_con (l'id della chiusura;
--   vuota per tutti gli altri passi). Dal telefono non si scrive (manca nel permesso di insert): la mette solo il trigger.
-- * Il contatto e il piano automatici contano l'attività come quelli segnati a mano (la regola di passi_prima, 020);
--   l'invito non conta attività, come oggi. La fase diventa «piano».
-- * Cancellando la chiusura si cancellano anche i passi automatici collegati (on delete cascade) e le loro attività (la
--   regola di passi_dopo, 020). «Riapri il percorso» invece non li toglie.
-- * Solo l'esito Partner: Cliente, No, Non ora e Chiuso senza risposta restano come oggi.
-- Solo aggiunte e «create or replace»: una colonna nuova (vuota), il suo indice, una funzione e un trigger nuovi,
-- passi_prima che lascia l'istante scelto dal trigger ai passi automatici. Nessun dato cambiato: niente passi aggiunti
-- all'indietro alle chiusure già segnate. RLS invariata: i passi automatici hanno il proprietario della persona.
-- Per tornare a com'era: 070_chiusura_partner_togli.sql.
-- ============================================================

-- ---- Il passo automatico: collegato alla chiusura che l'ha creato ----
alter table public.passi add column if not exists segnato_con uuid references public.passi(id) on delete cascade;
create index if not exists passi_segnato_con_idx on public.passi (segnato_con) where segnato_con is not null;
comment on column public.passi.segnato_con is
  '070: passo aggiunto in automatico dalla chiusura come Partner (id della chiusura); vuoto per i passi segnati a mano';

-- ---- passi_prima (020): uguale, ma un passo automatico tiene l'istante che gli dà il trigger della chiusura ----
create or replace function public.passi_prima()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  pr uuid;
  t  text;
begin
  select proprietario into pr from public.persone where id = new.persona_id;
  if pr is null or (auth.uid() is not null and pr is distinct from public.my_partner_id()) then
    raise exception 'non_autorizzato';
  end if;
  new.proprietario := pr;
  -- l'ordine dei passi dello stesso giorno; i passi automatici (070) stanno un istante prima della loro chiusura
  if new.segnato_con is null or new.creato_il is null then
    new.creato_il := clock_timestamp();
  end if;
  -- il passo conta l'attività del giorno (mai per i passi importati)
  t := case new.tipo when 'contatto' then 'contatto' when 'piano' then 'piano'
         when 'chiusura' then case when new.esito = 'cliente' then 'cliente' end end;
  new.attivita_id := null;
  if t is not null and not new.importato then
    insert into public.activities (partner_id, tipo, data) values (pr, t, new.data) returning id into new.attivita_id;
  end if;
  return new;
end;
$$;

-- ---- La chiusura come Partner aggiunge i passi che mancano ----
create or replace function public.passi_chiusura_partner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  t text;
  k int := 0;
begin
  -- una chiusura alla volta per persona: niente doppioni se due arrivano insieme
  perform 1 from public.persone where id = new.persona_id for update;
  foreach t in array array['contatto', 'invito', 'piano'] loop
    k := k + 1;
    if not exists (select 1 from public.passi s where s.persona_id = new.persona_id and s.tipo = t) then
      insert into public.passi (persona_id, tipo, data, segnato_con, creato_il)
      values (new.persona_id, t, new.data, new.id, new.creato_il - make_interval(secs => (4 - k) / 1000.0));
    end if;
  end loop;
  return null;
end;
$$;
drop trigger if exists passi_chiusura_partner on public.passi;
create trigger passi_chiusura_partner after insert on public.passi
for each row when (new.tipo = 'chiusura' and new.esito = 'partner' and not new.importato)
execute function public.passi_chiusura_partner();

revoke execute on function public.passi_prima(), public.passi_chiusura_partner() from public, anon, authenticated;

-- ============================================================
-- Growup Team — 071: i passi precedenti si spuntano da soli (27 novembre 2026, richiesta di Stefano)
-- Estende la regola della 070 (chiusura come Partner) a invito, piano e follow-up, con lo stesso trigger e lo stesso
-- collegamento (passi.segnato_con): una regola sola, non due.
-- * Quando si inserisce un passo non importato (e non a sua volta automatico), il database aggiunge i passi precedenti che
--   mancano, ciascuno SOLO se la persona non ha già almeno un passo di quel tipo (importati compresi):
--     invito → contatto;   piano → contatto, invito;   follow-up → contatto, invito, piano;
--     chiusura con esito Partner → contatto, invito, piano (come nella 070).
--   Il follow-up non si aggiunge mai. Le chiusure Cliente, No, Non ora e Chiuso senza risposta non aggiungono niente.
-- * Stessa data del passo che li crea, creati un istante prima (1, 2, 3 millesimi) e in ordine: contatto, invito, piano.
--   Segnati come automatici e collegati al passo che li ha creati (passi.segnato_con, la colonna della 070).
-- * Contatto e piano automatici contano l'attività come quelli segnati a mano (passi_prima, 020/070); l'invito no.
-- * Cancellando il passo che li ha creati si cancellano anche quelli automatici (on delete cascade, 070) con le loro attività
--   (passi_dopo, 020). «Riapri il percorso» non li toglie.
-- * Vale per tutte le strade dell'app («Segna un passo», «Com'è andata?», le scorciatoie come + Piano) perché lo fa il
--   database. Nessun dato cambiato: niente passi aggiunti all'indietro a quelli già segnati.
-- Solo «create or replace» di funzioni e un trigger al posto di quello della 070 (stessa funzione, allargata): nessuna
-- colonna nuova, RLS invariata (i passi automatici hanno il proprietario della persona). Per tornare a com'era:
-- 071_passi_precedenti_togli.sql (rimette la regola della 070, solo la chiusura come Partner).
-- ============================================================

comment on column public.passi.segnato_con is
  '070/071: passo aggiunto in automatico (id del passo che l''ha creato: invito, piano, follow-up o chiusura come Partner); vuoto per i passi segnati a mano';

-- ---- I passi precedenti che mancano (al posto di passi_chiusura_partner della 070) ----
create or replace function public.passi_precedenti()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  prima text[];
  n int;
  k int := 0;
  t text;
begin
  prima := case when new.tipo = 'invito' then array['contatto']
                when new.tipo = 'piano' then array['contatto', 'invito']
                when new.tipo = 'followup' or (new.tipo = 'chiusura' and new.esito = 'partner') then array['contatto', 'invito', 'piano']
           end;
  if prima is null then return null; end if;
  n := array_length(prima, 1);
  -- un passo alla volta per persona: niente doppioni se due arrivano insieme
  perform 1 from public.persone where id = new.persona_id for update;
  foreach t in array prima loop
    k := k + 1;
    if not exists (select 1 from public.passi s where s.persona_id = new.persona_id and s.tipo = t) then
      insert into public.passi (persona_id, tipo, data, segnato_con, creato_il)
      values (new.persona_id, t, new.data, new.id, new.creato_il - make_interval(secs => (n + 1 - k) / 1000.0));
    end if;
  end loop;
  return null;
end;
$$;
drop trigger if exists passi_chiusura_partner on public.passi;
drop trigger if exists passi_precedenti on public.passi;
create trigger passi_precedenti after insert on public.passi
for each row when (not new.importato and new.segnato_con is null
                   and (new.tipo in ('invito', 'piano', 'followup') or (new.tipo = 'chiusura' and new.esito = 'partner')))
execute function public.passi_precedenti();
drop function if exists public.passi_chiusura_partner();

revoke execute on function public.passi_precedenti() from public, anon, authenticated;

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

-- ============================================================
-- Growup Team — 073: il primo ordine, deciso una volta sola (4 dicembre 2026, scelte di Stefano)
-- La regola unica del primo ordine:
-- * Conta la PRIMA mappa importata, dal mese di iscrizione in poi, in cui la persona ha VP personali maggiori di 0.
--   Appena c'è, si salva qui (mese, VP, data e ora della mappa) e da lì in poi nessuna mappa importata conta più per
--   il primo ordine: né una mappa più recente dello stesso mese (che può avere più VP), né quelle dei mesi dopo.
--   Prima il database teneva solo la mappa più recente di ogni mese (numeri_mese), e il primo ordine cambiava con lei.
-- * L'esito (primo_ordine_esito), con i 30 giorni e i 50 VP della tappa «Primo ordine» (stage_requirements):
--   - «promozione»: la prima mappa con VP arriva entro i 30 giorni dall'iscrizione e ha almeno 50 VP;
--   - «sotto»: arriva entro i 30 giorni con meno di 50 VP (resta così anche se le mappe dopo superano i 50);
--   - «non_fatto»: 30 giorni passati senza nessuna mappa con VP (anche se il primo ordine arriva dopo);
--   - «attesa»: nessuna mappa con VP, ancora dentro i 30 giorni.
--   Il giorno della mappa è quello in cui è stata scaricata; una mappa di un mese chiuso scaricata nei giorni di chiusura
--   conta nel suo mese, cioè al più tardi l'ultimo giorno di quel mese (la mappa di novembre scaricata il 1° dicembre
--   vale come 30 novembre). Il giorno dell'iscrizione è il giorno 0, il giorno 30 è l'ultimo.
-- * La stessa regola la usa l'app (esitoPrimoOrdine in app.js) per la scheda, la fase 3 del percorso, «Da seguire oggi»
--   e la festa; qui la usano l'avviso allo sponsor (avvisa_fasi_partenza) e partenze().
-- * L'avviso allo sponsor alla chiusura della fase 3: con la promozione resta quello di prima («… ha fatto il primo
--   ordine: è il momento di un complimento.»); sotto i 50, o dopo i 30 giorni, niente complimento («… ha fatto il primo
--   ordine.»). Uguale per chi ha invitato e per lo sponsor reale.
-- * Si scrive da sola: un trigger sulle mappe (numeri_mese) e uno sulla data di iscrizione (che spesso arriva con la mappa
--   stessa). Se la data di iscrizione cambia e il primo ordine salvato è di un mese prima della nuova data, si ricalcola.
--   Senza data di iscrizione si salva lo stesso (come partenze() della 063: da qualsiasi mese), ma l'esito non c'è.
-- * Chi la legge: la persona, chi la vede nel gruppo (vedo) e chi l'ha invitata. Dal telefono nessuno la scrive.
-- * Le persone che hanno già delle mappe si riempiono con quello che c'è oggi (la mappa più recente del loro primo mese
--   con VP: per i mesi passati il database non ha altro).
-- Solo aggiunte e «create or replace» con la stessa firma: nessun dato esistente cambiato.
-- Per toglierla: 073_primo_ordine_togli.sql.
-- ============================================================

-- ---- Il primo ordine di ognuno: una riga per persona, scritta una volta sola ----
create table if not exists public.primi_ordini (
  partner_id  uuid primary key references public.partners(id) on delete cascade,
  mese        date not null check (extract(day from mese) = 1),   -- il mese della mappa (mese di competenza Amway)
  vpp         numeric(12,2) not null check (vpp > 0),            -- i VP personali di quella mappa
  dati_al     timestamptz not null,                               -- data e ora di scaricamento di quella mappa
  salvato_il  timestamptz not null default now()
);
alter table public.primi_ordini enable row level security;
revoke all on public.primi_ordini from public, anon, authenticated;
grant select on public.primi_ordini to authenticated;
drop policy if exists primi_ordini_leggo on public.primi_ordini;
create policy primi_ordini_leggo on public.primi_ordini for select to authenticated
  using (partner_id = (select public.my_partner_id()) or public.vedo(partner_id) or public.invitato_da_me(partner_id));

-- ---- Salva il primo ordine di una persona, se non c'è già: la prima mappa con VP dal mese di iscrizione ----
create or replace function public.salva_primo_ordine(p_partner uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  insert into public.primi_ordini (partner_id, mese, vpp, dati_al)
  select n.partner_id, n.mese, n.vpp, n.dati_al
    from public.numeri_mese n join public.partners p on p.id = n.partner_id
   where n.partner_id = p_partner and n.vpp > 0 and n.dati_al is not null
     and n.mese >= date_trunc('month', coalesce(p.data_iscrizione, '2000-01-01'::date))::date   -- come partenze() della 063
   order by n.mese
   limit 1
  on conflict (partner_id) do nothing;   -- già deciso: nessuna mappa conta più
end;
$$;

-- una mappa salvata (nuova o più recente): se è il primo ordine, si salva; se il primo ordine c'è già, niente
create or replace function public.primo_ordine_da_mappa()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.primi_ordini o where o.partner_id = new.partner_id) then
    perform public.salva_primo_ordine(new.partner_id);
  end if;
  return null;
end;
$$;
drop trigger if exists numeri_mese_primo_ordine on public.numeri_mese;
create trigger numeri_mese_primo_ordine after insert or update on public.numeri_mese
  for each row when (new.vpp > 0) execute function public.primo_ordine_da_mappa();

-- la data di iscrizione cambia: uno salvato prima del nuovo mese di iscrizione non vale più, e si cerca di nuovo
create or replace function public.primo_ordine_da_iscrizione()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.primi_ordini
   where partner_id = new.id and mese < date_trunc('month', coalesce(new.data_iscrizione, '2000-01-01'::date))::date;
  perform public.salva_primo_ordine(new.id);
  return null;
end;
$$;
drop trigger if exists partners_primo_ordine on public.partners;
create trigger partners_primo_ordine after update of data_iscrizione on public.partners
  for each row when (old.data_iscrizione is distinct from new.data_iscrizione)
  execute function public.primo_ordine_da_iscrizione();

-- ---- Il giorno della mappa del primo ordine: quello di scaricamento, al più tardi l'ultimo giorno del suo mese ----
create or replace function public.giorno_primo_ordine(p_mese date, p_dati_al timestamptz)
returns date
language sql
immutable
set search_path = public
as $$
  select least((p_dati_al at time zone 'Europe/Rome')::date, (p_mese + interval '1 month' - interval '1 day')::date)
$$;

-- ---- L'esito del primo ordine (null se manca la data di iscrizione) ----
create or replace function public.primo_ordine_esito(p_partner uuid, p_oggi date default null)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  isc    date;
  o      public.primi_ordini;
  giorni int := coalesce((select giorni_scadenza from public.stage_requirements where chiave = 'primo_ordine'), 30);
  minimo numeric := coalesce((select vp_personali from public.stage_requirements where chiave = 'primo_ordine'), 50);
  oggi   date := coalesce(p_oggi, (now() at time zone 'Europe/Rome')::date);
begin
  select data_iscrizione into isc from public.partners where id = p_partner;
  if isc is null then
    return null;
  end if;
  select * into o from public.primi_ordini where partner_id = p_partner;
  if found and public.giorno_primo_ordine(o.mese, o.dati_al) - isc <= giorni then
    return case when o.vpp >= minimo then 'promozione' else 'sotto' end;
  end if;
  return case when oggi - isc > giorni or found then 'non_fatto' else 'attesa' end;
end;
$$;

-- ---- L'avviso allo sponsor alla fase 3: dal primo ordine salvato; il complimento solo con la promozione ----
-- (la funzione della 065, uguale tranne la fase 3)
create or replace function public.avvisa_fasi_partenza(p_partner uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  p     public.partners;
  chi   uuid;
  sopra uuid;
  f     text;
  cosa  text;
begin
  select * into p from public.partners where id = p_partner;
  if not found or not public.in_percorso(p) then
    return;   -- non è un nuovo nel percorso: niente da fare
  end if;
  -- chi ha invitato: dall'invito usato (041) o, per chi è entrato prima, da invitato_da (035); lo sponsor reale se è un
  -- altro e usa l'app (come partners_avvisi)
  chi := coalesce((select i.creato_da from public.inviti i where i.usato_da = p.id order by i.usato_il desc limit 1), p.invitato_da);
  sopra := case when p.sponsor_id is distinct from chi
                 and exists (select 1 from public.partners s where s.id = p.sponsor_id and s.stato <> 'gestito')
                then p.sponsor_id end;
  foreach f in array array['2', '3', '4'] loop
    -- una volta sola per fase: se è già stata annunciata (a chiunque) non si ripete, nemmeno a un nuovo sponsor
    continue when exists (select 1 from public.notifiche_eventi e where e.chiave = 'fase' || f || '-' || p.id);
    if f = '2' then
      continue when p.incontro_sponsor is null
        or (select count(*) from public.persone x where x.proprietario = p.id and x.esito is distinct from 'cliente') < 30;
      cosa := 'ha fissato il primo incontro con il suo sponsor e scritto 30 nomi nella Lista.';
    elsif f = '3' then
      -- 073: il primo ordine salvato (la prima mappa con VP); il complimento solo con la promozione
      continue when not exists (select 1 from public.primi_ordini o where o.partner_id = p.id);
      cosa := case when public.primo_ordine_esito(p.id) = 'promozione'
                   then 'ha fatto il primo ordine: è il momento di un complimento.'
                   else 'ha fatto il primo ordine.' end;
    else
      continue when not exists (select 1 from public.activities a where a.partner_id = p.id and a.tipo = 'piano')
                 or not exists (select 1 from public.activities a where a.partner_id = p.id and a.tipo = 'cliente');
      cosa := 'ha mostrato il primo piano e ha il primo cliente: è il momento di un complimento.';
    end if;
    perform public.avvisa(chi, 'fase' || f || '-' || p.id, 'Una persona che hai invitato ' || cosa);
    if sopra is not null then
      perform public.avvisa(sopra, 'fase' || f || '-' || p.id, 'Un nuovo partner del tuo gruppo, sotto di te, ' || cosa);
    end if;
  end loop;
end;
$$;

-- alla fine di ogni import (065): i nuovi nel percorso che ora hanno il primo ordine salvato
create or replace function public.avvisa_primi_ordini()
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  x uuid;
begin
  for x in select p.id from public.partners p
            where p.partenza_completata_il is null and p.data_iscrizione is not null and p.stato <> 'gestito'
              and public.in_percorso(p)
              and exists (select 1 from public.primi_ordini o where o.partner_id = p.id)
              and not exists (select 1 from public.notifiche_eventi e where e.chiave = 'fase3-' || p.id) loop
    perform public.avvisa_fasi_partenza(x);
  end loop;
exception when others then
  null;   -- un avviso che non parte non deve mai fermare l'import della mappa
end;
$$;

-- ---- partenze() (063): vp_dal_ingresso è ora il primo ordine salvato (prima: la mappa più recente del primo mese) ----
create or replace function public.partenze(p_partner uuid default null)
returns table (id uuid, nome text, stato text, data_iscrizione date, ingresso date, incontro_sponsor date,
               partenza_completata_il timestamptz, punto_upline date, punto_upline_fatto date, ha_perche boolean,
               nomi_lista int, vp_dal_ingresso numeric, contatti int, invitati int, piani int, clienti int,
               ha_gruppo boolean, mappa_importata boolean, invitato_da_me boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  /* chi ho invitato lo vedo anche mentre è «in attesa della mappa» (ancora fuori dalla struttura) */
  if p_partner is not null and not public.vedo(p_partner) and not public.invitato_da_me(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return query
  select p.id, p.nome, p.stato, p.data_iscrizione,
         coalesce(p.privacy_accettata_il, p.creato_il)::date,
         p.incontro_sponsor, p.partenza_completata_il, p.punto_upline, p.punto_upline_fatto,
         exists (select 1 from public.obiettivi o where o.partner_id = p.id and length(btrim(coalesce(o.perche, ''))) > 0),
         (select count(*)::int from public.persone x where x.proprietario = p.id and x.esito is distinct from 'cliente'),
         (select o.vpp from public.primi_ordini o where o.partner_id = p.id),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'contatto'),
         (select count(*)::int from public.passi s where s.proprietario = p.id and s.tipo = 'invito'),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'piano'),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'cliente'),
         exists (select 1 from public.partners f where f.sponsor_id = p.id),
         exists (select 1 from public.numeri_mese n where n.importato_da = p.id),
         p.invitato_da = io
    from public.partners p
   where p.stato <> 'gestito'
     and (case when p_partner is null then p.invitato_da = io else p.id = p_partner end);
end;
$$;

-- ---- Permessi: dal telefono si legge solo la tabella (con la regola qui sopra) e l'esito ----
revoke execute on function public.salva_primo_ordine(uuid), public.primo_ordine_da_mappa(), public.primo_ordine_da_iscrizione(),
  public.avvisa_fasi_partenza(uuid), public.avvisa_primi_ordini() from public, anon, authenticated;
revoke execute on function public.giorno_primo_ordine(date, timestamptz), public.primo_ordine_esito(uuid, date) from public, anon, authenticated;
revoke execute on function public.partenze(uuid) from public, anon, authenticated;
grant execute on function public.partenze(uuid) to authenticated;

-- ---- Chi ha già delle mappe: il primo ordine da quello che c'è oggi ----
select public.salva_primo_ordine(p.id) from public.partners p where p.data_iscrizione is not null;

-- ============================================================
-- Growup Team — 074: il primo ordine lo vedono solo la persona e la sua upline (4 dicembre 2026, richiesta di Stefano)
-- La regola dell'app: un dato di una persona lo vedono lei e tutta la sua upline secondo la mappa, mai altre linee.
-- La 073 dava il primo ordine anche a chi aveva invitato la persona (invitato_da_me), anche se nella mappa la persona
-- è finita in un'altra linea. Ora:
-- * una funzione sola, vedo_primo_ordine(): la persona stessa, chi la vede nel gruppo (vedo) e chi l'ha invitata solo
--   finché la mappa non l'ha messa in una linea o se la mappa l'ha messa sotto di lui;
-- * primi_ordini e i VP del primo ordine in partenze() (vp_dal_ingresso) seguono quella funzione; in più «altra_linea»:
--   è una persona che ho invitato ma che la mappa ha messo in un'altra linea (l'app non mostra niente del primo ordine);
-- * ordini_in_attesa() («ordine confermato, in attesa della mappa») segue la stessa funzione;
-- * l'avviso della fase 3 (il primo ordine) va a chi ha invitato solo se nella mappa la persona sta sotto di lui;
--   lo sponsor reale (se usa l'app) lo riceve come prima.
-- Nessun dato cambiato. Per toglierla: 074_primo_ordine_upline_togli.sql.
-- ============================================================

create or replace function public.vedo_primo_ordine(target uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select target = public.my_partner_id()
      or public.vedo(target)
      or exists (select 1 from public.partners p
                  where p.id = target and p.invitato_da = public.my_partner_id()
                    and (p.sponsor_id is null or public.sotto_di(public.my_partner_id(), p.id)));
$$;
revoke execute on function public.vedo_primo_ordine(uuid) from public, anon;
grant execute on function public.vedo_primo_ordine(uuid) to authenticated;

drop policy if exists primi_ordini_leggo on public.primi_ordini;
create policy primi_ordini_leggo on public.primi_ordini for select to authenticated
  using (public.vedo_primo_ordine(partner_id));

-- partenze(): una colonna in più (altra_linea), quindi si ricrea
drop function if exists public.partenze(uuid);
create function public.partenze(p_partner uuid default null)
returns table (id uuid, nome text, stato text, data_iscrizione date, ingresso date, incontro_sponsor date,
               partenza_completata_il timestamptz, punto_upline date, punto_upline_fatto date, ha_perche boolean,
               nomi_lista int, vp_dal_ingresso numeric, contatti int, invitati int, piani int, clienti int,
               ha_gruppo boolean, mappa_importata boolean, invitato_da_me boolean, altra_linea boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  /* chi ho invitato lo vedo anche mentre è «in attesa della mappa» (ancora fuori dalla struttura) */
  if p_partner is not null and not public.vedo(p_partner) and not public.invitato_da_me(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return query
  select p.id, p.nome, p.stato, p.data_iscrizione,
         coalesce(p.privacy_accettata_il, p.creato_il)::date,
         p.incontro_sponsor, p.partenza_completata_il, p.punto_upline, p.punto_upline_fatto,
         exists (select 1 from public.obiettivi o where o.partner_id = p.id and length(btrim(coalesce(o.perche, ''))) > 0),
         (select count(*)::int from public.persone x where x.proprietario = p.id and x.esito is distinct from 'cliente'),
         -- 074: il primo ordine solo alla persona e alla sua upline
         case when public.vedo_primo_ordine(p.id) then (select o.vpp from public.primi_ordini o where o.partner_id = p.id) end,
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'contatto'),
         (select count(*)::int from public.passi s where s.proprietario = p.id and s.tipo = 'invito'),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'piano'),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'cliente'),
         exists (select 1 from public.partners f where f.sponsor_id = p.id),
         exists (select 1 from public.numeri_mese n where n.importato_da = p.id),
         p.invitato_da = io,
         p.sponsor_id is not null and p.id <> io and not public.sotto_di(io, p.id)
    from public.partners p
   where p.stato <> 'gestito'
     and (case when p_partner is null then p.invitato_da = io else p.id = p_partner end);
end;
$$;
revoke execute on function public.partenze(uuid) from public, anon, authenticated;
grant execute on function public.partenze(uuid) to authenticated;

-- l'avviso della fase 3: a chi ha invitato solo se la persona sta sotto di lui nella mappa (la funzione della 073,
-- uguale tranne questo)
create or replace function public.avvisa_fasi_partenza(p_partner uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  p     public.partners;
  chi   uuid;
  sopra uuid;
  f     text;
  cosa  text;
begin
  select * into p from public.partners where id = p_partner;
  if not found or not public.in_percorso(p) then
    return;   -- non è un nuovo nel percorso: niente da fare
  end if;
  chi := coalesce((select i.creato_da from public.inviti i where i.usato_da = p.id order by i.usato_il desc limit 1), p.invitato_da);
  sopra := case when p.sponsor_id is distinct from chi
                 and exists (select 1 from public.partners s where s.id = p.sponsor_id and s.stato <> 'gestito')
                then p.sponsor_id end;
  foreach f in array array['2', '3', '4'] loop
    continue when exists (select 1 from public.notifiche_eventi e where e.chiave = 'fase' || f || '-' || p.id);
    if f = '2' then
      continue when p.incontro_sponsor is null
        or (select count(*) from public.persone x where x.proprietario = p.id and x.esito is distinct from 'cliente') < 30;
      cosa := 'ha fissato il primo incontro con il suo sponsor e scritto 30 nomi nella Lista.';
    elsif f = '3' then
      continue when not exists (select 1 from public.primi_ordini o where o.partner_id = p.id);
      cosa := case when public.primo_ordine_esito(p.id) = 'promozione'
                   then 'ha fatto il primo ordine: è il momento di un complimento.'
                   else 'ha fatto il primo ordine.' end;
    else
      continue when not exists (select 1 from public.activities a where a.partner_id = p.id and a.tipo = 'piano')
                 or not exists (select 1 from public.activities a where a.partner_id = p.id and a.tipo = 'cliente');
      cosa := 'ha mostrato il primo piano e ha il primo cliente: è il momento di un complimento.';
    end if;
    -- 074: il primo ordine non va a chi ha invitato se nella mappa la persona è in un'altra linea
    if not (f = '3' and chi is not null and p.sponsor_id is not null and not public.sotto_di(chi, p.id)) then
      perform public.avvisa(chi, 'fase' || f || '-' || p.id, 'Una persona che hai invitato ' || cosa);
    end if;
    if sopra is not null then
      perform public.avvisa(sopra, 'fase' || f || '-' || p.id, 'Un nuovo partner del tuo gruppo, sotto di te, ' || cosa);
    end if;
  end loop;
end;
$$;
revoke execute on function public.avvisa_fasi_partenza(uuid) from public, anon, authenticated;

-- «ordine confermato, in attesa della mappa» (la funzione della 064, uguale tranne questo)
create or replace function public.ordini_in_attesa(p_partner uuid default null)
returns table (id uuid)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if p_partner is not null and not public.vedo(p_partner) and not public.invitato_da_me(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return query
  select p.id
    from public.partners p
   where p.stato <> 'gestito'
     and (case when p_partner is null then p.invitato_da = io else p.id = p_partner end)
     and public.vedo_primo_ordine(p.id)   -- 074: solo la persona e la sua upline
     and exists (select 1 from public.ordini_personali o
                  where o.proprietario = p.id and o.stato = 'confermato' and o.persona_id is null
                    and o.data >= coalesce(p.data_iscrizione, '2000-01-01'::date))
     and not exists (select 1 from public.numeri_mese n
                      where n.partner_id = p.id and n.vpp > 0
                        and n.mese >= date_trunc('month', coalesce(p.data_iscrizione, '2000-01-01'::date))::date);
end;
$$;
revoke execute on function public.ordini_in_attesa(uuid) from public, anon, authenticated;
grant execute on function public.ordini_in_attesa(uuid) to authenticated;

-- ============================================================
-- Growup Team — 075: niente più termine del giorno 5 (4 dicembre 2026, scelte di Stefano)
-- Verificato da Stefano: Amway non permette a nessuno di modificare le mappe di un mese chiuso, quindi una mappa del mese
-- precedente importata dopo la chiusura è identica a quella già presente. Il mese di una mappa lo decide solo il «Mese di
-- competenza» del report (046): il termine del 5 per l'import non serviva e sparisce.
-- * Le registrazioni (contatti, inviti, piani, clienti…) valgono nel mese in corso e nel mese precedente, in qualsiasi
--   giorno (prima il mese precedente solo fino al giorno 5). Mai nel futuro, mai due mesi fa: come prima.
-- * L'impostazione «chiusura_mese_giorno» si toglie: nessuno la legge più.
-- * La notifica «Growup · oggi» non dice più «il mese di … si chiude il 5»; le altre parti restano come prima.
-- * Lo storico congelato (monthly_totals, chiudi_mese) dalla 063 non lo legge più l'app: la tabella e i dati restano, si
--   ferma solo l'attività pianificata del giorno 5 (075b, solo su Supabase).
-- Solo «create or replace» con la stessa firma e la riga dell'impostazione tolta. Per toglierla: 075_senza_termine_togli.sql.
-- ============================================================

-- ---- Mese aperto: il mese in corso e il precedente, senza un giorno di chiusura ----
create or replace function public.mese_aperto(p_data date)
returns boolean
language sql
stable
set search_path = public
as $$
  with oggi as (select (now() at time zone 'Europe/Rome')::date as d)
  select p_data <= oggi.d
     and date_trunc('month', p_data) >= date_trunc('month', oggi.d) - interval '1 month'
  from oggi
$$;

-- ---- L'impostazione del giorno di chiusura non serve più ----
delete from public.settings where chiave = 'chiusura_mese_giorno';

-- ---- La notifica del mattino senza la frase sulla chiusura del mese (il resto come nella 069) ----
-- ---- Cosa inviare (solo per il server): il riepilogo del mattino, gli avvisi degli appuntamenti, gli eventi ----
create or replace function public.notifiche_da_inviare(p_ora timestamptz default now())
returns table (telefono_id uuid, partner_id uuid, chiave text, endpoint text, p256dh text, auth text,
               titolo text, corpo text, url text)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  locale    timestamp := p_ora at time zone 'Europe/Rome';
  oggi      date := locale::date;
  mesi      text[] := array['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre',
                            'novembre','dicembre'];
  fine_mese date := (date_trunc('month', oggi) + interval '1 month - 1 day')::date;
begin
  /* il riepilogo del mattino: dalle 8:30 alle 8:34 (069: con il pianificatore ogni 5 minuti c'è un solo giro in questa
     finestra; in più notifiche_inviate impedisce di mandarlo due volte) */
  if locale::time >= time '08:30' and locale::time < time '08:35' then
    return query
    with chi as (
      select distinct t.partner_id as id from public.notifiche_telefoni t
       where not exists (select 1 from public.notifiche_inviate i
                          where i.partner_id = t.partner_id and i.chiave = 'mattino-' || oggi)
    ),
    vp as (
      select c.id,
             g.obiettivo_vp - n.vpp as manca,
             (n.dati_al at time zone 'Europe/Rome')::date as mappa_del
        from chi c
        join public.numeri_mese n on n.partner_id = c.id and n.mese = date_trunc('month', oggi)::date
        join public.monthly_goals g on g.partner_id = c.id and g.mese = date_trunc('month', oggi)::date
    ),
    parti as (
      select c.id,
             array_remove(array[
               case when coalesce(pv.persone, 0) = 1 then '1 persona da risentire'
                    when coalesce(pv.persone, 0) > 1 then pv.persone || ' persone da risentire' end,
               case when coalesce(pv.clienti, 0) = 1 then '1 cliente da sentire'
                    when coalesce(pv.clienti, 0) > 1 then pv.clienti || ' clienti da sentire' end,
               case when pv.seguimi then 'le azioni del Seguimi sono pronte' end,
               case when coalesce(v.manca, 0) > 0 and oggi > fine_mese - 5
                    then 'mancano ' || replace(rtrim(to_char(v.manca, 'FM999990.99'), '.'), '.', ',')
                         || ' VP al tuo obiettivo (mappa '
                         || case extract(day from v.mappa_del)::int when 1 then 'del 1°' when 8 then 'dell''8' when 11 then 'dell''11'
                                 else 'del ' || extract(day from v.mappa_del)::int end
                         || ' ' || mesi[extract(month from v.mappa_del)::int] || ')' end,
               case when exists (select 1 from public.partners f where f.sponsor_id = c.id)
                     and exists (select 1 from public.numeri_mese n where n.importato_da = c.id)
                     and (select max(n.dati_al) from public.numeri_mese n where n.partner_id = c.id)
                         < p_ora - interval '7 days'
                    then 'il report mappe ha ' || (oggi - (select max(n.dati_al) from public.numeri_mese n
                                                             where n.partner_id = c.id)::date) || ' giorni' end
             ], null) as p
        from chi c
        left join public.notifiche_previste pv on pv.partner_id = c.id and pv.giorno = oggi
        left join vp v on v.id = c.id
    )
    select t.id, t.partner_id, 'mattino-' || oggi, t.endpoint, t.p256dh, t.auth,
           'Growup · oggi', array_to_string(x.p, ' · '), './'
      from parti x join public.notifiche_telefoni t on t.partner_id = x.id
     where cardinality(x.p) > 0
     order by t.partner_id;
  end if;

  /* 069: gli avvisi degli appuntamenti con l'ora (Lista, Clienti, incontro con lo sponsor).
     «alle» è l'orario dell'avviso (ora italiana): parte nel primo giro da quell'orario a 5 minuti dopo, mai prima, una
     volta sola (notifiche_inviate), e solo se a quell'orario l'appuntamento era già salvato così («dal»).
     La chiave dell'avviso a 30 minuti resta quella di prima (040): un avviso già partito non riparte. */
  return query
  with app as (
    select p.id, p.proprietario as chi, p.esito, p.prossima_per as per, p.prossima_data as giorno, p.prossima_ora as ora,
           coalesce(p.prossima_avviso, 30) as anticipo, p.prossima_giorno_prima as ieri_ok, p.prossima_avviso_dal as dal
      from public.persone p
     where p.prossima_ora is not null and p.prossima_data between oggi - 1 and oggi + 8
  ),
  avvisi as (
    select a.chi, a.giorno, a.ora,
           'passo-' || a.id || '-' || a.giorno || '-' || to_char(a.ora, 'HH24:MI')
             || case when a.anticipo <> 30 then '-' || a.anticipo else '' end as k,
           (a.giorno + a.ora) - make_interval(mins => a.anticipo) as alle, a.dal,
           case when a.anticipo = 0 then 'È l''ora del tuo appuntamento. Tocca per aprire la sua scheda.'
                when a.esito = 'cliente' then 'Hai un passo da fare con un tuo cliente. Tocca per aprire la sua scheda.'
                else 'Hai un passo da fare con una persona della tua Lista. Tocca per aprire la sua scheda.' end as testo,
           './?apri=' || case when a.esito = 'cliente' then 'cliente' else 'contatto' end || '&id=' || a.id as dove
      from app a
     where a.anticipo >= 0
    union all
    /* il secondo avviso, solo per il piano: il giorno prima alla stessa ora (mai se l'avviso scelto è già il giorno prima) */
    select a.chi, a.giorno, a.ora,
           'piano-ieri-' || a.id || '-' || a.giorno || '-' || to_char(a.ora, 'HH24:MI'),
           (a.giorno + a.ora) - interval '1 day', a.dal,
           'Domani hai un piano: conferma l''appuntamento.',
           './?apri=' || case when a.esito = 'cliente' then 'cliente' else 'contatto' end || '&id=' || a.id
      from app a
     where a.per = 'piano' and a.ieri_ok and a.anticipo <> 1440
    union all
    /* l'incontro con lo sponsor (percorso di partenza): solo il partner stesso */
    select p.id, p.incontro_sponsor, p.incontro_sponsor_ora,
           'incontro-' || p.id || '-' || p.incontro_sponsor || '-' || to_char(p.incontro_sponsor_ora, 'HH24:MI')
             || '-' || coalesce(p.incontro_avviso, 30),
           (p.incontro_sponsor + p.incontro_sponsor_ora) - make_interval(mins => coalesce(p.incontro_avviso, 30)),
           p.incontro_avviso_dal,
           case when coalesce(p.incontro_avviso, 30) = 0 then 'È l''ora del tuo appuntamento. Tocca per aprire il percorso.'
                else 'Hai l''incontro con il tuo sponsor. Tocca per aprire il percorso.' end,
           './?apri=incontro'
      from public.partners p
     where p.incontro_sponsor_ora is not null and p.incontro_sponsor between oggi - 1 and oggi + 8
       and coalesce(p.incontro_avviso, 30) >= 0
  )
  select t.id, t.partner_id, v.k, t.endpoint, t.p256dh, t.auth,
         public.titolo_avviso(v.giorno, v.ora, oggi), v.testo, v.dove
    from avvisi v
    join public.notifiche_telefoni t on t.partner_id = v.chi
   where v.alle <= locale and v.alle >= locale - interval '5 minutes'
     and (v.dal is null or (v.alle at time zone 'Europe/Rome') >= v.dal)
     and not exists (select 1 from public.notifiche_inviate i where i.partner_id = v.chi and i.chiave = v.k)
   order by t.partner_id;

  /* 041: gli avvisi degli eventi (inviti usati, persone messe al loro posto), al primo giro dopo l'evento */
  return query
  select t.id, t.partner_id, 'evento-' || e.chiave, t.endpoint, t.p256dh, t.auth, e.titolo, e.corpo, e.url
    from public.notifiche_eventi e
    join public.notifiche_telefoni t on t.partner_id = e.partner_id
   where e.creato_il > p_ora - interval '2 days'
     and not exists (select 1 from public.notifiche_inviate i where i.partner_id = e.partner_id
                      and i.chiave = 'evento-' || e.chiave)
   order by t.partner_id;
end;
$$;
revoke execute on function public.notifiche_da_inviare(timestamptz) from public, anon, authenticated;
grant execute on function public.notifiche_da_inviare(timestamptz) to service_role;

-- ============================================================
-- Growup Team — 076: la mappa di un mese chiuso già presente non cambia niente (4 dicembre 2026, punto 3 di Stefano)
-- Amway non permette a nessuno di modificare le mappe di un mese chiuso: una mappa di quel mese scaricata dopo la fine del
-- mese (la «mappa di chiusura») è quella definitiva, e ogni altra mappa dello stesso mese importata dopo è identica.
-- * mappa_chiusura_presente(partner, mese): c'è una mappa di chiusura di quel mese per quella persona, cioè i suoi numeri
--   del mese vengono da un file SCARICATO dal 1° del mese dopo in poi (data e ora del file, ora italiana; non l'ora
--   dell'import), importato da lei stessa o da un admin (l'admin copre tutto il gruppo). Una mappa di chiusura salvata su di
--   lei da un altro partner non la blocca: la sua mappa la può sostituire.
-- * importa_mappa e salva_mese_passato: se per quel mese chiuso la mappa di chiusura di chi importa c'è già, si fermano
--   subito con «mappa_gia_presente», prima di scrivere qualsiasi cosa: niente doppioni, nessun dato cambiato (numeri,
--   posizioni, fotografia), nessun avviso (allo sponsor, complimenti, «è al suo posto nella mappa»), nessuna festa.
--   L'app mostra «Mappa di novembre già presente: nessuna novità».
-- * La prima mappa di chiusura di un mese si importa come sempre, in qualsiasi giorno (anche se c'era già una mappa di
--   metà mese): è l'aggiornamento vero.
-- * salva_numero: i numeri di una mappa di chiusura li sostituisce l'import di un admin (che fa sempre fede, 051); un partner
--   solo i propri, e solo se non li ha scritti un admin. Mai quelli di un altro, anche con un file che dice di essere più recente.
-- Solo una funzione nuova e «create or replace» con la stessa firma (il resto come nella 051 e nella 072).
-- Per toglierla: 076_mappa_gia_presente_togli.sql.
-- ============================================================

create or replace function public.mappa_chiusura_presente(p_partner uuid, p_mese date)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.numeri_mese n
                  where n.partner_id = p_partner and n.mese = date_trunc('month', p_mese)::date
                    and (n.dati_al at time zone 'Europe/Rome') >= date_trunc('month', p_mese)::date + interval '1 month'
                    -- vale come «già presente» solo se l'ha importata la persona stessa o un admin (o una riga di prima della 048)
                    and (n.importato_da is null or n.importato_da = p_partner
                         or exists (select 1 from public.partners x where x.id = n.importato_da and x.is_admin)))
$$;
revoke execute on function public.mappa_chiusura_presente(uuid, date) from public, anon, authenticated;

-- ---- 076: i numeri di una mappa di chiusura li cambia l'admin; un partner solo i propri, se non li ha scritti un admin ----
-- La data di scaricamento la manda il telefono: senza questa regola chi sta sopra potrebbe salvare su un downline numeri di un
-- mese chiuso con una data finta dopo la fine del mese, e bloccarli per sempre. L'import dell'admin rimette sempre a posto.
create or replace function public.salva_numero(p_chi uuid, p_partner uuid, p_mese date, r jsonb, p_dati_al timestamptz)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  m     date := date_trunc('month', p_mese)::date;
  admin boolean := coalesce((select is_admin from public.partners where id = p_chi), false);
  n     int;
begin
  update public.partners set confermato_il = now()
   where id = p_partner and stato <> 'gestito' and confermato_il is null;
  if not (r ? 'vpg') then
    return false;
  end if;
  insert into public.numeri_mese (partner_id, mese, vpp, vpg, percentuale, linee, linee_nascoste, dati_al, importato_da)
  values (p_partner, m, coalesce((r->>'vpp')::numeric, 0), coalesce((r->>'vpg')::numeric, 0), nullif(r->>'percentuale', '')::int,
          case when jsonb_typeof(r->'linee') = 'array' then r->'linee' else '[]' end,
          coalesce((r->>'nascoste')::boolean, false), p_dati_al, p_chi)
  on conflict (partner_id, mese) do update
    set vpp = excluded.vpp, vpg = excluded.vpg, percentuale = excluded.percentuale, linee = excluded.linee,
        linee_nascoste = excluded.linee_nascoste, dati_al = excluded.dati_al, importato_da = excluded.importato_da,
        aggiornato_il = now()
    where admin
       or (public.numeri_mese.dati_al <= excluded.dati_al
           -- 076: la mappa di chiusura di un mese chiuso la sostituisce l'import di un admin; un partner solo se sono i suoi
           -- numeri e non li ha scritti un admin (così corregge una mappa di chiusura salvata su di lui da un altro partner)
           and not (m < date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date
                    and (public.numeri_mese.dati_al at time zone 'Europe/Rome') >= m + interval '1 month'
                    and not (p_chi = p_partner and public.numeri_mese.importato_da is not null
                             and not exists (select 1 from public.partners x where x.id = public.numeri_mese.importato_da and x.is_admin))));
  get diagnostics n = row_count;
  return n > 0;
end;
$$;
revoke execute on function public.salva_numero(uuid, uuid, date, jsonb, timestamptz) from public, anon, authenticated;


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
  -- 076: un mese chiuso con la mappa di chiusura già presente non cambia più (Amway non cambia le mappe dopo la
  -- chiusura): nessuna scrittura, nessun avviso
  if m < date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date and public.mappa_chiusura_presente(io, m) then
    raise exception 'mappa_gia_presente';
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
  -- 076: un mese chiuso con la mappa di chiusura già presente non cambia più (Amway non cambia le mappe dopo la
  -- chiusura): nessuna scrittura, nessun avviso
  if m < date_trunc('month', (now() at time zone 'Europe/Rome')::date)::date and public.mappa_chiusura_presente(io, m) then
    raise exception 'mappa_gia_presente';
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

-- ============================================================
-- Growup Team — 077: nessun promemoria di import nella notifica del mattino (4 dicembre 2026, punto 4 di Stefano)
-- Il promemoria dell'import ora è uno solo e lo vede solo l'admin, nell'app: «! Manca la mappa di chiusura di …: importala
-- quando puoi», finché per il mese appena chiuso manca la mappa di chiusura (076). Gli altri partner non vedono nessun
-- promemoria di import. Quindi dalla notifica «Growup · oggi» si toglie la frase «il report mappe ha N giorni» (039), per
-- tutti; le altre parti restano come nella 075 (persone e clienti da sentire, Seguimi, VP che mancano all'obiettivo).
-- Solo «create or replace» con la stessa firma. Per toglierla: rilanciare la parte della notifica di 075_senza_termine.sql.
-- ============================================================

-- ---- Cosa inviare (solo per il server): il riepilogo del mattino, gli avvisi degli appuntamenti, gli eventi ----
create or replace function public.notifiche_da_inviare(p_ora timestamptz default now())
returns table (telefono_id uuid, partner_id uuid, chiave text, endpoint text, p256dh text, auth text,
               titolo text, corpo text, url text)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  locale    timestamp := p_ora at time zone 'Europe/Rome';
  oggi      date := locale::date;
  mesi      text[] := array['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre',
                            'novembre','dicembre'];
  fine_mese date := (date_trunc('month', oggi) + interval '1 month - 1 day')::date;
begin
  /* il riepilogo del mattino: dalle 8:30 alle 8:34 (069: con il pianificatore ogni 5 minuti c'è un solo giro in questa
     finestra; in più notifiche_inviate impedisce di mandarlo due volte) */
  if locale::time >= time '08:30' and locale::time < time '08:35' then
    return query
    with chi as (
      select distinct t.partner_id as id from public.notifiche_telefoni t
       where not exists (select 1 from public.notifiche_inviate i
                          where i.partner_id = t.partner_id and i.chiave = 'mattino-' || oggi)
    ),
    vp as (
      select c.id,
             g.obiettivo_vp - n.vpp as manca,
             (n.dati_al at time zone 'Europe/Rome')::date as mappa_del
        from chi c
        join public.numeri_mese n on n.partner_id = c.id and n.mese = date_trunc('month', oggi)::date
        join public.monthly_goals g on g.partner_id = c.id and g.mese = date_trunc('month', oggi)::date
    ),
    parti as (
      select c.id,
             array_remove(array[
               case when coalesce(pv.persone, 0) = 1 then '1 persona da risentire'
                    when coalesce(pv.persone, 0) > 1 then pv.persone || ' persone da risentire' end,
               case when coalesce(pv.clienti, 0) = 1 then '1 cliente da sentire'
                    when coalesce(pv.clienti, 0) > 1 then pv.clienti || ' clienti da sentire' end,
               case when pv.seguimi then 'le azioni del Seguimi sono pronte' end,
               case when coalesce(v.manca, 0) > 0 and oggi > fine_mese - 5
                    then 'mancano ' || replace(rtrim(to_char(v.manca, 'FM999990.99'), '.'), '.', ',')
                         || ' VP al tuo obiettivo (mappa '
                         || case extract(day from v.mappa_del)::int when 1 then 'del 1°' when 8 then 'dell''8' when 11 then 'dell''11'
                                 else 'del ' || extract(day from v.mappa_del)::int end
                         || ' ' || mesi[extract(month from v.mappa_del)::int] || ')' end
             ], null) as p
        from chi c
        left join public.notifiche_previste pv on pv.partner_id = c.id and pv.giorno = oggi
        left join vp v on v.id = c.id
    )
    select t.id, t.partner_id, 'mattino-' || oggi, t.endpoint, t.p256dh, t.auth,
           'Growup · oggi', array_to_string(x.p, ' · '), './'
      from parti x join public.notifiche_telefoni t on t.partner_id = x.id
     where cardinality(x.p) > 0
     order by t.partner_id;
  end if;

  /* 069: gli avvisi degli appuntamenti con l'ora (Lista, Clienti, incontro con lo sponsor).
     «alle» è l'orario dell'avviso (ora italiana): parte nel primo giro da quell'orario a 5 minuti dopo, mai prima, una
     volta sola (notifiche_inviate), e solo se a quell'orario l'appuntamento era già salvato così («dal»).
     La chiave dell'avviso a 30 minuti resta quella di prima (040): un avviso già partito non riparte. */
  return query
  with app as (
    select p.id, p.proprietario as chi, p.esito, p.prossima_per as per, p.prossima_data as giorno, p.prossima_ora as ora,
           coalesce(p.prossima_avviso, 30) as anticipo, p.prossima_giorno_prima as ieri_ok, p.prossima_avviso_dal as dal
      from public.persone p
     where p.prossima_ora is not null and p.prossima_data between oggi - 1 and oggi + 8
  ),
  avvisi as (
    select a.chi, a.giorno, a.ora,
           'passo-' || a.id || '-' || a.giorno || '-' || to_char(a.ora, 'HH24:MI')
             || case when a.anticipo <> 30 then '-' || a.anticipo else '' end as k,
           (a.giorno + a.ora) - make_interval(mins => a.anticipo) as alle, a.dal,
           case when a.anticipo = 0 then 'È l''ora del tuo appuntamento. Tocca per aprire la sua scheda.'
                when a.esito = 'cliente' then 'Hai un passo da fare con un tuo cliente. Tocca per aprire la sua scheda.'
                else 'Hai un passo da fare con una persona della tua Lista. Tocca per aprire la sua scheda.' end as testo,
           './?apri=' || case when a.esito = 'cliente' then 'cliente' else 'contatto' end || '&id=' || a.id as dove
      from app a
     where a.anticipo >= 0
    union all
    /* il secondo avviso, solo per il piano: il giorno prima alla stessa ora (mai se l'avviso scelto è già il giorno prima) */
    select a.chi, a.giorno, a.ora,
           'piano-ieri-' || a.id || '-' || a.giorno || '-' || to_char(a.ora, 'HH24:MI'),
           (a.giorno + a.ora) - interval '1 day', a.dal,
           'Domani hai un piano: conferma l''appuntamento.',
           './?apri=' || case when a.esito = 'cliente' then 'cliente' else 'contatto' end || '&id=' || a.id
      from app a
     where a.per = 'piano' and a.ieri_ok and a.anticipo <> 1440
    union all
    /* l'incontro con lo sponsor (percorso di partenza): solo il partner stesso */
    select p.id, p.incontro_sponsor, p.incontro_sponsor_ora,
           'incontro-' || p.id || '-' || p.incontro_sponsor || '-' || to_char(p.incontro_sponsor_ora, 'HH24:MI')
             || '-' || coalesce(p.incontro_avviso, 30),
           (p.incontro_sponsor + p.incontro_sponsor_ora) - make_interval(mins => coalesce(p.incontro_avviso, 30)),
           p.incontro_avviso_dal,
           case when coalesce(p.incontro_avviso, 30) = 0 then 'È l''ora del tuo appuntamento. Tocca per aprire il percorso.'
                else 'Hai l''incontro con il tuo sponsor. Tocca per aprire il percorso.' end,
           './?apri=incontro'
      from public.partners p
     where p.incontro_sponsor_ora is not null and p.incontro_sponsor between oggi - 1 and oggi + 8
       and coalesce(p.incontro_avviso, 30) >= 0
  )
  select t.id, t.partner_id, v.k, t.endpoint, t.p256dh, t.auth,
         public.titolo_avviso(v.giorno, v.ora, oggi), v.testo, v.dove
    from avvisi v
    join public.notifiche_telefoni t on t.partner_id = v.chi
   where v.alle <= locale and v.alle >= locale - interval '5 minutes'
     and (v.dal is null or (v.alle at time zone 'Europe/Rome') >= v.dal)
     and not exists (select 1 from public.notifiche_inviate i where i.partner_id = v.chi and i.chiave = v.k)
   order by t.partner_id;

  /* 041: gli avvisi degli eventi (inviti usati, persone messe al loro posto), al primo giro dopo l'evento */
  return query
  select t.id, t.partner_id, 'evento-' || e.chiave, t.endpoint, t.p256dh, t.auth, e.titolo, e.corpo, e.url
    from public.notifiche_eventi e
    join public.notifiche_telefoni t on t.partner_id = e.partner_id
   where e.creato_il > p_ora - interval '2 days'
     and not exists (select 1 from public.notifiche_inviate i where i.partner_id = e.partner_id
                      and i.chiave = 'evento-' || e.chiave)
   order by t.partner_id;
end;
$$;
revoke execute on function public.notifiche_da_inviare(timestamptz) from public, anon, authenticated;
grant execute on function public.notifiche_da_inviare(timestamptz) to service_role;

-- ============================================================
-- Growup Team — 078: le linee nascoste dallo schema «La tua struttura reale» (9 dicembre 2026, scelta di Stefano)
-- Nella scheda Obiettivo, sotto «Il modello da duplicare», la card «La tua struttura reale» mostra un pallino per ogni linea
-- frontale della mappa del mese. Ogni pallino si può nascondere (per le linee "morte") e rimostrare.
-- Regole di Stefano:
-- * le linee nascoste le vede e le cambia SOLO il partner (come strategia_caselle: nessun upline, nessun admin);
-- * si nasconde solo una propria linea frontale, che il partner vede (vedo);
-- * nascondere vale solo per lo schema: la persona resta nel Gruppo e in tutto il resto dell'app (nessun'altra tabella o
--   funzione la legge);
-- * se la linea esce dalla mappa (fuori_report_dal) o non è più una sua linea frontale (cambia lo sponsor), la scelta si
--   cancella da sola; con la persona cancellata se ne va anche la riga (on delete cascade).
-- SOLO COSE NUOVE: una tabella, una funzione, un trigger su partners (dopo l'aggiornamento: non cambia la riga).
-- Per toglierla: 078_schema_linee_nascoste_togli.sql.
-- ============================================================

create table if not exists public.schema_linee_nascoste (
  partner_id   uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  persona_id   uuid not null references public.partners(id) on delete cascade,
  nascosta_il  timestamptz not null default now(),
  primary key (partner_id, persona_id),
  check (persona_id <> partner_id)
);
-- la chiave primaria copre partner_id; persona_id serve al trigger qui sotto e alla cancellazione a cascata
create index if not exists schema_linee_nascoste_persona_idx on public.schema_linee_nascoste (persona_id);

alter table public.schema_linee_nascoste enable row level security;
drop policy if exists schema_linee_nascoste_mie on public.schema_linee_nascoste;
create policy schema_linee_nascoste_mie on public.schema_linee_nascoste for all to authenticated
  using (partner_id = (select public.my_partner_id()))
  with check (partner_id = (select public.my_partner_id())
              and exists (select 1 from public.partners f
                           where f.id = persona_id and f.sponsor_id = partner_id
                             and f.fuori_report_dal is null and public.vedo(f.id)));
revoke all on public.schema_linee_nascoste from public, anon, authenticated;
grant select, insert, delete on public.schema_linee_nascoste to authenticated;

/* la linea esce dalla mappa o cambia sponsor: la sua scelta si cancella da sola */
create or replace function public.schema_linee_nascoste_pulisci()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.schema_linee_nascoste n
   where n.persona_id = new.id
     and (new.fuori_report_dal is not null or n.partner_id is distinct from new.sponsor_id);
  return null;
end;
$$;
revoke execute on function public.schema_linee_nascoste_pulisci() from public, anon, authenticated;
drop trigger if exists partners_schema_linee_nascoste on public.partners;
create trigger partners_schema_linee_nascoste after update of sponsor_id, fuori_report_dal on public.partners
  for each row
  when (new.sponsor_id is distinct from old.sponsor_id or new.fuori_report_dal is distinct from old.fuori_report_dal)
  execute function public.schema_linee_nascoste_pulisci();

-- ============================================================
-- Growup Team — 079: la data di iscrizione arriva solo dalla mappa (10 dicembre 2026, decisione di Stefano)
-- La data di iscrizione di un partner (partners.data_iscrizione) si prende SOLO dalla «Data di ingresso» delle mappe Amway
-- importate (044b). Nessun'altra data (scritta a mano all'ingresso, passi della Lista, inviti) è una data di iscrizione.
-- Cosa cambia:
-- 1. entra_con_invito non chiede più la data: chi è già nella mappa tiene quella della mappa (prima veniva sostituita da
--    quella scritta a mano, o cancellata se il campo restava vuoto); chi non è ancora nella mappa resta senza data finché una
--    mappa importata non la porta.
-- 2. Nessuno può più cambiare la propria data direttamente (il permesso c'era dalla 002 e non si usava nell'app).
-- 3. Il percorso di partenza lo decide la qualifica dichiarata all'ingresso (scelta di Stefano): chi sceglie «Inizio» ha il
--    percorso, chi dichiara una percentuale o una qualifica ha l'app per chi è già in attività (inizia_nuovo, in_percorso;
--    come inAttivita() nell'app). Prima lo decideva la data scritta a mano (entro 30 giorni dall'ingresso nell'app).
--    partenze() dà anche inizia_nuovo, così lo sponsor vede la stessa regola.
-- 4. Tolte del tutto le vecchie funzioni degli inserimenti a mano (aggiungi_partner, aggiungi_con_codice, inserisci_in_mezzo,
--    inserisci_in_mezzo_con_codice): erano già chiuse per tutti dalla 016 e accettavano una data scritta a mano.
-- 5. Dati: le date scritte a mano di chi usa l'app e non è mai stato in una mappa si tolgono (oggi 2 profili di prova).
-- L'import della mappa resta l'unico punto che scrive la data: se una riga della mappa non ha una data valida resta quella
-- della mappa precedente (che ora può venire solo da una mappa).
-- Per toglierla: 079_data_solo_mappa_togli.sql (le date tolte al punto 5 e le funzioni del punto 4 non tornano).
-- ============================================================

-- ---- 2: la data non si cambia a mano ----
revoke update (data_iscrizione) on public.partners from authenticated;

-- ---- 3: chi inizia da nuovo, dalla qualifica dichiarata all'ingresso ----
-- «Inizio» = nessuna qualifica (o solo una tappa del percorso) e nessuna percentuale; l'admin (la radice) mai
create or replace function public.inizia_nuovo(p public.partners)
returns boolean
language sql
stable
set search_path = public
as $$
  select p.stato <> 'gestito' and not p.is_admin   -- la radice non è mai nel percorso
     and (p.qualifica_iniziale is null or p.qualifica_iniziale in ('primo_ordine', 'primi_clienti'))
     and coalesce(p.percentuale_iniziale, 0) = 0
$$;

-- il nuovo nel percorso di partenza (come percorsoAttivo() nell'app): ha scelto «Inizio» e non ha finito la partenza
create or replace function public.in_percorso(p public.partners)
returns boolean
language sql
stable
set search_path = public
as $$
  select public.inizia_nuovo(p) and p.partenza_completata_il is null
$$;
revoke execute on function public.inizia_nuovo(public.partners), public.in_percorso(public.partners)
  from public, anon, authenticated;

-- ---- 1: si entra con l'invito senza data di iscrizione ----
drop function if exists public.entra_con_invito(text, date, text, date, integer, integer);
create or replace function public.entra_con_invito(p_codice text,
  p_qualifica text default null, p_qualifica_mese date default null, p_pagamenti integer default 0,
  p_percentuale integer default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid     uuid := auth.uid();
  chiave  text := public.nuova_chiave_segreta();
  i       public.inviti;
  copia   uuid;
  p       public.partners;
begin
  if uid is null then
    raise exception 'non_autenticato';
  end if;
  if exists (select 1 from public.accessi where user_id = uid) then
    raise exception 'profilo_esistente';
  end if;
  if coalesce(p_codice, '') !~* '^[0-9a-f]{32}$' then
    raise exception 'invito_non_valido';
  end if;
  select * into i from public.inviti where codice_hash = public.impronta(p_codice) for update;
  if not found or not exists (select 1 from public.partners s where s.id = i.creato_da and s.bloccato_il is null) then
    raise exception 'invito_non_valido';
  end if;
  if i.usato_il is not null then raise exception 'invito_usato'; end if;
  if i.annullato_il is not null then raise exception 'invito_annullato'; end if;
  if i.scade_il <= now() then raise exception 'invito_scaduto'; end if;
  if p_qualifica is not null
     and not exists (select 1 from public.stage_requirements s where s.chiave = p_qualifica) then
    raise exception 'qualifica_non_valida';
  end if;
  if p_percentuale is not null and p_percentuale not in (3, 6, 9, 12, 15, 18, 21) then
    raise exception 'percentuale_non_valida';
  end if;
  if exists (select 1 from public.partners where codice_amway = i.codice_amway and stato <> 'gestito') then
    raise exception 'codice_amway_attivo';
  end if;

  if exists (select 1 from public.partners where codice_amway = i.codice_amway and stato = 'gestito') then
    -- già nella mappa: prende il suo posto, solo se chi ha invitato le sta sopra
    select x.id into copia from public.partners x
     where x.codice_amway = i.codice_amway and x.stato = 'gestito'
       and exists (
         with recursive su(id, sponsor_id, livello) as (
           select y.id, y.sponsor_id, 0 from public.partners y where y.id = x.sponsor_id
           union all
           select y.id, y.sponsor_id, su.livello + 1 from public.partners y join su on y.id = su.sponsor_id
           where su.livello < 200
         )
         select 1 from su where su.id = i.creato_da)
     order by (x.gestore_id = i.creato_da) desc, public.profondita(x.gestore_id) desc, x.creato_il, x.id
     limit 1;
    if copia is null then
      raise exception 'codice_amway_altra_linea';
    end if;
    -- l'invito si segna prima: partners_avvisi lo legge per avvisare chi ha invitato
    update public.inviti set usato_il = now(), usato_da = copia where id = i.id;
    update public.partners
       set nome = i.nome, chiave_hash = public.impronta(chiave),   -- 079: la data di iscrizione resta quella della mappa
           qualifica_iniziale = p_qualifica, percentuale_iniziale = p_percentuale,
           qualifica_iniziale_mese = date_trunc('month', p_qualifica_mese)::date,
           pagamenti_iniziali = coalesce(p_pagamenti, 0), privacy_accettata_il = now(), ultimo_aggiornamento = now(),
           partenza_confermata_il = case when p_qualifica is null and p_percentuale is null then now() end,
           partenza_confermata_da = null,
           -- 066: chi ha invitato si segna anche per chi era già nella mappa (prima solo per chi entrava in attesa)
           invitato_da = i.creato_da, invitato_il = now()
     where id = copia;
    perform public.diventa_attivo(copia);   -- confermato subito; l'avviso «al suo posto» parte da partners_avvisi
    select * into p from public.partners where id = copia;
  else
    -- non ancora nella mappa: resta in attesa sotto chi l'ha invitato
    -- 052: invitato dall'admin nel gruppo di un Platino nascosto: entra sotto il Platino (o tra chi usa l'app e il suo
    -- sponsor) e può importare la sua mappa anche se è in attesa. Si ricontrolla adesso: se nel frattempo il Platino usa
    -- l'app (o il posto non è più nel suo gruppo), l'invito non vale più
    if i.area_platino is not null and (not public.platino_nascosto(i.area_platino)
         or (i.sotto_id is distinct from i.area_platino and not public.sotto_di(i.area_platino, i.sotto_id))) then
      raise exception 'invito_non_valido';
    end if;
    -- 079: senza data di iscrizione: arriva solo dalla mappa, quando la persona compare in una mappa importata
    insert into public.partners (nome, sponsor_id, stato, chiave_hash, codice_amway,
                                 qualifica_iniziale, percentuale_iniziale, qualifica_iniziale_mese, pagamenti_iniziali,
                                 privacy_accettata_il, ultimo_aggiornamento, area_platino)
    values (i.nome, coalesce(i.sotto_id, i.creato_da), 'attivo', public.impronta(chiave), i.codice_amway,
            p_qualifica, p_percentuale, date_trunc('month', p_qualifica_mese)::date, coalesce(p_pagamenti, 0),
            now(), now(), i.area_platino)
    returning * into p;
    update public.partners set creato_da = p.id where id = p.id returning * into p;
    if i.sopra_di is not null and public.area_platino_di(i.sopra_di) is not distinct from i.area_platino then
      update public.partners set sponsor_id = p.id where id = i.sopra_di and sponsor_id is not distinct from i.sotto_id;
    end if;
    perform public.avvisa(i.creato_da, 'entrato-' || p.id,
      'Una persona che hai invitato è entrata in Growup. Resta in attesa finché una mappa importata non la mette al suo posto.');
  end if;

  update public.inviti set usato_il = now(), usato_da = p.id where id = i.id;
  -- gli altri inviti aperti con lo stesso codice non servono più
  update public.inviti set annullato_il = now()
   where codice_amway = i.codice_amway and id <> i.id and usato_il is null and annullato_il is null;
  insert into public.accessi (user_id, partner_id) values (uid, p.id);
  return jsonb_build_object('profilo', to_jsonb(p) - 'chiave_hash', 'chiave', chiave);
end;
$$;
revoke execute on function public.entra_con_invito(text, text, date, integer, integer) from public, anon;
grant execute on function public.entra_con_invito(text, text, date, integer, integer) to authenticated;

-- ---- 3: partenze() con inizia_nuovo (una colonna in più, quindi si ricrea) ----
drop function if exists public.partenze(uuid);
create function public.partenze(p_partner uuid default null)
returns table (id uuid, nome text, stato text, data_iscrizione date, ingresso date, incontro_sponsor date,
               partenza_completata_il timestamptz, punto_upline date, punto_upline_fatto date, ha_perche boolean,
               nomi_lista int, vp_dal_ingresso numeric, contatti int, invitati int, piani int, clienti int,
               ha_gruppo boolean, mappa_importata boolean, invitato_da_me boolean, altra_linea boolean,
               inizia_nuovo boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  /* chi ho invitato lo vedo anche mentre è «in attesa della mappa» (ancora fuori dalla struttura) */
  if p_partner is not null and not public.vedo(p_partner) and not public.invitato_da_me(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return query
  select p.id, p.nome, p.stato, p.data_iscrizione,
         coalesce(p.privacy_accettata_il, p.creato_il)::date,
         p.incontro_sponsor, p.partenza_completata_il, p.punto_upline, p.punto_upline_fatto,
         exists (select 1 from public.obiettivi o where o.partner_id = p.id and length(btrim(coalesce(o.perche, ''))) > 0),
         (select count(*)::int from public.persone x where x.proprietario = p.id and x.esito is distinct from 'cliente'),
         -- 074: il primo ordine solo alla persona e alla sua upline
         case when public.vedo_primo_ordine(p.id) then (select o.vpp from public.primi_ordini o where o.partner_id = p.id) end,
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'contatto'),
         (select count(*)::int from public.passi s where s.proprietario = p.id and s.tipo = 'invito'),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'piano'),
         (select coalesce(sum(a.quantita), 0)::int from public.activities a where a.partner_id = p.id and a.tipo = 'cliente'),
         exists (select 1 from public.partners f where f.sponsor_id = p.id),
         exists (select 1 from public.numeri_mese n where n.importato_da = p.id),
         p.invitato_da = io,
         p.sponsor_id is not null and p.id <> io and not public.sotto_di(io, p.id),
         public.inizia_nuovo(p)   -- 079: il percorso lo decide la qualifica dichiarata all'ingresso
    from public.partners p
   where p.stato <> 'gestito'
     and (case when p_partner is null then p.invitato_da = io else p.id = p_partner end);
end;
$$;
revoke execute on function public.partenze(uuid) from public, anon, authenticated;
grant execute on function public.partenze(uuid) to authenticated;
-- ---- 4: via le vecchie funzioni degli inserimenti a mano (prima i due «con codice», che chiamano le altre) ----
drop function if exists public.aggiungi_con_codice(text, uuid, text, date, text, int, date, int);
drop function if exists public.inserisci_in_mezzo_con_codice(text, uuid[], text, date, text, int, date, int);
drop function if exists public.aggiungi_partner(text, uuid, date, text, int, date, int);
drop function if exists public.inserisci_in_mezzo(text, uuid[], date, text, int, date, int);

-- ---- 5: le date scritte a mano di chi non è mai stato in una mappa ----
update public.partners set data_iscrizione = null
 where stato <> 'gestito' and data_iscrizione is not null and mappa_mese is null and posizione_importata_il is null;

-- ------------------------------------------------------------
-- ============================================================
-- Growup Team — 080: il contatto della Lista resta collegato al suo invito (10 dicembre 2026, punto 3 di Stefano)
-- «Invitalo in Growup» dalla scheda di un contatto della Lista crea un invito che ricorda da quale contatto parte
-- (inviti.persona_id). Così il contatto prende il codice Amway che lo sponsor scrive in Invita, senza campi nuovi da compilare.
-- Regole di Stefano:
-- * il collegamento resta anche se l'invito scade, viene annullato o rigenerato; se dal contatto si fa un invito nuovo con un
--   codice diverso, vale l'ultimo;
-- * la data di iscrizione si dà solo se quel codice è di una persona della propria downline nella mappa (vedo, mai sé stessi):
--   mai upline o altre linee, e un codice fuori dalla propria struttura non dice niente;
-- * la Lista resta privata: persona_id non si legge dal telefono (nessun permesso sulla colonna) e lista_partner() dà solo
--   i contatti di chi chiama; l'upline non vede mai il contatto né il collegamento.
-- SOLO COSE NUOVE: una colonna (vuota per gli inviti di prima), la funzione crea_invito con un parametro in più (facoltativo),
-- una funzione nuova. Per toglierla: 080_lista_e_invito_togli.sql.
-- ============================================================

alter table public.inviti add column if not exists persona_id uuid references public.persone(id) on delete set null;
create index if not exists inviti_persona_id on public.inviti (persona_id);
-- nessun grant su persona_id: il collegamento si legge solo con lista_partner()

drop function if exists public.crea_invito(text, text);
create or replace function public.crea_invito(p_nome text, p_codice_amway text, p_persona uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  io     uuid := public.my_partner_id();
  me     public.partners;
  codice text := nullif(regexp_replace(coalesce(p_codice_amway, ''), '[^0-9]', '', 'g'), '');
  chiave text := public.nuova_chiave_segreta();
  i      public.inviti;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into me from public.partners where id = io;
  if me.confermato_il is null and not me.is_admin then
    raise exception 'in_attesa';
  end if;
  -- 080: la persona della Lista da cui parte l'invito, solo una delle proprie
  if p_persona is not null and not exists (select 1 from public.persone where id = p_persona and proprietario = io) then
    raise exception 'non_autorizzato';
  end if;
  if length(btrim(coalesce(p_nome, ''))) = 0 then
    raise exception 'nome_mancante';
  end if;
  if codice is null then
    raise exception 'codice_amway_mancante';
  end if;
  if codice !~ '^[0-9]{4,12}$' then
    raise exception 'codice_amway_non_valido';
  end if;
  if exists (select 1 from public.codici_tolti where codice_amway = codice) then
    raise exception 'codice_tolto';
  end if;
  if exists (select 1 from public.partners where codice_amway = codice and stato <> 'gestito') then
    raise exception 'codice_amway_attivo';
  end if;
  -- già nella mappa: l'invito lo crea solo chi le sta sopra
  if exists (select 1 from public.partners where codice_amway = codice and stato = 'gestito')
     and not exists (select 1 from public.partners x where x.codice_amway = codice and x.stato = 'gestito'
                      and x.id <> io and public.is_in_downline(x.id)) then
    raise exception 'codice_amway_altra_linea';
  end if;
  if (select count(*) from public.inviti where creato_da = io and usato_il is null and annullato_il is null
        and scade_il > now()) >= 50 then
    raise exception 'troppi_inviti';
  end if;
  insert into public.inviti (codice_hash, creato_da, nome, codice_amway, scade_il, persona_id)
  values (public.impronta(chiave), io, left(btrim(p_nome), 80), codice, now() + interval '7 days', p_persona)
  returning * into i;
  return jsonb_build_object('id', i.id, 'codice', chiave, 'scade_il', i.scade_il);
end;
$$;

revoke execute on function public.crea_invito(text, text, uuid) from public, anon;
grant execute on function public.crea_invito(text, text, uuid) to authenticated;

-- ---- I contatti della mia Lista che sono partner nella mia downline: la data di iscrizione della mappa ----
-- Per ogni mio contatto con un mio invito collegato: il codice Amway dell'ultimo invito (anche scaduto, annullato o usato);
-- se quel codice è di una persona che vedo nella mia downline (vedo, mai io) e che è in una mappa, il suo id e la sua data di
-- iscrizione (solo dalla mappa, 079). Un codice fuori dalla mia struttura non dà nessuna riga.
create or replace function public.lista_partner()
returns table (persona_id uuid, partner_id uuid, data_iscrizione date)
language sql
stable
security definer
set search_path = public
as $$
  with ultimo as (
    select distinct on (i.persona_id) i.persona_id, i.codice_amway
      from public.inviti i
      join public.persone x on x.id = i.persona_id and x.proprietario = public.my_partner_id()
     where i.creato_da = public.my_partner_id()
     order by i.persona_id, i.creato_il desc, i.id desc
  )
  select u.persona_id, p.id, p.data_iscrizione
    from ultimo u
    join lateral (
      select y.id, y.data_iscrizione from public.partners y
       where y.codice_amway = u.codice_amway and y.id <> public.my_partner_id() and y.mappa_mese is not null
         and public.vedo(y.id)
       order by (y.stato <> 'gestito') desc, y.id
       limit 1) p on true
$$;
revoke execute on function public.lista_partner() from public, anon;
grant execute on function public.lista_partner() to authenticated;

-- LA RADICE: Stefano e Alessia, un solo profilo.
-- Questo blocco stampa il link personale: la vostra chiave. Apritelo su entrambi i telefoni e tenetelo
-- per voi (per esempio nei "Messaggi salvati" di Telegram). I partner si invitano dall'app, con «Invita» (041).
-- La chiave si vede SOLO adesso: nel database resta solo la sua impronta.
-- Se la perdete: select public.nuova_chiave_per(id) from public.partners where is_admin;
-- ------------------------------------------------------------
with nuova as (
  select public.nuova_chiave_segreta() as k
), radice as (
  insert into public.partners (nome, is_admin, stato, chiave_hash)
  select 'Stefano e Alessia', true, 'gestito', public.impronta(k) from nuova
  returning id
)
select 'https://cl21-aes.github.io/growup-team/#chiave=' || nuova.k as link_personale
from nuova, radice;

-- ============================================================
-- Growup Team — 081: via il collegamento tra la Lista e gli inviti (10 dicembre 2026, scelta di Stefano)
-- Da oggi si invita solo dalla scheda del Gruppo, con il codice Amway della mappa (app v185), e chi inizia l'attività si
-- segue nel Gruppo («I miei nuovi»), non nella Lista: il collegamento della 080 non serve più. Torna come prima della 080:
-- crea_invito(nome, codice) senza il contatto, niente lista_partner(), niente inviti.persona_id (il collegamento si perde,
-- gli inviti restano). Si può applicare prima o dopo la nuova app: l'app chiama crea_invito con nome e codice, che funziona
-- con tutte e due le versioni.
-- Per rimettere la 080: 081_togli_lista_invito_togli.sql.
-- ============================================================
drop function if exists public.lista_partner();
drop function if exists public.crea_invito(text, text, uuid);
create or replace function public.crea_invito(p_nome text, p_codice_amway text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  io     uuid := public.my_partner_id();
  me     public.partners;
  codice text := nullif(regexp_replace(coalesce(p_codice_amway, ''), '[^0-9]', '', 'g'), '');
  chiave text := public.nuova_chiave_segreta();
  i      public.inviti;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  select * into me from public.partners where id = io;
  if me.confermato_il is null and not me.is_admin then
    raise exception 'in_attesa';
  end if;
  if length(btrim(coalesce(p_nome, ''))) = 0 then
    raise exception 'nome_mancante';
  end if;
  if codice is null then
    raise exception 'codice_amway_mancante';
  end if;
  if codice !~ '^[0-9]{4,12}$' then
    raise exception 'codice_amway_non_valido';
  end if;
  if exists (select 1 from public.codici_tolti where codice_amway = codice) then
    raise exception 'codice_tolto';
  end if;
  if exists (select 1 from public.partners where codice_amway = codice and stato <> 'gestito') then
    raise exception 'codice_amway_attivo';
  end if;
  -- già nella mappa: l'invito lo crea solo chi le sta sopra
  if exists (select 1 from public.partners where codice_amway = codice and stato = 'gestito')
     and not exists (select 1 from public.partners x where x.codice_amway = codice and x.stato = 'gestito'
                      and x.id <> io and public.is_in_downline(x.id)) then
    raise exception 'codice_amway_altra_linea';
  end if;
  if (select count(*) from public.inviti where creato_da = io and usato_il is null and annullato_il is null
        and scade_il > now()) >= 50 then
    raise exception 'troppi_inviti';
  end if;
  insert into public.inviti (codice_hash, creato_da, nome, codice_amway, scade_il)
  values (public.impronta(chiave), io, left(btrim(p_nome), 80), codice, now() + interval '7 days')
  returning * into i;
  return jsonb_build_object('id', i.id, 'codice', chiave, 'scade_il', i.scade_il);
end;
$$;
revoke execute on function public.crea_invito(text, text) from public, anon;
grant execute on function public.crea_invito(text, text) to authenticated;
drop index if exists public.inviti_persona_id;
alter table public.inviti drop column if exists persona_id;

-- ============================================================
-- Growup Team — 082: «I miei nuovi» nel Gruppo (10 dicembre 2026, scelta di Stefano)
-- Chi inizia l'attività si segue nel Gruppo, non nella Lista. «I miei nuovi» sono le persone che ognuno sceglie di seguire:
-- entrano da sole quelle sponsorizzate da sé (la mappa le mostra in prima linea, appena iscritte) e chi si è invitato; più in
-- profondità si aggiungono a mano dalla scheda («Seguilo come nuovo»). Restano finché chi segue non tocca × («Non lo seguo
-- più»): niente scadenze. Per chi non usa ancora l'app i passi del percorso (gli stessi di sempre) li segna chi lo segue.
-- Regole:
-- * una riga per chi segue e la persona seguita; le righe sono solo di chi segue (RLS): nessun altro le vede, né la persona
--   seguita né l'upline;
-- * si segue solo una persona della propria downline (mai sé stessi, l'upline o altre linee), o chi si è invitato mentre è
--   ancora in attesa della mappa;
-- * i passi segnati a mano sono date: il giorno in cui è stato fatto (il suo perché, la Lista da 30 nomi, il primo piano, il
--   primo cliente) e il giorno dell'incontro «Partenza con te» (fissato o fatto); il primo ordine arriva solo dalla mappa;
-- * tolto_il: chi si è tolto con ×; la riga resta, così non rientra da solo; «Seguilo come nuovo» lo rimette.
-- SOLO COSE NUOVE: una tabella. Per toglierla: 082_miei_nuovi_togli.sql.
-- ============================================================

create table if not exists public.nuovi_seguiti (
  seguito_da uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  partner_id uuid not null references public.partners(id) on delete cascade,
  dal        timestamptz not null default now(),
  tolto_il   timestamptz,
  perche     date,
  incontro   date,
  lista      date,
  piano      date,
  cliente    date,
  primary key (seguito_da, partner_id),
  check (partner_id <> seguito_da)
);
create index if not exists nuovi_seguiti_partner on public.nuovi_seguiti (partner_id);
alter table public.nuovi_seguiti enable row level security;
drop policy if exists nuovi_seguiti_miei on public.nuovi_seguiti;
create policy nuovi_seguiti_miei on public.nuovi_seguiti for all to authenticated
  using (seguito_da = public.my_partner_id())
  with check (seguito_da = public.my_partner_id() and partner_id <> public.my_partner_id()
              and (public.vedo(partner_id) or public.invitato_da_me(partner_id)));
revoke all on public.nuovi_seguiti from public, anon, authenticated;
grant select, delete on public.nuovi_seguiti to authenticated;
grant insert (partner_id, tolto_il, perche, incontro, lista, piano, cliente),
      update (tolto_il, perche, incontro, lista, piano, cliente) on public.nuovi_seguiti to authenticated;

-- ============================================================
-- Growup Team — 083: «Ha pagato l'iscrizione» (12 dicembre 2026, decisione di Stefano)
-- Il primo ordine va sempre fatto. I 30 giorni servono solo per non pagare i 40 € di iscrizione (e per i complimenti):
-- chi ha pagato i 40 € non ha più nessun conteggio dei 30 giorni, ma deve comunque fare il primo ordine per andare avanti.
-- Il segno lo mette a mano lo sponsor o chiunque della upline, dalla scheda della persona (Azioni); la persona lo vede e
-- basta. Si toglie con «Annulla iscrizione pagata» (la riga si cancella) e tutto torna come prima secondo la mappa.
-- Regole:
-- * una riga per persona: chi l'ha segnato (segnata_da) e quando (segnata_il), li mette il database;
-- * la vedono la persona, il suo sponsor e la sua upline secondo la mappa (vedo); mai altre linee;
-- * la scrivono e la cancellano solo sponsor e upline (vedo, mai sé stessi); nessun update;
-- * primi_ordini NON si tocca (resta scritta solo dal database dalla mappa, 073-074);
-- * primo_ordine_esito dà «pagata» a chi ha il segno: l'avviso alla fase 3 diventa «… ha fatto il primo ordine.», mai
--   il complimento (la funzione della 073, uguale tranne la prima riga dopo la data di iscrizione).
-- Per toglierla: 083_iscrizione_pagata_togli.sql.
-- ============================================================

create table if not exists public.iscrizioni_pagate (
  partner_id uuid primary key references public.partners(id) on delete cascade,
  segnata_da uuid default public.my_partner_id() references public.partners(id) on delete set null,
  segnata_il timestamptz not null default now()
);
create index if not exists iscrizioni_pagate_segnata_da on public.iscrizioni_pagate (segnata_da);
alter table public.iscrizioni_pagate enable row level security;
revoke all on public.iscrizioni_pagate from public, anon, authenticated;
grant select, delete on public.iscrizioni_pagate to authenticated;
grant insert (partner_id) on public.iscrizioni_pagate to authenticated;

drop policy if exists iscrizioni_pagate_leggo on public.iscrizioni_pagate;
create policy iscrizioni_pagate_leggo on public.iscrizioni_pagate for select to authenticated
  using (public.vedo(partner_id));
drop policy if exists iscrizioni_pagate_segno on public.iscrizioni_pagate;
create policy iscrizioni_pagate_segno on public.iscrizioni_pagate for insert to authenticated
  with check (segnata_da = public.my_partner_id() and partner_id <> public.my_partner_id() and public.vedo(partner_id));
drop policy if exists iscrizioni_pagate_annullo on public.iscrizioni_pagate;
create policy iscrizioni_pagate_annullo on public.iscrizioni_pagate for delete to authenticated
  using (partner_id <> public.my_partner_id() and public.vedo(partner_id));

-- ---- L'esito del primo ordine: «pagata» con il segno (null se manca la data di iscrizione, come prima) ----
create or replace function public.primo_ordine_esito(p_partner uuid, p_oggi date default null)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  isc    date;
  o      public.primi_ordini;
  giorni int := coalesce((select giorni_scadenza from public.stage_requirements where chiave = 'primo_ordine'), 30);
  minimo numeric := coalesce((select vp_personali from public.stage_requirements where chiave = 'primo_ordine'), 50);
  oggi   date := coalesce(p_oggi, (now() at time zone 'Europe/Rome')::date);
begin
  select data_iscrizione into isc from public.partners where id = p_partner;
  if isc is null then
    return null;
  end if;
  -- 083: iscrizione pagata a mano: niente 30 giorni, niente promozione
  if exists (select 1 from public.iscrizioni_pagate i where i.partner_id = p_partner) then
    return 'pagata';
  end if;
  select * into o from public.primi_ordini where partner_id = p_partner;
  if found and public.giorno_primo_ordine(o.mese, o.dati_al) - isc <= giorni then
    return case when o.vpp >= minimo then 'promozione' else 'sotto' end;
  end if;
  return case when oggi - isc > giorni or found then 'non_fatto' else 'attesa' end;
end;
$$;
revoke execute on function public.primo_ordine_esito(uuid, date) from public, anon, authenticated;


-- ============================================================
-- Growup Team — 084: «Il suo perché» per chi non usa l'app (12 dicembre 2026, punto 3 di Stefano, decisione D)
-- Il perché di una persona lo vede solo lei (resta così). In più chi segue una persona nuova che non usa l'app, nel suo
-- percorso («I miei nuovi», 082), può segnare «✓ Ne avete parlato» con la data (la colonna perche della 082) e una nota
-- facoltativa, al massimo 300 caratteri, con il perché che la persona gli ha detto.
-- Regole:
-- * la nota sta nella riga di nuovi_seguiti di chi segue: la vede e la cambia solo chi l'ha scritta (la RLS della 082:
--   seguito_da = my_partner_id()); mai la persona, mai la sua upline, mai gli altri che la seguono;
-- * al massimo 300 caratteri (anche dal database), vuota = niente nota;
-- * non entra nella copia dei dati (copia_dati non legge nuovi_seguiti) né negli avvisi;
-- * si cancella con le stesse regole della riga: con la persona o con chi segue (on delete cascade), o quando chi segue
--   toglie il segno; con × («Non lo seguo più») la riga resta (tolto_il) e la nota con lei.
-- SOLO COSE NUOVE: una colonna. Per toglierla: 084_perche_nota_togli.sql.
-- ============================================================

alter table public.nuovi_seguiti add column if not exists perche_nota text;
alter table public.nuovi_seguiti drop constraint if exists nuovi_seguiti_perche_nota_300;
alter table public.nuovi_seguiti add constraint nuovi_seguiti_perche_nota_300 check (perche_nota is null or char_length(perche_nota) <= 300);
-- la nota senza il segno non ha senso: tolto il segno, si toglie anche la nota
alter table public.nuovi_seguiti drop constraint if exists nuovi_seguiti_perche_nota_segno;
alter table public.nuovi_seguiti add constraint nuovi_seguiti_perche_nota_segno check (perche_nota is null or perche is not null);
grant insert (perche_nota), update (perche_nota) on public.nuovi_seguiti to authenticated;


-- ============================================================
-- Growup Team — 085: i «Fatto» della scheda Oggi nel database (12 dicembre 2026, decisione B di Stefano, punto 4)
-- Prima il «Fatto» sui motivi della scheda Oggi (Da seguire oggi, «La aiuti», «! Vicina») e il giorno in cui l'app ha visto
-- un complimento la prima volta restavano solo su quel telefono: cambiando telefono tornavano. Ora stanno qui.
-- Regole:
-- * una riga per chi segna, la persona, il motivo e la cosa: «fatto» (il giorno in cui ha toccato Fatto) o «visto» (il
--   giorno in cui l'app ha visto un complimento la prima volta: la mappa non dice da quando);
-- * il motivo è solo un tipo, da un elenco fisso (es. «ordine», «fermo», «percentuale-21-2026-12»): niente nomi, niente
--   testo libero, niente numeri della persona;
-- * le righe sono solo di chi le segna (RLS): non le vede nessun altro, né la persona né l'upline;
-- * si segna solo una persona della propria downline o chi si è invitato (anche in attesa della mappa), mai sé stessi;
-- * si cancellano da sole con la persona o con chi le ha segnate (on delete cascade); non vanno nella copia dei dati.
-- Quando un motivo torna lo decide l'app (CLAUDE.md, «Il Fatto della scheda Oggi»).
-- SOLO COSE NUOVE: una tabella. Per toglierla: 085_oggi_fatti_togli.sql.
-- ============================================================

create table if not exists public.oggi_fatti (
  segnato_da uuid not null default public.my_partner_id() references public.partners(id) on delete cascade,
  partner_id uuid not null references public.partners(id) on delete cascade,
  motivo     text not null,
  cosa       text not null default 'fatto',
  giorno     date not null,
  primary key (segnato_da, partner_id, motivo, cosa),
  constraint oggi_fatti_non_io check (partner_id <> segnato_da),
  constraint oggi_fatti_cosa check (cosa in ('fatto', 'visto')),
  -- l'elenco fisso dei motivi (le chiavi di daSeguireOggi e della lista di Oggi in app.js)
  constraint oggi_fatti_motivo check (motivo ~ ('^(obiettivo|incontro|incontro-oggi|pn-incontro|pn-incontro-oggi|ordine|ordine-non-fatto'
    || '|ordine-sotto|primo-ordine|primo-ordine-sotto|fermo|partenza|aiuta'
    || '|traguardo-[0-9]{1,2}-[0-9]{4}-[0-9]{2}|percentuale-[0-9]{1,2}-[0-9]{4}-[0-9]{2}|linea-[0-9]{4}-[0-9]{2})$'))
);
create index if not exists oggi_fatti_partner on public.oggi_fatti (partner_id);
alter table public.oggi_fatti enable row level security;
drop policy if exists oggi_fatti_miei on public.oggi_fatti;
create policy oggi_fatti_miei on public.oggi_fatti for all to authenticated
  using (segnato_da = public.my_partner_id())
  with check (segnato_da = public.my_partner_id() and partner_id <> public.my_partner_id()
              and (public.vedo(partner_id) or public.invitato_da_me(partner_id)));
revoke all on public.oggi_fatti from public, anon, authenticated;
grant select, delete on public.oggi_fatti to authenticated;
grant insert (partner_id, motivo, cosa, giorno), update (giorno) on public.oggi_fatti to authenticated;

-- ============================================================
-- Growup Team — 086: la qualifica di un mese solo dalla mappa (13 dicembre 2026, regola F e scelta b di Stefano)
-- La qualifica di un mese non si calcola più con la tabella dei requisiti sui VP di gruppo (qualifica_report: nella mappa
-- Amway i VP di gruppo non contano le persone al 21%, così un mese al 21% risultava «Bronze Foundation 12%»). Viene solo
-- dalla mappa di quel mese, dalla sua «Percentuale di bonus» (la mappa non ha una colonna con la qualifica):
--   * al 21%: «argento» se il mese è da Argento con la regola della 038 (nessuna linea frontale al 21%, cioè 10.000 VP
--     di gruppo propri; oppure due o più linee al 21%; oppure una linea al 21% e almeno 4.000 VP di gruppo rimanenti),
--     altrimenti nessun nome (solo «21%»);
--   * al 9, 12, 15, 18%: la tappa con quella percentuale (Bronze Foundation / Builder) se il mese ha i suoi parametri di
--     struttura (VP personali e linee frontali con i VP minimi), altrimenti nessun nome (solo la percentuale);
--   * senza percentuale nella mappa, o sotto il 9%: nessun nome.
-- Vale per i numeri del mese di ogni persona (calcola_mese → riepilogo_mese, lo storico del gruppo; chiudi_mese).
-- qualifica_mappa la chiamano solo le funzioni del database: nessuno può chiamarla dall'app.
-- Solo "create or replace" e una funzione nuova: nessuna tabella, nessun dato cancellato. Per toglierla: 086_qualifica_mappa_togli.sql
-- ============================================================

create or replace function public.qualifica_mappa(p_pct int, p_vpp numeric, p_vpg numeric, p_linee jsonb, p_mese date)
returns text
language sql
stable
security definer
set search_path = public
as $$
  with linee as (
    select coalesce((x->>'vpg')::numeric, 0) as vpg,
           (select nl.percentuale from public.numeri_mese nl
              join public.partners q on q.id = nl.partner_id
             where q.codice_amway = x->>'codice' and nl.mese = date_trunc('month', p_mese)::date limit 1) as pct
      from jsonb_array_elements(case when jsonb_typeof(p_linee) = 'array' then p_linee else '[]'::jsonb end) x
  ),
  al21 as (select count(*)::int as n, coalesce(sum(vpg), 0) as vp from linee where pct >= 21)
  select case
    when p_pct is null then null
    when p_pct >= 21 then
      (select case when a.n = 0 or a.n >= 2 or coalesce(p_vpg, 0) - a.vp >= 4000 then 'argento' end from al21 a)
    else
      (select s.chiave from public.stage_requirements s
        where s.percentuale = p_pct
          and s.ordine > (select x.ordine from public.stage_requirements x where x.chiave = 'path_to_bronze')
          and s.ordine < (select x.ordine from public.stage_requirements x where x.chiave = 'argento')
          and coalesce(p_vpp, 0) >= coalesce(s.vp_personali, 0)
          and (s.linee is null or (select count(*) from linee l where l.vpg >= coalesce(s.vp_linea, 0)) >= s.linee)
        order by s.ordine desc limit 1)
  end
$$;
revoke execute on function public.qualifica_mappa(int, numeric, numeric, jsonb, date) from public, anon, authenticated;

-- ---- I numeri del mese: solo dalla mappa (come la 063), con la qualifica della 086 ----
-- Per ogni persona della struttura visibile da p_radice: i numeri della mappa del mese (null senza mappa).
-- p_chi resta per compatibilità con le chiamate di prima (non cambia più niente).
create or replace function public.calcola_mese(p_mese date, p_radice uuid, p_chi uuid)
returns table (partner_id uuid, sponsor_id uuid, vp_personali numeric, vp_gruppo numeric,
               linee_attive int, percentuale int, qualifica text)
language sql
stable
security definer
set search_path = public
as $$
  with recursive
  tutto(id, visibile, sponsor_visibile) as (
    select p.id, true, null::uuid from public.partners p where p.id = p_radice
    union all
    select p.id, (p.stato = 'gestito' or p.confermato_il is not null or p.is_admin),
           case when t.visibile then t.id else t.sponsor_visibile end
    from public.partners p join tutto t on p.sponsor_id = t.id
  ),
  albero(id, sponsor_id) as (
    select id, sponsor_visibile from tutto where visibile
  ),
  soglia as (
    select coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100) as v
  )
  select a.id, a.sponsor_id, n.vpp, n.vpg,
         case when n.partner_id is null then null
              else (select count(*)::int from jsonb_array_elements(n.linee) l, soglia where (l->>'vpg')::numeric >= soglia.v) end,
         case when n.partner_id is null then null
              else coalesce(n.percentuale, (select max(l.percentuale) from public.percent_levels l where l.vp_gruppo <= n.vpg)) end,
         case when n.partner_id is null then null else public.qualifica_mappa(n.percentuale, n.vpp, n.vpg, n.linee, n.mese) end
  from albero a
  left join public.numeri_mese n on n.partner_id = a.id and n.mese = date_trunc('month', p_mese)::date
$$;

-- ============================================================
-- Growup Team — 087: una linea della mappa conta al 21% solo se sta davvero sotto chi ha la mappa (13 dicembre 2026,
-- correzione di sicurezza della 086 e della 038, controllo automatico dopo il punto 5).
-- qualifica_mappa (086) e mesi_qualifica (038) leggono la percentuale delle linee frontali di un mese cercando il loro codice
-- in numeri_mese. Chi importa una mappa scritta a mano (chiamando il database direttamente) poteva mettere tra le sue linee il
-- codice di una persona di un'altra linea e, guardando se il suo mese risultava da Argento, sapere se quella persona era al 21%
-- (un sì o un no). Ora una linea conta solo se la persona è nella struttura sotto il proprietario della mappa (sotto_di): con
-- le mappe vere non cambia niente, perché le linee frontali di una mappa sono sempre sotto chi l'ha.
-- qualifica_mappa riceve in più il proprietario della mappa (la funzione con la firma di prima si toglie); nessuno può
-- chiamarla dall'app. Nessuna tabella, nessun dato toccato. Per toglierla: 087_linee_sotto_togli.sql
-- ============================================================

create or replace function public.qualifica_mappa(p_partner uuid, p_pct int, p_vpp numeric, p_vpg numeric, p_linee jsonb, p_mese date)
returns text
language sql
stable
security definer
set search_path = public
as $$
  with linee as (
    select coalesce((x->>'vpg')::numeric, 0) as vpg,
           (select nl.percentuale from public.numeri_mese nl
              join public.partners q on q.id = nl.partner_id
             where q.codice_amway = x->>'codice' and nl.mese = date_trunc('month', p_mese)::date
               and public.sotto_di(p_partner, q.id) limit 1) as pct
      from jsonb_array_elements(case when jsonb_typeof(p_linee) = 'array' then p_linee else '[]'::jsonb end) x
  ),
  al21 as (select count(*)::int as n, coalesce(sum(vpg), 0) as vp from linee where pct >= 21)
  select case
    when p_pct is null then null
    when p_pct >= 21 then
      (select case when a.n = 0 or a.n >= 2 or coalesce(p_vpg, 0) - a.vp >= 4000 then 'argento' end from al21 a)
    else
      (select s.chiave from public.stage_requirements s
        where s.percentuale = p_pct
          and s.ordine > (select x.ordine from public.stage_requirements x where x.chiave = 'path_to_bronze')
          and s.ordine < (select x.ordine from public.stage_requirements x where x.chiave = 'argento')
          and coalesce(p_vpp, 0) >= coalesce(s.vp_personali, 0)
          and (s.linee is null or (select count(*) from linee l where l.vpg >= coalesce(s.vp_linea, 0)) >= s.linee)
        order by s.ordine desc limit 1)
  end
$$;
revoke execute on function public.qualifica_mappa(uuid, int, numeric, numeric, jsonb, date) from public, anon, authenticated;

create or replace function public.calcola_mese(p_mese date, p_radice uuid, p_chi uuid)
returns table (partner_id uuid, sponsor_id uuid, vp_personali numeric, vp_gruppo numeric,
               linee_attive int, percentuale int, qualifica text)
language sql
stable
security definer
set search_path = public
as $$
  with recursive
  tutto(id, visibile, sponsor_visibile) as (
    select p.id, true, null::uuid from public.partners p where p.id = p_radice
    union all
    select p.id, (p.stato = 'gestito' or p.confermato_il is not null or p.is_admin),
           case when t.visibile then t.id else t.sponsor_visibile end
    from public.partners p join tutto t on p.sponsor_id = t.id
  ),
  albero(id, sponsor_id) as (
    select id, sponsor_visibile from tutto where visibile
  ),
  soglia as (
    select coalesce((select (valore #>> '{}')::numeric from public.settings where chiave = 'soglia_linea_attiva'), 100) as v
  )
  select a.id, a.sponsor_id, n.vpp, n.vpg,
         case when n.partner_id is null then null
              else (select count(*)::int from jsonb_array_elements(n.linee) l, soglia where (l->>'vpg')::numeric >= soglia.v) end,
         case when n.partner_id is null then null
              else coalesce(n.percentuale, (select max(l.percentuale) from public.percent_levels l where l.vp_gruppo <= n.vpg)) end,
         case when n.partner_id is null then null else public.qualifica_mappa(n.partner_id, n.percentuale, n.vpp, n.vpg, n.linee, n.mese) end
  from albero a
  left join public.numeri_mese n on n.partner_id = a.id and n.mese = date_trunc('month', p_mese)::date
$$;

drop function if exists public.qualifica_mappa(int, numeric, numeric, jsonb, date);

-- ---- I mesi da Argento (038): la stessa regola sulle linee ----
create or replace function public.mesi_qualifica(p_partner uuid)
returns table (mese date, percentuale int, vpg numeric, argento boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if public.my_partner_id() is null or not public.vedo(p_partner) then
    raise exception 'non_autorizzato';
  end if;
  return query
    select n.mese, n.percentuale, n.vpg,
           coalesce(n.percentuale, 0) >= 21
             and (l.al21 = 0 or l.al21 >= 2 or coalesce(n.vpg, 0) - l.vp21 >= 4000)
      from public.numeri_mese n
      cross join lateral (
        select count(*)::int as al21, coalesce(sum((x->>'vpg')::numeric), 0) as vp21
          from jsonb_array_elements(case when jsonb_typeof(n.linee) = 'array' then n.linee else '[]'::jsonb end) x
         where (select nl.percentuale from public.numeri_mese nl
                  join public.partners q on q.id = nl.partner_id
                 where q.codice_amway = x->>'codice' and nl.mese = n.mese
                   and public.sotto_di(n.partner_id, q.id) limit 1) >= 21
      ) l
     where n.partner_id = p_partner
       and n.mese >= (date_trunc('month', (now() at time zone 'Europe/Rome')::date) - interval '13 months')::date
     order by n.mese;
end;
$$;

revoke execute on function public.mesi_qualifica(uuid) from public, anon, authenticated;
grant execute on function public.mesi_qualifica(uuid) to authenticated;

-- ============================================================
-- Growup Team — 088: Experience, l'interruttore (24 dicembre 2026, fase 1 del piano di Stefano)
-- Experience è la sezione degli inviti con la landing e le 6 domande. Nella prova la usano solo Stefano e Alessia: il blocco
-- sta qui, non solo nella grafica.
-- * experience_impostazioni: una riga per profilo con «attiva» (spenta se la riga non c'è). Dal telefono nessuno la legge né la
--   scrive, nemmeno un admin: si accende solo sul database, con l'ok di Stefano (nel repository niente nomi né id).
-- * settings «experience_per_tutti» (false): l'interruttore generale del rilascio. Acceso, vale per tutti, anche per chi entra dopo.
-- * experience_abilitato(partner): la regola unica, usata da tutte le funzioni di Experience delle prossime fasi. Un profilo
--   bloccato non è mai abilitato. Non si chiama dal telefono (direbbe se un altro è abilitato).
-- * experience_attiva(): per l'app, solo «io sono abilitato?».
-- SOLO COSE NUOVE: una tabella, due funzioni, una riga in settings. Per toglierla: 088_experience_interruttore_togli.sql.
-- ============================================================

create table if not exists public.experience_impostazioni (
  partner_id    uuid primary key references public.partners(id) on delete cascade,
  attiva        boolean not null default false,
  aggiornata_il timestamptz not null default now()
);
alter table public.experience_impostazioni enable row level security;
revoke all on public.experience_impostazioni from public, anon, authenticated;

insert into public.settings (chiave, valore, nota) values
  ('experience_per_tutti', 'false'::jsonb, 'Experience: true la accende per tutti i partner (il rilascio). false: solo chi è acceso in experience_impostazioni')
on conflict (chiave) do nothing;

create or replace function public.experience_abilitato(p_partner uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.partners p where p.id = p_partner and p.bloccato_il is null)
     and (exists (select 1 from public.experience_impostazioni e where e.partner_id = p_partner and e.attiva)
          or exists (select 1 from public.settings s where s.chiave = 'experience_per_tutti' and s.valore = 'true'::jsonb))
$$;

create or replace function public.experience_attiva()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.experience_abilitato(public.my_partner_id())
$$;

revoke execute on function public.experience_abilitato(uuid), public.experience_attiva() from public, anon, authenticated;
grant execute on function public.experience_attiva() to authenticated;

-- ============================================================
-- Growup Team — 089: Experience, gli inviti (24 dicembre 2026, fase 3 del piano di Stefano)
-- Il Partner scrive un nome: la persona entra nella sua Lista e nasce un invito con un codice casuale (32 caratteri), lo stesso
-- per il QR e per il link. Il codice resta leggibile, solo dal proprietario, perché QR e link si devono poter rivedere (gli
-- inviti in Growup della 041 invece conservano solo l'impronta).
-- * Una persona ha un invito solo: chiedendone un altro si riapre quello.
-- * saluto: come la pagina saluterà («Ciao Massimo!»), la prima parola del nome, modificabile. firma: «Un invito da …», scelta
--   sul telefono di chi invita, resta quella dell'invito.
-- * experience_inviato: al primo tocco su WhatsApp, Condividi, Copia o «Fatto» segna la data e, solo se la persona era ancora
--   «In lista», il passo Contatto («Experience»), una volta sola: conta nei contatti della settimana (passi_prima, 020).
-- * Al massimo 30 inviti al giorno per Partner. Ogni funzione controlla experience_abilitato (088).
-- * Tolta la persona dalla Lista (a mano o dopo 24 mesi, 055) l'invito si cancella con lei: un invito senza persona non esiste.
-- * Righe solo del proprietario: né sponsor, né upline, né admin; non entrano in copia_dati.
-- SOLO COSE NUOVE: una tabella e due funzioni. Per toglierla: 089_experience_inviti_togli.sql.
-- ============================================================

create table if not exists public.experience_inviti (
  id           uuid primary key default gen_random_uuid(),
  proprietario uuid not null references public.partners(id) on delete cascade,
  persona_id   uuid not null references public.persone(id) on delete cascade,
  codice       text not null unique check (codice ~ '^[0-9a-f]{32}$'),
  saluto       text not null check (length(btrim(saluto)) between 1 and 40),
  firma        text not null check (length(btrim(firma)) between 1 and 40),
  creato_il    timestamptz not null default now(),
  inviato_il   timestamptz
);
create index if not exists experience_inviti_proprietario on public.experience_inviti (proprietario, creato_il);
create index if not exists experience_inviti_persona on public.experience_inviti (persona_id);

alter table public.experience_inviti enable row level security;
revoke all on public.experience_inviti from public, anon, authenticated;
-- colonne una per una: quelle delle prossime fasi non si leggono finché non lo si decide
grant select (id, persona_id, codice, saluto, firma, creato_il, inviato_il) on public.experience_inviti to authenticated;
grant update (saluto) on public.experience_inviti to authenticated;
drop policy if exists experience_inviti_leggo on public.experience_inviti;
create policy experience_inviti_leggo on public.experience_inviti for select to authenticated
  using (proprietario = public.my_partner_id());
drop policy if exists experience_inviti_saluto on public.experience_inviti;
create policy experience_inviti_saluto on public.experience_inviti for update to authenticated
  using (proprietario = public.my_partner_id() and public.experience_attiva())
  with check (proprietario = public.my_partner_id() and public.experience_attiva());

-- ---- Creare l'invito: per una persona nuova (p_nome) o per una che è già nella mia Lista (p_persona) ----
create or replace function public.experience_crea(p_persona uuid, p_nome text, p_firma text)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io      uuid := public.my_partner_id();
  persona uuid;
  il_nome text;
  invito  uuid;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.experience_abilitato(io) then
    raise exception 'non_autorizzato';
  end if;
  if length(btrim(coalesce(p_firma, ''))) not between 1 and 40 then
    raise exception 'firma_mancante';
  end if;
  -- uno alla volta per Partner: il limite e «un invito per persona» valgono anche con due richieste insieme
  perform pg_advisory_xact_lock(hashtext('experience_crea:' || io::text));
  if p_persona is not null then
    select p.id, p.nome into persona, il_nome from public.persone p where p.id = p_persona and p.proprietario = io;
    if persona is null then
      raise exception 'non_autorizzato';
    end if;
    select i.id into invito from public.experience_inviti i where i.persona_id = persona order by i.creato_il desc limit 1;
    if invito is not null then
      return invito;
    end if;
  else
    il_nome := btrim(coalesce(p_nome, ''));
    if length(il_nome) not between 1 and 80 then
      raise exception 'nome_mancante';
    end if;
  end if;
  if (select count(*) from public.experience_inviti i where i.proprietario = io and i.creato_il > now() - interval '1 day') >= 30 then
    raise exception 'experience_troppi_inviti';
  end if;
  if persona is null then
    insert into public.persone (proprietario, nome) values (io, il_nome) returning id into persona;
  end if;
  insert into public.experience_inviti (proprietario, persona_id, codice, saluto, firma)
  values (io, persona, public.nuova_chiave_segreta(), left((regexp_split_to_array(btrim(il_nome), '\s+'))[1], 40), btrim(p_firma))
  returning id into invito;
  return invito;
end;
$$;

-- ---- L'invito è partito (o è stato mostrato): la data e, se serve, il passo Contatto ----
create or replace function public.experience_inviato(p_invito uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  i  public.experience_inviti;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.experience_abilitato(io) then
    raise exception 'non_autorizzato';
  end if;
  select * into i from public.experience_inviti where id = p_invito and proprietario = io for update;
  if not found then
    raise exception 'non_autorizzato';
  end if;
  if i.inviato_il is not null then
    return;   -- già segnato: il passo non si conta due volte
  end if;
  update public.experience_inviti set inviato_il = now() where id = i.id;
  if exists (select 1 from public.persone p where p.id = i.persona_id and p.fase = 'lista' and p.esito is null) then
    insert into public.passi (persona_id, tipo, come) values (i.persona_id, 'contatto', 'Experience');
  end if;
end;
$$;

revoke execute on function public.experience_crea(uuid, text, text), public.experience_inviato(uuid) from public, anon, authenticated;
grant execute on function public.experience_crea(uuid, text, text), public.experience_inviato(uuid) to authenticated;

-- ============================================================
-- Growup Team — 090: Experience, il primo telefono e le risposte (24 dicembre 2026, fase 4 del piano di Stefano)
-- La landing (invito/) parla con il database senza accesso, con la sola chiave publishable e solo con due funzioni:
-- * experience_apri(codice, telefono): il primo telefono che apre «prende» l'invito e riceve il saluto e la firma; se è lo stesso
--   telefono li riceve ancora; un altro telefono riceve solo la firma, mai il nome del primo invitato.
-- * experience_rispondi(codice, telefono, risposte, versione): solo il primo telefono, solo con «Concludi»; controlla che siano le
--   6 domande con scelte possibili. Rispondendo di nuovo si sostituisce; al massimo 5 invii per telefono.
-- «telefono» è un numero casuale (32 caratteri) inventato dalla pagina, diverso per ogni invito: nel database solo l'impronta.
-- Codice sconosciuto, interruttore spento, Partner bloccato o persona tolta: sempre la stessa risposta, «sconosciuto». Nessuna delle
-- due funzioni restituisce le risposte salvate.
-- * experience_riapri(invito): «L'ho aperto io», solo il proprietario e finché nessuno ha risposto.
-- * experience_risposte: righe del proprietario; spariscono con la persona (a mano o dopo 24 mesi); se sparisce solo l'invito
--   restano. Dal telefono del Partner per ora si legge solo che ha finito e quando; le risposte dalla fase 7.
-- * contatti_scadenze (055): anche le risposte contano come ultima cosa fatta sulla persona. È l'unica funzione di prima che cambia.
-- Per toglierla: 090_experience_risposte_togli.sql.
-- ============================================================

alter table public.experience_inviti add column if not exists aperto_il timestamptz;
alter table public.experience_inviti add column if not exists telefono_hash text;
grant select (aperto_il) on public.experience_inviti to authenticated;

create table if not exists public.experience_risposte (
  id            uuid primary key default gen_random_uuid(),
  proprietario  uuid not null references public.partners(id) on delete cascade,
  persona_id    uuid not null references public.persone(id) on delete cascade,
  invito_id     uuid references public.experience_inviti(id) on delete set null,
  telefono_hash text not null,
  versione      smallint not null default 1,
  risposte      jsonb,
  finito_il     timestamptz,
  invii         smallint not null default 0 check (invii between 0 and 5),
  creato_il     timestamptz not null default now(),
  unique (invito_id, telefono_hash)
);
create index if not exists experience_risposte_proprietario on public.experience_risposte (proprietario);
create index if not exists experience_risposte_persona on public.experience_risposte (persona_id);
alter table public.experience_risposte enable row level security;
revoke all on public.experience_risposte from public, anon, authenticated;
grant select (id, persona_id, invito_id, finito_il) on public.experience_risposte to authenticated;
drop policy if exists experience_risposte_leggo on public.experience_risposte;
create policy experience_risposte_leggo on public.experience_risposte for select to authenticated
  using (proprietario = public.my_partner_id());

-- ---- Le risposte sono quelle possibili? Sei domande, ognuna con le sue scelte (da 0), senza doppioni ----
create or replace function public.experience_risposte_valide(p_risposte jsonb, p_versione int)
returns boolean
language plpgsql
immutable
set search_path = public
as $$
declare
  scelte int[] := array[4, 6, 4, 4, 4, 4];   -- quante scelte ha ogni domanda
  massimo int[] := array[1, 2, 4, 1, 1, 1];  -- quante se ne possono dare
  una jsonb;
  k int;
begin
  if p_versione is distinct from 1 or p_risposte is null or jsonb_typeof(p_risposte) <> 'array' or length(p_risposte::text) > 200 then
    return false;
  end if;
  if jsonb_array_length(p_risposte) <> 6 then
    return false;
  end if;
  for k in 1..6 loop
    una := p_risposte -> (k - 1);
    if jsonb_typeof(una) <> 'array' then
      return false;
    end if;
    if jsonb_array_length(una) not between 1 and massimo[k]
       or exists (select 1 from jsonb_array_elements(una) x where jsonb_typeof(x) <> 'number' or x::text !~ '^[0-9]$')
       or (select count(distinct x::text) from jsonb_array_elements(una) x) <> jsonb_array_length(una) then
      return false;
    end if;
    if exists (select 1 from jsonb_array_elements(una) x where (x::text)::int >= scelte[k]) then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

-- ---- Per la landing: aprire l'invito ----
create or replace function public.experience_apri(p_codice text, p_telefono text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  i   public.experience_inviti;
  tel text;
begin
  if coalesce(p_codice, '') !~ '^[0-9a-f]{32}$' or coalesce(p_telefono, '') !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  select * into i from public.experience_inviti where codice = p_codice;
  if not found or not public.experience_abilitato(i.proprietario) then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  tel := public.impronta(p_telefono);
  if i.telefono_hash is null then
    -- due telefoni insieme: ne passa uno solo, l'altro trova già il posto preso
    update public.experience_inviti set telefono_hash = tel, aperto_il = now() where id = i.id and telefono_hash is null;
    select * into i from public.experience_inviti where id = i.id;
  end if;
  if i.telefono_hash is distinct from tel then
    return jsonb_build_object('stato', 'altro', 'firma', i.firma);
  end if;
  return jsonb_build_object('stato', 'primo', 'saluto', i.saluto, 'firma', i.firma);
end;
$$;

-- ---- Per la landing: «Concludi» ----
create or replace function public.experience_rispondi(p_codice text, p_telefono text, p_risposte jsonb, p_versione int)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  i   public.experience_inviti;
  tel text;
  n   int;
begin
  if coalesce(p_codice, '') !~ '^[0-9a-f]{32}$' or coalesce(p_telefono, '') !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  tel := public.impronta(p_telefono);
  select * into i from public.experience_inviti where codice = p_codice and telefono_hash = tel;
  if not found or not public.experience_abilitato(i.proprietario) then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  if not public.experience_risposte_valide(p_risposte, p_versione) then
    return jsonb_build_object('stato', 'non_valido');
  end if;
  insert into public.experience_risposte as r (proprietario, persona_id, invito_id, telefono_hash, versione, risposte, finito_il, invii)
  values (i.proprietario, i.persona_id, i.id, tel, p_versione, p_risposte, now(), 1)
  on conflict (invito_id, telefono_hash) do update
     set versione = excluded.versione, risposte = excluded.risposte, finito_il = now(), invii = r.invii + 1
   where r.invii < 5;
  get diagnostics n = row_count;
  return jsonb_build_object('stato', case when n = 1 then 'ok' else 'limite' end);
end;
$$;

-- ---- «L'ho aperto io»: l'invito torna da aprire, finché nessuno ha risposto ----
create or replace function public.experience_riapri(p_invito uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.experience_abilitato(io) then
    raise exception 'non_autorizzato';
  end if;
  perform 1 from public.experience_inviti where id = p_invito and proprietario = io for update;
  if not found then
    raise exception 'non_autorizzato';
  end if;
  if exists (select 1 from public.experience_risposte r where r.invito_id = p_invito) then
    raise exception 'experience_ha_risposto';
  end if;
  update public.experience_inviti set telefono_hash = null, aperto_il = null where id = p_invito;
end;
$$;

revoke execute on function public.experience_risposte_valide(jsonb, int), public.experience_apri(text, text),
  public.experience_rispondi(text, text, jsonb, int), public.experience_riapri(uuid) from public, anon, authenticated;
grant execute on function public.experience_apri(text, text), public.experience_rispondi(text, text, jsonb, int) to anon;
grant execute on function public.experience_riapri(uuid) to authenticated;

-- ---- I 24 mesi (055): conta anche quando ha risposto alle domande ----
create or replace function public.contatti_scadenze()
returns table (persona_id uuid, proprietario uuid, ultima timestamptz, si_cancella_il timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.proprietario, u.ultima, u.ultima + interval '24 months'
    from public.persone p
    cross join lateral (
      select least(now(), greatest(
               p.creato_il, p.aggiornato_il,
               (select max(greatest(s.creato_il, s.data::timestamptz)) from public.passi s where s.persona_id = p.id),
               (select max(greatest(o.creato_il, o.data::timestamptz)) from public.ordini o where o.persona_id = p.id),
               (select max(greatest(e.creato_il, e.finito_il)) from public.experience_risposte e where e.persona_id = p.id)
             )) as ultima
    ) u
$$;
revoke execute on function public.contatti_scadenze() from public, anon, authenticated;

-- ============================================================
-- Growup Team — 091: Experience, il link girato (24 dicembre 2026, fase 5 del piano di Stefano)
-- Chi apre l'invito da un telefono che non è il primo lascia nome e almeno un contatto, dà il consenso a essere ricontattato ed
-- entra nella Lista del Partner, collegato all'invito da cui arriva. Poi risponde alle stesse 6 domande.
-- * experience_entra (solo anon, come le due della 090): controlla nome, contatti e consenso; se il numero è già nella Lista di
--   quel Partner (stessa regola di cifreTelefono in app.js) collega la risposta a quella persona e NON cambia i suoi dati: quello
--   che è stato scritto resta nella riga, da mostrare al Partner. A chi scrive la risposta è identica nei due casi.
-- * Non segna passi: chi arriva così resta «In lista» finché il Partner non lo contatta.
-- * Limiti: per link 20 persone in tutto e 5 l'ora, per Partner 30 al giorno.
-- * consenso_il e consenso_versione: quando e quale testo (EXPERIENCE.md). Senza consenso non si entra.
-- * visto_il: il «Fatto» su «Persone nuove» (experience_visto, solo il proprietario).
-- * experience_apri dice anche se QUESTO telefono è già entrato; experience_rispondi accetta anche chi è entrato così;
--   experience_riapri guarda solo le risposte del primo telefono.
-- Per toglierla: 091_experience_link_girato_togli.sql.
-- ============================================================

alter table public.experience_risposte add column if not exists girato boolean not null default false;
alter table public.experience_risposte add column if not exists nome_scritto text check (length(nome_scritto) <= 80);
alter table public.experience_risposte add column if not exists contatto_scritto text check (length(contatto_scritto) <= 30);
alter table public.experience_risposte add column if not exists social_scritto text check (length(social_scritto) <= 80);
alter table public.experience_risposte add column if not exists gia_in_lista boolean not null default false;
alter table public.experience_risposte add column if not exists consenso_il timestamptz;
alter table public.experience_risposte add column if not exists consenso_versione smallint;
alter table public.experience_risposte add column if not exists visto_il timestamptz;
-- chi arriva dal link girato ha sempre un nome e un consenso
alter table public.experience_risposte drop constraint if exists experience_risposte_girato;
alter table public.experience_risposte add constraint experience_risposte_girato
  check (not girato or (nome_scritto is not null and consenso_il is not null and consenso_versione is not null));
grant select (girato, nome_scritto, contatto_scritto, social_scritto, gia_in_lista, consenso_il, visto_il, creato_il)
  on public.experience_risposte to authenticated;

-- ---- Le cifre di un numero per confrontarlo: come cifreTelefono in app.js (senza +39 o 0039; l'estero con 00; meno di 6: vuoto) ----
create or replace function public.experience_cifre(p_numero text)
returns text
language sql
immutable
set search_path = public
as $$
  with a as (select regexp_replace(coalesce(p_numero, ''), '[^0-9+]', '', 'g') as s),
       b as (select s ~ '^(\+|00)' as estero, case when s like '00%' then substr(replace(s, '+', ''), 3) else replace(s, '+', '') end as d from a),
       c as (select case when not estero then d when d like '39%' then substr(d, 3) else '00' || d end as d from b)
  select case when length(d) >= 6 then d else '' end from c
$$;

-- ---- Un testo scritto da fuori: senza caratteri di controllo o invisibili, spazi doppi e bordi ----
create or replace function public.experience_testo(p_testo text)
returns text
language sql
immutable
set search_path = public
as $$
  select nullif(btrim(regexp_replace(regexp_replace(coalesce(p_testo, ''), '[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]', '', 'g'), '[[:cntrl:][:space:]]+', ' ', 'g')), '')
$$;

-- ---- Per la landing: chi arriva dal link girato lascia i suoi contatti ----
create or replace function public.experience_entra(p_codice text, p_telefono text, p_nome text, p_whatsapp text, p_social text,
  p_consenso boolean, p_versione int)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  i       public.experience_inviti;
  tel     text;
  il_nome text := public.experience_testo(p_nome);
  numero  text := public.experience_testo(p_whatsapp);
  altro   text := public.experience_testo(p_social);
  cifre   text;
  persona uuid;
  gia     boolean := false;
begin
  if coalesce(p_codice, '') !~ '^[0-9a-f]{32}$' or coalesce(p_telefono, '') !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  tel := public.impronta(p_telefono);
  select * into i from public.experience_inviti where codice = p_codice;
  -- il primo telefono non passa da qui; un invito mai aperto non ha ancora un «altro» telefono
  if not found or i.telefono_hash is null or i.telefono_hash = tel or not public.experience_abilitato(i.proprietario) then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  -- uno alla volta per Partner: valgono i limiti, e due richieste uguali insieme non creano due persone
  perform pg_advisory_xact_lock(hashtext('experience_entra:' || i.proprietario::text));
  if exists (select 1 from public.experience_risposte r where r.invito_id = i.id and r.telefono_hash = tel and r.girato) then
    return jsonb_build_object('stato', 'ok');
  end if;
  if il_nome is null or length(il_nome) > 80 or length(altro) > 80 or (numero is null and altro is null)
     or (numero is not null and (length(numero) > 30 or regexp_replace(numero, '[ ()./-]', '', 'g') !~ '^(\+|00)?[0-9]{6,15}$'))
     or p_consenso is not true or p_versione is distinct from 1 then
    return jsonb_build_object('stato', 'non_valido');
  end if;
  if (select count(*) >= 20 or count(*) filter (where r.creato_il > now() - interval '1 hour') >= 5
        from public.experience_risposte r where r.invito_id = i.id and r.girato)
     or (select count(*) from public.experience_risposte r where r.proprietario = i.proprietario and r.girato
           and r.creato_il > now() - interval '1 day') >= 30 then
    return jsonb_build_object('stato', 'limite');
  end if;
  cifre := public.experience_cifre(numero);
  if cifre <> '' then
    -- prima la persona dell'invito stesso (ha cambiato telefono), poi la più vecchia
    select p.id into persona from public.persone p
     where p.proprietario = i.proprietario and public.experience_cifre(p.contatto) = cifre
     order by (p.id = i.persona_id) desc, p.creato_il limit 1;
    gia := persona is not null;
  end if;
  if persona is null then
    insert into public.persone (proprietario, nome, contatto, social) values (i.proprietario, il_nome, numero, altro) returning id into persona;
  end if;
  insert into public.experience_risposte (proprietario, persona_id, invito_id, telefono_hash, girato, nome_scritto, contatto_scritto,
                                          social_scritto, gia_in_lista, consenso_il, consenso_versione)
  values (i.proprietario, persona, i.id, tel, true, il_nome, numero, altro, gia, now(), p_versione);
  return jsonb_build_object('stato', 'ok');
end;
$$;

-- ---- Aprire: come la 090, e in più «questo telefono è già entrato» ----
create or replace function public.experience_apri(p_codice text, p_telefono text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  i       public.experience_inviti;
  tel     text;
  entrato boolean;
begin
  if coalesce(p_codice, '') !~ '^[0-9a-f]{32}$' or coalesce(p_telefono, '') !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  select * into i from public.experience_inviti where codice = p_codice;
  if not found or not public.experience_abilitato(i.proprietario) then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  tel := public.impronta(p_telefono);
  entrato := exists (select 1 from public.experience_risposte r where r.invito_id = i.id and r.telefono_hash = tel and r.girato);
  -- chi è già entrato dal link girato non diventa mai «il primo», neanche dopo «L'ho aperto io»
  if i.telefono_hash is null and not entrato then
    -- due telefoni insieme: ne passa uno solo, l'altro trova già il posto preso
    update public.experience_inviti set telefono_hash = tel, aperto_il = now() where id = i.id and telefono_hash is null;
    select * into i from public.experience_inviti where id = i.id;
  end if;
  if i.telefono_hash is distinct from tel then
    return jsonb_build_object('stato', 'altro', 'firma', i.firma, 'entrato', entrato);
  end if;
  return jsonb_build_object('stato', 'primo', 'saluto', i.saluto, 'firma', i.firma);
end;
$$;

-- ---- «Concludi»: il primo telefono (090) o chi è entrato dal link girato ----
create or replace function public.experience_rispondi(p_codice text, p_telefono text, p_risposte jsonb, p_versione int)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  i      public.experience_inviti;
  tel    text;
  girata uuid;
  n      int;
begin
  if coalesce(p_codice, '') !~ '^[0-9a-f]{32}$' or coalesce(p_telefono, '') !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  tel := public.impronta(p_telefono);
  select * into i from public.experience_inviti where codice = p_codice;
  if not found or not public.experience_abilitato(i.proprietario) then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  select r.id into girata from public.experience_risposte r where r.invito_id = i.id and r.telefono_hash = tel and r.girato;
  if girata is null and i.telefono_hash is distinct from tel then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  if not public.experience_risposte_valide(p_risposte, p_versione) then
    return jsonb_build_object('stato', 'non_valido');
  end if;
  if girata is not null then
    update public.experience_risposte set versione = p_versione, risposte = p_risposte, finito_il = now(), invii = invii + 1
     where id = girata and invii < 5;
  else
    insert into public.experience_risposte as r (proprietario, persona_id, invito_id, telefono_hash, versione, risposte, finito_il, invii)
    values (i.proprietario, i.persona_id, i.id, tel, p_versione, p_risposte, now(), 1)
    on conflict (invito_id, telefono_hash) do update
       set versione = excluded.versione, risposte = excluded.risposte, finito_il = now(), invii = r.invii + 1
     where r.invii < 5;
  end if;
  get diagnostics n = row_count;
  return jsonb_build_object('stato', case when n = 1 then 'ok' else 'limite' end);
end;
$$;

-- ---- «L'ho aperto io» (090): contano solo le risposte del primo telefono ----
create or replace function public.experience_riapri(p_invito uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.experience_abilitato(io) then
    raise exception 'non_autorizzato';
  end if;
  perform 1 from public.experience_inviti where id = p_invito and proprietario = io for update;
  if not found then
    raise exception 'non_autorizzato';
  end if;
  if exists (select 1 from public.experience_risposte r where r.invito_id = p_invito and not r.girato) then
    raise exception 'experience_ha_risposto';
  end if;
  update public.experience_inviti set telefono_hash = null, aperto_il = null where id = p_invito;
end;
$$;

-- ---- «Fatto» su una persona nuova ----
create or replace function public.experience_visto(p_risposta uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  update public.experience_risposte set visto_il = coalesce(visto_il, now()) where id = p_risposta and proprietario = io and girato;
  if not found then
    raise exception 'non_autorizzato';
  end if;
end;
$$;

revoke execute on function public.experience_cifre(text), public.experience_testo(text), public.experience_visto(uuid),
  public.experience_entra(text, text, text, text, text, boolean, int), public.experience_apri(text, text),
  public.experience_rispondi(text, text, jsonb, int), public.experience_riapri(uuid) from public, anon, authenticated;
grant execute on function public.experience_entra(text, text, text, text, text, boolean, int), public.experience_apri(text, text),
  public.experience_rispondi(text, text, jsonb, int) to anon;
grant execute on function public.experience_visto(uuid), public.experience_riapri(uuid) to authenticated;

-- ============================================================
-- Growup Team — 092: Experience, la notifica «persona nuova» (24 dicembre 2026, fase 6 del piano di Stefano)
-- Quando qualcuno entra dal link girato (091) il Partner riceve una notifica, senza nomi: «Growup · Experience» / «Una persona nuova
-- è arrivata da un tuo invito.» Il tocco apre Experience («./?apri=experience», apriDaAvviso in app.js).
-- * Usa gli avvisi degli eventi della 041 (notifiche_eventi), spediti dal pianificatore ogni 5 minuti (069b). avvisa() non si tocca:
--   ha sempre il titolo del gruppo e l'indirizzo «./».
-- * Più persone prima che parta il giro: una notifica sola (il numero sulla barra dice quante sono).
-- * Nessuna notifica quando qualcuno finisce le domande (scelta di Stefano).
-- * Un errore nell'avviso non ferma mai chi sta lasciando i contatti.
-- SOLO COSE NUOVE: una funzione e un trigger. Per toglierla: 092_experience_notifica_togli.sql.
-- ============================================================

create or replace function public.experience_avvisa()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    -- ce n'è già una che aspetta il prossimo giro?
    if not exists (select 1 from public.notifiche_eventi e
                    where e.partner_id = new.proprietario and e.chiave like 'experience-%' and e.creato_il > now() - interval '10 minutes'
                      and not exists (select 1 from public.notifiche_inviate i where i.partner_id = e.partner_id and i.chiave = 'evento-' || e.chiave)) then
      insert into public.notifiche_eventi (partner_id, chiave, titolo, corpo, url)
      values (new.proprietario, 'experience-' || new.id, 'Growup · Experience', 'Una persona nuova è arrivata da un tuo invito.', './?apri=experience')
      on conflict (partner_id, chiave) do nothing;
    end if;
  exception when others then
    raise warning 'experience_avvisa: %', sqlstate;
  end;
  return null;
end;
$$;
revoke execute on function public.experience_avvisa() from public, anon, authenticated;

drop trigger if exists experience_avvisa on public.experience_risposte;
create trigger experience_avvisa after insert on public.experience_risposte
  for each row when (new.girato) execute function public.experience_avvisa();

-- ============================================================
-- Growup Team — 093: Experience, la scheda della persona (24 dicembre 2026, fase 7 del piano di Stefano)
-- * Le risposte alle 6 domande si leggono: solo il proprietario (la regola della 090 non cambia, si aggiungono tre colonne).
-- * experience_unisci(da, a): «È una persona che ho già in lista». Vale solo per chi è arrivato dal link girato come persona nuova e
--   non ha ancora passi, ordini, un esito o un invito del Target: resta la scheda «a», con risposte, consenso e inviti di «da».
--   Di «a» si riempiono solo i campi vuoti; le note di «da» vanno in fondo; l'agenda passa solo se «a» non ne ha; le cerchie si
--   sommano. Poi «da» si cancella. Tutte e due le persone devono essere di chi chiama.
-- SOLO COSE NUOVE: tre colonne leggibili e una funzione. Per toglierla: 093_experience_scheda_togli.sql.
-- ============================================================

grant select (risposte, versione, consenso_versione) on public.experience_risposte to authenticated;

create or replace function public.experience_unisci(p_da uuid, p_a uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  da public.persone;
  a  public.persone;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.experience_abilitato(io) or p_da is null or p_a is null or p_da = p_a then
    raise exception 'non_autorizzato';
  end if;
  -- le due righe si bloccano sempre nello stesso ordine
  perform 1 from public.persone where id in (p_da, p_a) and proprietario = io order by id for update;
  select * into da from public.persone where id = p_da and proprietario = io;
  if not found then raise exception 'non_autorizzato'; end if;
  select * into a from public.persone where id = p_a and proprietario = io;
  if not found then raise exception 'non_autorizzato'; end if;
  if not exists (select 1 from public.experience_risposte r where r.persona_id = da.id and r.girato and not r.gia_in_lista)
     or da.esito is not null or da.fase <> 'lista' or da.invito_target_id is not null
     or exists (select 1 from public.passi s where s.persona_id = da.id)
     or exists (select 1 from public.ordini o where o.persona_id = da.id) then
    raise exception 'experience_non_si_unisce';
  end if;
  -- da qui la persona è una che c'era già: non si potrà unire a un'altra
  update public.experience_risposte set persona_id = a.id, gia_in_lista = true, visto_il = coalesce(visto_il, now()) where persona_id = da.id;
  update public.experience_inviti set persona_id = a.id where persona_id = da.id;
  insert into public.persone_cerchie (persona_id, cerchia_id, proprietario)
  select a.id, c.cerchia_id, io from public.persone_cerchie c where c.persona_id = da.id
  on conflict (persona_id, cerchia_id) do nothing;
  update public.persone set
    contatto = coalesce(nullif(btrim(a.contatto), ''), da.contatto),
    social = coalesce(nullif(btrim(a.social), ''), da.social),
    origine = coalesce(nullif(btrim(a.origine), ''), da.origine),
    fonte = coalesce(a.fonte, da.fonte),
    compleanno = coalesce(a.compleanno, da.compleanno),
    note = nullif(left(concat_ws(E'\n', nullif(btrim(a.note), ''), nullif(btrim(da.note), '')), 2000), '')
  where id = a.id;
  if a.prossima_data is null and da.prossima_data is not null then
    update public.persone set prossima_data = da.prossima_data, prossima_ora = da.prossima_ora, prossima_per = da.prossima_per, prossima_come = da.prossima_come,
      prossima_nota = da.prossima_nota, prossima_avviso = da.prossima_avviso, prossima_giorno_prima = da.prossima_giorno_prima
    where id = a.id;
  end if;
  delete from public.persone where id = da.id;
end;
$$;
revoke execute on function public.experience_unisci(uuid, uuid) from public, anon, authenticated;
grant execute on function public.experience_unisci(uuid, uuid) to authenticated;

-- ============================================================
-- Growup Team — 094: Experience a sé (24 dicembre 2026, scelta di Stefano)
-- In questa fase Experience resta separata dal resto dell'app: chi si invita, e chi arriva dal link girato, sta solo in Experience.
-- L'integrazione con la Lista si studierà dopo.
-- * experience_persone: le persone di Experience, solo del proprietario. Non entrano nella Lista, non contano come contatti, né nei 30
--   nomi, né nei numeri che vede l'upline (numeri_persone legge persone).
-- * Inviti e risposte puntano a experience_persone invece che a persone. Le persone già collegate si copiano con lo stesso id
--   (nome, contatti, fonte, dettaglio; non le note); quelle nella Lista restano dove sono, con i loro passi.
-- * experience_crea, experience_entra ed experience_unisci lavorano solo su experience_persone: il numero si confronta solo con le
--   persone di Experience. experience_inviato segna solo la data, niente passo Contatto.
-- * 24 mesi: contatti_scadenze torna quella della 055; pulisci_contatti_scaduti cancella anche le persone di Experience.
-- Per toglierla: 094_experience_a_se_togli.sql.
-- ============================================================

create table if not exists public.experience_persone (
  id            uuid primary key default gen_random_uuid(),
  proprietario  uuid not null references public.partners(id) on delete cascade,
  nome          text not null check (length(btrim(nome)) between 1 and 80),
  contatto      text check (length(contatto) <= 80),
  social        text check (length(social) <= 80),
  fonte         text check (fonte in ('conoscenza', 'dal_vivo', 'social')),
  origine       text check (length(origine) <= 80),
  note          text check (length(note) <= 2000),
  creato_il     timestamptz not null default now(),
  aggiornato_il timestamptz not null default now()
);
create index if not exists experience_persone_proprietario on public.experience_persone (proprietario);
alter table public.experience_persone enable row level security;
revoke all on public.experience_persone from public, anon, authenticated;
grant select, delete on public.experience_persone to authenticated;
grant update (nome, contatto, social, fonte, origine, note) on public.experience_persone to authenticated;
drop policy if exists experience_persone_leggo on public.experience_persone;
create policy experience_persone_leggo on public.experience_persone for select to authenticated using (proprietario = public.my_partner_id());
-- togliere una persona si può sempre, anche a interruttore spento
drop policy if exists experience_persone_tolgo on public.experience_persone;
create policy experience_persone_tolgo on public.experience_persone for delete to authenticated using (proprietario = public.my_partner_id());
drop policy if exists experience_persone_cambio on public.experience_persone;
create policy experience_persone_cambio on public.experience_persone for update to authenticated
  using (proprietario = public.my_partner_id() and public.experience_attiva())
  with check (proprietario = public.my_partner_id() and public.experience_attiva());

create or replace function public.experience_persone_prima()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.aggiornato_il := now();
  return new;
end;
$$;
drop trigger if exists experience_persone_prima on public.experience_persone;
create trigger experience_persone_prima before update on public.experience_persone
  for each row execute function public.experience_persone_prima();

-- ---- Le persone già collegate a un invito o a una risposta, con lo stesso id ----
insert into public.experience_persone (id, proprietario, nome, contatto, social, fonte, origine, creato_il)
select p.id, p.proprietario, p.nome, p.contatto, p.social, p.fonte, p.origine, p.creato_il from public.persone p
 where p.id in (select persona_id from public.experience_inviti union select persona_id from public.experience_risposte)
on conflict (id) do nothing;

alter table public.experience_inviti drop constraint if exists experience_inviti_persona_id_fkey;
alter table public.experience_inviti add constraint experience_inviti_persona_id_fkey
  foreign key (persona_id) references public.experience_persone(id) on delete cascade;
alter table public.experience_risposte drop constraint if exists experience_risposte_persona_id_fkey;
alter table public.experience_risposte add constraint experience_risposte_persona_id_fkey
  foreign key (persona_id) references public.experience_persone(id) on delete cascade;

-- ---- Le funzioni, come prima ma solo su experience_persone ----
create or replace function public.experience_crea(p_persona uuid, p_nome text, p_firma text)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io      uuid := public.my_partner_id();
  persona uuid;
  il_nome text;
  invito  uuid;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.experience_abilitato(io) then
    raise exception 'non_autorizzato';
  end if;
  if length(btrim(coalesce(p_firma, ''))) not between 1 and 40 then
    raise exception 'firma_mancante';
  end if;
  -- uno alla volta per Partner: il limite e «un invito per persona» valgono anche con due richieste insieme
  perform pg_advisory_xact_lock(hashtext('experience_crea:' || io::text));
  if p_persona is not null then
    select p.id, p.nome into persona, il_nome from public.experience_persone p where p.id = p_persona and p.proprietario = io;
    if persona is null then
      raise exception 'non_autorizzato';
    end if;
    select i.id into invito from public.experience_inviti i where i.persona_id = persona order by i.creato_il desc limit 1;
    if invito is not null then
      return invito;
    end if;
  else
    il_nome := btrim(coalesce(p_nome, ''));
    if length(il_nome) not between 1 and 80 then
      raise exception 'nome_mancante';
    end if;
  end if;
  if (select count(*) from public.experience_inviti i where i.proprietario = io and i.creato_il > now() - interval '1 day') >= 30 then
    raise exception 'experience_troppi_inviti';
  end if;
  if persona is null then
    insert into public.experience_persone (proprietario, nome) values (io, il_nome) returning id into persona;
  end if;
  insert into public.experience_inviti (proprietario, persona_id, codice, saluto, firma)
  values (io, persona, public.nuova_chiave_segreta(), left((regexp_split_to_array(btrim(il_nome), '\s+'))[1], 40), btrim(p_firma))
  returning id into invito;
  return invito;
end;
$$;

create or replace function public.experience_inviato(p_invito uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  i  public.experience_inviti;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.experience_abilitato(io) then
    raise exception 'non_autorizzato';
  end if;
  select * into i from public.experience_inviti where id = p_invito and proprietario = io for update;
  if not found then
    raise exception 'non_autorizzato';
  end if;
  update public.experience_inviti set inviato_il = coalesce(inviato_il, now()) where id = i.id;
end;
$$;

create or replace function public.experience_entra(p_codice text, p_telefono text, p_nome text, p_whatsapp text, p_social text,
  p_consenso boolean, p_versione int)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  i       public.experience_inviti;
  tel     text;
  il_nome text := public.experience_testo(p_nome);
  numero  text := public.experience_testo(p_whatsapp);
  altro   text := public.experience_testo(p_social);
  cifre   text;
  persona uuid;
  gia     boolean := false;
begin
  if coalesce(p_codice, '') !~ '^[0-9a-f]{32}$' or coalesce(p_telefono, '') !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  tel := public.impronta(p_telefono);
  select * into i from public.experience_inviti where codice = p_codice;
  -- il primo telefono non passa da qui; un invito mai aperto non ha ancora un «altro» telefono
  if not found or i.telefono_hash is null or i.telefono_hash = tel or not public.experience_abilitato(i.proprietario) then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  -- uno alla volta per Partner: valgono i limiti, e due richieste uguali insieme non creano due persone
  perform pg_advisory_xact_lock(hashtext('experience_entra:' || i.proprietario::text));
  if exists (select 1 from public.experience_risposte r where r.invito_id = i.id and r.telefono_hash = tel and r.girato) then
    return jsonb_build_object('stato', 'ok');
  end if;
  if il_nome is null or length(il_nome) > 80 or length(altro) > 80 or (numero is null and altro is null)
     or (numero is not null and (length(numero) > 30 or regexp_replace(numero, '[ ()./-]', '', 'g') !~ '^(\+|00)?[0-9]{6,15}$'))
     or p_consenso is not true or p_versione is distinct from 1 then
    return jsonb_build_object('stato', 'non_valido');
  end if;
  if (select count(*) >= 20 or count(*) filter (where r.creato_il > now() - interval '1 hour') >= 5
        from public.experience_risposte r where r.invito_id = i.id and r.girato)
     or (select count(*) from public.experience_risposte r where r.proprietario = i.proprietario and r.girato
           and r.creato_il > now() - interval '1 day') >= 30 then
    return jsonb_build_object('stato', 'limite');
  end if;
  cifre := public.experience_cifre(numero);
  if cifre <> '' then
    -- prima la persona dell'invito stesso (ha cambiato telefono), poi la più vecchia
    select p.id into persona from public.experience_persone p
     where p.proprietario = i.proprietario and public.experience_cifre(p.contatto) = cifre
     order by (p.id = i.persona_id) desc, p.creato_il limit 1;
    gia := persona is not null;
  end if;
  if persona is null then
    insert into public.experience_persone (proprietario, nome, contatto, social) values (i.proprietario, il_nome, numero, altro) returning id into persona;
  end if;
  insert into public.experience_risposte (proprietario, persona_id, invito_id, telefono_hash, girato, nome_scritto, contatto_scritto,
                                          social_scritto, gia_in_lista, consenso_il, consenso_versione)
  values (i.proprietario, persona, i.id, tel, true, il_nome, numero, altro, gia, now(), p_versione);
  return jsonb_build_object('stato', 'ok');
end;
$$;

create or replace function public.experience_unisci(p_da uuid, p_a uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
  da public.experience_persone;
  a  public.experience_persone;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.experience_abilitato(io) or p_da is null or p_a is null or p_da = p_a then
    raise exception 'non_autorizzato';
  end if;
  -- le due righe si bloccano sempre nello stesso ordine
  perform 1 from public.experience_persone where id in (p_da, p_a) and proprietario = io order by id for update;
  select * into da from public.experience_persone where id = p_da and proprietario = io;
  if not found then raise exception 'non_autorizzato'; end if;
  select * into a from public.experience_persone where id = p_a and proprietario = io;
  if not found then raise exception 'non_autorizzato'; end if;
  if not exists (select 1 from public.experience_risposte r where r.persona_id = da.id and r.girato and not r.gia_in_lista) then
    raise exception 'experience_non_si_unisce';
  end if;
  -- da qui la persona è una che c'era già: non si potrà unire a un'altra
  update public.experience_risposte set persona_id = a.id, gia_in_lista = true, visto_il = coalesce(visto_il, now()) where persona_id = da.id;
  update public.experience_inviti set persona_id = a.id where persona_id = da.id;
  update public.experience_persone set
    contatto = coalesce(nullif(btrim(a.contatto), ''), da.contatto),
    social = coalesce(nullif(btrim(a.social), ''), da.social),
    origine = coalesce(nullif(btrim(a.origine), ''), da.origine),
    fonte = coalesce(a.fonte, da.fonte),
    note = nullif(left(concat_ws(E'\n', nullif(btrim(a.note), ''), nullif(btrim(da.note), '')), 2000), '')
  where id = a.id;
  delete from public.experience_persone where id = da.id;
end;
$$;

-- ---- I 24 mesi ----
create or replace function public.contatti_scadenze()
returns table (persona_id uuid, proprietario uuid, ultima timestamptz, si_cancella_il timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.proprietario, u.ultima, u.ultima + interval '24 months'
    from public.persone p
    cross join lateral (
      select least(now(), greatest(
               p.creato_il, p.aggiornato_il,
               (select max(greatest(s.creato_il, s.data::timestamptz)) from public.passi s where s.persona_id = p.id),
               (select max(greatest(o.creato_il, o.data::timestamptz)) from public.ordini o where o.persona_id = p.id)
             )) as ultima
    ) u
$$;

create or replace function public.pulisci_contatti_scaduti()
returns int
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  ids uuid[];
begin
  select coalesce(array_agg(persona_id), '{}') into ids
    from public.contatti_scadenze() where si_cancella_il <= now();
  delete from public.inviti_target where persona_id = any(ids);
  delete from public.persone where id = any(ids);
  -- inviti del Target mai collegati a una persona: 24 mesi dalla creazione o dall'ultima risposta
  delete from public.inviti_target
   where persona_id is null and greatest(creato_il, coalesce(risposto_il, creato_il)) <= now() - interval '24 months';
  -- 094: le persone di Experience, 24 mesi dopo l'ultima cosa successa; con loro inviti, risposte e consensi
  delete from public.experience_persone e
   where greatest(e.creato_il, e.aggiornato_il,
                  (select max(greatest(i.creato_il, i.inviato_il, i.aperto_il)) from public.experience_inviti i where i.persona_id = e.id),
                  (select max(greatest(r.creato_il, r.finito_il)) from public.experience_risposte r where r.persona_id = e.id))
         <= now() - interval '24 months';
  return coalesce(array_length(ids, 1), 0);
end;
$$;

revoke execute on function public.experience_persone_prima() from public, anon, authenticated;
-- ============================================================
-- Growup Team — 095: Experience, il numero del Partner e il segno nel QR (25 dicembre 2026, passo 10.3 del piano di Stefano)
-- «Scambiamoci il numero» compare solo sul primo telefono arrivato inquadrando il QR: lo decide il database.
-- * experience_inviti.numero: il numero WhatsApp del Partner (solo cifre, con il prefisso), scritto a mano sul suo telefono come la firma.
--   Vuoto: niente numero. Ogni invito conserva il suo.
-- * experience_inviti.segno: 16 caratteri casuali, diversi per ogni invito. Sta solo nel QR, mai nel link.
-- * experience_inviti.dal_qr: il primo telefono è arrivato dal QR.
-- * experience_apri(codice, telefono, segno): il numero va solo al primo telefono, e solo se è arrivato con il segno giusto; poi lo riceve
--   anche riaprendo dal link. Un altro telefono, o chi apre il link, non lo riceve mai. Senza segno la risposta è quella di prima.
-- * experience_riapri («L'ho aperto io»): anche dal_qr riparte da capo.
-- * experience_numero(vecchio, nuovo): cambiando o togliendo il numero, cambia negli inviti già fatti con quello. Solo i propri.
-- * numero e segno li legge solo il proprietario (RLS della 089); non entrano in copia_dati.
-- Per toglierla: 095_experience_numero_togli.sql.
-- ============================================================

alter table public.experience_inviti add column if not exists numero text;
alter table public.experience_inviti drop constraint if exists experience_inviti_numero_check;
alter table public.experience_inviti add constraint experience_inviti_numero_check check (numero ~ '^[1-9][0-9]{7,14}$');
alter table public.experience_inviti add column if not exists segno text not null default left(public.nuova_chiave_segreta(), 12) || right(public.nuova_chiave_segreta(), 4);
alter table public.experience_inviti drop constraint if exists experience_inviti_segno_check;
alter table public.experience_inviti add constraint experience_inviti_segno_check check (segno ~ '^[0-9a-f]{16}$');
alter table public.experience_inviti add column if not exists dal_qr boolean not null default false;
grant select (numero, segno) on public.experience_inviti to authenticated;

-- le due funzioni cambiano parametri: quelle vecchie si tolgono, altrimenti ce ne sarebbero due con lo stesso nome. Chi le chiama senza il
-- parametro nuovo (l'app e la pagina di prima) continua a funzionare
drop function if exists public.experience_apri(text, text);
drop function if exists public.experience_crea(uuid, text, text);

-- ---- Per la landing: aprire l'invito ----
create or replace function public.experience_apri(p_codice text, p_telefono text, p_segno text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  i       public.experience_inviti;
  tel     text;
  entrato boolean;
begin
  if coalesce(p_codice, '') !~ '^[0-9a-f]{32}$' or coalesce(p_telefono, '') !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  select * into i from public.experience_inviti where codice = p_codice;
  if not found or not public.experience_abilitato(i.proprietario) then
    return jsonb_build_object('stato', 'sconosciuto');
  end if;
  tel := public.impronta(p_telefono);
  entrato := exists (select 1 from public.experience_risposte r where r.invito_id = i.id and r.telefono_hash = tel and r.girato);
  -- chi è già entrato dal link girato non diventa mai «il primo», neanche dopo «L'ho aperto io»
  if i.telefono_hash is null and not entrato then
    -- due telefoni insieme: ne passa uno solo, l'altro trova già il posto preso
    update public.experience_inviti set telefono_hash = tel, aperto_il = now() where id = i.id and telefono_hash is null;
    select * into i from public.experience_inviti where id = i.id;
  end if;
  -- dal QR: solo il primo telefono, solo con il segno giusto. Si ricorda, così riaprendo dal link nella chat resta vero
  if i.telefono_hash = tel and not i.dal_qr and p_segno = i.segno then
    update public.experience_inviti set dal_qr = true where id = i.id and telefono_hash = tel returning * into i;
    if not found then
      return jsonb_build_object('stato', 'sconosciuto');   -- «L'ho aperto io» nello stesso istante: riaprendo si ricomincia
    end if;
  end if;
  if i.telefono_hash is distinct from tel then
    return jsonb_build_object('stato', 'altro', 'firma', i.firma, 'entrato', entrato);
  end if;
  return jsonb_build_object('stato', 'primo', 'saluto', i.saluto, 'firma', i.firma)
         || case when i.dal_qr and i.numero is not null then jsonb_build_object('numero', i.numero) else '{}'::jsonb end;
end;
$$;

-- ---- Creare l'invito, con il numero se c'è ----
create or replace function public.experience_crea(p_persona uuid, p_nome text, p_firma text, p_numero text default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io      uuid := public.my_partner_id();
  persona uuid;
  il_nome text;
  invito  uuid;
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.experience_abilitato(io) then
    raise exception 'non_autorizzato';
  end if;
  if length(btrim(coalesce(p_firma, ''))) not between 1 and 40 then
    raise exception 'firma_mancante';
  end if;
  if p_numero is not null and p_numero !~ '^[1-9][0-9]{7,14}$' then
    raise exception 'numero_non_valido';
  end if;
  -- uno alla volta per Partner: il limite e «un invito per persona» valgono anche con due richieste insieme
  perform pg_advisory_xact_lock(hashtext('experience_crea:' || io::text));
  if p_persona is not null then
    select p.id, p.nome into persona, il_nome from public.experience_persone p where p.id = p_persona and p.proprietario = io;
    if persona is null then
      raise exception 'non_autorizzato';
    end if;
    select i.id into invito from public.experience_inviti i where i.persona_id = persona order by i.creato_il desc limit 1;
    if invito is not null then
      return invito;
    end if;
  else
    il_nome := btrim(coalesce(p_nome, ''));
    if length(il_nome) not between 1 and 80 then
      raise exception 'nome_mancante';
    end if;
  end if;
  if (select count(*) from public.experience_inviti i where i.proprietario = io and i.creato_il > now() - interval '1 day') >= 30 then
    raise exception 'experience_troppi_inviti';
  end if;
  if persona is null then
    insert into public.experience_persone (proprietario, nome) values (io, il_nome) returning id into persona;
  end if;
  insert into public.experience_inviti (proprietario, persona_id, codice, saluto, firma, numero)
  values (io, persona, public.nuova_chiave_segreta(), left((regexp_split_to_array(btrim(il_nome), '\s+'))[1], 40), btrim(p_firma), p_numero)
  returning id into invito;
  return invito;
end;
$$;

-- ---- «L'ho aperto io» ----
create or replace function public.experience_riapri(p_invito uuid)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.experience_abilitato(io) then
    raise exception 'non_autorizzato';
  end if;
  perform 1 from public.experience_inviti where id = p_invito and proprietario = io for update;
  if not found then
    raise exception 'non_autorizzato';
  end if;
  if exists (select 1 from public.experience_risposte r where r.invito_id = p_invito and not r.girato) then
    raise exception 'experience_ha_risposto';
  end if;
  update public.experience_inviti set telefono_hash = null, aperto_il = null, dal_qr = false where id = p_invito;
end;
$$;

-- ---- Il numero cambiato o tolto: vale anche per gli inviti già fatti con quello ----
create or replace function public.experience_numero(p_vecchio text, p_nuovo text)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  io uuid := public.my_partner_id();
begin
  if io is null then
    raise exception 'non_autenticato';
  end if;
  if not public.experience_abilitato(io) then
    raise exception 'non_autorizzato';
  end if;
  if p_nuovo is not null and p_nuovo !~ '^[1-9][0-9]{7,14}$' then
    raise exception 'numero_non_valido';
  end if;
  update public.experience_inviti set numero = p_nuovo where proprietario = io and numero = p_vecchio;
end;
$$;

revoke execute on function public.experience_apri(text, text, text), public.experience_crea(uuid, text, text, text),
  public.experience_riapri(uuid), public.experience_numero(text, text) from public, anon, authenticated;
grant execute on function public.experience_apri(text, text, text) to anon;
grant execute on function public.experience_crea(uuid, text, text, text), public.experience_riapri(uuid),
  public.experience_numero(text, text) to authenticated;

-- ============================================================
-- Growup Team — 096: Experience, le domande versione 2 (29 dicembre 2026, passo 11.2 del piano di Stefano)
-- Cambia solo il controllo delle risposte, experience_risposte_valide: accetta anche la versione 2 (tre risposte per domanda, quattro alla 3; una sola
-- scelta, tranne la 3). La versione 1 resta valida: serve a chi ha ancora aperta la pagina vecchia. Nessun dato e nessuna tabella cambia.
-- Si applica PRIMA di unire la PR: la pagina nuova manda la versione 2, e senza questa «Concludi» non va avanti.
-- Per toglierla: 096_experience_domande2_togli.sql.
-- ============================================================

create or replace function public.experience_risposte_valide(p_risposte jsonb, p_versione int)
returns boolean
language plpgsql
immutable
set search_path = public
as $$
declare
  scelte int[];   -- quante scelte ha ogni domanda
  massimo int[];  -- quante se ne possono dare
  una jsonb;
  k int;
begin
  if p_versione = 1 then
    scelte := array[4, 6, 4, 4, 4, 4]; massimo := array[1, 2, 4, 1, 1, 1];
  elsif p_versione = 2 then
    scelte := array[3, 3, 4, 3, 3, 3]; massimo := array[1, 1, 4, 1, 1, 1];
  else
    return false;
  end if;
  if p_risposte is null or jsonb_typeof(p_risposte) <> 'array' or length(p_risposte::text) > 200 then
    return false;
  end if;
  if jsonb_array_length(p_risposte) <> 6 then
    return false;
  end if;
  for k in 1..6 loop
    una := p_risposte -> (k - 1);
    if jsonb_typeof(una) <> 'array' then
      return false;
    end if;
    if jsonb_array_length(una) not between 1 and massimo[k]
       or exists (select 1 from jsonb_array_elements(una) x where jsonb_typeof(x) <> 'number' or x::text !~ '^[0-9]$')
       or (select count(distinct x::text) from jsonb_array_elements(una) x) <> jsonb_array_length(una) then
      return false;
    end if;
    if exists (select 1 from jsonb_array_elements(una) x where (x::text)::int >= scelte[k]) then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

revoke execute on function public.experience_risposte_valide(jsonb, int) from public, anon, authenticated;
