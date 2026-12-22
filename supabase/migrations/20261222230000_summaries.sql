-- Zusammenfassungen der Quellen und der automatische Titel eines Notebooks (#59).

-- Eine eigene Tabelle statt neuer Spalten in sources: Beim Merge geht der neue Code womöglich kurz vor dieser
-- Migration live. Fehlt die Tabelle, fehlen nur die Zusammenfassungen. Fehlte eine Spalte, ließe sich keine
-- Quelle mehr laden.
create table public.summaries (
  -- Wem die Zeile gehört, steht an der Quelle. Mit ihr verschwindet sie.
  source_id uuid primary key references public.sources (id) on delete cascade,
  status text not null default 'running' check (status in ('running', 'ready', 'failed')),
  -- Stirbt der Server, bleibt „running“ stehen. An der Zeit erkennt die App, dass niemand mehr daran arbeitet.
  started_at timestamptz not null default now(),
  -- Zwei bis drei Sätze.
  content text check (char_length(content) between 1 and 1000),
  -- Worum es geht, in einer Zeile. Steht in der Übersicht mehrerer Dateien.
  topic text check (char_length(topic) between 1 and 300),
  constraint summaries_ready_is_complete
    check (status <> 'ready' or (content is not null and topic is not null))
);

-- Nutzer lesen nur. Was hier steht, geht bei jeder Frage an das Modell, deshalb schreibt allein der Server.
alter table public.summaries enable row level security;
revoke all on public.summaries from anon, authenticated;
grant select on public.summaries to authenticated;
grant select, insert, update, delete on public.summaries to service_role;

create policy "Zusammenfassungen eigener Quellen" on public.summaries
  for select to authenticated
  using (exists (
    select from public.sources
    where sources.id = summaries.source_id and sources.user_id = (select auth.uid())
  ));

-- Hat das Notebook schon einmal einen Titel bekommen, vom Nutzer oder von der App? Dann vergibt die App keinen
-- mehr, auch wenn es wieder „Unbenanntes Notebook“ heißt. Ein Trigger, damit es auch für Änderungen gilt, die
-- an unserer App vorbei über die Datenbank-API kommen.
alter table public.notebooks add column named boolean not null default false;

create function public.mark_named() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.named = true;
  return new;
end;
$$;

revoke execute on function public.mark_named from public, anon, authenticated;

create trigger notebooks_mark_named
  before update of title on public.notebooks
  for each row execute function public.mark_named();
