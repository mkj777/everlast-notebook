import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MAX_QUESTION_LENGTH } from "@/modules/conversation/domain/question";
import {
  SupabaseOwnConversation,
  SupabaseQuestionRecords,
} from "@/modules/conversation/infrastructure/supabase-conversation";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY ?? "", options);

// Andere Tests zählen gleichzeitig mit. Hier stört das nur, wo die Grenze für alle klein ist.
const records = (perUser = 100, forEveryone = 100_000) =>
  new SupabaseQuestionRecords(admin, { perUser, forEveryone });

async function createUser() {
  const account = { email: `${randomUUID()}@example.com`, password: "geheim!" };
  const created = await admin.auth.admin.createUser({
    ...account,
    email_confirm: true,
  });
  const client = createClient(
    url,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    options,
  );
  await client.auth.signInWithPassword(account);
  const { data } = await client
    .from("notebooks")
    .insert({ title: "Fragen" })
    .select()
    .single()
    .throwOnError();
  return {
    userId: created.data.user!.id,
    client,
    notebookId: data.id as string,
  };
}

type User = Awaited<ReturnType<typeof createUser>>;
let me: User;
let other: User;

beforeEach(async () => {
  [me, other] = await Promise.all([createUser(), createUser()]);
});
afterEach(async () => {
  for (const { userId } of [me, other])
    await admin.auth.admin.deleteUser(userId);
});

const ask = (user = me, limits = records(), notebookId = user.notebookId) =>
  limits.start({ userId: user.userId, notebookId, question: "Warum?" });

const conversation = (user = me) =>
  new SupabaseOwnConversation(user.client).list(me.notebookId);

const clear = (user = me) =>
  new SupabaseOwnConversation(user.client).clear(me.notebookId);

async function started(...args: Parameters<typeof ask>) {
  const result = await ask(...args);
  if (typeof result === "string") throw new Error(result);
  return result;
}

describe("Fragen annehmen", () => {
  it("doppelt abgeschickt zählt einmal", async () => {
    const results = await Promise.all([ask(), ask(), ask()]);
    expect(results.filter((result) => result === "busy")).toHaveLength(2);
    expect(await conversation()).toHaveLength(1);
  });

  it("fremde und erfundene Notebooks ergeben denselben Fehler", async () => {
    expect(await ask(me, records(), other.notebookId)).toBe("not_found");
    expect(await ask(me, records(), randomUUID())).toBe("not_found");
    const { data } = await admin
      .from("messages")
      .select()
      .in("notebook_id", [me.notebookId, other.notebookId])
      .throwOnError();
    expect(data).toEqual([]);
  });

  it("begrenzt pro Nutzer, auch wenn er den Verlauf leert", async () => {
    const limits = records(2);
    for (let i = 0; i < 2; i++) {
      await started(me, limits);
      await clear();
    }
    expect(await ask(me, limits)).toBe("user_limit");
    expect(await conversation()).toEqual([]);
    expect(await ask(other, limits)).toMatchObject({ question: "Warum?" });
  });

  it("begrenzt alle Nutzer zusammen", async () => {
    await started(other);
    expect(await ask(me, records(100, 1))).toBe("app_limit");
    expect(await conversation()).toEqual([]);
  });

  it("die Datenbank begrenzt die Länge genauso wie die App", async () => {
    const insert = (length: number) =>
      me.client.from("messages").insert({
        notebook_id: me.notebookId,
        role: "user",
        content: "ä".repeat(length),
      });
    expect((await insert(MAX_QUESTION_LENGTH)).error).toBeNull();
    expect((await insert(MAX_QUESTION_LENGTH + 1)).error?.code).toBe("23514");
  });
});

describe("Antworten speichern", () => {
  const answer = {
    kind: "answer" as const,
    text: "Darum.",
    citations: [
      {
        sourceId: randomUUID(),
        page: 3,
        quotedText: "Weil es so ist.",
        excerpt: "Weil es so ist.",
        positions: [6],
      },
    ],
  };

  it("nur der Besitzer liest Frage und Antwort", async () => {
    const question = await started();
    await records().finish(question, answer);
    expect(await conversation()).toMatchObject([
      { id: question.id, question: "Warum?", answer },
    ]);
    expect(await conversation(other)).toEqual([]);
  });

  it("zeigt auch mehr Nachrichten, als Supabase in einer Abfrage liefert", async () => {
    await admin
      .from("messages")
      .insert(
        Array.from({ length: 1001 }, (_, index) => ({
          user_id: me.userId,
          notebook_id: me.notebookId,
          role: "user",
          content: `Frage ${index}`,
        })),
      )
      .throwOnError();
    const shown = await conversation();
    expect(shown).toHaveLength(1001);
    expect(shown.at(-1)?.question).toBe("Frage 1000");
    await clear();
    expect(await conversation()).toEqual([]);
  });

  it("nach einem Fehler lässt sich dieselbe Frage wiederholen, nach einer Antwort nicht", async () => {
    const question = await started();
    const retry = () =>
      records().start({
        userId: me.userId,
        notebookId: me.notebookId,
        retryOf: question.id,
      });
    expect(await retry()).toBe("busy");
    await records().finish(question, { kind: "error", error: "timeout" });
    expect(await retry()).toMatchObject({
      id: question.id,
      question: "Warum?",
    });

    await records().finish(question, answer);
    // Der erste Lauf meldet sich zu spät.
    await records().finish(question, { kind: "error", error: "failed" });
    expect(await conversation()).toMatchObject([{ answer }]);
    expect(await retry()).toBe("not_found");
  });

  it("eine fremde Frage lässt sich nicht wiederholen", async () => {
    const theirs = await started(other);
    await records().finish(theirs, { kind: "error", error: "failed" });
    const result = await records().start({
      userId: me.userId,
      notebookId: me.notebookId,
      retryOf: theirs.id,
    });
    expect(result).toBe("not_found");
    const { data } = await admin
      .from("messages")
      .select("kind")
      .eq("answer_to", theirs.id)
      .throwOnError();
    expect(data).toEqual([{ kind: "error" }]);
  });

  it("wer den Verlauf während der Antwort leert, sieht sie nicht wieder und kann gleich neu fragen", async () => {
    const question = await started();
    await clear();
    const next = await started();
    await records().finish(question, answer);
    expect(await conversation()).toMatchObject([{ id: next.id, answer: null }]);
  });

  it("einen fremden Verlauf leert niemand", async () => {
    await records().finish(await started(), answer);
    await clear(other);
    expect(await conversation()).toMatchObject([{ answer }]);
  });

  it("ist das Notebook inzwischen gelöscht, geht die Antwort still verloren", async () => {
    const question = await started();
    await admin
      .from("notebooks")
      .delete()
      .eq("id", me.notebookId)
      .throwOnError();
    await records().finish(question, answer);
  });
});

it("Nutzer sehen den Zähler nicht und rufen die Funktion nicht selbst auf", async () => {
  const table = me.client.from("question_attempts");
  expect((await table.select()).error?.code).toBe("42501");
  expect((await table.delete().eq("user_id", me.userId)).error?.code).toBe(
    "42501",
  );
  const { error } = await me.client.rpc("start_answer", {
    asking_user: me.userId,
    in_notebook: me.notebookId,
    question: "Warum?",
    retry_of: null,
    seconds_per_answer: 60,
    per_user: 1000,
    for_everyone: 1000,
  });
  expect(error?.code).toBe("42501");
});
