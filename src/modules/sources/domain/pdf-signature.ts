const SIGNATURE = "%PDF-";

/**
 * Beginnt die Datei wie ein PDF? Der Browser fragt das vor dem Upload, damit niemand auf eine Absage
 * wartet. Verbindlich ist nur die Antwort auf dem Server.
 */
export async function hasPdfSignature(file: Blob): Promise<boolean> {
  return (await file.slice(0, SIGNATURE.length).text()) === SIGNATURE;
}
