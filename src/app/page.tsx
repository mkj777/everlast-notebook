import { listNotebooks } from "@/modules/notebooks/application/manage-notebooks";
import { SupabaseOwnNotebooks } from "@/modules/notebooks/infrastructure/supabase-notebooks";
import { SupabaseOwnCovers } from "@/modules/sources/infrastructure/supabase-covers";
import { NotebookList } from "./notebooks/notebook-list";
import { Profile } from "./profile";
import { getSessionClient, requireUser } from "./session";

export default function HomePage() {
  return <NotebookList overview={loadOverview()} profile={<Profile />} />;
}

async function loadOverview() {
  await requireUser();
  const session = await getSessionClient();
  const notebooks = await listNotebooks({
    own: new SupabaseOwnNotebooks(session),
    covers: new SupabaseOwnCovers(session),
  });
  return { notebooks, now: new Date() };
}
