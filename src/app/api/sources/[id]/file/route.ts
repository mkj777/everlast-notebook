import { notFound, readId } from "@/app/api/responses";
import { requireUser } from "@/app/session";
import { getSourceDeps } from "@/app/sources";
import { openFile } from "@/modules/sources/application/open-file";

/** Der Bucket ist privat. Der Browser lädt das PDF über die URL direkt von Supabase Storage. */
export async function GET(
  _request: Request,
  context: RouteContext<"/api/sources/[id]/file">,
) {
  await requireUser();
  const id = await readId(context);
  const url = id && (await openFile(id, await getSourceDeps()));
  return url ? Response.json({ url }) : notFound();
}
