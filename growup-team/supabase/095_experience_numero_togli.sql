-- ============================================================
-- Growup Team — per TOGLIERE la 095 (il numero del Partner e il segno nel QR). Si incolla nell'SQL Editor di Supabase.
-- Si perdono i numeri scritti negli inviti e i segni: i QR fatti con il segno non si aprono più, i link sì. Rimette le
-- funzioni della 090, 091 e 094. PRIMA il Revert della PR (l'app nuova legge le colonne che qui si tolgono), poi questo file.
-- ============================================================
drop function if exists public.experience_numero(text, text);
drop function if exists public.experience_apri(text, text, text);
drop function if exists public.experience_crea(uuid, text, text, text);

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

revoke execute on function public.experience_apri(text, text), public.experience_crea(uuid, text, text), public.experience_riapri(uuid)
  from public, anon, authenticated;
grant execute on function public.experience_apri(text, text) to anon;
grant execute on function public.experience_crea(uuid, text, text), public.experience_riapri(uuid) to authenticated;

alter table public.experience_inviti drop column if exists numero;
alter table public.experience_inviti drop column if exists segno;
alter table public.experience_inviti drop column if exists dal_qr;
