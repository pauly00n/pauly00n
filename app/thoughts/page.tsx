// the Thoughts page: a list of every article, newest first. articles are the markdown files in content/thoughts.

import type { Metadata } from 'next'
import Link from 'next/link'
import s from '../site.module.css'
import t from './thoughts.module.css'
import { listThoughts, showDate } from '@/lib/thoughts'
import { site } from '@/lib/site'

export const metadata: Metadata = { title: `Thoughts | ${site.name}`, description: 'Things Paul Yoon has written.', alternates: { canonical: '/thoughts' } }

export default function ThoughtsPage() {
  const thoughts = listThoughts()
  return (
    <main className={s.col}>
      <header className={s.head}>
        <h1>Thoughts</h1>
        <p className={s.sec}>things i&rsquo;ve written down</p>
      </header>
      <section>
        <ul className={t.index}>
          {thoughts.map(th => (
            <li key={th.slug}>
              <Link href={`/thoughts/${th.slug}`}>{th.title}</Link>
              <span className={`${s.sec} ${s.when}`}>{showDate(th.date)}</span>
              {th.summary && <p className={s.sec}>{th.summary}</p>}
            </li>
          ))}
        </ul>
        {thoughts.length === 0 && <p className={s.sec}>nothing here yet.</p>}
      </section>
    </main>
  )
}
