// Where people go after signing in with Google (app/auth/callback/route.ts). Pure, so it is easy to test.

/** A same-site path to continue to, or null. Rejects absolute URLs and protocol-relative tricks (open redirects). */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null;
  let decoded = next;
  try { decoded = decodeURIComponent(next); } catch { return null; }
  if (decoded.startsWith('//') || decoded.startsWith('/\\') || /^\/*[a-z][a-z0-9+.-]*:/i.test(decoded.slice(1))) return null;
  return next;
}

/** First sign-in finishes onboarding; after that, the requested page, or Home. */
export function afterSignInPath(user: { user_metadata?: { onboarding_complete?: unknown } } | null | undefined, next: string | null): string {
  if (!user?.user_metadata?.onboarding_complete) return '/welcome';
  return next ?? '/desk';
}
