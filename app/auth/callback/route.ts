import { NextResponse, type NextRequest } from 'next/server';
import { createUserServerClient } from '@/utils/supabase/server';
import { afterSignInPath, safeNextPath } from '@/lib/auth/oauth';

/**
 * Google (and any other OAuth provider) sends people back here with a one-time code. Exchanging it stores the
 * session cookies, then we continue to onboarding, Home, or the page they asked for.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const next = safeNextPath(searchParams.get('next'));

  // The provider reports cancellations and refusals as ?error=...; send them back to sign in with a reason.
  if (searchParams.get('error') || !code) {
    const reason = searchParams.get('error') === 'access_denied' ? 'google_cancelled' : 'google_failed';
    return NextResponse.redirect(new URL(`/login?error=${reason}`, origin));
  }

  const supabase = await createUserServerClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(new URL('/login?error=google_failed', origin));

  return NextResponse.redirect(new URL(afterSignInPath(data.user, next), origin));
}
