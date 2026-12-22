import { PDF_LIMITS } from "../domain/limits";
import { hasPdfSignature } from "../domain/pdf-signature";
import type { SourceError } from "../domain/source";
import type { PdfReader } from "./ports";

/** Prüft die Datei selbst. Was der Browser über sie gesagt hat, zählt hier nicht. */
export async function checkPdf(
  pdf: Blob,
  reader: PdfReader,
  limits = PDF_LIMITS,
): Promise<{ pageCount: number; pages: string[] } | { error: SourceError }> {
  if (pdf.size > limits.maxBytes) return { error: "too_large" };
  if (!(await hasPdfSignature(pdf))) return { error: "not_pdf" };

  const content = await reader.read(pdf, limits);
  if ("error" in content) return content;
  if (content.pageCount > limits.maxPages) return { error: "too_many_pages" };
  if (!content.hasText) return { error: "no_text" };
  return { pageCount: content.pageCount, pages: content.pages };
}
