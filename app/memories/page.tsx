// the Memories page.

import Image from 'next/image'
import s from './memories.module.css'
import site from '../site.module.css'
import { memories, type Memory } from '@/lib/site'

/** one photo. its caption, if it has one, shows on hover. data-reveal: a photo below the screen fades up when scrolled to. */
function Tile({ m }: { m: Memory }) {
  return (
    <figure className={s.tile} data-reveal="">
      <Image src={m.src} alt={m.alt} width={m.w} height={m.h} sizes="(max-width: 700px) 50vw, 340px" style={{ objectPosition: m.focus }} />
      {m.caption && <figcaption>{m.caption}</figcaption>}
    </figure>
  )
}

// the layout is three lanes of equal width. the hero spans the first two; under it one lane holds
// three photos and the other two tall ones; the third lane holds three. every lane ends on the same line.
export default function MemoriesPage() {
  const [hero, a1, a2, a3, b1, b2, c1, c2, c3] = memories
  return (
    <main>
      <header className={ `${site.head} ${site.col}`}>
        <h1>Memories</h1>
        <p className={site.sec}>i&rsquo;ll always look back fondly on my time at Stanford</p>
      </header>
    <section className={s.wide}>
      <div className={s.board}>
        <div className={s.left}>
          <div className={s.hero}><Tile m={hero} /></div>
          <div className={s.pair}>
            <div className={s.lane}><Tile m={a1} /><Tile m={a2} /><Tile m={a3} /></div>
            <div className={s.lane}><Tile m={b1} /><Tile m={b2} /></div>
          </div>
        </div>
        <div className={s.lane}><Tile m={c1} /><Tile m={c2} /><Tile m={c3} /></div>
      </div>
    </section>
    </main>
  )
}
