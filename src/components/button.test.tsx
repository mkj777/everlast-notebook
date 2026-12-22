// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Button, IconButton } from "./button";

afterEach(cleanup);

it("hält beim Laden Namen und Fokus und sendet das Formular nicht noch einmal", async () => {
  const user = userEvent.setup();
  const send = vi.fn((event: React.FormEvent) => event.preventDefault());
  const form = (busy: boolean) => (
    <form onSubmit={send}>
      <input aria-label="Name" />
      <Button type="submit" busy={busy}>
        Speichern
      </Button>
    </form>
  );
  const { rerender } = render(form(false));
  const button = screen.getByRole("button", { name: "Speichern" });
  await user.click(button);
  expect(send).toHaveBeenCalledTimes(1);

  rerender(form(true));
  expect(screen.getByRole("button", { name: "Speichern" })).toBe(button);
  expect(document.activeElement).toBe(button);
  expect(button.getAttribute("aria-busy")).toBe("true");

  await user.click(button);
  await user.keyboard("{Enter}");
  await user.type(screen.getByLabelText("Name"), "x{Enter}");
  expect(send).toHaveBeenCalledTimes(1);
});

it("nennt ein Symbol für Screenreader und zeigt den Namen bei Tastaturfokus", async () => {
  const user = userEvent.setup();
  render(<IconButton label="Schließen">×</IconButton>);
  expect(screen.queryByText("Schließen")).toBeNull();

  await user.tab();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Schließen" }),
  );
  await waitFor(() => expect(screen.getByText("Schließen")).toBeTruthy());
});
