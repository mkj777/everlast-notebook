import { Suspense } from "react";
import { ProfileButton } from "./profile-button";
import { requireUser } from "./session";

/**
 * Gehört auf jede Seite nach dem Login. Der Button wartet auf nichts, nur die E-Mail-Adresse
 * kommt nach.
 */
export function Profile({ align }: { align: "start" | "end" }) {
  return (
    <ProfileButton
      align={align}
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
