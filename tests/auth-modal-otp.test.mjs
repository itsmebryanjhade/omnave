import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import {
  EMAIL_OTP_LENGTH,
  isCompleteEmailOtp,
  normalizeEmailOtp,
  otpLengthFrom,
} from '../lib/auth/emailOtp.ts';

const source = await readFile(new URL('../components/auth/AuthForm.tsx', import.meta.url), 'utf8');

test('a completed OTP waits for an explicit form submission', () => {
  assert.doesNotMatch(
    source,
    /useEffect\(\(\) => \{[\s\S]*?otpToken\.length === EMAIL_OTP_LENGTH[\s\S]*?handleAuthSubmit/,
  );
});

test('OTP verification has a synchronous single-flight guard', () => {
  assert.match(source, /verificationInFlightRef\.current/);
  assert.match(
    source,
    /if \(authStep === 'verify' && verificationInFlightRef\.current\) return/,
  );
});

test('the code length matches Supabase: 6 by default, or the configured 6 to 10', () => {
  assert.equal(otpLengthFrom(undefined), 6);
  assert.equal(otpLengthFrom('8'), 8);
  assert.equal(otpLengthFrom('10'), 10);
  for (const bad of ['', '5', '11', 'eight', '6.5']) assert.equal(otpLengthFrom(bad), 6, bad);
  assert.equal(EMAIL_OTP_LENGTH, 6);
  assert.equal(normalizeEmailOtp('12 34-56 78'), '123456');
  assert.equal(isCompleteEmailOtp('123456'), true);
  assert.equal(isCompleteEmailOtp('12345'), false);
  assert.equal(isCompleteEmailOtp('12345a'), false);
});

test('the code screen sizes its boxes from the length, groups them, and says where to look', () => {
  assert.doesNotMatch(source, /grid-cols-8/);
  assert.match(source, /Array\.from\(\{ length: EMAIL_OTP_LENGTH \}/);
  assert.match(source, /aria-hidden="true"[^>]*>–</);
  assert.match(source, /spam/);
  // Resending a sign-up code still asks Supabase for a sign-up email.
  assert.match(source, /auth\.resend\(\{ type: 'signup', email \}\)/);
});
