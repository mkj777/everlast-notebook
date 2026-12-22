import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Anmelden" };

export default function LoginPage() {
  return (
    <main className="mx-auto max-w-dialog px-4 py-16">
      <h1 className="text-display">Anmelden</h1>
      <LoginForm />
    </main>
  );
}
