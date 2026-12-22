-- Grenzen für Uploads. Sie stehen in der Datenbank, weil Nutzer die Datenbank-API und ihre signierte
-- URL auch ohne unsere App aufrufen können.

-- Wann die Verarbeitung begonnen hat. Stirbt der Server dabei, bleibt der Status stehen. An der Zeit
-- erkennt die App, dass niemand mehr daran arbeitet.
alter table public.sources add column processing_started_at timestamptz;

-- Zählt Uploads pro Nutzer. Eigene Tabelle, weil Löschen den Zähler nicht zurücksetzen darf.
create table public.upload_attempts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  attempts integer not null default 1,
  window_start timestamptz not null default now()
);

-- Nur die Funktion unten schreibt hier.
alter table public.upload_attempts enable row level security;
revoke all on public.upload_attempts from anon, authenticated;

-- Google zählt etwa das Dreifache der Dateigröße und erlaubt 1 GB für alle Nutzer zusammen
-- (docs/decisions/001-retrieval.md). Es zählt die angekündigte Größe, auch bei fehlgeschlagenen
-- Quellen, bis der Nutzer sie löscht.
--
-- Der Trigger läuft nach dem Insert, also nach Row Level Security. Vorher würde sein Fehler verraten,
-- wie viel ein fremder Nutzer hochgeladen hat.
create function public.limit_uploads() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_attempts integer;
begin
  -- Einer nach dem anderen. Sonst sehen gleichzeitige Uploads einander nicht und passen alle noch hinein.
  perform pg_advisory_xact_lock(hashtext('public.limit_uploads'));

  insert into public.upload_attempts as known (user_id) values (new.user_id)
  on conflict (user_id) do update set
    attempts = case when known.window_start < now() - interval '1 hour' then 1 else known.attempts + 1 end,
    window_start = case when known.window_start < now() - interval '1 hour' then now() else known.window_start end
  returning attempts into current_attempts;

  if current_attempts > 100 then
    raise exception 'too_many_uploads';
  end if;
  if (select sum(size_bytes) from public.sources where user_id = new.user_id) > 100 * 1024 * 1024 then
    raise exception 'user_storage_full';
  end if;
  if (select sum(size_bytes) from public.sources) > 300 * 1024 * 1024 then
    raise exception 'app_storage_full';
  end if;
  return null;
end;
$$;

revoke execute on function public.limit_uploads from public, anon, authenticated;

create trigger sources_limit_uploads
  after insert on public.sources
  for each row execute function public.limit_uploads();

-- Eine signierte URL gilt zwei Stunden und nennt keine Größe. Deshalb nimmt der Bucket eine Datei nur an,
-- solange ihre Quelle auf sie wartet, und höchstens in der angekündigten Größe. Nach dem Löschen der
-- Quelle, nach einem Fehler und nach Beginn der Prüfung ist die URL damit wertlos.
create function public.accept_only_announced_files() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.bucket_id = 'sources' and not exists (
    select 1 from public.sources
    where storage_path = new.name
      and status = 'uploading'
      -- Storage trägt die Zeile erst zur Probe ohne Größe ein, nach dem Empfang mit der echten.
      and coalesce((new.metadata ->> 'size')::bigint, 0) <= size_bytes
  ) then
    raise exception 'Diese Datei wird nicht erwartet' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

revoke execute on function public.accept_only_announced_files from public, anon, authenticated;

create trigger sources_accept_only_announced_files
  before insert or update of bucket_id, name, metadata, version on storage.objects
  for each row execute function public.accept_only_announced_files();

create index sources_storage_path_idx on public.sources (storage_path);

-- Gelöscht wird nur noch über den Server, denn zu einer Quelle gehören auch ihre Datei und ihr Dokument
-- bei Google. Könnten Nutzer die Zeile selbst löschen, blieben beide liegen und zählten nirgends mehr.
-- Das gilt auch für das Notebook, weil seine Quellen mit ihm verschwinden.
revoke delete on public.notebooks, public.sources from authenticated;
drop policy "Eigene PDFs löschen" on storage.objects;
