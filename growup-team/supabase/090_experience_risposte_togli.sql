-- ============================================================
-- Growup Team — per TOGLIERE la 090 (il primo telefono e le risposte di Experience). Si incolla nell'SQL Editor di Supabase.
-- Le risposte si perdono e la landing non apre più nessun invito; gli inviti (089) e le persone restano. Rimette contatti_scadenze
-- della 055. Dopo, l'app e la landing devono tornare alla versione di prima (Revert della PR).
-- ============================================================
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

drop function if exists public.experience_riapri(uuid);
drop function if exists public.experience_rispondi(text, text, jsonb, int);
drop function if exists public.experience_apri(text, text);
drop function if exists public.experience_risposte_valide(jsonb, int);
drop table if exists public.experience_risposte;
alter table public.experience_inviti drop column if exists telefono_hash, drop column if exists aperto_il;
