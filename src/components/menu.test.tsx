// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { Button } from "./button";
import { Menu, MenuItem } from "./menu";

afterEach(cleanup);

it("lässt sich mit Pfeiltasten und Enter bedienen und gibt den Fokus zurück", async () => {
  const user = userEvent.setup();
  const rename = vi.fn();
  const remove = vi.fn();
  render(
    <Menu trigger={<Button>Mehr</Button>}>
      <MenuItem onClick={rename}>Umbenennen</MenuItem>
      <MenuItem danger onClick={remove}>
        Löschen
      </MenuItem>
    </Menu>,
  );
  const trigger = screen.getByRole("button", { name: "Mehr" });
  trigger.focus();
  await user.keyboard("{Enter}");
  const [first, last] = await screen.findAllByRole("menuitem");
  await waitFor(() => expect(document.activeElement).toBe(first));

  await user.keyboard("{ArrowDown}");
  await waitFor(() => expect(document.activeElement).toBe(last));
  await user.keyboard("{Enter}");
  expect(remove).toHaveBeenCalledTimes(1);
  expect(rename).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(trigger));
});
