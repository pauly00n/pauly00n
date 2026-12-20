// the site's typeface. next/font downloads it at build time and exposes it as the css variable
// --font-active, which every stylesheet reads. to change the face, change it here only.

import { Instrument_Sans } from 'next/font/google'

const instrument = Instrument_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-active' })

/** the class name that defines --font-active. goes on <html>. */
export const fontVars = instrument.variable
