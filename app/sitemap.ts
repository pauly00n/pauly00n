// the list of pages handed to search engines, served at /sitemap.xml

import type { MetadataRoute } from 'next'
import { listThoughts } from '@/lib/thoughts'

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()
  return [
    { url: 'https://paulyoon.xyz', lastModified, changeFrequency: 'monthly', priority: 1 },
    { url: 'https://paulyoon.xyz/thoughts', lastModified, changeFrequency: 'monthly', priority: 0.7 },
    { url: 'https://paulyoon.xyz/memories', lastModified, changeFrequency: 'monthly', priority: 0.6 },
    // one entry per article, dated by the article itself
    ...listThoughts().map(t => ({ url: `https://paulyoon.xyz/thoughts/${t.slug}`, lastModified: new Date(t.date), changeFrequency: 'yearly' as const, priority: 0.5 })),
  ]
}
