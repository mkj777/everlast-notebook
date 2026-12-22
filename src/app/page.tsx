import { Suspense, ViewTransition } from "react";
import { Mark } from "@/components/mark";
import { Account } from "./account";

export default function HomePage() {
  return (
    <div className="p-2">
      <header className="flex min-h-[3.75rem] items-center justify-end gap-4 rounded-panel bg-surface p-2 pl-4">
        <ViewTransition name="mark" share="mark" default="none">
          <Mark landing className="mr-auto size-8" />
        </ViewTransition>
        <Suspense>
          <Account />
        </Suspense>
      </header>
      <main className="mx-auto max-w-reading px-4 py-16">
        <h1 className="text-display">everlast-notebook</h1>
        <p className="mt-4">
          PDFs in Notebooks hochladen, Fragen stellen und Antworten mit Zitaten
          bekommen.
        </p>
      </main>
    </div>
  );
}
