-- Deckblätter: ein Bild der ersten Seite jeder Datei für die Übersicht der Notebooks (#51).
--
-- Beim Merge geht der neue Code womöglich kurz vor dieser Migration live. Fehlt die Tabelle, zeigt die Übersicht
-- Datei-Icons, alles andere funktioniert.

create table public.covers (
  -- Wem das Bild gehört, steht an der Quelle. Mit ihr verschwindet es, also auch mit dem Notebook und dem
  -- Konto. Im Storage bliebe es dabei liegen.
  source_id uuid primary key references public.sources (id) on delete cascade,
  -- Das Bild zeichnet der Browser. Stürzt er an einem PDF ab, darf ihm das nicht bei jedem Besuch passieren.
  attempts smallint not null default 1,
  started_at timestamptz not null default now(),
  -- JPEG. Leer, bis es gezeichnet ist. Dieselbe Grenze wie in src/modules/sources/domain/cover.ts.
  image bytea check (octet_length(image) between 1 and 65536)
);

-- Ein JPEG wird durch noch einmal Packen nicht kleiner.
alter table public.covers alter column image set storage external;

-- Nutzer lesen nur. Wer schreiben darf und was, prüft der Server.
alter table public.covers enable row level security;
revoke all on public.covers from anon, authenticated;
grant select on public.covers to authenticated;
grant select, insert, update, delete on public.covers to service_role;

create policy "Deckblätter eigener Quellen" on public.covers
  for select to authenticated
  using (source_id in (select id from public.sources where user_id = (select auth.uid())));

-- Neben den Abschnitten (rund 350 MB) ist in den 500 MB des Gratis-Tarifs nur wenig Platz. 1.200 Bilder sind
-- höchstens 80 MB, meist die Hälfte. Ein Nutzer bekommt höchstens die Hälfte. Ist kein Platz mehr, zeigen
-- weitere Dateien ihr Icon.
create function public.limit_covers() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.covers) > 1200 or (
    select count(*)
    from public.covers as c
    join public.sources as s on s.id = c.source_id
    where s.user_id = (select user_id from public.sources where id = new.source_id)
  ) > 600 then
    raise exception 'covers_full';
  end if;
  return null;
end;
$$;

revoke execute on function public.limit_covers from public, anon, authenticated;

create trigger covers_limit
  after insert on public.covers
  for each row execute function public.limit_covers();
