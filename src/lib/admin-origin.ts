/**
 * Which web addresses may start an admin sign-in.
 *
 * The site's own addresses are listed by name because behind App Hosting's
 * proxy the server's idea of its own address (`req.nextUrl.origin`) is not the
 * one in the browser's address bar. Add a new custom domain here.
 */
const SITE_ORIGINS = [
  'https://lyricsleap.com',
  'https://www.lyricsleap.com',
  'https://lyricsleap-web--lyricsleap-2027.us-central1.hosted.app',
];

/**
 * True for the site's own addresses, and for the address the server itself
 * runs at (local development). A missing Origin header is allowed: browsers
 * always send one on a cross-site POST.
 */
export function isAllowedSignInOrigin(origin: string | null, serverOrigin: string): boolean {
  return !origin || SITE_ORIGINS.includes(origin) || origin === serverOrigin;
}
