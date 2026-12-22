import { Profile } from "../profile";

export default function NotebooksLayout({
  children,
}: LayoutProps<"/notebooks">) {
  return (
    <>
      <header>
        <Profile />
      </header>
      {children}
    </>
  );
}
