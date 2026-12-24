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
