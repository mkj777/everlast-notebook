import type { Metadata } from "next";
import type { StaticImageData } from "next/image";
import { Intro } from "@/components/intro";
import mark from "@/components/mark.svg";
import { Toaster } from "@/components/toast";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Der Auftakt setzt ein Attribut am <html>, bevor React übernimmt.
    <html lang="de" className={hankenGrotesk.variable} suppressHydrationWarning>
      <body>
        <Intro />
        {/* Eigener Stapelkontext: Popups von Base UI liegen damit immer über der Seite. */}
        <div className="isolate min-h-dvh">{children}</div>
        <Toaster />
      </body>
    </html>
  );
}
