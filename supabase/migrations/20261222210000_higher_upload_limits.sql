-- Höhere Grenzen für den Speicher. Sonst ist die Funktion dieselbe wie in der Migration upload_limits.
--
-- Google erlaubt mit Abrechnung 10 GB statt 1 GB (docs/decisions/001-retrieval.md). Enger ist jetzt
-- Supabase Storage mit 1 GB im Gratis-Tarif. 800 MB lassen dort Luft für Dateien, deren Löschen scheiterte.
create or replace function public.limit_uploads() returns trigger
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
  if (select sum(size_bytes) from public.sources where user_id = new.user_id) > 300 * 1024 * 1024 then
    raise exception 'user_storage_full';
  end if;
  if (select sum(size_bytes) from public.sources) > 800 * 1024 * 1024 then
    raise exception 'app_storage_full';
  end if;
  return null;
end;
$$;
