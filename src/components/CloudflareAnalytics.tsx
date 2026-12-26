import Script from 'next/script';

/**
 * Cloudflare Web Analytics: visits, pages and countries, without cookies. The
 * token is public (it is in every page) and comes from the Cloudflare dashboard
 * under Web Analytics > lyricsleap.com; verbs.lyricsleap.com uses the same one.
 */
const TOKEN = 'f0ab3b28921d42828ac8ef012fcfab64';

export function CloudflareAnalytics() {
  // Only the live site counts, not a developer's computer.
  if (process.env.NODE_ENV !== 'production') return null;
  return (
    <Script
      type="module"
      src="https://static.cloudflareinsights.com/beacon.min.js"
      data-cf-beacon={JSON.stringify({ token: TOKEN })}
    />
  );
}
