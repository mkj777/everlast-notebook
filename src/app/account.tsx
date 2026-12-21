import { requireUser } from "./session";

export async function Account() {
  const user = await requireUser();
  return (
    <form
      action="/logout"
      method="post"
      className="flex flex-wrap items-center justify-end gap-4"
    >
      <span>{user.email}</span>
      <button className="border px-3 py-2">Abmelden</button>
    </form>
  );
}
