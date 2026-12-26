// The meadow at the top, the sunset further down, and the jar at the end. Without this file the page still reads whole.
const $ = (q) => document.querySelector(q)
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const french = () => location.hash === '#fr'

const hero = $('.hero'), canvas = $('.hero canvas'), ink = canvas.getContext('2d'), ground = $('.ground'), drop = $('.title .drop')
const between = (a, b) => a + Math.random() * (b - a)
const PETALS = ['#ffffff', '#c2559a', '#8f7fe0', '#ff8f5a', '#ffffff', '#5b8fe0']
const flowers = [], bees = []
let W = 0, H = 0, horizon = 0, trips = 0, pointer = null, shown = true

function measure() {
  const box = hero.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2)
  const old = [W, H]
  W = box.width; H = box.height
  canvas.width = W * k; canvas.height = H * k
  ink.setTransform(k, 0, 0, k, 0, 0)
  horizon = H - ground.offsetHeight
  if (old[0]) for (const f of flowers) { f.x *= W / old[0]; f.y *= H / old[1] }
}
/** What is left of the drop of honey under the logo, from 0 to 1. It fills up again by itself. */
let honeyLeft = 1
const AT_TABLE = 4
/** Where a bee eats: at the edge of the drop, which moves in as the drop gets smaller. */
function table(b) {
  const m = $('.title svg').getBoundingClientRect(), box = hero.getBoundingClientRect(), u = m.width / 1100
  const [side, low] = [[-1, 0], [1, 0], [-0.75, 0.75], [0.75, 0.75]][b.seat]
  const round = 28 * honeyLeft, gap = 7 / u
  return { x: m.left - box.left + (140 + side * (round + gap)) * u, y: m.top - box.top + (162 + 85 * honeyLeft + low * round) * u }
}
/** Sends a bee to the drop, if there is honey left and a seat. */
function seat(b) {
  const taken = bees.filter((o) => o !== b && (o.does === 'home' || o.does === 'eat')).map((o) => o.seat)
  const free = [0, 1, 2, 3].slice(0, AT_TABLE).filter((i) => !taken.includes(i))
  if (!free.length || honeyLeft < 0.45) return false
  b.seat = free[Math.floor(Math.random() * free.length)]; b.does = 'home'
  return true
}

const plant = (x, y) => {
  flowers.push({ x, y, size: between(8, 13) * (0.75 + 0.5 * ((y - horizon) / (H - horizon))), tall: between(16, 30), colour: PETALS[flowers.length % PETALS.length], born: performance.now(), left: 6, lean: between(-0.25, 0.25) })
  if (flowers.length > 60) flowers.shift()
  // Whoever has nothing better to do goes and looks.
  bees.filter((b) => b.does === 'roam').slice(0, 3).forEach((b) => { b.does = 'go'; b.at = flowers.at(-1) })
  if (still) draw(performance.now())
}
const bee = (x, y) => bees.push({ x, y, vx: between(-1, 1), vy: -1, does: 'roam', at: null, until: 0, phase: between(0, 9), full: false, aim: null, seat: 0 })

function decide(b, now) {
  if (Math.random() < 0.55 && seat(b)) return
  const open = flowers.filter((f) => f.left > 0)
  if (open.length && Math.random() < 0.85) { b.does = 'go'; b.at = open[Math.floor(Math.random() * open.length)] }
  else { b.does = 'roam'; b.aim = { x: between(W * 0.05, W * 0.95), y: between(H * 0.12, horizon) }; b.until = now + between(900, 2600) }
}
function fed(b, now) {
  b.full = true
  trips++
  honey()
  // Every fourth meal, one more bee hears about it.
  if (trips % 4 === 0 && bees.length < 14) bee(-20, between(H * 0.2, horizon))
  b.does = 'roam'; b.aim = { x: between(W * 0.05, W * 0.95), y: between(H * 0.12, horizon) }; b.until = now + between(900, 2200)
}

function step(b, now, dt) {
  let to
  if (b.does === 'sip') {
    if (now < b.until) return
    b.at.left--; b.full = false
    decide(b, now)
  }
  if (b.does === 'eat') {
    if (now > b.until || honeyLeft < 0.16) return fed(b, now)
    const t = table(b)
    b.x = t.x + Math.sin(now / 90 + b.phase) * 0.8; b.y = t.y + Math.cos(now / 70 + b.phase) * 0.8
    honeyLeft = Math.max(0.12, honeyLeft - 0.0042 * dt)
    return
  }
  if (b.does === 'go') to = { x: b.at.x, y: b.at.y - b.at.tall }
  else if (b.does === 'home') to = table(b)
  else {
    if (!b.aim || now > b.until) decide(b, now)
    to = b.does === 'go' ? { x: b.at.x, y: b.at.y - b.at.tall } : b.does === 'home' ? table(b) : b.aim
    if (pointer && b.does === 'roam') to = { x: pointer.x + 60 * Math.cos(b.phase + now / 500), y: pointer.y + 40 * Math.sin(b.phase + now / 420) }
  }
  const dx = to.x - b.x, dy = to.y - b.y, far = Math.hypot(dx, dy)
  if (far < 9 && b.does === 'go') { b.does = 'sip'; b.until = now + between(900, 1900); b.x = to.x; b.y = to.y - 4; return }
  if (far < 10 && b.does === 'home') { b.does = 'eat'; b.until = now + between(1500, 2800); b.vx = b.seat % 2 ? -0.1 : 0.1; b.vy = 0; return }
  const pull = 0.09 * dt, top = Math.min(4.2, 1.4 + far / 60)
  b.vx += (dx / (far || 1)) * pull * 2 + Math.cos(now / 160 + b.phase) * 0.07 * dt
  b.vy += (dy / (far || 1)) * pull * 2 + Math.sin(now / 130 + b.phase) * 0.1 * dt
  const v = Math.hypot(b.vx, b.vy)
  if (v > top) { b.vx *= top / v; b.vy *= top / v }
  b.x += b.vx * dt; b.y += b.vy * dt
}

function flower(f, now) {
  const grown = still ? 1 : Math.max(0, Math.min(1, (now - f.born) / 420)), up = 1 - (1 - grown) ** 3, sway = still ? 0 : Math.sin(now / 900 + f.x) * 2
  const x = f.x + f.lean * f.tall + sway, y = f.y - f.tall * up, r = f.size * up
  ink.strokeStyle = '#5d8238'; ink.lineWidth = 3; ink.lineCap = 'round'
  ink.beginPath(); ink.moveTo(f.x, f.y); ink.quadraticCurveTo(f.x, f.y - (f.tall * up) / 2, x, y); ink.stroke()
  ink.fillStyle = f.colour
  ink.globalAlpha = f.left > 0 ? 1 : 0.55
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + f.lean; ink.beginPath(); ink.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.52, r * 0.36, a, 0, 7); ink.fill() }
  ink.globalAlpha = 1
  ink.fillStyle = '#ffc629'; ink.beginPath(); ink.arc(x, y, r * 0.36, 0, 7); ink.fill()
}
function insect(b, now) {
  const s = Math.max(0.85, Math.min(1.35, W / 1100)), flap = b.does === 'sip' ? 0.7 : 0.45 + Math.abs(Math.sin(now / 22 + b.phase)) * 0.7
  ink.save(); ink.translate(b.x, b.y); ink.scale(b.vx < 0 ? -s : s, s); ink.rotate(Math.max(-0.5, Math.min(0.5, b.vy / 9)))
  ink.fillStyle = 'rgba(255,255,255,.88)'; ink.strokeStyle = '#161b33'; ink.lineWidth = 1
  for (const a of [-0.5, 0.25]) { ink.beginPath(); ink.ellipse(-1 + a * 6, -8 * flap, 4, 7 * flap, a, 0, 7); ink.fill(); ink.stroke() }
  ink.beginPath(); ink.ellipse(0, 0, 10, 6.4, 0, 0, 7); ink.fillStyle = '#ffc629'; ink.fill(); ink.lineWidth = 1.6; ink.stroke()
  ink.save(); ink.clip(); ink.fillStyle = '#161b33'; ink.fillRect(-6, -8, 3, 16); ink.fillRect(-0.5, -8, 3, 16); ink.fillRect(6, -8, 6, 16); ink.restore()
  if (b.full) { ink.fillStyle = '#f09a12'; ink.beginPath(); ink.arc(-1, 7, 3, 0, 7); ink.fill() }
  ink.restore()
}
function draw(now) {
  ink.clearRect(0, 0, W, H)
  for (const f of [...flowers].sort((a, b) => a.y - b.y)) flower(f, now)
  for (const b of bees) insect(b, now)
}
let last = 0
function frame(now) {
  if (!shown) return
  const dt = Math.max(0, Math.min(3, (now - last) / 16.7)); last = now
  for (const b of bees) step(b, now, dt)
  honeyLeft = Math.min(1, honeyLeft + 0.0022 * dt)
  const eaten = bees.some((b) => b.does === 'eat') ? Math.sin(now / 75) * 0.035 : 0
  drop.style.transform = `scale(${honeyLeft * (1 + eaten)}, ${honeyLeft * (1 - eaten)})`
  draw(now)
  requestAnimationFrame(frame)
}

const spot = (e) => { const box = hero.getBoundingClientRect(); return { x: e.clientX - box.left, y: e.clientY - box.top } }
hero.addEventListener('click', (e) => {
  if (e.target.closest('a,button')) return
  const p = spot(e)
  if (p.y > horizon + 12) plant(p.x, p.y)
})
hero.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { const p = spot(e); pointer = p.y < horizon ? p : null } })
hero.addEventListener('pointerleave', () => (pointer = null))
$('.plant button').addEventListener('click', () => plant(between(W * 0.3, W * 0.96), between(horizon + 40, H - 14)))

/** The honey the visitor's bees brought back, in the jar at the end of the page. */
function honey() {
  const full = Math.min(1, 0.12 + trips / 30)
  $('.honey').style.transform = `translateY(${110 - full * 118}px)`
  const got = $('.got')
  got.hidden = !trips
  got.textContent = french() ? `Vos abeilles ont rapporté ${trips} goutte${trips > 1 ? 's' : ''} de miel.` : `Your bees brought back ${trips} drop${trips > 1 ? 's' : ''} of honey.`
}

/** The sun follows the scroll until somebody takes it. */
const turn = $('.turn'), sun = $('.turn input')
let held = false
const setSun = (v) => { turn.style.setProperty('--x', `${v}%`); sun.value = v }
sun.addEventListener('input', () => { held = true; setSun(+sun.value) })
function sunset() {
  if (held || still) return
  const box = turn.getBoundingClientRect(), way = (innerHeight * 0.35 - box.top) / (box.height * 0.75)
  setSun(Math.max(22, Math.min(100, 100 - way * 78)))
}
addEventListener('scroll', sunset, { passive: true })

function tongue() {
  document.documentElement.lang = french() ? 'fr' : 'en'
  document.title = french() ? 'Mellario, le carnet du rucher' : 'Mellario, the beekeeper’s logbook'
  sun.setAttribute('aria-label', french() ? 'Jour ou nuit' : 'Day or night')
  honey()
}
addEventListener('hashchange', tongue)
addEventListener('resize', () => { measure(); if (still) draw(0) })

measure(); tongue(); sunset()
for (const [x, y] of [[0.44, 0.35], [0.53, 0.72], [0.62, 0.3], [0.9, 0.9]]) plant(W * x, horizon + (H - horizon) * y)
for (let i = 0; i < 5; i++) bee(between(W * 0.3, W * 0.9), between(H * 0.25, horizon))
if (still) draw(0)
else {
  new IntersectionObserver(([e]) => { const was = shown; shown = e.isIntersecting; if (shown && !was) { last = 0; requestAnimationFrame(frame) } }).observe(hero)
  requestAnimationFrame(frame)
}
