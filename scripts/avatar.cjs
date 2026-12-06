// The profile picture, assets/avatar.svg: a GX monogram in StayArrwhile's
// language, a cream Fraunces G with a brass italic X (as "arr" is in the
// wordmark), over the brand's teal wave. Letters are outlines (SIL OFL fonts in
// fonts/). Upload a PNG of it at github.com/settings/profile.
//   cd scripts && npm install && node avatar.cjs [variant=gx|g]
'use strict'
const fs = require('fs')
const path = require('path')
const fontkit = require('fontkit')

const C = { ink: '#111815', cream: '#ece7da', brass: '#e8b04b', sea: '#6fd6c8' }
const font = (f) => fontkit.openSync(path.join(__dirname, 'fonts', f))
const roman = font('fraunces-latin-full-normal.woff2').getVariation({ opsz: 144, wght: 500, SOFT: 0, WONK: 0 })
const italic = font('fraunces-latin-full-italic.woff2').getVariation({ opsz: 144, wght: 500, SOFT: 0, WONK: 0 })
const r2 = (n) => String(Math.round(n * 100) / 100)
const pathData = (commands, s, x, y) => {
  const P = (px, py) => `${r2(x + px * s)} ${r2(y - py * s)}`
  return commands.map((c) => {
    const a = c.args
    switch (c.command) {
      case 'moveTo': return 'M' + P(a[0], a[1])
      case 'lineTo': return 'L' + P(a[0], a[1])
      case 'quadraticCurveTo': return 'Q' + P(a[0], a[1]) + ' ' + P(a[2], a[3])
      case 'bezierCurveTo': return 'C' + P(a[0], a[1]) + ' ' + P(a[2], a[3]) + ' ' + P(a[4], a[5])
      case 'closePath': return 'Z'
      default: throw new Error('unknown path command ' + c.command)
    }
  }).join('')
}
// A run of [font, text, fill] pieces set side by side, centred on cx, on one baseline.
function setLine(pieces, size, cx, y, kern = 0) {
  const s = size / 1000
  const laid = pieces.map(([f, str, fill]) => {
    const run = f.layout(str)
    const k = size / f.unitsPerEm
    return { f, run, fill, k, w: run.positions.reduce((a, p) => a + p.xAdvance, 0) * k }
  })
  const total = laid.reduce((a, l) => a + l.w, 0) + kern * (laid.length - 1)
  let x = cx - total / 2
  let out = ''
  for (const l of laid) {
    let pen = 0, d = ''
    l.run.glyphs.forEach((g, i) => {
      const p = l.run.positions[i]
      d += pathData(g.path.commands, l.k, x + (pen + p.xOffset) * l.k, y - p.yOffset * l.k)
      pen += p.xAdvance
    })
    out += `<path fill="${l.fill}" d="${d}"/>`
    x += l.w + kern
  }
  void s
  return out
}
const swell = (x0, x1, y, amp, len) => {
  let d = `M ${x0} ${y} q ${len / 4} ${-2 * amp} ${len / 2} 0`
  for (let x = x0 + len / 2; x < x1; x += len / 2) d += ` t ${len / 2} 0`
  return d
}

const variant = process.argv[2] || 'gx'
const S = 460, c = S / 2
const letters = variant === 'g'
  ? setLine([[roman, 'G', C.cream]], 250, c, 300)
  : setLine([[roman, 'G', C.cream], [italic, 'X', C.brass]], 210, c, 290, -6)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" role="img" aria-labelledby="t">
<title id="t">GREMLINX: ${variant === 'g' ? 'a serif G' : 'a serif G and a brass italic X'} over a teal wave.</title>
<defs>
  <linearGradient id="w" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".22" stop-color="#fff"/><stop offset=".78" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${S}" height="${S}"><rect x="110" y="320" width="240" height="44" fill="url(#w)"/></mask>
</defs>
<rect width="${S}" height="${S}" fill="${C.ink}"/>
${letters}
<path mask="url(#m)" fill="none" stroke-linecap="round" stroke="${C.sea}" stroke-width="7" d="${swell(102, 370, 344, 5, 52)}"/>
</svg>
`
const out = path.join(__dirname, '..', 'assets', 'avatar.svg')
fs.writeFileSync(out, svg)
console.log(`wrote ${out} (${variant})`)
