// one article. the url's last part is the name of a markdown file in content/thoughts.

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Markdown from 'react-markdown'
import rehypeRaw from 'rehype-raw'
import s from '../../site.module.css'
import t from '../thoughts.module.css'
import { getThought, listThoughts, showDate } from '@/lib/thoughts'
import { site } from '@/lib/site'

type Props = { params: Promise<{ slug: string }> }

// every article is built ahead of time; a url that matches no file is a 404
export const dynamicParams = false
export const generateStaticParams = () => listThoughts().map(th => ({ slug: th.slug }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const th = getThought((await params).slug)
  if (!th) return {}
  return { title: `${th.title} | ${site.name}`, description: th.summary || undefined, alternates: { canonical: `/thoughts/${th.slug}` } }
}

/** ==words== in the markdown become a highlight */
const highlight = (markdown: string) => markdown.replace(/==([^=\n]+)==/g, '<mark>$1</mark>')

export default async function ThoughtPage({ params }: Props) {
  const th = getThought((await params).slug)
  if (!th) notFound()
  /** a picture named by file name alone lives in public/thoughts/<slug>/ */
  const srcOf = (src: string) => (/^(\/|https?:)/.test(src) ? src : `/thoughts/${th.slug}/${src}`)
  return (
    <main className={s.col}>
      <article>
        <header className={s.head}>
          <h1>{th.title}</h1>
          <p className={s.sec}><time dateTime={th.date}>{showDate(th.date)}</time></p>
        </header>
        <div className={`${t.prose} ${s.rise}`}>
          <Markdown
            rehypePlugins={[rehypeRaw]}
            components={{
              // a plain <img>: next/image needs each picture's size ahead of time, and an article's pictures are just files in a folder
              // eslint-disable-next-line @next/next/no-img-element
              img: ({ src, alt }) => <img src={srcOf(typeof src === 'string' ? src : '')} alt={alt ?? ''} loading="lazy" decoding="async" />,
              a: ({ href, children }) => <a href={href} {...(/^https?:/.test(href ?? '') ? { target: '_blank', rel: 'noopener' } : {})}>{children}</a>,
            }}
          >
            {highlight(th.body)}
          </Markdown>
        </div>
      </article>
    </main>
  )
}
