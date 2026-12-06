// The profile's stats card: one SVG in StayArrwhile's colours, drawn from
// GitHub's own data. No outside service, no dependencies.
//   GITHUB_TOKEN=… node scripts/card.mjs <out.svg>
import { writeFileSync } from 'node:fs'

const USER = 'GREMLINX'
const REPO = ['StayArrwhile', 'StayArrwhile']
const token = process.env.GITHUB_TOKEN
if (!token) throw new Error('GITHUB_TOKEN is not set')
const out = process.argv[2] || 'stats.svg'

const query = `query($u:String!,$o:String!,$n:String!){
  user(login:$u){
    contributionsCollection{
      totalIssueContributions
      contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } }
    }
    pullRequests(states:MERGED){ totalCount }
  }
  repository(owner:$o,name:$n){
    languages(first:6,orderBy:{field:SIZE,direction:DESC}){ totalSize edges{ size node{ name } } }
    releases(first:1,orderBy:{field:CREATED_AT,direction:DESC}){ nodes{ tagName publishedAt } }
    roadmap: object(expression:"HEAD:ROADMAP.md"){ ... on Blob{ text } }
  }
}`
const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-card' },
  body: JSON.stringify({ query, variables: { u: USER, o: REPO[0], n: REPO[1] } }),
})
if (!res.ok) throw new Error(`GitHub answered ${res.status}`)
const { data, errors } = await res.json()
if (errors) throw new Error(errors.map((e) => e.message).join('; '))

const c = data.user.contributionsCollection
const days = c.contributionCalendar.weeks.flatMap((w) => w.contributionDays)
// The streak runs back from today, or from yesterday if today has nothing yet.
let i = days.length - 1
if (days[i].contributionCount === 0) i--
let streak = 0
while (i >= 0 && days[i].contributionCount > 0) { streak++; i-- }

const fmt = (n) => n.toLocaleString('en-GB')
const stats = [
  [fmt(c.contributionCalendar.totalContributions), 'contributions'],
  [fmt(days.filter((d) => d.contributionCount > 0).length), 'days active'],
  [fmt(data.user.pullRequests.totalCount), 'pull requests merged'],
  [fmt(c.totalIssueContributions), 'issues opened'],
  [`${streak} ${streak === 1 ? 'day' : 'days'}`, 'current streak'],
]

const langs = data.repository.languages
const shades = ['#6fd6c8', '#e8b04b', '#ece7da', '#9aa39f', '#5f6b66', '#3f4945']
let parts = langs.edges.map((e, k) => ({ name: e.node.name, pct: (100 * e.size) / langs.totalSize, color: shades[k] }))
// Anything under 2% goes into "Other", so the legend stays on one line.
const small = parts.filter((p) => p.pct < 2)
parts = parts.filter((p) => p.pct >= 2)
if (small.length) parts.push({ name: 'Other', pct: small.reduce((s, p) => s + p.pct, 0), color: shades[5] })

// Now: the latest release, and the roadmap's next row (🔨 being built wins
// over ⚓ queued), with a status symbol and a word, never colour alone.
const rel = data.repository.releases.nodes[0]
const rows = (data.repository.roadmap?.text ?? '').split('\n')
  .map((l) => l.match(/^\|\s*(🔨|⚓)\s*\|\s*\*\*(v[\d.]+)\*\*\s*\|\s*(.+?)\s*\|\s*$/u)).filter(Boolean)
const next = rows.find((r) => r[1] === '🔨') ?? rows[0]
const clip = (t, n) => (t.length <= n ? t : t.slice(0, t.lastIndexOf(' ', n - 1)).replace(/[,:;]$/, '') + '…')
const summary = (t) => clip(t.replace(/\*\*/g, '').split(/\.(\s|$)/)[0], 74)
const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const now = []
if (rel) now.push({ sym: '●', word: 'Docked', color: '#6fd6c8', ver: rel.tagName, text: day(rel.publishedAt) })
if (next) now.push({ sym: next[1] === '🔨' ? '◐' : '○', word: next[1] === '🔨' ? 'In the yard' : 'Next to sail', color: '#e8b04b', ver: next[2], text: summary(next[3]) })

const W = 840, H = now.length ? 276 + 28 * (now.length - 1) + 26 : 214, X = 28, BAR = W - 2 * X
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
const sans = `font-family="-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif"`
const mono = `font-family="ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,monospace"`
const col = (BAR) / stats.length

let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">${USER}'s log</title>
<desc id="d">${stats.map(([v, l]) => `${v} ${l}`).join(', ')}. StayArrwhile's code: ${parts.map((p) => `${p.name} ${p.pct.toFixed(0)}%`).join(', ')}.${now.map((n) => ` ${n.word}: ${n.ver}, ${n.text}.`).join('')}</desc>
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="10" fill="#111815" stroke="#2a332f"/>
<text x="${X}" y="38" ${sans} font-size="13" font-weight="600" letter-spacing="1.6" fill="#e8b04b">THE LOG</text>
<text x="${W - X}" y="38" ${sans} font-size="12" fill="#9aa39f" text-anchor="end">GitHub activity in the last year</text>
`
stats.forEach(([v, l], k) => {
  const x = X + k * col
  svg += `<text x="${x}" y="86" ${mono} font-size="26" font-weight="600" fill="${k === stats.length - 1 ? '#e8b04b' : '#ece7da'}">${esc(v)}</text>
<text x="${x}" y="108" ${sans} font-size="12" fill="#9aa39f">${esc(l)}</text>
`
})
svg += `<text x="${X}" y="150" ${sans} font-size="12" fill="#ece7da"><tspan font-weight="600">StayArrwhile</tspan><tspan fill="#9aa39f"> is written in</tspan></text>
<clipPath id="bar"><rect x="${X}" y="162" width="${BAR}" height="8" rx="4"/></clipPath>
<g clip-path="url(#bar)">`
let at = X
for (const p of parts) {
  const w = (BAR * p.pct) / 100
  svg += `<rect x="${at.toFixed(1)}" y="162" width="${(w + 0.5).toFixed(1)}" height="8" fill="${p.color}"/>`
  at += w
}
svg += `</g>
`
let lx = X
for (const p of parts) {
  const label = `${p.name} ${p.pct.toFixed(1)}%`
  svg += `<circle cx="${lx + 4}" cy="190" r="4" fill="${p.color}"/><text x="${lx + 14}" y="194" ${sans} font-size="12" fill="#ece7da">${esc(label)}</text>
`
  lx += BAR / parts.length
}
if (now.length) {
  svg += `<line x1="${X}" x2="${W - X}" y1="222" y2="222" stroke="#2a332f"/>
<text x="${X}" y="248" ${sans} font-size="11" font-weight="600" letter-spacing="1.4" fill="#9aa39f">STAYARRWHILE NOW</text>
`
  now.forEach((n, k) => {
    const y = 276 + 28 * k
    const mark = n.sym === '●' ? `<circle cx="${X + 5}" cy="${y - 4}" r="4.5" fill="${n.color}"/>`
      : n.sym === '◐' ? `<circle cx="${X + 5}" cy="${y - 4}" r="4" fill="none" stroke="${n.color}" stroke-width="1.5"/><path d="M${X + 5} ${y - 8}a4 4 0 0 1 0 8z" fill="${n.color}"/>`
        : `<circle cx="${X + 5}" cy="${y - 4}" r="4" fill="none" stroke="${n.color}" stroke-width="1.5"/>`
    svg += `${mark}<text x="${X + 18}" y="${y}" ${sans} font-size="12" fill="${n.color}">${esc(n.word)}</text>
<text x="${X + 120}" y="${y}" ${mono} font-size="12.5" font-weight="600" fill="#ece7da">${esc(n.ver)}</text>
<text x="${X + 186}" y="${y}" ${sans} font-size="12" fill="#9aa39f">${esc(n.text)}</text>
`
  })
}
svg += `</svg>
`
writeFileSync(out, svg)
console.log(`wrote ${out}: ${stats.map(([v, l]) => `${v} ${l}`).join(' · ')}`)
