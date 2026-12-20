// the list of pages handed to search engines, served at /sitemap.xml

import type { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()
  return [
    { url: 'https://paulyoon.xyz', lastModified, changeFrequency: 'monthly', priority: 1 },
    { url: 'https://paulyoon.xyz/memories', lastModified, changeFrequency: 'monthly', priority: 0.6 },
  ]
}
