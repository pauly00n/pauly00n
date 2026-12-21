// draws the link preview image: the home page's words on the dark page, in the site's own font.
// it loads the running site so the font and icons are the real ones, then swaps in a layout made for 1200x630.
// run it with the dev server up:  node scripts/og.mjs   (writes public/og-dark.png)
// link previews are cached by the image's url for a long time. after a redesign, give the file a new name here
// and in lib/seo.ts, or old previews stay.
import { createRequire } from 'node:module'
const puppeteer = createRequire(import.meta.url)('puppeteer')
const out = process.argv[2] ?? 'public/og-dark.png'
const b = await puppeteer.launch({ headless: true }); const p = await b.newPage()
await p.setViewport({ width: 1200, height: 630, deviceScaleFactor: 2 })
await p.goto('http://localhost:3000/', { waitUntil: 'networkidle0' })
await p.evaluate(async () => {
  const font = getComputedStyle(document.querySelector('main')).fontFamily.replace(/"/g, "'")
  const ico = (src, edge) => `<img src="${src}" style="display:inline-block;width:1em;height:1em;object-fit:contain;vertical-align:-0.14em;margin-right:0.38em;border-radius:5px;${edge ? 'box-shadow:0 0 0 1px #3d3d3d;' : ''}">`
  const org = (src, name, edge) => `<span style="white-space:nowrap">${ico(src, edge)}<span style="text-decoration:underline;text-decoration-color:#3d3d3d;text-decoration-thickness:2px;text-underline-offset:7px">${name}</span></span>`
  const dot = `<span style="color:#8b8b8b;margin:0 0.5em">·</span>`
  document.body.innerHTML = `
  <div style="position:fixed;inset:0;background:#0a0a0a;color:#ededed;font-family:${font};-webkit-font-smoothing:antialiased;letter-spacing:-0.006em;padding:70px 92px;box-sizing:border-box;font-size:31px;line-height:1.5">
    <div style="font-size:1.44em;font-weight:600;letter-spacing:-0.02em;line-height:1.3">Paul Yoon</div>
    <div style="color:#8b8b8b;margin-top:2px">Software Engineer &amp; Researcher</div>
    <div style="color:#8b8b8b;margin-top:46px">about</div>
    <div style="margin-top:8px">Fourth year at Stanford studying Computer Science, Mathematics, and Music. Currently an engineer at
      <span style="position:relative;display:inline-block;height:1.2em;aspect-ratio:301/96;vertical-align:-0.52em;margin-left:0.1em">
        <img src="/icons/numenor-word.png" style="display:block;position:absolute;inset:0;width:100%;height:100%;filter:invert(1)">
        <img src="/icons/numenor-scribble.png" style="display:block;position:absolute;inset:0;width:100%;height:100%">
      </span>, building intelligent change management systems for the physical world.</div>
    <div style="color:#8b8b8b;margin-top:46px">previously</div>
    <div style="margin-top:8px">${org('/icons/aws.png', 'AWS', true)}${dot}${org('/icons/math.png', 'Stanford Ashley Lab', true)}${dot}${org('/icons/aimi.png', 'Stanford AIMI', true)}${dot}${org('/icons/sundial.png', 'Sundial')}</div>
  </div>`
  await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r })))
  await document.fonts.ready
})
await new Promise(r => setTimeout(r, 400))
await p.screenshot({ path: out, clip: { x: 0, y: 0, width: 1200, height: 630 } })
console.log(await p.evaluate(() => JSON.stringify({ bottom: Math.round(document.body.firstElementChild.lastElementChild.getBoundingClientRect().bottom), font: getComputedStyle(document.body.firstElementChild).fontFamily.split(',')[0], broken: [...document.images].filter(i => !i.naturalWidth).length })))
await b.close()
