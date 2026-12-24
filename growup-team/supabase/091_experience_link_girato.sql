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
