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
