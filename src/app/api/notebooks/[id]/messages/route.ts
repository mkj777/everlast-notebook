import { after } from "next/server";
import { z } from "zod";
import { notFound, readId } from "@/app/api/responses";
import { getConversationDeps } from "@/app/conversation";
import { requireUser } from "@/app/session";
import {
  answerQuestion,
  startQuestion,
} from "@/modules/conversation/application/ask-question";
import { clearConversation } from "@/modules/conversation/application/clear-conversation";

/** `SECONDS_PER_ANSWER` in der Fachschicht rechnet damit. */
export const maxDuration = 60;

type Context = RouteContext<"/api/notebooks/[id]/messages">;

export async function GET(_request: Request, context: Context) {
  await requireUser();
  const notebookId = await readId(context);
  if (!notebookId) return notFound();
  const { own } = await getConversationDeps();
  return Response.json(await own.list(notebookId));
}

const Input = z.union([
  z.strictObject({ question: z.string() }),
  z.strictObject({ retryOf: z.int().positive() }),
]);

const STATUS = {
  empty: 400,
  too_long: 400,
  not_found: 404,
  busy: 409,
  no_sources: 409,
  user_limit: 429,
  app_limit: 429,
};

/** Stellt eine Frage oder wiederholt eine gescheiterte. Die Antwort kommt mit derselben Anfrage zurück. */
export async function POST(request: Request, context: Context) {
  const user = await requireUser();
  const notebookId = await readId(context);
  if (!notebookId) return notFound();
  const input = Input.safeParse(await request.json().catch(() => null));
  if (!input.success)
    return Response.json({ error: "invalid" }, { status: 400 });

  const deps = await getConversationDeps();
  const started = await startQuestion(
    { userId: user.id, notebookId, ...input.data },
    deps,
  );
  if (typeof started === "string")
    return Response.json({ error: started }, { status: STATUS[started] });

  const answered = answerQuestion(started, deps);
  // Geht der Browser zu, läuft die Antwort trotzdem zu Ende und steht beim nächsten Öffnen im Verlauf.
  after(() => answered);
  return Response.json(await answered, { status: 201 });
}

/** Leert den Verlauf. War er schon leer, ist das kein Fehler. */
export async function DELETE(_request: Request, context: Context) {
  await requireUser();
  const notebookId = await readId(context);
  return notebookId &&
    (await clearConversation(notebookId, await getConversationDeps()))
    ? new Response(null, { status: 204 })
    : notFound();
}
