import { z } from "zod";

const uuid = z.uuid();

/** Die ID aus der URL. Was keine UUID ist, gibt es nicht. Die Datenbank würde einen Fehler werfen. */
export async function readId({ params }: { params: Promise<{ id: string }> }) {
  return uuid.safeParse((await params).id).data ?? null;
}

/** Derselbe Fehler für fremde und erfundene IDs. */
export const notFound = () =>
  Response.json({ error: "not_found" }, { status: 404 });
