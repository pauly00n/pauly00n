// what search engines and link previews read. nothing here shows on the page itself.

import type { Metadata, Viewport } from 'next'
import { site } from './site'

const url = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://paulyoon.xyz').replace(/\/$/, '')
const preview = { url: `${url}/og-home.png`, width: 1200, height: 630, alt: site.name }

export const viewport: Viewport = { themeColor: '#0a0a0a', colorScheme: 'dark' }

export const metadata: Metadata = {
  metadataBase: new URL(url),
  title: site.name,
  description: site.description,
  alternates: { canonical: url },
  openGraph: { title: site.name, description: site.description, url, siteName: site.name, images: [preview], type: 'website' },
  twitter: { card: 'summary_large_image', title: site.name, description: site.description, images: [preview.url] },
  icons: {
    // the svg swaps ink for white by colour scheme on its own; the pngs do the same for browsers that skip svg icons
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icon-light.png', type: 'image/png', sizes: '180x180', media: '(prefers-color-scheme: light)' },
      { url: '/icon-dark.png', type: 'image/png', sizes: '180x180', media: '(prefers-color-scheme: dark)' },
    ],
    apple: '/apple-touch-icon.png',
  },
}

/** structured data: tells search engines this page is about a person, and who */
export const jsonLd = [
  {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: site.name,
    jobTitle: site.role,
    worksFor: { '@type': 'Organization', name: 'Numenor AI', url: 'https://numenor.ai/' },
    affiliation: { '@type': 'CollegeOrUniversity', name: 'Stanford University' },
    address: { '@type': 'PostalAddress', addressLocality: 'Menlo Park', addressRegion: 'CA' },
    sameAs: ['https://github.com/pauly00n', 'https://linkedin.com/in/pauljinyoon', 'https://x.com/asian1x'],
    url: 'https://paulyoon.xyz',
  },
  { '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, alternateName: 'paulyoon.xyz', url },
]
