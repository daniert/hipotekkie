/**
 * Clickjacking guard. GitHub Pages can't send X-Frame-Options and a <meta> CSP ignores frame-ancestors,
 * so the app refuses to run inside a frame of another site (a same-origin frame is fine).
 */
export function isFramedByOtherSite(win: Window = window): boolean {
  if (win.top === win.self) return false;
  try {
    // Reading the top origin throws when it is another site.
    return win.top?.location.origin !== win.location.origin;
  } catch {
    return true;
  }
}
