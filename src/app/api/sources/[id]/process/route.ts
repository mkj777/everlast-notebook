import { after } from "next/server";
import { notFound, readId } from "@/app/api/responses";
import { requireUser } from "@/app/session";
import { getSourceDeps } from "@/app/sources";
import {
  processSource,
  startProcessing,
} from "@/modules/sources/application/process-source";

/** Das Höchste auf Vercel Hobby. `currentState` in der Fachschicht rechnet damit. */
export const maxDuration = 300;

/**
 * Der Upload ist fertig, oder der Nutzer versucht es nach einem Fehler erneut. Die Arbeit läuft nach der
 * Antwort weiter, auch wenn der Browser zugeht. Wie es ausging, steht im Status der Quelle.
 */
export async function POST(
  _request: Request,
  context: RouteContext<"/api/sources/[id]/process">,
) {
  await requireUser();
  const id = await readId(context);
  const deps = await getSourceDeps();
  const source = id && (await startProcessing(id, deps));
  if (!source) return notFound();
  after(() => processSource(source, deps));
  return new Response(null, { status: 202 });
}
