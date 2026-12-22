// Feste Zeitzone, sonst rechnen Server und Browser verschieden.
const timeZone = "Europe/Berlin";
const DAY = new Intl.DateTimeFormat("en-CA", { timeZone });
const SHORT = new Intl.DateTimeFormat("de-DE", {
  day: "numeric",
  month: "short",
  timeZone,
});
const LONG = new Intl.DateTimeFormat("de-DE", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone,
});

/** „Heute“, „Gestern“, „19. Dez.“ und erst in einem anderen Jahr mit Jahreszahl. */
export function dayLabel(date: Date, now: Date): string {
  // Kalendertage als UTC, damit die Zeitumstellung keinen verschluckt.
  const [day, today] = [date, now].map((at) => Date.parse(DAY.format(at)));
  const days = (today! - day!) / 86_400_000;
  if (days <= 0) return "Heute";
  if (days === 1) return "Gestern";
  const sameYear =
    new Date(day!).getUTCFullYear() === new Date(today!).getUTCFullYear();
  return (sameYear ? SHORT : LONG).format(date);
}
