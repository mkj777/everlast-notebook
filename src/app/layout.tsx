import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { StaticImageData } from "next/image";
import { Intro } from "@/components/intro";
import mark from "@/components/mark.svg";
import { Toaster } from "@/components/toast";
import { NONCE_HEADER } from "./content-security-policy";
import { hankenGrotesk } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "everlast-notebook",
  description:
    "PDFs hochladen, Fragen stellen und Antworten mit Zitaten bekommen, die direkt an die Stelle in der Quelle springen.",
  // Als gebaute Datei statt app/icon.svg: Die lädt auch ohne Session, siehe proxy.ts.
  icons: {
    icon: { url: (mark as StaticImageData).src, type: "image/svg+xml" },
  },
};

export const viewport: Viewport = {
  // Die Seite reicht bis an den Rand des Displays. Den Abstand zu Kerbe und Home-Leiste hält `p-safe`.
  viewportFit: "cover",
  // Chrome und Firefox auf Android: Die Tastatur verkleinert auch `dvh`. Für iOS siehe use-above-keyboard.ts.
  interactiveWidget: "resizes-content",
  // Sonst zoomt Chrome heraus, wenn ein offenes Menü beim Drehen kurz übersteht.
  minimumScale: 1,
};

/**
 * Der Nonce gilt für eine Anfrage, also entsteht auch das HTML erst mit ihr. Sonst stünden im vorab
 * gerenderten Teil Skripte ohne Nonce, und die CSP hielte sie auf. `false` erlaubt genau das.
 */
export const instant = false;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Der Auftakt setzt ein Attribut am <html>, bevor React übernimmt.
    <html lang="de" className={hankenGrotesk.variable} suppressHydrationWarning>
      <body>
        <IntroWithNonce />
        {/* Eigener Stapelkontext: Popups von Base UI liegen damit immer über der Seite. */}
        <div className="isolate min-h-dvh">{children}</div>
        <Toaster />
      </body>
    </html>
  );
}

async function IntroWithNonce() {
  return <Intro nonce={(await headers()).get(NONCE_HEADER) ?? undefined} />;
}
