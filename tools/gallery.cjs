// The finished knot of every lesson on one sheet, for the README: node tools/gallery.cjs [en|tr]
// Needs the dev server (npm run dev), PW (path to playwright-core) and CH (a Chromium build).
const { chromium } = require(process.env.PW)

const COLS = 5, TILE = 230
const lang = process.argv[2] || 'en', out = lang === 'en' ? 'docs/gallery.png' : `docs/gallery-${lang}.png`
;(async () => {
  const b = await chromium.launch({ executablePath: process.env.CH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await b.newPage({ viewport: { width: 600, height: 600 } })
  p.on('pageerror', (e) => { throw e })
  await p.addInitScript(() => localStorage.setItem('knot:hints', '9'))
  await p.goto('http://localhost:4180/')
  const { lessons, heads } = await p.evaluate(async (lang) => {
    const { guides } = await import('/src/guides.ts'), i18n = await import('/src/i18n.ts')
    i18n.setLang(lang, guides)
    const w = i18n.words
    return { heads: { Ties: w.ties, Ropes: w.ropes }, lessons: guides.map((g) => ({ id: g.id, name: g.name, group: g.group, last: g.steps.length })) }
  }, lang)

  const tiles = []
  for (const l of lessons) {
    await p.goto(`http://localhost:4180/?step=${l.last}&t=1&yaw=-0.16#${l.id}`)
    await p.addStyleTag({ content: 'body > *:not(#stage), #stage > *:not(canvas) { visibility: hidden !important }' })
    await p.waitForTimeout(250)
    tiles.push({ ...l, img: (await p.screenshot({ clip: { x: 60, y: 0, width: 480, height: 480 } })).toString('base64') })
  }

  const row = (group) => `<h2>${heads[group]}</h2><div>` + tiles.filter((t) => t.group === group).map((t) => `<figure><img src="data:image/png;base64,${t.img}"><figcaption>${t.name}</figcaption></figure>`).join('') + '</div>'
  await p.setViewportSize({ width: COLS * TILE + 64, height: 400 })
  await p.setContent(`<style>
    * { margin: 0; box-sizing: border-box }
    body { background: #000; color: #fff; font: 600 21px "Segoe UI", system-ui, sans-serif; padding: 28px 32px 20px }
    h2 { font-size: 26px; margin: 0 0 6px 8px; color: #ffab40 }
    div { display: flex; flex-wrap: wrap; margin-bottom: 22px }
    figure { width: ${TILE}px; text-align: center; padding-bottom: 14px }
    img { width: ${TILE - 16}px; display: block; margin: 0 auto 4px }
  </style>${row('Ties')}${row('Ropes')}`)
  await p.waitForTimeout(300)
  await p.screenshot({ path: out, fullPage: true })
  await b.close()
  console.log('saved', tiles.length, 'lessons to', out)
})().catch((e) => { console.error(e); process.exit(1) })
