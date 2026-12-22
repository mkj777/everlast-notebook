import { ButtonLink } from "@/components/button";
import { MessagePage } from "./message-page";
import { Profile } from "./profile";

export default function NotFound() {
  return (
    <MessagePage
      profile={<Profile />}
      title="Diese Seite gibt es nicht"
      action={<ButtonLink href="/">Alle Notebooks</ButtonLink>}
    >
      Vielleicht ist der Link unvollständig.
    </MessagePage>
  );
}
