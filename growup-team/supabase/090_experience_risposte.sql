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
