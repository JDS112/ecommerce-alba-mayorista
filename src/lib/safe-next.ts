/** Only same-site paths; anything else falls back (prevents open redirects after login). */
export function safeNext(next: string | null | undefined, fallback = "/cuenta") {
  // No whitespace/control chars or backslashes anywhere: browsers strip tabs/newlines, turning "/\t/x" into "//x".
  return next && /^\/(?![/\\])[^\s\\]*$/.test(next) ? next : fallback;
}
