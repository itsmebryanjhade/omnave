// Turns Supabase auth errors into plain, actionable messages. Moved unchanged from the old AuthModal.
/* eslint-disable @typescript-eslint/no-explicit-any -- error shapes from gotrue vary */

// Helper to safely parse and format Supabase/gotrue auth errors
function getErrorMessage(err: any, fallback: string): string {
  if (!err) return fallback;

  // Extract message from potential sources
  let rawMessage: any = null;

  if (typeof err === 'string') {
    rawMessage = err;
  } else if (err && typeof err === 'object') {
    rawMessage = err.message || err.error_description || err.error || err.msg;
  }

  // If rawMessage is still not found, try to stringify the err if it's not a generic Error/object
  if (!rawMessage && err && typeof err === 'object') {
    try {
      const stringified = JSON.stringify(err);
      if (stringified && stringified !== '{}') {
        rawMessage = stringified;
      }
    } catch {
      // Ignore stringification errors
    }
  }

  if (!rawMessage) return fallback;

  // If the extracted message is an object
  if (typeof rawMessage === 'object') {
    try {
      const msg = rawMessage.message || rawMessage.msg || rawMessage.error || rawMessage.error_description;
      if (msg && typeof msg === 'string') return msg;
      
      const stringified = JSON.stringify(rawMessage);
      if (stringified && stringified !== '{}') return stringified;
    } catch {
      // Ignore
    }
    return fallback;
  }

  // If it's a string, it might be stringified JSON
  if (typeof rawMessage === 'string') {
    const trimmed = rawMessage.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object') {
          const msg = parsed.message || parsed.msg || parsed.error || parsed.error_description;
          if (msg && typeof msg === 'string') return msg;
          
          const stringified = JSON.stringify(parsed);
          if (stringified && stringified !== '{}') return stringified;
        }
      } catch {
        // Not valid JSON, treat as standard string
      }
    }
    
    if (trimmed === '{}' || trimmed === '[object Object]') {
      return fallback;
    }
    
    return rawMessage;
  }

  return fallback;
}

type AuthAction = 'signup' | 'signin' | 'verify' | 'resend';

export function getFriendlyAuthError(err: unknown, action: AuthAction): string {
  const value = typeof err === 'object' && err !== null ? err as Record<string, unknown> : {};
  const raw = getErrorMessage(err, '');
  const message = raw.toLowerCase();
  const code = String(value.code ?? '').toLowerCase();
  const status = Number(value.status ?? 0);

  if (message.includes('rate limit') || message.includes('too many') || status === 429) {
    return 'Too many email requests. Please wait at least one minute before trying again.';
  }
  if (message.includes('error sending confirmation email') || message.includes('smtp') || code.includes('email_send')) {
    return 'We could not send the verification email. Please try again shortly. If this continues, Omnave email delivery needs attention.';
  }
  if (message.includes('database error saving new user') || message.includes('database')) {
    return 'Your account could not be created because the account database rejected the request. Please try again shortly.';
  }
  if (message.includes('signup') && message.includes('disabled')) {
    return 'New account registration is temporarily disabled.';
  }
  if (message.includes('already registered') || message.includes('already in use') || message.includes('already exists')) {
    return 'An account may already use this email. Try signing in or resetting its password.';
  }
  if (message.includes('invalid email') || code === 'email_address_invalid') {
    return 'Enter a valid email address that can receive the verification code.';
  }
  if (message.includes('password') && (message.includes('weak') || message.includes('least'))) {
    return 'Choose a stronger password that meets every requirement shown above.';
  }
  if (message.includes('email not confirmed') || code === 'email_not_confirmed') {
    return 'Verify your email before signing in. Check your inbox or request another code.';
  }
  if (message.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please try again.';
  }
  if (message.includes('token') && (message.includes('expired') || message.includes('invalid'))) {
    return 'That verification code is invalid or expired. Request a new code and try again.';
  }
  if (
    message.includes('failed to fetch')
    || message.includes('network request failed')
    || message.includes('load failed')
    || (value.name === 'AuthRetryableFetchError' && !status)
  ) {
    return 'Omnave could not reach the authentication service. Try again once; if it continues, disable any VPN or content blocker and contact support.';
  }
  if (status >= 500) {
    return action === 'signup' || action === 'resend'
      ? 'The account service could not send your verification email. Please try again shortly.'
      : 'The account service is temporarily unavailable. Please try again shortly.';
  }

  return raw || 'The account request could not be completed. Please try again.';
}
