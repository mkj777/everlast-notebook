import { after } from "next/server";
import { notFound, readId } from "@/app/api/responses";
import { requireUser } from "@/app/session";
import { getSourceDeps } from "@/app/sources";
import {
  catchUpSummary,
  startSummary,
} from "@/modules/sources/application/summarize-source";

/** `RUNNING_MS` in der Fachschicht rechnet damit. */
export const maxDuration = 60;

/**
 * Holt die Zusammenfassung einer bereiten Datei nach. Der Browser fragt danach, wenn eine fehlt. Läuft schon
 * eine oder gibt es sie, passiert nichts (404). Wie es ausging, steht in der Liste der Quellen.
 */
export async function POST(
  _request: Request,
  context: RouteContext<"/api/sources/[id]/summary">,
) {
  await requireUser();
  const id = await readId(context);
  const deps = await getSourceDeps();
  const source = id && (await startSummary(id, deps));
  if (!source) return notFound();
  after(() => catchUpSummary(source, deps));
  return new Response(null, { status: 202 });
}
