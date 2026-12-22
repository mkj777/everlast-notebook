import { requireUser } from "./session";

export async function Account() {
  const user = await requireUser();
  return (
    <form
      action="/logout"
      method="post"
      className="mb-8 flex flex-wrap items-center justify-end gap-4 rounded-panel bg-surface p-2 pl-4"
    >
      <span>{user.email}</span>
      <button className="min-h-target border border-line-strong px-3">
        Abmelden
      </button>
    </form>
  );
}
