-- Zählt Loginversuche pro Netz. Supabase Auth begrenzt zwar auch pro IP, sieht bei einem Login über
-- unseren Server aber immer nur dessen IP. Ein Angreifer könnte so das Limit für alle aufbrauchen.
--
-- Bewusst kein Limit pro E-Mail: Damit könnte jeder ein fremdes Konto aussperren.
create table public.login_attempts (
  -- IPv4-Adresse oder /64-Netz bei IPv6, denn so ein Netz gehört meist einem einzigen Anschluss.
  network inet primary key,
  attempts integer not null default 1,
  window_start timestamptz not null default now()
);

-- Nur der Server mit dem geheimen Schlüssel zählt. Sonst könnte jeder für fremde IPs zählen.
alter table public.login_attempts enable row level security;
revoke all on public.login_attempts from anon, authenticated;
grant select, insert, update, delete on public.login_attempts to service_role;

-- Zählt einen Versuch und sagt, ob er noch erlaubt ist: 10 in 5 Minuten. Zählen und Prüfen sind eine
-- Anweisung, damit gleichzeitige Versuche nicht durchrutschen. IP-Adressen sind personenbezogen,
-- deshalb verschwinden abgelaufene Einträge beim nächsten Versuch.
create function public.count_login_attempt(client_ip inet) returns boolean
language sql
set search_path = ''
as $$
  delete from public.login_attempts where window_start < now() - interval '5 minutes';

  insert into public.login_attempts as known (network)
  values (network(set_masklen(client_ip, case family(client_ip) when 4 then 32 else 64 end)))
  on conflict (network) do update set attempts = known.attempts + 1
  returning attempts <= 10;
$$;

revoke execute on function public.count_login_attempt from public, anon, authenticated;
grant execute on function public.count_login_attempt to service_role;
