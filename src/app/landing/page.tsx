import { FileText, MessageCircle, TextQuote } from "lucide-react";
import type { StaticImageData } from "next/image";
import { ViewTransition } from "react";
import { ButtonLink } from "@/components/button";
import { Mark } from "@/components/mark";
import app from "./app.webp";

const STEPS = [
  { icon: FileText, text: "PDF hochladen" },
  { icon: MessageCircle, text: "Frage stellen" },
  { icon: TextQuote, text: "Vom Zitat zur Stelle springen" },
];

/**
 * Zeigt `/` ohne Anmeldung, siehe proxy.ts. Unter ihrer eigenen Adresse ist sie nicht zu erreichen. Jeder kann
 * sie lesen, deshalb lädt sie keine Daten.
 */
export default function LandingPage() {
  const image = app as StaticImageData;
  return (
    <div className="flex min-h-dvh flex-col p-safe">
      <header className="flex min-h-[3.75rem] items-center gap-3 rounded-panel bg-surface p-2 pl-4">
        <ViewTransition name="mark" share="mark" default="none">
          <Mark landing className="size-8" />
        </ViewTransition>
        <span className="mr-auto text-label font-medium">
          everlast-notebook
        </span>
        <ButtonLink href="/login">Anmelden</ButtonLink>
      </header>
      <main className="@container flex flex-1 flex-col gap-10 px-2 pt-10 tablet:gap-12 tablet:px-16 tablet:pt-16">
        <div className="grid grid-cols-1 gap-8 desktop:grid-cols-[minmax(0,1fr)_auto] desktop:items-end desktop:gap-24">
          <div className="grid gap-4">
            <h1 className="text-display text-balance tablet:text-[4rem] tablet:leading-[1.05]">
              Frag deine PDFs. <br />
              Jede Antwort zeigt ihre Quelle.
            </h1>
            <p className="text-label text-ink-muted">
              Zugänge legt der Betreiber an.
            </p>
          </div>
          <ol className="grid gap-4">
            {STEPS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-4">
                <Icon aria-hidden className="size-icon shrink-0 text-accent" />
                {text}
              </li>
            ))}
          </ol>
        </div>
        {/* Als gebaute Datei: /_next/image bleibt ohne Session zu, siehe proxy.ts. Am Handy zeigt der
            Ausschnitt rechts die markierte Stelle. */}
        <div className="relative max-h-[32.5rem] min-h-[14rem] flex-1 overflow-hidden rounded-t-panel border border-b-0 border-line tablet:max-h-[62.5cqw]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.src}
            width={image.width}
            height={image.height}
            alt="Ein Notebook: links die Dateien, in der Mitte eine Antwort mit Zitaten, rechts die markierte Stelle im PDF"
            className="absolute top-0 right-0 h-auto w-[52rem] max-w-none tablet:w-full"
          />
        </div>
      </main>
    </div>
  );
}
