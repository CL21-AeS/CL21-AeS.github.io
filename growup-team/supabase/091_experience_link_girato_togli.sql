-- ============================================================
-- Growup Team — per TOGLIERE la 091 (il link girato di Experience). Si incolla nell'SQL Editor di Supabase.
-- Le persone entrate dal link girato restano nella Lista; si perdono da quale invito arrivavano, il consenso e le loro risposte (si
-- cancellano le righe «girato»). Rimette le funzioni della 090. Dopo, l'app e la landing devono tornare alla versione di prima.
-- ============================================================
delete from public.experience_risposte where girato;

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

drop function if exists public.experience_visto(uuid);
drop function if exists public.experience_entra(text, text, text, text, text, boolean, int);
drop function if exists public.experience_testo(text);
drop function if exists public.experience_cifre(text);
revoke select (creato_il) on public.experience_risposte from authenticated;
alter table public.experience_risposte drop constraint if exists experience_risposte_girato,
  drop column if exists girato, drop column if exists nome_scritto, drop column if exists contatto_scritto, drop column if exists social_scritto,
  drop column if exists gia_in_lista, drop column if exists consenso_il, drop column if exists consenso_versione, drop column if exists visto_il;
