// every typeface the site can be set in. next/font downloads each at build time and gives it a
// css variable; app/globals.css picks which variable is live.
//
// geist is the default. the rest exist only for the TEMPORARY font toggle
// (components/font-toggle.tsx) and are not preloaded: a face downloads when it is first picked.
// once a face is chosen, delete the others here and their rules in globals.css.
//
// next/font needs each call written out with literal options.

import { Geist, Inter, Instrument_Sans, DM_Sans, Hanken_Grotesk, Figtree, Schibsted_Grotesk, Newsreader } from 'next/font/google'

const geist = Geist({ subsets: ['latin'], display: 'swap', variable: '--font-geist' })
const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' })
const instrument = Instrument_Sans({ subsets: ['latin'], display: 'swap', preload: false, variable: '--font-instrument' })
const dmSans = DM_Sans({ subsets: ['latin'], display: 'swap', preload: false, variable: '--font-dm' })
const hanken = Hanken_Grotesk({ subsets: ['latin'], display: 'swap', preload: false, variable: '--font-hanken' })
const figtree = Figtree({ subsets: ['latin'], display: 'swap', preload: false, variable: '--font-figtree' })
const schibsted = Schibsted_Grotesk({ subsets: ['latin'], display: 'swap', preload: false, variable: '--font-schibsted' })
const newsreader = Newsreader({ subsets: ['latin'], display: 'swap', preload: false, weight: 'variable', axes: ['opsz'], variable: '--font-newsreader' })

/** the class names that define every font variable. goes on <html>. */
export const fontVars = [geist, inter, instrument, dmSans, hanken, figtree, schibsted, newsreader].map(f => f.variable).join(' ')
