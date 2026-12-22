import { LogoutButton } from "./logout-button";
import { requireUser } from "./session";

export async function Account() {
  const user = await requireUser();
  return (
    <>
      <span className="min-w-0 truncate text-label text-ink-muted">
        {user.email}
      </span>
      <LogoutButton />
    </>
  );
}
