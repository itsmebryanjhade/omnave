// Loading splash timing. The splash is in the first HTML but stays invisible for SPLASH_DELAY_MS, so a fast load
// never shows it (pages show their own skeletons instead). Once visible it stays at least SPLASH_MIN_SHOW_MS.

export const SPLASH_DELAY_MS = 800;
export const SPLASH_MIN_SHOW_MS = 600;

/**
 * How long to keep the splash once the app is ready, given the time since the page started loading.
 * 0 means remove it now: either it never became visible, or it has already been on screen long enough.
 */
export function splashExitWait(sinceLoadMs: number, delay = SPLASH_DELAY_MS, minShow = SPLASH_MIN_SHOW_MS): number {
  if (sinceLoadMs < delay) return 0;
  return Math.max(0, delay + minShow - sinceLoadMs);
}
