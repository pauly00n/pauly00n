// the About page.

import s from './site.module.css'
import { OrgLink, Numenor } from '@/components/marks'
import { site, orgs, previously, contact, people } from '@/lib/site'

const newTab = { target: '_blank', rel: 'noopener' } as const

export default function AboutPage() {
  return (
    <main className={s.col}>
      <header className={s.head}>
        <h1>{site.name}</h1>
        <p className={s.sec}>{site.role}</p>
      </header>

      <section id="about">
        <h2>about</h2>
        <p>
          I&rsquo;m a fourth year at Stanford University studying Computer Science, Mathematics, and Music.
          Currently I&rsquo;m an engineer at <Numenor />, building intelligent change management systems for the physical world.
        </p>
        <p>
          I&rsquo;ve played the French horn since 7th grade, and currently play in the <OrgLink org={orgs.sso} />,
          studying under <a href={people.clevenger.url} {...newTab}>{people.clevenger.name}</a>.
        </p>
        <p>
          Otherwise you can catch me bouldering, lifting weights, scootering around campus, or eating food off campus
          (add <a href={people.beli.url} {...newTab}>{people.beli.name}</a>).
        </p>
      </section>

      <section id="previously">
        <h2>previously</h2>
        <ul className={`${s.list} ${s.marked}`}>
          {previously.map(({ org, start, end }) => (
            <li key={org.name}><OrgLink org={org} /><span className={s.sec}>, <span className={s.when}>{start} to {end}</span></span></li>
          ))}
        </ul>
      </section>

      <section id="contact">
        <h2>contact</h2>
        <ul className={s.links}>
          {contact.map(({ label, handle, href }) => (
            <li key={label}>
              {/* email opens the mail app; everything else opens a new tab */}
              <a href={href} {...(href.startsWith('mailto:') ? {} : newTab)}>{label}</a><span className={s.sec}>, {handle}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
