import { MessagePage } from "@/app/message-page";
import { Profile } from "@/app/profile";
import { ButtonLink } from "@/components/button";

/** Auch für fremde Notebooks. Dass es sie gibt, geht niemanden etwas an. */
export default function NotebookNotFound() {
  return (
    <MessagePage
      profile={<Profile />}
      title="Dieses Notebook gibt es nicht"
      action={<ButtonLink href="/">Alle Notebooks</ButtonLink>}
    >
      Vielleicht wurde es gelöscht, oder der Link ist unvollständig.
    </MessagePage>
  );
}
