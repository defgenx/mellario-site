// The swarm: draws shapes in the sky, keeps to the margins while you read, comes back around the jar at night.
// Strict, so that the functions below stay in this block: meadow.js has some of the same name.
'use strict'
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const $ = (q) => document.querySelector(q)
  const canvas = Object.assign(document.createElement('canvas'), { className: 'swarm' })
  canvas.setAttribute('aria-hidden', 'true')
  document.body.append(canvas)
  const ink = canvas.getContext('2d')
  const hero = $('.hero'), bar = $('.hero .bar'), say = $('.hero .say'), title = $('.title'), jar = $('.jar'), night = $('.dark')
  const rnd = (a, b) => a + Math.random() * (b - a)
  let W = 0, H = 0, k = 1, bees = [], turn = 0, turned = 0, mouse = null, burst = 0, place = ''

  /** Shapes in a box of 100 by 100, filled or drawn with a line. */
  const HEART = 'M50 90C15 62 4 46 4 29 4 12 17 5 28 5c10 0 18 6 22 15C54 11 62 5 72 5c11 0 24 7 24 24 0 17-11 33-46 61z'
  const SHAPES = [
    (c) => c.fill(new Path2D(HEART)),
    (c) => {
      c.beginPath(); c.ellipse(54, 66, 32, 21, 0, 0, 7); c.fill()
      c.globalCompositeOperation = 'destination-out'; c.fillRect(42, 40, 7, 60); c.fillRect(60, 40, 7, 60)
      c.globalCompositeOperation = 'source-over'; c.beginPath(); c.arc(13, 64, 10, 0, 7); c.fill()
      c.lineWidth = 4
      for (const [x, a] of [[42, -0.35], [68, 0.45]]) { c.beginPath(); c.ellipse(x, 24, 10, 20, a, 0, 7); c.stroke() }
    },
    (c) => { c.lineWidth = 5; const cell = (x, y) => { c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(x + 20 * Math.sin((i * Math.PI) / 3), y + 20 * Math.cos((i * Math.PI) / 3)); c.closePath(); c.stroke() }; cell(32, 33); cell(68, 33); cell(50, 65) },
    (c) => { for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; c.beginPath(); c.ellipse(50 + 32 * Math.cos(a), 50 + 32 * Math.sin(a), 16, 10, a, 0, 7); c.fill() } c.beginPath(); c.arc(50, 50, 9, 0, 7); c.fill() },
    (c) => { c.lineWidth = 6; c.stroke(new Path2D('M8 22V78H20a14 14 0 0 0 0-29H8 18a13 13 0 0 0 0-27zM43 44H65L43 78H66M75 44H96L75 78H97')) },
  ]
  const AROUND = (c) => { c.lineWidth = 3; c.stroke(new Path2D(HEART)) }
  /** Spreads n bees over what a shape covers, each as far from the others as it can be. */
  function spots(draw, n) {
    const c = Object.assign(document.createElement('canvas'), { width: 100, height: 100 }).getContext('2d', { willReadFrequently: true })
    draw(c)
    const data = c.getImageData(0, 0, 100, 100).data, on = []
    for (let i = 0; i < 10000; i++) if (data[i * 4 + 3] > 120) on.push([(i % 100) / 100 - 0.5, Math.floor(i / 100) / 100 - 0.5])
    const out = []
    while (out.length < n && on.length) {
      let best = null, room = -1
      for (let t = 0; t < 14; t++) {
        const p = on[Math.floor(Math.random() * on.length)]
        const d = out.reduce((m, q) => Math.min(m, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2), 9)
        if (d > room) { room = d; best = p }
      }
      out.push(best)
    }
    return out
  }
  let shapes = [], around = []

  /** One bee, wings up or down, by day or lit from inside. */
  function sprite(up, lit) {
    const c = Object.assign(document.createElement('canvas'), { width: 96, height: 96 }).getContext('2d')
    c.translate(48, 48); c.scale(3.2, 3.2)
    if (lit) { const g = c.createRadialGradient(0, 0, 1, 0, 0, 14); g.addColorStop(0, 'rgba(255,205,80,.75)'); g.addColorStop(1, 'rgba(255,180,40,0)'); c.fillStyle = g; c.fillRect(-15, -15, 30, 30) }
    c.fillStyle = lit ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.95)'; c.strokeStyle = '#161b33'; c.lineWidth = 0.7
    for (const a of [-0.5, 0.3]) { c.beginPath(); c.ellipse(a * 4, up ? -5 : -3.4, 2.4, up ? 4 : 2, a, 0, 7); c.fill(); if (!lit) c.stroke() }
    c.beginPath(); c.ellipse(0, 0, 6, 3.9, 0, 0, 7); c.fillStyle = '#ffc629'; c.fill(); c.lineWidth = 1; c.stroke(); c.clip()
    c.fillStyle = '#161b33'; c.fillRect(-3.4, -5, 1.9, 10); c.fillRect(0, -5, 1.9, 10); c.fillRect(3.8, -5, 4, 10)
    return c.canvas
  }
  const DAY = [sprite(true, false), sprite(false, false)], LIT = [sprite(true, true), sprite(false, true)]

  function measure() {
    const wide = innerWidth, n = wide < 700 ? 150 : 270
    k = Math.min(devicePixelRatio || 1, 2)
    // A phone's address bar changes the height on its own: only then, keep the swarm as it is.
    const again = bees.length !== n
    W = wide; H = innerHeight; canvas.width = W * k; canvas.height = H * k
    if (!again) return
    bees = Array.from({ length: n }, (_, i) => ({ i, x: W + rnd(20, 300), y: rnd(H * 0.3, H), vx: 0, vy: 0, phase: rnd(0, 6.3), quick: rnd(0.75, 1.25), size: rnd(0.85, 1.15) }))
    shapes = SHAPES.map((s) => spots(s, n)); around = spots(AROUND, n)
  }
  /** Where the swarm belongs, given what is on screen. */
  function where() {
    const j = jar.getBoundingClientRect()
    if (j.top < H * 0.85 && j.bottom > H * 0.1) return { name: 'jar', x: j.left + j.width / 2, y: j.top + j.height * 0.48, size: Math.min(j.height * 1.36, W * 0.9), spots: around }
    const h = hero.getBoundingClientRect()
    if (h.bottom > H * 0.55) {
      const beside = W >= 900, top = (beside ? bar : say).getBoundingClientRect().bottom, room = title.getBoundingClientRect().top - top
      if (room > 110) { const size = Math.min(room * 0.92, beside ? W * 0.3 : W * 0.8); return { name: 'sky', x: beside ? W * 0.77 : W / 2, y: top + room / 2, size, spots: shapes[turn % shapes.length] } }
    }
    return { name: 'margins' }
  }
  const next = () => { turn++; turned = performance.now(); burst = 1 }

  let last = 0
  function frame(now) {
    requestAnimationFrame(frame)
    const dt = Math.max(0.2, Math.min(2.5, (now - last) / 16.7)); last = now
    const at = where()
    if (at.name !== place) { place = at.name; turned = now }
    if (at.name === 'sky' && now - turned > 6500) { turn++; turned = now }
    ink.setTransform(k, 0, 0, k, 0, 0); ink.clearRect(0, 0, W, H)
    const dark = night.getBoundingClientRect().top, breath = 1 + Math.sin(now / 900) * 0.025
    const scale = (at.size ? Math.max(0.62, Math.min(1.1, at.size / 270)) : 0.95) * 23
    for (const b of bees) {
      let tx, ty
      if (at.spots) { const s = at.spots[b.i % at.spots.length]; tx = at.x + s[0] * at.size * breath; ty = at.y + s[1] * at.size * breath }
      else {
        const side = b.i % 2 ? 1 : -1, seen = b.i < 12
        tx = side > 0 ? W - (seen ? W * 0.025 : -60) : seen ? W * 0.025 : -60
        ty = H * (0.5 + 0.45 * Math.sin(now / (2600 + b.i * 90) + b.phase))
      }
      // Each one leaves a little after the one before it.
      const ready = now - turned > (b.i % 40) * 14 ? 1 : 0.15
      const dx = tx - b.x, dy = ty - b.y, far = Math.hypot(dx, dy) || 1, pull = Math.min(1.1, far / 90) * b.quick * ready
      b.vx += (dx / far) * pull * dt; b.vy += (dy / far) * pull * dt
      // On the way, they weave; once there, they hover.
      const weave = Math.min(1, far / 160) * 0.55
      b.vx += -(dy / far) * Math.sin(now / 260 + b.phase) * weave * dt; b.vy += (dx / far) * Math.sin(now / 260 + b.phase) * weave * dt
      if (burst) { const a = rnd(0, 6.3); b.vx += Math.cos(a) * 11; b.vy += Math.sin(a) * 11 }
      if (mouse) { const mx = b.x - mouse.x, my = b.y - mouse.y, m = Math.hypot(mx, my); if (m < 80 && m > 0) { const f = (1 - m / 80) * 3.2 * dt; b.vx += (mx / m) * f; b.vy += (my / m) * f } }
      const drag = 0.9 ** dt; b.vx *= drag; b.vy *= drag
      b.x += b.vx * dt; b.y += b.vy * dt
      if (b.x < -40 || b.x > W + 40 || b.y < -40 || b.y > H + 40) continue
      const size = scale * b.size, left = Math.abs(b.vx) > 0.6 ? b.vx < 0 : b.i % 2 === 0
      const art = (b.y > dark ? LIT : DAY)[Math.floor(now / 45 + b.phase * 2) % 2]
      ink.save(); ink.translate(b.x + Math.sin(now / 210 + b.phase) * 1.3, b.y + Math.cos(now / 170 + b.phase) * 1.6)
      if (left) ink.scale(-1, 1)
      ink.rotate(Math.max(-0.6, Math.min(0.6, b.vy / 10))); ink.drawImage(art, -size / 2, -size / 2, size, size); ink.restore()
    }
    burst = 0
  }
  addEventListener('pointermove', (e) => (mouse = { x: e.clientX, y: e.clientY }), { passive: true })
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') setTimeout(() => (mouse = null), 500) })
  document.documentElement.addEventListener('pointerleave', () => (mouse = null))
  hero.addEventListener('click', (e) => { if (!e.target.closest('a,button') && e.clientY < title.getBoundingClientRect().top) next() })
  addEventListener('resize', measure)
  measure(); turned = performance.now(); requestAnimationFrame(frame)
}
