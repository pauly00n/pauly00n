// build and server settings.

// the content security policy: what the page is allowed to load, and from where.
// everything comes from the site itself; nothing may frame it.
const csp = [
  "default-src 'self'",
  // react's dev tooling needs eval; the production build never does
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: blob:",
  // the dev server pushes live updates over a websocket
  `connect-src 'self'${process.env.NODE_ENV === 'development' ? ' ws: wss:' : ''}`,
  "frame-ancestors 'none'",
].join('; ')

/** @type {import('next').NextConfig} */
const nextConfig = {
  // dev only: which other devices may load the dev server's scripts. without this a phone on the same
  // wifi gets the html but no javascript, so the page looks right and does nothing. these patterns cover
  // home and office networks and .local hostnames. it has no effect on the production build.
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*', '*.local'],
  /** security headers sent with every response */
  async headers() {
    return [{
      source: '/(.*)',
      headers: [
        { key: 'Content-Security-Policy', value: csp },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    }]
  },
}

export default nextConfig
