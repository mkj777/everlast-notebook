import { Suspense } from "react";
import { ProfileButton } from "./profile-button";
import { requireUser } from "./session";

/**
 * Oben rechts auf jeder Seite nach dem Login. Der Button wartet auf nichts und steht deshalb
 * vom ersten Bild an da, nur die E-Mail-Adresse kommt nach.
 */
export function Profile() {
  return (
    <ProfileButton
      email={
        <Suspense fallback={<span className="invisible">E-Mail</span>}>
          <Email />
        </Suspense>
      }
    />
  );
}

async function Email() {
  return (await requireUser()).email;
}
