// links that carry an organisation's own mark.

import Image from 'next/image'
import { orgs, type Org } from '@/lib/site'
import s from './marks.module.css'

const newTab = { target: '_blank', rel: 'noopener' } as const

/** a link with the organisation's icon in front of its name */
export function OrgLink({ org }: { org: Org }) {
  const edge = org.edge ? s.edge : ''
  return (
    <a className={s.org} href={org.url} {...newTab}>
      <Image className={`${s.ico} ${edge}`} src={org.icon} alt="" width={16} height={16} />
      {/* a word joiner: the icon never sits alone at the end of a line, away from the name */}
      {'\u2060'}<span>{org.name}</span>
    </a>
  )
}

/** numenor is shown as its wordmark alone: a white word over a red scribble, no text beside it */
export function Numenor() {
  return (
    <a className={s.mark} href={orgs.numenor.url} aria-label={orgs.numenor.name} {...newTab}>
      <span className={s.nm}>
        <Image className={s.word} src="/icons/numenor-word.png" alt={orgs.numenor.name} width={301} height={96} />
        <Image src="/icons/numenor-scribble.png" alt="" width={301} height={96} />
      </span>
    </a>
  )
}
