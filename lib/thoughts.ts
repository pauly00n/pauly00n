// the articles on /thoughts. each one is a markdown file in content/thoughts; see the README there.
// this file only runs on the server, at build time: it reads those files from disk.

import fs from 'node:fs'
import path from 'node:path'

const DIR = path.join(process.cwd(), 'content', 'thoughts')

export type Thought = {
  slug: string       // the file name without .md; also the last part of the url
  title: string
  date: string       // YYYY-MM-DD
  summary: string
  body: string       // the markdown under the header block
}

/** splits a file into its header block (the lines between the two ---) and the markdown under it */
function parse(slug: string, text: string): Thought & { draft: boolean } {
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text.replace(/\r\n/g, '\n'))
  if (!match) throw new Error(`content/thoughts/${slug}.md must start with a --- header block`)
  const head: Record<string, string> = {}
  for (const line of match[1].split('\n')) {
    const at = line.indexOf(':')
    if (at > 0) head[line.slice(0, at).trim()] = line.slice(at + 1).trim()
  }
  for (const key of ['title', 'date']) if (!head[key]) throw new Error(`content/thoughts/${slug}.md has no "${key}" in its header block`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(head.date)) throw new Error(`content/thoughts/${slug}.md: date must look like 2026-12-20`)
  return { slug, title: head.title, date: head.date, summary: head.summary ?? '', draft: head.draft === 'true', body: match[2].trim() }
}

/** every article that is not a draft, newest first */
export function listThoughts(): Thought[] {
  if (!fs.existsSync(DIR)) return []
  return fs.readdirSync(DIR)
    .filter(name => name.endsWith('.md') && !/^readme\.md$/i.test(name))
    .map(name => parse(name.slice(0, -3), fs.readFileSync(path.join(DIR, name), 'utf8')))
    .filter(t => !t.draft)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.title.localeCompare(b.title)))
}

/** one article by its slug, or undefined */
export const getThought = (slug: string) => listThoughts().find(t => t.slug === slug)

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** 2026-03-17 becomes "Mar 17, 2026". done by hand so no time zone can shift the day. */
export function showDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return `${MONTHS[m - 1]} ${d}, ${y}`
}
