"use client";

import { useActionState } from "react";
import { loginAction } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);

  return (
    <form action={action} className="mt-8 grid gap-4">
      <label className="grid gap-1">
        E-Mail
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={state?.email}
          className="border px-3 py-2"
        />
      </label>
      <label className="grid gap-1">
        Passwort
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="border px-3 py-2"
        />
      </label>
      <p role="alert">{state?.message}</p>
      <button disabled={pending} className="border px-3 py-2">
        Anmelden
      </button>
    </form>
  );
}
