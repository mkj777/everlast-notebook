// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { useState } from "react";
import { Button } from "./button";
import { ConfirmDialog, Dialog } from "./dialog";
import { TextField } from "./field";

afterEach(cleanup);

it("Dialog setzt den Fokus ins erste Feld, schließt bei Escape und gibt ihn zurück", async () => {
  const user = userEvent.setup();
  render(
    <Dialog title="Umbenennen" trigger={<Button>Öffnen</Button>}>
      <TextField label="Name" />
    </Dialog>,
  );
  const trigger = screen.getByRole("button", { name: "Öffnen" });
  trigger.focus();
  await user.keyboard("{Enter}");

  expect(screen.getByRole("dialog", { name: "Umbenennen" })).toBeTruthy();
  await hasFocus(screen.getByLabelText("Name"));

  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await hasFocus(trigger);
});

function Delete(props: { busy?: boolean; onConfirm?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Öffnen</Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Löschen?"
        description="Alle Fragen gehen verloren."
        action="Notebook löschen"
        onConfirm={() => {}}
        {...props}
      />
    </>
  );
}

it("Bestätigungsdialog beginnt auf „Abbrechen“, Enter löscht also nichts", async () => {
  const user = userEvent.setup();
  const confirm = vi.fn();
  render(<Delete onConfirm={confirm} />);
  await user.click(screen.getByRole("button", { name: "Öffnen" }));
  await hasFocus(screen.getByRole("button", { name: "Abbrechen" }));

  await user.keyboard("{Enter}");
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(confirm).not.toHaveBeenCalled();
  await hasFocus(screen.getByRole("button", { name: "Öffnen" }));
});

it("Bestätigungsdialog bleibt offen, solange das Löschen läuft", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<Delete />);
  await user.click(screen.getByRole("button", { name: "Öffnen" }));
  await hasFocus(screen.getByRole("button", { name: "Abbrechen" }));

  rerender(<Delete busy />);
  await user.keyboard("{Escape}");
  expect(screen.getByRole("alertdialog")).toBeTruthy();

  rerender(<Delete />);
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
});

function hasFocus(element: HTMLElement) {
  return waitFor(() => expect(document.activeElement).toBe(element));
}
