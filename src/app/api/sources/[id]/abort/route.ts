import { notFound, readId } from "@/app/api/responses";
import { requireUser } from "@/app/session";
import { getSourceDeps } from "@/app/sources";
import { abortUpload } from "@/modules/sources/application/abort-upload";

export async function POST(
  _request: Request,
  context: RouteContext<"/api/sources/[id]/abort">,
) {
  await requireUser();
  const id = await readId(context);
  if (!id) return notFound();
  await abortUpload(id, await getSourceDeps());
  return new Response(null, { status: 204 });
}
