"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/button";
import { RotateCw } from "@/components/icons";
import { MessagePage } from "./message-page";
import { ProfileButton } from "./profile-button";

/** Eine Seite ließ sich nicht laden, zum Beispiel weil die Datenbank nicht antwortet. */
export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const path = usePathname();
  useEffect(() => {
    console.error("Seite nicht geladen", error);
  }, [error]);
  return (
    <MessagePage
      home={path === "/"}
      // Die E-Mail-Adresse kennt nur der Server, und der hat gerade nicht geantwortet. Abmelden geht trotzdem.
      profile={path !== "/login" && <ProfileButton email="Angemeldet" />}
      title="Das hat nicht geklappt"
      action={
        <Button variant="outline" icon={<RotateCw />} onClick={() => retry()}>
          Erneut versuchen
        </Button>
      }
    >
      Die Seite ließ sich nicht laden. Deine Notebooks sind noch da.
    </MessagePage>
  );
}
