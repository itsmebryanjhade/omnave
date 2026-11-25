/**
 * The length of the email code must match Supabase (Authentication > Providers > Email > "Email OTP Length").
 * Set NEXT_PUBLIC_EMAIL_OTP_LENGTH if the project uses something other than 6; Supabase allows 6 to 10.
 */
export function otpLengthFrom(value: string | undefined): number {
  const length = Number(value);
  return Number.isInteger(length) && length >= 6 && length <= 10 ? length : 6;
}

export const EMAIL_OTP_LENGTH = otpLengthFrom(process.env.NEXT_PUBLIC_EMAIL_OTP_LENGTH);

export function normalizeEmailOtp(value: string): string {
  return value.replace(/\D/g, '').slice(0, EMAIL_OTP_LENGTH);
}

export function isCompleteEmailOtp(value: string): boolean {
  return value.length === EMAIL_OTP_LENGTH && /^\d+$/.test(value);
}
