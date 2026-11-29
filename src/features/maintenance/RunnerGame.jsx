import { useEffect, useRef } from 'react'

// MINIJOGO DA MANUTENÇÃO: corrida infinita em pixel art. Toque, clique ou espaço para pular os obstáculos.
// Roda só no navegador: nada vai para o banco. O recorde fica no próprio aparelho (localStorage), quando disponível.
const W = 320
const H = 180
const GROUND = 150
const GRAVITY = 0.42
const JUMP = -7.4
const BEST_KEY = 'runner-best'

function readBest() {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0 } catch { return 0 }
}
function saveBest(v) {
  try { localStorage.setItem(BEST_KEY, String(v)) } catch { /* sem armazenamento: recorde só nesta sessão */ }
}

// Boneco em pixel: camisa, calção, meião; duas poses de corrida e uma de pulo.
function drawPlayer(ctx, x, y, frame, air) {
  const px = (dx, dy, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + dx), Math.round(y + dy), w, h) }
  px(3, 0, 6, 2, '#3b2412') // cabelo
  px(3, 2, 6, 5, '#e0a878') // rosto
  px(7, 3, 1, 1, '#1a1a1a') // olho
  px(2, 7, 8, 7, '#22c55e') // camisa
  px(4, 8, 4, 1, '#f5f5f5') // gola/listra
  px(0, 8, 2, 4, '#22c55e') // braço trás
  px(10, 8, 2, 4, '#22c55e') // braço frente
  px(0, 12, 2, 1, '#e0a878')
  px(10, 12, 2, 1, '#e0a878')
  px(2, 14, 8, 3, '#f5f5f5') // calção
  if (air) {
    px(1, 17, 3, 3, '#16a34a'); px(8, 16, 3, 3, '#16a34a'); px(0, 20, 4, 1, '#111'); px(8, 19, 4, 1, '#111')
  } else if (frame) {
    px(2, 17, 3, 4, '#16a34a'); px(7, 17, 3, 3, '#16a34a'); px(1, 21, 4, 1, '#111'); px(8, 20, 4, 1, '#111')
  } else {
    px(3, 17, 3, 3, '#16a34a'); px(6, 17, 3, 4, '#16a34a'); px(2, 20, 4, 1, '#111'); px(6, 21, 4, 1, '#111')
  }
}

const KINDS = [
  { w: 8, h: 10, draw: (ctx, x, y) => { // cone
    ctx.fillStyle = '#f97316'; ctx.fillRect(x + 2, y, 4, 3); ctx.fillRect(x + 1, y + 3, 6, 3); ctx.fillRect(x, y + 6, 8, 3)
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 1, y + 4, 6, 1); ctx.fillStyle = '#c2410c'; ctx.fillRect(x - 1, y + 9, 10, 1)
  } },
  { w: 10, h: 22, draw: (ctx, x, y) => { // zagueiro adversário
    ctx.fillStyle = '#2b1a0e'; ctx.fillRect(x + 3, y, 5, 2)
    ctx.fillStyle = '#c68b5e'; ctx.fillRect(x + 3, y + 2, 5, 5)
    ctx.fillStyle = '#dc2626'; ctx.fillRect(x + 1, y + 7, 9, 7)
    ctx.fillStyle = '#111827'; ctx.fillRect(x + 2, y + 14, 7, 3)
    ctx.fillStyle = '#b91c1c'; ctx.fillRect(x + 2, y + 17, 3, 5); ctx.fillRect(x + 6, y + 17, 3, 5)
  } },
  { w: 22, h: 12, draw: (ctx, x, y) => { // barreira baixa
    ctx.fillStyle = '#e5e7eb'; ctx.fillRect(x, y, 22, 3)
    ctx.fillStyle = '#ef4444'; for (let i = 0; i < 22; i += 6) ctx.fillRect(x + i, y, 3, 3)
    ctx.fillStyle = '#9ca3af'; ctx.fillRect(x + 1, y + 3, 2, 9); ctx.fillRect(x + 19, y + 3, 2, 9)
  } },
  { w: 7, h: 7, fly: true, draw: (ctx, x, y) => { // bola no ar
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 1, y, 5, 7); ctx.fillRect(x, y + 1, 7, 5)
    ctx.fillStyle = '#111'; ctx.fillRect(x + 3, y + 2, 2, 2); ctx.fillRect(x + 1, y + 4, 1, 1); ctx.fillRect(x + 5, y + 1, 1, 1)
  } },
]

export default function RunnerGame() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingEnabled = false
    const s = { y: GROUND - 22, vy: 0, obs: [], t: 0, speed: 2.6, score: 0, best: readBest(), state: 'ready', next: 80, flash: 0 }

    const reset = () => Object.assign(s, { y: GROUND - 22, vy: 0, obs: [], t: 0, speed: 2.6, score: 0, state: 'run', next: 80 })
    const press = (e) => {
      if (e?.type === 'keydown' && !['Space', 'ArrowUp', 'KeyW', 'Enter'].includes(e.code)) return
      e?.preventDefault?.()
      if (s.state !== 'run') { reset(); return }
      if (s.y >= GROUND - 22 - 0.5) s.vy = JUMP
    }

    const spawn = () => {
      const pool = s.score < 150 ? KINDS.slice(0, 2) : KINDS
      const k = pool[Math.floor(Math.random() * pool.length)]
      const y = k.fly ? GROUND - 22 - 12 - Math.floor(Math.random() * 10) : GROUND - k.h
      s.obs.push({ ...k, x: W + 4, y })
      const minGap = 70 + s.speed * 10
      s.next = minGap + Math.random() * 90
    }

    let raf
    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min(2.5, (now - last) / 16.67)
      last = now
      if (s.state === 'run') {
        s.t += dt
        s.speed = Math.min(7.5, 2.6 + s.t / 900)
        s.score += 0.12 * dt * (s.speed / 2.6)
        s.vy += GRAVITY * dt
        s.y = Math.min(GROUND - 22, s.y + s.vy * dt)
        if (s.y >= GROUND - 22) s.vy = 0
        s.next -= s.speed * dt
        if (s.next <= 0) spawn()
        s.obs.forEach((o) => { o.x -= s.speed * dt })
        s.obs = s.obs.filter((o) => o.x + o.w > -4)
        const p = { x: 30 + 2, y: s.y + 2, w: 8, h: 19 }
        if (s.obs.some((o) => p.x < o.x + o.w - 1 && p.x + p.w > o.x + 1 && p.y < o.y + o.h - 1 && p.y + p.h > o.y + 1)) {
          s.state = 'over'
          s.flash = 12
          const sc = Math.floor(s.score)
          if (sc > s.best) { s.best = sc; saveBest(sc) }
        }
      }
      // céu e arquibancada
      ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, W, H)
      ctx.fillStyle = '#111c33'; ctx.fillRect(0, 60, W, 52)
      for (let i = 0; i < 40; i++) {
        const x = ((i * 23 - s.t * 0.4) % (W + 20) + W + 20) % (W + 20) - 10
        ctx.fillStyle = ['#ef4444', '#facc15', '#22c55e', '#38bdf8', '#e5e7eb'][i % 5]
        ctx.fillRect(Math.round(x), 70 + (i % 3) * 12, 3, 3)
      }
      ctx.fillStyle = '#facc15'; ctx.fillRect(20, 14, 2, 2); ctx.fillRect(140, 22, 2, 2); ctx.fillRect(260, 10, 2, 2)
      // gramado listrado andando
      for (let x = -32; x < W + 32; x += 32) {
        const gx = Math.round(x - (s.t * s.speed) % 32)
        ctx.fillStyle = '#1f7a3a'; ctx.fillRect(gx, GROUND, 16, H - GROUND)
        ctx.fillStyle = '#1b6e34'; ctx.fillRect(gx + 16, GROUND, 16, H - GROUND)
      }
      ctx.fillStyle = '#e5e7eb'; ctx.fillRect(0, GROUND, W, 2)
      s.obs.forEach((o) => o.draw(ctx, Math.round(o.x), Math.round(o.y)))
      drawPlayer(ctx, 30, s.y, Math.floor(s.t / 6) % 2, s.y < GROUND - 22.5)
      // placar
      ctx.fillStyle = '#fff'; ctx.font = '8px "Press Start 2P", monospace'; ctx.textAlign = 'right'
      ctx.fillText(String(Math.floor(s.score)).padStart(5, '0'), W - 8, 16)
      ctx.fillStyle = '#94a3b8'; ctx.fillText(`REC ${String(s.best).padStart(5, '0')}`, W - 8, 28)
      ctx.textAlign = 'center'
      if (s.state === 'ready') {
        ctx.fillStyle = '#facc15'; ctx.fillText('TOQUE PARA CORRER', W / 2, 52)
      } else if (s.state === 'over') {
        if (s.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${s.flash / 30})`; ctx.fillRect(0, 0, W, H); s.flash -= dt }
        ctx.fillStyle = '#fff'; ctx.fillText('FIM DE JOGO', W / 2, 46)
        ctx.fillStyle = '#facc15'; ctx.fillText('TOQUE PARA TENTAR DE NOVO', W / 2, 60)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    canvas.addEventListener('pointerdown', press)
    window.addEventListener('keydown', press)
    return () => {
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointerdown', press)
      window.removeEventListener('keydown', press)
    }
  }, [])

  return <canvas ref={canvasRef} className="runner-canvas" width={W} height={H} aria-label="Minijogo: toque para pular os obstáculos" />
}
