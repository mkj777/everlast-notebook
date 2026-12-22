import { expect, it } from "vitest";
import { dayLabel } from "./day-label";

const now = new Date("2026-12-22T23:30:00Z"); // In Berlin schon der 23.

it.each([
  ["2026-12-22T23:05:00Z", "Heute"],
  // Die Uhr der Datenbank kann ein wenig vorgehen.
  ["2026-12-23T23:30:00Z", "Heute"],
  ["2026-12-22T22:55:00Z", "Gestern"],
  ["2026-12-19T12:00:00Z", "19. Dez."],
  ["2026-01-02T12:00:00Z", "2. Jan."],
  ["2025-12-31T12:00:00Z", "31. Dez. 2025"],
  ["2025-12-31T23:30:00Z", "1. Jan."],
])("%s heißt „%s“", (date, label) => {
  expect(dayLabel(new Date(date), now)).toBe(label);
});

it("zählt auch über die Zeitumstellung hinweg richtig", () => {
  expect(
    dayLabel(
      new Date("2026-03-28T12:00:00Z"),
      new Date("2026-03-29T12:00:00Z"),
    ),
  ).toBe("Gestern");
});
