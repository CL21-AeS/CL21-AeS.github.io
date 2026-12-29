-- ============================================================
-- Growup Team — 096: Experience, le domande versione 2 (29 dicembre 2026, passo 11.2 del piano di Stefano)
-- Cambia solo il controllo delle risposte, experience_risposte_valide: accetta anche la versione 2 (tre risposte per domanda, quattro alla 3; una sola
-- scelta, tranne la 3). La versione 1 resta valida: serve a chi ha ancora aperta la pagina vecchia. Nessun dato e nessuna tabella cambia.
-- Si applica PRIMA di unire la PR: la pagina nuova manda la versione 2, e senza questa «Concludi» non va avanti.
-- Per toglierla: 096_experience_domande2_togli.sql.
-- ============================================================

create or replace function public.experience_risposte_valide(p_risposte jsonb, p_versione int)
returns boolean
language plpgsql
immutable
set search_path = public
as $$
declare
  scelte int[];   -- quante scelte ha ogni domanda
  massimo int[];  -- quante se ne possono dare
  una jsonb;
  k int;
begin
  if p_versione = 1 then
    scelte := array[4, 6, 4, 4, 4, 4]; massimo := array[1, 2, 4, 1, 1, 1];
  elsif p_versione = 2 then
    scelte := array[3, 3, 4, 3, 3, 3]; massimo := array[1, 1, 4, 1, 1, 1];
  else
    return false;
  end if;
  if p_risposte is null or jsonb_typeof(p_risposte) <> 'array' or length(p_risposte::text) > 200 then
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

revoke execute on function public.experience_risposte_valide(jsonb, int) from public, anon, authenticated;
