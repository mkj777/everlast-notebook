import { z } from "zod";
import { notFound, readId } from "@/app/api/responses";
import { requireUser } from "@/app/session";
import { getSourceDeps } from "@/app/sources";
import {
  listSources,
  toSource,
} from "@/modules/sources/application/list-sources";
import { requestUpload } from "@/modules/sources/application/request-upload";

type Context = RouteContext<"/api/notebooks/[id]/sources">;

export async function GET(_request: Request, context: Context) {
  await requireUser();
  const notebookId = await readId(context);
  if (!notebookId) return notFound();
  return Response.json(await listSources(notebookId, await getSourceDeps()));
}

const Upload = z.object({
  filename: z.string().max(1000),
  sizeBytes: z.int().positive(),
});

const STATUS = {
  notebook_not_found: 404,
  too_large: 413,
  too_many_uploads: 429,
  notebook_full: 409,
  user_storage_full: 409,
  app_storage_full: 409,
};

/** Kündigt eine Datei an. Die Antwort enthält die URL, an die der Browser sie direkt schickt. */
export async function POST(request: Request, context: Context) {
  await requireUser();
  const notebookId = await readId(context);
  if (!notebookId) return notFound();
  const upload = Upload.safeParse(await request.json().catch(() => null));
  if (!upload.success)
    return Response.json({ error: "invalid" }, { status: 400 });

  const result = await requestUpload(
    { notebookId, ...upload.data },
    await getSourceDeps(),
  );
  if ("refused" in result)
    return Response.json(
      { error: result.refused },
      { status: STATUS[result.refused] },
    );
  return Response.json(
    { source: toSource(result.source), uploadUrl: result.uploadUrl },
    { status: 201 },
  );
}
