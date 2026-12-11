/** Only same-site paths; anything else falls back to /cuenta (prevents open redirects after login). */
export function safeNext(next: string | null | undefined, fallback = "/cuenta") {
  return next && /^\/(?![/\\])/.test(next) ? next : fallback;
}
