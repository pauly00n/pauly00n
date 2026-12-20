// tells search engines they may read everything, and where the sitemap is. served at /robots.txt

import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/' }, sitemap: 'https://paulyoon.xyz/sitemap.xml' }
}
