/** Header, mit dem der Proxy den Nonce an die Seite weitergibt. */
export const NONCE_HEADER = "x-nonce";

/**
 * Was der Browser auf unseren Seiten laden und ausführen darf. Gelangt trotz allem fremdes Skript in eine
 * Seite, läuft es ohne den Nonce nicht, und Daten gehen nur an die App und an Supabase.
 *
 * Next.js liest den Nonce aus diesem Header und setzt ihn an seine eigenen Skripte.
 */
export function contentSecurityPolicy(nonce: string): string {
  const supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  // React baut im Dev-Server Fehlermeldungen mit `eval` zusammen.
  const dev = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'${dev}`,
    // React, Base UI und pdf.js setzen Styles direkt an Elementen.
    "style-src 'self' 'unsafe-inline'",
    // PDFs gehen direkt zu Supabase Storage und kommen von dort.
    `connect-src 'self' ${supabase}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
