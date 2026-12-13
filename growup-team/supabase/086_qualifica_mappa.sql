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
