import { cleanFilename } from "../domain/filename";
import { PDF_LIMITS } from "../domain/limits";
import type {
  OwnSources,
  SourceFiles,
  StoredSource,
  UploadRefusal,
} from "./ports";

/** Legt die Quelle an und erlaubt genau einen Upload an ihren Platz. Den Pfad vergibt der Server. */
export async function requestUpload(
  upload: { notebookId: string; filename: string; sizeBytes: number },
  { own, files }: { own: OwnSources; files: SourceFiles },
): Promise<
  { source: StoredSource; uploadUrl: string } | { refused: UploadRefusal }
> {
  if (upload.sizeBytes > PDF_LIMITS.maxBytes) return { refused: "too_large" };
  const source = await own.add({
    ...upload,
    filename: cleanFilename(upload.filename),
  });
  if (typeof source === "string") return { refused: source };
  return { source, uploadUrl: await files.createUploadUrl(source.path) };
}
