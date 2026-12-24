-- ============================================================
-- Growup Team — 092: Experience, la notifica «persona nuova» (24 dicembre 2026, fase 6 del piano di Stefano)
-- Quando qualcuno entra dal link girato (091) il Partner riceve una notifica, senza nomi: «Growup · Experience» / «Una persona nuova
-- è arrivata da un tuo invito.» Il tocco apre Experience («./?apri=experience», apriDaAvviso in app.js).
-- * Usa gli avvisi degli eventi della 041 (notifiche_eventi), spediti dal pianificatore ogni 5 minuti (069b). avvisa() non si tocca:
--   ha sempre il titolo del gruppo e l'indirizzo «./».
-- * Più persone prima che parta il giro: una notifica sola (il numero sulla barra dice quante sono).
-- * Nessuna notifica quando qualcuno finisce le domande (scelta di Stefano).
-- * Un errore nell'avviso non ferma mai chi sta lasciando i contatti.
-- SOLO COSE NUOVE: una funzione e un trigger. Per toglierla: 092_experience_notifica_togli.sql.
-- ============================================================

create or replace function public.experience_avvisa()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    -- ce n'è già una che aspetta il prossimo giro?
    if not exists (select 1 from public.notifiche_eventi e
                    where e.partner_id = new.proprietario and e.chiave like 'experience-%' and e.creato_il > now() - interval '10 minutes'
                      and not exists (select 1 from public.notifiche_inviate i where i.partner_id = e.partner_id and i.chiave = 'evento-' || e.chiave)) then
      insert into public.notifiche_eventi (partner_id, chiave, titolo, corpo, url)
      values (new.proprietario, 'experience-' || new.id, 'Growup · Experience', 'Una persona nuova è arrivata da un tuo invito.', './?apri=experience')
      on conflict (partner_id, chiave) do nothing;
    end if;
  exception when others then
    raise warning 'experience_avvisa: %', sqlstate;
  end;
  return null;
end;
$$;
revoke execute on function public.experience_avvisa() from public, anon, authenticated;

drop trigger if exists experience_avvisa on public.experience_risposte;
create trigger experience_avvisa after insert on public.experience_risposte
  for each row when (new.girato) execute function public.experience_avvisa();
