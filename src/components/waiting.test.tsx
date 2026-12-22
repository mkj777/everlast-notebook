// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Waiting } from "./waiting";

// jsdom kennt keine Animationen. Hier endet keine, die Antwort darf darauf nicht warten.
beforeEach(() => {
  Element.prototype.animate = vi.fn(
    () =>
      ({
        finished: new Promise(() => {}),
        cancel: () => {},
      }) as unknown as Animation,
  );
});
afterEach(cleanup);

it("sagt, worauf man wartet, und zeigt die Antwort sofort", () => {
  const { rerender } = render(
    <Waiting busy label="Sucht in 3 Dateien">
      Elf Stunden
    </Waiting>,
  );
  expect(screen.getByRole("status").textContent).toBe("Sucht in 3 Dateien");
  expect(screen.queryByText("Elf Stunden")).toBeNull();

  rerender(
    <Waiting busy={false} label="Sucht in 3 Dateien">
      Elf Stunden
    </Waiting>,
  );
  expect(screen.getByText("Elf Stunden")).toBeTruthy();
  expect(screen.queryByText("Sucht in 3 Dateien")).toBeNull();
});

it("zeigt eine fertige Antwort ohne Zeichen", () => {
  const { container } = render(
    <Waiting busy={false} label="Sucht">
      Elf Stunden
    </Waiting>,
  );
  expect(container.querySelector("svg")).toBeNull();
  expect(container.querySelector(".animate-appear")).toBeNull();
});
