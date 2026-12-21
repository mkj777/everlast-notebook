export type LoginResult = "ok" | "wrong_credentials" | "too_many_attempts";

export interface PasswordAuth {
  /** Unbekannte E-Mail und falsches Passwort ergeben beide „wrong_credentials“. */
  signIn(email: string, password: string): Promise<LoginResult>;
}

export interface LoginAttempts {
  /** Zählt einen Versuch und sagt, ob er noch erlaubt ist. */
  count(clientIp: string): Promise<boolean>;
}

/**
 * So lange dauert eine Ablehnung mindestens. Supabase Auth vergleicht das Passwort nur, wenn es die
 * E-Mail gibt, und antwortet sonst rund 50 ms schneller. Das würde verraten, ob ein Konto existiert.
 */
const MINIMUM_REJECTION_MS = 500;

/** Zählt vor der Prüfung des Passworts, damit auch gleichzeitige Versuche begrenzt sind. */
export async function login(
  input: { email: string; password: string; clientIp: string },
  { auth, attempts }: { auth: PasswordAuth; attempts: LoginAttempts },
): Promise<LoginResult> {
  if (!(await attempts.count(input.clientIp))) return "too_many_attempts";

  const earliest = new Promise((resolve) =>
    setTimeout(resolve, MINIMUM_REJECTION_MS),
  );
  const result = await auth.signIn(input.email, input.password);
  if (result !== "ok") await earliest;
  return result;
}
