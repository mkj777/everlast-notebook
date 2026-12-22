import { expect, it, vi } from "vitest";
import { login } from "./login";

const input = {
  email: "a@example.com",
  password: "geheim",
  clientIp: "192.0.2.1",
};

it("prüft das Passwort, solange Versuche übrig sind", async () => {
  const signIn = vi.fn().mockResolvedValue("ok");
  const count = vi.fn().mockResolvedValue(true);

  await expect(
    login(input, { auth: { signIn }, attempts: { count } }),
  ).resolves.toBe("ok");
  expect(count).toHaveBeenCalledWith("192.0.2.1");
  expect(signIn).toHaveBeenCalledWith("a@example.com", "geheim");
});

it("prüft das Passwort nach zu vielen Versuchen nicht mehr", async () => {
  const signIn = vi.fn();
  const count = vi.fn().mockResolvedValue(false);

  await expect(
    login(input, { auth: { signIn }, attempts: { count } }),
  ).resolves.toBe("too_many_attempts");
  expect(signIn).not.toHaveBeenCalled();
});

it("lässt niemanden hinein, wenn das Zählen fehlschlägt", async () => {
  const signIn = vi.fn();
  const count = vi.fn().mockRejectedValue(new Error("Datenbank weg"));

  await expect(
    login(input, { auth: { signIn }, attempts: { count } }),
  ).rejects.toThrow("Datenbank weg");
  expect(signIn).not.toHaveBeenCalled();
});

it("lehnt nie schneller ab als nach 500 ms, damit die Dauer nichts verrät", async () => {
  vi.useFakeTimers();
  const signIn = vi.fn().mockResolvedValue("wrong_credentials");
  const count = vi.fn().mockResolvedValue(true);
  const done = vi.fn();

  const attempt = login(input, { auth: { signIn }, attempts: { count } });
  void attempt.then(done);
  await vi.advanceTimersByTimeAsync(499);
  expect(done).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(done).toHaveBeenCalledWith("wrong_credentials");
  vi.useRealTimers();
});
