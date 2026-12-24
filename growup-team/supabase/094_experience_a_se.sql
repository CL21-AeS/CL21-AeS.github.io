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
