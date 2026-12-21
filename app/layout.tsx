// the frame every page sits in: the html shell, the fonts, the glass bar on top.

import './globals.css'
import { fontVars } from '@/lib/fonts'
import { jsonLd } from '@/lib/seo'
import { GlassNav } from '@/components/glass-nav/glass-nav'
import { ScrollHover } from '@/components/scroll-hover'
import { Reveal } from '@/components/reveal'
import { Footer } from '@/components/footer'
import s from './site.module.css'

export { metadata, viewport } from '@/lib/seo'

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={fontVars}>
      <head>
        {jsonLd.map((data, i) => (
          // "<" is escaped so the data can never close the script tag early
          <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
        ))}
      </head>
      <body>
        <GlassNav />
        {/* everything inside [data-glass-source] is what the bar refracts, so pages go in here */}
        <div className={s.site} data-glass-source="">
          {children}
          {/* the footer is inside .site so it gets the page's font, colours and spacing tokens */}
          <Footer />
        </div>
        <ScrollHover />
        <Reveal />
      </body>
    </html>
  )
}
