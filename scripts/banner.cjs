// The profile's name banner, assets/banner.svg: every letter is an outline
// (Fraunces and IBM Plex Mono, SIL OFL, licences in fonts/), so it needs no
// fonts and looks the same everywhere. The sea drifts; a reader who asks for
// reduced motion sees it still.
//   cd scripts && npm install && node banner.cjs
'use strict'
const fs = require('fs')
const path = require('path')
const fontkit = require('fontkit')

const C = { ink: '#111815', edge: '#2a332f', cream: '#ece7da', brass: '#e8b04b', sea: '#6fd6c8', muted: '#9aa39f' }
const font = (f) => fontkit.openSync(path.join(__dirname, 'fonts', f))
const roman = font('fraunces-latin-full-normal.woff2')
const F = {
  name: roman.getVariation({ opsz: 144, wght: 500, SOFT: 0, WONK: 0 }),
  mono: font('ibm-plex-mono-latin-500-normal.woff2'),
}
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
/** Text as one <path>, centred on x; size in px, tracking in em. */
function text(f, str, size, x, y, { fill = C.cream, tracking = 0 } = {}) {
  const run = f.layout(str)
  const s = size / f.unitsPerEm
  const tr = tracking * f.unitsPerEm
  let w = 0
  run.positions.forEach((p, i) => { w += p.xAdvance + (i < run.positions.length - 1 ? tr : 0) })
  const x0 = x - (w * s) / 2
  let d = ''
  let pen = 0
  run.glyphs.forEach((g, i) => {
    const p = run.positions[i]
    d += pathData(g.path.commands, s, x0 + (pen + p.xOffset) * s, y - p.yOffset * s)
    pen += p.xAdvance + tr
  })
  return `<path fill="${fill}" d="${d}"/>`
}
const swell = (x0, x1, y, amp, len) => {
  let d = `M ${x0} ${y} q ${len / 4} ${-2 * amp} ${len / 2} 0`
  for (let x = x0 + len / 2; x < x1; x += len / 2) d += ` t ${len / 2} 0`
  return d
}

const W = 840, H = 176, mid = W / 2
const roles = 'CYBER SECURITY CONSULTANT  ·  BUSINESS OWNER  ·  HOBBY DEVELOPER'
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
<title id="t">GREMLINX</title><desc id="d">GREMLINX. Cyber security consultant, business owner and hobby developer.</desc>
<style>.drift{animation:drift 6s linear infinite}@keyframes drift{to{transform:translateX(-48px)}}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}</style>
<defs>
  <clipPath id="panel"><rect width="${W}" height="${H}" rx="10"/></clipPath>
  <linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".18" stop-color="#fff"/><stop offset=".82" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <mask id="sea"><rect width="${W}" height="${H}" fill="url(#fade)"/></mask>
</defs>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="10" fill="${C.ink}" stroke="${C.edge}"/>
${text(F.name, 'GREMLINX', 58, mid, 84, { tracking: 0.04 })}
<path d="M${mid - 18} 104 H${mid + 18}" stroke="${C.brass}" stroke-width="2" stroke-linecap="round"/>
${text(F.mono, roles, 11.5, mid, 130, { fill: C.muted, tracking: 0.16 })}
<g clip-path="url(#panel)" mask="url(#sea)" fill="none" stroke-linecap="round">
  <path class="drift" stroke="${C.sea}" stroke-opacity=".55" stroke-width="2" d="${swell(-48, W + 96, 156, 3, 48)}"/>
</g>
</svg>
`
const out = path.join(__dirname, '..', 'assets', 'banner.svg')
fs.writeFileSync(out, svg)
console.log(`wrote ${out}, ${(svg.length / 1024).toFixed(0)} KB`)
