import { Suspense } from "react";
import { ProfileButton } from "./profile-button";
import { requireUser } from "./session";

/**
 * Steht nach dem Login auf jeder Seite ganz rechts in der Kopfzeile. Der Button wartet auf nichts, nur die
 * E-Mail-Adresse kommt nach.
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
