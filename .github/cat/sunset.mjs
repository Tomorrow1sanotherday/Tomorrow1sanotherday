// Pixel art for the profile. Keep the city fixed when new contributions arrive.
const W = 1200, H = 254
const { floor, cos, abs, max, min, sqrt } = Math

export function sunset(night) {
  let seed = 496
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const sky = night
    ? ['#302258', '#83447e', '#eb7775', '#ffd689']
    : ['#573886', '#bb598b', '#ff9274', '#ffc56f']
  const sun = night ? '#ffdfb4' : '#fff4bd'
  let scene = `<defs>
    <linearGradient id="sky" x2="0" y2="1">
      ${sky.map((color, i) => `<stop offset="${i/3}" stop-color="${color}"/>`).join('')}
    </linearGradient>
    <radialGradient id="warmth">
      <stop stop-color="#ffb55a" stop-opacity=".66"/>
      <stop offset="1" stop-color="#ffb55a" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="254" fill="url(#sky)"/>
  <circle cx="110" cy="96" r="220" fill="url(#warmth)"/>`

  // Batch disjoint pixels of the same color to keep the SVG small.
  const pixels = new Map()
  function rect(x, y, w, h, color) {
    if (y >= H || y + h < 0 || !w) return
    pixels.set(color, (pixels.get(color) || '') + `M${x} ${y}h${w}v${h}h-${w}Z`)
  }
  function flush() {
    for (const [color, d] of pixels) scene += `<path fill="${color}" d="${d}"/>`
    pixels.clear()
  }
  for (let y = -44; y <= 44; y += 4) {
    const r = floor(sqrt(44 ** 2 - y * y) / 4) * 4
    rect(72 - r, 88 + y, 2 * r, 4, y < 4 ? sun : '#ffd787')
  }
  for (let j = 0; j < 14; j++) {
    const x = floor(random() * W / 4) * 4, y = 8 + floor(random() * 36) * 4
    const w = 10 + floor(random() * 37)
    for (let i = 0; i < w; i++) {
      const a = abs(i / w - .5)
      const height = 4 * max(1, floor((.5 - a) * (4 + 2*cos(i/3) + 3*cos(i/6) + 2*random())))
      rect(x + i * 4, y - height, 4, height, y < 76 ? '#fa91a396' : '#ffbc80be')
    }
    rect(x, y, w * 4, 3, '#ffcf9b6b')
    rect(x - 16, y + 8, 24, 3, '#ffcf9b6b')
  }
  for (let i = 0; i < 40; i++) {
    const x = floor(random()*W), y = floor(random()*70)
    rect(x, y, 2, 2, '#ffe6ad')
    if (i % 4 === 0) {
      rect(x - 2, y, 6, 2, '#ffe6ad')
      rect(x, y - 2, 2, 6, '#ffe6ad')
    }
  }
  flush()
  for (let j = 0; j < 3; j++) {
    for (let x = 0; x < W;) {
      const w = 10 + floor(random()*12)*2
      const h = 8 + floor(random()*24)*2 + floor(abs(x/600-1)**5 * 112)
      const y = 244 + j*14 - h
      const ink = ['#a35076', '#693964', '#382957'][j]
      rect(x, y, w, H-y, ink)
      if (random() > .4) rect(x+4, y-6, w/2, 6, ink)
      if (random() > .72) rect(x+6, y-17, 2, 17, ink)
      for (let u = x+3; u < x+w-2; u+=6) {
        for (let v = y+5; v < min(y+h, H); v+=8) {
          if (random() > .5) rect(u, v, 3, 4, random() > .5 ? '#ffae82af' : '#ffc26b66')
        }
      }
      x += w+2
    }
    flush()
  }
  const ink = '#281f49'
  for (const [x, y, scale] of [[0,117,1],[W,73,-1]]) {
    scene += `<g transform="translate(${x} ${y}) scale(${scale} 1)" fill="${ink}">
      <path d="M41 0h7v241h-7z M24 7h45v5H24z M29 23h33v4H29z M28 2h3v9h-3z M38 2h3v9h-3z M57 2h3v9h-3z M66 2h3v9h-3z"/>
      <path d="M-3 -12Q27 8 42 6Q77 68 130 ${222-y} M-3 2Q27 22 42 20Q77 82 130 ${236-y}" stroke="${ink}" stroke-width="1.8" fill="none"/>
    </g>`
  }
  for (let x = 0; x < W; x+=4) {
    const h = 5 + floor(abs(x/600-1)**3 * 42 + random()*5)*3
    rect(x,H-h,4,h,ink)
  }
  for (let i = 0; i < 156; i++) {
    const x = floor(random()*W)
    const y = 244 + floor(random()*10) - floor(abs(x/600-1)**3 * 34)
    if (random() < .65) rect(x,y-11,3,3,'#ffc45b')
  }
  flush()
  return scene
}

const sprite = [
  '..........##........##.',
  '..........#O#......#O#.',
  '..........#PO######OP#.',
  '..........#POOOOSOSOO#.',
  '....#######OOOSOSOOOO#.',
  '..##OOSOOSOOOOOOOOOOOO#',
  '.#OOOOSOOSOO##OOOOO##O#',
  '#OOOOSOOSOOO##OWWWO##O#',
  '#OOOOOOOOOOPPWWWRWWWPP#',
  '#OOOWWWWWWOWWWW#W#WWWW#',
  '.#WWWWWWWW#WWWWWWWWWW#.',
  '..#########R#########..',
  '...........RRRYR.......',
  '..............Y........'
]

export function tabby() {
  const colors = {'#':'#48213b', O:'#ffa139', P:'#ff9381', W:'#fff2c2', S:'#d96230', R:'#e94247', Y:'#ffe773'}
  const paths = {}
  sprite.forEach((row, j) => {
    for (let i=0; i<row.length; i++) {
      const ch = row[i]
      if (ch !== '.') paths[ch] = (paths[ch] || '') + `M${i-16} ${j-7}h1v1h-1z`
    }
  })
  const body = Object.entries(paths).map(([ch,d]) => `<path fill="${colors[ch]}" d="${d}"/>`).join('')
  return `<g transform="scale(3.5)" shape-rendering="crispEdges" fill="#48213b">
    <g class="wag">
      <path d="M-13 0h-5v-1h-2v-1h-2v-1h-2v-6h5v2h2v2h3v1h2v4Z"/>
      <path d="M-13 -1h-4v-1h-2v-1h-2v-1h-2v-4h3v2h2v2h3v1h2Z" fill="#ffa139"/>
      <path d="M-23 -8h3v3h-3Z" fill="#fff2c2"/>
      <path d="M-19 -5h1v2h-1Z M-16 -4h1v3h-1Z" fill="#d96230"/>
    </g>
    <g class="paws"><path d="M-15 3h5v4h-5Z M-5 3h5v3h-5Z"/><path fill="#fff2c2" d="M-14 3h3v3h-3Z M-4 3h3v2h-3Z"/></g>
    <g class="paws opposite"><path d="M-12 3h5v3h-5Z M-7 3h5v4h-5Z"/><path fill="#ffa139" d="M-11 3h3v2h-3Z M-6 3h3v3h-3Z"/></g>
    ${body}
    <path fill="#fff" d="M-3.8 -.9h.7v.7h-.7Z M3.2 -.9h.7v.7h-.7Z"/>
    <path class="blink" opacity="0" fill="#ffa139" d="M-4 -1h2v1h-2Z M3 -1h2v1h-2Z"/>
  </g>`
}
