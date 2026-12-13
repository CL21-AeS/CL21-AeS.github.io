-- ============================================================
-- Growup Team — per TOGLIERE la 086 (la qualifica di un mese solo dalla mappa). Si incolla nell'SQL Editor di Supabase.
-- Rimette calcola_mese com'era nella 063 (qualifica dalla tabella dei requisiti, qualifica_report) e toglie qualifica_mappa.
-- Nessun dato da recuperare. Dopo, l'app deve tornare alla versione di prima (Revert della PR).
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

drop function if exists public.qualifica_mappa(int, numeric, numeric, jsonb, date);
