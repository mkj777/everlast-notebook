"use client";

import { useActionState } from "react";
import { loginAction } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);

  return (
    <form
      action={action}
      className="mt-8 grid gap-4 rounded-panel bg-surface p-8"
    >
      <label className="grid gap-1">
        E-Mail
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          defaultValue={state?.email}
          className="min-h-target border border-line-strong px-3"
        />
      </label>
      <label className="grid gap-1">
        Passwort
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="min-h-target border border-line-strong px-3"
        />
      </label>
      <p role="alert" className="text-danger">
        {state?.message}
      </p>
      <button
        disabled={pending}
        className="min-h-target border border-line-strong px-3"
      >
        Anmelden
      </button>
    </form>
  );
}
