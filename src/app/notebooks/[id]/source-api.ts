import type { UploadRefusal } from "@/modules/sources/application/ports";
import type { Source } from "@/modules/sources/domain/source";

/** Die Aufrufe aus dem Browser. Ist der Server nicht zu erreichen, werfen sie. */

export async function call(path: string, init?: RequestInit) {
  const response = await fetch(path, init);
  // Die Session ist abgelaufen. Beim Neuladen führt proxy.ts zum Login.
  if (response.status === 401) location.reload();
  return response;
}

export async function fetchSources(
  notebookId: string,
): Promise<Source[] | null> {
  const response = await call(`/api/notebooks/${notebookId}/sources`);
  return response.ok ? response.json() : null;
}

export async function announce(
  notebookId: string,
  file: File,
): Promise<
  { source: Source; uploadUrl: string } | { refused: UploadRefusal | null }
> {
  const response = await call(`/api/notebooks/${notebookId}/sources`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ filename: file.name, sizeBytes: file.size }),
  });
  if (response.ok) return response.json();
  if (response.status === 404) return { refused: "notebook_not_found" };
  const body = await response.json().catch(() => null);
  return {
    refused: REFUSALS.find((refusal) => refusal === body?.error) ?? null,
  };
}

const REFUSALS: UploadRefusal[] = [
  "too_large",
  "too_many_uploads",
  "notebook_full",
  "user_storage_full",
  "app_storage_full",
];

/** Direkt an Supabase Storage. Eine Funktion auf Vercel nimmt höchstens 4,5 MB an. */
export async function sendFile(url: string, file: File, signal: AbortSignal) {
  const response = await fetch(url, {
    method: "PUT",
    headers: { "content-type": "application/pdf" },
    body: file,
    signal,
  });
  if (!response.ok) throw new Error(`Storage antwortet ${response.status}`);
}

/** Die zuletzt geöffneten Dateien. Wer zwischen Zitaten hin und her springt, lädt sie nicht jedes Mal neu. */
const opened = new Map<string, Blob>();
const KEEP_OPENED = 3;

/** Lädt eine Datei zum Ansehen. `null`, wenn es sie nicht mehr gibt. */
export async function fetchFile(sourceId: string): Promise<Blob | null> {
  const file = opened.get(sourceId) ?? (await downloadFile(sourceId));
  if (!file) return null;
  opened.delete(sourceId);
  opened.set(sourceId, file);
  for (const oldest of opened.keys())
    if (opened.size > KEEP_OPENED) opened.delete(oldest);
  return file;
}

/** Dasselbe, ohne die Datei zu behalten. */
export async function downloadFile(sourceId: string): Promise<Blob | null> {
  for (let attempt = 1; ; attempt++) {
    const response = await call(`/api/sources/${sourceId}/file`);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Server antwortet ${response.status}`);
    const download = await fetch((await response.json()).url);
    if (download.ok) return download.blob();
    // Der Link gilt nur kurz. War der Rechner dazwischen im Ruhezustand, hilft ein neuer.
    if (attempt === 2) throw new Error(`Storage antwortet ${download.status}`);
  }
}

/** Nach dem Upload und für jeden weiteren Versuch. Kommt auch an, wenn die Seite gerade zugeht. */
export async function startProcessing(sourceId: string) {
  const response = await call(`/api/sources/${sourceId}/process`, {
    method: "POST",
    keepalive: true,
  });
  if (!response.ok) throw new Error(`Server antwortet ${response.status}`);
}

/** Holt eine fehlende Zusammenfassung nach. Ob es klappt, zeigt danach die Liste der Quellen. */
export async function requestSummary(sourceId: string) {
  await call(`/api/sources/${sourceId}/summary`, { method: "POST" });
}

/** Geht auch noch, während die Seite schließt. */
export const reportAborted = (sourceId: string) =>
  navigator.sendBeacon(`/api/sources/${sourceId}/abort`);

/** Was schon weg ist, gilt als gelöscht. */
export async function deleteSource(sourceId: string): Promise<boolean> {
  const response = await call(`/api/sources/${sourceId}`, { method: "DELETE" });
  return response.ok || response.status === 404;
}
