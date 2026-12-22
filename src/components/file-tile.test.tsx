// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { FileTile } from "./file-tile";

afterEach(cleanup);

it("öffnet und entfernt per Tastatur, nennt den Status und die offene Datei", async () => {
  const user = userEvent.setup();
  const open = vi.fn();
  const remove = vi.fn();
  render(
    <ul>
      <FileTile
        name="Aushang"
        format="PDF"
        info="Kein lesbarer Text"
        state="failed"
        open
        onOpen={open}
        onRemove={remove}
      />
    </ul>,
  );
  const tile = screen.getByRole("button", {
    name: /Aushang.*Kein lesbarer Text/,
  });
  expect(tile.getAttribute("aria-current")).toBe("true");

  await user.tab();
  await user.keyboard("{Enter}");
  expect(open).toHaveBeenCalledTimes(1);

  await user.tab();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Aushang entfernen" }),
  );
  await user.keyboard(" ");
  await waitFor(() => expect(remove).toHaveBeenCalledTimes(1));
  expect(open).toHaveBeenCalledTimes(1);
});
