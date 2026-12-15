// Turn the public GitHub contribution calendar into script-free animated SVGs.
// Run with a GraphQL response on stdin. No credentials are needed by this renderer.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { sunset, tabby } from './sunset.mjs'

const weeks = JSON.parse(readFileSync(0, 'utf8')).data.user.contributionsCollection.contributionCalendar.weeks
const round = x => Math.round(x * 100) / 100
const pitch = Math.min(19, 988 / (weeks.length - 1))
const X = i => round(600 + (i - (weeks.length - 1) / 2) * pitch)
const Y = j => 70 + j * 19
const days = weeks.flatMap(({contributionDays}, i) => contributionDays.map(({weekday, contributionCount}) => {
  if (!Number.isInteger(contributionCount) || contributionCount < 0 || !Number.isInteger(weekday) || weekday < 0 || weekday > 6)
    throw Error('Invalid contribution day')
  return {x: X(i), y: Y(weekday), count: contributionCount, lane: Math.floor(weekday / 2)}
}))
if (days.length < 360 || days.length > 378 || new Set(days.map(d => [d.x,d.y].join())).size !== days.length)
  throw Error('Calendar is incomplete or contains duplicate dates')
const meals = days.filter(d => d.count)

// Sweep two adjacent rows at a time. The cat can reach either row without
// changing size. Ease toward active days and let it float through empty areas.
function height(x, lane) {
  const center = Y(Math.min(6, lane * 2 + .5))
  let sum = 0, weight = 0
  for (const d of meals) {
    if (d.lane !== lane) continue
    const w = Math.max(0, 1 - Math.abs(d.x - x) / 42) ** 2
    sum += w * (d.y - center)
    weight += w
  }
  const wave = Math.sin(x/33 + lane*3) * 8 + Math.sin(x/63) * 3
  const drift = sum / Math.max(weight,1) * .65 + wave * Math.max(0, 1 - weight)
  return center + drift * Math.min(1, (x-100)/24, (1100-x)/24)
}

const route = [], turns = []
let length = 0
function add(x,y) {
  x = round(x)
  y = round(y)
  const prev = route.at(-1)
  if (prev) length += Math.hypot(x-prev.x,y-prev.y)
  route.push({x,y,s:length})
}
add(100,79.5)
for (let lane=0; lane<4; lane++) {
  const dir = lane%2 ? -1 : 1
  const edge = dir === 1 ? 1100 : 100
  for (let i=1; i<=200; i++) {
    const x = edge - dir*(1000-i*5)
    add(x,height(x,lane))
  }
  const start = route.at(-1).y
  const end = lane === 3 ? route[0].y : Y(Math.min(6, lane*2+2.5))
  for (let j=1; j<=16; j++) {
    const angle = Math.PI*j/16
    add(edge+dir*14*Math.sin(angle), start+(end-start)*(.5-.5*Math.cos(angle)))
    if (j===8) turns.push(length)
  }
}
for (const d of meals) {
  // Intersect this column with the cat's actual route on its assigned pass.
  const i = d.lane * 216
  const progress = (d.lane%2 ? 1100-d.x : d.x-100)/5
  const a = route[i+Math.floor(progress)], b = route[i+Math.ceil(progress)]
  const u = progress % 1
  if (Math.abs(a.y+(b.y-a.y)*u-d.y)>15) throw Error('Unreachable square')
  d.s = a.s+(b.s-a.s)*u
}
meals.sort((a,b)=>a.s-b.s)
// Two active days can share a column on a pass. Stagger the two pickups
// within the width of the face, otherwise duplicate keyframes drop a segment.
for (let i=1; i<meals.length; i++) {
  const prev = meals[i-1], next = meals[i]
  if (prev.s === next.s) {
    prev.s -= 3
    next.s += 4
  }
}

// Each pickup adds one column of rainbow. Limit the total to two passes
// for very dense calendars so the ribbon doesn't cover the entire scene.
const lead = 29
const short = 55
const extra = Math.min(pitch,2100/Math.max(1,meals.length))
const stops = [{s:0,size:short}]
let size = short
for (const day of meals) {
  stops.push({s:day.s-2.7,size})
  size += extra
  stops.push({s:day.s+3.7,size})
}
stops.push({s:length,size})

// A dense cluster at the start may grow faster than the cat runs. Extend
// the path backwards around the previous bend to fit the entire ribbon.
const back = Math.max(...stops.map(p=>lead+p.size-p.s))
const prefix = route.filter(p=>p.s > length-back-24).slice(0,-1).map(p=>({...p,s:p.s-length}))
const path = [...prefix,...route]
const percent = s => Math.round(100000*Math.max(0,s)/length)/1000+'%'
const speed = 164
const clock = round(length/speed)+'s linear infinite'
const colors = ['#ff6578','#ffad3f','#fff799','#66f1c1','#59c8ff']

// Safari can drop long animated dashed strokes when the SVG is an image.
// Draw short solid sections instead. The cat reveals each section once,
// while the star can pass it in either direction during a growth spurt.
const still = route[51].s
const rear = stops.map(({s,size})=>({s,edge:s-size}))
let trail = '', growth = ''
for (let i=0; i<path.length-1; i+=2) {
  const part = path.slice(i,i+3)
  const at = (part[0].s + part.at(-1).s)/2 + lead
  if (at>length) break
  const frames = new Map()
  const show = (s,on) => frames.set(percent(s),Number(on))
  show(0,at<=0 && at>=-short)
  if (at>0) show(at,true)
  for (let k=1; k<rear.length; k++) {
    const a = rear[k-1], b = rear[k]
    if ((a.edge<=at)===(b.edge<=at)) continue
    const u = (at-a.edge)/(b.edge-a.edge)
    show(a.s+(b.s-a.s)*u,b.edge<=at)
  }
  const keys = [...frames].map(([time,on])=>`${time}{opacity:${on}}`).join('')
  growth += `@keyframes band${i}{${keys}}\n`
  const points = part.map(p=>p.x+','+p.y).join(' ')
  const visible = Number(at<=still && at>=still-176)
  trail += `<path d="M${points}" opacity="${visible}" style="animation:band${i} ${clock};animation-timing-function:step-end"/>`
}

// Locate the star on the same curve as the trailing edge, including the
// brief backward motion when a new segment is added.
function tipPosition(distance) {
  const i = path.findIndex(p=>p.s>=distance)
  const a = path[i-1], b = path[i]
  const u = (distance-a.s)/(b.s-a.s)
  return `transform:translate(${round(a.x+(b.x-a.x)*u)}px,${round(a.y+(b.y-a.y)*u)}px)`
}
let tip = `0%{${tipPosition(-lead-short)}}`
for (let i=1; i<stops.length; i++) {
  const a = stops[i-1], b = stops[i]
  const start = a.s-lead-a.size, end = b.s-lead-b.size
  const steps = Math.max(1,Math.ceil(Math.abs(end-start)/6))
  for (let j=1; j<=steps; j++) {
    const u = j/steps
    tip += `${percent(a.s+(b.s-a.s)*u)}{${tipPosition(start+(end-start)*u)}}`
  }
}
const move = route.map(p=>`${percent(p.s)}{transform:translate(${p.x}px,${p.y}px)}`).join('')
const facing = turns.map((s,i)=>`${percent(s)}{transform:scaleX(${i%2?1:-1})}`).join('')

function calendar(night) {
  const palette = night ? ['#fc945c','#ffce62','#fff092','#fffde1'] : ['#ffad55','#ffdb72','#fff1ad','#fffde2']
  let tiles='', pops='', css=''
  for (const d of days) tiles+=`<use xlink:href="#empty" x="${d.x}" y="${d.y}"/>`
  meals.forEach(({x,y,count,s},i) => {
    const level = (count>=2)+(count>=5)+(count>=10)
    const near = percent(Math.max(1,s-10)), hit = percent(s), clear = percent(s+72)
    const rebirth = percent(length-94+(x-106)/988*52)
    css += `@keyframes eat${i}{0%,${near}{opacity:1}${hit},${rebirth}{opacity:0}100%{opacity:1}}
    @keyframes pop${i}{0%,${near}{opacity:0;transform:scale(.3)}${hit}{opacity:1;transform:scale(.7)}${clear},100%{opacity:0;transform:scale(1.36)}}`
    tiles += `<g transform="translate(${x} ${y})"><g fill="${palette[level]}" style="animation:eat${i} ${clock}"><use xlink:href="#candy"/>${level===3?'<use xlink:href="#gem"/>':''}</g></g>`
    pops += `<g transform="translate(${x} ${y})"><g opacity="0" style="animation:pop${i} ${clock}"><use xlink:href="#pop"/></g></g>`
  })
  return {tiles,pops,css}
}

function render(night) {
  const {tiles,pops,css} = calendar(night)
  const ribbon = colors.map((col,i)=>`<use xlink:href="#trail" y="${(i-2)*4.25}" stroke="${col}"/>`).join('')
  const sparks = Array.from({length:22},(_,i)=>`<g transform="translate(${(173*i+67)%1200} ${i%2?20+(i*11)%31:203+(i*7)%40})"><use xlink:href="#star" style="animation:glint 2.4s ${-i*.19}s ease-in-out infinite"/></g>`).join('')
  const petals = Array.from({length:21},(_,i)=>`<g transform="translate(${(i*173+52)%1240} 0)"><path fill="#ffd9ac" d="M0 0h6v2H0zM-2 2h5v2h-5z" style="animation:drift ${11+i%9}s ${-i*3.17}s linear infinite"/></g>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="254" viewBox="0 0 1200 254" role="img">
  <title>Sunset tabby · ${meals.length} active days</title>
  <desc>A pixel cat picks up GitHub contribution squares, growing its rainbow trail by one segment per active day.</desc>
  <defs>
    <clipPath id="frame"><rect width="1200" height="254" rx="18"/></clipPath>
    <g id="trail">${trail}</g>
    <rect id="empty" width="14" height="14" x="-7" y="-7" rx="1.5" fill="${night?'#2e153c':'#4d274e'}" opacity=".29"/>
    <g id="candy"><rect x="-7" y="-6" width="14" height="14" rx="1" fill="#802e59"/><rect x="-7" y="-7" width="14" height="12" rx="1"/><path fill="#fff3bb" d="M-5 -5h4v2h-2v2h-2Z"/></g>
    <path id="gem" d="M0 -6L2 -2L5 -1L2 1L0 4L-2 1L-5 -1L-2 -2Z" fill="#ff9356"/>
    <path id="star" fill="#fff7be" d="M-1 -5h2v4h3v2h-3v4h-2v-4h-3v-2h3Z"/>
    <g id="pop"><use xlink:href="#star" x="-7" y="-24"/><use xlink:href="#star" x="17" y="19"/><path fill="#fffcdf" d="M17 -20h5v5h-5Z M-14 18h4v4h-4Z M25 -5h4v4h-4Z M-28 -12h5v5h-5Z"/></g>
  </defs>
  <style>
    @keyframes fly{${move}}
    @keyframes turn{0%{transform:scaleX(1)}${facing}100%{transform:scaleX(1)}}
    ${growth}
    @keyframes tip{${tip}}
    @keyframes reset{0%,100%{opacity:0}1%,98%{opacity:1}}
    @keyframes glint{0%,100%{opacity:.12}50%{opacity:1}}
    @keyframes drift{from{transform:translate(68px,-9px)}to{transform:translate(-120px,265px)}}
    @keyframes wag{0%,100%{transform:rotate(-9deg)}50%{transform:rotate(16deg)}}
    @keyframes run{50%{transform:translateX(1.6px)}}
    @keyframes blink{0%,94%,100%{opacity:0}95%,99%{opacity:1}}
    @keyframes bounce{50%{transform:translateY(-3px)}}
    .flight{animation:fly ${clock}}
    .face{animation:turn ${clock};animation-timing-function:steps(1,end)}
    .bounce{animation:bounce .44s ease-in-out infinite}
    .paws{animation:run .22s steps(1,end) infinite}
    .opposite{animation-delay:-.11s}
    .wag{transform-origin:-13px -2px;animation:wag .78s ease-in-out infinite}
    .blink{animation:blink 3.8s linear infinite}
    .rainbow{animation:reset ${clock}}
    .tip{animation:tip ${clock}}
    ${css}
    @media(prefers-reduced-motion:reduce){*{animation:none!important}.flight{transform:translate(354px,80px)}.tip{${tipPosition(still-lead-176)}}}
  </style>
  <g clip-path="url(#frame)">
    ${sunset(night)}
    ${sparks}${petals}
    ${tiles}
    <g class="rainbow">
      <g fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="4.9">
        <use xlink:href="#trail" stroke="#ffc16f" stroke-width="16"/>${ribbon}
      </g>
      <g class="tip" shape-rendering="crispEdges">
        <path fill="#712d55" d="M-3-15h6v6h3v3h3v3h6v6H9v3H6v3H3v6h-6V9h-3V6h-3V3h-6v-6h6v-3h3v-3h3Z"/>
        <path fill="#ffc647" d="M-2-12h4v6h3v4h7v4H5v4H2v6h-4V6h-3V2h-7v-4h7v-4h3Z"/>
        <path fill="#fffee0" d="M-2-8h4v6h5v4H2v6h-4V2h-5v-4h5Z"/>
      </g>
    </g>
    <g class="flight"><g class="face"><g class="bounce">${tabby()}</g></g></g>
    ${pops}
  </g>
</svg>`
}
mkdirSync('dist',{recursive:true})
for(const night of [false,true]) {
  const output = render(night)
  if (output.includes('NaN') || output.includes('undefined') || output.length > 900000) throw Error('Invalid SVG')
  writeFileSync(night?'dist/sunset-cat-dark.svg':'dist/sunset-cat.svg', output)
}
console.log(`${meals.length} active days, ${round(size)}px final rainbow, ${round(length/speed)}s loop`)
