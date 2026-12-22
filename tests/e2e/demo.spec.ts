import { expect } from "@playwright/test";
import type { Step } from "../../scripts/demo/app";
import { fill } from "../../scripts/demo/fill";
import { readSample } from "../../scripts/demo/sample";
import { smoke } from "../../scripts/demo/smoke";
import { admin, createNotebook, test } from "./notebook";

// Die Befehle laufen gegen die Live-App, hier gegen das Beispielmodell. Ändert sich die Oberfläche, fällt es
// so vor dem Merge auf.

const recorded = () => {
  const names: string[] = [];
  const step: Step = (name, action) => {
    names.push(name);
    return action();
  };
  return { names, step };
};

/** Fragen, auf die `FakeAnswerModel` passend antwortet. */
const SAMPLE = {
  ...readSample(),
  questions: [
    { text: "Kann ich etwas zurückgeben?", pages: 1 },
    { text: "Und was steht dort zu den Kosten?", pages: 1 },
    { text: "Wie hoch ist der Mindestlohn?", pages: 0 },
  ],
};

async function stored(userId: string) {
  const { data } = await admin
    .from("notebooks")
    .select("id, title, sources(id, filename), messages(id, content)")
    .eq("user_id", userId)
    .order("id")
    .throwOnError();
  return data;
}

test("Beispieldaten: ein zweiter Lauf ändert nichts, Abgebrochenes geht weiter", async ({
  page,
  user,
}) => {
  await createNotebook(user.id, "Mein eigenes");
  const { step } = recorded();
  await fill(page, step, {
    ...SAMPLE,
    questions: SAMPLE.questions.slice(0, 1),
  });
  expect(await fill(page, step, SAMPLE)).toContain("ist fertig");
  const before = await stored(user.id);
  expect(before.map(({ title }) => title).sort()).toEqual([
    SAMPLE.title,
    "Mein eigenes",
  ]);
  const filled = before.find(({ title }) => title === SAMPLE.title)!;
  expect(filled.sources).toMatchObject([{ filename: "Gästemappe.pdf" }]);
  expect(filled.messages).toHaveLength(6);

  expect(await fill(page, step, SAMPLE)).toContain("Nichts wurde geändert");
  expect(await stored(user.id)).toEqual(before);
});

test("Beispieldaten: ein fremdes Notebook mit demselben Titel bleibt, wie es ist", async ({
  page,
  user,
}) => {
  const id = await createNotebook(user.id, SAMPLE.title);
  await admin
    .from("sources")
    .insert({
      user_id: user.id,
      notebook_id: id,
      filename: "Meins.pdf",
      size_bytes: 1,
    })
    .throwOnError();
  const before = await stored(user.id);
  await expect(fill(page, recorded().step, SAMPLE)).rejects.toThrow(
    "Nichts wurde geändert",
  );
  expect(await stored(user.id)).toEqual(before);
});

test("Rauchtest: scheitert er, räumt er trotzdem auf", async ({
  page,
  user,
}) => {
  await createNotebook(user.id, "Mein eigenes");
  const before = await stored(user.id);
  const { names, step } = recorded();
  // Das Beispielmodell zitiert Sätze, die nicht im PDF stehen.
  await expect(smoke(page, step)).rejects.toThrow("nicht markiert");
  expect(names.slice(-2)).toEqual(["Zitat öffnen", "Aufräumen"]);
  expect(await stored(user.id)).toEqual(before);
});
