import { notFound, readId } from "@/app/api/responses";
import { requireUser } from "@/app/session";
import { getSourceDeps } from "@/app/sources";
import { saveCover, startCover } from "@/modules/sources/application/covers";
import { COVER } from "@/modules/sources/domain/cover";

type Context = RouteContext<"/api/sources/[id]/cover">;

export async function GET(_request: Request, context: Context) {
  await requireUser();
  const id = await readId(context);
  const image = id && (await (await getSourceDeps()).covers.read(id));
  return image
    ? new Response(image, { headers: { "Content-Type": COVER.type } })
    : notFound();
}

/** Vor dem Zeichnen: 201, wenn der Browser es tun soll, 200, wenn es das Bild schon gibt. */
export async function POST(_request: Request, context: Context) {
  await requireUser();
  const id = await readId(context);
  const cover = id && (await startCover(id, await getSourceDeps()));
  return cover
    ? new Response(null, { status: cover === "started" ? 201 : 200 })
    : notFound();
}

/** Nimmt das fertige Bild an. */
export async function PUT(request: Request, context: Context) {
  await requireUser();
  const id = await readId(context);
  if (Number(request.headers.get("content-length")) > COVER.maxBytes)
    return Response.json({ error: "too_large" }, { status: 413 });
  const image = new Uint8Array(await request.arrayBuffer());
  return id && (await saveCover(id, image, await getSourceDeps()))
    ? new Response(null, { status: 204 })
    : notFound();
}
