/** Vercel überschreibt den Header mit der echten IP. Ein anderer Host muss das auch tun. */
export function clientIp(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for") ?? "";
  return forwardedFor.split(",", 1)[0]!.trim();
}
