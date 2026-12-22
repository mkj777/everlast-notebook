// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { TextArea, TextField } from "./field";

afterEach(cleanup);

it.each([
  ["TextField", TextField],
  ["TextArea", TextArea],
])("%s verbindet Label, Hinweis und Fehler mit dem Feld", (_, Component) => {
  const { rerender } = render(<Component label="Name" hint="Kurz" />);
  const field = screen.getByLabelText("Name");
  expect(field.getAttribute("aria-invalid")).not.toBe("true");
  expect(descriptionOf(field)).toBe("Kurz");
  expect(screen.queryByRole("alert")).toBeNull();

  rerender(<Component label="Name" hint="Kurz" error="Der Name fehlt." />);
  expect(screen.getByLabelText("Name")).toBe(field);
  expect(field.getAttribute("aria-invalid")).toBe("true");
  expect(descriptionOf(field)).toContain("Der Name fehlt.");
  expect(screen.getByRole("alert").textContent).toBe("Der Name fehlt.");
});

it("TextArea gibt Eingaben weiter und lässt sich sperren", async () => {
  const change = vi.fn();
  const { rerender } = render(
    <TextArea label="Text" value="" onChange={change} />,
  );
  await userEvent.type(screen.getByLabelText("Text"), "a");
  expect(change).toHaveBeenCalledTimes(1);

  rerender(<TextArea label="Text" value="" onChange={change} disabled />);
  await waitFor(() =>
    expect(screen.getByLabelText("Text")).toHaveProperty("disabled", true),
  );
});

function descriptionOf(element: HTMLElement) {
  return (element.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent)
    .join(" ");
}
