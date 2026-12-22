// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import { Button } from "./button";
import { Popover } from "./popover";
import { showToast, Toaster } from "./toast";

afterEach(cleanup);

it("Popover öffnet mit Enter, schließt bei Escape und gibt den Fokus zurück", async () => {
  const user = userEvent.setup();
  render(
    <Popover trigger={<Button>Warum?</Button>} title="PDFs mit Text">
      Ein Scan besteht nur aus Bildern.
    </Popover>,
  );
  await user.tab();
  await user.keyboard("{Enter}");
  expect(
    await screen.findByRole("dialog", { name: "PDFs mit Text" }),
  ).toBeTruthy();

  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole("button")),
  );
});

it("Toast meldet sich in einer Live-Region und lässt sich schließen", async () => {
  const user = userEvent.setup();
  render(<Toaster />);
  act(() => showToast("Datei entfernt"));

  const region = await screen.findByRole("region", { name: "Meldungen" });
  expect(region.getAttribute("aria-live")).toBe("polite");
  expect(region.textContent).toContain("Datei entfernt");

  await user.click(screen.getByLabelText("Meldung schließen"));
  await waitFor(() => expect(screen.queryByText("Datei entfernt")).toBeNull());
});
