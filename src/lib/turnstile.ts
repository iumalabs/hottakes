/** Server-side Turnstile token validation. */
export async function verifyTurnstile(
  secret: string | undefined,
  token: string,
  ip?: string | null,
): Promise<boolean> {
  if (!secret) return false;
  if (!token) return false;
  try {
    const body = new FormData();
    body.set("secret", secret);
    body.set("response", token);
    if (ip) body.set("remoteip", ip);
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body,
      },
    );
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
