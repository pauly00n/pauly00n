import { GlassNav } from '@/components/glass-nav'
import { FontToggle } from '@/components/font-toggle'
import s from './site.module.css'

// the current site: dark, one glass bar on top, pages scroll under it.
// [data-glass-source] is what the bar clones and refracts, so everything a page shows goes inside it.
export default function SiteLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <GlassNav />
      <div className={s.site} data-glass-source="">{children}</div>
      <FontToggle />
    </>
  )
}
