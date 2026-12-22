import type { Metadata } from "next";
import { Toaster } from "@/components/toast";
import { hankenGrotesk } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "everlast-notebook",
  description:
    "PDFs hochladen, Fragen stellen und Antworten mit Zitaten bekommen, die direkt an die Stelle in der Quelle springen.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="de" className={hankenGrotesk.variable}>
      <body>
        {/* Eigener Stapelkontext: Popups von Base UI liegen damit immer über der Seite. */}
        <div className="isolate min-h-dvh">{children}</div>
        <Toaster />
      </body>
    </html>
  );
}
