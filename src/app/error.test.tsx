// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import ErrorPage from "./error";

const { path } = vi.hoisted(() => ({ path: { current: "/" } }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));
afterEach(cleanup);

const BACK = { name: "Zurück zu den Notebooks" };

it("lässt es noch einmal versuchen, der Weg zurück und das Profil bleiben", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const retry = vi.fn();
  path.current = "/notebooks/1";
  render(<ErrorPage error={new Error("Datenbank weg")} retry={retry} />);
  expect(screen.getAllByRole("link", BACK)[0]?.getAttribute("href")).toBe("/");
  expect(screen.getByRole("button", { name: "Profil" })).toBeTruthy();
  expect(document.body.textContent).not.toContain("Datenbank weg");
  await userEvent.click(
    screen.getByRole("button", { name: "Erneut versuchen" }),
  );
  expect(retry).toHaveBeenCalledTimes(1);
});

it("zeigt auf der Login-Seite kein Profil und auf der Übersicht keinen Weg zurück", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const [at, profile, back] of [
    ["/login", 0, 2],
    ["/", 1, 0],
  ] as const) {
    path.current = at;
    render(<ErrorPage error={null} retry={() => {}} />);
    expect(screen.queryAllByRole("button", { name: "Profil" })).toHaveLength(
      profile,
    );
    expect(screen.queryAllByRole("link", BACK)).toHaveLength(back);
    cleanup();
  }
});
