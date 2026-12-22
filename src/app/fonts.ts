import localFont from "next/font/local";

/**
 * Hanken Grotesk liegt im Repo (OFL, Lizenztext daneben). So braucht der Build kein Netz, und
 * kein Browser lädt etwas von einem fremden Server.
 */
export const hankenGrotesk = localFont({
  src: "./fonts/hanken-grotesk-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-hanken-grotesk",
});
