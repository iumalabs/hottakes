# Security

- Turnstile validated server-side (`siteverify`) on every roast.
- Roast input ≤ 500 chars, control chars stripped, all user text HTML-escaped
  server-side and inserted via `textContent` client-side.
- Unsafe/abusive submissions get a canned deflection and `visible=0`.
- Anonymous visitors: HMAC-signed `uid` cookie
  (`HttpOnly; Secure;
  SameSite=Lax`), no accounts, no PII.
- CSP (self + Google Fonts + Turnstile), `X-Content-Type-Options`,
  `Referrer-Policy`, `X-Frame-Options` on all HTML responses.
- `/admin` JWT verification (see
  [deployment](deployment.md#5-cloudflare-access-for-admin)) — header presence
  is never trusted.
