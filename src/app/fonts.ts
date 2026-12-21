import localFont from "next/font/local";

// Beide Schriften liegen im Repo (OFL, Lizenztexte daneben). So braucht der Build kein Netz,
// und kein Browser lädt etwas von einem fremden Server.

/** Stimme der App: Oberfläche, Fragen und Antworten. */
export const atkinson = localFont({
  src: "./fonts/atkinson-hyperlegible-next-latin-wght-normal.woff2",
  weight: "200 800",
  variable: "--font-atkinson",
});

/** Stimme der Quelle: nur wörtliche Auszüge aus PDFs. */
export const literata = localFont({
  src: "./fonts/literata-latin-wght-normal.woff2",
  weight: "200 900",
  variable: "--font-literata",
  adjustFontFallback: "Times New Roman",
  // Auf den meisten Seiten steht kein Auszug, also nicht vorab laden.
  preload: false,
});
