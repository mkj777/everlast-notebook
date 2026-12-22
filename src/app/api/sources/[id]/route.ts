import { notFound, readId } from "@/app/api/responses";
import { requireUser } from "@/app/session";
import { getSourceDeps } from "@/app/sources";
import { removeSource } from "@/modules/sources/application/remove-sources";

export async function DELETE(
  _request: Request,
  context: RouteContext<"/api/sources/[id]">,
) {
  await requireUser();
  const id = await readId(context);
  return id && (await removeSource(id, await getSourceDeps()))
    ? new Response(null, { status: 204 })
    : notFound();
}
