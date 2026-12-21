import { Suspense } from "react";
import { Account } from "./account";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <Suspense>
        <Account />
      </Suspense>
      <h1 className="text-3xl font-semibold">everlast-notebook</h1>
      <p className="mt-4">
        PDFs in Notebooks hochladen, Fragen stellen und Antworten mit Zitaten
        bekommen.
      </p>
    </main>
  );
}
