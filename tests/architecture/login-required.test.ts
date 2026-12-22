import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

/**
 * Findet jede Route und jede Server Action selbst und ruft sie ohne Session auf. Eine neue ohne
 * `requireUser()` macht den Test rot. Der Proxy davor reicht nicht: Server Actions lassen sich auch über die
 * öffentliche Login-Seite aufrufen.
 */
const PUBLIC: Record<string, string> = {
  "login/actions.ts loginAction": "der Login selbst",
  "logout/route.ts POST": "beendet nur die Session aus dem eigenen Cookie",
  "api/keep-alive/route.ts POST": "nur für den Zeitplan, ohne Nutzerdaten",
};

const { NotSignedIn } = vi.hoisted(() => ({
  NotSignedIn: class extends Error {},
}));

// Alles andere aus session.ts fehlt hier. Wer vorher mit der Session auf Daten zugreift, fällt also auch auf.
vi.mock("@/app/session", () => ({
  requireUser: async () => {
    throw new NotSignedIn();
  },
}));

const APP = join(import.meta.dirname, "../../src/app");
const METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];
const USE_SERVER = /^["']use server["']/;

const files = globSync("**/*.{ts,tsx}", { cwd: APP }).map((file) =>
  file.replaceAll("\\", "/"),
);
const source = (file: string) => readFileSync(join(APP, file), "utf8");
const routes = files.filter((file) => /(^|\/)route\.tsx?$/.test(file));
const actions = files.filter((file) => USE_SERVER.test(source(file)));

type Handler = (...args: unknown[]) => unknown;

async function handlers(file: string) {
  const exported: Record<string, unknown> = await import(join(APP, file));
  return Object.entries(exported)
    .filter(([name]) => !routes.includes(file) || METHODS.includes(name))
    .map(([name, handler]) => ({
      name: `${file} ${name}`,
      handler: handler as Handler,
    }));
}

const all = (await Promise.all([...routes, ...actions].map(handlers))).flat();
const id = "00000000-0000-4000-8000-000000000000";

describe("ohne Session", () => {
  it.each(all.filter(({ name }) => !(name in PUBLIC)))(
    "$name verlangt zuerst einen Login",
    async ({ name, handler }) => {
      const args = name.includes("route.ts")
        ? [
            new Request("http://localhost", { method: "POST", body: "{}" }),
            { params: Promise.resolve({ id }) },
          ]
        : [id, "Titel"];
      await expect((async () => handler(...args))()).rejects.toThrow(
        NotSignedIn,
      );
    },
  );

  it("die Ausnahmen gibt es noch", () => {
    const names = all.map(({ name }) => name);
    expect(names).toEqual(expect.arrayContaining(Object.keys(PUBLIC)));
  });

  // Actions mitten in einer Komponente fände der Test oben nicht.
  it("Server Actions stehen in eigenen Dateien", () => {
    const inline = files.filter((file) => {
      const code = source(file);
      return /["']use server["']/.test(code) && !USE_SERVER.test(code);
    });
    expect(inline).toEqual([]);
  });
});
