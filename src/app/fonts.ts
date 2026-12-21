import localFont from "next/font/local";

/**
 * Archivo liegt im Repo (OFL, Lizenztext daneben). So braucht der Build kein Netz, und kein
 * Browser lädt etwas von einem fremden Server. Die Datei enthält auch die Breitenachse.
 */
export const archivo = localFont({
  src: "./fonts/archivo-latin-standard-normal.woff2",
  weight: "100 900",
  variable: "--font-archivo",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});
